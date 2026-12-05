import { describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";
import { GET as getDemoState } from "@/app/api/demo/state/route";
import { POST as resetDemo } from "@/app/api/demo/reset/route";
import { POST as decideCompliance } from "@/app/api/compliance/[profileId]/decision/route";
import { issueSignedActorToken } from "@/infrastructure/session-token";
import { getOrCreateDemoSession, resetDemoSession } from "@/infrastructure/demo-store";
import { inspectOnChainRegistry } from "@/infrastructure/onchain-anchor";
import {
  getLastLlmDiagnostic,
  maybeEnrichComplianceOpinion,
} from "@/infrastructure/llm-adapter";
import { createSyntheticCases } from "@/domain/onboarding/synthetic-profiles";
import { runComplianceOpinionAgent } from "@/domain/compliance-agent/agent";
import { searchVaultNaturalLanguage } from "@/domain/vault/vault-service";
import { generateQrMatrix } from "@/domain/credentials/qr-svg";

describe("Judge Audit P0: Security Scoping, Reset 401, OWASP Headers, Blockscout, Gemini Failover & Vault NL", () => {
  it("scopes GET /api/demo/state allProfiles strictly to [investorCase] for investor role and blocks verifier with 403", async () => {
    const sessionId = "vitest-p0-state-scoping";
    resetDemoSession(sessionId);

    const investorOneToken = issueSignedActorToken({
      sessionId,
      role: "investor",
      profileId: "TESTE-001",
      displayName: "Mariana Costa Silva",
    });
    const analystToken = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Ana Paula Ribeiro",
    });
    const verifierToken = issueSignedActorToken({
      sessionId,
      role: "verifier",
      displayName: "External Fund Verifier",
    });

    // 1. Investor requesting own profile receives ONLY [TESTE-001] in allProfiles
    const invRes = await getDemoState(
      new Request("http://localhost/api/demo/state?profileId=TESTE-001", {
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": investorOneToken,
        },
      }),
    );
    expect(invRes.status).toBe(200);
    const invBody = (await invRes.json()) as {
      allProfiles: Array<{ code: string; fullName: string; pepFlag: boolean }>;
    };
    expect(invBody.allProfiles).toHaveLength(1);
    expect(invBody.allProfiles[0].code).toBe("TESTE-001");
    expect(JSON.stringify(invBody.allProfiles)).not.toContain("Roberto Almeida Prado");
    expect(JSON.stringify(invBody.allProfiles)).not.toContain("Carlos Eduardo Mendes");

    // 2. Investor requesting another investor's profile -> 403 IDOR_FORBIDDEN
    const idorRes = await getDemoState(
      new Request("http://localhost/api/demo/state?profileId=TESTE-003", {
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": investorOneToken,
        },
      }),
    );
    expect(idorRes.status).toBe(403);
    expect((await idorRes.json()).code).toBe("IDOR_FORBIDDEN");

    // 3. External verifier requesting raw state -> 403 ROLE_FORBIDDEN (Zero-PII)
    const verifierRes = await getDemoState(
      new Request("http://localhost/api/demo/state?profileId=TESTE-001", {
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": verifierToken,
        },
      }),
    );
    expect(verifierRes.status).toBe(403);
    expect((await verifierRes.json()).code).toBe("ROLE_FORBIDDEN");

    // 3b. Unauthorized investor or verifier with ?profileId=TESTE-004&create=1 MUST be rejected BEFORE mutating session
    const unauthCreateInv = await getDemoState(
      new Request("http://localhost/api/demo/state?profileId=TESTE-004&create=1", {
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": investorOneToken,
        },
      }),
    );
    expect(unauthCreateInv.status).toBe(403);
    expect(getOrCreateDemoSession(sessionId).cases["TESTE-004"]).toBeUndefined();

    const unauthCreateVer = await getDemoState(
      new Request("http://localhost/api/demo/state?profileId=TESTE-004&create=1", {
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": verifierToken,
        },
      }),
    );
    expect(unauthCreateVer.status).toBe(403);
    expect(getOrCreateDemoSession(sessionId).cases["TESTE-004"]).toBeUndefined();

    // 4. Analyst continues receiving full allProfiles queue (3 profiles)
    const analystRes = await getDemoState(
      new Request("http://localhost/api/demo/state?profileId=TESTE-001", {
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": analystToken,
        },
      }),
    );
    expect(analystRes.status).toBe(200);
    const analystBody = (await analystRes.json()) as { allProfiles: Array<{ code: string }> };
    expect(analystBody.allProfiles).toHaveLength(3);
  });

  it("protects POST /api/demo/reset with resolveAuthenticatedActor (401 on missing/tampered token, 200 with signed token)", async () => {
    const sessionId = "vitest-p0-reset-guard";
    resetDemoSession(sessionId);
    const analystToken = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Ana Paula Ribeiro",
    });

    // Mutate session first (approve TESTE-001) so we verify failed resets do NOT wipe state
    await decideCompliance(
      new Request("http://localhost/api/compliance/TESTE-001/decision", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sessionId,
          "x-veropass-token": analystToken,
        },
        body: JSON.stringify({
          decision: "approved",
          analystName: "Ana Paula Ribeiro",
          justification: "Pre-reset mutation check.",
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-001" }) },
    );
    expect(getOrCreateDemoSession(sessionId).cases["TESTE-001"].status).toBe("approved");

    // 1. Missing token (even with spoofed x-actor-role) -> 401 & state untouched
    const missingRes = await resetDemo(
      new Request("http://localhost/api/demo/reset", {
        method: "POST",
        headers: {
          "x-veropass-session": sessionId,
          "x-actor-role": "analyst",
        },
      }),
    );
    expect(missingRes.status).toBe(401);
    expect((await missingRes.json()).code).toBe("MISSING_SIGNED_TOKEN");
    expect(getOrCreateDemoSession(sessionId).cases["TESTE-001"].status).toBe("approved");

    // 2. Tampered token -> 401 & state untouched
    const tamperedRes = await resetDemo(
      new Request("http://localhost/api/demo/reset", {
        method: "POST",
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": `${analystToken.slice(0, -4)}XXXX`,
        },
      }),
    );
    expect(tamperedRes.status).toBe(401);
    expect((await tamperedRes.json()).code).toBe("TAMPERED_TOKEN");
    expect(getOrCreateDemoSession(sessionId).cases["TESTE-001"].status).toBe("approved");

    // 2b. External read-only verifier token -> 403 ROLE_FORBIDDEN & state untouched
    const verifierToken = issueSignedActorToken({
      sessionId,
      role: "verifier",
      displayName: "External Fund Verifier",
    });
    const verifierResetRes = await resetDemo(
      new Request("http://localhost/api/demo/reset", {
        method: "POST",
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": verifierToken,
        },
      }),
    );
    expect(verifierResetRes.status).toBe(403);
    expect((await verifierResetRes.json()).code).toBe("ROLE_FORBIDDEN");
    expect(getOrCreateDemoSession(sessionId).cases["TESTE-001"].status).toBe("approved");

    // 3. Valid signed token -> 200 & session wiped cleanly
    const validRes = await resetDemo(
      new Request("http://localhost/api/demo/reset", {
        method: "POST",
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": analystToken,
        },
      }),
    );
    expect(validRes.status).toBe(200);
    expect((await validRes.json()).wiped).toBe(true);
    expect(getOrCreateDemoSession(sessionId).cases["TESTE-001"].status).toBe("under_review");
  });

  it("configures OWASP baseline HTTP security headers in next.config.ts", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const rules = await nextConfig.headers!();
    const globalRule = rules.find((r) => r.source === "/(.*)");
    expect(globalRule).toBeDefined();
    const headerMap = Object.fromEntries(
      globalRule!.headers.map((h) => [h.key.toLowerCase(), h.value]),
    );
    expect(headerMap["x-frame-options"]).toBe("DENY");
    expect(headerMap["x-content-type-options"]).toBe("nosniff");
    expect(headerMap["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headerMap["permissions-policy"]).toBe("camera=(self), microphone=(), geolocation=()");
  });

  it("exposes verified Blockscout primary explorerUrl and Basescan secondary URL on Base Sepolia", async () => {
    const prevAddr = process.env.NEXT_PUBLIC_ELIGIBILITY_REGISTRY_ADDRESS;
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    try {
      delete process.env.NEXT_PUBLIC_ELIGIBILITY_REGISTRY_ADDRESS;
      fetchSpy.mockResolvedValueOnce(
        new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x60806040" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
      const status = await inspectOnChainRegistry();
      expect(status.contractAddress).toBe("0x64b808959264a75F88742847598f2F134935057a");
      expect(status.explorerUrl).toBe(
        "https://base-sepolia.blockscout.com/address/0x64b808959264a75F88742847598f2F134935057a?tab=contract",
      );
      expect(status.basescanUrl).toBe(
        "https://sepolia.basescan.org/address/0x64b808959264a75F88742847598f2F134935057a",
      );
      expect(status.contractDeployedOnRpc).toBe(true);
      expect(status.mode).toBe("live_testnet");

      // Explicitly clearing env var yields ready_to_deploy without explorer URLs
      process.env.NEXT_PUBLIC_ELIGIBILITY_REGISTRY_ADDRESS = "";
      const cleared = await inspectOnChainRegistry();
      expect(cleared.contractAddress).toBeNull();
      expect(cleared.explorerUrl).toBeNull();
      expect(cleared.basescanUrl).toBeNull();
      expect(cleared.mode).toBe("ready_to_deploy");
    } finally {
      fetchSpy.mockRestore();
      if (prevAddr === undefined) delete process.env.NEXT_PUBLIC_ELIGIBILITY_REGISTRY_ADDRESS;
      else process.env.NEXT_PUBLIC_ELIGIBILITY_REGISTRY_ADDRESS = prevAddr;
    }
  });

  it("fails over cleanly on Gemini HTTP 503 and TimeoutError without ever calling dead gemini-2.0-flash", async () => {
    const cases = createSyntheticCases();
    const t1 = cases["TESTE-001"];
    const baseOpinion = runComplianceOpinionAgent(t1);

    const prevKey = process.env.GEMINI_API_KEY;
    const prevModel = process.env.GEMINI_MODEL;
    process.env.GEMINI_API_KEY = "test-synthetic-gemini-failover-key";
    delete process.env.GEMINI_MODEL;

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    try {
      const okPayload = JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    summaryPt:
                      "Parecer obtido após failover automático para alias Gemini Flash-Lite com decisão humana obrigatória.",
                    summaryEn:
                      "Opinion produced after automatic failover to Gemini Flash-Lite alias requiring human sign-off.",
                    extraUncertaintyPt: null,
                    extraUncertaintyEn: null,
                  }),
                },
              ],
            },
          },
        ],
      });

      // Scenario A: Primary returns HTTP 503 -> fails over to gemini-2.5-flash-lite -> succeeds
      fetchSpy
        .mockResolvedValueOnce(new Response("Service Unavailable", { status: 503 }))
        .mockResolvedValueOnce(
          new Response(okPayload, { status: 200, headers: { "content-type": "application/json" } }),
        );

      const res503 = await maybeEnrichComplianceOpinion(t1, baseOpinion);
      expect(res503.engineMode).toBe("llm_assisted");
      expect(getLastLlmDiagnostic()).toBe("ok");
      expect(String(fetchSpy.mock.calls[0][0])).toContain("gemini-2.5-flash:generateContent");
      expect(String(fetchSpy.mock.calls[1][0])).toContain("gemini-2.5-flash-lite:generateContent");

      // Scenario B: Primary throws cross-realm TimeoutError object -> first fallback returns 503 -> second fallback succeeds with thinkingConfig disabled
      fetchSpy.mockClear();
      const crossRealmTimeout = { name: "TimeoutError", message: "The operation was aborted due to timeout" };
      fetchSpy
        .mockRejectedValueOnce(crossRealmTimeout)
        .mockResolvedValueOnce(new Response("Overloaded", { status: 503 }))
        .mockResolvedValueOnce(
          new Response(okPayload, { status: 200, headers: { "content-type": "application/json" } }),
        );

      const resTimeout = await maybeEnrichComplianceOpinion(t1, baseOpinion);
      expect(resTimeout.engineMode).toBe("llm_assisted");
      expect(getLastLlmDiagnostic()).toBe("ok");
      expect(String(fetchSpy.mock.calls[2][0])).toContain("gemini-flash-lite-latest:generateContent");
      const aliasBody = JSON.parse(String(fetchSpy.mock.calls[2][1]?.body));
      expect(aliasBody.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });

      // Scenario C: All aliases return 503 -> clean Zero-SPOF deterministic fallback, NEVER calls gemini-2.0-flash
      fetchSpy.mockClear();
      fetchSpy
        .mockResolvedValueOnce(new Response("Overloaded", { status: 503 }))
        .mockResolvedValueOnce(new Response("Overloaded", { status: 503 }))
        .mockResolvedValueOnce(new Response("Overloaded", { status: 503 }))
        .mockResolvedValueOnce(new Response("Overloaded", { status: 503 }));

      const resAllDown = await maybeEnrichComplianceOpinion(t1, baseOpinion);
      expect(resAllDown.engineMode).toBe("deterministic_verified");
      expect(getLastLlmDiagnostic()).toBe("http_503");
      for (const [calledUrl] of fetchSpy.mock.calls) {
        expect(String(calledUrl)).not.toContain("gemini-2.0-flash");
      }
    } finally {
      fetchSpy.mockRestore();
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      if (prevModel === undefined) delete process.env.GEMINI_MODEL;
      else process.env.GEMINI_MODEL = prevModel;
    }
  });

  it("broadens deterministic Vault NL search for risks, summarize, live/morar, Brazilian states (MG/RJ/SP), and divergence while still abstaining on weather/stocks", () => {
    const cases = createSyntheticCases();
    const t1 = cases["TESTE-001"];
    const t3 = cases["TESTE-003"];

    const queriesThatMustAnswer: Array<{ investor: typeof t1; query: string; expectedCat: string }> = [
      { investor: t3, query: "What are the main risks on this case?", expectedCat: "proof_of_address" },
      { investor: t3, query: "Quais são os riscos encontrados?", expectedCat: "proof_of_address" },
      { investor: t3, query: "Can you summarize this investor's vault?", expectedCat: "identity" },
      { investor: t3, query: "Pode resumir os documentos do cliente?", expectedCat: "identity" },
      { investor: t1, query: "Where does Mariana live?", expectedCat: "proof_of_address" },
      { investor: t1, query: "Onde ela vai morar?", expectedCat: "proof_of_address" },
      { investor: t3, query: "Does the bill show Minas Gerais or Rio de Janeiro?", expectedCat: "proof_of_address" },
      { investor: t3, query: "Confirme divergência entre RJ e MG", expectedCat: "proof_of_address" },
      { investor: t1, query: "A cliente reside em São Paulo (SP)?", expectedCat: "proof_of_address" },
      { investor: t3, query: "Is there any address divergence or mismatch?", expectedCat: "proof_of_address" },
    ];

    for (const item of queriesThatMustAnswer) {
      const res = searchVaultNaturalLanguage(item.investor, item.query);
      expect(res.answered, `Query "${item.query}" should be answered deterministically`).toBe(true);
      expect(res.citations.length, `Query "${item.query}" should include citations`).toBeGreaterThan(0);
      expect(
        res.citations.some((c) => c.category === item.expectedCat),
        `Query "${item.query}" should cite ${item.expectedCat}`,
      ).toBe(true);
    }

    // Out-of-scope queries mentioning cities (PT & EN) or FX/stocks MUST still abstain honestly
    for (const outOfScope of [
      "Vai chover amanhã em São Paulo?",
      "What is the weather in Rio de Janeiro?",
      "What is the temperature in São Paulo?",
      "Is it raining in Rio de Janeiro?",
      "Dollar exchange rate today?",
      "Qual o preço da ação da Apple?",
    ]) {
      const res = searchVaultNaturalLanguage(t3, outOfScope);
      expect(res.answered, `Out-of-scope query "${outOfScope}" must abstain`).toBe(false);
      expect(res.citations).toHaveLength(0);
    }

    // TESTE-002 (rejected/cropped utility bill): risk query must report rejected/unreadable doc, NOT address mismatch
    const t2 = cases["TESTE-002"];
    const t2Risks = searchVaultNaturalLanguage(t2, "What are the main risks on this case?");
    expect(t2Risks.answered).toBe(true);
    expect(t2Risks.answer.en).toContain("rejected/unreadable");
    expect(t2Risks.answer.en).not.toContain("Vault address mismatch: Yes");
    expect(t2Risks.answer.pt).toContain("rejeitado/ilegível");
  });

  it("encodes clickable HTTPS Passport verification URL into a mathematically valid ISO/IEC 18004 QR code (0 Reed-Solomon syndrome errors)", () => {
    const payload = "https://veropass.vercel.app/?profile=TESTE-001&verify=0x1234567890ab";
    const qr = generateQrMatrix(payload);
    expect(qr.version).toBe(4);
    expect(qr.size).toBe(33);

    const n = qr.size;
    const func = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
    const markRect = (r0: number, c0: number, r1: number, c1: number) => {
      for (let r = Math.max(0, r0); r <= Math.min(n - 1, r1); r++) {
        for (let c = Math.max(0, c0); c <= Math.min(n - 1, c1); c++) func[r][c] = true;
      }
    };
    markRect(0, 0, 8, 8);
    markRect(0, n - 8, 8, n - 1);
    markRect(n - 8, 0, n - 1, 8);
    for (let i = 0; i < n; i++) {
      func[6][i] = true;
      func[i][6] = true;
    }
    markRect(24, 24, 28, 28); // Version 4 alignment pattern at (26, 26)

    const bits: number[] = [];
    let up = true;
    for (let col = n - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let i = 0; i < n; i++) {
        const r = up ? n - 1 - i : i;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (func[r][c]) continue;
          let bit = qr.modules[r][c] ? 1 : 0;
          if ((r + c) % 2 === 0) bit ^= 1;
          bits.push(bit);
        }
      }
      up = !up;
    }
    const cw = new Uint8Array(Math.floor(bits.length / 8));
    for (let i = 0; i < cw.length; i++) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
      cw[i] = b;
    }
    expect(cw.length).toBe(100);

    // Independent GF(256) Reed-Solomon syndrome verification (20 EC codewords -> all 20 syndromes must be 0)
    const exp = new Uint8Array(512);
    const log = new Uint8Array(256);
    for (let i = 0, x = 1; i < 255; i++) {
      exp[i] = x;
      log[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
    const mul = (a: number, b: number) => (a && b ? exp[log[a] + log[b]] : 0);

    for (let s = 0; s < 20; s++) {
      let syndrome = 0;
      for (let i = 0; i < 100; i++) {
        syndrome = mul(syndrome, exp[s]) ^ cw[i];
      }
      expect(syndrome, `Reed-Solomon syndrome ${s} must be 0`).toBe(0);
    }

    // Byte-mode payload decode
    expect((cw[0] >> 4) & 0xf).toBe(0b0100);
    const len = ((cw[0] & 0xf) << 4) | ((cw[1] >> 4) & 0xf);
    expect(len).toBe(payload.length);
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = ((cw[1 + i] & 0xf) << 4) | ((cw[2 + i] >> 4) & 0xf);
    }
    expect(new TextDecoder().decode(bytes)).toBe(payload);
  });
});
