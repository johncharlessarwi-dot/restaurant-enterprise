import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";

export const runtime = "nodejs";
const recipeSchema = z.object({
  menuItemId: z.string().min(1).max(128),
  ingredients: z.array(z.object({
    ingredientId: z.string().min(1).max(128),
    quantity: z.number().finite().positive().max(1_000_000),
  }).strict()).max(100)
    .refine(
      items => new Set(items.map(item => item.ingredientId)).size === items.length,
      "Duplicate ingredients are not allowed.",
    ),
}).strict();

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const menuItemId = request.nextUrl.searchParams.get("menuItemId");
  if (!menuItemId) return NextResponse.json({ error: "Menu item is required." }, { status: 400 });

  const item = await prisma.menuItem.findFirst({
    where: { id: menuItemId, branchId: session.branchId },
    select: {
      id: true,
      name: true,
      recipe: {
        include: {
          ingredients: {
            include: {
              ingredient: {
                select: { id: true, name: true, unit: true, onHand: true },
              },
            },
          },
        },
      },
    },
  });
  if (!item) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
  return NextResponse.json({ menuItem: item });
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "inventory:manage")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  let input: z.infer<typeof recipeSchema>;
  try {
    input = recipeSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Provide a menu item and valid ingredient quantities." }, { status: 400 });
  }

  try {
    const recipe = await prisma.$transaction(async tx => {
      const item = await tx.menuItem.findFirst({
        where: { id: input.menuItemId, branchId: session.branchId },
        select: { id: true },
      });
      if (!item) throw new Error("MENU_ITEM_NOT_FOUND");

      const ingredients = input.ingredients.length
        ? await tx.ingredient.findMany({
            where: {
              id: { in: input.ingredients.map(line => line.ingredientId) },
              branchId: session.branchId,
              isActive: true,
            },
            select: { id: true },
          })
        : [];
      if (ingredients.length !== input.ingredients.length) throw new Error("INGREDIENT_SCOPE_INVALID");

      const saved = await tx.recipe.upsert({
        where: { menuItemId: item.id },
        create: { menuItemId: item.id },
        update: {},
      });
      await tx.recipeIngredient.deleteMany({ where: { recipeId: saved.id } });
      if (input.ingredients.length) {
        await tx.recipeIngredient.createMany({
          data: input.ingredients.map(line => ({
            recipeId: saved.id,
            ingredientId: line.ingredientId,
            quantity: line.quantity,
          })),
        });
      }
      return tx.recipe.findUnique({
        where: { id: saved.id },
        include: {
          ingredients: {
            include: {
              ingredient: { select: { id: true, name: true, unit: true } },
            },
          },
        },
      });
    });
    return NextResponse.json({ recipe });
  } catch (error) {
    if (error instanceof Error && error.message === "MENU_ITEM_NOT_FOUND") {
      return NextResponse.json({ error: "Menu item not found in this branch." }, { status: 404 });
    }
    if (error instanceof Error && error.message === "INGREDIENT_SCOPE_INVALID") {
      return NextResponse.json({ error: "Every ingredient must be active and belong to this branch." }, { status: 409 });
    }
    return NextResponse.json({ error: "Unable to save recipe." }, { status: 500 });
  }
}
