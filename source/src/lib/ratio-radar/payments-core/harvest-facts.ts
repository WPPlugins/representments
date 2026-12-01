/**
 * The outcome harvest's facts about one chargeback, in the form a kept row may
 * hold (src/lib/ratio-radar/app-outcomes/harvest.ts). Pure: no imports.
 *
 * The evidence keys must match rr_harvest_evidence_ok in
 * supabase/migrations/20261128120000_outcome_harvest.sql. Booleans are flags;
 * numbers are counts or scores. Never a date, an id or text.
 */
export const EVIDENCE_BOOLEANS = [
  "delivery_confirmed",
  "has_tracking",
  "avs_match",
  "cvv_match",
  "ip_match",
  "billing_shipping_match",
  "is_digital",
  "has_usage_log",
  "has_customer_comms",
  "ce3_eligible",
  "network_token",
  "charge_refundable",
  "partial_refund",
  "stored_credential",
  "transaction_linked",
  "radar_rule_matched",
  "approved_by_network",
  "smart_disputes_filed",
] as const;

export const EVIDENCE_NUMBERS = [
  "prior_undisputed_transactions",
  "risk_score",
  "customer_order_count",
  "prior_chargebacks_on_card",
  "days_filed_before_due",
  "eci",
] as const;

/**
 * The facts about the customer behind a chargeback, which a Shopify
 * customers/redact clears from an installed store's snapshot and outcome row.
 * Must match rr_strip_customer_facts in
 * supabase/migrations/20261128120000_outcome_harvest.sql.
 */
export const CUSTOMER_FACT_EVIDENCE = [
  "customer_order_count",
  "prior_undisputed_transactions",
  "ce3_eligible",
  "avs_match",
  "cvv_match",
  "ip_match",
  "billing_shipping_match",
  "delivery_confirmed",
  "has_tracking",
  "has_customer_comms",
  "prior_chargebacks_on_card",
  "risk_score",
] as const;
/** The HarvestFacts keys among them; on an outcome row, `carrier` and `risk_level`. */
export const CUSTOMER_FACT_HARVEST = ["carrier", "riskLevel", "riskScore"] as const;

export type KeptEvidence = Partial<
  Record<(typeof EVIDENCE_BOOLEANS)[number], boolean> & Record<(typeof EVIDENCE_NUMBERS)[number], number>
>;

export interface HarvestFacts {
  cardCountry?: string | null; // ISO 3166 alpha-2
  cardFunding?: string | null; // credit | debit | prepaid | unknown
  cardBrand?: string | null;
  regulatedStatus?: string | null; // regulated | unregulated
  wallet?: string | null; // apple_pay, google_pay, ...
  caseType?: string | null; // Stripe: chargeback | inquiry | compliance | block | resolution
  threeDSecure?: string | null; // authenticated | attempted | failed | not_supported | ...
  riskLevel?: string | null; // normal | elevated | highest (Stripe) / low | medium | high (Shopify)
  riskScore?: number | null;
  efwType?: string | null;
  orderChannel?: string | null;
  carrier?: string | null;
  submissionMethod?: string | null;
  /** Flags and counts in kept form. */
  evidence?: KeptEvidence | null;
}
