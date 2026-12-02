import { NextResponse } from "next/server";
import { authorizeProfileAccess, buildVaultChecklist } from "@/domain/vault/vault-service";
import { appendAuditEntry } from "@/domain/compliance-agent/audit-log";
import {
  attachSessionStateHeader,
  getOrCreateDemoSession,
  persistDemoSession,
} from "@/infrastructure/demo-store";
import { resolveAuthenticatedActor } from "@/infrastructure/session-auth";

/**
 * Protected Document Vault Read Endpoint.
 * Enforces HMAC-SHA256 signed session tokens + strict server-side RBAC / Anti-IDOR checks
 * (04-guia.md L39 & OWASP Authorization Cheat Sheet).
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ profileId: string }> },
) {
  const { profileId } = await context.params;
  const resolved = resolveAuthenticatedActor(request.headers);
  const session = getOrCreateDemoSession(resolved.sessionId, request.headers);

  if (!resolved.authenticated || !resolved.actor) {
    session.auditLog = appendAuditEntry(session.auditLog, {
      profileId,
      actorRole: "investor",
      actorName: "Unauthenticated / Forged Token",
      action: "SECURITY_TAMPERED_TOKEN_BLOCKED",
      summary: resolved.authErrorReason ?? {
        pt: "Token ausente ou adulterado bloqueado (401).",
        en: "Missing or tampered token blocked (401).",
      },
    });
    persistDemoSession(session);
    return attachSessionStateHeader(
      NextResponse.json(
        {
          allowed: false,
          status: 401,
          code: resolved.authErrorCode,
          reason: resolved.authErrorReason,
          attemptedTarget: profileId,
        },
        { status: 401 },
      ),
      session,
    );
  }

  const auth = authorizeProfileAccess(resolved.actor, profileId, "vault_read");
  if (!auth.allowed) {
    session.auditLog = appendAuditEntry(session.auditLog, {
      profileId: resolved.actor.profileId ?? profileId,
      actorRole: resolved.actor.role,
      actorName: resolved.actor.displayName,
      action: "SECURITY_IDOR_BLOCKED",
      summary: auth.reason,
    });
    persistDemoSession(session);
    return attachSessionStateHeader(
      NextResponse.json(
        {
          allowed: false,
          status: 403,
          code: auth.code,
          reason: auth.reason,
          attemptedTarget: profileId,
          verifiedActorSession: {
            role: resolved.actor.role,
            profileId: resolved.actor.profileId ?? null,
            signatureVerified: "HMAC-SHA256",
          },
        },
        { status: 403 },
      ),
      session,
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
