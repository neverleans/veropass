import { describe, expect, it } from "vitest";
import { PATCH as patchOnboarding } from "@/app/api/onboarding/[profileId]/route";
import { POST as postDecision } from "@/app/api/compliance/[profileId]/decision/route";
import { POST as postUpload } from "@/app/api/vault/[profileId]/upload/route";
import { issueSignedActorToken } from "@/infrastructure/session-token";
import { getOrCreateDemoSession, resetDemoSession } from "@/infrastructure/demo-store";

describe("PR #7 flows: divergence explanation, resume link audit, and structured analyst resubmission", () => {
  it("persists TESTE-003 divergence explanation, audits it, and injects it into PAUSE agent evidence", async () => {
    const sessionId = "vitest-pr7-divergence";
    resetDemoSession(sessionId);
    const investorToken = issueSignedActorToken({
      sessionId,
      role: "investor",
      profileId: "TESTE-003",
      displayName: "Roberto Almeida Prado",
    });

    const req = new Request("http://localhost:3000/api/onboarding/TESTE-003", {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-veropass-token": investorToken,
      },
      body: JSON.stringify({
        divergenceExplanation: {
          kind: "two_residences",
          note: "Resido no Rio e mantenho escritório em BH.",
          attachmentName: "FICTICIO_IPTU_RJ.pdf",
        },
        resumeEmailSentTo: "roberto.prado@ficticio.veropass.demo",
      }),
    });

    const res = await patchOnboarding(req, { params: Promise.resolve({ profileId: "TESTE-003" }) });
    expect(res.status).toBe(200);

    const payload = (await res.json()) as {
      activeCase: { divergenceExplanation?: { kind: string; note: string; attachmentName?: string } };
      opinion: { evidences: Array<{ id: string; finding: { pt: string; en: string } }> };
    };

    expect(payload.activeCase.divergenceExplanation?.kind).toBe("two_residences");
    expect(payload.activeCase.divergenceExplanation?.attachmentName).toBe("FICTICIO_IPTU_RJ.pdf");

    const explanationEv = payload.opinion.evidences.find((e) => e.id === "ev-investor-explanation");
    expect(explanationEv).toBeDefined();
    expect(explanationEv?.finding.pt).toContain("Resido no Rio");

    const session = getOrCreateDemoSession(sessionId);
    const actions = session.auditLog.filter((e) => e.profileId === "TESTE-003").map((e) => e.action);
    expect(actions).toContain("INVESTOR_EXPLANATION_SUBMITTED");
    expect(actions).toContain("RESUME_LINK_SENT");
  });

  it("creates a structured analyst resubmission request and auto-resolves it when investor uploads a clean version", async () => {
    const sessionId = "vitest-pr7-resubmission";
    resetDemoSession(sessionId);
    const analystToken = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Ana Paula Ribeiro",
    });
    const investorToken = issueSignedActorToken({
      sessionId,
      role: "investor",
      profileId: "TESTE-001",
      displayName: "Mariana Costa Silva",
    });

    // Analyst requests re-upload of identity document
    const decReq = new Request("http://localhost:3000/api/compliance/TESTE-001/decision", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-veropass-token": analystToken,
      },
      body: JSON.stringify({
        decision: "action_required",
        analystName: "Ana Paula Ribeiro",
        justification: "Identidade desfocada — enviar foto nítida.",
        resubmissionRequest: {
          category: "identity",
          reasonCode: "blur",
          message: "Envie a foto da CNH em boa iluminação.",
        },
      }),
    });

    const decRes = await postDecision(decReq, { params: Promise.resolve({ profileId: "TESTE-001" }) });
    expect(decRes.status).toBe(200);
    const decBody = (await decRes.json()) as {
      activeCase: {
        status: string;
        resubmissionRequests?: Array<{ category: string; resolved: boolean; message: string }>;
      };
      auditLog: Array<{ action: string }>;
    };
    expect(decBody.activeCase.status).toBe("action_required");
    expect(decBody.activeCase.resubmissionRequests?.length).toBe(1);
    expect(decBody.activeCase.resubmissionRequests?.[0].resolved).toBe(false);
    // Single consolidated RESUBMISSION_REQUESTED audit entry (no duplicate HUMAN_DECISION_ACTION_REQUIRED)
    const actions = decBody.auditLog.map((e) => e.action);
    expect(actions.filter((a) => a === "RESUBMISSION_REQUESTED")).toHaveLength(1);
    expect(actions.filter((a) => a === "HUMAN_DECISION_ACTION_REQUIRED")).toHaveLength(0);

    // Investor uploads a readable identity version -> auto-resolves request
    const uploadReq = new Request("http://localhost:3000/api/vault/TESTE-001/upload", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-veropass-token": investorToken,
      },
      body: JSON.stringify({
        category: "identity",
        fileName: "FICTICIO_CNH_Mariana_v2.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 240_000,
        simulateGoodQuality: true,
      }),
    });
    const upRes = await postUpload(uploadReq, { params: Promise.resolve({ profileId: "TESTE-001" }) });
    expect(upRes.status).toBe(200);

    const upBody = (await upRes.json()) as {
      activeCase: {
        status: string;
        resubmissionRequests?: Array<{ category: string; resolved: boolean }>;
      };
    };
    expect(upBody.activeCase.status).toBe("under_review");
    expect(upBody.activeCase.resubmissionRequests?.[0].resolved).toBe(true);
  });
});
