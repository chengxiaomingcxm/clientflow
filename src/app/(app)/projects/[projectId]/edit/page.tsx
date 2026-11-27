import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { ProjectForm } from "@/components/projects/project-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { listClients } from "@/lib/clients/queries";
import { updateProjectAction } from "@/lib/projects/actions";
import { projectFormValuesFromProject } from "@/lib/projects/form-state";
import { getProjectById } from "@/lib/projects/queries";

export const metadata: Metadata = {
  title: "Edit project | ClientFlow",
};

/** 编辑项目页（Phase 3）。 */
export default async function EditProjectPage(props: PageProps<"/projects/[projectId]/edit">) {
  const { projectId } = await props.params;

  const current = await getCurrentUser();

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
        <h1 className="text-3xl font-semibold tracking-tight">Edit project</h1>
        <AuthNotice
          title="This project is unavailable"
          message={projectResult.failure.message}
          variant="destructive"
        />
      </div>
    );
  }

  if (!clientsResult.ok) {
    return (
      <div className="space-y-8">
        <h1 className="text-3xl font-semibold tracking-tight">Edit project</h1>
        <AuthNotice
          title="Clients are unavailable"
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
          <span aria-hidden="true">←</span> Back to {project.name}
        </Link>

        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Edit {project.name}</h1>
          <p className="text-muted-foreground">
            Update the project status, client, timeline, value or description.
          </p>
        </header>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Project details</h2>
          </CardTitle>
          <CardDescription>Changes are saved to your account immediately.</CardDescription>
        </CardHeader>

        <CardContent>
          <ProjectForm
            action={updateProjectAction}
            clients={clientsResult.clients}
            projectId={project.id}
            initialValues={projectFormValuesFromProject(project)}
            submitLabel="Save changes"
            pendingLabel="Saving…"
            cancelHref={`/projects/${project.id}`}
          />
        </CardContent>
      </Card>
    </div>
  );
}
