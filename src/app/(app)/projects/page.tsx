import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { ProjectList } from "@/components/projects/project-list";
import { buttonVariants } from "@/components/ui/button";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth/user";
import { getServerLocale } from "@/lib/i18n/server";
import { listProjects } from "@/lib/projects/queries";
import { PROJECT_STATUSES, isProjectStatus } from "@/lib/validation/projects";
import { cn } from "@/lib/utils";
import type { ProjectStatus } from "@/types/database";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.projects.metaTitle };
}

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
  const [result, { messages }] = await Promise.all([
    listProjects(user.id, { status: activeStatus }),
    getServerLocale(),
  ]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">{messages.projects.title}</h1>
          <p className="text-muted-foreground">{messages.projects.subtitle}</p>
        </div>

        <Link href="/projects/new" className={cn(buttonVariants())}>
          {messages.projects.newProject}
        </Link>
      </header>

      <nav
        aria-label={messages.projects.statusFilterAria}
        className="flex flex-wrap items-center gap-2"
      >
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
          {messages.common.all}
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
            {messages.projectStatus[status]}
          </Link>
        ))}
      </nav>

      {result.ok ? (
        <ProjectList projects={result.projects} activeStatus={activeStatus} />
      ) : (
        <AuthNotice
          title={messages.projects.unavailableTitle}
          message={result.failure.message}
          variant="destructive"
        />
      )}
    </div>
  );
}
