import type { CaseRow } from "@/app/radar/_components/stage-a-model";
import type { RrTierId } from "@/lib/ratio-radar/product";
import { FIXED_LINES } from "./copy";
import { fill, type Piece } from "./items";
import { marloTime } from "./time";

/**
 * Marlo speaks first (cards section D), with fixed lines only:
 * - the first visit after install, with the introduction until it has shown;
 * - 1 day left (ruling 30): the exact WooPayments deadline is 24 hours away or
 *   less and has not passed, once per chargeback. The screens' 5-day red
 *   (URGENT_DAYS) is a different rule and is not read here;
 * - new since the last visit, once per visit;
 * - won since the last visit, once per visit (founder 2026-11-27);
 * - a higher-plan line (Stage 4), once per topic, ever: the Fight line where
 *   Plans stands in for Fight. It has no button: the merchant is on Plans.
 * Every slot is a string the screen printed for the same row (cards note 1).
 */

/** The visit record as the plugin returns it (class-representments-marlo.php). */
export interface VisitView {
  /** The open ids the last visit saw; null on the first visit, so nothing is new. */
  previous: string[] | null;
  said: string[];
  told: string[];
  /** The told ids told this visit: a tap may show them again (Stage 3 fix 3). */
  toldNow?: string[];
  /** The higher-plan topics already said, kept for good. Absent from an older plugin's answer: then no line is said. */
  topics?: string[];
  welcomed: boolean;
  introduced: boolean;
  quiet: boolean;
}

/** The higher-plan topics Marlo has a line for (the plugin keeps the same list: Representments_Marlo::TOPICS). */
export const TOPICS = ["fight"] as const;
export type Topic = (typeof TOPICS)[number];
const TOPIC_LINE: Record<Topic, string> = { fight: FIXED_LINES.higherFight };

type DueVariant = "dueChargeback" | "dueInquiry" | "dueNotUsd";
export type Moment =
  | { kind: "welcome"; intro: boolean; /** false: the store has no figures yet (Stage 3 fix 1). */ figures?: false }
  | { kind: "due"; /** marloKey of the row: the told flag's key. */ id: string; /** The deadline, ms: an open panel drops the line once it passes (Item 4 fix 3). */ at: number; variant: DueVariant; slots: Record<string, string>; button: string; href: string }
  | { kind: "new"; ids: string[]; text: string; button: string; href: string }
  | { kind: "won"; id: string; slots: Record<string, string>; button: string; href: string }
  | { kind: "plan"; topic: Topic };

export const DAY_MS = 24 * 3600_000;

/**
 * The key Marlo's memory keeps a chargeback under: its WooPayments id. A store
 * that connects starts reading ids as "<siteId>:dp_…" (woocommerce/adapter.ts),
 * so the prefix is dropped, and dp_… and <siteId>:dp_… are the same chargeback.
 * WooPayments ids hold no ":". The plugin keeps stored ids the same way
 * (Representments_Marlo::key).
 */
export function marloKey(id: string): string {
  return id.slice(id.lastIndexOf(":") + 1);
}

/** A chargeback the store has won, as the screens name it. */
export interface WonRow { id: string; ref: string; amountCents: number; orderId?: string | null }

export function speakFirst(
  m: { open: CaseRow[]; /** Chargebacks now won: the line names those open at the last visit. */ won?: WonRow[]; now: Date; timeZone: string | undefined },
  v: VisitView,
  o: { plan: RrTierId; usd: boolean; money: (cents: number) => string; base: string; /** Where a chargeback opens on the free plan (Decide locked), from its key and its order (Shopify's order page); WooPayments when absent. */ freeHref?: (key: string, orderId: string | null) => string; /** A tap: bring back a warning told this visit. */ recall?: boolean; /** false: no figures read yet. */ figures?: boolean; /** The locked screen the merchant is on, if any. */ topic?: Topic | null },
): Moment[] {
  const out: Moment[] = [];
  if (!v.welcomed) out.push({ kind: "welcome", intro: !v.introduced, ...(o.figures === false ? { figures: false as const } : {}) });

  const now = m.now.getTime();
  const toldNow = new Set(o.recall ? v.toldNow ?? [] : []);
  const told = new Set(v.told.filter((id) => !toldNow.has(id)));
  const due = m.open
    .map((r) => ({ r, at: r.dueBy && !/^\d{4}-\d{2}-\d{2}$/.test(r.dueBy) ? Date.parse(r.dueBy) : NaN }))
    .filter(({ r, at }) => at > now && at - now <= DAY_MS && !told.has(marloKey(r.id)))
    .sort((a, b) => a.at - b.at);
  for (const { r, at } of due) {
    const time = marloTime(r.dueBy, m.timeZone);
    if (m.timeZone === undefined || time === null || r.dueDate === null) continue;
    const variant: DueVariant = r.stage === "inquiry" ? "dueInquiry" : o.usd ? "dueChargeback" : "dueNotUsd";
    const fight = o.plan === "premium";
    out.push({
      kind: "due", id: marloKey(r.id), at, variant,
      slots: { ref: r.ref, time, date: r.dueDate, ...(variant === "dueChargeback" ? { amount: o.money(r.amountCents) } : {}) },
      button: fight ? FIXED_LINES.dueButtonFight : FIXED_LINES.dueButtonOther,
      // The same links the screen's own row uses (StageAScreens fightHref, decideHref).
      // On Measure Decide is locked, so the chargeback opens in WooPayments.
      href: fight ? `${o.base}/fight/${encodeURIComponent(r.id)}`
        : o.plan === "free" ? (o.freeHref ?? wooPaymentsDisputeUrl)(marloKey(r.id), r.orderId ?? null)
        : `${o.base}/decide?case=${encodeURIComponent(r.id)}`,
    });
  }

  if (v.previous !== null && !v.said.includes("new")) {
    const before = new Set(v.previous);
    const fresh = m.open.filter((r) => !before.has(marloKey(r.id)));
    if (fresh.length) {
      const inq = fresh.filter((r) => r.stage === "inquiry").length;
      const cents = fresh.reduce((s, r) => s + r.amountCents, 0);
      out.push({
        kind: "new", ids: fresh.map((r) => r.id), text: newSinceText(fresh.length - inq, inq, o.usd ? o.money(cents) : null),
        button: FIXED_LINES.newButton, href: o.base === "#" ? "#/" : o.base,
      });
    }
  }

  // Won since the last visit (founder 2026-11-27), once per visit, in USD.
  // "See the result" opens the chargeback on the platform, where its result is.
  if (v.previous !== null && o.usd && !v.said.includes("won")) {
    const before = new Set(v.previous);
    for (const r of m.won ?? []) {
      const key = marloKey(r.id);
      if (!before.has(key)) continue;
      out.push({
        kind: "won", id: key, slots: { ref: r.ref, amount: o.money(r.amountCents) },
        button: FIXED_LINES.wonButton, href: (o.freeHref ?? wooPaymentsDisputeUrl)(key, r.orderId ?? null),
      });
    }
  }

  if (o.topic && v.topics && !v.topics.includes(o.topic)) out.push({ kind: "plan", topic: o.topic });
  return out;
}

/**
 * A chargeback in WooPayments, relative to wp-admin/admin.php where the app
 * runs. WooPayments registers /payments/disputes/details (client/index.js,
 * includes/admin/class-wc-payments-admin.php) and reads ?id= as the dispute
 * id, then forwards to that dispute's transaction (client/disputes/
 * redirect-to-transaction-details/index.tsx, Automattic/woocommerce-payments
 * develop at dd56d4ab8, read 2026-11-22; not checked on a live store).
 */
export function wooPaymentsDisputeUrl(disputeId: string): string {
  return `admin.php?page=wc-admin&path=${encodeURIComponent("/payments/disputes/details")}&id=${encodeURIComponent(disputeId)}`;
}

/** Speak-first line 3 in the top line's forms (SA:71-77): "1 new chargeback", "2 new inquiries". */
export function newSinceText(c: number, i: number, amount: string | null): string {
  const n = (k: number, one: string, many: string) => `${k.toLocaleString("en-US")} new ${k === 1 ? one : many}`;
  const subject = [c > 0 ? n(c, "chargeback", "chargebacks") : null, i > 0 ? n(i, "inquiry", "inquiries") : null].filter(Boolean).join(" and ");
  return `Since your last visit, ${subject} ${c + i === 1 ? "has" : "have"} come in${amount ? `, worth ${amount}` : ""}.`;
}

/** The words of a moment, with its slots marked. */
export function momentText(m: Moment): Piece[] {
  if (m.kind === "welcome") return [{ text: m.figures === false ? FIXED_LINES.noFigures : FIXED_LINES.firstVisit }];
  if (m.kind === "new") return [{ text: m.text }];
  if (m.kind === "plan") return [{ text: TOPIC_LINE[m.topic] }];
  if (m.kind === "won") return fill(FIXED_LINES.won, m.slots);
  return fill(FIXED_LINES[m.variant], m.slots);
}
