/**
 * The version of the terms a merchant accepts, recorded on every row of
 * terms_acceptances (master build plan item 9).
 *
 * It is the effective date on the live terms page (messages/en/terms.json,
 * `effectiveDate`), as YYYY-MM-DD. terms-acceptance.test.ts fails if the two
 * disagree, so a change to the terms date must change this too, and every
 * merchant who accepted an older version then needs to re-accept
 * (`needsReaccept`).
 */
export const TERMS_VERSION = "2026-11-26";
