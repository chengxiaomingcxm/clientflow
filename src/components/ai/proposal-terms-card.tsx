"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { DraftFieldSource } from "@/lib/ai/draft-review";
import { formatSplitPct, PAYMENT_SPLIT_PRESETS, type PaymentSplit } from "@/lib/ai/proposal-export";
import { cn } from "@/lib/utils";

import { DraftSourceBadge } from "./draft-source-badge";

export type ProposalTermsCardProps = {
  isZh: boolean;
  paymentSplit: PaymentSplit;
  paymentSplitCheck: { valid: boolean; total: number };
  validUntil: string;
  scopeNotes: string;
  scopeSource?: DraftFieldSource;
  onChangePaymentSplit: (next: PaymentSplit) => void;
  onChangeValidUntil: (next: string) => void;
  onChangeScopeNotes: (next: string) => void;
};

/**
 * 可编辑报价单商业条款卡片（付款比例预设/小数自定义、报价有效期、交付范围与边界说明）。
 */
export function ProposalTermsCard({
  isZh,
  paymentSplit,
  paymentSplitCheck,
  validUntil,
  scopeNotes,
  scopeSource,
  onChangePaymentSplit,
  onChangeValidUntil,
  onChangeScopeNotes,
}: ProposalTermsCardProps) {
  function parsePctInput(raw: string): number {
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.round(num * 100) / 100;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>
              <h3>{isZh ? "报价单条款与付款节点" : "Commercial Proposal Terms"}</h3>
            </CardTitle>
            <CardDescription>
              {isZh
                ? "调整付款比例（支持最多两位小数）、报价有效期与交付范围，导出 Markdown 或打印 PDF 时会实时同步。"
                : "Customize payment split (supports up to 2 decimals), quote validity, and delivery boundaries before exporting or printing."}
            </CardDescription>
          </div>
          {scopeSource ? <DraftSourceBadge source={scopeSource} isZh={isZh} /> : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>{isZh ? "付款比例预设" : "Payment split presets"}</Label>
            <span
              className={cn(
                "text-xs font-medium tabular-nums",
                paymentSplitCheck.valid
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-destructive",
              )}
            >
              {isZh
                ? `当前合计：${formatSplitPct(paymentSplitCheck.total)}%${paymentSplitCheck.valid ? "" : "（需等于 100%）"}`
                : `Total: ${formatSplitPct(paymentSplitCheck.total)}%${paymentSplitCheck.valid ? "" : " (must equal 100%)"}`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PAYMENT_SPLIT_PRESETS.map((preset) => {
              const isActive =
                paymentSplit.kickoffPct === preset.split.kickoffPct &&
                paymentSplit.midpointPct === preset.split.midpointPct &&
                paymentSplit.launchPct === preset.split.launchPct;
              return (
                <Button
                  key={preset.id}
                  type="button"
                  size="sm"
                  variant={isActive ? "default" : "outline"}
                  onClick={() => onChangePaymentSplit({ ...preset.split })}
                >
                  {isZh ? preset.labelZh : preset.labelEn}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="ai-split-kickoff">{isZh ? "启动款 (%)" : "Kickoff (%)"}</Label>
            <Input
              id="ai-split-kickoff"
              type="number"
              step="0.1"
              min={0}
              max={100}
              value={paymentSplit.kickoffPct}
              onChange={(event) =>
                onChangePaymentSplit({
                  ...paymentSplit,
                  kickoffPct: parsePctInput(event.target.value),
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ai-split-midpoint">{isZh ? "中期验收款 (%)" : "Midpoint (%)"}</Label>
            <Input
              id="ai-split-midpoint"
              type="number"
              step="0.1"
              min={0}
              max={100}
              value={paymentSplit.midpointPct}
              onChange={(event) =>
                onChangePaymentSplit({
                  ...paymentSplit,
                  midpointPct: parsePctInput(event.target.value),
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ai-split-launch">{isZh ? "交付尾款 (%)" : "Launch (%)"}</Label>
            <Input
              id="ai-split-launch"
              type="number"
              step="0.1"
              min={0}
              max={100}
              value={paymentSplit.launchPct}
              onChange={(event) =>
                onChangePaymentSplit({
                  ...paymentSplit,
                  launchPct: parsePctInput(event.target.value),
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ai-quote-valid-until">
              {isZh ? "报价有效期至" : "Quote Valid Until"}
            </Label>
            <Input
              id="ai-quote-valid-until"
              type="date"
              value={validUntil}
              onChange={(event) => onChangeValidUntil(event.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ai-scope-notes">
            {isZh
              ? "交付范围与边界说明（将写入报价单）"
              : "Delivery Scope & Boundaries (included in proposal)"}
          </Label>
          <Textarea
            id="ai-scope-notes"
            rows={3}
            value={scopeNotes}
            onChange={(event) => onChangeScopeNotes(event.target.value)}
            placeholder={
              isZh
                ? "明确本次包含的模块、修改轮次以及不包含的第三方费用或额外需求..."
                : "Clarify what is included, revision rounds, and any explicit exclusions..."
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}
