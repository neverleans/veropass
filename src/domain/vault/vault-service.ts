import crypto from "node:crypto";
import type {
  ActorSession,
  DocumentCategory,
  InvestorCase,
  Locale,
  VaultDocument,
  VaultDocumentVersion,
} from "../onboarding/types";
import { DOCUMENT_MATRIX } from "../onboarding/synthetic-profiles";

export interface AuthorizationResult {
  allowed: boolean;
  status: 200 | 403;
  code: "OK" | "IDOR_FORBIDDEN" | "ROLE_FORBIDDEN";
  reason: Record<Locale, string>;
}

/**
 * Server-side RBAC + Anti-IDOR enforcement (OWASP Authorization Cheat Sheet & 04-guia.md L39).
 * Never relies on UI hiding — enforced strictly on every vault/compliance API request.
 */
export function authorizeProfileAccess(
  actor: ActorSession,
  targetProfileId: string,
  requiredScope: "vault_read" | "vault_write" | "analyst_decision",
): AuthorizationResult {
  if (requiredScope === "analyst_decision") {
    if (actor.role !== "analyst") {
      return {
        allowed: false,
        status: 403,
        code: "ROLE_FORBIDDEN",
        reason: {
          pt: `Acesso negado (403): papel '${actor.role}' não tem permissão para registrar decisão de compliance.`,
          en: `Access denied (403): role '${actor.role}' cannot record compliance decisions.`,
        },
      };
    }
    return {
      allowed: true,
      status: 200,
      code: "OK",
      reason: { pt: "Autorizado como analista.", en: "Authorized as compliance analyst." },
    };
  }

  if (actor.role === "verifier") {
    return {
      allowed: false,
      status: 403,
      code: "ROLE_FORBIDDEN",
      reason: {
        pt: "Acesso negado (403): verificadores externos só podem validar provas SD-JWT — nunca ler documentos brutos do Cofre (Zero-PII).",
        en: "Access denied (403): external verifiers may only verify SD-JWT proofs — never read raw Vault documents (Zero-PII).",
      },
    };
  }

  if (actor.role === "investor") {
    if (!actor.profileId || actor.profileId !== targetProfileId) {
      return {
        allowed: false,
        status: 403,
        code: "IDOR_FORBIDDEN",
        reason: {
          pt: `Bloqueio Anti-IDOR no servidor (403): sessão '${actor.profileId ?? "anon"}' tentou acessar documentos do perfil '${targetProfileId}'.`,
          en: `Server-side Anti-IDOR block (403): session '${actor.profileId ?? "anon"}' attempted to access documents belonging to '${targetProfileId}'.`,
        },
      };
    }
  }

  return {
    allowed: true,
    status: 200,
    code: "OK",
    reason: { pt: "Acesso autorizado no servidor.", en: "Server-side access authorized." },
  };
}

export interface VaultChecklistItem {
  category: DocumentCategory;
  title: Record<Locale, string>;
  state: "ok" | "missing" | "rejected" | "expiring_soon" | "expired";
  currentVersion: number;
  expiresAt?: string;
  daysUntilExpiration?: number;
  note: Record<Locale, string>;
}

export function buildVaultChecklist(
  documents: VaultDocument[],
  nowIso = "2026-11-29T12:00:00.000Z",
): VaultChecklistItem[] {
  const nowMs = new Date(nowIso).getTime();

  return DOCUMENT_MATRIX.map((req) => {
    const doc = documents.find((d) => d.category === req.category);
    const latest = doc?.versions[doc.versions.length - 1];

    if (!doc || !latest) {
      return {
        category: req.category,
        title: req.title,
        state: "missing",
        currentVersion: 0,
        note: {
          pt: "Documento obrigatório ainda não enviado.",
          en: "Required document has not been uploaded yet.",
        },
      };
    }

    if (latest.status === "rejected") {
      return {
        category: req.category,
        title: req.title,
        state: "rejected",
        currentVersion: latest.version,
        expiresAt: latest.expiresAt,
        note: latest.rejectionReason ?? req.defaultRejectionReason,
      };
    }

    const diffDays = Math.ceil((new Date(latest.expiresAt).getTime() - nowMs) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) {
      return {
        category: req.category,
        title: req.title,
        state: "expired",
        currentVersion: latest.version,
        expiresAt: latest.expiresAt,
        daysUntilExpiration: diffDays,
        note: {
          pt: `Documento vencido há ${Math.abs(diffDays)} dia(s) — solicitar atualização.`,
          en: `Document expired ${Math.abs(diffDays)} day(s) ago — request renewal.`,
        },
      };
    }

    if (diffDays <= 15) {
      return {
        category: req.category,
        title: req.title,
        state: "expiring_soon",
        currentVersion: latest.version,
        expiresAt: latest.expiresAt,
        daysUntilExpiration: diffDays,
        note: {
          pt: `Válido, mas vence em ${diffDays} dia(s) (prazo fictício de 90 dias).`,
          en: `Valid, but expires in ${diffDays} day(s) (synthetic 90-day window).`,
        },
      };
    }

    return {
      category: req.category,
      title: req.title,
      state: "ok",
      currentVersion: latest.version,
      expiresAt: latest.expiresAt,
      daysUntilExpiration: diffDays,
      note: {
        pt: `Verificado (v${latest.version}) · válido por mais ${diffDays} dias.`,
        en: `Verified (v${latest.version}) · valid for ${diffDays} more days.`,
      },
    };
  });
}

/**
 * Appends a new version (v1 -> v2) without deleting or overwriting previous versions,
 * preserving full audit trail for the compliance analyst (04-guia.md L29).
 */
export function appendDocumentVersion(
  documents: VaultDocument[],
  profileId: string,
  category: DocumentCategory,
  input: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    simulateGoodQuality: boolean;
    investorForm: InvestorCase["form"];
    ocrConfidence?: number;
    ocrFields?: Array<{
      key: string;
      labelPt: string;
      labelEn: string;
      value: string;
    }>;
  },
): VaultDocument[] {
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 85 * 24 * 60 * 60 * 1000).toISOString();
  const sha256 = crypto
    .createHash("sha256")
    .update(`${profileId}:${category}:${input.fileName}:${nowIso}`)
    .digest("hex");

  return documents.map((doc) => {
    if (doc.category !== category) return doc;

    const nextVersionNumber = doc.currentVersion + 1;
    const preservedVersions: VaultDocumentVersion[] = doc.versions.map((v) =>
      v.status === "ocr_verified" ? { ...v, status: "superseded" } : v,
    );

    const extractedFields =
      input.ocrFields && input.ocrFields.length > 0
        ? input.ocrFields.map((f) => ({
            key: f.key,
            label: { pt: f.labelPt, en: f.labelEn },
            value: f.value,
            confidence: input.ocrConfidence ?? 0.92,
            matchesForm:
              f.key === "cep"
                ? f.value.replace(/\D/g, "") === input.investorForm.cep.replace(/\D/g, "")
                : f.key === "cpf"
                  ? f.value.replace(/\D/g, "") === input.investorForm.cpf.replace(/\D/g, "")
                  : f.key === "street"
                    ? f.value
                        .toLowerCase()
                        .includes(input.investorForm.street.split(",")[0].toLowerCase().trim())
                    : true,
            confirmedByInvestor: true,
          }))
        : category === "proof_of_address"
          ? input.simulateGoodQuality
            ? [
                {
                  key: "street",
                  label: { pt: "Endereço Extraído", en: "Extracted Address" },
                  value: `${input.investorForm.street}, ${input.investorForm.city} - ${input.investorForm.state}`,
                  confidence: 0.97,
                  matchesForm: true,
                  confirmedByInvestor: true,
                },
                {
                  key: "cep",
                  label: { pt: "CEP", en: "Postal Code" },
                  value: input.investorForm.cep,
                  confidence: 0.98,
                  matchesForm: true,
                  confirmedByInvestor: true,
                },
              ]
            : [
                {
                  key: "street",
                  label: { pt: "Endereço Extraído", en: "Extracted Address" },
                  value: "[ILEGÍVEL — IMAGEM CORTADA]",
                  valueLocalized: {
                    pt: "[ILEGÍVEL — IMAGEM CORTADA]",
                    en: "[UNREADABLE — CROPPED IMAGE]",
                  },
                  confidence: 0.22,
                  matchesForm: false,
                  confirmedByInvestor: false,
                },
              ]
          : [
              {
                key: "fullName",
                label: { pt: "Nome Completo", en: "Full Name" },
                value: input.investorForm.fullName,
                confidence: 0.97,
                matchesForm: true,
                confirmedByInvestor: true,
              },
            ];

    const newVersion: VaultDocumentVersion = {
      versionId: `${doc.documentId}-v${nextVersionNumber}`,
      version: nextVersionNumber,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      uploadedAt: nowIso,
      expiresAt,
      status: input.simulateGoodQuality ? "ocr_verified" : "rejected",
      qualityScore: input.ocrConfidence ?? (input.simulateGoodQuality ? 0.96 : 0.31),
      rejectionReason: input.simulateGoodQuality
        ? undefined
        : {
            pt: "Não conseguimos ler o endereço. Envie novamente o comprovante completo.",
            en: "We could not read the address. Please re-upload the complete bill.",
          },
      resubmissionHint: input.simulateGoodQuality
        ? undefined
        : {
            pt: "Mostre os 4 cantos do comprovante com boa iluminação.",
            en: "Show all 4 corners of the bill in good lighting.",
          },
      extractedFields,
      syntheticPreviewKind: input.simulateGoodQuality ? "address_valid" : "address_cropped",
      sha256,
    };

    return {
      ...doc,
      currentVersion: nextVersionNumber,
      versions: [...preservedVersions, newVersion],
    };
  });
}

export interface VaultSearchCitation {
  documentId: string;
  fileName: string;
  category: DocumentCategory;
  version: number;
  excerpt: string;
}

export interface VaultSearchResponse {
  query: string;
  answered: boolean;
  answer: Record<Locale, string>;
  citations: VaultSearchCitation[];
}

/**
 * Natural-Language Vault Search (DIST_PEDRO L812 + D-4 Médio)
 * Grounded strictly on extracted vault fields & version metadata, citing exact document + version.
 */
export function searchVaultNaturalLanguage(
  investorCase: InvestorCase,
  rawQuery: string,
): VaultSearchResponse {
  const q = rawQuery.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").trim();
  const docs = investorCase.documents;

  const latestOf = (cat: DocumentCategory) => {
    const doc = docs.find((d) => d.category === cat);
    if (!doc) return null;
    return { doc, latest: doc.versions[doc.versions.length - 1] };
  };

  // 1. Address query
  if (/(endereco|address|cep|mora|residencia|rua|cidade)/.test(q)) {
    const ref = latestOf("proof_of_address");
    if (!ref) {
      return {
        query: rawQuery,
        answered: false,
        answer: {
          pt: "Não há comprovante de residência no cofre deste cliente.",
          en: "No proof of address was found in this client's vault.",
        },
        citations: [],
      };
    }
    const street = ref.latest.extractedFields.find((f) => f.key === "street");
    const matches = street?.matchesForm ?? false;
    return {
      query: rawQuery,
      answered: true,
      answer: {
        pt:
          ref.latest.status === "rejected"
            ? `O comprovante atual (v${ref.latest.version}) foi rejeitado por estar cortado/ilegível. Na ficha, o cliente declarou: ${investorCase.form.street}, ${investorCase.form.city} - ${investorCase.form.state} (CEP ${investorCase.form.cep}).`
            : `Endereço extraído do comprovante (v${ref.latest.version}): ${street?.value ?? "N/A"}. ${
                matches
                  ? "Coincide com a ficha cadastral."
                  : `ATENÇÃO: diverge do endereço declarado na ficha (${investorCase.form.street}, ${investorCase.form.city} - ${investorCase.form.state}).`
              }`,
        en:
          ref.latest.status === "rejected"
            ? `The current bill (v${ref.latest.version}) was rejected as cropped/unreadable. Form declares: ${investorCase.form.street}, ${investorCase.form.city} - ${investorCase.form.state} (CEP ${investorCase.form.cep}).`
            : `Address extracted from proof of address (v${ref.latest.version}): ${street?.value ?? "N/A"}. ${
                matches
                  ? "Matches the onboarding form."
                  : `WARNING: diverges from form address (${investorCase.form.street}, ${investorCase.form.city} - ${investorCase.form.state}).`
              }`,
      },
      citations: [
        {
          documentId: ref.doc.documentId,
          fileName: ref.latest.fileName,
          category: "proof_of_address",
          version: ref.latest.version,
          excerpt: `street="${street?.value ?? "N/A"}" (status=${ref.latest.status}, confidence=${Math.round((street?.confidence ?? 0) * 100)}%)`,
        },
      ],
    };
  }

  // 2. Pending / Rejected / Expiring / Versions query
  if (/(falta|penden|vence|vencid|rejeit|versao|versoes|missing|expir|reject|version|history|historico)/.test(q)) {
    const checklist = buildVaultChecklist(docs);
    const alerts = checklist.filter((c) => c.state !== "ok");
    const multiVersion = docs.filter((d) => d.versions.length > 1);

    const citations: VaultSearchCitation[] = docs.flatMap((d) =>
      d.versions.map((v) => ({
        documentId: d.documentId,
        fileName: v.fileName,
        category: d.category,
        version: v.version,
        excerpt: `v${v.version} · status=${v.status} · expires=${v.expiresAt.slice(0, 10)}`,
      })),
    );

    return {
      query: rawQuery,
      answered: true,
      answer: {
        pt:
          alerts.length === 0
            ? `Todos os ${checklist.length} documentos obrigatórios estão válidos e verificados.${
                multiVersion.length > 0
                  ? ` Histórico preservado com múltiplas versões em: ${multiVersion.map((d) => `${d.category} (v1→v${d.currentVersion})`).join(", ")}.`
                  : ""
              }`
            : `Encontrados ${alerts.length} ponto(s) de atenção no cofre: ${alerts
                .map((a) => `${a.title.pt} [${a.state}]: ${a.note.pt}`)
                .join(" | ")}`,
        en:
          alerts.length === 0
            ? `All ${checklist.length} required documents are valid and verified.${
                multiVersion.length > 0
                  ? ` Multi-version history preserved in: ${multiVersion.map((d) => `${d.category} (v1→v${d.currentVersion})`).join(", ")}.`
                  : ""
              }`
            : `Found ${alerts.length} vault alert(s): ${alerts
                .map((a) => `${a.title.en} [${a.state}]: ${a.note.en}`)
                .join(" | ")}`,
      },
      citations: citations.slice(0, 5),
    };
  }

  // 3. Identity / CPF / Name query
  if (/(cpf|nome|identidade|cnh|rg|passaporte|nascimento|name|id|birth)/.test(q)) {
    const ref = latestOf("identity");
    if (!ref) {
      return {
        query: rawQuery,
        answered: false,
        answer: { pt: "Documento de identidade não encontrado.", en: "Identity document not found." },
        citations: [],
      };
    }
    const summary = ref.latest.extractedFields.map((f) => `${f.label.pt}: ${f.value}`).join(" · ");
    const summaryEn = ref.latest.extractedFields.map((f) => `${f.label.en}: ${f.value}`).join(" · ");
    return {
      query: rawQuery,
      answered: true,
      answer: {
        pt: `Dados extraídos da identidade (v${ref.latest.version}): ${summary}.`,
        en: `Extracted identity fields (v${ref.latest.version}): ${summaryEn}.`,
      },
      citations: [
        {
          documentId: ref.doc.documentId,
          fileName: ref.latest.fileName,
          category: "identity",
          version: ref.latest.version,
          excerpt: summary,
        },
      ],
    };
  }

  // 4. Source of funds / Tax / W-8BEN query
  if (/(origem|recurso|renda|salario|dividendo|imovel|fiscal|w-?8|source|funds|tax|income)/.test(q)) {
    const taxRef = latestOf("tax_origin");
    const contractRef = latestOf("contract");
    const citations: VaultSearchCitation[] = [];
    if (taxRef) {
      citations.push({
        documentId: taxRef.doc.documentId,
        fileName: taxRef.latest.fileName,
        category: "tax_origin",
        version: taxRef.latest.version,
        excerpt: taxRef.latest.extractedFields.map((f) => f.value).join(" · "),
      });
    }
    if (contractRef) {
      citations.push({
        documentId: contractRef.doc.documentId,
        fileName: contractRef.latest.fileName,
        category: "contract",
        version: contractRef.latest.version,
        excerpt: contractRef.latest.extractedFields.map((f) => f.value).join(" · "),
      });
    }
    return {
      query: rawQuery,
      answered: citations.length > 0,
      answer: {
        pt: `Origem declarada: ${taxRef?.latest.extractedFields[0]?.valueLocalized?.pt ?? taxRef?.latest.extractedFields[0]?.value ?? "N/A"} · Aporte estimado: US$ ${investorCase.form.estimatedInitialDepositUsd.toLocaleString("pt-BR")} · Status fiscal: ${contractRef?.latest.extractedFields[0]?.valueLocalized?.pt ?? contractRef?.latest.extractedFields[0]?.value ?? "N/A"}.`,
        en: `Declared source: ${taxRef?.latest.extractedFields[0]?.valueLocalized?.en ?? taxRef?.latest.extractedFields[0]?.value ?? "N/A"} · Estimated deposit: US$ ${investorCase.form.estimatedInitialDepositUsd.toLocaleString("en-US")} · Tax status: ${contractRef?.latest.extractedFields[0]?.valueLocalized?.en ?? contractRef?.latest.extractedFields[0]?.value ?? "N/A"}.`,
      },
      citations,
    };
  }

  // Honest abstention when query is outside the document vault
  return {
    query: rawQuery,
    answered: false,
    answer: {
      pt: "Não encontrei evidência direta nos documentos do cofre para responder a essa pergunta com segurança. Tente consultar endereço, CPF/identidade, origem dos recursos, W-8BEN ou documentos pendentes/vencidos.",
      en: "No direct evidence in the document vault to answer this safely. Try asking about address, ID/CPF, source of funds, W-8BEN, or pending/expiring documents.",
    },
    citations: [],
  };
}
