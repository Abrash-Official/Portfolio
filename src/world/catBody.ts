import * as THREE from 'three';
import { MeshBatch, hex } from './MeshBatch';
import type { Look } from './MeshBatch';

/** The cat's joints. Everything here is in its own frame: it faces +z, stands on y = 0, and is measured in metres before scaling. */
const J = { HIPS: 0, MID: 1, CHEST: 2, NECK: 3, HEAD: 4, TAIL: 5, EAR: 10, EYES: 12, LIDS: 13, FORE: 14, HIND: 20 } as const;
export const CAT_BONES = 28;
type V = [number, number, number];
const HIPS: V = [0, .262, -.150], MID: V = [0, .264, -.015], CHEST: V = [0, .262, .115], NECK: V = [0, .312, .195], HEAD: V = [0, .368, .250], TAIL: V = [0, .288, -.236], SEG = .072;
/** Shoulder, elbow, wrist; hip, knee, hock, heel of the paw. x is mirrored for the other side. */
const FORE: V[] = [[.050, .228, .125], [.050, .135, .082], [.050, .022, .135]], HIND: V[] = [[.052, .238, -.160], [.060, .150, -.098], [.056, .082, -.200], [.056, .015, -.172]];

const TAU = Math.PI * 2, rad = (d: number): number => d * Math.PI / 180, clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, t: number): number => a + (b - a) * t, smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ================= the model ================= */
/** One slice through a limb: centre, half width, half height above and below, the way the limb runs (degrees, 0 = forwards, 90 = up), and the two joints it hangs on. */
interface Slice { p: V; w: number; u: number; d: number; a: number; j: number; k?: number; m?: number }

/** A smooth skin over a row of slices, with its ink. */
function skin(b: MeshBatch, rows: Slice[], seg: number, c: string): void {
  const n = rows.length, C = hex(c), at = (i: number, k: number): THREE.Vector3 => { const r = rows[i], t = k / seg * TAU, s = Math.sin(t) * r.w, h = Math.cos(t), v = h * (h > 0 ? r.u : r.d), a = rad(r.a); return new THREE.Vector3(r.p[0] + s, r.p[1] + Math.cos(a) * v, r.p[2] - Math.sin(a) * v); };
  const pts = rows.map((_, i) => Array.from({ length: seg + 1 }, (_, k) => at(i, k))), F = b.fill, H = b.hull, f0 = F.count, h0 = H.count; F.marks.push(F.idx.length); const nor: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k <= seg; k++) {
    const p = pts[i][k], r = rows[i], a = rad(r.a), axis = new THREE.Vector3(0, Math.sin(a), Math.cos(a)), along = pts[Math.min(n - 1, i + 1)][k].clone().sub(pts[Math.max(0, i - 1)][k]), around = pts[i][(k + 1) % seg].clone().sub(pts[i][(k + seg - 1) % seg]), out = p.clone().sub(new THREE.Vector3(...r.p)), q = new THREE.Vector3().crossVectors(around, along);
    if (Math.max(r.w, r.u, r.d) < .008 || q.lengthSq() < 1e-14) q.copy(axis).multiplyScalar(i ? 1 : -1); else if (q.dot(out) < 0) q.negate(); q.normalize(); nor.push(q); const meta = [r.j, 0, Math.round((r.m ?? 0) * 255), r.k ?? 0];
    F.pos.push(p.x, p.y, p.z); F.nor.push(q.x, q.y, q.z); F.col.push(C[0], C[1], C[2], 0); F.lamp.push(.42 + .16 * q.y, 0, 0, 0); F.meta.push(...meta); H.pos.push(p.x, p.y, p.z); H.nor.push(q.x, q.y, q.z); H.meta.push(...meta);
  }
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), tri = (a: number, c0: number, d: number) => { const [A, B, D] = [a, c0, d].map(i => pts[(i / (seg + 1)) | 0][i % (seg + 1)]); e1.subVectors(B, A); e2.subVectors(D, A); const g = e1.cross(e2); if (g.lengthSq() < 1e-16) return; const t = g.dot(nor[a]) + g.dot(nor[c0]) + g.dot(nor[d]) > 0 ? [a, c0, d] : [a, d, c0]; for (const i of t) { F.idx.push(f0 + i); H.idx.push(h0 + i); } };
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, d = a + seg + 1; tri(a, a + 1, d); tri(a + 1, d + 1, d); }
}

export const FUR = '#3b3444';
/** A black cat with white paws, a white bib and a red collar. */
export function buildCat(): MeshBatch {
  const b = new MeshBatch((_x, _y, _z, _nx, ny) => [.42 + .16 * ny, 0, 0, 0]), hull = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', ...o }), flat = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'none', ...o }), WHITE = '#fbf2e2', PINK = '#e8949a';
  const row = (z: number, y: number, w: number, u: number, d: number, j: number, k = j, m = 0, a = 0): Slice => ({ p: [0, y, z], w, u, d, a, j, k, m });
  skin(b, [row(-.262, .284, .003, .003, .003, J.HIPS), row(-.254, .283, .036, .032, .040, J.HIPS), row(-.228, .277, .060, .047, .062, J.HIPS), row(-.180, .269, .074, .056, .076, J.HIPS), row(-.130, .266, .077, .059, .078, J.HIPS, J.MID, .16), row(-.080, .265, .075, .060, .078, J.HIPS, J.MID, .52), row(-.030, .264, .073, .061, .080, J.HIPS, J.MID, .88), row(.015, .263, .072, .062, .083, J.MID, J.CHEST, .14), row(.065, .262, .073, .063, .086, J.MID, J.CHEST, .55), row(.110, .263, .073, .065, .087, J.MID, J.CHEST, .92), row(.150, .270, .069, .067, .084, J.CHEST, J.NECK, .10, 14), row(.184, .290, .065, .066, .074, J.CHEST, J.NECK, .45, 34), row(.212, .318, .059, .060, .062, J.NECK, J.NECK, 0, 46), row(.238, .348, .053, .055, .056, J.NECK, J.HEAD, .5, 48), row(.268, .382, .042, .044, .044, J.HEAD, J.HEAD, 0, 44)], 16, FUR);
  b.withBone(J.CHEST, () => b.ball(.047, .078, .034, 0, .256, .181, hull(WHITE), 0, 10));
  // tail
  skin(b, Array.from({ length: 13 }, (_, i): Slice => { const t = i / 12 * 5, k = Math.min(4, Math.floor(t)), f = t - k, r = i === 12 ? .002 : i === 11 ? .017 : mix(.027, .021, i / 11); return { p: [0, TAIL[1], TAIL[2] + .012 - SEG * t], w: r, u: r, d: r, a: 0, j: f < .5 && k ? J.TAIL + k - 1 : J.TAIL + k, k: f < .5 ? J.TAIL + k : J.TAIL + Math.min(4, k + 1), m: k || f >= .5 ? (f < .5 ? .5 + f : f - .5) : 0 }; }), 9, FUR);
  // legs
  for (const s of [-1, 1]) {
    const f = J.FORE + (s < 0 ? 0 : 3), h = J.HIND + (s < 0 ? 0 : 4), leg = (x: number, y: number, z: number, w: number, u: number, d: number, a: number, j: number, k = j, m = 0): Slice => ({ p: [x * s, y, z], w, u, d, a, j, k, m });
    skin(b, [leg(.043, .275, .122, .004, .004, .004, -90, f), leg(.044, .268, .122, .022, .032, .034, -90, f), leg(.049, .228, .123, .031, .038, .040, -90, f), leg(.050, .180, .106, .026, .029, .031, -100, f), leg(.050, .140, .088, .022, .023, .025, -92, f, f + 1, .5), leg(.050, .095, .100, .019, .019, .020, -70, f + 1), leg(.050, .050, .121, .0175, .0175, .018, -66, f + 1), leg(.050, .022, .133, .016, .016, .016, -70, f + 1), leg(.050, .012, .136, .003, .003, .003, -90, f + 1)], 10, FUR);
    b.withBone(f + 2, () => b.ball(.024, .020, .034, .050 * s, .0195, .148, hull(WHITE), 0, 7));
    skin(b, [leg(.044, .292, -.160, .004, .004, .004, -90, h), leg(.047, .280, -.162, .024, .044, .044, -90, h), leg(.055, .232, -.155, .036, .056, .054, -84, h), leg(.060, .182, -.130, .031, .042, .044, -72, h), leg(.060, .146, -.112, .026, .029, .034, -100, h, h + 1, .5), leg(.058, .114, -.152, .019, .020, .023, -145, h + 1), leg(.056, .084, -.194, .0155, .016, .018, -125, h + 1, h + 2, .5), leg(.056, .050, -.188, .0145, .0145, .016, -72, h + 2), leg(.056, .022, -.176, .0155, .0155, .016, -70, h + 2), leg(.056, .012, -.172, .003, .003, .003, -90, h + 2)], 10, FUR);
    b.withBone(h + 3, () => b.ball(.024, .0185, .036, .056 * s, .0185, -.156, hull(WHITE), 0, 7));
    // ears
    b.withBone(J.EAR + (s < 0 ? 0 : 1), () => { const ear = (k: number, dz: number, c: string, lift = 0) => skin(b, [0, .3, .62, .88, 1].map((t): Slice => { const r = 1 - t * .96; return { p: [s * (.052 + .026 * t + .010 * t * t), .445 + lift + .080 * t * (1 - lift * 6), .298 + dz - .004 * t], w: .043 * r * k, u: .021 * r * k + .001, d: .012 * r * k + .001, a: 90, j: J.EAR + (s < 0 ? 0 : 1) }; }), 10, c); ear(1, 0, FUR); ear(.66, .0068, PINK, .012); });
  }
  // head
  b.withBone(J.HEAD, () => {
    b.ball(.098, .083, .086, 0, .408, .305, hull(FUR), 0, 13); for (const s of [-1, 1]) { b.ball(.046, .036, .046, .050 * s, .386, .322, hull(FUR), 0, 9); b.ball(.0275, .0215, .026, .0195 * s, .3785, .376, hull(WHITE), 0, 8); for (let i = 0; i < 2; i++) b.bar([[.036 * s, .380 - i * .008, .388], [.072 * s, .384 - i * .014, .386], [.108 * s, .378 - i * .022, .372]], .0013, flat('#d9d0e0'), 3, 4); }
    b.ball(.0165, .013, .016, 0, .3615, .371, hull(WHITE), 0, 7); b.ball(.0115, .0085, .008, 0, .3945, .3985, flat(PINK), 0, 6); b.bar([[-.015, .3735, .3985], [-.008, .3695, .402], [0, .3765, .4015], [.008, .3695, .402], [.015, .3735, .3985]], .0017, flat('#4a3a48'), 4, 8);
  });
  b.withBone(J.EYES, () => { for (const s of [-1, 1]) { b.ball(.0235, .0265, .0125, .0435 * s, .418, .3755, flat('#17131c'), 0, 9); b.ball(.0205, .0235, .0125, .0435 * s, .418, .3775, flat('#d8e04a', { top: '#a9c63c', glow: .30 }), 0, 9); b.ball(.0088, .0195, .0070, .0420 * s, .418, .3858, flat('#17131c'), 0, 7); b.ball(.0052, .0056, .0030, .0420 * s + .0065, .4275, .3925, flat('#ffffff', { glow: .9 }), 0, 5); } });
  b.withBone(J.LIDS, () => { for (const s of [-1, 1]) b.bar([[(.0435 - .020) * s, .4175, .3850], [.0435 * s, .4085, .3895], [(.0435 + .019) * s, .4175, .3780]], .0030, flat('#a294b0'), 4, 6); });
  // collar and bell
  { const a = rad(47), up: V = [0, Math.cos(a), -Math.sin(a)]; b.withBone(J.NECK, () => { b.bar(Array.from({ length: 15 }, (_, i) => { const t = i / 14 * TAU, x = Math.sin(t) * .062, v = Math.cos(t) * .063; return [x, .322 + up[1] * v, .214 + up[2] * v]; }), .0085, hull('#d3423a'), 6, 28); b.ball(.0165, .0165, .0165, 0, .271, .270, hull('#f2b93f', { top: '#ffd873' }), 0, 7); }); }
  return b;
}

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
  loaf: { ...STAND, hy: .088, hz: -.140, hp: 2, mp: 4, cp: 6, np: 6, ep: 0, ft: .86, fz: .20, bt: 1, tp: -40, tc: 14, tw: 30, ts: 32, wag: .5 },
  sleep: { ...STAND, hy: .080, hz: -.135, hp: 0, mp: 0, cp: -4, np: -24, ep: -8, hw: 0, mw: 54, cw: 112, nw: 168, ew: 206, ox: -.125, ft: 1, bt: 1, tp: -30, tc: 10, tw: -20, ts: -30, wag: 0, ears: .3, eyes: 0 },
  eat: { ...STAND, hy: .200, hz: -.150, hp: -3, mp: -13, cp: -20, np: -66, ep: -30, fz: .120, fx: 1.15, bz: -.130, bx: 1.2, flat: 22, tp: -16, tc: 8, wag: .4, ears: .12 },
  groom: { ...SIT, cp: 27, np: -14, ep: -30, lift: 1, eyes: .25, wag: .2 },
  stretch: { ...STAND, hy: .284, hz: -.150, hp: -24, mp: -33, cp: -22, np: 22, ep: 18, fz: .262, fx: 1.2, tp: 48, tc: -6, eyes: .1, wag: .2 },
  crouch: { ...STAND, hy: .165, hp: 6, mp: 4, cp: 2, np: -2, ep: 6, fz: .130, bz: -.120, flat: 40, tp: -6, tc: 2, ears: .1 },
  leap: { ...STAND, hp: 4, fz: .235, bz: -.285, flat: -40, tp: 12, tc: 4, ears: .3, wag: 0 },
  duck: { ...STAND, hy: .218, hp: -2, cp: -3, np: -46, ep: -4, ears: .75, flat: 14, tp: -8, tc: 2, wag: 0 },
  rub: { ...STAND, hy: .272, hp: 8, mp: 2, cp: -4, np: 20, ep: 22, tp: 72, tc: -10, eyes: 0, wag: 1.4 },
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
  /** Where to look, relative to straight ahead: sideways and up, in radians. */ readonly look = { yaw: 0, pitch: 0 }; /** licking, lapping or crunching */ busy = 0;
  private readonly S: Shape = { ...POSES.sit }; private ph = 0; private go = 0; private trot = 0; private dash = 0; private readonly lk = { yaw: 0, pitch: 0 }; private t = 0; private blink = 2; private twitch = 3; private tw = 0; private side = 1;
  private readonly q = Array.from({ length: 5 }, () => new THREE.Quaternion()); private readonly p = Array.from({ length: 5 }, () => new THREE.Vector3()); private readonly tailA = new Float32Array(10); private readonly m = new THREE.Matrix4(); private readonly n = new THREE.Matrix4(); private readonly a = new THREE.Quaternion(); private readonly v = Array.from({ length: 9 }, () => new THREE.Vector3());
  private readonly link = [sub(MID, HIPS), sub(CHEST, MID), sub(NECK, CHEST), new THREE.Vector3(0, .040, .040)]; private readonly big = new THREE.Vector3(1.13, 1.13, 1.13);

  /** Take the pose at once, without melting into it. */
  snap(name: PoseName): void { this.pose = name; Object.assign(this.S, POSES[name]); this.tailA.fill(NaN); }
  /** Where a joint is: a turn `q` about the point `at`, which was `rest` when the cat was modelled. */
  private set(i: number, at: THREE.Vector3, q: THREE.Quaternion, rest: V, scale = ONE): void { this.bones[i].copy(this.root).multiply(this.m.compose(at, q, scale)).multiply(this.n.makeTranslation(-rest[0], -rest[1], -rest[2])); }
  private turn(out: THREE.Quaternion, yaw: number, pitch: number, roll = 0): THREE.Quaternion { return out.setFromAxisAngle(Y, yaw).multiply(this.a.setFromAxisAngle(X, -pitch)).multiply(this.a.setFromAxisAngle(Z, roll)); }

  update(dt: number, rate = 7): void {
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
    if (da * go > .01 || S.np < -40) { const y = P[4].y; if (y < .055) P[4].y = .055; } const swell = this.v[0].set(1 + breath * .012, 1 + breath * .016, 1); this.set(J.HIPS, P[0], Q[0], HIPS); this.set(J.MID, P[1], Q[1], MID, swell); this.set(J.CHEST, P[2], Q[2], CHEST, swell); this.set(J.NECK, P[3], Q[3], NECK); this.set(J.HEAD, P[4], Q[4], HEAD, this.big); this.face.copy(this.v[1].set(0, .415, .33).applyMatrix4(this.bones[J.HEAD]));

    this.legs(S, ph, duty, reach, off, low, da);
    // tail: every joint follows the one before a little later
    { const at = this.v[2].set(TAIL[0] - HIPS[0], TAIL[1] - HIPS[1], TAIL[2] - HIPS[2]).applyQuaternion(Q[0]).add(P[0]), A = this.tailA, wag = S.wag * (1 - da * .6); for (let i = 0; i < 5; i++) {
      const tp = rad(S.tp + S.tc * i) + Math.sin(t * 1.3 - i * .7) * .05 * wag, ty = (rad(S.tw + S.ts * i) + rad(S.hw)) * side + Math.sin(t * 2.1 - i * .85) * .075 * (i + .6) * wag + sway * .10 * i, r = e(11 - i * 1.5); if (Number.isNaN(A[i])) { A[i] = tp; A[i + 5] = ty; } A[i] += (tp - A[i]) * r; A[i + 5] += (ty - A[i + 5]) * r;
      const next = at.y + Math.sin(A[i]) * SEG, floor = .021; let p = A[i]; if (next < floor) p = Math.asin(clamp((floor - at.y) / SEG, -1, 1)); const q = this.a.clone().setFromAxisAngle(Y, A[i + 5]).multiply(new THREE.Quaternion().setFromAxisAngle(X, p)); this.set(J.TAIL + i, at, q, [0, TAIL[1], TAIL[2] - SEG * i]); at.add(this.v[3].set(0, 0, -SEG).applyQuaternion(q));
    } }
    // ears, eyes
    this.twitch -= dt; if (this.twitch < 0) { this.twitch = 1.5 + Math.random() * 5; this.tw = Math.random() < .5 ? -1 : 1; } const flick = Math.max(0, .18 - Math.abs(((this.twitch % 5) + 5) % 5 - .2)) * 5; for (const s of [-1, 1]) { const i = s < 0 ? 0 : 1, at = this.v[4].set(.055 * s, .455, .300), piv: V = [at.x, at.y, at.z]; this.bones[J.EAR + i].copy(this.bones[J.HEAD]).multiply(this.m.compose(at, this.a.setFromEuler(EU.set(-S.ears * .95, -s * S.ears * .5, -s * (S.ears * .55 + (this.tw === s ? flick * .35 : 0)))), ONE)).multiply(this.n.makeTranslation(-piv[0], -piv[1], -piv[2])); }
    this.blink -= dt; if (this.blink < -.16) this.blink = 1.6 + Math.random() * 4.5; const shut = this.blink < 0 ? Math.sin(-this.blink / .16 * Math.PI) : 0, open = clamp(S.eyes, 0, 1) * (1 - shut), lid = 1 - smooth(.12, .3, open);
    this.bones[J.EYES].copy(this.bones[J.HEAD]).multiply(this.m.makeTranslation(0, .4155, 0)).multiply(this.n.makeScale(1, Math.max(.001, open), 1)).multiply(this.m.makeTranslation(0, -.4155, 0)); if (open < .1) this.bones[J.EYES].multiply(this.m.makeTranslation(0, 0, -.05));
    this.bones[J.LIDS].copy(this.bones[J.HEAD]).multiply(this.m.makeTranslation(0, .413, .383 - .05 * (1 - lid))).multiply(this.n.makeScale(1, Math.max(.001, lid), 1)).multiply(this.m.makeTranslation(0, -.413, -.383));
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
      const tuck = fore ? S.ft : S.bt; A.set(R[2][0] * s * (fore ? S.fx : S.bx), (fore ? .022 : .015) + gy * low, (fore ? S.fz : S.bz) + gz * low); if (tuck > .001) { D.set((fore ? .040 : .048) * s, fore ? -.052 : -.058, fore ? .130 : .022).applyQuaternion(Q[body]).add(P[body]); if (D.y < .022) D.y = .022; A.lerp(D, tuck); }
      if (fore && s < 0 && S.lift > .01) { D.set(-.012, -.018, .168 + .012 * lick).applyQuaternion(Q[4]).add(P[4]); A.lerp(D, S.lift); }
      const yaw = Math.atan2(Q[body].y, Q[body].w) * 2 * tuck, foot = this.v[7]; this.turn(this.q4, yaw, rad(tip * low * .9) + (fore && s < 0 ? S.lift * 1.3 : 0)); this.set(j + (fore ? 2 : 3), A, this.q4, fore ? [R[2][0] * s, R[2][1], R[2][2]] : [HIND[3][0] * s, HIND[3][1], HIND[3][2]]); if (!fore) { this.turn(this.q2, yaw, rad(S.flat + tip * low)); foot.set(0, HIND[2][1] - HIND[3][1], HIND[2][2] - HIND[3][2]).applyQuaternion(this.q2); A.add(foot); }
      const l1 = Math.hypot(R[1][0] - R[0][0], R[1][1] - R[0][1], R[1][2] - R[0][2]), l2 = Math.hypot(R[2][0] - R[1][0], R[2][1] - R[1][1], R[2][2] - R[1][2]), d0 = Math.max(.03, H.distanceTo(A)), d = Math.min(d0, (l1 + l2) * .999), f = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - f * f)), dir = D.subVectors(A, H).normalize(), pole = this.v[0]; pole.set(0, 0, fore ? -1 : 1).applyQuaternion(Q[body]); pole.y += fore ? 0 : .25; pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const knee = this.v[1].copy(H).addScaledVector(dir, f * d0 / d).addScaledVector(pole, h); K.subVectors(knee, H).normalize(); const r0 = this.rest(R, 0, s); this.set(j, H, this.q3.setFromUnitVectors(r0, K), [R[0][0] * s, R[0][1], R[0][2]]); K.subVectors(A, knee).normalize(); const r1 = this.rest(R, 1, s); this.set(j + 1, knee, this.q3.setFromUnitVectors(r1, K), [R[1][0] * s, R[1][1], R[1][2]]); if (!fore) this.set(j + 2, A, this.q2, [R[2][0] * s, R[2][1], R[2][2]]);
    }
  }
  private readonly q2 = new THREE.Quaternion(); private readonly q3 = new THREE.Quaternion(); private readonly q4 = new THREE.Quaternion(); private readonly r = new THREE.Vector3();
  private rest(R: V[], i: number, s: number): THREE.Vector3 { return this.r.set((R[i + 1][0] - R[i][0]) * s, R[i + 1][1] - R[i][1], R[i + 1][2] - R[i][2]).normalize(); }
}
const EU = new THREE.Euler();
