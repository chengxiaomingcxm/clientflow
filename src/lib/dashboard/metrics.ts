import { calculateProjectProgress, type ProjectProgress } from "@/lib/projects/progress";
import type { ProjectStatus, TaskPriority, TaskStatus } from "@/types/database";

/**
 * 仪表盘指标与营收计算纯函数模块（Phase 5）。
 *
 * 营收口径（与 Master Development Instructions 一致）：
 *  - Completed Revenue: SUM(project.value) WHERE project.status = 'completed'
 *  - Pipeline Value:    SUM(project.value) WHERE project.status != 'cancelled'
 *
 * 所有金额累加均先转为整数分（cents）再还原，避免 JavaScript 浮点精度误差。
 */

export type DashboardClientInput = {
  id: string;
};

export type DashboardProjectInput = {
  id: string;
  name: string;
  clientId: string;
  clientName: string | null;
  status: ProjectStatus;
  value: number;
  dueDate: string | null;
  updatedAt: string;
  createdAt: string;
};

export type DashboardTaskInput = {
  id: string;
  projectId: string;
  projectName: string | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
};

export type RecentProjectSummary = {
  id: string;
  name: string;
  clientName: string | null;
  status: ProjectStatus;
  value: number;
  dueDate: string | null;
  progress: ProjectProgress;
};

export type UpcomingDeadlineItem = {
  id: string;
  kind: "project" | "task";
  title: string;
  subtitle: string | null;
  dueDate: string;
  href: string;
  isOverdue: boolean;
};

export type DashboardMetrics = {
  completedRevenue: number;
  pipelineValue: number;
  totalClients: number;
  activeProjects: number;
  openTasks: number;
  recentProjects: RecentProjectSummary[];
  upcomingDeadlines: UpcomingDeadlineItem[];
};

const ACTIVE_PROJECT_STATUSES = new Set<ProjectStatus>(["planning", "in_progress", "on_hold"]);
const RECENT_PROJECTS_LIMIT = 5;
const UPCOMING_DEADLINES_LIMIT = 6;

function sumCurrency(values: readonly number[]): number {
  let cents = 0;
  for (const value of values) {
    if (Number.isFinite(value)) {
      cents += Math.round(value * 100);
    }
  }
  return cents / 100;
}

/** 计算仪表盘所需的全部 KPI、最近项目与即将到期事项。 */
export function computeDashboardMetrics(input: {
  clients: readonly DashboardClientInput[];
  projects: readonly DashboardProjectInput[];
  tasks: readonly DashboardTaskInput[];
  /** YYYY-MM-DD 格式的基准日期，默认取 UTC 当天；测试可显式注入。 */
  today?: string;
}): DashboardMetrics {
  const today = input.today ?? new Date().toISOString().slice(0, 10);

  const completedRevenue = sumCurrency(
    input.projects.filter((p) => p.status === "completed").map((p) => p.value),
  );

  const pipelineValue = sumCurrency(
    input.projects.filter((p) => p.status !== "cancelled").map((p) => p.value),
  );

  const totalClients = input.clients.length;

  const activeProjects = input.projects.filter((p) => ACTIVE_PROJECT_STATUSES.has(p.status)).length;

  const openTasks = input.tasks.filter((t) => t.status !== "done").length;

  // 按 projectId 分组任务以计算各项目进度
  const tasksByProject = new Map<string, DashboardTaskInput[]>();
  for (const task of input.tasks) {
    const list = tasksByProject.get(task.projectId);
    if (list) {
      list.push(task);
    } else {
      tasksByProject.set(task.projectId, [task]);
    }
  }

  const recentProjects: RecentProjectSummary[] = [...input.projects]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, RECENT_PROJECTS_LIMIT)
    .map((project) => ({
      id: project.id,
      name: project.name,
      clientName: project.clientName,
      status: project.status,
      value: project.value,
      dueDate: project.dueDate,
      progress: calculateProjectProgress(tasksByProject.get(project.id) ?? []),
    }));

  const deadlineCandidates: UpcomingDeadlineItem[] = [];

  for (const project of input.projects) {
    if (project.dueDate && ACTIVE_PROJECT_STATUSES.has(project.status)) {
      deadlineCandidates.push({
        id: `project-${project.id}`,
        kind: "project",
        title: project.name,
        subtitle: project.clientName,
        dueDate: project.dueDate,
        href: `/projects/${project.id}`,
        isOverdue: project.dueDate < today,
      });
    }
  }

  for (const task of input.tasks) {
    if (task.dueDate && task.status !== "done") {
      deadlineCandidates.push({
        id: `task-${task.id}`,
        kind: "task",
        title: task.title,
        subtitle: task.projectName,
        dueDate: task.dueDate,
        href: `/tasks/${task.id}/edit`,
        isOverdue: task.dueDate < today,
      });
    }
  }

  const upcomingDeadlines = deadlineCandidates
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title))
    .slice(0, UPCOMING_DEADLINES_LIMIT);

  return {
    completedRevenue,
    pipelineValue,
    totalClients,
    activeProjects,
    openTasks,
    recentProjects,
    upcomingDeadlines,
  };
}
