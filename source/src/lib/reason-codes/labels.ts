import { canonicalPlatformReason } from "./platform-reason";

/**
 * Plain-language names for the dispute reason codes the dashboards chart.
 *
 * The engine carries the network's own code ("10.4", "4837"), which is the
 * right key for the data and the wrong label for a merchant who has never
 * read a Visa rulebook. Charts render the words and keep the code beside
 * them, so nothing is lost and nothing needs looking up.
 *
 * Wording is taken from the same network documentation the reason-code pages
 * under content/reason-codes are written from (Visa Core Rules, Mastercard
 * Chargeback Guide, Amex Network Rules, Discover Operating Regulations).
 * A code that is not in this table renders as itself.
 */
const REASON_LABELS: Record<string, string> = {
  // Visa. Every condition in Visa's Dispute Management Guidelines for Visa
  // Merchants (June 2024), section "Dispute Conditions".
  "10.1": "Fraud, counterfeit card",
  "10.2": "Fraud, lost or stolen chip card",
  "10.3": "Fraud, card present",
  "10.4": "Fraud, card not present",
  "10.5": "Fraud flagged by Visa monitoring",
  "11.1": "Card was on a blocked list",
  "11.2": "Payment was declined",
  "11.3": "No authorization",
  "12.1": "Submitted late",
  "12.2": "Wrong transaction type",
  "12.3": "Wrong currency",
  "12.4": "Wrong card number",
  "12.5": "Wrong amount",
  // Condition 12.6 has two halves that make different claims, so each has its
  // own words, and the bare condition names both rather than picking one.
  "12.6": "Charged twice or paid another way",
  "12.6.1": "Charged twice",
  "12.6.2": "Already paid another way",
  "13.1": "Never received it",
  "13.2": "Cancelled subscription",
  "13.3": "Not as described",
  "13.5": "Misrepresentation",
  "13.6": "Refund not processed",
  "13.7": "Cancelled order",
  "12.7": "Invalid transaction data",
  "13.4": "Counterfeit goods",
  "13.8": "Credit to card not accepted",
  "13.9": "Cash not received at an ATM",
  // Mastercard
  "4808": "Authorization problem",
  "4831": "Wrong amount",
  "4834": "Charged twice",
  "4837": "Fraud, no authorization",
  "4842": "Submitted late",
  "4853": "Cardholder dispute",
  "4863": "Does not recognize it",
  // Amex
  C02: "Refund not received",
  C08: "Never received it",
  C28: "Cancelled subscription",
  C31: "Not as described",
  F24: "Fraud, no authorization",
  F29: "Fraud, card not present",
  P08: "Charged twice",
  // Discover
  CD: "Refund not received",
  DP: "Charged twice",
  RG: "Never received it",
  RM: "Not as described",
  UA: "Fraud, card not present",
  UA02: "Fraud, card not present",
  // Stripe word-reasons. Stripe populates the network reason code only for
  // some networks and dispute types; when it is null the adapter stores
  // Stripe's own word, so that word is what a chart has to render. Wording
  // matches the equivalent network code above.
  product_not_received: "Never received it",
  product_unacceptable: "Not as described",
  subscription_canceled: "Cancelled subscription",
  credit_not_processed: "Refund not processed",
  duplicate: "Charged twice",
  fraudulent: "Fraud, card not present",
  unrecognized: "Does not recognize it",
  debit_not_authorized: "No authorization",
  incorrect_account_details: "Wrong account details",
  insufficient_funds: "Insufficient funds",
  bank_cannot_process: "Bank could not process it",
  check_returned: "Cheque returned",
  customer_initiated: "Cardholder dispute",
  general: "Dispute",
  noncompliant: "Rule violation",
};

/** The plain-language name for a reason code, or the code itself when we do
 *  not have one. Never invents a description for an unknown code. */
export function reasonLabel(code: string): string {
  const k = code.trim();
  return (
    REASON_LABELS[k.toUpperCase()] ??
    REASON_LABELS[k] ??
    REASON_LABELS[canonicalPlatformReason(k)] ??
    code
  );
}

// Card-brand codes look like "13.1", "12.6.1", "4853", "C08", "UA02" or "RG";
// Stripe's word reasons ("product_not_received") are not codes.
const NETWORK_CODE = /^(?:\d{2}\.\d(?:\.\d)?|\d{4}|[A-Z]{1,2}\d{0,2})$/;

/** Every card-brand code we can name, with its plain-language name. */
export function networkReasonLabels(): [string, string][] {
  return Object.entries(REASON_LABELS).filter(([code]) => NETWORK_CODE.test(code));
}

/** True when we hold a plain-language name — so a caller can decide whether
 *  showing the raw code alongside adds anything. */
export function hasReasonLabel(code: string): boolean {
  const k = code.trim();
  return (
    k.toUpperCase() in REASON_LABELS ||
    k in REASON_LABELS ||
    canonicalPlatformReason(k) in REASON_LABELS
  );
}
