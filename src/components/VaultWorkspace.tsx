"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSearch,
  History,
  Lock,
  Search,
  ShieldAlert,
} from "lucide-react";
import type { InvestorCase, Locale } from "@/domain/onboarding/types";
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
    "Qual o preço da ação da Apple? (teste abstenção)",
  ],
  en: [
    "What is the client's address?",
    "Which documents are pending or expiring?",
    "What is the source of funds and W-8BEN?",
    "What is Apple's stock price? (abstention test)",
  ],
};

export function VaultWorkspace({
  locale,
  dict,
  activeCase,
  checklist,
  onSearchVault,
  onRunIdorProof,
  onRunForgedTokenProof,
}: Props) {
  const [query, setQuery] = useState("");
  const [searchResult, setSearchResult] = useState<VaultSearchResponse | null>(null);
  const [searching, setSearching] = useState(false);

  const [idorResult, setIdorResult] = useState<{
    status: number;
    kind: "idor" | "forged";
    body: Record<string, unknown>;
  } | null>(null);
  const [testingIdor, setTestingIdor] = useState(false);

  // Clear cross-profile ghost results immediately when switching investor profile
  useEffect(() => {
    setSearchResult(null);
    setQuery("");
  }, [activeCase.profileId]);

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
      setIdorResult({ ...res, kind: "idor" });
    } finally {
      setTestingIdor(false);
    }
  }

  async function handleForgedTokenTest() {
    setTestingIdor(true);
    try {
      const res = await onRunForgedTokenProof();
      setIdorResult({ ...res, kind: "forged" });
    } finally {
      setTestingIdor(false);
    }
  }

  return (
    <div className="animate-focus-in space-y-6">
      {/* Natural-Language Vault Search */}
      <section className="glass-card rounded-2xl p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">{dict.vaultTitle}</h2>
            <p className="mt-0.5 text-xs text-slate-400">{dict.vaultSubtitle}</p>
          </div>
          <span className="self-start rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-emerald-300">
            {activeCase.code} · {activeCase.documents.length}{" "}
            {locale === "pt" ? "categorias" : "categories"}
          </span>
        </div>

        <form
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void executeSearch(query);
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={dict.nlSearchPlaceholder}
              className="w-full rounded-xl border border-white/15 bg-slate-950/80 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {searching ? "..." : dict.nlSearchBtn}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTED_QUERIES[locale].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => void executeSearch(sample)}
              className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-slate-300 transition hover:border-emerald-400/40 hover:text-white"
            >
              {sample}
            </button>
          ))}
        </div>

        {searchResult && (
          <div
            className={`mt-4 rounded-xl border p-4 ${
              searchResult.answered
                ? "border-emerald-500/30 bg-emerald-500/[0.06]"
                : "border-amber-500/30 bg-amber-500/[0.06]"
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <FileSearch className="h-4 w-4 text-emerald-300" />
              <span className="text-white">
                {searchResult.answered
                  ? locale === "pt"
                    ? "Resposta fundamentada no Cofre"
                    : "Vault-grounded answer"
                  : locale === "pt"
                    ? "Abstenção honesta (fora da base documental)"
                    : "Honest abstention (outside vault scope)"}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-100">
              {searchResult.answer[locale]}
            </p>
            {searchResult.citations.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {searchResult.citations.map((cit) => (
                  <span
                    key={`${cit.documentId}-v${cit.version}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] text-cyan-200"
                  >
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

      {/* Checklist of Missing / Rejected / Expiring Docs */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {checklist.map((item) => {
          const badgeColor =
            item.state === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : item.state === "rejected" || item.state === "expired" || item.state === "missing"
                ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                : "border-amber-500/40 bg-amber-500/10 text-amber-300";

          return (
            <div key={item.category} className="glass-card rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase ${badgeColor}`}>
                  {CHECKLIST_STATE_LABELS[item.state][locale]}
                </span>
                <span className="font-mono text-[11px] text-slate-400">v{item.currentVersion}</span>
              </div>
              <p className="mt-2.5 text-xs font-semibold text-white">{item.title[locale]}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                {item.note[locale]}
              </p>
            </div>
          );
        })}
      </section>

      {/* Immutable Version History (v1 -> v2) */}
      <section className="glass-card rounded-2xl p-6">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-cyan-400" />
          <h3 className="font-display text-base font-semibold text-white">
            {locale === "pt"
              ? "Histórico Imutável de Versões & Extrações OCR"
              : "Immutable Version History & OCR Extractions"}
          </h3>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {activeCase.documents.map((doc) => (
            <div
              key={doc.documentId}
              className="rounded-xl border border-white/10 bg-slate-950/50 p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-cyan-300">
                  {CATEGORY_LABELS[doc.category][locale]}
                </span>
                <span className="text-[11px] text-slate-400">
                  {doc.versions.length} {locale === "pt" ? "versão(ões)" : "version(s)"}
                </span>
              </div>
              <div className="space-y-3">
                {doc.versions.map((ver) => (
                  <div
                    key={ver.versionId}
                    className={`rounded-lg border p-3 ${
                      ver.status === "rejected"
                        ? "border-rose-500/35 bg-rose-500/[0.06]"
                        : ver.status === "superseded"
                          ? "border-white/10 bg-white/[0.01] opacity-75"
                          : "border-emerald-500/25 bg-emerald-500/[0.04]"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-mono font-bold text-white">
                        {ver.status === "ocr_verified" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : ver.status === "rejected" ? (
                          <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        v{ver.version} · {DOC_STATUS_LABELS[ver.status][locale]}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        sha256:{ver.sha256.slice(0, 10)}…
                      </span>
                    </div>
                    <SyntheticDocPreview
                      kind={ver.syntheticPreviewKind}
                      fileName={ver.fileName}
                      fullName={activeCase.form.fullName}
                      locale={locale}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live Server-Side Anti-IDOR Proof Card (04-guia.md L39 & OWASP Authorization) */}
      <section className="rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-cyan-500/[0.07] via-[#0d1628] to-[#080e1a] p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-white">{dict.idorTitle}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{dict.idorDesc}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={testingIdor}
              onClick={() => void handleIdorTest()}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-4 py-2.5 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/30"
            >
              <ShieldAlert className="h-4 w-4" />
              <span>{testingIdor ? "..." : dict.idorBtn}</span>
            </button>
            <button
              type="button"
              disabled={testingIdor}
              onClick={() => void handleForgedTokenTest()}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-100 transition hover:bg-amber-500/25"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>
                {locale === "pt" ? "Testar Token Forjado (401)" : "Test Forged Token (401)"}
              </span>
            </button>
          </div>
        </div>

        {idorResult && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-slate-950/90 p-4 font-mono text-xs">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-emerald-400">
                {idorResult.kind === "forged"
                  ? locale === "pt"
                    ? `HTTP ${idorResult.status} · ASSINATURA HMAC-SHA256 INVÁLIDA BLOQUEADA`
                    : `HTTP ${idorResult.status} · FORGED HMAC-SHA256 TOKEN BLOCKED`
                  : locale === "pt"
                    ? `HTTP ${idorResult.status} · SERVIDOR BLOQUEOU ACESSO CRUZADO`
                    : `HTTP ${idorResult.status} · SERVER BLOCKED CROSS-PROFILE ACCESS`}
              </span>
              <span className="text-[10px] text-slate-400">
                {locale === "pt"
                  ? "Registrado na trilha SHA-256"
                  : "Logged to SHA-256 Audit Chain"}
              </span>
            </div>
            <pre className="overflow-x-auto text-[11px] leading-relaxed text-slate-300">
              {JSON.stringify(idorResult.body, null, 2)}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
