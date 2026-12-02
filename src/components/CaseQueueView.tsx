"use client";

import { useState } from "react";
import type { Locale } from "@/domain/onboarding/types";
import type ptDict from "@/messages/pt.json";
import {
  getStatusDotColor,
  type DemoProfileSummary,
  type ProfileCode,
} from "./shell/types";

type Dict = typeof ptDict;
type QueueFilterKey = "all" | "pending" | "pep" | "mismatch";

interface CaseQueueViewProps {
  locale: Locale;
  dict: Dict;
  profiles: DemoProfileSummary[];
  activeProfileCode: ProfileCode;
  onOpenCase: (code: ProfileCode) => void;
}

const RISK_ORDER: Record<"high" | "medium" | "low", number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function formatWaitDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hours} h ${String(rem).padStart(2, "0")} min`;
}

export function CaseQueueView({
  locale,
  dict,
  profiles,
  activeProfileCode,
  onOpenCase,
}: CaseQueueViewProps) {
  const [filter, setFilter] = useState<QueueFilterKey>("all");
  const cq = dict.caseQueue;

  const sorted = [...profiles].sort(
    (a, b) =>
      RISK_ORDER[a.suggestedRisk] - RISK_ORDER[b.suggestedRisk] ||
      b.simulatedReviewWaitSeconds - a.simulatedReviewWaitSeconds,
  );

  const matchesFilter = (p: DemoProfileSummary, key: QueueFilterKey): boolean => {
    if (key === "all") return true;
    if (key === "pending") return p.pendingDocFlag;
    if (key === "pep") return p.pepFlag;
    return p.mismatchFlag;
  };

  const visibleRows = sorted.filter((p) => matchesFilter(p, filter));

  const filterKeys: QueueFilterKey[] = ["all", "pending", "pep", "mismatch"];
  const filterLabels: Record<QueueFilterKey, string> = {
    all: cq.filterAll,
    pending: cq.filterPending,
    pep: cq.filterPep,
    mismatch: cq.filterMismatch,
  };

  const handleFilterKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = filterKeys.indexOf(filter);
    let next = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      next = (idx + 1) % filterKeys.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      next = (idx - 1 + filterKeys.length) % filterKeys.length;
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = filterKeys.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const nextKey = filterKeys[next];
    setFilter(nextKey);
    document.getElementById(`vp-queue-tab-${nextKey}`)?.focus();
  };

  const riskBadge = (risk: "low" | "medium" | "high") => {
    const label =
      risk === "high"
        ? locale === "pt"
          ? "Alto"
          : "High"
        : risk === "medium"
          ? locale === "pt"
            ? "Médio"
            : "Medium"
          : locale === "pt"
            ? "Baixo"
            : "Low";
    const color =
      risk === "high"
        ? "var(--vp-danger)"
        : risk === "medium"
          ? "var(--vp-warn)"
          : "var(--vp-accent)";
    const bg =
      risk === "high"
        ? "var(--vp-danger-soft)"
        : risk === "medium"
          ? "var(--vp-warn-soft)"
          : "var(--vp-accent-soft)";
    return { label, color, bg };
  };

  return (
    <section data-testid="case-queue-view" className="vp-card overflow-hidden">
      {/* Filter Pill Bar */}
      <div
        role="tablist"
        aria-label={cq.filtersAria}
        onKeyDown={handleFilterKeyDown}
        className="flex flex-wrap gap-1.5 px-5 py-3.5"
      >
        {filterKeys.map((key) => {
          const selected = filter === key;
          const count = sorted.filter((p) => matchesFilter(p, key)).length;
          return (
            <button
              key={key}
              id={`vp-queue-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => setFilter(key)}
              className={`inline-flex h-[30px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition ${
                selected
                  ? "border-[var(--vp-border-strong)] bg-[rgba(var(--vp-ink-rgb),0.06)] text-[var(--vp-text)]"
                  : "border-[var(--vp-border)] bg-transparent text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
              }`}
            >
              <span>{filterLabels[key]}</span>
              <span className="font-mono text-[var(--vp-text-faint)]">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop Column Headers */}
      <div className="hidden items-center gap-4 border-t border-[var(--vp-border)] px-5 py-2 text-xs font-medium text-[var(--vp-text-faint)] md:flex">
        <span className="min-w-0 flex-1">{cq.colCase}</span>
        <span className="w-[170px] shrink-0">{cq.colStatus}</span>
        <span className="w-[82px] shrink-0">{cq.colRisk}</span>
        <span className="w-[96px] shrink-0 text-right">{cq.colWait}</span>
      </div>

      {/* Case Rows */}
      {visibleRows.length > 0 ? (
        <div className="flex flex-col">
          {visibleRows.map((p) => {
            const isActive = p.code === activeProfileCode;
            const rb = riskBadge(p.suggestedRisk);
            const flags = [
              p.pendingDocFlag ? (locale === "pt" ? "Doc pendente" : "Doc pending") : null,
              p.pepFlag ? cq.filterPep : null,
              p.mismatchFlag ? cq.filterMismatch : null,
              p.estimatedInitialDepositUsd >= 50000 ? cq.flagHighDeposit : null,
            ].filter((f): f is string => Boolean(f));

            return (
              <button
                key={p.code}
                type="button"
                data-testid={`queue-row-${p.code}`}
                aria-label={`${cq.openCaseAria} ${p.code} ${p.fullName}`}
                onClick={() => onOpenCase(p.code)}
                className={`flex w-full flex-wrap items-center gap-3 border-t border-[var(--vp-border)] px-5 py-3.5 text-left transition md:flex-nowrap md:gap-4 ${
                  isActive
                    ? "bg-[rgba(var(--vp-ink-rgb),0.035)]"
                    : "bg-transparent hover:bg-[rgba(var(--vp-ink-rgb),0.03)]"
                }`}
              >
                <span className="flex min-w-[210px] flex-1 flex-col gap-1.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-[var(--vp-text)]">{p.fullName}</span>
                    <span className="font-mono text-xs text-[var(--vp-text-faint)]">{p.code}</span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    {flags.length > 0 ? (
                      flags.map((flag) => (
                        <span
                          key={flag}
                          className="inline-flex h-5 items-center rounded border border-[var(--vp-border-strong)] px-1.5 text-[11px] font-medium text-[var(--vp-text-secondary)]"
                        >
                          {flag}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[var(--vp-text-muted)]">
                        {p.scenarioBadge[locale]}
                      </span>
                    )}
                  </span>
                </span>

                <span className="w-auto md:w-[170px] md:shrink-0">
                  <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-[var(--vp-border)] bg-[rgba(var(--vp-ink-rgb),0.03)] px-2.5 text-xs font-medium text-[var(--vp-text-secondary)]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: getStatusDotColor(p.status) }}
                    />
                    <span>{dict.statusShort[p.status]}</span>
                  </span>
                </span>

                <span className="w-auto md:w-[82px] md:shrink-0">
                  <span
                    className="inline-flex h-[22px] items-center rounded-md px-2 text-xs font-medium"
                    style={{ color: rb.color, backgroundColor: rb.bg }}
                  >
                    {rb.label}
                  </span>
                </span>

                <span className="ml-auto w-auto text-right font-mono text-[13px] tabular-nums md:ml-0 md:w-[96px] md:shrink-0">
                  <span
                    style={{
                      color:
                        p.simulatedReviewWaitSeconds > 300
                          ? "var(--vp-warn)"
                          : "var(--vp-text-secondary)",
                    }}
                  >
                    {formatWaitDuration(p.simulatedReviewWaitSeconds)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2.5 border-t border-[var(--vp-border)] px-5 py-10 text-[13px] text-[var(--vp-text-muted)]">
          <span>{cq.emptyTitle}</span>
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="text-[13px] font-medium text-[var(--vp-accent-text)] transition hover:underline"
          >
            {cq.clearFilter}
          </button>
        </div>
      )}
    </section>
  );
}
