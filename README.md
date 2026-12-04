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
  <img alt="Tests" src="https://img.shields.io/badge/Vitest%2045%2F45%20%7C%20Playwright%2011%2F11-passing-10b981?style=flat-square" />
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

**VeroPass** compresses onboarding to **under 5 minutes (6 minimalist WCAG AA steps)** with progress tracking & dynamic remaining time, a **Data & Document Matrix**, side-by-side plain-language explanations of verbatim English clauses, real **ViaCEP** postal-code autofill (with offline fallback), in-browser `Tesseract.js` OCR with local thumbnail preview, zero-data-loss document recovery (`v1 → v2`), functional URL resume links, and on-demand **Fresh Onboarding from Scratch (`TESTE-004`)**—while giving compliance teams an executive **Case Queue** (4 KPIs + live search + SLA highlights), an **Intelligent Document Vault** with grounded natural-language search and server-side **HMAC-SHA256 + Anti-IDOR** enforcement, a **4-Agent PAUSE Compliance Orchestrator** with **Automated vs. Human Review** separation, inline document previews, JSON/PDF dossier export, and mandatory **Human-in-the-Loop** sign-off, plus a reusable **Zero-PII `SD-JWT` Verifiable Passport** (`Ed25519`) with an **ISO/IEC 18004 SVG QR Code**, live **Cryptographic Tamper Test** (signature & `_sd` disclosure negative proofs), and **3-Counterparty Digital Wealth** verification without exposing tax ID, name, or address.

### Resumo Executivo (PT-BR)
O **VeroPass** transforma o onboarding internacional em uma jornada de **menos de 5 minutos (6 etapas minimalistas com contraste total WCAG AA Dark/Light)** com barra de progresso, tempo estimado restante, **Matriz de Dados & Documentos**, busca real **ViaCEP** (+ fallback offline), explicação simples ao lado das cláusulas originais em inglês, OCR real no navegador (`Tesseract.js`) com miniatura local, recuperação sem perda (`v1 → v2`), link funcional de retomada e **`+ Novo Cadastro do Zero (TESTE-004)`** — integrado a uma **Fila de Casos Executiva (4 KPIs + busca)**, **Cofre de Documentos** com busca NL expandida e blindagem **HMAC-SHA256 / Anti-IDOR**, **Orquestrador Multiagente PAUSE (4 subagentes)** com separação **Automático vs. Revisão Humana**, previews inline, **Exportar Dossiê (JSON/PDF)** e decisão humana auditada em **SHA-256 encadeado**, além do **Passaporte Zero-PII (`SD-JWT` Ed25519)** com **QR Code ISO 18004**, **Prova Negativa de Adulteração (Tamper Test)** e compartilhamento entre 3 contrapartes internacionais (*Digital Wealth — dias em vez de meses*).

---

## Try It in 60 Seconds (1-Click Scenario Bar + Blank Onboarding)

Open **[https://veropass.vercel.app/](https://veropass.vercel.app/)** — no sign-up or installation required. Switch scenarios in the top **1-Click Scenario Bar** (or sidebar / **Case Queue**), and toggle **PT-BR / EN** and **Dark / Light (WCAG AA)** at any time:

| Synthetic Profile | Scenario | What to Test in 1 Click |
| :--- | :--- | :--- |
| **`TESTE-001`** — Mariana Costa Silva | **Happy path (< 5 min)** | Inspect progress bar & **Data & Document Matrix**, test resume URL (`/?profile=TESTE-001&step=4`), approve in *Case Review*, verify **Zero-PII Ed25519 SD-JWT**, **ISO 18004 QR Code**, **Tamper Test** (signature & `_sd` rejection), and **3-Counterparty Digital Wealth** sharing. |
| **`TESTE-002`** — Carlos Eduardo Mendes | **Cropped bill (`v1 → v2`)** | Click **"Reenviar agora"** on *Status* to jump straight to Step 3, re-upload complete `v2` (or run local OCR with downloadable PNG samples + local thumbnail), reload (`F5`) to verify serverless persistence, inspect `v1 → v2` in *Document Vault*, and trigger live **Anti-IDOR (`403`)** + **Forged Token (`401`)**. |
| **`TESTE-003`** — Roberto Almeida Prado | **RJ × MG mismatch + PEP homonym** | Submit a structured address explanation on Step 3 (linked to dedicated dossier `/api/sources/investor-divergence-explanation`), inspect KPIs & `2h 14min` SLA highlight in *Case Queue*, inspect **Automated vs. Human Review**, inline doc previews, **Export Dossier (JSON/PDF)**, and **4-Subagent PAUSE** trace with SHA-256 audit chain. |
| **`TESTE-004`** — *On-demand blank case* | **+ New Onboarding from Scratch** | Click **`+ Novo Cadastro do Zero`** to test live Mod-11 CPF validation, real **ViaCEP** postal-code lookup (+ offline cache), step-validation guards, local OCR, and end-to-end compliance sign-off without polluting the default 3-case queue. |

---

## Architecture — 4 Clean DDD Bounded Contexts (Anti–Big Ball of Mud)

VeroPass separates domain rules, security boundaries, and infrastructure adapters into 4 explicit Domain-Driven Design bounded contexts, with zero circular dependencies and stateless HMAC-signed serverless sync for Vercel production:

```mermaid
flowchart LR
  subgraph UI["Minimalist App Shell (PT-BR / EN · WCAG AA Dark / Light)"]
    INV["Investor Views\nOnboarding · Status · Passport"]
    COMP["Compliance Views\nCase Queue · Case Review · Vault"]
  end

  subgraph SEC["Server-Side Security & Serverless Sync"]
    AUTH["HMAC-SHA256 Actor Tokens\n401 Tampered · 403 Anti-IDOR"]
    SYNC["Brotli Delta State Header\nx-veropass-state (HMAC-SHA256)"]
  end

  subgraph DDD["Domain Layer (4 Bounded Contexts)"]
    BC1["1. Onboarding Context\nMod-11 CPF · ViaCEP · 18+ · Matrix\nGlossary · Divergence · TESTE-004"]
    BC2["2. Document Vault Context\nTesseract.js OCR · Local Thumbs\nv1->v2 · Expanded NL + Abstention"]
    BC3["3. Compliance Agent (PAUSE)\n4 Sub-Agents · Auto vs. Human\n/api/sources/[id] · Anchored SHA-256"]
    BC4["4. Zero-PII Credentials\nEd25519 vc+sd-jwt · Tamper Proof\nISO 18004 QR · 3 Counterparties · MIT Sol"]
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
│   ├── onboarding/         # State machine, Mod-11 CPF / CEP / 18+ validators, FICTÍCIO + blank TESTE-004, glossary
│   ├── vault/              # Category-aware v1->v2 immutable versioning, live expiration checklist, expanded NL search, RBAC
│   ├── compliance-agent/   # Dynamic 4-agent PAUSE orchestrator, queryable synthetic dossiers, anchored SHA-256 audit chain
│   └── credentials/        # RFC-aligned Ed25519 SD-JWT selective disclosure, ISO 18004 QR generator, 3-counterparty verifier
├── infrastructure/
│   ├── browser-ocr.ts      # Honest in-browser Tesseract.js (Apache-2.0) OCR (never fabricates fields on illegible images)
│   ├── local-doc-preview.ts# Client-only sessionStorage thumbnail store (never serialized into x-veropass-state)
│   ├── llm-adapter.ts      # Optional Gemini 2.5 Flash / OpenAI grounded adapter with Zero-SPOF deterministic fallback
│   ├── session-token.ts    # Server-signed HMAC-SHA256 actor tokens (role + profileId binding)
│   ├── serverless-state.ts # Brotli delta-encoded, HMAC-SHA256 signed stateless session sync + audit chain anchor
│   ├── demo-store.ts       # Volatile session store + auto SD-JWT revocation + on-demand TESTE-004 factory
│   └── onchain-anchor.ts   # Native Base Sepolia JSON-RPC inspector + EligibilityRegistry.sol reader
├── components/
│   ├── shell/              # 2-persona sidebar/mobile nav, WCAG AA theme toggle, Reset alertdialog
│   ├── onboarding/         # 6-step flow, progress/matrix modal, ViaCEP step, OCR Capture Modal, URL Resume modal
│   ├── StatusView.tsx      # Investor timeline (distinct Check/X icons), direct Step-3 recovery & notifications
│   ├── CaseQueueView.tsx   # 4 Executive KPIs, text search, risk/wait-sorted queue with SLA highlight
│   ├── AnalystConsole.tsx  # Auto vs. Human separation, inline doc previews, JSON/PDF Dossier export, PAUSE decision rail
│   ├── VaultWorkspace.tsx  # Grounded NL search, collapsible version table, live 403/401 proofs
│   ├── ZeroPiiPassport.tsx # Obsidian Passport card, ISO 18004 QR Code, Copy SD-JWT, Ed25519 & _sd Tamper Tests
│   └── MultiCounterpartySimulator.tsx # Reusable 3-counterparty Digital Wealth verification
├── messages/               # 100% symmetric pt.json & en.json (enforced by automated tests)
contracts/
└── EligibilityRegistry.sol # Minimal Zero-PII on-chain commitment registry (MIT)
```

---

## Third-Party Production Dependencies & Permissive Licenses (Edital Items 9.2(vi) & 9.5)

VeroPass itself is released under the **MIT License**. Running `pnpm audit:licenses` inspects the entire transitive production dependency graph (`40/40` active runtime packages **100% permissive**, zero `GPL/LGPL/AGPL/SSPL`; Next.js's optional `@img/sharp` binary is disabled at runtime via `images: { unoptimized: true }` in `next.config.ts`).

| Direct Production Package | Resolved Version | License | Role in VeroPass |
| :--- | :--- | :--- | :--- |
| `next` | `15.5.29` | **MIT** | Full-stack App Router web framework & API route handlers |
| `react` | `19.3.1` | **MIT** | Declarative UI component engine |
| `react-dom` | `19.3.1` | **MIT** | DOM renderer & viewport-safe `createPortal` modals |
| `jose` | `6.2.18` | **MIT** | RFC-aligned `Ed25519` (`EdDSA`) signing & `SD-JWT` verification |
| `zod` | `3.25.76` | **MIT** | Strict schema validation for API payloads & optional LLM JSON outputs |
| `lucide-react` | `0.475.0` | **ISC** | Accessible vector iconography |
| `tesseract.js` | `7.0.0` | **Apache-2.0** | Local client-side OCR executed strictly inside the browser |

*Active transitive license distribution (`40` packages): `MIT` (23), `Apache-2.0` (10), `ISC` (3), `BSD-2-Clause` (1), `BSD-3-Clause` (1), `0BSD` (1), `CC-BY-4.0` (1).*

---

## Validation & Automated Quality Gates (56 Passing Tests)

Every change is verified against all 5 automated gates:

```bash
pnpm audit:licenses   # 40/40 active runtime packages 100% permissive (zero GPL/LGPL/AGPL)
pnpm typecheck        # Strict TypeScript 5.8 (0 errors)
pnpm test             # 11 Vitest suites / 45 unit, security, LLM-mock, i18n, QR, tamper & serverless tests
pnpm build            # Optimized Next.js 15 production build
pnpm test:e2e         # 11 Playwright Chromium E2E flows (full TESTE-004 + ViaCEP + PNG OCR thumb, WCAG AA Dark/Light, mobile 390x844, EN parity, tamper tests)
```

### Real Human User Validation & Production Audits
- **Automated 5-Persona Cognitive Walkthrough (`115` live steps):** Caught and resolved viewport modal clipping (`ModalPortal`), dynamic EN PT-BR leaks, queue badge syncing, consolidated resubmission audits, and explicit post-refusal Passport revocation UI + `revokeEligibility()` in Solidity.
- **Real Human User Validation (`3` Portuguese-Speaking Testers):** All 3 confirmed the 6-step flow, plain-language English term explanations, and document recovery were clear and intuitive, while surfacing pre-filled timer friction — resolved with the 1-click **"Cronometrar do zero (00:00)"** reset button and expanded with **`+ Novo Cadastro do Zero (TESTE-004)`**.

---

## Known Limitations & Privacy Scope (Edital Item 9.2(vi))

- **100% Synthetic Data (`FICTÍCIO`):** All demo profiles (`TESTE-001`..`TESTE-003`), public screening dossiers (`/api/sources/[id]`), downloadable PNG samples, and synthetic wallet addresses are fictional. This prototype does **not** query live government tax registries, credit bureaus, or live OFAC lists, nor does it perform biometric liveness or live email-inbox ownership verification.
- **Volatile Session-Scoped State:** To keep the public demo instant with zero real PII collection, session state is stored in volatile memory / `os.tmpdir()` snapshots synced across Vercel lambdas via HMAC-signed `x-veropass-state` headers and can be permanently wiped via the sidebar reset button. Local OCR image thumbnails remain strictly in browser `sessionStorage`.
- **Live On-Chain Anchor (Base Sepolia) & LLM (Zero-SPOF):** `contracts/EligibilityRegistry.sol` (MIT) is deployed and verified on Base Sepolia at [`0x64b808959264a75F88742847598f2F134935057a`](https://sepolia.basescan.org/address/0x64b808959264a75F88742847598f2F134935057a) (verified on Sourcify & Blockscout) and inspected live via JSON-RPC (`eth_getCode`), while Gemini 2.5 Flash enriches compliance opinions and Vault search in production with automatic Zero-SPOF deterministic fallback if any external API times out or keys are unset (see [`.env.example`](.env.example)).
- **External ViaCEP Dependency:** Live Brazilian CEP lookup calls `viacep.com.br` with a 2-second timeout and automatically falls back to the offline directory and manual entry if unavailable.

---

## Local Development & Vercel Deployment

```bash
pnpm install
pnpm dev
```
Open `http://localhost:3000` — zero configuration required. For hardened Vercel deployments, run `node scripts/gen-vercel-env.mjs` and see [`.env.example`](.env.example) for optional variables (`VEROPASS_SESSION_SECRET`, `VEROPASS_ISSUER_PRIVATE_JWK`, `GEMINI_API_KEY` / `OPENAI_API_KEY`, `GEMINI_MODEL`, `NEXT_PUBLIC_ELIGIBILITY_REGISTRY_ADDRESS`).

## License

Released under the [MIT License](LICENSE).
