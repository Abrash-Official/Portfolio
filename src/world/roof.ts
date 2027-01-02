import type { MeshBatch, Look } from './MeshBatch';
import { FX } from './MeshBatch';
import { CEIL, DOORS, DOOR_H, DOOR_W, GATE, ROOMS, WALLS, WALL_COL, WALL_H, WALL_LOW, WALL_T, roomAt } from './layout';
import type { RoomId } from './layout';
import { bulb } from './lights';
import { ivy } from './procedural';
import { DOOR_PANE, outward, windowDress, windowFrame, WINDOWS } from './windows';

/** A solid box the third-person camera must not pass through. */
export interface Block { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; on: boolean; /** walls and roof also hide what is behind them from a click */ wall: boolean; id?: string }

type Axis = 'x' | 'z';
interface Hole { c: number; w: number; y: number; h: number; kind: 'window' | 'gap'; /** colour of the shutters */ paint?: string }

const TRIM = '#7a4a2b', BEAM = '#8a5532', DARK = '#5a3620', CREAM = '#f6ead0', TILE = '#c4573a', TILE2 = '#b54c33', GABLE = '#efdcb4', TEAL = '#3f7f86';
/** Roofs rest a little above the ceilings, so no slope can cut into a room. */
const EAVE = CEIL + .14, OVER = .46, THICK = .13;
const LID: Record<Exclude<RoomId, 'outside'>, string> = { living: '#f4e6c8', projects: '#e4eadd', achievements: '#f3e0b6', gaming: '#4a4180', garage: '#ddd3c0' };

/**
 * Everything that turns the open dollhouse into a closed house for the third-person view:
 * the upper walls, the full south and east walls with real windows, ceilings, gables and the roofs.
 * It is one lid on one bone, so it can be lowered onto the house and lifted off again.
 */
export function buildRoof(b: MeshBatch): Block[] {
  b.begin('lid');
  const T = WALL_T, blocks: Block[] = [], block = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, wall = true, id?: string) => blocks.push({ x0, y0, z0, x1, y1, z1, on: true, wall, id });
  const along = (axis: Axis, at: number, a: number, e: number, y0: number, y1: number, id?: string) => axis === 'x' ? block(a, y0, at - T / 2, e, y1, at + T / 2, true, id) : block(at - T / 2, y0, a, at + T / 2, y1, e, true, id);
  /** A stretch of wall without ink of its own: lines are added only where two real surfaces meet. */
  const part = (axis: Axis, at: number, a: number, e: number, y0: number, y1: number, s: [RoomId, RoomId]) => {
    if (e - a < .01 || y1 - y0 < .01) return; const l = e - a, c = (a + e) / 2, k: Look = { c: WALL_COL.outside, seg: .8, ink: 'none', bottom: true };
    if (axis === 'x') b.box(l, y1 - y0, T, c, y0, at, { ...k, nz: WALL_COL[s[0]], pz: WALL_COL[s[1]] }); else b.box(T, y1 - y0, l, at, y0, c, { ...k, nx: WALL_COL[s[0]], px: WALL_COL[s[1]] });
  };
  const strip = (axis: Axis, at: number, a: number, e: number, y: number, h: number, d: number, c: string, ink: Look['ink'] = 'thin') => axis === 'x' ? b.box(e - a, h, d, (a + e) / 2, y, at, { c, ink, bottom: true, fx: FX.GRAIN, seg: 2.4 }) : b.box(d, h, e - a, at, y, (a + e) / 2, { c, ink, bottom: true, fx: FX.GRAIN, seg: 2.4 });

  /* ---------- walls ---------- */
  const wall = (axis: Axis, at: number, from: number, to: number, y0: number, sides: [RoomId, RoomId], holes: Hole[] = []) => {
    let a = from; for (const h of holes) {
      const l = h.c - h.w / 2, r = h.c + h.w / 2, top = h.y + h.h; part(axis, at, a, l, y0, EAVE, sides); part(axis, at, l, r, y0, h.y, sides); part(axis, at, l, r, top, EAVE, sides); a = r;
      if (h.kind === 'window') b.at(axis === 'x' ? h.c : at, 0, axis === 'x' ? at : h.c, axis === 'x' ? 0 : Math.PI / 2, () => { windowFrame(b, h.w, h.y, h.h); windowDress(b, h.w, h.y, h.h, h.paint ?? TEAL); });
    } part(axis, at, a, to, y0, EAVE, sides);
  };
  const doorsOn = (axis: Axis, at: number, a: number, e: number) => DOORS.filter(d => d.axis === axis && d.at === at && d.c > a && d.c < e);
  /** What the camera sees of a wall: solid to the eaves except for door-sized gaps, which close with their doors. */
  const solid = (axis: Axis, at: number, from: number, to: number) => { let a = from; for (const d of doorsOn(axis, at, from, to)) { along(axis, at, a, d.c - DOOR_W / 2, 0, EAVE); along(axis, at, d.c - DOOR_W / 2, d.c + DOOR_W / 2, DOOR_H, EAVE); along(axis, at, d.c - DOOR_W / 2, d.c + DOOR_W / 2, 0, DOOR_H, 'door-' + d.id); a = d.c + DOOR_W / 2; } along(axis, at, a, to, 0, EAVE); };

  for (const w of WALLS) { wall(w.axis, w.at, w.from, w.to, WALL_H, w.sides); strip(w.axis, w.at, w.from, w.to, WALL_H - .01, .055, T + .05, BEAM); solid(w.axis, w.at, w.from, w.to); }
  wall('x', -11, -13.08, -.5, WALL_H, ['outside', 'projects']); wall('x', -11, -.5, 13.08, WALL_H, ['outside', 'achievements']); wall('z', -13, -10.92, -3, WALL_H, ['outside', 'projects']); wall('z', -13, -3, 5.58, WALL_H, ['outside', 'gaming']);
  strip('x', -11, -12.92, 12.92, WALL_H - .01, .055, T + .05, BEAM); strip('z', -13, -10.92, 5.42, WALL_H - .01, .055, T + .05, BEAM); solid('x', -11, -13.08, 13.08); solid('z', -13, -11, 5.58);
  // the sides that stay low in the dollhouse: full height, with real windows that let the sun in
  const front = DOORS.find(d => d.id === 'front')!, win = (c: number, w: number, y: number, h: number, paint?: string): Hole => ({ c, w, y, h, kind: 'window', paint });
  wall('x', 8, -5.58, 5.58, WALL_LOW, ['living', 'outside'], [win(-2.55, 3.3, .92, 1.35), { c: front.c, w: DOOR_W, y: WALL_LOW, h: DOOR_H + .10 - WALL_LOW, kind: 'gap' }, win(4.42, 1.0, 1.02, 1.15)]); solid('x', 8, -5.58, 5.58);
  wall('x', 5.5, -12.92, -5.58, WALL_LOW, ['gaming', 'outside'], [win(-10.9, 1.5, 1.05, 1.0, '#6d58b0'), win(-7.9, 1.5, 1.05, 1.0, '#6d58b0')]); solid('x', 5.5, -13, -5.5);
  wall('x', 6.5, 5.58, 13.08, WALL_LOW, ['garage', 'outside'], [win(7.6, 1.6, 1.10, .95, '#b8434a'), win(10.9, 1.6, 1.10, .95, '#b8434a')]); solid('x', 6.5, 5.5, 13.08);
  wall('z', 13, -10.92, -3, WALL_LOW, ['achievements', 'outside'], [win(-8.9, 1.7, 1.0, 1.25, '#b8434a'), win(-5.1, 1.7, 1.0, 1.25, '#b8434a')]);
  wall('z', 13, -3, 6.42, WALL_LOW, ['garage', 'outside'], [win(-1.0, 1.3, 1.10, .95, '#b8434a'), { c: (GATE.z0 + GATE.z1) / 2, w: GATE.z1 - GATE.z0, y: WALL_LOW, h: GATE.h + .30 - WALL_LOW, kind: 'gap' }]);
  along('z', 13, -11, GATE.z0, 0, EAVE); along('z', 13, GATE.z0, GATE.z1, GATE.h, EAVE); along('z', 13, GATE.z0, GATE.z1, 0, GATE.h, 'gate'); along('z', 13, GATE.z1, 6.5, 0, EAVE);
  strip('x', 8, -5.42, front.c - DOOR_W / 2 - .09, WALL_LOW - .03, .06, T + .07, TRIM); strip('x', 8, front.c + DOOR_W / 2 + .09, 5.42, WALL_LOW - .03, .06, T + .07, TRIM); strip('x', 5.5, -12.92, -5.58, WALL_LOW - .03, .06, T + .07, TRIM); strip('x', 6.5, 5.58, 12.92, WALL_LOW - .03, .06, T + .07, TRIM); strip('z', 13, -10.92, GATE.z0 - .16, WALL_LOW - .03, .06, T + .07, TRIM); strip('z', 13, GATE.z1 + .16, 6.42, WALL_LOW - .03, .06, T + .07, TRIM);
  // two short stretches where a room's side wall looks onto the garden
  b.box(.04, EAVE + .1, 2.42, -5.5 - T / 2 - .02, -.1, 6.79, { c: WALL_COL.outside, ink: 'none', seg: .9 }); b.box(.04, EAVE + .1, 1.42, 5.5 + T / 2 + .02, -.1, 7.29, { c: WALL_COL.outside, ink: 'none', seg: .9 });
  // timber corner posts, the outsides of the windows in the tall walls, and roses on a trellis where the skills hang indoors
  for (const [x, z] of [[-13, -11], [13, -11], [-13, 5.5], [13, 6.5], [-5.5, 8], [5.5, 8]]) b.box(.26, EAVE + .1, .26, x, -.1, z, { c: BEAM, fx: FX.GRAIN, seg: 1.4 });
  for (const v of WINDOWS) b.at(v.axis === 'x' ? v.c : v.at, 0, v.axis === 'x' ? v.at : v.c, outward(v), () => windowDress(b, v.w, v.y, v.h, v.paint)); b.at(6.4, 0, -11 - T / 2, Math.PI, () => trellis(b));
  // ivy that has found its way up between the windows
  b.at(0, 0, 8 + T / 2, 0, () => ivy(b, { from: [.25, .62], to: [-5.25, 1.42, 2.82], keep: [[-4.72, .66, -.40, 2.38], [1.5, 0, 3.8, 3.4]], seed: 4, length: 30 })); b.at(0, 0, 6.5 + T / 2, 0, () => ivy(b, { from: [9.1, 9.4], to: [5.75, 12.8, 2.82], keep: [[6.3, .86, 8.9, 2.15], [9.6, .86, 12.2, 2.15]], seed: 9, length: 22 }));
  b.at(-13 - T / 2, 0, 0, -Math.PI / 2, () => ivy(b, { from: [-1.6, -.9], to: [-4.2, 2.0, 2.82], keep: [], seed: 14, length: 30, bloom: '#f7b2bd' })); b.at(13 + T / 2, 0, 0, Math.PI / 2, () => ivy(b, { from: [2.95, 3.2], to: [-.4, 7.2, 2.82], keep: [[-.25, .86, 2.25, 2.2], [3.65, .76, 6.55, 2.4]], seed: 21, length: 22 }));

  /* ---------- ceilings ---------- */
  for (const id of Object.keys(LID) as (keyof typeof LID)[]) {
    const r = ROOMS[id], w = r.x1 - r.x0, d = r.z1 - r.z0, dark = id === 'gaming', wood = dark ? '#2f2858' : BEAM; b.plane([r.x0, CEIL, r.z0], [w, 0, 0], [0, 0, d], [0, -1, 0], { c: LID[id], fx: FX.PLANKS, seg: .85 });
    const e = T / 2, trim = dark ? '#6d58b0' : CREAM; strip('x', r.z0 + e + .04, r.x0 + e, r.x1 - e, CEIL - .09, .09, .08, trim); strip('x', r.z1 - e - .04, r.x0 + e, r.x1 - e, CEIL - .09, .09, .08, trim); strip('z', r.x0 + e + .04, r.z0 + e, r.z1 - e, CEIL - .09, .09, .08, trim); strip('z', r.x1 - e - .04, r.z0 + e, r.z1 - e, CEIL - .09, .09, .08, trim);
    if (w > d) for (let x = r.x0 + 1.55; x < r.x1 - .8; x += (w - 3.1) / Math.round((w - 3.1) / 2.4) - 1e-6) strip('z', x, r.z0 + e, r.z1 - e, CEIL - .17, .17, .17, wood, 'edge'); else for (let z = r.z0 + 1.4; z < r.z1 - .8; z += (d - 2.8) / Math.round((d - 2.8) / 2.4) - 1e-6) strip('x', z, r.x0 + e, r.x1 - e, CEIL - .17, .17, .17, wood, 'edge');
    block(r.x0, CEIL, r.z0, r.x1, EAVE + .2, r.z1);
  }
  // hanging lamps, clear of anyone's head
  for (const [x, z, c, id] of [[-2.9, 2.6, 0, 'liv-ceil'], [2.9, 4.4, 0, 'liv-ceil'], [-8.6, -6.6, 0, 'pro-ceil'], [-3.2, -6.6, 0, 'pro-ceil'], [3.4, -6.0, 0, 'ach-ceil'], [9.6, -6.0, 0, 'ach-ceil'], [-9.3, 1.2, 1, 'gam-ceil'], [9.2, 2.0, 0, 'gar-ceil']] as [number, number, number, string][]) { b.bar([[x, CEIL - .02, z], [x, CEIL - .34, z]], .012, { c: DARK, ink: 'none' }, 5); b.lathe([[.0, .06], [.10, .04], [.24, -.10], [.22, -.11], [0, -.09]], x, CEIL - .36, z, { c: c ? '#ff9adf' : '#ffe0a0', glow: .85, ink: 'hull', lamp: bulb(id) }, 14); }

  for (const x of [-.5, .5]) b.box(.16, WALL_H, .05, x, WALL_H / 2, -3 + T / 2 + .02, { c: '#6b3d22', ink: 'thin' });   // posts behind the television; the left one covers the seam between two walls

  /* ---------- roofs ---------- */
  b.begin('roof');
  /** A tiled slope: from the eave line a-e up to the ridge line, with boards underneath. */
  const slope = (o: number[], u: number[], v: number[], c = TILE) => {
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) * (n[1] < 0 ? -1 : 1); for (let i = 0; i < 3; i++) n[i] /= l; const q = o.map((x, i) => x - n[i] * THICK), add = (p: number[], s: number[]) => p.map((x, i) => x + s[i]), neg = n.map(x => -x), lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v[0], v[1], v[2]), d = n.map(x => x * THICK);
    b.plane(o, u, v, n, { c, fx: FX.SHINGLE, seg: 3 }); b.plane(q, u, v, neg, { c: '#a9764a', fx: FX.GRAIN, seg: 3 });
    b.plane(q, u, d, v.map(x => -x / lv), { c: CREAM, seg: 4 }); b.plane(q, v, d, u.map(x => -x / lu), { c: CREAM, seg: 4 }); b.plane(add(q, u), v, d, u.map(x => x / lu), { c: CREAM, seg: 4 });
    b.polyline([o, add(o, u), add(add(o, u), v), add(o, v)], true); b.polyline([q, add(q, u), add(add(q, u), v), add(q, v)], true, true);
  };
  /** Two slopes on a ridge that runs north-south at x = c. lo/hi: overhang on the west and east eaves, given as [from z, to z] pieces. */
  const ridgeZ = (c: number, half: number, k: number, z0: number, z1: number, west: [number, number, number][], east: [number, number, number][]) => {
    const top = EAVE + half * k; for (const [side, list] of [[-1, west], [1, east]] as [number, [number, number, number][]][]) for (const [a, e, over] of list) { const run = half + over; slope([c + side * run, EAVE - over * k, a], [0, 0, e - a], [-side * run, run * k, 0], side < 0 ? TILE : TILE2); }
    b.box(.26, .10, z1 - z0, c, top - .03, (z0 + z1) / 2, { c: '#8f3a28', fx: FX.GRAIN, seg: 4 }); return top;
  };
  const gable = (half: number, k: number) => {   // facing +z: boarded triangle, round window and framing
    const h = half * k; const y = EAVE + h * .40, r = Math.min(.46, h * .17), z = T / 2, cy = h * .40, hole = Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 - i / 20 * Math.PI * 2; return [Math.cos(a) * r, cy + Math.sin(a) * r]; });   // cut from one outline that runs in to the round window, about it and out again
    b.extrude([[-half - .08, 0], [-.001, 0], ...hole.map(([p, q], i) => [p + (i ? i === 20 ? .001 : 0 : -.001), q]), [.001, 0], [half + .08, 0], [0, h]], T, 0, EAVE, 0, { c: GABLE, ink: 'none' });
    b.box(half * 2 + .16, .16, .09, 0, EAVE - .10, z + .02, { c: BEAM, fx: FX.GRAIN, bottom: true, seg: 3 }); b.box(.14, h * .40 - r - .06, .06, 0, EAVE + .04, z + .02, { c: BEAM, ink: 'thin' }); b.box(half * .92, .13, .06, 0, y + r + .14, z + .02, { c: BEAM, ink: 'thin', bottom: true }); b.box(.14, h - (h * .40 + r + .27) - .12, .06, 0, y + r + .27, z + .02, { c: BEAM, ink: 'thin' });
    b.at(0, y, z, 0, () => { b.lathe([[r - .01, -.10], [r + .10, -.06], [r + .10, .07], [r - .01, .08], [r - .01, -.10]], 0, 0, 0, { c: CREAM, ink: 'hull' }, 20, false); b.box(.045, .05, r * 1.96, 0, .02, 0, { c: CREAM, ink: 'none' }); b.box(r * 1.96, .05, .045, 0, .02, 0, { c: CREAM, ink: 'none' }); }, Math.PI / 2); b.pane(r * 2, r * 2, 0, y, 0);
  };
  const kMain = .72, kLiv = .51, kWing = .68, main = EAVE + 4 * kMain;
  slope([-13 - OVER, EAVE - OVER * kMain, -11 - OVER], [26 + OVER * 2, 0, 0], [0, (4 + OVER) * kMain, 4 + OVER], TILE2); slope([-13 - OVER, EAVE, -3], [26 + OVER * 2, 0, 0], [0, 4 * kMain, -4]); b.box(26 + OVER * 2, .10, .26, 0, main - .03, -7, { c: '#8f3a28', fx: FX.GRAIN, seg: 4 });
  ridgeZ(0, 5.5, kLiv, -6.95, 8 + OVER, [[-6.95, 6.02, 0], [6.02, 8 + OVER, OVER]], [[-6.95, 7.02, 0], [7.02, 8 + OVER, OVER]]); ridgeZ(-9.25, 3.75, kWing, -6.7, 5.5 + OVER, [[-3.0, 5.5 + OVER, OVER], [-6.7, -3.0, 0]], [[-6.7, 5.5 + OVER, 0]]); ridgeZ(9.25, 3.75, kWing, -6.7, 6.5 + OVER, [[-6.7, 6.5 + OVER, 0]], [[-3.0, 6.5 + OVER, OVER], [-6.7, -3.0, 0]]);
  b.at(0, 0, 8, 0, () => gable(5.5, kLiv)); b.at(-9.25, 0, 5.5, 0, () => gable(3.75, kWing)); b.at(9.25, 0, 6.5, 0, () => gable(3.75, kWing)); b.at(-13, 0, -7, -Math.PI / 2, () => gable(4, kMain)); b.at(13, 0, -7, Math.PI / 2, () => gable(4, kMain));
  // chimney
  b.box(.96, 2.6, .78, -9.9, 4.2, -8.7, { c: '#b8694c', fx: FX.BRICK, seg: 1 }); b.box(1.14, .14, .96, -9.9, 6.78, -8.7, { c: '#8a4a38', bottom: true }); for (const x of [-10.13, -9.67]) b.cyl(.13, .11, .30, x, 6.92, -8.7, { c: '#c8643c', top: '#3a2114', ink: 'hull' }, 10);
  // a small canopy on brackets over the front door
  b.at(front.c, 0, 8 + T / 2, 0, () => { const w = 1.02, k = .56, y = 2.55, z = 1.05; slope([-w, y, 0], [0, 0, z], [w, w * k, 0]); slope([w, y, 0], [0, 0, z], [-w, w * k, 0], TILE2); b.box(.16, .07, z, 0, y + w * k - .02, z / 2, { c: '#8f3a28', ink: 'thin' }); b.extrude([[-w + .12, 0], [w - .12, 0], [0, (w - .12) * k]], .05, 0, y - .06, z - .10, { c: GABLE, ink: 'thin' }); for (const s of [-1, 1]) { b.box(.08, .08, z - .08, s * (w - .14), y - .12, z / 2, { c: BEAM, bottom: true, ink: 'thin' }); b.bar([[s * (w - .14), y - .66, .02], [s * (w - .14), y - .10, z - .30]], .035, { c: BEAM, ink: 'hull' }, 6); } });
  // for a camera outdoors the roof is simply out of bounds
  for (const [x0, z0, x1, z1] of [[-13, -11, 13, -3], [-13, -3, -5.5, 5.5], [-5.5, -3, 5.5, 8], [5.5, -3, 13, 6.5]]) { const inX = roomAt((x0 + x1) / 2, z1 + .5) === 'outside' ? OVER : 0; block(x0 - (x0 === -13 ? OVER : 0), EAVE - .2, z0 - (z0 === -11 ? OVER : 0), x1 + (x1 === 13 ? OVER : 0), EAVE + 2.9, z1 + inX); }
  return blocks;
}

/** Climbing roses on laths, against the wall behind the skill plaques. */
function trellis(b: MeshBatch): void {
  const W = 3.6, H = 2.3, k: Look = { c: '#e2cfa8', ink: 'thin', bottom: true }; for (let i = 0; i <= 6; i++) b.box(.05, H, .03, i / 6 * W - W / 2, .10, .03, k); for (let i = 0; i < 5; i++) b.box(W + .1, .05, .03, 0, .30 + i * .47, .055, k);
  b.at(0, 0, .05, 0, () => ivy(b, { from: [-1.5, 1.5], to: [-1.9, 1.9, 2.5], keep: [], seed: 31, length: 34, bloom: '#ef7f6a' }));
}

/** An opening between two rooms, or a room and the garden. Doors count while they are not fully shut. */
export interface Portal { a: RoomId; b: RoomId; box: [number, number, number, number, number, number]; id?: string; /** the glass in it, which shows the other side even when it is closed */ shut?: Portal['box'] }
export const PORTALS: Portal[] = [
  ...DOORS.map((d): Portal => ({ a: d.rooms[0], b: d.rooms[1], id: d.id, box: d.axis === 'x' ? [d.c - .62, 0, d.at - .1, d.c + .62, DOOR_H, d.at + .1] : [d.at - .1, 0, d.c - .62, d.at + .1, DOOR_H, d.c + .62], shut: d.axis === 'x' ? [d.c - .31, DOOR_PANE.y, d.at - .05, d.c + .31, DOOR_PANE.y + DOOR_PANE.h, d.at + .05] : [d.at - .05, DOOR_PANE.y, d.c - .31, d.at + .05, DOOR_PANE.y + DOOR_PANE.h, d.c + .31] })),
  ...WINDOWS.map((v): Portal => ({ a: v.room, b: 'outside', box: v.axis === 'x' ? [v.c - v.w / 2, v.y, v.at - .1, v.c + v.w / 2, v.y + v.h, v.at + .1] : [v.at - .1, v.y, v.c - v.w / 2, v.at + .1, v.y + v.h, v.c + v.w / 2] })),
  { a: 'garage', b: 'outside', id: 'gate', box: [GATE.x - .1, 0, GATE.z0, GATE.x + .1, GATE.h, GATE.z1], shut: [GATE.x - .05, GATE.h * .63, GATE.z0, GATE.x + .05, GATE.h * .77, GATE.z1] },
  ...([['living', [-4.2, .9, 7.9, -.9, 2.3, 8.1]], ['living', [3.92, 1, 7.9, 4.92, 2.2, 8.1]], ['gaming', [-11.65, 1, 5.4, -7.15, 2.1, 5.6]], ['garage', [6.8, 1.1, 6.4, 11.7, 2.1, 6.6]], ['garage', [12.9, 1.1, -1.65, 13.1, 2.1, -.35]], ['achievements', [12.9, 1, -9.75, 13.1, 2.3, -4.25]]] as [RoomId, Portal['box']][]).map(([a, box]): Portal => ({ a, b: 'outside', box })),
];
