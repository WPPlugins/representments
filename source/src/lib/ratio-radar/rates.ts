/**
 * The rate-reporting floor, and the one helper that applies it.
 *
 * This lives in a plain module rather than in the dashboard kit because both
 * sides of the React Server Component boundary need it: the embedded app's
 * client components read it, and the marketing product shot is a server
 * component. A server component importing a constant from a `"use client"`
 * module does not get the constant — it gets a client-reference proxy — so
 * `total >= MIN_RATE_SAMPLE` silently evaluates false and every row vanishes.
 * That is not reproducible under Vitest, which has no RSC boundary, so keeping
 * the value here is the guard rather than a test.
 */

/**
 * Below this many resolved disputes, a win rate is noise dressed up as
 * insight — "100%" off a single win is technically true and destroys trust
 * with anyone who knows payments. Suppress the number rather than qualify it.
 */
export const MIN_RATE_SAMPLE = 10;

/** A win rate, or null when the sample is too small to state. */
export function ratePct(rate: number | null, sample: number): string | null {
  if (rate == null || sample < MIN_RATE_SAMPLE) return null;
  return `${Math.round(rate * 100)}%`;
}
