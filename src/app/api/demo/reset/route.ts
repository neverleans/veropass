import { NextResponse } from "next/server";
import { attachSessionStateHeader, resetDemoSession } from "@/infrastructure/demo-store";
import { resolveAuthenticatedActor } from "@/infrastructure/session-auth";

export async function POST(request: Request) {
  const resolved = resolveAuthenticatedActor(request.headers);
  if (!resolved.authenticated || !resolved.actor) {
    return NextResponse.json(
      { code: resolved.authErrorCode, error: resolved.authErrorReason },
      { status: 401 },
    );
  }

  if (resolved.actor.role === "verifier") {
    return NextResponse.json(
      {
        code: "ROLE_FORBIDDEN",
        error: {
          pt: "Acesso negado (403): verificadores externos (Zero-PII) têm acesso somente leitura e não podem apagar a sessão.",
          en: "Access denied (403): external Zero-PII verifiers are read-only and cannot reset the demo session.",
        },
      },
      { status: 403 },
    );
  }

  const fresh = resetDemoSession(resolved.sessionId);
  return attachSessionStateHeader(
    NextResponse.json({
      wiped: true,
      sessionId: fresh.sessionId,
      resetAt: fresh.createdAt,
      message: {
        pt: "Todos os dados da sessão de demonstração foram apagados e restaurados aos perfis sintéticos FICTÍCIOS.",
        en: "All demo session data was wiped and restored to clean FICTÍCIO synthetic profiles.",
      },
    }),
    fresh,
  );
}
