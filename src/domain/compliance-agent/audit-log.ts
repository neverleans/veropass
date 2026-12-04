import crypto from "node:crypto";
import type { ActorRole, Locale } from "../onboarding/types";

export interface AuditLogEntry {
  index: number;
  timestamp: string;
  profileId: string;
  actorRole: ActorRole;
  actorName: string;
  action: string;
  summary: Record<Locale, string>;
  previousHash: string;
  hash: string;
}

export function computeAuditHash(
  entry: Omit<AuditLogEntry, "hash">,
): string {
  const canonical = JSON.stringify({
    index: entry.index,
    timestamp: entry.timestamp,
    profileId: entry.profileId,
    actorRole: entry.actorRole,
    actorName: entry.actorName,
    action: entry.action,
    summary: entry.summary,
    previousHash: entry.previousHash,
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export const AUDIT_GENESIS_HASH = "GENESIS_VEROPASS_AUDIT_V1";

export function appendAuditEntry(
  chain: AuditLogEntry[],
  input: Omit<AuditLogEntry, "index" | "timestamp" | "previousHash" | "hash">,
): AuditLogEntry[] {
  const prev = chain[chain.length - 1];
  const previousHash = prev ? prev.hash : AUDIT_GENESIS_HASH;
  const unsigned: Omit<AuditLogEntry, "hash"> = {
    index: prev ? prev.index + 1 : 0,
    timestamp: new Date().toISOString(),
    ...input,
    previousHash,
  };
  const hash = computeAuditHash(unsigned);
  return [...chain, { ...unsigned, hash }];
}

export function verifyAuditChain(
  chain: AuditLogEntry[],
  anchorHash: string = AUDIT_GENESIS_HASH,
): {
  valid: boolean;
  checkedEntries: number;
  brokenAtIndex?: number;
} {
  for (let i = 0; i < chain.length; i++) {
    const entry = chain[i];
    const expectedPrev = i === 0 ? anchorHash : chain[i - 1].hash;
    if (entry.previousHash !== expectedPrev) {
      return { valid: false, checkedEntries: i + 1, brokenAtIndex: i };
    }
    const { hash, ...rest } = entry;
    if (computeAuditHash(rest) !== hash) {
      return { valid: false, checkedEntries: i + 1, brokenAtIndex: i };
    }
  }
  return { valid: true, checkedEntries: chain.length };
}
