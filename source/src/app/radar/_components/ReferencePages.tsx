// NO PROGRAMME NAMES HERE ANY MORE. This file carried a licence to say "Visa
// VAMP" and "Mastercard ECP", on the grounds that a page explaining the system
// may name the industry term. W6 rewrote the Calculations page around our own
// calculation (ruling J1), and neither programme is mentioned on either page.
// The licence is retired: if a name comes back, it needs its own ruling.
"use client";

/**
 * The two reference surfaces inside the app shell: Help (the questions a
 * merchant asks in their first week) and Calculations (every figure the app
 * publishes, with the division behind it). Both render in the same chrome as
 * the pillars, so the app reads as one system rather than a dashboard plus
 * some static pages.
 *
 * Predispute publishes its own calculation and these pages define it. Operator
 * ruling of 2026-09-06: we do not reproduce, approximate, or anchor to Visa's
 * ratio or Mastercard's, and we do not name a published threshold here. The
 * Calculations page is where a merchant who doubts a figure goes, so it is
 * allowed to be long; compressing it into something quotable would defeat it.
 * `payments-core/METHODOLOGY.md` §1 is the source its prose translates.
 */

import Link from "next/link";
import { AppShell, ShellFrame, pct } from "./kit";
import { BRAND_NAMES } from "./BrandRates";
import { formatMonthScope } from "@/lib/ratio-radar/dashboard-labels";
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import type { BlendedRate, BrandRate, BrandRates } from "@/lib/ratio-radar/payments-core";

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: "What does the ratio measure?",
    a:
      "How many chargebacks you get for every card payment you take. Your " +
      "payment provider watches how often your customers file chargebacks against you, and a " +
      "store that runs high can have its money held, a deposit taken off it, or " +
      "its account closed. We work the figure out from your own store, brand by " +
      "brand, and the Calculations page sets out the arithmetic.",
  },
  {
    q: "Where does this figure come from?",
    a:
      "We calculate it from your own orders and your own chargebacks, every day. " +
      "The Calculations page sets out the arithmetic in full, so you can check " +
      "any figure on any screen against your own records. Your payment provider " +
      "runs its own assessment of your store on data you never see, and that " +
      "assessment governs your account.",
  },
  {
    q: "Where does the data come from?",
    a:
      // Approved by the founder, 2026-11-18.
      "Your store. The app reads your chargebacks and the orders behind them. It changes " +
      "nothing on your store and never stores full card numbers or security codes.",
  },
  {
    q: "How often does it refresh?",
    a:
      "Once a day on its own, or whenever you press Refresh. The date at the top " +
      "of every screen tells you how fresh the figures are.",
  },
  {
    q: "Should I fight every chargeback?",
    a:
      "No. Fighting one you will probably lose costs you a fee and an afternoon. " +
      "We work out what each chargeback is worth and tell you which to fight, which " +
      "have a low chance of winning, and which to let go, with the reason for each. On Fight, it " +
      "drafts the response for each chargeback you fight.",
  },
  {
    q: "What are Recovered Dollars?",
    a:
      "The money you kept by following the advice: chargebacks you fought and won, " +
      "plus the fees you saved on chargebacks you let go. Nothing is counted until it " +
      "actually happens, so it is a record of real money, not a forecast.",
  },
  {
    q: "Does representments.com act on my orders?",
    a:
      "No. It cannot hold an order, cancel one or refund anyone. On Fight, it acts " +
      "only on a chargeback response you have approved. Everything else is advice, and " +
      "you decide what to do.",
  },
  {
    q: "How do I cancel?",
    a:
      "In Shopify, open Plans and choose Move to Measure, which stays free. On Stripe, use " +
      "the billing page. In WooCommerce, open Plans and choose Cancel or change plan. " +
      "Uninstalling deletes your data.",
  },
];

/**
 * WooCommerce answers that differ: there a response is sent only when the
 * merchant presses send (0.2.7 removed auto-filing, WordPress.org review
 * 2026-11-12). Where the data comes from is answered as everywhere else
 * (founder, 2026-11-18).
 */
const WOO_ANSWERS: Record<string, string> = {
  "Does representments.com act on my orders?":
    "No. It cannot hold an order, cancel one or refund anyone. On Fight, it sends a " +
    "chargeback response only when you press send. Everything else is advice, and " +
    "you decide what to do.",
};

export function HelpView({ basePath = "/radar", channel }: { basePath?: string; channel?: "woo" }) {
  const faq = channel === "woo" ? FAQ.map(({ q, a }) => ({ q, a: WOO_ANSWERS[q] ?? a })) : FAQ;
  return (
    <AppShell
      active="overview"
      title="Help"
      subtitle="What the numbers mean and where they come from."
      basePath={basePath}
      reference
    >
      <section className="rr-panel">
        <div className="rr-cardh"><h3>Frequently asked</h3></div>
        {faq.map(({ q, a }, i) => (
          <div key={q} className="rr-qa">
            <div className="rr-qa-q">
              <span className="rr-qa-n">{String(i + 1).padStart(2, "0")}</span>
              {q}
            </div>
            <p className="rr-qa-a">{a}</p>
          </div>
        ))}
      </section>

      <section className="rr-panel mt-4">
        <div className="rr-cardh"><h3>Something else</h3></div>
        <p className="rr-body text-[13.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-[62ch]">
          Email hello@representments.com with your store name and which screen you are
          on. A real person replies, usually the same working day.
        </p>
        <Link href={`${basePath}/method`} className="rr-link mt-4 inline-block">
          Calculations
        </Link>
      </section>
    </AppShell>
  );
}

/**
 * One subject's division, written so a merchant can redo it against their own
 * records. Rated subjects carry the result; an unrated one carries the counts
 * and the specific reason and no percentage, which is the same rule the
 * Measure panel follows so the two screens never disagree.
 */
function CalcRow({
  subject,
  disputes,
  settled,
  pointBps,
  reason,
}: {
  subject: string;
  disputes: number;
  settled: number;
  pointBps: number | null;
  reason?: string | null;
}) {
  const n = (v: number) => v.toLocaleString("en-US");
  return (
    <div className="rr-calc">
      <div className="rr-calc-subject">{subject}</div>
      <div className="rr-calc-sum">
        <b className="rr-num">{n(disputes)}</b>{" "}
        {disputes === 1 ? "chargeback" : "chargebacks"}{" "}
        <span className="rr-calc-op">÷</span>{" "}
        <b className="rr-num">{n(settled)}</b>{" "}
        {settled === 1 ? "settled sale" : "settled sales"}
        {pointBps !== null ? (
          <>
            {" "}
            <span className="rr-calc-op">=</span>{" "}
            <b className="rr-num rr-calc-result">{pct(pointBps)}</b>
          </>
        ) : null}
      </div>
      {reason ? <div className="rr-calc-why">{reason}</div> : null}
    </div>
  );
}

/** Why a brand carries no rate, in the words the Measure panel uses. A brand
 *  with sales and no chargebacks is rated at 0.00% and says so, because a bare
 *  zero among rows that carry no figure reads as another missing value. */
function brandReason(b: BrandRate): string | null {
  switch (b.status) {
    case "no_settled_sales":
      return "No settled sales on this brand this month, so there is nothing to divide by.";
    case "too_few_settled":
      return `Only ${b.settled.toLocaleString("en-US")} settled ${b.settled === 1 ? "sale" : "sales"} on this brand. On a book that small one chargeback moves the percentage by whole points, so we state no rate.`;
    case "too_few_disputes":
      return `Only ${b.disputes} ${b.disputes === 1 ? "chargeback" : "chargebacks"} on this brand. Below 5, one more case moves the figure by more than a fifth of itself, so we state no rate.`;
    case "rated":
      return b.disputes === 0
        ? "No chargebacks on this brand this month, so the rate is a real zero rather than a figure we are holding back."
        : null;
  }
}

/** The rung the store's denominator came from, named in plain words. Ruling B3:
 *  the lower rungs are less precise and the reader is entitled to know which
 *  one they are looking at. */
function denominatorNote(brands: BrandRates): string {
  const without = brands.settledWithoutBrand.toLocaleString("en-US");
  switch (brands.denominatorSource) {
    case "brand_specific":
      return "Every settled sale in the month carried a card brand, so the store figure and the brand figures divide the same sales between them.";
    case "all_card_proxy":
      return `${without} settled ${brands.settledWithoutBrand === 1 ? "sale" : "sales"} in the month reached us with no card brand attached. They are in the store denominator above and in no brand's, so the brand rows will not add up to the store row.`;
    case "all_gateway_proxy":
      return "Your payment provider reported no settled volume of its own this month, so the store figure divides by the card sales that settled across every gateway. That is the least precise of the three denominators we use, and it is the one behind the figure above.";
  }
}

/**
 * The store row's note: the reason its percentage is missing when it is, then
 * the rung its denominator came from. Both, not one or the other — a store
 * under the settled floor still divided by something, and which something is
 * ruling B3's disclosure whether or not a percentage came out of it.
 */
function storeReason(brands: BrandRates, blended: BlendedRate): string {
  const rung = denominatorNote(brands);
  if (!blended.thin) return rung;
  return (
    `Only ${blended.settled.toLocaleString("en-US")} settled ` +
    `${blended.settled === 1 ? "sale" : "sales"} in the month. On a book that ` +
    "small one chargeback moves the percentage by whole points, so we state " +
    `no rate. ${rung}`
  );
}

/** The store's own row plus the four brands, or an honest statement that the
 *  first sync has not produced any yet. The definitions below do not depend on
 *  having figures, so a store mid-sync still gets the whole explanation. */
function ArithmeticPanel({ bundle }: { bundle?: ComputedBundle }) {
  const blended = bundle?.brands.blended;
  if (!bundle || !blended) {
    return (
      <section className="rr-panel">
        <div className="rr-cardh"><h3>Your arithmetic this month</h3></div>
        <p className="rr-body text-[13.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-[64ch]">
          Your first sync has not finished, so there are no counts to divide
          yet. Your figures appear here with your first settled sale, and the
          definitions below hold whether or not there are numbers on this
          screen.
        </p>
      </section>
    );
  }

  const { brands } = bundle;
  const monthLabel = formatMonthScope(bundle.month, bundle.partialMonth);

  return (
    <section className="rr-panel">
      <div className="rr-cardh">
        <h3>Your arithmetic this month</h3>
        <span className="rr-body text-[12.5px]">{monthLabel}</span>
      </div>
      <p className="rr-body text-[12.5px] text-[var(--color-pd-faint)] -mt-3 max-w-[64ch]">
        Every figure the app shows you for {monthLabel} is one of these
        divisions. Your own order and chargeback records hold both halves of each
        one.
      </p>

      <div className="rr-calcs">
        {/* The store row's percentage is withheld under the settled floor,
            exactly as the Measure panel withholds it, so the two screens
            cannot disagree about whether the store has a rate. This row
            printed the percentage that this same page's own "when we state no
            rate" paragraph says it does not print. */}
        <CalcRow
          subject="Your store"
          disputes={blended.disputes}
          settled={blended.settled}
          pointBps={blended.thin ? null : blended.pointBps}
          reason={storeReason(brands, blended)}
        />
        {brands.brands.map((b) => (
          <CalcRow
            key={b.network}
            subject={BRAND_NAMES[b.network]}
            disputes={b.disputes}
            settled={b.settled}
            pointBps={b.pointBps}
            reason={brandReason(b)}
          />
        ))}
      </div>
    </section>
  );
}

/**
 * The definitions, translated from `payments-core/METHODOLOGY.md` §1. That
 * document is the source; nothing here may contradict it, and nothing here
 * claims more than it does.
 *
 * The old three read as a comparison exercise — "Visa and Mastercard count it
 * differently" walked a merchant through two other parties' formulas before
 * reaching ours. Ruling J1 of 2026-09-06 retired that: we publish one
 * calculation and define it here, and no paragraph on this page positions our
 * figure against anyone else's.
 */
const DEFINITIONS: Array<{ t: string; b: string }> = [
  {
    t: "The calculation",
    b:
      "Every chargeback your store recorded in a calendar month, divided by the " +
      "card sales that settled in the same month. It runs once for your store as " +
      "a whole, and once for each of Visa, Mastercard, American Express and " +
      "Discover, each brand measured against its own settled sales.",
  },
  {
    t: "Every card sale counts",
    b:
      "A sale you took in person sits in the bottom half of the division, and a " +
      "chargeback on a sale you took in person sits in the top half. That is our " +
      "definition of what gets counted, and it is the same definition on both " +
      "halves and for every brand.",
  },
  {
    t: "The same month on both halves",
    b:
      "Both counts come from one calendar month. Nothing on any screen divides " +
      "this month's chargebacks by an earlier month's sales, so a busy month " +
      "cannot flatter the one that follows it.",
  },
  {
    t: "Which chargebacks count",
    b:
      "A chargeback counts once it has actually been filed, whether it is open, won, " +
      "lost or accepted, and it belongs to the month it was opened in whatever " +
      "happens to it afterwards. An inquiry has not become a chargeback yet, and " +
      "one you refunded before it became a chargeback never did, so neither is in " +
      "the top half.",
  },
];

/**
 * Where each brand attribution came from. Ruling H10: the card answers where
 * the card is on the dispute, the dispute's own reason answers where it is
 * not, and the distinction is disclosed HERE and on no other surface.
 *
 * The count is appended only when the store has one, and it counts disputes
 * that recorded the route. Snapshots written before `network_source` existed
 * recorded neither, so a store still carrying old rows reads the paragraph
 * without a number rather than being given one nothing observed.
 */
function brandSourceDefinition(bundle?: ComputedBundle): { t: string; b: string } {
  const inferred = bundle?.brands.disputesWithInferredBrand ?? 0;
  const base =
    "Most brands here are read from the card on the chargeback. Some chargebacks " +
    "reach us with no card attached. For those we work the brand out from the " +
    "chargeback's own reason. A brand worked out that way can be wrong.";
  return {
    t: "Where the card brand comes from",
    b:
      inferred > 0
        ? `${base} This month that applies to ${inferred.toLocaleString("en-US")} of your chargebacks.`
        : base,
  };
}

/** What the store's own data cannot hold. Ruling J1: this states what the
 *  records contain, and never corrects the figure toward another party's. */
const ABSENCES: Array<{ t: string; b: string }> = [
  {
    t: "What your store's data does not contain",
    b:
      "Fraud reports that never turned into a chargeback do not reach your " +
      "platform's feed, so they are in neither half of any division here. " +
      "Inquiries settled before a chargeback was filed are absent for the same " +
      "reason. This is a description of what your own records hold.",
  },
  {
    t: "We only see what your platform sees",
    b:
      "Every figure here comes from your store's payments account. A sale that " +
      "never reaches it is not in it, and neither is its chargeback. The " +
      "clearest case is a card you run on your own Amex account. Check this " +
      "first if a number looks wrong.",
  },
  {
    t: "When we state no rate",
    b:
      "Under 100 settled sales in the month, one chargeback moves the percentage " +
      "by whole points, so the row carries its two counts and no percentage. The " +
      "same holds for a brand carrying between 1 and 4 chargebacks, where one " +
      "more case would move the figure by more than a fifth of itself. A brand " +
      "with settled sales and no chargebacks at all reads 0.00%, which is a " +
      "count of none rather than a figure we are holding back.",
  },
];

/** A definition: a heading and the paragraph under it. No numbering — these
 *  are not steps in a sequence, and the old numbered rail implied one. */
function Definitions({ items }: { items: Array<{ t: string; b: string }> }) {
  return (
    <div className="rr-defs">
      {items.map((d) => (
        <div key={d.t} className="rr-def">
          <div className="rr-def-t">{d.t}</div>
          <div className="rr-def-b">{d.b}</div>
        </div>
      ))}
    </div>
  );
}

export function MethodView({
  basePath = "/radar",
  bundle,
}: {
  basePath?: string;
  /** The same bundle the dashboards read. Optional: this page is reachable
   *  before a store has synced, and its definitions do not depend on figures. */
  bundle?: ComputedBundle;
}) {
  return (
    <AppShell
      active="measure"
      title="Calculations"
      subtitle="Every figure in representments.com, and the arithmetic behind it."
      basePath={basePath}
      reference
    >
      <ArithmeticPanel bundle={bundle} />

      <section className="rr-panel mt-4">
        <div className="rr-cardh"><h3>What the calculation counts</h3></div>
        <p className="rr-body text-[13.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-[64ch]">
          representments.com publishes one calculation, and every figure on every screen
          comes out of it. The definitions below say what each half of the
          division holds, so you can rebuild any number above from your own
          order and chargeback records.
        </p>
        <div className="rr-eq">
          <span>your rate =</span>
          chargebacks this month
          <span>÷</span>
          card sales settled this month
        </div>
        <Definitions items={[...DEFINITIONS, brandSourceDefinition(bundle)]} />
      </section>

      <section className="rr-panel mt-4">
        <div className="rr-cardh"><h3>What sits outside it</h3></div>
        <Definitions items={ABSENCES} />
        <Link href={`${basePath}/help`} className="rr-link mt-4 inline-block">More questions</Link>
      </section>

    </AppShell>
  );
}

/** The public (unauthenticated) help page keeps the same chrome without the
 * app shell's nav, since a visitor arriving from the listing has no session. */
export function PublicHelp() {
  return (
    <ShellFrame title="Help" subtitle="What the numbers mean and where they come from.">
      <section className="rr-panel">
        <div className="rr-cardh"><h3>Frequently asked</h3></div>
        {FAQ.map(({ q, a }, i) => (
          <div key={q} className="rr-qa">
            <div className="rr-qa-q">
              <span className="rr-qa-n">{String(i + 1).padStart(2, "0")}</span>
              {q}
            </div>
            <p className="rr-qa-a">{a}</p>
          </div>
        ))}
      </section>
      <section className="rr-panel mt-4">
        <div className="rr-cardh"><h3>Something else</h3></div>
        <p className="rr-body text-[13.5px] leading-relaxed text-[var(--color-pd-soft)] max-w-[62ch]">
          Email hello@representments.com with your store name and which screen you are
          on. A real person replies, usually the same working day.
        </p>
      </section>
    </ShellFrame>
  );
}
