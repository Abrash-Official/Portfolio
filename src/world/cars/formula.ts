import { VOICES } from '../../systems/voices';
import type { CarModel } from '../carModels';
import type { MeshBatch } from '../MeshBatch';
import { BLACK, H, TAIL, gloss, profile, wheels } from './parts';

const P = '#f27a22', C = '#26252e', SKY = '#3a9bdc', PIT = '#131218';
const shiny = { ink: 'hull' as const, ...gloss };
/** One blade of a wing from tip to tip: where its middle line runs, and how deep it is. */
const blade = (b: MeshBatch, from: number, to: number, n: number, f: (x: number) => { y: number; z: number; c: number; lean?: number }, c: string): void => b.loft(Array.from({ length: n + 1 }, (_, i) => { const x = from + (to - from) * i / n, q = f(x), t = q.lean ?? .25; return [[x, q.y + q.c * t, q.z - q.c], [x, q.y - .010, q.z + q.c * .5], [x, q.y, q.z + q.c], [x, q.y + .016, q.z + q.c * .5], [x, q.y + q.c * t + .014, q.z - q.c]]; }), { c, ...shiny });

/** A Formula 1 car of the years since 2022, drawn after photographs of the McLarens of 2022 to 2024: the long nose on the wing, big covered wheels, the halo, the swept sidepods over a wide floor and the rounded rear wing. */
export const formula: CarModel = {
  id: 'formula', name: 'Formula Racer', line: 'Hybrid V6  /  1000 hp', open: true, seat: { x: 0, y: .20, z: .05 }, back: 0.72, hands: .36, drive: { top: 47, push: 16.5, grip: 27, down: .021, sharp: 14, brake: 34, slide: .1, gears: 8 }, voice: VOICES.formula,
  shape: {
    z0: -2.02, z1: 2.62, tuck: .72,
    w: [[-2.02, .13], [-1.6, .20], [-1.2, .36], [-.8, .58], [-.35, .70], [.05, .715], [.34, .66], [.48, .40], [.70, .315], [1.4, .235], [2.2, .150], [2.62, .095]],
    mid: [[-2.02, .36], [-1.2, .34], [-.6, .42], [.1, .50], [.6, .44], [1.4, .42], [2.62, .24]], low: [[-2.02, .24], [-1.0, .11], [.4, .11], [.9, .18], [1.5, .27], [2.2, .22], [2.62, .165]],
    top: [[-2.02, .48], [-1.5, .56], [-1.0, .62], [-.6, .70], [-.38, .70], [.62, .665], [1.2, .600], [1.9, .470], [2.40, .345], [2.62, .275]], square: [[-2.02, 2.4], [-.4, 3.0], [.3, 3.4], [.6, 3], [2.62, 2.5]],
    front: { z: 1.70, r: .345, w: .30, x: .815, gap: -1 }, rear: { z: -1.56, r: .355, w: .40, x: .790, gap: -1 },
    cabin: { a: .62, f: .60, r: -.38, c: -.40, h: [[-.4, .5], [.6, .5]], w: [[-.40, .25], [-.1, .30], [.3, .29], [.62, .18]], square: 3, side: .5, post: .05, back: C } },
  paint: { body: P, seat: '#2f2c36', dash: '#2b2933', rim: '#3f3d47', cuts: [.50, -.95], tone: (z, q) => z > .50 ? (q < .40 ? C : undefined) : z < -.95 ? (q < .5 ? C : undefined) : q < .58 ? C : undefined },
  wheels(k, axle) {
    wheels('#2a2933', { plain: '#23222b', size: .70, ring: '#3f3d47' })(k, axle); const w = axle === 'rear' ? k.s.rear : k.s.front, R = w.r * .70, W = w.w / 2;
    for (const s of axle === 'rear' ? [1, -1] : [axle === 'fl' ? 1 : -1]) k.b.at(s * w.x, w.r, w.z, 0, () => { for (const [r0, r1, c] of [[.93, .78, '#2f6fd0'], [.76, .62, '#f2c53d'], [.60, .46, '#3fae5c'], [.44, .30, '#e0453a']] as const) k.b.lathe([[R * r0, W + .004], [R * (r0 + r1) / 2, W + .010], [R * r1, W + .004]], 0, 0, 0, { c, ink: 'none' }, 22, false); k.b.lathe([[.030, W - .01], [.028, W + .022], [0, W + .026]], 0, 0, 0, { c: '#c9ced6', ink: 'thin' }, 8); k.b.lathe([[w.r * .955, W - .002], [w.r * .90, W + .004], [w.r * .885, W + .003]], 0, 0, 0, { c: '#f2c53d', ink: 'none' }, 24, false); }, 0, -s * H);
  },
  draw(k) {
    const { b, s } = k, F = s.front, R = s.rear;
    /* ---- front wing: four blades swept back from the tip of the nose, end plates turned up ---- */
    const bend = (x: number): number => Math.min(1, Math.abs(x) / .90), hump = (u: number): number => Math.sin(Math.min(1, Math.max(0, (u - .05) / .75)) * Math.PI * .72);
    blade(b, -.90, .90, 18, x => ({ y: .085 + .030 * hump(bend(x)), z: 2.600 - .24 * bend(x) ** 1.3, c: .085, lean: .12 }), C);
    for (const q of [1, -1]) for (const [e, c] of [P, C, P].entries()) blade(b, q > 0 ? .11 : -.90, q > 0 ? .90 : -.11, 10, x => { const u = bend(x); return { y: .115 + (e + 1) * .050 * (.55 + .75 * hump(u)) - .012, z: 2.535 - (e + 1) * .105 - .24 * u ** 1.3, c: .068, lean: .55 }; }, c);
    for (const q of [1, -1]) { profile(b, q * .915, [[2.48, .060], [1.99, .060], [1.94, .200], [2.00, .390], [2.17, .340], [2.45, .150]], .018, { c: P, ...shiny }); b.at(q * .945, .12, 2.14, 0, () => b.rbox(.05, .012, .26, 0, 0, 0, .005, { c: C, ink: 'hull' }), .12); }
    /* ---- nose ---- */
    k.patch('t', [[0, 2.615], [.080, 2.59], [.105, 2.36], [0, 2.30]], C, { ...gloss, lift: .004 }); k.tube('t', [[.105, 2.36], [0, 2.30]], .007, { c: SKY, ink: 'none' }); { const p = k.on('t', 0, 1.50); b.bar([[0, p[1], 1.50], [0, p[1] + .11, 1.48]], .006, { c: BLACK, ink: 'none' }, 4); } for (const q of [1, -1]) b.bar([[q * .10, k.on('t', .10, 1.95)[1], 1.95], [q * .17, k.on('t', .16, 1.2)[1], 1.2], [q * .22, k.on('t', .21, .78)[1], .78]], .008, { c: SKY, ink: 'none' }, 4, 10);
    /* ---- little wings round the front tyres, and the wishbones ---- */
    for (const q of [1, -1]) { const x = q * (F.x - F.w / 2 - .022), A = Array.from({ length: 8 }, (_, i) => .55 + 1.35 * i / 7); b.loft(A.map(a => { const c = Math.cos(a), d = Math.sin(a), r0 = F.r - .11, r1 = F.r + .030; return [[x - .008, F.r + d * r0, F.z - c * r0], [x + .008, F.r + d * r0, F.z - c * r0], [x + .008, F.r + d * r1, F.z - c * r1], [x - .008, F.r + d * r1, F.z - c * r1]]; }), { c: C, ink: 'hull' }); b.bar(A.map(a => [x + q * .02, F.r + Math.sin(a) * (F.r + .030), F.z - Math.cos(a) * (F.r + .030)]), .011, { c: P, ink: 'hull' }, 5, 12);
      for (const [w, y0, y1] of [[F, .31, .47], [R, .30, .48]] as const) { for (const [y, dz] of [[y0, .22], [y0, -.20], [y1, .18], [y1, -.18]]) b.bar([[q * .14, y, w.z + dz], [q * (w.x - .16), y - .02, w.z + dz * .15]], .0155, { c: BLACK, ink: 'hull' }, 5); b.bar([[q * .15, y0 - .02, w.z - .05], [q * (w.x - .17), y1 - .03, w.z]], .012, { c: BLACK, ink: 'none' }, 5); b.at(q * (w.x - w.w / 2 - .01), w.r, w.z, 0, () => b.lathe([[w.r * .62, -.04], [w.r * .62, .05], [0, .05]], 0, 0, 0, { c: C, ink: 'hull' }, 14), 0, q * H); } }
    /* ---- sidepods: a wide slot of a mouth over a deep undercut; the floor reaches out to the tyres ---- */
    for (const q of [1, -1]) {
      b.at(q * .505, .575, .415, q * .22, () => { b.rbox(.34, .125, .10, 0, -.05, 0, .045, { c: C, ...shiny }); b.rbox(.28, .075, .02, 0, -.025, .046, .030, { c: PIT, ink: 'thin' }); }, .10); k.patch('s', [[.20, .600], [-.10, .625], [-.55, .575], [-.90, .430], [-.55, .470], [-.05, .500], [.20, .520]], P, { ...gloss, side: q as 1 | -1, lift: .006 }); k.tube('s', [[.22, .505], [-.05, .487], [-.55, .456], [-.92, .415]], .007, { c: SKY, ink: 'none' }, { side: q as 1 | -1, round: true });
      b.loft([[.98, .30, .42, .10], [.60, .36, .66, .085], [.10, .40, .80, .075], [-.60, .40, .82, .075], [-1.05, .36, .72, .080], [-1.30, .30, .54, .090]].map(([z, x0, x1, y]) => [[q * x0, y, z], [q * x1, y, z], [q * x1, y + .020, z], [q * x0, y + .035, z]]), { c: C, ink: 'hull' }); b.bar([[q * .44, .125, .96], [q * .67, .165, .58], [q * .81, .145, .10], [q * .83, .130, -.55], [q * .73, .135, -1.02]], .012, { c: '#55525f', ink: 'hull' }, 5, 16); for (const x of [.44, .52, .60]) profile(b, q * x, [[.92 - (x - .44) * 1.5, .09], [.50, .09], [.50, .26], [.80 - (x - .44) * 1.5, .22]], .010, { c: C, ink: 'thin' });
      for (const [x, w0] of [[.16, 1], [.30, .96], [.43, .9]]) profile(b, q * x, [[-1.60, .08], [-2.14 * w0, .20], [-2.16 * w0, .36], [-1.66, .30]], .012, { c: C, ink: 'thin' });
    }
    b.skin([[-1.50, .09], [-1.80, .16], [-2.14, .33]].map(([z, y]) => [-.46, -.2, .2, .46].map(x => [x, y, z])), [0, 1, 2].map(() => [0, 1, 2, 3].map(() => [0, -.9, -.4])), { ink: 'none' }, () => PIT); b.rbox(.92, .020, .03, 0, .330, -2.14, .008, { c: C, ink: 'hull' });
    /* ---- airbox behind the head, the cover falling away behind it, and the fin ---- */
    b.loft([[-.55, .170, .66, .130, 1.02], [-.68, .180, .62, .112, 1.01], [-.95, .165, .58, .070, .925], [-1.35, .115, .50, .030, .800], [-1.72, .070, .44, .013, .700]].map(([z, w0, y0, w1, y1]) => [[-w0, y0, z], [w0, y0, z], [w0 * .96, (y0 + y1) / 2, z], [w1, y1 - .02, z], [w1 * .6, y1, z], [-w1 * .6, y1, z], [-w1, y1 - .02, z], [-w0 * .96, (y0 + y1) / 2, z]]), { c: P, ...shiny }); b.at(0, .900, -.542, 0, () => { b.rbox(.205, .150, .05, 0, -.045, 0, .060, { c: C, ink: 'hull' }); b.rbox(.150, .100, .02, 0, -.022, .022, .045, { c: PIT, ink: 'none' }); });
    for (const q of [1, -1]) b.loft([[-.60, .700, .900], [-1.0, .660, .830], [-1.4, .590, .720]].map(([z, y0, y1]) => { const t = (-.60 - z) / .8, x0 = .186 - .07 * t, x1 = .150 - .085 * t; return [[q * (x0 - .02), y0, z], [q * (x0 + .020), y0, z], [q * (x1 + .024), y1, z], [q * (x1 - .02), y1, z]]; }), { c: C, ink: 'none', ...gloss });
    profile(b, 0, [[-1.05, .86], [-1.78, .64], [-1.84, .74], [-1.70, .835], [-1.20, .930]], .012, { c: C, ink: 'hull' }); b.rbox(.030, .070, .05, 0, 1.015, -.64, .008, { c: BLACK, ink: 'hull' }); b.rbox(.24, .035, .055, 0, 1.075, -.64, .012, { c: '#e8e24a', ink: 'hull' });
    /* ---- the halo ---- */
    b.bar([[-.33, .665, -.34], [-.345, .93, -.12], [-.245, 1.015, .24], [0, 1.02, .49], [.245, 1.015, .24], [.345, .93, -.12], [.33, .665, -.34]], .034, { c: P, ...shiny }, 7, 24); b.bar([[0, 1.005, .49], [0, .85, .60], [0, .655, .74]], .024, { c: C, ink: 'hull' }, 6); for (const q of [1, -1]) b.rbox(.050, .080, .46, q * .325, .645, -.10, .024, { c: C, ink: 'hull' });
    /* ---- mirrors ---- */
    for (const q of [1, -1]) { b.bar([[q * .30, .66, .45], [q * .52, .74, .48]], .012, { c: BLACK, ink: 'none' }, 4); b.bar([[q * .62, .56, .40], [q * .62, .70, .47]], .010, { c: BLACK, ink: 'none' }, 4); b.rbox(.20, .085, .06, q * .60, .695, .48, .025, { c: C, ink: 'hull' }); b.box(.176, .066, .004, q * .60, .7045, .449, { c: '#cfe6ea', ink: 'thin' }); k.glasses.push({ x: q * .60, y: .7375, z: .4455, w: .170, h: .060, yaw: 0 }); }
    /* ---- rear wing: the tips roll down into the end plates ---- */
    const roll = (x: number): number => Math.abs(x) / .50; blade(b, -.50, .50, 16, x => ({ y: .905 + .030 * roll(x) ** 2 - .20 * Math.max(0, roll(x) - .80) ** 1.5 * 5, z: -2.00, c: .125, lean: .20 }), C); blade(b, -.49, .49, 14, x => ({ y: .985 - .22 * Math.max(0, roll(x) - .84) ** 1.5 * 5, z: -2.175, c: .080, lean: .85 }), P);
    for (const q of [1, -1]) { profile(b, q * .505, [[-1.80, .870], [-1.86, .560], [-2.02, .300], [-2.16, .300], [-2.30, .560], [-2.31, .985], [-2.18, 1.030], [-1.92, .955]], .018, { c: P, ...shiny }); b.box(.014, .30, .012, q * .505, .60, -2.312, { c: TAIL, glow: 1, ink: 'none' }); } blade(b, -.49, .49, 8, () => ({ y: .480, z: -2.06, c: .075, lean: .5 }), C); blade(b, -.49, .49, 8, () => ({ y: .400, z: -1.96, c: .075, lean: .35 }), C);
    b.bar([[0, .58, -1.86], [0, .80, -1.97], [0, .965, -2.10]], .018, { c: C, ink: 'hull' }, 6); k.pipes([0], .560, -2.04, .062, '#aab0bb'); b.rbox(.16, .16, .30, 0, .245, -2.05, .03, { c: C, ink: 'hull' }); b.box(.085, .11, .02, 0, .270, -2.205, { c: TAIL, glow: .9, ink: 'thin' });
  },
};
