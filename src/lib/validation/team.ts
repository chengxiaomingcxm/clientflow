import { z } from "zod";

import type { TeamRole } from "@/types/database";

export const ASSIGNABLE_ROLES = ["admin", "member", "viewer"] as const satisfies readonly Exclude<
  TeamRole,
  "owner"
>[];

export const teamMemberIdSchema = z.uuid({ error: "That team member reference is not valid." });

export const assignableRoleSchema = z.enum(ASSIGNABLE_ROLES, {
  error: "Choose a valid role (Admin, Member or Viewer).",
});

export const inviteMemberSchema = z.object({
  email: z
    .string({ error: "Enter an email address." })
    .trim()
    .toLowerCase()
    .min(3, { error: "Enter a valid email address." })
    .max(320, { error: "Email must be at most 320 characters." })
    .refine((v) => v.indexOf("@") > 0 && v.indexOf("@") < v.length - 1, {
      error: "Enter a valid email address.",
    }),
  fullName: z
    .string()
    .trim()
    .max(120, { error: "Name must be at most 120 characters." })
    .default("")
    .transform((v) => (v.length > 0 ? v : null)),
  role: assignableRoleSchema,
});

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export function isTeamMemberId(value: string): boolean {
  return teamMemberIdSchema.safeParse(value).success;
}
