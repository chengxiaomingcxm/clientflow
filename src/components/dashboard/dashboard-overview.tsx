"use client";

import { CheckSquare, DollarSign, FolderKanban, Users } from "lucide-react";
import Link from "next/link";

import { RevenueAnalyticsCharts } from "@/components/dashboard/revenue-analytics-charts";
import { useLocale } from "@/components/i18n/locale-provider";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalyticsProjectInput, MonthlyRevenuePoint } from "@/lib/dashboard/analytics";
import type { DashboardMetrics } from "@/lib/dashboard/metrics";
import { formatProjectValue } from "@/lib/projects/form-state";
import { cn } from "@/lib/utils";

/**
 * 仪表盘主视图组件（含 KPI 图标卡、近 6 个自然月真实数据库营收趋势图表、进度条与临期提醒）。
 */
export function DashboardOverview({
  metrics,
  monthlySeries,
  analyticsProjects,
}: {
  metrics: DashboardMetrics;
  monthlySeries?: readonly MonthlyRevenuePoint[];
  analyticsProjects?: readonly AnalyticsProjectInput[];
}) {
  const { messages } = useLocale();
  const chartProjects =
    analyticsProjects ??
    metrics.recentProjects.map((project) => ({
      status: project.status,
      value: project.value,
      dueDate: project.dueDate,
    }));

  return (
    <div className="space-y-8">
      <section
        aria-label={messages.dashboard.metricsLabel}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <KpiCard
          label={messages.dashboard.completedRevenue}
          value={formatProjectValue(metrics.completedRevenue)}
          hint={`${messages.dashboard.pipelinePrefix} ${formatProjectValue(metrics.pipelineValue)}`}
          href="/projects?status=completed"
          icon={DollarSign}
          iconTone="bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300"
        />
        <KpiCard
          label={messages.dashboard.totalClients}
          value={String(metrics.totalClients)}
          hint={messages.dashboard.allActiveClientsHint}
          href="/clients"
          icon={Users}
          iconTone="bg-sky-500/12 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300"
        />
        <KpiCard
          label={messages.dashboard.activeProjects}
          value={String(metrics.activeProjects)}
          hint={messages.dashboard.activeProjectsHint}
          href="/projects"
          icon={FolderKanban}
          iconTone="bg-primary/12 text-primary"
        />
        <KpiCard
          label={messages.dashboard.openTasks}
          value={String(metrics.openTasks)}
          hint={messages.dashboard.openTasksHint}
          href="/tasks"
          icon={CheckSquare}
          iconTone="bg-amber-500/12 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300"
        />
      </section>

      <RevenueAnalyticsCharts
        mode="live"
        completedRevenue={metrics.completedRevenue}
        pipelineValue={metrics.pipelineValue}
        projects={chartProjects}
        monthlySeries={monthlySeries}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>
                <h2>{messages.dashboard.recentProjects}</h2>
              </CardTitle>
              <Link
                href="/projects"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {messages.dashboard.viewAll}
              </Link>
            </div>
            <CardDescription>{messages.dashboard.recentProjectsDesc}</CardDescription>
          </CardHeader>

          <CardContent>
            {metrics.recentProjects.length === 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">{messages.dashboard.emptyProjects}</p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/clients/new"
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    {messages.dashboard.newClient}
                  </Link>
                  <Link href="/projects/new" className={cn(buttonVariants({ size: "sm" }))}>
                    {messages.dashboard.newProject}
                  </Link>
                </div>
              </div>
            ) : (
              <ul aria-label={messages.dashboard.recentProjectsAria} className="divide-y">
                {metrics.recentProjects.map((project) => (
                  <li key={project.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/projects/${project.id}`}
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {project.name}
                          </Link>
                          <ProjectStatusBadge status={project.status} />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {[project.clientName, formatProjectValue(project.value)]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-sm font-semibold tabular-nums">
                          {`${project.progress.percentage}%`}
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {project.progress.total === 0
                            ? messages.dashboard.noTasks
                            : `${project.progress.completed}/${project.progress.total} ${messages.dashboard.doneSuffix}`}
                        </p>
                      </div>
                    </div>

                    {/* 可视化进度条 */}
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-300",
                          project.progress.percentage === 100
                            ? "bg-emerald-500"
                            : project.status === "cancelled"
                              ? "bg-muted-foreground/30"
                              : "bg-primary",
                        )}
                        style={{ width: `${project.progress.percentage}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>
                <h2>{messages.dashboard.upcomingDeadlines}</h2>
              </CardTitle>
              <Link href="/tasks" className="text-sm text-muted-foreground hover:text-foreground">
                {messages.dashboard.viewTasks}
              </Link>
            </div>
            <CardDescription>{messages.dashboard.upcomingDeadlinesDesc}</CardDescription>
          </CardHeader>

          <CardContent>
            {metrics.upcomingDeadlines.length === 0 ? (
              <p className="text-sm text-muted-foreground">{messages.dashboard.emptyDeadlines}</p>
            ) : (
              <ul aria-label={messages.dashboard.upcomingDeadlinesAria} className="divide-y">
                {metrics.upcomingDeadlines.map((item) => (
                  <li key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={item.href}
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {item.title}
                          </Link>
                          <span className="rounded border bg-muted/40 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {item.kind === "project"
                              ? messages.dashboard.kindProject
                              : messages.dashboard.kindTask}
                          </span>
                        </div>
                        {item.subtitle ? (
                          <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                        ) : null}
                      </div>

                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                          item.isOverdue
                            ? "bg-destructive/10 text-destructive"
                            : "bg-muted/60 text-muted-foreground",
                        )}
                      >
                        {item.isOverdue
                          ? `${messages.common.overduePrefix} ${item.dueDate}`
                          : `${messages.common.duePrefix} ${item.dueDate}`}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  href,
  icon: Icon,
  iconTone,
}: {
  label: string;
  value: string;
  hint: string;
  href: string;
  icon: typeof DollarSign;
  iconTone: string;
}) {
  return (
    <Card size="sm" className="transition-shadow hover:shadow-sm">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardDescription>
            <Link href={href} className="underline-offset-4 hover:text-foreground hover:underline">
              {label}
            </Link>
          </CardDescription>
          <span
            aria-hidden="true"
            className={cn("inline-flex size-7 items-center justify-center rounded-md", iconTone)}
          >
            <Icon className="size-3.5" />
          </span>
        </div>
        <CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
