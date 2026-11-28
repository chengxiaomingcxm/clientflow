import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProjectProgress } from "@/lib/projects/progress";

/**
 * 项目进度卡片（Phase 4）。
 * 正确处理 0 任务情况，不出现 NaN，并具备完整 ARIA progressbar 语义。
 */
export function ProjectProgressCard({ progress }: { progress: ProjectProgress }) {
  const summary =
    progress.total === 0
      ? "No tasks yet — add tasks to track completion."
      : `${progress.completed} of ${progress.total} tasks completed`;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle>
            <h2>Project progress</h2>
          </CardTitle>
          <span className="text-2xl font-semibold tabular-nums">{progress.percentage}%</span>
        </div>
        <CardDescription>{summary}</CardDescription>
      </CardHeader>

      <CardContent>
        <div
          role="progressbar"
          aria-label="Project progress"
          aria-valuenow={progress.percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${progress.percentage}%` }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
