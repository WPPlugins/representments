/**
 * payments-core: pure domain types for the Predispute engine.
 *
 * No framework, platform, or database imports anywhere in this directory —
 * it extracts to a workspace package at M6 (ADR 0009). What the engine emits
 * is a calculation over the merchant's own store data, and it carries the
 * provenance of its denominator because the lower rungs of that chain are less
 * precise than the first. METHODOLOGY.md §1.
 */

import type { Ce3Eligibility } from "./ce3";
import type { HarvestFacts } from "./harvest-facts";

/** The card brands a store's settled sales and disputes are counted under. */
export type CardNetwork = "visa" | "mastercard" | "amex" | "discover";

/**
 * How a dispute's card brand was established.
 *
 * `card` = read off the card attached to the disputed payment, which is the
 * answer. `reason_code` = worked out from the shape of the network reason
 * code, which is a guess and can attribute to the wrong brand.
 */
export type NetworkSource = "card" | "reason_code";

/** Fraud-coded vs everything else. Both count toward the rate identically. */
export type DisputeCategory = "fraud" | "non_fraud";

export type DisputeStatus =
  | "inquiry" // pre-chargeback (retrieval/inquiry/early-fraud-warning stage)
  | "open" // chargeback filed, response window open
  | "won"
  | "lost"
  | "accepted" // merchant chose not to respond
  | "refunded"; // refunded at inquiry stage (deflected before chargeback)

/**
 * The dispute states there is still a decision to make about. Everything else
 * has already ended, so a recommendation about it is history, not instruction.
 *
 * This is the set pipeline.ts hands to buildPlaybook on the live path; the
 * persisted reads (read-bundle's reconstructPlaybook, ratios' per-payment
 * verdict) filter to the same set so no surface can show a resolved dispute as
 * open work. Prescription rows outlive the dispute on purpose — the recovered-
 * value ledger attributes outcomes against them — so the filter is what keeps
 * the two apart.
 */
export const ACTIONABLE_DISPUTE_STATUSES: DisputeStatus[] = ["open", "inquiry"];

export interface RrDispute {
  id: string;
  processor: string; // "shopify_payments" | "stripe" | ...
  network: CardNetwork;
  /**
   * Which route answered for `network`: read off the card on the dispute, or
   * inferred from the dispute's network reason code.
   *
   * Removed on 2026-09-06 because it had no column and no reader, and restored
   * here with both (migration `rr_dispute_network_source`, and the Calculations
   * page's brand-source paragraph). Ruling H10 discloses the distinction on the
   * definitions page and nowhere else, so this feeds one count on one screen.
   *
   * The inference is genuinely lossy — 10.4 and 4837 are the same dispute in
   * two vocabularies — which is why the disclosure exists at all. Undefined /
   * null is a third state: the row predates the column, so the route that
   * answered was not recorded. It is NOT "inferred", and no count may treat it
   * as one.
   */
  networkSource?: NetworkSource | null;
  reasonCode: string; // normalized, e.g. "visa-10-4", "mc-4837"
  category: DisputeCategory;
  amountCents: number;
  currency: string; // ratio math is count-based, so mixed currencies are fine
  openedAt: string; // ISO 8601 date
  /**
   * When evidence was submitted, ISO 8601, or null if it has not been.
   *
   * Shopify's `ShopifyPaymentsDispute.evidenceSentOn` — "Returns null if
   * evidence has not yet been sent." This is the ONLY reliable signal that the
   * merchant has already responded. `UNDER_REVIEW` looks like it should mean
   * that, but the Admin API lists the DisputeStatus values with no descriptions
   * at all, so its meaning is not something to assert.
   *
   * It matters because without it the playbook cannot tell "needs your
   * response" from "you already sent it", and prescribes fighting a case the
   * merchant has already fought. Absent on adapters that do not supply it,
   * which is a missing read rather than a claim that nothing was sent.
   */
  evidenceSentOn?: string | null;
  /**
   * When the platform decided a won or lost dispute, as an ISO instant, or
   * null. Shopify's `ShopifyPaymentsDispute.finalizedOn` — "The date when this
   * dispute was resolved. Returns null if the dispute isn't yet resolved." —
   * kept only when it is an instant with an offset. Starts the 30-day
   * customer-detail purge in Atlas, so it is never our clock. Absent on the
   * Stripe adapter, which reads no event time.
   */
  decidedAt?: string | null;
  status: DisputeStatus;
  issuerBin?: string | null;
  issuerName?: string | null;
  /** Platform order id backing this dispute, for evidence lookup (M4b). */
  orderId?: string | null;
  /** Stripe PaymentIntent id (pi_…). A Stripe payment has two identities and
   *  the Dashboard payment-detail viewport may address it by either, so both
   *  are carried and either may be looked up. Null on Shopify. */
  paymentIntentId?: string | null;
  /**
   * Was the disputed sale taken in person (card-present)?
   *
   * NOT read by the rate. The operator ruled on 2026-09-06 that the
   * denominator counts every card sale, so an in-person dispute counts like
   * any other and this flag moves no arithmetic. It is still ingested and
   * persisted because it is a fact about the sale: the dispute view shows it,
   * and the evidence work turns on it.
   *
   * Three states, and the difference still matters to a reader: `true` = in
   * person, `false` = online, `undefined`/`null` = the platform did not say.
   */
  cardPresent?: boolean | null;
  /**
   * Stage 0 facts (migration 20261113184509). Each is null when the platform
   * did not say, never a guess.
   *
   * `platformStatus`: the platform's own status string, exactly as sent
   * (Shopify `NEEDS_RESPONSE`, Stripe and WooPayments `needs_response`), kept
   * beside our mapped `status`.
   */
  platformStatus?: string | null;
  /** Product titles on the disputed order, up to five. Shopify and
   *  WooCommerce only; a Stripe dispute carries none. */
  products?: string[] | null;
  /** When the order was delivered, ISO 8601: the latest delivery, and only
   *  when every shipment on the order has one. Shopify only. */
  deliveredAt?: string | null;
  /** A per-store one-way hash of the platform customer id (ingest/customer-key.ts
   *  or the WooCommerce plugin), for the repeat-customer list. Never a name. */
  customerKey?: string | null;
  /** Shopify Order.test: the dispute is on a test order. Null when unknown or not Shopify. */
  test?: boolean | null;
  /**
   * The platform's evidence-submission deadline, ISO 8601, or null.
   *
   * Shopify `evidenceDueBy`, Stripe `evidence_details.due_by`. Null means the
   * platform did not supply one OR the dispute has no live response window
   * left (won/lost/accepted). Both read as "no countdown to show" — the fight
   * queue must never manufacture a deadline from an absent field.
   */
  evidenceDueBy?: string | null;
  /**
   * The processor's own Visa CE 3.0 eligibility verdict on this dispute.
   *
   * NOT PERSISTED, deliberately. It arrives free on the Stripe dispute-list
   * read and is consumed in the same sync that read it, by the evidence
   * assessment. Nothing downstream of the snapshot needs it, because evidence
   * readiness is not persisted either — `readBundle` sets `evidence: null` on
   * every cached render, so the surfaces that show CE 3.0 already only exist
   * on a live sync. A column here would store a verdict no reader could reach.
   *
   * `fromRow` therefore drops it, which is correct and not an oversight. If
   * evidence readiness is ever persisted, this must be persisted with it —
   * otherwise a cached row would silently present as "no processor verdict"
   * and fall back to Predispute's own reading, which is the precise defect
   * this field was added to remove.
   *
   * Null/absent on Shopify, which publishes no equivalent anywhere.
   */
  ce3?: Ce3Eligibility | null;
  /**
   * The outcome harvest's facts about this chargeback (card country and
   * funding, wallet, case type, 3-D Secure, risk, flags and counts), in the
   * form a kept row may hold: codes, flags and numbers, never a date or an id.
   * Stored on rr_dispute_snapshots.harvest, where the database merges each
   * write into what is stored, so a later push that carries less erases
   * nothing (src/lib/ratio-radar/app-outcomes/harvest.ts).
   */
  harvest?: HarvestFacts | null;
}

/**
 * Settled counts restricted to card-not-present transactions.
 *
 * NOT read by the rate since 2026-09-06 — the denominator is every card sale —
 * and kept because the adapters compute it, the column persists it, and a
 * store's online/in-person mix is something the definitions page and future
 * analysis will want to state.
 *
 * Present means the platform gave a usable in-person/online signal for every
 * settlement in the month. Absent is not zero: zero is a real answer ("this
 * month was entirely in person"), absent is "we do not know".
 */
export interface RrCnpVolume {
  settledCount: number;
  settledCountAllCard?: number;
  byNetwork?: Partial<Record<CardNetwork, number>>;
}

/** Settled-volume aggregate for one calendar month, one processor. */
export interface RrMonthlyVolume {
  month: string; // "2026-06"
  settledCount: number; // settled Shopify Payments card transactions
  settledAmountCents: number;
  /** Per-network settled counts when the platform exposes card brand. */
  byNetwork?: Partial<Record<CardNetwork, number>>;
  /**
   * Settled card transactions across ALL gateways, not just Shopify Payments.
   * Used only as a last-resort denominator when the store has no Shopify
   * Payments settled volume at all (a store not on Shopify Payments, or a
   * review/test store transacting through the test/Bogus gateway). It never
   * displaces `settledCount` when that is non-zero, so a real Shopify Payments
   * merchant's ratio is unchanged. Optional: absent on historical snapshots
   * that predate this field, which correctly falls back to `settledCount`.
   */
  settledCountAllCard?: number;
  /**
   * The same three counts restricted to card-not-present settlements. Nothing
   * divides by them (see RrCnpVolume).
   *
   * Persisted as the `cnp` jsonb column on rr_volume_snapshots (migration
   * 20260729120000), as one value so the split is present or absent as a single
   * fact. A partially filled row would be indistinguishable from a real zero.
   */
  cnp?: RrCnpVolume;
}

export type ProgramId = "visa_vamp" | "mastercard_ecp";

/**
 * Which rung of the denominator chain a rate divided by.
 *
 * `brand_specific` was `network_specific` until 2026-09-06. The rename tracks
 * the ruling that we measure card brands rather than imitate network
 * programmes, and the stored values are renamed with it (migration
 * `rr_ratios_four_brands`) — the two must move together or the read path
 * cannot type its own rows.
 */
export type DenominatorSource =
  | "brand_specific"
  | "all_card_proxy"
  | "all_gateway_proxy";

/**
 * What one persisted rate is a rate OF: a card brand, or the store as a whole.
 *
 * The store row is not a fifth brand and is not decoration. The screens
 * headline the store's own rate — every chargeback over every settled card
 * sale — and a partial brand split makes that a different number from the sum
 * of the brand rows, because the sales the split misses belong in the store
 * denominator and in no brand's. Deriving the trend by adding the brand rows
 * would plot a line that disagrees with the figure printed above it.
 */
export type RatioSubject = CardNetwork | "store";

export interface RatioEstimate {
  /** Renamed from `program` on 2026-09-06: we measure brands, not network
   *  programmes. The stored column is renamed with it. */
  brand: RatioSubject;
  month: string;
  /**
   * The rate, in basis points. Chargebacks over settled sales for the month —
   * one number, with `lowBps` and `highBps` equal to it. See METHODOLOGY.md §1.
   */
  pointBps: number;
  lowBps: number;
  highBps: number;
  numerator: { fraud: number; nonFraud: number };
  denominator: number; // settled transactions used
  denominatorSource: DenominatorSource;
  /**
   * True when the denominator is large enough that the rate is a real signal
   * rather than noise. Below the floor, one dispute swings it by hundreds of
   * basis points, so the screens say "Not enough data to calculate" instead of
   * printing the number. See RELIABLE_MIN_SETTLED_TXNS in brand-rates.ts.
   */
  reliable: boolean;
  assumptions: string[]; // honest-labeling strings, surfaced in UI
}

export interface ThresholdBand {
  id: string; // "vamp_above_standard", "ecp_ecm", ...
  label: string;
  ratioBps: number; // band trigger ratio in basis points
  minDisputeCount?: number; // band also requires a count floor (ECP)
  consequence: string;
  /** One short merchant-facing clause: what crossing this level means for
   * the store. Rendered beside the ratio on dashboard band rows so acquirer-
   * portfolio bands read as the early warnings they are, not jargon. */
  stake: string;
}

export interface ProgramDefinition {
  program: ProgramId;
  version: string; // e.g. "2026-04"
  network: CardNetwork;
  bands: ThresholdBand[];
  methodologyNotes: string[];
  /**
   * false until the operator has checked the numbers against the current
   * network publication; surfaced in METHODOLOGY.md, never in merchant copy.
   */
  operatorVerified: boolean;
}

/*
 * RunwayForecast and RunwayBandForecast stood here and are gone. The
 * projections went on 2026-09-05 and the traffic light that consumed the
 * forecast went on 2026-09-06 with every published band, so the two types had
 * no producer and no consumer left.
 */

export type PrescriptionAction =
  | "fight"
  | "accept"
  | "refund_deflect"
  | "policy"
  /**
   * The platform reimburses this chargeback, so there is nothing at stake and
   * nothing to decide. Distinct from "accept", which means the merchant eats
   * the loss on purpose; here they do not take one.
   */
  | "covered";

/**
 * Whether the platform covers a fraudulent chargeback on this order.
 *
 * Shopify Protect only, and fraud only: a not-received dispute on a protected
 * order is NOT covered, and the verdict must not say it is. Verified on the
 * live Admin schema 2026-08-29 — `Order.shopifyProtect.status` returns PENDING,
 * ACTIVE, INACTIVE, PROTECTED or NOT_PROTECTED, and `.eligibility.status`
 * returns ELIGIBLE, NOT_ELIGIBLE or PENDING, both under `read_orders`.
 */
export interface ProtectRecord {
  orderId: string;
  /** The platform's own status string, unmapped, for display and audit. */
  status: string;
  /** True only for statuses that mean a fraud chargeback is reimbursed. */
  covered: boolean;
}

/** Where a win probability came from, before any evidence adjustment. */
export type WinPriorSource = "rule_library" | "default_table" | "fallback";

export interface WinPrior {
  p: number; // win probability 0..1
  /**
   * "evidence_adjusted" means this dispute's own evidence file moved the
   * number off the reason-code (or ledger-calibrated) prior — see
   * evidence-prior.ts. It is called out rather than folded in because the copy
   * beside the percentage has to say what the percentage is, and "the going
   * rate for this reason code" stops being true the moment evidence is in it.
   */
  source: WinPriorSource | "evidence_adjusted";
  sampleSize?: number;
  /** Set only when source is "evidence_adjusted". */
  evidence?: {
    /** The prior before the evidence file moved it. */
    basePrior: number;
    baseSource: WinPriorSource;
    verdict: "strong" | "partial" | "weak";
    ce3Eligible: boolean;
    /**
     * Whether the CE 3.0 allowance in this number came from the processor's
     * own verdict or from Predispute's reading. Null when the readiness
     * carried no provenance.
     *
     * NOT READ BY ANY SCREEN TODAY. The two allowances are priced differently,
     * so a surface that explains the percentage will need this — but nothing
     * explains the percentage yet, and the merchant-facing provenance they do
     * see comes from `EvidenceReadiness.ce3.source` on the evidence card. Kept
     * because it is written where the pricing decision is made and would
     * otherwise have to be reconstructed; do not describe it as something a
     * merchant can see.
     */
    ce3Source?: "platform" | "inferred" | null;
  };
}

export type WinPriorProvider = (
  network: CardNetwork,
  reasonCode: string,
  issuerName?: string | null,
) => WinPrior;

export interface FeeSchedule {
  /** Fee to respond/counter a dispute (Stripe: $15, refunded on win). */
  counterFeeCents: number;
  counterFeeRefundedOnWin: boolean;
  /** Flat chargeback fee charged regardless of outcome. */
  chargebackFeeCents: number;
  /**
   * Take-rate a platform auto-fighter charges on recovered amounts (e.g.
   * Stripe Smart Disputes 30%) — used to show fight-it-yourself economics.
   */
  platformRecoveryTakePct?: number;
}

export interface DisputePrescription {
  disputeId: string;
  action: PrescriptionAction;
  /**
   * Set when the engine would recommend fighting but a response could not
   * meet the reason code's demands with any answer (fight-blocked.ts): what
   * is missing, in plain words. Not persisted; applied on read.
   */
  blocked?: string[];
  /** Set when the send check could not run on it yet (fight-blockers.ts): no screen calls it Fight. Not persisted. */
  unchecked?: boolean;
  /** Expected value of the recommended action minus the best alternative, cents. */
  evAdvantageCents: number;
  /**
   * The disputed amount, cents — the money actually at stake.
   *
   * Carried alongside the expected value because the two are different
   * numbers and the surfaces kept conflating them. A $1,181 dispute at a 16%
   * win probability has an expected value of $170, and a queue that shows
   * only the second understates the merchant's exposure by most of an order
   * of magnitude: the book read "$2,044" against a far larger real figure,
   * which makes a real problem look like small change.
   */
  amountCents: number;
  winProb?: number;
  /**
   * What produced `winProb`. Persisted alongside it (rr_prescriptions
   * .win_prob_source) because the cached render has no evidence map to consult
   * and would otherwise describe an evidence-adjusted number as a reason-code
   * average.
   */
  winProbSource?: WinPrior["source"];
  /**
   * The chargeback type's average chance before this order's evidence moved
   * it (`WinPrior.evidence.basePrior`). Set only when `winProbSource` is
   * "evidence_adjusted"; otherwise `winProb` already is that average. The
   * app screens label the chance "average for the chargeback type", so they
   * read this, never the adjusted figure. Not persisted: a cached render
   * carries none, and the screen then shows no chance.
   */
  winProbBase?: number;
  rationale: string; // plain-language; merchant-facing copy pass happens at M3
  /**
   * The platform's evidence deadline for this dispute, ISO 8601, or null when
   * the platform gave none. Carried onto the prescription so the queue can
   * order the merchant's day by what runs out first. Never derived: an absent
   * deadline stays absent rather than becoming a guessed window.
   */
  evidenceDueBy?: string | null;
  /**
   * The dispute's own facts, copied from it so a screen can name the case
   * without a second read: card network, the network's reason code, the
   * issuing bank, the stage (inquiry or chargeback) and the date it arrived.
   * Each is absent when the platform did not supply it; never derived.
   */
  network?: CardNetwork;
  reasonCode?: string;
  issuerName?: string | null;
  stage?: DisputeStatus;
  openedAt?: string | null;
  /**
   * The response fee this verdict was priced with, and whether a win returns
   * it. Set on fight verdicts only, so the screen can show the sum that
   * produced `evAdvantageCents` from the engine's own terms.
   */
  responseFeeCents?: number;
  responseFeeRefundedOnWin?: boolean;
}

export interface PolicyRecommendation {
  id: string;
  trigger: string; // what pattern fired it
  recommendation: string;
  affectedDisputeIds: string[];
}

export interface Playbook {
  generatedAt: string;
  fight: DisputePrescription[];
  accept: DisputePrescription[];
  refundDeflect: DisputePrescription[];
  /**
   * Disputes the platform reimburses. Not a decision the merchant has to make,
   * so they are kept out of fight/accept/refund rather than ranked among them.
   */
  covered: DisputePrescription[];
  policies: PolicyRecommendation[];
  assumptions: string[];
}
