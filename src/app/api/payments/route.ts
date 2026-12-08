import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { recordPaymentSchema } from "@/lib/validation";
import { confirmedPaymentStatus, hasUnresolvedPayment, type PaymentMethod } from "@/lib/payment-workflow";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "payments:process")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  let input;
  try {
    input = recordPaymentSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid payment details." }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { order: { select: { branchId: true } } }
      });
      if (existing) {
        if (existing.order.branchId !== session.branchId || existing.orderId !== input.orderId ||
            existing.amount.toNumber() !== input.amount || existing.method !== input.method) {
          throw new Error("IDEMPOTENCY_KEY_REUSED");
        }
        return { payment: existing, replayed: true };
      }

      const order = await tx.order.findFirst({
        where: { id: input.orderId, branchId: session.branchId },
        include: { payments: true }
      });
      if (!order) throw new Error("ORDER_NOT_FOUND");
      if (["CANCELLED", "DRAFT"].includes(order.status)) throw new Error("ORDER_NOT_PAYABLE");

      if (hasUnresolvedPayment(order.payments)) {
        throw new Error("PAYMENT_AWAITING_CONFIRMATION");
      }
      const paid = order.payments.filter(payment => payment.status === "PAID" || payment.status === "AUTHORIZED").reduce((sum, payment) => sum.add(payment.amount), new Prisma.Decimal(0));
      const due = new Prisma.Decimal(order.total).sub(paid);
      const amount = new Prisma.Decimal(input.amount.toFixed(2));
      if (amount.gt(due) || amount.lte(0)) throw new Error("INVALID_PAYMENT_AMOUNT");

      // Cash is confirmed at the till. Card/mobile payments remain PENDING until a
      // provider callback verifies settlement; this endpoint never fakes provider success.
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          amount,
          method: input.method,
          status: confirmedPaymentStatus(input.method as PaymentMethod),
          idempotencyKey: input.idempotencyKey
        }
      });
      return { payment, replayed: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return NextResponse.json(result, { status: result.replayed ? 200 : 201 });
  } catch (error) {
    const code = error instanceof Error ? error.message : "PAYMENT_FAILED";
    if (code === "ORDER_NOT_FOUND") return NextResponse.json({ error: "Order not found in your active branch." }, { status: 404 });
    if (code === "ORDER_NOT_PAYABLE") return NextResponse.json({ error: "This order cannot accept payment." }, { status: 409 });
    if (code === "INVALID_PAYMENT_AMOUNT") return NextResponse.json({ error: "Payment exceeds the outstanding balance." }, { status: 409 });
    if (code === "PAYMENT_AWAITING_CONFIRMATION") return NextResponse.json({ error: "An external payment is still awaiting provider confirmation." }, { status: 409 });
    if (code === "IDEMPOTENCY_KEY_REUSED") return NextResponse.json({ error: "Idempotency key was already used for a different payment." }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Payment request was already processed. Refresh the bill before retrying." }, { status: 409 });
    }
    return NextResponse.json({ error: "Unable to record payment safely. Please refresh and retry." }, { status: 500 });
  }
}
