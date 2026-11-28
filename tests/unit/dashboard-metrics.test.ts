import { describe, expect, it } from "vitest";

import { computeDashboardMetrics } from "@/lib/dashboard/metrics";

describe("computeDashboardMetrics", () => {
  it("computes revenue accurately with decimal values and excludes cancelled from pipeline", () => {
    const metrics = computeDashboardMetrics({
      today: "2026-11-28",
      clients: [{ id: "c1" }, { id: "c2" }],
      projects: [
        {
          id: "p1",
          name: "Completed Site",
          clientId: "c1",
          clientName: "Acme",
          status: "completed",
          value: 100.1,
          dueDate: "2026-11-01",
          createdAt: "2026-10-01T00:00:00Z",
          updatedAt: "2026-11-20T00:00:00Z",
        },
        {
          id: "p2",
          name: "Completed Branding",
          clientId: "c1",
          clientName: "Acme",
          status: "completed",
          value: 200.2,
          dueDate: null,
          createdAt: "2026-10-05T00:00:00Z",
          updatedAt: "2026-11-21T00:00:00Z",
        },
        {
          id: "p3",
          name: "Active App",
          clientId: "c2",
          clientName: "Globex",
          status: "in_progress",
          value: 500.05,
          dueDate: "2026-12-10",
          createdAt: "2026-11-01T00:00:00Z",
          updatedAt: "2026-11-25T00:00:00Z",
        },
        {
          id: "p4",
          name: "Cancelled Pitch",
          clientId: "c2",
          clientName: "Globex",
          status: "cancelled",
          value: 9999,
          dueDate: "2026-11-29",
          createdAt: "2026-11-02T00:00:00Z",
          updatedAt: "2026-11-26T00:00:00Z",
        },
      ],
      tasks: [
        {
          id: "t1",
          projectId: "p3",
          projectName: "Active App",
          title: "Overdue API spec",
          status: "in_progress",
          priority: "high",
          dueDate: "2026-11-25",
        },
        {
          id: "t2",
          projectId: "p3",
          projectName: "Active App",
          title: "Completed wireframes",
          status: "done",
          priority: "medium",
          dueDate: "2026-11-20",
        },
        {
          id: "t3",
          projectId: "p3",
          projectName: "Active App",
          title: "QA pass",
          status: "todo",
          priority: "low",
          dueDate: "2026-12-01",
        },
      ],
    });

    // 100.1 + 200.2 = 300.3 (no floating point drift)
    expect(metrics.completedRevenue).toBe(300.3);
    // 100.1 + 200.2 + 500.05 = 800.35 (excludes cancelled 9999)
    expect(metrics.pipelineValue).toBe(800.35);
    expect(metrics.totalClients).toBe(2);
    expect(metrics.activeProjects).toBe(1);
    expect(metrics.openTasks).toBe(2);

    // Recent projects sorted by updatedAt desc, with progress attached
    expect(metrics.recentProjects.map((p) => p.id)).toEqual(["p4", "p3", "p2", "p1"]);
    const activeProjectSummary = metrics.recentProjects.find((p) => p.id === "p3");
    expect(activeProjectSummary?.progress).toEqual({ total: 3, completed: 1, percentage: 33 });

    // Upcoming deadlines exclude completed/cancelled projects and done tasks, ordered by dueDate asc
    expect(metrics.upcomingDeadlines).toEqual([
      {
        id: "task-t1",
        kind: "task",
        title: "Overdue API spec",
        subtitle: "Active App",
        dueDate: "2026-11-25",
        href: "/tasks/t1/edit",
        isOverdue: true,
      },
      {
        id: "task-t3",
        kind: "task",
        title: "QA pass",
        subtitle: "Active App",
        dueDate: "2026-12-01",
        href: "/tasks/t3/edit",
        isOverdue: false,
      },
      {
        id: "project-p3",
        kind: "project",
        title: "Active App",
        subtitle: "Globex",
        dueDate: "2026-12-10",
        href: "/projects/p3",
        isOverdue: false,
      },
    ]);
  });

  it("handles completely empty accounts gracefully", () => {
    const metrics = computeDashboardMetrics({
      today: "2026-11-28",
      clients: [],
      projects: [],
      tasks: [],
    });

    expect(metrics).toEqual({
      completedRevenue: 0,
      pipelineValue: 0,
      totalClients: 0,
      activeProjects: 0,
      openTasks: 0,
      recentProjects: [],
      upcomingDeadlines: [],
    });
  });
});
