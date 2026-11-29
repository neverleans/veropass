"use client";

import type { VaultDocumentVersion } from "@/domain/onboarding/types";

interface Props {
  kind: VaultDocumentVersion["syntheticPreviewKind"];
  fileName: string;
  fullName: string;
}

export function SyntheticDocPreview({ kind, fileName, fullName }: Props) {
  const isCropped = kind === "address_cropped";
  const isDivergent = kind === "address_divergent";

  const accent = isCropped
    ? "#ef4444"
    : isDivergent
      ? "#f59e0b"
      : "#10b981";

  const headline =
    kind === "id_valid"
      ? "DOCUMENTO DE IDENTIDADE"
      : kind === "tax_valid"
        ? "COMPROVANTE DE ORIGEM"
        : kind === "contract_signed"
          ? "FORM W-8BEN · TERMO"
          : "CONTA DE CONSUMO · RESIDÊNCIA";

  const bodyLines =
    kind === "id_valid"
      ? [`TITULAR: ${fullName.toUpperCase()}`, "DOC: FICTÍCIO · VÁLIDO", "OCR QUALITY: 97%"]
      : kind === "address_cropped"
        ? [`TITULAR: ${fullName.toUpperCase()}`, "ENDEREÇO: [CORTE INFERIOR — ILEGÍVEL]", "BORDA CORTADA DETECTADA"]
        : kind === "address_divergent"
          ? [`TITULAR: ${fullName.toUpperCase()}`, "AV. AFONSO PENA, 1500 · BELO HORIZONTE - MG", "⚠ DIVERGE DA FICHA (RJ)"]
          : kind === "tax_valid"
            ? [`TITULAR: ${fullName.toUpperCase()}`, "ORIGEM COMPROVADA · DOC SINTÉTICO", "CONFORMIDADE FISCAL OK"]
            : kind === "contract_signed"
              ? [`BENEFICIAL OWNER: ${fullName.toUpperCase()}`, "NON-U.S. PERSON · BRASIL", "ASSINATURA ELETRÔNICA REGISTRADA"]
              : [`TITULAR: ${fullName.toUpperCase()}`, "ENDEREÇO COMPLETO LEGÍVEL", "EMISSÃO: NOV/2026 · 4 CANTOS OK"];

  return (
    <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0b1324] p-3">
      <svg
        viewBox="0 0 360 120"
        className="h-24 w-full rounded-lg bg-slate-950/90"
        role="img"
        aria-label={`Preview sintético FICTÍCIO de ${fileName}`}
      >
        <rect x="0" y="0" width="360" height="120" fill="#09101f" />
        <rect x="0" y="0" width="6" height="120" fill={accent} />

        {/* Diagonal watermark FICTÍCIO */}
        <text
          x="180"
          y="74"
          textAnchor="middle"
          fill="rgba(255,255,255,0.06)"
          fontSize="30"
          fontWeight="800"
          transform="rotate(-14 180 65)"
        >
          FICTÍCIO · DEMO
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

        {/* Visual red tear line for cropped doc */}
        {isCropped && (
          <>
            <path
              d="M 6 95 L 40 101 L 85 92 L 130 103 L 185 94 L 245 104 L 300 93 L 360 100 L 360 120 L 6 120 Z"
              fill="rgba(239,68,68,0.22)"
              stroke="#ef4444"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text x="180" y="113" textAnchor="middle" fill="#fecaca" fontSize="8.5" fontWeight="700">
              ÁREA CORTADA · ENDEREÇO AUSENTE
            </text>
          </>
        )}
      </svg>
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
        <span className="truncate font-mono">{fileName}</span>
        <span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
          FICTÍCIO
        </span>
      </div>
    </div>
  );
}
