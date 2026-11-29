import type { DocumentCategory, DocumentStatus, InvestorFormData, Locale } from "@/domain/onboarding/types";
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
