"use client";

import { useMemo, useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  aggregateMonthlyRevenueSeries,
  buildDemoMonthlySeries,
  type AnalyticsProjectInput,
  type MonthlyRevenuePoint,
} from "@/lib/dashboard/analytics";
import { cn } from "@/lib/utils";
import type { ProjectStatus } from "@/types/database";

const COMPACT_USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function formatChartCurrency(amount: number): string {
  return COMPACT_USD_FORMATTER.format(Number.isFinite(amount) ? Math.round(amount) : 0);
}

export type ChartProjectItem = AnalyticsProjectInput;

const STATUS_META: {
  status: ProjectStatus;
  barClass: string;
  dotClass: string;
}[] = [
  { status: "completed", barClass: "bg-emerald-500", dotClass: "bg-emerald-500" },
  { status: "in_progress", barClass: "bg-primary", dotClass: "bg-primary" },
  { status: "planning", barClass: "bg-sky-500", dotClass: "bg-sky-500" },
  { status: "on_hold", barClass: "bg-amber-500", dotClass: "bg-amber-500" },
  { status: "cancelled", barClass: "bg-rose-400/70", dotClass: "bg-rose-400" },
];

/**
 * 仪表盘营收趋势与项目状态分布可视化面板（同时支持真实 `/dashboard` 与 `/demo`）。
 *
 * - `mode="live"`（默认，用于真实登录后的 `/dashboard`）：严格按数据库项目时间戳动态滚动聚合最近 6 个自然月，
 *   不合成虚假历史柱高。
 * - `mode="demo"`（用于 `/demo` 沙盒）：同样使用动态滚动最近 6 个自然月，并显式标注前 5 个月为演示基线、
 *   当前月实时联动工作台数据。
 */
export function RevenueAnalyticsCharts({
  mode = "live",
  completedRevenue,
  pipelineValue,
  projects,
  monthlySeries,
  referenceDate,
}: {
  mode?: "live" | "demo";
  completedRevenue: number;
  pipelineValue: number;
  projects: readonly ChartProjectItem[];
  monthlySeries?: readonly MonthlyRevenuePoint[];
  referenceDate?: string;
}) {
  const { locale, messages } = useLocale();
  const isZh = locale === "zh";
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const series = useMemo<readonly MonthlyRevenuePoint[]>(() => {
    if (monthlySeries && monthlySeries.length > 0) {
      return monthlySeries;
    }
    if (mode === "demo") {
      return buildDemoMonthlySeries(completedRevenue, pipelineValue, referenceDate);
    }
    return aggregateMonthlyRevenueSeries(projects, referenceDate);
  }, [monthlySeries, mode, completedRevenue, pipelineValue, projects, referenceDate]);

  const maxAmount = useMemo(() => {
    const peak = Math.max(...series.map((p) => Math.max(p.revenue, p.pipeline)), 1000);
    if (peak <= 1000) return 1000;
    const step = peak >= 10000 ? 5000 : 1000;
    return Math.ceil(peak / step) * step;
  }, [series]);

  const activePoint =
    series.find((point) => point.key === hoveredMonth) ?? series[series.length - 1];

  const statusBreakdown = useMemo(() => {
    const totalCount = projects.length;
    const totalValue = projects.reduce(
      (sum, item) => sum + (Number.isFinite(item.value) ? item.value : 0),
      0,
    );

    return STATUS_META.map((meta) => {
      const matched = projects.filter((p) => p.status === meta.status);
      const value = matched.reduce(
        (sum, item) => sum + (Number.isFinite(item.value) ? item.value : 0),
        0,
      );
      const ratio =
        totalValue > 0
          ? Math.round((value / totalValue) * 100)
          : totalCount > 0
            ? Math.round((matched.length / totalCount) * 100)
            : 0;

      return {
        ...meta,
        count: matched.length,
        value,
        ratio,
      };
    });
  }, [projects]);

  const hasData = completedRevenue > 0 || pipelineValue > 0 || projects.length > 0;

  if (!hasData || !activePoint) {
    return null;
  }

  const isDemoMode = mode === "demo";

  return (
    <section
      aria-label={isZh ? "营收与管线可视化图表" : "Revenue and pipeline charts"}
      className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]"
    >
      {/* 左：近 6 个自然月营收 & Pipeline 趋势图 */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">
                  {isZh ? "营收与管线趋势（近 6 个月）" : "Revenue & pipeline velocity"}
                </CardTitle>
                <span className="rounded-full border bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {isDemoMode
                    ? isZh
                      ? "演示基线 · 当月实时"
                      : "Sample baseline · Live current"
                    : isZh
                      ? "数据库真实时间聚合"
                      : "Live DB aggregation"}
                </span>
              </div>
              <CardDescription>
                {isDemoMode
                  ? isZh
                    ? "悬停柱体查看每月数据；前 5 个月为演示基线，当前月随工作台操作实时联动。"
                    : "Hover any bar to inspect monthly figures. Prior 5 months show sample baseline; current month updates live."
                  : isZh
                    ? "基于项目真实立项与完成时间，按最近 6 个自然月自动滚动聚合。"
                    : "Rolling last 6 calendar months aggregated directly from project creation and completion timestamps."}
              </CardDescription>
            </div>

            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs bg-primary/30 dark:bg-primary/40" />
                {isDemoMode
                  ? isZh
                    ? "管线总额"
                    : "Pipeline"
                  : isZh
                    ? "月度立项管线"
                    : "Booked pipeline"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs bg-emerald-500" />
                {isZh ? "已确认营收" : "Confirmed"}
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* 动态选中月份读数条 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/35 px-3 py-2 text-xs">
            <span className="font-medium text-foreground">
              {isZh ? activePoint.labelZh : activePoint.labelEn}
              <span className="ml-1 font-normal text-muted-foreground">
                ({activePoint.key})
                {activePoint.isCurrent
                  ? isZh
                    ? " · 当前实时"
                    : " · Live"
                  : activePoint.isSyntheticBaseline
                    ? isZh
                      ? " · 演示基线"
                      : " · Sample baseline"
                    : ""}
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span className="text-muted-foreground">
                {isZh ? "管线：" : "Pipeline: "}
                <strong className="font-semibold text-foreground">
                  {formatChartCurrency(activePoint.pipeline)}
                </strong>
              </span>
              <span className="text-muted-foreground">
                {isZh ? "营收：" : "Revenue: "}
                <strong className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatChartCurrency(activePoint.revenue)}
                </strong>
              </span>
            </div>
          </div>

          {/* 响应式双柱柱状图 */}
          <div className="relative pt-2">
            {/* 背景水平参考线 */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-2 bottom-6 flex flex-col justify-between"
            >
              {[1, 0.5, 0].map((ratio) => {
                const tick = Math.round(maxAmount * ratio);
                const tickLabel =
                  tick === 0
                    ? "$0"
                    : tick >= 1000
                      ? `$${Number((tick / 1000).toFixed(tick % 1000 === 0 ? 0 : 1))}k`
                      : `$${tick}`;
                return (
                  <div key={ratio} className="flex items-center gap-2">
                    <span className="w-11 shrink-0 text-right text-[10px] text-muted-foreground tabular-nums">
                      {tickLabel}
                    </span>
                    <div className="h-px flex-1 border-t border-dashed border-border/80" />
                  </div>
                );
              })}
            </div>

            <div className="relative ml-13 grid h-44 grid-cols-6 items-end gap-2 sm:gap-4">
              {series.map((point) => {
                const pipePct =
                  point.pipeline === 0
                    ? 2
                    : Math.max(6, Math.min(100, Math.round((point.pipeline / maxAmount) * 100)));
                const revPct =
                  point.revenue === 0
                    ? 2
                    : Math.max(6, Math.min(100, Math.round((point.revenue / maxAmount) * 100)));
                const isSelected = activePoint.key === point.key;

                return (
                  <button
                    key={point.key}
                    type="button"
                    onMouseEnter={() => setHoveredMonth(point.key)}
                    onFocus={() => setHoveredMonth(point.key)}
                    onClick={() => setHoveredMonth(point.key)}
                    className={cn(
                      "group flex h-full flex-col items-center justify-end gap-1.5 rounded-md px-1 pt-2 transition-colors focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none",
                      isSelected ? "bg-muted/50" : "hover:bg-muted/30",
                    )}
                    aria-label={
                      isZh
                        ? `${point.labelZh} (${point.key}): 在途管线 ${formatChartCurrency(point.pipeline)}, 已确认营收 ${formatChartCurrency(point.revenue)}`
                        : `${point.labelEn} (${point.key}): pipeline ${formatChartCurrency(point.pipeline)}, revenue ${formatChartCurrency(point.revenue)}`
                    }
                  >
                    <div className="flex h-34 w-full items-end justify-center gap-1 sm:gap-1.5">
                      <span
                        className={cn(
                          "w-3 rounded-t-sm transition-all duration-300 sm:w-4",
                          point.pipeline === 0
                            ? "bg-muted-foreground/20"
                            : isSelected
                              ? "bg-primary/50 dark:bg-primary/60"
                              : "bg-primary/30 dark:bg-primary/40",
                        )}
                        style={{ height: `${pipePct}%` }}
                      />
                      <span
                        className={cn(
                          "w-3 rounded-t-sm transition-all duration-300 sm:w-4",
                          point.revenue === 0
                            ? "bg-muted-foreground/20"
                            : isSelected
                              ? "bg-emerald-500 shadow-xs"
                              : "bg-emerald-500/85",
                        )}
                        style={{ height: `${revPct}%` }}
                      />
                    </div>
                    <span
                      className={cn(
                        "text-[11px] transition-colors",
                        point.isCurrent
                          ? "font-semibold text-primary"
                          : "text-muted-foreground group-hover:text-foreground",
                      )}
                    >
                      {isZh ? point.labelZh : point.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 右：项目状态与金额占比分布 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {isZh ? "项目组合分布" : "Portfolio breakdown"}
          </CardTitle>
          <CardDescription>
            {isZh
              ? "按项目状态统计合同金额与数量占比。"
              : "Contract value & count by project status."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* 堆叠分布条 */}
          <div
            aria-label={isZh ? "项目状态分布条" : "Project status distribution bar"}
            className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
          >
            {statusBreakdown
              .filter((row) => row.ratio > 0)
              .map((row) => (
                <div
                  key={row.status}
                  className={cn("h-full transition-all duration-300", row.barClass)}
                  style={{ width: `${row.ratio}%` }}
                  title={`${messages.projectStatus[row.status]}: ${row.ratio}%`}
                />
              ))}
          </div>

          {/* 分类明细 */}
          <ul className="space-y-2.5">
            {statusBreakdown.map((row) => (
              <li key={row.status} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className={cn("size-2.5 shrink-0 rounded-full", row.dotClass)} />
                  <span className="font-medium text-foreground">
                    {messages.projectStatus[row.status]}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground tabular-nums">
                    {row.count}
                  </span>
                </div>
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="font-medium text-foreground">
                    {formatChartCurrency(row.value)}
                  </span>
                  <span className="w-8 text-right text-muted-foreground">{row.ratio}%</span>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}
