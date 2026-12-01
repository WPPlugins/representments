/**
 * Item 16 step 3 (founder approved 2026-11-26): one optional Fight question,
 * "Was this order placed by an AI shopping assistant?". A yes lets the
 * merchant attach the order confirmation, drawn behind the response like any
 * exhibit. It creates no Atlas requirement and changes no word of the letter;
 * the yeses are counted per channel as the volume signal for any further
 * agent work (master build plan, item 16).
 *
 * Asked on fraud and "not as described" chargebacks only: step 1 (2026-11-27)
 * found no platform signal for agent orders on Shopify or Stripe. Never asked
 * while an umbrella code's family is still unknown.
 *
 * Plain file, no server imports: the Fight client and server both read it.
 */
import type { Family } from "@/lib/atlas/codes";

/** Its own id, outside Atlas's question set; the answer route saves it on the dispute row. */
export const AI_ORDER_QUESTION_ID = "ai_shopping_assistant";

/** The founder-approved wording. Change it only with a new yes. */
export const AI_ORDER_QUESTION_TEXT = "Was this order placed by an AI shopping assistant?";

/** The upload slot's label, also printed over the image on the filed page. */
export const AI_ORDER_EXHIBIT_LABEL = "Order confirmation";

export type AiOrderAnswer = "yes" | "no";

/** The dispute read's view of the question: present only when it is asked. */
export interface AiOrderState {
  answer: AiOrderAnswer | null;
}

const ASKED_ON: ReadonlySet<Family> = new Set<Family>(["fraud", "not_as_described"]);

export function asksAiOrder(family: Family | null | undefined): boolean {
  return family != null && ASKED_ON.has(family);
}

/** A yes or a no, and nothing else: no fields, no ticks. */
export function readAiOrderChoice(answer: unknown): AiOrderAnswer | null {
  if (!answer || typeof answer !== "object" || Array.isArray(answer)) return null;
  const keys = Object.keys(answer);
  if (keys.length !== 1 || keys[0] !== "choice") return null;
  const choice = (answer as { choice?: unknown }).choice;
  return choice === "yes" || choice === "no" ? choice : null;
}
