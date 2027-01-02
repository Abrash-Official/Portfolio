import { MeshBatch, FX, MAT } from './MeshBatch';
import { bush as growBush, fern, houseplant, pebbles, rock, toadstools, tree as growTree } from './procedural';
import type { Look } from './MeshBatch';
import type { CollisionSystem } from './CollisionSystem';
import type { UV } from './Atlas';
import { BONE, BOWLS, CAT_BED, GATE, ISLAND, groundAt, islandAt, STEPS, trophyAt } from './layout';
import { beach } from './beach';
import { bulb, LIGHTS, SWITCHES } from './lights';
import { achievements } from '../data/portfolioData';
import type { RoomId } from './layout';

/** Something the visitor can use. `spot` is where he stands to use it; `box` is what a click or tap has to hit. */
export interface Interactable { id: string; kind: string; room: RoomId; label: string; spot: [number, number]; r: number; anchor: [number, number, number]; box: [number, number, number, number, number, number]; ref?: string; /** only offered when he stands still and looks at it, and nothing else is in reach */ shy?: boolean; /** no marker over it */ quiet?: boolean; /** hangs under the ceiling, so it is only there when the roof is on */ lid?: boolean }
export interface SeatDef { x: number; z: number; height: number; yaw: number; recline?: number; zoom?: string; /** stand here first, so he goes round the chair */ entry?: [number, number]; /** collider switched off while he gets in and out */ chair?: string; /** a place to lie down */ lie?: { yaw: number; dx: number; dz: number; dy?: number }; /** he leans on his knees here */ hunch?: number }
export interface Build { b: MeshBatch; col: CollisionSystem; uv: Record<string, UV>; add: (i: Interactable) => void; seats: Record<string, SeatDef> }

const WOOD = '#8a5532', DARK = '#5a3620', PALE = '#d6a56b', CREAM = '#f3e3c3', METAL = '#8f97a3', STEEL = '#5b6270', BLACK = '#25222b', LEAF = '#6f9a45', LEAF2 = '#8fb552', POT = '#c8643c', GOLD = '#f2b93f', NAVY = '#2a2f5c', RUST = '#c65f3a', TEAL = '#3f8f8c';
const grain = (c: string, o: Partial<Look> = {}): Look => ({ c, fx: FX.GRAIN, ...o });
const hull = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', ...o });

/** A box collider and pick box from a centre and size. */
const pick = (x: number, z: number, w: number, d: number, h: number, y = 0): Interactable['box'] => [x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2];

/* ---------- small props ---------- */
export function plant(o: Build, x: number, z: number, s = 1, kind = 0, y = 0): void {
  const { b } = o; if (!y) o.col.add(x, z, .42 * s, .42 * s);
  b.lathe([[.13 * s, 0], [.20 * s, .30 * s], [.225 * s, .30 * s], [.225 * s, .36 * s], [.17 * s, .36 * s], [.16 * s, .32 * s], [0, .32 * s]], x, y, z, hull(POT, { top: '#4a3222' }), 12, false);
  if (kind === 0) for (let i = 0; i < 7; i++) { const a = i * 2.4, l = (.34 + .16 * Math.sin(i * 3)) * s, h = (.62 + .30 * Math.cos(i * 1.7)) * s; b.bar([[x, y + .32 * s, z], [x + Math.sin(a) * l * .35, y + .32 * s + h * .6, z + Math.cos(a) * l * .35], [x + Math.sin(a) * l * .8, y + .32 * s + h, z + Math.cos(a) * l * .8]], .013 * s, { c: '#4f7a35', fx: FX.LEAF, ink: 'none' }, 4, 3); b.ball(.15 * s, .035 * s, .22 * s, x + Math.sin(a) * l, y + .33 * s + h, z + Math.cos(a) * l, { c: i % 2 ? LEAF : LEAF2, fx: FX.LEAF, ink: 'hull' }, 0, 6); }
  else if (kind === 1) { const at = b.world(x, y, z); houseplant(b, x, y + .34 * s, z, s, 200 + Math.round(at.x * 7 + at.z * 13)); }
  else for (let i = 0; i < 9; i++) { const a = i * .698 + .2, t = i % 3; b.bar([[x, y + .32 * s, z], [x + Math.sin(a) * .06 * s, y + (.6 + t * .1) * s, z + Math.cos(a) * .06 * s], [x + Math.sin(a) * (.20 + t * .05) * s, y + (.74 + t * .16) * s, z + Math.cos(a) * (.20 + t * .05) * s]], .026 * s, { c: t ? '#7aa04a' : '#5f8a3c', fx: FX.LEAF, ink: 'hull' }, 5, 4); }
}
export function books(o: Build, x: number, y: number, z: number, n: number, seed: number, h = .24): void {
  const cols = ['#b8493a', '#e0a23c', '#3f7f86', '#5e4a8c', '#7f9a4a', '#d9c39a', '#2f4a78']; let p = 0;
  for (let i = 0; i < n; i++) { const w = .035 + ((seed * 7 + i * 13) % 5) * .008, k = h * (.78 + ((seed + i * 5) % 4) * .07); o.b.box(w, k, .17, x + p + w / 2, y, z, { c: cols[(seed + i * 3) % 7], ink: 'thin' }); p += w + .003; }
}
function mug(o: Build, x: number, y: number, z: number, c: string): void { o.b.cyl(.036, .040, .085, x, y, z, hull(c, { top: '#3a2114' }), 9); }
/** A framed picture; the caller has already turned the batch so that +z faces the room. */
function frame(o: Build, w: number, h: number, x: number, y: number, z: number, uv: UV, c = DARK, glow = 0): void { o.b.box(w + .12, h + .12, .05, x, y - h / 2 - .06, z + .025, grain(c)); o.b.decal(w, h, x, y, z + .056, uv, glow); }
function lampPost(o: Build, id: string, x: number, z: number, h = 1.7): void { const { b } = o; b.veiled(() => { b.cyl(.09, .07, .10, x, 0, z, hull(BLACK), 8); b.bar([[x, .1, z], [x, h, z]], .028, hull(BLACK), 6); b.box(.20, .26, .20, x, h, z, { c: '#ffe2a0', glow: .9, lamp: bulb(id) }); b.box(.27, .05, .27, x, h + .26, z, { c: BLACK }); b.cyl(.10, 0, .10, x, h + .31, z, hull(BLACK), 6); }); o.col.add(x, z, .18, .18); }
/** A place to sit. He walks to a spot in front of it first; what stands there lets him through while he gets on and off. */
export function seat(o: Build, id: string, room: RoomId, label: string, x: number, z: number, height: number, yaw: number, r: number, box: Interactable['box'], recline = .06, /** where to step in, if not from the front */ entry?: [number, number]): void {
  const fx = Math.sin(yaw), fz = Math.cos(yaw); o.seats[id] = { x, z, height, yaw, recline, entry: entry ?? [x + fx * .58, z + fz * .58], chair: 'seat-' + id }; o.add({ id, kind: 'seat', room, label, spot: entry ? [entry[0], entry[1]] : [x + fx * .62, z + fz * .62], r, anchor: [x, groundAt(x, z) + height + .72, z], box, ref: id });
}
/** Everything that switches a light: the lamps themselves and the plates on the walls. */
export function switches(o: Build): void {
  for (const { id, room, name, use: u } of LIGHTS) if (u) { const [x, y, z] = u.anchor, [w, h, d] = u.size; o.add({ id: id === 'liv-floor' ? 'lamp' : id, kind: 'light', room, label: name, spot: u.spot, r: u.r ?? .8, anchor: u.anchor, box: [x - w / 2, y - h, z - d / 2, x + w / 2, y + .06, z + d / 2], ref: id, quiet: true, lid: u.lid }); }
  for (const { room, x, z, yaw } of SWITCHES) { const s = Math.sin(yaw), c = Math.cos(yaw); o.add({ id: 'switch-' + room, kind: 'switch', room, label: 'Light switch', spot: [x + s * .60, z + c * .60], r: .82, anchor: [x + s * .05, 1.52, z + c * .05], box: [x - .16, 1.0, z - .16, x + .16, 1.46, z + .16], ref: room }); }
}
function star(r: number, q = .42): number[][] { return Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * q : r; return [Math.cos(a) * k, Math.sin(a) * k]; }); }

/* ---------- living room ---------- */
export function living(o: Build): void {
  const { b, col } = o;
  // rug
  b.slab(-2.55, -1.25, 2.55, 2.95, .012, { c: '#2f4a72', fx: FX.CARPET, seg: .8 }, true); b.slab(-2.35, -1.05, 2.35, 2.75, .018, { c: '#ead9b3', fx: FX.CARPET, seg: .8 }); b.slab(-2.05, -.75, 2.05, 2.45, .024, { c: '#c8643c', fx: FX.CARPET, seg: .8 }); b.slab(-1.75, -.45, 1.75, 2.15, .030, { c: '#e9c98f', fx: FX.CARPET, seg: .8 });
  // sofa, facing the television (north)
  b.at(0, 0, 2.32, Math.PI, () => {
    b.rbox(2.72, .30, .96, 0, .08, 0, .08, hull(RUST)); for (const s of [-1, 1]) b.rbox(.28, .64, 1.0, s * 1.30, .06, 0, .12, hull(RUST));
    b.rbox(2.60, .70, .27, 0, .22, -.42, .12, hull(RUST)); for (const i of [-1, 0, 1]) { b.rbox(.76, .19, .66, i * .77, .33, .12, .07, hull('#dd7b4f', { top: '#e2895c' }), .02); b.rbox(.74, .42, .20, i * .77, .47, -.25, .08, hull('#dd7b4f'), .03); }
    b.at(.98, .52, -.08, -.35, () => b.rbox(.40, .38, .15, 0, 0, 0, .07, hull('#f0d8a4'), .05), -.35); b.at(-1.0, .52, -.06, .4, () => b.rbox(.38, .36, .15, 0, 0, 0, .07, hull('#3f7f86'), .05), -.35);
    for (const [x, z] of [[-1.2, .38], [1.2, .38], [-1.2, -.42], [1.2, -.42]]) b.cyl(.035, .045, .09, x, 0, z, hull(DARK), 7);
  });
  col.add(0, 2.42, 2.90, .80);
  o.seats.sofa = { x: 0, z: 2.10, height: .50, yaw: Math.PI, recline: .13, zoom: 'tv' };
  o.add({ id: 'sofa', kind: 'seat', room: 'living', label: 'Sit down', spot: [0, 1.55], r: 1.75, anchor: [0, 1.15, 2.1], box: pick(0, 2.32, 2.9, 1.05, .95), ref: 'sofa' });
  // coffee table
  b.rbox(1.5, .07, .74, 0, .34, .30, .03, hull(PALE)); b.box(1.3, .04, .56, 0, .13, .30, grain(WOOD)); for (const [x, z] of [[-.66, .02], [.66, .02], [-.66, .58], [.66, .58]]) b.box(.06, .34, .06, x, 0, z, grain(WOOD));
  b.at(-.34, .41, .26, .3, () => { b.box(.30, .035, .22, 0, 0, 0, { c: '#3f7f86', ink: 'thin' }); b.box(.26, .035, .20, .01, .035, .005, { c: '#e0a23c', ink: 'thin' }); }); mug(o, .20, .41, .42, '#f3e3c3'); b.lathe([[.05, 0], [.09, .07], [.05, .15], [.06, .17]], .48, .41, .22, hull('#7fb0ae'), 10); b.ball(.10, .09, .10, .48, .64, .22, { c: '#e88a9a', top: '#f5b3bd', fx: FX.LEAF, ink: 'hull' }, .2, 6);
  Object.assign(col.add(0, .30, 1.50, .74), { top: .41, flat: true });
  // television on a low cabinet
  b.box(2.9, .46, .48, -.05, .06, -2.62, grain(WOOD, { top: PALE })); b.box(2.7, .06, .40, -.05, 0, -2.62, { c: DARK, ink: 'none' }); for (const i of [-1, 0, 1]) { b.box(.86, .32, .03, -.05 + i * .93, .13, -2.365, grain('#a86c40')); b.ball(.022, .022, .022, -.05 + i * .93, .30, -2.34, { c: GOLD, ink: 'none' }, 0, 5); }
  b.box(.60, .03, .26, -.05, .52, -2.62, { c: BLACK }); b.box(.12, .12, .06, -.05, .55, -2.64, { c: BLACK, ink: 'none' }); b.box(2.24, 1.30, .07, -.05, .64, -2.64, { c: BLACK });
  books(o, -1.36, .52, -2.62, 5, 3, .22); b.box(.36, .07, .24, 1.12, .52, -2.60, { c: BLACK, ink: 'thin' }); b.box(.012, .02, .01, 1.0, .55, -2.475, { c: '#7de8a0', glow: 1, fx: FX.LED, ink: 'none' });
  col.add(-.05, -2.62, 2.9, .5);
  o.add({ id: 'tv', kind: 'tv', room: 'living', label: 'Watch Smart TV', spot: [-.05, -1.45], r: 1.35, anchor: [-.05, 2.08, -2.6], box: pick(-.05, -2.62, 2.9, .5, 2.0) });
  // floor lamp
  b.cyl(.17, .15, .04, 1.98, 0, 2.55, hull(BLACK), 12); b.bar([[1.98, .04, 2.55], [1.98, 1.42, 2.55]], .018, hull('#8a6a3a'), 6); col.add(1.98, 2.55, .3, .3);
  // portrait and motto on the wall behind the television
  b.withBone(BONE.WALL + 1, () => frame(o, .78, 1.14, -2.42, 1.42, -2.92, o.uv.portrait, '#a8733a')); b.withBone(BONE.WALL + 2, () => frame(o, .78, 1.14, 2.34, 1.42, -2.92, o.uv.quote, '#a8733a'));
  o.add({ id: 'portrait', kind: 'about', room: 'living', label: 'About me', spot: [-2.42, -2.1], r: .95, anchor: [-2.42, 2.12, -2.9], box: pick(-2.42, -2.9, .95, .2, 1.3, .78) });
  // bookcase on the west wall
  b.at(-5.22, 0, -.55, Math.PI / 2, () => {
    const W = 2.3; b.box(W, 1.62, .06, 0, 0, -.13, grain(DARK)); for (const x of [-W / 2, 0, W / 2]) b.box(.06, 1.62, .32, x, 0, 0, grain(WOOD)); for (const y of [0, .40, .80, 1.20, 1.58]) b.box(W, .05, .32, 0, y, 0, grain(WOOD, { top: PALE }));
    books(o, -1.08, .05, 0, 17, 1, .32); books(o, -1.08, .45, 0, 12, 4, .31); books(o, .06, .85, 0, 18, 2, .31); books(o, .06, .05, 0, 13, 5, .30); books(o, -1.08, 1.25, 0, 17, 6, .30); b.ball(.10, .10, .10, .72, .56, .02, hull('#5f97b0'), 0, 8); b.cyl(.06, .02, .05, .72, .45, .02, hull(GOLD), 8); b.rbox(.26, .17, .18, .45, .45, .02, .03, hull('#d9c39a')); b.lathe([[.05, 0], [.08, .08], [.04, .17], [.05, .20]], -.35, .85, 0, hull('#c8643c'), 9); b.rbox(.30, .18, .2, .84, 1.25, 0, .03, hull('#7f9a4a'));
  });
  plant(o, -5.18, -1.30, .62, 0, 1.63); col.add(-5.22, -.55, .36, 2.36);
  o.add({ id: 'books', kind: 'about', room: 'living', label: 'What drives me', spot: [-4.45, -.55], r: 1.0, anchor: [-5.1, 1.85, -.3], box: pick(-5.22, -.55, .4, 2.36, 1.65), ref: 'pillars' });
  // sideboard with a record player by the garage wall
  b.box(.44, .62, 1.7, 5.12, .05, .15, grain('#9a6238', { top: PALE })); for (const z of [-.42, .15, .72]) b.box(.03, .46, .50, 4.89, .12, z, grain('#b67c4c')); b.box(.38, .10, .46, 5.12, .67, -.25, grain(DARK)); b.cyl(.15, .15, .015, 5.12, .775, -.27, { c: BLACK, ink: 'none' }, 14); b.cyl(.045, .045, .02, 5.12, .78, -.27, { c: RUST, ink: 'none' }, 9); b.bar([[5.24, .80, -.08], [5.18, .82, -.20]], .008, { c: METAL, ink: 'none' }, 4); plant(o, 5.14, .26, .50, 1, .67); col.add(5.12, .15, .46, 1.72);
  o.add({ id: 'record', kind: 'record', room: 'living', label: 'Record player', spot: [4.55, -.30], r: .85, anchor: [5.05, 1.20, -.26], box: [4.85, .60, -.55, 5.36, 1.0, .05] });
  // reading nook in the south-west corner: round table and two stools; in the other corner a cushion for the cat
  b.cyl(.05, .05, .60, -3.7, 0, 6.35, hull(WOOD), 8); b.cyl(.28, .06, .06, -3.7, 0, 6.35, hull(WOOD), 12); b.cyl(.55, .55, .05, -3.7, .60, 6.35, hull(PALE), 18); mug(o, -3.86, .65, 6.24, '#c65f3a'); b.at(-3.54, .65, 6.45, .5, () => { b.box(.30, .02, .21, 0, 0, 0, { c: '#fdf6e4', ink: 'thin' }); b.box(.012, .03, .21, 0, 0, 0, { c: '#c65f3a', ink: 'none' }); }); col.add(-3.7, 6.35, .92, .92);
  for (const [x, z] of [[-4.55, 6.0], [-3.0, 6.95]]) { b.cyl(.20, .20, .08, x, .36, z, hull(TEAL, { top: '#5aa8a2' }), 12); for (let i = 0; i < 3; i++) { const a = i * 2.09; b.bar([[x + Math.sin(a) * .13, .36, z + Math.cos(a) * .13], [x + Math.sin(a) * .20, 0, z + Math.cos(a) * .20]], .022, hull(WOOD), 5); } }
  ([['stool1', -4.55, 6.0, 2.7], ['stool2', -3.0, 6.95, 2.0]] as [string, number, number, number][]).forEach(([id, x, z, yaw]) => { Object.assign(col.add(x, z, .34, .34, 'seat-' + id), { top: .44, flat: true }); seat(o, id, 'living', 'Sit at the round table', x, z, .44, yaw, .85, pick(x, z, .5, .5, .62)); });
  b.rbox(.74, .13, .58, CAT_BED[0], 0, CAT_BED[1], .06, hull('#3f7f86', { top: '#5aa09c' }), .02); col.add(CAT_BED[0], CAT_BED[1], .66, .5, 'seat-catbed');
  // the cat's bowls on a mat; what is in them sits on a bone, so it can go down
  { const [fx, fz] = BOWLS.food, [wx, wz] = BOWLS.water, zc = (fz + wz) / 2, bowl = (x: number, z: number, c: string, top: string) => b.lathe([[.082, 0], [.112, .058], [.118, .066], [.106, .070], [.078, .020], [0, .018]], x, 0, z, hull(c, { top }), 16); b.slab(fx - .23, zc - .50, fx + .23, zc + .50, .016, { c: '#d6a56b', fx: FX.CARPET }, true); b.slab(fx - .19, zc - .46, fx + .19, zc + .46, .022, { c: '#f0dfb8', fx: FX.CARPET });
    bowl(fx, fz, '#c65f3a', '#e3a07e'); bowl(wx, wz, '#3f7f86', '#9cc8c4');
    b.withBone(BONE.FOOD, () => { b.ball(.094, .030, .094, fx, .036, fz, { c: '#7d4e2a', top: '#96613a', ink: 'none' }, 0, 7); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = .020 * Math.sqrt(i); b.ball(.0155, .010, .0135, fx + Math.sin(a) * r, .068 - r * r * 3.4, fz + Math.cos(a) * r, { c: ['#b57a45', '#a0683a', '#c98f56'][i % 3], ink: 'none' }, 0, 4); } });
    b.withBone(BONE.WATER, () => { b.cyl(.100, .100, .003, wx, .055, wz, { c: '#8fd0e0', top: '#9adbe8', ink: 'none' }, 16); b.bar([[wx - .055, .0595, wz - .035], [wx - .030, .0595, wz - .060], [wx + .012, .0595, wz - .066]], .004, { c: '#f2fdff', ink: 'none' }, 4, 5); });
    Object.assign(col.add(fx, zc, .30, .74, 'seat-bowls'), { top: .09 }); o.add({ id: 'bowls', kind: 'bowls', room: 'living', label: 'Cat bowls', spot: [4.36, zc], r: .95, anchor: [fx, .50, zc], box: pick(fx, zc, .46, 1.0, .30) }); }
  plant(o, -5.05, 7.4, 1.05, 0); plant(o, 5.0, 7.55, .9, 2); plant(o, -4.95, 2.45, .8, 1); plant(o, 5.05, -2.45, .85, 0);
  // door mat inside, runner outside
  b.at(2.6, 0, 7.25, 0, () => { b.slab(-.62, -.36, .62, .36, .014, { c: '#7f9a4a', fx: FX.CARPET, seg: .7 }, true); });
}

/* ---------- projects studio ---------- */
export function projectsRoom(o: Build): void {
  const { b, col, uv } = o;
  b.slab(-9.1, -10.2, -3.9, -6.9, .014, { c: '#2e5560', fx: FX.CARPET, seg: .8 }, true); b.slab(-8.85, -9.95, -4.15, -7.15, .02, { c: '#d8c79b', fx: FX.CARPET, seg: .8 }); b.slab(-8.6, -9.7, -4.4, -7.4, .026, { c: '#3f7f86', fx: FX.CARPET, seg: .8 });
  // workstation against the north wall
  b.at(-6.5, 0, -10.42, 0, () => {
    b.box(2.7, .06, .86, 0, .70, 0, grain(PALE, { top: '#e0b57e' })); for (const s of [-1, 1]) { b.box(.07, .70, .74, s * 1.26, 0, 0, grain(DARK)); } b.box(.50, .52, .66, 1.0, .16, -.02, grain(WOOD)); for (const y of [.20, .37, .54]) b.box(.42, .13, .02, 1.0, y, .32, grain('#a86c40'));
    for (const [x, ry, k] of [[-.46, .16, 'code'], [.46, -.16, 'train']] as [number, number, string][]) b.at(x, .76, -.17, ry, () => { b.box(.26, .02, .18, 0, 0, 0, { c: BLACK, ink: 'thin' }); b.box(.05, .16, .04, 0, .02, -.03, { c: BLACK, ink: 'none' }); b.box(.88, .55, .045, 0, .13, 0, { c: BLACK }); b.decal(.82, .49, 0, .405, .0245, uv[k], 1); });
    b.box(.62, .025, .21, -.05, .76, .23, { c: '#e9e2d2', ink: 'thin' }); for (let r = 0; r < 3; r++) b.box(.56, .012, .045, -.05, .784, .165 + r * .062, { c: '#b9b2a4', ink: 'none' }); b.rbox(.07, .03, .11, .42, .76, .24, .014, hull('#e9e2d2')); mug(o, -.92, .76, .16, '#3f8f8c'); books(o, -1.24, .76, -.2, 5, 2, .22);
    b.cyl(.07, .07, .02, 1.12, .76, -.2, hull(RUST), 9); b.bar([[1.12, .78, -.2], [1.18, 1.06, -.24], [.98, 1.22, -.08]], .012, hull(RUST), 5); b.at(.95, 1.17, -.05, .6, () => b.cyl(.085, .035, .10, 0, 0, 0, hull('#f0a050', { glow: .55, lamp: bulb('pro-desk') }), 10), .6);
    b.rbox(.24, .46, .50, -1.0, .02, .02, .03, hull('#30304a')); for (let i = 0; i < 4; i++) b.box(.012, .03, .03, -.875, .12 + i * .08, .16, { c: ['#7de8ff', '#ff6fd0', '#7de8a0', '#ffd27a'][i], glow: 1, fx: FX.LED, ink: 'none' });
  });
  col.add(-6.5, -10.42, 2.72, .88);
  // the chair he can sit on
  chair(o, -6.52, -9.48, Math.PI, '#2f7f86', 'desk'); o.seats.desk = { x: -6.52, z: -9.50, height: .47, yaw: Math.PI, recline: .02, zoom: 'desk', entry: [-5.72, -9.72], chair: 'seat-desk' };
  o.add({ id: 'desk', kind: 'seat', room: 'projects', label: 'Sit at the workstation', spot: [-6.5, -8.85], r: 1.35, anchor: [-6.5, 1.72, -10.1], box: [-7.9, 0, -10.9, -5.1, 1.5, -9.1], ref: 'desk' });
  // whiteboard, posters
  b.at(0, 0, -10.92, 0, () => { b.box(2.62, 1.44, .05, -10.15, .80, .03, { c: '#aeb6bd' }); b.decal(2.5, 1.33, -10.15, 1.52, .058, uv.whiteboard, .30); b.box(1.2, .04, .10, -10.15, .77, .08, { c: '#8f97a3', ink: 'thin' }); frame(o, 1.72, 1.23, -3.05, 1.50, 0, uv.labposter); });
  o.add({ id: 'whiteboard', kind: 'lab', room: 'projects', label: 'Read the whiteboard', spot: [-10.15, -10.0], r: 1.1, anchor: [-10.15, 2.42, -10.9], box: pick(-10.15, -10.9, 2.6, .2, 1.5, .78) });
  o.add({ id: 'labposter', kind: 'lab', room: 'projects', label: 'AI & Vision Lab', spot: [-3.05, -10.0], r: 1.1, anchor: [-3.05, 2.32, -10.9], box: pick(-3.05, -10.9, 1.9, .2, 1.4, .8) });
  // server rack with blinking lights
  b.at(-12.46, 0, -8.1, Math.PI / 2, () => { b.box(.92, 1.98, .82, 0, 0, 0, { c: '#2b2d44', top: '#3a3d58' }); for (let i = 0; i < 8; i++) { const y = .12 + i * .225; b.box(.78, .17, .03, 0, y, .42, { c: i % 3 === 1 ? '#3f4468' : '#363a59', ink: 'thin' }); for (let k = 0; k < 6; k++) b.box(.026, .026, .012, -.30 + k * .055, y + .07, .44, { c: ['#7de8a0', '#7de8ff', '#ffb84a'][(i + k) % 3], glow: 1, fx: FX.LED, ink: 'none' }); b.box(.20, .05, .012, .20, y + .06, .44, { c: '#1d1f33', ink: 'none' }); } });
  col.add(-12.46, -8.1, .84, .94); plant(o, -12.45, -10.35, 1.1, 0); plant(o, -12.5, -3.65, .95, 2); plant(o, -1.05, -10.35, 1.0, 1);
  // three display pedestals
  ([['project0', 'project:0', 'RAG Chatbot', -11.1], ['project1', 'project:1', 'Transformer Hub', -8.95], ['labscreen', 'lab', 'AI & Vision Lab', -1.95]] as [string, string, string, number][]).forEach(([u, act, label, x]) => {
    const z = -5.75; b.box(.98, .10, .62, x, 0, z, grain(DARK)); b.box(.86, .52, .50, x, .10, z, grain(CREAM, { top: '#fff3d8' })); b.at(x, .62, z - .02, 0, () => { b.box(1.12, 1.12, .07, 0, .02, 0, { c: BLACK }); b.decal(1.03, 1.03, 0, .58, .038, uv[u], .86); }, -.10); col.add(x, z, .98, .62);
    o.add({ id: u, kind: act === 'lab' ? 'lab' : 'project', room: 'projects', label, spot: [x, z + .92], r: .98, anchor: [x, 2.02, z], box: pick(x, z, 1.1, .6, 1.78), ref: act.split(':')[1] });
  });
  // long bench with robot parts along the west side, floor cushions, cable
  b.box(.70, .05, 1.9, -12.55, .72, -5.6, grain(PALE)); for (const [x, z] of [[-12.84, -6.46], [-12.26, -6.46], [-12.84, -4.74], [-12.26, -4.74]]) b.box(.06, .72, .06, x, 0, z, grain(DARK)); b.box(.26, .16, .34, -12.6, .77, -6.1, { c: METAL }); b.cyl(.09, .09, .24, -12.5, .77, -5.5, hull('#e0a23c'), 10); b.rbox(.30, .20, .42, -12.6, .77, -4.95, .05, hull(TEAL)); b.ball(.03, .03, .03, -12.44, .90, -5.05, { c: '#7de8ff', glow: 1, ink: 'none' }, 0, 5); b.ball(.03, .03, .03, -12.44, .90, -4.88, { c: '#7de8ff', glow: 1, ink: 'none' }, 0, 5); col.add(-12.55, -5.6, .72, 1.92);
  b.rbox(.62, .16, .62, -2.35, 0, -8.3, .07, hull('#e0a23c', { top: '#ecb95c' }), .03); b.rbox(.60, .16, .60, -1.55, 0, -7.7, .07, hull(RUST, { top: '#d97a50' }), .03); ([['cushion1', -2.35, -8.3, .75], ['cushion2', -1.55, -7.7, -.25]] as [string, number, number, number][]).forEach(([id, x, z, yaw]) => { Object.assign(col.add(x, z, .5, .5, 'seat-' + id), { top: .17, flat: true }); seat(o, id, 'projects', 'Sit on the cushion', x, z, .19, yaw, .75, pick(x, z, .64, .64, .30)); });
}
/** A swivel chair whose sitter faces `yaw`. */
function chair(o: Build, x: number, z: number, yaw: number, c: string, id: string, gamer = false): void {
  const { b } = o; b.at(x, 0, z, yaw, () => { for (let i = 0; i < 5; i++) { const a = i * 1.257; b.bar([[0, .10, 0], [Math.sin(a) * .27, .06, Math.cos(a) * .27]], .022, hull(BLACK), 5); b.ball(.032, .032, .032, Math.sin(a) * .28, .032, Math.cos(a) * .28, hull(BLACK), 0, 5); } b.cyl(.03, .03, .30, 0, .08, 0, hull(METAL), 7); b.rbox(.52, .10, .50, 0, .36, 0, .045, hull(c), .01); b.at(0, .46, -.24, 0, () => { b.rbox(gamer ? .50 : .46, gamer ? .82 : .52, .09, 0, .06, 0, .045, hull(c), .02); if (gamer) { b.rbox(.30, .13, .08, 0, .70, .05, .035, hull('#ff6fd0')); b.rbox(.10, .66, .03, 0, .12, .045, .012, { c: '#ff6fd0', ink: 'none' }); } }, -.13); for (const s of [-1, 1]) { b.rbox(.06, .04, .30, s * .29, .60, .02, .018, hull(BLACK)); b.box(.03, .20, .04, s * .29, .41, -.02, { c: BLACK, ink: 'none' }); } }); o.col.add(x, z, .50, .50, 'seat-' + id);
}

/* ---------- achievement gallery ---------- */
export function gallery(o: Build, skillCount: number): void {
  const { b, col, uv } = o;
  b.slab(3.35, -7.9, 9.35, -4.35, .014, { c: '#7c2f3a', fx: FX.CARPET, seg: .8 }, true); b.slab(3.55, -7.7, 9.15, -4.55, .02, { c: '#b8434a', fx: FX.CARPET, seg: .8 });
  // skill plaques on the north wall, lit from above
  b.at(0, 0, -10.92, 0, () => {
    const per = 6; for (let i = 0; i < skillCount; i++) { const row = i < per ? 0 : 1, n = row ? skillCount - per : per, x = 6.35 + ((row ? i - per : i) - (n - 1) / 2) * 1.10, y = row ? .70 : 1.70; b.box(.90, .94, .05, x, y - .47, .03, grain('#a8733a')); b.decal(.80, .84, x, y, .058, uv['skill' + i], .10); }
    b.box(7.2, .05, .14, 6.35, 2.25, .09, { c: GOLD }); for (let i = 0; i < 6; i++) b.cyl(.05, .07, .07, 3.6 + i * 1.10, 2.17, .12, hull('#ffe2a0', { glow: .8, lamp: bulb('ach-pictures') }), 8);
  });
  o.add({ id: 'skills', kind: 'skills', room: 'achievements', label: 'View skills', spot: [6.35, -9.95], r: 2.4, anchor: [6.35, 2.52, -10.9], box: pick(6.35, -10.9, 6.8, .2, 2.0, .2) });
  // three steps of golden trophies, one for each house achievement
  b.box(6.3, .12, 1.72, 6.35, 0, -6.58, grain(DARK, { top: '#6e4328' })); STEPS.y.forEach((y, i) => b.box(6.0, y - .12, i < 2 ? .50 : .54, 6.35, .12, STEPS.z[i] + (i < 2 ? .03 : 0), grain('#a8733a', { top: '#c58d50' }))); col.add(6.35, -6.58, 6.3, 1.72);
  achievements.forEach((_, i) => { const [x, y, z] = trophyAt(i); b.decal(.63, .160, x, y - .095, z + (i < 16 ? .286 : .276), uv['trophy' + i], .15); b.asTrophy(i + 1, () => trophy(o, x, y, z, i + 1)); });
  o.add({ id: 'trophies', kind: 'trophies', room: 'achievements', label: 'House achievements', spot: [6.35, -5.30], r: 2.3, anchor: [6.35, 1.95, -6.6], box: pick(6.35, -6.58, 6.3, 1.72, 1.7) });
  // glass cases for the milestones along the west wall
  [-9.75, -7.85, -5.95].forEach((z, i) => {
    b.at(.42, 0, z, Math.PI / 2, () => { b.box(.86, .82, .74, 0, 0, 0, grain('#6e4328', { top: '#b8434a' })); b.decal(.76, .38, 0, .52, .375, uv['milestone' + i], .18); b.glassBox(.76, .74, .64, 0, .82, 0);
      if (i === 0) { b.cyl(.13, .13, .06, 0, .82, 0, hull(DARK), 10); b.lathe([[.05, 0], [.03, .10], [.12, .22], [.15, .40], [.13, .40], [0, .30]], 0, .88, 0, hull(GOLD), 12); b.bar([[.13, 1.12, 0], [.23, 1.16, 0], [.20, 1.03, 0], [.09, 1.02, 0]], .016, hull(GOLD), 5); b.bar([[-.13, 1.12, 0], [-.23, 1.16, 0], [-.20, 1.03, 0], [-.09, 1.02, 0]], .016, hull(GOLD), 5); }
      else if (i === 1) { b.cyl(.14, .14, .06, 0, .82, 0, hull(DARK), 10); b.ball(.17, .17, .17, 0, 1.12, 0, hull('#f3ead8'), 0, 10); b.ball(.085, .085, .05, 0, 1.13, .14, { c: '#3f8fb8', ink: 'none' }, 0, 8); b.ball(.042, .042, .03, 0, 1.13, .185, { c: BLACK, ink: 'none' }, 0, 6); b.bar([[0, .88, 0], [0, .98, 0]], .03, hull(GOLD), 6); }
      else { b.box(.34, .05, .24, 0, .82, 0, { c: '#3f7f86', ink: 'thin' }); b.box(.30, .05, .22, .01, .87, 0, { c: '#c65f3a', ink: 'thin' }); b.cyl(.09, .10, .07, 0, .92, 0, hull(NAVY), 10); b.at(0, .99, 0, .5, () => b.box(.34, .02, .34, 0, 0, 0, { c: NAVY })); b.bar([[0, 1.01, 0], [.15, 1.0, .10], [.17, .90, .12]], .009, { c: GOLD, ink: 'none' }, 4); }
    }); col.add(.42, z, .76, .88);
  });
  o.add({ id: 'milestones', kind: 'milestones', room: 'achievements', label: 'Career milestones', spot: [1.4, -7.85], r: 1.75, anchor: [.45, 1.95, -7.85], box: [0, 0, -10.2, .85, 1.6, -5.5] });
  // bench, banner stand, plants
  b.rbox(.52, .12, 2.1, 11.9, .38, -6.6, .05, hull('#b8434a', { top: '#c9565a' })); for (const z of [-7.45, -5.75]) b.box(.42, .38, .08, 11.9, 0, z, grain(DARK)); Object.assign(col.add(11.9, -6.6, .54, 2.12, 'seat-bench'), { top: .50, flat: true }); seat(o, 'bench', 'achievements', 'Sit on the bench', 11.86, -7.22, .50, -Math.PI / 2, 1.05, pick(11.9, -6.6, .6, 2.12, .62)); o.seats.bench.recline = .04;
  plant(o, 12.4, -10.35, 1.15, 0); plant(o, 12.4, -3.6, 1.0, 1); plant(o, 2.0, -10.4, .95, 2); plant(o, 10.6, -10.45, .95, 2);
}
/** Four kinds in turn: a cup, a star, a medal with a ribbon, and a laurel round a ball. */
function trophy(o: Build, x: number, y: number, z: number, ach: number): void {
  const { b } = o, k: Look = { c: GOLD, fx: FX.GOLD, ach, ink: 'hull' }, flat: Look = { ...k, ink: 'thin' }, kind = (ach - 1 + Math.floor((ach - 1) / STEPS.per)) % 4; b.box(.22, .075, .22, x, y, z, { c: DARK, ach });
  b.at(x, y + .075, z, 0, () => {
    if (kind === 0) { b.lathe([[.075, 0], [.030, .04], [.025, .12], [.085, .18], [.130, .28], [.135, .38], [.114, .38], [.092, .30], [0, .25]], 0, 0, 0, k, 12); for (const s of [-1, 1]) b.bar([[s * .122, .345, 0], [s * .205, .345, 0], [s * .185, .235, 0], [s * .092, .200, 0]], .014, k, 5); }
    else if (kind === 1) { b.lathe([[.075, 0], [.025, .04], [.025, .16], [.042, .18]], 0, 0, 0, k, 10); b.extrude(star(.165), .066, 0, .315, 0, { ...k, ink: 'edge' }); }
    else if (kind === 2) { b.lathe([[.075, 0], [.025, .04], [.022, .13], [.040, .15]], 0, 0, 0, k, 10); b.at(0, .285, -.022, 0, () => { b.lathe([[0, -.004], [.140, 0], [.150, .020], [.140, .040], [.112, .044], [.108, .034], [0, .034]], 0, 0, 0, k, 18); }, Math.PI / 2); b.extrude(star(.072), .018, 0, .285, .020, flat); }
    else { b.lathe([[.075, 0], [.030, .04], [.030, .09], [.055, .12]], 0, 0, 0, k, 10); b.ball(.088, .088, .088, 0, .265, 0, k, 0, 8); for (const s of [-1, 1]) { const leaf = (t: number): [number, number] => [s * (.045 + .125 * Math.sin(t * 2.3)), .12 + .30 * t]; b.bar([0, .25, .5, .75, 1].map(t => [...leaf(t), 0] as [number, number, number]), .010, flat, 4); for (const t of [.3, .55, .8, 1]) { const [u, v] = leaf(t); b.ball(.030, .018, .014, u + s * .016, v + .010, 0, flat, 0, 5); } } }
  });
}

/* ---------- arcade lounge ---------- */
export function arcade(o: Build): void {
  const { b, col, uv } = o;
  b.slab(-12.3, -1.0, -6.5, 3.0, .012, { c: '#2b2358', fx: FX.CARPET, seg: .7 }, true); b.slab(-12.1, -.8, -6.7, 2.8, .017, { c: '#e0609f', fx: FX.CARPET, seg: .7 }); b.slab(-12.0, -.7, -6.8, 2.7, .022, { c: '#4b3c9a', fx: FX.CARPET, seg: .7 }); b.slab(-10.9, .1, -7.9, 1.9, .026, { c: '#3fa7a8', fx: FX.CARPET, seg: .7 }); b.slab(-10.8, .2, -8.0, 1.8, .030, { c: '#584ab0', fx: FX.CARPET, seg: .7 });
  ([['snake', -11.35, '#1fae98', '#167a6c'], ['breaker', -9.35, '#d8487c', '#9c2f5a']] as [string, number, string, string][]).forEach(([id, x, c, dark]) => {
    b.at(x, 0, -2.40, 0, () => {   // cabinet: a side profile pushed out to its width
      const side = [[-.40, 0], [.40, 0], [.40, .78], [.48, .92], [.20, 1.06], [.10, 1.62], [.34, 1.72], [.34, 1.98], [-.40, 1.98]]; b.at(0, 0, 0, -Math.PI / 2, () => { for (const s of [-1, 1]) b.extrude(side, .06, 0, 0, s * .43, { c, px: dark }); });
      b.box(.80, .78, .72, 0, 0, 0, { c: '#2a2540', ink: 'none' }); b.box(.80, 1.20, .30, 0, .78, -.22, { c: '#2a2540', ink: 'none' }); b.box(.80, .24, .64, 0, 1.74, .0, { c: '#2a2540', ink: 'none' });
      b.at(0, 1.33, .165, 0, () => { b.box(.78, .62, .02, 0, -.31, -.012, { c: BLACK, ink: 'none' }); b.decal(.72, .56, 0, 0, .004, uv[id === 'snake' ? 'snakescreen' : 'breakscreen'], 1); }, -.18); b.decal(.80, .21, 0, 1.86, .345, uv[id === 'snake' ? 'snakemarquee' : 'breakmarquee'], .95);
      b.at(0, .985, .33, 0, () => { b.box(.80, .03, .34, 0, -.02, 0, { c: '#3a3560', ink: 'thin' }); b.bar([[-.22, .0, .02], [-.22, .10, .02]], .013, { c: METAL, ink: 'none' }, 5); b.ball(.034, .034, .034, -.22, .12, .02, hull('#ff5d5d'), 0, 6); [[.08, -.02], [.18, .03], [.28, -.02]].forEach(([px, pz], i) => b.cyl(.030, .030, .025, px, .01, pz, { c: ['#ffd27a', '#7de8ff', '#ff6fd0'][i], glow: .6, ink: 'none' }, 8)); }, .46);
      b.box(.20, .26, .02, 0, .30, .37, { c: '#1a1730', ink: 'thin' }); b.box(.05, .03, .012, 0, .44, .385, { c: '#ffb84a', glow: 1, ink: 'none' });
    }); col.add(x, -2.40, .94, .90);
    o.add({ id: 'arcade-' + id, kind: 'arcade', room: 'gaming', label: id === 'snake' ? 'Play Data Snake' : 'Play Neural Breaker', spot: [x, -1.40], r: 1.0, anchor: [x, 2.22, -2.3], box: pick(x, -2.40, .95, .95, 2.0), ref: id });
  });
  b.withBone(BONE.WALL, () => { frame(o, .62, .87, -7.55, 1.42, -2.92, uv.postersnake, BLACK); frame(o, .62, .87, -6.55, 1.42, -2.92, uv.posterspace, BLACK); });
  // neon sign and light strips
  b.at(-12.92, 0, .95, Math.PI / 2, () => { b.decal(1.85, .60, 0, 1.78, .05, uv.neon, 1, '#ffffff', bulb('gam-neon')); }); b.box(.03, .035, 8.2, -12.90, .16, 1.25, { c: '#ff6fd0', glow: 1, ink: 'none', lamp: bulb('gam-strips') }); b.box(.03, .035, 8.2, -12.90, 2.22, 1.25, { c: '#7de8ff', glow: 1, ink: 'none', lamp: bulb('gam-strips') });
  // gaming desk facing the west wall
  b.at(-12.50, 0, .95, Math.PI / 2, () => {
    b.box(2.0, .05, .72, 0, .70, 0, { c: '#2a2540', top: '#38315c' }); b.box(1.9, .02, .02, 0, .68, .36, { c: '#7de8ff', glow: 1, ink: 'none', lamp: bulb('gam-strips') }); for (const s of [-1, 1]) b.box(.06, .70, .62, s * .92, 0, 0, { c: '#1f1b33' });
    b.at(0, .75, -.16, 0, () => { b.box(.34, .02, .18, 0, 0, 0, { c: BLACK, ink: 'none' }); b.box(1.16, .50, .05, 0, .10, 0, { c: BLACK }); b.decal(1.10, .44, 0, .35, .027, uv.posterspace.map((v, i) => i === 1 ? v + (uv.posterspace[3] - v) * .30 : i === 3 ? v - (v - uv.posterspace[1]) * .24 : v) as UV, 1); });
    b.box(.46, .02, .16, -.05, .75, .16, { c: '#1f1b33', ink: 'thin' }); for (let i = 0; i < 7; i++) b.box(.05, .008, .11, -.23 + i * .062, .77, .16, { c: ['#ff6fd0', '#c78bff', '#7de8ff'][i % 3], glow: .8, ink: 'none' }); b.rbox(.06, .03, .10, .34, .75, .17, .014, hull('#e9e2d2'));
    b.cyl(.08, .08, .02, .74, .75, -.05, hull(METAL), 9); b.bar([[.74, .77, -.05], [.74, 1.04, -.05]], .014, hull(METAL), 5); b.bar([[.64, .90, -.05], [.66, 1.05, -.05], [.74, 1.10, -.05], [.82, 1.05, -.05], [.84, .90, -.05]], .018, hull('#ff6fd0'), 6); for (const s of [-1, 1]) b.rbox(.05, .12, .10, .74 + s * .105, .83, -.05, .022, hull(BLACK));
  }); col.add(-12.50, .95, .74, 2.02); chair(o, -11.55, .95, -Math.PI / 2, '#3a3166', 'gamer', true); o.seats.gamer = { x: -11.53, z: .95, height: .47, yaw: -Math.PI / 2, recline: .06, zoom: 'gamer', entry: [-11.80, 1.80], chair: 'seat-gamer' };
  o.add({ id: 'gamerchair', kind: 'seat', room: 'gaming', label: 'Sit at the gaming desk', spot: [-10.8, .95], r: 1.05, anchor: [-11.6, 1.55, .95], box: [-12.9, 0, -.05, -11.2, 1.4, 1.95], ref: 'gamer' });
  // beanbag facing the cabinets
  b.lathe([[.34, 0], [.46, .08], [.49, .20], [.42, .36], [.26, .46], [0, .50]], -8.30, 0, 1.75, hull('#e0a23c'), 14); b.ball(.34, .30, .20, -8.30, .52, 2.02, hull('#e9b45a'), .05, 8); col.add(-8.30, 1.85, .80, .78); o.seats.beanbag = { x: -8.30, z: 1.62, height: .40, yaw: Math.PI, recline: .30 };
  o.add({ id: 'beanbag', kind: 'seat', room: 'gaming', label: 'Flop on the beanbag', spot: [-8.30, .95], r: 1.05, anchor: [-8.3, 1.15, 1.8], box: pick(-8.30, 1.85, 1.0, 1.0, .85), ref: 'beanbag' });
  // mini fridge, shelf with collectables, stool, plants
  b.rbox(.62, .92, .60, -12.52, 0, 4.60, .06, hull('#58c4c0')); b.box(.02, .34, .03, -12.20, .46, 4.42, { c: CREAM, ink: 'none' }); b.box(.02, .01, .52, -12.205, .36, 4.60, { c: '#3a8f8c', ink: 'none' }); b.rbox(.20, .24, .20, -12.6, .92, 4.5, .04, hull('#d8487c')); col.add(-12.52, 4.60, .62, .60);
  b.cyl(.30, .30, .05, -10.55, .42, 3.95, hull('#38315c'), 14); b.cyl(.035, .035, .42, -10.55, 0, 3.95, hull(BLACK), 7); b.cyl(.036, .036, .13, -10.62, .47, 3.90, hull('#ff5d5d'), 8); b.lathe([[.09, 0], [.13, .08]], -10.45, .47, 4.02, hull(CREAM), 9); col.add(-10.55, 3.95, .5, .5);
  plant(o, -5.98, -2.45, .85, 1); plant(o, -6.0, 5.0, .9, 0);
}

/* ---------- garage ---------- */
export function garage(o: Build): void {
  const { b, col, uv } = o;
  // workbench with a small robot arm
  b.box(3.3, .07, .76, 7.55, .78, -2.50, grain(PALE, { top: '#dcb27c' })); for (const x of [6.0, 9.1]) b.box(.10, .78, .64, x, 0, -2.50, grain(DARK)); b.box(3.0, .05, .56, 7.55, .24, -2.50, grain(WOOD)); b.box(.52, .34, .46, 6.7, .29, -2.50, { c: '#c23f3f' }); b.box(.60, .28, .44, 8.2, .29, -2.50, { c: '#3f7f86' });
  b.cyl(.13, .11, .08, 8.55, .85, -2.52, hull('#e0a23c'), 10); b.bar([[8.55, .92, -2.52], [8.62, 1.22, -2.48]], .045, hull('#e0a23c'), 7); b.ball(.065, .065, .065, 8.62, 1.24, -2.48, hull(BLACK), 0, 7); b.bar([[8.62, 1.24, -2.48], [8.32, 1.36, -2.34]], .036, hull('#e0a23c'), 7); b.ball(.05, .05, .05, 8.32, 1.36, -2.34, hull(BLACK), 0, 7); for (const s of [-1, 1]) b.bar([[8.32, 1.36, -2.34], [8.24, 1.28, -2.30 + s * .05], [8.20, 1.18, -2.30 + s * .02]], .014, hull(METAL), 5);
  b.box(.30, .10, .22, 7.70, .85, -2.42, { c: '#2f6f4a', ink: 'thin' }); for (let i = 0; i < 4; i++) b.box(.04, .03, .04, 7.60 + i * .065, .95, -2.42, { c: i % 2 ? '#ffd27a' : '#7de8a0', glow: 1, fx: FX.LED, ink: 'none' }); b.cyl(.06, .06, .11, 7.15, .85, -2.62, hull(METAL), 9); b.bar([[6.35, .87, -2.35], [6.62, .87, -2.45]], .018, hull(METAL), 5); b.box(.24, .16, .18, 6.45, .85, -2.68, { c: '#c23f3f' }); b.cyl(.075, .075, .13, 9.0, .85, -2.6, hull('#58c4c0'), 9);
  col.add(7.55, -2.50, 3.3, .78);
  // contact and social wall
  b.withBone(BONE.WALL + 3, () => ['email', 'github', 'linkedin', 'leetcode'].forEach((id, i) => { const x = 6.62 + i * 1.32 + (i > 1 ? .22 : 0); b.box(1.16, 1.03, .08, x, 1.10, -2.88, { c: '#4a2c18' }); b.decal(1.06, .93, x, 1.615, -2.836, uv['sign-' + id], .42); for (const s of [-1, 1]) b.ball(.02, .02, .02, x + s * .53, 2.08, -2.83, { c: GOLD, ink: 'none' }, 0, 4);
    o.add({ id: 'sign-' + id, kind: 'link', room: 'garage', label: id === 'email' ? 'Send an email' : 'Open ' + { github: 'GitHub', linkedin: 'LinkedIn', leetcode: 'LeetCode' }[id as 'github'], spot: [x, -1.62], r: .74, anchor: [x, 2.32, -2.8], box: pick(x, -2.86, 1.16, .2, 1.05, 1.08), ref: id }); }));
  // tool chest
  b.box(.92, .86, .52, 10.55, .08, -2.60, { c: '#c23f3f', top: '#d85a52' }); for (let i = 0; i < 4; i++) { b.box(.82, .15, .02, 10.55, .14 + i * .19, -2.335, { c: '#d85a52', ink: 'thin' }); b.box(.30, .02, .02, 10.55, .24 + i * .19, -2.32, { c: CREAM, ink: 'none' }); } for (const s of [-1, 1]) b.cyl(.05, .05, .08, 10.55 + s * .36, 0, -2.45, hull(BLACK), 7); col.add(10.55, -2.60, .92, .54);
  // tyres, crates, stool, oil drum
  for (let i = 0; i < 3; i++) { b.lathe([[.17, 0], [.30, .01], [.335, .06], [.335, .14], [.30, .19], [.17, .20], [.15, .10], [.17, 0]], 12.35, i * .20, 5.95, hull('#2f2c36'), 14); } Object.assign(col.add(12.35, 5.95, .62, .62), { top: .60, flat: true }); b.cyl(.27, .27, .80, 6.15, 0, 5.85, hull(TEAL), 14); b.cyl(.28, .28, .04, 6.15, .28, 5.85, { c: '#5aa8a2', ink: 'none' }, 14); b.cyl(.28, .28, .04, 6.15, .54, 5.85, { c: '#5aa8a2', ink: 'none' }, 14); col.add(6.15, 5.85, .5, .5);
  b.box(.66, .50, .56, 7.15, 0, 5.90, grain(PALE)); b.box(.46, .34, .42, 7.10, .50, 5.92, grain('#c08a52')); for (const y of [.12, .32]) b.box(.68, .04, .58, 7.15, y, 5.90, { c: WOOD, ink: 'none' }); col.add(7.15, 5.90, .68, .58); b.cyl(.17, .17, .06, 7.6, .46, -1.35, hull('#c23f3f'), 11); for (let i = 0; i < 3; i++) { const a = i * 2.09 + .4; b.bar([[7.6 + Math.sin(a) * .11, .46, -1.35 + Math.cos(a) * .11], [7.6 + Math.sin(a) * .18, 0, -1.35 + Math.cos(a) * .18]], .016, hull(STEEL), 5); }
  Object.assign(col.add(7.6, -1.35, .26, .26, 'seat-garstool'), { top: .52, flat: true }); o.seats.garstool = { x: 7.6, z: -1.35, height: .52, yaw: Math.PI, recline: .02, entry: [7.12, -1.55], chair: 'seat-garstool' }; o.add({ id: 'garstool', kind: 'seat', room: 'garage', label: 'Sit at the workbench', spot: [7.6, -.72], r: .80, anchor: [7.6, 1.2, -1.35], box: pick(7.6, -1.35, .44, .44, .66), ref: 'garstool' }); plant(o, 12.45, -2.45, .95, 2);
  // painted parking bay
  for (const z of [2.18, 4.02]) b.slab(8.45, z - .035, 11.1, z + .035, .012, { c: '#f0c95a', ink: 'none' });
}

/** Where the garden fence is open: the front path, the lane from the garage, and the way to the hammock. */
const GAPS = [(x: number, z: number) => z > 0 && Math.abs(x - 2.6) < 1.1, (x: number, z: number) => x > 0 && z > GATE.z0 - .65 && z < GATE.z1 + .65, (x: number, z: number) => x < 0 && Math.abs(z + .3) < 1.1];
/** The low picket fence, all the way round just inside the edge of the grass. He can jump over it. */
function picketFence({ b, col }: Build): void {
  const at = (a: number): [number, number] => { const s = Math.sin(a), c = Math.cos(a), l = .935 * Math.pow(Math.pow(Math.abs(s), ISLAND.pow) + Math.pow(Math.abs(c), ISLAND.pow), -1 / ISLAND.pow); return [ISLAND.cx + s * l * ISLAND.rx, ISLAND.cz + c * l * ISLAND.rz]; }, runs: [number, number][][] = []; let run: [number, number][] | null = null;
  for (let i = 0; i <= 6000; i++) { const p = at(.104 + i / 6000 * Math.PI * 2); if (GAPS.some(f => f(...p))) { run = null; continue; } if (!run) runs.push(run = []); run.push(p); }   // it starts in the middle of the front opening
  for (const r of runs) {
    const far = [0]; for (let i = 1; i < r.length; i++) far.push(far[i - 1] + Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1])); const long = far[far.length - 1], n = Math.round(long / .42), posts: [number, number][] = []; for (let i = 0, j = 0; i <= n; i++) { while (j < r.length - 1 && far[j] < long * i / n) j++; posts.push(r[j]); }
    posts.forEach(([x, z], i) => {
      const [x0, z0] = posts[Math.max(0, i - 1)], [x1, z1] = posts[Math.min(n, i + 1)], end = i === 0 || i === n; b.at(x, 0, z, Math.atan2(z0 - z1, x1 - x0), () => { if (end) { b.box(.13, .74, .13, 0, 0, 0, { c: CREAM, ink: 'thin' }); b.box(.18, .05, .18, 0, .74, 0, { c: '#e2cfa8', ink: 'thin' }); } else b.box(.11, .56 + .05 * Math.sin(i * 2.1), .035, 0, 0, 0, { c: CREAM, ink: 'thin' }); });
      if (i < n) { const [u, v] = posts[i + 1], l = Math.hypot(u - x, v - z); b.at((x + u) / 2, 0, (z + v) / 2, Math.atan2(z - v, u - x), () => { for (const y of [.16, .40]) b.box(l + .02, .055, .025, 0, y, -.03, { c: '#e2cfa8', ink: 'none' }); }); }
    });
    for (let i = 0; i < n;) { let [x0, z0] = posts[i], x1 = x0, z1 = z0, j = i; while (j < n) { const [u, v] = posts[j + 1], a = Math.min(x0, u), c = Math.min(z0, v), d = Math.max(x1, u), e = Math.max(z1, v); if (j > i && Math.min(d - a, e - c) > .16) break; x0 = a; z0 = c; x1 = d; z1 = e; j++; } Object.assign(col.addRect(x0 - .06, z0 - .06, x1 + .06, z1 + .06), { top: .56 }); i = j; }   // boxes as long as the curve allows
  }
}

/* ---------- garden ---------- */
export function garden(o: Build, rnd: () => number): void {
  const { b, col } = o; let n = 0;
  const tree = (x: number, z: number, s: number, c = LEAF, t = LEAF2) => { growTree(b, x, 0, z, s, c, t, 11 + ++n * 1.7); col.add(x, z, .34 * s, .34 * s); };
  b.begin('garden');
  tree(-16.2, -9.4, 1.35); tree(-16.6, -3.6, 1.05, '#7f9f3e', '#a9bf58'); tree(-16.3, 9.0, 1.10, '#d98a3a', '#f0b455'); tree(16.9, -9.6, 1.30, '#7f9f3e', '#a9bf58'); tree(17.6, -4.2, .95); tree(-6.5, -13.9, 1.05); tree(5.2, -13.9, 1.15, '#d98a3a', '#f0b455'); tree(12.0, -13.7, .95);
  const bush = (x: number, z: number, s: number, c = LEAF, t = LEAF2, bloom?: string) => { growBush(b, x, 0, z, s, c, t, 40 + ++n, bloom); col.add(x, z, 1.1 * s, .6 * s); };
  bush(-9.2, 6.35, 1.0, LEAF, LEAF2, '#f7b2bd'); bush(-11.6, 6.4, 1.15, '#7f9f3e', '#a9bf58'); bush(-3.2, 8.75, .8); bush(-.8, 8.8, .9, '#7f9f3e', '#a9bf58'); bush(8.2, 7.35, 1.0, LEAF, LEAF2, '#fff3d6'); bush(10.8, 7.4, 1.1); bush(-15.6, 2.4, 1.2, LEAF, LEAF2, '#cdb7f5'); bush(14.6, -6.2, 1.0, LEAF, LEAF2, '#ef7f6a'); bush(17.8, 8.2, 1.2, '#d98a3a', '#f0b455');
  for (const [id, z] of [['out-gate1', GATE.z0 - .75], ['out-gate2', GATE.z1 + .75]] as [string, number][]) { lampPost(o, id, 13.75, z); col.addRect(13.08, z - .09, 13.75, z + .09, 'nook'); }   // nothing gets wedged between the lamp and the wall
  lampPost(o, 'out-path', 1.35, 9.3, 1.5); lampPost(o, 'out-west', -12.4, 7.4, 1.5);
  b.veiled(() => { b.box(.09, .86, .09, 4.35, 0, 10.3, grain(WOOD)); b.rbox(.30, .26, .46, 4.35, .86, 10.3, .09, hull('#c93f36')); b.box(.02, .16, .05, 4.52, 1.00, 10.2, { c: GOLD, ink: 'thin' }); }); col.add(4.35, 10.3, .3, .3);
  b.veiled(() => { for (const x of [-14.2, -10.2]) { b.bar([[x, 0, 11], [x, 1.7, 11]], .035, hull(WOOD), 6); col.add(x, 11, .16, .16); } b.bar([[-14.2, 1.66, 11], [-12.2, 1.52, 11], [-10.2, 1.66, 11]], .010, { c: CREAM, ink: 'none' }, 4, 10);
  [[-13.5, .62, .78, CREAM], [-12.6, .52, .62, '#5f97b0'], [-11.85, .60, .74, '#e88a9a'], [-11.05, .46, .56, '#f0c95a']].forEach(([x, w, h, c]) => b.box(w as number, h as number, .015, x as number, 1.55 - (h as number), 11, { c: c as string, mat: MAT.FABRIC, ink: 'edge' })); });
  // ferns in the shade of the walls and the trees, toadstools where it is damp
  ([[-12.4, 6.05, .62], [-6.3, 6.1, .55], [-15.4, -8.6, .6], [-17.0, -4.3, .5], [6.1, 7.15, .5], [12.3, 7.1, .55], [14.0, -10.4, .62], [13.75, -3.4, .5], [-13.75, -1.2, .6], [-13.7, -9.6, .55], [-5.6, -12.2, .6], [6.4, -12.3, .55]] as [number, number, number][]).forEach(([x, z, s], i) => fern(b, x, 0, z, s, 20 + i)); ([[-15.5, -9.9, .17], [-15.7, 8.4, .15], [4.5, -13.2, .16], [16.2, -8.8, .16]] as [number, number, number][]).forEach(([x, z, s], i) => toadstools(b, x, 0, z, s, 3 + i));
  beach(o);
  b.begin('outside');
  for (let i = 0; i < 16; i++) { let x = 0, z = 0; do { x = (rnd() - .5) * 38; z = (rnd() - .5) * 30; } while (islandAt(x, z) > .885 || islandAt(x, z) < .72 || (z > 8 && Math.abs(x - 2.6) < 1.6) || (x > 12 && z > 0 && z < 6.6)); const s = .12 + rnd() * .22; rock(b, x, s * .2, z, s * 1.35, s * .85, s, 60 + i, { moss: rnd() < .6 ? .75 : 0 }); pebbles(b, x, z, s * 3, 5, 80 + i, () => 0, (u, v) => islandAt(u, v) < .9); if (s > .17) Object.assign(col.add(x, z, s * 1.9, s * 1.5), { top: s * .95, flat: true }); }
  // stepping stones from the front door, and a lane from the garage
  for (let i = 0; i < 6; i++) { const z = 9.15 + i * .92, x = 2.6 + Math.sin(i * .9) * .35; b.cyl(.43 - (i % 2) * .05, .41 - (i % 2) * .05, .05, x, 0, z, hull('#c9bda6', { top: '#d9cdb4' }), 9); }
  b.slab(13.08, GATE.z0 - .25, 19.1, GATE.z1 + .25, .012, { c: '#b9ad9b', fx: FX.PAVING, seg: 1.2 }, true);
  // porch step
  b.box(2.0, .06, .9, 2.6, 0, 8.55, { c: '#c9bda6', ink: 'edge' }); b.at(2.6, .066, 8.60, 0, () => b.decal(1.05, .52, 0, 0, 0, o.uv.mat, 0), -Math.PI / 2);
  // letterbox
  o.add({ id: 'mailbox', kind: 'contact', room: 'outside', label: 'Leave a message', spot: [4.35, 10.95], r: 1.1, anchor: [4.35, 1.5, 10.3], box: pick(4.35, 10.3, .5, .6, 1.25) });
  // washing line, because every Ghibli garden has one
  picketFence(o);
}
