import { describe, expect, it, vi } from "vitest";

import type { AiProviderConfig } from "@/lib/ai/config";
import { analyzeClientBrief } from "@/lib/ai/intake-service";

const TEST_PROVIDER: AiProviderConfig = {
  apiKey: "sk-super-secret-do-not-leak",
  baseUrl: "https://api.example.test/v1",
  model: "gpt-4o-mini",
  timeoutMs: 5000,
};

const VALID_LLM_JSON = JSON.stringify({
  summary: "Structured proposal for Acme Portal MVP.",
  client: {
    name: "Alex Morgan",
    company: "Acme Corp",
    email: "alex@acme.io",
    phone: "+1 415 555 0100",
    notes: "Prefers weekly demos.",
  },
  project: {
    name: "Acme Client Portal",
    description: "Secure portal with document sharing.",
    status: "planning",
    value: 15000,
    startDate: "2026-12-01",
    dueDate: "2027-01-20",
  },
  tasks: [
    {
      title: "Implement auth and RLS boundaries",
      description: "Owner-scoped access.",
      priority: "high",
      dueDate: "2026-12-15",
    },
  ],
  assumptions: ["Client supplies brand assets before sprint 1."],
  risks: ["Tight holiday schedule."],
});

describe("analyzeClientBrief", () => {
  it("falls back to sandbox mode transparently when no API key is configured", async () => {
    const result = await analyzeClientBrief(
      {
        brief:
          "From: Nina Patel <nina@bright.io>\nNeed a $6,000 landing page refresh by 2027-01-10.",
        referenceDate: "2026-11-28",
      },
      { providerConfig: null, allowSandboxFallback: true },
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.meta.mode).toBe("sandbox");
      expect(result.meta.keySource).toBe("sandbox");
      expect(result.meta.notice).toMatch(/BYOK/i);
      expect(result.proposal.project.value).toBe(6000);
    }
  });

  it("returns not_configured when sandbox fallback is disabled", async () => {
    const result = await analyzeClientBrief(
      { brief: "Need a SaaS dashboard built in 4 weeks for $10,000." },
      { providerConfig: null, allowSandboxFallback: false },
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("not_configured");
    }
  });

  it("parses structured JSON output and token usage from live LLM responses", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          model: "gpt-4o-mini-2026",
          choices: [{ message: { content: `\`\`\`json\n${VALID_LLM_JSON}\n\`\`\`` } }],
          usage: { prompt_tokens: 210, completion_tokens: 185, total_tokens: 395 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await analyzeClientBrief(
      { brief: "Alex Morgan from Acme Corp wants a client portal for $15,000." },
      { providerConfig: TEST_PROVIDER, fetchImpl: mockFetch },
    );

    expect(result.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    if (result.ok) {
      expect(result.meta.mode).toBe("llm");
      expect(result.meta.model).toBe("gpt-4o-mini-2026");
      expect(result.meta.usage?.totalTokens).toBe(395);
      expect(result.proposal.client.name).toBe("Alex Morgan");
      expect(result.proposal.project.value).toBe(15000);
    }
  });

  it("retries with json_object when provider returns 400 for json_schema", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("json_schema unsupported", { status: 400 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "deepseek-chat",
            choices: [{ message: { content: VALID_LLM_JSON } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const result = await analyzeClientBrief(
      { brief: "Alex Morgan from Acme Corp wants a client portal for $15,000." },
      { providerConfig: TEST_PROVIDER, fetchImpl: mockFetch },
    );

    expect(result.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    const secondCallBody = JSON.parse(String(mockFetch.mock.calls[1]?.[1]?.body));
    expect(secondCallBody.response_format).toEqual({ type: "json_object" });
  });

  it("maps upstream failures safely without leaking API keys or raw provider text", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(`Invalid key ${TEST_PROVIDER.apiKey}`, { status: 401 }));

    const result = await analyzeClientBrief(
      { brief: "Client inquiry for mobile app redesign with $9,000 budget." },
      { providerConfig: TEST_PROVIDER, fetchImpl: mockFetch },
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("upstream_error");
      expect(result.message).not.toContain(TEST_PROVIDER.apiKey);
      expect(result.message).not.toContain("401");
    }

    errorSpy.mockRestore();
  });

  it("returns timeout when the provider request is aborted", async () => {
    const abortError = new Error("Aborted");
    abortError.name = "AbortError";
    const mockFetch = vi.fn<typeof fetch>().mockRejectedValue(abortError);

    const result = await analyzeClientBrief(
      { brief: "Client inquiry for mobile app redesign with $9,000 budget." },
      { providerConfig: TEST_PROVIDER, fetchImpl: mockFetch },
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("timeout");
    }
  });

  it("supports live BYOK requests without a server API key and keeps user keys private on 401", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          model: "deepseek-chat",
          choices: [{ message: { content: VALID_LLM_JSON } }],
          usage: { prompt_tokens: 120, completion_tokens: 140, total_tokens: 260 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const byokResult = await analyzeClientBrief(
      { brief: "Alex Morgan from Acme Corp wants a client portal for $15,000." },
      {
        providerConfig: null,
        byokOverride: {
          apiKey: "sk-customer-byok-secret",
          baseUrl: "https://api.deepseek.com/v1",
          model: "deepseek-chat",
        },
        fetchImpl: mockFetch,
      },
    );

    expect(byokResult.ok).toBe(true);
    if (byokResult.ok) {
      expect(byokResult.meta.mode).toBe("llm");
      expect(byokResult.meta.keySource).toBe("byok");
      expect(byokResult.meta.model).toBe("deepseek-chat");
    }

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const mock401 = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Unauthorized sk-customer-byok-secret", { status: 401 }));

    const rejected = await analyzeClientBrief(
      { brief: "Alex Morgan from Acme Corp wants a client portal for $15,000." },
      {
        providerConfig: null,
        byokOverride: {
          apiKey: "sk-customer-byok-secret",
          baseUrl: "https://api.deepseek.com/v1",
          model: "deepseek-chat",
        },
        fetchImpl: mock401,
      },
    );

    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.message).toMatch(/rejected by the selected provider/i);
      expect(rejected.message).not.toContain("sk-customer-byok-secret");
    }
    errorSpy.mockRestore();
  });
});
