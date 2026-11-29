import { useId } from "react";

export const VEROPASS_BRAND_TOKENS = {
  name: "VeroPass",
  taglinePt: "Onboarding Internacional em 5 Minutos",
  taglineEn: "International Onboarding in 5 Minutes",
  colors: {
    obsidian: "#080e1a",
    obsidianSoft: "#0d1628",
    obsidianCard: "#101b30",
    emerald: "#10b981",
    teal: "#14b8a6",
    cyan: "#06b6d4",
    cyanBright: "#67e8f9",
    ice: "#e2e8f0",
    slateMuted: "#94a3b8",
  },
} as const;

export interface VeroPassMarkProps {
  /** Width and height in CSS pixels (default 40). */
  size?: number;
  /**
   * Optical detail preset:
   * - "full": full frosted-glass shield, faceted dual-tone V ribbon, detailed globe
   * - "compact": simplified high-contrast globe strokes for 16px-28px badges/favicons
   * - "monochrome": single-color stroke emblem for embossed watermarks
   */
  variant?: "full" | "compact" | "monochrome";
  /** Wraps the emblem in the official dark obsidian-glass app-icon tile frame. */
  container?: boolean;
  /** Marks SVG decorative (aria-hidden) when adjacent to the VeroPass wordmark. */
  decorative?: boolean;
  /** Accessible label when decorative is false. */
  label?: string;
  className?: string;
}

export function VeroPassMark({
  size = 40,
  variant = "full",
  container = false,
  decorative = false,
  label = "VeroPass emblem",
  className = "",
}: VeroPassMarkProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const isCompact = variant === "compact";
  const isMono = variant === "monochrome";

  const svg = (
    <svg
      width={container ? Math.round(size * 0.78) : size}
      height={container ? Math.round(size * 0.78) : size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={container ? "block shrink-0" : `block shrink-0 ${className}`.trim()}
    >
      {!isMono && (
        <defs>
          {/* Ambient glow behind shield & globe */}
          <radialGradient id={`${uid}-aura`} cx="50%" cy="38%" r="52%">
            <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.28" />
            <stop offset="55%" stopColor="#06b6d4" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#080e1a" stopOpacity="0" />
          </radialGradient>

          {/* Frosted obsidian-slate glass body */}
          <linearGradient id={`${uid}-shield-bg`} x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#263854" stopOpacity="0.94" />
            <stop offset="48%" stopColor="#121f36" stopOpacity="0.97" />
            <stop offset="100%" stopColor="#091222" stopOpacity="0.99" />
          </linearGradient>

          {/* Subtle emerald-teal architectural tint on right half of shield */}
          <linearGradient id={`${uid}-shield-right`} x1="32" y1="8" x2="53" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#06b6d4" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.22" />
          </linearGradient>

          {/* Specular metallic-glass shield rim */}
          <linearGradient id={`${uid}-shield-rim`} x1="11" y1="6" x2="53" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.88" />
            <stop offset="35%" stopColor="#94a3b8" stopOpacity="0.45" />
            <stop offset="72%" stopColor="#2dd4bf" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.88" />
          </linearGradient>

          {/* Left V arm: brushed frosted platinum/silver glass */}
          <linearGradient id={`${uid}-v-left`} x1="8" y1="13" x2="32" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.95" />
            <stop offset="38%" stopColor="#94a3b8" stopOpacity="0.84" />
            <stop offset="78%" stopColor="#475569" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.94" />
          </linearGradient>

          {/* Right V arm: luminous VeroPass emerald -> teal -> cyan */}
          <linearGradient id={`${uid}-v-right`} x1="56" y1="13" x2="31" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#a5f3fc" />
            <stop offset="22%" stopColor="#22d3ee" />
            <stop offset="60%" stopColor="#14b8a6" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>

          {/* Inner V crisp light catch */}
          <linearGradient id={`${uid}-v-edge`} x1="17" y1="13" x2="47" y2="13" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.7" />
            <stop offset="50%" stopColor="#5eead4" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#cffafe" stopOpacity="0.9" />
          </linearGradient>

          {/* International globe wireframe metallic-mint gradient */}
          <linearGradient id={`${uid}-globe`} x1="25" y1="16" x2="39" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f0fdfa" />
            <stop offset="55%" stopColor="#a5f3fc" />
            <stop offset="100%" stopColor="#5eead4" />
          </linearGradient>
        </defs>
      )}

      {isMono ? (
        <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M 32 5.5 C 25.4 9.7, 18.2 12.1, 11.4 13.2 C 11.4 29.4, 14.4 45.1, 32 57.6 C 49.6 45.1, 52.6 29.4, 52.6 13.2 C 45.8 12.1, 38.6 9.7, 32 5.5 Z"
            strokeWidth="1.5"
            fill="none"
          />
          <path
            d="M 7.8 13.2 L 17.2 13.2 L 32 42.6 L 46.8 13.2 L 56.2 13.2 L 35 55.6 Q 33.8 58.2, 32 58.2 Q 30.2 58.2, 29 55.6 Z"
            strokeWidth="1.45"
            fill="none"
          />
          <circle cx="32" cy="22.8" r="6.7" strokeWidth="1.25" />
          <ellipse cx="32" cy="22.8" rx="3.35" ry="6.7" strokeWidth="1" />
          <line x1="25.3" y1="22.8" x2="38.7" y2="22.8" strokeWidth="1" />
        </g>
      ) : (
        <>
          {/* Soft teal-cyan ambient halo */}
          <circle cx="32" cy="26" r="24" fill={`url(#${uid}-aura)`} />

          {/* Frosted obsidian-glass shield body */}
          <path
            d="M 32 5.5 C 25.4 9.7, 18.2 12.1, 11.4 13.2 C 11.4 29.4, 14.4 45.1, 32 57.6 C 49.6 45.1, 52.6 29.4, 52.6 13.2 C 45.8 12.1, 38.6 9.7, 32 5.5 Z"
            fill={`url(#${uid}-shield-bg)`}
            stroke={`url(#${uid}-shield-rim)`}
            strokeWidth={isCompact ? "1.6" : "1.2"}
            strokeLinejoin="round"
          />

          {/* Right-half architectural emerald-cyan glass facet */}
          <path
            d="M 32 6.2 L 32 56.8 C 48.9 44.5, 51.8 29.2, 51.8 13.8 C 45.4 12.8, 38.4 10.5, 32 6.2 Z"
            fill={`url(#${uid}-shield-right)`}
          />

          {/* Inner frosted bevel highlight (full detail only) */}
          {!isCompact && (
            <path
              d="M 32 7.9 C 26 11.7, 19.4 13.9, 13.4 14.9 C 13.4 29.1, 16.2 43.1, 32 54.6 C 47.8 43.1, 50.6 29.1, 50.6 14.9 C 44.6 13.9, 38 11.7, 32 7.9 Z"
              stroke="#ffffff"
              strokeOpacity="0.1"
              strokeWidth="0.85"
              fill="none"
            />
          )}

          {/* Central international globe wireframe */}
          <g
            stroke={`url(#${uid}-globe)`}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          >
            <circle cx="32" cy="22.8" r="6.7" strokeWidth={isCompact ? "1.55" : "1.05"} />
            <ellipse
              cx="32"
              cy="22.8"
              rx="3.35"
              ry="6.7"
              strokeWidth={isCompact ? "1.25" : "0.85"}
            />
            <line
              x1="25.3"
              y1="22.8"
              x2="38.7"
              y2="22.8"
              strokeWidth={isCompact ? "1.25" : "0.85"}
            />
            {!isCompact && (
              <>
                <line x1="32" y1="16.1" x2="32" y2="29.5" strokeWidth="0.78" strokeOpacity="0.85" />
                <path d="M 26.2 19.3 Q 32 20.8, 37.8 19.3" strokeWidth="0.78" strokeOpacity="0.8" />
                <path d="M 26.2 26.3 Q 32 24.8, 37.8 26.3" strokeWidth="0.78" strokeOpacity="0.8" />
              </>
            )}
          </g>

          {/* Sculptural V Ribbon — Left frosted silver-glass arm */}
          <path
            d="M 7.8 13.2 L 17.2 13.2 L 32 42.6 L 32 58.2 Q 30.2 58.2, 29 55.6 Z"
            fill={`url(#${uid}-v-left)`}
          />

          {/* Sculptural V Ribbon — Right luminous emerald-cyan arm */}
          <path
            d="M 56.2 13.2 L 46.8 13.2 L 32 42.6 L 32 58.2 Q 33.8 58.2, 35 55.6 Z"
            fill={`url(#${uid}-v-right)`}
          />

          {/* Specular bevel highlights for crisp faceted depth */}
          <path
            d="M 17.2 13.2 L 32 42.6 L 46.8 13.2"
            stroke={`url(#${uid}-v-edge)`}
            strokeWidth={isCompact ? "1.05" : "0.88"}
            strokeLinejoin="round"
            fill="none"
          />
          {!isCompact && (
            <>
              <line
                x1="8.1"
                y1="13.55"
                x2="17"
                y2="13.55"
                stroke="#ffffff"
                strokeOpacity="0.72"
                strokeWidth="0.7"
                strokeLinecap="butt"
              />
              <line
                x1="47"
                y1="13.55"
                x2="55.9"
                y2="13.55"
                stroke="#ecfeff"
                strokeOpacity="0.88"
                strokeWidth="0.75"
                strokeLinecap="butt"
              />
              <line
                x1="32"
                y1="42.8"
                x2="32"
                y2="57.9"
                stroke="#042f2e"
                strokeOpacity="0.4"
                strokeWidth="0.8"
              />
            </>
          )}
        </>
      )}
    </svg>
  );

  if (!container) return svg;

  return (
    <span
      style={{ width: size, height: size }}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-emerald-400/35 bg-gradient-to-br from-[#0e1b30] via-[#0a1324] to-[#07111e] shadow-[0_10px_28px_-10px_rgba(16,185,129,0.45)] ring-1 ring-inset ring-white/10 ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-2 -top-2 h-7 w-7 rounded-full bg-emerald-400/25 blur-md"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-2 -right-2 h-7 w-7 rounded-full bg-cyan-400/25 blur-md"
      />
      <span className="relative z-10">{svg}</span>
    </span>
  );
}

export interface VeroPassWordmarkProps {
  as?: "h1" | "span" | "div";
  size?: "sm" | "md" | "lg";
  tone?: "gradient" | "solid";
  className?: string;
}

const WORDMARK_SIZE_CLASSES = {
  sm: "text-base",
  md: "text-2xl",
  lg: "text-3xl sm:text-4xl",
} as const;

export function VeroPassWordmark({
  as = "span",
  size = "md",
  tone = "gradient",
  className = "",
}: VeroPassWordmarkProps) {
  const Tag = as;

  return (
    <Tag
      className={`font-display font-bold tracking-[-0.03em] text-white ${WORDMARK_SIZE_CLASSES[size]} ${className}`.trim()}
    >
      Vero
      {tone === "gradient" ? (
        <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent">
          Pass
        </span>
      ) : (
        "Pass"
      )}
    </Tag>
  );
}
