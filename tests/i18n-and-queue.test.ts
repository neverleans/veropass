import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ptDict from "@/messages/pt.json";
import enDict from "@/messages/en.json";
import { GET as getDemoState } from "@/app/api/demo/state/route";
import { issueSignedActorToken } from "@/infrastructure/session-token";
import { createSyntheticCases } from "@/domain/onboarding/synthetic-profiles";
import { runComplianceOpinionAgent } from "@/domain/compliance-agent/agent";

function collectLeafKeys(obj: unknown, prefix = ""): string[] {
  if (Array.isArray(obj)) {
    return [`${prefix}[len=${obj.length}]`];
  }
  if (obj && typeof obj === "object") {
    return Object.entries(obj as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([key, value]) => collectLeafKeys(value, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

function collectLeafStrings(obj: unknown): string[] {
  if (typeof obj === "string") return [obj];
  if (Array.isArray(obj)) return obj.flatMap(collectLeafStrings);
  if (obj && typeof obj === "object") {
    return Object.values(obj as Record<string, unknown>).flatMap(collectLeafStrings);
  }
  return [];
}

describe("i18n parity & case queue API summary", () => {
  it("keeps 100% identical key structure between pt.json and en.json", () => {
    const ptKeys = collectLeafKeys(ptDict);
    const enKeys = collectLeafKeys(enDict);
    expect(enKeys).toEqual(ptKeys);
  });

  it("has zero Portuguese UI leakage in en.json", () => {
    const enStrings = collectLeafStrings(enDict).join("\n");
    const forbiddenPortuguesePhrases = [
      "Acompanhamento",
      "Fila de casos",
      "Cadastro do investidor",
      "Pendência",
      "Divergência",
      "Apagar dados",
      "Tema claro",
      "Tema escuro",
      "Perfil de demonstração",
      "Reenviar agora",
      "Ordenado por risco",
      "FICTÍCIO",
      "Desafio 04",
      "plain-Portuguese",
      "Terms (EN + PT)",
    ];
    for (const phrase of forbiddenPortuguesePhrases) {
      expect(enStrings, `Found Portuguese phrase "${phrase}" inside en.json`).not.toContain(phrase);
    }
  });

  it("has zero Portuguese leaks in dynamic EN agent outputs, extracted fields, and Solidity source", () => {
    const cases = createSyntheticCases();
    const enDynamicChunks: string[] = [];

    for (const investorCase of Object.values(cases)) {
      const opinion = runComplianceOpinionAgent(investorCase);
      enDynamicChunks.push(opinion.summary.en, opinion.pauseDisclaimer.en);
      for (const u of opinion.uncertainties) enDynamicChunks.push(u.en);
      for (const ev of opinion.evidences) {
        enDynamicChunks.push(ev.sourceNameLocalized?.en ?? ev.sourceName, ev.finding.en);
      }
      for (const step of opinion.trace) {
        enDynamicChunks.push(step.sourceLabelLocalized?.en ?? step.sourceLabel, step.detail.en);
      }
      for (const doc of investorCase.documents) {
        for (const ver of doc.versions) {
          for (const field of ver.extractedFields) {
            enDynamicChunks.push(field.label.en, field.valueLocalized?.en ?? field.value);
          }
        }
      }
    }

    const solidity = fs.readFileSync(
      path.join(process.cwd(), "contracts", "EligibilityRegistry.sol"),
      "utf8",
    );
    expect(solidity).toContain("function revokeEligibility(");
    expect(solidity).not.toContain("Desafio 04");

    const joined = enDynamicChunks.join("\n");
    const forbidden = [
      "FICTÍCIO",
      "Portal Transparência",
      "QSA Simulado",
      "Venda de imóvel",
      "Salário CLT",
      "Dividendos empresariais",
      "ILEGÍVEL",
      "Monitoramento de Mídia",
      "Base Pública Sanções",
    ];
    for (const term of forbidden) {
      expect(joined, `Found Portuguese leak "${term}" in dynamic EN payloads`).not.toContain(term);
    }
  });

  it("exposes real queue flags (pending, PEP, mismatch, deposit) from GET /api/demo/state", async () => {
    const sessionId = "vitest-queue-session";
    const token = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Compliance Queue Tester",
    });

    const req = new Request("http://localhost:3000/api/demo/state?profileId=TESTE-001", {
      headers: {
        "x-veropass-session": sessionId,
        "x-veropass-token": token,
      },
    });
    const res = await getDemoState(req);
    expect(res.status).toBe(200);

    const payload = (await res.json()) as {
      allProfiles: Array<{
        code: string;
        suggestedRisk: string;
        pendingDocFlag: boolean;
        pepFlag: boolean;
        mismatchFlag: boolean;
        estimatedInitialDepositUsd: number;
      }>;
    };

    const byCode = Object.fromEntries(payload.allProfiles.map((p) => [p.code, p]));

    expect(byCode["TESTE-001"].suggestedRisk).toBe("low");
    expect(byCode["TESTE-001"].pendingDocFlag).toBe(false);
    expect(byCode["TESTE-001"].pepFlag).toBe(false);
    expect(byCode["TESTE-001"].mismatchFlag).toBe(false);

    expect(byCode["TESTE-002"].suggestedRisk).toBe("medium");
    expect(byCode["TESTE-002"].pendingDocFlag).toBe(true);
    expect(byCode["TESTE-002"].pepFlag).toBe(false);

    expect(byCode["TESTE-003"].suggestedRisk).toBe("high");
    expect(byCode["TESTE-003"].pepFlag).toBe(true);
    expect(byCode["TESTE-003"].mismatchFlag).toBe(true);
    expect(byCode["TESTE-003"].estimatedInitialDepositUsd).toBeGreaterThanOrEqual(50000);
  });
});
