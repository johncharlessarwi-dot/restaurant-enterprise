import { describe, expect, it } from "vitest";
import { rankBestSellingItems, summarizePayments } from "./rms-metrics";

describe("RMS reporting helpers", () => {
  it("counts only paid payments in daily and monthly revenue", () => {
    const now = new Date("2026-12-09T12:00:00.000Z");
    const result = summarizePayments([
      { amount: 12000, status: "PAID", createdAt: new Date("2026-12-09T08:00:00.000Z") },
      { amount: 5000, status: "PENDING", createdAt: new Date("2026-12-09T09:00:00.000Z") },
      { amount: 8000, status: "PAID", createdAt: new Date("2026-12-01T09:00:00.000Z") }
    ], now);
    expect(result).toEqual({ todayRevenue: 12000, monthRevenue: 20000, paidTransactions: 2, pendingTransactions: 1 });
  });

  it("ranks menu items by quantity sold", () => {
    expect(rankBestSellingItems([{ createdAt: new Date(), lines: [
      { itemName: "Pilau", quantity: 3, lineTotal: 15000 },
      { itemName: "Chips", quantity: 5, lineTotal: 10000 },
      { itemName: "Pilau", quantity: 2, lineTotal: 10000 }
    ] }])).toEqual([
      { name: "Pilau", quantity: 5, revenue: 25000 },
      { name: "Chips", quantity: 5, revenue: 10000 }
    ].sort((a,b)=>b.quantity-a.quantity||b.revenue-a.revenue));
  });
});
