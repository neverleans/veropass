"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import type {
  DocumentCategory,
  DocumentRequirement,
  InvestorCase,
  InvestorFormData,
  LegalGlossaryTerm,
  Locale,
} from "@/domain/onboarding/types";
import { validateInvestorForm } from "@/domain/onboarding/validators";
import { runBrowserOcr, type BrowserOcrDraftField } from "@/infrastructure/browser-ocr";
import type ptDict from "@/messages/pt.json";
import { OnboardingStepperHeader } from "./onboarding/OnboardingStepperHeader";
import { OnboardingStepIdentity } from "./onboarding/OnboardingStepIdentity";
import { OnboardingStepDocuments, type PendingOcrDraft } from "./onboarding/OnboardingStepDocuments";
import { OnboardingStepProfileTerms } from "./onboarding/OnboardingStepProfileTerms";
import { OnboardingStepReview } from "./onboarding/OnboardingStepReview";
import { TransparencySidebar } from "./onboarding/TransparencySidebar";

type Dict = typeof ptDict;

interface Props {
  locale: Locale;
  dict: Dict;
  activeCase: InvestorCase;
  documentMatrix: DocumentRequirement[];
  legalGlossary: LegalGlossaryTerm[];
  onSaveProgress: (payload: {
    form: InvestorFormData;
    currentStep: number;
    activeUserSeconds: number;
    submit?: boolean;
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
  }) => Promise<void>;
  onNavigateTab: (tab: "onboarding" | "vault" | "analyst" | "passport") => void;
}

export function OnboardingFlow({
  locale,
  dict,
  activeCase,
  documentMatrix,
  legalGlossary,
  onSaveProgress,
  onUploadDocument,
  onNavigateTab,
}: Props) {
  const [step, setStep] = useState<number>(activeCase.currentStep || 1);
  const [form, setForm] = useState<InvestorFormData>(activeCase.form);
  const [activeSeconds, setActiveSeconds] = useState<number>(activeCase.metrics.activeUserSeconds);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [pendingOcr, setPendingOcr] = useState<PendingOcrDraft | null>(null);

  useEffect(() => {
    setForm(activeCase.form);
    setStep(activeCase.currentStep || 1);
    setActiveSeconds(activeCase.metrics.activeUserSeconds);
  }, [activeCase.profileId, activeCase.metrics.lastSavedAt]);

  useEffect(() => {
    setFeedback(null);
    setPendingOcr(null);
  }, [activeCase.profileId]);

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

  async function goToStep(nextStep: number) {
    setStep(nextStep);
    setFeedback(null);
    if (issues.length === 0) {
      await onSaveProgress({ form, currentStep: nextStep, activeUserSeconds: activeSeconds });
    }
  }

  async function handleSubmitOnboarding() {
    if (issues.length > 0) {
      setFeedback(
        locale === "pt"
          ? "Corrija os campos sinalizados antes de enviar."
          : "Fix the highlighted fields before submitting.",
      );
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
      setFeedback(
        locale === "pt"
          ? "Cadastro enviado! Prossiga para o Painel do Analista (aba 3) para revisar o Parecer do Agente IA e registrar a decisão humana."
          : "Onboarding submitted! Continue to the Analyst Console (tab 3) to inspect the AI Risk Opinion and record the human decision.",
      );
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
        locale === "pt"
          ? "Comprovante v2 aceito pelo OCR! Todos os seus dados anteriores foram mantidos e o histórico v1 → v2 foi preservado no Cofre."
          : "Proof of address v2 accepted by OCR! All previous fields were preserved and v1 → v2 history is logged in the Vault.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleManualFileSelect(category: DocumentCategory, file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setOcrProgress(5);
    try {
      const result = await runBrowserOcr(
        file,
        category,
        {
          fullName: form.fullName,
          cpf: form.cpf,
          street: `${form.street}, ${form.city} - ${form.state}`,
          cep: form.cep,
        },
        (pct) => setOcrProgress(pct),
      );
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
      });
    } finally {
      setOcrProgress(null);
      setBusy(false);
    }
  }

  async function handleConfirmPendingOcr() {
    if (!pendingOcr) return;
    setBusy(true);
    try {
      const hasPopulatedField = pendingOcr.fields.some((f) => f.value.trim().length >= 3);
      const isGoodQuality = pendingOcr.legible && hasPopulatedField;
      await onUploadDocument({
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
      setFeedback(
        isGoodQuality
          ? locale === "pt"
            ? `Leitura OCR (${pendingOcr.engine}) confirmada e salva como nova versão no Cofre!`
            : `OCR extraction (${pendingOcr.engine}) confirmed and saved as a new Vault version!`
          : locale === "pt"
            ? "Imagem ilegível/cortada registrada no histórico do Cofre. Seus dados do formulário permanecem preservados."
            : "Illegible/cropped image logged to Vault history. All form fields remain preserved.",
      );
      setPendingOcr(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="animate-focus-in space-y-6">
      <OnboardingStepperHeader
        locale={locale}
        dict={dict}
        step={step}
        activeSeconds={activeSeconds}
        simulatedReviewWaitSeconds={activeCase.metrics.simulatedReviewWaitSeconds}
        rejectedAddressDoc={rejectedAddressDoc}
        busy={busy}
        onSelectStep={(s) => void goToStep(s)}
        onResubmitCleanAddress={() => void handleResubmitCleanAddress()}
      />

      {feedback && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => onNavigateTab("analyst")}
            className="rounded-lg bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/30"
          >
            {locale === "pt" ? "Abrir Painel do Analista →" : "Open Analyst Console →"}
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-card rounded-2xl p-6 lg:col-span-8">
          {(step === 1 || step === 2) && (
            <OnboardingStepIdentity
              step={step}
              locale={locale}
              whyNeededLabel={dict.whyNeeded}
              form={form}
              issues={issues}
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
              onManualFileSelect={(cat, file) => void handleManualFileSelect(cat, file)}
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
            />
          )}

          {(step === 4 || step === 5) && (
            <OnboardingStepProfileTerms
              step={step}
              locale={locale}
              whyNeededLabel={dict.whyNeeded}
              form={form}
              legalGlossary={legalGlossary}
              onChangeForm={setForm}
            />
          )}

          {step === 6 && (
            <OnboardingStepReview
              locale={locale}
              activeCase={activeCase}
              form={form}
              busy={busy}
              submitLabel={dict.saveAndSubmit}
              onJumpStep={(s) => void goToStep(s)}
              onSubmit={() => void handleSubmitOnboarding()}
            />
          )}

          <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={step <= 1}
              onClick={() => void goToStep(step - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-35"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{dict.previous}</span>
            </button>

            {step < 6 && (
              <button
                type="button"
                onClick={() => void goToStep(step + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-300"
              >
                <span>{dict.next}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <TransparencySidebar
          locale={locale}
          dict={dict}
          separation={activeCase.verificationSeparation}
        />
      </div>
    </div>
  );
}
