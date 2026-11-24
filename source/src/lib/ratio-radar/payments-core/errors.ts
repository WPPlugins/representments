/**
 * A merchant with no settled volume yet is not a failure — it is a brand-new
 * or dormant store, and the honest answer is "nothing to report", not an
 * error. The engine throws this so callers can tell that apart from a read
 * that actually broke.
 *
 * This distinction is load-bearing: mapping every throw to "no data yet" is
 * how a paying merchant with hundreds of disputes gets shown the onboarding
 * screen while we quietly fail behind it.
 */
/** What the volume read saw before deciding there was nothing to compute. It
 *  reaches the first screen, which tells the merchant what was read. */
export interface StoreRead {
  /** 'YYYY-MM', newest first, exactly as the census stores them. */
  months: string[];
  ordersScanned: number;
  /** Successful SALE/CAPTURE transactions on any gateway, in all months read. */
  settlements: number;
}

export class InsufficientDataError extends Error {
  readonly kind = "insufficient_data" as const;
  /** Absent when the volume read never reported a census. */
  readonly read: StoreRead | null;

  constructor(message: string, read: StoreRead | null = null) {
    super(message);
    this.name = "InsufficientDataError";
    this.read = read;
  }
}

export function isInsufficientData(err: unknown): boolean {
  // instanceof is the primary check; the kind tag survives the structured
  // clone / re-throw boundaries that instanceof does not.
  return (
    err instanceof InsufficientDataError ||
    (typeof err === "object" &&
      err !== null &&
      (err as { kind?: string }).kind === "insufficient_data")
  );
}

/** The read on an insufficient-data error, or null. Reads the tag rather than
 *  the class, like the predicate above. */
export function insufficientDataRead(err: unknown): StoreRead | null {
  if (!isInsufficientData(err)) return null;
  const r = (err as { read?: StoreRead | null }).read;
  return r && Array.isArray(r.months) ? r : null;
}

/**
 * We could see the store's settlements and could not name the card behind any
 * of them.
 *
 * A third state, and it exists because the two that came before it are both
 * lies here. `InsufficientDataError` tells a trading merchant they have no
 * sales. A generic failure tells them the fault is ours and we have been
 * notified, which never resolves because nothing is broken — the payments
 * simply arrive under a method the ratio does not count.
 *
 * `methods` carries what was seen instead — a card brand we do not map, a
 * payment type that is not a card — so the merchant is told which, rather than
 * being handed a shrug. Operator ruling 2026-09-07: name the payment method.
 */
export class UnreadablePaymentsError extends Error {
  readonly kind = "unreadable_payments" as const;
  readonly methods: string[];

  constructor(message: string, methods: string[] = []) {
    super(message);
    this.name = "UnreadablePaymentsError";
    this.methods = methods;
  }
}

export function isUnreadablePayments(err: unknown): boolean {
  // Same belt and braces as isInsufficientData: instanceof first, the kind tag
  // for the boundaries instanceof does not survive.
  return (
    err instanceof UnreadablePaymentsError ||
    (typeof err === "object" &&
      err !== null &&
      (err as { kind?: string }).kind === "unreadable_payments")
  );
}

/** The payment methods on an unreadable-payments error, or [] for anything
 *  else. Reads the tag rather than the class so it survives the same
 *  boundaries the predicate above does. */
export function unreadablePaymentMethods(err: unknown): string[] {
  if (!isUnreadablePayments(err)) return [];
  const m = (err as { methods?: unknown }).methods;
  return Array.isArray(m) ? m.filter((x): x is string => typeof x === "string") : [];
}
