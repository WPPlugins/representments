"use client";

import { MeasureStageA, StageAPeriod } from "./StageAScreens";
import { ExplainButton, type ExplainSection } from "./explain-sections";
import { ExplainSlot } from "./marlo-card";
import { upgradeTile } from "@/lib/marlo/sections";
import { useState } from "react";
import { formatUsd } from "@/lib/currency";
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import { formatMonthScope } from "@/lib/ratio-radar/dashboard-labels";
import {
  rrDefaultPriceKey, rrMonthlyPriceUsd, RR_TIERS,
  type AtvBand, type RrPriceKey, type ShopifyPlanBand,
} from "@/lib/ratio-radar/product";
import { useChannel, type Channel } from "../_skin/CoBrand";
import { networkReason } from "./dispute-facts";
import { AppShell, Figure, caseRef, pct } from "./kit";
import { openRows, type OpenRow } from "./open-rows";
import { isPastDue, rowDue } from "./fight/fight-screen";

const OPEN_ROWS = 8;

/** Soonest due first; a dispute with no due date after every dated one, biggest first. */
function bySoonest(a: OpenRow, b: OpenRow): number {
  if (a.dueBy && b.dueBy && a.dueBy !== b.dueBy) return a.dueBy < b.dueBy ? -1 : 1;
  if (a.dueBy && !b.dueBy) return -1;
  if (!a.dueBy && b.dueBy) return 1;
  return b.amountCents - a.amountCents;
}

const dayMonth = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(iso));

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;


const SHOPIFY_PLAN_NAMES: Record<ShopifyPlanBand, string> = { basic: "Basic", grow: "Grow", advanced: "Advanced", plus: "Plus" };
export const ATV_NAMES: Record<AtvBand, string> = { under_100: "under $100", "100_to_500": "$100 to $500", over_500: "over $500" };

/** The one upgrade on Measure: the next plans, at this store's price when the
 *  app has read its band, else the lowest price, said as a starting price. */
function UpgradeTile({ tier, channel, band, upgradeUrl }: {
  tier: ComputedBundle["tier"]; channel: Channel; band?: ShopifyPlanBand | AtvBand; upgradeUrl?: string;
}) {
  if (tier === "premium") return null;
  const key: RrPriceKey = band
    ? (channel === "shopify" ? { channel, band: band as ShopifyPlanBand } : { channel, band: band as AtvBand })
    : rrDefaultPriceKey(channel);
  const price = (t: "standard" | "premium") => `${band ? "" : "from "}${formatUsd(rrMonthlyPriceUsd(t, key))} a month`;
  const plans = tier === "free" ? (["standard", "premium"] as const) : (["premium"] as const);
  // A Shopify store sees only its own band's price (W2e), so with no band read
  // the tile prices nothing; the plans screen shows the store's price.
  const priced = Boolean(band) || channel !== "shopify";
  const basis = band
    ? channel === "shopify"
      ? `Your price on Shopify's ${SHOPIFY_PLAN_NAMES[band as ShopifyPlanBand]} plan.`
      : `Your price for an average order of ${ATV_NAMES[band as AtvBand]}.`
    : channel === "shopify"
      ? "The price rises with your Shopify plan."
      : "The price rises with your average order.";
  return (
    <aside className="rep-uptile" data-testid="upgrade-tile">
      <p className="rep-uptile-k">{tier === "free" ? `${RR_TIERS.standard.label} and ${RR_TIERS.premium.label}` : RR_TIERS.premium.label}</p>
      <h2 className="rep-uptile-h">{tier === "free" ? "Know which to fight, and get a response written for each one you fight." : "Get a response written for each chargeback you choose to fight."}{channel === "woo" ? <ExplainButton section="upgrade-tile" title="your price" /> : null}</h2>
      {priced ? (
        <dl className="rep-uptile-prices">
          {plans.map((t) => (
            <div key={t}><dt>{RR_TIERS[t].label}</dt><dd>{price(t)}</dd></div>
          ))}
        </dl>
      ) : null}
      <p className="rep-uptile-note">{tier === "free" ? `${RR_TIERS.premium.label} includes ${RR_TIERS.standard.label}. ` : ""}{basis}</p>
      {channel === "woo" ? <ExplainSlot section="upgrade-tile" items={() => upgradeTile({
        plan: tier === "free" ? "free" : "standard",
        band: band ? ATV_NAMES[band as AtvBand] : null,
        decide: formatUsd(rrMonthlyPriceUsd("standard", key)),
        fight: formatUsd(rrMonthlyPriceUsd("premium", key)),
      })} /> : null}
      {upgradeUrl ? <a href={upgradeUrl} target="_top" className="rr-btn rr-btn-purple rep-cta" data-cta="secondary">See plans</a> : null}
    </aside>
  );
}

/** Measure: what is open, what it is worth, the rate, and when each is due. */
export function MeasureView({ bundle, basePath, upgradeUrl, onRefresh, channel, priceBand, onExplain }: {
  bundle: ComputedBundle; basePath?: string; upgradeUrl?: string; onRefresh?: () => void; channel?: Channel;
  /** The store's price band, when the app has read it (Woo's quote). */
  priceBand?: ShopifyPlanBand | AtvBand;
  /** Marlo's ⓘ (WooCommerce only); see StageAScreens. */
  onExplain?: (section: ExplainSection) => void;
}) {
  const [all, setAll] = useState(false);
  const fromEntry = useChannel();
  const ch = channel ?? fromEntry ?? "shopify";
  const rows = openRows(bundle).sort(bySoonest);
  const shown = all ? rows : rows.slice(0, OPEN_ROWS);
  // Charged back is the chargebacks alone, the same rows and total Fight
  // lists; an inquiry is not a chargeback yet, so it is counted beside it.
  const chargebackRows = rows.filter((r) => r.stage !== "inquiry");
  const chargedBack = chargebackRows.reduce((sum, r) => sum + r.amountCents, 0);
  const chargebacks = chargebackRows.length;
  const inquiries = rows.length - chargebacks;
  const now = bundle.asOf ? new Date(bundle.asOf) : new Date();
  const rate = bundle.brands.blended;
  const thin = rate == null || rate.thin;
  return (
    <AppShell channel={channel} connected bankIdentityAvailable={bundle.bankIdentityAvailable} active="measure" tier={bundle.tier}
      basePath={basePath} syncedAt={bundle.syncedAt} timeZone={bundle.timeZone} monthScope={formatMonthScope(bundle.month, bundle.partialMonth)}
      title="Measure" actions={<StageAPeriod bundle={bundle} channel={ch} />} onRefresh={onRefresh} sideUpsell={false} upgradeUrl={upgradeUrl}>
      {/* Stage A (v16, frozen 2026-11-13). */}
      <MeasureStageA bundle={bundle} channel={ch} basePath={basePath ?? "/radar"} onExplain={onExplain} />
      <div className="rep-overgrid">
        <div className="rep-overmain" />
        <UpgradeTile tier={bundle.tier} channel={ch} band={priceBand} upgradeUrl={upgradeUrl} />
      </div>
    </AppShell>
  );
}
