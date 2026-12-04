import { NextResponse } from "next/server";
import { z } from "zod";
import { validateDocumentUpload } from "@/domain/onboarding/validators";
import { CATEGORY_LABELS, DOC_STATUS_LABELS } from "@/domain/onboarding/labels";
import {
  appendDocumentVersion,
  authorizeProfileAccess,
  buildVaultChecklist,
} from "@/domain/vault/vault-service";
import { appendAuditEntry } from "@/domain/compliance-agent/audit-log";
import {
  attachSessionStateHeader,
  ensureBlankInvestorCase,
  getOrCreateDemoSession,
  persistDemoSession,
  refreshCaseDerivedState,
  revokeCredentialIfPresent,
} from "@/infrastructure/demo-store";
import { resolveAuthenticatedActor } from "@/infrastructure/session-auth";

const UploadSchema = z.object({
  category: z.enum(["identity", "proof_of_address", "tax_origin", "contract"]),
  fileName: z.string().min(3).max(160),
  mimeType: z.string().min(3).max(80),
  sizeBytes: z.number().int().positive(),
  simulateGoodQuality: z.boolean().default(true),
  ocrEngine: z.enum(["tesseract.js", "synthetic_fallback"]).optional(),
  ocrConfidence: z.number().min(0).max(1).optional(),
  ocrFields: z
    .array(
      z.object({
        key: z.string().min(1).max(60),
        labelPt: z.string().min(1).max(80),
        labelEn: z.string().min(1).max(80),
        value: z.string().min(1).max(240),
      }),
    )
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

  const auth = authorizeProfileAccess(resolved.actor, profileId, "vault_write");
  if (!auth.allowed) {
    return NextResponse.json({ code: auth.code, error: auth.reason }, { status: auth.status });
  }

  const session = getOrCreateDemoSession(resolved.sessionId, request.headers);
  if (profileId === "TESTE-004" && !session.cases["TESTE-004"]) {
    ensureBlankInvestorCase(session);
  }
  const investorCase = session.cases[profileId];
  if (!investorCase) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = UploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid upload payload" }, { status: 400 });
  }

  const fileIssue = validateDocumentUpload(
    parsed.data.fileName,
    parsed.data.mimeType,
    parsed.data.sizeBytes,
  );
  if (fileIssue) {
    return NextResponse.json(
      { error: fileIssue.message, fixAction: fileIssue.fixAction },
      { status: 422 },
    );
  }

  investorCase.documents = appendDocumentVersion(
    investorCase.documents,
    profileId,
    parsed.data.category,
    {
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes,
      simulateGoodQuality: parsed.data.simulateGoodQuality,
      investorForm: investorCase.form,
      ocrConfidence: parsed.data.ocrConfidence,
      ocrFields: parsed.data.ocrFields,
    },
  );

  const updatedDoc = investorCase.documents.find((d) => d.category === parsed.data.category)!;
  const latest = updatedDoc.versions[updatedDoc.versions.length - 1];

  // Auto-resolve matching analyst resubmission requests once a readable version is uploaded
  if (latest.status !== "rejected" && investorCase.resubmissionRequests?.length) {
    investorCase.resubmissionRequests = investorCase.resubmissionRequests.map((req) =>
      req.category === parsed.data.category ? { ...req, resolved: true } : req,
    );
  }

  const stillHasRejected = investorCase.documents.some(
    (d) => d.versions[d.versions.length - 1]?.status === "rejected",
  );
  const stillHasOpenRequest = (investorCase.resubmissionRequests ?? []).some((req) => !req.resolved);
  const prevStatus = investorCase.status;
  const neverSubmittedBlankCase =
    investorCase.code === "TESTE-004" &&
    !investorCase.metrics.completedAt &&
    (prevStatus === "draft" || prevStatus === "action_required");
  if (neverSubmittedBlankCase) {
    investorCase.status = stillHasRejected || stillHasOpenRequest ? "action_required" : "draft";
  } else if (prevStatus !== "draft" || stillHasRejected) {
    investorCase.status =
      stillHasRejected || stillHasOpenRequest ? "action_required" : "under_review";
  }
  investorCase.metrics.lastSavedAt = new Date().toISOString();

  const catLabel = CATEGORY_LABELS[parsed.data.category];
  const statusLabel = DOC_STATUS_LABELS[latest.status];

  session.auditLog = appendAuditEntry(session.auditLog, {
    profileId,
    actorRole: resolved.actor.role,
    actorName: resolved.actor.displayName,
    action: "DOCUMENT_VERSION_UPLOADED",
    summary: {
      pt: `Novo envio de ${catLabel.pt} v${latest.version} (${latest.fileName}) — status: ${statusLabel.pt}. Versões anteriores preservadas no Cofre.`,
      en: `Uploaded ${catLabel.en} v${latest.version} (${latest.fileName}) — status: ${statusLabel.en}. Previous versions preserved in Vault.`,
    },
  });

  // Bug #10: automatically revoke active SD-JWT credential when a previously approved case uploads a rejected/new document
  if (session.credentials[profileId] && (latest.status === "rejected" || prevStatus === "approved")) {
    revokeCredentialIfPresent(
      session,
      profileId,
      resolved.actor.role,
      resolved.actor.displayName,
      {
        pt:
          latest.status === "rejected"
            ? `documento ${catLabel.pt} v${latest.version} foi rejeitado pelo OCR, reabrindo pendência de compliance.`
            : `nova versão de ${catLabel.pt} v${latest.version} enviada após aprovação — requer nova revisão humana.`,
        en:
          latest.status === "rejected"
            ? `${catLabel.en} v${latest.version} failed OCR quality check, reopening compliance action.`
            : `new ${catLabel.en} v${latest.version} uploaded after approval — requires fresh human review.`,
      },
    );
  }

  refreshCaseDerivedState(session, profileId);
  persistDemoSession(session);

  return attachSessionStateHeader(
    NextResponse.json({
      activeCase: investorCase,
      latestVersionId: latest.versionId,
      checklist: buildVaultChecklist(investorCase.documents),
      opinion: session.opinions[profileId],
      credential: session.credentials[profileId] ?? null,
    }),
    session,
  );
}
