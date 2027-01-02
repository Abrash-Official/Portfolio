import * as THREE from 'three';
import { FX } from './fx';
import { madeOf, MAT } from './materials';

export type RGB = [number, number, number];
const cache = new Map<string, RGB>();
export function hex(c: string): RGB {
  let v = cache.get(c); if (!v) { const n = parseInt(c.slice(1), 16); v = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; cache.set(c, v); } return v;
}

export interface Look {
  c: string;            // colour
  top?: string;         // colour of the upward face
  px?: string; nx?: string; pz?: string; nz?: string;   // colours per side
  fx?: number; glow?: number; ach?: number;
  mat?: number;         // what it is made of (see materials.ts); guessed from the effect and the colour if left out
  lamp?: number;        // goes dark with this light (see lights.ts)
  ink?: 'edge' | 'thin' | 'hull' | 'none';
  seg?: number;         // largest quad edge, so baked lamplight has vertices to live on
  bottom?: boolean;     // also draw the underside
}
/** Lamplight arriving at a point: up to eight strengths, one for each light in the room, then the number of the room's first light. */
export type LampSampler = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number[];

/** Where a zone starts in each index list (for edges: in the instance list). */
export interface Zone { name: string; fill: number; hull: number; decal: number; edge: number }

class Buffers {
  pos: number[] = []; nor: number[] = []; col: number[] = []; lamp: number[] = []; lamp2: number[] = []; /** first light of its room, and the light it belongs to */ sw: number[] = []; meta: number[] = []; uv: number[] = []; idx: number[] = [];
  /** Where each shape starts in the index list. */ readonly marks: number[] = [];
  get count(): number { return this.pos.length / 3; }
}

/**
 * Collects the whole house into a handful of buffers: one filled mesh, one ink-hull mesh for round things,
 * one instanced set of ink edges for square things, one textured mesh for pictures and screens.
 */
export class MeshBatch {
  readonly fill = new Buffers(); readonly hull = new Buffers(); readonly decals = new Buffers(); readonly glass = new Buffers();
  readonly edgeA: number[] = []; readonly edgeB: number[] = []; readonly edgeMeta: number[] = [];
  bone = 0;
  /** Things that may dissolve when they get between the camera and him: number 1 is veils[0], as boxes [x0,y0,z0,x1,y1,z1] round their parts. */ readonly veils: number[][][] = []; /** and their triangles, nine numbers each */ readonly solids: Float32Array[] = []; private veil = 0;
  /** Parts of the house that can be drawn on their own, in the order they were built. */ readonly zones: Zone[] = [];
  private readonly m = new THREE.Matrix4(); private readonly stack: THREE.Matrix4[] = [];
  private readonly v = new THREE.Vector3(); private readonly n = new THREE.Vector3(); private readonly t = new THREE.Matrix4(); private readonly e = new THREE.Euler();

  constructor(private readonly lampAt: LampSampler) {}

  /** From here on, everything built belongs to the zone `name`. */
  begin(name: string): void { this.zones.push({ name, fill: this.fill.idx.length, hull: this.hull.idx.length, decal: this.decals.idx.length, edge: this.edgeMeta.length / 4 }); }

  /** Everything built inside `fn` is placed at (x,y,z) and turned by ry (then rx, rz). */
  at(x: number, y: number, z: number, ry: number, fn: () => void, rx = 0, rz = 0): void {
    this.stack.push(this.m.clone()); this.m.multiply(this.t.makeTranslation(x, y, z)); if (ry || rx || rz) this.m.multiply(this.t.makeRotationFromEuler(this.e.set(rx, ry, rz, 'YXZ'))); fn(); this.m.copy(this.stack.pop()!);
  }
  /** Everything built inside `fn` can dissolve together, as one thing. */
  veiled(fn: () => void, /** dissolves with it, but is too light to hide anything */ leaves?: () => void): void {
    this.veil = this.veils.length + 1; const { idx, marks, pos } = this.fill, from = marks.length, start = idx.length; fn(); const veil = this.veil, end = idx.length, cuts = [...new Set([start, ...marks.slice(from), end])]; this.veil = 0; const parts: number[][] = [];
    for (let i = 0; i < cuts.length - 1; i++) { const q = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let j = cuts[i]; j < cuts[i + 1]; j++) for (let a = 0; a < 3; a++) { const v = pos[idx[j] * 3 + a]; if (v < q[a]) q[a] = v; if (v > q[a + 3]) q[a + 3] = v; } parts.push(q); } this.veils.push(parts); const tri = new Float32Array((end - start) * 3); for (let j = start, k = 0; j < end; j++) for (let a = 0; a < 3; a++) tri[k++] = pos[idx[j] * 3 + a]; this.solids.push(tri); if (leaves) { this.veil = veil; leaves(); this.veil = 0; }
  }
  /** Everything drawn in here, its ink too, belongs to trophy number `n`. */
  asTrophy(n: number, fn: () => void): void { this.trophy = n; fn(); this.trophy = 0; }
  private trophy = 0;
  /** Everything built in here is made of this, unless it says otherwise itself. */
  of(mat: number, fn: () => void): void { const was = this.made; this.made = mat; fn(); this.made = was; }
  private made: number | undefined = undefined; private soft = false;
  withBone(bone: number, fn: () => void): void { const b = this.bone; this.bone = bone; fn(); this.bone = b; }
  world(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }

  private vert(b: Buffers, x: number, y: number, z: number, nx: number, ny: number, nz: number, c: RGB, k: Look, u = 0, w = 0): number {
    const p = this.v.set(x, y, z).applyMatrix4(this.m), n = this.n.set(nx, ny, nz).transformDirection(this.m), i = b.count;
    b.pos.push(p.x, p.y, p.z); b.nor.push(n.x, n.y, n.z); b.col.push(c[0], c[1], c[2], k.glow ?? 0); b.meta.push(this.bone, k.fx ?? 0, k.ach ?? 0, this.veil);
    const l = this.lampAt(p.x, p.y, p.z, n.x, n.y, n.z); b.lamp.push(l[0], l[1], l[2], l[3]); b.lamp2.push(l[4] ?? 0, l[5] ?? 0, l[6] ?? 0, l[7] ?? 0); b.sw.push(l[8] ?? 0, k.lamp ?? 0, k.mat ?? this.made ?? madeOf(k.fx ?? 0, c[0], c[1], c[2], k.glow ?? 0, this.soft), 0); if (b === this.decals) b.uv.push(u, w); return i;
  }
  private hullVert(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    const b = this.hull, p = this.v.set(x, y, z).applyMatrix4(this.m), n = this.n.set(nx, ny, nz).transformDirection(this.m), i = b.count;
    b.pos.push(p.x, p.y, p.z); b.nor.push(n.x, n.y, n.z); b.meta.push(this.bone, 0, this.trophy, this.veil); return i;
  }
  edge(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thin = false): void {
    const a = this.v.set(x0, y0, z0).applyMatrix4(this.m); this.edgeA.push(a.x, a.y, a.z); const b = this.v.set(x1, y1, z1).applyMatrix4(this.m); this.edgeB.push(b.x, b.y, b.z); this.edgeMeta.push(this.bone, 0, (thin ? 1 : 0) + 2 * this.trophy, this.veil);
  }
  polyline(p: number[][], closed = false, thin = false): void { for (let i = 0; i < p.length - (closed ? 0 : 1); i++) { const a = p[i], b = p[(i + 1) % p.length]; this.edge(a[0], a[1], a[2], b[0], b[1], b[2], thin); } }

  /** A flat quad split into cells no larger than `seg`. o: corner, u and v: edge vectors, n: normal. */
  private quad(o: number[], u: number[], v: number[], n: number[], c: RGB, k: Look): void {
    const lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v[0], v[1], v[2]), s = k.seg ?? 1.1, nu = Math.max(1, Math.ceil(lu / s)), nv = Math.max(1, Math.ceil(lv / s)), base = this.fill.count, I = this.fill.idx;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu, b = j / nv; this.vert(this.fill, o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b, n[0], n[1], n[2], c, k); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; I.push(a, b, d, b, e, d); }
  }

  /** A sharp box standing on y (bottom centre at x,y,z). */
  box(w: number, h: number, d: number, x: number, y: number, z: number, k: Look): void {
    this.fill.marks.push(this.fill.idx.length);
    const x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2, C = hex(k.c), side = (s?: string) => s ? hex(s) : C;
    this.quad([x0, y1, z1], [w, 0, 0], [0, 0, -d], [0, 1, 0], side(k.top), k);
    this.quad([x0, y, z1], [w, 0, 0], [0, h, 0], [0, 0, 1], side(k.pz), k); this.quad([x1, y, z0], [-w, 0, 0], [0, h, 0], [0, 0, -1], side(k.nz), k);
    this.quad([x1, y, z1], [0, 0, -d], [0, h, 0], [1, 0, 0], side(k.px), k); this.quad([x0, y, z0], [0, 0, d], [0, h, 0], [-1, 0, 0], side(k.nx), k);
    if (k.bottom) this.quad([x0, y, z0], [w, 0, 0], [0, 0, d], [0, -1, 0], C, k);
    const ink = k.ink ?? 'edge'; if (ink === 'none' || ink === 'hull') return; const t = ink === 'thin';
    this.polyline([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], true, t); this.polyline([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], true, t);
    for (const [a, b] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) this.edge(a, y, b, a, y1, b, t);
  }

  /** A flat floor patch. Rug layers are given at an easy-to-read spacing and pressed flat here, below the avatar's shadow plane. */
  slab(x0: number, z0: number, x1: number, z1: number, y: number, k: Look, border = false): void {
    y *= .6;
    this.fill.marks.push(this.fill.idx.length);
    this.quad([x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], [0, 1, 0], hex(k.c), k); if (border) this.polyline([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], true, true);
  }

  /** A single free-standing face: corner o, edge vectors u and v, normal n. */
  plane(o: number[], u: number[], v: number[], n: number[], k: Look): void { this.fill.marks.push(this.fill.idx.length); this.quad(o, u, v, n, hex(k.c), k); }

  /** A soft box with rounded edges of radius r. */
  rbox(w: number, h: number, d: number, x: number, y: number, z: number, r: number, k: Look, puff = 0): void {
    this.fill.marks.push(this.fill.idx.length); this.soft = puff > 0;
    r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001); const s = 2, cy = y + h / 2, C = hex(k.c), T = k.top ? hex(k.top) : C;
    const ax = (half: number) => { const p: number[] = []; for (let i = 0; i <= s; i++) p.push(-half + r * (1 - Math.cos(i / s * Math.PI / 2)) * 1); const q = p.slice().reverse().map(a => -a); return p.concat(q); };
    const face = (a: number, b: number, c: number, sg: number) => {   // a,b: in-plane axes, c: the axis it faces
      const H = [w / 2, h / 2, d / 2], pa = ax(H[a]), pb = ax(H[b]), n = pa.length, fb = this.fill.count, hb = this.hull.count, flip = ((b - a + 3) % 3 === 1 ? 1 : -1) * sg < 0;
      for (const vb of pb) for (const va of pa) {
        const p = [0, 0, 0]; p[a] = va; p[b] = vb; p[c] = sg * H[c]; const q = p.map((e, i) => Math.max(-(H[i] - r), Math.min(H[i] - r, e))), dn = p.map((e, i) => e - q[i]), l = Math.hypot(dn[0], dn[1], dn[2]) || 1, nn = dn.map(e => e / l);
        const bulge = puff * (1 - (p[a] / H[a]) ** 2) * (1 - (p[b] / H[b]) ** 2), o = q.map((e, i) => e + nn[i] * r); o[c] += sg * bulge;
        this.vert(this.fill, x + o[0], cy + o[1], z + o[2], nn[0], nn[1], nn[2], nn[1] > .7 ? T : C, k); if (k.ink !== 'none') this.hullVert(x + o[0], cy + o[1], z + o[2], nn[0], nn[1], nn[2]);
      }
      const put = (I: number[], base: number) => { for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const A = base + j * n + i, B = A + 1, D = A + n, E = D + 1; if (flip) I.push(A, D, B, B, D, E); else I.push(A, B, D, B, E, D); } };
      put(this.fill.idx, fb); if (k.ink !== 'none') put(this.hull.idx, hb);
    };
    face(0, 1, 2, 1); face(0, 1, 2, -1); face(2, 0, 1, 1); if (k.bottom) face(2, 0, 1, -1); face(1, 2, 0, 1); face(1, 2, 0, -1); this.soft = false;
  }

  /** A surface of revolution about y: profile is [radius, height] from bottom to top. */
  lathe(profile: number[][], x: number, y: number, z: number, k: Look, seg = 14, smoothShade = true): void {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), T = k.top ? hex(k.top) : C, ring = (b: Buffers | 'hull', r: number, h: number, nr: number, ny: number, c: RGB) => { const first = b === 'hull' ? this.hull.count : b.count; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, s = Math.sin(a), q = Math.cos(a); if (b === 'hull') this.hullVert(x + s * r, y + h, z + q * r, s * nr, ny, q * nr); else this.vert(b, x + s * r, y + h, z + q * r, s * nr, ny, q * nr, c, k); } return first; };
    const link = (I: number[], a: number, b: number) => { for (let i = 0; i < seg; i++) I.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i); };
    const N = profile.map((_, i) => { const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1; return [dh / l, -dr / l]; });
    let prev = -1, ph = -1;
    profile.forEach(([r, h], i) => {
      if (smoothShade) { const f = ring(this.fill, r, h, N[i][0], N[i][1], N[i][1] > .8 ? T : C); if (prev >= 0) link(this.fill.idx, prev, f); prev = f; }
      else if (i) { const [r0, h0] = profile[i - 1], dr = r - r0, dh = h - h0, l = Math.hypot(dr, dh) || 1, nr = dh / l, ny = -dr / l, c = ny > .7 ? T : C; link(this.fill.idx, ring(this.fill, r0, h0, nr, ny, c), ring(this.fill, r, h, nr, ny, c)); }
      if (k.ink !== 'none') { const g = ring('hull', r, h, N[i][0], N[i][1], C); if (ph >= 0) link(this.hull.idx, ph, g); ph = g; }
    });
  }
  /** A cylinder or cone with a flat top. */
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, k: Look, seg = 14): void {
    this.lathe(r1 > 0 ? [[r0, 0], [r1, h], [0, h]] : [[r0, 0], [0, h]], x, y, z, { ...k, ink: 'none' }, seg, false);
    if (k.ink !== 'none') { const I = this.hull.idx, b = this.hull.count; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); this.hullVert(x + s * r0, y, z + c * r0, s * .8, -.6, c * .8); this.hullVert(x + s * r1, y + h, z + c * r1, s * .8, .6, c * .8); } for (let i = 0; i < seg; i++) { const a = b + i * 2; I.push(a, a + 2, a + 1, a + 2, a + 3, a + 1); } const t = this.hullVert(x, y + h, z, 0, 1, 0); for (let i = 0; i < seg; i++) I.push(b + i * 2 + 1, b + i * 2 + 3, t);
      if (r1 > .06) this.polyline(Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2; return [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1]; }), true, true); }
  }
  /** An ellipsoid; `lump` pushes its surface in and out for foliage and rocks. */
  ball(rx: number, ry: number, rz: number, x: number, y: number, z: number, k: Look, lump = 0, detail = 9): void {
    this.fill.marks.push(this.fill.idx.length);
    const nu = detail + 3, nv = detail, C = hex(k.c), T = k.top ? hex(k.top) : C, fb = this.fill.count, hb = this.hull.count, seed = x * 3.1 + z * 1.7 + y;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const th = j / nv * Math.PI, ph = (i % nu) / nu * Math.PI * 2, sx = Math.sin(th) * Math.sin(ph), sy = -Math.cos(th), sz = Math.sin(th) * Math.cos(ph), q = 1 + lump * (Math.sin(sx * 4.3 + seed) * Math.sin(sy * 5.1 + seed * 1.3) + Math.sin(sz * 4.7 + seed * .7) * .8);
      const nx = sx / rx, ny = sy / ry, nz = sz / rz, l = Math.hypot(nx, ny, nz); this.vert(this.fill, x + sx * rx * q, y + sy * ry * q, z + sz * rz * q, nx / l, ny / l, nz / l, sy > .35 ? T : C, k); if (k.ink !== 'none') this.hullVert(x + sx * rx * q, y + sy * ry * q, z + sz * rz * q, nx / l, ny / l, nz / l);
    }
    const put = (I: number[], b: number) => { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; if (j) I.push(a, a + 1, c + 1); if (j < nv - 1) I.push(a, c + 1, c); } };
    put(this.fill.idx, fb); if (k.ink !== 'none') put(this.hull.idx, hb);
  }
  /** A round bar bent along points. */
  bar(pts: number[][], r: number, k: Look, seg = 7, steps = 0): void {
    this.fill.marks.push(this.fill.idx.length);
    const c = pts.length === 2 ? new THREE.LineCurve3(new THREE.Vector3(...pts[0] as [number, number, number]), new THREE.Vector3(...pts[1] as [number, number, number])) : new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
    const nv = steps || (pts.length === 2 ? 1 : (pts.length - 1) * 4), C = hex(k.c), n = new THREE.Vector3(.31, .83, .46), fb = this.fill.count, hb = this.hull.count;
    for (let j = 0; j <= nv; j++) { const p = c.getPointAt(j / nv), t = c.getTangentAt(j / nv); n.addScaledVector(t, -n.dot(t)).normalize(); const q = new THREE.Vector3().crossVectors(t, n); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, x = n.x * Math.cos(a) + q.x * Math.sin(a), y = n.y * Math.cos(a) + q.y * Math.sin(a), z = n.z * Math.cos(a) + q.z * Math.sin(a); this.vert(this.fill, p.x + x * r, p.y + y * r, p.z + z * r, x, y, z, C, k); if (k.ink !== 'none') this.hullVert(p.x + x * r, p.y + y * r, p.z + z * r, x, y, z); } }
    const put = (I: number[], b: number) => { for (let j = 0; j < nv; j++) for (let i = 0; i < seg; i++) { const a = b + j * (seg + 1) + i, d = a + seg + 1; I.push(a, a + 1, d, a + 1, d + 1, d); } }; put(this.fill.idx, fb); if (k.ink !== 'none') put(this.hull.idx, hb);
  }
  /** A closed skin over cross-sections, each the same number of points, shaded smoothly except across a sharp crease. `cap` colours the far end. Which way is out is worked out here. */
  loft(rings: number[][][], k: Look, cap?: string): void {
    this.fill.marks.push(this.fill.idx.length); const n = rings[0].length, C = hex(k.c), T = k.top ? hex(k.top) : C, mid = rings.map(r => [0, 1, 2].map(a => r.reduce((s, p) => s + p[a], 0) / n)), sum = rings.map(r => r.map(() => [0, 0, 0]));
    const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], hullTri: [number, number, number, number, number, number][] = [], faces: { ids: [number, number][]; f: number[]; c: RGB }[] = [];
    const face = (ids: [number, number][], out: (m: number[], q: number[]) => number, tint?: RGB) => { let q = ids.map(([j, i]) => rings[j][i]), f = cross(sub(q[2], q[0]), sub(q[3] ?? q[1], q[1] === q[3] ? q[0] : q[1])); if (ids.length === 3) f = cross(sub(q[1], q[0]), sub(q[2], q[0])); const l = Math.hypot(f[0], f[1], f[2]); if (l < 1e-9) return; f = f.map(e => e / l); const m = [0, 1, 2].map(a => q.reduce((s, p) => s + p[a], 0) / q.length); if (out(m, f) < 0) { f = f.map(e => -e); ids = ids.slice().reverse(); q = q.slice().reverse(); }
      faces.push({ ids, f, c: tint ?? (f[1] > .62 ? T : C) }); for (let i = 1; i < q.length - 1; i++) { hullTri.push([...ids[0], ...ids[i], ...ids[i + 1]]); } for (const [j, i] of ids) for (let a = 0; a < 3; a++) sum[j][i][a] += f[a]; };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const e = (i + 1) % n, c = [0, 1, 2].map(a => (mid[j][a] + mid[j + 1][a]) / 2); face([[j, i], [j, e], [j + 1, e], [j + 1, i]], (m, f) => dot(sub(m, c), f)); }
    for (const [j, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) { const w = sub(mid[j], mid[o]), tris = THREE.ShapeUtils.triangulateShape(rings[j].map(p => new THREE.Vector2(p[0], p[1])), []); for (const t of tris) face(t.map(i => [j, i] as [number, number]), (_m, f) => dot(w, f), j && cap ? hex(cap) : undefined); }
    const round = new Map<number, number[][]>(); for (const { ids, f } of faces) for (const [j, i] of ids) { const a = round.get(j * n + i); if (a) a.push(f); else round.set(j * n + i, [f]); }
    for (const { ids, f, c } of faces) { const b = this.fill.count; for (const [j, i] of ids) { const s = [0, 0, 0], p = rings[j][i]; for (const g of round.get(j * n + i)!) if (dot(g, f) > .76) for (let a = 0; a < 3; a++) s[a] += g[a]; const l = Math.hypot(s[0], s[1], s[2]) || 1; this.vert(this.fill, p[0], p[1], p[2], s[0] / l, s[1] / l, s[2] / l, c, k); } for (let i = 1; i < ids.length - 1; i++) this.fill.idx.push(b, b + i, b + i + 1); }
    if (k.ink === 'none') return; const b = this.hull.count; rings.forEach((r, j) => r.forEach((p, i) => { const s = sum[j][i], l = Math.hypot(s[0], s[1], s[2]) || 1; this.hullVert(p[0], p[1], p[2], s[0] / l, s[1] / l, s[2] / l); })); for (const t of hullTri) this.hull.idx.push(b + t[0] * n + t[1], b + t[2] * n + t[3], b + t[4] * n + t[5]);
  }
  /** A flat outline pushed out along z: for stars, cups' handles, signs. pts run anticlockwise seen from +z. */
  extrude(pts: number[][], depth: number, x: number, y: number, z: number, k: Look): void {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), S = k.px ? hex(k.px) : C, shape = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []), z1 = z + depth / 2, z0 = z - depth / 2, n = pts.length, I = this.fill.idx;
    for (const s of [1, -1]) { const b = this.fill.count; for (const p of pts) this.vert(this.fill, x + p[0], y + p[1], s > 0 ? z1 : z0, 0, 0, s, C, k); for (const t of shape) I.push(b + t[0], b + t[s > 0 ? 1 : 2], b + t[s > 0 ? 2 : 1]); }
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, b = this.fill.count; for (const [e, zz] of [[p, z1], [q, z1], [p, z0], [q, z0]] as [number[], number][]) this.vert(this.fill, x + e[0], y + e[1], zz, nx, ny, 0, S, k); I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    if (k.ink !== 'none') { this.polyline(pts.map(p => [x + p[0], y + p[1], z1]), true, k.ink === 'thin'); this.polyline(pts.map(p => [x + p[0], y + p[1], z0]), true, true); }
  }
  /** Any grid surface: fn(u,v) gives position, normal and colour for u,v in 0..1. */
  surface(nu: number, nv: number, fn: (u: number, v: number) => { p: number[]; n: number[]; c: string }, k: Omit<Look, 'c'>, flip = false): void {
    this.fill.marks.push(this.fill.idx.length);
    const b = this.fill, base = b.count; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = fn(i / nu, j / nv); this.vert(b, s.p[0], s.p[1], s.p[2], s.n[0], s.n[1], s.n[2], hex(s.c), k as Look); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, c = a + 1, d = a + nu + 1, e = d + 1; if (flip) b.idx.push(a, d, c, c, d, e); else b.idx.push(a, c, d, c, e, d); }
  }
  /** A curved skin given as a grid of points and normals. `pick` says for each cell: a colour, 'glass', or null to leave it out. */
  skin(P: number[][][], N: number[][][], k: Omit<Look, 'c'>, pick: (i: number, j: number) => string | null): void {
    this.fill.marks.push(this.fill.idx.length); const G = this.glass, seen = new Map<string, number>(), at = (kind: string, i: number, j: number, make: () => number) => { const key = kind + i + ',' + j; let v = seen.get(key); if (v === undefined) seen.set(key, v = make()); return v; };
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < P[j].length - 1; i++) {
      const c = pick(i, j); if (!c) continue; const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], [a, d, e, f] = q.map(([u, v]) => P[v][u]), U = [d[0] - e[0], d[1] - e[1], d[2] - e[2]], V = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], n = N[j][i], m = N[j + 1][i + 1], out = (U[1] * V[2] - U[2] * V[1]) * (n[0] + m[0]) + (U[2] * V[0] - U[0] * V[2]) * (n[1] + m[1]) + (U[0] * V[1] - U[1] * V[0]) * (n[2] + m[2]) > 0;
      const put = (I: number[], w: number[]) => { if (out) I.push(w[0], w[1], w[2], w[1], w[3], w[2]); else I.push(w[0], w[2], w[1], w[1], w[2], w[3]); };
      if (c === 'glass') { put(G.idx, q.map(([u, v]) => at('g', u, v, () => { const p = this.v.set(P[v][u][0], P[v][u][1], P[v][u][2]).applyMatrix4(this.m), s = this.n.set(N[v][u][0], N[v][u][1], N[v][u][2]).transformDirection(this.m), id = G.count; G.pos.push(p.x, p.y, p.z); G.nor.push(s.x, s.y, s.z); G.meta.push(this.bone, 0, 0, 0); return id; }))); continue; }
      const C = hex(c); put(this.fill.idx, q.map(([u, v]) => at(c, u, v, () => this.vert(this.fill, P[v][u][0], P[v][u][1], P[v][u][2], N[v][u][0], N[v][u][1], N[v][u][2], C, k as Look)))); if (k.ink !== 'none') put(this.hull.idx, q.map(([u, v]) => at('h', u, v, () => this.hullVert(P[v][u][0], P[v][u][1], P[v][u][2], N[v][u][0], N[v][u][1], N[v][u][2]))));
    }
  }
  /** A loose shape: points, their normals, and triangles that may run either way round. */
  patch(P: number[][], N: number[][], tri: number[][], k: Look): void {
    this.fill.marks.push(this.fill.idx.length); const C = hex(k.c), at = P.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N[i][0], N[i][1], N[i][2], C, k)); for (const [a, b, c] of tri) { const u = [0, 1, 2].map(i => P[b][i] - P[a][i]), v = [0, 1, 2].map(i => P[c][i] - P[a][i]), n = N[a]; if ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0) this.fill.idx.push(at[a], at[b], at[c]); else this.fill.idx.push(at[a], at[c], at[b]); }
  }
  /** A grown shape: corners with a normal and a colour each, and its triangles. */
  mesh(P: number[][], N: number[][], C: RGB[], I: number[], k: Look): void { this.fill.marks.push(this.fill.idx.length); const at = P.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N[i][0], N[i][1], N[i][2], C[i], k)); for (const i of I) this.fill.idx.push(at[i]); }
  /** The ink line round a grown shape. */
  shell(P: number[][], N: number[][], I: number[]): void { const b = this.hull.count; P.forEach((p, i) => this.hullVert(p[0], p[1], p[2], N[i][0], N[i][1], N[i][2])); for (const i of I) this.hull.idx.push(b + i); }
  /** Cuts holes into what was drawn since `from`. `see` lays a corner flat ([u, v]), `hit` says whether a triangle round this point with this normal belongs to the skin that is being cut, `T` are the triangles of the hole. */
  cut(from: number, T: number[][][], see: (x: number, y: number, z: number) => [number, number], hit: (p: number[], n: number[]) => boolean): void {
    const b = this.fill, I = b.idx, to = I.length, all = T.flat(), u0 = Math.min(...all.map(p => p[0])), u1 = Math.max(...all.map(p => p[0])), v0 = Math.min(...all.map(p => p[1])), v1 = Math.max(...all.map(p => p[1])), turn = T.map(t => (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) < 0 ? [t[0], t[2], t[1]] : t);
    type Corner = { w: number[]; u: number; v: number }; const P = b.pos, N = b.nor;
    for (let i = from; i < to; i += 3) {
      const k = [I[i], I[i + 1], I[i + 2]]; if (k[0] === k[1] || b.meta[k[0] * 4] !== this.bone) continue; const f: Corner[] = k.map((a, j) => { const [u, v] = see(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]); return { w: [+(j === 0), +(j === 1), +(j === 2)], u, v }; }); if (f.every(c => c.u <= u0) || f.every(c => c.u >= u1) || f.every(c => c.v <= v0) || f.every(c => c.v >= v1)) continue;
      const mid = (A: number[]) => [0, 1, 2].map(c => (A[k[0] * 3 + c] + A[k[1] * 3 + c] + A[k[2] * 3 + c]) / 3); if (!hit(mid(P), mid(N))) continue; let left: Corner[][] = [f], touched = false;
      for (const t of turn) { const next: Corner[][] = []; for (const q of left) { let inside = q; const out: Corner[][] = []; for (let e = 0; e < 3 && inside.length; e++) { const a = t[e], c = t[(e + 1) % 3], d = (r: Corner) => (c[0] - a[0]) * (r.v - a[1]) - (c[1] - a[1]) * (r.u - a[0]), keep: Corner[] = [], off: Corner[] = []; inside.forEach((r, j) => { const s = inside[(j + 1) % inside.length], x = d(r), y = d(s); (x >= 0 ? keep : off).push(r); if (x >= 0 !== y >= 0) { const g = x / (x - y), h: Corner = { w: r.w.map((o, l) => o + (s.w[l] - o) * g), u: r.u + (s.u - r.u) * g, v: r.v + (s.v - r.v) * g }; keep.push(h); off.push(h); } }); if (off.length > 2) out.push(off); inside = keep; } if (inside.length > 2) { touched = true; next.push(...out); } else next.push(q); } left = next; }
      if (!touched) continue; I[i + 1] = I[i + 2] = k[0]; const made = new Map<string, number>(), vertex = (c: Corner): number => { const one = c.w.findIndex(w => w > .9999); if (one >= 0) return k[one]; const key = c.w.map(w => w.toFixed(4)).join(); let id = made.get(key); if (id !== undefined) return id; id = b.count; made.set(key, id); for (const [A, n] of [[b.pos, 3], [b.nor, 3], [b.col, 4], [b.lamp, 4], [b.lamp2, 4], [b.sw, 4], [b.meta, 4]] as const) for (let j = 0; j < n; j++) A.push(A === b.meta || A === b.sw ? A[k[0] * n + j] : A[k[0] * n + j] * c.w[0] + A[k[1] * n + j] * c.w[1] + A[k[2] * n + j] * c.w[2]); return id; };
      for (const q of left) { const v = q.map(vertex); for (let j = 1; j < v.length - 1; j++) if (v[0] !== v[j] && v[j] !== v[j + 1] && v[0] !== v[j + 1]) I.push(v[0], v[j], v[j + 1]); }
    }
  }
  /** A picture: centre at (x,y,z), facing +z before the current transform. uv: [u0,v0,u1,v1]. */
  decal(w: number, h: number, x: number, y: number, z: number, uv: number[], glow = 0, tint = '#ffffff', lamp = 0): void {
    const b = this.decals, k: Look = { c: tint, glow, lamp }, C = hex(tint), i = this.vert(b, x - w / 2, y - h / 2, z, 0, 0, 1, C, k, uv[0], uv[1]); this.vert(b, x + w / 2, y - h / 2, z, 0, 0, 1, C, k, uv[2], uv[1]); this.vert(b, x - w / 2, y + h / 2, z, 0, 0, 1, C, k, uv[0], uv[3]); this.vert(b, x + w / 2, y + h / 2, z, 0, 0, 1, C, k, uv[2], uv[3]); b.idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  /** A glass box (sides and top). */
  glassBox(w: number, h: number, d: number, x: number, y: number, z: number): void {
    const g = this.glass, q = (a: number[], b: number[], c: number[], e: number[], n: number[]) => { const i = g.count; for (const p of [a, b, c, e]) { const v = this.v.set(p[0], p[1], p[2]).applyMatrix4(this.m); g.pos.push(v.x, v.y, v.z); const m = this.n.set(n[0], n[1], n[2]).transformDirection(this.m); g.nor.push(m.x, m.y, m.z); g.meta.push(this.bone, 0, 0, 0); } g.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    const x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    q([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); q([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
    this.polyline([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], true, true); for (const [a, b] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) this.edge(a, y, b, a, y1, b, true);
  }

  /** One upright pane of glass, centred on (x,y,z) and facing z. */
  pane(w: number, h: number, x: number, y: number, z: number): void {
    const g = this.glass, i = g.count, m = this.n.set(0, 0, 1).transformDirection(this.m); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = this.v.set(x + a * w / 2, y + c * h / 2, z).applyMatrix4(this.m); g.pos.push(v.x, v.y, v.z); g.nor.push(m.x, m.y, m.z); g.meta.push(this.bone, 0, 0, 0); } g.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** Reorders the shapes nearest-first for a camera looking along `dir`; floors and the island come last. */
  sortFrontToBack(dir: [number, number, number]): void {
    const b = this.fill, m = [...b.marks, b.idx.length], parts: { a: number; e: number; key: number }[] = [];
    for (let i = 0; i < m.length - 1; i++) { if (m[i + 1] <= m[i]) continue; let far = Infinity; for (let j = m[i]; j < m[i + 1]; j++) { const v = b.idx[j] * 3, d = b.pos[v] * dir[0] + b.pos[v + 1] * dir[1] + b.pos[v + 2] * dir[2]; if (d < far) far = d; } parts.push({ a: m[i], e: m[i + 1], key: far }); }
    parts.sort((p, q) => q.key - p.key); const out: number[] = []; for (const p of parts) for (let j = p.a; j < p.e; j++) out.push(b.idx[j]); b.idx = out; b.marks.length = 0;
  }

  /* ---------- output ---------- */
  static geometry(b: Buffers): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = b.count, u8 = (a: number[], s: number) => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.max(0, Math.min(255, Math.round(a[i] * s))); return o; };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
    const N = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(b.nor[i * 3 + k] * 127); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
    if (b.col.length) g.setAttribute('aCol', new THREE.BufferAttribute(u8(b.col, 255), 4, true)); if (b.lamp.length) { g.setAttribute('aLamp', new THREE.BufferAttribute(u8(b.lamp, 255), 4, true)); g.setAttribute('aLamp2', new THREE.BufferAttribute(u8(b.lamp2, 255), 4, true)); g.setAttribute('aSwitch', new THREE.BufferAttribute(u8(b.sw, 1), 4, false)); }
    if (b.meta.length) g.setAttribute('aMeta', new THREE.BufferAttribute(u8(b.meta, 1), 4, false)); if (b.uv.length) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.uv), 2));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(b.idx), 1) : new THREE.BufferAttribute(new Uint16Array(b.idx), 1)); return g;
  }
  edgeGeometry(from = 0, to = this.edgeMeta.length / 4): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(this.edgeA.slice(from * 3, to * 3)), 3)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(this.edgeB.slice(from * 3, to * 3)), 3)); g.setAttribute('aMeta', new THREE.InstancedBufferAttribute(new Uint8Array(this.edgeMeta.slice(from * 4, to * 4)), 4)); g.instanceCount = to - from; return g;
  }
}
export { FX, MAT };
