import { VOICES } from '../systems/voices';
import type { MeshBatch } from './MeshBatch';
import type { Voice } from '../systems/SuperbikeEngine';
import { frameOf } from './bikeFrame';
import type { BikeFrame } from './bikeFrame';
import { PART } from './superbike';
import type { Part } from './superbike';
import { across, AMBER, bare, barrel, bars, BLACK, blade, blinker, body, brake, CARBON, CHROME, DARK, fork, forkAt, GOLD, guard, hull, IRON, lamp, LAMP, LEATHER, pegs, pod, prop, shine, shock, STEEL, TAIL, wheel } from './bikeKit';
import type { P3 } from './bikeKit';

/** How it rides, compared with the bike in the garage: top speed, pull, how much further it leans (radians), how quickly it tips over, and how little it minds loose ground (0 to 1). */
export interface Tune { top: number; push: number; lean: number; quick: number; dirt: number }
/** A motorbike as data: what it is, where the rider sits, how it goes, and how its five parts are drawn. */
export interface BikeDesign { id: string; name: string; line: string; frame: BikeFrame; tune: Tune; voice: Voice; build(on: (part: Part, build: (b: MeshBatch) => void) => void): void }

const both = (f: (s: 1 | -1) => void): void => { f(1); f(-1); };

/* ================= Ducati Panigale V4 ================= */
const PANIGALE = frameOf({ slant: .50, front: { z: .72, r: .30 }, rear: { z: -.70, r: .32 }, stand: [.12, .25, -.10], saddle: { y: .825, z: -.26 }, grip: { x: .335, y: .895, z: .24 }, peg: { x: .215, y: .39, z: -.31 }, pillion: { y: .945, z: -.56 }, lean: .74, hang: 1 });
const panigale: BikeDesign = { id: 'panigale', name: 'Ducati Panigale V4', line: 'V4 superbike  /  214 hp', frame: PANIGALE, tune: { top: 1.12, push: 1.12, lean: .05, quick: 1.15, dirt: 0 }, voice: VOICES.panigale, build(on) {
  const F = PANIGALE, R = '#d3222a', red = shine(R), W = '#f4ede2';
  on(PART.FRONT, b => { wheel(b, F.front, .058, { rim: '#2c2b34', kind: 'cast', n: 6, band: R, spoke: '#3a3943' }); both(s => brake(b, F.front, s * .064, .140)); });
  on(PART.REAR, b => { wheel(b, F.rear, .096, { rim: '#2c2b34', kind: 'cast', n: 6, band: R, spoke: '#3a3943' }); across(b, -.085, -.100, F.rear.r, F.rear.z, .075, hull(R), .060); brake(b, F.rear, .075, .10); });
  on(PART.BODY, b => {
    b.rbox(.29, .22, .40, 0, .22, .00, .045, hull(IRON)); barrel(b, 0, .38, .14, .75, .27, .16, .16, { fin: '#6d7280', head: '#8b4a3a' }); barrel(b, 0, .42, -.05, -.45, .24, .15, .14, { fin: '#6d7280', head: '#8b4a3a' }); both(s => { across(b, s * .145, s * .18, .31, -.05, .085, hull('#a33b35'), .078, 16); across(b, s * .18, s * .19, .31, -.05, .05, bare(s > 0 ? GOLD : CARBON), .046, 12); });
    b.box(.30, .30, .035, 0, .30, .40, { c: '#3a3945', ink: 'thin' });
    // the single swingarm on the left leaves the back wheel open to view on the right
    b.bar([[.02, .44, -.18], [.120, .43, -.33], [.150, .38, -.52], [.140, .33, -.70]], .050, shine('#a9afbb'), 9); b.bar([[.12, .52, -.30], [.145, .44, -.52], [.14, .36, -.68]], .022, shine('#a9afbb'), 6); shock(b, [.06, .70, -.30], [.08, .43, -.34], .034, '#e2b84a'); both(s => b.rbox(.035, .17, .11, s * .165, .37, -.235, .015, hull(CARBON))); pegs(b, F, [.165, .43, -.24]);
    // all of the exhaust sits under the engine and ends in two short mouths on the right
    pod(b, [[.20, .235, .12, .125], [.02, .235, .15, .115], [-.22, .235, .14, .125], [-.36, .25, .10, .16]], shine('#9a93a8')); for (const y of [.185, .245]) { b.bar([[-.10, y, -.22], [-.16, y + .015, -.37], [-.175, y + .025, -.44]], .031, hull('#8c84a8'), 10); b.bar([[-.174, y + .024, -.43], [-.177, y + .026, -.452]], .021, bare('#121117'), 8); }
    // nose: flat and wide, two dark ducts, a thin bright line over each
    const nose = (z: number, top: number, w: number, bot: number) => [z, [[0, top], [w * .55, top - .012], [w * .97, top - (top - bot) * .32], [w, top - (top - bot) * .52], [w * .60, bot], [0, bot]]] as [number, number[][]];
    body(b, [nose(.965, .800, .060, .745), nose(.915, .846, .130, .700), nose(.80, .915, .180, .660), nose(.64, .972, .212, .630), nose(.50, 1.000, .228, .630), nose(.40, .990, .228, .660)], red, '#1d1c24'); body(b, [[.79, [[0, .926], [.055, .912], [.08, .885], [0, .88]]], [.67, [[0, 1.030], [.095, .985], [.128, .925], [0, .92]]], [.53, [[0, 1.115], [.118, 1.062], [.154, .965], [0, .95]]], [.43, [[0, 1.142], [.122, 1.092], [.158, .985], [0, .97]]]], shine('#4d5a70'), '#25262f');
    both(s => { b.bar([[s * .040, .772, .968], [s * .110, .775, .918], [s * .175, .795, .812], [s * .205, .815, .690]], .025, hull(BLACK), 7); b.bar([[s * .044, .800, .962], [s * .112, .812, .906], [s * .172, .838, .800]], .0085, bare('#fffbe8', { glow: .95 }), 5); for (const [y, z] of [[.80, .60], [.70, .56]]) b.at(s * .27, y, z, s * .12, () => { b.box(.13, .010, .11, 0, 0, 0, { c: R, ink: 'thin' }); b.box(.009, .065, .12, s * .065, -.030, 0, { c: R, ink: 'thin' }); }, .10, -s * .10);
      blade(b, s, [[.61, .730, .600, .185, .014], [.50, .755, .400, .208, .024], [.34, .745, .235, .214, .028], [.16, .700, .165, .204, .028], [-.02, .560, .150, .190, .020], [-.17, .360, .160, .168, .008]], red);
      for (const [y, z] of [[.60, .315], [.50, .270]]) b.bar([[s * .238, y + .03, z + .07], [s * .244, y - .01, z - .01], [s * .234, y - .05, z - .10]], .014, hull(BLACK), 6); b.bar([[s * .218, .245, .30], [s * .216, .215, .12], [s * .196, .200, -.05]], .012, bare(W), 5); });
    pod(b, [[.40, .26, .14, .16], [.14, .24, .178, .125], [-.18, .21, .135, .14]], red);
    const tank = (z: number, top: number, w: number, bot: number) => [z, [[0, top], [w * .55, top - .010], [w * .95, top - .055], [w, top - .115], [w * .72, bot], [0, bot]]] as [number, number[][]];
    body(b, [tank(.37, .945, .120, .74), tank(.29, 1.000, .168, .72), tank(.15, 1.022, .198, .72), tank(.02, 1.000, .192, .72), tank(-.09, .925, .132, .72), tank(-.17, .858, .088, .74)], red); b.at(0, 1.018, .19, 0, () => b.cyl(.036, .034, .014, 0, 0, 0, hull(STEEL), 14), .02); body(b, [[.16, [[0, .78], [.12, .78], [.14, .70], [.10, .58], [0, .56]]], [-.10, [[0, .78], [.12, .78], [.14, .70], [.10, .56], [0, .54]]], [-.36, [[0, .79], [.10, .79], [.12, .74], [.07, .64], [0, .63]]]], hull(CARBON));
    body(b, [[-.10, [[0, .825], [.075, .822], [.095, .80], [0, .78]]], [-.24, [[0, .825], [.110, .818], [.132, .792], [0, .765]]], [-.40, [[0, .840], [.112, .832], [.130, .80], [0, .775]]], [-.46, [[0, .885], [.090, .875], [.112, .81], [0, .80]]]], hull(LEATHER, { top: '#4c3b40' }));
    // a short tail that lets the air through, with a ring of light at the end
    both(s => { b.loft([[-.14, .780, .735, .10, .03], [-.38, .800, .740, .125, .03], [-.54, .895, .810, .125, .045], [-.70, .945, .880, .105, .040], [-.83, .965, .925, .070, .030]].map(([z, t, l, x, w]) => [[s * x, t, z], [s * (x + .012), (t + l) / 2, z], [s * x, l, z], [s * (x - w), l, z], [s * (x - w), t, z]]), red); b.bar([[s * .070, .962, -.835], [s * .080, .945, -.838], [s * .045, .925, -.836]], .009, bare(TAIL, { glow: .85 }), 5); });
    b.loft([[-.50, .895, .05], [-.62, .930, .08], [-.76, .955, .075]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - .025, z], [-w, y - .025, z]]), hull(LEATHER)); b.bar([[0, .86, -.72], [0, .74, -.88]], .013, hull(BLACK), 6); b.at(0, .68, -.90, Math.PI, () => b.box(.20, .075, .010, 0, -.038, 0, { c: '#f6e7bf', ink: 'thin' }), -.20); guard(b, F.rear, 1.2, 2.2, .075, .018, hull(CARBON), { n: 6, deep: .01 });
  });
  on(PART.BARS, b => { fork(b, F, .098, .905, { high: GOLD, caliper: R }); bars(b, F, [[.098, .890, .400], [.165, .890, .345]], { mirror: undefined }); guard(b, F.front, .35, 2.15, .070, .016, red, { taper: .4, deep: .045, n: 8 }); });
  on(PART.STAND, b => prop(b, F));
} };

/* ================= Harley-Davidson, a long and low cruiser ================= */
const CRUISER = frameOf({ slant: .62, front: { z: .93, r: .33 }, rear: { z: -.70, r: .32 }, stand: [.14, .24, .02], saddle: { y: .675, z: -.30 }, grip: { x: .375, y: 1.015, z: .15 }, peg: { x: .27, y: .27, z: .22 }, pillion: { y: .775, z: -.60 }, lean: .08, hang: .08 });
const cruiser: BikeDesign = { id: 'cruiser', name: 'Harley-Davidson Softail', line: 'V-twin cruiser  /  1,868 cc', frame: CRUISER, tune: { top: .84, push: .85, lean: -.20, quick: .72, dirt: .10 }, voice: VOICES.cruiser, build(on) {
  const F = CRUISER, C = '#7c1f2a', paint = shine(C), chrome = shine(CHROME), O = '#e8933a';
  on(PART.FRONT, b => { wheel(b, F.front, .068, { rim: CHROME, kind: 'wire', n: 32, white: true, tyre: .10 }); brake(b, F.front, .062, .13); });
  on(PART.REAR, b => { wheel(b, F.rear, .105, { rim: CHROME, kind: 'wire', n: 32, white: true, tyre: .105 }); across(b, .100, .112, F.rear.r, F.rear.z, .115, hull(DARK), .115, 20); brake(b, F.rear, -.085, .11); });
  on(PART.BODY, b => {
    // the V-twin: two finned barrels, 45 degrees apart, bright covers, the round air cleaner on the right
    b.rbox(.27, .20, .44, 0, .215, .02, .06, hull(IRON)); across(b, .135, .165, .315, .06, .105, chrome, .090, 20); across(b, -.135, -.160, .31, .10, .080, chrome, .065, 18); pod(b, [[-.05, .41, .12, .22], [-.24, .42, .13, .22], [-.36, .38, .10, .24]], hull('#6a6f7d')); across(b, .125, .155, .32, -.24, .080, chrome, .070, 18); b.loft([[.12, .385, .25], [-.02, .385, .245], [-.22, .375, .25]].map(([z, t, l]) => [[.155, t, z], [.172, (t + l) / 2, z], [.155, l, z], [.12, l, z], [.12, t, z]]), chrome);
    for (const t of [.39, -.39]) barrel(b, 0, .385, .07 + t * .10, t, .175, .175, .20, { fin: '#aab0bc', core: '#3a3943', head: '#c4c9d3', n: 9, round: true }); across(b, -.07, -.165, .545, .075, .085, chrome, .080, 20); across(b, -.165, -.172, .545, .075, .045, bare(O), .045, 14); both(s => b.bar([[s * .055, .38, .07], [s * .06, .56, .15]], .009, chrome, 5));
    // two long pipes, one over the other
    b.bar([[-.10, .60, .20], [-.175, .55, .25], [-.20, .40, .20], [-.20, .30, .02], [-.20, .285, -.25], [-.20, .285, -.86]], .034, chrome, 10); b.bar([[-.10, .60, -.08], [-.185, .52, -.09], [-.20, .40, -.16], [-.20, .375, -.32], [-.20, .375, -.74]], .034, chrome, 10); for (const [y, z] of [[.285, -.865], [.375, -.745]]) b.bar([[-.20, y, z + .02], [-.20, y, z - .004]], .025, bare('#121117'), 9);
    // frame
    both(s => { b.bar([[s * .045, .80, .55], [s * .11, .50, .52], [s * .13, .22, .36], [s * .13, .19, .00], [s * .12, .26, -.32], [s * .11, .34, -.45]], .019, hull(BLACK), 7); b.bar([[s * .11, .34, -.40], [s * .135, .33, -.70]], .028, hull(BLACK), 8); b.bar([[s * .06, .72, .10], [s * .09, .62, -.42], [s * .125, .40, -.62]], .018, hull(BLACK), 7); b.rbox(.12, .026, .28, s * F.peg.x, F.peg.y - .034, F.peg.z + .03, .012, hull(DARK)); b.bar([[s * .13, .23, .16], [s * .22, .235, .20]], .016, hull(BLACK), 6); });
    b.bar([[0, .84, .55], [0, .76, .20], [0, .66, -.25]], .024, hull(BLACK), 7);
    // teardrop tank with its dial, the deep saddle
    pod(b, [[.42, .800, .055, .735], [.34, .855, .120, .690], [.20, .885, .168, .665], [.04, .865, .170, .650], [-.10, .800, .115, .650], [-.20, .735, .055, .665]], paint, .60); b.at(0, .872, .16, 0, () => { b.lathe([[.062, 0], [.062, .018], [.050, .024]], 0, 0, 0, chrome, 18); b.lathe([[.050, .020], [0, .022]], 0, 0, 0, bare('#f6efe0'), 16); b.bar([[0, .026, 0], [.03, .026, .02]], .004, bare(TAIL), 4); }, .10);
    both(s => { b.bar([[s * .128, .80, .33], [s * .172, .795, .18], [s * .160, .755, .00]], .007, bare(O), 5); b.bar([[s * .124, .735, .32], [s * .166, .715, .18], [s * .150, .695, .00]], .007, bare(O), 5); });
    pod(b, [[-.12, .705, .085, .62], [-.24, .690, .165, .59], [-.36, .700, .175, .59], [-.45, .775, .150, .61], [-.50, .795, .110, .66]], hull(LEATHER, { top: '#4c3b40' })); pod(b, [[-.47, .765, .095, .69], [-.60, .785, .115, .71], [-.74, .755, .085, .70]], hull(LEATHER, { top: '#4c3b40' }));
    guard(b, F.rear, .75, 3.0, .130, .035, paint, { deep: .10, taper: .15 }); both(s => b.bar([[s * .135, .60, -.45], [s * .140, .585, -.72], [s * .138, .50, -.90]], .015, chrome, 6)); b.bar([[0, .52, -1.045], [0, .50, -1.075]], .042, hull(TAIL, { glow: .5 }), 9); b.at(0, .40, -1.085, Math.PI, () => b.box(.20, .10, .010, 0, -.05, 0, { c: '#f6e7bf', ink: 'thin' }), -.15); both(s => blinker(b, s * .17, .53, -1.00, s * .05, CHROME)); both(s => b.rbox(.06, .13, .16, s * .125, .46, -.30, .02, paint));
  });
  on(PART.BARS, b => {
    const Z = (y: number) => forkAt(F, y); fork(b, F, .105, .86, { high: CHROME, low: CHROME, at: .60, thick: .036 }); both(s => b.bar([[s * .105, .62, Z(.62)], [s * .105, .34, Z(.34)]], .034, chrome, 9)); b.rbox(.034, .095, .058, .095, F.front.r + .03, Z(F.front.r) - .115, .014, chrome);
    lamp(b, 0, .815, Z(.815) + .115, .098, CHROME, .13); both(s => { lamp(b, s * .165, .765, Z(.765) + .085, .048, CHROME, .05); b.bar([[s * .06, .76, Z(.76) + .04], [s * .165, .765, Z(.765) + .05]], .011, chrome, 6); });
    guard(b, F.front, .25, 2.75, .098, .030, paint, { deep: .085, taper: .18 }); bars(b, F, [[.045, .865, Z(.86) + .01], [.055, .965, Z(.90) - .01], [.17, 1.020, .28], [.29, 1.025, .215]], { c: CHROME, mirror: CHROME, r: .015, lift: .13 });
  });
  on(PART.STAND, b => prop(b, F, CHROME));
} };

/* ================= BMW R 1250 GS ================= */
const GS = frameOf({ slant: .48, front: { z: .80, r: .335 }, rear: { z: -.72, r: .325 }, stand: [.15, .30, -.06], saddle: { y: .835, z: -.23 }, grip: { x: .385, y: 1.150, z: .235 }, peg: { x: .225, y: .39, z: -.17 }, pillion: { y: .905, z: -.56 }, lean: .16, hang: .12 });
const gs: BikeDesign = { id: 'gs', name: 'BMW R 1250 GS', line: 'Boxer twin  /  goes anywhere', frame: GS, tune: { top: .90, push: .92, lean: -.06, quick: .92, dirt: .65 }, voice: VOICES.gs, build(on) {
  const F = GS, W = '#efece4', B = '#2c62c0', R = '#d3352c', white = shine(W), alu = shine('#b9bec8');
  on(PART.FRONT, b => { wheel(b, F.front, .060, { rim: '#3a3943', kind: 'wire', n: 28, spoke: '#aeb3bd', knob: true, tyre: .08 }); both(s => brake(b, F.front, s * .066, .135)); });
  on(PART.REAR, b => { wheel(b, F.rear, .085, { rim: '#3a3943', kind: 'wire', n: 28, spoke: '#aeb3bd', knob: true, tyre: .095 }); brake(b, F.rear, .07, .10); });
  on(PART.BODY, b => {
    // the flat twin: one cylinder out on each side, with a bar to protect it
    b.rbox(.27, .27, .42, 0, .285, .06, .05, hull('#5c5f69')); both(s => { b.at(s * .13, .445, .15, 0, () => { b.cyl(.078, .078, .16, 0, 0, 0, hull('#6d7280'), 14); for (let i = 0; i < 6; i++) b.cyl(.094, .094, .009, 0, .015 + i * .024, 0, bare('#9aa0ad'), 14); }, 0, -s * Math.PI / 2 + s * .05); b.rbox(.095, .165, .175, s * .325, .365, .15, .035, shine('#c3c8d1')); b.rbox(.018, .11, .12, s * .375, .392, .15, .008, hull(IRON)); b.bar([[s * .10, .66, .36], [s * .36, .60, .30], [s * .415, .44, .18], [s * .36, .285, .16], [s * .12, .25, .20]], .015, hull(STEEL), 7); b.bar([[s * .31, .40, .23], [s * .25, .30, .30], [s * .12, .22, .20], [s * .06, .21, -.10]], .022, hull('#a98f80'), 8); });
    b.loft([[.40, .33, .11], [.28, .22, .15], [.05, .195, .15], [-.12, .20, .13]].map(([z, y, w]) => [[-w, y + .03, z], [-w * .7, y, z], [w * .7, y, z], [w, y + .03, z], [w * .7, y + .035, z], [-w * .7, y + .035, z]]), alu); b.box(.28, .24, .04, 0, .52, .42, { c: '#3a3945', ink: 'thin' });
    // trellis, swingarm with the shaft inside, seat rail
    both(s => { b.bar([[s * .06, .92, .46], [s * .15, .72, .20], [s * .16, .50, -.16]], .020, hull(R), 7); b.bar([[s * .15, .72, .20], [s * .15, .74, -.20], [s * .12, .80, -.62]], .017, hull(R), 7); b.bar([[s * .16, .50, -.16], [s * .12, .78, -.55]], .015, hull(R), 6); b.rbox(.03, .13, .09, s * .165, .37, -.18, .014, hull(CARBON)); }); pegs(b, F, [.165, .42, -.18]); b.bar([[-.08, .44, -.20], [-.125, .40, -.45], [-.125, F.rear.r, F.rear.z]], .050, hull('#4b4d57'), 10); across(b, -.075, -.165, F.rear.r, F.rear.z, .088, hull('#5c5f69'), .075, 16); shock(b, [0, .74, -.24], [-.03, .44, -.36], .036, '#e8e2d4');
    b.bar([[-.06, .22, -.10], [.12, .25, -.24], [.185, .33, -.36]], .030, hull('#a58d86'), 8); b.bar([[.185, .33, -.36], [.205, .47, -.80]], .056, shine('#a7abb6'), 12); b.bar([[.205, .468, -.79], [.206, .474, -.812]], .034, bare('#121117'), 9);
    // tank with shoulders, side panels, the beak and the two unequal lamps
    pod(b, [[.44, .970, .075, .80], [.32, 1.055, .165, .74], [.16, 1.080, .205, .72], [.02, 1.035, .190, .70], [-.10, .930, .115, .72], [-.16, .860, .085, .75]], white, .5); b.loft([[.40, 1.018, .05], [.30, 1.070, .075], [.16, 1.090, .080], [.03, 1.046, .070], [-.08, .948, .05]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - .02, z], [-w, y - .02, z]]), hull(DARK));
    both(s => { blade(b, s, [[.54, .930, .80, .095, .02], [.42, .975, .70, .165, .03], [.28, .955, .62, .205, .03], [.14, .90, .66, .208, .015]], shine(B)); b.bar([[s * .135, .955, .50], [s * .212, .905, .36], [s * .238, .80, .20]], .010, bare(R), 5); b.rbox(.03, .12, .30, s * .135, .665, -.16, .014, hull(CARBON)); });
    body(b, [[1.02, [[0, .795], [.022, .792], [.030, .780], [0, .772]]], [.90, [[0, .860], [.060, .850], [.075, .825], [0, .812]]], [.74, [[0, .905], [.085, .892], [.105, .860], [0, .845]]], [.58, [[0, .925], [.095, .912], [.115, .880], [0, .865]]]], white); pod(b, [[.70, 1.045, .110, .895], [.62, 1.060, .150, .88], [.50, 1.050, .150, .88]], hull(BLACK)); b.at(.052, .965, .695, 0, () => { b.cyl(.052, .050, .02, 0, 0, 0, shine(CHROME), 16); b.cyl(.043, .043, .024, 0, 0, 0, bare(LAMP, { glow: .75 }), 16); }, Math.PI / 2); b.at(-.058, .965, .695, 0, () => { b.cyl(.038, .037, .02, 0, 0, 0, shine(CHROME), 14); b.cyl(.030, .030, .024, 0, 0, 0, bare(LAMP, { glow: .6 }), 14); }, Math.PI / 2);
    b.loft([[1.05, .655, .12], [1.18, .600, .150], [1.32, .535, .135], [1.385, .505, .085]].map(([y, z, w]) => [[-w, y, z - .035], [-w * .6, y, z], [w * .6, y, z], [w, y, z - .035], [w * .6, y, z - .010], [-w * .6, y, z - .010]]), shine('#9fb4c2')); both(s => blinker(b, s * .20, .99, .56, s * .12));
    pod(b, [[-.04, .865, .080, .79], [-.18, .860, .140, .77], [-.34, .870, .150, .78], [-.42, .905, .130, .80]], hull(LEATHER, { top: '#4c3b40' })); pod(b, [[-.40, .910, .110, .83], [-.56, .920, .130, .84], [-.70, .915, .110, .85]], hull(LEATHER, { top: '#4c3b40' }));
    // rack, cases, tail
    both(s => { b.bar([[s * .10, .92, -.62], [s * .11, .925, -.92]], .012, hull(STEEL), 6); b.rbox(.19, .30, .40, s * .315, .47, -.68, .025, alu); b.box(.20, .035, .41, s * .315, .745, -.68, { c: '#8d929c', top: '#c9ced6', ink: 'thin' }); for (const z of [-.55, -.81]) b.box(.012, .08, .035, s * .413, .70, z, hull(BLACK)); b.bar([[s * .12, .80, -.55], [s * .22, .70, -.60]], .012, hull(BLACK), 5); }); for (const z of [-.74, -.82, -.90]) b.bar([[-.11, .925, z], [.11, .925, z]], .009, hull(STEEL), 5);
    b.rbox(.15, .05, .04, 0, .835, -.93, .012, hull(TAIL, { glow: .5 })); b.bar([[0, .82, -.80], [0, .66, -1.02]], .015, hull(BLACK), 6); b.at(0, .61, -1.045, Math.PI, () => b.box(.21, .08, .010, 0, -.04, 0, { c: '#f6e7bf', ink: 'thin' }), -.20); guard(b, F.rear, 1.1, 2.6, .085, .035, hull(CARBON), { deep: .02 });
  });
  on(PART.BARS, b => { fork(b, F, .108, .97, { high: GOLD, caliper: DARK, at: .62 }); guard(b, F.front, .45, 2.45, .080, .055, white, { deep: .035, taper: .4 }); bars(b, F, [[.05, 1.00, forkAt(F, 1.0)], [.10, 1.10, .42], [.24, 1.150, .30]], { c: DARK, mirror: BLACK, guard: BLACK, lift: .15 }); });
  on(PART.STAND, b => prop(b, F));
} };

/* ================= KTM 450 SX-F ================= */
const KTM = frameOf({ slant: .48, front: { z: .80, r: .355 }, rear: { z: -.70, r: .335 }, stand: [.12, .36, -.10], saddle: { y: .895, z: -.18 }, grip: { x: .375, y: 1.185, z: .285 }, peg: { x: .205, y: .42, z: -.16 }, pillion: { y: .935, z: -.52 }, lean: .22, hang: -.55 });
const ktm: BikeDesign = { id: 'ktm', name: 'KTM 450 SX-F', line: 'Motocross  /  one cylinder, 63 hp', frame: KTM, tune: { top: .78, push: 1.05, lean: -.02, quick: 1.35, dirt: .92 }, voice: VOICES.ktm, build(on) {
  const F = KTM, O = '#f3701d', orange = shine(O), W = '#f4f1ea', white = shine(W);
  on(PART.FRONT, b => { wheel(b, F.front, .046, { rim: '#2c2b34', kind: 'wire', n: 32, spoke: '#c9ced6', knob: true, tyre: .075 }); brake(b, F.front, .055, .12, O); });
  on(PART.REAR, b => { wheel(b, F.rear, .062, { rim: '#2c2b34', kind: 'wire', n: 32, spoke: '#c9ced6', knob: true, tyre: .095 }); across(b, .070, .080, F.rear.r, F.rear.z, .120, hull(O), .120, 20); across(b, .080, .083, F.rear.r, F.rear.z, .085, bare(DARK), .085, 16); brake(b, F.rear, -.058, .095, O); });
  on(PART.BODY, b => {
    b.rbox(.20, .22, .34, 0, .29, -.01, .05, hull('#5c5f69')); both(s => { across(b, s * .10, s * .125, .39, -.02, .078, hull(s < 0 ? '#a07a45' : '#7a808f'), .066, 16); }); barrel(b, 0, .47, .07, .08, .15, .16, .15, { fin: '#7d8392', head: '#3c3a45', n: 5 });
    b.loft([[.34, .33, .06], [.22, .25, .10], [.0, .225, .11], [-.16, .24, .10]].map(([z, y, w]) => [[-w, y + .05, z], [-w * .7, y, z], [w * .7, y, z], [w, y + .05, z], [w * .6, y + .03, z], [-w * .6, y + .03, z]]), hull(BLACK));
    // frame in orange, one tube down the front
    both(s => { b.bar([[s * .04, .93, .43], [s * .095, .80, .14], [s * .110, .56, -.18], [s * .095, .36, -.21], [s * .08, .27, -.10], [s * .07, .27, .16], [s * .04, .46, .33], [s * .03, .82, .44]], .017, orange, 7); b.bar([[s * .10, .74, -.05], [s * .075, .86, -.55]], .013, hull('#8d929c'), 6); b.bar([[s * .10, .54, -.19], [s * .070, .82, -.50]], .011, hull('#8d929c'), 6); b.bar([[s * .085, .43, -.17], [s * .095, .40, -.42], [s * .085, F.rear.r, F.rear.z]], .026, hull('#aab0bc'), 8); }); pegs(b, F, [.10, .40, -.16]); shock(b, [0, .76, -.18], [0, .42, -.26], .036, W); b.bar([[.075, .47, -.20], [.075, F.rear.r + .115, F.rear.z]], .007, bare(GOLD), 4); b.bar([[.075, .36, -.20], [.075, F.rear.r - .115, F.rear.z]], .007, bare(GOLD), 4);
    // header round the right side into a high silencer
    b.bar([[0, .60, .15], [-.05, .54, .27], [-.12, .48, .20], [-.135, .55, -.02], [-.13, .66, -.20], [-.125, .70, -.34]], .022, hull('#b9a08f'), 8); b.bar([[-.125, .69, -.33], [-.130, .80, -.74]], .050, shine('#b4b9c4'), 12); b.bar([[-.130, .795, -.73], [-.1305, .803, -.762]], .043, hull(BLACK), 10);
    // shrouds, tank and a seat as flat as a plank
    both(s => { b.loft([[.50, .960, .800, .115], [.40, .985, .690, .165], [.26, .985, .640, .185], [.10, .955, .690, .150], [-.06, .915, .760, .110]].map(([z, t, l, x]) => [[s * x * .88, t, z], [s * x, (t * 2 + l) / 3, z], [s * x * .95, l, z], [s * (x * .95 - .02), l, z], [s * (x - .03), (t * 2 + l) / 3, z], [s * (x * .88 - .02), t, z]]), orange); b.bar([[s * .176, .90, .40], [s * .196, .86, .26], [s * .160, .855, .10]], .011, bare(W), 5); b.bar([[s * .175, .74, .38], [s * .190, .70, .27]], .012, bare(DARK), 5); b.rbox(.05, .22, .10, s * .125, .66, .345, .012, hull('#7d8392')); });
    pod(b, [[.42, .985, .055, .90], [.30, 1.020, .100, .86], [.14, .995, .110, .84], [.00, .930, .090, .84]], white); b.at(0, 1.012, .26, 0, () => b.cyl(.034, .030, .030, 0, 0, 0, hull(BLACK), 12)); pod(b, [[.20, 1.005, .045, .93], [.06, .955, .080, .87], [-.14, .925, .098, .85], [-.40, .940, .100, .87], [-.62, .965, .075, .915]], hull('#33303a', { top: O }), .5);
    both(s => b.loft([[-.14, .840, .650, .110], [-.30, .855, .620, .135], [-.46, .885, .680, .130], [-.60, .910, .800, .100]].map(([z, t, l, x]) => [[s * x * .85, t, z], [s * x, (t + l) / 2, z], [s * x * .92, l, z], [s * (x * .92 - .015), l, z], [s * (x - .02), (t + l) / 2, z], [s * (x * .85 - .015), t, z]]), white)); b.loft([[-.42, .885, .095], [-.62, .925, .105], [-.84, .965, .095], [-1.02, .985, .060]].map(([z, y, w]) => [[-w, y - .035, z], [-w * .6, y, z], [w * .6, y, z], [w, y - .035, z], [w * .6, y - .014, z], [-w * .6, y - .014, z]]), orange);
  });
  on(PART.BARS, b => {
    const Z = (y: number) => forkAt(F, y); fork(b, F, .098, 1.05, { high: '#4a4954', low: '#c9ced6', at: .66, thick: .030 }); both(s => b.loft([[.68, .032], [.50, .036], [.34, .028]].map(([y, w]) => [[s * .098 - w, y, Z(y) + .030], [s * .098, y, Z(y) + .046], [s * .098 + w, y, Z(y) + .030], [s * .098, y, Z(y) + .034]]), white)); b.rbox(.030, .085, .055, .088, F.front.r + .03, Z(F.front.r) - .105, .012, hull(BLACK));
    // the high mudguard and the number board
    b.loft([[.34, .800, .045], [.52, .835, .085], [.76, .860, .098], [1.00, .845, .088], [1.20, .800, .050]].map(([z, y, w]) => [[-w, y - .035, z], [-w * .55, y, z], [w * .55, y, z], [w, y - .035, z], [w * .55, y - .014, z], [-w * .55, y - .014, z]]), orange); b.at(0, 1.02, Z(1.02) + .085, 0, () => { b.extrude([[-.085, -.12], [.085, -.12], [.125, .03], [.100, .13], [-.100, .13], [-.125, .03]], .022, 0, 0, 0, white); b.extrude([[-.052, -.07], [-.010, -.07], [-.010, .08], [-.030, .08], [-.052, .055]], .006, 0, 0, .016, bare(DARK)); b.extrude([[.012, -.07], [.055, -.07], [.055, .08], [.012, .08]], .006, 0, 0, .016, bare(DARK)); b.box(.018, .080, .004, .034, -.035, .021, bare(W)); }, -.32);
    bars(b, F, [[.035, 1.075, Z(1.05)], [.10, 1.130, .42], [.22, 1.180, .345]], { c: '#4a4954', guard: O, r: .0145 }); b.bar([[-.13, 1.150, .40], [.13, 1.150, .40]], .024, hull(O), 9); 
  });
  on(PART.STAND, b => prop(b, F, '#8d929c'));
} };

/* ================= Triumph Thruxton, a café racer ================= */
const THRUXTON = frameOf({ slant: .46, front: { z: .75, r: .325 }, rear: { z: -.70, r: .325 }, stand: [.13, .28, -.06], saddle: { y: .785, z: -.28 }, grip: { x: .325, y: .925, z: .235 }, peg: { x: .215, y: .37, z: -.26 }, pillion: { y: .875, z: -.55 }, lean: .60, hang: .5 });
const thruxton: BikeDesign = { id: 'thruxton', name: 'Triumph Thruxton R', line: 'Cafe racer  /  parallel twin', frame: THRUXTON, tune: { top: .90, push: .90, lean: -.03, quick: 1.05, dirt: .05 }, voice: VOICES.thruxton, build(on) {
  const F = THRUXTON, G = '#2f6048', green = shine(G), W = '#f1e6cc', chrome = shine(CHROME);
  on(PART.FRONT, b => { wheel(b, F.front, .056, { rim: CHROME, kind: 'wire', n: 32, tyre: .075 }); both(s => brake(b, F.front, s * .062, .135)); });
  on(PART.REAR, b => { wheel(b, F.rear, .076, { rim: CHROME, kind: 'wire', n: 32, tyre: .085 }); across(b, .085, .095, F.rear.r, F.rear.z, .098, hull(DARK), .098, 20); brake(b, F.rear, -.068, .10); });
  on(PART.BODY, b => {
    // the upright twin with polished covers
    b.rbox(.26, .20, .44, 0, .235, -.01, .05, hull(IRON)); both(s => { across(b, s * .13, s * .158, .335, .10, .082, chrome, .070, 18); across(b, s * .13, s * .155, .325, -.12, .070, chrome, .058, 18); b.loft([[.12, .40, .27], [-.02, .405, .255], [-.15, .39, .262]].map(([z, t, l]) => [[s * .148, t, z], [s * .162, (t + l) / 2, z], [s * .148, l, z], [s * .11, l, z], [s * .11, t, z]]), chrome); }); barrel(b, 0, .425, .06, .06, .25, .175, .165, { fin: '#9aa0ad', core: '#33313c', head: '#a9aebb', n: 8 }); both(s => { across(b, s * .125, s * .150, .625, .06, .030, chrome, .026, 12); across(b, s * .06, s * .115, .60, -.08, .036, hull('#8b91a0'), .036, 14); });
    both(s => { b.bar([[s * .06, .555, .15], [s * .10, .53, .29], [s * .135, .36, .30], [s * .145, .235, .16], [s * .150, .215, -.12], [s * .165, .235, -.30]], .025, chrome, 9); b.bar([[s * .165, .235, -.29], [s * .195, .335, -.86]], .046, chrome, 12); b.bar([[s * .195, .334, -.85], [s * .1955, .339, -.875]], .030, bare('#121117'), 9); });
    // cradle frame, twin shocks
    both(s => { b.bar([[s * .035, .84, .47], [s * .085, .52, .38], [s * .10, .24, .28], [s * .105, .20, .00], [s * .11, .30, -.26], [s * .11, .56, -.27], [s * .10, .72, -.30]], .0165, hull(BLACK), 7); b.bar([[s * .035, .82, .46], [s * .085, .72, .10], [s * .10, .715, -.30], [s * .085, .755, -.70]], .0165, hull(BLACK), 7); b.bar([[s * .11, .38, -.24], [s * .120, .335, -.70]], .026, shine('#a9afbb'), 8); shock(b, [s * .125, .715, -.48], [s * .140, .365, -.65], .026, '#e2b84a', '#c9ced6'); b.rbox(.028, .17, .20, s * .118, .50, -.20, .02, green); }); pegs(b, F, [.11, .38, -.25]); b.bar([[.095, .40, -.12], [.095, F.rear.r + .095, F.rear.z]], .007, bare('#8d929c'), 4); b.bar([[.095, .27, -.12], [.095, F.rear.r - .095, F.rear.z]], .007, bare('#8d929c'), 4);
    // tank with knee scallops and a stripe, one seat with its hump
    pod(b, [[.42, .845, .070, .75], [.34, .920, .130, .715], [.20, .962, .158, .705], [.05, .945, .135, .700], [-.07, .880, .098, .705], [-.14, .815, .070, .72]], green, .5); b.loft([[.41, .855, .035], [.34, .924, .055], [.20, .967, .062], [.05, .950, .055], [-.07, .885, .042], [-.135, .825, .03]].map(([z, y, w]) => [[-w, y, z], [0, y + .004, z], [w, y, z], [w, y - .02, z], [-w, y - .02, z]]), bare(W)); b.at(0, .965, .19, 0, () => b.cyl(.036, .032, .024, 0, 0, 0, chrome, 16)); both(s => b.bar([[s * .125, .800, .33], [s * .156, .805, .20], [s * .132, .790, .05]], .008, bare(W), 5));
    pod(b, [[-.10, .800, .070, .73], [-.22, .795, .118, .725], [-.40, .800, .125, .735], [-.46, .835, .115, .75]], hull(LEATHER, { top: '#4c3b40' })); pod(b, [[-.43, .860, .105, .745], [-.52, .895, .122, .745], [-.68, .875, .108, .765], [-.80, .820, .070, .785]], green); b.loft([[-.44, .866, .035], [-.52, .901, .045], [-.68, .881, .040], [-.79, .828, .028]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - .02, z], [-w, y - .02, z]]), bare(W));
    b.bar([[0, .800, -.79], [0, .795, -.845]], .036, hull(TAIL, { glow: .5 }), 9); guard(b, F.rear, 1.05, 2.75, .085, .030, hull(BLACK), { deep: .03 }); b.at(0, .66, -.965, Math.PI, () => b.box(.19, .085, .010, 0, -.042, 0, { c: '#f6e7bf', ink: 'thin' }), -.25); both(s => blinker(b, s * .13, .745, -.83, s * .04));
  });
  on(PART.BARS, b => {
    const Z = (y: number) => forkAt(F, y); fork(b, F, .100, .90, { high: GOLD, caliper: DARK, at: .56, flip: false }); lamp(b, 0, .805, Z(.805) + .110, .092, CHROME, .115); both(s => { b.bar([[s * .100, .80, Z(.80)], [s * .088, .805, Z(.805) + .07]], .012, hull(BLACK), 6); blinker(b, s * .17, .79, Z(.79) + .05, s * .10); b.at(s * .048, .935, Z(.90) + .045, 0, () => { b.lathe([[.030, -.03], [.040, 0], [.040, .018]], 0, 0, 0, chrome, 14); b.lathe([[.035, .018], [0, .020]], 0, 0, 0, bare('#f6efe0'), 12); }, -.75); });
    bars(b, F, [[.100, .905, Z(.90)], [.165, .918, .340]], { c: IRON, r: .0135 }); both(s => { b.bar([[s * .388, .920, .20], [s * .42, .905, .215]], .008, chrome, 5); b.at(s * .445, .900, .215, 0, () => { b.ball(.046, .046, .014, 0, 0, 0, chrome, 0, 8); b.ball(.038, .038, .006, 0, 0, -.012, bare('#9fb6c4'), 0, 6); }); }); guard(b, F.front, .75, 2.35, .066, .022, green, { deep: .035, taper: .2, n: 8 });
  });
  on(PART.STAND, b => prop(b, F, STEEL));
} };

/* ================= Vespa ================= */
const VESPA = frameOf({ slant: .44, front: { z: .64, r: .235 }, rear: { z: -.52, r: .235 }, stand: [.09, .20, -.12], saddle: { y: .765, z: -.24 }, grip: { x: .320, y: 1.055, z: .205 }, peg: { x: .115, y: .305, z: .13 }, pillion: { y: .795, z: -.52 }, lean: .04, hang: -.1 });
const vespa: BikeDesign = { id: 'vespa', name: 'Vespa Primavera', line: 'Italian scooter  /  11 hp', frame: VESPA, tune: { top: .52, push: .55, lean: -.20, quick: 1.10, dirt: .10 }, voice: VOICES.vespa, build(on) {
  const F = VESPA, C = '#f0cf7a', cream = shine(C), chrome = shine(CHROME), Z = (y: number) => forkAt(F, y);
  on(PART.FRONT, b => wheel(b, F.front, .050, { rim: '#d5d9e0', kind: 'disc', n: 5, white: true, tyre: .085 }));
  on(PART.REAR, b => wheel(b, F.rear, .052, { rim: '#d5d9e0', kind: 'disc', n: 5, white: true, tyre: .085 }));
  on(PART.BODY, b => {
    // the leg shield curves down into the footboard
    const S: [number, number, number, number][] = [[.985, Z(.985) + .01, .060, .02], [.935, Z(.935) + .018, .140, .03], [.80, Z(.80) + .030, .205, .05], [.62, Z(.62) + .020, .232, .06], [.45, Z(.45) - .035, .222, .055], [.33, .425, .200, .03]]; b.loft(S.map(([y, z, w, d]) => [[-w, y, z - d], [-w * .6, y, z - d * .25], [0, y, z], [w * .6, y, z - d * .25], [w, y, z - d], [w * .6, y, z - d * .25 - .022], [0, y, z - .022], [-w * .6, y, z - d * .25 - .022]]), cream); both(s => b.bar(S.map(([y, z, w, d]): P3 => [s * w, y, z - d]), .009, chrome, 6));
    b.loft([[.44, .335, .195], [.34, .285, .205], [.10, .268, .205], [-.06, .285, .190]].map(([z, y, w]) => [[-w, y, z], [-w * .5, y + .010, z], [w * .5, y + .010, z], [w, y, z], [w * .9, y - .05, z], [-w * .9, y - .05, z]]), cream); for (const x of [-.13, -.075, .075, .13]) b.bar([[x, .325, .38], [x, .300, .28], [x, .288, .10], [x, .300, -.02]], .009, bare(DARK), 5); b.bar([[0, .345, .40], [0, .310, .10], [0, .33, -.05]], .024, cream, 7);
    // horn cover down the middle of the shield
    b.loft([[.93, .015, .025], [.80, .034, .040], [.62, .034, .044], [.48, .022, .025]].map(([y, d, w]) => [[-w, y, Z(y) + .020], [-w * .5, y, Z(y) + .025 + d], [w * .5, y, Z(y) + .025 + d], [w, y, Z(y) + .020]]), cream); for (const y of [.62, .645, .67]) b.box(.05, .008, .012, 0, y, Z(y) + .062, bare(DARK)); b.box(.10, .022, .010, 0, .72, Z(.72) + .066, { c: CHROME, ink: 'thin' }); b.rbox(.24, .15, .09, 0, .66, Z(.66) - .075, .03, cream);
    // the round body with its two cheeks
    pod(b, [[-.01, .500, .060, .28], [-.06, .665, .125, .27], [-.20, .715, .155, .30], [-.44, .720, .160, .36], [-.66, .690, .135, .42], [-.80, .620, .085, .47], [-.855, .56, .045, .50]], cream, .5); both(s => { b.ball(.090, .150, .285, s * .150, .455, -.45, shine(C), 0, 13); b.bar([[s * .205, .555, -.26], [s * .232, .505, -.45], [s * .205, .475, -.66]], .008, chrome, 5); if (s < 0) for (let i = 0; i < 4; i++) b.bar([[-.236, .455 - i * .026, -.40 - i * .01], [-.236, .450 - i * .026, -.51 + i * .01]], .006, bare(DARK), 4); });
    pod(b, [[.02, .745, .070, .685], [-.12, .775, .130, .69], [-.28, .775, .145, .70], [-.40, .795, .140, .71], [-.56, .800, .130, .715], [-.72, .765, .085, .70]], hull('#8a4b34', { top: '#a55d42' }), .5); both(s => b.bar([[s * .070, .70, .01], [s * .142, .715, -.14], [s * .148, .722, -.40], [s * .100, .715, -.70]], .006, bare(W2), 5)); 
    both(s => b.bar([[s * .10, .735, -.70], [s * .10, .800, -.80], [s * .10, .805, -.98]], .010, chrome, 6)); for (const z of [-.82, -.90, -.98]) b.bar([[-.10, .803, z], [.10, .803, z]], .008, chrome, 5); b.rbox(.085, .07, .035, 0, .585, -.855, .015, hull(TAIL, { glow: .5 })); b.at(0, .46, -.875, Math.PI, () => b.box(.17, .10, .010, 0, -.05, 0, { c: '#f6e7bf', ink: 'thin' }), -.12); both(s => b.ball(.022, .022, .018, s * .105, .575, -.80, hull(AMBER, { glow: .3 }), 0, 6));
    b.bar([[0, .30, -.10], [.0, .25, -.30], [.075, F.rear.r, F.rear.z]], .034, hull(IRON), 8); b.rbox(.10, .13, .22, .10, .18, -.42, .035, hull(IRON)); b.bar([[-.02, .20, -.20], [-.11, .165, -.36], [-.125, .175, -.72]], .036, hull('#8d929c'), 9); b.bar([[-.125, .174, -.71], [-.126, .177, -.735]], .018, bare('#121117'), 7);
  });
  on(PART.BARS, b => {
    b.bar([[0, 1.02, Z(1.02)], [0, .50, Z(.50)]], .030, cream, 9); b.bar([[0, .50, Z(.50)], [.062, .44, Z(.44)], [.075, F.front.r, F.front.z]], .019, hull(STEEL), 7); shock(b, [.075, .44, Z(.42) + .01], [.075, .25, F.front.z - .03], .020, CHROME);
    guard(b, F.front, .10, 3.00, .088, .030, cream, { deep: .085, taper: .30, n: 13 }); b.bar([[0, F.front.r + .305, F.front.z + .06], [0, F.front.r + .270, F.front.z + .15]], .009, chrome, 5);
    // the headset: lamp, dial and bars in one casting
    pod(b, [[Z(1.05) + .100, 1.110, .062, 1.010], [Z(1.05) + .040, 1.140, .098, .985], [Z(1.05) - .040, 1.135, .092, .985], [Z(1.05) - .105, 1.090, .050, 1.010]], cream, .5); lamp(b, 0, 1.062, Z(1.05) + .100, .064, CHROME, .05); b.at(0, 1.130, Z(1.05) - .035, 0, () => { b.lathe([[.042, 0], [.042, .012]], 0, 0, 0, chrome, 14); b.lathe([[.038, .012], [0, .013]], 0, 0, 0, bare('#f6efe0'), 12); }, -.35); both(s => b.loft([[.07, 1.065, .315, .042], [.16, 1.062, .285, .032], [.245, 1.057, .250, .024]].map(([x, y, z, r]) => [[s * x, y + r, z], [s * x, y, z + r], [s * x, y - r, z], [s * x, y, z - r]]), cream)); bars(b, F, [[.23, 1.057, .255]], { c: CHROME, mirror: CHROME, grip: '#8a4b34', r: .017, lift: .15 });
  });
  on(PART.STAND, b => { for (const s of [-1, 1]) b.bar([[s * F.stand.x, F.stand.y, F.stand.z], [s * .12, .012, F.stand.z - .05]], .012, hull(BLACK), 6); });
} };
const W2 = '#f6efe0';

/** The bikes of the showroom, from the road into the hall. */
export const BIKES: BikeDesign[] = [panigale, cruiser, gs, ktm, thruxton, vespa];
