import type { TeamRole } from "@/types/database";

/**
 * RBAC 角色与权限矩阵（前后端共享纯函数模块）。
 *
 * 角色层级：
 *  - owner:  全量权限 + 计费与订阅管理 + 团队管理
 *  - admin:  全量业务数据增删改 + 团队成员管理（不可修改计费）
 *  - member: 可创建/编辑客户、项目与任务（不可删除客户/项目，不可管理团队或计费）
 *  - viewer: 纯只读权限（不可创建、编辑、删除任何资源）
 */

export const TEAM_ROLES = [
  "owner",
  "admin",
  "member",
  "viewer",
] as const satisfies readonly TeamRole[];

export const TEAM_ROLE_LABELS: Record<TeamRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};

export const TEAM_ROLE_DESCRIPTIONS: Record<TeamRole, string> = {
  owner: "Full workspace control including billing, subscriptions and team ownership.",
  admin: "Manage clients, projects, tasks and team members without billing access.",
  member: "Create and update clients, projects and tasks; cannot delete clients or manage team.",
  viewer: "Read-only access across dashboard, clients, projects and tasks.",
};

export type Permission =
  | "clients:write"
  | "clients:delete"
  | "projects:write"
  | "projects:delete"
  | "tasks:write"
  | "tasks:delete"
  | "team:manage"
  | "billing:manage";

const ROLE_PERMISSIONS: Record<TeamRole, ReadonlySet<Permission>> = {
  owner: new Set<Permission>([
    "clients:write",
    "clients:delete",
    "projects:write",
    "projects:delete",
    "tasks:write",
    "tasks:delete",
    "team:manage",
    "billing:manage",
  ]),
  admin: new Set<Permission>([
    "clients:write",
    "clients:delete",
    "projects:write",
    "projects:delete",
    "tasks:write",
    "tasks:delete",
    "team:manage",
  ]),
  member: new Set<Permission>(["clients:write", "projects:write", "tasks:write", "tasks:delete"]),
  viewer: new Set<Permission>([]),
};

/** 判断指定角色是否具备某项权限。 */
export function hasPermission(role: TeamRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

/** 用于在 `/team` 与 `/demo` 展示的角色权限矩阵行定义。 */
export const PERMISSION_MATRIX_ROWS: readonly {
  permission: Permission;
  label: string;
}[] = [
  { permission: "clients:write", label: "Create & edit clients" },
  { permission: "clients:delete", label: "Delete clients" },
  { permission: "projects:write", label: "Create & edit projects" },
  { permission: "projects:delete", label: "Delete projects" },
  { permission: "tasks:write", label: "Create, edit & toggle tasks" },
  { permission: "tasks:delete", label: "Delete tasks" },
  { permission: "team:manage", label: "Invite members & change roles" },
  { permission: "billing:manage", label: "Manage Stripe plan & billing" },
];
