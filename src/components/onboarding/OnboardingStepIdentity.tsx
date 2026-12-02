"use client";

import type { InvestorFormData, Locale } from "@/domain/onboarding/types";
import { formatCountryForLocale } from "@/domain/onboarding/labels";
import {
  formatCep,
  formatCpf,
  lookupCepOffline,
  type ValidationIssue,
} from "@/domain/onboarding/validators";

interface Props {
  step: 1 | 2;
  locale: Locale;
  whyNeededLabel: string;
  form: InvestorFormData;
  issues: ValidationIssue[];
  /** On narrow mobile viewports (0..2), optionally reveal 1 field group at a time; null = show all */
  mobileSubGroup: number | null;
  onChangeForm: (next: InvestorFormData) => void;
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-bg)] px-3 text-sm text-[var(--vp-text)] transition focus:border-[var(--vp-accent)] focus:outline-none";

export function OnboardingStepIdentity({
  step,
  locale,
  whyNeededLabel,
  form,
  issues,
  mobileSubGroup,
  onChangeForm,
}: Props) {
  const isPt = locale === "pt";
  const issueFor = (field: keyof InvestorFormData) => issues.find((i) => i.field === field);
  const showGroup = (groupIdx: number) => mobileSubGroup === null || mobileSubGroup === groupIdx;

  function handleCepChange(raw: string) {
    const formatted = formatCep(raw);
    const match = lookupCepOffline(formatted);
    if (match) {
      onChangeForm({
        ...form,
        cep: formatted,
        street: match.street,
        city: match.city,
        state: match.state,
      });
    } else {
      onChangeForm({ ...form, cep: formatted });
    }
  }

  if (step === 1) {
    return (
      <div className="flex flex-col gap-5">
        {showGroup(0) && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="vp-fullname" className="text-[13px] font-medium text-[var(--vp-text)]">
              {isPt ? "Nome completo" : "Full legal name"}
            </label>
            <input
              id="vp-fullname"
              type="text"
              value={form.fullName}
              onChange={(e) => onChangeForm({ ...form, fullName: e.target.value })}
              className={INPUT_CLASS}
            />
            <span className="text-xs text-[var(--vp-text-faint)]">
              {whyNeededLabel}{" "}
              {isPt
                ? "Igual ao documento — é conferido para evitar fraude."
                : "As on your official ID — checked to prevent impersonation."}
            </span>
            {issueFor("fullName") && (
              <span role="alert" className="text-xs text-[var(--vp-danger)]">
                {issueFor("fullName")?.message[locale]} — {issueFor("fullName")?.fixAction[locale]}
              </span>
            )}
          </div>
        )}

        {showGroup(1) && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="vp-cpf" className="text-[13px] font-medium text-[var(--vp-text)]">
                {isPt ? "CPF (Mod-11)" : "Tax ID / CPF (Mod-11)"}
              </label>
              <input
                id="vp-cpf"
                type="text"
                inputMode="numeric"
                value={form.cpf}
                onChange={(e) => onChangeForm({ ...form, cpf: formatCpf(e.target.value) })}
                className={`${INPUT_CLASS} font-mono`}
              />
              {issueFor("cpf") && (
                <span role="alert" className="text-xs text-[var(--vp-danger)]">
                  {issueFor("cpf")?.message[locale]}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="vp-birth" className="text-[13px] font-medium text-[var(--vp-text)]">
                {isPt ? "Data de nascimento (18+)" : "Date of birth (18+)"}
              </label>
              <input
                id="vp-birth"
                type="date"
                value={form.birthDate}
                onChange={(e) => onChangeForm({ ...form, birthDate: e.target.value })}
                className={INPUT_CLASS}
              />
              {issueFor("birthDate") && (
                <span role="alert" className="text-xs text-[var(--vp-danger)]">
                  {issueFor("birthDate")?.message[locale]}
                </span>
              )}
            </div>
          </div>
        )}

        {showGroup(2) && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="vp-email" className="text-[13px] font-medium text-[var(--vp-text)]">
              {isPt ? "E-mail" : "Email"}
            </label>
            <input
              id="vp-email"
              type="email"
              value={form.email}
              onChange={(e) => onChangeForm({ ...form, email: e.target.value })}
              className={INPUT_CLASS}
            />
            <span className="text-xs text-[var(--vp-text-faint)]">
              {isPt
                ? "Só para avisos sobre o cadastro. Formato válido não prova titularidade."
                : "Only for onboarding updates. Format check does not verify ownership."}
            </span>
            {issueFor("email") && (
              <span role="alert" className="text-xs text-[var(--vp-danger)]">
                {issueFor("email")?.message[locale]}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {showGroup(0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="vp-cep" className="text-[13px] font-medium text-[var(--vp-text)]">
              {isPt ? "CEP" : "Postal Code (CEP)"}
            </label>
            <input
              id="vp-cep"
              type="text"
              inputMode="numeric"
              value={form.cep}
              onChange={(e) => handleCepChange(e.target.value)}
              className={`${INPUT_CLASS} font-mono`}
            />
            <span className="text-xs text-[var(--vp-text-faint)]">
              {isPt
                ? "Preenchemos o endereço automaticamente."
                : "We fill in the street address automatically."}
            </span>
            {issueFor("cep") && (
              <span role="alert" className="text-xs text-[var(--vp-danger)]">
                {issueFor("cep")?.message[locale]}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="vp-country" className="text-[13px] font-medium text-[var(--vp-text)]">
              {isPt ? "País de residência fiscal" : "Tax residency country"}
            </label>
            <input
              id="vp-country"
              type="text"
              value={formatCountryForLocale(form.taxResidencyCountry, locale)}
              onChange={(e) => onChangeForm({ ...form, taxResidencyCountry: e.target.value })}
              className={INPUT_CLASS}
            />
            <span className="text-xs text-[var(--vp-text-faint)]">
              {isPt
                ? "Usado para gerar o W-8BEN e evitar bitributação."
                : "Used to generate your W-8BEN and avoid double taxation."}
            </span>
          </div>
        </div>
      )}

      {showGroup(1) && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="vp-street" className="text-[13px] font-medium text-[var(--vp-text)]">
            {isPt ? "Endereço" : "Street address"}
          </label>
          <input
            id="vp-street"
            type="text"
            value={form.street}
            onChange={(e) => onChangeForm({ ...form, street: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
      )}

      {showGroup(2) && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="vp-city" className="text-[13px] font-medium text-[var(--vp-text)]">
              {isPt ? "Cidade" : "City"}
            </label>
            <input
              id="vp-city"
              type="text"
              value={form.city}
              onChange={(e) => onChangeForm({ ...form, city: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="vp-state" className="text-[13px] font-medium text-[var(--vp-text)]">
              {isPt ? "UF" : "State"}
            </label>
            <input
              id="vp-state"
              type="text"
              value={form.state}
              onChange={(e) =>
                onChangeForm({ ...form, state: e.target.value.toUpperCase().slice(0, 2) })
              }
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
