import type { ActorSession } from "@/domain/onboarding/types";
import { verifySignedActorToken } from "./session-token";

export interface ResolvedRequestAuth {
  authenticated: boolean;
  sessionId: string;
  actor: ActorSession | null;
  authErrorCode?: "MISSING_SIGNED_TOKEN" | "TAMPERED_TOKEN";
  authErrorReason?: { pt: string; en: string };
}

export function extractSessionId(headers: Headers): string {
  return headers.get("x-veropass-session")?.trim() || "default-demo-session";
}

/**
 * Strict server-side authentication: requires a valid server-signed HMAC-SHA256
 * `x-veropass-token` header. Raw `x-actor-role` / `x-actor-profile` headers are NEVER
 * trusted to grant privileges (eliminates client-side role spoofing / IDOR bypass).
 */
export function resolveAuthenticatedActor(headers: Headers): ResolvedRequestAuth {
  const sessionId = extractSessionId(headers);
  const rawToken = headers.get("x-veropass-token")?.trim();

  if (!rawToken) {
    return {
      authenticated: false,
      sessionId,
      actor: null,
      authErrorCode: "MISSING_SIGNED_TOKEN",
      authErrorReason: {
        pt: "Acesso negado (401): token de sessão assinado (HMAC-SHA256) ausente. Cabeçalhos x-actor-role não assinados nunca são aceitos pelo servidor.",
        en: "Access denied (401): missing server-signed HMAC-SHA256 session token. Unsigned x-actor-role headers are never trusted by the server.",
      },
    };
  }

  const verified = verifySignedActorToken(rawToken);
  if (!verified.valid) {
    const rawReason = verified.reason ?? "";
    const ptReason = /malformed/i.test(rawReason)
      ? "token malformado"
      : /role/i.test(rawReason)
        ? "papel de ator inválido no token"
        : /corrupted|payload/i.test(rawReason)
          ? "payload corrompido"
          : /expired/i.test(rawReason)
            ? "token expirado"
            : "assinatura HMAC-SHA256 inválida — token forjado ou adulterado";
    return {
      authenticated: false,
      sessionId,
      actor: null,
      authErrorCode: "TAMPERED_TOKEN",
      authErrorReason: {
        pt: `Acesso negado (401): ${ptReason}. Tentativa de forja de papel/sessão bloqueada no servidor.`,
        en: `Access denied (401): ${rawReason || "Invalid HMAC-SHA256 signature."} Role/session forgery attempt blocked server-side.`,
      },
    };
  }

  return {
    authenticated: true,
    sessionId: verified.sessionId || sessionId,
    actor: verified.actor,
  };
}
