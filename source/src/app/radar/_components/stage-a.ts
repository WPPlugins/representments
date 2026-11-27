import { formatUsd } from "@/lib/currency";
import { describeDeadline } from "@/lib/ratio-radar/deadline";
import { monthDay } from "@/lib/ratio-radar/store-zone";
import { isTooSmall, type VerdictKey } from "@/lib/ratio-radar/payments-core/verdict-copy";

/**
 * The Stage A rules every app screen shares (optimization report items 2, 5,
 * 6, 9, 10): days left instead of a date, the next 14 days, one sentence that
 * says what to do today, ranked breakdowns, and the tracker on each
 * chargeback. Pure, so Shopify, Stripe and WooCommerce cannot disagree.
 */

/** A deadline within this many days is the one thing coloured purple. */
export const URGENT_DAYS = 5;
/** The Overview's "Due next" window. */
export const DUE_NEXT_DAYS = 14;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** A platform deadline as an instant. A bare date runs to the end of that UTC
 *  day: the response is still due on the due date itself (fight-screen.ts). */
function dueInstant(dueBy: string | null | undefined): string | null {
  if (!dueBy) return null;
  return DATE_ONLY.test(dueBy) ? `${dueBy}T23:59:59Z` : dueBy;
}

export interface DaysLeft {
  /** "3 days left", "due today", "closed today" or "past due". */
  label: string;
  /** Whole days remaining; negative once passed. */
  days: number;
  past: boolean;
  /** Due within URGENT_DAYS and not yet passed. */
  urgent: boolean;
}

/** Days left on a deadline, or null when the platform gave none. Never a
 *  manufactured deadline (deadline.ts rule 1). */
export function daysLeft(dueBy: string | null | undefined, now: Date, timeZone?: string): DaysLeft | null {
  const d = describeDeadline(dueInstant(dueBy), now, timeZone);
  if (!d) return null;
  const past = d.urgency === "overdue";
  return { label: d.label, days: d.daysLeft, past, urgent: !past && d.daysLeft <= URGENT_DAYS };
}

/** The verdict every screen names (payments-core/verdict-copy.ts). */
export type Verdict = VerdictKey;

/** What every screen knows about one open chargeback or inquiry. */
export interface ActionRow {
  id: string;
  amountCents: number;
  dueBy: string | null;
  /** Decide's call where the plan has one; null on Measure (free plan). */
  verdict: Verdict | null;
  stage: "open" | "inquiry";
}

/** Open rows due in the next 14 days, soonest first. Passed and undated rows
 *  are not "due next". */
export function dueNext<T extends Pick<ActionRow, "dueBy">>(rows: T[], now: Date, days = DUE_NEXT_DAYS, timeZone?: string): T[] {
  return rows
    .map((r) => ({ r, d: daysLeft(r.dueBy, now, timeZone) }))
    .filter(({ d }) => d != null && !d.past && d.days <= days)
    .sort((a, b) => Date.parse(dueInstant(a.r.dueBy)!) - Date.parse(dueInstant(b.r.dueBy)!))
    .map(({ r }) => r);
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const word = (n: number) => (n < WORDS.length ? WORDS[n] : n.toLocaleString("en-US"));
const dollars = (cents: number) => formatUsd(Math.round(cents / 100));

/** "3 chargebacks", "1 chargeback and 1 inquiry". */
function subject(rows: ActionRow[]): string {
  const inq = rows.filter((r) => r.stage === "inquiry").length;
  const cb = rows.length - inq;
  const n = (k: number, one: string, many: string) => `${k.toLocaleString("en-US")} ${k === 1 ? one : many}`;
  return [cb > 0 ? n(cb, "chargeback", "chargebacks") : null, inq > 0 ? n(inq, "inquiry", "inquiries") : null]
    .filter(Boolean).join(" and ");
}

const sum = (rows: ActionRow[]) => rows.reduce((n, r) => n + r.amountCents, 0);
const isAre = (rows: ActionRow[]) => (rows.length === 1 ? "is" : "are");

/** "Fight two. One has a low chance of winning." / "Fight it." / "Fight both." A case
 *  below the line is never told to refund (founder ruling 2026-11-24), and one
 *  under $25 is too small to fight, never a low chance (PR 1207 review M2). */
function verdictMix(rows: ActionRow[]): string {
  type Bucket = "Fight" | "Low" | "Small" | "Accept";
  const bucket = (r: ActionRow): Bucket | null =>
    r.verdict == null ? null : isTooSmall(r.verdict, r.amountCents) ? "Small" : r.verdict === "Refund" ? "Low" : r.verdict === "Fight" || r.verdict === "Accept" ? r.verdict : null;
  const order: Bucket[] = ["Fight", "Low", "Small", "Accept"];
  const parts = order
    .map((v) => ({ v, n: rows.filter((r) => bucket(r) === v).length }))
    .filter((p) => p.n > 0);
  const state = (v: Bucket, n: number, alone: boolean): string => {
    const what = v === "Low" ? "a low chance of winning" : "too small to fight";
    const verb = v === "Low" ? (n === 1 ? "has" : "have") : n === 1 ? "is" : "are";
    const who = alone ? (n === 1 ? "It" : n === 2 ? "Both" : `All ${word(n)}`) : n === 1 ? "One" : `${word(n).charAt(0).toUpperCase()}${word(n).slice(1)}`;
    return `${who} ${verb} ${what}.`;
  };
  if (parts.length === 1) {
    const { v, n } = parts[0];
    if (v === "Low" || v === "Small") return state(v, n, true);
    return n === 1 ? `${v} it.` : n === 2 ? `${v} both.` : `${v} all ${word(n)}.`;
  }
  const acts = parts.filter((p) => p.v === "Fight" || p.v === "Accept").map((p) => `${p.v.toLowerCase()} ${word(p.n)}`).join(", ");
  const notes = parts.filter((p) => p.v === "Low" || p.v === "Small").map((p) => state(p.v, p.n, false)).join(" ");
  if (!acts) return notes;
  return `${acts.charAt(0).toUpperCase()}${acts.slice(1)}.${notes ? ` ${notes}` : ""}`;
}

/** "today", "tomorrow" or "in 3 days": one deadline's days left, never the
 *  urgency window (Build 1b finding 8). */
export function dueWhen(days: number): string {
  if (days <= 0) return "today";
  return days === 1 ? "tomorrow" : `in ${days} days`;
}

/** A screen head's due part, from the same days left the case cards show:
 *  "due in 3 days" for one, "the first is due in 3 days" for several. Null
 *  when nothing is dated and still open. */
export function firstDueLine(rows: Array<{ days: number | null }>): string | null {
  const days = rows.map((r) => r.days).filter((d): d is number => d != null && d >= 0);
  if (days.length === 0) return null;
  const when = dueWhen(Math.min(...days));
  return rows.length === 1 ? `due ${when}` : `the first is due ${when}`;
}

function firstDue(rows: ActionRow[], now: Date, timeZone?: string): string | null {
  const first = dueNext(rows, now, Number.MAX_SAFE_INTEGER, timeZone)[0];
  const d = first ? daysLeft(first.dueBy, now, timeZone) : null;
  if (!d) return null;
  if (d.days <= 0) return "The first is due today.";
  return d.days === 1 ? "The first is due tomorrow." : `The first is due in ${d.days} days.`;
}

function soonLead(rows: ActionRow[], now: Date, timeZone?: string): string {
  const first = Math.min(...rows.map((r) => daysLeft(r.dueBy, now, timeZone)?.days ?? Number.MAX_SAFE_INTEGER));
  const head = `${subject(rows)} worth ${dollars(sum(rows))}`;
  return rows.length === 1 ? `${head} is due ${dueWhen(first)}.` : `${head} are due, the first ${dueWhen(first)}.`;
}

export interface ActionLine {
  /** The sentence that states the situation, set in weight. */
  lead: string;
  /** The instruction that follows it, or null. */
  next: string | null;
  /** Something is due within URGENT_DAYS: the one place purple is earned. */
  urgent: boolean;
}

/**
 * The one sentence at the top of every screen. It picks the most valuable
 * action today: what is due within five days first (a missed deadline is a
 * certain loss), then the money worth fighting. Covered and past-due rows are
 * left out, since nothing the merchant does changes them. Limits rank third
 * in the report; no limit line exists until Stage B (rulings B2, B5).
 */
export function actionSentence(rows: ActionRow[], now: Date, timeZone?: string): ActionLine {
  const p = pickAction(rows, now, timeZone);
  switch (p.branch) {
    case "none": return { lead: "No chargebacks need you right now.", next: null, urgent: false };
    case "soon": return {
      lead: soonLead(p.rows, now, timeZone),
      next: p.rows.every((r) => r.verdict != null) ? verdictMix(p.rows) : "Respond before the deadline.",
      urgent: true,
    };
    case "fight": return {
      lead: `${subject(p.rows)} worth ${dollars(sum(p.rows))} ${p.rows.length === 1 ? "is" : "are"} worth fighting.`,
      next: firstDue(p.rows, now, timeZone),
      urgent: false,
    };
    case "decided": return {
      lead: `${subject(p.rows)} worth ${dollars(sum(p.rows))} ${isAre(p.rows)} open.`,
      next: p.rows.length === 1 ? "It is not worth fighting." : "None is worth fighting.",
      urgent: false,
    };
    default: return { lead: `${subject(p.rows)} worth ${dollars(sum(p.rows))} ${isAre(p.rows)} open.`, next: firstDue(p.rows, now, timeZone), urgent: false };
  }
}

export type ActionBranch = "none" | "soon" | "fight" | "decided" | "open";

/** Which of actionSentence's branches applies, and the rows it speaks of. */
function pickAction(rows: ActionRow[], now: Date, timeZone?: string): { branch: ActionBranch; rows: ActionRow[] } {
  const live = rows.filter((r) => r.verdict !== "Covered" && !daysLeft(r.dueBy, now, timeZone)?.past);
  if (live.length === 0) return { branch: "none", rows: [] };
  const soon = live.filter((r) => daysLeft(r.dueBy, now, timeZone)?.urgent);
  if (soon.length > 0) return { branch: "soon", rows: soon };
  const fights = live.filter((r) => r.verdict === "Fight");
  if (fights.length > 0) return { branch: "fight", rows: fights };
  if (live.every((r) => r.verdict != null)) return { branch: "decided", rows: live };
  return { branch: "open", rows: live };
}

/**
 * The branch actionSentence took and the two parts of its lead, exactly as
 * printed there ("1 chargeback", "$186"), for Marlo's card 3 working line.
 */
export function actionBasis(rows: ActionRow[], now: Date, timeZone?: string): { branch: ActionBranch; subject: string; amount: string } {
  const p = pickAction(rows, now, timeZone);
  return { branch: p.branch, subject: subject(p.rows), amount: dollars(sum(p.rows)) };
}

export type BreakdownUnit = "value" | "count";
export interface BreakdownItem { name: string; value: number; count: number; share: number }

/**
 * Ranked bars for one dimension (reason, card brand, bank). Rows the platform
 * did not name are left out of the bars and counted in `named` against
 * `total`, so a partial read says so instead of padding a bar.
 */
export function breakdown(rows: Array<{ amountCents: number; key: string | null }>, unit: BreakdownUnit) {
  const groups = new Map<string, { value: number; count: number }>();
  for (const r of rows) {
    if (!r.key) continue;
    const g = groups.get(r.key) ?? { value: 0, count: 0 };
    g.value += r.amountCents;
    g.count += 1;
    groups.set(r.key, g);
  }
  const list = [...groups].map(([name, g]) => ({ name, ...g }));
  const metric = (i: { value: number; count: number }) => (unit === "value" ? i.value : i.count);
  const whole = list.reduce((n, i) => n + metric(i), 0);
  const items: BreakdownItem[] = list
    .sort((a, b) => metric(b) - metric(a) || a.name.localeCompare(b.name))
    .map((i) => ({ ...i, share: whole > 0 ? metric(i) / whole : 0 }));
  const named = rows.filter((r) => r.key).length;
  return { items, named, total: rows.length };
}

/** A bare date as written; an instant in the store's zone (UTC when none). */
const shortDateIn = (iso: string | null | undefined, tz?: string): string | null => monthDay(iso, { month: "short", day: "numeric" }, tz);

export type StepState = "done" | "next" | "todo" | "missed";
export interface TrackerStep { label: string; state: StepState; date: string | null }

export interface TrackerInput {
  openedAt: string | null;
  dueBy: string | null;
  /** When the platform recorded the response, where it says. */
  respondedAt: string | null;
  /** A response has gone in (Fight's submitted, or a respondedAt). */
  responded: boolean;
  outcome: "won" | "lost" | null;
  decidedAt: string | null;
}

/**
 * Three steps: opened, responded, won or lost, each with its date where the
 * platform gives one (Shopify: initiatedAt, evidenceSentOn, finalizedOn;
 * Stripe and Woo give the status with no dates). No date is ever invented. A
 * deadline that passed with no response counts as lost, as it will be.
 */
export function trackerSteps(t: TrackerInput, now: Date, timeZone?: string): TrackerStep[] {
  const shortDate = (iso: string | null | undefined) => shortDateIn(iso, timeZone);
  const opened: TrackerStep = { label: "Opened", state: "done", date: shortDate(t.openedAt) };
  const responded = t.responded || t.respondedAt != null;
  if (t.outcome) {
    return [
      opened,
      responded ? { label: "Responded", state: "done", date: shortDate(t.respondedAt) } : { label: "Not responded", state: "missed", date: null },
      { label: t.outcome === "won" ? "Won" : "Lost", state: "done", date: shortDate(t.decidedAt) },
    ];
  }
  if (responded) {
    return [
      opened,
      { label: "Responded", state: "done", date: shortDate(t.respondedAt) },
      { label: "Won or lost", state: "next", date: null },
    ];
  }
  const due = daysLeft(t.dueBy, now, timeZone);
  if (due?.past) {
    return [
      opened,
      { label: "Not responded", state: "missed", date: null },
      { label: "Lost, deadline missed", state: "done", date: shortDate(t.dueBy) },
    ];
  }
  return [
    opened,
    { label: "Responded", state: "next", date: due?.label ?? null },
    { label: "Won or lost", state: "todo", date: null },
  ];
}

const CLAIM_NOUN: Record<string, [string, string]> = {
  Fraud: ["fraud claim", "fraud claims"],
  "Not received": ["not-received claim", "not-received claims"],
  "Not as described": ["not-as-described claim", "not-as-described claims"],
  Duplicate: ["duplicate-charge claim", "duplicate-charge claims"],
};

/**
 * The brief's main button in words, as v16 has it ("Fight the 2 fraud
 * claims"): the chargebacks to fight that are due within URGENT_DAYS, or every one to
 * fight when none is. Null when there is nothing to fight.
 */
export function fightButtonLabel(rows: Array<{ reason: string; urgent: boolean; days?: number | null; verdict: Verdict | null }>): string | null {
  const fights = rows.filter((r) => r.verdict === "Fight");
  if (fights.length === 0) return null;
  const soon = fights.filter((r) => r.urgent);
  const xs = soon.length > 0 ? soon : fights;
  const one = xs.every((r) => r.reason === xs[0].reason) ? CLAIM_NOUN[xs[0].reason] : undefined;
  if (one) return xs.length === 1 ? `Fight the ${one[0]}` : `Fight the ${xs.length} ${one[1]}`;
  if (soon.length > 0) return xs.length === 1 ? (xs[0].days != null ? `Fight the one due ${dueWhen(xs[0].days)}` : "Fight the one due soonest") : `Fight the ${xs.length} due soonest`;
  return xs.length === 1 ? "Fight the chargeback" : `Fight all ${xs.length} chargebacks`;
}
