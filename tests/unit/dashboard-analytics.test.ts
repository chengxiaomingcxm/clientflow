import { describe, expect, it } from "vitest";

import {
  aggregateMonthlyRevenueSeries,
  buildDemoMonthlySeries,
  buildRollingMonthSlots,
} from "@/lib/dashboard/analytics";

describe("dashboard rolling monthly analytics", () => {
  it("rolls the last 6 calendar months accurately across a year boundary", () => {
    const slots = buildRollingMonthSlots("2026-02-15", 6);

    expect(slots.map((s) => s.key)).toEqual([
      "2025-09",
      "2025-10",
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
    expect(slots.map((s) => s.labelEn)).toEqual(["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"]);
    expect(slots.map((s) => s.labelZh)).toEqual(["9月", "10月", "11月", "12月", "1月", "2月"]);
    expect(slots.map((s) => s.isCurrent)).toEqual([false, false, false, false, false, true]);
  });

  it("aggregates real project timestamps into monthly pipeline and confirmed revenue buckets", () => {
    const series = aggregateMonthlyRevenueSeries(
      [
        // Created in Sep, completed in Nov -> pipeline in Sep, confirmed revenue in Nov
        {
          status: "completed",
          value: 14200.5,
          createdAt: "2026-09-10T10:00:00Z",
          updatedAt: "2026-11-10T18:00:00Z",
          dueDate: "2026-11-10",
        },
        // Active project created in Nov -> pipeline in Nov only
        {
          status: "in_progress",
          value: 8500.25,
          createdAt: "2026-11-01T09:00:00Z",
          updatedAt: "2026-11-27T16:30:00Z",
          dueDate: "2026-12-15",
        },
        // Cancelled project -> excluded from both pipeline and revenue
        {
          status: "cancelled",
          value: 9999,
          createdAt: "2026-11-05T09:00:00Z",
          updatedAt: "2026-11-12T09:00:00Z",
        },
        // Project older than 6-month window -> ignored
        {
          status: "completed",
          value: 5000,
          createdAt: "2025-01-01T00:00:00Z",
          updatedAt: "2025-02-01T00:00:00Z",
        },
      ],
      "2026-11-28",
    );

    expect(series.map((p) => p.key)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
    expect(series.every((p) => p.isSyntheticBaseline === false)).toBe(true);

    const sep = series.find((p) => p.key === "2026-09");
    const oct = series.find((p) => p.key === "2026-10");
    const nov = series.find((p) => p.key === "2026-11");

    expect(sep).toMatchObject({ pipeline: 14200.5, revenue: 0 });
    expect(oct).toMatchObject({ pipeline: 0, revenue: 0 });
    expect(nov).toMatchObject({ pipeline: 8500.25, revenue: 14200.5, isCurrent: true });
  });

  it("marks prior 5 months as synthetic baseline and keeps current month live in demo mode", () => {
    const series = buildDemoMonthlySeries(14200, 29100, "2026-11-28");

    expect(series.map((p) => p.labelEn)).toEqual(["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"]);
    expect(series.slice(0, 5).every((p) => p.isSyntheticBaseline === true)).toBe(true);
    expect(series[5]).toMatchObject({
      key: "2026-11",
      revenue: 14200,
      pipeline: 29100,
      isCurrent: true,
      isSyntheticBaseline: false,
    });
  });
});
