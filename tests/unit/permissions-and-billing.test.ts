import { describe, expect, it } from "vitest";

import { hasPermission } from "@/lib/auth/permissions";
import { checkResourceLimit, formatCents, resolveEffectivePlan } from "@/lib/billing/plans";

describe("RBAC permissions matrix", () => {
  it("grants owner full control including billing and team management", () => {
    expect(hasPermission("owner", "billing:manage")).toBe(true);
    expect(hasPermission("owner", "team:manage")).toBe(true);
    expect(hasPermission("owner", "clients:delete")).toBe(true);
  });

  it("allows admin to manage team and delete clients, but denies billing", () => {
    expect(hasPermission("admin", "team:manage")).toBe(true);
    expect(hasPermission("admin", "clients:delete")).toBe(true);
    expect(hasPermission("admin", "billing:manage")).toBe(false);
  });

  it("allows member to write work items, but denies deleting clients or managing team/billing", () => {
    expect(hasPermission("member", "projects:write")).toBe(true);
    expect(hasPermission("member", "tasks:write")).toBe(true);
    expect(hasPermission("member", "clients:delete")).toBe(false);
    expect(hasPermission("member", "team:manage")).toBe(false);
    expect(hasPermission("member", "billing:manage")).toBe(false);
  });

  it("restricts viewer to read-only across all mutating permissions", () => {
    expect(hasPermission("viewer", "clients:write")).toBe(false);
    expect(hasPermission("viewer", "projects:write")).toBe(false);
    expect(hasPermission("viewer", "tasks:write")).toBe(false);
    expect(hasPermission("viewer", "team:manage")).toBe(false);
    expect(hasPermission("viewer", "billing:manage")).toBe(false);
  });
});

describe("subscription plan entitlements", () => {
  it("falls back to free when subscription is past_due or canceled", () => {
    expect(resolveEffectivePlan("pro", "active")).toBe("pro");
    expect(resolveEffectivePlan("agency", "trialing")).toBe("agency");
    expect(resolveEffectivePlan("pro", "past_due")).toBe("free");
    expect(resolveEffectivePlan("agency", "canceled")).toBe("free");
  });

  it("enforces Free caps and allows unlimited clients/projects on Pro", () => {
    expect(checkResourceLimit("free", "clients", 2).allowed).toBe(true);
    expect(checkResourceLimit("free", "clients", 3).allowed).toBe(false);
    expect(checkResourceLimit("free", "teamMembers", 1).allowed).toBe(false);

    expect(checkResourceLimit("pro", "clients", 50).allowed).toBe(true);
    expect(checkResourceLimit("pro", "teamMembers", 4).allowed).toBe(true);
    expect(checkResourceLimit("pro", "teamMembers", 5).allowed).toBe(false);

    expect(checkResourceLimit("agency", "teamMembers", 100).allowed).toBe(true);
  });

  it("formats cents into USD currency strings", () => {
    expect(formatCents(1900)).toBe("$19.00");
    expect(formatCents(4900, "usd")).toBe("$49.00");
  });
});
