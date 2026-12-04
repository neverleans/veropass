import type { InvestorCase, Locale } from "@/domain/onboarding/types";

export type AppPageKey =
  | "onboarding"
  | "status"
  | "passport"
  | "queue"
  | "analyst"
  | "vault";

export type LegacyTabKey = "onboarding" | "vault" | "analyst" | "passport";

export type ThemeMode = "dark" | "light";

export type ProfileCode = "TESTE-001" | "TESTE-002" | "TESTE-003" | "TESTE-004";

export interface DemoProfileSummary {
  profileId: string;
  code: ProfileCode;
  fullName: string;
  status: InvestorCase["status"];
  scenarioBadge: Record<Locale, string>;
  scenarioDescription: Record<Locale, string>;
  suggestedRisk: "low" | "medium" | "high";
  hasCredential: boolean;
  activeUserSeconds: number;
  simulatedReviewWaitSeconds: number;
  estimatedInitialDepositUsd: number;
  pepFlag: boolean;
  mismatchFlag: boolean;
  pendingDocFlag: boolean;
  unreadAlertsCount: number;
}

export function getStatusDotColor(status: InvestorCase["status"]): string {
  switch (status) {
    case "approved":
      return "var(--vp-accent)";
    case "action_required":
      return "var(--vp-warn)";
    case "rejected":
      return "var(--vp-danger)";
    case "under_review":
    case "submitted":
      return "var(--vp-info)";
    default:
      return "var(--vp-text-faint)";
  }
}

export function formatDurationMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function formatWaitDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hours}h ${String(rem).padStart(2, "0")}min`;
}
