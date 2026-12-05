"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Plus, WifiOff } from "lucide-react";
import { VeroPassMark, VeroPassWordmark } from "./VeroPassLogo";
import ptDict from "@/messages/pt.json";
import enDict from "@/messages/en.json";
import type {
  DivergenceExplanationKind,
  DocumentCategory,
  DocumentRequirement,
  InvestorCase,
  InvestorFormData,
  LegalGlossaryTerm,
  Locale,
  ResubmissionReasonCode,
} from "@/domain/onboarding/types";
import type { VaultChecklistItem, VaultSearchResponse } from "@/domain/vault/vault-service";
import type { ComplianceOpinion } from "@/domain/compliance-agent/agent";
import type { AuditLogEntry } from "@/domain/compliance-agent/audit-log";
import type {
  IssuedSdJwtCredential,
  SdJwtVerificationResult,
  SelectableClaimKey,
} from "@/domain/credentials/sd-jwt";
import type { MultiCounterpartyBundle } from "@/domain/credentials/counterparties";
import type { BrowserOcrDraftField } from "@/infrastructure/browser-ocr";
import { clearLocalDocThumbnails } from "@/infrastructure/local-doc-preview";
import { OnboardingFlow } from "./OnboardingFlow";
import { VaultWorkspace } from "./VaultWorkspace";
import { AnalystConsole } from "./AnalystConsole";
import { ZeroPiiPassport, type TamperMode } from "./ZeroPiiPassport";
import { StatusView } from "./StatusView";
import { CaseQueueView } from "./CaseQueueView";
import { AppNavigation } from "./shell/AppNavigation";
import { ConfirmResetDialog } from "./shell/ConfirmResetDialog";
import {
  getStatusDotColor,
  type AppPageKey,
  type DemoProfileSummary,
  type LegacyTabKey,
  type ProfileCode,
  type ThemeMode,
} from "./shell/types";

interface DemoStatePayload {
  sessionId: string;
  activeCase: InvestorCase;
  checklist: VaultChecklistItem[];
  opinion: ComplianceOpinion;
  credential: IssuedSdJwtCredential | null;
  auditLog: AuditLogEntry[];
  auditChainVerification: { valid: boolean; checkedEntries: number; brokenAtIndex?: number };
  allProfiles: DemoProfileSummary[];
  documentMatrix: DocumentRequirement[];
  legalGlossary: LegalGlossaryTerm[];
}

function getOrCreateBrowserSessionId(): string {
  if (typeof window === "undefined") return "ssr-session";
  const key = "veropass_demo_session_id";
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;
  const fresh = `vp-${Math.random().toString(36).slice(2, 10)}`;
  window.sessionStorage.setItem(key, fresh);
  return fresh;
}

export function VeroPassApp() {
  const [locale, setLocale] = useState<Locale>("pt");
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [page, setPage] = useState<AppPageKey>("onboarding");
  const [profileId, setProfileId] = useState<ProfileCode>("TESTE-001");
  const [sessionId, setSessionId] = useState<string>("init");
  const [state, setState] = useState<DemoStatePayload | null>(null);
  const [switchingProfile, setSwitchingProfile] = useState<boolean>(false);
  const [externalStepRequest, setExternalStepRequest] = useState<{
    step: number;
    nonce: number;
  } | null>(null);
  const [loadError, setLoadError] = useState<boolean>(false);
  const [resetDialogOpen, setResetDialogOpen] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [scannedVerifyHash, setScannedVerifyHash] = useState<string | null>(null);

  const dict = locale === "pt" ? ptDict : enDict;
  const tokenCacheRef = useRef<Record<string, string>>({});
  const signedStateRef = useRef<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetchSeqRef = useRef<number>(0);
  const createBlankOnFetchRef = useRef<boolean>(false);
  const activeProfileRef = useRef<ProfileCode>(profileId);
  activeProfileRef.current = profileId;

  const readSignedState = useCallback((): string | null => {
    if (signedStateRef.current) return signedStateRef.current;
    if (typeof window === "undefined") return null;
    try {
      const saved = window.sessionStorage.getItem("veropass_signed_state");
      if (saved) signedStateRef.current = saved;
      return saved;
    } catch {
      return null;
    }
  }, []);

  const saveSignedState = useCallback((token: string | null) => {
    signedStateRef.current = token;
    if (typeof window === "undefined") return;
    try {
      if (token) {
        window.sessionStorage.setItem("veropass_signed_state", token);
      } else {
        window.sessionStorage.removeItem("veropass_signed_state");
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, []);

  const apiFetch = useCallback(
    async (input: string, init?: RequestInit): Promise<Response> => {
      const headers = new Headers(init?.headers);
      const currentState = readSignedState();
      if (currentState && !headers.has("x-veropass-state")) {
        headers.set("x-veropass-state", currentState);
      }
      const res = await fetch(input, { ...init, headers });
      const nextState = res.headers.get("x-veropass-state");
      if (nextState) {
        saveSignedState(nextState);
      }
      return res;
    },
    [readSignedState, saveSignedState],
  );

  const flashToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3500);
  }, []);

  // Hydrate persisted theme & auto-detect initial locale (?lang=en|pt -> localStorage -> navigator.language)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem("vp-theme");
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        document.documentElement.dataset.theme = saved;
      } else {
        document.documentElement.dataset.theme = "dark";
      }
    } catch {
      document.documentElement.dataset.theme = "dark";
    }

    const params = new URLSearchParams(window.location.search);
    const langParam = params.get("lang")?.trim().toLowerCase();
    if (langParam === "en" || langParam?.startsWith("en-")) {
      setLocale("en");
      return;
    }
    if (langParam === "pt" || langParam?.startsWith("pt-")) {
      setLocale("pt");
      return;
    }

    try {
      const savedLocale = window.localStorage.getItem("vp-locale");
      if (savedLocale === "pt" || savedLocale === "en") {
        setLocale(savedLocale);
        return;
      }
    } catch {
      // Ignore storage errors in restricted environments
    }

    const preferredLangs =
      window.navigator.languages && window.navigator.languages.length > 0
        ? Array.from(window.navigator.languages)
        : [window.navigator.language || ""];
    for (const rawLang of preferredLangs) {
      const lower = rawLang.trim().toLowerCase();
      if (lower.startsWith("pt")) {
        setLocale("pt");
        return;
      }
      if (lower.startsWith("en")) {
        setLocale("en");
        return;
      }
    }
  }, []);

  const handleChangeLocale = useCallback((next: Locale) => {
    setLocale(next);
    try {
      window.localStorage.setItem("vp-locale", next);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, []);

  // Sync <html lang="..."> and browser tab title on locale toggle for screen readers & EN judges
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale === "pt" ? "pt-BR" : "en";
      document.title =
        locale === "pt"
          ? "VeroPass · Onboarding Internacional em 5 Minutos"
          : "VeroPass · International Onboarding in 5 Minutes";
    }
  }, [locale]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      if (typeof document !== "undefined") {
        const root = document.documentElement;
        root.dataset.themeSwitching = "true";
        root.dataset.theme = next;
        void root.offsetHeight;
        requestAnimationFrame(() => {
          delete root.dataset.themeSwitching;
        });
      }
      try {
        window.localStorage.setItem("vp-theme", next);
      } catch {
        // Ignore storage errors in restricted environments
      }
      return next;
    });
  }, []);

  const getSignedToken = useCallback(
    async (
      sid: string,
      role: "investor" | "analyst" | "verifier",
      targetProfileId?: ProfileCode,
    ): Promise<string> => {
      const cacheKey = `${sid}:${role}:${targetProfileId ?? "global"}`;
      if (tokenCacheRef.current[cacheKey]) return tokenCacheRef.current[cacheKey];
      const res = await fetch("/api/demo/session", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sid,
        },
        body: JSON.stringify({ role, profileId: targetProfileId }),
      });
      if (!res.ok) throw new Error("Failed to obtain signed demo token");
      const data = (await res.json()) as { token: string };
      tokenCacheRef.current[cacheKey] = data.token;
      return data.token;
    },
    [],
  );

  const fetchState = useCallback(
    async (targetProfile: string, sid: string, options?: { createBlank?: boolean }) => {
      const seq = ++fetchSeqRef.current;
      setSwitchingProfile(true);
      try {
        setLoadError(false);
        const createParam = options?.createBlank ? "&create=1" : "";
        const queryUrl = `/api/demo/state?profileId=${encodeURIComponent(targetProfile)}${createParam}`;
        let token = await getSignedToken(sid, "analyst");
        let res = await apiFetch(queryUrl, {
          headers: {
            "x-veropass-session": sid,
            "x-veropass-token": token,
          },
          cache: "no-store",
        });

        // Resilient auto-refresh: if a deployment rotated VEROPASS_SESSION_SECRET mid-session,
        // clear cached tokens + stale signed snapshot and retry once cleanly.
        if (res.status === 401) {
          tokenCacheRef.current = {};
          saveSignedState(null);
          token = await getSignedToken(sid, "analyst");
          res = await apiFetch(queryUrl, {
            headers: {
              "x-veropass-session": sid,
              "x-veropass-token": token,
            },
            cache: "no-store",
          });
        }

        if (seq !== fetchSeqRef.current || targetProfile !== activeProfileRef.current) return;

        if (!res.ok) {
          if (res.status === 404 && targetProfile === "TESTE-004" && !options?.createBlank) {
            activeProfileRef.current = "TESTE-001";
            setProfileId("TESTE-001");
            void fetchState("TESTE-001", sid);
            return;
          }
          setLoadError(true);
          return;
        }
        const data = (await res.json()) as DemoStatePayload;
        if (seq !== fetchSeqRef.current || targetProfile !== activeProfileRef.current) return;
        setState(data);
      } catch {
        if (seq === fetchSeqRef.current) setLoadError(true);
      } finally {
        if (seq === fetchSeqRef.current) setSwitchingProfile(false);
      }
    },
    [apiFetch, getSignedToken, saveSignedState],
  );

  useEffect(() => {
    const sid = getOrCreateBrowserSessionId();
    if (typeof window !== "undefined") {
      // Bloco 2.5: Read functional resume-later query params (/?profile=TESTE-001&step=4)
      const params = new URLSearchParams(window.location.search);
      const urlProfile = params.get("profile")?.toUpperCase();
      const urlStepRaw = Number(params.get("step"));
      const urlVerify = params.get("verify")?.trim();
      const validProfile =
        urlProfile === "TESTE-001" ||
        urlProfile === "TESTE-002" ||
        urlProfile === "TESTE-003" ||
        urlProfile === "TESTE-004"
          ? urlProfile
          : null;

      if (validProfile) {
        if (validProfile === "TESTE-004") {
          createBlankOnFetchRef.current = true;
        }
        setProfileId(validProfile);
        if (urlVerify) {
          const cleanVerify = /^0x[a-fA-F0-9]{4,66}$/.test(urlVerify) ? urlVerify : null;
          setScannedVerifyHash(cleanVerify);
          setPage("passport");
        } else {
          setPage("onboarding");
          if (Number.isInteger(urlStepRaw) && urlStepRaw >= 1 && urlStepRaw <= 6) {
            setExternalStepRequest({ step: urlStepRaw, nonce: Date.now() });
          }
        }
        setSessionId(sid);
        return;
      }

      const savedProfile = window.sessionStorage.getItem("veropass_active_profile");
      if (
        savedProfile === "TESTE-001" ||
        savedProfile === "TESTE-002" ||
        savedProfile === "TESTE-003" ||
        savedProfile === "TESTE-004"
      ) {
        if (savedProfile === "TESTE-004") {
          createBlankOnFetchRef.current = true;
        }
        setProfileId(savedProfile);
        setSessionId(sid);
        return;
      }
    }
    setSessionId(sid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (sessionId === "init") return;
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("veropass_active_profile", profileId);
    }
    const shouldCreateBlank = createBlankOnFetchRef.current && profileId === "TESTE-004";
    createBlankOnFetchRef.current = false;
    void fetchState(profileId, sessionId, { createBlank: shouldCreateBlank });
  }, [fetchState, profileId, sessionId]);

  const handleSelectProfile = useCallback((nextProfile: ProfileCode) => {
    if (nextProfile === "TESTE-004") {
      createBlankOnFetchRef.current = true;
    }
    activeProfileRef.current = nextProfile;
    setProfileId(nextProfile);
  }, []);

  const handleStartBlankOnboarding = useCallback(() => {
    createBlankOnFetchRef.current = true;
    activeProfileRef.current = "TESTE-004";
    setProfileId("TESTE-004");
    setPage("onboarding");
    setExternalStepRequest({ step: 1, nonce: Date.now() });
  }, []);

  const handleNavigatePage = useCallback((nextPage: AppPageKey, step?: number) => {
    setPage(nextPage);
    if (typeof step === "number") {
      setExternalStepRequest({ step, nonce: Date.now() });
    }
  }, []);

  const handleLegacyNavigate = useCallback((nextTab: LegacyTabKey) => {
    setPage(nextTab);
  }, []);

  async function handleConfirmResetDemo() {
    setResetting(true);
    try {
      saveSignedState(null);
      clearLocalDocThumbnails();
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("veropass_active_profile");
      }
      let token = await getSignedToken(sessionId, "analyst");
      let res = await apiFetch("/api/demo/reset", {
        method: "POST",
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": token,
        },
      });
      if (res.status === 401) {
        tokenCacheRef.current = {};
        token = await getSignedToken(sessionId, "analyst");
        res = await apiFetch("/api/demo/reset", {
          method: "POST",
          headers: {
            "x-veropass-session": sessionId,
            "x-veropass-token": token,
          },
        });
      }
      if (!res.ok) {
        flashToast(
          locale === "pt"
            ? "Não foi possível restaurar a sessão agora. Tente novamente."
            : "Could not reset the demo session right now. Please try again.",
        );
        return;
      }
      setScannedVerifyHash(null);
      activeProfileRef.current = "TESTE-001";
      setProfileId("TESTE-001");
      await fetchState("TESTE-001", sessionId);
      setResetDialogOpen(false);
      flashToast(dict.resetDone);
    } finally {
      setResetting(false);
    }
  }

  async function handleSaveProgress(payload: {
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
  }) {
    if (!state || state.activeCase.profileId !== profileId) return;
    const targetProfileId = state.activeCase.profileId;
    const token = await getSignedToken(sessionId, "investor", targetProfileId);
    await apiFetch(`/api/onboarding/${targetProfileId}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-veropass-token": token,
      },
      body: JSON.stringify(payload),
    });
    if (activeProfileRef.current === targetProfileId) {
      await fetchState(targetProfileId, sessionId);
    }
  }

  async function handleUploadDocument(input: {
    category: "identity" | "proof_of_address" | "tax_origin" | "contract";
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    simulateGoodQuality: boolean;
    ocrEngine?: "tesseract.js" | "synthetic_fallback";
    ocrConfidence?: number;
    ocrFields?: BrowserOcrDraftField[];
  }): Promise<string | null> {
    if (!state || state.activeCase.profileId !== profileId) return null;
    const targetProfileId = state.activeCase.profileId;
    const token = await getSignedToken(sessionId, "investor", targetProfileId);
    const res = await apiFetch(`/api/vault/${targetProfileId}/upload`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-veropass-token": token,
      },
      body: JSON.stringify(input),
    });
    let latestVersionId: string | null = null;
    if (res.ok) {
      const data = (await res.json()) as { latestVersionId?: string };
      latestVersionId = data.latestVersionId ?? null;
    }
    if (activeProfileRef.current === targetProfileId) {
      await fetchState(targetProfileId, sessionId);
    }
    return latestVersionId;
  }

  async function handleSearchVault(query: string): Promise<VaultSearchResponse> {
    const token = await getSignedToken(sessionId, "analyst");
    const res = await apiFetch(`/api/vault/${profileId}/search`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-veropass-token": token,
      },
      body: JSON.stringify({ query }),
    });
    return (await res.json()) as VaultSearchResponse;
  }

  async function handleRunIdorProof() {
    // Real server-signed HMAC-SHA256 token for Investor TESTE-002 attempting to access TESTE-001's vault
    const investorTwoToken = await getSignedToken(sessionId, "investor", "TESTE-002");
    const res = await apiFetch("/api/vault/TESTE-001", {
      method: "GET",
      headers: {
        "x-veropass-session": sessionId,
        "x-veropass-token": investorTwoToken,
      },
    });
    const body = (await res.json()) as Record<string, unknown>;
    await fetchState(profileId, sessionId);
    return { status: res.status, body };
  }

  async function handleRunForgedTokenProof() {
    // Tampered HMAC signature attempting to spoof role=analyst -> MUST be rejected with HTTP 401
    const investorToken = await getSignedToken(sessionId, "investor", "TESTE-002");
    const tokenParts = investorToken.split(".");
    const sig = tokenParts[2] ?? "";
    const flippedFirst = sig[0] === "A" ? "B" : "A";
    const tamperedToken =
      tokenParts.length === 3
        ? `${tokenParts[0]}.${tokenParts[1]}.${flippedFirst}${sig.slice(1)}`
        : `${investorToken.slice(0, -4)}AAAA`;
    const res = await apiFetch("/api/vault/TESTE-001", {
      method: "GET",
      headers: {
        "x-veropass-session": sessionId,
        "x-veropass-token": tamperedToken,
      },
    });
    const body = (await res.json()) as Record<string, unknown>;
    await fetchState(profileId, sessionId);
    return { status: res.status, body };
  }

  async function handleRecordDecision(payload: {
    decision: "approved" | "action_required" | "rejected";
    analystName: string;
    justification: string;
    resubmissionRequest?: {
      category: DocumentCategory;
      reasonCode: ResubmissionReasonCode;
      message: string;
    };
  }) {
    const token = await getSignedToken(sessionId, "analyst");
    await apiFetch(`/api/compliance/${profileId}/decision`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-veropass-token": token,
      },
      body: JSON.stringify(payload),
    });
    await fetchState(profileId, sessionId);
  }

  async function handleRefreshAgent() {
    const token = await getSignedToken(sessionId, "analyst");
    await apiFetch(`/api/compliance/${profileId}/refresh`, {
      method: "POST",
      headers: {
        "x-veropass-session": sessionId,
        "x-veropass-token": token,
      },
    });
    await fetchState(profileId, sessionId);
  }

  async function handleVerifySelective(
    selectedClaims: SelectableClaimKey[],
    tamperMode: TamperMode = "none",
  ) {
    const res = await apiFetch("/api/credentials/verify", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
      },
      body: JSON.stringify({ profileId, selectedClaims, tamperMode }),
    });
    return (await res.json()) as {
      tamperMode?: TamperMode;
      presentation: string;
      verification: SdJwtVerificationResult;
      onChainCommitmentHash: string;
      syntheticWalletAddress: string;
    };
  }

  async function handleShareMultiCounterparty(): Promise<MultiCounterpartyBundle> {
    const res = await apiFetch("/api/credentials/counterparties", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
      },
      body: JSON.stringify({ profileId }),
    });
    const bundle = (await res.json()) as MultiCounterpartyBundle;
    await fetchState(profileId, sessionId);
    return bundle;
  }

  // Bug #3: Atomic display pairing — displayedProfileCode ALWAYS matches state.activeCase
  const displayedProfileCode: ProfileCode = state?.activeCase.code ?? profileId;
  const activeProfileName =
    state?.activeCase.form.fullName.trim() ||
    (displayedProfileCode === "TESTE-004"
      ? locale === "pt"
        ? "Novo Cadastro"
        : "New Onboarding"
      : displayedProfileCode);
  const activeStatus = state?.activeCase.status ?? "under_review";
  const hasPendingInvestorAlert =
    activeStatus === "action_required" ||
    (state?.activeCase.documents.some(
      (doc) => doc.versions[doc.versions.length - 1]?.status === "rejected",
    ) ??
      false) ||
    (state?.activeCase.resubmissionRequests?.some((req) => !req.resolved) ?? false);

  const quickScenarios: Array<{ code: "TESTE-001" | "TESTE-002" | "TESTE-003"; label: string }> = [
    {
      code: "TESTE-001",
      label: locale === "pt" ? "TESTE-001 Feliz" : "TESTE-001 Happy",
    },
    {
      code: "TESTE-002",
      label: locale === "pt" ? "TESTE-002 Doc Cortado" : "TESTE-002 Cropped Bill",
    },
    {
      code: "TESTE-003",
      label: locale === "pt" ? "TESTE-003 Alerta PEP" : "TESTE-003 PEP Alert",
    },
  ];

  return (
    <div
      data-theme={theme}
      className="flex min-h-screen flex-col bg-[var(--vp-bg)] text-[var(--vp-text)] lg:flex-row"
    >
      {/* W3C WAI Skip to main content */}
      <a
        href="#vp-main"
        className="fixed -left-[9999px] top-2 z-50 rounded-lg bg-[var(--vp-text)] px-3 py-2 text-[13px] font-semibold text-[var(--vp-bg)] focus:left-2"
      >
        {dict.nav.skipToContent}
      </a>

      {/* Left Sticky Desktop Sidebar + Mobile Sticky Bar */}
      <AppNavigation
        locale={locale}
        dict={dict}
        theme={theme}
        activePage={page}
        activeProfileCode={displayedProfileCode}
        activeProfileName={activeProfileName}
        profiles={state?.allProfiles ?? []}
        hasPendingInvestorAlert={hasPendingInvestorAlert}
        onSelectPage={handleNavigatePage}
        onSelectProfile={handleSelectProfile}
        onChangeLocale={handleChangeLocale}
        onToggleTheme={handleToggleTheme}
        onRequestReset={() => setResetDialogOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main
          id="vp-main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1220px] flex-1 px-4 pb-16 pt-5 outline-none sm:px-6 lg:px-10 lg:pb-20 lg:pt-8"
        >
          {/* Compact 1-Click Scenario Bar + On-Demand Blank Onboarding (TESTE-004) */}
          <div
            data-testid="quick-scenario-bar"
            className="vp-no-print mb-5 flex flex-wrap items-center gap-1.5"
          >
            {quickScenarios.map((sc) => {
              const isSelected = displayedProfileCode === sc.code;
              return (
                <button
                  key={sc.code}
                  type="button"
                  onClick={() => handleSelectProfile(sc.code)}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition ${
                    isSelected
                      ? "border-[var(--vp-accent)] bg-[var(--vp-accent-soft)] text-[var(--vp-accent-text)]"
                      : "border-[var(--vp-border)] bg-[var(--vp-surface)] text-[var(--vp-text-muted)] hover:border-[var(--vp-border-strong)] hover:text-[var(--vp-text)]"
                  }`}
                >
                  <span>{sc.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              data-testid="start-blank-onboarding"
              onClick={handleStartBlankOnboarding}
              className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition ${
                displayedProfileCode === "TESTE-004"
                  ? "border-[var(--vp-accent)] bg-[var(--vp-accent)] text-[var(--vp-accent-fg)]"
                  : "border-[var(--vp-border-strong)] bg-[var(--vp-surface)] text-[var(--vp-accent-text)] hover:border-[var(--vp-accent)]"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {locale === "pt" ? "Novo Cadastro do Zero" : "New Onboarding from Scratch"}
              </span>
            </button>
            {switchingProfile && state && (
              <span
                role="status"
                aria-live="polite"
                className="ml-1 font-mono text-[11px] text-[var(--vp-text-faint)]"
              >
                {locale === "pt" ? "Atualizando…" : "Loading…"}
              </span>
            )}
          </div>

          {/* Contextual Minimalist Page Header */}
          <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1.5">
              {page !== "queue" && state && (
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--vp-text-muted)]">
                  {page === "analyst" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setPage("queue")}
                        className="inline-flex items-center gap-1 text-[13px] text-[var(--vp-text-muted)] transition hover:text-[var(--vp-text)]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{dict.nav.backToQueue}</span>
                      </button>
                      <span className="text-[var(--vp-text-faint)]">/</span>
                    </>
                  )}
                  <span className="truncate font-medium text-[var(--vp-text-secondary)]">
                    {activeProfileName}
                  </span>
                  <span aria-hidden="true" className="text-[var(--vp-text-faint)]">
                    ·
                  </span>
                  <span className="font-mono text-xs text-[var(--vp-text-faint)]">
                    {displayedProfileCode}
                  </span>
                  <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-[var(--vp-border)] bg-[var(--vp-surface)] px-2.5 text-xs font-medium text-[var(--vp-text-secondary)]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: getStatusDotColor(activeStatus) }}
                    />
                    <span>{dict.statusShort[activeStatus]}</span>
                  </span>
                </div>
              )}

              <h1 className="font-sans text-2xl font-bold tracking-[-0.02em] text-[var(--vp-text)]">
                {dict.pageTitles[page]}
              </h1>
            </div>

            {page === "queue" && (
              <span className="text-[13px] text-[var(--vp-text-muted)]">
                {dict.caseQueue.sortNote}
              </span>
            )}

            {page === "onboarding" && (
              <span className="hidden font-mono text-[11px] text-[var(--vp-text-faint)] sm:inline">
                {dict.brandTagline}
              </span>
            )}
          </header>

          {/* Active Workspace / Loading Skeleton / Offline Retry */}
          {!state || (page !== "queue" && state.activeCase.profileId !== profileId) ? (
            loadError ? (
              <section
                role="alert"
                className="vp-card flex flex-col items-center justify-center gap-3 px-6 py-14 text-center"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--vp-danger-soft)] text-[var(--vp-danger)]">
                  <WifiOff className="h-5 w-5" />
                </span>
                <h2 className="text-base font-semibold text-[var(--vp-text)]">
                  {locale === "pt"
                    ? "Não foi possível carregar os dados"
                    : "Could not load your data"}
                </h2>
                <p className="max-w-md text-[13px] leading-relaxed text-[var(--vp-text-muted)]">
                  {locale === "pt"
                    ? "Verifique sua conexão com a internet e tente novamente em alguns segundos."
                    : "Check your internet connection and try again in a few seconds."}
                </p>
                <button
                  type="button"
                  onClick={() => void fetchState(profileId, sessionId)}
                  className="mt-2 h-9 rounded-lg border border-[var(--vp-border-strong)] bg-[rgba(var(--vp-ink-rgb),0.04)] px-3.5 text-[13px] font-medium text-[var(--vp-text)] transition hover:bg-[rgba(var(--vp-ink-rgb),0.08)]"
                >
                  {locale === "pt" ? "Tentar de novo" : "Try again"}
                </button>
              </section>
            ) : (
              <div
                aria-busy="true"
                aria-label={locale === "pt" ? "Carregando" : "Loading"}
                className="flex flex-col gap-5"
              >
                <div className="flex gap-2">
                  <div className="h-7 w-28 animate-pulse rounded-lg bg-[rgba(var(--vp-ink-rgb),0.06)]" />
                  <div className="h-7 w-28 animate-pulse rounded-lg bg-[rgba(var(--vp-ink-rgb),0.04)]" />
                  <div className="h-7 w-28 animate-pulse rounded-lg bg-[rgba(var(--vp-ink-rgb),0.04)]" />
                </div>
                <div className="vp-card flex flex-col gap-4 p-7">
                  <div className="h-4 w-2/5 animate-pulse rounded bg-[rgba(var(--vp-ink-rgb),0.07)]" />
                  <div className="h-3 w-3/4 animate-pulse rounded bg-[rgba(var(--vp-ink-rgb),0.04)]" />
                  <div className="h-10 w-full animate-pulse rounded-lg bg-[rgba(var(--vp-ink-rgb),0.04)]" />
                  <div className="h-10 w-full animate-pulse rounded-lg bg-[rgba(var(--vp-ink-rgb),0.04)]" />
                </div>
              </div>
            )
          ) : (
            <div
              className={`animate-focus-in transition-opacity duration-150 ${
                switchingProfile ? "opacity-80" : "opacity-100"
              }`}
            >
              {page === "status" && (
                <StatusView
                  locale={locale}
                  dict={dict}
                  activeCase={state.activeCase}
                  documentMatrix={state.documentMatrix}
                  credential={state.credential}
                  auditLog={state.auditLog}
                  onNavigatePage={handleNavigatePage}
                />
              )}

              {page === "queue" && (
                <CaseQueueView
                  locale={locale}
                  dict={dict}
                  profiles={state.allProfiles}
                  activeProfileCode={displayedProfileCode}
                  onOpenCase={(code) => {
                    handleSelectProfile(code);
                    setPage("analyst");
                  }}
                />
              )}

              {page === "onboarding" && (
                <OnboardingFlow
                  locale={locale}
                  dict={dict}
                  activeCase={state.activeCase}
                  documentMatrix={state.documentMatrix}
                  legalGlossary={state.legalGlossary}
                  externalStepRequest={externalStepRequest}
                  onSaveProgress={handleSaveProgress}
                  onUploadDocument={handleUploadDocument}
                  onNavigatePage={handleNavigatePage}
                />
              )}

              {page === "vault" && (
                <VaultWorkspace
                  locale={locale}
                  dict={dict}
                  activeCase={state.activeCase}
                  checklist={state.checklist}
                  onSearchVault={handleSearchVault}
                  onRunIdorProof={handleRunIdorProof}
                  onRunForgedTokenProof={handleRunForgedTokenProof}
                />
              )}

              {page === "analyst" && (
                <AnalystConsole
                  locale={locale}
                  dict={dict}
                  activeCase={state.activeCase}
                  opinion={state.opinion}
                  auditLog={state.auditLog}
                  auditChainVerification={state.auditChainVerification}
                  onRecordDecision={handleRecordDecision}
                  onRefreshAgent={handleRefreshAgent}
                  onNavigateTab={handleLegacyNavigate}
                />
              )}

              {page === "passport" && (
                <ZeroPiiPassport
                  locale={locale}
                  dict={dict}
                  activeCase={state.activeCase}
                  credential={state.credential}
                  auditLog={state.auditLog}
                  scannedVerifyHash={scannedVerifyHash}
                  onVerifySelective={handleVerifySelective}
                  onShareMultiCounterparty={handleShareMultiCounterparty}
                  onNavigateTab={handleLegacyNavigate}
                />
              )}
            </div>
          )}

          {/* Minimalist Synthetic Privacy Footer */}
          <footer className="mt-12 border-t border-[var(--vp-border)] pt-5">
            <div className="flex flex-col items-center justify-between gap-2.5 text-center text-xs text-[var(--vp-text-faint)] sm:flex-row sm:text-left">
              <div className="inline-flex shrink-0 items-center gap-2">
                <VeroPassMark size={20} variant="compact" decorative />
                <VeroPassWordmark size="sm" className="text-sm" />
                <span className="font-mono text-[10px] text-[var(--vp-text-faint)]">
                  · MIT · 2026
                </span>
              </div>
              <p className="leading-relaxed">{dict.footerNotice}</p>
            </div>
          </footer>
        </main>
      </div>

      {/* Accessible Confirmation Dialog before Resetting Demo State */}
      <ConfirmResetDialog
        open={resetDialogOpen}
        dict={dict}
        busy={resetting}
        onCancel={() => setResetDialogOpen(false)}
        onConfirm={() => void handleConfirmResetDemo()}
      />

      {/* Floating Status Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-[var(--vp-border-strong)] bg-[var(--vp-surface-subtle)] px-3.5 py-2.5 text-[13px] text-[var(--vp-text)] shadow-2xl"
        >
          <Check className="h-4 w-4 text-[var(--vp-accent)]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
