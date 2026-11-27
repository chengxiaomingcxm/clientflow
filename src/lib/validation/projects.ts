import { z } from "zod";

import type { ProjectStatus } from "@/types/database";

/**
 * 项目记录的共享校验规则（Phase 3）。
 *
 * 创建表单、编辑表单与 Server Actions 共享同一份 Zod Schema，确保约束与
 * `supabase/migrations/20260921000000_init_clientflow_schema.sql` 对齐：
 *
 *  - `projects_name_check`   — 去首尾空白后 1..200 字符
 *  - `projects_value_check`  — `numeric(12, 2)` 且 >= 0（最大 9999999999.99）
 *  - `projects_dates_check`  — 若同时填写起止日期，则 `due_date >= start_date`
 *  - `project_status` 枚举   — planning | in_progress | on_hold | completed | cancelled
 */

export const PROJECT_NAME_MAX_LENGTH = 200;
export const PROJECT_DESCRIPTION_MAX_LENGTH = 2000;
export const PROJECT_MAX_VALUE = 9_999_999_999.99;

export const PROJECT_STATUSES = [
  "planning",
  "in_progress",
  "on_hold",
  "completed",
  "cancelled",
] as const satisfies readonly ProjectStatus[];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: "Planning",
  in_progress: "In progress",
  on_hold: "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const projectStatusSchema = z.enum(PROJECT_STATUSES, {
  error: "Choose a valid project status.",
});

export const projectNameSchema = z
  .string({ error: "Enter a project name." })
  .trim()
  .min(1, { error: "Project name must be at least 1 character." })
  .max(PROJECT_NAME_MAX_LENGTH, {
    error: `Project name must be at most ${PROJECT_NAME_MAX_LENGTH} characters.`,
  });

export const projectClientIdSchema = z.uuid({
  error: "Choose a valid client.",
});

export const optionalProjectDescriptionSchema = z
  .string()
  .trim()
  .max(PROJECT_DESCRIPTION_MAX_LENGTH, {
    error: `Description must be at most ${PROJECT_DESCRIPTION_MAX_LENGTH} characters.`,
  })
  .default("")
  .transform((value) => (value.length > 0 ? value : null));

const CURRENCY_PATTERN = /^\d+(?:\.\d{1,2})?$/;

/**
 * 校验项目金额（接受表单字符串或数字，空白默认为 0）。
 */
export const projectValueSchema = z
  .union([z.string(), z.number()])
  .default("0")
  .transform((raw) => (typeof raw === "number" ? String(raw) : raw.trim()))
  .transform((text) => (text.length === 0 ? "0" : text))
  .refine((text) => CURRENCY_PATTERN.test(text), {
    error: "Enter a non-negative amount with up to 2 decimal places.",
  })
  .transform((text) => Number(text))
  .refine((num) => Number.isFinite(num) && num >= 0 && num <= PROJECT_MAX_VALUE, {
    error: "Project value must be between 0 and 9,999,999,999.99.",
  });

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 检查字符串是否为真实存在的 YYYY-MM-DD 日历日期。 */
function isValidCalendarDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);

  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function optionalDateSchema(label: string) {
  return z
    .string()
    .trim()
    .default("")
    .transform((value) => (value.length > 0 ? value : null))
    .refine((value) => value === null || isValidCalendarDate(value), {
      error: `Enter a valid ${label} (YYYY-MM-DD).`,
    });
}

export const optionalProjectStartDateSchema = optionalDateSchema("start date");
export const optionalProjectDueDateSchema = optionalDateSchema("due date");

/**
 * 创建与编辑项目共用的校验 Schema。
 * 不包含 `user_id` 或 `id`：所有权始终来自服务端已验证的 Session。
 */
export const projectSchema = z
  .object({
    clientId: projectClientIdSchema,
    name: projectNameSchema,
    description: optionalProjectDescriptionSchema,
    status: projectStatusSchema,
    value: projectValueSchema,
    startDate: optionalProjectStartDateSchema,
    dueDate: optionalProjectDueDateSchema,
  })
  .superRefine((data, ctx) => {
    if (data.startDate !== null && data.dueDate !== null && data.dueDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["dueDate"],
        message: "Due date must be on or after the start date.",
      });
    }
  });

export const projectIdSchema = z.uuid({ error: "That project reference is not valid." });

export type ProjectInput = z.infer<typeof projectSchema>;
export type ProjectIdInput = z.infer<typeof projectIdSchema>;

export function isProjectId(value: string): boolean {
  return projectIdSchema.safeParse(value).success;
}

export function isProjectStatus(value: string): value is ProjectStatus {
  return projectStatusSchema.safeParse(value).success;
}
