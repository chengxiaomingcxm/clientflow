import { describe, expect, it } from "vitest";

import {
  buildProposalFilename,
  buildProposalMarkdown,
  computePaymentMilestones,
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

  it("generates safe markdown filenames from project names", () => {
    expect(buildProposalFilename("Q1 Marketing Site & Pricing Redesign!")).toBe(
      "proposal-q1-marketing-site-pricing-redesign.md",
    );
    expect(buildProposalFilename("   ")).toBe("proposal-clientflow-sow.md");
  });

  it("renders structured English and Chinese SOW proposals with deliverables and milestones", () => {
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
    };

    const enDoc = buildProposalMarkdown(input, "en");
    expect(enDoc).toContain("# Statement of Work & Proposal: Q1 Marketing Redesign");
    expect(enDoc).toContain("$12,500.00");
    expect(enDoc).toContain("Kickoff Deposit (40%)");
    expect(enDoc).toContain("| 1 | Audit funnel | High | 2026-12-10 |");
    expect(enDoc).toContain("Tight launch window.");

    const zhDoc = buildProposalMarkdown(input, "zh");
    expect(zhDoc).toContain("# 项目方案与商业报价单：Q1 Marketing Redesign");
    expect(zhDoc).toContain("启动款（40%）");
    expect(zhDoc).toContain("| 1 | Audit funnel | 高 | 2026-12-10 |");
  });
});
