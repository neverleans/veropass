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
  it("extracts CPF, CEP, and address fields honestly without fabricating missing data on blank images", () => {
    const addrFields = extractStructuredFieldsFromText(
      "CONTA DE ENERGIA\nAv. Paulista, 1578 - Bela Vista\nCEP 01310-100",
      "proof_of_address",
      {
        fullName: "Mariana",
        cpf: "529.982.247-25",
        street: "Fallback",
        cep: "00000-000",
      },
      false,
    );
    expect(addrFields.find((f) => f.key === "cep")?.value).toBe("01310-100");
    expect(addrFields.find((f) => f.key === "cep")?.detectedFromText).toBe(true);
    expect(addrFields.find((f) => f.key === "street")?.value).toContain("Av. Paulista");

    // Blank / cropped image MUST NOT silently return form defaults
    const blankFields = extractStructuredFieldsFromText(
      "CONTA DE AGUA - FICTICIO - BORDA CORTADA",
      "proof_of_address",
      {
        fullName: "Carlos",
        cpf: "111.444.777-35",
        street: "Av. Trabalhador Sao-Carlense, 400",
        cep: "13566-590",
      },
      false,
    );
    expect(blankFields.every((f) => f.detectedFromText === false)).toBe(true);
    expect(blankFields.every((f) => f.value === "")).toBe(true);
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
