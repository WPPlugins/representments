import { RELIABLE_MIN_SETTLED_TXNS } from "@/lib/ratio-radar/payments-core/brand-rates";
import type {
  DisputePrescription,
  PolicyRecommendation,
  RatioEstimate,
  RatioSubject,
  RecoveredValueLedger,
  RrDispute,
  RrMonthlyVolume,
  WinPriorProvider,
} from "@/lib/ratio-radar/payments-core";
import {
  fromDisputeRow,
  toDisputeRow,
  type DisputeSnapshotRow,
} from "@/lib/ratio-radar/db/snapshots";
import type { RatioHistoryPoint } from "@/lib/ratio-radar/db/ratio-history";
import type { RadarStore } from "./types";

interface VolumeRow {
  processor: string;
  month: string;
  settled_count: number;
  settled_amount_cents: number;
  by_network: unknown;
  cnp: unknown;
}

interface PrescriptionRow {
  disputeSnapshotId: string;
  generatedAt: string;
  prescription: DisputePrescription;
}

interface RatioRow {
  estimate: RatioEstimate;
  policies?: PolicyRecommendation[];
}

/**
 * A store held in maps and thrown away.
 *
 * This is what lets the demo run the merchant's pipeline. `syncAndCompute`
 * reads its own writes back, so it cannot run without somewhere to write; the
 * demo must not write to production, and the frozen store must not be
 * rewritten on every page view. Give it a notepad instead of a database and
 * both problems go.
 *
 * FIDELITY IS THE POINT, so this is deliberately not a cache of the objects
 * handed in. Rows go in through `toDisputeRow` and come back through
 * `fromDisputeRow`, exactly as Postgres round-trips them, so the demo inherits
 * every loss a merchant suffers: the brand-less dispute that is dropped rather
 * than guessed, the tri-state `card_present`, the `settledCountAllCard` that
 * has no column and must be re-enriched, the reliability floor the trend
 * applies. A convenient store would quietly show a prospect things no install
 * can produce, which is the failure this whole change exists to end.
 *
 * Not a general-purpose fake. It is the demo's store; a test that wants
 * Postgres semantics should use Postgres.
 */
export function memoryStore(rrMerchantId = "demo-in-memory"): RadarStore {
  const disputes = new Map<string, DisputeSnapshotRow & { id: string }>();
  const volumes = new Map<string, VolumeRow>();
  const prescriptions = new Map<string, PrescriptionRow>();
  const ratios = new Map<string, RatioRow>();
  const ledgers = new Map<string, RecoveredValueLedger>();
  let nextRowId = 1;

  /** The unique constraint on rr_dispute_snapshots. */
  const disputeKey = (processor: string, disputeId: string) =>
    `${processor} ${disputeId}`;

  return {
    rrMerchantId,

    // The demo's disputes carry `issuerName` directly and no BIN, so the real
    // resolver returns at its no-BIN guard without issuing a query. Standing
    // in for it here keeps that true with no network client in reach.
    async resolveIssuers(input: RrDispute[]) {
      return input;
    },

    async upsertDisputeSnapshots(input: RrDispute[]) {
      for (const d of input) {
        const row = toDisputeRow(rrMerchantId, d);
        const key = disputeKey(row.processor, row.dispute_id);
        const existing = disputes.get(key);
        // The row id survives an update, or prescriptions written against the
        // first sync would be orphaned by the second.
        disputes.set(key, { ...row, id: existing?.id ?? `mem_${nextRowId++}` });
      }
    },

    async upsertVolumeSnapshots(processor: string, input: RrMonthlyVolume[]) {
      for (const v of input) {
        volumes.set(`${processor} ${v.month}`, {
          processor,
          month: v.month,
          settled_count: v.settledCount,
          settled_amount_cents: v.settledAmountCents,
          by_network: v.byNetwork ?? {},
          // Absent stays absent: a null CNP split means in-person and online
          // could not be separated, which is not a zero.
          cnp: v.cnp ?? null,
        });
      }
    },

    async readDisputeSnapshots() {
      // `.order("opened_at").order("id")`, and the tiebreak matters: two
      // disputes opened the same day must come back in a stable order or the
      // demo's screens shuffle between renders.
      const rows = [...disputes.values()].sort(
        (a, b) =>
          (a.opened_at ?? "").localeCompare(b.opened_at ?? "") ||
          a.id.localeCompare(b.id),
      );
      const out: RrDispute[] = [];
      for (const row of rows) {
        const d = fromDisputeRow(row);
        if (d) out.push(d);
      }
      return out;
    },

    async readVolumeSnapshots(processor?: string) {
      return [...volumes.values()]
        .filter((v) => !processor || v.processor === processor)
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((v) => ({
          month: v.month,
          settledCount: v.settled_count,
          settledAmountCents: v.settled_amount_cents,
          byNetwork: v.by_network as RrMonthlyVolume["byNetwork"],
          cnp: (v.cnp ?? undefined) as RrMonthlyVolume["cnp"],
          // settledCountAllCard is deliberately absent: no column holds it,
          // and the pipeline re-enriches the read-back from the volumes it
          // just fetched. Returning it would hide that step from the demo.
        }));
    },

    async readDisputeRowIds() {
      return new Map([...disputes.values()].map((r) => [r.dispute_id, r.id]));
    },

    async replacePrescriptions(
      generatedAt: string,
      items: Array<{ disputeSnapshotId: string; prescription: DisputePrescription }>,
    ) {
      for (const { disputeSnapshotId, prescription } of items) {
        prescriptions.set(disputeSnapshotId, {
          disputeSnapshotId,
          generatedAt,
          prescription,
        });
      }
    },

    async readPrescriptionActions() {
      // The embedded join: prescription to its snapshot's platform dispute id.
      // Unfiltered by status, like the real reader, because the ledger
      // attributes outcomes against rows whose disputes closed months ago.
      const byRowId = new Map(
        [...disputes.values()].map((r) => [r.id, r.dispute_id]),
      );
      const out = new Map<string, string>();
      for (const row of prescriptions.values()) {
        const disputeId = byRowId.get(row.disputeSnapshotId);
        if (disputeId) out.set(disputeId, row.prescription.action);
      }
      return out;
    },

    // Nothing in the pipeline reads the ledger row back, so the demo needs
    // only to accept it. Held rather than dropped so a future reader finds
    // what a merchant's would.
    async saveLedger(input: RecoveredValueLedger) {
      ledgers.set(input.month, input);
    },

    // The config baseline, not the cross-merchant ledger.
    //
    // The demo store is fabricated. Calibrating it against the letters
    // business's real outcomes does not make it truer, and it moved the demo
    // underneath a screen snapshot built on the baseline, so the snapshot
    // could never catch a prior-driven change. The merchant path is untouched
    // and still reads the ledger.
    async ledgerWinPriors(fallback: WinPriorProvider) {
      return fallback;
    },

    async saveRatioComputation(
      estimate: RatioEstimate,
      policies?: PolicyRecommendation[],
    ) {
      ratios.set(`${estimate.brand} ${estimate.month}`, { estimate, policies });
    },

    async readRatioHistory(brand: RatioSubject) {
      return [...ratios.values()]
        .filter((r) => r.estimate.brand === brand)
        .sort((a, b) => a.estimate.month.localeCompare(b.estimate.month))
        // The same floor the real reader applies. A month below it is dropped,
        // not plotted: one dispute over forty orders is 250bps and means
        // nothing, and plotting it would let the chart contradict the gauge.
        .filter((r) => r.estimate.denominator >= RELIABLE_MIN_SETTLED_TXNS)
        .map(
          (r): RatioHistoryPoint => ({
            month: r.estimate.month,
            pointBps: r.estimate.pointBps,
            lowBps: r.estimate.lowBps,
            highBps: r.estimate.highBps,
          }),
        );
    },

    // Nothing reads health back inside the pipeline; the bundle's `dataAccess`
    // comes from the adapter's own report. Recording it here would be a write
    // with no reader.
    async recordReadHealth() {},
  };
}
