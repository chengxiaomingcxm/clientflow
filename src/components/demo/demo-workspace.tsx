"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/tasks/task-badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { computeDashboardMetrics } from "@/lib/dashboard/metrics";
import {
  DEMO_CLIENTS,
  DEMO_PROJECTS,
  DEMO_TODAY,
  INITIAL_DEMO_TASKS,
  type DemoTask,
} from "@/lib/demo/data";
import { formatProjectValue } from "@/lib/projects/form-state";
import { calculateProjectProgress } from "@/lib/projects/progress";
import { cn } from "@/lib/utils";

type DemoTab = "dashboard" | "clients" | "projects" | "tasks";

const TABS: { id: DemoTab; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "clients", label: "Clients" },
  { id: "projects", label: "Projects" },
  { id: "tasks", label: "Tasks" },
];

/**
 * 交互式 Demo 工作台（Phase 6）。
 * 访客可在浏览器内存中切换任务完成状态，实时观察项目进度条与仪表盘 KPI 更新；
 * 数据完全隔离，刷新页面即恢复初始演示状态。
 */
export function DemoWorkspace() {
  const [activeTab, setActiveTab] = useState<DemoTab>("dashboard");
  const [tasks, setTasks] = useState<DemoTask[]>(() => [...INITIAL_DEMO_TASKS]);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        clients: DEMO_CLIENTS,
        projects: DEMO_PROJECTS,
        tasks,
        today: DEMO_TODAY,
      }),
    [tasks],
  );

  function toggleTaskDone(taskId: string) {
    setTasks((current) =>
      current.map((task) =>
        task.id === taskId ? { ...task, status: task.status === "done" ? "todo" : "done" } : task,
      ),
    );
  }

  function resetDemo() {
    setTasks([...INITIAL_DEMO_TASKS]);
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b bg-muted/40">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-2.5 text-sm">
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">Interactive demo mode</span> — explore
            sample data safely in your browser. Changes reset on reload.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={resetDemo}>
              Reset sample data
            </Button>
            <Link href="/register" className={cn(buttonVariants({ size: "sm" }))}>
              Create account
            </Link>
          </div>
        </div>
      </div>

      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex flex-wrap items-center gap-6">
            <Link href="/" className="font-semibold tracking-tight">
              ClientFlow
            </Link>

            <nav aria-label="Demo sections" className="flex flex-wrap items-center gap-2">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={activeTab === tab.id ? "page" : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-sm transition-colors",
                    activeTab === tab.id
                      ? "bg-muted font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          <Link href="/login" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Sign in
          </Link>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        {activeTab === "dashboard" ? (
          <div className="space-y-8">
            <header className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
              <p className="text-muted-foreground">
                Live revenue metrics, project progress and upcoming deadlines from sample data.
              </p>
            </header>

            <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label="Completed revenue"
                value={formatProjectValue(metrics.completedRevenue)}
                hint={`Pipeline: ${formatProjectValue(metrics.pipelineValue)}`}
              />
              <MetricCard
                label="Total clients"
                value={String(metrics.totalClients)}
                hint="Sample agency roster"
              />
              <MetricCard
                label="Active projects"
                value={String(metrics.activeProjects)}
                hint="Planning, in progress & on hold"
              />
              <MetricCard
                label="Open tasks"
                value={String(metrics.openTasks)}
                hint="Toggle tasks below to watch this update"
              />
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Recent projects</h2>
                  </CardTitle>
                  <CardDescription>
                    Progress updates automatically from task status.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y">
                    {metrics.recentProjects.map((project) => (
                      <li key={project.id} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{project.name}</span>
                              <ProjectStatusBadge status={project.status} />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {project.clientName} · {formatProjectValue(project.value)}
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
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Upcoming deadlines</h2>
                  </CardTitle>
                  <CardDescription>Open projects and tasks ordered by due date.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y">
                    {metrics.upcomingDeadlines.map((item) => (
                      <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{item.title}</span>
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
                </CardContent>
              </Card>
            </div>
          </div>
        ) : null}

        {activeTab === "clients" ? (
          <div className="space-y-6">
            <header className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight">Clients</h1>
              <p className="text-muted-foreground">Sample client directory.</p>
            </header>
            <ul className="space-y-3">
              {DEMO_CLIENTS.map((client) => (
                <li key={client.id}>
                  <Card size="sm">
                    <CardContent className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium">{client.name}</span>
                      <p className="text-sm text-muted-foreground">
                        {[client.company, client.email, client.phone].filter(Boolean).join(" · ")}
                      </p>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {activeTab === "projects" ? (
          <div className="space-y-6">
            <header className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
              <p className="text-muted-foreground">
                Sample projects with live progress calculated from demo tasks.
              </p>
            </header>
            <ul className="space-y-3">
              {DEMO_PROJECTS.map((project) => {
                const progress = calculateProjectProgress(
                  tasks.filter((task) => task.projectId === project.id),
                );
                return (
                  <li key={project.id}>
                    <Card size="sm">
                      <CardContent className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-medium">{project.name}</span>
                          <ProjectStatusBadge status={project.status} />
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {project.clientName} · {formatProjectValue(project.value)} ·{" "}
                          {`${progress.percentage}%`} done
                        </p>
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {activeTab === "tasks" ? (
          <div className="space-y-6">
            <header className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight">Tasks</h1>
              <p className="text-muted-foreground">
                Click &ldquo;Mark done&rdquo; or &ldquo;Reopen&rdquo; to see live progress and
                dashboard counts recalculate.
              </p>
            </header>
            <ul aria-label="Demo tasks" className="space-y-3">
              {tasks.map((task) => (
                <li key={task.id}>
                  <Card size="sm">
                    <CardContent className="flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "font-medium",
                              task.status === "done" && "text-muted-foreground line-through",
                            )}
                          >
                            {task.title}
                          </span>
                          <TaskStatusBadge status={task.status} />
                          <TaskPriorityBadge priority={task.priority} />
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {task.projectName} · Due {task.dueDate}
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => toggleTaskDone(task.id)}
                      >
                        {task.status === "done" ? "Reopen" : "Mark done"}
                      </Button>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}
