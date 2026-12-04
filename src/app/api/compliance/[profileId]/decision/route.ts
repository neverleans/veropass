import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeProfileAccess } from "@/domain/vault/vault-service";
import { CATEGORY_LABELS, RESUBMISSION_REASON_LABELS } from "@/domain/onboarding/labels";
import { appendAuditEntry, verifyAuditChain } from "@/domain/compliance-agent/audit-log";
import { issueSdJwtCredential } from "@/domain/credentials/sd-jwt";
import {
  attachSessionStateHeader,
  getOrCreateDemoSession,
  persistDemoSession,
} from "@/infrastructure/demo-store";
import { resolveAuthenticatedActor } from "@/infrastructure/session-auth";

const DecisionSchema = z.object({
  decision: z.enum(["approved", "action_required", "rejected"]),
  analystName: z.string().min(2).max(100),
  justification: z.string().min(5).max(800),
  resubmissionRequest: z
    .object({
      category: z.enum(["identity", "proof_of_address", "tax_origin", "contract"]),
      reasonCode: z.enum(["crop", "blur", "expired", "mismatch", "other"]),
      message: z.string().min(5).max(400),
    })
    .optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ profileId: string }> },
) {
  const { profileId } = await context.params;
  const resolved = resolveAuthenticatedActor(request.headers);

  if (!resolved.authenticated || !resolved.actor) {
    return NextResponse.json(
      { code: resolved.authErrorCode, error: resolved.authErrorReason },
      { status: 401 },
    );
  }

  const auth = authorizeProfileAccess(resolved.actor, profileId, "analyst_decision");
  if (!auth.allowed) {
    return NextResponse.json({ code: auth.code, error: auth.reason }, { status: auth.status });
  }

  const session = getOrCreateDemoSession(resolved.sessionId, request.headers);
  const investorCase = session.cases[profileId];
  const opinion = session.opinions[profileId];
  if (!investorCase || !opinion) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = DecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide decision, analystName, and justification (min 5 chars)." },
      { status: 400 },
    );
  }

  const decidedAt = new Date().toISOString();
  investorCase.status = parsed.data.decision;
  investorCase.metrics.lastSavedAt = decidedAt;
  opinion.humanDecision = {
    decision: parsed.data.decision,
    analystName: parsed.data.analystName,
    justification: parsed.data.justification,
    decidedAt,
  };

  const decisionLabel: Record<
    "approved" | "action_required" | "rejected",
    { pt: string; en: string }
  > = {
    approved: { pt: "Aprovado", en: "Approved" },
    action_required: { pt: "Pendência", en: "Action required" },
    rejected: { pt: "Recusado", en: "Rejected" },
  };

  if (parsed.data.decision === "action_required" && parsed.data.resubmissionRequest) {
    const req = parsed.data.resubmissionRequest;
    const reasonLabel = RESUBMISSION_REASON_LABELS[req.reasonCode];
    const existing = investorCase.resubmissionRequests ?? [];
    investorCase.resubmissionRequests = [
      ...existing,
      {
        id: `req-${Date.now()}`,
        category: req.category,
        reasonCode: req.reasonCode,
        reasonLabel,
        message: req.message.trim(),
        requestedBy: parsed.data.analystName,
        requestedAt: decidedAt,
        resolved: false,
      },
    ];
    // Log one consolidated auditable event for structured resubmission requests
    session.auditLog = appendAuditEntry(session.auditLog, {
      profileId,
      actorRole: "analyst",
      actorName: parsed.data.analystName,
      action: "RESUBMISSION_REQUESTED",
      summary: {
        pt: `Solicitação de reenvio (${CATEGORY_LABELS[req.category].pt} · ${reasonLabel.pt}) por ${parsed.data.analystName}: "${req.message.trim()}"`,
        en: `Document re-upload requested (${CATEGORY_LABELS[req.category].en} · ${reasonLabel.en}) by ${parsed.data.analystName}: "${req.message.trim()}"`,
      },
    });
  } else {
    session.auditLog = appendAuditEntry(session.auditLog, {
      profileId,
      actorRole: "analyst",
      actorName: parsed.data.analystName,
      action: `HUMAN_DECISION_${parsed.data.decision.toUpperCase()}`,
      summary: {
        pt: `Decisão humana registrada (${decisionLabel[parsed.data.decision].pt}) por ${parsed.data.analystName}: "${parsed.data.justification}"`,
        en: `Human decision recorded (${decisionLabel[parsed.data.decision].en}) by ${parsed.data.analystName}: "${parsed.data.justification}"`,
      },
    });

    if (parsed.data.decision === "approved" && investorCase.resubmissionRequests?.length) {
      investorCase.resubmissionRequests = investorCase.resubmissionRequests.map((r) => ({
        ...r,
        resolved: true,
      }));
    }
  }

  if (parsed.data.decision === "approved") {
    const credential = await issueSdJwtCredential(investorCase, parsed.data.analystName);
    session.credentials[profileId] = credential;
    session.auditLog = appendAuditEntry(session.auditLog, {
      profileId,
      actorRole: "analyst",
      actorName: parsed.data.analystName,
      action: "SD_JWT_CREDENTIAL_ISSUED",
      summary: {
        pt: `Credencial Verificável SD-JWT (Ed25519, Zero-PII) emitida com commitment ${credential.onChainCommitmentHash.slice(0, 14)}...`,
        en: `Zero-PII Ed25519 SD-JWT Verifiable Credential issued with commitment ${credential.onChainCommitmentHash.slice(0, 14)}...`,
      },
    });
  } else if (session.credentials[profileId]) {
    // Immediate revocation when analyst downgrades or rejects a previously approved investor
    const revokedId = session.credentials[profileId].credentialId;
    delete session.credentials[profileId];
    session.auditLog = appendAuditEntry(session.auditLog, {
      profileId,
      actorRole: "analyst",
      actorName: parsed.data.analystName,
      action: "SD_JWT_CREDENTIAL_REVOKED",
      summary: {
        pt: `Credencial SD-JWT (${revokedId}) revogada imediatamente após mudança de status para '${decisionLabel[parsed.data.decision].pt}'.`,
        en: `SD-JWT credential (${revokedId}) immediately revoked after status changed to '${decisionLabel[parsed.data.decision].en}'.`,
      },
    });
  }

  persistDemoSession(session);

  return attachSessionStateHeader(
    NextResponse.json({
      activeCase: investorCase,
      opinion,
      credential: session.credentials[profileId] ?? null,
      auditLog: session.auditLog.filter((e) => e.profileId === profileId),
      auditChainVerification: verifyAuditChain(session.auditLog, session.auditChainAnchorHash),
    }),
    session,
  );
}
