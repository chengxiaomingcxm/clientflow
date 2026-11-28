import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRedirect,
  mockRevalidatePath,
  mockRequireAuthenticatedUser,
  mockCreateClient,
  mockGetClientById,
  mockCreateProject,
  mockCreateTask,
  mockAnalyzeClientBrief,
} = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockRevalidatePath: vi.fn(),
  mockRequireAuthenticatedUser: vi.fn(),
  mockCreateClient: vi.fn(),
  mockGetClientById: vi.fn(),
  mockCreateProject: vi.fn(),
  mockCreateTask: vi.fn(),
  mockAnalyzeClientBrief: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: mockRedirect }));
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath }));
vi.mock("@/lib/auth/user", () => ({
  requireAuthenticatedUser: mockRequireAuthenticatedUser,
}));
vi.mock("@/lib/clients/queries", () => ({
  createClient: mockCreateClient,
  getClientById: mockGetClientById,
}));
vi.mock("@/lib/projects/queries", () => ({
  createProject: mockCreateProject,
}));
vi.mock("@/lib/tasks/queries", () => ({
  createTask: mockCreateTask,
}));
vi.mock("@/lib/ai/intake-service", () => ({
  analyzeClientBrief: mockAnalyzeClientBrief,
}));

import { analyzeClientBriefAction, commitAiIntakeAction } from "@/lib/ai/actions";

const VALID_COMMIT_PAYLOAD = {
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

  it("creates client, project, and tasks under the authenticated user and redirects", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      ok: true,
      user: { id: "user-123", email: "owner@example.com" },
    });
    mockCreateClient.mockResolvedValue({
      ok: true,
      client: { id: "11111111-1111-4111-8111-111111111111", name: "Sarah Chen" },
    });
    mockCreateProject.mockResolvedValue({
      ok: true,
      project: { id: "22222222-2222-4222-8222-222222222222", name: "Q1 Redesign" },
    });
    mockCreateTask.mockResolvedValue({
      ok: true,
      task: { id: "33333333-3333-4333-8333-333333333333" },
    });

    await expect(commitAiIntakeAction(VALID_COMMIT_PAYLOAD)).rejects.toThrow(
      "NEXT_REDIRECT:/projects/22222222-2222-4222-8222-222222222222",
    );

    expect(mockCreateClient).toHaveBeenCalledWith("user-123", VALID_COMMIT_PAYLOAD.client);
    expect(mockCreateProject).toHaveBeenCalledWith(
      "user-123",
      expect.objectContaining({
        clientId: "11111111-1111-4111-8111-111111111111",
        name: "Q1 Redesign",
        value: 12500,
      }),
    );
    expect(mockCreateTask).toHaveBeenCalledTimes(2);
    expect(mockRevalidatePath).toHaveBeenCalledWith("/dashboard");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/projects");
  });

  it("links to an existing tenant-owned client instead of creating a duplicate", async () => {
    const existingId = "44444444-4444-4444-8444-444444444444";
    mockRequireAuthenticatedUser.mockResolvedValue({
      ok: true,
      user: { id: "user-123", email: "owner@example.com" },
    });
    mockGetClientById.mockResolvedValue({
      ok: true,
      client: { id: existingId, name: "Existing Client" },
    });
    mockCreateProject.mockResolvedValue({
      ok: true,
      project: { id: "55555555-5555-4555-8555-555555555555", name: "Q1 Redesign" },
    });
    mockCreateTask.mockResolvedValue({ ok: true, task: { id: "task-1" } });

    await expect(
      commitAiIntakeAction({ ...VALID_COMMIT_PAYLOAD, existingClientId: existingId }),
    ).rejects.toThrow("NEXT_REDIRECT:/projects/55555555-5555-4555-8555-555555555555");

    expect(mockGetClientById).toHaveBeenCalledWith("user-123", existingId);
    expect(mockCreateClient).not.toHaveBeenCalled();
  });
});
