import Link from "next/link";

import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardMetrics } from "@/lib/dashboard/metrics";
import { formatProjectValue } from "@/lib/projects/form-state";
import { cn } from "@/lib/utils";

/**
 * 仪表盘主视图组件（Phase 5）。
 * 展示 Completed Revenue、Pipeline Value、Total Clients、Active Projects、Open Tasks、
 * Recent Projects 与 Upcoming Deadlines。
 */
export function DashboardOverview({ metrics }: { metrics: DashboardMetrics }) {
  return (
    <div className="space-y-8">
      <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Completed revenue"
          value={formatProjectValue(metrics.completedRevenue)}
          hint={`Pipeline: ${formatProjectValue(metrics.pipelineValue)}`}
          href="/projects?status=completed"
        />
        <KpiCard
          label="Total clients"
          value={String(metrics.totalClients)}
          hint="All active client records"
          href="/clients"
        />
        <KpiCard
          label="Active projects"
          value={String(metrics.activeProjects)}
          hint="Planning, in progress & on hold"
          href="/projects"
        />
        <KpiCard
          label="Open tasks"
          value={String(metrics.openTasks)}
          hint="To do & in progress"
          href="/tasks"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>
                <h2>Recent projects</h2>
              </CardTitle>
              <Link
                href="/projects"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                View all
              </Link>
            </div>
            <CardDescription>Most recently updated client projects and progress.</CardDescription>
          </CardHeader>

          <CardContent>
            {metrics.recentProjects.length === 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  No projects yet. Create a client and add your first project to see progress and
                  revenue here.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/clients/new"
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                  >
                    New client
                  </Link>
                  <Link href="/projects/new" className={cn(buttonVariants({ size: "sm" }))}>
                    New project
                  </Link>
                </div>
              </div>
            ) : (
              <ul aria-label="Recent projects" className="divide-y">
                {metrics.recentProjects.map((project) => (
                  <li key={project.id} className="py-3 first:pt-0 last:pb-0">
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
                        <span className="text-sm font-medium tabular-nums">
                          {`${project.progress.percentage}%`}
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {project.progress.total === 0
                            ? "No tasks"
                            : `${project.progress.completed}/${project.progress.total} done`}
                        </p>
                      </div>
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
                <h2>Upcoming deadlines</h2>
              </CardTitle>
              <Link href="/tasks" className="text-sm text-muted-foreground hover:text-foreground">
                View tasks
              </Link>
            </div>
            <CardDescription>Open projects and tasks ordered by due date.</CardDescription>
          </CardHeader>

          <CardContent>
            {metrics.upcomingDeadlines.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No upcoming deadlines. Add due dates to active projects or open tasks to track them
                here.
              </p>
            ) : (
              <ul aria-label="Upcoming deadlines" className="divide-y">
                {metrics.upcomingDeadlines.map((item) => (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={item.href}
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {item.title}
                          </Link>
                          <span className="rounded border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {item.kind === "project" ? "Project" : "Task"}
                          </span>
                        </div>
                        {item.subtitle ? (
                          <p className="text-xs text-muted-foreground">{item.subtitle}</p>
                        ) : null}
                      </div>

                      <span
                        className={cn(
                          "text-xs font-medium tabular-nums",
                          item.isOverdue ? "text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {item.isOverdue ? `Overdue · ${item.dueDate}` : `Due ${item.dueDate}`}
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
}: {
  label: string;
  value: string;
  hint: string;
  href: string;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>
          <Link href={href} className="underline-offset-4 hover:text-foreground hover:underline">
            {label}
          </Link>
        </CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
