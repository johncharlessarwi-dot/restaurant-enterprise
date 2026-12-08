-- Add branch-scoped table reservations with optional table assignment.
CREATE TYPE "ReservationStatus" AS ENUM ('BOOKED', 'CHECKED_IN', 'SEATED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');

CREATE TABLE "Reservation" (
  "id" TEXT NOT NULL,
  "branchId" TEXT NOT NULL,
  "tableId" TEXT,
  "createdById" TEXT NOT NULL,
  "customerName" TEXT NOT NULL,
  "customerPhone" TEXT NOT NULL,
  "partySize" INTEGER NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "durationMinutes" INTEGER NOT NULL DEFAULT 90,
  "status" "ReservationStatus" NOT NULL DEFAULT 'BOOKED',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Reservation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Reservation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Reservation_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "DiningTable"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Reservation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Reservation_partySize_check" CHECK ("partySize" > 0),
  CONSTRAINT "Reservation_duration_check" CHECK ("durationMinutes" BETWEEN 15 AND 480)
);

CREATE INDEX "Reservation_branchId_startsAt_status_idx" ON "Reservation"("branchId", "startsAt", "status");
CREATE INDEX "Reservation_tableId_startsAt_status_idx" ON "Reservation"("tableId", "startsAt", "status");
CREATE INDEX "Reservation_branchId_customerPhone_idx" ON "Reservation"("branchId", "customerPhone");
