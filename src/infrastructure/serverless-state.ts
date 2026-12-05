import crypto from "node:crypto";
import zlib from "node:zlib";
import {
  computeVerificationSeparation,
  createBlankInvestorCase,
  createSyntheticCases,
} from "@/domain/onboarding/synthetic-profiles";
import type { InvestorCase } from "@/domain/onboarding/types";
import { runComplianceOpinionAgent, type ComplianceOpinion } from "@/domain/compliance-agent/agent";
import { AUDIT_GENESIS_HASH, type AuditLogEntry } from "@/domain/compliance-agent/audit-log";
import type { IssuedSdJwtCredential } from "@/domain/credentials/sd-jwt";
import type { DemoSessionState } from "./demo-store";

export const SERVERLESS_STATE_HEADER = "x-veropass-state";
const STATE_PREFIX = "vps2";
const MAX_HEADER_CHARS = 14_000;
const MAX_DECOMPRESSED_BYTES = 256 * 1024;

function getStateSigningSecret(): string {
  return (
    process.env.VEROPASS_SESSION_SECRET?.trim() ||
    "veropass-hacklab-glina-2026-hmac-session-key-v1"
  );
}

function signPayload(encoded: string): string {
  return crypto
    .createHmac("sha256", getStateSigningSecret())
    .update(`${STATE_PREFIX}:${encoded}`)
    .digest("base64url");
}

type StrippedCase = Omit<
  InvestorCase,
  "verificationSeparation" | "scenarioBadge" | "scenarioDescription"
>;

interface CompactServerlessSnapshot {
  sessionId: string;
  createdAt: string;
  /** Only profiles mutated from their synthetic defaults (delta encoding). */
  modifiedCases: Record<string, StrippedCase>;
  humanDecisions: Record<string, ComplianceOpinion["humanDecision"]>;
  llmOpinions: Record<string, ComplianceOpinion>;
  credentials: Record<string, IssuedSdJwtCredential>;
  auditLog: AuditLogEntry[];
  /** Preserves SHA-256 chain anchor when auditLog exceeds 40 entries. */
  auditChainAnchorHash?: string;
}

function normalizeForDelta(c: InvestorCase): string {
  return JSON.stringify({
    status: c.status,
    currentStep: c.currentStep,
    form: c.form,
    documents: c.documents.map((d) => ({
      category: d.category,
      currentVersion: d.currentVersion,
      versions: d.versions.map((v) => ({
        version: v.version,
        fileName: v.fileName,
        status: v.status,
        qualityScore: v.qualityScore,
        extractedFields: v.extractedFields,
      })),
    })),
    activeUserSeconds: c.metrics.activeUserSeconds,
    completedAt: c.metrics.completedAt ?? null,
    divergenceExplanation: c.divergenceExplanation ?? null,
    resubmissionRequests: c.resubmissionRequests ?? [],
  });
}

function stripCaseForTransport(c: InvestorCase): StrippedCase {
  const {
    verificationSeparation: _sep,
    scenarioBadge: _badge,
    scenarioDescription: _desc,
    ...rest
  } = c;
  void _sep;
  void _badge;
  void _desc;
  return rest;
}

/**
 * Serializes and signs a compact, delta-encoded, Brotli-compressed session snapshot so state stays
 * 100% consistent across stateless serverless containers (e.g. Vercel Free Tier) without external DBs.
 * HMAC-SHA256 prevents any client-side tampering or privilege escalation.
 */
export function serializeSignedSessionState(session: DemoSessionState): string | null {
  try {
    const baseline = createSyntheticCases();
    const modifiedCases: Record<string, StrippedCase> = {};
    const humanDecisions: Record<string, ComplianceOpinion["humanDecision"]> = {};
    const llmOpinions: Record<string, ComplianceOpinion> = {};

    for (const [profileId, c] of Object.entries(session.cases)) {
      const base = baseline[profileId];
      if (!base || normalizeForDelta(c) !== normalizeForDelta(base)) {
        modifiedCases[profileId] = stripCaseForTransport(c);
      }
    }

    for (const [profileId, op] of Object.entries(session.opinions)) {
      if (op.humanDecision) {
        humanDecisions[profileId] = op.humanDecision;
      }
      if (op.engineMode === "llm_assisted") {
        llmOpinions[profileId] = op;
      }
    }

    const maxEntries = 40;
    const truncated = session.auditLog.length > maxEntries;
    const slicedAuditLog = truncated ? session.auditLog.slice(-maxEntries) : session.auditLog;
    const auditChainAnchorHash = truncated
      ? slicedAuditLog[0]?.previousHash
      : session.auditChainAnchorHash && session.auditChainAnchorHash !== AUDIT_GENESIS_HASH
        ? session.auditChainAnchorHash
        : undefined;

    const compact: CompactServerlessSnapshot = {
      sessionId: session.sessionId,
      createdAt: session.createdAt,
      modifiedCases,
      humanDecisions,
      llmOpinions,
      credentials: session.credentials,
      auditLog: slicedAuditLog,
      ...(auditChainAnchorHash ? { auditChainAnchorHash } : {}),
    };

    const rawJson = JSON.stringify(compact);
    const compressed = zlib.brotliCompressSync(Buffer.from(rawJson, "utf8"), {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 },
    });
    const encoded = compressed.toString("base64url");
    const sig = signPayload(encoded);
    const token = `${STATE_PREFIX}.${encoded}.${sig}`;

    if (token.length > MAX_HEADER_CHARS) {
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

/**
 * Verifies the HMAC-SHA256 signature and decompresses a serverless session snapshot.
 * Returns null immediately on any tampered signature, malformed payload, or sessionId mismatch.
 */
export function deserializeSignedSessionState(
  rawHeader: string | null | undefined,
  expectedSessionId: string,
): DemoSessionState | null {
  if (!rawHeader) return null;
  const trimmed = rawHeader.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_HEADER_CHARS) return null;

  const parts = trimmed.split(".");
  if (parts.length !== 3 || parts[0] !== STATE_PREFIX) return null;

  const [, encoded, providedSig] = parts;
  const expectedSig = signPayload(encoded);

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const compressed = Buffer.from(encoded, "base64url");
    const decompressed = zlib.brotliDecompressSync(compressed, {
      maxOutputLength: MAX_DECOMPRESSED_BYTES,
    });
    const parsed = JSON.parse(decompressed.toString("utf8")) as CompactServerlessSnapshot;

    if (
      !parsed ||
      parsed.sessionId !== expectedSessionId ||
      !parsed.modifiedCases ||
      !parsed.credentials ||
      !Array.isArray(parsed.auditLog)
    ) {
      return null;
    }

    const cases = createSyntheticCases();
    // Anchor unmodified baseline cases to parsed.createdAt so startedAt/lastSavedAt stay stable
    // across serverless requests and never falsely trigger step-resets or stale-snapshot overrides.
    for (const c of Object.values(cases)) {
      c.metrics.startedAt = parsed.createdAt;
      c.metrics.lastSavedAt = parsed.createdAt;
    }
    for (const [profileId, stripped] of Object.entries(parsed.modifiedCases)) {
      const base =
        cases[profileId] ?? (profileId === "TESTE-004" ? createBlankInvestorCase() : undefined);
      cases[profileId] = {
        ...stripped,
        scenarioBadge: base?.scenarioBadge ?? { pt: profileId, en: profileId },
        scenarioDescription: base?.scenarioDescription ?? { pt: "", en: "" },
        verificationSeparation: computeVerificationSeparation(stripped.form, stripped.documents),
      };
    }

    const opinions: Record<string, ComplianceOpinion> = {};
    for (const [profileId, fullCase] of Object.entries(cases)) {
      const llmOp = parsed.llmOpinions?.[profileId];
      const opinion = llmOp ?? runComplianceOpinionAgent(fullCase);
      const decision = parsed.humanDecisions?.[profileId];
      if (decision) {
        opinion.humanDecision = decision;
      }
      opinions[profileId] = opinion;
    }

    return {
      sessionId: parsed.sessionId,
      createdAt: parsed.createdAt,
      cases,
      opinions,
      credentials: parsed.credentials,
      auditLog: parsed.auditLog,
      ...(parsed.auditChainAnchorHash
        ? { auditChainAnchorHash: parsed.auditChainAnchorHash }
        : {}),
    };
  } catch {
    return null;
  }
}
