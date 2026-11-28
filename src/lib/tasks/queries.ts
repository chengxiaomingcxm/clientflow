import "server-only";

import { isPublicEnvConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isProjectId } from "@/lib/validation/projects";
import { isTaskId, type TaskInput } from "@/lib/validation/tasks";
import type { Database, TaskPriority, TaskStatus } from "@/types/database";

import { createTaskFailure, describeTaskFailure, logTaskFailure, type TaskFailure } from "./errors";

/**
 * `public.tasks` 的服务端数据访问层（DAL）。
 * 每次查询和写入都显式带 `.eq("user_id", userId)`，最终由数据库 RLS 与复合外键兜底。
 */

type TaskRowBase = Omit<Database["public"]["Tables"]["tasks"]["Row"], "user_id">;

type TaskRowWithProject = TaskRowBase & {
  projects?: { name: string } | { name: string }[] | null;
};

const TASK_COLUMNS =
  "id, project_id, title, description, status, priority, due_date, created_at, updated_at, projects(name)";

export type Task = {
  id: string;
  projectId: string;
  projectName: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TaskListResult = { ok: true; tasks: Task[] } | { ok: false; failure: TaskFailure };
export type TaskResult = { ok: true; task: Task } | { ok: false; failure: TaskFailure };
export type TaskDeleteResult =
  { ok: true; projectId: string } | { ok: false; failure: TaskFailure };

function extractProjectName(relation: TaskRowWithProject["projects"]): string | null {
  if (!relation) return null;
  if (Array.isArray(relation)) return relation[0]?.name ?? null;
  return relation.name ?? null;
}

function toTask(row: TaskRowWithProject): Task {
  return {
    id: row.id,
    projectId: row.project_id,
    projectName: extractProjectName(row.projects),
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** 列出当前用户的任务（按创建时间倒序），支持按项目、状态、优先级筛选。 */
export async function listTasks(
  userId: string,
  options: { projectId?: string; status?: TaskStatus; priority?: TaskPriority } = {},
): Promise<TaskListResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTaskFailure("not_configured", "list_tasks") };
  }

  if (options.projectId !== undefined && !isProjectId(options.projectId)) {
    return { ok: true, tasks: [] };
  }

  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (options.projectId) {
      query = query.eq("project_id", options.projectId);
    }

    if (options.status) {
      query = query.eq("status", options.status);
    }

    if (options.priority) {
      query = query.eq("priority", options.priority);
    }

    const { data, error } = await query;

    if (error) {
      const failure = describeTaskFailure(error, "list_tasks");
      logTaskFailure(failure);
      return { ok: false, failure };
    }

    return { ok: true, tasks: ((data ?? []) as TaskRowWithProject[]).map(toTask) };
  } catch (error) {
    const failure = describeTaskFailure(error, "list_tasks");
    logTaskFailure(failure);
    return { ok: false, failure };
  }
}

export async function getTaskById(userId: string, taskId: string): Promise<TaskResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTaskFailure("not_configured", "load_task") };
  }

  if (!isTaskId(taskId)) {
    return { ok: false, failure: createTaskFailure("not_found", "load_task") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .eq("id", taskId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      const failure = describeTaskFailure(error, "load_task");
      logTaskFailure(failure);
      return { ok: false, failure };
    }

    if (!data) {
      return { ok: false, failure: createTaskFailure("not_found", "load_task") };
    }

    return { ok: true, task: toTask(data as TaskRowWithProject) };
  } catch (error) {
    const failure = describeTaskFailure(error, "load_task");
    logTaskFailure(failure);
    return { ok: false, failure };
  }
}

export async function createTask(userId: string, input: TaskInput): Promise<TaskResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTaskFailure("not_configured", "create_task") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        project_id: input.projectId,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        due_date: input.dueDate,
        user_id: userId,
      })
      .select(TASK_COLUMNS)
      .single();

    if (error) {
      const failure = describeTaskFailure(error, "create_task");
      logTaskFailure(failure);
      return { ok: false, failure };
    }

    return { ok: true, task: toTask(data as TaskRowWithProject) };
  } catch (error) {
    const failure = describeTaskFailure(error, "create_task");
    logTaskFailure(failure);
    return { ok: false, failure };
  }
}

export async function updateTask(
  userId: string,
  taskId: string,
  input: TaskInput,
): Promise<TaskResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTaskFailure("not_configured", "update_task") };
  }

  if (!isTaskId(taskId)) {
    return { ok: false, failure: createTaskFailure("not_found", "update_task") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("tasks")
      .update({
        project_id: input.projectId,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        due_date: input.dueDate,
      })
      .eq("id", taskId)
      .eq("user_id", userId)
      .select(TASK_COLUMNS)
      .maybeSingle();

    if (error) {
      const failure = describeTaskFailure(error, "update_task");
      logTaskFailure(failure);
      return { ok: false, failure };
    }

    if (!data) {
      return { ok: false, failure: createTaskFailure("not_found", "update_task") };
    }

    return { ok: true, task: toTask(data as TaskRowWithProject) };
  } catch (error) {
    const failure = describeTaskFailure(error, "update_task");
    logTaskFailure(failure);
    return { ok: false, failure };
  }
}

/** 快捷更新单个任务的状态（用于列表页与项目详情页一键切换）。 */
export async function updateTaskStatus(
  userId: string,
  taskId: string,
  status: TaskStatus,
): Promise<TaskResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTaskFailure("not_configured", "update_task") };
  }

  if (!isTaskId(taskId)) {
    return { ok: false, failure: createTaskFailure("not_found", "update_task") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("tasks")
      .update({ status })
      .eq("id", taskId)
      .eq("user_id", userId)
      .select(TASK_COLUMNS)
      .maybeSingle();

    if (error) {
      const failure = describeTaskFailure(error, "update_task");
      logTaskFailure(failure);
      return { ok: false, failure };
    }

    if (!data) {
      return { ok: false, failure: createTaskFailure("not_found", "update_task") };
    }

    return { ok: true, task: toTask(data as TaskRowWithProject) };
  } catch (error) {
    const failure = describeTaskFailure(error, "update_task");
    logTaskFailure(failure);
    return { ok: false, failure };
  }
}

export async function deleteTask(userId: string, taskId: string): Promise<TaskDeleteResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTaskFailure("not_configured", "delete_task") };
  }

  if (!isTaskId(taskId)) {
    return { ok: false, failure: createTaskFailure("not_found", "delete_task") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", taskId)
      .eq("user_id", userId)
      .select("id, project_id")
      .maybeSingle();

    if (error) {
      const failure = describeTaskFailure(error, "delete_task");
      logTaskFailure(failure);
      return { ok: false, failure };
    }

    if (!data) {
      return { ok: false, failure: createTaskFailure("not_found", "delete_task") };
    }

    return { ok: true, projectId: data.project_id };
  } catch (error) {
    const failure = describeTaskFailure(error, "delete_task");
    logTaskFailure(failure);
    return { ok: false, failure };
  }
}
