function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export type PaymentRecord = { amount: number; status: string; createdAt: Date };
export type SalesOrderLine = { itemName: string; quantity: number; lineTotal: number };
export type SalesOrder = { createdAt: Date; lines: SalesOrderLine[] };

export function summarizePayments(payments: PaymentRecord[], now = new Date()) {
  const paid = payments.filter((payment) => payment.status === "PAID");
  const todayKey = now.toISOString().slice(0, 10);
  const monthKey = todayKey.slice(0, 7);
  return {
    todayRevenue: paid.filter((payment) => dateKey(payment.createdAt) === todayKey).reduce((sum, payment) => sum + payment.amount, 0),
    monthRevenue: paid.filter((payment) => dateKey(payment.createdAt).slice(0, 7) === monthKey).reduce((sum, payment) => sum + payment.amount, 0),
    paidTransactions: paid.length,
    pendingTransactions: payments.filter((payment) => payment.status === "PENDING").length
  };
}

export function rankBestSellingItems(orders: SalesOrder[]) {
  const totals = new Map<string, { quantity: number; revenue: number }>();
  for (const order of orders) for (const line of order.lines) {
    const current = totals.get(line.itemName) ?? { quantity: 0, revenue: 0 };
    current.quantity += line.quantity;
    current.revenue += line.lineTotal;
    totals.set(line.itemName, current);
  }
  return [...totals.entries()].map(([name, values]) => ({ name, ...values })).sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue);
}
