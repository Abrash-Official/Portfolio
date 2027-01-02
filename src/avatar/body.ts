import * as THREE from 'three';
import { quick, V, rgb, TAU, rad, clamp, mix, smooth, spow, run, curve, profile, power, ring, frontZ, inside, grid, tube, pen, spline, merge, fillAttr, bucket } from './geo';
import { HAND_MARK } from './grasp';
import { unpackHand } from './handData';
import type { Vec3, Fn1, Pts, Piece, Profile } from './geo';

/* Every shape of the figure, built in code. Units: 1 unit = 100 px of the original drawing.
   The chin is at (0,0,0), +x is image right, +z comes towards you. */

export const PAL = {
  ink: '#1a110a',
  skin: '#bd7638', skinLit: '#ee9936', skinTint: '#d5bca6', ear: '#c07c42', earLit: '#e8973f', earIn: '#b06a36', earBowl: '#bd7d47',
  hair: '#271c12', hairLit: '#6b4020', brow: '#22180e',
  sclera: '#c2a87f', scleraShade: '#a58b63', iris: '#1d160d', glint: '#d9c9a3',
  mouth: '#2c130b', tongue: '#b05c39', blush: '#954d1d',
  blue: '#285f88', blueV: '#204862', blueH: '#1d3c50', blueX: '#192c35', shirtLit: '#c39a80',
  jacket: '#2a211a', jacketLit: '#6a4024', jacketIn: '#3a251a', orange: '#b2431b',
  tee: '#3a3a3f', teeLit: '#6b584c', pants: '#2d2a27', pantsLit: '#5a4632', pantsShade: '#a39a9c', shoe: '#e8dfcf', shoeLit: '#fff1d2', shoeShade: '#aaa0a8', sole: '#d8cdbb',
};

export const HIP = V(0, -8.5, -.3), PIVOT = V(0, .45, -.62), LIFT = -.05;   // where the torso and the head turn
export const FLOOR = -20.4, FEET = { x: 1.80, z: -.14, turn: rad(17) };      // where he stands
export const DRAG = { x: .22, z: .16 };                                      // how far the laces may be dragged

export interface ToonDef { base: string; lit?: string; shade?: string; rim?: number; cast?: number; thick?: number; fold?: number; plaid?: boolean; rib?: boolean; body?: boolean }
interface LipRow { y: number; list: number[][] }

/** Weight of each view-dependent pen line, by the angle (degrees) between his face and the camera. Index 0 is unused. */
export type ViewWeight = (angle: number) => number;

let sliceStart = 0;
/** Gives the browser a chance to paint the loading bar, but only once a frame's worth of work has been done. */
const yieldFrame = async (): Promise<void> => { if (performance.now() - sliceStart < 24) return; await new Promise(r => setTimeout(r, 0)); sliceStart = performance.now(); };

export async function buildBody(onProgress: (f: number) => void) {
  sliceStart = performance.now();
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rr = (a: number, b: number) => a + (b - a) * rnd();
  const toHead = <T extends THREE.BufferGeometry>(g: T): T => { g.translate(-PIVOT.x, -PIVOT.y, -PIVOT.z); return g; };

  const HAND = unpackHand(); let skinM = -1;

  /* ---------- how loosely each piece hangs, and which joints move it ---------- */
  type Flex = ((p: Vec3) => number[]) & { limb?: (p: Vec3, i: number) => number[] };
  const hang = (a: number, b: number, y: number, k = 1) => Math.pow(smooth(0, 1, (a - y) / (a - b)), k);
  const armBones = (s: number) => (p: Vec3) => [smooth(-1.35, -3.1, p.y), smooth(-3.95, -5.75, p.y), 0, s > 0 ? 1 : 0];
  const fixed = () => [0, 0, 0, 1];
  let jkEdgeX: Fn1 = () => 0;
  const FLEX: Record<string, Flex> = {
    still: () => [0, 0, 0],
    shirt: p => [0, .60 * hang(-2.5, -9, p.y, 1.4), .22 * hang(-7.2, -9, p.y)],
    collar: p => [0, 0, Math.exp(-(Math.pow(p.x - 1.56, 2) + Math.pow(p.y + 1.62, 2) + Math.pow(p.z - 1.05, 2)) / .42)],
    sleeve: p => [0, .45 * hang(-1.6, -4.6, p.y) * (1 - .6 * hang(-6.4, -8.4, p.y)), 0],
    jacket: p => [hang(-.8, -9, p.y, 1.2) + .28 * hang(-2, -6, p.y) * Math.exp(-Math.pow((p.z > 0 ? p.x - jkEdgeX(p.y) : p.x + .1) / .5, 2)), 0, 0],
    jacketArm: p => [.75 * hang(-1.1, -6, p.y), 0, 0],
    loose: p => [1.7 * hang(-1.7, -7.8, p.y, 1.1), 0, 0],
    hood: p => [0, .08 + .40 * hang(.1, -1.6, p.y), 0],
    pouch: p => [0, .08 + 1.05 * hang(-.3, -2.2, p.y), 0],
  };
  FLEX.sleeve.limb = armBones(1); FLEX.jacketArm.limb = armBones(-1);
  let fabric: Flex = FLEX.still;
  const bones = (g: THREE.BufferGeometry, fn: (p: Vec3, i: number) => number[]) => {
    const q = g.attributes.position as THREE.BufferAttribute, A = new Float32Array(q.count * 4), p = V();
    for (let i = 0; i < q.count; i++) A.set(fn(p.fromBufferAttribute(q, i), i), i * 4);
    g.setAttribute('aLimb', new THREE.BufferAttribute(A, 4)); return g;
  };
  const flex = (g: THREE.BufferGeometry, kind: Flex, limb: (p: Vec3, i: number) => number[] = kind.limb ?? fixed) => {
    const q = g.attributes.position as THREE.BufferAttribute, A = new Float32Array(q.count * 3), p = V();
    for (let i = 0; i < q.count; i++) A.set(kind(p.fromBufferAttribute(q, i)), i * 3);
    g.setAttribute('aFlex', new THREE.BufferAttribute(A, 3)); return g.attributes.aLimb ? g : bones(g, limb);
  };
  // shoulder, elbow, wrist, knuckles (jacket arm, shirt arm); hip, knee, ankle, ball of the foot (legs)
  const JOINT: Vec3[] = [[-2.35, -1.50, -.42], [-3.29, -4.85, -.30], [-2.98, -8.10, .40], [0, 0, 0], [2.30, -1.55, -.42], [2.80, -4.85, -.35], [2.67, -8.48, .50], [0, 0, 0],
    ...[-1, 1].flatMap(s => [[1.18 * s, -9.55, -.15], [1.47 * s, -14.10, -.14], [1.77 * s, -19.20, -.42], [0, 0, 0]])].map(q => V(q[0], q[1], q[2]));
  const TIP: Vec3[] = []; /** each hand at rest: where it begins, towards its thumb, along the fingers, and out of its back */ const PALM: { at: Vec3; f: Vec3; d: Vec3; o: Vec3 }[] = [];

  /* ---------- collectors: everything ends up in a dozen draw calls ---------- */
  const bodyMats: ToonDef[] = [], mat = (m: ToonDef) => bodyMats.push(m) - 1;
  const bodyParts: Piece[] = [], inkParts: THREE.BufferGeometry[] = [], headPaint: THREE.BufferGeometry[] = [];
  const cloth_ = (geo: THREE.BufferGeometry, m: number, o: { line?: boolean; cast?: boolean } = {}) => {
    if (!geo.attributes.aFlex) flex(geo, fabric); fillAttr(geo, 'aMat', [m]); bodyParts.push({ geo, ...o });
  };
  const colour = (hex: string) => rgb(hex).toArray();
  const paintOn = (geo: THREE.BufferGeometry, hex: string, isPen = 0) => { if (!geo.attributes.aFlex) flex(geo, fabric); fillAttr(geo, 'aCol', colour(hex)); fillAttr(geo, 'aPen', [isPen]); inkParts.push(geo); };
  const chestPen = (pts: Vec3[], w?: number, o?: { taper?: number; bold?: number; nv?: number }) => paintOn(pen(pts, w, o), PAL.ink, 1);
  const onHead = (geo: THREE.BufferGeometry, hex: string, lift: number, set = 0, grow = 0, brow = 0, isPen = 1) => {
    fillAttr(geo, 'aCol', colour(hex)); fillAttr(geo, 'aPen', [isPen]); fillAttr(geo, 'aPaint', [lift, set, grow, brow]); headPaint.push(toHead(geo));
  };
  const views: ViewWeight[] = [() => 1];
  const viewPen = (list: THREE.BufferGeometry[], weight: ViewWeight, grow = false) => { const id = views.push(weight) - 1; for (const g of list) onHead(g, PAL.ink, .045, id, grow ? 1 : 0); };

  /* ================= HEAD ================= */
  const roundness = curve([[0, 1.7], [.15, 1.85], [.3, 2.02], [.6, 2.55], [.8, 2.75], [1.0, 2.72], [1.4, 2.42], [1.8, 2.42], [2.3, 2.5], [3.2, 2.35], [4.1, 2.0]]);
  const face = profile([
    [-.02, .03, .42, .28, .36], [.00, .115, .52, .27, .37], [.05, .23, .69, .20, .27], [.10, .325, .76, .09, .15], [.20, .46, .82, -.08, -.06], [.30, .58, .85, -.24, -.22],
    [.40, .695, .855, -.37, -.35], [.50, .805, .845, -.47, -.45], [.60, .90, .84, -.545, -.52], [.70, .97, .845, -.74, -.56], [.80, 1.015, .86, -.92, -.58], [1.00, 1.065, .93, -1.20, -.59],
    [1.20, 1.105, .985, -1.32, -.58], [1.50, 1.16, .995, -1.55, -.56], [1.90, 1.205, 1.00, -1.86, -.53], [2.35, 1.245, 1.055, -2.10, -.54], [2.80, 1.25, 1.02, -2.10, -.54],
    [3.30, 1.19, .82, -1.95, -.54], [3.70, 1.00, .46, -1.60, -.54], [4.00, .68, .03, -1.12, -.53], [4.14, .34, -.24, -.82, -.53], [4.18, .03, -.50, -.56, -.53]], roundness);
  const mUp = curve([[-.41, .80], [-.32, .77], [-.07, .745], [.18, .76], [.38, .805], [.50, .87]]);
  const mLo = curve([[-.41, .80], [-.37, .725], [-.28, .66], [-.08, .612], [.17, .605], [.36, .655], [.46, .74], [.50, .87]]);
  const mouthX = (u: number) => mix(-.41, .50, u), mouthY = (u: number, v: number, o: number) => { const a = mouthX(u), up = mUp(a) + .03 * (o - 1) * Math.pow(Math.abs(u - .5) * 2, 2); return up - (mUp(a) - mLo(a)) * o * v; };
  let mouthNow = 1;
  const noseH = curve([[.92, 0], [.98, .035], [1.04, .105], [1.10, .20], [1.15, .272], [1.20, .308], [1.25, .312], [1.32, .283], [1.44, .200], [1.58, .115], [1.75, .040], [1.92, .008], [2.05, 0]]);
  const noseW = curve([[.96, .20], [1.13, .185], [1.35, .14], [1.7, .12], [2.25, .16]]);
  const relief = (x: number, y: number, o = mouthNow) => {   // everything that sticks out of, or sinks into, the smooth head
    const g = (cx: number, cy: number, sx: number, sy: number) => Math.exp(-Math.pow((x - cx) / sx, 2) - Math.pow((y - cy) / sy, 2)), low = .745 - .137 * o;
    return noseH(y) * Math.exp(-Math.pow(Math.abs(x) / noseW(y), 2.2))
      + .03 * (g(.17, 1.08, .09, .07) + g(-.17, 1.08, .09, .07)) - .06 * (g(.60, 1.82, .42, .34) + g(-.60, 1.82, .42, .34))
      + .03 * (g(.82, 1.25, .34, .24) + g(-.82, 1.25, .34, .24)) - .07 * (g(.49, .82, .14, .12) + g(-.44, .80, .14, .12))
      + .16 * g(0, .80, .32, .27) + .036 * g(0, .84, .32, .06) + .034 * g(0, low - .055, .28, .065)
      - .05 * Math.exp(-Math.pow(x / .36, 2)) * smooth(low - .01, low + .05, y) * (1 - smooth(.70, .77, y))
      - .022 * g(0, low - .19, .34, .09) + .02 * g(0, .20, .26, .13);
  };
  const eyePlane = (x: number) => .645 - .50 * (Math.abs(x) - .64), eyeHole = (x: number, y: number) => { const dx = Math.abs(x) - .64, d = Math.hypot(dx / .50, (y - 1.84) / .38); return 1 - smooth(.60, mix(1.25, 1.10, smooth(0, .3, dx)), d); };
  const settle = (x: number, y: number, z: number) => mix(z, eyePlane(x), eyeHole(x, y));
  const faceZ = (x: number, y: number) => settle(x, y, frontZ(face, x, y) + relief(x, y));
  const onFace = (x: number, y: number, d = 0) => V(x, y, faceZ(x, y) + d);

  const NU = 64, NVS = 64, skullAt = (u: number, v: number) => {   // rows gather at the lips and nose, columns at the middle of the face
    const y = v < .62 ? mix(face.lo, 1.35, Math.pow(v / .62, 1.15)) : mix(1.35, face.hi, Math.sin(Math.PI / 2 * (v - .62) / .38)), a = u * TAU - .62 * Math.sin(u * TAU);
    const S = Math.sin(a), C = Math.cos(a), n = power(face, y), c = face.c(y), X = Math.pow(Math.abs(S), .92);
    return V(face.w(y) * Math.sign(S) * X, y, C > 0 ? c + (face.f(y) - c) * Math.pow(Math.max(0, 1 - Math.pow(X, n)), 1 / n) : c - (c - face.b(y)) * Math.pow(-C, .98));
  };
  const skull = grid(NU, NVS, (u, v) => ({ p: skullAt(u, v) }), { closed: true });
  const lipRows = new Map<number, LipRow>(), G2 = (v: number, c: number, w: number) => Math.exp(-Math.pow((v - c) / w, 2));
  { // keep the smooth shading normals, then push the features out: flat Ghibli shading, real profile
    const p = skull.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = face.c(y); if (z <= c) { p.setZ(i, z - PIVOT.z); continue; }
      const k = smooth(0, .35, (z - c) / (face.f(y) - c)), q = mix(z + relief(x, y) * k, eyePlane(x), eyeHole(x, y) * k) - PIVOT.z; p.setZ(i, q);
      if (y < .85 && Math.abs(x) < .75) { const row = Math.floor(i / (NU + 1)); if (!lipRows.has(row)) lipRows.set(row, { y, list: [] }); lipRows.get(row)!.list.push([i, q, k * .034 * G2(x, 0, .28), k * .05 * G2(x, 0, .36), k * .022 * G2(x, 0, .34)]); }
    }
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - PIVOT.y);
  }
  const lipA = (y: number, o: number) => G2(y, .745 - .137 * o - .055, .065), lipB = (y: number, o: number) => { const low = .745 - .137 * o; return smooth(low - .01, low + .05, y) * (1 - smooth(.70, .77, y)); }, lipC = (y: number, o: number) => G2(y, .745 - .137 * o - .19, .09);
  const lipList = [...lipRows.values()], lipCount = (NU + 1) * 3 * (Math.max(...lipRows.keys()) + 1);
  /** While he laughs only the lower lip, the opening and the dip below it move, so only those rows are updated. */
  const sculpt = (o: number) => {
    const p = skull.attributes.position as THREE.BufferAttribute;
    for (const { y, list } of lipList) { const a = lipA(y, o) - lipA(y, 1), b = lipB(y, o) - lipB(y, 1), c = lipC(y, o) - lipC(y, 1); for (const q of list) p.setZ(q[0], q[1] + a * q[2] - b * q[3] - c * q[4]); }
    p.clearUpdateRanges(); p.addUpdateRange(0, lipCount); p.needsUpdate = true;
  };

  const neckR = curve([[-1.9, .80], [-1.45, .98], [-1.15, 1.07], [-.9, 1.01], [-.6, .90], [-.3, .82], [0, .79], [.3, .785], [1.1, .785]]);
  const neck = tube([V(.10, -1.9, -.72), V(.10, -1.0, -.68), V(.10, -.2, -.66), V(.10, .55, -.65), V(.10, 1.1, -.65)],
    t => { const r = neckR(mix(-1.9, 1.1, t)); return [r, r * .86]; }, { nu: 20, nv: 14, n0: V(0, 0, -1) });

  /* --- ears --- */
  const earOut = [[1.10, 1.09], [1.13, .985], [1.21, .965], [1.31, 1.02], [1.42, 1.14], [1.52, 1.30], [1.61, 1.50], [1.645, 1.66], [1.635, 1.82], [1.585, 1.935], [1.50, 1.985], [1.40, 1.965], [1.30, 1.86], [1.20, 1.68], [1.12, 1.45], [1.09, 1.25]];
  const foldA = [[1.525, 1.74], [1.51, 1.81], [1.465, 1.85], [1.41, 1.835], [1.34, 1.74], [1.29, 1.645], [1.255, 1.56], [1.245, 1.45], [1.205, 1.355], [1.16, 1.29]];
  const foldB = [[1.30, 1.665], [1.35, 1.695], [1.385, 1.66], [1.395, 1.56], [1.385, 1.43], [1.32, 1.32], [1.245, 1.245]];
  const bowlA = [[1.30, 1.655], [1.275, 1.60], [1.25, 1.54], [1.245, 1.45], [1.215, 1.375], [1.18, 1.30], [1.20, 1.225]];
  const dipOut = [[1.33, 1.72], [1.40, 1.825], [1.475, 1.84], [1.53, 1.73], [1.52, 1.58], [1.455, 1.43], [1.33, 1.29]];
  const EC = [1.37, 1.48], earLoop = new THREE.CatmullRomCurve3(earOut.map(p => V(p[0], p[1], 0)), true, 'centripetal').getPoints(96).map(p => [Math.atan2(p.y - EC[1], p.x - EC[0]), Math.hypot(p.x - EC[0], p.y - EC[1])]).sort((a, b) => a[0] - b[0]);
  const earR = (ph: number) => {
    const phi = Math.atan2(Math.sin(ph), Math.cos(ph)); let i = 0; while (i < earLoop.length && earLoop[i][0] < phi) i++;
    const a = earLoop[(i - 1 + earLoop.length) % earLoop.length], b = earLoop[i % earLoop.length], d = b[0] - a[0]; return d > 0 && d < 1 ? mix(a[1], b[1], (phi - a[0]) / d) : a[1];
  };
  const earMats: ToonDef[] = [
    { base: PAL.ear, lit: PAL.skinLit, shade: PAL.skinTint, rim: .50, cast: .35 },
    { base: PAL.earLit, lit: PAL.skinLit, shade: PAL.skinTint, rim: .46, cast: .35 }];
  const earGeo: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const place = (x: number, y: number, h: number) => { const u = x - 1.10 - (y - 1.2) * .30; return V(s * (1.085 + (x - 1.06) * 1.14 + .62 * h), y + (x - 1.06) * .03, -.61 - 1.10 * u - .08 * (y - 1.5) + .78 * h); };
    const lift = (rho: number) => .075 * smooth(.50, .84, rho) * Math.sqrt(Math.max(0, 1 - Math.pow(rho, 7))) - .045 * (1 - smooth(.15, .7, rho));
    const onEar = (x: number, y: number, d = 0) => { const dx = x - EC[0], dy = y - EC[1]; return place(x, y, lift(Math.min(1, Math.hypot(dx, dy) / earR(Math.atan2(dy, dx)))) + d); };
    earGeo.push(fillAttr(toHead(grid(24, 12, (u, v) => { const phi = u * TAU, back = v > .5, rho = back ? 2 - 2 * v : 2 * v, r = earR(phi) * rho; return { p: place(EC[0] + Math.cos(phi) * r, EC[1] + Math.sin(phi) * r, back ? -.17 * Math.sqrt(Math.max(0, 1 - rho * rho)) : lift(rho)) }; }, { closed: true })), 'aMat', [s > 0 ? 1 : 0]));
    const line2 = (pts: Pts) => new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), false, 'centripetal');
    const fill = (a: Pts, b: Pts, hex: string, d: number) => { const A = line2(a), B = line2(b); onHead(grid(12, 3, (u, v) => { const p = A.getPoint(u).lerp(B.getPoint(u), v); return { p: onEar(p.x, p.y, d) }; }, { out: V(.62 * s, 0, .78) }), hex, .016, 0, 0, 0, 0); };
    fill(foldB, dipOut, PAL.earIn, .008); fill(bowlA, foldB, PAL.earBowl, .010);
    for (const f of [foldA, foldB]) onHead(pen(line2(f).getPoints(14).map(p => onEar(p.x, p.y, .012)), .0145, { taper: .5 }), PAL.ink, .024);
  }

  /* --- eyes: drawn by a small shader so gaze, blink and smile stay razor sharp --- */
  const eyes = merge([-1, 1].map(s => {
    const cx = .64 * s, cy = 1.82 + .012 * s, hw = .46, hh = .40;
    return fillAttr(toHead(grid(12, 10, (u, v) => { const x = cx + (u * 2 - 1) * hw, y = cy + (v * 2 - 1) * hh; return { p: onFace(x, y, .012), u: (u * 2 - 1) * hw, v: (v * 2 - 1) * hh }; }, { out: V(0, 0, 1) })), 'aSide', [s]);
  }));

  /* --- eyebrows --- */
  const bTop = curve([[0, 2.24], [.05, 2.33], [.12, 2.385], [.35, 2.425], [.62, 2.40], [.82, 2.32], [.95, 2.20], [1, 2.11]]);
  const bLow = curve([[0, 2.19], [.12, 2.205], [.35, 2.235], [.62, 2.215], [.82, 2.16], [1, 2.085]]);
  for (const s of [-1, 1]) {
    const g = grid(16, 4, (u, v) => { const x = s * mix(.215, 1.10, u), y = mix(bLow(u), bTop(u) - .012, v) + (s > 0 ? .075 * smooth(.45, 1, u) : 0); return { p: onFace(x, y, .012 + .04 * Math.sin(Math.PI * v) * Math.sin(Math.PI * clamp(u, .04, .96))) }; }, { out: V(0, 0, 1) });
    g.translate(0, s > 0 ? .045 : -.01, 0); onHead(g, PAL.brow, .06, 0, 0, 1, 0);
  }

  /* --- pen lines on the face: animators redraw a face for each angle, so each set fades with the head's angle --- */
  const fp = (pts: Pts, w?: number, o?: { taper?: number; bold?: number; nv?: number }) => pen(pts.map(p => onFace(p[0], p[1], .004)), w, o);
  const between = (a: number, b: number, c: number, d: number): ViewWeight => A => smooth(a, b, A) * (1 - smooth(c, d, A));
  const bridge = (s: number) => fp([[s * .085, 1.045], [s * .15, 1.10], [s * .195, 1.165], [s * .165, 1.25], [s * .115, 1.38], [s * .085, 1.50]], .0135, { bold: .14, taper: .5 });
  viewPen([bridge(-1)], between(-62, -44, 2, 22), true);
  viewPen([bridge(1)], between(6, 28, 46, 64), true);
  viewPen([fp([[-.215, 2.06], [-.155, 1.93], [-.125, 1.74]], .012)], between(-62, -44, 2, 18));
  viewPen([fp([[.215, 2.06], [.155, 1.93], [.125, 1.74]], .011)], between(12, 30, 46, 64));
  viewPen([fp([[.055, 1.045], [.07, 1.10], [.115, 1.135], [.165, 1.135]], .012)], between(-45, -15, 4, 22));
  viewPen([fp([[.115, 2.24], [.125, 2.33], [.165, 2.40]], .009)], between(-40, -10, 40, 70));
  viewPen([fp([[-.06, .455], [.03, .437], [.12, .437], [.20, .46]], .012)], between(-75, -50, 50, 75));
  for (const s of [-1, 1]) viewPen([fp([[s * .10, 1.05], [s * .14, 1.075], [s * .175, 1.12], [s * .185, 1.16]], .0115, { taper: .7 })], A => smooth(8, 26, -s * A));
  { const side = (s: number) => run(6, t => { const y = mix(.13, .03, t); return V(s * face.w(y) * .995, y - .012, face.c(y) - .01); });
    viewPen([pen([...side(-1), V(0, -.028, .46), ...side(1).reverse()], .0145, { taper: .8, nv: 40 })], between(-60, -30, 30, 60)); }
  const jaw = toHead(merge([-1, 1].map(s => pen(run(16, t => { const y = mix(.98, .02, t); return V(s * face.w(y) * .995, y - .012, face.c(y) - .01); }), .001, { taper: 0, nv: 44 }))));
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) {   // hatching on the cheeks
    const k = (i % 8) / 7 * 2 - 1, x = s * .785 + k * .19 + rr(-.012, .012), y = (s > 0 ? 1.425 : 1.365) + k * .03 + (i > 7 ? -.055 : .03) + rr(-.02, .02), l = rr(.07, .13) * (1 - .35 * k * k);
    onHead(pen([onFace(x - .030, y - l / 2, .002), onFace(x + .002, y, .003), onFace(x + .040, y + l / 2, .002)], rr(.0055, .0082), { nv: 9, taper: .6 }), PAL.blush, .03, 0, 0, 0, .4);
  }

  /* --- mouth: a small set of shapes, each built once and then reused --- */
  const mouthFrames = new Map<number, THREE.BufferGeometry>();
  const mouthAt = (o: number): THREE.BufferGeometry => {
    const key = Math.round(o * 20), have = mouthFrames.get(key); if (have) return have;
    const q0 = key / 20; mouthNow = q0;
    const strip = (a: number, b: number, t: number, bt: number, d: number) => grid(16, 4, (u, v) => { const q = mix(a, b, u), k = Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), .35); return { p: onFace(mouthX(q), mouthY(q, mix(mix(.5, t, k), mix(.5, bt, k), v), q0), d) }; }, { out: V(0, 0, 1) });
    const edge = (v: number) => run(12, u => onFace(mouthX(u), mouthY(u, v, q0), .012));
    const tint = (g: THREE.BufferGeometry, hex: string, lift: number, p = 0) => fillAttr(fillAttr(fillAttr(g, 'aCol', colour(hex)), 'aPen', [p]), 'aPaint', [lift, 0, 0, 0]);
    const list = [tint(strip(0, 1, 0, 1, .006), PAL.mouth, .045), tint(strip(.085, .86, .14, 1, .010), PAL.tongue, .050)];
    if (q0 > 1.35) list.push(tint(strip(.11, .88, .0, .30, .011), '#e8d3ac', .055));
    list.push(tint(pen(edge(0), .0155, { taper: .35 }), PAL.ink, .060, 1), tint(pen(edge(1), .0135, { taper: .35 }), PAL.ink, .060, 1));
    const g = toHead(merge(list)); mouthFrames.set(key, g); mouthNow = 1; return g;
  };
  onProgress(.2); await yieldFrame();

  /* ================= HAIR: a base cap plus about 100 tapered locks ================= */
  const HC = V(0, 2.74, -.50), HR = V(1.74, 1.60, 2.14), locks: THREE.BufferGeometry[] = [];
  const onHair = (az: number, el: number, k = 1) => V(HC.x + HR.x * k * Math.sin(az) * Math.cos(el), HC.y + HR.y * k * Math.sin(el), HC.z + HR.z * k * Math.cos(az) * Math.cos(el));
  interface LockOpts { nv?: number; seed?: number; thick?: number; point?: number; ink?: number; give?: number }
  const lock = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, width: number, o: LockOpts = {}) => {
    const cv = new THREE.CubicBezierCurve3(a, b, c, d), nu = 6, nv = o.nv ?? 10, sd = o.seed ?? rnd(), th = o.thick ?? .36, P: Vec3[] = [], S: Vec3[] = [], O: Vec3[] = [];
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, p = cv.getPoint(t), tan = cv.getTangent(t), n = p.clone().sub(HC).divide(HR).divide(HR);
      n.addScaledVector(tan, -n.dot(tan)).normalize(); if (j) n.lerp(O[j - 1], .5).normalize(); P.push(p); O.push(n); S.push(V().crossVectors(tan, n).normalize());
    }
    const w = (t: number) => width * .5 * Math.pow(Math.max(0, 1 - Math.pow(t, o.point ?? 1.8)), 1.2) * mix(.72, 1, smooth(0, .35, t));
    const g = grid(nu, nv, (_u, v, i, j) => { const x = (i % nu) / nu * TAU, r = w(v) + .0015; return { p: P[j].clone().addScaledVector(S[j], Math.cos(x) * r).addScaledVector(O[j], Math.sin(x) * r * th) }; }, { closed: true });
    const A: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) A.push(Math.cos((i % nu) / nu * TAU), j / nv, sd, o.ink ?? .55);
    g.setAttribute('aLock', new THREE.Float32BufferAttribute(A, 4)); fillAttr(g, 'aGive', [o.give ?? 1]); locks.push(g);
  };
  locks.push(fillAttr(fillAttr(grid(36, 24, (u, v) => {
    const az = u * TAU, el = mix(-1.1, Math.PI / 2, v), front = .5 + .5 * Math.cos(az), side = Math.abs(Math.sin(az)), limit = mix(-.96, .42, Math.pow(front, 1.4)) + .10 * side;
    return { p: onHair(az, el, mix(.62, .985, smooth(limit - .08, limit + .12, el))) };
  }, { closed: true }), 'aLock', [.5, 0, .5, 0]), 'aGive', [0]));
  type LockDef = [number[], number[], number[], number[], number];
  const vv = (p: number[]) => V(p[0], p[1], p[2]);
  const L = (l: LockDef, thick?: number, point?: number, ink?: number, give?: number) => lock(vv(l[0]), vv(l[1]), vv(l[2]), vv(l[3]), l[4], { thick, point, ink, give });
  ([[[-.55, 4.02, .20], [-1.55, 4.05, .40], [-2.02, 2.95, .25], [-2.30, 3.38, .10], 1.05],
    [[-.35, 4.16, .00], [-1.25, 4.42, .15], [-1.72, 3.45, .05], [-1.98, 3.98, -.10], 1.00],
    [[-.10, 4.20, -.2], [-.95, 4.56, .0], [-1.45, 3.80, -.1], [-1.80, 4.28, -.2], .90],
    [[.20, 4.10, -.2], [-.55, 4.72, -.1], [-1.02, 4.05, -.1], [-1.14, 4.66, -.2], .90],
    [[.62, 4.00, .25], [.30, 4.72, .40], [-.22, 4.72, .40], [-.70, 4.42, .40], .74],
    [[.60, 4.00, .0], [.82, 4.42, .1], [.70, 4.72, .1], [.16, 4.94, .05], .66],
    [[.45, 4.05, -.2], [.72, 4.32, -.1], [.90, 4.36, -.1], [.82, 4.68, -.15], .46],
    [[.60, 4.00, -.1], [.90, 4.22, .0], [1.08, 4.22, .0], [1.06, 4.46, -.05], .42],
    [[.30, 4.10, .10], [1.10, 4.42, .2], [1.62, 3.72, .1], [1.46, 4.30, .0], .86],
    [[.55, 3.98, .30], [1.35, 4.12, .35], [1.90, 3.80, .15], [2.02, 3.22, .05], .90],
    [[.80, 3.70, .20], [1.65, 3.60, .35], [1.90, 2.72, .20], [2.24, 2.96, .0], .95],
    [[1.00, 3.30, .10], [1.80, 3.15, .25], [1.95, 2.70, .10], [1.96, 2.14, -.05], .85],
    [[1.10, 3.05, .30], [1.72, 2.85, .42], [1.74, 2.40, .30], [1.60, 1.92, .18], .74],
    [[-.95, 3.40, .15], [-1.82, 3.25, .30], [-2.02, 2.72, .15], [-2.06, 2.28, .0], .90],
    [[-1.05, 3.10, .30], [-1.76, 2.90, .42], [-1.80, 2.45, .30], [-1.70, 1.92, .18], .80],
    [[1.10, 1.90, -.9], [1.28, 1.45, -.9], [1.04, 1.00, -.8], [1.22, .60, -.75], .50],
    [[.95, 1.80, -1.05], [1.08, 1.35, -1.05], [.82, .95, -.95], [.94, .48, -.90], .50],
    [[-1.10, 1.90, -.9], [-1.26, 1.45, -.9], [-1.04, 1.05, -.85], [-1.10, .72, -.80], .50],
    [[-.95, 1.80, -1.05], [-1.08, 1.35, -1.05], [-.84, .95, -.98], [-.92, .52, -.95], .50]] as LockDef[]).forEach((l, i) => L(l, .34, undefined, undefined, i > 14 ? .3 : 1));
  ([[[-.05, 4.10, .45], [-1.15, 4.05, 1.05], [-1.52, 3.10, 1.00], [-1.22, 2.30, .72], .86],
    [[.00, 4.15, .50], [-.95, 4.05, 1.35], [-1.24, 3.05, 1.30], [-.98, 2.30, 1.02], .80],
    [[.05, 4.15, .55], [-.60, 4.05, 1.60], [-.98, 3.05, 1.60], [-.66, 2.50, 1.30], .86],
    [[.15, 4.15, .55], [.18, 4.05, 1.75], [-.22, 3.12, 1.80], [-.27, 2.41, 1.42], 1.06],
    [[.36, 4.10, .50], [.66, 3.95, 1.70], [.60, 2.92, 1.76], [.03, 2.52, 1.52], .82],
    [[.40, 4.10, .50], [.80, 4.00, 1.55], [.70, 3.05, 1.60], [.96, 2.48, 1.22], .84],
    [[.50, 4.05, .45], [1.18, 4.00, 1.20], [1.30, 3.05, 1.18], [1.22, 2.30, .78], .80],
    [[-.25, 4.00, .45], [-1.45, 3.90, .80], [-1.76, 2.90, .62], [-1.50, 1.98, .30], .92],
    [[.55, 4.00, .40], [1.50, 3.85, .80], [1.70, 2.90, .62], [1.46, 2.02, .30], .86],
    [[-1.10, 3.10, .30], [-1.54, 2.70, .22], [-1.42, 2.05, -.12], [-1.20, 1.44, -.27], .62],
    [[1.10, 3.10, .30], [1.54, 2.70, .22], [1.42, 2.05, -.12], [1.21, 1.40, -.27], .62]] as LockDef[]).forEach(l => L(l, .30, 2.3, 1));
  for (const s of [-1, 1]) ([
    [[.60, 3.95, .05], [1.62, 3.75, .80], [1.60, 2.95, 1.02], [1.22, 2.26, .66], 1.00],
    [[.65, 3.95, -.15], [1.80, 3.65, .10], [1.76, 2.80, .22], [1.34, 1.92, .02], 1.05],
    [[.62, 4.00, -.45], [1.86, 3.70, -.45], [1.80, 2.80, -.45], [1.36, 1.90, -.60], 1.10],
    [[.55, 4.00, -.80], [1.80, 3.65, -1.20], [1.80, 2.55, -1.35], [1.46, 1.42, -1.36], 1.25],
    [[1.05, 2.60, -1.10], [1.46, 2.05, -1.40], [1.22, 1.35, -1.36], [1.16, .74, -1.14], .85]] as LockDef[]).forEach((l, i) => {
      const f = (q: number[]) => [q[0] * s, q[1], q[2]], q: LockDef = [f(l[0]), f(l[1]), f(l[2]), f(l[3]), l[4]]; L(q, .26, 2.1, 1, [1, 1, .75, .5, .3][i]);
      if (i < 3) { const k = [q[0], q[1], q[2], q[3]].map((c, n) => V(c[0] * .985, c[1] + (n > 1 && i > 1 ? .16 : .03), c[2])); lock(k[0], k[1], k[2], k[3], q[4] * .97, { thick: .18, point: 2.1, ink: 0, give: .1 }); }
    });
  ([[[.10, 3.90, -.20], [-.20, 4.62, .70], [-.30, 3.90, 1.75], [-.30, 3.24, 2.06], 1.05],
    [[.10, 3.90, -.10], [.42, 4.40, .90], [.50, 3.60, 1.80], [.42, 2.92, 1.86], 1.00],
    [[-.10, 3.90, -.10], [-.62, 4.35, .80], [-.80, 3.55, 1.60], [-.62, 2.80, 1.66], 1.00],
    [[.05, 3.90, -.30], [.15, 4.78, .20], [.05, 4.62, 1.10], [-.05, 4.02, 1.62], .95],
    [[.15, 3.90, -.35], [.20, 4.90, -.10], [.10, 4.78, .50], [-.02, 4.62, 1.02], .80],
    [[.10, 3.90, -.35], [.10, 4.84, -.85], [.00, 4.40, -1.35], [.05, 4.62, -1.86], .95]] as LockDef[]).forEach(l => L(l, .36, 1.9, .4));
  const spin = (az: number, l: Pts, w: number, ink: number) => { const a = rad(az), k = rr(-.07, .07), p = l.map(([d, y], i) => V(HC.x + HR.x * d * Math.sin(a + k * i), y + (i > 1 ? k : 0), HC.z + HR.z * d * Math.cos(a + k * i))); lock(p[0], p[1], p[2], p[3], w, { thick: .32, point: 1.9, ink }); };
  for (const [az, up] of [[180, 0], [148, .08], [212, .08], [118, .02], [242, .02]]) {
    const side = Math.abs(az - 180) > 50, w = side ? .95 : 1.10;
    if (!side) spin(az, [[.15, 3.95 + up], [.62, 4.42 + up], [.88, 3.70 + up], [1.13, 3.86 + up]], w, .5);
    spin(az + 9, [[.30, 3.80 + up], [.90, 3.95 + up], [1.00, 3.05 + up], [1.17, 3.06 + up]], w, .6);
    spin(az - 9, [[.40, 3.40 + up], [1.04, 3.20 + up], [1.00, 2.40 + up], [1.13, 2.28 + up]], w, .7);
    spin(az + 6, [[.50, 2.90 + up], [1.03, 2.55 + up], [.92, 1.85 + up], [1.00, 1.62 + up]], w, .8);
    spin(az - 5, [[.60, 2.40], [.94, 1.95], [.74, 1.40], [.80, 1.10]], w * .95, .9);
  }
  for (let i = 0; i < 7; i++) { const k = i / 3 - 1, x = k * .86, z = -1.52 + .34 * k * k; lock(V(x * 1.15, 2.0, z - .12), V(x * 1.18, 1.5, z - .34), V(x * 1.02, 1.0, z - .06), V(x * .98 + rr(-.06, .06), .60 + .14 * Math.abs(k) + rr(-.13, .13), z - .02), rr(.54, .80), { ink: 1, thick: .30, point: 2.1, give: .45 }); }
  const hair = toHead(merge(locks));
  onProgress(.35); await yieldFrame();

  /* ================= CLOTHES ================= */
  const torso = profile([
    [-9.0, 2.24, 1.23, -1.62, -.25], [-8.0, 2.22, 1.22, -1.59, -.25], [-6.7, 2.18, 1.23, -1.47, -.25], [-5.6, 2.22, 1.29, -1.46, -.26], [-4.6, 2.36, 1.39, -1.56, -.28], [-3.7, 2.56, 1.50, -1.70, -.30],
    [-3.0, 2.68, 1.53, -1.80, -.32], [-2.4, 2.73, 1.47, -1.84, -.34], [-1.9, 2.72, 1.30, -1.83, -.35], [-1.5, 2.67, 1.06, -1.80, -.37], [-1.1, 2.54, .78, -1.74, -.40],
    [-.75, 2.16, .54, -1.66, -.44], [-.45, 1.62, .36, -1.54, -.50], [-.22, 1.02, .17, -1.40, -.54], [-.12, .80, .06, -1.30, -.56]], 2.5);
  const TN = 2.5;
  // Folds: each is a line on the cloth; it dips along the line, rises beside it, and the dip is painted in shadow.
  // On this lighter mesh the lines are drawn broader (BOLD) so they survive the wider vertex spacing and read from the dollhouse camera.
  const BOLD = 1.75;
  type FoldDef = [Pts, number, number?];
  const folds = (list: FoldDef[], across: number) => {
    const F = list.map(([pts, w0, d = .05]) => { const w = w0 * BOLD, q = new THREE.CatmullRomCurve3(pts.map(p => V(p[0] * across, p[1], 0)), false, 'centripetal').getPoints(10), ys = q.map(p => p.y); return { q, w, d, lo: Math.min(...ys) - w * 4, hi: Math.max(...ys) + w * 4 }; });
    return (a: number, y: number): [number, number] => {
      let shade = -4, h = 0; const x = a * across;
      for (const f of F) {
        if (y < f.lo || y > f.hi) continue; let best = 1e9, bt = 0, side = 1;
        for (let i = 0; i < 10; i++) { const p = f.q[i], q = f.q[i + 1], ex = q.x - p.x, ey = q.y - p.y, k = clamp(((x - p.x) * ex + (y - p.y) * ey) / (ex * ex + ey * ey), 0, 1), dx = x - p.x - ex * k, dy = y - p.y - ey * k, d = dx * dx + dy * dy; if (d < best) { best = d; bt = (i + k) / 10; side = ex * dy - ey * dx > 0 ? 1 : -1; } }
        const d = Math.sqrt(best), body = Math.pow(Math.sin(Math.PI * Math.pow(clamp(bt, .001, .999), .62)), .8), w = f.w * body;
        shade = Math.max(shade, (w - d) / f.w); h += f.d * body * (Math.exp(-Math.pow((side * d - f.w * 1.7) / (f.w * 1.2), 2)) - Math.exp(-Math.pow(d / (f.w * 1.1), 2)));
      }
      return [shade, h];
    };
  };
  const wrinkle = (x: number, y: number, z: number, k: number) => k * (Math.sin(y * 2.1 + x * 1.3 + Math.sin(y * .9) * 1.5) * .5 + Math.sin(y * 3.7 - x * 2.2 + z) * .3 + Math.sin(x * 3.1 + y * .8) * .3);
  const shirtDef: ToonDef = { base: PAL.blue, lit: PAL.shirtLit, rim: .87, fold: .16, plaid: true };
  const plaid = mat(shirtDef), plaidBody = mat({ ...shirtDef, body: true }), plaidUnder = mat({ base: PAL.blue, rim: 9, plaid: true });

  fabric = FLEX.shirt;
  const HI = -.42, BTN = -1.62, NA = 36, NB = 48, arc = [0];
  for (let j = 1; j <= NB; j++) { const a = mix(HI, torso.lo, (j - 1) / NB), b = mix(HI, torso.lo, j / NB); arc.push(arc[j - 1] + Math.hypot(b - a, (torso.w(b) - torso.w(a)) * .75)); }
  const openX = curve([[BTN, 0], [-1.32, .27], [-1.0, .57], [-.72, .84], [-.42, 1.12], [.05, 1.15]]);
  const openAng = (y: number) => y < BTN ? 0 : Math.asin(Math.min(1, Math.pow(openX(y) / torso.w(y), TN / 2)));
  const bodyFold = folds([
    [[[74, -2.75], [58, -2.55], [42, -2.62]], .055, .045], [[[78, -3.35], [60, -3.55], [44, -4.05]], .075, .06], [[[82, -4.05], [66, -4.6], [54, -5.5]], .08, .06],
    [[[96, -5.55], [76, -6.0], [52, -6.1]], .085, .07], [[[98, -6.5], [78, -6.55], [60, -6.95]], .07, .06], [[[34, -6.7], [31, -7.7], [35, -8.8]], .06, .045], [[[70, -7.3], [74, -8.1], [72, -8.95]], .075, .06],
    [[[104, -2.9], [118, -3.5], [124, -4.5]], .075, .06], [[[102, -3.9], [112, -4.7], [114, -5.6]], .07, .055], [[[100, -5.9], [124, -6.05], [148, -5.75]], .085, .07], [[[104, -6.9], [126, -6.75], [142, -6.5]], .065, .05], [[[118, -7.4], [122, -8.2], [119, -8.95]], .07, .055],
    [[[164, -2.4], [161, -3.8], [165, -5.2]], .05, .04]], 2.2 / 57.3);
  const cloth = (p: Vec3, a: number) => { const [shade, h] = bodyFold(a / rad(1), p.y), d = wrinkle(p.x, p.y, p.z, .035 * smooth(-.6, -2.5, p.y)) + h; p.x += d * Math.sin(a); p.z += d * Math.cos(a); return shade; };
  const half = (side: number) => {
    const len: number[][] = [], at = (u: number, v: number) => { const y = mix(HI, torso.lo, v), a0 = openAng(y), a = side * mix(a0, Math.PI, u); return { y, a0, a, p: ring(torso, y, a) }; };
    for (let j = 0; j <= NB; j++) { const s0 = at(0, j / NB); let l = s0.a0 * torso.w(s0.y) * .55, q = s0.p; const row = [l]; for (let i = 1; i <= NA; i++) { const n = at(i / NA, j / NB).p; l += n.distanceTo(q); q = n; row.push(l); } len.push(row); }
    return grid(NA, NB, (u, v, i, j) => { const { a, p } = at(u, v), s = len[j][i], crease = cloth(p, a); return { p, crease, u: Math.abs(a) < Math.PI / 2 ? side * s : side * (len[j][NA] - s) + .14, v: arc[j] }; });
  };
  cloth_(half(1), plaidBody); cloth_(half(-1), plaidBody);
  const vAt = (y: number) => { const t = (HI - y) / (HI - torso.lo) * NB, j = clamp(Math.floor(t), 0, NB - 1); return mix(arc[j], arc[j + 1], t - j); };
  const onShirt = (x: number, y: number, d = 0) => { const z = frontZ(torso, x, y); return V(x, y, z + wrinkle(x, y, z, .035 * smooth(-.6, -2.5, y)) + d); };
  cloth_(grid(3, 26, (u, v) => { const x = mix(-.20, .20, u), y = mix(-1.60, -8.98, v); return { p: onShirt(x, y, .035), u: x, v: vAt(y) }; }, { out: V(0, 0, 1) }), plaid, { line: false });
  chestPen(run(24, t => onShirt(-.20, mix(-1.50, -8.98, t), .038)), .017, { taper: .2, nv: 60 });
  for (const s of [-1, 1]) chestPen(run(12, t => { const y = mix(BTN, -.6, t); return ring(torso, y, s * openAng(y)).add(V(0, 0, .01)); }), .017, { taper: 0 });
  const btn = mat({ base: '#1f4866', lit: PAL.shirtLit, rim: .9, cast: 0, thick: .02 });
  for (const y of [-1.78, -2.98, -4.25, -5.56, -6.90, -8.2]) {
    const c = onShirt(0, y, .05), lie = (torso.f(y + .1) - torso.f(y - .1)) / .2;
    cloth_(grid(8, 2, (u, v) => { const r = .105 * Math.sin(v * Math.PI / 2), h = .035 * Math.cos(v * Math.PI / 2), dy = Math.cos(u * TAU) * r * 1.1; return { p: V(c.x + Math.sin(u * TAU) * r, c.y + dy, c.z + h + dy * lie) }; }, { closed: true, out: V(0, 0, 1) }), btn, { cast: false });
    chestPen(run(12, t => V(c.x + Math.sin(t * TAU) * .112, c.y + Math.cos(t * TAU) * .125, c.z + .004 + Math.cos(t * TAU) * .125 * lie)), .013, { taper: 0 });
  }
  chestPen(run(40, t => ring(torso, -8.98, t * TAU)), .02, { taper: 0, nv: 80 });

  fabric = FLEX.still;
  const tee = profile([[-2.6, 2.5, 1.34, -1.6, -.36], [-1.75, 2.3, 1.08, -1.6, -.38], [-1.4, 1.86, .83, -1.56, -.45], [-1.18, 1.42, .56, -1.54, -.55], [-1.02, 1.15, .32, -1.52, -.62]], 2.2);
  const teeTop = (y: number, a: number) => y + .42 * smooth(-2.0, -1.02, y) * (.5 - .5 * Math.cos(a));
  cloth_(grid(28, 8, (u, v) => { const y = mix(-1.02, -2.6, v), a = u * TAU, p = ring(tee, y, a); p.y = teeTop(y, a); return { p }; }, { closed: true }), mat({ base: PAL.tee, lit: PAL.teeLit, rim: .85, fold: .3 }));
  const band = (r: number) => run(28, t => { const a = t * TAU, y = -1.02 - r * .17, p = ring(tee, y, a); p.y = teeTop(y, a); return p.multiply(V(1.012, 1, 1.012)); });
  chestPen(band(0), .02, { taper: 0, nv: 70 }); chestPen(band(1), .009, { taper: 0, nv: 70 });

  fabric = FLEX.collar;
  const mirror = (a: Pts, k = 1): Pts => [...a.slice(1).reverse().map(p => [-p[0] * k, p[1], p[2]]), ...a];
  const foldL = spline(mirror([[0, .24, -1.42], [.62, .20, -1.27], [.97, .08, -.80], [1.02, -.12, -.30], [.96, -.42, .06], [.79, -.78, .44], [.58, -1.10, .74]], .82));
  const edgeL = spline(mirror([[0, -.62, -1.72], [.95, -.62, -1.62], [1.55, -.52, -1.05], [1.70, -.55, -.25], [1.68, -.98, .50], [1.56, -1.62, 1.03]]));
  const footL = spline(mirror([[0, -.55, -1.30], [.62, -.55, -1.16], [.90, -.62, -.66], [.92, -.75, -.20], [.86, -.92, .10], [.70, -1.14, .46], [.50, -1.38, .76]], .84));
  const over = (p: Vec3) => { if (p.y > torso.hi) return 1; const w = torso.w(p.y), c = torso.c(p.y), d = p.z > c ? torso.f(p.y) - c : c - torso.b(p.y), k = Math.pow(Math.pow(Math.abs(p.x) / w, TN) + Math.pow(Math.abs(p.z - c) / d, TN), 1 / TN); return Math.hypot(p.x, p.z - c) * (1 - 1 / Math.max(k, .01)); };
  const collarPt = (s: number, v: number) => { const a = foldL.getPoint(s), b = edgeL.getPoint(s), p = a.clone().lerp(b, v), h = .15 * Math.sin(Math.PI * Math.pow(v, .62)), o = V(p.x * .6, .75, p.z + .45).normalize(); p.addScaledVector(o, h); for (let k = 0; k < 60 && over(p) < .055 + .05 * v; k++) p.addScaledVector(o, .012); return p; };
  const cLen = foldL.getLength();
  cloth_(grid(44, 6, (u, v) => ({ p: collarPt(u, v), u: (u - .5) * cLen * 1.12, v: v * 1.05 + .1 })), plaid);
  cloth_(grid(44, 3, (u, v) => ({ p: collarPt(u, 0).lerp(footL.getPoint(u), v), u: (u - .5) * cLen, v: -v * .6 })), plaidUnder, { line: false });
  chestPen(run(48, s => collarPt(s, 1)), .02, { taper: 0, nv: 130 });
  for (const s of [0, 1]) chestPen(run(8, v => collarPt(s, v)), .02, { taper: 0 });
  chestPen(run(44, s => collarPt(s, 0)), .012, { taper: 0, nv: 110 });

  fabric = FLEX.sleeve;
  const armR = curve([[0, .70], [.12, .74], [.22, .73], [.34, .67], [.48, .60], [.58, .60], [.68, .58], [.85, .51], [1, .46]]);
  const armCurve = spline([[1.50, -1.18, -.42], [2.34, -1.42, -.42], [2.68, -2.20, -.40], [2.78, -3.50, -.42], [2.80, -4.95, -.34], [2.76, -6.45, .02], [2.68, -8.20, .44]]);
  const armLen = armCurve.getLength(), armFold = folds([
    [[[285, -1.9], [250, -2.35], [215, -3.0]], .06, .05], [[[60, -2.2], [95, -2.7], [130, -3.5]], .065, .055], [[[290, -2.9], [262, -3.5], [240, -4.3]], .06, .05],
    [[[300, -4.35], [262, -4.55], [218, -4.38]], .07, .05], [[[285, -5.35], [252, -5.3], [222, -5.05]], .055, .04],
    [[[62, -4.5], [100, -4.75], [142, -4.6]], .06, .045], [[[120, -5.7], [150, -6.2], [176, -7.0]], .06, .05], [[[290, -6.6], [255, -7.0], [212, -6.95]], .06, .055], [[[80, -7.2], [125, -7.45], [172, -7.35]], .065, .06]], .62 / 57.3);
  const armAt = (t: number, a: number) => armFold(((a / rad(1)) % 360 + 360) % 360, -t * armLen);
  cloth_(tube(armCurve, (t, a) => armR(t) * (1 + .02 * Math.sin(a * 2 + t * 26) * smooth(.2, .5, t)) + armAt(t, a)[1], { nu: 28, nv: 64, n0: V(-1, 0, 0), girth: 4.48, crease: (t, a) => armAt(t, a)[0] }), plaid);
  { const e = armCurve.getPoint(1), d = armCurve.getTangent(1), at = (k: number) => e.clone().addScaledVector(d, k);
    cloth_(tube([at(-.12), at(.1), at(.35), at(.62)], t => .52 + .02 * Math.sin(t * Math.PI), { nu: 18, nv: 4, n0: V(-1, 0, 0), girth: 3.92 }), plaid);
    for (const k of [-.12, .62]) chestPen(run(18, t => { const a = t * TAU, b = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), c = V().crossVectors(d, b); return at(k).addScaledVector(b, Math.cos(a) * .525).addScaledVector(c, Math.sin(a) * .525); }), .018, { taper: 0, nv: 44 });
    hand(1, at(.45), d); }
  { const P: Vec3[] = [];   // the armhole seam is wherever the sleeve leaves the torso
    for (let k = 0; k <= 14; k++) {
      const a = mix(-.10, 1.12, k / 14) * Math.PI;
      for (let t = .62; t > 0; t -= .01) { const c = armCurve.getPointAt(t), T = armCurve.getTangentAt(t), b = V(-1, 0, 0).addScaledVector(T, T.x).normalize(), n = V().crossVectors(T, b), q = c.addScaledVector(b, Math.cos(a + Math.PI) * armR(t)).addScaledVector(n, Math.sin(a + Math.PI) * armR(t) * -1); if (q.z > -.45 && inside(torso, q)) { P.push(q); break; } }
    }
    if (P.length > 5) chestPen(P, .022, { taper: .3, nv: 50 }); }
  const armPen = (list: Pts, w: number) => chestPen(list.map(([t, a]) => { const c = armCurve.getPointAt(t), T = armCurve.getTangentAt(t), x = V(1, 0, 0).addScaledVector(T, -T.x).normalize(), z = V().crossVectors(T, x); return c.addScaledVector(x, Math.sin(a) * armR(t) * 1.02).addScaledVector(z, Math.cos(a) * armR(t) * 1.02); }), w);
  armPen([[.555, -1.1], [.575, -.6], [.58, 0], [.565, .5]], .017); armPen([[.60, -1.2], [.63, -.7], [.635, -.2]], .014); armPen([[.72, -1.2], [.75, -.7], [.755, -.3]], .012);
  fabric = FLEX.shirt;
  chestPen([[1.45, -6.6], [1.70, -6.1], [1.98, -5.7]].map(p => onShirt(p[0], p[1], .0)), .013);
  chestPen([[.5, -7.7], [.9, -7.35], [1.4, -7.2]].map(p => onShirt(p[0], p[1], .0)), .012);
  onProgress(.6); await yieldFrame();

  /* --- jacket over the other shoulder --- */
  fabric = FLEX.jacket;
  const jk: Profile = { n: 2.5, lo: -9.1, hi: .05, w: y => torso.w(y) + .30 + .14 * smooth(-3, -8, y), f: y => torso.f(y) + .17, b: y => { const b = torso.b(y) - .20 - .24 * smooth(-1.35, -.65, y); return y < -2.7 ? mix(b, torso.b(-2.7) - .20, .85 * smooth(-2.7, -4.4, y)) : b; }, c: y => torso.c(y) };
  const jacket = mat({ base: PAL.jacket, lit: PAL.jacketLit, rim: .52, fold: .70 }), ribM = mat({ base: PAL.jacket, lit: PAL.jacketLit, shade: '#120d09', rim: .62, fold: .1, rib: true });
  jkEdgeX = curve([[-9.1, -2.02], [-8.2, -1.92], [-6.4, -1.52], [-5.4, -1.28], [-3.45, -.94], [-1.9, -.80], [-1.4, -.86], [-.9, -1.10], [-.4, -1.45], [.05, -1.6]]);
  const jkAng = (y: number) => -Math.asin(Math.pow(Math.min(1, Math.abs(jkEdgeX(y)) / jk.w(y)), TN / 2));
  const jkBack = curve([[-9.1, .34], [-7.0, .25], [-5.0, .18], [-3.0, .10], [-1.2, .05], [.05, .05]]);
  const jkPt = (u: number, y: number, d = 0) => { const a = mix(jkAng(y), -Math.PI + jkBack(y) + .03 * Math.sin(y * 1.7), u), p = ring(jk, y, a), k = wrinkle(p.x * 1.2, p.y * .55, p.z, .075) * (1 - .7 * smooth(.9, 1, u)) - .13 * smooth(.95, 1, u) + d; p.x += Math.sin(a) * k; p.z += Math.cos(a) * k; return p; };
  cloth_(grid(36, 32, (u, v) => ({ p: jkPt(u, mix(-.26 * smooth(.45, .7, u) - .95 * smooth(.86, .97, u), -8.45, v)), u: u * 9, v })), jacket);
  cloth_(grid(36, 3, (u, v) => ({ p: jkPt(u, mix(-8.40, -9.05, v), -.04 + .07 * Math.sin(v * Math.PI)), u: u * 9, v })), ribM);
  cloth_(tube(run(24, t => jkPt(0, mix(-.4, -9.0, t))), () => .055, { nu: 5, nv: 28 }), jacket);
  cloth_(tube(run(24, t => jkPt(1, mix(-.95, -9.0, t), .05)), () => .06, { nu: 5, nv: 28 }), jacket);
  fabric = FLEX.jacketArm;
  const jkArm = spline([[-1.45, -1.02, -.42], [-2.25, -1.26, -.42], [-2.92, -2.20, -.38], [-3.20, -3.60, -.36], [-3.30, -5.10, -.28], [-3.16, -6.60, .02], [-3.0, -7.85, .34]]);
  const jkR = curve([[0, .86], [.14, .90], [.3, .80], [.5, .72], [.75, .66], [.92, .62], [1, .52]]);
  cloth_(tube(jkArm, (t, a) => jkR(t) * (1 + .045 * Math.sin(a * 2 + t * 21) + .03 * Math.sin(a * 3 - t * 33)), { nu: 20, nv: 36, n0: V(1, 0, 0) }), jacket);
  { const e = jkArm.getPoint(1), d = jkArm.getTangent(1), at = (k: number) => e.clone().addScaledVector(d, k);
    cloth_(tube([at(-.05), at(.2), at(.5)], t => .50 - .03 * t + .03 * Math.sin(t * Math.PI), { nu: 18, nv: 4, n0: V(1, 0, 0), girth: 3 }), ribM); hand(-1, at(.35), d); }
  fabric = FLEX.hood;
  const hood = (pts: Pts, rs: Fn1) => cloth_(tube(spline(pts), (t, a) => { const r = rs(t) * (1 + .07 * Math.sin(a * 2 + t * 13) + .05 * Math.sin(a * 3 - t * 21)); return [r, r * .86]; }, { nu: 14, nv: 28, n0: V(-1, 0, 0) }), jacket);
  hood([[-.62, -1.72, 1.04], [-.86, -1.06, .90], [-1.18, -.58, .62], [-1.32, -.27, -.02], [-1.31, -.17, -.80], [-1.04, -.17, -1.46], [-.62, -.21, -1.88], [-.26, -.40, -2.03], [-.16, -.92, -2.10], [-.21, -1.60, -2.09], [-.34, -2.15, -2.02]], curve([[0, .03], [.09, .20], [.24, .36], [.41, .42], [.57, .34], [.68, .27], [.80, .19], [1, .09]]));
  hood([[-.80, -1.35, 1.06], [-1.38, -.86, .74], [-1.88, -.62, .16], [-2.02, -.56, -.60], [-1.78, -.62, -1.26], [-1.42, -.90, -1.66], [-1.10, -1.25, -1.86]], curve([[0, .03], [.17, .20], [.40, .36], [.63, .43], [.86, .38], [1, .20]]));
  fabric = FLEX.pouch;   // the hood itself: a soft pouch hanging down the back
  const soft = mat({ base: PAL.jacket, lit: PAL.jacketLit, rim: .60, fold: .12 });
  const pouch = (x: number, y: number, h: number) => { const al = Math.asin(Math.min(1, Math.pow(Math.min(1, Math.abs(x) / jk.w(y)), TN / 2))), a = -Math.PI + al, p = ring(jk, y, a); return p.add(V(Math.sin(a) * h, 0, Math.cos(a) * h)); };
  const pouchAt = (th: number, q: number, d = 0) => { const c = Math.cos(th), s = Math.sin(th), x = -1.04 + .94 * q * c, y = -1.24 + 1.04 * q * s - .10 * q * q * Math.max(0, -s) * (1 - c * c); return pouch(Math.min(x, -.03), y, -.07 - .30 * smooth(.88, 1, q) + d + .44 * Math.pow(1 - Math.pow(q, 2.6), .62) * (1 - .30 * s * q) * (1 + .10 * Math.sin(x * 4.2 + y * 2.6))); };
  cloth_(grid(16, 16, (u, v) => { const a = 2 * u - 1, b = 1 - 2 * v, x = a * Math.sqrt(1 - b * b / 2), y = b * Math.sqrt(1 - a * a / 2); return { p: pouchAt(Math.atan2(y, x), Math.min(1, Math.hypot(x, y))) }; }, { out: V(0, 0, -1) }), soft);

  // The other sleeve: nobody's arm is in it, so it falls flat down the back.
  fabric = FLEX.loose;
  const onBackOf = (x: number, y: number, h: number) => { const al = Math.asin(Math.pow(Math.min(1, Math.abs(x) / jk.w(y)), TN / 2)) * Math.sign(x), a = -Math.PI - al; return ring(jk, y, a).add(V(Math.sin(a) * h, 0, Math.cos(a) * h)); };
  const drop = onBackOf(-.44, -2.75, .13), loose = new THREE.CatmullRomCurve3([onBackOf(-.86, -1.30, .02), onBackOf(-.62, -2.0, .10), drop, ...[-3.9, -5.1, -6.3, -7.5].map((y, i) => V(drop.x + .015 * (i + 1), y, drop.z + .012 * (i + 1)))], false, 'centripetal');
  const looseW = curve([[0, .56], [.14, .62], [.34, .58], [.6, .55], [.85, .52], [1, .47]]), looseD = curve([[0, .20], [.2, .20], [.4, .135], [1, .125]]);
  const looseR = (t: number, a: number): [number, number] => { const k = Math.sin(a), pleat = 1 + (.16 * Math.cos(Math.cos(a) * 7.2 + t * 1.1) + .07 * Math.cos(Math.cos(a) * 13. + 2.)) * smooth(.12, .4, t); return [looseD(t) * pleat * (1 + .12 * Math.abs(k)), looseW(t)]; };
  cloth_(tube(loose, looseR, { nu: 20, nv: 34, n0: V(1, 0, 0) }), soft);
  { const e = loose.getPoint(1), d = loose.getTangent(1), at = (k: number) => e.clone().addScaledVector(d, k);
    cloth_(tube([at(-.05), at(.2), at(.52)], t => [.145 - .01 * t, .47 - .02 * t], { nu: 18, nv: 4, n0: V(1, 0, 0), girth: 2.6 }), ribM);
    paintOn(tube([at(.44), at(.45)], t => [.115 * (1 - t), .425 * (1 - t)], { nu: 14, nv: 2, n0: V(1, 0, 0) }), '#120d09'); }
  const lining = mat({ base: PAL.jacketIn, lit: PAL.jacketLit, rim: .9, fold: .1 });
  const toShirt = (p: Vec3, v: number) => { const al = Math.asin(Math.pow(Math.min(1, Math.abs(p.x) / torso.w(p.y)), TN / 2)) * Math.sign(p.x), q = ring(torso, p.y, -Math.PI - al); return p.clone().lerp(V(p.x, p.y, q.z + .14), v); };
  cloth_(grid(3, 24, (u, v) => ({ p: toShirt(loose.getPointAt(mix(.12, 1, v)), u) }), { out: V(1, 0, 0) }), lining, { line: false });
  fabric = FLEX.jacket;
  cloth_(grid(3, 24, (u, v) => ({ p: toShirt(jkPt(1, mix(-1.1, -8.95, v), .03), u) }), { out: V(1, 0, 0) }), lining, { line: false });

  // zip stripes and leaf print
  const onJacket = (x: number, y: number, d = 0) => { const t = Math.min(1, Math.abs(x) / jk.w(y)), a = -Math.asin(Math.pow(t, TN / 2)), p = ring(jk, y, a); return V(x, y, p.z + wrinkle(p.x * 1.2, p.y * .55, p.z, .075) * Math.cos(a) + d); };
  const orange = mat({ base: PAL.orange, lit: '#d9682c', rim: .86, cast: 1, fold: .1 });
  const strip = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number) => cloth_(grid(2, 14, (u, v) => { const x = mix(x0, x1, v) + mix(-.5, .5, u) * mix(w0, w1, smooth(0, .35, v)), y = mix(y0, y1, v) + (u - .5) * .05; return { p: onJacket(x, y, .06) }; }, { out: V(0, 0, 1) }), orange, { line: false, cast: false });
  strip(-1.00, -1.55, -1.30, -3.98, .13, .16); strip(-.86, -2.35, -1.09, -4.18, .05, .13);
  const leaf = (x: number, y: number, ang: number, len: number, w: number) => cloth_(grid(2, 6, (u, v) => { const k = Math.sin(Math.PI * Math.pow(v, .8)) * w * (u - .5), dx = Math.cos(ang), dy = Math.sin(ang); return { p: onJacket(x + dx * len * v - dy * k, y + dy * len * v + dx * k, .055) }; }, { out: V(0, 0, 1) }), orange, { line: false, cast: false });
  const sprig = (x: number, y: number, k: number, list: Pts) => list.forEach(([a, l]) => leaf(x + Math.cos(rad(a)) * .07, y + Math.sin(rad(a)) * .07, rad(a), l * k, .095 * k));
  sprig(-2.10, -4.18, 1, [[75, .62], [108, .55], [140, .42], [172, .38], [42, .42], [15, .26], [235, .24]]);
  sprig(-1.62, -5.35, .9, [[35, .42], [60, .36], [10, .30], [205, .26]]);
  sprig(-2.42, -5.95, .9, [[112, .52], [140, .36], [75, .34], [330, .24]]);
  sprig(-2.28, -7.30, .9, [[115, .50], [88, .42], [150, .36], [215, .26], [330, .2]]);

  // brown light catching the folds, and pen creases
  const GLOW = '#5b3820', leafShape = (v: number) => Math.pow(Math.sin(Math.PI * Math.pow(v, .75)), .8);
  const onArm = (tt: number, a: number, lift = 0) => { const t = clamp(tt, 0, 1), c = jkArm.getPointAt(t), T = jkArm.getTangentAt(t), x = V(1, 0, 0).addScaledVector(T, -T.x).normalize(), z = V().crossVectors(T, x), R = jkR(t) * 1.05 + lift; return c.addScaledVector(x, Math.sin(a) * R).addScaledVector(z, Math.cos(a) * R); };
  const glow = (x: number, y: number, ang: number, len: number, w: number) => paintOn(grid(2, 8, (u, v) => { const k = leafShape(v) * w * (u - .5), dx = Math.cos(ang), dy = Math.sin(ang); return { p: onJacket(x + dx * len * v - dy * k, y + dy * len * v + dx * k, .03) }; }, { out: V(0, 0, 1) }), GLOW);
  const armGlow = (t0: number, t1: number, a0: number, a1: number, w: number) => paintOn(flex(grid(4, 10, (u, v) => ({ p: onArm(mix(t0, t1, v), mix(a0, a1, v) + leafShape(v) * w * (u - .5), .02) }), { out: V(-.5, 0, 1) }), FLEX.jacketArm), GLOW);
  armGlow(.17, .36, -.62, -.78, .50); armGlow(.30, .47, -.12, -.42, .20); armGlow(.42, .62, -.98, -1.05, .34); armGlow(.62, .80, -.55, -.75, .22);
  glow(-1.62, -6.2, rad(-107), 1.2, .08); glow(-1.30, -4.7, rad(-101), .9, .05);
  const jkPen = (pts: Pts, w: number) => chestPen(pts.map(p => onJacket(p[0], p[1], .0)), w);
  jkPen([[-1.32, -1.75], [-1.42, -2.6], [-1.40, -3.5]], .014); jkPen([[-2.02, -4.9], [-2.05, -5.7], [-2.30, -6.6], [-2.42, -7.6]], .014); jkPen([[-1.52, -5.9], [-1.75, -6.9], [-2.06, -8.3]], .012);
  fabric = FLEX.jacketArm; const jkArmPen = (list: Pts, w: number) => chestPen(list.map(([t, a]) => onArm(t, a)), w);
  jkArmPen([[.54, 1.0], [.57, .5], [.575, -.1], [.55, -.6]], .017); jkArmPen([[.60, 1.1], [.64, .6], [.645, .1]], .014); jkArmPen([[.80, 1.0], [.83, .5], [.84, -.1]], .014);
  // the back: folds falling from the shoulder and a sunlit edge
  fabric = FLEX.jacket;
  for (const [pts, w] of [[[[.93, -2.7], [.90, -3.8], [.92, -5.0], [.88, -6.2]], .014], [[[.84, -3.1], [.80, -4.2], [.81, -5.3]], .013], [[[.76, -5.6], [.80, -6.6], [.78, -7.8]], .013], [[[.71, -2.9], [.735, -3.6], [.73, -4.5]], .014]] as [Pts, number][])
    chestPen(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0))).getPoints(10).map(p => jkPt(p.x, p.y, .0)), w);
  const backGlow = (u0: number, y0: number, u1: number, y1: number, w: number) => paintOn(grid(2, 9, (u, v) => ({ p: jkPt(mix(u0, u1, v) + leafShape(v) * w * (u - .5), mix(y0, y1, v), .03) }), { out: V(0, 0, -1) }), GLOW);
  backGlow(.875, -3.0, .85, -4.6, .030); backGlow(.80, -4.6, .785, -6.6, .026); backGlow(.915, -5.2, .905, -7.4, .018);
  fabric = FLEX.shirt;
  const onShirtBack = (a: number, y: number) => { const p = ring(torso, y, a), k = wrinkle(p.x, p.y, p.z, .035 * smooth(-.6, -2.5, y)); p.x += k * Math.sin(a); p.z += k * Math.cos(a); return p; };
  chestPen(run(20, t => onShirtBack(mix(.62, 1.03, t) * Math.PI, -1.95 - .10 * Math.sin(Math.PI * t))), .015, { taper: .2, nv: 50 });
  for (const k of [.955, .985]) chestPen(run(12, t => onShirtBack(k * Math.PI, mix(-1.98, -4.6, t))), .010, { taper: .6 });
  onProgress(.75); await yieldFrame();

  /* --- hands: one sculpted hand, baked by scripts/bake-hand.mjs from handShape.ts --- */

  function hand(s: number, at: Vec3, dir: Vec3) {
    const d = dir.clone().add(V(0, -1.1, 0)).normalize(), o0 = V(s, 0, 0).addScaledVector(d, -s * d.x).normalize(), f0 = V(0, 0, 1).addScaledVector(d, -d.z).normalize(), tw = rad(26);
    const f = f0.clone().multiplyScalar(Math.cos(tw)).addScaledVector(o0, -Math.sin(tw)), o = o0.clone().multiplyScalar(Math.cos(tw)).addScaledVector(f0, Math.sin(tw));
    const go = (p: Vec3) => V().addScaledVector(f, p.x).addScaledVector(d, p.y).addScaledVector(o, p.z), put = (p: Vec3) => go(p).add(at);
    const kind = fabric, limb = s > 0 ? 1 : 0, grip = (g: THREE.BufferGeometry, rigid?: (i: number) => boolean) => flex(g, kind, (p, i) => [1, 1, rigid?.(i) ? HAND_MARK.thumb : Math.max(HAND_MARK.skin, 1 + smooth(1.0, 1.95, p.clone().sub(at).dot(d))), limb]);
    JOINT[limb * 4 + 3] = put(V(0, 1.0, .03)); TIP[limb] = V().crossVectors(o, d).normalize(); PALM[limb] = { at: at.clone().sub(HIP), f: f.clone(), d: d.clone(), o: o.clone() };
    const g = new THREE.BufferGeometry(), P = HAND.P.map(put), N = HAND.N.map(go);
    const flat3 = (l: Vec3[]) => { const a = new Float32Array(l.length * 3); l.forEach((p, i) => p.toArray(a, i * 3)); return new THREE.BufferAttribute(a, 3); };
    g.setAttribute('position', flat3(P)); g.setAttribute('normal', flat3(N)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length * 2), 2));
    const e1 = V(), e2 = V(); g.setIndex(HAND.I.flatMap(([a, b, c]) => e1.subVectors(P[b], P[a]).cross(e2.subVectors(P[c], P[a])).dot(N[a]) < 0 ? [a, c, b] : [a, b, c]));
    cloth_(grip(g, i => HAND.thumb[i]), skinM < 0 ? (skinM = mat({ base: PAL.skin, lit: PAL.skinLit, shade: PAL.skinTint, rim: .74, thick: .022 })) : skinM);
    for (const nail of HAND.nails) paintOn(grip(grid(3, 4, (_u, _v, i, j) => ({ p: put(nail.pts[j * 4 + i]) }), { out: o }), () => nail.thumb), '#d8955a');
    for (const m of HAND.marks) paintOn(grip(pen(m.map(put), .009, { nv: 12 })), PAL.ink, .5);
  }

  /* ================= LEGS AND SHOES ================= */
  const legBones = (s: number) => (p: Vec3) => { const k = clamp(Math.abs(p.x) / 1.7, 0, 1), f = smooth(-1.0, .75, p.z), top = mix(mix(-10.55, -9.25, k), mix(-10.70, -8.60, k), f); return [smooth(top, top - mix(2.5, 1.30, f), p.y), smooth(mix(-13.25, -13.45, f), mix(-14.95, -14.75, f), p.y), 0, s > 0 ? 3 : 2]; };
  const HEM = FLOOR + 1.40, seat = profile([[-11.8, 2.26, 1.10, -1.52, -.22], [-10.5, 2.28, 1.10, -1.62, -.22], [-9.6, 2.20, 1.09, -1.56, -.24], [-9.0, 2.10, 1.05, -1.46, -.25], [-8.0, 1.98, 1.00, -1.34, -.25]], 2.5);
  const lx = curve([[HEM, 1.74], [-17.2, 1.68], [-15, 1.55], [-13.5, 1.44], [-11.8, 1.28], [-10.2, 1.18]]), lw = curve([[HEM, 1.00], [-17.6, .96], [-15.2, .93], [-13.6, .95], [-12.2, 1.06], [-10.2, 1.16]]);
  const lz = curve([[HEM, -.24], [-17.4, -.34], [-15.2, -.30], [-13.5, -.12], [-11.8, -.18], [-10.2, -.24]]), ld = curve([[HEM, 1.06], [-17.6, 1.00], [-15.2, .98], [-13.6, 1.00], [-12.2, 1.16], [-10.2, 1.33]]);
  const legFold = folds([[[[-84, -10.45], [-48, -10.75], [-8, -10.75]], .075, .05], [[[-80, -10.85], [-52, -11.45], [-26, -12.1]], .07, .05], [[[264, -10.6], [232, -10.95], [200, -10.95]], .07, .05],
    [[[-72, -13.35], [-40, -13.75], [2, -13.72]], .07, .05], [[[84, -13.1], [56, -13.55], [24, -13.75]], .06, .045],
    [[[118, -13.0], [158, -13.40], [198, -13.42]], .085, .06], [[[240, -13.25], [212, -13.72], [176, -13.86]], .075, .055],
    [[[70, -14.7], [58, -15.6], [50, -16.5]], .05, .04], [[[-76, -17.25], [-40, -17.7], [8, -17.75]], .08, .06], [[[92, -17.0], [58, -17.5], [16, -17.72]], .075, .06], [[[-62, -18.05], [-18, -18.3], [34, -18.18]], .075, .055],
    [[[116, -17.1], [146, -17.58], [186, -17.70]], .08, .06], [[[246, -17.55], [214, -18.02], [170, -18.20]], .075, .055]], 1 / 57.3);
  const legAt = (s: number, a: number, y: number, lift = 0) => {
    const cx = lx(y), rx = lw(y), cz = lz(y), rz = ld(y), k = smooth(-10.9, -9.7, y), out = V(cx + rx * spow(Math.sin(a), .92), y, cz + rz * spow(Math.cos(a), .92));
    if (k > 0) { const ov = .026; let q: Vec3; if (a >= 0 && a <= Math.PI) q = ring(seat, y, mix(-ov, Math.PI + ov, a / Math.PI)); else { const f = ring(seat, y, -ov), b = ring(seat, y, Math.PI + ov), t = a < 0 ? .5 + (a + Math.PI / 2) / Math.PI : (a - Math.PI) / Math.PI; q = V(f.x, y, mix(b.z, f.z, clamp(t, 0, 1))); } out.lerp(q, k); }
    out.x += Math.sin(a) * lift; out.z += Math.cos(a) * lift; out.x *= s; return out;
  };
  const LU = 28, LV = 56, foldAt = (s: number, a: number, y: number) => legFold(s > 0 ? a : a - 9, s > 0 ? y : y * .985 - .10);
  const pantsParts: Piece[] = [];
  for (const s of [-1, 1]) pantsParts.push({ geo: bones(grid(LU, LV + 3, (u, _v, _i, j) => {
    const a = -Math.PI / 2 + u * TAU, lip = Math.max(0, j - LV), y0 = mix(-8.1, HEM, Math.min(1, j / LV)), f = lip ? [-4, 0] : foldAt(s, a / rad(1), y0), end = smooth(HEM + .9, HEM, y0), hem = (.06 * Math.cos(a) - .05) * end;
    const p = legAt(s, a, y0, f[1] * smooth(-9.3, -10.3, y0) + wrinkle(a * 1.3 + s, y0 * .8, s * 2, .030) * smooth(-9.6, -11, y0) + [0, -.07, -.12, -.16][lip]); p.y += hem + [0, .0, .10, .45][lip]; return { p, crease: f[0] };
  }, { closed: true }), legBones(s)) });
  pantsParts.push({ line: false, geo: bones(grid(12, 6, (u, v) => { const a = u * TAU, b = Math.PI * v; return { p: V(.24 * Math.sin(b) * Math.cos(a), -10.62 + .42 * Math.cos(b), -.22 + .86 * Math.sin(b) * Math.sin(a)), crease: -4 }; }, { closed: true }), () => [0, 0, 0, 2]) });
  // folded up inside while he stands; once his hips bend it is the smooth seat of his trousers, over the cloth that bunches up there (crease -9 marks it)
  pantsParts.push({ geo: bones(grid(30, 16, (u, v) => { const a = u * TAU, b = Math.PI * (v - .5), w = spow(Math.cos(b), .62); return { p: V(2.33 * w * spow(Math.sin(a), .80), -9.86 + 1.30 * spow(Math.sin(b), .72), -.34 + (Math.cos(a) < 0 ? 1.50 : 1.36) * w * spow(Math.cos(a), .80)), crease: -9 }; }, { closed: true, out: V(0, 0, 1) }), () => [0, 0, 0, 2]) });
  const legLines: THREE.BufferGeometry[] = [], legPen = (s: number, pts: Pts, w: number, o?: { taper?: number; nv?: number }) => legLines.push(bones(pen(pts.map(([a, y]) => { const e = smooth(HEM + .9, HEM, y), p = legAt(s, a, y, foldAt(s, (a / rad(1) + 90) % 360 - 90, y)[1] * smooth(-9.3, -10.3, y) + wrinkle(a * 1.3 + s, y * .8, s * 2, .030) * smooth(-9.6, -11, y) + .004); p.y += (.06 * Math.cos(a) - .05) * e; return p; }), w, o), legBones(s)));
  const turnFor = (x: number, y: number) => { let a = Math.PI / 2, b = Math.PI; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (legAt(1, m, y).x > x) a = m; else b = m; } return a; };
  for (const s of [-1, 1]) {
    legPen(s, run(36, t => [Math.PI / 2 + .06, mix(-9.0, HEM + .02, t)]), .010, { taper: .1, nv: 90 });
    legPen(s, run(20, t => [-Math.PI / 2 + t * TAU, HEM + .24]), .009, { taper: 0, nv: 56 });
    legPen(s, run(10, t => [rad(mix(34, 74, Math.pow(t, .7))), mix(-8.9, -10.05, Math.pow(t, 1.5))]), .014);
    legPen(s, [[.62, -9.0], [.62, -10.35], [1.10, -10.72], [1.58, -10.35], [1.58, -9.0]].flatMap((q, i, A) => i ? run(4, t => [mix(A[i - 1][0], q[0], t), mix(A[i - 1][1], q[1], t)]) : []).map(([x, y]) => [turnFor(x, y), y]), .013, { taper: .1, nv: 50 });
  }
  legLines.push(pen(run(10, t => { const y = mix(-8.9, -10.45, t); return ring(seat, y, 0).add(V(0, 0, .006)); }), .013), pen(run(10, t => { const y = mix(-8.9, -10.5, t); return ring(seat, y, Math.PI).add(V(0, 0, -.006)); }), .012));
  for (const g of legLines) if (!g.attributes.aLimb) bones(g, legBones(1));

  // white low-top trainers. x: outwards, y: up from the ground, z: towards the toes
  const shoeMats: ToonDef[] = [{ base: PAL.shoe, lit: PAL.shoeLit, shade: PAL.shoeShade, rim: .70, fold: .08, thick: .024 }, { base: PAL.sole, lit: PAL.shoeLit, shade: PAL.shoeShade, rim: .72, fold: .05, thick: .024 }, { base: '#cfc5b6', lit: PAL.shoe, shade: PAL.shoeShade, rim: .95 }];
  const ZC = .57, ZL = 1.86, out_ = curve([[-1.3, .58], [-.4, .57], [.5, .64], [1.3, .78], [2.0, .74], [2.45, .70]]), in_ = curve([[-1.3, .56], [-.4, .50], [.5, .50], [1.3, .70], [2.0, .72], [2.45, .70]]), bend = (z: number) => -.13 * smooth(.3, 2.3, z);
  const topOf = curve([[-1.3, 1.30], [-1.0, 1.52], [-.4, 1.62], [.2, 1.60], [.62, 1.47], [.95, 1.24], [1.3, 1.03], [1.7, .87], [2.1, .80], [2.45, .78]]), spring = (z: number) => .15 * Math.pow(smooth(1.2, 2.7, z), 1.5);
  const plan = (th: number, grow: number) => { const z = ZC + ZL * Math.cos(th), sn = Math.sin(th), w = (sn > 0 ? out_(z) : in_(z)); return V(bend(z) + spow(sn, .58) * w * (1 + grow / w), spring(z), z + grow * spow(Math.cos(th), 1.6)); };
  const upper = (t: number, ph: number, lift = 0) => {
    const z = ZC - ZL * Math.cos(Math.PI * t), cap = Math.pow(Math.max(0, Math.sin(Math.PI * t)), .58), c = Math.cos(ph), w = c > 0 ? out_(z) : in_(z), front = t > .5 ? Math.pow(cap, .72) : Math.pow(cap, .22), H = (topOf(z) - .28) * front, narrow = mix(1, .80, smooth(.35, -.2, Math.abs(z - .1) / 1.4) * Math.sin(ph));
    return V(bend(z) + spow(c, mix(.74, .62, smooth(1, 2, z))) * (w * cap * narrow + lift), .28 + spring(z) + spow(Math.sin(ph), mix(.86, .72, smooth(.9, 1.9, z))) * (H + lift), z + (t > .9 ? lift : 0));
  };
  const tz = (z: number) => Math.acos(clamp((ZC - z) / ZL, -1, 1)) / Math.PI;
  const shoe: THREE.BufferGeometry[] = [], sole: THREE.BufferGeometry[] = [], shoeInk: THREE.BufferGeometry[] = [], laces: THREE.BufferGeometry[] = [], tongue: THREE.BufferGeometry[] = [];
  const SV = 24;
  shoe.push(grid(16, SV, (u, _v, _i, j) => { const e = j < 1 || j > SV - 1, p = upper(j < 1 ? .003 : j > SV - 1 ? .997 : mix(.003, .997, Math.pow((j - 1) / (SV - 2), 1.15)), Math.PI * u); if (e) p.x = bend(p.z); return { p }; }, { out: V(0, 1, 0) }));
  { const rows = [[.02, -.16], [.0, -.04], [.05, .025], [.18, .045], [.31, .040], [.355, .0], [.36, -.10]]; sole.push(grid(32, rows.length - 1, (u, _v, _i, j) => { const p = plan(u * TAU, rows[j][1]); p.y += rows[j][0]; return { p }; }, { closed: true }));
    sole.push(grid(32, 2, (u, v) => { const p = plan(u * TAU, -.16), m = bend(p.z); p.x = m + (p.x - m) * (1 - v); p.y += .02; return { p }; }, { out: V(0, -1, 0) })); }
  const shoePen = (pts: Vec3[], w: number, o?: { taper?: number; nv?: number }) => shoeInk.push(pen(pts, w, o));
  shoePen(run(36, t => { const p = plan(t * TAU, .046); p.y += .262; return p; }), .010, { taper: 0, nv: 80 });
  shoePen(run(14, t => { const ph = Math.PI * mix(.05, .95, t), c = Math.cos(ph); return upper(tz(1.62 - .42 * c * c), ph, .004); }), .013, { taper: .2, nv: 30 });
  for (const k of [-1, 1]) {
    const side = (z: number, off: number) => upper(tz(z), Math.PI * (.5 - k * off), .004), sew = (l: Pts, w: number, taper: number) => shoePen(new THREE.CatmullRomCurve3(l.map(q => side(q[0], q[1]))).getPoints(10), w, { taper });
    sew([[1.44, .0], [1.42, .07], [1.30, .135], [1.0, .165], [.7, .19], [.42, .21]], .012, .1); sew([[1.20, .15], [1.02, .27], [.72, .38], [.46, .455]], .012, .3); sew([[-.62, .12], [-.70, .26], [-.86, .40], [-.92, .47]], .012, .3);
  }
  tongue.push(grid(5, 7, (u, v) => ({ p: upper(tz(mix(.42, 1.38, v)), Math.PI * (.5 + (u - .5) * 2 * mix(.19, .10, Math.pow(v, 3))), .01) }), { out: V(0, 1, 0) }));
  [1.30, 1.13, .96, .80].forEach((z, i) => { const sl = (i % 2 ? 1 : -1) * .055; laces.push(tube(run(6, t => { const o = mix(-.205, .205, t) * (1 - .18 * smooth(1, 1.35, z)); return upper(tz(z + sl * (t - .5) * 2), Math.PI * (.5 + o), .035 + .035 * Math.sin(t * Math.PI)); }), () => .038, { nu: 5, nv: 7 })); });
  { // the bow: knot, two loops, two ends. Loops and ends can be dragged about the knot, so each is also built where the shoe would carry it
    const on = (z: number, o: number, l: number) => upper(tz(z), Math.PI * (.5 + o), l), K = on(1.15, 0, .08);
    const still3 = (g: THREE.BufferGeometry) => { for (const k of ['aSide1', 'aSide2', 'aLong1', 'aLong2']) fillAttr(g, k, [0, 0, 0]); fillAttr(g, 'aFree', [0, 0]); };
    laces.push(tube([on(1.15, -.032, .055), on(1.15, 0, .085), on(1.15, .032, .055)], t => .07 * Math.sqrt(Math.max(.05, 1 - Math.pow(2 * t - 1, 2))), { nu: 6, nv: 5 }));
    for (const g of laces) still3(g);
    const free = (p: Vec3) => smooth(.05, .50, p.distanceTo(K));
    const strand = (path: Pts, radius: number, nu: number, nv: number) => {
      const fine = new THREE.CatmullRomCurve3(path.map(q => V(q[0], q[1], q[2]))).getPoints(20), lay = (dx: number, dz: number) => tube(fine.map(q => { const w = free(on(q.x, q.y, q.z)), wide = on(q.x, q.y + .02, q.z).distanceTo(on(q.x, q.y - .02, q.z)) / .04; return on(q.x + dz * w, q.y - dx * w / wide, q.z); }), () => radius, { nu, nv });
      const g = lay(0, 0), n = g.attributes.position.count, at = (h: THREE.BufferGeometry, i: number) => V().fromBufferAttribute(h.attributes.position as THREE.BufferAttribute, i); still3(g);
      for (const [a, b, d, one, two] of [[lay(DRAG.x, 0), lay(-DRAG.x, 0), DRAG.x, 'aSide1', 'aSide2'], [lay(0, DRAG.z), lay(0, -DRAG.z), DRAG.z, 'aLong1', 'aLong2']] as [THREE.BufferGeometry, THREE.BufferGeometry, number, string, string][]) for (let i = 0; i < n; i++) {
        const o = at(g, i), p = at(a, i), m = at(b, i); p.clone().sub(m).divideScalar(2 * d).toArray(g.attributes[one].array, i * 3); p.add(m).addScaledVector(o, -2).divideScalar(2 * d * d).toArray(g.attributes[two].array, i * 3);
      }
      for (let i = 0; i < n; i++) { const o = at(g, i); (g.attributes.aFree as THREE.BufferAttribute).setXY(i, free(o), o.z); }
      laces.push(g);
    };
    for (const k of [-1, 1]) { strand([[1.15, 0, .075], [1.08, k * .085, .115], [1.07, k * .175, .115], [1.17, k * .245, .075], [1.30, k * .225, .055], [1.27, k * .115, .060], [1.16, 0, .07]], .028, 5, 16); strand([[1.16, 0, .07], [1.33, k * .060, .080], [1.48, k * .125, .050], [1.60, k * .170, .036]], .026, 5, 8); }
  }
  const flip = (g: THREE.BufferGeometry) => { const q = g.clone(), p = q.attributes.position as THREE.BufferAttribute, n = q.attributes.normal as THREE.BufferAttribute, x = q.index!.array; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); } for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } return q; };
  const YUP = V(0, 1, 0), both = (list: THREE.BufferGeometry[]) => {
    const g = merge(list.map(q => bones(q, p => [1, 1, 1 + smooth(.95, 1.75, p.z), 0]))), a = FEET.turn;
    const R = (s: number) => {
      const q = (s > 0 ? g.clone() : flip(g)).rotateY(a * s).translate(FEET.x * s, FLOOR, FEET.z), l = q.attributes.aLimb as THREE.BufferAttribute;
      for (const k of ['aSide1', 'aSide2', 'aLong1', 'aLong2']) { const h = q.attributes[k] as THREE.BufferAttribute | undefined, w = V(); if (h) for (let i = 0; i < h.count; i++) { w.fromBufferAttribute(h, i); if (s < 0) { w.x *= -1; if (k === 'aSide1') w.negate(); } w.applyAxisAngle(YUP, a * s); h.setXYZ(i, w.x, w.y, w.z); } }
      for (let i = 0; i < l.count; i++) l.setW(i, s > 0 ? 3 : 2); return q;
    };
    return merge([R(-1), R(1)]);
  };
  const shoesParts: Piece[] = [{ geo: fillAttr(both(shoe), 'aMat', [0]) }, { geo: fillAttr(both(sole), 'aMat', [1]) }, { geo: fillAttr(both(tongue), 'aMat', [2]), line: false }];
  for (const s of [-1, 1]) { const i = s > 0 ? 3 : 2; JOINT[i * 4 + 3] = V(0, .10, 1.25).applyAxisAngle(YUP, FEET.turn * s).add(V(FEET.x * s, FLOOR, FEET.z)); TIP[i] = V(1, 0, 0).applyAxisAngle(YUP, FEET.turn * s); }
  onProgress(.92); await yieldFrame();

  /* ================= final buffers ================= */
  const base3 = { position: [0, 0, 0], normal: [0, 0, 1], uv: [0, 0] }, limb = { aLimb: [0, 0, 0, 1] };
  const chest = bucket(bodyParts, { ...base3, ...limb, aFlex: [0, 0, 0], aCrease: [-4], aMat: [0] });
  chest.fill.translate(-HIP.x, -HIP.y, -HIP.z);   // line and shadow share the same buffers
  const chestInk = merge(inkParts, { ...base3, ...limb, aFlex: [0, 0, 0], aCol: [0, 0, 0], aPen: [0] }).translate(-HIP.x, -HIP.y, -HIP.z);
  const inkCol = colour(PAL.ink), asInk = (g: THREE.BufferGeometry) => fillAttr(fillAttr(g, 'aCol', inkCol), 'aPen', [1]);
  onProgress(1);
  return {
    skull: quick(skull), neck, ears: merge(earGeo), eyes, hair, jaw, headPaint: merge(headPaint), chest, chestInk,
    pants: bucket(pantsParts, { ...base3, ...limb, aCrease: [-4] }), pantsInk: asInk(merge(legLines, { ...base3, ...limb })),
    shoes: bucket(shoesParts, { ...base3, ...limb, aMat: [0] }), laces: both(laces), shoeInk: asInk(both(shoeInk)),
    bodyMats, earMats, shoeMats, views, sculpt, mouthAt, mouthFrames, JOINT, TIP, PALM, hairC: HC.clone().sub(PIVOT), hairR: HR,
  };
}
export type Body = Awaited<ReturnType<typeof buildBody>>;
