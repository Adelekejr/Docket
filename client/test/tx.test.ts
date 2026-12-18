import { describe, expect, it } from "vitest";
import { sendOnceMore } from "../src/tx.ts";

/** A fake RPC send that answers with the given statuses in turn. */
function rpc(...statuses: string[]) {
  let calls = 0;
  const send = async () => ({ status: statuses[Math.min(calls++, statuses.length - 1)] });
  return { send, calls: () => calls };
}

describe("sendOnceMore", () => {
  it("sends once when RPC takes the transaction", async () => {
    const r = rpc("PENDING");
    expect((await sendOnceMore(r.send, 0)).status).toBe("PENDING");
    expect(r.calls()).toBe(1);
  });

  it("sends a second time after TRY_AGAIN_LATER", async () => {
    const r = rpc("TRY_AGAIN_LATER", "PENDING");
    expect((await sendOnceMore(r.send, 0)).status).toBe("PENDING");
    expect(r.calls()).toBe(2);
  });

  it("stops after the second try and returns its answer", async () => {
    const r = rpc("TRY_AGAIN_LATER", "TRY_AGAIN_LATER", "PENDING");
    expect((await sendOnceMore(r.send, 0)).status).toBe("TRY_AGAIN_LATER");
    expect(r.calls()).toBe(2);
  });

  it("does not send again after an ERROR", async () => {
    const r = rpc("ERROR", "PENDING");
    expect((await sendOnceMore(r.send, 0)).status).toBe("ERROR");
    expect(r.calls()).toBe(1);
  });
});
