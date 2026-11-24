/**
 * The dispute fee each platform charges, per currency, in minor units.
 *
 * Data only, with no import from the Decide engine: the Stage A screens read
 * it, and they ship in the WooCommerce plugin, which must carry none of
 * `methodology-config.ts` (scripts/woo/build-plugin.ts ENGINE). Shopify's rows
 * are therefore a copy of `DISPUTE_FEES_BY_CURRENCY`, and
 * platform-fees.test.ts fails if the two ever differ in a currency or a value.
 * Stripe's row is its dispute countered fee (see STRIPE_COUNTERED).
 * A currency or platform with no verified figure answers null: the screen says
 * nothing about a fee rather than borrowing another country's.
 */
export interface PlatformDisputeFee {
  feeMinor: number;
  currency: string;
  refundedOnWin: boolean;
}

/**
 * WooPayments card dispute fee, from woocommerce.com/document/woopayments/fees/
 * (read 2026-11-13; page modified 2026-11-10): United States $15, United
 * Kingdom £15, Canada $20, Australia $25, euro countries €15. "This fee is
 * refunded to you automatically should you challenge and win the dispute."
 *
 * Keyed by currency, so a store settling in USD reads the US fee. Other
 * WooPayments countries (Poland, Czechia, Hungary, Japan and the rest) are not
 * listed until someone reads them off the page.
 */
const WOOPAYMENTS: Record<string, number> = {
  USD: 1_500,
  GBP: 1_500,
  CAD: 2_000,
  EUR: 1_500,
  AUD: 2_500,
};

/** Shopify Payments' counter fee per payout currency, refunded on a win in
 *  each: the same figures as `DISPUTE_FEES_BY_CURRENCY` (US $15, UK £10,
 *  EU €15, AU A$25, JP ¥1,300, MX MX$200). */
const SHOPIFY_PAYMENTS: Record<string, number> = {
  USD: 1_500,
  GBP: 1_000,
  EUR: 1_500,
  AUD: 2_500,
  JPY: 1_300,
  MXN: 20_000,
};

/**
 * Stripe's dispute countered fee, from support.stripe.com/questions/
 * june-2025-pricing-updates-for-disputes (read 2026-11-13; modified
 * 2026-11-10), linked from docs.stripe.com/disputes/how-disputes-work#dispute-fees:
 * "This new fee will only apply when you counter a dispute and will be
 * returned to you if you win."
 *
 * That is the fee a fight loses when the bank says no, the same meaning as
 * the Shopify and WooPayments rows (charged, refunded on a win). Stripe's
 * separate dispute received fee is charged on every dispute, fought or not,
 * and never returned, so it does not move whether one is worth fighting and
 * is left out. Japan, Mexico and Thailand charge no countered fee: zero, read
 * off the page. Keyed by currency like the others; euro countries are all
 * €20. HUF is left out until its minor unit is checked.
 */
const STRIPE_COUNTERED: Record<string, number> = {
  USD: 1_500,
  AUD: 2_500,
  BGN: 4_000,
  BRL: 5_500,
  CAD: 1_500,
  CHF: 2_000,
  CZK: 55_000,
  DKK: 20_000,
  EUR: 2_000,
  GBP: 2_000,
  HKD: 8_500,
  INR: 100_000,
  JPY: 0,
  MXN: 0,
  MYR: 9_000,
  NOK: 20_000,
  NZD: 2_500,
  PHP: 50_000,
  PLN: 9_000,
  RON: 10_000,
  SEK: 20_000,
  SGD: 1_500,
  THB: 0,
  AED: 6_000,
};

export function platformDisputeFee(
  processor: string,
  currency: string | null | undefined,
): PlatformDisputeFee | null {
  const c = (currency ?? "").trim().toUpperCase();
  if (!c) return null;
  if (processor === "woopayments") {
    const fee = WOOPAYMENTS[c];
    return fee == null ? null : { feeMinor: fee, currency: c, refundedOnWin: true };
  }
  if (processor === "shopify_payments") {
    const fee = SHOPIFY_PAYMENTS[c];
    return fee == null ? null : { feeMinor: fee, currency: c, refundedOnWin: true };
  }
  if (processor === "stripe") {
    const fee = STRIPE_COUNTERED[c];
    return fee == null ? null : { feeMinor: fee, currency: c, refundedOnWin: true };
  }
  return null;
}
