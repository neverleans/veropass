"use client";

import { AlertTriangle, Check, Clock, FileCheck2, Hourglass, RotateCcw } from "lucide-react";
import type { Locale, VaultDocumentVersion } from "@/domain/onboarding/types";
import type ptDict from "@/messages/pt.json";
import { formatDurationMmSs, formatWaitDuration } from "../shell/types";

type Dict = typeof ptDict;

const STEP_ESTIMATED_REMAINING: Record<Locale, string[]> = {
  pt: ["~3 min", "~2 min 30s", "~2 min", "~1 min", "~45s", "~30s"],
  en: ["~3 min", "~2 min 30s", "~2 min", "~1 min", "~45s", "~30s"],
};

interface Props {
  locale: Locale;
  dict: Dict;
  step: number;
  activeSeconds: number;
  simulatedReviewWaitSeconds: number;
  isLiveTimedRun: boolean;
  rejectedAddressDoc: VaultDocumentVersion | null;
  anyRejectedDoc: VaultDocumentVersion | null;
  hasOpenAnalystRequest: boolean;
  busy: boolean;
  onSelectStep: (step: number) => void;
  onStartTimedRunFromZero: () => void;
  onResubmitCleanAddress: () => void;
  onOpenDataMatrix: () => void;
}

export function OnboardingStepperHeader({
  locale,
  dict,
  step,
  activeSeconds,
  simulatedReviewWaitSeconds,
  isLiveTimedRun,
  rejectedAddressDoc,
  anyRejectedDoc,
  hasOpenAnalystRequest,
  busy,
  onSelectStep,
  onStartTimedRunFromZero,
  onResubmitCleanAddress,
  onOpenDataMatrix,
}: Props) {
  const isPt = locale === "pt";
  const bannerDoc = rejectedAddressDoc ?? anyRejectedDoc;
  const showBanner = Boolean(bannerDoc || hasOpenAnalystRequest);
  const progressPct = Math.round((Math.min(6, Math.max(1, step)) / 6) * 100);
  const estRemaining = STEP_ESTIMATED_REMAINING[locale][Math.min(5, Math.max(0, step - 1))];

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Inline Active vs. Review Timers + Data/Document Matrix Trigger */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-[var(--vp-text-muted)]">
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 text-[var(--vp-text-faint)]" />
          <span>{dict.timers.active}</span>
          <span
            data-testid="onboarding-active-timer"
            className="font-mono font-medium tabular-nums text-[var(--vp-text)]"
          >
            {formatDurationMmSs(activeSeconds)}
          </span>
          <span className="text-[var(--vp-text-faint)]">{dict.timers.goal}</span>
          <span
            data-testid="onboarding-timer-mode"
            className={`inline-flex items-center gap-1 text-[11px] ${
              isLiveTimedRun ? "font-medium text-[var(--vp-accent-text)]" : "text-[var(--vp-text-faint)]"
            }`}
          >
            {isLiveTimedRun ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[var(--vp-accent)]"
                />
                <span>{isPt ? "teste ao vivo" : "live test"}</span>
              </>
            ) : (
              <span>{isPt ? "(demo pré-preenchida)" : "(pre-filled demo)"}</span>
            )}
          </span>
        </span>
        <button
          type="button"
          data-testid="reset-timer-from-zero"
          disabled={busy}
          onClick={onStartTimedRunFromZero}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] px-2.5 text-xs font-medium text-[var(--vp-text-secondary)] transition hover:border-[var(--vp-accent)] hover:text-[var(--vp-text)] disabled:opacity-50"
        >
          <RotateCcw className="h-3 w-3 text-[var(--vp-accent-text)]" />
          <span>
            {isLiveTimedRun
              ? isPt
                ? "Zerar (00:00)"
                : "Restart (00:00)"
              : isPt
                ? "Cronometrar do zero (00:00)"
                : "Time from 00:00"}
          </span>
        </button>
        <span className="inline-flex items-center gap-1.5">
          <Hourglass className="h-3.5 w-3.5 text-[var(--vp-text-faint)]" />
          <span>{dict.timers.reviewWait}</span>
          <span className="font-mono font-medium tabular-nums text-[var(--vp-text)]">
            {formatWaitDuration(simulatedReviewWaitSeconds)}
          </span>
        </span>

        <div className="flex-1" />

        <button
          type="button"
          data-testid="open-data-matrix-modal"
          onClick={onOpenDataMatrix}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] px-2.5 text-xs font-medium text-[var(--vp-text-secondary)] transition hover:border-[var(--vp-accent)] hover:text-[var(--vp-text)]"
        >
          <FileCheck2 className="h-3.5 w-3.5 text-[var(--vp-accent-text)]" />
          <span>{isPt ? "Matriz de Dados & Documentos" : "Data & Document Matrix"}</span>
        </button>
      </div>

      {/* Visual Progress Bar + Estimated Time Remaining (D-4 Rubric) */}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[var(--vp-text-secondary)]">
            {isPt
              ? `Etapa ${step} de 6 · Progresso ${progressPct}%`
              : `Step ${step} of 6 · Progress ${progressPct}%`}
          </span>
          <span
            data-testid="onboarding-est-remaining"
            className="font-mono text-[11.5px] text-[var(--vp-text-muted)]"
          >
            {isPt ? `Tempo estimado restante: ${estRemaining}` : `Est. time remaining: ${estRemaining}`}
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={isPt ? "Progresso do cadastro" : "Onboarding progress"}
          className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--vp-border)]"
        >
          <div
            className="h-full rounded-full bg-[var(--vp-accent)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Zero-Data-Loss Recovery / Analyst Request Alert Banner */}
      {showBanner && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/35 bg-[var(--vp-warn-soft)] px-3.5 py-3"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--vp-warn)]" />
          <div className="min-w-[220px] flex-1 text-[13px] leading-snug text-[var(--vp-warn-text)]">
            {bannerDoc ? (
              <>
                <span className="font-semibold text-[var(--vp-text)]">
                  {bannerDoc.rejectionReason?.[locale]}
                </span>{" "}
                <span>{bannerDoc.resubmissionHint?.[locale]}</span>
              </>
            ) : isPt ? (
              "O analista pediu um novo envio de documento. Seus outros dados continuam salvos."
            ) : (
              "The analyst asked you to re-upload a document. Everything else is still saved."
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {step !== 3 && (
              <button
                type="button"
                onClick={() => onSelectStep(3)}
                className="h-8 rounded-lg border border-amber-500/45 bg-transparent px-3 text-xs font-semibold text-[var(--vp-warn)] transition hover:bg-amber-500/10"
              >
                {isPt ? "Resolver" : "Fix now"}
              </button>
            )}
            {rejectedAddressDoc && (
              <button
                type="button"
                disabled={busy}
                onClick={onResubmitCleanAddress}
                className="h-8 rounded-lg bg-[var(--vp-accent)] px-3 text-xs font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)] disabled:opacity-50"
              >
                {isPt
                  ? "Reenviar Comprovante Completo (v2)"
                  : "Re-upload Complete Bill (v2)"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Minimalist 6-Step Horizontal Stepper */}
      <nav
        aria-label={isPt ? "Etapas do cadastro" : "Onboarding steps"}
        className="flex flex-wrap items-center gap-1"
      >
        {dict.steps.map((label, idx) => {
          const stepNum = idx + 1;
          const active = step === stepNum;
          const done = step > stepNum;
          const warn = stepNum === 3 && showBanner;

          return (
            <div key={label} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSelectStep(stepNum)}
                aria-current={active ? "step" : undefined}
                aria-label={`${stepNum}. ${label}`}
                className={`inline-flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] font-medium transition ${
                  active
                    ? "bg-[rgba(var(--vp-ink-rgb),0.07)] text-[var(--vp-text)]"
                    : "text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
                    warn
                      ? "bg-[var(--vp-warn-soft)] text-[var(--vp-warn)]"
                      : active
                        ? "bg-[var(--vp-accent)] text-[var(--vp-accent-fg)]"
                        : done
                          ? "bg-[var(--vp-accent-soft)] text-[var(--vp-accent-text)]"
                          : "bg-[rgba(var(--vp-ink-rgb),0.06)] text-[var(--vp-text-faint)]"
                  }`}
                >
                  {warn ? "!" : done ? <Check className="h-3 w-3 stroke-[2.5]" /> : stepNum}
                </span>
                <span>{label}</span>
              </button>
              {stepNum < dict.steps.length && (
                <span
                  aria-hidden="true"
                  className="hidden h-px w-3 bg-[var(--vp-border-strong)] sm:inline-block"
                />
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}
