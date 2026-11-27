import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { ProjectList } from "@/components/projects/project-list";
import { buttonVariants } from "@/components/ui/button";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth/user";
import { listProjects } from "@/lib/projects/queries";
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  isProjectStatus,
} from "@/lib/validation/projects";
import { cn } from "@/lib/utils";
import type { ProjectStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Projects | ClientFlow",
};

/**
 * 项目列表页（Phase 3）。
 * 服务端读取当前用户拥有的项目，支持通过 `?status=` 按状态筛选。
 */
export default async function ProjectsPage(props: PageProps<"/projects">) {
  const searchParams = await props.searchParams;
  const rawStatus = Array.isArray(searchParams.status)
    ? searchParams.status[0]
    : searchParams.status;
  const activeStatus =
    typeof rawStatus === "string" && isProjectStatus(rawStatus) ? rawStatus : undefined;

  const current = await getCurrentUser();

  if (current.status === "authenticated") {
    return <ProjectsView user={current.user} activeStatus={activeStatus} />;
  }

  redirect(buildLoginPath(activeStatus ? `/projects?status=${activeStatus}` : "/projects"));
}

async function ProjectsView({
  user,
  activeStatus,
}: {
  user: AuthenticatedUser;
  activeStatus?: ProjectStatus;
}) {
  const result = await listProjects(user.id, { status: activeStatus });

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
          <p className="text-muted-foreground">
            Client engagements, timelines, status and agreed project value.
          </p>
        </div>

        <Link href="/projects/new" className={cn(buttonVariants())}>
          New project
        </Link>
      </header>

      <nav aria-label="Filter projects by status" className="flex flex-wrap items-center gap-2">
        <Link
          href="/projects"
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
        {PROJECT_STATUSES.map((status) => (
          <Link
            key={status}
            href={`/projects?status=${status}`}
            aria-current={activeStatus === status ? "page" : undefined}
            className={cn(
              buttonVariants({
                variant: activeStatus === status ? "default" : "outline",
                size: "sm",
              }),
            )}
          >
            {PROJECT_STATUS_LABELS[status]}
          </Link>
        ))}
      </nav>

      {result.ok ? (
        <ProjectList projects={result.projects} activeStatus={activeStatus} />
      ) : (
        <AuthNotice
          title="Projects are unavailable"
          message={result.failure.message}
          variant="destructive"
        />
      )}
    </div>
  );
}
