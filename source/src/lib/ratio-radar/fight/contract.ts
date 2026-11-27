/**
 * The one request contract between the Fight screens and the server, for every
 * channel (Shopify, Stripe, WooCommerce). Clients build requests only with the
 * builders here and handlers read them only with the readers here, so a name
 * can never differ between the two sides (apps review 2026-11-10, HIGH 8: the
 * app sent `?disputeId=`, the Woo adapter read `id`, and every open chargeback
 * was pushed). `contract.test.ts` round-trips each endpoint.
 *
 * No runtime dependencies: imported by client components and route handlers.
 */

/** Query parameter that names the chargeback on GET /fight/dispute. */
export const DISPUTE_ID_PARAM = "disputeId";

/** Form field names on POST /fight/letter, /fight/place and /fight/file. */
export const FORM_FIELD = { disputeId: "disputeId", letterId: "letterId" } as const;
/** Each exhibit file is a form field named `exhibit:<label>`. */
export const EXHIBIT_FIELD_PREFIX = "exhibit:";

export function disputeUrl(base: string, disputeId: string): string {
  return `${base}/dispute?${DISPUTE_ID_PARAM}=${encodeURIComponent(disputeId)}`;
}

/**
 * The chargeback id from a `/fight/[disputeId]` path segment. The links build
 * that segment with `encodeURIComponent` (StageAScreens `fightHref`,
 * FightFlow's "Fight <ref> next") because a Shopify id is a gid with ":" and
 * "/", and Next 15.5 hands the page the segment still encoded. Decoded once,
 * here, by each page; a malformed escape keeps the raw value rather than
 * throwing. FightScreen takes the decoded id and never decodes again, so an id
 * holding a literal "%" is not decoded twice.
 */
export function readFightPathId(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function readDisputeQuery(url: string): string {
  return new URL(url, "https://contract.invalid").searchParams.get(DISPUTE_ID_PARAM) ?? "";
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function obj(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

export interface AnswerBody { disputeId: string; questionId: string; answer: unknown }
export function answerBody(b: AnswerBody): AnswerBody {
  return { disputeId: b.disputeId, questionId: b.questionId, answer: b.answer };
}
export function readAnswerBody(raw: unknown): AnswerBody {
  const o = obj(raw);
  return { disputeId: str(o.disputeId), questionId: str(o.questionId), answer: o.answer };
}

export interface BusinessFactBody { disputeId: string; field: string; value: unknown }
export function businessFactBody(b: BusinessFactBody): BusinessFactBody {
  return { disputeId: b.disputeId, field: b.field, value: b.value };
}
export function readBusinessFactBody(raw: unknown): BusinessFactBody {
  const o = obj(raw);
  return { disputeId: str(o.disputeId), field: str(o.field), value: o.value };
}

export interface BuildBody { disputeId: string }
export function buildBody(disputeId: string): BuildBody {
  return { disputeId };
}
export function readBuildBody(raw: unknown): BuildBody {
  return { disputeId: str(obj(raw).disputeId) };
}

/** POST /fight/dispute: mark (true) or clear (false) "don't file" on one chargeback (item 8). */
export interface HoldBody { disputeId: string; hold: boolean }
export function holdBody(b: HoldBody): HoldBody {
  return { disputeId: b.disputeId, hold: b.hold };
}
/** `hold` is null unless the body carries a real boolean, so nothing else is read as an instruction. */
export function readHoldBody(raw: unknown): { disputeId: string; hold: boolean | null } {
  const o = obj(raw);
  return { disputeId: str(o.disputeId), hold: typeof o.hold === "boolean" ? o.hold : null };
}

export interface LetterExhibit { label: string; file: File }
export interface LetterForm { disputeId: string; letterId: string; exhibits: LetterExhibit[] }

export function letterForm(f: LetterForm): FormData {
  const form = new FormData();
  form.append(FORM_FIELD.disputeId, f.disputeId);
  form.append(FORM_FIELD.letterId, f.letterId);
  for (const e of f.exhibits) form.append(`${EXHIBIT_FIELD_PREFIX}${e.label}`, e.file);
  return form;
}

export function readLetterForm(form: FormData): LetterForm {
  const exhibits: LetterExhibit[] = [];
  for (const [key, value] of form.entries()) {
    if (key.startsWith(EXHIBIT_FIELD_PREFIX) && typeof value !== "string") {
      exhibits.push({ label: key.slice(EXHIBIT_FIELD_PREFIX.length), file: value as File });
    }
  }
  return {
    disputeId: String(form.get(FORM_FIELD.disputeId) ?? ""),
    letterId: String(form.get(FORM_FIELD.letterId) ?? ""),
    exhibits,
  };
}

/**
 * Body of the WordPress plugin's POST /fight/open. One chargeback by id, or the
 * open list by name. The plugin refuses a body with neither (400), so a lost id
 * can never widen into "push everything".
 */
export type WooOpenBody = { id: string } | { scope: "list" };
export function wooOpenBody(b: WooOpenBody): WooOpenBody {
  return "id" in b ? { id: b.id } : { scope: "list" };
}
