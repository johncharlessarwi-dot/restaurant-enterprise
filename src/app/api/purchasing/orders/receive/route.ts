import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";
const receiveSchema = z.object({
  purchaseOrderId: z.string().min(1).max(128),
  lines: z.array(z.object({
    lineId: z.string().min(1).max(128),
    quantity: z.number().finite().positive().max(1_000_000)
  }).strict()).min(1).max(100)
}).strict().refine(v => new Set(v.lines.map(l => l.lineId)).size === v.lines.length, "Duplicate purchase order lines are not allowed.");

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof receiveSchema>;
  try { input = receiveSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid goods-received payload." }, { status: 400 }); }

  try {
    const result = await prisma.$transaction(async tx => {
      const order = await tx.purchaseOrder.findFirst({
        where: { id: input.purchaseOrderId, branchId: session.branchId, status: { in: ["ORDERED", "PARTIALLY_RECEIVED"] } },
        include: { lines: true }
      });
      if (!order) throw new Error("ORDER_NOT_RECEIVABLE");
      const byId = new Map(order.lines.map(line => [line.id, line]));
      for (const received of input.lines) {
        const line = byId.get(received.lineId);
        if (!line) throw new Error("LINE_NOT_FOUND");
        const quantity = new Prisma.Decimal(received.quantity);
        if (line.receivedQuantity.add(quantity).gt(line.orderedQuantity)) throw new Error("OVER_RECEIPT");
        const ingredientUpdate = await tx.ingredient.updateMany({
          where: { id: line.ingredientId, branchId: session.branchId, isActive: true },
          data: { onHand: { increment: quantity } }
        });
        if (ingredientUpdate.count !== 1) throw new Error("INGREDIENT_NOT_FOUND");
        await tx.purchaseOrderLine.update({
          where: { id: line.id },
          data: { receivedQuantity: { increment: quantity } }
        });
        await tx.stockMovement.create({ data: {
          ingredientId: line.ingredientId, type: "PURCHASE_RECEIPT", quantity,
          reason: `Goods received for PO #${order.orderNumber}`, createdById: session.userId
        }});
      }
      const refreshed = await tx.purchaseOrder.findUniqueOrThrow({ where: { id: order.id }, include: { lines: true } });
      const fullyReceived = refreshed.lines.every(line => line.receivedQuantity.gte(line.orderedQuantity));
      const anyReceived = refreshed.lines.some(line => line.receivedQuantity.gt(0));
      const updated = await tx.purchaseOrder.update({ where: { id: order.id }, data: {
        status: fullyReceived ? "RECEIVED" : anyReceived ? "PARTIALLY_RECEIVED" : "ORDERED",
        receivedAt: fullyReceived ? new Date() : null
      }, include: { supplier: { select: { name: true } }, lines: { include: { ingredient: { select: { name: true, unit: true } } } } } });
      await tx.auditLog.create({ data: {
        organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId,
        action: "PURCHASE_RECEIPT_RECORDED", entityType: "PurchaseOrder", entityId: order.id,
        metadata: { receivedLineCount: input.lines.length, fullyReceived }
      }});
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ order: result });
  } catch (error) {
    if (error instanceof Error && error.message === "ORDER_NOT_RECEIVABLE") return NextResponse.json({ error: "Purchase order is not available for receiving." }, { status: 404 });
    if (error instanceof Error && error.message === "LINE_NOT_FOUND") return NextResponse.json({ error: "A purchase order line was not found." }, { status: 400 });
    if (error instanceof Error && error.message === "OVER_RECEIPT") return NextResponse.json({ error: "Received quantity cannot exceed the ordered quantity." }, { status: 409 });
    if (error instanceof Error && error.message === "INGREDIENT_NOT_FOUND") return NextResponse.json({ error: "Ingredient is unavailable for this branch." }, { status: 409 });
    return NextResponse.json({ error: "Goods receipt failed; no partial stock update was committed." }, { status: 409 });
  }
}
