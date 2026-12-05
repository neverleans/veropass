"use client";

import { useRef, useState } from "react";
import type { InvestorFormData, Locale } from "@/domain/onboarding/types";
import { formatCountryForLocale } from "@/domain/onboarding/labels";
import {
  cleanDigits,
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
  "h-10 w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] px-3 text-sm text-[var(--vp-text)] placeholder:text-[var(--vp-text-faint)] transition focus:border-[var(--vp-accent)] focus:outline-none";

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
  const [cepStatus, setCepStatus] = useState<
    "idle" | "loading" | "viacep" | "offline" | "not_found" | "fallback"
  >("idle");
  const latestCepDigitsRef = useRef("");
  const latestFormRef = useRef(form);
  latestFormRef.current = form;

  const issueFor = (field: keyof InvestorFormData) => issues.find((i) => i.field === field);
  const showGroup = (groupIdx: number) => mobileSubGroup === null || mobileSubGroup === groupIdx;

  async function lookupViaCep(digits: string, formatted: string) {
    setCepStatus("loading");
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) {
        if (latestCepDigitsRef.current === digits) setCepStatus("fallback");
        return;
      }
      const data = (await res.json()) as {
        erro?: boolean | string;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (latestCepDigitsRef.current !== digits) return;
      if (data.erro === true || data.erro === "true" || !data.localidade) {
        setCepStatus("not_found");
        return;
      }
      const streetParts = [data.logradouro?.trim(), data.bairro?.trim()].filter(Boolean);
      const current = latestFormRef.current;
      onChangeForm({
        ...current,
        cep: formatted,
        street: streetParts.length > 0 ? streetParts.join(" - ") : current.street,
        city: data.localidade,
        state: (data.uf ?? current.state).toUpperCase().slice(0, 2),
      });
      setCepStatus("viacep");
    } catch {
      if (latestCepDigitsRef.current === digits) {
        setCepStatus("fallback");
      }
    }
  }

  function handleCepChange(raw: string) {
    const formatted = formatCep(raw);
    const digits = cleanDigits(formatted);
    latestCepDigitsRef.current = digits;

    const match = lookupCepOffline(formatted);
    if (match) {
      setCepStatus("offline");
      onChangeForm({
        ...form,
        cep: formatted,
        street: match.street,
        city: match.city,
        state: match.state,
      });
      return;
    }

    onChangeForm({ ...form, cep: formatted });
    if (digits.length === 8) {
      void lookupViaCep(digits, formatted);
    } else {
      setCepStatus("idle");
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
              placeholder={isPt ? "Ex.: Mariana Costa Silva" : "e.g., Mariana Costa Silva"}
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
                {isPt ? "CPF" : "Tax ID (CPF)"}
              </label>
              <input
                id="vp-cpf"
                type="text"
                inputMode="numeric"
                value={form.cpf}
                placeholder="000.000.000-00"
                onChange={(e) => onChangeForm({ ...form, cpf: formatCpf(e.target.value) })}
                className={`${INPUT_CLASS} font-mono`}
              />
              <span className="text-xs text-[var(--vp-text-faint)]">
                {whyNeededLabel}{" "}
                {isPt
                  ? "Identifica seu cadastro fiscal brasileiro e bloqueia duplicidade ou fraude."
                  : "Identifies your Brazilian tax record and prevents duplicate or fraudulent accounts."}
              </span>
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
              <span className="text-xs text-[var(--vp-text-faint)]">
                {whyNeededLabel}{" "}
                {isPt
                  ? "Confirma maioridade legal (18+) e é cruzada com o documento com foto."
                  : "Confirms legal age (18+) and is cross-checked against your photo ID."}
              </span>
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
              placeholder="nome@ficticio.veropass.demo"
              onChange={(e) => onChangeForm({ ...form, email: e.target.value })}
              className={INPUT_CLASS}
            />
            <span className="text-xs text-[var(--vp-text-faint)]">
              {whyNeededLabel}{" "}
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
              placeholder="01310-100"
              onChange={(e) => handleCepChange(e.target.value)}
              className={`${INPUT_CLASS} font-mono`}
            />
            <span data-testid="cep-lookup-status" className="text-xs text-[var(--vp-text-faint)]">
              {cepStatus === "loading"
                ? isPt
                  ? "Consultando CEP real (ViaCEP)…"
                  : "Looking up live postal code (ViaCEP)…"
                : cepStatus === "viacep"
                  ? isPt
                    ? "Endereço preenchido via ViaCEP (fallback offline ativo)."
                    : "Address filled via live ViaCEP (offline fallback active)."
                  : cepStatus === "offline"
                    ? isPt
                      ? "Endereço preenchido pela base offline instantânea."
                      : "Address filled from instant offline cache."
                    : cepStatus === "not_found"
                      ? isPt
                        ? "CEP não encontrado no ViaCEP — preencha o endereço manualmente abaixo."
                        : "Postal code not found in ViaCEP — enter your street address below."
                      : cepStatus === "fallback"
                        ? isPt
                          ? "ViaCEP indisponível agora — preencha o endereço manualmente abaixo."
                          : "ViaCEP unavailable right now — enter your street address manually below."
                        : isPt
                          ? "Preenchemos o endereço automaticamente via ViaCEP ou base offline."
                          : "We fill in the street address automatically via ViaCEP or offline cache."}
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
              {whyNeededLabel}{" "}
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
            placeholder={isPt ? "Ex.: Av. Paulista, 1578 - Bela Vista" : "e.g., Av. Paulista, 1578"}
            onChange={(e) => onChangeForm({ ...form, street: e.target.value })}
            className={INPUT_CLASS}
          />
          <span className="text-xs text-[var(--vp-text-faint)]">
            {whyNeededLabel}{" "}
            {isPt
              ? "É cruzado com seu comprovante de residência para confirmar onde você mora."
              : "Cross-checked against your utility bill to confirm where you live."}
          </span>
          {issueFor("street") && (
            <span role="alert" className="text-xs text-[var(--vp-danger)]">
              {issueFor("street")?.message[locale]} — {issueFor("street")?.fixAction[locale]}
            </span>
          )}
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
            <span className="text-xs text-[var(--vp-text-faint)]">
              {whyNeededLabel}{" "}
              {isPt
                ? "Confirma a cidade do comprovante e evita divergências na análise."
                : "Matches the city on your utility bill to prevent review holds."}
            </span>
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
            <span className="text-xs text-[var(--vp-text-faint)]">
              {whyNeededLabel}{" "}
              {isPt
                ? "Completa a validação do CEP e da jurisdição."
                : "Completes postal-code and jurisdiction checks."}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
