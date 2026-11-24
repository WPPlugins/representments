"use client";
// First-value moments in the app, reported once per page to the channel's own
// milestone endpoint (the boot that renders the dashboard supplies the poster).
// Outside a provider, in the demo and the fixtures, noting is a no-op.

import { createContext, useContext, useEffect } from "react";
import type { ClientMilestone } from "@/lib/ratio-radar/ga4-funnel";

export type NoteMilestone = (name: ClientMilestone) => void;

const Ctx = createContext<NoteMilestone>(() => undefined);
export const MilestoneProvider = Ctx.Provider;
export const useMilestone = (): NoteMilestone => useContext(Ctx);

/** Each name at most once per page load; a failed post is dropped, never thrown. */
export function onceNoter(post: (name: ClientMilestone) => Promise<unknown>): NoteMilestone {
  const sent = new Set<ClientMilestone>();
  return (name) => {
    if (sent.has(name)) return;
    sent.add(name);
    try {
      void post(name).catch(() => undefined);
    } catch {
      // A post that throws synchronously is dropped too.
    }
  };
}

export function NoteMilestoneOnMount({ name }: { name: ClientMilestone }) {
  const note = useMilestone();
  useEffect(() => note(name), [note, name]);
  return null;
}

/**
 * The plans link leaves the frame (target=_top), so it is watched in the
 * capture phase, before the navigation, on click and middle-click alike.
 */
export function PlansClickWatcher({ upgradeUrl }: { upgradeUrl?: string | null }) {
  const note = useMilestone();
  useEffect(() => {
    if (!upgradeUrl) return;
    const target = new URL(upgradeUrl, window.location.href).href;
    function onOpen(event: MouseEvent) {
      const el = event.target;
      if (!(el instanceof Element)) return;
      const a = el.closest("a");
      if (a && a.href === target) note("plans_clicked");
    }
    document.addEventListener("click", onOpen, { capture: true });
    document.addEventListener("auxclick", onOpen, { capture: true });
    return () => {
      document.removeEventListener("click", onOpen, { capture: true });
      document.removeEventListener("auxclick", onOpen, { capture: true });
    };
  }, [note, upgradeUrl]);
  return null;
}

/**
 * A poster for a bearer-token endpoint. When a token is already held it calls
 * fetch synchronously with keepalive: the plans link navigates the top frame,
 * and a request still waiting on App Bridge for a token when that happens
 * never leaves. With no token held it falls back to the caller's async path.
 */
export function bearerPoster(
  url: string,
  token: () => string | null,
  fallback: (name: ClientMilestone) => Promise<unknown>,
): (name: ClientMilestone) => Promise<unknown> {
  return (name) => {
    const t = token();
    if (!t) return fallback(name);
    return fetch(url, {
      method: "POST",
      keepalive: true,
      headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
  };
}
