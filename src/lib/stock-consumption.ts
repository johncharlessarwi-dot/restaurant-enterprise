import { Prisma } from "@prisma/client";

export type RecipeOrderLine = {
  quantity: number;
  menuItem: {
    recipe: {
      ingredients: { ingredientId: string; quantity: Prisma.Decimal }[];
    } | null;
  };
};

export function hasCompleteRecipes(lines: RecipeOrderLine[]): boolean {
  return lines.length > 0 && lines.every(line => (line.menuItem.recipe?.ingredients.length ?? 0) > 0);
}

export function calculateRequiredIngredients(lines: RecipeOrderLine[]): Map<string, Prisma.Decimal> {
  const required = new Map<string, Prisma.Decimal>();
  for (const line of lines) {
    for (const ingredient of line.menuItem.recipe?.ingredients ?? []) {
      const amount = ingredient.quantity.mul(line.quantity);
      required.set(
        ingredient.ingredientId,
        (required.get(ingredient.ingredientId) ?? new Prisma.Decimal(0)).add(amount)
      );
    }
  }
  return required;
}
