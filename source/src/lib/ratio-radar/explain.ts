/**
 * Hover explainers for the dashboard.
 *
 * One entry per figure or panel a reader can hover. Written for the merchant,
 * which is also what makes them useful to whoever is presenting: on a screen
 * share the room reads what you hover, so the copy has to stand on its own.
 *
 * TWO HOUSE RULES, both enforced by explain.test.ts.
 *
 * SHORT. One or two plain sentences, under 300 characters. Rewritten wholesale
 * on 2026-09-02 on the operator's instruction: the entries had grown into
 * hedged paragraphs with a subordinate clause on every noun, and read like
 * software talking to itself rather than a person explaining a number. The old
 * guard set a 90-character FLOOR and a 460 ceiling, which is a rule that
 * manufactures padding; the floor is now 60 and the ceiling 300.
 *
 * SAY WHAT IT IS NOT. The second half is where this dashboard earns its keep:
 * "none projected" is not "you are under every limit", and a win probability is
 * not a promise. Brevity does not buy an exemption from the boundary; it just
 * has to fit in a clause.
 *
 * WE OWN OUR RATIOS. Operator ruling, 2026-09-06 — one calculation, applied
 * identically to all four brands, defined on the Calculations page. No entry
 * anchors ours to another party's figure, and that includes denying the
 * anchor: "Visa's own reading of the same month is not shown here" put Visa's
 * number in the merchant's head and positioned ours against it, and "ask your
 * acquirer for the number they report" sent them elsewhere for the real one.
 * A network may still be NAMED, because the brand panel prints a rate per
 * brand and has to say whose. The possessive and the deferral are what go.
 *
 * NO THRESHOLDS. Ruling B2, 2026-09-06: every published line is out of the
 * product and survives in marketing only. That covers prose as well as digits,
 * so an entry may not name a level, a limit or the point where payouts stop —
 * "past your acquirer's limit" states 0.70% without printing it. Numbers are
 * never hardcoded here either: the copy explains the figure, the screen
 * supplies it. No vendor or internal system names.
 */

export interface ExplainCopy {
  title: string;
  body: string;
}

export const EXPLAIN = {
  // ---------------------------------------------------------------- overview
  winRate: {
    title: "Win rate",
    body:
      "Chargebacks you won, out of every one that closed as won or lost. Cases still open are left out. A small sample moves a long way on one result.",
  },
  restraintCost: {
    title: "What fighting the rest would cost",
    body:
      "What you would spend fighting the chargebacks we say to leave. It is the cost of the fight-everything habit, and it does not count money you have lost.",
  },
  refundReason: {
    title: "Why we sometimes say refund",
    body:
      "A chargeback counts toward your rate the day it is filed, so winning it does not remove it. Refunding at the inquiry stage does. That is a trade of the sale against your rate, not a free win.",
  },
  patterns: {
    title: "Why these keep happening",
    body:
      "What is causing your recent chargebacks, and the change that fixes each one. Answering chargebacks never fixes this half of the problem.",
  },
  backedByHistory: {
    title: "Backed by order history",
    body:
      "Fraud claims from customers who bought from you before. Visa lets those earlier orders answer the claim, which is the strongest thing you can file. The rule is Visa's alone; Mastercard does not offer it.",
  },
  reasonsTracked: {
    title: "Reasons tracked",
    body:
      "How many chargeback reasons you have decided cases for. A reason with only a few outcomes is not yet a rate, so not all of them show a percentage.",
  },
  resolved: {
    title: "Resolved",
    body:
      "Chargebacks that have closed as won or lost. Open cases are not counted, so this lags what you filed most recently.",
  },
  // ------------------------------------------------------------------- ratio
  // `visaRatio` stood here and named a card network's own measure. The Measure
  // screen's Visa stat went with it (operator ruling, 2026-09-06): the brand
  // panel below already rates Visa, and the headline is now the store's own
  // rate, which `yourRatio` covers.
  // ---------------------------------------------------------------- disputes
  verdictSplit: {
    title: "What to do with each chargeback",
    body:
      "Every chargeback awaiting a decision, sorted into fight, refund and let go. Chargebacks you have already answered are not here.",
  },
  // ------------------------------------------------------------------- fraud
  cardTesting: {
    title: "Card testing",
    body:
      "Runs of orders that look like a script testing stolen cards: several from one buyer in a day, mostly small. We report them and never hold an order ourselves.",
  },
  doubleDip: {
    title: "Paid twice",
    body:
      "An order with both an open return and a chargeback. Pay both and the customer is refunded twice for one purchase. It does not mean they set out to defraud you.",
  },
  fraudPrevented: {
    title: "Fraud prevented",
    body:
      // "Risk we only estimated is excluded" was the closing sentence. The
      // meaning was right and the word was not: nothing here estimates
      // anything, and B3 keeps that word out of the product even in a
      // sentence disclaiming it.
      "The value of flagged orders you then recorded as fraud, plus the fees they would have carried. It counts what you did. Fraud you suspected and did not act on is not in it.",
  },
  gatewayExposure: {
    title: "Other payment methods",
    body:
      "Recent orders taken on payment methods outside the card networks. Chargebacks there never touch the rates on this dashboard.",
  },
  // ---------------------------------------------------------------- outcomes
  bankWatchlist: {
    title: "Bank watchlist",
    body:
      "Your win rate with each bank, worst first. Banks weigh evidence differently, so the one at the top is where a change pays most. A few cases is not yet a pattern.",
  },
  winByReason: {
    title: "Win rate by reason",
    body:
      "How you do on each chargeback reason. These rates sit behind every recommendation, and the spread between them is why you choose rather than fight everything.",
  },
  ledger: {
    title: "Recovered",
    body:
      "Money won back, plus fees avoided by refunding early. Closed cases only, so chargebacks still open are not in it and this lags your most recent work.",
  },
} as const satisfies Record<string, ExplainCopy>;

export type ExplainKey = keyof typeof EXPLAIN;
