import type { ReadProblem } from "./ingest/adapter";

/**
 * What the platform let us read on this sync — the difference between "we
 * looked and found nothing" and "we could not look".
 *
 * Without this the two are indistinguishable at the UI, and they render
 * identically: a card-testing detector whose grouping keys came back null
 * finds zero bursts, which looks exactly like a clean store. That turns an
 * all-clear into a false statement to a paying merchant — the silent-failure
 * class that suspended the letters app in July 2026.
 *
 * Sourced from the adapter's own report (`readProblems()`), so nothing here
 * is a guess: Shopify names the field it withheld in the GraphQL `errors`
 * array, and `classifyGqlErrors` keeps the path.
 */
export interface DataAccess {
  /**
   * The platform withheld the fields card-testing groups orders on
   * (`Order.clientIp`, `Order.customer.id` — both Protected Customer Data).
   * Detection cannot run; a zero count means nothing.
   */
  cardTestingBlocked: boolean;
  /**
   * The platform withheld the card BIN (`CardPaymentDetails.bin`), so no
   * dispute can be traced to the cardholder's bank. The watchlist cannot
   * fill, however many disputes resolve.
   */
  bankIdentityBlocked: boolean;
}

/** Every read came back whole. The shape a fixture or a healthy sync gets. */
export const FULL_ACCESS: DataAccess = {
  cardTestingBlocked: false,
  bankIdentityBlocked: false,
};

/**
 * Does this read's withheld-field list name any of `leaves`?
 *
 * Shopify's error paths are dotted and carry array indices
 * ("orders.nodes.3.clientIp"), so match on path segments rather than the
 * whole string. A read that failed outright counts as blocked too: no data
 * came back at all, so we equally cannot claim we looked.
 */
function withheld(
  problems: ReadProblem[],
  read: string,
  leaves: string[],
): boolean {
  const problem = problems.find((p) => p.read === read);
  if (!problem) return false;
  if (problem.status === "failed") return true;
  return problem.fields.some((path) =>
    path.split(".").some((segment) => leaves.includes(segment)),
  );
}

/**
 * Reduce the adapter's read problems to the two facts the Defend screens
 * need. Deliberately narrow: this answers "may this panel claim it ran?",
 * not "what went wrong" — the operator health page already owns the latter.
 */
export function computeDataAccess(problems: ReadProblem[]): DataAccess {
  return {
    // Either key being withheld is enough. The detector groups on customer
    // and IP together, so losing one leaves it half-blind, and a half-blind
    // check has not earned the word "nothing".
    cardTestingBlocked: withheld(problems, "detection", ["clientIp", "customer"]),
    bankIdentityBlocked: withheld(problems, "disputes", ["bin", "paymentDetails"]),
  };
}
