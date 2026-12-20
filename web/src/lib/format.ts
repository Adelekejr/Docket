const STROOPS = 10_000_000n;

/** 2500000000n -> "250.00"; keeps up to 7 decimals, at least 2. */
export function formatXlm(stroops: bigint): string {
  const negative = stroops < 0n;
  const abs = negative ? -stroops : stroops;
  const whole = (abs / STROOPS).toLocaleString("en-US");
  const fraction = (abs % STROOPS).toString().padStart(7, "0").replace(/0+$/, "").padEnd(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

/** "12.5" -> 125000000n. Returns null for anything that is not a positive amount with at most 7 decimals. */
export function parseXlm(input: string): bigint | null {
  const text = input.trim().replace(/,/g, "");
  const match = /^(\d{1,12})(?:\.(\d{1,7}))?$/.exec(text);
  if (!match) return null;
  const value = BigInt(match[1]!) * STROOPS + BigInt((match[2] ?? "").padEnd(7, "0"));
  return value > 0n ? value : null;
}

/** "GC7YH63J...XRH2AT" -> "GC7Y…H2AT". */
export function shortKey(key: string, head = 4, tail = 4): string {
  return key.length <= head + tail + 1 ? key : `${key.slice(0, head)}…${key.slice(-tail)}`;
}

/** A count with its noun: "1 invoice", "0 invoices", "3 invoices". */
export function plural(n: number, noun: string, many = `${noun}s`): string {
  return `${n} ${n === 1 ? noun : many}`;
}
