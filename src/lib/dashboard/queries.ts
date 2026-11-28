import "server-only";

import { listClients } from "@/lib/clients/queries";
import { listProjects } from "@/lib/projects/queries";
import { listTasks } from "@/lib/tasks/queries";

import { computeDashboardMetrics, type DashboardMetrics } from "./metrics";

export type DashboardDataResult =
  { ok: true; metrics: DashboardMetrics } | { ok: false; message: string };

/**
 * 并行读取当前用户的客户、项目和任务数据，并在服务端聚合为仪表盘指标。
 * 复用现有三套 DAL，所有查询均受 `user_id` 显式过滤与数据库 RLS 双重保护。
 */
export async function getDashboardData(userId: string): Promise<DashboardDataResult> {
  const [clientsResult, projectsResult, tasksResult] = await Promise.all([
    listClients(userId),
    listProjects(userId),
    listTasks(userId),
  ]);

  if (!clientsResult.ok) {
    return { ok: false, message: clientsResult.failure.message };
  }

  if (!projectsResult.ok) {
    return { ok: false, message: projectsResult.failure.message };
  }

  if (!tasksResult.ok) {
    return { ok: false, message: tasksResult.failure.message };
  }

  const metrics = computeDashboardMetrics({
    clients: clientsResult.clients,
    projects: projectsResult.projects,
    tasks: tasksResult.tasks,
  });

  return { ok: true, metrics };
}
