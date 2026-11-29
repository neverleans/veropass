"use client";

import { AlertTriangle, Clock, Sparkles } from "lucide-react";
import type { Locale, VaultDocumentVersion } from "@/domain/onboarding/types";
import type ptDict from "@/messages/pt.json";

type Dict = typeof ptDict;

interface Props {
  locale: Locale;
  dict: Dict;
  step: number;
  activeSeconds: number;
  simulatedReviewWaitSeconds: number;
  rejectedAddressDoc: VaultDocumentVersion | null;
  busy: boolean;
  onSelectStep: (s: number) => void;
  onResubmitCleanAddress: () => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export function OnboardingStepperHeader({
  locale,
  dict,
  step,
  activeSeconds,
  simulatedReviewWaitSeconds,
  rejectedAddressDoc,
  busy,
  onSelectStep,
  onResubmitCleanAddress,
}: Props) {
  const estimatedMinutesLeft = Math.max(1, 6 - step);
  const progressPercent = Math.round((step / 6) * 100);

  return (
    <>
      <section className="glass-card rounded-2xl p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                {locale === "pt"
                  ? `Etapa ${step} de 6 · Faltam ~${estimatedMinutesLeft} min`
                  : `Step ${step} of 6 · ~${estimatedMinutesLeft} min left`}
              </span>
              <span className="text-xs text-slate-400">{dict.timers.goal}</span>
            </div>
            <h2 className="font-display text-xl font-semibold tracking-tight text-white">
              {dict.steps[step - 1]}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2">
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                <Clock className="h-3.5 w-3.5" />
                <span>{dict.timers.active}</span>
              </div>
              <p className="tabular-nums mt-0.5 font-mono text-base font-bold text-white">
                {formatDuration(activeSeconds)}
              </p>
            </div>
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.06] px-3.5 py-2">
              <div className="flex items-center gap-1.5 text-[11px] text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{dict.timers.reviewWait}</span>
              </div>
              <p className="tabular-nums mt-0.5 font-mono text-base font-bold text-white">
                {formatDuration(simulatedReviewWaitSeconds)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <nav
            aria-label={locale === "pt" ? "Etapas do onboarding" : "Onboarding steps"}
            className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
          >
            {dict.steps.map((label, idx) => {
              const s = idx + 1;
              const isCurrent = s === step;
              const hasAlert = s === 3 && Boolean(rejectedAddressDoc);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => onSelectStep(s)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-all ${
                    isCurrent
                      ? "border-emerald-400/50 bg-emerald-500/15 text-white"
                      : hasAlert
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                        : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200"
                  }`}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 font-mono text-[10px]">
                    {s}
                  </span>
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {rejectedAddressDoc && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-100"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div>
                <p className="text-sm font-semibold text-white">
                  {rejectedAddressDoc.rejectionReason?.[locale]}
                </p>
                <p className="mt-1 text-xs text-rose-200">
                  {rejectedAddressDoc.resubmissionHint?.[locale]}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={onResubmitCleanAddress}
              className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {locale === "pt"
                ? "Reenviar Comprovante Completo (v2)"
                : "Re-upload Complete Bill (v2)"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
