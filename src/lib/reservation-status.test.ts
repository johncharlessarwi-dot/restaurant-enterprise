import { describe, expect, it } from "vitest";
import { canTransitionReservation } from "./reservation-status";

describe("reservation lifecycle", () => {
  it("allows a booked reservation to be seated or cancelled", () => {
    expect(canTransitionReservation("BOOKED", "SEATED")).toBe(true);
    expect(canTransitionReservation("BOOKED", "CANCELLED")).toBe(true);
  });

  it("allows a seated reservation to be completed", () => {
    expect(canTransitionReservation("SEATED", "COMPLETED")).toBe(true);
  });

  it("does not allow completed or cancelled reservations to reopen", () => {
    expect(canTransitionReservation("COMPLETED", "SEATED")).toBe(false);
    expect(canTransitionReservation("CANCELLED", "BOOKED")).toBe(false);
  });

  it("does not allow skipping the seating step", () => {
    expect(canTransitionReservation("BOOKED", "COMPLETED")).toBe(false);
  });
});
