/**
 * AI 立项草稿复核辅助分析器。
 *
 * 比对原始客户需求文本与当前 AI 草稿，明确区分：
 *  - `client_brief`：原始需求中存在明确数值/日期证据（且未声明待定/未定）或已由用户显式确认；
 *  - `ai_suggested`：原始需求未写明具体数值/日期（或明确写着「未定/待定」），由 AI 推断补全的建议值；
 *  - `pending_confirmation`：缺失或待进一步确认的关键商业项（预算、排期、范围、联系方式）。
 */

export type DraftFieldSource = "client_brief" | "ai_suggested" | "pending_confirmation";

export type PendingConfirmationField = "budget" | "timeline" | "scope" | "contact";

export type ConfirmedFieldsMap = Partial<Record<PendingConfirmationField, boolean>>;

export type PendingConfirmationItem = {
  id: string;
  field: PendingConfirmationField;
  labelZh: string;
  labelEn: string;
  detailZh: string;
  detailEn: string;
  /** 当草稿中已有建议值且用户可手动点选「已确认」时为 true。 */
  canConfirm: boolean;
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
  /** 用户在复核界面显式勾选确认过的字段（例如已和客户口头确认 AI 建议的预算或排期）。 */
  confirmedFields?: ConfirmedFieldsMap;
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

/** 明确表达「预算未定/待定」的否定短语。 */
const BUDGET_UNCERTAIN_PATTERN =
  /(?:预算|报价|费用)\s*[:：]?\s*(?:未定|待定|待确认|不确定|暂无|另议|面议|TBD)|(?:budget|pricing|estimate)\s*(?:is\s*)?(?:tbd|unknown|not\s+set|unconfirmed|open|to\s+be\s+determined)/i;

/** 原始需求中必须出现具体金额/货币数字证据，才可视为来自客户。 */
const BUDGET_VALUE_EVIDENCE_PATTERN =
  /(?:[$¥￥€£]\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKmMwW])?|\d[\d,]*(?:\.\d+)?\s*(?:万|千|元|块|人民币|美元|美金|rmb|cny|usd|eur|gbp|k\b)|(?:预算|报价|费用)\s*(?:大概|约|大约|在|为|是|预算)?\s*[:：]?\s*\d[\d,]*(?:\.\d+)?|(?:budget|around|approx\.?)\s*(?:is\s*|of\s*)?[$¥￥€£]?\s*\d[\d,]*(?:\.\d+)?)/i;

/** 明确表达「排期/时间未定/待定」的否定短语。 */
const TIMELINE_UNCERTAIN_PATTERN =
  /(?:排期|工期|时间|日期|上线时间|截止日期)\s*[:：]?\s*(?:未定|待定|待确认|不确定|暂无|待沟通|另议|TBD)|(?:timeline|deadline|schedule|launch\s+date)\s*(?:is\s*)?(?:tbd|unknown|not\s+set|unconfirmed|flexible|open|to\s+be\s+determined)|no\s+(?:fixed\s+)?deadline/i;

/** 原始需求中必须出现具体日期、月份、季度或明确工期数字，才可视为来自客户。 */
const TIMELINE_VALUE_EVIDENCE_PATTERN =
  /(?:202\d[-/年.]\d{1,2}(?:[-/月.]\d{1,2}日?)?|\d{1,2}月\d{1,2}[日号]?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}|\d+\s*(?:weeks?|months?|days?|周|个月|天)|(?:本月底|下月底|月底前|Q[1-4]\s*202\d|202\d\s*Q[1-4]))/i;

/** 原始需求中存在较具体的交付列表或功能描述（至少 2 条清单或较长模块描述）。 */
const SCOPE_LIST_LINE_PATTERN = /(?:^|\n)\s*(?:[-*•]|\d+[.)、])\s*\S+/g;

function parsePositiveBudget(raw: string | number): number {
  const num = typeof raw === "number" ? raw : Number(String(raw).replaceAll(",", "").trim());
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function hasConcreteBudgetEvidence(brief: string): boolean {
  if (BUDGET_UNCERTAIN_PATTERN.test(brief)) {
    return false;
  }
  return BUDGET_VALUE_EVIDENCE_PATTERN.test(brief);
}

function hasConcreteTimelineEvidence(brief: string): boolean {
  if (TIMELINE_UNCERTAIN_PATTERN.test(brief)) {
    return false;
  }
  return TIMELINE_VALUE_EVIDENCE_PATTERN.test(brief);
}

function hasConcreteScopeEvidence(brief: string): boolean {
  const listMatches = brief.match(SCOPE_LIST_LINE_PATTERN);
  if (listMatches && listMatches.length >= 2) {
    return true;
  }
  return brief.length >= 80;
}

/** 分析原始需求与草稿之间的信息来源与待确认项。 */
export function analyzeDraftReview(rawBrief: string, draft: DraftReviewInput): DraftReviewSummary {
  const brief = rawBrief.trim();
  const confirmed = draft.confirmedFields ?? {};
  const pendingItems: PendingConfirmationItem[] = [];

  // 1. 预算检查：仅当原文有具体金额证据（且非「预算未定」）时才标为来自客户
  const budgetAmount = parsePositiveBudget(draft.project.value);
  const briefHasBudget = hasConcreteBudgetEvidence(brief);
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
      canConfirm: false,
    });
  } else if (briefHasBudget || confirmed.budget) {
    budgetSource = "client_brief";
  } else {
    budgetSource = "ai_suggested";
    pendingItems.push({
      id: "budget-suggested",
      field: "budget",
      labelZh: "预算为 AI 估算，待客户确认",
      labelEn: "Budget is AI-estimated (confirm with client)",
      detailZh:
        "原始需求未提供明确金额（或标注未定），当前报价为 AI 估算值，发出前请核对或手动确认。",
      detailEn:
        "Original brief did not include a concrete budget; verify this AI estimate or mark it confirmed before sending.",
      canConfirm: true,
    });
  }

  // 2. 排期检查：仅当原文有具体日期/工期证据（且非「排期未定」）时才标为来自客户
  const hasDueDate = draft.project.dueDate.trim().length > 0;
  const briefHasTimeline = hasConcreteTimelineEvidence(brief);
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
      canConfirm: false,
    });
  } else if (briefHasTimeline || confirmed.timeline) {
    timelineSource = "client_brief";
  } else {
    timelineSource = "ai_suggested";
    pendingItems.push({
      id: "timeline-suggested",
      field: "timeline",
      labelZh: "排期为 AI 建议，待客户确认",
      labelEn: "Timeline is AI-suggested (confirm with client)",
      detailZh: "原始需求未提供明确日期或工期（或标注未定），当前排期为系统建议周期。",
      detailEn:
        "Original brief did not include a concrete date or duration; confirm this suggested timeline with the client.",
      canConfirm: true,
    });
  }

  // 3. 交付范围检查
  const combinedScope = (draft.scopeNotes || draft.project.description).trim();
  const briefHasScope = hasConcreteScopeEvidence(brief);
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
      canConfirm: false,
    });
  } else if (briefHasScope || confirmed.scope) {
    scopeSource = "client_brief";
  } else {
    scopeSource = "ai_suggested";
    pendingItems.push({
      id: "scope-suggested",
      field: "scope",
      labelZh: "交付范围较简略，建议确认边界",
      labelEn: "Scope is AI-expanded (confirm boundaries)",
      detailZh: "原始需求描述较简短，当前交付范围由 AI 补全，建议补充包含/不包含边界后再确认。",
      detailEn:
        "Original brief is very short; review the AI-expanded delivery scope and confirm boundaries before sending.",
      canConfirm: true,
    });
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
        canConfirm: false,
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
