import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import { typeChance, worthCents as worthOf } from "@/lib/ratio-radar/payments-core/verdict-copy";
import type { DisputePrescription, RrDispute } from "@/lib/ratio-radar/payments-core";
import { platformDisputeFee } from "@/lib/ratio-radar/payments-core/platform-fees";
import { isAnswered } from "@/lib/ratio-radar/payments-core/answered";
import { blockedSentence } from "@/lib/ratio-radar/payments-core/fight-blocked";
import { reasonLabel } from "@/lib/ratio-radar/reason-labels";
import { caseRef } from "@/lib/ratio-radar/case-ref";
import type { Channel } from "../_skin/CoBrand";
import { monthDay, formatInstant, localDay, normalizeTimeZone } from "@/lib/ratio-radar/store-zone";
import { daysLeft, actionSentence, actionBasis, URGENT_DAYS, type ActionRow, type ActionLine, type Verdict } from "./stage-a";

/**
 * Everything the Stage A screens (Overview, Measure, Decide) show, worked out
 * once from the bundle, so the three platforms and the three screens cannot
 * disagree. Pure: the clock and the platform come in as arguments.
 */

/** The period every "in this period" figure covers. Stage B adds 30 and 365. */
export const PERIOD_DAYS = 90;
/** The win rate is a guess below this many decided results, so it is hidden. */
export const MIN_DECIDED = 10;
/** Ranked breakdowns show this many rows, then "Other". */
export const TOP_ROWS = 5;

export type StandKey = "needs" | "waiting" | "won" | "lost" | "notFought";
export const STAND_LABELS: Record<StandKey, string> = {
  needs: "Needs response",
  waiting: "Waiting for the bank",
  won: "Won",
  lost: "Lost",
  notFought: "Not fought",
};

export type ReasonGroup = "Fraud" | "Not received" | "Not as described" | "Duplicate" | "Cancelled or refunded" | "Inquiry" | "Other";

/** One reason group per chargeback, in the words a merchant uses. */
export function reasonGroup(d: Pick<RrDispute, "status" | "category" | "reasonCode">): ReasonGroup {
  if (d.status === "inquiry") return "Inquiry";
  if (d.category === "fraud") return "Fraud";
  const l = reasonLabel(d.reasonCode).toLowerCase();
  if (l.includes("never received") || l.includes("not received") && !l.includes("refund")) return "Not received";
  if (l.includes("not as described") || l.includes("counterfeit") || l.includes("misrepresent")) return "Not as described";
  if (l.includes("charged twice") || l.includes("paid another way")) return "Duplicate";
  if (l.includes("cancel") || l.includes("refund") || l.includes("credit")) return "Cancelled or refunded";
  return "Other";
}

export const NETWORK_NAMES: Record<RrDispute["network"], string> = { visa: "Visa", mastercard: "Mastercard", amex: "Amex", discover: "Discover" };

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ms = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = Date.parse(DATE_ONLY.test(iso) ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(t) ? null : t;
};
const DAY = 86_400_000;
/** An instant as the store prints it: UTC unless the store's zone is given. */
const fmtDate = (t: number, opts: Intl.DateTimeFormatOptions, tz?: string) => formatInstant(t, opts, tz);
/** "Nov 24". A bare date prints as written; an instant in the store's zone. */
export const shortDate = (iso: string | null | undefined, tz?: string): string | null => monthDay(iso, { month: "short", day: "numeric" }, tz);

/** True once the merchant has answered the chargeback on the platform: the
 *  shared rule every screen uses (payments-core/answered.ts). */
export const answered = isAnswered;

/** Where one chargeback stands today. An unanswered chargeback whose deadline
 *  has passed is lost: that is what the bank will decide. */
export function standOf(d: RrDispute, now: Date): StandKey {
  if (d.status === "won") return "won";
  if (d.status === "lost") return "lost";
  if (d.status === "accepted" || d.status === "refunded") return "notFought";
  if (answered(d)) return "waiting";
  return daysLeft(d.evidenceDueBy, now)?.past ? "lost" : "needs";
}

export interface Group { name: string; value: number; count: number }
export interface Ranked { items: Group[]; totalValue: number; totalCount: number; named: number; total: number }

/** Ranked by value and by count, largest first, top 5 then "Other". */
const OTHER = "Other";

export function ranked(rows: Array<{ key: string | null; amountCents: number }>, top = TOP_ROWS): { value: Ranked; count: Ranked } {
  const groups = new Map<string, Group>();
  for (const r of rows) {
    if (!r.key) continue;
    const g = groups.get(r.key) ?? { name: r.key, value: 0, count: 0 };
    g.value += r.amountCents;
    g.count += 1;
    groups.set(r.key, g);
  }
  const named = rows.filter((r) => r.key).length;
  const make = (m: "value" | "count"): Ranked => {
    const sorted = [...groups.values()].sort((a, b) => b[m] - a[m] || a.name.localeCompare(b.name));
    // A group already called "Other" (reasonGroup's catch-all) joins the
    // overflow, so the breakdown names Other once, last.
    const ranks = sorted.filter((g) => g.name !== OTHER);
    const head = ranks.slice(0, top);
    const rest = [...ranks.slice(top), ...sorted.filter((g) => g.name === OTHER)];
    const items = rest.length > 0
      ? [...head, rest.reduce((o, g) => ({ ...o, value: o.value + g.value, count: o.count + g.count }), { name: OTHER, value: 0, count: 0 })]
      : head;
    return { items, totalValue: sorted.reduce((n, g) => n + g.value, 0), totalCount: sorted.reduce((n, g) => n + g.count, 0), named, total: rows.length };
  };
  return { value: make("value"), count: make("count") };
}

/** Whole-number percentages that add to 100 (largest remainder). */
export function shares(values: number[]): number[] {
  const t = values.reduce((a, b) => a + b, 0);
  if (t <= 0) return values.map(() => 0);
  const raw = values.map((v) => (v / t) * 100);
  const floor = raw.map(Math.floor);
  let left = 100 - floor.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - floor[i], i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { floor[i]++; left--; } });
  return floor;
}

export interface WinRate { won: number; decided: number; rate: number | null; valueRate: number | null }

/** Won over won-plus-lost. Hidden (rate null) under MIN_DECIDED, so a small
 *  base never reads as a track record. */
export function winRate(rows: Array<{ stand: StandKey; amountCents: number }>): WinRate {
  const won = rows.filter((r) => r.stand === "won");
  const decided = rows.filter((r) => r.stand === "won" || r.stand === "lost");
  const v = (xs: typeof rows) => xs.reduce((n, r) => n + r.amountCents, 0);
  const shown = decided.length >= MIN_DECIDED;
  return {
    won: won.length,
    decided: decided.length,
    rate: shown ? won.length / decided.length : null,
    valueRate: shown && v(decided) > 0 ? v(won) / v(decided) : null,
  };
}

export interface CaseRow {
  id: string;
  /** The platform's order id, where it gave one (a Shopify gid): Marlo's
   *  free-plan link opens it in the Shopify admin. */
  orderId?: string | null;
  ref: string;
  amountCents: number;
  reason: ReasonGroup;
  network: string;
  stage: "open" | "inquiry";
  dueBy: string | null;
  dueDate: string | null;
  days: number | null;
  daysLabel: string | null;
  urgent: boolean;
  openedAt: string | null;
  respondedAt: string | null;
  verdict: Verdict | null;
  /** The chance of winning, 0..1: always the average for this chargeback
   *  type, which is what every screen labels it (see typeChance). */
  chance: number | null;
  /** chance x amount, less the fee lost when the bank says no. Cents. */
  worthCents: number | null;
  stand: StandKey;
  /** Why no response can be sent, when the engine would fight but the card
   *  network's demands cannot be met (payments-core/fight-blocked.ts). */
  blocked: string | null;
  /** The send check could not run on it yet: no verdict is shown. */
  unchecked: boolean;
}

export interface StageAModel {
  channel: Channel;
  orderWord: "Order" | "Payment";
  now: Date;
  /** The store's zone every date here was printed in; undefined = UTC. */
  timeZone: string | undefined;
  periodLabel: string;
  rangeLabel: string;
  /** Platform fee charged per chargeback, cents, where verified. */
  feeCents: number | null;
  period: RrDispute[];
  stand: Record<StandKey, { count: number; value: number }>;
  opened: { count: number; value: number };
  win: WinRate;
  wonBackByMonth: Array<{ label: string; value: number }>;
  winByMonth: Array<{ label: string; rate: number | null; won: number; decided: number }>;
  byMonth: Array<{ label: string; byReason: Record<string, { value: number; count: number }>; value: number; count: number }>;
  reasons: { value: Ranked; count: Ranked };
  networks: { value: Ranked; count: Ranked };
  banks: Ranked | null;
  products: { value: Ranked; count: Ranked } | null;
  repeat: Array<{ label: string; refs: string[]; count: number; value: number; last: string | null }>;
  winByReason: Array<{ name: string; won: number; decided: number; rate: number | null }>;
  open: CaseRow[];
  dueSoon: { count: number; value: number };
  toFight: { count: number; value: number; worth: number };
  dueByDay: Array<{ day: number; label: string; value: number; urgent: boolean }>;
  notFoughtSmall: number;
  action: ActionLine;
  /** The branch the action line took and its printed subject and amount (Marlo card 3). */
  actionBasis: ReturnType<typeof actionBasis>;
  hasPlaybook: boolean;
}

const PROCESSOR: Record<Channel, string> = { shopify: "shopify_payments", stripe: "stripe", woo: "woopayments" };

function verdictOf(bundle: ComputedBundle): Map<string, { verdict: Verdict; p: DisputePrescription }> {
  const out = new Map<string, { verdict: Verdict; p: DisputePrescription }>();
  const pb = bundle.playbook;
  if (!pb) return out;
  // A fight the send check could not run on yet is not called Fight anywhere
  // (PR #1168 review, item 2): it has no verdict until Fight opens it.
  pb.fight.forEach((p) => { if (!p.unchecked) out.set(p.disputeId, { verdict: "Fight", p }); });
  pb.refundDeflect.forEach((p) => out.set(p.disputeId, { verdict: "Refund", p }));
  pb.accept.forEach((p) => out.set(p.disputeId, { verdict: "Accept", p }));
  pb.covered.forEach((p) => out.set(p.disputeId, { verdict: "Covered", p }));
  return out;
}

/** The average chance for the chargeback type, as every screen shows it
 *  (payments-core/verdict-copy.ts). */
export { typeChance };

export function buildModel(bundle: ComputedBundle, channel: Channel, now: Date = bundle.asOf ? new Date(bundle.asOf) : new Date()): StageAModel {
  const all = bundle.disputes ?? bundle.openDisputes ?? [];
  const nowMs = now.getTime();
  const tz = normalizeTimeZone(bundle.timeZone);
  const start = nowMs - PERIOD_DAYS * DAY;
  // The period opens at midnight on the first day the range label prints, in
  // the store's zone: a bare opening date is the store's day as written, an
  // instant becomes the store's day.
  const firstDay = localDay(start + DAY, tz);
  const openedDay = (iso: string, t: number) => (DATE_ONLY.test(iso) ? iso : localDay(t, tz));
  const period = all.filter((d) => { const t = ms(d.openedAt); return t != null && openedDay(d.openedAt as string, t) >= firstDay && t <= nowMs + DAY; });
  const st = (d: RrDispute) => standOf(d, now);
  const sum = (xs: RrDispute[]) => xs.reduce((n, d) => n + d.amountCents, 0);
  const stand = Object.fromEntries((Object.keys(STAND_LABELS) as StandKey[]).map((k) => {
    const xs = period.filter((d) => st(d) === k);
    return [k, { count: xs.length, value: sum(xs) }];
  })) as StageAModel["stand"];

  // Calendar months from the period's first day to today, oldest first.
  const months: string[] = [];
  for (let t = Date.UTC(new Date(start).getUTCFullYear(), new Date(start).getUTCMonth(), 1); t <= nowMs; t = Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth() + 1, 1)) {
    months.push(new Date(t).toISOString().slice(0, 7));
  }
  const monthLabel = (m: string) => fmtDate(Date.parse(`${m}-01T00:00:00Z`), { month: "short" });
  const inMonth = (iso: string | null | undefined, m: string) => (iso ?? "").slice(0, 7) === m;

  const wonBackByMonth = months.map((m) => ({ label: monthLabel(m), value: sum(period.filter((d) => st(d) === "won" && inMonth(d.decidedAt ?? d.openedAt, m))) }));
  const winByMonth = months.map((m) => {
    const w = winRate(period.filter((d) => inMonth(d.openedAt, m)).map((d) => ({ stand: st(d), amountCents: d.amountCents })));
    // The same 10-decided floor as the overall rate: the chart says "Too early" below it.
    return { label: monthLabel(m), rate: w.rate, won: w.won, decided: w.decided };
  });
  const byMonth = months.map((m) => {
    const xs = period.filter((d) => inMonth(d.openedAt, m));
    const byReason: Record<string, { value: number; count: number }> = {};
    xs.forEach((d) => { const g = (byReason[reasonGroup(d)] ??= { value: 0, count: 0 }); g.value += d.amountCents; g.count += 1; });
    return { label: monthLabel(m), byReason, value: sum(xs), count: xs.length };
  });

  const reasons = ranked(period.map((d) => ({ key: reasonGroup(d), amountCents: d.amountCents })));
  const networks = ranked(period.map((d) => ({ key: NETWORK_NAMES[d.network] ?? null, amountCents: d.amountCents })), 4);
  const bankRows = period.map((d) => ({ key: d.issuerName ?? null, amountCents: d.amountCents }));
  const banks = bankRows.some((r) => r.key) ? ranked(bankRows, 8).count : null;
  // A Stripe dispute often names no product: the card shows only when at least
  // half the chargebacks carry one.
  const withProduct = period.filter((d) => d.products && d.products.length > 0);
  const products = period.length > 0 && withProduct.length * 2 >= period.length
    ? ranked(period.map((d) => ({ key: d.products?.[0] ?? null, amountCents: d.amountCents })))
    : null;

  const byCustomer = new Map<string, RrDispute[]>();
  period.forEach((d) => { if (d.customerKey) byCustomer.set(d.customerKey, [...(byCustomer.get(d.customerKey) ?? []), d]); });
  const repeat = [...byCustomer.values()].filter((xs) => xs.length > 1)
    .sort((a, b) => b.length - a.length || sum(b) - sum(a))
    .map((xs, i) => {
      const sorted = [...xs].sort((a, b) => (ms(b.openedAt) ?? 0) - (ms(a.openedAt) ?? 0));
      return { label: `Customer ${i + 1}`, refs: sorted.map((d) => caseRef("CB", d.id)), count: xs.length, value: sum(xs), last: shortDate(sorted[0].openedAt) };
    });

  const winByReason = reasons.value.items.filter((g) => g.name !== "Other").map((g) => {
    const w = winRate(period.filter((d) => reasonGroup(d) === g.name).map((d) => ({ stand: st(d), amountCents: d.amountCents })));
    return { name: g.name, won: w.won, decided: w.decided, rate: w.rate };
  });

  const fee = platformDisputeFee(PROCESSOR[channel], all[0]?.currency ?? "USD");
  const feeCents = fee?.feeMinor ?? null;
  const verdicts = verdictOf(bundle);
  const uncheckedIds = new Set((bundle.playbook?.fight ?? []).filter((p) => p.unchecked).map((p) => p.disputeId));
  const openSrc = all.filter((d) => (d.status === "open" || d.status === "inquiry") && st(d) === "needs");
  const open: CaseRow[] = openSrc.map((d): CaseRow => {
    const v = verdicts.get(d.id);
    const dl = daysLeft(d.evidenceDueBy, now, tz);
    const chance = typeChance(v?.p);
    const worthCents = chance == null ? null : worthOf(chance, d.amountCents, feeCents);
    return {
      id: d.id, orderId: d.orderId ?? null, ref: caseRef("CB", d.id), amountCents: d.amountCents, reason: reasonGroup(d), network: NETWORK_NAMES[d.network],
      stage: d.status === "inquiry" ? "inquiry" : "open", dueBy: d.evidenceDueBy ?? null, dueDate: shortDate(d.evidenceDueBy, tz),
      days: dl?.days ?? null, daysLabel: dl?.label ?? null, urgent: dl?.urgent ?? false, openedAt: d.openedAt ?? null,
      respondedAt: d.evidenceSentOn ?? null, verdict: v?.verdict ?? null, chance, worthCents, stand: "needs",
      blocked: v?.p.blocked?.length ? blockedSentence(v.p.blocked, channel) : null,
      unchecked: uncheckedIds.has(d.id),
    };
  }).sort((a, b) => (ms(a.dueBy) ?? Infinity) - (ms(b.dueBy) ?? Infinity) || b.amountCents - a.amountCents);

  const soon = open.filter((r) => r.urgent);
  const fights = open.filter((r) => r.verdict === "Fight");
  // Value due per day for the next 14 days; day 0 is today. Each label steps
  // the store's calendar day, never 24 hours, so a clock change can't skip one.
  const today = Date.parse(`${localDay(nowMs, tz)}T00:00:00Z`);
  const dueByDay = Array.from({ length: 14 }, (_, i) => ({
    day: i, label: i === 0 ? "Today" : monthDay(new Date(today + i * DAY).toISOString().slice(0, 10), { month: "short", day: "numeric" }) ?? "", value: 0, urgent: i <= URGENT_DAYS,
  }));
  open.forEach((r) => { if (r.days != null && r.days >= 0 && r.days < 14) dueByDay[r.days].value += r.amountCents; });

  const actionRows: ActionRow[] = open.map((r) => ({ id: r.id, amountCents: r.amountCents, dueBy: r.dueBy, verdict: r.verdict, stage: r.stage }));
  const rangeLabel = `${fmtDate(start + DAY, { month: "short", day: "numeric" }, tz)} – ${fmtDate(nowMs, { month: "short", day: "numeric", year: "numeric" }, tz)}`;
  return {
    channel,
    orderWord: channel === "stripe" ? "Payment" : "Order",
    now,
    timeZone: tz,
    periodLabel: `Last ${PERIOD_DAYS} days`,
    rangeLabel,
    feeCents,
    period,
    stand,
    opened: { count: period.length, value: sum(period) },
    win: winRate(period.map((d) => ({ stand: st(d), amountCents: d.amountCents }))),
    wonBackByMonth,
    winByMonth,
    byMonth,
    reasons,
    networks,
    banks,
    products,
    repeat,
    winByReason,
    open,
    dueSoon: { count: soon.length, value: soon.reduce((n, r) => n + r.amountCents, 0) },
    toFight: { count: fights.length, value: fights.reduce((n, r) => n + r.amountCents, 0), worth: fights.reduce((n, r) => n + Math.max(0, r.worthCents ?? 0), 0) },
    dueByDay,
    notFoughtSmall: period.filter((d) => st(d) === "notFought" && d.amountCents < 5_000).length,
    action: actionSentence(actionRows, now, tz),
    actionBasis: actionBasis(actionRows, now, tz),
    hasPlaybook: bundle.playbook != null,
  };
}
