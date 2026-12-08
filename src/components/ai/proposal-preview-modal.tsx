"use client";

import {
  CalendarClock,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Printer,
  X,
} from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  computePaymentMilestones,
  formatSplitPct,
  normalizePaymentSplit,
  type ProposalExportInput,
} from "@/lib/ai/proposal-export";
import { PERSONAL_WEBSITE_URL } from "@/lib/contact";
import { formatProjectValue } from "@/lib/projects/form-state";
import { cn } from "@/lib/utils";

export type ProposalPreviewModalProps = {
  proposal: ProposalExportInput;
  isSample: boolean;
  showCustomizeCta: boolean;
  isZh: boolean;
  copied: boolean;
  onCopy: () => void;
  onDownload: () => void;
  onClose: () => void;
};

/** 正式商业报价单（Statement of Work & Proposal）预览与打印模态框。 */
export function ProposalPreviewModal({
  proposal,
  isSample,
  showCustomizeCta,
  isZh,
  copied,
  onCopy,
  onDownload,
  onClose,
}: ProposalPreviewModalProps) {
  const { messages } = useLocale();
  const budget =
    typeof proposal.project.value === "number"
      ? proposal.project.value
      : Number(String(proposal.project.value).replaceAll(",", "").trim()) || 0;
  const split = normalizePaymentSplit(proposal.paymentSplit);
  const milestones = computePaymentMilestones(budget, split);
  const kickoffLabel = formatSplitPct(split.kickoffPct);
  const midpointLabel = formatSplitPct(split.midpointPct);
  const launchLabel = formatSplitPct(split.launchPct);
  const splitLabel =
    split.midpointPct > 0
      ? `${kickoffLabel}% / ${midpointLabel}% / ${launchLabel}%`
      : `${kickoffLabel}% / ${launchLabel}%`;

  const paymentItems = [
    ...(split.kickoffPct > 0
      ? [
          {
            id: "kickoff",
            label: isZh ? `启动款 (${kickoffLabel}%)` : `Kickoff Deposit (${kickoffLabel}%)`,
            amount: milestones.kickoff,
          },
        ]
      : []),
    ...(split.midpointPct > 0
      ? [
          {
            id: "midpoint",
            label: isZh ? `中期验收款 (${midpointLabel}%)` : `Midpoint Review (${midpointLabel}%)`,
            amount: milestones.midpoint,
          },
        ]
      : []),
    ...(split.launchPct > 0
      ? [
          {
            id: "launch",
            label: isZh ? `上线交付尾款 (${launchLabel}%)` : `Final Launch (${launchLabel}%)`,
            amount: milestones.launch,
          },
        ]
      : []),
  ];

  const pendingConfirmations = (proposal.pendingConfirmations ?? []).filter(
    (item) => item.trim().length > 0,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isZh ? "客户商业报价单预览" : "Client Commercial Proposal Preview"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-5 py-3.5 print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold">
              {isSample
                ? isZh
                  ? "可发送报价单样例预览（SOW）"
                  : "Sample Client Proposal Preview (SOW)"
                : isZh
                  ? "商业报价提案预览（SOW）"
                  : "Client Proposal & SOW Preview"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onCopy}>
              {copied ? (
                <Check className="size-3.5 text-emerald-600" />
              ) : (
                <Copy className="size-3.5" />
              )}
              {copied ? (isZh ? "已复制" : "Copied") : isZh ? "复制 MD" : "Copy MD"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={onDownload}>
              <Download className="size-3.5" />
              .md
            </Button>
            <Button type="button" size="sm" onClick={() => window.print()}>
              <Printer className="size-3.5" />
              {isZh ? "打印 / 另存为 PDF" : "Print / Save PDF"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              aria-label={isZh ? "关闭报价单预览" : "Close proposal preview"}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <div className="space-y-6 overflow-y-auto p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                {isZh ? "项目方案与商业报价单" : "Statement of Work & Commercial Proposal"}
              </p>
              <h3 className="text-2xl font-bold tracking-tight">
                {proposal.project.name || (isZh ? "未命名项目" : "Untitled Engagement")}
              </h3>
              <p className="text-sm text-muted-foreground">{proposal.summary}</p>
            </div>
            <div className="rounded-xl border bg-primary/[0.06] px-4 py-3 text-right">
              <p className="text-[11px] font-medium text-muted-foreground">
                {isZh ? "预计总报价" : "Estimated Investment"}
              </p>
              <p className="text-2xl font-bold text-primary tabular-nums">
                {formatProjectValue(budget)}
              </p>
              {proposal.validUntil ? (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                  <CalendarClock className="size-3" aria-hidden="true" />
                  {isZh
                    ? `报价有效期至 ${proposal.validUntil}`
                    : `Valid until ${proposal.validUntil}`}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="rounded-lg border p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                {isZh ? "客户方信息" : "Prepared For"}
              </p>
              <p className="mt-1 font-semibold">
                {proposal.client.name || "—"}
                {proposal.client.company ? ` · ${proposal.client.company}` : ""}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {[proposal.client.email, proposal.client.phone].filter(Boolean).join(" · ") || "—"}
              </p>
            </div>
            <div className="rounded-lg border p-3.5">
              <p className="text-xs font-medium text-muted-foreground">
                {isZh ? "预计交付周期" : "Target Delivery Window"}
              </p>
              <p className="mt-1 font-semibold tabular-nums">
                {proposal.project.startDate || messages.common.tbd} &rarr;{" "}
                {proposal.project.dueDate || messages.common.tbd}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isZh
                  ? `共 ${proposal.tasks.length} 项核心交付任务`
                  : `${proposal.tasks.length} scoped deliverable milestones`}
              </p>
            </div>
          </div>

          {proposal.scopeNotes?.trim() ? (
            <div className="space-y-1.5 rounded-lg border bg-muted/20 p-4">
              <h4 className="text-sm font-semibold">
                {isZh ? "交付范围与边界说明" : "Delivery Scope & Boundaries"}
              </h4>
              <p className="text-xs leading-6 whitespace-pre-wrap text-muted-foreground">
                {proposal.scopeNotes.trim()}
              </p>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold">
              {isZh ? "交付清单与排期" : "Scoped Deliverables & Timeline"}
            </h4>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">#</th>
                    <th className="px-3 py-2 font-medium">{isZh ? "交付内容" : "Deliverable"}</th>
                    <th className="px-3 py-2 font-medium">{isZh ? "优先级" : "Priority"}</th>
                    <th className="px-3 py-2 text-right font-medium">
                      {isZh ? "预计完成" : "Target Date"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {proposal.tasks.map((task, idx) => (
                    <tr key={`${task.title}-${idx}`}>
                      <td className="px-3 py-2 text-muted-foreground tabular-nums">{idx + 1}</td>
                      <td className="px-3 py-2 font-medium">{task.title}</td>
                      <td className="px-3 py-2">{messages.taskPriority[task.priority]}</td>
                      <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                        {task.dueDate || messages.common.tbd}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold">
              {isZh
                ? `建议付款里程碑（${splitLabel}）`
                : `Suggested Payment Schedule (${splitLabel})`}
            </h4>
            <div
              className={cn(
                "grid gap-3",
                paymentItems.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3",
              )}
            >
              {paymentItems.map((item, idx) => (
                <div key={item.id} className="rounded-lg border p-3">
                  <p className="text-[11px] text-muted-foreground">
                    {idx + 1}. {item.label}
                  </p>
                  <p className="mt-1 text-base font-semibold tabular-nums">
                    {formatProjectValue(item.amount)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {pendingConfirmations.length > 0 ? (
            <div className="rounded-lg border border-amber-500/35 bg-amber-500/[0.06] p-3.5 text-xs">
              <p className="font-semibold text-amber-800 dark:text-amber-300">
                {isZh ? "签约前待确认项" : "Open Items to Confirm Before Sign-Off"}
              </p>
              <ul className="mt-1.5 space-y-1 text-muted-foreground">
                {pendingConfirmations.map((item, i) => (
                  <li key={i}>&#9744; {item}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid gap-4 text-xs sm:grid-cols-2">
            <div className="rounded-lg border p-3.5">
              <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                {isZh ? "范围假设" : "Scope Assumptions"}
              </p>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {proposal.assumptions.length > 0 ? (
                  proposal.assumptions.map((item, i) => <li key={i}>&bull; {item}</li>)
                ) : (
                  <li>
                    &bull;{" "}
                    {isZh ? "按以上交付清单范围执行。" : "Scoped strictly to deliverables above."}
                  </li>
                )}
              </ul>
            </div>
            <div className="rounded-lg border p-3.5">
              <p className="font-semibold text-amber-700 dark:text-amber-300">
                {isZh ? "商业与交付风险提示" : "Commercial & Delivery Risks"}
              </p>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {proposal.risks.length > 0 ? (
                  proposal.risks.map((item, i) => <li key={i}>&bull; {item}</li>)
                ) : (
                  <li>
                    &bull; {isZh ? "暂未发现重大商业风险。" : "No major commercial risks detected."}
                  </li>
                )}
              </ul>
            </div>
          </div>

          {showCustomizeCta ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/[0.05] p-4 print:hidden">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold">
                  {isZh
                    ? "想要按你的报价格式与内部流程定制？"
                    : "Need this proposal workflow tailored to your team?"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isZh
                    ? "支持定制报价模板、AI 需求拆解与自动建项，直接联系沟通需求。"
                    : "Custom AI intake, proposal templates, and CRM automation built to your specs."}
                </p>
              </div>
              <a
                href={PERSONAL_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "sm" })}
              >
                {isZh ? "用我的流程定制" : "Customize for My Workflow"}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
