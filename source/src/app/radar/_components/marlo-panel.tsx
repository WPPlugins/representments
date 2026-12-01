"use client";

import { Component, createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MarloFace } from "@/components/chatbot/MarloFace";
import { MarloRive } from "./marlo-rive";
import type { MarloState } from "@/components/chatbot/marlo-face-model";
import { FIXED_LINES } from "@/lib/marlo/copy";
import type { Moment } from "@/lib/marlo/speak";

/**
 * Marlo Stage 2: the panel (ruling 24). See-through cream, a small header with
 * Marlo in his office (ruling 29), "Marlo" and a drawn ×, text that scrolls
 * inside, and the "Don't open by itself" switch. Only the WooCommerce app
 * provides MarloContext; nothing here draws on Shopify or Stripe.
 */

/** What the WooCommerce app tells the panels. Absent outside the plugin's own app. */
export interface MarloStore {
  /** The introduction has been shown once on this store. */
  introduced: boolean;
  markIntroduced: () => void;
  /** "Don't open by itself" (rulings 13 and 24). */
  quiet: boolean;
  setQuiet: (quiet: boolean) => void;
}
export const MarloContext = createContext<MarloStore | null>(null);

/** The face is decorative; this is the name every Marlo control carries (fix 10). */
export const MARLO_NAME = "Marlo, your chargeback assistant";

const CLOSE = "M3 3L13 13M13 3L3 13";

/**
 * The moment Marlo is in, for Rive (PM, 2026-11-27: Rive owns every Marlo
 * movement; the apps draw none of their own). It is the one input a Rive
 * state machine reads, off data-marlo-moment on the panel and the corner face.
 * won, due and new come from what Marlo says first; react and lowchance from a
 * dot tap (cardMood in marlo-card.tsx).
 */
export type MarloMoment = "won" | "due" | "new" | "react" | "lowchance";

/** The strongest moment waiting: a win, then a deadline, then new chargebacks. */
export function momentOf(moments: Moment[]): MarloMoment | null {
  for (const k of ["won", "due", "new"] as const) if (moments.some((x) => x.kind === k)) return k;
  return null;
}

/**
 * How long Marlo talks for the words on show: 400ms a word, at least 1.2s and
 * at most 6s; nothing to say, no talking.
 */
export function talkMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words ? Math.min(6000, Math.max(1200, words * 400)) : 0;
}

export function MarloPanel({ state, at, onClose, children, label, moment }: {
  state: MarloState;
  /** The Rive input (see MarloMoment). */
  moment?: MarloMoment | null;
  /** "launcher": fixed above the corner face; otherwise it hangs below the figure. */
  at?: "launcher";
  onClose: () => void;
  children: ReactNode;
  label?: string;
}) {
  const store = useContext(MarloContext);
  const switchId = useId();
  // He talks while new words of his are on show (the .riv's talking): his own
  // lines in the panel, not its buttons, and never a failure line.
  const body = useRef<HTMLDivElement>(null);
  const [words, setWords] = useState("");
  useEffect(() => {
    const lines = body.current ? Array.from(body.current.querySelectorAll("p:not([data-marlo-failure])")) : [];
    const text = lines.map((p) => p.textContent ?? "").join(" ");
    if (text !== words) setWords(text);
  });
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    const ms = talkMs(words);
    setTalking(ms > 0);
    if (!ms) return;
    const t = setTimeout(() => setTalking(false), ms);
    return () => clearTimeout(t);
  }, [words]);
  return (
    <div
      className="marlo-panel"
      data-marlo-panel=""
      data-at={at}
      data-marlo-moment={moment ?? undefined}
      data-marlo-talking={talking ? "" : undefined}
      role={at ? "dialog" : "region"}
      aria-label={label ?? MARLO_NAME}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}
    >
      <div className="marlo-ph">
        <span className="marlo-scene"><MarloRive variant="panel" moment={moment} talking={talking} fallback={<MarloFace state={state} size={106} reduced={false} scene="office" />} /></span>
        <b>Marlo</b>
        <button type="button" className="marlo-x" aria-label={`${MARLO_NAME}. Close`} onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d={CLOSE} stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
        </button>
      </div>
      <div className="marlo-pb" ref={body}>{children}</div>
      {store ? (
        <div className="marlo-pf">
          <span id={switchId}>{"Don't open by itself"}</span>
          <button type="button" role="switch" className="marlo-sw" aria-checked={store.quiet} aria-labelledby={switchId} onClick={() => store.setQuiet(!store.quiet)} />
        </div>
      ) : null}
    </div>
  );
}

/** A card that throws shows the error line, never a blank dashboard. */
export class MarloBoundary extends Component<{ fallback: ReactNode; onError?: () => void; children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() {
    return { broke: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.broke ? this.props.fallback : this.props.children;
  }
}

export type Failure = "error" | "offline" | "timeout";
export const FAILURE_LINE: Record<Failure, string> = { error: FIXED_LINES.error, offline: FIXED_LINES.offline, timeout: FIXED_LINES.timeout };

