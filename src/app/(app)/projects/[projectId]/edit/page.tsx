import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { ProjectForm } from "@/components/projects/project-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { listClients } from "@/lib/clients/queries";
import { getServerLocale } from "@/lib/i18n/server";
import { updateProjectAction } from "@/lib/projects/actions";
import { projectFormValuesFromProject } from "@/lib/projects/form-state";
import { getProjectById } from "@/lib/projects/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.projects.editMetaTitle };
}

/** 编辑项目页（Phase 3）。 */
export default async function EditProjectPage(props: PageProps<"/projects/[projectId]/edit">) {
  const { projectId } = await props.params;

  const [current, { messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);

  if (current.status !== "authenticated") {
    redirect(buildLoginPath(`/projects/${projectId}/edit`));
  }

  const [projectResult, clientsResult] = await Promise.all([
    getProjectById(current.user.id, projectId),
    listClients(current.user.id),
  ]);

  if (!projectResult.ok) {
    if (projectResult.failure.code === "not_found") {
      notFound();
    }

    return (
      <div className="space-y-8">
        <h1 className="text-3xl font-semibold tracking-tight">{messages.projects.editProject}</h1>
        <AuthNotice
          title={messages.projects.singleUnavailableTitle}
          message={projectResult.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  if (!clientsResult.ok) {
    return (
      <div className="space-y-8">
        <h1 className="text-3xl font-semibold tracking-tight">{messages.projects.editProject}</h1>
        <AuthNotice
          title={messages.projects.clientsUnavailableTitle}
          message={clientsResult.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  const project = projectResult.project;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link
          href={`/projects/${project.id}`}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          <span aria-hidden="true">←</span> {messages.projects.backToPrefix}
          {project.name}
        </Link>

        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">
            {messages.projects.editTitlePrefix}
            {project.name}
          </h1>
          <p className="text-muted-foreground">{messages.projects.editSubtitle}</p>
        </header>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{messages.projects.detailsCardTitle}</h2>
          </CardTitle>
          <CardDescription>{messages.projects.detailsCardDescEdit}</CardDescription>
        </CardHeader>

        <CardContent>
          <ProjectForm
            action={updateProjectAction}
            clients={clientsResult.clients}
            projectId={project.id}
            initialValues={projectFormValuesFromProject(project)}
            submitLabel={messages.projects.editSubmit}
            pendingLabel={messages.common.saving}
            cancelHref={`/projects/${project.id}`}
          />
        </CardContent>
      </Card>
    </div>
  );
}
