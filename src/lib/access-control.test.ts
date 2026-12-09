import { describe, expect, it } from "vitest";
import { hasPermission } from "./access-control";

describe("proposal role permissions", () => {
  it("allows customers to place and view their own orders but not reports or payments", () => {
    expect(hasPermission("CUSTOMER", "orders:create")).toBe(true);
    expect(hasPermission("CUSTOMER", "orders:view")).toBe(true);
    expect(hasPermission("CUSTOMER", "reports:view")).toBe(false);
    expect(hasPermission("CUSTOMER", "payments:process")).toBe(false);
  });
  it("allows chefs to update kitchen orders but not manage payments or users", () => {
    expect(hasPermission("CHEF", "orders:update")).toBe(true);
    expect(hasPermission("CHEF", "orders:view")).toBe(true);
    expect(hasPermission("CHEF", "payments:process")).toBe(false);
    expect(hasPermission("CHEF", "users:manage")).toBe(false);
  });
  it("limits cashiers to viewing orders and recording payments/receipts", () => {
    expect(hasPermission("CASHIER", "payments:process")).toBe(true);
    expect(hasPermission("CASHIER", "receipts:issue")).toBe(true);
    expect(hasPermission("CASHIER", "menu:manage")).toBe(false);
  });
});
