import { describe, expect, it } from "vitest";
import { canTransitionOrder } from "./order-workflow";

describe("canTransitionOrder", () => {
  it("allows kitchen staff to move an order through preparation", () => {
    expect(canTransitionOrder("KITCHEN", "PLACED", "ACCEPTED")).toBe(true);
    expect(canTransitionOrder("KITCHEN", "ACCEPTED", "PREPARING")).toBe(true);
    expect(canTransitionOrder("KITCHEN", "PREPARING", "READY")).toBe(true);
  });

  it("allows waiters to serve ready orders", () => {
    expect(canTransitionOrder("WAITER", "READY", "SERVED")).toBe(true);
    expect(canTransitionOrder("WAITER", "SERVED", "COMPLETED")).toBe(true);
  });

  it("restricts cancellation to managers and administrators", () => {
    expect(canTransitionOrder("WAITER", "PLACED", "CANCELLED")).toBe(false);
    expect(canTransitionOrder("MANAGER", "PLACED", "CANCELLED")).toBe(true);
  });

  it("rejects skipped, repeated, and terminal transitions", () => {
    expect(canTransitionOrder("KITCHEN", "PLACED", "READY")).toBe(false);
    expect(canTransitionOrder("OWNER", "COMPLETED", "CANCELLED")).toBe(false);
    expect(canTransitionOrder("WAITER", "READY", "READY")).toBe(false);
  });

  it("does not grant order changes to cashier or inventory roles", () => {
    expect(canTransitionOrder("CASHIER", "READY", "SERVED")).toBe(false);
    expect(canTransitionOrder("INVENTORY", "PLACED", "ACCEPTED")).toBe(false);
  });
});
