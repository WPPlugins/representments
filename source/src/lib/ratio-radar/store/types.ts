import type {
  DisputePrescription,
  EvidenceSignals,
  PolicyRecommendation,
  RatioEstimate,
  RatioSubject,
  RecoveredValueLedger,
  RrDispute,
  RrMonthlyVolume,
  WinPriorProvider,
} from "@/lib/ratio-radar/payments-core";
import type { ReadProblem } from "@/lib/ratio-radar/ingest/adapter";
import type { RatioHistoryPoint } from "@/lib/ratio-radar/db/ratio-history";

/**
 * Where one merchant's computed state lives, as an interface.
 *
 * `syncAndCompute` does not compute and then save. It interleaves the two and
 * reads its own writes back — snapshots go in and the whole history comes out,
 * prescriptions go in and the ledger reads them back, the ratio is saved and
 * the trend series is read after it. Those writes are load-bearing, so the
 * compute cannot be lifted away from the persistence; the persistence has to
 * become swappable instead.
 *
 * Two implementations. `supabaseStore` is the merchant's: every method is a
 * delegation to the function in `db/` that has always done it. `memoryStore`
 * is the demo's: the same row shapes through the same mappers, held in maps
 * and discarded. That is what lets the demo run the merchant's pipeline
 * without touching a database, and it is why there is no second
 * implementation of the dashboard any more.
 *
 * The merchant id is bound at construction rather than passed per call. Every
 * caller passed the same one, and a store that cannot be pointed at another
 * merchant halfway through a sync is one fewer thing to get wrong.
 */
export interface RadarStore {
  /**
   * Whose state this is.
   *
   * Not used by the pipeline, which never needs to know — the id is bound at
   * construction precisely so it cannot be varied mid-sync. It is here so an
   * error, a log line or a test can say which merchant a store belongs to
   * without reaching back through the closure.
   */
  readonly rrMerchantId: string;

  /** Name the issuing banks behind the card BINs, where we can. Optional
   *  enrichment: the pipeline catches its failures and carries on. */
  resolveIssuers(disputes: RrDispute[]): Promise<RrDispute[]>;

  upsertDisputeSnapshots(disputes: RrDispute[]): Promise<void>;
  upsertVolumeSnapshots(processor: string, volumes: RrMonthlyVolume[]): Promise<void>;
  /** Save each assessed chargeback's evidence flags on its snapshot, for the
   *  outcome harvest. Optional; must never throw. */
  saveEvidenceHarvest?(processor: string, signals: Record<string, EvidenceSignals>): Promise<void>;

  /** The read-back the whole pipeline computes from. Brand-less rows are
   *  dropped rather than defaulted into a brand — see `fromDisputeRow`. */
  readDisputeSnapshots(): Promise<RrDispute[]>;
  readVolumeSnapshots(processor?: string): Promise<RrMonthlyVolume[]>;
  /** Platform dispute id → snapshot row id, for writing child rows. */
  readDisputeRowIds(): Promise<Map<string, string>>;

  replacePrescriptions(
    generatedAt: string,
    items: Array<{ disputeSnapshotId: string; prescription: DisputePrescription }>,
  ): Promise<void>;
  /** Platform dispute id → the action last recommended for it. The historical
   *  record the recovered-value ledger attributes outcomes against. */
  readPrescriptionActions(): Promise<Map<string, string>>;

  saveLedger(ledger: RecoveredValueLedger): Promise<void>;

  /** Cross-merchant win priors, shrunk toward `fallback`. The one method here
   *  that is not scoped to this merchant. */
  ledgerWinPriors(fallback: WinPriorProvider): Promise<WinPriorProvider>;

  saveRatioComputation(
    estimate: RatioEstimate,
    policies?: PolicyRecommendation[],
  ): Promise<void>;
  readRatioHistory(brand: RatioSubject): Promise<RatioHistoryPoint[]>;

  /** What the platform withheld this run. Never throws: failing to note a
   *  degraded read must not fail the sync that observed it. */
  recordReadHealth(problems: ReadProblem[]): Promise<void>;
}
