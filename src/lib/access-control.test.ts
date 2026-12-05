import { describe, expect, it } from "vitest";
import { canAccessBranch, hasPermission } from "./access-control";

describe("role permissions", () => {
  it("allows waiters to create orders", () => expect(hasPermission("WAITER", "orders:create")).toBe(true));
  it("does not allow waiters to process payments", () => expect(hasPermission("WAITER", "payments:process")).toBe(false));
  it("allows cashiers to issue receipts", () => expect(hasPermission("CASHIER", "receipts:issue")).toBe(true));
  it("does not allow cashiers to manage users", () => expect(hasPermission("CASHIER", "users:manage")).toBe(false));
});

describe("branch isolation", () => {
  it("allows access to the assigned branch", () => expect(canAccessBranch("branch-a", "branch-a")).toBe(true));
  it("rejects a different branch", () => expect(canAccessBranch("branch-a", "branch-b")).toBe(false));
  it("rejects an empty membership", () => expect(canAccessBranch("", "branch-a")).toBe(false));
});
