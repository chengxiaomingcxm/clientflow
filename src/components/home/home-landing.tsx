"use client";

import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CheckSquare,
  CreditCard,
  ExternalLink,
  FolderKanban,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";

import { useLocale } from "@/components/i18n/locale-provider";
import { LocaleToggle } from "@/components/i18n/locale-toggle";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PERSONAL_WEBSITE_URL, UPWORK_PROFILE_URL } from "@/lib/contact";
import { cn } from "@/lib/utils";

const HIGHLIGHT_META = [
  {
    icon: Sparkles,
    accent: "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300",
    tagEn: "AI Workflow",
    tagZh: "AI 立项",
  },
  {
    icon: Users,
    accent: "bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300",
    tagEn: "CRM Directory",
    tagZh: "客户管理",
  },
  {
    icon: FolderKanban,
    accent: "bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300",
    tagEn: "Projects & Budgets",
    tagZh: "项目与预算",
  },
  {
    icon: CheckSquare,
    accent: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300",
    tagEn: "Live Progress",
    tagZh: "任务联动",
  },
  {
    icon: BarChart3,
    accent: "bg-amber-500/10 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300",
    tagEn: "Revenue Analytics",
    tagZh: "营收看板",
  },
  {
    icon: ShieldCheck,
    accent: "bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300",
    tagEn: "Multi-Tenant RLS",
    tagZh: "多租户隔离",
  },
] as const;

const ENGINEERING_PILLARS = [
  {
    label: "Next.js 16 · React 19",
    detailEn: "App Router & Server Actions",
    detailZh: "App Router 与服务端动作",
  },
  { label: "PostgreSQL RLS", detailEn: "Composite Tenant FKs", detailZh: "行级安全与复合租户外键" },
  {
    label: "Structured AI + BYOK",
    detailEn: "Zod Guard & SSRF Shield",
    detailZh: "结构化输出与安全护栏",
  },
  {
    label: "Stripe + 4-Role RBAC",
    detailEn: "Idempotent Webhooks",
    detailZh: "幂等订阅回调与权限矩阵",
  },
] as const;

const PREVIEW_BARS = [
  { month: "Jul", revenue: 42, pipeline: 68 },
  { month: "Aug", revenue: 55, pipeline: 74 },
  { month: "Sep", revenue: 48, pipeline: 80 },
  { month: "Oct", revenue: 72, pipeline: 88 },
  { month: "Nov", revenue: 64, pipeline: 92 },
  { month: "Dec", revenue: 88, pipeline: 100 },
] as const;

/** 商业级公开首页 Landing Page（支持中英双语、暗黑模式、高保真产品预览与定制开发转化入口）。 */
export function HomeLanding() {
  const { locale, messages } = useLocale();
  const isZh = locale === "zh";

  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip">
      {/* 顶部柔和科技光晕背景 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,oklch(0.55_0.2_264_/_0.14),transparent)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,oklch(0.64_0.195_264_/_0.22),transparent)]"
      />

      {/* 吸顶商业导航栏 */}
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-base font-semibold tracking-tight"
          >
            <span
              aria-hidden="true"
              className="flex size-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground shadow-sm"
            >
              CF
            </span>
            <span>ClientFlow</span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <LocaleToggle />
            <Link href="/login" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
              {messages.common.signIn}
            </Link>
            <Link href="/demo" className={cn(buttonVariants({ size: "sm" }))}>
              {messages.common.tryLiveDemo}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-4 py-12 sm:px-6 md:gap-24 md:py-16">
        {/* Hero 主视觉区 */}
        <section className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/8 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="size-3.5" aria-hidden="true" />
              <span>{messages.home.eyebrow}</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">ClientFlow</h1>
              <p className="text-xl font-medium tracking-tight text-foreground/90 sm:text-2xl">
                {isZh
                  ? "把零散客户需求，一键转化为结构化项目、任务排期与实时营收看板。"
                  : "Turn raw client briefs into structured projects, prioritized tasks & live revenue."}
              </p>
              <p className="max-w-xl text-base leading-7 text-muted-foreground">
                {messages.home.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/demo" className={cn(buttonVariants({ size: "lg" }), "shadow-sm")}>
                <Sparkles className="size-4" aria-hidden="true" />
                {isZh ? "立即体验交互式 Demo" : "Launch interactive demo"}
              </Link>
              <Link
                href="/register"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
              >
                {messages.common.createAccount}
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  className="size-3.5 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                {isZh ? "免注册零门槛沙盒 + BYOK" : "No sign-up sandbox + BYOK"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="size-3.5 text-primary" aria-hidden="true" />
                {isZh ? "PostgreSQL 行级多租户隔离" : "PostgreSQL RLS multi-tenant"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CreditCard className="size-3.5 text-primary" aria-hidden="true" />
                {isZh ? "内置 Stripe 订阅与 RBAC" : "Stripe billing & 4-role RBAC"}
              </span>
            </div>
          </div>

          {/* 高保真交互工作台预览窗口 */}
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute -inset-2 -z-10 rounded-2xl bg-gradient-to-tr from-primary/20 via-indigo-400/10 to-emerald-400/15 blur-xl"
            />
            <div className="overflow-hidden rounded-2xl border bg-card shadow-xl ring-1 ring-foreground/5">
              {/* 模拟浏览器窗口顶栏 */}
              <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2.5">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="size-2.5 rounded-full bg-rose-400/80" />
                  <span className="size-2.5 rounded-full bg-amber-400/80" />
                  <span className="size-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <span className="rounded-md border bg-background px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                  clientflow.chengxiaoming.dev/demo
                </span>
                <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                  Live
                </span>
              </div>

              {/* 模拟工作台主体 */}
              <div className="space-y-4 p-4 sm:p-5">
                {/* 上半部分：AI 需求拆解卡片 */}
                <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      {isZh ? "AI 需求立项引擎" : "AI Brief-to-Project Proposal"}
                    </span>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                      {isZh ? "已提取 4 项交付任务" : "4 deliverables extracted"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium">
                    Q1 Marketing Site &amp; Pricing Page Redesign
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>Vertex Analytics</span>
                    <span>&middot;</span>
                    <span className="font-semibold text-foreground tabular-nums">$12,500</span>
                    <span>&middot;</span>
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="size-3" aria-hidden="true" />
                      {isZh ? "1 条商业风险预警" : "1 scope risk flagged"}
                    </span>
                  </div>
                </div>

                {/* 中间部分：双 KPI 指标卡 */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border bg-background p-3">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {isZh ? "已确认营收" : "Confirmed revenue"}
                    </p>
                    <p className="mt-1 text-lg font-semibold tabular-nums">$14,200</p>
                    <p className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                      +18.4% {isZh ? "环比增长" : "vs last month"}
                    </p>
                  </div>
                  <div className="rounded-xl border bg-background p-3">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {isZh ? "在途项目管线" : "Active pipeline"}
                    </p>
                    <p className="mt-1 text-lg font-semibold tabular-nums">$41,600</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {isZh ? "含 AI 新立项方案" : "Includes AI proposal"}
                    </p>
                  </div>
                </div>

                {/* 下半部分：营收趋势迷你柱图 */}
                <div className="rounded-xl border bg-background p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">
                      {isZh ? "近 6 个月营收与管线趋势" : "6-month revenue & pipeline"}
                    </span>
                    <span className="text-[11px] text-muted-foreground">USD</span>
                  </div>
                  <div className="mt-3 grid h-20 grid-cols-6 items-end gap-2.5">
                    {PREVIEW_BARS.map((bar) => (
                      <div
                        key={bar.month}
                        className="flex h-full flex-col items-center justify-end gap-1"
                      >
                        <div className="flex h-14 w-full items-end justify-center gap-1">
                          <span
                            className="w-2.5 rounded-t bg-primary/25 dark:bg-primary/30"
                            style={{ height: `${bar.pipeline}%` }}
                          />
                          <span
                            className="w-2.5 rounded-t bg-primary"
                            style={{ height: `${bar.revenue}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground">{bar.month}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 工程能力信任背书条 */}
        <section
          aria-label={isZh ? "核心工程架构亮点" : "Production engineering pillars"}
          className="grid gap-3 rounded-2xl border bg-card/70 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {ENGINEERING_PILLARS.map((pillar) => (
            <div key={pillar.label} className="rounded-xl px-3 py-2">
              <p className="text-sm font-semibold tracking-tight">{pillar.label}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isZh ? pillar.detailZh : pillar.detailEn}
              </p>
            </div>
          ))}
        </section>

        {/* 核心能力 Bento Grid（保留 messages.home.cardTitle 作为主 h2，highlights 作为 6 条 listitem） */}
        <section className="space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {messages.home.cardTitle}
            </h2>
            <p className="text-base text-muted-foreground">{messages.home.cardDescription}</p>
          </div>

          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {messages.home.highlights.map((item, index) => {
              const meta = HIGHLIGHT_META[index % HIGHLIGHT_META.length];
              const Icon = meta.icon;
              return (
                <li key={item}>
                  <Card className="h-full transition-shadow hover:shadow-md">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "inline-flex size-9 items-center justify-center rounded-lg",
                            meta.accent,
                          )}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="rounded-full border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {isZh ? meta.tagZh : meta.tagEn}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-6 text-foreground/90">{item}</p>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>

        {/* 面向潜在客户/雇主的定制开发转化卡片 */}
        <section>
          <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/[0.06] via-card to-card">
            <CardHeader>
              <CardTitle className="text-xl sm:text-2xl">
                {isZh
                  ? "需要定制类似的 AI 工作流、多租户 SaaS MVP 或内部管理系统？"
                  : "Need a custom AI workflow, multi-tenant SaaS MVP, or internal CRM?"}
              </CardTitle>
              <CardDescription className="max-w-2xl text-sm leading-6">
                {isZh
                  ? "ClientFlow 展示了完整的生产级全栈架构：结构化大模型输出 + 人工审核工作台、PostgreSQL RLS 多租户隔离、Stripe 订阅计费与 313+ 自动化测试。欢迎直接体验 Demo 或沟通你的产品需求。"
                  : "ClientFlow is built as a production-grade blueprint combining structured LLM workflows, human-in-the-loop review, PostgreSQL RLS tenant isolation, Stripe subscriptions, and 313+ automated tests."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <Link href="/demo" className={buttonVariants()}>
                {isZh ? "30 秒体验完整 Demo" : "Explore the 30-second live demo"}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <a
                href={PERSONAL_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline" })}
              >
                {isZh ? "用我的流程定制" : "Customize for My Workflow"}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
              <a
                href={UPWORK_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline" })}
              >
                {isZh ? "在 Upwork 联系定制开发" : "Hire me on Upwork"}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t py-6">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:px-6">
          <p>
            ClientFlow &middot;{" "}
            {isZh
              ? "AI 驱动的多租户 CRM 与项目工作台"
              : "AI-Assisted Multi-Tenant CRM & Project Workspace"}
          </p>
          <div className="flex items-center gap-4">
            <Link href="/demo" className="hover:text-foreground">
              {isZh ? "在线演示" : "Live Demo"}
            </Link>
            <Link href="/login" className="hover:text-foreground">
              {isZh ? "工作台入口" : "Workspace Login"}
            </Link>
            <a
              href={UPWORK_PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground"
            >
              Upwork
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
