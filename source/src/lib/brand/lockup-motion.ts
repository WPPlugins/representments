/**
 * The lockup's Dot, as a pure function of time (brand kit, films 2026-11-07;
 * homepage lockup approved 2026-11-08). The Dot is round and one size. It
 * drops onto the start of the underline under "every", bounces, writes the
 * dry-brush stroke riding its tip, then hops up and lands as the period of
 * representments.com. It squashes only on impact: during a contact it rests
 * on the spot, wide and flat, and in flight it is a circle.
 *
 * Reduced motion runs shorter and calmer, but it still moves (README,
 * "Motion"): every phase at 60% of its length, the drop and bounces a
 * quarter as high.
 */

export type Pt = { x: number; y: number };
export type LockupGeometry = {
  /** The Dot's centre at the start and end of the underline. */
  start: Pt;
  end: Pt;
  /** The Dot's centre when it sits as the wordmark's period. */
  period: Pt;
  /** The Dot's diameter, in px. */
  size: number;
  /** The Dot's centre at fraction u (0..1) along the underline. */
  along: (u: number) => Pt;
};
export type LockupFrame = {
  dot: { x: number; y: number; sx: number; sy: number } | null;
  /** How much of the underline is written, 0..1. */
  progress: number;
  done: boolean;
};

const BOUNCES = [
  { d: 0.2, h: 1 },
  { d: 0.14, h: 0.5 },
  { d: 0.09, h: 0.2 },
];
const SETTLE = BOUNCES.reduce((a, b) => a + b.d, 0);
/** How long a contact lasts, in seconds, and how far it flattens the Dot. */
const CONTACT = 0.03;
const SQUASH = 0.4;

function timeline(reduced: boolean) {
  const k = reduced ? 0.6 : 1;
  const fall = 0.5 * k;
  const settle = SETTLE * k;
  const writeAt = fall + settle + 0.08 * k;
  const write = 0.75 * k;
  const hopAt = writeAt + write + 0.12 * k;
  const hop = 0.55 * k;
  const landAt = hopAt + hop;
  return { k, fall, writeAt, write, hopAt, hop, landAt, end: landAt + settle };
}

export function lockupDuration(reduced: boolean): number {
  return timeline(reduced).end;
}

/** A bounce after a landing, `t` seconds in: the lift above the rest spot and
 *  the squash, which only happens while in contact, where the lift is zero. */
function settle(t: number, height: number, k: number) {
  let acc = 0;
  for (const b of BOUNCES) {
    const d = b.d * k;
    if (t < acc + d) {
      const u = (t - acc) / d;
      const contact = Math.min(t - acc, acc + d - t);
      if (contact < CONTACT * k) {
        const s = (1 - contact / (CONTACT * k)) * SQUASH * b.h;
        return { lift: 0, sx: 1 + s, sy: 1 - s };
      }
      return { lift: height * b.h * 4 * u * (1 - u), sx: 1, sy: 1 };
    }
    acc += d;
  }
  return { lift: 0, sx: 1, sy: 1 };
}

const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

export function lockupFrame(t: number, g: LockupGeometry, reduced: boolean): LockupFrame {
  const T = timeline(reduced);
  const calm = reduced ? 0.25 : 1;
  if (t < 0) return { dot: null, progress: 0, done: false };
  if (t < T.fall) {
    const u = t / T.fall;
    const drop = g.size * 20 * calm;
    return { dot: { x: g.start.x, y: g.start.y - drop * (1 - u * u), sx: 1, sy: 1 }, progress: 0, done: false };
  }
  if (t < T.writeAt) {
    const b = settle(t - T.fall, g.size * 3 * calm, T.k);
    return { dot: { x: g.start.x, y: g.start.y - b.lift, sx: b.sx, sy: b.sy }, progress: 0, done: false };
  }
  if (t < T.hopAt) {
    const progress = easeInOut(Math.min((t - T.writeAt) / T.write, 1));
    return { dot: { ...g.along(progress), sx: 1, sy: 1 }, progress, done: false };
  }
  if (t < T.landAt) {
    const u = (t - T.hopAt) / T.hop;
    // High enough that the peak clears the name above the line.
    const height = (g.end.y - g.period.y) * 0.5 + g.size * 9 * (reduced ? 0.5 : 1);
    return {
      dot: { x: g.end.x + (g.period.x - g.end.x) * u, y: g.end.y + (g.period.y - g.end.y) * u - height * 4 * u * (1 - u), sx: 1, sy: 1 },
      progress: 1,
      done: false,
    };
  }
  const b = settle(t - T.landAt, g.size * 0.6 * calm, T.k);
  return { dot: { x: g.period.x, y: g.period.y - b.lift, sx: b.sx, sy: b.sy }, progress: 1, done: t >= T.end };
}
