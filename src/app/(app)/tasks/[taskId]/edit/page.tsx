import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { DeleteTaskForm } from "@/components/tasks/delete-task-form";
import { TaskForm } from "@/components/tasks/task-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { getServerLocale } from "@/lib/i18n/server";
import { listProjects } from "@/lib/projects/queries";
import { updateTaskAction } from "@/lib/tasks/actions";
import { taskFormValuesFromTask } from "@/lib/tasks/form-state";
import { getTaskById } from "@/lib/tasks/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.tasks.editMetaTitle };
}

/** 编辑任务页（Phase 4），同时提供二次确认删除入口。 */
export default async function EditTaskPage(props: PageProps<"/tasks/[taskId]/edit">) {
  const { taskId } = await props.params;

  const [current, { messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);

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
        <h1 className="text-3xl font-semibold tracking-tight">{messages.tasks.editTitle}</h1>
        <AuthNotice
          title={messages.tasks.singleUnavailableTitle}
          message={taskResult.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  if (!projectsResult.ok) {
    return (
      <div className="space-y-8">
        <h1 className="text-3xl font-semibold tracking-tight">{messages.tasks.editTitle}</h1>
        <AuthNotice
          title={messages.tasks.projectsUnavailableTitle}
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
          <span aria-hidden="true">←</span> {messages.tasks.backToPrefix}
          {task.projectName ?? messages.tasks.fallbackProjectName}
        </Link>

        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">{messages.tasks.editTitle}</h1>
            <p className="text-muted-foreground">{messages.tasks.editSubtitle}</p>
          </div>

          <DeleteTaskForm taskId={task.id} taskTitle={task.title} />
        </header>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{messages.tasks.detailsCardTitle}</h2>
          </CardTitle>
          <CardDescription>{messages.tasks.detailsCardDescEdit}</CardDescription>
        </CardHeader>

        <CardContent>
          <TaskForm
            action={updateTaskAction}
            projects={projectsResult.projects}
            taskId={task.id}
            initialValues={taskFormValuesFromTask(task)}
            submitLabel={messages.tasks.editSubmit}
            pendingLabel={messages.common.saving}
            cancelHref={`/projects/${task.projectId}`}
          />
        </CardContent>
      </Card>
    </div>
  );
}
