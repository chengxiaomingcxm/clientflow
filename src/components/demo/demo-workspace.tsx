"use client";

import {
  CheckSquare,
  CreditCard,
  FolderKanban,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { AiIntakeWorkbench, type AnalyzeHandlerResult } from "@/components/ai/ai-intake-workbench";
import { useLocale } from "@/components/i18n/locale-provider";
import { LocaleToggle } from "@/components/i18n/locale-toggle";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/tasks/task-badges";
import { PermissionsMatrix } from "@/components/team/permissions-matrix";
import { RoleBadge } from "@/components/team/role-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TEAM_ROLES, TEAM_ROLE_LABELS, hasPermission } from "@/lib/auth/permissions";
import {
  SUBSCRIPTION_PLANS,
  checkResourceLimit,
  formatCents,
  getPlanDefinition,
} from "@/lib/billing/plans";
import { computeDashboardMetrics } from "@/lib/dashboard/metrics";
import {
  DEMO_CLIENTS,
  DEMO_PROJECTS,
  DEMO_TODAY,
  INITIAL_DEMO_INVOICES,
  INITIAL_DEMO_TASKS,
  INITIAL_DEMO_TEAM_MEMBERS,
  type DemoClient,
  type DemoInvoice,
  type DemoProject,
  type DemoTask,
  type DemoTeamMember,
} from "@/lib/demo/data";
import { formatProjectValue } from "@/lib/projects/form-state";
import { calculateProjectProgress } from "@/lib/projects/progress";
import { cn } from "@/lib/utils";
import type { AiByokOverride, AiIntakeCommitInput } from "@/lib/validation/ai-intake";
import { ASSIGNABLE_ROLES } from "@/lib/validation/team";
import type { SubscriptionPlan, TeamRole } from "@/types/database";

type DemoTab = "dashboard" | "ai-intake" | "clients" | "projects" | "tasks" | "team" | "billing";

const WORKSPACE_TABS: {
  id: DemoTab;
  labelKey: "dashboard" | "aiIntake" | "clients" | "projects" | "tasks";
  icon: typeof LayoutDashboard;
}[] = [
  { id: "dashboard", labelKey: "dashboard", icon: LayoutDashboard },
  { id: "ai-intake", labelKey: "aiIntake", icon: Sparkles },
  { id: "clients", labelKey: "clients", icon: Users },
  { id: "projects", labelKey: "projects", icon: FolderKanban },
  { id: "tasks", labelKey: "tasks", icon: CheckSquare },
];

const ORG_TABS: {
  id: DemoTab;
  labelKey: "team" | "billing";
  icon: typeof ShieldCheck;
}[] = [
  { id: "team", labelKey: "team", icon: ShieldCheck },
  { id: "billing", labelKey: "billing", icon: CreditCard },
];

const COMPACT_SELECT_CLASS =
  "h-8 rounded-md border border-input bg-background px-2 text-xs font-medium shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

/**
 * 交互式 Demo 工作台（支持 EN / 中文切换、AI Intake 沙盒、实时 RBAC 角色切换与 Stripe 订阅配额体验）。
 */
export function DemoWorkspace() {
  const { locale, messages } = useLocale();
  const [activeTab, setActiveTab] = useState<DemoTab>("dashboard");
  const [demoRole, setDemoRole] = useState<TeamRole>("owner");
  const [demoPlan, setDemoPlan] = useState<SubscriptionPlan>("pro");

  const [clients, setClients] = useState<DemoClient[]>(() => [...DEMO_CLIENTS]);
  const [projects, setProjects] = useState<DemoProject[]>(() => [...DEMO_PROJECTS]);
  const [tasks, setTasks] = useState<DemoTask[]>(() => [...INITIAL_DEMO_TASKS]);
  const [teamMembers, setTeamMembers] = useState<DemoTeamMember[]>(() => [
    ...INITIAL_DEMO_TEAM_MEMBERS,
  ]);
  const [invoices, setInvoices] = useState<DemoInvoice[]>(() => [...INITIAL_DEMO_INVOICES]);

  const [intakeSuccessNotice, setIntakeSuccessNotice] = useState<string | null>(null);
  const [billingNotice, setBillingNotice] = useState<string | null>(null);
  const [teamNotice, setTeamNotice] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<Exclude<TeamRole, "owner">>("member");

  const canWriteTasks = hasPermission(demoRole, "tasks:write");
  const canManageTeam = hasPermission(demoRole, "team:manage");
  const canManageBilling = hasPermission(demoRole, "billing:manage");

  const planDef = getPlanDefinition(demoPlan);
  const clientLimit = checkResourceLimit(demoPlan, "clients", clients.length);
  const projectLimit = checkResourceLimit(demoPlan, "projects", projects.length);
  const seatLimit = checkResourceLimit(demoPlan, "teamMembers", teamMembers.length);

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
    if (!canWriteTasks) return;
    setTasks((current) =>
      current.map((task) =>
        task.id === taskId ? { ...task, status: task.status === "done" ? "todo" : "done" } : task,
      ),
    );
  }

  function resetDemo() {
    setDemoRole("owner");
    setDemoPlan("pro");
    setClients([...DEMO_CLIENTS]);
    setProjects([...DEMO_PROJECTS]);
    setTasks([...INITIAL_DEMO_TASKS]);
    setTeamMembers([...INITIAL_DEMO_TEAM_MEMBERS]);
    setInvoices([...INITIAL_DEMO_INVOICES]);
    setIntakeSuccessNotice(null);
    setBillingNotice(null);
    setTeamNotice(null);
  }

  function handleDemoPlanSwitch(targetPlan: SubscriptionPlan) {
    if (!canManageBilling) return;
    setDemoPlan(targetPlan);
    const target = getPlanDefinition(targetPlan);

    if (targetPlan !== "free") {
      setInvoices((prev) => [
        {
          id: `in_demo_${prev.length + 1}`,
          date: DEMO_TODAY,
          planLabel: `${target.name} Plan (Monthly · Simulated Checkout)`,
          amountCents: target.monthlyPriceUsd * 100,
          status: "paid",
        },
        ...prev,
      ]);
    }

    setBillingNotice(
      locale === "zh"
        ? `已将演示工作空间切换至 ${target.name} 套餐（$${target.monthlyPriceUsd}/月），并生成模拟 Stripe 发票记录。`
        : `Switched demo workspace to ${target.name} ($${target.monthlyPriceUsd}/mo) and simulated a synced Stripe invoice.`,
    );
  }

  function handleDemoInvite(event: React.FormEvent) {
    event.preventDefault();
    if (!canManageTeam || !seatLimit.allowed) return;
    const trimmedEmail = inviteEmail.trim().toLowerCase();
    if (!trimmedEmail.includes("@")) {
      setTeamNotice(locale === "zh" ? "请输入有效的邮箱地址。" : "Enter a valid email address.");
      return;
    }
    if (teamMembers.some((m) => m.email === trimmedEmail)) {
      setTeamNotice(
        locale === "zh"
          ? "该邮箱已在当前演示团队中。"
          : "That email address is already part of this workspace.",
      );
      return;
    }

    const added: DemoTeamMember = {
      id: `demo-member-${teamMembers.length + 1}-${trimmedEmail}`,
      email: trimmedEmail,
      fullName: inviteName.trim() || trimmedEmail.split("@")[0],
      role: inviteRole,
      status: "invited",
    };
    setTeamMembers((prev) => [...prev, added]);
    setInviteEmail("");
    setInviteName("");
    setTeamNotice(
      locale === "zh"
        ? `已邀请 ${added.email}（角色：${TEAM_ROLE_LABELS[added.role]}）。`
        : `Invited ${added.email} as ${TEAM_ROLE_LABELS[added.role]}.`,
    );
  }

  function handleDemoRoleChange(memberId: string, nextRole: Exclude<TeamRole, "owner">) {
    if (!canManageTeam) return;
    setTeamMembers((prev) =>
      prev.map((m) => (m.id === memberId && m.role !== "owner" ? { ...m, role: nextRole } : m)),
    );
  }

  function handleDemoRemoveMember(memberId: string) {
    if (!canManageTeam) return;
    setTeamMembers((prev) => prev.filter((m) => !(m.id === memberId && m.role !== "owner")));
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
    if (!hasPermission(demoRole, "projects:write")) {
      return {
        ok: false,
        message:
          locale === "zh"
            ? "当前体验角色为 Viewer（只读），无法写入新项目。请先在顶部切换为 Owner / Admin / Member。"
            : "Current demo role (Viewer) is read-only. Switch to Owner, Admin or Member in the top bar to save.",
      };
    }

    if (!clientLimit.allowed) {
      return { ok: false, message: clientLimit.message };
    }

    if (!projectLimit.allowed) {
      return { ok: false, message: projectLimit.message };
    }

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
    <div className="flex min-h-screen flex-1 flex-col">
      {/* 顶部 Demo 控制台：实时切换 RBAC 角色与 Stripe 套餐 */}
      <div className="border-b bg-muted/40">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm sm:px-6">
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{messages.demo.bannerTitle}</span> —{" "}
            {messages.demo.bannerBody}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>{locale === "zh" ? "体验角色:" : "Viewing as:"}</span>
              <select
                aria-label="Demo role switcher"
                value={demoRole}
                onChange={(e) => setDemoRole(e.target.value as TeamRole)}
                className={COMPACT_SELECT_CLASS}
              >
                {TEAM_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {TEAM_ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>{locale === "zh" ? "当前套餐:" : "Plan:"}</span>
              <select
                aria-label="Demo plan switcher"
                value={demoPlan}
                onChange={(e) => setDemoPlan(e.target.value as SubscriptionPlan)}
                className={COMPACT_SELECT_CLASS}
              >
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} (${plan.monthlyPriceUsd}/mo)
                  </option>
                ))}
              </select>
            </label>

            <LocaleToggle />
            <Button type="button" variant="outline" size="sm" onClick={resetDemo}>
              {messages.demo.resetSampleData}
            </Button>
            <Link href="/register" className={cn(buttonVariants({ size: "sm" }))}>
              {messages.common.createAccount}
            </Link>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col md:flex-row">
        {/* 桌面端 SaaS 左侧边栏 */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r bg-muted/20 px-4 py-6 md:flex">
          <div className="space-y-8">
            <div className="flex items-center justify-between px-2.5">
              <Link href="/" className="text-base font-semibold tracking-tight">
                ClientFlow
              </Link>
            </div>

            <nav aria-label="Demo sections" className="space-y-6">
              <div className="space-y-1">
                <p className="px-2.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  {messages.nav.workspaceGroup}
                </p>
                {WORKSPACE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-current={activeTab === tab.id ? "page" : undefined}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                        activeTab === tab.id
                          ? "bg-muted font-medium text-foreground"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span>{messages.nav[tab.labelKey]}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <p className="px-2.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  {messages.nav.organizationGroup}
                </p>
                {ORG_TABS.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-current={activeTab === tab.id ? "page" : undefined}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                        activeTab === tab.id
                          ? "bg-muted font-medium text-foreground"
                          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span>{messages.nav[tab.labelKey]}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="flex items-center justify-between px-2.5 text-xs">
              <RoleBadge role={demoRole} />
              <span className="font-medium text-muted-foreground">{planDef.name}</span>
            </div>
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}
            >
              {messages.common.signIn}
            </Link>
          </div>
        </aside>

        {/* 移动端顶部导航条 */}
        <header className="border-b md:hidden">
          <div className="space-y-3 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <Link href="/" className="font-semibold tracking-tight">
                ClientFlow
              </Link>
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  {messages.common.signIn}
                </Link>
              </div>
            </div>

            <label className="block">
              <span className="sr-only">Section</span>
              <select
                aria-label="Demo section mobile"
                value={activeTab}
                onChange={(e) => setActiveTab(e.target.value as DemoTab)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm font-medium shadow-xs"
              >
                {[...WORKSPACE_TABS, ...ORG_TABS].map((tab) => (
                  <option key={tab.id} value={tab.id}>
                    {messages.nav[tab.labelKey]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 md:py-10">
          {demoRole === "viewer" ? (
            <Alert className="mb-6">
              <Lock className="size-4" aria-hidden="true" />
              <AlertTitle>
                {locale === "zh" ? "RBAC 只读模式生效中（Viewer）" : "RBAC Read-Only Mode (Viewer)"}
              </AlertTitle>
              <AlertDescription>
                {locale === "zh"
                  ? "当前角色为 Viewer：任务切换、团队管理和订阅升级按钮已自动锁定，可在顶部切换回 Owner 恢复全量操作。"
                  : "Viewing as Viewer: mutating actions across Tasks, Team & Roles and Billing & Plans are blocked. Switch back to Owner in the top bar for full access."}
              </AlertDescription>
            </Alert>
          ) : null}

          {activeTab === "dashboard" ? (
            <div className="space-y-8">
              <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-2">
                  <h1 className="text-3xl font-semibold tracking-tight">
                    {messages.demo.dashboardTitle}
                  </h1>
                  <p className="text-muted-foreground">{messages.demo.dashboardSubtitle}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab("ai-intake")}
                  >
                    <Sparkles className="size-4" aria-hidden="true" />
                    {messages.demo.tryAiBriefIntake}
                  </Button>
                </div>
              </header>

              {intakeSuccessNotice ? (
                <Alert role="status">
                  <AlertTitle>{messages.demo.intakeAddedTitle}</AlertTitle>
                  <AlertDescription>{intakeSuccessNotice}</AlertDescription>
                </Alert>
              ) : null}

              <section
                aria-label="Key metrics"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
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
              <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-2">
                  <h1 className="text-3xl font-semibold tracking-tight">
                    {messages.demo.clientsTitle}
                  </h1>
                  <p className="text-muted-foreground">{messages.demo.clientsSubtitle}</p>
                </div>
                {!clientLimit.allowed ? (
                  <Button type="button" size="sm" onClick={() => setActiveTab("billing")}>
                    {locale === "zh"
                      ? "已达 Free 套餐上限 · 去升级"
                      : "Free limit reached · Upgrade"}
                  </Button>
                ) : null}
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
                <h1 className="text-3xl font-semibold tracking-tight">
                  {messages.demo.tasksTitle}
                </h1>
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
                          disabled={!canWriteTasks}
                          title={!canWriteTasks ? "Viewer role is read-only" : undefined}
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

          {activeTab === "team" ? (
            <div className="space-y-8">
              <header className="space-y-2">
                <h1 className="text-3xl font-semibold tracking-tight">{messages.nav.team}</h1>
                <p className="text-muted-foreground">
                  {locale === "zh"
                    ? "在顶部切换 Owner / Admin / Member / Viewer，实时验证多角色 RBAC 权限拦截与席位配额。"
                    : "Switch roles in the top bar to test live RBAC enforcement and plan seat limits."}
                </p>
              </header>

              {teamNotice ? (
                <Alert role="status">
                  <AlertTitle>{locale === "zh" ? "团队更新" : "Team update"}</AlertTitle>
                  <AlertDescription>{teamNotice}</AlertDescription>
                </Alert>
              ) : null}

              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>{locale === "zh" ? "邀请团队成员" : "Invite a teammate"}</h2>
                  </CardTitle>
                  <CardDescription>
                    {planDef.limits.maxTeamMembers === null
                      ? `${planDef.name} · ${teamMembers.length} seats (Unlimited)`
                      : `${planDef.name} · ${teamMembers.length} of ${planDef.limits.maxTeamMembers} seats used`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {!canManageTeam ? (
                    <p className="text-sm text-muted-foreground">
                      {locale === "zh"
                        ? `当前体验角色为 ${TEAM_ROLE_LABELS[demoRole]}，仅 Owner 或 Admin 可邀请成员和修改角色。`
                        : `Viewing as ${TEAM_ROLE_LABELS[demoRole]}. Only Owner or Admin can invite members and change roles.`}
                    </p>
                  ) : !seatLimit.allowed ? (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-dashed p-4">
                      <p className="text-sm text-muted-foreground">{seatLimit.message}</p>
                      <Button type="button" size="sm" onClick={() => setActiveTab("billing")}>
                        {locale === "zh" ? "升级套餐" : "Upgrade plan"}
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleDemoInvite} className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="demo-invite-email">Email</Label>
                          <Input
                            id="demo-invite-email"
                            type="email"
                            placeholder="designer@agency.com"
                            value={inviteEmail}
                            onChange={(e) => setInviteEmail(e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="demo-invite-name">Name</Label>
                          <Input
                            id="demo-invite-name"
                            type="text"
                            placeholder="Sam Patel"
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="demo-invite-role">Role</Label>
                          <select
                            id="demo-invite-role"
                            value={inviteRole}
                            onChange={(e) =>
                              setInviteRole(e.target.value as Exclude<TeamRole, "owner">)
                            }
                            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs"
                          >
                            {ASSIGNABLE_ROLES.map((role) => (
                              <option key={role} value={role}>
                                {TEAM_ROLE_LABELS[role]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <Button type="submit" size="sm">
                        {locale === "zh" ? "发送演示邀请" : "Invite member"}
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>

              <ul aria-label="Demo team members" className="space-y-3">
                {teamMembers.map((member) => (
                  <li key={member.id}>
                    <Card size="sm">
                      <CardContent className="flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{member.fullName}</span>
                            <RoleBadge role={member.role} />
                            {member.status === "invited" ? (
                              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                Pending invite
                              </span>
                            ) : null}
                          </div>
                          <p className="text-sm text-muted-foreground">{member.email}</p>
                        </div>

                        {member.role === "owner" ? (
                          <span className="text-xs text-muted-foreground">Workspace owner</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Role for ${member.email}`}
                              value={member.role}
                              disabled={!canManageTeam}
                              onChange={(e) =>
                                handleDemoRoleChange(
                                  member.id,
                                  e.target.value as Exclude<TeamRole, "owner">,
                                )
                              }
                              className={COMPACT_SELECT_CLASS}
                            >
                              {ASSIGNABLE_ROLES.map((role) => (
                                <option key={role} value={role}>
                                  {TEAM_ROLE_LABELS[role]}
                                </option>
                              ))}
                            </select>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={!canManageTeam}
                              className="text-destructive"
                              onClick={() => handleDemoRemoveMember(member.id)}
                            >
                              Remove
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>

              <PermissionsMatrix highlightRole={demoRole} />
            </div>
          ) : null}

          {activeTab === "billing" ? (
            <div className="space-y-8">
              <header className="space-y-2">
                <h1 className="text-3xl font-semibold tracking-tight">{messages.nav.billing}</h1>
                <p className="text-muted-foreground">
                  {locale === "zh"
                    ? "体验套餐配额控制、Stripe Checkout 订阅升级模拟与发票同步记录（正式登录态已内置真实 Stripe Checkout / Customer Portal / Webhook 验签路由）。"
                    : "Explore plan entitlements, simulated Stripe subscription upgrades and synced invoices. Authenticated workspaces connect directly to Stripe Checkout, Customer Portal and signed Webhooks."}
                </p>
              </header>

              {billingNotice ? (
                <Alert role="status">
                  <AlertTitle>
                    {locale === "zh" ? "订阅状态已更新" : "Subscription updated"}
                  </AlertTitle>
                  <AlertDescription>{billingNotice}</AlertDescription>
                </Alert>
              ) : null}

              {!canManageBilling ? (
                <Alert>
                  <Lock className="size-4" aria-hidden="true" />
                  <AlertTitle>
                    {locale === "zh"
                      ? "仅 Owner 可修改订阅与计费"
                      : "Owner role required for billing"}
                  </AlertTitle>
                  <AlertDescription>
                    {locale === "zh"
                      ? `当前体验角色为 ${TEAM_ROLE_LABELS[demoRole]}，升级套餐按钮已按 RBAC 规则禁用。`
                      : `Viewing as ${TEAM_ROLE_LABELS[demoRole]}. Only the Workspace Owner can change plans or access Stripe billing.`}
                  </AlertDescription>
                </Alert>
              ) : null}

              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>
                        <h2>Current plan: {planDef.name}</h2>
                      </CardTitle>
                      <CardDescription>
                        Status: Active · Next billing cycle 2026-12-01
                      </CardDescription>
                    </div>
                    <span className="text-xl font-semibold tabular-nums">
                      ${planDef.monthlyPriceUsd}/mo
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-3">
                  <DemoUsageMeter
                    label="Clients"
                    used={clients.length}
                    limit={planDef.limits.maxClients}
                  />
                  <DemoUsageMeter
                    label="Projects"
                    used={projects.length}
                    limit={planDef.limits.maxProjects}
                  />
                  <DemoUsageMeter
                    label="Team seats"
                    used={teamMembers.length}
                    limit={planDef.limits.maxTeamMembers}
                  />
                </CardContent>
              </Card>

              <div className="grid gap-4 md:grid-cols-3">
                {SUBSCRIPTION_PLANS.map((plan) => {
                  const isCurrent = plan.id === demoPlan;
                  return (
                    <Card
                      key={plan.id}
                      className={cn(plan.highlighted && "ring-2 ring-primary/60")}
                    >
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle>
                            <h3>{plan.name}</h3>
                          </CardTitle>
                          {isCurrent ? (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                              Current plan
                            </span>
                          ) : null}
                        </div>
                        <div className="pt-1">
                          <span className="text-3xl font-semibold tabular-nums">
                            ${plan.monthlyPriceUsd}
                          </span>
                          <span className="text-sm text-muted-foreground"> / month</span>
                        </div>
                        <CardDescription>{plan.tagline}</CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-1 flex-col justify-between gap-6">
                        <ul className="space-y-2 text-sm text-muted-foreground">
                          {plan.features.map((feature) => (
                            <li key={feature} className="flex gap-2">
                              <span aria-hidden="true">•</span>
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                        <Button
                          type="button"
                          variant={plan.highlighted && !isCurrent ? "default" : "outline"}
                          disabled={isCurrent || !canManageBilling}
                          onClick={() => handleDemoPlanSwitch(plan.id)}
                        >
                          {isCurrent ? `Active on ${plan.name}` : `Switch to ${plan.name}`}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Invoice history</h2>
                  </CardTitle>
                  <CardDescription>
                    Sample Stripe invoices (production syncs via signed{" "}
                    <code>/api/stripe/webhook</code> with idempotency ledger).
                  </CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="py-2 pr-4 font-medium">Date</th>
                        <th className="py-2 pr-4 font-medium">Description</th>
                        <th className="py-2 pr-4 font-medium">Amount</th>
                        <th className="py-2 text-right font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {invoices.map((invoice) => (
                        <tr key={invoice.id}>
                          <td className="py-2.5 pr-4 tabular-nums">{invoice.date}</td>
                          <td className="py-2.5 pr-4">{invoice.planLabel}</td>
                          <td className="py-2.5 pr-4 font-medium tabular-nums">
                            {formatCents(invoice.amountCents)}
                          </td>
                          <td className="py-2.5 text-right text-emerald-700 capitalize dark:text-emerald-400">
                            {invoice.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          ) : null}
        </main>
      </div>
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

function DemoUsageMeter({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number | null;
}) {
  const exceeded = limit !== null && used >= limit;
  const pct = limit === null ? 0 : Math.min(100, Math.round((used / limit) * 100));

  return (
    <div className="space-y-1.5 rounded-lg border p-3">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span
          className={cn(
            "text-xs tabular-nums",
            exceeded ? "font-medium text-destructive" : "text-muted-foreground",
          )}
        >
          {limit === null ? `${used} / Unlimited` : `${used} / ${limit}`}
        </span>
      </div>
      {limit !== null ? (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={exceeded ? "h-full bg-destructive" : "h-full bg-primary"}
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No plan cap</p>
      )}
    </div>
  );
}
