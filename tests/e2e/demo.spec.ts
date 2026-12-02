import { expect, test } from "@playwright/test";

test.describe("interactive demo mode", () => {
  test("renders /demo without authentication and updates counts when toggling tasks", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/demo");

    await expect(page.getByText("Interactive demo mode")).toBeVisible();
    await expect(page.getByText("$14,200.00", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Tasks" }).click();
    const markDone = page.getByRole("button", { name: "Mark done" }).first();
    await expect(markDone).toBeVisible();
    await markDone.click();

    await page.getByRole("button", { name: "Dashboard" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

    await page.getByRole("button", { name: "Team & Roles" }).click();
    await expect(page.getByRole("heading", { name: "Role permissions matrix" })).toBeVisible();

    await page.getByRole("button", { name: "Billing & Plans" }).click();
    await expect(page.getByRole("heading", { name: "Invoice history" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("converts a client brief via AI Intake and updates demo dashboard pipeline", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/demo");
    await page.getByRole("button", { name: "AI Intake" }).click();

    await page.getByRole("button", { name: /Generate Structured Plan/i }).click();
    await expect(page.getByText(/Review & Edit Structured Proposal/i)).toBeVisible();

    await page.getByRole("button", { name: /Approve & Add to Demo Workspace/i }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Pipeline: $41,600.00")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("toggles between English and Simplified Chinese on /demo", async ({ page }) => {
    await page.goto("/demo");

    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await page.getByRole("button", { name: /Switch language to Simplified Chinese/i }).click();
    await expect(page.getByRole("heading", { level: 1, name: "仪表盘" })).toBeVisible();

    await page.getByRole("button", { name: /Switch language to English/i }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  });
});
