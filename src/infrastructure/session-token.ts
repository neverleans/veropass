import crypto from "node:crypto";
import type { ActorRole, ActorSession } from "@/domain/onboarding/types";

const TOKEN_PREFIX = "vpt1";

function getSigningSecret(): string {
  return (
    process.env.VEROPASS_SESSION_SECRET?.trim() ||
    "veropass-hacklab-glina-2026-hmac-session-key-v1"
  );
}

interface TokenPayload {
  role: ActorRole;
  profileId?: string;
  displayName: string;
  sessionId: string;
  iat: number;
}

function signEncoded(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

/**
 * Issues a server-signed HMAC-SHA256 actor session token so the client cannot forge
 * roles (e.g., escalating investor -> analyst) or spoof another investor's profileId.
 */
export function issueSignedActorToken(input: {
  role: ActorRole;
  profileId?: string;
  displayName: string;
  sessionId: string;
}): string {
  const payload: TokenPayload = {
    role: input.role,
    profileId: input.profileId,
    displayName: input.displayName,
    sessionId: input.sessionId,
    iat: Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signEncoded(encoded);
  return `${TOKEN_PREFIX}.${encoded}.${sig}`;
}

export function verifySignedActorToken(
  rawToken: string,
): { valid: true; actor: ActorSession; sessionId: string } | { valid: false; reason: string } {
  const parts = rawToken.trim().split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) {
    return { valid: false, reason: "Malformed signed session token." };
  }

  const [, encoded, providedSig] = parts;
  const expectedSig = signEncoded(encoded);

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "Invalid HMAC-SHA256 signature — forged or tampered token." };
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as TokenPayload;
    if (
      payload.role !== "investor" &&
      payload.role !== "analyst" &&
      payload.role !== "verifier"
    ) {
      return { valid: false, reason: "Invalid actor role in token payload." };
    }
    return {
      valid: true,
      sessionId: payload.sessionId,
      actor: {
        role: payload.role,
        actorId: `${payload.role}:${payload.profileId ?? "global"}`,
        profileId: payload.profileId,
        displayName: payload.displayName,
      },
    };
  } catch {
    return { valid: false, reason: "Corrupted token payload." };
  }
}
