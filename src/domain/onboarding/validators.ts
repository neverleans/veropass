import type { InvestorFormData, Locale } from "./types";

export interface ValidationIssue {
  field: keyof InvestorFormData | "file";
  message: Record<Locale, string>;
  fixAction: Record<Locale, string>;
}

export function cleanDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatCpf(value: string): string {
  const digits = cleanDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function formatCep(value: string): string {
  const digits = cleanDigits(value).slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

/** Real Brazilian CPF check-digit validator (Mod-11). */
export function isValidCpf(raw: string): boolean {
  const digits = cleanDigits(raw);
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  const calcCheckDigit = (slice: string, startWeight: number): number => {
    let sum = 0;
    for (let i = 0; i < slice.length; i++) {
      sum += Number(slice[i]) * (startWeight - i);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  const d1 = calcCheckDigit(digits.slice(0, 9), 10);
  const d2 = calcCheckDigit(digits.slice(0, 10), 11);
  return d1 === Number(digits[9]) && d2 === Number(digits[10]);
}

export function isValidCep(raw: string): boolean {
  return cleanDigits(raw).length === 8;
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());
}

export function calculateAge(isoDate: string, referenceDate = new Date("2026-11-29T12:00:00Z")): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }

  let age = referenceDate.getUTCFullYear() - y;
  const monthDiff = referenceDate.getUTCMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < d)) {
    age -= 1;
  }
  return age;
}

/** Deterministic Brazilian CEP lookup for demo reliability (no external SPOF). */
const SYNTHETIC_CEP_DIRECTORY: Record<string, { street: string; city: string; state: string }> = {
  "01310100": { street: "Av. Paulista, 1578 - Bela Vista", city: "São Paulo", state: "SP" },
  "13566590": { street: "Av. Trabalhador São-Carlense, 400", city: "São Carlos", state: "SP" },
  "22250040": { street: "Praia de Botafogo, 300 - Botafogo", city: "Rio de Janeiro", state: "RJ" },
  "30130110": { street: "Av. Afonso Pena, 1500 - Centro", city: "Belo Horizonte", state: "MG" },
  "80010000": { street: "Rua XV de Novembro, 700 - Centro", city: "Curitiba", state: "PR" },
};

export function lookupCepOffline(cep: string): { street: string; city: string; state: string } | null {
  return SYNTHETIC_CEP_DIRECTORY[cleanDigits(cep)] ?? null;
}

export function validateInvestorForm(form: InvestorFormData): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (form.fullName.trim().split(/\s+/).length < 2) {
    issues.push({
      field: "fullName",
      message: {
        pt: "Informe nome e sobrenome completos conforme o documento.",
        en: "Provide full first and last name matching your ID document.",
      },
      fixAction: {
        pt: "Digite pelo menos nome e sobrenome.",
        en: "Enter at least your first and last name.",
      },
    });
  }

  if (!isValidCpf(form.cpf)) {
    issues.push({
      field: "cpf",
      message: {
        pt: "CPF inválido pelos dígitos verificadores.",
        en: "Invalid Brazilian CPF check digits.",
      },
      fixAction: {
        pt: "Revise os 11 dígitos do CPF ou carregue um perfil FICTÍCIO.",
        en: "Review the 11 CPF digits or load a FICTÍCIO test profile.",
      },
    });
  }

  const age = calculateAge(form.birthDate);
  if (age === null || age < 18 || age > 120) {
    issues.push({
      field: "birthDate",
      message: {
        pt: "É necessário ter 18 anos ou mais e informar uma data válida.",
        en: "Investor must be at least 18 years old with a valid birth date.",
      },
      fixAction: {
        pt: "Corrija a data de nascimento no formato AAAA-MM-DD.",
        en: "Correct the birth date in YYYY-MM-DD format.",
      },
    });
  }

  if (!isValidEmail(form.email)) {
    issues.push({
      field: "email",
      message: {
        pt: "Formato de e-mail inválido (lembre: formato válido não prova titularidade).",
        en: "Invalid email format (note: valid format does not prove ownership).",
      },
      fixAction: {
        pt: "Informe um e-mail no padrão nome@dominio.com.",
        en: "Enter an email in name@domain.com format.",
      },
    });
  }

  if (!isValidCep(form.cep)) {
    issues.push({
      field: "cep",
      message: {
        pt: "CEP incompleto — são necessários 8 dígitos.",
        en: "Incomplete postal code (CEP) — 8 digits required.",
      },
      fixAction: {
        pt: "Digite os 8 dígitos do CEP (ex.: 01310-100).",
        en: "Enter all 8 CEP digits (e.g., 01310-100).",
      },
    });
  }

  if (form.street.trim().length < 5 || form.city.trim().length < 2) {
    issues.push({
      field: "street",
      message: {
        pt: "Endereço incompleto para cruzamento com o comprovante.",
        en: "Incomplete street/city for proof-of-address cross-check.",
      },
      fixAction: {
        pt: "Preencha logradouro, número e cidade.",
        en: "Fill in street, number, and city.",
      },
    });
  }

  if (form.estimatedInitialDepositUsd < 100) {
    issues.push({
      field: "estimatedInitialDepositUsd",
      message: {
        pt: "Informe um aporte inicial estimado a partir de US$ 100.",
        en: "Enter an estimated initial deposit starting at US$ 100.",
      },
      fixAction: {
        pt: "Ajuste o valor estimado do primeiro aporte.",
        en: "Adjust the estimated initial deposit amount.",
      },
    });
  }

  return issues;
}

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateDocumentUpload(fileName: string, mimeType: string, sizeBytes: number): ValidationIssue | null {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      field: "file",
      message: {
        pt: `Tipo de arquivo não aceito (${mimeType}).`,
        en: `Unsupported file type (${mimeType}).`,
      },
      fixAction: {
        pt: "Envie PDF, JPG, PNG ou WebP legível.",
        en: "Upload a legible PDF, JPG, PNG, or WebP file.",
      },
    };
  }

  if (sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
    return {
      field: "file",
      message: {
        pt: `Arquivo excede o limite de 5 MB ou está vazio (${fileName}).`,
        en: `File exceeds the 5 MB limit or is empty (${fileName}).`,
      },
      fixAction: {
        pt: "Compacte o arquivo para menos de 5 MB e tente novamente.",
        en: "Compress the file below 5 MB and try again.",
      },
    };
  }

  return null;
}
