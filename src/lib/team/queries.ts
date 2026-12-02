import "server-only";

import { isPublicEnvConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isTeamMemberId, type InviteMemberInput } from "@/lib/validation/team";
import type { Database, TeamMemberStatus, TeamRole } from "@/types/database";

import { createTeamFailure, describeTeamFailure, logTeamFailure, type TeamFailure } from "./errors";

type TeamMemberRow = Omit<Database["public"]["Tables"]["team_members"]["Row"], "user_id">;

const TEAM_COLUMNS = "id, email, full_name, role, status, created_at, updated_at";

export type TeamMember = {
  id: string;
  email: string;
  fullName: string | null;
  role: TeamRole;
  status: TeamMemberStatus;
  createdAt: string;
  updatedAt: string;
};

export type TeamListResult =
  { ok: true; members: TeamMember[] } | { ok: false; failure: TeamFailure };

export type TeamMemberResult =
  { ok: true; member: TeamMember } | { ok: false; failure: TeamFailure };

export type TeamDeleteResult = { ok: true } | { ok: false; failure: TeamFailure };

function toTeamMember(row: TeamMemberRow): TeamMember {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listTeamMembers(userId: string): Promise<TeamListResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTeamFailure("not_configured", "list_team") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("team_members")
      .select(TEAM_COLUMNS)
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (error) {
      const failure = describeTeamFailure(error, "list_team");
      logTeamFailure(failure);
      return { ok: false, failure };
    }

    return { ok: true, members: ((data ?? []) as TeamMemberRow[]).map(toTeamMember) };
  } catch (error) {
    const failure = describeTeamFailure(error, "list_team");
    logTeamFailure(failure);
    return { ok: false, failure };
  }
}

export async function inviteTeamMember(
  userId: string,
  input: InviteMemberInput,
): Promise<TeamMemberResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTeamFailure("not_configured", "invite_member") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("team_members")
      .insert({
        email: input.email,
        full_name: input.fullName,
        role: input.role,
        status: "invited",
        user_id: userId,
      })
      .select(TEAM_COLUMNS)
      .single();

    if (error) {
      const failure = describeTeamFailure(error, "invite_member");
      logTeamFailure(failure);
      return { ok: false, failure };
    }

    return { ok: true, member: toTeamMember(data as TeamMemberRow) };
  } catch (error) {
    const failure = describeTeamFailure(error, "invite_member");
    logTeamFailure(failure);
    return { ok: false, failure };
  }
}

export async function updateTeamMemberRole(
  userId: string,
  memberId: string,
  role: Exclude<TeamRole, "owner">,
): Promise<TeamMemberResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTeamFailure("not_configured", "update_member_role") };
  }

  if (!isTeamMemberId(memberId)) {
    return { ok: false, failure: createTeamFailure("not_found", "update_member_role") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    // 禁止降级 owner 角色（同时用 .neq("role", "owner") 保障服务端原子安全）
    const { data, error } = await supabase
      .from("team_members")
      .update({ role })
      .eq("id", memberId)
      .eq("user_id", userId)
      .neq("role", "owner")
      .select(TEAM_COLUMNS)
      .maybeSingle();

    if (error) {
      const failure = describeTeamFailure(error, "update_member_role");
      logTeamFailure(failure);
      return { ok: false, failure };
    }

    if (!data) {
      return { ok: false, failure: createTeamFailure("owner_protected", "update_member_role") };
    }

    return { ok: true, member: toTeamMember(data as TeamMemberRow) };
  } catch (error) {
    const failure = describeTeamFailure(error, "update_member_role");
    logTeamFailure(failure);
    return { ok: false, failure };
  }
}

export async function removeTeamMember(
  userId: string,
  memberId: string,
): Promise<TeamDeleteResult> {
  if (!isPublicEnvConfigured()) {
    return { ok: false, failure: createTeamFailure("not_configured", "remove_member") };
  }

  if (!isTeamMemberId(memberId)) {
    return { ok: false, failure: createTeamFailure("not_found", "remove_member") };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("team_members")
      .delete()
      .eq("id", memberId)
      .eq("user_id", userId)
      .neq("role", "owner")
      .select("id")
      .maybeSingle();

    if (error) {
      const failure = describeTeamFailure(error, "remove_member");
      logTeamFailure(failure);
      return { ok: false, failure };
    }

    if (!data) {
      return { ok: false, failure: createTeamFailure("owner_protected", "remove_member") };
    }

    return { ok: true };
  } catch (error) {
    const failure = describeTeamFailure(error, "remove_member");
    logTeamFailure(failure);
    return { ok: false, failure };
  }
}
