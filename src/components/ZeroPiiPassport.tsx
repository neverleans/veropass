"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Code2,
  ExternalLink,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { VeroPassMark, VeroPassWordmark } from "./VeroPassLogo";
import { MultiCounterpartySimulator } from "./MultiCounterpartySimulator";
import type { OnChainRegistryStatus } from "@/infrastructure/onchain-anchor";
import type { MultiCounterpartyBundle } from "@/domain/credentials/counterparties";
import type { InvestorCase, Locale } from "@/domain/onboarding/types";
import type {
  IssuedSdJwtCredential,
  SdJwtVerificationResult,
  SelectableClaimKey,
} from "@/domain/credentials/sd-jwt";
import type ptDict from "@/messages/pt.json";

type Dict = typeof ptDict;

interface Props {
  locale: Locale;
  dict: Dict;
  activeCase: InvestorCase;
  credential: IssuedSdJwtCredential | null;
  onVerifySelective: (selectedClaims: SelectableClaimKey[]) => Promise<{
    presentation: string;
    verification: SdJwtVerificationResult;
    onChainCommitmentHash: string;
    syntheticWalletAddress: string;
  }>;
  onShareMultiCounterparty: () => Promise<MultiCounterpartyBundle>;
  onNavigateTab: (tab: "onboarding" | "vault" | "analyst" | "passport") => void;
}

const CLAIM_OPTIONS: Array<{
  key: SelectableClaimKey;
  label: Record<Locale, string>;
}> = [
  { key: "kyc_approved", label: { pt: "KYC Aprovado por Analista Humano", en: "Human-Approved KYC" } },
  { key: "over_18", label: { pt: "Maior de 18 Anos", en: "Age Over 18 Verified" } },
  { key: "sanctions_clear", label: { pt: "Sem Restrições em Sanções", en: "Sanctions Clear" } },
  {
    key: "tax_residency_declared",
    label: { pt: "Residência Fiscal Declarada (W-8BEN)", en: "Tax Residency Declared (W-8BEN)" },
  },
  {
    key: "source_of_funds_verified",
    label: { pt: "Origem dos Recursos Conferida", en: "Source of Funds Verified" },
  },
];

export function ZeroPiiPassport({
  locale,
  dict,
  activeCase,
  credential,
  onVerifySelective,
  onShareMultiCounterparty,
  onNavigateTab,
}: Props) {
  const [selected, setSelected] = useState<SelectableClaimKey[]>([
    "kyc_approved",
    "over_18",
    "sanctions_clear",
  ]);
  const [verifying, setVerifying] = useState(false);
  const [showContract, setShowContract] = useState(false);
  const [onChainStatus, setOnChainStatus] = useState<OnChainRegistryStatus | null>(null);
  const [proofResult, setProofResult] = useState<{
    presentation: string;
    verification: SdJwtVerificationResult;
    onChainCommitmentHash: string;
    syntheticWalletAddress: string;
  } | null>(null);

  useEffect(() => {
    setProofResult(null);
  }, [activeCase.profileId, credential?.credentialId]);

  useEffect(() => {
    fetch("/api/credentials/onchain")
      .then((r) => (r.ok ? (r.json() as Promise<OnChainRegistryStatus>) : null))
      .then((data) => {
        if (data) setOnChainStatus(data);
      })
      .catch(() => {});
  }, []);

  function toggleClaim(key: SelectableClaimKey) {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  async function handleVerify() {
    setVerifying(true);
    try {
      const res = await onVerifySelective(selected);
      setProofResult(res);
    } finally {
      setVerifying(false);
    }
  }

  if (!credential) {
    return (
      <div className="animate-focus-in glass-card-brand rounded-2xl p-8 text-center">
        <div className="flex justify-center">
          <VeroPassMark size={54} container decorative className="opacity-85" />
        </div>
        <h2 className="mt-4 font-display text-xl font-semibold text-white">
          {dict.passportTitle}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-300">
          {locale === "pt"
            ? `A credencial SD-JWT Zero-PII de ${activeCase.code} só é emitida após aprovação humana obrigatória no Painel do Analista (princípio PAUSE).`
            : `The Zero-PII SD-JWT credential for ${activeCase.code} is issued ONLY after mandatory human approval in the Analyst Console (PAUSE principle).`}
        </p>
        <button
          type="button"
          onClick={() => onNavigateTab("analyst")}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:brightness-110"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>
            {locale === "pt"
              ? "Ir ao Painel do Analista para Aprovar"
              : "Go to Analyst Console to Approve"}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="animate-focus-in space-y-6">
      <section className="glass-card rounded-2xl p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
              <KeyRound className="h-3.5 w-3.5" />
              <span>vc+sd-jwt · Ed25519 (EdDSA) · Zero-PII</span>
            </span>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">
              {dict.passportTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">{dict.passportSubtitle}</p>
          </div>

          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] px-4 py-2.5 font-mono text-[11px]">
            <p className="text-slate-400">EligibilityRegistry.sol (Zero-PII Commitment)</p>
            <p className="mt-0.5 font-semibold text-emerald-300">
              {credential.onChainCommitmentHash.slice(0, 26)}…
            </p>
          </div>
        </div>

        {/* Official VeroPass Zero-PII Digital Investor Pass Card */}
        <div
          data-testid="veropass-digital-passport-card"
          className="vp-passport-surface mt-5 rounded-2xl p-5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/75 to-cyan-400/65"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-8 -right-6 text-teal-300/[0.07]"
          >
            <VeroPassMark size={168} variant="monochrome" decorative />
          </div>

          <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <VeroPassMark size={38} container decorative />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <VeroPassWordmark size="sm" />
                  <span className="rounded-md border border-teal-400/35 bg-teal-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-200">
                    {locale === "pt" ? "Passaporte Digital" : "Digital Pass"}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                  {locale === "pt"
                    ? "Credencial Verificável · Divulgação Seletiva Zero-PII"
                    : "Verifiable Credential · Zero-PII Selective Disclosure"}
                </p>
              </div>
            </div>

            <span className="inline-flex self-start items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-200 sm:self-center">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <span>{locale === "pt" ? "ELEGÍVEL · ZERO-PII" : "ELIGIBLE · ZERO-PII"}</span>
            </span>
          </div>

          <div className="relative z-10 mt-4 grid gap-2.5 border-t border-white/10 pt-3.5 font-mono text-[11px] sm:grid-cols-3">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                {locale === "pt" ? "Titular Sintético" : "Synthetic Holder"}
              </span>
              <span className="mt-0.5 block truncate font-semibold text-white">
                {activeCase.code} · {locale === "pt" ? "PII Oculto (_sd)" : "PII Hidden (_sd)"}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                {locale === "pt" ? "Assinatura Criptográfica" : "Cryptographic Signature"}
              </span>
              <span className="mt-0.5 block truncate font-semibold text-cyan-200">
                Ed25519 (EdDSA) · vc+sd-jwt
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                {locale === "pt" ? "Compromisso On-Chain" : "On-Chain Commitment"}
              </span>
              <span className="mt-0.5 block truncate font-semibold text-emerald-300">
                {credential.onChainCommitmentHash.slice(0, 20)}…
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Selective Disclosure Controls */}
          <div className="space-y-4 lg:col-span-6">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                {locale === "pt"
                  ? "1. Escolha o que revelar ao fundo internacional"
                  : "1. Choose attributes to disclose to the global fund"}
              </h3>
              <div className="mt-2.5 space-y-2">
                {CLAIM_OPTIONS.map((opt) => (
                  <label
                    key={opt.key}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-xs text-slate-200 hover:border-emerald-400/35"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={selected.includes(opt.key)}
                        onChange={() => toggleClaim(opt.key)}
                        className="h-4 w-4 accent-emerald-500"
                      />
                      <span>{opt.label[locale]}</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{opt.key}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Always-Hidden PII Box */}
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.05] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
                <EyeOff className="h-4 w-4" />
                <span>
                  {locale === "pt"
                    ? "Dados Pessoais Blindados (NUNCA enviados na prova nem on-chain)"
                    : "Shielded Personal Data (NEVER exposed in proof or on-chain)"}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2 font-mono text-[11px]">
                {(locale === "pt"
                  ? ["CPF", "Nome Completo", "Endereço Residencial"]
                  : ["Tax ID (CPF)", "Full Name", "Residential Address"]
                ).map((pii) => (
                  <span
                    key={pii}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-950/75 px-2.5 py-1 text-slate-300"
                  >
                    <Lock className="h-3 w-3 text-cyan-400" />
                    <span>
                      {pii}: {locale === "pt" ? "OCULTO (apenas digest _sd)" : "HIDDEN (_sd digest only)"}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={verifying || selected.length === 0}
              onClick={() => void handleVerify()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-3 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-45"
            >
              <Sparkles className="h-4 w-4" />
              <span>{verifying ? "..." : dict.verifyBtn}</span>
            </button>
          </div>

          {/* Cryptographic Verifier Output */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/80 p-5 lg:col-span-6">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {locale === "pt"
                ? "2. Verificador Independente (Chave Pública Ed25519)"
                : "2. Independent Verifier (Ed25519 Public Key)"}
            </h3>

            {!proofResult ? (
              <div className="mt-6 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                {locale === "pt"
                  ? "Clique em “Gerar & Verificar Prova SD-JWT” para assinar, divulgar seletivamente e validar criptograficamente sem vazar PII."
                  : "Click “Generate & Verify SD-JWT Proof” to selectively disclose and cryptographically verify claims with zero PII."}
              </div>
            ) : (
              <div className="mt-4 space-y-4 font-mono text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5">
                  <span className="flex items-center gap-1.5 font-bold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {proofResult.verification.valid
                        ? "ED25519 SIGNATURE & _SD DIGESTS VALID"
                        : "INVALID PROOF"}
                    </span>
                  </span>
                  <span className="rounded bg-slate-950/80 px-2 py-0.5 text-[10px] text-emerald-200">
                    piiExposed: {String(proofResult.verification.piiExposed)} · hidden:{" "}
                    {proofResult.verification.hiddenClaimsCount}
                  </span>
                </div>

                <div>
                  <p className="mb-1 text-[10px] uppercase text-slate-400">
                    Disclosed Claims (Verified Payload)
                  </p>
                  <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#070b14] p-3 text-[11px] text-emerald-200">
                    {JSON.stringify(proofResult.verification.disclosedClaims, null, 2)}
                  </pre>
                </div>

                <div>
                  <p className="mb-1 text-[10px] uppercase text-slate-400">
                    Compact SD-JWT Presentation (JWT~Disclosures~)
                  </p>
                  <div className="max-h-24 overflow-y-auto break-all rounded-xl border border-white/10 bg-[#070b14] p-3 text-[10px] text-cyan-200/80">
                    {proofResult.presentation}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[11px] text-slate-300">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-white">
                      {locale === "pt" ? "Registro On-Chain Zero-PII" : "Zero-PII On-Chain Record"} (
                      <code className="text-cyan-300">contracts/EligibilityRegistry.sol</code> · MIT)
                    </p>
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-300">
                      {onChainStatus?.mode === "live_testnet"
                        ? "Base Sepolia LIVE"
                        : "Base Sepolia · Chain 84532"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-slate-400">
                    wallet: {proofResult.syntheticWalletAddress}
                  </p>
                  <p className="truncate text-emerald-300">
                    eligible: true · commitment: {proofResult.onChainCommitmentHash}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowContract((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      <span>
                        {showContract
                          ? locale === "pt"
                            ? "Ocultar Solidity"
                            : "Hide Solidity"
                          : locale === "pt"
                            ? "Inspecionar contrato Solidity (MIT)"
                            : "Inspect Solidity contract (MIT)"}
                      </span>
                    </button>
                    {onChainStatus?.explorerUrl && (
                      <a
                        href={onChainStatus.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Basescan</span>
                      </a>
                    )}
                  </div>
                  {showContract && onChainStatus?.soliditySource && (
                    <pre className="mt-2 max-h-48 overflow-auto rounded-lg border border-white/10 bg-[#050911] p-2.5 text-[10px] leading-relaxed text-slate-300">
                      {onChainStatus.soliditySource}
                    </pre>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <MultiCounterpartySimulator
        locale={locale}
        profileId={activeCase.profileId}
        credentialId={credential.credentialId}
        onShareMultiCounterparty={onShareMultiCounterparty}
      />
    </div>
  );
}
