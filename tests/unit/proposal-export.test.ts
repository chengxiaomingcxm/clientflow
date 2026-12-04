import { describe, expect, it } from "vitest";

import {
  buildProposalFilename,
  buildProposalMarkdown,
  computePaymentMilestones,
  getSampleProposalInput,
  validatePaymentSplit,
} from "@/lib/ai/proposal-export";

describe("AI proposal export utilities", () => {
  it("computes exact 40/30/30 payment milestones without cent drift", () => {
    const milestones = computePaymentMilestones(12500);
    expect(milestones).toEqual({
      kickoff: 5000,
      midpoint: 3750,
      launch: 3750,
    });

    const odd = computePaymentMilestones(999.99);
    const total = Number((odd.kickoff + odd.midpoint + odd.launch).toFixed(2));
    expect(total).toBe(999.99);
  });

  it("supports custom payment splits (50/50 and 30/40/30) and validates totals", () => {
    expect(validatePaymentSplit({ kickoffPct: 50, midpointPct: 0, launchPct: 50 })).toEqual({
      valid: true,
      total: 100,
    });
    expect(validatePaymentSplit({ kickoffPct: 40, midpointPct: 40, launchPct: 30 })).toEqual({
      valid: false,
      total: 110,
    });

    const twoPhase = computePaymentMilestones(10001, {
      kickoffPct: 50,
      midpointPct: 0,
      launchPct: 50,
    });
    expect(twoPhase).toEqual({ kickoff: 5000.5, midpoint: 0, launch: 5000.5 });

    const milestoneHeavy = computePaymentMilestones(10000, {
      kickoffPct: 30,
      midpointPct: 40,
      launchPct: 30,
    });
    expect(milestoneHeavy).toEqual({ kickoff: 3000, midpoint: 4000, launch: 3000 });
  });

  it("preserves decimal payment splits (33.3 / 33.3 / 33.4) across validation, calculation, and Markdown export", () => {
    const decimalSplit = { kickoffPct: 33.3, midpointPct: 33.3, launchPct: 33.4 };
    expect(validatePaymentSplit(decimalSplit)).toEqual({ valid: true, total: 100 });

    const milestones = computePaymentMilestones(12500, decimalSplit);
    expect(milestones).toEqual({
      kickoff: 4162.5,
      midpoint: 4162.5,
      launch: 4175,
    });
    expect(Number((milestones.kickoff + milestones.midpoint + milestones.launch).toFixed(2))).toBe(
      12500,
    );

    const oddMilestones = computePaymentMilestones(999.99, decimalSplit);
    expect(
      Number((oddMilestones.kickoff + oddMilestones.midpoint + oddMilestones.launch).toFixed(2)),
    ).toBe(999.99);

    const baseInput = getSampleProposalInput("zh");
    const zhMarkdown = buildProposalMarkdown({ ...baseInput, paymentSplit: decimalSplit }, "zh");
    expect(zhMarkdown).toContain("启动款（33.3%）");
    expect(zhMarkdown).toContain("中期验收款（33.3%）");
    expect(zhMarkdown).toContain("尾款（33.4%）");
    expect(zhMarkdown).not.toContain("启动款（40%）");

    const enMarkdown = buildProposalMarkdown(
      { ...getSampleProposalInput("en"), paymentSplit: decimalSplit },
      "en",
    );
    expect(enMarkdown).toContain("Kickoff Deposit (33.3%)");
    expect(enMarkdown).toContain("Midpoint Review (33.3%)");
    expect(enMarkdown).toContain("Final Delivery (33.4%)");
  });

  it("generates safe markdown filenames from project names", () => {
    expect(buildProposalFilename("Q1 Marketing Site & Pricing Redesign!")).toBe(
      "proposal-q1-marketing-site-pricing-redesign.md",
    );
    expect(buildProposalFilename("   ")).toBe("proposal-clientflow-sow.md");
  });

  it("renders structured English and Chinese SOW proposals with editable terms", () => {
    const input = {
      summary: "Redesign marketing site and pricing calculator.",
      client: {
        name: "Sarah Chen",
        company: "Vertex Analytics",
        email: "sarah@vertexanalytics.io",
        phone: "+1 415 555 0189",
      },
      project: {
        name: "Q1 Marketing Redesign",
        value: "12500",
        startDate: "2026-12-01",
        dueDate: "2027-01-15",
      },
      tasks: [
        { title: "Audit funnel", priority: "high" as const, dueDate: "2026-12-10" },
        { title: "Build Next.js pages", priority: "medium" as const, dueDate: "2027-01-15" },
      ],
      assumptions: ["Copy provided by client."],
      risks: ["Tight launch window."],
      paymentSplit: { kickoffPct: 50, midpointPct: 0, launchPct: 50 },
      validUntil: "2026-12-20",
      scopeNotes: "Includes 6 responsive pages; excludes legacy blog migration.",
      pendingConfirmations: ["Confirm analytics provider before sprint 2."],
    };

    const enDoc = buildProposalMarkdown(input, "en");
    expect(enDoc).toContain("# Statement of Work & Proposal: Q1 Marketing Redesign");
    expect(enDoc).toContain("$12,500.00");
    expect(enDoc).toContain("Proposal Valid Until**: 2026-12-20");
    expect(enDoc).toContain("Delivery Scope & Boundaries");
    expect(enDoc).toContain("Includes 6 responsive pages; excludes legacy blog migration.");
    expect(enDoc).toContain("Kickoff Deposit (50%)");
    expect(enDoc).not.toContain("Midpoint Review");
    expect(enDoc).toContain("Final Delivery (50%)");
    expect(enDoc).toContain("| 1 | Audit funnel | High | 2026-12-10 |");
    expect(enDoc).toContain("Open Items to Confirm");
    expect(enDoc).toContain("Confirm analytics provider before sprint 2.");

    const zhDoc = buildProposalMarkdown(input, "zh");
    expect(zhDoc).toContain("# 项目方案与商业报价单：Q1 Marketing Redesign");
    expect(zhDoc).toContain("报价有效期**：至 2026-12-20");
    expect(zhDoc).toContain("启动款（50%）");
    expect(zhDoc).toContain("签约前待确认项");
    expect(zhDoc).toContain("| 1 | Audit funnel | 高 | 2026-12-10 |");
  });

  it("provides ready-to-preview bilingual sample proposals", () => {
    const enSample = getSampleProposalInput("en");
    const zhSample = getSampleProposalInput("zh");

    expect(enSample.tasks.length).toBeGreaterThanOrEqual(3);
    expect(enSample.validUntil).toBeTruthy();
    expect(enSample.scopeNotes).toBeTruthy();

    expect(zhSample.tasks.length).toBeGreaterThanOrEqual(3);
    expect(zhSample.validUntil).toBeTruthy();
    expect(zhSample.scopeNotes).toBeTruthy();
  });
});
