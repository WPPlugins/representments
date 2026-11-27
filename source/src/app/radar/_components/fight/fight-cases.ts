import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import type { EvidenceElement } from "@/lib/ratio-radar/payments-core/evidence-readiness";
import type { ClientQuestion } from "@/app/radar/api/fight/_lib/session";
import { caseRef } from "@/lib/ratio-radar/case-ref";
import { reasonLabel } from "@/lib/ratio-radar/reason-labels";
import { buildModel, reasonGroup, shortDate, type ReasonGroup } from "../stage-a-model";
import { daysLeft } from "../stage-a";
import { normalizeTimeZone } from "@/lib/ratio-radar/store-zone";
import type { Verdict } from "../stage-a";
import type { FightChannelName } from "./fight-api-types";
import type { FightListItem } from "./FightList";

/** One chargeback as the guided Fight shows it. */
export interface FightCaseView {
  id: string;
  /** The id the store's figures and snapshot hold it under, where it differs
   *  from `id` (a Shopify gid; `id` is then the Fight id inside it). The
   *  evidence read looks the snapshot up by this. */
  storedId?: string;
  ref: string;
  amountCents: number;
  reason: ReasonGroup;
  network: string | null;
  dueBy: string | null;
  dueDate: string | null;
  days: number | null;
  daysLabel: string | null;
  urgent: boolean;
  openedAt: string | null;
  /** The average for this chargeback type, 0..1, or null when not known. */
  chance: number | null;
  verdict: Verdict | null;
  evidence: EvidenceElement[];
  deliveredAt: string | null;
  /** Why no response can be sent (the send check every screen shares), or null/absent. */
  blocked?: string | null;
  /** False for a test chargeback, true for a live one; absent when not known. */
  livemode?: boolean;
  /** The merchant marked it "don't file" (item 8); absent when not known. */
  hold?: boolean;
  /** The store's zone its dates are printed in (WooCommerce); absent = UTC. */
  timeZone?: string;
  /** Built from the store's figures (fightCases), not from the Fight list alone:
   *  Marlo's cards explain only these (hold H21). */
  fromFigures?: true;
}

/** Every open chargeback (inquiries too) the Stage A model holds, deadline first. */
export function fightCases(bundle: ComputedBundle, channel: FightChannelName): FightCaseView[] {
  const m = buildModel(bundle, channel);
  const all = bundle.disputes ?? bundle.openDisputes ?? [];
  return m.open.map((r) => ({
    id: r.id, ref: r.ref, amountCents: r.amountCents, reason: r.reason, network: r.network ?? null,
    dueBy: r.dueBy, dueDate: r.dueDate, days: r.days, daysLabel: r.daysLabel, urgent: r.urgent, openedAt: r.openedAt,
    chance: r.chance, verdict: r.verdict, blocked: r.blocked, timeZone: m.timeZone, fromFigures: true,
    evidence: bundle.evidence?.[r.id]?.elements ?? [],
    deliveredAt: all.find((d) => d.id === r.id)?.deliveredAt ?? null,
  }));
}

/** A live Fight list row, where no bundle is to hand: no chance, no evidence. */
export function caseFromListItem(d: FightListItem, now: Date, timeZone?: string): FightCaseView {
  const tz = normalizeTimeZone(timeZone);
  const dl = daysLeft(d.dueBy, now, tz);
  return {
    id: d.id, ref: caseRef("CB", d.id), amountCents: d.amountMinor,
    reason: reasonGroup({ status: "open", category: /fraud|not authori|unrecogni/i.test(reasonLabel(d.reasonCode)) ? "fraud" : "non_fraud", reasonCode: d.reasonCode }),
    network: null, dueBy: d.dueBy, dueDate: shortDate(d.dueBy, tz), days: dl?.days ?? null, daysLabel: dl?.label ?? null,
    urgent: dl?.urgent ?? false, openedAt: d.openedAt, chance: null, verdict: null, evidence: [], deliveredAt: null,
    ...(d.livemode === undefined ? {} : { livemode: d.livemode }),
    ...(d.hold === undefined ? {} : { hold: d.hold }),
    ...(tz ? { timeZone: tz } : {}),
  };
}

/** A question that, answered yes, supplies one evidence row (`covers`, the row's id). Fixture mode only. */
export type FightQuestion = ClientQuestion & { covers?: string };

const yn = (id: string, text: string, covers?: string): FightQuestion => ({
  id, text, shape: "choice", choices: [{ id: "yes", label: "Yes" }, { id: "no", label: "No" }], answered: false, ...(covers ? { covers } : {}),
});

/** The row each reason's first demo question fills (v16: "Earlier purchases by this customer · From your answer"). */
const COVERED: Record<string, { id: string; label: string }> = {
  Fraud: { id: "earlier", label: "Earlier purchases by this customer" },
  "Not received": { id: "signature", label: "Signature on delivery" },
  "Not as described": { id: "listing", label: "Item matched your description" },
  other: { id: "receipt", label: "Receipt sent to the customer" },
};
const covered = (reason: ReasonGroup) => COVERED[reason] ?? COVERED.other;

/**
 * Fixture mode's evidence for a chargeback the demo data holds none for (v16):
 * what was found in the store, plus the row an answer fills.
 */
export function demoEvidence(reason: ReasonGroup): EvidenceElement[] {
  const found: EvidenceElement[] = [
    ...(reason === "Fraud" ? [{ id: "avs", label: "Billing address matches the card", importance: "critical" as const, present: true }] : []),
    { id: "tracking", label: "Tracking number on file", importance: "helpful", present: true },
  ];
  const c = covered(reason);
  return [...found, { id: c.id, label: c.label, importance: "helpful", present: false }];
}

/**
 * Fixture mode's questions (v16's), so a reviewer and the screenshots can walk
 * the steps with no network. Live questions come from the dispute read.
 */
export function demoQuestions(reason: ReasonGroup, channel: FightChannelName): FightQuestion[] {
  const c = covered(reason).id;
  switch (reason) {
    case "Fraud":
      return [
        yn("prior", channel === "shopify" ? "Has this customer bought from you before, under any email?" : "Has this customer bought from you before?", c),
        yn("contact", "Did the customer contact you after buying?"),
        yn("address", "Was it delivered to the billing address?"),
      ];
    case "Not received":
      return [yn("signature", "Was a signature taken on delivery?", c), yn("contact", "Did the customer contact you about the delivery?"), yn("address", "Was it shipped to the address the customer gave?")];
    case "Not as described":
      return [yn("match", "Did the item match the description on your site?", c), yn("return", "Did the customer ask for a return?"), yn("policy", "Is your return policy shown at checkout?")];
    default:
      return [yn("receipt", "Did you send the customer a receipt?", c), yn("contact", "Did the customer contact you before the chargeback?")];
  }
}
