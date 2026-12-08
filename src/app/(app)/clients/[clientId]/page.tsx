import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { DeleteClientForm } from "@/components/clients/delete-client-form";
import { ProjectList } from "@/components/projects/project-list";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { getClientById } from "@/lib/clients/queries";
import { getServerLocale } from "@/lib/i18n/server";
import { listProjects } from "@/lib/projects/queries";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.clients.detailMetaTitle };
}

/**
 * Client detail page (Phase 2).
 *
 * **Not-found semantics.** A client that does not exist, a client that belongs to
 * another tenant and a malformed id all produce `not_found` in the data access
 * layer, and all three are rendered through `notFound()`. The response therefore
 * carries no information about whether an id exists in somebody else's account.
 */
export default async function ClientDetailPage(props: PageProps<"/clients/[clientId]">) {
  const { clientId } = await props.params;

  const [current, { messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);

  if (current.status !== "authenticated") {
    redirect(buildLoginPath(`/clients/${clientId}`));
  }

  const result = await getClientById(current.user.id, clientId);

  if (!result.ok) {
    if (result.failure.code === "not_found") {
      notFound();
    }

    return (
      <div className="space-y-8">
        <h1 className="text-3xl font-semibold tracking-tight">{messages.clients.fallbackName}</h1>
        <AuthNotice
          title={messages.clients.singleUnavailableTitle}
          message={result.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  const client = result.client;
  const projectsResult = await listProjects(current.user.id, { clientId: client.id });

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link href="/clients" className="text-sm text-muted-foreground hover:text-foreground">
          <span aria-hidden="true">←</span> {messages.clients.backToClients}
        </Link>

        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">{client.name}</h1>
            <p className="text-muted-foreground">
              {client.company ?? messages.clients.fallbackName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/clients/${client.id}/edit`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              {messages.clients.editClient}
            </Link>

            <DeleteClientForm clientId={client.id} clientName={client.name} />
          </div>
        </header>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{messages.clients.infoTitle}</h2>
          </CardTitle>
          <CardDescription>{messages.clients.infoDesc}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <DetailItem
              label={messages.clients.emailLabel}
              value={client.email}
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.clients.phoneLabel}
              value={client.phone}
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.clients.companyLabel}
              value={client.company}
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.clients.addedLabel}
              value={<time dateTime={client.createdAt}>{formatDate(client.createdAt)}</time>}
              notProvidedLabel={messages.common.notProvided}
            />
            <DetailItem
              label={messages.clients.updatedLabel}
              value={<time dateTime={client.updatedAt}>{formatDate(client.updatedAt)}</time>}
              notProvidedLabel={messages.common.notProvided}
            />
          </dl>

          <div className="space-y-1">
            <h3 className="text-sm font-medium">{messages.clients.notesTitle}</h3>
            {client.notes ? (
              <p className="text-sm whitespace-pre-line text-muted-foreground">{client.notes}</p>
            ) : (
              <p className="text-sm text-muted-foreground">{messages.clients.noNotes}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <section aria-labelledby="client-projects-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 id="client-projects-heading" className="text-xl font-semibold tracking-tight">
              {messages.clients.projectsTitle}
            </h2>
            <p className="text-sm text-muted-foreground">
              {messages.clients.projectsDescPrefix}
              {client.name}
              {messages.clients.projectsDescSuffix}
            </p>
          </div>

          <Link
            href={`/projects/new?clientId=${client.id}`}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            {messages.clients.newProject}
          </Link>
        </div>

        {projectsResult.ok ? (
          <ProjectList
            projects={projectsResult.projects}
            showClient={false}
            newProjectHref={`/projects/new?clientId=${client.id}`}
          />
        ) : (
          <AuthNotice
            title={messages.clients.projectsUnavailableTitle}
            message={projectsResult.failure.message}
            variant="destructive"
          />
        )}
      </section>
    </div>
  );
}

function DetailItem({
  label,
  value,
  notProvidedLabel,
}: {
  label: string;
  value: React.ReactNode;
  notProvidedLabel: string;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value ?? notProvidedLabel}</dd>
    </div>
  );
}

/**
 * Renders the calendar date of a timestamp.
 *
 * Deliberately derived from the ISO value rather than from a locale-aware
 * formatter: the server's locale and time zone must not change what is rendered,
 * so the output stays deterministic and matches what the tests assert.
 */
function formatDate(timestamp: string): string {
  return timestamp.slice(0, 10);
}
