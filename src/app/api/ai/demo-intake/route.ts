import { NextResponse, type NextRequest } from "next/server";

import { analyzeClientBrief } from "@/lib/ai/intake-service";
import { checkDemoAiRateLimit } from "@/lib/ai/rate-limit";

/**
 * 公开 Demo 工作台调用的 AI 需求立项 API（`POST /api/ai/demo-intake`）。
 *
 * 特点：
 *  - 不触碰任何数据库表，不绕过 RLS；
 *  - 带滑动窗口速率限制，保护已配置 `AI_API_KEY` 时的 Token 成本；
 *  - 配置了 `AI_API_KEY` 时返回实时 LLM Structured Output，未配置时透明回退至确定性沙盒解析器。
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

  const result = await analyzeClientBrief({ brief, referenceDate }, { allowSandboxFallback: true });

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
