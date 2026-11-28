"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { logAuthFailure } from "@/lib/auth/errors";
import { requireAuthenticatedUser } from "@/lib/auth/user";
import { readFormString, toFieldErrors } from "@/lib/forms/form-state";
import { taskSchema, taskStatusSchema } from "@/lib/validation/tasks";

import { errorState, readTaskFormValues, type TaskFormState } from "./form-state";
import { createTask, deleteTask, updateTask, updateTaskStatus } from "./queries";

const CHECK_FIELDS_MESSAGE = "Check the highlighted fields and try again.";

/** 创建任务并跳转到所属项目详情页。 */
export async function createTaskAction(
  _previousState: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const submitted = readTaskFormValues(formData);
  const parsed = taskSchema.safeParse(submitted);

  if (!parsed.success) {
    return errorState(CHECK_FIELDS_MESSAGE, {
      fieldErrors: toFieldErrors(parsed.error),
      values: submitted,
    });
  }

  const auth = await requireAuthenticatedUser("create_task");

  if (!auth.ok) {
    logAuthFailure(auth.failure);
    return errorState(auth.failure.message, { values: submitted });
  }

  const result = await createTask(auth.user.id, parsed.data);

  if (!result.ok) {
    return errorState(result.failure.message, { values: submitted });
  }

  revalidatePath("/tasks");
  revalidatePath(`/projects/${result.task.projectId}`);

  redirect(`/projects/${result.task.projectId}`);
}

/** 更新任务并跳转到所属项目详情页。 */
export async function updateTaskAction(
  _previousState: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const submitted = readTaskFormValues(formData);
  const submittedId = readFormString(formData, "taskId");
  const parsed = taskSchema.safeParse(submitted);

  if (!parsed.success) {
    return errorState(CHECK_FIELDS_MESSAGE, {
      fieldErrors: toFieldErrors(parsed.error),
      values: submitted,
    });
  }

  const auth = await requireAuthenticatedUser("update_task");

  if (!auth.ok) {
    logAuthFailure(auth.failure);
    return errorState(auth.failure.message, { values: submitted });
  }

  const result = await updateTask(auth.user.id, submittedId, parsed.data);

  if (!result.ok) {
    return errorState(result.failure.message, { values: submitted });
  }

  revalidatePath("/tasks");
  revalidatePath(`/projects/${result.task.projectId}`);

  redirect(`/projects/${result.task.projectId}`);
}

/** 快捷切换任务状态（停留在当前页面并刷新任务列表与项目进度）。 */
export async function updateTaskStatusAction(formData: FormData): Promise<void> {
  const taskId = readFormString(formData, "taskId");
  const nextStatus = readFormString(formData, "status");
  const parsedStatus = taskStatusSchema.safeParse(nextStatus);

  if (!parsedStatus.success) {
    return;
  }

  const auth = await requireAuthenticatedUser("update_task");

  if (!auth.ok) {
    logAuthFailure(auth.failure);
    return;
  }

  const result = await updateTaskStatus(auth.user.id, taskId, parsedStatus.data);

  if (!result.ok) {
    return;
  }

  revalidatePath("/tasks");
  revalidatePath(`/projects/${result.task.projectId}`);
}

/** 删除任务并返回所属项目详情页。 */
export async function deleteTaskAction(
  _previousState: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const submittedId = readFormString(formData, "taskId");

  const auth = await requireAuthenticatedUser("delete_task");

  if (!auth.ok) {
    logAuthFailure(auth.failure);
    return errorState(auth.failure.message);
  }

  const result = await deleteTask(auth.user.id, submittedId);

  if (!result.ok) {
    return errorState(result.failure.message);
  }

  revalidatePath("/tasks");
  revalidatePath(`/projects/${result.projectId}`);

  redirect(`/projects/${result.projectId}`);
}
