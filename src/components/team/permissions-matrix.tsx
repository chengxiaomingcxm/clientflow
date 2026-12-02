import { Check, Minus } from "lucide-react";

import { RoleBadge } from "@/components/team/role-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PERMISSION_MATRIX_ROWS, TEAM_ROLES, hasPermission } from "@/lib/auth/permissions";
import type { TeamRole } from "@/types/database";

/** 角色权限对照表（在 `/team` 与 `/demo` 共用）。 */
export function PermissionsMatrix({ highlightRole }: { highlightRole?: TeamRole }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Role permissions matrix</h2>
        </CardTitle>
        <CardDescription>
          Role-Based Access Control (RBAC) enforced on both the UI and Server Actions.
        </CardDescription>
      </CardHeader>

      <CardContent className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-2 pr-4 font-medium text-muted-foreground">Capability</th>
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
                <td className="py-2.5 pr-4 font-medium">{row.label}</td>
                {TEAM_ROLES.map((role) => {
                  const allowed = hasPermission(role, row.permission);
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
                          aria-label={`${role}: allowed`}
                          className="mx-auto size-4 text-emerald-600 dark:text-emerald-400"
                        />
                      ) : (
                        <Minus
                          aria-label={`${role}: denied`}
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
