import { NextResponse } from "next/server";
import { authorizeProfileAccess, buildVaultChecklist } from "@/domain/vault/vault-service";
import { appendAuditEntry } from "@/domain/compliance-agent/audit-log";
import { getOrCreateDemoSession } from "@/infrastructure/demo-store";
import { extractActorSession, extractSessionId } from "@/infrastructure/session-auth";

/**
 * Protected Document Vault Read Endpoint.
 * Enforces strict server-side RBAC + Anti-IDOR checks (04-guia.md L39 & OWASP Authorization).
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ profileId: string }> },
) {
  const { profileId } = await context.params;
  const sessionId = extractSessionId(request.headers);
  const actor = extractActorSession(request.headers);
  const session = getOrCreateDemoSession(sessionId);

  const auth = authorizeProfileAccess(actor, profileId, "vault_read");
  if (!auth.allowed) {
    session.auditLog = appendAuditEntry(session.auditLog, {
      profileId: actor.profileId ?? profileId,
      actorRole: actor.role,
      actorName: actor.displayName,
      action: "SECURITY_IDOR_BLOCKED",
      summary: auth.reason,
    });
    return NextResponse.json(
      {
        allowed: false,
        status: 403,
        code: auth.code,
        reason: auth.reason,
        attemptedTarget: profileId,
        actorSession: { role: actor.role, profileId: actor.profileId ?? null },
      },
      { status: 403 },
    );
  }

  const investorCase = session.cases[profileId];
  if (!investorCase) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({
    allowed: true,
    profileId,
    documents: investorCase.documents,
    checklist: buildVaultChecklist(investorCase.documents),
  });
}
