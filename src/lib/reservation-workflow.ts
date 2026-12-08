export type ReservationWindow = { startsAt: Date; durationMinutes: number };
export type ReservationState = "BOOKED" | "CHECKED_IN" | "SEATED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

const allowedTransitions: Record<ReservationState, readonly ReservationState[]> = {
  BOOKED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CHECKED_IN: ["SEATED", "CANCELLED"],
  SEATED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: []
};

export function reservationWindowsOverlap(
  first: ReservationWindow,
  second: ReservationWindow
): boolean {
  const firstStart = first.startsAt.getTime();
  const secondStart = second.startsAt.getTime();
  const firstEnd = firstStart + first.durationMinutes * 60_000;
  const secondEnd = secondStart + second.durationMinutes * 60_000;
  return firstStart < secondEnd && secondStart < firstEnd;
}

export function canTransitionReservation(
  current: ReservationState,
  next: ReservationState
): boolean {
  return allowedTransitions[current].includes(next);
}
