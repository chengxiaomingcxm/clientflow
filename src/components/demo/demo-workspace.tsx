"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { AiIntakeWorkbench, type AnalyzeHandlerResult } from "@/components/ai/ai-intake-workbench";
import { useLocale } from "@/components/i18n/locale-provider";
import { LocaleToggle } from "@/components/i18n/locale-toggle";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/tasks/task-badges";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { computeDashboardMetrics } from "@/lib/dashboard/metrics";
import {
  DEMO_CLIENTS,
  DEMO_PROJECTS,
  DEMO_TODAY,
  INITIAL_DEMO_TASKS,
  type DemoClient,
  type DemoProject,
  type DemoTask,
} from "@/lib/demo/data";
import { formatProjectValue } from "@/lib/projects/form-state";
import { calculateProjectProgress } from "@/lib/projects/progress";
import { cn } from "@/lib/utils";
import type { AiByokOverride, AiIntakeCommitInput } from "@/lib/validation/ai-intake";

type DemoTab = "dashboard" | "ai-intake" | "clients" | "projects" | "tasks";

const TABS: {
  id: DemoTab;
  labelKey: "dashboard" | "aiIntake" | "clients" | "projects" | "tasks";
  isAi?: boolean;
}[] = [
  { id: "dashboard", labelKey: "dashboard" },
  { id: "ai-intake", labelKey: "aiIntake", isAi: true },
  { id: "clients", labelKey: "clients" },
  { id: "projects", labelKey: "projects" },
  { id: "tasks", labelKey: "tasks" },
];

/**
 * 交互式 Demo 工作台（ClientFlow V1.5，支持网页端 EN / 中文即时切换）。
 * 访客可在浏览器内存中：
 *  1) 体验 AI Brief-to-Project Intake（默认沙盒 / 可选 BYOK 自带 Key）；
 *  2) 切换任务完成状态，实时观察项目进度条与仪表盘 KPI 更新；
 * 数据完全隔离，刷新页面或点击 Reset sample data 即恢复初始演示状态。
 */
export function DemoWorkspace() {
  const { locale, messages } = useLocale();
  const [activeTab, setActiveTab] = useState<DemoTab>("dashboard");
  const [clients, setClients] = useState<DemoClient[]>(() => [...DEMO_CLIENTS]);
  const [projects, setProjects] = useState<DemoProject[]>(() => [...DEMO_PROJECTS]);
  const [tasks, setTasks] = useState<DemoTask[]>(() => [...INITIAL_DEMO_TASKS]);
  const [intakeSuccessNotice, setIntakeSuccessNotice] = useState<string | null>(null);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        clients,
        projects,
        tasks,
        today: DEMO_TODAY,
      }),
    [clients, projects, tasks],
  );

  function toggleTaskDone(taskId: string) {
    setTasks((current) =>
      current.map((task) =>
        task.id === taskId ? { ...task, status: task.status === "done" ? "todo" : "done" } : task,
      ),
    );
  }

  function resetDemo() {
    setClients([...DEMO_CLIENTS]);
    setProjects([...DEMO_PROJECTS]);
    setTasks([...INITIAL_DEMO_TASKS]);
    setIntakeSuccessNotice(null);
  }

  async function handleDemoAnalyze(
    brief: string,
    byok: AiByokOverride | null,
  ): Promise<AnalyzeHandlerResult> {
    const response = await fetch("/api/ai/demo-intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brief,
        referenceDate: DEMO_TODAY,
        ...(byok ? { byok } : {}),
      }),
    });

    const data = (await response.json()) as AnalyzeHandlerResult;
    if (!response.ok || !data.ok) {
      return {
        ok: false,
        message: !data.ok && data.message ? data.message : "Could not analyze this brief.",
      };
    }

    return data;
  }

  async function handleDemoCommit(payload: AiIntakeCommitInput) {
    const nowIso = new Date().toISOString();
    const newClientId = `demo-client-ai-${Date.now()}`;
    const newProjectId = `demo-project-ai-${Date.now()}`;

    const newClient: DemoClient = {
      id: newClientId,
      name: payload.client.name,
      company: payload.client.company,
      email: payload.client.email ?? "contact@client.example",
      phone: payload.client.phone ?? "",
    };

    const newProject: DemoProject = {
      id: newProjectId,
      clientId: newClientId,
      clientName: payload.client.company ?? payload.client.name,
      name: payload.project.name,
      status: payload.project.status,
      value: payload.project.value,
      startDate: payload.project.startDate ?? DEMO_TODAY,
      dueDate: payload.project.dueDate ?? DEMO_TODAY,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const newTasks: DemoTask[] = payload.tasks.map((task, index) => ({
      id: `demo-task-ai-${Date.now()}-${index}`,
      projectId: newProjectId,
      projectName: payload.project.name,
      title: task.title,
      status: "todo",
      priority: task.priority,
      dueDate: task.dueDate ?? newProject.dueDate,
    }));

    setClients((current) => [newClient, ...current]);
    setProjects((current) => [newProject, ...current]);
    setTasks((current) => [...newTasks, ...current]);
    setIntakeSuccessNotice(
      locale === "zh"
        ? `已添加「${newProject.name}」（${formatProjectValue(newProject.value)}）及 ${newTasks.length} 条交付任务到演示工作台。`
        : `Added "${newProject.name}" (${formatProjectValue(newProject.value)}) with ${newTasks.length} tasks to your live demo workspace.`,
    );
    setActiveTab("dashboard");

    return { ok: true };
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b bg-muted/40">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-2.5 text-sm">
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{messages.demo.bannerTitle}</span> —{" "}
            {messages.demo.bannerBody}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={resetDemo}>
              {messages.demo.resetSampleData}
            </Button>
            <Link href="/register" className={cn(buttonVariants({ size: "sm" }))}>
              {messages.common.createAccount}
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
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm transition-colors",
                    activeTab === tab.id
                      ? "bg-muted font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.isAi ? <Sparkles className="size-3.5" aria-hidden="true" /> : null}
                  {messages.nav[tab.labelKey]}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <LocaleToggle />
            <Link href="/login" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
              {messages.common.signIn}
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        {activeTab === "dashboard" ? (
          <div className="space-y-8">
            <header className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2">
                <h1 className="text-3xl font-semibold tracking-tight">
                  {messages.demo.dashboardTitle}
                </h1>
                <p className="text-muted-foreground">{messages.demo.dashboardSubtitle}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("ai-intake")}
              >
                <Sparkles className="size-4" aria-hidden="true" />
                {messages.demo.tryAiBriefIntake}
              </Button>
            </header>

            {intakeSuccessNotice ? (
              <Alert role="status">
                <AlertTitle>{messages.demo.intakeAddedTitle}</AlertTitle>
                <AlertDescription>{intakeSuccessNotice}</AlertDescription>
              </Alert>
            ) : null}

            <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label={messages.demo.completedRevenue}
                value={formatProjectValue(metrics.completedRevenue)}
                hint={
                  locale === "zh"
                    ? `${messages.demo.pipelinePrefix}${formatProjectValue(metrics.pipelineValue)}`
                    : `${messages.demo.pipelinePrefix} ${formatProjectValue(metrics.pipelineValue)}`
                }
              />
              <MetricCard
                label={messages.demo.totalClients}
                value={String(metrics.totalClients)}
                hint={messages.demo.sampleAgencyRoster}
              />
              <MetricCard
                label={messages.demo.activeProjects}
                value={String(metrics.activeProjects)}
                hint={messages.demo.activeProjectsHint}
              />
              <MetricCard
                label={messages.demo.openTasks}
                value={String(metrics.openTasks)}
                hint={messages.demo.openTasksHint}
              />
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>{messages.demo.recentProjects}</h2>
                  </CardTitle>
                  <CardDescription>{messages.demo.recentProjectsDesc}</CardDescription>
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
                                ? messages.demo.noTasks
                                : `${project.progress.completed}/${project.progress.total} ${messages.demo.doneSuffix}`}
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
                    <h2>{messages.demo.upcomingDeadlines}</h2>
                  </CardTitle>
                  <CardDescription>{messages.demo.upcomingDeadlinesDesc}</CardDescription>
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
                                {item.kind === "project"
                                  ? messages.demo.kindProject
                                  : messages.demo.kindTask}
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
                            {item.isOverdue
                              ? `${messages.demo.overduePrefix} ${item.dueDate}`
                              : `${messages.demo.duePrefix} ${item.dueDate}`}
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

        {activeTab === "ai-intake" ? (
          <AiIntakeWorkbench
            mode="demo"
            onAnalyze={handleDemoAnalyze}
            onCommit={handleDemoCommit}
          />
        ) : null}

        {activeTab === "clients" ? (
          <div className="space-y-6">
            <header className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight">
                {messages.demo.clientsTitle}
              </h1>
              <p className="text-muted-foreground">{messages.demo.clientsSubtitle}</p>
            </header>
            <ul className="space-y-3">
              {clients.map((client) => (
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
              <h1 className="text-3xl font-semibold tracking-tight">
                {messages.demo.projectsTitle}
              </h1>
              <p className="text-muted-foreground">{messages.demo.projectsSubtitle}</p>
            </header>
            <ul className="space-y-3">
              {projects.map((project) => {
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
                          {`${progress.percentage}%`} {messages.demo.percentDoneSuffix}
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
              <h1 className="text-3xl font-semibold tracking-tight">{messages.demo.tasksTitle}</h1>
              <p className="text-muted-foreground">{messages.demo.tasksSubtitle}</p>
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
                          {task.projectName} · {messages.demo.duePrefix} {task.dueDate}
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => toggleTaskDone(task.id)}
                      >
                        {task.status === "done" ? messages.demo.reopen : messages.demo.markDone}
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
