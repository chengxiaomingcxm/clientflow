"use client";

import { useState } from "react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SUBSCRIPTION_PLANS } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";
import type { SubscriptionPlan } from "@/types/database";

/** 套餐升级与 Stripe Customer Portal 触发组件（Phase 6+ Billing）。 */
export function BillingPlanGrid({
  currentPlan,
  hasStripeCustomer,
  stripeConfigured,
  stripeIsTestMode,
}: {
  currentPlan: SubscriptionPlan;
  hasStripeCustomer: boolean;
  stripeConfigured: boolean;
  stripeIsTestMode: boolean;
}) {
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { messages } = useLocale();

  async function startCheckout(plan: "pro" | "agency") {
    setErrorMessage(null);
    setPendingAction(plan);

    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });

      const data = (await response.json()) as { url?: string; error?: string };

      if (!response.ok || !data.url) {
        setErrorMessage(data.error ?? messages.billing.checkoutStartError);
        setPendingAction(null);
        return;
      }

      window.location.assign(data.url);
    } catch {
      setErrorMessage(messages.billing.checkoutNetworkError);
      setPendingAction(null);
    }
  }

  async function openPortal() {
    setErrorMessage(null);
    setPendingAction("portal");

    try {
      const response = await fetch("/api/stripe/portal", { method: "POST" });
      const data = (await response.json()) as { url?: string; error?: string };

      if (!response.ok || !data.url) {
        setErrorMessage(data.error ?? messages.billing.portalOpenError);
        setPendingAction(null);
        return;
      }

      window.location.assign(data.url);
    } catch {
      setErrorMessage(messages.billing.portalNetworkError);
      setPendingAction(null);
    }
  }

  return (
    <div className="space-y-6">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertTitle>{messages.billing.actionUnavailableTitle}</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {!stripeConfigured ? (
        <Alert>
          <AlertTitle>{messages.billing.stripeReadyTitle}</AlertTitle>
          <AlertDescription>
            {messages.billing.stripeReadyDescPart1}
            <code>STRIPE_SECRET_KEY</code>, <code>STRIPE_WEBHOOK_SECRET</code>,{" "}
            <code>STRIPE_PRICE_PRO_MONTHLY</code>, <code>STRIPE_PRICE_AGENCY_MONTHLY</code>{" "}
            {messages.billing.stripeReadyDescPart2}
            <code>SUPABASE_SERVICE_ROLE_KEY</code>
            {messages.billing.stripeReadyDescPart3}
          </AlertDescription>
        </Alert>
      ) : stripeIsTestMode ? (
        <Alert>
          <AlertTitle>{messages.billing.stripeTestActiveTitle}</AlertTitle>
          <AlertDescription>{messages.billing.stripeTestActiveDesc}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          const localizedPlan = messages.plans[plan.id];

          return (
            <Card key={plan.id} className={cn(plan.highlighted && "ring-2 ring-primary/60")}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>
                    <h3>{localizedPlan.name}</h3>
                  </CardTitle>
                  {isCurrent ? (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                      {messages.billing.currentPlanBadge}
                    </span>
                  ) : plan.highlighted ? (
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">
                      {messages.billing.popularBadge}
                    </span>
                  ) : null}
                </div>
                <div className="pt-1">
                  <span className="text-3xl font-semibold tabular-nums">
                    ${plan.monthlyPriceUsd}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {" "}
                    {messages.common.perMonthLong}
                  </span>
                </div>
                <CardDescription>{localizedPlan.tagline}</CardDescription>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-6">
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {localizedPlan.features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <span aria-hidden="true">•</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                {plan.id === "free" ? (
                  <Button type="button" variant="outline" disabled>
                    {isCurrent
                      ? messages.billing.activeOnFreeBtn
                      : messages.billing.includedBaselineBtn}
                  </Button>
                ) : isCurrent ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pendingAction !== null || !hasStripeCustomer}
                    onClick={openPortal}
                  >
                    {pendingAction === "portal"
                      ? messages.billing.openingPortalBtn
                      : messages.billing.managePortalBtn}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant={plan.highlighted ? "default" : "outline"}
                    disabled={pendingAction !== null}
                    onClick={() => startCheckout(plan.id as "pro" | "agency")}
                  >
                    {pendingAction === plan.id
                      ? messages.billing.redirectingStripeBtn
                      : `${messages.billing.upgradeToPrefix}${localizedPlan.name}`}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {hasStripeCustomer ? (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={pendingAction !== null}
            onClick={openPortal}
          >
            {pendingAction === "portal"
              ? messages.billing.openingPortalBtn
              : messages.billing.openPortalBtn}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
