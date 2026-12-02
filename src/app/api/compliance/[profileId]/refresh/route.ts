import { NextResponse } from "next/server";
import { authorizeProfileAccess } from "@/domain/vault/vault-service";
import { runComplianceOpinionAgent } from "@/domain/compliance-agent/agent";
import { appendAuditEntry, verifyAuditChain } from "@/domain/compliance-agent/audit-log";
import {
  attachSessionStateHeader,
  getOrCreateDemoSession,
  persistDemoSession,
} from "@/infrastructure/demo-store";
import {
  getConfiguredLlmProvider,
  maybeEnrichComplianceOpinion,
} from "@/infrastructure/llm-adapter";
import { resolveAuthenticatedActor } from "@/infrastructure/session-auth";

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
  if (!investorCase) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const prevDecision = session.opinions[profileId]?.humanDecision;
  const baseOpinion = runComplianceOpinionAgent(investorCase);
  const enriched = await maybeEnrichComplianceOpinion(investorCase, baseOpinion);
  if (prevDecision && investorCase.status === prevDecision.decision) {
    enriched.humanDecision = prevDecision;
  }
  session.opinions[profileId] = enriched;

  session.auditLog = appendAuditEntry(session.auditLog, {
    profileId,
    actorRole: "analyst",
    actorName: resolved.actor.displayName,
    action: "COMPLIANCE_AGENT_RERUN",
    summary: {
      pt: `Agente de Parecer reexecutado (${enriched.engineMode}) — risco sugerido: ${enriched.suggestedRisk.toUpperCase()}.`,
      en: `Compliance Opinion Agent re-executed (${enriched.engineMode}) — suggested risk: ${enriched.suggestedRisk.toUpperCase()}.`,
    },
  });
  persistDemoSession(session);

  return attachSessionStateHeader(
    NextResponse.json({
      opinion: enriched,
      llmProviderConfigured: getConfiguredLlmProvider(),
      auditLog: session.auditLog.filter((e) => e.profileId === profileId),
      auditChainVerification: verifyAuditChain(session.auditLog),
    }),
    session,
  );
}
