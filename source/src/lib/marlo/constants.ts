/**
 * The constants Marlo's cards cite, as written in their approved text. Kept
 * here, not imported from the engine (payments-core/prescribe.ts must never
 * reach the plugin build); constants.test.ts pins each to its source.
 */
/** "$25 or more" (cards 20; prescribe DEFAULT_MIN_FIGHT_CENTS). */
export const MIN_FIGHT_CENTS = 2_500;
/** "an even chance" (card 20; prescribe DEFAULT_DEFLECTION_THRESHOLD). */
export const EVEN_CHANCE = 0.5;
/** "5 days or fewer", "within 5 days" (cards 3, 8, 9, 19; stage-a URGENT_DAYS). */
export const URGENT_DAYS = 5;
/** "the last 90 days" (cards 1, 4, 5, 6, 11, 12, 15, 21-24). */
export const PERIOD_DAYS = 90;
/** "The five largest reasons are named" (card 15). */
export const TOP_ROWS = 5;
/** "Paying yearly costs ten times the monthly price" (card 25). */
export const YEARLY_MONTHS = 10;
/** "at least half of the chargebacks name a product" (card 24). */
export const PRODUCT_SHARE = 0.5;
/** "Fight takes five steps" (card 31). */
export const FIGHT_STEPS = 5;
