import { readFormString, type FieldErrors } from "@/lib/forms/form-state";
import type { TaskPriority, TaskStatus } from "@/types/database";

export type TaskFormValues = {
  projectId: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  dueDate: string;
};

export type TaskFormState = {
  status: "idle" | "error" | "notice";
  message: string | null;
  fieldErrors: FieldErrors;
  values: TaskFormValues;
};

export const EMPTY_TASK_FORM_VALUES: TaskFormValues = {
  projectId: "",
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  dueDate: "",
};

export const INITIAL_TASK_FORM_STATE: TaskFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  values: EMPTY_TASK_FORM_VALUES,
};

export function errorState(
  message: string,
  options: {
    fieldErrors?: FieldErrors;
    values?: Partial<TaskFormValues>;
  } = {},
): TaskFormState {
  return {
    status: "error",
    message,
    fieldErrors: options.fieldErrors ?? {},
    values: { ...EMPTY_TASK_FORM_VALUES, ...options.values },
  };
}

export function readTaskFormValues(formData: FormData): TaskFormValues {
  return {
    projectId: readFormString(formData, "projectId"),
    title: readFormString(formData, "title"),
    description: readFormString(formData, "description"),
    status: readFormString(formData, "status"),
    priority: readFormString(formData, "priority"),
    dueDate: readFormString(formData, "dueDate"),
  };
}

export function taskFormValuesFromTask(task: {
  projectId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
}): TaskFormValues {
  return {
    projectId: task.projectId,
    title: task.title,
    description: task.description ?? "",
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate ?? "",
  };
}
