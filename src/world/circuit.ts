/** The ground plan of the race track: a second island east of the house, the bridge that leads to it, and the line the cars follow. Numbers only, so that a server could use it too. */

/** The waterline of the second island. */
export const SPEEDWAY = { cx: 108, cz: 5, rx: 61, rz: 47 };
/** How wide its beach is, from the grass to the water. */
export const RIM = 6.4;
/** The road from the garage: it runs along z, and rises over the sea between `x0` and `x1`. Walls stand on both sides between `w0` and `w1`. */
export const BRIDGE = { z: 3.3, half: 3.1, start: 19.1, end: 58, x0: 30, x1: 52, w0: 32.6, w1: 48.6, rise: 1.25 };
/** Height of the road on its way across. */
export const deckAt = (x: number): number => x <= BRIDGE.x0 || x >= BRIDGE.x1 ? 0 : BRIDGE.rise * Math.sin(Math.PI * (x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0)) ** 2;
export const onDeck = (x: number, z: number): boolean => x > BRIDGE.start && x < BRIDGE.end && Math.abs(z - BRIDGE.z) < BRIDGE.half;

/** The paved yard in front of the showroom, and the showroom's two wings with the road between them. */
export const YARD = { x0: 57, z0: -26.2, x1: 71.4, z1: 30.2 };
/** The speed strip: a straight road on piles in the sea north of both islands. It is driven towards -x: `from` the lights to the line at `to` is a kilometre at the scale of this model (1 : 2), long enough for every car and motorbike to reach its top speed and hold it. */
export const STRIP = { z: -64, half: 5.2, from: 56, to: 56 - 500, lane: 2.5, yaw: -Math.PI / 2 };
/** What it is made of: the run, the place to turn round at its end, the pad before the lights, and the road that leads there from the yard of the showroom. */
export const STRIP_PARTS = { run: { x0: -525, x1: 57, z0: -69.2, z1: -58.8 }, end: { x0: -549, x1: -525, z0: -75, z1: -53 }, pad: { x0: 57, x1: 86, z0: -72.5, z1: -55.5 }, link: { x0: 66.9, x1: 72.1, z0: -55.5, z1: -26.1 } };
const PARTS_ = Object.values(STRIP_PARTS);
export const onStrip = (x: number, z: number, more = 0): boolean => z < -26 && z > -76 - more && PARTS_.some(p => x >= p.x0 - more && x <= p.x1 + more && z >= p.z0 - more && z <= p.z1 + more);
/** On the strip itself, where the clock runs, and not just on the way there. */
export const atStrip = (x: number, z: number): boolean => z < -50 && onStrip(x, z);
const even_ = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
/** `posts` stand between the bays. The two bays beside the road are for motorbikes, three in each. */
export const HALL = { x0: 58.4, x1: 66.4, high: 4.3, wings: [{ z0: -25.3, z1: -.2, posts: [...even_(-25.3, -7.8, 5), -4, -.2] }, { z0: 6.8, z1: 29.6, posts: even_(6.8, 29.6, 6) }] };
const CARS_IN = [5, 6];
/** Where each car is shown: the middle of its bay, nose towards the track. */
export const BAYS: { x: number; z: number }[] = HALL.wings.flatMap((w, k) => Array.from({ length: CARS_IN[k] }, (_, i) => ({ x: 62.7, z: (w.posts[i] + w.posts[i + 1]) / 2 })));
/** The same for the motorbikes, from the road into the hall. */
export const STALLS: { x: number; z: number }[] = [0, 1].flatMap(k => [.68, 1.90, 3.12].map(d => ({ x: 64.2, z: -.2 - k * 3.8 - d })));

/* ---------- the track ---------- */
export const HALF = 4.7;
const POINTS: [number, number][] = [[76, 32], [76, 12], [76, -10], [79, -24], [90, -32], [103, -29], [111, -18], [122, -12], [134, -19], [146, -24], [156, -15], [155, -1], [144, 7], [129, 6], [114, 3], [102, 8], [103, 21], [115, 26], [130, 22], [145, 20], [156, 27], [151, 39], [136, 42], [112, 41], [92, 43], [80, 41]];
const N = 440;
type Line = { x: Float32Array; z: Float32Array; /** direction of travel */ dx: Float32Array; dz: Float32Array; /** how sharply it bends: 1 / radius, more than 0 to the left */ bend: Float32Array; length: number; step: number };
function spline(P: [number, number][], n: number): number[][] {
  const out: number[][] = [], k = P.length; for (let i = 0; i < k; i++) { const q = [-1, 0, 1, 2].map(o => P[(i + o + k) % k]), t = [0]; for (let j = 0; j < 3; j++) t.push(t[j] + Math.sqrt(Math.hypot(q[j + 1][0] - q[j][0], q[j + 1][1] - q[j][1])));
    for (let s = 0; s < n; s++) { const u = t[1] + (t[2] - t[1]) * s / n, L = (a: number[], b: number[], ta: number, tb: number) => [((tb - u) * a[0] + (u - ta) * b[0]) / (tb - ta), ((tb - u) * a[1] + (u - ta) * b[1]) / (tb - ta)], A = [0, 1, 2].map(j => L(q[j], q[j + 1], t[j], t[j + 1])); out.push(L(L(A[0], A[1], t[0], t[2]), L(A[1], A[2], t[1], t[3]), t[1], t[2])); } } return out;
}
/** The same loop as `n` points, equally far apart. */
function even(S: number[][], n: number): { p: number[][]; length: number } {
  const acc = [0]; S.forEach((a, i) => { const b = S[(i + 1) % S.length]; acc.push(acc[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }); const length = acc[S.length], p: number[][] = []; let j = 0;
  for (let k = 0; k < n; k++) { const u = length * k / n; while (acc[j + 1] < u) j++; const t = (u - acc[j]) / (acc[j + 1] - acc[j]), a = S[j], b = S[(j + 1) % S.length]; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return { p, length };
}
export const TRACK: Line = (() => {
  let S = even(spline(POINTS, 24), N).p; for (let q = 0; q < 120; q++) S = S.map((p, i) => { const a = S[(i + N - 1) % N], b = S[(i + 1) % N]; return [(a[0] + b[0]) / 4 + p[0] / 2, (a[1] + b[1]) / 4 + p[1] / 2]; });
  const { p, length } = even(S, N), first = p.reduce((m, q, i) => Math.hypot(q[0] - 76, q[1] + 6) < Math.hypot(p[m][0] - 76, p[m][1] + 6) ? i : m, 0), f = () => new Float32Array(N), T: Line = { x: f(), z: f(), dx: f(), dz: f(), bend: f(), length, step: length / N };   // sample 0 is the finishing line
  for (let i = 0; i < N; i++) { const q = p[(i + first) % N]; T.x[i] = q[0]; T.z[i] = q[1]; } for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, x = T.x[b] - T.x[a], z = T.z[b] - T.z[a], l = Math.hypot(x, z); T.dx[i] = x / l; T.dz[i] = z / l; } for (let i = 0; i < N; i++) { const a = (i + N - 3) % N, b = (i + 3) % N; T.bend[i] = (T.dz[a] * T.dx[b] - T.dx[a] * T.dz[b]) / (6 * T.step); } return T;
})();
export const SAMPLES = N;
/** For every four square metres, the nearest sample of the line. */
const CELL = 2, GX = SPEEDWAY.cx - SPEEDWAY.rx - 2, GZ = SPEEDWAY.cz - SPEEDWAY.rz - 2, NX = Math.ceil((2 * SPEEDWAY.rx + 4) / CELL), NZ = Math.ceil((2 * SPEEDWAY.rz + 4) / CELL);
let grid: Uint16Array | null = null;
/** Where a spot is along the track: how far round (0 to 1), how far from the middle line (more than 0 to the left), and the nearest sample. */
export function trackAt(x: number, z: number, out = { at: 0, side: 0, i: 0 }): { at: number; side: number; i: number } {
  if (!grid) { grid = new Uint16Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const u = GX + (i + .5) * CELL, v = GZ + (j + .5) * CELL; let b = 0, d = 1e9; for (let k = 0; k < N; k++) { const q = (TRACK.x[k] - u) ** 2 + (TRACK.z[k] - v) ** 2; if (q < d) { d = q; b = k; } } grid[j * NX + i] = b; } }
  const cx = Math.max(0, Math.min(NX - 1, Math.floor((x - GX) / CELL))), cz = Math.max(0, Math.min(NZ - 1, Math.floor((z - GZ) / CELL))), c = grid[cz * NX + cx]; let i = c, d = 1e9; for (let o = -4; o <= 4; o++) { const k = (c + o + N) % N, q = (TRACK.x[k] - x) ** 2 + (TRACK.z[k] - z) ** 2; if (q < d) { d = q; i = k; } }
  const ux = x - TRACK.x[i], uz = z - TRACK.z[i], along = ux * TRACK.dx[i] + uz * TRACK.dz[i]; out.i = i; out.at = ((i + along / TRACK.step) / N + 1) % 1; out.side = ux * TRACK.dz[i] - uz * TRACK.dx[i]; return out;
}
/** A place on the track: `at` of the way round, `side` metres to the left of the middle. */
export function placeAt(at: number, side = 0): { x: number; z: number; yaw: number } { const u = ((at % 1 + 1) % 1) * N, i = Math.floor(u) % N, j = (i + 1) % N, t = u - Math.floor(u), m = (a: Float32Array) => a[i] + (a[j] - a[i]) * t, dx = m(TRACK.dx), dz = m(TRACK.dz); return { x: m(TRACK.x) + dz * side, z: m(TRACK.z) - dx * side, yaw: Math.atan2(dx, dz) }; }
/** The starting places: two by two behind the line. */
export const gridSpot = (n: number): { x: number; z: number; yaw: number } => placeAt(-(4.2 + Math.floor(n / 2) * 7 + (n % 2) * 3.2) / TRACK.length, n % 2 ? -2.1 : 2.1);
const T = { at: 0, side: 0, i: 0 };
/** Asphalt or paving underneath? */
export const paved = (x: number, z: number): boolean => onDeck(x, z) || onStrip(x, z) || x > YARD.x0 && x < YARD.x1 && z > YARD.z0 && z < YARD.z1 || x > 60 && Math.abs(trackAt(x, z, T).side) < HALF + .7;
