import * as THREE from 'three';
import { order } from '../world/order';

/** Small maths and surface-building helpers shared by the avatar's geometry (ported from reference/character.html). */
export type Vec3 = THREE.Vector3;
export type Fn1 = (x: number) => number;
export interface Row { p: Vec3; u?: number; v?: number; crease?: number }
export type Pts = number[][];

export const V = (x = 0, y = 0, z = 0): Vec3 => new THREE.Vector3(x, y, z);
export const rgb = (h: string): Vec3 => { const n = parseInt(h.slice(1), 16); return V((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
export const TAU = Math.PI * 2;
export const rad = (d: number): number => d * Math.PI / 180;
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const spow = (v: number, p: number): number => Math.sign(v) * Math.pow(Math.abs(v), p);
export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const run = <T>(n: number, f: (t: number) => T): T[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** Monotone cubic through [x,y] pairs: never overshoots, so silhouettes stay clean. */
export function curve(pts: Pts): Fn1 {
  const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]), d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return v => {
    if (v <= x[0]) return y[0]; if (v >= x[n - 1]) return y[n - 1];
    let i = 0; while (v > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (v - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export interface Profile { w: Fn1; f: Fn1; b: Fn1; c: Fn1; n: number | Fn1; lo: number; hi: number }
/** A body profile: rows of [y, halfWidth, frontZ, backZ, centreZ], bottom to top. */
export function profile(rows: Pts, power: number | Fn1): Profile {
  const c = [1, 2, 3, 4].map(k => curve(rows.map(r => [r[0], r[k]])));
  return { w: c[0], f: c[1], b: c[2], c: c[3], n: power, lo: rows[0][0], hi: rows[rows.length - 1][0] };
}
export const power = (p: Profile, y: number): number => typeof p.n === 'function' ? p.n(y) : p.n;
/** Point on a profile's ring. Angle 0 faces you, +90 degrees is image right. */
export function ring(p: Profile, y: number, a: number): Vec3 {
  const s = Math.sin(a), c = Math.cos(a), e = 2 / power(p, y), zc = p.c(y);
  return V(p.w(y) * spow(s, e), y, zc + (c > 0 ? p.f(y) - zc : zc - p.b(y)) * spow(c, e));
}
export function frontZ(p: Profile, x: number, y: number): number {
  const t = Math.min(1, Math.abs(x) / p.w(y)), n = power(p, y);
  return p.c(y) + (p.f(y) - p.c(y)) * Math.pow(1 - Math.pow(t, n), 1 / n);
}
export function inside(p: Profile, q: Vec3): boolean {
  if (q.y < p.lo || q.y > p.hi) return false;
  const zc = p.c(q.y), d = q.z > zc ? p.f(q.y) - zc : zc - p.b(q.y), n = power(p, q.y);
  return Math.pow(Math.abs(q.x) / p.w(q.y), n) + Math.pow(Math.abs(q.z - zc) / d, n) < 1;
}

export interface GridOpts { closed?: boolean; out?: Vec3 }
/** A grid surface from fn(u,v). closed: u wraps round. Winding is fixed to face outwards. */
export function grid(nu: number, nv: number, fn: (u: number, v: number, i: number, j: number) => Row, o: GridOpts = {}): THREE.BufferGeometry {
  const W = nu + 1, count = W * (nv + 1), P = new Float32Array(count * 3), T = new Float32Array(count * 2), N = new Float32Array(count * 3), I = new Uint32Array(nu * nv * 6);
  let C: Float32Array | null = null;
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    const r = fn(i / nu, j / nv, i, j); P[k * 3] = r.p.x; P[k * 3 + 1] = r.p.y; P[k * 3 + 2] = r.p.z; T[k * 2] = r.u ?? i / nu; T[k * 2 + 1] = r.v ?? j / nv;
    if (r.crease !== undefined) (C ??= new Float32Array(count))[k] = r.crease;
  }
  let w = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; I[w++] = a; I[w++] = a + 1; I[w++] = a + W; I[w++] = a + 1; I[w++] = a + W + 1; I[w++] = a + W; }
  for (let k = 0; k < I.length; k += 3) {   // area-weighted face normals gathered at the vertices
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  if (o.closed) for (let j = 0; j <= nv; j++) { const a = j * W * 3, b = a + nu * 3; for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = N[a + k] + N[b + k]; }
  for (let k = 0; k < N.length; k += 3) { const l = Math.sqrt(N[k] * N[k] + N[k + 1] * N[k + 1] + N[k + 2] * N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
  let out = 0;
  if (o.out === undefined) for (let j = 0; j <= nv; j++) {
    let cx = 0, cy = 0, cz = 0; for (let i = 0; i <= nu; i++) { const k = (j * W + i) * 3; cx += P[k]; cy += P[k + 1]; cz += P[k + 2]; }
    cx /= W; cy /= W; cz /= W;
    for (let i = 0; i <= nu; i++) { const k = (j * W + i) * 3; out += (P[k] - cx) * N[k] + (P[k + 1] - cy) * N[k + 1] + (P[k + 2] - cz) * N[k + 2]; }
  } else for (let k = 0; k < N.length; k += 3) out += N[k] * o.out.x + N[k + 1] * o.out.y + N[k + 2] * o.out.z;
  if (out < 0) { for (let k = 0; k < I.length; k += 3) { const t = I[k]; I[k] = I[k + 1]; I[k + 1] = t; } for (let k = 0; k < N.length; k++) N[k] = -N[k]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (C) g.setAttribute('aCrease', new THREE.BufferAttribute(C, 1));
  g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}

export type Radius = (t: number, a: number) => number | [number, number];
export interface TubeOpts { nu?: number; nv?: number; n0?: Vec3; girth?: number; unit?: boolean; crease?: (t: number, a: number) => number }
/** A tube along a path. radius(t) may return a number or [side, thickness]. */
export function tube(pts: Vec3[] | THREE.Curve<Vec3>, radius: Radius, o: TubeOpts = {}): THREE.BufferGeometry {
  const nu = o.nu ?? 14, nv = o.nv ?? 36;
  const c = Array.isArray(pts) ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : pts;
  c.arcLengthDivisions = Math.min(200, Math.max(48, nv * 5));   // three.js defaults to 200 steps, far more than a short line needs
  const L = c.getLength(), P: Vec3[] = [], N: Vec3[] = [], B: Vec3[] = [];
  let n = (o.n0 ?? V(0, 0, 1)).clone();
  for (let j = 0; j <= nv; j++) {
    const t = c.getTangentAt(j / nv); P.push(c.getPointAt(j / nv));
    n = n.clone().addScaledVector(t, -n.dot(t)).normalize(); N.push(n); B.push(V().crossVectors(t, n));
  }
  const ang = Array.from({ length: nu + 1 }, (_, i) => (i % nu) / nu * TAU), cos = ang.map(Math.cos), sin = ang.map(Math.sin);
  return grid(nu, nv, (u, v, i, j) => {
    const a = ang[i], r = radius(v, a), rs = typeof r === 'number' ? r : r[0], rt = typeof r === 'number' ? r : r[1];
    return { p: P[j].clone().addScaledVector(N[j], cos[i] * rt).addScaledVector(B[j], sin[i] * rs),
      u: u * (o.girth ?? 1), v: o.unit ? v : v * L, crease: o.crease ? o.crease(v, a) : undefined };
  }, { closed: true });
}

/** Pen line: a thin tapered tube lying on a surface. Segment counts are cut to about a third of the original drawing. */
export function pen(pts: Vec3[], w = .016, o: { taper?: number; bold?: number; nv?: number } = {}): THREE.BufferGeometry {
  const taper = o.taper ?? .75, bold = o.bold;
  return tube(pts, t => {
    let r = w * (1 - taper * Math.pow(Math.abs(2 * t - 1), 2.2));
    if (bold !== undefined) r *= 1 + 1.5 * Math.exp(-Math.pow((t - bold) / .11, 2));
    return Math.max(r, .002);
  }, { nu: 4, nv: Math.max(4, Math.round((o.nv ?? 28) * .36)), unit: true });
}

export const spline = (pts: Pts): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], p[2])), false, 'centripetal');

/** Fills a constant per-vertex attribute. */
export function fillAttr(g: THREE.BufferGeometry, name: string, value: number[]): THREE.BufferGeometry {
  const n = g.attributes.position.count, s = value.length, a = new Float32Array(n * s);
  for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) a[i * s + k] = value[k];
  g.setAttribute(name, new THREE.BufferAttribute(a, s)); return g;
}

const offsets = (list: THREE.BufferGeometry[]): number[] => { let n = 0; return list.map(g => { const at = n; n += g.attributes.position.count; return at; }); };
/** Concatenates index lists, each shifted to where its vertices start. */
function joinIndex(list: THREE.BufferGeometry[], at: number[]): THREE.BufferAttribute {
  let n = 0; for (const g of list) n += g.index!.count;
  const I = new Uint32Array(n); let w = 0;
  list.forEach((g, k) => { const x = g.index!.array, b = at[k]; for (let i = 0; i < x.length; i++) I[w++] = x[i] + b; });
  return new THREE.BufferAttribute(I, 1);
}

/** Joins geometries. Attributes missing on a part are filled from `defaults`; anything not listed there is dropped. */
export function merge(list: THREE.BufferGeometry[], defaults?: Record<string, number[]>): THREE.BufferGeometry {
  const sizes: Record<string, number> = {};
  if (defaults) for (const k in defaults) sizes[k] = defaults[k].length;
  else for (const k in list[0].attributes) sizes[k] = list[0].attributes[k].itemSize;
  const out = new THREE.BufferGeometry(); let total = 0; for (const g of list) total += g.attributes.position.count;
  for (const k in sizes) {
    const size = sizes[k], a = new Float32Array(total * size); let o = 0;
    for (const g of list) {
      const n = g.attributes.position.count, src = g.attributes[k];
      if (src) a.set(src.array as Float32Array, o);
      else { const d = defaults![k]; for (let i = 0; i < n; i++) for (let s = 0; s < size; s++) a[o + i * size + s] = d[s]; }
      o += n * size;
    }
    out.setAttribute(k, new THREE.BufferAttribute(a, size));
  }
  out.setIndex(joinIndex(list, offsets(list))); return out;
}

/** The same triangles, in an order that is quicker to draw. */
export const quick = <T extends THREE.BufferGeometry>(g: T): T => { const a = g.index?.array; if (a) a.set(order(a)); return g; };
export interface Piece { geo: THREE.BufferGeometry; line?: boolean; cast?: boolean }
export interface Bucket { fill: THREE.BufferGeometry; line: THREE.BufferGeometry; shadow: THREE.BufferGeometry }
/** One set of vertex buffers with three index lists: what is filled, what is inked, what casts a shadow. */
export function bucket(pieces: Piece[], defaults: Record<string, number[]>): Bucket {
  const geos = pieces.map(p => p.geo), fill = merge(geos, defaults), at = offsets(geos);
  const sub = (want: (p: Piece) => boolean): THREE.BufferGeometry => {
    const pick = pieces.map((_, i) => i).filter(i => want(pieces[i])), g = new THREE.BufferGeometry();
    for (const k in fill.attributes) g.setAttribute(k, fill.attributes[k]);
    g.setIndex(joinIndex(pick.map(i => geos[i]), pick.map(i => at[i]))); return quick(g);
  };
  return { fill: quick(fill), line: sub(p => p.line !== false), shadow: sub(p => p.cast !== false) };
}
