import { expect, test } from "@playwright/test";

test.describe("VeroPass E2E — HackLab Glina 2026 (Desafio 04)", () => {
  test("1. TESTE-002 cropped bill recovery (v1 -> v2) persists across reload + Anti-IDOR 403 + Forged Token 401", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "VeroPass" })).toBeVisible();

    const rejectionBanner = page
      .getByRole("alert")
      .filter({ hasText: "Não conseguimos ler o endereço" });
    await page.getByRole("button", { name: /TESTE-002/ }).click();
    await expect(rejectionBanner).toBeVisible();

    await page.getByRole("button", { name: /Reenviar Comprovante Completo \(v2\)/ }).click();
    await expect(page.getByRole("status")).toContainText("Comprovante v2 aceito");

    await page.reload();
    await expect(rejectionBanner).toHaveCount(0);

    await page.getByRole("button", { name: /2\. Cofre & Busca NL/ }).click();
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
    await page.getByRole("button", { name: /TESTE-001/ }).click();
    await expect(page.getByText("Resposta fundamentada no Cofre")).toHaveCount(0);
  });

  test("2. TESTE-003 PAUSE Compliance Agent -> Human Sign-Off -> Zero-PII SD-JWT Verification + EN toggle", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /TESTE-003/ }).click();
    await page.getByRole("button", { name: /3\. Agente IA & Analista/ }).click();

    await expect(page.getByText(/Risco Sugerido: ALTO/)).toBeVisible();
    await expect(page.getByText(/O que NÃO foi possível verificar/)).toBeVisible();
    await expect(page.getByText("SanctionsPepAgent")).toBeVisible();

    // Clickable evidence source dossier loads real synthetic public record from /api/sources/[id]
    await page.getByRole("button", { name: /Inspecionar dossiê \(\/api\/sources\/pep-2024-roberto-prado\)/ }).click();
    await expect(page.getByTestId("source-dossier-panel")).toContainText("PEP-FICT-4491");

    await page.getByRole("button", { name: /Reexecutar Agente/ }).click();
    await page.getByRole("button", { name: /Aprovar & Emitir Passaporte SD-JWT/ }).click();
    await expect(page.getByText(/CADEIA VÁLIDA/)).toBeVisible();

    await page.getByRole("button", { name: /4\. Passaporte Zero-PII/ }).click();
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
    await expect(page.getByText("International Onboarding in 5 Minutes")).toBeVisible();
    await expect(page.getByText("Zero-PII Passport (SD-JWT Verifiable Credential)")).toBeVisible();
  });

  test("3. W3C WAI keyboard-only navigation and mobile viewport (390x844) have zero overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "VeroPass" })).toBeVisible();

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
    await expect(page.getByRole("heading", { name: "VeroPass" })).toBeVisible();

    const headerMark = page.locator('header svg[viewBox="0 0 64 64"]').first();
    await expect(headerMark).toBeVisible();
    const markBox = await headerMark.boundingBox();
    expect(markBox).not.toBeNull();
    expect(markBox!.width).toBeGreaterThanOrEqual(24);
    expect(markBox!.height).toBeGreaterThanOrEqual(24);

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

    await page.getByRole("button", { name: /3\. Agente IA & Analista/ }).click();
    await page.getByRole("button", { name: /Aprovar & Emitir Passaporte SD-JWT/ }).click();
    await page.getByRole("button", { name: /4\. Passaporte Zero-PII/ }).click();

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

  test("5. Zero Portuguese leakage in EN mode across Steps 3/4, Vault SVGs, and Analyst Console", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page.getByText("International Onboarding in 5 Minutes")).toBeVisible();

    await page.getByRole("button", { name: /4.*Source of Funds/ }).click();
    await expect(page.locator("#vp-income")).toContainText("Up to R$ 10k / mo");
    await expect(page.locator("#vp-income")).not.toContainText("Até R$ 10 mil");

    await page.getByRole("button", { name: /3.*Docs & OCR/ }).click();
    await expect(page.getByText("GOVERNMENT PHOTO ID").first()).toBeVisible();

    await page.getByRole("button", { name: /3\. AI Agent & Analyst/ }).click();
    await expect(page.locator("#vp-just")).toHaveValue(/Vault evidence and synthetic public sources/);
  });
});
