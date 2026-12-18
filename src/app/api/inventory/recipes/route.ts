import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";
const recipeSchema = z.object({
  menuItemId: z.string().min(1).max(128),
  ingredients: z.array(z.object({
    ingredientId: z.string().min(1).max(128),
    quantity: z.number().finite().positive().max(100_000)
  }).strict()).min(1).max(100)
}).strict();

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const recipes = await prisma.recipe.findMany({
    where: { menuItem: { branchId: session.branchId } },
    include: { menuItem: { select: { id: true, name: true } }, ingredients: { include: { ingredient: { select: { id: true, name: true, unit: true } } } } }
  });
  return NextResponse.json({ recipes });
}

export async function PUT(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof recipeSchema>;
  try { input = recipeSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid recipe details." }, { status: 400 }); }
  const uniqueIds = new Set(input.ingredients.map(line => line.ingredientId));
  if (uniqueIds.size !== input.ingredients.length) return NextResponse.json({ error: "Duplicate ingredients are not allowed." }, { status: 400 });
  try {
    const recipe = await prisma.$transaction(async tx => {
      const menu = await tx.menuItem.findFirst({ where: { id: input.menuItemId, branchId: session.branchId }, select: { id: true } });
      const ingredients = await tx.ingredient.findMany({ where: { id: { in: [...uniqueIds] }, branchId: session.branchId, isActive: true }, select: { id: true } });
      if (!menu || ingredients.length !== uniqueIds.size) throw new Error("BRANCH_SCOPE");
      const recipe = await tx.recipe.upsert({
        where: { menuItemId: menu.id },
        create: { menuItemId: menu.id, ingredients: { create: input.ingredients.map(line => ({ ingredientId: line.ingredientId, quantity: line.quantity })) } },
        update: { ingredients: { deleteMany: {}, create: input.ingredients.map(line => ({ ingredientId: line.ingredientId, quantity: line.quantity })) } },
        include: { ingredients: { include: { ingredient: { select: { name: true, unit: true } } } } }
      });
      await tx.auditLog.create({ data: {
        organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId,
        action: "RECIPE_UPDATED", entityType: "Recipe", entityId: recipe.id,
        metadata: { menuItemId: menu.id, ingredientCount: input.ingredients.length }
      }});
      return recipe;
    });
    return NextResponse.json({ recipe });
  } catch (error) {
    if (error instanceof Error && error.message === "BRANCH_SCOPE") return NextResponse.json({ error: "Menu item or ingredient is outside the active branch." }, { status: 400 });
    return NextResponse.json({ error: "Unable to save recipe." }, { status: 500 });
  }
}
