import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BillingPlanGrid } from "@/components/billing/billing-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { SUBSCRIPTION_STATUS_LABELS, formatCents, getPlanDefinition } from "@/lib/billing/plans";
import { getUserSubscription, listBillingInvoices } from "@/lib/billing/queries";
import { getStripeConfig } from "@/lib/billing/stripe";
import { listClients } from "@/lib/clients/queries";
import { listProjects } from "@/lib/projects/queries";
import { listTeamMembers } from "@/lib/team/queries";

export const metadata: Metadata = {
  title: "Billing & Plans | ClientFlow",
};

/** 订阅套餐、用量配额与 Stripe 账单页。 */
export default async function BillingPage(props: PageProps<"/billing">) {
  const searchParams = await props.searchParams;
  const checkoutParam = Array.isArray(searchParams.checkout)
    ? searchParams.checkout[0]
    : searchParams.checkout;

  const current = await getCurrentUser();
  if (current.status !== "authenticated") {
    redirect(buildLoginPath("/billing"));
  }

  const [subscription, invoices, clientsResult, projectsResult, teamResult] = await Promise.all([
    getUserSubscription(current.user.id),
    listBillingInvoices(current.user.id),
    listClients(current.user.id),
    listProjects(current.user.id),
    listTeamMembers(current.user.id),
  ]);

  const stripeConfig = getStripeConfig();
  const plan = getPlanDefinition(subscription.effectivePlan);

  const clientCount = clientsResult.ok ? clientsResult.clients.length : 0;
  const projectCount = projectsResult.ok ? projectsResult.projects.length : 0;
  const seatCount = teamResult.ok ? Math.max(teamResult.members.length, 1) : 1;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Billing &amp; Plans</h1>
        <p className="text-muted-foreground">
          Manage your subscription tier, plan usage quotas and Stripe invoice history.
        </p>
      </header>

      {checkoutParam === "success" ? (
        <Alert>
          <AlertTitle>Subscription checkout completed</AlertTitle>
          <AlertDescription>
            Thank you! Your Stripe payment succeeded and your plan entitlements sync automatically
            via verified webhook.
          </AlertDescription>
        </Alert>
      ) : null}

      {checkoutParam === "canceled" ? (
        <Alert>
          <AlertTitle>Checkout canceled</AlertTitle>
          <AlertDescription>
            No changes were made to your subscription. You can upgrade anytime below.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>
                <h2>Current plan: {plan.name}</h2>
              </CardTitle>
              <CardDescription>
                Status: {SUBSCRIPTION_STATUS_LABELS[subscription.status]}
                {subscription.currentPeriodEnd
                  ? ` · Renews ${subscription.currentPeriodEnd.slice(0, 10)}`
                  : ""}
              </CardDescription>
            </div>
            <span className="text-xl font-semibold tabular-nums">${plan.monthlyPriceUsd}/mo</span>
          </div>
        </CardHeader>

        <CardContent className="grid gap-4 sm:grid-cols-3">
          <UsageMeter label="Clients" used={clientCount} limit={plan.limits.maxClients} />
          <UsageMeter label="Projects" used={projectCount} limit={plan.limits.maxProjects} />
          <UsageMeter label="Team seats" used={seatCount} limit={plan.limits.maxTeamMembers} />
        </CardContent>
      </Card>

      <BillingPlanGrid
        currentPlan={subscription.effectivePlan}
        hasStripeCustomer={Boolean(subscription.stripeCustomerId)}
        stripeConfigured={stripeConfig !== null}
        stripeIsTestMode={stripeConfig?.isTestMode ?? false}
      />

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Invoice history</h2>
          </CardTitle>
          <CardDescription>
            Invoices synced automatically from Stripe <code>invoice.paid</code> webhooks.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No paid invoices yet. Invoices will appear here automatically once a Stripe
              subscription payment completes.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Amount</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="py-2.5 pr-4 tabular-nums">{invoice.createdAt.slice(0, 10)}</td>
                      <td className="py-2.5 pr-4 font-medium tabular-nums">
                        {formatCents(invoice.amountPaidCents, invoice.currency)}
                      </td>
                      <td className="py-2.5 pr-4 capitalize">{invoice.status}</td>
                      <td className="py-2.5 text-right">
                        {invoice.hostedInvoiceUrl ? (
                          <a
                            href={invoice.hostedInvoiceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="underline underline-offset-4 hover:text-foreground"
                          >
                            View invoice
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function UsageMeter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const percentage = limit === null ? 0 : Math.min(100, Math.round((used / limit) * 100));

  return (
    <div className="space-y-1.5 rounded-lg border p-3">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {limit === null ? `${used} / Unlimited` : `${used} / ${limit}`}
        </span>
      </div>
      {limit !== null ? (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={percentage >= 100 ? "h-full bg-destructive" : "h-full bg-primary"}
            style={{ width: `${percentage}%` }}
          />
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No plan cap</p>
      )}
    </div>
  );
}
