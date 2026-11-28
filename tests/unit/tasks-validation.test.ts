import { describe, expect, it } from "vitest";

import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  isTaskId,
  isTaskPriority,
  isTaskStatus,
  taskSchema,
} from "@/lib/validation/tasks";

const VALID_PROJECT_ID = "11111111-1111-4111-8111-111111111111";

const VALID_INPUT = {
  projectId: VALID_PROJECT_ID,
  title: "Design homepage wireframe",
  description: "Include desktop and mobile breakpoints",
  status: "in_progress",
  priority: "high",
  dueDate: "2026-12-10",
};

describe("taskSchema", () => {
  it("accepts a valid payload and trims strings", () => {
    const parsed = taskSchema.safeParse(VALID_INPUT);

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual(VALID_INPUT);
    }
  });

  it("normalises blank optional description and dueDate to null", () => {
    const parsed = taskSchema.safeParse({
      projectId: VALID_PROJECT_ID,
      title: "  Send kickoff notes  ",
      description: "   ",
      status: "todo",
      priority: "low",
      dueDate: "",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        projectId: VALID_PROJECT_ID,
        title: "Send kickoff notes",
        description: null,
        status: "todo",
        priority: "low",
        dueDate: null,
      });
    }
  });

  it("rejects empty title, invalid projectId, status, priority and calendar date", () => {
    const parsed = taskSchema.safeParse({
      projectId: "bad-uuid",
      title: "   ",
      description: "",
      status: "blocked",
      priority: "urgent",
      dueDate: "2026-02-30",
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      expect(fields.projectId).toBeDefined();
      expect(fields.title).toBeDefined();
      expect(fields.status).toBeDefined();
      expect(fields.priority).toBeDefined();
      expect(fields.dueDate).toBeDefined();
    }
  });

  it("enforces max length limits and strips injected user_id", () => {
    expect(
      taskSchema.safeParse({ ...VALID_INPUT, title: "a".repeat(TASK_TITLE_MAX_LENGTH + 1) })
        .success,
    ).toBe(false);
    expect(
      taskSchema.safeParse({
        ...VALID_INPUT,
        description: "b".repeat(TASK_DESCRIPTION_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);

    const stripped = taskSchema.safeParse({
      ...VALID_INPUT,
      user_id: "99999999-9999-4999-8999-999999999999",
    });
    expect(stripped.success).toBe(true);
    if (stripped.success) {
      expect("user_id" in stripped.data).toBe(false);
    }
  });
});

describe("task helpers", () => {
  it("validates UUIDs, statuses and priorities", () => {
    expect(isTaskId(VALID_PROJECT_ID)).toBe(true);
    expect(isTaskId("invalid")).toBe(false);
    expect(isTaskStatus("done")).toBe(true);
    expect(isTaskStatus("cancelled")).toBe(false);
    expect(isTaskPriority("high")).toBe(true);
    expect(isTaskPriority("critical")).toBe(false);
  });
});
