import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/tasks/actions", () => ({
  updateTaskStatusAction: vi.fn(),
}));

import ClientNotFound from "@/app/(app)/clients/[clientId]/not-found";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ClientList } from "@/components/clients/client-list";
import { DashboardOverview } from "@/components/dashboard/dashboard-overview";
import { DemoWorkspace } from "@/components/demo/demo-workspace";
import { HomeLanding } from "@/components/home/home-landing";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { ProjectList } from "@/components/projects/project-list";
import { ProjectProgressCard } from "@/components/projects/project-progress";
import { TaskList } from "@/components/tasks/task-list";
import { PermissionsMatrix } from "@/components/team/permissions-matrix";
import { RoleBadge } from "@/components/team/role-badge";
import { LOCALE_COOKIE_NAME, LOCALE_STORAGE_KEY } from "@/lib/i18n/messages";

describe("bilingual UI toggle (EN / 中文)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.cookie = `${LOCALE_COOKIE_NAME}=; path=/; max-age=0`;
  });

  it("switches the landing page between English and Simplified Chinese and persists preference to localStorage and cookie", () => {
    render(
      <LocaleProvider>
        <HomeLanding />
      </LocaleProvider>,
    );

    expect(screen.getByRole("link", { name: "Try live demo" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Switch language to Simplified Chinese/i }));

    expect(screen.getByRole("link", { name: "在线体验 Demo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "打通从客户线索到营收看板的完整闭环",
    );
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("zh");
    expect(document.cookie).toContain(`${LOCALE_COOKIE_NAME}=zh`);

    fireEvent.click(screen.getByRole("button", { name: /Switch language to English/i }));
    expect(screen.getByRole("link", { name: "Try live demo" })).toBeInTheDocument();
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(document.cookie).toContain(`${LOCALE_COOKIE_NAME}=en`);
  });

  it("switches DemoWorkspace tabs, metrics, Team, Billing, and AI Intake UI to Simplified Chinese", () => {
    render(
      <LocaleProvider>
        <DemoWorkspace />
      </LocaleProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Switch language to Simplified Chinese/i }));

    expect(screen.getByText("交互式演示模式")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "仪表盘" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "团队与权限" }));
    expect(screen.getByRole("heading", { level: 2, name: "邀请团队成员" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "角色权限对照表" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "订阅与账单" }));
    expect(
      screen.getByRole("heading", { level: 2, name: /当前套餐：Pro 专业版/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "发票历史" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "AI 需求立项" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "AI 需求立项工作台" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /配置 API Key/i })).toBeInTheDocument();
  });

  it("renders workspace components and boundaries in Simplified Chinese when initialLocale is zh", () => {
    render(
      <LocaleProvider initialLocale="zh">
        <SignOutButton />
        <DashboardOverview
          metrics={{
            completedRevenue: 0,
            pipelineValue: 0,
            totalClients: 0,
            activeProjects: 0,
            openTasks: 0,
            recentProjects: [],
            upcomingDeadlines: [],
          }}
        />
        <ClientList clients={[]} />
        <ProjectList projects={[]} />
        <ProjectProgressCard progress={{ total: 0, completed: 0, percentage: 0 }} />
        <TaskList tasks={[]} />
        <RoleBadge role="owner" />
        <PermissionsMatrix highlightRole="owner" />
        <ClientNotFound />
      </LocaleProvider>,
    );

    expect(screen.getByRole("button", { name: "退出登录" })).toBeInTheDocument();
    expect(screen.getByText("已确认营收")).toBeInTheDocument();
    expect(screen.getByText("在途管线： $0.00")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "暂无客户" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "暂无项目" })).toBeInTheDocument();
    expect(screen.getByText("暂无任务 — 添加任务即可自动跟踪完成进度。")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "暂无任务" })).toBeInTheDocument();
    expect(screen.getAllByText("所有者").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 2, name: "角色权限对照表" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "未找到该客户" })).toBeInTheDocument();
  });
});
