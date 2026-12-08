import type { PaymentStatus } from "@prisma/client";

export type PaymentMethod = "CASH" | "CARD" | "MOBILE_MONEY";

export function confirmedPaymentStatus(method: PaymentMethod): PaymentStatus {
  return method === "CASH" ? "PAID" : "PENDING";
}

export function outstandingBalance(total: number, payments: { amount: number; status: string }[]): number {
  const confirmed = payments
    .filter(payment => payment.status === "PAID" || payment.status === "AUTHORIZED")
    .reduce((sum, payment) => sum + payment.amount, 0);
  return Math.max(0, Number((total - confirmed).toFixed(2)));
}

export function hasUnresolvedPayment(payments: { status: string }[]): boolean {
  return payments.some(payment => payment.status === "PENDING");
}
