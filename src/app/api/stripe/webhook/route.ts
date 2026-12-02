import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { getStripeClient, getStripeConfig, resolvePlanFromPriceId } from "@/lib/billing/stripe";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/admin";
import type { SubscriptionPlan, SubscriptionStatus } from "@/types/database";

function mapStripeSubscriptionStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  if (status === "trialing") return "trialing";
  if (status === "past_due" || status === "unpaid" || status === "incomplete") return "past_due";
  if (status === "canceled" || status === "incomplete_expired" || status === "paused") {
    return "canceled";
  }
  return "active";
}

function readPlanMetadata(value: string | undefined): SubscriptionPlan | null {
  if (value === "free" || value === "pro" || value === "agency") {
    return value;
  }
  return null;
}

/**
 * Stripe Webhook 处理器（POST /api/stripe/webhook）。
 *
 * 安全与可靠性保障：
 *  1. 使用原始请求体 + `stripe-signature` 强验签，拒绝任何未签名或伪造请求；
 *  2. 通过 `public.stripe_webhook_events(event_id)` 主键实现幂等去重，防止重复投递脏写；
 *  3. 仅在服务端使用 `service_role` 写入只读的 `subscriptions` 与 `billing_invoices` 表。
 */
export async function POST(request: Request) {
  const stripe = getStripeClient();
  const config = getStripeConfig();
  const admin = createServiceRoleSupabaseClient();

  if (!stripe || !config?.webhookSecret || !admin) {
    return NextResponse.json(
      { error: "Stripe webhook handler is not configured for this environment." },
      { status: 503 },
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, config.webhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid Stripe webhook signature." }, { status: 400 });
  }

  // 幂等登记：若 event_id 已存在（23505），直接返回 200 避免 Stripe 重试风暴
  const { error: ledgerError } = await admin.from("stripe_webhook_events").insert({
    event_id: event.id,
    event_type: event.type,
  });

  if (ledgerError) {
    if (ledgerError.code === "23505") {
      return NextResponse.json({ received: true, duplicate: true });
    }
    console.error("[clientflow:stripe-webhook] ledger insert failed", ledgerError.code);
    return NextResponse.json({ error: "Webhook ledger error." }, { status: 500 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId ?? session.client_reference_id;
        const plan = readPlanMetadata(session.metadata?.plan) ?? "pro";
        const customerId =
          typeof session.customer === "string" ? session.customer : (session.customer?.id ?? null);
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : (session.subscription?.id ?? null);

        if (userId) {
          await admin.from("subscriptions").upsert({
            user_id: userId,
            plan,
            status: "active",
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            cancel_at_period_end: false,
          });
        }
        break;
      }

      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : (sub.customer?.id ?? null);
        const firstPriceId = sub.items.data[0]?.price?.id;
        const resolvedPlan =
          event.type === "customer.subscription.deleted"
            ? "free"
            : (readPlanMetadata(sub.metadata?.plan) ?? resolvePlanFromPriceId(firstPriceId));
        const mappedStatus =
          event.type === "customer.subscription.deleted"
            ? "canceled"
            : mapStripeSubscriptionStatus(sub.status);

        const currentPeriodEndUnix = sub.items.data[0]?.current_period_end;
        const currentPeriodEnd = currentPeriodEndUnix
          ? new Date(currentPeriodEndUnix * 1000).toISOString()
          : null;

        const userIdFromMeta = sub.metadata?.userId;

        if (userIdFromMeta) {
          await admin.from("subscriptions").upsert({
            user_id: userIdFromMeta,
            plan: resolvedPlan,
            status: mappedStatus,
            stripe_customer_id: customerId,
            stripe_subscription_id: sub.id,
            current_period_end: currentPeriodEnd,
            cancel_at_period_end: sub.cancel_at_period_end,
          });
        } else if (customerId) {
          await admin
            .from("subscriptions")
            .update({
              plan: resolvedPlan,
              status: mappedStatus,
              stripe_subscription_id: sub.id,
              current_period_end: currentPeriodEnd,
              cancel_at_period_end: sub.cancel_at_period_end,
            })
            .eq("stripe_customer_id", customerId);
        }
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string" ? invoice.customer : (invoice.customer?.id ?? null);

        if (customerId && invoice.id) {
          const { data: subRow } = await admin
            .from("subscriptions")
            .select("user_id")
            .eq("stripe_customer_id", customerId)
            .maybeSingle();

          if (subRow?.user_id) {
            await admin.from("billing_invoices").upsert(
              {
                user_id: subRow.user_id,
                stripe_invoice_id: invoice.id,
                amount_paid_cents: invoice.amount_paid ?? 0,
                currency: (invoice.currency ?? "usd").toLowerCase().slice(0, 3),
                status: invoice.status ?? "paid",
                hosted_invoice_url: invoice.hosted_invoice_url ?? null,
                invoice_pdf: invoice.invoice_pdf ?? null,
                period_start: invoice.period_start
                  ? new Date(invoice.period_start * 1000).toISOString()
                  : null,
                period_end: invoice.period_end
                  ? new Date(invoice.period_end * 1000).toISOString()
                  : null,
              },
              { onConflict: "stripe_invoice_id" },
            );
          }
        }
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error(
      "[clientflow:stripe-webhook] handler failed",
      error instanceof Error ? error.name : error,
    );
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
