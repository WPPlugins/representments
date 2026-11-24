"use client";
import { evidenceMark } from "@/lib/ratio-radar/payments-core/verdict-copy";

import { useState } from "react";
import type {
  EvidenceReadiness,
  PlatformRiskAssessment,
} from "@/lib/ratio-radar/payments-core";

/**
 * The on-demand evidence read. Returns the readiness assessment and, where the
 * platform publishes one, its OWN risk verdict on the payment (Stripe Radar).
 * `risk` is null on Shopify, which has no equivalent, and null on Stripe when
 * the charge carried no assessment — never a stand-in "normal".
 */
export type EvidenceFetcher = (
  disputeId: string,
) => Promise<{ readiness: EvidenceReadiness; risk: PlatformRiskAssessment | null } | null>;

const NETWORK_NAME: Record<EvidenceReadiness["network"], string> = {
  visa: "Visa", mastercard: "Mastercard", amex: "Amex", discover: "Discover",
};

/** The evidence verdict in words, capitalised for a heading. */
export function evidenceVerdictWord(v: EvidenceReadiness["verdict"]): string {
  return v.charAt(0).toUpperCase() + v.slice(1);
}

/**
 * Per-fight evidence readiness, fetched on demand (one Admin pull per click,
 * not per dashboard load). Shows the merchant what the app can confirm from
 * the order and what they must add before responding.
 */
export function EvidenceCheck({
  disputeId,
  fetcher,
}: {
  disputeId: string;
  fetcher: EvidenceFetcher;
}) {
  const [state, setState] = useState<
    | { phase: "idle" }
    | { phase: "loading" }
    | { phase: "error"; message: string }
    | { phase: "ready"; readiness: EvidenceReadiness; risk: PlatformRiskAssessment | null }
  >({ phase: "idle" });

  async function check() {
    setState({ phase: "loading" });
    try {
      const result = await fetcher(disputeId);
      if (!result) {
        setState({ phase: "error", message: "No linked order to check." });
        return;
      }
      setState({ phase: "ready", readiness: result.readiness, risk: result.risk });
    } catch {
      setState({ phase: "error", message: "Could not load evidence." });
    }
  }

  if (state.phase === "idle") {
    return (
      <button type="button" onClick={check} className="rr-link mt-3 inline-block">
        Check evidence readiness
      </button>
    );
  }
  if (state.phase === "loading") {
    return <p className="rr-body mt-3 text-[12px] text-[var(--color-pd-faint)]">Checking the order…</p>;
  }
  if (state.phase === "error") {
    return <p className="rr-body mt-3 text-[12px] text-[var(--color-pd-faint)]">{state.message}</p>;
  }

  return <EvidenceReadinessCard readiness={state.readiness} risk={state.risk} />;
}

/** The readiness block itself — rendered either from a bundle-supplied
 * assessment (live sync) or after an on-demand fetch. A table of what the
 * dispute type looks for against what this order has, in words and marks:
 * no badge, no colour carrying the meaning. */
export function EvidenceReadinessCard({
  readiness: r,
  risk = null,
  reasonCode,
  showVerdict = true,
}: {
  readiness: EvidenceReadiness;
  /** The platform's own verdict on the payment, when it published one. Absent
   *  on the bundle-supplied path and on Shopify, where it renders nothing —
   *  which is correct: no claim is better than a borrowed one. */
  risk?: PlatformRiskAssessment | null;
  /** The network's reason code, named in the table heading when known. */
  reasonCode?: string;
  /** False where the screen states the verdict beside the table itself. */
  showVerdict?: boolean;
}) {
  const brand = NETWORK_NAME[r.network] ?? null;
  const head = brand ? `What ${brand} looks for${reasonCode ? ` on ${reasonCode}` : ""}` : "What this chargeback turns on";
  return (
    <div className="rep-evidence">
      {showVerdict ? (
        <p className="rep-evidence-verdict">
          Evidence: <b>{evidenceVerdictWord(r.verdict)}</b>
        </p>
      ) : null}
      <table className="rep-evtable">
        <thead>
          <tr>
            <th scope="col">{head}</th>
            <th scope="col"><span className="sr-only">Found</span></th>
            <th scope="col">What this order has</th>
          </tr>
        </thead>
        <tbody>
          {r.elements.map((e) => (
            <tr key={e.id} data-present={e.present === true ? "yes" : e.present === false ? "no" : "unchecked"}>
              <td>{e.label}</td>
              <td className="rep-evmark" aria-hidden>{e.present === true ? "\u2713" : "\u2013"}</td>
              <td>
                {e.present === true
                  ? evidenceMark(true)
                  : e.present === false
                    ? e.importance === "critical" ? `${evidenceMark(false)} (needed)` : evidenceMark(false)
                    // A read that never ran has not found anything, so it
                    // says so rather than reading as an absence.
                    : "Not checked"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.ce3Eligible ? <p className="rep-evidence-ce3">{ce3BadgeLabel(r)}.</p> : null}
      <p className="rep-evidence-note">{r.note}</p>
      {risk ? <PlatformRiskLine risk={risk} /> : null}
    </div>
  );
}

/**
 * What the CE 3.0 badge says, and who is saying it.
 *
 * Three sentences behind one badge, and the merchant is entitled to know which
 * they are reading. Stripe publishes its own eligibility verdict against
 * Visa's real criteria; Shopify publishes nothing, so a Shopify badge is
 * always Predispute's own reading of the customer's order history. The badge
 * used to say "CE 3.0 eligible" in all three cases, which presented a guess as
 * a decision on the platform that cannot make one.
 *
 * `ce3` is absent on a readiness object built before the field existed, and the
 * label falls back to the weaker claim rather than the stronger.
 */
function ce3BadgeLabel(r: EvidenceReadiness): string {
  if (r.ce3?.source !== "platform") return "CE 3.0 likely";
  return r.ce3.status === "qualified" ? "CE 3.0 qualified" : "CE 3.0 eligible";
}

/** Wording per level. `not_assessed` says the processor did not score the
 *  payment, which is a different statement from it having scored it as safe.
 *  No level implies anything about whether the dispute is winnable — that is
 *  the readiness assessment above, computed from evidence, not from this. */
const RISK_SENTENCE: Record<PlatformRiskAssessment["level"], string> = {
  normal: "Your payment processor rated this payment normal risk when it was authorised.",
  elevated: "Your payment processor rated this payment elevated risk when it was authorised.",
  highest: "Your payment processor rated this payment highest risk when it was authorised.",
  not_assessed: "Stripe did not score this payment for risk.",
};

/**
 * What the processor's own fraud engine thought at authorisation.
 *
 * Reported, not interpreted. It does not move the win probability and is not
 * presented as a reason to fight or fold: there is no calibration tying
 * Stripe's risk level to representment outcomes, so a weighting would be a
 * number with nothing behind it.
 */
function PlatformRiskLine({ risk }: { risk: PlatformRiskAssessment }) {
  return (
    <p className="rr-body mt-2 text-[12px] leading-relaxed text-[var(--color-pd-faint)]">
      {RISK_SENTENCE[risk.level]}
      {risk.sellerMessage ? ` Stripe's note: “${risk.sellerMessage}”` : ""}
    </p>
  );
}
