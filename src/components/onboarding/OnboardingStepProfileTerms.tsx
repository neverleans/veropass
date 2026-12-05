"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, HelpCircle } from "lucide-react";
import type { InvestorFormData, LegalGlossaryTerm, Locale } from "@/domain/onboarding/types";
import { INCOME_BAND_LABELS, SOURCE_OF_FUNDS_LABELS } from "@/domain/onboarding/labels";
import type { ValidationIssue } from "@/domain/onboarding/validators";

export type W8QuizOptionId = "tax_non_us" | "bank_loan" | "cancel_cpf";

interface Props {
  step: 4 | 5;
  locale: Locale;
  whyNeededLabel: string;
  form: InvestorFormData;
  issues?: ValidationIssue[];
  legalGlossary: LegalGlossaryTerm[];
  quizChoice?: W8QuizOptionId | null;
  onChangeQuizChoice?: (next: W8QuizOptionId) => void;
  onChangeForm: (next: InvestorFormData) => void;
}

const W8_QUIZ_OPTIONS: Array<{
  id: W8QuizOptionId;
  correct: boolean;
  label: Record<Locale, string>;
}> = [
  {
    id: "tax_non_us",
    correct: true,
    label: {
      pt: "Declara que não sou residente fiscal nos EUA, evitando retenção excessiva de imposto.",
      en: "Declares I am not a U.S. tax resident, avoiding excess U.S. tax withholding.",
    },
  },
  {
    id: "bank_loan",
    correct: false,
    label: {
      pt: "Autoriza a corretora americana a abrir um empréstimo em meu nome.",
      en: "Authorizes the U.S. custodian to open a loan in my name.",
    },
  },
  {
    id: "cancel_cpf",
    correct: false,
    label: {
      pt: "Cancela meu CPF no Brasil enquanto eu investir no exterior.",
      en: "Cancels my Brazilian CPF while I invest abroad.",
    },
  },
];

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] px-3 text-sm text-[var(--vp-text)] transition focus:border-[var(--vp-accent)] focus:outline-none";

export function OnboardingStepProfileTerms({
  step,
  locale,
  whyNeededLabel,
  form,
  issues = [],
  legalGlossary,
  quizChoice: controlledQuizChoice,
  onChangeQuizChoice,
  onChangeForm,
}: Props) {
  const isPt = locale === "pt";
  const depositIssue = issues.find((i) => i.field === "estimatedInitialDepositUsd");
  // Controlled from OnboardingFlow (persists across Step 5 -> Step 6 -> Step 5 & resets on profile switch/demo reset)
  const [localQuizChoice, setLocalQuizChoice] = useState<W8QuizOptionId | null>(() =>
    form.understoodEnglishTerms ? "tax_non_us" : null,
  );
  const quizChoice =
    controlledQuizChoice !== undefined ? controlledQuizChoice : localQuizChoice;
  const setQuizChoice = (next: W8QuizOptionId) => {
    if (onChangeQuizChoice) onChangeQuizChoice(next);
    else setLocalQuizChoice(next);
  };

  if (step === 4) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="vp-sof" className="text-[13px] font-medium text-[var(--vp-text)]">
            {isPt
              ? "De onde vem o dinheiro que você vai investir?"
              : "Where does the money you will invest come from?"}
          </label>
          <select
            id="vp-sof"
            value={form.sourceOfFunds}
            onChange={(e) =>
              onChangeForm({
                ...form,
                sourceOfFunds: e.target.value as InvestorFormData["sourceOfFunds"],
              })
            }
            className={INPUT_CLASS}
          >
            {(Object.keys(SOURCE_OF_FUNDS_LABELS) as Array<InvestorFormData["sourceOfFunds"]>).map(
              (key) => (
                <option key={key} value={key}>
                  {SOURCE_OF_FUNDS_LABELS[key][locale]}
                </option>
              ),
            )}
          </select>
          <span className="text-xs text-[var(--vp-text-faint)]">
            {whyNeededLabel}{" "}
            {isPt
              ? "Exigência global de prevenção à lavagem de dinheiro para liberar remessas sem bloqueios."
              : "Global AML requirement to ensure cross-border remittances settle without holds."}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="vp-income" className="text-[13px] font-medium text-[var(--vp-text)]">
              {isPt ? "Renda mensal" : "Monthly income"}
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
              className={INPUT_CLASS}
            >
              {(
                Object.keys(INCOME_BAND_LABELS) as Array<InvestorFormData["monthlyIncomeBand"]>
              ).map((key) => (
                <option key={key} value={key}>
                  {INCOME_BAND_LABELS[key][locale]}
                </option>
              ))}
            </select>
            <span className="text-xs text-[var(--vp-text-faint)]">
              {whyNeededLabel}{" "}
              {isPt
                ? "Confirma que o valor investido é compatível com sua renda, como exigem as regras contra lavagem de dinheiro."
                : "Confirms your planned deposit matches your income, as required by anti-money-laundering rules."}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="vp-deposit" className="text-[13px] font-medium text-[var(--vp-text)]">
              {isPt ? "Aporte inicial estimado (US$)" : "Estimated initial deposit (USD)"}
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
              className={`${INPUT_CLASS} font-mono`}
            />
            <span className="text-xs text-[var(--vp-text-faint)]">
              {whyNeededLabel}{" "}
              {isPt
                ? "Define o nível de diligência regulatória (aportes >= US$ 50 mil acionam revisão humana reforçada)."
                : "Sets regulatory due diligence depth (deposits >= US$ 50k trigger enhanced human review)."}
            </span>
            {depositIssue && (
              <span role="alert" className="text-xs text-[var(--vp-danger)]">
                {depositIssue.message[locale]} — {depositIssue.fixAction[locale]}
              </span>
            )}
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-3.5 text-sm">
          <input
            type="checkbox"
            checked={form.pepSelfDeclared}
            onChange={(e) => onChangeForm({ ...form, pepSelfDeclared: e.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--vp-accent)]"
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-[13.5px] font-medium text-[var(--vp-text)]">
              {isPt
                ? "Sou Pessoa Politicamente Exposta (PEP)"
                : "I am a Politically Exposed Person (PEP)"}
            </span>
            <span className="text-xs leading-relaxed text-[var(--vp-text-muted)]">
              {isPt
                ? "Ocupou cargo público relevante nos últimos 5 anos? Não impede investir — só ativa uma revisão humana reforçada."
                : "Held senior public office in the last 5 years? It does not block investing — it triggers enhanced human review."}
            </span>
          </span>
        </label>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col divide-y divide-[var(--vp-border)] rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)]">
        {legalGlossary.map((term) => (
          <div key={term.id} className="grid gap-4 p-4 md:grid-cols-2">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[var(--vp-text-faint)]">
                {term.englishTerm} · EN
              </span>
              <p className="font-mono text-xs leading-relaxed text-[var(--vp-text-secondary)]">
                &ldquo;{term.englishClause}&rdquo;
              </p>
            </div>
            <div className="flex flex-col gap-1 border-t border-[var(--vp-border)] pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vp-accent-text)]">
                {isPt ? "Em português" : "Plain-language meaning"}
              </span>
              <p className="text-[13px] leading-relaxed text-[var(--vp-text)]">
                {term.plainExplanation[locale]}
              </p>
              <p className="text-xs leading-relaxed text-[var(--vp-text-muted)]">
                {term.whyItMatters[locale]}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Lightweight 1-question W-8BEN micro-comprehension check (D-4: "know what you signed") */}
      <div
        data-testid="w8ben-comprehension-check"
        className="flex flex-col gap-3 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-4"
      >
        <div className="flex items-start gap-2">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vp-accent-text)]" />
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--vp-accent-text)]">
              {isPt
                ? "Checagem rápida (1 pergunta) · Saber o que está assinando"
                : "Quick 1-question check · Know what you are signing"}
            </span>
            <p className="text-[13.5px] font-medium text-[var(--vp-text)]">
              {isPt
                ? "Para que serve o formulário W-8BEN que você está confirmando?"
                : "What is the purpose of the W-8BEN form you are confirming?"}
            </p>
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label={isPt ? "Checagem de compreensão W-8BEN" : "W-8BEN comprehension check"}
          className="flex flex-col gap-2"
        >
          {W8_QUIZ_OPTIONS.map((opt) => {
            const isSelected = quizChoice === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-testid={`w8ben-option-${opt.id}`}
                onClick={() => setQuizChoice(opt.id)}
                className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left text-[13px] transition ${
                  isSelected
                    ? opt.correct
                      ? "border-emerald-500/45 bg-[var(--vp-accent-soft)] text-[var(--vp-text)]"
                      : "border-amber-500/45 bg-[var(--vp-warn-soft)] text-[var(--vp-text)]"
                    : "border-[var(--vp-border)] bg-[var(--vp-surface)] text-[var(--vp-text-secondary)] hover:border-[var(--vp-border-strong)] hover:text-[var(--vp-text)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    isSelected
                      ? opt.correct
                        ? "border-[var(--vp-accent)] bg-[var(--vp-accent)]"
                        : "border-[var(--vp-warn)] bg-[var(--vp-warn)]"
                      : "border-[var(--vp-border-strong)]"
                  }`}
                >
                  {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-[var(--vp-bg)]" />}
                </span>
                <span className="leading-snug">{opt.label[locale]}</span>
              </button>
            );
          })}
        </div>

        {quizChoice === "tax_non_us" && (
          <div
            data-testid="w8ben-quiz-feedback"
            role="status"
            className="flex items-start gap-2 rounded-lg bg-[var(--vp-accent-soft)] px-3 py-2 text-xs text-[var(--vp-accent-text)]"
          >
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {isPt
                ? "Correto! O W-8BEN apenas declara à Receita americana (IRS) que você não é residente fiscal nos EUA, evitando retenção excessiva na fonte."
                : "Correct! W-8BEN simply certifies to the IRS that you are a non-U.S. tax resident, preventing excess U.S. tax withholding."}
            </span>
          </div>
        )}

        {quizChoice && quizChoice !== "tax_non_us" && (
          <div
            data-testid="w8ben-quiz-feedback"
            role="status"
            className="flex items-start gap-2 rounded-lg bg-[var(--vp-warn-soft)] px-3 py-2 text-xs text-[var(--vp-warn-text)]"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {isPt
                ? "Quase lá — releia o primeiro card acima: o W-8BEN não cria empréstimo nem altera seu CPF; ele apenas comprova que você não mora fiscalmente nos EUA."
                : "Not quite — check the first card above: W-8BEN never opens a loan or affects your Brazilian CPF; it certifies non-U.S. tax residency."}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2.5 pt-1">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-3.5 text-[13px] text-[var(--vp-text)]">
          <input
            type="checkbox"
            checked={form.understoodEnglishTerms}
            onChange={(e) => onChangeForm({ ...form, understoodEnglishTerms: e.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--vp-accent)]"
          />
          <span>
            {isPt
              ? "Entendi o significado de W-8BEN, Beneficial Owner, Source of Funds e FATCA/CRS."
              : "I understand W-8BEN, Beneficial Owner, Source of Funds, and FATCA/CRS."}
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-3.5 text-[13px] text-[var(--vp-text)]">
          <input
            type="checkbox"
            checked={form.acceptedTerms}
            onChange={(e) => onChangeForm({ ...form, acceptedTerms: e.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--vp-accent)]"
          />
          <span>
            {isPt
              ? "Confirmo os dados (fictícios) e autorizo o envio para análise humana de compliance."
              : "I confirm these (synthetic) details and submit them for human compliance review."}
          </span>
        </label>
      </div>
    </div>
  );
}
