import { NextResponse } from "next/server";

import { logAuthFailure } from "@/lib/auth/errors";
import { requireAuthenticatedUser } from "@/lib/auth/user";
import { getUserSubscription } from "@/lib/billing/queries";
import { getStripeClient, resolveAppOrigin } from "@/lib/billing/stripe";

/**
 * 创建 Stripe Customer Portal 会话（POST /api/stripe/portal）。
 * 允许付费订阅用户管理银行卡、切换/取消订阅以及下载官方发票。
 */
export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser("manage_billing");

  if (!auth.ok) {
    logAuthFailure(auth.failure);
    return NextResponse.json({ error: auth.failure.message }, { status: 401 });
  }

  const stripe = getStripeClient();
  if (!stripe) {
    return NextResponse.json(
      { error: "Stripe billing is not configured for this environment." },
      { status: 503 },
    );
  }

  const subscription = await getUserSubscription(auth.user.id);
  if (!subscription.stripeCustomerId) {
    return NextResponse.json(
      {
        error:
          "No Stripe customer record is linked to this account yet. Upgrade to a paid plan first.",
      },
      { status: 400 },
    );
  }

  try {
    const origin = resolveAppOrigin(request.headers.get("origin"));
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: `${origin}/billing`,
    });

    return NextResponse.json({ url: portalSession.url });
  } catch (error) {
    console.error(
      "[clientflow:billing] portal failed",
      error instanceof Error ? error.name : error,
    );
    return NextResponse.json(
      { error: "Unable to open Stripe Customer Portal right now. Please try again." },
      { status: 502 },
    );
  }
}
