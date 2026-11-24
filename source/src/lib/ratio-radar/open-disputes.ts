import type { RrDispute } from "./payments-core/types";
import { needsResponse } from "./payments-core/answered";

/**
 * A dispute still waiting on the merchant: open or an inquiry, and not
 * answered (payments-core/answered.ts, the one rule every screen uses).
 * Measure lists these with their due dates. An adapter that does not supply
 * the answered signals reads as not sent, so an unread field never hides a
 * dispute that needs a response.
 */
export function awaitingResponse(d: RrDispute): boolean {
  return needsResponse(d);
}
