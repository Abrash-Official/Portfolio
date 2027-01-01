import * as THREE from 'three';
import { FX, MeshBatch } from './MeshBatch';
import type { Look } from './MeshBatch';
import { LETTERS } from './letters';
import { mesh2d, soft } from './mesh2d';

/**
 * Builds a car body from a few curves. Everything is in the car's own frame: it faces +z, +x is its left, it stands on y = 0, in metres.
 * The body is one skin of cross-sections: `q` runs from the sill (0) over the widest point (.4) and the crest of the wings (.62) to the middle of the bonnet (1). A cabin with real windows stands on it.
 * Lamps, grilles and vents are drawn like on a blueprint, seen from the front, the back, the side or above, and laid on to that skin (`patch`, `ink`, `tube`).
 */
type Keys = [number, number][]; type Keys3 = [number, number, number][];
/** Where a drawing is seen from. `n`ose and `b`ack: [x, y]; `s`ide: [z, y]; `t`op: [x, z]; `cs`, `ct`: the same on the cabin. */
export type View = 'n' | 'b' | 's' | 't' | 'cs' | 'ct';
export interface Greenhouse {
  /** front and back end, along the middle */ a: number; c: number; /** half width at its foot */ w: Keys; /** height along the middle */ h: Keys;
  /** the line over the side windows, [z, x, y]: up the windscreen pillar, along the roof, down at the back */ rail: Keys3;
  /** side windows, [z, bottom, top], as shares of the height from the foot to the rail */ win: Keys3[]; /** windscreen: from the roof down to here */ screen: [number, number]; /** rear window */ rear?: [number, number]; /** width of the pillars beside them, as a share */ post?: number; crown?: number;
}
export interface Shape {
  /** tail and nose */ z0: number; z1: number;
  /** half width, height of the widest point, of the lower edge, and of the middle line, all along z */ w: Keys; mid: Keys; low: Keys; top: Keys;
  /** how square a section is: 2 is an ellipse, 6 nearly a box */ square: Keys; /** how far the sills are pulled in, as a share of the width */ tuck?: number;
  /** wheels: where, how big, how wide, how far out, and how much air is above them */ front: Wheel; rear: Wheel;
  /** the crest of the wings, along z: half width and height. With it, `square` says how round the way up to it is. */ sx?: Keys; sy?: Keys; /** how hollow the flanks are */ cave?: Keys;
  /** a cabin drawn line by line */ house?: Greenhouse;
  /** cabin: z of the foot of the windscreen, the front and back edge of the roof, and the foot of the rear window; its middle line, half width at the foot, and squareness */
  cabin?: { a: number; f: number; r: number; c: number; h: Keys; w: Keys; square: number; /** how high the side windows reach, 0 to 1 */ side: number; /** how thick the pillars are */ post: number; /** middle pillar */ b?: number; /** rear window: glass, or painted */ back: 'glass' | string };
}
export interface Wheel { z: number; r: number; w: number; x: number; gap?: number }
export interface Paint { body: string; roof?: string; post?: string; seat: string; dash: string; rim: string; /** where colours change along z, so that the edge is clean */ cuts?: number[]; /** the lid behind the roof, from this z back */ behind?: number; deck?: string; /** another colour on part of the body */ tone?: (z: number, q: number) => string | undefined }
type Vec = number[];
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), H = Math.PI / 2, BLACK = '#25222b', DARK = '#1b1a22';
/** A smooth curve through the given points that never overshoots. */
export function curve(k: Keys): (z: number) => number {
  const K = [...k].sort((a, b) => a[0] - b[0]), n = K.length; if (n === 1) return () => K[0][1]; const d = K.slice(1).map((p, i) => (p[1] - K[i][1]) / (p[0] - K[i][0])), m = K.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return z => { if (z <= K[0][0]) return K[0][1]; if (z >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (z > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], t = (z - K[i][0]) / h, a = t * t * (3 - 2 * t); return K[i][1] * (1 - a) + K[i + 1][1] * a + h * (m[i] * t * (1 - t) ** 2 - m[i + 1] * t * t * (1 - t)); };
}
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a: Vec): Vec => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const CREST = .62, ROWS = [0, .7, 1.4, 2, 2.25, 2.5, 2.75, 3, 3.2, 3.45, 3.7, 4];
/** From the crest to the middle: a hollow with a flat floor if the wings stand higher, else an arched lid. */
const ease = (u: number, hollow: boolean): number => hollow ? u * u * (3 - 2 * u) : 1 - (1 - u) ** 2;
/** The way into the car, seen from each side. */
const INTO: Record<View, Vec> = { n: [0, 0, -1], b: [0, 0, 1], s: [-1, 0, 0], cs: [-1, 0, 0], t: [0, -1, 0], ct: [0, -1, 0] };
/** A closed line through the points, drawn softly. */
/** Letters on a grid, two across and four up: each stroke is a row of points. */
export interface Stroke { /** draw it softly through the points */ round?: boolean; /** keep its corners sharp (mouldings) */ hard?: boolean; /** only on this side */ side?: 1 | -1; lift?: number }

interface Section { W: number; m: number; l: number; e: number; up: number; T: number; cave: number; X: number; Y: number; y: number; rim: number }
export class CarBody {
  readonly w: (z: number) => number; readonly mid: (z: number) => number; readonly low: (z: number) => number; readonly top: (z: number) => number; private readonly n: (z: number) => number; private readonly hc: (z: number) => number; private readonly hh: (z: number) => number; private readonly sx: ((z: number) => number) | null; private readonly sy: (z: number) => number; private readonly cave: (z: number) => number; private readonly rx: (z: number) => number; private readonly ry: (z: number) => number;
  constructor(readonly b: MeshBatch, readonly s: Shape, readonly paint: Paint, private readonly gloss: Omit<Look, 'c'> = { fx: FX.GLOSS, ink: 'hull' }, /** the colour of the roof from below */ private readonly lining: string | null = null) { this.w = curve(s.w); this.mid = curve(s.mid); this.low = curve(s.low); this.top = curve(s.top); this.n = curve(s.square); this.hc = curve(s.house?.w ?? s.cabin?.w ?? [[0, 0]]); this.hh = curve(s.house?.h ?? s.cabin?.h ?? [[0, 0]]); this.sx = s.sx ? curve(s.sx) : null; this.sy = curve(s.sy ?? [[0, 0]]); this.cave = curve(s.cave ?? [[0, 0]]); this.rx = curve((s.house?.rail ?? [[0, 0, 0]]).map(r => [r[0], r[1]])); this.ry = curve((s.house?.rail ?? [[0, 0, 0]]).map(r => [r[0], r[2]])); for (const w of [s.front, s.rear]) if (w.gap !== -1) this.humps.push([w.z, Math.max(0, w.r * 2 + (w.gap ?? .055) + .045 - (this.sx ? this.sy(w.z) : this.at(w.z, .7)[1]))]); }
  /** the panes of the door mirrors, left and right */ readonly glasses: { x: number; y: number; z: number; w: number; h: number; yaw: number }[] = [];
  /** low bonnets rise over the wheels: where, and how much */ private readonly humps: [number, number][] = [];
  /** All the feature lines at one place along the car. The same few places are asked for again and again, so they are kept. */
  private section(z: number): Section {
    let c = this.cuts.get(z); if (c) return c; if (this.cuts.size > 4000) this.cuts.clear(); let up = 0; for (const [a, h] of this.humps) if (h) up += h * Math.exp(-(((z - a) / .36) ** 2)); const W = this.w(z), m = this.mid(z);
    c = { W, m, l: this.low(z), e: 2 / this.n(z), up, T: this.top(z), cave: this.cave(z), X: this.sx ? Math.min(this.sx(z), W) : 0, Y: Math.max(this.sy(z) + up, m + .004), y: Math.max(this.sy(z), m + .004), rim: -1 }; this.cuts.set(z, c); return c;
  }
  private readonly cuts = new Map<number, Section>();
  /** A point of the body skin. `side`: 1 left, -1 right. */
  at(z: number, q: number, side = 1): Vec {
    const { W, m, l, e, up, T, cave, X, Y } = this.section(z); if (q < .4) { const t = q / .4; return [side * (W * (1 - (1 - (this.s.tuck ?? .94)) * (1 - t) ** 2) - cave * Math.sin(Math.PI * t)), l + (m - l) * t, z]; }
    if (!this.sx) { const f = (q - .4) / .6 * H; return [side * W * Math.pow(Math.max(0, Math.cos(f)), e), m + (T - m) * Math.pow(Math.sin(f), e) + up * Math.sin(2 * f), z]; }
    if (q < CREST) { const f = (q - .4) / (CREST - .4) * H; return [side * (X + (W - X) * Math.pow(Math.max(0, Math.cos(f)), e)), m + (Y - m) * Math.pow(Math.sin(f), e), z]; } const u = (q - CREST) / (1 - CREST); return [side * X * (1 - u), Y + (T - Y) * ease(u, Y > T), z];
  }
  /** Is this spot inside the body, in the section at `z`? */
  private holds(z: number, x: number, y: number): boolean {
    const { W, m, l, X, y: Y, T } = this.section(z); if (y < l || x > W) return false; if (x <= X && y > Math.min(Y, T) && y > Y + (T - Y) * ease(1 - x / X, Y > T)) return false; if (y <= m) return x <= this.flank(z, y); return y <= Y ? x <= X || x <= this.flank(z, y) : x <= X;
  }
  /** Half the width at a height. */
  private flank(z: number, y: number): number { const { W, m, l, X, y: Y, e, cave } = this.section(z); if (y <= m) { const t = clamp((y - l) / (m - l), 0, 1); return W * (1 - (1 - (this.s.tuck ?? .94)) * (1 - t) ** 2) - cave * Math.sin(Math.PI * t); } const f = Math.asin(Math.pow(clamp((y - m) / (Y - m), 0, 1), 1 / e)); return X + (W - X) * Math.pow(Math.max(0, Math.cos(f)), e); }
  /** Lays a point of a drawing on to the skin. */
  on(view: View, u: number, v: number): Vec {
    const { s } = this; if (view === 'n' || view === 'b') { const d = view === 'n' ? -1 : 1, z0 = view === 'n' ? s.z1 : s.z0, x = Math.abs(u); if (this.holds(z0, x, v)) return [u, v, z0]; let a = 0, b = .06; while (b < 1.5 && !this.holds(z0 + d * b, x, v)) { a = b; b += .06; } for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (this.holds(z0 + d * m, x, v)) b = m; else a = m; } return [u, v, z0 + d * b]; }
    if (view === 's') { for (const w of [s.front, s.rear]) if (w.gap !== -1) { const R = w.r + (w.gap ?? .055) + .002, dz = u - w.z, dy = v - w.r; if (dy < 0) { if (Math.abs(dz) < R) u = w.z + (Math.sign(dz) || 1) * R; } else { const d = Math.hypot(dz, dy); if (d < R) { const k = R / Math.max(d, .01); u = w.z + dz * k; v = w.r + dy * k; } } } let q = this.above(u, v); if (q > CREST) q = CREST; return this.at(u, q); }
    if (view === 't') { const x = Math.abs(u); let a = .4, b = 1; for (let i = 0; i < 15; i++) { const m = (a + b) / 2; if (this.at(v, m)[0] > x) a = m; else b = m; } return [u, this.at(v, a)[1], v]; }
    if (view === 'cs') { let a = 0, b = .5; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (this.cab(u, m)[1] < v) a = m; else b = m; } return this.cab(u, a); } const x = Math.abs(u); let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (this.cab(v, m)[0] > x) a = m; else b = m; } return [u, this.cab(v, a)[1], v];
  }
  private readonly spots = new Map<string, { p: Vec; n: Vec }>();
  /** A little above the skin, with the direction it faces. Left and right are alike, so each spot is worked out once. */
  private raised(view: View, u: number, v: number, lift: number): { p: Vec; n: Vec } {
    const lies = view === 's' || view === 'cs', m = !lies && u < 0 ? -1 : 1, key = view + (u * m).toFixed(5) + v.toFixed(5) + lift + '/' + this.sink + '/' + this.wall, k = this.spots.get(key) ?? this.lifted(view, u * m, v, lift); this.spots.set(key, k); return { p: [k.p[0] * m, k.p[1], k.p[2]], n: [k.n[0] * m, k.n[1], k.n[2]] };
  }
  private lifted(view: View, u: number, v: number, lift: number): { p: Vec; n: Vec } { const e = .008, p = this.on(view, u, v), a = minus(this.on(view, u + e, v), this.on(view, u - e, v)), b = minus(this.on(view, u, v + e), this.on(view, u, v - e)); let n = unit(cross(a, b)); const face = view === 'n' ? n[2] : view === 'b' ? -n[2] : view === 's' || view === 'cs' ? n[0] : n[1]; if (face < 0) n = [-n[0], -n[1], -n[2]]; if (!(Math.hypot(n[0], n[1], n[2]) > .5)) n = view === 'n' ? [0, 0, 1] : view === 'b' ? [0, 0, -1] : [0, 1, 0]; lift = lift * 1.5 + .004; if (this.wall !== null) { p[2] = this.wall; n = [0, 0, view === 'n' ? 1 : -1]; } else if (this.sink) { const d = INTO[view]; for (let i = 0; i < 3; i++) p[i] += d[i] * this.sink; } return { p: [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], n }; }
  /** Mirrors a drawing: one that begins and ends on the middle line becomes a single shape, any other is drawn on both sides. */
  private both(view: View, p: number[][], o: Stroke, open: boolean): { p: number[][]; flip: boolean }[] {
    if (view === 's' || view === 'cs') return (o.side ? [o.side] : [1, -1]).map(k => ({ p, flip: k < 0 })); const l = p.length - 1; if (Math.abs(p[0][0]) < 1e-6 && Math.abs(p[l][0]) < 1e-6 && !open || open && Math.abs(p[0][0]) < 1e-6) return [{ p: [...p, ...p.slice(open ? 1 : 1, open ? undefined : -1).map(q => [-q[0], q[1]]).reverse()].slice(0), flip: false }].map(q => open ? { p: [...p.slice(1).map(v => [-v[0], v[1]]).reverse(), ...p], flip: false } : q); return (o.side ? [o.side] : [1, -1]).map(k => ({ p: k > 0 ? p : p.map(q => [-q[0], q[1]]), flip: false }));
  }
  /** how far below the skin drawings lie at the moment, and the upright face they lie on instead, if any */ private sink = 0; private wall: number | null = null; private from = 0;
  /**
   * An opening cut into the skin: walls go in, and a floor lies `deep` below it, or upright at z = `to`. Whatever `fill` draws lies on that floor.
   * `c` is the colour of the floor, `wall` of its sides.
   */
  dent(view: View, pts: number[][], deep: number, c: string, fill?: (() => void) | null, k: Omit<Look, 'c'> & Stroke & { wall?: string; to?: number; line?: boolean } = {}): void {
    const d = INTO[view], lies = view === 's' || view === 'cs', was = [this.sink, this.wall] as const, step = .045;
    for (const { p: raw, flip } of this.both(view, pts, k, false)) {
      const shape = k.round ? soft(raw) : raw, q: number[][] = []; shape.forEach((a, i) => { const b = shape[(i + 1) % shape.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let j = 0; j < n; j++) q.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); });
      const T = THREE.ShapeUtils.triangulateShape(shape.map(v => new THREE.Vector2(v[0], v[1])), []).map(t => t.map(i => shape[i])), s = flip ? -1 : 1, here = (u: number, v: number): Vec => { const p = this.on(view, u, v), w = this.wall; if (w !== null) p[2] = w; else for (let i = 0; i < 3; i++) p[i] += d[i] * this.sink; return p; };
      this.b.cut(this.from, T, (x, y, z) => lies ? [z, y] : view === 'n' || view === 'b' ? [x, y] : [x, z], (p, n) => { if (lies && p[0] * s < 0) return false; if (-(n[0] * s * d[0] + n[1] * d[1] + n[2] * d[2]) < .06) return false; const o = lies ? here(p[2], p[1]) : here(p[0], view === 'n' || view === 'b' ? p[1] : p[2]), far = (o[0] - (lies ? p[0] * s : p[0])) * d[0] + (o[1] - p[1]) * d[1] + (o[2] - p[2]) * d[2]; return Math.abs(far) < .06; });
      const area = q.reduce((a, v, i) => { const w = q[(i + 1) % q.length]; return a + v[0] * w[1] - w[0] * v[1]; }, 0), rim = q.map(v => { const p = here(v[0], v[1]); return [p[0] * s, p[1], p[2]]; }), low = rim.map(p => k.to !== undefined ? [p[0], p[1], k.to] : [p[0] + d[0] * deep * s, p[1] + d[1] * deep, p[2] + d[2] * deep]), N: Vec[] = q.map((_, i) => { const a = q[(i + q.length - 1) % q.length], e = q[(i + 1) % q.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, g = Math.sign(area) / l, u = -(e[1] - a[1]) * g, v = (e[0] - a[0]) * g; return lies ? [0, v, u] : view === 'n' || view === 'b' ? [u, v, 0] : [u, 0, v]; });
      const n = q.length, tri: number[][] = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri.push([i, j, i + n], [j, j + n, i + n]); } this.b.patch([...rim, ...low], [...N, ...N], tri, { c: k.wall ?? c, ink: 'none', fx: k.fx }); if (k.line !== false) this.b.polyline(rim.map(p => [p[0] - d[0] * .003 * s, p[1] - d[1] * .003, p[2] - d[2] * .003]), true, false);
    }
    if (k.to !== undefined) this.wall = k.to; else this.sink += deep; try { this.patch(view, pts, c, { ...k, line: false, lift: -.0026 }); fill?.(); } finally { [this.sink, this.wall] = was; }
  }
  /** A coloured shape on the skin, outlined in ink. */
  patch(view: View, pts: number[][], c: string, k: Omit<Look, 'c'> & Stroke & { line?: boolean } = {}): void {
    for (const { p: raw, flip } of this.both(view, pts, k, false)) { const { V, rim, tri } = mesh2d(k.round ? soft(raw) : raw);
      const S = V.map(v => { const r = this.raised(view, v[0], v[1], k.lift ?? .006); if (flip) { r.p[0] *= -1; r.n[0] *= -1; } return r; }); this.b.patch(S.map(r => r.p), S.map(r => r.n), tri, { ...k, c }); if (k.line !== false) this.b.polyline(S.slice(0, rim).map(r => { return [r.p[0] + r.n[0] * .002, r.p[1] + r.n[1] * .002, r.p[2] + r.n[2] * .002]; }), true, true); }
  }
  private along(view: View, pts: number[][], o: Stroke, lift: number): Vec[][] { return this.both(view, pts, o, true).map(({ p, flip }) => { const out: Vec[] = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .11)); for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n, z = p[Math.max(0, i - 1)], y = p[Math.min(p.length - 1, i + 2)], g = (k: number) => o.round ? .5 * (2 * a[k] + (b[k] - z[k]) * t + (2 * z[k] - 5 * a[k] + 4 * b[k] - y[k]) * t * t + (3 * a[k] - z[k] - 3 * b[k] + y[k]) * t * t * t) : a[k] + (b[k] - a[k]) * t, r = this.raised(view, g(0), g(1), lift).p; if (flip) r[0] *= -1; out.push(r); } } return out; }); }
  /** An ink line on the skin: a gap, a crease. */
  ink(view: View, pts: number[][], o: Stroke & { thick?: boolean } = {}): void { for (const l of this.along(view, pts, o, .006)) this.b.polyline(l, false, !o.thick); }
  /** A round moulding or a strip of light along the skin. */
  tube(view: View, pts: number[][], r: number, k: Look, o: Stroke = {}): void { for (const l of this.along(view, pts, o, o.lift ?? r * .4)) { if (!o.hard) { this.b.bar(l, r, { ink: 'hull', ...k }, 6, l.length * 2); continue; } l.slice(1).forEach((p, i) => { const a = l[i], n = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) || 1, e = r * .55 / n; this.b.bar([a.map((v, j) => v - (p[j] - v) * e), p.map((v, j) => v + (v - a[j]) * e)], r, { ink: 'hull', ...k }, 6); }); } }
  /** A net behind an opening: `box` is [x0, x1, y0, y1] on one side, drawn on both. */
  net(view: 'n' | 'b', box: number[], nx: number, ny: number, c = '#55525f', lift = .012): void { const [x0, x1, y0, y1] = box, k: Look = { c, ink: 'none' }; for (let i = 0; i < ny; i++) { const y = y0 + (y1 - y0) * (i + .5) / ny; this.tube(view, [[x0, y], [x1, y]], .0035, k, { lift }); } for (let i = 0; i < nx; i++) { const x = x0 + (x1 - x0) * (i + .5) / nx; this.tube(view, [[x, y0], [x, y1]], .0035, k, { lift }); } }
  /** Letters on the nose or the tail, `size` high, with the middle of the word at (x, y). Pale ones are little bars, without a colour they are ink. */
  write(view: 'n' | 'b', word: string, x: number, y: number, size: number, c: string | null, o: { gap?: number; lift?: number } = {}): void {
    const d = view === 'b' ? -1 : 1, step = size * (.62 + (o.gap ?? .30)), x0 = x - d * step * (word.length - 1) / 2; [...word].forEach((l, i) => { for (const line of LETTERS[l] ?? []) { const p = line.split(' ').map(q => [x0 + d * (i * step + (+q[0] / 2 - .5) * size * .62), y + (+q[1] / 4 - .5) * size]); if (c) this.tube(view, p, size * .095, { c, ink: 'none' }, { side: 1, lift: o.lift ?? .012 }); else this.ink(view, p, { side: 1, lift: o.lift }); } });
  }
  /** A number plate standing a little off the tail. */
  plateOn(x: number, y: number, z: number, w = .42, h = .115, word = 'ABRASH', c = '#f6e7bf'): void { const { b } = this; b.at(x, y, z, z < 0 ? Math.PI : 0, () => { b.rbox(w, h, .014, 0, 0, 0, .006, { c, ink: 'hull' }); const s = h * .56, step = s * .86; [...word].forEach((l, i) => { for (const line of LETTERS[l] ?? []) b.polyline(line.split(' ').map(q => [(i - (word.length - 1) / 2) * step + (+q[0] / 2 - .5) * s * .60, h / 2 + (+q[1] / 4 - .5) * s, .010]), false, true); }); }); }
  /** The floor under the tail, sweeping up towards its lower edge, with upright fins in the tunnel below it. `w`: half its width at the back; `out`: how far it reaches past the tail. */
  diffuser(w: number, xs: number[], out = .03, y1 = this.low(this.s.z0) + .02, deep = .17): void {
    const { b, s } = this, z1 = s.z0 - out, z0 = s.z0 + .62, y0 = .12, at = (t: number): [number, number] => [y0 + (y1 - y0) * (t * t * .55 + t * .45), z0 + (z1 - z0) * t], ring = (t: number): Vec[] => { const [y, z] = at(t), q = w * (.94 + .06 * t); return [[-q, y, z], [q, y, z], [q, y + .03, z], [-q, y + .03, z]]; };
    b.loft([0, .25, .5, .75, 1].map(ring), { c: '#34323d', ink: 'hull' }); for (const x of [...xs, -w + .012, w - .012]) { const [ya, za] = at(.15), [yb, zb] = at(1), yl = Math.max(.10, yb - deep); b.at(x, 0, 0, -H, () => b.extrude([[za, ya - .03], [zb + .02, yl], [zb - .005, yl + .02], [zb - .005, yb + .012], [za, ya + .01]].map(([z, y]) => [z, y]).reverse(), .018, 0, 0, 0, { c: '#4a4855', ink: 'thin' })); }
  }
  /** A flat plate seen from above, [x, z], from one side to the other: a splitter, a sill, a floor. */
  plate(pts: number[][], y: number, h: number, c: string, k: Omit<Look, 'c'> = {}): void { const l = pts.length - 1, one = Math.abs(pts[0][0]) < 1e-6 && Math.abs(pts[l][0]) < 1e-6, all = one ? [[...pts, ...pts.slice(1, -1).map(p => [-p[0], p[1]]).reverse()]] : [pts, pts.map(p => [-p[0], p[1]])]; for (const p of all) { const q = p.map(v => [v[0], -v[1]]), area = q.reduce((s, v, i) => { const w = q[(i + 1) % q.length]; return s + v[0] * w[1] - w[0] * v[1]; }, 0); this.b.at(0, y + h / 2, 0, 0, () => this.b.extrude(area > 0 ? q : q.reverse(), h, 0, 0, 0, { c, ...k }), -H); } }
  /** A splitter that follows the outline of the nose or tail. */
  lip(view: 'n' | 'b', y: number, h: number, out: number, wide: number, back: number, c: string): void { const d = view === 'n' ? 1 : -1, e = Array.from({ length: 9 }, (_, i) => { const x = wide * Math.sin(i / 8 * H), at = this.on(view, x, Math.max(y, this.low(view === 'n' ? this.s.z1 : this.s.z0) + .05)); return [x, at[2] + d * out * (1 - .3 * (i / 8) ** 3)]; }), end = (view === 'n' ? this.s.z1 : this.s.z0) - d * back; this.plate([...e, [wide, end], [0, end]], y, h, c); }

  private normal(P: (z: number, q: number) => Vec, z: number, q: number, zc: number): Vec { const d = .012, a = unit(cross(minus(P(z + d, q), P(z - d, q)), minus(P(z, Math.min(1, q + d)), P(z, Math.max(0, q - d))))), p = P(z, q), o = a[0] * p[0] + a[1] * (p[1] - .3) + a[2] * (p[2] - zc) * .15; return o < 0 ? [-a[0], -a[1], -a[2]] : a; }
  private arch(z: number): number { let y = -9; for (const w of [this.s.front, this.s.rear]) { const R = w.r + (w.gap ?? .055), d = Math.abs(z - w.z); if (d < R) y = Math.max(y, w.r + Math.sqrt(R * R - d * d)); } return y; }
  /** The first `q` that lies above `y`. */
  private above(z: number, y: number): number { if (this.at(z, 0)[1] >= y) return 0; let a = 0, b = .7; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this.at(z, m)[1] < y) a = m; else b = m; } return b; }
  /** The `q` where the opening for the cabin begins. */
  rimQ(z: number): number { const c = this.section(z); if (c.rim >= 0) return c.rim; const x = this.hc(z); let a = .4, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this.at(z, m)[0] > x) a = m; else b = m; } return c.rim = a; }
  private stations(z0: number, z1: number, step: number): number[] {
    const out = new Set<number>(), n = Math.max(1, Math.round((z1 - z0) / step)); for (let i = 0; i <= n; i++) out.add(z0 + (z1 - z0) * i / n); for (const w of [this.s.front, this.s.rear]) { const R = w.r + (w.gap ?? .055); for (const t of [-1, -.985, -.94, -.86, .86, .94, .985, 1]) { const z = w.z + R * t; if (z > z0 + .01 && z < z1 - .01) out.add(z); } } if (this.sx) for (const o of [.008, .025, .055, .095, .15, .22]) for (const z of [this.s.z0 + o, this.s.z1 - o]) if (z > z0 + .004 && z < z1 - .004) out.add(z); for (const z of this.paint.cuts ?? []) if (z > z0 + .01 && z < z1 - .01) out.add(z); const l = [...out].sort((a, b) => a - b); return l.filter((z, i) => !i || z - l[i - 1] > .004);
  }

  /** The painted body, with an opening for the cabin and round wheel arches. */
  shell(step = .11, rows = 9): void {
    this.from = this.b.fill.idx.length; const { s, b, paint: p } = this, c = s.house ?? s.cabin, parts: [number, number, boolean][] = c ? [[s.z0, c.c, false], [c.c, c.a, true], [c.a, s.z1, false]] : [[s.z0, s.z1, false]], zc = (s.z0 + s.z1) / 2;
    for (const [from, to, open] of parts) { if (to - from < .02) continue; const Z = this.stations(from, to, step); for (const side of [1, -1]) {
      const Q = (z: number) => { const a = this.above(z, this.arch(z)), e = open ? this.rimQ(z) : 1; return this.sx ? ROWS.map(r => clamp(r < 2 ? r * .2 : r < 3 ? .4 + (r - 2) * (CREST - .4) : CREST + (r - 3) * (Math.max(e, CREST) - CREST), a, Math.max(a, e))) : Array.from({ length: rows + 1 }, (_, i) => a + (Math.max(a, e) - a) * i / rows); }, f = (z: number, q: number) => this.at(z, q, side), P = Z.map(z => Q(z).map(q => f(z, q))), N = Z.map(z => Q(z).map(q => this.normal(f, z, q, zc)));
      b.skin(P, N, this.gloss, (i, j) => { const z = (Z[j] + Z[j + 1]) / 2, l = Q(z); return p.tone?.(z, (l[i] + l[i + 1]) / 2) ?? p.body; });
    } }
    // nose and tail are closed with a flat face
    for (const [z, d] of [[s.z0, -1], [s.z1, 1]]) { const Q = Array.from({ length: 13 }, (_, i) => i / 12), y = (this.low(z) + this.top(z)) / 2; for (const side of [1, -1]) { const skin = (e: number, g: number) => this.at(e, g, side), sill: Vec[] = this.sx ? [[0, this.low(z), z]] : [], flat: Vec[] = sill.map(() => [0, 0, d]); b.skin([[...sill, ...Q.map(q => this.at(z, q, side))], [...sill, ...Q].map(() => [0, y, z])], [[...flat, ...Q.map(q => this.sx ? this.normal(skin, z - d * .004, Math.min(q, .985), zc) : [0, 0, d])], [...sill, ...Q].map(() => [0, 0, d])], this.gloss, i => p.tone?.(z, Q[Math.min(i, 12)]) ?? p.body); } }
    // underneath, and inside the arches, it is dark
    b.box(this.w(0) * 1.7, .03, s.z1 - s.z0 - (this.sx ? 1.0 : .5), 0, Math.max(.10, this.low(0) + (this.sx ? .03 : 0)), zc, { c: DARK, ink: 'none', bottom: true });
    for (const w of [s.front, s.rear]) if (w.gap !== -1) for (const side of [1, -1]) { const R = w.r + (w.gap ?? .055) + .008, x = this.w(w.z), d = w.w + .16; const roof = (u: number, z: number, y: number) => { let l = .4, h = 1; for (let i = 0; i < 12; i++) { const m = (l + h) / 2; if (this.at(z, m)[0] > u) l = m; else h = m; } return Math.min(y, this.at(z, l)[1] - .014); }, G = [0, .34, .67, 1].map(t => x - .03 - d * t), dip = this.sx ? -Math.asin(clamp((this.low(w.z) + .02 - w.r) / R, -1, 0)) : .35, T = Array.from({ length: 17 }, (_, i) => -dip + (Math.PI + 2 * dip) * i / 16), pt = (u: number, a: number) => { const z = w.z - Math.cos(a) * R; return [side * u, roof(Math.max(0, u), z, w.r + Math.sin(a) * R), z]; };
      const edge = (a: number): Vec => { const z = w.z - Math.cos(a) * (R - .010), y = w.r + Math.sin(a) * (R - .010), p = this.at(z, this.above(z, y), side); return [p[0] - side * .006, y, z]; };
      b.skin([T.map(edge), ...G.map(u => T.map(a => pt(u, a)))], [0, ...G].map(() => T.map(a => [0, -Math.sin(a), Math.cos(a)])), { ink: 'none' }, () => DARK); b.skin([T.map(a => pt(G[3], a)), T.map(() => [side * G[3], w.r, w.z])], [0, 1].map(() => T.map(() => [side, 0, 0])), { ink: 'none' }, () => DARK); const A = Array.from({ length: 15 }, (_, i) => { const a = Math.PI * i / 14, z = w.z - Math.cos(a) * (R - .008), y = w.r + Math.sin(a) * (R - .008); const q = this.above(z, y); return this.at(z, q, side); }); b.polyline(A.map(v => [v[0] + side * .004, v[1], v[2]]), false, true); }
  }

  /** Height of the cabin along the middle. It comes down on to the body at both ends, so that no gap is left. */
  private near(z: number): number { const c = this.s.house!; return clamp(Math.min(z - c.c, c.a - z) / .04, 0, 1); }
  private lid(z: number): number { const e = this.near(z); return this.hh(z) * e + (this.top(z) + .003) * (1 - e); }
  /** A point of the cabin: `f` runs from its foot (0) to the middle of the roof (1). */
  cab(z: number, f: number, side = 1): Vec {
    if (this.s.house) { const o = this.at(z, this.rimQ(z)), rx = Math.min(this.rx(z), o[0]), ry = o[1] + .002 + Math.max(0, this.ry(z) - o[1] - .002) * this.near(z); if (f < .5) { const t = clamp(f * 2, 0, 1); return [side * (o[0] + (rx - o[0]) * t + .022 * Math.sin(Math.PI * t) * Math.min(1, (ry - o[1]) * 5)), o[1] + (ry - o[1]) * t, z]; } const a = clamp(f * 2 - 1, 0, 1) * H, e = 2 / (this.s.house.crown ?? 2.3); return [side * rx * Math.pow(Math.max(0, Math.cos(a)), e), ry + Math.max(.002, this.lid(z) - ry) * Math.pow(Math.sin(a), e), z]; }
    const c = this.s.cabin!, base = this.at(z, this.rimQ(z)), e = 2 / c.square, a = clamp(f, 0, 1) * H; return [side * base[0] * Math.pow(Math.max(0, Math.cos(a)), e), base[1] + Math.max(.004, this.hh(z) - base[1]) * Math.pow(Math.sin(a), e), z]; }
  cabin(step = .11): void {
    if (this.s.house) { this.greenhouse(step); return; }
    const { s, b, paint: p } = this, c = s.cabin; if (!c) return; const Z = [...new Set([...this.stations(c.c, c.r, step), ...this.stations(c.r, c.f, step), ...this.stations(c.f, c.a, step), ...(c.b !== undefined ? [c.b - .05, c.b + .05] : [])])].sort((a, d) => a - d).filter((z, i, l) => !i || z - l[i - 1] > .006), zc = (c.a + c.c) / 2, post = p.post ?? p.body, roof = p.roof ?? p.body;
    const edge = (z: number) => c.side * (z > c.f ? (c.a - z) / (c.a - c.f) : z < c.r ? (z - c.c) / (c.r - c.c) : 1), lo = (z: number) => clamp(edge(z) - c.post, 0, 1), hi = (z: number) => clamp(edge(z) + c.post * .55, .012, 1);
    for (const side of [1, -1]) { const f = (z: number, v: number) => this.cab(z, v, side), band = (from: (z: number) => number, to: (z: number) => number, n: number, pick: (z: number, i: number) => string | null) => { const F = (z: number) => Array.from({ length: n + 1 }, (_, i) => from(z) + (to(z) - from(z)) * i / n); b.skin(Z.map(z => F(z).map(v => f(z, v))), Z.map(z => F(z).map(v => this.normal(f, z, clamp(v, .02, .985), zc))), this.gloss, (i, j) => pick((Z[j] + Z[j + 1]) / 2, i)); };
      band(() => 0, lo, 4, z => c.b !== undefined && Math.abs(z - c.b) < .05 ? post : 'glass'); band(lo, hi, 1, () => post); band(hi, () => 1, 6, z => z > c.f ? 'glass' : z > c.r ? roof : c.back);
      const ink = (g: (z: number) => number, l = Z) => b.polyline(l.map(z => { const v = f(z, g(z)); return [v[0] * 1.003, v[1] + .003, v[2]]; }), false, true); ink(() => 0); ink(lo); ink(hi);
    }
    for (const z of [c.f, c.r]) if (z === c.f || c.back === 'glass') { const l = Array.from({ length: 9 }, (_, i) => hi(z) + (1 - hi(z)) * i / 8); for (const side of [1, -1]) b.polyline(l.map(v => { const q = this.cab(z, v, side); return [q[0], q[1] + .004, q[2]]; }), false, true); }
  }

  private greenhouse(step: number): void {
    const { s, b, paint: p } = this, c = s.house!, post = p.post ?? p.body, roof = p.roof ?? p.body, w = c.post ?? .10, zc = (c.a + c.c) / 2, W = c.win.map(l => ({ lo: curve(l.map(k => [k[0], k[1]])), hi: curve(l.map(k => [k[0], k[2]])), z0: Math.min(...l.map(k => k[0])), z1: Math.max(...l.map(k => k[0])) })), marks = [...W.flatMap(q => [q.z0, q.z1, q.z0 + .02, q.z1 - .02]), ...c.screen, ...(c.rear ?? []), ...c.rail.map(r => r[0])];
    const Z = [...new Set([...this.stations(c.c, c.a, step), c.a - .012, c.a - .035, c.c + .012, c.c + .035, ...marks])].filter(z => z >= c.c && z <= c.a).sort((a, d) => a - d).filter((z, i, l) => !i || z - l[i - 1] > .003), near = (z: number) => W.reduce((m, q) => { const d = Math.max(0, q.z0 - z, z - q.z1), e = Math.max(0, m.z0 - z, z - m.z1); return d < e ? q : m; }), inside = (z: number) => W.some(q => z > q.z0 && z < q.z1);
    const glazed = (z: number) => z > c.screen[0] && z < c.screen[1] || !!c.rear && z > c.rear[0] && z < c.rear[1];
    const rows = (z: number): number[] => { const q = near(z), lo = clamp(q.lo(z), .02, .97) / 2, hi = clamp(q.hi(z), lo * 2 + .004, .985) / 2; return [0, lo, lo + (hi - lo) / 2, hi, .5, .5 + w / 2, .5 + w, .64, .72, .82, .91, 1].map((v, i, l) => i ? Math.max(v, l[i - 1]) : v); };
    for (const side of [1, -1]) { const f = (z: number, v: number) => this.cab(z, v, side), P = Z.map(z => rows(z).map(v => f(z, v))), N = Z.map(z => rows(z).map(v => { const n = this.normal(f, z, clamp(v < .5 ? Math.min(v, .485) : Math.max(v, .515), .015, .985), zc); return n; }));
      b.skin(P, N, this.gloss, (i, j) => { const z = (Z[j] + Z[j + 1]) / 2; if (i < 4) return (i === 1 || i === 2) && inside(z) ? 'glass' : i === 0 && !p.post ? p.body : post; if (i >= 6 && glazed(z)) return 'glass'; return i < 6 && (z > c.screen[0] || c.rear && z < c.rear[1]) ? post : z > c.screen[1] ? '#25222b' : c.rear && z < c.rear[0] ? p.body : z < (p.behind ?? -9) ? p.deck ?? roof : roof; });
      if (this.lining) { const inner = P.map((r, j) => r.map((v, i) => { const n = N[j][i]; return [v[0] - n[0] * .013, v[1] - n[1] * .013, v[2] - n[2] * .013]; })), L = this.lining; b.skin(inner, N.map(r => r.map(n => [-n[0], -n[1], -n[2]])), { ink: 'none' }, (i, j) => { const z = (Z[j] + Z[j + 1]) / 2; if (i < 4) return (i === 1 || i === 2) && inside(z) ? null : i < 1 ? null : L; return i >= 6 && glazed(z) || z > c.screen[0] + .02 && i >= 6 ? null : L; }); }
      const ink = (g: (z: number) => number, l: number[]) => { if (l.length > 1) b.polyline(l.map(z => { const v = f(z, g(z)); return [v[0] + side * .004, v[1] + .003, v[2]]; }), false, true); }; ink(() => 0, Z);
      for (const q of W) { const l = Z.filter(z => z >= q.z0 - 1e-6 && z <= q.z1 + 1e-6), e = (z: number, k: 0 | 1) => { const r = rows(clamp(z, q.z0 + 1e-5, q.z1 - 1e-5)); return r[k ? 3 : 1]; }; ink(z => e(z, 0), l); ink(z => e(z, 1), l); for (const z of [q.z0, q.z1]) { const a = f(z, e(z, 0)), d = f(z, e(z, 1)); b.polyline([[a[0] + side * .004, a[1], a[2]], [d[0] + side * .004, d[1], d[2]]], false, true); } }
      for (const g of [c.screen, ...(c.rear ? [c.rear] : [])]) { const l = Z.filter(z => z >= g[0] - 1e-6 && z <= g[1] + 1e-6); ink(() => .5 + w, l); for (const z of g) b.polyline(Array.from({ length: 9 }, (_, i) => { const v = f(z, .5 + w + (.5 - w) * i / 8); return [v[0], v[1] + .004, v[2]]; }), false, true); }
    }
  }

  /** Lines drawn on the skin, on both sides: door gaps, creases. */
  line(p: [number, number][], thin = true, sides = [1, -1]): void { for (const s of sides) { const P: Vec[] = []; for (let i = 0; i < p.length - 1; i++) { const [a, u] = p[i], [d, v] = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(d - a, (v - u) * 1.6) / .13)); for (let k = i ? 1 : 0; k <= n; k++) { const z = a + (d - a) * k / n, q = u + (v - u) * k / n, m = this.normal((e, g) => this.at(e, g, s), z, q, 0), o = this.at(z, q, s); P.push([o[0] + m[0] * .005, o[1] + m[1] * .005, o[2] + m[2] * .005]); } } this.b.polyline(P, false, thin); } }
  /** A round moulding laid along the skin. */
  trim(p: [number, number][], r: number, c: string, sides = [1, -1], fx: number = FX.GLOSS): void { for (const s of sides) this.b.bar(p.map(([z, q]) => { const o = this.at(z, q, s), m = this.normal((e, g) => this.at(e, g, s), z, q, 0); return [o[0] + m[0] * r * .4, o[1] + m[1] * r * .4, o[2] + m[2] * r * .4]; }), r, { c, fx, ink: 'hull' }, 6); }
  /** A coloured patch on the skin between two edges, each given as [z, q0, q1] along its length: lights, vents, stripes. */
  area(p: [number, number, number][], c: string, k: Omit<Look, 'c'> & { lift?: number; line?: boolean } = {}, sides = [1, -1]): void {
    const A = p.map(v => v[0]), g = [1, 2].map(i => curve(p.map(v => [v[0], v[i]]))), z0 = Math.min(...A), z1 = Math.max(...A), n = Math.max(2, Math.ceil((z1 - z0) / .1)), m = Math.max(1, Math.ceil(Math.max(...p.map(v => Math.abs(v[2] - v[1]))) / .09)), lift = k.lift ?? .006;
    for (const s of sides) { const Z = Array.from({ length: n + 1 }, (_, i) => z0 + (z1 - z0) * i / n), f = (e: number, q: number) => this.at(e, q, s), Q = (z: number) => { const a = Math.max(g[0](z), this.above(z, this.arch(z))), e = Math.max(a, g[1](z)); return Array.from({ length: m + 1 }, (_, i) => a + (e - a) * i / m); }, N = Z.map(z => Q(z).map(q => this.normal(f, z, q, 0))), P = Z.map((z, j) => Q(z).map((q, i) => { const o = f(z, q), e = N[j][i]; return [o[0] + e[0] * lift, o[1] + e[1] * lift, o[2] + e[2] * lift]; })); this.b.skin(P, N, { ...k, ink: 'none' }, () => c); if (k.line !== false) { const R = P.map(r => r[m]).reverse(); this.b.polyline([...P.map(r => r[0]), ...P[n], ...R, ...P[0].slice().reverse()].filter((v, i, l) => !i || v !== l[i - 1]), false, true); } }
  }

  /** One wheel round its own axle. The rim faces outwards. */
  wheel(w: Wheel, side: number, rim: string, o: { spokes?: number; hub?: string; thin?: number; tyre?: string; dish?: number; /** size of the rim, as a share of the wheel */ size?: number; /** each spoke forks towards the rim, by this angle */ fork?: number; /** wire wheels, hub caps */ plain?: string; stripe?: string; /** spokes drawn one by one, repeated `spokes` times: [share of the radius, angle in degrees, half its width], and the colour of their flanks */ arms?: [number, number, number][][]; side?: string; /** the ring at the edge, if it has a colour of its own */ ring?: string } = {}): void {
    const { b } = this, r = w.r, k = r * (o.size ?? .70), n = o.spokes ?? 5, W = w.w, dish = o.dish ?? .045; b.at(side * w.x, r, w.z, 0, () => {
      b.lathe([[k, -W * .5], [r * .95, -W * .5], [r, -W * .38], [r, W * .38], [r * .95, W * .5], [k, W * .5]], 0, 0, 0, { c: o.tyre ?? '#2a2831', ink: 'hull' }, 20); b.lathe([[k, -W * .5], [k * .96, W * .2], [k * .96, W * .5 - .006]], 0, 0, 0, { c: DARK, ink: 'none' }, 18, false); b.lathe([[k * .91, W * .5 + .004], [k * 1.02, W * .5 + .010], [k * 1.03, W * .5 - .004]], 0, 0, 0, { c: o.ring ?? rim, ink: 'none' }, 20, false); b.lathe([[k * .60, W * .5 - .10], [0, W * .5 - .10]], 0, 0, 0, { c: '#8d929c', ink: 'none' }, 14, false);
      if (o.plain) { b.lathe([[k * .98, W * .5 - .012], [k * .80, W * .5 - .035], [k * .60, W * .5 - .03], [k * .55, W * .5 + .002], [k * .3, W * .5 + .016], [0, W * .5 + .02]], 0, 0, 0, { c: o.plain, ink: 'none' }, 18); b.polyline(Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2; return [Math.sin(a) * k * .57, W * .5 + .004, Math.cos(a) * k * .57]; }), true, true); } if (o.stripe) b.lathe([[r * .97, W * .5 + .001], [r * .90, W * .5 + .004], [r * .885, W * .5 + .004]], 0, 0, 0, { c: o.stripe, ink: 'none' }, 20, false);
      if (o.arms) for (let i = 0; i < n; i++) for (const arm of o.arms) { const q = arm.map(([f, a, h]) => { const t = a / 180 * Math.PI + i / n * Math.PI * 2; return [Math.sin(t) * f * k, Math.cos(t) * f * k, h * k, f]; }); b.loft(q.map(([x, z, h, f], j) => { const a = q[Math.max(0, j - 1)], c = q[Math.min(q.length - 1, j + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, u = (c[1] - a[1]) / l * h, v = -(c[0] - a[0]) / l * h, y = W * .5 - dish * (1 - f ** 2) - .002; return [[x - u, y - .030, z - v], [x + u, y - .030, z + v], [x + u * .8, y, z + v * .8], [x - u * .8, y, z - v * .8]]; }), { c: o.side ?? rim, top: rim, ink: 'hull' }); }
      for (let i = 0; i < (o.plain || o.arms ? 0 : n); i++) b.at(0, 0, 0, i / n * Math.PI * 2, () => { const t = o.thin ?? .055; if (o.fork) { for (const d of [-1, 1]) { const y = W * .5 - dish, e = Math.sin(o.fork) * k * .97, g = Math.cos(o.fork) * k * .97; b.bar([[0, y, .03], [d * e * .30, y + .008, k * .42], [d * e, y + .018, g]], t * .5, { c: rim, ink: 'hull' }, 5, 3); } return; } b.box(t, .026, k * .92, 0, W * .5 - dish, k * .48, { c: rim, ink: 'thin' }); }); b.lathe([[.052, W * .5 - dish], [.05, W * .5 - .008], [0, W * .5]], 0, 0, 0, { c: o.hub ?? rim, ink: 'none' }, 10, false);
    }, 0, -side * H);
  }
  /** Door handles. */
  handle(z: number, y: number, c = BLACK): void { for (const s of [1, -1]) { const p = this.on('s', z, y); this.b.rbox(.022, .024, .15, s * (p[0] + .004), y, z, .009, { c, ink: 'none' }); } }
  /** A door mirror, turned towards the driver. Its pane is a little smaller than its shell, and looks back. */
  mirror(z: number, y: number, x: number, c = this.paint.body): void { const b = this.b; for (const s of [1, -1]) { b.bar([[s * (x - .10), y - .05, z], [s * (x + .06), y, z - .02]], .016, { c: BLACK, ink: 'none' }, 5); const at = [s * (x + .12), y + .0175, z - .02], yaw = s * .34; b.at(at[0], at[1], at[2], yaw, () => { b.rbox(.196, .125, .085, 0, -.0625, 0, .040, { c, ink: 'hull', fx: FX.GLOSS }); b.rbox(.182, .112, .012, 0, -.056, -.040, .005, { c: BLACK, ink: 'none' }); b.box(.166, .096, .004, 0, -.048, -.0462, { c: '#cfe6ea', ink: 'none' }); }); this.glasses.push({ x: at[0] - Math.sin(yaw) * .0495, y: at[1], z: at[2] - Math.cos(yaw) * .0495, w: .166, h: .096, yaw }); } }
  /** Pipes at the back. */
  pipes(xs: number[], y: number, z: number, r = .045, c = '#c9ced6'): void { for (const x of xs) this.b.at(x, y, z, 0, () => { this.b.lathe([[r * .72, 0], [r * .72, .10], [r, .10], [r, 0]], 0, 0, 0, { c, ink: 'hull' }, 12, false); this.b.lathe([[r * .72, .03], [0, .03]], 0, 0, 0, { c: DARK, ink: 'none' }, 10, false); }, -H); }
  /** A wing on two stays. `chord` is its depth, `w` half its width. */
  wing(z: number, y: number, w: number, chord: number, foot: number, c: string, ends = .16, stay = .62, tilt = .14): void { const { b } = this; b.at(0, y, z, 0, () => { b.rbox(w * 2, .035, chord, 0, 0, 0, .016, { c, ink: 'hull', fx: FX.GLOSS, bottom: true }); for (const s of [1, -1]) if (ends) b.box(.022, ends, chord * 1.12, s * w, -ends * .55, 0, { c, bottom: true }); }, tilt); for (const s of [1, -1]) b.box(.035, y - foot, chord * .45, s * w * stay, foot, z + .02, { c: BLACK, ink: 'thin' }); }
}
