import "server-only";

import Stripe from "stripe";

import type { SubscriptionPlan } from "@/types/database";

/**
 * 服务端 Stripe 客户端与配置读取器（懒加载，未配置时返回 null，不阻塞构建与 CI）。
 */

export type StripeRuntimeConfig = {
  secretKey: string;
  webhookSecret: string | null;
  priceProMonthly: string | null;
  priceAgencyMonthly: string | null;
  isTestMode: boolean;
};

let cachedStripeClient: Stripe | null = null;
let cachedSecretKey: string | null = null;

export function getStripeConfig(): StripeRuntimeConfig | null {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (!secretKey) {
    return null;
  }

  return {
    secretKey,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET?.trim() || null,
    priceProMonthly: process.env.STRIPE_PRICE_PRO_MONTHLY?.trim() || null,
    priceAgencyMonthly: process.env.STRIPE_PRICE_AGENCY_MONTHLY?.trim() || null,
    isTestMode: secretKey.startsWith("sk_test_"),
  };
}

export function isStripeConfigured(): boolean {
  return getStripeConfig() !== null;
}

export function getStripeClient(): Stripe | null {
  const config = getStripeConfig();
  if (!config) {
    return null;
  }

  if (!cachedStripeClient || cachedSecretKey !== config.secretKey) {
    cachedStripeClient = new Stripe(config.secretKey);
    cachedSecretKey = config.secretKey;
  }

  return cachedStripeClient;
}

export function getPriceIdForPlan(plan: Exclude<SubscriptionPlan, "free">): string | null {
  const config = getStripeConfig();
  if (!config) {
    return null;
  }
  return plan === "pro" ? config.priceProMonthly : config.priceAgencyMonthly;
}

export function resolvePlanFromPriceId(priceId: string | null | undefined): SubscriptionPlan {
  if (!priceId) {
    return "free";
  }

  const config = getStripeConfig();
  if (!config) {
    return "free";
  }

  if (config.priceAgencyMonthly && priceId === config.priceAgencyMonthly) {
    return "agency";
  }

  if (config.priceProMonthly && priceId === config.priceProMonthly) {
    return "pro";
  }

  return "pro";
}

/** 构造安全的回调基地址（优先 `NEXT_PUBLIC_APP_URL`，其次从请求 Origin 推断）。 */
export function resolveAppOrigin(requestOrigin?: string | null): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }

  if (requestOrigin && /^https?:\/\//i.test(requestOrigin)) {
    return requestOrigin.replace(/\/+$/, "");
  }

  return "http://localhost:3000";
}
