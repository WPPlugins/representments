// Currency is always rendered in en-US form (e.g. "$33,696"), identically
// across locales. The figures are USD regardless of the page language, and the
// locale-aware Intl output for Spanish (es-US yields "33.696 US$") reads as a
// different, foreign currency next to the rest of the UI. Presenting every
// dollar amount the one canonical way keeps the ROI calculator, pricing, and
// checkout consistent in English and Spanish alike.
const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatUsd(n: number): string {
  return usdWhole.format(n);
}

/**
 * A whole amount in a given ISO currency, en-US form. USD goes through
 * formatUsd so it stays identical everywhere. Shopify disputes carry the
 * store's own currency; showing a EUR chargeback as "$" is a 2.1.4 finding.
 */
export function formatAmount(n: number, currency: string | null | undefined): string {
  const code = (currency ?? "USD").trim().toUpperCase();
  if (code === "USD") return formatUsd(n);
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${n.toLocaleString("en-US")} ${code}`;
  }
}

/**
 * An amount held in minor units (cents), en-US form, with the cents shown
 * when there are any: "$186.40", "$429". Used where the figure sits beside a
 * response that quotes it exactly, so the two always agree.
 */
export function formatMinor(minor: number, currency: string | null | undefined): string {
  const code = (currency ?? "USD").trim().toUpperCase();
  const digits = minor % 100 === 0 ? 0 : 2;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(minor / 100);
  } catch {
    return `${(minor / 100).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${code}`;
  }
}
