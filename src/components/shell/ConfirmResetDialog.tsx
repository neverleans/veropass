"use client";

import { useEffect, useRef } from "react";
import type ptDict from "@/messages/pt.json";
import { ModalPortal } from "./ModalPortal";

type Dict = typeof ptDict;

interface ConfirmResetDialogProps {
  open: boolean;
  dict: Dict;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmResetDialog({
  open,
  dict,
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmResetDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <ModalPortal open={open}>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) onCancel();
        }}
      >
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="vp-confirm-reset-title"
          aria-describedby="vp-confirm-reset-body"
          className="max-h-[calc(100dvh-24px)] w-full max-w-[420px] overflow-y-auto rounded-2xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface-raised)] p-5 shadow-2xl"
        >
          <h2
            id="vp-confirm-reset-title"
            className="text-base font-semibold text-[var(--vp-text)]"
          >
            {dict.confirmReset.title}
          </h2>
          <p
            id="vp-confirm-reset-body"
            className="mt-2 text-[13px] leading-relaxed text-[var(--vp-text-muted)]"
          >
            {dict.confirmReset.body}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              ref={cancelRef}
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="h-9 rounded-lg border border-[var(--vp-border-strong)] bg-transparent px-3.5 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.05)] disabled:opacity-50"
            >
              {dict.confirmReset.cancel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="h-9 rounded-lg bg-[var(--vp-danger-solid)] px-3.5 text-[13px] font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
            >
              {dict.confirmReset.confirm}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
