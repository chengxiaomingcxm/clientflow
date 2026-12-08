"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ProjectProgress } from "@/lib/projects/progress";

/**
 * 项目进度卡片（Phase 4）。
 * 正确处理 0 任务情况，不出现 NaN，并具备完整 ARIA progressbar 语义。
 * 使用单一模板字符串渲染百分比，避免相邻双文本节点在浏览器自动翻译时出现更新不同步。
 */
export function ProjectProgressCard({ progress }: { progress: ProjectProgress }) {
  const { messages } = useLocale();
  const summary =
    progress.total === 0
      ? messages.projects.progressEmpty
      : `${messages.projects.progressCompletedOfPrefix}${progress.completed}${messages.projects.progressCompletedOfMiddle}${progress.total}${messages.projects.progressCompletedOfSuffix}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{messages.projects.progressTitle}</h2>
        </CardTitle>
        <CardDescription>{summary}</CardDescription>
        <CardAction>
          <span className="text-2xl font-semibold tabular-nums">{`${progress.percentage}%`}</span>
        </CardAction>
      </CardHeader>

      <CardContent>
        <div
          role="progressbar"
          aria-label={messages.projects.progressTitle}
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
