"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "../kit";
import { SkinBand } from "../../_skin/SkinBand";
import { RR_TIERS } from "@/lib/ratio-radar/product";
import { FightSoon } from "../FightSoon";
import { StripeSignIn } from "../StripeBoot";
import { TermsScreen } from "../TermsScreen";
import { fightApi } from "./fight-api";
import { fightCopy, formatDisputeAmount, formatDueDate } from "./fight-copy";
import type { FightChannelName } from "./fight-api-types";

export interface FightListItem {
  id: string;
  amountMinor: number;
  currency: string;
  reasonCode: string;
  openedAt: string | null;
  dueBy: string | null;
  submitted: boolean;
  /** The latest response's state, when the list read it (fight-screen.ts). */
  response?: "none" | "pending" | "approved" | "held";
  /** Our file for that response is on the dispute (Shopify). */
  placed?: boolean;
  /** False for a test chargeback; absent when the list could not tell. */
  livemode?: boolean;
  /** The merchant marked it "don't file" (item 8); absent when the list could not read the mark. */
  hold?: boolean;
}

type State =
  | { phase: "loading" }
  | { phase: "plan_required" }
  | { phase: "signin" }
  | { phase: "terms"; reaccept: boolean }
  | { phase: "error"; message: string }
  | { phase: "ready"; disputes: FightListItem[] };

const SUBTITLE = "Your response, written for the chargeback in front of you.";

/**
 * The Fight landing screen: every open Shopify Payments dispute this store
 * carries, each linking to its own letter screen. A plan below Fight gets
 * FightSoon's explanation instead of an empty list — the 402 response never
 * reaches a merchant who cannot use this screen anyway.
 */
export function FightList({
  basePath = "/radar",
  channel = "shopify",
}: {
  basePath?: string;
  channel?: FightChannelName;
}) {
  const [state, setState] = useState<State>({ phase: "loading" });
  // Bumped once the terms are accepted (item 9 S2), so the list is read again.
  const [reloadN, setReloadN] = useState(0);
  const api = fightApi(channel);
  const copy = fightCopy(channel);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.fetch(`${api.base}/list`);
        if (cancelled) return;
        if (res.status === 428 && api.acceptTerms) {
          const t = (await res.json().catch(() => ({}))) as { reaccept?: boolean };
          if (!cancelled) setState({ phase: "terms", reaccept: t.reaccept === true });
          return;
        }
        if (res.status === 402) {
          setState({ phase: "plan_required" });
          return;
        }
        if (channel === "stripe" && (res.status === 401 || res.status === 403)) {
          setState({ phase: "signin" });
          return;
        }
        if (!res.ok) {
          setState({ phase: "error", message: "Your chargebacks couldn't load. Try again in a moment." });
          return;
        }
        const body = (await res.json()) as { disputes: FightListItem[] };
        setState({ phase: "ready", disputes: body.disputes });
      } catch {
        if (!cancelled) {
          setState({ phase: "error", message: "Your chargebacks couldn't load. Try again in a moment." });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, reloadN]);

  if (state.phase === "terms") {
    // Only Shopify and Stripe reach this phase (the 428 check needs acceptTerms).
    return <TermsScreen channel={channel === "stripe" ? "stripe" : "shopify"} reaccept={state.reaccept} accept={api.acceptTerms!} onAccepted={() => { setState({ phase: "loading" }); setReloadN((n) => n + 1); }} />;
  }

  if (state.phase === "plan_required") {
    return <FightSoon basePath={basePath} />;
  }

  if (state.phase === "signin") {
    return <StripeSignIn />;
  }

  const open = state.phase === "ready" ? state.disputes.filter((d) => !d.submitted) : [];
  // A total only when one currency makes it one number.
  const oneCurrency = open.length > 0 && open.every((d) => d.currency === open[0].currency);
  const band = oneCurrency ? (
    <SkinBand
      label="At stake"
      amount={formatDisputeAmount(open.reduce((sum, d) => sum + d.amountMinor, 0), open[0].currency)}
      facts={[{ label: "Open", value: String(open.length) }]}
    />
  ) : undefined;

  return (
    <AppShell active="fight" title={RR_TIERS.premium.label} subtitle={SUBTITLE} basePath={basePath} reference band={band}>
      <section className="rr-panel">
        <div className="rr-cardh">
          <h3>{copy.listTitle}</h3>
        </div>
        <div className="rr-body">
          {state.phase === "loading" && <p>Reading your chargebacks…</p>}
          {state.phase === "error" && <p>{state.message}</p>}
          {state.phase === "ready" && state.disputes.length === 0 && <p>{copy.listEmpty}</p>}
          {state.phase === "ready" && state.disputes.length > 0 && (
            <ul className="rr-fight-list">
              {state.disputes.map((d) => {
                const due = formatDueDate(d.dueBy);
                return (
                  <li key={d.id} className="rr-fight-list-row">
                    <Link href={`${basePath}/fight/${d.id}`}>
                      {formatDisputeAmount(d.amountMinor, d.currency)} · {d.reasonCode}
                      {d.submitted
                        ? ` · ${copy.listSubmitted}`
                        : due
                          ? ` · ${copy.listDue(due)}`
                          : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </AppShell>
  );
}
