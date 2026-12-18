import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";
const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1).max(128),
  notes: z.string().trim().max(500).optional(),
  lines: z.array(z.object({
    ingredientId: z.string().min(1).max(128),
    quantity: z.number().finite().positive().max(1_000_000),
    unitCost: z.number().finite().min(0).max(1_000_000_000)
  }).strict()).min(1).max(100)
}).strict().refine(v => new Set(v.lines.map(l => l.ingredientId)).size === v.lines.length, "Duplicate ingredients are not allowed.");

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const orders = await prisma.purchaseOrder.findMany({
    where: { branchId: session.branchId },
    include: { supplier: { select: { name: true } }, lines: { include: { ingredient: { select: { name: true, unit: true } } } } },
    orderBy: { createdAt: "desc" }, take: 100
  });
  return NextResponse.json({ orders });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof purchaseOrderSchema>;
  try { input = purchaseOrderSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid purchase order. Add a supplier and at least one valid line." }, { status: 400 }); }
  try {
    const order = await prisma.$transaction(async tx => {
      const supplier = await tx.supplier.findFirst({ where: { id: input.supplierId, branchId: session.branchId, isActive: true }, select: { id: true } });
      if (!supplier) throw new Error("SUPPLIER_NOT_FOUND");
      const ids = input.lines.map(line => line.ingredientId);
      const ingredients = await tx.ingredient.findMany({ where: { id: { in: ids }, branchId: session.branchId, isActive: true }, select: { id: true } });
      if (ingredients.length !== ids.length) throw new Error("INGREDIENT_SCOPE");
      const latest = await tx.purchaseOrder.findFirst({ where: { branchId: session.branchId }, orderBy: { orderNumber: "desc" }, select: { orderNumber: true } });
      const created = await tx.purchaseOrder.create({ data: {
        branchId: session.branchId, supplierId: supplier.id, orderNumber: (latest?.orderNumber ?? 0) + 1,
        status: "ORDERED", orderedAt: new Date(), createdById: session.userId, notes: input.notes || null,
        lines: { create: input.lines.map(line => ({
          ingredientId: line.ingredientId, orderedQuantity: new Prisma.Decimal(line.quantity),
          unitCost: new Prisma.Decimal(line.unitCost)
        })) }
      }, include: { supplier: { select: { name: true } }, lines: { include: { ingredient: { select: { name: true, unit: true } } } } } });
      await tx.auditLog.create({ data: {
        organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId,
        action: "PURCHASE_ORDER_CREATED", entityType: "PurchaseOrder", entityId: created.id,
        metadata: { orderNumber: created.orderNumber, supplierId: supplier.id, lineCount: created.lines.length }
      }});
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "SUPPLIER_NOT_FOUND") return NextResponse.json({ error: "Supplier not found for this branch." }, { status: 404 });
    if (error instanceof Error && error.message === "INGREDIENT_SCOPE") return NextResponse.json({ error: "One or more ingredients do not belong to this branch." }, { status: 400 });
    return NextResponse.json({ error: "Purchase order could not be created." }, { status: 409 });
  }
}
