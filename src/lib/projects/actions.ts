"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { logAuthFailure } from "@/lib/auth/errors";
import { requireAuthenticatedUser } from "@/lib/auth/user";
import { readFormString, toFieldErrors } from "@/lib/forms/form-state";
import { projectSchema } from "@/lib/validation/projects";

import { errorState, readProjectFormValues, type ProjectFormState } from "./form-state";
import { createProject, deleteProject, updateProject } from "./queries";

const CHECK_FIELDS_MESSAGE = "Check the highlighted fields and try again.";

/** 创建项目并跳转到其详情页。 */
export async function createProjectAction(
  _previousState: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  const submitted = readProjectFormValues(formData);
  const parsed = projectSchema.safeParse(submitted);

  if (!parsed.success) {
    return errorState(CHECK_FIELDS_MESSAGE, {
      fieldErrors: toFieldErrors(parsed.error),
      values: submitted,
    });
  }

  const auth = await requireAuthenticatedUser("create_project");

  if (!auth.ok) {
    logAuthFailure(auth.failure);

    return errorState(auth.failure.message, { values: submitted });
  }

  const result = await createProject(auth.user.id, parsed.data);

  if (!result.ok) {
    return errorState(result.failure.message, { values: submitted });
  }

  revalidatePath("/projects");
  revalidatePath(`/clients/${result.project.clientId}`);

  redirect(`/projects/${result.project.id}`);
}

/** 更新项目并返回其详情页。 */
export async function updateProjectAction(
  _previousState: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  const submitted = readProjectFormValues(formData);
  const submittedId = readFormString(formData, "projectId");
  const parsed = projectSchema.safeParse(submitted);

  if (!parsed.success) {
    return errorState(CHECK_FIELDS_MESSAGE, {
      fieldErrors: toFieldErrors(parsed.error),
      values: submitted,
    });
  }

  const auth = await requireAuthenticatedUser("update_project");

  if (!auth.ok) {
    logAuthFailure(auth.failure);

    return errorState(auth.failure.message, { values: submitted });
  }

  const result = await updateProject(auth.user.id, submittedId, parsed.data);

  if (!result.ok) {
    return errorState(result.failure.message, { values: submitted });
  }

  revalidatePath("/projects");
  revalidatePath(`/projects/${result.project.id}`);
  revalidatePath(`/clients/${result.project.clientId}`);

  redirect(`/projects/${result.project.id}`);
}

/** 删除项目并返回项目列表页。 */
export async function deleteProjectAction(
  _previousState: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  const submittedId = readFormString(formData, "projectId");

  const auth = await requireAuthenticatedUser("delete_project");

  if (!auth.ok) {
    logAuthFailure(auth.failure);

    return errorState(auth.failure.message);
  }

  const result = await deleteProject(auth.user.id, submittedId);

  if (!result.ok) {
    return errorState(result.failure.message);
  }

  revalidatePath("/projects");
  revalidatePath(`/clients/${result.clientId}`);

  redirect("/projects");
}
