import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthNotice } from "@/components/auth/auth-notice";
import { InviteMemberForm } from "@/components/team/invite-member-form";
import { PermissionsMatrix } from "@/components/team/permissions-matrix";
import { TeamRoster } from "@/components/team/team-roster";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildLoginPath } from "@/lib/auth/redirect";
import { getCurrentUser } from "@/lib/auth/user";
import { checkResourceLimit, getPlanDefinition } from "@/lib/billing/plans";
import { getUserSubscription } from "@/lib/billing/queries";
import { listTeamMembers, type TeamMember } from "@/lib/team/queries";

export const metadata: Metadata = {
  title: "Team & Roles | ClientFlow",
};

/** 团队与 RBAC 角色管理页（受服务端鉴权与 RLS 保护）。 */
export default async function TeamPage() {
  const current = await getCurrentUser();

  if (current.status !== "authenticated") {
    redirect(buildLoginPath("/team"));
  }

  const [teamResult, subscription] = await Promise.all([
    listTeamMembers(current.user.id),
    getUserSubscription(current.user.id),
  ]);

  const plan = getPlanDefinition(subscription.effectivePlan);

  // 如果用户尚未执行 V1.5 SQL 迁移或表为空，兜底展示当前登录用户作为 Workspace Owner
  const members: TeamMember[] =
    teamResult.ok && teamResult.members.length > 0
      ? teamResult.members
      : [
          {
            id: current.user.id,
            email: current.user.email ?? "owner@workspace.local",
            fullName: null,
            role: "owner",
            status: "active",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ];

  const seatCheck = checkResourceLimit(subscription.effectivePlan, "teamMembers", members.length);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Team &amp; Roles</h1>
        <p className="text-muted-foreground">
          Manage workspace seats and Role-Based Access Control (Owner, Admin, Member, Viewer).
        </p>
      </header>

      {!teamResult.ok ? (
        <AuthNotice
          title="Team database migration pending"
          message="Apply the latest SQL migration (20261202000000_add_billing_and_team_rbac.sql) in Supabase to persist invited team members."
          variant="default"
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Invite a teammate</h2>
          </CardTitle>
          <CardDescription>
            {plan.limits.maxTeamMembers === null
              ? `${plan.name} plan · ${members.length} active seats (unlimited)`
              : `${plan.name} plan · ${members.length} of ${plan.limits.maxTeamMembers} seat(s) used`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InviteMemberForm
            seatLimitReached={!seatCheck.allowed}
            seatLimitMessage={!seatCheck.allowed ? seatCheck.message : undefined}
          />
        </CardContent>
      </Card>

      <section aria-labelledby="roster-heading" className="space-y-4">
        <h2 id="roster-heading" className="text-xl font-semibold tracking-tight">
          Workspace members ({members.length})
        </h2>
        <TeamRoster members={members} />
      </section>

      <PermissionsMatrix highlightRole="owner" />
    </div>
  );
}
