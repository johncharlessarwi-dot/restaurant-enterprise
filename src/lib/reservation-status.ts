export type ReservationStatusValue = "BOOKED" | "CANCELLED" | "SEATED" | "COMPLETED";

const allowedTransitions: Record<ReservationStatusValue, readonly ReservationStatusValue[]> = {
  BOOKED: ["SEATED", "CANCELLED"],
  SEATED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: []
};

export function canTransitionReservation(
  current: ReservationStatusValue,
  next: ReservationStatusValue
): boolean {
  return allowedTransitions[current].includes(next);
}
