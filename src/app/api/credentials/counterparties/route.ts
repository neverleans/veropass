import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAllCounterparties } from "@/domain/credentials/counterparties";
import { appendAuditEntry } from "@/domain/compliance-agent/audit-log";
import {
  attachSessionStateHeader,
  getOrCreateDemoSession,
  persistDemoSession,
} from "@/infrastructure/demo-store";
import { extractSessionId } from "@/infrastructure/session-auth";

const BundleRequestSchema = z.object({
  profileId: z.string().min(3),
});

export async function POST(request: Request) {
  const sessionId = extractSessionId(request.headers);
  const session = getOrCreateDemoSession(sessionId, request.headers);

  const body = await request.json();
  const parsed = BundleRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profileId" }, { status: 400 });
  }

  const credential = session.credentials[parsed.data.profileId];
  if (!credential) {
    return NextResponse.json(
      {
        error: {
          pt: "Credencial SD-JWT não emitida. Aprove o cadastro no Painel do Analista primeiro.",
          en: "SD-JWT credential not issued yet. Approve the profile in the Analyst Console first.",
        },
      },
      { status: 409 },
    );
  }

  const bundle = await verifyAllCounterparties(credential);

  session.auditLog = appendAuditEntry(session.auditLog, {
    profileId: parsed.data.profileId,
    actorRole: "verifier",
    actorName: "Digital Wealth Multi-Counterparty Network",
    action: "MULTI_COUNTERPARTY_ZERO_PII_SHARED",
    summary: {
      pt: `Passaporte SD-JWT verificado independentemente por ${bundle.results.length} contrapartes internacionais (Custodiante, Gestora e MFO) com ZERO PII exposto.`,
      en: `SD-JWT Passport independently verified by ${bundle.results.length} international counterparties (Custodian, Asset Manager, MFO) with ZERO PII exposed.`,
    },
  });
  persistDemoSession(session);

  return attachSessionStateHeader(NextResponse.json(bundle), session);
}
