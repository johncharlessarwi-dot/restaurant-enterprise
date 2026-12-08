import { describe, expect, it } from "vitest";
import { confirmedPaymentStatus, hasUnresolvedPayment, outstandingBalance } from "./payment-workflow";

describe("payment workflow", () => {
  it("confirms cash at the till but never assumes card or mobile money settled", () => {
    expect(confirmedPaymentStatus("CASH")).toBe("PAID");
    expect(confirmedPaymentStatus("CARD")).toBe("PENDING");
    expect(confirmedPaymentStatus("MOBILE_MONEY")).toBe("PENDING");
  });

  it("calculates due using confirmed payments only", () => {
    expect(outstandingBalance(50000, [
      { amount: 10000, status: "PAID" },
      { amount: 5000, status: "AUTHORIZED" },
      { amount: 20000, status: "PENDING" }
    ])).toBe(35000);
  });

  it("never returns a negative balance", () => {
    expect(outstandingBalance(100, [{ amount: 120, status: "PAID" }])).toBe(0);
  });

  it("blocks additional attempts while provider confirmation is unresolved", () => {
    expect(hasUnresolvedPayment([{ status: "PENDING" }])).toBe(true);
    expect(hasUnresolvedPayment([{ status: "FAILED" }, { status: "PAID" }])).toBe(false);
  });
});
