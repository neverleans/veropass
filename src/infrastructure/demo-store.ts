import fs from "node:fs";
import os from "node:os";
import path from "node:path";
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

const globalStore = globalThis as unknown as {
  __veropassSessions?: Map<string, DemoSessionState>;
};

const sessions = globalStore.__veropassSessions ?? new Map<string, DemoSessionState>();
globalStore.__veropassSessions = sessions;

const SNAPSHOT_DIR = path.join(os.tmpdir(), "veropass-demo-sessions");

function safeFilePath(sessionId: string): string {
  const clean = sessionId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  return path.join(SNAPSHOT_DIR, `${clean}.json`);
}

function readSnapshot(sessionId: string): DemoSessionState | null {
  try {
    const file = safeFilePath(sessionId);
    if (!fs.existsSync(file)) return null;
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as DemoSessionState;
    if (parsed && parsed.cases && parsed.opinions && Array.isArray(parsed.auditLog)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function persistDemoSession(session: DemoSessionState): void {
  sessions.set(session.sessionId, session);
  try {
    fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
    fs.writeFileSync(safeFilePath(session.sessionId), JSON.stringify(session), "utf8");
  } catch {
    // Fallback gracefully to in-memory Map if filesystem is read-only
  }
}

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

  const fresh: DemoSessionState = {
    sessionId,
    createdAt: new Date().toISOString(),
    cases,
    opinions,
    credentials: {},
    auditLog,
  };
  persistDemoSession(fresh);
  return fresh;
}

export function getOrCreateDemoSession(sessionId: string): DemoSessionState {
  const cleanId = (sessionId || "default").slice(0, 64);
  const mem = sessions.get(cleanId);
  if (mem) return mem;

  const fromDisk = readSnapshot(cleanId);
  if (fromDisk) {
    sessions.set(cleanId, fromDisk);
    return fromDisk;
  }

  return createFreshSession(cleanId);
}

export function resetDemoSession(sessionId: string): DemoSessionState {
  const cleanId = (sessionId || "default").slice(0, 64);
  try {
    const file = safeFilePath(cleanId);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  } catch {
    // Ignore
  }
  return createFreshSession(cleanId);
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
  persistDemoSession(session);
}
