/**
 * The one way every screen puts a chargeback's verdict into words
 * (Stripe check 3, 2026-11-16).
 *
 * The verdict itself was already shared: Decide and Fight rebuild the
 * playbook from the same stored prescriptions the Stripe panel reads
 * (read-bundle.ts reconstructPlaybook, db/ratios.ts readPrescriptionForOrder).
 * The words were not. Each screen kept its own, so one chargeback the engine
 * said to accept read "Accept this chargeback" in the panel, "Accept" on
 * Decide and "Refunding … costs less than fighting it" on Fight. The panel
 * also printed the engine's figure moved by the order's evidence ("Our
 * estimate for this one is 11%") where Decide prints the average for the
 * chargeback type, plus a money line that rounded to "$0". Evidence read "On
 * file" in the panel and "Found" on Decide and Fight. Every screen now asks
 * here, the same pattern as answered.ts.
 *
 * Pure and free of the engine, so client screens and the WooCommerce plugin
 * can import it (rationale-wording.ts gives the reason).
 */
import type { DisputePrescription } from "./types";

export type VerdictKey = "Fight" | "Refund" | "Accept" | "Covered";

/** The playbook's action as the verdict every screen names; null if unknown. */
export function verdictOfAction(action: string | null | undefined): VerdictKey | null {
  switch (action) {
    case "fight":
      return "Fight";
    case "accept":
      return "Accept";
    case "refund_deflect":
      return "Refund";
    case "covered":
      return "Covered";
    default:
      return null;
  }
}

/**
 * The verdict as every screen names it. "Refund" is the engine's key for a
 * case below the line, never words the merchant reads: founder ruling
 * 2026-11-24, "i wouldn't say refund i would say low chance of winning".
 * Fighting such a case stays the merchant's choice.
 */
export const VERDICT_LABEL: Record<VerdictKey, string> = {
  Fight: "Fight",
  Accept: "Accept",
  Refund: "Low chance",
  Covered: "Covered",
};

/** The heading over a verdict (the Stripe panel). */
export const VERDICT_HEADING: Record<VerdictKey, string> = {
  Fight: "Fight this chargeback",
  Accept: "Accept this chargeback",
  Refund: "Low chance of winning",
  Covered: "Nothing to respond to",
};

/** Why, in one sentence, for the verdict alone. */
export const VERDICT_REASON: Record<VerdictKey, string> = {
  Fight: "Fighting is likely to win back more than it costs.",
  Accept: "Fighting is likely to cost more than it wins back, so accepting saves the response fee.",
  Refund: "This has a low chance of winning. Fighting it is still your choice.",
  Covered: "This chargeback is reimbursed, so there is nothing to respond to.",
};

/**
 * The engine accepts every chargeback under this amount, whatever fighting is
 * worth (prescribe.ts DEFAULT_MIN_FIGHT_CENTS; verdict-copy.test.ts pins the
 * two). Kept here, not imported, so this file stays free of the engine.
 */
export const FIGHT_FLOOR_CENTS = 2_500;

/** True when the engine's reason for Accept is the floor, not the cost. */
function underFloor(verdict: VerdictKey, amountCents: number | null | undefined): boolean {
  return (verdict === "Accept" || verdict === "Refund") && amountCents != null && amountCents < FIGHT_FLOOR_CENTS;
}

/** The Accept reason when the chargeback is under the floor. */
export const UNDER_FLOOR_REASON = "This chargeback is under $25, too small to be worth a response.";

/**
 * Founder ruling 2026-11-24 (PR 1207 review M2): under $25 reads "Too small to
 * fight", whatever the odds. "Low chance" is kept for a case below the odds
 * line, so the amount alone never makes a case read as a low chance.
 */
export const TOO_SMALL_LABEL = "Too small to fight";

/** True when the verdict comes from the $25 floor, not from the odds or the cost. */
export function isTooSmall(verdict: VerdictKey | null | undefined, amountCents: number | null | undefined): boolean {
  return verdict != null && underFloor(verdict, amountCents);
}

/** The verdict's label for one case: VERDICT_LABEL, or "Too small to fight" under the floor. */
export function verdictLabel(verdict: VerdictKey, amountCents: number | null | undefined): string {
  return underFloor(verdict, amountCents) ? TOO_SMALL_LABEL : VERDICT_LABEL[verdict];
}

/** The heading for one case: VERDICT_HEADING, or "Too small to fight" under the floor. */
export function verdictHeading(verdict: VerdictKey, amountCents: number | null | undefined): string {
  return underFloor(verdict, amountCents) ? TOO_SMALL_LABEL : VERDICT_HEADING[verdict];
}

/** Fight's brief when the verdict is not to fight, naming the chargeback. */
export function notFightingLead(verdict: Exclude<VerdictKey, "Fight">, ref: string, amountCents: number | null | undefined): string {
  if (underFloor(verdict, amountCents)) return `${ref} is under $25, too small to be worth a response.`;
  if (verdict === "Accept") return `Accepting ${ref} costs less than fighting it.`;
  if (verdict === "Refund") return `${ref} has a low chance of winning. You can still fight it.`;
  return `${ref} is reimbursed, so there is nothing to respond to.`;
}

/**
 * The chance every screen shows: the average for the chargeback type. That is
 * the prescription's figure when nothing moved it, and the figure before the
 * evidence moved it (`winProbBase`) when this order's records did. A stored
 * prescription that kept only the moved figure answers null, and the screen
 * shows no chance rather than call it an average (Stage A, 2026-11-13).
 */
export function typeChance(p: Pick<DisputePrescription, "winProb" | "winProbSource" | "winProbBase"> | undefined): number | null {
  if (!p || p.winProb == null) return null;
  if (p.winProbSource !== "evidence_adjusted") return p.winProb;
  return p.winProbBase ?? null;
}

/** What fighting is worth on average, in cents: the chance of the amount,
 *  less the fee lost when the bank says no. */
export function worthCents(chance: number, amountCents: number, feeCents: number | null): number {
  return Math.round(chance * amountCents - (1 - chance) * (feeCents ?? 0));
}

/** "The average chance of winning this type of chargeback is about 11%." */
export function chanceSentence(chance: number | null): string | null {
  if (chance == null) return null;
  return `The average chance of winning this type of chargeback is about ${Math.round(chance * 100)}%.`;
}

const USD2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * "On average, fighting is worth $12.40." Only beside a verdict to fight, and
 * only when the figure is at least a dollar: a sum that rounds to nothing
 * says nothing ("about $0", Stripe check 3), and beside "accept" it would
 * argue with the verdict.
 */
export function worthSentence(verdict: VerdictKey, cents: number | null): string | null {
  if (verdict !== "Fight" || cents == null || cents < 100) return null;
  return `On average, fighting is worth ${USD2.format(cents / 100)}.`;
}

/**
 * The panel's explanation under the heading, built from the parts above. A
 * chargeback the engine accepted for being under the floor gives that reason
 * alone: its chance and cost played no part.
 */
export function verdictExplanation(verdict: VerdictKey, chance: number | null, worth: number | null, amountCents: number | null | undefined): string {
  if (underFloor(verdict, amountCents)) return [UNDER_FLOOR_REASON, chanceSentence(chance)].filter(Boolean).join(" ");
  return [chanceSentence(chance), chance == null ? UNKNOWN_AVERAGE_REASON[verdict] ?? VERDICT_REASON[verdict] : VERDICT_REASON[verdict], worthSentence(verdict, worth)].filter(Boolean).join(" ");
}

/**
 * Fight and Accept with no average known for the type (Stripe check 5, m2).
 * The call then rests on what was found on this payment, which the screen
 * lists beside it, so the reason says so instead of leaning on a figure the
 * screen shows as "Not known".
 */
export const UNKNOWN_AVERAGE_REASON: Partial<Record<VerdictKey, string>> = {
  Fight: "With the evidence on this payment, fighting is likely to win back more than it costs.",
  Accept: "With the evidence on this payment, fighting is likely to cost more than it wins back, so accepting saves the response fee.",
};

/** The mark beside each piece of evidence, on every screen. A read that
 *  never ran has found nothing either way, so it says so. */
export const EVIDENCE_MARK = { found: "Found", missing: "Missing", unchecked: "Not checked" } as const;
export function evidenceMark(present: boolean | null): string {
  if (present == null) return EVIDENCE_MARK.unchecked;
  return present ? EVIDENCE_MARK.found : EVIDENCE_MARK.missing;
}
