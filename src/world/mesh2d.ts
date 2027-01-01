import * as THREE from 'three';

/** Fills an outline with triangles that are small enough to follow a curved skin: no edge is much longer than L. `rim` is the outline itself, the first points of V. */
export function mesh2d(shape: number[][], L = .075): { V: number[][]; rim: number; tri: number[][] } {
  const q: number[][] = []; shape.forEach((a, i) => { const b = shape[(i + 1) % shape.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / L)); for (let j = 0; j < n; j++) q.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); });
  let tri = THREE.ShapeUtils.triangulateShape(q.map(v => new THREE.Vector2(v[0], v[1])), []); const V = q.slice(), cut = new Map<string, number>(), half = (a: number, b: number) => { const key = a < b ? a + ',' + b : b + ',' + a; let m = cut.get(key); if (m === undefined) { cut.set(key, m = V.length); V.push([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2]); } return m; }, long = (a: number, b: number) => Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1]) > L * 1.7;
  for (let r = 0; r < 4; r++) { const out: number[][] = []; for (const t of tri) { const e = [long(t[0], t[1]), long(t[1], t[2]), long(t[2], t[0])], n = +e[0] + +e[1] + +e[2]; if (!n) { out.push(t); continue; } if (n === 3) { const a = half(t[0], t[1]), b = half(t[1], t[2]), d = half(t[2], t[0]); out.push([t[0], a, d], [a, t[1], b], [d, b, t[2]], [a, b, d]); continue; } const o = n === 1 ? e.indexOf(true) : (e.indexOf(false) + 1) % 3, A = t[o], B = t[(o + 1) % 3], C = t[(o + 2) % 3], m = half(A, B); if (n === 1) out.push([A, m, C], [m, B, C]); else { const h = half(B, C); out.push([m, B, h], [A, m, h], [A, h, C]); } } tri = out; }
  return { V, rim: q.length, tri };
}
/** Rounds the corners of a closed outline, which still runs through its points. */
export const soft = (p: number[][]): number[][] => p.flatMap((b, i) => { const n = p.length, a = p[(i + n - 1) % n], c = p[(i + 1) % n], d = p[(i + 2) % n]; return [0, .25, .5, .75].map(t => [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); });
