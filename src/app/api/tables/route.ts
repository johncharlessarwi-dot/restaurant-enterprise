import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
export const runtime = "nodejs";
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:view")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const now = new Date();
  const [tables, activeOrders, activeReservations] = await Promise.all([
    prisma.diningTable.findMany({ where: { branchId: session.branchId, isActive: true }, select: { id: true, label: true, capacity: true }, orderBy: { label: "asc" } }),
    prisma.order.findMany({ where: { branchId: session.branchId, status: { in: ["PLACED", "ACCEPTED", "PREPARING", "READY", "SERVED"] }, tableId: { not: null } }, select: { tableId: true } }),
    prisma.reservation.findMany({ where: { branchId: session.branchId, status: { notIn: ["CANCELLED", "COMPLETED"] }, startsAt: { lte: now }, endsAt: { gt: now }, tableId: { not: null } }, select: { tableId: true } })
  ]);
  const occupied = new Set([...activeOrders, ...activeReservations].map(row => row.tableId).filter((id): id is string => Boolean(id)));
  return NextResponse.json({ tables: tables.map(table => ({ ...table, isAvailable: !occupied.has(table.id) })) });
}
