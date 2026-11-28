import { z } from "zod";

import type { TaskPriority, TaskStatus } from "@/types/database";

/**
 * 任务记录的共享校验规则（Phase 4）。
 * 约束与 `supabase/migrations/20260921000000_init_clientflow_schema.sql` 对齐：
 *  - `tasks_title_check` — 去首尾空白后 1..200 字符
 *  - `task_status` 枚举   — todo | in_progress | done
 *  - `task_priority` 枚举 — low | medium | high
 */

export const TASK_TITLE_MAX_LENGTH = 200;
export const TASK_DESCRIPTION_MAX_LENGTH = 2000;

export const TASK_STATUSES = [
  "todo",
  "in_progress",
  "done",
] as const satisfies readonly TaskStatus[];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export const TASK_PRIORITIES = ["low", "medium", "high"] as const satisfies readonly TaskPriority[];

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const taskStatusSchema = z.enum(TASK_STATUSES, {
  error: "Choose a valid task status.",
});

export const taskPrioritySchema = z.enum(TASK_PRIORITIES, {
  error: "Choose a valid task priority.",
});

export const taskTitleSchema = z
  .string({ error: "Enter a task title." })
  .trim()
  .min(1, { error: "Task title must be at least 1 character." })
  .max(TASK_TITLE_MAX_LENGTH, {
    error: `Task title must be at most ${TASK_TITLE_MAX_LENGTH} characters.`,
  });

export const taskProjectIdSchema = z.uuid({
  error: "Choose a valid project.",
});

export const optionalTaskDescriptionSchema = z
  .string()
  .trim()
  .max(TASK_DESCRIPTION_MAX_LENGTH, {
    error: `Description must be at most ${TASK_DESCRIPTION_MAX_LENGTH} characters.`,
  })
  .default("")
  .transform((value) => (value.length > 0 ? value : null));

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidCalendarDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export const optionalTaskDueDateSchema = z
  .string()
  .trim()
  .default("")
  .transform((value) => (value.length > 0 ? value : null))
  .refine((value) => value === null || isValidCalendarDate(value), {
    error: "Enter a valid due date (YYYY-MM-DD).",
  });

/** 创建与编辑任务共用的校验 Schema；不包含 `user_id` 或 `id`。 */
export const taskSchema = z.object({
  projectId: taskProjectIdSchema,
  title: taskTitleSchema,
  description: optionalTaskDescriptionSchema,
  status: taskStatusSchema,
  priority: taskPrioritySchema,
  dueDate: optionalTaskDueDateSchema,
});

export const taskIdSchema = z.uuid({ error: "That task reference is not valid." });

export type TaskInput = z.infer<typeof taskSchema>;

export function isTaskId(value: string): boolean {
  return taskIdSchema.safeParse(value).success;
}

export function isTaskStatus(value: string): value is TaskStatus {
  return taskStatusSchema.safeParse(value).success;
}

export function isTaskPriority(value: string): value is TaskPriority {
  return taskPrioritySchema.safeParse(value).success;
}
