import { SUPER } from './bikeFrame';
import type { BikeFrame } from './bikeFrame';

/** Getting on the motorbike, in the bike's own frame: it faces +z and stands on y = 0, +x is its left; metres and radians. Pure numbers, so any figure can use it. */
export interface Stance { x: number; z: number; yaw: number }
export interface MountPose { /** where he is, seen from above */ x: number; z: number; yaw: number; /** from standing height (0) to the height of the saddle (1) */ hip: number; /** bent forward, tipped sideways */ lean: number; roll: number; /** hands on the bars, 0 to 1 */ hands: number; /** the soles of the feet at x < 0 and x > 0: place, and how far the toes point down */ feet: [number, number, number, number][] }

const clamp = (v: number): number => Math.max(0, Math.min(1, v)), smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const HALF = .125;
/** The leg that goes over the back of the saddle, for someone standing on the left: when, across, up, along, toes. */
const over = (STEP: number): number[][] => [[.30, .20, 0, STEP, 0], [.38, .30, .40, -.66, .7], [.46, .14, .96, -.84, .9], [.53, -.16, .98, -.74, .8], [.61, -.38, .50, -.40, .4], [.70, -.33, 0, -.20, 0]];

/** m runs from standing where he was (0) to riding (1); backwards it is getting off. He steps up to the bike, takes the bars, swings a leg over the back, sits down, and only then lifts his feet on to the pegs. */
export function mountPose(m: number, from: Stance, F: BikeFrame = SUPER): MountPose {
  const { saddle: SADDLE, peg: PEG } = F, STEP = SADDLE.z + .09, OVER = over(STEP);
  const side = from.x < 0 ? -1 : 1, a = smooth(0, .26, m), c = smooth(.44, .66, m), x = mix(mix(from.x, side * .36, a), 0, c), z = mix(mix(from.z, STEP, a), SADDLE.z, c), yaw = from.yaw * (1 - smooth(0, .24, m)), up = Math.sin(Math.PI * clamp((m - .30) / .40));
  /** where a foot stands before the first step */
  const start = (s: number): [number, number] => [from.x + Math.cos(from.yaw) * HALF * s, from.z - Math.sin(from.yaw) * HALF * s];
  const feet = [-1, 1].map((s): [number, number, number, number] => {
    const stays = s === side, [x0, z0] = start(s), near = stays ? .47 : .20, t0 = stays ? .12 : 0, t = clamp((m - t0) / .15), k = t * t * (3 - 2 * t); let p: [number, number, number, number] = [mix(x0, side * near, k), Math.sin(Math.PI * t) * .07, mix(z0, STEP, k), Math.sin(Math.PI * t) * .35];
    if (!stays && m > OVER[0][0]) { let i = 0; while (i < OVER.length - 2 && m > OVER[i + 1][0]) i++; const P = (j: number) => OVER[Math.max(0, Math.min(OVER.length - 1, j))], u = clamp((m - P(i)[0]) / (P(i + 1)[0] - P(i)[0])), q = (n: number) => { const A = P(i - 1)[n], B = P(i)[n], C = P(i + 1)[n], D = P(i + 2)[n]; return .5 * (2 * B + (C - A) * u + (2 * A - 5 * B + 4 * C - D) * u * u + (3 * B - A - 3 * C + D) * u * u * u); }; p = [side * q(1), Math.max(0, q(2)), q(3), q(4)]; }
    const g = stays ? smooth(.72, .88, m) : smooth(.82, .98, m), arc = Math.sin(Math.PI * g) * .05; if (stays) { p[0] = mix(p[0], side * .34, c * (1 - g)); p[3] += .30 * up; p[1] += .035 * up; } return [mix(p[0], s * PEG.x, g) + s * arc, mix(p[1], PEG.y, g) + arc, mix(p[2], PEG.z - .0625, g), p[3] * (1 - g)];
  });
  return { x, z, yaw, hip: smooth(.40, .60, m), lean: .34 * smooth(.12, .34, m) * (1 - smooth(.70, .98, m)) + .16 * up + F.lean * smooth(.70, .98, m), roll: -side * .20 * up, hands: smooth(.10, .28, m), feet };
}
