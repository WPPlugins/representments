import type { BrandRate, BrandRates as BrandRatesData } from "@/lib/ratio-radar/payments-core";
import type { CardNetwork } from "@/lib/ratio-radar/payments-core";
import { Empty, I, PSCALE, pct } from "./kit";
import { formatMonthScope } from "@/lib/ratio-radar/dashboard-labels";

/**
 * A dispute rate for each card brand, with the card mix beside it.
 *
 * This is what replaced the scale bar on 2026-09-06, and it is the product's
 * whole argument rather than a panel on it. Shopify and Stripe both already
 * show a merchant one blended dispute rate; the networks judge brand by brand,
 * so a book running hot on one brand disappears inside a healthy blend. The
 * store below reads 0.45% blended and 3.00% on American Express.
 *
 * The mix travels with the rate because a rate on its own cannot be read: a
 * 3.00% rate on 2% of the book and the same rate on 60% of it are different
 * problems, and the number is identical.
 *
 * NO THRESHOLD, IN NUMBERS OR IN WORDS. Nothing here compares a rate to a
 * published line, colours it against one, or ranks the brands by anything but
 * the merchant's own card mix. The colour ramp is ordinal by share and carries
 * no verdict.
 */

export const BRAND_NAMES: Record<CardNetwork, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
};

/**
 * What a row says where its rate would be.
 *
 * Operator ruling, 2026-09-06: "The reason, no number." One phrase covered
 * every unrated brand, so American Express with four disputes and Discover
 * with no sales at all read identically — and a percentage sitting beside "we
 * cannot tell you" reads as a defect rather than as care. Under the floor the
 * figure is withheld and this takes its place.
 *
 * A rated brand with no disputes keeps its 0.00% and gains a line saying so.
 * The number is real (ruling I1, a count of none is not a shortage of data),
 * but a bare 0.00% under three rows that carry no figure at all reads as
 * another missing value, so it says which it is.
 *
 * There is a fifth case we cannot yet tell apart from the fourth: a merchant
 * whose sales on a brand run outside Shopify Payments has no settled volume
 * AND no disputes visible to us, which is indistinguishable here from taking
 * no cards of that brand at all. The bundle carries no per-brand gateway
 * signal, so this does not guess.
 */
function rowNote(b: BrandRate): string | null {
  switch (b.status) {
    case "no_settled_sales":
      return b.disputes > 0
        ? `${b.disputes} ${b.disputes === 1 ? "chargeback" : "chargebacks"}, and no settled sales on this brand this month`
        : "No settled sales on this brand this month";
    case "too_few_settled":
      return `Only ${b.settled.toLocaleString()} settled ${b.settled === 1 ? "sale" : "sales"} on this brand, too few to divide by`;
    case "too_few_disputes":
      return `Only ${b.disputes} ${b.disputes === 1 ? "chargeback" : "chargebacks"} on this brand, too few to read a rate from`;
    case "rated":
      return b.disputes === 0 ? "No chargebacks on this brand this month" : null;
  }
}

/**
 * What the blended row says where its percentage would be, under the settled
 * floor. The same floor and the same reason as `rowNote`'s `too_few_settled`
 * case, worded for the whole book rather than for one brand; the Calculations
 * page states it a third time, at that page's length, in `storeReason`.
 */
function blendedNote(settled: number): string {
  return `Only ${settled.toLocaleString("en-US")} settled ${settled === 1 ? "sale" : "sales"} this month, too few to divide by`;
}

/** Percentages of the mix, whole numbers. A brand that is a real part of the
 *  book but rounds to 0% reads as "<1%" rather than as absent. */
function sharePct(share: number): string {
  const p = share * 100;
  if (p > 0 && p < 0.5) return "<1%";
  return `${Math.round(p)}%`;
}

export function BrandRatePanel({
  brands,
  month,
}: {
  brands: BrandRatesData;
  month: string;
}) {
  const monthLabel = formatMonthScope(month, false);

  // A month with no settled sales still has disputes, and they must stay on
  // screen. Ruling I3: "the separate count of disputes on a brand with no
  // settled sales that month stays on screen." The early return below used to
  // fire whenever `blended` was null, which is every zero-sales month, so a
  // store with 2 disputes and no sales saw "No settled card sales in this
  // month" and nothing else. The disputes were in the returned object and
  // never reached the DOM. Found by a hostile pass on 2026-09-07.
  const anyDisputes = brands.brands.some((b) => b.disputes > 0);

  if ((!brands.blended && !anyDisputes) || brands.brands.length === 0) {
    // Two different absences, and telling a store with 10,000 settled sales
    // that it has none is the worse one. The screen printed exactly that,
    // three inches above its own "54 disputes ÷ 10,000 settled".
    const noSplit = brands.settledWithoutBrand > 0;
    return (
      <section className="rr-panel">
        <div className="rr-cardh"><h3>Your rate on each card brand</h3></div>
        <Empty
          glyph={I.card}
          title={
            noSplit
              ? "Your settled sales are not split by card brand yet"
              : "No settled card sales in this month"
          }
          note={
            noSplit
              ? `${brands.settledWithoutBrand.toLocaleString()} settled sales this month came through without a card brand on them, so there is nothing to divide brand by brand. Your rate for the month is above.`
              : "Each brand's rate needs its own settled sales to divide by. This fills in as your sales settle."
          }
        />
      </section>
    );
  }

  return (
    <section className="rr-panel">
      <div className="rr-cardh">
        <h3>Your rate on each card brand</h3>
        <span className="rr-body text-[12.5px]">{monthLabel}</span>
      </div>
      <p className="rr-body text-[12.5px] text-[var(--color-pd-faint)] -mt-3">
        Each brand reads only its own chargebacks against its own sales. The
        share is how much of your settled card volume that brand carries.
      </p>

      <div className="rr-netrates">
        {brands.brands.map((b, i) => (
          <div key={b.network} className="rr-netrate" data-brand={b.network}>
            <span
              className="rr-netrate-bar"
              style={{ background: PSCALE[Math.min(i, PSCALE.length - 1)] }}
            />
            <div className="rr-netrate-name">
              {BRAND_NAMES[b.network]}
              <i>
                {b.settled > 0 ? (
                  <>
                    {sharePct(b.share)} of settled sales · {b.disputes}{" "}
                    {b.disputes === 1 ? "chargeback" : "chargebacks"} on{" "}
                    {b.settled.toLocaleString()} settled
                  </>
                ) : (
                  <>None of your settled sales this month</>
                )}
              </i>
            </div>
            <div className="rr-netrate-figure">
              {b.pointBps !== null ? <b className="rr-num">{pct(b.pointBps)}</b> : null}
              {rowNote(b) ? <i>{rowNote(b)}</i> : null}
            </div>
          </div>
        ))}

        {/* The blended rate sits with the brands rather than above them. Put
            on top it becomes the headline again, which is the reading both
            platforms already give the merchant and the one this panel exists
            to break. */}
        {brands.blended ? (
        <div className="rr-netrate rr-netrate--blended">
          <span className="rr-netrate-bar" style={{ background: "var(--color-pd-rule)" }} />
          <div className="rr-netrate-name">
            All brands together
            <i>
              {brands.blended.disputes}{" "}
              {brands.blended.disputes === 1 ? "chargeback" : "chargebacks"} on{" "}
              {brands.blended.settled.toLocaleString()} settled
            </i>
          </div>
          <div className="rr-netrate-figure">
            {/* The same floor the brands answer to, applied to the blended
                figure. Without it a store with 40 settled sales read "Not
                enough data" in the headline and "All brands together — 7.50%"
                two inches beneath, which is the withheld number printed by the
                panel that withheld it. Counts stay, the percentage goes, and
                the row says which. Operator ruling, 2026-09-06. */}
            {brands.blended.thin ? (
              <i>{blendedNote(brands.blended.settled)}</i>
            ) : (
              <b className="rr-num">{pct(brands.blended.pointBps)}</b>
            )}
          </div>
        </div>
        ) : null}
      </div>

      {brands.settledWithoutBrand > 0 ? (
        <p className="rr-hero-sub">
          {brands.settledWithoutBrand.toLocaleString()} settled{" "}
          {brands.settledWithoutBrand === 1 ? "sale" : "sales"} this month came
          through without a card brand, so {brands.settledWithoutBrand === 1 ? "it is" : "they are"}{" "}
          in none of the rates above. Each brand divides by its own settled
          sales, never by the whole book.
        </p>
      ) : null}

      {/* No unknown-brand line, and no outside-the-mix line either.
          
          The engine bins a dispute whose brand it cannot establish before it
          reaches these rates and reports it through unmappedDisputesProblem,
          so a count of them could only ever render zero (operator ruling,
          2026-09-06). And a dispute on a brand with no settled sales now has a
          row of its own that says so, which is more precise than a sentence
          under the table summing them. */}
    </section>
  );
}
