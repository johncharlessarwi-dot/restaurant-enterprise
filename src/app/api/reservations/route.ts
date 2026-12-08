import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { reservationWindowsOverlap } from "@/lib/reservation-workflow";
import { hasPermission, type Role } from "@/lib/access-control";

export const runtime = "nodejs";
const createReservationSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(5).max(32),
  partySize: z.number().int().min(1).max(40),
  startsAt: z.string().datetime(),
  durationMinutes: z.number().int().min(15).max(480).default(90),
  tableId: z.string().min(1).max(128).optional().nullable(),
  notes: z.string().trim().max(1000).optional()
}).strict();

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:view")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const [reservations, tables] = await Promise.all([
    prisma.reservation.findMany({
      where: { branchId: session.branchId },
      include: { table: { select: { id: true, label: true, capacity: true } } },
      orderBy: { startsAt: "asc" },
      take: 250
    }),
    prisma.diningTable.findMany({
      where: { branchId: session.branchId, isActive: true },
      select: { id: true, label: true, capacity: true },
      orderBy: { label: "asc" }
    })
  ]);
  return NextResponse.json({ reservations, tables });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:create")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof createReservationSchema>;
  try { input = createReservationSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Enter a valid guest, party size and reservation time." }, { status: 400 }); }

  const startsAt = new Date(input.startsAt);
  if (startsAt.getTime() < Date.now() - 5 * 60_000) return NextResponse.json({ error: "Reservation time cannot be in the past." }, { status: 400 });
  const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60_000);

  try {
    const reservation = await prisma.$transaction(async tx => {
      if (input.tableId) {
        const table = await tx.diningTable.findFirst({
          where: { id: input.tableId, branchId: session.branchId, isActive: true },
          select: { id: true, capacity: true }
        });
        if (!table) throw new Error("TABLE_UNAVAILABLE");
        if (input.partySize > table.capacity) throw new Error("TABLE_CAPACITY_EXCEEDED");

        const nearby = await tx.reservation.findMany({
          where: {
            branchId: session.branchId,
            tableId: table.id,
            status: { notIn: ["CANCELLED", "NO_SHOW"] },
            startsAt: {
              gte: new Date(startsAt.getTime() - 8 * 60 * 60_000),
              lt: endsAt
            }
          },
          select: { startsAt: true, durationMinutes: true }
        });
        const overlaps = nearby.some(existing => reservationWindowsOverlap(
          { startsAt, durationMinutes: input.durationMinutes },
          { startsAt: existing.startsAt, durationMinutes: existing.durationMinutes }
        ));
        if (overlaps) throw new Error("TABLE_TIME_CONFLICT");
      }
      return tx.reservation.create({
        data: {
          branchId: session.branchId,
          createdById: session.userId,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          partySize: input.partySize,
          startsAt,
          durationMinutes: input.durationMinutes,
          tableId: input.tableId || null,
          notes: input.notes
        },
        include: { table: { select: { id: true, label: true, capacity: true } } }
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ reservation }, { status: 201 });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "TABLE_UNAVAILABLE") return NextResponse.json({ error: "Selected table is not available." }, { status: 409 });
    if (code === "TABLE_CAPACITY_EXCEEDED") return NextResponse.json({ error: "Party size exceeds the selected table capacity." }, { status: 409 });
    if (code === "TABLE_TIME_CONFLICT") return NextResponse.json({ error: "That table already has a reservation during this time." }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return NextResponse.json({ error: "Another reservation changed at the same time. Refresh and retry." }, { status: 409 });
    return NextResponse.json({ error: "Unable to save reservation." }, { status: 500 });
  }
}
