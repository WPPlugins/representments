/**
 * The brand kit's dry-brush Underline (films BrandKit UNDERLINES[2]) as one filled
 * outline for Satori, which cannot draw tapered strokes: the same cubic, 26-unit
 * width and "dry" taper, in the kit's 1000x80 art box. `weight` thickens it; the
 * link-preview card uses 2.3 so it still reads on a phone (card A2, founder 2026-11-07).
 */
const P = [[8, 48], [300, 34], [700, 34], [992, 38]] as const;
const W = 26;
const widthAt = (u: number) => 0.25 + 0.75 * Math.pow(1 - u, 0.35) * Math.pow(Math.min(u * 6, 1), 0.5);
const pt = (t: number): [number, number] => {
  const m = 1 - t;
  const c = (i: 0 | 1) => m * m * m * P[0][i] + 3 * m * m * t * P[1][i] + 3 * m * t * t * P[2][i] + t * t * t * P[3][i];
  return [c(0), c(1)];
};

// Arc-length table so u is a fraction of length, as the kit's pathLength=1 dashes are.
let table: { raw: [number, number][]; acc: number[] } | null = null;
function arc() {
  if (table) return table;
  const raw = Array.from({ length: 1001 }, (_, i) => pt(i / 1000));
  const acc = [0];
  for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  table = { raw, acc };
  return table;
}

/** The point at fraction u (0..1) of the stroke's length, in the 1000x80 box.
 *  The homepage lockup's Dot rides this as it writes the line. */
export function dryBrushAt(u: number): [number, number] {
  const { raw, acc } = arc();
  const d = Math.min(Math.max(u, 0), 1) * acc[acc.length - 1];
  const i = acc.findIndex((a) => a >= d);
  if (i <= 0) return raw[Math.max(i, 0)];
  const f = (d - acc[i - 1]) / (acc[i] - acc[i - 1]);
  return [raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * f, raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * f];
}

export function dryBrushPath(weight = 1, N = 240): string {
  const at = dryBrushAt;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const p = at(u);
    const q = at(Math.min(u + 0.001, 1));
    const o = at(Math.max(u - 0.001, 0));
    let dx = q[0] - o[0];
    let dy = q[1] - o[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const h = (weight * W * widthAt(u)) / 2;
    left.push([p[0] - dy * h, p[1] + dx * h]);
    right.push([p[0] + dy * h, p[1] - dx * h]);
  }
  const f = (a: [number, number]) => a.map((v) => v.toFixed(2)).join(" ");
  const r0 = Math.hypot(left[0][0] - right[0][0], left[0][1] - right[0][1]) / 2;
  const r1 = Math.hypot(left[N][0] - right[N][0], left[N][1] - right[N][1]) / 2;
  // Round caps at both ends, as the kit's round linecaps give.
  return `M${f(left[0])} L${left.slice(1).map(f).join(" L")} A${r1.toFixed(2)} ${r1.toFixed(2)} 0 0 1 ${f(right[N])} L${right
    .slice(0, -1)
    .reverse()
    .map(f)
    .join(" L")} A${r0.toFixed(2)} ${r0.toFixed(2)} 0 0 1 ${f(left[0])} Z`;
}
