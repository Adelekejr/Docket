import type { State } from "@docket/client/contract";
import styles from "./ui.module.css";

export const STATE_LABEL: Record<State, string> = {
  Open: "Open",
  PartiallyPaid: "Partially paid",
  Paid: "Paid",
  Overpaid: "Overpaid",
  Settled: "Settled",
  Voided: "Voided",
  Expired: "Expired",
};

export function StatusPill({ state, extra, className }: { state: State | "Unavailable"; extra?: string; className?: string }) {
  const label = state === "Unavailable" ? "Unavailable, restore needed" : STATE_LABEL[state];
  return (
    <span className={`${styles.pill} ${styles[state]} ${className ?? ""}`}>
      <i aria-hidden="true" />
      {label}
      {extra ? ` ${extra}` : ""}
    </span>
  );
}

/** Swaps one pill for the next quickly (old out, new in), never showing both for long. */
export function SwapPill({ state, extra }: { state: State; extra?: string }) {
  const all = Object.keys(STATE_LABEL) as State[];
  return (
    <span className={styles.pillSwap} aria-live="polite">
      {all.map((s) => (
        <StatusPill key={s} state={s} extra={s === state ? extra : undefined} className={s === state ? "" : styles.pillOut} />
      ))}
    </span>
  );
}
