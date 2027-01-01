import { FX } from '../MeshBatch';
import type { Look, MeshBatch } from '../MeshBatch';
import type { CarBody } from '../carKit';
import type { CarModel } from '../carModels';

/* What the cars have in common: colours, wheels, lamps, little parts. */
export const BLACK = '#25222b', DARK = '#1b1a22', MESH = '#2f2d38', LAMP = '#fff4d2', TAIL = '#ff4a35', STEEL = '#c9ced6', H = Math.PI / 2;
export const gloss = { fx: FX.GLOSS }, lit: Omit<Look, 'c'> & { line?: boolean } = { glow: .85, line: false };
/** Four wheels alike, or a wider pair at the back. */
export const wheels = (rim: string, o: Parameters<CarBody['wheel']>[3] = {}): CarModel['wheels'] => (k, axle) => { const { front, rear } = k.s; if (axle === 'rear') { k.wheel(rear, 1, rim, o); k.wheel(rear, -1, rim, o); } else k.wheel(front, axle === 'fl' ? 1 : -1, rim, o); };
/** A round lamp or badge standing on the nose (1) or tail (-1). */
export const disc = (b: MeshBatch, x: number, y: number, z: number, way: 1 | -1, r: number, c: string, k: Omit<Look, 'c'> = {}, deep = .02): void => b.at(x, y, z, 0, () => b.lathe([[r, -.03], [r, deep * .4], [r * .8, deep], [0, deep * 1.2]], 0, 0, 0, { c, ink: 'hull', ...k }, 18), way * H);
/** A box on the nose or tail, facing along z. */
export function face(b: MeshBatch, w: number, h: number, x: number, y: number, z: number, c: string, k: Omit<Look, 'c'> = {}): void { b.box(w, h, .03, x, y, z, { c, ink: 'thin', bottom: true, ...k }); }
type P2 = [number, number];
/** A frame round an opening: a closed moulding on the skin. */
export const frame = (k: CarBody, view: Parameters<CarBody['tube']>[0], pts: number[][], r: number, c: string, o: Omit<Look, 'c'> & { side?: 1 | -1; lift?: number; round?: boolean } = {}): void => { const { side, lift, round, ...look } = o; k.tube(view, round ? [...pts, pts[0], pts[1]] : [...pts, pts[0]], r, { c, ...look }, { side, lift, round, hard: !round }); };
/** A bar that turns sharp corners. */
export const rod = (b: MeshBatch, pts: number[][], r: number, k: Look): void => pts.slice(1).forEach((p, i) => { const a = pts[i], n = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) || 1, e = r * .55 / n; b.bar([a.map((v, j) => v - (p[j] - v) * e), p.map((v, j) => v + (v - a[j]) * e)], r, k, 6); });
/** A box of `w` by `h` round a middle, as the corners of a drawing; `cut` takes its corners off, `lean` shifts its upper edge. */
export const quad = (x: number, y: number, w: number, h: number, cut = 0, lean = 0): P2[] => { const a = w / 2, b = h / 2, f = (u: number, v: number): P2 => [x + u + lean * (v / h), y + v]; return cut ? [f(-a + cut, -b), f(a - cut, -b), f(a, -b + cut), f(a, b - cut), f(a - cut, b), f(-a + cut, b), f(-a, b - cut), f(-a, -b + cut)] : [f(-a, -b), f(a, -b), f(a, b), f(-a, b)]; };
/** A flat piece standing upright along the car, drawn from the side as [z, y]: end plates, fins, skirts. */
export const profile = (b: MeshBatch, x: number, pts: number[][], thick: number, k: Look): void => { const area = pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0); b.at(x, 0, 0, -H, () => b.extrude(area < 0 ? [...pts].reverse() : pts, thick, 0, 0, 0, k)); };
/** The same for a piece seen from the front or back, drawn as [x, y] at some z. */
export const plaque = (b: MeshBatch, z: number, pts: number[][], thick: number, k: Look): void => { const area = pts.reduce((a, p, i) => { const q = pts[(i + 1) % pts.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0); b.extrude(area < 0 ? [...pts].reverse() : pts, thick, 0, 0, z, k); };
