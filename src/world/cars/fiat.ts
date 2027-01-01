import { VOICES } from '../../systems/voices';
import type { CarModel } from '../carModels';
import { BLACK, H, LAMP, disc, gloss, rod, wheels } from './parts';

const AZURE = '#8fcbe2', CHROME = '#e3e7ec', ROOF = '#3f3a42', PIT = '#1a1920';

/** Fiat Nuova 500, the 500 L of 1968. Measured from a photograph taken square to its side: 2.97 m long, 1.32 wide, wheels 1.84 apart; the roof is a hand higher here, for the heads of the people of this house. */
export const fiat: CarModel = {
  id: 'fiat', name: 'Fiat 500', line: 'Two cylinders  /  18 hp', seat: { x: .29, y: .50, z: -.16 }, back: .68, rear: { x: [.24, -.24], y: .36, z: -.60, back: .56, legs: .44 }, drive: { top: 21, push: 5.5, grip: 13, down: 0, sharp: 8, brake: 14, slide: .15, gears: 4 }, voice: VOICES.fiat,
  shape: {
    z0: -1.47, z1: 1.43, tuck: .93,
    w: [[-1.47, .36], [-1.42, .49], [-1.25, .60], [-.92, .670], [-.5, .650], [.4, .645], [.92, .665], [1.18, .625], [1.33, .53], [1.40, .42], [1.43, .28]],
    mid: [[-1.47, .58], [0, .60], [1.43, .56]], low: [[-1.47, .33], [-1.1, .26], [0, .22], [1.1, .25], [1.43, .33]],
    sx: [[-1.47, .25], [-1.25, .45], [-.8, .55], [.4, .55], [.92, .525], [1.18, .47], [1.33, .375], [1.40, .28], [1.43, .17]],
    sy: [[-1.47, .735], [-1.36, .825], [-1.1, .905], [-.8, .930], [.4, .925], [.75, .910], [.95, .880], [1.15, .825], [1.30, .745], [1.40, .665], [1.43, .62]],
    top: [[-1.47, .76], [-1.36, .855], [-1.1, .960], [-.8, 1.0], [.5, 1.0], [.75, .965], [.95, .925], [1.15, .865], [1.30, .790], [1.40, .705], [1.43, .655]], square: [[-1.47, 2.5], [0, 2.8], [1.43, 2.4]],
    front: { z: .92, r: .275, w: .145, x: .590, gap: .030 }, rear: { z: -.92, r: .275, w: .145, x: .600, gap: .030 },
    house: { a: .66, c: -1.34, w: [[-1.34, .34], [-1.05, .49], [-.6, .575], [0, .585], [.38, .57], [.54, .535], [.66, .42]], h: [[-1.34, .875], [-1.15, 1.085], [-.95, 1.250], [-.62, 1.405], [-.25, 1.452], [.18, 1.405], [.66, .975]],
      rail: [[-1.28, .36, .900], [-1.0, .43, 1.120], [-.64, .47, 1.325], [-.2, .485, 1.380], [.16, .49, 1.340], [.54, .505, .995]],
      win: [[[-.30, .07, .89], [.12, .06, .89], [.22, .06, .86], [.46, .06, .18]], [[-1.02, .16, .24], [-.92, .10, .62], [-.72, .08, .83], [-.40, .07, .90]]], screen: [.18, .645], rear: [-1.10, -.66], post: .12, crown: 2.9 } },
  paint: { body: AZURE, seat: '#b5473a', dash: AZURE, rim: '#f3ead4' },
  wheels: (k, axle) => wheels('#eef0f2', { plain: '#dfe3e8', size: .70, ring: '#f3ead4' })(k, axle),
  draw(k) {
    const { b } = k, chrome = { c: CHROME, ink: 'hull' as const, ...gloss };
    /* ---- flanks: one crease under the windows, one soft one below, chrome along the sill ---- */
    k.ink('s', [[1.25, .745], [.64, .800], [-.34, .815], [-1.20, .770]], { round: true }); k.ink('s', [[.60, .585], [.1, .560], [-.50, .590]], { round: true }); k.ink('s', [[.52, .925], [.56, .70], [.535, .330], [.47, .285], [-.30, .285], [-.345, .340], [-.350, .925]], {}); k.handle(-.235, .800, CHROME); k.tube('s', [[.62, .262], [-.60, .262]], .012, { c: CHROME, ...gloss });
    for (const w of [k.s.front, k.s.rear]) k.tube('s', Array.from({ length: 11 }, (_, i) => { const a = .05 + 2.95 * i / 10, R = w.r + .040; return [w.z - Math.cos(a) * R, w.r + Math.sin(a) * R]; }), .014, { c: AZURE, ink: 'thin', ...gloss }, { round: true });
    for (const s of [1, -1]) { const p = k.on('s', 1.12, .700); b.ball(.013, .024, .030, s * (p[0] + .004), p[1], p[2], { c: '#ff9a3c', glow: .4, ink: 'hull' }, 0, 6); }
    /* ---- face: round eyes, two little lamps below, the badge with its whiskers ---- */
    k.ink('t', [[0, 1.370], [.22, 1.340], [.38, 1.230], [.46, 1.02], [.50, .68]], { round: true }); k.tube('t', [[0, 1.36], [0, .67]], .0085, { c: AZURE, ink: 'thin', ...gloss }); k.tube('t', [[0, 1.375], [0, 1.24]], .010, { c: CHROME, ...gloss });
    for (const s of [1, -1]) { const p = k.on('n', s * .435, .665); b.at(p[0], p[1], p[2] - .028, s * .16, () => { b.lathe([[.122, -.05], [.118, .030], [.104, .036]], 0, 0, 0, { c: AZURE, ink: 'hull', ...gloss }, 20); b.lathe([[.106, .020], [.104, .052], [.090, .060]], 0, 0, 0, { c: CHROME, ink: 'hull', ...gloss }, 20); b.lathe([[.092, .050], [.06, .076], [0, .086]], 0, 0, 0, { c: LAMP, glow: .6, ink: 'none' }, 18); }, H - .12); const q = k.on('n', s * .475, .470); disc(b, q[0], q[1], q[2] - .004, 1, .045, CHROME, gloss, .014); disc(b, q[0], q[1], q[2] + .010, 1, .035, '#fff6e0', { glow: .5, ink: 'none' }, .016); }
    { const n = k.on('n', 0, .625)[2]; b.at(0, .600, n + .012, 0, () => { b.rbox(.115, .062, .020, 0, 0, 0, .010, chrome); b.rbox(.060, .046, .008, 0, .008, .010, .006, { c: '#c93a33', ink: 'thin' }); for (const s of [1, -1]) b.bar([[s * .056, .034, 0], [s * .15, .036, -.008], [s * .25, .038, -.030]], .0085, chrome, 5); }); }
    /* ---- bumpers, with the hoops of the 500 L ---- */
    for (const d of [1, -1]) { const y = d > 0 ? .360 : .375; b.loft([[-.655, d * 1.16], [-.60, d * 1.36], [-.42, d * 1.485], [-.2, d * 1.525], [0, d * 1.535], [.2, d * 1.525], [.42, d * 1.485], [.60, d * 1.36], [.655, d * 1.16]].map(([x, z]) => [[x, y, z - d * .022], [x, y + .006, z + d * .012], [x, y + .076, z + d * .012], [x, y + .082, z - d * .022]]), chrome);
      for (const s of [1, -1]) b.bar([[s * .30, y - .035, d * 1.515], [s * .285, y + .03, d * 1.560], [s * .265, y + .150, d * 1.540], [s * .235, y + .175, d * 1.530], ...(d > 0 ? [[0, y + .180, d * 1.545]] : [[s * .235, y + .176, d * 1.50]])], .0125, chrome, 7, 12); for (const s of [1, -1]) b.bar([[s * .665, y + .03, d * 1.20], [s * .685, y + .165, d * 1.16], [s * .665, y + .190, d * 1.10], [s * .640, y + .18, d * 1.02]], .0115, chrome, 6, 10); }
    /* ---- tail: the lid of the little engine ---- */
    k.ink('b', [[0, .830], [.38, .825], [.470, .760], [.500, .400], [0, .390]], { round: false }); for (const s of [1, -1]) for (let i = 0; i < 6; i++) k.dent('b', [[s * .135, .705 + i * .0185], [s * .355, .702 + i * .0175], [s * .353, .711 + i * .0175], [s * .135, .714 + i * .0185]], .012, PIT, null, { side: 1, line: false });
    for (let i = 0; i < 14; i++) k.dent('ct', [[.012 + i * .0235, -1.165], [.024 + i * .0235, -1.165], [.024 + i * .0230, -1.215], [.012 + i * .0230, -1.215]], .012, PIT, null, { line: false });
    { const z = k.on('b', 0, .56)[2]; k.plateOn(0, .530, z - .014, .32, .125); b.rbox(.18, .050, .060, 0, .652, z - .004, .020, { c: '#2b2933', ink: 'hull', ...gloss }); b.box(.12, .008, .02, 0, .646, z - .020, { c: LAMP, glow: .6, ink: 'none' }); b.rbox(.032, .050, .030, 0, .775, k.on('b', 0, .80)[2] - .004, .010, chrome); }
    for (const s of [1, -1]) { const r = k.on('b', s * .440, .570); b.at(r[0] + s * .012, 0, r[2] - .004, s * .55, () => { b.rbox(.082, .190, .046, 0, .470, 0, .014, chrome); b.box(.062, .098, .012, 0, .480, -.022, { c: '#e0352a', glow: .6, ink: 'none' }); b.box(.062, .072, .012, 0, .580, -.022, { c: '#ff9a3c', glow: .55, ink: 'none' }); }); } k.write('b', 'FIAT 500', .295, .672, .028, CHROME, { gap: .3, lift: .006 }); k.pipes([-.30], .285, -1.46, .024);
    /* ---- the cloth roof, rolled back a little ---- */
    k.patch('ct', [[0, .13], [.385, .11], [.395, -.46], [0, -.49]], ROOF, { lift: .006 }); for (const z of [-.04, -.18, -.32]) k.ink('ct', [[0, z], [.385, z - .006]], { lift: .012 }); b.bar([-.38, -.19, 0, .19, .38].map(x => { const p = k.on('ct', x, -.47); return [x, p[1] + .024, -.48]; }), .034, { c: ROOF, ink: 'hull' }, 7); for (const s of [1, -1]) rod(b, [[s * .385, k.on('ct', .385, .10)[1] + .012, .11], [s * .395, k.on('ct', .395, -.44)[1] + .012, -.45]], .010, chrome);
    for (const s of [1, -1]) rod(b, [[s * .10, k.cab(.63, 1)[1] + .016, .655], [s * .26, k.cab(.44, .9)[1] + .020, .475]], .006, { c: BLACK, ink: 'none' }); k.mirror(.42, 1.015, .575, CHROME);
  },
};
