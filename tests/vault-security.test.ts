import { describe, expect, it } from "vitest";
import { createSyntheticCases } from "@/domain/onboarding/synthetic-profiles";
import {
  appendDocumentVersion,
  authorizeProfileAccess,
  buildVaultChecklist,
  searchVaultNaturalLanguage,
} from "@/domain/vault/vault-service";

describe("BC2: Document Vault, Versioning (v1 -> v2), NL Search & Anti-IDOR RBAC", () => {
  it("blocks cross-profile IDOR attempts on the server with 403 Forbidden", () => {
    const investorTwo = {
      role: "investor" as const,
      actorId: "session-t2",
      profileId: "TESTE-002",
      displayName: "Carlos Eduardo Mendes",
    };

    const selfAccess = authorizeProfileAccess(investorTwo, "TESTE-002", "vault_read");
    expect(selfAccess.allowed).toBe(true);
    expect(selfAccess.status).toBe(200);

    const idorAttempt = authorizeProfileAccess(investorTwo, "TESTE-001", "vault_read");
    expect(idorAttempt.allowed).toBe(false);
    expect(idorAttempt.status).toBe(403);
    expect(idorAttempt.code).toBe("IDOR_FORBIDDEN");
  });

  it("denies investor analyst decisions and denies external verifiers raw vault reads (Zero-PII)", () => {
    const investorOne = {
      role: "investor" as const,
      actorId: "session-t1",
      profileId: "TESTE-001",
      displayName: "Mariana",
    };
    expect(authorizeProfileAccess(investorOne, "TESTE-001", "analyst_decision").status).toBe(403);

    const externalVerifier = {
      role: "verifier" as const,
      actorId: "fund-us",
      displayName: "International Fund Verifier",
    };
    expect(authorizeProfileAccess(externalVerifier, "TESTE-001", "vault_read").status).toBe(403);

    const analyst = {
      role: "analyst" as const,
      actorId: "analyst-01",
      displayName: "Compliance Officer",
    };
    expect(authorizeProfileAccess(analyst, "TESTE-003", "analyst_decision").allowed).toBe(true);
  });

  it("preserves rejected v1 history when TESTE-002 resubmits a complete v2 proof of address", () => {
    const cases = createSyntheticCases();
    const t2 = cases["TESTE-002"];

    const beforeChecklist = buildVaultChecklist(t2.documents);
    expect(beforeChecklist.find((c) => c.category === "proof_of_address")?.state).toBe("rejected");

    const updatedDocs = appendDocumentVersion(t2.documents, "TESTE-002", "proof_of_address", {
      fileName: "FICTICIO_ContaAgua_COMPLETA_v2.pdf",
      mimeType: "application/pdf",
      sizeBytes: 310_000,
      simulateGoodQuality: true,
      investorForm: t2.form,
    });

    const addrDoc = updatedDocs.find((d) => d.category === "proof_of_address")!;
    expect(addrDoc.currentVersion).toBe(2);
    expect(addrDoc.versions).toHaveLength(2);
    expect(addrDoc.versions[0].status).toBe("rejected");
    expect(addrDoc.versions[1].status).toBe("ocr_verified");

    const afterChecklist = buildVaultChecklist(updatedDocs);
    expect(afterChecklist.find((c) => c.category === "proof_of_address")?.state).toBe("ok");
  });

  it("answers natural-language vault queries with exact document citations and abstains when absent", () => {
    const cases = createSyntheticCases();
    const resAddr = searchVaultNaturalLanguage(cases["TESTE-003"], "Qual o endereço do cliente?");
    expect(resAddr.answered).toBe(true);
    expect(resAddr.answer.pt).toContain("ATENÇÃO: diverge");
    expect(resAddr.citations[0]?.category).toBe("proof_of_address");
    expect(resAddr.citations[0]?.version).toBe(1);

    const resAbstain = searchVaultNaturalLanguage(cases["TESTE-001"], "Qual o preço da ação da Apple?");
    expect(resAbstain.answered).toBe(false);
    expect(resAbstain.citations).toHaveLength(0);
  });
});
