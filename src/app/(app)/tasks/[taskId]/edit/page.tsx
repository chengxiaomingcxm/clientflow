import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { DeleteTaskForm } from "@/components/tasks/delete-task-form";
import { TaskForm } from "@/components/tasks/task-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { listProjects } from "@/lib/projects/queries";
import { updateTaskAction } from "@/lib/tasks/actions";
import { taskFormValuesFromTask } from "@/lib/tasks/form-state";
import { getTaskById } from "@/lib/tasks/queries";

export const metadata: Metadata = {
  title: "Edit task | ClientFlow",
};

/** 编辑任务页（Phase 4），同时提供二次确认删除入口。 */
export default async function EditTaskPage(props: PageProps<"/tasks/[taskId]/edit">) {
  const { taskId } = await props.params;

  const current = await getCurrentUser();

  if (current.status !== "authenticated") {
    redirect(buildLoginPath(`/tasks/${taskId}/edit`));
  }

  const [taskResult, projectsResult] = await Promise.all([
    getTaskById(current.user.id, taskId),
    listProjects(current.user.id),
  ]);

  if (!taskResult.ok) {
    if (taskResult.failure.code === "not_found") {
      notFound();
    }

    return (
      <div className="space-y-8">
        <h1 className="text-3xl font-semibold tracking-tight">Edit task</h1>
        <AuthNotice
          title="This task is unavailable"
          message={taskResult.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  if (!projectsResult.ok) {
    return (
      <div className="space-y-8">
        <h1 className="text-3xl font-semibold tracking-tight">Edit task</h1>
        <AuthNotice
          title="Projects are unavailable"
          message={projectsResult.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  const task = taskResult.task;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link
          href={`/projects/${task.projectId}`}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          <span aria-hidden="true">←</span> Back to {task.projectName ?? "project"}
        </Link>

        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">Edit task</h1>
            <p className="text-muted-foreground">
              Update the task details, status, priority or due date.
            </p>
          </div>

          <DeleteTaskForm taskId={task.id} taskTitle={task.title} />
        </header>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Task details</h2>
          </CardTitle>
          <CardDescription>Changes are saved immediately.</CardDescription>
        </CardHeader>

        <CardContent>
          <TaskForm
            action={updateTaskAction}
            projects={projectsResult.projects}
            taskId={task.id}
            initialValues={taskFormValuesFromTask(task)}
            submitLabel="Save changes"
            pendingLabel="Saving…"
            cancelHref={`/projects/${task.projectId}`}
          />
        </CardContent>
      </Card>
    </div>
  );
}
