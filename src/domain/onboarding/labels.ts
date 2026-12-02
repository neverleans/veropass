import type {
  DocumentCategory,
  DocumentStatus,
  InvestorFormData,
  Locale,
  ResubmissionReasonCode,
} from "@/domain/onboarding/types";
import type { VaultChecklistItem } from "@/domain/vault/vault-service";
import type { RiskLevel } from "@/domain/compliance-agent/agent";

export const CATEGORY_LABELS: Record<DocumentCategory, Record<Locale, string>> = {
  identity: { pt: "Identidade", en: "Photo ID" },
  proof_of_address: { pt: "Comprovante de Residência", en: "Proof of Address" },
  tax_origin: { pt: "Origem dos Recursos", en: "Source of Funds" },
  contract: { pt: "Termo & W-8BEN", en: "Terms & W-8BEN" },
};

export const DOC_STATUS_LABELS: Record<DocumentStatus, Record<Locale, string>> = {
  missing: { pt: "Pendente", en: "Missing" },
  uploaded: { pt: "Enviado", en: "Uploaded" },
  ocr_verified: { pt: "OCR Verificado", en: "OCR Verified" },
  rejected: { pt: "Rejeitado", en: "Rejected" },
  expired: { pt: "Vencido", en: "Expired" },
  superseded: { pt: "Substituído", en: "Superseded" },
};

export const CHECKLIST_STATE_LABELS: Record<VaultChecklistItem["state"], Record<Locale, string>> = {
  ok: { pt: "Válido", en: "Valid" },
  missing: { pt: "Faltando", en: "Missing" },
  rejected: { pt: "Rejeitado", en: "Rejected" },
  expiring_soon: { pt: "Vence em breve", en: "Expiring soon" },
  expired: { pt: "Vencido", en: "Expired" },
};

export const SOURCE_OF_FUNDS_LABELS: Record<InvestorFormData["sourceOfFunds"], Record<Locale, string>> = {
  salary: { pt: "Salário / CLT", en: "Salary / Employment" },
  business_dividends: { pt: "Dividendos empresariais", en: "Business Dividends" },
  investments: { pt: "Resgate de investimentos", en: "Existing Investments" },
  property_sale: { pt: "Venda de imóvel / patrimônio", en: "Property / Asset Sale" },
};

export const INCOME_BAND_LABELS: Record<InvestorFormData["monthlyIncomeBand"], Record<Locale, string>> = {
  up_to_10k: { pt: "Até R$ 10 mil", en: "Up to R$ 10k / mo" },
  "10k_to_30k": { pt: "R$ 10 mil – R$ 30 mil", en: "R$ 10k – R$ 30k / mo" },
  "30k_to_80k": { pt: "R$ 30 mil – R$ 80 mil", en: "R$ 30k – R$ 80k / mo" },
  above_80k: { pt: "Acima de R$ 80 mil", en: "Above R$ 80k / mo" },
};

export const RISK_LABELS: Record<RiskLevel, Record<Locale, string>> = {
  low: { pt: "BAIXO", en: "LOW" },
  medium: { pt: "MÉDIO", en: "MEDIUM" },
  high: { pt: "ALTO", en: "HIGH" },
};

export const RESUBMISSION_REASON_LABELS: Record<ResubmissionReasonCode, Record<Locale, string>> = {
  crop: { pt: "Imagem cortada", en: "Cropped image" },
  blur: { pt: "Imagem desfocada", en: "Blurry image" },
  expired: { pt: "Documento vencido", en: "Expired document" },
  mismatch: { pt: "Endereço diverge da ficha", en: "Address differs from form" },
  other: { pt: "Outro motivo", en: "Other reason" },
};

export const RESUBMISSION_DEFAULT_MESSAGES: Record<ResubmissionReasonCode, Record<Locale, string>> = {
  crop: {
    pt: "Envie o documento inteiro, com os 4 cantos visíveis.",
    en: "Upload the complete document with all 4 corners visible.",
  },
  blur: {
    pt: "Fotografe em local iluminado, sem flash, com o celular parado.",
    en: "Photograph in good light, without flash, holding the phone steady.",
  },
  expired: {
    pt: "Envie um comprovante emitido nos últimos 90 dias.",
    en: "Upload a bill or statement issued within the last 90 days.",
  },
  mismatch: {
    pt: "Envie um comprovante do endereço informado ou explique a diferença.",
    en: "Upload a proof matching the declared address or explain the difference.",
  },
  other: {
    pt: "Envie uma nova versão legível deste documento para concluir a análise.",
    en: "Upload a new readable version of this document to complete review.",
  },
};

export const SUBAGENT_LABELS: Record<string, Record<Locale, string>> = {
  DocumentCrossCheckAgent: { pt: "Cruzamento Documental", en: "Document Cross-Check" },
  SanctionsPepAgent: { pt: "Sanções & PEP", en: "Sanctions & PEP" },
  CorporateRegistryAgent: { pt: "Vínculos Societários (QSA)", en: "Corporate Registry (QSA)" },
  AdverseMediaAgent: { pt: "Mídia Adversa", en: "Adverse Media" },
};

export const ACTOR_ROLE_LABELS: Record<string, Record<Locale, string>> = {
  investor: { pt: "Investidor", en: "Investor" },
  analyst: { pt: "Analista", en: "Analyst" },
  verifier: { pt: "Verificador", en: "Verifier" },
};

export function formatCountryForLocale(country: string, locale: Locale): string {
  const normalized = country.trim().toLowerCase();
  if (normalized === "brasil" || normalized === "brazil") {
    return locale === "pt" ? "Brasil" : "Brazil";
  }
  return country;
}
