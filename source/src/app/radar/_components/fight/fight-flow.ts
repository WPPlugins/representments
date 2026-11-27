import type { EvidenceElement } from "@/lib/ratio-radar/payments-core/evidence-readiness";
import type { FightChannelName } from "./fight-api-types";
import type { ReasonGroup } from "../stage-a-model";
import { evidenceMark } from "@/lib/ratio-radar/payments-core/verdict-copy";
import { monthDay } from "@/lib/ratio-radar/store-zone";

/**
 * The guided Fight (v16, frozen 2026-11-13): five steps, the evidence the
 * bank looks for, and the meter over it. Pure, so the three platforms say the
 * same thing and only the platform's data differs.
 */

export const FIGHT_STEPS = ["What happened", "What we found", "Questions", "Check and send", "Sent"] as const;

/** Step names as the progress line shows them. Shopify's submit is held: a
 *  placed response is on the chargeback, not sent, until Shopify sends it. */
export function fightSteps(channel: "shopify" | "stripe" | "woo"): readonly string[] {
  return channel === "shopify" ? [...FIGHT_STEPS.slice(0, 3), "Check and place", "On your chargeback"] : FIGHT_STEPS;
}

export interface FightEvidenceRow {
  id: string;
  label: string;
  state: "found" | "missing";
}

const DELIVERY_IDS = new Set(["delivery", "tracking"]);
/** A bare date as written; an instant in the store's zone (UTC when none). */
const dateOf = (iso: string | null | undefined, tz?: string): string | null => monthDay(iso, { month: "short", day: "numeric" }, tz);

/**
 * The evidence rows in the platform's truth:
 * - a row we could not check (`present` null) is hidden;
 * - Shopify says "Delivered on <date>" when it gave a delivery date;
 * - Stripe and WooCommerce never confirm a delivery, so delivery and tracking
 *   read "Tracking number on file" (one row);
 * - Stripe says payment, never order;
 * - WooCommerce sends no earlier orders, so that row is hidden there.
 */
export function fightEvidence(elements: EvidenceElement[], o: { channel: FightChannelName; deliveredAt: string | null | undefined }): FightEvidenceRow[] {
  const out: FightEvidenceRow[] = [];
  for (const e of elements) {
    if (e.present == null) continue;
    if (o.channel === "woo" && e.id === "prior") continue;
    const state = e.present ? "found" : "missing";
    let label = e.label;
    if (DELIVERY_IDS.has(e.id)) {
      if (o.channel === "shopify") {
        const on = dateOf(o.deliveredAt);
        if (e.present && on && e.id === "delivery") label = `Delivered on ${on}`;
      } else {
        label = e.present ? "Tracking number on file" : "Tracking number";
      }
    }
    if (o.channel === "stripe") label = label.replace(/\borders\b/g, "payments").replace(/\border\b/g, "payment").replace(/\bOrder\b/g, "Payment");
    const twin = out.find((r) => r.label === label);
    if (twin) {
      if (state === "found") twin.state = "found";
      continue;
    }
    out.push({ id: e.id, label, state });
  }
  return out;
}

/** Evidence rows a live question fills when answered (Stripe check 4, m1):
 *  the shipment question gives the carrier and tracking number. */
export const QUESTION_FILLS: Readonly<Record<string, readonly string[]>> = { shipment: ["tracking", "delivery"] };
/** Answers that fill nothing: a plain No, or shipped without tracking. */
const FILLS_NOTHING = new Set(["no", "no_tracking"]);
export const answerFills = (picked: string | undefined) => !FILLS_NOTHING.has(picked ?? "");

/**
 * Answers that give the bank nothing it looks for (Shopify Build 1b, finding
 * 1). Atlas words every no positively ("No — we have no record of contact"),
 * so a no is rarely the id "no": it is any choice whose label opens with No,
 * or one of the ids that say the merchant cannot show it.
 */
const GIVES_NOTHING = new Set(["no", "no_record", "not_offered", "neither", "does_not_match", "unknown", "no_tracking", "not_delivered", "none"]);

/** Whether an answered question adds to the meter: a yes does, a no never
 *  does, and a tick list only when something on it is ticked. `picked` is
 *  the choice id tapped this visit, "none" for an empty tick list, or
 *  "saved" for an answer with no choice. */
export function answerHelps(
  q: { choices?: ReadonlyArray<{ id: string; label: string }>; saved?: { choice?: string; ticks?: string[] } },
  picked: string | undefined,
): boolean {
  const choice = picked && picked !== "saved" ? picked : q.saved?.choice;
  if (choice) {
    if (GIVES_NOTHING.has(choice)) return false;
    const label = q.choices?.find((c) => c.id === choice)?.label ?? "";
    return !/^No\b/.test(label);
  }
  if (picked === "saved" || picked === undefined) return !(Array.isArray(q.saved?.ticks) && q.saved!.ticks!.length === 0);
  return true;
}

/** The mark on a row the merchant's own answer fills, on every screen. */
export const FROM_ANSWER = "From your answer";

/** The evidence row ids the merchant's saved answers fill (Stripe check 5,
 *  m3): the one rule Fight, Decide and the panel mark rows by. */
export function rowsFilledByAnswers(answers: Readonly<Record<string, { choice?: string } | null | undefined>>): Set<string> {
  const out = new Set<string>();
  for (const [qid, ids] of Object.entries(QUESTION_FILLS)) {
    const a = answers[qid];
    if (a && answerFills(a.choice)) for (const id of ids) out.add(id);
  }
  return out;
}

/** Fight's rows, each with the mark every screen prints: Found, the
 *  merchant's answer, or Missing. */
export function markedEvidence(
  elements: EvidenceElement[],
  filled: ReadonlySet<string>,
  o: { channel: FightChannelName; deliveredAt: string | null | undefined },
): Array<FightEvidenceRow & { mark: string; fromAnswer: boolean }> {
  return fightEvidence(elements, o).map((r) => {
    const fromAnswer = r.state === "missing" && filled.has(r.id);
    return { ...r, fromAnswer, mark: r.state === "found" ? evidenceMark(true) : fromAnswer ? FROM_ANSWER : evidenceMark(false) };
  });
}

/** Found evidence plus answered questions, over evidence plus questions:
 *  each question covers something the bank looks for on this chargeback. */
export function fightMeter(rows: FightEvidenceRow[], q: { asked: number; answered: number }): { got: number; total: number } {
  return { got: rows.filter((r) => r.state === "found").length + q.answered, total: rows.length + q.asked };
}

const WHAT: Partial<Record<ReasonGroup, string>> = {
  Fraud: "The customer’s bank says the cardholder didn’t make this purchase.",
  "Not received": "The customer’s bank says this purchase never arrived.",
  "Not as described": "The customer’s bank says the item wasn’t as described.",
  Inquiry: "The customer’s bank is asking for details of this purchase.",
  Duplicate: "The customer’s bank says the customer was charged twice.",
  "Cancelled or refunded": "The customer’s bank says this purchase was cancelled or should have been refunded.",
};

export function whatHappened(reason: ReasonGroup): string {
  return WHAT[reason] ?? "The customer’s bank has raised a chargeback on this purchase.";
}

/** What the response holds, as the Check and send step lists it. */
export function includedLines(orderWord: "Order" | "Payment", rows: FightEvidenceRow[], answers: number, files: number): string[] {
  const out = [`Customer and ${orderWord.toLowerCase()} details`, ...rows.filter((r) => r.state === "found").map((r) => r.label)];
  if (answers > 0) out.push(answers === 1 ? "1 answer from you" : `${answers} answers from you`);
  if (files > 0) out.push(files === 1 ? "1 file" : `${files} files`);
  return out;
}

export function sentLine(sentAt: string, timeZone?: string): string {
  return `Sent to the bank on ${dateOf(sentAt, timeZone) ?? "the day you sent it"}.`;
}
