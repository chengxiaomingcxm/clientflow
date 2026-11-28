import { describe, expect, it } from "vitest";

import { calculateProjectProgress } from "@/lib/projects/progress";

describe("calculateProjectProgress", () => {
  it("handles projects with zero tasks without producing NaN", () => {
    expect(calculateProjectProgress([])).toEqual({
      total: 0,
      completed: 0,
      percentage: 0,
    });
  });

  it("returns 0% when no tasks are done", () => {
    expect(calculateProjectProgress([{ status: "todo" }, { status: "in_progress" }])).toEqual({
      total: 2,
      completed: 0,
      percentage: 0,
    });
  });

  it("rounds partial completion percentages to the nearest integer", () => {
    expect(
      calculateProjectProgress([{ status: "done" }, { status: "done" }, { status: "in_progress" }]),
    ).toEqual({
      total: 3,
      completed: 2,
      percentage: 67,
    });
  });

  it("returns 100% when all tasks are done", () => {
    expect(calculateProjectProgress([{ status: "done" }, { status: "done" }])).toEqual({
      total: 2,
      completed: 2,
      percentage: 100,
    });
  });
});
