/**
 * The store's time zone, as the WooCommerce screens print dates (Marlo
 * Stage 0, review-5 fix 9). WordPress gives a named zone ("Australia/Sydney")
 * or, on a manual setting, an offset ("+10:00"). Anything unreadable becomes
 * undefined, and undefined means UTC: exactly what Shopify and Stripe print.
 *
 * Two kinds of value reach a formatter. A bare date ("2026-11-18") is already
 * a calendar day and prints as written. An instant (a deadline, a send time)
 * prints as the store's calendar day.
 */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const OFFSET = /^([+-])(\d{2}):(\d{2})$/;
const NAMED = /^[A-Za-z][A-Za-z0-9_+\-/]{0,63}$/;

function formats(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone }).format(0);
    return true;
  } catch {
    return false;
  }
}

/** A zone Intl can format with, or undefined. Never throws. */
export function normalizeTimeZone(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim();
  const off = OFFSET.exec(v);
  if (off) {
    const [, sign, hh, mm] = off;
    const h = Number(hh);
    if (h > 14 || Number(mm) >= 60) return undefined;
    if (mm === "00") {
      if (h === 0) return "UTC";
      // Etc/GMT signs run the other way: UTC+10 is Etc/GMT-10.
      return `Etc/GMT${sign === "+" ? "-" : "+"}${h}`;
    }
    // Kept as written even where Intl has no offset zones (older Safari and
    // Firefox): the formatters below shift by the offset themselves, so the
    // store's clock never depends on the browser (Item 4 fix 4).
    return v;
  }
  if (!NAMED.test(v)) return undefined;
  return formats(v) ? v : undefined;
}

/** A fixed offset zone ("+05:30") as minutes east of UTC; null for a named zone. */
function offsetMinutes(zone: string): number | null {
  const off = OFFSET.exec(zone);
  if (!off) return null;
  const [, sign, hh, mm] = off;
  return (sign === "-" ? -1 : 1) * (Number(hh) * 60 + Number(mm));
}

/** An instant's calendar day, "YYYY-MM-DD", in the zone (UTC when none). */
export function localDay(ms: number, zone?: string): string {
  const shift = zone ? offsetMinutes(zone) : null;
  if (shift !== null) return new Date(ms + shift * 60_000).toISOString().slice(0, 10);
  if (!zone) return new Date(ms).toISOString().slice(0, 10);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** An instant in ms as the zone prints it (UTC when none). */
export function formatInstant(ms: number, opts: Intl.DateTimeFormatOptions, zone?: string): string {
  const shift = zone ? offsetMinutes(zone) : null;
  if (shift !== null) return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: "UTC" }).format(new Date(ms + shift * 60_000));
  return new Intl.DateTimeFormat("en-US", { ...opts, timeZone: zone ?? "UTC" }).format(new Date(ms));
}

/** A bare date as written; an instant as the store's day. Null when unreadable. */
export function monthDay(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions, zone?: string): string | null {
  if (!iso) return null;
  const bare = DATE_ONLY.test(iso);
  const ms = Date.parse(bare ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(ms)) return null;
  return formatInstant(ms, opts, bare ? "UTC" : zone);
}
