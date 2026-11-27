/**
 * Product configuration.
 *
 * Public name formalized 2026-07-11: "Predispute". Every user-visible
 * surface reads RR_PRODUCT_NAME. Directory / package / table names keep the
 * internal codename (ratio-radar / rr_).
 *
 * The product is risk management for chargebacks, not a ratio dashboard. The
 * brand, the reader and the register are settled in docs/predispute/brand.md,
 * which is the single source since 2026-09-07 — the July handoff this comment
 * used to cite is deleted, along with four other stale sources. Packaging is
 * the sequence Measure → Decide → Fight: visibility, then guidance, then the
 * resources to fight back.
 *
 * Win rates sit on Decide rather than the top tier: they are what the next
 * verdict is calculated from, so they belong beside the verdict. The Outcome
 * screen they used to live on is retired.
 *
 * A fourth tier — Fight, which returns a drafted rebuttal — is live (founder,
 * 2026-10-02 and 2026-10-03). Earlier comments here called it Phase 2; that is
 * retired.
 */

import { SHOPIFY_NO_CHARGE_PLANS } from "./shopify-no-charge-plans";

export const RR_PRODUCT_NAME = "representments.com";

export const RR_POSITIONING =
  "The chargeback intelligence enterprise teams run on, for merchants who " +
  "don't have a chargeback team.";

/**
 * The "fight" cross-sell: a fight verdict links to representments.com for the
 * done-for-you letter. A dependency (shared rule library), never a runtime
 * coupling. Single source of truth for the handoff URL — every radar surface
 * builds it here.
 *
 * The destination is /how-it-works, the page that already carries the film and
 * the mechanism, decided 2026-08-03 (docs/superpowers/specs/2026-08-03-
 * predispute-handoff-design.md). The prior /from-predispute landing page — a
 * campaign page that restated the verdict in prose and sold nothing — is gone.
 *
 * PRIVACY LINE: the URL carries the fixed utm trio and nothing else. Coarse
 * reason-family and amount-band params used to ride along; they are removed,
 * so there is no longer a parameter through which case context could leak.
 * Do not add one — no dispute IDs, order IDs, amounts, or merchant/cardholder
 * identifiers belong on a cross-domain link.
 */
export function representmentsFightUrl(): string {
  const url = new URL("https://representments.com/how-it-works");
  url.searchParams.set("utm_source", "representments_app");
  url.searchParams.set("utm_medium", "app");
  url.searchParams.set("utm_campaign", "fight-verdict");
  return url.toString();
}

/**
 * The two intelligence systems (renamed 2026-08-30: Ratio → Measure,
 * Dispute → Decide; Fraud became Catch and was folded into Decide on 2026-09-01). The word "Intelligence" stays — the
 * systems are what the marketing site sells — but the names now match the
 * dashboards and the tiers a merchant buys.
 *
 * Outcome Intelligence is retired. Win rates, the bank watchlist and the
 * recovered-value detail moved onto Decide, because they are what the verdict
 * on the next dispute is calculated from. The colour tokens in kit.tsx still
 * carry the old key names (HUE.ratio, --color-pd-ratio); those name a hue, not
 * a product, and are deliberately left alone.
 */
export type RrPillar = "measure" | "decide";

export const RR_PILLARS: Record<RrPillar, { name: string; blurb: string }> = {
  measure: {
    name: "Measure Intelligence",
    // Rewritten 2026-09-06. This read "Your estimated Visa and Mastercard
    // chargeback rates, the distance to each published limit, and a warning
    // before your payouts stop" — an estimate (ruling B3), two brands out of
    // four, a published threshold (ruling B2), and an alert deleted in #639,
    // in one sentence. Nothing renders these blurbs today, which is why no
    // screen test caught it; the next surface that reads RR_PILLARS would
    // have shipped it.
    blurb:
      "Your chargeback rate on each card brand and for your store, worked out " +
      "from your own records, month by month, with the arithmetic shown",
  },
  decide: {
    name: "Decide Intelligence",
    blurb:
      "A recommendation on every dispute — fight, refund, or accept — with " +
      "the reasoning, the evidence that reason code is decided on, and your " +
      "own win rates and Recovered Dollars beside it. The fraud checks live " +
      "here too since 2026-09-01: double-dip detection, card-testing alerts " +
      "and Fraud Prevented in dollars, detect-first — nothing SCORES an order. " +
      "NOT a packet: the " +
      "'Stage evidence packet' control was removed on 2026-08-04 as a dead " +
      "button. Neither marketplace listing describes staging; Fight submits " +
      "the response itself (Stripe app 0.0.9). Do not put staging back into " +
      "copy without it",
  },
};

/**
 * Tier ids are internal ladder rungs (kept stable to avoid schema churn);
 * the PUBLIC names are Measure / Decide / Fight (the `label`), renamed from
 * Monitor / Resolve / Defend on 2026-08-30. Do not read meaning into the id
 * strings — 'premium' is just the top rung.
 */
export type RrTierId = "free" | "standard" | "premium";

/**
 * Launch pricing, founder-approved 2026-10-31 (memory: launch-pricing-2026-10-31).
 * Price is a lookup on (tier, channel, band), never one number per tier:
 *
 *   - Shopify is banded by the merchant's Shopify plan (Basic/Grow/Advanced/Plus).
 *   - Stripe and WooCommerce are banded by the account's average transaction
 *     value (under $100 / $100 to $500 / over $500).
 *
 * Measure is $0 everywhere. Annual is 10x monthly (2 months free). Flat and
 * unlimited, no per-dispute metering. The tier ids are unchanged on purpose:
 * Shopify matches plan names to RR_TIERS[*].label and Stripe matches plan keys,
 * and a mismatch silently downgrades to free (memory: entitlement-rename).
 *
 * This is the only app price table (one price source, founder 2026-11-25). The
 * site, Marlo and the apps display it (rrPriceBands), and every charge is built
 * from it: Shopify through the Billing API (shopify/band-plans.ts), Stripe and
 * Woo inline at Checkout and by code-made Prices (billing/app-charge.ts). No
 * price is hand-set in a dashboard. Every cell is pinned by pricing.test.ts,
 * and one-price-source.test.ts fails if a price is written anywhere else.
 */
export type RrChannel = "shopify" | "stripe" | "woo";
export type ShopifyPlanBand = "basic" | "grow" | "advanced" | "plus";
export type AtvBand = "under_100" | "100_to_500" | "over_500";

export type RrPriceKey =
  | { channel: "shopify"; band: ShopifyPlanBand }
  | { channel: "stripe" | "woo"; band: AtvBand };

type PaidTier = Exclude<RrTierId, "free">;

const SHOPIFY_PRICES_USD: Record<ShopifyPlanBand, Record<PaidTier, number>> = {
  basic: { standard: 19, premium: 49 },
  grow: { standard: 39, premium: 99 },
  advanced: { standard: 79, premium: 199 },
  plus: { standard: 149, premium: 399 },
};

const ATV_PRICES_USD: Record<AtvBand, Record<PaidTier, number>> = {
  under_100: { standard: 19, premium: 49 },
  "100_to_500": { standard: 39, premium: 99 },
  over_500: { standard: 79, premium: 199 },
};

/**
 * The band each channel falls back to when nothing better is known: an
 * unrecognised Shopify plan is Basic, an account with no history is under $100.
 * Consumers that do not yet know the merchant's band pass this explicitly.
 */
export const RR_DEFAULT_BAND = {
  shopify: "basic",
  stripe: "under_100",
  woo: "under_100",
} as const satisfies { shopify: ShopifyPlanBand; stripe: AtvBand; woo: AtvBand };

/** The price key for a channel at its default band. */
export function rrDefaultPriceKey(channel: RrChannel): RrPriceKey {
  return channel === "shopify"
    ? { channel, band: RR_DEFAULT_BAND.shopify }
    : { channel, band: RR_DEFAULT_BAND[channel] };
}

/**
 * The ATV band boundaries, defined once. Both edges are inclusive in the
 * middle band: exactly $100 and exactly $500 are "$100 to $500". No history
 * (null, NaN, zero, negative) is under $100.
 */
export function atvBand(atvUsd: number | null | undefined): AtvBand {
  if (atvUsd == null || !Number.isFinite(atvUsd) || atvUsd < 100) return "under_100";
  if (atvUsd <= 500) return "100_to_500";
  return "over_500";
}

/** Units of each currency per 1 US dollar, for one month (fx-rates.ts). */
export type UsdRates = Readonly<Record<string, number>>;

/**
 * The band for an average order value in the store's own currency. Everyone is
 * charged in dollars; the conversion only chooses the band. Woo and Stripe both
 * come through here. A currency with no usable rate is the default band, so a
 * store is never refused a plan over its currency.
 */
export function atvBandFromLocal(
  atv: number | null | undefined,
  currency: string | null | undefined,
  rates: UsdRates,
): AtvBand {
  if (atv == null || !currency) return atvBand(null);
  const code = currency.trim().toUpperCase();
  if (code === "USD") return atvBand(atv);
  const rate = rates[code];
  if (rate == null || !Number.isFinite(rate) || rate <= 0) return atvBand(null);
  return atvBand(atv / rate);
}

// docs.stripe.com/currencies, read 2026-11-04. UGX and ISK are not here: Stripe
// still represents both with two decimals for backward compatibility.
const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "VND", "VUV", "XAF", "XOF", "XPF"]);
const THREE_DECIMAL = new Set(["BHD", "JOD", "KWD", "OMR", "TND"]);

/** A Stripe amount in minor units, as whole currency units for atvBandFromLocal. */
export function minorToMajor(minor: number, currency: string): number {
  const code = currency.trim().toUpperCase();
  if (ZERO_DECIMAL.has(code)) return minor;
  return THREE_DECIMAL.has(code) ? minor / 1000 : minor / 100;
}

/**
 * Shopify plan names (ShopPlan.publicDisplayName, read on shopify.dev
 * 2026-11-12, plus older API plan keys) to band, each one on purpose.
 * Starter, development, trial (Plus Trial too: no Plus bill yet), staff and
 * legacy Lite stores are Basic (CLAUDE.md §11). A store that cannot take a new
 * plan (SHOPIFY_NO_CHARGE_PLANS) has no band here at all.
 */
const SHOPIFY_PLAN_ALIASES: Record<string, ShopifyPlanBand> = {
  basic: "basic",
  starter: "basic",
  trial: "basic",
  "plus trial": "basic",
  development: "basic",
  partner_test: "basic", // API plan key for a development store
  "staff business": "basic",
  lite: "basic",
  grow: "grow",
  shopify: "grow", // Grow's display name before Shopify renamed it
  professional: "grow", // API plan key for Shopify/Grow
  advanced: "advanced",
  unlimited: "advanced", // API plan key for Advanced
  plus: "plus",
  "shopify plus": "plus",
  shopify_plus: "plus",
};

/**
 * Whether the plan name has a band chosen for it. Retail, Agentic, Agentic
 * Enterprise, Shop Component, Shop Component Plus, Other and any name Shopify
 * adds later have none yet: they price as Basic, and every place that reads or
 * charges a band alerts on them (shopify_plan_unmapped), so none is sold Basic
 * unseen.
 */
export function shopifyPlanMapped(planName: string | null | undefined): boolean {
  const key = (planName ?? "").trim().toLowerCase();
  return Object.hasOwn(SHOPIFY_PLAN_ALIASES, key) || SHOPIFY_NO_CHARGE_PLANS.has(key);
}

// The states of a store that cannot take a new plan live in their own module,
// kept out of this file's merchant-copy scan (vocabulary.test.ts).
export { SHOPIFY_NO_CHARGE_PLANS, shopifyPlanTakesNoCharge } from "./shopify-no-charge-plans";

export function shopifyPlanBand(planName: string | null | undefined): ShopifyPlanBand {
  const key = (planName ?? "").trim().toLowerCase();
  return SHOPIFY_PLAN_ALIASES[key] ?? "basic";
}

/** Monthly price for a tier on a channel and band. Measure is 0. */
export function rrMonthlyPriceUsd(tier: RrTierId, key: RrPriceKey): number {
  if (tier === "free") return 0;
  return key.channel === "shopify"
    ? SHOPIFY_PRICES_USD[key.band][tier]
    : ATV_PRICES_USD[key.band][tier];
}

/**
 * The band names merchants see, on /apps, /pricing, in Marlo and in the apps.
 * Shopify bands are named after the Shopify plan; Stripe and WooCommerce after
 * the average order value.
 */
export const RR_BAND_LABELS: Record<ShopifyPlanBand | AtvBand, string> = {
  basic: "Basic",
  grow: "Grow",
  advanced: "Advanced",
  plus: "Plus",
  under_100: "Under $100",
  "100_to_500": "$100 to $500",
  over_500: "Over $500",
};

const SHOPIFY_BANDS: ShopifyPlanBand[] = ["basic", "grow", "advanced", "plus"];
const ATV_BANDS: AtvBand[] = ["under_100", "100_to_500", "over_500"];

/** The bands of a channel, lowest first. */
export function rrBands(channel: RrChannel): Array<ShopifyPlanBand | AtvBand> {
  return channel === "shopify" ? [...SHOPIFY_BANDS] : [...ATV_BANDS];
}

/** One band as every display shows it: its name and its monthly Decide and Fight prices. */
export type RrPriceBand = { id: ShopifyPlanBand | AtvBand; band: string; decide: number; fight: number };

/** Every band of a channel with its monthly prices, lowest first. The only list the site reads. */
export function rrPriceBands(channel: RrChannel): RrPriceBand[] {
  return rrBands(channel).map((id) => {
    const key = { channel, band: id } as RrPriceKey;
    return { id, band: RR_BAND_LABELS[id], decide: rrMonthlyPriceUsd("standard", key), fight: rrMonthlyPriceUsd("premium", key) };
  });
}

/** Annual price (whole year), 10x monthly. null for Measure, which has no purchase. */
export function rrAnnualPriceUsd(tier: RrTierId, key: RrPriceKey): number | null {
  if (tier === "free") return null;
  return rrMonthlyPriceUsd(tier, key) * 10;
}

export interface RrTierFeatures {
  // Measure Intelligence — the free tier, permanently. All tiers.
  //
  // `runwayForecast` and `freezeAlerts` were removed on 2026-09-06 with the
  // forecast and the threshold alert they gated (operator ruling 2026-09-05).
  // Nothing read them once those went, and a live-looking flag over a deleted
  // feature is how one gets rewired.
  ratioGauge: boolean;
  // Decide Intelligence — the paid core: a recommendation on every dispute
  // plus the recovered-value ledger.
  disputeIntelligence: boolean;
  recoveredValueLedger: boolean;
  // The fraud checks and win rates. Both ship INSIDE Decide rather than
  // behind a fence of their own: handoff guardrail #4 forbids gating price on
  // fraud detection ("a rising tide, not a locked door"), and two of its three
  // checks are Shopify-only, so it cannot carry a price on both channels. The
  // next real fence is the drafted rebuttal, which is Fight.
  fraudIntelligence: boolean;
  outcomeIntelligence: boolean;
}

export interface RrTier {
  id: RrTierId;
  label: string; // public name
  job: string; // the one-line "job" this tier does
  pillars: RrPillar[]; // which systems switch on at this tier
  features: RrTierFeatures;
}

/**
 * Tiers a merchant can actually buy. `premium` (Fight) joined on 2026-09-08, on
 * operator instruction to sell Fight rather than announce it: it is listed on
 * both marketplaces and the site describes it as shipped.
 *
 * Every channel charges a listed tier from this file's price table (Shopify's
 * Billing API, Stripe and Woo Checkout), so no platform plan has to be set up
 * by hand before a tier is sellable. Anything that lists purchasable plans must read SELLABLE_TIERS, never
 * Object.keys(RR_TIERS).
 */
export const SELLABLE_TIERS: RrTierId[] = ["free", "standard", "premium"];

export const RR_TIERS: Record<RrTierId, RrTier> = {
  free: {
    id: "free",
    label: "Measure",
    job: "Know where you stand.",
    pillars: ["measure"],
    features: {
      ratioGauge: true,
      disputeIntelligence: false,
      recoveredValueLedger: false,
      fraudIntelligence: false,
      outcomeIntelligence: false,
    },
  },
  standard: {
    id: "standard",
    label: "Decide",
    job: "Decide every chargeback, and see which ones you win.",
    pillars: ["measure", "decide"],
    features: {
      ratioGauge: true,
      disputeIntelligence: true,
      recoveredValueLedger: true,
      // Guardrail #4: fraud detection is a rising tide, not a locked door.
      fraudIntelligence: true,
      outcomeIntelligence: true,
    },
  },
  premium: {
    id: "premium",
    label: "Fight",
    job: "Have the rebuttal written for you.",
    pillars: ["measure", "decide"],
    features: {
      ratioGauge: true,
      disputeIntelligence: true,
      recoveredValueLedger: true,
      fraudIntelligence: true,
      outcomeIntelligence: true,
    },
  },
};

/**
 * True for the plan nothing sits above: Fight. Decide's feature flags are all
 * on too, but Fight adds the written response, so only Fight has everything
 * and only it is never shown "See plans" (Stripe check 5, m7).
 */
export function hasEveryFeature(tier: RrTierId): boolean {
  return tier === "premium";
}
