import { describe, expect, it } from "vitest";
import { extractStructuredFieldsFromText } from "@/infrastructure/browser-ocr";
import {
  getConfiguredLlmProvider,
  maybeEnrichComplianceOpinion,
} from "@/infrastructure/llm-adapter";
import { inspectOnChainRegistry } from "@/infrastructure/onchain-anchor";
import { createSyntheticCases } from "@/domain/onboarding/synthetic-profiles";
import { runComplianceOpinionAgent } from "@/domain/compliance-agent/agent";

describe("OCR Parser, LLM Fallback & Zero-PII On-Chain Registry", () => {
  it("extracts CPF, CEP, and address fields from raw OCR text with clean defaults", () => {
    const addrFields = extractStructuredFieldsFromText(
      "CONTA DE ENERGIA\nAv. Paulista, 1578 - Bela Vista\nCEP 01310-100",
      "proof_of_address",
      {
        fullName: "Mariana",
        cpf: "529.982.247-25",
        street: "Fallback",
        cep: "00000-000",
      },
    );
    expect(addrFields.find((f) => f.key === "cep")?.value).toBe("01310-100");
    expect(addrFields.find((f) => f.key === "street")?.value).toContain("Av. Paulista");
  });

  it("falls back cleanly to deterministic verified compliance engine when no LLM key is set", async () => {
    const cases = createSyntheticCases();
    const base = runComplianceOpinionAgent(cases["TESTE-001"]);
    const provider = getConfiguredLlmProvider();
    const result = await maybeEnrichComplianceOpinion(cases["TESTE-001"], base);

    if (provider === "none") {
      expect(result.engineMode).toBe("deterministic_verified");
      expect(result.suggestedRisk).toBe("low");
    }
    expect(result.pauseDisclaimer.en).toContain("PAUSE");
  });

  it("loads the MIT Zero-PII EligibilityRegistry.sol contract metadata cleanly", async () => {
    const status = await inspectOnChainRegistry();
    expect(status.networkName).toBe("Base Sepolia");
    expect(status.chainId).toBe(84532);
    expect(status.soliditySource).toContain("SPDX-License-Identifier: MIT");
    expect(status.soliditySource).toContain("contract EligibilityRegistry");
  });
});
