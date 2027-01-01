import { V, mix, rad, run } from './geo';
import type { Vec3 } from './geo';

/** One right hand: skin (P, N, I), which vertices belong to the thumb, a 4x5 patch per nail, and the knuckle lines. */
export interface HandData { P: Vec3[]; N: Vec3[]; I: number[][]; thumb: boolean[]; nails: { thumb: boolean; pts: Vec3[] }[]; marks: Vec3[][] }

const KNUCKLES = [V(.335, .96, .03), V(.115, 1.04, .065), V(-.105, 1.01, .045), V(-.315, .90, -.01)];
/** One finger at rest: its joints from the knuckle to the tip, what is up at every bone and at the nail, and how thick it is. */
export interface Finger { pts: Vec3[]; up: Vec3; ups: Vec3[]; w: number[] }
/** The four fingers, the first one first, and the thumb. */
export function fingerBones(): Finger[] {
  const fingers: Finger[] = [[.48, .31, .22, .117, 10, 20, 10, .07], [.53, .35, .23, .119, 17, 25, 12, .015], [.49, .33, .22, .114, 25, 29, 14, -.045], [.38, .24, .19, .100, 33, 30, 14, -.12]].map(([l1, l2, l3, w, b1, b2, b3, side], i) => {
    const pts = [KNUCKLES[i]], ups: Vec3[] = []; let ang = 0; [[l1, b1], [l2, b2], [l3, b3]].forEach(([l, b]) => { ang += rad(b); const d = V(side, Math.cos(ang), -Math.sin(ang)).normalize(); pts.push(pts[pts.length - 1].clone().addScaledVector(d, l)); ups.push(V(0, Math.sin(ang), Math.cos(ang))); });
    return { pts, ups, up: ups[2], w: [w, w * .94, w * .86, w * .74] };
  });
  fingers.push({ pts: [V(.37, .58, -.12), V(.535, .86, -.17), V(.62, 1.13, -.21), V(.645, 1.35, -.26)], ups: [], up: V(.80, .05, .60).normalize(), w: [.132, .122, .112, .088] });
  return fingers;
}

/**
 * Sculpts the hand: a smooth skin over palm, thumb and finger bones (surface nets on a coarse signed-distance grid).
 * Too slow to repeat on every visit, so scripts/bake-hand.mjs runs it once and stores the result in handData.ts.
 */
export function handShape(): HandData {
  const cone = (a: Vec3, b: Vec3, r1: number, r2: number) => {
    const ba = b.clone().sub(a), l2 = ba.dot(ba), rr_ = r1 - r2, a2 = l2 - rr_ * rr_, il = 1 / l2;
    return (p: Vec3) => {
      const px = p.x - a.x, py = p.y - a.y, pz = p.z - a.z, y = px * ba.x + py * ba.y + pz * ba.z, z = y - l2, qx = px * l2 - ba.x * y, qy = py * l2 - ba.y * y, qz = pz * l2 - ba.z * y, x2 = qx * qx + qy * qy + qz * qz, y2 = y * y * l2, z2 = z * z * l2, k = Math.sign(rr_) * rr_ * rr_ * x2;
      if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il - r2; if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il - r1; return (Math.sqrt(x2 * a2 * il) + y * rr_) * il - r1;
    };
  };
  const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const K = KNUCKLES;
  const palm = K.map((q, i) => cone(V(mix(.13, -.13, i / 3), .02, 0), q, .19, [.150, .150, .142, .128][i])).concat([cone(V(.0, -.6, 0), V(0, .1, 0), .235, .225), cone(V(.15, .22, -.05), V(.36, .60, -.12), .17, .150)]);
  const fingers = fingerBones();
  const skin = fingers.map(f => [0, 1, 2].map(i => cone(f.pts[i], f.pts[i + 1], f.w[i], f.w[i + 1])));
  const ball = fingers.map(f => { const c = f.pts[0].clone().add(f.pts[3]).multiplyScalar(.5); return { c, r: Math.max(...f.pts.map((q, i) => q.distanceTo(c) + f.w[i])) }; });
  const sdf = (p: Vec3) => { let m = 9; for (const c of palm) m = smin(m, c(p), .16); let d = m; for (let i = 0; i < 5; i++) { if (p.distanceTo(ball[i].c) - ball[i].r > d + .15) continue; const f = skin[i], g = smin(smin(f[0](p), f[1](p), .03), f[2](p), .03); d = Math.min(d, smin(m, g, i > 3 ? .14 : .05)); } return d; };
  const T4 = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], q4 = V(), nrm = (p: Vec3) => { const n = V(); for (const [x, y, z] of T4) { const d = sdf(q4.set(p.x + x * .004, p.y + y * .004, p.z + z * .004)); n.x += x * d; n.y += y * d; n.z += z * d; } return n.normalize(); };
  const h = .065, lo = V(-.56, -.30, -.86), n = [23, 40, 20], B = 4, at = (i: number, j: number, k: number) => i + (n[0] + 1) * (j + (n[1] + 1) * k), F = new Float32Array((n[0] + 1) * (n[1] + 1) * (n[2] + 1)), q = V();
  for (let k = 0; k <= n[2]; k += B) for (let j = 0; j <= n[1]; j += B) for (let i = 0; i <= n[0]; i += B) {   // blocks: skip those the skin cannot reach
    const m = sdf(q.set(lo.x + (i + 1.5) * h, lo.y + (j + 1.5) * h, lo.z + (k + 1.5) * h)), far = Math.abs(m) > h * 3.6;
    for (let c = k; c < Math.min(k + B, n[2] + 1); c++) for (let b = j; b < Math.min(j + B, n[1] + 1); b++) for (let a = i; a < Math.min(i + B, n[0] + 1); a++) F[at(a, b, c)] = far ? m : sdf(q.set(lo.x + a * h, lo.y + b * h, lo.z + c * h));
  }
  const P: Vec3[] = [], N: Vec3[] = [], I: number[][] = [], id = new Int32Array(F.length).fill(-1);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    let c = 0, pos = 0; const s = V(), v: number[] = []; for (let b = 0; b < 8; b++) { v.push(F[at(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))]); if (v[b] > 0) pos++; }
    if (pos === 0 || pos === 8) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b) && v[a] * v[a | b] < 0) { const t = v[a] / (v[a] - v[a | b]); s.x += (a & 1) + (b === 1 ? t : 0); s.y += (a >> 1 & 1) + (b === 2 ? t : 0); s.z += (a >> 2) + (b === 4 ? t : 0); c++; }
    if (!c) continue; const p = V(lo.x + (i + s.x / c) * h, lo.y + (j + s.y / c) * h, lo.z + (k + s.z / c) * h); let g = nrm(p); p.addScaledVector(g, -sdf(p)); g = nrm(p); id[at(i, j, k)] = P.length; P.push(p); N.push(g);
  }
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) for (const [dx, dy, dz] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    if (F[at(i, j, k)] * F[at(i + dx, j + dy, k + dz)] >= 0) continue;
    const c = dx ? [[0, 0, 0], [0, -1, 0], [0, -1, -1], [0, 0, -1]] : dy ? [[0, 0, 0], [-1, 0, 0], [-1, 0, -1], [0, 0, -1]] : [[0, 0, 0], [-1, 0, 0], [-1, -1, 0], [0, -1, 0]], v = c.map(o => id[at(i + o[0], j + o[1], k + o[2])]);
    if (v.every(x => x >= 0)) I.push([v[0], v[1], v[2]], [v[0], v[2], v[3]]);
  }
  const touch = (p: Vec3, from: Vec3, lift = 0) => { const t = p.clone().addScaledVector(from, .4); for (let i = 0; i < 30; i++) { const d = sdf(t); if (d < .001) break; t.addScaledVector(from, -d); } return t.addScaledVector(from, lift); };
  const nails: HandData['nails'] = [], marks: Vec3[][] = [];
  fingers.forEach((f, i) => {
    const a = f.pts[2], b = f.pts[3], along = b.clone().sub(a).normalize(), side = V().crossVectors(along, f.up).normalize(), w = f.w[3] * .74;
    const on = (x: number, y: number, l: number) => touch(a.clone().lerp(b, mix(.42, 1.18, y)).addScaledVector(side, x * w * (1 - .22 * Math.pow(Math.abs(2 * y - 1), 3))), f.up, l), pts: Vec3[] = [];
      for (let j = 0; j <= 4; j++) for (let k = 0; k <= 3; k++) { const v = j / 4, u = k / 3, y = 2 * v - 1; pts.push(on((2 * u - 1) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y), 2.9)), .35), v, .004)); } nails.push({ thumb: i > 3, pts });
    if (i < 4) { const p = f.pts[1], u = f.ups[0].clone().add(f.ups[1]).normalize(), d = V().crossVectors(u, side).normalize(); marks.push(run(4, t => touch(p.clone().addScaledVector(side, (t - .5) * 2 * f.w[1] * .62).addScaledVector(d, .03 * Math.sin(t * Math.PI)), u, .002))); }
  });
  const thumb = P.map(p => { const d = skin.map(f => Math.min(f[0](p), f[1](p), f[2](p))); return d[4] < Math.min(d[0], d[1], d[2], d[3]); });
  return { P, N, I, nails, marks, thumb };
}
