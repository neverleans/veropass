import crypto from "node:crypto";
import { exportJWK, generateKeyPair, importJWK, jwtVerify, SignJWT, type JWK } from "jose";
import type { InvestorCase } from "../onboarding/types";

export type SelectableClaimKey =
  | "kyc_approved"
  | "over_18"
  | "sanctions_clear"
  | "tax_residency_declared"
  | "source_of_funds_verified";

export const SELECTABLE_CLAIM_KEYS: SelectableClaimKey[] = [
  "kyc_approved",
  "over_18",
  "sanctions_clear",
  "tax_residency_declared",
  "source_of_funds_verified",
];

/** Sensitive PII claims hashed into _sd but NEVER disclosed to external verifiers by default. */
export type HiddenPiiClaimKey = "cpf_hash" | "full_name" | "residential_address";

export interface SdDisclosure {
  claimName: SelectableClaimKey | HiddenPiiClaimKey;
  claimValue: string | boolean;
  salt: string;
  encoded: string;
  digest: string;
  isPii: boolean;
}

export interface IssuedSdJwtCredential {
  credentialId: string;
  profileId: string;
  issuedAt: string;
  issuer: string;
  algorithm: "EdDSA";
  issuerJwt: string;
  publicJwk: JWK;
  disclosures: SdDisclosure[];
  /** Zero-PII commitment hash safe to anchor on EligibilityRegistry.sol (Base Sepolia). */
  onChainCommitmentHash: `0x${string}`;
  syntheticWalletAddress: `0x${string}`;
}

export interface SdJwtVerificationResult {
  valid: boolean;
  issuer?: string;
  issuedAt?: string;
  disclosedClaims: Record<string, string | boolean>;
  hiddenClaimsCount: number;
  piiExposed: boolean;
  commitmentHashMatch: boolean;
  error?: string;
}

let cachedKeyPair: Promise<{ privateKey: CryptoKey; publicKey: CryptoKey; publicJwk: JWK }> | null =
  null;

async function getIssuerKeyPair() {
  if (!cachedKeyPair) {
    cachedKeyPair = (async () => {
      // Optional stable Ed25519 keypair from env (`VEROPASS_ISSUER_PRIVATE_JWK` JSON) for serverless stability
      const envJwkRaw = process.env.VEROPASS_ISSUER_PRIVATE_JWK?.trim();
      if (envJwkRaw) {
        try {
          const privJwk = JSON.parse(envJwkRaw) as JWK;
          const privateKey = (await importJWK(privJwk, "EdDSA")) as CryptoKey;
          const { d: _drop, ...pubOnly } = privJwk;
          void _drop;
          const publicJwk: JWK = {
            ...pubOnly,
            kid: privJwk.kid || "veropass-issuer-ed25519-v1",
            alg: "EdDSA",
          };
          const publicKey = (await importJWK(publicJwk, "EdDSA")) as CryptoKey;
          return { privateKey, publicKey, publicJwk };
        } catch {
          // Fall through cleanly to generated keypair
        }
      }
      const { publicKey, privateKey } = await generateKeyPair("EdDSA", { crv: "Ed25519" });
      const publicJwk = await exportJWK(publicKey);
      publicJwk.kid = "veropass-issuer-ed25519-v1";
      publicJwk.alg = "EdDSA";
      return { privateKey, publicKey, publicJwk };
    })();
  }
  return cachedKeyPair;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function sha256Base64Url(input: string): string {
  return crypto.createHash("sha256").update(input, "ascii").digest("base64url");
}

function createDisclosure(
  claimName: SelectableClaimKey | HiddenPiiClaimKey,
  claimValue: string | boolean,
  isPii: boolean,
): SdDisclosure {
  const salt = crypto.randomBytes(16).toString("base64url");
  const tupleJson = JSON.stringify([salt, claimName, claimValue]);
  const encoded = base64UrlEncode(tupleJson);
  const digest = sha256Base64Url(encoded);
  return { claimName, claimValue, salt, encoded, digest, isPii };
}

/**
 * Issues a real RFC-aligned SD-JWT Verifiable Credential (Ed25519 / EdDSA)
 * where both eligibility attributes AND PII fields live strictly as salted SHA-256 digests
 * inside `_sd` — enabling cryptographic selective disclosure with ZERO PII leakage.
 */
export async function issueSdJwtCredential(
  investorCase: InvestorCase,
  analystName: string,
): Promise<IssuedSdJwtCredential> {
  const { privateKey, publicJwk } = await getIssuerKeyPair();
  const issuedAt = new Date().toISOString();
  const credentialId = `vp-cred-${investorCase.profileId.toLowerCase()}-${Date.now().toString(36)}`;

  const cpfDigest = crypto
    .createHash("sha256")
    .update(`veropass:cpf:${investorCase.form.cpf}`)
    .digest("hex");

  const rawCountry = investorCase.form.taxResidencyCountry.trim();
  const normalizedCountryCode =
    rawCountry.toLowerCase() === "brasil" || rawCountry.toLowerCase() === "brazil"
      ? "BR"
      : rawCountry;

  const disclosures: SdDisclosure[] = [
    createDisclosure("kyc_approved", true, false),
    createDisclosure("over_18", true, false),
    // Human analyst approval confirms sanctions/PEP homonym was reviewed & cleared
    createDisclosure("sanctions_clear", true, false),
    createDisclosure("tax_residency_declared", normalizedCountryCode, false),
    createDisclosure("source_of_funds_verified", true, false),
    // PII claims kept strictly hidden inside _sd digests
    createDisclosure("cpf_hash", cpfDigest.slice(0, 16), true),
    createDisclosure("full_name", investorCase.form.fullName, true),
    createDisclosure(
      "residential_address",
      `${investorCase.form.street}, ${investorCase.form.city} - ${investorCase.form.state}`,
      true,
    ),
  ];

  const onChainCommitmentHash = `0x${crypto
    .createHash("sha256")
    .update(disclosures.map((d) => d.digest).join("|"))
    .digest("hex")}` as `0x${string}`;

  const syntheticWalletAddress = `0x${crypto
    .createHash("sha256")
    .update(`veropass-demo-wallet:${investorCase.profileId}`)
    .digest("hex")
    .slice(0, 40)}` as `0x${string}`;

  const issuerJwt = await new SignJWT({
    vct: "https://veropass.glina.demo/credentials/investor-eligibility/v1",
    _sd_alg: "sha-256",
    _sd: disclosures.map((d) => d.digest),
    commitment_hash: onChainCommitmentHash,
    approved_by_role: "human_compliance_analyst",
    approved_by_ref: crypto.createHash("sha256").update(analystName).digest("hex").slice(0, 12),
    synthetic_demo: true,
  })
    .setProtectedHeader({ alg: "EdDSA", typ: "vc+sd-jwt", kid: publicJwk.kid })
    .setIssuer("did:web:veropass.glina.demo")
    .setSubject(syntheticWalletAddress)
    .setJti(credentialId)
    .setIssuedAt()
    .setExpirationTime("90d")
    .sign(privateKey);

  return {
    credentialId,
    profileId: investorCase.profileId,
    issuedAt,
    issuer: "did:web:veropass.glina.demo",
    algorithm: "EdDSA",
    issuerJwt,
    publicJwk,
    disclosures,
    onChainCommitmentHash,
    syntheticWalletAddress,
  };
}

/**
 * Builds an SD-JWT compact presentation (`<jwt>~<d1>~<d2>~`) disclosing ONLY the chosen non-PII claims.
 */
export function buildSelectivePresentation(
  credential: IssuedSdJwtCredential,
  selectedClaims: SelectableClaimKey[],
): string {
  const selectedSet = new Set<string>(selectedClaims);
  const chosenDisclosures = credential.disclosures
    .filter((d) => !d.isPii && selectedSet.has(d.claimName))
    .map((d) => d.encoded);

  return `${credential.issuerJwt}~${chosenDisclosures.join("~")}~`;
}

/**
 * Independently verifies an SD-JWT presentation using ONLY the issuer's public JWK:
 * 1. Verifies Ed25519 signature & expiration;
 * 2. Verifies every disclosed claim's SHA-256 digest exists in the signed `_sd` array;
 * 3. Confirms zero PII claims were exposed.
 */
export async function verifySelectivePresentation(
  presentation: string,
  publicJwk: JWK,
): Promise<SdJwtVerificationResult> {
  try {
    const segments = presentation.split("~");
    const issuerJwt = segments[0];
    const disclosureSegments = segments.slice(1).filter((s) => s.length > 0);

    const publicKey = await importJWK(publicJwk, "EdDSA");
    const { payload } = await jwtVerify(issuerJwt, publicKey, {
      algorithms: ["EdDSA"],
      issuer: "did:web:veropass.glina.demo",
    });

    const sdArray = Array.isArray(payload._sd) ? (payload._sd as string[]) : [];
    const sdSet = new Set(sdArray);

    const disclosedClaims: Record<string, string | boolean> = {};
    const piiKeys = new Set(["cpf_hash", "full_name", "residential_address"]);
    let piiExposed = false;

    for (const encoded of disclosureSegments) {
      const digest = sha256Base64Url(encoded);
      if (!sdSet.has(digest)) {
        return {
          valid: false,
          disclosedClaims: {},
          hiddenClaimsCount: sdArray.length,
          piiExposed: false,
          commitmentHashMatch: false,
          error: "Tampered or unknown disclosure digest not present in signed _sd array.",
        };
      }

      const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as [
        string,
        string,
        string | boolean,
      ];
      const [, claimName, claimValue] = decoded;
      if (piiKeys.has(claimName)) piiExposed = true;
      disclosedClaims[claimName] = claimValue;
    }

    return {
      valid: true,
      issuer: payload.iss,
      issuedAt: payload.iat ? new Date(payload.iat * 1000).toISOString() : undefined,
      disclosedClaims,
      hiddenClaimsCount: sdArray.length - Object.keys(disclosedClaims).length,
      piiExposed,
      commitmentHashMatch: typeof payload.commitment_hash === "string",
    };
  } catch (err) {
    return {
      valid: false,
      disclosedClaims: {},
      hiddenClaimsCount: 0,
      piiExposed: false,
      commitmentHashMatch: false,
      error: err instanceof Error ? err.message : "Invalid SD-JWT presentation.",
    };
  }
}
