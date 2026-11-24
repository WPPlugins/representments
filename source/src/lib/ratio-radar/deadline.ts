import { localDay, normalizeTimeZone } from "./store-zone";
/**
 * The response-window countdown shown on the dispute queue.
 *
 * The deadline is the platform's own (`rr_dispute_snapshots.evidence_due_by`,
 * from Shopify `evidenceDueBy` / Stripe `evidence_details.due_by`), so this
 * module only formats it. Two rules it must never break:
 *
 *   1. No deadline in, no deadline out. An absent field returns null and the
 *      queue shows nothing. It must never degrade to "due today" or to a
 *      window measured from the dispute's open date, which would be a
 *      manufactured urgency the merchant could act on and be wrong.
 *   2. A passed deadline says so. Neither network reports an "expired" status
 *      — a missed window resolves as lost, days later — so between the two
 *      the merchant is the only one who can still act, and the row has to say
 *      it is already past due rather than rounding to "0 days left".
 */

export type DeadlineUrgency = "overdue" | "urgent" | "soon" | "normal";

export interface DeadlineView {
  /** Short form for the queue row: "past due", "due today", "3 days left". */
  label: string;
  /** Compact form for a tight row: "past due", "today", "3d". */
  short: string;
  urgency: DeadlineUrgency;
  /** Whole days remaining; negative once the deadline has passed. */
  daysLeft: number;
}

const DAY_MS = 86_400_000;

/** Whole calendar days from `from`'s date to `to`'s date, both in `zone`
 *  (UTC when absent). */
function daysBetween(from: number, to: number, zone?: string): number {
  const day = (t: number) => Date.parse(`${localDay(t, zone)}T00:00:00Z`) / DAY_MS;
  return Math.round(day(to) - day(from));
}

/**
 * Days left are the calendar days between today and the due date, both in
 * the store's zone (UTC when none), which is how Stripe counts them and how every screen prints the date
 * beside the count (formatDeadlineDate). At 18:54 on Nov 16 a deadline of
 * Nov 23 23:59:59 has 7 days left, as Stripe's "7 days to respond" says; the
 * old count rounded the 7.2 days up to 8 (Stripe check 3, 2026-11-16). A
 * deadline later today is "due today", never "0 days left", and the count
 * never disagrees with the date printed beside it.
 */
export function describeDeadline(
  dueBy: string | null | undefined,
  now: Date = new Date(),
  /** The store's zone for the calendar days; UTC when absent (Marlo Stage 0). */
  timeZone?: string,
): DeadlineView | null {
  if (!dueBy) return null;
  const zone = normalizeTimeZone(timeZone);
  const due = Date.parse(dueBy);
  // An unparseable value is data we do not understand, and a countdown is not
  // the place to guess. Same treatment as absent.
  if (Number.isNaN(due)) return null;

  const diff = due - now.getTime();
  if (diff <= 0) {
    // A deadline that has passed but falls on TODAY'S date is reported as
    // closed today, not as past due.
    //
    // The queue prints the date and the label side by side, so a platform
    // whose cutoff is mid-day produced "Evidence due Aug 28 · past due" ON
    // Aug 28 — the two halves of one sentence contradicting each other, on the
    // screen whose whole argument is that it tracks deadlines properly. The
    // window really has shut, so the urgency stays overdue and the styling
    // with it; only the wording stops disagreeing with the date beside it.
    const sameDay = localDay(due, zone) === localDay(now.getTime(), zone);
    return {
      label: sameDay ? "closed today" : "past due",
      short: sameDay ? "closed" : "past due",
      urgency: "overdue",
      daysLeft: -Math.max(1, Math.ceil(-diff / DAY_MS)),
    };
  }

  const daysLeft = daysBetween(now.getTime(), due, zone);
  if (daysLeft === 0) {
    return { label: "due today", short: "today", urgency: "urgent", daysLeft };
  }
  return {
    label: daysLeft === 1 ? "1 day left" : `${daysLeft} days left`,
    short: `${daysLeft}d`,
    urgency: daysLeft <= 3 ? "urgent" : daysLeft <= 7 ? "soon" : "normal",
    daysLeft,
  };
}

/** The full deadline for the case detail, e.g. "Evidence due 14 Sep". */
export function formatDeadlineDate(
  dueBy: string | null | undefined,
  locale = "en-US",
): string | null {
  if (!dueBy) return null;
  const due = new Date(dueBy);
  if (Number.isNaN(due.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(due);
}
