/**
 * AI 立项草稿复核辅助分析器。
 *
 * 比对原始客户需求文本与当前 AI 草稿，明确区分：
 *  - `client_brief`：原始需求中已明确提及的事实；
 *  - `ai_suggested`：原始需求未写明、由 AI 推断补全的建议值；
 *  - `pending_confirmation`：缺失或待进一步确认的关键商业项（预算、排期、范围、联系方式）。
 */

export type DraftFieldSource = "client_brief" | "ai_suggested" | "pending_confirmation";

export type PendingConfirmationField = "budget" | "timeline" | "scope" | "contact";

export type PendingConfirmationItem = {
  id: string;
  field: PendingConfirmationField;
  labelZh: string;
  labelEn: string;
  detailZh: string;
  detailEn: string;
};

export type DraftReviewInput = {
  existingClientId: string;
  client: {
    name: string;
    email: string;
    phone: string;
  };
  project: {
    value: string | number;
    startDate: string;
    dueDate: string;
    description: string;
  };
  scopeNotes: string;
  tasksCount: number;
};

export type DraftReviewSummary = {
  sources: {
    budget: DraftFieldSource;
    timeline: DraftFieldSource;
    scope: DraftFieldSource;
    contact: DraftFieldSource;
  };
  pendingItems: PendingConfirmationItem[];
};

const BUDGET_MENTION_PATTERN =
  /(\$\s?\d|¥\s?\d|￥\s?\d|\d+(?:\.\d+)?\s*(?:k|K|万|元|美元|usd|rmb|cny|eur)|budget|预算|报价|费用)/i;

const TIMELINE_MENTION_PATTERN =
  /(202\d[-/年.]\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|\d+\s*(?:weeks?|months?|days?|周|个月|天)|deadline|before\s+\d|by\s+\d|之前|上线|排期|工期|月底|季度|Q[1-4])/i;

const SCOPE_MENTION_PATTERN =
  /(deliverables?|scope|features?|requirements?|需求|交付|功能|模块|页面|系统|看板|表单|\n\s*[-*•\d]+[.)、\s])/i;

function parsePositiveBudget(raw: string | number): number {
  const num = typeof raw === "number" ? raw : Number(String(raw).replaceAll(",", "").trim());
  return Number.isFinite(num) && num > 0 ? num : 0;
}

/** 分析原始需求与草稿之间的信息来源与待确认项。 */
export function analyzeDraftReview(rawBrief: string, draft: DraftReviewInput): DraftReviewSummary {
  const brief = rawBrief.trim();
  const pendingItems: PendingConfirmationItem[] = [];

  // 1. 预算检查
  const budgetAmount = parsePositiveBudget(draft.project.value);
  const briefMentionsBudget = BUDGET_MENTION_PATTERN.test(brief);
  let budgetSource: DraftFieldSource;
  if (budgetAmount <= 0) {
    budgetSource = "pending_confirmation";
    pendingItems.push({
      id: "budget-missing",
      field: "budget",
      labelZh: "预算金额待确认",
      labelEn: "Budget to confirm",
      detailZh: "当前预算为空或 0，建议与客户明确预算区间或填入参考报价后再导出。",
      detailEn:
        "Estimated budget is missing or $0. Confirm a budget range before sending the quote.",
    });
  } else if (!briefMentionsBudget) {
    budgetSource = "ai_suggested";
    pendingItems.push({
      id: "budget-suggested",
      field: "budget",
      labelZh: "预算为 AI 估算，待客户确认",
      labelEn: "Budget is AI-estimated (confirm with client)",
      detailZh: "原始需求未写明预算，当前金额为 AI 估算值，发出报价前请核对人天单价。",
      detailEn: "Original brief did not specify a budget; verify this AI estimate before sending.",
    });
  } else {
    budgetSource = "client_brief";
  }

  // 2. 排期检查
  const hasDueDate = draft.project.dueDate.trim().length > 0;
  const briefMentionsTimeline = TIMELINE_MENTION_PATTERN.test(brief);
  let timelineSource: DraftFieldSource;
  if (!hasDueDate) {
    timelineSource = "pending_confirmation";
    pendingItems.push({
      id: "timeline-missing",
      field: "timeline",
      labelZh: "交付排期待确认",
      labelEn: "Target delivery date to confirm",
      detailZh: "未设置截止日期，请补充目标上线时间或与客户约定里程碑节点。",
      detailEn: "No target due date is set. Add a delivery window or align on milestones first.",
    });
  } else if (!briefMentionsTimeline) {
    timelineSource = "ai_suggested";
    pendingItems.push({
      id: "timeline-suggested",
      field: "timeline",
      labelZh: "排期为 AI 建议，待客户确认",
      labelEn: "Timeline is AI-suggested (confirm with client)",
      detailZh: "原始需求未明确上线时间，当前排期为系统建议周期。",
      detailEn:
        "Original brief did not state a deadline; confirm this suggested timeline with the client.",
    });
  } else {
    timelineSource = "client_brief";
  }

  // 3. 交付范围检查
  const combinedScope = (draft.scopeNotes || draft.project.description).trim();
  const briefMentionsScope = SCOPE_MENTION_PATTERN.test(brief);
  let scopeSource: DraftFieldSource;
  if (combinedScope.length < 12 || draft.tasksCount === 0) {
    scopeSource = "pending_confirmation";
    pendingItems.push({
      id: "scope-missing",
      field: "scope",
      labelZh: "交付范围与边界待确认",
      labelEn: "Delivery scope & boundaries to confirm",
      detailZh: "建议在报价单中写明「包含/不包含」的交付边界，避免后期范围蔓延。",
      detailEn: "Add a short scope & exclusion note so expectations are clear before kickoff.",
    });
  } else if (!briefMentionsScope) {
    scopeSource = "ai_suggested";
  } else {
    scopeSource = "client_brief";
  }

  // 4. 客户联系方式检查（仅新建客户时检查）
  let contactSource: DraftFieldSource = "client_brief";
  if (draft.existingClientId === "") {
    const hasContact = draft.client.email.trim().length > 0 || draft.client.phone.trim().length > 0;
    if (!hasContact) {
      contactSource = "pending_confirmation";
      pendingItems.push({
        id: "contact-missing",
        field: "contact",
        labelZh: "客户联系方式待确认",
        labelEn: "Client contact details to confirm",
        detailZh: "未提取到邮箱或电话，发出报价前请补全接收人联系方式。",
        detailEn:
          "Neither email nor phone was found in the brief. Add contact details before sending.",
      });
    }
  }

  return {
    sources: {
      budget: budgetSource,
      timeline: timelineSource,
      scope: scopeSource,
      contact: contactSource,
    },
    pendingItems,
  };
}
