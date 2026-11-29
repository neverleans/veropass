import { describe, expect, it } from "vitest";
import { createSyntheticCases } from "@/domain/onboarding/synthetic-profiles";
import { runComplianceOpinionAgent } from "@/domain/compliance-agent/agent";
import { appendAuditEntry, verifyAuditChain } from "@/domain/compliance-agent/audit-log";

describe("BC3: Compliance Opinion Agent (PAUSE/HITL) & SHA-256 Audit Chain", () => {
  it("flags TESTE-003 as high risk with explicit evidences, uncertainties, and human disclaimer", () => {
    const cases = createSyntheticCases();
    const opinion = runComplianceOpinionAgent(cases["TESTE-003"]);

    expect(opinion.suggestedRisk).toBe("high");
    expect(opinion.requiresEnhancedDueDiligence).toBe(true);
    expect(opinion.trace.length).toBeGreaterThanOrEqual(4);
    expect(opinion.evidences.length).toBeGreaterThanOrEqual(2);
    expect(opinion.uncertainties.length).toBeGreaterThanOrEqual(2);
    expect(opinion.humanDecision).toBeUndefined();
    expect(opinion.pauseDisclaimer.pt).toContain("Human-in-the-Loop");
  });

  it("scores TESTE-001 as low risk and TESTE-002 as medium risk while cropped", () => {
    const cases = createSyntheticCases();
    expect(runComplianceOpinionAgent(cases["TESTE-001"]).suggestedRisk).toBe("low");
    expect(runComplianceOpinionAgent(cases["TESTE-002"]).suggestedRisk).toBe("medium");
  });

  it("verifies append-only SHA-256 audit log integrity and detects tampering", () => {
    let chain = appendAuditEntry([], {
      profileId: "TESTE-001",
      actorRole: "investor",
      actorName: "Mariana Costa Silva",
      action: "ONBOARDING_SUBMITTED",
      summary: { pt: "Cadastro enviado.", en: "Onboarding submitted." },
    });

    chain = appendAuditEntry(chain, {
      profileId: "TESTE-001",
      actorRole: "analyst",
      actorName: "Ana Paula (Compliance)",
      action: "HUMAN_APPROVED",
      summary: { pt: "Aprovado após revisão.", en: "Approved after review." },
    });

    expect(verifyAuditChain(chain)).toEqual({ valid: true, checkedEntries: 2 });

    // Tamper with entry 0
    const tampered = [
      { ...chain[0], action: "TAMPERED_ACTION" },
      chain[1],
    ];
    const result = verifyAuditChain(tampered);
    expect(result.valid).toBe(false);
    expect(result.brokenAtIndex).toBe(0);
  });
});
