"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Cloud, Mail } from "lucide-react";
import type {
  DivergenceExplanationKind,
  DocumentCategory,
  DocumentRequirement,
  InvestorCase,
  InvestorFormData,
  LegalGlossaryTerm,
  Locale,
} from "@/domain/onboarding/types";
import { CATEGORY_LABELS } from "@/domain/onboarding/labels";
import { validateInvestorForm } from "@/domain/onboarding/validators";
import { runBrowserOcr, type BrowserOcrDraftField } from "@/infrastructure/browser-ocr";
import {
  createClientImageThumbnail,
  saveLocalDocThumbnail,
} from "@/infrastructure/local-doc-preview";
import type ptDict from "@/messages/pt.json";
import type { AppPageKey } from "./shell/types";
import { OnboardingStepperHeader } from "./onboarding/OnboardingStepperHeader";
import { OnboardingStepIdentity } from "./onboarding/OnboardingStepIdentity";
import { OnboardingStepDocuments, type PendingOcrDraft } from "./onboarding/OnboardingStepDocuments";
import {
  OnboardingStepProfileTerms,
  type W8QuizOptionId,
} from "./onboarding/OnboardingStepProfileTerms";
import { OnboardingStepReview } from "./onboarding/OnboardingStepReview";
import { TransparencySidebar } from "./onboarding/TransparencySidebar";
import { DocumentCaptureModal } from "./onboarding/DocumentCaptureModal";
import { ResumeLaterModal } from "./onboarding/ResumeLaterModal";
import { DataDocumentMatrixModal } from "./onboarding/DataDocumentMatrixModal";

type Dict = typeof ptDict;

const STEP_DESCRIPTIONS: Record<Locale, string[]> = {
  pt: [
    "Seus dados pessoais, como aparecem no documento oficial.",
    "Seu endereço define a jurisdição fiscal e é conferido com o comprovante.",
    "Lemos os arquivos automaticamente no navegador. Você confirma o que foi lido.",
    "Exigência global de prevenção à lavagem de dinheiro. Leva menos de um minuto.",
    "Cláusulas originais em inglês com explicação simples em português. O texto legal não é alterado.",
    "Confira tudo antes de enviar. Altere qualquer bloco sem perder o restante.",
  ],
  en: [
    "Your personal details, as they appear on your official ID.",
    "Your address sets your tax jurisdiction and is cross-checked against your bill.",
    "We read your files automatically in the browser. You confirm what was extracted.",
    "Global anti-money-laundering requirement. Takes under a minute.",
    "Original English clauses with plain-language explanations alongside. Legal text is never altered.",
    "Check everything before submitting. Edit any section without losing the rest.",
  ],
};

interface Props {
  locale: Locale;
  dict: Dict;
  activeCase: InvestorCase;
  documentMatrix: DocumentRequirement[];
  legalGlossary: LegalGlossaryTerm[];
  externalStepRequest?: { step: number; nonce: number } | null;
  onSaveProgress: (payload: {
    draft?: boolean;
    form?: InvestorFormData;
    currentStep?: number;
    activeUserSeconds?: number;
    submit?: boolean;
    resumeEmailSentTo?: string;
    divergenceExplanation?: {
      kind: DivergenceExplanationKind;
      note: string;
      attachmentName?: string;
    } | null;
  }) => Promise<void>;
  onUploadDocument: (input: {
    category: DocumentCategory;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    simulateGoodQuality: boolean;
    ocrEngine?: "tesseract.js" | "synthetic_fallback";
    ocrConfidence?: number;
    ocrFields?: BrowserOcrDraftField[];
  }) => Promise<string | null>;
  onNavigatePage: (page: AppPageKey) => void;
}

export function OnboardingFlow({
  locale,
  dict,
  activeCase,
  documentMatrix,
  legalGlossary,
  externalStepRequest = null,
  onSaveProgress,
  onUploadDocument,
  onNavigatePage,
}: Props) {
  const isPt = locale === "pt";
  const [step, setStep] = useState<number>(activeCase.currentStep || 1);
  const [form, setForm] = useState<InvestorFormData>(activeCase.form);
  const [activeSeconds, setActiveSeconds] = useState<number>(activeCase.metrics.activeUserSeconds);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [pendingOcr, setPendingOcr] = useState<PendingOcrDraft | null>(null);
  const [captureCategory, setCaptureCategory] = useState<DocumentCategory | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [fromReview, setFromReview] = useState(false);
  const [submittedNow, setSubmittedNow] = useState(false);
  const [isNarrow, setIsNarrow] = useState(false);
  const [mobileSub, setMobileSub] = useState(0);
  const [liveTimedRun, setLiveTimedRun] = useState(false);
  const [w8QuizChoice, setW8QuizChoice] = useState<W8QuizOptionId | null>(() =>
    activeCase.form.understoodEnglishTerms ? "tax_non_us" : null,
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    setForm(activeCase.form);
    setStep(activeCase.currentStep || 1);
    setActiveSeconds(activeCase.metrics.activeUserSeconds);
    setW8QuizChoice(activeCase.form.understoodEnglishTerms ? "tax_non_us" : null);
    // Only reset local step/form/quiz when switching profile or after a full session reset (startedAt changes),
    // never on intermediate uploads/explanations so users stay put on Step 3 after uploading a document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCase.profileId, activeCase.metrics.startedAt]);

  useEffect(() => {
    if (!externalStepRequest) return;
    const clamped = Math.min(6, Math.max(1, externalStepRequest.step));
    setStep(clamped);
    setMobileSub(0);
    setFromReview(false);
    setStepError(null);
  }, [externalStepRequest]);

  useEffect(() => {
    setFeedback(null);
    setStepError(null);
    setPendingOcr(null);
    setCaptureCategory(null);
    setCaptureError(null);
    setFromReview(false);
    setSubmittedNow(false);
    setMobileSub(0);
    setLiveTimedRun(activeCase.code === "TESTE-004");
  }, [activeCase.profileId, activeCase.code]);

  useEffect(() => {
    if (activeCase.status === "approved" || activeCase.status === "rejected") return;
    const timer = setInterval(() => setActiveSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, [activeCase.status, activeCase.profileId]);

  const issues = useMemo(() => validateInvestorForm(form), [form]);

  const rejectedAddressDoc = useMemo(() => {
    const doc = activeCase.documents.find((d) => d.category === "proof_of_address");
    const latest = doc?.versions[doc.versions.length - 1];
    return latest?.status === "rejected" ? latest : null;
  }, [activeCase.documents]);

  const anyRejectedEntry = useMemo(() => {
    for (const doc of activeCase.documents) {
      const latest = doc.versions[doc.versions.length - 1];
      if (latest?.status === "rejected") {
        return { category: doc.category, version: latest };
      }
    }
    return null;
  }, [activeCase.documents]);

  const missingRequiredDocs = useMemo(() => {
    return activeCase.documents.filter(
      (d) =>
        d.versions.length === 0 &&
        !(d.category === "contract" && form.acceptedTerms && form.understoodEnglishTerms),
    );
  }, [activeCase.documents, form.acceptedTerms, form.understoodEnglishTerms]);

  const openAnalystRequests = useMemo(
    () => (activeCase.resubmissionRequests ?? []).filter((r) => !r.resolved),
    [activeCase.resubmissionRequests],
  );
  const hasOpenAnalystRequest = openAnalystRequests.length > 0;

  const narrowSplitActive = isNarrow && (step === 1 || step === 2) && !fromReview;

  const submitBlocker = useMemo(() => {
    if (!form.acceptedTerms || !form.understoodEnglishTerms) {
      return isPt
        ? "Para enviar, aceite os termos na etapa 5."
        : "To submit, accept the terms on step 5.";
    }
    if (issues.length > 0) {
      return isPt
        ? `Há ${issues.length} campo(s) com erro — corrija antes de enviar.`
        : `There are ${issues.length} field error(s) — fix them before submitting.`;
    }
    if (anyRejectedEntry) {
      return isPt
        ? `Reenvie o documento rejeitado (${CATEGORY_LABELS[anyRejectedEntry.category].pt}) na etapa 3 antes de enviar.`
        : `Re-upload the rejected document (${CATEGORY_LABELS[anyRejectedEntry.category].en}) on step 3 before submitting.`;
    }
    if (hasOpenAnalystRequest) {
      const cats = openAnalystRequests.map((r) => CATEGORY_LABELS[r.category][locale]).join(", ");
      return isPt
        ? `Há pedido de reenvio aberto pelo analista (${cats}) — envie nova versão na etapa 3.`
        : `Open analyst re-upload request (${cats}) — upload a new version on step 3.`;
    }
    if (missingRequiredDocs.length > 0) {
      const cats = missingRequiredDocs.map((d) => CATEGORY_LABELS[d.category][locale]).join(", ");
      return isPt
        ? `Envie os documentos obrigatórios pendentes (${cats}) na etapa 3.`
        : `Upload the missing required documents (${cats}) on step 3.`;
    }
    return null;
  }, [
    form.acceptedTerms,
    form.understoodEnglishTerms,
    issues.length,
    anyRejectedEntry,
    hasOpenAnalystRequest,
    openAnalystRequests,
    missingRequiredDocs,
    isPt,
    locale,
  ]);

  function scrollStepIntoView() {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function getCurrentStepBlockingIssues() {
    if (step === 1) {
      if (narrowSplitActive) {
        const subFields: Array<Array<keyof InvestorFormData>> = [
          ["fullName"],
          ["cpf", "birthDate"],
          ["email"],
        ];
        const activeFields = subFields[mobileSub] ?? [];
        return issues.filter((i) => activeFields.includes(i.field as keyof InvestorFormData));
      }
      return issues.filter((i) =>
        ["fullName", "cpf", "birthDate", "email"].includes(i.field),
      );
    }
    if (step === 2) {
      if (narrowSplitActive) {
        if (mobileSub === 0) return issues.filter((i) => i.field === "cep");
        if (mobileSub === 1) {
          return form.street.trim().length < 5
            ? issues.filter((i) => i.field === "street")
            : [];
        }
        return issues.filter((i) => i.field === "street");
      }
      return issues.filter((i) => ["cep", "street"].includes(i.field));
    }
    if (step === 4) {
      return issues.filter((i) => i.field === "estimatedInitialDepositUsd");
    }
    return [];
  }

  async function goToStep(nextStep: number, options?: { fromReviewEdit?: boolean; sub?: number }) {
    setStep(nextStep);
    setMobileSub(options?.sub ?? 0);
    setFromReview(Boolean(options?.fromReviewEdit));
    setSubmittedNow(false);
    setFeedback(null);
    setStepError(null);
    scrollStepIntoView();
    if (issues.length === 0) {
      await onSaveProgress({ form, currentStep: nextStep, activeUserSeconds: activeSeconds });
    } else if (activeCase.code === "TESTE-004") {
      await onSaveProgress({
        draft: true,
        form,
        currentStep: nextStep,
        activeUserSeconds: activeSeconds,
      });
    }
  }

  async function handleNext() {
    const blocking = getCurrentStepBlockingIssues();
    if (blocking.length > 0) {
      setStepError(
        isPt
          ? `Corrija ${blocking.length} campo(s) antes de avançar: ${blocking[0].message.pt}`
          : `Fix ${blocking.length} field(s) before continuing: ${blocking[0].message.en}`,
      );
      return;
    }
    setStepError(null);
    if (fromReview) {
      await goToStep(6);
      return;
    }
    if (narrowSplitActive && mobileSub < 2) {
      setMobileSub((prev) => prev + 1);
      scrollStepIntoView();
      return;
    }
    await goToStep(Math.min(6, step + 1));
  }

  async function handleBack() {
    if (narrowSplitActive && mobileSub > 0) {
      setMobileSub((prev) => prev - 1);
      scrollStepIntoView();
      return;
    }
    if (step > 1) {
      const prevStep = step - 1;
      const targetSub = isNarrow && (prevStep === 1 || prevStep === 2) ? 2 : 0;
      await goToStep(prevStep, { sub: targetSub });
    }
  }

  async function handleSubmitOnboarding() {
    if (submitBlocker) {
      setFeedback(submitBlocker);
      return;
    }
    setBusy(true);
    try {
      await onSaveProgress({
        form,
        currentStep: 6,
        activeUserSeconds: activeSeconds,
        submit: true,
      });
      setSubmittedNow(true);
    } finally {
      setBusy(false);
    }
  }

  async function handleResubmitCleanAddress() {
    setBusy(true);
    try {
      await onUploadDocument({
        category: "proof_of_address",
        fileName: `FICTICIO_ComprovanteCompleto_${activeCase.code}_v2.pdf`,
        mimeType: "application/pdf",
        sizeBytes: 285_400,
        simulateGoodQuality: true,
      });
      setFeedback(
        isPt
          ? "Comprovante v2 aceito pelo OCR! Todos os seus dados anteriores foram mantidos e o histórico v1 → v2 foi preservado no Cofre."
          : "Proof of address v2 accepted by OCR! All previous fields were preserved and v1 → v2 history is logged in the Vault.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleManualFileSelect(category: DocumentCategory, file: File) {
    setBusy(true);
    setCaptureError(null);
    setOcrProgress(5);
    try {
      const [result, previewDataUrl] = await Promise.all([
        runBrowserOcr(
          file,
          category,
          {
            fullName: form.fullName,
            cpf: form.cpf,
            street: `${form.street}, ${form.city} - ${form.state}`,
            cep: form.cep,
          },
          (pct) => setOcrProgress(pct),
        ),
        createClientImageThumbnail(file),
      ]);
      setCaptureCategory(null);
      setPendingOcr({
        category,
        fileName: file.name.startsWith("FICTICIO") ? file.name : `FICTICIO_${file.name}`,
        mimeType: file.type || "application/pdf",
        sizeBytes: Math.max(1024, file.size),
        engine: result.engine,
        confidence: result.confidence,
        legible: result.legible,
        rawTextSnippet: result.rawTextSnippet,
        fields: result.fields,
        previewDataUrl,
      });
    } catch {
      setCaptureError(
        isPt
          ? "Não foi possível processar o arquivo selecionado. Tente outro formato (PNG, JPG ou PDF)."
          : "Could not process the selected file. Try another format (PNG, JPG, or PDF).",
      );
    } finally {
      setOcrProgress(null);
      setBusy(false);
    }
  }

  async function handleSimulatePhonePhoto(category: DocumentCategory) {
    setBusy(true);
    try {
      await onUploadDocument({
        category,
        fileName: `FICTICIO_foto_celular_${category}_${activeCase.code}.jpg`,
        mimeType: "image/jpeg",
        sizeBytes: 312_000,
        simulateGoodQuality: true,
      });
      setCaptureCategory(null);
      setFeedback(
        isPt
          ? "Foto enviada pelo celular e validada! Nova versão registrada no histórico do Cofre."
          : "Phone photo uploaded and verified! New version logged in Vault history.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmPendingOcr() {
    if (!pendingOcr) return;
    setBusy(true);
    try {
      const hasPopulatedField = pendingOcr.fields.some((f) => f.value.trim().length >= 3);
      const isGoodQuality = pendingOcr.legible && hasPopulatedField;
      const versionId = await onUploadDocument({
        category: pendingOcr.category,
        fileName: pendingOcr.fileName,
        mimeType: pendingOcr.mimeType,
        sizeBytes: pendingOcr.sizeBytes,
        simulateGoodQuality: isGoodQuality,
        ocrEngine: pendingOcr.engine,
        ocrConfidence: pendingOcr.confidence,
        ocrFields: isGoodQuality
          ? pendingOcr.fields.filter((f) => f.value.trim().length > 0)
          : undefined,
      });
      if (versionId && pendingOcr.previewDataUrl) {
        saveLocalDocThumbnail(versionId, pendingOcr.previewDataUrl);
      }
      setFeedback(
        isGoodQuality
          ? isPt
            ? `Leitura OCR (${pendingOcr.engine}) confirmada e salva como nova versão no Cofre!`
            : `OCR extraction (${pendingOcr.engine}) confirmed and saved as a new Vault version!`
          : isPt
            ? "Imagem ilegível/cortada registrada no histórico do Cofre. Seus dados do formulário permanecem preservados."
            : "Illegible/cropped image logged to Vault history. All form fields remain preserved.",
      );
      setPendingOcr(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDivergenceExplanation(
    payload: {
      kind: DivergenceExplanationKind;
      note: string;
      attachmentName?: string;
    } | null,
  ) {
    await onSaveProgress({ divergenceExplanation: payload });
    if (payload) {
      setFeedback(
        isPt
          ? "Justificativa enviada ao analista e anexada ao parecer de compliance."
          : "Explanation sent to the analyst and attached to the compliance opinion.",
      );
    }
  }

  async function handleSendResumeLink(email: string) {
    await onSaveProgress({
      currentStep: step,
      activeUserSeconds: activeSeconds,
      resumeEmailSentTo: email,
    });
  }

  async function handleStartTimedRunFromZero() {
    setBusy(true);
    try {
      setLiveTimedRun(true);
      setActiveSeconds(0);
      setStep(1);
      setMobileSub(0);
      setFromReview(false);
      setSubmittedNow(false);
      setFeedback(null);
      scrollStepIntoView();
      await onSaveProgress({ currentStep: 1, activeUserSeconds: 0 });
    } finally {
      setBusy(false);
    }
  }

  const isFirstControl = step <= 1 && (!narrowSplitActive || mobileSub === 0);

  return (
    <div className="flex flex-col gap-5">
      <OnboardingStepperHeader
        locale={locale}
        dict={dict}
        step={step}
        activeSeconds={activeSeconds}
        simulatedReviewWaitSeconds={activeCase.metrics.simulatedReviewWaitSeconds}
        isLiveTimedRun={liveTimedRun}
        rejectedAddressDoc={rejectedAddressDoc}
        anyRejectedDoc={anyRejectedEntry?.version ?? null}
        hasOpenAnalystRequest={hasOpenAnalystRequest}
        busy={busy}
        onSelectStep={(s) => void goToStep(s)}
        onStartTimedRunFromZero={() => void handleStartTimedRunFromZero()}
        onResubmitCleanAddress={() => void handleResubmitCleanAddress()}
        onOpenDataMatrix={() => setMatrixOpen(true)}
      />

      {stepError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-[var(--vp-danger-soft)] px-4 py-3 text-[13px] text-[var(--vp-danger-text)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[var(--vp-danger)]" />
          <span>{stepError}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-[var(--vp-accent-soft)] px-4 py-3 text-[13px] text-[var(--vp-text)]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--vp-accent)]" />
            <span>{feedback}</span>
          </span>
          <button
            type="button"
            onClick={() => onNavigatePage("status")}
            className="text-xs font-semibold text-[var(--vp-accent-text)] hover:underline"
          >
            {isPt ? "Ver Acompanhamento →" : "View Application Status →"}
          </button>
        </div>
      )}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Main Step Card */}
        <section className="vp-card flex min-w-0 flex-1 flex-col">
          <div className="px-6 pt-6 sm:px-7">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[var(--vp-text)]">
              {step}. {dict.steps[step - 1]}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--vp-text-muted)]">
              {STEP_DESCRIPTIONS[locale][step - 1]}
            </p>
            {narrowSplitActive && (
              <p
                aria-live="polite"
                className="mt-2 font-mono text-xs text-[var(--vp-text-faint)]"
              >
                {isPt ? `Campo ${mobileSub + 1} de 3` : `Field ${mobileSub + 1} of 3`}
              </p>
            )}
          </div>

          <div className="px-6 pb-7 pt-5 sm:px-7">
            {(step === 1 || step === 2) && (
              <OnboardingStepIdentity
                key={activeCase.profileId}
                step={step}
                locale={locale}
                whyNeededLabel={dict.whyNeeded}
                form={form}
                issues={issues}
                mobileSubGroup={narrowSplitActive ? mobileSub : null}
                onChangeForm={setForm}
              />
            )}

            {step === 3 && (
              <OnboardingStepDocuments
                locale={locale}
                activeCase={activeCase}
                fullName={form.fullName}
                documentMatrix={documentMatrix}
                busy={busy}
                ocrProgress={ocrProgress}
                pendingOcr={pendingOcr}
                onOpenCaptureModal={(cat) => {
                  setCaptureError(null);
                  setCaptureCategory(cat);
                }}
                onUpdatePendingField={(idx, value) =>
                  setPendingOcr((prev) =>
                    prev
                      ? {
                          ...prev,
                          fields: prev.fields.map((f, i) => (i === idx ? { ...f, value } : f)),
                        }
                      : null,
                  )
                }
                onConfirmPendingOcr={() => void handleConfirmPendingOcr()}
                onCancelPendingOcr={() => setPendingOcr(null)}
                onResubmitCleanAddress={() => void handleResubmitCleanAddress()}
                onSaveDivergenceExplanation={handleSaveDivergenceExplanation}
                onJumpToAddressStep={() => void goToStep(2)}
              />
            )}

            {(step === 4 || step === 5) && (
              <OnboardingStepProfileTerms
                key={`${activeCase.profileId}:${activeCase.metrics.startedAt}`}
                step={step}
                locale={locale}
                whyNeededLabel={dict.whyNeeded}
                form={form}
                issues={issues}
                legalGlossary={legalGlossary}
                quizChoice={w8QuizChoice}
                onChangeQuizChoice={setW8QuizChoice}
                onChangeForm={setForm}
              />
            )}

            {step === 6 && (
              <OnboardingStepReview
                locale={locale}
                activeCase={activeCase}
                form={form}
                submittedNow={submittedNow}
                submitBlocker={submitBlocker}
                onEditFromReview={(target) => void goToStep(target, { fromReviewEdit: true })}
                onNavigatePage={onNavigatePage}
              />
            )}
          </div>

          {/* Step Footer Bar */}
          {!(step === 6 && submittedNow) && (
            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--vp-border)] px-6 py-3.5 sm:px-7">
              <button
                type="button"
                disabled={isFirstControl}
                onClick={() => void handleBack()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--vp-border-strong)] bg-transparent px-3 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.04)] disabled:cursor-default disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{dict.previous}</span>
              </button>

              <span className="hidden items-center gap-1.5 text-xs text-[var(--vp-text-faint)] sm:inline-flex">
                <Cloud className="h-3.5 w-3.5" />
                <span>{isPt ? "Salvo automaticamente" : "Saved automatically"}</span>
              </span>

              <button
                type="button"
                data-testid="open-resume-later"
                onClick={() => setResumeOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vp-text-muted)] transition hover:text-[var(--vp-text)]"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{isPt ? "Continuar depois" : "Finish later"}</span>
              </button>

              <div className="flex-1" />

              {fromReview ? (
                <button
                  type="button"
                  onClick={() => void handleNext()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--vp-accent)] px-4 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)]"
                >
                  <span>{isPt ? "Salvar e voltar à revisão" : "Save and return to review"}</span>
                </button>
              ) : step < 6 ? (
                <button
                  type="button"
                  onClick={() => void handleNext()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--vp-accent)] px-4 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)]"
                >
                  <span>{dict.next}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || Boolean(submitBlocker)}
                  onClick={() => void handleSubmitOnboarding()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--vp-accent)] px-4 text-[13px] font-semibold text-[var(--vp-accent-fg)] transition hover:bg-[var(--vp-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>{isPt ? "Enviar para análise" : "Submit for review"}</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Right Transparency Checks Rail */}
        <TransparencySidebar
          locale={locale}
          dict={dict}
          separation={activeCase.verificationSeparation}
        />
      </div>

      {/* Document Capture Modal (File + Real Tesseract.js OCR + Live Phone Resume QR) */}
      <DocumentCaptureModal
        open={captureCategory !== null}
        category={captureCategory}
        profileCode={activeCase.code}
        locale={locale}
        busy={busy}
        ocrProgress={ocrProgress}
        lastError={captureError}
        onClose={() => setCaptureCategory(null)}
        onPickFile={(cat, file) => void handleManualFileSelect(cat, file)}
        onSimulatePhonePhoto={(cat) => void handleSimulatePhonePhoto(cat)}
      />

      {/* Finish Later / Resume Link Modal */}
      <ResumeLaterModal
        open={resumeOpen}
        locale={locale}
        profileCode={activeCase.code}
        defaultEmail={form.email}
        currentStep={step}
        onClose={() => setResumeOpen(false)}
        onSendResumeLink={handleSendResumeLink}
      />

      {/* Full Data & Document Matrix Transparency Modal (D-4 Rubric) */}
      <DataDocumentMatrixModal
        open={matrixOpen}
        locale={locale}
        documentMatrix={documentMatrix}
        onClose={() => setMatrixOpen(false)}
      />
    </div>
  );
}
