import { expect, type Page } from "@playwright/test";

export const env = {
  customerEmail: process.env.E2E_CUSTOMER_EMAIL || "",
  customerPassword: process.env.E2E_CUSTOMER_PASSWORD || "",
  adminEmail: process.env.E2E_ADMIN_EMAIL || "",
  adminPassword: process.env.E2E_ADMIN_PASSWORD || "",
  ownerEmail: process.env.E2E_OWNER_EMAIL || "",
  ownerPassword: process.env.E2E_OWNER_PASSWORD || "",
  menuSlug: process.env.E2E_MENU_SLUG || "",
  testBusinessId: process.env.E2E_TEST_BUSINESS_ID || "",
  trackingOrderId: process.env.E2E_TRACKING_ORDER_ID || "",
  trackingToken: process.env.E2E_TRACKING_TOKEN || "",
  runMutations: process.env.E2E_RUN_MUTATIONS === "true",
  runSignup: process.env.E2E_RUN_SIGNUP === "true",
};

export function hasCredentials(kind: "customer" | "admin" | "owner") {
  if (kind === "customer") return Boolean(env.customerEmail && env.customerPassword);
  if (kind === "admin") return Boolean(env.adminEmail && env.adminPassword);
  return Boolean(env.ownerEmail && env.ownerPassword);
}

export async function expectNoPageCrash(page: Page) {
  await expect(page.locator("body")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/erro inesperado|application error/i);
}

export async function login(
  page: Page,
  email: string,
  password: string,
  redirect = "/perfil",
) {
  await page.goto(`/login?redirect=${encodeURIComponent(redirect)}`);
  await page.getByPlaceholder("seu@email.com").fill(email);
  await page.getByPlaceholder("Sua senha").fill(password);
  await page.getByRole("button", { name: /^Entrar$/ }).click();
  await page.waitForLoadState("networkidle");
}

export async function logoutFromProfile(page: Page) {
  await page.goto("/perfil");
  // click() waits for the profile to load; isVisible() checked before the button existed and skipped the logout.
  await page.getByText("Sair da conta").click();
  await page.waitForLoadState("networkidle");
}

export async function maybeFillFirstVisible(page: Page, placeholder: string, value: string) {
  const field = page.getByPlaceholder(placeholder).first();
  if (await field.isVisible()) {
    await field.fill(value);
    return true;
  }
  return false;
}

export async function clickFirstVisibleByRole(
  page: Page,
  name: string | RegExp,
  exact = false,
) {
  const button = page.getByRole("button", { name, exact }).first();
  if (await button.isVisible()) {
    await button.click();
    return true;
  }
  return false;
}
