import { formatMinor, formatUsd } from "@/lib/currency";
import type { DisputePrescription } from "./payments-core/types";
import { currentRationale, estimateSentence } from "./payments-core/rationale-wording";

/**
 * The sum behind "Fighting is worth $X", built from the engine's own terms.
 *
 * The engine prices a fight as p × amount − (1 − p) × fee when a win returns
 * the response fee, and p × amount − fee when it does not (prescribe.ts,
 * fightEv). The screen shows that sum so a merchant can check it, which is
 * only honest if the terms on screen reproduce the figure on screen. Two
 * things can break that, and both are guarded here rather than papered over:
 *
 * - `p` is a float the engine never rounds. Shown as a whole percentage it can
 *   miss the result by several dollars (38% × $2,936 − 62% × $15 is $1,106,
 *   not the $1,115 a p of 0.383 gives). So the percentage takes the fewest
 *   decimals that reproduce the engine's whole-dollar figure.
 * - The fee is recorded on the prescription by the engine. A cached render
 *   supplies it from the merchant's currency instead, so the sum is re-run on
 *   the exact probability and dropped if it disagrees with the figure the
 *   engine recorded.
 *
 * The sum is evaluated here as it is written on screen rather than by calling
 * the engine, because this module ships in the WooCommerce plugin, which may
 * not carry the engine (scripts/woo/build-plugin.ts). fight-worth.test.ts
 * holds the two to the same figure.
 *
 * Returns null when the equation cannot be shown truthfully; the screen then
 * shows the figure alone.
 */
export interface FightWorthEquation {
  /** The win share as displayed, e.g. "38.3%". */
  winPct: string;
  /** The same share as a number, 38.3, so a caller can re-evaluate it. */
  winPctValue: number;
  /** The fail share as displayed, e.g. "61.7%". */
  lossPct: string;
  amount: string;
  amountCents: number;
  fee: string;
  feeCents: number;
  /** True when the fee is paid only on the share that fails. */
  feeOnLossOnly: boolean;
  /** The engine's figure, whole dollars, e.g. "$1,115". */
  result: string;
  /** True when the displayed percentage is a rounding of the engine's. */
  rounded: boolean;
}

const MAX_DECIMALS = 4;

/** The sum as the screen writes it: p × amount − (1 − p) × fee, or − fee. */
function shownSum(amountCents: number, p: number, feeCents: number, feeOnLossOnly: boolean): number {
  return p * amountCents - (feeOnLossOnly ? (1 - p) * feeCents : feeCents);
}

export function fightWorthEquation(p: DisputePrescription): FightWorthEquation | null {
  if (p.action !== "fight") return null;
  if (p.winProb == null || p.responseFeeCents == null) return null;
  const refunded = p.responseFeeRefundedOnWin ?? true;
  const fee = p.responseFeeCents;
  const target = Math.round(p.evAdvantageCents / 100);
  // The recorded figure has to be the one these terms give at the exact
  // probability; otherwise the terms are not the ones it was priced with.
  if (Math.round(shownSum(p.amountCents, p.winProb, fee, refunded) / 100) !== target) return null;

  for (let d = 0; d <= MAX_DECIMALS; d++) {
    const winPctValue = Number((p.winProb * 100).toFixed(d));
    const shown = winPctValue / 100;
    if (Math.round(shownSum(p.amountCents, shown, fee, refunded) / 100) !== target) continue;
    return {
      winPct: `${winPctValue.toFixed(d)}%`,
      winPctValue,
      lossPct: `${(100 - winPctValue).toFixed(d)}%`,
      amount: formatMinor(p.amountCents, "USD"),
      amountCents: p.amountCents,
      fee: formatMinor(fee, "USD"),
      feeCents: fee,
      feeOnLossOnly: refunded,
      result: formatUsd(target),
      rounded: shown !== p.winProb,
    };
  }
  return null;
}

/**
 * The reasoning Decide prints under the equation.
 *
 * The engine writes its fight rationale with whole percentages
 * (prescribe.ts), so "38% of $2,936, less the $15 response fee on the 62%
 * that fail" sits beside an equation that says $1,115 and itself adds up to
 * $1,106. Every sum on the screen has to reproduce its result, so where the
 * rationale carries the sum it is rewritten from the equation's own terms;
 * where the equation cannot be shown, the sum is left out and the first
 * sentence stays. A rationale with no sum in it is the engine's, unchanged.
 */
export function decideRationale(p: DisputePrescription): string {
  const text = currentRationale(p);
  // A fight whose words carry no sum (a winnable inquiry) keeps them.
  const at = text.search(/[ ,] ?[Ff]ighting is worth/);
  if (p.action !== "fight" || at < 0) return text;
  const eq = fightWorthEquation(p);
  // No equation to show: the opening sentence alone, never a sum that may not
  // reproduce. A fight with an equation is rebuilt from it whole, so a row
  // stored with an older sum ("in expectation … less the expected response
  // fee") cannot reach the screen.
  if (!eq) return text.slice(0, at).replace(/ At that,?$/, "");
  // Same opening as the engine's, so the figure is named one way everywhere
  // (FiguresAgree.test.tsx).
  const odds = estimateSentence(eq.winPct, p.winProbSource);
  return (
    `${odds} Fighting is worth ${eq.result}: ` +
    `${eq.winPct} of ${eq.amount}, less the ${eq.fee} response fee` +
    `${eq.feeOnLossOnly ? ` on the ${eq.lossPct} that fail` : ""}.`
  );
}
