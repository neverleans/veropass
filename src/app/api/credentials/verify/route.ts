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
  tamperMode: z.enum(["none", "signature", "disclosure"]).optional().default("none"),
});

function tamperPresentation(
  presentation: string,
  mode: "none" | "signature" | "disclosure",
): string {
  if (mode === "none") return presentation;
  const segments = presentation.split("~");
  const jwtParts = segments[0].split(".");
  if (mode === "signature" && jwtParts.length === 3) {
    // Flip bit 0 of byte 0 of the decoded 64-byte Ed25519 signature.
    // Never flip only the 86th base64url char ('A'->'B'), because its lower 4 bits are
    // unused padding bits and would leave the decoded signature unchanged 25% of the time.
    const sigBytes = Buffer.from(jwtParts[2], "base64url");
    if (sigBytes.length > 0) {
      sigBytes[0] ^= 0x01;
      jwtParts[2] = sigBytes.toString("base64url");
    } else {
      jwtParts[2] = "AAAA";
    }
    return [jwtParts.join("."), ...segments.slice(1)].join("~");
  }
  // mode === "disclosure": inject forged/mutated disclosure not present in signed _sd array
  const forgedDisclosure = Buffer.from(
    JSON.stringify(["forged-tamper-salt", "kyc_approved", true]),
    "utf8",
  ).toString("base64url");
  return `${segments[0]}~${forgedDisclosure}~`;
}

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
  const basePresentation = buildSelectivePresentation(credential, chosen);
  const presentation = tamperPresentation(basePresentation, parsed.data.tamperMode);
  const verification = await verifySelectivePresentation(presentation, credential.publicJwk);

  return NextResponse.json({
    tamperMode: parsed.data.tamperMode,
    presentation,
    verification,
    onChainCommitmentHash: credential.onChainCommitmentHash,
    syntheticWalletAddress: credential.syntheticWalletAddress,
    publicJwk: credential.publicJwk,
  });
}
