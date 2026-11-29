import { NextResponse } from "next/server";
import { DOCUMENT_MATRIX, INTERNATIONAL_LEGAL_GLOSSARY } from "@/domain/onboarding/synthetic-profiles";
import { authorizeProfileAccess, buildVaultChecklist } from "@/domain/vault/vault-service";
import { verifyAuditChain } from "@/domain/compliance-agent/audit-log";
import { getOrCreateDemoSession } from "@/infrastructure/demo-store";
import { extractActorSession, extractSessionId } from "@/infrastructure/session-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const profileId = url.searchParams.get("profileId") || "TESTE-001";
  const sessionId = extractSessionId(request.headers);
  const actor = extractActorSession(request.headers);
  const session = getOrCreateDemoSession(sessionId);

  const investorCase = session.cases[profileId];
  if (!investorCase) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  // Allow analyst & matching investor; block cross-profile investor reads
  if (actor.role === "investor") {
    const auth = authorizeProfileAccess(actor, profileId, "vault_read");
    if (!auth.allowed) {
      return NextResponse.json({ error: auth.reason, code: auth.code }, { status: auth.status });
    }
  }

  const allProfilesSummary = Object.values(session.cases).map((c) => ({
    profileId: c.profileId,
    code: c.code,
    fullName: c.form.fullName,
    status: c.status,
    scenarioBadge: c.scenarioBadge,
    scenarioDescription: c.scenarioDescription,
    suggestedRisk: session.opinions[c.profileId]?.suggestedRisk ?? "low",
    hasCredential: Boolean(session.credentials[c.profileId]),
  }));

  return NextResponse.json({
    sessionId: session.sessionId,
    activeCase: investorCase,
    checklist: buildVaultChecklist(investorCase.documents),
    opinion: session.opinions[profileId],
    credential: session.credentials[profileId] ?? null,
    auditLog: session.auditLog.filter((e) => e.profileId === profileId),
    auditChainVerification: verifyAuditChain(session.auditLog),
    allProfiles: allProfilesSummary,
    documentMatrix: DOCUMENT_MATRIX,
    legalGlossary: INTERNATIONAL_LEGAL_GLOSSARY,
  });
}
