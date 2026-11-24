"use client";

import { useContext, useEffect, useState, type ReactNode } from "react";
import { collapse, HOLD_LINE, render, type Item, type Piece } from "@/lib/marlo/items";
import { FIXED_LINES } from "@/lib/marlo/copy";
import { ExplainContext } from "./explain-sections";
import { FAILURE_LINE, MarloBoundary, MarloContext, MarloPanel, type Failure } from "./marlo-panel";

/**
 * Marlo's cards (WooCommerce only; no ExplainContext means nothing draws).
 * Stage 1 drew the card under a section once its ⓘ was tapped; Stage 2 puts
 * the same card, unchanged, in the ruling-24 panel just below the outlined
 * figure. `items` is called only when the section is open, and every slot is
 * a string the screen itself printed.
 */
function Pieces({ p }: { p: Piece[] }) {
  return <>{p.map((x, i) => ("text" in x ? <span key={i}>{x.text}</span> : <span key={i} data-slot={x.slot}>{x.value}</span>))}</>;
}

export function ExplainSlot({ section, items, title }: { section: string; items: () => Item[]; title?: string }) {
  const ctx = useContext(ExplainContext);
  if (!ctx || ctx.open !== section) return null;
  return (
    <div className="marlo-anchor">
      <ExplainPanel section={section} items={items} title={title} onClose={() => {
        ctx.onExplain(section as never);
        document.querySelector<HTMLElement>(`button.s16-info[data-section="${section}"]`)?.focus();
      }} />
    </div>
  );
}

function ExplainPanel({ section, items, title, onClose }: { section: string; items: () => Item[]; title?: string; onClose: () => void }) {
  const store = useContext(MarloContext);
  // Offline is read as the panel opens (Stage 2 plan): the line says so.
  const [failure, setFailure] = useState<Failure | null>(() => (typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : null));
  // The introduction shows the first time a panel opens on this store.
  const [intro] = useState(() => store !== null && !store.introduced);
  useEffect(() => {
    if (intro) store?.markIntroduced();
    // Once, as this panel opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toFigure = () => {
    onClose();
    const el = document.querySelector<HTMLElement>(`[data-testid="${section}"]`);
    el?.scrollIntoView?.({ block: "center" });
    el?.querySelector<HTMLElement>("h2")?.focus?.();
  };
  return (
    <MarloPanel state={failure ? "resting" : "answering"} onClose={onClose}>
      {intro && !failure ? <p className="marlo-intro">{FIXED_LINES.introduction}</p> : null}
      {failure ? <FailureLines failure={failure} title={title} toFigure={toFigure} /> : (
        <MarloBoundary onError={() => setFailure("error")} fallback={null}>
          <CardFrom section={section} items={items} />
        </MarloBoundary>
      )}
    </MarloPanel>
  );
}

function CardFrom({ section, items }: { section: string; items: () => Item[] }) {
  return <MarloCard section={section} items={items()} />;
}

/** The error, offline and timeout lines (fix 7), with a way back to the figure on screen. */
export function FailureLines({ failure, title, toFigure }: { failure: Failure; title?: string; toFigure?: () => void }) {
  return (
    <>
      <p data-marlo-failure={failure}>{FAILURE_LINE[failure]}</p>
      {title && toFigure ? <button type="button" className="marlo-link" onClick={toFigure}>{title}</button> : null}
    </>
  );
}

export function MarloCard({ section, items }: { section: string; items: Item[] }): ReactNode {
  return (
    <div className="marlo-card" data-marlo-section={section} role="region" aria-label="Marlo">
      {collapse(items).map((it, i) => {
        if (it.kind === "hold") return <p key={i} data-hold={it.holds.join(" ")}>{HOLD_LINE}</p>;
        const r = render(it);
        return (
          <div key={i} data-card={String(it.card)}>
            <p><Pieces p={r.text} /></p>
            {r.working ? <p className="marlo-working"><Pieces p={r.working} /></p> : null}
          </div>
        );
      })}
    </div>
  );
}

export { Pieces };
