import type { Look, MeshBatch } from './MeshBatch';
import { FX } from './MeshBatch';
import type { BikeFrame } from './bikeFrame';
import { LETTERS } from './letters';
import { mesh2d, soft } from './mesh2d';

/** The pieces that motorbikes are made of. Everything is in the bike's own frame: it faces +z, stands on y = 0, +x is the rider's left, in metres. */
export type P3 = [number, number, number];
export const BLACK = '#23222b', DARK = '#33313c', CARBON = '#302f3a', STEEL = '#8b91a0', CHROME = '#ccd1da', IRON = '#5a5f6d', GOLD = '#d9a441', LAMP = '#fff3cf', TAIL = '#ff4a42', AMBER = '#ff9a3c', LEATHER = '#3a2c30';
export const hull = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', ...o }), bare = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'none', ...o }), shine = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', fx: FX.GLOSS, ...o });
const H = Math.PI / 2;

/** A cylinder lying across the bike, from x0 to x1. */
export const across = (b: MeshBatch, x0: number, x1: number, y: number, z: number, r: number, k: Look, r1 = r, seg = 14): void => b.at(x0, y, z, 0, () => b.cyl(r, r1, Math.abs(x1 - x0), 0, 0, 0, k, seg), 0, -Math.sign(x1 - x0) * H);
type Row = [number, number[][]];
/** From which side a drawing is laid on a skin: 's' its flank as [z, y], 'n' from the front and 'b' from behind as [x, y], 't' from above as [x, z]. */
export type Side = 's' | 'n' | 'b' | 't';
/** Anything that can be drawn on: where a point of the drawing lands, and which way is out there. Always on the rider's left; the other side mirrors it. */
export interface Skin { hit(view: Side, u: number, v: number): { p: number[]; n: number[] } }
const AXES: Record<Side, [number, number, number, number]> = { s: [2, 1, 0, 1], n: [0, 1, 2, 1], b: [0, 1, 2, -1], t: [0, 2, 1, 1] }, unit = (v: number[]): number[] => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map(q => q / l); };
/** A curved body, the same on both sides: for each z half an outline, from the top centre round to the bottom centre, as [x, y] or [x, y, dz]. Smooth curves run through all of it. */
export class Form implements Skin {
  readonly P: number[][][]; private readonly N: number[][][];
  constructor(rows: Row[], along = 3, round = 2, /** the axis the rows are stacked along: 2 along the bike, 1 upwards (then an outline runs from the front round to the back, as [x, z]) */ axis: 1 | 2 = 2) {
    const half = rows.map(([z, p]) => p.map(q => axis === 2 ? [q[0], q[1], z + (q[2] ?? 0)] : [q[0], z + (q[2] ?? 0), q[1]])), m = half.length, n = half[0].length, out: number[][][] = [];
    // along the bike: a curve that never swings past the rows it joins
    const slope = (j: number, i: number, k: number) => { if (!j || j === m - 1) { const a = j ? j - 1 : 0; return half[a + 1][i][k] - half[a][i][k]; } const a = half[j][i][k] - half[j - 1][i][k], b = half[j + 1][i][k] - half[j][i][k]; return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    for (let j = 0; j < m; j++) for (let s = 0; s < (j < m - 1 ? along : 1); s++) { const t = s / along, u = t * t * (3 - 2 * t); out.push(half[j].map((p, i) => p.map((v, k) => { if (!s) return v; if (k === axis) return v + (half[j + 1][i][k] - v) * t; const w = half[j + 1][i][k]; return v * (1 - u) + w * u + slope(j, i, k) * (t * t * t - 2 * t * t + t) + slope(j + 1, i, k) * (t * t * t - t * t); }))); }
    this.P = out.map(p => { const all = [...p, ...p.slice(1, -1).reverse().map(q => [-q[0], q[1], q[2]])], c = all.length; return all.flatMap((b, i) => { if (round === 1) return [b]; const a = all[(i + c - 1) % c], d = all[(i + 1) % c], e = all[(i + 2) % c]; return Array.from({ length: round }, (_, s) => { const t = s / round; return [0, 1, 2].map(k => .5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t)); }); }); }); void n;
    const J = this.P.length, I = this.P[0].length; this.N = this.P.map((r, j) => r.map((p, i) => { const a = this.P[Math.max(0, j - 1)][i], b = this.P[Math.min(J - 1, j + 1)][i], c = r[(i + 1) % I], d = r[(i + I - 1) % I], u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - d[k]); let q = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); const mid = [0, 1, 2].map(k => r.reduce((s, e) => s + e[k], 0) / I); if ((p[0] - mid[0]) * q[0] + (p[1] - mid[1]) * q[1] + (p[2] - mid[2]) * q[2] < 0) q = q.map(e => -e); return q; }));
  }
  draw(b: MeshBatch, k: Look, cap?: string): this { b.loft(this.P, k, cap); return this; }
  hit(view: Side, u: number, v: number): { p: number[]; n: number[] } {
    const { P, N } = this, [A, B, D, way] = AXES[view]; let best = -1e9, p: number[] | null = null, n: number[] = [], near = 1e9, np = P[0][0], nn = N[0][0];
    for (let j = 0; j < P.length - 1; j++) for (let i = 0, I = P[0].length; i < I; i++) { const e = (i + 1) % I, q = [P[j][i], P[j][e], P[j + 1][e], P[j + 1][i]], m = [N[j][i], N[j][e], N[j + 1][e], N[j + 1][i]]; { const d = (q[0][A] - u) ** 2 + (q[0][B] - v) ** 2; if (d < near - 1e-7 || (d < near + 1e-7 && q[0][D] * way > np[D] * way)) { near = d; np = q[0]; nn = m[0]; } }
      for (const [x, y, z] of [[0, 1, 2], [0, 2, 3]]) { const a = q[x], b = q[y], c = q[z], d = (b[B] - c[B]) * (a[A] - c[A]) + (c[A] - b[A]) * (a[B] - c[B]); if (Math.abs(d) < 1e-12) continue; const s = ((b[B] - c[B]) * (u - c[A]) + (c[A] - b[A]) * (v - c[B])) / d, t = ((c[B] - a[B]) * (u - c[A]) + (a[A] - c[A]) * (v - c[B])) / d, w = 1 - s - t; if (s < -1e-4 || t < -1e-4 || w < -1e-4) continue; const h = (a[D] * s + b[D] * t + c[D] * w) * way; if (h > best) { best = h; p = [0, 1, 2].map(k => a[k] * s + b[k] * t + c[k] * w); n = unit([0, 1, 2].map(k => m[x][k] * s + m[y][k] * t + m[z][k] * w)); } } }
    // the flat ends belong to the skin too
    if (D === 2) for (const j of [0, P.length - 1]) { const r = P[j], c = [0, 1, 2].map(k => r.reduce((s, e) => s + e[k], 0) / r.length), dir = j ? Math.sign(P[j][0][2] - P[j - 1][0][2]) : Math.sign(P[0][0][2] - P[1][0][2]); if (dir !== way) continue; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], d = (b[B] - c[B]) * (a[A] - c[A]) + (c[A] - b[A]) * (a[B] - c[B]); if (Math.abs(d) < 1e-12) continue; const s = ((b[B] - c[B]) * (u - c[A]) + (c[A] - b[A]) * (v - c[B])) / d, t = ((c[B] - a[B]) * (u - c[A]) + (a[A] - c[A]) * (v - c[B])) / d, w = 1 - s - t; if (s < -1e-4 || t < -1e-4 || w < -1e-4) continue; const h = (a[D] * s + b[D] * t + c[D] * w) * way; if (h > best) { best = h; p = [0, 1, 2].map(k => a[k] * s + b[k] * t + c[k] * w); n = [0, 0, way]; } } }
    return p ? { p, n } : { p: np, n: nn };
  }
}
/** A panel of the fairing: an outline seen from the side, and how far out from the middle it stands at [z, y]. */
export class Sheet implements Skin {
  constructor(readonly out: (z: number, y: number) => number) {}
  hit(_view: Side, z: number, y: number): { p: number[]; n: number[] } { const f = this.out, e = .004; return { p: [f(z, y), y, z], n: unit([1, -(f(z, y + e) - f(z, y - e)) / (2 * e), -(f(z + e, y) - f(z - e, y)) / (2 * e)]) }; }
  /** Cuts the panel out, on both sides, with an edge `thick` deep. */
  draw(b: MeshBatch, pts: number[][], k: Look, o: { round?: boolean; thick?: number; lift?: number; only?: 1 | -1 } = {}): this { mark(b, this, 's', pts, k.c, { ...k, ...o, line: k.ink !== 'none', thick: o.thick ?? .016, lift: o.lift ?? 0 }); return this; }
}
/** How far out a panel stands, from a few rows: for each z, [y, x] from its top edge to the bottom. Smooth in between. */
export function spread(rows: [number, [number, number][]][]): (z: number, y: number) => number {
  const ease = (a: number, b: number, t: number) => a + (b - a) * t * t * (3 - 2 * t), R = rows.slice().sort((a, b) => a[0] - b[0]), at = (r: [number, number][], y: number) => { if (y >= r[0][0]) return r[0][1]; for (let i = 1; i < r.length; i++) if (y >= r[i][0]) return ease(r[i][1], r[i - 1][1], (y - r[i][0]) / (r[i - 1][0] - r[i][0])); return r[r.length - 1][1]; };
  return (z, y) => { if (z <= R[0][0]) return at(R[0][1], y); for (let i = 1; i < R.length; i++) if (z <= R[i][0]) return ease(at(R[i - 1][1], y), at(R[i][1], y), (z - R[i - 1][0]) / (R[i][0] - R[i - 1][0])); return at(R[R.length - 1][1], y); };
}
interface Mark extends Omit<Partial<Look>, 'c'> { lift?: number; /** rounded corners */ round?: boolean; /** ink round it */ line?: boolean; thick?: number; /** on one side only: 1 is the rider's left */ only?: 1 | -1 }
/** A coloured shape on a skin, on both sides. From in front, behind or above, an outline that starts and ends on the middle line becomes one shape across it. */
export function mark(b: MeshBatch, on: Skin, view: Side, pts: number[][], c: string, o: Mark = {}): void {
  let P = pts, flips: boolean[] = [false, true]; if (view !== 's' && Math.abs(pts[0][0]) < 1e-6 && Math.abs(pts[pts.length - 1][0]) < 1e-6) { P = [...pts, ...pts.slice(1, -1).reverse().map(q => [-q[0], q[1]])]; flips = [false]; } if (o.only) flips = [o.only < 0];
  const { V, rim, tri } = mesh2d(o.round ? soft(P) : P, o.thick ? .05 : .026), S = V.map(([u, v]) => { const m = view !== 's' && u < 0, h = on.hit(view, m ? -u : u, v), s = m ? -1 : 1, n = [h.n[0] * s, h.n[1], h.n[2]], d = o.lift ?? .005; return { p: [h.p[0] * s + n[0] * d, h.p[1] + n[1] * d, h.p[2] + n[2] * d], n }; }), k: Look = { ...o, c, ink: 'none' };
  for (const f of flips) { const W = f ? S.map(({ p, n }) => ({ p: [-p[0], p[1], p[2]], n: [-n[0], n[1], n[2]] })) : S; b.patch(W.map(r => r.p), W.map(r => r.n), tri, k); const edge = W.slice(0, rim);
    if (o.thick) { const low = edge.map(({ p, n }) => p.map((v, i) => v - n[i] * o.thick!)), N = edge.map((e, i) => { const a = edge[(i + rim - 1) % rim].p, c2 = edge[(i + 1) % rim].p, t = [0, 1, 2].map(j => c2[j] - a[j]), m = e.n; return unit([t[1] * m[2] - t[2] * m[1], t[2] * m[0] - t[0] * m[2], t[0] * m[1] - t[1] * m[0]]); }), T: number[][] = []; for (let i = 0; i < rim; i++) { const j = (i + 1) % rim; T.push([i, j, i + rim], [j, j + rim, i + rim]); } b.patch([...edge.map(e => e.p), ...low], [...N, ...N], T, k); b.polyline(low, true, true); }
    if (o.line !== false) b.polyline(edge.map(({ p, n }) => p.map((v, i) => v + n[i] * .001)), true, !o.thick); }
}
const trace = (on: Skin, view: Side, pts: number[][], lift: number, round?: boolean): number[][] => { const out: number[][] = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / (round ? .03 : .05))); for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n, z = pts[Math.max(0, i - 1)], y = pts[Math.min(pts.length - 1, i + 2)], g = (k: number) => round ? .5 * (2 * a[k] + (c[k] - z[k]) * t + (2 * z[k] - 5 * a[k] + 4 * c[k] - y[k]) * t * t + (3 * a[k] - z[k] - 3 * c[k] + y[k]) * t * t * t) : a[k] + (c[k] - a[k]) * t, u = g(0), m = view !== 's' && u < 0, h = on.hit(view, m ? -u : u, g(1)), s = m ? -1 : 1; out.push([(h.p[0] + h.n[0] * lift) * s, h.p[1] + h.n[1] * lift, h.p[2] + h.n[2] * lift]); } } return out; };
/** A line on a skin, on both sides: ink (`c` null), or a round moulding of radius r. */
export function line(b: MeshBatch, on: Skin, view: Side, pts: number[][], c: string | null, r = .004, o: { round?: boolean; only?: 1 | -1; glow?: number; ink?: Look['ink']; lift?: number } = {}): void { const p = trace(on, view, pts, o.lift ?? (c ? r * .3 : .003), o.round); for (const s of o.only ? [o.only] : view !== 's' && pts.every(q => Math.abs(q[0]) < 1e-6) ? [1] : [1, -1]) { const q = p.map(e => [e[0] * s, e[1], e[2]]); if (c) b.bar(q, r, { c, ink: o.ink ?? 'none', glow: o.glow }, 5, q.length); else b.polyline(q, false, true); } }
/** A word on the flanks, to be read from either side, with its middle at [z, y]. */
export function word(b: MeshBatch, on: Skin, text: string, z: number, y: number, size: number, c: string, o: { slant?: number; weight?: number; tilt?: number; only?: 1 | -1; /** how far it stands off the skin */ lift?: number } = {}): void {
  const step = size * .92, w = step * (text.length - 1); for (const s of o.only ? [o.only] : [1, -1] as const) [...text].forEach((l, i) => { for (const stroke of LETTERS[l] ?? []) { const p = stroke.split(' ').map(q => { const v = (+q[1] / 4 - .5) * size, u = i * step - w / 2 + (+q[0] / 2 - .5) * size * .62 + v * (o.slant ?? .2); return [z - s * u, y + v + (o.tilt ?? 0) * u * s]; }); for (let j = 0; j < p.length - 1; j++) { const t = trace(on, 's', [p[j], p[j + 1]], o.lift ?? .003).map(e => [e[0] * s, e[1], e[2]]); b.bar(t, size * (o.weight ?? .10), { c, ink: 'none' }, 4, t.length - 1); } } });
}
/** A body symmetrical about the middle: for each z, half an outline from the top centre round to the bottom centre as [x, y] or [x, y, dz]. */
export const body = (b: MeshBatch, rows: Row[], k: Look, cap?: string): Form => new Form(rows).draw(b, k, cap);
/** A rounded body: for each z, its top, half its width, and its bottom. */
export const pod = (b: MeshBatch, rows: [number, number, number, number][], k: Look, full = .55, cap?: string): Form => body(b, rows.map(([z, t, w, l]) => [z, [[0, t], [w * .52, t - (t - l) * .05], [w * .90, t - (t - l) * .24], [w, t - (t - l) * full], [w * .80, l + (t - l) * .12], [0, l]]]), k, cap);
/** A curved panel on one side: for each z, its top and bottom edge and how far out it stands. */
export const blade = (b: MeshBatch, s: number, rows: number[][], k: Look, thick = .022): void => b.loft(rows.map(([z, top, bot, x, out]) => [[s * x, top, z], [s * (x + out), top + (bot - top) * .38, z], [s * (x + out * .7), top + (bot - top) * .75, z], [s * (x - .012), bot, z], [s * (x - thick - .012), bot, z], [s * (x - thick), top, z]]), k);

export interface WheelStyle { /** the rim, and the spokes */ rim: string; spoke?: string; kind: 'cast' | 'star' | 'wire' | 'disc'; n?: number; /** a coloured line round the rim */ band?: string; /** knobbly tyre */ knob?: boolean; /** height of the tyre */ tyre?: number; white?: boolean }
export function wheel(b: MeshBatch, { z, r }: { z: number; r: number }, half: number, o: WheelStyle): void {
  const rim = r - (o.tyre ?? .085), ring = (rad: number, x: number, w: number, k: Look, seg = 5) => b.bar(Array.from({ length: 23 }, (_, i): P3 => { const a = i / 22 * Math.PI * 2; return [x, Math.sin(a) * rad, Math.cos(a) * rad]; }), w, k, seg, 28);
  b.at(0, r, z, 0, () => {
    b.at(0, 0, 0, 0, () => { b.lathe([[rim, -half * .86], [rim + .03, -half], [r - .030, -half * .94], [r - .008, -half * .55], [r, 0], [r - .008, half * .55], [r - .030, half * .94], [rim + .03, half], [rim, half * .86]], 0, 0, 0, hull(BLACK), 28); b.lathe([[rim, half * .86], [rim - .014, 0], [rim, -half * .86]], 0, 0, 0, bare(o.rim), 28); }, 0, -H);
    for (const s of [-1, 1]) { if (o.white) b.at(0, 0, 0, 0, () => b.lathe([[r - .026, s * half * .97], [rim + .024, s * half * 1.03]], 0, 0, 0, bare('#f6efe0'), 28), 0, -H); ring(rim + .003, s * half * .86, .0085, bare(o.band ?? o.rim)); }
    if (o.knob) for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; b.at(0, Math.sin(a) * (r - .004), Math.cos(a) * (r - .004), 0, () => b.box(half * (i % 2 ? 1.5 : 1.0), .018, .030, 0, 0, 0, bare('#1c1b22')), H - a); }
    across(b, -half * .8, half * .8, 0, 0, .042, hull(o.spoke ?? STEEL), .042, 12); const n = o.n ?? 5, c = hull(o.spoke ?? '#4a4954');
    if (o.kind === 'cast') for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.bar([[0, Math.sin(a) * .03, Math.cos(a) * .03], [0, Math.sin(a) * rim * .6, Math.cos(a) * rim * .6]], .020, c, 5); for (const d of [-.20, .20]) b.bar([[0, Math.sin(a) * rim * .5, Math.cos(a) * rim * .5], [0, Math.sin(a + d) * (rim + .004), Math.cos(a + d) * (rim + .004)]], .0135, c, 5); }
    else if (o.kind === 'star') for (let i = 0; i < n; i++) b.at(0, 0, 0, 0, () => { b.loft([[.030, .034, .026], [rim * .55, .026, .020], [rim + .004, .012, .016]].map(([y, w, d]) => [[d, y, -w], [d, y, -w * .4], [d * .55, y, 0], [d, y, w * .4], [d, y, w], [-d, y, w], [-d, y, w * .4], [-d * .55, y, 0], [-d, y, -w * .4], [-d, y, -w]]), c); for (const s of [-1, 1]) for (const e of [-1, 1]) b.bar([[s * .027, .045, e * .024], [s * .022, rim * .55, e * .0185], [s * .017, rim - .004, e * .009]], .0028, bare('#c9ced6'), 4, 4); }, i / n * Math.PI * 2);
    else if (o.kind === 'wire') for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, d = i % 2 ? .34 : -.34, s = i % 4 < 2 ? 1 : -1; b.bar([[s * half * .62, Math.sin(a) * .036, Math.cos(a) * .036], [0, Math.sin(a + d) * rim, Math.cos(a + d) * rim]], .0042, bare(o.spoke ?? CHROME), 3); }
    else for (const s of [-1, 1]) { b.at(0, 0, 0, 0, () => { b.lathe([[rim, s * half * .80], [rim * .72, s * half * .42], [rim * .5, s * half * .66], [0, s * half * .74]], 0, 0, 0, shine(o.rim), 20); }, 0, -H); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.ball(.012, .02, .02, s * half * .52, Math.sin(a) * rim * .74, Math.cos(a) * rim * .74, bare(BLACK), 0, 5); } }
  });
}
/** A brake disc with its bell. */
export function brake(b: MeshBatch, { z, r }: { z: number; r: number }, x: number, size: number, bell = CARBON): void {
  const s = Math.sign(x) || 1; b.at(x, r, z, 0, () => { b.lathe([[size * .66, -.003], [size, -.003], [size, .003], [size * .66, .003], [size * .66, -.003]], 0, 0, 0, hull('#aeb3bd'), 26, false); b.lathe([[size * .70, .0035], [size * .40, .010], [.03, .010]], 0, 0, 0, bare(bell), 16); }, 0, -s * H);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, q = size * (i % 2 ? .76 : .90); b.ball(.002, .0065, .0065, x + s * .0035, r + Math.sin(a) * q, z + Math.cos(a) * q, bare(BLACK), 0, 4); }
}
/** A point on the line of the fork at height y. */
export const forkAt = (F: BikeFrame, y: number): number => F.front.z + (y - F.front.r) * F.rake.z / F.rake.y;
/** Two fork legs from the axle up to `top`: slim tubes below, sleeves above, and the two yokes that hold them. */
export function fork(b: MeshBatch, F: BikeFrame, x: number, top: number, o: { low?: string; high: string; at?: number; thick?: number; caliper?: string; flip?: boolean; boot?: string }): void {
  const r = F.front.r, m = o.at ?? .56, t = o.thick ?? .027, Z = (y: number, d = 0) => forkAt(F, y) - d;
  for (const s of [-1, 1]) { b.bar([[s * x, top, Z(top)], [s * x, m, Z(m)]], o.flip ? t * .72 : t, shine(o.flip ? CHROME : o.high), 9); b.bar([[s * x, m + .02, Z(m + .02)], [s * x, r - .01, Z(r - .01)]], o.flip ? t : t * .70, shine(o.flip ? o.high : o.low ?? '#c9ced6'), 9); if (o.boot) b.bar([[s * x, m + .14, Z(m + .14)], [s * x, m - .02, Z(m - .02)]], t * 1.15, hull(o.boot), 8); b.rbox(.040, .085, .066, s * x, r - .045, Z(r) - .004, .015, hull(o.flip ? o.high : CARBON)); if (o.caliper) b.rbox(.034, .095, .058, s * (x - .006), r + .045, Z(r) - .116, .014, hull(o.caliper)); }
  for (const y of [top - .02, Math.min(top - .20, .70)]) b.at(0, y, Z(y), 0, () => b.box(x * 2 + .05, .026, .070, 0, -.013, 0, { c: '#4b4a57', top: '#6d7280', ink: 'thin' }), Math.atan2(-F.rake.z, F.rake.y));
}
/** The handlebar, by way of `via` on each side, with grips, levers and maybe mirrors. */
export function bars(b: MeshBatch, F: BikeFrame, via: P3[], o: { c?: string; mirror?: string; guard?: string; grip?: string; r?: number; lift?: number } = {}): void {
  const G = F.grip, tube = shine(o.c ?? IRON);
  for (const s of [-1, 1]) {
    b.bar([...via.map(([x, y, z]): P3 => [s * x, y, z]), [s * (G.x - .05), G.y, G.z + .028]], o.r ?? .0125, tube, 7); const p = (t: number): P3 => [s * (G.x + .062 * t), G.y - .001 * t, G.z - .034 * t]; b.bar([p(-1), p(1)], .0195, hull(o.grip ?? BLACK), 9); b.bar([p(.98), p(1.14)], .0215, hull(o.c ?? STEEL), 9); b.rbox(.034, .030, .040, s * (G.x - .095), G.y - .016, G.z + .055, .010, hull(BLACK)); b.bar([[s * (G.x - .09), G.y - .01, G.z + .085], [s * (G.x - .03), G.y - .01, G.z + .082], [s * (G.x + .062), G.y - .018, G.z + .030]], .0065, hull('#aeb3bd'), 5);
    if (o.mirror) { const h = o.lift ?? .16; b.bar([[s * (G.x - .08), G.y + .01, G.z + .045], [s * (G.x - .02), G.y + h * .7, G.z + .075], [s * (G.x + .035), G.y + h, G.z + .07]], .0065, hull(o.mirror), 5); b.at(s * (G.x + .045), G.y + h + .012, G.z + .062, s * .10, () => { b.ball(.058, .042, .020, 0, 0, .004, shine(o.mirror!), 0, 7); b.ball(.048, .033, .008, 0, 0, -.014, bare('#9fb6c4'), 0, 6); }); }
    if (o.guard) b.loft([-1.25, -.4, .5, 1.2].map((t, i) => { const [x, y, z] = p(t), out = [.075, .095, .085, .03][i], h = [.030, .058, .055, .026][i]; return [[x, y + h, z + out], [x + s * .006, y, z + out + .014], [x, y - h, z + out], [x, y - h, z + out - .012], [x, y + h, z + out - .012]]; }), shine(o.guard));
  }
}
/** A round headlight that looks along +z. */
export function lamp(b: MeshBatch, x: number, y: number, z: number, r: number, shell: string, deep = r): void { b.at(x, y, z, 0, () => { b.lathe([[0, -deep], [r * .62, -deep * .82], [r * .96, -deep * .28], [r * 1.04, .0], [r * 1.02, .020], [r * .90, .026]], 0, 0, 0, shine(shell), 20); b.lathe([[r * .92, .016], [r * .60, .034], [0, .042]], 0, 0, 0, bare(LAMP, { glow: .75 }), 18); }, H); }
/** A number plate that faces back, leaning by `tilt`. */
export function plate(b: MeshBatch, y: number, z: number, tilt: number, w = .20, h = .11, text = 'ABRASH'): void { b.at(0, y, z, Math.PI, () => { b.rbox(w, h, .010, 0, -h / 2, 0, .004, { c: '#f6e7bf', ink: 'hull' }); const s = w * .17, d = w * .15; [...text].forEach((l, i) => { for (const k of LETTERS[l] ?? []) b.polyline(k.split(' ').map(q => [(i - (text.length - 1) / 2) * d + (+q[0] / 2 - .5) * s * .55, (+q[1] / 4 - .5) * s * 1.35, .0062]), false, false); }); }, tilt); }
/** An indicator on a short stalk. */
export const blinker = (b: MeshBatch, x: number, y: number, z: number, from: number, c = BLACK): void => { b.bar([[from, y, z], [x, y, z]], .008, hull(c), 5); b.ball(.022, .020, .030, x, y, z, hull(AMBER, { glow: .3 }), 0, 6); };
/** A finned cylinder leaning `tilt` forwards (and `side` outwards), with its head on top. */
export function barrel(b: MeshBatch, x: number, y: number, z: number, tilt: number, w: number, d: number, h: number, o: { fin: string; core?: string; head: string; n?: number; side?: number; round?: boolean }): void {
  b.at(x, y, z, 0, () => { const n = o.n ?? 6; if (o.round) b.cyl(w * .42, w * .42, h, 0, 0, 0, hull(o.core ?? DARK), 14); else b.box(w * .82, h, d * .82, 0, 0, 0, hull(o.core ?? DARK)); for (let i = 0; i < n; i++) { const q = .02 + (h - .03) * i / (n - 1); if (o.round) b.cyl(w * .52, w * .52, .010, 0, q, 0, bare(o.fin), 16); else b.box(w, .010, d, 0, q, 0, bare(o.fin)); } b.rbox(w * 1.02, h * .42, d * 1.02, 0, h, 0, Math.min(.03, h * .14), shine(o.head)); }, tilt, o.side ?? 0);
}
/** Part of a ring round a wheel, as a mudguard: from angle a to angle c (0 points forwards, a quarter turn points up), `w` half its width. */
export function guard(b: MeshBatch, { z, r }: { z: number; r: number }, a: number, c: number, w: number, gap: number, k: Look, o: { deep?: number; taper?: number; n?: number } = {}): void {
  const n = o.n ?? 11, R = r + gap, deep = o.deep ?? .05; b.loft(Array.from({ length: n }, (_, i) => { const t = i / (n - 1), q = a + (c - a) * t, u = w * (1 - (o.taper ?? .25) * Math.abs(2 * t - 1) ** 3), C = Math.cos(q), S = Math.sin(q), at = (x: number, d: number) => [x, r + S * (R + d), z + C * (R + d)]; return [at(-u, -deep), at(-u * .92, .0), at(-u * .5, .020), at(0, .026), at(u * .5, .020), at(u * .92, .0), at(u, -deep), at(u * .90, -deep), at(u * .8, -.012), at(0, .010), at(-u * .8, -.012), at(-u * .90, -deep)]; }), k);
}
/** Foot pegs on their brackets. */
export function pegs(b: MeshBatch, F: BikeFrame, from: P3, c = CARBON): void { const P = F.peg; for (const s of [-1, 1]) { b.bar([[s * from[0], from[1], from[2]], [s * (P.x - .06), P.y - .012, P.z]], .014, hull(c), 6); b.bar([[s * (P.x - .06), P.y - .012, P.z], [s * (P.x + .06), P.y - .018, P.z]], .013, hull(BLACK), 6); } }
/** A round spring and damper between two points. */
export function shock(b: MeshBatch, from: P3, to: P3, r: number, coil: string, core = IRON): void { b.bar([from, to], r * .55, hull(core), 7); const n = 9; for (let i = 1; i < n; i++) { const t = .12 + .76 * i / n, p = from.map((v, j) => v + (to[j] - v) * t) as P3, q = from.map((v, j) => v + (to[j] - v) * (t + .035)) as P3; b.bar([p, q], r, bare(coil), 8); } }
/** The side stand. */
export const prop = (b: MeshBatch, F: BikeFrame, c = BLACK): void => { const s = F.stand; b.bar([[s.x, s.y, s.z], [s.x + .10, .06, s.z + .01], [s.x + .125, .012, s.z + .07]], .013, hull(c), 6); };
