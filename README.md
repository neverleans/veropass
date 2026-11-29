<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/veropass-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/veropass-logo-light.svg" />
    <img alt="VeroPass — Onboarding Internacional em 5 Minutos" src="./public/brand/veropass-logo-dark.svg" width="420" />
  </picture>
</p>

# VeroPass — International Investor Onboarding in 5 Minutes

> **HackLab Glina 2026 · Desafio 04 (`Onboarding em 5 minutos`)**  
> Built by **Lucas Ventavele Ribeiro** · MIT License · 100% Permissive Dependencies

**Executive Summary (EN):**  
VeroPass redesigns cross-border investment onboarding so a first-time investor completes KYC in under 5 minutes (≤ 6 steps), understands every English legal clause via a side-by-side Portuguese glossary, and recovers from rejected documents without re-entering data—while giving compliance analysts a Document Vault with OCR/natural-language search, an autonomous Human-in-the-Loop (PAUSE) Risk Opinion Agent with SHA-256 hash-chained audit logs, server-side anti-IDOR protection, and a Zero-PII `SD-JWT` Verifiable Credential.

---

## Architecture (4 Clean Bounded Contexts — DDD)

```text
src/
├── domain/
│   ├── onboarding/         # State machine, CPF/CEP/age validators, synthetic FICTÍCIO profiles, legal glossary
│   ├── vault/              # Document classification, OCR extraction, v1→v2 versioning, NL search, RBAC/anti-IDOR
│   ├── compliance-agent/   # Fictitious public-source checks, PAUSE uncertainties, HITL decision, SHA-256 audit chain
│   └── credentials/        # Real Ed25519 SD-JWT selective disclosure + Zero-PII EligibilityRegistry.sol (MIT)
├── infrastructure/         # Server-side session store, deterministic fallback, demo data erasure
├── app/
│   ├── api/                # Protected route handlers enforcing server-side authorization (403 on cross-profile IDOR)
│   └── page.tsx            # Bilingual PT-BR / EN agency-craft web application (zero login required)
├── messages/               # Clean pt.json and en.json i18n dictionaries
└── contracts/              # Optional Zero-PII EligibilityRegistry.sol (~35 lines, MIT)
```

## Quick Start

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000` — no account creation required. Use the top **1-Click Demo Bar** (`TESTE-001`, `TESTE-002`, `TESTE-003`) to test every path (happy path, cropped-document recovery `v1 → v2`, and PEP/divergence Human-in-the-Loop review + `SD-JWT` Zero-PII credential).

## Quality, Security, E2E & License Verification

```bash
pnpm audit:licenses   # Blocks any GPL / LGPL / AGPL production dependency (100% MIT / Apache-2.0 / ISC)
pnpm typecheck        # Strict TypeScript check
pnpm test             # 19 unit & server-side security tests (anti-IDOR 403, audit chain, Ed25519 SD-JWT, OCR/LLM fallback)
pnpm build            # Production Next.js build
pnpm test:e2e         # Playwright E2E (3 profiles, v1->v2 F5 reload, Anti-IDOR, keyboard W3C WAI & mobile 390x844)
```

## Optional Live Integrations (Zero-SPOF Fallback Built-In)

See [`.env.example`](.env.example). The app runs 100% out-of-the-box with zero API keys required (deterministic verified mode), and automatically activates:
- **In-Browser OCR (`tesseract.js`, Apache-2.0)** when uploading real synthetic image documents (`JPG`/`PNG`/`WebP`) with editable investor confirmation;
- **LLM Enrichment (`GEMINI_API_KEY` or `OPENAI_API_KEY`)** for the Compliance Agent and Natural-Language Vault Search, silently falling back to the verified deterministic engine if keys are unset or rate-limited;
- **Base Sepolia On-Chain Bridge (`NEXT_PUBLIC_ELIGIBILITY_REGISTRY_ADDRESS`)** reading live contract deployment status for `contracts/EligibilityRegistry.sol` (`MIT`, Zero-PII).

## Synthetic Data & Privacy Transparency

- All profiles (`TESTE-001`, `TESTE-002`, `TESTE-003`), public compliance sources, and document previews are **100% synthetic and explicitly marked `FICTÍCIO`**.
- Volunteers testing the public demo should **never** upload real personal documents.
- Demo state lives strictly in volatile server memory scoped by demo session and can be permanently wiped at any moment using the **"Apagar dados da demonstração / Delete demo data"** button.

## Brand Identity & Assets

Official vector and raster assets matching the HackLab Glina 2026 submission cover live in `public/brand/` and `src/app/`:

- **Palette:** Obsidian `#080E1A`, Surface `#0D1628`, Emerald `#10B981`, Teal `#14B8A6`, Cyan `#06B6D4`, Ice Slate `#E2E8F0`
- **Typography:** Display `Clash Display` · UI `Satoshi` · Technical/Hashes `JetBrains Mono`
- **Brand Kit:** `public/brand/veropass-mark.svg`, `public/brand/veropass-icon.svg`, `public/brand/veropass-logo-dark.svg`, `public/brand/veropass-logo-light.svg`, `public/brand/icon-192.png`, `public/brand/icon-512.png`, `public/brand/veropass-og.jpg`
- **App Icons & Metadata:** `src/app/icon.svg`, `src/app/favicon.ico`, `src/app/apple-icon.png`, `src/app/manifest.ts` (regenerable via `node scripts/generate-brand-icons.mjs`)
