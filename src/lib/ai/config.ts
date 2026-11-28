import "server-only";

import { z } from "zod";

/**
 * AI 服务端的环境变量配置读取器（仅限服务端运行，绝不暴露到浏览器）。
 *
 * 支持任意 OpenAI 兼容接口（OpenAI、DeepSeek、OpenRouter、Gemini OpenAI-Compatible、
 * SiliconFlow、本地 Ollama 等），通过 `AI_API_KEY`（兼容 `OPENAI_API_KEY`）开启。
 * 未配置密钥时返回 `null`，由调用方决定走安全降级沙盒或返回提示，
 * 确保 `next build` 与单元测试在无密钥环境下稳定运行。
 */

const DEFAULT_AI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_AI_MODEL = "gpt-4o-mini";
const DEFAULT_AI_TIMEOUT_MS = 20_000;
const MIN_AI_TIMEOUT_MS = 2_000;
const MAX_AI_TIMEOUT_MS = 60_000;

const aiConfigSchema = z.object({
  apiKey: z.string().trim().min(1),
  baseUrl: z
    .url()
    .refine(
      (value) =>
        value.startsWith("https://") ||
        value.startsWith("http://127.0.0.1") ||
        value.startsWith("http://localhost"),
      {
        error: "AI_BASE_URL must use HTTPS (or localhost for local models).",
      },
    )
    .transform((value) => value.replace(/\/+$/, "")),
  model: z.string().trim().min(1).max(120),
  timeoutMs: z.number().int().min(MIN_AI_TIMEOUT_MS).max(MAX_AI_TIMEOUT_MS),
});

export type AiProviderConfig = z.infer<typeof aiConfigSchema>;

function parseTimeoutMs(raw: string | undefined): number {
  if (!raw || raw.trim().length === 0) {
    return DEFAULT_AI_TIMEOUT_MS;
  }

  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_AI_TIMEOUT_MS;
  }

  return Math.min(MAX_AI_TIMEOUT_MS, Math.max(MIN_AI_TIMEOUT_MS, parsed));
}

/** 读取并校验服务端 AI 接口配置；未配置或格式非法时返回 `null`。 */
export function getAiProviderConfig(): AiProviderConfig | null {
  const apiKey = process.env.AI_API_KEY ?? process.env.OPENAI_API_KEY ?? "";
  if (apiKey.trim().length === 0) {
    return null;
  }

  const baseUrl = process.env.AI_BASE_URL ?? process.env.OPENAI_BASE_URL ?? DEFAULT_AI_BASE_URL;
  const model = process.env.AI_MODEL ?? process.env.OPENAI_MODEL ?? DEFAULT_AI_MODEL;
  const timeoutMs = parseTimeoutMs(process.env.AI_TIMEOUT_MS);

  const parsed = aiConfigSchema.safeParse({
    apiKey,
    baseUrl,
    model,
    timeoutMs,
  });

  return parsed.success ? parsed.data : null;
}

/** 当前运行环境是否已配置实时 LLM 服务。 */
export function isAiProviderConfigured(): boolean {
  return getAiProviderConfig() !== null;
}
