import type { SubscriptionPlan, SubscriptionStatus } from "@/types/database";

/**
 * ClientFlow 套餐定义与配额执法纯函数（前后端共享）。
 *
 * 套餐配额：
 *  - Free   ($0/mo)  : 最多 3 个客户、3 个项目、1 个团队席位（仅 Owner）
 *  - Pro    ($19/mo) : 无限客户、无限项目、最多 5 个团队席位 + 完整 RBAC
 *  - Agency ($49/mo) : 无限客户、无限项目、无限团队席位 + 优先支持
 */

export type PlanLimits = {
  maxClients: number | null;
  maxProjects: number | null;
  maxTeamMembers: number | null;
};

export type PlanDefinition = {
  id: SubscriptionPlan;
  name: string;
  monthlyPriceUsd: number;
  tagline: string;
  limits: PlanLimits;
  features: readonly string[];
  highlighted?: boolean;
};

export const SUBSCRIPTION_PLANS: readonly PlanDefinition[] = [
  {
    id: "free",
    name: "Free",
    monthlyPriceUsd: 0,
    tagline: "For solo freelancers testing their workflow.",
    limits: {
      maxClients: 3,
      maxProjects: 3,
      maxTeamMembers: 1,
    },
    features: [
      "Up to 3 active clients",
      "Up to 3 projects with task progress",
      "1 seat (Workspace Owner)",
      "Dashboard revenue & deadline tracking",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    monthlyPriceUsd: 19,
    tagline: "For independent consultants & growing studios.",
    highlighted: true,
    limits: {
      maxClients: null,
      maxProjects: null,
      maxTeamMembers: 5,
    },
    features: [
      "Unlimited clients & projects",
      "Up to 5 team members with RBAC roles",
      "Stripe-managed billing & invoices",
      "Full revenue pipeline & deadline analytics",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    monthlyPriceUsd: 49,
    tagline: "For multi-person agencies managing dozens of accounts.",
    limits: {
      maxClients: null,
      maxProjects: null,
      maxTeamMembers: null,
    },
    features: [
      "Everything in Pro",
      "Unlimited team seats (Owner / Admin / Member / Viewer)",
      "Dedicated Stripe Customer Portal",
      "Audit-ready Row Level Security isolation",
    ],
  },
];

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: "Active",
  trialing: "Trialing",
  past_due: "Past due",
  canceled: "Canceled",
};

export function getPlanDefinition(plan: SubscriptionPlan): PlanDefinition {
  return SUBSCRIPTION_PLANS.find((item) => item.id === plan) ?? SUBSCRIPTION_PLANS[0];
}

/** 仅当订阅为 active 或 trialing 时生效付费套餐，否则自动回落至 Free 配额。 */
export function resolveEffectivePlan(
  plan: SubscriptionPlan,
  status: SubscriptionStatus,
): SubscriptionPlan {
  if (status === "active" || status === "trialing") {
    return plan;
  }
  return "free";
}

export type EntitlementCheck =
  | { allowed: true; limit: number | null; current: number }
  | { allowed: false; limit: number; current: number; message: string };

export function checkResourceLimit(
  plan: SubscriptionPlan,
  resource: "clients" | "projects" | "teamMembers",
  currentCount: number,
): EntitlementCheck {
  const { limits, name } = getPlanDefinition(plan);
  const limit =
    resource === "clients"
      ? limits.maxClients
      : resource === "projects"
        ? limits.maxProjects
        : limits.maxTeamMembers;

  if (limit === null || currentCount < limit) {
    return { allowed: true, limit, current: currentCount };
  }

  const label =
    resource === "clients" ? "clients" : resource === "projects" ? "projects" : "team members";

  return {
    allowed: false,
    limit,
    current: currentCount,
    message: `Your ${name} plan includes up to ${limit} ${label}. Upgrade in Billing & Plans to add more.`,
  };
}

/** 格式化分（cents）为美元展示（如 1900 -> $19.00）。 */
export function formatCents(cents: number, currency = "usd"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
