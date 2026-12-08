"use client";

import Link from "next/link";

import { useLocale } from "@/components/i18n/locale-provider";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Not-found boundary for a client route.
 *
 * Reached through `notFound()` from the detail, edit or delete (via redirect)
 * code path, and used for every reason a row is not available: it was deleted, the
 * id is malformed, or the client belongs to another tenant. The wording therefore
 * says only "could not be found" — it must not confirm or deny that an id exists
 * somewhere else, because that difference is exactly the information tenant
 * isolation protects.
 */
export default function ClientNotFound() {
  const { messages } = useLocale();

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{messages.clients.notFoundTitle}</h1>
        <p className="text-muted-foreground">{messages.clients.notFoundDesc}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{messages.clients.notFoundCardTitle}</h2>
          </CardTitle>
          <CardDescription>{messages.clients.notFoundCardDesc}</CardDescription>
        </CardHeader>

        <CardContent className="flex flex-wrap items-center gap-3">
          <Link href="/clients" className={cn(buttonVariants())}>
            {messages.clients.backToClients}
          </Link>

          <Link href="/clients/new" className={cn(buttonVariants({ variant: "outline" }))}>
            {messages.clients.newClient}
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
