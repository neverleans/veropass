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
});
