import { beforeEach, describe, expect, it } from "vitest";

import { checkDemoAiRateLimit, resetDemoAiRateLimit } from "@/lib/ai/rate-limit";

describe("checkDemoAiRateLimit", () => {
  beforeEach(() => {
    resetDemoAiRateLimit();
  });

  it("allows requests up to the limit and blocks overflow until the window expires", () => {
    const start = 1_000_000;

    expect(
      checkDemoAiRateLimit("10.0.0.1", { now: start, maxRequests: 2, windowMs: 10_000 }),
    ).toEqual({
      allowed: true,
      remaining: 1,
    });
    expect(
      checkDemoAiRateLimit("10.0.0.1", { now: start + 1000, maxRequests: 2, windowMs: 10_000 }),
    ).toEqual({
      allowed: true,
      remaining: 0,
    });

    const blocked = checkDemoAiRateLimit("10.0.0.1", {
      now: start + 2000,
      maxRequests: 2,
      windowMs: 10_000,
    });
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.retryAfterSeconds).toBe(8);
    }

    // After the window rolls past the oldest request, requests are allowed again.
    const recovered = checkDemoAiRateLimit("10.0.0.1", {
      now: start + 10_500,
      maxRequests: 2,
      windowMs: 10_000,
    });
    expect(recovered.allowed).toBe(true);
  });
});
