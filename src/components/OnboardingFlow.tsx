"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileUp,
  Info,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type {
  DocumentRequirement,
  InvestorCase,
  InvestorFormData,
  LegalGlossaryTerm,
  Locale,
} from "@/domain/onboarding/types";
import {
  formatCep,
  formatCpf,
  lookupCepOffline,
  validateInvestorForm,
} from "@/domain/onboarding/validators";
import {
  CATEGORY_LABELS,
  DOC_STATUS_LABELS,
  SOURCE_OF_FUNDS_LABELS,
} from "@/domain/onboarding/labels";
import {
  runBrowserOcr,
  type BrowserOcrDraftField,
} from "@/infrastructure/browser-ocr";
import { SyntheticDocPreview } from "./SyntheticDocPreview";
import type ptDict from "@/messages/pt.json";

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
    category: "identity" | "proof_of_address" | "tax_origin" | "contract";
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

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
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
  const [activeSeconds, setActiveSeconds] = useState<number>(
    activeCase.metrics.activeUserSeconds,
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [pendingOcr, setPendingOcr] = useState<{
    category: "identity" | "proof_of_address" | "tax_origin" | "contract";
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    engine: "tesseract.js" | "synthetic_fallback";
    confidence: number;
    rawTextSnippet: string;
    fields: BrowserOcrDraftField[];
  } | null>(null);

  // Sync form/metrics when server state updates
  useEffect(() => {
    setForm(activeCase.form);
    setStep(activeCase.currentStep || 1);
    setActiveSeconds(activeCase.metrics.activeUserSeconds);
  }, [activeCase.profileId, activeCase.metrics.lastSavedAt]);

  // Clear local feedback & pending OCR only when switching demo profiles
  useEffect(() => {
    setFeedback(null);
    setPendingOcr(null);
  }, [activeCase.profileId]);

  // Live active investor stopwatch (stops once approved/rejected)
  useEffect(() => {
    if (activeCase.status === "approved" || activeCase.status === "rejected") return;
    const timer = setInterval(() => {
      setActiveSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeCase.status, activeCase.profileId]);

  const issues = useMemo(() => validateInvestorForm(form), [form]);
  const issueFor = (field: keyof InvestorFormData) =>
    issues.find((i) => i.field === field);

  const rejectedAddressDoc = useMemo(() => {
    const doc = activeCase.documents.find((d) => d.category === "proof_of_address");
    const latest = doc?.versions[doc.versions.length - 1];
    return latest?.status === "rejected" ? latest : null;
  }, [activeCase.documents]);

  const estimatedMinutesLeft = Math.max(1, 6 - step);
  const progressPercent = Math.round((step / 6) * 100);

  async function goToStep(nextStep: number) {
    setStep(nextStep);
    setFeedback(null);
    if (issues.length === 0) {
      await onSaveProgress({
        form,
        currentStep: nextStep,
        activeUserSeconds: activeSeconds,
      });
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

  async function handleManualFileSelect(
    category: "identity" | "proof_of_address" | "tax_origin" | "contract",
    file: File | undefined,
  ) {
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
        fileName: `FICTICIO_${file.name}`,
        mimeType: file.type || "application/pdf",
        sizeBytes: Math.max(1024, file.size),
        engine: result.engine,
        confidence: result.confidence,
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
      const simulateCropped = /cortad|crop|blur/i.test(pendingOcr.fileName);
      await onUploadDocument({
        category: pendingOcr.category,
        fileName: pendingOcr.fileName,
        mimeType: pendingOcr.mimeType,
        sizeBytes: pendingOcr.sizeBytes,
        simulateGoodQuality: !simulateCropped,
        ocrEngine: pendingOcr.engine,
        ocrConfidence: pendingOcr.confidence,
        ocrFields: pendingOcr.fields,
      });
      setFeedback(
        locale === "pt"
          ? `Leitura OCR (${pendingOcr.engine}) confirmada e salva como nova versão no Cofre!`
          : `OCR extraction (${pendingOcr.engine}) confirmed and saved as a new Vault version!`,
      );
      setPendingOcr(null);
    } finally {
      setBusy(false);
    }
  }

  function handleCepChange(raw: string) {
    const formatted = formatCep(raw);
    const match = lookupCepOffline(formatted);
    if (match) {
      setForm((prev) => ({
        ...prev,
        cep: formatted,
        street: match.street,
        city: match.city,
        state: match.state,
      }));
    } else {
      setForm((prev) => ({ ...prev, cep: formatted }));
    }
  }

  return (
    <div className="animate-focus-in space-y-6">
      {/* Top Progress + Dual Stopwatch Banner */}
      <section className="glass-card rounded-2xl p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                {locale === "pt"
                  ? `Etapa ${step} de 6 · Faltam ~${estimatedMinutesLeft} min`
                  : `Step ${step} of 6 · ~${estimatedMinutesLeft} min left`}
              </span>
              <span className="text-xs text-slate-400">{dict.timers.goal}</span>
            </div>
            <h2 className="font-display text-xl font-semibold tracking-tight text-white">
              {dict.steps[step - 1]}
            </h2>
          </div>

          {/* Dual Stopwatch: Active User Time vs Simulated Review Wait (04-guia.md L33) */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2">
              <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                <Clock className="h-3.5 w-3.5" />
                <span>{dict.timers.active}</span>
              </div>
              <p className="tabular-nums mt-0.5 font-mono text-base font-bold text-white">
                {formatDuration(activeSeconds)}
              </p>
            </div>
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.06] px-3.5 py-2">
              <div className="flex items-center gap-1.5 text-[11px] text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{dict.timers.reviewWait}</span>
              </div>
              <p className="tabular-nums mt-0.5 font-mono text-base font-bold text-white">
                {formatDuration(activeCase.metrics.simulatedReviewWaitSeconds)}
              </p>
            </div>
          </div>
        </div>

        {/* Accessible Stepper Bar */}
        <div className="mt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <nav
            aria-label="Etapas do onboarding"
            className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
          >
            {dict.steps.map((label, idx) => {
              const s = idx + 1;
              const isCurrent = s === step;
              const hasAlert = s === 3 && Boolean(rejectedAddressDoc);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => void goToStep(s)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-all ${
                    isCurrent
                      ? "border-emerald-400/50 bg-emerald-500/15 text-white"
                      : hasAlert
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                        : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200"
                  }`}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 font-mono text-[10px]">
                    {s}
                  </span>
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Recoverable Rejection Alert Banner (TESTE-002 exact scenario per 04-guia.md L29) */}
      {rejectedAddressDoc && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-100"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div>
                <p className="text-sm font-semibold text-white">
                  {rejectedAddressDoc.rejectionReason?.[locale]}
                </p>
                <p className="mt-1 text-xs text-rose-200">
                  {rejectedAddressDoc.resubmissionHint?.[locale]}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResubmitCleanAddress()}
              className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {locale === "pt"
                ? "Reenviar Comprovante Completo (v2)"
                : "Re-upload Complete Bill (v2)"}
            </button>
          </div>
        </div>
      )}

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

      {/* Main Step Card + Contextual Transparency Sidebar */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-card rounded-2xl p-6 lg:col-span-8">
          {/* STEP 1: Identity */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="vp-fullname" className="block text-sm font-medium text-slate-200">
                  {locale === "pt" ? "Nome completo (como no documento)" : "Full legal name (as on ID)"}
                </label>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-emerald-300/90">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {dict.whyNeeded}{" "}
                    {locale === "pt"
                      ? "Cruza com seu documento oficial para impedir abertura fraudulenta."
                      : "Cross-checked with your official ID to prevent impersonation."}
                  </span>
                </p>
                <input
                  id="vp-fullname"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
                {issueFor("fullName") && (
                  <p className="mt-1 text-xs text-rose-400">
                    {issueFor("fullName")?.message[locale]} — {issueFor("fullName")?.fixAction[locale]}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="vp-cpf" className="block text-sm font-medium text-slate-200">
                    CPF ({locale === "pt" ? "validação real Mod-11" : "live Mod-11 check"})
                  </label>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {locale === "pt"
                      ? "Identificador fiscal único exigido para remessas internacionais."
                      : "Unique Brazilian tax ID required for international remittances."}
                  </p>
                  <input
                    id="vp-cpf"
                    type="text"
                    value={form.cpf}
                    onChange={(e) => setForm({ ...form, cpf: formatCpf(e.target.value) })}
                    className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                  {issueFor("cpf") && (
                    <p className="mt-1 text-xs text-rose-400">
                      {issueFor("cpf")?.message[locale]}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="vp-birth" className="block text-sm font-medium text-slate-200">
                    {locale === "pt" ? "Data de nascimento (18+)" : "Date of birth (18+)"}
                  </label>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {locale === "pt"
                      ? "Confirma maioridade legal e diferencia homônimos em screening."
                      : "Confirms legal age and disambiguates homonyms during screening."}
                  </p>
                  <input
                    id="vp-birth"
                    type="date"
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                  {issueFor("birthDate") && (
                    <p className="mt-1 text-xs text-rose-400">
                      {issueFor("birthDate")?.message[locale]}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="vp-email" className="block text-sm font-medium text-slate-200">
                  {locale === "pt" ? "E-mail para notificações e recibos" : "Email for notifications & receipts"}
                </label>
                <p className="mt-0.5 text-xs text-slate-400">
                  {locale === "pt"
                    ? "Usado apenas para avisos do cadastro; validação de formato não prova titularidade."
                    : "Used for onboarding updates; valid format does not prove ownership."}
                </p>
                <input
                  id="vp-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
                {issueFor("email") && (
                  <p className="mt-1 text-xs text-rose-400">
                    {issueFor("email")?.message[locale]}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: Address & Tax Residency */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="vp-cep" className="block text-sm font-medium text-slate-200">
                    CEP ({locale === "pt" ? "autopreenchimento assistido" : "assisted lookup"})
                  </label>
                  <p className="mt-0.5 text-xs text-emerald-300/90">
                    {dict.whyNeeded}{" "}
                    {locale === "pt"
                      ? "Define sua jurisdição fiscal e será cruzado com o comprovante."
                      : "Establishes tax jurisdiction and is cross-checked against your bill."}
                  </p>
                  <input
                    id="vp-cep"
                    type="text"
                    value={form.cep}
                    onChange={(e) => handleCepChange(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                  {issueFor("cep") && (
                    <p className="mt-1 text-xs text-rose-400">{issueFor("cep")?.message[locale]}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="vp-country" className="block text-sm font-medium text-slate-200">
                    {locale === "pt" ? "País de residência fiscal" : "Tax residency country"}
                  </label>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {locale === "pt"
                      ? "Determina preenchimento automático do W-8BEN (evita bitributação)."
                      : "Determines automatic W-8BEN generation (prevents double taxation)."}
                  </p>
                  <input
                    id="vp-country"
                    type="text"
                    value={form.taxResidencyCountry}
                    onChange={(e) => setForm({ ...form, taxResidencyCountry: e.target.value })}
                    className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="vp-street" className="block text-sm font-medium text-slate-200">
                  {locale === "pt" ? "Endereço completo (logradouro e número)" : "Full street address"}
                </label>
                <input
                  id="vp-street"
                  type="text"
                  value={form.street}
                  onChange={(e) => setForm({ ...form, street: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="vp-city" className="block text-sm font-medium text-slate-200">
                    {locale === "pt" ? "Cidade" : "City"}
                  </label>
                  <input
                    id="vp-city"
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="vp-state" className="block text-sm font-medium text-slate-200">
                    {locale === "pt" ? "Estado (UF)" : "State"}
                  </label>
                  <input
                    id="vp-state"
                    type="text"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase().slice(0, 2) })}
                    className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Documents & OCR with User Confirmation + Recovery */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="text-xs text-slate-300">
                {locale === "pt"
                  ? "Leitura automática real no navegador (Tesseract.js · Apache-2.0) com confirmação editável pelo usuário. Envie um arquivo sintético para testar OCR + versionamento imutável v1 → v2."
                  : "Real in-browser OCR (Tesseract.js · Apache-2.0) with editable investor confirmation. Upload a synthetic image/PDF to test live OCR + immutable v1 → v2 versioning."}
              </p>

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
                <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/[0.08] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white">
                      {locale === "pt"
                        ? `Confirme os campos lidos por OCR (${pendingOcr.engine} · ${Math.round(pendingOcr.confidence * 100)}%)`
                        : `Confirm OCR-extracted fields (${pendingOcr.engine} · ${Math.round(pendingOcr.confidence * 100)}%)`}
                    </p>
                    <span className="font-mono text-[10px] text-emerald-300">
                      {pendingOcr.fileName}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    {pendingOcr.rawTextSnippet}
                  </p>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {pendingOcr.fields.map((field, i) => (
                      <div key={field.key}>
                        <label className="block text-[11px] text-slate-300">
                          {locale === "pt" ? field.labelPt : field.labelEn}
                        </label>
                        <input
                          type="text"
                          value={field.value}
                          onChange={(e) =>
                            setPendingOcr((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    fields: prev.fields.map((f, idx) =>
                                      idx === i ? { ...f, value: e.target.value } : f,
                                    ),
                                  }
                                : null,
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950/80 px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleConfirmPendingOcr()}
                      className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      {locale === "pt"
                        ? "Confirmar leitura OCR e salvar versão"
                        : "Confirm OCR reading & save version"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingOcr(null)}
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
                          <p className="text-xs font-semibold text-white">
                            {req?.title[locale]}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {req?.purposeOneLine[locale]}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-200">
                          v{latest.version}
                        </span>
                      </div>

                      <div className="mt-3">
                        <SyntheticDocPreview
                          kind={latest.syntheticPreviewKind}
                          fileName={latest.fileName}
                          fullName={form.fullName}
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
                            onChange={(e) =>
                              void handleManualFileSelect(doc.category, e.target.files?.[0])
                            }
                          />
                        </label>
                        {latest.status === "rejected" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleResubmitCleanAddress()}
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
          )}

          {/* STEP 4: Source of Funds & Profile */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="vp-sof" className="block text-sm font-medium text-slate-200">
                  {locale === "pt"
                    ? "Me conta de onde vem o dinheiro que você pretende investir"
                    : "Tell us where your investment funds originate"}
                </label>
                <p className="mt-0.5 text-xs text-emerald-300/90">
                  {dict.whyNeeded}{" "}
                  {locale === "pt"
                    ? "Exigência global de prevenção à lavagem de dinheiro para liberar remessas sem bloqueios."
                    : "Global AML requirement to ensure fast cross-border settlement without holds."}
                </p>
                <select
                  id="vp-sof"
                  value={form.sourceOfFunds}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      sourceOfFunds: e.target.value as InvestorFormData["sourceOfFunds"],
                    })
                  }
                  className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="salary">
                    {locale === "pt" ? "Salário / Remuneração CLT" : "Salary / Employment Income"}
                  </option>
                  <option value="business_dividends">
                    {locale === "pt" ? "Dividendos / Pró-labore de empresa" : "Business Dividends"}
                  </option>
                  <option value="investments">
                    {locale === "pt" ? "Resgate de outros investimentos" : "Existing Investments"}
                  </option>
                  <option value="property_sale">
                    {locale === "pt" ? "Venda de imóvel ou patrimônio" : "Property / Asset Sale"}
                  </option>
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="vp-income" className="block text-sm font-medium text-slate-200">
                    {locale === "pt" ? "Faixa de renda mensal (R$)" : "Monthly income band (BRL)"}
                  </label>
                  <select
                    id="vp-income"
                    value={form.monthlyIncomeBand}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        monthlyIncomeBand: e.target.value as InvestorFormData["monthlyIncomeBand"],
                      })
                    }
                    className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="up_to_10k">Até R$ 10 mil</option>
                    <option value="10k_to_30k">R$ 10 mil – R$ 30 mil</option>
                    <option value="30k_to_80k">R$ 30 mil – R$ 80 mil</option>
                    <option value="above_80k">Acima de R$ 80 mil</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="vp-deposit" className="block text-sm font-medium text-slate-200">
                    {locale === "pt" ? "Aporte inicial estimado (US$)" : "Estimated initial deposit (USD)"}
                  </label>
                  <input
                    id="vp-deposit"
                    type="number"
                    min={100}
                    step={500}
                    value={form.estimatedInitialDepositUsd}
                    onChange={(e) =>
                      setForm({ ...form, estimatedInitialDepositUsd: Number(e.target.value) || 0 })
                    }
                    className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950/70 px-3.5 py-2.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={form.pepSelfDeclared}
                  onChange={(e) => setForm({ ...form, pepSelfDeclared: e.target.checked })}
                  className="mt-1 h-4 w-4 rounded border-white/30 bg-slate-900 accent-emerald-500"
                />
                <span>
                  <strong className="text-white">
                    {locale === "pt"
                      ? "Sou Pessoa Politicamente Exposta (PEP)"
                      : "I am a Politically Exposed Person (PEP)"}
                  </strong>
                  <span className="mt-0.5 block text-xs text-slate-400">
                    {locale === "pt"
                      ? "Ocupou cargo público relevante nos últimos 5 anos? Ser PEP não impede investir — apenas ativa revisão humana reforçada."
                      : "Held a senior public office in the last 5 years? Being a PEP does not block investing — it triggers enhanced human review."}
                  </span>
                </span>
              </label>
            </div>
          )}

          {/* STEP 5: International Terms in English + Side-by-Side PT-BR Glossary */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-cyan-300">
                <BookOpen className="h-4 w-4" />
                <span>
                  {locale === "pt"
                    ? "Cláusulas originais em inglês preservadas integralmente, com explicação simples em português ao lado (sem traduzir o contrato)."
                    : "Original English clauses preserved verbatim alongside plain-language explanations (never altering legal text)."}
                </span>
              </div>

              <div className="space-y-3">
                {legalGlossary.map((term) => (
                  <div
                    key={term.id}
                    className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 md:grid-cols-2"
                  >
                    <div className="rounded-lg border border-white/5 bg-slate-950/70 p-3">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                        Original Clause (EN)
                      </span>
                      <p className="mt-1 text-xs font-semibold text-white">{term.englishTerm}</p>
                      <p className="mt-1.5 font-mono text-[11px] italic leading-relaxed text-slate-300">
                        &ldquo;{term.englishClause}&rdquo;
                      </p>
                    </div>
                    <div className="flex flex-col justify-center rounded-lg border border-emerald-500/15 bg-emerald-500/[0.04] p-3">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                        {locale === "pt" ? "O que isso significa na prática" : "What this means in plain language"}
                      </span>
                      <p className="mt-1 text-xs leading-relaxed text-slate-100">
                        {term.plainExplanation[locale]}
                      </p>
                      <p className="mt-2 text-[11px] text-emerald-300/90">
                        <strong>{locale === "pt" ? "Por que importa:" : "Why it matters:"}</strong>{" "}
                        {term.whyItMatters[locale]}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 pt-2">
                <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={form.understoodEnglishTerms}
                    onChange={(e) => setForm({ ...form, understoodEnglishTerms: e.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-emerald-500"
                  />
                  <span>
                    {locale === "pt"
                      ? "Entendi o significado das cláusulas W-8BEN, Beneficial Owner, Source of Funds e FATCA/CRS com ajuda do glossário."
                      : "I understand W-8BEN, Beneficial Owner, Source of Funds, and FATCA/CRS terms with the glossary."}
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={form.acceptedTerms}
                    onChange={(e) => setForm({ ...form, acceptedTerms: e.target.checked })}
                    className="mt-0.5 h-4 w-4 accent-emerald-500"
                  />
                  <span>
                    {locale === "pt"
                      ? "Confirmo os dados sintéticos (FICTÍCIO) e autorizo o envio para análise humana de compliance."
                      : "I confirm these synthetic (FICTÍCIO) details and submit them for human compliance review."}
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* STEP 6: GOV.UK Check-Answers Review + Submit */}
          {step === 6 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  {locale === "pt"
                    ? "Revisar suas respostas antes de enviar (padrão Check-Answers)"
                    : "Check your answers before submitting (GOV.UK pattern)"}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {locale === "pt"
                    ? "Você pode corrigir qualquer bloco em 1 clique sem perder o restante do cadastro."
                    : "Edit any section in 1 click without losing the rest of your progress."}
                </p>
              </div>

              <dl className="divide-y divide-white/10 rounded-xl border border-white/10 bg-slate-950/50">
                {[
                  {
                    label: locale === "pt" ? "Identidade" : "Identity",
                    value: `${form.fullName} · CPF ${form.cpf} · ${form.birthDate}`,
                    targetStep: 1,
                  },
                  {
                    label: locale === "pt" ? "Residência Fiscal" : "Tax Residency",
                    value: `${form.street}, ${form.city}/${form.state} (${form.cep}) · ${form.taxResidencyCountry}`,
                    targetStep: 2,
                  },
                  {
                    label: locale === "pt" ? "Documentos no Cofre" : "Vault Documents",
                    value: activeCase.documents
                      .map((d) => {
                        const lv = d.versions[d.versions.length - 1];
                        return `${CATEGORY_LABELS[d.category][locale]} (v${lv.version}: ${DOC_STATUS_LABELS[lv.status][locale]})`;
                      })
                      .join(" · "),
                    targetStep: 3,
                  },
                  {
                    label: locale === "pt" ? "Origem & Aporte" : "Source & Deposit",
                    value: `${SOURCE_OF_FUNDS_LABELS[form.sourceOfFunds][locale]} · US$ ${form.estimatedInitialDepositUsd.toLocaleString(locale === "pt" ? "pt-BR" : "en-US")}`,
                    targetStep: 4,
                  },
                  {
                    label: locale === "pt" ? "Termos Internacionais" : "International Terms",
                    value:
                      form.acceptedTerms && form.understoodEnglishTerms
                        ? locale === "pt"
                          ? "W-8BEN & cláusulas compreendidas e aceitas"
                          : "W-8BEN & clauses understood and accepted"
                        : locale === "pt"
                          ? "Pendente de aceite"
                          : "Pending acceptance",
                    targetStep: 5,
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <dt className="text-xs font-medium text-slate-400">{row.label}</dt>
                      <dd className="mt-0.5 text-sm text-white">{row.value}</dd>
                    </div>
                    <button
                      type="button"
                      onClick={() => void goToStep(row.targetStep)}
                      className="self-start text-xs font-semibold text-emerald-400 hover:text-emerald-300 sm:self-center"
                    >
                      {locale === "pt" ? "Alterar" : "Change"}
                    </button>
                  </div>
                ))}
              </dl>

              <button
                type="button"
                disabled={busy || !form.acceptedTerms || !form.understoodEnglishTerms}
                onClick={() => void handleSubmitOnboarding()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{dict.saveAndSubmit}</span>
              </button>
            </div>
          )}

          {/* Bottom Step Navigation */}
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

        {/* Right Transparency Panel: Automated vs Human Review (always visible!) */}
        <aside className="glass-card rounded-2xl p-5 lg:col-span-4">
          <h3 className="font-display text-sm font-semibold text-white">
            {dict.autoVsHumanTitle}
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            {locale === "pt"
              ? "Cada etapa deixa explícito o que o sistema valida sozinho e o que exige responsabilidade humana."
              : "Every stage clearly separates automated checks from human accountability."}
          </p>

          <div className="mt-4 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              {dict.autoChecks}
            </p>
            {activeCase.verificationSeparation.automaticChecks.map((check) => (
              <div
                key={check.id}
                className="rounded-xl border border-white/10 bg-slate-950/60 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">
                    {check.label[locale]}
                  </span>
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
            {activeCase.verificationSeparation.humanReviewItems.map((item) => (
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
      </div>
    </div>
  );
}
