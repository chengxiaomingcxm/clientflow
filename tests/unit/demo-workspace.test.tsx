import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DemoWorkspace } from "@/components/demo/demo-workspace";
import { parseBriefHeuristically } from "@/lib/ai/heuristic-parser";
import { DEMO_TODAY } from "@/lib/demo/data";
import { SAMPLE_BRIEFS } from "@/lib/ai/samples";

describe("DemoWorkspace", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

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

  it("runs AI Brief-to-Project Intake and updates demo pipeline live upon approval", async () => {
    const mockProposal = parseBriefHeuristically(SAMPLE_BRIEFS[0].content, DEMO_TODAY);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          proposal: mockProposal,
          meta: {
            mode: "sandbox",
            model: "deterministic-intake-v1",
            latencyMs: 5,
            usage: null,
            notice: "Sandbox mode",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<DemoWorkspace />);

    fireEvent.click(screen.getByRole("button", { name: "AI Intake" }));
    fireEvent.click(screen.getByRole("button", { name: /Generate Structured Plan/i }));

    await waitFor(() => {
      expect(screen.getByText(/Review & Edit Structured Proposal/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Approve & Add to Demo Workspace/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeInTheDocument();
    });

    // Pipeline $29,100 + $12,500 = $41,600
    expect(screen.getByText("Pipeline: $41,600.00")).toBeInTheDocument();
    expect(
      screen.getAllByText(/Q1 Marketing Site & Pricing Page Redesign/i).length,
    ).toBeGreaterThan(0);
  });
});
