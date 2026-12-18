import { describe, expect, it } from "vitest";
import { hasPermission, canAccessBranch, type Permission, type Role } from "./access-control";

describe("server-side role permission matrix", () => {
  const all: Permission[] = [
    "users:manage", "menu:manage", "orders:create", "orders:update", "orders:view",
    "payments:process", "receipts:issue", "inventory:manage", "reports:view", "settings:manage"
  ];

  it("grants the owner all defined permissions", () => {
    for (const permission of all) expect(hasPermission("OWNER", permission)).toBe(true);
  });

  it("does not grant payment processing to administrators or managers", () => {
    expect(hasPermission("ADMIN", "payments:process")).toBe(false);
    expect(hasPermission("MANAGER", "payments:process")).toBe(false);
  });

  it("keeps cashier privileges limited to payments, receipts and order viewing", () => {
    expect(hasPermission("CASHIER", "payments:process")).toBe(true);
    expect(hasPermission("CASHIER", "receipts:issue")).toBe(true);
    expect(hasPermission("CASHIER", "users:manage")).toBe(false);
    expect(hasPermission("CASHIER", "inventory:manage")).toBe(false);
  });

  it("keeps kitchen and inventory roles separated", () => {
    expect(hasPermission("KITCHEN", "orders:update")).toBe(true);
    expect(hasPermission("KITCHEN", "payments:process")).toBe(false);
    expect(hasPermission("INVENTORY", "inventory:manage")).toBe(true);
    expect(hasPermission("INVENTORY", "orders:update")).toBe(false);
  });

  it("fails closed for unexpected role values", () => {
    expect(hasPermission("SUPERUSER" as Role, "users:manage")).toBe(false);
    expect(hasPermission("__proto__" as Role, "settings:manage")).toBe(false);
  });
});

describe("branch authorization", () => {
  it("requires a non-empty exact branch match", () => {
    expect(canAccessBranch("branch-a", "branch-a")).toBe(true);
    expect(canAccessBranch("branch-a", "branch-b")).toBe(false);
    expect(canAccessBranch("", "")).toBe(false);
  });
});
