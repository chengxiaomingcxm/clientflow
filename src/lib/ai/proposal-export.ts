import type { Locale } from "@/lib/i18n/messages";
import { formatProjectValue } from "@/lib/projects/form-state";
import type { TaskPriority } from "@/types/database";

/**
 * AI 立项草案商业报价单（Statement of Work & Commercial Proposal）导出工具。
 *
 * 将用户人工审核并编辑后的结构化立项方案，一键格式化为可直接发送给客户或导入 Notion / Upwork 的
 * Markdown 报价提案，支持自定义付款比例、报价有效期、交付范围与待确认项提示。
 */

export type PaymentSplit = {
  kickoffPct: number;
  midpointPct: number;
  launchPct: number;
};

export const DEFAULT_PAYMENT_SPLIT: PaymentSplit = {
  kickoffPct: 40,
  midpointPct: 30,
  launchPct: 30,
};

export type PaymentSplitPreset = {
  id: string;
  labelEn: string;
  labelZh: string;
  split: PaymentSplit;
};

export const PAYMENT_SPLIT_PRESETS: readonly PaymentSplitPreset[] = [
  {
    id: "40-30-30",
    labelEn: "40 / 30 / 30 (Standard)",
    labelZh: "40% / 30% / 30%（标准三期）",
    split: { kickoffPct: 40, midpointPct: 30, launchPct: 30 },
  },
  {
    id: "50-0-50",
    labelEn: "50 / 50 (Kickoff & Launch)",
    labelZh: "50% / 50%（启动与上线两期）",
    split: { kickoffPct: 50, midpointPct: 0, launchPct: 50 },
  },
  {
    id: "30-40-30",
    labelEn: "30 / 40 / 30 (Milestone-heavy)",
    labelZh: "30% / 40% / 30%（重中期验收）",
    split: { kickoffPct: 30, midpointPct: 40, launchPct: 30 },
  },
];

export type ProposalExportInput = {
  summary: string;
  client: {
    name: string;
    company: string;
    email: string;
    phone: string;
  };
  project: {
    name: string;
    value: string | number;
    startDate: string;
    dueDate: string;
  };
  tasks: readonly {
    title: string;
    priority: TaskPriority;
    dueDate: string;
  }[];
  assumptions: readonly string[];
  risks: readonly string[];
  /** 可选：自定义三期付款比例（默认 40% / 30% / 30%）。 */
  paymentSplit?: PaymentSplit;
  /** 可选：报价有效期（ISO 日期 YYYY-MM-DD）。 */
  validUntil?: string;
  /** 可选：可编辑的交付范围与边界说明。 */
  scopeNotes?: string;
  /** 可选：尚未确认的关键项，提示客户在签约前明确。 */
  pendingConfirmations?: readonly string[];
};

const PRIORITY_LABELS: Record<Locale, Record<TaskPriority, string>> = {
  en: { high: "High", medium: "Medium", low: "Low" },
  zh: { high: "高", medium: "中", low: "低" },
};

function parseBudget(raw: string | number): number {
  const num = typeof raw === "number" ? raw : Number(String(raw).replaceAll(",", "").trim());
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function toBasisPoints(pct: number): number {
  return Number.isFinite(pct) ? Math.round(pct * 100) : NaN;
}

/** 将付款比例格式化为最多两位小数的干净数字字符串（如 40 -> "40"，33.3 -> "33.3"）。 */
export function formatSplitPct(pct: number): string {
  const rounded = Math.round(pct * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/** 校验三期付款比例是否均为 0-100（支持最多两位小数）且精确合计为 100%。 */
export function validatePaymentSplit(split: PaymentSplit): {
  valid: boolean;
  total: number;
} {
  const kickoffBps = toBasisPoints(split.kickoffPct);
  const midpointBps = toBasisPoints(split.midpointPct);
  const launchBps = toBasisPoints(split.launchPct);

  if (
    !Number.isFinite(kickoffBps) ||
    !Number.isFinite(midpointBps) ||
    !Number.isFinite(launchBps)
  ) {
    return { valid: false, total: 0 };
  }

  const totalBps = kickoffBps + midpointBps + launchBps;
  const inRange =
    kickoffBps >= 0 &&
    kickoffBps <= 10000 &&
    midpointBps >= 0 &&
    midpointBps <= 10000 &&
    launchBps >= 0 &&
    launchBps <= 10000;

  return {
    valid: inRange && totalBps === 10000,
    total: totalBps / 100,
  };
}

/** 规范化付款比例（保留最多两位小数，与校验精度完全一致）；不合法时回退到默认 40 / 30 / 30。 */
export function normalizePaymentSplit(split?: PaymentSplit): PaymentSplit {
  if (!split) {
    return DEFAULT_PAYMENT_SPLIT;
  }
  const check = validatePaymentSplit(split);
  if (!check.valid) {
    return DEFAULT_PAYMENT_SPLIT;
  }
  return {
    kickoffPct: Math.round(split.kickoffPct * 100) / 100,
    midpointPct: Math.round(split.midpointPct * 100) / 100,
    launchPct: Math.round(split.launchPct * 100) / 100,
  };
}

/** 生成默认报价有效期（默认在基准日后 14 天）。 */
export function buildDefaultValidUntil(referenceDate = new Date()): string {
  const copy = new Date(referenceDate.getTime());
  copy.setUTCDate(copy.getUTCDate() + 14);
  return copy.toISOString().slice(0, 10);
}

/** 计算建议付款里程碑（支持整数或最多两位小数比例，按基点精确拆分且各期金额之和严格等于总额）。 */
export function computePaymentMilestones(
  totalAmount: number,
  split: PaymentSplit = DEFAULT_PAYMENT_SPLIT,
): {
  kickoff: number;
  midpoint: number;
  launch: number;
} {
  const safeSplit = normalizePaymentSplit(split);
  const totalCents = Math.round(Math.max(0, totalAmount) * 100);
  const kickoffBps = Math.round(safeSplit.kickoffPct * 100);
  const midpointBps = Math.round(safeSplit.midpointPct * 100);
  const launchBps = Math.round(safeSplit.launchPct * 100);

  let kickoffCents = kickoffBps === 0 ? 0 : Math.round((totalCents * kickoffBps) / 10000);
  let midpointCents = midpointBps === 0 ? 0 : Math.round((totalCents * midpointBps) / 10000);
  let launchCents = launchBps === 0 ? 0 : totalCents - kickoffCents - midpointCents;

  // 将四舍五入余数归入最后一个非零期次，确保 kickoff + midpoint + launch === totalAmount
  if (launchBps === 0) {
    if (midpointBps > 0) {
      midpointCents = totalCents - kickoffCents;
    } else {
      kickoffCents = totalCents;
    }
  } else if (launchCents < 0) {
    launchCents = 0;
    midpointCents = Math.max(0, totalCents - kickoffCents);
  }

  return {
    kickoff: kickoffCents / 100,
    midpoint: midpointCents / 100,
    launch: launchCents / 100,
  };
}

/** 生成干净、安全的 Markdown 文件名。 */
export function buildProposalFilename(projectName: string): string {
  const slug = projectName
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `proposal-${slug || "clientflow-sow"}.md`;
}

/** 供访客直接预览的一键商业报价单样例（中英双语）。 */
export function getSampleProposalInput(locale: Locale): ProposalExportInput {
  if (locale === "zh") {
    return {
      summary:
        "为星河视觉设计打造新版品牌官网、客户需求预约表单及内部报价跟进看板，预计 4 周上线。",
      client: {
        name: "林晓峰",
        company: "星河视觉设计",
        email: "lin@xinghedesign.cn",
        phone: "138-0013-8821",
      },
      project: {
        name: "星河设计工作室官网与预约系统",
        value: 35000,
        startDate: "2026-12-20",
        dueDate: "2027-01-20",
      },
      tasks: [
        {
          title: "品牌首页与作品集瀑布流展示（含移动端适配）",
          priority: "high",
          dueDate: "2027-01-02",
        },
        { title: "客户在线提交需求表单与自动邮件通知", priority: "high", dueDate: "2027-01-08" },
        { title: "内部线索看板与项目报价状态跟踪", priority: "medium", dueDate: "2027-01-15" },
        {
          title: "生产环境部署、域名绑定与性能安全验收",
          priority: "medium",
          dueDate: "2027-01-20",
        },
      ],
      assumptions: [
        "品牌视觉素材与案例文案由客户方在启动后 3 个工作日内提供。",
        "包含 2 轮视觉与交互微调，超出约定范围的新功能将单独评估排期与费用。",
      ],
      risks: ["若域名备案或企业邮箱 SMTP 凭证延迟交付，可能顺延上线日期。"],
      paymentSplit: { kickoffPct: 40, midpointPct: 30, launchPct: 30 },
      validUntil: "2026-12-31",
      scopeNotes:
        "本次交付包含响应式官网前台、在线咨询预约表单、内部线索与报价状态看板以及生产部署；不含定制 ERP 对接与第三方付费插件采购费用。",
      pendingConfirmations: ["确认是否需要多语言（中/英）切换以及旧站 SEO 301 重定向清单。"],
    };
  }

  return {
    summary:
      "Redesign Vertex Analytics marketing site and interactive pricing calculator ahead of Series A launch, including Stripe handoff and Core Web Vitals sign-off.",
    client: {
      name: "Sarah Chen",
      company: "Vertex Analytics",
      email: "sarah@vertexanalytics.io",
      phone: "+1 (415) 555-0189",
    },
    project: {
      name: "Q1 Marketing Site & Pricing Page Redesign",
      value: 12500,
      startDate: "2026-12-10",
      dueDate: "2027-01-15",
    },
    tasks: [
      {
        title: "Audit conversion funnel & wireframe landing + pricing pages",
        priority: "high",
        dueDate: "2026-12-18",
      },
      {
        title: "Build responsive Next.js marketing pages & pricing calculator",
        priority: "high",
        dueDate: "2027-01-04",
      },
      {
        title: "Implement Stripe checkout handoff & analytics tracking",
        priority: "medium",
        dueDate: "2027-01-10",
      },
      {
        title: "Core Web Vitals, SEO metadata & accessibility sign-off",
        priority: "medium",
        dueDate: "2027-01-15",
      },
    ],
    assumptions: [
      "Final marketing copy and brand assets are supplied by client prior to design sprint.",
      "Includes two rounds of revision per milestone; out-of-scope additions are estimated separately.",
    ],
    risks: [
      "Holiday availability around late December may compress QA turnaround if feedback is delayed.",
    ],
    paymentSplit: { kickoffPct: 40, midpointPct: 30, launchPct: 30 },
    validUntil: "2026-12-24",
    scopeNotes:
      "Includes 6 responsive marketing pages, interactive pricing calculator, Stripe checkout handoff, and production launch. Excludes CMS migration of legacy blog posts.",
    pendingConfirmations: [
      "Confirm final list of analytics events (PostHog / GA4) before sprint 2.",
    ],
  };
}

/** 根据当前审核草案生成可直接发给客户的商业报价提案（Markdown 格式）。 */
export function buildProposalMarkdown(input: ProposalExportInput, locale: Locale): string {
  const budget = parseBudget(input.project.value);
  const split = normalizePaymentSplit(input.paymentSplit);
  const milestones = computePaymentMilestones(budget, split);
  const clientLine = [input.client.name, input.client.company].filter(Boolean).join(" · ");
  const contactLine = [input.client.email, input.client.phone].filter(Boolean).join(" | ");
  const timeline =
    input.project.startDate && input.project.dueDate
      ? `${input.project.startDate} → ${input.project.dueDate}`
      : input.project.dueDate || (locale === "zh" ? "待确认" : "TBD");
  const validUntil = input.validUntil?.trim();
  const scopeNotes = input.scopeNotes?.trim();
  const pendingConfirmations = (input.pendingConfirmations ?? []).filter(
    (item) => item.trim().length > 0,
  );

  if (locale === "zh") {
    const taskRows = input.tasks
      .map(
        (task, index) =>
          `| ${index + 1} | ${task.title || "待定交付项"} | ${PRIORITY_LABELS.zh[task.priority]} | ${task.dueDate || "待定"} |`,
      )
      .join("\n");

    const paymentLines = [
      ...(split.kickoffPct > 0
        ? [
            `- **启动款（${split.kickoffPct}%）**：${formatProjectValue(milestones.kickoff)} — 方案确认与项目启动`,
          ]
        : []),
      ...(split.midpointPct > 0
        ? [
            `- **中期验收款（${split.midpointPct}%）**：${formatProjectValue(milestones.midpoint)} — 核心功能可交互演示验收`,
          ]
        : []),
      ...(split.launchPct > 0
        ? [
            `- **尾款（${split.launchPct}%）**：${formatProjectValue(milestones.launch)} — 全量交付与生产部署上线`,
          ]
        : []),
    ];

    const assumptionList =
      input.assumptions.length > 0
        ? input.assumptions.map((item) => `- ${item}`).join("\n")
        : "- 按本方案约定范围执行，新增需求将单独评估排期与费用。";

    const riskList =
      input.risks.length > 0
        ? input.risks.map((item) => `- ${item}`).join("\n")
        : "- 暂未识别重大商业与交付风险。";

    return [
      `# 项目方案与商业报价单：${input.project.name || "未命名项目"}`,
      "",
      `> ${input.summary || "由 ClientFlow AI 需求立项引擎生成并经人工复核。"}`,
      "",
      "## 1. 客户与项目概览",
      "",
      `- **客户方**：${clientLine || "待确认"}`,
      ...(contactLine ? [`- **联系方式**：${contactLine}`] : []),
      `- **预计交付周期**：${timeline}`,
      `- **报价总额**：**${formatProjectValue(budget)}**`,
      ...(validUntil ? [`- **报价有效期**：至 ${validUntil}`] : []),
      "",
      ...(scopeNotes
        ? ["## 2. 交付范围与边界说明", "", scopeNotes, "", "## 3. 交付里程碑与工作清单"]
        : ["## 2. 交付里程碑与工作清单"]),
      "",
      "| # | 交付内容 | 优先级 | 预计完成日期 |",
      "| - | --- | --- | --- |",
      taskRows,
      "",
      `## ${scopeNotes ? "4" : "3"}. 建议付款节点`,
      "",
      ...paymentLines,
      "",
      `## ${scopeNotes ? "5" : "4"}. 范围假设（Scope Assumptions）`,
      "",
      assumptionList,
      "",
      `## ${scopeNotes ? "6" : "5"}. 商业与交付风险提示（Risks & Safeguards）`,
      "",
      riskList,
      ...(pendingConfirmations.length > 0
        ? [
            "",
            `## ${scopeNotes ? "7" : "6"}. 签约前待确认项`,
            "",
            ...pendingConfirmations.map((item) => `- [ ] ${item}`),
          ]
        : []),
      "",
      "---",
      "_由 ClientFlow 生成 · 如确认本方案范围与排期，请回复确认后即可启动排期。_",
    ].join("\n");
  }

  const taskRows = input.tasks
    .map(
      (task, index) =>
        `| ${index + 1} | ${task.title || "TBD Deliverable"} | ${PRIORITY_LABELS.en[task.priority]} | ${task.dueDate || "TBD"} |`,
    )
    .join("\n");

  const paymentLines = [
    ...(split.kickoffPct > 0
      ? [
          `- **Kickoff Deposit (${split.kickoffPct}%)**: ${formatProjectValue(milestones.kickoff)} — Scope sign-off & project kickoff`,
        ]
      : []),
    ...(split.midpointPct > 0
      ? [
          `- **Midpoint Review (${split.midpointPct}%)**: ${formatProjectValue(milestones.midpoint)} — Staging review of core deliverables`,
        ]
      : []),
    ...(split.launchPct > 0
      ? [
          `- **Final Delivery (${split.launchPct}%)**: ${formatProjectValue(milestones.launch)} — Production handoff & launch sign-off`,
        ]
      : []),
  ];

  const assumptionList =
    input.assumptions.length > 0
      ? input.assumptions.map((item) => `- ${item}`).join("\n")
      : "- Scope covers the deliverables listed above; additional requests will be estimated separately.";

  const riskList =
    input.risks.length > 0
      ? input.risks.map((item) => `- ${item}`).join("\n")
      : "- No major commercial or delivery risks flagged.";

  return [
    `# Statement of Work & Proposal: ${input.project.name || "Untitled Engagement"}`,
    "",
    `> ${input.summary || "Generated via ClientFlow AI Intake and reviewed prior to delivery."}`,
    "",
    "## 1. Engagement Overview",
    "",
    `- **Prepared for**: ${clientLine || "TBD"}`,
    ...(contactLine ? [`- **Contact**: ${contactLine}`] : []),
    `- **Target Timeline**: ${timeline}`,
    `- **Estimated Investment**: **${formatProjectValue(budget)}**`,
    ...(validUntil ? [`- **Proposal Valid Until**: ${validUntil}`] : []),
    "",
    ...(scopeNotes
      ? ["## 2. Delivery Scope & Boundaries", "", scopeNotes, "", "## 3. Deliverables & Milestones"]
      : ["## 2. Deliverables & Milestones"]),
    "",
    "| # | Deliverable | Priority | Target Date |",
    "| - | --- | --- | --- |",
    taskRows,
    "",
    `## ${scopeNotes ? "4" : "3"}. Suggested Payment Schedule`,
    "",
    ...paymentLines,
    "",
    `## ${scopeNotes ? "5" : "4"}. Scope Assumptions`,
    "",
    assumptionList,
    "",
    `## ${scopeNotes ? "6" : "5"}. Commercial & Delivery Risks`,
    "",
    riskList,
    ...(pendingConfirmations.length > 0
      ? [
          "",
          `## ${scopeNotes ? "7" : "6"}. Open Items to Confirm`,
          "",
          ...pendingConfirmations.map((item) => `- [ ] ${item}`),
        ]
      : []),
    "",
    "---",
    "_Prepared with ClientFlow · Reply to approve scope and lock in the kickoff date._",
  ].join("\n");
}
