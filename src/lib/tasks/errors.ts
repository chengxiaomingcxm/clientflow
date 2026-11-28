/**
 * 将任务数据层错误映射为安全、固定的用户提示文案，绝不透出数据库内部信息。
 */

export type TaskFailureCode =
  | "not_configured"
  | "not_found"
  | "invalid_project"
  | "invalid_input"
  | "session_expired"
  | "service_unavailable"
  | "unexpected";

export type TaskOperation =
  "list_tasks" | "load_task" | "create_task" | "update_task" | "delete_task";

export type TaskFailureDiagnostic = {
  operation: TaskOperation;
  upstreamName: string;
  upstreamCode: string | null;
  upstreamStatus: number | null;
};

export type TaskFailure = {
  code: TaskFailureCode;
  message: string;
  diagnostic: TaskFailureDiagnostic;
};

const MESSAGES: Record<TaskFailureCode, string> = {
  not_configured:
    "Task data is not available because Supabase is not configured for this environment. Copy .env.example to .env.local and add your Supabase project values.",
  not_found: "That task could not be found.",
  invalid_project:
    "The selected project could not be found. Choose one of your projects and try again.",
  invalid_input: "Those details were not accepted. Check the entries and try again.",
  session_expired: "Your session has expired. Please sign in again.",
  service_unavailable: "Task data is temporarily unavailable. Please try again in a moment.",
  unexpected: "Something went wrong. Please try again.",
};

const INVALID_INPUT_CODES = new Set(["23514", "23502", "22001", "22P02"]);
const INSUFFICIENT_PRIVILEGE_CODES = new Set(["42501"]);
const NO_ROWS_CODES = new Set(["PGRST116"]);

export function createTaskFailure(code: TaskFailureCode, operation: TaskOperation): TaskFailure {
  return {
    code,
    message: MESSAGES[code],
    diagnostic: {
      operation,
      upstreamName: "clientflow",
      upstreamCode: null,
      upstreamStatus: null,
    },
  };
}

export function describeTaskFailure(error: unknown, operation: TaskOperation): TaskFailure {
  const diagnostic: TaskFailureDiagnostic = {
    operation,
    upstreamName: nameOf(error),
    upstreamCode: null,
    upstreamStatus: null,
  };

  const withDiagnostic = (code: TaskFailureCode): TaskFailure => ({
    code,
    message: MESSAGES[code],
    diagnostic,
  });

  if (isErrorWithCode(error)) {
    const { code } = error;
    diagnostic.upstreamCode = code;
    diagnostic.upstreamStatus = statusOf(error);

    if (NO_ROWS_CODES.has(code)) {
      return withDiagnostic("not_found");
    }

    if (code === "23503" && (operation === "create_task" || operation === "update_task")) {
      return withDiagnostic("invalid_project");
    }

    if (INVALID_INPUT_CODES.has(code)) {
      return withDiagnostic("invalid_input");
    }

    if (INSUFFICIENT_PRIVILEGE_CODES.has(code)) {
      return withDiagnostic("session_expired");
    }

    return withDiagnostic("unexpected");
  }

  if (error instanceof TypeError) {
    return withDiagnostic("service_unavailable");
  }

  return withDiagnostic("unexpected");
}

export function logTaskFailure(failure: TaskFailure): void {
  const { operation, upstreamName, upstreamCode, upstreamStatus } = failure.diagnostic;

  console.error(
    `[clientflow:tasks] ${operation} failed (${failure.code}) ` +
      `upstream=${upstreamName} code=${upstreamCode ?? "-"} status=${upstreamStatus ?? "-"}`,
  );
}

function isErrorWithCode(error: unknown): error is { code: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string" &&
    (error as { code: string }).code.length > 0
  );
}

function nameOf(error: unknown): string {
  if (error instanceof Error && typeof error.name === "string" && error.name.length > 0) {
    return error.name;
  }

  return typeof error;
}

function statusOf(error: unknown): number | null {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") {
      return status;
    }
  }

  return null;
}
