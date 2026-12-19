import { expect, test } from "@playwright/test";
import {
  clickFirstVisibleByRole,
  env,
  hasCredentials,
  login,
  maybeFillFirstVisible,
} from "./helpers";

test.describe("admin e proprietario", () => {
  test("admin acessa painel", async ({ page }) => {
    test.skip(!hasCredentials("admin"), "Defina E2E_ADMIN_EMAIL e E2E_ADMIN_PASSWORD.");
    await login(page, env.adminEmail, env.adminPassword, "/admin");
    await page.goto("/admin");
    await expect(page.getByText(/Admin|Comércios|Banners|Modais/i).first()).toBeVisible();
  });

  test("proprietario acessa negocios, cardapio e pedidos", async ({ page }) => {
    test.skip(!hasCredentials("owner"), "Defina E2E_OWNER_EMAIL e E2E_OWNER_PASSWORD.");
    await login(page, env.ownerEmail, env.ownerPassword, "/meus-negocios");
    await page.goto("/meus-negocios");
    await expect(page.getByText(/Meus Negócios|Cardapio|Pedidos|Reviews/i).first()).toBeVisible();

    if (env.runMutations) {
      await clickFirstVisibleByRole(page, /Cardapio|Pedidos|Configurações|Configuracoes/i);
      await maybeFillFirstVisible(page, "Chave Pix", "teste-pix@example.com");
      await clickFirstVisibleByRole(page, /Salvar configuracoes|Salvar configurações/i);
      await expect(page.getByText(/salvas|salvo|sucesso/i).first()).toBeVisible();
    }
  });
});

test.describe("pedido e tracking", () => {
  test("cliente consegue abrir cardapio publico", async ({ page }) => {
    test.skip(!env.menuSlug, "Defina E2E_MENU_SLUG.");
    await page.goto(`/cardapio/${env.menuSlug}`);
    await expect(page.getByPlaceholder("Buscar no cardápio...")).toBeVisible();
  });

  test("cliente cria pedido de retirada sem Pix", async ({ page }) => {
    test.skip(!env.runMutations, "Defina E2E_RUN_MUTATIONS=true para criar pedido real.");
    test.skip(!env.menuSlug || !hasCredentials("customer"), "Defina E2E_MENU_SLUG e credenciais de cliente.");

    await login(page, env.customerEmail, env.customerPassword, `/cardapio/${env.menuSlug}`);
    await page.goto(`/cardapio/${env.menuSlug}`);
    await page.locator("article button, [data-testid='menu-item'] button").first().click();

    const addButton = page.getByRole("button", { name: /Adicionar/i }).first();
    if (await addButton.isVisible()) {
      await addButton.click();
    }

    await page.getByText(/item|itens/i).last().click();
    await clickFirstVisibleByRole(page, /Retirada/i);
    await page.getByPlaceholder("Nome completo").fill("Cliente E2E");
    await page.getByPlaceholder("WhatsApp").fill("(75) 99999-9999");
    await clickFirstVisibleByRole(page, /Dinheiro|Cartao na entrega|Cartão na entrega/i);
    await page.getByRole("button", { name: /Enviar pedido/i }).click();
    await expect(page).toHaveURL(/\/pedido\/.+token=/);
    await expect(page.getByText(/Pedido #|Status atual/i).first()).toBeVisible();
  });

  test("upload de comprovante Pix usa tracking existente", async ({ page }) => {
    test.skip(!env.runMutations, "Defina E2E_RUN_MUTATIONS=true para enviar comprovante real.");
    test.skip(!env.trackingOrderId || !env.trackingToken || !hasCredentials("customer"), "Defina tracking e cliente.");

    await login(page, env.customerEmail, env.customerPassword, `/pedido/${env.trackingOrderId}?token=${env.trackingToken}`);
    await page.goto(`/pedido/${env.trackingOrderId}?token=${env.trackingToken}`);
    await expect(page.getByText(/Pix|Status atual/i).first()).toBeVisible();
    await expect(page.getByText(/Anexar comprovante|Comprovante enviado|Pagamento confirmado/i).first()).toBeVisible();
  });
});
