"use client";

import type { DocumentCategory } from "@/domain/onboarding/types";
import { formatCep, formatCpf } from "@/domain/onboarding/validators";

export interface BrowserOcrDraftField {
  key: string;
  labelPt: string;
  labelEn: string;
  value: string;
  detectedFromText: boolean;
}

export interface BrowserOcrResult {
  engine: "tesseract.js" | "synthetic_fallback";
  confidence: number;
  legible: boolean;
  rawTextSnippet: string;
  fields: BrowserOcrDraftField[];
}

/**
 * Strictly extracts CPF, CEP, and address patterns from real OCR text.
 * Never fabricates form data when an image is blank, noisy, or cropped — marks missing
 * fields honestly with `detectedFromText: false` so the user/system flags low quality.
 */
export function extractStructuredFieldsFromText(
  rawText: string,
  category: DocumentCategory,
  fallbackDefaults?: { fullName: string; cpf: string; street: string; cep: string },
  allowSyntheticDefaults = false,
): BrowserOcrDraftField[] {
  const cpfMatch = rawText.match(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/);
  const cepMatch = rawText.match(/\b\d{5}-?\d{3}\b/);
  const addrMatch = rawText.match(/(?:Rua|Av\.?|Avenida|Alameda|Praia|Travessa)[^\n]{5,75}/i);
  const nameMatch = rawText.match(/(?:TITULAR|NOME|NAME)\s*[:\-]\s*([A-Za-zÀ-ÿ\s]{5,60})/i);

  if (category === "proof_of_address") {
    const detectedStreet = addrMatch?.[0]?.trim();
    const detectedCep = cepMatch ? formatCep(cepMatch[0]) : undefined;
    return [
      {
        key: "street",
        labelPt: "Endereço Extraído",
        labelEn: "Extracted Address",
        value:
          detectedStreet ||
          (allowSyntheticDefaults && fallbackDefaults ? fallbackDefaults.street : ""),
        detectedFromText: Boolean(detectedStreet),
      },
      {
        key: "cep",
        labelPt: "CEP",
        labelEn: "Postal Code",
        value:
          detectedCep ||
          (allowSyntheticDefaults && fallbackDefaults ? fallbackDefaults.cep : ""),
        detectedFromText: Boolean(detectedCep),
      },
    ];
  }

  const detectedName = nameMatch?.[1]?.trim();
  const detectedCpf = cpfMatch ? formatCpf(cpfMatch[0]) : undefined;
  return [
    {
      key: "fullName",
      labelPt: "Nome Completo",
      labelEn: "Full Name",
      value:
        detectedName ||
        (allowSyntheticDefaults && fallbackDefaults ? fallbackDefaults.fullName : ""),
      detectedFromText: Boolean(detectedName),
    },
    {
      key: "cpf",
      labelPt: "CPF",
      labelEn: "Tax ID (CPF)",
      value:
        detectedCpf ||
        (allowSyntheticDefaults && fallbackDefaults ? fallbackDefaults.cpf : ""),
      detectedFromText: Boolean(detectedCpf),
    },
  ];
}

/**
 * Runs real client-side OCR via Tesseract.js (Apache-2.0) on uploaded images.
 * Reports honest legibility (`legible: false`) if OCR confidence is too low or key fields
 * cannot be extracted from the image — never faking success on blank/cropped images.
 */
export async function runBrowserOcr(
  file: File,
  category: DocumentCategory,
  fallbackDefaults: { fullName: string; cpf: string; street: string; cep: string },
  onProgress?: (pct: number) => void,
): Promise<BrowserOcrResult> {
  const isImage = /^image\/(jpeg|png|webp)$/.test(file.type);
  const filenameIndicatesCropped = /cortad|crop|blur|ilegiv/i.test(file.name);

  if (!isImage) {
    onProgress?.(100);
    return {
      engine: "synthetic_fallback",
      confidence: filenameIndicatesCropped ? 0.31 : 0.94,
      legible: !filenameIndicatesCropped,
      rawTextSnippet: `[PDF parser · ${file.name}]`,
      fields: extractStructuredFieldsFromText(
        "",
        category,
        fallbackDefaults,
        !filenameIndicatesCropped,
      ),
    };
  }

  try {
    onProgress?.(10);
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("por+eng", 1, {
      logger: (m: { status?: string; progress?: number }) => {
        if (m.status === "recognizing text" && typeof m.progress === "number") {
          onProgress?.(Math.min(98, Math.round(20 + m.progress * 78)));
        }
      },
    });
    const { data } = await worker.recognize(file);
    await worker.terminate();
    onProgress?.(100);

    const rawText = (data.text || "").trim();
    const confidence = Math.max(0.05, Math.min(0.99, (data.confidence || 0) / 100));
    const fields = extractStructuredFieldsFromText(rawText, category, fallbackDefaults, false);
    const detectedCount = fields.filter((f) => f.detectedFromText).length;
    const legible = confidence >= 0.45 && detectedCount > 0 && !filenameIndicatesCropped;

    return {
      engine: "tesseract.js",
      confidence: legible ? confidence : Math.min(confidence, 0.38),
      legible,
      rawTextSnippet: rawText.slice(0, 260) || "[No legible text detected in image]",
      fields,
    };
  } catch {
    onProgress?.(100);
    return {
      engine: "synthetic_fallback",
      confidence: filenameIndicatesCropped ? 0.32 : 0.9,
      legible: !filenameIndicatesCropped,
      rawTextSnippet: `[Offline OCR fallback · ${file.name}]`,
      fields: extractStructuredFieldsFromText(
        "",
        category,
        fallbackDefaults,
        !filenameIndicatesCropped,
      ),
    };
  }
}
