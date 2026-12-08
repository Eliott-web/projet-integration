import { test, expect } from "@playwright/test";

test("affiche la page fenêtre et envoie une commande", async ({ page }) => {
  await page.route("**/api/fenetre", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ command: "open", sentAt: "2026-12-03T18:14:52.000Z" }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ lastCommand: null, brokerConnected: true }),
    });
  });

  await page.goto("/fenetre");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Aller au contenu principal" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Fenêtre", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Ouvrir" }).click();
  await expect(page.getByText(/État acctuel : ouvert/)).toBeVisible();
});
