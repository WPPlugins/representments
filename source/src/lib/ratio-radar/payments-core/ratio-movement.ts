/**
 * How this month's rate compares with the store's OWN recent months.
 *
 * The screens used to colour the rate against the published bands — green
 * under every line, amber past the acquirer's, red past the one where payouts
 * stop. Ruling B2 of 2026-09-06 took the bands out of the product, and a hue
 * keyed to 50/70/150bps is a threshold rendered as colour, so the colouring
 * went with the words. This is what the operator asked for in its place: the
 * same glanceable signal, derived from the merchant's own history and from
 * nothing anyone publishes.
 *
 * BOTH, LAYERED — operator ruling, 2026-09-06. Read only against the range of
 * recent months, this spoke once in four: the demo store's real run from
 * January to July says nothing at all except in April. Speaking more often
 * builds the habit and the trust, so the month-on-month comparison leads and
 * fires every month, and the range adds a second clause when the month is
 * genuinely a new extreme. April still stands out; it no longer stands alone.
 *
 * THE RANGE, NOT A BAND AROUND AN AVERAGE. A percentage band needs a magic
 * number nobody can defend, and it would trip monthly on a store bouncing
 * between 0.40% and 0.42%. A store that has run between 0.38% and 0.61% for
 * six months has already told us what its own ordinary looks like.
 *
 * This is also the shape decision register D6 wants for the movement note —
 * "a note when the rate moves against the merchant's own recent history, no
 * line-based trigger, because there are no lines" — so the screen and that
 * email read one definition rather than two.
 */

/** One month of a ratio, as the trend chart plots it. */
interface HistoryPoint {
  month: string;
  pointBps: number;
}

/** How many of the store's own recent months the RANGE reads. Six is two
 *  quarters: long enough that one bad month does not become the whole
 *  baseline, short enough that a store which changed how it sells is not
 *  judged against the business it used to be. */
export const MOVEMENT_WINDOW = 6;

/** Below this many months, "higher than any of them" is a coin toss dressed as
 *  a finding. Three is the fewest that can describe a spread at all. It gates
 *  the RANGE only — the month-on-month reading needs one prior month and
 *  nothing else, so a store hears from us in its second month. */
export const MOVEMENT_MIN_MONTHS = 3;

export interface RatioMovement {
  /**
   * This month against the one immediately before it. Speaks every month.
   *
   * `unknown` when the preceding calendar month is not in the history — a
   * store with a gap must not have a figure from the spring described as last
   * month's. `level` is a real answer and is not rounded into a direction.
   */
  versusLastMonth: "above" | "below" | "level" | "unknown";
  /** Last month's rate, so a screen can name it. Null when there is none. */
  lastMonthBps: number | null;
  /** Set only when the month beats or undercuts EVERY month in the window. */
  extreme: "above" | "below" | null;
  /** The lowest and highest of the compared months, or null when unknown. */
  lowBps: number | null;
  highBps: number | null;
  /** How many of the store's own months the range read. Shown, so the claim
   *  carries its own scope rather than asserting "recent" and leaving it. */
  months: number;
}

/** "2026-01" → "2025-12". Done as arithmetic on the parts: a Date built from a
 *  bare month string lands on UTC midnight and shifts a month backwards west
 *  of Greenwich, which would make this wrong for half the world. */
function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export function ratioMovement(
  history: HistoryPoint[],
  currentMonth: string,
  pointBps: number,
  window = MOVEMENT_WINDOW,
): RatioMovement {
  // Months STRICTLY BEFORE the one on the gauge, then the last `window` of
  // them. Two separate mistakes are guarded here.
  //
  // Dropping only the gauge's own month left later ones in: a history running
  // to August compared a July gauge against a window containing August and
  // excluding January, so "your last 6 months" described a set with a future
  // month in it — and because a later month can sit at the low end, it could
  // suppress a genuine "below" reading. Month strings are "YYYY-MM", so a
  // lexicographic compare is a chronological one.
  //
  // And the filter runs BEFORE the slice, so a store whose history already
  // carries the gauge's month is compared against six others rather than five
  // and itself. A figure compared with itself sits inside its own range for
  // ever.
  const before = history.filter((p) => p.month < currentMonth);
  const recent = before.slice(-window);

  const last = before.find((p) => p.month === previousMonth(currentMonth));
  const lastMonthBps = last?.pointBps ?? null;
  const versusLastMonth =
    lastMonthBps === null
      ? "unknown"
      : pointBps > lastMonthBps
        ? "above"
        : pointBps < lastMonthBps
          ? "below"
          : "level";

  if (recent.length < MOVEMENT_MIN_MONTHS) {
    return {
      versusLastMonth,
      lastMonthBps,
      extreme: null,
      lowBps: null,
      highBps: null,
      months: recent.length,
    };
  }

  const values = recent.map((p) => p.pointBps);
  const lowBps = Math.min(...values);
  const highBps = Math.max(...values);
  return {
    versusLastMonth,
    lastMonthBps,
    extreme: pointBps > highBps ? "above" : pointBps < lowBps ? "below" : null,
    lowBps,
    highBps,
    months: recent.length,
  };
}
