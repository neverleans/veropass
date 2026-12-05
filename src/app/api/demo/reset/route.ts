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
