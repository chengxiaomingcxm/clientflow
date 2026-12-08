import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { TaskForm } from "@/components/tasks/task-form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { getServerLocale } from "@/lib/i18n/server";
import { listProjects } from "@/lib/projects/queries";
import { createTaskAction } from "@/lib/tasks/actions";
import { EMPTY_TASK_FORM_VALUES } from "@/lib/tasks/form-state";
import { isProjectId } from "@/lib/validation/projects";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.tasks.newMetaTitle };
}

/** 新建任务页（Phase 4），支持 `?projectId=` 预选所属项目。 */
export default async function NewTaskPage(props: PageProps<"/tasks/new">) {
  const searchParams = await props.searchParams;
  const rawProjectId = Array.isArray(searchParams.projectId)
    ? searchParams.projectId[0]
    : searchParams.projectId;

  const [current, { messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);

  if (current.status !== "authenticated") {
    redirect(buildLoginPath("/tasks/new"));
  }

  const projectsResult = await listProjects(current.user.id);

  if (!projectsResult.ok) {
    return (
      <div className="space-y-8">
        <div className="space-y-4">
          <Link href="/tasks" className="text-sm text-muted-foreground hover:text-foreground">
            <span aria-hidden="true">←</span> {messages.tasks.backToTasks}
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight">{messages.tasks.newTitle}</h1>
        </div>
        <AuthNotice
          title={messages.tasks.projectsUnavailableTitle}
          message={projectsResult.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  const projects = projectsResult.projects;
  const preselectedProjectId =
    typeof rawProjectId === "string" &&
    isProjectId(rawProjectId) &&
    projects.some((project) => project.id === rawProjectId)
      ? rawProjectId
      : "";

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link
          href={preselectedProjectId ? `/projects/${preselectedProjectId}` : "/tasks"}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          <span aria-hidden="true">←</span>{" "}
          {preselectedProjectId ? messages.tasks.backToProject : messages.tasks.backToTasks}
        </Link>

        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">{messages.tasks.newTitle}</h1>
          <p className="text-muted-foreground">{messages.tasks.newSubtitle}</p>
        </header>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{messages.tasks.addProjectFirstTitle}</h2>
            </CardTitle>
            <CardDescription>{messages.tasks.addProjectFirstDesc}</CardDescription>
          </CardHeader>

          <CardContent>
            <Link href="/projects/new" className={cn(buttonVariants())}>
              {messages.tasks.addFirstProjectBtn}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{messages.tasks.detailsCardTitle}</h2>
            </CardTitle>
            <CardDescription>{messages.tasks.detailsCardDescNew}</CardDescription>
          </CardHeader>

          <CardContent>
            <TaskForm
              action={createTaskAction}
              projects={projects}
              initialValues={{
                ...EMPTY_TASK_FORM_VALUES,
                projectId: preselectedProjectId,
              }}
              submitLabel={messages.tasks.createSubmit}
              pendingLabel={messages.common.creating}
              cancelHref={preselectedProjectId ? `/projects/${preselectedProjectId}` : "/tasks"}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
