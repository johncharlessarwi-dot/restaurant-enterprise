import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
export const runtime = "nodejs";
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "menu:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const items = await prisma.menuItem.findMany({ where: { branchId: session.branchId }, orderBy: [{ category: "asc" }, { name: "asc" }] });
  return NextResponse.json({ items });
}
