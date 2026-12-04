import { NextResponse } from "next/server";
import { z } from "zod";
import { extractSessionId } from "@/infrastructure/session-auth";
import { issueSignedActorToken } from "@/infrastructure/session-token";

const SessionRequestSchema = z.object({
  role: z.enum(["investor", "analyst", "verifier"]),
  profileId: z.enum(["TESTE-001", "TESTE-002", "TESTE-003", "TESTE-004"]).optional(),
});

/**
 * Issues a server-signed HMAC-SHA256 demo persona token.
 * Every protected Vault / Onboarding / Compliance API verifies this cryptographic signature
 * so role escalation or cross-profile IDOR spoofing is rejected server-side.
 */
export async function POST(request: Request) {
  const sessionId = extractSessionId(request.headers);
  const body = await request.json();
  const parsed = SessionRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid persona request" }, { status: 400 });
  }

  const { role, profileId } = parsed.data;
  if (role === "investor" && !profileId) {
    return NextResponse.json(
      { error: "Investor token requires profileId" },
      { status: 400 },
    );
  }

  const displayName =
    role === "analyst"
      ? "Ana Paula Ribeiro (Compliance)"
      : role === "verifier"
        ? "External Fund Verifier"
        : `Investor (${profileId})`;

  const token = issueSignedActorToken({
    role,
    profileId: role === "investor" ? profileId : undefined,
    displayName,
    sessionId,
  });

  return NextResponse.json({
    token,
    sessionId,
    role,
    profileId: role === "investor" ? profileId : null,
    algorithm: "HMAC-SHA256",
  });
}
