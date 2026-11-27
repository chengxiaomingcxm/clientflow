import "server-only";

import { isPublicEnvConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isClientId } from "@/lib/validation/clients";
import { isProjectId, type ProjectInput } from "@/lib/validation/projects";
import type { Database, ProjectStatus } from "@/types/database";

import {
  createProjectFailure,
  describeProjectFailure,
  logProjectFailure,
  type ProjectFailure,
} from "./errors";

/**
 * `public.projects` 的服务端数据访问层（DAL）。
 *
 * 所有读写操作都显式带 `.eq("user_id", userId)` 作为纵深防御，最终由数据库
 * Row Level Security 与复合外键 `projects_client_tenant_fkey` 保障跨租户隔离。
 */

type ProjectRowBase = Omit<Database["public"]["Tables"]["projects"]["Row"], "user_id">;

type ProjectRowWithClient = ProjectRowBase & {
  clients?: { name: string } | { name: string }[] | null;
};

const PROJECT_COLUMNS =
  "id, client_id, name, description, status, value, start_date, due_date, created_at, updated_at, clients(name)";

/** 应用层使用的项目对象（camelCase，剥离 `user_id`）。 */
export type Project = {
  id: string;
  clientId: string;
  clientName: string | null;
  name: string;
  description: string | null;
  status: ProjectStatus;
  value: number;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectListResult =
  { ok: true; projects: Project[] } | { ok: false; failure: ProjectFailure };

export type ProjectResult = { ok: true; project: Project } | { ok: false; failure: ProjectFailure };

export type ProjectDeleteResult =
  { ok: true; clientId: string } | { ok: false; failure: ProjectFailure };

function extractClientName(relation: ProjectRowWithClient["clients"]): string | null {
  if (!relation) {
    return null;
  }

  if (Array.isArray(relation)) {
    return relation[0]?.name ?? null;
  }

  return relation.name ?? null;
}

function toProject(row: ProjectRowWithClient): Project {
  return {
    id: row.id,
    clientId: row.client_id,
    clientName: extractClientName(row.clients),
    name: row.name,
    description: row.description,
    status: row.status,
    value: Number(row.value),
    startDate: row.start_date,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** 列出当前用户的项目（按创建时间倒序），可选按状态或客户筛选。 */
export async function listProjects(
  userId: string,
  options: { status?: ProjectStatus; clientId?: string } = {},
): Promise<ProjectListResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createProjectFailure("not_configured", "list_projects") };
  }

  if (options.clientId !== undefined && !isClientId(options.clientId)) {
    return { ok: true, projects: [] };
  }

  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from("projects")
      .select(PROJECT_COLUMNS)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (options.status) {
      query = query.eq("status", options.status);
    }

    if (options.clientId) {
      query = query.eq("client_id", options.clientId);
    }

    const { data, error } = await query;

    if (error) {
      const failure = describeProjectFailure(error, "list_projects");
      logProjectFailure(failure);

      return { ok: false, failure };
    }

    return { ok: true, projects: ((data ?? []) as ProjectRowWithClient[]).map(toProject) };
  } catch (error) {
    const failure = describeProjectFailure(error, "list_projects");
    logProjectFailure(failure);

    return { ok: false, failure };
  }
}

/** 按主键读取单个项目；不存在、非本租户或非法 UUID 统一返回 `not_found`。 */
export async function getProjectById(userId: string, projectId: string): Promise<ProjectResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createProjectFailure("not_configured", "load_project") };
  }

  if (!isProjectId(projectId)) {
    return { ok: false, failure: createProjectFailure("not_found", "load_project") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .select(PROJECT_COLUMNS)
      .eq("id", projectId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      const failure = describeProjectFailure(error, "load_project");
      logProjectFailure(failure);

      return { ok: false, failure };
    }

    if (!data) {
      return { ok: false, failure: createProjectFailure("not_found", "load_project") };
    }

    return { ok: true, project: toProject(data as ProjectRowWithClient) };
  } catch (error) {
    const failure = describeProjectFailure(error, "load_project");
    logProjectFailure(failure);

    return { ok: false, failure };
  }
}

/** 创建属于 `userId` 的项目；`user_id` 始终最后写入且仅来自服务端 Session。 */
export async function createProject(userId: string, input: ProjectInput): Promise<ProjectResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createProjectFailure("not_configured", "create_project") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .insert({
        client_id: input.clientId,
        name: input.name,
        description: input.description,
        status: input.status,
        value: input.value,
        start_date: input.startDate,
        due_date: input.dueDate,
        user_id: userId,
      })
      .select(PROJECT_COLUMNS)
      .single();

    if (error) {
      const failure = describeProjectFailure(error, "create_project");
      logProjectFailure(failure);

      return { ok: false, failure };
    }

    return { ok: true, project: toProject(data as ProjectRowWithClient) };
  } catch (error) {
    const failure = describeProjectFailure(error, "create_project");
    logProjectFailure(failure);

    return { ok: false, failure };
  }
}

/** 更新属于 `userId` 的项目；仅列出可写列，防止修改 `id` 或 `user_id`。 */
export async function updateProject(
  userId: string,
  projectId: string,
  input: ProjectInput,
): Promise<ProjectResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createProjectFailure("not_configured", "update_project") };
  }

  if (!isProjectId(projectId)) {
    return { ok: false, failure: createProjectFailure("not_found", "update_project") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .update({
        client_id: input.clientId,
        name: input.name,
        description: input.description,
        status: input.status,
        value: input.value,
        start_date: input.startDate,
        due_date: input.dueDate,
      })
      .eq("id", projectId)
      .eq("user_id", userId)
      .select(PROJECT_COLUMNS)
      .maybeSingle();

    if (error) {
      const failure = describeProjectFailure(error, "update_project");
      logProjectFailure(failure);

      return { ok: false, failure };
    }

    if (!data) {
      return { ok: false, failure: createProjectFailure("not_found", "update_project") };
    }

    return { ok: true, project: toProject(data as ProjectRowWithClient) };
  } catch (error) {
    const failure = describeProjectFailure(error, "update_project");
    logProjectFailure(failure);

    return { ok: false, failure };
  }
}

/** 删除属于 `userId` 的项目，并返回原 `client_id` 以便刷新客户详情页缓存。 */
export async function deleteProject(
  userId: string,
  projectId: string,
): Promise<ProjectDeleteResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createProjectFailure("not_configured", "delete_project") };
  }

  if (!isProjectId(projectId)) {
    return { ok: false, failure: createProjectFailure("not_found", "delete_project") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("projects")
      .delete()
      .eq("id", projectId)
      .eq("user_id", userId)
      .select("id, client_id")
      .maybeSingle();

    if (error) {
      const failure = describeProjectFailure(error, "delete_project");
      logProjectFailure(failure);

      return { ok: false, failure };
    }

    if (!data) {
      return { ok: false, failure: createProjectFailure("not_found", "delete_project") };
    }

    return { ok: true, clientId: data.client_id };
  } catch (error) {
    const failure = describeProjectFailure(error, "delete_project");
    logProjectFailure(failure);

    return { ok: false, failure };
  }
}
