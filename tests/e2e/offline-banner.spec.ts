import { expect, test } from "@playwright/test";

const OFFLINE_TEXT = "Sem conexão. Algumas informações podem estar desatualizadas.";

test.describe("aviso de sem conexão", () => {
  test("aparece quando a conexão cai e some quando volta", async ({ page, context }) => {
    await page.goto("/");
    const banner = page.getByRole("status").filter({ hasText: OFFLINE_TEXT });
    await expect(banner).toHaveCount(0);

    await context.setOffline(true);
    await expect(banner).toBeVisible();

    await context.setOffline(false);
    await expect(banner).toHaveCount(0);
  });

  test("aparece logo de início ao abrir o app já offline", async ({ page, context }) => {
    await page.goto("/");
    // Opening offline depends on the shell saved by the service worker, which only
    // exists in the production build (vite preview). It assumes the page as soon
    // as it finishes saving the shell.
    const controlled = await page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          if (!("serviceWorker" in navigator)) return resolve(false);
          if (navigator.serviceWorker.controller) return resolve(true);
          navigator.serviceWorker.addEventListener("controllerchange", () => resolve(true));
          setTimeout(() => resolve(false), 20_000);
        }),
    );
    test.skip(!controlled, "Sem service worker: rode contra o vite preview.");

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByText(OFFLINE_TEXT)).toBeVisible();
  });
});
