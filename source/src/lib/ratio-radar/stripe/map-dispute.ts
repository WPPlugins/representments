/**
 * Stripe's dispute object mapped to the engine's, with no network or server
 * code in its imports. The WooCommerce plugin bundles this file into the
 * browser, so it must stay free of anything that reads keys or calls a platform;
 * ingest.ts re-exports it for the Stripe adapter's callers.
 */
import { brandToNetwork, inferNetwork } from "@/lib/ratio-radar/ingest/card-brand";
import type { CardNetwork, DisputeCategory, DisputeStatus, EvidenceSignals, RrDispute } from "@/lib/ratio-radar/payments-core";
import type { HarvestFacts, KeptEvidence } from "@/lib/ratio-radar/payments-core/harvest-facts";
import { readCe3Eligibility } from "./ce3-eligibility";
import { localDay, normalizeTimeZone } from "../store-zone";

export type RawCard = {
  brand?: string | null;
  network_reason_code?: string | null;
  /** chargeback | inquiry | compliance | block | resolution. Stays
   *  `chargeback` through an appeal; the status says appeal. */
  case_type?: string | null;
} | null;

export type RawDispute = {
  id?: string | null;
  amount?: number | null;
  currency?: string | null;
  reason?: string | null;
  status?: string | null;
  created?: number | null;
  /** Stripe review and sandbox installs use test mode; a test dispute still
   *  gets a letter, watermarked. See `test` below. */
  livemode?: boolean | null;
  /** Expanded to the charge object so the in-person check below can run. */
  charge?: string | {
    id?: string | null;
    amount?: number | null;
    amount_refunded?: number | null;
    /** Stripe's own risk read on the payment (outcome harvest). */
    outcome?: {
      network_status?: string | null;
      risk_level?: string | null;
      risk_score?: number | null;
      rule?: string | { id?: string | null } | null;
    } | null;
    payment_method_details?: RawPmd;
    /** The Stripe customer on the charge, an id string unless expanded. Read
     *  only to derive the hashed customer key in ingest.ts, never stored. */
    customer?: string | { id?: string | null } | null;
  } | null;
  /** The dispute's OTHER identity. Stripe's payment-detail viewport addresses a
   *  payment by either this or the charge, so both are stored. */
  payment_intent?: string | { id?: string | null } | null;
  payment_method_details?: { card?: RawCard } | null;
  is_charge_refundable?: boolean | null;
  /** Stripe's deadline lives on a sub-object, in UNIX SECONDS, not on the
   * dispute root and not in ISO. */
  evidence_details?: {
    due_by?: number | null;
    /** automatic | manual | not_submitted | ... */
    submission_method?: string | null;
    // Stripe's own Visa CE 3.0 verdict, read off whatever the list response
    // carries. NOT VERIFIED against a live list call: the published list and
    // retrieve samples both omit these fields, and the samples are trimmed, so
    // whether the list expands them is unknown. That question is not load
    // bearing here — a response without them reads as null (see
    // `readCe3Eligibility`), which falls back to Predispute's own reading and
    // labels it inferred, rather than suppressing the remedy. Confirming it
    // needs a live list call on an account holding a CE 3.0 dispute (test card
    // 4000000404000038).
    enhanced_eligibility?: {
      visa_compelling_evidence_3?: {
        status?: string | null;
        required_actions?: string[] | null;
      } | null;
    } | null;
  } | null;
  enhanced_eligibility_types?: string[] | null;
};

export type RawPmd = {
  type?: string | null;
  card?: {
    brand?: string | null;
    country?: string | null;
    funding?: string | null;
    regulated_status?: string | null;
    /** Read only to count earlier chargebacks on the same card; never kept. */
    fingerprint?: string | null;
    wallet?: { type?: string | null } | null;
    network_token?: { used?: boolean | null } | null;
    three_d_secure?: { result?: string | null; electronic_commerce_indicator?: string | null } | null;
    stored_credential_usage?: string | null;
    transaction_link_id?: string | null;
    /** In Stripe's SDK types but "for internal use only"; null today. Read
     *  when present so the bank appears the day Stripe turns them on. */
    iin?: string | null;
    issuer?: string | null;
  } | null;
  // The issuing bank, by NAME, on the two card-present rails. Stripe exposes
  // it nowhere else — a card-not-present charge has no issuer and no BIN.
  card_present?: { issuer?: string | null } | null;
  interac_present?: { issuer?: string | null } | null;
} | null;

export type RawCharge = {
  status?: string | null;
  paid?: boolean | null;
  captured?: boolean | null;
  payment_method_details?: RawPmd;
};

/**
 * Stripe payment-method types that mean the card was physically present.
 * `payment_method_details.type` names the sub-hash that is populated, so an
 * in-person charge carries `card_present` (or `interac_present` in Canada) and
 * leaves `card` null. Verified against docs.stripe.com/api on 2026-07-29.
 */
const CARD_PRESENT_TYPES = new Set(["card_present", "interac_present"]);

/**
 * Was this charge taken in person? Returns null when the payment method is
 * unreadable — a dispute whose charge was not expanded, say — because unknown
 * and online are different answers and VAMP counts the unknowns.
 */
/** The issuing bank's name, which lives only on the card-present rails. Null on
 *  every card-not-present charge — Stripe simply does not carry it there, so
 *  this returns null rather than guessing from brand or country. */
export function chargeIssuerName(pmd: RawPmd | undefined): string | null {
  const name = (pmd?.card_present?.issuer ?? pmd?.interac_present?.issuer ?? pmd?.card?.issuer ?? "").trim();
  return name.length > 0 ? name : null;
}

export function chargeCardPresent(pmd: RawPmd | undefined): boolean | null {
  const type = (pmd?.type ?? "").trim().toLowerCase();
  if (!type) return null;
  return CARD_PRESENT_TYPES.has(type);
}

// Fraud-coded Stripe dispute reasons (TC40). Everything else is non-fraud
// (TC15). Mirrors the Shopify set — the two enums are near-identical because
// Shopify Payments runs on Stripe.
const FRAUD_REASONS = new Set(["fraudulent", "unrecognized"]);



/** Stripe dispute status → engine status. The `warning_*` family is the early
 * (inquiry / early-fraud-warning) stage; `needs_response`/`under_review` is the
 * live chargeback window; `prevented` is a deflected dispute Stripe stopped
 * before it became a formal chargeback. */
export function mapStatus(status: string | null | undefined): DisputeStatus {
  const s = (status ?? "").toLowerCase();
  if (s === "won") return "won";
  if (s === "lost") return "lost";
  // `prevented` = Stripe deflected the dispute before it became a chargeback,
  // and Stripe excludes it from the dispute rate — so it belongs in the
  // engine's deflected bucket (`refunded`, dropped from the chargeback
  // numerator), NOT `open`, which would inflate the rate.
  if (s === "prevented") return "refunded";

  // The inquiry family is tested before any refund status, matching the
  // Shopify adapter after the ordering fix of 2026-09-06: a refund is an
  // independent process and does not withdraw a chargeback the network has
  // already recorded, so only the FILING STAGE decides whether a case counts.
  //
  // Here the ordering is defensive rather than corrective. Stripe's status is
  // one string, so `warning_*` and the refund statuses are disjoint and no
  // dispute could ever have matched both — unlike Shopify, where `type` and
  // `status` are separate fields and a CHARGEBACK could carry
  // CHARGE_REFUNDED. Nothing on Stripe changes behaviour.
  if (s.startsWith("warning_")) return "inquiry";

  // `charge_refunded` is a legacy status Stripe removed; the mock corpus never
  // contained it and the live API does not emit it. It carried no signal about
  // whether the dispute had been filed, so a replayed old object stays in the
  // deflected bucket rather than being guessed into the numerator. If Stripe
  // ever emits a status that means "filed, then refunded", it belongs with
  // Shopify's CHARGE_REFUNDED as `accepted`.
  if (s === "charge_refunded") return "refunded";
  return "open"; // needs_response / under_review and any unknown live state
}

/** The Stripe customer id on an expanded charge, or null (a guest charge, or a
 *  bare charge-id string that carries no customer). */
export function chargeCustomerId(charge: RawDispute["charge"]): string | null {
  if (!charge || typeof charge !== "object") return null;
  const c = charge.customer;
  if (typeof c === "string") return c.trim() || null;
  return c?.id?.trim() || null;
}

function chargeIdOf(charge: RawDispute["charge"]): string | null {
  if (typeof charge === "string") return charge.trim() || null;
  if (charge && typeof charge === "object") return charge.id?.trim() || null;
  return null;
}

/** Same shape as chargeIdOf: Stripe returns an id string, or the expanded
 *  object when the caller asked for it. */
function paymentIntentIdOf(pi: RawDispute["payment_intent"]): string | null {
  if (typeof pi === "string") return pi.trim() || null;
  if (pi && typeof pi === "object") return pi.id?.trim() || null;
  return null;
}

export function mapDispute(raw: RawDispute, opts: { timeZone?: string } = {}): RrDispute | null {
  const card = raw.payment_method_details?.card ?? null;
  const fromCard = brandToNetwork(card?.brand);
  const network = fromCard ?? inferNetwork(card?.network_reason_code);
  const id = (raw.id ?? "").trim();
  if (!id || !network) return null;

  const reason = (raw.reason ?? "").toLowerCase();
  const category: DisputeCategory = FRAUD_REASONS.has(reason) ? "fraud" : "non_fraud";
  const currency = (raw.currency ?? "usd").toUpperCase();
  // The calendar day it opened. The Stripe app passes no zone and keeps the
  // UTC day (map-dispute.pin.test.ts); WooCommerce passes the store's zone, so
  // the date matches the store's own calendar (Marlo Stage 0).
  const openedAt =
    typeof raw.created === "number"
      ? localDay(raw.created * 1000, normalizeTimeZone(opts.timeZone))
      : "";

  return {
    id,
    processor: "stripe",
    network,
    // As on Shopify: the card is the answer and the reason code is a guess, so
    // which route answered is recorded at ingestion and persisted. The
    // Calculations page counts the guesses (ruling H10).
    networkSource: fromCard ? "card" : "reason_code",
    reasonCode: card?.network_reason_code?.trim() || reason || "unknown",
    category,
    // Stripe amounts are already in the currency's minor unit — stored as-is.
    amountCents: typeof raw.amount === "number" ? raw.amount : 0,
    currency,
    openedAt,
    status: mapStatus(raw.status),
    orderId: chargeIdOf(raw.charge),
    // The dispute carries both identities. Storing only the charge is what
    // made the payment-detail panel find nothing for pi_-keyed payments.
    paymentIntentId: paymentIntentIdOf(raw.payment_intent),
    // Stripe exposes no BIN to apps today. `card.iin` is read only when Stripe
    // sends it, and only as 6 to 8 digits; never fabricated.
    issuerBin: chargeIin(raw.charge),
    // The bank BY NAME, which Stripe does give on card-present rails. It
    // arrives here directly rather than through BIN lookup, so
    // `resolveIssuerNames` (which only fills when a BIN is present and the
    // name is not) leaves it alone. Card-not-present charges stay unnamed:
    // that half of the gap is permanent and no permission opens it.
    issuerName:
      raw.charge && typeof raw.charge === "object"
        ? chargeIssuerName(raw.charge.payment_method_details)
        : null,
    // Only the expanded charge can answer this; a bare charge-id string leaves
    // it null (unknown), which VAMP counts rather than drops.
    cardPresent:
      raw.charge && typeof raw.charge === "object"
        ? chargeCardPresent(raw.charge.payment_method_details)
        : null,
    // Unix SECONDS → ISO. `typeof === "number"` rather than a truthiness
    // check: 0 is not a real deadline, but neither is it a reason to reach
    // for `undefined` semantics — anything non-numeric is simply absent.
    evidenceDueBy:
      typeof raw.evidence_details?.due_by === "number"
        ? new Date(raw.evidence_details.due_by * 1000).toISOString()
        : null,
    // Stripe decides CE 3.0 eligibility itself, against Visa's real criteria —
    // reason code 10.4, two priors on the SAME payment method dated 120-364
    // days back, two matching evidence elements across all three. Predispute
    // used to infer the same judgment from a prior-charge count that filtered
    // on none of that, and told merchants they had the remedy on the strength
    // of it. The real answer was in this response the whole time.
    //
    // Read unconditionally, including on a Mastercard dispute: `not_offered`
    // is the answer there, and it is a better answer than the guess.
    ce3: readCe3Eligibility(raw),
    // Stripe review and sandbox installs use test mode; a test dispute still
    // gets a letter, watermarked (see `is_test` in db/snapshots.ts and
    // `isTestStripeDispute`). `livemode` is Stripe's own field; `test` is its
    // inverse. Absent (not a boolean) reads as unknown, never as false.
    test: typeof raw.livemode === "boolean" ? !raw.livemode : null,
    // Stage 0. Stripe's status exactly as sent, beside the mapped one. A
    // Stripe dispute carries no product and no delivery, so both stay null;
    // the customer key is added server-side in ingest.ts (this file is
    // bundled into the browser, so it hashes nothing).
    platformStatus: raw.status?.trim() || null,
    products: null,
    deliveredAt: null,
    harvest: stripeHarvest(raw, card),
  };
}

function chargeIin(charge: RawDispute["charge"]): string | null {
  if (!charge || typeof charge !== "object") return null;
  const iin = (charge.payment_method_details?.card?.iin ?? "").trim();
  return /^\d{6,8}$/.test(iin) ? iin : null;
}

const token = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim().toLowerCase();
  return t.length > 0 ? t : null;
};

/**
 * The outcome harvest's Stripe facts (plan Task 4), in kept form: codes, flags
 * and scores, never an id, a fingerprint or a date. A charge that was not
 * expanded gives nothing, rather than a guess.
 */
export function stripeHarvest(raw: RawDispute, card: RawCard): HarvestFacts | null {
  const out: HarvestFacts = {};
  const ev: KeptEvidence = {};
  const put = <K extends keyof HarvestFacts>(k: K, v: HarvestFacts[K] | null | undefined) => {
    if (v !== null && v !== undefined) out[k] = v;
  };
  put("caseType", token(card?.case_type));
  put("submissionMethod", token(raw.evidence_details?.submission_method));
  put("cardBrand", token(card?.brand));
  if (typeof raw.is_charge_refundable === "boolean") ev.charge_refundable = raw.is_charge_refundable;

  const ch = raw.charge && typeof raw.charge === "object" ? raw.charge : null;
  const c = ch?.payment_method_details?.card ?? null;
  if (ch) {
    const country = (c?.country ?? "").trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(country)) out.cardCountry = country;
    put("cardFunding", token(c?.funding));
    put("regulatedStatus", token(c?.regulated_status));
    put("wallet", token(c?.wallet?.type));
    put("threeDSecure", token(c?.three_d_secure?.result));
    put("riskLevel", token(ch.outcome?.risk_level));
    const score = ch.outcome?.risk_score;
    if (typeof score === "number" && Number.isFinite(score)) out.riskScore = score;

    if (typeof ch.amount_refunded === "number" && typeof ch.amount === "number") {
      ev.partial_refund = ch.amount_refunded > 0 && ch.amount_refunded < ch.amount;
    }
    if (typeof c?.network_token?.used === "boolean") ev.network_token = c.network_token.used;
    const eci = Number.parseInt((c?.three_d_secure?.electronic_commerce_indicator ?? "").trim(), 10);
    if (Number.isFinite(eci) && eci >= 0 && eci <= 9) ev.eci = eci;
    if (c && "stored_credential_usage" in c) ev.stored_credential = !!token(c.stored_credential_usage);
    if (c && "transaction_link_id" in c) ev.transaction_linked = !!(c.transaction_link_id ?? "").trim();
    const net = token(ch.outcome?.network_status);
    if (net) ev.approved_by_network = net === "approved_by_network";
    if (ch.outcome && "rule" in ch.outcome) {
      const rule = ch.outcome.rule;
      ev.radar_rule_matched = typeof rule === "string" ? rule.trim().length > 0 : !!rule?.id;
    }
  }
  if (Object.keys(ev).length > 0) out.evidence = ev;
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * Earlier chargebacks on the same card, per dispute id, counted from the card
 * fingerprint across the disputes read. Only the count leaves this function;
 * the fingerprint does not. A dispute whose charge was not expanded, or has no
 * fingerprint, is left out rather than counted as zero.
 */
export function priorChargebacksOnCard(raws: RawDispute[]): Map<string, number> {
  const byCard = new Map<string, { id: string; created: number }[]>();
  for (const r of raws) {
    const id = (r.id ?? "").trim();
    const ch = r.charge && typeof r.charge === "object" ? r.charge : null;
    const fp = (ch?.payment_method_details?.card?.fingerprint ?? "").trim();
    if (!id || !fp || typeof r.created !== "number") continue;
    const list = byCard.get(fp) ?? [];
    list.push({ id, created: r.created });
    byCard.set(fp, list);
  }
  const out = new Map<string, number>();
  for (const list of byCard.values()) {
    for (const d of list) out.set(d.id, list.filter((o) => o.created < d.created).length);
  }
  return out;
}
