"use client";

import { Calendar, CheckCircle2, Circle, DollarSign, Lock, User, X } from "lucide-react";
import { useEffect } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/tasks/task-badges";
import { Button } from "@/components/ui/button";
import type { DemoProject, DemoTask } from "@/lib/demo/data";
import { formatProjectValue } from "@/lib/projects/form-state";
import { calculateProjectProgress } from "@/lib/projects/progress";
import { cn } from "@/lib/utils";
import type { ProjectStatus } from "@/types/database";

const ALL_PROJECT_STATUSES: readonly ProjectStatus[] = [
  "planning",
  "in_progress",
  "on_hold",
  "completed",
  "cancelled",
];

/**
 * 项目详情右侧滑出抽屉：支持查看项目预算、交付进度条、实时修改状态，并直接在抽屉中勾选完成关联任务。
 */
export function DemoProjectDrawer({
  project,
  tasks,
  canWriteProjects,
  canWriteTasks,
  onChangeStatus,
  onToggleTaskDone,
  onClose,
}: {
  project: DemoProject | null;
  tasks: readonly DemoTask[];
  canWriteProjects: boolean;
  canWriteTasks: boolean;
  onChangeStatus: (projectId: string, status: ProjectStatus) => void;
  onToggleTaskDone: (taskId: string) => void;
  onClose: () => void;
}) {
  const { locale, messages } = useLocale();
  const isZh = locale === "zh";

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  const projectTasks = tasks.filter((task) => task.projectId === project.id);
  const progress = calculateProjectProgress(projectTasks);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isZh ? `项目详情：${project.name}` : `Project details: ${project.name}`}
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l bg-card shadow-2xl">
        {/* 抽屉顶部 */}
        <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight">{project.name}</h2>
              <ProjectStatusBadge status={project.status} />
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <User className="size-3.5" aria-hidden="true" />
              <span>{project.clientName}</span>
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label={isZh ? "关闭项目详情抽屉" : "Close project details"}
          >
            <X className="size-4" />
          </Button>
        </div>

        {/* 抽屉内容主体 */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* 关键元信息卡片 */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border bg-muted/25 p-3.5">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <DollarSign className="size-3.5 text-emerald-600" aria-hidden="true" />
                {isZh ? "合同预算" : "Contract value"}
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {formatProjectValue(project.value)}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/25 p-3.5">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="size-3.5 text-primary" aria-hidden="true" />
                {isZh ? "交付周期" : "Timeline"}
              </p>
              <p className="mt-1 text-sm font-semibold tabular-nums">
                {project.startDate} &rarr; {project.dueDate}
              </p>
            </div>
          </div>

          {/* 实时状态切换（受 RBAC 控制） */}
          <div className="space-y-2 rounded-lg border p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="drawer-project-status"
                className="text-xs font-medium text-muted-foreground"
              >
                {isZh
                  ? "项目状态（实时影响营收与管线）"
                  : "Project status (updates revenue & pipeline live)"}
              </label>
              {!canWriteProjects ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                  <Lock className="size-3" aria-hidden="true" />
                  {isZh ? "只读" : "Read-only"}
                </span>
              ) : null}
            </div>
            <select
              id="drawer-project-status"
              value={project.status}
              disabled={!canWriteProjects}
              onChange={(event) => onChangeStatus(project.id, event.target.value as ProjectStatus)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs disabled:opacity-60"
            >
              {ALL_PROJECT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {messages.projectStatus[status]}
                </option>
              ))}
            </select>
          </div>

          {/* 自动计算的交付进度条 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">
                {isZh ? "交付进度（由任务状态实时计算）" : "Delivery progress (auto-calculated)"}
              </span>
              <span className="font-semibold tabular-nums">
                {progress.percentage}% ({progress.completed}/{progress.total})
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  progress.percentage === 100 ? "bg-emerald-500" : "bg-primary",
                )}
                style={{ width: `${progress.percentage}%` }}
              />
            </div>
          </div>

          {/* 关联任务列表 */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {isZh
                  ? `关联交付任务 (${projectTasks.length})`
                  : `Linked Deliverables (${projectTasks.length})`}
              </h3>
              <span className="text-xs text-muted-foreground">
                {isZh ? "点击直接切换完成状态" : "Click to toggle completion"}
              </span>
            </div>

            {projectTasks.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                {isZh ? "该项目暂无拆分任务。" : "No tasks linked to this project yet."}
              </p>
            ) : (
              <ul className="space-y-2">
                {projectTasks.map((task) => {
                  const isDone = task.status === "done";
                  return (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-lg border bg-background p-3"
                    >
                      <button
                        type="button"
                        disabled={!canWriteTasks}
                        onClick={() => onToggleTaskDone(task.id)}
                        className="flex flex-1 items-start gap-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isDone ? (
                          <CheckCircle2
                            className="mt-0.5 size-4 shrink-0 text-emerald-500"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        )}
                        <div className="space-y-1">
                          <p
                            className={cn(
                              "text-sm font-medium",
                              isDone && "text-muted-foreground line-through",
                            )}
                          >
                            {task.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <TaskStatusBadge status={task.status} />
                            <TaskPriorityBadge priority={task.priority} />
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              {messages.demo.duePrefix} {task.dueDate}
                            </span>
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
