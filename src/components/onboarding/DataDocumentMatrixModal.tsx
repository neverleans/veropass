"use client";

import { useEffect, useRef } from "react";
import { FileCheck2, ShieldCheck, X } from "lucide-react";
import type { DocumentRequirement, Locale } from "@/domain/onboarding/types";
import { ModalPortal } from "../shell/ModalPortal";

interface DataDocumentMatrixModalProps {
  open: boolean;
  locale: Locale;
  documentMatrix: DocumentRequirement[];
  onClose: () => void;
}

const STEP_DATA_MATRIX: Record<
  Locale,
  Array<{ step: string; fields: string; purpose: string; verification: string }>
> = {
  pt: [
    {
      step: "1. Identidade",
      fields: "Nome completo, CPF, Data de nascimento, E-mail",
      purpose: "Identificação legal (KYC), maioridade (18+) e prevenção à fraude.",
      verification: "Automática (dígitos verificadores/formato) + OCR da CNH/RG",
    },
    {
      step: "2. Endereço",
      fields: "CEP, Logradouro, Cidade, UF, País de residência fiscal",
      purpose: "Definição da jurisdição tributária (W-8BEN / FATCA-CRS).",
      verification: "Automática (ViaCEP + cruzamento com comprovante)",
    },
    {
      step: "3. Documentos & OCR",
      fields: "Identidade, Comprovante (90 dias), Origem dos recursos",
      purpose: "Lastro documental auditável com histórico imutável v1 → v2.",
      verification: "Automática (Tesseract.js OCR) + Revisão humana",
    },
    {
      step: "4. Origem & Perfil",
      fields: "Origem dos recursos, Faixa de renda, Aporte estimado, PEP",
      purpose: "Prevenção à lavagem de dinheiro e compatibilidade com seu perfil financeiro.",
      verification: "Gatilho automático (>= US$ 50k / PEP) → Analista humano",
    },
    {
      step: "5. Termos (EN + PT)",
      fields: "W-8BEN, Beneficial Owner, Source of Funds, FATCA/CRS",
      purpose: "Formalização contratual internacional sem letras miúdas.",
      verification: "Aceite explícito auditado na trilha SHA-256",
    },
  ],
  en: [
    {
      step: "1. Identity",
      fields: "Full legal name, Tax ID (CPF), Date of birth, Email",
      purpose: "Legal KYC identification, legal age (18+), and anti-impersonation.",
      verification: "Automated (check-digits/format) + Photo ID OCR",
    },
    {
      step: "2. Address",
      fields: "Postal code (CEP), Street, City, State, Tax residency country",
      purpose: "Determines tax jurisdiction (W-8BEN / FATCA-CRS).",
      verification: "Automated (ViaCEP lookup + utility bill cross-check)",
    },
    {
      step: "3. Docs & OCR",
      fields: "Photo ID, Proof of address (90d), Source of funds proof",
      purpose: "Auditable documentary evidence with immutable v1 → v2 trail.",
      verification: "Automated (Tesseract.js OCR) + Human review",
    },
    {
      step: "4. Source of Funds",
      fields: "Source of funds, Monthly income band, Est. deposit, PEP flag",
      purpose: "Anti-money-laundering checks and matching your financial profile.",
      verification: "Automated triggers (>= US$ 50k / PEP) → Human analyst",
    },
    {
      step: "5. Terms & W-8BEN",
      fields: "W-8BEN, Beneficial Owner, Source of Funds, FATCA/CRS",
      purpose: "Transparent cross-border custody terms with plain-language guide.",
      verification: "Explicit consent logged to SHA-256 audit chain",
    },
  ],
};

export function DataDocumentMatrixModal({
  open,
  locale,
  documentMatrix,
  onClose,
}: DataDocumentMatrixModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const isPt = locale === "pt";

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => closeBtnRef.current?.focus(), 20);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <ModalPortal open={open}>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-[2px] sm:p-5"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vp-matrix-modal-title"
          data-testid="data-document-matrix-modal"
          className="flex max-h-[calc(100dvh-28px)] w-full max-w-[780px] flex-col gap-5 overflow-y-auto rounded-2xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface-raised)] p-5 shadow-2xl sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--vp-accent-soft)] text-[var(--vp-accent-text)]">
                <FileCheck2 className="h-4 w-4" />
              </span>
              <div>
                <h2
                  id="vp-matrix-modal-title"
                  className="text-base font-semibold text-[var(--vp-text)]"
                >
                  {isPt ? "Matriz de Dados & Documentos" : "Data & Document Matrix"}
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--vp-text-muted)]">
                  {isPt
                    ? "Transparência total: exatamente o que coletamos em cada etapa, por que é exigido e o que causa recusa."
                    : "Full transparency: exactly what we collect per step, why it is required, and what triggers rejection."}
                </p>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={isPt ? "Fechar" : "Close"}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vp-border-strong)] text-[var(--vp-text-secondary)] transition hover:text-[var(--vp-text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Table 1: Data collected per step */}
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--vp-text-faint)]">
              {isPt ? "1. Campos coletados por tela" : "1. Fields collected per screen"}
            </h3>
            <div className="overflow-x-auto rounded-xl border border-[var(--vp-border)] bg-[var(--vp-surface)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--vp-border)] bg-[var(--vp-bg)] text-[var(--vp-text-faint)]">
                    <th className="px-3 py-2 font-medium">{isPt ? "Etapa" : "Step"}</th>
                    <th className="px-3 py-2 font-medium">{isPt ? "Dados" : "Fields"}</th>
                    <th className="px-3 py-2 font-medium">{isPt ? "Finalidade" : "Purpose"}</th>
                    <th className="px-3 py-2 font-medium">{isPt ? "Verificação" : "Verification"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--vp-border)]">
                  {STEP_DATA_MATRIX[locale].map((row) => (
                    <tr key={row.step}>
                      <td className="whitespace-nowrap px-3 py-2.5 font-medium text-[var(--vp-text)]">
                        {row.step}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--vp-text-secondary)]">{row.fields}</td>
                      <td className="px-3 py-2.5 text-[var(--vp-text-muted)]">{row.purpose}</td>
                      <td className="px-3 py-2.5 text-[var(--vp-accent-text)]">
                        {row.verification}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 2: Required documents, validity & rejection criteria */}
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--vp-text-faint)]">
              {isPt
                ? "2. Documentos exigidos, validade e motivos de recusa"
                : "2. Required documents, validity, and rejection triggers"}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {documentMatrix.map((doc) => (
                <div
                  key={doc.category}
                  className="flex flex-col gap-1.5 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-surface)] p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[var(--vp-text)]">
                      {doc.title[locale]}
                    </span>
                    <span className="shrink-0 rounded bg-[var(--vp-accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--vp-accent-text)]">
                      {doc.syntheticValidityDays >= 365
                        ? `${Math.round(doc.syntheticValidityDays / 365)}${isPt ? "a" : "y"}`
                        : `${doc.syntheticValidityDays}d`}
                    </span>
                  </div>
                  <p className="leading-relaxed text-[var(--vp-text-secondary)]">
                    {doc.purposeOneLine[locale]}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--vp-warn)]">
                    <strong>{isPt ? "Recusa comum:" : "Common rejection:"}</strong>{" "}
                    {doc.defaultRejectionReason[locale]}
                  </p>
                  <p className="text-[11px] leading-relaxed text-[var(--vp-text-muted)]">
                    <strong>{isPt ? "Como corrigir:" : "How to fix:"}</strong>{" "}
                    {doc.resubmissionInstruction[locale]}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--vp-border)] pt-3 text-xs text-[var(--vp-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[var(--vp-accent-text)]" />
              <span>
                {isPt
                  ? "Nenhum dado pessoal bruto é compartilhado no Passaporte Zero-PII (SD-JWT)."
                  : "Zero raw personal data is exposed in the Zero-PII Passport (SD-JWT)."}
              </span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg bg-[var(--vp-accent)] px-4 text-xs font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)]"
            >
              {isPt ? "Entendi" : "Got it"}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
