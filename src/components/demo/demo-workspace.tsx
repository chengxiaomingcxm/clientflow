"use client";

import {
  ArrowRight,
  CheckSquare,
  ChevronRight,
  Columns3,
  CreditCard,
  DollarSign,
  ExternalLink,
  Eye,
  FolderKanban,
  LayoutDashboard,
  List,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { AiIntakeWorkbench, type AnalyzeHandlerResult } from "@/components/ai/ai-intake-workbench";
import { RevenueAnalyticsCharts } from "@/components/dashboard/revenue-analytics-charts";
import { DemoCommandPalette } from "@/components/demo/demo-command-palette";
import { DemoGuidedTour, type GuidedTourProgress } from "@/components/demo/demo-guided-tour";
import { DemoProjectDrawer } from "@/components/demo/demo-project-drawer";
import { useLocale } from "@/components/i18n/locale-provider";
import { LocaleToggle } from "@/components/i18n/locale-toggle";
import { ProjectStatusBadge } from "@/components/projects/project-status-badge";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/tasks/task-badges";
import { PermissionsMatrix } from "@/components/team/permissions-matrix";
import { RoleBadge } from "@/components/team/role-badge";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SAMPLE_BRIEFS } from "@/lib/ai/samples";
import { TEAM_ROLES, TEAM_ROLE_LABELS, hasPermission } from "@/lib/auth/permissions";
import {
  SUBSCRIPTION_PLANS,
  checkResourceLimit,
  formatCents,
  getPlanDefinition,
} from "@/lib/billing/plans";
import { PERSONAL_WEBSITE_URL, UPWORK_PROFILE_URL } from "@/lib/contact";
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
import type {
  ProjectStatus,
  SubscriptionPlan,
  TaskPriority,
  TaskStatus,
  TeamRole,
} from "@/types/database";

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

  // 商业交互增强状态：搜索、筛选、任务看板、项目详情抽屉、命令面板与 30 秒体验进度
  const [clientSearch, setClientSearch] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState<"all" | ProjectStatus>("all");
  const [taskSearch, setTaskSearch] = useState("");
  const [taskPriorityFilter, setTaskPriorityFilter] = useState<"all" | TaskPriority>("all");
  const [taskViewMode, setTaskViewMode] = useState<"list" | "kanban">("list");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [selectedSampleBrief, setSelectedSampleBrief] = useState<string>(SAMPLE_BRIEFS[0].content);
  const [autoAnalyzeNonce, setAutoAnalyzeNonce] = useState(0);
  const [openSamplePreviewNonce, setOpenSamplePreviewNonce] = useState(0);
  const [hasSeenIntakeResult, setHasSeenIntakeResult] = useState(false);
  const [tourProgress, setTourProgress] = useState<GuidedTourProgress>({
    triedAiIntake: false,
    triedRbacGuard: false,
    triedPlanLimit: false,
  });

  const isZh = locale === "zh";
  const canWriteProjects = hasPermission(demoRole, "projects:write");
  const canWriteTasks = hasPermission(demoRole, "tasks:write");
  const canManageTeam = hasPermission(demoRole, "team:manage");
  const canManageBilling = hasPermission(demoRole, "billing:manage");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.company ?? "").toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q),
    );
  }, [clients, clientSearch]);

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return projects.filter((p) => {
      if (projectStatusFilter !== "all" && p.status !== projectStatusFilter) {
        return false;
      }
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.clientName.toLowerCase().includes(q);
    });
  }, [projects, projectSearch, projectStatusFilter]);

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return tasks.filter((t) => {
      if (taskPriorityFilter !== "all" && t.priority !== taskPriorityFilter) {
        return false;
      }
      if (!q) return true;
      return t.title.toLowerCase().includes(q) || t.projectName.toLowerCase().includes(q);
    });
  }, [tasks, taskSearch, taskPriorityFilter]);

  function handleRoleChange(nextRole: TeamRole) {
    setDemoRole(nextRole);
    if (nextRole === "viewer") {
      setTourProgress((prev) => ({ ...prev, triedRbacGuard: true }));
    }
  }

  function handlePlanDropdownChange(nextPlan: SubscriptionPlan) {
    setDemoPlan(nextPlan);
    if (nextPlan === "free" || nextPlan === "agency") {
      setTourProgress((prev) => ({ ...prev, triedPlanLimit: true }));
    }
  }

  function handleProjectStatusChange(projectId: string, nextStatus: ProjectStatus) {
    if (!canWriteProjects) return;
    setProjects((current) =>
      current.map((project) =>
        project.id === projectId
          ? { ...project, status: nextStatus, updatedAt: new Date().toISOString() }
          : project,
      ),
    );
  }

  function setTaskStatus(taskId: string, nextStatus: TaskStatus) {
    if (!canWriteTasks) return;
    setTasks((current) =>
      current.map((task) => (task.id === taskId ? { ...task, status: nextStatus } : task)),
    );
  }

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
    setClientSearch("");
    setProjectSearch("");
    setProjectStatusFilter("all");
    setTaskSearch("");
    setTaskPriorityFilter("all");
    setSelectedProjectId(null);
    setTourProgress({
      triedAiIntake: false,
      triedRbacGuard: false,
      triedPlanLimit: false,
    });
  }

  function handleDemoPlanSwitch(targetPlan: SubscriptionPlan) {
    if (!canManageBilling) return;
    setDemoPlan(targetPlan);
    setTourProgress((prev) => ({ ...prev, triedPlanLimit: true }));
    const target = getPlanDefinition(targetPlan);
    const localizedPlan = messages.plans[targetPlan];

    if (targetPlan !== "free") {
      setInvoices((prev) => [
        {
          id: `in_demo_${prev.length + 1}`,
          date: DEMO_TODAY,
          planLabel: `${localizedPlan.name}${messages.demo.simulatedPlanSuffix}`,
          amountCents: target.monthlyPriceUsd * 100,
          status: "paid",
        },
        ...prev,
      ]);
    }

    setBillingNotice(
      locale === "zh"
        ? `已将演示工作空间切换至 ${localizedPlan.name}（$${target.monthlyPriceUsd}/月），并生成模拟 Stripe 发票记录。`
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
        ? `已邀请 ${added.email}（角色：${messages.teamRole[added.role]}）。`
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
        message: !data.ok && data.message ? data.message : messages.demo.analyzeErrorFallback,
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
    setHasSeenIntakeResult(true);
    setTourProgress((prev) => ({ ...prev, triedAiIntake: true }));
    setIntakeSuccessNotice(
      locale === "zh"
        ? `已添加「${newProject.name}」（${formatProjectValue(newProject.value)}）及 ${newTasks.length} 条交付任务到演示工作台。`
        : `Added "${newProject.name}" (${formatProjectValue(newProject.value)}) with ${newTasks.length} tasks to your live demo workspace.`,
    );
    setActiveTab("dashboard");

    return { ok: true };
  }

  function handleLaunchSampleIntake(sampleContent: string) {
    setSelectedSampleBrief(sampleContent);
    setAutoAnalyzeNonce((prev) => prev + 1);
    setActiveTab("ai-intake");
  }

  function handleLaunchSampleProposalPreview() {
    setOpenSamplePreviewNonce((prev) => prev + 1);
    setActiveTab("ai-intake");
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      {/* 顶部 Demo 控制台：实时切换 RBAC 角色、Stripe 套餐、快捷搜索与主题 */}
      <div className="border-b bg-muted/40">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm sm:px-6">
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{messages.demo.bannerTitle}</span> —{" "}
            {messages.demo.bannerBody}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCommandOpen(true)}
              aria-label={isZh ? "打开快捷命令面板" : "Open command palette"}
              className="gap-1.5 text-xs text-muted-foreground"
            >
              <Search className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isZh ? "搜索" : "Search"}</span>
              <kbd className="rounded border bg-muted px-1 py-0.5 font-mono text-[10px]">⌘K</kbd>
            </Button>

            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>{locale === "zh" ? "体验角色:" : "Viewing as:"}</span>
              <select
                aria-label={messages.demo.roleSwitcherAria}
                value={demoRole}
                onChange={(e) => handleRoleChange(e.target.value as TeamRole)}
                className={COMPACT_SELECT_CLASS}
              >
                {TEAM_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {messages.teamRole[role]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>{locale === "zh" ? "当前套餐:" : "Plan:"}</span>
              <select
                aria-label={messages.demo.planSwitcherAria}
                value={demoPlan}
                onChange={(e) => handlePlanDropdownChange(e.target.value as SubscriptionPlan)}
                className={COMPACT_SELECT_CLASS}
              >
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {messages.plans[plan.id].name} (${plan.monthlyPriceUsd}
                    {messages.common.perMonthShort})
                  </option>
                ))}
              </select>
            </label>

            <ThemeToggle />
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
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r bg-sidebar px-4 py-6 md:flex">
          <div className="space-y-8">
            <div className="flex items-center justify-between px-2.5">
              <Link
                href="/"
                className="flex items-center gap-2 text-base font-semibold tracking-tight"
              >
                <span
                  aria-hidden="true"
                  className="flex size-6 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground shadow-xs"
                >
                  CF
                </span>
                <span>ClientFlow</span>
              </Link>
            </div>

            <nav aria-label={messages.demo.sectionsAria} className="space-y-6">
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
                          ? "bg-primary/10 font-medium text-primary"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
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
                          ? "bg-primary/10 font-medium text-primary"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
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
              <span className="font-medium text-muted-foreground">
                {messages.plans[demoPlan].name}
              </span>
            </div>
            <a
              href={PERSONAL_WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "w-full")}
            >
              {isZh ? "用我的流程定制" : "Customize for My Workflow"}
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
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
              <span className="sr-only">{messages.demo.sectionSrLabel}</span>
              <select
                aria-label={messages.demo.mobileSectionAria}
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
                  <AlertDescription className="space-y-3">
                    <p>{intakeSuccessNotice}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={PERSONAL_WEBSITE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ size: "sm" })}
                      >
                        {isZh ? "用我的流程定制" : "Customize for My Workflow"}
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                      </a>
                      <a
                        href={UPWORK_PROFILE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                      >
                        {isZh ? "在 Upwork 咨询" : "Inquire on Upwork"}
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : null}

              {/* 首屏核心体验主路径：选样例 → 复核待确认项 → 导出报价单 */}
              <section
                aria-label={isZh ? "核心流程快速体验" : "Primary brief-to-proposal workflow"}
                className="rounded-xl border border-primary/25 bg-gradient-to-br from-primary/[0.07] via-card to-card p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-primary">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      <span>
                        {isZh
                          ? "核心主路径：选样例 → AI 复核待确认项 → 导出可发送报价单"
                          : "Primary Flow: Pick a Sample → Review Open Items → Export Client Proposal"}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold tracking-tight">
                      {isZh
                        ? "把凌乱的客户需求，30 秒变成可发送报价单与交付任务"
                        : "Turn a raw client brief into a client-ready proposal & task plan in 30 seconds"}
                    </h2>
                    <p className="max-w-2xl text-xs leading-5 text-muted-foreground">
                      {isZh
                        ? "任选下方一份真实场景样例，自动提取客户信息、预算、排期与待确认项，并支持自定义付款比例与有效期后直接导出。"
                        : "Choose a realistic brief below to extract client details, budget, schedule, and open items—then customize payment terms and export."}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleLaunchSampleProposalPreview}
                  >
                    <Eye className="size-4" aria-hidden="true" />
                    {isZh ? "直接看报价单样例" : "Preview Sample Proposal"}
                  </Button>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {SAMPLE_BRIEFS.map((sample, index) => (
                    <Button
                      key={sample.id}
                      type="button"
                      size="sm"
                      variant={index === 0 ? "default" : "outline"}
                      onClick={() => handleLaunchSampleIntake(sample.content)}
                    >
                      <span>{sample.label}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Button>
                  ))}
                </div>

                {hasSeenIntakeResult ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs">
                    <span className="text-muted-foreground">
                      {isZh
                        ? "已看到实际产出？可以把这套立项与报价流按你的业务模板定制上线。"
                        : "Like the output? Get this intake & proposal workflow tailored to your business."}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={PERSONAL_WEBSITE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ size: "sm" })}
                      >
                        {isZh ? "用我的流程定制" : "Customize for My Workflow"}
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                      </a>
                      <a
                        href={UPWORK_PROFILE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                      >
                        Upwork
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ) : null}
              </section>

              {/* 30 秒交互体验引导条 */}
              <DemoGuidedTour
                progress={tourProgress}
                onStartAiIntake={() => setActiveTab("ai-intake")}
                onStartRbacTour={() => {
                  handleRoleChange("viewer");
                  setActiveTab("tasks");
                }}
                onStartBillingTour={() => {
                  handlePlanDropdownChange("free");
                  setActiveTab("billing");
                }}
              />

              <section
                aria-label={messages.demo.keyMetricsAria}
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
                  icon={DollarSign}
                  iconTone="bg-emerald-500/12 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300"
                />
                <MetricCard
                  label={messages.demo.totalClients}
                  value={String(metrics.totalClients)}
                  hint={messages.demo.sampleAgencyRoster}
                  icon={Users}
                  iconTone="bg-sky-500/12 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300"
                />
                <MetricCard
                  label={messages.demo.activeProjects}
                  value={String(metrics.activeProjects)}
                  hint={messages.demo.activeProjectsHint}
                  icon={FolderKanban}
                  iconTone="bg-primary/12 text-primary"
                />
                <MetricCard
                  label={messages.demo.openTasks}
                  value={String(metrics.openTasks)}
                  hint={messages.demo.openTasksHint}
                  icon={CheckSquare}
                  iconTone="bg-amber-500/12 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300"
                />
              </section>

              {/* 营收趋势图 & 项目状态分布（Demo 模式：动态滚动近 6 个月 + 显式标注演示基线） */}
              <RevenueAnalyticsCharts
                mode="demo"
                completedRevenue={metrics.completedRevenue}
                pipelineValue={metrics.pipelineValue}
                projects={projects}
                referenceDate={DEMO_TODAY}
              />

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      <h2>{messages.demo.recentProjects}</h2>
                    </CardTitle>
                    <CardDescription>
                      {isZh
                        ? "点击任意项目可打开右侧详情抽屉并实时勾选任务。"
                        : "Progress updates live from tasks. Click any project to inspect details."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="divide-y">
                      {metrics.recentProjects.map((project) => (
                        <li key={project.id} className="py-3 first:pt-0 last:pb-0">
                          <button
                            type="button"
                            aria-label={project.name}
                            onClick={() => setSelectedProjectId(project.id)}
                            className="group -mx-1.5 w-full space-y-2 rounded-lg p-1.5 text-left transition-colors hover:bg-muted/50"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-medium group-hover:text-primary">
                                    {project.name}
                                  </span>
                                  <ProjectStatusBadge status={project.status} />
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  {project.clientName} · {formatProjectValue(project.value)}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 text-right">
                                <div>
                                  <span className="text-sm font-semibold tabular-nums">
                                    {`${project.progress.percentage}%`}
                                  </span>
                                  <p className="text-xs text-muted-foreground">
                                    {project.progress.total === 0
                                      ? messages.demo.noTasks
                                      : `${project.progress.completed}/${project.progress.total} ${messages.demo.doneSuffix}`}
                                  </p>
                                </div>
                                <ChevronRight
                                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                                  aria-hidden="true"
                                />
                              </div>
                            </div>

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
                          </button>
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
                                <span className="rounded border bg-muted/40 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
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
                                "rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                                item.isOverdue
                                  ? "bg-destructive/10 text-destructive"
                                  : "bg-muted/60 text-muted-foreground",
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
              initialBrief={selectedSampleBrief}
              autoAnalyzeNonce={autoAnalyzeNonce}
              openSamplePreviewNonce={openSamplePreviewNonce}
              onProposalExported={() => {
                setHasSeenIntakeResult(true);
                setTourProgress((prev) => ({ ...prev, triedAiIntake: true }));
              }}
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

              {/* 客户搜索栏 */}
              <div className="relative max-w-md">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={clientSearch}
                  onChange={(event) => setClientSearch(event.target.value)}
                  placeholder={
                    isZh
                      ? "按姓名、公司或邮箱搜索客户..."
                      : "Search clients by name, company, or email..."
                  }
                  aria-label={isZh ? "搜索客户" : "Search clients"}
                  className="pl-9"
                />
              </div>

              {filteredClients.length === 0 ? (
                <Card size="sm">
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    {isZh ? "没有匹配的客户记录。" : "No clients match your search."}
                  </CardContent>
                </Card>
              ) : (
                <ul className="space-y-3">
                  {filteredClients.map((client) => {
                    const linkedProjects = projects.filter((p) => p.clientId === client.id);
                    const totalContract = linkedProjects
                      .filter((p) => p.status !== "cancelled")
                      .reduce((sum, p) => sum + p.value, 0);

                    return (
                      <li key={client.id}>
                        <Card size="sm" className="transition-shadow hover:shadow-xs">
                          <CardContent className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium">{client.name}</span>
                                {client.company ? (
                                  <span className="rounded-full border bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                    {client.company}
                                  </span>
                                ) : null}
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {[client.email, client.phone].filter(Boolean).join(" · ")}
                              </p>
                            </div>

                            <div className="text-right text-xs tabular-nums">
                              <p className="font-semibold text-foreground">
                                {formatProjectValue(totalContract)}
                              </p>
                              <p className="text-muted-foreground">
                                {isZh
                                  ? `${linkedProjects.length} 个关联项目`
                                  : `${linkedProjects.length} linked project${linkedProjects.length === 1 ? "" : "s"}`}
                              </p>
                            </div>
                          </CardContent>
                        </Card>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}

          {activeTab === "projects" ? (
            <div className="space-y-6">
              <header className="space-y-2">
                <h1 className="text-3xl font-semibold tracking-tight">
                  {messages.demo.projectsTitle}
                </h1>
                <p className="text-muted-foreground">
                  {isZh
                    ? "支持关键词搜索与状态筛选；点击任意项目打开详情抽屉并联动任务进度。"
                    : "Filter by status or keyword. Click any project card to open its detail drawer."}
                </p>
              </header>

              {/* 项目搜索与状态过滤栏 */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full max-w-sm">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    value={projectSearch}
                    onChange={(event) => setProjectSearch(event.target.value)}
                    placeholder={isZh ? "搜索项目名称或客户..." : "Search projects or clients..."}
                    aria-label={isZh ? "搜索项目" : "Search projects"}
                    className="pl-9"
                  />
                </div>

                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label={isZh ? "按状态筛选项目" : "Filter projects by status"}
                >
                  {(["all", "planning", "in_progress", "completed", "cancelled"] as const).map(
                    (status) => (
                      <Button
                        key={status}
                        type="button"
                        size="sm"
                        variant={projectStatusFilter === status ? "default" : "outline"}
                        onClick={() => setProjectStatusFilter(status)}
                      >
                        {status === "all"
                          ? isZh
                            ? "全部"
                            : "All"
                          : messages.projectStatus[status]}
                      </Button>
                    ),
                  )}
                </div>
              </div>

              {filteredProjects.length === 0 ? (
                <Card size="sm">
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    {isZh ? "当前筛选条件下暂无项目。" : "No projects match the current filter."}
                  </CardContent>
                </Card>
              ) : (
                <ul className="space-y-3">
                  {filteredProjects.map((project) => {
                    const progress = calculateProjectProgress(
                      tasks.filter((task) => task.projectId === project.id),
                    );
                    return (
                      <li key={project.id}>
                        <Card size="sm" className="transition-shadow hover:shadow-sm">
                          <CardContent>
                            <button
                              type="button"
                              aria-label={project.name}
                              onClick={() => setSelectedProjectId(project.id)}
                              className="group w-full space-y-2.5 text-left"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className="font-medium group-hover:text-primary">
                                    {project.name}
                                  </span>
                                  <ProjectStatusBadge status={project.status} />
                                </div>
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                  <span className="tabular-nums">
                                    {project.clientName} · {formatProjectValue(project.value)} ·{" "}
                                    {`${progress.percentage}%`} {messages.demo.percentDoneSuffix}
                                  </span>
                                  <ChevronRight
                                    className="size-4 transition-transform group-hover:translate-x-0.5"
                                    aria-hidden="true"
                                  />
                                </div>
                              </div>

                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all duration-300",
                                    progress.percentage === 100
                                      ? "bg-emerald-500"
                                      : project.status === "cancelled"
                                        ? "bg-muted-foreground/30"
                                        : "bg-primary",
                                  )}
                                  style={{ width: `${progress.percentage}%` }}
                                />
                              </div>
                            </button>
                          </CardContent>
                        </Card>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}

          {activeTab === "tasks" ? (
            <div className="space-y-6">
              <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-2">
                  <h1 className="text-3xl font-semibold tracking-tight">
                    {messages.demo.tasksTitle}
                  </h1>
                  <p className="text-muted-foreground">{messages.demo.tasksSubtitle}</p>
                </div>

                {/* 列表 / 看板 一键切换 */}
                <div
                  role="group"
                  aria-label={isZh ? "任务视图切换" : "Task view mode"}
                  className="inline-flex rounded-lg border bg-muted/40 p-1"
                >
                  <Button
                    type="button"
                    size="sm"
                    variant={taskViewMode === "list" ? "default" : "ghost"}
                    onClick={() => setTaskViewMode("list")}
                  >
                    <List className="size-3.5" aria-hidden="true" />
                    {isZh ? "列表视图" : "List view"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={taskViewMode === "kanban" ? "default" : "ghost"}
                    onClick={() => setTaskViewMode("kanban")}
                  >
                    <Columns3 className="size-3.5" aria-hidden="true" />
                    {isZh ? "看板视图" : "Kanban board"}
                  </Button>
                </div>
              </header>

              {/* 任务搜索与优先级过滤 */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full max-w-sm">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    value={taskSearch}
                    onChange={(event) => setTaskSearch(event.target.value)}
                    placeholder={
                      isZh ? "搜索任务标题或所属项目..." : "Search tasks or project names..."
                    }
                    aria-label={isZh ? "搜索任务" : "Search tasks"}
                    className="pl-9"
                  />
                </div>

                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label={isZh ? "按优先级筛选任务" : "Filter tasks by priority"}
                >
                  {(["all", "high", "medium", "low"] as const).map((priority) => (
                    <Button
                      key={priority}
                      type="button"
                      size="sm"
                      variant={taskPriorityFilter === priority ? "default" : "outline"}
                      onClick={() => setTaskPriorityFilter(priority)}
                    >
                      {priority === "all"
                        ? isZh
                          ? "全部优先级"
                          : "All priorities"
                        : messages.taskPriority[priority]}
                    </Button>
                  ))}
                </div>
              </div>

              {taskViewMode === "list" ? (
                filteredTasks.length === 0 ? (
                  <Card size="sm">
                    <CardContent className="py-8 text-center text-sm text-muted-foreground">
                      {isZh ? "当前筛选条件下暂无任务。" : "No tasks match the current filter."}
                    </CardContent>
                  </Card>
                ) : (
                  <ul aria-label={messages.demo.demoTasksAria} className="space-y-3">
                    {filteredTasks.map((task) => (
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
                              title={!canWriteTasks ? messages.demo.viewerReadOnlyTitle : undefined}
                              onClick={() => toggleTaskDone(task.id)}
                            >
                              {task.status === "done"
                                ? messages.demo.reopen
                                : messages.demo.markDone}
                            </Button>
                          </CardContent>
                        </Card>
                      </li>
                    ))}
                  </ul>
                )
              ) : (
                /* 看板视图（To do / In progress / Done 三列流转） */
                <div
                  aria-label={isZh ? "任务看板视图" : "Task Kanban board"}
                  className="grid gap-4 lg:grid-cols-3"
                >
                  {(
                    [
                      { status: "todo" as const, accent: "border-t-slate-400" },
                      { status: "in_progress" as const, accent: "border-t-primary" },
                      { status: "done" as const, accent: "border-t-emerald-500" },
                    ] as const
                  ).map((col) => {
                    const colTasks = filteredTasks.filter((t) => t.status === col.status);
                    return (
                      <div
                        key={col.status}
                        className={cn(
                          "flex flex-col gap-3 rounded-xl border border-t-4 bg-muted/25 p-3.5",
                          col.accent,
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold">
                            {messages.taskStatus[col.status]}
                          </span>
                          <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                            {colTasks.length}
                          </span>
                        </div>

                        {colTasks.length === 0 ? (
                          <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
                            {isZh ? "暂无任务" : "No tasks"}
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {colTasks.map((task) => (
                              <Card key={task.id} size="sm" className="bg-card">
                                <CardContent className="space-y-2.5 p-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <p
                                      className={cn(
                                        "text-sm leading-snug font-medium",
                                        task.status === "done" &&
                                          "text-muted-foreground line-through",
                                      )}
                                    >
                                      {task.title}
                                    </p>
                                    <TaskPriorityBadge priority={task.priority} />
                                  </div>

                                  <p className="text-xs text-muted-foreground">
                                    {task.projectName} · {messages.demo.duePrefix} {task.dueDate}
                                  </p>

                                  <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                                    {task.status === "todo" ? (
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="outline"
                                        disabled={!canWriteTasks}
                                        onClick={() => setTaskStatus(task.id, "in_progress")}
                                      >
                                        {isZh ? "开始执行" : "Start"}
                                        <ArrowRight className="size-3" aria-hidden="true" />
                                      </Button>
                                    ) : null}
                                    {task.status !== "done" ? (
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="secondary"
                                        disabled={!canWriteTasks}
                                        onClick={() => setTaskStatus(task.id, "done")}
                                      >
                                        {messages.demo.markDone}
                                      </Button>
                                    ) : (
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="outline"
                                        disabled={!canWriteTasks}
                                        onClick={() => setTaskStatus(task.id, "todo")}
                                      >
                                        {messages.demo.reopen}
                                      </Button>
                                    )}
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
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
                      ? `${messages.plans[demoPlan].name} · ${teamMembers.length}${messages.demo.seatsUnlimitedSuffix}`
                      : `${messages.plans[demoPlan].name} · ${teamMembers.length}${messages.demo.seatsUsedMiddle}${planDef.limits.maxTeamMembers}${messages.demo.seatsUsedSuffix}`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {!canManageTeam ? (
                    <p className="text-sm text-muted-foreground">
                      {locale === "zh"
                        ? `当前体验角色为 ${messages.teamRole[demoRole]}，仅所有者或管理员可邀请成员和修改角色。`
                        : `Viewing as ${TEAM_ROLE_LABELS[demoRole]}. Only Owner or Admin can invite members and change roles.`}
                    </p>
                  ) : !seatLimit.allowed ? (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-dashed p-4">
                      <p className="text-sm text-muted-foreground">
                        {locale === "zh" ? messages.team.seatLimitFallback : seatLimit.message}
                      </p>
                      <Button type="button" size="sm" onClick={() => setActiveTab("billing")}>
                        {messages.team.upgradePlanBtn}
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleDemoInvite} className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="demo-invite-email">
                            {messages.demo.inviteEmailLabel}
                          </Label>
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
                          <Label htmlFor="demo-invite-name">{messages.demo.inviteNameLabel}</Label>
                          <Input
                            id="demo-invite-name"
                            type="text"
                            placeholder={messages.team.namePlaceholder}
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="demo-invite-role">{messages.demo.inviteRoleLabel}</Label>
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
                                {messages.teamRole[role]}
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

              <ul aria-label={messages.demo.demoTeamMembersAria} className="space-y-3">
                {teamMembers.map((member) => (
                  <li key={member.id}>
                    <Card size="sm">
                      <CardContent className="flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{member.fullName}</span>
                            <RoleBadge role={member.role} />
                            {member.status === "invited" ? (
                              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                                {messages.team.pendingInviteBadge}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-sm text-muted-foreground">{member.email}</p>
                        </div>

                        {member.role === "owner" ? (
                          <span className="text-xs text-muted-foreground">
                            {messages.team.workspaceOwnerLabel}
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`${messages.team.roleForPrefix}${member.email}`}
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
                                  {messages.teamRole[role]}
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
                              {messages.team.removeBtn}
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
                      ? `当前体验角色为 ${messages.teamRole[demoRole]}，升级套餐按钮已按 RBAC 规则禁用。`
                      : `Viewing as ${TEAM_ROLE_LABELS[demoRole]}. Only the Workspace Owner can change plans or access Stripe billing.`}
                  </AlertDescription>
                </Alert>
              ) : null}

              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>
                        <h2>
                          {messages.billing.currentPlanPrefix}
                          {messages.plans[demoPlan].name}
                        </h2>
                      </CardTitle>
                      <CardDescription>{messages.demo.statusActiveCycle}</CardDescription>
                    </div>
                    <span className="text-xl font-semibold tabular-nums">
                      ${planDef.monthlyPriceUsd}
                      {messages.common.perMonthShort}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-3">
                  <DemoUsageMeter
                    label={messages.billing.clientsMeter}
                    used={clients.length}
                    limit={planDef.limits.maxClients}
                    unlimitedLabel={messages.common.unlimited}
                    noCapLabel={messages.common.noPlanCap}
                  />
                  <DemoUsageMeter
                    label={messages.billing.projectsMeter}
                    used={projects.length}
                    limit={planDef.limits.maxProjects}
                    unlimitedLabel={messages.common.unlimited}
                    noCapLabel={messages.common.noPlanCap}
                  />
                  <DemoUsageMeter
                    label={messages.billing.seatsMeter}
                    used={teamMembers.length}
                    limit={planDef.limits.maxTeamMembers}
                    unlimitedLabel={messages.common.unlimited}
                    noCapLabel={messages.common.noPlanCap}
                  />
                </CardContent>
              </Card>

              <div className="grid gap-4 md:grid-cols-3">
                {SUBSCRIPTION_PLANS.map((plan) => {
                  const isCurrent = plan.id === demoPlan;
                  const localizedPlan = messages.plans[plan.id];
                  return (
                    <Card
                      key={plan.id}
                      className={cn(plan.highlighted && "ring-2 ring-primary/60")}
                    >
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle>
                            <h3>{localizedPlan.name}</h3>
                          </CardTitle>
                          {isCurrent ? (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                              {messages.demo.currentPlanBadge}
                            </span>
                          ) : null}
                        </div>
                        <div className="pt-1">
                          <span className="text-3xl font-semibold tabular-nums">
                            ${plan.monthlyPriceUsd}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {" "}
                            {messages.common.perMonthLong}
                          </span>
                        </div>
                        <CardDescription>{localizedPlan.tagline}</CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-1 flex-col justify-between gap-6">
                        <ul className="space-y-2 text-sm text-muted-foreground">
                          {localizedPlan.features.map((feature) => (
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
                          {isCurrent
                            ? `${messages.demo.activeOnPrefix}${localizedPlan.name}`
                            : `${messages.demo.switchToPrefix}${localizedPlan.name}`}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>{messages.demo.invoiceHistoryTitle}</h2>
                  </CardTitle>
                  <CardDescription>
                    {messages.demo.invoiceHistoryDescPrefix}
                    <code>/api/stripe/webhook</code>
                    {messages.demo.invoiceHistoryDescSuffix}
                  </CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="py-2 pr-4 font-medium">{messages.demo.colDate}</th>
                        <th className="py-2 pr-4 font-medium">{messages.demo.colDescription}</th>
                        <th className="py-2 pr-4 font-medium">{messages.demo.colAmount}</th>
                        <th className="py-2 text-right font-medium">{messages.demo.colStatus}</th>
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
                            {locale === "zh" && invoice.status === "paid"
                              ? messages.billing.invoiceStatusPaid
                              : invoice.status}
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

      {/* 项目详情侧滑抽屉 */}
      <DemoProjectDrawer
        project={selectedProject}
        tasks={tasks}
        canWriteProjects={canWriteProjects}
        canWriteTasks={canWriteTasks}
        onChangeStatus={handleProjectStatusChange}
        onToggleTaskDone={toggleTaskDone}
        onClose={() => setSelectedProjectId(null)}
      />

      {/* 全局快捷命令面板（Cmd/Ctrl + K） */}
      <DemoCommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        clients={clients}
        projects={projects}
        tasks={tasks}
        onNavigateTab={setActiveTab}
        onOpenProject={(projectId) => setSelectedProjectId(projectId)}
        onResetDemo={resetDemo}
      />
    </div>
  );
}

function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  iconTone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof DollarSign;
  iconTone: string;
}) {
  return (
    <Card size="sm" className="transition-shadow hover:shadow-sm">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardDescription>{label}</CardDescription>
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

function DemoUsageMeter({
  label,
  used,
  limit,
  unlimitedLabel,
  noCapLabel,
}: {
  label: string;
  used: number;
  limit: number | null;
  unlimitedLabel: string;
  noCapLabel: string;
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
          {limit === null ? `${used} / ${unlimitedLabel}` : `${used} / ${limit}`}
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
        <p className="text-xs text-muted-foreground">{noCapLabel}</p>
      )}
    </div>
  );
}
