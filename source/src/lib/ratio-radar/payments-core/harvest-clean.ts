/**
 * The outcome harvest's cleaners, kept apart from harvest.ts so the sync code
 * the browser bundles (db/snapshots.ts, reached from the Woo app's memory
 * store) never pulls in node:crypto. Pure: no node, framework or DB imports.
 */
import type { EvidenceSignals } from "@/lib/ratio-radar/payments-core";
import { EVIDENCE_BOOLEANS, EVIDENCE_NUMBERS, type HarvestFacts, type KeptEvidence } from "./harvest-facts";

const BOOL_KEYS = new Set<string>(EVIDENCE_BOOLEANS);
const NUM_KEYS = new Set<string>(EVIDENCE_NUMBERS);


export function evidenceIsAllowed(e: unknown): e is KeptEvidence {
  if (!e || typeof e !== "object" || Array.isArray(e)) return false;
  for (const [k, v] of Object.entries(e)) {
    if (BOOL_KEYS.has(k)) {
      if (typeof v !== "boolean") return false;
    } else if (NUM_KEYS.has(k)) {
      if (typeof v !== "number" || !Number.isFinite(v)) return false;
    } else return false;
  }
  return true;
}

/** Only the allowed keys with values of the right type; anything else is dropped. */
export function cleanEvidence(e: unknown): KeptEvidence {
  const out: Record<string, boolean | number> = {};
  if (!e || typeof e !== "object" || Array.isArray(e)) return out;
  for (const [k, v] of Object.entries(e as Record<string, unknown>)) {
    if (BOOL_KEYS.has(k) && typeof v === "boolean") out[k] = v;
    else if (NUM_KEYS.has(k) && typeof v === "number" && Number.isFinite(v)) out[k] = v;
  }
  return out as KeptEvidence;
}

/** Evidence readiness, as computed by a sync, in kept form. Null reads are left out. */
export function readinessToEvidence(s: EvidenceSignals): KeptEvidence {
  const pairs: Array<[string, boolean | number | null | undefined]> = [
    ["delivery_confirmed", s.deliveryConfirmed],
    ["has_tracking", s.hasTracking],
    ["avs_match", s.avsMatch],
    ["cvv_match", s.cvvMatch],
    ["ip_match", s.ipMatch],
    ["billing_shipping_match", s.billingShippingMatch],
    ["prior_undisputed_transactions", s.priorUndisputedTransactions],
    ["is_digital", s.isDigital],
    ["has_usage_log", s.hasAccessOrUsageLog],
    ["has_customer_comms", s.hasCustomerComms],
    // The processor's verdict where there is one; otherwise Atlas's own gate
    // on the prior orders (Shopify, item 3b). Neither means not read.
    ["ce3_eligible", s.ce3Platform ? s.ce3Platform.status === "qualified" : s.ce3Gate ? s.ce3Gate.met : null],
  ];
  return cleanEvidence(Object.fromEntries(pairs.filter(([, v]) => v !== null && v !== undefined)));
}

const CODE = /^[a-z0-9_]{1,40}$/;
const code = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return CODE.test(s) ? s : null;
};
const country = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const s = v.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(s) ? s : null;
};

/** Harvest facts cleaned to their kept form: wrong shapes become absent. */
export function cleanHarvest(h: unknown): HarvestFacts {
  if (!h || typeof h !== "object" || Array.isArray(h)) return {};
  const r = h as Record<string, unknown>;
  const out: HarvestFacts = {};
  const set = <K extends keyof HarvestFacts>(k: K, v: HarvestFacts[K] | null) => {
    if (v !== null && v !== undefined) out[k] = v;
  };
  set("cardCountry", country(r.cardCountry));
  for (const k of ["cardFunding", "cardBrand", "regulatedStatus", "wallet", "caseType", "threeDSecure", "riskLevel", "efwType", "orderChannel", "carrier", "submissionMethod"] as const) {
    set(k, code(r[k]));
  }
  if (typeof r.riskScore === "number" && Number.isFinite(r.riskScore)) out.riskScore = r.riskScore;
  const ev = cleanEvidence(r.evidence);
  if (Object.keys(ev).length > 0) out.evidence = ev;
  return out;
}

export type { HarvestFacts, KeptEvidence };
