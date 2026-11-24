// Marlo, ligne claire, version 2: the founder-approved character (rulings
// 2026-11-16, ruling 9). The poses, hands, lens and small-size rules are ported
// from the approved reference page (marlo-approved-ligne-claire.html) for the
// six states the public site uses. Two review-5 rules change the reference:
// the ground shadow is dropped (flat brand), and every frame is a set of
// attribute values for one fixed SVG rather than a rebuilt innerHTML.
//
// Version 4 (rulings 21-24, founder 2026-11-18): one even 1.5px line on every
// stroke at every size, drawn as a non-scaling stroke, with no thickening when
// small; plain mittens with no finger lines; an outlined lens; no lid lines at
// 48px. The reference for v4 is marlo-panel-sketches-v4-approved.html.

export type MarloState = "idle" | "noticing" | "listening" | "thinking" | "answering" | "resting";
export const MARLO_STATES: readonly MarloState[] = ["idle", "noticing", "listening", "thinking", "answering", "resting"];

export const INK = "#08060F";
export const CREAM = "#F2EFE8";
export const PURPLE = "#7A00E6";
export const WHITE = "#FFFFFF";

/** The one line, in CSS pixels, on every stroke at every size (ruling 22). */
export const LINE = 1.5;

const CX = 100;
const CY = 96;
const BASE = 166;

/** The full figure, hands and all, with room for the office scene (the
    approved sketch's frame, the same for Option A and Option B). At 48px and
    below the crop is the head alone, fitted to its outline (tightView). */
export const VIEW_FULL = "-28 -24 256 226";
const FULL_W = 256;
const FULL_H = 226;

/** The instant of each state used as its still (reference KEY_T). */
export const KEY_T: Record<MarloState, number> = { idle: 0.4, noticing: 0.5, listening: 0.43, thinking: 0.8, answering: 0.2, resting: 1 };

export type HandShape = "open" | "wave" | "cup" | "fist" | "point";

export type FaceStyle = {
  hands: boolean;
  tight: boolean;
  viewBox: string;
  /** Rendered width and height of the SVG in CSS pixels. */
  width: number;
  height: number;
};

// The approved ligne claire settings (reference lines 164-165 and 438).
const LC = { amp: 0.9, sq: 0.6, spring: [170, 20] as const, talk: 6.5, take: 1.15 };

/** Face only, tightly cropped, at 48px and below; the whole figure above. */
export function faceStyle(size: number): FaceStyle {
  const tight = size <= 48;
  const width = tight ? size : Math.round((size * FULL_W) / FULL_H);
  return { hands: !tight, tight, viewBox: tight ? tightView(size) : VIEW_FULL, width, height: size };
}

/** The head (centre 100,96, radius 70) and its 1.5px outline, edge to edge:
    the line does not scale, so the crop is sized for the head's radius in
    pixels plus half the line to meet the button's edge. */
function tightView(size: number): string {
  const half = size / 2;
  const r = (70 * half) / (half - LINE / 2);
  return [100 - r, 96 - r, 2 * r, 2 * r].map((n) => +n.toFixed(2)).join(" ");
}

const NUM = ["bx", "by", "sx", "sy", "rot", "px", "py", "es", "lDy", "lA", "lK", "rDy", "rA", "rK", "mw", "mo", "mc", "mr", "mx", "hLx", "hLy", "hLa", "hRx", "hRy", "hRa", "esL"] as const;
type NumKey = (typeof NUM)[number];

export type Pose = Record<NumKey, number> & {
  lid: number;
  gasp: boolean;
  happy: boolean;
  closed: boolean;
  lens: boolean;
  hLt: HandShape;
  hRt: HandShape;
};

export type Look = { x: number; y: number };
const NO_LOOK: Look = { x: 0, y: 0 };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const f = (n: number) => String(Math.round(n * 100) / 100);
function blinkAt(T: number, per: number, ph: number) {
  const x = (T + ph) % per;
  if (x < 0.07) return 1 - (x / 0.07) * 0.95;
  if (x < 0.16) return 0.05 + ((x - 0.07) / 0.09) * 0.95;
  return 1;
}
function pulse(T: number, per: number, w: number) {
  const x = (T % per) / w;
  return x < 1 ? Math.sin(Math.PI * x) : 0;
}

/** The pose of a state at t seconds into it and T seconds of clock. */
export function pose(st: MarloState, t: number, T: number, look: Look): Pose {
  const A = LC.amp;
  const p: Pose = {
    bx: 0, by: 0, sx: 1, sy: 1, rot: 0, px: look.x, py: look.y, lid: 1, es: 1,
    lDy: 0, lA: -3, lK: 5, rDy: -9, rA: 8, rK: 13, mw: 54, mo: 0.85, mc: 0.6, mr: 0, mx: 2,
    happy: false, closed: false, gasp: false, lens: false, esL: 1,
    hLx: 28, hLy: 146, hLa: 118, hRx: 172, hRy: 146, hRa: 62, hLt: "open", hRt: "open",
  };
  let k: number, c: number, e: number;
  switch (st) {
    case "idle":
      c = Math.sin((2 * Math.PI * T) / 3.2);
      p.sy = 1 + 0.016 * A * c; p.sx = 1 - 0.012 * A * c; p.lid = blinkAt(T, 3.7, 0); p.rDy -= 6 * pulse(T, 5.3, 0.5);
      p.mo = 0; p.mc = 0.75; p.mw = 46; p.mx = 0; p.px = look.x * 0.7; p.py = look.y * 0.7;
      e = Math.sin((2 * Math.PI * T) / 3.2); p.hLy += 2.5 * e; p.hRy += 2.5 * Math.sin((2 * Math.PI * T) / 3.2 + 0.7);
      break;
    case "noticing":
      if (t < 0.1) { p.sy = 1 - 0.1 * A; p.sx = 1 + 0.07 * A; }
      else if (t < 0.36) { k = (t - 0.1) / 0.26; p.by = -14 * A * Math.sin(Math.PI * k); c = Math.cos(Math.PI * k); p.sy = 1 + 0.08 * A * c; p.sx = 1 - 0.05 * A * c; }
      p.es = 1.14 * LC.take; p.lDy = -13; p.lA = -6; p.lK = 8; p.rDy = -17; p.rA = -4; p.rK = 9; p.mw = 32; p.mo = 0.7; p.mr = 0; p.gasp = true; p.mc = 0; p.lid = t < 0.07 ? 0.1 : 1;
      p.hRt = "wave"; p.hRx = 188; p.hRy = 48; p.hRa = -72 + (t < 1.8 ? 14 * Math.sin((2 * Math.PI * t) / 0.45) : 0);
      p.hLt = "open"; p.hLx = 20; p.hLy = 96; p.hLa = 205;
      break;
    case "listening":
      p.rot = -9 * A; p.by = 2.5 * A * Math.pow(Math.max(0, Math.sin((2 * Math.PI * T) / 1.7)), 2); p.es = 1.1;
      p.lDy = -7; p.lA = -4; p.rDy = -11; p.rA = 0; p.mw = 20; p.mo = 0.3; p.mr = 0.9; p.mc = 0.1; p.lid = blinkAt(T, 4.3, 1.1);
      p.px = 0.3; p.py = 0.85; p.bx = 3 * A;
      p.hRt = "cup"; p.hRx = 182; p.hRy = 84; p.hRa = 192;
      break;
    case "thinking":
      p.lDy = -11; p.lA = -10; p.lK = 7; p.rDy = 5; p.rA = 10; p.rK = 3; p.mw = 22; p.mo = 0.1; p.mc = -0.25; p.mx = 15; p.mr = 0.3;
      p.rot = 3 * A * Math.sin((2 * Math.PI * T) / 3); p.lid = blinkAt(T, 5, 2);
      p.lens = true; p.esL = 1.32; p.px = -0.15; p.py = 0.3;
      p.hLt = "fist"; p.hLx = 36; p.hLy = 124; p.hLa = -45; p.hRt = "open"; p.hRx = 170; p.hRy = 148; p.hRa = 60;
      break;
    case "answering": {
      const V = [0.55, 0.8, 0.45, 0.7, 0.6, 0.85, 0.5, 0.75];
      p.mo = V[Math.floor(T * LC.talk) % V.length]; p.mr = 0; p.mc = 0.55; p.mw = 52; p.mx = 0;
      e = pulse(T, 1.4, 0.35); p.lDy = -9 - 4 * e; p.lA = -6; p.rDy = -13 - 4 * e; p.rA = 2; p.by = -2.5 * A * e; p.lid = blinkAt(T, 3.3, 0.4);
      p.px = look.x * 0.3; p.py = 0.05 + look.y * 0.3;
      p.hRt = "open"; p.hRx = 186; p.hRy = 110 - 9 * e; p.hRa = -28 - 12 * e;
      break;
    }
    case "resting":
      p.closed = true; p.lDy = 5; p.rDy = 4; p.lA = -2; p.rA = 2; p.lK = 3; p.rK = 3; p.mw = 18; p.mo = 0; p.mc = 0.35; p.by = 4;
      p.sy = 0.93 + 0.016 * Math.sin((2 * Math.PI * T) / 4.6); p.sx = 1.05; p.rot = -6 * A; p.px = 0; p.py = 0;
      p.hLt = "open"; p.hRt = "open"; p.hLx = 34; p.hLy = 164; p.hLa = 172; p.hRx = 166; p.hRy = 164; p.hRa = 8;
      break;
  }
  p.sx = 1 + (p.sx - 1) * LC.sq;
  p.sy = 1 + (p.sy - 1) * LC.sq;
  return p;
}

/** Attribute values for each named part of the face. */
export type Frame = Record<string, Record<string, string>>;

const HIDE = { display: "none" };
const show = (a: Record<string, string>) => ({ display: "inline", ...a });

// Plain mittens (ruling 17, Option A): no finger lines.
function handFrame(fr: Frame, side: "L" | "R", x: number, y: number, a: number, type: HandShape) {
  fr[`hand${side}`] = { transform: `translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(1.3)`, "data-shape": type };
  const fist = type === "fist" || type === "point";
  fr[`hPoint${side}`] = type === "point" ? show({}) : HIDE;
  fr[`hFist${side}`] = fist ? show({}) : HIDE;
  fr[`hFistLn${side}`] = fist ? show({}) : HIDE;
  if (fist) {
    fr[`hOpen${side}`] = HIDE;
  } else {
    const lx = type === "cup" ? 10 : 13;
    fr[`hOpen${side}`] = show({ d: `M-9 -8 Q-2 -11 ${lx} -7 Q${lx + 7} 0 ${lx} 7 Q-2 11 -9 8 Q-12 0 -9 -8Z` });
  }
}

/** Draw a pose as attribute values (reference draw(), eyesSVG, browsSVG, mouthSVG, handsSVG). */
export function frameOf(p: Pose, s: FaceStyle): Frame {
  const fr: Frame = {};
  const fx = clamp(p.px, -1, 1) * 4;
  const fy = clamp(p.py, -1, 1) * 3;
  fr.rig = { transform: `translate(${f(100 + p.bx)} ${f(BASE + p.by)}) rotate(${f(p.rot)}) scale(${f(p.sx)} ${f(p.sy)}) translate(-100 -${BASE})` };

  // Eyes: oval, ringed, a round pupil with one catch-light, a lid line.
  const ex = [77, 123];
  for (let i = 0; i < 2; i++) {
    const cx = ex[i] + fx;
    const cy = 82 + fy;
    const grow = p.es * (i === 0 ? p.esL : 1);
    const rx = 17 * grow;
    const ry = 20 * grow;
    if (p.happy || p.closed || p.lid < 0.14) {
      const d = p.happy
        ? `M${f(cx - rx)} ${f(cy + 4)} Q${f(cx)} ${f(cy - ry * 1.25)} ${f(cx + rx)} ${f(cy + 4)}`
        : `M${f(cx - rx)} ${f(cy + 2)} Q${f(cx)} ${f(cy + ry * 0.7)} ${f(cx + rx)} ${f(cy + 2)}`;
      fr[`shut${i}`] = show({ d });
      fr[`eyeW${i}`] = HIDE;
      fr[`pupil${i}`] = HIDE;
      fr[`catch${i}`] = HIDE;
      fr[`lid${i}`] = HIDE;
      continue;
    }
    fr[`shut${i}`] = HIDE;
    const lry = ry * p.lid;
    const lcy = cy + ry * (1 - p.lid) * 0.45;
    const ox = clamp(p.px, -1, 1) * rx * 0.42;
    const oy = clamp(p.py, -1, 1) * lry * 0.38;
    fr[`eyeW${i}`] = show({ cx: f(cx), cy: f(lcy), rx: f(rx), ry: f(lry) });
    if (p.lid > 0.4) {
      const r = Math.min(8.6 * p.es, lry * 0.8);
      const pcx = cx + ox;
      const pcy = lcy + oy;
      fr[`pupil${i}`] = show({ cx: f(pcx), cy: f(pcy), r: f(r) });
      fr[`catch${i}`] = show({ cx: f(pcx - 2.8), cy: f(pcy - 3), r: f(r * 0.34) });
    } else {
      fr[`pupil${i}`] = HIDE;
      fr[`catch${i}`] = HIDE;
    }
    const ty = lcy - lry;
    // No lid lines at 48px (the approved v4 sketch drops them when tiny).
    fr[`lid${i}`] = s.tight ? HIDE : show({ d: `M${f(cx - rx - 4)} ${f(ty + 6)} Q${f(cx)} ${f(ty - 4)} ${f(cx + rx + 4)} ${f(ty + 6)}` });
  }

  // Brows: one even stroke; the right one higher and more arched.
  const brows = [
    { cx: 75, cy: 51 + p.lDy, a: p.lA, k: p.lK },
    { cx: 126, cy: 47 + p.rDy, a: -p.rA, k: p.rK },
  ];
  brows.forEach((b, j) => {
    const cx = b.cx + fx;
    const cy = b.cy + fy * 1.2;
    const ar = (b.a * Math.PI) / 180;
    const c = Math.cos(ar);
    const sn = Math.sin(ar);
    const L = 30;
    fr[`brow${j}`] = {
      d: `M${f(cx - (L / 2) * c)} ${f(cy - (L / 2) * sn)} Q${f(cx + b.k * sn)} ${f(cy - b.k * c)} ${f(cx + (L / 2) * c)} ${f(cy + (L / 2) * sn)}`,
    };
  });

  // Mouth: a closed smile, an open O, or an open mouth with teeth and tongue.
  const mx0 = 100 + p.mx + fx;
  const my0 = 121 + fy;
  const w = p.mw * (1 - 0.55 * p.mr);
  const c = p.mc;
  const o = p.mo;
  const Lx = mx0 - w / 2;
  const Rx = mx0 + w / 2;
  const Ly = my0 - c * 7;
  const Ry = my0 - c * 7 - c * 1.5;
  const ux = mx0;
  const uy = my0 + c * 5 - o * 2 - p.mr * o * 10;
  const lx = mx0;
  const ly = my0 + c * 5 + o * 44 + p.mr * o * 6;
  const ticks = c > 0.4 && !p.gasp;
  fr.ticks = ticks
    ? show({ d: `M${f(Lx - 2)} ${f(Ly - 5)} Q${f(Lx - 6)} ${f(Ly)} ${f(Lx - 2)} ${f(Ly + 5)}M${f(Rx + 2)} ${f(Ry - 5)} Q${f(Rx + 6)} ${f(Ry)} ${f(Rx + 2)} ${f(Ry + 5)}`})
    : HIDE;
  fr.mLine = HIDE;
  fr.mOpen = HIDE;
  fr.teeth = HIDE;
  fr.tongue = HIDE;
  fr.gasp = HIDE;
  fr.gaspIn = HIDE;
  if (o < 0.06) {
    fr.mLine = show({ d: `M${f(Lx)} ${f(Ly)} Q${f(ux)} ${f(uy + c * 3)} ${f(Rx)} ${f(Ry)}` });
  } else if (p.gasp) {
    const orx = 13 + o * 7;
    const ory = 5 + o * 12;
    const ocy = my0 + 4 + ory * 0.5;
    fr.gasp = show({ cx: f(mx0), cy: f(ocy), rx: f(orx), ry: f(ory) });
    if (o > 0.3) fr.gaspIn = show({ cx: f(mx0), cy: f(ocy + ory * 0.55), rx: f(orx * 0.6), ry: f(ory * 0.3) });
  } else {
    const d = `M${f(Lx)} ${f(Ly)} Q${f(ux)} ${f(uy)} ${f(Rx)} ${f(Ry)} Q${f(lx)} ${f(ly)} ${f(Lx)} ${f(Ly)}Z`;
    fr.mOpen = show({ d });
    fr.mClip = { d };
    const T2 = 4 + o * 7;
    fr.teeth = show({ d: `M${f(Lx - 4)} ${f(Ly - 6)} Q${f(ux)} ${f(uy - 6)} ${f(Rx + 4)} ${f(Ry - 6)} L${f(Rx + 4)} ${f(Ry + T2)} Q${f(ux)} ${f(uy + T2)} ${f(Lx - 4)} ${f(Ly + T2)}Z` });
    if (o > 0.25) {
      const ay = (Ly + 2 * ly + Ry) / 4;
      fr.tongue = show({ cx: f(lx + w * 0.04), cy: f(ay + 2), rx: f(w * 0.22), ry: f(4 + o * 5) });
    }
  }

  // Hands and the magnifying glass: above 48px only. The lens is the
  // approved sketch's outlined rim and handle, centred on the left eye.
  if (s.hands) {
    fr.lens = p.lens ? show({ transform: `translate(${f(77 + fx)} ${f(82 + fy)})` }) : HIDE;
    handFrame(fr, "L", p.hLx, p.hLy, p.hLa, p.hLt);
    handFrame(fr, "R", p.hRx, p.hRy, p.hRa, p.hRt);
  }
  return fr;
}

/** The still of a state: one pose, nothing following the pointer. */
export function stillPose(st: MarloState): Pose {
  return pose(st, KEY_T[st], KEY_T[st], NO_LOOK);
}

export function stillFrame(st: MarloState, s: FaceStyle): Frame {
  return frameOf(stillPose(st), s);
}

/**
 * One face's motion: springs every number toward the pose (reference Rig).
 * Under reduced motion the face is only ever painted with stillFrame.
 */
export class FaceRig {
  private x: Partial<Record<NumKey, number>> = {};
  private v: Partial<Record<NumKey, number>> = {};
  state: MarloState;
  t0: number;

  constructor(state: MarloState, now: number) {
    this.state = state;
    this.t0 = now;
    this.snap(stillPose(state));
  }

  setState(st: MarloState, now: number) {
    if (st === this.state) return;
    this.state = st;
    this.t0 = now;
  }

  /** Jump to the still of the current state and stop every spring. */
  rest(): Pose {
    const p = stillPose(this.state);
    this.snap(p);
    return p;
  }

  private snap(p: Pose) {
    for (const k of NUM) {
      this.x[k] = p[k];
      this.v[k] = 0;
    }
  }

  /**
   * Advance by dt seconds toward the live pose, or toward the still when
   * settling. Returns the drawn pose and whether the springs have come to rest.
   */
  step(now: number, dt: number, look: Look, settling: boolean): { pose: Pose; rested: boolean } {
    const target = settling ? stillPose(this.state) : pose(this.state, (now - this.t0) / 1000, now / 1000, look);
    const [K0, D] = LC.spring;
    const out = { ...target };
    let rested = true;
    for (const k of NUM) {
      const K = K0 * (k.charAt(0) === "m" ? 2.2 : 1);
      const xv = this.x[k] ?? target[k];
      let vv = this.v[k] ?? 0;
      vv += (target[k] - xv) * K * dt;
      vv *= Math.exp(-D * dt);
      const nx = xv + vv * dt;
      this.x[k] = nx;
      this.v[k] = vv;
      out[k] = nx;
      if (Math.abs(target[k] - nx) > 0.02 || Math.abs(vv) > 0.05) rested = false;
    }
    if (settling && rested) {
      this.snap(target);
      return { pose: target, rested: true };
    }
    return { pose: out, rested: false };
  }
}
