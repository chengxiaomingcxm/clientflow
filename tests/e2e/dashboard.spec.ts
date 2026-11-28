import { expect, test } from "@playwright/test";

const email = process.env.CLIENTFLOW_E2E_EMAIL;
const password = process.env.CLIENTFLOW_E2E_PASSWORD;

const hasLiveCredentials = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
  email &&
  password,
);

test.describe("protected dashboard route", () => {
  test("sends unauthenticated visitors to /login and renders no metrics", async ({ page }) => {
    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText("Completed revenue")).toHaveCount(0);
  });
});

test.describe("live dashboard", () => {
  test.skip(
    !hasLiveCredentials,
    "NOT VERIFIED AGAINST LIVE SUPABASE - requires a linked Supabase project plus CLIENTFLOW_E2E_EMAIL / CLIENTFLOW_E2E_PASSWORD.",
  );

  test("renders KPI cards, recent projects and upcoming deadlines", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email ?? "");
    await page.getByLabel("Password").fill(password ?? "");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("Completed revenue")).toBeVisible();
    await expect(page.getByText("Total clients")).toBeVisible();
    await expect(page.getByText("Active projects")).toBeVisible();
    await expect(page.getByText("Open tasks")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Recent projects" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Upcoming deadlines" })).toBeVisible();
  });
});
