"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Download, Smartphone, Upload, X } from "lucide-react";
import type { DocumentCategory, Locale } from "@/domain/onboarding/types";
import { CATEGORY_LABELS } from "@/domain/onboarding/labels";
import { ModalPortal } from "../shell/ModalPortal";
import { QrCodeSvg } from "../QrCodeSvg";

interface DocumentCaptureModalProps {
  open: boolean;
  category: DocumentCategory | null;
  profileCode?: string;
  locale: Locale;
  busy: boolean;
  ocrProgress: number | null;
  lastError: string | null;
  onClose: () => void;
  onPickFile: (category: DocumentCategory, file: File) => void;
  onSimulatePhonePhoto: (category: DocumentCategory) => void;
}

export function DocumentCaptureModal({
  open,
  category,
  profileCode = "TESTE-001",
  locale,
  busy,
  ocrProgress,
  lastError,
  onClose,
  onPickFile,
  onSimulatePhonePhoto,
}: DocumentCaptureModalProps) {
  const [tab, setTab] = useState<"file" | "phone">("file");
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    setTab("file");
    const timer = setTimeout(() => closeBtnRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  if (!open || !category) return null;

  const docTitle = CATEGORY_LABELS[category][locale];
  const isPt = locale === "pt";

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setTab((prev) => (prev === "file" ? "phone" : "file"));
    }
  };

  return (
    <ModalPortal open={open}>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-3 backdrop-blur-[2px] sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vp-capture-modal-title"
          data-testid="document-capture-modal"
          className="flex max-h-[calc(100dvh-24px)] w-full max-w-[480px] flex-col gap-4 overflow-y-auto rounded-2xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface-raised)] p-4 shadow-2xl sm:p-5"
        >
        <div className="flex items-center gap-2.5">
          <h2
            id="vp-capture-modal-title"
            className="flex-1 text-base font-semibold text-[var(--vp-text)]"
          >
            {isPt ? `Enviar · ${docTitle}` : `Upload · ${docTitle}`}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={isPt ? "Fechar" : "Close"}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--vp-text-muted)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.06)] hover:text-[var(--vp-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* File vs Use Phone Tabs */}
        <div
          role="tablist"
          onKeyDown={handleTabKeyDown}
          className="flex rounded-lg bg-[rgba(var(--vp-ink-rgb),0.05)] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "file"}
            onClick={() => setTab("file")}
            className={`h-8 flex-1 rounded-md text-[13px] font-medium transition ${
              tab === "file"
                ? "bg-[rgba(var(--vp-ink-rgb),0.09)] text-[var(--vp-text)]"
                : "text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
            }`}
          >
            {isPt ? "Arquivo" : "File"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "phone"}
            onClick={() => setTab("phone")}
            className={`h-8 flex-1 rounded-md text-[13px] font-medium transition ${
              tab === "phone"
                ? "bg-[rgba(var(--vp-ink-rgb),0.09)] text-[var(--vp-text)]"
                : "text-[var(--vp-text-muted)] hover:text-[var(--vp-text)]"
            }`}
          >
            {isPt ? "Usar o celular" : "Use your phone"}
          </button>
        </div>

        {ocrProgress !== null ? (
          <div role="status" aria-live="polite" className="flex flex-col gap-2 py-3">
            <div className="flex items-center justify-between gap-3 text-[13px] text-[var(--vp-text-secondary)]">
              <span>
                {isPt
                  ? "Lendo documento no navegador (Tesseract.js)…"
                  : "Reading document in browser (Tesseract.js)…"}
              </span>
              <span className="font-mono text-xs text-[var(--vp-text-faint)]">{ocrProgress}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[rgba(var(--vp-ink-rgb),0.08)]">
              <div
                className="h-full bg-[var(--vp-accent)] transition-all duration-150"
                style={{ width: `${ocrProgress}%` }}
              />
            </div>
          </div>
        ) : tab === "file" ? (
          <div className="flex flex-col gap-3.5">
            {/* 4-corner framing guide */}
            <div
              className="relative flex h-[136px] items-center justify-center rounded-xl"
              style={{
                background:
                  "repeating-linear-gradient(135deg, rgba(var(--vp-ink-rgb), 0.025) 0 8px, transparent 8px 16px)",
              }}
            >
              <div className="pointer-events-none absolute inset-x-9 inset-y-4 rounded-lg border-[1.5px] border-dashed border-emerald-400/50" />
              <span className="relative font-mono text-xs text-[var(--vp-text-muted)]">
                {isPt ? "Enquadre os 4 cantos" : "Fit all 4 corners"}
              </span>
            </div>

            <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[13px] leading-relaxed text-[var(--vp-text-secondary)]">
              <li>
                {isPt
                  ? "Documento inteiro, com os 4 cantos visíveis"
                  : "Whole document, all 4 corners visible"}
              </li>
              <li>
                {isPt
                  ? "Local iluminado, sem flash nem reflexo"
                  : "Good light, no flash or glare"}
              </li>
              <li>
                {isPt
                  ? "Conta ou extrato dos últimos 90 dias"
                  : "Bill or statement from the last 90 days"}
              </li>
            </ul>

            {lastError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-[var(--vp-danger-soft)] p-3 text-xs text-[var(--vp-danger-text)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vp-danger)]" />
                <span>{lastError}</span>
              </div>
            )}

            <label className="relative flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--vp-accent)] text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)]">
              <Upload className="h-4 w-4" />
              <span>{isPt ? "Escolher arquivo (OCR real)" : "Choose file (real OCR)"}</span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                disabled={busy}
                className="sr-only"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) onPickFile(category, picked);
                  e.target.value = "";
                }}
              />
            </label>

            {/* Downloadable synthetic PNG test samples */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] px-3 py-2.5 text-xs">
              <span className="text-[var(--vp-text-muted)]">
                {isPt ? "Amostras sintéticas para testar OCR:" : "Synthetic OCR test samples:"}
              </span>
              <div className="flex gap-2">
                <a
                  href="/samples/FICTICIO-comprovante-legivel.png"
                  download
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--vp-border-strong)] px-2 py-1 text-[11px] font-medium text-[var(--vp-accent-text)] hover:bg-[rgba(var(--vp-ink-rgb),0.04)]"
                >
                  <Download className="h-3 w-3" />
                  <span>{isPt ? "PNG Legível" : "Legible PNG"}</span>
                </a>
                <a
                  href="/samples/FICTICIO-comprovante-cortado.png"
                  download
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--vp-border-strong)] px-2 py-1 text-[11px] font-medium text-[var(--vp-danger)] hover:bg-[rgba(var(--vp-ink-rgb),0.04)]"
                >
                  <Download className="h-3 w-3" />
                  <span>{isPt ? "PNG Cortado" : "Cropped PNG"}</span>
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 py-1">
            {!isMobileViewport && (
              <div className="flex shrink-0 flex-col items-center gap-1.5 rounded-xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] p-2 text-center">
                <QrCodeSvg
                  value={
                    typeof window !== "undefined"
                      ? `${window.location.origin}/?profile=${encodeURIComponent(profileCode)}&step=3`
                      : `https://veropass.vercel.app/?profile=${encodeURIComponent(profileCode)}&step=3`
                  }
                  size={112}
                  label={
                    isPt
                      ? `QR Code para abrir etapa 3 de ${profileCode} no celular`
                      : `QR code to open step 3 of ${profileCode} on your phone`
                  }
                />
                <span className="font-mono text-[10px] text-[var(--vp-text-faint)]">
                  {profileCode} · {isPt ? "etapa 3" : "step 3"}
                </span>
              </div>
            )}
            <div className="flex min-w-[200px] flex-1 flex-col gap-2.5">
              <p className="text-[13px] leading-relaxed text-[var(--vp-text-secondary)]">
                {isMobileViewport
                  ? isPt
                    ? "Você já está no celular: use a câmera diretamente pela aba Arquivo ou simule o envio de uma foto nítida abaixo."
                    : "You are already on mobile: capture with your camera via the File tab or simulate a clear photo below."
                  : isPt
                    ? "Escaneie com a câmera do celular para fotografar o documento. Seu progresso continua salvo aqui."
                    : "Scan with your phone camera to photograph the document. Your progress stays saved here."}
              </p>
              <span
                role="status"
                className="flex items-center gap-2 text-xs text-[var(--vp-text-muted)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--vp-info)]" />
                <span>
                  {isMobileViewport
                    ? isPt
                      ? "Câmera pronta para captura"
                      : "Camera ready for capture"
                    : isPt
                      ? "Aguardando o celular…"
                      : "Waiting for your phone…"}
                </span>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => onSimulatePhonePhoto(category)}
                className="inline-flex h-8 self-start items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-transparent px-3 text-xs font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.05)] disabled:opacity-50"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>
                  {isPt ? "Simular foto pelo celular" : "Simulate phone photo"}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    </ModalPortal>
  );
}
