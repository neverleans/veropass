"use client";

import { AlertTriangle, Download, FileUp } from "lucide-react";
import type {
  DocumentCategory,
  DocumentRequirement,
  InvestorCase,
  Locale,
} from "@/domain/onboarding/types";
import type { BrowserOcrDraftField } from "@/infrastructure/browser-ocr";
import { SyntheticDocPreview } from "../SyntheticDocPreview";

export interface PendingOcrDraft {
  category: DocumentCategory;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  engine: "tesseract.js" | "synthetic_fallback";
  confidence: number;
  legible: boolean;
  rawTextSnippet: string;
  fields: BrowserOcrDraftField[];
}

interface Props {
  locale: Locale;
  activeCase: InvestorCase;
  fullName: string;
  documentMatrix: DocumentRequirement[];
  busy: boolean;
  ocrProgress: number | null;
  pendingOcr: PendingOcrDraft | null;
  onManualFileSelect: (category: DocumentCategory, file: File | undefined) => void;
  onUpdatePendingField: (index: number, value: string) => void;
  onConfirmPendingOcr: () => void;
  onCancelPendingOcr: () => void;
  onResubmitCleanAddress: () => void;
}

export function OnboardingStepDocuments({
  locale,
  activeCase,
  fullName,
  documentMatrix,
  busy,
  ocrProgress,
  pendingOcr,
  onManualFileSelect,
  onUpdatePendingField,
  onConfirmPendingOcr,
  onCancelPendingOcr,
  onResubmitCleanAddress,
}: Props) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-slate-950/50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-300">
          {locale === "pt"
            ? "OCR real no navegador (Tesseract.js · Apache-2.0) sem fabricar dados em imagens ilegíveis. Baixe 1 das imagens sintéticas de teste abaixo e faça upload para testar ao vivo:"
            : "Real in-browser OCR (Tesseract.js · Apache-2.0) — never fabricates fields on illegible images. Download a synthetic test image below and upload it to test live:"}
        </p>
        <div className="flex shrink-0 flex-wrap gap-2">
          <a
            href="/samples/FICTICIO-comprovante-legivel.png"
            download
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
          >
            <Download className="h-3 w-3" />
            <span>{locale === "pt" ? "PNG Legível" : "Legible PNG"}</span>
          </a>
          <a
            href="/samples/FICTICIO-comprovante-cortado.png"
            download
            className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
          >
            <Download className="h-3 w-3" />
            <span>{locale === "pt" ? "PNG Cortado" : "Cropped PNG"}</span>
          </a>
        </div>
      </div>

      {ocrProgress !== null && (
        <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-3.5 text-xs text-cyan-100">
          <div className="flex items-center justify-between font-mono">
            <span>
              {locale === "pt"
                ? "Executando OCR no navegador (Tesseract.js)..."
                : "Running in-browser OCR (Tesseract.js)..."}
            </span>
            <span>{ocrProgress}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-cyan-400 transition-all"
              style={{ width: `${ocrProgress}%` }}
            />
          </div>
        </div>
      )}

      {pendingOcr && (
        <div
          className={`rounded-xl border p-4 ${
            pendingOcr.legible
              ? "border-emerald-400/40 bg-emerald-500/[0.08]"
              : "border-rose-500/45 bg-rose-500/[0.08]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-white">
              {!pendingOcr.legible && <AlertTriangle className="h-4 w-4 text-rose-400" />}
              <span>
                {pendingOcr.legible
                  ? locale === "pt"
                    ? `Confirme os campos lidos por OCR (${pendingOcr.engine} · ${Math.round(pendingOcr.confidence * 100)}%)`
                    : `Confirm OCR-extracted fields (${pendingOcr.engine} · ${Math.round(pendingOcr.confidence * 100)}%)`
                  : locale === "pt"
                    ? `Imagem ilegível ou cortada detectada pelo OCR (${Math.round(pendingOcr.confidence * 100)}%) — nenhum dado foi inventado`
                    : `Illegible or cropped image detected by OCR (${Math.round(pendingOcr.confidence * 100)}%) — zero data fabricated`}
              </span>
            </p>
            <span className="font-mono text-[10px] text-slate-300">{pendingOcr.fileName}</span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-slate-400">{pendingOcr.rawTextSnippet}</p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {pendingOcr.fields.map((field, i) => (
              <div key={field.key}>
                <label className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>{locale === "pt" ? field.labelPt : field.labelEn}</span>
                  <span
                    className={`font-mono text-[10px] ${
                      field.detectedFromText ? "text-emerald-300" : "text-rose-300"
                    }`}
                  >
                    {field.detectedFromText
                      ? locale === "pt"
                        ? "lido do texto"
                        : "detected"
                      : locale === "pt"
                        ? "não encontrado"
                        : "not detected"}
                  </span>
                </label>
                <input
                  type="text"
                  value={field.value}
                  placeholder={locale === "pt" ? "Não legível na imagem" : "Not readable in image"}
                  onChange={(e) => onUpdatePendingField(i, e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onConfirmPendingOcr}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                pendingOcr.legible
                  ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                  : "bg-rose-500 text-white hover:bg-rose-400"
              }`}
            >
              {pendingOcr.legible
                ? locale === "pt"
                  ? "Confirmar leitura OCR e salvar versão"
                  : "Confirm OCR reading & save version"
                : locale === "pt"
                  ? "Registrar tentativa rejeitada no histórico"
                  : "Log rejected attempt in Vault history"}
            </button>
            <button
              type="button"
              onClick={onCancelPendingOcr}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
            >
              {locale === "pt" ? "Cancelar" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {activeCase.documents.map((doc) => {
          const latest = doc.versions[doc.versions.length - 1];
          const req = documentMatrix.find((m) => m.category === doc.category);
          return (
            <div
              key={doc.documentId}
              className={`rounded-xl border p-4 ${
                latest.status === "rejected"
                  ? "border-rose-500/40 bg-rose-500/[0.06]"
                  : "border-white/10 bg-white/[0.02]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-white">{req?.title[locale]}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{req?.purposeOneLine[locale]}</p>
                </div>
                <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-200">
                  v{latest.version}
                </span>
              </div>

              <div className="mt-3">
                <SyntheticDocPreview
                  kind={latest.syntheticPreviewKind}
                  fileName={latest.fileName}
                  fullName={fullName}
                  locale={locale}
                />
              </div>

              <div className="mt-3 space-y-1.5">
                {latest.extractedFields.map((f) => (
                  <div
                    key={f.key}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="text-slate-400">{f.label[locale]}:</span>
                    <span
                      className={`truncate font-medium ${
                        f.matchesForm ? "text-emerald-300" : "text-amber-300"
                      }`}
                    >
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/10">
                  <FileUp className="h-3.5 w-3.5" />
                  <span>{locale === "pt" ? "Enviar nova versão" : "Upload new version"}</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    className="sr-only"
                    onChange={(e) => onManualFileSelect(doc.category, e.target.files?.[0])}
                  />
                </label>
                {latest.status === "rejected" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onResubmitCleanAddress}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    {locale === "pt" ? "Simular v2 legível" : "Simulate clean v2"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
