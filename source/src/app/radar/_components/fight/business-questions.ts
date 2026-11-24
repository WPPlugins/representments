/**
 * The business facts a response needs, asked in Fight step 3 as questions
 * (2026-11-15). v16 had no place for them, so on a store the platform had not
 * filled, Prepare sat disabled with no reason. Each missing fact becomes one
 * question, asked before the chargeback questions; the country's name and code
 * are one question, saved as both.
 *
 * Only facts still missing are asked: whatever the platform filled (the
 * Shopify shop read, the Stripe card statement name, the WooCommerce site
 * address) never reaches `missingBusiness`.
 */
import type { ClientQuestion } from "@/app/radar/api/fight/_lib/session";
import type { Answer } from "@/lib/atlas/types";
import { businessFieldLabel } from "./fight-copy";

export const BUSINESS_PREFIX = "business:";

const ASK: Record<string, string> = {
  companyName: "What is your company’s registered name?",
  storeName: "What do your customers call your store?",
  storeCountry: "Which country is your business in?",
  storeDescription: "In a few words, what does your business sell?",
  storeUrl: "What is your store’s web address?",
  statementDescriptor: "What name shows on your customers’ card statements?",
  timeZone: "Which time zone is your business in?",
};

const LABEL: Record<string, string> = {
  storeCountry: "Country",
  statementDescriptor: "Name on card statements",
  timeZone: "Time zone, for example America/New_York",
};

/** The question each missing field is asked under: the country pair is one. */
function questionField(field: string): string {
  return field === "storeCountryCode" ? "storeCountry" : field;
}

/** One question per missing fact, in REQUIRED_SIGNUP order, the country pair merged. */
export function businessQuestions(asked: readonly string[], missing: readonly string[]): ClientQuestion[] {
  const open = new Set(missing.map(questionField));
  const seen = new Set<string>();
  const out: ClientQuestion[] = [];
  for (const raw of asked) {
    const field = questionField(raw);
    if (seen.has(field)) continue;
    seen.add(field);
    out.push({
      id: `${BUSINESS_PREFIX}${field}`,
      text: ASK[field] ?? `${businessFieldLabel(field)}?`,
      shape: "fields",
      fields: [{ id: field, label: LABEL[field] ?? businessFieldLabel(field) }],
      answered: !open.has(field),
    });
  }
  return out;
}

export const isBusinessQuestion = (id: string) => id.startsWith(BUSINESS_PREFIX);

let REGIONS: Map<string, string> | null = null;
/** English region name (lower case) to ISO 3166 code, from the runtime's own list. */
function regions(): Map<string, string> {
  if (REGIONS) return REGIONS;
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const map = new Map<string, string>();
  const A = "A".charCodeAt(0);
  for (let i = 0; i < 26; i++) {
    for (let j = 0; j < 26; j++) {
      const code = String.fromCharCode(A + i, A + j);
      let name: string | undefined;
      try { name = names.of(code); } catch { name = undefined; }
      if (name && name !== code) map.set(name.toLowerCase(), code);
    }
  }
  for (const [alias, code] of [["usa", "US"], ["us", "US"], ["united states of america", "US"], ["uk", "GB"], ["great britain", "GB"], ["england", "GB"]] as const) map.set(alias, code);
  REGIONS = map;
  return map;
}

export type BusinessSave = { ok: true; facts: { field: string; value: string }[] } | { ok: false; message: string };

/** The facts one answer saves, or what to tell the merchant when it can't be saved. */
export function businessFacts(questionId: string, answer: Answer): BusinessSave {
  const field = questionId.slice(BUSINESS_PREFIX.length);
  const value = (answer.fields?.[field] ?? "").trim();
  if (!value) return { ok: false, message: "Type an answer, then save." };
  if (field === "storeCountry") {
    const code = /^[A-Za-z]{2}$/.test(value) && regions().size > 0 && [...regions().values()].includes(value.toUpperCase())
      ? value.toUpperCase()
      : regions().get(value.toLowerCase());
    if (!code) return { ok: false, message: "We couldn’t match that country. Type its full name, for example United States." };
    const name = new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? value;
    return { ok: true, facts: [{ field: "storeCountry", value: /^[A-Za-z]{2}$/.test(value) ? name : value }, { field: "storeCountryCode", value: code }] };
  }
  if (field === "timeZone") {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
    } catch {
      return { ok: false, message: "We couldn’t read that time zone. Use the form Region/City, for example America/New_York." };
    }
  }
  return { ok: true, facts: [{ field, value }] };
}
