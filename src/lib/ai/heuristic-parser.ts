import type { TaskPriority } from "@/types/database";
import {
  AI_PROPOSAL_MAX_TASKS,
  aiIntakeProposalSchema,
  type AiIntakeProposal,
} from "@/lib/validation/ai-intake";

/**
 * 确定性启发式需求解析器（Sandbox / 无 API Key 降级引擎）。
 *
 * 用于两种场景：
 *  1. 访客在 `/demo` 沙盒中零门槛体验“需求文本 -> 客户/项目/任务/风险”结构化拆解；
 *  2. 尚未配置 `AI_API_KEY` 时的透明本地预览兜底。
 *
 * 解析结果始终经过与实时 LLM 完全相同的 `aiIntakeProposalSchema` 校验。
 */

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function formatIsoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

function extractEmail(text: string): string {
  const match = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.exec(text);
  return match ? match[0] : "";
}

function extractPhone(text: string): string {
  const match =
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]\d{4}\b/.exec(text);
  return match ? match[0].trim().slice(0, 40) : "";
}

function extractBudget(text: string): number {
  // 支持 $12,000 / $8.5k / USD 15000 / ¥35,000 / 3.5万 / budget: 9000
  const wanMatch = /(\d+(?:\.\d+)?)\s*万/.exec(text);
  if (wanMatch) {
    return Math.round(Number(wanMatch[1]) * 10_000 * 100) / 100;
  }

  const currencyKMatch =
    /(?:\$|USD\s*|budget[:\s]*(?:around|about|~)?\s*\$?)(\d+(?:\.\d+)?)\s*k\b/i.exec(text);
  if (currencyKMatch) {
    return Math.round(Number(currencyKMatch[1]) * 1000 * 100) / 100;
  }

  const currencyExactMatch =
    /(?:\$|USD\s*|¥|RMB\s*|CNY\s*|budget[:\s]*(?:around|about|~)?\s*\$?|预算[：:\s]*(?:约|大概)?\s*[¥￥]?)(\d{1,3}(?:,\d{3})+|\d{3,7})(?:\.(\d{1,2}))?/i.exec(
      text,
    );
  if (currencyExactMatch) {
    const integerPart = currencyExactMatch[1].replaceAll(",", "");
    const decimalPart = currencyExactMatch[2] ? `.${currencyExactMatch[2]}` : "";
    const parsed = Number(`${integerPart}${decimalPart}`);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  return 0;
}

function extractDueDate(text: string, referenceDate: string): string | null {
  const isoMatch = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text);
  if (isoMatch) {
    const formatted = formatIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    if (formatted && formatted >= referenceDate) {
      return formatted;
    }
  }

  const cnDateMatch = /(20\d{2})年(\d{1,2})月(\d{1,2})日/.exec(text);
  if (cnDateMatch) {
    const formatted = formatIsoDate(
      Number(cnDateMatch[1]),
      Number(cnDateMatch[2]),
      Number(cnDateMatch[3]),
    );
    if (formatted && formatted >= referenceDate) {
      return formatted;
    }
  }

  const enDateMatch =
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(20\d{2}))?\b/i.exec(
      text,
    );
  if (enDateMatch) {
    const month = MONTH_MAP[enDateMatch[1].toLowerCase()];
    const day = Number(enDateMatch[2]);
    const refYear = Number(referenceDate.slice(0, 4));
    const explicitYear = enDateMatch[3] ? Number(enDateMatch[3]) : null;
    if (explicitYear) {
      return formatIsoDate(explicitYear, month, day);
    }
    const candidateSameYear = formatIsoDate(refYear, month, day);
    if (candidateSameYear && candidateSameYear >= referenceDate) {
      return candidateSameYear;
    }
    return formatIsoDate(refYear + 1, month, day);
  }

  return null;
}

function extractLabeledValue(text: string, labels: string[]): string | null {
  for (const label of labels) {
    const regex = new RegExp(`^\\s*${label}\\s*[:：]\\s*(.+)$`, "im");
    const match = regex.exec(text);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return null;
}

function extractClientInfo(text: string, email: string) {
  const labeledName = extractLabeledValue(text, ["Client", "Contact", "From", "客户", "联系人"]);
  const labeledCompany = extractLabeledValue(text, [
    "Company",
    "Organization",
    "Brand",
    "公司",
    "团队",
  ]);

  let name = labeledName ?? "";
  let company = labeledCompany ?? "";

  // 支持 "From: Sarah Chen (Acme Studio)" 或 "I'm Sarah Chen from Acme Studio"
  if (name) {
    const parenMatch = /^([^()<>]+?)\s*\(([^)]+)\)/.exec(name);
    if (parenMatch) {
      name = parenMatch[1].trim();
      if (!company) company = parenMatch[2].trim();
    } else {
      name = name.replace(/<[^>]+>/g, "").trim();
    }
  }

  if (!name) {
    const introMatch =
      /(?:I'm|I am|This is|My name is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)(?:\s+(?:from|at|with)\s+([A-Z][A-Za-z0-9& ]{1,40}))?/.exec(
        text,
      );
    if (introMatch) {
      name = introMatch[1].trim();
      if (!company && introMatch[2]) {
        company = introMatch[2].trim().replace(/[.,;!?]+$/, "");
      }
    }
  }

  if (!name) {
    const cnIntroMatch = /(?:我是|我叫)\s*([^\s，,。；;（(]{2,10})/.exec(text);
    if (cnIntroMatch) {
      name = cnIntroMatch[1].trim();
    }
  }

  if (!company && email) {
    const domain = email.split("@")[1]?.split(".")[0] ?? "";
    if (
      domain &&
      !["gmail", "outlook", "icloud", "qq", "163", "example"].includes(domain.toLowerCase())
    ) {
      company = domain.charAt(0).toUpperCase() + domain.slice(1);
    }
  }

  if (!name && email) {
    const localPart = email
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .trim();
    name = localPart
      .split(/\s+/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }

  if (!name) {
    name = company ? `${company} Contact` : "Prospective Client";
  }

  return {
    name: name.slice(0, 200),
    company: company.slice(0, 200),
  };
}

function extractProjectName(text: string, company: string): string {
  const labeled = extractLabeledValue(text, [
    "Project",
    "Subject",
    "Title",
    "项目",
    "项目名称",
    "主题",
  ]);
  if (labeled) {
    return labeled.slice(0, 200);
  }

  const firstMeaningfulLine = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(
      (line) =>
        line.length >= 6 &&
        !/^(?:hi|hello|dear|from|client|company|email|phone|budget|deadline|你好|您好)/i.test(line),
    );

  if (firstMeaningfulLine) {
    const cleaned = firstMeaningfulLine
      .replace(/^[-*•\d.)\s]+/, "")
      .split(/[.!?。！？]/)[0]
      .trim();
    if (cleaned.length >= 4 && cleaned.length <= 80) {
      return cleaned;
    }
  }

  return company ? `${company} Engagement` : "Client Delivery Project";
}

function inferPriority(taskTitle: string): TaskPriority {
  if (
    /(urgent|asap|critical|launch|security|auth|payment|checkout|core|核心|紧急|支付|安全|上线)/i.test(
      taskTitle,
    )
  ) {
    return "high";
  }
  if (/(polish|optional|doc|analytics|nice to have|文档|埋点|优化|后续)/i.test(taskTitle)) {
    return "low";
  }
  return "medium";
}

function extractRawTasks(text: string): string[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const bulletItems: string[] = [];

  for (const line of lines) {
    const bulletMatch = /^(?:[-*•]|(?:\d+[.)、]))\s+(.{3,160})$/.exec(line);
    if (bulletMatch?.[1]) {
      const cleaned = bulletMatch[1].trim().replace(/[.;；。]+$/, "");
      if (cleaned.length >= 3) {
        bulletItems.push(cleaned);
      }
    }
  }

  if (bulletItems.length >= 2) {
    return bulletItems.slice(0, AI_PROPOSAL_MAX_TASKS);
  }

  // 尝试从 "need ..." / "deliverables:" / "需要..." 句式中拆分
  const deliverableMatch =
    /(?:deliverables?|scope|need|include|including|需要|包含|功能需求)\s*[:：]?\s*([^\n.。]{8,260})/i.exec(
      text,
    );
  if (deliverableMatch?.[1]) {
    const parts = deliverableMatch[1]
      .split(/[,，、;；]|\band\b|\b以及\b|\b和\b/)
      .map((item) => item.trim())
      .filter((item) => item.length >= 3 && item.length <= 120);

    if (parts.length >= 2) {
      return parts.slice(0, AI_PROPOSAL_MAX_TASKS);
    }
  }

  return [
    "Discovery kickoff & technical scope sign-off",
    "Core design & architecture implementation",
    "QA review, client feedback & production handoff",
  ];
}

function distributeTaskDates(
  count: number,
  startDate: string,
  dueDate: string | null,
): (string | null)[] {
  const targetDue = dueDate ?? addDays(startDate, Math.max(14, count * 5));
  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${targetDue}T00:00:00Z`);
  const spanDays = Math.max(count, Math.round((endMs - startMs) / 86_400_000));

  return Array.from({ length: count }, (_, index) => {
    const offset = Math.max(1, Math.round(((index + 1) / count) * spanDays));
    const candidate = addDays(startDate, offset);
    return candidate > targetDue ? targetDue : candidate;
  });
}

/**
 * 使用确定性规则解析客户需求文本，返回符合 `AiIntakeProposal` 契约的结构化立项方案。
 */
export function parseBriefHeuristically(
  brief: string,
  referenceDate: string = todayIsoDate(),
): AiIntakeProposal {
  const normalizedBrief = brief.trim();
  const email = extractEmail(normalizedBrief);
  const phone = extractPhone(normalizedBrief);
  const budget = extractBudget(normalizedBrief);
  const explicitDueDate = extractDueDate(normalizedBrief, referenceDate);
  const { name: clientName, company } = extractClientInfo(normalizedBrief, email);
  const projectName = extractProjectName(normalizedBrief, company);

  const rawTasks = extractRawTasks(normalizedBrief);
  const taskDates = distributeTaskDates(rawTasks.length, referenceDate, explicitDueDate);
  const finalDueDate =
    explicitDueDate ?? taskDates[taskDates.length - 1] ?? addDays(referenceDate, 21);

  const tasks = rawTasks.map((title, index) => ({
    title: title.slice(0, 200),
    description: "",
    priority: inferPriority(title),
    dueDate: taskDates[index] ?? finalDueDate,
  }));

  const assumptions: string[] = [];
  const risks: string[] = [];

  if (budget === 0) {
    risks.push(
      "No explicit budget was found in the brief — confirm pricing & payment milestones before kickoff.",
    );
  } else {
    assumptions.push(
      `Estimated engagement value set to $${budget.toLocaleString("en-US")} based on the brief.`,
    );
  }

  if (!explicitDueDate) {
    risks.push(
      "No hard deadline was specified — proposed dates assume a standard 3-week delivery sprint.",
    );
  } else {
    assumptions.push(
      `Milestone dates are paced backwards from the target deadline (${explicitDueDate}).`,
    );
  }

  if (!email) {
    risks.push(
      "Client email is missing — add a verified contact email before sending proposals or invoices.",
    );
  }

  const highPriorityCount = tasks.filter((task) => task.priority === "high").length;
  if (highPriorityCount >= 3) {
    risks.push(
      "Multiple high-priority deliverables detected — consider splitting delivery into Phase 1 and Phase 2.",
    );
  }

  if (assumptions.length === 0) {
    assumptions.push(
      "Deliverable list was extracted directly from the brief and can be edited before saving.",
    );
  }

  const summary = `Structured intake plan for ${projectName} (${tasks.length} deliverable tasks${
    budget > 0 ? `, estimated $${budget.toLocaleString("en-US")}` : ""
  }).`;

  return aiIntakeProposalSchema.parse({
    summary,
    client: {
      name: clientName,
      company,
      email,
      phone,
      notes: "Imported via AI Brief-to-Project Intake.",
    },
    project: {
      name: projectName,
      description: normalizedBrief.slice(0, 600),
      status: "planning",
      value: budget,
      startDate: referenceDate,
      dueDate: finalDueDate,
    },
    tasks,
    assumptions,
    risks,
  });
}
