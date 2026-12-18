import { describe, expect, it, vi } from "vitest";
import { forgetContract, lookUpContract, readSaved, saveContract } from "./merchantStore";

const G = "GC7YH63JO3O4FIYVPXVLMHCUYMHDKASUG2LCYXJWT7RAVL7BW7XRH2AT";
const C = "CAU577DGR6ZQHFZEGKMOQWKDIROWYEU7HAO7MAH5KKONCJSKLTP5SJWF";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  };
}

describe("own wallet contract note", () => {
  it("finds the contract again when localStorage is empty, and saves it under the same key", async () => {
    const storage = memoryStorage();
    expect(readSaved(storage, G)).toBeNull();
    const find = vi.fn(async () => ({ contractId: C, deployLedger: 6258979 }));
    expect(await lookUpContract(storage, G, find)).toEqual({ contractId: C, deployLedger: 6258979 });
    expect(find).toHaveBeenCalledWith(expect.objectContaining({ name: "testnet" }), G);
    expect([...storage.items.keys()]).toEqual([`docket:merchant:testnet:${G}`]);
    expect(readSaved(storage, G)).toEqual({ contractId: C, deployLedger: 6258979 });
  });

  it("saves nothing when no contract is found", async () => {
    const storage = memoryStorage();
    expect(await lookUpContract(storage, G, async () => null)).toBeNull();
    expect(storage.items.size).toBe(0);
  });

  it("passes a lookup error on, so the page falls back to deploy or paste", async () => {
    const storage = memoryStorage();
    await expect(lookUpContract(storage, G, async () => Promise.reject(new Error("Horizon answered 503")))).rejects.toThrow();
    expect(storage.items.size).toBe(0);
  });

  it("forgets a saved contract", () => {
    const storage = memoryStorage();
    saveContract(storage, G, { contractId: C, deployLedger: 1 });
    forgetContract(storage, G);
    expect(readSaved(storage, G)).toBeNull();
  });
});
