"use client";

import Link from "next/link";

import { useLocale } from "@/components/i18n/locale-provider";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatProjectValue } from "@/lib/projects/form-state";
import { cn } from "@/lib/utils";
import type { ProjectStatus } from "@/types/database";

export type ProjectListItem = {
  id: string;
  clientId: string;
  clientName: string | null;
  name: string;
  status: ProjectStatus;
  value: number;
  dueDate: string | null;
};

/**
 * 项目列表与空状态展示组件（可在 `/projects` 和 `/clients/[clientId]` 复用）。
 */
export function ProjectList({
  projects,
  activeStatus,
  showClient = true,
  newProjectHref = "/projects/new",
}: {
  projects: ProjectListItem[];
  activeStatus?: ProjectStatus;
  showClient?: boolean;
  newProjectHref?: string;
}) {
  const { messages } = useLocale();

  if (projects.length === 0) {
    return <EmptyProjects activeStatus={activeStatus} newProjectHref={newProjectHref} />;
  }

  return (
    <ul aria-label={messages.projects.listAriaLabel} className="space-y-3">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectRow project={project} showClient={showClient} />
        </li>
      ))}
    </ul>
  );
}

function ProjectRow({ project, showClient }: { project: ProjectListItem; showClient: boolean }) {
  const { messages } = useLocale();
  const details: string[] = [];

  if (showClient && project.clientName) {
    details.push(project.clientName);
  }

  details.push(formatProjectValue(project.value));

  if (project.dueDate) {
    details.push(`${messages.common.duePrefix} ${project.dueDate}`);
  }

  return (
    <Card size="sm">
      <CardContent>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/projects/${project.id}`}
              className="font-medium underline-offset-4 hover:underline"
            >
              {project.name}
            </Link>
            <ProjectStatusBadge status={project.status} />
          </div>

          <p className="text-sm text-muted-foreground">{details.join(" · ")}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function EmptyProjects({
  activeStatus,
  newProjectHref = "/projects/new",
}: {
  activeStatus?: ProjectStatus;
  newProjectHref?: string;
}) {
  const { locale, messages } = useLocale();

  if (activeStatus) {
    const statusText =
      locale === "zh"
        ? messages.projectStatus[activeStatus]
        : messages.projectStatus[activeStatus].toLowerCase();

    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>
              {messages.projects.emptyFilteredPrefix}
              {statusText}
              {messages.projects.emptyFilteredSuffix}
            </h2>
          </CardTitle>
          <CardDescription>{messages.projects.emptyFilteredDesc}</CardDescription>
        </CardHeader>

        <CardContent className="flex flex-wrap items-center gap-3">
          <Link href="/projects" className={cn(buttonVariants({ variant: "outline" }))}>
            {messages.projects.showAllBtn}
          </Link>
          <Link href={newProjectHref} className={cn(buttonVariants())}>
            {messages.projects.newProject}
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{messages.projects.emptyTitle}</h2>
        </CardTitle>
        <CardDescription>{messages.projects.emptyDesc}</CardDescription>
      </CardHeader>

      <CardContent>
        <Link href={newProjectHref} className={cn(buttonVariants())}>
          {messages.projects.emptyCta}
        </Link>
      </CardContent>
    </Card>
  );
}
