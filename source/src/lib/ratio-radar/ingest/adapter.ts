import type {
  EvidenceSignals,
  OrderForDetection,
  ProtectRecord,
  ReturnRecord,
  RrDispute,
  RrMonthlyVolume,
} from "@/lib/ratio-radar/payments-core";

/**
 * The seam between platform APIs and the engine. M3 implements it for
 * Shopify Payments, M4 for Stripe, M5 adds the optional second-processor
 * connect — all returning payments-core domain types so the engine and the
 * db layer never see platform payloads (data minimization, ADR 0009).
 */
export interface DisputeIngestionAdapter {
  /** Processor identifier stored on snapshots, e.g. "shopify_payments". */
  processor: string;
  /**
   * Can this platform name the card's issuing bank behind a dispute?
   *
   * Shopify can, once the Protected Customer Data request clears and it returns
   * the card BIN, so the bank watchlist there is a "waiting on access, then
   * waiting on volume" state that resolves.
   *
   * Stripe is not a flat no, and this comment used to say it was. Verified
   * against docs.stripe.com/api/charges/object on 2026-08-29:
   * `payment_method_details.card` carries brand, checks, country, exp_month,
   * exp_year, fingerprint, funding, installments, last4, mandate, network,
   * three_d_secure and wallet, and **no BIN/IIN and no issuer**. So for a
   * card-not-present charge the gap is real and permanent, and `issuerBin` is
   * always null on every Stripe rail. But the two card-present rails carry the
   * bank BY NAME — `card_present.issuer` and `interac_present.issuer` — and the
   * Stripe adapter reads them, which is why it reports this flag as an
   * OBSERVATION over the sync rather than as a constant. Confirmed on live
   * data: 43 of 43 real Stripe disputes in prod resolve to no bank, which is
   * what a card-not-present book looks like.
   *
   * None of that is a blocked read, so it does not appear on `readProblems()`;
   * the flag carries it instead, and the watchlist and the Defend pitch branch
   * on it rather than promising a panel that cannot populate. Absent means
   * available (true).
   */
  bankIdentityAvailable?: boolean;
  /**
   * Can this platform ever tell us the IP an order was placed from?
   *
   * The card-testing detector groups orders on the customer id and the client
   * IP. Shopify supplies `Order.clientIp` (Protected Customer Data, so it is a
   * wait rather than a gap). Stripe does not: verified against
   * docs.stripe.com/api/charges/object, the Charge object carries no IP at any
   * level, so `clientIp` is always null and the detector groups on the customer
   * alone. Radar's Review object does carry `ip_address`, but a review exists
   * only for charges Radar opened one on, so it cannot restore grouping.
   *
   * Sibling of `bankIdentityAvailable` and used the same way: the panel copy
   * branches on it rather than describing a check the account cannot run.
   * Absent means available (true).
   */
  ipIdentityAvailable?: boolean;
  /** All disputes visible to the connected account, optionally bounded. */
  fetchDisputes(sinceIso?: string): Promise<RrDispute[]>;
  /** Settled-volume aggregates for the requested 'YYYY-MM' months. */
  fetchMonthlyVolumes(months: string[]): Promise<RrMonthlyVolume[]>;
  /**
   * Evidence-readiness signals for one disputed order (Dispute Intelligence,
   * paid tiers). Optional: one platform read per call, so the pipeline caps
   * how many fight cases it assesses per sync. Returns null when the order
   * cannot be read (deleted, permission, transient error) — the fight card
   * then falls back to the on-demand check.
   *
   * `dispute` is the row the signals are for, passed so an adapter can use
   * what the dispute already carries instead of paying for a second read. The
   * Stripe adapter reads its CE 3.0 verdict from it; adapters that need
   * nothing from the dispute ignore the argument.
   */
  fetchEvidenceSignals?(
    orderId: string,
    dispute?: RrDispute,
  ): Promise<EvidenceSignals | null>;
  /**
   * True when `fetchEvidenceSignals` is answered from data the adapter already
   * holds, with no platform round trip.
   *
   * The pipeline caps evidence reads because on Shopify and Stripe each one is
   * an order fetch and a large fight list would stall the sync. That cap is a
   * budget for platform calls, not for arithmetic, and it now costs the
   * merchant something real: readiness moves the win probability, so a dispute
   * past the cap is priced on its reason code alone. An adapter that pays
   * nothing per call says so here and is assessed in full. Absent means the
   * reads cost a platform call (false).
   */
  evidenceReadsAreLocal?: boolean;
  /**
   * Return records for the given (disputed) orders — the double-dip
   * detection input (Fraud Intelligence, Defend). Optional; one batched
   * platform read for the whole list.
   */
  fetchReturnsForOrders?(orderIds: string[]): Promise<ReturnRecord[]>;
  /**
   * Does the platform reimburse the merchant for a fraudulent chargeback on
   * this order?
   *
   * Shopify only (Shopify Protect). Stripe has no equivalent, so its adapter
   * omits this, the pipeline skips it, and the bundle field stays null — which
   * the verdict engine reads as "unknown", never "not covered".
   *
   * One batched read over the disputed order ids.
   */
  fetchProtectStatus?(orderIds: string[]): Promise<ProtectRecord[]>;
  /**
   * Can this platform ever say whether a chargeback is reimbursed? True on
   * Shopify, false on Stripe. Copy branches on it rather than describing cover
   * that cannot exist on the account. Absent means available (true).
   */
  protectAvailable?: boolean;
  /**
   * Recent orders with detection-layer fields (platform risk, velocity keys,
   * cancelled-as-fraud) — Fraud Intelligence, Defend. Read-only.
   */
  fetchOrdersForDetection?(sinceIso: string): Promise<OrderForDetection[]>;
  /**
   * Problems observed during this adapter's reads (fail-soft). Drained by the
   * pipeline after a sync and surfaced on the operator health page. An empty
   * array means every read came back whole.
   */
  readProblems?(): ReadProblem[];
  /**
   * What this adapter's volume read saw, or null when it has not run. Drained
   * by the pipeline alongside `readProblems()`, and for the same reason: the
   * engine has to tell "no sales" apart from "sales we could not read" before
   * it decides which empty state the merchant is shown, and only the adapter
   * watched the orders go past.
   */
  volumeCensus?(): VolumeCensus | null;
}

/**
 * A read that did not come back whole.
 *
 * `degraded` — the platform returned usable data but withheld some fields
 * (Shopify does this for Protected Customer Data we are not approved for:
 * HTTP 200, the field is null, an entry lands in the `errors` array). The
 * panel that needs those fields degrades; everything else is fine.
 *
 * `failed` — no usable data came back at all.
 */
export interface ReadProblem {
  /** Which read: "disputes" | "volumes" | "detection" | "returns" | … */
  read: string;
  status: "degraded" | "failed";
  /** The platform's own message, truncated. Operator-facing. */
  detail: string;
  /** Field paths the platform withheld, e.g. ["orders.nodes.clientIp"]. */
  fields: string[];
}

/**
 * The read name under which an adapter reports disputes it could not map.
 *
 * A dispute whose card network cannot be resolved is discarded at ingest, and
 * a discarded dispute leaves the ratio numerator, the recovered-value ledger,
 * the fight list, the playbook and the deadline queue at once. Both adapters
 * used to discard silently: no counter, no log, no health row. PR #518 found
 * two Visa/Amex reason codes being dropped that way and fixed the two codes;
 * it could not fix the class, because nothing observed the class.
 *
 * Reported under its own read name rather than folded into "disputes" for two
 * reasons. The disputes read itself succeeded — this is a mapping gap, not a
 * withheld field — and `computeDataAccess` keys the bank-identity flag on
 * problems whose read is "disputes", so borrowing that name would make an
 * unrecognised reason code look like a withheld BIN.
 *
 * The name must also appear in `KNOWN_READS` (db/read-health.ts) or the
 * problem is filtered out before it reaches the health table.
 */
export const UNMAPPED_DISPUTES_READ = "disputes_unmapped";

/**
 * Build the report for disputes dropped during this sync, or null when none
 * were. `labels` are the identifiers that could not be resolved — a network
 * reason code on Shopify, a card brand on Stripe — which is what tells the
 * operator which code to add rather than only that something went missing.
 *
 * Deduplicated and capped: this is a diagnosis, not a log, and the field list
 * is persisted on every sync.
 */
export function unmappedDisputesProblem(labels: string[]): ReadProblem | null {
  if (labels.length === 0) return null;
  const fields = [...new Set(labels.filter((l) => l.trim().length > 0))].slice(0, 20);
  return {
    read: UNMAPPED_DISPUTES_READ,
    status: "degraded",
    detail:
      `${labels.length} dispute(s) dropped at ingest: the card network could ` +
      `not be resolved, so they are absent from the ratio, the ledger, the ` +
      `fight list and the deadline queue`,
    fields,
  };
}

/**
 * The read name under which an adapter reports a volume window that published
 * no month at all.
 *
 * `fetchMonthlyVolumes` drops a month whose settlements carry no card brand it
 * can name, which is correct — a month with nothing countable cannot produce a
 * rate. Until 2026-09-07 it dropped them in silence, and that is what put The
 * Saint Monday Hair in front of an empty workspace with nine `ok` health rows
 * behind it. A store with no sales and a store whose sales we cannot read
 * produced byte-identical output on every surface either party could see.
 *
 * Recorded `degraded` in BOTH cases, deliberately. `readHealthProblems` lists
 * only degraded and failed rows, so an `ok` row would be invisible on the
 * operator health page, and the operator ruled out a new console surface on
 * 2026-09-07. A brand-new store therefore shows one amber row saying it has no
 * sales yet, which is not a fault and says so in its own detail. That is the
 * accepted price of keeping both causes where the operator already looks.
 *
 * The name must also appear in `KNOWN_READS` (db/read-health.ts) or the
 * problem is filtered out before it reaches the health table.
 */
export const UNPUBLISHED_VOLUME_READ = "volumes_unpublished";

/**
 * What one volume read actually saw, across the whole window it was asked for.
 *
 * This exists because the counters that decide whether a month is published
 * answer only "how many card settlements", and zero has two causes. Recording
 * the scan itself is what lets the two be told apart later without reaching
 * for the merchant's access token — which was the only route to an answer
 * before, and is not an acceptable operational procedure.
 */
export interface VolumeCensus {
  /** The 'YYYY-MM' months requested, in the order they were read. */
  months: string[];
  ordersScanned: number;
  /** Successful SALE/CAPTURE transactions seen, on any gateway. */
  settlements: number;
  /** Of those, the ones a card network could be read from. */
  countable: number;
  /**
   * What the uncountable settlements presented instead: the platform's card
   * brand string when it gave one (a real card we do not map — Maestro, JCB,
   * Cartes Bancaires), otherwise the payment method or the payment-details
   * type (Shop Pay Installments, PayPal, a local method, a third-party
   * gateway). This is the field that says WHICH gap, not merely that there is
   * one.
   */
  labels: string[];
  /** Months that made it into the returned array. */
  monthsPublished: number;
  /**
   * What `ordersScanned` counts on this platform, for the operator-facing
   * sentence. Shopify scans orders; Stripe has none and scans charges.
   * Defaults to "orders" when a platform does not say.
   */
  unit?: string;
}

/**
 * Build the report for a window that published nothing, or null when at least
 * one month came through.
 *
 * `fields` carries the labels rather than withheld field paths, the same way
 * `unmappedDisputesProblem` carries unresolved reason codes. Nothing was
 * withheld here; what is missing is a brand we can name, and the operator
 * needs to see which one.
 */
export function volumesUnpublishedProblem(c: VolumeCensus): ReadProblem | null {
  if (c.monthsPublished > 0) return null;
  const window =
    c.months.length > 0 ? `${c.months[c.months.length - 1]}..${c.months[0]}` : "the window";
  const detail =
    c.settlements === 0
      ? `${c.ordersScanned} ${c.unit ?? "orders"} scanned over ${window}, 0 settlements. No month ` +
        `published: the store has no card sales in the window. Not a fault.`
      : `${c.ordersScanned} ${c.unit ?? "orders"} scanned over ${window}, ${c.settlements} settlements, ` +
        `${c.countable} with a readable card brand. No month published, so no rate ` +
        `can be computed and the workspace has nothing to show.`;
  return {
    read: UNPUBLISHED_VOLUME_READ,
    status: "degraded",
    detail,
    fields: [...new Set(c.labels.filter((l) => l.trim().length > 0))].slice(0, 20),
  };
}

/**
 * In-memory adapter for tests and the pre-billing preview flow: serves the
 * fixtures it was constructed with.
 */
export function fixtureAdapter(
  processor: string,
  disputes: RrDispute[],
  volumes: RrMonthlyVolume[],
): DisputeIngestionAdapter {
  return {
    processor,
    async fetchDisputes(sinceIso?: string) {
      return sinceIso
        ? disputes.filter((d) => d.openedAt >= sinceIso)
        : disputes;
    },
    async fetchMonthlyVolumes(months: string[]) {
      const wanted = new Set(months);
      return volumes.filter((v) => wanted.has(v.month));
    },
  };
}
