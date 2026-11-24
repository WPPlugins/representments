import { formatInstant } from "@/lib/ratio-radar/store-zone";

/**
 * Cards 19 and 30's {time}: the deadline's clock time in the store's zone,
 * from the same instant the screen printed the date from. Null for a bare
 * date (no time was given), so those cards hold (R19, R30).
 */
export function marloTime(dueBy: string | null, timeZone: string | undefined): string | null {
  if (!dueBy || /^\d{4}-\d{2}-\d{2}$/.test(dueBy)) return null;
  const ms = Date.parse(dueBy);
  return Number.isNaN(ms) ? null : formatInstant(ms, { hour: "numeric", minute: "2-digit" }, timeZone);
}
