import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { ProjectForm } from "@/components/projects/project-form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { listClients } from "@/lib/clients/queries";
import { getServerLocale } from "@/lib/i18n/server";
import { createProjectAction } from "@/lib/projects/actions";
import { EMPTY_PROJECT_FORM_VALUES } from "@/lib/projects/form-state";
import { isClientId } from "@/lib/validation/clients";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.projects.newMetaTitle };
}

/** 新建项目页（Phase 3），支持通过 `?clientId=` 预选客户。 */
export default async function NewProjectPage(props: PageProps<"/projects/new">) {
  const searchParams = await props.searchParams;
  const rawClientId = Array.isArray(searchParams.clientId)
    ? searchParams.clientId[0]
    : searchParams.clientId;

  const [current, { messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);

  if (current.status !== "authenticated") {
    redirect(buildLoginPath("/projects/new"));
  }

  const clientsResult = await listClients(current.user.id);

  if (!clientsResult.ok) {
    return (
      <div className="space-y-8">
        <div className="space-y-4">
          <Link href="/projects" className="text-sm text-muted-foreground hover:text-foreground">
            <span aria-hidden="true">←</span> {messages.projects.backToProjects}
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight">{messages.projects.newTitle}</h1>
        </div>
        <AuthNotice
          title={messages.projects.clientsUnavailableTitle}
          message={clientsResult.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  const clients = clientsResult.clients;
  const preselectedClientId =
    typeof rawClientId === "string" &&
    isClientId(rawClientId) &&
    clients.some((client) => client.id === rawClientId)
      ? rawClientId
      : "";

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link href="/projects" className="text-sm text-muted-foreground hover:text-foreground">
          <span aria-hidden="true">←</span> {messages.projects.backToProjects}
        </Link>

        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">{messages.projects.newTitle}</h1>
          <p className="text-muted-foreground">{messages.projects.newSubtitle}</p>
        </header>
      </div>

      {clients.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{messages.projects.addClientFirstTitle}</h2>
            </CardTitle>
            <CardDescription>{messages.projects.addClientFirstDesc}</CardDescription>
          </CardHeader>

          <CardContent>
            <Link href="/clients/new" className={cn(buttonVariants())}>
              {messages.projects.addFirstClientBtn}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{messages.projects.detailsCardTitle}</h2>
            </CardTitle>
            <CardDescription>{messages.projects.detailsCardDescNew}</CardDescription>
          </CardHeader>

          <CardContent>
            <ProjectForm
              action={createProjectAction}
              clients={clients}
              initialValues={{
                ...EMPTY_PROJECT_FORM_VALUES,
                clientId: preselectedClientId,
              }}
              submitLabel={messages.projects.createSubmit}
              pendingLabel={messages.common.creating}
              cancelHref={preselectedClientId ? `/clients/${preselectedClientId}` : "/projects"}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
