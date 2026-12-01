"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { collapse, HOLD_LINE, render, type Item, type Piece } from "@/lib/marlo/items";
import type { MarloMoment } from "./marlo-panel";
import { FIXED_LINES, type WordsChannel } from "@/lib/marlo/copy";
import { ExplainContext } from "./explain-sections";
import { FAILURE_LINE, MarloBoundary, MarloContext, MarloPanel, type Failure } from "./marlo-panel";

/**
 * Marlo's cards (WooCommerce only; no ExplainContext means nothing draws).
 * Stage 1 drew the card under a section once its ⓘ was tapped; Stage 2 puts
 * the same card, unchanged, in the ruling-24 panel just below the outlined
 * figure. `items` is called only when the section is open, and every slot is
 * a string the screen itself printed.
 */
/** Which app's words the cards use (CHANNEL_WORDS); set by the host, WooCommerce when drawn without one. */
export const MarloChannel = createContext<WordsChannel>("woo");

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

/**
 * The Rive mood a dot tap opens in: lowchance when the card shows a chargeback
 * marked Low chance (card 20's inquiry line with "no", the branch
 * recommendation() takes for a Refund verdict of $25 or more), react otherwise.
 */
export function cardMood(items: Item[]): Extract<MarloMoment, "react" | "lowchance"> {
  return items.some((it) => it.kind === "card" && it.card === 20 && it.working === "inquiryOver" && it.slots.yesno === "no") ? "lowchance" : "react";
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

  // Read once as the panel opens: the dot tap is the event.
  const [mood] = useState(() => {
    try { return cardMood(items()); } catch { return "react" as const; }
  });

  const toFigure = () => {
    onClose();
    const el = document.querySelector<HTMLElement>(`[data-testid="${section}"]`);
    el?.scrollIntoView?.({ block: "center" });
    // An h2 takes focus only with a tabindex (Item 4 fix 2), as the corner panel does.
    const h2 = el?.querySelector<HTMLElement>("h2");
    if (h2 && !h2.hasAttribute("tabindex")) h2.setAttribute("tabindex", "-1");
    h2?.focus?.();
  };
  return (
    <MarloPanel state={failure ? "resting" : "answering"} onClose={onClose} moment={failure ? null : mood}>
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
  const channel = useContext(MarloChannel);
  // One held line, at most (PM ruling 2026-11-27): when the panel explains any
  // figure the held ones are left out; the line shows once, only when nothing
  // in it can be explained. The held ids stay on the card for the coverage tests.
  const held = items.flatMap((it) => (it.kind === "hold" ? [it.hold] : []));
  const anyCard = items.some((it) => it.kind === "card");
  const shown = anyCard ? collapse(items.filter((it) => it.kind === "card")) : collapse(items);
  return (
    <div className="marlo-card" data-marlo-section={section} role="region" aria-label="Marlo" data-held={held.length ? held.join(" ") : undefined}>
      {shown.map((it, i) => {
        if (it.kind === "hold") return <p key={i} data-hold={it.holds.join(" ")}>{HOLD_LINE}</p>;
        const r = render(it, channel);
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
