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
    <section className="glass-card rounded-2xl p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-200">
            <Globe2 className="h-3.5 w-3.5" />
            <span>
              {locale === "pt"
                ? "Digital Wealth Operating Layer · Dias em vez de meses"
                : "Digital Wealth Operating Layer · Days instead of months"}
            </span>
          </span>
          <h3 className="mt-2 font-display text-lg font-semibold text-white">
            {locale === "pt"
              ? "Passaporte Reutilizável Multi-Contraparte (Zero-PII)"
              : "Reusable Multi-Counterparty Passport (Zero-PII)"}
          </h3>
          <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-slate-400">
            {locale === "pt"
              ? "Em estruturas internacionais de patrimônio, o investidor costuma reenviar documentos para custodiante, gestora e MFO. Com o VeroPass, 1 único onboarding de < 5 min gera 3 provas Ed25519 isoladas — cada instituição recebe apenas os atributos mínimos e ZERO dado pessoal."
              : "In cross-border wealth structures, investors normally re-upload documents across custodian, asset manager, and MFO. With VeroPass, 1 single < 5 min onboarding produces 3 isolated Ed25519 proofs — each counterparty receives only minimum claims and ZERO personal data."}
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleShare()}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/25 disabled:opacity-50"
        >
          <Share2 className="h-4 w-4" />
          <span>
            {loading
              ? "..."
              : locale === "pt"
                ? "Compartilhar Passaporte com 3 Contrapartes"
                : "Share Passport Across 3 Counterparties"}
          </span>
        </button>
      </div>

      {bundle && (
        <div data-testid="multi-counterparty-results" className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 font-mono text-xs text-emerald-200">
            <span className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span>
                {locale === "pt"
                  ? `3/3 CONTRAPARTES VERIFICADAS (Ed25519) · ZERO REENVIO DE DOCUMENTOS`
                  : `3/3 COUNTERPARTIES VERIFIED (Ed25519) · ZERO DOCUMENT RE-UPLOADS`}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-slate-950/75 px-2 py-0.5 text-[10px]">
              <EyeOff className="h-3 w-3 text-cyan-300" />
              <span>zeroPiiAcrossAll: {String(bundle.zeroPiiAcrossAll)}</span>
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {bundle.results.map(({ counterparty, verification, presentationPreview }) => (
              <div
                key={counterparty.id}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-slate-950/75 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                      <Building2 className="h-3.5 w-3.5" />
                      <span>{counterparty.jurisdiction[locale]}</span>
                    </span>
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                      {verification.valid ? "ED25519 · ZERO-PII" : "INVALID"}
                    </span>
                  </div>

                  <h4 className="mt-2 text-sm font-bold text-white">
                    {counterparty.name[locale]}
                  </h4>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    {counterparty.roleDescription[locale]}
                  </p>

                  <div className="mt-3 rounded-lg border border-white/10 bg-[#070b14] p-2.5 font-mono text-[10px]">
                    <p className="mb-1 uppercase text-slate-500">
                      {locale === "pt" ? "Claims revelados:" : "Disclosed claims:"}
                    </p>
                    <pre className="overflow-x-auto text-emerald-300">
                      {JSON.stringify(verification.disclosedClaims, null, 2)}
                    </pre>
                  </div>
                </div>

                <div className="mt-3 border-t border-white/10 pt-2.5 font-mono text-[10px] text-slate-400">
                  <p className="text-cyan-300">
                    {locale === "pt"
                      ? `Ocultos: ${verification.hiddenClaimsCount} claims (CPF/Nome/Endereço blindados)`
                      : `Hidden: ${verification.hiddenClaimsCount} claims (Tax ID/Name/Address shielded)`}
                  </p>
                  <p className="mt-1 truncate text-slate-500">{presentationPreview}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
