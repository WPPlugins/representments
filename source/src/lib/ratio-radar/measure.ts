/**
 * Measure on its own: the rates, the card mix, the trend and the dispute list,
 * with no Decide verdicts. The WooCommerce plugin runs this in the merchant's
 * browser for a free store, so nothing leaves their site, and imports nothing
 * of the Decide engine: Decide is computed on our server and returned only to
 * a paid store. `measure.test.ts` holds it equal to the free tier of
 * `syncAndCompute`, which uses the helpers below and is the only other caller.
 *
 * Imports stay on the payments-core files themselves, never the barrel, which
 * re-exports the engine (`scripts/woo/build-plugin.ts` refuses a plugin that
 * contains it).
 */
import type { DisputeIngestionAdapter, ReadProblem, VolumeCensus } from "./ingest/adapter";
import { brandRates, RELIABLE_MIN_SETTLED_TXNS, type BrandRate, type BrandRates } from "./payments-core/brand-rates";
import { InsufficientDataError, UnreadablePaymentsError } from "./payments-core/errors";
import type { RatioEstimate, RatioSubject, RrMonthlyVolume } from "./payments-core/types";
import { computeDataAccess } from "./data-access";
import type { ComputedBundle } from "./pipeline";
import type { RadarStore } from "./store/types";
import { awaitingResponse } from "./open-disputes";

export async function computeMeasure(
  store: RadarStore,
  adapter: DisputeIngestionAdapter,
  opts: { asOf: string },
): Promise<ComputedBundle> {
  const asOfMonth = opts.asOf.slice(0, 7);
  const months = [0, 1, 2, 3, 4].map((d) => addMonths(asOfMonth, -d));
  const [rawDisputes, volumes] = await Promise.all([
    adapter.fetchDisputes(`${months[4]}-01`),
    adapter.fetchMonthlyVolumes(months),
  ]);
  const localProblems: ReadProblem[] = [];
  let disputes = rawDisputes;
  try {
    disputes = await store.resolveIssuers(rawDisputes);
  } catch (err) {
    localProblems.push({
      read: "issuers",
      status: "failed",
      detail: (err instanceof Error ? err.message : String(err)).slice(0, 300),
      fields: [],
    });
  }
  await store.upsertDisputeSnapshots(disputes);
  await store.upsertVolumeSnapshots(adapter.processor, volumes);

  const allDisputes = await store.readDisputeSnapshots();
  const allVolumes = await store.readVolumeSnapshots(adapter.processor);
  const allCardByMonth = new Map(volumes.map((v) => [v.month, v.settledCountAllCard ?? v.settledCount]));
  const volByMonth = new Map(
    allVolumes.map((v) => [v.month, { ...v, settledCountAllCard: allCardByMonth.get(v.month) ?? v.settledCountAllCard }]),
  );
  const { currentMonth, partialMonth, anchorHasVolume } = pickGaugeAnchor(months, volByMonth);
  if (!anchorHasVolume) {
    await store.recordReadHealth([...(adapter.readProblems?.() ?? []), ...localProblems]);
    throw emptyStateError(currentMonth, adapter.volumeCensus?.() ?? null);
  }

  const brands = brandRates(allDisputes, volByMonth.get(currentMonth) ?? emptyVolume(currentMonth), currentMonth);
  if (partialMonth) {
    brands.assumptions.push(
      "This figure is month-to-date. The last complete month had no settled " +
        "volume, so it reflects the current month so far and firms up as the " +
        "month closes.",
    );
  }
  if (allDisputes.some((d) => !d.openedAt.startsWith(currentMonth))) {
    brands.assumptions.unshift(
      `Each calendar month is measured on its own, so this reads ${currentMonth} ` +
        "only. Disputes opened in other months count toward their own month's " +
        "figure and appear in the dispute view.",
    );
  }

  const readProblems = [...(adapter.readProblems?.() ?? []), ...localProblems];
  await store.recordReadHealth(readProblems);
  const dataAccess = computeDataAccess(readProblems);
  for (const estimate of ratioRows(brands, currentMonth)) await store.saveRatioComputation(estimate, undefined);
  const rateHistory = await store.readRatioHistory("store");

  return {
    tier: "free",
    // Same filter as syncAndCompute: Measure lists every open dispute and
    // inquiry, soonest due first, on the free plan too.
    openDisputes: allDisputes.filter(awaitingResponse),
    disputes: allDisputes,
    month: currentMonth,
    partialMonth,
    brands,
    rateHistory,
    playbook: null,
    evidence: null,
    ledger: null,
    outcome: null,
    doubleDips: null,
    protectByOrder: null,
    cardTesting: null,
    fraudPrevented: null,
    gatewayExposure: null,
    dataAccess,
    bankIdentityAvailable: adapter.bankIdentityAvailable ?? true,
    ipIdentityAvailable: adapter.ipIdentityAvailable ?? true,
    alertsFired: [],
  };
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const total = y * 12 + (m - 1) + delta;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/**
 * The rows one month's rates persist as: the store's own, and every brand that
 * carries a rate.
 *
 * An unrated brand is deliberately absent rather than stored with a null rate.
 * Why it is unrated — too few settled sales, too few disputes, none at all —
 * is a fact about this month's data that `brandRates` recomputes on every
 * read, and a rate-shaped row holding no rate would put a gap in the trend
 * chart that reads as a month we failed to compute.
 */
export function ratioRows(brands: BrandRates, month: string): RatioEstimate[] {
  const rows: RatioEstimate[] = [];
  const row = (
    brand: RatioSubject,
    bps: number,
    numerator: { fraud: number; nonFraud: number },
    denominator: number,
    denominatorSource: RatioEstimate["denominatorSource"],
  ): RatioEstimate => ({
    brand,
    month,
    // One number, not a band. A range would invite the reader to pick an end
    // of it, and this is a calculation over the store's own data rather than
    // an estimate of somebody else's figure. The columns are kept because the
    // table has held them since M2.
    pointBps: bps,
    lowBps: bps,
    highBps: bps,
    numerator,
    denominator,
    denominatorSource,
    reliable: denominator >= RELIABLE_MIN_SETTLED_TXNS,
    assumptions: brands.assumptions,
  });
  if (brands.blended) {
    rows.push(
      row(
        "store",
        brands.blended.pointBps,
        brands.blended.numerator,
        brands.blended.settled,
        brands.blended.denominatorSource,
      ),
    );
  }
  for (const b of brands.brands as BrandRate[]) {
    if (b.pointBps == null) continue;
    rows.push(
      row(b.network, b.pointBps, b.numerator, b.settled, b.denominatorSource),
    );
  }
  return rows;
}

/**
 * Choose which month the gauge anchors on, given the trailing `months`
 * (index 0 = current in-progress month, 1 = last complete month, 2 = the one
 * before, …) and the settled-volume-by-month map.
 *
 * Normally the gauge reads the last COMPLETE month (months[1]). But a brand-new
 * store — or one whose only sales fall in the current, still-open month — has
 * nothing there yet, and anchoring on it would throw InsufficientData and show
 * the empty "connected" screen even though live sales exist. So when the last
 * complete month has no settled volume but the in-progress month does, anchor
 * on the in-progress month and mark it `partialMonth` (month-to-date). Only
 * when neither month has volume is there genuinely nothing to compute. This is
 * what lets a merchant (and a reviewer placing test orders) see their real data
 * the same day, instead of waiting for the month to roll over.
 *
 * `priorMonth` is the month immediately before the anchor. Nothing divides by
 * it since the Mastercard-shaped rate was retired on 2026-09-06 — every rate
 * this product publishes divides by its own month — and it is returned only so
 * a caller that wants the neighbouring month does not recompute the walk.
 */
export function pickGaugeAnchor(
  months: string[],
  volByMonth: Map<string, RrMonthlyVolume>,
): {
  currentMonth: string;
  partialMonth: boolean;
  priorMonth: string;
  /** Does the chosen anchor month actually have settled volume? False means
   *  there is nothing to compute at all, and the caller owes the merchant an
   *  explanation rather than a dashboard full of zeroes. */
  anchorHasVolume: boolean;
} {
  const hasVolume = (m: string): boolean => {
    const v = volByMonth.get(m);
    if (!v) return false;
    // The anchor tests exactly what the rate divides by, and since the ruling
    // of 2026-09-06 that is every settled card sale. It used to test the
    // card-not-present counts when the platform supplied them, because the
    // rate was Visa-shaped; a store whose month was entirely in person then
    // failed to anchor on a month it had real sales in.
    return (
      (v.settledCount ?? 0) > 0 ||
      (v.settledCountAllCard ?? 0) > 0 ||
      Object.values(v.byNetwork ?? {}).some((n) => (n ?? 0) > 0)
    );
  };
  const anchorFromInProgress = !hasVolume(months[1]) && hasVolume(months[0]);
  const currentMonth = anchorFromInProgress ? months[0] : months[1];
  return {
    currentMonth,
    partialMonth: anchorFromInProgress,
    priorMonth: anchorFromInProgress ? months[1] : months[2],
    anchorHasVolume: hasVolume(currentMonth),
  };
}

/**
 * Which empty state a store with no anchor volume has earned.
 *
 * Two very different situations used to render identically — and not only on
 * the merchant's screen. A store with no sales and a store whose sales carried
 * no card brand we could read both produced no published month, no health
 * problem and no detail, so the system could not tell them apart with full
 * database access either. Answering the question needed a merchant's live
 * access token pulled out of the database by hand, which is not a procedure
 * anyone should repeat.
 *
 * `census` is what the volume read watched go past. Absent — the read did not
 * run, or the adapter does not report one — falls to insufficient data on
 * purpose: telling a merchant we cannot read their payments on the strength of
 * never having looked would be a new false certainty in place of the old one.
 */
export function emptyStateError(
  month: string,
  census: VolumeCensus | null,
): InsufficientDataError | UnreadablePaymentsError {
  if (census && census.settlements > 0 && census.countable === 0) {
    const methods = [...new Set(census.labels.filter((l) => l.trim().length > 0))].slice(0, 5);
    return new UnreadablePaymentsError(
      `${census.settlements} settlement(s) over ${census.months.length} month(s) and none ` +
        `carried a card brand we can read${methods.length ? `: ${methods.join(", ")}` : ""}`,
      methods,
    );
  }
  return new InsufficientDataError(
    `no settled card volume for ${month}` +
      (census ? ` (${census.ordersScanned} orders scanned, ${census.settlements} settlements)` : ""),
    census
      ? { months: [...census.months], ordersScanned: census.ordersScanned, settlements: census.settlements }
      : null,
  );
}

export function emptyVolume(month: string): RrMonthlyVolume {
  // A month with no settled volume produces no rate at all — brandRates
  // returns a null store rate — which is the honest "not enough data" state
  // rather than a fake zero.
  return { month, settledCount: 0, settledCountAllCard: 0, settledAmountCents: 0 };
}
