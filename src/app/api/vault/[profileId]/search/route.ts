import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeProfileAccess, searchVaultNaturalLanguage } from "@/domain/vault/vault-service";
import { getOrCreateDemoSession } from "@/infrastructure/demo-store";
import { maybeEnrichVaultSearch } from "@/infrastructure/llm-adapter";
import { resolveAuthenticatedActor } from "@/infrastructure/session-auth";

const SearchSchema = z.object({
  query: z.string().min(2).max(300),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ profileId: string }> },
) {
  const { profileId } = await context.params;
  const resolved = resolveAuthenticatedActor(request.headers);

  if (!resolved.authenticated || !resolved.actor) {
    return NextResponse.json(
      { code: resolved.authErrorCode, error: resolved.authErrorReason },
      { status: 401 },
    );
  }

  const auth = authorizeProfileAccess(resolved.actor, profileId, "vault_read");
  if (!auth.allowed) {
    return NextResponse.json({ code: auth.code, error: auth.reason }, { status: auth.status });
  }

  const session = getOrCreateDemoSession(resolved.sessionId, request.headers);
  const investorCase = session.cases[profileId];
  if (!investorCase) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = SearchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Query must be between 2 and 300 characters" },
      { status: 400 },
    );
  }

  const baseResult = searchVaultNaturalLanguage(investorCase, parsed.data.query);
  const result = await maybeEnrichVaultSearch(investorCase, parsed.data.query, baseResult);
  return NextResponse.json(result);
}
