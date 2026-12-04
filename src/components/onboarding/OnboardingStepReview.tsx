"use client";

import { AlertTriangle, Check, ArrowRight } from "lucide-react";
import type { InvestorCase, InvestorFormData, Locale } from "@/domain/onboarding/types";
import {
  CATEGORY_LABELS,
  formatCountryForLocale,
  INCOME_BAND_LABELS,
  SOURCE_OF_FUNDS_LABELS,
} from "@/domain/onboarding/labels";
import type { AppPageKey } from "../shell/types";

interface Props {
  locale: Locale;
  activeCase: InvestorCase;
  form: InvestorFormData;
  submittedNow: boolean;
  submitBlocker: string | null;
  onEditFromReview: (step: number) => void;
  onNavigatePage: (page: AppPageKey) => void;
}

export function OnboardingStepReview({
  locale,
  activeCase,
  form,
  submittedNow,
  submitBlocker,
  onEditFromReview,
  onNavigatePage,
}: Props) {
  const isPt = locale === "pt";
  const addrDoc = activeCase.documents.find((d) => d.category === "proof_of_address");
  const addrLatest = addrDoc?.versions[addrDoc.versions.length - 1];
  const rejectedDocs = activeCase.documents.filter(
    (d) => d.versions[d.versions.length - 1]?.status === "rejected",
  );
  const missingDocs = activeCase.documents.filter(
    (d) =>
      d.versions.length === 0 &&
      !(d.category === "contract" && form.acceptedTerms && form.understoodEnglishTerms),
  );
  const openRequests = (activeCase.resubmissionRequests ?? []).filter((r) => !r.resolved);
  const addrMismatch =
    addrLatest?.status === "ocr_verified" &&
    addrLatest.extractedFields.some((field) => !field.matchesForm);

  if (submittedNow) {
    return (
      <div
        data-testid="onboarding-submitted-card"
        className="flex flex-col items-center gap-3 py-8 text-center"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--vp-accent-soft)] text-[var(--vp-accent)]">
          <Check className="h-5 w-5 stroke-[2.5]" />
        </span>
        <h3 className="text-base font-semibold text-[var(--vp-text)]">
          {isPt ? "Cadastro enviado para análise" : "Onboarding submitted for review"}
        </h3>
        <p className="max-w-md text-[13px] leading-relaxed text-[var(--vp-text-muted)]">
          {isPt
            ? "Um analista revisa o parecer do agente e registra a decisão final. Você recebe o passaporte assim que for aprovado."
            : "An analyst reviews the agent opinion and records the final decision. You get your passport as soon as it is approved."}
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigatePage("status")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--vp-accent)] px-4 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)]"
          >
            <span>{isPt ? "Acompanhar cadastro" : "Track application"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage("analyst")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-transparent px-4 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.05)]"
          >
            <span>{isPt ? "Abrir análise do caso" : "Open case review"}</span>
          </button>
        </div>
      </div>
    );
  }

  const rows: Array<{
    label: string;
    value: string;
    warn?: string;
    targetStep: number;
  }> = [
    {
      label: isPt ? "Identidade" : "Identity",
      value: `${form.fullName || "—"} · CPF ${form.cpf || "—"} · ${form.birthDate ? form.birthDate.split("-").reverse().join("/") : "—"}`,
      targetStep: 1,
    },
    {
      label: isPt ? "Endereço fiscal" : "Tax address",
      value: `${form.street || "—"}, ${form.city || "—"}/${form.state || "—"} · ${form.cep || "—"} · ${formatCountryForLocale(form.taxResidencyCountry, locale)}`,
      targetStep: 2,
    },
    {
      label: isPt ? "Documentos" : "Documents",
      value: activeCase.documents
        .map((d) => {
          const lv = d.versions[d.versions.length - 1];
          return lv
            ? `${CATEGORY_LABELS[d.category][locale]} v${lv.version}`
            : `${CATEGORY_LABELS[d.category][locale]} (${isPt ? "pendente" : "missing"})`;
        })
        .join(" · "),
      warn:
        rejectedDocs.length > 0
          ? isPt
            ? `Documento rejeitado (${rejectedDocs.map((d) => CATEGORY_LABELS[d.category].pt).join(", ")}) — reenvie antes de enviar.`
            : `Rejected document (${rejectedDocs.map((d) => CATEGORY_LABELS[d.category].en).join(", ")}) — re-upload before submitting.`
          : openRequests.length > 0
            ? isPt
              ? `Pedido de reenvio aberto pelo analista (${openRequests.map((r) => CATEGORY_LABELS[r.category].pt).join(", ")}) — resolva antes de enviar.`
              : `Open analyst re-upload request (${openRequests.map((r) => CATEGORY_LABELS[r.category].en).join(", ")}) — resolve before submitting.`
            : missingDocs.length > 0
              ? isPt
                ? `Envie os documentos faltantes (${missingDocs.map((d) => CATEGORY_LABELS[d.category].pt).join(", ")}) na etapa 3.`
                : `Upload missing documents (${missingDocs.map((d) => CATEGORY_LABELS[d.category].en).join(", ")}) on step 3.`
              : addrMismatch
                ? isPt
                  ? "Endereço do comprovante diverge da ficha — será revisado pelo analista."
                  : "Bill address differs from form — will be reviewed by the analyst."
                : undefined,
      targetStep: 3,
    },
    {
      label: isPt ? "Perfil financeiro" : "Financial profile",
      value: `${SOURCE_OF_FUNDS_LABELS[form.sourceOfFunds][locale]} · ${INCOME_BAND_LABELS[form.monthlyIncomeBand][locale]} · US$ ${form.estimatedInitialDepositUsd.toLocaleString(isPt ? "pt-BR" : "en-US")}${form.pepSelfDeclared ? (isPt ? " · declarou PEP" : " · declared PEP") : ""}`,
      targetStep: 4,
    },
    {
      label: isPt ? "Termos" : "Terms",
      value:
        form.acceptedTerms && form.understoodEnglishTerms
          ? isPt
            ? "W-8BEN e cláusulas compreendidas e aceitas"
            : "W-8BEN and clauses understood and accepted"
          : isPt
            ? "Pendente de aceite"
            : "Pending acceptance",
      warn:
        form.acceptedTerms && form.understoodEnglishTerms
          ? undefined
          : isPt
            ? "Marque as duas confirmações na etapa Termos."
            : "Check both confirmations on the Terms step.",
      targetStep: 5,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <dl className="m-0 flex flex-col divide-y divide-[var(--vp-border)] rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)]">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-wrap items-start justify-between gap-2 px-4 py-3.5"
          >
            <div className="min-w-[200px] flex-1">
              <dt className="text-xs font-medium text-[var(--vp-text-faint)]">{row.label}</dt>
              <dd className="m-0 mt-0.5 text-[13.5px] leading-snug text-[var(--vp-text)]">
                {row.value}
              </dd>
              {row.warn && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--vp-warn)]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{row.warn}</span>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onEditFromReview(row.targetStep)}
              className="text-xs font-medium text-[var(--vp-accent-text)] hover:underline"
            >
              {isPt ? "Alterar" : "Change"}
            </button>
          </div>
        ))}
      </dl>

      {submitBlocker && (
        <p role="alert" className="text-xs text-[var(--vp-warn)]">
          {submitBlocker}
        </p>
      )}
    </div>
  );
}
