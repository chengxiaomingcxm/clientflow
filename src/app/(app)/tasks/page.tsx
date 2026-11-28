import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { TaskList } from "@/components/tasks/task-list";
import { buttonVariants } from "@/components/ui/button";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth/user";
import { listTasks } from "@/lib/tasks/queries";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  isTaskPriority,
  isTaskStatus,
} from "@/lib/validation/tasks";
import { cn } from "@/lib/utils";
import type { TaskPriority, TaskStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Tasks | ClientFlow",
};

function buildTasksHref(filters: { status?: TaskStatus; priority?: TaskPriority }): string {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.priority) params.set("priority", filters.priority);
  const query = params.toString();
  return query ? `/tasks?${query}` : "/tasks";
}

/** 全局任务列表页（Phase 4），支持按状态与优先级组合筛选。 */
export default async function TasksPage(props: PageProps<"/tasks">) {
  const searchParams = await props.searchParams;
  const rawStatus = Array.isArray(searchParams.status)
    ? searchParams.status[0]
    : searchParams.status;
  const rawPriority = Array.isArray(searchParams.priority)
    ? searchParams.priority[0]
    : searchParams.priority;

  const activeStatus =
    typeof rawStatus === "string" && isTaskStatus(rawStatus) ? rawStatus : undefined;
  const activePriority =
    typeof rawPriority === "string" && isTaskPriority(rawPriority) ? rawPriority : undefined;

  const current = await getCurrentUser();

  if (current.status === "authenticated") {
    return (
      <TasksView user={current.user} activeStatus={activeStatus} activePriority={activePriority} />
    );
  }

  redirect(buildLoginPath(buildTasksHref({ status: activeStatus, priority: activePriority })));
}

async function TasksView({
  user,
  activeStatus,
  activePriority,
}: {
  user: AuthenticatedUser;
  activeStatus?: TaskStatus;
  activePriority?: TaskPriority;
}) {
  const result = await listTasks(user.id, { status: activeStatus, priority: activePriority });

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Tasks</h1>
          <p className="text-muted-foreground">
            Track action items across all of your projects and update completion status.
          </p>
        </div>

        <Link href="/tasks/new" className={cn(buttonVariants())}>
          New task
        </Link>
      </header>

      <div className="space-y-3">
        <nav aria-label="Filter tasks by status" className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Status:</span>
          <Link
            href={buildTasksHref({ priority: activePriority })}
            aria-current={activeStatus === undefined ? "page" : undefined}
            className={cn(
              buttonVariants({
                variant: activeStatus === undefined ? "default" : "outline",
                size: "sm",
              }),
            )}
          >
            All
          </Link>
          {TASK_STATUSES.map((status) => (
            <Link
              key={status}
              href={buildTasksHref({ status, priority: activePriority })}
              aria-current={activeStatus === status ? "page" : undefined}
              className={cn(
                buttonVariants({
                  variant: activeStatus === status ? "default" : "outline",
                  size: "sm",
                }),
              )}
            >
              {TASK_STATUS_LABELS[status]}
            </Link>
          ))}
        </nav>

        <nav aria-label="Filter tasks by priority" className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Priority:</span>
          <Link
            href={buildTasksHref({ status: activeStatus })}
            aria-current={activePriority === undefined ? "page" : undefined}
            className={cn(
              buttonVariants({
                variant: activePriority === undefined ? "default" : "outline",
                size: "sm",
              }),
            )}
          >
            All
          </Link>
          {TASK_PRIORITIES.map((priority) => (
            <Link
              key={priority}
              href={buildTasksHref({ status: activeStatus, priority })}
              aria-current={activePriority === priority ? "page" : undefined}
              className={cn(
                buttonVariants({
                  variant: activePriority === priority ? "default" : "outline",
                  size: "sm",
                }),
              )}
            >
              {TASK_PRIORITY_LABELS[priority]}
            </Link>
          ))}
        </nav>
      </div>

      {result.ok ? (
        <TaskList
          tasks={result.tasks}
          activeStatus={activeStatus}
          activePriority={activePriority}
        />
      ) : (
        <AuthNotice
          title="Tasks are unavailable"
          message={result.failure.message}
          variant="destructive"
        />
      )}
    </div>
  );
}
