import {
  computeVerificationSeparation,
  createSyntheticCases,
} from "@/domain/onboarding/synthetic-profiles";
import type { InvestorCase } from "@/domain/onboarding/types";
import { runComplianceOpinionAgent, type ComplianceOpinion } from "@/domain/compliance-agent/agent";
import { appendAuditEntry, type AuditLogEntry } from "@/domain/compliance-agent/audit-log";
import type { IssuedSdJwtCredential } from "@/domain/credentials/sd-jwt";

export interface DemoSessionState {
  sessionId: string;
  createdAt: string;
  cases: Record<string, InvestorCase>;
  opinions: Record<string, ComplianceOpinion>;
  credentials: Record<string, IssuedSdJwtCredential>;
  auditLog: AuditLogEntry[];
}

// Keep store across Next.js dev HMR reloads via globalThis
const globalStore = globalThis as unknown as {
  __veropassSessions?: Map<string, DemoSessionState>;
};

const sessions = globalStore.__veropassSessions ?? new Map<string, DemoSessionState>();
globalStore.__veropassSessions = sessions;

function createFreshSession(sessionId: string): DemoSessionState {
  const cases = createSyntheticCases();
  const opinions: Record<string, ComplianceOpinion> = {
    "TESTE-001": runComplianceOpinionAgent(cases["TESTE-001"]),
    "TESTE-002": runComplianceOpinionAgent(cases["TESTE-002"]),
    "TESTE-003": runComplianceOpinionAgent(cases["TESTE-003"]),
  };

  let auditLog: AuditLogEntry[] = [];
  auditLog = appendAuditEntry(auditLog, {
    profileId: "TESTE-001",
    actorRole: "investor",
    actorName: "Mariana Costa Silva",
    action: "SYNTHETIC_CASE_INITIALIZED",
    summary: {
      pt: "Perfil FICTÍCIO TESTE-001 inicializado com 4 documentos válidos e risco baixo.",
      en: "Synthetic FICTÍCIO profile TESTE-001 initialized with 4 valid docs and low risk.",
    },
  });
  auditLog = appendAuditEntry(auditLog, {
    profileId: "TESTE-002",
    actorRole: "investor",
    actorName: "Carlos Eduardo Mendes",
    action: "DOCUMENT_REJECTED_CROPPED",
    summary: {
      pt: "Comprovante v1 de TESTE-002 rejeitado por imagem cortada; campos preenchidos preservados.",
      en: "Proof of address v1 for TESTE-002 rejected as cropped; all form fields preserved.",
    },
  });
  auditLog = appendAuditEntry(auditLog, {
    profileId: "TESTE-003",
    actorRole: "analyst",
    actorName: "VeroPass Compliance Agent (PAUSE)",
    action: "HIGH_RISK_ESCALATED_TO_HUMAN",
    summary: {
      pt: "Divergência RJ/MG e possível homônimo PEP detectados em TESTE-003; aguardando decisão humana.",
      en: "RJ/MG address mismatch and potential PEP homonym flagged for TESTE-003; awaiting human sign-off.",
    },
  });

  return {
    sessionId,
    createdAt: new Date().toISOString(),
    cases,
    opinions,
    credentials: {},
    auditLog,
  };
}

export function getOrCreateDemoSession(sessionId: string): DemoSessionState {
  const cleanId = (sessionId || "default").slice(0, 64);
  const existing = sessions.get(cleanId);
  if (existing) return existing;
  const fresh = createFreshSession(cleanId);
  sessions.set(cleanId, fresh);
  return fresh;
}

export function resetDemoSession(sessionId: string): DemoSessionState {
  const cleanId = (sessionId || "default").slice(0, 64);
  const fresh = createFreshSession(cleanId);
  sessions.set(cleanId, fresh);
  return fresh;
}

export function refreshCaseDerivedState(session: DemoSessionState, profileId: string): void {
  const item = session.cases[profileId];
  if (!item) return;
  item.verificationSeparation = computeVerificationSeparation(item.form, item.documents);
  const prevDecision = session.opinions[profileId]?.humanDecision;
  const nextOpinion = runComplianceOpinionAgent(item);
  if (prevDecision && item.status === prevDecision.decision) {
    nextOpinion.humanDecision = prevDecision;
  }
  session.opinions[profileId] = nextOpinion;
}
