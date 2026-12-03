"use client";

import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  CreditCard,
  Lock,
  Sparkles,
} from "lucide-react";
import { useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type GuidedTourProgress = {
  triedAiIntake: boolean;
  triedRbacGuard: boolean;
  triedPlanLimit: boolean;
};

/**
 * 30 秒交互式产品体验引导卡片（把 AI 立项、RBAC 只读拦截、Stripe 配额体验直接呈现在访客眼前）。
 */
export function DemoGuidedTour({
  progress,
  onStartAiIntake,
  onStartRbacTour,
  onStartBillingTour,
}: {
  progress: GuidedTourProgress;
  onStartAiIntake: () => void;
  onStartRbacTour: () => void;
  onStartBillingTour: () => void;
}) {
  const { locale } = useLocale();
  const isZh = locale === "zh";
  const [collapsed, setCollapsed] = useState(false);

  const completedCount =
    Number(progress.triedAiIntake) +
    Number(progress.triedRbacGuard) +
    Number(progress.triedPlanLimit);

  const steps = [
    {
      id: "ai",
      done: progress.triedAiIntake,
      icon: Sparkles,
      title: isZh ? "1. AI 拆解客户需求并导出报价单" : "1. Turn a raw brief into tasks & SOW",
      desc: isZh
        ? "粘贴邮件生成预算、风险与任务，并一键写入看板。"
        : "Extract client, estimate, risks & deliverables with one click.",
      cta: isZh ? "体验需求拆解" : "Try brief extraction",
      onClick: onStartAiIntake,
    },
    {
      id: "rbac",
      done: progress.triedRbacGuard,
      icon: Lock,
      title: isZh ? "2. 切换 Viewer 验证 RBAC 权限拦截" : "2. Test live RBAC role enforcement",
      desc: isZh
        ? "实时切换只读角色，查看任务、团队与账单自动锁死。"
        : "Switch to Viewer to see task mutations and billing lock live.",
      cta: isZh ? "体验只读锁死" : "Try Viewer Mode",
      onClick: onStartRbacTour,
    },
    {
      id: "billing",
      done: progress.triedPlanLimit,
      icon: CreditCard,
      title: isZh
        ? "3. 验证 Free 套餐配额与 Stripe 升级"
        : "3. Trigger Free quota & Stripe upgrade",
      desc: isZh
        ? "切到 Free 套餐感受配额上限，并模拟订阅升级发票同步。"
        : "Switch plans to inspect seat/client caps and synced invoices.",
      cta: isZh ? "体验订阅计费" : "Explore Billing",
      onClick: onStartBillingTour,
    },
  ] as const;

  return (
    <section
      aria-label={isZh ? "30 秒产品体验指南" : "30-second interactive product tour"}
      className="rounded-xl border border-primary/20 bg-gradient-to-r from-primary/[0.05] via-card to-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex size-7 items-center justify-center rounded-lg bg-primary/12 text-primary">
            <Compass className="size-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">
                {isZh ? "30 秒交互体验清单" : "30-Second Guided Tour"}
              </h2>
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                {completedCount}/3 {isZh ? "已完成" : "done"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {isZh
                ? "按顺序点完这 3 项，快速体验 ClientFlow 最核心的商业与架构亮点。"
                : "Click through these 3 live scenarios to verify AI workflows, RBAC guards, and Stripe entitlements."}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((prev) => !prev)}
        >
          {collapsed ? (
            <>
              {isZh ? "展开引导" : "Show guide"}
              <ChevronDown className="size-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              {isZh ? "收起" : "Hide"}
              <ChevronUp className="size-3.5" aria-hidden="true" />
            </>
          )}
        </Button>
      </div>

      {!collapsed ? (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.id}
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-lg border bg-background/90 p-3.5 transition-colors",
                  step.done && "border-emerald-500/35 bg-emerald-500/[0.04]",
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      {step.title}
                    </span>
                    {step.done ? (
                      <CheckCircle2
                        className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{step.desc}</p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant={step.done ? "outline" : "secondary"}
                  className="w-full justify-center"
                  onClick={step.onClick}
                >
                  {step.done ? (isZh ? "再次体验" : "Replay step") : step.cta}
                </Button>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
