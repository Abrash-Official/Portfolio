import * as THREE from 'three';
import { clamp, mix, smooth, V } from './geo';
import type { Vec3 } from './geo';
import { fingerBones } from './handShape';

/** Written into `aLimb.z` of every point of a hand (a hair over 1, so that it bends nothing), to find them again in the merged body. */
export const HAND_MARK = { thumb: 1.0001, skin: 1.0002 };
/** In the hand's own frame (x towards the thumb, y along the fingers, z out of its back): where the middle of a bar of radius `r` lies in the palm. */
export const barIn = (r: number): Vec3 => V(.10, .70, -.185 - r);

interface Palm { at: Vec3; f: Vec3; d: Vec3; o: Vec3 }
/** One buffer of points: which ones, where they are at rest, and two bones with a weight for each. */
interface Patch { geo: THREE.BufferGeometry; idx: number[]; p: Vec3[]; n: Vec3[]; a: number[]; b: number[]; w: number[] }
interface Bone { from: Vec3; to: Vec3; q: THREE.Quaternion; at: Vec3 }

/**
 * Hands that close round a bar. The body's shader knows one hinge per hand, across the knuckles, which is fine for a loose fist but can not hold anything.
 * Here every finger has its three bones and the thumb four. They are laid round a bar of any thickness, once, when he takes hold of it, and the points of the hand are moved along in the buffers of the body.
 */
export class Grasp {
  private readonly rest: Bone[] = []; private readonly hands: Patch[][]; private readonly now = [{ r: 0, k: 0 }, { r: 0, k: 0 }]; private readonly want = [{ r: 0, k: 0 }, { r: 0, k: 0 }]; private readonly width: number[][];
  constructor(geos: THREE.BufferGeometry[], private readonly palms: Palm[]) {
    const F = fingerBones(); F[4].pts.unshift(V(.16, .18, -.06)); this.width = F.map(f => f.w);
    for (const f of F) for (let i = 0; i + 1 < f.pts.length; i++) this.rest.push({ from: f.pts[i], to: f.pts[i + 1], q: new THREE.Quaternion(), at: V() });   // 0-2, 3-5, 6-8, 9-11: the fingers; 12-15: the thumb
    this.hands = palms.map((P, n) => geos.map(geo => this.patch(geo, n, P)));
  }
  private patch(geo: THREE.BufferGeometry, n: number, P: Palm): Patch {
    const L = geo.attributes.aLimb, X = geo.attributes.position, N = geo.attributes.normal, out: Patch = { geo, idx: [], p: [], n: [], a: [], b: [], w: [] }, v = V();
    for (let i = 0; i < L.count; i++) {
      const z = L.getZ(i); if (L.getW(i) !== n || z < 1.00005) continue; v.fromBufferAttribute(X as THREE.BufferAttribute, i).sub(P.at); const p = V(v.dot(P.f), v.dot(P.d), v.dot(P.o)); v.fromBufferAttribute(N as THREE.BufferAttribute, i);
      const [a, b, w] = this.weigh(p, z < 1.00015); out.idx.push(i); out.p.push(p); out.n.push(V(v.dot(P.f), v.dot(P.d), v.dot(P.o))); out.a.push(a); out.b.push(b); out.w.push(w);
    }
    return out;
  }
  /** Which bones a point hangs on: bone a, and with weight w bone b. -1 is the palm. */
  private weigh(p: Vec3, thumb: boolean): [number, number, number] {
    const first = thumb ? [12] : [0, 3, 6, 9]; let best = 9, at = -1, t = 0;
    for (const f of first) for (let i = f; i < f + (thumb ? 4 : 3); i++) { const B = this.rest[i], d = B.to.clone().sub(B.from), u = clamp(p.clone().sub(B.from).dot(d) / d.lengthSq(), 0, 1), q = B.from.clone().addScaledVector(d, u).distanceTo(p); if (q < best - 1e-6) { best = q; at = i; t = u; } }
    const f = thumb ? 12 : at - at % 3, last = f + (thumb ? 3 : 2), B = this.rest[at], l = B.to.distanceTo(B.from), e = .11;
    if (!thumb) {
      if (at === f && t * l < .16) { const k = this.rest[f], s = p.clone().sub(k.from).dot(k.to.clone().sub(k.from).normalize()), ball = this.rest[12], d = ball.to.clone().sub(ball.from), u = clamp(p.clone().sub(ball.from).dot(d) / d.lengthSq(), 0, 1), w = smooth(-.13, .16, s);
        if (w > .01) return [-1, f, w]; return [-1, 12, smooth(.36, .16, ball.from.clone().addScaledVector(d, u).distanceTo(p)) * smooth(.05, .5, u)]; }
    } else if (at === f && t * l < .2) return [-1, 12, mix(.5, 1, t * l / .2)];
    const into = t * l, left = l - into; if (into < e && at > f) return [at - 1, at, .5 + .5 * into / e]; if (left < e && at < last) return [at, at + 1, .5 - .5 * left / e]; return [at, at, 0];
  }
  /** Asks for a grip on a bar of radius `r` (in the figure's units), closed by `k`. It lasts until the next `settle`. */
  take(n: number, r: number, k: number): void { this.want[n].r = r; this.want[n].k = k; }
  /** Closes or opens the hands, if anything about them has changed. */
  settle(): void {
    for (let n = 0; n < 2; n++) { const W = this.want[n], O = this.now[n], r = W.k ? W.r : O.r; if (Math.abs(W.k - O.k) > .004 || (W.k === 0) !== (O.k === 0) || (W.k > 0 && Math.abs(r - O.r) > .002)) { this.lay(r, W.k); for (const h of this.hands[n]) this.write(h, this.palms[n]); O.k = W.k; O.r = r; } W.k = 0; }
  }
  /** Lays the bones round the bar: every joint sits as far from its middle as lets the bone in front of it rest on the surface. */
  private lay(r: number, k: number): void {
    const C = barIn(r), x = V(1, 0, 0);
    for (let f = 0; f < 5; f++) {
      const thumb = f > 3, first = thumb ? 12 : f * 3, count = thumb ? 4 : 3, W = this.width[f], way = thumb ? -1 : 1, aside = [.40, .52, .60, .62], goal = this.rest[first].from.clone(), walk = goal.clone();
      for (let i = 0; i < count; i++) {
        const B = this.rest[first + i], d = B.to.clone().sub(B.from), l = d.length(), dx = thumb ? aside[i] - goal.x : d.x, flat = Math.sqrt(Math.max(.01, l * l - dx * dx)), skin = r + W[Math.min(3, thumb ? Math.max(0, i - 1) : i)] * (thumb ? 1.02 : .96), R = Math.sqrt(skin * skin + flat * flat * .25);
        const y = goal.y - C.y, z = goal.z - C.z, D = Math.hypot(y, z) || .001, cos = clamp((D * D + R * R - flat * flat) / (2 * D * R), -1, 1), a = Math.atan2(y, z) + way * Math.acos(cos), to = V(0, C.y + Math.sin(a) * R, C.z + Math.cos(a) * R), T = to.clone().sub(goal).setX(0).setLength(flat).setX(dx).normalize(), D0 = d.clone().normalize();
        const q = new THREE.Quaternion();
        if (thumb) { q.setFromUnitVectors(D0, T); if (i) { /* the thumb turns until its soft side lies on the bar */ const nail = V(.80, .05, .60).applyQuaternion(q), mid = goal.clone().addScaledVector(T, l * .5), away = V(0, mid.y - C.y, mid.z - C.z).normalize(); nail.addScaledVector(T, -nail.dot(T)).normalize(); away.addScaledVector(T, -away.dot(T)).normalize(); const turn = Math.atan2(nail.clone().cross(away).dot(T), nail.dot(away)); q.premultiply(new THREE.Quaternion().setFromAxisAngle(T, turn * [0, .5, .85, 1][i])); } }
        else { const a0 = Math.atan2(-D0.z, D0.y), a1 = Math.atan2(-T.z, T.y); const turn = ((a1 - a0) % 6.28319 + 7.5) % 6.28319 - 1.2169; q.setFromAxisAngle(x, -turn); B.q.setFromAxisAngle(x, -turn * k); }
        goal.addScaledVector(thumb ? T : D0.clone().applyQuaternion(q), l); if (thumb) B.q.identity().slerp(q, k); B.at.copy(walk); walk.add(d.applyQuaternion(B.q));
      }
    }
  }
  private write(h: Patch, P: Palm): void {
    if (!h.idx.length) return; const X = h.geo.attributes.position as THREE.BufferAttribute, N = h.geo.attributes.normal as THREE.BufferAttribute, p = V(), n = V(), u = V(), m = V(); let lo = Infinity, hi = 0;
    h.idx.forEach((i, j) => {
      p.set(0, 0, 0); n.set(0, 0, 0); for (const [b, w] of [[h.a[j], 1 - h.w[j]], [h.b[j], h.w[j]]]) { if (w <= 0) continue; if (b < 0) { p.addScaledVector(h.p[j], w); n.addScaledVector(h.n[j], w); continue; } const B = this.rest[b]; p.addScaledVector(u.copy(h.p[j]).sub(B.from).applyQuaternion(B.q).add(B.at), w); n.addScaledVector(m.copy(h.n[j]).applyQuaternion(B.q), w); } n.normalize();
      u.copy(P.at).addScaledVector(P.f, p.x).addScaledVector(P.d, p.y).addScaledVector(P.o, p.z); X.setXYZ(i, u.x, u.y, u.z); u.set(0, 0, 0).addScaledVector(P.f, n.x).addScaledVector(P.d, n.y).addScaledVector(P.o, n.z); N.setXYZ(i, u.x, u.y, u.z); lo = Math.min(lo, i); hi = Math.max(hi, i);
    });
    for (const A of [X, N]) { A.addUpdateRange(lo * 3, (hi - lo + 1) * 3); A.needsUpdate = true; }
  }
}
