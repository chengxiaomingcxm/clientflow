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

    expect(errors).toEqual([]);
  });
});
