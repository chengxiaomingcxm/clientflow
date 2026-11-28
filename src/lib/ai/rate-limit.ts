import "server-only";

/**
 * 面向公开 Demo AI 接口的轻量级内存滑动窗口限流器。
 *
 * 用于防止无鉴权演示端点在接入实时 LLM 时被恶意刷取 Token 成本。
 * 单实例进程内有效；在多实例生产部署中可按同样接口平滑替换为 Redis / Upstash 限流。
 */

export type RateLimitDecision =
  { allowed: true; remaining: number } | { allowed: false; retryAfterSeconds: number };

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 12;
const MAX_BUCKETS = 1000;

const requestLog = new Map<string, number[]>();

function pruneStaleBuckets(now: number, windowMs: number) {
  if (requestLog.size < MAX_BUCKETS) {
    return;
  }

  for (const [key, timestamps] of requestLog.entries()) {
    const fresh = timestamps.filter((ts) => now - ts < windowMs);
    if (fresh.length === 0) {
      requestLog.delete(key);
    } else {
      requestLog.set(key, fresh);
    }
  }
}

/** 检查指定客户端标识在当前时间窗口内是否允许继续请求。 */
export function checkDemoAiRateLimit(
  clientKey: string,
  options: { now?: number; windowMs?: number; maxRequests?: number } = {},
): RateLimitDecision {
  const now = options.now ?? Date.now();
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const maxRequests = options.maxRequests ?? DEFAULT_MAX_REQUESTS;
  const key = clientKey.trim() || "anonymous";

  pruneStaleBuckets(now, windowMs);

  const existing = requestLog.get(key) ?? [];
  const active = existing.filter((ts) => now - ts < windowMs);

  if (active.length >= maxRequests) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    requestLog.set(key, active);
    return { allowed: false, retryAfterSeconds };
  }

  active.push(now);
  requestLog.set(key, active);

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - active.length),
  };
}

/** 仅供单元测试重置内存限流状态。 */
export function resetDemoAiRateLimit(): void {
  requestLog.clear();
}
