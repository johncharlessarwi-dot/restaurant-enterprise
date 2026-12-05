import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:view")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const orders = await prisma.order.findMany({
    where: { branchId: session.branchId, status: { in: ["PLACED", "ACCEPTED", "PREPARING", "READY"] } },
    include: { lines: true, table: { select: { label: true } } },
    orderBy: { createdAt: "asc" },
    take: 100
  });
  return NextResponse.json({ orders });
}
