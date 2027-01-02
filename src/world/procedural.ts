import { hex } from './MeshBatch';
import type { Look, MeshBatch, RGB } from './MeshBatch';
import { FX } from './fx';
import { MAT } from './materials';

/**
 * Shapes that are grown instead of drawn: rocks are chipped out of a ball, trees branch by a rule and hang their leaves on the twigs,
 * ivy feels its way up a wall. Every one comes from a number (its seed), so no two are alike and each is the same on every visit.
 * All of it goes into the same batch as the rest of the world, so it costs no extra draw calls.
 */
type V3 = [number, number, number];
/** How many leaves, 0 to 1: fewer on a weak machine. */
export const lush = { k: 1 };
const TAU = Math.PI * 2, add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mixc = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Random numbers that are the same each time. */
export const dice = (seed: number): (() => number) => { let s = (Math.floor(seed * 7919) ^ 0x9e3779b9) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const at3 = (x: number, y: number, z: number): number => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** Smooth noise in space, 0 to 1. */
export function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(at3(i, j, k), at3(i + 1, j, k), u), l(at3(i, j + 1, k), at3(i + 1, j + 1, k), u), v), l(l(at3(i, j, k + 1), at3(i + 1, j, k + 1), u), l(at3(i, j + 1, k + 1), at3(i + 1, j + 1, k + 1), u), v), w);
}
export const fbm = (x: number, y: number, z: number, o = 4): number => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); t += a; a *= .5; x = x * 2 + 3.1; y = y * 2 + 1.7; z = z * 2 + 5.3; } return s / t; };

const balls: { p: V3[]; i: number[] }[] = [];
/** A ball of even triangles, each split into four `d` times. */
function ico(d: number): { p: V3[]; i: number[] } {
  if (balls[d]) return balls[d]; if (!d) { const t = (1 + Math.sqrt(5)) / 2; return balls[0] = { p: ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as V3[]).map(unit), i: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1] }; }
  const q = ico(d - 1), p = q.p.slice(), i: number[] = [], seen = new Map<number, number>(), mid = (a: number, b: number) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let m = seen.get(k); if (m === undefined) { m = p.length; p.push(unit(add(p[a], p[b]))); seen.set(k, m); } return m; };
  for (let t = 0; t < q.i.length; t += 3) { const [a, b, c] = [q.i[t], q.i[t + 1], q.i[t + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a); i.push(a, x, z, b, y, x, c, z, y, x, y, z); } return balls[d] = { p, i };
}
/** Smooth normals of a closed mesh. */
function normals(p: V3[], i: number[]): V3[] { const n = p.map((): V3 => [0, 0, 0]); for (let t = 0; t < i.length; t += 3) { const [a, b, c] = [p[i[t]], p[i[t + 1]], p[i[t + 2]]], f = cross(add(b, a, -1), add(c, a, -1)); for (let k = 0; k < 3; k++) { const q = n[i[t + k]]; q[0] += f[0]; q[1] += f[1]; q[2] += f[2]; } } return n.map(unit); }

/* ================= rocks ================= */
export interface RockLook { c?: string; top?: string; /** green on top, 0 to 1 */ moss?: number; detail?: number; /** how many flat faces were struck off */ chips?: number; ink?: Look['ink'] }
/** A rock about (rx, ry, rz) in size that sits with its foot a little in the ground: chipped by planes, then worn by noise. */
export function rock(b: MeshBatch, x: number, y: number, z: number, rx: number, ry: number, rz: number, seed: number, o: RockLook = {}): void {
  const r = dice(seed), { p: S, i: I } = ico(o.detail ?? 2), chips = Array.from({ length: o.chips ?? 9 }, () => { const a = r() * TAU, h = r() * 1.7 - .7; return { n: unit([Math.cos(a), h, Math.sin(a)]), d: .70 + .24 * r() }; }), C = hex(o.c ?? '#a59a8c'), T = hex(o.top ?? '#bfb5a4'), M = hex('#86a04a'), turn = r() * TAU, s0 = Math.sin(turn), c0 = Math.cos(turn);
  const P = S.map((d): V3 => { let q = 1 + .16 * (fbm(d[0] * 1.6 + seed, d[1] * 1.6, d[2] * 1.6) - .5); for (const k of chips) { const m = dot(d, k.n); if (m > 0) q = Math.min(q, k.d / m + .035 * (q * m - k.d)); } q += .07 * (fbm(d[0] * 5 + seed, d[1] * 5, d[2] * 5, 3) - .5); const u = d[0] * rx * q, v = d[2] * rz * q; return [x + u * c0 + v * s0, Math.max(y - ry * .5, y + d[1] * ry * q), z - u * s0 + v * c0]; });
  // creases: each triangle keeps its own corners, and only neighbours that face nearly the same way are smoothed together
  const face: V3[] = [], about: number[][] = P.map(() => []); for (let t = 0; t < I.length; t += 3) { const a = P[I[t]], f = unit(cross(add(P[I[t + 1]], a, -1), add(P[I[t + 2]], a, -1))); face.push(f); for (let k = 0; k < 3; k++) about[I[t + k]].push(t / 3); }
  const Q: V3[] = [], N: V3[] = [], K: RGB[] = [], J: number[] = []; for (let t = 0; t < I.length; t++) { const v = I[t], f = face[Math.floor(t / 3)]; let n: V3 = [0, 0, 0]; for (const g of about[v]) if (dot(face[g], f) > .86) n = add(n, face[g]); n = unit(n); const p = P[v], h = n[1] + (fbm(p[0] * 6, p[1] * 6, p[2] * 6, 3) - .5) * .7; Q.push(p); N.push(n); K.push(o.moss && h > 1.05 - o.moss * .9 ? mixc(M, T, .15) : mixc(C, T, clamp((h - .15) * 3))); J.push(t); }
  b.mesh(Q, N, K, J, { c: '#fff', fx: FX.ROCK, mat: MAT.ROCK }); if ((o.ink ?? 'hull') !== 'none') b.shell(P, normals(P, I), I);
}
/** A handful of pebbles strewn about a spot; `ok` may turn a place down, `y` gives the height of the ground. */
export function pebbles(b: MeshBatch, x: number, z: number, spread: number, n: number, seed: number, y: (x: number, z: number) => number, ok: (x: number, z: number) => boolean = () => true): void {
  const r = dice(seed), tones = ['#a59a8c', '#8d8580', '#c9bda6', '#b08f78', '#7f8b94']; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * spread, u = x + Math.sin(a) * d, v = z + Math.cos(a) * d, s = .022 + .055 * r() * r(); if (!ok(u, v)) continue; const t = tones[Math.floor(r() * 5)]; rock(b, u, y(u, v) + s * .15, v, s * (1 + r() * .7), s * .62, s, seed + i, { c: t, top: '#d5cab6', detail: 1, chips: 3, ink: s > .05 ? 'hull' : 'none' }); }
}

/* ================= leaves ================= */
/** Collects leaves: each a little kite, folded along the middle and bent at the tip. */
class Leaves {
  private readonly P: V3[] = []; private readonly N: V3[] = []; private readonly C: RGB[] = []; private readonly I: number[] = [];
  /** at: where the stalk ends, along: where it points, face: which way its upper side looks, light: the normal it is lit with */
  add(at: V3, along: V3, face: V3, len: number, wide: number, c: RGB, light: V3 = face, bend = .22): void {
    const s = unit(cross(along, face)), n = this.P.length, m = add(at, along, len * .46), up = (p: V3, k: number): V3 => add(p, face, k); this.P.push(at, up(add(m, s, wide / 2), len * .07), up(add(at, along, len), -len * bend), up(add(m, s, -wide / 2), len * .07)); const dark = mixc(c, [c[0] * .78, c[1] * .82, c[2] * .8], 1);
    for (let k = 0; k < 4; k++) { this.N.push(unit(add(light, s, k === 1 ? .28 : k === 3 ? -.28 : 0))); this.C.push(k === 0 ? dark : c); } this.I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  get count(): number { return this.P.length / 4; }
  flush(b: MeshBatch, fx: number = FX.LEAF): void { if (this.P.length) b.mesh(this.P, this.N, this.C, this.I, { c: '#fff', fx, mat: MAT.PLASTIC }); }
}
interface Clump { p: V3; r: number }
/** One cushion of foliage: a dark lumpy heart with an ink line, and leaves standing off it all round. */
function cushion(b: MeshBatch, L: Leaves, k: Clump, all: Clump[], squash: number, c: RGB, top: RGB, leaf: number, seed: number, detail = 2): void {
  const { p: S, i: I } = ico(detail), skin = (d: V3): number => k.r * (1 + .42 * (fbm(d[0] * 1.9 + seed, d[1] * 1.9 + seed * .7, d[2] * 1.9, 3) - .5)), P = S.map((d): V3 => { const q = skin(d); return [k.p[0] + d[0] * q, k.p[1] + d[1] * q * squash, k.p[2] + d[2] * q]; }), N = normals(P, I), deep: RGB = [c[0] * .80, c[1] * .86, c[2] * .84]; b.mesh(P, N, N.map(n => mixc(deep, c, clamp(n[1] * 1.4))), I, { c: '#fff', fx: FX.LEAF, mat: MAT.LEAF }); b.shell(P, N, I);
  const r = dice(seed + 3), n = Math.round(lush.k * 7.0 * k.r * k.r / (leaf * leaf)); for (let i = 0; i < n; i++) {
    const h = 1 - 2 * (i + .5) / n; if (h < -.55 && i % 3) continue; const a = i * 2.39996 + r() * .5, w = Math.sqrt(1 - h * h), d: V3 = [Math.cos(a) * w, h, Math.sin(a) * w], q = skin(d) * 1.0, p: V3 = [k.p[0] + d[0] * q, k.p[1] + d[1] * q * squash, k.p[2] + d[2] * q]; if (all.some(o => o !== k && Math.hypot(p[0] - o.p[0], (p[1] - o.p[1]) / squash, p[2] - o.p[2]) < o.r * .86)) continue;
    const o = unit([d[0], d[1] / squash, d[2]]), t = unit(cross(o, [r() - .5, r() - .5, r() - .5])), down = unit(add(add(t, o, .30 + .75 * r()), [0, -1, 0], .30)), f = unit(add(o, t, (r() - .5) * .9)), l = leaf * (.75 + .6 * r()); L.add(p, down, unit(cross(cross(down, f), down)), l, l * .58, mixc(c, top, clamp(.5 + .55 * o[1] + (r() - .5) * .7)), unit(add(o, f, .35)));
  }
}

/* ================= trees ================= */
/** A tapering limb along points, r at each of them; `flare` spreads the foot into roots. */
function limb(b: MeshBatch, pts: V3[], r: number[], c: RGB, seg: number, flare = 0, seed = 0): void {
  const P: V3[] = [], N: V3[] = [], C: RGB[] = [], I: number[] = []; let n: V3 = [.31, .2, .93]; pts.forEach((p, j) => { const t = unit(add(pts[Math.min(j + 1, pts.length - 1)], pts[Math.max(j - 1, 0)], -1)); n = unit(add(n, t, -dot(n, t))); const q = cross(t, n); for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, e = flare * Math.exp(-j * 1.15) * (.55 + .8 * Math.max(0, Math.sin(a * 2.5 + seed)) ** 2) + .16 * (noise(Math.cos(a) * 1.5 + seed, j * .8, Math.sin(a) * 1.5) - .5), w = r[j] * (1 + e), d = add([n[0] * Math.cos(a), n[1] * Math.cos(a), n[2] * Math.cos(a)], q, Math.sin(a)); P.push(add(p, d, w)); N.push(unit(add(d, t, flare && j < 2 ? .35 : 0))); C.push(mixc(c, [c[0] * 1.22, c[1] * 1.2, c[2] * 1.12], noise(a * 2, j * .9, seed) * .6)); } });
  for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, d = a + seg + 1; I.push(a, a + 1, d, a + 1, d + 1, d); } b.mesh(P, N, C, I, { c: '#fff', mat: MAT.BARK }); b.shell(P, N, I);
}
/** A broad-leaved tree about 3.6 s high. The trunk forks, each limb forks again, and the leaves gather round the ends of the twigs. */
export function tree(b: MeshBatch, x: number, y: number, z: number, s: number, c: string, top: string, seed: number, /** size of a leaf; bigger leaves are fewer */ leaf = .175): void {
  const r = dice(seed), wood = hex('#7f5535'), ends: Clump[] = [], C = hex(c), T = hex(top), L = new Leaves();
  const grow = (p: V3, d: V3, len: number, rad: number, depth: number): void => {
    const n = depth ? 4 : 6, pts: V3[] = [p], w: number[] = [rad]; let q = p, e = d; for (let i = 1; i <= n; i++) { e = unit([e[0] + (r() - .5) * .34, e[1] + .10 + (r() - .5) * .12, e[2] + (r() - .5) * .34]); q = add(q, e, len / n); pts.push(q); w.push(rad * (1 - .42 * i / n)); } limb(b, pts, w, wood, depth ? 6 : 9, depth ? 0 : .9, seed + depth);
    if (depth === 2 || (depth === 1 && r() < .18)) { ends.push({ p: q, r: s * (.50 + .20 * r()) }); return; }
    const kids = depth ? 2 : 4, a0 = r() * TAU; for (let i = 0; i < kids; i++) { const a = a0 + i / kids * TAU + (r() - .5) * .6, out = depth ? .55 + .35 * r() : .62 + .30 * r(), side = unit(cross(e, [Math.sin(a), .1, Math.cos(a)])); grow(q, unit([e[0] + side[0] * out, e[1] * .85 + .05, e[2] + side[2] * out]), len * (depth ? .68 : .46) * (.85 + .3 * r()), w[n] * .74, depth + 1); }
  };
  b.veiled(() => { grow([x, y - .06 * s, z], unit([(r() - .5) * .16, 1, (r() - .5) * .16]), 1.55 * s, .155 * s, 0); const mid = ends.reduce<V3>((m, k) => add(m, k.p, 1 / ends.length), [0, 0, 0]); ends.push({ p: [mid[0], mid[1] + .42 * s, mid[2]], r: .80 * s }); ends.forEach((k, i) => cushion(b, L, k, ends, .80, C, T, leaf * Math.sqrt(s), seed * 3 + i * 7.3, k.r > .9 && leaf < .2 ? 3 : 2)); }, () => L.flush(b));
}
/** A bush: a few cushions close to the ground, sometimes in flower. */
export function bush(b: MeshBatch, x: number, y: number, z: number, s: number, c: string, top: string, seed: number, bloom?: string): void {
  const r = dice(seed), L = new Leaves(), k: Clump[] = [[0, 0, .42], [.34, .08, .32], [-.32, .06, .34], [.06, -.14, .30]].map(([u, v, w]) => ({ p: [x + u * s, y + w * .62 * s, z + v * s] as V3, r: w * s * (.95 + .2 * r()) })); b.veiled(() => k.forEach((q, i) => cushion(b, L, q, k, .86, hex(c), hex(top), .105, seed * 5 + i * 3.1)), () => {
    L.flush(b); if (bloom) for (let i = 0; i < 16; i++) { const q = k[Math.floor(r() * 3)], a = r() * TAU, h = .25 + .7 * r(), w = Math.sqrt(1 - h * h), d: V3 = [Math.sin(a) * w, h, Math.cos(a) * w]; blossom(b, add(q.p, [d[0], d[1] * .86, d[2]], q.r * 1.07), d, .052 + .02 * r(), bloom, r() * TAU); } });
}
/** A little round tree in a pot: a stem and one thick head of leaves. */
export function houseplant(b: MeshBatch, x: number, y: number, z: number, s: number, seed: number): void {
  const L = new Leaves(), C = hex('#5f8f3c'), T = hex('#9dbf58'), k: Clump[] = [[0, .30, 0, .25], [.13, .50, .06, .20], [-.12, .46, -.05, .19], [.02, .70, -.02, .15]].map(([u, h, v, r]) => ({ p: [x + u * s, y + h * s, z + v * s] as V3, r: r * s })); limb(b, [[x, y - .05 * s, z], [x + .01, y + .15 * s, z], [x, y + .4 * s, z]], [.026 * s, .022 * s, .018 * s], hex('#7f5535'), 6); k.forEach((q, i) => cushion(b, L, q, k, .94, C, T, .075 * s, seed + i * 3.3, 1)); L.flush(b);
}
/** A flower with five petals that looks along `n`. */
export function blossom(b: MeshBatch, p: V3, n: V3, r: number, c: string, turn = 0, eye = '#f7c64a'): void {
  const u = unit(cross(n, Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(n, u), P: V3[] = [], N: V3[] = [], C: RGB[] = [], I: number[] = [], K = hex(c), Y = hex(eye), put = (a: number, d: number, h: number, k: RGB): number => { P.push(add(add(add(p, u, Math.cos(a) * d), v, Math.sin(a) * d), n, h)); N.push(unit(add(add(n, u, Math.cos(a) * .35), v, Math.sin(a) * .35))); C.push(k); return P.length - 1; }, heart: RGB = [K[0] * .86, K[1] * .74, K[2] * .74];
  for (let i = 0; i < 5; i++) { const a = turn + i / 5 * TAU, m = put(a, 0, 0, heart), l = put(a - .42, r * .72, r * .22, K), t1 = put(a - .2, r * 1.02, r * .10, K), t2 = put(a + .2, r * 1.02, r * .10, K), e = put(a + .42, r * .72, r * .22, K); I.push(m, l, t1, m, t1, t2, m, t2, e); } const o = put(0, 0, r * .30, Y); for (let i = 0; i < 6; i++) put(i / 6 * TAU, r * .26, r * .14, Y); for (let i = 0; i < 6; i++) I.push(o, o + 1 + i, o + 1 + (i + 1) % 6); b.mesh(P, N, C, I, { c: '#fff', mat: MAT.PLASTIC });
}
/** A fern: fronds that arch out of one point, each a row of leaflets that shrink towards the tip. */
export function fern(b: MeshBatch, x: number, y: number, z: number, s: number, seed: number, c = '#5f8f3c', top = '#93b956'): void {
  const r = dice(seed), L = new Leaves(), C = hex(c), T = hex(top), n = 9; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .5, l = s * (.75 + .4 * r()), up = .62 + .35 * r(), d: V3 = [Math.sin(a), 0, Math.cos(a)], side: V3 = [d[2], 0, -d[0]], rib = (t: number): V3 => [x + d[0] * l * t * (1 - .12 * t), y + l * (up * 1.7 * t - (up * 1.7 + .05) * t * t * .86), z + d[2] * l * t * (1 - .12 * t)], steps = 10; for (let j = 1; j <= steps; j++) { const t = j / (steps + .5), p = rib(t), f = unit(add(rib(t + .02), p, -1)), nn = unit(cross(f, side)), up2: V3 = nn[1] < 0 ? [-nn[0], -nn[1], -nn[2]] : nn, w = l * .30 * Math.sin(Math.PI * Math.min(1, .2 + t * .8)) ** .8, k = mixc(C, T, clamp(t + (r() - .5) * .4)); for (const q of [-1, 1]) L.add(p, unit(add([side[0] * q, 0, side[2] * q], f, .55)), up2, w, w * .36, k, up2, .18); } } L.flush(b);
}
/** Toadstools in a ring of three or so. */
export function toadstools(b: MeshBatch, x: number, y: number, z: number, s: number, seed: number): void { const r = dice(seed); for (let i = 0; i < 3; i++) { const a = i * 2.3 + seed, d = i ? s * (.7 + .5 * r()) : 0, h = s * (i ? .55 : 1) * (.8 + .4 * r()), u = x + Math.sin(a) * d, v = z + Math.cos(a) * d, w = h * .52; b.lathe([[h * .13, 0], [h * .10, h * .35], [h * .09, h * .72]], u, y, v, { c: '#f4e8d2', ink: 'hull', mat: MAT.PLASTER }, 7); b.lathe([[h * .08, h * .62], [w * .96, h * .60], [w, h * .68], [w * .78, h * .90], [w * .36, h * 1.03], [0, h * 1.06]], u, y, v, { c: '#cf4a34', ink: 'hull', mat: MAT.PAINT }, 10); for (let k = 0; k < 6; k++) { const q = k * 2.4, e = .25 + .55 * ((k * .618) % 1); b.ball(h * .05, h * .025, h * .05, u + Math.sin(q) * w * e, y + h * (1.06 - .30 * e * e), v + Math.cos(q) * w * e, { c: '#fff3e0', ink: 'none' }, 0, 4); } } }

/* ================= ivy ================= */
export interface Patch { /** where it comes out of the ground, along the wall */ from: number[]; /** how far it may spread: [left, right, top] */ to: [number, number, number]; /** windows and doors: [left, bottom, right, top] */ keep: [number, number, number, number][]; seed: number; c?: string; top?: string; bloom?: string; /** total length of the shoots in metres */ length?: number }
/** Ivy on a wall. Local x runs along the wall, y up, +z away from it. Shoots climb, wander, fork, and turn away from windows. */
export function ivy(b: MeshBatch, o: Patch): void {
  const r = dice(o.seed), L = new Leaves(), C = hex(o.c ?? '#4f8038'), T = hex(o.top ?? '#8fb552'), step = .075, shut = (x: number, y: number) => x < o.to[0] || x > o.to[1] || y > o.to[2] || y < .02 || o.keep.some(k => x > k[0] - .09 && x < k[2] + .09 && y > k[1] - .10 && y < k[3] + .09), queue = o.from.map(x => ({ x, y: .03, a: Math.PI / 2 + (r() - .5) * .5, n: 60, w: .016, first: true })), flowers: V3[] = []; let left = (o.length ?? 26) * 1.35 / step;
  while (queue.length && left > 0) {
    const q = queue.shift()!, line: V3[] = [[q.x, q.y - (q.first ? .1 : 0), .022]]; for (let i = 0; i < q.n && left > 0; i++) {
      let a = q.a + (r() - .5) * .75; a += Math.sin(Math.PI / 2 - a) * .07; let ok = false; for (let k = 0; k < 9 && !ok; k++) { const b2 = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .42; if (!shut(q.x + Math.cos(b2) * step * 2, q.y + Math.sin(b2) * step * 2)) { a = b2; ok = true; } } if (!ok) break;
      q.a = a; q.x += Math.cos(a) * step; q.y += Math.sin(a) * step; left--; if (i % 2) line.push([q.x, q.y, .022 + .01 * r()]);
      const full = .055 + .075 * Math.min(1, q.w / .016) * (1 - q.y / 4.5); for (let k = 0; k < (lush.k > .8 ? 5 : 3); k++) { const s = k % 2 ? 1 : -1, e = a + s * (.7 + r() * .8), h = .028 + r() * .055, l = .085 + .065 * r(), f = unit([(r() - .5) * .7, .25 + (r() - .5) * .5, 1]), al = unit([Math.cos(e), Math.sin(e) - .55, .10]); L.add([q.x + (r() - .5) * 2 * full, q.y + (r() - .5) * 2 * full, h], unit(add(al, f, -dot(al, f))), f, l, l * .86, mixc(C, T, clamp(r() * .9 + q.y * .08)), unit([f[0], f[1] + .25, f[2]]), .16); }
      if (o.bloom && r() < .05) flowers.push([q.x + (r() - .5) * .1, q.y + (r() - .5) * .1, .12]); if (r() < .15 && i > 3) queue.push({ x: q.x, y: q.y, a: a + (r() < .5 ? -1 : 1) * (.7 + r() * .6), n: Math.round(8 + r() * 30), w: q.w * .7, first: false });
    } if (line.length > 1) b.bar(line, q.w, { c: '#6b4a2c', ink: 'none', mat: MAT.BARK }, 4, Math.min(24, line.length * 2));
  } L.flush(b); flowers.forEach(p => blossom(b, p, unit([(r() - .5) * .5, .2, 1]), .05 + .025 * r(), o.bloom!, r() * TAU));
}
/** A row of leaves and flowers for a window box, `w` wide; stands on (0, 0, 0) and hangs a little over the front. */
export function flowerRow(b: MeshBatch, w: number, seed: number, blooms: string[]): void {
  const r = dice(seed), L = new Leaves(), C = hex('#5f8a3c'), T = hex('#9dbf58'), n = Math.round(w / .034 * (lush.k > .8 ? 1 : .6)); for (let i = 0; i < n; i++) { const x = (i + .5) / n * w - w / 2, a = r() * TAU, d = unit([Math.sin(a) * .7, .35 + .75 * r() - (i % 4 ? 0 : .8), .35 + Math.cos(a) * .6]), f = unit(add([0, .5, 1], d, -dot([0, .5, 1], d))), l = .09 + .06 * r(); L.add([x, .01, (r() - .5) * .09], d, f, l, l * .55, mixc(C, T, r()), unit([d[0] * .5, .6, .6])); } L.flush(b);
  const m = Math.round(w / .19); for (let i = 0; i < m; i++) { const x = (i + .5) / m * w - w / 2 + (r() - .5) * .05, y = .085 + .05 * r(), z = .03 + .05 * r(); blossom(b, [x, y, z], unit([(r() - .5) * .6, .55, .9]), .040 + .012 * r(), blooms[i % blooms.length], r() * TAU); }
}
