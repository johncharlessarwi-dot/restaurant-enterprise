import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";
const reservationSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(7).max(30),
  guests: z.number().int().min(1).max(100),
  tableId: z.string().min(1).max(128).optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  notes: z.string().trim().max(500).optional()
}).strict();

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:view")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  if ((from && !Number.isFinite(new Date(from).getTime())) || (to && !Number.isFinite(new Date(to).getTime()))) return NextResponse.json({ error: "Invalid reservation date filter." }, { status: 400 });
  const where = { branchId: session.branchId, ...(session.role === "CUSTOMER" ? { createdById: session.userId } : {}), ...(from || to ? { startsAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lt: new Date(to) } : {}) } } : {}) };
  const reservations = await prisma.reservation.findMany({ where, include: { table: { select: { id: true, label: true, capacity: true } } }, orderBy: { startsAt: "asc" }, take: 250 });
  return NextResponse.json({ reservations });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:create")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof reservationSchema>;
  try { input = reservationSchema.parse(await request.json()); } catch { return NextResponse.json({ error: "Invalid reservation details." }, { status: 400 }); }
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (startsAt <= new Date() || endsAt <= startsAt || endsAt.getTime() - startsAt.getTime() > 12 * 60 * 60 * 1000) {
    return NextResponse.json({ error: "Choose a future time window no longer than 12 hours." }, { status: 400 });
  }
  try {
    const reservation = await prisma.$transaction(async tx => {
      if (input.tableId) {
        const table = await tx.diningTable.findFirst({ where: { id: input.tableId, branchId: session.branchId, isActive: true }, select: { id: true, capacity: true } });
        if (!table || table.capacity < input.guests) throw new Error("TABLE_UNAVAILABLE");
        const conflict = await tx.reservation.findFirst({ where: { tableId: table.id, branchId: session.branchId, status: { notIn: ["CANCELLED", "COMPLETED"] }, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } }, select: { id: true } });
        if (conflict) throw new Error("TABLE_BOOKED");
      }
      const created = await tx.reservation.create({ data: { branchId: session.branchId, tableId: input.tableId, customerName: input.customerName, customerPhone: input.customerPhone, guests: input.guests, startsAt, endsAt, notes: input.notes, createdById: session.userId } });
      await tx.auditLog.create({ data: { organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId, action: "RESERVATION_CREATED", entityType: "Reservation", entityId: created.id, metadata: { guests: input.guests, tableId: input.tableId ?? null } } });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ reservation }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "TABLE_UNAVAILABLE") return NextResponse.json({ error: "The selected table is unavailable or too small for this party." }, { status: 409 });
    if (error instanceof Error && error.message === "TABLE_BOOKED") return NextResponse.json({ error: "This table already has a reservation in that time window." }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "A reservation for this table was created at the same time. Refresh availability and try again." }, { status: 409 });
    }
    return NextResponse.json({ error: "Unable to create reservation." }, { status: 500 });
  }
}
