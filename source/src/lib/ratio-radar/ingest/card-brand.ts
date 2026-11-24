import type { CardNetwork } from "@/lib/ratio-radar/payments-core";

/**
 * A platform's card-brand string → our network id.
 *
 * One mapping for both adapters. Shopify's `CardPaymentDetails.company` and
 * Stripe's `card.brand` name the same four brands in different vocabularies —
 * "American Express" against "american_express", "Mastercard" against
 * "mastercard" — and each adapter had grown its own copy. Two copies of a
 * four-way mapping disagree the first time one of them learns a spelling.
 *
 * Anything outside the four monitored networks (Diners, JCB, UnionPay, a
 * non-card method that slips a gateway filter) returns null. Null means "we do
 * not know", never "Visa": a wrong brand moves a dispute between two rates and
 * nothing notices, whereas an unknown is counted and shown as unknown.
 */
export function brandToNetwork(brand: string | null | undefined): CardNetwork | null {
  const b = (brand ?? "").trim().toLowerCase();
  if (b === "visa") return "visa";
  if (b.includes("mastercard") || b === "master card") return "mastercard";
  if (b.includes("american express") || b === "american_express" || b === "amex") return "amex";
  if (b.includes("discover")) return "discover";
  return null;
}

/** A network reason code's shape → its network, for disputes whose card brand is missing. */
export function inferNetwork(networkReasonCode: string | null | undefined): CardNetwork | null {
  const code = (networkReasonCode ?? "").trim().toUpperCase();
  if (!code) return null;
  // Visa codes carry an optional third part: the rulebook's condition 12.6 is
  // reported as two sub-conditions, "12.6.1" and "12.6.2". Matching only two parts dropped every
  // 12.6.1 on the floor — a dropped dispute leaves the ratio numerator, the
  // ledger, the fight list and the deadline queue at once, silently.
  if (/^\d{1,2}\.\d{1,2}(\.\d{1,2})?$/.test(code)) return "visa";
  if (/^48\d{2}$/.test(code) || /^63\d{2}$/.test(code)) return "mastercard";
  // Amex conditions are one letter and two digits across the whole alphabet
  // (F10, C08, P08, A01, M10, R03), not just F and C. Anchoring to [FC] threw
  // away the P- and M-series. This cannot collide with the Discover branch
  // below, which requires TWO leading letters.
  //
  // A bare three-digit alternative used to sit here and was removed on
  // 2026-09-06. It claimed every dotless numeric code for Amex, so a Visa
  // "104" — one dot stripped by a platform, or typed by a merchant — counted
  // silently in the Amex rate. Returning null instead drops the dispute and
  // reports it through unmappedDisputesProblem, which somebody can see; a
  // wrong brand only moves a dispute between two rates and nothing notices.
  if (/^[A-Z]\d{2}$/.test(code)) return "amex";
  if (/^[A-Z]{2}\d{0,2}$/.test(code)) return "discover";
  return null;
}
