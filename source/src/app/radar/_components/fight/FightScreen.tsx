"use client";

import { useEffect, useState } from "react";
import { fightBrief } from "@/lib/marlo/sections";
import type { Gates } from "@/lib/marlo/items";
import { AppShell } from "../kit";
import { Brief } from "../StageAScreens";
import { FightSoon } from "../FightSoon";
import { firstDueLine } from "../stage-a";
import { StripeSignIn } from "../StripeBoot";
import { TermsScreen } from "../TermsScreen";
import { fightApi } from "./fight-api";
import { FightFlow } from "./FightFlow";
import { caseFromListItem, fightCases, type FightCaseView } from "./fight-cases";
import { authedFetch } from "./authed-fetch";
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import type { FightFixture } from "./fight-fixture";
import type { FightListItem } from "./FightList";
import type { FightChannelName } from "./fight-api-types";
import { notFightingLead } from "@/lib/ratio-radar/payments-core/verdict-copy";
import { fightIdFor } from "@/lib/ratio-radar/fight-ids";

type State =
  | { phase: "loading" }
  | { phase: "plan_required" }
  | { phase: "signin" }
  | { phase: "terms"; reaccept: boolean }
  | { phase: "error"; message: string }
  | { phase: "ready"; cases: FightCaseView[] };

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** The brief once a response has gone, in what is true on each platform. */
function doneLead(channel: FightChannelName, word: string, ref: string): string {
  if (channel === "shopify") return `${word} ${ref} is on the chargeback in Shopify.`;
  return `${word} ${ref} was sent to the bank.`;
}

/**
 * Fight, as v16 draws it (frozen 2026-11-13): the guided five steps for one
 * chargeback beside its summary. `/fight` opens the next one due; `/fight/[id]`
 * opens that one. Fixture mode reads the demo store (fight-fixture.ts) and
 * honours `?step=1..5` so a reviewer can open any step.
 */
/**
 * The line under a sent response (Stripe check 5, m5). "No other chargeback
 * is waiting" only when none is: the count is every other open chargeback
 * that still needs a response, the same rows Overview counts, not only the
 * ones worth fighting.
 */
export function afterSendLine(next: { ref: string; dueDate: string | null } | null, waiting: number): string {
  if (next) return `The next chargeback to fight is ${next.ref}, due ${next.dueDate ?? "soon"}.`;
  if (waiting === 0) return "No other chargeback is waiting for a response.";
  return `${waiting} other ${waiting === 1 ? "chargeback still needs" : "chargebacks still need"} a response. Decide shows what to do with ${waiting === 1 ? "it" : "them"}.`;
}

export function FightScreen({
  channel = "shopify",
  basePath = "/radar",
  disputeId,
  fixture,
  bundle,
}: {
  channel?: FightChannelName;
  basePath?: string;
  disputeId?: string;
  fixture?: FightFixture;
  /** The store's bundle where the host already holds it (WooCommerce's
   *  Screen). Shopify and Stripe read it here, from the dashboard read Decide
   *  uses, so live Fight shows the same evidence and average chance. */
  bundle?: ComputedBundle;
}) {
  const now = fixture?.asOf ? new Date(fixture.asOf) : new Date();
  const [state, setState] = useState<State>(() => (fixture ? { phase: "ready", cases: fixture.cases } : { phase: "loading" }));
  const [sent, setSent] = useState<Record<string, true>>({});
  const [startStep, setStartStep] = useState(1);
  // Held once a response goes, so the Sent step stays on the one just sent.
  const [pinned, setPinned] = useState<string | null>(null);
  // Marks set or cleared on this screen (item 8), over what the list read.
  const [holds, setHolds] = useState<Record<string, boolean>>({});
  // Bumped once the terms are accepted (item 9 S2), so the list is read again.
  const [reloadN, setReloadN] = useState(0);
  const orderWord = channel === "stripe" ? "Payment" : "Order";

  useEffect(() => {
    if (!fixture) return;
    const s = Number(new URLSearchParams(window.location.search).get("step"));
    if (s >= 1 && s <= 5) setStartStep(s);
  }, [fixture]);

  useEffect(() => {
    if (fixture) return;
    let cancelled = false;
    const api = fightApi(channel);
    (async () => {
      try {
        const res = await api.fetch(`${api.base}/list`);
        if (cancelled) return;
        if (res.status === 428 && api.acceptTerms) {
          const t = (await res.json().catch(() => ({}))) as { reaccept?: boolean };
          if (!cancelled) setState({ phase: "terms", reaccept: t.reaccept === true });
          return;
        }
        if (res.status === 402) return setState({ phase: "plan_required" });
        if (channel === "stripe" && (res.status === 401 || res.status === 403)) return setState({ phase: "signin" });
        if (!res.ok) return setState({ phase: "error", message: "Your chargebacks couldn't load. Try again in a moment." });
        const body = (await res.json()) as { disputes: FightListItem[] };
        const held = bundle ?? (await readBundle(channel));
        if (cancelled) return;
        // The figures name a chargeback by its stored id (a Shopify gid); the
        // Fight list and API by its Fight id (the number inside it). Matched on
        // the Fight id, and the case keeps it so every read and Place uses it.
        const known = new Map((held ? fightCases(held, channel) : []).map((c) => [fightIdFor(channel, c.id) ?? c.id, c]));
        const zone = held?.timeZone;
        const cases = body.disputes.filter((d) => !d.submitted).map((d): FightCaseView => {
            const held = known.get(d.id);
            return held ? { ...held, id: d.id, ...(held.id === d.id ? {} : { storedId: held.id }), ...(d.livemode === undefined ? {} : { livemode: d.livemode }), ...(d.hold === undefined ? {} : { hold: d.hold }) } : caseFromListItem(d, new Date(), zone);
          })
          .sort((a, b) => (Date.parse(a.dueBy ?? "") || Infinity) - (Date.parse(b.dueBy ?? "") || Infinity) || b.amountCents - a.amountCents);
        setState({ phase: "ready", cases });
      } catch {
        if (!cancelled) setState({ phase: "error", message: "Your chargebacks couldn't load. Try again in a moment." });
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, reloadN]);

  if (state.phase === "terms") {
    const accept = fightApi(channel).acceptTerms!;
    return <TermsScreen channel={channel === "stripe" ? "stripe" : "shopify"} reaccept={state.reaccept} accept={accept} onAccepted={() => { setState({ phase: "loading" }); setReloadN((n) => n + 1); }} />;
  }
  if (state.phase === "plan_required") return <FightSoon basePath={basePath} />;
  if (state.phase === "signin") return <StripeSignIn />;

  const cases = state.phase === "ready" ? state.cases : [];
  // Fight the ones worth fighting; with no verdict to hand (live), every open one.
  // One the merchant marked "don't file" is not one to fight (master PM ruling, 2026-11-24).
  const toFight = cases.filter((c) => (c.verdict == null || c.verdict === "Fight") && !sent[c.id] && !(holds[c.id] ?? c.hold === true));
  // The chargeback asked for, listed or not (Decide links an inquiry here):
  // never another one standing in under its URL.
  // Decide links a Shopify chargeback by its gid (StageAScreens fightHref);
  // live, it is opened by its Fight id. Fixture ids are the bundle's own.
  const wanted = disputeId && !fixture ? fightIdFor(channel, disputeId) ?? disputeId : disputeId;
  const asked = wanted && state.phase === "ready" && !cases.some((c) => c.id === wanted)
    ? caseFromListItem({ id: wanted, amountMinor: 0, currency: "USD", reasonCode: "", openedAt: null, dueBy: null, submitted: false }, now)
    : null;
  const sel = asked ?? cases.find((c) => c.id === (pinned ?? wanted)) ?? toFight[0] ?? cases[0] ?? null;
  const next = sel ? toFight.find((c) => c.id !== sel.id) ?? null : null;
  const isSent = sel ? !!sent[sel.id] || startStep === 5 : false;
  // The due part reads the same days left as the case cards (Build 1b finding 8).
  const due = firstDueLine(toFight);
  const count = `${plural(toFight.length, "to fight", "to fight")}${due ? ` · ${due}` : ""}`;
  // Marlo's gates (WooCommerce draws the ⓘ): every amount the store holds in US dollars, its time zone known.
  const held = bundle ? [...(bundle.disputes ?? []), ...(bundle.openDisputes ?? [])] : null;
  const gates: Gates = { usd: held != null && held.every((d) => d.currency.toUpperCase() === "USD"), zone: sel?.timeZone !== undefined };
  const briefExplain = (state: "sent" | "notFight" | "fight") => ({
    section: "fight-brief" as const,
    items: () => fightBrief({ figures: sel?.fromFigures === true, state, ref: sel?.ref ?? "" }),
  });

  return (
    <AppShell channel={channel} connected active="fight" title="Fight" basePath={basePath} monthScope={fixture?.scope}
      modeLabel={modeLabel(sel)}
      actions={state.phase === "ready" ? <span className="rep-period" data-testid="fight-count">{count}</span> : undefined}>
      <div className="s16" data-testid="stage-a-fight">
        {state.phase === "loading" ? <p className="s16-plain0">Reading your chargebacks…</p> : null}
        {state.phase === "error" ? <p className="s16-plain0">{state.message}</p> : null}
        {state.phase === "ready" && !sel ? <Brief lead="No open chargebacks need a response." /> : null}
        {sel ? (
          <>
            {isSent
              ? <Brief lead={doneLead(channel, orderWord, sel.ref)} rest={afterSendLine(next, cases.filter((c) => c.id !== sel.id && !sent[c.id]).length)} explain={briefExplain("sent")} />
              : sel.verdict && sel.verdict !== "Fight"
                ? <Brief lead={notFightingLead(sel.verdict, sel.ref, sel.amountCents)} rest={sel.blocked ?? "You can still send a response if you hold strong evidence."} explain={briefExplain("notFight")} />
                : <Brief lead={`${orderWord} ${sel.ref}.`} rest="Follow the steps below." urgent={false} explain={briefExplain("fight")} />}
            <FightFlow
              key={`${sel.id}-${startStep}`}
              c={sel}
              channel={channel}
              orderWord={orderWord}
              next={next}
              basePath={basePath}
              now={now}
              startStep={startStep}
              fixture={fixture ? { questions: fixture.questions[sel.id] ?? [], answers: demoAnswers(fixture.questions[sel.id] ?? [], startStep) } : undefined}
              onSent={(id) => { setPinned(id); setSent((cur) => ({ ...cur, [id]: true })); }}
              onHoldChange={(id, h) => { setPinned(id); setHolds((cur) => ({ ...cur, [id]: h })); }}
              gates={gates}
            />
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

/** The store's bundle from the dashboard read Decide uses; null when it
 *  cannot be read (Fight then shows each chargeback without chance). */
/** The header's mode, from the chargeback on screen: never "Live" on a test one, nothing when unknown. */
function modeLabel(c: FightCaseView | null): string | null {
  if (c?.livemode === false) return "Test mode";
  if (c?.livemode === true) return "Live";
  return null;
}

async function readBundle(channel: FightChannelName): Promise<ComputedBundle | null> {
  if (channel === "woo") return null;
  try {
    const res = channel === "stripe"
      ? await fetch("/radar/api/workspace/dashboard", { credentials: "include" })
      : await authedFetch("/radar/api/dashboard");
    if (!res.ok) return null;
    return ((await res.json()) as { bundle?: ComputedBundle }).bundle ?? null;
  } catch {
    return null;
  }
}

/** v16's demo answers for a still opened on a later step: Yes, No, Yes. */
function demoAnswers(qs: Array<{ id: string }>, step: number): Record<string, string> {
  if (step < 3) return {};
  if (step === 3) return qs[0] ? { [qs[0].id]: "yes" } : {};
  return Object.fromEntries(qs.map((q, i) => [q.id, i === 1 ? "no" : "yes"]));
}
