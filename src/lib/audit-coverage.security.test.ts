import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const auditedMutations = [
  ["src/app/api/team/route.ts", ["STAFF_ADDED_TO_BRANCH", "STAFF_INVITED"]],
  ["src/app/api/menu/manage/route.ts", ["MENU_ITEM_CREATED"]],
  ["src/app/api/menu/manage/item/route.ts", ["MENU_ITEM_UPDATED", "MENU_ITEM_ARCHIVED"]],
  ["src/app/api/orders/route.ts", ["ORDER_PLACED"]],
  ["src/app/api/orders/status/route.ts", ["ORDER_STATUS_CHANGED"]],
  ["src/app/api/payments/route.ts", ["CASH_PAYMENT_RECORDED", "PAYMENT_INITIATED"]],
  ["src/app/api/inventory/adjust/route.ts", ["STOCK_ADJUSTED"]],
  ["src/app/api/inventory/recipes/route.ts", ["RECIPE_UPDATED"]],
  ["src/app/api/purchasing/orders/route.ts", ["PURCHASE_ORDER_CREATED"]],
  ["src/app/api/purchasing/orders/receive/route.ts", ["PURCHASE_RECEIPT_RECORDED"]],
  ["src/app/api/purchasing/suppliers/route.ts", ["SUPPLIER_CREATED"]]
] as const;

describe("sensitive mutation audit coverage", () => {
  it.each(auditedMutations)("%s records each security-relevant action", (path, actions) => {
    const source = readFileSync(path, "utf8");
    expect(source).toContain("auditLog.create");
    for (const action of actions) expect(source).toContain(action);
  });
});
