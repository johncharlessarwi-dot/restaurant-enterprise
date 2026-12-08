import { describe, expect, it } from "vitest";
import { canTransitionReservation, reservationWindowsOverlap } from "./reservation-workflow";

describe("reservation time windows", () => {
  const at = (hour: number, minute = 0) => new Date(2026, 11, 8, hour, minute);
  it("detects overlapping table bookings", () => {
    expect(reservationWindowsOverlap(
      { startsAt: at(18), durationMinutes: 90 },
      { startsAt: at(19), durationMinutes: 60 }
    )).toBe(true);
  });
  it("allows back-to-back bookings without overlap", () => {
    expect(reservationWindowsOverlap(
      { startsAt: at(18), durationMinutes: 90 },
      { startsAt: at(19, 30), durationMinutes: 60 }
    )).toBe(false);
  });
  it("treats cancelled bookings as a separate state at the API layer", () => {
    expect(canTransitionReservation("CANCELLED", "CHECKED_IN")).toBe(false);
  });
});

describe("reservation lifecycle", () => {
  it("allows booking check-in, seating and completion", () => {
    expect(canTransitionReservation("BOOKED", "CHECKED_IN")).toBe(true);
    expect(canTransitionReservation("CHECKED_IN", "SEATED")).toBe(true);
    expect(canTransitionReservation("SEATED", "COMPLETED")).toBe(true);
  });
  it("does not allow skipping required operational states", () => {
    expect(canTransitionReservation("BOOKED", "SEATED")).toBe(false);
    expect(canTransitionReservation("COMPLETED", "CANCELLED")).toBe(false);
  });
  it("allows a booked reservation to be cancelled or marked no-show", () => {
    expect(canTransitionReservation("BOOKED", "CANCELLED")).toBe(true);
    expect(canTransitionReservation("BOOKED", "NO_SHOW")).toBe(true);
  });
});
