import { VOICES } from '../systems/voices';
import { FX } from './MeshBatch';
import { SUPERCARS, BLACK, DARK, TAIL, wheels } from './supercars';
import { CLASSICS } from './classics';
import type { CarBody } from './carKit';
import type { Paint, Shape } from './carKit';
import type { Handling } from '../race/drive';
import type { Voice } from '../systems/SuperbikeEngine';

export interface CarModel {
  id: string; name: string; line: string; shape: Shape; paint: Paint; seat: { x: number; y: number; z: number }; /** how far he leans back, so that his hair stays under the roof */ back: number; /** where the steering wheel is, seen from the hips */ hands?: { y: number; z: number }; /** one seat in the open */ open?: boolean; /** seats in the back: where across the car, the hips, how far they lean, and room for the legs */ rear?: { x: number[]; y: number; z: number; back: number; legs?: number }; drive: Handling; voice: Voice; draw(k: CarBody): void; wheels(k: CarBody, axle: 'fl' | 'fr' | 'rear'): void;
}

export const CARS: CarModel[] = [
  ...SUPERCARS, ...CLASSICS.slice(0, 2),

  { id: 'formula', name: 'Formula Racer', line: 'Hybrid V6  /  1000 hp', open: true, seat: { x: 0, y: .20, z: -.10 }, back: 0.72, hands: { y: .39, z: .36 }, drive: { top: 47, push: 16.5, grip: 27, down: .021, sharp: 14, brake: 34, slide: .1, gears: 8 }, voice: VOICES.formula,
    shape: { z0: -2.0, z1: 2.55, tuck: .82, w: [[-2.0, .18], [-1.5, .30], [-.9, .62], [-.3, .72], [.25, .62], [.6, .36], [1.4, .24], [2.55, .12]], mid: [[-2.0, .34], [-.9, .36], [0, .38], [1.2, .40], [2.55, .30]], low: [[-2.0, .22], [-.5, .10], [.5, .10], [1.4, .24], [2.55, .22]], top: [[-2.0, .56], [-1.2, .76], [-.6, .84], [-.3, .70], [.6, .66], [1.2, .60], [2.55, .38]], square: [[-2.0, 2.6], [-.4, 3.4], [1, 3], [2.55, 2.6]],
      front: { z: 1.62, r: .34, w: .32, x: .82, gap: -1 }, rear: { z: -1.52, r: .355, w: .42, x: .80, gap: -1 }, cabin: { a: .62, f: .60, r: -.38, c: -.40, h: [[-.4, .5], [.6, .5]], w: [[-.40, .25], [-.1, .30], [.3, .29], [.62, .18]], square: 3, side: .5, post: .05, back: '#1f2f5e' } },
    paint: { body: '#ef6a2c', seat: '#2f2c36', dash: '#2b2933', rim: '#3f3d47', tone: (z, q) => q < .42 && z < .7 || z < -1.0 ? '#1f2f5e' : undefined }, wheels: wheels('#4a4852', { spokes: 9, thin: .03, hub: '#ef6a2c', tyre: '#2a2831' }),
    draw(k) { const { b, s } = k, bk = '#1f2f5e'; b.loft([[[-.13, .68, -.42], [.13, .68, -.42], [.12, 1.02, -.50], [-.12, 1.02, -.50]], [[-.10, .66, -.9], [.10, .66, -.9], [.07, .98, -.9], [-.07, .98, -.9]], [[-.03, .50, -1.9], [.03, .50, -1.9], [.015, .72, -1.9], [-.015, .72, -1.9]]], { c: '#ef6a2c', fx: FX.GLOSS, ink: 'hull' });
      b.bar([[-.32, .66, -.32], [-.33, .96, -.1], [-.20, 1.03, .30], [0, 1.01, .50], [.20, 1.03, .30], [.33, .96, -.1], [.32, .66, -.32]], .028, { c: BLACK, ink: 'hull' }, 7); b.bar([[0, 1.01, .50], [0, .84, .60], [0, .64, .68]], .024, { c: BLACK, ink: 'hull' }, 6);
      for (const [y, d, w, c, o] of [[.10, .44, .94, bk, 2.52], [.19, .20, .92, '#ef6a2c', 2.40], [.27, .16, .90, bk, 2.28]] as [number, number, number, string, number][]) b.at(0, y, o, 0, () => b.rbox(w * 2, .028, d, 0, 0, 0, .012, { c, ink: 'hull', bottom: true }), -.10); for (const q of [1, -1]) { b.box(.025, .28, .62, q * .95, .08, 2.42, { c: '#ef6a2c' }); b.box(.028, .62, .66, q * .52, .42, -2.02, { c: bk }); b.box(.03, .55, .10, q * .10, .45, -1.98, { c: BLACK, ink: 'thin' }); for (const [w, y0, y1] of [[s.front, .30, .46], [s.rear, .30, .50]] as const) for (const [y, dz] of [[y0, .18], [y0, -.18], [y1, .16], [y1, -.16]]) b.bar([[q * .16, y, w.z + dz], [q * (w.x - .18), y - .02, w.z + dz * .2]], .016, { c: BLACK, ink: 'none' }, 5); b.box(.42, .025, 1.7, q * .55, .075, -.35, { c: BLACK, ink: 'thin' }); b.at(q * .50, .30, .34, 0, () => b.rbox(.34, .28, .05, 0, 0, 0, .04, { c: DARK, ink: 'hull' })); b.bar([[q * .30, .66, .45], [q * .52, .74, .48]], .012, { c: BLACK, ink: 'none' }, 4); b.rbox(.20, .085, .06, q * .60, .695, .48, .025, { c: '#ef6a2c', ink: 'hull' }); b.box(.176, .066, .004, q * .60, .7045, .449, { c: '#cfe6ea', ink: 'thin' }); k.glasses.push({ x: q * .60, y: .7375, z: .4455, w: .170, h: .060, yaw: 0 }); b.box(.012, .34, .010, q * .52, .60, -2.352, { c: TAIL, glow: 1, ink: 'none' }); b.box(.34, .05, .28, q * .30, .17, -1.98, { c: '#1f2230', ink: 'thin', bottom: true }); for (const x of [.16, .28, .40]) b.box(.016, .17, .30, q * x, .15, -2.02, { c: '#3d3b47', ink: 'thin' }); }
      for (const [y, d, z, t] of [[.98, .30, -2.02, .20], [1.05, .18, -2.18, .5]]) b.at(0, y, z, 0, () => b.rbox(1.04, .03, d, 0, 0, 0, .012, { c: '#ef6a2c', ink: 'hull', bottom: true }), t); b.at(0, .62, -2.06, 0, () => b.rbox(1.02, .024, .14, 0, 0, 0, .010, { c: bk, ink: 'hull', bottom: true }), .28); k.pipes([0], .50, -2.06, .075, '#aab0bb'); b.box(.11, .20, .03, 0, .25, -2.20, { c: TAIL, glow: .8, ink: 'thin' }); for (const q of [1, -1]) k.area([[2.4, .93, .999], [.8, .93, .999]], '#fbf3e4', { line: false }, [q]); } },

  ...CLASSICS.slice(2),
];
