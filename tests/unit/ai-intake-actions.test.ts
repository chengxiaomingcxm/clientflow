import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRedirect,
  mockRevalidatePath,
  mockRequireAuthenticatedUser,
  mockCommitAiIntakeAtomically,
  mockAnalyzeClientBrief,
} = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockRevalidatePath: vi.fn(),
  mockRequireAuthenticatedUser: vi.fn(),
  mockCommitAiIntakeAtomically: vi.fn(),
  mockAnalyzeClientBrief: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: mockRedirect }));
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath }));
vi.mock("@/lib/auth/user", () => ({
  requireAuthenticatedUser: mockRequireAuthenticatedUser,
}));
vi.mock("@/lib/ai/commit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/commit")>();
  return {
    ...actual,
    commitAiIntakeAtomically: mockCommitAiIntakeAtomically,
  };
});
vi.mock("@/lib/ai/intake-service", () => ({
  analyzeClientBrief: mockAnalyzeClientBrief,
}));

import { analyzeClientBriefAction, commitAiIntakeAction } from "@/lib/ai/actions";
import { resolveCommitIdempotencyKey } from "@/lib/ai/commit";

const VALID_COMMIT_PAYLOAD = {
  idempotencyKey: "intake-test-key-0001",
  existingClientId: null,
  client: {
    name: "Sarah Chen",
    company: "Vertex Analytics",
    email: "sarah@vertex.io",
    phone: null,
    notes: "Imported via AI.",
  },
  project: {
    name: "Q1 Redesign",
    description: "Marketing site redesign",
    status: "planning" as const,
    value: 12500,
    startDate: "2026-12-01",
    dueDate: "2027-01-15",
  },
  tasks: [
    {
      title: "Design landing wireframes",
      description: null,
      priority: "high" as const,
      dueDate: "2026-12-10",
    },
    {
      title: "Build Next.js pages",
      description: null,
      priority: "medium" as const,
      dueDate: "2027-01-05",
    },
  ],
};

describe("AI intake Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("denies unauthenticated users in analyzeClientBriefAction", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      ok: false,
      failure: { code: "session_expired", message: "Sign in to continue." },
    });

    const result = await analyzeClientBriefAction("Long enough client brief text for testing.");
    expect(result).toEqual({ ok: false, message: "Sign in to continue." });
    expect(mockAnalyzeClientBrief).not.toHaveBeenCalled();
  });

  it("commits client, project, and tasks atomically under the authenticated user and redirects", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      ok: true,
      user: { id: "user-123", email: "owner@example.com" },
    });
    mockCommitAiIntakeAtomically.mockResolvedValue({
      ok: true,
      clientId: "11111111-1111-4111-8111-111111111111",
      projectId: "22222222-2222-4222-8222-222222222222",
      taskCount: 2,
      replayed: false,
    });

    await expect(commitAiIntakeAction(VALID_COMMIT_PAYLOAD)).rejects.toThrow(
      "NEXT_REDIRECT:/projects/22222222-2222-4222-8222-222222222222",
    );

    expect(mockCommitAiIntakeAtomically).toHaveBeenCalledWith("user-123", VALID_COMMIT_PAYLOAD);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/dashboard");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/projects");
  });

  it("links to an existing tenant-owned client in the same atomic transaction", async () => {
    const existingId = "44444444-4444-4444-8444-444444444444";
    mockRequireAuthenticatedUser.mockResolvedValue({
      ok: true,
      user: { id: "user-123", email: "owner@example.com" },
    });
    mockCommitAiIntakeAtomically.mockResolvedValue({
      ok: true,
      clientId: existingId,
      projectId: "55555555-5555-4555-8555-555555555555",
      taskCount: 2,
      replayed: false,
    });

    await expect(
      commitAiIntakeAction({ ...VALID_COMMIT_PAYLOAD, existingClientId: existingId }),
    ).rejects.toThrow("NEXT_REDIRECT:/projects/55555555-5555-4555-8555-555555555555");

    expect(mockCommitAiIntakeAtomically).toHaveBeenCalledWith(
      "user-123",
      expect.objectContaining({ existingClientId: existingId }),
    );
  });

  it("returns a safe retry error without revalidating or redirecting when the transaction rolls back", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      ok: true,
      user: { id: "user-123", email: "owner@example.com" },
    });
    mockCommitAiIntakeAtomically.mockResolvedValue({
      ok: false,
      code: "database_error",
      message:
        "Could not save the proposal right now. No partial records were created — you can safely retry.",
    });

    const result = await commitAiIntakeAction(VALID_COMMIT_PAYLOAD);
    expect(result).toEqual({
      ok: false,
      message:
        "Could not save the proposal right now. No partial records were created — you can safely retry.",
    });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("safely replays an idempotent duplicate submission to the originally created project", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      ok: true,
      user: { id: "user-123", email: "owner@example.com" },
    });
    mockCommitAiIntakeAtomically.mockResolvedValue({
      ok: true,
      clientId: "11111111-1111-4111-8111-111111111111",
      projectId: "22222222-2222-4222-8222-222222222222",
      taskCount: 2,
      replayed: true,
    });

    await expect(commitAiIntakeAction(VALID_COMMIT_PAYLOAD)).rejects.toThrow(
      "NEXT_REDIRECT:/projects/22222222-2222-4222-8222-222222222222",
    );
  });

  it("preserves explicit idempotency keys and derives deterministic fallback keys", () => {
    expect(resolveCommitIdempotencyKey("user-1", VALID_COMMIT_PAYLOAD)).toBe(
      "intake-test-key-0001",
    );

    const withoutKey = { ...VALID_COMMIT_PAYLOAD, idempotencyKey: undefined };
    const keyA = resolveCommitIdempotencyKey("user-1", withoutKey);
    const keyB = resolveCommitIdempotencyKey("user-1", withoutKey);
    const keyOtherUser = resolveCommitIdempotencyKey("user-2", withoutKey);

    expect(keyA).toBe(keyB);
    expect(keyA).not.toBe(keyOtherUser);
    expect(keyA.length).toBeGreaterThanOrEqual(16);
  });
});
