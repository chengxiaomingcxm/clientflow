import type { TaskStatus } from "@/types/database";

export type ProjectProgress = {
  total: number;
  completed: number;
  /** 0..100 的整数百分比；当 total === 0 时安全返回 0（不产生 NaN）。 */
  percentage: number;
};

/**
 * 根据任务状态列表计算项目进度：completed / total × 100（四舍五入）。
 * 正确处理 0 任务边界情况。
 */
export function calculateProjectProgress(
  tasks: readonly { status: TaskStatus }[],
): ProjectProgress {
  const total = tasks.length;

  if (total === 0) {
    return { total: 0, completed: 0, percentage: 0 };
  }

  let completed = 0;
  for (const task of tasks) {
    if (task.status === "done") {
      completed += 1;
    }
  }

  const percentage = Math.round((completed / total) * 100);

  return { total, completed, percentage };
}
