"use client";
import type { ReactNode } from "react";
import { SoloFrame } from "./SoloFrame";

/**
 * The one screen every app shows around its data: signing in, loading, a
 * read that failed, nothing to show yet. Shopify, Stripe and WooCommerce all
 * draw it from here, in the v16 look (frozen 2026-11-13): the co-brand strip,
 * then one white card on the v16 ground with a Geist title closed by the
 * purple Dot, the words in grey, and the main action in purple.
 *
 * Replaces the old cream card (radar.css .rr-state-card with the monogram),
 * which the final hostile review of 2026-11-15 found still live.
 */
export function StateScreen({ title, children, actions }: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  // The Dot is the title's full stop, so the words end without one.
  const words = title.replace(/[.\s]+$/, "");
  return (
    <SoloFrame>
      <main className="s16 s16-state">
        <section className="s16-statecard" data-state-screen="">
          <h1 className="s16-stateh">{words}</h1>
          {children ? <div className="s16-statebody">{children}</div> : null}
          {actions ? <div className="s16-stateacts">{actions}</div> : null}
        </section>
      </main>
    </SoloFrame>
  );
}

/** The same loading words on every app. */
export function LoadingScreen() {
  return (
    <StateScreen title="Reading your chargeback history">
      <p>This takes a few seconds.</p>
    </StateScreen>
  );
}

/** A read that failed, with a live retry. No demo affordance: the live app
 *  never shows made-up figures. */
export function LoadErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <StateScreen
      title="Your figures couldn’t load"
      actions={<button type="button" className="s16-pri" onClick={onRetry}>Try again</button>}
    >
      <p>{message}</p>
    </StateScreen>
  );
}
