/**
 * Shopify plan states of a store that cannot take a new plan (review of PR
 * #1155, finding 2). They say nothing about the store's size, so they are no
 * band reading in band-sync and no charge band in billing-api: the charge is
 * refused and alerted, never made at Basic. Lower-case keys. Kept apart from
 * product.ts, whose whole text is scanned as merchant copy.
 */
export const SHOPIFY_NO_CHARGE_PLANS: ReadonlySet<string> = new Set(["paused", "inactive", "frozen", "cancelled", "closed", "fraudulent"]);

export function shopifyPlanTakesNoCharge(planName: string | null | undefined): boolean {
  return SHOPIFY_NO_CHARGE_PLANS.has((planName ?? "").trim().toLowerCase());
}
