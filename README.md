<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/veropass-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/veropass-logo-light.svg" />
    <img alt="VeroPass — International Investor Onboarding in 5 Minutes" src="./public/brand/veropass-logo-dark.svg" width="380" />
  </picture>
</p>

<p align="center">
  <a href="https://veropass.vercel.app/"><img alt="Live Demo" src="https://img.shields.io/badge/Live%20Demo-veropass.vercel.app-10b981?style=flat-square" /></a>
  <a href="https://www.youtube.com/watch?v=Xl3FMQTrFMw"><img alt="Watch Pitch V2 (1m41s · 4K)" src="https://img.shields.io/badge/Pitch%20Video-YouTube%204K%20(1m41s)-ef4444?style=flat-square&logo=youtube&logoColor=white" /></a>
  <img alt="HackLab Glina 2026" src="https://img.shields.io/badge/HackLab%20Glina%202026-Challenge%2004-06b6d4?style=flat-square" />
  <img alt="License MIT" src="https://img.shields.io/badge/License-MIT%20(40%2F40%20Permissive)-22c55e?style=flat-square" />
  <img alt="Tests" src="https://img.shields.io/badge/Vitest%2052%2F52%20%7C%20Playwright%2012%2F12-passing-10b981?style=flat-square" />
  <img alt="Bilingual" src="https://img.shields.io/badge/i18n-Auto%20PT--BR%20%7C%20EN-6366f1?style=flat-square" />
</p>

<p align="center">
  <img alt="VeroPass Cover — Onboarding Internacional em 5 Minutos" src="./public/brand/veropass-og.jpg" width="820" />
</p>

# VeroPass — Verify Once in Under 5 Minutes, Invest Globally Without Re-Uploading PII

> **Live Demo (Zero Login · Auto-Detects EN / PT-BR):** **[https://veropass.vercel.app/](https://veropass.vercel.app/)** *(force English: [`/?lang=en`](https://veropass.vercel.app/?lang=en))*  
> **Product Pitch Video (1m41s · 4K · PT-BR Audio + EN Subtitles):** **[Watch on YouTube](https://www.youtube.com/watch?v=Xl3FMQTrFMw)**  
> **Verified Base Sepolia Contract (Blockscout):** **[`0x64b808959264a75F88742847598f2F134935057a`](https://base-sepolia.blockscout.com/address/0x64b808959264a75F88742847598f2F134935057a?tab=contract)**  
> **HackLab Glina 2026 · Desafio 04 (`04 · Onboarding em 5 minutos`)** · Built by **Lucas Ventavele Ribeiro** · MIT License

### Executive Summary (EN)
**Verify once in under 5 minutes, invest globally without re-uploading PII:** cross-border investment onboarding routinely takes days or weeks and loses ~50% of first-time investors midway due to unexplained English legal jargon (`W-8BEN`, `Beneficial Owner`, `FATCA/CRS`), opaque document rejections that erase form progress, and repeated KYC across every international custodian or Multi-Family Office (MFO).

**VeroPass** compresses investor onboarding to **under 5 minutes (6 minimalist WCAG AA steps)** with progress tracking, live remaining-time ETA, a **Data & Document Matrix**, plain-language beginner guidance (`"Why do we ask?"` on every sensitive and address field), unmodified English legal clauses with side-by-side plain explanations plus an interactive **1-question W-8BEN comprehension check**, live **ViaCEP** autofill (+ offline cache), in-browser `Tesseract.js` OCR with local thumbnails, lossless recovery (`v1 → v2`), functional URL resume links, and on-demand **Fresh Onboarding from Scratch (`TESTE-004`)**—connected to a **PAUSE Human-in-the-Loop AI Compliance** layer (SLA-sorted Case Queue, immutable Document Vault with expanded NL search, OWASP headers + HMAC-SHA256 server-side security, 4-subagent orchestrator, JSON/PDF dossier export, anchored SHA-256 audit chain) and a reusable **Zero-PII `SD-JWT` Digital Passport (`Ed25519`)** with clickable HTTPS ISO 18004 QR Code, cryptographic Tamper Test, 3-counterparty sharing, and verified MIT `EligibilityRegistry.sol` on Base Sepolia.

### Resumo Executivo (PT-BR)
**Verifique uma vez em menos de 5 minutos, invista globalmente sem reenviar PII:** o **VeroPass** reduz o onboarding internacional para **menos de 5 minutos (6 etapas minimalistas com contraste total WCAG AA Dark/Light)** com barra de progresso, ETA dinâmico, **Matriz de Dados & Documentos**, explicações simples (`"Por que pedimos isso?"` em todos os campos sensíveis e de endereço), cláusulas originais em inglês ao lado de explicações simples + **checagem rápida interativa sobre W-8BEN**, busca real **ViaCEP** (+ cache offline), OCR local (`Tesseract.js`) com miniatura no navegador, recuperação sem perda (`v1 → v2`), link real de retomada e **`+ Novo Cadastro do Zero (TESTE-004)`** — integrado a uma **Fila de Casos por SLA (4 KPIs + busca)**, **Cofre de Documentos** com busca NL expandida e blindagem **OWASP + HMAC-SHA256 / Anti-IDOR**, **Orquestrador Multiagente PAUSE (4 subagentes)** com separação **Automático vs. Revisão Humana**, **Exportar Dossiê (JSON/PDF)** e auditoria **SHA-256 encadeada**, além do **Passaporte Zero-PII (`SD-JWT` Ed25519)** com **QR Code ISO 18004 HTTPS**, **Tamper Test**, compartilhamento entre 3 contrapartes internacionais e contrato MIT verificado na Base Sepolia (Blockscout).

---

## Quantified Impact & Top 5 Abandonment Drivers (Challenge 04 Rubric)

### Before vs. After Impact

| Dimension | Traditional Cross-Border KYC (Before) | VeroPass (After) |
| :--- | :--- | :--- |
| **Active Onboarding Time** | 30–45 min multi-page forms + 3–15 business days back-and-forth | **< 5 min active** across 6 steps (dual stopwatch: Active Time vs. Review Wait) |
| **Mid-Funnel Abandonment** | ~50% drop-off from form fatigue & English legal jargon | Guided progress + ETA, Data Matrix, plain-language W-8BEN check, URL resume link |
| **Document Rejection Recovery** | Generic rejection email forcing investors to re-enter all fields | **Zero lost data**, specific fix instruction, direct Step-3 jump, immutable `v1 → v2` trail |
| **Multi-Institution Onboarding** | Re-upload tax ID, photo ID, and utility bills at every fund/MFO | **1 human-approved `Ed25519 SD-JWT`** verified across 3 counterparties (**0 raw PII**) |
| **Compliance Triage & Audit** | Manual PDF cross-checking with unlogged AI/manual uncertainties | **4-subagent PAUSE dossier**, Automated vs. Human separation, grounded NL search, SHA-256 chain |

### Top 5 Cross-Border Abandonment Drivers → VeroPass Mitigation (`desafios-v3.pdf`, p. 10)

| # | Abandonment Driver | Concrete VeroPass Mitigation |
| :-: | :--- | :--- |
| **1** | **Form fatigue & unknown scope** (*"how long will this take?"*) | 6-step progress bar, dynamic remaining-time ETA, upfront **Data & Document Matrix**, and on-demand blank flow (`TESTE-004`). |
| **2** | **Intimidating English legal jargon** (`W-8BEN`, `Beneficial Owner`, `FATCA/CRS`) | Plain-language explanations beside verbatim English clauses (never altering legal text) + interactive **1-question W-8BEN comprehension check**. |
| **3** | **Opaque document rejections that erase prior work** | Specific failure reason + actionable fix hint (`TESTE-002`), preserved form fields, direct Step-3 jump from *Status*, and immutable `v1 → v2` history. |
| **4** | **Intrusive questions & repetitive manual typing** | 1-sentence `"Why do we ask?"` on every identity, address (`street`/`city`/`state`), and financial field, live **ViaCEP** autofill (+ offline cache), and client-side `Tesseract.js` OCR with user confirmation. |
| **5** | **Repeating full KYC & exposing raw PII across institutions** | Reusable **Zero-PII `Ed25519 SD-JWT` Passport** with selective disclosure, clickable HTTPS ISO 18004 QR Code, live Base Sepolia Blockscout link, and 3-counterparty Digital Wealth verification. |

---

## Try It in 60 Seconds (1-Click Scenario Bar + Auto-English + Blank Onboarding)

Open **[https://veropass.vercel.app/](https://veropass.vercel.app/)** — no login or installation required. The app **auto-detects browser language** (`en-US` lands directly in English; `pt-BR` lands in Portuguese; override anytime via `?lang=en`, `?lang=pt`, or the sidebar toggle) and supports **WCAG 2.1 AA Dark / Light** themes:

| Synthetic Profile | Scenario | What to Test in 1 Click |
| :--- | :--- | :--- |
| **`TESTE-001`** — Mariana Costa Silva | **Happy path (< 5 min)** | Inspect progress bar, **Data & Document Matrix**, pre-confirmed **W-8BEN check**, resume URL (`/?profile=TESTE-001&step=4`), approve in *Case Review*, view live verified **Blockscout contract link** immediately on the Passport card, scan/inspect the clickable **HTTPS ISO 18004 QR Code**, run cryptographic **Tamper Tests**, and share across **3 Digital Wealth counterparties**. |
| **`TESTE-002`** — Carlos Eduardo Mendes | **Cropped bill (`v1 → v2`)** | Click **"Re-upload now"** on *Status* to jump straight to Step 3, re-upload complete `v2` (or run local OCR with downloadable PNG samples + local thumbnail), reload (`F5`) to confirm serverless persistence, inspect `v1 → v2` in *Document Vault*, and trigger live **Anti-IDOR (`403`)** + **Forged Token (`401`)**. |
| **`TESTE-003`** — Roberto Almeida Prado | **RJ × MG mismatch + PEP homonym** | Submit a structured address explanation on Step 3 (linked to `/api/sources/investor-divergence-explanation`), inspect 4 KPIs & `2h 14min` SLA highlight in *Case Queue*, query natural-language Vault search (`"What are the risks?"`, `"Summarize"`, `"Minas Gerais vs Rio de Janeiro"`), inspect **Automated vs. Human Review**, inline doc previews, **Export Dossier (JSON/PDF)**, and **4-Subagent PAUSE** trace with SHA-256 audit chain. |
| **`TESTE-004`** — *On-demand blank case* | **+ New Onboarding from Scratch** | Click **`+ Novo Cadastro do Zero`** / **`+ New Onboarding from Scratch`** to test live CPF check-digit validation, real **ViaCEP** postal-code lookup (+ offline cache), step guards, interactive **W-8BEN comprehension check**, local OCR, and end-to-end compliance sign-off without polluting the default 3-case queue. |

---

## Architecture — 4 Clean DDD Bounded Contexts (Anti–Big Ball of Mud)

VeroPass separates domain rules, OWASP/HMAC security boundaries, and infrastructure adapters into 4 explicit Domain-Driven Design bounded contexts, with zero circular dependencies and stateless HMAC-signed serverless sync for Vercel production:

```mermaid
flowchart LR
  subgraph UI["Minimalist App Shell (Auto PT-BR / EN · WCAG AA Dark / Light)"]
    INV["Investor Views\nOnboarding · Status · Passport"]
    COMP["Compliance Views\nCase Queue · Case Review · Vault"]
  end

  subgraph SEC["Server-Side Security & OWASP Baseline"]
    AUTH["HMAC-SHA256 Actor Tokens\n401 Reset/Tampered · 403 IDOR/Verifier\nInvestor-Scoped allProfiles · OWASP Headers"]
    SYNC["Brotli Delta State Header\nx-veropass-state (HMAC-SHA256)"]
  end

  subgraph DDD["Domain Layer (4 Bounded Contexts)"]
    BC1["1. Onboarding Context\nCPF · ViaCEP · 18+ · Matrix\nGlossary + W-8BEN Check · TESTE-004"]
    BC2["2. Document Vault Context\nTesseract.js OCR · Local Thumbs\nv1->v2 · Broad NL + Gemini Failover"]
    BC3["3. Compliance Agent (PAUSE)\n4 Sub-Agents · Auto vs. Human\n/api/sources/[id] · Anchored SHA-256"]
    BC4["4. Zero-PII Credentials\nEd25519 vc+sd-jwt · Tamper Proof\nHTTPS ISO 18004 QR · Blockscout MIT Sol"]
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
│   ├── onboarding/         # 6-step state machine, CPF / CEP / 18+ validators, FICTÍCIO + blank TESTE-004, glossary
│   ├── vault/              # Category-aware v1->v2 immutable versioning, expiration checklist, expanded NL search, RBAC
│   ├── compliance-agent/   # Dynamic 4-agent PAUSE orchestrator, queryable synthetic dossiers, anchored SHA-256 audit chain
│   └── credentials/        # RFC-aligned Ed25519 SD-JWT selective disclosure, ISO 18004 QR generator, 3-counterparty verifier
├── infrastructure/
│   ├── browser-ocr.ts      # Honest in-browser Tesseract.js (Apache-2.0) OCR (never fabricates fields on illegible images)
│   ├── local-doc-preview.ts# Client-only sessionStorage thumbnail store (never serialized into x-veropass-state)
│   ├── llm-adapter.ts      # Gemini Flash/Flash-Lite (404/429/503/timeout failover) + OpenAI with Zero-SPOF deterministic fallback
│   ├── session-token.ts    # Server-signed HMAC-SHA256 actor tokens (role + profileId binding)
│   ├── serverless-state.ts # Brotli delta-encoded, HMAC-SHA256 signed stateless session sync + audit chain anchor
│   ├── demo-store.ts       # Volatile session store + auto SD-JWT revocation + on-demand TESTE-004 factory
│   └── onchain-anchor.ts   # Native Base Sepolia JSON-RPC inspector + Blockscout/Basescan URLs + EligibilityRegistry.sol reader
├── components/
│   ├── shell/              # 2-persona sidebar/mobile nav, auto-locale + theme toggle, Reset alertdialog
│   ├── onboarding/         # 6-step flow, progress/matrix modal, ViaCEP + Step-2 hints, OCR Modal, W-8BEN check, URL Resume
│   ├── StatusView.tsx      # Investor timeline, direct Step-3 recovery & notifications
│   ├── CaseQueueView.tsx   # 4 Executive KPIs, text search, risk/wait-sorted queue with SLA highlight
│   ├── AnalystConsole.tsx  # Auto vs. Human separation, inline doc previews, JSON/PDF Dossier export, PAUSE decision rail
│   ├── VaultWorkspace.tsx  # Grounded NL search, collapsible version table, live 403/401 proofs
│   ├── ZeroPiiPassport.tsx # Obsidian Passport card, direct Blockscout link, HTTPS ISO 18004 QR, Copy SD-JWT, Tamper Tests
│   └── MultiCounterpartySimulator.tsx # Reusable 3-counterparty Digital Wealth verification
├── messages/               # 100% symmetric pt.json & en.json (enforced by automated tests)
contracts/
└── EligibilityRegistry.sol # Minimal Zero-PII on-chain commitment registry (MIT, verified on Base Sepolia Blockscout)
```

---

## Real-World Production & KYC Reliance Roadmap

VeroPass intentionally keeps all hackathon data 100% synthetic (`FICTÍCIO`) so judges can evaluate every flow safely with zero login. Moving VeroPass from hackathon prototype to regulated cross-border production follows three clear phases:

1. **Phase 1 — Authoritative Identity & Liveness:** Connect **Gov.br / Serpro** APIs for authoritative Brazilian CPF and civil-status confirmation, add passive **biometric facial liveness** and document security-feature verification, and verify email/phone ownership cryptographically.
2. **Phase 2 — Regulated Screening & Encrypted Vault:** Replace synthetic `/api/sources/[id]` endpoints with live **OFAC / UN / EU sanctions** and **Dow Jones / Refinitiv** PEP & adverse-media feeds, adopt legally binding **W-8BEN** electronic signatures (ICP-Brasil / eIDAS), and persist encrypted vault artifacts in KMS-backed PostgreSQL + object storage with LGPD retention/erasure audit logs.
3. **Phase 3 — Interoperable OpenID4VP & Regulatory KYC Reliance:** Deliver `SD-JWT` credentials via **OpenID4VP / W3C Verifiable Credential** wallets, anchor revocation registries on-chain, and execute regulated **KYC Reliance** agreements under **CVM Resolution 50** (Brazil) and **FinCEN CIP / SEC Rule 17a-4** (U.S.) so receiving custodians, offshore asset managers, and MFOs can legally rely on audited onboarding attestations.

---

## Third-Party Software, External Assets & Permissive Licenses (Edital Items 9.2(vi), 9.4 & 9.5)

VeroPass itself is released under the **MIT License**. Running `pnpm audit:licenses` inspects the entire transitive production dependency graph (`40/40` active runtime packages **100% permissive**, zero `GPL/LGPL/AGPL/SSPL`; Next.js's optional `@img/sharp` binary is disabled at runtime via `images: { unoptimized: true }` in `next.config.ts`).

### Production npm Dependencies (Direct: 7 · Active Transitive: 40)

| Direct Production Package | Resolved Version | License | Role in VeroPass |
| :--- | :--- | :--- | :--- |
| `next` | `15.5.29` | **MIT** | Full-stack App Router web framework, OWASP headers & API routes |
| `react` | `19.3.1` | **MIT** | Declarative UI component engine |
| `react-dom` | `19.3.1` | **MIT** | DOM renderer & viewport-safe `createPortal` modals |
| `jose` | `6.2.18` | **MIT** | RFC-aligned `Ed25519` (`EdDSA`) signing & `SD-JWT` verification |
| `zod` | `3.25.76` | **MIT** | Strict schema validation for API payloads & optional LLM JSON outputs |
| `lucide-react` | `0.475.0` | **ISC** | Accessible vector iconography |
| `tesseract.js` | `7.0.0` | **Apache-2.0** | Local client-side OCR executed strictly inside the browser |

*Active transitive license distribution (`40` packages): `MIT` (23), `Apache-2.0` (10), `ISC` (3), `BSD-2-Clause` (1), `BSD-3-Clause` (1), `0BSD` (1), `CC-BY-4.0` (1).*

### External Fonts & Runtime Assets (Edital Item 9.4)

| External Asset | Source / Provider | License | Usage in VeroPass |
| :--- | :--- | :--- | :--- |
| `Clash Display` & `Satoshi` | Fontshare (Indian Type Foundry) | **ITF Free Font License** | Display & UI typography loaded via Fontshare CSS stylesheet (free commercial & web use) |
| `JetBrains Mono` | Google Fonts / JetBrains | **SIL OFL-1.1** | Monospace cryptographic hashes, codes, and audit identifiers |
| `por` & `eng` `traineddata` | Tesseract OCR language models | **Apache-2.0** | Loaded on-demand client-side by `tesseract.js` when running local browser OCR |

---

## Validation & Automated Quality Gates (64 Passing Tests)

Every change is verified against all 5 automated gates:

```bash
pnpm audit:licenses   # 40/40 active runtime packages 100% permissive (zero GPL/LGPL/AGPL)
pnpm typecheck        # Strict TypeScript 5.8 (0 errors)
pnpm test             # 12 Vitest suites / 52 unit, security, OWASP, Blockscout, Gemini failover, i18n, ISO 18004 QR decode, tamper & serverless tests
pnpm build            # Optimized Next.js 15 production build
pnpm test:e2e         # 12 Playwright Chromium E2E flows (OWASP headers, reset 401, ?lang=en & en-US auto-English, Blockscout + HTTPS QR, W-8BEN check, full TESTE-004 + ViaCEP + OCR thumb, WCAG AA Dark/Light, mobile 390x844)
```

### Real Human User Validation & Production Audits
- **Automated 5-Persona Cognitive Walkthrough (`115` live steps):** Resolved viewport modal clipping (`ModalPortal`), dynamic EN PT-BR leaks, queue badge syncing, consolidated resubmission audits, and explicit post-refusal Passport revocation UI + `revokeEligibility()` in Solidity.
- **Real Human User Validation (`3` Portuguese-Speaking Testers):** All 3 confirmed the 6-step flow, plain-language English term explanations, and document recovery were clear and intuitive, while surfacing pre-filled timer friction — resolved with the 1-click **"Cronometrar do zero (00:00)"** reset button and expanded with **`+ Novo Cadastro do Zero (TESTE-004)`**.

---

## Known Limitations & Privacy Scope (Edital Item 9.2(vi))

- **100% Synthetic Data (`FICTÍCIO`):** All demo profiles (`TESTE-001`..`TESTE-003`), public screening dossiers (`/api/sources/[id]`), downloadable PNG samples, and synthetic wallet addresses are fictional. This prototype does **not** query live government tax registries, credit bureaus, or live OFAC lists, nor does it perform biometric liveness or live email-inbox ownership verification.
- **Volatile Session-Scoped State:** To keep the public demo instant with zero real PII collection, session state is stored in volatile memory / `os.tmpdir()` snapshots synced across Vercel lambdas via HMAC-signed `x-veropass-state` headers and can be permanently wiped via the authenticated reset endpoint. Local OCR image thumbnails remain strictly in browser `sessionStorage`.
- **Live On-Chain Anchor (Base Sepolia) & Zero-SPOF LLM:** `contracts/EligibilityRegistry.sol` (MIT) is deployed and verified on **Base Sepolia Blockscout** at [`0x64b808959264a75F88742847598f2F134935057a`](https://base-sepolia.blockscout.com/address/0x64b808959264a75F88742847598f2F134935057a?tab=contract) (also indexed on [Basescan](https://sepolia.basescan.org/address/0x64b808959264a75F88742847598f2F134935057a)) and inspected live via JSON-RPC (`eth_getCode`). Gemini Flash / Flash-Lite runs with automatic failover (`404`/`429`/`503`/`timeout`) and Zero-SPOF deterministic fallback if any external API is unavailable or keys are unset (see [`.env.example`](.env.example)).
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
