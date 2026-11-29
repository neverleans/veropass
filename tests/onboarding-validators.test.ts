import { describe, expect, it } from "vitest";
import {
  calculateAge,
  isValidCep,
  isValidCpf,
  lookupCepOffline,
  validateDocumentUpload,
  validateInvestorForm,
} from "@/domain/onboarding/validators";
import { createSyntheticCases } from "@/domain/onboarding/synthetic-profiles";

describe("BC1: Onboarding Validators & Synthetic Profiles", () => {
  it("validates Brazilian CPF check digits and rejects repeated/invalid digits", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("111.444.777-35")).toBe(true);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("529.982.247-00")).toBe(false);
    expect(isValidCpf("12345")).toBe(false);
  });

  it("validates CEP format and resolves synthetic demo addresses offline", () => {
    expect(isValidCep("01310-100")).toBe(true);
    expect(isValidCep("01310")).toBe(false);
    expect(lookupCepOffline("01310-100")?.city).toBe("São Paulo");
    expect(lookupCepOffline("13566-590")?.city).toBe("São Carlos");
  });

  it("enforces age >= 18 and rejects impossible calendar dates", () => {
    expect(calculateAge("1994-06-15")).toBeGreaterThanOrEqual(30);
    expect(calculateAge("2015-01-01")).toBeLessThan(18);
    expect(calculateAge("1999-02-31")).toBeNull();
  });

  it("validates all 3 synthetic FICTÍCIO profiles cleanly with zero form validation issues", () => {
    const cases = createSyntheticCases();
    for (const key of ["TESTE-001", "TESTE-002", "TESTE-003"] as const) {
      expect(cases[key].syntheticTag).toBe("FICTÍCIO");
      expect(validateInvestorForm(cases[key].form)).toHaveLength(0);
    }
  });

  it("rejects unsupported MIME types and oversized uploads with actionable guidance", () => {
    expect(validateDocumentUpload("ok.pdf", "application/pdf", 120_000)).toBeNull();
    expect(validateDocumentUpload("bad.exe", "application/x-msdownload", 10_000)).not.toBeNull();
    expect(validateDocumentUpload("huge.pdf", "application/pdf", 10 * 1024 * 1024)).not.toBeNull();
  });
});
