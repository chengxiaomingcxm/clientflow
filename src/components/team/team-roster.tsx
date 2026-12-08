"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { RoleBadge } from "@/components/team/role-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { removeMemberAction, updateMemberRoleAction } from "@/lib/team/actions";
import type { TeamMember } from "@/lib/team/queries";
import { ASSIGNABLE_ROLES } from "@/lib/validation/team";

const ROLE_SELECT_CLASS =
  "h-8 rounded-md border border-input bg-transparent px-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function TeamRoster({ members }: { members: TeamMember[] }) {
  const { messages } = useLocale();

  return (
    <ul aria-label={messages.team.rosterAriaLabel} className="space-y-3">
      {members.map((member) => {
        const isOwner = member.role === "owner";

        return (
          <li key={member.id}>
            <Card size="sm">
              <CardContent className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{member.fullName ?? member.email}</span>
                    <RoleBadge role={member.role} />
                    {member.status === "invited" ? (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                        {messages.team.pendingInviteBadge}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground">{member.email}</p>
                </div>

                {isOwner ? (
                  <span className="text-xs text-muted-foreground">
                    {messages.team.workspaceOwnerLabel}
                  </span>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={updateMemberRoleAction} className="flex items-center gap-2">
                      <input type="hidden" name="memberId" value={member.id} />
                      <select
                        aria-label={`${messages.team.roleForPrefix}${member.email}`}
                        name="role"
                        defaultValue={member.role}
                        className={ROLE_SELECT_CLASS}
                      >
                        {ASSIGNABLE_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {messages.teamRole[role]}
                          </option>
                        ))}
                      </select>
                      <Button type="submit" variant="outline" size="sm">
                        {messages.team.saveRoleBtn}
                      </Button>
                    </form>

                    <form action={removeMemberAction}>
                      <input type="hidden" name="memberId" value={member.id} />
                      <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                        {messages.team.removeBtn}
                      </Button>
                    </form>
                  </div>
                )}
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
