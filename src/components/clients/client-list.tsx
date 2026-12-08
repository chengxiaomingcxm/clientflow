"use client";

import Link from "next/link";

import { useLocale } from "@/components/i18n/locale-provider";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * The columns the list renders.
 *
 * Structurally compatible with the DAL's `Client` (which carries more columns),
 * so the page can pass its rows straight through while this component stays
 * independent of the server-only data access layer.
 */
export type ClientListItem = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
};

export function ClientList({ clients }: { clients: ClientListItem[] }) {
  const { messages } = useLocale();

  if (clients.length === 0) {
    return <EmptyClients />;
  }

  return (
    <ul aria-label={messages.clients.listAriaLabel} className="space-y-3">
      {clients.map((client) => (
        <li key={client.id}>
          <ClientRow client={client} />
        </li>
      ))}
    </ul>
  );
}

function ClientRow({ client }: { client: ClientListItem }) {
  const details = [client.company, client.email, client.phone].filter(
    (value): value is string => typeof value === "string" && value.length > 0,
  );

  return (
    <Card size="sm">
      <CardContent>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <Link
            href={`/clients/${client.id}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {client.name}
          </Link>

          {details.length > 0 ? (
            <p className="text-sm text-muted-foreground">{details.join(" · ")}</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

/** Shown when the signed-in user has no clients yet. */
export function EmptyClients() {
  const { messages } = useLocale();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{messages.clients.emptyTitle}</h2>
        </CardTitle>
        <CardDescription>{messages.clients.emptyDesc}</CardDescription>
      </CardHeader>

      <CardContent>
        <Link href="/clients/new" className={cn(buttonVariants())}>
          {messages.clients.emptyCta}
        </Link>
      </CardContent>
    </Card>
  );
}
