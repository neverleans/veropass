"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Code2,
  ExternalLink,
  EyeOff,
  Fingerprint,
  ShieldOff,
} from "lucide-react";
import { VeroPassMark, VeroPassWordmark } from "./VeroPassLogo";
import { MultiCounterpartySimulator } from "./MultiCounterpartySimulator";
import type { OnChainRegistryStatus } from "@/infrastructure/onchain-anchor";
import type { MultiCounterpartyBundle } from "@/domain/credentials/counterparties";
import type { AuditLogEntry } from "@/domain/compliance-agent/audit-log";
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
  auditLog?: AuditLogEntry[];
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
  { key: "kyc_approved", label: { pt: "KYC aprovado por analista humano", en: "Human-approved KYC" } },
  { key: "over_18", label: { pt: "Maior de 18 anos", en: "Over 18 years old" } },
  { key: "sanctions_clear", label: { pt: "Sem restrições em sanções", en: "Sanctions clear" } },
  {
    key: "tax_residency_declared",
    label: { pt: "Residência fiscal declarada (W-8BEN)", en: "Tax residency declared (W-8BEN)" },
  },
  {
    key: "source_of_funds_verified",
    label: { pt: "Origem dos recursos conferida", en: "Source of funds verified" },
  },
];

export function ZeroPiiPassport({
  locale,
  dict,
  activeCase,
  credential,
  auditLog = [],
  onVerifySelective,
  onShareMultiCounterparty,
  onNavigateTab,
}: Props) {
  const isPt = locale === "pt";
  const [selected, setSelected] = useState<SelectableClaimKey[]>([
    "kyc_approved",
    "over_18",
    "sanctions_clear",
  ]);
  const [verifying, setVerifying] = useState(false);
  const [showTech, setShowTech] = useState(false);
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
    setShowContract(false);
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
    setProofResult(null);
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
    const revocationEntry = [...auditLog]
      .reverse()
      .find((entry) => entry.action === "SD_JWT_CREDENTIAL_REVOKED");
    const isRejected = activeCase.status === "rejected";
    const isRevokedOrRejected = Boolean(revocationEntry) || isRejected;

    return (
      <section
        data-testid={isRevokedOrRejected ? "passport-revoked-state" : "passport-pending-state"}
        className="vp-card flex flex-col items-center gap-3 px-6 py-14 text-center"
      >
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
            isRevokedOrRejected
              ? "bg-[var(--vp-danger-soft)] text-[var(--vp-danger)]"
              : "bg-[rgba(var(--vp-ink-rgb),0.04)] text-[var(--vp-text-muted)]"
          }`}
        >
          {isRevokedOrRejected ? (
            <ShieldOff className="h-5 w-5" />
          ) : (
            <Fingerprint className="h-5 w-5" />
          )}
        </span>
        <h2 className="text-base font-semibold text-[var(--vp-text)]">
          {revocationEntry
            ? isPt
              ? "Passaporte revogado pelo analista"
              : "Passport revoked by analyst"
            : isRejected
              ? isPt
                ? "Cadastro recusado · passaporte indisponível"
                : "Application rejected · passport unavailable"
              : isPt
                ? "Passaporte ainda não emitido"
                : "Passport not issued yet"}
        </h2>
        <p className="max-w-md text-[13px] leading-relaxed text-[var(--vp-text-muted)]">
          {revocationEntry
            ? isPt
              ? `${revocationEntry.summary.pt} Verificações subsequentes são bloqueadas (HTTP 409) e refletidas em EligibilityRegistry.revokeEligibility().`
              : `${revocationEntry.summary.en} Subsequent verifications are blocked (HTTP 409) and mirrored by EligibilityRegistry.revokeEligibility().`
            : isRejected
              ? isPt
                ? `O cadastro de ${activeCase.code} foi recusado na revisão humana (PAUSE). Nenhuma credencial SD-JWT ativa está emitida.`
                : `${activeCase.code}'s application was rejected during human compliance review (PAUSE). No active SD-JWT credential is issued.`
              : isPt
                ? `A credencial SD-JWT Zero-PII de ${activeCase.code} só é emitida depois da aprovação de um analista humano (princípio PAUSE).`
                : `The Zero-PII SD-JWT credential for ${activeCase.code} is issued only after approval by a human analyst (PAUSE principle).`}
        </p>
        <button
          type="button"
          onClick={() => onNavigateTab("analyst")}
          className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--vp-accent)] px-4 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)]"
        >
          <span>{isPt ? "Ir para análise do caso" : "Go to case review"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Official Signature VeroPass Zero-PII Digital Passport Card */}
      <section
        data-testid="veropass-digital-passport-card"
        className="vp-passport-surface rounded-2xl p-5 sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-cyan-400/60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-8 -right-6 text-teal-300/[0.07]"
        >
          <VeroPassMark size={160} variant="monochrome" decorative />
        </div>

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <VeroPassMark size={38} container decorative />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <VeroPassWordmark size="sm" />
                <span className="rounded-md border border-teal-400/35 bg-teal-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-teal-200">
                  {dict.passportTitle}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                {isPt
                  ? "Credencial Verificável · Divulgação Seletiva Zero-PII"
                  : "Verifiable Credential · Zero-PII Selective Disclosure"}
              </p>
            </div>
          </div>

          <span className="inline-flex self-start items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-200 sm:self-center">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <span>{isPt ? "ELEGÍVEL · ZERO-PII" : "ELIGIBLE · ZERO-PII"}</span>
          </span>
        </div>

        <div className="relative z-10 mt-4 grid gap-3 border-t border-white/10 pt-3.5 font-mono text-[11px] sm:grid-cols-3">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-slate-400">
              {isPt ? "Titular Sintético" : "Synthetic Holder"}
            </span>
            <span className="mt-0.5 block truncate font-semibold text-white">
              {activeCase.code} · {isPt ? "PII Oculto (_sd)" : "PII Hidden (_sd)"}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-slate-400">
              {isPt ? "Assinatura Criptográfica" : "Cryptographic Signature"}
            </span>
            <span className="mt-0.5 block truncate font-semibold text-cyan-200">
              Ed25519 (EdDSA) · vc+sd-jwt
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-slate-400">
              {isPt ? "Compromisso On-Chain" : "On-Chain Commitment"}
            </span>
            <span className="mt-0.5 block truncate font-semibold text-emerald-300">
              {credential.onChainCommitmentHash.slice(0, 22)}…
            </span>
          </div>
        </div>
      </section>

      {/* Clean 2-Column Selective Disclosure & Independent Verifier */}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        {/* Left: Choose attributes to share */}
        <section className="vp-card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[15px] font-semibold text-[var(--vp-text)]">
              {isPt ? "O que compartilhar com o fundo" : "What to share with the fund"}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--vp-text-muted)]">
              {isPt
                ? "Você prova elegibilidade sem expor CPF, nome ou endereço."
                : "Prove eligibility without exposing tax ID, name, or address."}
            </p>
          </div>

          <div className="flex flex-col divide-y divide-[var(--vp-border)] border-t border-[var(--vp-border)]">
            {CLAIM_OPTIONS.map((opt) => (
              <label
                key={opt.key}
                className="flex cursor-pointer items-center gap-3 py-3 text-[13px] text-[var(--vp-text)]"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(opt.key)}
                  onChange={() => toggleClaim(opt.key)}
                  className="h-4 w-4 shrink-0 accent-[var(--vp-accent)]"
                />
                <span className="flex-1">{opt.label[locale]}</span>
                <span className="font-mono text-[11px] text-[var(--vp-text-disabled)]">
                  {opt.key}
                </span>
              </label>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--vp-text-faint)]">
              {isPt ? "Sempre ocultos" : "Always hidden"}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(isPt
                ? ["CPF", "Nome completo", "Endereço"]
                : ["Tax ID (CPF)", "Full name", "Address"]
              ).map((pii) => (
                <span
                  key={pii}
                  className="inline-flex h-[26px] items-center gap-1.5 rounded-md bg-[rgba(var(--vp-ink-rgb),0.05)] px-2.5 text-xs text-[var(--vp-text-secondary)]"
                >
                  <EyeOff className="h-3 w-3 text-[var(--vp-text-faint)]" />
                  <span>{pii}</span>
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={verifying || selected.length === 0}
            onClick={() => void handleVerify()}
            className="h-10 w-full rounded-lg bg-[var(--vp-accent)] px-4 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {verifying ? "…" : dict.verifyBtn}
          </button>
        </section>

        {/* Right: Independent Ed25519 Verifier */}
        <section className="vp-card flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-[15px] font-semibold text-[var(--vp-text)]">
              {isPt ? "Verificação independente" : "Independent verification"}
            </h2>
            <p className="text-xs text-[var(--vp-text-muted)]">
              {isPt
                ? "Assinatura Ed25519 conferida com a chave pública do emissor."
                : "Ed25519 signature checked against the issuer public key."}
            </p>
          </div>

          {!proofResult ? (
            <div className="rounded-xl border border-dashed border-[var(--vp-border-strong)] px-4 py-10 text-center text-[13px] leading-relaxed text-[var(--vp-text-faint)]">
              {isPt
                ? "Escolha os atributos e gere a prova para ver o resultado aqui."
                : "Pick the attributes and generate the proof to inspect verification here."}
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-[var(--vp-accent-soft)] px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-mono font-semibold text-[var(--vp-accent-text)]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>
                    {proofResult.verification.valid
                      ? "ED25519 SIGNATURE & _SD DIGESTS VALID"
                      : "INVALID PROOF"}
                  </span>
                </span>
                <span className="font-mono text-[11px] text-[var(--vp-text-muted)]">
                  piiExposed: {String(proofResult.verification.piiExposed)} ·{" "}
                  {isPt ? "ocultos:" : "hidden:"} {proofResult.verification.hiddenClaimsCount}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-[var(--vp-text-faint)]">
                  {isPt ? "Atributos revelados" : "Disclosed attributes"}
                </span>
                <pre className="m-0 overflow-x-auto rounded-lg border border-[var(--vp-border)] bg-[var(--vp-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--vp-accent-text)]">
                  {JSON.stringify(proofResult.verification.disclosedClaims, null, 2)}
                </pre>
              </div>

              {/* Technical details & Solidity Inspector */}
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => setShowTech((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-[13px] text-[var(--vp-text-muted)] transition hover:text-[var(--vp-text)]"
                >
                  <ChevronRight
                    className={`h-3.5 w-3.5 transition-transform ${showTech ? "rotate-90" : ""}`}
                  />
                  <span>
                    {isPt
                      ? "Detalhes técnicos (SD-JWT e registro on-chain)"
                      : "Technical details (SD-JWT & on-chain record)"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowContract((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[var(--vp-accent-text)] hover:underline"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>
                    {showContract
                      ? isPt
                        ? "Ocultar Solidity"
                        : "Hide Solidity"
                      : isPt
                        ? "Inspecionar contrato Solidity (MIT)"
                        : "Inspect Solidity contract (MIT)"}
                  </span>
                </button>

                {onChainStatus?.explorerUrl && (
                  <a
                    href={onChainStatus.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[var(--vp-accent-text)] hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Basescan</span>
                  </a>
                )}
              </div>

              {showTech && (
                <div className="flex flex-col gap-2.5 font-mono text-xs text-[var(--vp-text-muted)]">
                  <div className="max-h-24 overflow-y-auto break-all rounded-lg border border-[var(--vp-border)] bg-[var(--vp-bg)] p-2.5 text-[11px] text-[var(--vp-text-secondary)]">
                    {proofResult.presentation}
                  </div>
                  <div className="flex flex-col gap-1 text-[11px]">
                    <span>
                      {isPt ? "Rede" : "Network"} ·{" "}
                      {onChainStatus?.mode === "live_testnet"
                        ? "Base Sepolia LIVE"
                        : "Base Sepolia (84532)"}{" "}
                      · EligibilityRegistry.sol (MIT)
                    </span>
                    <span className="truncate">
                      {isPt ? "Carteira" : "Wallet"} · {proofResult.syntheticWalletAddress}
                    </span>
                    <span className="truncate">
                      {isPt ? "Compromisso" : "Commitment"} · {proofResult.onChainCommitmentHash}
                    </span>
                  </div>
                </div>
              )}

              {showContract && onChainStatus?.soliditySource && (
                <pre className="m-0 max-h-52 overflow-auto rounded-lg border border-[var(--vp-border)] bg-[var(--vp-bg)] p-3 font-mono text-[11px] leading-relaxed text-[var(--vp-text-secondary)]">
                  {onChainStatus.soliditySource}
                </pre>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Reusable Digital Wealth 3-Counterparty Simulator (PR #5) */}
      <MultiCounterpartySimulator
        locale={locale}
        profileId={activeCase.profileId}
        credentialId={credential.credentialId}
        onShareMultiCounterparty={onShareMultiCounterparty}
      />
    </div>
  );
}
