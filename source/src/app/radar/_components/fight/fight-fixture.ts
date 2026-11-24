import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import { formatUsd } from "@/lib/currency";
import { networkReason } from "../dispute-facts";
import { WOO_DISPUTES_PATH, type FightChannelName } from "./fight-api-types";
import type { FightListItem } from "./FightList";
import type { ResultState } from "./ResultPanel";
import { openRows } from "../open-rows";
import { formatMonthScope } from "@/lib/ratio-radar/dashboard-labels";
import { demoEvidence, demoQuestions, fightCases, type FightCaseView, type FightQuestion } from "./fight-cases";

/** One dispute as the Fight dispute read returns it, for fixture mode. */
export interface FightDetailFixture {
  header: { orderName?: string; amount?: string; condition?: string };
  dueBy: string | null;
  openedAt: string | null;
  orderAdminPath: string | null;
  placed: boolean;
  letter: ResultState | null;
}

export interface FightFixture {
  /** The guided Fight's chargebacks (v16), deadline first. */
  cases: FightCaseView[];
  /** Fixture questions per chargeback (v16's); live ones come from the dispute read. */
  questions: Record<string, FightQuestion[]>;
  items: FightListItem[];
  details: Record<string, FightDetailFixture>;
  /** Disputes Measure counts that this list leaves out: the inquiries, which
   *  are not chargebacks yet (the live list reads open chargebacks only). */
  leftOut: number;
  /** The eyebrow's scope: the demo month, said as demo data. */
  scope: string;
  /** The instant "past due" is measured from: the demo's frozen clock when it
   *  has one, else now. */
  asOf?: string;
}


/** Where "Open in <platform>" goes per channel (fight _lib channels): a
 *  Shopify order in the admin, Stripe's Disputes tab, WooPayments' disputes. */
function platformLink(channel: FightChannelName, n: number): string {
  if (channel === "shopify") return `shopify:admin/orders/${5500 + n}`;
  if (channel === "stripe") return "https://dashboard.stripe.com/disputes";
  return WOO_DISPUTES_PATH;
}

/** The state the biggest dispute's response is shown in. `drafted` (the
 *  default, and the parity shots) every channel can reach; `placed` is
 *  Shopify's, `held` WooCommerce's demand check. */
export type FixtureTop = "drafted" | "placed" | "held";

/**
 * The Fight screen's data in fixture mode (RADAR_FIXTURE_MODE, the path a
 * reviewer and the screenshots open), from the same rows Measure counts
 * (open-rows.ts): every open chargeback, biggest first, as the live list
 * reads them; the inquiries are counted in `leftOut`. The same disputes on
 * every channel, so the three apps agree. The biggest carries a response in
 * `top`'s state; the rest have none built. No letter text is shown.
 */
export function fightFixture(bundle: ComputedBundle, channel: FightChannelName, opts: { top?: FixtureTop } = {}): FightFixture {
  const top = opts.top ?? "drafted";
  const open = openRows(bundle);
  const chargebacks = open.filter((r) => r.stage === "open").sort((a, b) => b.amountCents - a.amountCents);
  const items: FightListItem[] = chargebacks.map((p, i) => ({
    id: p.id,
    amountMinor: p.amountCents,
    currency: "USD",
    reasonCode: p.reasonCode ?? "",
    openedAt: p.openedAt,
    dueBy: p.dueBy,
    submitted: false,
    response: i === 0 ? (top === "held" ? "held" : "approved") : "none",
    placed: i === 0 && top === "placed" && channel === "shopify",
  }));
  const details: Record<string, FightDetailFixture> = {};
  chargebacks.forEach((p, i) => {
    const letter: ResultState | null =
      i !== 0
        ? null
        : top === "held"
          ? { state: "rejected" }
          : {
              state: "letter",
              letterId: `demo-letter-${p.id}`,
              letterText: "",
              checklist: { channel: channel === "stripe" ? "stripe" : "shopify", intro: "", steps: [], limits: [], uploadCount: 0, uploadHeading: "" } as never,
              updatePending: false,
              answersChanged: false,
              canRebuild: false,
            };
    details[p.id] = {
      header: {
        amount: formatUsd(Math.round(p.amountCents / 100)),
        condition: networkReason({ network: p.network ?? undefined, reasonCode: p.reasonCode ?? undefined }) ?? undefined,
      },
      dueBy: p.dueBy,
      openedAt: p.openedAt,
      orderAdminPath: platformLink(channel, i),
      placed: items[i].placed === true,
      letter,
    };
  });
  // The demo holds no evidence reads: each chargeback gets v16's rows (review fix 2026-11-14).
  const cases = fightCases(bundle, channel).map((c) => (c.evidence.length > 0 ? c : { ...c, evidence: demoEvidence(c.reason) }));
  return {
    cases,
    questions: Object.fromEntries(cases.map((c) => [c.id, demoQuestions(c.reason, channel)])),
    items,
    details,
    leftOut: open.length - chargebacks.length,
    scope: `${formatMonthScope(bundle.month, bundle.partialMonth)} · Demo data`,
    ...(bundle.asOf ? { asOf: bundle.asOf } : {}),
  };
}
