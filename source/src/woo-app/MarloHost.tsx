/**
 * Marlo in the WooCommerce app: the shared host (src/app/radar/_components/
 * marlo-host.tsx) with the store's memory kept in the plugin's own WordPress
 * option (decision B), so nothing about Marlo leaves the store. Mounted only by
 * src/woo-app/Screen.tsx.
 */
import type { ReactNode } from "react";
import { MarloHostCore, MARLO_RETRY_MS, MARLO_TIMEOUT_MS, type MarloSend } from "@/app/radar/_components/marlo-host";
import { wooPaymentsDisputeUrl, type Topic } from "@/lib/marlo/speak";
import { rest, type Loaded } from "./data";
import { fightLineApplies } from "./locked";

export { MARLO_RETRY_MS, MARLO_TIMEOUT_MS };

/** Rive Marlo's files, shipped in the plugin's own assets/marlo/ (scripts/woo/build-plugin.ts). Null outside WP admin. */
export function wooRiveBase(): string | null {
  if (typeof window === "undefined") return null;
  const a = (window as unknown as { REPRESENTMENTS?: { assets?: unknown } }).REPRESENTMENTS?.assets;
  return typeof a === "string" && a ? `${a}marlo/` : null;
}

const send: MarloSend = (path, body) => rest<unknown>(`marlo/${path}`, { method: "POST", body: JSON.stringify(body) });

export function MarloHost({ loaded, route, children, timeoutMs = MARLO_TIMEOUT_MS, retryMs = MARLO_RETRY_MS }: { loaded: Exclude<Loaded, { state: "error" }>; /** The hash route on screen; absent, no higher-plan line is said. */ route?: string; children: ReactNode; timeoutMs?: number; retryMs?: number }) {
  // The locked screen on show, if any: Plans standing in for Fight (Screen.tsx's rule), on a store known to be without Fight.
  const topic: Topic | null = route !== undefined && fightLineApplies(route, loaded) ? "fight" : null;
  return (
    <MarloHostCore
      bundle={loaded.state === "ready" ? loaded.bundle : null}
      channel="woo"
      plan={loaded.quote?.plan ?? "free"}
      topic={topic}
      send={send}
      base="#"
      freeHref={wooPaymentsDisputeUrl}
      timeoutMs={timeoutMs}
      retryMs={retryMs}
      rive={wooRiveBase()}
    >
      {children}
    </MarloHostCore>
  );
}
