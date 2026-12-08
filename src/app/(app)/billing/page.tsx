import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BillingPlanGrid } from "@/components/billing/billing-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { formatCents, getPlanDefinition } from "@/lib/billing/plans";
import { getUserSubscription, listBillingInvoices } from "@/lib/billing/queries";
import { getStripeConfig } from "@/lib/billing/stripe";
import { listClients } from "@/lib/clients/queries";
import { getServerLocale } from "@/lib/i18n/server";
import { listProjects } from "@/lib/projects/queries";
import { listTeamMembers } from "@/lib/team/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.billing.metaTitle };
}

/** 订阅套餐、用量配额与 Stripe 账单页。 */
export default async function BillingPage(props: PageProps<"/billing">) {
  const searchParams = await props.searchParams;
  const checkoutParam = Array.isArray(searchParams.checkout)
    ? searchParams.checkout[0]
    : searchParams.checkout;

  const [current, { locale, messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);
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
  const localizedPlan = messages.plans[subscription.effectivePlan];

  const clientCount = clientsResult.ok ? clientsResult.clients.length : 0;
  const projectCount = projectsResult.ok ? projectsResult.projects.length : 0;
  const seatCount = teamResult.ok ? Math.max(teamResult.members.length, 1) : 1;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{messages.billing.title}</h1>
        <p className="text-muted-foreground">{messages.billing.subtitle}</p>
      </header>

      {checkoutParam === "success" ? (
        <Alert>
          <AlertTitle>{messages.billing.checkoutSuccessTitle}</AlertTitle>
          <AlertDescription>{messages.billing.checkoutSuccessDesc}</AlertDescription>
        </Alert>
      ) : null}

      {checkoutParam === "canceled" ? (
        <Alert>
          <AlertTitle>{messages.billing.checkoutCanceledTitle}</AlertTitle>
          <AlertDescription>{messages.billing.checkoutCanceledDesc}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>
                <h2>
                  {messages.billing.currentPlanPrefix}
                  {localizedPlan.name}
                </h2>
              </CardTitle>
              <CardDescription>
                {messages.billing.statusPrefix}
                {messages.subscriptionStatus[subscription.status]}
                {subscription.currentPeriodEnd
                  ? `${messages.billing.renewsPrefix}${subscription.currentPeriodEnd.slice(0, 10)}`
                  : ""}
              </CardDescription>
            </div>
            <span className="text-xl font-semibold tabular-nums">
              ${plan.monthlyPriceUsd}
              {messages.common.perMonthShort}
            </span>
          </div>
        </CardHeader>

        <CardContent className="grid gap-4 sm:grid-cols-3">
          <UsageMeter
            label={messages.billing.clientsMeter}
            used={clientCount}
            limit={plan.limits.maxClients}
            unlimitedLabel={messages.common.unlimited}
            noCapLabel={messages.common.noPlanCap}
          />
          <UsageMeter
            label={messages.billing.projectsMeter}
            used={projectCount}
            limit={plan.limits.maxProjects}
            unlimitedLabel={messages.common.unlimited}
            noCapLabel={messages.common.noPlanCap}
          />
          <UsageMeter
            label={messages.billing.seatsMeter}
            used={seatCount}
            limit={plan.limits.maxTeamMembers}
            unlimitedLabel={messages.common.unlimited}
            noCapLabel={messages.common.noPlanCap}
          />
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
            <h2>{messages.billing.invoiceHistoryTitle}</h2>
          </CardTitle>
          <CardDescription>
            {messages.billing.invoiceHistoryDescPrefix}
            <code>invoice.paid</code>
            {messages.billing.invoiceHistoryDescSuffix}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">{messages.billing.emptyInvoices}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">{messages.billing.colDate}</th>
                    <th className="py-2 pr-4 font-medium">{messages.billing.colAmount}</th>
                    <th className="py-2 pr-4 font-medium">{messages.billing.colStatus}</th>
                    <th className="py-2 text-right font-medium">{messages.billing.colReceipt}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {invoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="py-2.5 pr-4 tabular-nums">{invoice.createdAt.slice(0, 10)}</td>
                      <td className="py-2.5 pr-4 font-medium tabular-nums">
                        {formatCents(invoice.amountPaidCents, invoice.currency)}
                      </td>
                      <td className="py-2.5 pr-4 capitalize">
                        {locale === "zh" && invoice.status === "paid"
                          ? messages.billing.invoiceStatusPaid
                          : invoice.status}
                      </td>
                      <td className="py-2.5 text-right">
                        {invoice.hostedInvoiceUrl ? (
                          <a
                            href={invoice.hostedInvoiceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="underline underline-offset-4 hover:text-foreground"
                          >
                            {messages.billing.viewInvoice}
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

function UsageMeter({
  label,
  used,
  limit,
  unlimitedLabel,
  noCapLabel,
}: {
  label: string;
  used: number;
  limit: number | null;
  unlimitedLabel: string;
  noCapLabel: string;
}) {
  const percentage = limit === null ? 0 : Math.min(100, Math.round((used / limit) * 100));

  return (
    <div className="space-y-1.5 rounded-lg border p-3">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {limit === null ? `${used} / ${unlimitedLabel}` : `${used} / ${limit}`}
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
        <p className="text-xs text-muted-foreground">{noCapLabel}</p>
      )}
    </div>
  );
}
