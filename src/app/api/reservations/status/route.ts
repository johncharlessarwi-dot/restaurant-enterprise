import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { hasPermission, type Role } from "@/lib/access-control";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({
  reservationId: z.string().min(1).max(128),
  status: z.enum(["CHECKED_IN", "SEATED", "COMPLETED", "CANCELLED", "NO_SHOW"])
}).strict();

const transitions: Record<string, readonly string[]> = {
  BOOKED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CHECKED_IN: ["SEATED", "CANCELLED"],
  SEATED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: []
};

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:update")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof updateSchema>;
  try { input = updateSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Invalid reservation status update." }, { status: 400 }); }

  const current = await prisma.reservation.findFirst({
    where: { id: input.reservationId, branchId: session.branchId },
    select: { id: true, status: true }
  });
  if (!current) return NextResponse.json({ error: "Reservation not found." }, { status: 404 });
  if (!transitions[current.status].includes(input.status)) {
    return NextResponse.json({ error: `Cannot move a ${current.status.toLowerCase()} reservation to ${input.status.toLowerCase()}.` }, { status: 409 });
  }
  const updated = await prisma.reservation.updateMany({
    where: { id: current.id, branchId: session.branchId, status: current.status },
    data: { status: input.status }
  });
  if (!updated.count) return NextResponse.json({ error: "Reservation changed. Refresh and retry." }, { status: 409 });
  const reservation = await prisma.reservation.findFirst({
    where: { id: current.id, branchId: session.branchId },
    include: { table: { select: { id: true, label: true, capacity: true } } }
  });
  return NextResponse.json({ reservation });
}
