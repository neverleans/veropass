import type { Locale } from "../onboarding/types";
import {
  buildSelectivePresentation,
  verifySelectivePresentation,
  type IssuedSdJwtCredential,
  type SdJwtVerificationResult,
  type SelectableClaimKey,
} from "./sd-jwt";

export interface WealthCounterparty {
  id: "us-custodian" | "intl-asset-manager" | "mfo-advisor";
  name: Record<Locale, string>;
  jurisdiction: Record<Locale, string>;
  roleDescription: Record<Locale, string>;
  requiredClaims: SelectableClaimKey[];
}

export const DIGITAL_WEALTH_COUNTERPARTIES: WealthCounterparty[] = [
  {
    id: "us-custodian",
    name: {
      pt: "Apex Global Custodian [FICTÍCIO]",
      en: "Apex Global Custodian [SYNTHETIC]",
    },
    jurisdiction: { pt: "EUA · Custódia Internacional", en: "U.S. · Global Custody" },
    roleDescription: {
      pt: "Valida elegibilidade fiscal (W-8BEN) e screening limpo para custódia no exterior — sem receber CPF nem endereço.",
      en: "Verifies tax status (W-8BEN) and clean screening for offshore custody — never receiving tax ID or street address.",
    },
    requiredClaims: ["kyc_approved", "sanctions_clear", "tax_residency_declared"],
  },
  {
    id: "intl-asset-manager",
    name: {
      pt: "Meridian Offshore Fund [FICTÍCIO]",
      en: "Meridian Offshore Fund [SYNTHETIC]",
    },
    jurisdiction: { pt: "Cayman · Gestora Internacional", en: "Cayman · Asset Manager" },
    roleDescription: {
      pt: "Confirma origem lícita de recursos e maioridade para alocação em cotas — com zero reenvio de documentos.",
      en: "Confirms lawful source of funds and legal age for fund allocation — with zero document re-uploads.",
    },
    requiredClaims: ["kyc_approved", "source_of_funds_verified", "over_18"],
  },
  {
    id: "mfo-advisor",
    name: {
      pt: "Horizonte Multi-Family Office [FICTÍCIO]",
      en: "Horizonte Multi-Family Office [SYNTHETIC]",
    },
    jurisdiction: { pt: "Brasil · Assessor / MFO", en: "Brazil · MFO / Advisor" },
    roleDescription: {
      pt: "Acompanha status aprovado do investidor na camada operacional de patrimônio sem duplicar PII sensível.",
      en: "Tracks investor approval across the wealth operating layer without duplicating sensitive PII.",
    },
    requiredClaims: ["kyc_approved", "over_18"],
  },
];

export interface CounterpartyProofResult {
  counterparty: WealthCounterparty;
  presentationPreview: string;
  verification: SdJwtVerificationResult;
}

export interface MultiCounterpartyBundle {
  profileId: string;
  verifiedAt: string;
  allValid: boolean;
  zeroPiiAcrossAll: boolean;
  results: CounterpartyProofResult[];
}

/**
 * Generates and independently verifies 3 isolated Ed25519 SD-JWT presentations —
 * proving that 1 single 5-minute onboarding unlocks an entire Digital Wealth structure
 * across 3 counterparties with minimum necessary claims and ZERO PII leakage.
 */
export async function verifyAllCounterparties(
  credential: IssuedSdJwtCredential,
): Promise<MultiCounterpartyBundle> {
  const results: CounterpartyProofResult[] = [];

  for (const cp of DIGITAL_WEALTH_COUNTERPARTIES) {
    const presentation = buildSelectivePresentation(credential, cp.requiredClaims);
    const verification = await verifySelectivePresentation(presentation, credential.publicJwk);
    results.push({
      counterparty: cp,
      presentationPreview: `${presentation.slice(0, 46)}…${presentation.slice(-18)}`,
      verification,
    });
  }

  return {
    profileId: credential.profileId,
    verifiedAt: new Date().toISOString(),
    allValid: results.every((r) => r.verification.valid),
    zeroPiiAcrossAll: results.every((r) => !r.verification.piiExposed),
    results,
  };
}
