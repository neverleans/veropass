import { describe, expect, it } from "vitest";
import { POST as postDecision } from "@/app/api/compliance/[profileId]/decision/route";
import { POST as postVerify } from "@/app/api/credentials/verify/route";
import { POST as postCounterparties } from "@/app/api/credentials/counterparties/route";
import { issueSignedActorToken } from "@/infrastructure/session-token";
import { evictLocalSessionCache, resetDemoSession } from "@/infrastructure/demo-store";
import {
  deserializeSignedSessionState,
  SERVERLESS_STATE_HEADER,
} from "@/infrastructure/serverless-state";

describe("Stateless HMAC-signed serverless session sync (Vercel cold-start resilience)", () => {
  it("preserves approved SD-JWT credential & audit chain across a full cold-start Lambda eviction", async () => {
    const sessionId = "vitest-serverless-coldstart";
    resetDemoSession(sessionId);

    const analystToken = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Ana Paula Ribeiro",
    });

    // Container A: analyst approves TESTE-001 -> issues Ed25519 SD-JWT & returns signed state header
    const decReq = new Request("http://localhost:3000/api/compliance/TESTE-001/decision", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-veropass-token": analystToken,
      },
      body: JSON.stringify({
        decision: "approved",
        analystName: "Ana Paula Ribeiro",
        justification: "Approved for cross-lambda serverless persistence test.",
      }),
    });

    const decRes = await postDecision(decReq, { params: Promise.resolve({ profileId: "TESTE-001" }) });
    expect(decRes.status).toBe(200);

    const signedState = decRes.headers.get(SERVERLESS_STATE_HEADER);
    expect(signedState).toBeTruthy();
    expect(signedState!.startsWith("vps2.")).toBe(true);
    // Keep comfortably below Vercel's 16 KB single-header budget
    expect(signedState!.length).toBeLessThan(8_000);

    // Simulate Container B: completely evict in-memory Map + /tmp snapshot!
    evictLocalSessionCache(sessionId);

    // Container B verifies SD-JWT using ONLY the signed serverless state header
    const verReq = new Request("http://localhost:3000/api/credentials/verify", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        [SERVERLESS_STATE_HEADER]: signedState!,
      },
      body: JSON.stringify({
        profileId: "TESTE-001",
        selectedClaims: ["kyc_approved", "over_18", "sanctions_clear"],
      }),
    });
    const verRes = await postVerify(verReq);
    expect(verRes.status).toBe(200);
    const verBody = (await verRes.json()) as {
      verification: { valid: boolean; piiExposed: boolean };
    };
    expect(verBody.verification.valid).toBe(true);
    expect(verBody.verification.piiExposed).toBe(false);

    // Evict again -> Container C runs 3-counterparty Digital Wealth verification cleanly!
    evictLocalSessionCache(sessionId);
    const cpReq = new Request("http://localhost:3000/api/credentials/counterparties", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        [SERVERLESS_STATE_HEADER]: signedState!,
      },
      body: JSON.stringify({ profileId: "TESTE-001" }),
    });
    const cpRes = await postCounterparties(cpReq);
    expect(cpRes.status).toBe(200);
    const cpBody = (await cpRes.json()) as { zeroPiiAcrossAll: boolean; results: unknown[] };
    expect(cpBody.zeroPiiAcrossAll).toBe(true);
    expect(cpBody.results.length).toBe(3);
  });

  it("rejects tampered HMAC signatures and mismatched session IDs on x-veropass-state", async () => {
    const sessionId = "vitest-serverless-tamper";
    resetDemoSession(sessionId);

    const analystToken = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Ana Paula Ribeiro",
    });

    const decReq = new Request("http://localhost:3000/api/compliance/TESTE-001/decision", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-veropass-token": analystToken,
      },
      body: JSON.stringify({
        decision: "approved",
        analystName: "Ana Paula Ribeiro",
        justification: "Approved for tamper test.",
      }),
    });
    const decRes = await postDecision(decReq, { params: Promise.resolve({ profileId: "TESTE-001" }) });
    const signedState = decRes.headers.get(SERVERLESS_STATE_HEADER)!;

    // 1. Tampered signature -> rejected
    const tampered = `${signedState.slice(0, -4)}ZZZZ`;
    expect(deserializeSignedSessionState(tampered, sessionId)).toBeNull();

    // 2. Wrong sessionId -> rejected (prevents cross-session replay)
    expect(deserializeSignedSessionState(signedState, "other-session-id")).toBeNull();
  });
});
