import * as THREE from 'three';
import { MeshBatch, FX, hex } from './MeshBatch';
import type { CollisionSystem } from './CollisionSystem';
import { DOME_FRAG, GRASS_FRAG, GRASS_VERT, MOTE_FRAG, MOTE_VERT, SKY_FRAG, SKY_VERT, WATER_FRAG, WATER_VERT } from './shaders';
import { Sharks } from './Sharks';
import { GATE, ISLAND, ROOM_IDS, ROOMS, islandAt } from './layout';

/** Sea level: just under the grassy lip, so the rock shelves down into the water. */
const WATER_Y = -.8;

export type Uniforms = Record<string, THREE.IUniform>;
export const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

/** The floating island itself: a grassy top, a soft lip and layered rock that fades into the haze below. */
export function buildIsland(b: MeshBatch): void {
  const edge = (a: number, k: number): [number, number] => { const s = Math.sin(a), c = Math.cos(a), r = Math.pow(Math.pow(Math.abs(s), ISLAND.pow) + Math.pow(Math.abs(c), ISLAND.pow), -1 / ISLAND.pow), w = 1 + .022 * Math.sin(a * 5 + 1) + .014 * Math.sin(a * 11); return [ISLAND.cx + s * r * w * ISLAND.rx * k, ISLAND.cz + c * r * w * ISLAND.rz * k]; };
  const ring = (n: number, rows: [number, number, string][], fx: number, ny: number) => b.surface(n, rows.length - 1, (u, v) => { const [k, y, c] = rows[Math.round(v * (rows.length - 1))], a = u * Math.PI * 2, [x, z] = edge(a, k), j = fx === FX.ROCK ? .45 * Math.sin(a * 17 + y) + .30 * Math.sin(a * 31 + y * 2) : 0, l = Math.hypot(x, z) || 1; return { p: [x + x / l * j, y, z + z / l * j], n: [x / l * (1 - ny), ny, z / l * (1 - ny)], c }; }, { fx }, false);
  ring(96, [[1.035, -.55, '#5f8a3c'], [1.03, -.25, '#7ba046'], [1.0, -.03, '#8fae4e'], [.90, -.012, '#93b252'], [.72, -.012, '#93b252'], [.52, -.012, '#93b252'], [.30, -.012, '#93b252'], [0, -.012, '#93b252']], FX.GRASS, 1);
  ring(96, [[.08, -13, '#8a6a5c'], [.34, -10.5, '#8a6a5c'], [.62, -7.2, '#94705a'], [.82, -4.2, '#a57c5e'], [.93, -2.2, '#b58a66'], [.99, -1.0, '#a8764e'], [1.035, -.52, '#8a5f3e']], FX.ROCK, .12);
}

/** A repeating cloud map, painted once on the CPU (a one-off shader for this took far longer to compile). Red: density, green: which side faces the sun, blue: stars. */
function cloudMap(n = 512): THREE.DataTexture {
  const hash = (x: number, y: number) => { const f = (v: number) => v - Math.floor(v); let a = f(x * .1031), b = f(y * .1031), c = f(x * .1031); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return f((a + b) * c); };
  const d = new Float32Array(n * n), out = new Uint8Array(n * n * 4);
  for (const [cells, amp, shift] of [[4, .23, 0], [8, .125, .13], [16, .075, .37], [32, .045, .71], [64, .025, .21]]) {   // soft value noise, one octave at a time
    const g = new Float32Array(cells * cells), ix = new Int32Array(n), fx = new Float32Array(n); for (let i = 0; i < g.length; i++) g[i] = hash(i % cells + cells, ((i / cells) | 0) + cells);
    for (let i = 0; i < n; i++) { const u = (i / n + shift) * cells, k = Math.floor(u), f = u - k; ix[i] = k % cells; fx[i] = f * f * (3 - 2 * f); }
    for (let y = 0, o = 0; y < n; y++) { const r0 = ix[y] * cells, r1 = (ix[y] + 1) % cells * cells, v = fx[y]; for (let x = 0; x < n; x++, o++) { const a = ix[x], b = (a + 1) % cells, u = fx[x]; d[o] += amp * ((g[r0 + a] * (1 - u) + g[r0 + b] * u) * (1 - v) + (g[r1 + a] * (1 - u) + g[r1 + b] * u) * v); } }
  }
  for (const [cells, amp] of [[7, .24], [15, .15], [31, .08]]) {   // round puffs: distance to the nearest scattered point
    const px = new Float32Array(cells * cells), py = new Float32Array(cells * cells); for (let i = 0; i < px.length; i++) { const cx = i % cells, cy = (i / cells) | 0; px[i] = .15 + .7 * hash(cx + cells, cy + cells); py[i] = .15 + .7 * hash(cx + cells + 31, cy + cells + 31); }
    for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) { const x0 = Math.ceil(cx * n / cells), x1 = Math.ceil((cx + 1) * n / cells), y0 = Math.ceil(cy * n / cells), y1 = Math.ceil((cy + 1) * n / cells), qx: number[] = [], qy: number[] = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (cy + j + cells) % cells * cells + (cx + i + cells) % cells; qx.push(cx + i + px[k]); qy.push(cy + j + py[k]); }
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const u = x * cells / n, v = y * cells / n; let m = 9; for (let k = 0; k < 9; k++) { const a = qx[k] - u, b = qy[k] - v, q = a * a + b * b; if (q < m) m = q; } d[y * n + x] += amp * (1 - Math.min(1, Math.sqrt(m))); } }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = y * n + x, e = d[((y + 11) % n) * n + (x + 5) % n]; out[o * 4] = d[o] * 255; out[o * 4 + 1] = Math.max(0, Math.min(255, (.5 + (d[o] - e) * 4) * 255)); out[o * 4 + 3] = 255; }
  const rnd = seeded(9); for (let k = 0; k < 330; k++) { const x = Math.floor(rnd() * n), y = Math.floor(rnd() * n), s = .35 + rnd() * .65; for (const [i, j, q] of [[0, 0, 1], [1, 0, .5], [-1, 0, .5], [0, 1, .5], [0, -1, .5]]) { const o = ((y + j + n) % n * n + (x + i + n) % n) * 4 + 2; out[o] = Math.max(out[o], 255 * s * q); } }
  const t = new THREE.DataTexture(out, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** Sky, wind-blown grass and drifting pollen or fireflies. */
export class Environment {
  readonly group = new THREE.Group(); private readonly own: { dispose(): void }[] = []; private readonly clouds: THREE.DataTexture; private readonly sky: THREE.ShaderMaterial; private readonly grass: THREE.Mesh; private readonly full: number; private readonly motes: THREE.Points; private readonly calm: boolean; private readonly skyMesh: THREE.Mesh; private dome: THREE.Mesh | null = null; private readonly quad: THREE.PlaneGeometry; private readonly ray = new THREE.Matrix3(); private readonly water: THREE.Mesh; readonly sharks: Sharks;

  constructor(private readonly U: Uniforms, col: CollisionSystem) {
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; const quad = this.quad = this.keep(new THREE.PlaneGeometry(2, 2));
    this.clouds = cloudMap();
    this.sky = this.keep(new THREE.ShaderMaterial({ uniforms: { uClouds: { value: this.clouds }, uTime: U.uTime, uNight: U.uNight, uPx: U.uPx, uAspect: { value: 1 }, uShift: { value: new THREE.Vector2() } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, depthWrite: false })); this.add(this.skyMesh = new THREE.Mesh(quad, this.sky), 10);

    const rnd = seeded(77), at: number[] = [], tint: number[] = [], greens = ['#86a848', '#9dbb55', '#79a045', '#b0c564'], blooms = ['#fff3d6', '#f7b2bd', '#ffd86b', '#ef7f6a', '#cdb7f5'];
    for (let i = 0, tries = 0; i < 3000 && tries < 20000; tries++) {
      const x = ISLAND.cx + (rnd() * 2 - 1) * ISLAND.rx, z = ISLAND.cz + (rnd() * 2 - 1) * ISLAND.rz, e = islandAt(x, z); if (e > .985) continue;
      if (ROOM_IDS.some(k => { const r = ROOMS[k]; return x > r.x0 - .16 && x < r.x1 + .16 && z > r.z0 - .16 && z < r.z1 + .16; })) continue;
      if (x > 13 && z > GATE.z0 - .4 && z < GATE.z1 + .4 && x < 19.3) continue; if (Math.abs(x - 2.6 - Math.sin((z - 9.15) * .98) * .3) < .62 && z > 8 && z < 14.2) continue; if (!col.free(x, z, .02) && e < .9) continue;
      const patch = Math.sin(x * .55) + Math.sin(z * .6 + 1.3) + Math.sin((x + z) * .31); if (patch < -.2 + rnd() * .9 && e < .92) continue;
      const flower = rnd() < .13, c = hex(flower ? blooms[Math.floor((Math.sin(x * .4) + Math.cos(z * .5) + 2 + rnd() * 1.2) * 1.05) % 5] : greens[Math.floor(rnd() * 4)]); at.push(x, z, .17 + rnd() * .17 + (e > .93 ? .06 : 0), rnd()); tint.push(c[0], c[1], c[2], flower ? 1 : 0); i++;
    }
    const g = this.keep(new THREE.InstancedBufferGeometry()), P: number[] = [], I: number[] = [];
    for (let i = 0; i < 5; i++) { const a = i * 1.257, r = .20 + .06 * (i % 2), h = .72 + .28 * ((i * 3) % 5) / 4, s = Math.sin(a), c = Math.cos(a), n = P.length / 3; P.push(s * .10 - c * .09, 0, c * .10 + s * .09, s * .10 + c * .09, 0, c * .10 - s * .09, s * r * 1.7, h, c * r * 1.7); I.push(n, n + 1, n + 2); }
    for (let i = 0; i < 5; i++) { const n = P.length / 3, a = i * 1.257, b = a + 1.0; P.push(0, 3.10, 0, Math.sin(a) * .26, 3.22, Math.cos(a) * .26, Math.sin(b) * .26, 3.22, Math.cos(b) * .26); I.push(n, n + 1, n + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 4)); this.full = g.instanceCount = at.length / 4;
    this.grass = new THREE.Mesh(g, this.keep(new THREE.ShaderMaterial({ uniforms: U, vertexShader: GRASS_VERT, fragmentShader: GRASS_FRAG, side: THREE.DoubleSide }))); this.add(this.grass, 1);

    const sea = this.keep(new THREE.CircleGeometry(150, 96)); sea.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(sea, this.keep(new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNight: U.uNight, uPx: U.uPx, uKey: U.uKey, uKeyCol: U.uKeyCol, uHaze: U.uHaze, uIsland: { value: new THREE.Vector4(ISLAND.cx, ISLAND.cz, ISLAND.rx, ISLAND.rz) } }, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, transparent: true, depthWrite: false })));
    this.water.position.set(ISLAND.cx, WATER_Y, ISLAND.cz); this.add(this.water, -1); this.sharks = new Sharks(U, WATER_Y); this.group.add(this.sharks.group);   // first of the see-through things, so glass and halos still draw over it

    const n = 150, mp = new Float32Array(n * 3), ms = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, k = Math.sqrt(rnd()); mp[i * 3] = ISLAND.cx + Math.sin(a) * k * 20; mp[i * 3 + 1] = .5 + rnd() * 3.2; mp[i * 3 + 2] = ISLAND.cz + Math.cos(a) * k * 16; for (let j = 0; j < 4; j++) ms[i * 4 + j] = rnd(); }
    const mg = this.keep(new THREE.BufferGeometry()); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aSeed', new THREE.BufferAttribute(ms, 4));
    this.motes = new THREE.Points(mg, this.keep(new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNight: U.uNight, uSize: { value: 1 } }, vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); this.add(this.motes, 21);
  }
  private keep<T extends { dispose(): void }>(o: T): T { this.own.push(o); return o; }
  private add(o: THREE.Object3D, order: number): void { o.frustumCulled = false; o.renderOrder = order; this.group.add(o); }

  setQuality(high: boolean): void { (this.grass.geometry as THREE.InstancedBufferGeometry).instanceCount = high ? this.full : Math.round(this.full * .4); this.motes.visible = high || !this.calm; }
  resize(w: number, h: number, dpr: number): void { this.sky.uniforms.uAspect.value = w / h; (this.motes.material as THREE.ShaderMaterial).uniforms.uSize.value = h * dpr * .085; this.sharks.resize(h, dpr); }
  /** A sky that surrounds the visitor, for the third-person camera; the painted backdrop otherwise. */
  setDome(on: boolean): void {
    if (on && !this.dome) { const U = this.U; this.dome = new THREE.Mesh(this.quad, this.keep(new THREE.ShaderMaterial({ uniforms: { uClouds: { value: this.clouds }, uTime: U.uTime, uNight: U.uNight, uPx: U.uPx, uKey: U.uKey, uRay: { value: this.ray } }, vertexShader: SKY_VERT, fragmentShader: DOME_FRAG, depthWrite: false }))); this.add(this.dome, 10); }
    if (this.dome) this.dome.visible = on; this.skyMesh.visible = !on;
  }
  /** Nothing in the garden needs drawing while it is out of sight. */
  setOutdoors(on: boolean): void { this.grass.visible = on; this.water.visible = this.sharks.group.visible = on; }
  update(camera: THREE.PerspectiveCamera): void {
    if (this.dome?.visible) { const e = camera.matrixWorld.elements, t = Math.tan(camera.fov * Math.PI / 360), a = t * camera.aspect; this.ray.set(e[0] * a, e[4] * t, -e[8], e[1] * a, e[5] * t, -e[9], e[2] * a, e[6] * t, -e[10]); return; }
    (this.sky.uniforms.uShift.value as THREE.Vector2).set(camera.position.x * .006, -camera.position.z * .004); }
  dispose(): void { this.sharks.dispose(); this.own.forEach(o => o.dispose()); this.clouds.dispose(); this.group.removeFromParent(); }
}
