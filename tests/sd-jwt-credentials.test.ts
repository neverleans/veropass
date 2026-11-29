import { describe, expect, it } from "vitest";
import { createSyntheticCases } from "@/domain/onboarding/synthetic-profiles";
import {
  buildSelectivePresentation,
  issueSdJwtCredential,
  verifySelectivePresentation,
} from "@/domain/credentials/sd-jwt";
import { verifyAllCounterparties } from "@/domain/credentials/counterparties";

describe("BC4: Zero-PII SD-JWT Verifiable Credentials (Ed25519 / Selective Disclosure)", () => {
  it("issues an Ed25519 SD-JWT, selectively discloses chosen claims, and leaks ZERO PII", async () => {
    const cases = createSyntheticCases();
    const credential = await issueSdJwtCredential(cases["TESTE-001"], "Analista Humana");

    const presentation = buildSelectivePresentation(credential, ["kyc_approved", "over_18"]);
    const verification = await verifySelectivePresentation(presentation, credential.publicJwk);

    expect(verification.valid).toBe(true);
    expect(verification.disclosedClaims).toEqual({
      kyc_approved: true,
      over_18: true,
    });
    expect(verification.piiExposed).toBe(false);
    expect(verification.hiddenClaimsCount).toBe(6);
    expect(verification.commitmentHashMatch).toBe(true);

    // Ensure raw CPF & name never appear anywhere inside the selective presentation
    expect(presentation).not.toContain("529.982.247-25");
    expect(presentation).not.toContain("Mariana");
  });

  it("rejects a tampered disclosure not present in the signed _sd digest array", async () => {
    const cases = createSyntheticCases();
    const credential = await issueSdJwtCredential(cases["TESTE-001"], "Analista Humana");
    const forgedDisclosure = Buffer.from(
      JSON.stringify(["fake-salt", "kyc_approved", true]),
    ).toString("base64url");

    const tamperedPresentation = `${credential.issuerJwt}~${forgedDisclosure}~`;
    const verification = await verifySelectivePresentation(
      tamperedPresentation,
      credential.publicJwk,
    );

    expect(verification.valid).toBe(false);
    expect(verification.error).toContain("Tampered");
  });

  it("verifies 3 isolated Digital Wealth counterparties (Custodian, Asset Manager, MFO) with ZERO PII exposed", async () => {
    const cases = createSyntheticCases();
    const credential = await issueSdJwtCredential(cases["TESTE-001"], "Analista Humana");
    const bundle = await verifyAllCounterparties(credential);

    expect(bundle.allValid).toBe(true);
    expect(bundle.zeroPiiAcrossAll).toBe(true);
    expect(bundle.results).toHaveLength(3);

    const custodian = bundle.results.find((r) => r.counterparty.id === "us-custodian")!;
    const mfo = bundle.results.find((r) => r.counterparty.id === "mfo-advisor")!;
    expect(Object.keys(custodian.verification.disclosedClaims)).toEqual([
      "kyc_approved",
      "sanctions_clear",
      "tax_residency_declared",
    ]);
    expect(Object.keys(mfo.verification.disclosedClaims)).toEqual(["kyc_approved", "over_18"]);
  });
});
