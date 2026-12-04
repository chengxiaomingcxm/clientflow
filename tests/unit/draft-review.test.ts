import { describe, expect, it } from "vitest";

import { analyzeDraftReview } from "@/lib/ai/draft-review";

describe("AI draft review analyzer", () => {
  it("marks fields as client_brief when raw brief explicitly includes budget, timeline, scope, and contact", () => {
    const brief = `Client: Sarah Chen <sarah@vertex.io>
Budget is around $12,500 and we need to launch before 2027-01-15.
Key deliverables:
- Wireframe landing page
- Build pricing calculator`;

    const review = analyzeDraftReview(brief, {
      existingClientId: "",
      client: { name: "Sarah Chen", email: "sarah@vertex.io", phone: "" },
      project: {
        value: "12500",
        startDate: "2026-12-10",
        dueDate: "2027-01-15",
        description: "Landing page and interactive pricing calculator redesign.",
      },
      scopeNotes: "Landing page and interactive pricing calculator redesign.",
      tasksCount: 3,
    });

    expect(review.sources).toEqual({
      budget: "client_brief",
      timeline: "client_brief",
      scope: "client_brief",
      contact: "client_brief",
    });
    expect(review.pendingItems).toHaveLength(0);
  });

  it("flags missing budget, timeline, scope, and contact as pending_confirmation", () => {
    const review = analyzeDraftReview("Hi, we want to build a new web app soon.", {
      existingClientId: "",
      client: { name: "Alex", email: "", phone: "" },
      project: {
        value: "0",
        startDate: "",
        dueDate: "",
        description: "",
      },
      scopeNotes: "",
      tasksCount: 1,
    });

    expect(review.sources.budget).toBe("pending_confirmation");
    expect(review.sources.timeline).toBe("pending_confirmation");
    expect(review.sources.scope).toBe("pending_confirmation");
    expect(review.sources.contact).toBe("pending_confirmation");
    expect(review.pendingItems.map((i) => i.field)).toEqual([
      "budget",
      "timeline",
      "scope",
      "contact",
    ]);
  });

  it("distinguishes AI-suggested budget and timeline from client-stated facts", () => {
    const review = analyzeDraftReview("Need a clean customer onboarding portal with 3 forms.", {
      existingClientId: "existing-client-uuid",
      client: { name: "", email: "", phone: "" },
      project: {
        value: "8500",
        startDate: "2026-12-10",
        dueDate: "2027-01-10",
        description: "Customer onboarding portal with 3 multi-step forms and admin review.",
      },
      scopeNotes: "Customer onboarding portal with 3 multi-step forms and admin review.",
      tasksCount: 3,
    });

    expect(review.sources.budget).toBe("ai_suggested");
    expect(review.sources.timeline).toBe("ai_suggested");
    expect(review.sources.contact).toBe("client_brief");
    expect(review.pendingItems.map((i) => i.id)).toEqual([
      "budget-suggested",
      "timeline-suggested",
    ]);
  });
});
