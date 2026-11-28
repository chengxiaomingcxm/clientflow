import { describe, expect, it } from "vitest";

import {
  AI_BRIEF_MAX_LENGTH,
  aiBriefInputSchema,
  aiIntakeCommitSchema,
  aiIntakeProposalSchema,
} from "@/lib/validation/ai-intake";

describe("ai-intake validation schemas", () => {
  it("rejects briefs that are too short or exceed the max length", () => {
    expect(aiBriefInputSchema.safeParse({ brief: "too short" }).success).toBe(false);
    expect(
      aiBriefInputSchema.safeParse({ brief: "a".repeat(AI_BRIEF_MAX_LENGTH + 1) }).success,
    ).toBe(false);

    const ok = aiBriefInputSchema.safeParse({
      brief: "Client needs a marketing redesign with budget $9,500 by 2027-01-15.",
    });
    expect(ok.success).toBe(true);
  });

  it("rejects inverted project start/due dates", () => {
    const result = aiIntakeProposalSchema.safeParse({
      summary: "Test summary",
      client: { name: "Sarah Chen", company: "Vertex", email: "sarah@vertex.io" },
      project: {
        name: "Redesign",
        status: "planning",
        value: 12000,
        startDate: "2027-02-10",
        dueDate: "2027-02-01",
      },
      tasks: [{ title: "Kickoff", priority: "high", dueDate: "2027-02-05" }],
      assumptions: [],
      risks: [],
    });

    expect(result.success).toBe(false);
  });

  it("strips unauthorized ownership fields from commit payloads and validates existingClientId", () => {
    const parsed = aiIntakeCommitSchema.safeParse({
      existingClientId: "",
      user_id: "00000000-0000-0000-0000-000000000000",
      client: {
        name: "Sarah Chen",
        company: "Vertex Analytics",
        email: "sarah@vertex.io",
        phone: "",
        notes: "",
        user_id: "00000000-0000-0000-0000-000000000000",
      },
      project: {
        name: "Q1 Site Redesign",
        description: "Landing + pricing",
        status: "planning",
        value: "12500",
        startDate: "2026-12-01",
        dueDate: "2027-01-15",
      },
      tasks: [{ title: "Wireframes", priority: "high", dueDate: "2026-12-15" }],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.existingClientId).toBeNull();
      expect(parsed.data.project.value).toBe(12500);
      expect("user_id" in parsed.data).toBe(false);
      expect("user_id" in parsed.data.client).toBe(false);
    }

    const badClientId = aiIntakeCommitSchema.safeParse({
      existingClientId: "not-a-uuid",
      client: { name: "Sarah" },
      project: { name: "Redesign", status: "planning", value: 1000 },
      tasks: [{ title: "Kickoff", priority: "medium" }],
    });
    expect(badClientId.success).toBe(false);
  });
});
