import { hasReasonLabel, reasonLabel } from "@/lib/ratio-radar/reason-labels";
import type { DisputePrescription } from "@/lib/ratio-radar/payments-core";
import { BRAND_NAMES } from "./BrandRates";

/**
 * A case's own facts, worded for the screen. Each returns null when the
 * platform did not supply the fact, so the caller leaves the cell or clause
 * out instead of printing a placeholder or a guess.
 */

// Card-brand codes ("10.4", "4837", "F29", "UA02"); Stripe's word reasons
// ("fraudulent") are not codes and are named by their label alone.
const NETWORK_CODE = /^(?:\d{2}\.\d(?:\.\d)?|\d{4}|[A-Z]{1,2}\d{0,2})$/;

/** "Visa 10.4 · Fraud, card not present", or as much of it as is known. */
export function networkReason(p: Pick<DisputePrescription, "network" | "reasonCode">): string | null {
  const brand = p.network ? BRAND_NAMES[p.network] : null;
  const code = p.reasonCode?.trim() || null;
  if (!brand && !code) return null;
  const isCode = code != null && NETWORK_CODE.test(code);
  const label = code && hasReasonLabel(code) ? reasonLabel(code) : null;
  const head = [brand, isCode ? code : null].filter(Boolean).join(" ");
  const words = label ?? (isCode ? null : code);
  return [head || null, words].filter(Boolean).join(" · ");
}

/** The stage a live dispute is at. */
export function stageLabel(p: Pick<DisputePrescription, "stage">): string | null {
  if (p.stage === "inquiry") return "Inquiry";
  if (p.stage === "open") return "Chargeback";
  return null;
}

/** An ISO instant as its UTC calendar date, "2026-09-20". */
export function isoDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return null;
  return t.toISOString().slice(0, 10);
}

/** The UTC time of day, "14:02", only when the source carried a time. */
export function isoTime(iso: string | null | undefined): string | null {
  if (!iso || !/T\d{2}:\d{2}/.test(iso)) return null;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return null;
  return t.toISOString().slice(11, 16);
}
