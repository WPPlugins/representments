/**
 * Human-readable references for the records a merchant talks about on a call:
 * chargebacks, orders and returns.
 *
 * These are display labels, not identifiers. The platform's own id is what the
 * app stores and queries; this is what a merchant reads aloud to their acquirer
 * or types into the search box. So it has to be short, stable, and — the part
 * the previous scheme got wrong — unique.
 *
 * The previous scheme hashed an id into 8,999 slots and prefixed everything
 * `CB-`. On the demo store's 9,178 disputes that put 73.3% of them on a
 * reference some other dispute also carried, including 102 among the cases
 * still open: `CB-3757` was simultaneously a $159.13 Visa 10.4 and a $309.60
 * Mastercard 4853. Sequential platform ids walked the modulus in lockstep, so
 * the duplicates landed next to each other in a value-sorted list, and the
 * search box filters on this field. Orders, returns and chargebacks shared the
 * namespace on top of that, so one panel could read "Order CB-7538 ·
 * Chargeback CB-8336 · Return CB-3492" with no way to tell which kind of
 * record any of them named.
 *
 * Two changes:
 *
 * 1. **The kind is in the prefix.** `CB` chargeback, `OR` order, `RT` return.
 *    Records of different kinds can no longer be confused for one another even
 *    when their hashes agree.
 * 2. **The space is 2^40 per kind**, rendered as eight Crockford base-32
 *    characters in two groups of four. A merchant with 50,000 disputes has
 *    about a 1-in-900 chance of any two sharing a reference, against a near
 *    certainty under the old scheme. It is a hash, not a counter, so the
 *    guarantee is probabilistic — but it is a pure function of the platform id,
 *    which is what keeps a reference identical on every screen, across renders,
 *    across reseeds of the demo store, and across a merchant's whole history
 *    without any per-book state to assign or store.
 *
 * The alphabet omits I, L, O and U: the first three because they are misread as
 * 1, 1 and 0 over a phone, the fourth to keep accidental words out.
 *
 * The reference is not reversible into the platform id, and does not resemble
 * one: nobody will mistake `CB-K3F8-QM2X` for a Shopify GID or a Stripe `dp_`.
 */

/** Crockford base 32, minus the letters that are misheard or misread. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** The kinds of record that get a reference. */
export type CaseRefKind = "CB" | "OR" | "RT";

/**
 * FNV-1a over the id, finished with murmur3's fmix32 avalanche.
 *
 * The avalanche is the part that matters here. Plain FNV-1a on ids that differ
 * only in their last digits leaves that structure in the low bits, which is how
 * sequential platform ids used to produce sequential references.
 */
function hash32(raw: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * The reference a merchant sees for one record.
 *
 * Two independent 32-bit hashes supply the 40 bits: 32 from the first, 8 from
 * the second. 40 bits stays inside the exact-integer range, so the base-32
 * conversion needs no BigInt in a render path.
 */
export function caseRef(kind: CaseRefKind, raw: string): string {
  let v = hash32(raw, 2166136261) * 256 + (hash32(raw, 0x9e3779b9) & 0xff);
  let out = "";
  for (let i = 0; i < 8; i++) {
    out = ALPHABET[v % 32] + out;
    v = Math.floor(v / 32);
  }
  return `${kind}-${out.slice(0, 4)}-${out.slice(4)}`;
}
