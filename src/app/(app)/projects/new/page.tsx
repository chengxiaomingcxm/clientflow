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
import { createProjectAction } from "@/lib/projects/actions";
import { EMPTY_PROJECT_FORM_VALUES } from "@/lib/projects/form-state";
import { isClientId } from "@/lib/validation/clients";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "New project | ClientFlow",
};

/** 新建项目页（Phase 3），支持通过 `?clientId=` 预选客户。 */
export default async function NewProjectPage(props: PageProps<"/projects/new">) {
  const searchParams = await props.searchParams;
  const rawClientId = Array.isArray(searchParams.clientId)
    ? searchParams.clientId[0]
    : searchParams.clientId;

  const current = await getCurrentUser();

  if (current.status !== "authenticated") {
    redirect(buildLoginPath("/projects/new"));
  }

  const clientsResult = await listClients(current.user.id);

  if (!clientsResult.ok) {
    return (
      <div className="space-y-8">
        <div className="space-y-4">
          <Link href="/projects" className="text-sm text-muted-foreground hover:text-foreground">
            <span aria-hidden="true">←</span> Back to projects
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight">New project</h1>
        </div>
        <AuthNotice
          title="Clients are unavailable"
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
          <span aria-hidden="true">←</span> Back to projects
        </Link>

        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">New project</h1>
          <p className="text-muted-foreground">
            Create a project for one of your clients. Tasks and progress tracking arrive in Phase 4.
          </p>
        </header>
      </div>

      {clients.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Add a client first</h2>
            </CardTitle>
            <CardDescription>
              Every project belongs to a client. Create your first client, then come back to add a
              project.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <Link href="/clients/new" className={cn(buttonVariants())}>
              Add your first client
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Project details</h2>
            </CardTitle>
            <CardDescription>
              Project name, client and status are required. Dates, value and description can be
              updated at any time.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <ProjectForm
              action={createProjectAction}
              clients={clients}
              initialValues={{
                ...EMPTY_PROJECT_FORM_VALUES,
                clientId: preselectedClientId,
              }}
              submitLabel="Create project"
              pendingLabel="Creating…"
              cancelHref={preselectedClientId ? `/clients/${preselectedClientId}` : "/projects"}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
