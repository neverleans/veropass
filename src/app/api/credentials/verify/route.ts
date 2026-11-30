import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildSelectivePresentation,
  SELECTABLE_CLAIM_KEYS,
  verifySelectivePresentation,
  type SelectableClaimKey,
} from "@/domain/credentials/sd-jwt";
import { getOrCreateDemoSession } from "@/infrastructure/demo-store";
import { extractSessionId } from "@/infrastructure/session-auth";

const VerifySchema = z.object({
  profileId: z.string().min(3),
  selectedClaims: z.array(
    z.enum([
      "kyc_approved",
      "over_18",
      "sanctions_clear",
      "tax_residency_declared",
      "source_of_funds_verified",
    ]),
  ),
});

export async function POST(request: Request) {
  const sessionId = extractSessionId(request.headers);
  const session = getOrCreateDemoSession(sessionId, request.headers);

  const body = await request.json();
  const parsed = VerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid selective disclosure request" }, { status: 400 });
  }

  const credential = session.credentials[parsed.data.profileId];
  if (!credential) {
    return NextResponse.json(
      {
        error: {
          pt: "Credencial ainda não emitida. Aprove o perfil no Painel do Analista (Human-in-the-Loop) primeiro.",
          en: "Credential not issued yet. Approve the profile in the Human-in-the-Loop Analyst Console first.",
        },
      },
      { status: 409 },
    );
  }

  const chosen: SelectableClaimKey[] = parsed.data.selectedClaims.filter((c) =>
    SELECTABLE_CLAIM_KEYS.includes(c),
  );
  const presentation = buildSelectivePresentation(credential, chosen);
  const verification = await verifySelectivePresentation(presentation, credential.publicJwk);

  return NextResponse.json({
    presentation,
    verification,
    onChainCommitmentHash: credential.onChainCommitmentHash,
    syntheticWalletAddress: credential.syntheticWalletAddress,
    publicJwk: credential.publicJwk,
  });
}
