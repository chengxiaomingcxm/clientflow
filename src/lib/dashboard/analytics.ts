import type { ProjectStatus } from "@/types/database";

/**
 * 仪表盘近 6 个月营收与管线时间序列聚合引擎（纯函数）。
 *
 * 设计口径：
 *  - 真实工作台模式（`aggregateMonthlyRevenueSeries`）：
 *    严格以 `referenceDate`（默认 UTC 当天）为终点向前动态滚动 6 个自然月，
 *    按数据库真实时间戳分桶聚合：
 *      - 月度已确认营收（revenue）：`status === "completed"` 且 `updatedAt` 落在该月的项目金额之和；
 *      - 月度立项管线（pipeline）：`status !== "cancelled"` 且 `createdAt` 落在该月的项目金额之和。
 *    所有金额均转为整数分（cents）累加后再还原，杜绝浮点误差。
 *  - 演示沙盒模式（`buildDemoMonthlySeries`）：
 *    同样使用动态滚动最近 6 个自然月标签（零硬编码月份），前 5 个月标记为 `isSyntheticBaseline: true`
 *    并在 UI 上显式注明演示基线，当前月直接使用实时工作台汇总值。
 */

export type AnalyticsProjectInput = {
  status: ProjectStatus;
  value: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  dueDate?: string | null;
};

export type MonthlyRevenuePoint = {
  /** YYYY-MM 格式自然月键，如 "2026-12" */
  key: string;
  labelEn: string;
  labelZh: string;
  revenue: number;
  pipeline: number;
  isCurrent: boolean;
  /** 标识该数据点是否为 Demo 演示基线（真实数据库聚合恒为 false） */
  isSyntheticBaseline: boolean;
};

const MONTH_LABELS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const MONTH_LABELS_ZH = [
  "1月",
  "2月",
  "3月",
  "4月",
  "5月",
  "6月",
  "7月",
  "8月",
  "9月",
  "10月",
  "11月",
  "12月",
] as const;

function parseReferenceYearMonth(referenceDate?: string): { year: number; monthIndex: number } {
  if (referenceDate) {
    const match = /^(\d{4})-(\d{2})/.exec(referenceDate.trim());
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      if (Number.isInteger(year) && month >= 1 && month <= 12) {
        return { year, monthIndex: month - 1 };
      }
    }
  }

  const now = new Date();
  return {
    year: now.getUTCFullYear(),
    monthIndex: now.getUTCMonth(),
  };
}

/**
 * 动态生成截至 `referenceDate` 的最近 `count` 个自然月时间槽（支持跨年滚动）。
 */
export function buildRollingMonthSlots(
  referenceDate?: string,
  count = 6,
): Array<{ key: string; labelEn: string; labelZh: string; isCurrent: boolean }> {
  const { year, monthIndex } = parseReferenceYearMonth(referenceDate);
  const safeCount = Math.max(1, Math.min(24, Math.floor(count)));

  const slots: Array<{ key: string; labelEn: string; labelZh: string; isCurrent: boolean }> = [];
  for (let offset = safeCount - 1; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(year, monthIndex - offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const key = `${y}-${String(m + 1).padStart(2, "0")}`;

    slots.push({
      key,
      labelEn: MONTH_LABELS_EN[m],
      labelZh: MONTH_LABELS_ZH[m],
      isCurrent: offset === 0,
    });
  }

  return slots;
}

function extractMonthKey(value?: string | null): string | null {
  if (!value) return null;
  const match = /^(\d{4}-\d{2})/.exec(value.trim());
  return match ? match[1] : null;
}

/**
 * 真实数据库时间维度聚合：将租户项目严格按月归集到动态滚动的最近 6 个自然月。
 */
export function aggregateMonthlyRevenueSeries(
  projects: readonly AnalyticsProjectInput[],
  referenceDate?: string,
  monthCount = 6,
): MonthlyRevenuePoint[] {
  const slots = buildRollingMonthSlots(referenceDate, monthCount);
  const revenueCentsByMonth = new Map<string, number>();
  const pipelineCentsByMonth = new Map<string, number>();

  for (const slot of slots) {
    revenueCentsByMonth.set(slot.key, 0);
    pipelineCentsByMonth.set(slot.key, 0);
  }

  for (const project of projects) {
    if (!Number.isFinite(project.value) || project.value < 0) {
      continue;
    }
    const cents = Math.round(project.value * 100);

    // 月度立项/在途管线：排除 cancelled，优先按 createdAt（回退 dueDate / updatedAt）归属自然月
    if (project.status !== "cancelled") {
      const bookedMonth =
        extractMonthKey(project.createdAt) ??
        extractMonthKey(project.dueDate) ??
        extractMonthKey(project.updatedAt);
      if (bookedMonth && pipelineCentsByMonth.has(bookedMonth)) {
        pipelineCentsByMonth.set(bookedMonth, (pipelineCentsByMonth.get(bookedMonth) ?? 0) + cents);
      }
    }

    // 月度已确认营收：仅 completed，优先按 updatedAt（回退 dueDate / createdAt）归属自然月
    if (project.status === "completed") {
      const recognizedMonth =
        extractMonthKey(project.updatedAt) ??
        extractMonthKey(project.dueDate) ??
        extractMonthKey(project.createdAt);
      if (recognizedMonth && revenueCentsByMonth.has(recognizedMonth)) {
        revenueCentsByMonth.set(
          recognizedMonth,
          (revenueCentsByMonth.get(recognizedMonth) ?? 0) + cents,
        );
      }
    }
  }

  return slots.map((slot) => ({
    ...slot,
    revenue: (revenueCentsByMonth.get(slot.key) ?? 0) / 100,
    pipeline: (pipelineCentsByMonth.get(slot.key) ?? 0) / 100,
    isSyntheticBaseline: false,
  }));
}

const DEMO_HISTORY_FACTORS = [
  { rev: 0.42, pipe: 0.56 },
  { rev: 0.58, pipe: 0.64 },
  { rev: 0.51, pipe: 0.72 },
  { rev: 0.76, pipe: 0.81 },
  { rev: 0.84, pipe: 0.88 },
] as const;

/**
 * `/demo` 沙盒模式专用趋势构造器：
 * 动态滚动最近 6 个自然月，前 5 个月提供带显式标识的演示基线，当前月直接使用实时工作台数据。
 */
export function buildDemoMonthlySeries(
  completedRevenue: number,
  pipelineValue: number,
  referenceDate?: string,
): MonthlyRevenuePoint[] {
  const slots = buildRollingMonthSlots(referenceDate, 6);
  const revBase = Math.max(completedRevenue, 4000);
  const pipeBase = Math.max(pipelineValue, 8000);

  return slots.map((slot, index) => {
    if (slot.isCurrent) {
      return {
        ...slot,
        revenue: completedRevenue,
        pipeline: pipelineValue,
        isSyntheticBaseline: false,
      };
    }

    const factor = DEMO_HISTORY_FACTORS[index] ?? { rev: 0.5, pipe: 0.65 };
    return {
      ...slot,
      revenue: Math.round((revBase * factor.rev) / 100) * 100,
      pipeline: Math.round((pipeBase * factor.pipe) / 100) * 100,
      isSyntheticBaseline: true,
    };
  });
}
