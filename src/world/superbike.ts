import type { Look, MeshBatch } from './MeshBatch';
import { FX } from './MeshBatch';
import { GRIP, PEG, STAND, WHEELS } from './bikeFrame';

/**
 * A supercharged hyperbike, painted like everything else: mirror-black fairings with winglets, a green trellis frame,
 * a single-sided swingarm and one fat titanium silencer. Also the source of reference/bike.html (npm run reference).
 * It faces +z, stands on y = 0, +x is the rider's left, in metres.
 */
export const PART = { BODY: 0, BARS: 1, FRONT: 2, REAR: 3, STAND: 4 } as const;
export type Part = typeof PART[keyof typeof PART];
/** Pictures on the bike, as places in a texture: [u0,v0,u1,v1]. */
export interface BikeDecals { plate: number[]; name: number[]; dash: number[] }
/** Its colours: the lacquer, and the frame with everything that matches it. */
export interface BikeColours { paint: string; accent: string }
export const BIKE_COLOURS: BikeColours = { paint: '#343642', accent: '#74cc3e' };

const BLACK = '#23222b', CARBON = '#302f3a', GOLD = '#d9a441', STEEL = '#6a7080', TITAN = '#b9b0aa';
type P3 = [number, number, number];

export function buildSuperbike(on: (part: Part, build: (b: MeshBatch) => void) => void, uv: BikeDecals, colours: BikeColours = BIKE_COLOURS): void {
  const GREEN = colours.accent;
  const hull = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', ...o }), bare = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'none', ...o });
  const paint = hull(colours.paint, { fx: FX.GLOSS }), silver = hull('#8d94a3', { fx: FX.GLOSS }), blk = hull(BLACK), carbon = hull(CARBON), green = hull(GREEN), steel = hull(STEEL, { top: '#878d9c' });
  /** A body symmetrical about the middle: for each z, half an outline from the top centre round to the bottom centre as [x, y] or [x, y, dz]. */
  const body = (b: MeshBatch, rows: { z: number; p: number[][] }[], k: Look, cap?: string) => b.loft(rows.map(({ z, p }) => [...p.map(q => [q[0], q[1], z + (q[2] ?? 0)]), ...p.slice(1, -1).reverse().map(q => [-q[0], q[1], z + (q[2] ?? 0)])]), k, cap);
  /** A curved panel on one side: for each z, its top and bottom edge and how far out it stands. */
  const blade = (b: MeshBatch, s: number, rows: number[][], k: Look, thick = .022) => b.loft(rows.map(([z, top, bot, x, out]) => [[s * x, top, z], [s * (x + out), top + (bot - top) * .38, z], [s * (x + out * .7), top + (bot - top) * .75, z], [s * (x - .012), bot, z], [s * (x - thick - .012), bot, z], [s * (x - thick), top, z]]), k);
  const wheel = (b: MeshBatch, { z, r }: { z: number; r: number }, half: number) => b.at(0, r, z, 0, () => {
    const ring = (rad: number, x: number, w: number, k: Look, seg = 5) => b.bar(Array.from({ length: 23 }, (_, i): P3 => { const a = i / 22 * Math.PI * 2; return [x, Math.sin(a) * rad, Math.cos(a) * rad]; }), w, k, seg, 28), rim = r - .095;
    b.at(0, 0, 0, 0, () => { b.lathe([[rim, -half * .86], [rim + .035, -half], [r - .030, -half * .94], [r - .008, -half * .55], [r, 0], [r - .008, half * .55], [r - .030, half * .94], [rim + .035, half], [rim, half * .86]], 0, 0, 0, blk, 28); b.lathe([[rim, half * .86], [rim - .012, 0], [rim, -half * .86]], 0, 0, 0, bare('#3b3a45'), 28); }, 0, -Math.PI / 2);
    for (const s of [-1, 1]) ring(rim + .004, s * half * .86, .0085, bare(GREEN)); b.at(-half * .8, 0, 0, 0, () => b.cyl(.045, .045, half * 1.6, 0, 0, 0, steel, 12), 0, -Math.PI / 2);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; for (const d of [-.17, .17]) b.bar([[0, Math.sin(a) * .035, Math.cos(a) * .035], [0, Math.sin(a + d) * (rim + .006), Math.cos(a + d) * (rim + .006)]], .0135, hull('#4a4954'), 5); }
  });
  const disc = (b: MeshBatch, z: number, y: number, x: number, r: number) => { b.at(x - .004, y, z, 0, () => { b.cyl(r, r, .008, 0, 0, 0, hull('#aeb3bd'), 24); b.cyl(r * .58, r * .58, .012, 0, -.002, 0, bare(CARBON), 16); }, 0, -Math.PI / 2); b.at(x + .004, y, z, 0, () => b.cyl(r * .58, r * .58, .004, 0, 0, 0, bare(CARBON), 16), 0, Math.PI / 2); };

  on(PART.FRONT, b => { wheel(b, WHEELS.front, .058); for (const s of [-1, 1]) disc(b, WHEELS.front.z, WHEELS.front.r, s * .064, .138); });
  on(PART.REAR, b => { wheel(b, WHEELS.rear, .094); b.at(.088, WHEELS.rear.r, WHEELS.rear.z, 0, () => b.cyl(.088, .088, .010, 0, 0, 0, hull(GOLD), 18), 0, -Math.PI / 2); disc(b, WHEELS.rear.z, WHEELS.rear.r, -.06, .10); });

  on(PART.BODY, b => {
    /* ---- engine, frame and swingarm ---- */
    b.rbox(.29, .20, .40, 0, .225, .00, .045, steel); b.at(0, .37, .13, 0, () => { b.rbox(.31, .20, .20, 0, 0, 0, .03, hull('#4b4a57')); for (let i = 0; i < 4; i++) b.box(.325, .012, .205, 0, .03 + i * .042, 0, bare('#7d8392')); b.rbox(.33, .07, .22, 0, .19, 0, .03, steel); }, .30);
    b.box(.30, .30, .035, 0, .30, .395, { c: '#3a3945', ink: 'thin' }); for (let i = 0; i < 7; i++) b.box(.27, .012, .01, 0, .325 + i * .038, .415, bare('#6d7280'));
    for (const s of [-1, 1]) { b.at(s * .145, .32, -.06, 0, () => { b.cyl(.088, .080, .030, 0, 0, 0, hull('#8b91a0'), 16); b.cyl(.050, .046, .040, 0, 0, 0, hull(s > 0 ? GOLD : CARBON), 12); }, 0, -s * Math.PI / 2); b.bar([[s * .05, .31, .12], [s * .148, .31, .14]], .045, hull('#7a808f'), 10); }
    // the supercharger: a bright snail behind the cylinders, fed from the nose
    b.at(.112, .545, -.085, 0, () => { b.lathe([[.030, 0], [.082, .006], [.090, .030], [.078, .052], [.045, .060], [.030, .060]], 0, 0, 0, hull('#d5d9e0'), 18); b.cyl(.030, .030, .066, 0, 0, 0, bare(BLACK), 12); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.bar([[0, .067, 0], [Math.sin(a) * .027, .067, Math.cos(a) * .027]], .004, bare('#e9edf2'), 4); } }, 0, -Math.PI / 2); b.bar([[.16, .60, -.06], [.17, .655, .08], [.13, .68, .24]], .026, hull('#aab0bc'), 8);
    for (const s of [-1, 1]) {
      const N: Record<string, P3> = { head: [s * .070, .835, .345], neck: [s * .075, .690, .400], a: [s * .182, .775, .150], b: [s * .190, .600, .165], c: [s * .196, .690, -.030], d: [s * .194, .500, -.030], pivot: [s * .165, .440, -.215], seat: [s * .120, .760, -.200] };
      for (const [p, q] of [['head', 'a'], ['a', 'c'], ['c', 'seat'], ['neck', 'b'], ['b', 'd'], ['d', 'pivot'], ['head', 'neck'], ['a', 'b'], ['b', 'c'], ['c', 'd'], ['c', 'pivot'], ['neck', 'a']]) b.bar([N[p], N[q]], .0165, green, 7);
      b.rbox(.035, .16, .11, s * .165, .365, -.225, .015, carbon); b.bar([[s * .16, PEG.y - .005, PEG.z + .02], [s * (PEG.x + .06), PEG.y - .018, PEG.z]], .013, blk, 6); b.at(s * .172, PEG.y - .02, PEG.z - .01, 0, () => b.box(.008, .13, .10, 0, 0, 0, { c: '#8b91a0', ink: 'thin' })); b.bar([[s * .185, PEG.y - .03, PEG.z + .02], [s * .19, PEG.y - .035, PEG.z + .16], [s * .215, PEG.y - .035, PEG.z + .165]], .008, bare('#aeb3bd'), 5);
    }
    b.bar([[.02, .45, -.20], [.115, .44, -.33], [.142, .385, -.52], [.135, .335, -.695]], .046, silver, 9); b.bar([[.115, .50, -.30], [.140, .43, -.52], [.138, .36, -.66]], .020, silver, 6); b.at(.10, .32, -.70, 0, () => b.cyl(.058, .050, .070, 0, 0, 0, hull('#8b91a0'), 14), 0, -Math.PI / 2);
    b.bar([[.105, .395, -.24], [.108, .408, -.70]], .008, bare(GOLD), 4); b.bar([[.105, .29, -.24], [.108, .236, -.70]], .008, bare(GOLD), 4); b.bar([[-.02, .45, -.24], [-.01, .72, -.30]], .034, green, 9);

    // the airbox and side covers that fill the middle of a heavy bike
    body(b, [{ z: .20, p: [[0, .80], [.10, .80], [.135, .74], [.12, .60], [0, .58]] }, { z: -.05, p: [[0, .80], [.12, .80], [.145, .73], [.13, .60], [0, .58]] }, { z: -.24, p: [[0, .79], [.11, .79], [.142, .73], [.11, .55], [0, .53]] }, { z: -.40, p: [[0, .79], [.10, .79], [.130, .74], [.07, .64], [0, .63]] }], carbon);
    for (const s of [-1, 1]) blade(b, s, [[-.12, .770, .560, .148, .014], [-.25, .768, .580, .146, .016], [-.40, .776, .680, .140, .010]], paint);

    /* ---- exhaust: four pipes into one, then the silencer on the right ---- */
    for (let i = 0; i < 4; i++) { const x = -.108 + i * .072; b.bar([[x, .50, .235], [x * .95, .43, .335], [x * .8, .27, .325], [x * .55 - .02, .185, .16], [-.05, .175, -.04]], .021, hull(i % 2 ? '#c2a184' : '#b08f78'), 7); }
    b.bar([[-.05, .175, -.05], [-.10, .185, -.18], [-.185, .27, -.28]], .040, hull('#a58d86'), 9);
    const pipe = (a: number, z: number, r: number, k: Look) => { const f = (t: number): P3 => [-.185 - .055 * t, .265 + .235 * t, -.275 - .435 * t]; b.bar([f(a), f(z)], r, k, 14); };
    pipe(0, .20, .047, hull('#8c84a8')); pipe(.20, .32, .056, hull('#c39a6a')); pipe(.30, .88, .064, hull(TITAN, { fx: FX.GLOSS })); pipe(.86, 1.0, .055, blk); pipe(.985, 1.012, .036, bare('#121117')); pipe(.56, .60, .0665, bare(GREEN));

    /* ---- bodywork ---- */
    const nose = (z: number, top: number, w: number, bot: number, dz = 0) => ({ z, p: [[0, top, dz], [w * .52, top - .018, dz * .6], [w * .96, top - (top - bot) * .38], [w, top - (top - bot) * .55, -dz * .3], [w * .55, bot, -dz * .4], [0, bot, 0]] });
    body(b, [nose(.985, .790, .030, .745), nose(.925, .842, .098, .708, .01), nose(.80, .918, .160, .668, .01), nose(.64, .978, .205, .640), nose(.50, 1.008, .226, .640), nose(.405, 1.000, .228, .665)], paint, '#1d1c24');
    body(b, [{ z: .80, p: [[0, .926], [.045, .915], [.07, .890], [0, .88]] }, { z: .68, p: [[0, 1.030], [.090, .990], [.122, .93], [0, .92]] }, { z: .54, p: [[0, 1.118], [.115, 1.070], [.150, .97], [0, .95]] }, { z: .435, p: [[0, 1.150], [.120, 1.100], [.156, .99], [0, .97]] }], hull('#55687f', { fx: FX.GLOSS }), '#25262f');
    b.at(0, .985, .398, Math.PI, () => b.decal(.17, .085, 0, .02, .004, uv.dash, .75), .30);
    // ram-air mouth, lamps and winglets
    b.at(0, .735, .945, 0, () => { b.rbox(.085, .046, .06, 0, -.024, .012, .015, blk); b.rbox(.066, .024, .012, 0, -.013, .040, .005, { c: '#fff0c0', glow: .9, ink: 'none' }); }, .15);
    for (const s of [-1, 1]) {
      b.bar([[s * .046, .806, .948], [s * .105, .822, .905], [s * .163, .862, .790]], .0085, { c: '#e9ffd0', glow: .9, ink: 'none' }, 5); b.bar([[s * .055, .772, .955], [s * .125, .765, .885], [s * .185, .770, .760]], .016, blk, 6);
      for (const [y, z, w] of [[.835, .63, .115], [.735, .56, .105]]) b.at(s * (.205 + w / 2), y, z, s * .16, () => { b.box(w, .010, .115, 0, 0, 0, { c: CARBON, top: '#4a4957', ink: 'thin' }); b.box(.009, .060, .128, s * w / 2, -.026, 0, { c: GREEN, ink: 'thin' }); }, .10, -s * .13);
      blade(b, s, [[.60, .700, .610, .185, .012], [.48, .735, .440, .212, .022], [.34, .665, .270, .214, .026], [.18, .500, .185, .204, .026], [.02, .345, .165, .188, .020], [-.13, .235, .175, .165, .008]], paint);
      b.bar([[s * .197, .702, .60], [s * .224, .737, .48], [s * .226, .667, .34], [s * .216, .502, .18], [s * .200, .347, .02], [s * .174, .237, -.13]], .0075, bare(GREEN), 5); for (let i = 0; i < 3; i++) b.at(s * .238, .47 - i * .055, .315 - i * .035, 0, () => b.box(.008, .016, .10, 0, 0, 0, bare(BLACK)), .55);
      b.at(s * .2445, .345, .235, s * Math.PI / 2, () => b.decal(.225, .062, 0, 0, 0, uv.name, .10), 0, s * .42);
    }
    body(b, [{ z: .37, p: [[0, .26], [.13, .26], [.17, .24], [.12, .165], [0, .155]] }, { z: .12, p: [[0, .24], [.13, .24], [.178, .20], [.12, .135], [0, .125]] }, { z: -.20, p: [[0, .20], [.08, .20], [.125, .18], [.09, .145], [0, .14]] }], silver);
    const tank = (z: number, top: number, w: number, bot: number) => ({ z, p: [[0, top], [w * .55, top - .012], [w * .93, top - .055], [w, top - .115], [w * .72, bot], [0, bot]] });
    body(b, [tank(.375, .945, .115, .76), tank(.29, 1.000, .160, .74), tank(.16, 1.022, .190, .74), tank(.02, 1.000, .188, .74), tank(-.09, .930, .135, .74), tank(-.175, .852, .090, .75)], paint); b.bar([[0, 1.004, .29], [0, 1.026, .16], [0, 1.004, .02], [0, .935, -.09]], .009, bare(GREEN), 5); b.at(0, 1.018, .19, 0, () => b.cyl(.036, .034, .014, 0, 0, 0, steel, 14), .02);
    body(b, [{ z: -.10, p: [[0, .815], [.075, .812], [.095, .79], [0, .77]] }, { z: -.22, p: [[0, .815], [.105, .808], [.128, .782], [0, .755]] }, { z: -.40, p: [[0, .828], [.110, .820], [.132, .792], [0, .765]] }, { z: -.47, p: [[0, .870], [.090, .862], [.115, .80], [0, .79]] }], hull('#3a2c30', { top: '#4c3b40' }));
    body(b, [{ z: -.12, p: [[0, .775], [.10, .775], [.128, .75], [.07, .70], [0, .70]] }, { z: -.40, p: [[0, .79], [.12, .79], [.146, .765], [.08, .715], [0, .715]] }, { z: -.52, p: [[0, .872], [.095, .868], [.145, .82], [.08, .755], [0, .755]] }, { z: -.74, p: [[0, .915], [.080, .910], [.112, .880], [.06, .825], [0, .825]] }, { z: -.97, p: [[0, .975], [.026, .972], [.042, .958], [.025, .935], [0, .935]] }], paint);
    b.rbox(.165, .030, .20, 0, .892, -.61, .014, hull('#3a2c30', { top: '#4c3b40' })); for (const s of [-1, 1]) { b.bar([[s * .148, .770, -.41], [s * .148, .822, -.53], [s * .115, .882, -.74], [s * .045, .959, -.965]], .0065, bare(GREEN), 5); b.bar([[s * .010, .945, -.972], [s * .040, .950, -.955], [s * .066, .925, -.88]], .009, { c: '#ff5050', glow: .85, ink: 'none' }, 5); }
    b.bar([[0, .84, -.78], [0, .735, -.90]], .014, blk, 6); b.at(0, .675, -.925, Math.PI, () => { b.box(.215, .076, .010, 0, -.038, -.006, { c: BLACK, ink: 'thin' }); b.decal(.20, .066, 0, 0, .002, uv.plate, .1); }, -.20);
    b.loft(Array.from({ length: 6 }, (_, i) => { const a = 1.15 + i * .22, r = WHEELS.rear.r + .018, z = WHEELS.rear.z + Math.cos(a) * r, y = WHEELS.rear.r + Math.sin(a) * r, c = Math.cos(a) * .012, d = Math.sin(a) * .012; return [[-.075, y, z], [0, y + d * 1.6, z + c * 1.6], [.075, y, z], [.075, y - d, z - c], [-.075, y - d, z - c]]; }), carbon);
  });

  on(PART.BARS, b => {
    for (const s of [-1, 1]) {
      const x = s * .098; b.bar([[x, .905, .386], [x, .560, .570]], .0285, hull(GOLD), 10); b.bar([[x, .575, .562], [x, WHEELS.front.r - .01, WHEELS.front.z - .012]], .0195, hull('#c9ced6'), 9); b.rbox(.042, .085, .070, x, WHEELS.front.r - .045, WHEELS.front.z - .012, .015, carbon); b.rbox(.036, .100, .062, s * .092, WHEELS.front.r + .045, WHEELS.front.z - .122, .014, hull(GREEN));
      b.bar([[x, .890, .394], [s * .165, .897, .350], [s * GRIP.x, GRIP.y - .003, GRIP.z]], .0125, steel, 7); const o = (t: number): P3 => [s * (GRIP.x + .062 * t), GRIP.y - .001 * t, GRIP.z - .037 * t]; b.bar([o(-1), o(1)], .0195, blk, 9); b.bar([o(.98), o(1.16)], .0215, hull('#8b91a0'), 9);
      b.bar([[s * .235, .895, .335], [s * .300, .895, .325], [s * .395, .885, .262]], .0065, hull('#aeb3bd'), 5); b.rbox(.034, .030, .040, s * .238, .888, .306, .010, blk); b.ball(.020, .024, .020, s * .175, .935, .372, hull(s < 0 ? '#e4b04a' : CARBON), 0, 6);
    }
    for (const [y, z] of [[.888, .392], [.655, .515]]) b.at(0, y, z, 0, () => b.box(.24, .026, .070, 0, -.013, 0, { c: '#4b4a57', top: '#6d7280', ink: 'thin' }), .49);
    b.loft(Array.from({ length: 8 }, (_, i) => { const a = .35 + i * .27, r = WHEELS.front.r + .016, z = WHEELS.front.z + Math.cos(a) * r, y = WHEELS.front.r + Math.sin(a) * r, w = .070 * (1 - .35 * (Math.abs(i - 3.8) / 4) ** 2), c = Math.cos(a), d = Math.sin(a); return [[-w, y - d * .040, z - c * .040], [-w * .9, y, z], [0, y + d * .016, z + c * .016], [w * .9, y, z], [w, y - d * .040, z - c * .040], [w * .8, y - d * .010, z - c * .010], [-w * .8, y - d * .010, z - c * .010]]; }), paint);
  });
  on(PART.STAND, b => b.bar([[STAND.x, STAND.y, STAND.z], [STAND.x + .10, .06, STAND.z + .01], [STAND.x + .125, .012, STAND.z + .07]], .013, blk, 6));
}
