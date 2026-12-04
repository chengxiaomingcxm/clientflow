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
 * 所有 AI 生成结果与用户自带密钥（BYOK）配置在进入服务端前都必须经过同一套 Zod Schema 校验，确保：
 *  1. LLM 输出（或 Prompt Injection）永远无法突破数据库字段约束；
 *  2. 永远不接受 `user_id` / `owner_id` / `id` 等越权字段；
 *  3. BYOK 自定义接口地址强制公网 HTTPS 并拦截内网/环回/云元数据地址（防 SSRF）；
 *  4. 人工复核表单与服务端 Server Action 共享完全一致的校验规则。
 */

export const AI_BRIEF_MIN_LENGTH = 10;
export const AI_BRIEF_MAX_LENGTH = 6000;
export const AI_PROPOSAL_MAX_TASKS = 10;
export const AI_PROPOSAL_MAX_NOTES = 6;

export const AI_INTAKE_PROJECT_STATUSES = ["planning", "in_progress", "on_hold"] as const;

export type AiByokPresetId = "openai" | "deepseek" | "openrouter" | "gemini" | "custom";

export type AiByokPreset = {
  id: AiByokPresetId;
  label: string;
  baseUrl: string;
  defaultModel: string;
  keyPlaceholder: string;
};

/** 面向在线试用与 BYOK 场景的常用 OpenAI 兼容服务商一键预设。 */
export const AI_BYOK_PRESETS: readonly AiByokPreset[] = [
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    keyPlaceholder: "sk-proj-...",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    keyPlaceholder: "sk-...",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    keyPlaceholder: "sk-or-v1-...",
  },
  {
    id: "gemini",
    label: "Google Gemini (OpenAI-compatible)",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-2.5-flash",
    keyPlaceholder: "AIza...",
  },
  {
    id: "custom",
    label: "Custom OpenAI-Compatible (HTTPS)",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    keyPlaceholder: "sk-...",
  },
];

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const HEADER_CONTROL_CHARS = /[\r\n\u0000-\u001f\u007f]/;

/** 检查 IPv4 地址是否属于私有、环回、链路本地、CGNAT 或未指定网段（防 SSRF）。 */
function isPrivateOrReservedIpv4(hostname: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
  if (!match) {
    return false;
  }

  const octets = match.slice(1).map(Number);
  if (octets.some((octet) => octet < 0 || octet > 255)) {
    return true;
  }

  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // 云元数据 / Link-local
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

/**
 * 校验客户端通过 BYOK 传入的 `baseUrl` 是否为安全的公网 HTTPS 地址（防 SSRF）。
 * 严禁 HTTP 明文、带凭据 URL、localhost、内网后缀、私有 IPv4 与环回/私有 IPv6。
 */
export function isSafePublicHttpsBaseUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") {
    return false;
  }

  if (parsed.username !== "" || parsed.password !== "") {
    return false;
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) {
    return false;
  }

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    return false;
  }

  // 禁止环回/私有/链路本地 IPv6（如 ::1、fe80::、fc00::/7、::ffff:127.0.0.1）
  if (host.includes(":")) {
    if (
      host === "::1" ||
      host === "::" ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe8") ||
      host.startsWith("fe9") ||
      host.startsWith("fea") ||
      host.startsWith("feb") ||
      host.startsWith("::ffff:")
    ) {
      return false;
    }
    return false;
  }

  if (isPrivateOrReservedIpv4(host)) {
    return false;
  }

  // 公网域名必须至少包含一个点，排除单标签内网主机名（如 `http://redis` / `https://postgres`）
  if (!host.includes(".")) {
    return false;
  }

  return true;
}

/** 客户端当次请求自带 API Key（BYOK）的严格校验 Schema。 */
export const aiByokOverrideSchema = z.object({
  apiKey: z
    .string({ error: "Enter your API key." })
    .trim()
    .min(1, { error: "API key must not be empty." })
    .max(512, { error: "API key is too long." })
    .refine((value) => !HEADER_CONTROL_CHARS.test(value), {
      error: "API key contains invalid control characters.",
    }),
  baseUrl: z
    .string({ error: "Enter a valid HTTPS API base URL." })
    .trim()
    .min(1, { error: "Enter a valid HTTPS API base URL." })
    .max(300, { error: "Base URL is too long." })
    .refine(isSafePublicHttpsBaseUrl, {
      error:
        "Base URL must be a valid public HTTPS endpoint (private/localhost addresses are blocked).",
    })
    .transform((value) => value.replace(/\/+$/, "")),
  model: z
    .string({ error: "Enter a model name." })
    .trim()
    .min(1, { error: "Model name must not be empty." })
    .max(120, { error: "Model name must be at most 120 characters." })
    .refine((value) => !HEADER_CONTROL_CHARS.test(value), {
      error: "Model name contains invalid characters.",
    }),
});

export type AiByokOverride = z.infer<typeof aiByokOverrideSchema>;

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

/** 人工复核确认后用于落库的最终提交负载（支持关联已有客户或新建客户，并携带幂等键）。 */
export const aiIntakeCommitSchema = z.object({
  idempotencyKey: z
    .string()
    .trim()
    .min(8, { error: "Idempotency key must be at least 8 characters." })
    .max(128, { error: "Idempotency key must be at most 128 characters." })
    .optional(),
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

/** AI 解析调用的可观测元数据，用于界面透明展示模式、密钥来源、耗时与 Token 消耗。 */
export type AiIntakeMeta = {
  mode: "llm" | "sandbox";
  keySource: "byok" | "server" | "sandbox";
  model: string;
  latencyMs: number;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  } | null;
  notice: string | null;
};
