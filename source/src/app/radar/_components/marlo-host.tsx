"use client";
/**
 * Marlo's host, shared by the apps that draw him (WooCommerce since Stage 2,
 * Shopify since the full-Marlo build): the 48px face in the corner, the
 * speak-first moments, and the store's memory of them through a transport the
 * app gives (WooCommerce: the plugin's WordPress option, decision B; Shopify:
 * our database, rr_marlo_memory). Stripe draws none of it.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ComputedBundle } from "@/lib/ratio-radar/pipeline";
import type { RrTierId } from "@/lib/ratio-radar/product";
import { buildModel, standOf } from "./stage-a-model";
import { marloGates, usd } from "./StageAScreens";
import { MarloFace } from "@/components/chatbot/MarloFace";
import { MarloRive, MarloRiveBase } from "./marlo-rive";
import { FailureLines, MarloChannel, Pieces } from "./marlo-card";
import { MARLO_NAME, MarloBoundary, MarloContext, MarloPanel, momentOf, type Failure, type MarloStore } from "./marlo-panel";
import { FIXED_LINES } from "@/lib/marlo/copy";
import { caseRef } from "@/lib/ratio-radar/case-ref";
import { marloKey, momentText, speakFirst, type Moment, type Topic, type VisitView } from "@/lib/marlo/speak";
import { sessionAside, sessionUnsaved } from "./marlo-session";
import type { Channel } from "../_skin/CoBrand";

/**
 * Where Marlo's memory lives. `send` posts to "visit" or "note" and answers
 * with whether it worked and the body; the host checks the body's shape.
 */
/** A link into the Shopify admin (shopify://admin/...) leaves the app's frame, as Shopify's App Home docs show it. */
const adminTarget = (href: string): "_top" | undefined => (href.startsWith("shopify:") ? "_top" : undefined);

export type MarloSend = (path: "visit" | "note", body: unknown) => Promise<{ ok: boolean; json: unknown }>;

/** A save that failed is sent again this often while the app stays open (Stage 4 review). */
export const MARLO_RETRY_MS = 60_000;

/** The storage call gives up after this long (Stage 2 plan: timeout). */
export const MARLO_TIMEOUT_MS = 8000;

type Status = { kind: "loading" } | { kind: "ok"; view: VisitView } | { kind: Failure };

function isView(x: unknown): x is VisitView {
  const v = x as VisitView;
  return !!v && typeof v === "object" && (v.previous === null || Array.isArray(v.previous)) && Array.isArray(v.said) && Array.isArray(v.told) && (v.topics === undefined || Array.isArray(v.topics))
    && typeof v.welcomed === "boolean" && typeof v.introduced === "boolean" && typeof v.quiet === "boolean";
}

async function call(send: MarloSend, path: "visit" | "note", body: unknown, timeoutMs: number): Promise<VisitView | Failure> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"timeout">((resolve) => { timer = setTimeout(() => resolve("timeout"), timeoutMs); });
  try {
    const got = await Promise.race([send(path, body), late]);
    if (got === "timeout") return "timeout";
    return got.ok && isView(got.json) ? got.json : "error";
  } catch {
    return "error";
  } finally {
    clearTimeout(timer);
  }
}

export type Patch = Partial<Record<"said" | "told" | "topics", string[]> & Record<"welcomed" | "introduced" | "quiet", boolean>>;
type Shown = { moments: Moment[]; failure: Failure | null; byUser: boolean };

const union = (a?: string[], b?: string[]) => (a || b ? [...new Set([...(a ?? []), ...(b ?? [])])] : undefined);
/** Two saves as one: lists joined, the later switch and flags kept. */
function mergePatch(a: Patch, b: Patch): Patch {
  const out: Patch = { ...a, ...b };
  const said = union(a.said, b.said);
  const told = union(a.told, b.told);
  if (said) out.said = said;
  if (told) out.told = told;
  const topics = union(a.topics, b.topics);
  if (topics) out.topics = topics;
  return out;
}
function applyPatch(v: VisitView, p: Patch): VisitView {
  return {
    ...v,
    said: p.said ? [...new Set([...v.said, ...p.said])] : v.said,
    told: p.told ? [...new Set([...v.told, ...p.told])] : v.told,
    toldNow: p.told ? [...new Set([...(v.toldNow ?? []), ...p.told])] : v.toldNow,
    topics: p.topics ? [...new Set([...(v.topics ?? []), ...p.topics])] : v.topics,
    welcomed: p.welcomed ?? v.welcomed,
    introduced: p.introduced ?? v.introduced,
    quiet: p.quiet ?? v.quiet,
  };
}
/** The words of what Marlo opened by himself with, for the live region. */
function spoken(moments: Moment[]): string {
  return moments.flatMap((x) => [
    ...(x.kind === "welcome" && x.intro ? [FIXED_LINES.introduction] : []),
    momentText(x).map((p) => ("text" in p ? p.text : p.value)).join(""),
  ]).join(" ");
}

export function MarloHostCore({ bundle, channel, plan, topic = null, send, base, freeHref, persistKey, children, timeoutMs = MARLO_TIMEOUT_MS, retryMs = MARLO_RETRY_MS, rive = null }: {
  /** The folder holding marlo.riv and rive.wasm (see marlo-rive.tsx); absent, Marlo is drawn as before. */
  rive?: string | null;
  /** The screens' own bundle; null until the figures are read. */
  bundle: ComputedBundle | null;
  channel: Extract<Channel, "woo" | "shopify">;
  /** The store's plan; "free" when unknown. */
  plan: RrTierId;
  /** The locked screen on show, if any (a higher-plan line, once per topic). */
  topic?: Topic | null;
  send: MarloSend;
  /** The screens' link prefix: "#" in WordPress, "/radar" on Shopify. */
  base: string;
  /** Where a chargeback opens on the free plan (Decide locked). */
  freeHref: (key: string, orderId: string | null) => string;
  /**
   * Shopify loads each screen as its own page, so the host mounts again on every
   * screen: "Step aside" and unsaved saves are kept for the tab under this key.
   * Absent (WooCommerce, one mount per load): kept in memory only.
   */
  persistKey?: string;
  children: ReactNode; timeoutMs?: number; retryMs?: number;
}) {
  // The same bundle and the same now as the screens, so every figure agrees (cards note 1).
  const m = useMemo(() => (bundle ? buildModel(bundle, channel) : null), [bundle, channel]);
  const usdOnly = useMemo(() => (bundle && m ? marloGates(bundle, m).usd : true), [bundle, m]);
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const openIds = useMemo(() => (m ? m.open.map((r) => marloKey(r.id)) : null), [m]);

  // One visit per app load. With no figures the visit carries no open ids, and
  // the plugin keeps the visit set: an empty list would wipe it, and the next
  // visit would call every open chargeback new. Figures that arrive later in
  // the same load are posted once (Stage 3 fix 1).
  const visited = useRef<"none" | "empty" | "ids">("none");
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  // Saves that failed, merged, sent again with the next save or after the
  // next good visit (review finding 4: the switch and told flags were lost).
  const unsaved = useRef<Patch | null>(persistKey ? sessionUnsaved.read(persistKey) : null);
  const keepUnsaved = (p: Patch | null) => { unsaved.current = p; if (persistKey) sessionUnsaved.write(persistKey, p); };
  const inFlight = useRef(false);
  // Figures that arrive while a visit is out are posted once it answers (Stage 3 review).
  const queued = useRef(false);
  const idsNow = useRef(openIds);
  idsNow.current = openIds;
  const again = useRef<() => void>(() => {});
  const visit = useCallback(() => {
    if (inFlight.current) { queued.current = true; return; }
    inFlight.current = true;
    const ids = idsNow.current;
    void call(send, "visit", ids ? { open: ids } : {}, timeoutMs).then((r) => {
      inFlight.current = false;
      if (!mounted.current) return;
      if (queued.current) { queued.current = false; again.current(); }
      if (typeof r === "string") { setStatus({ kind: r }); return; }
      setStatus({ kind: "ok", view: unsaved.current ? applyPatch(r, unsaved.current) : r });
      if (unsaved.current) save(unsaved.current); // eslint-disable-line @typescript-eslint/no-use-before-define
    });
  }, [timeoutMs, send]); // eslint-disable-line react-hooks/exhaustive-deps
  again.current = visit;
  useEffect(() => {
    if (visited.current === "ids" || (visited.current === "empty" && !openIds)) return;
    visited.current = openIds ? "ids" : "empty";
    visit();
  }, [openIds, visit]);
  // "Try again in a moment" and "It will load when you're back online" are
  // true: a failed visit is tried again on the next tap and when the browser
  // comes back online.
  const failed = status.kind === "error" || status.kind === "timeout" || status.kind === "offline";
  useEffect(() => {
    if (!failed) return;
    const on = () => visit();
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, [failed, visit]);

  const view = status.kind === "ok" ? status.view : null;
  // The deadline is read on the clock, not at the figures' time (bundle.asOf):
  // figures read a while ago, or a tab left open, must not say "is due by"
  // once the deadline has passed (review finding 7). The slots still come
  // from the row the screen printed.
  // recall: a tap brings back a warning already told this visit (Stage 3 fix 3).
  const won = useMemo(() => (m && bundle ? wonRows(bundle) : []), [m, bundle]);
  const momentsNow = useCallback((recall = false): Moment[] => (view
    ? speakFirst({ open: m?.open ?? [], won, now: new Date(), timeZone: m?.timeZone }, view, { plan, usd: usdOnly, money: usd, base, freeHref, recall, figures: m !== null, topic })
    : []), [view, m, won, plan, usdOnly, topic, base, freeHref]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pending = useMemo(() => momentsNow(), [momentsNow, tick]);

  // The switch as the store last saved it, so a failed save can show the truth.
  const savedQuiet = useRef<boolean | null>(null);
  if (view && savedQuiet.current === null) savedQuiet.current = view.quiet;
  function save(patch: Patch) {
    const body = unsaved.current ? mergePatch(unsaved.current, patch) : patch;
    keepUnsaved(null);
    void call(send, "note", body, timeoutMs).then((r) => {
      if (typeof r !== "string") { savedQuiet.current = r.quiet; return; }
      keepUnsaved(unsaved.current ? mergePatch(body, unsaved.current) : body);
      if (body.quiet !== undefined && mounted.current) {
        setStatus((s) => (s.kind === "ok" && savedQuiet.current !== null ? { kind: "ok", view: { ...s.view, quiet: savedQuiet.current } } : s));
      }
    });
  }
  // A save that failed waits in `unsaved`; send it again while the app is open,
  // so a topic said once is not said again on the next load (Stage 4 review).
  const resend = useRef(save);
  resend.current = save;
  useEffect(() => {
    const t = setInterval(() => { if (unsaved.current) resend.current({}); }, retryMs);
    return () => clearInterval(t);
  }, [retryMs]);
  const note = useCallback((patch: Patch) => {
    setStatus((s) => (s.kind === "ok" ? { kind: "ok", view: applyPatch(s.view, patch) } : s));
    save(patch);
  }, [timeoutMs]); // eslint-disable-line react-hooks/exhaustive-deps

  // What the open corner panel says: frozen as it opens, so saving it doesn't empty it.
  const [shown, setShown] = useState<Shown | null>(null);
  // What a screen reader hears when Marlo speaks first (review finding 5).
  const [said, setSaid] = useState("");
  const launcher = useRef<HTMLButtonElement>(null);
  const open = useCallback((moments: Moment[], byUser: boolean) => {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    const failure: Failure | null = offline ? "offline" : status.kind === "ok" || status.kind === "loading" ? null : status.kind;
    setShown({ moments: failure ? [] : moments, failure, byUser });
    if (failure) { visit(); return; }
    if (!byUser) setSaid(spoken(moments));
    if (!moments.length) return;
    const welcome = moments.find((x) => x.kind === "welcome");
    note({
      ...(welcome ? { welcomed: true, ...(welcome.kind === "welcome" && welcome.intro ? { introduced: true } : {}) } : {}),
      told: moments.flatMap((x) => (x.kind === "due" ? [x.id] : [])),
      ...(moments.some((x) => x.kind === "new" || x.kind === "won") ? { said: moments.flatMap((x) => (x.kind === "new" || x.kind === "won" ? [x.kind] : [])) } : {}),
      // Said for good: once per topic, by itself or on a tap (Stage 4).
      ...(moments.some((x) => x.kind === "plan") ? { topics: moments.flatMap((x) => (x.kind === "plan" ? [x.topic] : [])) } : {}),
    });
  }, [status.kind, note, visit]);

  // "Step aside" (fix 10): out of the way for the rest of the visit, until tapped.
  const [aside, setAsideNow] = useState(() => (persistKey ? sessionAside.read(persistKey) : false));
  const setAside = (on: boolean) => { setAsideNow(on); if (persistKey) sessionAside.write(persistKey, on); };
  // Speak first once per visit, unless the switch says not to.
  const spoke = useRef(false);
  useEffect(() => {
    // A panel already open is the merchant's: speaking first never replaces it,
    // and the moments wait for the next tap (Item 4 fix 1).
    if (shown !== null || aside) spoke.current = true;
    if (spoke.current || !view || view.quiet || !pending.length) return;
    spoke.current = true;
    open(pending, false);
  }, [view, pending, open, shown, aside]);

  const close = () => { setShown(null); launcher.current?.focus(); };
  const stepAside = () => { setShown(null); setAside(true); launcher.current?.focus(); };
  const store = useMemo<MarloStore | null>(() => (view ? {
    introduced: view.introduced,
    markIntroduced: () => note({ introduced: true }),
    quiet: view.quiet,
    setQuiet: (quiet) => note({ quiet }),
  } : null), [view, note]);

  const isOpen = shown !== null;
  return (
    <MarloRiveBase.Provider value={rive}><MarloChannel.Provider value={channel}><MarloContext.Provider value={store}>
      {children}
      <div className="marlo-sr" data-marlo-live="" aria-live="polite">{said}</div>
      <MarloBoundary fallback={null}>
        <button
          ref={launcher}
          type="button"
          className="marlo-launch"
          data-marlo-launcher=""
          data-marlo-moment={isOpen ? undefined : momentOf(pending) ?? undefined}
          aria-expanded={isOpen}
          data-aside={aside ? "" : undefined}
          aria-label={`${MARLO_NAME}. ${isOpen ? "Close" : "Open"}`}
          onClick={() => { setAside(false); if (isOpen) close(); else open(momentsNow(true), true); }}
        >
          <MarloRive variant="corner" moment={isOpen ? null : momentOf(pending)} fallback={<MarloFace state={pending.length && !isOpen ? "noticing" : "idle"} size={48} reduced={false} wakeOnMount={false} />} />
        </button>
        {shown ? <CornerPanel shown={shown} tick={tick} store={store} figures={m !== null} onClose={close} onStepAside={stepAside} /> : null}
      </MarloBoundary>
    </MarloContext.Provider></MarloChannel.Provider></MarloRiveBase.Provider>
  );
}

/** The card a corner failure links back to: Overview's Needs response, by its own title (founder 2026-11-22). Elsewhere, none. */
const FIGURE = "needs-response";
/**
 * Every chargeback the store has won, named as the screens name them (founder
 * 2026-11-27). All of them, not the 90-day period: a chargeback can take longer
 * than that to be decided (review 2026-11-27). speakFirst keeps only those that
 * were open at the last visit.
 */
export function wonRows(bundle: ComputedBundle, now: Date = bundle.asOf ? new Date(bundle.asOf) : new Date()) {
  return (bundle.disputes ?? bundle.openDisputes ?? []).filter((d) => standOf(d, now) === "won")
    .map((d) => ({ id: d.id, ref: caseRef("CB", d.id), amountCents: d.amountCents, orderId: d.orderId ?? null }));
}

function figureLink(onClose: () => void): { title: string; toFigure: () => void } | null {
  const el = typeof document === "undefined" ? null : document.querySelector<HTMLElement>(`[data-testid="${FIGURE}"]`);
  const h2 = el?.querySelector<HTMLElement>("h2");
  const title = h2?.textContent;
  if (!el || !h2 || !title) return null;
  return {
    title,
    toFigure: () => {
      onClose();
      el.scrollIntoView?.({ block: "center" });
      if (!h2.hasAttribute("tabindex")) h2.setAttribute("tabindex", "-1");
      h2.focus();
    },
  };
}

function CornerPanel({ shown, tick, store, figures, onClose, onStepAside }: { shown: Shown; /** The host's minute tick: re-reads the clock. */ tick: number; store: MarloStore | null; figures: boolean; onClose: () => void; onStepAside: () => void }) {
  const { failure } = shown;
  // Frozen as it opened, except a deadline that passes while it is open: that
  // line goes, and the panel never says "is due by" too late (Item 4 fix 3).
  const moments = useMemo(() => shown.moments.filter((x) => x.kind !== "due" || x.at > Date.now()), [shown.moments, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const [back] = useState(() => (failure ? figureLink(onClose) : null));
  // Tapped open: focus moves into the panel. Opened by itself: focus stays
  // where the merchant is, and the live region says it (review finding 5).
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown.byUser) body.current?.closest(".marlo-panel")?.querySelector<HTMLElement>(".marlo-x")?.focus();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const welcome = moments.find((x) => x.kind === "welcome");
  // Nothing pending: say who Marlo is (until said once) and how to use him.
  const idle = !failure && !moments.length;
  const intro = (welcome?.kind === "welcome" && welcome.intro) || (idle && store !== null && !store.introduced);
  const state = failure ? "resting" : moments.some((x) => x.kind === "due" || x.kind === "new") ? "noticing" : "answering";
  const [introNow] = useState(intro);
  useEffect(() => { if (introNow && idle) store?.markIntroduced(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <MarloPanel state={state} at="launcher" onClose={onClose} moment={failure ? null : momentOf(moments)}>
      <div ref={body} hidden />
      {failure ? <FailureLines failure={failure} title={back?.title} toFigure={back?.toFigure} /> : (
        <>
          {introNow ? <p className="marlo-intro">{FIXED_LINES.introduction}</p> : null}
          {idle ? <p>{figures ? FIXED_LINES.firstVisit : FIXED_LINES.noFigures}</p> : null}
          {moments.map((x, i) => (
            <div key={i} data-moment={x.kind} data-urgent={x.kind === "due" ? "" : undefined}>
              <p><Pieces p={momentText(x)} /></p>
              {x.kind === "due" || x.kind === "new" || x.kind === "won" ? <a className="marlo-btn" href={x.href} target={adminTarget(x.href)} onClick={onClose}>{x.button}</a> : null}
            </div>
          ))}
          {!shown.byUser ? <button type="button" className="marlo-aside" onClick={onStepAside}>{FIXED_LINES.stepAside}</button> : null}
        </>
      )}
    </MarloPanel>
  );
}
