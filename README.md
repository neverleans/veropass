<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/veropass-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/veropass-logo-light.svg" />
    <img alt="VeroPass — International Investor Onboarding in 5 Minutes" src="./public/brand/veropass-logo-dark.svg" width="380" />
  </picture>
</p>

<p align="center">
  <a href="https://veropass.vercel.app/"><img alt="Live Demo" src="https://img.shields.io/badge/Live%20Demo-veropass.vercel.app-10b981?style=flat-square" /></a>
  <img alt="HackLab Glina 2026" src="https://img.shields.io/badge/HackLab%20Glina%202026-Challenge%2004-06b6d4?style=flat-square" />
  <img alt="License MIT" src="https://img.shields.io/badge/License-MIT%20(40%2F40%20Permissive)-22c55e?style=flat-square" />
  <img alt="Tests" src="https://img.shields.io/badge/Vitest%2033%2F33%20%7C%20Playwright%208%2F8-passing-10b981?style=flat-square" />
  <img alt="Bilingual" src="https://img.shields.io/badge/i18n-PT--BR%20%7C%20EN-6366f1?style=flat-square" />
</p>

<p align="center">
  <img alt="VeroPass Cover — Onboarding Internacional em 5 Minutos" src="./public/brand/veropass-og.jpg" width="820" />
</p>

# VeroPass — International Investor Onboarding in 5 Minutes

> **Live Demo (Zero Login · Zero Install · 1-Click Synthetic Profiles):** **[https://veropass.vercel.app/](https://veropass.vercel.app/)**  
> **HackLab Glina 2026 · Desafio 04 (`04 · Onboarding em 5 minutos`)** · Built by **Lucas Ventavele Ribeiro** · MIT License

### Executive Summary (EN)
Cross-border investment onboarding routinely takes days or weeks and loses half of first-time investors midway due to English legal jargon (`W-8BEN`, `UBO`, `FATCA/CRS`), opaque document rejections that erase form progress, and repeated KYC uploads across every financial counterparty.

**VeroPass** compresses onboarding to **under 5 minutes (6 minimalist steps)** with side-by-side plain-language explanations of verbatim English clauses, real in-browser `Tesseract.js` OCR, zero-data-loss document recovery (`v1 → v2`), and structured mismatch clarification—while giving compliance teams a **Case Queue**, an **Intelligent Document Vault** with natural-language search and server-side **HMAC-SHA256 + Anti-IDOR** enforcement, a **4-Agent PAUSE Compliance Orchestrator** with clickable evidence dossiers and mandatory **Human-in-the-Loop** sign-off, and a reusable **Zero-PII `SD-JWT` Verifiable Passport** (`Ed25519`) that lets one verified investor prove eligibility across 3 international *Digital Wealth* counterparties (U.S. Custodian, Offshore Asset Manager, and MFO/Advisor) without exposing tax ID, name, or address.

### Resumo Executivo (PT-BR)
O **VeroPass** transforma o onboarding internacional em uma jornada de **menos de 5 minutos (6 etapas minimalistas)** com explicação simples ao lado das cláusulas originais em inglês, OCR real no navegador (`Tesseract.js`), recuperação sem perda de dados (`v1 → v2`) e justificativa de divergência — integrado a uma **Fila de Casos**, **Cofre de Documentos** com busca em linguagem natural e blindagem real **HMAC-SHA256 / Anti-IDOR**, **Orquestrador Multiagente PAUSE (4 subagentes)** com dossiês clicáveis e decisão humana obrigatória auditada em **SHA-256 encadeado**, e um **Passaporte Zero-PII (`SD-JWT` Ed25519)** reutilizável entre 3 contrapartes internacionais (*Digital Wealth — dias em vez de meses*).

---

## Try It in 60 Seconds (1-Click Synthetic Demo)

Open **[https://veropass.vercel.app/](https://veropass.vercel.app/)** — no sign-up or installation required. Switch between 3 synthetic `FICTÍCIO` profiles in the bottom-left profile selector (or in **Case Queue**), toggle **PT-BR / EN** and **Dark / Light** mode at any time:

| Synthetic Profile | Scenario | What to Test in 1 Click |
| :--- | :--- | :--- |
| **`TESTE-001`** — Mariana Costa Silva | **Happy path (< 5 min)** | Complete 6-step onboarding, inspect automated vs. human checks, approve in *Case Review*, verify **Zero-PII Ed25519 SD-JWT** & **3-Counterparty Digital Wealth** sharing. |
| **`TESTE-002`** — Carlos Eduardo Mendes | **Cropped bill (`v1 → v2`)** | See actionable banner in *Onboarding* and *Status*, re-upload complete `v2` without losing any form fields, reload (`F5`) to verify serverless persistence, inspect `v1 → v2` in *Document Vault*, and trigger live **Anti-IDOR (`403`)** + **Forged Token (`401`)**. |
| **`TESTE-003`** — Roberto Almeida Prado | **RJ × MG mismatch + PEP homonym** | Submit a structured address explanation on Step 3 (`two_residences` / `moved_recently`), inspect the **4-Subagent PAUSE** opinion + clickable `/api/sources/pep-2024-roberto-prado` dossier, and record an auditable human sign-off (`SHA-256` hash chain). |

---

## Architecture — 4 Clean DDD Bounded Contexts (Anti–Big Ball of Mud)

VeroPass separates domain rules, security boundaries, and infrastructure adapters into 4 explicit Domain-Driven Design bounded contexts, with zero circular dependencies and stateless HMAC-signed serverless sync for Vercel production:

```mermaid
flowchart LR
  subgraph UI["Minimalist App Shell (PT-BR / EN · Dark / Light)"]
    INV["Investor Views\nOnboarding · Status · Passport"]
    COMP["Compliance Views\nCase Queue · Case Review · Vault"]
  end

  subgraph SEC["Server-Side Security & Serverless Sync"]
    AUTH["HMAC-SHA256 Actor Tokens\n401 Tampered · 403 Anti-IDOR"]
    SYNC["Brotli Delta State Header\nx-veropass-state (HMAC-SHA256)"]
  end

  subgraph DDD["Domain Layer (4 Bounded Contexts)"]
    BC1["1. Onboarding Context\nMod-11 CPF · CEP · 18+ · Glossary\nDivergence & Resubmission"]
    BC2["2. Document Vault Context\nTesseract.js OCR · v1->v2 History\nNL Search + Honest Abstention"]
    BC3["3. Compliance Agent (PAUSE)\n4 Specialist Sub-Agents\n/api/sources/[id] · SHA-256 Log"]
    BC4["4. Zero-PII Credentials\nEd25519 vc+sd-jwt · Revocation\n3 Counterparties · Solidity MIT"]
  end

  INV --> AUTH
  COMP --> AUTH
  AUTH --> SYNC
  SYNC --> BC1
  SYNC --> BC2
  BC2 --> BC3
  BC1 --> BC3
  BC3 -->|"Mandatory Human Sign-Off"| BC4
```

### Repository Structure

```text
src/
├── domain/
│   ├── onboarding/         # State machine, Mod-11 CPF / CEP / 18+ validators, FICTÍCIO profiles, bilingual glossary
│   ├── vault/              # Document classification, v1->v2 immutable versioning, expiration checklist, NL search, RBAC
│   ├── compliance-agent/   # Dynamic 4-agent PAUSE orchestrator, queryable synthetic public sources, SHA-256 audit chain
│   └── credentials/        # RFC-aligned Ed25519 SD-JWT selective disclosure + 3-counterparty Digital Wealth verifier
├── infrastructure/
│   ├── browser-ocr.ts      # Honest in-browser Tesseract.js (Apache-2.0) OCR (never fabricates fields on illegible images)
│   ├── llm-adapter.ts      # Optional Gemini / OpenAI adapter with Zero-SPOF deterministic fallback
│   ├── session-token.ts    # Server-signed HMAC-SHA256 actor tokens (role + profileId binding)
│   ├── serverless-state.ts # Brotli delta-encoded, HMAC-SHA256 signed stateless session sync across Vercel Lambdas
│   ├── demo-store.ts       # Volatile session store + os.tmpdir() snapshots + instant wipe
│   └── onchain-anchor.ts   # Native Base Sepolia JSON-RPC inspector + EligibilityRegistry.sol reader
├── components/
│   ├── shell/              # 2-persona minimalist sidebar/mobile nav, theme toggle, Reset alertdialog
│   ├── onboarding/         # 6-step flow, Capture Modal (File/OCR + Phone QR), Finish Later modal, Checks rail
│   ├── StatusView.tsx      # Investor application timeline, analyst requests & live notifications
│   ├── CaseQueueView.tsx   # Risk/wait-sorted compliance queue with keyboard-roving filters
│   ├── AnalystConsole.tsx  # Tabbed review (Evidence / Agent run / Audit) + sticky human decision rail
│   ├── VaultWorkspace.tsx  # Grounded NL search, collapsible version table, live 403/401 proofs
│   ├── ZeroPiiPassport.tsx # Obsidian Digital Passport card, Ed25519 selective disclosure & Solidity viewer
│   └── MultiCounterpartySimulator.tsx # Reusable 3-counterparty Digital Wealth verification
├── messages/               # 100% symmetric pt.json & en.json (enforced by automated tests)
contracts/
└── EligibilityRegistry.sol # Minimal Zero-PII on-chain commitment registry (MIT)
```

---

## Verifiable Engineering Proof Matrix (PRs #1 – #13)

| Capability | Verification / Evidence | Source |
| :--- | :--- | :--- |
| **6-Step Onboarding (< 5 min)** | Active vs. wait timers, progressive mobile split (`Field 1 of 3`), auto-save, `Finish later` audited link, `Save & return to review`. | `src/components/OnboardingFlow.tsx` |
| **Honest Browser OCR + Test Samples** | `tesseract.js` (`Apache-2.0`) inside Capture Modal with downloadable `/samples/FICTICIO-comprovante-*.png` — never fabricates fields on cropped images. | `src/infrastructure/browser-ocr.ts` |
| **Divergence & Analyst Resubmission Loop** | Investor explains `RJ × MG` mismatch → injected into `DocumentCrossCheckAgent`; Analyst sends targeted document request → appears live in *Status* & Step 3 and auto-resolves on clean upload. | `src/app/api/onboarding/[profileId]/route.ts`, `src/app/api/compliance/[profileId]/decision/route.ts` |
| **Server-Side Security (HMAC + Anti-IDOR)** | Live buttons prove `HTTP 403 IDOR_FORBIDDEN` (`TESTE-002` → `TESTE-001` vault) and `HTTP 401 TAMPERED_TOKEN` (tampered HMAC signature), both logged to SHA-256 chain. | `src/infrastructure/session-token.ts`, `src/app/api/vault/[profileId]/route.ts` |
| **4-Subagent PAUSE Orchestrator** | Dynamically runs `DocumentCrossCheckAgent`, `SanctionsPepAgent`, `CorporateRegistryAgent`, and `AdverseMediaAgent` against live form/vault/sources with clickable `/api/sources/[id]` dossiers. | `src/domain/compliance-agent/agent.ts`, `src/app/api/sources/[id]/route.ts` |
| **Immutable Audit Chain & Revocation** | Append-only SHA-256 hash-chained log (`verifyAuditChain`), consolidated resubmission audit events, immediate `SD_JWT_CREDENTIAL_REVOKED`, explicit revoked Passport UI state, and `revokeEligibility()` in `EligibilityRegistry.sol`. | `src/domain/compliance-agent/audit-log.ts`, `contracts/EligibilityRegistry.sol` |
| **Zero-PII SD-JWT + 3 Digital Wealth Counterparties** | Real `Ed25519` (`EdDSA`) `vc+sd-jwt` selective disclosure (`piiExposed: false`) verified independently across Custodian, Offshore Fund & MFO (`zeroPiiAcrossAll: true`) + `EligibilityRegistry.sol` (MIT). | `src/domain/credentials/sd-jwt.ts`, `src/domain/credentials/counterparties.ts`, `contracts/EligibilityRegistry.sol` |
| **Stateless Vercel Serverless Persistence** | Brotli delta-compressed `x-veropass-state` signed with HMAC-SHA256 keeps approvals, SD-JWTs, `v1 → v2` uploads, and `F5` reloads consistent across independent cold-start Lambda containers. | `src/infrastructure/serverless-state.ts`, `tests/serverless-state-sync.test.ts` |
| **Strict PT-BR / EN Parity & W3C WAI** | Automated leaf-key parity & zero-Portuguese-leakage tests across all 6 screens, keyboard-roving tabs/listboxes, skip-to-content link, and zero overflow at `390×844`. | `tests/i18n-and-queue.test.ts`, `e2e/veropass.spec.ts` |
| **100% Permissive License Compliance** | Full transitive `pnpm` production dependency tree audit (`40/40` active runtime packages MIT / Apache-2.0 / ISC / BSD; `images.unoptimized = true` avoids LGPL `sharp`). | `scripts/audit-licenses.mjs`, `next.config.ts` |

---

## Validation & Automated Quality Gates

Every pull request is gated by automated checks (GitHub Actions CI + local verification):

```bash
pnpm audit:licenses   # 40/40 active runtime packages 100% permissive (zero GPL/LGPL/AGPL)
pnpm typecheck        # Strict TypeScript 5.9 (0 errors)
pnpm test             # 10 Vitest suites / 33 unit, security, i18n & serverless cold-start tests
pnpm build            # Optimized Next.js 15 production build (152 kB First Load JS)
pnpm test:e2e         # 8 Playwright Chromium E2E flows (desktop + 390x844 mobile + EN parity + portals)
```

### Live Production Verification (`https://veropass.vercel.app/`)
- **Serverless Cross-Lambda E2E:** Verified live on Vercel production — `TESTE-002` `v1 → v2` upload persisted across full page reload (`F5`), `TESTE-003` approval on `/api/compliance/.../decision` seamlessly verified `Ed25519` `SD-JWT`, full `EligibilityRegistry.sol`, and `3/3` counterparties across distinct serverless lambdas (`0` console errors).
- **Live Security Proofs:** Confirmed simultaneous side-by-side `HTTP 403 IDOR_FORBIDDEN` and `HTTP 401 TAMPERED_TOKEN` on production endpoints.
- **Automated 5-Persona Cognitive Walkthrough (PR #12):** Executed 115 live browser steps on production across 5 synthetic evaluator personas (mobile beginner, cropped-doc recovery in Light mode, senior compliance analyst, security engineer, and non-Portuguese-speaking EN judge), catching and resolving viewport modal clipping via `ModalPortal`, dynamic EN PT-BR leaks, queue count syncing, audit consolidation, and explicit post-refusal revocation state.
- **Real Human User Validation (`3` Portuguese-Speaking Testers → PR #13):** Tested `https://veropass.vercel.app/` with **3 real users** in PT-BR. All 3 reported that the 6-step flow, plain-Portuguese explanations of English terms, and document recovery were **simple and easy to understand**, while catching a real usability friction: the `"Tempo ativo"` timer opened at `~01:55` (simulated pre-filled baseline of `TESTE-001`), making it hard to time a fresh run from scratch. Closed the loop in **PR #13** by labeling pre-filled demo time explicitly and adding a 1-click **"Cronometrar do zero (00:00)" / "Time from 00:00"** button that resets the timer and starts at Step 1.

---

## Local Development & Vercel Deployment

### Run Locally
```bash
pnpm install
pnpm dev
```
Open `http://localhost:3000` — zero configuration required.

### Optional Production Environment Variables (Vercel)
VeroPass runs 100% out-of-the-box with zero API keys (Zero-SPOF deterministic mode). For hardened production deployments on Vercel, generate fresh signing keys in one command:

```bash
node scripts/gen-vercel-env.mjs
```

See [`.env.example`](.env.example) for all optional settings (`VEROPASS_SESSION_SECRET`, `VEROPASS_ISSUER_PRIVATE_JWK`, `NEXT_PUBLIC_APP_URL`, `GEMINI_API_KEY` / `OPENAI_API_KEY`, and `NEXT_PUBLIC_ELIGIBILITY_REGISTRY_ADDRESS`).

---

## Privacy, Synthetic Data & PAUSE Governance

- All profiles (`TESTE-001`, `TESTE-002`, `TESTE-003`), public screening records (`/api/sources/[id]`), and downloadable PNG samples are **100% synthetic (`FICTÍCIO`)**. Never upload real personal documents.
- VeroPass follows the **PAUSE** principle: AI prepares evidence and surfaces explicit uncertainties, **never** makes final compliance decisions or gives investment advice; human analyst sign-off is always required and hash-chained in SHA-256.
- All session data is volatile and isolated per browser session — click the reset icon in the navigation bar at any time to permanently wipe and restore clean demo profiles.

## License

Released under the [MIT License](LICENSE).
