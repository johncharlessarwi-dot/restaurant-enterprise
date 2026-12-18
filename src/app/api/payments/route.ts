import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";
const paymentSchema = z.object({
  orderId: z.string().min(1).max(128),
  amount: z.number().positive().max(100000000),
  method: z.enum(["CASH", "CARD", "MOBILE_MONEY"]),
  idempotencyKey: z.string().trim().min(12).max(128)
}).strict();

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "payments:process")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof paymentSchema>;
  try { input = paymentSchema.parse(await request.json()); } catch { return NextResponse.json({ error: "Invalid payment details." }, { status: 400 }); }
  const existing = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { order: { select: { branchId: true } } } });
  if (existing) {
    if (existing.order.branchId !== session.branchId || existing.orderId !== input.orderId || !existing.amount.equals(new Prisma.Decimal(input.amount)) || existing.method !== input.method) return NextResponse.json({ error: "Idempotency key was already used for a different payment." }, { status: 409 });
    const { order: _order, ...safePayment } = existing;
    return NextResponse.json({ payment: safePayment, replayed: true });
  }
  try {
    const payment = await prisma.$transaction(async tx => {
      const order = await tx.order.findFirst({ where: { id: input.orderId, branchId: session.branchId }, include: { payments: { where: { status: "PAID" }, select: { amount: true } } } });
      if (!order) throw new Error("ORDER_NOT_FOUND");
      if (order.status === "CANCELLED") throw new Error("ORDER_CANCELLED");
      const paid = order.payments.reduce((sum, item) => sum.add(item.amount), new Prisma.Decimal(0));
      const due = new Prisma.Decimal(order.total).sub(paid);
      const amount = new Prisma.Decimal(input.amount);
      if (amount.gt(due) || amount.lte(0)) throw new Error("INVALID_BALANCE");
      // Card/mobile money are pending until a trusted provider confirms settlement.
      const status = input.method === "CASH" ? "PAID" : "PENDING";
      const created = await tx.payment.create({ data: { orderId: order.id, amount, method: input.method, status, idempotencyKey: input.idempotencyKey } });
      await tx.auditLog.create({ data: { organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId, action: status === "PAID" ? "CASH_PAYMENT_RECORDED" : "PAYMENT_INITIATED", entityType: "Payment", entityId: created.id, metadata: { orderId: order.id, method: input.method, amount: amount.toString(), status } } });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ payment, receipt: payment.status === "PAID" ? { paymentId: payment.id, orderId: payment.orderId, amount: payment.amount, method: payment.method, paidAt: payment.createdAt } : null }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "ORDER_NOT_FOUND") return NextResponse.json({ error: "Order not found for this branch." }, { status: 404 });
    if (error instanceof Error && error.message === "ORDER_CANCELLED") return NextResponse.json({ error: "Cancelled orders cannot be paid." }, { status: 409 });
    if (error instanceof Error && error.message === "INVALID_BALANCE") return NextResponse.json({ error: "Payment exceeds the outstanding order balance." }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ error: "Payment request already processed. Retry with the same idempotency key." }, { status: 409 });
    return NextResponse.json({ error: "Unable to record payment safely." }, { status: 500 });
  }
}
