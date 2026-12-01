"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { answerBody, buildBody, businessFactBody, disputeUrl, holdBody } from "@/lib/ratio-radar/fight/contract";
import type { ClientQuestion, ClientSession } from "@/app/radar/api/fight/_lib/session";
import type { Answer } from "@/lib/atlas/types";
import { Brush } from "../StageAScreens";
import { trackerSteps } from "../stage-a";
import { fightApi } from "./fight-api";
import { authedFetch } from "./authed-fetch";
import type { EvidenceElement, EvidenceReadiness } from "@/lib/ratio-radar/payments-core/evidence-readiness";
import { fightCopy } from "./fight-copy";
import { QuestionField } from "./QuestionField";
import { businessFacts, businessQuestions, isBusinessQuestion } from "./business-questions";
import { ResultPanel, type FightProgress, type ResultState } from "./ResultPanel";
import { answerFills, answerHelps, fightEvidence, fightSteps, fightMeter, includedLines, QUESTION_FILLS, sentLine, whatHappened } from "./fight-flow";
import { isPastDue } from "./fight-screen";
import type { FightCaseView, FightQuestion } from "./fight-cases";
import type { FightChannelName } from "./fight-api-types";
import { evidenceMark, isTooSmall } from "@/lib/ratio-radar/payments-core/verdict-copy";
import { blockedSentence, PLATFORM_NAME } from "@/lib/ratio-radar/payments-core/fight-blocked";
import { fightSide, fightStake, fightStep, type FightStepFacts, type Row } from "@/lib/marlo/sections";
import type { Gates } from "@/lib/marlo/items";
import { ExplainButton } from "../explain-sections";
import { ExplainSlot } from "../marlo-card";
import { marloTime } from "@/lib/marlo/time";
import { AI_ORDER_QUESTION_ID, AI_ORDER_QUESTION_TEXT, type AiOrderState } from "@/lib/ratio-radar/fight/ai-order";

/** Results that recorded no response and can come out differently on a second try, so Prepare is offered again.
 *  "gone" and "invalid" are left out: the chargeback is deleted, or the same build fails the same way. */
const RETRYABLE: ReadonlySet<string> = new Set(["stale", "missing_dispute"]);

const USD2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd = (cents: number) => USD2.format(cents / 100);
/** A Fight case as Marlo's cards read it: the strings Fight prints for it. After sending, the side card shows no days left. */
function marloRow(c: FightCaseView, sent: boolean): Row {
  return {
    amount: usd(c.amountCents), amountCents: c.amountCents, reason: c.reason, network: c.network, ref: c.ref,
    inquiry: c.reason === "Inquiry", date: c.dueDate, dueBy: c.dueBy, daysLabel: sent ? null : c.daysLabel,
    time: marloTime(c.dueBy, c.timeZone), verdict: c.verdict, blocked: c.blocked != null, unchecked: false,
  };
}
// One platform name for the not-ready line and the blocked sentence.
const PLATFORM: Record<FightChannelName, string> = PLATFORM_NAME;
const TICK = <svg className="s16-tk" viewBox="0 0 24 24" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

/** Where the response goes, said only where it is true today (Shopify submit
 *  is held: a placed response is sent by Shopify on the due date; Stripe and
 *  WooCommerce send now, founder 2026-11-14 for Stripe). */
export function finishCopy(channel: FightChannelName, o: { sentAt: string | null; dueDate: string | null; timeZone?: string }): { big: string; sub: string } {
  const result = "The result will show here when the bank decides.";
  if (channel !== "shopify") return { big: o.sentAt ? sentLine(o.sentAt, o.timeZone) : "Sent to the bank.", sub: result };
  return { big: "Your response is on the chargeback in Shopify.", sub: `${o.dueDate ? `Shopify sends it to the bank by ${o.dueDate}. ` : ""}${result}` };
}

/** Step 4's one action, per platform, in the words the live panel uses. */
export function sendLabel(channel: FightChannelName): string {
  return channel === "shopify" ? fightCopy("shopify").placeButton : "Send";
}

export function sendNote(channel: FightChannelName): string {
  if (channel === "woo") return "This goes to the bank through WooCommerce.";
  if (channel === "shopify") return "This goes on the chargeback in Shopify, and Shopify sends it to the bank.";
  return "This goes to the bank through Stripe.";
}

/**
 * The link prefix the page itself was opened under (Stripe check 5, m7). The
 * app host serves /app/* and rewrites it to /radar/app/*, so a link written
 * as /radar/app/decide moved the merchant to a different-looking address.
 */
export function visiblePrefix(basePath: string, pathname: string): string {
  // Only a page actually served under the short prefix keeps it: the
  // predispute host rewrites /app/* to /radar/app/*, and no other prefix is.
  const short = basePath.startsWith("/radar/") ? basePath.slice("/radar".length) : null;
  if (short && (pathname === short || pathname.startsWith(`${short}/`))) return short;
  return basePath;
}

function browserZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""; } catch { return ""; }
}

/**
 * Why Prepare can't run yet, in the merchant's words, or null when it can.
 * Step 4 never shows a disabled Prepare without one of these (2026-11-15).
 */
export function notReady(session: ClientSession | null, asking: ClientQuestion[], platform: string, dueDate: string | null): string | null {
  if (!session) return "Getting this chargeback ready…";
  if (session.blocked.length > 0) {
    return `We can’t read this chargeback’s reason code from ${platform} yet, so we can’t prepare a response. Respond in ${platform}${dueDate ? ` before ${dueDate}` : ""}.`;
  }
  if (session.ready) return null;
  const open = asking.filter((q) => !q.answered && !q.optional).length;
  if (open === 0) return "Some answers changed what we need to ask. Go back to the questions, then prepare your response.";
  return `Answer the ${open} ${open === 1 ? "question" : "questions"} still open, then prepare your response.`;
}

/** The AI-shopping-assistant question's state from a server body: absent unless it is asked. */
function aiOrderOf(raw: unknown): AiOrderState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const a = (raw as { answer?: unknown }).answer;
  return { answer: a === "yes" || a === "no" ? a : null };
}

const twoChoice = (q: ClientQuestion) => q.shape === "choice" && (q.choices?.length ?? 0) === 2 && !q.choices!.some((c) => c.needs?.length || c.fields?.length);

/**
 * The guided Fight (v16, frozen 2026-11-13): what happened, what we found,
 * one question at a time, your response, sent. The at-stake card's meter
 * counts what the bank looks for and moves as the merchant answers. Live, the
 * questions and every action are the existing Fight API's (answer, build, and
 * the response panel's place, download or send). In fixture mode the
 * questions are v16's and nothing leaves the page.
 */
export function FightFlow({ c, channel, orderWord, next, basePath, now, fixture, startStep = 1, onSent, onHoldChange, gates = { usd: false, zone: false } }: {
  c: FightCaseView;
  channel: FightChannelName;
  orderWord: "Order" | "Payment";
  next: FightCaseView | null;
  basePath: string;
  now: Date;
  fixture?: { questions: FightQuestion[]; answers?: Record<string, string> };
  startStep?: number;
  /** At is the server's send time, or null when it gave none (WooCommerce). */
  onSent?: (id: string, at: string | null) => void;
  /** The don't-file mark was saved (item 8): the screen recounts what is left to fight. */
  onHoldChange?: (id: string, hold: boolean) => void;
  /** Marlo's gates (WooCommerce draws the ⓘ; elsewhere nothing). */
  gates?: Gates;
}) {
  const [step, setStep] = useState(Math.min(5, Math.max(1, startStep)));
  const [qi, setQi] = useState(0);
  const [session, setSession] = useState<ClientSession | null>(fixture ? { blocked: [], missingBusiness: [], questions: fixture.questions, ready: true } : null);
  const [picked, setPicked] = useState<Record<string, string>>(fixture?.answers ?? {});
  const [letter, setLetter] = useState<ResultState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState<string | null>(startStep >= 5 ? now.toISOString() : null);
  const [held, setHeld] = useState(false);
  // The merchant's "don't file" mark (item 8): undefined until the dispute
  // read says whether it is set, and then the control is not drawn at all.
  const [hold, setHold] = useState<boolean | undefined>(undefined);
  const [holdBusy, setHoldBusy] = useState(false);
  const [holdError, setHoldError] = useState(false);
  // Item 8: Decide says to accept, so automatic filing leaves it alone.
  const [decideAccept, setDecideAccept] = useState(false);
  const [decideRefund, setDecideRefund] = useState(false);
  // Shopify sends a placed response on the due date, so for this card a
  // placed chargeback is as good as sent: no "won't be sent" line, no mark.
  const [placed, setPlaced] = useState(false);
  // The business facts missing when the chargeback first loaded. Kept, so the
  // step 3 list does not shift as each one is saved.
  const [bizAsked, setBizAsked] = useState<string[]>([]);
  // An answer saved since the last Prepare: a refused or held response may be
  // prepared again (2026-11-15; the server allows a rebuild after a refusal).
  const [changed, setChanged] = useState(false);
  // Today's send check on a response an earlier build held (Stripe check 5,
  // m1): undefined when none was held, null when the check could not run.
  const [recheck, setRecheck] = useState<{ blockers: string[] } | null | undefined>(undefined);
  // Item 16 step 3: the optional AI-shopping-assistant question, present only
  // when the dispute read asks it. Its upload slot opens on a yes the server saved.
  const [aiOrder, setAiOrder] = useState<AiOrderState | undefined>(undefined);
  const [prefix, setPrefix] = useState(basePath);
  useEffect(() => {
    if (typeof window !== "undefined") setPrefix(visiblePrefix(basePath, window.location.pathname));
  }, [basePath]);
  // The bundle carries evidence for the chargebacks its sync read; any other
  // is read here, from the same per-chargeback read Decide uses.
  const [readEvidence, setReadEvidence] = useState<EvidenceElement[] | null>(null);
  const copy = fightCopy(channel);
  const api = { get base() { return fightApi(channel).base; }, fetch: (u: string, i?: RequestInit) => fightApi(channel).fetch(u, i) };

  useEffect(() => {
    if (fixture) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.fetch(disputeUrl(api.base, c.id));
        const body = await res.json();
        if (cancelled || !res.ok) { if (!cancelled) setError("This chargeback couldn't load. Try again in a moment."); return; }
        if (body.state === "submitted") { setStep(5); setSentAt(null); return; }
        // The screen counts this mark too, even when the list could not read it.
        if (typeof body.hold === "boolean") { setHold(body.hold); onHoldChange?.(c.id, body.hold); }
        setDecideAccept(body.decideAccept === true);
        setDecideRefund(body.decideRefund === true);
        setPlaced(body.placed === true);
        if (body.recheck !== undefined) setRecheck(body.recheck as { blockers: string[] } | null);
        const ai = aiOrderOf(body.aiOrder);
        setAiOrder(ai);
        if (ai?.answer) setPicked((cur) => ({ [AI_ORDER_QUESTION_ID]: ai.answer!, ...cur }));
        if (body.session) {
          setSession(body.session as ClientSession);
          // A question reopens on what was saved (Stripe check 5, m6).
          // Only an answer the server still counts: one that no longer fits
          // reopens as open (Stripe final check 8, M1).
          const savedChoices = Object.fromEntries(((body.session as ClientSession).questions ?? [])
            .filter((q) => q.answered && q.saved?.choice).map((q) => [q.id, q.saved!.choice!]));
          setPicked((cur) => ({ ...savedChoices, ...cur }));
          setBizAsked((body.session as ClientSession).missingBusiness ?? []);
        }
        if (body.letter) {
          setLetter(body.letter as ResultState);
          // A response already prepared (or held) opens on the response, never
          // back at step 1 as if nothing had happened (Stripe check 4).
          setStep((s) => (s === 1 ? 4 : s));
        }
      } catch {
        if (!cancelled) setError("This chargeback couldn't load. Try again in a moment.");
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id]);

  useEffect(() => {
    if (fixture || c.evidence.length > 0 || channel === "woo") return;
    let cancelled = false;
    const url = `/radar/api/${channel === "stripe" ? "workspace/" : ""}dispute-evidence?disputeId=${encodeURIComponent(c.storedId ?? c.id)}`;
    (async () => {
      try {
        const res = channel === "stripe" ? await fetch(url, { credentials: "include" }) : await authedFetch(url);
        if (!res.ok) return;
        const body = (await res.json()) as { readiness?: EvidenceReadiness };
        if (!cancelled && body.readiness) setReadEvidence(body.readiness.elements);
      } catch {
        // No evidence read: the list shows what the questions cover.
      }
    })();
    return () => { cancelled = true; };
  }, [c.id, c.evidence.length, channel, fixture]);

  const questions = session?.questions ?? [];
  // Step 3 asks the missing business facts first, then the chargeback's own
  // questions. Only the chargeback's questions count toward the bank's list.
  const bizQuestions = businessQuestions(bizAsked, session?.missingBusiness ?? []);
  // The AI-shopping-assistant question comes last, optional, and is not one
  // of the chargeback's own: it never counts toward the bank's list.
  const aiQuestion: ClientQuestion[] = aiOrder
    ? [{ id: AI_ORDER_QUESTION_ID, text: AI_ORDER_QUESTION_TEXT, shape: "choice", choices: [{ id: "yes", label: "Yes" }, { id: "no", label: "No" }], optional: true, answered: aiOrder.answer !== null }]
    : [];
  const asking: ClientQuestion[] = [...bizQuestions, ...questions, ...aiQuestion];
  // Live, the server says what is answered: a tap that was refused, or an
  // answer a later change made no longer fit, is still open (Stripe final
  // check 8, M1). The fixture has no server, so a tap counts there.
  const answeredIds = new Set([...questions.filter((q) => q.answered).map((q) => q.id), ...(fixture ? Object.keys(picked).filter((id) => !isBusinessQuestion(id)) : [])]);
  const answered = questions.filter((q) => answeredIds.has(q.id)).length;
  // A "No" is an answer, but it gives the bank nothing it looks for.
  const helps = (q: ClientQuestion) => answeredIds.has(q.id) && answerHelps(q, picked[q.id]);
  const helped = questions.filter(helps).length;
  const rows = useMemo(() => fightEvidence(c.evidence.length > 0 ? c.evidence : readEvidence ?? [], { channel, deliveredAt: c.deliveredAt }), [c, channel, readEvidence]);
  // A question that covers an evidence row (fixture mode, v16) fills that row
  // when answered yes; the list then shows evidence only, not the questions.
  const covers = new Map((questions as FightQuestion[]).filter((q) => q.covers).map((q) => [q.covers!, q]));
  const coverMode = covers.size > 0;
  const fromAnswer = (r: { id: string; state: string }) => {
    const q = r.state === "missing" ? covers.get(r.id) : undefined;
    if (q) return helps(q) ? "yes" : answeredIds.has(q.id) ? "no" : "open";
    // Live: an answered question that fills this row (the shipment question
    // gives the tracking number) shows it as from the answer, not missing.
    if (!coverMode && r.state === "missing" && questions.some((lq) => (QUESTION_FILLS[lq.id] ?? []).includes(r.id) && answeredIds.has(lq.id) && answerFills(picked[lq.id]))) return "yes";
    return null;
  };
  const meter = coverMode
    ? { got: rows.filter((r) => r.state === "found" || fromAnswer(r) === "yes").length, total: rows.length }
    : fightMeter(rows, { asked: questions.length, answered: helped });
  const sent = step === 5;
  const late = !sent && c.urgent;

  async function answer(q: ClientQuestion, a: Answer, label?: string) {
    if (isBusinessQuestion(q.id)) return saveBusiness(q, a);
    if (q.id === AI_ORDER_QUESTION_ID) return saveAiOrder(a, label);
    if (label) setPicked((cur) => ({ ...cur, [q.id]: label }));
    if (fixture) return;
    try {
      const res = await api.fetch(`${api.base}/answer`, { method: "POST", body: JSON.stringify(answerBody({ disputeId: c.id, questionId: q.id, answer: a })) });
      if (!res.ok) {
        // A refusal the merchant can fix says what to fix (Stripe check 5, m4).
        const refused = res.status === 422 ? ((await res.json().catch(() => null)) as { message?: unknown } | null) : null;
        setError(typeof refused?.message === "string" ? refused.message : copy.saveFailed);
        return;
      }
      const next = (await res.json()) as ClientSession & { aiOrder?: AiOrderState };
      setSession(next);
      // The answer may have decided whether the AI question is asked (an
      // umbrella code's claim question): follow what the server says, so a
      // slot never outlives the question it belongs to.
      setAiOrder(aiOrderOf(next.aiOrder));
      setChanged(true);
      staleLetter();
      setError(null);
    } catch {
      setError(copy.saveFailed);
    }
  }

  /** Item 16 step 3. Changes no word of the response, so nothing is made stale;
   *  the slot follows only what the server says it saved. */
  async function saveAiOrder(a: Answer, label?: string) {
    if (label) setPicked((cur) => ({ ...cur, [AI_ORDER_QUESTION_ID]: label }));
    if (fixture) return;
    try {
      const res = await api.fetch(`${api.base}/answer`, { method: "POST", body: JSON.stringify(answerBody({ disputeId: c.id, questionId: AI_ORDER_QUESTION_ID, answer: a })) });
      const body = res.ok ? ((await res.json().catch(() => null)) as { aiOrder?: AiOrderState } | null) : null;
      const saved = body?.aiOrder?.answer;
      if (saved !== "yes" && saved !== "no") {
        setAiOrder((cur) => (cur ? { answer: null } : cur));
        setPicked((cur) => { const next = { ...cur }; delete next[AI_ORDER_QUESTION_ID]; return next; });
        setError(copy.saveFailed);
        return;
      }
      setAiOrder({ answer: saved });
      setError(null);
    } catch {
      setAiOrder((cur) => (cur ? { answer: null } : cur));
      setPicked((cur) => { const next = { ...cur }; delete next[AI_ORDER_QUESTION_ID]; return next; });
      setError(copy.saveFailed);
    }
  }

  /** Sets or clears the don't-file mark; on any failure the screen keeps what it showed. */
  async function saveHold(want: boolean) {
    if (holdBusy) return;
    setHoldBusy(true);
    setHoldError(false);
    try {
      const res = await api.fetch(`${api.base}/dispute`, { method: "POST", body: JSON.stringify(holdBody({ disputeId: c.id, hold: want })) });
      const saved = res.ok ? ((await res.json()) as { hold?: unknown }).hold : undefined;
      if (typeof saved === "boolean") { setHold(saved); onHoldChange?.(c.id, saved); }
      else setHoldError(true);
    } catch {
      setHoldError(true);
    } finally {
      setHoldBusy(false);
    }
  }

  /** A response built before this save is out of date: offer Prepare, not
   *  Send. The build compares the answers and hands back the same response
   *  when nothing changed (as FightDispute does). */
  function staleLetter() {
    setLetter((cur) => (cur?.state === "letter" && !cur.updatePending ? { ...cur, answersChanged: true, canRebuild: true } : cur));
  }

  async function saveBusiness(q: ClientQuestion, a: Answer) {
    const save = businessFacts(q.id, a);
    if (!save.ok) { setError(save.message); return; }
    try {
      let next: ClientSession | null = null;
      for (const f of save.facts) {
        const res = await api.fetch(`${api.base}/business-fact`, { method: "POST", body: JSON.stringify(businessFactBody({ disputeId: c.id, field: f.field, value: f.value })) });
        if (!res.ok) { setError(copy.saveFailed); return; }
        next = (await res.json()) as ClientSession;
      }
      if (next) setSession(next);
      setChanged(true);
      setError(null);
    } catch {
      setError(copy.saveFailed);
    }
  }

  async function build() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.fetch(`${api.base}/build`, { method: "POST", body: JSON.stringify(buildBody(c.id)) });
      if (!res.ok) throw new Error(String(res.status));
      const built = (await res.json()) as ResultState;
      // A rebuild the network check held comes back as the old response,
      // still marked changed (build-letter.ts; classifyBuild calls it held).
      // It was not sent and must not be: say so, never loop on Prepare.
      setLetter(built.state === "letter" && built.answersChanged ? { state: "rejected" } : built);
      setChanged(false);
      setHeld(false);
      setRecheck(undefined);
    } catch {
      setError(copy.buildFailed);
    } finally {
      setBusy(false);
    }
  }

  /** Step 5. The date is the server's send time (review fix 2026-11-14):
   *  never the browser's clock, which can be wrong. Woo's plugin gives no
   *  time, so step 5 shows no date there. Fixture mode has no server and
   *  uses the demo's own clock. */
  function finish(at: string | null) {
    setSentAt(at);
    setStep(5);
    onSent?.(c.id, at);
  }

  const onProgress = (p: FightProgress, serverAt?: string) => {
    if (p === "held") setHeld(true);
    else finish(serverAt ?? null);
  };

  const back = () => {
    if (step === 3 && qi > 0) setQi(qi - 1);
    else if (step === 4 && asking.length > 0) { setStep(3); setQi(asking.length - 1); }
    else if (step === 4) setStep(2);
    else setStep(step - 1);
  };
  const forward = () => {
    if (step === 2 && asking.length === 0) setStep(4);
    else if (step === 3 && qi < asking.length - 1) setQi(qi + 1);
    else setStep(step + 1);
  };

  let body: React.ReactNode;
  let nav: React.ReactNode;
  // What the step shows, for Marlo's step card (each value is what this step printed).
  const stepFacts: FightStepFacts = {
    figures: c.fromFigures === true, step, stepName: fightSteps(channel)[step - 1],
    deadline: step === 1 && c.dueDate ? { date: c.dueDate, time: marloTime(c.dueBy, c.timeZone), daysLabel: c.daysLabel ?? "", amount: usd(c.amountCents), inquiry: c.reason === "Inquiry" } : null,
    question: null, answers: null, responseList: false, notReady: null, blocked: false, panel: false,
  };
  if (step === 1) {
    body = (
      <>
        <div className="s16-fbig">{whatHappened(c.reason)}</div>
        {c.dueDate ? <div className="s16-frow"><span>Respond by {c.dueDate}</span><b className={late ? "s16-late" : undefined}>{c.daysLabel}</b></div> : null}
        <p className="s16-plain">
          {c.dueDate
            ? c.reason === "Inquiry"
              ? `If you do nothing by ${c.dueDate}, this can turn into a full chargeback.`
              : `If you do nothing by ${c.dueDate}, the customer keeps the ${c.amountCents > 0 ? usd(c.amountCents) : "money"}.`
            : `If you do nothing, the customer keeps the ${c.amountCents > 0 ? usd(c.amountCents) : "money"}.`}
        </p>
      </>
    );
    nav = <button type="button" className="s16-pri s16-wide" onClick={() => setStep(2)}>Start</button>;
  } else if (step === 2) {
    const found = rows.filter((r) => r.state === "found");
    body = (
      <>
        <div className="s16-fbig">We found this in your {channel === "stripe" ? "Stripe account" : "store"}.</div>
        {found.length > 0
          ? <ul className="s16-tl2">{found.map((r) => <li key={r.id}>{TICK}{r.label}</li>)}</ul>
          : <p className="s16-plain0">Nothing yet that the bank looks for on this chargeback.</p>}
        <p className="s16-plain">You don’t need to do anything here.{asking.length > 0 ? " We’ll ask you about the rest next." : ""}</p>
      </>
    );
    nav = <button type="button" className="s16-pri s16-wide" onClick={forward}>Next</button>;
  } else if (step === 3 && asking[qi]) {
    const q = asking[qi];
    const biz = isBusinessQuestion(q.id);
    stepFacts.question = { i: String(qi + 1), m: String(asking.length) };
    body = (
      <>
        <div className="s16-qn">Question {qi + 1} of {asking.length}</div>
        {twoChoice(q) ? (
          <>
            <div className="s16-fbig">{q.text}</div>
            <div className="s16-yn">
              {q.choices!.map((ch) => (
                <button type="button" key={ch.id} aria-pressed={picked[q.id] === ch.id} className={picked[q.id] === ch.id ? "is-on" : undefined}
                  onClick={() => answer(q, { choice: ch.id }, ch.id)}>{ch.label}</button>
              ))}
            </div>
          </>
        ) : (
          <QuestionField key={q.id} question={q} initial={q.id === "business:timeZone" ? { timeZone: browserZone() } : undefined} onSave={(a) => answer(q, a, a.choice ?? (Array.isArray(a.ticks) && a.ticks.length === 0 ? "none" : "saved"))} />
        )}
        {q.id === AI_ORDER_QUESTION_ID ? null : <p className="s16-plain0">{biz ? "The bank needs this to know who is answering the chargeback. We ask it once." : "Each answer covers something the bank looks for on this kind of chargeback."}</p>}
      </>
    );
    nav = <button type="button" className="s16-pri s16-wide" onClick={forward}>Next</button>;
  } else if (step === 3 || step === 4) {
    const lines = includedLines(orderWord, rows, answered, 0);
    // Stripe and Woo send here (v16): WooSend carries the line and the Send.
    // A response built from earlier answers is prepared again, never sent:
    // the server says so after a reload (canRebuild), and a save here says so
    // at once (Stripe final check 8, M1).
    // canRebuild alone is not enough: the server also sets it when a newer
    // version was held but the answers match this one, which is then current.
    const rebuild = !fixture && letter?.state === "letter" && letter.answersChanged && letter.canRebuild && !letter.updatePending;
    const sendsHere = !fixture && letter?.state === "letter" && !rebuild && channel !== "shopify";
    // An old hold re-checked today: either it can be prepared again, or what
    // is missing is said in the words every screen uses.
    const oldHold = letter?.state === "rejected" && !held && recheck != null;
    const recheckClear = oldHold && recheck!.blockers.length === 0;
    const recheckBlocked = oldHold && recheck!.blockers.length > 0 ? blockedSentence(recheck!.blockers, channel) : null;
    const blockedLine = c.blocked ?? recheckBlocked;
    stepFacts.responseList = true;
    stepFacts.answers = answered > 0 ? String(answered) : null;
    stepFacts.blocked = blockedLine != null;
    stepFacts.panel = !fixture && letter != null && !oldHold && !rebuild;
    body = (
      <>
        <div className="s16-fbig">Your response</div>
        <p className="s16-plain0">{sendNote(channel)}</p>
        <ul className="s16-tl2" data-testid="fight-included">{lines.map((t) => <li key={t}>{TICK}{t}</li>)}</ul>
        {blockedLine ? <p className="s16-plain" data-testid="fight-blocked">{blockedLine}</p> : null}
        {held && answered < questions.length ? <p className="s16-plain">This response needs more from you before it can go. Answer the questions above, then prepare it again.</p> : null}
        {rebuild ? <p className="s16-plain" data-testid="fight-answers-changed">{copy.answersChanged}</p> : null}
        {!fixture && letter && !oldHold && !rebuild ? (
          <div className="s16-panel">
            <ResultPanel result={letter} disputeId={c.id} dueBy={c.dueBy} channel={channel} onProgress={onProgress} pastDue={isPastDue(c.dueBy, now)} openQuestions={answered < questions.length} downloadFilled={false} flow aiOrderExhibit={aiOrder?.answer === "yes"} />
          </div>
        ) : null}
        {sendsHere ? null : <p className="s16-plain">You can’t change it after sending.</p>}
      </>
    );
    // A refused or held response can be prepared again once an answer changes.
    // A build the server could not record (the chargeback changed under it,
    // or a fact went missing) is always tried again (Stripe check 6).
    const retry = letter != null && RETRYABLE.has(letter.state);
    const canPrepare = !letter || retry || rebuild || ((letter.state === "rejected" || held) && (changed || recheckClear));
    const why = canPrepare && !busy ? notReady(session, asking, PLATFORM[channel], c.dueDate) : null;
    const openCount = asking.filter((q) => !q.answered && !q.optional).length;
    // A direct way back to the first question still open (Build 1b, finding 7).
    const firstOpen = asking.findIndex((q) => !q.answered && !q.optional);
    const shownWhy = !fixture && !(c.blocked && !letter) && canPrepare ? why : null;
    stepFacts.notReady = shownWhy == null ? null : session && session.blocked.length === 0 && !session.ready && openCount > 0 ? { open: openCount } : "other";
    nav = fixture
      ? <button type="button" className="s16-pri s16-wide" onClick={() => finish(now.toISOString())}>{sendLabel(channel)}</button>
      : c.blocked && !letter
        // No response could carry what the network asks for: no Prepare that
        // would only be held. The list is where it can be accepted.
        ? <Link className="s16-sec s16-wide" href={`${prefix}/decide`}>Back to all chargebacks</Link>
      : !canPrepare
        ? (letter?.state === "rejected" || held)
          // Held with nothing left to answer: the next step is the list, where
          // the merchant can accept it (Stripe check 4).
          ? <Link className="s16-sec s16-wide" href={`${prefix}/decide`}>Back to all chargebacks</Link>
          : null
        : (
          <>
            {why ? <p className="s16-plain0" data-testid="fight-not-ready">{why}</p> : null}
            {why && firstOpen >= 0 ? <button type="button" className="s16-textlink" onClick={() => { setStep(3); setQi(firstOpen); }}>Go to question {firstOpen + 1}</button> : null}
            <button type="button" className="s16-pri s16-wide" onClick={build} disabled={busy || why !== null}>{busy ? "Preparing your response…" : "Prepare my response"}</button>
          </>
        );
  } else {
    const done = finishCopy(channel, { sentAt, dueDate: c.dueDate, timeZone: c.timeZone });
    body = (
      <>
        <div className="s16-sent"><div className="s16-dotb" aria-hidden /><div className="s16-fbig" data-testid="fight-sent">{done.big}</div><Brush /></div>
        <p className="s16-plain0">{done.sub}</p>
      </>
    );
    nav = (
      <>
        {next ? <Link className="s16-pri s16-wide" href={`${prefix}/fight/${encodeURIComponent(next.id)}`}>Fight {next.ref} next</Link> : null}
        <Link className="s16-sec s16-wide" href={`${prefix}/decide`}>Back to all chargebacks</Link>
      </>
    );
  }

  // Shopify sends a placed response on the due date (submit held), so it has not gone yet.
  const shopifyHeld = channel === "shopify";
  const steps = trackerSteps({ openedAt: c.openedAt, dueBy: c.dueBy, respondedAt: shopifyHeld ? null : sentAt, responded: sent && !shopifyHeld, outcome: null, decidedAt: null }, now, c.timeZone);
  return (
    <div className="s16-dec" data-testid="fight-flow" data-step={step}>
      <section className="s16-card s16-fmain" data-testid="fight-main">
        <div className="s16-flead">
          <div className="s16-lab">At stake on {orderWord.toLowerCase()} {c.ref}{c.amountCents > 0 ? ` · ${c.reason}` : ""}<ExplainButton section="fight-stake" title={`At stake on ${orderWord.toLowerCase()} ${c.ref}`} /></div>
          {c.amountCents > 0 ? <><div className="s16-big" data-testid="fight-stake">{usd(c.amountCents)}</div><Brush /></> : null}
          {meter.total > 0 ? (
            <>
              <div className="s16-meter" aria-hidden>{Array.from({ length: meter.total }, (_, i) => <i key={i} className={i < meter.got ? "is-on" : undefined} />)}</div>
              <div className="s16-mlab" data-testid="fight-meter"><b>{meter.got} of {meter.total}</b> things the bank looks for{!sent && meter.got < meter.total ? ". Your answers can add the rest." : "."}</div>
            </>
          ) : null}
        </div>
        <ExplainSlot section="fight-stake" items={() => fightStake(gates, { figures: c.fromFigures === true, ref: c.ref, amount: c.amountCents > 0 ? usd(c.amountCents) : null, reason: c.amountCents > 0 ? c.reason : null, meter: meter.total > 0 })} />
        <div className="s16-prog"><span>Step {step} of 5</span><span>{fightSteps(channel)[step - 1]}</span><ExplainButton section="fight-step" title={`step ${step} of 5`} /></div>
        <ExplainSlot section="fight-step" items={() => fightStep(gates, stepFacts)} />
        <div className="s16-fw">
          {step > 1 && step < 5 ? <button type="button" className="s16-bk" onClick={back}>← Back</button> : <span className="s16-bk" />}
          <div className="s16-fbody" key={`${step}-${qi}`}>{body}</div>
          {error ? <p className="s16-plain s16-red" role="alert">{error}</p> : null}
          <div className="s16-fnav">{nav}</div>
        </div>
      </section>

      <section className="s16-card" data-testid="fight-side">
        <div className="s16-ch">
          <div><h2 className="s16-ct">{orderWord} {c.ref}<ExplainButton section="fight-side" title={`${orderWord} ${c.ref}`} /></h2><div className="s16-ss">{[c.reason, c.network].filter(Boolean).join(" · ")}</div></div>
          <span className={`s16-dleft${late ? " is-red" : ""}`}>{sent && !shopifyHeld ? "Waiting for the bank" : c.daysLabel ?? ""}</span>
        </div>
        <ExplainSlot section="fight-side" items={() => fightSide(gates, marloRow(c, sent && !shopifyHeld), { figures: c.fromFigures === true, chance: c.chance != null, evidence: rows.length + (coverMode ? 0 : questions.length) > 0 })} />
        <div className="s16-dl">
          <div><div className="s16-kl">Amount</div><div className="s16-v">{usd(c.amountCents)}</div></div>
          <div><div className="s16-kl">Respond by</div><div className={`s16-v${late ? " s16-late" : ""}`}>{c.dueDate ?? "Not given"}</div></div>
          {c.chance != null ? <div><div className="s16-kl">Average chance for this type</div><div className="s16-v">{Math.round(c.chance * 100)}%</div></div> : null}
        </div>
        <ol className="s16-tl" aria-label="Tracker">
          {steps.map((s, i) => (
            <li key={i} className={s.state === "done" ? "is-done" : s.state === "missed" ? "is-missed" : undefined}>
              <b>{["Opened", "Responded", "Decided"][i]}</b><span>{s.state === "done" ? s.date ?? "Done" : s.state === "missed" ? "Missed" : "Not yet"}</span>
            </li>
          ))}
        </ol>
        {hold !== undefined && !sent && !placed ? (
          <div className="s16-hold" data-testid="fight-hold">
            <div aria-live="polite">{hold ? <p className="s16-plain0">{copy.holdOn}</p> : (decideAccept || decideRefund) && isTooSmall(decideAccept ? "Accept" : "Refund", c.amountCents) ? <p className="s16-plain0">{copy.decideTooSmallOn}</p> : decideAccept ? <p className="s16-plain0">{copy.decideAcceptOn}</p> : decideRefund ? <p className="s16-plain0">{copy.decideRefundOn}</p> : null}</div>
            <button type="button" className="s16-textlink" onClick={() => saveHold(!hold)} aria-busy={holdBusy}>{hold ? copy.holdUndo : copy.holdButton}</button>
            {holdError ? <p className="s16-plain0 s16-red" role="alert">{copy.saveFailed}</p> : null}
          </div>
        ) : null}
        {rows.length + (coverMode ? 0 : questions.length) > 0 ? (
          <>
            <div className="s16-ch s16-evh"><h3 className="s16-ct">Evidence the bank looks for</h3></div>
            <ul className="s16-ev" data-testid="fight-evidence">
              {rows.map((r) => {
                const a = fromAnswer(r);
                if (a === "yes") return <li key={r.id}><span>{r.label}</span><span className="s16-found">From your answer</span></li>;
                if (a === "open") return <li key={r.id}><span>{r.label}</span><span className="s16-mutev">Not answered yet</span></li>;
                return <li key={r.id}><span>{r.label}</span><span className={r.state === "found" ? "s16-found" : "s16-red"}>{evidenceMark(r.state === "found")}</span></li>;
              })}
              {coverMode ? null : questions.map((q) => (
                <li key={`q-${q.id}`}><span>{q.text}</span><span className={helps(q) ? "s16-found" : "s16-mutev"}>{!answeredIds.has(q.id) ? "Not answered yet" : helps(q) ? "From your answer" : "Answered"}</span></li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  );
}
