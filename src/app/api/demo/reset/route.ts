import { NextResponse } from "next/server";
import { attachSessionStateHeader, resetDemoSession } from "@/infrastructure/demo-store";
import { extractSessionId } from "@/infrastructure/session-auth";

export async function POST(request: Request) {
  const sessionId = extractSessionId(request.headers);
  const fresh = resetDemoSession(sessionId);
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
