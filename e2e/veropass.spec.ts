import { expect, test } from "@playwright/test";

test.describe("VeroPass E2E — HackLab Glina 2026 (Desafio 04)", () => {
  test("1. TESTE-002 cropped bill recovery (v1 -> v2) persists across page reload (F5)", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "VeroPass" })).toBeVisible();

    // Switch to TESTE-002 (cropped proof of address)
    const rejectionBanner = page
      .getByRole("alert")
      .filter({ hasText: "Não conseguimos ler o endereço" });
    await page.getByRole("button", { name: /TESTE-002/ }).click();
    await expect(rejectionBanner).toBeVisible();

    // Re-upload complete v2 without losing any form fields
    await page.getByRole("button", { name: /Reenviar Comprovante Completo \(v2\)/ }).click();
    await expect(page.getByRole("status")).toContainText("Comprovante v2 aceito");

    // Reload page (F5) and confirm server-saved state persists (04-guia.md L35)
    await page.reload();
    await expect(rejectionBanner).toHaveCount(0);

    // Inspect v1 -> v2 history inside Vault & run NL Search + Anti-IDOR proof
    await page.getByRole("button", { name: /2\. Cofre & Busca NL/ }).click();
    await expect(page.getByText("v1 · Rejeitado")).toBeVisible();
    await expect(page.getByText("v2 · OCR Verificado")).toBeVisible();

    await page.getByRole("button", { name: "Qual o endereço do cliente?" }).click();
    await expect(page.getByText("Resposta fundamentada no Cofre")).toBeVisible();

    await page.getByRole("button", { name: /Disparar Teste Anti-IDOR Real/ }).click();
    await expect(page.getByText(/HTTP 403 · SERVIDOR BLOQUEOU ACESSO CRUZADO/)).toBeVisible();
    await expect(page.getByText(/"code": "IDOR_FORBIDDEN"/)).toBeVisible();
  });

  test("2. TESTE-003 PAUSE Compliance Agent -> Human Sign-Off -> Zero-PII SD-JWT Verification + EN toggle", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /TESTE-003/ }).click();
    await page.getByRole("button", { name: /3\. Agente IA & Analista/ }).click();

    await expect(page.getByText(/Risco Sugerido: ALTO/)).toBeVisible();
    await expect(page.getByText(/O que NÃO foi possível verificar/)).toBeVisible();

    // Re-run agent live and record mandatory human decision
    await page.getByRole("button", { name: /Reexecutar Agente/ }).click();
    await page.getByRole("button", { name: /Aprovar & Emitir Passaporte SD-JWT/ }).click();
    await expect(page.getByText(/CADEIA VÁLIDA/)).toBeVisible();

    // Open Zero-PII Passport, verify Ed25519 SD-JWT, inspect MIT Solidity contract
    await page.getByRole("button", { name: /4\. Passaporte Zero-PII/ }).click();
    await page.getByRole("button", { name: /Gerar & Verificar Prova SD-JWT/ }).click();
    await expect(page.getByText(/ED25519 SIGNATURE & _SD DIGESTS VALID/)).toBeVisible();
    await expect(page.getByText(/piiExposed: false/)).toBeVisible();

    await page.getByRole("button", { name: /Inspecionar contrato Solidity/ }).click();
    await expect(page.getByText(/contract EligibilityRegistry/)).toBeVisible();

    // Bilingual EN switch for international judge Joe Yoder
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

    // Keyboard Tab navigation moves focus onto interactive controls cleanly
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const activeTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(["BUTTON", "INPUT", "A", "SELECT"]).toContain(activeTag);

    // Zero horizontal overflow on mobile viewport
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);
  });
});
