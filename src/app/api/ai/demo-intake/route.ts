import { NextResponse, type NextRequest } from "next/server";

import { analyzeClientBrief } from "@/lib/ai/intake-service";
import { checkDemoAiRateLimit } from "@/lib/ai/rate-limit";
import { aiByokOverrideSchema, type AiByokOverride } from "@/lib/validation/ai-intake";

/**
 * 公开 Demo 工作台调用的 AI 需求立项 API（`POST /api/ai/demo-intake`）。
 *
 * 特点：
 *  - 不触碰任何数据库表，不绕过 RLS；
 *  - 带滑动窗口速率限制，防止滥用；
 *  - 支持访客当次请求自带 API Key（BYOK）：强制公网 HTTPS（防 SSRF），用完即弃、不存储、不打日志；
 *  - 未提供 BYOK 且服务端未配置 `AI_API_KEY` 时，透明回退至确定性本地沙盒解析器（零成本）。
 */

function resolveClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "demo-visitor";
}

export async function POST(request: NextRequest) {
  const limit = checkDemoAiRateLimit(resolveClientIp(request));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        message: `Too many AI intake requests. Please wait ${limit.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const brief = typeof record.brief === "string" ? record.brief : "";
  const referenceDate = typeof record.referenceDate === "string" ? record.referenceDate : undefined;

  let byokOverride: AiByokOverride | null = null;
  if (record.byok !== undefined && record.byok !== null) {
    const rawByok =
      typeof record.byok === "object" ? (record.byok as Record<string, unknown>) : null;
    const rawApiKey = typeof rawByok?.apiKey === "string" ? rawByok.apiKey.trim() : "";

    if (rawApiKey.length > 0) {
      const parsedByok = aiByokOverrideSchema.safeParse(rawByok);
      if (!parsedByok.success) {
        return NextResponse.json(
          {
            ok: false,
            message:
              parsedByok.error.issues[0]?.message ??
              "Enter a valid API key, public HTTPS base URL, and model.",
          },
          { status: 400 },
        );
      }
      byokOverride = parsedByok.data;
    }
  }

  const result = await analyzeClientBrief(
    { brief, referenceDate },
    { allowSandboxFallback: true, byokOverride },
  );

  if (!result.ok) {
    const status = result.code === "validation_error" ? 400 : result.code === "timeout" ? 504 : 502;

    return NextResponse.json({ ok: false, message: result.message }, { status });
  }

  return NextResponse.json(
    {
      ok: true,
      proposal: result.proposal,
      meta: result.meta,
    },
    { status: 200 },
  );
}
