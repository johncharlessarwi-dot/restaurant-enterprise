import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";
const ingredientInput = z.object({
  name: z.string().trim().min(2).max(100),
  unit: z.string().trim().min(1).max(24),
  openingStock: z.number().finite().min(0).max(1_000_000).default(0),
  reorderLevel: z.number().finite().min(0).max(1_000_000).default(0)
}).strict();

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const ingredients = await prisma.ingredient.findMany({
    where: { branchId: session.branchId, isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, unit: true, onHand: true, reorderLevel: true, updatedAt: true }
  });
  return NextResponse.json({ ingredients });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof ingredientInput>;
  try { input = ingredientInput.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid ingredient details." }, { status: 400 }); }
  try {
    const ingredient = await prisma.$transaction(async tx => {
      const created = await tx.ingredient.create({ data: {
        branchId: session.branchId, name: input.name, unit: input.unit,
        onHand: input.openingStock, reorderLevel: input.reorderLevel
      }});
      if (input.openingStock > 0) await tx.stockMovement.create({ data: {
        ingredientId: created.id, type: "OPENING", quantity: input.openingStock,
        reason: "Opening stock", createdById: session.userId
      }});
      return created;
    });
    return NextResponse.json({ ingredient }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Ingredient already exists or could not be created." }, { status: 409 });
  }
}
