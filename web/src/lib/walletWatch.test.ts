import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WALLET_INITIAL, walletReducer, type WalletEvent, type WalletState } from "@docket/client/flows/wallet";
import { watchForWallet } from "./walletWatch";

const ADDRESS = "GDQNY3PBOJOKYZSRMK2S7LHHGWZIUISD4QORETLMXEWXBI7KFZZMKTL3";
const NONE: WalletEvent = { type: "NO_EXTENSION" };
const READY: WalletEvent = { type: "READY", address: ADDRESS };

function page() {
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  return { win, doc };
}

/** A tab whose first check (on mount) finds no extension, then watches with the given later answers. */
async function setup(later: WalletEvent[]) {
  const answers = [NONE, ...later];
  const check = vi.fn(async () => answers.shift() ?? NONE);
  let state: WalletState = WALLET_INITIAL;
  const report = (event: WalletEvent) => {
    state = walletReducer(state, event);
  };
  report(await check());
  const { win, doc } = page();
  const stop = watchForWallet(check, report, win, doc);
  return { check, stop, win, doc, state: () => state };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("watchForWallet", () => {
  it("finds an extension that answers on the third check, without a reload", async () => {
    const tab = await setup([NONE, READY]);
    expect(tab.state().status).toBe("NoWallet");
    await vi.advanceTimersByTimeAsync(500);
    expect(tab.state().status).toBe("NoWallet");
    await vi.advanceTimersByTimeAsync(500);
    expect(tab.state()).toEqual({ status: "Connected", address: ADDRESS, error: null });
    expect(tab.check).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(6000);
    expect(tab.check).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("gives up the timer after 6 seconds but still checks on focus and when the tab becomes visible", async () => {
    const tab = await setup([]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(tab.check).toHaveBeenCalledTimes(1 + 12);
    expect(vi.getTimerCount()).toBe(0);
    tab.win.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(0);
    expect(tab.check).toHaveBeenCalledTimes(14);
    tab.doc.visibilityState = "hidden";
    tab.doc.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(tab.check).toHaveBeenCalledTimes(14);
    tab.doc.visibilityState = "visible";
    tab.doc.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(tab.check).toHaveBeenCalledTimes(15);
    tab.stop();
  });

  it("stops checking after cleanup", async () => {
    const tab = await setup([]);
    tab.stop();
    expect(vi.getTimerCount()).toBe(0);
    tab.win.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(2000);
    expect(tab.check).toHaveBeenCalledTimes(1);
  });

  it("never changes a Signing state", async () => {
    let state: WalletState = { status: "Signing", address: ADDRESS, error: null };
    const { win, doc } = page();
    const stop = watchForWallet(async () => NONE, (event) => (state = walletReducer(state, event)), win, doc);
    await vi.advanceTimersByTimeAsync(1000);
    expect(state.status).toBe("Signing");
    stop();
  });
});
