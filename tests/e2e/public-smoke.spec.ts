import { expect, test } from "@playwright/test";
import { env, expectNoPageCrash } from "./helpers";

test.describe("smoke publico", () => {
  for (const route of ["/", "/buscar", "/categorias", "/favoritos", "/perfil", "/login", "/cadastro", "/meus-pedidos"]) {
    test(`carrega ${route}`, async ({ page }) => {
      await page.goto(route);
      await expectNoPageCrash(page);
    });
  }

  test("login invalido falha fechado", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("seu@email.com").fill("invalido@example.com");
    await page.getByPlaceholder("Sua senha").fill("Senha123");
    await page.getByRole("button", { name: /^Entrar$/ }).click();
    await expect(page.getByText(/E-?mail ou senha incorretos|Erro ao fazer login/i)).toBeVisible();
  });

  test("cadastro valida senha fraca no cliente", async ({ page }) => {
    await page.goto("/cadastro");
    await page.getByPlaceholder("Seu nome completo").fill("Usuario Teste");
    await page.getByPlaceholder("seu@email.com").fill("teste@example.com");
    await page.getByPlaceholder("(75) 99999-9999").fill("(75) 99999-9999");
    await page.getByPlaceholder("Sua senha", { exact: true }).fill("fraca");
    await page.getByPlaceholder("Confirme sua senha").fill("fraca");
    await page.getByRole("button", { name: /Criar Conta|Verificando/i }).click();
    await expect(page.getByText("Senha deve ter pelo menos 8 caracteres.")).toBeVisible();
  });

  test("tracking publico exige token valido", async ({ page }) => {
    await page.goto("/pedido/00000000-0000-4000-8000-000000000000?token=invalid");
    await expect(page.getByText(/Pedido n[aã]o encontrado|Link do pedido inv[aá]lido/i)).toBeVisible();
  });

  test("tracking publico com token de teste", async ({ page }) => {
    test.skip(!env.trackingOrderId || !env.trackingToken, "Defina E2E_TRACKING_ORDER_ID e E2E_TRACKING_TOKEN.");
    await page.goto(`/pedido/${env.trackingOrderId}?token=${env.trackingToken}`);
    await expect(page.getByText(/Pedido #/i)).toBeVisible();
    await expect(page.getByText(/Status atual/i)).toBeVisible();
  });
});
