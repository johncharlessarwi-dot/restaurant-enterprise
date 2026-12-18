import { NextRequest, NextResponse } from "next/server";
import { Prisma, ReservationStatus } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { canTransitionReservation } from "@/lib/reservation-status";

export const runtime = "nodejs";

const updateSchema = z.object({
  reservationId: z.string().min(1).max(128),
  expectedStatus: z.nativeEnum(ReservationStatus),
  status: z.nativeEnum(ReservationStatus)
}).strict();

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:update")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  let input: z.infer<typeof updateSchema>;
  try {
    input = updateSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid reservation status update." }, { status: 400 });
  }

  if (!canTransitionReservation(input.expectedStatus, input.status)) {
    return NextResponse.json({ error: "This reservation status transition is not allowed." }, { status: 409 });
  }

  try {
    const reservation = await prisma.$transaction(async tx => {
      const current = await tx.reservation.findFirst({
        where: {
          id: input.reservationId,
          branchId: session.branchId,
          status: input.expectedStatus
        },
        select: { id: true, status: true }
      });
      if (!current) throw new Error("RESERVATION_CONFLICT");

      const changed = await tx.reservation.updateMany({
        where: {
          id: current.id,
          branchId: session.branchId,
          status: input.expectedStatus
        },
        data: { status: input.status }
      });
      if (changed.count !== 1) throw new Error("RESERVATION_CONFLICT");

      const updated = await tx.reservation.findFirst({
        where: { id: current.id, branchId: session.branchId },
        include: { table: { select: { id: true, label: true, capacity: true } } }
      });
      if (!updated) throw new Error("RESERVATION_CONFLICT");

      await tx.auditLog.create({
        data: {
          organizationId: session.organizationId,
          branchId: session.branchId,
          actorUserId: session.userId,
          action: "RESERVATION_STATUS_CHANGED",
          entityType: "Reservation",
          entityId: current.id,
          metadata: { from: input.expectedStatus, to: input.status }
        }
      });
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return NextResponse.json({ reservation });
  } catch (error) {
    if (error instanceof Error && error.message === "RESERVATION_CONFLICT") {
      return NextResponse.json({ error: "Reservation not found or its status has changed. Refresh and retry." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      return NextResponse.json({ error: "Another reservation update happened concurrently. Refresh and retry." }, { status: 409 });
    }
    return NextResponse.json({ error: "Unable to update reservation safely." }, { status: 500 });
  }
}
