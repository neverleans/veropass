"use client";

import { useEffect, useState } from "react";
import { Building2, CheckCircle2, EyeOff, Globe2, Share2 } from "lucide-react";
import type { Locale } from "@/domain/onboarding/types";
import type { MultiCounterpartyBundle } from "@/domain/credentials/counterparties";

interface Props {
  locale: Locale;
  profileId: string;
  credentialId: string;
  onShareMultiCounterparty: () => Promise<MultiCounterpartyBundle>;
}

export function MultiCounterpartySimulator({
  locale,
  profileId,
  credentialId,
  onShareMultiCounterparty,
}: Props) {
  const isPt = locale === "pt";
  const [loading, setLoading] = useState(false);
  const [bundle, setBundle] = useState<MultiCounterpartyBundle | null>(null);

  useEffect(() => {
    setBundle(null);
  }, [profileId, credentialId]);

  async function handleShare() {
    setLoading(true);
    try {
      const data = await onShareMultiCounterparty();
      setBundle(data);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="vp-card flex flex-col gap-5 p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <span className="inline-flex self-start items-center gap-1.5 rounded-md bg-[var(--vp-info-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--vp-info)]">
            <Globe2 className="h-3.5 w-3.5" />
            <span>
              {isPt
                ? "Camada Digital Wealth · Dias em vez de meses"
                : "Digital Wealth Operating Layer · Days instead of months"}
            </span>
          </span>
          <h3 className="mt-1 text-[15px] font-semibold text-[var(--vp-text)]">
            {isPt
              ? "Passaporte Reutilizável Multi-Contraparte (Zero-PII)"
              : "Reusable Multi-Counterparty Passport (Zero-PII)"}
          </h3>
          <p className="max-w-2xl text-xs leading-relaxed text-[var(--vp-text-muted)]">
            {isPt
              ? "Em estruturas internacionais de patrimônio, o investidor costuma reenviar documentos para custodiante, gestora e MFO. Com o VeroPass, 1 único onboarding gera 3 provas Ed25519 isoladas — cada instituição recebe apenas os atributos mínimos e ZERO dado pessoal."
              : "In cross-border wealth structures, investors normally re-upload documents across custodian, asset manager, and MFO. With VeroPass, 1 single onboarding produces 3 isolated Ed25519 proofs — each counterparty receives only minimum claims and ZERO personal data."}
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleShare()}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-[var(--vp-border-strong)] bg-[rgba(var(--vp-ink-rgb),0.03)] px-4 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.07)] disabled:opacity-50"
        >
          <Share2 className="h-4 w-4 text-[var(--vp-accent-text)]" />
          <span>
            {loading
              ? "…"
              : isPt
                ? "Compartilhar Passaporte com 3 Contrapartes"
                : "Share Passport Across 3 Counterparties"}
          </span>
        </button>
      </div>

      {bundle && (
        <div data-testid="multi-counterparty-results" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-[var(--vp-accent-soft)] px-4 py-2.5 font-mono text-xs text-[var(--vp-accent-text)]">
            <span className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {isPt
                  ? "3/3 CONTRAPARTES VERIFICADAS (Ed25519) · ZERO REENVIO DE DOCUMENTOS"
                  : "3/3 COUNTERPARTIES VERIFIED (Ed25519) · ZERO DOCUMENT RE-UPLOADS"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-[var(--vp-bg)] px-2 py-0.5 text-[11px] text-[var(--vp-text-secondary)]">
              <EyeOff className="h-3 w-3 text-[var(--vp-info)]" />
              <span>zeroPiiAcrossAll: {String(bundle.zeroPiiAcrossAll)}</span>
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {bundle.results.map(({ counterparty, verification, presentationPreview }) => (
              <div
                key={counterparty.id}
                className="flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--vp-info)]">
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{counterparty.jurisdiction[locale]}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap rounded bg-[var(--vp-accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--vp-accent-text)]">
                      {verification.valid ? "ED25519 · ZERO-PII" : "INVALID"}
                    </span>
                  </div>

                  <h4 className="mt-2 text-sm font-semibold text-[var(--vp-text)]">
                    {counterparty.name[locale]}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--vp-text-muted)]">
                    {counterparty.roleDescription[locale]}
                  </p>

                  <div className="mt-3 rounded-lg border border-[var(--vp-border)] bg-[var(--vp-surface)] p-2.5 font-mono text-[11px]">
                    <p className="mb-1 text-[10px] uppercase text-[var(--vp-text-faint)]">
                      {isPt ? "Claims revelados:" : "Disclosed claims:"}
                    </p>
                    <pre className="m-0 overflow-x-auto text-[var(--vp-accent-text)]">
                      {JSON.stringify(verification.disclosedClaims, null, 2)}
                    </pre>
                  </div>
                </div>

                <div className="mt-3 border-t border-[var(--vp-border)] pt-2.5 font-mono text-[11px] text-[var(--vp-text-muted)]">
                  <p className="text-[var(--vp-text-secondary)]">
                    {isPt
                      ? `Ocultos: ${verification.hiddenClaimsCount} claims (CPF/Nome/Endereço blindados)`
                      : `Hidden: ${verification.hiddenClaimsCount} claims (Tax ID/Name/Address shielded)`}
                  </p>
                  <p className="mt-1 truncate text-[10px] text-[var(--vp-text-faint)]">
                    {presentationPreview}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
