import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";
const adjustmentSchema = z.object({
  ingredientId: z.string().min(1).max(128),
  direction: z.enum(["IN", "OUT"]),
  quantity: z.number().finite().positive().max(1_000_000),
  reason: z.string().trim().min(3).max(250)
}).strict();

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const movements = await prisma.stockMovement.findMany({
    where: { ingredient: { branchId: session.branchId } },
    include: { ingredient: { select: { name: true, unit: true } } },
    orderBy: { createdAt: "desc" },
    take: 100
  });
  return NextResponse.json({ movements });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof adjustmentSchema>;
  try { input = adjustmentSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid stock adjustment." }, { status: 400 }); }

  try {
    const result = await prisma.$transaction(async tx => {
      const ingredient = await tx.ingredient.findFirst({
        where: { id: input.ingredientId, branchId: session.branchId, isActive: true },
        select: { id: true, onHand: true }
      });
      if (!ingredient) throw new Error("NOT_FOUND");
      const quantity = new Prisma.Decimal(input.quantity);
      const delta = input.direction === "IN" ? quantity : quantity.negated();
      const updated = await tx.ingredient.updateMany({
        where: { id: ingredient.id, branchId: session.branchId, onHand: { gte: input.direction === "OUT" ? quantity : 0 } },
        data: { onHand: { increment: delta } }
      });
      if (updated.count !== 1) throw new Error("INSUFFICIENT_STOCK");
      const movement = await tx.stockMovement.create({ data: {
        ingredientId: ingredient.id, type: input.direction, quantity,
        reason: input.reason, createdById: session.userId
      }});
      await tx.auditLog.create({ data: {
        organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId,
        action: "STOCK_ADJUSTED", entityType: "Ingredient", entityId: ingredient.id,
        metadata: { direction: input.direction, quantity: quantity.toString(), reason: input.reason }
      }});
      return { movement, newOnHand: ingredient.onHand.add(delta) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return NextResponse.json({ error: "Ingredient not found for this branch." }, { status: 404 });
    if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") return NextResponse.json({ error: "Insufficient stock for this adjustment." }, { status: 409 });
    return NextResponse.json({ error: "Stock adjustment failed." }, { status: 500 });
  }
}
