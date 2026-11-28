import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DashboardOverview } from "@/components/dashboard/dashboard-overview";

describe("DashboardOverview", () => {
  it("renders empty states when the account has no data yet", () => {
    render(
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
      />,
    );

    expect(screen.getByText("$0.00")).toBeInTheDocument();
    expect(screen.getByText("Pipeline: $0.00")).toBeInTheDocument();
    expect(screen.getByText(/No projects yet\./)).toBeInTheDocument();
    expect(screen.getByText(/No upcoming deadlines\./)).toBeInTheDocument();
  });

  it("renders KPI cards, recent projects and upcoming deadlines", () => {
    render(
      <DashboardOverview
        metrics={{
          completedRevenue: 4200,
          pipelineValue: 9500,
          totalClients: 3,
          activeProjects: 2,
          openTasks: 5,
          recentProjects: [
            {
              id: "p1",
              name: "Acme Portal",
              clientName: "Acme Corp",
              status: "in_progress",
              value: 5300,
              dueDate: "2026-12-15",
              progress: { total: 4, completed: 3, percentage: 75 },
            },
          ],
          upcomingDeadlines: [
            {
              id: "task-t1",
              kind: "task",
              title: "Launch checklist",
              subtitle: "Acme Portal",
              dueDate: "2026-11-20",
              href: "/tasks/t1/edit",
              isOverdue: true,
            },
          ],
        }}
      />,
    );

    expect(screen.getByText("$4,200.00")).toBeInTheDocument();
    expect(screen.getByText("Pipeline: $9,500.00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme Portal" })).toHaveAttribute(
      "href",
      "/projects/p1",
    );
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("3/4 done")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Launch checklist" })).toHaveAttribute(
      "href",
      "/tasks/t1/edit",
    );
    expect(screen.getByText("Overdue · 2026-11-20")).toBeInTheDocument();
  });
});
