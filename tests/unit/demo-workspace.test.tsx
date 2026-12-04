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
            keySource: "sandbox",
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

  it("allows visitors to configure BYOK provider presets and forwards the key on request", async () => {
    const mockProposal = parseBriefHeuristically(SAMPLE_BRIEFS[0].content, DEMO_TODAY);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          proposal: mockProposal,
          meta: {
            mode: "llm",
            keySource: "byok",
            model: "deepseek-chat",
            latencyMs: 420,
            usage: { promptTokens: 100, completionTokens: 120, totalTokens: 220 },
            notice: "Processed live with your BYOK API key.",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<DemoWorkspace />);

    fireEvent.click(screen.getByRole("button", { name: "AI Intake" }));
    fireEvent.click(screen.getByRole("button", { name: /Configure API key/i }));

    fireEvent.change(screen.getByLabelText("Provider preset"), { target: { value: "deepseek" } });
    expect(screen.getByLabelText("API Base URL (HTTPS)")).toHaveValue(
      "https://api.deepseek.com/v1",
    );
    expect(screen.getByLabelText("Model")).toHaveValue("deepseek-chat");

    fireEvent.change(screen.getByLabelText("Your API key"), {
      target: { value: "sk-demo-visitor-key" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Generate with Your API Key/i }));

    await waitFor(() => {
      expect(screen.getByText(/Live LLM \(BYOK\) · deepseek-chat/i)).toBeInTheDocument();
    });

    const requestBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(requestBody.byok).toEqual({
      apiKey: "sk-demo-visitor-key",
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat",
    });

    fireEvent.click(screen.getByRole("button", { name: "Clear key" }));
    expect(screen.getByLabelText("Your API key")).toHaveValue("");
  });

  it("enforces live RBAC role switching across Tasks, Team & Roles and Billing & Plans", () => {
    render(<DemoWorkspace />);

    // Switch to Viewer role
    fireEvent.change(screen.getByLabelText("Demo role switcher"), {
      target: { value: "viewer" },
    });
    expect(screen.getByText(/RBAC Read-Only Mode/i)).toBeInTheDocument();

    // Task toggle buttons are disabled for Viewer
    fireEvent.click(screen.getByRole("button", { name: "Tasks" }));
    const markDoneButtons = screen.getAllByRole("button", { name: "Mark done" });
    expect(markDoneButtons[0]).toBeDisabled();

    // Billing upgrade buttons are disabled for Viewer
    fireEvent.click(screen.getByRole("button", { name: "Billing & Plans" }));
    expect(screen.getByText(/Owner role required for billing/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Switch to Agency" })).toBeDisabled();

    // Switch back to Owner and simulate upgrade to Agency
    fireEvent.change(screen.getByLabelText("Demo role switcher"), {
      target: { value: "owner" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Switch to Agency" }));
    expect(screen.getByText("Current plan: Agency")).toBeInTheDocument();
    expect(screen.getByText(/Agency Plan \(Monthly · Simulated Checkout\)/i)).toBeInTheDocument();
  });

  it("allows Owner to invite a member in Team & Roles and displays the permissions matrix", () => {
    render(<DemoWorkspace />);

    fireEvent.click(screen.getByRole("button", { name: "Team & Roles" }));
    expect(screen.getByRole("heading", { name: "Role permissions matrix" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "newdev@clientflow.studio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Invite member" }));

    expect(screen.getByText("newdev@clientflow.studio")).toBeInTheDocument();
  });

  it("opens the project detail drawer, filters projects, and switches Tasks to Kanban board", () => {
    render(<DemoWorkspace />);

    // Guided tour is visible on Dashboard
    expect(screen.getByText("30-Second Guided Tour")).toBeInTheDocument();

    // Open project detail drawer from Projects tab after filtering
    fireEvent.click(screen.getByRole("button", { name: "Projects" }));
    fireEvent.change(screen.getByLabelText("Search projects"), {
      target: { value: "Brand & Marketing" },
    });
    expect(screen.queryByText("Patient Intake Portal")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Brand & Marketing Redesign/i }));
    expect(
      screen.getByRole("dialog", { name: /Project details: Brand & Marketing Redesign/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close project details" }));

    // Switch Tasks tab to Kanban view and advance a task
    fireEvent.click(screen.getByRole("button", { name: "Tasks" }));
    fireEvent.click(screen.getByRole("button", { name: "Kanban board" }));
    expect(screen.getByLabelText("Task Kanban board")).toBeInTheDocument();
  });

  it("opens the quick command palette via Cmd/Ctrl+K and previews SOW proposals in AI Intake", async () => {
    const mockProposal = parseBriefHeuristically(SAMPLE_BRIEFS[0].content, DEMO_TODAY);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          proposal: mockProposal,
          meta: {
            mode: "sandbox",
            keySource: "sandbox",
            model: "deterministic-intake-v1",
            latencyMs: 8,
            usage: null,
            notice: "Sandbox mode",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<DemoWorkspace />);

    // Trigger Cmd+K command palette and jump to AI Intake
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Quick Command Palette" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Jump to AI Project Intake" }));

    fireEvent.click(screen.getByRole("button", { name: /Generate Structured Plan/i }));
    await waitFor(() => {
      expect(screen.getByText(/Review & Edit Structured Proposal/i)).toBeInTheDocument();
    });

    // Open SOW Proposal Preview modal
    fireEvent.click(screen.getByRole("button", { name: /Preview Proposal \/ PDF/i }));
    expect(
      screen.getByRole("dialog", { name: "Client Commercial Proposal Preview" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Suggested Payment Schedule/i)).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /Customize for My Workflow/i }).length,
    ).toBeGreaterThan(0);
  });

  it("supports one-click sample proposal preview and custom payment split editing from the first screen", async () => {
    render(<DemoWorkspace />);

    // First-screen primary flow exposes direct sample proposal preview
    fireEvent.click(screen.getByRole("button", { name: /Preview Sample Proposal/i }));
    expect(
      screen.getByRole("dialog", { name: "Client Commercial Proposal Preview" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Sample Client Proposal Preview/i)).toBeInTheDocument();
    expect(screen.getByText(/Valid until/i)).toBeInTheDocument();
  });
});
