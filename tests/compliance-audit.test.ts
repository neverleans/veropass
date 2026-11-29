import { describe, expect, it } from "vitest";
import { createSyntheticCases } from "@/domain/onboarding/synthetic-profiles";
import { runComplianceOpinionAgent } from "@/domain/compliance-agent/agent";
import { appendAuditEntry, verifyAuditChain } from "@/domain/compliance-agent/audit-log";
import { GET as getSource } from "@/app/api/sources/[id]/route";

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

  it("scores TESTE-001 as low risk and dynamically elevates risk when form fields change (no profile hardcode)", () => {
    const cases = createSyntheticCases();
    const baseOpinion = runComplianceOpinionAgent(cases["TESTE-001"]);
    expect(baseOpinion.suggestedRisk).toBe("low");
    expect(baseOpinion.trace.map((t) => t.agentName)).toEqual([
      "DocumentCrossCheckAgent",
      "SanctionsPepAgent",
      "CorporateRegistryAgent",
      "AdverseMediaAgent",
    ]);

    // Dynamically escalate TESTE-001 when investor declares PEP or raises deposit
    const highDepositCase = {
      ...cases["TESTE-001"],
      form: { ...cases["TESTE-001"].form, estimatedInitialDepositUsd: 75000 },
    };
    const elevated = runComplianceOpinionAgent(highDepositCase);
    expect(elevated.suggestedRisk).toBe("medium");
    expect(elevated.summary.en).toContain("75,000");

    const pepSelfDeclaredCase = {
      ...cases["TESTE-001"],
      form: { ...cases["TESTE-001"].form, pepSelfDeclared: true },
    };
    expect(runComplianceOpinionAgent(pepSelfDeclaredCase).suggestedRisk).toBe("high");
    expect(runComplianceOpinionAgent(cases["TESTE-002"]).suggestedRisk).toBe("medium");
  });

  it("serves real clickable synthetic public dossiers from /api/sources/[id] and 404 on unknown IDs", async () => {
    const okRes = await getSource(new Request("http://localhost/api/sources/pep-2024-roberto-prado"), {
      params: Promise.resolve({ id: "pep-2024-roberto-prado" }),
    });
    expect(okRes.status).toBe(200);
    const body = await okRes.json();
    expect(body.syntheticBadge).toBe("FICTÍCIO");
    expect(body.rawExcerpt.pt).toContain("PEP-FICT-4491");

    const notFoundRes = await getSource(new Request("http://localhost/api/sources/does-not-exist"), {
      params: Promise.resolve({ id: "does-not-exist" }),
    });
    expect(notFoundRes.status).toBe(404);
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
