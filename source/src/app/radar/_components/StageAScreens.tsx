"use client";

import { UNCHECKED_SENTENCE } from "@/lib/ratio-radar/payments-core/fight-blocked";
import Link from "next/link";
import { useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { dryBrushPath } from "@/lib/og/underline";
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import type { Channel } from "../_skin/CoBrand";
import { buildModel, shares, shortDate, MIN_DECIDED, STAND_LABELS, type CaseRow, type Ranked, type StageAModel, type StandKey } from "./stage-a-model";
import { fightButtonLabel, firstDueLine, trackerSteps } from "./stage-a";
import { markedEvidence } from "./fight/fight-flow";
import type { EvidenceElement } from "@/lib/ratio-radar/payments-core/evidence-readiness";
import { isTooSmall, verdictExplanation, verdictLabel } from "@/lib/ratio-radar/payments-core/verdict-copy";
import { ExplainButton, ExplainContext, ExplainScope, type ExplainSection } from "./explain-sections";
import { ExplainSlot } from "./marlo-card";
import * as marlo from "@/lib/marlo/sections";
import type { Gates, Item } from "@/lib/marlo/items";
import { marloTime } from "@/lib/marlo/time";
import type { MarloSection } from "./explain-sections";

/**
 * Overview, Measure and Decide in the frozen v16 look (founder, 2026-11-13).
 * One component set for Shopify, Stripe and WooCommerce: only the platform's
 * data (and the word "Payment" on Stripe) differs. Every figure comes from
 * stage-a-model.ts.
 */

const RAMP = ["#5B00B0", "#7A00E6", "#A55BF0", "#CDA6F7", "#E6D4FB", "#EEE6FA"];
const RED = "#D92D20";
const USD2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** v16 shows every amount to the cent, en-US form (currency.ts rule). */
/** Amounts to the cent, as every table row prints them (Marlo reads the same strings). */
export const usd = (cents: number) => USD2.format(cents / 100);
const usdK = (cents: number) => { const d = cents / 100; return d >= 1000 ? `$${(d / 1000).toFixed(1)}k` : `$${Math.round(d)}`; };
const pct = (x: number) => `${(Math.round(x * 1000) / 10).toLocaleString("en-US")}%`;
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const PLATFORM: Record<Channel, string> = { shopify: "Shopify", stripe: "Stripe", woo: "WooCommerce" };
/** Where a merchant refunds a payment, in each platform's own word (Stripe's is Dashboard). */
const REFUND_PLACE: Record<Channel, string> = { shopify: "Shopify admin", stripe: "Stripe Dashboard", woo: "WooCommerce admin" };

function useModel(bundle: ComputedBundle, channel: Channel): StageAModel {
  return useMemo(() => buildModel(bundle, channel), [bundle, channel]);
}

/** Marlo's gates for this bundle: every amount in US dollars (note 2), store time zone known (note 4). */
export function marloGates(bundle: ComputedBundle, m: StageAModel): Gates {
  const all = [...(bundle.disputes ?? []), ...(bundle.openDisputes ?? [])];
  return { usd: all.every((d) => d.currency.toUpperCase() === "USD"), zone: m.timeZone !== undefined };
}

/** A table or detail row as Marlo's cards read it: the strings this screen printed for it. */
function marloRow(r: CaseRow, m: StageAModel, date: string | null): marlo.Row {
  return {
    amount: usd(r.amountCents), amountCents: r.amountCents, reason: r.reason, network: r.network || null, ref: r.ref,
    inquiry: r.stage === "inquiry", date, dueBy: r.dueBy, daysLabel: r.daysLabel, time: marloTime(r.dueBy, m.timeZone),
    verdict: r.verdict, blocked: r.blocked != null, unchecked: r.unchecked,
  };
}

/* ------------------------------ small parts ------------------------------ */

function Icon({ d }: { d: string }) {
  return <svg className="s16-i" viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>;
}
const ALERT = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5v5.5M12 16.5v.01";
const INFO = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01";

export function Brush() {
  return <svg className="s16-brush" viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden><path fill="#7A00E6" d={dryBrushPath(1)} /></svg>;
}

function Range({ m, note }: { m: StageAModel; note?: string }) {
  return <span className="s16-range"><b>{m.periodLabel}</b>{m.rangeLabel}{note ? ` · ${note}` : ""}</span>;
}

/** The one sentence at the top of each screen, with the action that follows from it. */
export function Brief({ lead, rest, urgent, actions, explain }: { lead: string; rest?: string | null; urgent?: boolean; actions?: ReactNode;
  /** Marlo's ⓘ for this line (WooCommerce draws it; elsewhere nothing). */
  explain?: { section: MarloSection; items: () => Item[] };
}) {
  return (
    <>
      <div className={`s16-brief${urgent ? " is-red" : ""}`} data-testid="action-line" role="status">
        <Icon d={urgent ? ALERT : INFO} />
        <div className="s16-tx"><b>{lead}</b>{rest ? ` ${rest}` : ""}{explain ? <ExplainButton section={explain.section} title="this line" /> : null}</div>
        {actions ? <div className="s16-acts">{actions}</div> : null}
      </div>
      {explain ? <ExplainSlot section={explain.section} items={explain.items} /> : null}
    </>
  );
}

function Card({ title, sub, tools, children, testid, marlo: items }: { title: string; sub?: string; tools?: ReactNode; children: ReactNode; testid: ExplainSection; marlo?: () => Item[] }) {
  return (
    <section className="s16-card" data-testid={testid}>
      <div className="s16-ch"><div><h2 className="s16-ct">{title}<ExplainButton section={testid} title={title} /></h2>{sub ? <div className="s16-ss">{sub}</div> : null}</div>{tools}</div>
      {items ? <ExplainSlot section={testid} items={items} title={title} /> : null}
      {children}
    </section>
  );
}

type Unit = "value" | "count";
function Toggle({ unit, set }: { unit: Unit; set: (u: Unit) => void }) {
  return (
    <div className="s16-tg" role="group" aria-label="Show by">
      <button type="button" aria-pressed={unit === "value"} onClick={() => set("value")}>By value</button>
      <button type="button" aria-pressed={unit === "count"} onClick={() => set("count")}>By count</button>
    </div>
  );
}

/** The American Express mark (the repo's public/predispute/assets/logos/americanexpress.svg), drawn in Amex blue. */
const AMEX_PATH = "M16.015 14.378c0-.32-.135-.496-.344-.622-.21-.12-.464-.135-.81-.135h-1.543v2.82h.675v-1.027h.72c.24 0 .39.024.478.125.12.13.104.38.104.55v.35h.66v-.555c-.002-.25-.017-.376-.108-.516-.06-.08-.18-.18-.33-.234l.02-.008c.18-.072.48-.297.48-.747zm-.87.407l-.028-.002c-.09.053-.195.058-.33.058h-.81v-.63h.824c.12 0 .24 0 .33.05.098.048.156.147.15.255 0 .12-.045.215-.134.27zM20.297 15.837H19v.6h1.304c.676 0 1.05-.278 1.05-.884 0-.28-.066-.448-.187-.582-.153-.133-.392-.193-.73-.207l-.376-.015c-.104 0-.18 0-.255-.03-.09-.03-.15-.105-.15-.21 0-.09.017-.166.09-.21.083-.046.177-.066.272-.06h1.23v-.602h-1.35c-.704 0-.958.437-.958.84 0 .9.776.855 1.407.87.104 0 .18.015.225.06.046.03.082.106.082.18 0 .077-.035.15-.08.18-.06.053-.15.07-.277.07zM0 0v10.096L.81 8.22h1.75l.225.464V8.22h2.043l.45 1.02.437-1.013h6.502c.295 0 .56.057.756.236v-.23h1.787v.23c.307-.17.686-.23 1.12-.23h2.606l.24.466v-.466h1.918l.254.465v-.466h1.858v3.948H20.87l-.36-.6v.585h-2.353l-.256-.63h-.583l-.27.614h-1.213c-.48 0-.84-.104-1.08-.24v.24h-2.89v-.884c0-.12-.03-.12-.105-.135h-.105v1.036H6.067v-.48l-.21.48H4.69l-.202-.48v.465H2.235l-.256-.624H1.4l-.256.624H0V24h23.786v-7.108c-.27.135-.613.18-.973.18H21.09v-.255c-.21.165-.57.255-.914.255H14.71v-.9c0-.12-.018-.12-.12-.12h-.075v1.022h-1.8v-1.066c-.298.136-.643.15-.928.136h-.214v.915h-2.18l-.54-.617-.57.6H4.742v-3.93h3.61l.518.602.554-.6h2.412c.28 0 .74.03.942.225v-.24h2.177c.202 0 .644.045.903.225v-.24h3.265v.24c.163-.164.508-.24.803-.24h1.89v.24c.194-.15.464-.24.84-.24h1.176V0H0zM21.156 14.955c.004.005.006.012.01.016.01.01.024.01.032.02l-.042-.035zM23.828 13.082h.065v.555h-.065zM23.865 15.03v-.005c-.03-.025-.046-.048-.075-.07-.15-.153-.39-.215-.764-.225l-.36-.012c-.12 0-.194-.007-.27-.03-.09-.03-.15-.105-.15-.21 0-.09.03-.16.09-.204.076-.045.15-.05.27-.05h1.223v-.588h-1.283c-.69 0-.96.437-.96.84 0 .9.78.855 1.41.87.104 0 .18.015.224.06.046.03.076.106.076.18 0 .07-.034.138-.09.18-.045.056-.136.07-.27.07h-1.288v.605h1.287c.42 0 .734-.118.9-.36h.03c.09-.134.135-.3.135-.523 0-.24-.045-.39-.135-.526zM18.597 14.208v-.583h-2.235V16.458h2.235v-.585h-1.57v-.57h1.533v-.584h-1.532v-.51M13.51 8.787h.685V11.6h-.684zM13.126 9.543l-.007.006c0-.314-.13-.5-.34-.624-.217-.125-.47-.135-.81-.135H10.43v2.82h.674v-1.034h.72c.24 0 .39.03.487.12.122.136.107.378.107.548v.354h.677v-.553c0-.25-.016-.375-.11-.516-.09-.107-.202-.19-.33-.237.172-.07.472-.3.472-.75zm-.855.396h-.015c-.09.054-.195.056-.33.056H11.1v-.623h.825c.12 0 .24.004.33.05.09.04.15.128.15.25s-.047.22-.134.266zM15.92 9.373h.632v-.6h-.644c-.464 0-.804.105-1.02.33-.286.3-.362.69-.362 1.11 0 .512.123.833.36 1.074.232.238.645.31.97.31h.78l.255-.627h1.39l.262.627h1.36v-2.11l1.272 2.11h.95l.002.002V8.786h-.684v1.963l-1.18-1.96h-1.02V11.4L18.11 8.744h-1.004l-.943 2.22h-.3c-.177 0-.362-.03-.468-.134-.125-.15-.186-.36-.186-.662 0-.285.08-.51.194-.63.133-.135.272-.165.516-.165zm1.668-.108l.464 1.118v.002h-.93l.466-1.12zM2.38 10.97l.254.628H4V9.393l.972 2.205h.584l.973-2.202.015 2.202h.69v-2.81H6.118l-.807 1.904-.876-1.905H3.343v2.663L2.205 8.787h-.997L.01 11.597h.72l.26-.626h1.39zm-.688-1.705l.46 1.118-.003.002h-.915l.457-1.12zM11.856 13.62H9.714l-.85.923-.825-.922H5.346v2.82H8l.855-.932.824.93h1.302v-.94h.838c.6 0 1.17-.164 1.17-.945l-.006-.003c0-.78-.598-.93-1.128-.93zM7.67 15.853l-.014-.002H6.02v-.557h1.47v-.574H6.02v-.51H7.7l.733.82-.764.824zm2.642.33l-1.03-1.147 1.03-1.108v2.253zm1.553-1.258h-.885v-.717h.885c.24 0 .42.098.42.344 0 .243-.15.372-.42.372zM9.967 9.373v-.586H7.73V11.6h2.237v-.58H8.4v-.564h1.527V9.88H8.4v-.507";

export function NetworkLogo({ name }: { name: string }) {
  return <Logo name={name} />;
}

function Logo({ name }: { name: string }) {
  const art: Record<string, ReactNode> = {
    Visa: <svg width="26" height="9" viewBox="0 0 26 9" aria-hidden><text x="0" y="8.5" style={{ font: "800 10px Geist, sans-serif", fill: "#1A1F71" }}>VISA</text></svg>,
    Mastercard: <svg width="22" height="14" aria-hidden><circle cx="8" cy="7" r="6" fill="#EB001B" /><circle cx="14" cy="7" r="6" fill="#F79E1B" fillOpacity=".9" /></svg>,
    Amex: <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path fill="#016FD0" d={AMEX_PATH} /></svg>,
    Discover: <svg width="22" height="14" aria-hidden><circle cx="11" cy="7" r="5" fill="#F58220" /></svg>,
  };
  return <span className="s16-net"><span className="s16-logo">{art[name] ?? null}</span>{name}</span>;
}

/** Ranked bars: largest first, the value or count beside the name, share on the right. */
function Bars({ r, unit }: { r: Ranked; unit: Unit }) {
  const vals = r.items.map((g) => (unit === "value" ? g.value : g.count));
  const p = shares(vals);
  const tot = vals.reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="s16-br">
      {r.items.map((g, i) => (
        <div key={g.name}>
          <div className="s16-h"><span>{g.name}<em>{unit === "value" ? usdK(g.value) : g.count.toLocaleString("en-US")}</em></span><span>{p[i]}%</span></div>
          <div className="s16-t"><i style={{ width: `${(vals[i] / tot) * 100}%`, background: RAMP[i] ?? RAMP[RAMP.length - 1] }} /></div>
        </div>
      ))}
    </div>
  );
}

function Donut({ r, unit }: { r: Ranked; unit: Unit }) {
  const vals = r.items.map((g) => (unit === "value" ? g.value : g.count));
  const tot = vals.reduce((a, b) => a + b, 0);
  let a0 = -Math.PI / 2;
  const R = 80, W = 26, C = 100;
  const pt = (a: number, rr: number) => `${C + rr * Math.cos(a)} ${C + rr * Math.sin(a)}`;
  return (
    <svg className="s16-donut" viewBox="0 0 200 200" role="img" aria-label={`Total ${unit === "value" ? usd(tot) : plural(tot, "chargeback")}`}>
      {tot > 0 ? vals.map((v, i) => {
        const span = Math.min((v / tot) * Math.PI * 2, Math.PI * 2 - 0.001);
        const a1 = a0 + span - (vals.length > 1 ? 0.02 : 0);
        const lg = a1 - a0 > Math.PI ? 1 : 0;
        const d = `M${pt(a0, R)}A${R} ${R} 0 ${lg} 1 ${pt(a1, R)}L${pt(a1, R - W)}A${R - W} ${R - W} 0 ${lg} 0 ${pt(a0, R - W)}Z`;
        a0 = a0 + span;
        return <path key={i} d={d} fill={RAMP[i] ?? RAMP[RAMP.length - 1]} />;
      }) : null}
      <text x="100" y="102" textAnchor="middle" style={{ font: "600 22px Geist, sans-serif", fill: "#101828" }}>{unit === "value" ? usdK(tot) : tot.toLocaleString("en-US")}</text>
      <text x="100" y="122" textAnchor="middle">{unit === "value" ? "Total value" : "Total chargebacks"}</text>
    </svg>
  );
}

/** A breakdown card with the value/count switch: bars and, where asked, the donut. */
function BreakdownCard({ title, sub, data, donut, testid, gates }: { title: string; sub: string; data: { value: Ranked; count: Ranked }; donut?: boolean; testid: ExplainSection; gates: Gates }) {
  const [unit, setUnit] = useState<Unit>("value");
  const r = data[unit];
  const top = data.value.items[0];
  const items = () => marlo.breakdown(gates, testid === "products" ? 24 : 15, {
    unit, top: top?.name ?? null, topValue: top ? usdK(top.value) : null, total: top ? usdK(data.value.items.reduce((n, g) => n + g.value, 0)) : null,
  });
  return (
    <Card title={title} sub={sub} tools={<Toggle unit={unit} set={setUnit} />} testid={testid} marlo={items}>
      <div className="s16-cb">{donut ? <div className="s16-split"><Bars r={r} unit={unit} /><Donut r={r} unit={unit} /></div> : <Bars r={r} unit={unit} />}</div>
    </Card>
  );
}

function axis(max: number): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw) ?? raw;
  return [0, step, step * 2, step * 3];
}

/** Bars per day for the next 14 days: red when 5 days or fewer are left. */
function DueChart({ m }: { m: StageAModel }) {
  const L = 48, Rr = 552, T = 12, B = 212, bw = (Rr - L) / 14;
  const ticks = axis(Math.max(...m.dueByDay.map((d) => d.value)));
  const mx = ticks[ticks.length - 1];
  const y = (v: number) => B - (v / mx) * (B - T);
  return (
    <svg viewBox="0 0 560 262" width="100%" role="img" aria-label="Value due by response deadline over the next 14 days">
      {ticks.map((v) => <g key={v}><line x1={L} x2={Rr} y1={y(v)} y2={y(v)} stroke="#f0f2f5" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{usdK(v)}</text></g>)}
      {m.dueByDay.map((d, i) => (
        <g key={d.day}>
          {i % 2 === 0 ? <text x={L + bw * (i + 0.5)} y={B + 20} textAnchor="middle">{d.label}</text> : null}
          {d.value > 0 ? <rect x={L + bw * i + bw * 0.3} y={y(d.value)} width={bw * 0.4} height={B - y(d.value)} rx="3" fill={d.urgent ? RED : "#7A00E6"}><title>{`${d.label}: ${usd(d.value)}`}</title></rect> : null}
        </g>
      ))}
      <line x1={L} x2={Rr} y1={B} y2={B} stroke="#e4e7ec" />
      <rect x={L} y={B + 36} width="10" height="10" rx="2" fill={RED} /><text x={L + 16} y={B + 45}>Due in 5 days or less</text>
      <rect x={L + 170} y={B + 36} width="10" height="10" rx="2" fill="#7A00E6" /><text x={L + 186} y={B + 45}>Due later</text>
    </svg>
  );
}

/** A line over months; points without data say "Too early". */
function LineChart({ points, fmt, avg, label, w = 560, h = 250 }: { points: Array<{ label: string; v: number | null; tip: string }>; fmt: (v: number) => string; avg?: number | null; label: string; w?: number; h?: number }) {
  const L = 52, Rr = w - 20, T = 22, B = h - 50;
  const vals = points.map((p) => p.v).filter((v): v is number => v != null);
  const ticks = axis(Math.max(...vals, avg ?? 0, 0));
  const mx = ticks[ticks.length - 1];
  const x = (i: number) => L + 20 + (i * (Rr - L - 40)) / Math.max(1, points.length - 1);
  const y = (v: number) => B - (v / mx) * (B - T);
  const pts = points.map((p, i) => (p.v == null ? null : [x(i), y(p.v)] as const)).filter(Boolean) as Array<readonly [number, number]>;
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label={label}>
      {ticks.map((v) => <g key={v}><line x1={L} x2={Rr} y1={y(v)} y2={y(v)} stroke="#f0f2f5" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{fmt(v)}</text></g>)}
      {avg != null ? <><line x1={L} x2={Rr} y1={y(avg)} y2={y(avg)} stroke="#101828" strokeDasharray="4 4" /><text x={Rr} y={y(avg) - 6} textAnchor="end" style={{ fill: "#101828" }}>{`Average ${fmt(avg)}`}</text></> : null}
      {pts.length > 1 ? <path d={`${d} L${pts[pts.length - 1][0]} ${B} L${pts[0][0]} ${B}Z`} fill="rgba(122,0,230,.08)" /> : null}
      {pts.length > 0 ? <path d={d} fill="none" stroke="#7A00E6" strokeWidth="2.5" /> : null}
      {points.map((p, i) => (
        <g key={p.label}>
          <text x={x(i)} y={B + 22} textAnchor="middle">{p.label}</text>
          {p.v == null ? <text x={x(i)} y={B - 30} textAnchor="middle">Too early</text> : (
            <>
              <circle cx={x(i)} cy={y(p.v)} r="4.5" fill="#fff" stroke="#7A00E6" strokeWidth="2"><title>{p.tip}</title></circle>
              <text x={x(i)} y={y(p.v) - 12} textAnchor="middle" style={{ fill: "#101828", fontWeight: 600 }}>{fmt(p.v)}</text>
            </>
          )}
        </g>
      ))}
    </svg>
  );
}

function Gauge({ rate }: { rate: number }) {
  const len = Math.PI * 80;
  return (
    <svg className="s16-gauge" viewBox="0 0 200 124" role="img" aria-label={`Win rate ${pct(rate)}`}>
      <path d="M20 100A80 80 0 0 1 180 100" fill="none" stroke="#f2f4f7" strokeWidth="14" />
      <path d="M20 100A80 80 0 0 1 180 100" fill="none" stroke="#7A00E6" strokeWidth="14" strokeDasharray={`${len * rate} ${len}`} />
      <text x="100" y="86" textAnchor="middle" style={{ font: "600 28px Geist, sans-serif", fill: "#101828" }}>{pct(rate)}</text>
      <text x="100" y="104" textAnchor="middle">by count</text>
      <text x="20" y="122" textAnchor="middle">0%</text><text x="180" y="122" textAnchor="middle">100%</text>
    </svg>
  );
}

function DaysLeft({ r }: { r: CaseRow }) {
  const fill = r.days == null ? 0 : Math.max(6, (1 - r.days / 14) * 100);
  return <span className={`s16-cd${r.urgent ? " is-red" : ""}`}><span className="s16-t"><i style={{ width: `${fill}%` }} /></span>{[r.dueDate, r.daysLabel].filter(Boolean).join(" · ")}</span>;
}

/** Overview filtered to one reason (v16 Measure's "See fraud chargebacks").
 *  Woo's base is the bare hash "#", whose router reads "#/" as Overview and
 *  ignores the query (woo-app/main.tsx). */
const reasonHref = (base: string, reason: string) => `${base}${base.endsWith("#") ? "/" : ""}?reason=${encodeURIComponent(reason)}`;
/** The `reason` the Overview was opened with, from the query or, on Woo, the
 *  query inside the hash. Read after mount, so the server render and the
 *  first client render agree. */
function useReasonParam(): string | null {
  const [reason, setReason] = useState<string | null>(null);
  useEffect(() => {
    const q = window.location.search || (window.location.hash.split("?")[1] ? `?${window.location.hash.split("?")[1]}` : "");
    setReason(new URLSearchParams(q).get("reason"));
  }, []);
  return reason;
}

/** v16's Needs response table shows this many rows; the rest are one tap away. */
export const OVERVIEW_ROWS = 7;

/** A date or "3 days left" that may move to the next line whole, never split. */
const keepWhole = (t: string | null) => (t ?? "").replace(/ /g, "\u00a0");

const fightHref = (base: string, id: string) => `${base}/fight/${encodeURIComponent(id)}`;
const decideHref = (base: string, id: string) => `${base}/decide?case=${encodeURIComponent(id)}`;

function RowAction({ r, basePath }: { r: CaseRow; basePath: string }) {
  if (r.verdict === "Fight") return <Link className="s16-act" href={fightHref(basePath, r.id)}>Fight</Link>;
  if (r.verdict) return <Link className="s16-act" href={decideHref(basePath, r.id)}>{verdictLabel(r.verdict, r.amountCents)}</Link>;
  return <Link className="s16-act" href={decideHref(basePath, r.id)}>View</Link>;
}

/** The brief's buttons: the first fight, and the first with a low chance, by deadline. */
function BriefActions({ m, basePath, fightLabel }: { m: StageAModel; basePath: string; fightLabel?: string }) {
  const fight = m.open.find((r) => r.verdict === "Fight");
  const refund = m.open.find((r) => r.verdict === "Refund" && !isTooSmall(r.verdict, r.amountCents));
  if (!fight && !refund) return null;
  return (
    <>
      {fight ? <Link className="s16-pri rr-btn-purple" href={fightHref(basePath, fight.id)}>{fightLabel ?? `Fight ${fight.ref}`}</Link> : null}
      {refund ? <Link className="s16-sec" href={decideHref(basePath, refund.id)}>{`Low chance: ${refund.ref}`}</Link> : null}
    </>
  );
}

/* -------------------------------- Overview -------------------------------- */

const STAND_COLOURS: Record<StandKey, string> = { needs: RED, waiting: "#A55BF0", won: "#5B00B0", lost: "#98A2B3", notFought: "#E4E7EC" };

/** The period the screen covers, drawn at the right of the page head
 *  (v16 `.date`). Overview and Measure: the last 90 days and their dates. */
export function StageAPeriod({ bundle, channel, note }: { bundle: ComputedBundle; channel: Channel; note?: string }) {
  const m = useModel(bundle, channel);
  return <Range m={m} note={note} />;
}

/** Decide's head: how many are open and when the first falls due, from the
 *  same days left as the rows (Build 1b finding 8). */
export function DecidePeriod({ bundle, channel }: { bundle: ComputedBundle; channel: Channel }) {
  const m = useModel(bundle, channel);
  const due = firstDueLine(m.open);
  return <span className="s16-range">{m.open.length.toLocaleString("en-US")} open{due ? ` · ${due}` : ""}</span>;
}

function OverviewStageAInner({ bundle, channel, basePath }: { bundle: ComputedBundle; channel: Channel; basePath: string }) {
  const m = useModel(bundle, channel);
  const won = m.stand.won;
  const avgWin = won.count > 0 ? won.value / won.count : null;
  const went = (["won", "lost", "needs"] as StandKey[]).map((k) => ({ k, ...m.stand[k] }));
  const wentMax = Math.max(1, ...went.map((x) => x.value));
  const fightsDue = m.open.filter((r) => r.urgent);
  const totalOpen = m.open.reduce((n, r) => n + r.amountCents, 0);
  const standKeys = Object.keys(STAND_LABELS) as StandKey[];
  const reason = useReasonParam();
  const [showAll, setShowAll] = useState(false);
  const listed = reason ? m.open.filter((r) => r.reason === reason) : m.open;
  const rows = showAll ? listed : listed.slice(0, OVERVIEW_ROWS);
  const gates = marloGates(bundle, m);
  return (
    <div className="s16" data-testid="stage-a-overview">
      <Brief lead={m.action.lead} rest={m.action.next} urgent={m.action.urgent} actions={m.hasPlaybook ? <BriefActions m={m} basePath={basePath} fightLabel={fightButtonLabel(m.open) ?? undefined} /> : null}
        explain={{ section: "overview-top-line", items: () => marlo.overviewTopLine(gates, {
          ...m.actionBasis,
          fightButton: m.hasPlaybook && m.open.some((r) => r.verdict === "Fight") ? (fightButtonLabel(m.open) != null ? "count" : m.open.find((r) => r.verdict === "Fight")!.ref) : null,
          refundRef: m.hasPlaybook ? m.open.find((r) => r.verdict === "Refund")?.ref ?? null : null,
        }) }} />

      <section className="s16-hero" data-testid="overview-hero">
        <div>
          <div className="s16-lab"><i />Won back · {m.periodLabel.toLowerCase()}<ExplainButton section="overview-hero" title={`Won back, ${m.periodLabel.toLowerCase()}`} /></div>
          <div className="s16-big">{usd(won.value)}</div>
          <Brush />
          <div className="s16-heros">
            <div><b>{won.count.toLocaleString("en-US")}</b><span>chargebacks won</span></div>
            <div><b>{m.win.rate != null ? pct(m.win.rate) : "Not yet"}</b><span>win rate</span></div>
            <div><b>{avgWin != null ? usd(avgWin) : "None yet"}</b><span>average win</span></div>
          </div>
          <ExplainSlot section="overview-hero" items={() => marlo.overviewHero(gates, { won: usd(won.value), count: won.count.toLocaleString("en-US"), avg: avgWin != null ? usd(avgWin) : null })} />
        </div>
        <div><div className="s16-lab">Won back by month</div>
          <LineChart label="Won back by month" w={520} h={190} fmt={usdK} points={m.wonBackByMonth.map((p) => ({ label: p.label, v: p.value, tip: `${p.label}: ${usd(p.value)}` }))} />
        </div>
        <div className="s16-flow"><div className="s16-lab">Where the {m.periodLabel.toLowerCase()} went</div>
          {went.map((x) => (
            <div key={x.k}>
              <div className="s16-h"><span>{x.k === "won" ? "Won back" : STAND_LABELS[x.k]}</span><b>{usd(x.value)}</b></div>
              <div className="s16-t"><i style={{ width: `${(x.value / wentMax) * 100}%`, background: x.k === "won" ? "#7A00E6" : x.k === "lost" ? "#98A2B3" : "#CDA6F7" }} /></div>
            </div>
          ))}
        </div>
      </section>

      <section className="s16-secbox" data-testid="open-now">
        <div className="s16-sech"><h2 className="s16-st">Open right now<ExplainButton section="open-now" title="Open right now" /></h2><div className="s16-ss">As of today · not affected by the date range</div></div>
        <ExplainSlot section="open-now" items={() => marlo.openNow(gates, { needs: usd(totalOpen), due: usd(m.dueSoon.value), fight: m.hasPlaybook ? usd(m.toFight.value) : null })} />
        <div className="s16-kgrid" style={{ gridTemplateColumns: `repeat(${m.hasPlaybook ? 3 : 2}, minmax(0, 1fr))` }}>
          <Tile title="Needs response" count={m.open.length} value={totalOpen} mini={<MiniBar segs={needSegs(m.open)} testid="mini-need" />} />
          <Tile title="Due in 5 days" count={fightsDue.length} value={m.dueSoon.value} red={fightsDue.length > 0} mini={<MiniBar segs={dueSegs(fightsDue)} testid="mini-due" />} />
          {m.hasPlaybook ? <Tile title="To fight" count={m.toFight.count} value={m.toFight.value} mini={<MiniBar segs={worthSegs(m.open)} testid="mini-worth" />} /> : null}
        </div>
      </section>

      <section className="s16-secbox" data-testid="this-period">
        <div className="s16-sech"><h2 className="s16-st">In this period<ExplainButton section="this-period" title="In this period" /></h2><div className="s16-ss">{m.periodLabel}</div></div>
        <ExplainSlot section="this-period" items={() => marlo.thisPeriod(gates, { opened: usd(m.opened.value), wonCount: won.count.toLocaleString("en-US"), wonValue: usd(won.value) })} />
        <div className="s16-kgrid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
          <div className="s16-k"><div className="s16-kh">Opened</div><div className="s16-kl">Chargebacks</div><div className="s16-kv">{m.opened.count.toLocaleString("en-US")}</div><div className="s16-kl">Total value</div><div className="s16-kv">{usd(m.opened.value)}</div></div>
          <div className="s16-k"><div className="s16-kh">Won</div><div className="s16-kl">Chargebacks</div><div className="s16-kv">{won.count.toLocaleString("en-US")}</div><div className="s16-kl">Amount recovered</div><div className="s16-kv">{usd(won.value)}</div></div>
          <div className="s16-k"><div className="s16-kh">Lost</div><div className="s16-kl">Chargebacks</div><div className="s16-kv">{m.stand.lost.count.toLocaleString("en-US")}</div><div className="s16-kl">Amount lost</div><div className="s16-kv">{usd(m.stand.lost.value)}</div><div className="s16-note">A missed deadline counts as lost. Chargeback fees are not included.</div></div>
          <div className="s16-k" data-testid="win-rate-tile"><div className="s16-kh">Win rate</div>
            {m.win.rate != null ? (
              <>
                <Gauge rate={m.win.rate} />
                {m.win.valueRate != null ? <><div className="s16-kl">By value</div><div className="s16-kv">{pct(m.win.valueRate)}</div></> : null}
                <div className="s16-note">Based on {plural(m.win.decided, "decided chargeback")}</div>
              </>
            ) : (
              <><div className="s16-kv">Not yet</div><div className="s16-note">Shown once 10 chargebacks are decided. {m.win.decided} so far.</div></>
            )}
          </div>
        </div>
      </section>

      <div className="s16-row2">
        <Card title="Where your chargebacks stand" sub={`${m.opened.count.toLocaleString("en-US")} opened in the ${m.periodLabel.toLowerCase()}`} testid="stand" marlo={() => marlo.stand({ neverFought: m.stand.notFought.count > 0 })}>
          <div className="s16-cb">
            <div className="s16-stack" aria-hidden>{standKeys.filter((k) => m.stand[k].count > 0).map((k) => <i key={k} style={{ flex: m.stand[k].count, background: STAND_COLOURS[k] }} />)}</div>
            <div className="s16-leg">{standKeys.map((k) => <div key={k}><span className="s16-sw" style={{ background: STAND_COLOURS[k] }} /><span>{STAND_LABELS[k]}</span><span className="s16-c">{m.stand[k].count.toLocaleString("en-US")}</span><span className="s16-v">{usd(m.stand[k].value)}</span></div>)}</div>
            {m.stand.notFought.count > 0 ? <div className="s16-insight"><b>{plural(m.stand.notFought.count, "chargeback")} worth {usd(m.stand.notFought.value)} {m.stand.notFought.count === 1 ? "was" : "were"} never fought.</b>{m.notFoughtSmall * 2 > m.stand.notFought.count ? " Most were under $50." : ""}</div> : null}
          </div>
        </Card>
        <Card title="Win rate by month" sub="By the month the chargeback opened" testid="win-by-month" marlo={marlo.winByMonth}>
          <div className="s16-cb"><LineChart label="Win rate by month" fmt={pct} avg={m.win.rate} points={m.winByMonth.map((p) => ({ label: p.label, v: p.rate, tip: `${p.label}: ${p.won} of ${p.decided} decided won` }))} /></div>
        </Card>
      </div>

      <div className="s16-row2">
        <BreakdownCard title="Chargebacks by reason" sub={m.periodLabel} data={m.reasons} donut testid="reasons" gates={gates} />
        <Card title="Due in the next 14 days" sub="Value due by response deadline" testid="due-next" marlo={marlo.dueNext}>
          <div className="s16-cb"><DueChart m={m} /></div>
        </Card>
      </div>

      <Card title="Needs response" sub={reason ? `${reason} · soonest deadline first` : "Soonest deadline first"} testid="needs-response"
        marlo={() => marlo.needsResponse(gates, { first: rows[0] ? marloRow(rows[0], m, rows[0].dueDate) : null, playbook: m.hasPlaybook })}>
        {listed.length === 0 ? <div className="s16-empty">No chargebacks need a response.</div> : (
          <div className="s16-scroll">
            <table className="s16-stack-sm">
              <thead><tr><th className="s16-n">Amount</th><th>Reason</th><th>Card network</th><th>{m.orderWord}</th><th>Respond by</th>{m.hasPlaybook ? <th>Recommendation</th> : null}<th className="s16-n">Action</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className={`s16-n s16-c-amt${r.urgent ? " s16-urg" : ""}`}><b>{usd(r.amountCents)}</b></td>
                    <td className="s16-wrap">{r.reason}</td>
                    <td><Logo name={r.network} /></td>
                    <td>{r.ref}</td>
                    <td><DaysLeft r={r} /></td>
                    {m.hasPlaybook ? <td className="s16-c-rec">{r.verdict ? verdictLabel(r.verdict, r.amountCents) : ""}</td> : null}
                    <td className="s16-n s16-c-act"><RowAction r={r} basePath={basePath} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="s16-foot">
          <span><b>{listed.length}</b> {listed.length === 1 ? "chargeback needs" : "chargebacks need"} a response</span>
          {listed.length > rows.length ? <button type="button" className="s16-more" onClick={() => setShowAll(true)}>{`See all ${listed.length.toLocaleString("en-US")} chargebacks`}</button> : null}
        </div>
      </Card>
    </div>
  );
}

function Tile({ title, count, value, red, mini }: { title: string; count: number; value: number; red?: boolean; mini?: ReactNode }) {
  return (
    <div className="s16-k">
      <div className="s16-kh">{title}</div>
      <div className="s16-pair">
        <div><div className="s16-kl">Chargebacks</div><div className={`s16-kv${red ? " is-red" : ""}`}>{count.toLocaleString("en-US")}</div></div>
        <div><div className="s16-kl">Total value</div><div className={`s16-kv${red ? " is-red" : ""}`}>{usd(value)}</div></div>
      </div>
      {mini}
    </div>
  );
}

/** The thin bar under each "Open right now" tile (v16 `.kmini`): one segment
 *  per chargeback, as wide as its share. */
type Seg = { w: number; fill: string };
function MiniBar({ segs, testid }: { segs: Seg[]; testid: string }) {
  if (segs.length === 0) return null;
  let x = 0;
  return (
    <svg className="s16-kmini" viewBox="0 0 300 26" preserveAspectRatio="none" aria-hidden data-testid={testid}>
      {segs.map((g, i) => { const r = <rect key={i} x={x} y={8} width={Math.max(1, g.w - 2)} height={10} rx={2} fill={g.fill} />; x += g.w; return r; })}
    </svg>
  );
}
/** Needs response: every open chargeback by value, red when 5 days or fewer are left. */
function needSegs(rows: CaseRow[]): Seg[] {
  const tot = rows.reduce((n, r) => n + r.amountCents, 0);
  return tot > 0 ? rows.map((r) => ({ w: (r.amountCents / tot) * 300, fill: r.urgent ? RED : "#A55BF0" })) : [];
}
/** Due in 5 days: one slot per day, red where something falls due. */
function dueSegs(rows: CaseRow[]): Seg[] {
  return [1, 2, 3, 4, 5].map((d) => ({
    w: 60,
    fill: rows.some((r) => r.days != null && Math.max(1, r.days) === d) ? RED : "#f2f4f7",
  }));
}
/** To fight: the chargebacks to fight, by what each is worth. */
function worthSegs(rows: CaseRow[]): Seg[] {
  const fights = rows.filter((r) => r.verdict === "Fight" && (r.worthCents ?? 0) > 0);
  const tot = fights.reduce((n, r) => n + (r.worthCents ?? 0), 0);
  return tot > 0 ? fights.map((r) => ({ w: ((r.worthCents ?? 0) / tot) * 300, fill: "#7A00E6" })) : [];
}

/* --------------------------------- Measure -------------------------------- */

function MeasureStageAInner({ bundle, channel, basePath }: { bundle: ComputedBundle; channel: Channel; basePath: string }) {
  const m = useModel(bundle, channel);
  const [unit, setUnit] = useState<Unit>("value");
  const topReason = m.reasons.value.items[0];
  const topNet = m.networks.value.items[0];
  const topShare = topReason && m.opened.value > 0 ? Math.round((topReason.value / m.opened.value) * 100) : null;
  const netShares = shares(m.networks[unit].items.map((g) => (unit === "value" ? g.value : g.count)));
  const reasonNames = m.reasons.value.items.map((g) => g.name);
  const avg = m.win.rate;
  const maxWr = Math.max(0.4, ...m.winByReason.map((r) => r.rate ?? 0));
  const lead = topReason && topNet
    ? `${topReason.name} claims on ${topNet.name} cards make up most of your chargebacks.`
    : "No chargebacks in this period.";
  // The action that follows from the line: open the top reason's chargebacks
  // that still need a response (v16 "See fraud chargebacks").
  const topOpen = topReason ? m.open.filter((r) => r.reason === topReason.name).length : 0;
  const gates = marloGates(bundle, m);
  const briefAction = topReason && topOpen > 0
    ? <Link className="s16-pri rr-btn-purple" href={reasonHref(basePath, topReason.name)}>{`See ${topReason.name.toLowerCase()} chargebacks`}</Link>
    : null;
  return (
    <div className="s16" data-testid="stage-a-measure">
      <Brief lead={lead} rest={topReason && topOpen > 0 ? `${plural(topOpen, `${topReason.name.toLowerCase()} chargeback`)} ${topOpen === 1 ? "needs" : "need"} a response.` : null} actions={briefAction}
        explain={{ section: "measure-top-line", items: marlo.measureTopLine }} />

      <section className="s16-lead" data-testid="measure-lead">
        <div className="s16-lab">Chargebacks in the {m.periodLabel.toLowerCase()}<ExplainButton section="measure-lead" title={`Chargebacks in the ${m.periodLabel.toLowerCase()}`} /></div>
        <div className="s16-big">{usd(m.opened.value)}</div>
        <Brush />
        <div className="s16-lsub">{plural(m.opened.count, "chargeback")}.{topReason && topShare != null ? ` ${topReason.name} claims are ${topShare}% of the value.` : ""}</div>
        <ExplainSlot section="measure-lead" items={() => marlo.measureLead(gates, {
          value: usd(m.opened.value),
          items: m.reasons.value.items,
          top: topReason && topShare != null ? { reason: topReason.name, share: String(topShare), topValue: usd(topReason.value), total: usd(m.opened.value) } : null,
        })} />
      </section>

      <Card title="Chargebacks by month" sub={`${m.rangeLabel}, split by reason`} tools={<Toggle unit={unit} set={setUnit} />} testid="by-month" marlo={marlo.byMonth}>
        <div className="s16-cb"><MonthChart m={m} unit={unit} names={reasonNames} /></div>
      </Card>

      <div className="s16-row2">
        <BreakdownCard title="Chargebacks by reason" sub={m.periodLabel} data={m.reasons} donut testid="reasons" gates={gates} />
        <Card title="Chargebacks by card network" sub={m.periodLabel} tools={<Toggle unit={unit} set={setUnit} />} testid="networks"
          marlo={() => { const g0 = m.networks[unit].items[0]; return marlo.networks(gates, { unit, first: g0 ? { network: g0.name, value: usd(g0.value), share: String(netShares[0]) } : null, total: usd(m.networks.value.items.reduce((n, g) => n + g.value, 0)) }); }}>
          <div className="s16-scroll"><table className="s16-stack-lab">
            <thead><tr><th>Card network</th><th className="s16-n">Chargebacks</th><th className="s16-n">Value</th><th className="s16-n">Share</th></tr></thead>
            <tbody>{m.networks[unit].items.map((g, i) => <tr key={g.name}><td><Logo name={g.name} /></td><td className="s16-n" data-label="Chargebacks">{g.count}</td><td className="s16-n" data-label="Value">{usd(g.value)}</td><td className="s16-n" data-label="Share">{netShares[i]}%</td></tr>)}</tbody>
          </table></div>
        </Card>
      </div>

      {m.products ? <BreakdownCard title="Chargebacks by product" sub={m.periodLabel} data={m.products} donut testid="products" gates={gates} /> : null}

      <Card title="Win rate by reason" sub={`Chargebacks the bank has decided · ${m.periodLabel.toLowerCase()}${avg != null ? ` · line marks your overall ${pct(avg)}` : ""}`} testid="win-by-reason" marlo={marlo.winByReason}>
        <div className="s16-cb"><div className="s16-wr">
          {m.winByReason.map((r) => (
            <div key={r.name}>
              <div className="s16-h"><span><b>{r.rate == null ? "–" : pct(r.rate)}</b>{r.name}</span><span>{r.rate != null ? `${r.won} of ${r.decided}` : r.decided > 0 ? `Shown at ${MIN_DECIDED} decided · ${r.decided} so far` : "none decided"}</span></div>
              <div className="s16-t"><i style={{ width: `${((r.rate ?? 0) / maxWr) * 100}%` }} />{avg != null ? <em style={{ left: `${(avg / maxWr) * 100}%` }} /> : null}</div>
            </div>
          ))}
        </div></div>
      </Card>

      {m.repeat.length > 0 ? (
        <Card title="Customers with more than one chargeback" sub={channel === "woo" ? `${m.periodLabel} · counts only the chargebacks this app holds` : m.periodLabel} testid="repeat-customers" marlo={marlo.repeatCustomers}>
          <table className="s16-stack-lab">
            <thead><tr><th>Customer</th><th>{m.orderWord === "Payment" ? "Payments" : "Orders"}</th><th className="s16-n">Chargebacks</th><th className="s16-n">Value</th><th className="s16-n">Last one</th></tr></thead>
            <tbody>{m.repeat.slice(0, 10).map((c) => <tr key={c.label}><td>{c.label}</td><td className="s16-wrap" data-label={m.orderWord === "Payment" ? "Payments" : "Orders"}>{c.refs.slice(0, 3).join(", ")}{c.refs.length > 3 ? ` and ${c.refs.length - 3} more` : ""}</td><td className="s16-n" data-label="Chargebacks">{c.count}</td><td className="s16-n" data-label="Value">{usd(c.value)}</td><td className="s16-n" data-label="Last one">{c.last ?? ""}</td></tr>)}</tbody>
          </table>
        </Card>
      ) : null}

      <Card title="Chargebacks by bank" sub={m.banks ? `The bank that issued the customer's card · named on ${m.banks.named} of ${m.banks.total} chargebacks` : "The bank that issued the customer's card"} testid="banks" marlo={marlo.banks}>
        {m.banks ? (
          <table className="s16-stack-lab">
            <thead><tr><th>Bank</th><th className="s16-n">Chargebacks</th><th className="s16-n">%</th><th className="s16-n">Value</th><th style={{ width: "28%" }}>Share</th></tr></thead>
            <tbody>
              {(() => { const b = m.banks!; const p = shares(b.items.map((g) => g.count)); const top = Math.max(1, ...b.items.map((g) => g.count)); return b.items.map((g, i) => (
                <tr key={g.name}><td className="s16-wrap">{g.name}</td><td className="s16-n" data-label="Chargebacks">{g.count}</td><td className="s16-n" data-label="Share">{p[i]}%</td><td className="s16-n" data-label="Value">{usd(g.value)}</td><td className="s16-c-bar"><div className="s16-t"><i style={{ width: `${(g.count / top) * 100}%`, background: "#7A00E6" }} /></div></td></tr>
              )); })()}
              <tr className="s16-tot"><td><b>All named banks</b></td><td className="s16-n" data-label="Chargebacks"><b>{m.banks.totalCount}</b></td><td className="s16-n" data-label="Share"><b>100%</b></td><td className="s16-n" data-label="Value"><b>{usd(m.banks.totalValue)}</b></td><td className="s16-c-bar" /></tr>
            </tbody>
          </table>
        ) : <div className="s16-empty">{PLATFORM[channel]} does not share the bank that issued the card.</div>}
      </Card>
    </div>
  );
}

function MonthChart({ m, unit, names }: { m: StageAModel; unit: Unit; names: string[] }) {
  const L = 56, Rr = 1090, T = 30, B = 195;
  const tot = (x: StageAModel["byMonth"][number]) => (unit === "value" ? x.value : x.count);
  const ticks = axis(Math.max(...m.byMonth.map(tot)));
  const mx = ticks[ticks.length - 1];
  const y = (v: number) => B - (v / mx) * (B - T);
  const bw = (Rr - L) / Math.max(1, m.byMonth.length);
  const best = Math.max(...m.byMonth.map(tot));
  const f = (v: number) => (unit === "value" ? usdK(v) : v.toLocaleString("en-US"));
  return (
    <svg viewBox="0 0 1100 250" width="100%" role="img" aria-label="Chargebacks by month, split by reason">
      {ticks.map((v) => <g key={v}><line x1={L} x2={Rr} y1={y(v)} y2={y(v)} stroke="#f0f2f5" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{f(v)}</text></g>)}
      {m.byMonth.map((mo, i) => {
        const x = L + bw * i + bw * 0.39, w = bw * 0.22;
        let acc = 0;
        return (
          <g key={mo.label}>
            {names.map((n, j) => {
              const g = mo.byReason[n];
              const v = g ? (unit === "value" ? g.value : g.count) : 0;
              if (!v) return null;
              const r = <rect key={n} x={x} y={y(acc + v)} width={w} height={y(acc) - y(acc + v)} fill={RAMP[j] ?? RAMP[RAMP.length - 1]}><title>{`${mo.label} · ${n}: ${unit === "value" ? usd(v) : plural(v, "chargeback")}`}</title></rect>;
              acc += v;
              return r;
            })}
            {tot(mo) > 0 ? <text x={x + w / 2} y={y(tot(mo)) - 6} textAnchor="middle" style={{ fill: "#344054", fontWeight: 500 }}>{f(tot(mo))}</text> : null}
            {tot(mo) === best && best > 0 && m.byMonth.length > 1 ? <text x={x + w / 2} y={y(tot(mo)) - 22} textAnchor="middle" style={{ fill: "#7A00E6", fontWeight: 600 }}>Highest month</text> : null}
            <text x={x + w / 2} y={B + 20} textAnchor="middle">{mo.label}{i === m.byMonth.length - 1 ? " (to date)" : ""}</text>
          </g>
        );
      })}
      <line x1={L} x2={Rr} y1={B} y2={B} stroke="#e4e7ec" />
      {names.map((n, j) => <g key={n}><rect x={L + j * 150} y={B + 30} width="10" height="10" rx="2" fill={RAMP[j] ?? RAMP[RAMP.length - 1]} /><text x={L + j * 150 + 16} y={B + 39}>{n}</text></g>)}
    </svg>
  );
}

/* --------------------------------- Decide --------------------------------- */

function DecideStageAInner({ bundle, channel, basePath, initialCase }: { bundle: ComputedBundle; channel: Channel; basePath: string; initialCase?: string | null }) {
  const m = useModel(bundle, channel);
  const rows = m.open;
  const [selId, setSelId] = useState<string | null>(initialCase ?? null);
  // A link to another chargeback while Decide is open (a hash change in WP admin) moves the selection.
  useEffect(() => { if (initialCase) setSelId(initialCase); }, [initialCase]);
  const sel = rows.find((r) => r.id === selId) ?? rows[0] ?? null;
  const fights = rows.filter((r) => r.verdict === "Fight");
  const refunds = rows.filter((r) => r.verdict === "Refund" || r.verdict === "Accept");
  const first = fights[0];
  const lead = rows.length === 0
    ? "No chargebacks need a decision right now."
    : `Fight ${fights.length} of your ${plural(rows.length, "open chargeback")}.`;
  const rest = first ? `Start with ${first.ref}, ${first.daysLabel ?? "no deadline given"}.` : null;
  const worthTotal = m.toFight.worth;
  // With no average chance known, the worth is unknown, not $0.00 (Stripe
  // check 4, M4): the headline then states the money at stake instead.
  const stakeRows = fights.length > 0 ? fights : rows;
  const headline = worthTotal > 0
    ? { label: "Worth fighting across your open chargebacks", cents: worthTotal }
    : { label: fights.length > 0 ? "At stake in the chargebacks to fight" : "At stake across your open chargebacks", cents: stakeRows.reduce((n, r) => n + r.amountCents, 0) };
  const plotted = rows.some((r) => r.chance != null);
  const gates = marloGates(bundle, m);
  return (
    <div className="s16" data-testid="stage-a-decide">
      <Brief lead={lead} rest={rest} urgent={m.action.urgent} actions={<BriefActions m={m} basePath={basePath} />}
        explain={{ section: "decide-top-line", items: marlo.decideTopLine }} />

      <section className="s16-lead" data-testid="decide-lead">
        <div className="s16-lab">{headline.label}<ExplainButton section="decide-lead" title={headline.label} /></div>
        <div className="s16-big" data-worth>{usd(headline.cents)}</div>
        <Brush />
        {rows.length > 0 ? <>
          <div className="s16-fsplit" aria-hidden>{fights.length > 0 ? <i style={{ flex: fights.length, background: "#7A00E6" }} /> : null}{rows.length - fights.length > 0 ? <i style={{ flex: rows.length - fights.length, background: "#D0D5DD" }} /> : null}</div>
          <div className="s16-row3"><span>Fight {fights.length}</span><span>{refunds.length > 0 ? `The rest ${refunds.length}` : ""}</span></div>
        </> : null}
        <ExplainSlot section="decide-lead" items={() => marlo.decideLead({ worth: worthTotal > 0, fights: fights.length, others: refunds.length, unrecommended: rows.length - fights.length - refunds.length, open: rows.length })} />
      </section>

      {rows.length === 0 ? <section className="s16-card"><div className="s16-empty">When a chargeback comes in, it shows up here with what to do and what it is worth.</div></section> : (
        <div className="s16-dec">
          <div>
            <Card title="Open chargebacks" sub="Soonest deadline first" testid="decide-table"
              marlo={() => marlo.decideTable(gates, sel ? marloRow(sel, m, sel.dueDate) : null)}>
              <div className="s16-scroll">
                <table className="s16-stack-sm">
                  <thead><tr><th className="s16-n">Amount</th><th>Reason</th><th>Respond by</th><th className="s16-n">Average chance</th><th className="s16-n">Worth fighting</th><th className="s16-n">Action</th></tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className={`s16-click${r === sel ? " s16-sel" : ""}`} tabIndex={0} aria-selected={r === sel}
                        onClick={() => setSelId(r.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelId(r.id); } }}>
                        <td className="s16-n s16-c-amt"><b>{usd(r.amountCents)}</b></td>
                        <td className="s16-wrap">{r.reason}</td>
                        <td className={`s16-wrap${r.urgent ? " s16-red" : ""}`}>{[r.dueDate, r.daysLabel].filter(Boolean).map(keepWhole).join(" · ")}</td>
                        <td className="s16-n" data-label="Average chance">{r.chance != null ? <span className="s16-mini"><span className="s16-t"><i style={{ width: `${r.chance * 100}%` }} /></span>{Math.round(r.chance * 100)}%</span> : "Not known"}</td>
                        <td className="s16-n" data-label="Worth fighting" data-worth>{worthText(r.worthCents)}</td>
                        <td className="s16-n s16-c-act" onClick={(e) => e.stopPropagation()}><RowAction r={r} basePath={basePath} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card title="Where to focus" sub="Each dot is an open chargeback. Bigger dots mean more money. Purple means fight, grey means the rest." testid="focus" marlo={marlo.focus}>
              {plotted
                ? <div className="s16-cb"><Focus rows={rows} sel={sel} onPick={setSelId} /></div>
                : <div className="s16-empty">This chart places each chargeback by the average chance of winning its type. None of your open chargebacks has one yet, so there is nothing to plot.</div>}
            </Card>
          </div>
          {sel ? <Detail r={sel} m={m} bundle={bundle} basePath={basePath} gates={gates} /> : null}
        </div>
      )}
    </div>
  );
}

function Focus({ rows, sel, onPick }: { rows: CaseRow[]; sel: CaseRow | null; onPick: (id: string) => void }) {
  const L = 56, Rr = 620, T = 14, B = 250;
  const ticks = axis(Math.max(...rows.map((r) => r.amountCents)));
  const mx = ticks[ticks.length - 1];
  const cmax = Math.max(0.5, ...rows.map((r) => r.chance ?? 0));
  const X = (c: number) => L + (c / cmax) * (Rr - L);
  const Y = (v: number) => B - (v / mx) * (B - T);
  const top = Math.max(...rows.map((r) => r.amountCents));
  const cticks = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].filter((c) => c <= cmax + 1e-9);
  return (
    <svg viewBox="0 0 640 300" width="100%" role="img" aria-label="Open chargebacks by average chance of winning and amount">
      {ticks.map((v) => <g key={v}><line x1={L} x2={Rr} y1={Y(v)} y2={Y(v)} stroke="#f0f2f5" /><text x={L - 8} y={Y(v) + 4} textAnchor="end">{usdK(v)}</text></g>)}
      {cticks.map((c) => <text key={c} x={X(c)} y={B + 20} textAnchor="middle">{`${Math.round(c * 100)}%`}</text>)}
      <text x={(L + Rr) / 2} y={B + 42} textAnchor="middle">Average chance of winning for the chargeback type</text>
      {rows.filter((r) => r.chance != null).map((r) => {
        const rad = 6 + 12 * Math.sqrt(r.amountCents / top);
        return (
          <g key={r.id} style={{ cursor: "pointer" }} onClick={() => onPick(r.id)}>
            <circle cx={X(r.chance!)} cy={Y(r.amountCents)} r={rad} fill={r.verdict === "Fight" ? "rgba(122,0,230,.85)" : "#98A2B3"} stroke={r === sel ? "#101828" : "#fff"} strokeWidth="2"><title>{`${r.ref} · ${usd(r.amountCents)} · ${Math.round(r.chance! * 100)}% · ${r.verdict ? verdictLabel(r.verdict, r.amountCents) : ""}`}</title></circle>
          </g>
        );
      })}
    </svg>
  );
}

/** Worth fighting, in a cell: unknown when no average chance is known, never a dash. */
function worthText(cents: number | null): string {
  return cents == null ? "Not known" : usd(Math.max(0, cents));
}

function Detail({ r, m, bundle, basePath, gates }: { r: CaseRow; m: StageAModel; bundle: ComputedBundle; basePath: string; gates: Gates }) {
  const steps = trackerSteps({ openedAt: r.openedAt, dueBy: r.dueBy, respondedAt: r.respondedAt, responded: r.respondedAt != null, outcome: null, decidedAt: null }, m.now, m.timeZone);
  const labels = ["Opened", "Responded", "Decided"];
  // The evidence the review notes promise here (Stripe check 5, m2), read
  // and marked the way Fight and the panel do. The Stripe bundle carries none,
  // so the selected chargeback's is read from the same per-chargeback read
  // Fight uses, with the rows the merchant's saved answers fill.
  const carried = bundle.evidence?.[r.id]?.elements ?? [];
  const [read, setRead] = useState<{ id: string; elements: EvidenceElement[]; answered: string[] } | null>(null);
  useEffect(() => {
    if (carried.length > 0 || m.channel !== "stripe") return;
    let live = true;
    (async () => {
      try {
        const res = await fetch(`/radar/api/workspace/dispute-evidence?disputeId=${encodeURIComponent(r.id)}`, { credentials: "include" });
        if (!res.ok) return;
        const body = (await res.json()) as { readiness?: { elements?: EvidenceElement[] }; answered?: string[] };
        if (live && body.readiness?.elements) setRead({ id: r.id, elements: body.readiness.elements, answered: body.answered ?? [] });
      } catch {
        // No evidence read: the card shows the verdict and tracker alone.
      }
    })();
    return () => { live = false; };
  }, [r.id, carried.length, m.channel]);
  const source = carried.length > 0 ? { elements: carried, answered: [] as string[] } : read?.id === r.id ? read : null;
  const ev = source ? markedEvidence(source.elements, new Set(source.answered), { channel: m.channel, deliveredAt: null }) : [];
  return (
    <section className="s16-card" data-testid="decide-detail" aria-live="polite">
      <div className="s16-ch">
        <div><h2 className="s16-ct">{m.orderWord} {r.ref}<ExplainButton section="decide-detail" title={`${m.orderWord} ${r.ref}`} /></h2><div className="s16-ss">{r.reason} · {r.network}</div></div>
        <span className={`s16-dleft${r.urgent ? " is-red" : ""}`}>{r.daysLabel ?? ""}</span>
      </div>
      <ExplainSlot section="decide-detail" items={() => marlo.decideDetail(gates, marloRow(r, m, r.dueBy ? shortDate(r.dueBy, m.timeZone) : null), {
        why: r.verdict != null || r.unchecked,
        opened: steps[0].state === "done" ? steps[0].date ?? null : null,
        trackerPending: steps[0].state === "done" && [steps[1], steps[2]].every((x) => x.state !== "done" && x.state !== "missed"),
        refundLine: r.verdict === "Fight",
      })} />
      <div className="s16-dl">
        <div><div className="s16-kl">Amount</div><div className="s16-v">{usd(r.amountCents)}</div></div>
        <div><div className="s16-kl">Respond by</div><div className={`s16-v${r.urgent ? " s16-late" : ""}`}>{r.dueBy ? shortDate(r.dueBy, m.timeZone) : "Not given"}</div></div>
        <div><div className="s16-kl" data-testid="chance-basis">Average chance for this type</div><div className="s16-v">{r.chance != null ? `${Math.round(r.chance * 100)}%` : "Not known"}</div></div>
        <div><div className="s16-kl">Worth fighting</div><div className="s16-v" data-worth>{worthText(r.worthCents)}</div></div>
      </div>
      {r.verdict ? <p className="s16-plain0" data-testid="decide-why">{r.blocked ?? verdictExplanation(r.verdict, r.chance, r.worthCents, r.amountCents)}</p>
        : r.unchecked ? <p className="s16-plain0" data-testid="decide-why">{UNCHECKED_SENTENCE}</p> : null}
      <ol className="s16-tl" aria-label="Tracker">
        {steps.map((s, i) => (
          <li key={i} className={s.state === "done" ? "is-done" : s.state === "missed" ? "is-missed" : undefined}>
            <b>{labels[i]}</b><span>{s.state === "done" ? s.date ?? "Done" : s.state === "missed" ? "Missed" : "Not yet"}</span>
          </li>
        ))}
      </ol>
      {ev.length > 0 ? (
        <>
          <div className="s16-ch" style={{ borderTop: "1px solid var(--s16-line)" }}><h3 className="s16-ct">Evidence the bank looks for<ExplainButton section="decide-evidence" title="the evidence the card issuer looks for" /></h3></div>
          <ExplainSlot section="decide-evidence" items={marlo.decideEvidence} />
          <ul className="s16-ev" data-testid="decide-evidence">
            {ev.map((e) => <li key={e.id}><span>{e.label}</span><span className={e.state === "found" || e.fromAnswer ? "s16-found" : "s16-red"}>{e.mark}</span></li>)}
          </ul>
        </>
      ) : null}
      <div className="s16-btns">
        {r.verdict === "Fight"
          ? <Link className="s16-pri rr-btn-purple" data-cta="secondary" href={fightHref(basePath, r.id)}>Fight this chargeback</Link>
          : <Link className="s16-sec" href={fightHref(basePath, r.id)}>Fight it anyway</Link>}
        {r.verdict === "Fight" ? <span className="s16-ss" style={{ alignSelf: "center" }}>{r.verdict === "Fight" ? "Or refund it from your " + REFUND_PLACE[m.channel] + "." : ""}</span> : null}
      </div>
    </section>
  );
}

/* ------------------------- Marlo's ⓘ (Stage 0) -------------------------- */

type ExplainProps = { onExplain?: (section: ExplainSection) => void };
const NO_EXPLAIN = () => {};

/**
 * The ⓘ on WooCommerce and Shopify; never Stripe. Shopify draws it only inside
 * the Shopify host's scope (ShopifyMarlo.tsx), so a screen drawn anywhere else
 * with the "shopify" default (the demo workspace, a test) draws none.
 */
function Explainable({ channel, onExplain, children }: { channel: Channel; onExplain?: ExplainProps["onExplain"]; children: ReactNode }) {
  const outer = useContext(ExplainContext);
  if (channel === "shopify" && outer?.open !== undefined) return <>{children}</>;
  if (channel !== "woo") return <ExplainContext.Provider value={null}>{children}</ExplainContext.Provider>;
  // The WooCommerce app holds one scope at its root (src/woo-app/Screen.tsx); a screen drawn on its own gets its own.
  if (outer?.open !== undefined) return <>{children}</>;
  return <ExplainScope onExplain={onExplain ?? NO_EXPLAIN}>{children}</ExplainScope>;
}

export function OverviewStageA({ onExplain, ...p }: Parameters<typeof OverviewStageAInner>[0] & ExplainProps) {
  return <Explainable channel={p.channel} onExplain={onExplain}><OverviewStageAInner {...p} /></Explainable>;
}
export function MeasureStageA({ onExplain, ...p }: Parameters<typeof MeasureStageAInner>[0] & ExplainProps) {
  return <Explainable channel={p.channel} onExplain={onExplain}><MeasureStageAInner {...p} /></Explainable>;
}
export function DecideStageA({ onExplain, ...p }: Parameters<typeof DecideStageAInner>[0] & ExplainProps) {
  return <Explainable channel={p.channel} onExplain={onExplain}><DecideStageAInner {...p} /></Explainable>;
}
