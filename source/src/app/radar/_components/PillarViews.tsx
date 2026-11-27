"use client";

import { DecidePeriod, DecideStageA } from "./StageAScreens";
import type { ExplainSection } from "./explain-sections";
import Link from "next/link";
import { useState } from "react";
import { formatUsd } from "@/lib/currency";
import { hasReasonLabel, reasonLabel } from "@/lib/ratio-radar/reason-labels";
import { useChannel, type Channel } from "../_skin/CoBrand";
import { fightIdFor } from "@/lib/ratio-radar/fight-ids";
import { decideRationale, fightWorthEquation } from "@/lib/ratio-radar/fight-worth";
import { isoDate, isoTime, networkReason, stageLabel } from "./dispute-facts";
import { evidenceVerdictWord } from "./EvidenceCheck";
import { Explain } from "./Explain";
import { NoteMilestoneOnMount } from "./milestones";
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import { RELIABLE_MIN_SETTLED_TXNS } from "@/lib/ratio-radar/payments-core/brand-rates";
import type { DisputePrescription } from "@/lib/ratio-radar/payments-core";
import { formatMonthScope, freshnessLabel } from "@/lib/ratio-radar/dashboard-labels";
import { describeDeadline } from "@/lib/ratio-radar/deadline";
import { EvidenceReadinessCard, EvidenceCheck, type EvidenceFetcher } from "./EvidenceCheck";
import { MeasureView } from "./MeasureView";
import { BrandRatePanel } from "./BrandRates";
import { rateMovement } from "./RateMovement";
import { useCaseParam } from "./case-param";
import {
  AppShell, Empty, Figure, HUE, I, IssuerBars, ShellFoot, ShellHead,
  LockedScreen, MIN_RATE_SAMPLE, MixBar, PURPLE, ratePct, Sidebar, Stat, StatRow, tierAllows, TINT, caseRef, pct,
  RecoveredFigure, recoveredUsd, TopBand, useTopNav, beforeDot,
} from "./kit";

// Re-exported so tests and callers keep one import site for the rate rules.
export { MIN_RATE_SAMPLE, ratePct };

type Props = { bundle: ComputedBundle; evidenceFetcher?: EvidenceFetcher; basePath?: string; upgradeUrl?: string; onRefresh?: () => void;
  /** The platform this screen is shown in; names it in the sidebar lockup. */
  channel?: Channel;
  /** Marlo's ⓘ (WooCommerce only); see StageAScreens. */
  onExplain?: (section: ExplainSection) => void };

/* ============================ MEASURE ============================ */
/** Measure, under its old export name: every entry imports RatioView. */
export function RatioView(props: Props & { priceBand?: React.ComponentProps<typeof MeasureView>["priceBand"] }) {
  return <MeasureView {...props} />;
}

/* ============================ DISPUTE ============================ */

/**
 * Dispute Intelligence as the demo's detail desk: a list of open disputes, a
 * selected case with its verdict reasoning and evidence readiness, and a
 * review rail. Everything shown is real — the prescription's expected-value
 * recommendation, win probability, rationale, and the order-derived evidence check. No
 * fabricated bank names, reason codes, or line items.
 */
export function DisputeView({ bundle, evidenceFetcher, basePath = "/radar", upgradeUrl, onRefresh, channel, onExplain }: Props) {
  const { playbook } = bundle;
  const channelFromEntry = useChannel();
  const topNav = useTopNav(channel);
  // From the search on Shopify and Stripe, from the hash in WP admin (review finding 3).
  const caseParam = useCaseParam();
  if (!tierAllows(bundle.tier, "standard")) {
    return (
      <AppShell channel={channel} connected bankIdentityAvailable={bundle.bankIdentityAvailable} active="decide" tier={bundle.tier} basePath={basePath} upgradeUrl={upgradeUrl}
        syncedAt={bundle.syncedAt} timeZone={bundle.timeZone} monthScope={formatMonthScope(bundle.month, bundle.partialMonth)}
        title="Decide" subtitle="A recommendation on every open chargeback." onRefresh={onRefresh}>
        <LockedScreen needs="standard" what="Every chargeback gets a recommendation: fight or let go, with a warning when the chance of winning is low." upgradeUrl={upgradeUrl} />
      </AppShell>
    );
  }
  const monthScope = formatMonthScope(bundle.month, bundle.partialMonth);
  // One clock for the whole render, so every countdown on screen is measured
  // from the same instant. `asOf` is set only by the demo store, whose data is
  // frozen at its seed; a real merchant is measured against now.
  const now = bundle.asOf ? new Date(bundle.asOf) : new Date();
  // Selection + search are view state only; the verdicts stay server-computed.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const channelInUse = channel ?? channelFromEntry;
  const rows: Array<{ p: DisputePrescription; verdict: "Fight" | "Refund" | "Accept" | "Covered" }> = (playbook
    ? [
        ...playbook.fight.map((p) => ({ p, verdict: "Fight" as const })),
        ...playbook.refundDeflect.map((p) => ({ p, verdict: "Refund" as const })),
        ...playbook.accept.map((p) => ({ p, verdict: "Accept" as const })),
        // Shopify Protect covers these; nothing to respond to (see explain.ts "covered").
        ...playbook.covered.map((p) => ({ p, verdict: "Covered" as const })),
      ]
    : []
    // Sorted on what is AT STAKE, not on expected-value advantage. A refund
    // recommended to protect the ratio carries evAdvantage 0 by construction
    // (see prescribe.ts), so sorting on that put three $0 rows above a $9 and
    // a $6 row in a list captioned "sorted by value" — the ordering itself
    // read as broken. The money at risk is the thing a merchant is ranking.
  ).sort((a, b) => b.p.amountCents - a.p.amountCents);

  if (rows.length === 0) {
    return (
      <AppShell channel={channel} connected bankIdentityAvailable={bundle.bankIdentityAvailable} active="decide" tier={bundle.tier} basePath={basePath} syncedAt={bundle.syncedAt} timeZone={bundle.timeZone} monthScope={monthScope} title="Decide" subtitle="What to do with each chargeback, and what it is worth." onRefresh={onRefresh}>
        <section className="rr-panel p-8">
          <Empty
            center
            glyph={I.scale}
            title="No open chargebacks"
            note="When a chargeback comes in, it shows up here with our advice, the money at stake, and the evidence you need."
          />
        </section>
        {/* No disputes does not mean nothing to catch. */}
        <FraudPanels bundle={bundle} />
      </AppShell>
    );
  }

  void query; void setQuery; void selectedId; void setSelectedId; void now; void evidenceFetcher; void channelInUse; void topNav;
  // Stage A (v16, frozen 2026-11-13): one Decide for the three platforms.
  const initialCase = caseParam;
  return (
    <AppShell channel={channel} connected bankIdentityAvailable={bundle.bankIdentityAvailable} active="decide" tier={bundle.tier} basePath={basePath}
      syncedAt={bundle.syncedAt} timeZone={bundle.timeZone} monthScope={monthScope} title="Decide" onRefresh={onRefresh} upgradeUrl={upgradeUrl}
      actions={<DecidePeriod bundle={bundle} channel={channelInUse ?? "shopify"} />}>
      {/* Recommendations are on screen: the first-value moment (milestones.tsx). */}
      <NoteMilestoneOnMount name="recommendation_viewed" />
      <DecideStageA bundle={bundle} channel={channelInUse ?? "shopify"} basePath={basePath} initialCase={initialCase} onExplain={onExplain} />
    </AppShell>
  );
}

/** The verdicts in the order a merchant works them: the ones worth money
 *  first, the ones to close out last. Covered sits at the end — Shopify has
 *  already paid these, so there is nothing left to work. */
const VERDICT_ORDER = ["Fight", "Refund", "Accept", "Covered"] as const;
/** How many rows a verdict group shows before it says how many it is holding
 *  back. The list was capped at 12 with no notice while the header counted
 *  every open case. */
const LIST_CAP_PER_VERDICT = 8;

function verdictHeadline(v: "Fight" | "Refund" | "Accept" | "Covered") {
  return v === "Fight" ? "Fight this one" : v === "Refund" ? "Low chance of winning" : v === "Covered" ? "Already covered" : "Let this one go";
}

/* ============================ FRAUD ============================ */

/** Double-dip detection (N1): an order collecting twice — an active return
 * AND a chargeback. Both records attach so the merchant can act.
 *
 * Hidden when there is nothing to report (empty panels read as broken). */
export function DoubleDipPanel({ detections }: { detections: import("@/lib/ratio-radar/payments-core").DoubleDipDetection[] | null }) {
  if (!detections?.length) return null;
  // What is actually at risk, summed off the disputes themselves. The
  // screen used to carry an "act now" tag in a slot every other figure on the
  // product fills with data; the money at stake is the thing that makes it
  // urgent, and it is a number we hold.
  const atRiskCents = detections.reduce((n, d) => n + d.dispute.amountCents, 0);
  const shown = detections.slice(0, 4);
  return (
    <section className="rr-panel mt-6" data-testid="double-dip-panel">
      <div className="rr-cardh">
        <Explain k="doubleDip" as="div"><h3>Double-dip detection</h3></Explain>
        <span className="rr-num text-[18px]" style={{ color: HUE.fraud }}>{detections.length}</span>
      </div>
      <p className="rr-body text-[12.5px] text-[var(--color-pd-faint)] -mt-3 mb-1">
        The customer has an open return and a chargeback on the same order, so you could end up paying them twice.
        {" "}<b style={{ color: "var(--color-pd-ink)", fontWeight: 600 }}>{formatUsd(Math.round(atRiskCents / 100))} is at risk across {detections.length === 1 ? "this order" : `these ${detections.length} orders`}.</b>
      </p>
      <ul className="mt-4 space-y-4">
        {shown.map((det) => (
          <li key={det.orderId} className="border-t border-[var(--color-pd-rule)] pt-3.5 first:border-t-0 first:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rr-num text-[13px] text-[var(--color-pd-ink)]">Order {caseRef("OR", det.orderId)}</span>
              <span className="rr-tag rr-tag--fraud">
                Chargeback {caseRef("CB", det.dispute.id)} · {formatUsd(Math.round(det.dispute.amountCents / 100))}
              </span>
              {det.returns.map((r) => (
                <span key={r.returnId} className="rr-tag rr-tag--warn">
                  Return {caseRef("RT", r.returnId)} · {r.status.toLowerCase().replace(/_/g, " ")}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {/* ONCE, not once per row. `recommendation` is guidance about this class
          of finding, identical on every detection, so rendering it inside the
          loop printed the same paragraph verbatim under each card — two and
          three times in a single viewport. Repeated boilerplate is the clearest
          tell that a screen is generated rather than analysed, and it was on
          the page whose job is showing that we analysed something. Each card
          keeps what is specific to it: the order, the amounts, the return. */}
      {shown.length > 0 ? (
        <p className="rr-body mt-4 text-[12.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-2xl">
          {shown[0].recommendation}
        </p>
      ) : null}
      {/* Never truncate in silence: the header counts every detection while
          the list showed four, so a store with nine of these was told about
          four and left to assume that was all of them. */}
      {detections.length > shown.length ? (
        <p className="rr-body mt-4 text-[12px] text-[var(--color-pd-faint)]">
          Showing {shown.length} of {detections.length}. The total above covers all of them.
        </p>
      ) : null}
    </section>
  );
}
// The AI-order dispute-risk panel was removed on 2026-07-15 with the cohort
// behind it: Shopify exposes no way for an app to know an order came from an
// AI agent (verified against the 2026-01 docs), so every number it showed
// rested on a regex guess at channel names.

/** Card-testing alerts (N5): read-only detection; a recommended hold with
 * the factors listed. Predispute never holds or cancels an order.
 *
 * Hidden when there is nothing to report: an empty "Card-testing alerts 0"
 * panel reads as broken software, and a merchant with no bursts does not need
 * a panel telling them so. */
export function CardTestingPanel({ detections, ipIdentityAvailable = true }: {
  detections: import("@/lib/ratio-radar/payments-core").CardTestingDetection[] | null;
  /** False on Stripe, whose Charge object carries no IP, so the detector groups
   *  on the customer alone. The sentence below names the check that actually
   *  runs rather than the one the merchant's platform cannot support. */
  ipIdentityAvailable?: boolean;
}) {
  if (!detections?.length) return null;
  return (
    <section className="rr-panel mt-6" data-testid="card-testing-panel">
      <div className="rr-cardh">
        <h3>Card-testing alerts</h3>
        <span className="rr-num text-[18px]" style={{ color: HUE.fraud }}>{detections.length}</span>
      </div>
      <p className="rr-body text-[12.5px] text-[var(--color-pd-faint)] -mt-3 mb-1">
        {ipIdentityAvailable
          ? "A run of orders from the same customer, or the same IP address, within a day, which is how stolen cards get tested."
          : "A run of orders from the same customer within a day, which is how stolen cards get tested."}
      </p>
      <ul className="mt-4 space-y-4">
        {detections.slice(0, 4).map((det) => (
          <li key={det.key} className="border-t border-[var(--color-pd-rule)] pt-3.5 first:border-t-0 first:pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rr-status" style={{ color: HUE.fraud, background: `color-mix(in srgb, ${HUE.fraud} 12%, #fff)` }}>
                <span className="rr-dot" style={{ background: HUE.fraud }} />Recommended hold
              </span>
              <span className="rr-num text-[13px] text-[var(--color-pd-ink)]">{det.orderIds.length} orders · {formatUsd(Math.round(det.totalAmountCents / 100))}</span>
            </div>
            <ul className="mt-2 space-y-1">
              {det.factors.map((factor) => (
                <li key={factor} className="rr-body text-[12.5px] text-[var(--color-pd-soft)] flex gap-2"><span aria-hidden style={{ color: HUE.fraud }}>•</span>{factor}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {/* Once. See the double-dip panel above: this paragraph is identical on
          every burst and printed three times in one viewport. */}
      {detections.length > 0 ? (
        <p className="rr-body mt-4 text-[12.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-2xl">
          {detections[0].recommendation}
        </p>
      ) : null}
      {/* States the count and nothing about ordering: detectCardTesting
          returns its bursts unsorted, so "largest first" would be a claim the
          data does not support. */}
      {detections.length > 4 ? (
        <p className="rr-body mt-4 text-[12px] text-[var(--color-pd-faint)]">
          Showing 4 of {detections.length} bursts found.
        </p>
      ) : null}
    </section>
  );
}

/** Cross-gateway exposure (N3): a passive meter over the bounded detection
 * order read — a sample of the most recent orders, never the period's volume
 * (Shopify's read stops at FRAUD_MAX_PAGES, about 500 orders, at any store
 * size). Labeled as a sample, and as outside the Visa/Mastercard rate math. */
export function GatewayExposurePanel({ exposure }: { exposure: import("@/lib/ratio-radar/payments-core").GatewayExposure[] | null }) {
  if (!exposure || exposure.length === 0) return null;
  return (
    <section className="rr-panel mt-6" data-testid="gateway-exposure-panel">
      <Explain k="gatewayExposure" as="div"><h3 className="rr-display text-[22px]">Other gateways in the orders we sampled</h3></Explain>
      <p className="rr-body text-[12.5px] text-[var(--color-pd-faint)] mt-1 max-w-2xl">
        We read a batch of your most recent orders to look for fraud, and these are the ones that took payment somewhere other than your card processor. The counts below describe that sample, not your volume for the period. These orders do not count toward the chargeback rates above. Their chargebacks are handled by that gateway, and their sales are not among the settled counts we divide by.
      </p>
      <div className="overflow-x-auto mt-4"><table className="rr-table">
        <thead><tr><th>Gateway</th><th>Orders</th><th>Value</th><th>Chargebacks</th></tr></thead>
        <tbody>{exposure.map((g) => (
          <tr key={g.gateway}>
            <td><span className="rr-body text-[13px] text-[var(--color-pd-ink)] capitalize">{g.gateway.replace(/_/g, " ")}</span></td>
            <td><span className="rr-num text-[13px]">{g.orders}</span></td>
            <td><span className="rr-num text-[13px]">{formatUsd(Math.round(g.amountCents / 100))}</span></td>
            <td><span className="rr-num text-[13px]" style={g.disputed > 0 ? { color: HUE.fraud } : undefined}>{g.disputed}</span></td>
          </tr>
        ))}</tbody>
      </table></div>
    </section>
  );
}

/**
 * Why card testing is quiet when it cannot run.
 *
 * Predispute asks Shopify for the customer and device details on an order at
 * install; Shopify reviews that request separately and withholds the fields
 * until it approves. Without them the detector has nothing to group orders
 * by, so it reports zero bursts — indistinguishable, on screen, from a clean
 * store. Saying so plainly is the whole point: a merchant paying for this
 * pillar is owed the difference between "we looked" and "we could not look".
 */
function CardTestingPending() {
  return (
    <p
      className="rr-body text-[12.5px] text-[var(--color-pd-faint)] mt-4 max-w-2xl leading-relaxed"
      data-testid="card-testing-pending"
    >
      Card-testing detection did not run on this sync. It reads the customer and device details on your orders, and they did not come back this time, so a count of zero here would mean nothing. It resumes on the next sync that returns them.
    </p>
  );
}

/**
 * The fraud checks, as a section of the Decide screen.
 *
 * Catch was a dashboard of its own until 2026-09-01. The operator folded it
 * into Decide: the checks were three panels, two of them Shopify-only, and a
 * nav item that opened onto empty states on Stripe read as a broken product.
 * Here they sit under the disputes, headed for what they are — the abuse worth
 * catching before it becomes a dispute — and an all-clear reads as reassurance
 * rather than as a hollow screen.
 *
 * No tier gate of its own: DisputeView gates the whole screen at `standard`.
 */
export function FraudPanels({ bundle }: { bundle: ComputedBundle }) {
  const { doubleDips, cardTesting, fraudPrevented, dataAccess } = bundle;
  // Something to show = at least one detection arrived, or a Fraud Prevented
  // figure worth stating. A tally of $0 is not worth a panel: it reads as
  // broken rather than as "nothing bad happened".
  const hasFindings =
    (doubleDips?.length ?? 0) > 0 ||
    (cardTesting?.length ?? 0) > 0 ||
    (bundle.gatewayExposure?.length ?? 0) > 0 ||
    (fraudPrevented?.preventedCents ?? 0) > 0;
  // Which checks actually ran. `null` means the read never happened (cached
  // render, or it broke); `[]` means it ran and found nothing. Conflating the
  // two is how an all-clear becomes a lie, so they are kept apart here.
  const cardTestingRan = cardTesting != null && !dataAccess.cardTestingBlocked;
  const doubleDipRan = doubleDips != null;

  const head = (
    <div className="rr-cardh" style={{ marginBottom: "var(--rr-vrhythm)" }}>
      <div>
        <h3 className="rr-display text-[18px]">Before it becomes a chargeback</h3>
        <p className="rr-body text-[12.5px] text-[var(--color-pd-soft)] mt-1">We check your recent orders for fraud before it turns into a chargeback.</p>
      </div>
    </div>
  );

  if (!hasFindings) {
    if (!cardTestingRan && !doubleDipRan) {
      // Nothing ran at all: the cached render omits every fraud read and the
      // background refresh fills them on this same open. Claiming an all-clear
      // before a single check has run would be a guess.
      return (
        <section data-testid="catch-panels">
          {head}
          <section className="rr-panel p-8">
            <Empty
              center
              glyph={I.shield}
              title="Checking your orders"
              note="We have not read your orders for this view yet. Press Refresh now to run it, or it fills in on the next daily read. Anything we find shows up here as a suggestion, and we never touch an order ourselves."
            />
          </section>
        </section>
      );
    }
    // The all-clear names ONLY the checks that actually ran. Two checks feed
    // it, and they run independently: the double-dip read is absent on Stripe
    // (no return object), and the card-testing detector needs the customer and
    // device fields. Asserting a sweep that never ran is the silent-failure lie
    // the honesty layer exists to stop, so each clause is gated on its own
    // ran-flag. At least one is true here — the both-false case returned above.
    const clauses = [
      doubleDipRan ? "orders with both an open return and a chargeback" : null,
      cardTestingRan ? "runs of orders that look like someone testing stolen cards" : null,
    ].filter((c): c is string => c != null);
    const scope =
      doubleDipRan && cardTestingRan
        ? "your recent orders and open chargebacks"
        : cardTestingRan
          ? "your recent orders"
          : "your open chargebacks";
    return (
      <section data-testid="catch-panels">
        {head}
        <section className="rr-panel p-8">
          <Empty
            center
            glyph={I.shield}
            title="Nothing to flag"
            note={`We checked ${scope} for ${clauses.join(" and ")}. Nothing turned up. Anything we do find shows up here as a suggestion, and we never touch an order ourselves.`}
          />
          {!cardTestingRan ? <CardTestingPending /> : null}
        </section>
      </section>
    );
  }
  return (
    <section data-testid="catch-panels">
      {head}
      {(fraudPrevented?.preventedCents ?? 0) > 0 ? (
        <section className="rr-panel" data-testid="fraud-prevented" style={{ marginBottom: "var(--rr-vrhythm)" }}>
          <div className="rr-cardh"><Explain k="fraudPrevented" as="div"><h3>Fraud Prevented</h3></Explain></div>
          <div className="rr-hero-fig">
            <Figure value={formatUsd(Math.round(fraudPrevented!.preventedCents / 100))} style={{ color: HUE.outcome }} />
            <span className="rr-stat-txt" style={{ fontSize: 13 }}>
              {fraudPrevented!.ordersActedOn} {fraudPrevented!.ordersActedOn === 1 ? "order" : "orders"} acted on
            </span>
          </div>
          <div className="rr-hero-sub">
            Fraud Prevented counts hard dollars only: the amounts of flagged orders you recorded as fraud, plus the chargeback fees that were never charged.
          </div>
        </section>
      ) : null}

      <DoubleDipPanel detections={doubleDips} />
      <CardTestingPanel detections={cardTesting} ipIdentityAvailable={bundle.ipIdentityAvailable} />
      <GatewayExposurePanel exposure={bundle.gatewayExposure} />
      {/* A double dip arriving does not mean card testing was checked; say so
          here too, or the findings imply a sweep that never ran. */}
      {!cardTestingRan ? (
        <section className="rr-panel mt-6">
          <div className="rr-cardh"><Explain k="cardTesting" as="div"><h3>Card-testing alerts</h3></Explain><span className="rr-tag rr-tag--muted">not running yet</span></div>
          <CardTestingPending />
        </section>
      ) : null}
    </section>
  );
}

/* ============================ OUTCOME ============================ */
/**
 * The win-rate, recovered-dollars and bank-watchlist panels. These lived on
 * their own Outcome screen until 2026-08-30. Win rates are what the next
 * verdict is calculated from, so they now render on the Decide screen beside
 * the verdict; the Outcome screen is retired. The screen is gone; the metrics
 * are not.
 */
function OutcomePanels({ bundle }: { bundle: ComputedBundle }) {
  const { outcome, ledger } = bundle;
  // Suppressed rather than rounded when the sample is thin (see ratePct).
  const winRateLabel = ratePct(
    outcome?.overall.winRate ?? null,
    outcome?.overall.total ?? 0,
  );
  const winRate = winRateLabel != null ? outcome!.overall.winRate : null;
  const reasons = (outcome?.byReason ?? []).filter((r) => r.stat.total >= MIN_RATE_SAMPLE);
  // "$0" and "0/0" on a fresh store read as broken; "None yet" states the
  // truth in words and the Stat cell renders it as a designed text state.
  const resolvedAny = (outcome?.overall.total ?? 0) > 0;
  const savedAny = recoveredUsd(ledger) != null;
  const foughtRecord =
    ledger != null && ledger.counts.fought > 0
      // Decided fights only. The denominator used to be every fight we
      // advised, live ones included, so 71 wins printed against 210 and read
      // as 139 losses when 45 of those had simply not been ruled on yet.
      ? `${ledger.counts.won} of ${ledger.counts.foughtDecided} closed${ledger.counts.fought > ledger.counts.foughtDecided ? `, ${ledger.counts.fought - ledger.counts.foughtDecided} still open` : ""}`
      : "None called to fight yet";
  return (
    <>
      <StatRow>
        <Stat hue={HUE.outcome} tint={TINT.outcome} glyph={I.chart} label="Win rate" explain="winRate" value={winRateLabel ?? "None yet"} delta={resolvedAny ? `${outcome!.overall.wins}/${outcome!.overall.total}` : undefined} deltaTone="up" />
        {/* Recovered is not repeated here: the Recovered panel below states
            it, with what it is made of. One figure, once (review 2026-11-07). */}
        <Stat hue={HUE.outcome} tint={TINT.outcome} glyph={I.scale} label="Resolved" explain="resolved" value={resolvedAny ? `${outcome!.overall.total}` : "None yet"} delta={resolvedAny ? `${outcome!.overall.wins}W · ${outcome!.overall.losses}L` : undefined} />
        <Stat hue={HUE.dispute} tint={TINT.dispute} glyph={I.gauge} label="Reasons tracked" explain="reasonsTracked" value={outcome && outcome.byReason.length > 0 ? `${outcome.byReason.length}` : "None yet"} />
      </StatRow>

      {/* What the win rate leaves out, said where the win rate is read.
          Accepting is a verdict this product issues, so a rate computed only
          over the cases we said to fight cannot lose. On 2026-09-07 an
          adversarial pass found 87 accepted disputes worth $7,772 with nothing
          on the screen from which a merchant could notice them. The rate stays
          as it is — wins over fights is how the industry counts — and this
          names what sits outside it. Rendered only when there are any. */}
      {(outcome?.conceded.count ?? 0) > 0 ? (
        <p className="rr-body text-[13px] text-[var(--color-pd-faint)] max-w-2xl leading-relaxed" data-testid="conceded-note">
          Your win rate counts the chargebacks that closed as won or lost. You accepted {outcome!.conceded.count} more
          without fighting, worth {formatUsd(Math.round(outcome!.conceded.amountCents / 100))}. Those carry no win or loss,
          so they sit outside the rate.
        </p>
      ) : null}

      {/* The standalone "Win rate" panel is gone. It restated the figure the
          stat row above already carries -- 12%, 6 of 52 -- as a second, larger
          copy of itself, then left roughly 200px of empty card under it, and
          presented the most alarming number a merchant will read with no
          context and no honest benchmark available to give it. The stat row
          states it once, beside the record it came from. Where the sample is
          too thin to state at all, that is said here instead. */}
      {winRate == null ? (
        <section className="rr-panel">
          <Empty
            glyph={I.trophy}
            title="No win rate yet"
            note="Not enough resolved chargebacks to work out a win rate. A few more finished cases and it appears in the row above."
          />
        </section>
      ) : null}

      <section className="rr-panel" style={{ marginBottom: "var(--rr-vrhythm)" }}>
          <div className="rr-cardh"><Explain k="ledger" as="div"><h3>Recovered</h3></Explain><RecoveredFigure ledger={ledger} style={{ fontSize: 24, color: PURPLE }} /></div>
          {ledger && ledger.totalSavedCents > 0 ? (
            <>
              {/* Two figures three orders of magnitude apart used to render at
                  the same size on the same rule, so $15 in avoided fees sat as
                  the visual peer of $4,080 won back. Each row now carries its
                  share of the total, and the type scales with it. */}
              {[
                // "6 of 6 fought" sat a few inches under "Win rate 12% -- 6/52"
                // and left the merchant to reconcile the two unaided. They
                // count different populations: the stat row is every resolved
                // dispute, this is only the disputes we called to fight. Each
                // now says what it counts, so neither reads as a correction of
                // the other. Stated as a count rather than a rate on purpose --
                // a fought sample is routinely below MIN_RATE_SAMPLE, where a
                // percentage would be suppressed and this record would vanish.
                // Named apart from the Recovered total it is a part of, so no
                // second dollar figure carries the Recovered name.
                { k: "Won back in chargebacks", s: foughtRecord, cents: ledger.recoveredFromWinsCents },
                { k: "Fees avoided", s: `${ledger.counts.deflected} deflected at inquiry`, cents: ledger.feesAvoidedCents },
              ].map((row) => {
                const share = ledger.totalSavedCents > 0 ? row.cents / ledger.totalSavedCents : 0;
                return (
                  <div key={row.k} className="rr-share">
                    <div className="rr-share-top">
                      <div className="min-w-0">
                        <div className="r-t">{row.k}</div>
                        <div className="r-s">{row.s}</div>
                      </div>
                      <span className="rr-num rr-share-v" style={{ fontSize: share >= 0.5 ? 21 : 14 }}>
                        {formatUsd(Math.round(row.cents / 100))}
                      </span>
                    </div>
                    <div className="rr-share-track">
                      {/* A zero paints NOTHING. The floor of 0.6% existed so a
                          tiny non-zero share stayed visible, but it applied to
                          zero as well and put 6.4px of solid green on the track
                          for "$0 · 0 deflected at inquiry" — a bar saying
                          something happened, next to a figure saying it did
                          not. The floor now applies only above zero. */}
                      <span
                        className="rr-share-fill"
                        style={{ width: share > 0 ? `${Math.max(0.6, share * 100).toFixed(1)}%` : "0%" }}
                      />
                    </div>
                  </div>
                );
              })}
              {/* "Total kept" stood here as a tinted block restating the
                  panel's own figure a third time. The figure is in the
                  heading; the two rows above say what it is made of. */}
            </>
          ) : (
            <Empty
              glyph={I.coins}
              title="Nothing recovered yet"
              note="The money you keep shows up here as your chargebacks finish."
            />
          )}
      </section>

      {/* Panels size to their own content here rather than stretching to match
          the taller neighbour: the watchlist carries several banks while the
          reason breakdown may carry one, and an empty half-card reads as
          unfinished software. */}
      <div className="rr-bento2 rr-bento--fit">
        <section className="rr-panel" data-testid="bank-watchlist">
          {/* The old caption promised "how each bank tends to decide" over
              three rates within a point of each other. The panel reports one
              thing — your win rate with each bank — and each row now carries
              the sample it was computed on, so the reader can see when two
              banks are not actually distinguishable. */}
          <div className="rr-cardh"><Explain k="bankWatchlist" as="div"><h3>Bank watchlist</h3></Explain><span className="r-s rr-body text-[12.5px] text-[var(--color-pd-faint)]">your win rate with each bank</span></div>
          {(() => {
            // Stripe never exposes the card's issuing bank, so no dispute ever
            // resolves to one and this panel can never fill — not with time, not
            // with volume. That takes precedence over any byIssuer rows: a Stripe
            // merchant must not see fabricated bank bars or a promise the panel
            // will populate. Shopify (bankIdentityAvailable true) keeps the
            // three-way logic below.
            if (!bundle.bankIdentityAvailable) {
              return (
                <p className="rr-body text-[13px] text-[var(--color-pd-faint)] max-w-2xl leading-relaxed" data-testid="bank-watchlist-stripe">
                  Your payment processor does not share the card&rsquo;s issuing bank, so the bank watchlist is not available on this store. Your win rates and recovered dollars are unaffected.
                </p>
              );
            }
            // A bank's win rate off two disputes is not a pattern, it's a coin
            // toss with a logo on it — same sample bar as every other rate.
            const banks = (outcome?.byIssuer ?? []).filter(
              (w) => w.issuer && w.stat.winRate != null && w.stat.total >= MIN_RATE_SAMPLE,
            );
            if (banks.length) {
              // WORST FIRST, not biggest first.
              //
              // byIssuer arrives sorted by sample size, and this took the top
              // six of that — so a "watchlist" quietly dropped the bank the
              // merchant most needed to see. On the demo store it cut Citi at
              // 21% over 14 resolved disputes, the worst rate in the book by
              // twenty points, because six other banks had sent more volume.
              // The panel's whole job is to say which bank is costing you, and
              // it was answering a different question.
              const worstFirst = [...banks].sort(
                (a, b) => (a.stat.winRate ?? 1) - (b.stat.winRate ?? 1),
              );
              const shown = worstFirst.slice(0, 6);
              const hidden = worstFirst.length - shown.length;
              return (
                <>
                  <IssuerBars items={shown.map((w) => ({ name: w.issuer, pct: Math.round((w.stat.winRate ?? 0) * 100), sample: w.stat.total }))} />
                  {hidden > 0 ? (
                    <p className="rr-body text-[12px] text-[var(--color-pd-faint)] mt-2">
                      And {hidden} {hidden === 1 ? "bank" : "banks"} you win with more often.
                    </p>
                  ) : null}
                </>
              );
            }
            // Two different empty states, and telling a merchant the wrong one
            // is a small lie that compounds: waiting for volume resolves itself,
            // waiting for access does not. Without the card details on a
            // dispute, no number of resolved disputes will ever fill this.
            return bundle.dataAccess.bankIdentityBlocked ? (
              <p className="rr-body text-[13px] text-[var(--color-pd-faint)] max-w-2xl leading-relaxed" data-testid="bank-watchlist-blocked">
                Naming the bank behind a chargeback needs the card details on the order, and they did not come back on this sync. Until they do, no number of resolved chargebacks will fill this.
              </p>
            ) : (
              <p className="rr-body text-[13px] text-[var(--color-pd-faint)]">Fills in as your chargebacks finish and we can see which bank decided each one.</p>
            );
          })()}
        </section>
        <section className="rr-panel">
          <div className="rr-cardh"><Explain k="winByReason" as="div"><h3>Win rate by reason</h3></Explain><span className="rr-tag rr-tag--muted">{outcome ? `${outcome.byReason.length} tracked` : "None yet"}</span></div>
          {/* The code beside the words, which is what reason-labels.ts says
              charts do and what this one did not. Four networks describe the
              same claim with four codes — Visa 10.4, Mastercard 4837, Amex
              F29, Discover UA02 — so a store taking all four listed "Fraud,
              card not present" twice over with nothing to tell the rows
              apart. The code is also the key a merchant needs to look the
              dispute up with their processor. */}
          {reasons.length ? (
            <IssuerBars items={reasons.slice(0, 5).map((r) => ({ name: hasReasonLabel(r.reasonCode) ? `${reasonLabel(r.reasonCode)} · ${r.reasonCode}` : r.reasonCode, pct: Math.round((r.stat.winRate ?? 0) * 100), sample: r.stat.total }))} />
          ) : (
            <p className="rr-body text-[13px] text-[var(--color-pd-faint)]">No single chargeback reason has enough finished cases yet.</p>
          )}
        </section>
      </div>
    </>
  );
}

// OutcomeView was retired on 2026-08-30 and its last alias removed with the
// route rename: win rates, the bank watchlist and the recovered-value detail
// render inside DisputeView, because they are what the verdict on the next
// dispute is calculated from. The screen is gone; the metrics are not.
