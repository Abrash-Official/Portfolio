import * as THREE from 'three';
import { order } from './order';
import { hex } from './MeshBatch';
import type { RGB } from './MeshBatch';
import { fbm } from './procedural';
import { HOUSE_LIGHT } from './houseLight';
import type { CatLook, Spot } from './catLooks';
import { SHADOW_GLSL } from '../avatar/shaders';

/**
 * What the cat looks like. Its body is described as muscles and bones that melt into one another (a distance field), and that is turned
 * into one seamless skin while the page loads. On the skin grows real fur: thin shells one above the other, each showing only the hairs
 * that reach up to it. Rest pose and joints belong to catBody.ts; it faces +z and stands on y = 0, in metres.
 */
type V = [number, number, number];
export interface CatJoints { HIPS: number; MID: number; CHEST: number; NECK: number; HEAD: number; TAIL: number; EAR: number; EYES: number; LIDS: number; FORE: number; HIND: number }
/** The middle of the right eye, its size, and how it is turned: outwards and slanting. */
export const EYE = { x: .0285, y: .4065, z: .3285, r: .0152, yaw: .30, roll: .20 };
export const EAR_AT: V = [.036, .440, .283];
const SEG = .072, TAIL: V = [0, .288, -.236], clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x)), smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smin = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

/* ================= the body as a distance field ================= */
/** A bone with flesh on it: two ends, a thickness at each, how flat it is from side to side; and the joints before, in and after it. */
interface Part { a: V; b: V; ra: number; rb: number; sx: number; j: [number, number, number] }
const part = (a: V, b: V, ra: number, rb: number, sx: number, j: [number, number, number]): Part => ({ a, b, ra, rb, sx, j });
/** Math.hypot is many times slower, and this runs a million times. */
const len3 = (a: number, b: number, c = 0): number => Math.sqrt(a * a + b * b + c * c);
let along = 0;
function bone(q: Part, x: number, y: number, z: number): number {
  const ax = (x - q.a[0]) / q.sx, ay = y - q.a[1], az = z - q.a[2], bx = (q.b[0] - q.a[0]) / q.sx, by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2], l = bx * bx + by * by + bz * bz, t = l ? clamp((ax * bx + ay * by + az * bz) / l) : 0; along = t; return (len3(ax - bx * t, ay - by * t, az - bz * t) - mix(q.ra, q.rb, t)) * Math.min(1, (1 + q.sx) / 2);
}
const egg = (x: number, y: number, z: number, c: V, r: V): number => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = len3(a, b, d), k1 = len3(a / r[0], b / r[1], d / r[2]); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]); };

const TRUNK: Part[] = [part([0, .262, -.210], [0, .260, -.150], .064, .082, 1.02, [0, 0, 0]), part([0, .260, -.150], [0, .242, -.030], .082, .091, 1.08, [0, 0, 0]), part([0, .242, -.030], [0, .244, .095], .091, .086, 1.03, [0, 0, 0]), part([0, .244, .095], [0, .266, .158], .086, .072, .97, [0, 0, 0]), part([0, .278, .150], [0, .370, .254], .069, .053, 1.0, [0, 0, 0])];
/** Right foreleg and right hind leg; the left ones are their mirror image. Joints count from the top of the leg. */
const ARM: Part[] = [part([.040, .262, .118], [.048, .205, .116], .038, .038, .76, [0, 0, 0]), part([.048, .205, .116], [.050, .137, .084], .039, .0290, .88, [0, 0, 1]), part([.050, .137, .084], [.050, .044, .125], .0275, .0190, .96, [0, 1, 2]), part([.050, .044, .125], [.050, .020, .136], .0188, .0180, 1.05, [1, 2, 2])];
const LEG: Part[] = [part([.040, .250, -.172], [.050, .212, -.148], .057, .060, .74, [0, 0, 0]), part([.050, .212, -.148], [.060, .150, -.100], .058, .0365, .74, [0, 0, 1]), part([.060, .150, -.100], [.056, .086, -.196], .0325, .0158, .90, [0, 1, 2]), part([.056, .086, -.196], [.056, .024, -.172], .0162, .0162, .97, [1, 2, 3]), part([.056, .024, -.172], [.056, .018, -.160], .0165, .0155, 1.05, [2, 3, 3])];
const toes = (X: number, y: number, z: number, cx: number, z0: number): number => { let d = egg(X, y, z, [cx, .0155, z0], [.0190, .0150, .0270]); for (let i = 0; i < 4; i++) { const u = (i - 1.5) / 1.5, t = egg(X, y, z, [cx + u * .0135, .0105, z0 + .0225 - u * u * .0055], [.0068, .0098, .0125]); d = i ? smin(d, t, .0035) : smin(d, t, .0035); } return Math.max(d, .0012 - y); };
const BRIDGE = part([0, .4130, .3270], [0, .3935, .3590], .0165, .0098, 1, [0, 0, 0]), SPINE = part([0, .296, -.105], [0, .300, .060], .034, .034, .9, [0, 0, 0]);
/** Distances to the big parts at the last point asked for: trunk, foreleg, hind leg, tail, head. */
const near = new Float64Array(5);
const E0: V = [0, .4055, .2860], E0r: V = [.0560, .0490, .0590], E1: V = [.0320, .3890, .2990], E1r: V = [.0325, .0280, .0345], E2: V = [0, .4240, .3120], E2r: V = [.0300, .0190, .0250], E3: V = [.0120, .3775, .3520], E3r: V = [.0158, .0125, .0172], E4: V = [0, .3645, .3440], E4r: V = [.0125, .0088, .0130], E5: V = [0, .3750, .3180], E5r: V = [.0300, .0200, .0310], E6: V = [0, .3885, .3668], E6r: V = [.0078, .0058, .0058];
function head(x: number, y: number, z: number): number {
  const X = Math.abs(x); let d = egg(x, y, z, E0, E0r);
  d = smin(d, egg(X, y, z, E1, E1r), .020);                                   // cheeks
  d = smin(d, egg(x, y, z, E2, E2r), .022);                                        // brow
  d = smin(d, bone(BRIDGE, x, y, z), .016);         // bridge of the nose
  d = smin(d, egg(X, y, z, E3, E3r), .0060);                                   // the two whisker pads
  d = smin(d, egg(x, y, z, E4, E4r), .0050);                                       // chin
  d = smin(d, egg(x, y, z, E5, E5r), .014);                                        // jaw
  d = smin(d, egg(x, y, z, E6, E6r), .0035);                                       // the leather of the nose
  for (const s of [.0028]) d = Math.max(d, .0016 - len3(X - .0042, (y - .3872) * 1.3, z - .3738) + s * .2);   // nostrils
  const e = .0168 - len3(X - EYE.x, y - EYE.y, z - EYE.z); return -smin(-d, -e, .0030);                       // room for the eyes
}
export function field(x: number, y: number, z: number): number {
  const X = Math.abs(x); let t = 9; for (const q of TRUNK) t = smin(t, bone(q, x, y, z), .030); t = smin(t, bone(SPINE, x, y, z), .022); near[0] = t; let d = t;
  const fd = len3(X - .05, (y - .14) * .62, z - .12) - .085; near[1] = 9; if (fd < .05) { let f = 9; for (const q of ARM) f = smin(f, bone(q, X, y, z), .012); if (y < .07) f = smin(f, toes(X, y, z, .050, .1480), .010); near[1] = f; d = smin(d, f, .026); } else d = Math.min(d, fd + .03);
  const hd = len3(X - .055, (y - .15) * .62, z + .15) - .095; near[2] = 9; if (hd < .05) { let h = 9; for (const q of LEG) h = smin(h, bone(q, X, y, z), .012); if (y < .07) h = smin(h, toes(X, y, z, .056, -.1500), .010); near[2] = h; d = smin(d, h, .024); } else d = Math.min(d, hd + .03);
  near[3] = 9; if (z < -.18) { const s = clamp((-.215 - z) / .385), r = mix(.0205, .0145, s) * (s < .96 ? 1 : 1), c = clamp(z, -.592, -.215), w = len3(x, y - TAIL[1], z - c) - r; near[3] = w; d = smin(d, w, .030); }
  near[4] = 9; const nd = len3(x, y - .400, z - .300) - .095; if (nd < .05) { const h = head(x, y, z); near[4] = h; d = smin(d, h, .022); } else d = Math.min(d, nd + .03); return d;
}
/** How far along the neck a point is: 0 at the shoulders, the collar at .076, the head from about .12. */
const neck = (y: number, z: number): number => ((y - .27) + (z - .15)) * .7071;

/* ================= from the field to a skin ================= */
interface Skin { pos: number[]; nor: number[]; joint: number[]; weight: number[]; /** length of the fur here */ len: number[]; /** its colour, for every look */ col: number[][]; comb: number[]; info: number[]; idx: number[] }
/** Surface nets: one corner per cell that the surface crosses, pulled onto it; `keep` says which cells belong to this piece. */
function polygonise(S: Skin, h: number, lo: V, hi: V, keep: (x: number, y: number, z: number) => boolean, corner: (p: V, n: V) => number): void {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), B = 4, id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const m = (B - 1) / 2, v = field(lo[0] + (i + m) * h, lo[1] + (j + m) * h, lo[2] + (k + m) * h), skip = Math.abs(v) > h * 2.6 * 1.9; for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) F[id(a, b, c)] = skip ? v : field(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h); }
  const C = new Int32Array(nx * ny * nz).fill(-1), g: V = [0, 0, 0], grad = (p: V, e: number): number => { const a = field(p[0] + e, p[1] - e, p[2] - e), b = field(p[0] - e, p[1] - e, p[2] + e), c = field(p[0] - e, p[1] + e, p[2] - e), d = field(p[0] + e, p[1] + e, p[2] + e); g[0] = a - b - c + d; g[1] = -a - b + c + d; g[2] = -a + b - c + d; const l = len3(g[0], g[1], g[2]) || 1; g[0] /= l; g[1] /= l; g[2] /= l; return (a + b + c + d) / 4; };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const f: number[] = []; for (let c = 0; c < 8; c++) { const v = F[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; f.push(v); if (v < 0) m |= 1 << c; } if (!m || m === 255) continue; let cx = 0, cy = 0, cz = 0, q = 0;
    for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) { const e = c | 1 << a; if (e === c || (f[c] < 0) === (f[e] < 0)) continue; const t = f[c] / (f[c] - f[e]); cx += (c & 1) + (a === 0 ? t : 0); cy += (c >> 1 & 1) + (a === 1 ? t : 0); cz += (c >> 2) + (a === 2 ? t : 0); q++; }
    const p: V = [lo[0] + (i + cx / q) * h, lo[1] + (j + cy / q) * h, lo[2] + (k + cz / q) * h]; if (!keep(p[0], p[1], p[2])) continue; for (let it = 0; it < 2; it++) { const d = it ? field(p[0], p[1], p[2]) : grad(p, h * .35), v = clamp(d, -h * .6, h * .6); p[0] -= g[0] * v; p[1] -= g[1] * v; p[2] -= g[2] * v; } grad(p, h * .5); C[id(i, j, k)] = corner(p, [g[0], g[1], g[2]]);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) S.idx.push(a, c, b, a, d, c); else S.idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const v = F[id(i, j, k)] < 0; if (v !== F[id(i + 1, j, k)] < 0) quad(C[id(i, j - 1, k - 1)], C[id(i, j, k - 1)], C[id(i, j, k)], C[id(i, j - 1, k)], !v); if (v !== F[id(i, j + 1, k)] < 0) quad(C[id(i - 1, j, k - 1)], C[id(i - 1, j, k)], C[id(i, j, k)], C[id(i, j, k - 1)], !v); if (v !== F[id(i, j, k + 1)] < 0) quad(C[id(i - 1, j - 1, k)], C[id(i, j - 1, k)], C[id(i, j, k)], C[id(i - 1, j, k)], !v); }
}

/** What a corner is: 0 skin with fur on it, 1 eye, 2 bare (1 dull, 2 wet, 3 leather, 4 gold), 3 an eyelid. */
const KIND = { FUR: 0, EYE: 1, BARE: 2, LID: 3 } as const, LONGEST = .030;
export const COAT = { pink: '#d98a8c', gold: '#eeb23c' };
/** A colour that is the same for every cat, or a different one for each. */
type Hue = RGB | ((look: CatLook) => RGB);

/** The whole cat as one geometry, and the colours of every cat that wears it. The first `furry` indices are the parts that fur grows on. */
export function buildCatSkin(J: CatJoints, looks: CatLook[], h = .0074): { geo: THREE.BufferGeometry; furry: number; paint: Uint8Array[]; nor: number[]; idx: number[]; info: number[] } {
  const S: Skin = { pos: [], nor: [], joint: [], weight: [], len: [], col: looks.map(() => []), comb: [], info: [], idx: [] }, P = hex(COAT.pink), share = new Float64Array(28);
  /** Which joints move this point, and by how much. */
  const weigh = (x: number, y: number, z: number): void => {
    share.fill(0); field(x, y, z); const inf = (d: number, k = .010) => d > .06 ? 0 : Math.exp(-Math.max(0, d) / k), right = x > 0 ? 1 : 0, X = Math.abs(x), q = neck(y, z), t = inf(near[0]) + .0001;
    if (q > .012) { const a = smooth(.012, .062, q), b = smooth(.092, .128, q); share[J.CHEST] += t * (1 - a); share[J.NECK] += t * a * (1 - b); share[J.HEAD] += t * b; } else if (z > -.005) { const a = smooth(.005, .100, z); share[J.MID] += t * (1 - a); share[J.CHEST] += t * a; } else { const a = smooth(-.135, -.020, z); share[J.HIPS] += t * (1 - a); share[J.MID] += t * a; }
    const limb = (list: Part[], base: number, d: number, paw: number): void => { const k = inf(d) * 1.2; if (!k) return; let sum = 0; const tmp: [number, number][] = []; list.forEach(p => { const e = Math.exp(-Math.max(0, bone(p, X, y, z)) / .005) + 1e-9, a = .5 * (1 - smooth(0, .32, along)) * +(p.j[0] !== p.j[1]), c = .5 * smooth(.68, 1, along) * +(p.j[2] !== p.j[1]); tmp.push([p.j[0], e * a], [p.j[1], e * (1 - a - c)], [p.j[2], e * c]); sum += e; }); if (y < .05) { const e = 2.5 * smooth(.045, .022, y); tmp.push([paw, e]); sum += e; } for (const [j, w] of tmp) share[base + j] += k * w / sum; };
    limb(ARM, J.FORE + right * 3, near[1], 2); limb(LEG, J.HIND + right * 4, near[2], 3); if (near[4] < .04) share[J.HEAD] += 1.4 * inf(near[4], .006);
    if (near[3] < .05) { const k = inf(near[3], .006) * 1.3 * smooth(-.205, -.245, z), s = clamp((TAIL[2] - z) / SEG, 0, 4.999), i = Math.floor(s), f = s - i, lo = f < .5 ? Math.max(0, i - 1) : i, hi = f < .5 ? i : Math.min(4, i + 1), m = f < .5 ? (i ? .5 + f : 1) : f - .5; share[J.TAIL + lo] += k * (1 - m); share[J.TAIL + hi] += k * m; }
  };
  const push = (p: V, n: V, c: Hue, len: number, comb: V, kind: number, x = 0, y = 0): number => { S.pos.push(...p); S.nor.push(...n); S.len.push(len / LONGEST); looks.forEach((l, i) => S.col[i].push(...(typeof c === 'function' ? c(l) : c))); S.comb.push(...comb); S.info.push(kind, x, y, 0); return S.pos.length / 3 - 1; };
  const bind = (): void => { const o = [0, 0, 0, 0]; for (let k = 0, top = -1; k < 4; k++, top = -1) for (let j = 0; j < 28; j++) if (share[j] > top && (k < 1 || o[0] !== j) && (k < 2 || o[1] !== j) && (k < 3 || o[2] !== j)) { top = share[j]; o[k] = j; } const s = o.reduce((a, j) => a + share[j], 0) || 1; let left = 255; const w = o.map((j, i) => { const v = i ? Math.min(left, Math.round(share[j] / s * 255)) : 0; if (i) left -= v; return v; }); w[0] = left; S.joint.push(...o); S.weight.push(...w); }, only = (j: number): void => { share.fill(0); share[j] = 1; bind(); };

  /** Colour, length and direction of the fur at a point of the skin. */
  const corner = (p: V, n: V): number => {
    const [x, y, z] = p, X = Math.abs(x); weigh(x, y, z); const q = neck(y, z), isHead = share[J.HEAD] / [...share].reduce((a, b) => a + b, 0), fore = near[1], hind = near[2], tail = near[3] < near[0] && z < -.235 ? 1 : 0, rag = (fbm(x * 90 + 9, y * 90, z * 90, 3) - .5), low = y < .17 && (fore < .012 || hind < .012); let white = 0, shade = 1, len = .0115, comb: V = [0, -.28, -1];
    // white socks, bib, belly, muzzle and a blaze between the eyes
    white = Math.max(white, low && z > 0 ? 1 - smooth(.046, .056, y + rag * .022) : 0, low && z < 0 ? 1 - smooth(.050, .060, y + rag * .024) : 0);
    const bib = smooth(.108, .128, z + rag * .03) * (1 - smooth(.030, .040, X + rag * .020 + Math.max(0, y - .27) * .12)) * smooth(-.10, .25, n[2] * .8 - n[1] * .7) * (fore < near[0] - .006 ? 0 : 1); if (q < .125) white = Math.max(white, bib); white = Math.max(white, z < .13 && z > -.11 && n[1] < -.55 ? (1 - smooth(.020, .030, X + rag * .02)) * (near[0] < hind ? 1 : 0) : 0);
    if (near[4] < .012 && q > .09) { const blaze = 1 - smooth(.0025 + .004 * smooth(.425, .395, y), .0060 + .006 * smooth(.425, .395, y), X + rag * .005); white = Math.max(white, smooth(.318, .326, z + rag * .008) * (1 - smooth(.3870, .3935, y + X * .22 + rag * .006)), z > .315 && y < .438 ? blaze : 0, (1 - smooth(.366, .374, y + X * .18 + rag * .006)) * smooth(.245, .265, z)); }
    const tips = Math.max(low ? 1 - smooth(.024, .034, y + rag * .02) : 0, q < .125 ? bib : 0, near[4] < .012 && q > .09 ? smooth(.325, .340, z) * (1 - smooth(.3745, .3805, y + X * .15 + rag * .005)) : 0);
    if (z > .14 && q < .1) { comb = [x * 2, -1, -.15]; len = mix(len, .0175, bib); } if (n[1] < -.5 && y > .15) len = .013; if (tail) { comb = [0, 0, -1]; len = mix(.014, .0195, smooth(-.24, -.36, z)) * mix(1, .8, smooth(-.56, -.60, z)); }
    if (low || y < .17) { const k = smooth(.17, .05, y); len = mix(.0088, .0034, k); comb = [0, -1, z > 0 ? -.15 : -.1]; if (y < .035) { comb = [0, -.35, 1]; len = .0026; } if (y < .006) len = 0; }
    if (isHead > .4) { const d = Math.hypot(x, y - .388, z - .372), eye = Math.hypot(X - EYE.x, y - EYE.y, z - EYE.z); comb = [x * 1.2, (y - .392) * 1.1, z - .378]; len = mix(.0014, .0062, smooth(.012, .085, d)); len = mix(len, .0125, smooth(.040, .056, X) * smooth(.425, .385, y) * smooth(.34, .30, z)); len *= smooth(.0168, .0270, eye) * .9 + .1; if (eye < .0188) shade = .62; if (q < .12) len = Math.max(len, .0085); }
    len *= mix(.34, 1, smooth(.004, .016, Math.abs(q - .076) + (near[0] < .004 ? 0 : 1)));   // pressed flat under the collar
    const nose = Math.hypot(x * .86, (y - .3890) * 1.15, z - .3715); if (nose < .0084 && n[2] > -.1 && y > .3825 - X * .1) { len = 0; white = 1; }
    const d = comb[0] * n[0] + comb[1] * n[1] + comb[2] * n[2]; comb = [comb[0] - n[0] * d, comb[1] - n[1] * d, comb[2] - n[2] * d]; const l = Math.hypot(...comb) || 1; const at: Spot = { x, y, z, X, n, q, head: isHead > .5, leg: y < .17 && (fore < .010 || hind < .010), tail: !!tail, fore: fore < near[0], hind: hind < near[0], rag, white, tips }; const id = push(p, n, look => { const c = look.paint(at); return [c[0] * shade, c[1] * shade, c[2] * shade]; }, len, [comb[0] / l, comb[1] / l, comb[2] / l], KIND.FUR); bind(); return id;
  };
  const paw = (y: number): boolean => y < .046, H = h * .60, lap = .005; polygonise(S, h, [-.118, -.012, -.640], [.118, .350, .250], (_x, y, z) => neck(y, z) < .076 + lap && (y > .046 - lap || z < -.3), corner); polygonise(S, H, [-.075, .300, .165], [.075, .470, .385], (_x, y, z) => neck(y, z) > .076 - lap, corner); for (const [z0, z1] of [[.095, .195], [-.215, -.105]]) polygonise(S, H, [-.090, -.006, z0], [.090, .056, z1], (_x, y) => paw(y - lap), corner);

  /* ---------- ears ---------- */
  const yaw = .50, cy = Math.cos(yaw), sy = Math.sin(yaw); for (const s of [-1, 1]) for (const inner of [0, 1]) {
    const nu = 12, nv = 9, base = S.pos.length / 3, at = (u: number, v: number): V => { const a = (u * 2 - 1) * 1.45, w = .0245 * Math.pow(1 - v, .78) * (.80 + .36 * smooth(0, .35, v)) * (inner ? .90 : 1) + .0006, e = Math.sin(a) * w, back = -(Math.cos(a) - .25) * w * .80 * (1 - v * .35) + inner * (.0022 + .0022 * (1 - v)), up = v * .0740 - .024 + .004 * Math.abs(Math.sin(a)) * (1 - v), lean = .26 * up, X = EAR_AT[0] + e * cy + back * sy + lean, Z = EAR_AT[2] - e * sy + back * cy - .10 * up; return [X * s, EAR_AT[1] + up, Z]; };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = Math.min(.995, j / nv), p = at(u, v), a = at(Math.min(1, u + .02), v), b = at(Math.max(0, u - .02), v), c = at(u, Math.min(.995, v + .02)), d = at(u, Math.max(0, v - .02)), A = a.map((q, k) => q - b[k]), B = c.map((q, k) => q - d[k]); let n: V = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = (Math.hypot(...n) || 1) * s * (inner ? 1 : -1); n = [n[0] / l, n[1] / l, n[2] / l]; const edge = .8 * smooth(.72, 1, Math.max(Math.abs(u * 2 - 1), v)), hue = (l: CatLook): RGB => { const K = hex(l.ear); return inner ? [mix(P[0] * .74, K[0], edge), mix(P[1] * .74, K[1], edge), mix(P[2] * .78, K[2], edge)] : K as RGB; }; push(p, n, hue, inner ? 0 : .0034, [0, 1, 0], inner ? KIND.BARE : KIND.FUR, inner); share.fill(0); share[J.EAR + (s > 0 ? 1 : 0)] = smooth(-.05, .22, j / nv) + .001; share[J.HEAD] = 1 - smooth(-.05, .22, j / nv); bind(); }
    const list = inner ? late : S.idx; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; if (s > 0 === !inner) list.push(a, b, a + 1, a + 1, b, b + 1); else list.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const furry = S.idx.length; S.idx.push(...late); late.length = 0;

  /* ---------- eyes and their lids ---------- */
  const cr = Math.cos(EYE.roll), sr = Math.sin(EYE.roll), ey = Math.cos(EYE.yaw), es = Math.sin(EYE.yaw), turn = (d: V, s: number): V => { const a = d[0] * cr - d[1] * sr, b = d[0] * sr + d[1] * cr; return [(a * ey + d[2] * es) * s, b, d[2] * ey - a * es]; };   // from the eye's own frame to the head's
  const grid = (nu: number, nv: number, fn: (u: number, v: number) => { p: V; n: V; c: Hue; e: V; kind: number; x?: number; y?: number }, flip: boolean): void => { const base = S.pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const g = fn(i / nu, j / nv); push(g.p, g.n, g.c, 0, g.e, g.kind, g.x, g.y); only(J.HEAD); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; if (flip) S.idx.push(a, a + 1, b, a + 1, b + 1, b); else S.idx.push(a, b, a + 1, a + 1, b, b + 1); } };
  for (const s of [-1, 1]) {
    const C: V = [EYE.x * s, EYE.y, EYE.z], ball = (d: V, r: number): V => { const q = turn(d, s); return [C[0] + q[0] * r, C[1] + q[1] * r, C[2] + q[2] * r]; };
    grid(20, 9, (u, v) => { const a = u * Math.PI * 2, t = v * 1.75, d: V = [Math.sin(a) * Math.sin(t), Math.cos(a) * Math.sin(t), Math.cos(t)], bulge = 1 + .05 * smooth(.75, .2, t); return { p: ball(d, EYE.r * bulge), n: turn(d, s), c: [1, 1, 1], e: [d[0] * s, d[1], d[2]], kind: KIND.EYE, y: s > 0 ? 1 : 0 }; }, s > 0);
    for (const up of [1, -1]) grid(16, 9, (u, v) => { const t = .10 + u * (Math.PI - .20), a = up * (mix(up > 0 ? .99 : .86, up > 0 ? 3.0 : 2.05, v) - .16 * Math.sin(t)), d: V = [Math.cos(t), Math.sin(t) * Math.sin(a), Math.sin(t) * Math.cos(a)], r = EYE.r * 1.05 + .0011 - .0007 * smooth(.12, 0, v); const e = v < .12 ? .20 : .95; return { p: ball(d, r), n: turn(d, s), c: l => { const K = hex(l.rim); return [K[0] * e, K[1] * e, K[2] * e]; }, e: [0, 1, 0], kind: KIND.LID, x: up > 0 ? 1 : 0, y: s > 0 ? 1 : 0 }; }, (s > 0) === (up > 0));
  }
  /* ---------- whiskers and brows ---------- */
  const hair = (pts: V[], r: number, c: RGB): void => { const base = S.pos.length / 3; pts.forEach((p, i) => { const k = r * (1 - i / (pts.length - 1)) + .00008; for (let a = 0; a < 3; a++) { const t = a * 2.094, n: V = [0, Math.cos(t), Math.sin(t)]; push([p[0], p[1] + n[1] * k, p[2] + n[2] * k], n, c, 0, [0, 1, 0], KIND.BARE, 1); only(J.HEAD); } }); for (let i = 0; i < pts.length - 1; i++) for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, o = base + i * 3; S.idx.push(o + a, o + b, o + a + 3, o + b, o + b + 3, o + a + 3); } };
  const pale: RGB = [.96, .94, .95]; for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) { const row = i % 3, x0 = .0185 + .003 * (i % 2), y0 = .3805 - row * .0038, z0 = .3585 - .002 * (i >> 1), l = .058 + .016 * ((i * 5) % 7) / 7, up = .13 - row * .12 + (i > 3 ? .05 : -.03); hair(Array.from({ length: 8 }, (_, k): V => { const t = k / 7; return [(x0 + l * t) * s, y0 + l * (up * t - .34 * t * t * .6), z0 - l * (.18 * t + .28 * t * t)]; }), .00046, pale); } for (let i = 0; i < 3; i++) hair(Array.from({ length: 6 }, (_, k): V => { const t = k / 5; return [(.022 + i * .004 + .020 * t) * s, .4285 + .030 * t - .012 * t * t, .3315 - i * .002 + .010 * t - .022 * t * t]; }), .00034, pale); }
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const u = (i / 12 - .5) * 2, r1 = fbm(i * 3.7, 2, s), l = .014 + .010 * r1, x = EAR_AT[0] - .004 + u * .0125, z = EAR_AT[2] + .012 - Math.abs(u) * .004; for (const k of [0, 1]) hair(Array.from({ length: 5 }, (_, j): V => { const t = j / 4; return [(x + (.003 + .007 * u + k * .002) * t) * s, EAR_AT[1] + .002 + l * (t - .25 * t * t) - k * .003, z + .007 * t - .004 * t * t + k * .002]; }), .00060, i % 3 ? [.93, .88, .86] : [.62, .56, .60]); }   // tufts in the ears
  /* ---------- collar, bell and the tuft in the ears ---------- */
  const mid: V = [0, .324, .204], ax: V = [0, .7071, .7071], b2: V = [0, .7071, -.7071], ringAt = (a: number): { p: V; d: V } => { const d: V = [Math.sin(a), b2[1] * Math.cos(a), b2[2] * Math.cos(a)]; let r = .02; for (let i = 0; i < 24; i++) { const f = field(mid[0] + d[0] * r, mid[1] + d[1] * r, mid[2] + d[2] * r); r += Math.max(.0004, -f * .8); if (f > -.0004) break; } return { p: [mid[0] + d[0] * r, mid[1] + d[1] * r, mid[2] + d[2] * r], d }; };
  { const red = (k: number) => (l: CatLook): RGB => { const c = hex(l.collar); return [c[0] * (k ? .78 : 1), c[1] * (k ? .7 : 1), c[2] * (k ? .7 : 1)]; }, nu = 36, prof: [number, number][] = [[-.0062, -.001], [-.0058, .0030], [-.0046, .0042], [.0046, .0042], [.0058, .0030], [.0062, -.001]], base = S.pos.length / 3; for (let i = 0; i <= nu; i++) { const { p, d } = ringAt(i / nu * Math.PI * 2); prof.forEach(([u, v], k) => { const n: V = k === 0 || k === 5 ? [ax[0] * Math.sign(u), ax[1] * Math.sign(u), ax[2] * Math.sign(u)] : [d[0] + ax[0] * u * 70, d[1] + ax[1] * u * 70, d[2] + ax[2] * u * 70], l = Math.hypot(...n), q: V = [p[0] + ax[0] * u + d[0] * v, p[1] + ax[1] * u + d[1] * v, p[2] + ax[2] * u + d[2] * v]; weigh(mid[0] + d[0] * .05, p[1], p[2]); push(q, [n[0] / l, n[1] / l, n[2] / l], red(+(k === 1 || k === 4)), 0, [0, 1, 0], KIND.BARE, 3); share.fill(0); share[J.NECK] = 1; bind(); }); } const m = prof.length; for (let i = 0; i < nu; i++) for (let k = 0; k < m - 1; k++) { const a = base + i * m + k, b = a + m; S.idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  { const g = hex(COAT.gold), { p, d } = ringAt(Math.PI), C: V = [0, p[1] + d[1] * .0115 - .0085, p[2] + d[2] * .0115], base = S.pos.length / 3, nu = 14, nv = 10; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = j / nv * Math.PI, a = i / nu * Math.PI * 2, n: V = [Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)], r = .0100 * (1 + .05 * Math.exp(-((t - 1.55) ** 2) * 60)), slit = t > 1.9 && Math.abs(Math.sin(a)) < .28 ? .25 : 1; push([C[0] + n[0] * r, C[1] + n[1] * r, C[2] + n[2] * r], n, [g[0] * slit, g[1] * slit, g[2] * slit], 0, [0, 1, 0], KIND.BARE, 4); only(J.NECK); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; S.idx.push(a, b, a + 1, a + 1, b, b + 1); } }

  const g = new THREE.BufferGeometry(), i8 = (a: number[], n: number, pad = false) => { const c = a.length / n, o = new Int8Array(c * 4); for (let i = 0; i < c; i++) for (let k = 0; k < n; k++) o[i * 4 + k] = Math.round(clamp(a[i * n + k], -1, 1) * 127); void pad; return new THREE.BufferAttribute(o, 4, true); };
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(S.pos), 3)); g.setAttribute('normal', i8(S.nor, 3)); g.setAttribute('aComb', i8(S.comb, 3)); g.setAttribute('aJoint', new THREE.BufferAttribute(new Uint8Array(S.joint), 4)); g.setAttribute('aWeight', new THREE.BufferAttribute(new Uint8Array(S.weight), 4, true)); g.setAttribute('aInfo', new THREE.BufferAttribute(new Uint8Array(S.info), 4)); g.setIndex(S.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(S.idx), 1) : new THREE.BufferAttribute(new Uint16Array(S.idx), 1)); const byte = (v: number): number => Math.round(clamp(v) * 255), paint = S.col.map((c, i) => { const o = new Uint8Array(S.len.length * 4); for (let k = 0; k < S.len.length; k++) { for (let j = 0; j < 3; j++) o[k * 4 + j] = byte(c[k * 3 + j]); o[k * 4 + 3] = byte(S.len[k] * looks[i].long); } return o; }); return { geo: g, furry, paint, nor: S.nor, idx: S.idx, info: S.info };
}
const late: number[] = [];

/* ================= paint ================= */
const VERT = /* glsl */ `
  attribute vec4 aComb,aJoint,aWeight,aInfo; attribute vec2 aAt;   // aAt: which cat, and how far up its fur
  uniform sampler2D uRig,uFur; uniform int uRows;   // a line for each cat: three numbers by four for every joint, then how it looks right now; and the colours of all coats, point by point
  #ifdef FUR
    varying float vH;
  #endif
  varying vec3 vN,vW,vO,vT,vLamp; varying vec4 vCol; varying vec3 vE; flat varying vec3 vKind; flat varying vec4 vLook; flat varying vec3 vIris0,vIris1,vNose;
  #define ROW(j) texelFetch(uRig,ivec2(j,cat),0)
  void main(){ int cat=int(aAt.x+.5); vec3 p=position, n=normal; int kind=int(aInfo.x+.5); vKind=aInfo.xyz; vE=aComb.xyz; vec4 lit=ROW(84); vLook=ROW(85); float uLid=lit.w, uPuff=vLook.w; vec4 i0=ROW(86), i1=ROW(87), no=ROW(88); vIris0=i0.xyz; vIris1=i1.xyz; vNose=no.xyz;
    vec4 aCol=texelFetch(uFur,ivec2(gl_VertexID&255,(gl_VertexID>>8)+cat*uRows),0);
    if(kind==3){ float s=aInfo.z>.5?1.:-1.; vec3 c=vec3(${EYE.x}*s,${EYE.y},${EYE.z}), a=vec3(${(Math.cos(EYE.roll) * Math.cos(EYE.yaw)).toFixed(4)},s*${Math.sin(EYE.roll).toFixed(4)},-s*${(Math.cos(EYE.roll) * Math.sin(EYE.yaw)).toFixed(4)});
      float t=uLid*(aInfo.y>.5?1.42:-.46), k=cos(t), q=sin(t); vec3 d=p-c; p=c+d*k+cross(a,d)*q+a*dot(a,d)*(1.-k); n=n*k+cross(a,n)*q+a*dot(a,n)*(1.-k); }   // the lids roll over the eye
    ivec4 J=ivec4(aJoint+.5)*3; vec4 r0=ROW(J.x)*aWeight.x, r1=ROW(J.x+1)*aWeight.x, r2=ROW(J.x+2)*aWeight.x;
    if(aWeight.y>0.){ r0+=ROW(J.y)*aWeight.y; r1+=ROW(J.y+1)*aWeight.y; r2+=ROW(J.y+2)*aWeight.y; } if(aWeight.z>0.){ r0+=ROW(J.z)*aWeight.z; r1+=ROW(J.z+1)*aWeight.z; r2+=ROW(J.z+2)*aWeight.z; } if(aWeight.w>0.){ r0+=ROW(J.w)*aWeight.w; r1+=ROW(J.w+1)*aWeight.w; r2+=ROW(J.w+2)*aWeight.w; }
    mat3 B=mat3(r0.x,r1.x,r2.x,r0.y,r1.y,r2.y,r0.z,r1.z,r2.z); float size=length(B[1]), len=aCol.a*${LONGEST}*size;
    vec3 w=B*p+vec3(r0.w,r1.w,r2.w), N=normalize(B*n), T=normalize(B*aComb.xyz+1e-5);
    #ifdef FUR
      float h=aAt.y; vH=h; w+=len*(N*(h-.30*h*h)+T*.62*h*h); N=normalize(N+T*.25*h);
    #else
      if(kind==0) w+=N*len*uPuff;
    #endif
    vN=N; vT=T; vW=w; vO=position; vCol=aCol; vLamp=lit.rgb*(.42+.16*N.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FRAG = /* glsl */ `
  uniform vec3 uHaze; uniform float uCell,uNight; varying vec3 vN,vW,vO,vT,vLamp; varying vec4 vCol; varying vec3 vE; flat varying vec3 vKind; flat varying vec4 vLook; flat varying vec3 vIris0,vIris1,vNose;   // vLook: where it looks, its pupils, how much its coat stands out without shells
  #ifdef FUR
    varying float vH;
  #endif
  ${SHADOW_GLSL} ${HOUSE_LIGHT}
  float h3(vec3 p){ p=fract(p*vec3(.1031,.1130,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
  vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  /* light on hair: it runs along the strand, so the shine is a band across the lie of the coat */
  vec3 coat(vec3 c,vec3 N,vec3 T,vec3 V,float h,float own){
    vec3 L=lightAt(N,vW,vLamp); float soft=smoothstep(-.35,.75,dot(N,uKey)); L=mix(L,L*mix(.84,1.08,soft),.8); c*=.86+.28*own; c=c*L*mix(.50,1.10,h); float dark=1.-dot(c,vec3(.33));
    vec3 H=normalize(uKey+V); float th=dot(T,H), s=sqrt(max(0.,1.-th*th)), band=pow(s,26.)*smoothstep(-.1,.4,dot(N,uKey)), wide=pow(s,7.); vec3 up=normalize(V+vec3(0.,1.,0.)); float tu=dot(T,up), lamp=pow(sqrt(max(0.,1.-tu*tu)),18.)*max(0.,N.y*.6+.4);
    c+=dark*h*(vec3(.30,.27,.26)*band*(.18+.82*sunlit)*uKeyCol+vec3(.060,.058,.075)*wide+vLamp*.11*lamp); float rim=pow(1.-clamp(dot(N,V),0.,1.),3.); return c+rim*h*dark*mix(uHaze,uShadeCol,.55)*.20; }
  void main(){ vec3 N=normalize(vN), T=normalize(vT), V=normalize(cameraPosition-vW), c=vCol.rgb; int kind=int(vKind.x+.5); vec2 uGaze=vLook.xy; float uPupil=vLook.z, uPuff=vLook.w;
    #ifdef FUR
      if(vCol.a<.018) discard;
      vec3 q=vO/(uCell*(vO.y>.34?.74:1.)), i=floor(q), o=.5+(h33(i)-.5)*.72; float own=h3(i+5.), d=length(q-i-o), tall=.50+.50*own; if(vH>tall) discard; float r=mix(.66,.16,vH/tall); if(d>r) discard;
      c=coat(c*(1.+.10*(vn3(vO*55.)-.5)),N,T,V,.30+.70*vH,own);
    #else
      if(kind==1){ if(!gl_FrontFacing) discard;
        vec3 e=normalize(vE); vec2 p=e.xy-uGaze+vec2(vKind.z>.5?.20:-.20,0.); float r=length(p)/.92, a=atan(p.y,p.x), f=vn3(vec3(a*9.,r*3.,2.))*.6+vn3(vec3(a*23.,r*5.,7.))*.4;
        vec3 iris=mix(vIris0,vIris1,smoothstep(.25,.90,r+.18*(f-.5))); iris*=.78+.45*f; iris*=1.-.55*smoothstep(.78,.98,r); iris*=mix(.62,1.12,smoothstep(.55,-.45,e.y));
        float w=mix(.085,.60,uPupil), t=mix(.66,.62,uPupil), pu=length(p/vec2(w*(1.-.55*(p.y*p.y)/(t*t)*(1.-uPupil)),t)); c=mix(vec3(.045,.035,.055),iris,smoothstep(.93,1.07,pu)); c=mix(c,vec3(.07,.05,.07),smoothstep(.96,1.04,r));
        vec3 L=lightAt(N,vW,vLamp); c*=L*1.06; vec3 R=reflect(-V,N); float sky=smoothstep(.05,.5,R.y); c+=sky*.14*mix(vec3(.75,.88,1.),vec3(.25,.30,.5),uNight); float k=dot(R,normalize(uKey+vec3(0.,.25,0.))); c+=smoothstep(.930,.950,k)*vec3(.95); c+=smoothstep(.975,.985,dot(R,normalize(vec3(-.5,.35,.8)+V*.3)))*.35; c+=iris*.10*uNight*smoothstep(.93,1.1,pu)*step(r,.97); }
      else if(kind==2){ int m=int(vKind.y+.5); if(!gl_FrontFacing) N=-N; vec3 L=lightAt(N,vW,vLamp); c*=L; vec3 H=normalize(uKey+V), R=reflect(-V,N); float nh=max(0.,dot(N,H));
        if(m==1) c*=.88+.20*vn3(vO*420.); else if(m==2) c=c*(.90+.20*vn3(vO*900.))+(.05+.35*pow(nh,40.)*sunlit+.10*smoothstep(.2,.8,R.y))*uKeyCol; else if(m==3) c=c*(.90+.18*vn3(vO*650.))+.16*pow(nh,22.)*uKeyCol*sunlit; else c=c*(.55+.75*smoothstep(-.2,.7,R.y))+vec3(1.,.93,.70)*(.75*pow(nh,60.)*sunlit+.30*smoothstep(.55,.60,R.y)*(1.-smoothstep(.74,.80,R.y))); }
      else { float own=vn3(vO*vec3(420.,300.,300.)); if(kind==3){ vec3 h=vO*vec3(1500.,260.,700.); c=coat(c*(.72+.60*vn3(h)),N,T,V,.50,own); }   // short fine hair, no gloss
        else { c=coat(c,N,T,V,mix(.34,.88,uPuff),mix(.5,own,.9));
          if(vO.z>.360){ float up=(vO.y-.3828)/.0125, w=mix(.0016,.0094,smoothstep(-.1,.75,up)), m=(1.-smoothstep(w-.0008,w+.0008,abs(vO.x)))*smoothstep(0.,.10,up)*(1.-smoothstep(.92,1.05,up+abs(vO.x)*18.)); if(m>0.){ vec3 pk=vNose*(.90+.18*vn3(vO*900.))*lightAt(N,vW,vLamp); pk*=1.-.55*(1.-smoothstep(.0009,.0021,length(vec2(abs(vO.x)-.0042,(vO.y-.3868)*1.5)))); pk*=1.-.35*(1.-smoothstep(.0002,.0008,abs(vO.x)))*step(vO.y,.3885); pk+=.34*pow(max(0.,dot(N,normalize(uKey+V))),30.)*uKeyCol+.10*smoothstep(.3,.8,reflect(-V,N).y); c=mix(c,pk,m); } }
          if(vO.z>.335&&vO.y<.3850&&vO.y>.352){ float x=abs(vO.x), m=x<.0005?0.:0.; float cut=vO.y>.3765?x:abs(vO.y-(.3765-.0062*smoothstep(0.,.010,x)+.0020*smoothstep(.010,.019,x)))+max(0.,x-.0185); float w=max(.00075,fwidth(vO.y)*.6); c=mix(c*vec3(.30,.20,.22),c,smoothstep(w*.5,w*1.7,cut+m)); vec2 dots=vec2(mod(x-.0095,.0040)-.0020,mod(vO.y-.3795+.0009,.0036)-.0018); if(x>.0095&&x<.0215&&vO.y<.3835&&vO.y>.3715&&vO.z>.350) c*=mix(.55,1.,smoothstep(.0003,.0007,length(dots))); } } }
    #endif
    gl_FragColor=vec4(c,1.); }`;

export type CatLight = Record<'uKey' | 'uKeyCol' | 'uShadeCol' | 'uRoomCol' | 'uRoof' | 'uHaze' | 'uNight' | 'uShadow' | 'uShMat' | 'uShCfg', THREE.IUniform>;
/** One cat's place among the others: everything about it that changes from frame to frame. */
export class CatSlot {
  /** in the picture at all */ on = false; readonly lit = new THREE.Vector3(); lid = 0; puff = 0; pupil = .2; readonly gaze = new THREE.Vector2(); /** how many shells of fur, and from how far away they are seen */ layers = 0; far = 2;
  constructor(readonly look: CatLook, readonly bones: THREE.Matrix4[]) {}
}
const WIDE = 89, /** most shells on one cat */ DEEP = 18;
/** From here on a lighter version of the mesh looks the same: metres, and the size of the cells whose points become one. */
const FAR: [at: number, cell: number][] = [[1.25, .0125], [3.4, .021]];
/** The same skin with fewer corners: all points in one cell that face the same way become one of them. Only the list of triangles is new. */
function thin(pos: ArrayLike<number>, nor: ArrayLike<number>, info: ArrayLike<number>, idx: ArrayLike<number>, cell: number, all: boolean): number[] {
  const n = pos.length / 3, to = new Int32Array(n), lead = new Map<number, { i: number; off: number }>(), key = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const kind = info[i * 4]; if (kind !== KIND.FUR && !all) { to[i] = i; key[i] = -1; continue; } const c = kind === KIND.EYE || kind === KIND.LID ? cell * .45 : cell; let k = kind * 8 + info[i * 4 + 1], off = 0;
    for (let a = 0; a < 3; a++) { const v = pos[i * 3 + a] / c, f = Math.floor(v); k = (k * 512 + f + 256) * 2 + (nor[i * 3 + a] > 0 ? 1 : 0); off += (v - f - .5) ** 2; } key[i] = k; const l = lead.get(k); if (!l) lead.set(k, { i, off }); else if (off < l.off) { l.i = i; l.off = off; }   // the point nearest to the middle of its cell stands for the rest
  }
  for (let i = 0; i < n; i++) if (key[i] >= 0) to[i] = lead.get(key[i])!.i;
  const out: number[] = []; for (let t = 0; t < idx.length; t += 3) { const a = to[idx[t]], b = to[idx[t + 1]], c = to[idx[t + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); } return out;
}
/** Skin and fur of every cat there is: they share one body, so all of them together take two draw calls, or three when one is close by and others are further off. */
export class CatCoats {
  readonly skin: THREE.Mesh; /** the fur of those close by, and of those further off */ readonly fur: THREE.Mesh[]; readonly slots: CatSlot[] = [];
  private readonly rig: THREE.DataTexture; private readonly data: Float32Array; private readonly coats: THREE.DataTexture; private readonly cells = [{ value: .0016 }, { value: .0016 }, { value: .0016 }]; private readonly bodies: { at: THREE.InstancedBufferAttribute; lods: THREE.InstancedBufferGeometry[] }[] = []; private readonly near: CatSlot[] = [];
  constructor(J: CatJoints, light: CatLight, private readonly looks: CatLook[], defines: Record<string, string> = {}, /** 1 thick fur, less on a weak machine */ public rich = 1) {
    const { geo, furry, paint, nor, idx, info } = buildCatSkin(J, looks, rich > .7 ? .0074 : .0092), n = geo.attributes.position.count, rows = Math.ceil(n / 256), pos = geo.attributes.position.array;
    this.data = new Float32Array(WIDE * looks.length * 4); this.rig = new THREE.DataTexture(this.data, WIDE, looks.length, THREE.RGBAFormat, THREE.FloatType); looks.forEach((l, i) => { const o = i * WIDE * 4; [l.eyes[0], l.eyes[1], l.nose].forEach((c, k) => this.data.set(hex(c), o + (86 + k) * 4)); });
    const all = new Uint8Array(256 * rows * looks.length * 4); paint.forEach((p, i) => all.set(p, 256 * rows * 4 * i)); this.coats = new THREE.DataTexture(all, 256, rows * looks.length); this.coats.needsUpdate = true;
    const lists = [Array.from(idx), ...FAR.map(([, c], i) => thin(pos, nor, info, idx, c, i > 0))], furs = [idx.slice(0, furry), ...FAR.map(([, c]) => thin(pos, nor, info, idx.slice(0, furry), c, true))];
    const body = (list: number[][], most: number): void => { const at = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE.DynamicDrawUsage); this.bodies.push({ at, lods: list.map(order).map(l => { const g = new THREE.InstancedBufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setIndex(n > 65535 ? new THREE.BufferAttribute(l, 1) : new THREE.BufferAttribute(new Uint16Array(l), 1)); g.setAttribute('aAt', at); g.instanceCount = 0; return g; }) }); };
    body(lists, looks.length); body(furs, looks.length * DEEP); body(furs, looks.length * DEEP);
    const make = (k: number, d: Record<string, string>, order: number, side: THREE.Side) => { const m = new THREE.Mesh(this.bodies[k].lods[0], new THREE.ShaderMaterial({ uniforms: { ...light, uRig: { value: this.rig }, uFur: { value: this.coats }, uRows: { value: rows }, uCell: this.cells[k] }, vertexShader: VERT, fragmentShader: FRAG, defines: { ...defines, ...d }, side })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; return m; };
    this.skin = make(0, {}, .3, THREE.DoubleSide); this.fur = [make(1, { FUR: '' }, .31, THREE.FrontSide), make(2, { FUR: '' }, .31, THREE.FrontSide)];
  }
  get meshes(): THREE.Mesh[] { return [this.skin, ...this.fur]; }
  add(bones: THREE.Matrix4[]): CatSlot { const s = new CatSlot(this.looks[this.slots.length], bones); this.slots.push(s); return s; }
  /** How much fur is worth drawing from `far` metres away. */
  reach(s: CatSlot, far: number): void { s.far = far; s.layers = far > 9 ? 0 : Math.max(1, Math.round((far < 1.3 ? DEEP : far < 2.6 ? 13 : far < 4.6 ? 9 : 6) * (this.rich > .7 ? 1 : .5))); s.puff = s.layers ? 0 : .55; }
  /** Once a frame, after the cats have moved. `px`: how wide a pixel is, a metre away. */
  update(px: number): void {
    const { near, data, slots } = this; near.length = 0; for (const s of slots) if (s.on) near.push(s); near.sort((a, b) => a.far - b.far); this.skin.visible = near.length > 0; const lod = (far: number): number => far > FAR[1][0] ? 2 : far > FAR[0][0] ? 1 : 0; for (const f of this.fur) f.visible = false; if (!near.length) return;
    for (const s of near) { let o = slots.indexOf(s) * WIDE * 4; for (const { elements: e } of s.bones) for (let r = 0; r < 3; r++) { data[o++] = e[r]; data[o++] = e[r + 4]; data[o++] = e[r + 8]; data[o++] = e[r + 12]; } data[o++] = s.lit.x; data[o++] = s.lit.y; data[o++] = s.lit.z; data[o++] = s.lid; data[o++] = s.gaze.x; data[o++] = s.gaze.y; data[o++] = s.pupil; data[o] = s.puff; } this.rig.needsUpdate = true;
    const [body, ...fur] = this.bodies; near.forEach((s, i) => body.at.setXY(i, slots.indexOf(s), 0)); body.at.needsUpdate = true; this.skin.geometry = body.lods[lod(near[0].far)]; (this.skin.geometry as THREE.InstancedBufferGeometry).instanceCount = near.length;
    const tall = near.filter(s => s.layers), groups = [tall.filter(s => s.far <= FAR[0][0]), tall.filter(s => s.far > FAR[0][0])], much = tall.reduce((a, s) => a + s.layers, 0), thrift = much > 34 ? 34 / much : 1;   // five cats round his feet do not need every last hair
    groups.forEach((g, k) => { if (!g.length) return; const f = fur[k]; let n = 0; for (const s of g) { const l = Math.max(Math.min(s.layers, 5), Math.round(s.layers * thrift)); for (let i = 1; i <= l; i++) f.at.setXY(n++, slots.indexOf(s), i / l); } f.at.needsUpdate = true; const q = this.fur[k]; q.visible = true; q.geometry = f.lods[lod(g[0].far)]; (q.geometry as THREE.InstancedBufferGeometry).instanceCount = n; let cell = .00155; while (cell < px * g[0].far * 1.5 && cell < .006) cell *= 1.6; this.cells[k + 1].value = cell; });
  }
  dispose(): void { for (const b of this.bodies) for (const g of b.lods) g.dispose(); this.rig.dispose(); this.coats.dispose(); for (const m of this.meshes) { (m.material as THREE.Material).dispose(); m.removeFromParent(); } }
}
