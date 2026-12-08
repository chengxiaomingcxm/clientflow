import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";
import { buttonVariants } from "@/components/ui/button";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth/user";
import { getDashboardData } from "@/lib/dashboard/queries";
import { getServerLocale } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.dashboard.metaTitle };
}

/** 仪表盘主页（Phase 5）：服务端聚合当前租户的营收、项目、任务与截止日期。 */
export default async function DashboardPage() {
  const current = await getCurrentUser();

  if (current.status === "authenticated") {
    return <DashboardView user={current.user} />;
  }

  redirect(buildLoginPath("/dashboard"));
}

async function DashboardView({ user }: { user: AuthenticatedUser }) {
  const [result, { messages }] = await Promise.all([getDashboardData(user.id), getServerLocale()]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">{messages.dashboard.title}</h1>
          <p className="text-muted-foreground">{messages.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/clients/new" className={cn(buttonVariants({ variant: "outline" }))}>
            {messages.dashboard.newClient}
          </Link>
          <Link href="/projects/new" className={cn(buttonVariants())}>
            {messages.dashboard.newProject}
          </Link>
        </div>
      </header>

      {result.ok ? (
        <DashboardOverview
          metrics={result.metrics}
          monthlySeries={result.monthlySeries}
          analyticsProjects={result.analyticsProjects}
        />
      ) : (
        <AuthNotice
          title={messages.dashboard.unavailableTitle}
          message={result.message}
          variant="destructive"
        />
      )}
    </div>
  );
}
