import { NextResponse } from "next/server";
import { DOCUMENT_MATRIX, INTERNATIONAL_LEGAL_GLOSSARY } from "@/domain/onboarding/synthetic-profiles";
import { authorizeProfileAccess, buildVaultChecklist } from "@/domain/vault/vault-service";
import { verifyAuditChain } from "@/domain/compliance-agent/audit-log";
import {
  attachSessionStateHeader,
  ensureBlankInvestorCase,
  getOrCreateDemoSession,
} from "@/infrastructure/demo-store";
import { resolveAuthenticatedActor } from "@/infrastructure/session-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const profileId = url.searchParams.get("profileId") || "TESTE-001";
  const createBlank = url.searchParams.get("create") === "1";
  const resolved = resolveAuthenticatedActor(request.headers);

  if (!resolved.authenticated || !resolved.actor) {
    return NextResponse.json(
      { code: resolved.authErrorCode, error: resolved.authErrorReason },
      { status: 401 },
    );
  }

  const session = getOrCreateDemoSession(resolved.sessionId, request.headers);
  if (profileId === "TESTE-004" && createBlank && !session.cases["TESTE-004"]) {
    ensureBlankInvestorCase(session);
  }
  const investorCase = session.cases[profileId];
  if (!investorCase) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  if (resolved.actor.role === "investor" || resolved.actor.role === "verifier") {
    const auth = authorizeProfileAccess(resolved.actor, profileId, "vault_read");
    if (!auth.allowed) {
      return NextResponse.json({ error: auth.reason, code: auth.code }, { status: auth.status });
    }
  }

  // Strictly scope profile list for investors so other investors' PII/risk/PEP/deposit never leaks.
  const visibleCases =
    resolved.actor.role === "investor" ? [investorCase] : Object.values(session.cases);

  const allProfilesSummary = visibleCases.map((c) => {
    const opinion = session.opinions[c.profileId];
    const latestDocs = c.documents.map((doc) => doc.versions[doc.versions.length - 1]).filter(Boolean);
    const openRequestsCount = (c.resubmissionRequests ?? []).filter((r) => !r.resolved).length;
    const pendingDocFlag =
      c.status === "action_required" ||
      latestDocs.some((v) => v.status === "rejected") ||
      openRequestsCount > 0;
    const mismatchFlag = latestDocs.some(
      (v) =>
        v.status === "ocr_verified" && v.extractedFields.some((field) => !field.matchesForm),
    );
    const pepFlag =
      c.form.pepSelfDeclared ||
      (opinion?.evidences.some(
        (ev) =>
          ev.severity !== "info" &&
          (ev.sourceId.startsWith("pep-") || /\bpep\b/i.test(ev.sourceName)),
      ) ??
        false) ||
      (opinion?.trace.some((step) => step.agentName === "SanctionsPepAgent" && step.outcome !== "clear") ??
        false);

    return {
      profileId: c.profileId,
      code: c.code,
      fullName: c.form.fullName.trim() || c.code,
      status: c.status,
      scenarioBadge: c.scenarioBadge,
      scenarioDescription: c.scenarioDescription,
      suggestedRisk: opinion?.suggestedRisk ?? "low",
      hasCredential: Boolean(session.credentials[c.profileId]),
      activeUserSeconds: c.metrics.activeUserSeconds,
      simulatedReviewWaitSeconds: c.metrics.simulatedReviewWaitSeconds,
      estimatedInitialDepositUsd: c.form.estimatedInitialDepositUsd,
      pepFlag,
      mismatchFlag,
      pendingDocFlag,
      unreadAlertsCount: pendingDocFlag ? 1 : 0,
    };
  });

  return attachSessionStateHeader(
    NextResponse.json({
      sessionId: session.sessionId,
      activeCase: investorCase,
      checklist: buildVaultChecklist(investorCase.documents),
      opinion: session.opinions[profileId],
      credential: session.credentials[profileId] ?? null,
      auditLog: session.auditLog.filter((e) => e.profileId === profileId),
      auditChainVerification: verifyAuditChain(session.auditLog, session.auditChainAnchorHash),
      allProfiles: allProfilesSummary,
      documentMatrix: DOCUMENT_MATRIX,
      legalGlossary: INTERNATIONAL_LEGAL_GLOSSARY,
    }),
    session,
  );
}
