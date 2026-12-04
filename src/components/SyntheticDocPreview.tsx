"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, AlertTriangle, XCircle } from "lucide-react";
import type { Locale, VaultDocumentVersion } from "@/domain/onboarding/types";
import { getLocalDocThumbnail } from "@/infrastructure/local-doc-preview";

interface Props {
  kind: VaultDocumentVersion["syntheticPreviewKind"];
  fileName: string;
  fullName: string;
  locale?: Locale;
  versionId?: string;
  imageUrl?: string | null;
}

export function SyntheticDocPreview({
  kind,
  fileName,
  fullName,
  locale = "pt",
  versionId,
  imageUrl,
}: Props) {
  const [storedThumb, setStoredThumb] = useState<string | null>(null);

  useEffect(() => {
    if (imageUrl) {
      setStoredThumb(imageUrl);
      return;
    }
    if (versionId) {
      setStoredThumb(getLocalDocThumbnail(versionId));
    } else {
      setStoredThumb(null);
    }
  }, [versionId, imageUrl]);

  const isRejected =
    kind === "address_cropped" ||
    kind === "id_rejected" ||
    kind === "tax_rejected" ||
    kind === "contract_rejected";
  const isDivergent = kind === "address_divergent";
  const isEn = locale === "en";

  const accentVar = isRejected
    ? "var(--vp-danger)"
    : isDivergent
      ? "var(--vp-warn)"
      : "var(--vp-accent)";

  const headlineColorVar = isRejected
    ? "var(--vp-danger)"
    : isDivergent
      ? "var(--vp-warn)"
      : "var(--vp-accent-text)";

  const headline =
    kind === "id_valid" || kind === "id_rejected"
      ? isEn
        ? "GOVERNMENT PHOTO ID"
        : "DOCUMENTO DE IDENTIDADE"
      : kind === "tax_valid" || kind === "tax_rejected"
        ? isEn
          ? "SOURCE OF FUNDS PROOF"
          : "COMPROVANTE DE ORIGEM"
        : kind === "contract_signed" || kind === "contract_rejected"
          ? isEn
            ? "FORM W-8BEN · AGREEMENT"
            : "FORM W-8BEN · TERMO"
          : isEn
            ? "UTILITY BILL · ADDRESS"
            : "CONTA DE CONSUMO · RESIDÊNCIA";

  const holderPrefix = isEn ? "HOLDER" : "TITULAR";
  const safeName = (fullName || (isEn ? "INVESTOR" : "INVESTIDOR")).toUpperCase();

  const bodyLines: [string, string, string] =
    kind === "id_valid"
      ? [
          `${holderPrefix}: ${safeName}`,
          isEn ? "DOC: SYNTHETIC · VALID" : "DOC: FICTÍCIO · VÁLIDO",
          isEn ? "OCR QUALITY: 97% · 4 CORNERS OK" : "QUALIDADE OCR: 97% · 4 CANTOS OK",
        ]
      : kind === "id_rejected"
        ? [
            `${holderPrefix}: ${safeName}`,
            isEn ? "ID: [GLARE OR CROPPED EDGES]" : "DOC: [REFLEXO OU BORDAS CORTADAS]",
            isEn ? "RE-UPLOAD FRONT & BACK CLEARLY" : "REENVIAR FRENTE E VERSO NÍTIDOS",
          ]
        : kind === "address_cropped"
          ? [
              `${holderPrefix}: ${safeName}`,
              isEn
                ? "ADDRESS: [CROPPED BOTTOM — UNREADABLE]"
                : "ENDEREÇO: [CORTE INFERIOR — ILEGÍVEL]",
              isEn ? "CROPPED EDGE DETECTED · ADDRESS MISSING" : "BORDA CORTADA · ENDEREÇO AUSENTE",
            ]
          : kind === "address_divergent"
            ? [
                `${holderPrefix}: ${safeName}`,
                "AV. AFONSO PENA, 1500 · BELO HORIZONTE - MG",
                isEn ? "MISMATCH WITH FORM ADDRESS" : "DIVERGE DO ENDEREÇO DA FICHA",
              ]
            : kind === "tax_valid"
              ? [
                  `${holderPrefix}: ${safeName}`,
                  isEn
                    ? "VERIFIED ORIGIN · SYNTHETIC DOC"
                    : "ORIGEM COMPROVADA · DOC SINTÉTICO",
                  isEn ? "TAX COMPLIANCE OK" : "CONFORMIDADE FISCAL OK",
                ]
              : kind === "tax_rejected"
                ? [
                    `${holderPrefix}: ${safeName}`,
                    isEn
                      ? "ORIGIN: [UNREADABLE OR INCOMPLETE]"
                      : "ORIGEM: [ILEGÍVEL OU INCOMPLETO]",
                    isEn ? "ATTACH READABLE INCOME PROOF" : "ANEXAR COMPROVANTE LEGÍVEL",
                  ]
                : kind === "contract_signed"
                  ? [
                      `BENEFICIAL OWNER: ${safeName}`,
                      isEn ? "NON-U.S. PERSON · BRAZIL" : "NÃO RESIDENTE EUA · BRASIL",
                      isEn ? "ELECTRONIC ACCEPTANCE LOGGED" : "ASSINATURA ELETRÔNICA REGISTRADA",
                    ]
                  : kind === "contract_rejected"
                    ? [
                        `BENEFICIAL OWNER: ${safeName}`,
                        isEn ? "TERMS ACCEPTANCE PENDING" : "ACEITE DOS TERMOS PENDENTE",
                        isEn ? "REVIEW STEP 5 GLOSSARY" : "REVISAR ETAPA 5 (TERMOS)",
                      ]
                    : [
                        `${holderPrefix}: ${safeName}`,
                        isEn ? "FULL LEGIBLE ADDRESS" : "ENDEREÇO COMPLETO LEGÍVEL",
                        isEn ? "RECENT BILL · 4 CORNERS OK" : "EMISSÃO RECENTE · 4 CANTOS OK",
                      ];

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--vp-border)] bg-[var(--vp-surface)] p-2.5">
      <div
        role="img"
        aria-label={
          isEn
            ? `Synthetic demo preview of ${fileName}`
            : `Preview sintético FICTÍCIO de ${fileName}`
        }
        className="relative flex min-h-[104px] w-full items-stretch overflow-hidden rounded-lg border border-[var(--vp-border)] bg-[var(--vp-input-bg)]"
      >
        {/* Full-height left status bar */}
        <div
          aria-hidden="true"
          className="w-1.5 shrink-0"
          style={{ backgroundColor: accentVar }}
        />

        {/* Real uploaded client-side thumbnail when available (visible on mobile & desktop) */}
        {storedThumb && (
          <div className="relative w-20 shrink-0 border-r border-[var(--vp-border)] bg-black/20 sm:w-24">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={storedThumb}
              alt={fileName}
              data-testid="real-doc-thumbnail"
              className="h-full w-full object-cover"
            />
            <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1 py-0.5 font-mono text-[9px] font-semibold uppercase text-white">
              OCR
            </span>
          </div>
        )}

        {/* Main document preview content — full width, crisp contrast in Dark & Light */}
        <div className="relative flex min-w-0 flex-1 flex-col justify-between gap-1 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className="truncate font-mono text-[10.5px] font-bold tracking-[0.08em]"
              style={{ color: headlineColorVar }}
            >
              {headline}
            </span>
            {isRejected ? (
              <XCircle
                className="h-4 w-4 shrink-0"
                style={{ color: accentVar }}
                aria-hidden="true"
              />
            ) : isDivergent ? (
              <AlertTriangle
                className="h-4 w-4 shrink-0"
                style={{ color: accentVar }}
                aria-hidden="true"
              />
            ) : (
              <ShieldCheck
                className="h-4 w-4 shrink-0"
                style={{ color: accentVar }}
                aria-hidden="true"
              />
            )}
          </div>

          <p className="truncate font-mono text-[11px] font-semibold text-[var(--vp-text)]">
            {bodyLines[0]}
          </p>

          <p
            className="truncate font-mono text-[10.5px] font-medium"
            style={{
              color: isRejected
                ? "var(--vp-danger)"
                : isDivergent
                  ? "var(--vp-warn)"
                  : "var(--vp-text-secondary)",
            }}
          >
            {bodyLines[1]}
          </p>

          <p className="truncate font-mono text-[10.5px] text-[var(--vp-text-muted)]">
            {bodyLines[2]}
          </p>

          {isRejected && (
            <div className="mt-1 rounded border border-dashed border-[var(--vp-danger)] bg-[var(--vp-danger-soft)] px-2 py-0.5 text-center font-mono text-[10px] font-semibold text-[var(--vp-danger-text)]">
              {isEn ? "CROPPED / UNREADABLE AREA DETECTED" : "ÁREA CORTADA OU ILEGÍVEL DETECTADA"}
            </div>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--vp-text-muted)]">
        <span title={fileName} className="truncate font-mono">
          {fileName}
        </span>
        <span className="shrink-0 rounded border border-[var(--vp-border)] bg-[var(--vp-bg)] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[var(--vp-text-faint)]">
          {storedThumb
            ? isEn
              ? "LOCAL PREVIEW"
              : "MINIATURA LOCAL"
            : isEn
              ? "SYNTHETIC"
              : "FICTÍCIO"}
        </span>
      </div>
    </div>
  );
}
