import type { EvidenceReadiness } from "./evidence-readiness";
import type { DisputePrescription } from "./types";

export interface HighConfidenceWin {
  prescription: DisputePrescription;
  readiness: EvidenceReadiness;
}

/**
 * The high-confidence-win surface (N2): fight-recommended disputes that
 * qualify for a Visa compelling-evidence remedy AND whose prior-order row we
 * can actually see ticked. Both halves are load bearing — the panel is headed
 * "Backed by order history" and tags each row "Repeat customer", so the
 * selection has to be able to back that sentence, not just the remedy.
 *
 * Ordered by win probability, highest first, with expected value breaking the
 * tie. It used to come back in the playbook's expected-value order, which put
 * the biggest cheque at the top of a panel whose whole subject is how likely
 * the case is to be won: the demo store led with a 47% case above a 75% one.
 * Selecting on evidence and ordering on money is a defensible pair of choices
 * separately; together they made the panel contradict its own heading.
 *
 * An absent `winProb` is what a cached render produces, where the sync could not
 * read the case. Absent is not zero, but it cannot be ranked either, so those
 * sort last rather than dropping out of a set they qualify for on evidence.
 */
export function selectHighConfidenceWins(
  fight: DisputePrescription[],
  evidence: Record<string, EvidenceReadiness> | null | undefined,
): HighConfidenceWin[] {
  if (!evidence) return [];
  return fight
    .filter((p) => {
      const r = evidence[p.disputeId];
      if (!r?.ce3Eligible) return false;
      // The panel this feeds is headed "Backed by order history" and tags every
      // row "Repeat customer". Eligibility alone stopped being enough to say
      // that: before the processor's verdict was read, `ce3Eligible` REQUIRED
      // two prior undisputed orders, so the heading was true by construction.
      // It no longer is — Stripe's verdict sets it with no order count read at
      // all, and `requires_action` is legitimately returned WITH
      // `missing_prior_undisputed_transactions`, meaning no qualifying priors
      // were provided. Those cases were being filed under a heading asserting
      // the customer had bought before.
      //
      // So the panel selects on the order history it names, not on the remedy.
      // A qualifying dispute with no history we can see keeps its badge and its
      // place in the fight queue; it just does not appear under a claim about
      // the customer's past orders.
      return r.elements.some((e) => e.id === "prior" && e.present === true);
    })
    .map((p) => ({ prescription: p, readiness: evidence[p.disputeId] }))
    .sort((a, b) => {
      const pa = a.prescription.winProb ?? -1;
      const pb = b.prescription.winProb ?? -1;
      return pb - pa || b.prescription.evAdvantageCents - a.prescription.evAdvantageCents;
    });
}
