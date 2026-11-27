import Link from "next/link";
import { formatUsd } from "@/lib/currency";
import { RR_TIERS } from "@/lib/ratio-radar/product";
import { hasReasonLabel, reasonLabel } from "@/lib/ratio-radar/reason-labels";
import { OverviewStageA, StageAPeriod } from "./StageAScreens";
import type { ExplainSection } from "./explain-sections";
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import type { EvidenceFetcher } from "./EvidenceCheck";
import type { Channel } from "../_skin/CoBrand";
import {
  AppShell, Empty, Figure, HighConfidenceStrip, I, MIN_RATE_SAMPLE,
  MixBar, PURPLE, ratePct, RestraintPanel, PolicyPanel, caseRef, pct,
  RecoveredFigure, recoveredUsd,
} from "./kit";
import { formatMonthScope, recentRatioPeak } from "@/lib/ratio-radar/dashboard-labels";
import { rateMovement } from "./RateMovement";
import { BRAND_NAMES } from "./BrandRates";
import { isoDate, networkReason, stageLabel } from "./dispute-facts";

/** How many open disputes the Overview lists before handing off to Decide. */
const OPEN_ROWS = 8;

/** Overview — the flagship screen. The store's standing in one sentence, the
 *  four figures behind it, the open disputes biggest first, the rate per card
 *  brand, and the win rates the verdicts are calculated from; then the detail
 *  panels. Every figure is the store's own live data or an honest "not enough
 *  data" state. Panels the tier hasn't unlocked stay off. */
export function RadarDashboard({ bundle, upgradeUrl, fixtureNote, evidenceFetcher, basePath = "/radar", onRefresh, channel, connectionLabel, onExplain }: {
  bundle: ComputedBundle; upgradeUrl?: string; fixtureNote?: string; evidenceFetcher?: EvidenceFetcher;
  /** Nav/link prefix. Defaults to /radar (Shopify embedded app); the Stripe
   *  workspace passes /radar/app so navigation stays in its cookie-authed
   *  subtree. */
  basePath?: string;
  /** Re-read the store; AppShell renders it in the header slot. */
  onRefresh?: () => void;
  /** The platform this screen is shown in; names it in the sidebar lockup. */
  channel?: Channel;
  /** The sidebar's connection line; defaults to "Connected". */
  connectionLabel?: string;
  /** Marlo's ⓘ (WooCommerce only); see StageAScreens. */
  onExplain?: (section: ExplainSection) => void;
}) {
  void evidenceFetcher;
  const { brands, playbook, ledger, outcome, partialMonth } = bundle;
  /**
   * The store's own rate: every chargeback it recorded in the month over every
   * card sale that settled in it. Not one brand's rate (operator ruling,
   * 2026-09-06).
   */
  const rate = brands.blended;
  const monthScope = formatMonthScope(bundle.month, partialMonth);
  // The month on its own, for the sentences that state what the standing is a
  // standing *of*.
  const monthLabel = formatMonthScope(bundle.month, false);
  const isFree = bundle.tier === "free";
  const isDecide = bundle.tier === "standard";
  // The main column carries a panel for both sellable states, so the sidebar
  // must not repeat it on this screen.
  const mainColumnSellsNextTier = isFree || isDecide;

  // Below the reliability floor, or with no settled sales at all, the rate is
  // noise: say "Not enough data to calculate" literally instead of a number.
  const thin = rate == null || rate.thin;
  const settledRead = brands.settled;
  const disputesRead = brands.disputes;
  const thinDetail = `Read from your store so far: ${settledRead.toLocaleString()} settled ${settledRead === 1 ? "transaction" : "transactions"}, ${disputesRead} ${disputesRead === 1 ? "chargeback" : "chargebacks"}. The rate computes once more volume settles.`;
  // A worse month in the store's OWN history, named; never a published line
  // (ruling B2).
  const peak = thin || !rate ? null : recentRatioPeak(bundle.rateHistory, bundle.month, rate.pointBps);
  const peakLabel = peak ? formatMonthScope(peak.month, false) : "";
  const peakNote = peak ? ` This reads ${monthLabel} on its own, and ${peakLabel} came in at ${pct(peak.pointBps)}.` : "";
  const movement = thin ? null : rateMovement(bundle);
  const ratioLabel = thin || !rate ? "Not enough data" : pct(rate.pointBps);
  // The brand sitting highest. Thin brands are excluded; nothing compares it
  // to a published line (rulings B2, B5).
  const worstBrand = brands.brands
    .filter((b) => b.pointBps != null)
    .sort((a, b) => (b.pointBps as number) - (a.pointBps as number))[0];
  const namesWorst = !thin && worstBrand != null && worstBrand.disputes > 0;
  const brandNote = namesWorst ? ` ${BRAND_NAMES[worstBrand.network]} sits highest at ${pct(worstBrand.pointBps as number)}.` : "";

  // Suppressed when the sample is too thin to state — see ratePct.
  const winRateLabel = ratePct(outcome?.overall.winRate ?? null, outcome?.overall.total ?? 0);
  const fightCount = playbook?.fight.length ?? 0;


  const rows = playbook
    ? [
        ...playbook.fight.map((p) => ({ p, verdict: "Fight" as const })),
        ...playbook.refundDeflect.map((p) => ({ p, verdict: "Refund" as const })),
        ...playbook.accept.map((p) => ({ p, verdict: "Accept" as const })),
      ].sort((a, b) => b.p.amountCents - a.p.amountCents)
    : [];
  const shown = rows.slice(0, OPEN_ROWS);
  // A column the platform never fills is left out; a single missing value
  // leaves its cell empty.
  const cols = {
    reason: shown.some(({ p }) => networkReason(p) != null),
    issuer: shown.some(({ p }) => !!p.issuerName),
    stage: shown.some(({ p }) => stageLabel(p) != null),
    due: shown.some(({ p }) => isoDate(p.evidenceDueBy) != null),
  };
  const worthFightingCents = (playbook?.fight ?? []).reduce((n, p) => n + p.amountCents, 0);

  const reasons = (outcome?.byReason ?? []).filter((r) => r.stat.total >= MIN_RATE_SAMPLE && r.stat.winRate != null).slice(0, 5);
  const banks = bundle.bankIdentityAvailable
    ? (outcome?.byIssuer ?? [])
        .filter((w) => w.issuer && w.stat.winRate != null && w.stat.total >= MIN_RATE_SAMPLE)
        .sort((a, b) => (a.stat.winRate ?? 1) - (b.stat.winRate ?? 1))
        .slice(0, 6)
    : [];

  return (
    <AppShell bankIdentityAvailable={bundle.bankIdentityAvailable} active="overview" tier={bundle.tier} upgradeUrl={upgradeUrl}
      title="Overview" basePath={basePath} onRefresh={onRefresh} sideUpsell={!mainColumnSellsNextTier}
      actions={<StageAPeriod bundle={bundle} channel={channel ?? "shopify"} note={fixtureNote} />}
      syncedAt={bundle.syncedAt} timeZone={bundle.timeZone} monthScope={fixtureNote ? `${monthScope} · ${fixtureNote}` : monthScope} channel={channel} connected connectionLabel={connectionLabel}>

      {/* Stage A (v16, frozen 2026-11-13): one component set for the three
          platforms; only the platform's data differs. */}
      <OverviewStageA bundle={bundle} channel={channel ?? "shopify"} basePath={basePath} onExplain={onExplain} />

      {isFree ? (
        <section className="rr-panel mt-6 p-8 md:p-10" data-testid="decide-upsell">
          <div className="max-w-[56ch]">
            <div className="rr-label">Decide</div>
            <h2 className="rr-display text-[clamp(21px,2.2vw,28px)] leading-tight mt-2">Decide tells you what to do with every chargeback.</h2>
            <p className="mt-3 rr-body text-[18px] leading-relaxed text-[var(--color-pd-soft)]">When a chargeback arrives, Decide gives you a recommendation and the reasoning for it: fight or drop, a warning when the chance of winning is low, your odds of winning, and the evidence that chargeback type turns on. Win a chargeback and you keep every dollar of it.</p>
            {upgradeUrl ? <a href={upgradeUrl} target="_top" className="rr-btn rr-btn-purple mt-6" data-cta="secondary">See plans</a> : null}
          </div>
        </section>
      ) : null}

      {isDecide ? <FightTeaser upgradeUrl={upgradeUrl} /> : null}
    </AppShell>
  );
}

/**
 * Fight is the third rung: a response drafted for any dispute the merchant
 * chooses to fight. The button only renders when the caller supplies a real
 * plans URL; a link that goes nowhere is worse than no link.
 */
function FightTeaser({ upgradeUrl }: { upgradeUrl?: string }) {
  return (
    <section className="rr-panel mt-6 p-8 md:p-12" data-testid="fight-teaser">
      <div className="max-w-[56ch]">
        <div className="rr-label" style={{ color: PURPLE }}>{RR_TIERS.premium.label}</div>
        <h2 className="rr-display text-[clamp(21px,2.2vw,28px)] leading-tight mt-2">
          Your response, written for you.
        </h2>
        <p className="mt-3 rr-body text-[18px] leading-relaxed text-[var(--color-pd-soft)]">
          Fight drafts the response for each chargeback you choose to fight, built from the chargeback type and from what your own order records show. You read every response first.
        </p>
        {upgradeUrl ? <a href={upgradeUrl} target="_top" className="rr-btn rr-btn-purple mt-6" data-cta="secondary">See plans</a> : null}
      </div>
    </section>
  );
}
