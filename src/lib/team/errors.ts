/** 团队与 RBAC 数据层安全错误映射。 */

export type TeamFailureCode =
  | "not_configured"
  | "not_found"
  | "already_member"
  | "owner_protected"
  | "plan_limit_reached"
  | "invalid_input"
  | "session_expired"
  | "service_unavailable"
  | "unexpected";

export type TeamOperation = "list_team" | "invite_member" | "update_member_role" | "remove_member";

export type TeamFailureDiagnostic = {
  operation: TeamOperation;
  upstreamName: string;
  upstreamCode: string | null;
  upstreamStatus: number | null;
};

export type TeamFailure = {
  code: TeamFailureCode;
  message: string;
  diagnostic: TeamFailureDiagnostic;
};

const MESSAGES: Record<TeamFailureCode, string> = {
  not_configured:
    "Team data is not available because Supabase is not configured for this environment.",
  not_found: "That team member could not be found.",
  already_member: "That email address is already part of this workspace.",
  owner_protected: "The workspace owner role cannot be downgraded or removed.",
  plan_limit_reached:
    "You have reached your plan's team seat limit. Upgrade in Billing & Plans to invite more members.",
  invalid_input: "Those details were not accepted. Check the entries and try again.",
  session_expired: "Your session has expired. Please sign in again.",
  service_unavailable: "Team data is temporarily unavailable. Please try again in a moment.",
  unexpected: "Something went wrong. Please try again.",
};

const INVALID_INPUT_CODES = new Set(["23514", "23502", "22001", "22P02"]);

export function createTeamFailure(code: TeamFailureCode, operation: TeamOperation): TeamFailure {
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

export function describeTeamFailure(error: unknown, operation: TeamOperation): TeamFailure {
  const diagnostic: TeamFailureDiagnostic = {
    operation,
    upstreamName: error instanceof Error && error.name ? error.name : typeof error,
    upstreamCode: null,
    upstreamStatus: null,
  };

  const withDiagnostic = (code: TeamFailureCode): TeamFailure => ({
    code,
    message: MESSAGES[code],
    diagnostic,
  });

  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code?: unknown }).code ?? "");
    diagnostic.upstreamCode = code || null;

    if (code === "23505") {
      return withDiagnostic("already_member");
    }

    if (code === "PGRST116") {
      return withDiagnostic("not_found");
    }

    if (INVALID_INPUT_CODES.has(code)) {
      return withDiagnostic("invalid_input");
    }

    if (code === "42501") {
      return withDiagnostic("session_expired");
    }

    return withDiagnostic("unexpected");
  }

  if (error instanceof TypeError) {
    return withDiagnostic("service_unavailable");
  }

  return withDiagnostic("unexpected");
}

export function logTeamFailure(failure: TeamFailure): void {
  const { operation, upstreamName, upstreamCode, upstreamStatus } = failure.diagnostic;
  console.error(
    `[clientflow:team] ${operation} failed (${failure.code}) ` +
      `upstream=${upstreamName} code=${upstreamCode ?? "-"} status=${upstreamStatus ?? "-"}`,
  );
}
