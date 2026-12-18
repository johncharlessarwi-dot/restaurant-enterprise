import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const mutationRoutes = [
  "src/app/api/auth/login/route.ts",
  "src/app/api/auth/logout/route.ts",
  "src/app/api/orders/route.ts",
  "src/app/api/orders/status/route.ts",
  "src/app/api/payments/route.ts",
  "src/app/api/reservations/route.ts",
  "src/app/api/inventory/route.ts",
  "src/app/api/inventory/adjust/route.ts",
  "src/app/api/inventory/recipes/route.ts",
  "src/app/api/menu/manage/route.ts",
  "src/app/api/menu/manage/item/route.ts",
  "src/app/api/purchasing/orders/route.ts",
  "src/app/api/purchasing/orders/receive/route.ts",
  "src/app/api/purchasing/suppliers/route.ts",
  "src/app/api/team/route.ts"
];

describe("cookie-authenticated API mutation CSRF coverage", () => {
  it.each(mutationRoutes)("guards %s with same-origin validation", (path) => {
    const source = readFileSync(path, "utf8");
    expect(source).toContain('from "@/lib/csrf"');
    expect(source).toContain("isSameOriginMutation(request)");
    expect(source).toContain("Cross-origin request denied.");
  });
});
