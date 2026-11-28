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
  createTaskAction,
  deleteTaskAction,
  updateTaskAction,
  updateTaskStatusAction,
} from "@/lib/tasks/actions";
import { INITIAL_TASK_FORM_STATE } from "@/lib/tasks/form-state";

import { ANON_KEY, SUPABASE_URL } from "../fixtures/env";

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "owner-a@example.com" };
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const TASK_ID = "33333333-3333-4333-8333-333333333333";

const TASK_ROW = {
  id: TASK_ID,
  project_id: PROJECT_ID,
  title: "Ship MVP",
  description: null,
  status: "todo" as const,
  priority: "high" as const,
  due_date: null,
  created_at: "2026-11-01T00:00:00.000Z",
  updated_at: "2026-11-01T00:00:00.000Z",
  projects: { name: "Portal" },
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
    projectId: PROJECT_ID,
    title: "Ship MVP",
    description: "",
    status: "todo",
    priority: "high",
    dueDate: "",
    ...overrides,
  });
}

function fakeSupabase(options: { user?: typeof USER | null; data?: unknown } = {}) {
  const result = { data: options.data ?? TASK_ROW, error: null };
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

describe("task Server Actions", () => {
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

  it("returns field errors on invalid createTaskAction", async () => {
    const state = await createTaskAction(
      INITIAL_TASK_FORM_STATE,
      validSubmission({ title: "  ", priority: "invalid" }),
    );

    expect(state.status).toBe("error");
    expect(state.fieldErrors.title).toBeDefined();
    expect(state.fieldErrors.priority).toBeDefined();
    expect(createServerSupabaseClientMock).not.toHaveBeenCalled();
  });

  it("creates, updates and deletes tasks while revalidating /tasks and /projects/[id]", async () => {
    createServerSupabaseClientMock.mockResolvedValue(fakeSupabase());

    await expect(createTaskAction(INITIAL_TASK_FORM_STATE, validSubmission())).rejects.toThrow(
      `NEXT_REDIRECT:/projects/${PROJECT_ID}`,
    );
    expect(revalidatePathMock).toHaveBeenCalledWith("/tasks");
    expect(revalidatePathMock).toHaveBeenCalledWith(`/projects/${PROJECT_ID}`);

    revalidatePathMock.mockClear();

    await expect(
      updateTaskAction(
        INITIAL_TASK_FORM_STATE,
        validSubmission({ taskId: TASK_ID, status: "done" }),
      ),
    ).rejects.toThrow(`NEXT_REDIRECT:/projects/${PROJECT_ID}`);
    expect(revalidatePathMock).toHaveBeenCalledWith("/tasks");
    expect(revalidatePathMock).toHaveBeenCalledWith(`/projects/${PROJECT_ID}`);

    revalidatePathMock.mockClear();
    createServerSupabaseClientMock.mockResolvedValue(
      fakeSupabase({ data: { id: TASK_ID, project_id: PROJECT_ID } }),
    );

    await expect(
      deleteTaskAction(INITIAL_TASK_FORM_STATE, formData({ taskId: TASK_ID })),
    ).rejects.toThrow(`NEXT_REDIRECT:/projects/${PROJECT_ID}`);
  });

  it("revalidates on updateTaskStatusAction without redirecting", async () => {
    createServerSupabaseClientMock.mockResolvedValue(fakeSupabase());

    await updateTaskStatusAction(formData({ taskId: TASK_ID, status: "done" }));

    expect(revalidatePathMock).toHaveBeenCalledWith("/tasks");
    expect(revalidatePathMock).toHaveBeenCalledWith(`/projects/${PROJECT_ID}`);
    expect(redirectMock).not.toHaveBeenCalled();
  });
});
