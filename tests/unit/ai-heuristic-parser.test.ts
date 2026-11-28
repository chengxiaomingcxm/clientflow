import { describe, expect, it } from "vitest";

import { parseBriefHeuristically } from "@/lib/ai/heuristic-parser";
import { SAMPLE_BRIEFS } from "@/lib/ai/samples";

describe("parseBriefHeuristically", () => {
  it("extracts client, budget, deadline, and tasks from an English agency email", () => {
    const proposal = parseBriefHeuristically(SAMPLE_BRIEFS[0].content, "2026-11-28");

    expect(proposal.client.name).toBe("Sarah Chen");
    expect(proposal.client.company).toBe("Vertex Analytics");
    expect(proposal.client.email).toBe("sarah@vertexanalytics.io");
    expect(proposal.project.name).toBe("Q1 Marketing Site & Pricing Page Redesign");
    expect(proposal.project.value).toBe(12500);
    expect(proposal.project.dueDate).toBe("2027-01-15");
    expect(proposal.tasks).toHaveLength(4);
    expect(proposal.tasks[0].priority).toBe("high");
  });

  it("extracts Chinese client details, Wan-unit budget, and Chinese calendar deadlines", () => {
    const proposal = parseBriefHeuristically(SAMPLE_BRIEFS[2].content, "2026-11-28");

    expect(proposal.client.name).toBe("林晓峰");
    expect(proposal.client.company).toBe("星河视觉设计");
    expect(proposal.client.email).toBe("lin@xinghedesign.cn");
    expect(proposal.project.name).toBe("星河设计工作室官网与预约系统");
    expect(proposal.project.value).toBe(35000);
    expect(proposal.project.dueDate).toBe("2027-01-20");
    expect(proposal.tasks).toHaveLength(4);
  });

  it("flags commercial risks when budget, email, or deadline are missing", () => {
    const proposal = parseBriefHeuristically(
      "We need a quick landing page refresh with better mobile typography and contact form.",
      "2026-11-28",
    );

    expect(proposal.project.value).toBe(0);
    expect(proposal.risks.some((risk) => /budget/i.test(risk))).toBe(true);
    expect(proposal.risks.some((risk) => /deadline/i.test(risk))).toBe(true);
    expect(proposal.risks.some((risk) => /email/i.test(risk))).toBe(true);
  });
});
