import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import type { RrDispute } from "@/lib/ratio-radar/payments-core";

export type OpenRow = {
  id: string;
  network: RrDispute["network"] | null;
  reasonCode: string | null;
  amountCents: number;
  stage: "open" | "inquiry";
  dueBy: string | null;
  openedAt: string | null;
};

/** Every open dispute and inquiry still waiting on the merchant (no evidence
 *  sent; see open-disputes.ts): as read where the bundle carries them (every
 *  live sync, any plan), else the paid plans' playbook, which holds the same set.
 *  Measure counts these; Fight lists the chargebacks among them. One function
 *  for both, so the two screens cannot disagree. */
export function openRows(bundle: ComputedBundle): OpenRow[] {
  if (bundle.openDisputes) {
    return bundle.openDisputes.map((d) => ({
      id: d.id, network: d.network, reasonCode: d.reasonCode, amountCents: d.amountCents,
      stage: d.status === "inquiry" ? "inquiry" : "open", dueBy: d.evidenceDueBy ?? null, openedAt: d.openedAt ?? null,
    }));
  }
  const p = bundle.playbook;
  if (!p) return [];
  return [...p.fight, ...p.refundDeflect, ...p.accept, ...p.covered].map((x) => ({
    id: x.disputeId, network: x.network ?? null, reasonCode: x.reasonCode ?? null, amountCents: x.amountCents,
    stage: x.stage === "inquiry" ? "inquiry" : "open", dueBy: x.evidenceDueBy ?? null, openedAt: x.openedAt ?? null,
  }));
}
