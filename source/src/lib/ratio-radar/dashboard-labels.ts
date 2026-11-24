import { localDay, normalizeTimeZone } from "./store-zone";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/**
 * Short, honest freshness label for the dashboard header ("just now", "8m ago",
 * "3h ago", "yesterday", "3d ago", or an ISO date for anything older). `now` is
 * injected so the function stays pure and testable. Returns an empty string
 * when we have no usable timestamp, so the header can fall back to a plain
 * "Live" pill rather than printing "Updated ".
 */
export function freshnessLabel(iso: string | null | undefined, now: Date, timeZone?: string): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const secs = Math.max(0, Math.round((now.getTime() - then) / 1000));
  if (secs < 45) return "just now";
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  // Past a week, the store's calendar date (UTC when no zone is given).
  const zone = normalizeTimeZone(timeZone);
  return zone ? localDay(then, zone) : iso.slice(0, 10);
}

/** "2026-06",false → "Jun 2026"; "2026-07",true → "Jul 2026 · month to date". */
export function formatMonthScope(month: string, partial: boolean): string {
  const [y, m] = month.split("-").map(Number);
  const name = MONTHS[(m ?? 1) - 1] ?? month;
  const base = `${name} ${y}`;
  return partial ? `${base} · month to date` : base;
}

/** One month of a ratio, as the trend chart plots it. */
interface HistoryPoint { month: string; pointBps: number }

/**
 * The worst month in the plotted history other than the one on the gauge, when
 * it reached `aboveBps`.
 *
 * `aboveBps` was a published threshold until 2026-09-06, when ruling B2 took
 * every published line out of the product. The Overview now passes the store's
 * own current rate, so the month this returns is one of the merchant's own that
 * ran worse than this one — a fact about their numbers, with no line in it.
 *
 * The Overview's standing and its rail banner both read a single calendar
 * month, because that is how Visa measures. Nothing beside them said so, so a
 * store that printed 1.60% in April and 0.78% in June carried "Below
 * monitoring thresholds" and a rail full of all-clears on the strength of a
 * quiet July. Every one of those was true of July and read as an all-clear
 * for the store. (The projection this comment also named was deleted on
 * 2026-09-05; the month-scope problem it fixed is unchanged.)
 *
 * The history is already on the bundle and the Ratio screen already plots it,
 * so the fix is to let the headline read it too. Returns null when nothing in
 * range crossed, which is the ordinary case and the one that should stay
 * quiet: this names a month that actually happened, not a projection.
 */
export function recentRatioPeak(
  history: HistoryPoint[],
  currentMonth: string,
  aboveBps: number,
  window = 12,
): HistoryPoint | null {
  // Windowed first, then the gauge's own month dropped: the window is "the
  // last N months of the chart", so excluding first would let month N+1 back in.
  const recent = history.slice(-window).filter((p) => p.month !== currentMonth);
  let worst: HistoryPoint | null = null;
  for (const p of recent) {
    if (p.pointBps < aboveBps) continue;
    if (!worst || p.pointBps > worst.pointBps) worst = p;
  }
  return worst;
}

/*
 * RATIO_SCALE lived here — above 50, acquirer 70, merchant 150 — and was
 * deleted on 2026-09-06 with the rest of the published lines (ruling B2). It
 * survived the forecast's deletion for one stated reason: the verdict word
 * beside the gauge ("under every limit", "past your acquirer's limit") had to
 * stay true, and RatioVerdict.test.tsx existed to catch the two screens
 * disagreeing about it. The verdict word is gone, so the constant that kept it
 * honest has nothing left to keep honest, and that test went with it.
 *
 * The engine's own band definitions are untouched: VISA_VAMP and the ECP
 * programme in payments-core/programs.ts still hold the real figures, because
 * the estimate has to be computed against something. What ruling B2 forbids is
 * a screen stating one.
 */
