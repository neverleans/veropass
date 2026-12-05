import crypto from "node:crypto";
import type {
  DocumentRequirement,
  InvestorCase,
  LegalGlossaryTerm,
  VerificationSeparation,
  VaultDocument,
} from "./types";
import { validateInvestorForm } from "./validators";

export const DOCUMENT_MATRIX: DocumentRequirement[] = [
  {
    category: "identity",
    title: {
      pt: "Documento de Identidade com Foto (RG / CNH / Passaporte)",
      en: "Government Photo ID (RG / Driver's License / Passport)",
    },
    purposeOneLine: {
      pt: "Confirma quem você é e protege sua conta contra abertura fraudulenta por terceiros.",
      en: "Confirms your identity and protects your account against impersonation.",
    },
    required: true,
    syntheticValidityDays: 3650,
    defaultRejectionReason: {
      pt: "Foto com reflexo ou bordas cortadas impedindo a leitura do CPF e data de nascimento.",
      en: "Glare or cropped edges prevented reading the tax ID and birth date.",
    },
    resubmissionInstruction: {
      pt: "Fotografe frente e verso em local iluminado, sem flash, mostrando os 4 cantos do documento.",
      en: "Capture front and back in good lighting, without flash, showing all 4 corners.",
    },
  },
  {
    category: "proof_of_address",
    title: {
      pt: "Comprovante de Residência (últimos 90 dias)",
      en: "Proof of Residential Address (last 90 days)",
    },
    purposeOneLine: {
      pt: "Define sua jurisdição fiscal e cumpre exigência regulatória internacional de KYC.",
      en: "Establishes your tax jurisdiction and fulfills cross-border KYC regulations.",
    },
    required: true,
    syntheticValidityDays: 90,
    defaultRejectionReason: {
      pt: "Não conseguimos ler o endereço. A imagem enviada estava cortada na parte inferior.",
      en: "We could not read the address. The uploaded image was cropped at the bottom.",
    },
    resubmissionInstruction: {
      pt: "Envie novamente o comprovante completo (conta de luz, água, internet ou extrato bancário dos últimos 90 dias).",
      en: "Re-upload the complete bill (utility or bank statement from the last 90 days) showing full address.",
    },
  },
  {
    category: "tax_origin",
    title: {
      pt: "Declaração de Residência Fiscal & Origem dos Recursos",
      en: "Tax Residency & Source of Funds Declaration",
    },
    purposeOneLine: {
      pt: "Evita bitributação no exterior (W-8BEN) e comprova a licitude da origem do capital.",
      en: "Prevents double taxation abroad (W-8BEN) and substantiates lawful source of funds.",
    },
    required: true,
    syntheticValidityDays: 365,
    defaultRejectionReason: {
      pt: "Faixa de renda declarada incompatível sem documento complementar de origem.",
      en: "Declared income band inconsistent without supporting source-of-funds evidence.",
    },
    resubmissionInstruction: {
      pt: "Anexe holerite, informe de rendimentos ou contrato social fictício confirmando a origem.",
      en: "Attach a synthetic pay stub, tax summary, or corporate deed confirming the source.",
    },
  },
  {
    category: "contract",
    title: {
      pt: "Termo de Abertura Internacional & W-8BEN",
      en: "Cross-Border Account Agreement & W-8BEN",
    },
    purposeOneLine: {
      pt: "Formaliza suas regras de custódia internacional com glossário simples em português.",
      en: "Formalizes international custody terms with a plain-language side-by-side glossary.",
    },
    required: true,
    syntheticValidityDays: 1095,
    defaultRejectionReason: {
      pt: "Aceite explícito dos termos internacionais ainda não registrado.",
      en: "Explicit acceptance of international terms has not been recorded yet.",
    },
    resubmissionInstruction: {
      pt: "Leia os termos em inglês com a explicação simples em português e confirme o aceite.",
      en: "Review the English clauses alongside the plain-language glossary and confirm acceptance.",
    },
  },
];

export const INTERNATIONAL_LEGAL_GLOSSARY: LegalGlossaryTerm[] = [
  {
    id: "w8ben",
    englishTerm: "Form W-8BEN (Certificate of Foreign Status)",
    englishClause:
      "I certify that I am the beneficial owner of all income to which this form relates and am not a U.S. person for tax purposes.",
    plainExplanation: {
      pt: "Declaração padrão dos EUA que informa que você mora fora dos EUA (ex.: Brasil) para evitar retenção excessiva de imposto.",
      en: "Standard U.S. tax certificate declaring non-U.S. residency so you avoid excessive backup withholding.",
    },
    whyItMatters: {
      pt: "Sem ela, corretoras internacionais podem reter até 30% sobre resgates ou proventos.",
      en: "Without it, foreign custodians may apply up to 30% backup withholding on proceeds.",
    },
  },
  {
    id: "beneficial_owner",
    englishTerm: "Beneficial Owner (UBO)",
    englishClause:
      "The Applicant acts solely as the ultimate beneficial owner of the invested funds and not as a nominee for undisclosed third parties.",
    plainExplanation: {
      pt: "Significa que o dinheiro investido pertence de fato a você — não está investindo escondido em nome de outra pessoa.",
      en: "Means the invested capital truly belongs to you, not held secretly on behalf of someone else.",
    },
    whyItMatters: {
      pt: "Regra mundial contra lavagem de dinheiro exigida por qualquer instituição séria.",
      en: "Global AML rule required by every regulated financial institution.",
    },
  },
  {
    id: "source_of_funds",
    englishTerm: "Source of Funds (SoF)",
    englishClause:
      "Custodian reserves the right to request supporting evidence verifying the lawful origin of incoming cross-border remittances.",
    plainExplanation: {
      pt: "Indica de onde veio o dinheiro que você vai investir (salário, dividendos da empresa, venda de imóvel ou outros investimentos).",
      en: "States where the money you are investing originated (salary, business dividends, asset sale, or investments).",
    },
    whyItMatters: {
      pt: "Garante agilidade na liberação de remessas internacionais sem bloqueios inesperados.",
      en: "Ensures smooth cross-border settlement without unexpected compliance holds.",
    },
  },
  {
    id: "fatca_crs",
    englishTerm: "FATCA / CRS Tax Reporting",
    englishClause:
      "Account information may be shared with competent tax authorities in accordance with OECD Common Reporting Standard obligations.",
    plainExplanation: {
      pt: "Acordo internacional de transparência fiscal entre países (incluindo Brasil e EUA) sobre contas mantidas no exterior.",
      en: "International tax transparency framework between countries covering offshore financial accounts.",
    },
    whyItMatters: {
      pt: "Você sabe exatamente o que é reportado legalmente — sem letras miúdas nem surpresas.",
      en: "Gives you full clarity on statutory reporting with zero hidden fine print.",
    },
  },
];

function quickSha256(seed: string): string {
  return crypto.createHash("sha256").update(seed).digest("hex");
}

export function computeVerificationSeparation(
  form: InvestorCase["form"],
  documents: VaultDocument[],
): VerificationSeparation {
  const formIssues = validateInvestorForm(form);
  const fieldValidationPassed = formIssues.length === 0;
  const idDoc = documents.find((d) => d.category === "identity");
  const addrDoc = documents.find((d) => d.category === "proof_of_address");
  const idLatest = idDoc?.versions[idDoc.versions.length - 1];
  const addrLatest = addrDoc?.versions[addrDoc.versions.length - 1];

  const addressMissing = !addrLatest;
  const idMissing = !idLatest;
  const addressRejected = addrLatest?.status === "rejected";
  const idRejected = idLatest?.status === "rejected";
  const addressMismatch =
    !addressRejected &&
    !addressMissing &&
    (addrLatest?.extractedFields.some((f) => f.key === "street" && !f.matchesForm) ?? false);
  const highDeposit = form.estimatedInitialDepositUsd >= 50000;

  return {
    automaticChecks: [
      {
        id: "auto-cpf",
        layer: "field_validation",
        label: {
          pt: "Validação matemática de CPF, CEP e maioridade",
          en: "Mathematical CPF, CEP, and legal-age validation",
        },
        passed: fieldValidationPassed,
        detail: {
          pt: fieldValidationPassed
            ? "Formato e dígitos verificadores conferidos automaticamente (não substitui prova de identidade)."
            : `Pendência em ${formIssues.length} campo(s): ${formIssues
                .slice(0, 2)
                .map((i) => i.message.pt)
                .join(" ")}`,
          en: fieldValidationPassed
            ? "Format and check digits verified automatically (does not replace identity proof)."
            : `${formIssues.length} field validation issue(s): ${formIssues
                .slice(0, 2)
                .map((i) => i.message.en)
                .join(" ")}`,
        },
      },
      {
        id: "auto-ocr-id",
        layer: "document_quality",
        label: {
          pt: "Qualidade e OCR do Documento de Identidade",
          en: "Photo ID Quality & OCR Extraction",
        },
        passed: idLatest?.status === "ocr_verified",
        detail: {
          pt: idRejected
            ? idLatest.rejectionReason?.pt ?? "Documento de identidade rejeitado — reenvio necessário."
            : idLatest
              ? `Score de nitidez ${Math.round(idLatest.qualityScore * 100)}% — campos extraídos e confirmados.`
              : "Documento pendente de envio.",
          en: idRejected
            ? idLatest.rejectionReason?.en ?? "Photo ID rejected — re-upload required."
            : idLatest
              ? `Clarity score ${Math.round(idLatest.qualityScore * 100)}% — fields extracted and confirmed.`
              : "Document pending upload.",
        },
      },
      {
        id: "auto-ocr-address",
        layer: "document_quality",
        label: {
          pt: "Nitidez e integridade do Comprovante de Residência",
          en: "Proof-of-Address Legibility & Completeness",
        },
        passed: addrLatest?.status === "ocr_verified",
        detail: {
          pt: addressRejected
            ? "Imagem cortada — leitura do endereço bloqueada; aguardando reenvio completo."
            : addrLatest
              ? `Versão v${addrLatest.version} íntegra (${Math.round(addrLatest.qualityScore * 100)}% nitidez).`
              : "Aguardando comprovante.",
          en: addressRejected
            ? "Cropped image — address unreadable; awaiting complete resubmission."
            : addrLatest
              ? `Version v${addrLatest.version} legible (${Math.round(addrLatest.qualityScore * 100)}% clarity).`
              : "Awaiting proof of address.",
        },
      },
      {
        id: "auto-cross",
        layer: "cross_check",
        label: {
          pt: "Cruzamento automático: ficha vs. documentos extraídos",
          en: "Automated cross-check: form vs. extracted documents",
        },
        passed:
          fieldValidationPassed &&
          !idMissing &&
          !idRejected &&
          !addressMissing &&
          !addressMismatch &&
          !addressRejected,
        detail: {
          pt: !fieldValidationPassed
            ? "Preencha os campos obrigatórios da ficha para concluir o cruzamento."
            : idMissing || addressMissing
              ? "Cruzamento pendente até envio dos documentos obrigatórios."
              : addressMismatch
                ? "Divergência detectada entre o endereço digitado na ficha e o comprovante enviado."
                : addressRejected || idRejected
                  ? "Cruzamento pendente até recebimento de documento legível."
                  : "Nome, CPF e endereço coincidem entre ficha e documentos.",
          en: !fieldValidationPassed
            ? "Complete required form fields before automated cross-check."
            : idMissing || addressMissing
              ? "Cross-check paused until required documents are uploaded."
              : addressMismatch
                ? "Mismatch detected between form address and uploaded utility bill."
                : addressRejected || idRejected
                  ? "Cross-check paused until a legible document is uploaded."
                  : "Name, tax ID, and address match across form and documents.",
        },
      },
    ],
    humanReviewItems: [
      {
        id: "human-compliance",
        label: {
          pt: "Decisão final de compliance (Human-in-the-Loop)",
          en: "Final Compliance Sign-Off (Human-in-the-Loop)",
        },
        required: true,
        reason: {
          pt: "Pelo framework PAUSE, a IA apoia com evidências, mas a responsabilidade final é sempre de um analista humano.",
          en: "Under the PAUSE framework, AI provides structured evidence, while a human analyst always owns the final decision.",
        },
      },
      {
        id: "human-exception",
        label: {
          pt: "Revisão de divergências, PEP ou aportes elevados",
          en: "Review of Mismatches, PEP Alerts, or High Deposits",
        },
        required: addressMismatch || form.pepSelfDeclared || highDeposit,
        reason: {
          pt:
            addressMismatch || form.pepSelfDeclared || highDeposit
              ? "Gatilho acionado: divergência cadastral, alerta PEP/mídia ou valor de aporte exige análise reforçada."
              : "Sem gatilhos críticos de exceção — fluxo elegível para aprovação humana expressa.",
          en:
            addressMismatch || form.pepSelfDeclared || highDeposit
              ? "Trigger raised: address mismatch, PEP/media match, or high deposit requires enhanced due diligence."
              : "No critical exception triggers — eligible for express human sign-off.",
        },
      },
    ],
  };
}

export function createBlankInvestorCase(): InvestorCase {
  const nowIso = new Date().toISOString();
  const blankForm: InvestorCase["form"] = {
    fullName: "",
    cpf: "",
    birthDate: "",
    email: "",
    cep: "",
    street: "",
    city: "",
    state: "",
    taxResidencyCountry: "Brasil",
    sourceOfFunds: "salary",
    monthlyIncomeBand: "10k_to_30k",
    estimatedInitialDepositUsd: 1000,
    pepSelfDeclared: false,
    acceptedTerms: false,
    understoodEnglishTerms: false,
  };

  const emptyDocs: VaultDocument[] = [
    { documentId: "doc-t4-id", profileId: "TESTE-004", category: "identity", currentVersion: 0, versions: [] },
    { documentId: "doc-t4-addr", profileId: "TESTE-004", category: "proof_of_address", currentVersion: 0, versions: [] },
    { documentId: "doc-t4-tax", profileId: "TESTE-004", category: "tax_origin", currentVersion: 0, versions: [] },
    { documentId: "doc-t4-contract", profileId: "TESTE-004", category: "contract", currentVersion: 0, versions: [] },
  ];

  return {
    profileId: "TESTE-004",
    code: "TESTE-004",
    syntheticTag: "FICTÍCIO",
    scenarioBadge: {
      pt: "Novo Cadastro do Zero",
      en: "New Onboarding from Scratch",
    },
    scenarioDescription: {
      pt: "Cadastro limpo criado sob demanda para testar validação real de CPF, CEP ao vivo (ViaCEP), OCR local e fluxo completo.",
      en: "Clean blank case created on demand to test live CPF check-digit validation, real ViaCEP lookup, local OCR, and full review flow.",
    },
    status: "draft",
    currentStep: 1,
    form: blankForm,
    documents: emptyDocs,
    metrics: {
      activeUserSeconds: 0,
      simulatedReviewWaitSeconds: 60,
      startedAt: nowIso,
      lastSavedAt: nowIso,
    },
    verificationSeparation: computeVerificationSeparation(blankForm, emptyDocs),
  };
}

export function createSyntheticCases(): Record<string, InvestorCase> {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const baseMs = Date.now();
  const now = new Date(baseMs - 2 * 60 * 60 * 1000).toISOString();
  const in60Days = new Date(baseMs + 60 * DAY_MS).toISOString();
  const in12Days = new Date(baseMs + 12 * DAY_MS).toISOString();
  const in3Years = new Date(baseMs + 365 * 3 * DAY_MS).toISOString();

  // 1. TESTE-001 — Clean Happy Path (< 2 min)
  const form1: InvestorCase["form"] = {
    fullName: "Mariana Costa Silva",
    cpf: "529.982.247-25",
    birthDate: "1994-06-15",
    email: "mariana.costa@ficticio.veropass.demo",
    cep: "01310-100",
    street: "Av. Paulista, 1578 - Bela Vista",
    city: "São Paulo",
    state: "SP",
    taxResidencyCountry: "Brasil",
    sourceOfFunds: "salary",
    monthlyIncomeBand: "10k_to_30k",
    estimatedInitialDepositUsd: 5000,
    pepSelfDeclared: false,
    acceptedTerms: true,
    understoodEnglishTerms: true,
  };

  const docs1: VaultDocument[] = [
    {
      documentId: "doc-t1-id",
      profileId: "TESTE-001",
      category: "identity",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t1-id-v1",
          version: 1,
          fileName: "FICTICIO_CNH_Mariana_Costa.pdf",
          mimeType: "application/pdf",
          sizeBytes: 428_120,
          uploadedAt: now,
          expiresAt: in3Years,
          status: "ocr_verified",
          qualityScore: 0.97,
          syntheticPreviewKind: "id_valid",
          sha256: quickSha256("TESTE-001:id:v1"),
          extractedFields: [
            {
              key: "fullName",
              label: { pt: "Nome Completo", en: "Full Name" },
              value: "Mariana Costa Silva",
              confidence: 0.99,
              matchesForm: true,
              confirmedByInvestor: true,
            },
            {
              key: "cpf",
              label: { pt: "CPF", en: "Tax ID (CPF)" },
              value: "529.982.247-25",
              confidence: 0.98,
              matchesForm: true,
              confirmedByInvestor: true,
            },
            {
              key: "birthDate",
              label: { pt: "Data de Nascimento", en: "Birth Date" },
              value: "1994-06-15",
              confidence: 0.97,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
    {
      documentId: "doc-t1-addr",
      profileId: "TESTE-001",
      category: "proof_of_address",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t1-addr-v1",
          version: 1,
          fileName: "FICTICIO_ContaEnergia_Nov2026_Mariana.pdf",
          mimeType: "application/pdf",
          sizeBytes: 312_400,
          uploadedAt: now,
          expiresAt: in60Days,
          status: "ocr_verified",
          qualityScore: 0.95,
          syntheticPreviewKind: "address_valid",
          sha256: quickSha256("TESTE-001:addr:v1"),
          extractedFields: [
            {
              key: "street",
              label: { pt: "Endereço Extraído", en: "Extracted Address" },
              value: "Av. Paulista, 1578 - Bela Vista, São Paulo - SP",
              confidence: 0.96,
              matchesForm: true,
              confirmedByInvestor: true,
            },
            {
              key: "cep",
              label: { pt: "CEP", en: "Postal Code" },
              value: "01310-100",
              confidence: 0.98,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
    {
      documentId: "doc-t1-tax",
      profileId: "TESTE-001",
      category: "tax_origin",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t1-tax-v1",
          version: 1,
          fileName: "FICTICIO_Holerite_Mariana_Nov2026.pdf",
          mimeType: "application/pdf",
          sizeBytes: 198_500,
          uploadedAt: now,
          expiresAt: in3Years,
          status: "ocr_verified",
          qualityScore: 0.94,
          syntheticPreviewKind: "tax_valid",
          sha256: quickSha256("TESTE-001:tax:v1"),
          extractedFields: [
            {
              key: "sourceOfFunds",
              label: { pt: "Origem dos Recursos", en: "Source of Funds" },
              value: "Salário CLT — Engenharia de Software",
              valueLocalized: {
                pt: "Salário CLT — Engenharia de Software",
                en: "Salaried Employment — Software Engineering",
              },
              confidence: 0.95,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
    {
      documentId: "doc-t1-contract",
      profileId: "TESTE-001",
      category: "contract",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t1-contract-v1",
          version: 1,
          fileName: "FICTICIO_W8BEN_Termo_Mariana.pdf",
          mimeType: "application/pdf",
          sizeBytes: 145_000,
          uploadedAt: now,
          expiresAt: in3Years,
          status: "ocr_verified",
          qualityScore: 1.0,
          syntheticPreviewKind: "contract_signed",
          sha256: quickSha256("TESTE-001:contract:v1"),
          extractedFields: [
            {
              key: "w8ben",
              label: { pt: "Status Fiscal", en: "Tax Status" },
              value: "Non-U.S. Beneficial Owner (Brasil)",
              valueLocalized: {
                pt: "Non-U.S. Beneficial Owner (Brasil)",
                en: "Non-U.S. Beneficial Owner (Brazil)",
              },
              confidence: 1.0,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
  ];

  // 2. TESTE-002 — Cropped Proof of Address (Recovery Flow v1 -> v2, per 04-guia.md L29)
  const form2: InvestorCase["form"] = {
    fullName: "Carlos Eduardo Mendes",
    cpf: "111.444.777-35",
    birthDate: "1989-03-22",
    email: "carlos.mendes@ficticio.veropass.demo",
    cep: "13566-590",
    street: "Av. Trabalhador São-Carlense, 400",
    city: "São Carlos",
    state: "SP",
    taxResidencyCountry: "Brasil",
    sourceOfFunds: "business_dividends",
    monthlyIncomeBand: "30k_to_80k",
    estimatedInitialDepositUsd: 12000,
    pepSelfDeclared: false,
    acceptedTerms: true,
    understoodEnglishTerms: true,
  };

  const docs2: VaultDocument[] = [
    {
      documentId: "doc-t2-id",
      profileId: "TESTE-002",
      category: "identity",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t2-id-v1",
          version: 1,
          fileName: "FICTICIO_RG_Carlos_Mendes.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 510_200,
          uploadedAt: now,
          expiresAt: in3Years,
          status: "ocr_verified",
          qualityScore: 0.96,
          syntheticPreviewKind: "id_valid",
          sha256: quickSha256("TESTE-002:id:v1"),
          extractedFields: [
            {
              key: "fullName",
              label: { pt: "Nome Completo", en: "Full Name" },
              value: "Carlos Eduardo Mendes",
              confidence: 0.98,
              matchesForm: true,
              confirmedByInvestor: true,
            },
            {
              key: "cpf",
              label: { pt: "CPF", en: "Tax ID (CPF)" },
              value: "111.444.777-35",
              confidence: 0.97,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
    {
      documentId: "doc-t2-addr",
      profileId: "TESTE-002",
      category: "proof_of_address",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t2-addr-v1",
          version: 1,
          fileName: "FICTICIO_ContaAgua_CORTADA_Carlos.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 240_900,
          uploadedAt: now,
          expiresAt: in12Days,
          status: "rejected",
          qualityScore: 0.34,
          rejectionReason: {
            pt: "Não conseguimos ler o endereço. A imagem enviada está cortada na parte inferior.",
            en: "We could not read the address. The uploaded image is cropped at the bottom.",
          },
          resubmissionHint: {
            pt: "Envie novamente o comprovante completo. Seus demais dados já preenchidos permanecem salvos.",
            en: "Re-upload the complete bill. All your previously entered fields remain safely saved.",
          },
          syntheticPreviewKind: "address_cropped",
          sha256: quickSha256("TESTE-002:addr:v1"),
          extractedFields: [
            {
              key: "street",
              label: { pt: "Endereço Extraído", en: "Extracted Address" },
              value: "[ILEGÍVEL — IMAGEM CORTADA]",
              valueLocalized: {
                pt: "[ILEGÍVEL — IMAGEM CORTADA]",
                en: "[UNREADABLE — CROPPED IMAGE]",
              },
              confidence: 0.21,
              matchesForm: false,
              confirmedByInvestor: false,
            },
          ],
        },
      ],
    },
    {
      documentId: "doc-t2-tax",
      profileId: "TESTE-002",
      category: "tax_origin",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t2-tax-v1",
          version: 1,
          fileName: "FICTICIO_DistribuicaoLucros_Carlos.pdf",
          mimeType: "application/pdf",
          sizeBytes: 215_300,
          uploadedAt: now,
          expiresAt: in3Years,
          status: "ocr_verified",
          qualityScore: 0.93,
          syntheticPreviewKind: "tax_valid",
          sha256: quickSha256("TESTE-002:tax:v1"),
          extractedFields: [
            {
              key: "sourceOfFunds",
              label: { pt: "Origem dos Recursos", en: "Source of Funds" },
              value: "Dividendos empresariais — Tech Consultoria Ltda (FICTÍCIO)",
              valueLocalized: {
                pt: "Dividendos empresariais — Tech Consultoria Ltda (FICTÍCIO)",
                en: "Business dividends — Tech Consultoria Ltda (SYNTHETIC)",
              },
              confidence: 0.94,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
    {
      documentId: "doc-t2-contract",
      profileId: "TESTE-002",
      category: "contract",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t2-contract-v1",
          version: 1,
          fileName: "FICTICIO_W8BEN_Termo_Carlos.pdf",
          mimeType: "application/pdf",
          sizeBytes: 142_100,
          uploadedAt: now,
          expiresAt: in3Years,
          status: "ocr_verified",
          qualityScore: 1.0,
          syntheticPreviewKind: "contract_signed",
          sha256: quickSha256("TESTE-002:contract:v1"),
          extractedFields: [
            {
              key: "w8ben",
              label: { pt: "Status Fiscal", en: "Tax Status" },
              value: "Non-U.S. Beneficial Owner (Brasil)",
              valueLocalized: {
                pt: "Non-U.S. Beneficial Owner (Brasil)",
                en: "Non-U.S. Beneficial Owner (Brazil)",
              },
              confidence: 1.0,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
  ];

  // 3. TESTE-003 — Address Divergence + PEP/Adverse Media Alert (Agent PAUSE / Human-in-the-Loop)
  const form3: InvestorCase["form"] = {
    fullName: "Roberto Almeida Prado",
    cpf: "731.264.890-87",
    birthDate: "1976-11-08",
    email: "roberto.prado@ficticio.veropass.demo",
    cep: "22250-040",
    street: "Praia de Botafogo, 300 - Botafogo",
    city: "Rio de Janeiro",
    state: "RJ",
    taxResidencyCountry: "Brasil",
    sourceOfFunds: "property_sale",
    monthlyIncomeBand: "above_80k",
    estimatedInitialDepositUsd: 85000,
    pepSelfDeclared: false,
    acceptedTerms: true,
    understoodEnglishTerms: true,
  };

  const docs3: VaultDocument[] = [
    {
      documentId: "doc-t3-id",
      profileId: "TESTE-003",
      category: "identity",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t3-id-v1",
          version: 1,
          fileName: "FICTICIO_Passaporte_Roberto_Prado.pdf",
          mimeType: "application/pdf",
          sizeBytes: 495_000,
          uploadedAt: now,
          expiresAt: in3Years,
          status: "ocr_verified",
          qualityScore: 0.96,
          syntheticPreviewKind: "id_valid",
          sha256: quickSha256("TESTE-003:id:v1"),
          extractedFields: [
            {
              key: "fullName",
              label: { pt: "Nome Completo", en: "Full Name" },
              value: "Roberto Almeida Prado",
              confidence: 0.99,
              matchesForm: true,
              confirmedByInvestor: true,
            },
            {
              key: "cpf",
              label: { pt: "CPF", en: "Tax ID (CPF)" },
              value: "731.264.890-87",
              confidence: 0.97,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
    {
      documentId: "doc-t3-addr",
      profileId: "TESTE-003",
      category: "proof_of_address",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t3-addr-v1",
          version: 1,
          fileName: "FICTICIO_FaturaInternet_Roberto_Divergente.pdf",
          mimeType: "application/pdf",
          sizeBytes: 332_000,
          uploadedAt: now,
          expiresAt: in12Days,
          status: "ocr_verified",
          qualityScore: 0.94,
          syntheticPreviewKind: "address_divergent",
          sha256: quickSha256("TESTE-003:addr:v1"),
          extractedFields: [
            {
              key: "street",
              label: { pt: "Endereço Extraído", en: "Extracted Address" },
              value: "Av. Afonso Pena, 1500 - Centro, Belo Horizonte - MG",
              confidence: 0.95,
              matchesForm: false,
              confirmedByInvestor: true,
            },
            {
              key: "cep",
              label: { pt: "CEP", en: "Postal Code" },
              value: "30130-110",
              confidence: 0.96,
              matchesForm: false,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
    {
      documentId: "doc-t3-tax",
      profileId: "TESTE-003",
      category: "tax_origin",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t3-tax-v1",
          version: 1,
          fileName: "FICTICIO_EscrituraVendaImovel_Roberto.pdf",
          mimeType: "application/pdf",
          sizeBytes: 620_000,
          uploadedAt: now,
          expiresAt: in3Years,
          status: "ocr_verified",
          qualityScore: 0.91,
          syntheticPreviewKind: "tax_valid",
          sha256: quickSha256("TESTE-003:tax:v1"),
          extractedFields: [
            {
              key: "sourceOfFunds",
              label: { pt: "Origem dos Recursos", en: "Source of Funds" },
              value: "Venda de imóvel residencial — R$ 480.000 (FICTÍCIO)",
              valueLocalized: {
                pt: "Venda de imóvel residencial — R$ 480.000 (FICTÍCIO)",
                en: "Residential property sale — R$ 480,000 (SYNTHETIC)",
              },
              confidence: 0.92,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
    {
      documentId: "doc-t3-contract",
      profileId: "TESTE-003",
      category: "contract",
      currentVersion: 1,
      versions: [
        {
          versionId: "doc-t3-contract-v1",
          version: 1,
          fileName: "FICTICIO_W8BEN_Termo_Roberto.pdf",
          mimeType: "application/pdf",
          sizeBytes: 148_900,
          uploadedAt: now,
          expiresAt: in3Years,
          status: "ocr_verified",
          qualityScore: 1.0,
          syntheticPreviewKind: "contract_signed",
          sha256: quickSha256("TESTE-003:contract:v1"),
          extractedFields: [
            {
              key: "w8ben",
              label: { pt: "Status Fiscal", en: "Tax Status" },
              value: "Non-U.S. Beneficial Owner (Brasil)",
              valueLocalized: {
                pt: "Non-U.S. Beneficial Owner (Brasil)",
                en: "Non-U.S. Beneficial Owner (Brazil)",
              },
              confidence: 1.0,
              matchesForm: true,
              confirmedByInvestor: true,
            },
          ],
        },
      ],
    },
  ];

  return {
    "TESTE-001": {
      profileId: "TESTE-001",
      code: "TESTE-001",
      syntheticTag: "FICTÍCIO",
      scenarioBadge: {
        pt: "Caminho Feliz (< 2 min)",
        en: "Happy Path (< 2 min)",
      },
      scenarioDescription: {
        pt: "Documentos legíveis, validações consistentes e risco baixo — pronto para aprovação humana e emissão de Credencial Zero-PII.",
        en: "Legible documents, consistent checks, and low risk — ready for human sign-off and Zero-PII Credential issuance.",
      },
      status: "under_review",
      currentStep: 6,
      form: form1,
      documents: docs1,
      metrics: {
        activeUserSeconds: 112,
        simulatedReviewWaitSeconds: 240,
        startedAt: now,
        lastSavedAt: now,
      },
      verificationSeparation: computeVerificationSeparation(form1, docs1),
    },
    "TESTE-002": {
      profileId: "TESTE-002",
      code: "TESTE-002",
      syntheticTag: "FICTÍCIO",
      scenarioBadge: {
        pt: "Doc Cortado (v1 → v2)",
        en: "Cropped Bill (v1 → v2)",
      },
      scenarioDescription: {
        pt: "Comprovante de residência cortado na v1. Teste o reenvio sem perder nenhum dado preenchido e confira o histórico v1→v2 no Cofre.",
        en: "Proof of address cropped on v1. Test resubmission without losing entered fields and inspect v1→v2 history in the Vault.",
      },
      status: "action_required",
      currentStep: 3,
      form: form2,
      documents: docs2,
      metrics: {
        activeUserSeconds: 138,
        simulatedReviewWaitSeconds: 2280,
        startedAt: now,
        lastSavedAt: now,
      },
      verificationSeparation: computeVerificationSeparation(form2, docs2),
    },
    "TESTE-003": {
      profileId: "TESTE-003",
      code: "TESTE-003",
      syntheticTag: "FICTÍCIO",
      scenarioBadge: {
        pt: "Divergência + Alerta PEP",
        en: "Mismatch + PEP Alert",
      },
      scenarioDescription: {
        pt: "Endereço diverge entre ficha (RJ) e comprovante (MG) + alerta de homônimo PEP/mídia no Agente de Parecer. Exige decisão final humana.",
        en: "Address mismatch (RJ vs MG) plus synthetic PEP/adverse-media match in the Risk Agent. Requires mandatory human decision.",
      },
      status: "under_review",
      currentStep: 6,
      form: form3,
      documents: docs3,
      metrics: {
        activeUserSeconds: 164,
        simulatedReviewWaitSeconds: 8040,
        startedAt: now,
        lastSavedAt: now,
      },
      verificationSeparation: computeVerificationSeparation(form3, docs3),
    },
  };
}
