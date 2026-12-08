export type Role = "OWNER" | "ADMIN" | "MANAGER" | "WAITER" | "CASHIER" | "KITCHEN" | "INVENTORY";
export type Permission =
  | "users:manage" | "menu:manage" | "orders:create" | "orders:update"
  | "orders:view" | "payments:process" | "receipts:issue"
  | "inventory:manage" | "reports:view" | "settings:manage" | "tables:manage";

const permissions: Record<Role, readonly Permission[]> = {
  OWNER: ["users:manage","menu:manage","orders:create","orders:update","orders:view","payments:process","receipts:issue","inventory:manage","reports:view","settings:manage","tables:manage"],
  ADMIN: ["users:manage","menu:manage","orders:view","inventory:manage","reports:view","settings:manage","tables:manage"],
  MANAGER: ["menu:manage","orders:view","inventory:manage","reports:view","tables:manage"],
  WAITER: ["orders:create","orders:update","orders:view"],
  CASHIER: ["orders:view","payments:process","receipts:issue"],
  KITCHEN: ["orders:view","orders:update"],
  INVENTORY: ["inventory:manage"]
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return permissions[role].includes(permission);
}

/** Always compare the active branch to the membership branch on the server. */
export function canAccessBranch(membershipBranchId: string, activeBranchId: string): boolean {
  return membershipBranchId.length > 0 && membershipBranchId === activeBranchId;
}
