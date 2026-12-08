"use client";

import Link from "next/link";

import { useLocale } from "@/components/i18n/locale-provider";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/tasks/task-badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { updateTaskStatusAction } from "@/lib/tasks/actions";
import { cn } from "@/lib/utils";
import type { TaskPriority, TaskStatus } from "@/types/database";

export type TaskListItem = {
  id: string;
  projectId: string;
  projectName: string | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
};

/**
 * 任务列表与空状态组件（可在 `/tasks` 与 `/projects/[projectId]` 复用）。
 */
export function TaskList({
  tasks,
  showProject = true,
  activeStatus,
  activePriority,
  newTaskHref = "/tasks/new",
}: {
  tasks: TaskListItem[];
  showProject?: boolean;
  activeStatus?: TaskStatus;
  activePriority?: TaskPriority;
  newTaskHref?: string;
}) {
  const { messages } = useLocale();

  if (tasks.length === 0) {
    return (
      <EmptyTasks
        activeStatus={activeStatus}
        activePriority={activePriority}
        newTaskHref={newTaskHref}
      />
    );
  }

  return (
    <ul aria-label={messages.tasks.listAriaLabel} className="space-y-3">
      {tasks.map((task) => (
        <li key={task.id}>
          <TaskRow task={task} showProject={showProject} />
        </li>
      ))}
    </ul>
  );
}

function TaskRow({ task, showProject }: { task: TaskListItem; showProject: boolean }) {
  const { messages } = useLocale();
  const quickAction =
    task.status === "done"
      ? { status: "todo" as const, label: messages.tasks.reopen }
      : { status: "done" as const, label: messages.tasks.markDone };

  return (
    <Card size="sm">
      <CardContent>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "font-medium",
                  task.status === "done" && "text-muted-foreground line-through",
                )}
              >
                {task.title}
              </span>
              <TaskStatusBadge status={task.status} />
              <TaskPriorityBadge priority={task.priority} />
            </div>

            <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              {showProject && task.projectName ? (
                <Link
                  href={`/projects/${task.projectId}`}
                  className="underline-offset-4 hover:underline"
                >
                  {task.projectName}
                </Link>
              ) : null}
              {showProject && task.projectName && task.dueDate ? (
                <span aria-hidden="true">·</span>
              ) : null}
              {task.dueDate ? (
                <span>
                  {messages.common.duePrefix} {task.dueDate}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form action={updateTaskStatusAction}>
              <input type="hidden" name="taskId" value={task.id} />
              <input type="hidden" name="status" value={quickAction.status} />
              <Button type="submit" variant="outline" size="sm">
                {quickAction.label}
              </Button>
            </form>

            <Link
              href={`/tasks/${task.id}/edit`}
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              {messages.common.edit}
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function EmptyTasks({
  activeStatus,
  activePriority,
  newTaskHref = "/tasks/new",
}: {
  activeStatus?: TaskStatus;
  activePriority?: TaskPriority;
  newTaskHref?: string;
}) {
  const { locale, messages } = useLocale();

  if (activeStatus || activePriority) {
    const statusText = activeStatus
      ? locale === "zh"
        ? messages.taskStatus[activeStatus]
        : messages.taskStatus[activeStatus].toLowerCase()
      : null;

    const priorityText = activePriority
      ? locale === "zh"
        ? `${messages.taskPriority[activePriority]}${messages.tasks.emptyFilteredPrioritySuffix}`
        : `${messages.taskPriority[activePriority].toLowerCase()}${messages.tasks.emptyFilteredPrioritySuffix}`
      : null;

    const filterParts = [statusText, priorityText].filter(Boolean);

    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{messages.tasks.emptyFilteredTitle}</h2>
          </CardTitle>
          <CardDescription>
            {messages.tasks.emptyFilteredPrefix}
            {filterParts.join(locale === "zh" ? "、" : ", ")}
            {messages.tasks.emptyFilteredSuffix}
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-wrap items-center gap-3">
          <Link href="/tasks" className={cn(buttonVariants({ variant: "outline" }))}>
            {messages.tasks.showAllBtn}
          </Link>
          <Link href={newTaskHref} className={cn(buttonVariants())}>
            {messages.tasks.newTask}
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{messages.tasks.emptyTitle}</h2>
        </CardTitle>
        <CardDescription>{messages.tasks.emptyDesc}</CardDescription>
      </CardHeader>

      <CardContent>
        <Link href={newTaskHref} className={cn(buttonVariants())}>
          {messages.tasks.emptyCta}
        </Link>
      </CardContent>
    </Card>
  );
}
