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
import { getServerLocale } from "@/lib/i18n/server";
import { listTeamMembers, type TeamMember } from "@/lib/team/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getServerLocale();
  return { title: messages.team.metaTitle };
}

/** 团队与 RBAC 角色管理页（受服务端鉴权与 RLS 保护）。 */
export default async function TeamPage() {
  const [current, { messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);

  if (current.status !== "authenticated") {
    redirect(buildLoginPath("/team"));
  }

  const [teamResult, subscription] = await Promise.all([
    listTeamMembers(current.user.id),
    getUserSubscription(current.user.id),
  ]);

  const plan = getPlanDefinition(subscription.effectivePlan);
  const localizedPlanName = messages.plans[subscription.effectivePlan].name;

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
        <h1 className="text-3xl font-semibold tracking-tight">{messages.team.title}</h1>
        <p className="text-muted-foreground">{messages.team.subtitle}</p>
      </header>

      {!teamResult.ok ? (
        <AuthNotice
          title={messages.team.migrationPendingTitle}
          message={messages.team.migrationPendingMessage}
          variant="default"
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{messages.team.inviteCardTitle}</h2>
          </CardTitle>
          <CardDescription>
            {plan.limits.maxTeamMembers === null
              ? `${localizedPlanName} · ${members.length}${messages.team.seatsUnlimitedSuffix}`
              : `${localizedPlanName} · ${members.length}${messages.team.seatsUsedMiddle}${plan.limits.maxTeamMembers}${messages.team.seatsUsedSuffix}`}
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
          {messages.team.membersCountPrefix}
          {members.length}
          {messages.team.membersCountSuffix}
        </h2>
        <TeamRoster members={members} />
      </section>

      <PermissionsMatrix highlightRole="owner" />
    </div>
  );
}
