"use client";

import type { DraftFieldSource } from "@/lib/ai/draft-review";

/** 标注草稿字段信息来源：来自客户需求 / AI 建议 / 待确认。 */
export function DraftSourceBadge({ source, isZh }: { source: DraftFieldSource; isZh: boolean }) {
  if (source === "client_brief") {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
        {isZh ? "来自客户需求" : "From Brief"}
      </span>
    );
  }
  if (source === "ai_suggested") {
    return (
      <span className="inline-flex items-center rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
        {isZh ? "AI 建议" : "AI Suggested"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
      {isZh ? "待确认" : "To Confirm"}
    </span>
  );
}
