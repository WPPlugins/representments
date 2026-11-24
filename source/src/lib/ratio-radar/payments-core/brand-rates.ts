import type {
  CardNetwork,
  DenominatorSource,
  RrDispute,
  RrMonthlyVolume,
} from "./types";

/**
 * Below this many settled transactions in the month, one dispute swings the
 * rate by hundreds of basis points, so the figure is noise rather than signal.
 * The rate is still computed and still stored; the screens say "Not enough
 * data to calculate" instead of printing it. 100 cleanly separates a real
 * merchant (hundreds of monthly card transactions upward) from a near-empty or
 * brand-new store.
 *
 * It lived in vamp.ts, which is gone. It is not a published line and never
 * was — no network states it — so ruling B2 does not reach it.
 */
export const RELIABLE_MIN_SETTLED_TXNS = 100;

/**
 * A dispute rate for each card brand the store sells on, plus a blended one,
 * with the card mix beside them.
 *
 * WHY THIS IS THE PRODUCT. Shopify and Stripe both already show a merchant one
 * blended dispute rate, and a competitor gives a cross-processor ratio away
 * free, so first sight of the rate is not something to sell (decision B5). The
 * networks judge brand by brand while the platforms show one number, and a
 * Visa problem hides inside a healthy blended rate. Four brand rates plus a
 * blended one, with the mix shown, is the whole proposition.
 *
 * THIS MODULE IMPORTS NO THRESHOLD AND KNOWS NO LIMIT. Ruling B2 of 2026-09-06
 * took every published line out of the product; nothing here compares a rate
 * against one, colours it, ranks it or judges it. The two floors below are
 * reliability floors — they say when a fraction is built on too little to
 * read — and neither is a level anyone publishes. If a number in here would
 * need a threshold, the design is wrong.
 *
 * NO UNKNOWN-BRAND COUNT. It was here, and it could never be anything but
 * zero: `RrDispute.network` is not nullable, both adapters drop a brand-less
 * dispute before storage and report it through `unmappedDisputesProblem`, and
 * the cached reader now drops one rather than calling it Visa. The operator
 * ruled on 2026-09-06 that binning them is right and that the screen should
 * not carry a count that cannot move, so the field went with the line rather
 * than staying as a number nothing could produce and its test faking the state
 * it claimed to guard.
 *
 * What survives is `settledWithoutBrand`, which is a different thing and can be
 * non-zero: settled sales the platform did not attribute to a brand have no
 * brand row to sit on, and must surface rather than vanish between two panels.
 *
 * ALL CARD SALES, ALWAYS. Operator ruling of 2026-09-06, asked directly
 * whether the denominator should count online sales only (what Visa does) or
 * every card sale (what Mastercard does): every card sale. So there is no
 * card-not-present filter here, on either half of any fraction. An in-person
 * chargeback counts in the numerator and the in-person sales sit underneath
 * it. `RrMonthlyVolume.cnp` is deliberately unread: it is the population
 * Visa's own programme measures, and imitating a network's population was
 * exactly what the ruling retired. This is the one calculation the product
 * publishes, and it is the same calculation for all four brands.
 */

/** Chargeback statuses: the dispute was actually filed and counts. An inquiry
 * is not yet a chargeback, and a refunded one was deflected before it became
 * one. */
const CHARGEBACK_STATUSES = new Set(["open", "won", "lost", "accepted"]);

const NETWORKS: CardNetwork[] = ["visa", "mastercard", "amex", "discover"];

/**
 * Between one and this many chargebacks on a brand in the month, one more case
 * moves the brand's rate by more than a fifth of itself, so the figure is a
 * reading of an event or two rather than of the book.
 *
 * Operator ruling of 2026-09-06 closes register F5 at five. It is deliberately
 * NOT the count of five that appears in the risk story: that is a monitoring
 * band, this is a reliability floor, and letting them share a number would
 * smuggle a published line back into a module that must not hold one.
 *
 * ZERO DISPUTES IS NOT THIN. Same ruling. A brand with settled volume and no
 * disputes has a rate of exactly 0.00% — a count of none, not an estimate from
 * too few events — and calling it "too little to read yet" hides the only good
 * news on the panel. The settled-volume floor still catches the brand we have
 * barely seen, so 0 disputes over 40 settled sales is still thin.
 */
export const MIN_BRAND_DISPUTES = 5;

/**
 * Why a brand does or does not carry a rate.
 *
 * Four states rather than one boolean, because the operator's ruling of
 * 2026-09-06 is that an unrated brand names the SPECIFIC reason. A single
 * `thin` flag discarded which floor tripped, so American Express with four
 * disputes and Discover with no sales at all read identically on screen — and
 * a merchant with no Discover sales saw the same words as one with two Discover
 * disputes.
 *
 * `rated` covers a brand with no disputes at all: ruling I1 holds that a count
 * of none over enough settled volume is a real 0.00%, not a shortage of data.
 * The row can still say which it is, because the status survives.
 */
export type BrandStatus =
  | "rated"
  | "too_few_disputes"
  | "too_few_settled"
  | "no_settled_sales";

export interface BrandRate {
  network: CardNetwork;
  /** Chargebacks filed on this brand in the month. Present whatever the
   *  status: a dispute must stay visible on the brand it belongs to even when
   *  there is no denominator to divide it by. */
  disputes: number;
  /** The same count split fraud against everything else. Both halves count
   *  toward the rate identically; they are separated because the two are
   *  fixed by different things, and because the persisted row carries the
   *  split for the dispute-mix panel to read back. */
  numerator: { fraud: number; nonFraud: number };
  /** Settled transactions on this brand in the month — the denominator. */
  settled: number;
  /** The rate in basis points, or null when we do not state one.
   *
   *  Null rather than a figure beside a caveat. "0.00% — too little to read
   *  yet" was arithmetically true and read as a bug: a number and "we cannot
   *  tell you" side by side. The reason takes the number's place. */
  pointBps: number | null;
  status: BrandStatus;
  /** This brand's share of the MONTH'S settled card volume, 0..1. The card
   *  mix: a 3.00% rate on 2% of the book is a different problem from the same
   *  rate on 60% of it, and the rate alone cannot say which.
   *
   *  Of the month, not of the branded subtotal. Divided by the subtotal, a
   *  store with 6,000 Visa settlements in a 10,000-sale month — 3,000 of them
   *  carrying no brand — printed "Visa 86% of settled sales" four lines above
   *  its own "3,000 settled sales came through without a card brand". These
   *  shares therefore need not add to 1, and the shortfall is exactly
   *  `settledWithoutBrand`. */
  share: number;
  /** Convenience for `status !== "rated"`. The brand is never hidden either
   *  way — decision C5 — it is the RATE that is withheld, not the row. */
  thin: boolean;
  /**
   * Where this brand's denominator came from. Always `brand_specific`: a
   * brand's rate divides by that brand's own settled count and by nothing
   * else, because a rate over the whole book would be a different number
   * wearing a brand's name. When the platform gives no split the brand goes
   * unrated rather than borrowing the store's total.
   *
   * The fallback chain that ruling B3 requires us to disclose therefore lives
   * on the store figure, `BrandRates.denominatorSource`, which is where a
   * missing split actually changes what we divided by.
   */
  denominatorSource: "brand_specific";
}

export interface BlendedRate {
  disputes: number;
  numerator: { fraud: number; nonFraud: number };
  settled: number;
  pointBps: number;
  thin: boolean;
  /** Which rung of the chain supplied `settled`. See
   *  `BrandRates.denominatorSource`. */
  denominatorSource: DenominatorSource;
}

export interface BrandRates {
  /** All four brands, always, ordered by mix with the largest share first.
   *
   *  A brand with no settled volume used to be dropped, so the panel rendered
   *  three rows some months and four others and a merchant could not tell "we
   *  have nothing on Discover" from "Discover is fine". Every brand now
   *  appears and carries its own reason. */
  brands: BrandRate[];
  /**
   * The store's own rate: every chargeback it recorded in the month over every
   * card sale that settled in it. Null when no card sales settled at all,
   * because there is no denominator and a rate of "no data over no data" is
   * not a number.
   *
   * Over the month's settled total, not over the branded subtotal. A store
   * whose platform attributes 7,000 of 10,000 settled sales to a brand still
   * made 10,000 sales, and dividing by 7,000 would publish a rate a third too
   * high. Disputes on brands the split does not cover count in the numerator
   * for the same reason.
   */
  blended: BlendedRate | null;
  /** Every chargeback counted in the month, whatever brand it landed on. */
  disputes: number;
  /** That count split fraud against everything else. */
  numerator: { fraud: number; nonFraud: number };
  /** The month's settled card sales — the store denominator. */
  settled: number;
  /**
   * Which rung supplied `settled`, disclosed because the rungs below the first
   * are less precise and the merchant is entitled to know which one they are
   * reading (ruling B3):
   *
   * - `brand_specific`  — the per-brand counts account for the whole month.
   * - `all_card_proxy`  — the platform's own settled count, with some or all
   *                       of it unattributed to a brand.
   * - `all_gateway_proxy` — settled card sales across every gateway, used only
   *                       when the payment provider reports none of its own.
   */
  denominatorSource: DenominatorSource;
  /**
   * What we assumed, in the merchant's words, for the screen and the persisted
   * row. Empty when nothing needed saying beyond what the arithmetic shows.
   */
  assumptions: string[];
  /**
   * Settled transactions the platform did not attribute to a brand.
   *
   * A store with sales and no brand split is not a store with no sales, and an
   * empty `brands` list cannot tell them apart. The Measure screen printed "No
   * settled card sales in this month" directly above its own arithmetic
   * reading "54 disputes ÷ 10,000 settled" until this existed.
   *
   * Non-zero also on a PARTIAL split, where the per-brand counts sum to less
   * than the month's settled total. The brand rates still divide by their own
   * brand's count — a rate over the whole book would be a different number
   * wearing a brand's name — so this is what makes the shortfall visible
   * instead of silently shrinking every denominator's share.
   */
  settledWithoutBrand: number;
  /**
   * How many of the month's counted chargebacks got their brand from the
   * dispute's reason code rather than from the card on the payment.
   *
   * The card is the answer and the code is a guess: 10.4 and 4837 describe the
   * same dispute in two vocabularies, so a brand read from the code alone
   * follows whichever network's wording the platform used. Ruling H10 discloses
   * that on the Calculations page, and this is the count it discloses.
   *
   * Counts only disputes that SAY they were inferred. A snapshot written before
   * the `network_source` column existed records neither route, and calling that
   * an inference would put a number on the screen that nothing observed.
   */
  disputesWithInferredBrand: number;
}

export function brandRates(
  disputes: RrDispute[],
  volume: RrMonthlyVolume,
  month: string,
): BrandRates {
  // Unfiltered, on both halves. See ALL CARD SALES, ALWAYS above: the
  // card-not-present split is not read, an in-person chargeback counts, and
  // the in-person sales it came from sit underneath it.
  const mix = volume.byNetwork ?? {};

  const counted = disputes.filter(
    (d) => d.openedAt.startsWith(month) && CHARGEBACK_STATUSES.has(d.status),
  );
  const split = (list: RrDispute[]) => ({
    fraud: list.filter((x) => x.category === "fraud").length,
    nonFraud: list.filter((x) => x.category !== "fraud").length,
  });

  const branded = NETWORKS.reduce((a, n) => a + (mix[n] ?? 0), 0);
  // The month's settled card sales, most precise rung first. Each rung is
  // recorded rather than silently substituted: a merchant reading a rate whose
  // denominator is a proxy is entitled to be told which proxy.
  let settled = branded;
  let denominatorSource: DenominatorSource = "brand_specific";
  if (volume.settledCount > settled) {
    settled = volume.settledCount;
    denominatorSource = "all_card_proxy";
  }
  if (settled === 0 && (volume.settledCountAllCard ?? 0) > 0) {
    settled = volume.settledCountAllCard as number;
    denominatorSource = "all_gateway_proxy";
  }
  const settledWithoutBrand = Math.max(0, settled - branded);

  const brands: BrandRate[] = NETWORKS.map((network) => {
    const brandSettled = mix[network] ?? 0;
    const own = counted.filter((d) => d.network === network);
    // Order matters. No sales at all is a different answer from too few, and
    // a brand with plenty of sales and one dispute is different again.
    const status: BrandStatus =
      brandSettled === 0
        ? "no_settled_sales"
        : brandSettled < RELIABLE_MIN_SETTLED_TXNS
          ? "too_few_settled"
          : own.length > 0 && own.length < MIN_BRAND_DISPUTES
            ? "too_few_disputes"
            : "rated";
    return {
      network,
      disputes: own.length,
      numerator: split(own),
      settled: brandSettled,
      pointBps: status === "rated" ? (own.length / brandSettled) * 10_000 : null,
      status,
      share: settled > 0 ? brandSettled / settled : 0,
      thin: status !== "rated",
      denominatorSource: "brand_specific" as const,
    };
  }).sort(
    (a, b) => b.share - a.share || NETWORKS.indexOf(a.network) - NETWORKS.indexOf(b.network),
  );

  const assumptions: string[] = [
    "This counts the chargebacks your store records, against every card sale " +
      "that settled in the month. Fraud reports that never became a " +
      "chargeback are not in it, and disputes settled before one was filed " +
      "are not either. The Calculations page sets out every step.",
  ];
  if (denominatorSource === "all_card_proxy" && settledWithoutBrand > 0) {
    assumptions.push(
      `${settledWithoutBrand.toLocaleString("en-US")} of the sales that ` +
        "settled this month came through without a card brand attached. They " +
        "count toward your store rate and sit under none of the brand rates.",
    );
  }
  if (denominatorSource === "all_gateway_proxy") {
    assumptions.push(
      "Your payment provider reported no settled volume for this period, so " +
        "your settled card sales across every gateway stand in as the " +
        "denominator until that volume accrues.",
    );
  }
  if (settled > 0 && settled < RELIABLE_MIN_SETTLED_TXNS) {
    // "It is shown for reference until N transactions have settled" was the
    // old wording, and it stopped being true on 2026-09-06: nothing is shown.
    // Both screens now carry the counts and no percentage.
    assumptions.push(
      "Too little volume has settled for a rate that means anything, so your " +
        "counts are here and no percentage is. The rate appears once " +
        `${RELIABLE_MIN_SETTLED_TXNS} transactions have settled.`,
    );
  }

  return {
    brands,
    blended:
      settled > 0
        ? {
            disputes: counted.length,
            numerator: split(counted),
            settled,
            pointBps: (counted.length / settled) * 10_000,
            thin: settled < RELIABLE_MIN_SETTLED_TXNS,
            denominatorSource,
          }
        : null,
    disputes: counted.length,
    numerator: split(counted),
    settled,
    denominatorSource,
    assumptions,
    settledWithoutBrand,
    disputesWithInferredBrand: counted.filter(
      (d) => d.networkSource === "reason_code",
    ).length,
  };
}
