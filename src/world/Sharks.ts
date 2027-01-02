import * as THREE from 'three';
import type { Uniforms } from './Environment';
import { COAST, DANGER, SAFE, coastAt, ringAt, shoreAt } from './layout';
import { atStrip } from './circuit';
import { SharkPod } from './sharkBody';
import { attack, CATCH, CRASH, held } from './attack';
import type { Hold } from './attack';
import { DROP_FRAG, DROP_VERT, WAKE_FRAG, WAKE_VERT, noiseTable } from './shaders';

interface Swimmer { x: number; z: number; yaw: number; v: number; way: number; /** how far out it keeps, on the scale of coastAt */ out: number; deep: number; dive: number; next: number; leap: number; wake: number; ring: number }
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), between = (a: number, b: number): number => a + Math.random() * (b - a);
const COUNT = 5, DROPS = 44, /** they stay out in the deep, beyond this ring */ SHORE = 1.44, AIR = 1.34, LIFT = 6.4, FALL = 9.6;

/** The sharks round the island. They patrol with their fins out of the water, dive, and now and then leap. One of them is curious and comes to look at whoever stands at the edge. Whoever swims out to them is hunted. */
export class Sharks {
  readonly group = new THREE.Group(); onSplash: ((x: number, z: number, hard: number) => void) | null = null; /** they have noticed a swimmer, or lost interest */ onAlarm: ((on: boolean) => void) | null = null; /** one of them has got him */ onBite: (() => void) | null = null;
  /** The two that are after him, how long they have been circling, and how long the bite has lasted. */ private hunt: Swimmer[] = []; private circling = 0; private gripping = 0; private readonly from = { x: 0, y: 0, z: 0, yaw: 0, hx: 0, hz: 0, way: 0 }; private readonly jaws: Hold = { x: 0, y: 0, z: 0, q: new THREE.Quaternion() };
  /** Where the visitor looks from, so that the leap crosses his picture. */ view = 0; /** The one in its jaws, and how he lies there; null while it holds nobody. */ get hold(): Hold | null { return this.gripping >= CATCH ? held(this.pod.poses[this.all.indexOf(this.hunt[0])], this.jaws) : null; }
  private readonly wash = { x: 0, z: 0, ring: 9, k: 0 };
  private readonly pod: SharkPod; private readonly all: Swimmer[]; private readonly wakeAt: THREE.InstancedBufferAttribute; private readonly wakeK: THREE.InstancedBufferAttribute; private readonly drops: THREE.Points; private readonly dropU = { uAt: { value: new THREE.Vector3() }, uAge: { value: 9 }, uSize: { value: 40 }, uNight: { value: 0 } as THREE.IUniform }; private readonly own: { dispose(): void }[] = []; private readonly g = { x: 0, z: 0 };

  constructor(U: Uniforms, private readonly sea: number) {
    this.pod = new SharkPod(COUNT, { uKey: U.uKey, uKeyCol: U.uKeyCol, uShadeCol: U.uShadeCol, uHaze: U.uHaze, uNight: U.uNight, uInk: U.uInk, uUnitPx: U.uUnitPx, uInkPx: U.uInkPx, uSea: { value: sea } }, -.5); this.group.add(this.pod.group);
    this.all = Array.from({ length: COUNT }, (_, i) => { const a = [.55, 3.5, 2.9, 4.2, 5.4][i], out = [1.49, 1.53, 1.62, 1.57, 1.72][i], [x, z] = this.on(a, out), way = i % 2 ? 1 : -1; this.slope(x, z); this.pod.poses[i].size = [1.12, .92, 1.25, 1.0, 1.3][i]; return { x, z, yaw: Math.atan2(-this.g.z * way, this.g.x * way), v: 1.5, way, out, deep: .40, dive: 0, next: between(5, 16) + i * 4, leap: -1, wake: 1, ring: 9 }; });
    const list = () => new THREE.InstancedBufferAttribute(new Float32Array((COUNT + 1) * 4), 4).setUsage(THREE.DynamicDrawUsage), wake = new THREE.InstancedBufferGeometry(); wake.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), 3)); wake.setIndex([0, 2, 1, 1, 2, 3]); wake.setAttribute('iAt', this.wakeAt = list()); wake.setAttribute('iK', this.wakeK = list()); wake.instanceCount = COUNT + 1;   // the last one is the swimmer's own
    const seeds = new Float32Array(DROPS * 4), zero = new Float32Array(DROPS * 3); for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random(); const drop = new THREE.BufferGeometry(); drop.setAttribute('position', new THREE.BufferAttribute(zero, 3)); drop.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4)); this.dropU.uNight = U.uNight;
    const mw = new THREE.ShaderMaterial({ uniforms: { uLattice: noiseTable(), uTime: U.uTime, uNight: U.uNight }, vertexShader: WAKE_VERT, fragmentShader: WAKE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }), md = new THREE.ShaderMaterial({ uniforms: this.dropU, vertexShader: DROP_VERT, fragmentShader: DROP_FRAG, transparent: true, depthWrite: false }), m = new THREE.Mesh(wake, mw); this.drops = new THREE.Points(drop, md); this.own.push(wake, drop, mw, md); m.renderOrder = -.4; this.drops.renderOrder = -.3; this.drops.visible = false; for (const o of [m, this.drops]) { o.frustumCulled = false; this.group.add(o); }
    this.update(.016, 0, 0, false);
  }
  /** A point round the island in direction a, this far out. */
  private on(a: number, out: number): [number, number] { return ringAt(COAST, a, out); }
  /** Straight away from the island at this spot. */
  private slope(x: number, z: number): void { const e = coastAt(x, z), a = coastAt(x + .05, z) - e, b = coastAt(x, z + .05) - e, l = Math.hypot(a, b) || 1; this.g.x = a / l; this.g.z = b / l; }

  private slopeAt(x: number, z: number): number { this.slope(x, z); return this.g.z; }
  /** Rings on the water where a swimmer pulls. */
  ripple(x: number, z: number, hard: number): void { const w = this.wash; w.x = x; w.z = z; w.ring = .55 - .3 * hard; w.k = hard; }
  /** Is he being hunted, 0 to 1, by how close the nearest one is? */
  get threat(): number { return this.near; } private near = 0;
  /** They let go and swim off. */
  calmDown(): void { if (this.gripping) { const s = this.hunt[0], p = this.pod.poses[this.all.indexOf(s)], [x, z] = this.on(Math.atan2(s.z - COAST.cz, s.x - COAST.cx), 1.6); s.x = x; s.z = z; s.deep = 1.4; p.gape = p.bend = p.roll = p.pitch = 0; } for (const s of this.hunt) { s.dive = 1; s.next = 4; if (s.x > 38) { [s.x, s.z] = this.on(s.z < COAST.cz ? 2.3 : .85, s.out); s.deep = 1.4; } } this.hunt = []; this.circling = this.gripping = this.near = 0; }

  /** Where the visitor is, and whether he is out in the garden. `swims`: he is afloat, and can be caught. */
  update(dt: number, hx: number, hz: number, outside: boolean, swims = false): void {
    const far = -shoreAt(hx, hz), H = this.hunt; this.wash.ring += dt; if (this.gripping) this.gripping += dt; else if (swims && far > DANGER - 2.5 && !H.length) { this.hunt = [...this.all].sort((a, b) => Math.hypot(a.x - hx, a.z - hz) - Math.hypot(b.x - hx, b.z - hz)).slice(0, 2); this.circling = 0; this.onAlarm?.(true); } else if (H.length && (!swims || far < SAFE)) { this.calmDown(); this.onAlarm?.(false); }
    if (this.hunt.length) { const s = this.hunt[0]; this.near = Math.max(.05, 1 - Math.hypot(s.x - hx, s.z - hz) / 22); if (far > SAFE + 1) this.circling += dt; }
    const near = outside && hx < 27 && !atStrip(hx, hz) && coastAt(hx, hz) > .72; this.dropU.uAge.value += dt; this.drops.visible = this.dropU.uAge.value < 1.5;
    this.all.forEach((s, i) => {
      if (s.x > 34 && -this.slopeAt(s.x, s.z) * s.way > 0 && !this.hunt.includes(s)) s.way = -s.way;   // the bridge is in the way: back again
      const p = this.pod.poses[i], e = coastAt(s.x, s.z); this.slope(s.x, s.z); const gx = this.g.x, gz = this.g.z; let dx = -gz * s.way + gx * clamp((s.out - e) * 7, -1.2, 1.2), dz = gx * s.way + gz * clamp((s.out - e) * 7, -1.2, 1.2), want = 1.45 + .25 * Math.sin(p.stroke * .05 + i);
      if (i === 0 && near) {   // round and round in front of him, as close as the rocks allow
        this.slope(hx, hz); const k = Math.max(0, 1.52 / coastAt(hx, hz) - 1), cx = hx + (hx - COAST.cx) * k, cz = hz + (hz - COAST.cz) * k, rx = s.x - cx, rz = s.z - cz, d = Math.hypot(rx, rz) || 1;
        if (d > 7) { const cross = (s.x - COAST.cx) * (cz - COAST.cz) - (s.z - COAST.cz) * (cx - COAST.cx); if (Math.abs(cross) > 30) s.way = cross > 0 ? 1 : -1; want = 5.6; dx = -gz * s.way + gx * clamp((1.17 - e) * 7, -1.2, 1.2); dz = gx * s.way + gz * clamp((1.17 - e) * 7, -1.2, 1.2); } else { const u = clamp((d - 2.1) * .8, -1, 1); dx = -rz / d * s.way - rx / d * u; dz = rx / d * s.way - rz / d * u; want = 1.9; }
      }
      const prey = this.hunt.indexOf(s); if (prey === 0 && this.gripping) {   // the attack runs by itself
        const g = this.gripping, o = this.from, was = g - dt, cross = (q: number) => was < q && g >= q; attack(g, o.hx, o.hz, o.way, this.sea, o, p); s.x = p.x; s.z = p.z; s.yaw = p.yaw; s.ring += dt; if (cross(.55)) this.ripple(o.hx, o.hz, 1); if (cross(CATCH - .12) || cross(CATCH + .16) || cross(CRASH) || cross(CRASH + .3)) this.splash(s, 1, g < CRASH ? 0 : 1.0);
        this.wakeAt.setXYZW(i, g < CRASH ? o.hx : s.x, this.sea + .012 + i * .001, g < CRASH ? o.hz : s.z, s.yaw); this.wakeK.setXYZW(i, 0, s.ring, p.size, 0); return;
      }
      const bold = prey === 0 && (far > DANGER || this.circling > 9), hd = Math.hypot(hx - s.x, hz - s.z); if (prey >= 0) {   // round him first; whoever stays or goes on is attacked
        const rx = (s.x - hx) / (hd || 1), rz = (s.z - hz) / (hd || 1), keep = prey ? 5.5 : 4.2; s.dive = 0; if (s.leap < 0) s.next = 3; if (bold || hd > keep + 5) { dx = -rx * 9; dz = -rz * 9; want = bold && hd < 9 ? 6.6 : 5.6; } else { const u = clamp((hd - keep) * .8, -1, 1); dx = -rz * s.way * 1.6 - rx * u * 2; dz = rx * s.way * 1.6 - rz * u * 2; want = 3.2; }
        if (bold && !this.gripping && hd < 1.15 * p.size + .35) { this.gripping = .001; Object.assign(this.from, { x: s.x, y: p.y, z: s.z, yaw: s.yaw, hx, hz, way: this.view + Math.PI / 2 * (Math.sin(s.yaw - this.view) < 0 ? -1 : 1) }); this.onBite?.(); }
      }
      for (const o of this.all) if (o !== s) { const x = s.x - o.x, z = s.z - o.z, d = Math.hypot(x, z); if (d < 3.4 && d > .01) { dx += x / d * (3.4 - d) * .5; dz += z / d * (3.4 - d) * .5; } }
      if (prey < 0 && e < SHORE + .05) { const k = (SHORE + .05 - e) * 30; dx += gx * k; dz += gz * k; }
      const q = wrap(Math.atan2(dx, dz) - s.yaw), turn = s.leap >= 0 ? 0 : prey >= 0 ? clamp(q * 3, -2.4, 2.4) : clamp(q * 1.6, -1, 1); s.yaw = wrap(s.yaw + turn * dt); s.v += clamp((s.leap >= 0 ? 4.4 : want) - s.v, -3.2 * dt, (s.leap >= 0 ? 9 : 3) * dt); s.x += Math.sin(s.yaw) * s.v * dt; s.z += Math.cos(s.yaw) * s.v * dt; const now = coastAt(s.x, s.z); if (prey >= 0) { const o = this.g, d = SAFE - 2.5 + shoreAt(s.x, s.z, o); if (d > 0) { s.x += o.x * d; s.z += o.z * d; } } else if (now < SHORE - .02) s.out = Math.max(s.out, SHORE + .06); else if (now < SHORE) { const k = SHORE / now; s.x = COAST.cx + (s.x - COAST.cx) * k; s.z = COAST.cz + (s.z - COAST.cz) * k; }
      // up and down: cruising, a dive, or a leap clear of the water
      const m = p.size; s.next -= dt; s.ring += dt; if (s.next < 0 && s.leap < 0) { if (s.dive > 0) { s.dive = 0; s.next = between(9, 22); } else if (Math.random() < (near && i === 0 ? .7 : .42) && e > SHORE + .03 && Math.abs(q) < .5) { s.leap = 0; s.dive = 0; this.splash(s, .8); } else { s.dive = 1; s.next = between(3, 6); } }
      let y: number, pitch: number, rise = 0; if (s.leap >= 0) { const was = s.leap; s.leap += dt; const t = s.leap; y = this.sea - .55 * m + LIFT * t - FALL / 2 * t * t; rise = LIFT - FALL * t; pitch = -Math.atan2(rise, s.v) * .92; if (was < AIR && t >= AIR) this.splash(s, 1); if (t > AIR + .12) { s.leap = -1; s.deep = .9; s.dive = 1; s.next = between(2, 3.5); } }
      else { const to = (s.dive ? 1.35 : .40 + .05 * Math.sin(p.stroke * .16)) * m, was = s.deep; s.deep += (to - s.deep) * (1 - Math.exp(-1.3 * dt)); y = this.sea - s.deep; pitch = clamp((s.deep - was) / Math.max(dt, .001) * .45, -.5, .5); }
      p.x = s.x; p.y = y; p.z = s.z; p.yaw = s.yaw; p.pitch += (pitch - p.pitch) * (1 - Math.exp(-9 * dt)); p.bend += (-turn * .30 - p.bend) * (1 - Math.exp(-3 * dt)); p.roll += (-turn * .22 - p.roll) * (1 - Math.exp(-3 * dt)); p.stroke = (p.stroke + dt * (2.1 + s.v * 1.5)) % (Math.PI * 200);
      s.wake += ((s.leap < 0 && s.deep < .62 * m ? clamp(s.v / 1.6, .4, 1.3) : 0) - s.wake) * (1 - Math.exp(-4 * dt)); this.wakeAt.setXYZW(i, s.x, this.sea + .012 + i * .001, s.z, s.yaw); this.wakeK.setXYZW(i, s.wake, s.ring, m, 0);
    });
    { const w = this.wash; w.k *= Math.exp(-1.2 * dt); this.wakeAt.setXYZW(COUNT, w.x, this.sea + .010, w.z, 0); this.wakeK.setXYZW(COUNT, 0, w.ring, .62, 0); } this.wakeAt.needsUpdate = this.wakeK.needsUpdate = true; this.pod.sync();
  }
  private splash(s: Swimmer, hard: number, f = hard < 1 ? .6 : 1.0): void { s.ring = 0; this.dropU.uAt.value.set(s.x + Math.sin(s.yaw) * f, this.sea, s.z + Math.cos(s.yaw) * f); this.dropU.uAge.value = 0; this.onSplash?.(s.x, s.z, hard); }
  /** Is one of them showing itself near him, on the part of the screen people look at? */
  spotted(camera: THREE.PerspectiveCamera, x: number, z: number, v: THREE.Vector3): boolean { return this.group.visible && this.all.some((s, i) => this.pod.poses[i].y > this.sea - .75 && Math.hypot(s.x - x, s.z - z) < 26 && (v.set(s.x, this.sea + .2, s.z).project(camera), Math.abs(v.x) < .85 && Math.abs(v.y) < .85 && v.z < 1)); }
  private readonly pyramid = new THREE.Frustum(); private readonly m = new THREE.Matrix4(); private readonly ball = new THREE.Sphere(new THREE.Vector3(), 6);
  /** Nothing is drawn while none of them is in the picture and nearer than `far` metres. */
  cull(camera: THREE.PerspectiveCamera, on: boolean, far: number): void { this.pyramid.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const seen = (x: number, z: number) => (this.ball.center.set(x, this.sea, z), camera.position.distanceToSquared(this.ball.center) < far * far && this.pyramid.intersectsSphere(this.ball)); this.group.visible = on && (this.all.some(s => seen(s.x, s.z)) || this.wash.ring < 1.5 && seen(this.wash.x, this.wash.z)); }
  resize(h: number, dpr: number): void { this.dropU.uSize.value = h * dpr * .11; }
  dispose(): void { this.pod.dispose(); this.own.forEach(o => o.dispose()); this.group.removeFromParent(); }
}
