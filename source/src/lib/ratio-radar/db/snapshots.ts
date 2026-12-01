import type { Json } from "@/lib/knowledge/database.types";
import type { KnowledgeClient } from "@/lib/knowledge/supabase";
import { cleanHarvest, readinessToEvidence, type HarvestFacts } from "@/lib/ratio-radar/payments-core/harvest-clean";
import type {
  CardNetwork,
  DisputeCategory,
  DisputeStatus,
  NetworkSource,
  RrDispute,
  RrMonthlyVolume,
} from "@/lib/ratio-radar/payments-core";

/**
 * Snapshot persistence. Upserts are keyed on the tables' natural unique
 * constraints so ingestion is idempotent: re-syncing the same disputes or
 * months is a no-op update, and two concurrent syncs converge on the same
 * rows instead of duplicating them.
 */

type Db = Pick<KnowledgeClient, "from">;

const CHUNK = 500;
/** PostgREST caps responses at 1,000 rows; reads must paginate. */
const PAGE = 1_000;

export interface DisputeSnapshotRow {
  rr_merchant_id: string;
  processor: string;
  dispute_id: string;
  network: string | null;
  reason_code: string | null;
  category: DisputeCategory | null;
  amount_cents: number | null;
  currency: string | null;
  status: DisputeStatus;
  opened_at: string | null;
  issuer_bin: string | null;
  issuer_name: string | null;
  order_id: string | null;
  payment_intent_id: string | null;
  /**
   * Was the disputed sale taken in person? `null` means the platform did not
   * say, which is NOT the same as "no". VAMP counts unknowns in its numerator
   * and drops only a confirmed in-person chargeback, so this column has to
   * carry three states, not two.
   */
  card_present: boolean | null;
  /** Platform evidence deadline, ISO 8601. Null = not supplied / no live
   * window (migration 20260827134438). */
  evidence_due_by: string | null;
  /**
   * When the merchant filed their evidence, ISO 8601, as the platform reports
   * it (migration 20260907205017). Null = not filed, or not reported.
   *
   * This is the only trustworthy "already answered" signal there is, and the
   * playbook skips a dispute that carries one. It had no column until now, so
   * it was dropped at the write and the playbook — built from the read-back —
   * put answered disputes back on the merchant's list with their deadlines
   * already gone.
   */
  evidence_sent_on?: string | null;
  /**
   * The platform's decision time for a won or lost dispute, ISO 8601, or null
   * when the platform supplied none (migration 20260917122726). Shopify only;
   * never our clock, because Atlas starts the 30-day purge from it.
   */
  decided_at: string | null;
  /**
   * Which route established `network`: 'card' (read off the card on the
   * dispute) or 'reason_code' (worked out from the reason code's shape).
   *
   * Null on every row written before migration `rr_dispute_network_source`,
   * and that is a third state — the route was not recorded — never a synonym
   * for 'reason_code'. The Calculations page counts only rows that say
   * 'reason_code', so an unrecorded row understates the count rather than
   * inventing one.
   */
  network_source: NetworkSource | null;
  /**
   * The Shopify dispute is on a test order (migration 20260919120000). Absent
   * from a written row unless true; null or absent on read means not flagged.
   */
  is_test?: boolean | null;
  /** Stage 0 (migration 20261113184509): the platform's own status string. */
  platform_status?: string | null;
  /** Product titles on the disputed order; null = not known. */
  products?: string[] | null;
  /** Delivery instant, where the platform gives one. */
  delivered_at?: string | null;
  /** Per-store one-way customer hash, for the repeat-customer list. */
  customer_key?: string | null;
  /**
   * The outcome harvest's facts (migration 20261128120000): codes, flags and
   * numbers, never a date or an id. Written on every row, `{}` when the
   * platform gave none; a database trigger merges each write into what is
   * stored, so nothing here can erase a fact an earlier sync kept.
   */
  harvest?: HarvestFacts & Json;
}

/** Pure mapping: domain dispute → row. */
export function toDisputeRow(
  rrMerchantId: string,
  d: RrDispute,
): DisputeSnapshotRow {
  return {
    rr_merchant_id: rrMerchantId,
    processor: d.processor,
    dispute_id: d.id,
    network: d.network,
    reason_code: d.reasonCode,
    category: d.category,
    amount_cents: d.amountCents,
    currency: d.currency,
    status: d.status,
    opened_at: d.openedAt,
    issuer_bin: d.issuerBin ?? null,
    issuer_name: d.issuerName ?? null,
    order_id: d.orderId ?? null,
    payment_intent_id: d.paymentIntentId ?? null,
    // `?? null` maps an absent flag to unknown. Never `?? false`: that would
    // assert the sale was online on no evidence, and against a CNP denominator
    // that understates the ratio.
    card_present: d.cardPresent ?? null,
    evidence_due_by: d.evidenceDueBy ?? null,
    // Written only when the platform supplied the field (Shopify always does,
    // null until evidence goes in). Stripe's adapter reads no sent date, so
    // its sync leaves the column alone: the date our own Send saved
    // (markSnapshotAnswered) survives the next sync instead of being wiped.
    // A new row with no value reads null, not filed, the safe direction.
    ...(d.evidenceSentOn !== undefined ? { evidence_sent_on: d.evidenceSentOn } : {}),
    // `?? null`: no platform time means never purged, the safe direction.
    decided_at: d.decidedAt ?? null,
    // Both adapters always set this, so `?? null` is for the hand-built
    // dispute (fixtures, tests) rather than for either live path.
    network_source: d.networkSource ?? null,
    // Named only when true, so a real merchant's sync never mentions the
    // column. If this code deploys before migration 20260919120000 is
    // applied, a chunk holding a test dispute names a column the database
    // lacks; upsertDisputeSnapshots catches that one error, drops the flag
    // and retries, so the sync still succeeds. The TEST label and watermark
    // simply do not appear until the migration lands. (The bulk upsert sends
    // the union of keys across a chunk, so a chunk holding one test dispute
    // writes null for the others, which reads the same.)
    ...(d.test === true ? { is_test: true } : {}),
    // Stage 0 facts. Null means the platform did not say. Written on every row;
    // before migration 20261113184509 is applied, upsertDisputeSnapshots drops
    // them and retries, so the sync still succeeds.
    platform_status: d.platformStatus ?? null,
    products: d.products && d.products.length > 0 ? d.products : null,
    delivered_at: d.deliveredAt ?? null,
    customer_key: d.customerKey ?? null,
    // On every row, never null: the column is NOT NULL and the merge trigger
    // treats {} as "nothing new". Dropped and retried before the migration.
    harvest: cleanHarvest(d.harvest) as HarvestFacts & Json,
  };
}

/**
 * Pure mapping: row → domain dispute, or null when the row carries no card
 * brand.
 *
 * This used to read `network: (row.network ?? "visa")`, described as an
 * unreachable degradation. It was a fabrication: the rule the adapters obey is
 * "null means we do not know, NEVER Visa" (ingest/card-brand.ts), because a
 * wrong brand moves a dispute between two rates and nothing anywhere notices,
 * whereas a dropped one is reported through unmappedDisputesProblem where the
 * operator can see it. A read path quietly doing the opposite of what the
 * write path guarantees is worse than either rule on its own.
 *
 * Null rather than an unknown-network dispute, because the operator's ruling
 * of 2026-09-06 is that we go on binning these rather than carrying them
 * through the engine. Binning is a decision; renaming one brand to another is
 * not.
 */
export function fromDisputeRow(row: DisputeSnapshotRow): RrDispute | null {
  if (!row.network) return null;
  return {
    id: row.dispute_id,
    processor: row.processor,
    network: row.network as CardNetwork,
    reasonCode: row.reason_code ?? "unknown",
    category: row.category ?? "non_fraud",
    amountCents: row.amount_cents ?? 0,
    currency: row.currency ?? "USD",
    openedAt: row.opened_at ?? "",
    status: row.status,
    issuerBin: row.issuer_bin,
    issuerName: row.issuer_name,
    orderId: row.order_id,
    // Rows written before the column existed read back null, which is the
    // honest answer for them: unknown, and counted.
    cardPresent: row.card_present ?? null,
    // Rows written before the column existed read back null: no deadline
    // known, which is what the fight queue then shows (nothing).
    evidenceDueBy: row.evidence_due_by ?? null,
    // Same for the filing stamp. A row written before migration
    // 20260907205017 reads back null — not filed, as far as we know — and
    // corrects itself on the next sync, which reads the field from the
    // platform again. No backfill can invent a fact that was never stored.
    evidenceSentOn: row.evidence_sent_on ?? null,
    decidedAt: row.decided_at ?? null,
    // Same for the brand route: a row from before the column reads back null,
    // meaning "not recorded", and is counted as neither route.
    networkSource: row.network_source ?? null,
    test: row.is_test ?? null,
    platformStatus: row.platform_status ?? null,
    products: row.products ?? null,
    deliveredAt: row.delivered_at ?? null,
    customerKey: row.customer_key ?? null,
  };
}

/**
 * Send saves the answer (2026-11-16). Once the platform confirms the response
 * went in, the saved snapshot gets the sent date and the platform's status, so
 * every screen reads the chargeback as answered on the next load
 * (payments-core/answered.ts) without waiting for a sync. Scoped to one
 * merchant's one chargeback on one processor. Throws on a failed write.
 */
export async function markSnapshotAnswered(
  db: Db,
  a: { rrMerchantId: string; processor: string; disputeId: string; sentOn: string; platformStatus: string },
): Promise<void> {
  const { error } = await db
    .from("rr_dispute_snapshots")
    .update({ evidence_sent_on: a.sentOn, platform_status: a.platformStatus })
    .eq("rr_merchant_id", a.rrMerchantId)
    .eq("processor", a.processor)
    .eq("dispute_id", a.disputeId);
  if (error) throw new Error(`markSnapshotAnswered failed: ${error.message}`);
}

/** The fields needed to assess one dispute's evidence readiness on demand. */
export async function readDisputeForEvidence(
  db: Db,
  rrMerchantId: string,
  disputeId: string,
): Promise<{
  orderId: string | null;
  reasonCode: string;
  category: DisputeCategory;
  network: CardNetwork;
} | null> {
  const { data, error } = await db
    .from("rr_dispute_snapshots")
    .select("order_id, reason_code, category, network")
    .eq("rr_merchant_id", rrMerchantId)
    .eq("dispute_id", disputeId)
    .maybeSingle();
  if (error) throw new Error(`readDisputeForEvidence failed: ${error.message}`);
  if (!data) return null;
  // Same rule as fromDisputeRow: no brand means no answer, never Visa. The
  // evidence check reads the network to pick a reason-code family, so guessing
  // here would hand the merchant the wrong network's evidence list.
  if (!data.network) return null;
  return {
    orderId: (data.order_id as string | null) ?? null,
    reasonCode: (data.reason_code as string | null) ?? "unknown",
    category: (data.category as DisputeCategory | null) ?? "non_fraud",
    network: data.network as CardNetwork,
  };
}

export async function upsertDisputeSnapshots(
  db: Db,
  rrMerchantId: string,
  disputes: RrDispute[],
): Promise<void> {
  for (let i = 0; i < disputes.length; i += CHUNK) {
    const rows = disputes
      .slice(i, i + CHUNK)
      .map((d) => ({ ...toDisputeRow(rrMerchantId, d), updated_at: new Date().toISOString() }));
    let sent: Array<Record<string, unknown>> = rows;
    let { error } = await db
      .from("rr_dispute_snapshots")
      .upsert(sent as typeof rows, { onConflict: "rr_merchant_id,processor,dispute_id" });
    // Code can deploy before the migrations that add the optional columns
    // (is_test: 20260919120000; Stage 0: 20261113184509). Failing here would
    // fail the whole store sync (see pipeline.ts on the review store), so drop
    // the column the database named and retry. Matched on the column name: any
    // other missing column still throws. One retry per optional column at most.
    for (let tries = 0; error && tries < OPTIONAL_COLUMNS.length; tries++) {
      const missing = missingOptionalColumn(error);
      if (!missing) break;
      // Stage 0 columns go together: they arrive in one migration.
      const drop = STAGE0_COLUMNS.includes(missing) ? STAGE0_COLUMNS : [missing];
      sent = sent.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !drop.includes(k))));
      ({ error } = await db
        .from("rr_dispute_snapshots")
        .upsert(sent as typeof rows, { onConflict: "rr_merchant_id,processor,dispute_id" }));
    }
    if (error) {
      throw new Error(`upsertDisputeSnapshots failed: ${error.message}`);
    }
  }
}

const STAGE0_COLUMNS = ["platform_status", "products", "delivered_at", "customer_key"];
const OPTIONAL_COLUMNS = ["is_test", ...STAGE0_COLUMNS, "harvest"];

/**
 * Store each assessed chargeback's evidence readiness on its snapshot, in kept
 * form (outcome harvest, plan Task 2): it is computed only while a chargeback
 * is open, and the kept row at close reads it from here. The merge trigger
 * keeps the snapshot's other facts. Never throws: a failed save costs the
 * harvest one fact, never the sync.
 */
export async function saveEvidenceHarvest(
  db: Db,
  rrMerchantId: string,
  processor: string,
  readiness: Record<string, import("@/lib/ratio-radar/payments-core").EvidenceSignals>,
): Promise<void> {
  for (const [disputeId, signals] of Object.entries(readiness)) {
    try {
      const evidence = readinessToEvidence(signals);
      if (Object.keys(evidence).length === 0) continue;
      const { error } = await db
        .from("rr_dispute_snapshots")
        .update({ harvest: { evidence } } as never)
        .eq("rr_merchant_id", rrMerchantId)
        .eq("processor", processor)
        .eq("dispute_id", disputeId);
      // Before the migration the column is missing: no point trying the rest.
      if (error) {
        console.warn("[radar] saveEvidenceHarvest failed", error.code, error.message);
        return;
      }
    } catch (err) {
      console.warn("[radar] saveEvidenceHarvest threw", err instanceof Error ? err.message : String(err));
      return;
    }
  }
}

/**
 * The optional column an unknown-column error names, or null. PostgREST
 * reports it as PGRST204 ("Could not find the 'is_test' column of ... in the
 * schema cache"); Postgres itself as 42703 ('column "is_test" ... does not
 * exist'). Both name the column.
 */
function missingOptionalColumn(error: { code?: string; message?: string }): string | null {
  const message = error.message ?? "";
  for (const col of OPTIONAL_COLUMNS) {
    if (error.code === "PGRST204" && message.includes(`'${col}' column`)) return col;
    if (error.code === "42703" && message.includes(`column "${col}"`)) return col;
  }
  return null;
}

export async function upsertVolumeSnapshots(
  db: Db,
  rrMerchantId: string,
  processor: string,
  volumes: RrMonthlyVolume[],
): Promise<void> {
  for (let i = 0; i < volumes.length; i += CHUNK) {
    const rows = volumes.slice(i, i + CHUNK).map((v) => ({
      rr_merchant_id: rrMerchantId,
      processor,
      month: v.month,
      settled_count: v.settledCount,
      settled_amount_cents: v.settledAmountCents,
      by_network: v.byNetwork ?? {},
      // The whole CNP split travels as one value so it is present or absent as
      // one fact. `?? null` preserves the distinction VAMP depends on: null is
      // "in-person and online could not be separated", while a zero count is a
      // real month that sold entirely in person.
      cnp: (v.cnp ?? null) as unknown as Json,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await db
      .from("rr_volume_snapshots")
      .upsert(rows, { onConflict: "rr_merchant_id,processor,month" });
    if (error) {
      throw new Error(`upsertVolumeSnapshots failed: ${error.message}`);
    }
  }
}

/**
 * All dispute snapshots for a merchant, paginated past the PostgREST
 * 1,000-row cap (the silent-truncation gotcha).
 */
export async function readDisputeSnapshots(
  db: Db,
  rrMerchantId: string,
): Promise<RrDispute[]> {
  const out: RrDispute[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await db
      .from("rr_dispute_snapshots")
      .select("*")
      .eq("rr_merchant_id", rrMerchantId)
      .order("opened_at", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) {
      throw new Error(`readDisputeSnapshots failed: ${error.message}`);
    }
    const rows = (data ?? []) as unknown as DisputeSnapshotRow[];
    // Brand-less rows are left out rather than defaulted into a brand. They
    // should not exist — both adapters drop them before storage — and if one
    // ever does, it must not silently enlarge Visa's numerator.
    for (const row of rows) {
      const d = fromDisputeRow(row);
      if (d) out.push(d);
    }
    if (rows.length < PAGE) return out;
  }
}

/**
 * Map of platform dispute id → snapshot row id, for callers that need to
 * write child rows (e.g. prescriptions) keyed by the snapshot's UUID.
 * Paginated past the 1,000-row cap.
 */
export async function readDisputeRowIds(
  db: Db,
  rrMerchantId: string,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await db
      .from("rr_dispute_snapshots")
      .select("id, dispute_id")
      .eq("rr_merchant_id", rrMerchantId)
      .order("id", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) throw new Error(`readDisputeRowIds failed: ${error.message}`);
    const rows = (data ?? []) as Array<{ id: string; dispute_id: string }>;
    for (const r of rows) out.set(r.dispute_id, r.id);
    if (rows.length < PAGE) return out;
  }
}

export async function readVolumeSnapshots(
  db: Db,
  rrMerchantId: string,
  /** Omit to read every processor's rows. An rr_merchant is one platform
   *  account (rr_merchants.platform is a single value, and a Shopify install
   *  and a Stripe install are separate rows), so in practice one processor
   *  writes these; the filter stays available for the sync, which knows which
   *  adapter it ran. */
  processor?: string,
): Promise<RrMonthlyVolume[]> {
  const base = db
    .from("rr_volume_snapshots")
    .select("month, settled_count, settled_amount_cents, by_network, cnp")
    .eq("rr_merchant_id", rrMerchantId);
  const { data, error } = await (processor ? base.eq("processor", processor) : base)
    .order("month", { ascending: true })
    .range(0, PAGE - 1);
  if (error) {
    throw new Error(`readVolumeSnapshots failed: ${error.message}`);
  }
  return (data ?? []).map((v) => ({
    month: v.month as string,
    settledCount: v.settled_count as number,
    settledAmountCents: Number(v.settled_amount_cents ?? 0),
    byNetwork: (v.by_network ?? {}) as RrMonthlyVolume["byNetwork"],
    // Deliberately NOT defaulted to {}: an absent split has to stay absent so
    // VAMP falls back to the unfiltered denominator and discloses it, rather
    // than dividing by a zero that means something else entirely.
    cnp: (v.cnp ?? undefined) as RrMonthlyVolume["cnp"],
  }));
}

/**
 * Has any of this merchant's disputes ever resolved to a named issuing bank?
 *
 * The cached dashboard render runs no adapter, so it cannot observe what the
 * live sync observes. This reads the same fact back off the snapshots the sync
 * wrote. It exists for Stripe, where the answer is genuinely mixed: the API
 * exposes no BIN on any rail, but it does carry the bank BY NAME on
 * `card_present.issuer` and `interac_present.issuer`, so an account with
 * in-person volume can populate the watchlist and a purely card-not-present
 * one never will.
 *
 * Fails closed. An error here means we do not know, and claiming the bank is
 * available when it is not puts an empty panel in front of a paying merchant
 * with no explanation — the failure the Stripe copy branch exists to prevent.
 */
export async function anyDisputeNamesABank(
  db: Db,
  rrMerchantId: string,
): Promise<boolean> {
  try {
    const { data, error } = await db
      .from("rr_dispute_snapshots")
      .select("id")
      .eq("rr_merchant_id", rrMerchantId)
      .not("issuer_name", "is", null)
      .limit(1);
    if (error) {
      console.error("[radar] anyDisputeNamesABank failed", error.message);
      return false;
    }
    return (data ?? []).length > 0;
  } catch (err) {
    console.error("[radar] anyDisputeNamesABank threw", err);
    return false;
  }
}
