"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Lock,
  Search,
  ShieldAlert,
} from "lucide-react";
import type { DocumentCategory, InvestorCase, Locale } from "@/domain/onboarding/types";
import {
  CATEGORY_LABELS,
  CHECKLIST_STATE_LABELS,
  DOC_STATUS_LABELS,
} from "@/domain/onboarding/labels";
import type { VaultChecklistItem, VaultSearchResponse } from "@/domain/vault/vault-service";
import { SyntheticDocPreview } from "./SyntheticDocPreview";
import type ptDict from "@/messages/pt.json";

type Dict = typeof ptDict;

interface Props {
  locale: Locale;
  dict: Dict;
  activeCase: InvestorCase;
  checklist: VaultChecklistItem[];
  onSearchVault: (query: string) => Promise<VaultSearchResponse>;
  onRunIdorProof: () => Promise<{ status: number; body: Record<string, unknown> }>;
  onRunForgedTokenProof: () => Promise<{ status: number; body: Record<string, unknown> }>;
}

const SUGGESTED_QUERIES: Record<Locale, string[]> = {
  pt: [
    "Qual o endereço do cliente?",
    "Quais documentos estão pendentes ou vencendo?",
    "Qual a origem dos recursos e W-8BEN?",
    "Qual o preço da ação da Apple? (fora do escopo)",
  ],
  en: [
    "What is the client's address?",
    "Which documents are pending or expiring?",
    "What is the source of funds and W-8BEN?",
    "What is Apple's stock price? (out of scope)",
  ],
};

function formatIsoShortDate(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString(locale === "pt" ? "pt-BR" : "en-US");
}

export function VaultWorkspace({
  locale,
  dict,
  activeCase,
  checklist,
  onSearchVault,
  onRunIdorProof,
  onRunForgedTokenProof,
}: Props) {
  const isPt = locale === "pt";
  const [query, setQuery] = useState("");
  const [searchResult, setSearchResult] = useState<VaultSearchResponse | null>(null);
  const [searching, setSearching] = useState(false);

  const [openCategories, setOpenCategories] = useState<Partial<Record<DocumentCategory, boolean>>>(
    {},
  );

  const [idorResult, setIdorResult] = useState<{
    status: number;
    body: Record<string, unknown>;
  } | null>(null);
  const [forgedResult, setForgedResult] = useState<{
    status: number;
    body: Record<string, unknown>;
  } | null>(null);
  const [testingIdor, setTestingIdor] = useState(false);
  const [testingForged, setTestingForged] = useState(false);

  // Clear cross-profile ghost results and auto-open multi-version, rejected, or divergent documents
  useEffect(() => {
    setSearchResult(null);
    setQuery("");
    const defaults: Partial<Record<DocumentCategory, boolean>> = {};
    for (const doc of activeCase.documents) {
      const latest = doc.versions[doc.versions.length - 1];
      const hasMismatch =
        latest?.status === "ocr_verified" && latest.extractedFields.some((f) => !f.matchesForm);
      if (doc.versions.length > 1 || latest?.status === "rejected" || hasMismatch) {
        defaults[doc.category] = true;
      }
    }
    setOpenCategories(defaults);
  }, [activeCase.profileId]);

  useEffect(() => {
    const defaults: Partial<Record<DocumentCategory, boolean>> = {};
    for (const doc of activeCase.documents) {
      const latest = doc.versions[doc.versions.length - 1];
      const hasMismatch =
        latest?.status === "ocr_verified" && latest.extractedFields.some((f) => !f.matchesForm);
      if (doc.versions.length > 1 || latest?.status === "rejected" || hasMismatch) {
        defaults[doc.category] = true;
      }
    }
    setOpenCategories((prev) => ({ ...defaults, ...prev }));
  }, [activeCase.documents]);

  async function executeSearch(q: string) {
    if (q.trim().length < 2) return;
    setQuery(q);
    setSearching(true);
    try {
      const res = await onSearchVault(q);
      setSearchResult(res);
    } finally {
      setSearching(false);
    }
  }

  async function handleIdorTest() {
    setTestingIdor(true);
    try {
      const res = await onRunIdorProof();
      setIdorResult(res);
    } finally {
      setTestingIdor(false);
    }
  }

  async function handleForgedTokenTest() {
    setTestingForged(true);
    try {
      const res = await onRunForgedTokenProof();
      setForgedResult(res);
    } finally {
      setTestingForged(false);
    }
  }

  const isCaseApproved = activeCase.status === "approved";
  const attentionCount = checklist.filter(
    (item) => item.state !== "ok" && !(isCaseApproved && item.state === "expiring_soon"),
  ).length;
  const vaultSummary = attentionCount
    ? isPt
      ? `${attentionCount} de ${checklist.length} exigem atenção`
      : `${attentionCount} of ${checklist.length} need attention`
    : isPt
      ? "Tudo em dia"
      : "All up to date";

  return (
    <div className="flex flex-col gap-5">
      {/* Natural-Language Vault Search */}
      <section className="vp-card flex flex-col gap-4 p-5 sm:p-6">
        <form
          className="flex flex-col gap-2.5 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void executeSearch(query);
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--vp-text-faint)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={dict.nlSearchPlaceholder}
              aria-label={dict.nlSearchPlaceholder}
              className="h-10 w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] pl-9 pr-3 text-sm text-[var(--vp-text)] placeholder:text-[var(--vp-text-faint)] focus:border-[var(--vp-accent)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="h-10 shrink-0 rounded-lg bg-[var(--vp-accent)] px-4 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)] disabled:opacity-50"
          >
            {searching ? "…" : dict.nlSearchBtn}
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUERIES[locale].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => void executeSearch(sample)}
              className="h-7 rounded-full border border-[var(--vp-border)] bg-transparent px-3 text-xs text-[var(--vp-text-muted)] transition hover:border-[var(--vp-border-strong)] hover:text-[var(--vp-text)]"
            >
              {sample}
            </button>
          ))}
        </div>

        {searchResult && (
          <div className="flex flex-col gap-2.5 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-4">
            <span
              className="inline-flex h-[22px] self-start items-center rounded-md px-2 text-xs font-medium"
              style={{
                color: searchResult.answered ? "var(--vp-accent-text)" : "var(--vp-warn)",
                backgroundColor: searchResult.answered
                  ? "var(--vp-accent-soft)"
                  : "var(--vp-warn-soft)",
              }}
            >
              {searchResult.answered
                ? isPt
                  ? "Resposta fundamentada no Cofre"
                  : "Vault-grounded answer"
                : isPt
                  ? "Fora do escopo do cofre (abstenção honesta)"
                  : "Outside vault scope (honest abstention)"}
            </span>
            <p className="text-sm leading-relaxed text-[var(--vp-text)]">
              {searchResult.answer[locale]}
            </p>
            {searchResult.citations.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {searchResult.citations.map((cit) => (
                  <span
                    key={`${cit.documentId}-v${cit.version}`}
                    className="inline-flex h-[26px] items-center gap-1.5 rounded-md bg-[rgba(var(--vp-ink-rgb),0.05)] px-2 font-mono text-xs text-[var(--vp-text-secondary)]"
                  >
                    <FileText className="h-3 w-3 text-[var(--vp-text-faint)]" />
                    <span>
                      {cit.fileName} (v{cit.version})
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Collapsible Versioned Documents Table */}
      <section className="vp-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--vp-border)] px-5 py-4">
          <h2 className="text-sm font-semibold text-[var(--vp-text)]">
            {isPt ? "Documentos" : "Documents"}
          </h2>
          <span className="text-xs text-[var(--vp-text-muted)]">{vaultSummary}</span>
        </div>

        <div className="flex flex-col divide-y divide-[var(--vp-border)]">
          {activeCase.documents.map((doc) => {
            const check = checklist.find((c) => c.category === doc.category);
            const latest = doc.versions[doc.versions.length - 1];
            const isOpen = Boolean(openCategories[doc.category]);
            const hasMismatch =
              latest?.status === "ocr_verified" &&
              latest.extractedFields.some((f) => !f.matchesForm);
            const mismatchCleared = hasMismatch && isCaseApproved;

            const dotColor =
              latest?.status === "rejected" || check?.state === "expired" || check?.state === "missing"
                ? "var(--vp-danger)"
                : mismatchCleared
                  ? "var(--vp-accent)"
                  : hasMismatch || check?.state === "expiring_soon"
                    ? "var(--vp-warn)"
                    : "var(--vp-accent)";

            const stateLabel = mismatchCleared
              ? isPt
                ? "Divergência aceita"
                : "Mismatch cleared"
              : hasMismatch
                ? isPt
                  ? "Divergente"
                  : "Mismatch"
                : check
                  ? CHECKLIST_STATE_LABELS[check.state][locale]
                  : latest
                    ? DOC_STATUS_LABELS[latest.status][locale]
                    : DOC_STATUS_LABELS.missing[locale];

            const rowNote = mismatchCleared
              ? isPt
                ? "Divergência de endereço revisada e aprovada manualmente pelo analista."
                : "Address mismatch manually reviewed and approved by the analyst."
              : hasMismatch
                ? isPt
                  ? `Endereço extraído diverge da ficha cadastral · ${check?.note[locale] ?? ""}`
                  : `Extracted address differs from form · ${check?.note[locale] ?? ""}`
                : check?.note[locale];

            return (
              <div key={doc.documentId}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenCategories((prev) => ({
                      ...prev,
                      [doc.category]: !prev[doc.category],
                    }))
                  }
                  className="flex w-full flex-wrap items-center gap-3.5 px-5 py-3.5 text-left transition hover:bg-[rgba(var(--vp-ink-rgb),0.025)]"
                >
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 text-[var(--vp-text-faint)] transition-transform ${
                      isOpen ? "rotate-90" : ""
                    }`}
                  />
                  <span className="flex min-w-[200px] flex-1 flex-col gap-0.5">
                    <span className="text-sm font-medium text-[var(--vp-text)]">
                      {CATEGORY_LABELS[doc.category][locale]}
                    </span>
                    <span className="text-xs text-[var(--vp-text-muted)]">
                      {rowNote}
                    </span>
                  </span>

                  <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-[var(--vp-border)] bg-[rgba(var(--vp-ink-rgb),0.03)] px-2.5 text-xs font-medium text-[var(--vp-text-secondary)]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span>{stateLabel}</span>
                  </span>

                  <span className="min-w-[76px] text-right font-mono text-xs text-[var(--vp-text-muted)]">
                    {doc.versions.length}{" "}
                    {doc.versions.length > 1
                      ? isPt
                        ? "versões"
                        : "versions"
                      : isPt
                        ? "versão"
                        : "version"}
                  </span>

                  {latest?.expiresAt && (
                    <span className="hidden min-w-[100px] text-right font-mono text-xs text-[var(--vp-text-faint)] sm:inline">
                      {isPt ? "até " : "until "}
                      {formatIsoShortDate(latest.expiresAt, locale)}
                    </span>
                  )}
                </button>

                {isOpen && doc.versions.length > 0 && (
                  <div className="grid gap-3.5 px-5 pb-5 pt-1 sm:grid-cols-2 sm:pl-12">
                    {[...doc.versions].reverse().map((ver) => (
                      <div
                        key={ver.versionId}
                        className={`flex flex-col gap-2.5 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-3.5 ${
                          ver.status === "superseded" ? "opacity-80" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-1.5 font-mono font-semibold text-[var(--vp-text)]">
                            {ver.status === "ocr_verified" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--vp-accent)]" />
                            ) : ver.status === "rejected" ? (
                              <AlertCircle className="h-3.5 w-3.5 text-[var(--vp-danger)]" />
                            ) : (
                              <Clock className="h-3.5 w-3.5 text-[var(--vp-text-faint)]" />
                            )}
                            <span>
                              v{ver.version} · {DOC_STATUS_LABELS[ver.status][locale]}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-[var(--vp-text-faint)]">
                            sha256:{ver.sha256.slice(0, 10)}…
                          </span>
                        </div>

                        <SyntheticDocPreview
                          kind={ver.syntheticPreviewKind}
                          fileName={ver.fileName}
                          fullName={activeCase.form.fullName}
                          locale={locale}
                          versionId={ver.versionId}
                        />

                        {ver.extractedFields.length > 0 && (
                          <div className="flex flex-col gap-1 pt-0.5">
                            {ver.extractedFields.map((field) => (
                              <div
                                key={field.key}
                                className="flex items-center justify-between gap-3 text-xs"
                              >
                                <span className="text-[var(--vp-text-faint)]">
                                  {field.label[locale]}
                                </span>
                                <span
                                  className="break-words text-right font-medium"
                                  style={{
                                    color:
                                      field.matchesForm || isCaseApproved
                                        ? "var(--vp-text-secondary)"
                                        : "var(--vp-warn)",
                                  }}
                                >
                                  {field.valueLocalized?.[locale] ?? field.value}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Server-Side Security Proof Card (Anti-IDOR 403 + Forged HMAC Token 401) */}
      <section className="vp-card flex flex-col gap-3.5 p-5">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--vp-border)] bg-[var(--vp-bg)] text-[var(--vp-text-muted)]">
            <Lock className="h-4 w-4" />
          </span>

          <div className="min-w-[260px] flex-1">
            <h3 className="text-sm font-semibold text-[var(--vp-text)]">{dict.idorTitle}</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--vp-text-muted)]">
              {dict.idorDesc}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={testingIdor}
              onClick={() => void handleIdorTest()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-[rgba(var(--vp-ink-rgb),0.03)] px-3.5 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.06)] disabled:opacity-50"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--vp-accent-text)]" />
              <span>{testingIdor ? "…" : dict.idorBtn}</span>
            </button>
            <button
              type="button"
              disabled={testingForged}
              onClick={() => void handleForgedTokenTest()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-transparent px-3.5 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.05)] disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5 text-[var(--vp-warn)]" />
              <span>
                {testingForged
                  ? "…"
                  : isPt
                    ? "Testar Token Forjado (401)"
                    : "Test Forged Token (401)"}
              </span>
            </button>
          </div>
        </div>

        {(idorResult || forgedResult) && (
          <div className={`grid gap-3 ${idorResult && forgedResult ? "lg:grid-cols-2" : ""}`}>
            {idorResult && (
              <div
                data-testid="vault-idor-proof-result"
                className="flex flex-col gap-2 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-4 font-mono text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--vp-accent-text)]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {isPt
                        ? `HTTP ${idorResult.status} · SERVIDOR BLOQUEOU ACESSO CRUZADO`
                        : `HTTP ${idorResult.status} · SERVER BLOCKED CROSS-PROFILE ACCESS`}
                    </span>
                  </span>
                  <span className="text-[11px] text-[var(--vp-text-faint)]">
                    {isPt ? "Registrado na trilha SHA-256" : "Logged to SHA-256 Audit Chain"}
                  </span>
                </div>
                <pre className="m-0 whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--vp-text-muted)]">
                  {JSON.stringify(idorResult.body, null, 2)}
                </pre>
              </div>
            )}

            {forgedResult && (
              <div
                data-testid="vault-forged-proof-result"
                className="flex flex-col gap-2 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-4 font-mono text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--vp-accent-text)]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {isPt
                        ? `HTTP ${forgedResult.status} · ASSINATURA HMAC-SHA256 INVÁLIDA BLOQUEADA`
                        : `HTTP ${forgedResult.status} · FORGED HMAC-SHA256 TOKEN BLOCKED`}
                    </span>
                  </span>
                  <span className="text-[11px] text-[var(--vp-text-faint)]">
                    {isPt ? "Registrado na trilha SHA-256" : "Logged to SHA-256 Audit Chain"}
                  </span>
                </div>
                <pre className="m-0 whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--vp-text-muted)]">
                  {JSON.stringify(forgedResult.body, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
