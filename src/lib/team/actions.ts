"use server";

import { revalidatePath } from "next/cache";

import { logAuthFailure } from "@/lib/auth/errors";
import { requireAuthenticatedUser } from "@/lib/auth/user";
import { checkResourceLimit } from "@/lib/billing/plans";
import { getUserSubscription } from "@/lib/billing/queries";
import { readFormString, toFieldErrors } from "@/lib/forms/form-state";
import { assignableRoleSchema, inviteMemberSchema } from "@/lib/validation/team";

import {
  inviteErrorState,
  inviteNoticeState,
  readInviteFormValues,
  type InviteMemberFormState,
} from "./form-state";
import {
  inviteTeamMember,
  listTeamMembers,
  removeTeamMember,
  updateTeamMemberRole,
} from "./queries";

const CHECK_FIELDS_MESSAGE = "Check the highlighted fields and try again.";

/** 邀请新成员加入工作空间，并在服务端强制校验订阅席位配额。 */
export async function inviteMemberAction(
  _previousState: InviteMemberFormState,
  formData: FormData,
): Promise<InviteMemberFormState> {
  const submitted = readInviteFormValues(formData);
  const parsed = inviteMemberSchema.safeParse(submitted);

  if (!parsed.success) {
    return inviteErrorState(CHECK_FIELDS_MESSAGE, {
      fieldErrors: toFieldErrors(parsed.error),
      values: submitted,
    });
  }

  const auth = await requireAuthenticatedUser("invite_member");

  if (!auth.ok) {
    logAuthFailure(auth.failure);
    return inviteErrorState(auth.failure.message, { values: submitted });
  }

  // 服务端配额校验：防止绕过 UI 突破套餐席位上限
  const [subscription, currentTeam] = await Promise.all([
    getUserSubscription(auth.user.id),
    listTeamMembers(auth.user.id),
  ]);

  if (currentTeam.ok) {
    const seatCount = Math.max(currentTeam.members.length, 1);
    const entitlement = checkResourceLimit(subscription.effectivePlan, "teamMembers", seatCount);

    if (!entitlement.allowed) {
      return inviteErrorState(entitlement.message, { values: submitted });
    }
  }

  const result = await inviteTeamMember(auth.user.id, parsed.data);

  if (!result.ok) {
    return inviteErrorState(result.failure.message, { values: submitted });
  }

  revalidatePath("/team");
  revalidatePath("/billing");

  return inviteNoticeState(`Invited ${result.member.email} as ${result.member.role}.`);
}

/** 调整团队成员角色（服务端禁止修改 Owner）。 */
export async function updateMemberRoleAction(formData: FormData): Promise<void> {
  const memberId = readFormString(formData, "memberId");
  const nextRole = readFormString(formData, "role");
  const parsedRole = assignableRoleSchema.safeParse(nextRole);

  if (!parsedRole.success) {
    return;
  }

  const auth = await requireAuthenticatedUser("update_member_role");
  if (!auth.ok) {
    logAuthFailure(auth.failure);
    return;
  }

  const result = await updateTeamMemberRole(auth.user.id, memberId, parsedRole.data);
  if (!result.ok) {
    return;
  }

  revalidatePath("/team");
}

/** 移除团队成员（服务端禁止移除 Owner）。 */
export async function removeMemberAction(formData: FormData): Promise<void> {
  const memberId = readFormString(formData, "memberId");

  const auth = await requireAuthenticatedUser("remove_member");
  if (!auth.ok) {
    logAuthFailure(auth.failure);
    return;
  }

  const result = await removeTeamMember(auth.user.id, memberId);
  if (!result.ok) {
    return;
  }

  revalidatePath("/team");
  revalidatePath("/billing");
}
