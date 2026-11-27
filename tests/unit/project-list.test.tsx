import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProjectList } from "@/components/projects/project-list";

describe("ProjectList", () => {
  it("renders empty state when there are no projects", () => {
    render(<ProjectList projects={[]} />);

    expect(screen.getByRole("heading", { name: "No projects yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your first project" })).toHaveAttribute(
      "href",
      "/projects/new",
    );
  });

  it("renders filtered empty state when activeStatus has no matches", () => {
    render(<ProjectList projects={[]} activeStatus="completed" />);

    expect(screen.getByRole("heading", { name: "No completed projects" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Show all projects" })).toHaveAttribute(
      "href",
      "/projects",
    );
  });

  it("renders project rows with link, status badge, client name, value and due date", () => {
    render(
      <ProjectList
        projects={[
          {
            id: "33333333-3333-4333-8333-333333333333",
            clientId: "22222222-2222-4222-8222-222222222222",
            clientName: "Acme Corp",
            name: "Website redesign",
            status: "in_progress",
            value: 12000,
            dueDate: "2026-12-01",
          },
        ]}
      />,
    );

    expect(screen.getByRole("link", { name: "Website redesign" })).toHaveAttribute(
      "href",
      "/projects/33333333-3333-4333-8333-333333333333",
    );
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText("Acme Corp · $12,000.00 · Due 2026-12-01")).toBeInTheDocument();
  });
});
