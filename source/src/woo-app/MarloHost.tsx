/**
 * Marlo Stage 2 in the WooCommerce app: the 48px face in the corner, the
 * speak-first moments (Stage 4 adds the Fight line on Plans), and the store's memory of them, kept in the
 * plugin's own WordPress option (decision B), so nothing about Marlo leaves
 * the store. Mounted only by src/woo-app/Screen.tsx: Shopify and Stripe never
 * draw it.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { buildModel } from "@/app/radar/_components/stage-a-model";
import { marloGates, usd } from "@/app/radar/_components/StageAScreens";
import { MarloFace } from "@/components/chatbot/MarloFace";
import { FailureLines, Pieces } from "@/app/radar/_components/marlo-card";
import { MARLO_NAME, MarloBoundary, MarloContext, MarloPanel, useReducedMotion, type Failure, type MarloStore } from "@/app/radar/_components/marlo-panel";
import { FIXED_LINES } from "@/lib/marlo/copy";
import { marloKey, momentText, speakFirst, type Moment, type Topic, type VisitView } from "@/lib/marlo/speak";
import { rest, type Loaded } from "./data";
import { fightLineApplies } from "./locked";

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

async function call(path: "visit" | "note", body: unknown, timeoutMs: number): Promise<VisitView | Failure> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"timeout">((resolve) => { timer = setTimeout(() => resolve("timeout"), timeoutMs); });
  try {
    const got = await Promise.race([rest<unknown>(`marlo/${path}`, { method: "POST", body: JSON.stringify(body) }), late]);
    if (got === "timeout") return "timeout";
    return got.ok && isView(got.json) ? got.json : "error";
  } catch {
    return "error";
  } finally {
    clearTimeout(timer);
  }
}

type Ready = Extract<Loaded, { state: "ready" }>;
type Patch = Partial<Record<"said" | "told" | "topics", string[]> & Record<"welcomed" | "introduced" | "quiet", boolean>>;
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

export function MarloHost({ loaded, route, children, timeoutMs = MARLO_TIMEOUT_MS, retryMs = MARLO_RETRY_MS }: { loaded: Exclude<Loaded, { state: "error" }>; /** The hash route on screen; absent, no higher-plan line is said. */ route?: string; children: ReactNode; timeoutMs?: number; retryMs?: number }) {
  // The same bundle and the same now as the screens, so every figure agrees (cards note 1).
  const ready = loaded.state === "ready" ? (loaded as Ready) : null;
  const m = useMemo(() => (ready ? buildModel(ready.bundle, "woo") : null), [ready]);
  const usdOnly = useMemo(() => (ready && m ? marloGates(ready.bundle, m).usd : true), [ready, m]);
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
  const unsaved = useRef<Patch | null>(null);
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
    void call("visit", ids ? { open: ids } : {}, timeoutMs).then((r) => {
      inFlight.current = false;
      if (!mounted.current) return;
      if (queued.current) { queued.current = false; again.current(); }
      if (typeof r === "string") { setStatus({ kind: r }); return; }
      setStatus({ kind: "ok", view: unsaved.current ? applyPatch(r, unsaved.current) : r });
      if (unsaved.current) save(unsaved.current); // eslint-disable-line @typescript-eslint/no-use-before-define
    });
  }, [timeoutMs]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const plan = loaded.quote?.plan ?? "free";
  // The locked screen on show, if any: Plans standing in for Fight (Screen.tsx's rule), on a store known to be without Fight.
  const topic: Topic | null = route !== undefined && fightLineApplies(route, loaded) ? "fight" : null;
  // recall: a tap brings back a warning already told this visit (Stage 3 fix 3).
  const momentsNow = useCallback((recall = false): Moment[] => (view
    ? speakFirst({ open: m?.open ?? [], now: new Date(), timeZone: m?.timeZone }, view, { plan, usd: usdOnly, money: usd, base: "#", recall, figures: m !== null, topic })
    : []), [view, m, plan, usdOnly, topic]);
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
    unsaved.current = null;
    void call("note", body, timeoutMs).then((r) => {
      if (typeof r !== "string") { savedQuiet.current = r.quiet; return; }
      unsaved.current = unsaved.current ? mergePatch(body, unsaved.current) : body;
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
      ...(moments.some((x) => x.kind === "new") ? { said: ["new"] } : {}),
      // Said for good: once per topic, by itself or on a tap (Stage 4).
      ...(moments.some((x) => x.kind === "plan") ? { topics: moments.flatMap((x) => (x.kind === "plan" ? [x.topic] : [])) } : {}),
    });
  }, [status.kind, note, visit]);

  // Speak first once per visit, unless the switch says not to.
  const spoke = useRef(false);
  useEffect(() => {
    if (spoke.current || !view || view.quiet || !pending.length) return;
    spoke.current = true;
    open(pending, false);
  }, [view, pending, open]);

  const close = () => { setShown(null); launcher.current?.focus(); };
  // "Step aside" (fix 10): out of the way for the rest of the visit, until tapped.
  const [aside, setAside] = useState(false);
  const stepAside = () => { setShown(null); setAside(true); launcher.current?.focus(); };
  const store = useMemo<MarloStore | null>(() => (view ? {
    introduced: view.introduced,
    markIntroduced: () => note({ introduced: true }),
    quiet: view.quiet,
    setQuiet: (quiet) => note({ quiet }),
  } : null), [view, note]);

  const reduced = useReducedMotion();
  const isOpen = shown !== null;
  return (
    <MarloContext.Provider value={store}>
      {children}
      <div className="marlo-sr" data-marlo-live="" aria-live="polite">{said}</div>
      <MarloBoundary fallback={null}>
        <button
          ref={launcher}
          type="button"
          className="marlo-launch"
          data-marlo-launcher=""
          aria-expanded={isOpen}
          data-aside={aside ? "" : undefined}
          aria-label={`${MARLO_NAME}. ${isOpen ? "Close" : "Open"}`}
          onClick={() => { setAside(false); if (isOpen) close(); else open(momentsNow(true), true); }}
        >
          <MarloFace state={pending.length && !isOpen ? "noticing" : "idle"} size={48} reduced={reduced} wakeOnMount={false} />
        </button>
        {shown ? <CornerPanel shown={shown} store={store} figures={m !== null} onClose={close} onStepAside={stepAside} /> : null}
      </MarloBoundary>
    </MarloContext.Provider>
  );
}

/** The card a corner failure links back to: Overview's Needs response, by its own title (founder 2026-11-22). Elsewhere, none. */
const FIGURE = "needs-response";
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

function CornerPanel({ shown, store, figures, onClose, onStepAside }: { shown: Shown; store: MarloStore | null; figures: boolean; onClose: () => void; onStepAside: () => void }) {
  const { moments, failure } = shown;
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
    <MarloPanel state={state} at="launcher" onClose={onClose}>
      <div ref={body} hidden />
      {failure ? <FailureLines failure={failure} title={back?.title} toFigure={back?.toFigure} /> : (
        <>
          {introNow ? <p className="marlo-intro">{FIXED_LINES.introduction}</p> : null}
          {idle ? <p>{figures ? FIXED_LINES.firstVisit : FIXED_LINES.noFigures}</p> : null}
          {moments.map((x, i) => (
            <div key={i} data-moment={x.kind} data-urgent={x.kind === "due" ? "" : undefined}>
              <p><Pieces p={momentText(x)} /></p>
              {x.kind === "due" || x.kind === "new" ? <a className="marlo-btn" href={x.href} onClick={onClose}>{x.button}</a> : null}
            </div>
          ))}
          {!shown.byUser ? <button type="button" className="marlo-aside" onClick={onStepAside}>{FIXED_LINES.stepAside}</button> : null}
        </>
      )}
    </MarloPanel>
  );
}
