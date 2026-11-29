"use client";

import { UserCheck } from "lucide-react";
import type { Locale, VerificationSeparation } from "@/domain/onboarding/types";
import type ptDict from "@/messages/pt.json";

type Dict = typeof ptDict;

interface Props {
  locale: Locale;
  dict: Dict;
  separation: VerificationSeparation;
}

export function TransparencySidebar({ locale, dict, separation }: Props) {
  return (
    <aside className="glass-card rounded-2xl p-5 lg:col-span-4">
      <h3 className="font-display text-sm font-semibold text-white">{dict.autoVsHumanTitle}</h3>
      <p className="mt-1 text-xs text-slate-400">
        {locale === "pt"
          ? "Cada etapa deixa explícito o que o sistema valida sozinho e o que exige responsabilidade humana."
          : "Every stage clearly separates automated checks from human accountability."}
      </p>

      <div className="mt-4 space-y-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
          {dict.autoChecks}
        </p>
        {separation.automaticChecks.map((check) => (
          <div
            key={check.id}
            className="rounded-xl border border-white/10 bg-slate-950/60 p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-slate-100">{check.label[locale]}</span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  check.passed
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {check.passed ? "OK" : locale === "pt" ? "Atenção" : "Alert"}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {check.detail[locale]}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 space-y-2.5 border-t border-white/10 pt-4">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
          <UserCheck className="h-3.5 w-3.5" />
          <span>{dict.humanReview}</span>
        </p>
        {separation.humanReviewItems.map((item) => (
          <div
            key={item.id}
            className={`rounded-xl border p-3 ${
              item.required
                ? "border-cyan-500/30 bg-cyan-500/[0.06]"
                : "border-white/10 bg-white/[0.02]"
            }`}
          >
            <p className="text-xs font-semibold text-white">{item.label[locale]}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
              {item.reason[locale]}
            </p>
          </div>
        ))}
      </div>
    </aside>
  );
}
