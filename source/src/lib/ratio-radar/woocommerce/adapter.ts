/**
 * WooCommerce behind the engine's ingestion seam. Everything is already read: the
 * plugin hands over a WooPayments payload, and this answers from it. Pure, so the
 * same code runs in WP admin for the free screens and on our server for paid ones.
 *
 * A WooPayments dispute is a Stripe dispute, so Stripe's mapping reads it.
 */
import type { DisputeIngestionAdapter } from "../ingest/adapter";
import type { OrderForDetection, RrMonthlyVolume } from "../payments-core";
import { mapDispute } from "../stripe/map-dispute";

export interface WooReadPayload {
  /** The connected site's id; empty before a site connects. */
  siteId: string;
  disputes: Array<Record<string, unknown>>;
  volumes: RrMonthlyVolume[];
  orders: OrderForDetection[];
  /** The store's time zone from WordPress (wp_timezone_string). Absent before
   *  Marlo Stage 0: opening dates are then the UTC day, as before. */
  timeZone?: string;
}

export function wooIngestionAdapter(payload: WooReadPayload): DisputeIngestionAdapter {
  return {
    processor: "woopayments",
    bankIdentityAvailable: false,
    ipIdentityAvailable: true,
    async fetchDisputes() {
      return payload.disputes.flatMap((raw) => {
        const mapped = mapDispute(raw as Parameters<typeof mapDispute>[0], { timeZone: payload.timeZone });
        if (!mapped) return [];
        const id = payload.siteId ? `${payload.siteId}:${mapped.id}` : mapped.id;
        return [{ ...mapped, id, processor: "woopayments", ...pluginFacts(raw) }];
      });
    },
    async fetchMonthlyVolumes(months) {
      return payload.volumes.filter((v) => months.includes(v.month));
    },
    async fetchOrdersForDetection(sinceIso) {
      return payload.orders.filter((o) => o.createdAt >= sinceIso);
    },
  };
}

/** A key the plugin hashed on the site: hex, 32 to 64 characters. */
const HASHED_KEY = /^[0-9a-f]{32,64}$/;

/**
 * Stage 0 facts the plugin attaches to each dispute under `representments`:
 * product titles from the order, and a customer key it hashed on the
 * merchant's site (class-representments-orders.php), so no customer id or
 * email ever reaches us. Anything that is not a hash is refused rather than
 * stored. WooCommerce records no delivery date, so that stays null.
 */
function pluginFacts(raw: Record<string, unknown>): { products: string[] | null; customerKey: string | null; deliveredAt: null } {
  const facts = (raw.representments ?? null) as { products?: unknown; customerKey?: unknown } | null;
  const titles = Array.isArray(facts?.products)
    ? facts.products.filter((t): t is string => typeof t === "string" && t.trim().length > 0).map((t) => t.trim()).slice(0, 5)
    : [];
  const key = typeof facts?.customerKey === "string" ? facts.customerKey.trim().toLowerCase() : "";
  return {
    products: titles.length > 0 ? titles : null,
    customerKey: HASHED_KEY.test(key) ? key : null,
    deliveredAt: null,
  };
}
