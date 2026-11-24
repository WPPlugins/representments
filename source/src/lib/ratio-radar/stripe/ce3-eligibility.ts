// Reading Stripe's own Visa CE 3.0 verdict off a dispute.
//
// Stripe publishes, on every dispute it holds, whether that dispute qualifies
// for Visa Compelling Evidence 3.0 and what a response still has to carry:
//
//   evidence_details.enhanced_eligibility.visa_compelling_evidence_3
//     .status           "qualified" | "requires_action" | "not_qualified"
//     .required_actions ["missing_customer_identifiers", ...]
//
// It is readable under `dispute_read`, which the Predispute Stripe app has
// held since it shipped (stripe-extension-predispute/stripe-app.json). We were
// inferring the same judgment from a prior-charge count while the real answer
// sat one field away in a response we were already parsing.
//
// Field shapes verified against docs.stripe.com/api/disputes/object.md
// (?query=evidence_details) and docs.stripe.com/disputes/api/visa-ce3 on
// 2026-09-09, not from memory.

import type { Ce3Eligibility } from "@/lib/ratio-radar/payments-core";

/** The slice of a raw Stripe dispute this module reads. Deliberately narrow:
 *  every field optional and nullable, because the parse must survive a dispute
 *  object that predates the field or omits the block. */
export type RawCe3Dispute = {
  enhanced_eligibility_types?: string[] | null;
  evidence_details?: {
    enhanced_eligibility?: {
      visa_compelling_evidence_3?: {
        status?: string | null;
        required_actions?: string[] | null;
      } | null;
    } | null;
  } | null;
} | null;

/**
 * Stripe's CE 3.0 verdict for one dispute, or null where Stripe did not give one.
 *
 * ONLY WHAT STRIPE POSITIVELY STATES counts as a verdict. Three things do:
 *
 *   - `...visa_compelling_evidence_3.status` = `qualified`, `requires_action`
 *     or `not_qualified`.
 *   - `enhanced_eligibility_types` naming `visa_compelling_evidence_3`, which
 *     the enum documents as "Dispute is eligible for Visa Compelling Evidence
 *     3.0 evidence submission". Read as eligible-but-unstaged, because Stripe
 *     only ATTEMPTS to autofill an eligible dispute and the status can still
 *     be null underneath it.
 *
 * Everything else returns null — including a dispute whose `enhanced_eligibility`
 * container is present and empty. That is a deliberate retreat from an earlier
 * version of this file, which read the empty container as Stripe having
 * evaluated the dispute and found no remedy, and rendered it to the merchant as
 * "Stripe checked this one and it does not qualify".
 *
 * Two reasons that claim could not stand. The API reference describes
 * `enhanced_eligibility_types` as "eligibility types that are INCLUDED IN
 * enhanced_evidence" while the per-enum text says "Dispute IS ELIGIBLE" — the
 * docs do not agree with themselves about whether the array tracks eligibility
 * or staged evidence. And the CE 3.0 guide requires that "Stripe must have
 * processed all past undisputed transactions" for autofill, so a genuinely
 * eligible 10.4 whose priors were taken on another processor can carry neither
 * field. Neither point is resolvable without a live account holding a CE 3.0
 * dispute, which this codebase has no credentials for.
 *
 * Under that ambiguity the two errors are not equal. Wrongly reporting a
 * verdict of "no remedy" costs a merchant the strongest argument on a fraud
 * claim, attributed to their own processor, inside a window that then closes.
 * Wrongly falling back to Predispute's own reading costs them a percentage
 * point or two and a label that says the judgment is ours. So silence is
 * silence: null, the inference runs, and the screen says who is speaking.
 */
export function readCe3Eligibility(raw: RawCe3Dispute): Ce3Eligibility | null {
  const block =
    raw?.evidence_details?.enhanced_eligibility?.visa_compelling_evidence_3 ??
    null;
  const status = (block?.status ?? "").trim().toLowerCase();

  // An explicit status is Stripe speaking, and it outranks the types array:
  // `not_qualified` in particular is a submission Stripe already rejected for
  // CE 3.0, whatever the array still lists.
  if (status === "not_qualified") {
    return { status: "not_qualified", requiredActions: [] };
  }
  if (status === "qualified") {
    return { status: "qualified", requiredActions: [] };
  }
  if (status === "requires_action") {
    const actions = Array.isArray(block?.required_actions)
      ? block.required_actions
          .map((a) => (typeof a === "string" ? a.trim() : ""))
          .filter((a) => a.length > 0)
      : [];
    return { status: "requires_action", requiredActions: actions };
  }

  // A status we do not recognise. NOT a licence to read the types array
  // instead: the guide's own sample already carries a `partner_rejected_details`
  // field the status enum does not describe, so an unknown status can be a
  // rejection state, and letting the types array override it would turn
  // Stripe's refusal into an affirmative "CE 3.0 eligible" badge plus the full
  // 0.9 uplift. Unknown is unknown, whatever else the dispute says.
  if (status.length > 0) return null;

  // No status at all. An eligible dispute with nothing staged is exactly
  // `requires_action`: the remedy is available and the response has to carry
  // the CE 3.0 evidence to claim it.
  if (stripeListsCe3(raw)) {
    return { status: "requires_action", requiredActions: [] };
  }

  // Stripe said nothing we can stand behind. Not a verdict.
  return null;
}

/**
 * Does Stripe list this dispute as CE 3.0 eligible in `enhanced_eligibility_types`?
 *
 * A second, independent statement of the same fact, kept because the two can
 * legitimately differ: the types array says the dispute is in the programme,
 * the status block says how far the response has got. Used only to decide
 * whether Stripe has said anything at all about CE 3.0 on this dispute, never
 * to override the status.
 */
export function stripeListsCe3(raw: RawCe3Dispute): boolean {
  const types = raw?.enhanced_eligibility_types;
  return Array.isArray(types) && types.includes("visa_compelling_evidence_3");
}

/** Fetch one dispute and read its CE 3.0 verdict. Used by the on-demand
 *  evidence panel, which holds the merchant's token and a dispute id but not
 *  the dispute object the sync path already has in hand.
 *
 *  Returns null on ANY read failure — a dispute we could not fetch is one we
 *  did not look at, which is not the same fact as Stripe declining to offer
 *  the remedy, and the two must not collapse. */
export async function fetchCe3Eligibility(
  accessToken: string,
  disputeId: string,
  deps: {
    fetcher?: (
      url: string,
      init: RequestInit,
    ) => Promise<{ ok: boolean; status?: number; json: () => Promise<unknown> }>;
  } = {},
): Promise<Ce3Eligibility | null> {
  const id = (disputeId ?? "").trim();
  if (!id) return null;

  const fetcher = deps.fetcher ?? (globalThis.fetch as never);
  let resp;
  try {
    resp = await fetcher(
      `https://api.stripe.com/v1/disputes/${encodeURIComponent(id)}`,
      { method: "GET", headers: { Authorization: `Bearer ${accessToken}` } },
    );
  } catch {
    return null;
  }
  if (!resp.ok) return null;

  try {
    return readCe3Eligibility((await resp.json()) as RawCe3Dispute);
  } catch {
    return null;
  }
}
