import { readFormString, type FieldErrors } from "@/lib/forms/form-state";
import type { ProjectStatus } from "@/types/database";

/**
 * 项目创建、编辑与删除表单共享的状态模型。
 * 放在 `actions.ts` 之外，以便 Client Component 直接导入而不依赖 `"use server"`。
 */
export type ProjectFormValues = {
  clientId: string;
  name: string;
  description: string;
  status: string;
  value: string;
  startDate: string;
  dueDate: string;
};

export type ProjectFormState = {
  status: "idle" | "error" | "notice";
  message: string | null;
  fieldErrors: FieldErrors;
  values: ProjectFormValues;
};

export const EMPTY_PROJECT_FORM_VALUES: ProjectFormValues = {
  clientId: "",
  name: "",
  description: "",
  status: "planning",
  value: "0",
  startDate: "",
  dueDate: "",
};

export const INITIAL_PROJECT_FORM_STATE: ProjectFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  values: EMPTY_PROJECT_FORM_VALUES,
};

export function errorState(
  message: string,
  options: {
    fieldErrors?: FieldErrors;
    values?: Partial<ProjectFormValues>;
  } = {},
): ProjectFormState {
  return {
    status: "error",
    message,
    fieldErrors: options.fieldErrors ?? {},
    values: { ...EMPTY_PROJECT_FORM_VALUES, ...options.values },
  };
}

export function noticeState(
  message: string,
  values: Partial<ProjectFormValues> = {},
): ProjectFormState {
  return {
    status: "notice",
    message,
    fieldErrors: {},
    values: { ...EMPTY_PROJECT_FORM_VALUES, ...values },
  };
}

export function readProjectFormValues(formData: FormData): ProjectFormValues {
  return {
    clientId: readFormString(formData, "clientId"),
    name: readFormString(formData, "name"),
    description: readFormString(formData, "description"),
    status: readFormString(formData, "status"),
    value: readFormString(formData, "value"),
    startDate: readFormString(formData, "startDate"),
    dueDate: readFormString(formData, "dueDate"),
  };
}

export function projectFormValuesFromProject(project: {
  clientId: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  value: number;
  startDate: string | null;
  dueDate: string | null;
}): ProjectFormValues {
  return {
    clientId: project.clientId,
    name: project.name,
    description: project.description ?? "",
    status: project.status,
    value: String(project.value),
    startDate: project.startDate ?? "",
    dueDate: project.dueDate ?? "",
  };
}

/** 格式化项目金额（固定美元两位小数，V1.0 单币种无多币种逻辑）。 */
export function formatProjectValue(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
