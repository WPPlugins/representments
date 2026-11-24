/**
 * A platform's dispute reason, in one spelling.
 *
 * Shopify has two vocabularies for the same enum. Its REST Dispute resource,
 * which the `disputes/create` webhook mirrors, writes `subscription_canceled` and
 * `bank_not_process`. Its GraphQL `ShopifyPaymentsDisputeReason` enum writes
 * `SUBSCRIPTION_CANCELLED` and `BANK_CANNOT_PROCESS`, and adds `NONCOMPLIANT`.
 * Stripe's `dispute.reason` writes `subscription_canceled` and
 * `bank_cannot_process`. Verified 2026-09-13 against shopify.dev (REST Dispute
 * resource; GraphQL enum, API 2026-07) and docs.stripe.com.
 *
 * The admin sync lower-cases the GraphQL value, so a synced subscription dispute
 * arrived as `subscription_cancelled` and missed every table keyed on Stripe's
 * spelling: its Visa 13.2 default, its win prior and its dashboard label.
 *
 * Only two spellings of one member are folded. No reason is ever turned into a
 * different reason; anything else comes back lower-cased and otherwise as sent.
 */

const SAME_MEMBER: Record<string, string> = {
  subscription_cancelled: "subscription_canceled",
  bank_not_process: "bank_cannot_process",
};

export function canonicalPlatformReason(raw: string | null | undefined): string {
  const reason = (raw ?? "").trim().toLowerCase();
  return SAME_MEMBER[reason] ?? reason;
}
