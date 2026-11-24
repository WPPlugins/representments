/**
 * A fight the response cannot be sent for is not a fight (Stripe check 4,
 * 2026-11-16). The reason-code demand check (src/lib/atlas/send-check.ts)
 * names what is missing; this moves such a chargeback off the fight list on
 * every screen that reads the playbook, so none recommends a response Prepare
 * would refuse. Pure and free of the engine, like verdict-copy.ts, so client
 * screens can import the words.
 */
import type { Playbook } from "./types";

export type FightPlatform = "shopify" | "stripe" | "woo";

/** The platform as Fight names it to the merchant (notReady, sendNote). */
export const PLATFORM_NAME: Record<FightPlatform, string> = { shopify: "Shopify", stripe: "Stripe", woo: "WooCommerce" };

/**
 * Which platform a playbook chargeback id belongs to. The ids are distinct by
 * shape (src/lib/atlas/store/dispute-ref.ts): Woo is `<site uuid>:<dp_|du_…>`,
 * Stripe is `dp_…`/`du_…`, and anything else is Shopify's.
 */
export function platformOfDispute(id: string): FightPlatform {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:(?:dp|du)_/i.test(id)) return "woo";
  if (/^(?:dp|du)_/.test(id)) return "stripe";
  return "shopify";
}

export function applyFightBlockers(playbook: Playbook, checked: Map<string, string[] | null>): Playbook {
  if (checked.size === 0) return playbook;
  const fight = [];
  const moved = [];
  for (const p of playbook.fight) {
    const c = checked.get(p.disputeId);
    if (c === undefined) fight.push(p);
    // Not checked yet (no record, or it failed to load): it stays on the list
    // the economics put it on, marked, and no screen calls it Fight.
    else if (c === null) fight.push({ ...p, unchecked: true });
    else moved.push({ ...p, action: "accept" as const, blocked: c, rationale: blockedSentence(c, platformOfDispute(p.disputeId)) });
  }
  return { ...playbook, fight, accept: [...moved, ...playbook.accept] };
}

/** What a screen says on a chargeback it could not check yet. */
export const UNCHECKED_SENTENCE = "We haven't checked this chargeback yet. Open it in Fight to see whether a response can be sent.";

function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** What is missing and what the merchant can do, on their own platform. */
export function blockedSentence(missing: string[], platform: FightPlatform): string {
  const them = missing.length > 1 ? "them" : "it";
  return `The card network asks for ${list(missing)} on this kind of chargeback, and we can't add ${them} to a response. Accept it, or respond in ${PLATFORM_NAME[platform]} yourself before the due date.`;
}
