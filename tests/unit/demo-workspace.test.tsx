import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DemoWorkspace } from "@/components/demo/demo-workspace";

describe("DemoWorkspace", () => {
  it("renders sample dashboard metrics and switches across tabs", () => {
    render(<DemoWorkspace />);

    expect(screen.getByText("Interactive demo mode")).toBeInTheDocument();
    expect(screen.getByText("$14,200.00")).toBeInTheDocument();
    expect(screen.getByText("Pipeline: $29,100.00")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clients" }));
    expect(screen.getByText("Elena Rostova")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Projects" }));
    expect(screen.getByText("Brand & Marketing Redesign")).toBeInTheDocument();
  });

  it("recalculates open tasks and resets sample data interactively", () => {
    render(<DemoWorkspace />);

    // Initially 3 open tasks in sample data
    fireEvent.click(screen.getByRole("button", { name: "Tasks" }));
    const markDoneButtons = screen.getAllByRole("button", { name: "Mark done" });
    expect(markDoneButtons).toHaveLength(3);

    fireEvent.click(markDoneButtons[0]);
    expect(screen.getAllByRole("button", { name: "Mark done" })).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Reset sample data" }));
    expect(screen.getAllByRole("button", { name: "Mark done" })).toHaveLength(3);
  });
});
