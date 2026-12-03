"use client";

import {
  CheckSquare,
  CreditCard,
  FolderKanban,
  Languages,
  LayoutDashboard,
  Moon,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useTheme } from "@/components/theme/theme-provider";
import type { DemoClient, DemoProject, DemoTask } from "@/lib/demo/data";
import { formatProjectValue } from "@/lib/projects/form-state";

export type CommandTabTarget =
  "dashboard" | "ai-intake" | "clients" | "projects" | "tasks" | "team" | "billing";

/**
 * 全局命令面板（`Cmd/Ctrl + K`）：快速检索客户、项目、任务，以及一键执行工作台快捷命令。
 */
export function DemoCommandPalette({
  open,
  onClose,
  clients,
  projects,
  tasks,
  onNavigateTab,
  onOpenProject,
  onResetDemo,
}: {
  open: boolean;
  onClose: () => void;
  clients: readonly DemoClient[];
  projects: readonly DemoProject[];
  tasks: readonly DemoTask[];
  onNavigateTab: (tab: CommandTabTarget) => void;
  onOpenProject: (projectId: string) => void;
  onResetDemo: () => void;
}) {
  const { locale, messages, toggleLocale } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const isZh = locale === "zh";
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClose = () => {
    setQuery("");
    onClose();
  };

  useEffect(() => {
    if (!open) {
      return;
    }
    inputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setQuery("");
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const normalizedQuery = query.trim().toLowerCase();

  const quickActions = useMemo(() => {
    const all = [
      {
        id: "go-ai",
        label: isZh ? "前往 AI 需求立项工作台" : "Jump to AI Project Intake",
        keywords: "ai intake brief proposal sow",
        icon: Sparkles,
        run: () => onNavigateTab("ai-intake"),
      },
      {
        id: "go-dashboard",
        label: isZh ? "前往营收仪表盘" : "Jump to Dashboard",
        keywords: "dashboard revenue chart kpi",
        icon: LayoutDashboard,
        run: () => onNavigateTab("dashboard"),
      },
      {
        id: "go-team",
        label: isZh ? "前往团队与 RBAC 权限" : "Jump to Team & RBAC Roles",
        keywords: "team rbac roles permissions invite",
        icon: ShieldCheck,
        run: () => onNavigateTab("team"),
      },
      {
        id: "go-billing",
        label: isZh ? "前往 Stripe 订阅与账单" : "Jump to Billing & Stripe Plans",
        keywords: "billing stripe plan subscription invoice",
        icon: CreditCard,
        run: () => onNavigateTab("billing"),
      },
      {
        id: "toggle-theme",
        label:
          theme === "dark"
            ? isZh
              ? "切换为浅色模式"
              : "Switch to Light Mode"
            : isZh
              ? "切换为深色模式"
              : "Switch to Dark Mode",
        keywords: "theme dark light mode appearance",
        icon: theme === "dark" ? Sun : Moon,
        run: () => toggleTheme(),
      },
      {
        id: "toggle-locale",
        label: isZh ? "切换界面语言（English）" : "Switch Language (简体中文)",
        keywords: "language locale chinese english i18n",
        icon: Languages,
        run: () => toggleLocale(),
      },
      {
        id: "reset-demo",
        label: messages.demo.resetSampleData,
        keywords: "reset restore sample data",
        icon: RotateCcw,
        run: () => onResetDemo(),
      },
    ];

    if (!normalizedQuery) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedQuery) ||
        item.keywords.includes(normalizedQuery),
    );
  }, [
    isZh,
    theme,
    messages.demo.resetSampleData,
    normalizedQuery,
    onNavigateTab,
    toggleTheme,
    toggleLocale,
    onResetDemo,
  ]);

  const matchedProjects = useMemo(() => {
    if (!normalizedQuery) return projects.slice(0, 4);
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(normalizedQuery) ||
        p.clientName.toLowerCase().includes(normalizedQuery),
    );
  }, [projects, normalizedQuery]);

  const matchedClients = useMemo(() => {
    if (!normalizedQuery) return clients.slice(0, 3);
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedQuery) ||
        (c.company ?? "").toLowerCase().includes(normalizedQuery) ||
        c.email.toLowerCase().includes(normalizedQuery),
    );
  }, [clients, normalizedQuery]);

  const matchedTasks = useMemo(() => {
    if (!normalizedQuery) return [];
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(normalizedQuery) ||
        t.projectName.toLowerCase().includes(normalizedQuery),
    );
  }, [tasks, normalizedQuery]);

  if (!open) return null;

  const hasResults =
    quickActions.length > 0 ||
    matchedProjects.length > 0 ||
    matchedClients.length > 0 ||
    matchedTasks.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isZh ? "全局快捷命令面板" : "Quick Command Palette"}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border bg-card shadow-2xl">
        {/* 搜索输入栏 */}
        <div className="flex items-center gap-2.5 border-b px-4 py-3">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              isZh
                ? "搜索客户、项目、任务，或输入快捷命令..."
                : "Search clients, projects, tasks, or run a command..."
            }
            aria-label={isZh ? "搜索命令或记录" : "Search commands or workspace records"}
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={handleClose}
            aria-label={isZh ? "关闭命令面板" : "Close command palette"}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* 检索结果区 */}
        <div className="max-h-[60vh] space-y-4 overflow-y-auto p-3">
          {!hasResults ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {isZh ? "未找到匹配的记录或命令。" : "No matching records or commands found."}
            </p>
          ) : null}

          {matchedProjects.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {isZh ? "项目（点击查看详情抽屉）" : "Projects (open detail drawer)"}
              </p>
              {matchedProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => {
                    onOpenProject(project.id);
                    handleClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <FolderKanban className="size-4 text-primary" aria-hidden="true" />
                    {project.name}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {project.clientName} &middot; {formatProjectValue(project.value)}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {matchedClients.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {messages.nav.clients}
              </p>
              {matchedClients.map((client) => (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => {
                    onNavigateTab("clients");
                    handleClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <Users className="size-4 text-sky-500" aria-hidden="true" />
                    {client.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {client.company || client.email}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {matchedTasks.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {messages.nav.tasks}
              </p>
              {matchedTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => {
                    onNavigateTab("tasks");
                    handleClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <CheckSquare className="size-4 text-emerald-500" aria-hidden="true" />
                    {task.title}
                  </span>
                  <span className="text-xs text-muted-foreground">{task.projectName}</span>
                </button>
              ))}
            </div>
          ) : null}

          {quickActions.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {isZh ? "快捷命令" : "Quick Actions"}
              </p>
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => {
                      action.run();
                      handleClose();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted"
                  >
                    <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                    <span>{action.label}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
          <span>
            {isZh
              ? "快捷键：⌘K / Ctrl+K 打开，Esc 关闭"
              : "Tip: Press ⌘K / Ctrl+K anytime, Esc to close"}
          </span>
          <span>ClientFlow</span>
        </div>
      </div>
    </div>
  );
}
