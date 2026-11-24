/**
 * The one definition of "this chargeback has been answered" (2026-11-16).
 *
 * Before this file, six places kept their own copy and the panel's verdict
 * route kept none, so one chargeback read as answered on the Overview, as
 * needing a response on Measure and Decide, and drew "Accept this chargeback"
 * in the Stripe panel after a response had gone in. Every count of chargebacks
 * needing a response, every recommendation and the panel now ask here.
 *
 * Two signals, read the same way on every platform:
 *
 * - A sent date (`evidenceSentOn`). Shopify reports it ("Returns null if
 *   evidence has not yet been sent"); our own Send writes it on Stripe and
 *   WooPayments once the platform confirms (db/snapshots.ts
 *   markSnapshotAnswered).
 * - The platform's own status, on Stripe and WooPayments only: `under_review`
 *   for a chargeback, `warning_under_review` for an inquiry
 *   (docs.stripe.com/api/disputes/object, `status`). Matched exactly.
 *   Shopify's `UNDER_REVIEW` is not read: the Admin API lists the value with no
 *   description, so its sent date is the signal there.
 *
 * A field the platform did not supply reads as NOT answered. That is the safe
 * direction: a wrong "answered" hides live work, a wrong "not answered" only
 * shows the merchant something they can see is done.
 *
 * This does not change a chargeback's `status`. An answered chargeback stays
 * `open` (or `inquiry`) and stays in the rate exactly as before: the network
 * counts it whether or not the merchant responds.
 */
import type { DisputeStatus, RrDispute } from "./types";

export const ANSWERED_PLATFORM_STATUSES: readonly string[] = ["under_review", "warning_under_review"];

const SHOPIFY = "shopify_payments";

/** True when a Stripe or WooPayments status string means the response is in. */
export function isAnsweredPlatformStatus(status: string | null | undefined): boolean {
  return status != null && ANSWERED_PLATFORM_STATUSES.includes(status);
}

export type AnsweredFacts = Pick<RrDispute, "processor"> & Partial<Pick<RrDispute, "evidenceSentOn" | "platformStatus">>;

/** True once the merchant's response is with the bank. */
export function isAnswered(d: AnsweredFacts): boolean {
  if (d.evidenceSentOn) return true;
  return d.processor !== SHOPIFY && isAnsweredPlatformStatus(d.platformStatus);
}

/** Open or an inquiry, and not answered: there is still a response to send. */
export function needsResponse(d: AnsweredFacts & { status: DisputeStatus }): boolean {
  return (d.status === "open" || d.status === "inquiry") && !isAnswered(d);
}
