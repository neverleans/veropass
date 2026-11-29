import { z } from "zod";
import type { InvestorCase } from "@/domain/onboarding/types";
import type { ComplianceOpinion } from "@/domain/compliance-agent/agent";
import type { VaultSearchResponse } from "@/domain/vault/vault-service";

const LlmOpinionDeltaSchema = z.object({
  summaryPt: z.string().min(20).max(600),
  summaryEn: z.string().min(20).max(600),
  extraUncertaintyPt: z.string().min(10).max(320).optional(),
  extraUncertaintyEn: z.string().min(10).max(320).optional(),
});

const LlmVaultAnswerSchema = z.object({
  answered: z.boolean(),
  answerPt: z.string().min(10).max(700),
  answerEn: z.string().min(10).max(700),
});

export function getConfiguredLlmProvider(): "gemini" | "openai" | "none" {
  if (process.env.GEMINI_API_KEY?.trim()) return "gemini";
  if (process.env.OPENAI_API_KEY?.trim()) return "openai";
  return "none";
}

async function callJsonLlm(prompt: string): Promise<unknown | null> {
  const provider = getConfiguredLlmProvider();
  if (provider === "none") return null;

  try {
    if (provider === "gemini") {
      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: AbortSignal.timeout(5500),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
        },
      );
      if (!res.ok) return null;
      const payload = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      return raw ? JSON.parse(raw) : null;
    }

    const apiKey = process.env.OPENAI_API_KEY!.trim();
    const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(5500),
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a PAUSE-compliant KYC decision-support assistant. Never give investment advice, never auto-approve, rely strictly on the provided synthetic FICTÍCIO facts, and return valid JSON.",
          },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content;
    return raw ? JSON.parse(raw) : null;
  } catch {
    // Guaranteed silent fallback so judging demo NEVER fails on API errors/timeouts
    return null;
  }
}

/**
 * Optionally enriches the deterministic Compliance Opinion using Gemini/OpenAI
 * when an API key is set — with 100% bulletproof fallback to `baseOpinion`.
 */
export async function maybeEnrichComplianceOpinion(
  investorCase: InvestorCase,
  baseOpinion: ComplianceOpinion,
): Promise<ComplianceOpinion> {
  if (getConfiguredLlmProvider() === "none") return baseOpinion;

  const prompt = `Analyze this synthetic FICTÍCIO onboarding case for a human compliance analyst.
Case code: ${investorCase.code}
Suggested risk: ${baseOpinion.suggestedRisk}
Evidences: ${JSON.stringify(baseOpinion.evidences.map((e) => e.finding.en))}
Base summary: ${baseOpinion.summary.en}

Return strict JSON with keys: summaryPt, summaryEn, extraUncertaintyPt, extraUncertaintyEn.
Never invent facts outside the evidences above and always emphasize human final sign-off.`;

  const raw = await callJsonLlm(prompt);
  const parsed = LlmOpinionDeltaSchema.safeParse(raw);
  if (!parsed.success) return baseOpinion;

  return {
    ...baseOpinion,
    engineMode: "llm_assisted",
    summary: {
      pt: parsed.data.summaryPt,
      en: parsed.data.summaryEn,
    },
    uncertainties:
      parsed.data.extraUncertaintyPt && parsed.data.extraUncertaintyEn
        ? [
            ...baseOpinion.uncertainties,
            {
              pt: parsed.data.extraUncertaintyPt,
              en: parsed.data.extraUncertaintyEn,
            },
          ]
        : baseOpinion.uncertainties,
  };
}

/**
 * Optionally enhances Natural-Language Vault Search via LLM while preserving
 * strict citations and honest abstention.
 */
export async function maybeEnrichVaultSearch(
  investorCase: InvestorCase,
  query: string,
  baseResult: VaultSearchResponse,
): Promise<VaultSearchResponse> {
  if (getConfiguredLlmProvider() === "none" || !baseResult.answered) return baseResult;

  const prompt = `Answer strictly using the grounded citations below from synthetic client ${investorCase.code}.
User query: "${query}"
Citations: ${JSON.stringify(baseResult.citations)}
Deterministic baseline answer (PT): "${baseResult.answer.pt}"
Return strict JSON with keys: answered (boolean), answerPt (string), answerEn (string).
If the citations do not answer the query, set answered=false and abstain honestly.`;

  const raw = await callJsonLlm(prompt);
  const parsed = LlmVaultAnswerSchema.safeParse(raw);
  if (!parsed.success) return baseResult;

  return {
    ...baseResult,
    answered: parsed.data.answered,
    answer: {
      pt: parsed.data.answerPt,
      en: parsed.data.answerEn,
    },
  };
}
