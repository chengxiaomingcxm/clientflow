import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createServerSupabaseClientMock, redirectMock, revalidatePathMock } = vi.hoisted(() => ({
  createServerSupabaseClientMock: vi.fn(),
  redirectMock: vi.fn(),
  revalidatePathMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: createServerSupabaseClientMock,
}));

vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

import {
  createProjectAction,
  deleteProjectAction,
  updateProjectAction,
} from "@/lib/projects/actions";
import { INITIAL_PROJECT_FORM_STATE } from "@/lib/projects/form-state";

import { ANON_KEY, SUPABASE_URL } from "../fixtures/env";

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "owner-a@example.com" };
const CLIENT_ID = "22222222-2222-4222-8222-222222222222";
const PROJECT_ID = "33333333-3333-4333-8333-333333333333";

const PROJECT_ROW = {
  id: PROJECT_ID,
  client_id: CLIENT_ID,
  name: "Portal build",
  description: null,
  status: "planning" as const,
  value: 2500,
  start_date: "2026-10-01",
  due_date: "2026-10-31",
  created_at: "2026-10-01T00:00:00.000Z",
  updated_at: "2026-10-01T00:00:00.000Z",
  clients: { name: "Acme" },
};

class NavigationSignal extends Error {
  constructor(readonly url: string) {
    super(`NEXT_REDIRECT:${url}`);
  }
}

function formData(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) {
    data.set(k, v);
  }
  return data;
}

function validSubmission(overrides: Record<string, string> = {}) {
  return formData({
    clientId: CLIENT_ID,
    name: "Portal build",
    description: "",
    status: "planning",
    value: "2500",
    startDate: "2026-10-01",
    dueDate: "2026-10-31",
    ...overrides,
  });
}

function fakeSupabase(
  options: { user?: typeof USER | null; data?: unknown; error?: unknown } = {},
) {
  const result = { data: options.data ?? PROJECT_ROW, error: options.error ?? null };
  const query = {
    select: () => query,
    insert: () => query,
    update: () => query,
    delete: () => query,
    eq: () => query,
    single: () => Promise.resolve(result),
    maybeSingle: () => Promise.resolve(result),
  };

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: options.user === undefined ? USER : options.user },
        error: null,
      }),
    },
    from: () => query,
  };
}

describe("project Server Actions", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", ANON_KEY);
    createServerSupabaseClientMock.mockReset();
    revalidatePathMock.mockReset();
    redirectMock.mockReset().mockImplementation((url: string) => {
      throw new NavigationSignal(url);
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns field errors and echoes submitted values on invalid createProjectAction", async () => {
    const state = await createProjectAction(
      INITIAL_PROJECT_FORM_STATE,
      validSubmission({ name: "  ", value: "-5" }),
    );

    expect(state.status).toBe("error");
    expect(state.fieldErrors.name).toBeDefined();
    expect(state.fieldErrors.value).toBeDefined();
    expect(state.values.value).toBe("-5");
    expect(createServerSupabaseClientMock).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated createProjectAction", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    createServerSupabaseClientMock.mockResolvedValue(fakeSupabase({ user: null }));

    const state = await createProjectAction(INITIAL_PROJECT_FORM_STATE, validSubmission());

    expect(state.status).toBe("error");
    expect(state.message).toContain("session has expired");
    consoleSpy.mockRestore();
  });

  it("creates a project, revalidates list and client pages, and redirects to detail", async () => {
    createServerSupabaseClientMock.mockResolvedValue(fakeSupabase());

    await expect(
      createProjectAction(INITIAL_PROJECT_FORM_STATE, validSubmission()),
    ).rejects.toThrow(`NEXT_REDIRECT:/projects/${PROJECT_ID}`);

    expect(revalidatePathMock).toHaveBeenCalledWith("/projects");
    expect(revalidatePathMock).toHaveBeenCalledWith(`/clients/${CLIENT_ID}`);
  });

  it("updates a project and redirects to its detail page", async () => {
    createServerSupabaseClientMock.mockResolvedValue(fakeSupabase());

    await expect(
      updateProjectAction(
        INITIAL_PROJECT_FORM_STATE,
        validSubmission({ projectId: PROJECT_ID, status: "completed" }),
      ),
    ).rejects.toThrow(`NEXT_REDIRECT:/projects/${PROJECT_ID}`);

    expect(revalidatePathMock).toHaveBeenCalledWith("/projects");
    expect(revalidatePathMock).toHaveBeenCalledWith(`/projects/${PROJECT_ID}`);
    expect(revalidatePathMock).toHaveBeenCalledWith(`/clients/${CLIENT_ID}`);
  });

  it("deletes a project, revalidates /projects and client page, and redirects to /projects", async () => {
    createServerSupabaseClientMock.mockResolvedValue(
      fakeSupabase({ data: { id: PROJECT_ID, client_id: CLIENT_ID } }),
    );

    await expect(
      deleteProjectAction(INITIAL_PROJECT_FORM_STATE, formData({ projectId: PROJECT_ID })),
    ).rejects.toThrow("NEXT_REDIRECT:/projects");

    expect(revalidatePathMock).toHaveBeenCalledWith("/projects");
    expect(revalidatePathMock).toHaveBeenCalledWith(`/clients/${CLIENT_ID}`);
  });
});
