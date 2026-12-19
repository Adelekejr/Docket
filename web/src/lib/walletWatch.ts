import { useEffect } from "react";
import type { WalletEvent, WalletStatus } from "@docket/client/flows/wallet";

const EVERY_MS = 500;
const FOR_MS = 6000;

interface Listens {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

/**
 * Asks for the extension again while none was found: every 500 ms for 6 s, and on window focus or when the tab becomes visible.
 * Stops at the first answer that is not NO_EXTENSION. Returns the cleanup.
 */
export function watchForWallet(
  check: () => Promise<WalletEvent>,
  report: (event: WalletEvent) => void,
  win: Listens,
  doc: Listens & { visibilityState: string },
): () => void {
  let stopped = false;
  let asking = false;
  const ask = () => {
    if (stopped || asking) return;
    asking = true;
    void check().then((event) => {
      asking = false;
      if (stopped) return;
      report(event);
      if (event.type !== "NO_EXTENSION") stop();
    });
  };
  const onVisible = () => {
    if (doc.visibilityState === "visible") ask();
  };
  let ticks = 0;
  const timer = setInterval(() => {
    ask();
    ticks += 1;
    if (ticks >= FOR_MS / EVERY_MS) clearInterval(timer);
  }, EVERY_MS);
  win.addEventListener("focus", ask);
  doc.addEventListener("visibilitychange", onVisible);
  function stop() {
    stopped = true;
    clearInterval(timer);
    win.removeEventListener("focus", ask);
    doc.removeEventListener("visibilitychange", onVisible);
  }
  return stop;
}

/** Runs watchForWallet only while the wallet state is NoWallet, so never while Signing. */
export function useWalletWatch(status: WalletStatus, check: () => Promise<WalletEvent>, report: (event: WalletEvent) => void): void {
  useEffect(() => {
    if (status !== "NoWallet") return;
    return watchForWallet(check, report, window, document);
  }, [status, check, report]);
}
