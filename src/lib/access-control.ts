export type Role = "CUSTOMER" | "CHEF" | "OWNER" | "ADMIN" | "MANAGER" | "WAITER" | "CASHIER" | "KITCHEN" | "INVENTORY";
export type Permission =
  | "users:manage" | "menu:manage" | "orders:create" | "orders:update"
  | "orders:view" | "payments:process" | "receipts:issue"
  | "inventory:manage" | "reports:view" | "settings:manage";

const permissions: Record<Role, readonly Permission[]> = {
  CUSTOMER: ["orders:create","orders:view"],
  CHEF: ["orders:view","orders:update"],
  OWNER: ["users:manage","menu:manage","orders:create","orders:update","orders:view","payments:process","receipts:issue","inventory:manage","reports:view","settings:manage"],
  ADMIN: ["users:manage","menu:manage","orders:view","inventory:manage","reports:view","settings:manage"],
  MANAGER: ["menu:manage","orders:view","inventory:manage","reports:view"],
  WAITER: ["orders:create","orders:update","orders:view"],
  CASHIER: ["orders:view","payments:process","receipts:issue"],
  KITCHEN: ["orders:view","orders:update"],
  INVENTORY: ["inventory:manage"]
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return Object.prototype.hasOwnProperty.call(permissions, role) && permissions[role].includes(permission);
}

/** Always compare the active branch to the membership branch on the server. */
export function canAccessBranch(membershipBranchId: string, activeBranchId: string): boolean {
  return membershipBranchId.length > 0 && membershipBranchId === activeBranchId;
}
