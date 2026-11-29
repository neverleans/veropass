"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bot,
  FileText,
  Fingerprint,
  FolderLock,
  Globe,
  RotateCcw,
  Shield,
} from "lucide-react";
import ptDict from "@/messages/pt.json";
import enDict from "@/messages/en.json";
import type {
  DocumentRequirement,
  InvestorCase,
  InvestorFormData,
  LegalGlossaryTerm,
  Locale,
} from "@/domain/onboarding/types";
import type { VaultChecklistItem, VaultSearchResponse } from "@/domain/vault/vault-service";
import type { ComplianceOpinion } from "@/domain/compliance-agent/agent";
import type { AuditLogEntry } from "@/domain/compliance-agent/audit-log";
import type {
  IssuedSdJwtCredential,
  SdJwtVerificationResult,
  SelectableClaimKey,
} from "@/domain/credentials/sd-jwt";
import type { BrowserOcrDraftField } from "@/infrastructure/browser-ocr";
import { OnboardingFlow } from "./OnboardingFlow";
import { VaultWorkspace } from "./VaultWorkspace";
import { AnalystConsole } from "./AnalystConsole";
import { ZeroPiiPassport } from "./ZeroPiiPassport";

type TabKey = "onboarding" | "vault" | "analyst" | "passport";

interface DemoStatePayload {
  sessionId: string;
  activeCase: InvestorCase;
  checklist: VaultChecklistItem[];
  opinion: ComplianceOpinion;
  credential: IssuedSdJwtCredential | null;
  auditLog: AuditLogEntry[];
  auditChainVerification: { valid: boolean; checkedEntries: number; brokenAtIndex?: number };
  allProfiles: Array<{
    profileId: string;
    code: "TESTE-001" | "TESTE-002" | "TESTE-003";
    fullName: string;
    status: InvestorCase["status"];
    scenarioBadge: Record<Locale, string>;
    scenarioDescription: Record<Locale, string>;
    suggestedRisk: "low" | "medium" | "high";
    hasCredential: boolean;
  }>;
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
  const [tab, setTab] = useState<TabKey>("onboarding");
  const [profileId, setProfileId] = useState<"TESTE-001" | "TESTE-002" | "TESTE-003">("TESTE-001");
  const [sessionId, setSessionId] = useState<string>("init");
  const [state, setState] = useState<DemoStatePayload | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const dict = locale === "pt" ? ptDict : enDict;

  const fetchState = useCallback(
    async (targetProfile: string, sid: string) => {
      const res = await fetch(`/api/demo/state?profileId=${encodeURIComponent(targetProfile)}`, {
        headers: {
          "x-veropass-session": sid,
          "x-actor-role": "analyst",
        },
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as DemoStatePayload;
      setState(data);
    },
    [],
  );

  useEffect(() => {
    const sid = getOrCreateBrowserSessionId();
    setSessionId(sid);
    if (typeof window !== "undefined") {
      const savedProfile = window.sessionStorage.getItem("veropass_active_profile");
      if (savedProfile === "TESTE-001" || savedProfile === "TESTE-002" || savedProfile === "TESTE-003") {
        setProfileId(savedProfile);
        void fetchState(savedProfile, sid);
        return;
      }
    }
    void fetchState(profileId, sid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (sessionId === "init") return;
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("veropass_active_profile", profileId);
    }
    void fetchState(profileId, sessionId);
  }, [fetchState, profileId, sessionId]);

  async function handleResetDemo() {
    await fetch("/api/demo/reset", {
      method: "POST",
      headers: { "x-veropass-session": sessionId },
    });
    await fetchState(profileId, sessionId);
    setResetNotice(dict.resetDone);
    setTimeout(() => setResetNotice(null), 3500);
  }

  async function handleSaveProgress(payload: {
    form: InvestorFormData;
    currentStep: number;
    activeUserSeconds: number;
    submit?: boolean;
  }) {
    await fetch(`/api/onboarding/${profileId}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-actor-role": "investor",
        "x-actor-profile": profileId,
      },
      body: JSON.stringify(payload),
    });
    await fetchState(profileId, sessionId);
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
  }) {
    await fetch(`/api/vault/${profileId}/upload`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-actor-role": "investor",
        "x-actor-profile": profileId,
      },
      body: JSON.stringify(input),
    });
    await fetchState(profileId, sessionId);
  }

  async function handleSearchVault(query: string): Promise<VaultSearchResponse> {
    const res = await fetch(`/api/vault/${profileId}/search`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-actor-role": "analyst",
      },
      body: JSON.stringify({ query }),
    });
    return (await res.json()) as VaultSearchResponse;
  }

  async function handleRunIdorProof() {
    // Real live HTTP call: Investor TESTE-002 attempting to access TESTE-001's vault
    const res = await fetch("/api/vault/TESTE-001", {
      method: "GET",
      headers: {
        "x-veropass-session": sessionId,
        "x-actor-role": "investor",
        "x-actor-profile": "TESTE-002",
        "x-actor-name": "Carlos Eduardo Mendes (TESTE-002)",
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
  }) {
    await fetch(`/api/compliance/${profileId}/decision`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-actor-role": "analyst",
      },
      body: JSON.stringify(payload),
    });
    await fetchState(profileId, sessionId);
  }

  async function handleRefreshAgent() {
    await fetch(`/api/compliance/${profileId}/refresh`, {
      method: "POST",
      headers: {
        "x-veropass-session": sessionId,
        "x-actor-role": "analyst",
      },
    });
    await fetchState(profileId, sessionId);
  }

  async function handleVerifySelective(selectedClaims: SelectableClaimKey[]) {
    const res = await fetch("/api/credentials/verify", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-veropass-session": sessionId,
        "x-actor-role": "verifier",
      },
      body: JSON.stringify({ profileId, selectedClaims }),
    });
    return (await res.json()) as {
      presentation: string;
      verification: SdJwtVerificationResult;
      onChainCommitmentHash: string;
      syntheticWalletAddress: string;
    };
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Top Agency Header */}
      <header className="glass-card rounded-2xl px-5 py-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3.5">
            {/* VeroPass Shield-V-Globe Emblem */}
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-gradient-to-br from-emerald-500/20 via-cyan-500/15 to-slate-900 shadow-lg shadow-emerald-500/15">
              <Shield className="h-5 w-5 text-emerald-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                  VeroPass
                </h1>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-emerald-300">
                  {dict.hackathonBadge}
                </span>
              </div>
              <p className="text-xs text-slate-400">{dict.brandTagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Clean PT-BR / EN Toggle (Marco's live tip + Joe Yoder accessibility) */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded-xl border border-white/15 bg-slate-950/75 p-1 text-xs"
            >
              <Globe className="mx-1.5 h-3.5 w-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => setLocale("pt")}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  locale === "pt"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                PT-BR
              </button>
              <button
                type="button"
                onClick={() => setLocale("en")}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  locale === "en"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleResetDemo()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-rose-400/40 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{dict.resetDemo}</span>
            </button>
          </div>
        </div>

        {resetNotice && (
          <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200">
            {resetNotice}
          </p>
        )}
      </header>

      {/* 1-Click Judge Demo Profile Bar (TESTE-001 / TESTE-002 / TESTE-003) */}
      <section aria-label={dict.demoBarTitle} className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {dict.demoBarTitle}
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            {locale === "pt" ? "Sem login · 1 clique" : "No login · 1 click"}
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {(state?.allProfiles ?? []).map((p) => {
            const isSelected = p.code === profileId;
            return (
              <button
                key={p.code}
                type="button"
                onClick={() => setProfileId(p.code)}
                className={`glass-card-hover rounded-2xl border p-4 text-left ${
                  isSelected
                    ? "border-emerald-400/60 bg-emerald-500/[0.09] shadow-lg shadow-emerald-500/10"
                    : "border-white/10 bg-white/[0.02] hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-emerald-300">{p.code}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      p.status === "approved"
                        ? "bg-emerald-500/20 text-emerald-200"
                        : p.status === "action_required"
                          ? "bg-rose-500/20 text-rose-200"
                          : "bg-cyan-500/20 text-cyan-200"
                    }`}
                  >
                    {dict.status[p.status]}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-white">
                  {p.fullName} ·{" "}
                  <span className="text-xs font-medium text-cyan-300">
                    {p.scenarioBadge[locale]}
                  </span>
                </p>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                  {p.scenarioDescription[locale]}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4 Bounded Context Navigation Tabs */}
      <nav
        aria-label="Módulos VeroPass"
        className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      >
        {[
          { key: "onboarding" as const, label: dict.tabs.onboarding, icon: FileText },
          { key: "vault" as const, label: dict.tabs.vault, icon: FolderLock },
          { key: "analyst" as const, label: dict.tabs.analyst, icon: Bot },
          { key: "passport" as const, label: dict.tabs.passport, icon: Fingerprint },
        ].map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold transition ${
                active
                  ? "border-emerald-400/50 bg-gradient-to-r from-emerald-500/20 to-cyan-500/15 text-white shadow-md shadow-emerald-500/10"
                  : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-white"
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? "text-emerald-300" : "text-slate-500"}`} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Bounded Context Workspace */}
      <main className="mt-6">
        {!state ? (
          <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
            {locale === "pt" ? "Carregando demonstração VeroPass..." : "Loading VeroPass demo..."}
          </div>
        ) : (
          <>
            {tab === "onboarding" && (
              <OnboardingFlow
                locale={locale}
                dict={dict}
                activeCase={state.activeCase}
                documentMatrix={state.documentMatrix}
                legalGlossary={state.legalGlossary}
                onSaveProgress={handleSaveProgress}
                onUploadDocument={handleUploadDocument}
                onNavigateTab={setTab}
              />
            )}

            {tab === "vault" && (
              <VaultWorkspace
                locale={locale}
                dict={dict}
                activeCase={state.activeCase}
                checklist={state.checklist}
                onSearchVault={handleSearchVault}
                onRunIdorProof={handleRunIdorProof}
              />
            )}

            {tab === "analyst" && (
              <AnalystConsole
                locale={locale}
                dict={dict}
                activeCase={state.activeCase}
                opinion={state.opinion}
                auditLog={state.auditLog}
                auditChainVerification={state.auditChainVerification}
                onRecordDecision={handleRecordDecision}
                onRefreshAgent={handleRefreshAgent}
                onNavigateTab={setTab}
              />
            )}

            {tab === "passport" && (
              <ZeroPiiPassport
                locale={locale}
                dict={dict}
                activeCase={state.activeCase}
                credential={state.credential}
                onVerifySelective={handleVerifySelective}
                onNavigateTab={setTab}
              />
            )}
          </>
        )}
      </main>

      {/* Privacy & Synthetic Data Footer (04-guia.md L24) */}
      <footer className="mt-10 rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-4 text-center text-xs text-slate-400">
        {dict.footerNotice}
      </footer>
    </div>
  );
}
