import type { ActorRole, ActorSession } from "@/domain/onboarding/types";

export function extractSessionId(headers: Headers): string {
  return headers.get("x-veropass-session")?.trim() || "default-demo-session";
}

export function extractActorSession(headers: Headers): ActorSession {
  const rawRole = headers.get("x-actor-role")?.trim();
  const role: ActorRole =
    rawRole === "analyst" || rawRole === "verifier" || rawRole === "investor"
      ? rawRole
      : "investor";

  const profileId = headers.get("x-actor-profile")?.trim() || undefined;
  const displayName =
    headers.get("x-actor-name")?.trim() ||
    (role === "analyst"
      ? "Ana Paula · Compliance Analyst"
      : role === "verifier"
        ? "External Fund Verifier"
        : profileId ?? "Investor Demo");

  return {
    role,
    actorId: `${role}:${profileId ?? "global"}`,
    profileId,
    displayName,
  };
}
