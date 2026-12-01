"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

/**
 * Marlo Stage 0: the ⓘ on each card header of the WooCommerce Overview,
 * Measure and Decide. One id per header, fixed here so Stage 1's card
 * registry and its coverage test can name every section. The ⓘ draws only
 * where a screen provides ExplainContext, which the StageA screens do on
 * WooCommerce alone: Shopify and Stripe share these screens and show none.
 */
export const EXPLAIN_SECTIONS = [
  // Overview
  "open-now", "this-period", "stand", "win-by-month", "due-next", "needs-response",
  // Overview and Measure
  "reasons",
  // Measure
  "by-month", "networks", "win-by-reason", "products", "repeat-customers", "banks",
  // Decide
  "decide-table", "focus", "decide-detail", "decide-evidence",
  // Stage 1: outside the card headers (page head, top lines, hero, leads, plans and Fight)
  "page-head", "overview-top-line", "overview-hero", "measure-top-line", "measure-lead",
  "decide-top-line", "decide-lead", "upgrade-tile", "plans",
  "fight-head", "fight-brief", "fight-stake", "fight-step", "fight-side",
] as const;

export type ExplainSection = (typeof EXPLAIN_SECTIONS)[number];

/**
 * Stage 1: the context also says which section's card is open. `open` is
 * absent where a caller provides only onExplain (Stage 0's tests).
 */
export interface ExplainState { onExplain: (section: ExplainSection) => void; open?: string | null }
export const ExplainContext = createContext<ExplainState | null>(null);

/** Kept as a name for the Stage 1 sections; every id is an ExplainSection. */
export type MarloSection = ExplainSection;

/**
 * One open card at a time for the whole WooCommerce app. Tapping an ⓘ opens
 * its section's card; tapping it again closes it.
 */
export function ExplainScope({ onExplain, children }: { onExplain?: (section: ExplainSection) => void; children: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const value = useMemo<ExplainState>(() => ({
    open,
    onExplain: (section) => { setOpen((o) => (o === section ? null : section)); onExplain?.(section); },
  }), [open, onExplain]);
  return <ExplainContext.Provider value={value}>{children}</ExplainContext.Provider>;
}

/**
 * Marlo's purple dot for one title (founder, 2026-11-27: it replaces the ⓘ).
 * Callers put it right after the words it explains, inside the heading on a
 * titled card; it draws only where an ExplainContext is provided.
 */
export function ExplainButton({ section, title }: { section: ExplainSection; title: string }) {
  const ctx = useContext(ExplainContext);
  if (!ctx) return null;
  const expanded = ctx.open === undefined ? undefined : ctx.open === section;
  return (
    <button type="button" className="s16-info" data-section={section} aria-expanded={expanded} aria-label={`Marlo, your chargeback assistant. Explain ${title}`} onClick={() => ctx.onExplain(section)}
      // Tapping the dot leaves focus on it, so Escape must close the panel from here too.
      onKeyDown={(e) => { if (e.key === "Escape" && expanded) { e.stopPropagation(); ctx.onExplain(section); } }}>
      <span className="s16-dot" aria-hidden="true" />
    </button>
  );
}
