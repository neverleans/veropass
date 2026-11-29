"use client";

import { ShieldCheck } from "lucide-react";
import type { InvestorCase, InvestorFormData, Locale } from "@/domain/onboarding/types";
import {
  CATEGORY_LABELS,
  DOC_STATUS_LABELS,
  SOURCE_OF_FUNDS_LABELS,
} from "@/domain/onboarding/labels";

interface Props {
  locale: Locale;
  activeCase: InvestorCase;
  form: InvestorFormData;
  busy: boolean;
  submitLabel: string;
  onJumpStep: (step: number) => void;
  onSubmit: () => void;
}

export function OnboardingStepReview({
  locale,
  activeCase,
  form,
  busy,
  submitLabel,
  onJumpStep,
  onSubmit,
}: Props) {
  const rows = [
    {
      label: locale === "pt" ? "Identidade" : "Identity",
      value: `${form.fullName} · CPF ${form.cpf} · ${form.birthDate}`,
      targetStep: 1,
    },
    {
      label: locale === "pt" ? "Residência Fiscal" : "Tax Residency",
      value: `${form.street}, ${form.city}/${form.state} (${form.cep}) · ${form.taxResidencyCountry}`,
      targetStep: 2,
    },
    {
      label: locale === "pt" ? "Documentos no Cofre" : "Vault Documents",
      value: activeCase.documents
        .map((d) => {
          const lv = d.versions[d.versions.length - 1];
          return `${CATEGORY_LABELS[d.category][locale]} (v${lv.version}: ${DOC_STATUS_LABELS[lv.status][locale]})`;
        })
        .join(" · "),
      targetStep: 3,
    },
    {
      label: locale === "pt" ? "Origem & Aporte" : "Source & Deposit",
      value: `${SOURCE_OF_FUNDS_LABELS[form.sourceOfFunds][locale]} · US$ ${form.estimatedInitialDepositUsd.toLocaleString(locale === "pt" ? "pt-BR" : "en-US")}`,
      targetStep: 4,
    },
    {
      label: locale === "pt" ? "Termos Internacionais" : "International Terms",
      value:
        form.acceptedTerms && form.understoodEnglishTerms
          ? locale === "pt"
            ? "W-8BEN & cláusulas compreendidas e aceitas"
            : "W-8BEN & clauses understood and accepted"
          : locale === "pt"
            ? "Pendente de aceite"
            : "Pending acceptance",
      targetStep: 5,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-white">
          {locale === "pt"
            ? "Revisar suas respostas antes de enviar (padrão Check-Answers)"
            : "Check your answers before submitting (GOV.UK pattern)"}
        </h3>
        <p className="mt-0.5 text-xs text-slate-400">
          {locale === "pt"
            ? "Você pode corrigir qualquer bloco em 1 clique sem perder o restante do cadastro."
            : "Edit any section in 1 click without losing the rest of your progress."}
        </p>
      </div>

      <dl className="divide-y divide-white/10 rounded-xl border border-white/10 bg-slate-950/50">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <dt className="text-xs font-medium text-slate-400">{row.label}</dt>
              <dd className="mt-0.5 text-sm text-white">{row.value}</dd>
            </div>
            <button
              type="button"
              onClick={() => onJumpStep(row.targetStep)}
              className="self-start text-xs font-semibold text-emerald-400 hover:text-emerald-300 sm:self-center"
            >
              {locale === "pt" ? "Alterar" : "Change"}
            </button>
          </div>
        ))}
      </dl>

      <button
        type="button"
        disabled={busy || !form.acceptedTerms || !form.understoodEnglishTerms}
        onClick={onSubmit}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <ShieldCheck className="h-4 w-4" />
        <span>{submitLabel}</span>
      </button>
    </div>
  );
}
