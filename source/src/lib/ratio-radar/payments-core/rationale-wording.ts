import type { DisputePrescription } from "./types";

/*
 * How a stored or new rationale names its win percentage. Kept out of
 * prescribe.ts because Decide's client code (fight-worth.ts) needs it, and the
 * WooCommerce plugin must not ship the engine (scripts/woo/build-plugin.ts).
 */

/**
 * The opening sentence of every rationale that states a win percentage. One
 * wording, so Decide, the Overview and the cached rows never disagree on what
 * the figure is.
 */
export function estimateSentence(pct: string, source: DisputePrescription["winProbSource"]): string {
  return source === "evidence_adjusted"
    ? `Our estimate for this one is ${pct}, with your evidence on this order counted.`
    : `Our estimate for this one is ${pct}.`;
}

/**
 * A stored rationale in the current wording. rr_prescriptions keeps the text
 * it was written with until the next sync rewrites the row, so the cached
 * Decide and the Stripe panel would otherwise show the retired openings
 * ("You win 23% of these", "At a 12% win probability") under the estimate
 * wording everywhere else (PR #1103 round 5). Text in no retired form is
 * returned unchanged.
 */
export function currentRationale(p: Pick<DisputePrescription, "rationale" | "winProbSource">): string {
  const est = (pct: string) => estimateSentence(`${pct}%`, p.winProbSource);
  // "Negative expected value" is jargon (Stripe check 2, 2026-11-16): a row
  // stored with it reads in the engine's current plain words.
  const r = p.rationale.replace(
    /fighting has a negative expected value \(-(\$[\d,.]+)\)/,
    "fighting is likely to lose you more than it wins back, about $1 on average",
  );
  const opening = r.match(/^(?:You win (\d+(?:\.\d+)?)% of these|This one has a (\d+(?:\.\d+)?)% chance of winning|Disputes like this are won (\d+(?:\.\d+)?)% of the time)[^.]*\.\s*/);
  if (opening) return `${est(opening[1] ?? opening[2] ?? opening[3])} ${r.slice(opening[0].length)}`.trimEnd();
  // Any basis clause, up to the first comma: it has carried ", judged on …",
  // " for this reason code" and " on this reason code and your evidence on
  // this order" (git history of this file).
  const accept = r.match(/^At a (\d+(?:\.\d+)?)% win probability(?:, judged on [^,]*|[^,]*)?, /);
  if (accept) return `${est(accept[1])} At that, ${r.slice(accept[0].length)}`;
  const inquiry = r.match(/^This inquiry is winnable \((\d+(?:\.\d+)?)%\)(,| and) /);
  if (inquiry) return `${est(inquiry[1])} That makes this inquiry winnable${inquiry[2] === "," ? "," : ", and"} ${r.slice(inquiry[0].length)}`;
  return r;
}

