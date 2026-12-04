"use client";

import { AlertCircle, CheckCircle2, UserCheck } from "lucide-react";
import type { Locale, VerificationSeparation } from "@/domain/onboarding/types";
import type ptDict from "@/messages/pt.json";

type Dict = typeof ptDict;

interface Props {
  locale: Locale;
  dict: Dict;
  separation: VerificationSeparation;
}

export function TransparencySidebar({ locale, dict, separation }: Props) {
  const isPt = locale === "pt";

  return (
    <aside className="vp-card flex flex-col gap-5 p-5 lg:w-[308px] lg:shrink-0">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-sm font-semibold text-[var(--vp-text)]">
          {isPt ? "Verificações" : "Checks"}
        </h3>
        <p className="text-xs leading-relaxed text-[var(--vp-text-muted)]">
          {isPt
            ? "O que o sistema confere sozinho e o que depende de um analista."
            : "What the system checks on its own and what requires an analyst."}
        </p>
      </div>

      {/* Automated Checks */}
      <div className="flex flex-col gap-2.5">
        <span className="text-xs font-medium text-[var(--vp-text-faint)]">
          {dict.autoChecks}
        </span>
        <div className="flex flex-col divide-y divide-[var(--vp-border)] border-t border-[var(--vp-border)]">
          {separation.automaticChecks.map((check) => (
            <div key={check.id} className="flex items-start gap-2.5 py-2.5">
              {check.passed ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vp-accent)]" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vp-warn)]" />
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[13px] font-medium text-[var(--vp-text)]">
                  {check.label[locale]}
                </span>
                <span className="text-xs leading-relaxed text-[var(--vp-text-muted)]">
                  {check.detail[locale]}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Human Review (PAUSE) */}
      <div className="flex flex-col gap-2.5">
        <span className="text-xs font-medium text-[var(--vp-text-faint)]">
          {dict.humanReview}
        </span>
        <div className="flex flex-col divide-y divide-[var(--vp-border)] border-t border-[var(--vp-border)]">
          {separation.humanReviewItems.map((item) => (
            <div key={item.id} className="flex items-start gap-2.5 py-2.5">
              <UserCheck
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{
                  color: item.required ? "var(--vp-info)" : "var(--vp-text-faint)",
                }}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[13px] font-medium text-[var(--vp-text)]">
                    {item.label[locale]}
                  </span>
                  {item.required && (
                    <span className="rounded bg-[var(--vp-info-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--vp-info)]">
                      {isPt ? "obrigatória" : "required"}
                    </span>
                  )}
                </div>
                <span className="text-xs leading-relaxed text-[var(--vp-text-muted)]">
                  {item.reason[locale]}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
