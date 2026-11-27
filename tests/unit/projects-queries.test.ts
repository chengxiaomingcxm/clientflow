import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createServerSupabaseClientMock } = vi.hoisted(() => ({
  createServerSupabaseClientMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: createServerSupabaseClientMock,
}));

import { describeClientFailure } from "@/lib/clients/errors";
import { describeProjectFailure } from "@/lib/projects/errors";
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
  updateProject,
} from "@/lib/projects/queries";

import { ANON_KEY, SUPABASE_URL } from "../fixtures/env";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const CLIENT_ID = "22222222-2222-4222-8222-222222222222";
const PROJECT_ID = "33333333-3333-4333-8333-333333333333";

const PROJECT_ROW = {
  id: PROJECT_ID,
  client_id: CLIENT_ID,
  name: "Brand refresh",
  description: "Logo and design system",
  status: "in_progress" as const,
  value: "4500.00",
  start_date: "2026-10-01",
  due_date: "2026-11-15",
  created_at: "2026-10-01T00:00:00.000Z",
  updated_at: "2026-10-02T00:00:00.000Z",
  clients: { name: "Acme Corp" },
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

describe("projects DAL", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SUPABASE_URL);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", ANON_KEY);
    createServerSupabaseClientMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lists projects scoped by user_id and optional filters", async () => {
    const stub = createQueryClient({ data: [PROJECT_ROW], error: null });
    createServerSupabaseClientMock.mockResolvedValue(stub.client);

    const result = await listProjects(USER_ID, { status: "in_progress", clientId: CLIENT_ID });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.projects).toHaveLength(1);
      expect(result.projects[0]).toMatchObject({
        id: PROJECT_ID,
        clientId: CLIENT_ID,
        clientName: "Acme Corp",
        name: "Brand refresh",
        value: 4500,
      });
    }
    expect(stub.filters).toEqual([
      ["user_id", USER_ID],
      ["status", "in_progress"],
      ["client_id", CLIENT_ID],
    ]);
  });

  it("short-circuits invalid project ids to not_found without querying", async () => {
    const result = await getProjectById(USER_ID, "not-a-uuid");

    expect(result).toMatchObject({ ok: false, failure: { code: "not_found" } });
    expect(createServerSupabaseClientMock).not.toHaveBeenCalled();
  });

  it("writes session user_id on createProject and scopes updateProject by user_id", async () => {
    const createStub = createQueryClient({ data: PROJECT_ROW, error: null });
    createServerSupabaseClientMock.mockResolvedValueOnce(createStub.client);

    const created = await createProject(USER_ID, {
      clientId: CLIENT_ID,
      name: "Brand refresh",
      description: "Logo and design system",
      status: "in_progress",
      value: 4500,
      startDate: "2026-10-01",
      dueDate: "2026-11-15",
    });

    expect(created.ok).toBe(true);
    expect(createStub.inserted).toMatchObject({
      client_id: CLIENT_ID,
      user_id: USER_ID,
      value: 4500,
    });

    const updateStub = createQueryClient({ data: PROJECT_ROW, error: null });
    createServerSupabaseClientMock.mockResolvedValueOnce(updateStub.client);

    const updated = await updateProject(USER_ID, PROJECT_ID, {
      clientId: CLIENT_ID,
      name: "Brand refresh v2",
      description: null,
      status: "completed",
      value: 5000,
      startDate: null,
      dueDate: null,
    });

    expect(updated.ok).toBe(true);
    expect(updateStub.filters).toEqual([
      ["id", PROJECT_ID],
      ["user_id", USER_ID],
    ]);
    expect("user_id" in (updateStub.updated as Record<string, unknown>)).toBe(false);
  });

  it("returns clientId when deleteProject succeeds and not_found when no row matched", async () => {
    const okStub = createQueryClient({
      data: { id: PROJECT_ID, client_id: CLIENT_ID },
      error: null,
    });
    createServerSupabaseClientMock.mockResolvedValueOnce(okStub.client);

    const deleted = await deleteProject(USER_ID, PROJECT_ID);
    expect(deleted).toEqual({ ok: true, clientId: CLIENT_ID });

    const missingStub = createQueryClient({ data: null, error: null });
    createServerSupabaseClientMock.mockResolvedValueOnce(missingStub.client);

    const missing = await deleteProject(USER_ID, PROJECT_ID);
    expect(missing).toMatchObject({ ok: false, failure: { code: "not_found" } });
  });
});

describe("foreign key error mappings", () => {
  it("maps 23503 on create/update project to invalid_client and on delete project to has_tasks", () => {
    expect(describeProjectFailure({ code: "23503" }, "create_project").code).toBe("invalid_client");
    expect(describeProjectFailure({ code: "23503" }, "update_project").code).toBe("invalid_client");
    expect(describeProjectFailure({ code: "23503" }, "delete_project").code).toBe("has_tasks");
  });

  it("maps 23503 on delete_client to has_projects with a user-friendly message", () => {
    const failure = describeClientFailure({ code: "23503" }, "delete_client");
    expect(failure.code).toBe("has_projects");
    expect(failure.message).toContain("still has projects");
  });
});
