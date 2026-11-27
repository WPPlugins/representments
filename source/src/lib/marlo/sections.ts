import { card, dated, hold, money, type Gates, type Item } from "./items";
import { EVEN_CHANCE, MIN_FIGHT_CENTS } from "./constants";

/**
 * Each section's ⓘ, in screen order: which cards and holds it shows. Every
 * string argument is one the screen printed, so a card can't disagree with
 * the figure beside it; numbers and flags only pick a branch. Gates: note 2
 * (US dollars, H18) and note 4 (store time zone, T4).
 */

/* --------------------------------- page head -------------------------------- */

/** The period: "Last 90 days · {range}" (card 1, held whole: ruling 28) or Decide's counts (H4); then "Updated …" (card 2) or "Live" (H1). */
export function pageHead(g: Gates, f: { period: "range" | "counts" | null; freshness: string | null }): Item[] {
  const items: Item[] = f.period === "range" ? [hold("C1R")] : f.period === "counts" ? [hold("H4")] : [];
  items.push(f.freshness ? dated(g, card(2, { freshness: f.freshness })) : hold("H1"));
  return items;
}

/** Fight's head: "N to fight · the first is due in N days" (H20) and the mode (card 34). */
export function fightHead(f: { mode: string | null }): Item[] {
  return [hold("H20"), ...(f.mode ? [card(34, { mode: f.mode })] : [])];
}

/* --------------------------------- Overview --------------------------------- */

export type Branch = "none" | "soon" | "fight" | "decided" | "open";

/** The top line (card 3), its count buttons (H4) and the Refund button's reference (card 18). */
export function overviewTopLine(g: Gates, f: { branch: Branch; subject: string; amount: string; fightButton: "count" | string | null; refundRef: string | null }): Item[] {
  const slots: Record<string, string> = f.branch === "none" ? {} : { subject: f.subject, amount: f.amount };
  const items: Item[] = [f.branch === "none" ? card(3, {}, "main", "none") : money(g, card(3, slots, "main", f.branch))];
  if (f.fightButton === "count") items.push(hold("H4"));
  else if (f.fightButton) items.push(card(18, { ref: f.fightButton }));
  if (f.refundRef) items.push(card(18, { ref: f.refundRef }));
  return items;
}

/** The hero: won back (4), chargebacks won (5), win rate (H2), average win (6), by month (H3), where it went (H19). */
export function overviewHero(g: Gates, f: { won: string; count: string; avg: string | null }): Item[] {
  return [
    money(g, card(4, { won: f.won, count: f.count })),
    card(5, { count: f.count }),
    hold("H2"),
    f.avg === null ? card(6, { avg: "None yet" }, "main", null) : money(g, card(6, { avg: f.avg, won: f.won, count: f.count })),
    hold("H3"),
    hold("H19"),
  ];
}

/** "Open right now": Needs response (8), Due in 5 days (9), To fight (10, Decide and Fight plans). */
export function openNow(g: Gates, f: { needs: string; due: string; fight: string | null }): Item[] {
  const items: Item[] = [hold("H4"), money(g, card(8, { value: f.needs })), hold("H4"), money(g, card(9, { value: f.due }))];
  if (f.fight !== null) items.push(hold("H4"), money(g, card(10, { value: f.fight })), hold("H5"));
  return items;
}

/** "In this period": Opened (11), Won (12), Lost (H19), Win rate (H2). */
export function thisPeriod(g: Gates, f: { opened: string; wonCount: string; wonValue: string }): Item[] {
  return [hold("H4"), money(g, card(11, { value: f.opened })), money(g, card(12, { count: f.wonCount, value: f.wonValue })), hold("H19"), hold("H2")];
}

export const stand = (f: { neverFought: boolean }): Item[] => [hold("H19"), hold("H4"), ...(f.neverFought ? [hold("H6")] : [])];
export const winByMonth = (): Item[] => [hold("H2"), hold("H3")];
export const dueNext = (): Item[] => [hold("H7")];

/** A ranked breakdown by value (15 reasons, 24 products); by count is H4. */
export function breakdown(g: Gates, id: 15 | 24, f: { unit: "value" | "count"; top: string | null; topValue: string | null; total: string | null }): Item[] {
  if (f.unit === "count") return [hold("H4")];
  if (f.top === null || f.topValue === null || f.total === null) return [card(id, {}, "main", null)];
  return [money(g, card(id, { top: f.top, topValue: f.topValue, total: f.total }))];
}

/* ------------------------------ one chargeback ------------------------------ */

/** A chargeback as a row or detail prints it. `amount` etc. are the printed strings. */
export interface Row {
  amount: string;
  amountCents: number;
  reason: string;
  network: string | null;
  ref: string;
  inquiry: boolean;
  /** Respond-by as printed, and the instant behind it. */
  date: string | null;
  dueBy: string | null;
  daysLabel: string | null;
  /** Card 19's {time}: the deadline's clock time in the store's zone, or null. */
  time: string | null;
  verdict: "Fight" | "Refund" | "Accept" | "Covered" | null;
  blocked: boolean;
  unchecked: boolean;
}

/** Card 19, or its hold: no deadline, or a deadline with no time of day (R19). */
export function respondBy(g: Gates, r: Row): Item {
  if (!r.dueBy || !r.date || !r.daysLabel || !r.time) return hold("R19");
  return dated(g, card(19, { time: r.time, date: r.date, daysLabel: r.daysLabel }));
}

/**
 * Card 20 with the working line for the branch the recommendation took. A
 * branch with no approved line (Covered, an inquiry marked Accept) or a
 * verdict that contradicts the $25 floor gets R20.
 */
export function recommendation(g: Gates, r: Row): Item {
  const amount = { amount: r.amount };
  const under = r.amountCents < MIN_FIGHT_CENTS;
  const c = (working: string, slots: Record<string, string> = amount) => money(g, card(20, slots, "main", working));
  if (r.unchecked && r.verdict === null) return c("unchecked");
  if (r.blocked && !r.inquiry && r.verdict === "Accept" && !under) return c("blocked");
  if (r.blocked) return hold("R20");
  if (!r.inquiry) {
    if (r.verdict === "Accept" && under) return c("chargebackUnder");
    if (r.verdict === "Fight" && !under) return c("chargebackOver", { ...amount, yesno: "yes", verdict: "Fight" });
    if (r.verdict === "Accept" && !under) return c("chargebackOver", { ...amount, yesno: "no", verdict: "Accept" });
    return hold("R20");
  }
  if (r.verdict === "Refund" && under) return c("inquiryUnder");
  if (r.verdict === "Fight" && !under) return c("inquiryOver", { ...amount, yesno: "yes", verdict: "Fight" });
  if (r.verdict === "Refund" && !under) return c("inquiryOver", { ...amount, yesno: "no", verdict: "Low chance" });
  return hold("R20");
}

const network = (r: Row): Item => (r.network ? card(36, { network: r.network }) : hold("R36"));

/** Overview "Needs response": the first row drawn, then the footer count (H4). */
export function needsResponse(g: Gates, f: { first: Row | null; playbook: boolean }): Item[] {
  if (!f.first) return [hold("H4")];
  const r = f.first;
  return [
    money(g, card(16, { amount: r.amount })),
    card(17, { reason: r.reason }),
    network(r),
    card(18, { ref: r.ref }),
    respondBy(g, r),
    ...(f.playbook ? [recommendation(g, r)] : []),
    hold("H4"),
  ];
}

/* --------------------------------- Measure ---------------------------------- */

export const measureTopLine = (): Item[] => [hold("H8")];

/**
 * Card 22's release rule: only when the first group is a named reason other
 * than Inquiry and no Other group is larger than it; otherwise the hold line.
 */
export function card22Releasable(items: ReadonlyArray<{ name: string; value: number }>): boolean {
  const [first] = items;
  if (!first || first.name === "Inquiry" || first.name === "Other") return false;
  return !items.some((g) => g.name === "Other" && g.value > first.value);
}

/** The lead: total (21), count (H4), top reason's share (22). */
export function measureLead(g: Gates, f: { value: string; items: ReadonlyArray<{ name: string; value: number }>; top: { reason: string; share: string; topValue: string; total: string } | null }): Item[] {
  return [
    money(g, card(21, { value: f.value })),
    hold("H4"),
    ...(f.top ? [card22Releasable(f.items) ? money(g, card(22, { reason: f.top.reason, share: f.top.share, topValue: f.top.topValue, total: f.top.total })) : hold("R22")] : []),
  ];
}

export const byMonth = (): Item[] => [hold("H3"), hold("H4")];

/** Card network table (23): its first row; the count column is H4, and By count is H4. */
export function networks(g: Gates, f: { unit: "value" | "count"; first: { network: string; value: string; share: string } | null; total: string }): Item[] {
  if (f.unit === "count" || !f.first) return [hold("H4")];
  return [money(g, card(23, { network: f.first.network, value: f.first.value, share: f.first.share, total: f.total })), hold("H4")];
}

export const winByReason = (): Item[] => [hold("H2")];
export const repeatCustomers = (): Item[] => [hold("H9")];
export const banks = (): Item[] => [hold("H10")];

/** Card 25 on Measure's upgrade tile. */
export function upgradeTile(f: { plan: "free" | "standard"; band: string | null; decide: string; fight: string }): Item[] {
  if (f.plan === "free") {
    return f.band
      ? [card(25, { band: f.band, decide: f.decide, fight: f.fight }, "connected")]
      : [card(25, { decideFrom: f.decide, fightFrom: f.fight }, "notConnected", null)];
  }
  return f.band ? [card(25, { band: f.band, fight: f.fight }, "decidePlan", null)] : [hold("R25")];
}

/** Card 25 on the Plans screen: monthly prices from the quote, or the lowest before connecting. */
export function plans(f: { band: string | null; decide: string; fight: string }): Item[] {
  return f.band
    ? [card(25, { band: f.band, decide: f.decide, fight: f.fight }, "connected")]
    : [card(25, { decideFrom: f.decide, fightFrom: f.fight }, "notConnected", null)];
}

/* --------------------------------- Decide ----------------------------------- */

export const decideTopLine = (): Item[] => [hold("H4")];

/** The lead: the headline (worth fighting H12, or At stake N1), then the split (26). */
export function decideLead(f: { worth: boolean; fights: number; others: number; unrecommended: number; open: number }): Item[] {
  const items: Item[] = [hold(f.worth ? "H12" : "N1")];
  if (f.open === 0) return items;
  const s = { fights: String(f.fights), others: String(f.others) };
  if (f.fights > 0 && f.others > 0) items.push(card(26, s, "both"));
  else if (f.fights > 0) items.push(card(26, s, f.unrecommended > 0 ? "noOthersGrey" : "noOthers"));
  else if (f.others > 0) items.push(card(26, s, "noFights"));
  else items.push(hold("R26"));
  return items;
}

/** The table: the selected row. */
export function decideTable(g: Gates, r: Row | null): Item[] {
  if (!r) return [hold("H4")];
  return [money(g, card(16, { amount: r.amount })), card(17, { reason: r.reason }), respondBy(g, r), hold("H13"), hold("H12"), recommendation(g, r)];
}

export const focus = (): Item[] => [hold("H13")];

/** The detail card for the selected chargeback. */
export function decideDetail(g: Gates, r: Row, f: { why: boolean; opened: string | null; trackerPending: boolean; refundLine: boolean }): Item[] {
  const tracker: Item = !f.trackerPending
    ? hold("R27")
    : f.opened
      ? dated(g, card(27, { opened: f.opened }))
      : card(27, {}, "noDate", null);
  return [
    card(18, { ref: r.ref }),
    card(17, { reason: r.reason }),
    network(r),
    respondBy(g, r),
    money(g, card(16, { amount: r.amount })),
    hold("H13"),
    hold("H12"),
    ...(f.why ? [hold("N2")] : []),
    tracker,
    ...(f.refundLine ? [hold("H15")] : []),
  ];
}

export const decideEvidence = (): Item[] => [hold("H14")];

/* ---------------------------------- Fight ----------------------------------- */

/** Every Fight card holds (H21) unless the case came from the store's figures. */
const fromFigures = (ok: boolean, items: () => Item[]): Item[] => (ok ? items() : [hold("H21")]);

/** The brief: after sending (H22), not marked Fight (N3), or "Order {ref}." (18). */
export function fightBrief(f: { figures: boolean; state: "sent" | "notFight" | "fight"; ref: string }): Item[] {
  if (f.state === "sent") return [hold("H22")];
  if (f.state === "notFight") return [hold("N3")];
  return fromFigures(f.figures, () => [card(18, { ref: f.ref })]);
}

/** "At stake on order {ref}" (29), the reason beside it (17), the meter (H14). */
export function fightStake(g: Gates, f: { figures: boolean; ref: string; amount: string | null; reason: string | null; meter: boolean }): Item[] {
  return fromFigures(f.figures && f.amount !== null, () => [
    money(g, card(29, { ref: f.ref, amount: f.amount! })),
    ...(f.reason ? [card(17, { reason: f.reason })] : []),
    ...(f.meter ? [hold("H14")] : []),
  ]);
}

export type FightStepFacts = {
  figures: boolean;
  step: number;
  stepName: string;
  /** Step 1: the deadline line, when shown. */
  deadline: { date: string; time: string | null; daysLabel: string; amount: string; inquiry: boolean } | null;
  /** Step 3: the question counter, when shown. */
  question: { i: string; m: string } | null;
  /** Steps 3-4: the response list's answer count, when printed. */
  answers: string | null;
  responseList: boolean;
  /** The not-ready line: the open-question count, another line, or none. */
  notReady: { open: number } | "other" | null;
  blocked: boolean;
  panel: boolean;
};

/** "Step {n} of 5" (31) and the step's own figures. */
export function fightStep(g: Gates, f: FightStepFacts): Item[] {
  return fromFigures(f.figures, () => {
    const items: Item[] = [card(31, { n: String(f.step), stepName: f.stepName })];
    if (f.step === 1) {
      const d = f.deadline;
      if (!d || !d.time || d.inquiry || !d.daysLabel) items.push(hold("R30"));
      else items.push(dated(g, money(g, card(30, { time: d.time, date: d.date, amount: d.amount, daysLabel: d.daysLabel }))));
    }
    if (f.step === 2) items.push(hold("H14"));
    if (f.question) items.push(card(32, { i: f.question.i, m: f.question.m }));
    if (f.responseList) items.push(f.answers ? card(33, { answers: f.answers }) : hold("R33"));
    if (f.blocked) items.push(hold("N4"));
    if (f.notReady === "other") items.push(hold("R35"));
    else if (f.notReady) items.push(card(35, { open: String(f.notReady.open) }, f.notReady.open === 1 ? "one" : "many"));
    if (f.panel) items.push(hold("H24"));
    if (f.step === 5) items.push(hold("H23"));
    return items;
  });
}

/** The side card. */
export function fightSide(g: Gates, r: Row, f: { figures: boolean; chance: boolean; evidence: boolean }): Item[] {
  return fromFigures(f.figures, () => [
    card(18, { ref: r.ref }),
    card(17, { reason: r.reason }),
    network(r),
    money(g, card(16, { amount: r.amount })),
    respondBy(g, r),
    ...(f.chance ? [hold("H13")] : []),
    hold("H22"),
    ...(f.evidence ? [hold("H14")] : []),
  ]);
}

export { EVEN_CHANCE };
