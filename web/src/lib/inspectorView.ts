import type { Booking } from "@docket/client/contract";

/** A booking's identity from its own fields, so a fresh copy of the same booking keeps the same key. */
export function bookingKey(booking: Booking): string {
  return [booking.source, booking.amount, booking.ledger, booking.txHash ?? "", booking.eventIndex ?? ""].join(":");
}

/** What the inspector shows: loading only before the first result for this booking. */
export type InspectorView<R> = { key: string; status: "loading" } | { key: string; status: "shown"; result: R; rechecking: boolean };

export type InspectorEvent<R> = { type: "CHECK"; key: string } | { type: "RESULT"; key: string; result: R };

export function inspectorView<R>(state: InspectorView<R>, event: InspectorEvent<R>): InspectorView<R> {
  if (event.type === "CHECK") {
    if (state.key === event.key && state.status === "shown") return { ...state, rechecking: true };
    return { key: event.key, status: "loading" };
  }
  if (event.key !== state.key) return state;
  return { key: event.key, status: "shown", result: event.result, rechecking: false };
}
