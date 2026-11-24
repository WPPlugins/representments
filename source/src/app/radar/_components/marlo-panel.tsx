"use client";

import { Component, createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";
import { MarloFace } from "@/components/chatbot/MarloFace";
import type { MarloState } from "@/components/chatbot/marlo-face-model";
import { FIXED_LINES } from "@/lib/marlo/copy";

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

export function useReducedMotion(): boolean {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(query);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return reduced;
}

const CLOSE = "M3 3L13 13M13 3L3 13";

export function MarloPanel({ state, at, onClose, children, label }: {
  state: MarloState;
  /** "launcher": fixed above the corner face; otherwise it hangs below the figure. */
  at?: "launcher";
  onClose: () => void;
  children: ReactNode;
  label?: string;
}) {
  const reduced = useReducedMotion();
  const store = useContext(MarloContext);
  const switchId = useId();
  return (
    <div
      className="marlo-panel"
      data-marlo-panel=""
      data-at={at}
      role={at ? "dialog" : "region"}
      aria-label={label ?? MARLO_NAME}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}
    >
      <div className="marlo-ph">
        <span className="marlo-scene"><MarloFace state={state} size={106} reduced={reduced} scene="office" /></span>
        <b>Marlo</b>
        <button type="button" className="marlo-x" aria-label={`${MARLO_NAME}. Close`} onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d={CLOSE} stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
        </button>
      </div>
      <div className="marlo-pb">{children}</div>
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

