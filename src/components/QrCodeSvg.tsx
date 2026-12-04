"use client";

import { useMemo } from "react";
import { generateQrMatrix } from "@/domain/credentials/qr-svg";

interface QrCodeSvgProps {
  value: string;
  size?: number;
  label: string;
  className?: string;
}

export function QrCodeSvg({ value, size = 96, label, className = "" }: QrCodeSvgProps) {
  const { size: matrixSize, modules } = useMemo(() => generateQrMatrix(value), [value]);
  // ISO/IEC 18004 Section 6.3.7 mandates a minimum 4-module light quiet zone on all 4 sides
  const quietZone = 4;
  const viewBoxSize = matrixSize + quietZone * 2;

  const pathData = useMemo(() => {
    const parts: string[] = [];
    for (let r = 0; r < matrixSize; r++) {
      for (let c = 0; c < matrixSize; c++) {
        if (modules[r][c]) {
          parts.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
        }
      }
    }
    return parts.join("");
  }, [matrixSize, modules]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      className={`rounded-lg bg-white p-1 ${className}`}
    >
      <rect x="0" y="0" width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
      <path d={pathData} fill="#070a10" />
    </svg>
  );
}
