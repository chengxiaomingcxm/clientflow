import { expect, test } from "@playwright/test";

test.describe("protected team and billing routes", () => {
  test("redirects unauthenticated visitors away from /team to /login", async ({ page }) => {
    await page.goto("/team");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { level: 1, name: "Team & Roles" })).toHaveCount(0);
  });

  test("redirects unauthenticated visitors away from /billing to /login", async ({ page }) => {
    await page.goto("/billing");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { level: 1, name: "Billing & Plans" })).toHaveCount(0);
  });
});
