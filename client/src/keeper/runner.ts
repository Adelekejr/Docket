import type { BookEntry } from "../contract.ts";
import { DocketError } from "../errors.ts";
import type { ContractScan } from "../events.ts";
import { classify } from "./classifier.ts";
import { INITIAL, keeperReducer, type KeeperEvent, type KeeperState, type Stray } from "./reducer.ts";

/** Everything the runner touches outside itself, so tests can replace it. */
export interface KeeperPorts {
  /** Ledger to resume from: the contract's last booking, or its deploy ledger. */
  cursorLedger(): Promise<number>;
  oldestLedger(): Promise<number>;
  scan(fromLedger: number): Promise<ContractScan>;
  simulateBook(entries: BookEntry[]): Promise<void>;
  /** Signs and submits a booking. Throws UserDeclined when the person says no. */
  book(entries: BookEntry[]): Promise<void>;
  /** Bumps active records' TTL once per session (see docs/KEEPER.md). */
  keepAlive(): Promise<void>;
}

export class UserDeclined extends Error {}

export const HISTORY_TOO_OLD =
  "History older than about 7 days cannot be scanned. Unbooked payments sent before then are not shown; open the dashboard at least once a week.";

const strayKey = (s: Stray) => `${s.event.txHash}:${s.event.eventIndex}`;

export class KeeperRunner {
  state: KeeperState = INITIAL;
  private nextFrom: number | null = null;
  private readonly ports: KeeperPorts;
  private readonly autoBook: boolean;
  private readonly onChange: (state: KeeperState) => void;

  constructor(ports: KeeperPorts, options: { autoBook: boolean; onChange: (state: KeeperState) => void }) {
    this.ports = ports;
    this.autoBook = options.autoBook;
    this.onChange = options.onChange;
  }

  private dispatch(event: KeeperEvent) {
    const next = keeperReducer(this.state, event);
    if (next !== this.state) {
      this.state = next;
      this.onChange(next);
    }
  }

  async start(): Promise<void> {
    this.dispatch({ type: "START" });
    await this.scan();
  }

  /** Next poll; only scans again from Synced. */
  async tick(): Promise<void> {
    if (this.state.status !== "Synced") return;
    this.dispatch({ type: "TICK" });
    await this.scan();
  }

  async retry(): Promise<void> {
    this.dispatch({ type: "RETRY" });
    await this.scan();
  }

  stop(): void {
    this.nextFrom = null;
    this.dispatch({ type: "STOP" });
  }

  async bookPending(): Promise<void> {
    if (this.state.status !== "PendingBooking") return;
    this.dispatch({ type: "BOOK_CLICKED" });
    try {
      await this.ports.book(this.state.pending);
    } catch (failure) {
      if (failure instanceof UserDeclined) this.dispatch({ type: "USER_DECLINED" });
      else if (failure instanceof DocketError && failure.code !== undefined)
        this.dispatch({ type: "BOOK_REJECTED", error: failure.message });
      else this.dispatch({ type: "NETWORK_ERROR", error: errorText(failure) });
      return;
    }
    this.dispatch({ type: "BOOK_OK" });
    await this.scan();
  }

  private async scan(): Promise<void> {
    if (this.state.status !== "Scanning") return;
    try {
      const from = this.nextFrom ?? (await this.ports.cursorLedger());
      if (from < (await this.ports.oldestLedger())) {
        this.dispatch({ type: "NETWORK_ERROR", error: HISTORY_TOO_OLD });
        return;
      }
      const scan = await this.ports.scan(from);
      const found = await classify(scan, (entries) => this.ports.simulateBook(entries));
      const strays = new Map(this.state.strays.map((s) => [strayKey(s), s]));
      for (const s of found.strays) strays.set(strayKey(s), s);
      this.nextFrom = found.classifiedTo + 1;
      const common = { strays: [...strays.values()], scannedTo: found.classifiedTo };
      if (found.pending.length > 0) {
        this.nextFrom = found.pending[0].ledger;
        this.dispatch({ type: "SCAN_OK_PENDING", pending: found.pending, ...common });
      } else this.dispatch({ type: "SCAN_OK_NONE", ...common });
    } catch (failure) {
      this.dispatch({ type: "NETWORK_ERROR", error: errorText(failure) });
      return;
    }
    // A failed TTL bump is tried again on the next scan; it never blocks booking.
    await this.ports.keepAlive().catch(() => undefined);
    if (this.autoBook) await this.bookPending();
  }

  /** Polls while the page is visible. Returns the function that stops polling. */
  startPolling(intervalMs = 5_000, isVisible: () => boolean = pageVisible): () => void {
    const timer = setInterval(() => {
      if (isVisible()) void this.tick();
    }, intervalMs);
    return () => clearInterval(timer);
  }
}

function pageVisible(): boolean {
  return typeof document === "undefined" || document.visibilityState === "visible";
}

/** RPC errors arrive as plain `{ code, message }` objects, not Error instances. */
function errorText(failure: unknown): string {
  if (failure instanceof Error) return failure.message;
  if (typeof failure === "object" && failure !== null && "message" in failure) return String(failure.message);
  return String(failure);
}
