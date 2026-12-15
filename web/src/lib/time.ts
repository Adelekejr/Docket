/** Times are unix seconds everywhere; they are shown in the visitor's own time zone. */
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function formatDay(unix: bigint | number): string {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", timeZone: zone() }).format(
    Number(unix) * 1000,
  );
}

/** "18 Dec 2026, 23:59 GMT+1" in the visitor's zone, with the zone's short name. */
export function formatDateTime(unix: bigint | number): string {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone: zone(),
  }).format(Number(unix) * 1000);
}

export function formatTime(unix: bigint | number): string {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: zone(),
  }).format(Number(unix) * 1000);
}

/** A local date "2026-12-18" -> unix seconds at the end of that local day (23:59:59). */
export function endOfLocalDay(date: string): bigint | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const end = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59);
  return Number.isNaN(end.getTime()) ? null : BigInt(Math.floor(end.getTime() / 1000));
}

/** Today's local date as "YYYY-MM-DD", offset by `days`. */
export function localDateInput(days = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function zoneName(): string {
  return zone();
}
