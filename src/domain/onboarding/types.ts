export type Locale = "pt" | "en";

export type OnboardingStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "action_required"
  | "approved"
  | "rejected";

export type ActorRole = "investor" | "analyst" | "verifier";

export interface ActorSession {
  role: ActorRole;
  actorId: string;
  profileId?: string;
  displayName: string;
}

export type DocumentCategory =
  | "identity"
  | "proof_of_address"
  | "tax_origin"
  | "contract";

export type DocumentStatus =
  | "missing"
  | "uploaded"
  | "ocr_verified"
  | "rejected"
  | "expired"
  | "superseded";

export interface DocumentRequirement {
  category: DocumentCategory;
  title: Record<Locale, string>;
  purposeOneLine: Record<Locale, string>;
  required: boolean;
  syntheticValidityDays: number;
  defaultRejectionReason: Record<Locale, string>;
  resubmissionInstruction: Record<Locale, string>;
}

export interface LegalGlossaryTerm {
  id: string;
  englishTerm: string;
  englishClause: string;
  plainExplanation: Record<Locale, string>;
  whyItMatters: Record<Locale, string>;
}

export interface ExtractedField {
  key: string;
  label: Record<Locale, string>;
  value: string;
  valueLocalized?: Record<Locale, string>;
  confidence: number;
  matchesForm: boolean;
  confirmedByInvestor: boolean;
}

export interface VaultDocumentVersion {
  versionId: string;
  version: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  expiresAt: string;
  status: DocumentStatus;
  qualityScore: number;
  rejectionReason?: Record<Locale, string>;
  resubmissionHint?: Record<Locale, string>;
  extractedFields: ExtractedField[];
  syntheticPreviewKind:
    | "id_valid"
    | "id_rejected"
    | "address_valid"
    | "address_cropped"
    | "address_divergent"
    | "tax_valid"
    | "tax_rejected"
    | "contract_signed"
    | "contract_rejected";
  sha256: string;
}

export interface VaultDocument {
  documentId: string;
  profileId: string;
  category: DocumentCategory;
  currentVersion: number;
  versions: VaultDocumentVersion[];
}

export interface InvestorFormData {
  fullName: string;
  cpf: string;
  birthDate: string;
  email: string;
  cep: string;
  street: string;
  city: string;
  state: string;
  taxResidencyCountry: string;
  sourceOfFunds: "salary" | "business_dividends" | "investments" | "property_sale";
  monthlyIncomeBand: "up_to_10k" | "10k_to_30k" | "30k_to_80k" | "above_80k";
  estimatedInitialDepositUsd: number;
  pepSelfDeclared: boolean;
  acceptedTerms: boolean;
  understoodEnglishTerms: boolean;
}

export interface VerificationSeparation {
  automaticChecks: Array<{
    id: string;
    layer: "field_validation" | "document_quality" | "cross_check";
    label: Record<Locale, string>;
    passed: boolean;
    detail: Record<Locale, string>;
  }>;
  humanReviewItems: Array<{
    id: string;
    label: Record<Locale, string>;
    required: boolean;
    reason: Record<Locale, string>;
  }>;
}

export interface OnboardingMetrics {
  activeUserSeconds: number;
  simulatedReviewWaitSeconds: number;
  startedAt: string;
  lastSavedAt: string;
  completedAt?: string;
}

export type DivergenceExplanationKind = "two_residences" | "moved_recently";

export interface DivergenceExplanation {
  kind: DivergenceExplanationKind;
  note: string;
  attachmentName?: string;
  submittedAt: string;
}

export type ResubmissionReasonCode = "crop" | "blur" | "expired" | "mismatch" | "other";

export interface AnalystResubmissionRequest {
  id: string;
  category: DocumentCategory;
  reasonCode: ResubmissionReasonCode;
  reasonLabel: Record<Locale, string>;
  message: string;
  requestedBy: string;
  requestedAt: string;
  resolved: boolean;
}

export interface InvestorCase {
  profileId: string;
  code: "TESTE-001" | "TESTE-002" | "TESTE-003" | "TESTE-004";
  syntheticTag: "FICTÍCIO";
  scenarioBadge: Record<Locale, string>;
  scenarioDescription: Record<Locale, string>;
  status: OnboardingStatus;
  currentStep: number;
  form: InvestorFormData;
  documents: VaultDocument[];
  metrics: OnboardingMetrics;
  verificationSeparation: VerificationSeparation;
  divergenceExplanation?: DivergenceExplanation | null;
  resubmissionRequests?: AnalystResubmissionRequest[];
}
