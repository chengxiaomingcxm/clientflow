import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ProjectForm } from "@/components/projects/project-form";
import { INITIAL_PROJECT_FORM_STATE } from "@/lib/projects/form-state";

const CLIENTS = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Acme Corp", company: "Acme Ltd" },
  { id: "22222222-2222-4222-8222-222222222222", name: "Jane Doe", company: null },
];

describe("ProjectForm", () => {
  it("renders all fields, client options and status options", () => {
    render(
      <ProjectForm
        action={vi.fn().mockResolvedValue(INITIAL_PROJECT_FORM_STATE)}
        clients={CLIENTS}
        submitLabel="Create project"
        pendingLabel="Creating…"
        cancelHref="/projects"
      />,
    );

    expect(screen.getByLabelText("Project name")).toBeInTheDocument();
    expect(screen.getByLabelText("Client")).toBeInTheDocument();
    expect(screen.getByLabelText("Status")).toBeInTheDocument();
    expect(screen.getByLabelText("Value (USD)")).toBeInTheDocument();
    expect(screen.getByLabelText("Start date")).toBeInTheDocument();
    expect(screen.getByLabelText("Due date")).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toBeInTheDocument();

    expect(screen.getByRole("option", { name: "Acme Corp (Acme Ltd)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Jane Doe" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "In progress" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/projects");
  });

  it("includes hidden projectId input when editing", () => {
    const { container } = render(
      <ProjectForm
        action={vi.fn().mockResolvedValue(INITIAL_PROJECT_FORM_STATE)}
        clients={CLIENTS}
        projectId="33333333-3333-4333-8333-333333333333"
        submitLabel="Save changes"
        pendingLabel="Saving…"
        cancelHref="/projects/33333333-3333-4333-8333-333333333333"
      />,
    );

    const hidden = container.querySelector('input[type="hidden"][name="projectId"]');
    expect(hidden).toHaveAttribute("value", "33333333-3333-4333-8333-333333333333");
  });
});
