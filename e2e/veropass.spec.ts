import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

async function selectDemoProfile(page: Page, code: "TESTE-001" | "TESTE-002" | "TESTE-003") {
  await page.getByTestId("profile-switcher-trigger").click();
  await page.getByRole("option", { name: new RegExp(code) }).click();
}

test.describe("VeroPass E2E — HackLab Glina 2026 (Desafio 04)", () => {
  test("1. TESTE-002 cropped bill recovery (v1 -> v2) persists across reload + Anti-IDOR 403 + Forged Token 401", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Cadastro do investidor" })).toBeVisible();

    const rejectionBanner = page
      .getByRole("alert")
      .filter({ hasText: "Não conseguimos ler o endereço" });
    await selectDemoProfile(page, "TESTE-002");
    await expect(rejectionBanner).toBeVisible();

    await page.getByRole("button", { name: /Reenviar Comprovante Completo \(v2\)/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "Comprovante v2 aceito" })).toBeVisible();

    await page.reload();
    await expect(rejectionBanner).toHaveCount(0);

    await page.getByRole("button", { name: "Cofre de documentos", exact: true }).click();
    await expect(page.getByText("v1 · Rejeitado")).toBeVisible();
    await expect(page.getByText("v2 · OCR Verificado")).toBeVisible();

    await page.getByRole("button", { name: "Qual o endereço do cliente?" }).click();
    await expect(page.getByText("Resposta fundamentada no Cofre")).toBeVisible();

    await page.getByRole("button", { name: /Disparar Teste Anti-IDOR Real/ }).click();
    await expect(page.getByText(/HTTP 403 · SERVIDOR BLOQUEOU ACESSO CRUZADO/)).toBeVisible();
    await expect(page.getByText(/"code": "IDOR_FORBIDDEN"/)).toBeVisible();

    await page.getByRole("button", { name: /Testar Token Forjado \(401\)/ }).click();
    await expect(page.getByText(/HTTP 401 · ASSINATURA HMAC-SHA256 INVÁLIDA BLOQUEADA/)).toBeVisible();
    await expect(page.getByText(/"code": "TAMPERED_TOKEN"/)).toBeVisible();

    // Switching profile clears previous vault search ghost result
    await selectDemoProfile(page, "TESTE-001");
    await expect(page.getByText("Resposta fundamentada no Cofre")).toHaveCount(0);
  });

  test("2. TESTE-003 PAUSE Compliance Agent -> Human Sign-Off -> Zero-PII SD-JWT Verification + EN toggle", async ({
    page,
  }) => {
    await page.goto("/");
    await selectDemoProfile(page, "TESTE-003");
    await page.getByRole("button", { name: "Análise do caso", exact: true }).click();

    await expect(page.getByText(/Risco Sugerido: ALTO/)).toBeVisible();
    await expect(page.getByText(/O que NÃO foi possível verificar/)).toBeVisible();
    await expect(page.getByText("SanctionsPepAgent")).toBeVisible();

    // Clickable evidence source dossier loads real synthetic public record from /api/sources/[id]
    await page.getByRole("button", { name: /Inspecionar dossiê \(\/api\/sources\/pep-2024-roberto-prado\)/ }).click();
    await expect(page.getByTestId("source-dossier-panel")).toContainText("PEP-FICT-4491");

    await page.getByRole("button", { name: /Reexecutar Agente/ }).click();
    await page.getByRole("button", { name: /Aprovar & Emitir Passaporte SD-JWT/ }).click();
    await expect(page.getByText(/CADEIA VÁLIDA/)).toBeVisible();

    await page.getByRole("button", { name: "Passaporte", exact: true }).click();
    await page.getByRole("button", { name: /Gerar & Verificar Prova SD-JWT/ }).click();
    await expect(page.getByText(/ED25519 SIGNATURE & _SD DIGESTS VALID/)).toBeVisible();
    await expect(page.getByText(/piiExposed: false/)).toBeVisible();

    await page.getByRole("button", { name: /Inspecionar contrato Solidity/ }).click();
    await expect(page.getByText(/contract EligibilityRegistry/)).toBeVisible();

    // Share reusable Zero-PII Passport across 3 Digital Wealth counterparties (glina.tech thesis)
    await page.getByRole("button", { name: /Compartilhar Passaporte com 3 Contrapartes/ }).click();
    await expect(page.getByTestId("multi-counterparty-results")).toContainText("zeroPiiAcrossAll: true");
    await expect(page.getByTestId("multi-counterparty-results")).toContainText("Apex Global Custodian");

    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Eligibility passport" })).toBeVisible();
    await expect(page.getByText("Zero-PII Passport (SD-JWT Verifiable Credential)")).toBeVisible();
  });

  test("3. W3C WAI keyboard-only navigation and mobile viewport (390x844) have zero overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Cadastro do investidor" })).toBeVisible();

    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const activeTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(["BUTTON", "INPUT", "A", "SELECT"]).toContain(activeTag);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);
  });

  test("4. VeroPass brand identity: SVG logo mark, unique defs IDs, favicons, manifest, OG metadata, samples & Digital Passport card", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    await expect(page.getByTestId("veropass-brand-desktop")).toBeVisible();

    const brandMark = page
      .getByTestId("veropass-brand-desktop")
      .locator('svg[viewBox="0 0 64 64"]')
      .first();
    await expect(brandMark).toBeVisible();
    const markBox = await brandMark.boundingBox();
    expect(markBox).not.toBeNull();
    expect(markBox!.width).toBeGreaterThanOrEqual(20);
    expect(markBox!.height).toBeGreaterThanOrEqual(20);

    const duplicateIds = await page.evaluate(() => {
      const defsIds = Array.from(document.querySelectorAll("svg defs [id]")).map((el) => el.id);
      const seen = new Set<string>();
      const dupes: string[] = [];
      for (const id of defsIds) {
        if (seen.has(id)) dupes.push(id);
        seen.add(id);
      }
      return dupes;
    });
    expect(duplicateIds).toEqual([]);

    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /\/brand\/veropass-og\.jpg$/,
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/manifest.webmanifest",
    );
    expect(await page.locator('link[rel="icon"]').count()).toBeGreaterThanOrEqual(1);
    expect(await page.locator('link[rel="apple-touch-icon"]').count()).toBeGreaterThanOrEqual(1);

    const assetChecks: Array<{ path: string; mime: RegExp }> = [
      { path: "/manifest.webmanifest", mime: /manifest\+json|json/i },
      { path: "/icon.svg", mime: /image\/svg\+xml/i },
      { path: "/favicon.ico", mime: /icon|octet-stream/i },
      { path: "/apple-icon.png", mime: /image\/png/i },
      { path: "/brand/veropass-og.jpg", mime: /image\/jpeg/i },
      { path: "/brand/icon-192.png", mime: /image\/png/i },
      { path: "/brand/icon-512.png", mime: /image\/png/i },
      { path: "/brand/veropass-mark.svg", mime: /image\/svg\+xml/i },
      { path: "/brand/veropass-logo-dark.svg", mime: /image\/svg\+xml/i },
      { path: "/brand/veropass-logo-light.svg", mime: /image\/svg\+xml/i },
      { path: "/samples/FICTICIO-comprovante-legivel.png", mime: /image\/png/i },
      { path: "/samples/FICTICIO-comprovante-cortado.png", mime: /image\/png/i },
    ];
    for (const asset of assetChecks) {
      const res = await request.get(asset.path);
      expect(res.status(), `${asset.path} should return HTTP 200`).toBe(200);
      expect(res.headers()["content-type"] ?? "", `${asset.path} content-type`).toMatch(asset.mime);
      expect((await res.body()).byteLength).toBeGreaterThan(100);
    }

    await page.getByRole("button", { name: "Análise do caso", exact: true }).click();
    await page.getByRole("button", { name: /Aprovar & Emitir Passaporte SD-JWT/ }).click();
    await page.getByRole("button", { name: "Passaporte", exact: true }).click();

    const passCard = page.getByTestId("veropass-digital-passport-card");
    await expect(passCard).toBeVisible();
    await expect(passCard).toContainText("TESTE-001");
    await expect(passCard).toContainText("ELEGÍVEL · ZERO-PII");

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBeLessThanOrEqual(2);
  });

  test("5. Zero Portuguese leakage in EN mode across Onboarding, Status, Case Queue, Vault, and Analyst", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page).toHaveTitle("VeroPass · International Onboarding in 5 Minutes");
    await expect(page.getByRole("heading", { name: "Investor onboarding" })).toBeVisible();
    await expect(page.getByText("International Onboarding in 5 Minutes")).toBeVisible();

    await page.getByRole("button", { name: /4.*Source of Funds/ }).click();
    await expect(page.locator("#vp-income")).toContainText("Up to R$ 10k / mo");
    await expect(page.locator("#vp-income")).not.toContainText("Até R$ 10 mil");

    await page.getByRole("button", { name: /3.*Docs & OCR/ }).click();
    await expect(page.getByText("GOVERNMENT PHOTO ID").first()).toBeVisible();

    // Status page in EN
    await page.getByRole("button", { name: "Status", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Application status" })).toBeVisible();
    await expect(page.getByTestId("status-view")).toContainText("Your application is with an analyst");
    await expect(page.getByTestId("status-view")).not.toContainText("Seu cadastro");

    // Case queue in EN
    await page.getByRole("button", { name: /Case queue/ }).click();
    await expect(page.getByRole("heading", { name: "Case queue" })).toBeVisible();
    await expect(page.getByTestId("case-queue-view")).toContainText("High deposit");
    await expect(page.getByTestId("case-queue-view")).not.toContainText("Aporte alto");

    // Analyst page in EN
    await page.getByRole("button", { name: "Case review", exact: true }).click();
    await expect(page.locator("#vp-just")).toHaveValue(/Vault evidence and synthetic public sources/);
  });

  test("6. Minimalist Shell: Case Queue filters & drill-down, Status timeline, Light/Dark theme persistence & Reset confirm dialog", async ({
    page,
  }) => {
    await page.goto("/");

    // Case queue: sorted High -> Medium -> Low and filterable
    await page.getByRole("button", { name: /Fila de casos/ }).click();
    await expect(page.getByTestId("case-queue-view")).toBeVisible();

    const rows = page.locator('[data-testid^="queue-row-"]');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toHaveAttribute("data-testid", "queue-row-TESTE-003");

    // Filter by PEP -> only TESTE-003
    await page.getByRole("tab", { name: /PEP/ }).click();
    await expect(rows).toHaveCount(1);
    await expect(page.getByTestId("queue-row-TESTE-003")).toBeVisible();

    // Filter by Pendência -> TESTE-002, open case -> navigates to Análise do caso with breadcrumb
    await page.getByRole("tab", { name: /Pendência/ }).click();
    await expect(page.getByTestId("queue-row-TESTE-002")).toBeVisible();
    await page.getByTestId("queue-row-TESTE-002").click();
    await expect(page.getByRole("heading", { name: "Análise do caso" })).toBeVisible();

    // Status page for TESTE-002 shows actionable request and jumps back to Onboarding
    await page.getByRole("button", { name: "Acompanhamento", exact: true }).click();
    await expect(page.getByTestId("status-view")).toContainText("Precisamos de algo seu");
    await page.getByRole("button", { name: "Reenviar agora", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "Cadastro do investidor" })).toBeVisible();

    // Dark -> Light theme toggle persists across reload
    await page.getByTestId("theme-toggle-desktop").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // Toggle back to Dark
    await page.getByTestId("theme-toggle-desktop").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Reset button opens accessible alertdialog and cancels or confirms cleanly
    await page.getByTestId("reset-demo-desktop").click();
    const confirmDialog = page.getByRole("alertdialog");
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole("button", { name: "Apagar dados" }).click();
    await expect(confirmDialog).toHaveCount(0);
    await expect(
      page.getByRole("status").filter({ hasText: "Sessão demo limpa e restaurada!" }),
    ).toBeVisible();
  });

  test("7. Onboarding v2: Capture Modal (file & phone), Finish Later link, TESTE-003 Divergence Explanation & Analyst Resubmission Composer", async ({
    page,
  }) => {
    await page.goto("/");

    // Finish later modal sends auditable resume link
    await page.getByTestId("open-resume-later").click();
    const resumeModal = page.getByTestId("resume-later-modal");
    await expect(resumeModal).toBeVisible();
    await resumeModal.getByRole("button", { name: "Enviar link" }).click();
    await expect(resumeModal).toContainText("Vale por 7 dias");
    await resumeModal.getByRole("button", { name: "Fechar" }).click();

    // TESTE-003: Step 3 divergence explanation card sends explanation to Analyst Console
    await selectDemoProfile(page, "TESTE-003");
    await page.getByRole("button", { name: /Documentos & OCR/ }).click();
    const divCard = page.getByTestId("divergence-explanation-card");
    await expect(divCard).toBeVisible();
    await divCard.locator("textarea").fill("Tenho residência fiscal no RJ e filial em BH.");
    await divCard.getByRole("button", { name: "Enviar justificativa" }).click();
    await expect(page.getByTestId("divergence-explanation-sent")).toContainText(
      "Tenho residência fiscal no RJ",
    );

    // Document Capture Modal: switch to phone tab and simulate mobile photo upload
    await page.getByTestId("open-capture-identity").click();
    const captureModal = page.getByTestId("document-capture-modal");
    await expect(captureModal).toBeVisible();
    await captureModal.getByRole("tab", { name: "Usar o celular" }).click();
    await captureModal.getByRole("button", { name: "Simular foto pelo celular" }).click();
    await expect(captureModal).toHaveCount(0);
    await expect(
      page.getByRole("status").filter({ hasText: "Foto enviada pelo celular e validada" }),
    ).toBeVisible();

    // Analyst Console sees the investor's divergence explanation in Evidences and in the Auditoria tab
    await page.getByRole("button", { name: "Análise do caso", exact: true }).click();
    await expect(
      page.getByText(/Tenho duas residências — Tenho residência fiscal no RJ/),
    ).toBeVisible();
    await page.getByRole("tab", { name: /Auditoria/ }).click();
    await expect(page.getByText("INVESTOR_EXPLANATION_SUBMITTED")).toBeVisible();

    // Also verify Execução do agente tab displays all 4 sub-agents
    await page.getByRole("tab", { name: /Execução do agente/ }).click();
    await expect(page.getByText("DocumentCrossCheckAgent").nth(1)).toBeVisible();
    await expect(page.getByText("AdverseMediaAgent").nth(1)).toBeVisible();

    await selectDemoProfile(page, "TESTE-001");
    await expect(page.locator("header").getByText("Mariana Costa Silva")).toBeVisible();
    await page.getByRole("button", { name: /Solicitar Reenvio de Documento/ }).click();
    const composer = page.getByTestId("resubmission-composer");
    await expect(composer).toBeVisible();
    await composer.locator("#vp-req-doc").selectOption("identity");
    await composer.locator("#vp-req-reason").selectOption("blur");
    await composer.getByRole("button", { name: "Enviar solicitação" }).click();
    await expect(composer).toHaveCount(0);

    // Investor sees the targeted request immediately in Acompanhamento and Step 3
    await page.getByRole("button", { name: "Acompanhamento", exact: true }).click();
    await expect(page.getByTestId("status-view")).toContainText("Imagem desfocada");
    await page.getByRole("button", { name: "Reenviar agora" }).first().click();
    await page.getByRole("button", { name: /Documentos & OCR/ }).click();
    await expect(page.getByTestId("analyst-request-banner-identity")).toContainText(
      "Imagem desfocada",
    );
  });

  test("8. PR #12 audit regressions: mobile modal centering, zero EN dynamic PT leaks, side-by-side 403/401, & revoked Passport state", async ({
    page,
  }) => {
    // 0. Real-user validation fix (PR #13): 1-click "Cronometrar do zero (00:00)" resets timer & jumps to Step 1
    await page.goto("/");
    await expect(page.getByTestId("onboarding-timer-mode")).toContainText("demo pré-preenchida");
    await page.getByTestId("reset-timer-from-zero").click();
    await expect(page.getByTestId("onboarding-timer-mode")).toContainText("teste ao vivo");
    await expect(page.getByTestId("onboarding-active-timer")).toHaveText(/^0m 0[0-5]s$/);
    await expect(page.getByRole("heading", { name: "1. Identidade" })).toBeVisible();

    // 1. Mobile (390x844): Upload modal centers cleanly inside viewport (never clipped off-screen)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: /3.*Documentos & OCR/ }).click();
    await page.getByTestId("open-capture-proof_of_address").click();
    const mobileCapture = page.getByTestId("document-capture-modal");
    await expect(mobileCapture).toBeVisible();
    const modalBox = await mobileCapture.boundingBox();
    expect(modalBox).not.toBeNull();
    expect(modalBox!.y).toBeGreaterThanOrEqual(0);
    expect(modalBox!.y + modalBox!.height).toBeLessThanOrEqual(844);
    await expect(mobileCapture.getByText("Escolher arquivo (OCR real)")).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(mobileCapture).toHaveCount(0);

    // 2. Desktop (1440x900): Scrolled Resume Later modal centers inside viewport + Escape dismisses
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.getByTestId("open-resume-later").click();
    const resumeModal = page.getByTestId("resume-later-modal");
    await expect(resumeModal).toBeVisible();
    const resumeBox = await resumeModal.boundingBox();
    expect(resumeBox).not.toBeNull();
    expect(resumeBox!.y).toBeGreaterThanOrEqual(0);
    expect(resumeBox!.y + resumeBox!.height).toBeLessThanOrEqual(900);
    await page.keyboard.press("Escape");
    await expect(resumeModal).toHaveCount(0);

    // 3. Vault: 403 IDOR and 401 Forged Token stay simultaneously visible side-by-side
    await page.getByRole("button", { name: "Cofre de documentos", exact: true }).click();
    await page.getByRole("button", { name: /Disparar Teste Anti-IDOR Real/ }).click();
    await page.getByRole("button", { name: /Testar Token Forjado \(401\)/ }).click();
    await expect(page.getByTestId("vault-idor-proof-result")).toBeVisible();
    await expect(page.getByTestId("vault-forged-proof-result")).toBeVisible();

    // 4. Approve then Reject TESTE-003 -> Queue badge updates & Passport shows explicit Revoked state
    await selectDemoProfile(page, "TESTE-003");
    await page.getByRole("button", { name: "Análise do caso", exact: true }).click();
    await page.getByRole("button", { name: /Aprovar & Emitir Passaporte SD-JWT/ }).click();
    await expect(page.getByRole("button", { name: /Fila de casos/ }).first()).toContainText("2");

    await page.getByRole("button", { name: "Recusar Cadastro", exact: true }).click();
    const rejectDialog = page.getByRole("alertdialog");
    await expect(rejectDialog).toBeVisible();
    const rejBox = await rejectDialog.boundingBox();
    expect(rejBox!.y).toBeGreaterThanOrEqual(0);
    await rejectDialog.getByRole("button", { name: "Recusar Cadastro" }).click();
    await expect(rejectDialog).toHaveCount(0);

    await page.getByRole("button", { name: "Passaporte", exact: true }).click();
    await expect(page.getByTestId("passport-revoked-state")).toContainText(
      "Passaporte revogado pelo analista",
    );

    // 5. EN mode on TESTE-003 Case review: zero dynamic PT leaks
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await page.getByRole("button", { name: "Case review", exact: true }).click();
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toContain("Portal Transparência");
    expect(mainText).not.toContain("QSA Simulado");
    expect(mainText).not.toContain("(FICTÍCIO)");
    expect(mainText).toContain("Synthetic Public PEP Registry");
    await page.getByRole("tab", { name: /Agent run/ }).click();
    const traceText = await page.locator("main").innerText();
    expect(traceText).not.toContain("Base Pública Sanções");
    expect(traceText).not.toContain("Monitoramento de Mídia");
  });

  test("9. D-4 Rubric & Bloco 2 WOW: Progress/Matrix modal, Queue KPIs & search, Analyst separation/previews, Passport QR & Tamper Proof", async ({
    page,
  }) => {
    await page.goto("/");

    // Progress bar + dynamic estimated time remaining + Data & Document Matrix modal
    await expect(page.getByRole("progressbar")).toBeVisible();
    await expect(page.getByTestId("onboarding-est-remaining")).toContainText("~");
    await page.getByTestId("open-data-matrix-modal").click();
    const matrixModal = page.getByTestId("data-document-matrix-modal");
    await expect(matrixModal).toBeVisible();
    await expect(matrixModal).toContainText("Matriz de Dados & Documentos");
    await page.keyboard.press("Escape");
    await expect(matrixModal).toHaveCount(0);

    // Case Queue KPIs, realistic wait durations (2h 14min / 38 min / 4 min), and live text search
    await page.getByRole("button", { name: /Fila de casos/ }).click();
    await expect(page.getByTestId("queue-kpi-strip")).toBeVisible();
    await expect(page.getByTestId("queue-row-TESTE-003")).toContainText("2h 14min");
    await expect(page.getByTestId("queue-row-TESTE-002")).toContainText("38 min");
    await expect(page.getByTestId("queue-row-TESTE-001")).toContainText("4 min");

    await page.getByTestId("queue-search-input").fill("Mariana");
    await expect(page.locator('[data-testid^="queue-row-"]')).toHaveCount(1);
    await expect(page.getByTestId("queue-row-TESTE-001")).toBeVisible();
    await page.getByTestId("queue-search-input").fill("");
    await expect(page.locator('[data-testid^="queue-row-"]')).toHaveCount(3);

    // Analyst Console: Automático vs. Revisão Humana + Inline Document Previews + Export Dossier
    await page.getByTestId("queue-row-TESTE-003").click();
    await expect(page.getByTestId("analyst-verification-separation")).toBeVisible();
    await expect(page.getByTestId("analyst-inline-doc-previews")).toBeVisible();
    await expect(page.getByTestId("export-dossier-json")).toBeVisible();

    // Approve TESTE-001 -> Passport QR Code SVG + Copy SD-JWT + Negative Tamper Proof
    await selectDemoProfile(page, "TESTE-001");
    await expect(page.locator("header").getByText("Mariana Costa Silva")).toBeVisible();
    await page.getByRole("button", { name: /Aprovar & Emitir Passaporte SD-JWT/ }).click();
    await page.getByRole("button", { name: "Passaporte", exact: true }).click();

    await expect(page.getByTestId("passport-qr-block")).toBeVisible();
    await expect(page.getByTestId("copy-sd-jwt-btn")).toBeVisible();

    // Live cryptographic rejection when tampering Ed25519 signature
    await page.getByTestId("tamper-signature-btn").click();
    await expect(page.getByTestId("tamper-rejection-banner")).toContainText(
      "ASSINATURA ED25519 INVÁLIDA",
    );

    // Live cryptographic rejection when tampering _sd disclosure
    await page.getByTestId("tamper-disclosure-btn").click();
    await expect(page.getByTestId("tamper-rejection-banner")).toContainText(
      "DIGEST _SD NÃO ASSINADO",
    );
  });

  test("10. Functional Resume URL, Direct Step-3 Recovery, Blank TESTE-004 Guard & WCAG AA Contrast (Dark + Light)", async ({
    page,
  }) => {
    // 1. Resume-later URL opens directly at requested profile & step 4
    await page.goto("/?profile=TESTE-001&step=4");
    await expect(page.getByRole("heading", { name: "4. Origem & Perfil" })).toBeVisible();

    // 2. TESTE-002 "Reenviar agora" from Status navigates directly to Step 3 (Documentos & OCR)
    await selectDemoProfile(page, "TESTE-002");
    await page.getByRole("button", { name: "Acompanhamento", exact: true }).click();
    await page.getByRole("button", { name: "Reenviar agora", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "3. Documentos & OCR" })).toBeVisible();

    // 3. On-demand "+ Novo Cadastro do Zero (TESTE-004)" blocks invalid advance on Step 1
    await page.getByTestId("start-blank-onboarding").click();
    await expect(page.getByRole("heading", { name: "1. Identidade" })).toBeVisible();
    await expect(page.locator("#vp-fullname")).toHaveValue("");

    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    // Must stay on Step 1 and surface alert
    await expect(page.getByRole("heading", { name: "1. Identidade" })).toBeVisible();
    await expect(page.getByRole("alert").first()).toBeVisible();

    // Fill valid identity -> advances cleanly to Step 2
    await page.locator("#vp-fullname").fill("Lucas Demo Investidor");
    await page.locator("#vp-cpf").fill("52998224725");
    await page.locator("#vp-birth").fill("1995-04-10");
    await page.locator("#vp-email").fill("lucas.demo@ficticio.veropass.demo");
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByRole("heading", { name: "2. Endereço" })).toBeVisible();

    // 4. Verify live WCAG AA contrast ratios (>= 4.5:1) in BOTH Dark and Light themes
    const measureThemeContrast = async () =>
      page.evaluate(() => {
        const parseHex = (hex: string) => {
          let clean = hex.trim().replace("#", "");
          if (clean.length === 3) {
            clean = clean
              .split("")
              .map((ch) => ch + ch)
              .join("");
          }
          const n = parseInt(clean, 16);
          return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        };
        const lum = ([r, g, b]: number[]) => {
          const f = (v: number) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const ratio = (a: string, b: string) => {
          const l1 = lum(parseHex(a));
          const l2 = lum(parseHex(b));
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        };
        const cs = getComputedStyle(document.documentElement);
        const bg = cs.getPropertyValue("--vp-bg");
        const surface = cs.getPropertyValue("--vp-surface");
        const text = cs.getPropertyValue("--vp-text");
        const muted = cs.getPropertyValue("--vp-text-muted");
        const faint = cs.getPropertyValue("--vp-text-faint");
        const accent = cs.getPropertyValue("--vp-accent");
        const accentFg = cs.getPropertyValue("--vp-accent-fg");
        const warn = cs.getPropertyValue("--vp-warn");
        const warnFg = cs.getPropertyValue("--vp-warn-fg");
        const borderStrong = cs.getPropertyValue("--vp-border-strong");
        return {
          textOnSurface: ratio(text, surface),
          mutedOnSurface: ratio(muted, surface),
          faintOnSurface: ratio(faint, surface),
          accentBtn: ratio(accentFg, accent),
          warnBtn: ratio(warnFg, warn),
          borderStrongOnSurface: ratio(borderStrong, surface),
          bgOnSurfaceDistinct: bg.trim() !== surface.trim(),
        };
      });

    // Dark Mode contrast checks
    const dark = await measureThemeContrast();
    expect(dark.textOnSurface).toBeGreaterThanOrEqual(12);
    expect(dark.mutedOnSurface).toBeGreaterThanOrEqual(4.5);
    expect(dark.faintOnSurface).toBeGreaterThanOrEqual(4.5);
    expect(dark.accentBtn).toBeGreaterThanOrEqual(4.5);
    expect(dark.warnBtn).toBeGreaterThanOrEqual(4.5);
    expect(dark.borderStrongOnSurface).toBeGreaterThanOrEqual(3.0);
    expect(dark.bgOnSurfaceDistinct).toBe(true);

    // Light Mode contrast checks
    await page.getByTestId("theme-toggle-desktop").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const light = await measureThemeContrast();
    expect(light.textOnSurface).toBeGreaterThanOrEqual(12);
    expect(light.mutedOnSurface).toBeGreaterThanOrEqual(4.5);
    expect(light.faintOnSurface).toBeGreaterThanOrEqual(4.5);
    expect(light.accentBtn).toBeGreaterThanOrEqual(4.5);
    expect(light.warnBtn).toBeGreaterThanOrEqual(4.5);
    expect(light.borderStrongOnSurface).toBeGreaterThanOrEqual(3.0);
    expect(light.bgOnSurfaceDistinct).toBe(true);
  });

  test("11. Full TESTE-004 lifecycle (ViaCEP + real PNG OCR thumbnail + <8KB header + Dossier JSON + Passport) & Step-3 stay-put + auto-revocation", async ({
    page,
  }) => {
    let maxStateHeaderLength = 0;
    page.on("response", (res) => {
      const header = res.headers()["x-veropass-state"];
      if (header && header.length > maxStateHeaderLength) {
        maxStateHeaderLength = header.length;
      }
    });

    // Mock live ViaCEP response for a non-cached real São Paulo CEP
    await page.route("https://viacep.com.br/ws/04538133/json/", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          cep: "04538-133",
          logradouro: "Avenida Brigadeiro Faria Lima",
          bairro: "Itaim Bibi",
          localidade: "São Paulo",
          uf: "SP",
        }),
      });
    });

    await page.goto("/");

    // 1. Step-3 stay-put + auto-revocation regression on TESTE-001 (currentStep === 6)
    await page.getByRole("button", { name: "Análise do caso", exact: true }).click();
    await page.getByRole("button", { name: /Aprovar & Emitir Passaporte SD-JWT/ }).click();
    await page.getByRole("button", { name: "Passaporte", exact: true }).click();
    await expect(page.getByTestId("veropass-digital-passport-card")).toBeVisible();

    // Jump directly to Step 3 via Resume URL while activeCase.currentStep === 6 and upload a replacement
    await page.goto("/?profile=TESTE-001&step=3");
    await expect(page.getByRole("heading", { name: "3. Documentos & OCR" })).toBeVisible();
    await page.getByTestId("open-capture-identity").click();
    const t1Capture = page.getByTestId("document-capture-modal");
    await t1Capture.getByRole("tab", { name: "Usar o celular" }).click();
    // Real ISO 18004 SVG QR renders inside Phone tab
    await expect(t1Capture.locator('svg[role="img"]')).toBeVisible();
    await t1Capture.getByRole("button", { name: "Simular foto pelo celular" }).click();
    await expect(t1Capture).toHaveCount(0);
    // MUST stay on Step 3 (never yanked back to Step 6!)
    await expect(page.getByRole("heading", { name: "3. Documentos & OCR" })).toBeVisible();

    // Passport now displays investor-triggered automatic revocation headline (not "pelo analista")
    await page.getByRole("button", { name: "Passaporte", exact: true }).click();
    await expect(page.getByTestId("passport-revoked-state")).toContainText(
      "Passaporte revogado automaticamente",
    );

    // 2. Full blank TESTE-004 lifecycle
    await page.getByTestId("start-blank-onboarding").click();
    await expect(page.getByRole("heading", { name: "1. Identidade" })).toBeVisible();
    await page.locator("#vp-fullname").fill("Fernanda Silva QA");
    await page.locator("#vp-cpf").fill("52998224725");
    await page.locator("#vp-birth").fill("1992-08-20");
    await page.locator("#vp-email").fill("fernanda.qa@ficticio.veropass.demo");
    await page.getByRole("button", { name: "Continuar", exact: true }).click();

    // Step 2: Live ViaCEP fills street, city & UF
    await expect(page.getByRole("heading", { name: "2. Endereço" })).toBeVisible();
    await page.locator("#vp-cep").fill("04538133");
    await expect(page.getByTestId("cep-lookup-status")).toContainText("ViaCEP");
    await expect(page.locator("#vp-street")).toHaveValue(/Brigadeiro Faria Lima/);
    await expect(page.locator("#vp-city")).toHaveValue("São Paulo");
    await expect(page.locator("#vp-state")).toHaveValue("SP");
    await page.getByRole("button", { name: "Continuar", exact: true }).click();

    // Step 3: Upload real PNG sample -> Canvas thumbnail -> Confirm OCR -> visible on desktop & mobile
    await expect(page.getByRole("heading", { name: "3. Documentos & OCR" })).toBeVisible();
    const samplePngPath = path.join(
      process.cwd(),
      "public",
      "samples",
      "FICTICIO-comprovante-legivel.png",
    );
    await page.getByTestId("open-capture-proof_of_address").click();
    await page
      .getByTestId("document-capture-modal")
      .locator('input[type="file"]')
      .setInputFiles(samplePngPath);

    await expect(page.getByTestId("pending-ocr-thumbnail")).toBeVisible({ timeout: 25_000 });
    await page
      .getByRole("button", { name: /Confirmar e salvar|Registrar tentativa rejeitada/ })
      .click();
    await expect(page.getByTestId("real-doc-thumbnail")).toBeVisible();

    // Verify thumbnail also stays visible on mobile viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId("real-doc-thumbnail")).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });

    // Upload identity & tax_origin via simulated phone photo
    for (const cat of ["identity", "tax_origin"] as const) {
      await page.getByTestId(`open-capture-${cat}`).click();
      const modal = page.getByTestId("document-capture-modal");
      await modal.getByRole("tab", { name: "Usar o celular" }).click();
      await modal.getByRole("button", { name: "Simular foto pelo celular" }).click();
      await expect(modal).toHaveCount(0);
    }

    // Ensure client-side thumbnail was NEVER serialized into x-veropass-state (< 8 KB)
    expect(maxStateHeaderLength).toBeGreaterThan(100);
    expect(maxStateHeaderLength).toBeLessThan(8000);

    // Step 4 -> Step 5 (accept terms -> auto-generates W-8BEN contract v1) -> Step 6 Submit
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByRole("heading", { name: "4. Origem & Perfil" })).toBeVisible();
    await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await expect(page.getByRole("heading", { name: "5. Termos (EN + PT)" })).toBeVisible();
    const termBoxes = page.locator('main input[type="checkbox"]');
    await termBoxes.nth(0).check();
    await termBoxes.nth(1).check();
    await page.getByRole("button", { name: "Continuar", exact: true }).click();

    await expect(page.getByRole("heading", { name: "6. Revisar & Enviar" })).toBeVisible();
    await expect(page.locator("main")).toContainText("W-8BEN e cláusulas compreendidas e aceitas");
    await page.getByRole("button", { name: "Enviar para análise" }).click();
    await expect(page.getByTestId("onboarding-submitted-card")).toBeVisible();

    // Analyst Console: real thumbnail visible + JSON Dossier download valid + Approve -> Passport
    await page.getByRole("button", { name: "Abrir análise do caso" }).click();
    await expect(page.getByTestId("analyst-inline-doc-previews")).toBeVisible();
    await expect(page.getByTestId("real-doc-thumbnail")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("export-dossier-json").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("veropass-dossier-teste-004.json");
    const dlPath = await download.path();
    expect(dlPath).toBeTruthy();
    const dossierJson = JSON.parse(fs.readFileSync(dlPath!, "utf8"));
    expect(dossierJson.case.code).toBe("TESTE-004");
    expect(dossierJson.auditChainVerification.valid).toBe(true);

    await page.getByRole("button", { name: /Aprovar & Emitir Passaporte SD-JWT/ }).click();
    await page.getByRole("button", { name: "Passaporte", exact: true }).click();
    await expect(page.getByTestId("veropass-digital-passport-card")).toContainText("TESTE-004");
    await page.getByTestId("tamper-signature-btn").click();
    await expect(page.getByTestId("tamper-rejection-banner")).toContainText(
      "ASSINATURA ED25519 INVÁLIDA",
    );
  });

  test("12. Judge Audit P0: OWASP headers, reset 401 guard, ?lang=en & en-US auto-English, Blockscout direct link + HTTPS QR, Step-2 hints & W-8BEN check", async ({
    page,
    browser,
    request,
  }) => {
    // 1. Live OWASP security headers on GET /, GET /api/credentials/onchain, and POST /api/demo/reset (401)
    const homeRes = await request.get("/");
    expect(homeRes.status()).toBe(200);
    const onchainRes = await request.get("/api/credentials/onchain");
    expect(onchainRes.status()).toBe(200);
    const unauthReset = await request.post("/api/demo/reset", {
      headers: { "x-veropass-session": "e2e-unauth-reset-test" },
    });
    expect(unauthReset.status()).toBe(401);

    for (const res of [homeRes, onchainRes, unauthReset]) {
      expect(res.headers()["x-frame-options"]).toBe("DENY");
      expect(res.headers()["x-content-type-options"]).toBe("nosniff");
      expect(res.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(res.headers()["permissions-policy"]).toBe(
        "camera=(self), microphone=(), geolocation=()",
      );
    }

    // 3. ?lang=en query param lands directly in English regardless of pt-BR Playwright default
    await page.goto("/?lang=en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "Investor onboarding" })).toBeVisible();
    // Step 1 clean CPF label (no Mod-11 jargon)
    await page.getByRole("button", { name: /1.*Identity/ }).click();
    await expect(page.locator('label[for="vp-cpf"]')).toHaveText("Tax ID (CPF)");
    await expect(page.locator("main")).not.toContainText("Mod-11");

    // Step 2: 1-sentence "Why do we ask for this?" guidance on address fields (street, city, state)
    await page.getByRole("button", { name: /2.*Address/ }).click();
    await expect(page.locator("main")).toContainText(
      "Cross-checked against your utility bill to confirm where you live.",
    );
    await expect(page.locator("main")).toContainText(
      "Matches the city on your utility bill to prevent review holds.",
    );
    await expect(page.locator("main")).toContainText(
      "Completes postal-code and jurisdiction checks.",
    );

    // Step 4: plain-language income guidance (no suitability jargon)
    await page.getByRole("button", { name: /4.*Source of Funds/ }).click();
    await expect(page.locator("main")).toContainText("Confirms your planned deposit matches your income");
    await expect(page.locator("main")).not.toContainText("suitability");

    // Step 5: W-8BEN micro-comprehension check (pre-confirmed on TESTE-001)
    await page.getByRole("button", { name: /5.*Terms & W-8BEN/ }).click();
    await expect(page.getByTestId("w8ben-comprehension-check")).toBeVisible();
    await expect(page.getByTestId("w8ben-option-tax_non_us")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(page.getByTestId("w8ben-quiz-feedback")).toContainText("Correct!");

    // Interactive on blank TESTE-004: starts unanswered, gives gentle correction on wrong choice,
    // preserves choice across Step 5 -> Step 6 -> Step 5 (never falsely auto-flips wrong -> right),
    // and maintains WCAG 2.1 AA contrast (>= 4.5:1) in Light theme for both right and wrong feedback.
    await page.getByTestId("start-blank-onboarding").click();
    await page.getByRole("button", { name: /5.*Terms & W-8BEN/ }).click();
    await expect(page.getByTestId("w8ben-option-tax_non_us")).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await page.getByTestId("w8ben-option-bank_loan").click();
    await expect(page.getByTestId("w8ben-quiz-feedback")).toContainText("Not quite");
    const termBoxes = page.locator('main input[type="checkbox"]');
    await termBoxes.nth(0).check();
    await termBoxes.nth(1).check();
    await page.getByRole("button", { name: /6.*Review & Submit/ }).click();
    await page.getByRole("button", { name: /5.*Terms & W-8BEN/ }).click();
    await expect(page.getByTestId("w8ben-option-bank_loan")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("w8ben-option-tax_non_us")).toHaveAttribute("aria-checked", "false");

    // Verify Light-mode WCAG 2.1 AA contrast (>= 4.5:1) on W-8BEN feedback banners (wrong + right)
    await page.getByTestId("theme-toggle-desktop").click();
    const measureQuizContrast = async () =>
      page.evaluate(() => {
        const parse = (s: string) => {
          const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/)!;
          return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
        };
        const lum = (r: number, g: number, b: number) => {
          const a = [r, g, b].map((v) => {
            const x = v / 255;
            return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
        };
        const el = document.querySelector('[data-testid="w8ben-quiz-feedback"]')!;
        const parent = document.querySelector('[data-testid="w8ben-comprehension-check"]')!;
        const fg = parse(getComputedStyle(el).color);
        const bg = parse(getComputedStyle(el).backgroundColor);
        const pbg = parse(getComputedStyle(parent).backgroundColor);
        const a = bg[3];
        const comp = [
          Math.round(bg[0] * a + pbg[0] * (1 - a)),
          Math.round(bg[1] * a + pbg[1] * (1 - a)),
          Math.round(bg[2] * a + pbg[2] * (1 - a)),
        ];
        const l1 = lum(fg[0], fg[1], fg[2]);
        const l2 = lum(comp[0], comp[1], comp[2]);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      });
    expect(await measureQuizContrast()).toBeGreaterThanOrEqual(4.5);
    await page.getByTestId("w8ben-option-tax_non_us").click();
    await expect(page.getByTestId("w8ben-quiz-feedback")).toContainText("Correct!");
    expect(await measureQuizContrast()).toBeGreaterThanOrEqual(4.5);
    await page.getByTestId("theme-toggle-desktop").click();

    // 4. Approve TESTE-001 -> Passport shows verified Blockscout link IMMEDIATELY (without clicking Verify) + HTTPS QR payload
    await selectDemoProfile(page, "TESTE-001");
    await page.getByRole("button", { name: "Case review", exact: true }).click();
    await page.getByRole("button", { name: /Approve & Issue SD-JWT Passport/ }).click();
    await page.getByRole("button", { name: "Passport", exact: true }).click();

    const blockscoutLink = page.getByTestId("passport-blockscout-link");
    await expect(blockscoutLink).toBeVisible();
    await expect(blockscoutLink).toHaveAttribute(
      "href",
      "https://base-sepolia.blockscout.com/address/0x64b808959264a75F88742847598f2F134935057a?tab=contract",
    );
    await expect(page.getByTestId("passport-qr-block")).toHaveAttribute(
      "data-qr-value",
      /^https:\/\/veropass\.vercel\.app\/\?profile=TESTE-001&verify=0x[a-f0-9]+$/i,
    );

    // Confirm zero horizontal overflow on 390x844 mobile viewport with Blockscout bar + 104px QR
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 5. Fresh English-locale browser (en-US, no ?lang=) auto-lands in EN, persists manual PT across F5,
    // obeys ?lang=en override, and surfaces scanned QR commitment + Blockscout link on cross-device ?verify= URL
    const enContext = await browser.newContext({ locale: "en-US" });
    try {
      const enPage = await enContext.newPage();
      await enPage.goto("http://127.0.0.1:3100/");
      await expect(enPage.locator("html")).toHaveAttribute("lang", "en");
      await expect(enPage.getByRole("heading", { name: "Investor onboarding" })).toBeVisible();

      // Manual toggle to PT persists across F5 reload (localStorage > navigator.language)
      await enPage.getByRole("button", { name: "PT-BR", exact: true }).click();
      await expect(enPage.locator("html")).toHaveAttribute("lang", "pt-BR");
      await enPage.reload();
      await expect(enPage.locator("html")).toHaveAttribute("lang", "pt-BR");

      // ?lang=en overrides persisted localStorage("pt")
      await enPage.goto("http://127.0.0.1:3100/?lang=en");
      await expect(enPage.locator("html")).toHaveAttribute("lang", "en");

      // Cross-device QR scan deep-link (?profile=TESTE-001&verify=0x...) shows scanned commitment + Blockscout link
      await enPage.goto("http://127.0.0.1:3100/?profile=TESTE-001&verify=0xabcdef123456&lang=en");
      await expect(enPage.getByTestId("passport-scanned-verify-notice")).toContainText("0xabcdef123456");
      await expect(enPage.getByTestId("passport-pending-blockscout-link")).toHaveAttribute(
        "href",
        "https://base-sepolia.blockscout.com/address/0x64b808959264a75F88742847598f2F134935057a?tab=contract",
      );
    } finally {
      await enContext.close();
    }
  });
});
