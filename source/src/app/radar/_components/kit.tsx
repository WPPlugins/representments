"use client";

import Link from "next/link";
import { dryBrushAt, dryBrushPath } from "@/lib/og/underline";
import { lockupFrame, type LockupFrame, type LockupGeometry } from "@/lib/brand/lockup-motion";
import { useEffect, useId, useRef, useState } from "react";
import { RR_PRODUCT_NAME, RR_TIERS, type RrTierId } from "@/lib/ratio-radar/product";
import { formatUsd } from "@/lib/currency";
import { CoBrand, useChannel, useHostNav, type Channel } from "../_skin/CoBrand";
import { Explain } from "./Explain";
import type { ExplainKey } from "@/lib/ratio-radar/explain";
import { EvidenceCheck, EvidenceReadinessCard, type EvidenceFetcher } from "./EvidenceCheck";
import { selectHighConfidenceWins } from "@/lib/ratio-radar/payments-core/high-confidence";
import { freshnessLabel } from "@/lib/ratio-radar/dashboard-labels";
import { normalizeTimeZone } from "@/lib/ratio-radar/store-zone";
import { fightHead, pageHead } from "@/lib/marlo/sections";
import { ExplainButton } from "./explain-sections";
import { ExplainSlot } from "./marlo-card";
import { caseRef } from "@/lib/ratio-radar/case-ref";
import type { DisputePrescription, EvidenceReadiness } from "@/lib/ratio-radar/payments-core";

/**
 * Shared dashboard kit for the embedded app. Warm-light composition ported
 * from the approved demos (public/predispute-demo/*.html): a flat sidebar +
 * main (+ optional right rail), the "p." monogram whose dot is the status
 * light, Geist tabular numerals for every figure, and the four pillar hues as
 * functional accents. Calm and native to Shopify admin — no dark marketing
 * surface, no viewport frame. Motion classes come from radar.css.
 */

export const PURPLE = "var(--color-pd-purple)";
export const INK = "var(--color-pd-ink)";
export const HUE = {
  ratio: "var(--color-pd-ratio)", dispute: "var(--color-pd-dispute)",
  fraud: "var(--color-pd-fraud)", outcome: "var(--color-pd-outcome)",
  amber: "var(--pd-warn)", ink: INK,
} as const;
export const TINT = {
  ratio: "var(--pd-ratio-tint)", dispute: "var(--pd-purple-tint)",
  fraud: "var(--pd-fraud-tint)", outcome: "var(--pd-outcome-tint)",
  amber: "var(--pd-warn-tint)", purple: "var(--pd-purple-tint)",
} as const;
// Each step falls back to its hex; the shared skin re-points the steps at system colours.
export const PSCALE = ["#7A00E6", "#9A3BF0", "#B36BF4", "#CB98F8", "#E0C4FB"].map((hex, i) => `var(--rr-pscale-${i}, ${hex})`);

export function pct(bps: number): string { return `${(bps / 100).toFixed(2)}%`; }

// The rate floor lives in a plain module so server components can read the
// actual value; re-exported here so every existing call site is unchanged.
// See src/lib/ratio-radar/rates.ts for why.
export { MIN_RATE_SAMPLE, ratePct } from "@/lib/ratio-radar/rates";

/** A headline as it sits before the purple Dot, which is its full stop: the
 *  sentence's own last "." is dropped (skinViolations: "full stop before the Dot"). */
export function beforeDot(s: string): string { return s.replace(/\.\s*$/, ""); }

/** A headline closed by the purple dot. The last two words and the dot share one
 * no-wrap span, so the dot never wraps onto a line of its own and a date such as "July 2" never splits. */
export function DotHeadline({ text }: { text: string }) {
  const body = beforeDot(text);
  const cut = body.lastIndexOf(" ", body.lastIndexOf(" ") - 1);
  return (
    <>
      {cut >= 0 ? body.slice(0, cut + 1) : null}
      <span className="rep-tie">{cut >= 0 ? body.slice(cut + 1) : body}<span className="rep-dot" aria-hidden /></span>
    </>
  );
}

export function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }
// Merchant-facing references for chargebacks, orders and returns. The scheme
// and why it changed live in src/lib/ratio-radar/case-ref.ts; re-exported here
// so the call sites keep importing from one place.
export { caseRef, type CaseRefKind } from "@/lib/ratio-radar/case-ref";
export function polar(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180; return [cx + r * Math.cos(a), cy - r * Math.sin(a)] as const;
}
export function smooth(pts: Array<readonly [number, number]>) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Count-up for a rendered figure. First paint shows the final value (so
 * nothing depends on the animation); after mount the digits climb to it over
 * ~700ms. Off under reduced motion and in tests. */
function useCountUp(target: number, decimals: number, grouped: boolean): string {
  const format = (n: number) =>
    grouped
      ? Math.round(n).toLocaleString("en-US")
      : n.toFixed(decimals);
  const [text, setText] = useState(() => format(target));
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) { setText(format(target)); return; }
    ran.current = true;
    if (
      process.env.NODE_ENV === "test" ||
      typeof window.matchMedia !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      target === 0
    ) { setText(format(target)); return; }
    const t0 = performance.now(), dur = 700;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setText(format(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, decimals, grouped]);
  return text;
}

/** The engraved-figure treatment: a small superscript $ / % around the
 * tabular Geist digits so every dollar and ratio reads as the same tabular mark.
 * Numeric figures count up on first paint (see useCountUp). */
export function Figure({ value, className, style, still }: { value: string; className?: string; style?: React.CSSProperties; still?: boolean }) {
  const m = value.match(/^([$]?)([\d.,]+)(%?)$/);
  const digitsRaw = m?.[2] ?? "";
  const decimals = digitsRaw.includes(".") ? digitsRaw.split(".")[1].length : 0;
  const grouped = digitsRaw.includes(",") || (decimals === 0 && !digitsRaw.includes("."));
  const target = m ? parseFloat(digitsRaw.replace(/,/g, "")) : 0;
  // `still` skips the count-up: a figure that must match its twin on another
  // screen cannot pass through in-between values a screenshot can catch.
  const counted = useCountUp(still ? 0 : target, decimals, grouped);
  const animated = still ? digitsRaw : counted;
  if (!m) return <span className={`rr-num ${className ?? ""}`} style={style}>{value}</span>;
  const [, pre, , suf] = m;
  return (
    <span className={`rr-num ${className ?? ""}`} style={style}>
      {pre ? <span style={{ fontSize: "0.5em", verticalAlign: "0.32em" }}>{pre}</span> : null}{animated}
      {suf ? <span style={{ fontSize: "0.44em", verticalAlign: "0.5em", marginLeft: "0.04em", color: "var(--color-pd-faint)" }}>{suf}</span> : null}
    </span>
  );
}

/**
 * The one Recovered figure. Overview and Decide both state it, so both read it
 * from here: the ledger's total (disputes won plus fees avoided) in whole
 * dollars, or null when nothing has been recovered yet. Any other figure on a
 * screen is a part of this one and carries its own name.
 */
export function recoveredUsd(ledger: { totalSavedCents: number } | null | undefined): string | null {
  return ledger && ledger.totalSavedCents > 0 ? formatUsd(Math.round(ledger.totalSavedCents / 100)) : null;
}

/** The Recovered figure as drawn, without the count-up, so every screen shows the same digits. */
export function RecoveredFigure({ ledger, style }: { ledger: { totalSavedCents: number } | null | undefined; style?: React.CSSProperties }) {
  const v = recoveredUsd(ledger);
  return v ? <Figure value={v} style={style} still /> : null;
}

/* ==================== brand mark ==================== */

/* ==================== charts ==================== */

export function Spark({ data, color, w = 104, h = 30, fill }: { data: number[]; color: string; w?: number; h?: number; fill?: boolean }) {
  const max = Math.max(...data), min = Math.min(...data), rng = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 3 - ((v - min) / rng) * (h - 6)] as const);
  const gid = `sp${color.replace(/[^a-z]/gi, "")}${data.length}${Math.round(data[0])}`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block" }} aria-hidden>
      {fill ? (<><defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.22" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        <path d={`${smooth(pts)} L ${w} ${h} L 0 ${h} Z`} fill={`url(#${gid})`} /></>) : null}
      <path d={smooth(pts)} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2.6" fill={color} />
    </svg>
  );
}





export function GroupedBars({ data, labels }: { data: Array<{ a: number; b: number }>; labels: string[] }) {
  const W = 540, H = 180, max = Math.max(...data.flatMap((d) => [d.a, d.b])) || 1, n = data.length, gw = W / n, bw = Math.min(16, (gw - 12) / 2), base = H - 22;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ display: "block" }} aria-hidden>
      <defs><linearGradient id="gbP" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8B2FF5" /><stop offset="100%" stopColor="#7A00E6" /></linearGradient></defs>
      {[0.25, 0.5, 0.75, 1].map((g, i) => <line key={i} x1="0" y1={base - g * (base - 8)} x2={W} y2={base - g * (base - 8)} stroke="rgba(20,19,26,.05)" />)}
      {data.map((d, i) => { const cx = i * gw + gw / 2, ah = (d.a / max) * (base - 8), bh = (d.b / max) * (base - 8);
        return (<g key={i}>
          <rect className="rr-bar" style={{ animationDelay: `${i * 0.06}s` }} x={cx - bw - 2} y={base - ah} width={bw} height={ah} rx={4} fill="#E7D6FA" />
          <rect className="rr-bar" style={{ animationDelay: `${i * 0.06 + 0.03}s` }} x={cx + 2} y={base - bh} width={bw} height={bh} rx={4} fill="url(#gbP)" />
          <text x={cx} y={H - 5} textAnchor="middle" fontFamily="var(--pd-text)" fontSize="10.5" fill="var(--color-pd-faint)">{labels[i]}</text>
        </g>); })}
    </svg>
  );
}

export function NestedCircles({ rings }: { rings: Array<{ label: string; value: string; color: string }> }) {
  const W = 210, maxR = 78, B = 168;
  return (
    <svg viewBox={`0 0 ${W} 178`} className="w-full rr-ring" style={{ maxWidth: 230 }} aria-hidden>
      {rings.map((r, i) => { const rad = maxR * (1 - i / rings.length), cy = B - rad;
        return (<g key={i}><circle cx={W / 2} cy={cy} r={rad} fill={r.color} /><text x={W / 2} y={cy - rad + 18} textAnchor="middle" fontFamily="var(--pd-data)" fontSize="14" fill={i === 0 ? "#5A008F" : "#fff"}>{r.value}</text><text x={W / 2} y={cy - rad + 31} textAnchor="middle" fontFamily="var(--pd-text)" fontSize="9" fill={i === 0 ? "#7A4CA8" : "rgba(255,255,255,.85)"}>{r.label}</text></g>); })}
    </svg>
  );
}

export function MiniBars({ data, color = PURPLE }: { data: number[]; color?: string }) {
  const W = 460, H = 120, max = Math.max(...data), n = data.length, gap = 6, bw = (W - gap * (n - 1)) / n;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ display: "block" }} aria-hidden>
      <defs><linearGradient id="barp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8B2FF5" /><stop offset="100%" stopColor={color} /></linearGradient></defs>
      {data.map((v, i) => {
        const bh = (v / max) * (H - 6), x = i * (bw + gap), last = i === n - 1;
        return <rect key={i} className="rr-bar" style={{ animationDelay: `${i * 0.05}s` }} x={x} y={H - bh} width={bw} height={bh} rx={4} fill={last ? "url(#barp)" : "#EDE4FB"} />;
      })}
    </svg>
  );
}

/**
 * A rate per named thing, as a bar.
 *
 * `sample` is not decoration. Three banks at 11%, 12% and 12% look like a
 * ranking until you know one is off 11 disputes and another off 40, at which
 * point the gap between them stops meaning anything. The count travels beside
 * every rate so the reader can weigh it.
 */
export function IssuerBars({ items }: { items: Array<{ name: string; pct: number; sample?: number }> }) {
  return (
    <div className="flex flex-col gap-3.5 rr-progfx">
      {items.map((it) => (
        <div key={it.name}>
          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <span className="rr-body text-[13px] text-[var(--color-pd-soft)] min-w-0 truncate">{it.name}</span>
            <span className="shrink-0">
              {it.sample != null ? (
                <span className="rr-body text-[11.5px] text-[var(--color-pd-faint)] mr-2">
                  of <span className="rr-num">{it.sample}</span> resolved
                </span>
              ) : null}
              <span className="rr-num text-[13px]" style={{ color: PURPLE }}>{it.pct}%</span>
            </span>
          </div>
          <div className="rr-prog-track"><div className="rr-prog-fill" style={{ width: `${it.pct}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

/* ==================== stat row ==================== */

export type StatTone = "up" | "down" | "warn" | "flat";
export function StatRow({ children }: { children: React.ReactNode }) {
  return <div className="rr-statrow">{children}</div>;
}
export function Stat({ hue, tint, glyph, label, value, delta, deltaTone = "flat", explain }: {
  hue: string; tint: string; glyph: React.ReactNode; label: string; value: string; delta?: string; deltaTone?: StatTone;
  /** Key into the hover-explainer copy. See lib/ratio-radar/explain.ts. */
  explain?: ExplainKey;
}) {
  // A value with no digit in it ("Awaiting data", "clear") is a state, not a
  // figure: it renders in the quiet sans so the serif never wraps around words.
  const textual = !/\d/.test(value);
  // The icon chip is retired: an engraved hue tick carries the pillar colour
  // and the small-caps label does the naming, as on the marketing dashboard.
  void glyph; void tint;
  const head = <div className="rr-stat-k">{label}</div>;
  return (
    <div className="rr-stat">
      <span className="rr-stat-tick" style={{ background: hue }} />
      <div className="min-w-0">
        {/* The LABEL carries the explainer, not the whole cell: a tooltip that
            opens whenever the cursor crosses a stat would fire constantly while
            someone is just moving across the row. */}
        {explain ? <Explain k={explain}>{head}</Explain> : head}
        {/* A textual value stacks its delta underneath instead of beside it.
            Both the value row and the delta are `white-space: nowrap`, so a
            long value ("None projected") next to a long delta ("1.56% in Jun
            2026") cannot wrap and overflows the card — which is what put the
            Jun 2026 figure outside the stat panel, reading as though it were
            floating loose on the page. A short numeral ("0.60%", "43%") has
            room for both on one line and keeps it. */}
        <div className={`rr-stat-v${textual && delta ? " rr-stat-v--stacked" : ""}`}>
          {textual ? <span className="rr-stat-txt">{value}</span> : <Figure value={value} />}
          {delta ? <span className={`rr-delta ${deltaTone === "flat" ? "" : deltaTone}`}>{delta}</span> : null}
        </div>
      </div>
    </div>
  );
}

/* The line scale lived here, and was deleted on 2026-09-06 under ruling B2.
 * It drew the merchant's rate as a marker on a graded track running to the
 * level where payouts stop, with the acquirer level etched on the way — three
 * published lines in one component, and the last carrier of them in the
 * product after the forecast and the band ladder went on 2026-09-05. Nothing
 * replaced it in place: the space it held on both screens is now the rate per
 * card brand, which is a fact about the merchant's own book. */

/** The designed empty state: a dashed disc, a plain statement of what is
 * missing, and what fills it. The literal honesty of the words is the point —
 * this only dresses the room they sit in. */
export function Empty({ glyph, title, note, center }: {
  glyph?: React.ReactNode; title: string; note: string; center?: boolean;
}) {
  return (
    <div className={`rr-empty${center ? " rr-empty--center" : ""}`}>
      <span className="rr-empty-disc">{glyph ?? I.pulse}</span>
      <div>
        <div className="rr-empty-t">{title}</div>
        <div className="rr-empty-s" style={{ marginTop: 3 }}>{note}</div>
      </div>
    </div>
  );
}

/** Marks a chart that is illustrative, not computed from the store's data
 * yet (per the honesty rule: bind what's real, label the rest SAMPLE). */
export function Sample({ label = "SAMPLE" }: { label?: string }) {
  return (
    <span className="rr-tag rr-tag--muted" title="Illustrative, not computed from your store's data yet" style={{ letterSpacing: ".06em" }}>
      {label}
    </span>
  );
}

/* ==================== icons ==================== */

export const I = {
  home: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></svg>,
  gauge: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  scale: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h10" /></svg>,
  shield: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 4v5c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7z" /></svg>,
  chart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19V5M4 19h16M8 15l3-4 3 2 4-6" /></svg>,
  target: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /><circle cx="12" cy="12" r="4" /></svg>,
  coins: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" /></svg>,
  clock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  pulse: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h4l2-6 4 12 2-6h6" /></svg>,
  trophy: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M9 19h6M12 14v5" /></svg>,
  card: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></svg>,
  alert: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.5" /></svg>,
  eye: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>,
  calendar: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 9h18M8 3v4M16 3v4" /></svg>,
  info: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.5" /></svg>,
  download: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></svg>,
};

/* ==================== prescription column ==================== */

const PILLARS = {
  fight: { hue: HUE.dispute, label: "Fight" }, refund: { hue: HUE.ratio, label: "Refund to deflect" }, accept: { hue: "var(--color-pd-faint)", label: "Accept" },
} as const;

export function PrescriptionColumn({ kind, items, emptyNote, evidenceFetcher, evidence }: {
  kind: keyof typeof PILLARS; items: DisputePrescription[]; emptyNote: string; evidenceFetcher?: EvidenceFetcher;
  evidence?: Record<string, EvidenceReadiness> | null;
}) {
  const { hue, label } = PILLARS[kind];
  return (
    <section className="rr-panel flex flex-col">
      <div className="flex items-baseline justify-between"><h3 className="rr-display text-[22px]">{label}</h3><span className="rr-num text-[18px]" style={{ color: hue }}>{items.length}</span></div>
      <div className="mt-1 h-[3px] rounded-full" style={{ background: `color-mix(in srgb, ${hue} 45%, transparent)` }} />
      {items.length === 0 ? (<p className="mt-4 rr-body text-[13px] text-[var(--color-pd-faint)]">{emptyNote}</p>) : (
        <ul className="mt-4 flex-1 space-y-4">
          {items.slice(0, 4).map((p) => (
            <li key={p.disputeId} className="border-t border-[var(--color-pd-rule)] pt-3.5 first:border-t-0 first:pt-0">
              <p className="rr-body text-[13px] leading-relaxed text-[var(--color-pd-soft)]">{p.rationale}</p>
              <div className="mt-2 flex items-baseline gap-2"><span className="rr-label text-[10px]">{p.action === "fight" ? "Worth" : "Saves"}</span><span className="rr-num text-[15px]">{formatUsd(Math.round(p.evAdvantageCents / 100))}</span>{p.winProb != null ? <span className="rr-body text-[11px] text-[var(--color-pd-faint)]">{Math.round(p.winProb * 100)}% estimate</span> : null}</div>
              {evidence?.[p.disputeId] ? (
                <EvidenceReadinessCard readiness={evidence[p.disputeId]} />
              ) : evidenceFetcher ? (
                <EvidenceCheck disputeId={p.disputeId} fetcher={evidenceFetcher} />
              ) : null}
            </li>
          ))}
          {items.length > 4 ? <li className="rr-body text-[12px] text-[var(--color-pd-faint)]">And {items.length - 4} more.</li> : null}
        </ul>
      )}
    </section>
  );
}

/**
 * The compelling-evidence surface (N2): fight cases whose order history
 * qualifies them for a CE 3.0 remedy. Renders nothing when none qualify.
 *
 * It was headed "High-confidence wins" over the sentence "these are your best
 * chances of winning", which the book can contradict: the demo store's
 * highest-probability fights are duplicate-processing cases at 95%, and no
 * order history touches those. The panel is about one specific remedy and now
 * says so, and it leads with the strongest chance inside its own set rather
 * than the largest cheque.
 */
export function HighConfidenceStrip({ fight, evidence }: {
  fight: DisputePrescription[]; evidence?: Record<string, EvidenceReadiness> | null;
}) {
  const wins = selectHighConfidenceWins(fight, evidence);
  if (wins.length === 0) return null;
  return (
    <section className="rr-panel mt-6" data-testid="high-confidence-wins">
      <div className="flex items-baseline justify-between">
        <Explain k="backedByHistory" as="div"><h2 className="rr-display text-[22px]">Backed by order history</h2></Explain>
        <span className="rr-num text-[18px]" style={{ color: PURPLE }}>{wins.length}</span>
      </div>
      <p className="rr-body text-[12.5px] text-[var(--color-pd-faint)] mt-1">
        These customers bought from you before. Visa lets that history answer a fraud
        claim, and nothing else you can file carries as much weight. Strongest first.
      </p>
      <ul className="mt-4 space-y-3">
        {wins.slice(0, 4).map(({ prescription: p }) => (
          <li key={p.disputeId} className="flex items-center justify-between gap-4 border-t border-[var(--color-pd-rule)] pt-3 first:border-t-0 first:pt-0">
            <span className="rr-num text-[13px] text-[var(--color-pd-ink)]">{caseRef("CB", p.disputeId)}</span>
            <span className="rr-tag rr-tag--fight">Repeat customer</span>
            {/* Expected value, not the disputed amount the Overview table shows
                for the same case, so it carries the same "Worth" label as the
                fight column (FiguresAgree.test.tsx). */}
            <span className="flex items-baseline gap-2"><span className="rr-label text-[10px]">Worth</span><span className="rr-num text-[13.5px]">{formatUsd(Math.round(p.evAdvantageCents / 100))}</span></span>
            {p.winProb != null ? <span className="rr-body text-[11px] text-[var(--color-pd-faint)]">{Math.round(p.winProb * 100)}% estimate</span> : null}
          </li>
        ))}
        {wins.length > 4 ? <li className="rr-body text-[12px] text-[var(--color-pd-faint)]">And {wins.length - 4} more.</li> : null}
      </ul>
    </section>
  );
}

/** The master representments.com wordmark, inlined.
 *
 * It renders as a component rather than an <img> because the app host rewrites
 * every path to /radar/*, so a /brand/... URL 404s there. Inlining also lets
 * the letterforms take a colour: cream on the dark rail, ink in the footer.
 * The period keeps the fixed brand purple in both, and "com" is the same ink
 * at 55%, as the site header draws it (founder, 2026-11-16). */
export function Wordmark({ height = 20, ink = "var(--color-pd-ink)", period }: { height?: number; ink?: string; period?: LockupPhase }) {
  return (
    <svg viewBox="30 -1068 17649 1589" style={{ height, display: "block" }} role="img" aria-label="representments.com">
      <path fill={ink} d="M693 -900Q748 -900 774 -871.5Q800 -843 800 -798Q800 -743 768.5 -712Q737 -681 691 -681Q659 -681 631 -688.5Q603 -696 574.5 -703Q546 -710 513 -710Q490 -710 464 -704.5Q438 -699 413.5 -687.5Q389 -676 367 -660L343 -700Q405 -754 456 -792Q507 -830 549.5 -853.5Q592 -877 627.5 -888.5Q663 -900 693 -900ZM399 -712V-98L554 -48V0H56V-48L202 -96V-681Q188 -696 166.5 -709.5Q145 -723 117 -737Q89 -751 54 -765V-798L347 -907H375ZM1320 -907Q1433 -907 1511.5 -859Q1590 -811 1634.5 -719Q1679 -627 1688 -495H1043V-579L1568 -600L1484 -556Q1479 -638 1458 -694.5Q1437 -751 1399 -780.5Q1361 -810 1304 -810Q1238 -810 1188.5 -775.5Q1139 -741 1111.5 -669.5Q1084 -598 1084 -488Q1084 -373 1125.5 -293.5Q1167 -214 1244 -172Q1321 -130 1426 -130Q1470 -130 1510.5 -139.5Q1551 -149 1590 -167.5Q1629 -186 1666 -212L1689 -165Q1634 -105 1575.5 -63Q1517 -21 1454 0.5Q1391 22 1322 22Q1194 22 1097 -35.5Q1000 -93 945.5 -195Q891 -297 891 -429Q891 -563 942.5 -671.5Q994 -780 1090 -843.5Q1186 -907 1320 -907ZM2610 -435Q2610 -600 2536.5 -685Q2463 -770 2341 -770Q2291 -770 2243 -761.5Q2195 -753 2151.5 -736Q2108 -719 2070 -692L2063 -770Q2122 -806 2174 -832Q2226 -858 2271 -874.5Q2316 -891 2355.5 -899Q2395 -907 2430 -907Q2559 -907 2647 -853.5Q2735 -800 2780.5 -706Q2826 -612 2826 -487Q2826 -329 2760 -215Q2694 -101 2585.5 -39.5Q2477 22 2346 22Q2289 22 2237.5 8.5Q2186 -5 2137.5 -30Q2089 -55 2040 -91H2132V400L2297 449V497H1789V449L1935 401V-682Q1921 -697 1900 -710.5Q1879 -724 1850 -738Q1821 -752 1786 -767V-799L2066 -909H2095L2132 -774V-277Q2132 -219 2159.5 -174Q2187 -129 2237.5 -104.5Q2288 -80 2356 -80Q2436 -80 2492.5 -121.5Q2549 -163 2579.5 -242.5Q2610 -322 2610 -435ZM3589 -900Q3644 -900 3670 -871.5Q3696 -843 3696 -798Q3696 -743 3664.5 -712Q3633 -681 3587 -681Q3555 -681 3527 -688.5Q3499 -696 3470.5 -703Q3442 -710 3409 -710Q3386 -710 3360 -704.5Q3334 -699 3309.5 -687.5Q3285 -676 3263 -660L3239 -700Q3301 -754 3352 -792Q3403 -830 3445.5 -853.5Q3488 -877 3523.5 -888.5Q3559 -900 3589 -900ZM3295 -712V-98L3450 -48V0H2952V-48L3098 -96V-681Q3084 -696 3062.5 -709.5Q3041 -723 3013 -737Q2985 -751 2950 -765V-798L3243 -907H3271ZM4216 -907Q4329 -907 4407.5 -859Q4486 -811 4530.5 -719Q4575 -627 4584 -495H3939V-579L4464 -600L4380 -556Q4375 -638 4354 -694.5Q4333 -751 4295 -780.5Q4257 -810 4200 -810Q4134 -810 4084.5 -775.5Q4035 -741 4007.5 -669.5Q3980 -598 3980 -488Q3980 -373 4021.5 -293.5Q4063 -214 4140 -172Q4217 -130 4322 -130Q4366 -130 4406.5 -139.5Q4447 -149 4486 -167.5Q4525 -186 4562 -212L4585 -165Q4530 -105 4471.5 -63Q4413 -21 4350 0.5Q4287 22 4218 22Q4090 22 3993 -35.5Q3896 -93 3841.5 -195Q3787 -297 3787 -429Q3787 -563 3838.5 -671.5Q3890 -780 3986 -843.5Q4082 -907 4216 -907ZM5078 -907Q5144 -907 5197.5 -895.5Q5251 -884 5316 -856L5332 -614H5267L5159 -857L5245 -768Q5202 -795 5162 -808Q5122 -821 5080 -821Q4998 -821 4953.5 -790Q4909 -759 4909 -703Q4909 -655 4935 -626Q4961 -597 5009.5 -576Q5058 -555 5122 -533Q5170 -517 5213.5 -495Q5257 -473 5291 -441.5Q5325 -410 5344.5 -365.5Q5364 -321 5364 -258Q5364 -167 5318.5 -104.5Q5273 -42 5192 -10.5Q5111 21 5004 21Q4937 21 4877.5 11Q4818 1 4768 -19L4727 -272H4793L4931 -16L4802 -100Q4839 -84 4868.5 -76Q4898 -68 4925 -65Q4952 -62 4978 -62Q5080 -62 5136.5 -98.5Q5193 -135 5193 -207Q5193 -248 5173.5 -274.5Q5154 -301 5120 -320Q5086 -339 5043 -354.5Q5000 -370 4953 -387Q4891 -410 4845 -443Q4799 -476 4773.5 -526Q4748 -576 4748 -649Q4748 -732 4790.5 -789Q4833 -846 4908 -876.5Q4983 -907 5078 -907ZM5942 -907Q6055 -907 6133.5 -859Q6212 -811 6256.5 -719Q6301 -627 6310 -495H5665V-579L6190 -600L6106 -556Q6101 -638 6080 -694.5Q6059 -751 6021 -780.5Q5983 -810 5926 -810Q5860 -810 5810.5 -775.5Q5761 -741 5733.5 -669.5Q5706 -598 5706 -488Q5706 -373 5747.5 -293.5Q5789 -214 5866 -172Q5943 -130 6048 -130Q6092 -130 6132.5 -139.5Q6173 -149 6212 -167.5Q6251 -186 6288 -212L6311 -165Q6256 -105 6197.5 -63Q6139 -21 6076 0.5Q6013 22 5944 22Q5816 22 5719 -35.5Q5622 -93 5567.5 -195Q5513 -297 5513 -429Q5513 -563 5564.5 -671.5Q5616 -780 5712 -843.5Q5808 -907 5942 -907ZM6775 -712V-94L6915 -48V0H6432V-48L6578 -96V-681Q6560 -701 6526 -720.5Q6492 -740 6430 -765V-798L6705 -907H6733ZM7040 -48 7180 -94V-574Q7180 -627 7159.5 -663.5Q7139 -700 7096.5 -719Q7054 -738 6991 -738Q6919 -738 6856 -714.5Q6793 -691 6760 -657L6724 -695Q6788 -759 6838.5 -800Q6889 -841 6933.5 -864.5Q6978 -888 7023 -897.5Q7068 -907 7118 -907Q7251 -907 7314.5 -827.5Q7378 -748 7378 -582V-96L7525 -48V0H7040ZM7907 -262Q7907 -195 7948.5 -162Q7990 -129 8069 -129Q8106 -129 8150 -136.5Q8194 -144 8245 -159V-100Q8179 -55 8128 -28.5Q8077 -2 8035.5 8.5Q7994 19 7957 19Q7883 19 7827.5 -6.5Q7772 -32 7741 -84.5Q7710 -137 7710 -215V-731L7581 -813V-847Q7610 -863 7638.5 -881Q7667 -899 7695 -918.5Q7723 -938 7750.5 -958.5Q7778 -979 7804.5 -1000.5Q7831 -1022 7857 -1044H7907V-856ZM7828 -769 7829 -885H8216L8202 -769ZM8656 -712V-94L8787 -48V0H8313V-48L8459 -96V-681Q8441 -701 8407 -720.5Q8373 -740 8311 -765V-798L8586 -907H8614ZM9220 -645V-94L9351 -48V0H8892V-48L9023 -94V-588Q9023 -640 9002.5 -673.5Q8982 -707 8943 -723.5Q8904 -740 8850 -740Q8787 -740 8728 -719Q8669 -698 8639 -666L8605 -708Q8665 -767 8712.5 -806Q8760 -845 8802 -866.5Q8844 -888 8886 -897.5Q8928 -907 8975 -907Q9062 -907 9116 -872.5Q9170 -838 9195 -779Q9220 -720 9220 -645ZM9784 -604V-96L9932 -48V0H9456V-48L9587 -94V-588Q9587 -641 9566 -674Q9545 -707 9506.5 -723.5Q9468 -740 9413 -740Q9350 -740 9291 -719Q9232 -698 9202 -665L9168 -707Q9228 -767 9275.5 -805.5Q9323 -844 9365.5 -866Q9408 -888 9449.5 -897.5Q9491 -907 9539 -907Q9668 -907 9726 -829Q9784 -751 9784 -604ZM10452 -907Q10565 -907 10643.5 -859Q10722 -811 10766.5 -719Q10811 -627 10820 -495H10175V-579L10700 -600L10616 -556Q10611 -638 10590 -694.5Q10569 -751 10531 -780.5Q10493 -810 10436 -810Q10370 -810 10320.5 -775.5Q10271 -741 10243.5 -669.5Q10216 -598 10216 -488Q10216 -373 10257.5 -293.5Q10299 -214 10376 -172Q10453 -130 10558 -130Q10602 -130 10642.5 -139.5Q10683 -149 10722 -167.5Q10761 -186 10798 -212L10821 -165Q10766 -105 10707.5 -63Q10649 -21 10586 0.5Q10523 22 10454 22Q10326 22 10229 -35.5Q10132 -93 10077.5 -195Q10023 -297 10023 -429Q10023 -563 10074.5 -671.5Q10126 -780 10222 -843.5Q10318 -907 10452 -907ZM11285 -712V-94L11425 -48V0H10942V-48L11088 -96V-681Q11070 -701 11036 -720.5Q11002 -740 10940 -765V-798L11215 -907H11243ZM11550 -48 11690 -94V-574Q11690 -627 11669.5 -663.5Q11649 -700 11606.5 -719Q11564 -738 11501 -738Q11429 -738 11366 -714.5Q11303 -691 11270 -657L11234 -695Q11298 -759 11348.5 -800Q11399 -841 11443.5 -864.5Q11488 -888 11533 -897.5Q11578 -907 11628 -907Q11761 -907 11824.5 -827.5Q11888 -748 11888 -582V-96L12035 -48V0H11550ZM12417 -262Q12417 -195 12458.5 -162Q12500 -129 12579 -129Q12616 -129 12660 -136.5Q12704 -144 12755 -159V-100Q12689 -55 12638 -28.5Q12587 -2 12545.5 8.5Q12504 19 12467 19Q12393 19 12337.5 -6.5Q12282 -32 12251 -84.5Q12220 -137 12220 -215V-731L12091 -813V-847Q12120 -863 12148.5 -881Q12177 -899 12205 -918.5Q12233 -938 12260.5 -958.5Q12288 -979 12314.5 -1000.5Q12341 -1022 12367 -1044H12417V-856ZM12338 -769 12339 -885H12726L12712 -769ZM13195 -907Q13261 -907 13314.5 -895.5Q13368 -884 13433 -856L13449 -614H13384L13276 -857L13362 -768Q13319 -795 13279 -808Q13239 -821 13197 -821Q13115 -821 13070.5 -790Q13026 -759 13026 -703Q13026 -655 13052 -626Q13078 -597 13126.5 -576Q13175 -555 13239 -533Q13287 -517 13330.5 -495Q13374 -473 13408 -441.5Q13442 -410 13461.5 -365.5Q13481 -321 13481 -258Q13481 -167 13435.5 -104.5Q13390 -42 13309 -10.5Q13228 21 13121 21Q13054 21 12994.5 11Q12935 1 12885 -19L12844 -272H12910L13048 -16L12919 -100Q12956 -84 12985.5 -76Q13015 -68 13042 -65Q13069 -62 13095 -62Q13197 -62 13253.5 -98.5Q13310 -135 13310 -207Q13310 -248 13290.5 -274.5Q13271 -301 13237 -320Q13203 -339 13160 -354.5Q13117 -370 13070 -387Q13008 -410 12962 -443Q12916 -476 12890.5 -526Q12865 -576 12865 -649Q12865 -732 12907.5 -789Q12950 -846 13025 -876.5Q13100 -907 13195 -907Z" />
      <path fill={"var(--color-pd-purple)"} fillOpacity={period && period !== "rest" ? 0 : undefined} data-wordmark-period="" data-period-state={period} d="M13794 -262Q13856 -262 13896 -222.5Q13936 -183 13936 -123Q13936 -64 13896 -24Q13856 16 13794 16Q13732 16 13692 -24Q13652 -64 13652 -123Q13652 -183 13692 -222.5Q13732 -262 13794 -262Z" />
      <path fill={ink} fillOpacity={0.55} d="M14612 -907Q14706 -907 14762 -886.5Q14818 -866 14842 -835Q14866 -804 14866 -772Q14866 -740 14852 -715.5Q14838 -691 14813 -677Q14788 -663 14757 -663Q14730 -663 14705.5 -677.5Q14681 -692 14658 -713Q14635 -734 14612 -755Q14589 -776 14564.5 -790.5Q14540 -805 14513 -805Q14456 -805 14405.5 -773.5Q14355 -742 14324 -677Q14293 -612 14293 -510Q14293 -389 14332 -304Q14371 -219 14443 -175Q14515 -131 14615 -131Q14676 -131 14733.5 -151.5Q14791 -172 14848 -213L14871 -165Q14814 -101 14757 -59.5Q14700 -18 14640 2Q14580 22 14515 22Q14392 22 14298.5 -34.5Q14205 -91 14153 -191Q14101 -291 14101 -420Q14101 -522 14135 -610.5Q14169 -699 14234 -765.5Q14299 -832 14394.5 -869.5Q14490 -907 14612 -907ZM15453 -77Q15526 -77 15581 -112Q15636 -147 15667 -221Q15698 -295 15698 -413Q15698 -543 15668 -630.5Q15638 -718 15583 -762.5Q15528 -807 15449 -807Q15377 -807 15322 -772.5Q15267 -738 15236 -663.5Q15205 -589 15205 -471Q15205 -343 15234.5 -255Q15264 -167 15320 -122Q15376 -77 15453 -77ZM15446 22Q15309 22 15206.5 -35.5Q15104 -93 15048 -195.5Q14992 -298 14992 -433Q14992 -572 15051.5 -679Q15111 -786 15215.5 -846.5Q15320 -907 15457 -907Q15595 -907 15696.5 -849.5Q15798 -792 15854.5 -690Q15911 -588 15911 -452Q15911 -313 15851.5 -206Q15792 -99 15687.5 -38.5Q15583 22 15446 22ZM16379 -712V-94L16510 -48V0H16036V-48L16182 -96V-681Q16164 -701 16130 -720.5Q16096 -740 16034 -765V-798L16309 -907H16337ZM16943 -645V-94L17074 -48V0H16615V-48L16746 -94V-588Q16746 -640 16725.5 -673.5Q16705 -707 16666 -723.5Q16627 -740 16573 -740Q16510 -740 16451 -719Q16392 -698 16362 -666L16328 -708Q16388 -767 16435.5 -806Q16483 -845 16525 -866.5Q16567 -888 16609 -897.5Q16651 -907 16698 -907Q16785 -907 16839 -872.5Q16893 -838 16918 -779Q16943 -720 16943 -645ZM17507 -604V-96L17655 -48V0H17179V-48L17310 -94V-588Q17310 -641 17289 -674Q17268 -707 17229.5 -723.5Q17191 -740 17136 -740Q17073 -740 17014 -719Q16955 -698 16925 -665L16891 -707Q16951 -767 16998.5 -805.5Q17046 -844 17088.5 -866Q17131 -888 17172.5 -897.5Q17214 -907 17262 -907Q17391 -907 17449 -829Q17507 -751 17507 -604Z" />

    </svg>
  );
}

/* ==================== Andamento attribution ==================== */

/** The Andamento parent-brand wordmark: "andamento" in EB Garamond 600
 * lowercase with the family purple dot. Same vector treatment as the
 * marketing site's footer (Chrome.tsx AndamentoWordmark); the font variable
 * is loaded by both radar document shells. */
export function AndamentoWordmark({ size = 15, color }: { size?: number; color?: string }) {
  return (
    <span
      style={{
        fontFamily: "var(--font-andamento), 'EB Garamond', ui-serif, Georgia, serif",
        fontWeight: 600,
        fontSize: size,
        lineHeight: 1,
        color: color ?? "var(--color-pd-ink)",
        letterSpacing: "-0.02em",
        textTransform: "none",
        whiteSpace: "nowrap",
        display: "inline-flex",
        alignItems: "baseline",
      }}
    >
      andamento
      <span
        aria-hidden
        style={{
          display: "inline-block",
          width: "0.4em",
          height: "0.4em",
          borderRadius: "50%",
          background: "#7A00E6",
          marginLeft: "0.14em",
          transform: "translateY(-0.02em)",
        }}
      />
    </span>
  );
}

/** The full attribution row: the small-caps "From" label beside the official
 * wordmark. One component so every page foot renders it identically. */
export function AndamentoAttribution({ size = 15, light }: { size?: number; light?: boolean }) {
  // Baseline-aligned: the caps label and the Garamond wordmark share one
  // baseline, so the pair reads as a set phrase rather than two stacked parts.
  return (
    <span style={{ display: "inline-flex", alignItems: "baseline", gap: 8, whiteSpace: "nowrap" }}>
      <span className="rr-foot-attr" style={{ letterSpacing: ".1em", color: light ? "#8F8B9E" : undefined }}>From</span>
      <AndamentoWordmark size={size} color={light ? "#F2EFE8" : undefined} />
    </span>
  );
}

/* ==================== dispute mix ==================== */

/** The claim mix: fraud-coded against non-fraud disputes, the split card
 * networks read differently and the first thing a dispute analyst looks at.
 * Both counts come off the ratio numerator, so this is the store's own data.
 * Two series, so: direct labels, a surface gap between segments, and text in
 * ink tokens rather than the series colour.
 *
 * Colour: two steps of the purple ordinal ramp, not the fraud red. A share of
 * a whole is a composition, and the fraud hue rendered it as an alarm — a
 * store told in green that its ratio is under the limits met a 91% red bar
 * two inches below, which reads as a contradiction. The pair is PSCALE[0] and
 * PSCALE[3], validated as an ordinal ramp (monotone lightness, ΔL clear, light
 * end 2.16:1 on the card surface, hue spread 11°); lightness carries the
 * distinction, so a deuteranope reads it as well as anyone. */
export function MixBar({ fraud, nonFraud }: { fraud: number; nonFraud: number }) {
  const total = fraud + nonFraud;
  if (total === 0) return null;
  const fPct = Math.round((fraud / total) * 100);
  const [DEEP, PALE] = [PSCALE[0], PSCALE[3]];
  return (
    <div className="rr-mix">
      <div className="rr-mix-track">
        <span
          className="rr-mix-seg"
          style={{ width: `${(fraud / total) * 100}%`, background: DEEP }}
        />
        <span
          className="rr-mix-seg"
          style={{ width: `${(nonFraud / total) * 100}%`, background: PALE }}
        />
      </div>
      <div className="rr-mix-keys">
        <span className="rr-mix-key">
          <span className="rr-dot" style={{ background: DEEP }} />
          Fraud claims <b className="rr-num">{fraud}</b>
          <i>{fPct}%</i>
        </span>
        <span className="rr-mix-key">
          <span className="rr-dot" style={{ background: PALE }} />
          Everything else <b className="rr-num">{nonFraud}</b>
          <i>{100 - fPct}%</i>
        </span>
      </div>
    </div>
  );
}

/* ==================== the restraint ledger ==================== */

/**
 * What the advice saves by leaving disputes alone.
 *
 * Every prescription the engine files under accept or refund_deflect carries
 * `evAdvantageCents` = the loss avoided by not responding: the response fee and
 * the expected value of a fight that was more likely to fail than land. Summed,
 * it is the counterfactual cost of the fight-everything default.
 *
 * It is also the number a success-fee competitor cannot print. A vendor paid a
 * share of recoveries earns nothing from a dispute you decline, so "leave this
 * one" is advice their revenue model forbids. A flat fee is what makes the
 * recommendation possible, so the panel says that plainly.
 *
 * The second figure is separate on purpose. Winning a representment recovers
 * the money but does not remove the chargeback from your ratio — it counted the
 * day it was filed. Only a refund at the inquiry stage keeps it out. Recovery
 * and ratio are two objectives, and the engine trades between them when you are
 * near a threshold.
 */
export function RestraintPanel({ playbook }: {
  playbook: { accept: DisputePrescription[]; refundDeflect: DisputePrescription[]; fight: DisputePrescription[] } | null;
}) {
  if (!playbook) return null;
  const left = [...playbook.accept, ...playbook.refundDeflect];
  if (left.length === 0) return null;
  const avoidedCents = left.reduce((n, p) => n + p.evAdvantageCents, 0);
  const total = left.length + playbook.fight.length;
  // A deflection keeps the chargeback out of the ratio entirely; a win does
  // not. Counted separately because they serve different objectives.
  const deflections = playbook.refundDeflect.length;
  // Three verdicts, identified by label and position rather than by colour:
  // the brand purple and blue sit at CVD ΔE 1.0 (deutan), so a stacked bar
  // would be unreadable to a deuteranope. The hue tick is decoration here; the
  // label carries the identity.
  const cells: Array<{ k: string; n: number; hue: string }> = [
    { k: "Worth fighting", n: playbook.fight.length, hue: HUE.dispute },
    { k: "Better to refund", n: deflections, hue: HUE.ratio },
    { k: "Let go", n: playbook.accept.length, hue: "var(--color-pd-faint)" },
  ];
  return (
    <section className="rr-panel rr-restraint" data-testid="restraint-panel" style={{ marginBottom: "var(--rr-vrhythm)" }}>
      <div className="rr-cardh">
        <Explain k="verdictSplit" as="div"><h3>What to do with each chargeback</h3></Explain>
        <span className="rr-tag rr-tag--muted">{total} to decide</span>
      </div>
      <div className="rr-verdictsplit">
        {cells.map((c) => (
          <div key={c.k} className="rr-vs-cell">
            <span className="rr-vs-tick" style={{ background: c.hue }} />
            <div className="min-w-0">
              <div className="rr-vs-n rr-num">{c.n}</div>
              <div className="rr-vs-k">{c.k}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="rr-restraint-grid">
        <div>
          <Explain k="restraintCost" as="div"><div className="rr-label">What fighting the rest would cost</div></Explain>
          <div className="rr-hero-fig" style={{ marginTop: 8, fontSize: "2rem" }}>
            <Figure value={formatUsd(Math.round(avoidedCents / 100))} />
          </div>
          <p className="rr-restraint-b">
            Money you would spend fighting chargebacks you would probably lose.
            We charge a flat price, not a cut of what you win, so telling you to
            skip one costs us nothing.
          </p>
        </div>
        <div className="rr-restraint-side">
          <Explain k="refundReason" as="div"><div className="rr-label">Why we sometimes say refund</div></Explain>
          <p className="rr-restraint-b" style={{ marginTop: 10 }}>
            {deflections > 0
              ? "Refund early and the chargeback never counts. Win it and the money comes back, but the chargeback still counts either way."
              : "These already count against your rate, so accepting them saves you a response you would probably lose."}
          </p>
        </div>
      </div>
    </section>
  );
}

/* ==================== root causes ==================== */

/** Policy recommendations: the patterns the engine found across recent
 * disputes and the operational change each one points at. Computed by the
 * prescription engine and, until now, never surfaced. Hidden when empty —
 * a store with no pattern does not need a panel saying so. */
export function PolicyPanel({ policies }: { policies: Array<{ id: string; trigger: string; recommendation: string; affectedDisputeIds: string[] }> }) {
  if (!policies.length) return null;
  return (
    <section className="rr-panel" data-testid="policy-panel" style={{ marginBottom: "var(--rr-vrhythm)" }}>
      <div className="rr-cardh">
        <Explain k="patterns" as="div"><h3>Why these keep happening</h3></Explain>
        <span className="rr-tag rr-tag--muted">{policies.length} pattern{policies.length === 1 ? "" : "s"}</span>
      </div>
      <p className="rr-body text-[18px] text-[var(--color-pd-faint)] -mt-3 mb-1">
        What keeps causing your chargebacks, and what to change.
      </p>
      <ul className="mt-4 space-y-4">
        {policies.map((p) => (
          <li key={p.id} className="rr-policy">
            <span className="rr-policy-tick" />
            <div className="min-w-0">
              <div className="rr-policy-t">{p.trigger}</div>
              <div className="rr-policy-r">{p.recommendation}</div>
            </div>
            <span className="rr-policy-n rr-num">{p.affectedDisputeIds.length}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// WinBar lived here: the win rate as a large figure over a segmented record
// bar. Its only mount was the standalone Outcomes "Win rate" panel, which was
// removed as a duplicate of the stat row above it. The component stayed
// exported and imported afterwards, so neither tsc nor lint flagged it. Git
// history has it if the panel ever comes back.

/* ==================== boot state screen ==================== */

/** The branded frame for every pre-dashboard state (loading, connected,
 * error, sign-in): monogram, serif heading, quiet prose, pill actions.
 * Boot screens are the first paint a reviewer sees; they carry the brand
 * the same way the dashboard does. */
/* ==================== app shell ==================== */

type Pillar = "overview" | "measure" | "decide" | "fight" | "ledger";
// `path` is a suffix appended to the Sidebar's basePath (default /radar). The
// same nav serves the Shopify embedded app (/radar/*) and the Stripe workspace
// (/radar/app/*); only the base differs.
type NavDef = { key: Pillar; label: string; path?: string; icon: React.ReactNode; needs?: RrTierId };

/** The v16 menu icons (stage-a-v16.html, frozen 2026-11-13): one stroke
 *  weight, drawn in the text colour. */
function NavIcon({ d }: { d: string }) {
  return <svg className="rep-navicon" viewBox="0 0 24 24" aria-hidden focusable="false"><path d={d} /></svg>;
}
const NAV: NavDef[] = [
  { key: "overview", label: "Overview", path: "", icon: <NavIcon d="M3 11l9-7 9 7M5 10v10h14V10" /> },
  { key: "measure", label: "Measure", path: "/measure", icon: <NavIcon d="M4 20V10M10 20V4M16 20v-7M22 20H2" /> },
  { key: "decide", label: "Decide", path: "/decide", icon: <NavIcon d="M12 3v18M5 7h14M5 7l-3 6h6zM19 7l-3 6h6zM8 21h8" />, needs: "standard" },
  // The sequence IS the product — visibility, then guidance, then the
  // resources to fight back. Fight is on sale (founder ruling 2026-10-04); a
  // plan below it sees the tier badge here and FightSoon's explanation behind
  // the route, never a dead control.
  { key: "fight", label: "Fight", path: "/fight", icon: <NavIcon d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />, needs: "premium" },
];
/** The reference surfaces: how the system works, not what the store's numbers
 * are. They sit below a gap so the three screens stay the spine of the menu. */
const REFERENCE_NAV = [
  { key: "method", label: "Calculations", path: "/method", icon: <NavIcon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01" /> },
  { key: "help", label: "Help", path: "/help", icon: <NavIcon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 16.5v.01" /> },
] as const;

/** The master wordmark and, under it, the tagline with its brush underline
 *  under "every" (founder, 2026-11-07; v16 sidebar). Shared by the sidebar,
 *  Shopify's top band and the solo frame, so the three lockups cannot drift.
 *
 *  It moves as the website's homepage lockup does (founder, 2026-11-16): when
 *  it comes into view the Dot drops onto "every", writes the underline and
 *  lands as the wordmark's period (src/lib/brand/lockup-motion.ts). It renders
 *  finished, so server markup and pages without JavaScript read whole; it
 *  plays once per session, never on the next screen, and not at all under
 *  reduced motion. The Dot rides inside "every", so nothing shifts. */
export function BrandLockup({ basePath = "/radar", channel }: { basePath?: string; channel?: Channel | null }) {
  const every = useRef<HTMLSpanElement>(null);
  const line = useRef<SVGSVGElement>(null);
  const brand = useRef<HTMLAnchorElement>(null);
  const clip = useId();
  const [phase, setPhase] = useState<LockupPhase>("rest");
  const [frame, setFrame] = useState<LockupFrame | null>(null);
  const [dotSize, setDotSize] = useState(0);

  useEffect(() => {
    if (lockupPlayed() || prefersReducedMotion()) return;
    if (typeof IntersectionObserver === "undefined" || !every.current) return;
    setPhase("waiting");
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        markLockupPlayed();
        const geo = measureLockup(every.current!, line.current!, brand.current!);
        setDotSize(geo.size);
        setPhase("playing");
        let t0 = 0;
        const tick = (now: number) => {
          if (!t0) t0 = now;
          const f = lockupFrame((now - t0) / 1000, geo, false);
          setFrame(f);
          if (f.done) setPhase("rest");
          else raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
    );
    // The lockup tops every screen, so any of it in view starts the Dot.
    io.observe(every.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const progress = phase === "rest" ? 1 : (frame?.progress ?? 0);
  const dot = phase === "playing" ? frame?.dot : null;

  return (
    <>
      <Link ref={brand} href={basePath} className="rr-brand" aria-label="representments.com">
        <Wordmark height={15} ink="#101828" period={phase} />
      </Link>
      <span className="rep-tagline">
        Chargeback defense for{" "}
        <span className="rep-nobr">
          <span ref={every} className="rep-every">
            every
            <svg ref={line} viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden focusable="false" data-underline-progress={progress}>
              <defs>
                <clipPath id={clip}>
                  <rect x={-20} y={-40} width={20 + progress * 1020} height={160} />
                </clipPath>
              </defs>
              <path fill="#7A00E6" d={dryBrushPath(1)} clipPath={`url(#${clip})`} />
            </svg>
            {dot ? (
              <span
                className="rep-dot"
                data-lockup-dot=""
                aria-hidden="true"
                style={{
                  left: dot.x - dotSize / 2,
                  top: dot.y - dotSize / 2,
                  width: dotSize,
                  height: dotSize,
                  transform: `scale(${dot.sx}, ${dot.sy})`,
                }}
              />
            ) : null}
          </span>{" "}business.
        </span>
      </span>
      {channel ? <CoBrand platform={channel} /> : null}
    </>
  );
}

/** rest: finished; waiting: in place but empty until in view; playing: the Dot is moving. */
type LockupPhase = "rest" | "waiting" | "playing";

/** Once per page load, and once per tab session where storage allows, so a
 *  full page load between screens (WordPress admin) does not replay it. */
const PLAYED_KEY = "rep-lockup-played";
let playedThisLoad = false;
function lockupPlayed(): boolean {
  if (playedThisLoad) return true;
  try {
    return window.sessionStorage.getItem(PLAYED_KEY) === "1";
  } catch {
    return false;
  }
}
function markLockupPlayed() {
  playedThisLoad = true;
  try {
    window.sessionStorage.setItem(PLAYED_KEY, "1");
  } catch {
    // Storage blocked (private window, third-party iframe): the page-load flag still holds.
  }
}
function prefersReducedMotion(): boolean {
  try {
    return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Where the Dot rests and travels, in px inside "every". It is the
 *  wordmark's period throughout, so the handover never jumps. */
function measureLockup(every: HTMLElement, line: SVGSVGElement, brand: HTMLElement): LockupGeometry {
  const o = every.getBoundingClientRect();
  const u = line.getBoundingClientRect();
  const p = brand.querySelector("[data-wordmark-period]")?.getBoundingClientRect();
  // Rects come back scaled by any zoomed or transformed ancestor; the Dot is
  // placed in the lockup's own px, so divide that scale back out. offsetWidth
  // is rounded to a whole px, so a ratio within 5% of 1 is rounding, not zoom.
  const ratio = every.offsetWidth > 0 && o.width > 0 ? o.width / every.offsetWidth : 1;
  const k = Math.abs(ratio - 1) < 0.05 ? 1 : ratio;
  const size = (p?.width || 3 * k) / k;
  const along = (f: number) => {
    const [x, y] = dryBrushAt(f);
    return { x: (u.left - o.left + (x / 1000) * u.width) / k, y: (u.top - o.top + (y / 80) * u.height) / k };
  };
  return {
    start: along(0),
    end: along(1),
    period: p ? { x: (p.left - o.left + p.width / 2) / k, y: (p.top - o.top + p.height / 2) / k } : along(1),
    size,
    along,
  };
}

// No "Ledger" nav item: the recovered-value ledger renders as cards on the
// Overview and Decide screens; a nav entry with no route behind it would be
// a dead control.

const TIER_RANK: Record<RrTierId, number> = { free: 0, standard: 1, premium: 2 };

/** Does this tier reach that one? The nav and the pillar screens share it so a
 * locked nav item and a locked screen can never disagree. */
export function tierAllows(tier: RrTierId, needs: RrTierId): boolean {
  return TIER_RANK[tier] >= TIER_RANK[needs];
}

/**
 * What a merchant sees on a screen their plan does not include.
 *
 * Previously these screens rendered their full layout against an empty
 * bundle, so a Monitor merchant opening Fraud or Outcomes got a wall of
 * "None yet" — the product looking broken rather than the plan looking
 * incomplete. The nav badged them as locked while the screens opened anyway.
 */
export function LockedScreen({ needs, what, upgradeUrl }: { needs: RrTierId; what: string; upgradeUrl?: string }) {
  const tier = RR_TIERS[needs];
  return (
    <section className="rr-panel p-8" data-testid="locked-screen">
      <div className="rr-label" style={{ color: PURPLE }}>{tier.label}</div>
      <h2 className="rr-display text-[clamp(20px,2.1vw,26px)] leading-tight mt-2">{what}</h2>
      <p className="mt-3 rr-body text-[14px] leading-relaxed text-[var(--color-pd-soft)] max-w-[54ch]">
        {tier.job} This screen is part of {tier.label}, so there is nothing here
        on your current plan.
      </p>
      {upgradeUrl ? <a href={upgradeUrl} target="_top" className="rr-btn rr-btn-purple mt-6">See plans</a> : null}
    </section>
  );
}

/** The upsell shown on the sidebar for a merchant who has not unlocked the
 * next rung. Hidden at the top tier. The button renders only when the caller
 * supplies a real plans URL (the embedded boot does); a button that goes
 * nowhere is worse than no button. */
function SideUpsell({ tier, upgradeUrl, bankIdentityAvailable = true }: {
  tier: RrTierId;
  upgradeUrl?: string;
  /** False on a Stripe account with no card-present volume, where the issuing
   *  bank behind a dispute is not a wait but an absence: Stripe exposes no BIN
   *  and names the bank only on its in-person rails. The Overview's larger
   *  Defend pitch has branched on this since it shipped; this one did not, and
   *  sold the $499 tier partly on a panel the account can never fill. */
  bankIdentityAvailable?: boolean;
}) {
  // Two upgrades are on sale: free -> Decide, and Decide -> Fight (founder
  // ruling 2026-10-04). A Fight merchant is at the top and gets no pitch.
  void bankIdentityAvailable;
  if (tier === "standard") {
    const fight = RR_TIERS.premium;
    return (
      <div className="rr-sidecard">
        <h4>{fight.label} writes the response</h4>
        <p>Fight drafts a response for each chargeback you choose to fight, from the chargeback type and your own order records, with no limit on how many.</p>
        {upgradeUrl ? (
          <a href={upgradeUrl} target="_top" className="rr-btn rr-btn-purple rr-btn-block">Upgrade to {fight.label}</a>
        ) : null}
      </div>
    );
  }
  if (tier !== "free") return null;
  const next = RR_TIERS.standard;
  return (
    <div className="rr-sidecard">
      <h4>{next.label} decides every chargeback</h4>
      <p>Your odds on every chargeback, a recommendation with the reasoning, and the evidence that chargeback type turns on. Win a chargeback and you keep every dollar of it.</p>
      {upgradeUrl ? (
        <a href={upgradeUrl} target="_top" className="rr-btn rr-btn-purple rr-btn-block">Upgrade to {next.label}</a>
      ) : null}
    </div>
  );
}

export function Sidebar({ active, tier, upgradeUrl, basePath = "/radar", sideUpsell = true, bankIdentityAvailable = true, channel, connected = false, connectionLabel }: { active: Pillar; tier: RrTierId; upgradeUrl?: string; basePath?: string;
  /** Passed to the Defend pitch so it does not sell the bank watchlist to an
   *  account that can never fill it. See SideUpsell. */
  bankIdentityAvailable?: boolean;
  /** False when the main column already sells the same next tier — two pitches
   *  for one plan on one screen reads as a nag, not an offer. */
  sideUpsell?: boolean;
  /** The platform this app runs in. Falls back to the entry's ChannelProvider;
   *  with neither, the lockup is the wordmark alone. */
  channel?: Channel;
  /** True on a screen drawn from the store's own data, which is proof the
   *  connection is live; the line then reads "Connected" (the co-brand line
   *  above names the platform; "WooCommerce · connected" overran the
   *  sidebar). A
   *  reference screen (Help) can open without a connection, so it says
   *  nothing rather than claim one. */
  connected?: boolean;
  /** Overrides that line's wording. */
  connectionLabel?: string }) {
  const fromContext = useChannel();
  const ch = channel ?? fromContext;
  const connection = connectionLabel ?? (connected && ch ? "Connected" : null);
  return (
    <aside className="rr-side">
      {/* The co-brand lockup: the master wordmark, and beneath it the
          platform's own logo with "for Shopify". No divider between them. */}
      <div className="rep-lockup">
        <BrandLockup basePath={basePath} channel={ch} />
        {connection ? (
          <span className="rep-connection" data-testid="connection-label">
            <span className="rep-livedot" aria-hidden />
            {connection}
          </span>
        ) : null}
      </div>
      <nav className="rep-nav" aria-label="Screens">
        {NAV.map((n) => {
          const locked = n.needs != null && TIER_RANK[tier] < TIER_RANK[n.needs];
          const tierLabel = n.needs ? RR_TIERS[n.needs].label : null;
          const on = active === n.key;
          const cls = `rr-navi${on ? " active" : ""}`;
          const inner = (
            <>
              {n.icon}
              <span className="rep-navlabel">{n.label}</span>
              {locked && tierLabel ? <span className="rr-tier">{tierLabel}</span> : null}
            </>
          );
          return n.path != null ? (
            <Link key={n.key} href={`${basePath}${n.path}`} className={cls} aria-current={on ? "page" : undefined}>{inner}</Link>
          ) : (
            <div key={n.key} className={cls} aria-disabled>{inner}</div>
          );
        })}
      </nav>
      {/* Reference rail: the surfaces that explain the system rather than
          report on the store, set apart by space alone. */}
      <nav className="rep-nav rep-nav--ref" aria-label="Reference">
        {REFERENCE_NAV.map((n) => (
          <Link key={n.key} href={`${basePath}${n.path}`} className="rr-navi rr-navi--ref">{n.icon}<span className="rep-navlabel">{n.label}</span></Link>
        ))}
      </nav>
      {sideUpsell ? <SideUpsell tier={tier} upgradeUrl={upgradeUrl} bankIdentityAvailable={bankIdentityAvailable} /> : null}
      {/* "From andamento" is said once per screen, in the footer (ShellFoot). */}
    </aside>
  );
}

/** The three intelligence systems as the marketing site names them, each
 * bound to its hue. The HUE keys still read ratio/dispute/fraud/outcome: they
 * name a colour token, not a product, and were deliberately left out of the
 * 2026-08-30 rename. `ledger` is not a screen — it is the recovered-value
 * cards, which now sit on Decide. */
const INTEL: Record<Pillar, { name: string; hue: string }> = {
  overview: { name: "representments.com Intelligence", hue: "var(--color-pd-purple)" },
  ledger: { name: "Decide Intelligence", hue: HUE.dispute },
  measure: { name: "Measure Intelligence", hue: HUE.ratio },
  decide: { name: "Decide Intelligence", hue: HUE.dispute },
  fight: { name: "Fight Intelligence", hue: HUE.outcome },
};

/** The intelligence-system designation row: the pillar hue and the system
 * name the marketing site sells — so the screen a merchant lands on is the
 * system they were promised. Type and hue only; no pictorial mark. */
export function IntelKicker({ pillar, style }: { pillar: Pillar; style?: React.CSSProperties }) {
  const intel = INTEL[pillar];
  return (
    <div className="rr-intel" style={style}>
      <span className="rr-dot" style={{ background: intel.hue, width: 7, height: 7 }} />
      <span className="rr-intel-k">{intel.name}</span>
    </div>
  );
}

/** The page header and page footer as their own components, so the
 *  master-detail Disputes screen — which builds its own grid rather than
 *  going through AppShell — wears identical chrome instead of a near-copy.
 *  Both are placed by the shell grid, not by their callers. */
export function ShellHead({ pillar, title, subtitle, actions, reference, updated, monthScope, onRefresh, modeLabel, zoneKnown = false }: {
  pillar: Pillar; title: string; subtitle?: string; actions?: React.ReactNode; reference?: boolean;
  /** Retired with v16 (2026-11-13): the head is the screen's name, and the
   *  screen's own action sentence says what matters today. Accepted so older
   *  callers still compile; not drawn. */
  headline?: string;
  updated?: string | null; monthScope?: string; onRefresh?: () => void;
  /** A screen about one chargeback names its mode here ("Test mode" or
   *  "Live") in place of the freshness label; null names none. */
  modeLabel?: string | null;
  /** The store's time zone is known (Marlo's note-4 gate on card 2). */
  zoneKnown?: boolean;
}) {
  // Marlo (WooCommerce only; elsewhere the ⓘ and card draw nothing): the
  // period (range on Overview and Measure, counts on Decide) and freshness,
  // or Fight's count and mode.
  const fightHeadOn = modeLabel !== undefined;
  const marloSection = fightHeadOn ? "fight-head" : "page-head";
  const marloItems = () => fightHeadOn
    ? fightHead({ mode: modeLabel ?? null })
    : pageHead({ usd: true, zone: zoneKnown }, { period: actions ? (pillar === "decide" ? "counts" : "range") : null, freshness: updated || null });
  // v16: the screen's name on the left in Geist, the period on the right.
  // A screen that passes its own period (`actions`) replaces the month label.
  return (
    <header className="rr-head" data-pillar={pillar}>
      <div className="rep-headrow">
        <h1 className="rr-hello">{title}</h1>
        {reference ? (
          monthScope ? <div className="rep-headmeta"><span className="rep-period">{monthScope}</span></div> : null
        ) : (
          <div className="rep-headmeta">
            {actions ?? (monthScope ? <span className="rep-period">{monthScope}</span> : null)}
            {modeLabel !== undefined
              ? (modeLabel ? <span className="rep-updated">{modeLabel}</span> : null)
              : <span className="rep-updated">{updated ? `Updated ${updated}` : "Live"}</span>}
            <ExplainButton section={marloSection} title={fightHeadOn ? "this chargeback's mode" : "the period and when it was updated"} />
            {onRefresh ? (
              <button type="button" className="rep-refresh" onClick={onRefresh}>
                Refresh
              </button>
            ) : null}
          </div>
        )}
      </div>
      {reference ? null : <ExplainSlot section={marloSection} items={marloItems} />}
      {subtitle ? <p className="rr-subtle">{subtitle}</p> : null}
    </header>
  );
}

export function ShellFoot() {
  return (
    <footer className="rr-foot">
      <span className="rr-foot-brand"><Wordmark height={15} /></span>
      <span className="rr-foot-note">Calculated from your own orders. Your payment provider assesses your account separately.</span>
      <span className="rr-foot-rule" />
      <AndamentoAttribution />
    </footer>
  );
}

/** A headed page in the brand chrome without the app nav — for surfaces a
 * visitor can reach without a session (the public help page the listings link
 * to). Same header rule, wordmark footer, and attribution as the app shell. */
export function ShellFrame({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="rr-main rr-main--solo">
      <div className="rr-head">
        <div className="min-w-0">
          <div className="rr-intel">
            <span className="rr-dot" style={{ background: PURPLE, width: 7, height: 7 }} />
            <span className="rr-intel-k">{RR_PRODUCT_NAME}</span>
          </div>
          <div className="rr-hello">{title}</div>
          <div className="rr-subtle">{subtitle}</div>
        </div>
      </div>
      {children}
      <footer className="rr-foot">
        <span className="rr-foot-brand"><Wordmark height={15} /></span>
        <span className="rr-foot-note">Calculated from your own orders. Your payment provider assesses your account separately.</span>
        <span className="rr-foot-rule" />
        <AndamentoAttribution />
      </footer>
    </main>
  );
}

/**
 * Shopify carries the app's menu in its own admin (ShopifyAppNav), so a
 * Shopify screen has no in-app sidebar (founder, 2026-11-08). The co-brand
 * lockup it would have carried sits on an ink band above the screen instead.
 * Stripe and WooCommerce keep the sidebar.
 */
export function useTopNav(channel?: Channel): boolean {
  const fromContext = useChannel();
  const hostNav = useHostNav();
  return hostNav && (channel ?? fromContext) === "shopify";
}

export function TopBand({ channel, basePath = "/radar" }: { channel: Channel; basePath?: string }) {
  return (
    <div className="rep-topband">
      <div className="rep-lockup">
        <BrandLockup basePath={basePath} channel={channel} />
      </div>
    </div>
  );
}

export function AppShell({ active, tier = "premium", upgradeUrl, title, subtitle, headline, actions, rail, children, basePath = "/radar", band, syncedAt, timeZone, monthScope, reference, onRefresh, sideUpsell, bankIdentityAvailable, channel, connected, connectionLabel, modeLabel }: {
  active: Pillar; tier?: RrTierId; upgradeUrl?: string; title: string; subtitle?: string; actions?: React.ReactNode; rail?: React.ReactNode; children: React.ReactNode; basePath?: string;
  /** The large line under the designation; defaults to the title. */
  headline?: string;
  /** The platform this app runs in; see Sidebar. */
  channel?: Channel;
  /** See Sidebar: true on screens drawn from the store's data. */
  connected?: boolean;
  connectionLabel?: string;
  /** See ShellHead: the mode of the one chargeback on screen. */
  modeLabel?: string | null;
  /** A reference surface (Method, Help): static prose, no store data, so the
   *  freshness and period chrome is suppressed. */
  reference?: boolean;
  /** False when this screen already sells the next tier in its main column. */
  sideUpsell?: boolean;
  /** Whether this merchant's platform can name the issuing bank. Reaches the
   *  sidebar Defend pitch; see SideUpsell. Absent means yes. */
  bankIdentityAvailable?: boolean;
  /** Re-read the store. Rendered inside the header slot beside the freshness
   *  pill rather than as a button floating above the frame. */
  onRefresh?: () => void;
  /** ISO time of the last sync behind this render; drives the freshness pill.
   *  Absent → the header falls back to a plain "Live" pill. */
  syncedAt?: string;
  /** The store's zone the freshness date prints in (WooCommerce); absent = UTC. */
  timeZone?: string;
  /** Honest month label for the date pill ("Jun 2026", or "… · month to date"
   *  on a partial anchor). Absent → the generic "Last full month". */
  monthScope?: string;
  /** A line of figures straight under the title (SkinBand), when a screen
   *  has one. */
  band?: React.ReactNode;
}) {
  const updated = freshnessLabel(syncedAt, new Date(), timeZone);
  const topNav = useTopNav(channel);
  return (
    <>
    {topNav ? <TopBand channel="shopify" basePath={basePath} /> : null}
    <div className={`rr-shell${rail ? " rr-shell--rail" : ""}${topNav ? " rr-shell--topnav" : ""}`}>
      {topNav ? null : <Sidebar active={active} tier={tier} upgradeUrl={upgradeUrl} basePath={basePath} sideUpsell={sideUpsell} bankIdentityAvailable={bankIdentityAvailable} channel={channel} connected={connected} connectionLabel={connectionLabel} />}
      {/* The header is a shell child spanning the content columns, so the
          designation, title and freshness pills hold the same geometry
          whether or not the screen has a rail — and identical geometry to the
          master-detail screen, which mounts the same component. */}
      <ShellHead pillar={active} title={title} subtitle={subtitle} headline={headline} actions={actions} reference={reference} updated={updated} monthScope={monthScope} onRefresh={onRefresh} modeLabel={modeLabel} zoneKnown={normalizeTimeZone(timeZone) !== undefined} />
      <main className="rr-main">
        {band}
        {children}
      </main>
      {rail}
      {/* The footer is a shell child, not a main child, so it stays last on
          every layout. When the rail reflows under the main column at
          embedded widths, the footer follows it instead of being stranded
          in the middle of the page. */}
      <ShellFoot />
    </div>
    </>
  );
}
