"use client";

import { Check, Minus } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { RoleBadge } from "@/components/team/role-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PERMISSION_MATRIX_ROWS, TEAM_ROLES, hasPermission } from "@/lib/auth/permissions";
import type { TeamRole } from "@/types/database";

/** 角色权限对照表（在 `/team` 与 `/demo` 共用）。 */
export function PermissionsMatrix({ highlightRole }: { highlightRole?: TeamRole }) {
  const { messages } = useLocale();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{messages.permissions.title}</h2>
        </CardTitle>
        <CardDescription>{messages.permissions.description}</CardDescription>
      </CardHeader>

      <CardContent className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-2 pr-4 font-medium text-muted-foreground">
                {messages.permissions.capabilityHeader}
              </th>
              {TEAM_ROLES.map((role) => (
                <th
                  key={role}
                  className={
                    highlightRole === role
                      ? "rounded-t-md bg-muted/60 px-3 py-2 text-center"
                      : "px-3 py-2 text-center"
                  }
                >
                  <RoleBadge role={role} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {PERMISSION_MATRIX_ROWS.map((row) => (
              <tr key={row.permission}>
                <td className="py-2.5 pr-4 font-medium">
                  {messages.permissions.capabilities[row.permission]}
                </td>
                {TEAM_ROLES.map((role) => {
                  const allowed = hasPermission(role, row.permission);
                  const roleName = messages.teamRole[role];
                  return (
                    <td
                      key={role}
                      className={
                        highlightRole === role
                          ? "bg-muted/60 px-3 py-2.5 text-center"
                          : "px-3 py-2.5 text-center"
                      }
                    >
                      {allowed ? (
                        <Check
                          aria-label={`${roleName}: ${messages.permissions.allowedSuffix}`}
                          className="mx-auto size-4 text-emerald-600 dark:text-emerald-400"
                        />
                      ) : (
                        <Minus
                          aria-label={`${roleName}: ${messages.permissions.deniedSuffix}`}
                          className="mx-auto size-4 text-muted-foreground/50"
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
