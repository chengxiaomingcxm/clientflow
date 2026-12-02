import { readFormString, type FieldErrors } from "@/lib/forms/form-state";

export type InviteMemberFormValues = {
  email: string;
  fullName: string;
  role: string;
};

export type InviteMemberFormState = {
  status: "idle" | "error" | "notice";
  message: string | null;
  fieldErrors: FieldErrors;
  values: InviteMemberFormValues;
};

export const EMPTY_INVITE_VALUES: InviteMemberFormValues = {
  email: "",
  fullName: "",
  role: "member",
};

export const INITIAL_INVITE_FORM_STATE: InviteMemberFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  values: EMPTY_INVITE_VALUES,
};

export function readInviteFormValues(formData: FormData): InviteMemberFormValues {
  return {
    email: readFormString(formData, "email"),
    fullName: readFormString(formData, "fullName"),
    role: readFormString(formData, "role"),
  };
}

export function inviteErrorState(
  message: string,
  options: { fieldErrors?: FieldErrors; values?: Partial<InviteMemberFormValues> } = {},
): InviteMemberFormState {
  return {
    status: "error",
    message,
    fieldErrors: options.fieldErrors ?? {},
    values: { ...EMPTY_INVITE_VALUES, ...options.values },
  };
}

export function inviteNoticeState(message: string): InviteMemberFormState {
  return {
    status: "notice",
    message,
    fieldErrors: {},
    values: EMPTY_INVITE_VALUES,
  };
}
