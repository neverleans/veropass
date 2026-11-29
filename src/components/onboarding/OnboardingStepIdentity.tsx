"use client";

import { Info } from "lucide-react";
import type { InvestorFormData, Locale } from "@/domain/onboarding/types";
import { formatCep, formatCpf, lookupCepOffline, type ValidationIssue } from "@/domain/onboarding/validators";

interface Props {
  step: 1 | 2;
  locale: Locale;
  whyNeededLabel: string;
  form: InvestorFormData;
  issues: ValidationIssue[];
  onChangeForm: (next: InvestorFormData) => void;
}

export function OnboardingStepIdentity({
  step,
  locale,
  whyNeededLabel,
  form,
  issues,
  onChangeForm,
}: Props) {
  const issueFor = (field: keyof InvestorFormData) => issues.find((i) => i.field === field);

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
      <div className="space-y-5">
        <div>
          <label htmlFor="vp-fullname" className="block text-sm font-medium text-slate-200">
            {locale === "pt" ? "Nome completo (como no documento)" : "Full legal name (as on ID)"}
          </label>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-emerald-300/90">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>
              {whyNeededLabel}{" "}
              {locale === "pt"
                ? "Cruza com seu documento oficial para impedir abertura fraudulenta."
                : "Cross-checked with your official ID to prevent impersonation."}
            </span>
          </p>
          <input
            id="vp-fullname"
            type="text"
            value={form.fullName}
            onChange={(e) => onChangeForm({ ...form, fullName: e.target.value })}
            className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
          {issueFor("fullName") && (
            <p className="mt-1 text-xs text-rose-400">
              {issueFor("fullName")?.message[locale]} — {issueFor("fullName")?.fixAction[locale]}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="vp-cpf" className="block text-sm font-medium text-slate-200">
              {locale === "pt" ? "CPF (validação real Mod-11)" : "Tax ID / CPF (live Mod-11 check)"}
            </label>
            <p className="mt-0.5 text-xs text-slate-400">
              {locale === "pt"
                ? "Identificador fiscal único exigido para remessas internacionais."
                : "Unique Brazilian tax ID required for international remittances."}
            </p>
            <input
              id="vp-cpf"
              type="text"
              value={form.cpf}
              onChange={(e) => onChangeForm({ ...form, cpf: formatCpf(e.target.value) })}
              className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
            {issueFor("cpf") && (
              <p className="mt-1 text-xs text-rose-400">{issueFor("cpf")?.message[locale]}</p>
            )}
          </div>

          <div>
            <label htmlFor="vp-birth" className="block text-sm font-medium text-slate-200">
              {locale === "pt" ? "Data de nascimento (18+)" : "Date of birth (18+)"}
            </label>
            <p className="mt-0.5 text-xs text-slate-400">
              {locale === "pt"
                ? "Confirma maioridade legal e diferencia homônimos em screening."
                : "Confirms legal age and disambiguates homonyms during screening."}
            </p>
            <input
              id="vp-birth"
              type="date"
              value={form.birthDate}
              onChange={(e) => onChangeForm({ ...form, birthDate: e.target.value })}
              className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
            {issueFor("birthDate") && (
              <p className="mt-1 text-xs text-rose-400">
                {issueFor("birthDate")?.message[locale]}
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="vp-email" className="block text-sm font-medium text-slate-200">
            {locale === "pt"
              ? "E-mail para notificações e recibos"
              : "Email for notifications & receipts"}
          </label>
          <p className="mt-0.5 text-xs text-slate-400">
            {locale === "pt"
              ? "Usado apenas para avisos do cadastro; validação de formato não prova titularidade."
              : "Used for onboarding updates; valid format does not prove ownership."}
          </p>
          <input
            id="vp-email"
            type="email"
            value={form.email}
            onChange={(e) => onChangeForm({ ...form, email: e.target.value })}
            className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
          {issueFor("email") && (
            <p className="mt-1 text-xs text-rose-400">{issueFor("email")?.message[locale]}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="vp-cep" className="block text-sm font-medium text-slate-200">
            {locale === "pt" ? "CEP (autopreenchimento assistido)" : "Postal Code / CEP (assisted)"}
          </label>
          <p className="mt-0.5 text-xs text-emerald-300/90">
            {whyNeededLabel}{" "}
            {locale === "pt"
              ? "Define sua jurisdição fiscal e será cruzado com o comprovante."
              : "Establishes tax jurisdiction and is cross-checked against your bill."}
          </p>
          <input
            id="vp-cep"
            type="text"
            value={form.cep}
            onChange={(e) => handleCepChange(e.target.value)}
            className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
          {issueFor("cep") && (
            <p className="mt-1 text-xs text-rose-400">{issueFor("cep")?.message[locale]}</p>
          )}
        </div>

        <div>
          <label htmlFor="vp-country" className="block text-sm font-medium text-slate-200">
            {locale === "pt" ? "País de residência fiscal" : "Tax residency country"}
          </label>
          <p className="mt-0.5 text-xs text-slate-400">
            {locale === "pt"
              ? "Determina preenchimento automático do W-8BEN (evita bitributação)."
              : "Determines automatic W-8BEN generation (prevents double taxation)."}
          </p>
          <input
            id="vp-country"
            type="text"
            value={form.taxResidencyCountry}
            onChange={(e) => onChangeForm({ ...form, taxResidencyCountry: e.target.value })}
            className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label htmlFor="vp-street" className="block text-sm font-medium text-slate-200">
          {locale === "pt" ? "Endereço completo (logradouro e número)" : "Full street address"}
        </label>
        <input
          id="vp-street"
          type="text"
          value={form.street}
          onChange={(e) => onChangeForm({ ...form, street: e.target.value })}
          className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="vp-city" className="block text-sm font-medium text-slate-200">
            {locale === "pt" ? "Cidade" : "City"}
          </label>
          <input
            id="vp-city"
            type="text"
            value={form.city}
            onChange={(e) => onChangeForm({ ...form, city: e.target.value })}
            className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="vp-state" className="block text-sm font-medium text-slate-200">
            {locale === "pt" ? "Estado (UF)" : "State"}
          </label>
          <input
            id="vp-state"
            type="text"
            value={form.state}
            onChange={(e) =>
              onChangeForm({ ...form, state: e.target.value.toUpperCase().slice(0, 2) })
            }
            className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
