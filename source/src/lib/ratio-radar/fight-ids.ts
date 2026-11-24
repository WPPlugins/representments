/**
 * The id a dispute has in the Fight flow (/fight/<id>), read off the id its
 * snapshot was stored under. One function per channel, pure, so the server's
 * Fight list (src/app/radar/api/fight/_lib/*-channel.ts) and Decide's "Fight
 * it" link use the same rule and can never disagree. Null means the snapshot
 * id is not one the Fight flow can open; the caller falls back to the list.
 */
import type { Platform } from "@/components/site/platform-marks";

// Shopify dispute ids are stored as the full Admin GraphQL gid
// (src/lib/ratio-radar/shopify/ingest.ts keeps `id: raw.id` verbatim); the
// Fight route takes the numeric id inside it.
const SHOPIFY_DISPUTE_GID = /^gid:\/\/shopify\/(?:ShopifyPayments)?Dispute\/(\d+)$/;
/** A Stripe dispute id is the snapshot's own key. */
export const STRIPE_DISPUTE_ID = /^(?:dp|du)_[A-Za-z0-9]+$/;
/** A WooPayments dispute is stored as "<site uuid>:<dispute id>". */
export const WOO_DISPUTE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:(?:dp|du)_[A-Za-z0-9]+$/;

export function shopifyFightId(snapshotDisputeId: string): string | null {
  const match = SHOPIFY_DISPUTE_GID.exec(snapshotDisputeId);
  return match ? match[1] : null;
}

export function stripeFightId(snapshotDisputeId: string): string | null {
  return STRIPE_DISPUTE_ID.test(snapshotDisputeId) ? snapshotDisputeId : null;
}

export function wooFightId(snapshotDisputeId: string): string | null {
  return WOO_DISPUTE_ID.test(snapshotDisputeId) ? snapshotDisputeId : null;
}

export function fightIdFor(channel: Platform, snapshotDisputeId: string): string | null {
  if (channel === "shopify") return shopifyFightId(snapshotDisputeId);
  if (channel === "stripe") return stripeFightId(snapshotDisputeId);
  return wooFightId(snapshotDisputeId);
}
