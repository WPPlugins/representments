import type { FightChannelName } from "./fight-api-types";

/**
 * What the Fight screen says about one dispute's response: the ink tile's
 * status word and lit steps (Drafted, Placed, Sent), the headline over the
 * detail, and the audit trail.
 *
 * Gate 3a honest wording (g3a-plan.md, 2026-11-08): nothing is sent
 * automatically yet. "Goes to the bank by" is said only where it is already
 * true: a response placed on a Shopify dispute, which Shopify sends on the
 * due date (the shipped `placed` copy). Stripe and WooCommerce never claim a
 * send the app does not make. A held WooCommerce or Stripe response (refused
 * by the demand check, `rejected` there) waits on the merchant.
 */
export interface FightCase {
  channel: FightChannelName;
  /** The platform's evidence due date, as stored (a date or an instant). */
  dueBy: string | null;
  openedAt: string | null;
  /** The platform reports the response as submitted. */
  submitted: boolean;
  /** The latest response: none built, being prepared, ready, or refused/held. */
  letter: "none" | "pending" | "approved" | "held";
  /** Our file for the current response is on the dispute (Shopify ledger). */
  placed: boolean;
}

export type FightStep = 0 | 1 | 2 | 3;

/** The platform's due date as its UTC calendar date: Shopify stores the day's
 *  last second in UTC, which a local zone would push to the next day. */
function utcDate(value: string | null): Date | null {
  if (!value) return null;
  const ms = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  return Number.isNaN(ms) ? null : new Date(ms);
}

const monthDay = (d: Date) => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" }).format(d);
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** The due date's UTC calendar day is before `now`'s: the window has shut and
 *  nothing was sent (Decide's "past due", deadline.ts). On the due day itself
 *  the response is still due. */
export function isPastDue(dueBy: string | null, now: Date): boolean {
  const due = utcDate(dueBy);
  return !!due && iso(due) < iso(now);
}

/** A Fight list row's date: "Past due", or "By July 6". Empty with no date. */
export function rowDue(dueBy: string | null, now: Date): string {
  const due = utcDate(dueBy);
  if (!due) return "";
  return isPastDue(dueBy, now) ? "Past due" : `By ${monthDay(due)}`;
}

/** Placed counts only on Shopify, the one channel the app places on today. */
const isPlaced = (c: FightCase) => c.channel === "shopify" && c.placed && c.letter === "approved";

export function fightTile(c: FightCase, now: Date = new Date()): { word: string; step: FightStep; headline: string } {
  const due = utcDate(c.dueBy);
  const late = isPastDue(c.dueBy, now);
  const dueBy = !due
    ? "This chargeback has no due date yet."
    : late
      ? `Your response is past due. It was due by ${monthDay(due)}.`
      : `Your response is due by ${monthDay(due)}.`;
  if (c.submitted) return { word: "Sent", step: 3, headline: "Your response has been sent." };
  if (isPlaced(c)) {
    if (late) return { word: "Placed", step: 2, headline: dueBy };
    return {
      word: "Placed",
      step: 2,
      headline: due ? `Your response goes to the bank by ${monthDay(due)}.` : "Your response is on the chargeback in Shopify.",
    };
  }
  switch (c.letter) {
    case "approved":
      return { word: "Drafted", step: 1, headline: dueBy };
    case "held":
      // Woo and Stripe run the reason-code demand check (D1, 2026-11-11 for Stripe).
      return c.channel === "woo" || c.channel === "stripe"
        ? { word: "Waiting on you", step: 1, headline: due && !late ? `Your response needs more from you by ${monthDay(due)}.` : dueBy }
        : { word: "Build it again", step: 0, headline: dueBy };
    case "pending":
      return { word: "Being drafted", step: 0, headline: dueBy };
    default:
      return { word: "Not drafted", step: 0, headline: dueBy };
  }
}

export function fightAudit(c: FightCase, now: Date = new Date()): Array<[string, string]> {
  const opened = utcDate(c.openedAt);
  // A passed due date schedules nothing.
  const due = isPastDue(c.dueBy, now) ? null : utcDate(c.dueBy);
  const placed = isPlaced(c);
  return [
    ["Received", opened ? iso(opened) : "Not known"],
    ["Placed", c.submitted || placed ? "On the chargeback" : "Not yet"],
    // Shopify sends a placed response on the due date; nothing else is scheduled.
    ["Sent", c.submitted ? "Sent" : placed && due ? `By ${iso(due)}` : "Not yet"],
    ["Outcome", "Pending"],
  ];
}
