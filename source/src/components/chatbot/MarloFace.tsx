"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CREAM, FaceRig, INK, LINE, PURPLE, WHITE, faceStyle, frameOf, stillFrame, type Frame, type Look, type MarloState } from "./marlo-face-model";
import styles from "./marlo.module.css";

// Marlo's face, ligne claire version 2 (founder approved 2026-11-16). One SVG
// per face, built once; every frame after that only changes attributes
// (review 5). The face moves when woken by hover, open or a change of state,
// and every burst of motion is still within 5 seconds of starting, whatever
// wakes it again on the way, thinking included (WCAG 2.2.2). It pauses off
// screen and in a hidden tab. Under reduced motion each state is one still and nothing
// follows the pointer. It is decorative: the control around it has the name.
//
// Version 4 (rulings 21-24, founder 2026-11-18): every stroke is one 1.5px
// non-scaling line. With scene="office" (the open panel) Marlo always stands in
// a small office in the same line (Option B, ruling 29), grown once from the
// drawn ground line (Option A) as the panel opens. The grow is a CSS transition
// keyed on data-scene; it is instant when the reduced prop is set (data-reduced).

export const SETTLE_MS = 5000;
/** Settling toward the still starts this long before the 5-second stop. */
const LEAD_MS = 1000;

const JSX_NAME: Record<string, string> = {
  "stroke-width": "strokeWidth",
  "data-shape": "data-shape",
};

function jsx(a: Record<string, string> | undefined): Record<string, string> {
  const o: Record<string, string> = {};
  if (!a) return o;
  for (const k of Object.keys(a)) o[JSX_NAME[k] ?? k] = a[k];
  return o;
}

type Props = {
  state: MarloState;
  /** Height in CSS pixels. At 48 and below the face is shown without hands. */
  size: number;
  reduced: boolean;
  /** Move on mount. The launcher passes false: its only motion of its own is
      the one-time noticing burst (WCAG 2.2.2). */
  wakeOnMount?: boolean;
  /** "office": the office (Option B) in every state, grown once from Option A
      on mount (ruling 29).
      Ignored at 48px and below, where Marlo is always the face alone. */
  scene?: "office";
  className?: string;
};

/** One even line on every stroke (ruling 22). */
const LN = { strokeWidth: LINE, vectorEffect: "non-scaling-stroke" } as const;
/** The office line: ink, round joins and caps, as on the approved sketch. */
const OL = { ...LN, stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export function MarloFace({ state, size, reduced, wakeOnMount = true, scene, className }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const clipId = `marlo-mouth-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const style = faceStyle(size);
  // The first paint is the still of the first state, so the server markup and
  // the first client render agree and React never rewrites a painted part.
  const [first] = useState<Frame>(() => stillFrame(state, style));
  const ctl = useRef<{ setState: (st: MarloState) => void } | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const wakeOnMountRef = useRef(wakeOnMount);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const parts = new Map<string, Element>();
    svg.querySelectorAll("[data-p]").forEach((el) => parts.set(el.getAttribute("data-p")!, el));
    // What each part shows now, read from the DOM, so a re-run after a switch
    // to reduced motion repaints whatever the last moving frame left behind.
    const painted = new Map<string, Record<string, string>>();
    parts.forEach((el, k) => {
      const now: Record<string, string> = {};
      for (const a of el.attributes) now[a.name] = a.value;
      painted.set(k, now);
    });

    const paint = (fr: Frame) => {
      for (const [k, attrs] of Object.entries(fr)) {
        const el = parts.get(k);
        if (!el) continue;
        const was = painted.get(k) ?? {};
        for (const [name, value] of Object.entries(attrs)) {
          if (was[name] === value) continue;
          el.setAttribute(name, value);
          was[name] = value;
        }
        painted.set(k, was);
      }
    };

    if (reduced) {
      paint(stillFrame(stateRef.current, style));
      ctl.current = { setState: (st) => paint(stillFrame(st, style)) };
      return () => {
        ctl.current = null;
      };
    }

    const now = () => performance.now();
    const rig = new FaceRig(stateRef.current, now());
    let raf = 0;
    let last = now();
    // One burst of motion: it starts when the face wakes from rest and is
    // still by runStart + SETTLE_MS. Wakes during a burst never extend it.
    let runStart = now();
    let settled = !wakeOnMountRef.current;
    let onScreen = true;
    let pointer: { x: number; y: number } | null = null;

    const look = (): Look => {
      if (!pointer) return { x: 0, y: 0 };
      const r = svg.getBoundingClientRect();
      if (!r.width) return { x: 0, y: 0 };
      const dx = (pointer.x - (r.left + r.width / 2)) / Math.max(r.width * 1.1, 1);
      const dy = (pointer.y - (r.top + r.height / 2)) / Math.max(r.height * 1.1, 1);
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const k = Math.min(1, d) / d;
      return { x: dx * k, y: dy * k };
    };

    const running = () => onScreen && !settled && !(typeof document !== "undefined" && document.hidden);
    const tick = () => {
      raf = 0;
      const t = now();
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (t >= runStart + SETTLE_MS) {
        paint(frameOf(rig.rest(), style));
        settled = true;
        return;
      }
      const settling = t >= runStart + SETTLE_MS - LEAD_MS;
      const { pose, rested } = rig.step(t, dt, settling ? { x: 0, y: 0 } : look(), settling);
      paint(frameOf(pose, style));
      if (rested) settled = true;
      schedule();
    };
    const schedule = () => {
      if (!raf && running()) {
        last = now();
        raf = requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const wake = () => {
      if (settled) {
        runStart = now();
        settled = false;
      }
      schedule();
    };

    ctl.current = {
      setState: (st) => {
        if (st === rig.state) return;
        rig.setState(st, now());
        wake();
      },
    };

    const onMove = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
    };
    const host = svg.parentElement;
    window.addEventListener("pointermove", onMove, { passive: true });
    host?.addEventListener("pointerenter", wake);
    const onVisibility = () => (document.hidden ? stop() : schedule());
    document.addEventListener("visibilitychange", onVisibility);
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === "function") {
      io = new IntersectionObserver((entries) => {
        onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
        if (onScreen) schedule();
        else stop();
      });
      io.observe(svg);
    }
    schedule();

    return () => {
      stop();
      ctl.current = null;
      window.removeEventListener("pointermove", onMove);
      host?.removeEventListener("pointerenter", wake);
      document.removeEventListener("visibilitychange", onVisibility);
      io?.disconnect();
    };
    // The face is rebuilt only when motion preference or size changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, size]);

  useEffect(() => {
    ctl.current?.setState(state);
  }, [state]);

  // Ruling 29: in the open panel he is always in the office. The first frame
  // is Option A so the office grows in once as the panel opens; under reduced
  // motion it is there from the first frame.
  // Reading the set's style while it is still A gives the transition its
  // start, even when React flushes this effect before a frame paints.
  const [grown, setGrown] = useState(reduced);
  useEffect(() => {
    const set = svgRef.current?.querySelector('[data-p="set"]');
    if (set) void getComputedStyle(set).opacity;
    setGrown(true);
  }, []);

  const p = (name: string) => ({ "data-p": name, ...jsx(first[name]) });
  const hand = (side: "L" | "R") => (
    <g {...p(`hand${side}`)}>
      <rect {...p(`hPoint${side}`)} x="2" y="-4" width="20" height="8" rx="4" fill={CREAM} stroke={INK} strokeLinejoin="round" {...LN} />
      <ellipse {...p(`hFist${side}`)} cx="0" cy="0" rx="10" ry="9.5" fill={CREAM} stroke={INK} strokeLinejoin="round" {...LN} />
      <path {...p(`hFistLn${side}`)} d="M4 -5 Q8 0 4 5" fill="none" stroke={INK} strokeLinecap="round" {...LN} />
      <path {...p(`hOpen${side}`)} fill={CREAM} stroke={INK} strokeLinejoin="round" {...LN} />
      <ellipse {...p(`hThumb${side}`)} cx="-1" cy="-9.5" rx="4.4" ry="6.6" transform="rotate(50 -1 -9.5)" fill={CREAM} stroke={INK} strokeLinejoin="round" {...LN} />
    </g>
  );

  const withScene = scene === "office" && !style.tight;
  return (
    <svg
      ref={svgRef}
      className={[className, withScene ? styles.scene : null].filter(Boolean).join(" ") || undefined}
      viewBox={style.viewBox}
      width={style.width}
      height={style.height}
      overflow="visible"
      aria-hidden="true"
      focusable="false"
      data-state={state}
      data-scene={withScene ? (grown ? "b" : "a") : undefined}
      data-reduced={withScene && reduced ? "" : undefined}
    >
      <defs>
        <clipPath id={clipId}>
          <path {...p("mClip")} />
        </clipPath>
      </defs>
      {withScene ? (
        <>
          {/* Option A: the drawn ground line he stands on at rest. */}
          <path data-p="ground" d="M40 174 H160" fill="none" {...OL} />
          {/* Option B: the approved sketch's miniSet() and officeCues(), the
              desk line run on to 216 under the pen pot. */}
          <g data-p="set">
            <path d="M30 174 H216" fill="none" {...OL} />
            <rect x="32" y="163" width="40" height="11" rx="2" fill={WHITE} {...OL} />
            <path d="M40 163 V174 M46 167 H66 M46 171 H60" fill="none" {...OL} />
            <rect x="180" y="4" width="44" height="46" rx="1" fill="none" {...OL} />
            <path d="M180 15 H224 M188 0 V8 M216 0 V8 M191 15 V50 M202 15 V50 M213 15 V50 M180 27 H224 M180 39 H224" fill="none" {...OL} />
            <rect x="190" y="154" width="20" height="20" rx="2" fill="none" {...OL} />
            <path d="M195 154 L191 139 M200 154 V136 M205 154 L210 141" fill="none" {...OL} />
          </g>
        </>
      ) : null}
      <g {...p("rig")}>
        <circle {...p("head")} cx="100" cy="96" r="70" fill={PURPLE} stroke={INK} {...LN} />
        {[0, 1].map((i) => (
          <g key={i}>
            <ellipse {...p(`eyeW${i}`)} fill={CREAM} stroke={INK} {...LN} />
            <circle {...p(`pupil${i}`)} fill={INK} />
            <circle {...p(`catch${i}`)} fill={CREAM} />
            <path {...p(`lid${i}`)} fill="none" stroke={INK} strokeLinecap="round" {...LN} />
            <path {...p(`shut${i}`)} fill="none" stroke={INK} strokeLinecap="round" {...LN} />
          </g>
        ))}
        <path {...p("brow0")} fill="none" stroke={INK} strokeLinecap="round" {...LN} />
        <path {...p("brow1")} fill="none" stroke={INK} strokeLinecap="round" {...LN} />
        <path {...p("ticks")} fill="none" stroke={INK} strokeLinecap="round" {...LN} />
        <path {...p("mLine")} fill="none" stroke={INK} strokeLinecap="round" {...LN} />
        <path {...p("mOpen")} fill={INK} stroke={INK} strokeLinejoin="round" {...LN} />
        <g clipPath={`url(#${clipId})`}>
          <path {...p("teeth")} fill={CREAM} />
          <ellipse {...p("tongue")} fill={CREAM} />
        </g>
        <ellipse {...p("gasp")} fill={INK} stroke={INK} {...LN} />
        <ellipse {...p("gaspIn")} fill={CREAM} />
        {style.hands ? (
          <>
            {hand("L")}
            {hand("R")}
            {/* The approved sketch's outlined lens: a handle with a ferrule,
                then a cream rim with the eye showing through it. */}
            <g {...p("lens")}>
              <g data-p="lensHandle" transform="translate(-19.8 19.8) rotate(135)">
                <rect x="-2" y="-5" width="27" height="10" rx="3.5" fill={CREAM} stroke={INK} {...LN} />
                <path d="M8 -5 V5" fill="none" stroke={INK} {...LN} />
              </g>
              <path
                data-p="lensRim"
                fillRule="evenodd"
                d="M-28 0 a28 28 0 1 0 56 0 a28 28 0 1 0 -56 0Z M-22 0 a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0Z"
                fill={CREAM}
                stroke={INK}
                {...LN}
              />
            </g>
          </>
        ) : null}
      </g>
    </svg>
  );
}
