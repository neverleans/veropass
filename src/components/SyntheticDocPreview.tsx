"use client";

import type { Locale, VaultDocumentVersion } from "@/domain/onboarding/types";

interface Props {
  kind: VaultDocumentVersion["syntheticPreviewKind"];
  fileName: string;
  fullName: string;
  locale?: Locale;
}

export function SyntheticDocPreview({ kind, fileName, fullName, locale = "pt" }: Props) {
  const isCropped = kind === "address_cropped";
  const isDivergent = kind === "address_divergent";
  const isEn = locale === "en";

  const accent = isCropped ? "#ef4444" : isDivergent ? "#f59e0b" : "#10b981";

  const headline =
    kind === "id_valid"
      ? isEn
        ? "GOVERNMENT PHOTO ID"
        : "DOCUMENTO DE IDENTIDADE"
      : kind === "tax_valid"
        ? isEn
          ? "SOURCE OF FUNDS PROOF"
          : "COMPROVANTE DE ORIGEM"
        : kind === "contract_signed"
          ? isEn
            ? "FORM W-8BEN · AGREEMENT"
            : "FORM W-8BEN · TERMO"
          : isEn
            ? "UTILITY BILL · ADDRESS"
            : "CONTA DE CONSUMO · RESIDÊNCIA";

  const holderPrefix = isEn ? "HOLDER" : "TITULAR";

  const bodyLines =
    kind === "id_valid"
      ? [
          `${holderPrefix}: ${fullName.toUpperCase()}`,
          isEn ? "DOC: SYNTHETIC · VALID" : "DOC: FICTÍCIO · VÁLIDO",
          "OCR QUALITY: 97%",
        ]
      : kind === "address_cropped"
        ? [
            `${holderPrefix}: ${fullName.toUpperCase()}`,
            isEn
              ? "ADDRESS: [CROPPED BOTTOM — UNREADABLE]"
              : "ENDEREÇO: [CORTE INFERIOR — ILEGÍVEL]",
            isEn ? "CROPPED EDGE DETECTED" : "BORDA CORTADA DETECTADA",
          ]
        : kind === "address_divergent"
          ? [
              `${holderPrefix}: ${fullName.toUpperCase()}`,
              "AV. AFONSO PENA, 1500 · BELO HORIZONTE - MG",
              isEn ? "⚠ MISMATCH WITH FORM (RJ)" : "⚠ DIVERGE DA FICHA (RJ)",
            ]
          : kind === "tax_valid"
            ? [
                `${holderPrefix}: ${fullName.toUpperCase()}`,
                isEn
                  ? "VERIFIED ORIGIN · SYNTHETIC DOC"
                  : "ORIGEM COMPROVADA · DOC SINTÉTICO",
                isEn ? "TAX COMPLIANCE OK" : "CONFORMIDADE FISCAL OK",
              ]
            : kind === "contract_signed"
              ? [
                  `BENEFICIAL OWNER: ${fullName.toUpperCase()}`,
                  "NON-U.S. PERSON · BRAZIL",
                  isEn ? "ELECTRONIC ACCEPTANCE LOGGED" : "ASSINATURA ELETRÔNICA REGISTRADA",
                ]
              : [
                  `${holderPrefix}: ${fullName.toUpperCase()}`,
                  isEn ? "FULL LEGIBLE ADDRESS" : "ENDEREÇO COMPLETO LEGÍVEL",
                  isEn ? "ISSUED: NOV/2026 · 4 CORNERS OK" : "EMISSÃO: NOV/2026 · 4 CANTOS OK",
                ];

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] p-2.5">
      <svg
        viewBox="0 0 360 120"
        className="h-24 w-full rounded-lg bg-[#09101f]"
        role="img"
        aria-label={
          isEn
            ? `Synthetic demo preview of ${fileName}`
            : `Preview sintético FICTÍCIO de ${fileName}`
        }
      >
        <rect x="0" y="0" width="360" height="120" fill="#09101f" />
        <rect x="0" y="0" width="6" height="120" fill={accent} />

        {/* Subtle VeroPass authentic verification seal watermark */}
        <g opacity="0.16" transform="translate(318, 12)">
          <path
            d="M15 2L26 6.8V14.4C26 21.4 21.3 27.6 15 29.8C8.7 27.6 4 21.4 4 14.4V6.8L15 2Z"
            fill="none"
            stroke={accent}
            strokeWidth="1.5"
          />
          <path d="M9.5 11L15 22L20.5 11" fill="none" stroke={accent} strokeWidth="1.8" />
        </g>

        {/* Diagonal watermark */}
        <text
          x="180"
          y="74"
          textAnchor="middle"
          fill="rgba(255,255,255,0.06)"
          fontSize="28"
          fontWeight="800"
          transform="rotate(-14 180 65)"
        >
          {isEn ? "SYNTHETIC · DEMO" : "FICTÍCIO · DEMO"}
        </text>

        <text x="18" y="26" fill={accent} fontSize="10" fontWeight="700" letterSpacing="1.4">
          {headline}
        </text>
        <text x="18" y="48" fill="#e2e8f0" fontSize="10" fontWeight="600">
          {bodyLines[0]}
        </text>
        <text
          x="18"
          y="68"
          fill={isCropped ? "#fca5a5" : isDivergent ? "#fcd34d" : "#94a3b8"}
          fontSize="9.5"
        >
          {bodyLines[1]}
        </text>
        <text x="18" y="88" fill="#64748b" fontSize="9">
          {bodyLines[2]}
        </text>

        {isCropped && (
          <>
            <path
              d="M 6 95 L 40 101 L 85 92 L 130 103 L 185 94 L 245 104 L 300 93 L 360 100 L 360 120 L 6 120 Z"
              fill="rgba(239,68,68,0.22)"
              stroke="#ef4444"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x="180"
              y="113"
              textAnchor="middle"
              fill="#fecaca"
              fontSize="8.5"
              fontWeight="700"
            >
              {isEn ? "CROPPED AREA · ADDRESS MISSING" : "ÁREA CORTADA · ENDEREÇO AUSENTE"}
            </text>
          </>
        )}
      </svg>
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--vp-text-muted)]">
        <span title={fileName} className="truncate font-mono">
          {fileName}
        </span>
        <span className="shrink-0 rounded bg-[rgba(var(--vp-ink-rgb),0.05)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--vp-text-faint)]">
          {isEn ? "SYNTHETIC" : "FICTÍCIO"}
        </span>
      </div>
    </div>
  );
}
