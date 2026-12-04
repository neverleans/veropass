"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Link2,
  Printer,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { VeroPassMark } from "./VeroPassLogo";
import { SyntheticDocPreview } from "./SyntheticDocPreview";
import type {
  DocumentCategory,
  InvestorCase,
  Locale,
  ResubmissionReasonCode,
} from "@/domain/onboarding/types";
import {
  ACTOR_ROLE_LABELS,
  CATEGORY_LABELS,
  RESUBMISSION_DEFAULT_MESSAGES,
  RESUBMISSION_REASON_LABELS,
  RISK_LABELS,
  SUBAGENT_LABELS,
} from "@/domain/onboarding/labels";
import { ModalPortal } from "./shell/ModalPortal";
import type { ComplianceOpinion } from "@/domain/compliance-agent/agent";
import type { SyntheticPublicRecord } from "@/domain/compliance-agent/public-sources";
import type { AuditLogEntry } from "@/domain/compliance-agent/audit-log";
import type ptDict from "@/messages/pt.json";

type Dict = typeof ptDict;
type AnalystTabKey = "evidences" | "trace" | "audit";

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
  const isPt = locale === "pt";
  const DEFAULT_JUSTIFICATION = {
    pt: "Evidências do cofre e fontes públicas fictícias revisadas manualmente conforme protocolo PAUSE.",
    en: "Vault evidence and synthetic public sources manually reviewed under PAUSE governance.",
  };

  const [activeTab, setActiveTab] = useState<AnalystTabKey>("evidences");
  const [analystName, setAnalystName] = useState("Ana Paula Ribeiro (Compliance)");
  const [justification, setJustification] = useState(DEFAULT_JUSTIFICATION[locale]);
  const [justificationEdited, setJustificationEdited] = useState(false);
  const [justificationError, setJustificationError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSource, setActiveSource] = useState<SyntheticPublicRecord | null>(null);
  const [loadingSourceId, setLoadingSourceId] = useState<string | null>(null);
  const [reqComposerOpen, setReqComposerOpen] = useState(false);
  const [reqCategory, setReqCategory] = useState<DocumentCategory>("proof_of_address");
  const [reqReason, setReqReason] = useState<ResubmissionReasonCode>("crop");
  const [reqCustomMessage, setReqCustomMessage] = useState("");
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);
  const [separationOpen, setSeparationOpen] = useState(true);

  useEffect(() => {
    if (!justificationEdited) {
      setJustification(DEFAULT_JUSTIFICATION[locale]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);

  useEffect(() => {
    setActiveSource(null);
    setReqComposerOpen(false);
    setConfirmRejectOpen(false);
    setJustificationError(false);
  }, [activeCase.profileId]);

  useEffect(() => {
    if (!confirmRejectOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        e.preventDefault();
        setConfirmRejectOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmRejectOpen, submitting]);

  async function handleInspectSource(sourceId: string) {
    if (activeSource?.id === sourceId) {
      setActiveSource(null);
      return;
    }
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

  async function submitDecision(decision: "approved" | "action_required" | "rejected") {
    if (justification.trim().length < 5) {
      setJustificationError(true);
      return;
    }
    setJustificationError(false);
    setSubmitting(true);
    try {
      await onRecordDecision({
        decision,
        analystName: analystName.trim() || "Compliance Analyst",
        justification: justification.trim(),
      });
      setConfirmRejectOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitStructuredResubmission() {
    const finalMsg = (
      reqCustomMessage.trim() || RESUBMISSION_DEFAULT_MESSAGES[reqReason][locale]
    ).trim();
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

  function handleExportDossierJson() {
    const dossier = {
      exportedAt: new Date().toISOString(),
      syntheticNotice: "100% FICTÍCIO / SYNTHETIC DEMO DATA — HackLab Glina 2026 (Desafio 04)",
      case: {
        profileId: activeCase.profileId,
        code: activeCase.code,
        status: activeCase.status,
        currentStep: activeCase.currentStep,
        form: activeCase.form,
        metrics: activeCase.metrics,
        divergenceExplanation: activeCase.divergenceExplanation ?? null,
        resubmissionRequests: activeCase.resubmissionRequests ?? [],
      },
      verificationSeparation: activeCase.verificationSeparation,
      documents: activeCase.documents.map((doc) => ({
        documentId: doc.documentId,
        category: doc.category,
        currentVersion: doc.currentVersion,
        versions: doc.versions.map((v) => ({
          versionId: v.versionId,
          version: v.version,
          fileName: v.fileName,
          status: v.status,
          qualityScore: v.qualityScore,
          uploadedAt: v.uploadedAt,
          expiresAt: v.expiresAt,
          sha256: v.sha256,
          extractedFields: v.extractedFields,
        })),
      })),
      complianceOpinion: opinion,
      auditChainVerification,
      auditLog,
    };

    const blob = new Blob([JSON.stringify(dossier, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `veropass-dossier-${activeCase.code.toLowerCase()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handlePrintDossier() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  const riskTone =
    opinion.suggestedRisk === "high"
      ? { color: "var(--vp-danger)", bg: "var(--vp-danger-soft)" }
      : opinion.suggestedRisk === "medium"
        ? { color: "var(--vp-warn)", bg: "var(--vp-warn-soft)" }
        : { color: "var(--vp-accent-text)", bg: "var(--vp-accent-soft)" };

  const engineLabel =
    opinion.engineMode === "llm_assisted"
      ? isPt
        ? "LLM + Determinístico"
        : "LLM + Deterministic"
      : isPt
        ? "Determinístico verificado"
        : "Deterministic verified";

  const tabKeys: AnalystTabKey[] = ["evidences", "trace", "audit"];
  const tabMeta: Array<{ key: AnalystTabKey; label: string; count: number }> = [
    { key: "evidences", label: isPt ? "Evidências" : "Evidence", count: opinion.evidences.length },
    {
      key: "trace",
      label: isPt ? "Execução do agente" : "Agent run",
      count: opinion.trace.length,
    },
    { key: "audit", label: isPt ? "Auditoria" : "Audit", count: auditLog.length },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = tabKeys.indexOf(activeTab);
    let next = idx;
    if (e.key === "ArrowRight") next = (idx + 1) % tabKeys.length;
    else if (e.key === "ArrowLeft") next = (idx - 1 + tabKeys.length) % tabKeys.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabKeys.length - 1;
    else return;
    e.preventDefault();
    const key = tabKeys[next];
    setActiveTab(key);
    document.getElementById(`vp-analyst-tab-${key}`)?.focus();
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* Left Main Column: Opinion Summary + PAUSE Uncertainties + Tabbed Details */}
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        {/* Opinion Summary Card */}
        <section className="vp-card flex flex-col gap-5 p-6">
          {/* Top Metrics Strip + Refresh Button */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-[var(--vp-text-faint)]">
                  {isPt ? "Classificação IA" : "AI Risk Tier"}
                </span>
                <span
                  className="inline-flex h-6 items-center rounded-md px-2 text-xs font-semibold"
                  style={{ color: riskTone.color, backgroundColor: riskTone.bg }}
                >
                  {isPt ? "Risco Sugerido:" : "Suggested Risk:"}{" "}
                  {RISK_LABELS[opinion.suggestedRisk][locale]}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-[var(--vp-text-faint)]">
                  {isPt ? "Confiança" : "Confidence"}
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-[var(--vp-text)]">
                  {Math.round(opinion.confidenceScore * 100)}%
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-[var(--vp-text-faint)]">
                  {isPt ? "Motor" : "Engine"}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--vp-text-secondary)]">
                  <VeroPassMark size={15} variant="compact" decorative />
                  <span>{engineLabel}</span>
                </span>
              </div>
            </div>

            <div className="vp-no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="export-dossier-json"
                onClick={handleExportDossierJson}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface-raised)] px-3 text-xs font-medium text-[var(--vp-text)] transition hover:border-[var(--vp-accent)]"
              >
                <Download className="h-3.5 w-3.5 text-[var(--vp-accent-text)]" />
                <span>{isPt ? "Exportar Dossiê (JSON)" : "Export Dossier (JSON)"}</span>
              </button>
              <button
                type="button"
                data-testid="print-dossier-btn"
                onClick={handlePrintDossier}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-transparent px-3 text-xs font-medium text-[var(--vp-text-secondary)] transition hover:border-[var(--vp-accent)] hover:text-[var(--vp-text)]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{isPt ? "Imprimir PDF" : "Print PDF"}</span>
              </button>
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleRefresh()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-[rgba(var(--vp-ink-rgb),0.04)] px-3 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.08)] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                <span>
                  {refreshing
                    ? isPt
                      ? "Reexecutando…"
                      : "Re-running…"
                    : isPt
                      ? "Reexecutar Agente"
                      : "Re-run Agent"}
                </span>
              </button>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[var(--vp-text-secondary)]">
            {opinion.summary[locale]}
          </p>

          {/* Compact 4-Subagent Status Strip (click jumps to Execução do agente tab) */}
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--vp-border)] pt-3.5">
            {opinion.trace.map((step) => {
              const dotColor =
                step.outcome === "clear"
                  ? "var(--vp-accent)"
                  : step.outcome === "warning"
                    ? "var(--vp-warn)"
                    : "var(--vp-danger)";
              const friendlyName = SUBAGENT_LABELS[step.agentName]?.[locale];
              return (
                <button
                  key={step.agentName}
                  type="button"
                  onClick={() => setActiveTab("trace")}
                  className="inline-flex min-h-[26px] items-center gap-1.5 rounded-md border border-[var(--vp-border)] bg-[var(--vp-bg)] px-2 py-0.5 text-[11px] text-[var(--vp-text-secondary)] transition hover:border-[var(--vp-border-strong)] hover:text-[var(--vp-text)]"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                  {friendlyName && <span className="font-medium">{friendlyName}</span>}
                  <span className="font-mono text-[10px] text-[var(--vp-text-faint)]">
                    {step.agentName}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Explicit PAUSE Uncertainties */}
          <div className="rounded-xl border border-amber-500/25 bg-[var(--vp-warn-soft)] p-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--vp-text)]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--vp-warn)]" />
              <span>{dict.uncertaintiesTitle}</span>
            </div>
            <ul className="m-0 mt-2.5 flex list-disc flex-col gap-1.5 pl-5 text-xs leading-relaxed text-[var(--vp-warn-text)]">
              {opinion.uncertainties.map((item, idx) => (
                <li key={idx}>{item[locale]}</li>
              ))}
            </ul>
            <p className="mt-3 border-t border-amber-500/20 pt-2.5 text-[11.5px] leading-relaxed text-[var(--vp-text-muted)]">
              {opinion.pauseDisclaimer[locale]}
            </p>
          </div>
        </section>

        {/* D-4 Rubric: Explicit Automated vs. Human Review Separation visible to the Analyst */}
        <section
          data-testid="analyst-verification-separation"
          className="vp-card overflow-hidden"
        >
          <button
            type="button"
            aria-expanded={separationOpen}
            onClick={() => setSeparationOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-[rgba(var(--vp-ink-rgb),0.025)]"
          >
            <span className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--vp-text)]">
              <ChevronRight
                className={`h-4 w-4 text-[var(--vp-text-faint)] transition-transform ${
                  separationOpen ? "rotate-90" : ""
                }`}
              />
              <span>{dict.autoVsHumanTitle}</span>
            </span>
            <span className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
              <span className="rounded bg-[var(--vp-accent-soft)] px-2 py-0.5 text-[var(--vp-accent-text)]">
                {activeCase.verificationSeparation.automaticChecks.filter((c) => c.passed).length}/
                {activeCase.verificationSeparation.automaticChecks.length}{" "}
                {isPt ? "automáticas" : "automated"}
              </span>
              <span className="rounded bg-[var(--vp-info-soft)] px-2 py-0.5 text-[var(--vp-info)]">
                {activeCase.verificationSeparation.humanReviewItems.filter((h) => h.required).length}{" "}
                {isPt ? "revisão humana" : "human review"}
              </span>
            </span>
          </button>

          {separationOpen && (
            <div className="grid gap-4 border-t border-[var(--vp-border)] p-5 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[var(--vp-text-faint)]">
                  {dict.autoChecks}
                </span>
                <div className="flex flex-col gap-2">
                  {activeCase.verificationSeparation.automaticChecks.map((chk) => (
                    <div
                      key={chk.id}
                      className="flex items-start gap-2 rounded-lg border border-[var(--vp-border)] bg-[var(--vp-bg)] p-2.5 text-xs"
                    >
                      {chk.passed ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vp-accent-text)]" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vp-warn)]" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[var(--vp-text)]">{chk.label[locale]}</p>
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--vp-text-muted)]">
                          {chk.detail[locale]}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[var(--vp-text-faint)]">
                  {dict.humanReview}
                </span>
                <div className="flex flex-col gap-2">
                  {activeCase.verificationSeparation.humanReviewItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-2 rounded-lg border border-[var(--vp-border)] bg-[var(--vp-bg)] p-2.5 text-xs"
                    >
                      <UserCheck
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        style={{
                          color: item.required ? "var(--vp-info)" : "var(--vp-text-faint)",
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-medium text-[var(--vp-text)]">{item.label[locale]}</p>
                          {item.required && (
                            <span className="rounded bg-[var(--vp-info-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--vp-info)]">
                              {isPt ? "obrigatória" : "required"}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--vp-text-muted)]">
                          {item.reason[locale]}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Tabbed Inspection Card: Evidências | Execução do agente | Auditoria */}
        <section className="vp-card overflow-hidden">
          <div
            role="tablist"
            aria-label={isPt ? "Detalhes da análise" : "Review details"}
            onKeyDown={handleTabKeyDown}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vp-border)] px-4"
          >
            <div className="flex items-center gap-1 overflow-x-auto">
              {tabMeta.map(({ key, label, count }) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    id={`vp-analyst-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveTab(key)}
                    className={`inline-flex h-11 items-center gap-2 whitespace-nowrap px-3 text-[13px] font-medium transition ${
                      selected
                        ? "border-b-2 border-[var(--vp-text)] text-[var(--vp-text)]"
                        : "border-b-2 border-transparent text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
                    }`}
                  >
                    <span>{label}</span>
                    <span className="font-mono text-xs text-[var(--vp-text-faint)]">{count}</span>
                  </button>
                );
              })}
            </div>

            <span
              className="my-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium"
              style={{
                color: auditChainVerification.valid ? "var(--vp-accent-text)" : "var(--vp-danger)",
                borderColor: auditChainVerification.valid
                  ? "rgba(16, 185, 129, 0.3)"
                  : "rgba(248, 113, 113, 0.35)",
                backgroundColor: auditChainVerification.valid
                  ? "var(--vp-accent-soft)"
                  : "var(--vp-danger-soft)",
              }}
            >
              <Link2 className="h-3 w-3" />
              <span>
                {auditChainVerification.valid
                  ? isPt
                    ? `CADEIA VÁLIDA (${auditChainVerification.checkedEntries} na sessão)`
                    : `CHAIN VALID (${auditChainVerification.checkedEntries} in session)`
                  : isPt
                    ? "CADEIA VIOLADA"
                    : "CHAIN BROKEN"}
              </span>
            </span>
          </div>

          <div className="p-5">
            {/* TAB 1: Evidences & Real Clickable /api/sources/[id] Dossiers + Inline Vault Previews */}
            {activeTab === "evidences" && (
              <div className="flex flex-col gap-4">
                {opinion.evidences.map((ev) => {
                  const sevTone =
                    ev.severity === "high"
                      ? {
                          label: isPt ? "Alto" : "High",
                          color: "var(--vp-danger)",
                          bg: "var(--vp-danger-soft)",
                        }
                      : ev.severity === "warning"
                        ? {
                            label: isPt ? "Atenção" : "Warning",
                            color: "var(--vp-warn)",
                            bg: "var(--vp-warn-soft)",
                          }
                        : {
                            label: isPt ? "Sem alerta" : "Clear",
                            color: "var(--vp-accent-text)",
                            bg: "var(--vp-accent-soft)",
                          };

                  return (
                    <div
                      key={ev.id}
                      className="flex flex-col gap-2 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-[13px] font-medium text-[var(--vp-text)]">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: sevTone.color }}
                          />
                          <span>{ev.sourceNameLocalized?.[locale] ?? ev.sourceName}</span>
                        </span>
                        <span
                          className="inline-flex h-[22px] items-center rounded-md px-2 text-xs font-medium"
                          style={{ color: sevTone.color, backgroundColor: sevTone.bg }}
                        >
                          {sevTone.label}
                        </span>
                      </div>

                      <p className="text-[13px] leading-relaxed text-[var(--vp-text-secondary)]">
                        {ev.finding[locale]}
                      </p>

                      <div>
                        <button
                          type="button"
                          aria-expanded={activeSource?.id === ev.sourceId}
                          aria-label={
                            isPt
                              ? `Inspecionar dossiê (${ev.sourceUrl})`
                              : `Inspect dossier (${ev.sourceUrl})`
                          }
                          onClick={() => void handleInspectSource(ev.sourceId)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vp-accent-text)] transition hover:underline"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          <span>
                            {loadingSourceId === ev.sourceId
                              ? isPt
                                ? "Carregando dossiê…"
                                : "Loading dossier…"
                              : activeSource?.id === ev.sourceId
                                ? isPt
                                  ? "Ocultar dossiê"
                                  : "Hide dossier"
                                : isPt
                                  ? "Inspecionar dossiê"
                                  : "Inspect dossier"}
                          </span>
                          <span className="font-mono text-[10.5px] text-[var(--vp-text-faint)]">
                            ({ev.sourceUrl})
                          </span>
                        </button>
                      </div>

                      {activeSource && activeSource.id === ev.sourceId && (
                        <div
                          data-testid="source-dossier-panel"
                          className="mt-1 rounded-xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="inline-flex rounded bg-[var(--vp-info-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--vp-info)]">
                                {isPt ? activeSource.syntheticBadge : "SYNTHETIC"} ·{" "}
                                {activeSource.publishedAt}
                              </span>
                              <h4 className="mt-1.5 text-[13px] font-semibold text-[var(--vp-text)]">
                                {activeSource.sourceName[locale]}
                              </h4>
                              <p className="text-xs text-[var(--vp-text-muted)]">
                                {activeSource.publisher[locale]}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveSource(null)}
                              className="rounded-lg border border-[var(--vp-border-strong)] px-2.5 py-1 text-xs text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
                            >
                              {isPt ? "Fechar" : "Close"}
                            </button>
                          </div>
                          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-lg border border-[var(--vp-border)] bg-[var(--vp-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--vp-text-secondary)]">
                            {activeSource.rawExcerpt[locale]}
                          </pre>
                          <p className="mt-2.5 text-xs leading-relaxed text-[var(--vp-warn)]">
                            {activeSource.disambiguationNote[locale]}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Inline Key Document Previews for Fast Analyst Inspection */}
                {activeCase.documents.some((d) => d.versions.length > 0) && (
                  <div
                    data-testid="analyst-inline-doc-previews"
                    className="mt-1 flex flex-col gap-2.5 border-t border-[var(--vp-border)] pt-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--vp-text-faint)]">
                        {isPt
                          ? "Evidências documentais do Cofre (versão atual)"
                          : "Vault document evidence (latest versions)"}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigateTab("vault")}
                        className="text-xs font-medium text-[var(--vp-accent-text)] hover:underline"
                      >
                        {isPt ? "Abrir Cofre completo →" : "Open full Vault →"}
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[...activeCase.documents]
                        .filter((d) => d.versions.length > 0)
                        .sort((a, b) => {
                          const score = (doc: typeof a) => {
                            const lv = doc.versions[doc.versions.length - 1];
                            if (lv?.status === "rejected") return 0;
                            if (lv?.extractedFields.some((f) => !f.matchesForm)) return 1;
                            return 2;
                          };
                          return score(a) - score(b);
                        })
                        .map((doc) => {
                          const latest = doc.versions[doc.versions.length - 1];
                          return (
                            <SyntheticDocPreview
                              key={latest.versionId}
                              kind={latest.syntheticPreviewKind}
                              fileName={latest.fileName}
                              fullName={activeCase.form.fullName}
                              locale={locale}
                              versionId={latest.versionId}
                            />
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: Dynamic 4-Subagent Execution Trace */}
            {activeTab === "trace" && (
              <div className="flex flex-col divide-y divide-[var(--vp-border)]">
                {opinion.trace.map((step) => {
                  const tone =
                    step.outcome === "clear"
                      ? {
                          label: isPt ? "ok" : "clear",
                          color: "var(--vp-accent-text)",
                          bg: "var(--vp-accent-soft)",
                        }
                      : step.outcome === "warning"
                        ? {
                            label: isPt ? "atenção" : "warning",
                            color: "var(--vp-warn)",
                            bg: "var(--vp-warn-soft)",
                          }
                        : {
                            label: isPt ? "alerta" : "alert",
                            color: "var(--vp-danger)",
                            bg: "var(--vp-danger-soft)",
                          };
                  return (
                    <div key={step.step} className="flex flex-wrap items-start gap-3 py-3.5 first:pt-0 last:pb-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[rgba(var(--vp-ink-rgb),0.06)] font-mono text-xs text-[var(--vp-text-muted)]">
                        {step.step}
                      </span>
                      <div className="min-w-[200px] flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-[var(--vp-text)]">
                            {SUBAGENT_LABELS[step.agentName]?.[locale] ?? step.agentName}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--vp-text-faint)]">
                            {step.agentName}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--vp-text-faint)]">
                            · {step.tool}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--vp-text-muted)]">
                          {step.sourceLabelLocalized?.[locale] ?? step.sourceLabel}
                        </p>
                        <p className="text-[13px] leading-relaxed text-[var(--vp-text-secondary)]">
                          {step.detail[locale]}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-xs text-[var(--vp-text-faint)]">
                          {step.durationMs}ms
                        </span>
                        <span
                          className="inline-flex h-[22px] items-center rounded-md px-2 text-xs font-medium"
                          style={{ color: tone.color, backgroundColor: tone.bg }}
                        >
                          {tone.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 3: Immutable SHA-256 Audit Log */}
            {activeTab === "audit" && (
              <div className="flex flex-col divide-y divide-[var(--vp-border)]">
                {[...auditLog].reverse().map((entry) => (
                  <div key={entry.hash} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                      <span className="font-semibold text-[var(--vp-text)]">
                        #{entry.index} · {entry.action}
                      </span>
                      <span className="text-[11px] text-[var(--vp-text-faint)]">
                        {ACTOR_ROLE_LABELS[entry.actorRole]?.[locale] ?? entry.actorRole} ·{" "}
                        {entry.actorName}
                      </span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-[var(--vp-text-secondary)]">
                      {entry.summary[locale]}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--vp-text-faint)]">
                      hash: {entry.hash.slice(0, 20)}… · prev: {entry.previousHash.slice(0, 12)}…
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Right Sticky Decision Rail */}
      <aside className="flex w-full flex-col gap-4 lg:sticky lg:top-6 lg:w-[348px] lg:shrink-0">
        <section className="vp-card flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <h3 className="text-[15px] font-semibold text-[var(--vp-text)]">
              {dict.decisionTitle}
            </h3>
            <p className="text-xs leading-relaxed text-[var(--vp-text-muted)]">
              {isPt
                ? "O agente recomenda. A decisão final é sua e fica registrada na trilha SHA-256."
                : "The agent recommends. The final call is yours and is written to the SHA-256 log."}
            </p>
          </div>

          {opinion.humanDecision && (
            <div className="flex items-center gap-2 rounded-lg border border-[var(--vp-border)] bg-[var(--vp-bg)] px-3 py-2 text-xs text-[var(--vp-text-secondary)]">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    opinion.humanDecision.decision === "approved"
                      ? "var(--vp-accent)"
                      : opinion.humanDecision.decision === "action_required"
                        ? "var(--vp-warn)"
                        : "var(--vp-danger)",
                }}
              />
              <span className="truncate">
                {isPt ? "Última decisão:" : "Latest decision:"}{" "}
                <strong className="text-[var(--vp-text)]">
                  {dict.statusShort[opinion.humanDecision.decision]}
                </strong>{" "}
                · {opinion.humanDecision.analystName}
              </span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="vp-analyst" className="text-xs font-medium text-[var(--vp-text)]">
              {isPt ? "Analista responsável" : "Responsible analyst"}
            </label>
            <input
              id="vp-analyst"
              type="text"
              value={analystName}
              onChange={(e) => setAnalystName(e.target.value)}
              className="h-9 w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] px-3 text-[13px] text-[var(--vp-text)] focus:border-[var(--vp-accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="vp-just" className="text-xs font-medium text-[var(--vp-text)]">
              {isPt ? "Justificativa" : "Rationale"}
            </label>
            <textarea
              id="vp-just"
              rows={3}
              value={justification}
              onChange={(e) => {
                setJustificationEdited(true);
                setJustificationError(false);
                setJustification(e.target.value);
              }}
              className="w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] px-3 py-2 text-[13px] leading-relaxed text-[var(--vp-text)] focus:border-[var(--vp-accent)] focus:outline-none"
            />
            {justificationError && (
              <span role="alert" className="text-xs text-[var(--vp-danger)]">
                {isPt
                  ? "Escreva uma justificativa (mín. 5 caracteres)."
                  : "Write a rationale (min. 5 characters)."}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitDecision("approved")}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--vp-accent)] px-4 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{dict.approveBtn}</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => setReqComposerOpen((prev) => !prev)}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[var(--vp-border-strong)] bg-transparent px-4 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.04)] disabled:opacity-50"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-[var(--vp-warn)]" />
              <span>{dict.requestFixBtn}</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                if (justification.trim().length < 5) {
                  setJustificationError(true);
                  return;
                }
                setConfirmRejectOpen(true);
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-rose-500/30 bg-transparent px-4 text-[13px] font-medium text-[var(--vp-danger)] transition hover:bg-[var(--vp-danger-soft)] disabled:opacity-50"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>{dict.rejectBtn}</span>
            </button>

            {activeCase.status === "approved" && (
              <button
                type="button"
                onClick={() => onNavigateTab("passport")}
                className="mt-1 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-[var(--vp-accent-soft)] px-4 text-[13px] font-semibold text-[var(--vp-accent-text)] transition hover:brightness-110"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {isPt ? "Abrir Passaporte Zero-PII →" : "Open Zero-PII Passport →"}
                </span>
              </button>
            )}
          </div>

          {/* Structured Resubmission Request Composer */}
          {reqComposerOpen && (
            <div
              data-testid="resubmission-composer"
              className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-[var(--vp-warn-soft)] p-3.5"
            >
              <div className="flex flex-col gap-1">
                <label htmlFor="vp-req-doc" className="text-xs font-medium text-[var(--vp-text)]">
                  {isPt ? "Documento" : "Document"}
                </label>
                <select
                  id="vp-req-doc"
                  value={reqCategory}
                  onChange={(e) => setReqCategory(e.target.value as DocumentCategory)}
                  className="h-9 rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] px-2.5 text-xs text-[var(--vp-text)] focus:border-[var(--vp-accent)] focus:outline-none"
                >
                  {(Object.keys(CATEGORY_LABELS) as DocumentCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat][locale]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="vp-req-reason" className="text-xs font-medium text-[var(--vp-text)]">
                  {isPt ? "Motivo" : "Reason"}
                </label>
                <select
                  id="vp-req-reason"
                  value={reqReason}
                  onChange={(e) => {
                    setReqReason(e.target.value as ResubmissionReasonCode);
                    setReqCustomMessage("");
                  }}
                  className="h-9 rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] px-2.5 text-xs text-[var(--vp-text)] focus:border-[var(--vp-accent)] focus:outline-none"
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

              <div className="flex flex-col gap-1">
                <label htmlFor="vp-req-msg" className="text-xs font-medium text-[var(--vp-text)]">
                  {isPt ? "Mensagem para o investidor" : "Message to the investor"}
                </label>
                <textarea
                  id="vp-req-msg"
                  rows={2}
                  value={reqCustomMessage || RESUBMISSION_DEFAULT_MESSAGES[reqReason][locale]}
                  onChange={(e) => setReqCustomMessage(e.target.value)}
                  className="w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] px-2.5 py-2 text-xs text-[var(--vp-text)] focus:border-[var(--vp-accent)] focus:outline-none"
                />
                <span className="text-[11px] text-[var(--vp-text-muted)]">
                  {isPt
                    ? "O investidor verá este texto em Acompanhamento e em Documentos."
                    : "The investor will see this in Application Status and Documents."}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitStructuredResubmission()}
                  className="h-8 rounded-lg bg-[var(--vp-warn)] px-3 text-xs font-semibold text-[var(--vp-warn-fg)] transition hover:brightness-110 disabled:opacity-50"
                >
                  {isPt ? "Enviar solicitação" : "Send request"}
                </button>
                <button
                  type="button"
                  onClick={() => setReqComposerOpen(false)}
                  className="h-8 rounded-lg border border-[var(--vp-border-strong)] px-3 text-xs text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
                >
                  {isPt ? "Cancelar" : "Cancel"}
                </button>
              </div>
            </div>
          )}
        </section>
      </aside>

      {/* Confirmation Dialog before Rejection */}
      <ModalPortal open={confirmRejectOpen}>
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setConfirmRejectOpen(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="vp-reject-confirm-title"
            className="max-h-[calc(100dvh-24px)] w-full max-w-[420px] overflow-y-auto rounded-2xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface-raised)] p-5 shadow-2xl"
          >
            <h2
              id="vp-reject-confirm-title"
              className="text-base font-semibold text-[var(--vp-text)]"
            >
              {isPt
                ? `Recusar o cadastro de ${activeCase.form.fullName}?`
                : `Reject ${activeCase.form.fullName}'s application?`}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--vp-text-muted)]">
              {isPt
                ? "O investidor recebe sua justificativa. A decisão fica na trilha SHA-256 e revoga qualquer credencial emitida."
                : "The investor receives your rationale. The decision is written to the SHA-256 trail and revokes any issued credential."}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmRejectOpen(false)}
                className="h-9 rounded-lg border border-[var(--vp-border-strong)] px-3.5 text-[13px] font-medium text-[var(--vp-text)] hover:bg-[rgba(var(--vp-ink-rgb),0.05)]"
              >
                {isPt ? "Cancelar" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitDecision("rejected")}
                className="h-9 rounded-lg bg-[var(--vp-danger-solid)] px-3.5 text-[13px] font-semibold text-white transition hover:brightness-110"
              >
                {dict.rejectBtn}
              </button>
            </div>
          </div>
        </div>
      </ModalPortal>
    </div>
  );
}
