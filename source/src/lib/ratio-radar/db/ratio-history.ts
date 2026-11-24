import type { KnowledgeClient } from "@/lib/knowledge/supabase";
import {
  RELIABLE_MIN_SETTLED_TXNS,
  type RatioSubject,
} from "@/lib/ratio-radar/payments-core";
import { readAll } from "@/lib/knowledge/paginate";

type Db = Pick<KnowledgeClient, "from">;

/** One month of a merchant's ratio, as the trend chart plots it. */
export interface RatioHistoryPoint {
  /** "YYYY-MM". */
  month: string;
  pointBps: number;
  lowBps: number;
  highBps: number;
}

interface HistoryRow {
  month: string;
  point_bps: number | string;
  low_bps: number | string;
  high_bps: number | string;
  denominator: number | string;
}

/**
 * Every persisted month of one subject's rate for one merchant, oldest first,
 * so a chart can plot the array as it stands. The subject is a card brand, or
 * `store` for the merchant's own rate across all of them.
 *
 * Months whose denominator is below the reliability floor are dropped rather
 * than plotted. One dispute over forty orders is 250bps, and it means nothing
 * — plotting it would put a spike on the chart that no merchant should act on.
 * The gauge already withholds those months for the same reason
 * (`RatioEstimate.reliable`), so including them here would let the chart
 * contradict the number beside it.
 *
 * Paginated: PostgREST caps a response at 1,000 rows and returns 200, and a
 * merchant of any age accumulates one row per month per subject. `month` is
 * unique per (merchant, brand), so ordering by it is a stable page seam.
 */
export async function readRatioHistory(
  db: Db,
  rrMerchantId: string,
  brand: RatioSubject,
): Promise<RatioHistoryPoint[]> {
  const { rows, error } = await readAll<HistoryRow>(
    (from, to) =>
      db
        .from("rr_ratios")
        .select("month, point_bps, low_bps, high_bps, denominator")
        .eq("rr_merchant_id", rrMerchantId)
        .eq("brand", brand)
        .order("month", { ascending: true })
        .range(from, to),
    { label: "readRatioHistory" },
  );
  if (error) throw new Error(`readRatioHistory failed: ${error}`);

  return rows
    .filter((r) => Number(r.denominator) >= RELIABLE_MIN_SETTLED_TXNS)
    .map((r) => ({
      month: r.month,
      pointBps: Number(r.point_bps),
      lowBps: Number(r.low_bps),
      highBps: Number(r.high_bps),
    }));
}
