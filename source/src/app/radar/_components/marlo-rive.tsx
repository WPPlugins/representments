"use client";
/**
 * Marlo in Rive, in the apps (founder "marlo approved", 2026-11-28; PM
 * 2026-11-27: Rive owns every Marlo movement). The polished marlo.riv
 * (docs/brand/marlo-rive) plays on the corner face and in the panel's office,
 * on @rive-app/canvas-lite. The runtime's wasm and the .riv are served from our
 * own host (public/brand/marlo/ on Shopify, the plugin's assets/marlo/ in
 * WordPress), never a CDN; the app names the folder through MarloRiveBase.
 *
 * Until the file has loaded, if it fails, or where no folder is given, the
 * fallback (today's MarloFace) shows instead. Motion rules (founder,
 * 2026-11-27): he is always moving, with no reduced-motion branch and no pause
 * control; he pauses only off screen and in a hidden tab.
 *
 * Geometry: the artboard is 320 x 320 units, the model's coordinates moved by
 * (60, 124), so the head's centre (100, 96) sits at (160, 220). The canvas is
 * laid over MarloFace's own view of him so he stands exactly where the drawn
 * face stood, and his line is held at 1.5 screen pixels.
 */
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { LINE, VIEW_FULL, faceStyle } from "@/components/chatbot/marlo-face-model";
import type { MarloMoment } from "./marlo-panel";
import { onMarloFiled } from "./marlo-file";

/** The folder holding marlo.riv and rive.wasm, ending in "/". Absent: no Rive. */
export const MarloRiveBase = createContext<string | null>(null);

type Runtime = typeof import("@rive-app/canvas-lite");
type Player = InstanceType<Runtime["Rive"]>;

let wasmSet: string | null = null;
/** Tests load the runtime afresh; the wasm URL is set once per page otherwise. */
export function __resetRiveForTests() {
  wasmSet = null;
}

/**
 * The entrance after wake: 120 frames at 60 fps (Entrance, id 2:2 in
 * docs/brand/marlo-rive/marlo/scene.rml). A mood fired in the same frame as
 * wake is lost to the entrance (measured in the browser, 2026-11-29: a fresh
 * panel on a dot tap played only the entrance), so a mood waits until it ends.
 */
export const ENTRANCE_MS = 2000;
let entranceMs = ENTRANCE_MS;
export function __setEntranceForTests(ms: number) {
  entranceMs = ms;
}

const ARTBOARD = 320;
/** Model units to artboard units. */
const DX = 60;
const DY = 124;

/** Where the canvas sits over a face of this variant, in CSS px, and its scale. */
export function riveBox(variant: "corner" | "panel"): { left: number; top: number; size: number; scale: number; clip: boolean } {
  if (variant === "corner") {
    const s = faceStyle(48);
    const [vx, vy, vw] = s.viewBox.split(" ").map(Number);
    const k = 48 / vw;
    return { left: (-DX - vx) * k, top: (-DY - vy) * k, size: ARTBOARD * k, scale: k, clip: true };
  }
  const [vx, vy, vw] = VIEW_FULL.split(" ").map(Number);
  // The panel draws the office view 120px wide (.marlo-ph .marlo-scene svg).
  const k = 120 / vw;
  return { left: (-DX - vx) * k, top: (-DY - vy) * k, size: ARTBOARD * k, scale: k, clip: false };
}

export function MarloRive({ variant, moment = null, talking = false, fallback }: {
  /** "corner": the 48px head in the launcher. "panel": the figure in the office. */
  variant: "corner" | "panel";
  /** The moment Marlo is in (MarloMoment); each new one is fired once. */
  moment?: MarloMoment | null;
  /** His words are on show (the panel's talkMs): the .riv's jaw cycle. */
  talking?: boolean;
  fallback: ReactNode;
}) {
  const base = useContext(MarloRiveBase);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<Player | null>(null);
  const [status, setStatus] = useState<"loading" | "on" | "off">("loading");
  /** The loaded file draws the office itself (art B); an older, cached one does not. */
  const [office, setOffice] = useState(false);
  const box = riveBox(variant);
  const lastMoment = useRef<MarloMoment | null>(null);
  /** When the entrance after wake ends; a mood waits until then. */
  const awakeUntil = useRef(0);
  const talkingNow = useRef(talking);
  talkingNow.current = talking;

  useEffect(() => {
    if (!base || !canvas.current) return;
    const el = canvas.current;
    setStatus("loading");
    setOffice(false);
    // Where the canvas cannot draw, today's face stays.
    if (!el.getContext("2d")) {
      setStatus("off");
      return;
    }
    let dead = false;
    let seen = true;
    let shown = typeof document === "undefined" || document.visibilityState !== "hidden";
    let io: IntersectionObserver | null = null;
    const sync = () => {
      const r = player.current;
      if (!r) return;
      if (seen && shown) r.play();
      else r.pause();
    };
    const onVisibility = () => {
      shown = document.visibilityState !== "hidden";
      sync();
    };
    // The runtime and its wasm load once the page is idle, after the app itself.
    const idle: (cb: () => void) => void =
      typeof window.requestIdleCallback === "function"
        ? (cb) => { window.requestIdleCallback(cb, { timeout: 2000 }); }
        : (cb) => { setTimeout(cb, 1); };
    const load = () => import("@rive-app/canvas-lite").then((rt) => {
      if (dead) return;
      const wasm = `${base}rive.wasm`;
      if (wasmSet !== wasm) {
        rt.RuntimeLoader.setWasmUrl(wasm);
        // No CDN: the runtime would otherwise retry from a public CDN, or try a
        // threaded build from one. Our wasm is the only one it may load.
        rt.RuntimeLoader.setWasmFallbackUrl(null);
        rt.RuntimeLoader.setWasmThreadsUrl(null);
        wasmSet = wasm;
      }
      const r = new rt.Rive({
        src: `${base}marlo.riv`,
        canvas: el,
        autoplay: true,
        autoBind: true,
        stateMachine: "Marlo",
        enableRiveAssetCDN: false,
        layout: new rt.Layout({ fit: rt.Fit.Contain, alignment: rt.Alignment.Center }),
        onLoad: () => {
          if (dead) return;
          r.resizeDrawingSurfaceToCanvas();
          const vm = r.viewModelInstance;
          const line = vm?.number("line");
          if (line) line.value = LINE / box.scale;
          // Motion always (founder 2026-11-27): nothing in the file may hold him still.
          const still = vm?.boolean("reduced");
          if (still) still.value = false;
          const talk = vm?.boolean("talking");
          if (talk) talk.value = talkingNow.current;
          // Art B: the office and his idle life in it play in the panel, never
          // on the 48px corner face.
          const room = vm?.boolean("office");
          if (room) room.value = variant === "panel";
          setOffice(!!room);
          vm?.trigger("wake")?.trigger();
          awakeUntil.current = performance.now() + entranceMs;
          setStatus("on");
          sync();
        },
        onLoadError: () => {
          if (!dead) setStatus("off");
        },
      });
      player.current = r;
      if (typeof IntersectionObserver === "function") {
        io = new IntersectionObserver((entries) => {
          seen = entries.some((e) => e.isIntersecting);
          sync();
        });
        io.observe(el);
      }
      document.addEventListener("visibilitychange", onVisibility);
    }).catch(() => {
      if (!dead) setStatus("off");
    });
    idle(() => {
      if (!dead) void load();
    });
    return () => {
      dead = true;
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      player.current?.cleanup();
      player.current = null;
    };
    // The player is built once per folder and variant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, variant]);

  useEffect(() => {
    if (status !== "on" || !moment || moment === lastMoment.current) {
      if (!moment) lastMoment.current = null;
      return;
    }
    const fire = () => {
      lastMoment.current = moment;
      const vm = player.current?.viewModelInstance;
      vm?.trigger("nudge")?.trigger();
      vm?.trigger(moment)?.trigger();
    };
    const wait = awakeUntil.current - performance.now();
    if (wait <= 0) {
      fire();
      return;
    }
    // Still in the entrance: the mood plays once it ends, unless he goes or the moment changes first.
    const t = setTimeout(fire, wait);
    return () => clearTimeout(t);
  }, [moment, status]);

  // Art A: a response sent from Fight is filed in his tray, on every Marlo on the page.
  useEffect(() => {
    if (status !== "on") return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const fire = () => {
      const vm = player.current?.viewModelInstance;
      vm?.trigger("nudge")?.trigger();
      vm?.trigger("file")?.trigger();
    };
    const off = onMarloFiled(() => {
      const wait = awakeUntil.current - performance.now();
      if (wait <= 0) return fire();
      // Still in the entrance, which would swallow it: file once it ends.
      const t = setTimeout(() => { timers.delete(t); fire(); }, wait);
      timers.add(t);
    });
    return () => { off(); timers.forEach(clearTimeout); };
  }, [status]);

  useEffect(() => {
    if (status !== "on") return;
    const talk = player.current?.viewModelInstance?.boolean("talking");
    if (talk) talk.value = talking;
  }, [talking, status]);

  // He follows the pointer (lookX/lookY, 0 to 100 with 50 at centre, clamped at 240px).
  useEffect(() => {
    if (status !== "on") return;
    let last = 0;
    const move = (e: PointerEvent) => {
      const el = canvas.current;
      const vm = player.current?.viewModelInstance;
      if (!el || !vm) return;
      const b = el.getBoundingClientRect();
      if (!b.width) return;
      const c = (n: number) => 50 + 50 * Math.max(-1, Math.min(1, n));
      const x = vm.number("lookX");
      const y = vm.number("lookY");
      if (x) x.value = c((e.clientX - (b.left + b.width / 2)) / 240);
      // From the centre of his head, (160, 220) on the 320-unit artboard.
      if (y) y.value = c((e.clientY - (b.top + (b.height * 220) / ARTBOARD)) / 240);
      const now = performance.now();
      if (now - last > 500) {
        last = now;
        vm.trigger("nudge")?.trigger();
      }
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [status]);

  if (!base) return <>{fallback}</>;
  const wrap: CSSProperties = variant === "corner"
    ? { position: "relative", display: "block", width: 48, height: 48, borderRadius: "50%", overflow: "hidden" }
    : { position: "relative", display: "block" };
  const cv: CSSProperties = {
    position: "absolute",
    left: box.left,
    top: box.top,
    width: box.size,
    height: box.size,
    pointerEvents: "none",
    visibility: status === "on" ? "visible" : "hidden",
  };
  return (
    <span className="marlo-rive" data-marlo-rive={status} data-variant={variant} data-marlo-office={status === "on" && office ? "" : undefined} style={wrap}>
      {fallback}
      <canvas ref={canvas} aria-hidden="true" style={cv} />
    </span>
  );
}
