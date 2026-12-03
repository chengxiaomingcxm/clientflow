import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";
import { buttonVariants } from "@/components/ui/button";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth/user";
import { getDashboardData } from "@/lib/dashboard/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard | ClientFlow",
};

/** 仪表盘主页（Phase 5）：服务端聚合当前租户的营收、项目、任务与截止日期。 */
export default async function DashboardPage() {
  const current = await getCurrentUser();

  if (current.status === "authenticated") {
    return <DashboardView user={current.user} />;
  }

  redirect(buildLoginPath("/dashboard"));
}

async function DashboardView({ user }: { user: AuthenticatedUser }) {
  const result = await getDashboardData(user.id);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Revenue, active work and upcoming deadlines across your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/clients/new" className={cn(buttonVariants({ variant: "outline" }))}>
            New client
          </Link>
          <Link href="/projects/new" className={cn(buttonVariants())}>
            New project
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
          title="Dashboard is unavailable"
          message={result.message}
          variant="destructive"
        />
      )}
    </div>
  );
}
