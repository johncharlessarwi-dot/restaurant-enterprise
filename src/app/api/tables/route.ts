import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { hasPermission, type Role } from "@/lib/access-control";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
const tableSchema = z.object({
  label: z.string().trim().min(1).max(40),
  capacity: z.number().int().min(1).max(40)
}).strict();

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:view")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const tables = await prisma.diningTable.findMany({
    where: { branchId: session.branchId },
    include: { _count: { select: { orders: true, reservations: true } } },
    orderBy: { label: "asc" }
  });
  return NextResponse.json({ tables });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "tables:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof tableSchema>;
  try { input = tableSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Provide a table label and capacity from 1 to 40." }, { status: 400 }); }
  try {
    const table = await prisma.diningTable.create({
      data: { branchId: session.branchId, label: input.label, capacity: input.capacity }
    });
    return NextResponse.json({ table }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "A table with this label already exists in the branch." }, { status: 409 });
    }
    return NextResponse.json({ error: "Unable to create table." }, { status: 500 });
  }
}
