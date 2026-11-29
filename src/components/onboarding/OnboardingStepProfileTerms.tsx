"use client";

import { BookOpen } from "lucide-react";
import type { InvestorFormData, LegalGlossaryTerm, Locale } from "@/domain/onboarding/types";
import { INCOME_BAND_LABELS, SOURCE_OF_FUNDS_LABELS } from "@/domain/onboarding/labels";

interface Props {
  step: 4 | 5;
  locale: Locale;
  whyNeededLabel: string;
  form: InvestorFormData;
  legalGlossary: LegalGlossaryTerm[];
  onChangeForm: (next: InvestorFormData) => void;
}

export function OnboardingStepProfileTerms({
  step,
  locale,
  whyNeededLabel,
  form,
  legalGlossary,
  onChangeForm,
}: Props) {
  if (step === 4) {
    return (
      <div className="space-y-5">
        <div>
          <label htmlFor="vp-sof" className="block text-sm font-medium text-slate-200">
            {locale === "pt"
              ? "Me conta de onde vem o dinheiro que você pretende investir"
              : "Tell us where your investment funds originate"}
          </label>
          <p className="mt-0.5 text-xs text-emerald-300/90">
            {whyNeededLabel}{" "}
            {locale === "pt"
              ? "Exigência global de prevenção à lavagem de dinheiro para liberar remessas sem bloqueios."
              : "Global AML requirement to ensure fast cross-border settlement without holds."}
          </p>
          <select
            id="vp-sof"
            value={form.sourceOfFunds}
            onChange={(e) =>
              onChangeForm({
                ...form,
                sourceOfFunds: e.target.value as InvestorFormData["sourceOfFunds"],
              })
            }
            className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
          >
            {(Object.keys(SOURCE_OF_FUNDS_LABELS) as Array<InvestorFormData["sourceOfFunds"]>).map(
              (key) => (
                <option key={key} value={key}>
                  {SOURCE_OF_FUNDS_LABELS[key][locale]}
                </option>
              ),
            )}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="vp-income" className="block text-sm font-medium text-slate-200">
              {locale === "pt" ? "Faixa de renda mensal (R$)" : "Monthly income band (BRL)"}
            </label>
            <select
              id="vp-income"
              value={form.monthlyIncomeBand}
              onChange={(e) =>
                onChangeForm({
                  ...form,
                  monthlyIncomeBand: e.target.value as InvestorFormData["monthlyIncomeBand"],
                })
              }
              className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            >
              {(
                Object.keys(INCOME_BAND_LABELS) as Array<InvestorFormData["monthlyIncomeBand"]>
              ).map((key) => (
                <option key={key} value={key}>
                  {INCOME_BAND_LABELS[key][locale]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="vp-deposit" className="block text-sm font-medium text-slate-200">
              {locale === "pt"
                ? "Aporte inicial estimado (US$)"
                : "Estimated initial deposit (USD)"}
            </label>
            <input
              id="vp-deposit"
              type="number"
              min={100}
              step={500}
              value={form.estimatedInitialDepositUsd}
              onChange={(e) =>
                onChangeForm({ ...form, estimatedInitialDepositUsd: Number(e.target.value) || 0 })
              }
              className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-sm text-slate-200">
          <input
            type="checkbox"
            checked={form.pepSelfDeclared}
            onChange={(e) => onChangeForm({ ...form, pepSelfDeclared: e.target.checked })}
            className="mt-1 h-4 w-4 rounded border-white/30 bg-slate-900 accent-emerald-500"
          />
          <span>
            <strong className="text-white">
              {locale === "pt"
                ? "Sou Pessoa Politicamente Exposta (PEP)"
                : "I am a Politically Exposed Person (PEP)"}
            </strong>
            <span className="mt-0.5 block text-xs text-slate-400">
              {locale === "pt"
                ? "Ocupou cargo público relevante nos últimos 5 anos? Ser PEP não impede investir — apenas ativa revisão humana reforçada."
                : "Held a senior public office in the last 5 years? Being a PEP does not block investing — it triggers enhanced human review."}
            </span>
          </span>
        </label>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-cyan-300">
        <BookOpen className="h-4 w-4" />
        <span>
          {locale === "pt"
            ? "Cláusulas originais em inglês preservadas integralmente, com explicação simples em português ao lado (sem traduzir o contrato)."
            : "Original English clauses preserved verbatim alongside plain-language explanations (never altering legal text)."}
        </span>
      </div>

      <div className="space-y-3">
        {legalGlossary.map((term) => (
          <div
            key={term.id}
            className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 md:grid-cols-2"
          >
            <div className="rounded-lg border border-white/5 bg-slate-950/70 p-3">
              <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                Original Clause (EN)
              </span>
              <p className="mt-1 text-xs font-semibold text-white">{term.englishTerm}</p>
              <p className="mt-1.5 font-mono text-[11px] italic leading-relaxed text-slate-300">
                &ldquo;{term.englishClause}&rdquo;
              </p>
            </div>
            <div className="flex flex-col justify-center rounded-lg border border-emerald-500/15 bg-emerald-500/[0.04] p-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                {locale === "pt"
                  ? "O que isso significa na prática"
                  : "What this means in plain language"}
              </span>
              <p className="mt-1 text-xs leading-relaxed text-slate-100">
                {term.plainExplanation[locale]}
              </p>
              <p className="mt-2 text-[11px] text-emerald-300/90">
                <strong>{locale === "pt" ? "Por que importa:" : "Why it matters:"}</strong>{" "}
                {term.whyItMatters[locale]}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2.5 pt-2">
        <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-200">
          <input
            type="checkbox"
            checked={form.understoodEnglishTerms}
            onChange={(e) => onChangeForm({ ...form, understoodEnglishTerms: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-emerald-500"
          />
          <span>
            {locale === "pt"
              ? "Entendi o significado das cláusulas W-8BEN, Beneficial Owner, Source of Funds e FATCA/CRS com ajuda do glossário."
              : "I understand W-8BEN, Beneficial Owner, Source of Funds, and FATCA/CRS terms with the glossary."}
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-200">
          <input
            type="checkbox"
            checked={form.acceptedTerms}
            onChange={(e) => onChangeForm({ ...form, acceptedTerms: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-emerald-500"
          />
          <span>
            {locale === "pt"
              ? "Confirmo os dados sintéticos (FICTÍCIO) e autorizo o envio para análise humana de compliance."
              : "I confirm these synthetic (FICTÍCIO) details and submit them for human compliance review."}
          </span>
        </label>
      </div>
    </div>
  );
}
