import { group, trim } from './Clusters';
import * as THREE from 'three';
import { FX, MeshBatch } from './MeshBatch';
import type { Look } from './MeshBatch';
import type { HouseBuilder } from './HouseBuilder';
import type { Uniforms } from './Environment';
import { seeded } from './Environment';
import { shadowTarget } from '../avatar/shaders';
import { LIGHT_SLOTS } from './lights';
import { farShore, groundAt, ringAt, sandAt } from './layout';
import { palm } from './beachProps';
import { bush as growBush, rock, tree as growTree } from './procedural';
import { BAYS, BRIDGE, deckAt, gridSpot, HALF, HALL, onStrip, paved, placeAt, RIM, SAMPLES, SPEEDWAY, STALLS, TRACK, trackAt, YARD } from './circuit';
import { Dragstrip } from './Dragstrip';
import { GRASS_FRAG, GRASS_VERT } from './shaders';
import { hex } from './MeshBatch';

const WOOD = '#8a5532', DARK = '#5a3620', CREAM = '#f3e3c3', WALL = '#f4e6ca', RED = '#d1503a', WHITE = '#fbf3e4', TEAL = '#3f8f8c', ASPHALT = '#6b6670', STONE = '#cdbf9f', BLACK = '#2a2730', GOLD = '#f2b93f', LEAF = '#6f9a45', LEAF2 = '#9dbf58';
const grain = (c: string, o: Partial<Look> = {}): Look => ({ c, fx: FX.GRAIN, ...o }), hull = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', ...o });
type UV = [number, number, number, number];
/** Slots in this island's own list of lights: five red start lights, the green one, then the lamps that come on at night. */
const START = 0, GREEN = 5, NIGHT = 8;
/** What the cars in the bays are called, for the boards in front of them. */
export interface Label { name: string; line: string }

/** Signs for the race track, painted once. */
export class Signs {
  readonly texture: THREE.CanvasTexture; readonly uv: Record<string, UV> = {}; private readonly jobs: (() => void)[] = []; private readonly c: CanvasRenderingContext2D; private x = 0; private y = 0; private row = 0; private readonly W = 1024; private readonly H = 1024;
  constructor(cars: Label[]) {
    const canvas = document.createElement('canvas'); canvas.width = this.W; canvas.height = this.H; this.c = canvas.getContext('2d')!; const F = '"Nunito Variable","Segoe UI",sans-serif';
    const text = (s: string, x: number, y: number, size: number, col: string, max: number, align: CanvasTextAlign = 'center', w = 900) => { const c = this.c; c.font = `${w} ${size}px ${F}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y, max); }, box = (x: number, y: number, w: number, h: number, col: string) => { this.c.fillStyle = col; this.c.fillRect(x, y, w, h); };
    const check = (x: number, y: number, w: number, h: number, n: number) => { for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) box(x + i * w / n, y + j * h / 2, w / n + .5, h / 2 + .5, (i + j) % 2 ? '#25222b' : '#fbf3e4'); };
    this.add('speedway', 1000, 110, (x, y, w, h) => { box(x, y, w, h, TEAL); check(x, y, 100, h, 4); check(x + w - 100, y, 100, h, 4); text('ABRASH SPEEDWAY', x + w / 2, y + h / 2 + 5, 78, '#fff3d6', w - 230); });
    this.add('finish', 1000, 90, (x, y, w, h) => { box(x, y, w, h, '#25222b'); check(x, y, 170, h, 6); check(x + w - 170, y, 170, h, 6); text('START  /  FINISH', x + w / 2, y + h / 2 + 5, 62, '#fff3d6', w - 370); });
    this.add('showroom', 640, 80, (x, y, w, h) => { box(x, y, w, h, '#7a4a2b'); text('SHOWROOM', x + w / 2, y + h / 2 + 4, 60, '#ffe2a0', w - 60); });
    for (const [id, a, b] of [['ad1', RED, 'BUILD'], ['ad2', TEAL, 'TRAIN'], ['ad3', '#3d4a86', 'DEPLOY'], ['ad4', GOLD, 'RACE']]) this.add(id, 230, 62, (x, y, w, h) => { box(x, y, w, h, a); text(b, x + w / 2, y + h / 2 + 3, 46, id === 'ad4' ? '#3a2114' : '#fff3d6', w - 20); });
    cars.forEach((k, i) => this.add('car' + i, 320, 92, (x, y, w, h) => { box(x, y, w, h, '#fff6e2'); box(x, y + h - 9, w, 9, RED); text(k.name, x + w / 2, y + 31, 38, '#2a1c12', w - 18); text(k.line, x + w / 2, y + 64, 21, '#7a4a2b', w - 18, 'center', 800); }));
    this.add('finish', 600, 84, (x, y, w, h) => { box(x, y, w, h, '#25222b'); check(x, y, 84, h, 4); check(x + w - 84, y, 84, h, 4); text('1000 METRES', x + w / 2, y + h / 2 + 4, 52, '#ffd66b', w - 190); });
    for (const n of [250, 500, 750]) this.add('m' + n, 90, 84, (x, y, w, h) => { box(x, y, w, h, '#fff6e2'); box(x, y + h - 9, w, 9, RED); text(String(n), x + w / 2, y + 38, 42, '#2a1c12', w - 10); });
    this.add('arrow', 70, 92, (x, y, w, h) => { box(x, y, w, h, '#fff6e2'); const c = this.c; c.strokeStyle = RED; c.lineWidth = 15; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(x + 18, y + 14); c.lineTo(x + 50, y + h / 2); c.lineTo(x + 18, y + h - 14); c.stroke(); });
    this.jobs.forEach(f => f()); this.texture = new THREE.CanvasTexture(canvas); this.texture.colorSpace = THREE.NoColorSpace; this.texture.generateMipmaps = true; this.texture.minFilter = THREE.LinearMipmapLinearFilter; this.texture.anisotropy = 4; void document.fonts?.ready.then(() => { this.jobs.forEach(f => f()); this.texture.needsUpdate = true; });
  }
  private add(id: string, w: number, h: number, draw: (x: number, y: number, w: number, h: number) => void): void { if (this.x + w + 6 > this.W) { this.x = 0; this.y += this.row + 6; this.row = 0; } const x = this.x + 3, y = this.y + 3; this.x += w + 6; this.row = Math.max(this.row, h); this.uv[id] = [x / this.W, 1 - (y + h) / this.H, (x + w) / this.W, 1 - y / this.H]; this.jobs.push(() => draw(x, y, w, h)); }
}

/** The race track on its own island: road, kerbs, bridge, showroom, stand and trees, in a handful of draw calls that rest while it is out of sight. */
export class Speedway {
  readonly group = new THREE.Group(); readonly uniforms: Uniforms; readonly mats: { fill: THREE.ShaderMaterial; decal: THREE.ShaderMaterial }; private readonly near: THREE.Object3D[] = []; private readonly own: { dispose(): void }[] = []; private readonly scene = new THREE.Scene(); private readonly lights = new Float32Array(LIGHT_SLOTS * 4); private readonly ball = new THREE.Sphere(new THREE.Vector3(SPEEDWAY.cx - 3, 1, SPEEDWAY.cz), 74); private readonly pyramid = new THREE.Frustum(); private readonly m = new THREE.Matrix4(); private readonly grass: THREE.Mesh; private readonly tufts: number;
  /** close enough for ink and small things */ detail = true; private readonly hulls: THREE.Mesh; /** how far away everything is, drawn first. From the house it is too small to be worth it. */ private readonly ahead: THREE.Mesh; private readonly boards: THREE.Mesh; /** Takes the roofs off, or puts them back. */ readonly lift: (off: boolean) => void;

  constructor(private readonly house: HouseBuilder, cars: Label[], high: boolean) {
    const U = house.uniforms, M = house.mats, keep = <T extends { dispose(): void }>(o: T): T => { this.own.push(o); return o; }, signs = new Signs(cars), dark = keep(new THREE.DataTexture(new Uint8Array(4), 1, 1)); dark.needsUpdate = true; keep(signs.texture);
    this.signs = signs.uv; const size = high ? 2048 : 1024, rt = keep(shadowTarget(size)), cam = new THREE.OrthographicCamera(-66, 66, 60, -60, 1, 200), key = U.uKey.value as THREE.Vector3; cam.position.copy(key).multiplyScalar(90).add(new THREE.Vector3(SPEEDWAY.cx - 2, 0, SPEEDWAY.cz)); cam.lookAt(SPEEDWAY.cx - 2, 0, SPEEDWAY.cz); cam.updateMatrixWorld();
    const my = this.uniforms = { ...U, uShadow: { value: rt.depthTexture }, uShMat: { value: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) }, uShCfg: { value: new THREE.Vector3(1 / size, .0014, 1) }, uAO: { value: dark }, uAORect: { value: new THREE.Vector4(0, 0, 1, 1) }, uCast: { value: dark }, uCastRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uAtlas: { value: signs.texture }, uLamp: { value: this.lights } };
    const paint = (s: THREE.ShaderMaterial) => keep(new THREE.ShaderMaterial({ uniforms: my, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, defines: { ...s.defines }, side: s.side })); this.mats = { fill: paint(M.fill), decal: paint(M.decal) };
    const b = new MeshBatch((x, y, z, _nx, ny) => { const hall = HALL.wings.some(w => x > HALL.x0 - .3 && x < HALL.x1 + 2.5 && z > w.z0 - 1 && z < w.z1 + 1) ? .62 * Math.min(1, 1 - Math.max(0, x - HALL.x1) / 2.8) * (.7 + .3 * ny) : 0; let f = 0; for (const l of this.lamps) f = Math.max(f, 1 - Math.hypot(x - l[0], (y - 3) * .4, z - l[1]) / 15); return [hall, Math.max(0, f) ** 1.6 * .75, 0, 0, 0, 0, 0, 0, NIGHT]; });
    this.land(b); this.bridge(b); this.road(b); this.showroom(b, signs.uv); this.furniture(b, signs.uv); this.roofs(b, signs.uv);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number, close: boolean) => { const x = trim(new THREE.Mesh(keep(g), m)); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = order; this.group.add(x); if (close) this.near.push(x); return x; }, fill = group(MeshBatch.geometry(b.fill), [b.zones[0].fill]);
    this.ahead = add(fill, M.first, -5, false); const top = b.zones[0], drawn = add(fill, this.mats.fill, .42, false), lines = b.edgeGeometry(), all = lines.instanceCount; this.hulls = add(group(MeshBatch.geometry(b.hull), [top.hull], true), M.hull, .42, true); const ink = add(lines, M.edge, .42, true); this.boards = add(MeshBatch.geometry(b.decals), this.mats.decal, .42, true);
    this.lift = off => { for (const [q, n] of [[drawn, top.fill], [this.hulls, top.hull], [this.boards, top.decal]] as const) q.geometry.setDrawRange(0, off ? n : Infinity); (ink.geometry as THREE.InstancedBufferGeometry).instanceCount = off ? top.edge : all; };
    this.grass = add(this.meadow(), keep(new THREE.ShaderMaterial({ uniforms: my, vertexShader: GRASS_VERT, fragmentShader: GRASS_FRAG, side: THREE.DoubleSide })), 1, true); this.tufts = (this.grass.geometry as THREE.InstancedBufferGeometry).instanceCount;
    { const x = new THREE.Mesh(fill, M.depth); x.frustumCulled = false; this.scene.add(x); const r = house.renderer, was = r.getRenderTarget(); r.setRenderTarget(rt); r.clear(); r.render(this.scene, cam); r.setRenderTarget(was); }   // nothing here moves, so its shadows are drawn once
    house.group.add(this.group); this.strip = new Dragstrip(house, this);
  }

  /* ================= building ================= */
  private readonly lamps: [number, number][] = [.03, .115, .20, .29, .375, .46, .545, .63, .72, .81, .90, .965].map((at, i) => { const p = placeAt(at, (i % 2 ? 1 : -1) * (HALF + 2.4)); return [p.x, p.z] as [number, number]; }).filter(([x, z]) => x > YARD.x1 + 1 && Math.abs(trackAt(x, z).side) > HALF + 1.2);

  private land(b: MeshBatch): void {
    const rows: [number, number, string][] = [[1, -.05, '#8fae4e'], [.9, -.03, '#93b252'], [.7, -.03, '#93b252'], [.5, -.03, '#93b252'], [.25, -.03, '#93b252'], [0, -.03, '#93b252']], n = 120, inner = (a: number): [number, number] => { let k = .9; for (let i = 0; i < 6; i++) { const [x, z] = ringAt(SPEEDWAY, a, k); k += (farShore(x, z) - RIM) / 54; } return ringAt(SPEEDWAY, a, k); }, rim = Array.from({ length: n + 1 }, (_, i) => inner(i / n * Math.PI * 2));
    b.surface(n, rows.length - 1, (u, v) => { const [k, y, c] = rows[Math.round(v * (rows.length - 1))], [x, z] = rim[Math.round(u * n)]; return { p: [SPEEDWAY.cx + (x - SPEEDWAY.cx) * k, y, SPEEDWAY.cz + (z - SPEEDWAY.cz) * k], n: [0, 1, 0], c }; }, { fx: FX.GRASS });
    const tilt = (x: number, z: number) => { const d = .2, gx = (sandAt(x + d, z) - sandAt(x - d, z)) / (2 * d), gz = (sandAt(x, z + d) - sandAt(x, z - d)) / (2 * d), l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l]; };
    b.surface(n, 14, (u, v) => { const a = u * Math.PI * 2, [x0, z0] = rim[Math.round(u * n)], [x1, z1] = ringAt(SPEEDWAY, a, 1.12), t = 1 - v, x = x1 + (x0 - x1) * t, z = z1 + (z0 - z1) * t; return { p: [x, t > .999 ? -.10 : sandAt(x, z), z], n: tilt(x, z), c: '#ecd09a' }; }, { fx: FX.SAND });
  }

  /** The road out of the garage: level over the sand, a stone arch over the sea. */
  private bridge(b: MeshBatch): void {
    const { z, half, w0, w1, x0, x1 } = BRIDGE, a = 20.2, e = YARD.x0 + .02, n = 70, at = (u: number) => a + (e - a) * u, ease = (x: number, p: number, q: number) => { const k = Math.min(1, Math.max(0, (x - p) / (q - p))); return k * k * (3 - 2 * k); }, wide = (x: number) => 1.95 + (half - 1.95) * ease(x, 20.4, 25.5), slope = (x: number) => (deckAt(x + .1) - deckAt(x - .1)) / .2, C = { fx: FX.ROAD };
    const strip = (p: number, q: number, c: string, y = .014) => b.surface(n, 1, (u, v) => { const x = at(u), s = slope(x), l = Math.hypot(1, s), w = wide(x), k = v ? q : p; return { p: [x, deckAt(x) + y, z + (Math.abs(k) >= 1 ? k * w : k * (w - .32 * ease(x, 20.6, 24)))], n: [-s / l, 1 / l, 0], c }; }, C);
    strip(-1, -.9999, WHITE); strip(.9999, 1, WHITE); strip(-.9999, .9999, ASPHALT); b.box(1.6, .02, 3.9, 19.9, -.004, z, { c: ASPHALT, fx: FX.ROAD, ink: 'none' });
    for (let x = 23; x < e - 1.4; x += 3) { const y = (deckAt(x) + deckAt(x + 1.4)) / 2; b.at(x + .7, y + .022, z, 0, () => b.box(1.4, .006, .14, 0, 0, 0, { c: '#ffe2a0', ink: 'none' }), 0, Math.atan(slope(x + .7))); }
    for (const s of [-1, 1]) for (const [p, q] of [[22, w0 + 1.4], [w1 - 1.4, 55]]) b.surface(16, 3, (u, v) => { const x = p + (q - p) * u; return { p: [x, deckAt(x) - v * 3 * .55, z + s * (half + v * 3)], n: [0, .876, s * .48], c: '#ecd09a' }; }, { fx: FX.SAND });
    // walls and the arches below them
    const wall = STONE, y = (x: number) => deckAt(x);
    for (const s of [-1, 1]) {
      const zi = z + s * half, zo = z + s * (half + .34), m = 36, X = (u: number) => w0 + (w1 - w0) * u; b.surface(m, 1, (u, v) => ({ p: [X(u), y(X(u)) + v * .62, zi], n: [0, 0, -s], c: '#dccfae' }), { fx: FX.PAVING }); b.surface(m, 1, (u, v) => ({ p: [X(u), y(X(u)) + .62, v ? zo : zi], n: [0, 1, 0], c: '#e6dabb' }), {});
      const under = (x: number) => { const k = (x - x0) / (x1 - x0), p = (k * 3) % 1; return k < .07 || k > .93 ? -2.4 : Math.min(y(x) - .28, -1.5 + 2.35 * Math.sqrt(Math.max(0, 1 - ((p - .5) / .42) ** 2))); };
      b.surface(110, 2, (u, v) => { const x = X(u), t = y(x) + .62; return { p: [x, v === 0 ? under(x) : v < 1 ? y(x) - .1 : t, zo], n: [0, 0, s], c: v ? wall : '#b3a585' }; }, { fx: FX.PAVING }); b.polyline(Array.from({ length: 23 }, (_, i) => [X(i / 22), y(X(i / 22)) + .62, zo])); b.polyline(Array.from({ length: 23 }, (_, i) => [X(i / 22), y(X(i / 22)) + .62, zi]), false, true); b.polyline(Array.from({ length: 111 }, (_, i) => [X(i / 110), under(X(i / 110)), zo + s * .01]), false, true);
      for (const x of [w0, (w0 + w1) / 2, w1]) { b.box(.56, 1.0, .56, x, y(x) - .1, z + s * (half + .17), { c: '#d8caa6', top: '#e9dfc4' }); b.cyl(.05, .05, .5, x, y(x) + .9, z + s * (half + .17), hull(BLACK), 6); b.box(.24, .28, .24, x, y(x) + 1.38, z + s * (half + .17), { c: '#ffe2a0', glow: .85, lamp: NIGHT + 2 }); b.box(.32, .06, .32, x, y(x) + 1.66, z + s * (half + .17), { c: BLACK }); }
      for (let k = 0; k < 3; k++) b.surface(8, 1, (u, v) => { const q = (u - .5) * .84, x = x0 + (x1 - x0) * (k + .5 + q) / 3; return { p: [x, Math.min(y(x) - .28, -1.5 + 2.35 * Math.sqrt(Math.max(0, 1 - (q / .42) ** 2))), z + (v ? 1 : -1) * (half + .3)], n: [0, -1, 0], c: '#a89b7e' }; }, {});
      this.house.collisions.addRect(w0 - .28, Math.min(zi, zo), w1 + .28, Math.max(zi, zo));
    }
  }

  private road(b: MeshBatch): void {
    const T = TRACK, n = SAMPLES / 2, P = (i: number, side: number, y: number) => { const k = (i * 2) % SAMPLES; return [T.x[k] + T.dz[k] * side, y, T.z[k] - T.dx[k] * side]; }, up = [0, 1, 0];
    // across: white edge lines, and rubber laid down on the line the cars take through each bend
    const line = new Float32Array(SAMPLES); for (let i = 0; i < SAMPLES; i++) { let s = 0; for (let o = -14; o <= 14; o++) s += T.bend[(i + o + SAMPLES) % SAMPLES]; line[i] = Math.max(-1, Math.min(1, s / 29 * 16)) * (HALF - 1.7); }
    const cross = [-HALF, -HALF + .22, -HALF + .2201, -3, -1.9, -.9, 0, .9, 1.9, 3, HALF - .2201, HALF - .22, HALF], mix = (t: number) => t > .66 ? '#5a5560' : t > .33 ? '#635e68' : ASPHALT;
    b.surface(n, cross.length - 1, (u, v) => { const i = Math.round(u * n), s = cross[Math.round(v * (cross.length - 1))], edge = Math.abs(s) > HALF - .2201 && Math.abs(s) >= HALF - .22; return { p: P(i, s, .016), n: up, c: edge ? WHITE : mix(1 - Math.abs(s - line[(i * 2) % SAMPLES]) / 1.7) }; }, { fx: FX.ROAD });
    // kerbs on the inside of a bend, and on the outside where it ends
    const curb = (from: number, to: number, side: number) => { for (let i = from; i < to; i++) { const c = i % 2 ? RED : WHITE, s0 = side * HALF, s1 = side * (HALF + .8), a = P(i, s0, .018), d = P(i + 1, s0, .018), e = P(i, s1, .075), f = P(i + 1, s1, .075), g = P(i, s1 + side * .1, -.04), h = P(i + 1, s1 + side * .1, -.04); b.surface(1, 2, (u, v) => ({ p: v === 0 ? (u ? d : a) : v < 1 ? (u ? f : e) : (u ? h : g), n: up, c }), {}); if (i === from) b.polyline([a, e], false, true); b.polyline([e, f], false, true); } };
    for (const side of [-1, 1]) { let from = -1; for (let i = 0; i <= n; i++) { const k = (i * 2) % SAMPLES, in_ = T.bend[k] * side > .035, out = T.bend[(k + SAMPLES - 14) % SAMPLES] * side < -.055 && T.bend[(k + 6) % SAMPLES] * side > -.075, on = i < n && (in_ || out); if (on && from < 0) from = i; if (!on && from >= 0) { if (i - from > 3) curb(from, i, side); from = -1; } } }
    // the finishing line and the starting places
    for (let j = 0; j < 2; j++) for (let i = 0; i < 14; i++) { const p = placeAt(0, -HALF + .25 + (i + .5) * (2 * HALF - .5) / 14); b.at(p.x, .026, p.z, p.yaw, () => b.box((2 * HALF - .5) / 14, .004, .62, 0, 0, (j - .5) * .62, { c: (i + j) % 2 ? BLACK : WHITE, ink: 'none' })); }
    for (let i = 0; i < 8; i++) { const p = gridSpot(i); b.at(p.x, .026, p.z, p.yaw, () => { b.box(2.7, .004, .16, 0, 0, 2.75, { c: WHITE, ink: 'none' }); for (const s of [-1, 1]) b.box(.14, .004, 1.0, s * 1.35, 0, 2.3, { c: WHITE, ink: 'none' }); }); }
    b.slab(YARD.x0, YARD.z0, YARD.x1, YARD.z1, .004, { c: '#b9ae9c', fx: FX.CONCRETE, seg: 3 });
  }

  /** Two halls full of cars, with the road running through between them. */
  private showroom(b: MeshBatch, uv: Record<string, UV>): void {
    const { x0, x1, wings } = HALL, col = this.house.collisions, eave = 3.35, ridge = 5.5, xm = (x0 + x1) / 2, over = .9;
    for (const [wi, w] of wings.entries()) {
      const { z0, z1, posts } = w, bays = posts.length - 1, zc = (z0 + z1) / 2, l = z1 - z0; b.slab(x0, z0, x1, z1, .05, { c: '#e9d9b6', fx: FX.TILES, seg: 2 }); b.box(x1 - x0 + .16, .05, l + .16, xm, -.03, zc, { c: '#b98a5c', ink: 'thin' });
      // back wall with a wide window to the sea in every bay
      const y0 = .75, y1 = 2.55; b.box(.16, y0, l, x0, 0, zc, { c: WALL, ink: 'none' }); b.box(.16, eave - y1, l, x0, y1, zc, { c: WALL, ink: 'none', bottom: true });
      for (let i = 0; i <= bays; i++) { const z = posts[i], step = (posts[i + 1] ?? z) - z; b.box(.34, eave, .34, x0, 0, z, grain(WOOD)); b.box(.30, eave, .30, x1, 0, z, grain(WOOD)); b.box(.46, .22, .46, x1, 0, z, { c: STONE }); col.add(x1, z, .34, .34); if (i < bays) { const c = z + step / 2; b.box(.1, .08, step, x0, y0, c, grain(DARK, { ink: 'thin' })); b.box(.08, y1 - y0, .06, x0, y0, c, grain(DARK, { ink: 'thin' })); for (const s of [-1, 1]) b.bar([[x1, eave - .75, z + (s > 0 ? 0 : step)], [x1, eave - .06, z + (s > 0 ? .7 : step - .7)]], .06, grain(WOOD, { ink: 'hull' }), 5); } }
      const end = wi ? z1 : z0; b.box(x1 - x0, eave, .16, xm, 0, end, { c: WALL }); col.addRect(x0, end - .1, x1, end + .1); col.addRect(x0 - .1, z0, x0 + .1, z1);
      this.house.farBlocks.push({ x0: x0 - over, y0: eave - .1, z0: z0 - .6, x1: x1 + over, y1: ridge, z1: z1 + .6, on: true, wall: false }, { x0: x0 - .1, y0: 0, z0, x1: x0 + .1, y1: eave, z1, on: true, wall: false }, { x0, y0: 0, z0: end - .1, x1, y1: eave, z1: end + .1, on: true, wall: false });
    }
    // a board beside every car
    BAYS.forEach((p, i) => { const z = p.z - 1.42, x = x1 - .35; b.at(x, 0, z, Math.PI / 2, () => { b.cyl(.16, .15, .04, 0, .03, 0, hull(BLACK), 10); b.bar([[0, .05, 0], [0, .92, 0]], .025, hull(BLACK), 5); b.at(0, .98, .02, 0, () => { b.box(.90, .30, .04, 0, -.03, 0, grain(DARK, { bottom: true })); b.decal(.84, .245, 0, .12, .024, uv['car' + i], .12); }, -.5); }); Object.assign(col.add(x, z, .3, .5), { top: 1.1 }); });
    // and a low slanted plate in front of every motorbike, which he rides out over
    STALLS.forEach((p, i) => b.at(x1 - .62, .035, p.z, Math.PI / 2, () => { b.box(1.0, .30, .03, 0, 0, 0, grain(DARK, { bottom: true })); b.decal(.94, .262, 0, .15, .018, uv['car' + (BAYS.length + i)], .12); }, -1.18));
    // the gate over the road
    const zg = BRIDGE.z, xg = x0 + .4; for (const s of [-1, 1]) { const z = zg + s * 3.32; b.box(.5, 5.0, .34, xg, 0, z, grain(WOOD)); b.box(.7, .4, .5, xg, 0, z, { c: STONE }); col.add(xg, z, .5, .34); }
  }

  /** Built last, so that the dollhouse view can leave them out and look into the halls. */
  private roofs(b: MeshBatch, uv: Record<string, UV>): void {
    const { x0, x1, wings } = HALL, eave = 3.35, ridge = 5.5, xm = (x0 + x1) / 2, over = .9, zg = BRIDGE.z, xg = x0 + .4; b.begin('roofs');
    for (const { z0, z1, posts } of wings) {
      const zc = (z0 + z1) / 2, l = z1 - z0, bays = posts.length - 1;
      b.box(.34, .34, l + .5, x1, eave - .06, zc, grain(DARK, { bottom: true })); b.box(.34, .30, l + .5, x0, eave - .06, zc, grain(DARK, { bottom: true }));
      for (const s of [-1, 1]) { const xe = s > 0 ? x1 + over : x0 - over, ye = eave - .1, h = ridge - ye, r = Math.hypot(xe - xm, h), nx = s * h / r, ny = Math.abs(xe - xm) / r; b.surface(Math.round(l / 1.6), 4, (u, v) => ({ p: [xe + (xm - xe) * v, ye + h * v + .10, z0 - .7 + (l + 1.4) * u], n: [nx, ny, 0], c: '#c9593c' }), { fx: FX.SHINGLE }); b.surface(Math.round(l / 1.6), 2, (u, v) => ({ p: [xe + (xm - xe) * v, ye + h * v, z0 - .7 + (l + 1.4) * u], n: [-nx, -ny, 0], c: '#c99a63' }), { fx: FX.PLANKS }); b.at(xe, ye - .02, zc, 0, () => b.box(.1, .2, l + 1.4, 0, 0, 0, { c: '#a9442c', bottom: true })); }
      b.bar([[xm, ridge + .14, z0 - .8], [xm, ridge + .14, z1 + .8]], .16, hull('#a9442c'), 8); for (const z of [z0 - .7, z1 + .7]) b.polyline([[x0 - over, eave, z], [xm, ridge + .1, z], [x1 + over, eave, z]]); for (const [z, s] of [[z0, -1], [z1, 1]]) b.extrude([[x0, eave], [x1, eave], [xm, ridge - .05]], .14, 0, 0, z, { c: CREAM, ink: s ? 'thin' : 'none' });
      for (let i = 1; i < bays; i++) { const z = posts[i]; b.box(x1 - x0, .2, .16, xm, eave - .02, z, grain(WOOD, { ink: 'thin', bottom: true })); }
      for (let i = 0; i < bays; i++) { const z = (posts[i] + posts[i + 1]) / 2; for (const x of [xm - 1.6, xm + 1.6]) { b.bar([[x, eave + .9, z], [x, eave - .15, z]], .015, { c: BLACK, ink: 'none' }, 4); b.lathe([[.34, 0], [.30, .05], [.08, .22], [0, .24]], x, eave - .40, z, hull(TEAL), 12); b.ball(.12, .10, .12, x, eave - .38, z, { c: '#ffe2a0', glow: .9, ink: 'none', lamp: NIGHT + 1 }, 0, 6); } }
      b.at(x1 + over + .06, eave + .02, zc, Math.PI / 2, () => { b.box(6.7, .86, .1, 0, 0, 0, grain(DARK)); b.decal(6.5, .70, 0, .43, .056, uv.showroom, .15); });
    }
    b.box(.55, 1.1, 7.5, xg, 4.55, zg, grain(DARK, { bottom: true })); for (const s of [-1, 1]) b.at(xg + s * .29, 5.1, zg, s * Math.PI / 2, () => b.decal(7.2, .80, 0, 0, 0, uv.speedway, .2)); for (const s of [-1, 1]) b.surface(6, 1, (u, v) => ({ p: [xg + s * (v ? 0 : .8), v ? 6.1 : 5.62, zg - 4.1 + 8.2 * u], n: [s * .5, .86, 0], c: '#c9593c' }), { fx: FX.SHINGLE }); b.polyline([[xg - .8, 5.62, zg - 4.1], [xg, 6.1, zg - 4.1], [xg + .8, 5.62, zg - 4.1]]); b.polyline([[xg - .8, 5.62, zg + 4.1], [xg, 6.1, zg + 4.1], [xg + .8, 5.62, zg + 4.1]]); for (const s of [-1, 1]) b.edge(xg + s * .8, 5.62, zg - 4.1, xg + s * .8, 5.62, zg + 4.1); b.edge(xg, 6.1, zg - 4.1, xg, 6.1, zg + 4.1);
  }

  /** Everything round the track. */
  private furniture(b: MeshBatch, uv: Record<string, UV>): void {
    const col = this.house.collisions, on = (at: number, side: number, fn: () => void, turn = 0) => { const p = placeAt(at, side); b.at(p.x, 0, p.z, p.yaw + turn, fn); return p; };
    // the start gantry: whoever stands on the grid sees five red lights go on, and then out
    on(0, 0, () => { const w = HALF + 1.5; for (const s of [-1, 1]) { for (const d of [-.3, .3]) b.box(.12, 5.4, .12, s * w, 0, d, { c: '#e8e2d4' }); for (let y = .5; y < 5; y += .9) { b.bar([[s * w, y, -.3], [s * w, y + .9, .3]], .03, { c: '#e8e2d4', ink: 'none' }, 4); } b.box(.7, .3, 1.1, s * w, 0, 0, { c: STONE }); }
      b.box(2 * w + .5, 1.05, .5, 0, 5.0, 0, { c: BLACK, bottom: true }); b.decal(2 * w, .9, 0, 5.52, .256, uv.finish, .25); b.at(0, 0, 0, Math.PI, () => { b.decal(2 * w, .9, 0, 5.52, .256, uv.finish, .25); b.box(3.7, .72, .16, 0, 4.22, .1, { c: BLACK, bottom: true }); for (let i = 0; i < 5; i++) { const x = (i - 2) * .70; b.ball(.25, .25, .06, x, 4.58, .2, { c: '#ff3b2a', glow: 1, ink: 'none', lamp: START + i + 1 }, 0, 9); } b.box(3.7, .12, .14, 0, 4.06, .1, { c: '#5dff7a', glow: 1, lamp: GREEN + 1, bottom: true }); }); });
    for (const s of [-1, 1]) { const p = placeAt(0, s * (HALF + 1.5)); col.add(p.x, p.z, .7, 1.0); }
    // the stand, on the inside of the first straight
    { const z0 = -4, z1 = 18, x = 86.6, l = z1 - z0, zc = (z0 + z1) / 2; b.at(x, 0, zc, -Math.PI / 2, () => { for (let i = 0; i < 4; i++) b.box(l, .45 + i * .45, .95, 0, 0, -i * .95, { c: '#d8c9a4', top: ['#d1503a', '#f3e3c3', '#3f8f8c', '#f2b93f'][i], seg: 4 }); for (const s of [-1, 0, 1]) b.bar([[s * l * .46, 1.8, -3.2], [s * l * .46, 4.4, -3.2]], .07, hull(BLACK), 6); for (let k = 0; k < 11; k++) { const w = l / 11, q = -l / 2 + w * (k + .5); b.surface(1, 4, (u, v) => ({ p: [q + (u - .5) * w, 4.4 + .25 * Math.sin(v * 2.6) - v * .25, -3.8 + v * 4.4], n: [0, .97, .22], c: k % 2 ? WHITE : RED }), {}); } b.polyline([[-l / 2, 4.4, -3.8], [l / 2, 4.4, -3.8], [l / 2, 4.28, .6], [-l / 2, 4.28, .6]], true);
      const r = seeded(11), look = ['#d1503a', '#3f8f8c', '#f2b93f', '#6d58b0', '#5b86b8', '#e8896a', '#7f9a4a']; for (let i = 0; i < 4; i++) for (let k = 0; k < 13; k++) { if (r() < .42) continue; const u = -l / 2 + 1 + k * (l - 2) / 12 + (r() - .5) * .5, y = .45 + i * .45, z = -i * .95 - .1, c = look[Math.floor(r() * 7)]; b.lathe([[.21, 0], [.23, .2], [.15, .52], [.07, .60]], u, y, z, hull(c), 8); b.ball(.155, .16, .155, u, y + .74, z, hull('#f3c49a'), 0, 6); b.ball(.17, .13, .17, u, y + .81, z - .02, { c: ['#4a2f1f', '#25222b', '#c98a3a'][Math.floor(r() * 3)], ink: 'none' }, 0, 6); } });
      for (let i = 0; i < 4; i++) Object.assign(col.addRect(x + i * .95 - .47, z0, x + i * .95 + .47, z1), { top: .45 + i * .45, flat: true }); }
    // tyres where the bends are sharpest, and arrows behind them
    { let last = -99; const T = TRACK; for (let i = 0; i < SAMPLES; i += 2) { const k = T.bend[i]; if (Math.abs(k) < .072 || i - last < 5) continue; const s = -Math.sign(k), p = placeAt(i / SAMPLES, s * (HALF + 3.1)); if (farShore(p.x, p.z) < RIM - .5 || Math.abs(trackAt(p.x, p.z).side) < HALF + 1.6) continue; last = i; b.at(p.x, 0, p.z, p.yaw, () => { for (const z of [-1.05, -.35, .35, 1.05]) for (let y = 0; y < 3; y++) b.lathe([[.18, 0], [.33, .02], [.36, .13], [.33, .24], [.18, .26]], 0, y * .26, z, { c: (y + Math.round(z + 2)) % 3 ? BLACK : WHITE, ink: 'hull' }, 10); }); col.add(p.x, p.z, .9 + 2.0 * Math.abs(Math.sin(p.yaw)), .9 + 2.0 * Math.abs(Math.cos(p.yaw)));
      if ((i / 2) % 3 === 0) { const q = placeAt(i / SAMPLES, s * (HALF + 4.2)); if (farShore(q.x, q.z) > 2) b.at(q.x, 0, q.z, q.yaw + Math.PI, () => { for (const x of [-.6, .6]) b.bar([[x, 0, 0], [x, 1.5, 0]], .04, { c: BLACK, ink: 'none' }, 5); b.box(1.7, 1.0, .06, 0, .9, 0, { c: DARK, bottom: true }); const u = uv.arrow; for (const x of [-.4, .4]) b.decal(.74, .92, x, 1.4, .034, s > 0 ? u : [u[2], u[1], u[0], u[3]], .1); }); } } }
    // boards along the straights
    ([[.055, 1], [.085, 1], [.115, 1], [.70, -1], [.735, -1], [.77, -1], [.805, -1], [.33, 1], [.36, 1]] as [number, number][]).forEach(([at, s], i) => { const p = on(at, s * (HALF + 2.2), () => { b.box(3.4, .95, .1, 0, 0, 0, { c: DARK }); for (const r of [0, Math.PI]) b.at(0, .49, 0, r, () => b.decal(3.3, .88, 0, 0, .056, uv['ad' + (i % 4 + 1)], .08)); }, Math.PI / 2); Object.assign(col.add(p.x, p.z, .3 + 3.1 * Math.abs(Math.sin(p.yaw)), .3 + 3.1 * Math.abs(Math.cos(p.yaw))), { top: .95 }); });
    // floodlights
    for (const [x, z] of this.lamps) { b.cyl(.14, .10, .3, x, 0, z, hull(BLACK), 8); const t = trackAt(x, z), p = placeAt(t.at), dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; b.bar([[x, .2, z], [x, 4.6, z], [x + ux * .5, 5.2, z + uz * .5], [x + ux * 1.3, 5.3, z + uz * 1.3]], .06, hull('#4a4650'), 6); b.ball(.34, .12, .34, x + ux * 1.4, 5.25, z + uz * 1.4, { c: '#fff0c0', glow: .95, ink: 'hull', lamp: NIGHT + 2 }, 0, 7); col.add(x, z, .3, .3); }
    // flags
    for (let i = 0; i < 7; i++) { const z = 23 - i * 6.2, x = YARD.x1 + .5; if (Math.abs(z - BRIDGE.z) < 5.4) continue; b.bar([[x, 0, z], [x, 4.6, z]], .035, hull(WHITE), 5); b.surface(6, 2, (u, v) => ({ p: [x, 4.5 - v * .85 - .1 * Math.sin(u * 5), z - u * 1.4 + .0], n: [1, 0, 0], c: [RED, GOLD, TEAL, '#6d58b0'][i % 4] }), {}); b.polyline([[x, 4.5, z], [x, 4.42, z - .7], [x, 4.6, z - 1.4], [x, 3.75, z - 1.4], [x, 3.57, z - .7], [x, 3.65, z]], true, true); col.add(x, z, .12, .12); }
    // trees
    const clear = (x: number, z: number, r: number) => farShore(x, z) > RIM + r && Math.abs(trackAt(x, z).side) > HALF + 1.4 + r && !(x > YARD.x0 - r && x < YARD.x1 + r && z > YARD.z0 - r && z < YARD.z1 + r) && !(x > 84 - r && x < 91 + r && z > -5 - r && z < 19 + r) && col.free(x, z, r + .4);
    const tree = (x: number, z: number, s: number, c: string, t: string) => { if (onStrip(x, z, 2)) return; growTree(b, x, 0, z, s * 1.2, c, t, x * 3.1 + z, .25); col.add(x, z, .42 * s, .42 * s); };
    const r = seeded(23); let trees = 0; for (let q = 0; q < 900 && trees < 20; q++) { const x = 58 + r() * 106, z = -34 + r() * 78, s = .85 + r() * .55; if (!clear(x, z, 1.7) || this.stood.some(p => Math.hypot(p[0] - x, p[1] - z) < 7)) continue; this.stood.push([x, z]); trees++; const k = Math.floor(r() * 4); tree(x, z, s, ['#6f9a45', '#7f9f3e', '#5f8f4a', '#d98a3a'][k], ['#9dbf58', '#b0c564', '#8fb552', '#f0b455'][k]); }
    for (let q = 0, n = 0; q < 600 && n < 22; q++) { const x = 56 + r() * 110, z = -38 + r() * 86, s = .8 + r() * .6; if (!clear(x, z, .9) || this.stood.some(p => Math.hypot(p[0] - x, p[1] - z) < 3)) continue; this.stood.push([x, z]); n++; if (onStrip(x, z, 1.2)) continue; if (n % 4) growBush(b, x, 0, z, s * 1.15, LEAF, LEAF2, x + z * 2.3, n % 4 === 1 ? ['#f7b2bd', '#fff3d6', '#ef7f6a'][n % 3] : undefined); else for (const [dx, dz, k] of [[0, 0, .5], [.52, .16, .26], [-.40, .28, .16]]) rock(b, x + dx * s, k * .25 * s, z + dz * s, k * 1.2 * s, k * .85 * s, k * s, x + dx, { moss: .7 }); Object.assign(col.add(x, z, 1.0 * s, .7 * s), { top: .6 * s }); }
    ([[52.2, -7.5, 1.4], [51.6, 13.5, 1.9], [54, 34, 2.4], [97, 49, .2], [135, -36.5, 3.4], [163, 9, 1.5], [158, 43, .8]] as [number, number, number][]).forEach(([x, z, yaw], i) => { b.at(x, groundAt(x, z), z, yaw, () => palm(b, 4.2 + (i % 3) * .4, 1.0, i * 1.3)); col.add(x, z, .34, .34); });
  }
  private readonly stood: number[][] = []; /** where the signs are in their picture */ readonly signs: Record<string, UV>; /** the straight road in the sea, for speed */ readonly strip: Dragstrip;

  /** Tufts of grass and flowers beside the track. */
  private meadow(): THREE.InstancedBufferGeometry {
    const rnd = seeded(41), at: number[] = [], tint: number[] = [], greens = ['#86a848', '#9dbb55', '#79a045', '#b0c564'], blooms = ['#fff3d6', '#f7b2bd', '#ffd86b', '#ef7f6a', '#cdb7f5'];
    for (let i = 0, q = 0; i < 3400 && q < 30000; q++) { const x = SPEEDWAY.cx + (rnd() * 2 - 1) * SPEEDWAY.rx, z = SPEEDWAY.cz + (rnd() * 2 - 1) * SPEEDWAY.rz; if (farShore(x, z) < RIM + .2 || paved(x, z) && !onStrip(x, z) || Math.abs(trackAt(x, z).side) < HALF + 1.0 || !this.house.collisions.free(x, z, .02)) continue; const patch = Math.sin(x * .33) + Math.sin(z * .37 + 1.3) + Math.sin((x + z) * .19); if (patch < -.1 + rnd() * .8) continue; const flower = rnd() < .14, c = hex(flower ? blooms[Math.floor((Math.sin(x * .2) + Math.cos(z * .25) + 2 + rnd() * 1.2) * 1.05) % 5] : greens[Math.floor(rnd() * 4)]); if (onStrip(x, z, .3)) { rnd(); rnd(); i++; continue; } at.push(x, z, .19 + rnd() * .2, rnd()); tint.push(c[0], c[1], c[2], flower ? 1 : 0); i++; }
    const g = new THREE.InstancedBufferGeometry(), P: number[] = [], I: number[] = []; for (let i = 0; i < 5; i++) { const a = i * 1.257, r = .20 + .06 * (i % 2), h = .72 + .28 * ((i * 3) % 5) / 4, s = Math.sin(a), c = Math.cos(a), n = P.length / 3; P.push(s * .10 - c * .09, 0, c * .10 + s * .09, s * .10 + c * .09, 0, c * .10 - s * .09, s * r * 1.7, h, c * r * 1.7); I.push(n, n + 1, n + 2); } for (let i = 0; i < 5; i++) { const n = P.length / 3, a = i * 1.257, b = a + 1; P.push(0, 3.1, 0, Math.sin(a) * .26, 3.22, Math.cos(a) * .26, Math.sin(b) * .26, 3.22, Math.cos(b) * .26); I.push(n, n + 1, n + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 4)); g.instanceCount = at.length / 4; return g;
  }

  /* ================= every frame ================= */
  /** The start lights: how many red ones burn, and the green bar. */
  signal(red: number, green: boolean): void { for (let i = 0; i < 5; i++) this.lights[(START + i) * 4 + 3] = i < red ? 1 : 0; this.lights[GREEN * 4 + 3] = green ? 1 : 0; }
  setQuality(high: boolean): void { (this.grass.geometry as THREE.InstancedBufferGeometry).instanceCount = high ? this.tufts : Math.round(this.tufts * .35); }
  /** Rests while it is out of the picture; from the house only the shapes are drawn. */
  update(camera: THREE.PerspectiveCamera, outdoors: boolean, night: number): void {
    const c = camera.position; this.group.visible = outdoors && this.pyramid.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(this.ball); this.detail = c.x > 33 || c.y > 24 && c.x > 20; this.ahead.visible = this.detail; for (const o of this.near) o.visible = this.detail; if (c.x < 54 && camera.matrixWorldInverse.elements[2] > .5) this.grass.visible = this.boards.visible = false;   // on the bridge, looking home
    this.strip.update(camera, outdoors); const L = this.lights, k = .25 + .75 * night; L[NIGHT * 4 + 3] = 1; L[(NIGHT + 1) * 4 + 3] = night > .3 ? 1 : 0; for (const [i, s] of [[NIGHT, k], [NIGHT + 1, night]]) { L[i * 4] = 1.0 * s; L[i * 4 + 1] = .78 * s; L[i * 4 + 2] = .46 * s; }
  }
  dispose(): void { this.strip.dispose(); this.own.forEach(o => o.dispose()); this.group.removeFromParent(); }
}
