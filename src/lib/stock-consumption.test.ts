import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { calculateRequiredIngredients, hasCompleteRecipes, type RecipeOrderLine } from "./stock-consumption";

const line = (quantity: number, ingredients: [string, string][]): RecipeOrderLine => ({
  quantity,
  menuItem: {
    recipe: {
      ingredients: ingredients.map(([ingredientId, amount]) => ({
        ingredientId, quantity: new Prisma.Decimal(amount)
      }))
    }
  }
});

describe("recipe stock consumption", () => {
  it("multiplies recipe quantities by ordered portions", () => {
    const required = calculateRequiredIngredients([
      line(2, [["flour", "0.125"], ["oil", "0.05"]])
    ]);
    expect(required.get("flour")?.toString()).toBe("0.25");
    expect(required.get("oil")?.toString()).toBe("0.1");
  });

  it("aggregates shared ingredients across different menu items", () => {
    const required = calculateRequiredIngredients([
      line(2, [["tomato", "0.2"]]),
      line(3, [["tomato", "0.15"], ["onion", "0.1"]])
    ]);
    expect(required.get("tomato")?.toString()).toBe("0.85");
    expect(required.get("onion")?.toString()).toBe("0.3");
  });

  it("requires every order line to have at least one recipe ingredient", () => {
    expect(hasCompleteRecipes([line(1, [["rice", "0.2"]]), line(1, [])])).toBe(false);
    expect(hasCompleteRecipes([line(1, [["rice", "0.2"]])])).toBe(true);
    expect(hasCompleteRecipes([])).toBe(false);
  });

  it("does not lose decimal precision when quantities are combined", () => {
    const required = calculateRequiredIngredients([
      line(3, [["spice", "0.001"]]),
      line(7, [["spice", "0.001"]])
    ]);
    expect(required.get("spice")?.toString()).toBe("0.01");
  });
});
