import { expect, test, type Page } from "@playwright/test";

/**
 * 项目管理端到端测试（Phase 3）。
 *
 * 与 `tests/e2e/clients.spec.ts` 一致分为两组：
 *  - 无需凭证：验证未登录访问 `/projects/**` 一律重定向至 `/login` 且不泄露项目数据（CI 必跑）。
 *  - 需要真实 Supabase：验证项目列表与表单提交流程（未配置测试账号时自动跳过）。
 */

const email = process.env.CLIENTFLOW_E2E_EMAIL;
const password = process.env.CLIENTFLOW_E2E_PASSWORD;

const hasLiveCredentials = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
  email &&
  password,
);

const UNKNOWN_PROJECT_ID = "00000000-0000-4000-8000-000000000000";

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

test.describe("protected project routes", () => {
  test("sends a visitor without a session from /projects to the login page", async ({ page }) => {
    await page.goto("/projects");

    await expect(page).toHaveURL(/\/login/);
    expect(nextParam(page.url())).toBe("/projects");
  });

  test("sends a visitor without a session away from /projects/new", async ({ page }) => {
    await page.goto("/projects/new");

    await expect(page).toHaveURL(/\/login/);
    expect(nextParam(page.url())).toBe("/projects/new");
  });

  test("sends a visitor without a session away from a project detail URL", async ({ page }) => {
    await page.goto(`/projects/${UNKNOWN_PROJECT_ID}`);

    await expect(page).toHaveURL(/\/login/);
    expect(nextParam(page.url())).toBe(`/projects/${UNKNOWN_PROJECT_ID}`);
  });

  test("sends a visitor without a session away from a project edit URL", async ({ page }) => {
    await page.goto(`/projects/${UNKNOWN_PROJECT_ID}/edit`);

    await expect(page).toHaveURL(/\/login/);
    expect(nextParam(page.url())).toBe(`/projects/${UNKNOWN_PROJECT_ID}/edit`);
  });

  test("never renders project data without a session", async ({ page }) => {
    await page.goto("/projects");

    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "New project" })).toHaveCount(0);
  });
});

test.describe("live project management", () => {
  test.skip(
    !hasLiveCredentials,
    "NOT VERIFIED AGAINST LIVE SUPABASE - requires a linked Supabase project plus CLIENTFLOW_E2E_EMAIL / CLIENTFLOW_E2E_PASSWORD.",
  );

  test("renders the projects list page and status filter controls", async ({ page }) => {
    await signIn(page);

    await page.goto("/projects");

    await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New project" })).toHaveAttribute(
      "href",
      "/projects/new",
    );
    await expect(page.getByRole("navigation", { name: "Filter projects by status" })).toBeVisible();
  });
});
