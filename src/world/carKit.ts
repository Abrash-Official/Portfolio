import { FX, MeshBatch } from './MeshBatch';
import type { Look } from './MeshBatch';

/**
 * Builds a car body from a few curves. Everything is in the car's own frame: it faces +z, +x is its left, it stands on y = 0, in metres.
 * The body is one skin of cross-sections: `q` runs from the sill (0) over the widest point (.4) to the middle of the bonnet (1). A cabin with real windows stands on it.
 */
type Keys = [number, number][];
export interface Shape {
  /** tail and nose */ z0: number; z1: number;
  /** half width, height of the widest point, of the lower edge, and of the middle line, all along z */ w: Keys; mid: Keys; low: Keys; top: Keys;
  /** how square a section is: 2 is an ellipse, 6 nearly a box */ square: Keys; /** how far the sills are pulled in, as a share of the width */ tuck?: number;
  /** wheels: where, how big, how wide, how far out, and how much air is above them */ front: Wheel; rear: Wheel;
  /** cabin: z of the foot of the windscreen, the front and back edge of the roof, and the foot of the rear window; its middle line, half width at the foot, and squareness */
  cabin?: { a: number; f: number; r: number; c: number; h: Keys; w: Keys; square: number; /** how high the side windows reach, 0 to 1 */ side: number; /** how thick the pillars are */ post: number; /** middle pillar */ b?: number; /** rear window: glass, or painted */ back: 'glass' | string };
}
export interface Wheel { z: number; r: number; w: number; x: number; gap?: number }
export interface Paint { body: string; roof?: string; post?: string; seat: string; dash: string; rim: string; /** where colours change along z, so that the edge is clean */ cuts?: number[]; /** another colour on part of the body */ tone?: (z: number, q: number) => string | undefined }
type Vec = number[];
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), H = Math.PI / 2, BLACK = '#25222b', DARK = '#1b1a22';
/** A smooth curve through the given points that never overshoots. */
export function curve(k: Keys): (z: number) => number {
  const K = [...k].sort((a, b) => a[0] - b[0]), n = K.length; if (n === 1) return () => K[0][1]; const d = K.slice(1).map((p, i) => (p[1] - K[i][1]) / (p[0] - K[i][0])), m = K.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return z => { if (z <= K[0][0]) return K[0][1]; if (z >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (z > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], t = (z - K[i][0]) / h, a = t * t * (3 - 2 * t); return K[i][1] * (1 - a) + K[i + 1][1] * a + h * (m[i] * t * (1 - t) ** 2 - m[i + 1] * t * t * (1 - t)); };
}
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a: Vec): Vec => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class CarBody {
  readonly w: (z: number) => number; readonly mid: (z: number) => number; readonly low: (z: number) => number; readonly top: (z: number) => number; private readonly n: (z: number) => number; private readonly hc: (z: number) => number; private readonly hh: (z: number) => number;
  constructor(readonly b: MeshBatch, readonly s: Shape, readonly paint: Paint, private readonly gloss: Omit<Look, 'c'> = { fx: FX.GLOSS, ink: 'hull' }) { this.w = curve(s.w); this.mid = curve(s.mid); this.low = curve(s.low); this.top = curve(s.top); this.n = curve(s.square); this.hc = curve(s.cabin?.w ?? [[0, 0]]); this.hh = curve(s.cabin?.h ?? [[0, 0]]); for (const w of [s.front, s.rear]) if (w.gap !== -1) this.humps.push([w.z, Math.max(0, w.r * 2 + (w.gap ?? .055) + .045 - this.at(w.z, .7)[1])]); }
  /** low bonnets rise over the wheels: where, and how much */ private readonly humps: [number, number][] = [];
  /** A point of the body skin. `side`: 1 left, -1 right. */
  at(z: number, q: number, side = 1): Vec {
    const W = this.w(z), m = this.mid(z), l = this.low(z); if (q < .4) { const t = q / .4; return [side * W * (1 - (1 - (this.s.tuck ?? .94)) * (1 - t) ** 2), l + (m - l) * t, z]; } const f = (q - .4) / .6 * H, e = 2 / this.n(z); let up = 0; for (const [c, h] of this.humps) if (h) up += h * Math.exp(-(((z - c) / .36) ** 2)); return [side * W * Math.pow(Math.max(0, Math.cos(f)), e), m + (this.top(z) - m) * Math.pow(Math.sin(f), e) + up * Math.sin(2 * f), z];
  }
  private normal(P: (z: number, q: number) => Vec, z: number, q: number, zc: number): Vec { const d = .012, a = unit(cross(minus(P(z + d, q), P(z - d, q)), minus(P(z, Math.min(1, q + d)), P(z, Math.max(0, q - d))))), p = P(z, q), o = a[0] * p[0] + a[1] * (p[1] - .3) + a[2] * (p[2] - zc) * .15; return o < 0 ? [-a[0], -a[1], -a[2]] : a; }
  private arch(z: number): number { let y = -9; for (const w of [this.s.front, this.s.rear]) { const R = w.r + (w.gap ?? .055), d = Math.abs(z - w.z); if (d < R) y = Math.max(y, w.r + Math.sqrt(R * R - d * d)); } return y; }
  /** The first `q` that lies above `y`. */
  private above(z: number, y: number): number { if (this.at(z, 0)[1] >= y) return 0; let a = 0, b = .7; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this.at(z, m)[1] < y) a = m; else b = m; } return b; }
  /** The `q` where the opening for the cabin begins. */
  rimQ(z: number): number { const x = this.hc(z); let a = .4, b = 1; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (this.at(z, m)[0] > x) a = m; else b = m; } return a; }
  private stations(z0: number, z1: number, step: number): number[] {
    const out = new Set<number>(), n = Math.max(1, Math.round((z1 - z0) / step)); for (let i = 0; i <= n; i++) out.add(z0 + (z1 - z0) * i / n); for (const w of [this.s.front, this.s.rear]) { const R = w.r + (w.gap ?? .055); for (const t of [-1, -.985, -.94, -.86, .86, .94, .985, 1]) { const z = w.z + R * t; if (z > z0 + .01 && z < z1 - .01) out.add(z); } } for (const z of this.paint.cuts ?? []) if (z > z0 + .01 && z < z1 - .01) out.add(z); const l = [...out].sort((a, b) => a - b); return l.filter((z, i) => !i || z - l[i - 1] > .004);
  }

  /** The painted body, with an opening for the cabin and round wheel arches. */
  shell(step = .11, rows = 9): void {
    const { s, b, paint: p } = this, c = s.cabin, parts: [number, number, boolean][] = c ? [[s.z0, c.c, false], [c.c, c.a, true], [c.a, s.z1, false]] : [[s.z0, s.z1, false]], zc = (s.z0 + s.z1) / 2;
    for (const [from, to, open] of parts) { if (to - from < .02) continue; const Z = this.stations(from, to, step); for (const side of [1, -1]) {
      const Q = (z: number) => { const a = this.above(z, this.arch(z)), e = open ? this.rimQ(z) : 1; return Array.from({ length: rows + 1 }, (_, i) => a + (Math.max(a, e) - a) * i / rows); }, f = (z: number, q: number) => this.at(z, q, side), P = Z.map(z => Q(z).map(q => f(z, q))), N = Z.map(z => Q(z).map(q => this.normal(f, z, q, zc)));
      b.skin(P, N, this.gloss, (i, j) => { const z = (Z[j] + Z[j + 1]) / 2, l = Q(z); return p.tone?.(z, (l[i] + l[i + 1]) / 2) ?? p.body; });
    } }
    // nose and tail are closed with a flat face
    for (const [z, d] of [[s.z0, -1], [s.z1, 1]]) { const Q = Array.from({ length: 13 }, (_, i) => i / 12), y = (this.low(z) + this.top(z)) / 2; for (const side of [1, -1]) b.skin([Q.map(q => this.at(z, q, side)), Q.map(() => [0, y, z])], [Q.map(() => [0, 0, d]), Q.map(() => [0, 0, d])], this.gloss, i => p.tone?.(z, Q[i]) ?? p.body); }
    // underneath, and inside the arches, it is dark
    b.box(this.w(0) * 1.7, .03, s.z1 - s.z0 - .5, 0, Math.max(.10, this.low(0)), zc, { c: DARK, ink: 'none', bottom: true });
    for (const w of [s.front, s.rear]) if (w.gap !== -1) for (const side of [1, -1]) { const R = w.r + (w.gap ?? .055) + .008, x = this.w(w.z), d = w.w + .16; const roof = (u: number, z: number, y: number) => { let l = .4, h = 1; for (let i = 0; i < 12; i++) { const m = (l + h) / 2; if (this.at(z, m)[0] > u) l = m; else h = m; } return Math.min(y, this.at(z, l)[1] - .014); }, G = [0, .34, .67, 1].map(t => x - .03 - d * t), T = Array.from({ length: 17 }, (_, i) => -.35 + (Math.PI + .7) * i / 16), pt = (u: number, a: number) => { const z = w.z - Math.cos(a) * R; return [side * u, roof(Math.max(0, u), z, w.r + Math.sin(a) * R), z]; };
      b.skin(G.map(u => T.map(a => pt(u, a))), G.map(() => T.map(a => [0, -Math.sin(a), Math.cos(a)])), { ink: 'none' }, () => DARK); b.skin([T.map(a => pt(G[3], a)), T.map(() => [side * G[3], w.r, w.z])], [0, 1].map(() => T.map(() => [side, 0, 0])), { ink: 'none' }, () => DARK); const A = Array.from({ length: 15 }, (_, i) => { const a = Math.PI * i / 14, z = w.z - Math.cos(a) * (R - .008), y = w.r + Math.sin(a) * (R - .008); const q = this.above(z, y); return this.at(z, q, side); }); b.polyline(A.map(v => [v[0] + side * .004, v[1], v[2]]), false, true); }
  }

  /** A point of the cabin: `f` runs from its foot (0) to the middle of the roof (1). */
  cab(z: number, f: number, side = 1): Vec { const c = this.s.cabin!, base = this.at(z, this.rimQ(z)), e = 2 / c.square, a = clamp(f, 0, 1) * H; return [side * base[0] * Math.pow(Math.max(0, Math.cos(a)), e), base[1] + Math.max(.004, this.hh(z) - base[1]) * Math.pow(Math.sin(a), e), z]; }
  cabin(step = .11): void {
    const { s, b, paint: p } = this, c = s.cabin; if (!c) return; const Z = [...new Set([...this.stations(c.c, c.r, step), ...this.stations(c.r, c.f, step), ...this.stations(c.f, c.a, step), ...(c.b !== undefined ? [c.b - .05, c.b + .05] : [])])].sort((a, d) => a - d).filter((z, i, l) => !i || z - l[i - 1] > .006), zc = (c.a + c.c) / 2, post = p.post ?? p.body, roof = p.roof ?? p.body;
    const edge = (z: number) => c.side * (z > c.f ? (c.a - z) / (c.a - c.f) : z < c.r ? (z - c.c) / (c.r - c.c) : 1), lo = (z: number) => clamp(edge(z) - c.post, 0, 1), hi = (z: number) => clamp(edge(z) + c.post * .55, .012, 1);
    for (const side of [1, -1]) { const f = (z: number, v: number) => this.cab(z, v, side), band = (from: (z: number) => number, to: (z: number) => number, n: number, pick: (z: number, i: number) => string | null) => { const F = (z: number) => Array.from({ length: n + 1 }, (_, i) => from(z) + (to(z) - from(z)) * i / n); b.skin(Z.map(z => F(z).map(v => f(z, v))), Z.map(z => F(z).map(v => this.normal(f, z, clamp(v, .02, .985), zc))), this.gloss, (i, j) => pick((Z[j] + Z[j + 1]) / 2, i)); };
      band(() => 0, lo, 4, z => c.b !== undefined && Math.abs(z - c.b) < .05 ? post : 'glass'); band(lo, hi, 1, () => post); band(hi, () => 1, 6, z => z > c.f ? 'glass' : z > c.r ? roof : c.back);
      const ink = (g: (z: number) => number, l = Z) => b.polyline(l.map(z => { const v = f(z, g(z)); return [v[0] * 1.003, v[1] + .003, v[2]]; }), false, true); ink(() => 0); ink(lo); ink(hi);
    }
    for (const z of [c.f, c.r]) if (z === c.f || c.back === 'glass') { const l = Array.from({ length: 9 }, (_, i) => hi(z) + (1 - hi(z)) * i / 8); for (const side of [1, -1]) b.polyline(l.map(v => { const q = this.cab(z, v, side); return [q[0], q[1] + .004, q[2]]; }), false, true); }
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

  /** Floor, seats, dashboard and door linings: what shows through the windows, and all round him in first person. */
  inside(seat: { x: number; y: number; z: number }, back: number, single = false): void {
    const { s, b, paint: p } = this, c = s.cabin!, Z = Array.from({ length: 9 }, (_, i) => c.c + .03 + (c.a - c.c - .06) * i / 8), fy = Math.max(.13, this.low(0) + .03); for (const side of [1, -1]) { const top = Z.map(z => this.at(z, this.rimQ(z), side)); b.skin([top.map(v => [v[0], v[1] - .004, v[2]]), top.map(v => [v[0] * .97, v[1] - .20, v[2]]), top.map(v => [v[0] * .95, fy, v[2]])], [0, 1, 2].map(() => top.map(() => [-side, .25, 0])), { ink: 'none' }, (_i, j) => j ? p.dash : BLACK); }
    const fw = this.at(c.a, this.rimQ(c.a)), hw = this.at((c.a + c.c) / 2, this.rimQ((c.a + c.c) / 2))[0] * .95; b.box(hw * 2, .02, c.a - c.c, 0, fy, (c.a + c.c) / 2, { c: BLACK, ink: 'none' });
    const dz = Math.min(c.a - .16, seat.z + .86), dy = Math.min(this.at(dz, this.rimQ(dz))[1] + .02, seat.y + .60), depth = c.a - dz + .10; b.rbox(hw * 1.94, .20, depth, 0, dy - .20, dz + depth / 2 - .03, .06, { c: p.dash, top: BLACK, ink: 'none', bottom: true }); b.rbox(.34, .085, .17, seat.x, dy - .015, dz + .04, .04, { c: BLACK, ink: 'none' }); for (const o of [-.085, .085]) b.at(seat.x + o, dy + .022, dz - .052, Math.PI, () => b.lathe([[.036, 0], [0, .004]], 0, 0, 0, { c: '#fff1cf', glow: .55, ink: 'none' }, 12), -H); b.at(0, dy - .09, dz - .035, Math.PI, () => b.box(.24, .13, .012, 0, -.02, 0, { c: '#7fd6d0', glow: .5, ink: 'none' }), .25); void fw;
    if (!single) { b.rbox(.20, .22, .92, 0, fy, seat.z + .28, .05, { c: BLACK, ink: 'none' }); b.cyl(.012, .010, .11, 0, fy + .22, seat.z + .36, { c: '#b9bfc9', ink: 'none' }, 6); b.ball(.026, .026, .026, 0, fy + .34, seat.z + .36, { c: p.seat, ink: 'none' }, 0, 6); }
    for (const x of single ? [0] : [seat.x, -seat.x]) { const y = seat.y; b.rbox(.46, .14, .50, x, y - .15, seat.z + .10, .05, { c: p.seat, ink: 'none' }, .01); b.at(x, y - .05, seat.z - .16, 0, () => { b.rbox(.46, .58, .13, 0, 0, 0, .05, { c: p.seat, ink: 'none' }, .01); b.rbox(.26, .17, .10, 0, .60, .01, .04, { c: p.seat, ink: 'none' }); for (const k of [-1, 1]) b.rbox(.07, .42, .17, k * .21, .04, .05, .03, { c: BLACK, ink: 'none' }); }, -.10 - back * .62); }
    b.box(hw * 1.9, Math.max(.1, this.at(c.c + .05, this.rimQ(c.c + .05))[1] - fy - .03), .04, 0, fy, Math.min(seat.z - .36, c.c + .3 > seat.z - .36 ? seat.z - .40 : seat.z - .42), { c: DARK, ink: 'none' });
  }

  /** One wheel round its own axle. The rim faces outwards. */
  wheel(w: Wheel, side: number, rim: string, o: { spokes?: number; hub?: string; thin?: number; tyre?: string; dish?: number } = {}): void {
    const { b } = this, r = w.r, k = r * .70, n = o.spokes ?? 5, W = w.w, dish = o.dish ?? .045; b.at(side * w.x, r, w.z, 0, () => {
      b.lathe([[k, -W * .5], [r * .95, -W * .5], [r, -W * .38], [r, W * .38], [r * .95, W * .5], [k, W * .5]], 0, 0, 0, { c: o.tyre ?? '#2a2831', ink: 'hull' }, 20); b.lathe([[k, -W * .5], [k * .96, W * .2], [k * .96, W * .5 - .006]], 0, 0, 0, { c: DARK, ink: 'none' }, 18, false); b.lathe([[k * .91, W * .5 + .004], [k * 1.02, W * .5 + .010], [k * 1.03, W * .5 - .004]], 0, 0, 0, { c: rim, ink: 'none' }, 20, false); b.lathe([[k * .60, W * .5 - .10], [0, W * .5 - .10]], 0, 0, 0, { c: '#8d929c', ink: 'none' }, 14, false);
      for (let i = 0; i < n; i++) b.at(0, 0, 0, i / n * Math.PI * 2, () => { const t = o.thin ?? .055; b.box(t, .026, k * .92, 0, W * .5 - dish, k * .48, { c: rim, ink: 'thin' }); }); b.lathe([[.052, W * .5 - dish], [.05, W * .5 - .008], [0, W * .5]], 0, 0, 0, { c: o.hub ?? rim, ink: 'none' }, 10, false);
    }, 0, -side * H);
  }
  /** A door mirror. */
  mirror(z: number, y: number, x: number, c = this.paint.body): void { for (const s of [1, -1]) { this.b.bar([[s * (x - .10), y - .05, z], [s * (x + .08), y, z - .02]], .016, { c: BLACK, ink: 'none' }, 5); this.b.rbox(.17, .11, .10, s * (x + .13), y - .04, z - .02, .04, { c, ink: 'hull', fx: FX.GLOSS }); this.b.box(.13, .075, .006, s * (x + .13), y - .022, z - .073, { c: '#cfe6ea', ink: 'none' }); } }
  /** Pipes at the back. */
  pipes(xs: number[], y: number, z: number, r = .045, c = '#c9ced6'): void { for (const x of xs) this.b.at(x, y, z, 0, () => { this.b.lathe([[r * .72, 0], [r * .72, .10], [r, .10], [r, 0]], 0, 0, 0, { c, ink: 'hull' }, 12, false); this.b.lathe([[r * .72, .03], [0, .03]], 0, 0, 0, { c: DARK, ink: 'none' }, 10, false); }, -H); }
  /** A wing on two stays. `chord` is its depth, `w` half its width. */
  wing(z: number, y: number, w: number, chord: number, foot: number, c: string, ends = .16, stay = .62, tilt = .14): void { const { b } = this; b.at(0, y, z, 0, () => { b.rbox(w * 2, .035, chord, 0, 0, 0, .016, { c, ink: 'hull', fx: FX.GLOSS, bottom: true }); for (const s of [1, -1]) if (ends) b.box(.022, ends, chord * 1.12, s * w, -ends * .55, 0, { c, bottom: true }); }, tilt); for (const s of [1, -1]) b.box(.035, y - foot, chord * .45, s * w * stay, foot, z + .02, { c: BLACK, ink: 'thin' }); }
}
