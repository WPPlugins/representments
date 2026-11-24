"use client";

import type { ReactNode } from "react";
import { EXPLAIN, type ExplainKey } from "@/lib/ratio-radar/explain";

/**
 * A hover explainer on a figure or a panel.
 *
 * Written for the MERCHANT, not for whoever is presenting. On a screen share
 * the audience reads whatever is hovered, so a note addressed to the presenter
 * would be read by the room — and copy that only makes sense to the person
 * driving is worse than no copy at all. Written for the reader, it does both
 * jobs: it answers the question a merchant has, and it gives the presenter the
 * sentence to say.
 *
 * Every one of them explains what the number IS and what it does not mean,
 * because on this dashboard the second half is usually where the money is. A
 * ratio that reads "none projected" is not a ratio that is under every line,
 * and a win probability is not a promise.
 *
 * ACCESSIBILITY. Hover alone would put the content out of reach of anyone
 * using a keyboard, so the trigger is focusable and the tooltip opens on focus
 * as well. It is described with `aria-describedby` rather than `title`,
 * because a native title attribute is announced inconsistently and cannot be
 * styled or read on touch.
 */
export function Explain({
  k,
  children,
  className,
  as: Tag = "span",
}: {
  k: ExplainKey;
  children: ReactNode;
  className?: string;
  /** The element to render. A block region wants a div, an inline figure a span. */
  as?: "span" | "div";
}) {
  const copy = EXPLAIN[k];
  const id = `explain-${k}`;
  // A block wrapper must not shrink-wrap. `.rr-explain` is inline-flex so an
  // inline trigger hugs its own text, but applied to a block that rule is
  // shrink-to-fit — and on a component whose children are all absolutely
  // positioned (the ratio scale) it collapses the box to ZERO WIDTH and the
  // chart disappears. The modifier restores normal block behaviour.
  return (
    <Tag
      className={`rr-explain${Tag === "div" ? " rr-explain--block" : ""}${className ? ` ${className}` : ""}`}
      tabIndex={0}
      aria-describedby={id}
    >
      {children}
      <span role="tooltip" id={id} className="rr-explain-bubble">
        <b className="rr-explain-t">{copy.title}</b>
        <span className="rr-explain-b">{copy.body}</span>
      </span>
    </Tag>
  );
}
