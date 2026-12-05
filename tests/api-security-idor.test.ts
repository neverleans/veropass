import { describe, expect, it } from "vitest";
import { GET as getVault } from "@/app/api/vault/[profileId]/route";
import { POST as uploadDoc } from "@/app/api/vault/[profileId]/upload/route";
import { POST as decideCompliance } from "@/app/api/compliance/[profileId]/decision/route";
import { POST as verifyCredential } from "@/app/api/credentials/verify/route";
import { POST as resetDemo } from "@/app/api/demo/reset/route";
import { issueSignedActorToken } from "@/infrastructure/session-token";

describe("API Integration & Server-Side Security (HMAC Signed Tokens + Anti-IDOR + Revocation + SD-JWT)", () => {
  const sessionId = "vitest-api-security-session";

  it("rejects unsigned/forged tokens with HTTP 401 and cross-profile IDOR with HTTP 403", async () => {
    const setupAnalystToken = issueSignedActorToken({
      role: "analyst",
      displayName: "Test Setup Analyst",
      sessionId,
    });
    await resetDemo(
      new Request("http://localhost/api/demo/reset", {
        method: "POST",
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": setupAnalystToken,
        },
      }),
    );

    // 1. Unsigned header spoofing x-actor-role: analyst MUST fail with 401
    const unsignedRes = await getVault(
      new Request("http://localhost/api/vault/TESTE-001", {
        method: "GET",
        headers: {
          "x-veropass-session": sessionId,
          "x-actor-role": "analyst",
        },
      }),
      { params: Promise.resolve({ profileId: "TESTE-001" }) },
    );
    expect(unsignedRes.status).toBe(401);

    // 2. Tampered HMAC token MUST fail with 401
    const investorTwoToken = issueSignedActorToken({
      role: "investor",
      profileId: "TESTE-002",
      displayName: "Carlos Eduardo Mendes",
      sessionId,
    });
    const tamperedToken = `${investorTwoToken.slice(0, -4)}XXXX`;
    const tamperedRes = await getVault(
      new Request("http://localhost/api/vault/TESTE-001", {
        method: "GET",
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": tamperedToken,
        },
      }),
      { params: Promise.resolve({ profileId: "TESTE-001" }) },
    );
    expect(tamperedRes.status).toBe(401);

    // 3. Valid signed TESTE-002 investor token trying to read TESTE-001 MUST fail with 403 IDOR_FORBIDDEN
    const idorRes = await getVault(
      new Request("http://localhost/api/vault/TESTE-001", {
        method: "GET",
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": investorTwoToken,
        },
      }),
      { params: Promise.resolve({ profileId: "TESTE-001" }) },
    );
    expect(idorRes.status).toBe(403);
    const idorBody = await idorRes.json();
    expect(idorBody.code).toBe("IDOR_FORBIDDEN");

    // 4. Same signed token accessing OWN vault succeeds (200)
    const ownRes = await getVault(
      new Request("http://localhost/api/vault/TESTE-002", {
        method: "GET",
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": investorTwoToken,
        },
      }),
      { params: Promise.resolve({ profileId: "TESTE-002" }) },
    );
    expect(ownRes.status).toBe(200);
  });

  it("completes full E2E flow including SD-JWT issuance AND immediate revocation on status reversal", async () => {
    const e2eSession = "vitest-e2e-lifecycle";
    const analystToken = issueSignedActorToken({
      role: "analyst",
      displayName: "Ana Paula (Compliance)",
      sessionId: e2eSession,
    });
    await resetDemo(
      new Request("http://localhost/api/demo/reset", {
        method: "POST",
        headers: {
          "x-veropass-session": e2eSession,
          "x-veropass-token": analystToken,
        },
      }),
    );

    const investorToken = issueSignedActorToken({
      role: "investor",
      profileId: "TESTE-002",
      displayName: "Carlos Eduardo Mendes",
      sessionId: e2eSession,
    });

    // 1. Investor resubmits legible v2 proof of address
    const upRes = await uploadDoc(
      new Request("http://localhost/api/vault/TESTE-002/upload", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": e2eSession,
          "x-veropass-token": investorToken,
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
          "x-veropass-token": investorToken,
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
          "x-veropass-token": analystToken,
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

    // 5. Analyst reverses decision to rejected -> MUST revoke SD-JWT immediately & fail subsequent verification (409)
    const revokeRes = await decideCompliance(
      new Request("http://localhost/api/compliance/TESTE-002/decision", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": e2eSession,
          "x-veropass-token": analystToken,
        },
        body: JSON.stringify({
          decision: "rejected",
          analystName: "Ana Paula (Compliance)",
          justification: "Novo alerta pós-aprovação exige revogação imediata.",
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-002" }) },
    );
    expect(revokeRes.status).toBe(200);
    const revokeData = await revokeRes.json();
    expect(revokeData.credential).toBeNull();
    expect(revokeData.auditLog.some((e: { action: string }) => e.action === "SD_JWT_CREDENTIAL_REVOKED")).toBe(true);

    const postRevokeVerify = await verifyCredential(
      new Request("http://localhost/api/credentials/verify", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": e2eSession,
        },
        body: JSON.stringify({
          profileId: "TESTE-002",
          selectedClaims: ["kyc_approved"],
        }),
      }),
    );
    expect(postRevokeVerify.status).toBe(409);
  });
});
