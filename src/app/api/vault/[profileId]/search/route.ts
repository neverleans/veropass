import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeProfileAccess, searchVaultNaturalLanguage } from "@/domain/vault/vault-service";
import { getOrCreateDemoSession } from "@/infrastructure/demo-store";
import { maybeEnrichVaultSearch } from "@/infrastructure/llm-adapter";
import { extractActorSession, extractSessionId } from "@/infrastructure/session-auth";

const SearchSchema = z.object({
  query: z.string().min(2).max(300),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ profileId: string }> },
) {
  const { profileId } = await context.params;
  const sessionId = extractSessionId(request.headers);
  const actor = extractActorSession(request.headers);

  const auth = authorizeProfileAccess(actor, profileId, "vault_read");
  if (!auth.allowed) {
    return NextResponse.json({ code: auth.code, error: auth.reason }, { status: auth.status });
  }

  const session = getOrCreateDemoSession(sessionId);
  const investorCase = session.cases[profileId];
  if (!investorCase) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = SearchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Query must be between 2 and 300 characters" }, { status: 400 });
  }

  const baseResult = searchVaultNaturalLanguage(investorCase, parsed.data.query);
  const result = await maybeEnrichVaultSearch(investorCase, parsed.data.query, baseResult);
  return NextResponse.json(result);
}
