/**
 * Where the screens' numbers come from. Free: read from the plugin and Measure
 * computed here, so nothing leaves the store. Decide is never computed here:
 * the plugin carries no Decide code. Paid: the plugin sends rows to our server,
 * which checks the store's plan and returns the bundle that plan allows.
 */
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import { computeMeasure } from "@/lib/ratio-radar/measure";
import { InsufficientDataError, UnreadablePaymentsError } from "@/lib/ratio-radar/payments-core/errors";
import type { AtvBand, RrTierId } from "@/lib/ratio-radar/product";
import { memoryStore } from "@/lib/ratio-radar/store/memory-store";
import { wooIngestionAdapter, type WooReadPayload } from "@/lib/ratio-radar/woocommerce/adapter";
import { wooConfig } from "@/app/radar/_components/fight/woo-fetch";

export interface StoreRead extends Omit<WooReadPayload, "siteId"> {
  connected: boolean;
  siteId: string;
  paymentsActive: boolean;
  /** WooPayments is off and the WooCommerce Stripe Gateway is on: the screens point to the Stripe app. Absent before 0.2.3. */
  stripeGateway?: boolean;
  /** The store's time zone setting (wp_timezone_string): a named zone or an
   *  offset like "+10:00". Dates on every screen print in it. Absent before
   *  Marlo Stage 0, which means UTC. */
  timeZone?: string;
  currency: string;
  atv: number | null;
  fraudWarnings: number | null;
  readProblems: string[];
}

export interface Quote {
  plan: RrTierId;
  band: AtvBand;
  plans: Record<"decide" | "fight", { monthlyUsd: number; annualUsd: number }>;
}

export type Loaded =
  | { state: "ready"; read: StoreRead; quote: Quote | null; bundle: ComputedBundle }
  | { state: "no_payments"; read: StoreRead; quote: Quote | null }
  | { state: "insufficient_data" | "unreadable_payments"; read: StoreRead; quote: Quote | null }
  | { state: "error"; message: string };

export async function rest<T>(path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; json: T }> {
  const c = wooConfig();
  const res = await fetch(`${c.rest}${path}`, {
    credentials: "same-origin",
    ...init,
    headers: { "X-WP-Nonce": c.nonce, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  return { ok: res.ok, status: res.status, json: (await res.json().catch(() => ({}))) as T };
}

export async function loadStore(): Promise<Loaded> {
  const data = await rest<StoreRead>("data");
  if (!data.ok) return { state: "error", message: "We could not read your store." };
  const read = data.json;

  let quote: Quote | null = null;
  if (read.connected) {
    const q = await rest<Quote>("quote", { method: "POST", body: "{}" });
    if (q.ok) quote = q.json;
  }
  if (!read.paymentsActive) return { state: "no_payments", read, quote };

  const tier: RrTierId = quote?.plan ?? "free";
  if (tier !== "free") {
    const paid = await rest<{ bundle?: ComputedBundle; state?: "insufficient_data" | "unreadable_payments" }>("bundle", { method: "POST", body: "{}" });
    if (!paid.ok) return { state: "error", message: "We could not load your plan's figures." };
    if (paid.json.state) return { state: paid.json.state, read, quote };
    return { state: "ready", read, quote, bundle: inZone(paid.json.bundle as ComputedBundle, read) };
  }

  try {
    const bundle = await computeMeasure(
      memoryStore("local"),
      wooIngestionAdapter({ siteId: read.siteId, disputes: read.disputes, volumes: read.volumes, orders: read.orders, timeZone: read.timeZone }),
      { asOf: new Date().toISOString() },
    );
    return { state: "ready", read, quote, bundle: inZone(bundle, read) };
  } catch (err) {
    if (err instanceof InsufficientDataError) return { state: "insufficient_data", read, quote };
    if (err instanceof UnreadablePaymentsError) return { state: "unreadable_payments", read, quote };
    throw err;
  }
}

/** The bundle the screens draw from, carrying the zone they print dates in.
 *  The plugin's read is the one source on both paths. */
function inZone(bundle: ComputedBundle, read: StoreRead): ComputedBundle {
  return read.timeZone ? { ...bundle, timeZone: read.timeZone } : bundle;
}
