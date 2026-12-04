"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Mail, X } from "lucide-react";
import type { Locale } from "@/domain/onboarding/types";
import { ModalPortal } from "../shell/ModalPortal";

interface ResumeLaterModalProps {
  open: boolean;
  locale: Locale;
  profileCode: string;
  defaultEmail: string;
  currentStep: number;
  onClose: () => void;
  onSendResumeLink: (email: string) => Promise<void>;
}

export function ResumeLaterModal({
  open,
  locale,
  profileCode,
  defaultEmail,
  currentStep,
  onClose,
  onSendResumeLink,
}: ResumeLaterModalProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isPt = locale === "pt";

  const resumeUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/?profile=${encodeURIComponent(profileCode)}&step=${currentStep}`
      : `/?profile=${encodeURIComponent(profileCode)}&step=${currentStep}`;

  useEffect(() => {
    if (!open) return;
    setEmail(defaultEmail);
    setSent(false);
    setCopied(false);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(focusTimer);
  }, [open, defaultEmail]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(resumeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !sending) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, sending, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) return;
    setSending(true);
    try {
      await onSendResumeLink(email.trim());
      setSent(true);
    } finally {
      setSending(false);
    }
  }

  return (
    <ModalPortal open={open}>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
        onClick={(e) => {
          if (e.target === e.currentTarget && !sending) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vp-resume-modal-title"
          data-testid="resume-later-modal"
          className="flex max-h-[calc(100dvh-24px)] w-full max-w-[420px] flex-col gap-3.5 overflow-y-auto rounded-2xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface-raised)] p-5 shadow-2xl"
        >
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-[var(--vp-text-muted)]" />
            <h2
              id="vp-resume-modal-title"
              className="flex-1 text-base font-semibold text-[var(--vp-text)]"
            >
              {isPt ? "Continuar depois" : "Finish later"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={isPt ? "Fechar" : "Close"}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--vp-text-muted)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.06)] hover:text-[var(--vp-text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!sent ? (
            <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
              <p className="text-[13px] leading-relaxed text-[var(--vp-text-muted)]">
                {isPt
                  ? "Enviamos um link de retomada (simulado e auditado) para você voltar exatamente de onde parou."
                  : "We will send a simulated auditable resume link so you can pick up right where you left off."}
              </p>
              <input
                ref={inputRef}
                type="email"
                required
                aria-label={isPt ? "E-mail" : "Email"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] px-3 text-sm text-[var(--vp-text)] focus:border-[var(--vp-accent)] focus:outline-none"
              />
              <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-2.5">
                <span className="text-[11px] font-medium text-[var(--vp-text-faint)]">
                  {isPt ? "Link real de retomada (etapa atual):" : "Live resume URL (current step):"}
                </span>
                <code
                  data-testid="resume-url-code"
                  className="break-all font-mono text-[11px] text-[var(--vp-text-secondary)]"
                >
                  {resumeUrl}
                </code>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={sending}
                  className="h-10 flex-1 rounded-lg bg-[var(--vp-accent)] px-3 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)] disabled:opacity-50"
                >
                  {isPt ? "Enviar link" : "Send link"}
                </button>
                <button
                  type="button"
                  data-testid="copy-resume-link-btn"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] px-3 text-xs font-medium text-[var(--vp-text)] transition hover:border-[var(--vp-accent)]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--vp-accent-text)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[var(--vp-text-muted)]" />
                  )}
                  <span>
                    {copied
                      ? isPt
                        ? "Copiado!"
                        : "Copied!"
                      : isPt
                        ? "Copiar link de retomada"
                        : "Copy resume link"}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-[var(--vp-accent-soft)] p-3.5 text-[13px] leading-relaxed text-[var(--vp-text)]"
              >
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vp-accent)]" />
                <span>
                  {isPt
                    ? `Link registrado para ${email}. Vale por 7 dias e abre na etapa ${currentStep} de 6.`
                    : `Link recorded for ${email}. It is valid for 7 days and opens at step ${currentStep} of 6.`}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] px-3 text-xs font-medium text-[var(--vp-text)] transition hover:border-[var(--vp-accent)]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--vp-accent-text)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[var(--vp-text-muted)]" />
                  )}
                  <span>
                    {copied
                      ? isPt
                        ? "Link copiado!"
                        : "Link copied!"
                      : isPt
                        ? "Copiar link de retomada"
                        : "Copy resume link"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 rounded-lg border border-[var(--vp-border-strong)] bg-transparent px-4 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.06)]"
                >
                  {isPt ? "Entendi" : "Done"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
