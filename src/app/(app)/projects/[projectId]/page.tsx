import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { DeleteProjectForm } from "@/components/projects/delete-project-form";
import { ProjectProgressCard } from "@/components/projects/project-progress";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { TaskList } from "@/components/tasks/task-list";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { getServerLocale } from "@/lib/i18n/server";
import { formatProjectValue } from "@/lib/projects/form-state";
import { calculateProjectProgress } from "@/lib/projects/progress";
import { getProjectById } from "@/lib/projects/queries";
import { listTasks } from "@/lib/tasks/queries";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.projects.detailMetaTitle };
}

/**
 * 项目详情页（Phase 3）。
 * 不存在、非本租户与非法 UUID 统一调用 `notFound()`，不泄露跨租户存在性。
 */
export default async function ProjectDetailPage(props: PageProps<"/projects/[projectId]">) {
  const { projectId } = await props.params;

  const [current, { messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);

  if (current.status !== "authenticated") {
    redirect(buildLoginPath(`/projects/${projectId}`));
  }

  const result = await getProjectById(current.user.id, projectId);

  if (!result.ok) {
    if (result.failure.code === "not_found") {
      notFound();
    }

    return (
      <div className="space-y-8">
        <h1 className="text-3xl font-semibold tracking-tight">{messages.projects.fallbackTitle}</h1>
        <AuthNotice
          title={messages.projects.singleUnavailableTitle}
          message={result.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  const project = result.project;
  const tasksResult = await listTasks(current.user.id, { projectId: project.id });
  const progress = tasksResult.ok ? calculateProjectProgress(tasksResult.tasks) : null;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link href="/projects" className="text-sm text-muted-foreground hover:text-foreground">
          <span aria-hidden="true">←</span> {messages.projects.backToProjects}
        </Link>

        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
              <ProjectStatusBadge status={project.status} />
            </div>
            <p className="text-muted-foreground">
              {messages.projects.clientPrefix}{" "}
              <Link
                href={`/clients/${project.clientId}`}
                className="underline underline-offset-4 hover:text-foreground"
              >
                {project.clientName ?? messages.projects.viewClient}
              </Link>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/projects/${project.id}/edit`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              {messages.projects.editProject}
            </Link>

            <DeleteProjectForm projectId={project.id} projectName={project.name} />
          </div>
        </header>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{messages.projects.infoTitle}</h2>
          </CardTitle>
          <CardDescription>{messages.projects.infoDesc}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <DetailItem
              label={messages.projects.clientLabel}
              value={
                <Link
                  href={`/clients/${project.clientId}`}
                  className="underline underline-offset-4"
                >
                  {project.clientName ?? messages.projects.viewClient}
                </Link>
              }
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.projects.statusLabel}
              value={<ProjectStatusBadge status={project.status} />}
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.projects.valueLabel}
              value={formatProjectValue(project.value)}
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.projects.startDateLabel}
              value={project.startDate}
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.projects.dueDateLabel}
              value={project.dueDate}
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.projects.createdLabel}
              value={<time dateTime={project.createdAt}>{formatDate(project.createdAt)}</time>}
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.projects.updatedLabel}
              value={<time dateTime={project.updatedAt}>{formatDate(project.updatedAt)}</time>}
              notProvidedLabel={messages.common.notProvided}
            />
          </dl>

          <div className="space-y-1">
            <h3 className="text-sm font-medium">{messages.projects.descriptionTitle}</h3>
            {project.description ? (
              <p className="text-sm whitespace-pre-line text-muted-foreground">
                {project.description}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">{messages.projects.noDescription}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {progress ? <ProjectProgressCard progress={progress} /> : null}

      <section aria-labelledby="project-tasks-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 id="project-tasks-heading" className="text-xl font-semibold tracking-tight">
              {messages.projects.tasksTitle}
            </h2>
            <p className="text-sm text-muted-foreground">{messages.projects.tasksDesc}</p>
          </div>

          <Link
            href={`/tasks/new?projectId=${project.id}`}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            {messages.projects.newTask}
          </Link>
        </div>

        {tasksResult.ok ? (
          <TaskList
            tasks={tasksResult.tasks}
            showProject={false}
            newTaskHref={`/tasks/new?projectId=${project.id}`}
          />
        ) : (
          <AuthNotice
            title={messages.projects.tasksUnavailableTitle}
            message={tasksResult.failure.message}
            variant="destructive"
          />
        )}
      </section>
    </div>
  );
}

function DetailItem({
  label,
  value,
  notProvidedLabel,
}: {
  label: string;
  value: React.ReactNode;
  notProvidedLabel: string;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value ?? notProvidedLabel}</dd>
    </div>
  );
}

function formatDate(timestamp: string): string {
  return timestamp.slice(0, 10);
}
