import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ClientForm } from "@/components/clients/client-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { createClientAction } from "@/lib/clients/actions";
import { getServerLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.clients.newMetaTitle };
}

/**
 * Create-client page (Phase 2).
 *
 * The page only decides whether the visitor is signed in and renders the form;
 * validation, ownership and the write itself happen in `createClientAction` on
 * the server.
 */
export default async function NewClientPage() {
  const current = await getCurrentUser();

  if (current.status === "authenticated") {
    return <NewClientView />;
  }

  redirect(buildLoginPath("/clients/new"));
}

async function NewClientView() {
  const { messages } = await getServerLocale();

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{messages.clients.newTitle}</h1>
        <p className="text-muted-foreground">{messages.clients.newSubtitle}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{messages.clients.detailsCardTitle}</h2>
          </CardTitle>
          <CardDescription>{messages.clients.detailsCardDesc}</CardDescription>
        </CardHeader>

        <CardContent>
          <ClientForm
            action={createClientAction}
            submitLabel={messages.clients.createSubmit}
            pendingLabel={messages.common.creating}
            cancelHref="/clients"
          />
        </CardContent>
      </Card>
    </div>
  );
}
