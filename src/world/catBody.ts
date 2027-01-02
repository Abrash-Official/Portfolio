import * as THREE from 'three';
import { EAR_AT } from './catSkin';

/** The cat's joints. Everything here is in its own frame: it faces +z, stands on y = 0, and is measured in metres before scaling. */
export const J = { HIPS: 0, MID: 1, CHEST: 2, NECK: 3, HEAD: 4, TAIL: 5, EAR: 10, EYES: 12, LIDS: 13, FORE: 14, HIND: 20 } as const;
export const CAT_BONES = 28;
type V = [number, number, number];
const HIPS: V = [0, .262, -.150], MID: V = [0, .264, -.015], CHEST: V = [0, .262, .115], NECK: V = [0, .312, .195], HEAD: V = [0, .368, .250], TAIL: V = [0, .288, -.236], SEG = .072;
/** Shoulder, elbow, wrist; hip, knee, hock, heel of the paw. x is mirrored for the other side. */
const FORE: V[] = [[.050, .228, .125], [.050, .135, .082], [.050, .022, .135]], HIND: V[] = [[.052, .238, -.160], [.060, .150, -.098], [.056, .082, -.200], [.056, .015, -.172]];

const TAU = Math.PI * 2, rad = (d: number): number => d * Math.PI / 180, clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, t: number): number => a + (b - a) * t, smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ================= the poses ================= */
/** What the body is doing, as plain numbers, so that any pose can melt into any other. Angles in degrees; pitch is nose up. */
interface Shape {
  /** hips: height, how far back, nose-up angle */ hy: number; hz: number; hp: number; mp: number; cp: number; np: number; ep: number;
  /** curling up: how far each part of the spine turns to the side */ hw: number; mw: number; cw: number; nw: number; ew: number; roll: number; /** shifted sideways, to keep a curled-up cat in the middle */ ox: number;
  /** front paws: forwards, apart, tucked under the chest; the left one lifted to the mouth */ fz: number; fx: number; ft: number; lift: number;
  /** back paws: the same, and how flat the foot lies */ bz: number; bx: number; bt: number; flat: number;
  /** tail: angle at the root and what each joint adds, up and sideways */ tp: number; tc: number; tw: number; ts: number; wag: number; ears: number; eyes: number;
}
const STAND: Shape = { hy: .262, hz: -.150, hp: 0, mp: 0, cp: 0, np: 0, ep: 0, hw: 0, mw: 0, cw: 0, nw: 0, ew: 0, roll: 0, ox: 0, fz: .138, fx: 1, ft: 0, lift: 0, bz: -.172, bx: 1, bt: 0, flat: 0, tp: -14, tc: 13, tw: 0, ts: 0, wag: 1, ears: 0, eyes: 1 };
const SIT: Shape = { ...STAND, hy: .096, hz: -.098, hp: 48, mp: 47, cp: 34, np: 8, ep: 2, fz: .118, fx: .86, bz: .020, bx: 1.35, flat: 62, tp: 6, tc: 0, tw: 34, ts: 31, wag: .5 };
const POSES = {
  stand: STAND, sit: SIT,
  walk: { ...STAND, ep: -4 },
  happy: { ...STAND, tp: 66, tc: -9, ep: 6, wag: 1.3 },
  run: { ...STAND, hy: .246, tp: 4, tc: 4, wag: .4, ears: .25, np: -8 },
  loaf: { ...STAND, hy: .094, hz: -.120, hp: 4, mp: 6, cp: 4, np: 14, ep: 0, ft: 1, bt: 1, flat: 84, tp: -40, tc: 14, tw: 30, ts: 32, wag: .5 },
  sleep: { ...STAND, hy: .084, hz: -.110, hp: 0, mp: 0, cp: -6, np: -34, ep: -24, hw: 0, mw: 68, cw: 142, nw: 206, ew: 240, ox: -.106, ft: 1, bt: 1, flat: 84, tp: -30, tc: 10, tw: -52, ts: -40, wag: 0, ears: .3, eyes: 0 },
  eat: { ...STAND, hy: .200, hz: -.150, hp: -3, mp: -13, cp: -20, np: -66, ep: -30, fz: .120, fx: 1.15, bz: -.130, bx: 1.2, flat: 22, tp: -16, tc: 8, wag: .4, ears: .12 },
  groom: { ...SIT, cp: 27, np: -14, ep: -30, lift: 1, eyes: .25, wag: .2 },
  stretch: { ...STAND, hy: .284, hz: -.150, hp: -24, mp: -33, cp: -22, np: 22, ep: 18, fz: .262, fx: 1.2, tp: 48, tc: -6, eyes: .1, wag: .2 },
  crouch: { ...STAND, hy: .165, hp: 6, mp: 4, cp: 2, np: -2, ep: 6, fz: .130, bz: -.120, flat: 40, tp: -6, tc: 2, ears: .1 },
  leap: { ...STAND, hp: 4, fz: .235, bz: -.285, flat: -40, tp: 12, tc: 4, ears: .3, wag: 0 },
  duck: { ...STAND, hy: .218, hp: -2, cp: -3, np: -46, ep: -4, ears: .75, flat: 14, tp: -8, tc: 2, wag: 0 },
  rub: { ...STAND, hy: .272, hp: 8, mp: 2, cp: -4, np: 20, ep: 22, tp: 72, tc: -10, eyes: 0, wag: 1.4 },
  /** lying on his arm, front paws over it */ held: { ...STAND, hy: .120, hz: -.120, hp: 10, mp: 8, cp: 10, np: 14, ep: -2, ft: .55, bt: .85, fz: .150, fx: .8, flat: 60, tp: -66, tc: -4, tw: 10, ts: 6, wag: .5, ears: .08 },
  ride: { ...SIT, hy: .092, hp: 40, mp: 38, cp: 26, np: 4, ep: 0, bz: -.010, bx: 1.0, fx: .7, tw: 14, ts: 10, tp: -2, ears: .5, wag: .8 },
} satisfies Record<string, Shape>;
export type PoseName = keyof typeof POSES;
const KEYS = Object.keys(STAND) as (keyof Shape)[];

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1);
const sub = (a: V, b: V): THREE.Vector3 => new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Moves the joints: blends poses, walks, trots and runs, looks about, swishes the tail and blinks. */
export class CatRig {
  readonly bones = Array.from({ length: CAT_BONES }, () => new THREE.Matrix4()); /** where its head is, in the world */ readonly face = new THREE.Vector3();
  /** Where the cat stands and which way it faces. */ readonly root = new THREE.Matrix4();
  pose: PoseName = 'sit'; /** how fast it is really moving, metres per second before scaling */ speed = 0; /** turning on the spot */ turning = 0;
  /** Where to look, relative to straight ahead: sideways and up, in radians. */ readonly look = { yaw: 0, pitch: 0 }; /** licking, lapping or crunching */ busy = 0; /** eyes half shut with pleasure */ content = false;
  private readonly S: Shape = { ...POSES.sit }; private ph = 0; private go = 0; private trot = 0; private dash = 0; private readonly lk = { yaw: 0, pitch: 0 }; private t = 0; private blink = 2; private twitch = 3; private tw = 0; private side = 1;
  private readonly q = Array.from({ length: 5 }, () => new THREE.Quaternion()); private readonly p = Array.from({ length: 5 }, () => new THREE.Vector3()); private readonly tailA = new Float32Array(10); private readonly m = new THREE.Matrix4(); private readonly n = new THREE.Matrix4(); private readonly a = new THREE.Quaternion(); private readonly v = Array.from({ length: 9 }, () => new THREE.Vector3());
  private readonly link = [sub(MID, HIPS), sub(CHEST, MID), sub(NECK, CHEST), new THREE.Vector3(0, .040, .040)]; private readonly big = new THREE.Vector3(1.10, 1.10, 1.10);
  /** the eyelids, 0 open to 1 shut, and where the eyes look inside their sockets */ lid = 0; readonly gaze = new THREE.Vector2();

  /** Take the pose at once, without melting into it. */
  snap(name: PoseName): void { this.pose = name; Object.assign(this.S, POSES[name]); this.tailA.fill(NaN); }
  /** Where a joint is: a turn `q` about the point `at`, which was `rest` when the cat was modelled. */
  private set(i: number, at: THREE.Vector3, q: THREE.Quaternion, rest: V, scale = ONE): void { this.bones[i].copy(this.root).multiply(this.m.compose(at, q, scale)).multiply(this.n.makeTranslation(-rest[0], -rest[1], -rest[2])); }
  private turn(out: THREE.Quaternion, yaw: number, pitch: number, roll = 0): THREE.Quaternion { return out.setFromAxisAngle(Y, yaw).multiply(this.a.setFromAxisAngle(X, -pitch)).multiply(this.a.setFromAxisAngle(Z, roll)); }

  update(dt: number, rate = 7): void {
    dt = Math.max(0, dt);
    const S = this.S, T = POSES[this.pose], e = (k: number) => 1 - Math.exp(-k * dt), k = e(rate); for (const n of KEYS) S[n] += (T[n] - S[n]) * (n === 'eyes' ? e(14) : k); this.t += dt; const t = this.t;
    const v = Math.max(this.speed, Math.min(.45, Math.abs(this.turning) * .10)), moving = v > .04; this.go += ((moving ? 1 : 0) - this.go) * e(moving ? 12 : 9); this.trot += (smooth(1.0, 1.7, v) - this.trot) * e(6); this.dash += (smooth(2.6, 3.8, v) - this.dash) * e(6); const go = this.go, tr = this.trot * (1 - this.dash), da = this.dash, low = go * (1 - Math.max(S.ft, S.bt));
    // gait: which foot when, how long it stays down, how far it reaches
    const duty = mix(mix(.64, .50, this.trot), .36, da), reach = mix(mix(clamp(.09 + v * .13, .09, .215), .235, this.trot), .29, da), T0 = clamp(reach / (duty * Math.max(v, .12)), .15, 1.3); this.ph = (this.ph + dt / T0 * (moving || go > .05 ? 1 : 0)) % 1; const ph = this.ph, flex = Math.cos((ph - .16) * TAU) * da * go;
    const off = [mix(mix(.25, .50, this.trot), .50, da), mix(mix(.75, 1, this.trot), .60, da), 0, mix(.5, .11, da)];   // front left, front right, back left, back right
    const sway = Math.sin(ph * TAU) * low * (1 - da), bob = low * (mix(.0045, .010, tr) * Math.sin(ph * TAU * 2 + .6) * (1 - da) + da * (.030 * Math.sin((ph + .02) * TAU) + .012));

    // spine, from the hips to the head. Every part has its own angle to the world, so the head stays level whatever the hips do.
    const breath = Math.sin(t * (S.eyes < .4 && S.bt > .5 ? 1.9 : 2.7)) * (1 - go), lk = this.lk; lk.yaw += (clamp(this.look.yaw, -1.25, 1.25) - lk.yaw) * e(6); lk.pitch += (clamp(this.look.pitch, -.5, .8) - lk.pitch) * e(6);
    const pitch = [S.hp + flex * 15 + sway * 1.2, S.mp + flex * 2, S.cp - flex * 15, S.np - flex * 6, S.ep + (Math.sin(t * 9) * 5 + 2) * this.busy], yaw = [S.hw + sway * 5, S.mw, S.cw - sway * 4, S.nw, S.ew], P = this.p, Q = this.q, side = this.side; P[0].set(S.ox * side, S.hy + bob + breath * .0012, S.hz);
    for (let i = 0; i < 5; i++) { this.turn(Q[i], rad(yaw[i]) * side + (i === 3 ? lk.yaw * .42 : i === 4 ? lk.yaw : 0), rad(pitch[i]) + (i === 3 ? lk.pitch * .35 : i === 4 ? lk.pitch : 0), i < 3 ? rad(S.roll) + (i ? -1 : 1) * sway * .05 : i === 4 ? lk.yaw * -.12 : 0); if (i < 4) P[i + 1].copy(this.link[i]).applyQuaternion(Q[i]).add(P[i]); }
    if (da * go > .01 || S.np < -40) { const y = P[4].y; if (y < .055) P[4].y = .055; } const swell = this.v[0].set(1 + breath * .012, 1 + breath * .016, 1); this.set(J.HIPS, P[0], Q[0], HIPS); this.set(J.MID, P[1], Q[1], MID, swell); this.set(J.CHEST, P[2], Q[2], CHEST, swell); this.set(J.NECK, P[3], Q[3], NECK); this.set(J.HEAD, P[4], Q[4], HEAD, this.big); this.face.copy(this.v[1].set(0, .405, .33).applyMatrix4(this.bones[J.HEAD]));

    this.legs(S, ph, duty, reach, off, low, da);
    // tail: every joint follows the one before a little later
    { const at = this.v[2].set(TAIL[0] - HIPS[0], TAIL[1] - HIPS[1], TAIL[2] - HIPS[2]).applyQuaternion(Q[0]).add(P[0]), A = this.tailA, wag = S.wag * (1 - da * .6); for (let i = 0; i < 5; i++) {
      const tp = rad(S.tp + S.tc * i) + Math.sin(t * 1.3 - i * .7) * .05 * wag, ty = (rad(S.tw + S.ts * i) + rad(S.hw)) * side + Math.sin(t * 2.1 - i * .85) * .075 * (i + .6) * wag + sway * .10 * i, r = e(11 - i * 1.5); if (Number.isNaN(A[i])) { A[i] = tp; A[i + 5] = ty; } A[i] += (tp - A[i]) * r; A[i + 5] += (ty - A[i + 5]) * r;
      const next = at.y + Math.sin(A[i]) * SEG, floor = .021; let p = A[i]; if (next < floor) p = Math.asin(clamp((floor - at.y) / SEG, -1, 1)); const q = this.a.clone().setFromAxisAngle(Y, A[i + 5]).multiply(new THREE.Quaternion().setFromAxisAngle(X, p)); this.set(J.TAIL + i, at, q, [0, TAIL[1], TAIL[2] - SEG * i]); at.add(this.v[3].set(0, 0, -SEG).applyQuaternion(q));
    } }
    // ears, eyes
    this.twitch -= dt; if (this.twitch < 0) { this.twitch = 1.5 + Math.random() * 5; this.tw = Math.random() < .5 ? -1 : 1; } const flick = Math.max(0, .18 - Math.abs(((this.twitch % 5) + 5) % 5 - .2)) * 5; for (const s of [-1, 1]) { const i = s < 0 ? 0 : 1, at = this.v[4].set(EAR_AT[0] * s, EAR_AT[1], EAR_AT[2]), piv: V = [at.x, at.y, at.z]; this.bones[J.EAR + i].copy(this.bones[J.HEAD]).multiply(this.m.compose(at, this.a.setFromEuler(EU.set(-S.ears * .95, -s * S.ears * .5, -s * (S.ears * .55 + (this.tw === s ? flick * .35 : 0)))), ONE)).multiply(this.n.makeTranslation(-piv[0], -piv[1], -piv[2])); }
    this.blink -= dt; if (this.blink < -.16) this.blink = 1.6 + Math.random() * 4.5; const shut = this.blink < 0 ? Math.sin(-this.blink / .16 * Math.PI) : 0, open = clamp(S.eyes * (this.content ? .25 : 1), 0, 1) * (1 - shut); this.lid = 1 - open; const g = this.gaze, far = e(10); g.x += (clamp((this.look.yaw - lk.yaw) * .55 + Math.sin(t * .37) * Math.sin(t * .83) * .10, -.28, .28) - g.x) * far; g.y += (clamp((this.look.pitch - lk.pitch) * .5, -.16, .16) - g.y) * far;
  }
  /** Which side it curls up on and wraps its tail round. */
  flip(): void { this.side = Math.random() < .5 ? -1 : 1; }

  /** Puts each paw where the gait wants it and folds the leg to fit. */
  private legs(S: Shape, ph: number, duty: number, reach: number, off: number[], low: number, da: number): void {
    const [, , , , , H, A, K, D] = this.v, P = this.p, Q = this.q, lick = S.lift * (1 + .10 * Math.sin(this.t * 9));
    for (let i = 0; i < 4; i++) {
      const fore = i < 2, s = i & 1 ? 1 : -1, R = fore ? FORE : HIND, j = fore ? J.FORE + (i & 1) * 3 : J.HIND + (i & 1) * 4, body = fore ? 2 : 0, base = fore ? CHEST : HIPS, p = (ph + off[i]) % 1; let gz = 0, gy = 0, tip = 0;
      if (p < duty) { const q = p / duty; gz = reach * (.5 - q); tip = -26 * smooth(.62, 1, q); } else { const q = (p - duty) / (1 - duty); gz = reach * (smooth(0, 1, q) - .5); gy = Math.sin(Math.PI * q) * mix(.034, .060, da); tip = mix(-26, 0, smooth(0, .6, q)) - 34 * Math.sin(Math.PI * q); }
      H.set((R[0][0] - 0) * s, R[0][1] - base[1], R[0][2] - base[2]).applyQuaternion(Q[body]).add(P[body]);
      const tuck = fore ? S.ft : S.bt; A.set(R[2][0] * s * (fore ? S.fx : S.bx), (fore ? .022 : .015) + gy * low, (fore ? S.fz : S.bz) + gz * low); if (tuck > .001) { D.set((fore ? .032 : .056) * s, fore ? -.080 : -.062, fore ? .066 : .078).applyQuaternion(Q[body]).add(P[body]); if (D.y < .022) D.y = .022; A.lerp(D, tuck); }
      if (fore && s < 0 && S.lift > .01) { D.set(-.010, -.022, .140 + .010 * lick).applyQuaternion(Q[4]).add(P[4]); A.lerp(D, S.lift); }
      const yaw = Math.atan2(Q[body].y, Q[body].w) * 2 * tuck, foot = this.v[7]; this.turn(this.q4, yaw, rad(tip * low * .9) + (fore && s < 0 ? S.lift * 1.3 : 0)); this.set(j + (fore ? 2 : 3), A, this.q4, fore ? [R[2][0] * s, R[2][1], R[2][2]] : [HIND[3][0] * s, HIND[3][1], HIND[3][2]]); if (!fore) { this.turn(this.q2, yaw, rad(S.flat + tip * low)); foot.set(0, HIND[2][1] - HIND[3][1], HIND[2][2] - HIND[3][2]).applyQuaternion(this.q2); A.add(foot); }
      const l1 = Math.hypot(R[1][0] - R[0][0], R[1][1] - R[0][1], R[1][2] - R[0][2]), l2 = Math.hypot(R[2][0] - R[1][0], R[2][1] - R[1][1], R[2][2] - R[1][2]), d0 = Math.max(.03, H.distanceTo(A)), d = Math.min(d0, (l1 + l2) * .999), f = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - f * f)), dir = D.subVectors(A, H).normalize(), pole = this.v[0]; pole.set(0, 0, fore ? -1 : 1).applyQuaternion(Q[body]); pole.y += fore ? 0 : .25; pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const knee = this.v[1].copy(H).addScaledVector(dir, f * d0 / d).addScaledVector(pole, h); if (tuck > .01 && knee.y < .034) for (let n = 0; n < 6 && knee.y < .034; n++) { pole.y += .5; pole.addScaledVector(dir, -pole.dot(dir)).normalize(); knee.copy(H).addScaledVector(dir, f * d0 / d).addScaledVector(pole, h); } K.subVectors(knee, H).normalize(); const r0 = this.rest(R, 0, s); this.set(j, H, this.q3.setFromUnitVectors(r0, K), [R[0][0] * s, R[0][1], R[0][2]]); K.subVectors(A, knee).normalize(); const r1 = this.rest(R, 1, s); this.set(j + 1, knee, this.q3.setFromUnitVectors(r1, K), [R[1][0] * s, R[1][1], R[1][2]]); if (!fore) this.set(j + 2, A, this.q2, [R[2][0] * s, R[2][1], R[2][2]]);
    }
  }
  private readonly q2 = new THREE.Quaternion(); private readonly q3 = new THREE.Quaternion(); private readonly q4 = new THREE.Quaternion(); private readonly r = new THREE.Vector3();
  private rest(R: V[], i: number, s: number): THREE.Vector3 { return this.r.set((R[i + 1][0] - R[i][0]) * s, R[i + 1][1] - R[i][1], R[i + 1][2] - R[i][2]).normalize(); }
}
const EU = new THREE.Euler();
