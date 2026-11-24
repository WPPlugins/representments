import { ratioMovement } from "@/lib/ratio-radar/payments-core/ratio-movement";
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import { cap, HUE } from "./kit";

/**
 * The rate's colour and the sentence that explains it.
 *
 * The hue used to say which published band the store had crossed, which is a
 * threshold rendered as colour and went out with the words on 2026-09-06. The
 * operator asked for the glanceable signal back, read against the merchant's
 * own months instead.
 *
 * BOTH, LAYERED. The month-on-month comparison leads and fires every month —
 * read only against the range, this spoke once in four and the operator's call
 * is that speaking more often builds the habit. The range adds a second clause
 * when the month is genuinely a record. The colour follows the month-on-month
 * reading, so it changes most months, which is the point.
 *
 * THE DOT NEVER TRAVELS ALONE. A bare coloured disc with no legend was the
 * objection to the old one — it made a claim the screen would not put in
 * words. So this returns the hue and the sentence together, or nothing at all,
 * and a caller cannot take one without the other.
 *
 * Returns null only when there is nothing to say at all — no preceding month
 * and no range. That is not the same as "ordinary": a store in its first month
 * has told us nothing, and a neutral dot would say it had.
 */
export function rateMovement(bundle: ComputedBundle): { hue: string; words: string } | null {
  const rate = bundle.brands.blended;
  if (!rate || rate.thin) return null;
  const m = ratioMovement(bundle.rateHistory, bundle.month, rate.pointBps);

  // The record clause, when the month is one. Named as "in N months" rather
  // than by naming a month: "higher than any month since January" reads as if
  // January were the high one, which is the opposite of what it means.
  const record =
    m.extreme === "above"
      ? `the highest in ${m.months} months`
      : m.extreme === "below"
        ? `the lowest in ${m.months} months`
        : null;

  if (m.versusLastMonth === "unknown") {
    // No preceding month, so nothing to lead with. A record clause can still
    // stand alone on a store whose history has a gap.
    return record ? { hue: m.extreme === "above" ? HUE.amber : HUE.outcome, words: `${cap(record)}.` } : null;
  }

  const lead =
    m.versusLastMonth === "above"
      ? "Higher than last month"
      : m.versusLastMonth === "below"
        ? "Lower than last month"
        // "Level with last month" was the first wording and the threshold
        // guard caught it: "level" is a banned word on these screens because
        // it is how a published band gets named ("the levels Visa publishes",
        // "the acquirer level"). The guard was right and the copy was wrong —
        // "unchanged" says the same thing and borrows nobody's vocabulary.
        : "Unchanged from last month";
  const hue =
    m.versusLastMonth === "above"
      ? HUE.amber
      : m.versusLastMonth === "below"
        ? HUE.outcome
        : HUE.ratio;

  return { hue, words: record ? `${lead}, and ${record}.` : `${lead}.` };
}
