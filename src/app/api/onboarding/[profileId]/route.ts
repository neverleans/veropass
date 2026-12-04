import { NextResponse } from "next/server";
import { z } from "zod";
import { appendDocumentVersion, authorizeProfileAccess } from "@/domain/vault/vault-service";
import { validateInvestorForm } from "@/domain/onboarding/validators";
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

const StrictFormSchema = z.object({
  fullName: z.string().min(2).max(120),
  cpf: z.string().min(11).max(18),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  email: z.string().email(),
  cep: z.string().min(8).max(12),
  street: z.string().min(3).max(200),
  city: z.string().min(2).max(100),
  state: z.string().min(2).max(4),
  taxResidencyCountry: z.string().min(2).max(80),
  sourceOfFunds: z.enum(["salary", "business_dividends", "investments", "property_sale"]),
  monthlyIncomeBand: z.enum(["up_to_10k", "10k_to_30k", "30k_to_80k", "above_80k"]),
  estimatedInitialDepositUsd: z.number().min(100).max(10_000_000),
  pepSelfDeclared: z.boolean(),
  acceptedTerms: z.boolean(),
  understoodEnglishTerms: z.boolean(),
});

const DraftFormSchema = z.object({
  fullName: z.string().max(120),
  cpf: z.string().max(18),
  birthDate: z.string().max(20),
  email: z.string().max(160),
  cep: z.string().max(12),
  street: z.string().max(200),
  city: z.string().max(100),
  state: z.string().max(4),
  taxResidencyCountry: z.string().max(80),
  sourceOfFunds: z.enum(["salary", "business_dividends", "investments", "property_sale"]),
  monthlyIncomeBand: z.enum(["up_to_10k", "10k_to_30k", "30k_to_80k", "above_80k"]),
  estimatedInitialDepositUsd: z.number().min(0).max(10_000_000),
  pepSelfDeclared: z.boolean(),
  acceptedTerms: z.boolean(),
  understoodEnglishTerms: z.boolean(),
});

const PatchOnboardingSchema = z.object({
  draft: z.boolean().optional(),
  currentStep: z.number().int().min(1).max(6).optional(),
  activeUserSeconds: z.number().int().min(0).max(86400).optional(),
  submit: z.boolean().optional(),
  resumeEmailSentTo: z.string().email().optional(),
  divergenceExplanation: z
    .object({
      kind: z.enum(["two_residences", "moved_recently"]),
      note: z.string().max(400).default(""),
      attachmentName: z.string().max(160).optional(),
    })
    .nullable()
    .optional(),
  form: DraftFormSchema.optional(),
});

export async function PATCH(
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
  const parsed = PatchOnboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const isDraftSave = Boolean(parsed.data.draft) && !parsed.data.submit;

  if (parsed.data.form) {
    if (!isDraftSave) {
      const strictParsed = StrictFormSchema.safeParse(parsed.data.form);
      if (!strictParsed.success) {
        return NextResponse.json(
          { error: "Invalid payload", issues: strictParsed.error.flatten() },
          { status: 400 },
        );
      }
      const validationIssues = validateInvestorForm(strictParsed.data);
      if (validationIssues.length > 0) {
        return NextResponse.json({ error: "Validation failed", validationIssues }, { status: 422 });
      }
      investorCase.form = strictParsed.data;
    } else {
      investorCase.form = parsed.data.form;
    }
  }

  if (typeof parsed.data.currentStep === "number") {
    investorCase.currentStep = parsed.data.currentStep;
  }

  if (typeof parsed.data.activeUserSeconds === "number") {
    investorCase.metrics.activeUserSeconds = parsed.data.activeUserSeconds;
  }

  const nowIso = new Date().toISOString();
  investorCase.metrics.lastSavedAt = nowIso;

  // Auto-generate electronic W-8BEN / Terms contract v1 once both terms checkboxes are confirmed
  if (
    investorCase.form.acceptedTerms &&
    investorCase.form.understoodEnglishTerms &&
    (investorCase.documents.find((d) => d.category === "contract")?.versions.length ?? 0) === 0
  ) {
    investorCase.documents = appendDocumentVersion(
      investorCase.documents,
      profileId,
      "contract",
      {
        fileName: `FICTICIO_W8BEN_Termo_${investorCase.code}.pdf`,
        mimeType: "application/pdf",
        sizeBytes: 145_000,
        simulateGoodQuality: true,
        investorForm: investorCase.form,
      },
    );
  }

  if (parsed.data.divergenceExplanation !== undefined) {
    if (parsed.data.divergenceExplanation === null) {
      investorCase.divergenceExplanation = null;
    } else {
      const exp = parsed.data.divergenceExplanation;
      investorCase.divergenceExplanation = {
        kind: exp.kind,
        note: exp.note.trim(),
        attachmentName: exp.attachmentName?.trim() || undefined,
        submittedAt: nowIso,
      };
      const kindPt =
        exp.kind === "two_residences" ? "tenho duas residências" : "mudei recentemente";
      const kindEn = exp.kind === "two_residences" ? "two residences" : "moved recently";
      session.auditLog = appendAuditEntry(session.auditLog, {
        profileId,
        actorRole: resolved.actor.role,
        actorName: investorCase.form.fullName.trim() || resolved.actor.displayName,
        action: "INVESTOR_EXPLANATION_SUBMITTED",
        summary: {
          pt: `Justificativa de divergência enviada (${kindPt})${exp.note.trim() ? `: "${exp.note.trim()}"` : ""}${exp.attachmentName ? ` · anexo ${exp.attachmentName}` : ""}.`,
          en: `Address mismatch explanation submitted (${kindEn})${exp.note.trim() ? `: "${exp.note.trim()}"` : ""}${exp.attachmentName ? ` · attachment ${exp.attachmentName}` : ""}.`,
        },
      });
    }
  }

  if (parsed.data.resumeEmailSentTo) {
    session.auditLog = appendAuditEntry(session.auditLog, {
      profileId,
      actorRole: resolved.actor.role,
      actorName: investorCase.form.fullName.trim() || resolved.actor.displayName,
      action: "RESUME_LINK_SENT",
      summary: {
        pt: `Link simulado para continuar o cadastro depois (etapa ${investorCase.currentStep} de 6) registrado para ${parsed.data.resumeEmailSentTo}.`,
        en: `Simulated resume-later link (step ${investorCase.currentStep} of 6) recorded for ${parsed.data.resumeEmailSentTo}.`,
      },
    });
  }

  if (parsed.data.submit) {
    const hasRejectedDoc = investorCase.documents.some(
      (d) => d.versions[d.versions.length - 1]?.status === "rejected",
    );
    const hasMissingDoc = investorCase.documents.some((d) => d.versions.length === 0);
    const hasOpenReq = (investorCase.resubmissionRequests ?? []).some((r) => !r.resolved);
    const needsAction = hasRejectedDoc || hasMissingDoc || hasOpenReq;
    investorCase.status = needsAction ? "action_required" : "under_review";
    investorCase.metrics.completedAt = nowIso;

    // Bug #10: revoke prior SD-JWT credential whenever re-submission re-opens review or pending state
    revokeCredentialIfPresent(
      session,
      profileId,
      resolved.actor.role,
      investorCase.form.fullName || resolved.actor.displayName,
      {
        pt: needsAction
          ? "reabertura de pendência documental no cadastro exige nova revisão humana."
          : "cadastro reenviado para nova revisão de compliance humana.",
        en: needsAction
          ? "onboarding reopened with document action required; new human review needed."
          : "onboarding resubmitted for fresh human compliance review.",
      },
    );

    session.auditLog = appendAuditEntry(session.auditLog, {
      profileId,
      actorRole: resolved.actor.role,
      actorName: investorCase.form.fullName || resolved.actor.displayName,
      action: "ONBOARDING_SUBMITTED",
      summary: {
        pt: `Cadastro enviado em ${investorCase.metrics.activeUserSeconds}s de tempo ativo (${needsAction ? "com pendência documental" : "encaminhado para revisão humana"}).`,
        en: `Onboarding submitted in ${investorCase.metrics.activeUserSeconds}s active time (${needsAction ? "with pending document" : "routed to human review"}).`,
      },
    });
  }

  refreshCaseDerivedState(session, profileId);
  persistDemoSession(session);

  return attachSessionStateHeader(
    NextResponse.json({
      activeCase: investorCase,
      opinion: session.opinions[profileId],
    }),
    session,
  );
}
