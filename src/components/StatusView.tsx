"use client";

import { AlertTriangle, Check, ArrowRight, X } from "lucide-react";
import type { DocumentRequirement, InvestorCase, Locale } from "@/domain/onboarding/types";
import type { AuditLogEntry } from "@/domain/compliance-agent/audit-log";
import type { IssuedSdJwtCredential } from "@/domain/credentials/sd-jwt";
import type ptDict from "@/messages/pt.json";
import { getStatusDotColor, type AppPageKey } from "./shell/types";

type Dict = typeof ptDict;

interface StatusViewProps {
  locale: Locale;
  dict: Dict;
  activeCase: InvestorCase;
  documentMatrix: DocumentRequirement[];
  credential: IssuedSdJwtCredential | null;
  auditLog: AuditLogEntry[];
  onNavigatePage: (page: AppPageKey, step?: number) => void;
}

interface NotificationItem {
  id: string;
  kind: "warn" | "ok" | "err" | "info";
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function StatusView({
  locale,
  dict,
  activeCase,
  documentMatrix,
  credential,
  auditLog,
  onNavigatePage,
}: StatusViewProps) {
  const sv = dict.statusView;
  const status = activeCase.status;
  const phaseIndex = {
    draft: 0,
    submitted: 1,
    under_review: 2,
    action_required: 2,
    approved: 4,
    rejected: 4,
  }[status];

  const docTitleByCategory = (category: DocumentRequirement["category"]) =>
    documentMatrix.find((d) => d.category === category)?.title[locale] ?? category;

  // Build real actionable requests from open analyst resubmission requests and rejected docs
  const structuredRequests = (activeCase.resubmissionRequests ?? [])
    .filter((req) => !req.resolved)
    .map((req) => ({
      id: req.id,
      title: docTitleByCategory(req.category),
      reason: req.reasonLabel[locale],
      message: req.message,
    }));

  const rejectedDocRequests = activeCase.documents
    .map((doc) => {
      const latest = doc.versions[doc.versions.length - 1];
      if (!latest || latest.status !== "rejected") return null;
      const alreadyCovered = (activeCase.resubmissionRequests ?? []).some(
        (r) => !r.resolved && r.category === doc.category,
      );
      if (alreadyCovered) return null;
      return {
        id: doc.documentId,
        title: docTitleByCategory(doc.category),
        reason: latest.rejectionReason?.[locale] ?? sv.unreadableReason,
        message: latest.resubmissionHint?.[locale] ?? "",
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const pendingRequests = [...structuredRequests, ...rejectedDocRequests];

  // If status is action_required due to analyst decision without a specific doc request, surface latest analyst decision note
  const latestAnalystAction = [...auditLog]
    .reverse()
    .find((entry) => entry.action.startsWith("HUMAN_DECISION_"));

  if (status === "action_required" && pendingRequests.length === 0 && latestAnalystAction) {
    pendingRequests.push({
      id: `audit-${latestAnalystAction.index}`,
      title: sv.requestsTitle,
      reason: dict.statusShort.action_required,
      message: latestAnalystAction.summary[locale],
    });
  }

  const milestones = [
    {
      title: sv.milestones.submittedTitle,
      subtitle: sv.milestones.submittedSub,
    },
    {
      title: sv.milestones.autoTitle,
      subtitle: sv.milestones.autoSub,
    },
    {
      title: sv.milestones.humanTitle,
      subtitle:
        status === "action_required" ? sv.milestones.humanSubAction : sv.milestones.humanSubReview,
    },
    {
      title:
        status === "rejected"
          ? sv.milestones.doneRejectedTitle
          : sv.milestones.doneApprovedTitle,
      subtitle:
        status === "rejected" ? sv.milestones.doneRejectedSub : sv.milestones.doneApprovedSub,
    },
  ];

  // Derive concise non-redundant notifications (actionable request cards live in the main column)
  const notifications: NotificationItem[] = [];

  if (status === "approved" && credential) {
    notifications.push({
      id: "notif-approved",
      kind: "ok",
      title: sv.approvedNotifTitle,
      body: sv.approvedNotifBody,
      actionLabel: sv.viewPassport,
      onAction: () => onNavigatePage("passport"),
    });
  }

  if (status === "rejected") {
    notifications.push({
      id: "notif-rejected",
      kind: "err",
      title: sv.rejectedNotifTitle,
      body: latestAnalystAction?.summary[locale] ?? sv.rejectedNotifBody,
    });
  }

  if (pendingRequests.length > 0) {
    const summaryTitles = pendingRequests.map((r) => `${r.title} (${r.reason})`).join("; ");
    notifications.push({
      id: "notif-pending-summary",
      kind: "warn",
      title:
        locale === "pt"
          ? `${pendingRequests.length} pendência(s) aguardando reenvio`
          : `${pendingRequests.length} pending item(s) awaiting upload`,
      body:
        locale === "pt"
          ? `${summaryTitles} — clique em "${sv.fixNow}" em Pedidos do analista para resolver sem perder seus dados.`
          : `${summaryTitles} — use "${sv.fixNow}" under Requests from the analyst to resolve without losing your data.`,
    });
  }

  if (notifications.length === 0) {
    notifications.push({
      id: "notif-received",
      kind: "info",
      title: sv.receivedNotifTitle,
      body: sv.receivedNotifBody,
    });
  }

  const notifDotColor: Record<NotificationItem["kind"], string> = {
    warn: "var(--vp-warn)",
    ok: "var(--vp-accent)",
    err: "var(--vp-danger)",
    info: "var(--vp-info)",
  };

  return (
    <div
      data-testid="status-view"
      className="flex flex-col gap-6 lg:flex-row lg:items-start"
    >
      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        {/* Status Summary + 4-Step Vertical Timeline */}
        <section className="vp-card flex flex-col gap-5 px-6 py-6 sm:px-7">
          <div className="flex flex-col gap-1.5">
            <h2 className="flex items-center gap-2 text-[17px] font-semibold text-[var(--vp-text)]">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: getStatusDotColor(status) }}
              />
              <span>{sv.headlines[status]}</span>
            </h2>
            <p className="text-[13px] text-[var(--vp-text-muted)]">
              {sv.deadlineLabel}:{" "}
              <span className="font-medium text-[var(--vp-text)]">{sv.deadlines[status]}</span>
            </p>
          </div>

          <ol aria-label={sv.timelineAria} className="m-0 flex list-none flex-col p-0">
            {milestones.map((step, index) => {
              const isDone = index < phaseIndex || phaseIndex === 4;
              const isCurrent = index === phaseIndex && phaseIndex < 4;
              const isWarn = isCurrent && status === "action_required";
              const isRejectedEnd = status === "rejected" && index === 3;
              const isLast = index === milestones.length - 1;

              const color = isDone
                ? isRejectedEnd
                  ? "var(--vp-danger-solid)"
                  : "var(--vp-accent)"
                : isWarn
                  ? "var(--vp-warn)"
                  : isCurrent
                    ? "var(--vp-info)"
                    : "rgba(var(--vp-ink-rgb), 0.28)";

              return (
                <li key={step.title} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                      style={
                        isDone
                          ? {
                              backgroundColor: color,
                              color: isRejectedEnd ? "#ffffff" : "var(--vp-accent-fg)",
                            }
                          : { boxShadow: `inset 0 0 0 2px ${color}` }
                      }
                    >
                      {isDone &&
                        (isRejectedEnd ? (
                          <X className="h-3 w-3 stroke-[2.5]" />
                        ) : (
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        ))}
                    </span>
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="min-h-[20px] w-0.5 flex-1 bg-[var(--vp-border)]"
                      />
                    )}
                  </div>
                  <div className={`flex flex-col gap-0.5 ${isLast ? "pb-0" : "pb-4"}`}>
                    <span
                      className={`text-sm font-medium ${
                        isDone || isCurrent
                          ? "text-[var(--vp-text)]"
                          : "text-[var(--vp-text-faint)]"
                      }`}
                    >
                      {step.title}
                    </span>
                    <span className="text-xs leading-relaxed text-[var(--vp-text-muted)]">
                      {step.subtitle}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>

          {status === "approved" && credential && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-[var(--vp-accent-soft)] px-4 py-3">
              <span className="text-[13px] font-medium text-[var(--vp-text)]">
                {sv.approvedNotifTitle}
              </span>
              <button
                type="button"
                onClick={() => onNavigatePage("passport")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--vp-accent)] px-3.5 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)]"
              >
                <span>{sv.viewPassport}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* Actionable Analyst Requests */}
        {pendingRequests.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-[var(--vp-text)]">{sv.requestsTitle}</h3>
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                role="alert"
                className="flex flex-wrap items-start gap-3.5 rounded-xl border border-amber-500/30 bg-[var(--vp-warn-soft)] p-4"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vp-warn)]" />
                <div className="min-w-[220px] flex-1 space-y-1">
                  <p className="text-sm font-semibold text-[var(--vp-text)]">
                    {req.title} · {req.reason}
                  </p>
                  {req.message && (
                    <p className="text-[13px] leading-relaxed text-[var(--vp-warn-text)]">
                      {req.message}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigatePage("onboarding", 3)}
                  className="h-9 shrink-0 rounded-lg bg-[var(--vp-accent)] px-3.5 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)]"
                >
                  {sv.fixNow}
                </button>
              </div>
            ))}
          </section>
        )}

        {/* What can happen next */}
        <section className="flex flex-col gap-2.5">
          <h3 className="text-sm font-semibold text-[var(--vp-text)]">{sv.whatNextTitle}</h3>
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-[13px] leading-relaxed text-[var(--vp-text-secondary)]">
            <li>{sv.whatNext1}</li>
            <li>{sv.whatNext2}</li>
            <li>{sv.whatNext3}</li>
          </ul>
        </section>
      </div>

      {/* Notifications Side Column */}
      <aside
        aria-label={sv.notificationsTitle}
        className="flex w-full flex-col gap-3 lg:w-[320px] lg:shrink-0"
      >
        <h3 className="text-sm font-semibold text-[var(--vp-text)]">{sv.notificationsTitle}</h3>
        <div className="flex flex-col border-t border-[var(--vp-border)]">
          {notifications.map((item) => (
            <div
              key={item.id}
              className="flex gap-2.5 border-b border-[var(--vp-border)] py-3.5"
            >
              <span
                aria-hidden="true"
                className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: notifDotColor[item.kind] }}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[13px] font-medium text-[var(--vp-text)]">{item.title}</span>
                <span className="text-xs leading-relaxed text-[var(--vp-text-muted)]">
                  {item.body}
                </span>
                {item.actionLabel && item.onAction && (
                  <button
                    type="button"
                    onClick={item.onAction}
                    className="mt-0.5 self-start text-xs font-medium text-[var(--vp-accent-text)] transition hover:underline"
                  >
                    {item.actionLabel} →
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
