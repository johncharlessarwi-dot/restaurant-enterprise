import type { OrderStatus } from "@prisma/client";
import type { Role } from "@/lib/access-control";

const transitions: Partial<Record<OrderStatus, readonly OrderStatus[]>> = {
  PLACED: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["SERVED", "CANCELLED"],
  SERVED: ["COMPLETED", "CANCELLED"]
};

export function canTransitionOrder(
  role: Role,
  current: OrderStatus,
  next: OrderStatus
): boolean {
  if (!transitions[current]?.includes(next)) return false;
  if (next === "CANCELLED") return role === "OWNER" || role === "ADMIN" || role === "MANAGER";
  if (role === "OWNER" || role === "ADMIN" || role === "MANAGER") return true;
  if (role === "KITCHEN" || role === "CHEF") {
    return (current === "PLACED" && next === "ACCEPTED")
      || (current === "ACCEPTED" && next === "PREPARING")
      || (current === "PREPARING" && next === "READY");
  }
  if (role === "WAITER") return (current === "READY" && next === "SERVED") || (current === "SERVED" && next === "COMPLETED");
  return false;
}
