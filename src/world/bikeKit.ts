import type { Look, MeshBatch } from './MeshBatch';
import { FX } from './MeshBatch';
import type { BikeFrame } from './bikeFrame';

/** The pieces that motorbikes are made of. Everything is in the bike's own frame: it faces +z, stands on y = 0, +x is the rider's left, in metres. */
export type P3 = [number, number, number];
export const BLACK = '#23222b', DARK = '#33313c', CARBON = '#302f3a', STEEL = '#8b91a0', CHROME = '#ccd1da', IRON = '#5a5f6d', GOLD = '#d9a441', LAMP = '#fff3cf', TAIL = '#ff4a42', AMBER = '#ff9a3c', LEATHER = '#3a2c30';
export const hull = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', ...o }), bare = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'none', ...o }), shine = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', fx: FX.GLOSS, ...o });
const H = Math.PI / 2;

/** A cylinder lying across the bike, from x0 to x1. */
export const across = (b: MeshBatch, x0: number, x1: number, y: number, z: number, r: number, k: Look, r1 = r, seg = 14): void => b.at(x0, y, z, 0, () => b.cyl(r, r1, Math.abs(x1 - x0), 0, 0, 0, k, seg), 0, -Math.sign(x1 - x0) * H);
/** A body symmetrical about the middle: for each z, half an outline from the top centre round to the bottom centre as [x, y] or [x, y, dz]. */
export const body = (b: MeshBatch, rows: [number, number[][]][], k: Look, cap?: string): void => b.loft(rows.map(([z, p]) => [...p.map(q => [q[0], q[1], z + (q[2] ?? 0)]), ...p.slice(1, -1).reverse().map(q => [-q[0], q[1], z + (q[2] ?? 0)])]), k, cap);
/** A rounded body: for each z, its top, half its width, and its bottom. */
export const pod = (b: MeshBatch, rows: [number, number, number, number][], k: Look, full = .55, cap?: string): void => body(b, rows.map(([z, t, w, l]) => [z, [[0, t], [w * .52, t - (t - l) * .05], [w * .90, t - (t - l) * .24], [w, t - (t - l) * full], [w * .80, l + (t - l) * .12], [0, l]]]), k, cap);
/** A curved panel on one side: for each z, its top and bottom edge and how far out it stands. */
export const blade = (b: MeshBatch, s: number, rows: number[][], k: Look, thick = .022): void => b.loft(rows.map(([z, top, bot, x, out]) => [[s * x, top, z], [s * (x + out), top + (bot - top) * .38, z], [s * (x + out * .7), top + (bot - top) * .75, z], [s * (x - .012), bot, z], [s * (x - thick - .012), bot, z], [s * (x - thick), top, z]]), k);

export interface WheelStyle { /** the rim, and the spokes */ rim: string; spoke?: string; kind: 'cast' | 'wire' | 'disc'; n?: number; /** a coloured line round the rim */ band?: string; /** knobbly tyre */ knob?: boolean; /** height of the tyre */ tyre?: number; white?: boolean }
export function wheel(b: MeshBatch, { z, r }: { z: number; r: number }, half: number, o: WheelStyle): void {
  const rim = r - (o.tyre ?? .085), ring = (rad: number, x: number, w: number, k: Look, seg = 5) => b.bar(Array.from({ length: 23 }, (_, i): P3 => { const a = i / 22 * Math.PI * 2; return [x, Math.sin(a) * rad, Math.cos(a) * rad]; }), w, k, seg, 28);
  b.at(0, r, z, 0, () => {
    b.at(0, 0, 0, 0, () => { b.lathe([[rim, -half * .86], [rim + .03, -half], [r - .030, -half * .94], [r - .008, -half * .55], [r, 0], [r - .008, half * .55], [r - .030, half * .94], [rim + .03, half], [rim, half * .86]], 0, 0, 0, hull(BLACK), 28); b.lathe([[rim, half * .86], [rim - .014, 0], [rim, -half * .86]], 0, 0, 0, bare(o.rim), 28); }, 0, -H);
    for (const s of [-1, 1]) { if (o.white) b.at(0, 0, 0, 0, () => b.lathe([[r - .026, s * half * .97], [rim + .024, s * half * 1.03]], 0, 0, 0, bare('#f6efe0'), 28), 0, -H); ring(rim + .003, s * half * .86, .0085, bare(o.band ?? o.rim)); }
    if (o.knob) for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; b.at(0, Math.sin(a) * (r - .004), Math.cos(a) * (r - .004), 0, () => b.box(half * (i % 2 ? 1.5 : 1.0), .018, .030, 0, 0, 0, bare('#1c1b22')), H - a); }
    across(b, -half * .8, half * .8, 0, 0, .042, hull(o.spoke ?? STEEL), .042, 12); const n = o.n ?? 5, c = hull(o.spoke ?? '#4a4954');
    if (o.kind === 'cast') for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.bar([[0, Math.sin(a) * .03, Math.cos(a) * .03], [0, Math.sin(a) * rim * .6, Math.cos(a) * rim * .6]], .020, c, 5); for (const d of [-.20, .20]) b.bar([[0, Math.sin(a) * rim * .5, Math.cos(a) * rim * .5], [0, Math.sin(a + d) * (rim + .004), Math.cos(a + d) * (rim + .004)]], .0135, c, 5); }
    else if (o.kind === 'wire') for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, d = i % 2 ? .34 : -.34, s = i % 4 < 2 ? 1 : -1; b.bar([[s * half * .62, Math.sin(a) * .036, Math.cos(a) * .036], [0, Math.sin(a + d) * rim, Math.cos(a + d) * rim]], .0042, bare(o.spoke ?? CHROME), 3); }
    else for (const s of [-1, 1]) { b.at(0, 0, 0, 0, () => { b.lathe([[rim, s * half * .80], [rim * .72, s * half * .42], [rim * .5, s * half * .66], [0, s * half * .74]], 0, 0, 0, shine(o.rim), 20); }, 0, -H); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.ball(.012, .02, .02, s * half * .52, Math.sin(a) * rim * .74, Math.cos(a) * rim * .74, bare(BLACK), 0, 5); } }
  });
}
/** A brake disc with its bell. */
export function brake(b: MeshBatch, { z, r }: { z: number; r: number }, x: number, size: number, bell = CARBON): void { across(b, x - .004, x + .004, r, z, size, hull('#aeb3bd'), size, 24); for (const s of [-1, 1]) across(b, x + s * .002, x + s * .009, r, z, size * .58, bare(bell), size * .58, 16); }
/** A point on the line of the fork at height y. */
export const forkAt = (F: BikeFrame, y: number): number => F.front.z + (y - F.front.r) * F.rake.z / F.rake.y;
/** Two fork legs from the axle up to `top`: slim tubes below, sleeves above, and the two yokes that hold them. */
export function fork(b: MeshBatch, F: BikeFrame, x: number, top: number, o: { low?: string; high: string; at?: number; thick?: number; caliper?: string; flip?: boolean; boot?: string }): void {
  const r = F.front.r, m = o.at ?? .56, t = o.thick ?? .027, Z = (y: number, d = 0) => forkAt(F, y) - d;
  for (const s of [-1, 1]) { b.bar([[s * x, top, Z(top)], [s * x, m, Z(m)]], o.flip ? t * .72 : t, shine(o.flip ? CHROME : o.high), 9); b.bar([[s * x, m + .02, Z(m + .02)], [s * x, r - .01, Z(r - .01)]], o.flip ? t : t * .70, shine(o.flip ? o.high : o.low ?? '#c9ced6'), 9); if (o.boot) b.bar([[s * x, m + .14, Z(m + .14)], [s * x, m - .02, Z(m - .02)]], t * 1.15, hull(o.boot), 8); b.rbox(.040, .085, .066, s * x, r - .045, Z(r) - .004, .015, hull(o.flip ? o.high : CARBON)); if (o.caliper) b.rbox(.034, .095, .058, s * (x - .006), r + .045, Z(r) - .116, .014, hull(o.caliper)); }
  for (const y of [top - .02, Math.min(top - .20, .70)]) b.at(0, y, Z(y), 0, () => b.box(x * 2 + .05, .026, .070, 0, -.013, 0, { c: '#4b4a57', top: '#6d7280', ink: 'thin' }), Math.atan2(-F.rake.z, F.rake.y));
}
/** The handlebar, by way of `via` on each side, with grips, levers and maybe mirrors. */
export function bars(b: MeshBatch, F: BikeFrame, via: P3[], o: { c?: string; mirror?: string; guard?: string; grip?: string; r?: number; lift?: number } = {}): void {
  const G = F.grip, tube = shine(o.c ?? IRON);
  for (const s of [-1, 1]) {
    b.bar([...via.map(([x, y, z]): P3 => [s * x, y, z]), [s * (G.x - .05), G.y, G.z + .028]], o.r ?? .0125, tube, 7); const p = (t: number): P3 => [s * (G.x + .062 * t), G.y - .001 * t, G.z - .034 * t]; b.bar([p(-1), p(1)], .0195, hull(o.grip ?? BLACK), 9); b.bar([p(.98), p(1.14)], .0215, hull(o.c ?? STEEL), 9); b.rbox(.034, .030, .040, s * (G.x - .095), G.y - .016, G.z + .055, .010, hull(BLACK)); b.bar([[s * (G.x - .09), G.y - .01, G.z + .085], [s * (G.x - .03), G.y - .01, G.z + .082], [s * (G.x + .062), G.y - .018, G.z + .030]], .0065, hull('#aeb3bd'), 5);
    if (o.mirror) { const h = o.lift ?? .16; b.bar([[s * (G.x - .08), G.y + .01, G.z + .045], [s * (G.x - .02), G.y + h * .7, G.z + .075], [s * (G.x + .035), G.y + h, G.z + .07]], .0065, hull(o.mirror), 5); b.at(s * (G.x + .045), G.y + h + .012, G.z + .062, s * .10, () => { b.ball(.058, .042, .020, 0, 0, .004, shine(o.mirror!), 0, 7); b.ball(.048, .033, .008, 0, 0, -.014, bare('#9fb6c4'), 0, 6); }); }
    if (o.guard) b.loft([-1.25, -.4, .5, 1.2].map((t, i) => { const [x, y, z] = p(t), out = [.075, .095, .085, .03][i], h = [.030, .058, .055, .026][i]; return [[x, y + h, z + out], [x + s * .006, y, z + out + .014], [x, y - h, z + out], [x, y - h, z + out - .012], [x, y + h, z + out - .012]]; }), shine(o.guard));
  }
}
/** A round headlight that looks along +z. */
export function lamp(b: MeshBatch, x: number, y: number, z: number, r: number, shell: string, deep = r): void { b.at(x, y, z, 0, () => { b.lathe([[0, -deep], [r * .62, -deep * .82], [r * .96, -deep * .28], [r * 1.04, .0], [r * 1.02, .020], [r * .90, .026]], 0, 0, 0, shine(shell), 20); b.lathe([[r * .92, .016], [r * .60, .034], [0, .042]], 0, 0, 0, bare(LAMP, { glow: .75 }), 18); }, H); }
/** An indicator on a short stalk. */
export const blinker = (b: MeshBatch, x: number, y: number, z: number, from: number, c = BLACK): void => { b.bar([[from, y, z], [x, y, z]], .008, hull(c), 5); b.ball(.022, .020, .030, x, y, z, hull(AMBER, { glow: .3 }), 0, 6); };
/** A finned cylinder leaning `tilt` forwards (and `side` outwards), with its head on top. */
export function barrel(b: MeshBatch, x: number, y: number, z: number, tilt: number, w: number, d: number, h: number, o: { fin: string; core?: string; head: string; n?: number; side?: number; round?: boolean }): void {
  b.at(x, y, z, 0, () => { const n = o.n ?? 6; if (o.round) b.cyl(w * .42, w * .42, h, 0, 0, 0, hull(o.core ?? DARK), 14); else b.box(w * .82, h, d * .82, 0, 0, 0, hull(o.core ?? DARK)); for (let i = 0; i < n; i++) { const q = .02 + (h - .03) * i / (n - 1); if (o.round) b.cyl(w * .52, w * .52, .010, 0, q, 0, bare(o.fin), 16); else b.box(w, .010, d, 0, q, 0, bare(o.fin)); } b.rbox(w * 1.02, h * .42, d * 1.02, 0, h, 0, Math.min(.03, h * .14), shine(o.head)); }, tilt, o.side ?? 0);
}
/** Part of a ring round a wheel, as a mudguard: from angle a to angle c (0 points forwards, a quarter turn points up), `w` half its width. */
export function guard(b: MeshBatch, { z, r }: { z: number; r: number }, a: number, c: number, w: number, gap: number, k: Look, o: { deep?: number; taper?: number; n?: number } = {}): void {
  const n = o.n ?? 11, R = r + gap, deep = o.deep ?? .05; b.loft(Array.from({ length: n }, (_, i) => { const t = i / (n - 1), q = a + (c - a) * t, u = w * (1 - (o.taper ?? .25) * Math.abs(2 * t - 1) ** 3), C = Math.cos(q), S = Math.sin(q), at = (x: number, d: number) => [x, r + S * (R + d), z + C * (R + d)]; return [at(-u, -deep), at(-u * .92, .0), at(-u * .5, .020), at(0, .026), at(u * .5, .020), at(u * .92, .0), at(u, -deep), at(u * .90, -deep), at(u * .8, -.012), at(0, .010), at(-u * .8, -.012), at(-u * .90, -deep)]; }), k);
}
/** Foot pegs on their brackets. */
export function pegs(b: MeshBatch, F: BikeFrame, from: P3, c = CARBON): void { const P = F.peg; for (const s of [-1, 1]) { b.bar([[s * from[0], from[1], from[2]], [s * (P.x - .06), P.y - .012, P.z]], .014, hull(c), 6); b.bar([[s * (P.x - .06), P.y - .012, P.z], [s * (P.x + .06), P.y - .018, P.z]], .013, hull(BLACK), 6); } }
/** A round spring and damper between two points. */
export function shock(b: MeshBatch, from: P3, to: P3, r: number, coil: string, core = IRON): void { b.bar([from, to], r * .55, hull(core), 7); const n = 9; for (let i = 1; i < n; i++) { const t = .12 + .76 * i / n, p = from.map((v, j) => v + (to[j] - v) * t) as P3, q = from.map((v, j) => v + (to[j] - v) * (t + .035)) as P3; b.bar([p, q], r, bare(coil), 8); } }
/** The side stand. */
export const prop = (b: MeshBatch, F: BikeFrame, c = BLACK): void => { const s = F.stand; b.bar([[s.x, s.y, s.z], [s.x + .10, .06, s.z + .01], [s.x + .125, .012, s.z + .07]], .013, hull(c), 6); };
