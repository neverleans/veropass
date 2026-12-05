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
import {
  CATEGORY_LABELS,
  CHECKLIST_STATE_LABELS,
  DOC_STATUS_LABELS,
  INCOME_BAND_LABELS,
  SOURCE_OF_FUNDS_LABELS,
} from "../onboarding/labels";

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
  nowIso = new Date().toISOString(),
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

function resolveSyntheticPreviewKind(
  category: DocumentCategory,
  goodQuality: boolean,
  hasAddressMismatch: boolean,
): VaultDocumentVersion["syntheticPreviewKind"] {
  if (category === "identity") return goodQuality ? "id_valid" : "id_rejected";
  if (category === "tax_origin") return goodQuality ? "tax_valid" : "tax_rejected";
  if (category === "contract") return goodQuality ? "contract_signed" : "contract_rejected";
  if (!goodQuality) return "address_cropped";
  return hasAddressMismatch ? "address_divergent" : "address_valid";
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
  const req = DOCUMENT_MATRIX.find((m) => m.category === category);
  const nowIso = new Date().toISOString();
  const validityDays = req?.syntheticValidityDays ?? 85;
  const expiresAt = new Date(
    Date.now() + Math.min(validityDays, 1095) * 24 * 60 * 60 * 1000,
  ).toISOString();
  const sha256 = crypto
    .createHash("sha256")
    .update(`${profileId}:${category}:${input.fileName}:${nowIso}`)
    .digest("hex");

  const formStreetPrefix = input.investorForm.street.split(",")[0].toLowerCase().trim();
  const formCepDigits = input.investorForm.cep.replace(/\D/g, "");
  const formCpfDigits = input.investorForm.cpf.replace(/\D/g, "");

  return documents.map((doc) => {
    if (doc.category !== category) return doc;

    const nextVersionNumber = doc.currentVersion + 1;
    const preservedVersions: VaultDocumentVersion[] = doc.versions.map((v) =>
      v.status === "ocr_verified" ? { ...v, status: "superseded" } : v,
    );

    const extractedFields =
      input.ocrFields && input.ocrFields.length > 0
        ? input.ocrFields.map((f) => {
            const cleaned = f.value.replace(/\D/g, "");
            const matchesForm =
              f.key === "cep"
                ? formCepDigits.length === 8 && cleaned === formCepDigits
                : f.key === "cpf"
                  ? formCpfDigits.length === 11 && cleaned === formCpfDigits
                  : f.key === "street"
                    ? formStreetPrefix.length >= 2 &&
                      f.value.toLowerCase().includes(formStreetPrefix)
                    : true;
            return {
              key: f.key,
              label: { pt: f.labelPt, en: f.labelEn },
              value: f.value,
              confidence: input.ocrConfidence ?? 0.92,
              matchesForm,
              confirmedByInvestor: true,
            };
          })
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
          : category === "tax_origin"
            ? input.simulateGoodQuality
              ? [
                  {
                    key: "sourceOfFunds",
                    label: { pt: "Origem dos Recursos", en: "Source of Funds" },
                    value: SOURCE_OF_FUNDS_LABELS[input.investorForm.sourceOfFunds].pt,
                    valueLocalized: SOURCE_OF_FUNDS_LABELS[input.investorForm.sourceOfFunds],
                    confidence: 0.95,
                    matchesForm: true,
                    confirmedByInvestor: true,
                  },
                ]
              : [
                  {
                    key: "sourceOfFunds",
                    label: { pt: "Origem dos Recursos", en: "Source of Funds" },
                    value: "[ILEGÍVEL — COMPROVANTE INCOMPLETO]",
                    valueLocalized: {
                      pt: "[ILEGÍVEL — COMPROVANTE INCOMPLETO]",
                      en: "[UNREADABLE — INCOMPLETE PROOF]",
                    },
                    confidence: 0.25,
                    matchesForm: false,
                    confirmedByInvestor: false,
                  },
                ]
            : category === "contract"
              ? [
                  {
                    key: "w8ben",
                    label: { pt: "Status Fiscal", en: "Tax Status" },
                    value: `Non-U.S. Beneficial Owner (${input.investorForm.taxResidencyCountry || "Brasil"})`,
                    valueLocalized: {
                      pt: `Non-U.S. Beneficial Owner (${input.investorForm.taxResidencyCountry || "Brasil"})`,
                      en: `Non-U.S. Beneficial Owner (${input.investorForm.taxResidencyCountry === "Brasil" ? "Brazil" : input.investorForm.taxResidencyCountry || "Brazil"})`,
                    },
                    confidence: input.simulateGoodQuality ? 1.0 : 0.3,
                    matchesForm: input.simulateGoodQuality,
                    confirmedByInvestor: input.simulateGoodQuality,
                  },
                ]
              : input.simulateGoodQuality
                ? [
                    {
                      key: "fullName",
                      label: { pt: "Nome Completo", en: "Full Name" },
                      value: input.investorForm.fullName || profileId,
                      confidence: 0.97,
                      matchesForm: true,
                      confirmedByInvestor: true,
                    },
                    ...(input.investorForm.cpf
                      ? [
                          {
                            key: "cpf",
                            label: { pt: "CPF", en: "Tax ID (CPF)" },
                            value: input.investorForm.cpf,
                            confidence: 0.97,
                            matchesForm: true,
                            confirmedByInvestor: true,
                          },
                        ]
                      : []),
                  ]
                : [
                    {
                      key: "fullName",
                      label: { pt: "Nome Completo", en: "Full Name" },
                      value: "[ILEGÍVEL — REFLEXO OU CORTE]",
                      valueLocalized: {
                        pt: "[ILEGÍVEL — REFLEXO OU CORTE]",
                        en: "[UNREADABLE — GLARE OR CROP]",
                      },
                      confidence: 0.24,
                      matchesForm: false,
                      confirmedByInvestor: false,
                    },
                  ];

    const hasAddressMismatch =
      category === "proof_of_address" &&
      input.simulateGoodQuality &&
      extractedFields.some((f) => f.key === "street" && !f.matchesForm);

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
        : (req?.defaultRejectionReason ?? {
            pt: "Não foi possível validar o documento enviado. Envie uma foto nítida e completa.",
            en: "Could not validate the uploaded document. Please re-upload a clear, complete file.",
          }),
      resubmissionHint: input.simulateGoodQuality
        ? undefined
        : (req?.resubmissionInstruction ?? {
            pt: "Mostre os 4 cantos do documento com boa iluminação.",
            en: "Show all 4 corners of the document in good lighting.",
          }),
      extractedFields,
      syntheticPreviewKind: resolveSyntheticPreviewKind(
        category,
        input.simulateGoodQuality,
        hasAddressMismatch,
      ),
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
    if (!doc || doc.versions.length === 0) return null;
    return { doc, latest: doc.versions[doc.versions.length - 1] };
  };

  // 0. Guard explicit out-of-scope questions (weather, stock quotes, FX rates, investment advice, tourism)
  // even when they mention Brazilian cities/states like São Paulo or Rio de Janeiro.
  if (
    /(chover|chuva|previsao do tempo|weather|forecast|temperatur[ae]|\brain(ing|y)?\b|\bsunny\b|humidity|\bclima\b|preco da acao|acoes da|stock price|buy stocks?|should i (buy|invest)|qual acao|vale a pena investir|bitcoin|cotacao|exchange rate|dollar rate|dolar hoje|recomendacao de investimento|investment advice|best (restaurants?|hotels?|stocks?|etfs?)|melhores (restaurantes|hoteis|acoes)|populac[aã]o|population|\bfutebol\b|\bsoccer\b)/.test(
      q,
    )
  ) {
    return {
      query: rawQuery,
      answered: false,
      answer: {
        pt: "Não encontrei evidência direta nos documentos do cofre para responder a essa pergunta com segurança. Tente consultar endereço, CPF/identidade, e-mail, origem dos recursos/aporte, PEP/alertas, status do caso ou documentos pendentes.",
        en: "No direct evidence in the document vault to answer this safely. Try asking about address, ID/CPF, email, source of funds/deposit, PEP/alerts, case status, or pending documents.",
      },
      citations: [],
    };
  }

  // 1. Address / residency / Brazilian city-state query
  if (
    /(endereco|address|\bcep\b|\bmor(a|ar|adia|ando)\b|\blives?\b|\bliving\b|residencia|\brua\b|cidade|minas gerais|rio de janeiro|sao paulo|\b(mg|rj|sp)\b|belo horizonte)/.test(
      q,
    )
  ) {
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
    const explanationSuffixPt =
      !matches && investorCase.divergenceExplanation
        ? ` Justificativa registrada: ${investorCase.divergenceExplanation.note}`
        : "";
    const explanationSuffixEn =
      !matches && investorCase.divergenceExplanation
        ? ` Investor note on file: ${investorCase.divergenceExplanation.note}`
        : "";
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
                  : `ATENÇÃO: diverge do endereço declarado na ficha (${investorCase.form.street}, ${investorCase.form.city} - ${investorCase.form.state}).${explanationSuffixPt}`
              }`,
        en:
          ref.latest.status === "rejected"
            ? `The current bill (v${ref.latest.version}) was rejected as cropped/unreadable. Form declares: ${investorCase.form.street}, ${investorCase.form.city} - ${investorCase.form.state} (CEP ${investorCase.form.cep}).`
            : `Address extracted from proof of address (v${ref.latest.version}): ${street?.value ?? "N/A"}. ${
                matches
                  ? "Matches the onboarding form."
                  : `WARNING: diverges from form address (${investorCase.form.street}, ${investorCase.form.city} - ${investorCase.form.state}).${explanationSuffixEn}`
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
                  ? ` Histórico preservado com múltiplas versões em: ${multiVersion.map((d) => `${CATEGORY_LABELS[d.category].pt} (v1→v${d.currentVersion})`).join(", ")}.`
                  : ""
              }`
            : `Encontrados ${alerts.length} ponto(s) de atenção no cofre: ${alerts
                .map((a) => `${a.title.pt} [${CHECKLIST_STATE_LABELS[a.state].pt}]: ${a.note.pt}`)
                .join(" | ")}`,
        en:
          alerts.length === 0
            ? `All ${checklist.length} required documents are valid and verified.${
                multiVersion.length > 0
                  ? ` Multi-version history preserved in: ${multiVersion.map((d) => `${CATEGORY_LABELS[d.category].en} (v1→v${d.currentVersion})`).join(", ")}.`
                  : ""
              }`
            : `Found ${alerts.length} vault alert(s): ${alerts
                .map((a) => `${a.title.en} [${CHECKLIST_STATE_LABELS[a.state].en}]: ${a.note.en}`)
                .join(" | ")}`,
      },
      citations: citations.slice(0, 5),
    };
  }

  // 3. Identity / CPF / Name query
  if (/(\bcpf\b|\bnome\b|identidade|\bcnh\b|\brg\b|passaporte|nascimento|\bname\b|\bbirth\b|\bid\b)/.test(q)) {
    const ref = latestOf("identity");
    if (!ref) {
      return {
        query: rawQuery,
        answered: false,
        answer: { pt: "Documento de identidade não encontrado no cofre.", en: "Identity document not found in the vault." },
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

  // 4. Source of funds / Tax / W-8BEN / Deposit query
  if (/(origem|recurso|renda|salario|dividendo|imovel|fiscal|w-?8|source|funds|tax|income|aporte|deposito|deposit|amount|usd|dolar)/.test(q)) {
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
    const usdPt = `US$ ${investorCase.form.estimatedInitialDepositUsd.toLocaleString("pt-BR")}`;
    const usdEn = `US$ ${investorCase.form.estimatedInitialDepositUsd.toLocaleString("en-US")}`;
    return {
      query: rawQuery,
      answered: true,
      answer: {
        pt: `Origem declarada: ${taxRef?.latest.extractedFields[0]?.valueLocalized?.pt ?? taxRef?.latest.extractedFields[0]?.value ?? SOURCE_OF_FUNDS_LABELS[investorCase.form.sourceOfFunds].pt} · Faixa de renda: ${INCOME_BAND_LABELS[investorCase.form.monthlyIncomeBand].pt} · Aporte inicial estimado: ${usdPt} · Status fiscal: ${contractRef?.latest.extractedFields[0]?.valueLocalized?.pt ?? contractRef?.latest.extractedFields[0]?.value ?? "Pendente"}.`,
        en: `Declared source: ${taxRef?.latest.extractedFields[0]?.valueLocalized?.en ?? taxRef?.latest.extractedFields[0]?.value ?? SOURCE_OF_FUNDS_LABELS[investorCase.form.sourceOfFunds].en} · Income band: ${INCOME_BAND_LABELS[investorCase.form.monthlyIncomeBand].en} · Estimated initial deposit: ${usdEn} · Tax status: ${contractRef?.latest.extractedFields[0]?.valueLocalized?.en ?? contractRef?.latest.extractedFields[0]?.value ?? "Pending"}.`,
      },
      citations,
    };
  }

  // 5. Email / Contact query
  if (/(email|e-mail|contato|contact|correio)/.test(q)) {
    const idRef = latestOf("identity");
    const citations: VaultSearchCitation[] = idRef
      ? [
          {
            documentId: idRef.doc.documentId,
            fileName: idRef.latest.fileName,
            category: "identity",
            version: idRef.latest.version,
            excerpt: `email="${investorCase.form.email || "N/A"}" (declarado na ficha)`,
          },
        ]
      : [];
    return {
      query: rawQuery,
      answered: Boolean(investorCase.form.email),
      answer: {
        pt: investorCase.form.email
          ? `E-mail informado na ficha cadastral: ${investorCase.form.email}. Nota PAUSE: validação de formato foi executada, mas titularidade real do e-mail não é verificada nesta demo.`
          : "Nenhum e-mail foi informado na ficha cadastral ainda.",
        en: investorCase.form.email
          ? `Email declared on the onboarding form: ${investorCase.form.email}. PAUSE note: format validation passed, but real inbox ownership is not verified in this demo.`
          : "No email has been entered on the onboarding form yet.",
      },
      citations,
    };
  }

  // 6. PEP / Alerts / Risk / Divergence query
  if (
    /(\bpep\b|politic|sanc|alerta|\briscos?\b|\brisks?\b|divergen|mismatch|inconsisten|conflit|homonim|\bmedia\b|\bmidia\b)/.test(
      q,
    )
  ) {
    const addrRef = latestOf("proof_of_address");
    const taxRef = latestOf("tax_origin");
    const isAddrRejected = addrRef?.latest.status === "rejected";
    const hasMismatch =
      !isAddrRejected &&
      (addrRef?.latest.extractedFields.some((f) => !f.matchesForm) ?? false);
    const highDeposit = investorCase.form.estimatedInitialDepositUsd >= 50000;
    const openReqs = (investorCase.resubmissionRequests ?? []).filter((r) => !r.resolved).length;
    const citations: VaultSearchCitation[] = [];
    if (addrRef) {
      citations.push({
        documentId: addrRef.doc.documentId,
        fileName: addrRef.latest.fileName,
        category: "proof_of_address",
        version: addrRef.latest.version,
        excerpt: isAddrRejected
          ? "comprovante rejeitado/ilegível (reenvio necessário)"
          : hasMismatch
            ? "divergência de endereço detectada"
            : `status=${addrRef.latest.status}`,
      });
    }
    if (taxRef) {
      citations.push({
        documentId: taxRef.doc.documentId,
        fileName: taxRef.latest.fileName,
        category: "tax_origin",
        version: taxRef.latest.version,
        excerpt: `deposit=US$${investorCase.form.estimatedInitialDepositUsd} · pepSelfDeclared=${investorCase.form.pepSelfDeclared}`,
      });
    }
    const docStatusPt = isAddrRejected
      ? "Comprovante de residência: rejeitado/ilegível (reenvio obrigatório)"
      : `Divergência de endereço no cofre: ${hasMismatch ? "Sim (exige revisão humana)" : "Não"}`;
    const docStatusEn = isAddrRejected
      ? "Proof of address: rejected/unreadable (re-upload required)"
      : `Vault address mismatch: ${hasMismatch ? "Yes (requires human review)" : "No"}`;
    return {
      query: rawQuery,
      answered: true,
      answer: {
        pt: `PEP autodeclarado: ${investorCase.form.pepSelfDeclared ? "Sim" : "Não"} · ${docStatusPt} · Aporte elevado (>= US$ 50 mil): ${highDeposit ? "Sim" : "Não"}${openReqs > 0 ? ` · Pedidos de reenvio abertos: ${openReqs}` : ""}.${investorCase.divergenceExplanation ? ` Justificativa do investidor registrada (${investorCase.divergenceExplanation.kind === "two_residences" ? "duas residências" : "mudança recente"}).` : ""}`,
        en: `Self-declared PEP: ${investorCase.form.pepSelfDeclared ? "Yes" : "No"} · ${docStatusEn} · High deposit (>= US$ 50k): ${highDeposit ? "Yes" : "No"}${openReqs > 0 ? ` · Open resubmission requests: ${openReqs}` : ""}.${investorCase.divergenceExplanation ? ` Investor explanation on file (${investorCase.divergenceExplanation.kind === "two_residences" ? "two residences" : "moved recently"}).` : ""}`,
      },
      citations,
    };
  }

  // 7. Case status / Human decision / Overview & general documents summary
  if (
    /(status|situacao|estado|etapa|andamento|aprovad|recusad|decisao|decision|stage|approved|resum(o|ir|a|ido)|geral|todos|documentos|overview|summar(y|ize|ise)|checklist)/.test(
      q,
    )
  ) {
    const statusMap: Record<InvestorCase["status"], Record<Locale, string>> = {
      draft: { pt: "Rascunho", en: "Draft" },
      submitted: { pt: "Enviado", en: "Submitted" },
      under_review: { pt: "Em análise humana", en: "Under human review" },
      action_required: { pt: "Pendência recuperável", en: "Action required" },
      approved: { pt: "Aprovado (Passaporte SD-JWT elegível)", en: "Approved (SD-JWT Passport eligible)" },
      rejected: { pt: "Recusado", en: "Rejected" },
    };
    const openReqs = (investorCase.resubmissionRequests ?? []).filter((r) => !r.resolved).length;
    const summaryPt = docs
      .map((d) => {
        const lv = d.versions[d.versions.length - 1];
        return lv
          ? `${CATEGORY_LABELS[d.category].pt}: v${lv.version} (${DOC_STATUS_LABELS[lv.status].pt})`
          : `${CATEGORY_LABELS[d.category].pt}: pendente`;
      })
      .join(" · ");
    const summaryEn = docs
      .map((d) => {
        const lv = d.versions[d.versions.length - 1];
        return lv
          ? `${CATEGORY_LABELS[d.category].en}: v${lv.version} (${DOC_STATUS_LABELS[lv.status].en})`
          : `${CATEGORY_LABELS[d.category].en}: missing`;
      })
      .join(" · ");
    const citations: VaultSearchCitation[] = docs
      .map((d) => {
        const lv = d.versions[d.versions.length - 1];
        if (!lv) return null;
        return {
          documentId: d.documentId,
          fileName: lv.fileName,
          category: d.category,
          version: lv.version,
          excerpt: `v${lv.version} · ${lv.status}`,
        };
      })
      .filter((c): c is VaultSearchCitation => c !== null);

    return {
      query: rawQuery,
      answered: true,
      answer: {
        pt: `Status do caso ${investorCase.code}: ${statusMap[investorCase.status].pt} (etapa ${investorCase.currentStep}/6${openReqs > 0 ? `, ${openReqs} pedido(s) de reenvio aberto(s)` : ""}). Documentos: ${summaryPt}.`,
        en: `Case ${investorCase.code} status: ${statusMap[investorCase.status].en} (step ${investorCase.currentStep}/6${openReqs > 0 ? `, ${openReqs} open resubmission request(s)` : ""}). Documents: ${summaryEn}.`,
      },
      citations,
    };
  }

  // Honest abstention when query is outside the document vault
  return {
    query: rawQuery,
    answered: false,
    answer: {
      pt: "Não encontrei evidência direta nos documentos do cofre para responder a essa pergunta com segurança. Tente consultar endereço, CPF/identidade, e-mail, origem dos recursos/aporte, PEP/alertas, status do caso ou documentos pendentes.",
      en: "No direct evidence in the document vault to answer this safely. Try asking about address, ID/CPF, email, source of funds/deposit, PEP/alerts, case status, or pending documents.",
    },
    citations: [],
  };
}
