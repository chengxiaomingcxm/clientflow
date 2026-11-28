import { z } from "zod";

import {
  clientIdSchema,
  clientNameSchema,
  optionalClientCompanySchema,
  optionalClientEmailSchema,
  optionalClientNotesSchema,
  optionalClientPhoneSchema,
} from "@/lib/validation/clients";
import {
  optionalProjectDescriptionSchema,
  optionalProjectDueDateSchema,
  optionalProjectStartDateSchema,
  projectNameSchema,
  projectValueSchema,
} from "@/lib/validation/projects";
import {
  optionalTaskDescriptionSchema,
  optionalTaskDueDateSchema,
  taskPrioritySchema,
  taskTitleSchema,
} from "@/lib/validation/tasks";

/**
 * AI 需求立项与工作量拆解（AI Brief-to-Project Intake）的共享校验契约。
 *
 * 所有 AI 生成结果在展示或持久化前都必须经过同一套 Zod Schema 校验，
 * 并复用了 clients / projects / tasks 的字段级约束，确保：
 *  1. LLM 输出（或 Prompt Injection）永远无法突破数据库字段约束；
 *  2. 永远不接受 `user_id` / `owner_id` / `id` 等越权字段；
 *  3. 人工复核表单与服务端 Server Action 共享完全一致的校验规则。
 */

export const AI_BRIEF_MIN_LENGTH = 10;
export const AI_BRIEF_MAX_LENGTH = 6000;
export const AI_PROPOSAL_MAX_TASKS = 10;
export const AI_PROPOSAL_MAX_NOTES = 6;

export const AI_INTAKE_PROJECT_STATUSES = ["planning", "in_progress", "on_hold"] as const;

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** 将 `null` / `undefined` 规范化为空字符串，使服务端二次校验对 `AiIntakeCommitInput` 完全幂等。 */
function nullableToEmpty<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess((value) => (value === null || value === undefined ? "" : value), schema);
}

/** 待解析的原始客户需求输入校验。 */
export const aiBriefInputSchema = z.object({
  brief: z
    .string({ error: "Paste a client brief, email, or meeting note." })
    .trim()
    .min(AI_BRIEF_MIN_LENGTH, {
      error: `Enter at least ${AI_BRIEF_MIN_LENGTH} characters so the intake engine has enough context.`,
    })
    .max(AI_BRIEF_MAX_LENGTH, {
      error: `Brief must be at most ${AI_BRIEF_MAX_LENGTH} characters.`,
    }),
  referenceDate: z
    .string()
    .trim()
    .regex(ISO_DATE_PATTERN, { error: "Reference date must use YYYY-MM-DD format." })
    .optional(),
});

export const aiProposedClientSchema = z.object({
  name: clientNameSchema,
  company: nullableToEmpty(optionalClientCompanySchema),
  email: nullableToEmpty(optionalClientEmailSchema),
  phone: nullableToEmpty(optionalClientPhoneSchema),
  notes: nullableToEmpty(optionalClientNotesSchema),
});

export const aiProposedProjectSchema = z
  .object({
    name: projectNameSchema,
    description: nullableToEmpty(optionalProjectDescriptionSchema),
    status: z.enum(AI_INTAKE_PROJECT_STATUSES).default("planning"),
    value: projectValueSchema,
    startDate: nullableToEmpty(optionalProjectStartDateSchema),
    dueDate: nullableToEmpty(optionalProjectDueDateSchema),
  })
  .refine(
    (data) => data.startDate === null || data.dueDate === null || data.dueDate >= data.startDate,
    {
      path: ["dueDate"],
      error: "Due date must be on or after the start date.",
    },
  );

export const aiProposedTaskSchema = z.object({
  title: taskTitleSchema,
  description: nullableToEmpty(optionalTaskDescriptionSchema),
  priority: taskPrioritySchema.default("medium"),
  dueDate: nullableToEmpty(optionalTaskDueDateSchema),
});

const noteItemSchema = z.string().trim().min(1).max(300);

/** AI 解析产出的结构化立项草案（必须严格通过 Zod 校验）。 */
export const aiIntakeProposalSchema = z.object({
  summary: z.string().trim().min(1).max(400),
  client: aiProposedClientSchema,
  project: aiProposedProjectSchema,
  tasks: z
    .array(aiProposedTaskSchema)
    .min(1, { error: "Include at least one deliverable task." })
    .max(AI_PROPOSAL_MAX_TASKS, {
      error: `Include at most ${AI_PROPOSAL_MAX_TASKS} tasks per intake.`,
    }),
  assumptions: z.array(noteItemSchema).max(AI_PROPOSAL_MAX_NOTES).default([]),
  risks: z.array(noteItemSchema).max(AI_PROPOSAL_MAX_NOTES).default([]),
});

/** 人工复核确认后用于落库的最终提交负载（支持关联已有客户或新建客户）。 */
export const aiIntakeCommitSchema = z.object({
  existingClientId: nullableToEmpty(
    z
      .string()
      .trim()
      .default("")
      .transform((value) => (value.length > 0 ? value : null))
      .refine((value) => value === null || clientIdSchema.safeParse(value).success, {
        error: "Choose a valid existing client.",
      }),
  ),
  client: aiProposedClientSchema,
  project: aiProposedProjectSchema,
  tasks: z
    .array(aiProposedTaskSchema)
    .min(1, { error: "Include at least one task before creating the project." })
    .max(AI_PROPOSAL_MAX_TASKS, {
      error: `Include at most ${AI_PROPOSAL_MAX_TASKS} tasks.`,
    }),
});

export type AiBriefInput = z.infer<typeof aiBriefInputSchema>;
export type AiProposedClient = z.infer<typeof aiProposedClientSchema>;
export type AiProposedProject = z.infer<typeof aiProposedProjectSchema>;
export type AiProposedTask = z.infer<typeof aiProposedTaskSchema>;
export type AiIntakeProposal = z.infer<typeof aiIntakeProposalSchema>;
export type AiIntakeCommitInput = z.infer<typeof aiIntakeCommitSchema>;

/** AI 解析调用的可观测元数据，用于界面透明展示模式、耗时与 Token 消耗。 */
export type AiIntakeMeta = {
  mode: "llm" | "sandbox";
  model: string;
  latencyMs: number;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  } | null;
  notice: string | null;
};
