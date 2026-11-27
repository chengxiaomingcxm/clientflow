import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/projects/actions", () => ({
  deleteProjectAction: vi.fn(),
}));

import { DeleteProjectForm } from "@/components/projects/delete-project-form";

describe("DeleteProjectForm", () => {
  it("requires an explicit confirmation click before revealing the submit button", () => {
    render(
      <DeleteProjectForm
        projectId="33333333-3333-4333-8333-333333333333"
        projectName="Website redesign"
      />,
    );

    const trigger = screen.getByRole("button", { name: "Delete project" });
    expect(trigger).toHaveAttribute("type", "button");

    fireEvent.click(trigger);

    expect(screen.getByRole("button", { name: "Yes, delete Website redesign" })).toHaveAttribute(
      "type",
      "submit",
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Delete project" })).toBeInTheDocument();
  });
});
