import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { TaskForm } from "@/components/tasks/task-form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { listProjects } from "@/lib/projects/queries";
import { createTaskAction } from "@/lib/tasks/actions";
import { EMPTY_TASK_FORM_VALUES } from "@/lib/tasks/form-state";
import { isProjectId } from "@/lib/validation/projects";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "New task | ClientFlow",
};

/** 新建任务页（Phase 4），支持 `?projectId=` 预选所属项目。 */
export default async function NewTaskPage(props: PageProps<"/tasks/new">) {
  const searchParams = await props.searchParams;
  const rawProjectId = Array.isArray(searchParams.projectId)
    ? searchParams.projectId[0]
    : searchParams.projectId;

  const current = await getCurrentUser();

  if (current.status !== "authenticated") {
    redirect(buildLoginPath("/tasks/new"));
  }

  const projectsResult = await listProjects(current.user.id);

  if (!projectsResult.ok) {
    return (
      <div className="space-y-8">
        <div className="space-y-4">
          <Link href="/tasks" className="text-sm text-muted-foreground hover:text-foreground">
            <span aria-hidden="true">←</span> Back to tasks
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight">New task</h1>
        </div>
        <AuthNotice
          title="Projects are unavailable"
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
          {preselectedProjectId ? "Back to project" : "Back to tasks"}
        </Link>

        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">New task</h1>
          <p className="text-muted-foreground">
            Add a task to one of your projects to track completion progress.
          </p>
        </header>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Add a project first</h2>
            </CardTitle>
            <CardDescription>
              Every task belongs to a project. Create a project first, then add tasks to it.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <Link href="/projects/new" className={cn(buttonVariants())}>
              Add your first project
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Task details</h2>
            </CardTitle>
            <CardDescription>
              Title, project, status and priority are required. Due date and description are
              optional.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <TaskForm
              action={createTaskAction}
              projects={projects}
              initialValues={{
                ...EMPTY_TASK_FORM_VALUES,
                projectId: preselectedProjectId,
              }}
              submitLabel="Create task"
              pendingLabel="Creating…"
              cancelHref={preselectedProjectId ? `/projects/${preselectedProjectId}` : "/tasks"}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
