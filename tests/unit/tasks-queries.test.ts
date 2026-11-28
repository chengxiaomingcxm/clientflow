import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createServerSupabaseClientMock } = vi.hoisted(() => ({
  createServerSupabaseClientMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: createServerSupabaseClientMock,
}));

import { describeTaskFailure } from "@/lib/tasks/errors";
import {
  createTask,
  deleteTask,
  getTaskById,
  listTasks,
  updateTaskStatus,
} from "@/lib/tasks/queries";

import { ANON_KEY, SUPABASE_URL } from "../fixtures/env";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const TASK_ID = "33333333-3333-4333-8333-333333333333";

const TASK_ROW = {
  id: TASK_ID,
  project_id: PROJECT_ID,
  title: "Prepare invoice",
  description: null,
  status: "todo" as const,
  priority: "medium" as const,
  due_date: "2026-12-01",
  created_at: "2026-11-01T00:00:00.000Z",
  updated_at: "2026-11-01T00:00:00.000Z",
  projects: { name: "Website redesign" },
};

type StubResult = { data: unknown; error: unknown };

function createQueryClient(result: StubResult) {
  const filters: [string, unknown][] = [];
  let inserted: unknown;
  let updated: unknown;

  const query = {
    select: () => query,
    insert: (payload: unknown) => {
      inserted = payload;
      return query;
    },
    update: (payload: unknown) => {
      updated = payload;
      return query;
    },
    delete: () => query,
    eq: (col: string, val: unknown) => {
      filters.push([col, val]);
      return query;
    },
    order: () => query,
    single: () => Promise.resolve(result),
    maybeSingle: () => Promise.resolve(result),
    then: (
      onFulfilled?: ((value: StubResult) => unknown) | null,
      onRejected?: ((reason: unknown) => unknown) | null,
    ) => Promise.resolve(result).then(onFulfilled, onRejected),
  };

  return {
    client: { from: () => query },
    get filters() {
      return filters;
    },
    get inserted() {
      return inserted;
    },
    get updated() {
      return updated;
    },
  };
}

describe("tasks DAL", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", ANON_KEY);
    createServerSupabaseClientMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lists tasks scoped by user_id and optional filters", async () => {
    const stub = createQueryClient({ data: [TASK_ROW], error: null });
    createServerSupabaseClientMock.mockResolvedValue(stub.client);

    const result = await listTasks(USER_ID, {
      projectId: PROJECT_ID,
      status: "todo",
      priority: "medium",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.tasks[0]).toMatchObject({
        id: TASK_ID,
        projectId: PROJECT_ID,
        projectName: "Website redesign",
        title: "Prepare invoice",
      });
    }
    expect(stub.filters).toEqual([
      ["user_id", USER_ID],
      ["project_id", PROJECT_ID],
      ["status", "todo"],
      ["priority", "medium"],
    ]);
  });

  it("short-circuits invalid task ids to not_found without querying", async () => {
    const result = await getTaskById(USER_ID, "not-a-uuid");
    expect(result).toMatchObject({ ok: false, failure: { code: "not_found" } });
    expect(createServerSupabaseClientMock).not.toHaveBeenCalled();
  });

  it("creates a task with session user_id and updates status scoped by user_id", async () => {
    const createStub = createQueryClient({ data: TASK_ROW, error: null });
    createServerSupabaseClientMock.mockResolvedValueOnce(createStub.client);

    const created = await createTask(USER_ID, {
      projectId: PROJECT_ID,
      title: "Prepare invoice",
      description: null,
      status: "todo",
      priority: "medium",
      dueDate: "2026-12-01",
    });

    expect(created.ok).toBe(true);
    expect(createStub.inserted).toMatchObject({
      project_id: PROJECT_ID,
      user_id: USER_ID,
    });

    const statusStub = createQueryClient({ data: { ...TASK_ROW, status: "done" }, error: null });
    createServerSupabaseClientMock.mockResolvedValueOnce(statusStub.client);

    const toggled = await updateTaskStatus(USER_ID, TASK_ID, "done");
    expect(toggled.ok).toBe(true);
    expect(statusStub.updated).toEqual({ status: "done" });
    expect(statusStub.filters).toEqual([
      ["id", TASK_ID],
      ["user_id", USER_ID],
    ]);
  });

  it("returns projectId on deleteTask and maps 23503 to invalid_project", async () => {
    const stub = createQueryClient({ data: { id: TASK_ID, project_id: PROJECT_ID }, error: null });
    createServerSupabaseClientMock.mockResolvedValueOnce(stub.client);

    const deleted = await deleteTask(USER_ID, TASK_ID);
    expect(deleted).toEqual({ ok: true, projectId: PROJECT_ID });

    expect(describeTaskFailure({ code: "23503" }, "create_task").code).toBe("invalid_project");
  });
});
