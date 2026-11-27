import { describe, expect, it } from "vitest";

import {
  PROJECT_DESCRIPTION_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  isProjectId,
  isProjectStatus,
  projectSchema,
} from "@/lib/validation/projects";

const VALID_CLIENT_ID = "11111111-1111-4111-8111-111111111111";

const VALID_INPUT = {
  clientId: VALID_CLIENT_ID,
  name: "Website redesign",
  description: "Full marketing site rebuild",
  status: "in_progress",
  value: "12500.50",
  startDate: "2026-10-01",
  dueDate: "2026-12-15",
};

describe("projectSchema", () => {
  it("accepts a complete valid payload and normalises value to number", () => {
    const parsed = projectSchema.safeParse(VALID_INPUT);

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        clientId: VALID_CLIENT_ID,
        name: "Website redesign",
        description: "Full marketing site rebuild",
        status: "in_progress",
        value: 12500.5,
        startDate: "2026-10-01",
        dueDate: "2026-12-15",
      });
    }
  });

  it("normalises blank optional fields to null and blank value to 0", () => {
    const parsed = projectSchema.safeParse({
      clientId: VALID_CLIENT_ID,
      name: "  Retainer  ",
      description: "   ",
      status: "planning",
      value: " ",
      startDate: "",
      dueDate: "",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        clientId: VALID_CLIENT_ID,
        name: "Retainer",
        description: null,
        status: "planning",
        value: 0,
        startDate: null,
        dueDate: null,
      });
    }
  });

  it("rejects empty name, invalid clientId and unknown status", () => {
    const parsed = projectSchema.safeParse({
      ...VALID_INPUT,
      clientId: "not-a-uuid",
      name: "   ",
      status: "archived",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      expect(fields.clientId).toBeDefined();
      expect(fields.name).toBeDefined();
      expect(fields.status).toBeDefined();
    }
  });

  it("rejects negative values, more than two decimals, and values above numeric(12,2)", () => {
    for (const badValue of ["-10", "10.123", "abc", "10000000000"]) {
      const parsed = projectSchema.safeParse({ ...VALID_INPUT, value: badValue });
      expect(parsed.success).toBe(false);
    }
  });

  it("rejects invalid calendar dates and dueDate earlier than startDate", () => {
    const invalidDate = projectSchema.safeParse({ ...VALID_INPUT, startDate: "2026-02-31" });
    expect(invalidDate.success).toBe(false);

    const reversedDates = projectSchema.safeParse({
      ...VALID_INPUT,
      startDate: "2026-12-01",
      dueDate: "2026-11-30",
    });
    expect(reversedDates.success).toBe(false);
    if (!reversedDates.success) {
      expect(reversedDates.error.flatten().fieldErrors.dueDate).toContain(
        "Due date must be on or after the start date.",
      );
    }
  });

  it("enforces maximum lengths on name and description", () => {
    const tooLongName = projectSchema.safeParse({
      ...VALID_INPUT,
      name: "a".repeat(PROJECT_NAME_MAX_LENGTH + 1),
    });
    expect(tooLongName.success).toBe(false);

    const tooLongDescription = projectSchema.safeParse({
      ...VALID_INPUT,
      description: "b".repeat(PROJECT_DESCRIPTION_MAX_LENGTH + 1),
    });
    expect(tooLongDescription.success).toBe(false);
  });

  it("strips any injected ownership fields", () => {
    const parsed = projectSchema.safeParse({
      ...VALID_INPUT,
      user_id: "99999999-9999-4999-8999-999999999999",
      id: "88888888-8888-4888-8888-888888888888",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect("user_id" in parsed.data).toBe(false);
      expect("id" in parsed.data).toBe(false);
    }
  });
});

describe("project helpers", () => {
  it("validates UUIDs and project statuses", () => {
    expect(isProjectId(VALID_CLIENT_ID)).toBe(true);
    expect(isProjectId("bad-id")).toBe(false);

    expect(isProjectStatus("planning")).toBe(true);
    expect(isProjectStatus("completed")).toBe(true);
    expect(isProjectStatus("unknown")).toBe(false);
  });
});
