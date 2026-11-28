import { expect, test, type Page } from "@playwright/test";

const email = process.env.CLIENTFLOW_E2E_EMAIL;
const password = process.env.CLIENTFLOW_E2E_PASSWORD;

const hasLiveCredentials = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
  email &&
  password,
);

const UNKNOWN_TASK_ID = "00000000-0000-4000-8000-000000000000";

function nextParam(url: string): string | null {
  return new URL(url).searchParams.get("next");
}

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email ?? "");
  await page.getByLabel("Password").fill(password ?? "");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("protected task routes", () => {
  test("sends a visitor without a session from /tasks to /login", async ({ page }) => {
    await page.goto("/tasks");

    await expect(page).toHaveURL(/\/login/);
    expect(nextParam(page.url())).toBe("/tasks");
  });

  test("sends a visitor without a session away from /tasks/new", async ({ page }) => {
    await page.goto("/tasks/new");

    await expect(page).toHaveURL(/\/login/);
    expect(nextParam(page.url())).toBe("/tasks/new");
  });

  test("sends a visitor without a session away from /tasks/[taskId]/edit", async ({ page }) => {
    await page.goto(`/tasks/${UNKNOWN_TASK_ID}/edit`);

    await expect(page).toHaveURL(/\/login/);
    expect(nextParam(page.url())).toBe(`/tasks/${UNKNOWN_TASK_ID}/edit`);
  });

  test("never renders task data without a session", async ({ page }) => {
    await page.goto("/tasks");

    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toHaveCount(0);
  });
});

test.describe("live task management", () => {
  test.skip(
    !hasLiveCredentials,
    "NOT VERIFIED AGAINST LIVE SUPABASE - requires a linked Supabase project plus CLIENTFLOW_E2E_EMAIL / CLIENTFLOW_E2E_PASSWORD.",
  );

  test("renders the tasks list page with status and priority filters", async ({ page }) => {
    await signIn(page);

    await page.goto("/tasks");

    await expect(page.getByRole("heading", { level: 1, name: "Tasks" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New task" })).toHaveAttribute(
      "href",
      "/tasks/new",
    );
    await expect(page.getByRole("navigation", { name: "Filter tasks by status" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Filter tasks by priority" })).toBeVisible();
  });
});
