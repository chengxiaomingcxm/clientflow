import type { Locale } from "@/lib/i18n/messages";
import { formatProjectValue } from "@/lib/projects/form-state";
import type { TaskPriority } from "@/types/database";

/**
 * AI 立项草案商业报价单（Statement of Work & Commercial Proposal）导出工具。
 *
 * 将用户人工审核并编辑后的结构化立项方案，一键格式化为可直接发送给客户或导入 Notion / Upwork 的
 * Markdown 报价提案，并自动按 40% / 30% / 30% 拆分建议付款里程碑。
 */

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
};

const PRIORITY_LABELS: Record<Locale, Record<TaskPriority, string>> = {
  en: { high: "High", medium: "Medium", low: "Low" },
  zh: { high: "高", medium: "中", low: "低" },
};

function parseBudget(raw: string | number): number {
  const num = typeof raw === "number" ? raw : Number(String(raw).replaceAll(",", "").trim());
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

/** 计算建议的三期付款里程碑（40% 启动 / 30% 中期验收 / 30% 交付上线）。 */
export function computePaymentMilestones(totalAmount: number): {
  kickoff: number;
  midpoint: number;
  launch: number;
} {
  const totalCents = Math.round(Math.max(0, totalAmount) * 100);
  const kickoffCents = Math.round(totalCents * 0.4);
  const midpointCents = Math.round(totalCents * 0.3);
  const launchCents = totalCents - kickoffCents - midpointCents;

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

/** 根据当前审核草案生成可直接发给客户的商业报价提案（Markdown 格式）。 */
export function buildProposalMarkdown(input: ProposalExportInput, locale: Locale): string {
  const budget = parseBudget(input.project.value);
  const milestones = computePaymentMilestones(budget);
  const clientLine = [input.client.name, input.client.company].filter(Boolean).join(" · ");
  const contactLine = [input.client.email, input.client.phone].filter(Boolean).join(" | ");
  const timeline =
    input.project.startDate && input.project.dueDate
      ? `${input.project.startDate} → ${input.project.dueDate}`
      : input.project.dueDate || "TBD";

  if (locale === "zh") {
    const taskRows = input.tasks
      .map(
        (task, index) =>
          `| ${index + 1} | ${task.title || "待定交付项"} | ${PRIORITY_LABELS.zh[task.priority]} | ${task.dueDate || "待定"} |`,
      )
      .join("\n");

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
      "",
      "## 2. 交付里程碑与工作清单",
      "",
      "| # | 交付内容 | 优先级 | 预计完成日期 |",
      "| - | --- | --- | --- |",
      taskRows,
      "",
      "## 3. 建议付款节点",
      "",
      `- **启动款（40%）**：${formatProjectValue(milestones.kickoff)} — 方案确认与项目启动`,
      `- **中期验收款（30%）**：${formatProjectValue(milestones.midpoint)} — 核心功能可交互演示验收`,
      `- **尾款（30%）**：${formatProjectValue(milestones.launch)} — 全量交付与生产部署上线`,
      "",
      "## 4. 范围假设（Scope Assumptions）",
      "",
      assumptionList,
      "",
      "## 5. 商业与交付风险提示（Risks & Safeguards）",
      "",
      riskList,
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
    "",
    "## 2. Deliverables & Milestones",
    "",
    "| # | Deliverable | Priority | Target Date |",
    "| - | --- | --- | --- |",
    taskRows,
    "",
    "## 3. Suggested Payment Schedule",
    "",
    `- **Kickoff Deposit (40%)**: ${formatProjectValue(milestones.kickoff)} — Scope sign-off & project kickoff`,
    `- **Midpoint Review (30%)**: ${formatProjectValue(milestones.midpoint)} — Staging review of core deliverables`,
    `- **Final Delivery (30%)**: ${formatProjectValue(milestones.launch)} — Production handoff & launch sign-off`,
    "",
    "## 4. Scope Assumptions",
    "",
    assumptionList,
    "",
    "## 5. Commercial & Delivery Risks",
    "",
    riskList,
    "",
    "---",
    "_Prepared with ClientFlow · Reply to approve scope and lock in the kickoff date._",
  ].join("\n");
}
