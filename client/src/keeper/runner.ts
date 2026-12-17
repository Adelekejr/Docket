import type { BookEntry } from "../contract.ts";
import { DocketError } from "../errors.ts";
import type { ContractScan } from "../events.ts";
import { classify } from "./classifier.ts";
import { INITIAL, keeperReducer, type KeeperEvent, type KeeperState, type Stray } from "./reducer.ts";

/** Everything the runner touches outside itself, so tests can replace it. */
export interface KeeperPorts {
  /** Ledger to resume from: the contract's last booking, or its deploy ledger. */
  cursorLedger(): Promise<number>;
  /** Where "Rescan history" starts: the contract's deploy ledger. */
  deployLedger(): number;
  oldestLedger(): Promise<number>;
  scan(fromLedger: number): Promise<ContractScan>;
  simulateBook(entries: BookEntry[]): Promise<void>;
  /** Signs and submits a booking. Throws UserDeclined when the person says no. */
  book(entries: BookEntry[]): Promise<void>;
  /** Bumps active records' TTL once per session (see docs/KEEPER.md). */
  keepAlive(): Promise<void>;
}

export class UserDeclined extends Error {}

export const HISTORY_GAP =
  "Payments sent before about 7 days ago could not be scanned: Testnet RPC no longer keeps them. Open the dashboard at least once a week.";

/** Backoff before the one automatic retry of a failed scan (docs/KEEPER.md). */
const SCAN_RETRY_MS = 2_000;

const strayKey = (s: Stray) => `${s.event.txHash}:${s.event.eventIndex}`;

export class KeeperRunner {
  state: KeeperState = INITIAL;
  private nextFrom: number | null = null;
  private readonly ports: KeeperPorts;
  private readonly autoBook: boolean;
  private readonly onChange: (state: KeeperState) => void;
  private readonly retryDelayMs: number;

  constructor(
    ports: KeeperPorts,
    options: { autoBook: boolean; onChange: (state: KeeperState) => void; retryDelayMs?: number },
  ) {
    this.ports = ports;
    this.autoBook = options.autoBook;
    this.onChange = options.onChange;
    this.retryDelayMs = options.retryDelayMs ?? SCAN_RETRY_MS;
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

  /** Clears the strays and scans again from the deploy ledger (docs/KEEPER.md, row 11). */
  async rescan(): Promise<void> {
    if (this.state.status !== "Synced" && this.state.status !== "Failed") return;
    this.nextFrom = this.ports.deployLedger();
    this.dispatch({ type: "RESCAN" });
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
    let outcome = await this.scanOnce();
    if (outcome.kind === "failed") {
      await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs));
      if (this.state.status !== "Scanning") return;
      outcome = await this.scanOnce();
    }
    if (outcome.kind === "failed") this.dispatch({ type: "NETWORK_ERROR", error: outcome.error });
    if (outcome.kind !== "ok") return;
    // A failed TTL bump is tried again on the next scan; it never blocks booking.
    await this.ports.keepAlive().catch(() => undefined);
    if (this.autoBook) await this.bookPending();
  }

  /** One read of the chain. "failed" is a network or RPC failure that may pass on a retry. */
  private async scanOnce(): Promise<{ kind: "ok" } | { kind: "failed"; error: string }> {
    try {
      const wanted = this.nextFrom ?? (await this.ports.cursorLedger());
      const oldest = await this.ports.oldestLedger();
      const from = Math.max(wanted, oldest);
      const gap = wanted < oldest ? { gap: { from: wanted, to: oldest - 1 } } : {};
      const scan = await this.ports.scan(from);
      const found = await classify(scan, (entries) => this.ports.simulateBook(entries));
      const strays = new Map(this.state.strays.map((s) => [strayKey(s), s]));
      for (const s of found.strays) strays.set(strayKey(s), s);
      this.nextFrom = found.classifiedTo + 1;
      const common = { strays: [...strays.values()], scannedTo: found.classifiedTo, ...gap };
      if (found.pending.length > 0) {
        this.nextFrom = found.pending[0].ledger;
        this.dispatch({ type: "SCAN_OK_PENDING", pending: found.pending, ...common });
      } else this.dispatch({ type: "SCAN_OK_NONE", ...common });
      return { kind: "ok" };
    } catch (failure) {
      return { kind: "failed", error: errorText(failure) };
    }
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
