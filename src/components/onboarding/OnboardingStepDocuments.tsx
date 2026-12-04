"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  Download,
  FileUp,
  Paperclip,
} from "lucide-react";
import type {
  DivergenceExplanationKind,
  DocumentCategory,
  DocumentRequirement,
  InvestorCase,
  Locale,
} from "@/domain/onboarding/types";
import { DOC_STATUS_LABELS } from "@/domain/onboarding/labels";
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
  previewDataUrl?: string | null;
}

interface Props {
  locale: Locale;
  activeCase: InvestorCase;
  fullName: string;
  documentMatrix: DocumentRequirement[];
  busy: boolean;
  ocrProgress: number | null;
  pendingOcr: PendingOcrDraft | null;
  onOpenCaptureModal: (category: DocumentCategory) => void;
  onUpdatePendingField: (index: number, value: string) => void;
  onConfirmPendingOcr: () => void;
  onCancelPendingOcr: () => void;
  onResubmitCleanAddress: () => void;
  onSaveDivergenceExplanation: (
    payload: {
      kind: DivergenceExplanationKind;
      note: string;
      attachmentName?: string;
    } | null,
  ) => Promise<void>;
  onJumpToAddressStep: () => void;
}

export function OnboardingStepDocuments({
  locale,
  activeCase,
  fullName,
  documentMatrix,
  busy,
  ocrProgress,
  pendingOcr,
  onOpenCaptureModal,
  onUpdatePendingField,
  onConfirmPendingOcr,
  onCancelPendingOcr,
  onResubmitCleanAddress,
  onSaveDivergenceExplanation,
  onJumpToAddressStep,
}: Props) {
  const isPt = locale === "pt";
  const [divChoice, setDivChoice] = useState<"two_residences" | "moved_recently" | "wrong">(
    activeCase.divergenceExplanation?.kind ?? "two_residences",
  );
  const [divNote, setDivNote] = useState(activeCase.divergenceExplanation?.note ?? "");
  const [divAttachment, setDivAttachment] = useState<string | undefined>(
    activeCase.divergenceExplanation?.attachmentName,
  );
  const [savingExplanation, setSavingExplanation] = useState(false);

  // Bug #11: sync local divergence state whenever profile or saved explanation changes
  useEffect(() => {
    setDivChoice(activeCase.divergenceExplanation?.kind ?? "two_residences");
    setDivNote(activeCase.divergenceExplanation?.note ?? "");
    setDivAttachment(activeCase.divergenceExplanation?.attachmentName);
  }, [activeCase.profileId, activeCase.divergenceExplanation]);

  const openRequests = (activeCase.resubmissionRequests ?? []).filter((r) => !r.resolved);

  async function handleSendExplanation() {
    if (divChoice === "wrong") {
      onJumpToAddressStep();
      return;
    }
    setSavingExplanation(true);
    try {
      await onSaveDivergenceExplanation({
        kind: divChoice,
        note: divNote,
        attachmentName: divAttachment,
      });
    } finally {
      setSavingExplanation(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Compact OCR capability bar + 2 downloadable synthetic PNG test images */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] px-3.5 py-2.5 text-xs">
        <span className="text-[var(--vp-text-muted)]">
          {isPt
            ? "Leitura OCR real no navegador (Tesseract.js · Apache-2.0). Cada envio cria nova versão preservando o histórico."
            : "Real in-browser OCR (Tesseract.js · Apache-2.0). Each upload creates a new version preserving history."}
        </span>
        <div className="flex flex-wrap gap-2">
          <a
            href="/samples/FICTICIO-comprovante-legivel.png"
            download
            className="inline-flex items-center gap-1 rounded-md border border-[var(--vp-border-strong)] px-2 py-1 text-[11px] font-medium text-[var(--vp-accent-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.04)]"
          >
            <Download className="h-3 w-3" />
            <span>{isPt ? "PNG Legível" : "Legible PNG"}</span>
          </a>
          <a
            href="/samples/FICTICIO-comprovante-cortado.png"
            download
            className="inline-flex items-center gap-1 rounded-md border border-[var(--vp-border-strong)] px-2 py-1 text-[11px] font-medium text-[var(--vp-danger)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.04)]"
          >
            <Download className="h-3 w-3" />
            <span>{isPt ? "PNG Cortado" : "Cropped PNG"}</span>
          </a>
        </div>
      </div>

      {ocrProgress !== null && (
        <div className="rounded-xl border border-[var(--vp-border-strong)] bg-[var(--vp-bg)] p-3.5 text-xs">
          <div className="flex items-center justify-between font-mono text-[var(--vp-text-secondary)]">
            <span>
              {isPt
                ? "Executando OCR no navegador (Tesseract.js)…"
                : "Running in-browser OCR (Tesseract.js)…"}
            </span>
            <span>{ocrProgress}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[rgba(var(--vp-ink-rgb),0.08)]">
            <div
              className="h-full bg-[var(--vp-accent)] transition-all"
              style={{ width: `${ocrProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Honest OCR Review Panel */}
      {pendingOcr && (
        <div
          className={`rounded-xl border p-4 ${
            pendingOcr.legible
              ? "border-emerald-500/35 bg-[var(--vp-accent-soft)]"
              : "border-rose-500/35 bg-[var(--vp-danger-soft)]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--vp-text)]">
              {!pendingOcr.legible && (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--vp-danger)]" />
              )}
              <span>
                {pendingOcr.legible
                  ? isPt
                    ? `Confira o que lemos no arquivo (${pendingOcr.engine} · ${Math.round(pendingOcr.confidence * 100)}%)`
                    : `Check what we read from the file (${pendingOcr.engine} · ${Math.round(pendingOcr.confidence * 100)}%)`
                  : isPt
                    ? `Imagem ilegível ou cortada detectada (${Math.round(pendingOcr.confidence * 100)}%) — nenhum dado foi fabricado`
                    : `Illegible or cropped image detected (${Math.round(pendingOcr.confidence * 100)}%) — zero data fabricated`}
              </span>
            </p>
            <span className="font-mono text-[11px] text-[var(--vp-text-muted)]">
              {pendingOcr.fileName}
            </span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-[var(--vp-text-faint)]">
            {pendingOcr.rawTextSnippet}
          </p>

          {pendingOcr.previewDataUrl && (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-[var(--vp-border)] bg-[var(--vp-surface)] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pendingOcr.previewDataUrl}
                alt={pendingOcr.fileName}
                data-testid="pending-ocr-thumbnail"
                className="h-16 w-24 shrink-0 rounded object-cover"
              />
              <div className="min-w-0 flex-1 text-xs text-[var(--vp-text-muted)]">
                <p className="truncate font-mono font-medium text-[var(--vp-text)]">
                  {pendingOcr.fileName}
                </p>
                <p className="mt-0.5 text-[11px]">
                  {isPt
                    ? "Miniatura real gerada apenas no navegador (nunca enviada no cabeçalho de sessão)."
                    : "Real preview generated locally in browser only (never sent in session state headers)."}
                </p>
              </div>
            </div>
          )}

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {pendingOcr.fields.map((field, idx) => (
              <div key={field.key} className="flex flex-col gap-1">
                <label className="flex items-center justify-between text-xs text-[var(--vp-text-secondary)]">
                  <span>{isPt ? field.labelPt : field.labelEn}</span>
                  <span
                    className="font-mono text-[10px]"
                    style={{
                      color: field.detectedFromText ? "var(--vp-accent-text)" : "var(--vp-danger)",
                    }}
                  >
                    {field.detectedFromText
                      ? isPt
                        ? "lido do texto"
                        : "detected"
                      : isPt
                        ? "não encontrado"
                        : "not detected"}
                  </span>
                </label>
                <input
                  type="text"
                  value={field.value}
                  placeholder={isPt ? "Não legível na imagem" : "Not readable in image"}
                  onChange={(e) => onUpdatePendingField(idx, e.target.value)}
                  className="h-9 w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-input-bg)] px-2.5 text-xs text-[var(--vp-text)] focus:border-[var(--vp-accent)] focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onConfirmPendingOcr}
              className="h-9 rounded-lg bg-[var(--vp-accent)] px-3.5 text-xs font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)] disabled:opacity-50"
            >
              {pendingOcr.legible
                ? isPt
                  ? "Confirmar e salvar"
                  : "Confirm and save"
                : isPt
                  ? "Registrar tentativa rejeitada no Cofre"
                  : "Log rejected attempt in Vault"}
            </button>
            <button
              type="button"
              onClick={onCancelPendingOcr}
              className="h-9 rounded-lg border border-[var(--vp-border-strong)] bg-transparent px-3 text-xs font-medium text-[var(--vp-text-secondary)] transition hover:text-[var(--vp-text)]"
            >
              {isPt ? "Cancelar" : "Cancel"}
            </button>
          </div>
        </div>
      )}

      {/* Minimalist Document Rows */}
      <div className="flex flex-col divide-y divide-[var(--vp-border)] rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)]">
        {activeCase.documents.map((doc) => {
          const latest = doc.versions[doc.versions.length - 1];
          const req = documentMatrix.find((m) => m.category === doc.category);
          const analystReq = openRequests.find((r) => r.category === doc.category);
          const isMissing = !latest;
          const isRejected = latest?.status === "rejected";
          const mismatchedField =
            latest?.status === "ocr_verified"
              ? latest.extractedFields.find((f) => !f.matchesForm)
              : undefined;
          const isDivergentAddress = doc.category === "proof_of_address" && Boolean(mismatchedField);

          const statusDotColor = isRejected
            ? "var(--vp-danger)"
            : isMissing || isDivergentAddress || analystReq
              ? "var(--vp-warn)"
              : "var(--vp-accent)";

          const statusText = isMissing
            ? DOC_STATUS_LABELS.missing[locale]
            : isDivergentAddress
              ? isPt
                ? "Divergente"
                : "Mismatch"
              : DOC_STATUS_LABELS[latest.status][locale];

          return (
            <div key={doc.documentId} className="flex flex-col gap-3 p-4">
              {/* Row Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-[200px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-[var(--vp-text)]">
                      {req?.title[locale]}
                    </span>
                    <span className="font-mono text-xs text-[var(--vp-text-faint)]">
                      {latest ? `v${latest.version}` : "v0"}
                    </span>
                    <span className="inline-flex h-5 items-center gap-1.5 rounded-full border border-[var(--vp-border)] bg-[var(--vp-surface)] px-2 text-[11px] font-medium text-[var(--vp-text-secondary)]">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: statusDotColor }}
                      />
                      <span>{statusText}</span>
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--vp-text-muted)]">
                    {req?.purposeOneLine[locale]}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid={`open-capture-${doc.category}`}
                    disabled={busy}
                    onClick={() => onOpenCaptureModal(doc.category)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition disabled:opacity-50 ${
                      isMissing
                        ? "bg-[var(--vp-accent)] font-semibold text-[var(--vp-accent-fg)] hover:bg-[var(--vp-accent-hover)]"
                        : "border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] text-[var(--vp-text)] hover:bg-[rgba(var(--vp-ink-rgb),0.05)]"
                    }`}
                  >
                    <Camera className={`h-3.5 w-3.5 ${isMissing ? "" : "text-[var(--vp-text-muted)]"}`} />
                    <span>
                      {isMissing
                        ? isPt
                          ? "Enviar arquivo"
                          : "Upload file"
                        : isRejected || analystReq
                          ? isPt
                            ? "Enviar novo arquivo"
                            : "Upload new file"
                          : isPt
                            ? "Substituir"
                            : "Replace"}
                    </span>
                  </button>

                  {isRejected && doc.category === "proof_of_address" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onResubmitCleanAddress}
                      className="h-8 rounded-lg bg-[var(--vp-accent)] px-3 text-xs font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)] disabled:opacity-50"
                    >
                      {isPt ? "Simular v2 legível" : "Simulate clean v2"}
                    </button>
                  )}
                </div>
              </div>

              {/* Open Analyst Request Callout */}
              {analystReq && (
                <div
                  data-testid={`analyst-request-banner-${doc.category}`}
                  className="flex flex-wrap items-start justify-between gap-2.5 rounded-lg border border-amber-500/30 bg-[var(--vp-warn-soft)] px-3.5 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[var(--vp-text)]">
                      {isPt ? "O analista pediu um novo envio" : "The analyst asked for a new upload"} ·{" "}
                      {analystReq.reasonLabel[locale]}
                    </p>
                    <p className="text-[var(--vp-warn-text)]">{analystReq.message}</p>
                  </div>
                </div>
              )}

              {/* Compact Synthetic/Local Preview + Extracted OCR Fields (or Missing Placeholder) */}
              {latest ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <SyntheticDocPreview
                    kind={latest.syntheticPreviewKind}
                    fileName={latest.fileName}
                    fullName={fullName}
                    locale={locale}
                    versionId={latest.versionId}
                  />
                  <div className="flex flex-col justify-center gap-1.5">
                    {latest.extractedFields.map((f) => (
                      <div
                        key={f.key}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--vp-border)] bg-[var(--vp-surface)] px-2.5 py-1.5 text-xs"
                      >
                        <span className="text-[var(--vp-text-faint)]">{f.label[locale]}</span>
                        <span
                          className="break-words text-right font-medium"
                          style={{
                            color: f.matchesForm ? "var(--vp-text-secondary)" : "var(--vp-warn)",
                          }}
                        >
                          {f.valueLocalized?.[locale] ?? f.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-[var(--vp-border-strong)] bg-[var(--vp-surface)] px-3.5 py-3 text-xs text-[var(--vp-text-muted)]">
                  <FileUp className="h-4 w-4 shrink-0 text-[var(--vp-text-faint)]" />
                  <span>
                    {doc.category === "contract"
                      ? isPt
                        ? "Gerado automaticamente quando você confirmar os Termos & W-8BEN na Etapa 5 (ou envie um arquivo agora)."
                        : "Automatically generated once you confirm Terms & W-8BEN on Step 5 (or upload a file now)."
                      : isPt
                        ? "Nenhum arquivo enviado ainda. Clique em \"Enviar arquivo\" para rodar o OCR local ou simular foto."
                        : "No file uploaded yet. Click \"Upload file\" to run local OCR or simulate a phone capture."}
                  </span>
                </div>
              )}

              {/* Structured Divergence Explanation Flow (TESTE-003 RJ x MG) */}
              {isDivergentAddress && !activeCase.divergenceExplanation && (
                <div
                  data-testid="divergence-explanation-card"
                  className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-[var(--vp-warn-soft)] p-4"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vp-warn)]" />
                    <div className="text-xs leading-relaxed">
                      <p className="font-semibold text-[var(--vp-text)]">
                        {isPt
                          ? `Este comprovante mostra ${mismatchedField?.value}, mas você informou ${activeCase.form.street}, ${activeCase.form.city} - ${activeCase.form.state}.`
                          : `This bill shows ${mismatchedField?.value}, while you entered ${activeCase.form.street}, ${activeCase.form.city} - ${activeCase.form.state}.`}
                      </p>
                      <p className="mt-0.5 text-[var(--vp-text-muted)]">
                        {isPt
                          ? "Por que os endereços são diferentes?"
                          : "Why are the addresses different?"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {(
                      [
                        [
                          "two_residences",
                          isPt ? "Tenho duas residências" : "I have two residences",
                        ],
                        [
                          "moved_recently",
                          isPt ? "Mudei recentemente" : "I moved recently",
                        ],
                        [
                          "wrong",
                          isPt
                            ? "O endereço da ficha está errado"
                            : "The address I entered is wrong",
                        ],
                      ] as const
                    ).map(([value, label]) => (
                      <label
                        key={value}
                        className="flex cursor-pointer items-center gap-2 text-xs text-[var(--vp-text)]"
                      >
                        <input
                          type="radio"
                          name="vp-divergence-reason"
                          checked={divChoice === value}
                          onChange={() => setDivChoice(value)}
                          className="h-3.5 w-3.5 accent-[var(--vp-accent)]"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>

                  {divChoice !== "wrong" ? (
                    <div className="flex flex-col gap-2.5">
                      <textarea
                        rows={2}
                        value={divNote}
                        onChange={(e) => setDivNote(e.target.value)}
                        placeholder={
                          isPt
                            ? "Explique em poucas palavras (opcional)"
                            : "Explain briefly (optional)"
                        }
                        className="w-full rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] px-3 py-2 text-xs text-[var(--vp-text)] focus:border-[var(--vp-accent)] focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-[var(--vp-surface)] px-2.5 text-xs text-[var(--vp-text-secondary)] hover:text-[var(--vp-text)]">
                          <Paperclip className="h-3.5 w-3.5" />
                          <span>
                            {divAttachment
                              ? divAttachment
                              : isPt
                                ? "Anexar comprovante adicional"
                                : "Attach extra proof"}
                          </span>
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                            className="sr-only"
                            onChange={(e) => {
                              const fl = e.target.files?.[0];
                              if (fl) {
                                setDivAttachment(
                                  fl.name.startsWith("FICTICIO") ? fl.name : `FICTICIO_${fl.name}`,
                                );
                              }
                            }}
                          />
                        </label>

                        <button
                          type="button"
                          disabled={savingExplanation}
                          onClick={() => void handleSendExplanation()}
                          className="h-8 rounded-lg bg-[var(--vp-accent)] px-3 text-xs font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)] disabled:opacity-50"
                        >
                          {isPt ? "Enviar justificativa" : "Send explanation"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <button
                        type="button"
                        onClick={onJumpToAddressStep}
                        className="h-8 rounded-lg bg-[var(--vp-accent)] px-3 text-xs font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)]"
                      >
                        {isPt ? "Corrigir endereço" : "Fix address"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Sent Explanation Summary */}
              {isDivergentAddress && activeCase.divergenceExplanation && (
                <div
                  data-testid="divergence-explanation-sent"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-[var(--vp-accent-soft)] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-start gap-2 text-[var(--vp-text)]">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vp-accent)]" />
                    <span>
                      <strong>
                        {isPt
                          ? "Justificativa enviada ao analista:"
                          : "Explanation sent to the analyst:"}
                      </strong>{" "}
                      {activeCase.divergenceExplanation.kind === "two_residences"
                        ? isPt
                          ? "Tenho duas residências"
                          : "I have two residences"
                        : isPt
                          ? "Mudei recentemente"
                          : "I moved recently"}
                      {activeCase.divergenceExplanation.note
                        ? ` — ${activeCase.divergenceExplanation.note}`
                        : ""}
                      {activeCase.divergenceExplanation.attachmentName
                        ? ` · ${activeCase.divergenceExplanation.attachmentName}`
                        : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSaveDivergenceExplanation(null)}
                    className="text-xs font-medium text-[var(--vp-accent-text)] hover:underline"
                  >
                    {isPt ? "Editar" : "Edit"}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
