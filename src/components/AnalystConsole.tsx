"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Link2,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { VeroPassMark } from "./VeroPassLogo";
import type {
  DocumentCategory,
  InvestorCase,
  Locale,
  ResubmissionReasonCode,
} from "@/domain/onboarding/types";
import {
  CATEGORY_LABELS,
  RESUBMISSION_DEFAULT_MESSAGES,
  RESUBMISSION_REASON_LABELS,
  RISK_LABELS,
} from "@/domain/onboarding/labels";
import type { ComplianceOpinion } from "@/domain/compliance-agent/agent";
import type { SyntheticPublicRecord } from "@/domain/compliance-agent/public-sources";
import type { AuditLogEntry } from "@/domain/compliance-agent/audit-log";
import type ptDict from "@/messages/pt.json";

type Dict = typeof ptDict;

interface Props {
  locale: Locale;
  dict: Dict;
  activeCase: InvestorCase;
  opinion: ComplianceOpinion;
  auditLog: AuditLogEntry[];
  auditChainVerification: { valid: boolean; checkedEntries: number; brokenAtIndex?: number };
  onRecordDecision: (payload: {
    decision: "approved" | "action_required" | "rejected";
    analystName: string;
    justification: string;
    resubmissionRequest?: {
      category: DocumentCategory;
      reasonCode: ResubmissionReasonCode;
      message: string;
    };
  }) => Promise<void>;
  onRefreshAgent: () => Promise<void>;
  onNavigateTab: (tab: "onboarding" | "vault" | "analyst" | "passport") => void;
}

export function AnalystConsole({
  locale,
  dict,
  activeCase,
  opinion,
  auditLog,
  auditChainVerification,
  onRecordDecision,
  onRefreshAgent,
  onNavigateTab,
}: Props) {
  const DEFAULT_JUSTIFICATION = {
    pt: "Evidências do cofre e fontes públicas fictícias revisadas manualmente conforme protocolo PAUSE.",
    en: "Vault evidence and synthetic public sources manually reviewed under PAUSE governance.",
  };
  const [analystName, setAnalystName] = useState("Ana Paula Ribeiro (Compliance)");
  const [justification, setJustification] = useState(DEFAULT_JUSTIFICATION[locale]);
  const [justificationEdited, setJustificationEdited] = useState(false);

  useEffect(() => {
    if (!justificationEdited) {
      setJustification(DEFAULT_JUSTIFICATION[locale]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSource, setActiveSource] = useState<SyntheticPublicRecord | null>(null);
  const [loadingSourceId, setLoadingSourceId] = useState<string | null>(null);
  const [reqComposerOpen, setReqComposerOpen] = useState(false);
  const [reqCategory, setReqCategory] = useState<DocumentCategory>("proof_of_address");
  const [reqReason, setReqReason] = useState<ResubmissionReasonCode>("crop");
  const [reqCustomMessage, setReqCustomMessage] = useState("");

  useEffect(() => {
    setActiveSource(null);
    setReqComposerOpen(false);
  }, [activeCase.profileId]);

  async function handleInspectSource(sourceId: string) {
    setLoadingSourceId(sourceId);
    try {
      const res = await fetch(`/api/sources/${encodeURIComponent(sourceId)}`);
      if (res.ok) {
        setActiveSource((await res.json()) as SyntheticPublicRecord);
      }
    } finally {
      setLoadingSourceId(null);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefreshAgent();
    } finally {
      setRefreshing(false);
    }
  }

  const riskBadge =
    opinion.suggestedRisk === "high"
      ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
      : opinion.suggestedRisk === "medium"
        ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
        : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200";

  async function submitDecision(decision: "approved" | "action_required" | "rejected") {
    if (justification.trim().length < 5) return;
    setSubmitting(true);
    try {
      await onRecordDecision({
        decision,
        analystName: analystName.trim() || "Compliance Analyst",
        justification: justification.trim(),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function submitStructuredResubmission() {
    const finalMsg = (reqCustomMessage.trim() || RESUBMISSION_DEFAULT_MESSAGES[reqReason][locale]).trim();
    if (finalMsg.length < 5) return;
    setSubmitting(true);
    try {
      await onRecordDecision({
        decision: "action_required",
        analystName: analystName.trim() || "Compliance Analyst",
        justification: `${CATEGORY_LABELS[reqCategory][locale]} (${RESUBMISSION_REASON_LABELS[reqReason][locale]}): ${finalMsg}`,
        resubmissionRequest: {
          category: reqCategory,
          reasonCode: reqReason,
          message: finalMsg,
        },
      });
      setReqComposerOpen(false);
      setReqCustomMessage("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="animate-focus-in space-y-6">
      {/* Header + Risk Opinion Summary */}
      <section className="glass-card rounded-2xl p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 text-xs font-semibold text-cyan-300">
                <VeroPassMark size={16} variant="compact" decorative />
                <span>VeroPass Compliance Agent · PAUSE</span>
              </span>
              <span className={`rounded-full border px-3 py-0.5 font-mono text-xs font-bold uppercase ${riskBadge}`}>
                {locale === "pt" ? "Risco Sugerido:" : "Suggested Risk:"} {RISK_LABELS[opinion.suggestedRisk][locale]}
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-slate-300">
                {opinion.engineMode === "llm_assisted"
                  ? "Engine: LLM-Assisted"
                  : locale === "pt"
                    ? "Engine: Determinístico Verificado (Fallback Zero-SPOF)"
                    : "Engine: Deterministic Verified (Zero-SPOF Fallback)"}
              </span>
            </div>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">
              {dict.analystTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">{dict.analystSubtitle}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void handleRefresh()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>{locale === "pt" ? "Reexecutar Agente" : "Re-run Agent"}</span>
            </button>
            <div className="rounded-xl border border-white/10 bg-slate-950/70 px-3.5 py-2 text-right font-mono text-xs">
              <span className="block text-[10px] uppercase text-slate-400">
                {locale === "pt" ? "Confiança do Agente" : "Agent Confidence"}
              </span>
              <span className="text-base font-bold text-emerald-300">
                {Math.round(opinion.confidenceScore * 100)}%
              </span>
            </div>
          </div>
        </div>

        <p className="mt-4 rounded-xl border border-white/10 bg-slate-950/60 p-4 text-sm leading-relaxed text-slate-100">
          {opinion.summary[locale]}
        </p>

        {/* Step-by-step Multi-Agent Execution Trace */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {locale === "pt"
              ? "Orquestração Multiagente PAUSE (4 Subagentes Especialistas · Bases FICTÍCIAS)"
              : "PAUSE Multi-Agent Orchestration (4 Specialist Sub-Agents · Synthetic Sources)"}
          </h3>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {opinion.trace.map((step) => (
              <div
                key={step.step}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-cyan-300">
                    #{step.step} · {step.agentName}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                      step.outcome === "clear"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : step.outcome === "warning"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {step.outcome} · {step.durationMs}ms
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] text-slate-500">{step.tool}</p>
                <p className="mt-1 text-[11px] font-medium text-slate-400">
                  {step.sourceLabel}{" "}
                  <span className="rounded bg-white/10 px-1 py-0.5 font-mono text-[9px] text-slate-300">
                    {step.syntheticBadge}
                  </span>
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-200">
                  {step.detail[locale]}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Evidences + Explicit PAUSE Uncertainties */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-card rounded-2xl p-5 lg:col-span-7">
          <h3 className="font-display text-sm font-semibold text-white">
            {locale === "pt"
              ? "Evidências & Links Consultados (FICTÍCIO)"
              : "Evidence & Consulted Sources (FICTÍCIO)"}
          </h3>
          <div className="mt-3 space-y-3">
            {opinion.evidences.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{ev.sourceName}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                      ev.severity === "high"
                        ? "bg-rose-500/20 text-rose-300"
                        : ev.severity === "warning"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {ev.severity}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {ev.finding[locale]}
                </p>
                <button
                  type="button"
                  onClick={() => void handleInspectSource(ev.sourceId)}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>
                    {loadingSourceId === ev.sourceId
                      ? "..."
                      : locale === "pt"
                        ? `Inspecionar dossiê (${ev.sourceUrl})`
                        : `Inspect source dossier (${ev.sourceUrl})`}
                  </span>
                </button>
              </div>
            ))}
          </div>

          {activeSource && (
            <div
              data-testid="source-dossier-panel"
              className="mt-4 rounded-xl border border-cyan-400/40 bg-[#070d1a] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                    {activeSource.syntheticBadge} · {activeSource.publishedAt}
                  </span>
                  <h4 className="mt-1.5 text-xs font-bold text-white">
                    {activeSource.sourceName[locale]}
                  </h4>
                  <p className="text-[11px] text-slate-400">{activeSource.publisher[locale]}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSource(null)}
                  className="rounded-lg border border-white/10 px-2 py-1 text-[10px] text-slate-400 hover:text-white"
                >
                  {locale === "pt" ? "Fechar" : "Close"}
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-slate-950 p-3 font-mono text-[11px] text-emerald-200">
                {activeSource.rawExcerpt[locale]}
              </pre>
              <p className="mt-2.5 text-[11px] leading-relaxed text-amber-200/90">
                {activeSource.disambiguationNote[locale]}
              </p>
            </div>
          )}
        </section>

        {/* Explicit PAUSE Uncertainties */}
        <section className="rounded-2xl border border-amber-500/35 bg-amber-500/[0.06] p-5 lg:col-span-5">
          <div className="flex items-center gap-2 text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <h3 className="font-display text-sm font-semibold text-amber-100">
              {dict.uncertaintiesTitle}
            </h3>
          </div>
          <ul className="mt-3 space-y-2.5">
            {opinion.uncertainties.map((item, idx) => (
              <li
                key={idx}
                className="rounded-xl border border-amber-400/20 bg-slate-950/50 p-3 text-xs leading-relaxed text-amber-100/90"
              >
                {item[locale]}
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-amber-400/20 pt-3 text-[11px] leading-relaxed text-amber-200/80">
            {opinion.pauseDisclaimer[locale]}
          </p>
        </section>
      </div>

      {/* Mandatory Human Final Decision Panel */}
      <section className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-emerald-400" />
            <h3 className="font-display text-base font-semibold text-white">
              {dict.decisionTitle}
            </h3>
          </div>
          {opinion.humanDecision && (
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
              {locale === "pt" ? "Última decisão:" : "Latest decision:"}{" "}
              {opinion.humanDecision.decision.toUpperCase()} · {opinion.humanDecision.analystName}
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="vp-analyst" className="block text-xs font-medium text-slate-300">
              {locale === "pt" ? "Analista responsável" : "Responsible analyst"}
            </label>
            <input
              id="vp-analyst"
              type="text"
              value={analystName}
              onChange={(e) => setAnalystName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="vp-just" className="block text-xs font-medium text-slate-300">
              {locale === "pt"
                ? "Justificativa auditável (gravada na trilha SHA-256)"
                : "Auditable rationale (recorded to SHA-256 chain)"}
            </label>
            <input
              id="vp-just"
              type="text"
              value={justification}
              onChange={(e) => {
                setJustificationEdited(true);
                setJustification(e.target.value);
              }}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void submitDecision("approved")}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{dict.approveBtn}</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => setReqComposerOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
          >
            <AlertTriangle className="h-4 w-4" />
            <span>{dict.requestFixBtn}</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void submitDecision("rejected")}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
          >
            <XCircle className="h-4 w-4" />
            <span>{dict.rejectBtn}</span>
          </button>

          {activeCase.status === "approved" && (
            <button
              type="button"
              onClick={() => onNavigateTab("passport")}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {locale === "pt" ? "Abrir Passaporte Zero-PII →" : "Open Zero-PII Passport →"}
              </span>
            </button>
          )}
        </div>

        {/* Structured Resubmission Request Composer */}
        {reqComposerOpen && (
          <div
            data-testid="resubmission-composer"
            className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-400/35 bg-amber-500/[0.06] p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="vp-req-doc" className="text-xs font-medium text-slate-300">
                  {locale === "pt" ? "Documento" : "Document"}
                </label>
                <select
                  id="vp-req-doc"
                  value={reqCategory}
                  onChange={(e) => setReqCategory(e.target.value as DocumentCategory)}
                  className="h-9 rounded-lg border border-white/15 bg-slate-950/85 px-3 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  {(Object.keys(CATEGORY_LABELS) as DocumentCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat][locale]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="vp-req-reason" className="text-xs font-medium text-slate-300">
                  {locale === "pt" ? "Motivo" : "Reason"}
                </label>
                <select
                  id="vp-req-reason"
                  value={reqReason}
                  onChange={(e) => {
                    setReqReason(e.target.value as ResubmissionReasonCode);
                    setReqCustomMessage("");
                  }}
                  className="h-9 rounded-lg border border-white/15 bg-slate-950/85 px-3 text-xs text-white focus:border-emerald-400 focus:outline-none"
                >
                  {(Object.keys(RESUBMISSION_REASON_LABELS) as ResubmissionReasonCode[]).map(
                    (code) => (
                      <option key={code} value={code}>
                        {RESUBMISSION_REASON_LABELS[code][locale]}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="vp-req-msg" className="text-xs font-medium text-slate-300">
                {locale === "pt" ? "Mensagem para o investidor" : "Message to the investor"}
              </label>
              <textarea
                id="vp-req-msg"
                rows={2}
                value={reqCustomMessage || RESUBMISSION_DEFAULT_MESSAGES[reqReason][locale]}
                onChange={(e) => setReqCustomMessage(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-slate-950/85 px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
              <span className="text-[11px] text-slate-400">
                {locale === "pt"
                  ? "O investidor verá este texto na tela de Acompanhamento e na etapa Documentos."
                  : "The investor will see this message in Application Status and on the Documents step."}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitStructuredResubmission()}
                className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
              >
                {locale === "pt" ? "Enviar solicitação" : "Send request"}
              </button>
              <button
                type="button"
                onClick={() => setReqComposerOpen(false)}
                className="rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-300 hover:text-white"
              >
                {locale === "pt" ? "Cancelar" : "Cancel"}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Immutable SHA-256 Hash-Chained Audit Log */}
      <section className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-sm font-semibold text-white">{dict.auditTitle}</h3>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
              auditChainVerification.valid
                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                : "border-rose-500/40 bg-rose-500/15 text-rose-300"
            }`}
          >
            {auditChainVerification.valid
              ? locale === "pt"
                ? `CADEIA VÁLIDA · ${auditChainVerification.checkedEntries} registros`
                : `CHAIN VALID · ${auditChainVerification.checkedEntries} entries`
              : locale === "pt"
                ? "CADEIA ADULTERADA"
                : "CHAIN TAMPERED"}
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {auditLog.map((entry) => (
            <div
              key={entry.hash}
              className="rounded-xl border border-white/10 bg-slate-950/65 p-3 font-mono text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-cyan-300">
                  #{entry.index} · {entry.action}
                </span>
                <span className="text-[10px] text-slate-400">
                  {entry.actorRole.toUpperCase()} · {entry.actorName}
                </span>
              </div>
              <p className="mt-1 font-sans text-xs text-slate-200">{entry.summary[locale]}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-slate-500">
                <span>prev: {entry.previousHash.slice(0, 14)}…</span>
                <span className="text-emerald-400/90">sha256: {entry.hash.slice(0, 22)}…</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
