import { describe, expect, it, vi } from "vitest";
import { singleFlight } from "./singleFlight";

describe("singleFlight (session.run guard)", () => {
  it("ignores a second call with the same key while the first is pending", async () => {
    const flight = singleFlight();
    let finish!: (v: string) => void;
    const call = vi.fn(() => new Promise<string>((resolve) => (finish = resolve)));
    const first = flight.run("create", call, null);
    const second = flight.run("create", call, null);
    expect(await second).toBeNull();
    expect(call).toHaveBeenCalledOnce();
    expect(flight.isPending("create")).toBe(true);
    finish("hash1");
    expect(await first).toBe("hash1");
    expect(flight.isPending("create")).toBe(false);
  });

  it("frees the key after the call settles, also after a failure", async () => {
    const flight = singleFlight();
    await expect(flight.run("create", () => Promise.reject(new Error("rate limited")), null)).rejects.toThrow("rate limited");
    expect(await flight.run("create", async () => "hash2", null)).toBe("hash2");
  });

  it("lets different keys run at the same time", async () => {
    const flight = singleFlight();
    const call = vi.fn(async () => "ok");
    await Promise.all([flight.run("create", call, null), flight.run("void:1", call, null)]);
    expect(call).toHaveBeenCalledTimes(2);
  });
});
