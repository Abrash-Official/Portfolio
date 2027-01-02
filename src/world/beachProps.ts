import { MeshBatch, FX } from './MeshBatch';
import type { Look } from './MeshBatch';
import { rock } from './procedural';

/** Everything that stands on the beach. Each piece is built round its own origin, standing on y = 0 and facing +z, in metres, so it can be used anywhere. */
const WOOD = '#a87848', DARK = '#6b452a', PALE = '#dcb684', CREAM = '#fbf1dc', RED = '#e0523f', TEAL = '#3f9c9a', GOLD = '#f4bd4a', BLUE = '#3f7fb5', LEAF = '#6f9a45', LEAF2 = '#96b856', SAND = '#e2c088';
const hull = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', ...o }), grain = (c: string, o: Partial<Look> = {}): Look => ({ c, fx: FX.GRAIN, ...o }), TAU = Math.PI * 2;
const star = (r: number, q = .42): number[][] => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * q : r; return [Math.cos(a) * k, Math.sin(a) * k]; });

/** A coconut palm. `lean` is how far the top hangs over towards +z. */
export function palm(b: MeshBatch, h = 4.4, lean = .9, seed = 0): void {
  const at = (t: number): number[] => [Math.sin(seed * 3 + t * 2.2) * .10 * t, h * t, lean * t * t], pts = Array.from({ length: 6 }, (_, i) => at(i / 5)); pts[0][1] = -.12;
  b.bar(pts, .115, hull('#a07a50', { fx: FX.GRAIN }), 7, 12); b.lathe([[.24, -.08], [.19, .10], [.12, .34]], 0, 0, .0, hull('#8f6a44', { fx: FX.GRAIN }), 8);
  for (let i = 2; i < 11; i++) { const p = at(i / 11.5), q: number[][] = []; for (let k = 0; k < 7; k++) { const a = k / 6 * TAU; q.push([p[0] + Math.sin(a) * .119, p[1] + .02, p[2] + Math.cos(a) * .119]); } b.polyline(q, false, true); }
  const [cx, cy, cz] = at(1); b.ball(.17, .15, .17, cx, cy, cz, hull('#7c8a3c', { fx: FX.LEAF }), 0, 6); for (let i = 0; i < 4; i++) { const a = i * 1.6 + seed; b.ball(.105, .115, .105, cx + Math.sin(a) * .19, cy - .13, cz + Math.cos(a) * .19, hull(i % 2 ? '#8a5a34' : '#7a8f3c'), 0, 6); }
  // fronds: a bent rib with a saw-edged blade that folds down on both sides
  const n = 9; for (let i = 0; i < n; i++) {
    const a = i / n * TAU + seed * .7, up = i % 3 === 0 ? .62 : i % 3 === 1 ? .34 : .10, len = (1.75 + .30 * Math.sin(i * 2.3 + seed)) * h / 4.4, s = Math.sin(a), c = Math.cos(a), rib = (t: number): [number, number] => [len * t * (1 - .12 * t), len * (up * t * 1.5 - (.62 + up * .55) * t * t)], rows = 12;
    const wide = (v: number) => .30 * Math.pow(Math.sin(Math.PI * Math.min(1, .06 + v * .94)), .7) * (Math.round(v * rows) % 2 ? 1 : .66), put = (u: number, v: number): number[] => { const [r, y] = rib(v), w = (u * 2 - 1) * wide(v), out = Math.abs(w); return [cx + s * (r - out * .25) + c * w, cy + .06 + y - out * .62, cz + c * (r - out * .25) - s * w]; };
    b.surface(2, rows, (u, v) => ({ p: put(u, v), n: [s * .25 + c * (u - .5) * .9, .85, c * .25 - s * (u - .5) * .9], c: i % 2 ? LEAF : LEAF2 }), { fx: FX.LEAF });
    const L: number[][] = [], R: number[][] = []; for (let j = 0; j <= rows; j++) { L.push(put(0, j / rows)); R.push(put(1, j / rows)); } b.polyline(L, false, true); b.polyline(R, false, true); b.polyline([put(.5, 0), put(.5, .3), put(.5, .65), put(.5, 1)], false, true);
  }
}

/** A sunshade with eight panels in two colours, tipped a little. */
export function umbrella(b: MeshBatch, c1 = RED, c2 = CREAM, tilt = .14): void {
  b.at(0, 0, 0, 0, () => {
    b.bar([[0, -.1, 0], [0, 2.30, 0]], .026, hull(PALE), 6); const rim = (i: number, k = 1): number[] => { const a = i / 16 * TAU, r = 1.32 * k; return [Math.sin(a) * r, 2.34 - .52 * k * k - (i % 2 ? 0 : .035 * k), Math.cos(a) * r]; };
    for (let g = 0; g < 8; g++) b.surface(2, 4, (u, v) => { const p = rim(g * 2 + u * 2, v), a = (g + u) / 8 * TAU; return { p, n: [Math.sin(a) * (.2 + .5 * v), .85, Math.cos(a) * (.2 + .5 * v)], c: g % 2 ? c2 : c1 }; }, { seg: .5 });
    for (let g = 0; g < 8; g++) b.polyline([0, .35, .7, 1].map(k => rim(g * 2, k)), false, true); b.polyline(Array.from({ length: 16 }, (_, i) => rim(i)), true); b.ball(.05, .06, .05, 0, 2.38, 0, hull(c1), 0, 5);
    for (let g = 0; g < 8; g++) { const p = rim(g * 2, .72); b.edge(0, 1.70, 0, p[0], p[1] - .02, p[2], true); }
  }, tilt);
}
/** A folding deck chair: a wooden frame with a striped cloth. The seat is .40 high at the front. */
export function deckChair(b: MeshBatch, c1 = TEAL, c2 = CREAM): void {
  for (const s of [-1, 1]) { b.bar([[.31 * s, .03, .44], [.31 * s, .98, -.62]], .022, hull(WOOD), 5); b.bar([[.27 * s, .03, -.52], [.27 * s, .42, .28]], .022, hull(WOOD), 5); }
  b.bar([[-.31, .96, -.60], [.31, .96, -.60]], .020, hull(WOOD), 5); b.bar([[-.29, .42, .27], [.29, .42, .27]], .020, hull(WOOD), 5); b.bar([[-.31, .10, .36], [.31, .10, .36]], .016, hull(WOOD), 5);
  const cloth = (v: number): [number, number] => { const t = v, sag = Math.sin(Math.PI * t); return [.42 + .54 * t * t - .19 * sag * (1 - t * .55), .28 - .88 * t - .02 * sag]; }, S = 7;
  for (let i = 0; i < S; i++) { const x0 = -.25 + .5 * i / S, x1 = x0 + .5 / S; b.surface(1, 8, (u, v) => { const [y, z] = cloth(v); return { p: [x0 + (x1 - x0) * u, y, z], n: [0, .85, .45], c: i % 2 ? c2 : c1 }; }, {}); }
  for (const x of [-.25, .25]) b.polyline(Array.from({ length: 9 }, (_, i) => { const [y, z] = cloth(i / 8); return [x, y, z]; }), false, true);
}
/** A striped towel, one corner folded over. */
export function towel(b: MeshBatch, c1 = BLUE, c2 = CREAM): void { const n = 9; for (let i = 0; i < n; i++) b.box(.84, .014, 1.74 / n, 0, 0, -.87 + 1.74 * (i + .5) / n, { c: i % 2 ? c2 : c1, ink: 'none' }); b.polyline([[-.42, .016, -.87], [.42, .016, -.87], [.42, .016, .87], [-.42, .016, .87]], true); b.rbox(.52, .11, .26, 0, .012, -.68, .05, hull(c2), .01); }
export function coolBox(b: MeshBatch): void { b.rbox(.56, .34, .36, 0, 0, 0, .04, hull(BLUE)); b.rbox(.60, .10, .40, 0, .34, 0, .04, hull(CREAM)); b.bar([[-.31, .30, 0], [-.31, .50, 0], [.31, .50, 0], [.31, .30, 0]], .014, hull('#5b6270'), 5, 9); }
export function bucket(b: MeshBatch, c = RED): void { b.lathe([[0, 0], [.09, 0], [.125, .20], [.135, .20], [.135, .22], [.11, .22], [.10, .17], [0, .17]], 0, 0, 0, hull(c, { top: SAND }), 11, false); b.bar([[-.125, .20, 0], [-.08, .33, .05], [.08, .33, .05], [.125, .20, 0]], .008, hull(CREAM), 4, 8); }
export function spade(b: MeshBatch, c = GOLD): void { b.bar([[0, .0, 0], [.05, .34, 0]], .014, hull(c), 5); b.bar([[-.01, .345, 0], [.115, .325, 0]], .014, hull(c), 5); b.at(0, -.06, 0, 0, () => b.rbox(.12, .13, .025, 0, 0, 0, .01, hull(c))); }
/** Four towers, a gate and a flag. */
export function sandcastle(b: MeshBatch): void {
  const s: Look = hull(SAND, { top: '#edd3a0' }); b.lathe([[.86, -.02], [.70, .05], [.56, .07], [0, .08]], 0, 0, 0, { c: '#dcb87e' }, 14); b.box(.74, .24, .74, 0, .05, 0, { c: SAND, top: '#edd3a0' });
  const tower = (x: number, z: number, r: number, h: number) => { b.cyl(r * 1.12, r, h, x, .04, z, s, 10); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.box(.045, .05, .045, x + Math.sin(a) * r * .78, .04 + h, z + Math.cos(a) * r * .78, { c: '#edd3a0', ink: 'thin' }); } };
  for (const x of [-.38, .38]) for (const z of [-.38, .38]) tower(x, z, .15, .40); tower(0, 0, .19, .66); b.box(.17, .19, .03, 0, .05, .38, { c: DARK, ink: 'thin' }); for (const x of [-.18, .18]) b.box(.05, .08, .03, x, .16, .38, { c: '#b98f58', ink: 'none' });
  b.bar([[0, .68, 0], [0, 1.02, 0]], .008, hull(DARK), 4); b.extrude([[0, 0], [.20, .065], [0, .13]], .008, .006, .88, 0, { c: RED });
}
/** A surfboard standing in the sand, or lying flat. */
export function surfboard(b: MeshBatch, c1 = TEAL, c2 = GOLD, flat = false): void {
  b.at(0, flat ? .07 : .92, 0, 0, () => { b.ball(.265, 1.02, .036, 0, 0, 0, hull(c1), 0, 14); b.ball(.055, .985, .0385, 0, 0, 0, { c: c2 }, 0, 10); for (const y of [-.34, .46]) b.ball(.262 * Math.sqrt(1 - (y / 1.02) ** 2), .06, .0385, 0, y, 0, { c: CREAM }, 0, 9); b.extrude([[-.012, 0], [.012, 0], [.012, .15], [-.012, .11]], .13, 0, -.86, -.08, hull(c2)); }, flat ? -Math.PI / 2 : -.13);
}
/** An open rowing boat, 3 m long, with two oars. */
export function rowboat(b: MeshBatch, c1 = CREAM, c2 = TEAL): void {
  const L = 1.55, half = (u: number) => .64 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.7)), .62) + .012, rim = (u: number) => .46 + .20 * u * u, keel = (u: number) => .02 + .24 * Math.pow(Math.abs(u), 3), at = (u: number, v: number, t: number): number[] => { const w = half(u) - t, a = Math.abs(v), k = keel(u) + t; return [Math.sign(v) * w * Math.pow(a, .62), k + (rim(u) - k) * Math.pow(a, 2.1), u * (L - t)]; };
  const norm = (u: number, v: number, o: number): number[] => { const a = Math.abs(v), y = -(1 - a) * 1.1 + .1, x = Math.sign(v) * (.3 + a), z = u * .7, l = Math.hypot(x, y, z); return [x / l * o, y / l * o, z / l * o]; };
  b.surface(10, 16, (p, q) => { const u = q * 2 - 1, v = p * 2 - 1; return { p: at(u, v, 0), n: norm(u, v, 1), c: Math.abs(v) > .84 ? c2 : c1 }; }, {}); b.surface(10, 16, (p, q) => { const u = q * 2 - 1, v = p * 2 - 1; return { p: at(u, v, .03), n: norm(u, v, -1), c: '#c08a54' }; }, { fx: FX.GRAIN });
  for (const s of [-1, 1]) { b.bar(Array.from({ length: 11 }, (_, i) => { const u = i / 5 - 1, p = at(u, s, .012); return [p[0], p[1] + .012, p[2]]; }), .028, hull(DARK), 5, 20); b.polyline(Array.from({ length: 13 }, (_, i) => at(i / 6 - 1, s * .84, -.004)), false, true); }
  for (const z of [-.72, .05, .78]) { const w = half(z / L) * 1.80; b.box(w, .035, .24, 0, .34, z, grain(PALE, { bottom: true })); }
  for (const s of [-1, 1]) b.at(.18 * s, .47, .05, .10 * s, () => { b.bar([[0, 0, -1.15], [0, .04, 1.05]], .020, hull(PALE), 5); b.rbox(.15, .025, .46, 0, .03, 1.18, .012, hull(RED)); });
}
/** A volleyball net between two posts 5.2 m apart, with the court laid out in rope. */
export function volleyNet(b: MeshBatch): void {
  for (const s of [-1, 1]) { b.bar([[2.6 * s, -.1, 0], [2.6 * s, 2.32, 0]], .045, hull(WOOD), 7); b.ball(.06, .06, .06, 2.6 * s, 2.34, 0, hull(RED), 0, 5); b.bar([[2.6 * s, 2.2, 0], [3.35 * s, 0, 0]], .010, { c: CREAM }, 4); }
  b.box(5.14, .07, .02, 0, 2.14, 0, { c: CREAM, bottom: true }); b.box(5.14, .045, .02, 0, 1.30, 0, { c: CREAM, bottom: true, ink: 'thin' }); for (let i = 1; i < 21; i++) { const x = -2.57 + 5.14 * i / 21; b.edge(x, 1.34, 0, x, 2.14, 0, true); } for (let j = 1; j < 4; j++) b.edge(-2.57, 1.34 + j * .20, 0, 2.57, 1.34 + j * .20, 0, true);
  for (const s of [-1, 1]) { b.box(.05, .012, 7.0, 2.6 * s, 0, 0, { c: CREAM, ink: 'none' }); b.box(5.25, .012, .05, 0, 0, 3.5 * s, { c: CREAM, ink: 'none' }); }
}
/** One tongue of fire: a teardrop that leans and curls, `r` wide and `h` high. `id` makes it flicker in its own time; the shader paints it from pale yellow at the foot to red at the tip. */
function tongue(b: MeshBatch, x: number, z: number, y: number, r: number, h: number, c: string, id: number, lamp: number): void {
  const seg = 7, rows = 7, a0 = Math.atan2(x, z), out = Math.hypot(x, z) ? 1 : 0; b.surface(seg, rows, (u, v) => { const a = u * TAU, w = r * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, .16 + v * .84), .62)), .9) * (1 - v * .15), bend = v * v, cx = x * (1 - .55 * bend) + Math.sin(a0 + 1.5) * .10 * h * out * Math.sin(v * 3.1), cz = z * (1 - .55 * bend) + Math.cos(a0 + 1.5) * .10 * h * out * Math.sin(v * 3.1); return { p: [cx + Math.sin(a) * w, y + h * v, cz + Math.cos(a) * w], n: [Math.sin(a), .2, Math.cos(a)], c }; }, { fx: FX.FLAME, glow: 1, lamp, ach: id });
}
/** Stones, crossed logs over a bed of embers, and a fire that belongs to the light number `lamp`: a ring of tongues round a bright heart, with sparks rising. Put out, only the wood and the ash are left. */
export function campfire(b: MeshBatch, lamp = 0): void {
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, s = .13 + .03 * Math.sin(i * 5); rock(b, Math.sin(a) * .56, .05, Math.cos(a) * .56, s * 1.05, s * .76, s * .95, 300 + i, { c: i % 3 ? '#a59a8c' : '#8d8580', top: '#c1b7a8' }); }
  b.lathe([[.50, -.02], [.44, .025], [.20, .07], [0, .085]], 0, 0, 0, { c: '#6a5f5b', top: '#9b918a', ink: 'none' }, 14); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .08 + .028 * i; b.ball(.040, .026, .034, Math.sin(a) * r, .075 - r * .10, Math.cos(a) * r, i % 3 ? { c: '#2f2624', ink: 'none' } : { c: '#ff7a30', glow: .9, lamp, ink: 'none' }, .1, 4); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, s = Math.sin(a), c = Math.cos(a), foot = [s * .41, .05, c * .41], tip = [-s * .035, .40 + (i % 2) * .05, -c * .035], cut = [0, 1, 2].map(k => foot[k] + (tip[k] - foot[k]) * .58); b.bar([foot, cut], .050, hull(i % 2 ? '#8a5a34' : '#74482a', { fx: FX.GRAIN }), 7); b.bar([cut, tip], .046, hull('#2c2220', { fx: FX.GRAIN }), 7); b.at(foot[0], foot[1], foot[2], a, () => b.lathe([[.049, 0], [0, .003]], 0, 0, 0, { c: '#dcb684', ink: 'none' }, 7), Math.atan2(.36, .41) * -1 + Math.PI / 2); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, r = .17 + .02 * (i % 2); tongue(b, Math.sin(a) * r, Math.cos(a) * r, .07, .105, .40 + .17 * ((i * 2) % 3), '#f0602a', 1 + i, lamp); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5; tongue(b, Math.sin(a) * .10, Math.cos(a) * .10, .08, .115, .68 + .12 * (i % 2), '#ff9a34', 8 + i, lamp); } tongue(b, 0, 0, .08, .15, 1.0, '#ff8a2e', 13, lamp);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .2; tongue(b, Math.sin(a) * .20, Math.cos(a) * .20, .06, .070, .26, '#ffd65a', 14 + i, lamp); }
  for (let i = 0; i < 9; i++) { const a = i * 2.4; b.ball(.011, .015, .011, Math.sin(a) * .15, .10, Math.cos(a) * .15, { c: '#ffc24a', glow: 1, lamp, fx: FX.FLAME, ach: 30 + i, ink: 'none' }, 0, 3); }
}
/** A log to sit on, .36 high, lying along x. */
export function logSeat(b: MeshBatch, len = 1.5): void { b.at(0, .18, 0, 0, () => { b.bar([[-len / 2, 0, 0], [len / 2, .01, 0]], .185, hull('#8f6238', { fx: FX.GRAIN }), 9); for (const s of [-1, 1]) b.at(s * (len / 2), 0, 0, 0, () => { b.lathe([[.184, 0], [.12, .003], [0, .004]], 0, 0, 0, { c: '#dcb684' }, 9); }, 0, -s * Math.PI / 2); for (const s of [-1, 1]) for (const r of [.13, .07]) b.polyline(Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU; return [s * (len / 2 + .006), Math.sin(a) * r, Math.cos(a) * r]; }), true, true); }); }
/** The juice bar: bamboo posts under a thatched roof, the counter towards +z. `sign` is a picture on the atlas, `lamp` the light its bulbs belong to. */
export function juiceBar(b: MeshBatch, lamp = 0, sign?: [number, number, number, number]): void {
  const cane = hull('#d0a860', { fx: FX.GRAIN }); for (const x of [-1.55, 1.55]) for (const z of [-1.05, 1.05]) { b.bar([[x, -.1, z], [x, 2.35, z]], .06, cane, 7); for (const y of [.55, 1.15, 1.75]) b.lathe([[.062, 0], [.072, .02], [.062, .04]], x, y, z, { c: '#a87f42' }, 7); }
  b.box(3.1, .05, 2.1, 0, -.02, 0, grain('#c79a62')); for (let i = 0; i < 17; i++) b.bar([[-1.44 + i * .18, .02, .92], [-1.44 + i * .18, .92, .92]], .085, { c: i % 2 ? '#d9b36c' : '#c99f56', fx: FX.GRAIN, ink: 'none' }, 6); for (const y of [.12, .82]) b.edge(-1.5, y, 1.01, 1.5, y, 1.01);
  b.box(3.24, .07, .62, 0, .94, .98, grain(DARK, { top: '#a86f42' })); b.box(2.9, .05, .30, 0, 1.25, -.98, grain(WOOD, { bottom: true })); b.box(2.9, .05, .30, 0, .75, -.98, grain(WOOD, { bottom: true })); b.box(2.9, 1.7, .03, 0, .1, -1.12, grain('#c99f56'));
  const cols = [RED, GOLD, TEAL, '#7f5aa8', '#6f9a45', '#e88a9a', BLUE]; for (let i = 0; i < 9; i++) for (const y of [.80, 1.30]) if ((i * 3 + (y > 1 ? 1 : 0)) % 4) b.lathe([[0, 0], [.05, 0], [.05, .17], [.02, .23], [.02, .30], [0, .30]], -1.28 + i * .32, y, -.97, hull(cols[(i + (y > 1 ? 3 : 0)) % 7]), 7, false);
  coconut(b, -.95, 1.01, 1.0); coconut(b, -.62, 1.01, 1.08); b.lathe([[.05, 0], [.12, .02], [.20, .10], [.21, .10], [.12, .0]], .75, 1.01, .95, hull(CREAM), 11); for (const [x, y, z, c] of [[.70, 1.13, .92, '#f0953a'], [.82, 1.13, .98, GOLD], [.75, 1.20, .97, RED]] as [number, number, number, string][]) b.ball(.065, .062, .065, x, y, z, hull(c), 0, 6);
  // three skirts of thatch
  for (const [r0, r1, y, h] of [[2.55, 1.55, 2.05, .62], [1.95, .95, 2.45, .62], [1.35, .06, 2.85, .82]]) b.at(0, y, 0, 0, () => { const N = 14, ring = (i: number, r: number): number[] => { const a = i / N * TAU, q = Math.pow(Math.pow(Math.abs(Math.sin(a)), 3) + Math.pow(Math.abs(Math.cos(a)), 3), -1 / 3); return [Math.sin(a) * r * q * .90, 0, Math.cos(a) * r * q * .72]; }; b.surface(N * 2, 2, (u, v) => { const k = u * N, p = ring(k, r0 + (r1 - r0) * v), tooth = v ? 0 : Math.round(k * 2) % 2 ? -.10 : .02; return { p: [p[0], h * v + tooth, p[2]], n: [p[0] / r0 * .6, .8, p[2] / r0 * .7], c: Math.round(k) % 2 ? '#dcb562' : '#cfa552' }; }, { fx: FX.GRAIN }); b.polyline(Array.from({ length: N * 2 }, (_, i) => { const p = ring(i / 2, r0); return [p[0], i % 2 ? -.10 : .02, p[2]]; }), true); });
  if (sign) { b.box(1.98, .42, .05, 0, 1.44, 1.36, grain(DARK, { bottom: true })); b.decal(1.90, .36, 0, 1.65, 1.388, sign); for (const s of [-1, 1]) b.edge(.8 * s, 1.86, 1.36, .8 * s, 2.1, 1.3); }
  for (let i = 0; i < 9; i++) { const t = i / 8, x = -1.5 + 3 * t, y = 1.80 - .28 * Math.sin(Math.PI * t) * .8; if (Math.abs(x) > .9 || !sign) b.ball(.05, .06, .05, x, y, 1.14, { c: i % 2 ? '#ffd98c' : '#ffb0a0', glow: .85, lamp, ink: 'hull' }, 0, 5); }
}
/** A coconut with a straw and a paper parasol. */
export function coconut(b: MeshBatch, x: number, y: number, z: number): void { b.lathe([[0, 0], [.055, .0], [.10, .06], [.095, .14], [.075, .165], [0, .15]], x, y, z, hull('#8a5a34', { top: CREAM }), 10); b.bar([[x + .02, y + .10, z], [x + .07, y + .29, z + .02]], .008, hull(RED), 4); b.cyl(.085, 0, .045, x - .05, y + .24, z, hull(GOLD), 8); b.edge(x - .05, y + .24, z, x - .02, y + .12, z, true); }
export function barStool(b: MeshBatch): void { b.cyl(.19, .18, .07, 0, .53, 0, hull(DARK, { top: '#c98f58' }), 12); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.bar([[Math.sin(a) * .11, .54, Math.cos(a) * .11], [Math.sin(a) * .21, 0, Math.cos(a) * .21]], .024, hull('#d0a860'), 5); } }
/** The lifeguard's high chair, its ladder in front. */
export function lifeguard(b: MeshBatch): void {
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.bar([[.62 * x, -.05, .60 * z], [.42 * x, 1.75, .36 * z]], .045, hull(CREAM), 6); for (const [y, k] of [[.55, .56], [1.15, .49]]) for (const s of [-1, 1]) { b.box(k * 2, .05, .035, 0, y, s * k * .94, { c: CREAM, bottom: true }); b.box(.035, .05, k * 1.88, s * k, y, 0, { c: CREAM, bottom: true }); }
  b.box(1.02, .07, .90, 0, 1.72, 0, grain(PALE, { bottom: true })); b.box(.86, .32, .06, 0, 1.79, -.34, { c: RED }); b.box(.80, .08, .52, 0, 2.05, -.08, { c: RED, bottom: true }); b.box(.80, .62, .06, 0, 2.13, -.34, { c: RED, bottom: true }); b.box(.62, .13, .01, 0, 2.42, -.30, { c: CREAM, ink: 'none' }); for (const s of [-1, 1]) { b.box(.06, .05, .52, .40 * s, 2.34, -.08, { c: CREAM, bottom: true }); b.box(.05, .26, .05, .40 * s, 2.08, .14, { c: CREAM }); }
  for (const s of [-1, 1]) b.bar([[.22 * s, 0, .98], [.22 * s, 1.76, .46]], .024, hull(CREAM), 5); for (let i = 1; i < 5; i++) { const t = i / 5; b.bar([[-.22, 1.76 * t, .98 - .52 * t], [.22, 1.76 * t, .98 - .52 * t]], .020, hull(RED), 5); }
  b.at(.60, 1.02, .38, .5, () => { lifebuoy(b); }); b.bar([[-.46, 1.75, -.40], [-.46, 3.25, -.40]], .022, hull(PALE), 5); b.surface(5, 1, (u, v) => ({ p: [-.44 + u * .72, 2.86 + v * .36, -.40 + .06 * Math.sin(u * 6)], n: [0, 0, 1], c: v > .5 ? RED : GOLD }), { fx: FX.LEAF }); b.polyline([0, .2, .4, .6, .8, 1].map(u => [-.44 + u * .72, 3.22, -.40 + .06 * Math.sin(u * 6)]), false, true); b.polyline([0, .2, .4, .6, .8, 1].map(u => [-.44 + u * .72, 2.86, -.40 + .06 * Math.sin(u * 6)]), false, true);
}
/** A ring in red and white, upright, facing +z. */
export function lifebuoy(b: MeshBatch, r = .27): void { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, e = (i + 1) / 8 * TAU, m = (a + e) / 2; b.bar([a, m, e].map(q => [Math.sin(q) * r, Math.cos(q) * r, 0]), .065, hull(i % 2 ? RED : CREAM), 7, 4); } }
/** Between two points `d` apart along x, both `h` up. */
export function hammock(b: MeshBatch, d: number, h = 1.35): void {
  const e = d / 2, w = 1.15, y = (t: number) => h - .62 * (1 - (2 * t - 1) ** 2) - .12, S = 9, half = (t: number) => .20 + .28 * Math.sin(Math.PI * t), lift = (t: number) => .16 - .12 * Math.sin(Math.PI * t); for (let i = 0; i < S; i++) b.surface(2, 4, (u, v) => { const t = (i + u) / S, x = -w + 2 * w * t, k = v * 2 - 1; return { p: [x, y(t) + lift(t) * k * k, k * half(t)], n: [0, .95, -k * .3], c: i % 2 ? CREAM : '#e8785a' }; }, {});
  for (const s of [-1, 1]) { b.polyline(Array.from({ length: 19 }, (_, i) => [-w + 2 * w * i / 18, y(i / 18) + lift(i / 18), s * half(i / 18)])); for (const q of [-1, 0, 1]) b.bar([[s * w, y(0) + .16 * q * q, q * .20], [s * (e - .10), h + .12, 0]], .008, { c: CREAM, ink: 'thin' }, 4); }
  b.at(.79, y(.843) + .10, 0, 0, () => b.rbox(.25, .09, .36, 0, -.045, 0, .04, hull(BLUE, { top: '#5a9ac8' })), 0, .62);   // a pillow at the head end
}
export function driftwood(b: MeshBatch): void { b.bar([[-.95, .07, .05], [-.3, .13, -.08], [.4, .09, .06], [1.0, .20, .0]], .085, hull('#b7a48c', { fx: FX.GRAIN }), 7, 10); b.bar([[.25, .12, .03], [.45, .34, .22], [.52, .52, .24]], .038, hull('#b7a48c', { fx: FX.GRAIN }), 6, 6); b.bar([[-.4, .14, -.05], [-.62, .30, -.26]], .032, hull('#a8957d'), 5); }
export function starfish(b: MeshBatch, c = '#ee7a55', r = .12): void { b.at(0, .012, 0, 0, () => { b.extrude(star(r, .40), .028, 0, 0, 0, { c, ink: 'none' }); for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * TAU / 5; b.ball(.008, .008, .006, Math.cos(a) * r * .5, Math.sin(a) * r * .5, .015, { c: CREAM }, 0, 3); } }, -Math.PI / 2); }
/** A scallop, or a small whelk. */
export function shell(b: MeshBatch, kind = 0, c = '#f3c7b0'): void { if (kind) { for (let i = 0; i < 4; i++) b.ball(.055 - i * .012, .05 - i * .011, .055 - i * .012, 0, .035, -.03 + i * .045, { c }, 0, 5); return; } b.at(0, .01, 0, 0, () => { const n = 7, p = [[-.022, 0], [.022, 0]]; for (let i = 0; i <= n; i++) { const a = .18 + (Math.PI - .36) * i / n; p.push([Math.cos(a) * .085, .01 + Math.sin(a) * .085]); } b.extrude(p, .022, 0, 0, 0, { c, ink: 'none' }); for (let i = 1; i < n; i++) { const a = .18 + (Math.PI - .36) * i / n; b.bar([[0, .01, .010], [Math.cos(a) * .078, .01 + Math.sin(a) * .078, .010]], .004, { c: '#d79f86' }, 3); } }, -Math.PI / 2 + .15); }
export function crab(b: MeshBatch, c = '#e2603f'): void { b.ball(.10, .055, .075, 0, .07, 0, hull(c, { top: '#f07f55' }), 0, 7); for (const s of [-1, 1]) { b.bar([[.03 * s, .10, .05], [.035 * s, .15, .06]], .006, hull(c), 4); b.ball(.014, .014, .014, .035 * s, .155, .06, hull('#2a1a14'), 0, 4); b.bar([[.08 * s, .07, .04], [.15 * s, .08, .10]], .014, hull(c), 4); b.ball(.038, .024, .045, .155 * s, .085, .135, hull(c), 0, 5); for (const z of [-.05, -.01, .03]) b.bar([[.08 * s, .06, z], [.14 * s, .075, z * 1.6], [.165 * s, 0, z * 2]], .009, hull(c), 4, 3); } }
/** A pointing board on a post. */
export function beachSign(b: MeshBatch, uv?: [number, number, number, number], home?: [number, number, number, number]): void { b.bar([[0, -.1, 0], [0, 1.55, 0]], .045, hull(WOOD, { fx: FX.GRAIN }), 7); b.at(0, 1.18, .06, 0, () => { b.extrude([[-.55, -.15], [.50, -.15], [.68, 0], [.50, .15], [-.55, .15]], .05, 0, 0, 0, grain(PALE)); if (uv) { b.decal(.98, .22, -.03, 0, .028, uv); b.at(0, 0, 0, Math.PI, () => b.decal(.98, .22, .03, 0, .028, uv)); } }); b.at(0, .78, .06, 0, () => { b.extrude([[.40, -.12], [-.36, -.12], [-.52, 0], [-.36, .12], [.40, .12]], .045, 0, 0, 0, grain('#3f9c9a')); if (home) { b.decal(.70, .16, .02, 0, .026, home); b.at(0, 0, 0, Math.PI, () => b.decal(.70, .16, -.02, 0, .026, home)); } }, 0, -.05); }
/** A torch on a bamboo pole; its light has the number `lamp`. */
export function torch(b: MeshBatch, lamp = 0): void { b.bar([[0, -.1, 0], [0, 1.42, 0]], .034, hull('#d0a860', { fx: FX.GRAIN }), 6); b.lathe([[.035, 0], [.10, .22], [.085, .24], [0, .22]], 0, 1.36, 0, hull(DARK, { fx: FX.GRAIN }), 9); b.lathe([[.045, 0], [.075, .08], [.05, .19], [0, .32]], 0, 1.58, 0, { c: '#ffb347', glow: .95, lamp, ink: 'hull' }, 8); }
