import Link from "next/link";

import { TaskPriorityBadge, TaskStatusBadge } from "@/components/tasks/task-badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { updateTaskStatusAction } from "@/lib/tasks/actions";
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/lib/validation/tasks";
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
    <ul aria-label="Tasks" className="space-y-3">
      {tasks.map((task) => (
        <li key={task.id}>
          <TaskRow task={task} showProject={showProject} />
        </li>
      ))}
    </ul>
  );
}

function nextQuickStatus(status: TaskStatus): { status: TaskStatus; label: string } {
  if (status === "done") {
    return { status: "todo", label: "Reopen" };
  }
  return { status: "done", label: "Mark done" };
}

function TaskRow({ task, showProject }: { task: TaskListItem; showProject: boolean }) {
  const quickAction = nextQuickStatus(task.status);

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
              {task.dueDate ? <span>Due {task.dueDate}</span> : null}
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
              Edit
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
  if (activeStatus || activePriority) {
    const filterParts = [
      activeStatus ? TASK_STATUS_LABELS[activeStatus].toLowerCase() : null,
      activePriority ? `${TASK_PRIORITY_LABELS[activePriority].toLowerCase()} priority` : null,
    ].filter(Boolean);

    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>No matching tasks</h2>
          </CardTitle>
          <CardDescription>
            No {filterParts.join(", ")} tasks were found. Clear the filter or add a new task.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-wrap items-center gap-3">
          <Link href="/tasks" className={cn(buttonVariants({ variant: "outline" }))}>
            Show all tasks
          </Link>
          <Link href={newTaskHref} className={cn(buttonVariants())}>
            New task
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>No tasks yet</h2>
        </CardTitle>
        <CardDescription>
          Break projects into actionable tasks to track deadlines and completion progress.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <Link href={newTaskHref} className={cn(buttonVariants())}>
          Add your first task
        </Link>
      </CardContent>
    </Card>
  );
}
