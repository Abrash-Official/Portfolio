import * as THREE from 'three';
import { order } from './order';

/**
 * Leaves out what the camera cannot see. Whole rooms, gardens and cars are merged into a few big meshes, which saves draw calls, but the graphics card would then work through
 * every corner of them in each frame, also of everything behind him. So their triangles are put in order: small groups that lie close together. In each frame only the groups
 * in the picture are handed over, still in one call per mesh. Nothing that can be seen changes.
 */
interface Groups { /** six numbers each: first index, how many, and a ball round them all */ at: Uint32Array; ball: Float32Array; bone: Uint8Array; n: number; size: number }
const MOST = 900, MARGIN = .30, /** flames and sparks rise a good deal above where they are made */ FIRE = 17;
const known = new WeakMap<THREE.BufferAttribute, Groups>();

/** Puts the triangles of a mesh in order. They never cross one of the `cuts` (places in the index list), so that every stretch somebody draws by itself stays what it was. */
export function group<T extends THREE.BufferGeometry>(g: T, cuts: number[] = [], /** most corners are shared, as in an outline: then their order is worth some work as well */ round = false): T {
  const index = g.index!, I = index.array as Uint16Array | Uint32Array, P = g.attributes.position.array, M = g.attributes.aMeta.array, total = I.length, count = total / 3, ends = [...new Set([0, ...cuts, total])].filter(c => c >= 0 && c <= total).sort((a, b) => a - b), starts: number[] = [], balls: number[] = [], bones: number[] = [], out = I.slice(), mid = [new Float32Array(count), new Float32Array(count), new Float32Array(count)];
  for (let t = 0; t < count; t++) for (let k = 0; k < 3; k++) mid[k][t] = P[I[t * 3] * 3 + k] + P[I[t * 3 + 1] * 3 + k] + P[I[t * 3 + 2] * 3 + k];
  let to = 0; const close = (l: Int32Array, bone: number): void => {
    let x0 = Infinity, y0 = x0, z0 = x0, x1 = -x0, y1 = x1, z1 = x1, fire = 0; starts.push(to, l.length * 3); l.sort(); const corners = new Uint32Array(l.length * 3); for (let j = 0; j < l.length; j++) for (let k = 0; k < 3; k++) corners[j * 3 + k] = I[l[j] * 3 + k];
    for (const v of round ? order(corners) : corners) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; out[to++] = v; if (M[v * 4 + 1] === FIRE) fire = 1.9; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    balls.push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + MARGIN + fire); bones.push(bone);
  };
  /** In two halves across the longest side, until they are small. Only which half each belongs to is worked out, which is much quicker than sorting. */
  const halve = (l: Int32Array, bone: number): void => {
    if (l.length <= MOST) { close(l, bone); return; } let m = mid[0], most = -1; for (const q of mid) { let a = Infinity, b = -Infinity; for (const t of l) { const v = q[t]; if (v < a) a = v; if (v > b) b = v; } if (b - a > most) { most = b - a; m = q; } }
    const h = l.length >> 1; let a = 0, z = l.length - 1; while (a < z) { const p = m[l[(a + z) >> 1]]; let i = a, j = z; while (i <= j) { while (m[l[i]] < p) i++; while (m[l[j]] > p) j--; if (i <= j) { const t = l[i]; l[i++] = l[j]; l[j--] = t; } } if (h <= j) z = j; else if (h >= i) a = i; else break; }
    halve(l.subarray(0, h), bone); halve(l.subarray(h), bone);
  };
  for (let c = 0; c + 1 < ends.length; c++) { const by = new Map<number, number[]>(); for (let i = ends[c]; i < ends[c + 1]; i += 3) { const b = M[I[i] * 4], l = by.get(b); if (l) l.push(i / 3); else by.set(b, [i / 3]); } for (const [b, l] of by) halve(Int32Array.from(l), b); }
  I.set(out); known.set(index, { at: new Uint32Array(starts), ball: new Float32Array(balls), bone: new Uint8Array(bones), n: bones.length, size: I.BYTES_PER_ELEMENT }); return g;
}

interface Hand { ext: { multiDrawElementsWEBGL(mode: number, counts: Int32Array, co: number, type: number, offs: Int32Array, oo: number, n: number): void } | null; on: boolean; n: number; counts: Int32Array; offs: Int32Array; /** triangles handed over and left out, for whoever wants to know */ drawn: number; left: number }
const hands = new WeakMap<THREE.WebGLRenderer, Hand>();
/** Steps in where three.js asks the card for one stretch of a mesh, and asks for the groups instead. */
function hand(r: THREE.WebGLRenderer): Hand {
  let h = hands.get(r); if (h) return h; const gl = r.getContext(), ext = gl.getExtension('WEBGL_multi_draw') as Hand['ext'], made: Hand = h = { ext, on: false, n: 0, counts: new Int32Array(2048), offs: new Int32Array(2048), drawn: 0, left: 0 }; hands.set(r, h); if (!ext) return h;
  const plain = gl.drawElements.bind(gl); gl.drawElements = (mode, count, type, offset) => { if (!made.on) { plain(mode, count, type, offset); return; } if (made.n === 1) plain(mode, made.counts[0], type, made.offs[0]); else if (made.n) ext.multiDrawElementsWEBGL(mode, made.counts, 0, type, made.offs, 0, made.n); }; return h;
}
/** meshes whose nearest groups go first, so that what they hide is never painted */
const nearest = new WeakSet<THREE.Mesh>(), line: number[] = [], rank: number[] = [];
const planes = new THREE.Frustum(), both = new THREE.Matrix4();
function before(this: THREE.Mesh, r: THREE.WebGLRenderer, _s: THREE.Scene, camera: THREE.Camera, geometry: THREE.BufferGeometry, material: THREE.Material): void {
  const G = geometry.index && known.get(geometry.index), h = hand(r); if (!G || !h.ext) return; const from = geometry.drawRange.start, to = Math.min(geometry.index!.count, from + geometry.drawRange.count), B = (material as THREE.ShaderMaterial).uniforms?.uBones?.value as THREE.Matrix4[] | undefined; planes.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), r.coordinateSystem);
  if (h.counts.length < G.n) { h.counts = new Int32Array(G.n); h.offs = new Int32Array(G.n); } let a = 0, z = G.n; while (a < z) { const m = (a + z) >> 1; if (G.at[m * 2] < from) a = m + 1; else z = m; } let n = 0, end = -1; const near = nearest.has(this), e0 = camera.matrixWorld.elements; line.length = 0;
  for (let i = a; i < G.n; i++) {
    const s = G.at[i * 2], c = G.at[i * 2 + 1]; if (s >= to) break; let x = G.ball[i * 4], y = G.ball[i * 4 + 1], w = G.ball[i * 4 + 2], q = G.ball[i * 4 + 3];
    if (B && G.bone[i] && B[G.bone[i]] || B && !G.bone[i]) { const e = B[G.bone[i]].elements, X = x, Y = y, Z = w; x = e[0] * X + e[4] * Y + e[8] * Z + e[12]; y = e[1] * X + e[5] * Y + e[9] * Z + e[13]; w = e[2] * X + e[6] * Y + e[10] * Z + e[14]; q *= Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); }
    let see = true; for (const p of planes.planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * w + p.constant < -q) { see = false; break; } if (!see) { h.left += c / 3; continue; }
    h.drawn += c / 3; if (near) { line.push(i); rank[i] = Math.hypot(x - e0[12], y - e0[13], w - e0[14]) - q; continue; } if (end === s) h.counts[n - 1] += c; else { h.counts[n] = c; h.offs[n++] = s * G.size; } end = s + c;
  }
  if (near) { line.sort((i, j) => rank[i] - rank[j]); for (const i of line) { const s = G.at[i * 2], c = G.at[i * 2 + 1]; if (end === s) h.counts[n - 1] += c; else { h.counts[n] = c; h.offs[n++] = s * G.size; } end = s + c; } }
  h.n = n; h.on = true;
}
function after(this: THREE.Mesh, r: THREE.WebGLRenderer): void { const h = hands.get(r); if (h) h.on = false; }
/** From now on only the groups in the picture are drawn of these meshes. */
export function trim<T extends THREE.Mesh>(x: T, /** the nearest first: for meshes that have no depth pass of their own */ sorted = false): T { if (sorted) nearest.add(x); x.onBeforeRender = before as T['onBeforeRender']; x.onAfterRender = after as T['onAfterRender']; return x; }
/** How many triangles were handed over and left out since the last time somebody asked. */
export function counted(r: THREE.WebGLRenderer): { drawn: number; left: number } { const h = hand(r), o = { drawn: h.drawn, left: h.left }; h.drawn = h.left = 0; return o; }
