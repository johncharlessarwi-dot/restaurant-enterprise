import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";
import { canTransitionOrder } from "@/lib/order-workflow";

export const runtime = "nodejs";
const updateStatusSchema = z.object({
  orderId: z.string().min(1).max(128),
  expectedStatus: z.nativeEnum(OrderStatus),
  status: z.nativeEnum(OrderStatus)
}).strict();

export async function PATCH(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:update")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  let input: z.infer<typeof updateStatusSchema>;
  try { input = updateStatusSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid status update payload." }, { status: 400 }); }

  if (!canTransitionOrder(session.role as Role, input.expectedStatus, input.status)) {
    return NextResponse.json({ error: "This role cannot perform that order transition." }, { status: 403 });
  }

  try {
    const order = await prisma.$transaction(async tx => {
      let stockWasDeducted = false;
      const current = await tx.order.findFirst({
        where: { id: input.orderId, branchId: session.branchId, status: input.expectedStatus },
        include: {
          payments: { where: { status: "PAID" }, select: { amount: true } },
          lines: {
            include: {
              menuItem: {
                include: {
                  recipe: {
                    include: {
                      ingredients: { include: { ingredient: true } }
                    }
                  }
                }
              }
            }
          }
        }
      });
      if (!current) throw new Error("ORDER_CONFLICT");
      const paidAmount = current.payments.reduce((sum, payment) => sum.add(payment.amount), new Prisma.Decimal(0));
      if (input.status === "COMPLETED" && paidAmount.lt(current.total)) throw new Error("UNPAID_ORDER");
      if (input.status === "CANCELLED" && paidAmount.gt(0)) throw new Error("PAYMENT_REFUND_REQUIRED");

      if (input.status === "PREPARING" && !current.stockDeductedAt) {
        const required = new Map<string, Prisma.Decimal>();
        const linesWithRecipes = current.lines.filter(line => (line.menuItem.recipe?.ingredients.length ?? 0) > 0).length;
        if (linesWithRecipes > 0 && linesWithRecipes !== current.lines.length) throw new Error("INCOMPLETE_RECIPES");
        for (const line of current.lines) {
          for (const recipeLine of line.menuItem.recipe?.ingredients ?? []) {
            const amount = recipeLine.quantity.mul(line.quantity);
            required.set(recipeLine.ingredientId, (required.get(recipeLine.ingredientId) ?? new Prisma.Decimal(0)).add(amount));
          }
        }
        for (const [ingredientId, quantity] of required) {
          const changed = await tx.ingredient.updateMany({
            where: { id: ingredientId, branchId: session.branchId, isActive: true, onHand: { gte: quantity } },
            data: { onHand: { decrement: quantity } }
          });
          if (changed.count !== 1) throw new Error("INSUFFICIENT_STOCK");
          await tx.stockMovement.create({ data: {
            ingredientId, type: "ORDER_USAGE", quantity,
            reason: `Ingredient usage for order #${current.orderNumber}`,
            orderId: current.id, createdById: session.userId
          }});
        }
        stockWasDeducted = required.size > 0;
      }

      const changed = await tx.order.updateMany({
        where: {
          id: current.id, branchId: session.branchId, status: input.expectedStatus,
          ...(input.status === "PREPARING" ? { stockDeductedAt: null } : {})
        },
        data: {
          status: input.status,
          ...(input.status === "PREPARING" && stockWasDeducted ? { stockDeductedAt: new Date() } : {})
        }
      });
      if (changed.count !== 1) throw new Error("ORDER_CONFLICT");
      const updatedOrder = await tx.order.findFirst({ where: { id: current.id, branchId: session.branchId }, include: { lines: true } });
      await tx.auditLog.create({ data: { organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId, action: "ORDER_STATUS_CHANGED", entityType: "Order", entityId: current.id, metadata: { from: input.expectedStatus, to: input.status } } });
      return updatedOrder;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof Error && error.message === "ORDER_CONFLICT") {
      return NextResponse.json({ error: "Order not found or its status has changed. Refresh and retry." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") {
      return NextResponse.json({ error: "Insufficient ingredient stock. Order was not moved to preparation." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "UNPAID_ORDER") {
      return NextResponse.json({ error: "The order must be fully paid before it can be completed and the table released." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "PAYMENT_REFUND_REQUIRED") {
      return NextResponse.json({ error: "A paid order cannot be cancelled until a verified refund workflow is completed." }, { status: 409 });
    }
    if (error instanceof Error && error.message === "INCOMPLETE_RECIPES") {
      return NextResponse.json({ error: "Configure recipes for every item in this order, or remove partial recipes, before starting preparation." }, { status: 409 });
    }
    return NextResponse.json({ error: "Unable to update order status safely." }, { status: 500 });
  }
}
