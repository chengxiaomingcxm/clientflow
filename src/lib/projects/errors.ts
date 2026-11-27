/**
 * 将项目数据层错误映射为安全、固定、可展示给用户的提示文案。
 *
 * 与 `src/lib/clients/errors.ts` 遵循同样原则：
 *  1. 绝不向浏览器暴露 PostgreSQL/PostgREST 原始报错、表名或策略名；
 *  2. 不存在的记录、他租户记录与非法 UUID 统一返回 `not_found`。
 */

export type ProjectFailureCode =
  | "not_configured"
  | "not_found"
  | "invalid_client"
  | "has_tasks"
  | "invalid_input"
  | "session_expired"
  | "service_unavailable"
  | "unexpected";

export type ProjectOperation =
  "list_projects" | "load_project" | "create_project" | "update_project" | "delete_project";

export type ProjectFailureDiagnostic = {
  operation: ProjectOperation;
  upstreamName: string;
  upstreamCode: string | null;
  upstreamStatus: number | null;
};

export type ProjectFailure = {
  code: ProjectFailureCode;
  message: string;
  diagnostic: ProjectFailureDiagnostic;
};

const MESSAGES: Record<ProjectFailureCode, string> = {
  not_configured:
    "Project data is not available because Supabase is not configured for this environment. Copy .env.example to .env.local and add your Supabase project values.",
  not_found: "That project could not be found.",
  invalid_client:
    "The selected client could not be found. Choose one of your clients and try again.",
  has_tasks:
    "This project still has tasks. Delete or move those tasks before deleting the project.",
  invalid_input: "Those details were not accepted. Check the entries and try again.",
  session_expired: "Your session has expired. Please sign in again.",
  service_unavailable: "Project data is temporarily unavailable. Please try again in a moment.",
  unexpected: "Something went wrong. Please try again.",
};

const INVALID_INPUT_CODES = new Set(["23514", "23502", "22001", "22P02"]);
const INSUFFICIENT_PRIVILEGE_CODES = new Set(["42501"]);
const NO_ROWS_CODES = new Set(["PGRST116"]);

export function createProjectFailure(
  code: ProjectFailureCode,
  operation: ProjectOperation,
): ProjectFailure {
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

export function describeProjectFailure(
  error: unknown,
  operation: ProjectOperation,
): ProjectFailure {
  const diagnostic: ProjectFailureDiagnostic = {
    operation,
    upstreamName: nameOf(error),
    upstreamCode: null,
    upstreamStatus: null,
  };

  const withDiagnostic = (code: ProjectFailureCode): ProjectFailure => ({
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

    if (code === "23503") {
      if (operation === "delete_project") {
        return withDiagnostic("has_tasks");
      }

      if (operation === "create_project" || operation === "update_project") {
        return withDiagnostic("invalid_client");
      }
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

export function logProjectFailure(failure: ProjectFailure): void {
  const { operation, upstreamName, upstreamCode, upstreamStatus } = failure.diagnostic;

  console.error(
    `[clientflow:projects] ${operation} failed (${failure.code}) ` +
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
