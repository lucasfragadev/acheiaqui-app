import { expect, test } from "@playwright/test";
import { env, hasCredentials, login, logoutFromProfile } from "./helpers";

test.describe("auth e perfil", () => {
  test("cadastro de usuario de teste", async ({ page }) => {
    test.skip(!env.runSignup, "Defina E2E_RUN_SIGNUP=true para criar conta real.");

    const suffix = Date.now();
    const email = `e2e-${suffix}@example.com`;
    await page.goto("/cadastro");
    await page.getByPlaceholder("Seu nome completo").fill("Usuario E2E");
    await page.getByPlaceholder("seu@email.com").fill(email);
    await page.getByPlaceholder("(75) 99999-9999").fill("(75) 99999-9999");
    await page.getByPlaceholder("Sua senha").fill("SenhaE2E123");
    await page.getByPlaceholder("Confirme sua senha").fill("SenhaE2E123");
    await page.getByRole("button", { name: /Criar Conta|Verificando/i }).click();
    await expect(page.getByText(/verifique|email|cadastrado|conta/i)).toBeVisible();
  });

  test("login, editar perfil e logout", async ({ page }) => {
    test.skip(!hasCredentials("customer"), "Defina E2E_CUSTOMER_EMAIL e E2E_CUSTOMER_PASSWORD.");

    await login(page, env.customerEmail, env.customerPassword, "/perfil");
    await page.goto("/perfil");
    await expect(page.getByText("Meu Perfil").first()).toBeVisible();

    if (env.runMutations) {
      await page.getByRole("button", { name: /Editar/i }).click();
      await page.getByPlaceholder("Conte um pouco sobre você...").fill(`Perfil E2E ${Date.now()}`);
      await page.getByRole("button", { name: /Salvar/i }).click();
      await expect(page.getByText(/Perfil atualizado com sucesso/i)).toBeVisible();
    }

    await logoutFromProfile(page);
    await page.goto("/perfil");
    await expect(page.getByText(/Faça login|Entrar/i)).toBeVisible();
  });

  test("cliente autenticado abre meus pedidos da conta", async ({ page }) => {
    test.skip(
      !hasCredentials("customer"),
      "Defina E2E_CUSTOMER_EMAIL e E2E_CUSTOMER_PASSWORD.",
    );

    await login(page, env.customerEmail, env.customerPassword, "/meus-pedidos");
    await page.goto("/meus-pedidos");
    await expect(
      page.getByRole("heading", { name: "Meus pedidos" }),
    ).toBeVisible();
    await expect(
      page.getByText(/Pedido #|Nenhum pedido na sua conta/i).first(),
    ).toBeVisible();
  });
});
