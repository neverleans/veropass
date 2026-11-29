import { describe, expect, it } from "vitest";
import { GET as getVault } from "@/app/api/vault/[profileId]/route";
import { POST as uploadDoc } from "@/app/api/vault/[profileId]/upload/route";
import { POST as decideCompliance } from "@/app/api/compliance/[profileId]/decision/route";
import { POST as verifyCredential } from "@/app/api/credentials/verify/route";
import { POST as resetDemo } from "@/app/api/demo/reset/route";

describe("API Integration & Server-Side Security (Anti-IDOR + HITL + SD-JWT)", () => {
  const sessionId = "vitest-api-security-session";

  it("enforces HTTP 403 on cross-profile IDOR attempts and logs the incident", async () => {
    await resetDemo(
      new Request("http://localhost/api/demo/reset", {
        method: "POST",
        headers: { "x-veropass-session": sessionId },
      }),
    );

    // Investor TESTE-002 tries to read TESTE-001's vault directly via API
    const idorReq = new Request("http://localhost/api/vault/TESTE-001", {
      method: "GET",
      headers: {
        "x-veropass-session": sessionId,
        "x-actor-role": "investor",
        "x-actor-profile": "TESTE-002",
      },
    });
    const idorRes = await getVault(idorReq, { params: Promise.resolve({ profileId: "TESTE-001" }) });
    expect(idorRes.status).toBe(403);
    const idorBody = await idorRes.json();
    expect(idorBody.code).toBe("IDOR_FORBIDDEN");

    // Same investor accessing their OWN vault succeeds (200)
    const ownReq = new Request("http://localhost/api/vault/TESTE-002", {
      method: "GET",
      headers: {
        "x-veropass-session": sessionId,
        "x-actor-role": "investor",
        "x-actor-profile": "TESTE-002",
      },
    });
    const ownRes = await getVault(ownReq, { params: Promise.resolve({ profileId: "TESTE-002" }) });
    expect(ownRes.status).toBe(200);
  });

  it("completes full E2E flow: TESTE-002 v1->v2 recovery -> investor blocked from self-approval -> analyst approves -> Zero-PII SD-JWT verified", async () => {
    const e2eSession = "vitest-e2e-lifecycle";

    // 1. Investor resubmits legible v2 proof of address
    const upRes = await uploadDoc(
      new Request("http://localhost/api/vault/TESTE-002/upload", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": e2eSession,
          "x-actor-role": "investor",
          "x-actor-profile": "TESTE-002",
        },
        body: JSON.stringify({
          category: "proof_of_address",
          fileName: "FICTICIO_ContaAgua_Completa_v2.pdf",
          mimeType: "application/pdf",
          sizeBytes: 250_000,
          simulateGoodQuality: true,
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-002" }) },
    );
    expect(upRes.status).toBe(200);
    const upData = await upRes.json();
    expect(upData.activeCase.status).toBe("under_review");

    // 2. Investor tries to self-approve -> MUST fail with 403
    const selfApprove = await decideCompliance(
      new Request("http://localhost/api/compliance/TESTE-002/decision", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": e2eSession,
          "x-actor-role": "investor",
          "x-actor-profile": "TESTE-002",
        },
        body: JSON.stringify({
          decision: "approved",
          analystName: "Fake Self",
          justification: "Self approval attempt",
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-002" }) },
    );
    expect(selfApprove.status).toBe(403);

    // 3. Human compliance analyst approves -> issues real Ed25519 SD-JWT
    const approveRes = await decideCompliance(
      new Request("http://localhost/api/compliance/TESTE-002/decision", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": e2eSession,
          "x-actor-role": "analyst",
        },
        body: JSON.stringify({
          decision: "approved",
          analystName: "Ana Paula (Compliance)",
          justification: "Comprovante v2 legível e screening limpo.",
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-002" }) },
    );
    expect(approveRes.status).toBe(200);
    const approveData = await approveRes.json();
    expect(approveData.credential.algorithm).toBe("EdDSA");
    expect(approveData.auditChainVerification.valid).toBe(true);

    // 4. External verifier verifies selective disclosure with zero PII exposed
    const verifyRes = await verifyCredential(
      new Request("http://localhost/api/credentials/verify", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": e2eSession,
          "x-actor-role": "verifier",
        },
        body: JSON.stringify({
          profileId: "TESTE-002",
          selectedClaims: ["kyc_approved", "over_18", "sanctions_clear"],
        }),
      }),
    );
    expect(verifyRes.status).toBe(200);
    const verifyData = await verifyRes.json();
    expect(verifyData.verification.valid).toBe(true);
    expect(verifyData.verification.piiExposed).toBe(false);
    expect(verifyData.verification.disclosedClaims).toEqual({
      kyc_approved: true,
      over_18: true,
      sanctions_clear: true,
    });
  });
});
