import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/tasks/actions", () => ({
  updateTaskStatusAction: vi.fn(),
}));

import { ProjectProgressCard } from "@/components/projects/project-progress";
import { TaskList } from "@/components/tasks/task-list";

describe("TaskList & ProjectProgressCard", () => {
  it("renders empty state when there are no tasks", () => {
    render(<TaskList tasks={[]} />);

    expect(screen.getByRole("heading", { name: "No tasks yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your first task" })).toHaveAttribute(
      "href",
      "/tasks/new",
    );
  });

  it("renders task rows with status, priority, project link, quick toggle and edit link", () => {
    render(
      <TaskList
        tasks={[
          {
            id: "33333333-3333-4333-8333-333333333333",
            projectId: "22222222-2222-4222-8222-222222222222",
            projectName: "Website redesign",
            title: "Build landing hero",
            status: "in_progress",
            priority: "high",
            dueDate: "2026-12-05",
          },
        ]}
      />,
    );

    expect(screen.getByText("Build landing hero")).toBeInTheDocument();
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText("High")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Website redesign" })).toHaveAttribute(
      "href",
      "/projects/22222222-2222-4222-8222-222222222222",
    );
    expect(screen.getByRole("button", { name: "Mark done" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/tasks/33333333-3333-4333-8333-333333333333/edit",
    );
  });

  it("renders accessible project progress bar for 0 tasks and partial completion", () => {
    const { rerender } = render(
      <ProjectProgressCard progress={{ total: 0, completed: 0, percentage: 0 }} />,
    );
    expect(screen.getByRole("progressbar", { name: "Project progress" })).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    expect(screen.getByText("No tasks yet — add tasks to track completion.")).toBeInTheDocument();

    rerender(<ProjectProgressCard progress={{ total: 3, completed: 2, percentage: 67 }} />);
    expect(screen.getByRole("progressbar", { name: "Project progress" })).toHaveAttribute(
      "aria-valuenow",
      "67",
    );
    expect(screen.getByText("2 of 3 tasks completed")).toBeInTheDocument();
  });
});
