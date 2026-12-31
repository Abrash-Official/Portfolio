import * as THREE from 'three';
import type { Uniforms } from './Environment';
import { ISLAND, islandAt } from './layout';
import { SharkPod } from './sharkBody';
import { DROP_FRAG, DROP_VERT, WAKE_FRAG, WAKE_VERT } from './shaders';

interface Swimmer { x: number; z: number; yaw: number; v: number; way: number; /** how far out it keeps, on the scale of islandAt */ out: number; deep: number; dive: number; next: number; leap: number; wake: number; ring: number }
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), between = (a: number, b: number): number => a + Math.random() * (b - a);
const COUNT = 5, DROPS = 44, /** nearer than this and it would scrape its belly */ SHORE = 1.115, AIR = 1.34, LIFT = 6.4, FALL = 9.6;

/** The sharks round the island. They patrol with their fins out of the water, dive, and now and then leap. One of them is curious and comes to look at whoever stands at the edge. */
export class Sharks {
  readonly group = new THREE.Group(); onSplash: ((x: number, z: number, hard: number) => void) | null = null;
  private readonly pod: SharkPod; private readonly all: Swimmer[]; private readonly wakeAt: THREE.InstancedBufferAttribute; private readonly wakeK: THREE.InstancedBufferAttribute; private readonly drops: THREE.Points; private readonly dropU = { uAt: { value: new THREE.Vector3() }, uAge: { value: 9 }, uSize: { value: 40 }, uNight: { value: 0 } as THREE.IUniform }; private readonly own: { dispose(): void }[] = []; private readonly g = { x: 0, z: 0 };

  constructor(U: Uniforms, private readonly sea: number) {
    this.pod = new SharkPod(COUNT, { uKey: U.uKey, uKeyCol: U.uKeyCol, uShadeCol: U.uShadeCol, uHaze: U.uHaze, uNight: U.uNight, uInk: U.uInk, uUnitPx: U.uUnitPx, uInkPx: U.uInkPx, uSea: { value: sea } }, -.5); this.group.add(this.pod.group);
    this.all = Array.from({ length: COUNT }, (_, i) => { const a = [.55, 1.7, 2.9, 4.2, 5.4][i], out = [1.20, 1.17, 1.36, 1.24, 1.52][i], [x, z] = this.on(a, out), way = i % 2 ? 1 : -1; this.slope(x, z); this.pod.poses[i].size = [1.12, .92, 1.25, 1.0, 1.3][i]; return { x, z, yaw: Math.atan2(-this.g.z * way, this.g.x * way), v: 1.5, way, out, deep: .40, dive: 0, next: between(5, 16) + i * 4, leap: -1, wake: 1, ring: 9 }; });
    const list = () => new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage), wake = new THREE.InstancedBufferGeometry(); wake.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), 3)); wake.setIndex([0, 2, 1, 1, 2, 3]); wake.setAttribute('iAt', this.wakeAt = list()); wake.setAttribute('iK', this.wakeK = list()); wake.instanceCount = COUNT;
    const seeds = new Float32Array(DROPS * 4), zero = new Float32Array(DROPS * 3); for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random(); const drop = new THREE.BufferGeometry(); drop.setAttribute('position', new THREE.BufferAttribute(zero, 3)); drop.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4)); this.dropU.uNight = U.uNight;
    const mw = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNight: U.uNight }, vertexShader: WAKE_VERT, fragmentShader: WAKE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }), md = new THREE.ShaderMaterial({ uniforms: this.dropU, vertexShader: DROP_VERT, fragmentShader: DROP_FRAG, transparent: true, depthWrite: false }), m = new THREE.Mesh(wake, mw); this.drops = new THREE.Points(drop, md); this.own.push(wake, drop, mw, md); m.renderOrder = -.4; this.drops.renderOrder = -.3; this.drops.visible = false; for (const o of [m, this.drops]) { o.frustumCulled = false; this.group.add(o); }
    this.update(.016, 0, 0, false);
  }
  /** A point round the island in direction a, this far out. */
  private on(a: number, out: number): [number, number] { const s = Math.sin(a), c = Math.cos(a), r = Math.pow(Math.pow(Math.abs(s), ISLAND.pow) + Math.pow(Math.abs(c), ISLAND.pow), -1 / ISLAND.pow); return [ISLAND.cx + s * r * ISLAND.rx * out, ISLAND.cz + c * r * ISLAND.rz * out]; }
  /** Straight away from the island at this spot. */
  private slope(x: number, z: number): void { const e = islandAt(x, z), a = islandAt(x + .05, z) - e, b = islandAt(x, z + .05) - e, l = Math.hypot(a, b) || 1; this.g.x = a / l; this.g.z = b / l; }

  /** `him`: where the visitor is, and whether he is out in the garden. */
  update(dt: number, hx: number, hz: number, outside: boolean): void {
    const near = outside && islandAt(hx, hz) > .74; this.dropU.uAge.value += dt; this.drops.visible = this.dropU.uAge.value < 1.5;
    this.all.forEach((s, i) => {
      const p = this.pod.poses[i], e = islandAt(s.x, s.z); this.slope(s.x, s.z); const gx = this.g.x, gz = this.g.z; let dx = -gz * s.way + gx * clamp((s.out - e) * 7, -1.2, 1.2), dz = gx * s.way + gz * clamp((s.out - e) * 7, -1.2, 1.2), want = 1.45 + .25 * Math.sin(p.stroke * .05 + i);
      if (i === 0 && near) {   // round and round in front of him, as close as the rocks allow
        this.slope(hx, hz); const k = Math.max(0, 1.24 / islandAt(hx, hz) - 1), cx = hx + (hx - ISLAND.cx) * k, cz = hz + (hz - ISLAND.cz) * k, rx = s.x - cx, rz = s.z - cz, d = Math.hypot(rx, rz) || 1;
        if (d > 7) { const cross = (s.x - ISLAND.cx) * (cz - ISLAND.cz) - (s.z - ISLAND.cz) * (cx - ISLAND.cx); if (Math.abs(cross) > 30) s.way = cross > 0 ? 1 : -1; want = 5.6; dx = -gz * s.way + gx * clamp((1.2 - e) * 7, -1.2, 1.2); dz = gx * s.way + gz * clamp((1.2 - e) * 7, -1.2, 1.2); } else { const u = clamp((d - 2.1) * .8, -1, 1); dx = -rz / d * s.way - rx / d * u; dz = rx / d * s.way - rz / d * u; want = 1.9; }
      }
      for (const o of this.all) if (o !== s) { const x = s.x - o.x, z = s.z - o.z, d = Math.hypot(x, z); if (d < 3.4 && d > .01) { dx += x / d * (3.4 - d) * .5; dz += z / d * (3.4 - d) * .5; } }
      if (e < SHORE + .05) { const k = (SHORE + .05 - e) * 30; dx += gx * k; dz += gz * k; }
      const q = wrap(Math.atan2(dx, dz) - s.yaw), turn = s.leap >= 0 ? 0 : clamp(q * 1.6, -1, 1); s.yaw = wrap(s.yaw + turn * dt); s.v += clamp((s.leap >= 0 ? 4.4 : want) - s.v, -3.2 * dt, (s.leap >= 0 ? 9 : 3) * dt); s.x += Math.sin(s.yaw) * s.v * dt; s.z += Math.cos(s.yaw) * s.v * dt; const now = islandAt(s.x, s.z); if (now < SHORE) { const k = SHORE / now; s.x = ISLAND.cx + (s.x - ISLAND.cx) * k; s.z = ISLAND.cz + (s.z - ISLAND.cz) * k; }
      // up and down: cruising, a dive, or a leap clear of the water
      const m = p.size; s.next -= dt; s.ring += dt; if (s.next < 0 && s.leap < 0) { if (s.dive > 0) { s.dive = 0; s.next = between(9, 22); } else if (Math.random() < (near && i === 0 ? .7 : .42) && e > SHORE + .03 && Math.abs(q) < .5) { s.leap = 0; s.dive = 0; this.splash(s, .8); } else { s.dive = 1; s.next = between(3, 6); } }
      let y: number, pitch: number, rise = 0; if (s.leap >= 0) { const was = s.leap; s.leap += dt; const t = s.leap; y = this.sea - .55 * m + LIFT * t - FALL / 2 * t * t; rise = LIFT - FALL * t; pitch = -Math.atan2(rise, s.v) * .92; if (was < AIR && t >= AIR) this.splash(s, 1); if (t > AIR + .12) { s.leap = -1; s.deep = .9; s.dive = 1; s.next = between(2, 3.5); } }
      else { const to = (s.dive ? 1.35 : .40 + .05 * Math.sin(p.stroke * .16)) * m, was = s.deep; s.deep += (to - s.deep) * (1 - Math.exp(-1.3 * dt)); y = this.sea - s.deep; pitch = clamp((s.deep - was) / Math.max(dt, .001) * .45, -.5, .5); }
      p.x = s.x; p.y = y; p.z = s.z; p.yaw = s.yaw; p.pitch += (pitch - p.pitch) * (1 - Math.exp(-9 * dt)); p.bend += (-turn * .30 - p.bend) * (1 - Math.exp(-3 * dt)); p.roll += (-turn * .22 - p.roll) * (1 - Math.exp(-3 * dt)); p.stroke = (p.stroke + dt * (2.1 + s.v * 1.5)) % (Math.PI * 200);
      s.wake += ((s.leap < 0 && s.deep < .62 * m ? clamp(s.v / 1.6, .4, 1.3) : 0) - s.wake) * (1 - Math.exp(-4 * dt)); this.wakeAt.setXYZW(i, s.x, this.sea + .012 + i * .001, s.z, s.yaw); this.wakeK.setXYZW(i, s.wake, s.ring, m, 0);
    });
    this.wakeAt.needsUpdate = this.wakeK.needsUpdate = true; this.pod.sync();
  }
  private splash(s: Swimmer, hard: number): void { s.ring = 0; const f = hard < 1 ? .6 : 1.0; this.dropU.uAt.value.set(s.x + Math.sin(s.yaw) * f, this.sea, s.z + Math.cos(s.yaw) * f); this.dropU.uAge.value = 0; this.onSplash?.(s.x, s.z, hard); }
  /** Is one of them showing itself near him, on the part of the screen people look at? */
  spotted(camera: THREE.PerspectiveCamera, x: number, z: number, v: THREE.Vector3): boolean { return this.group.visible && this.all.some((s, i) => this.pod.poses[i].y > this.sea - .75 && Math.hypot(s.x - x, s.z - z) < 10 && (v.set(s.x, this.sea + .2, s.z).project(camera), Math.abs(v.x) < .85 && Math.abs(v.y) < .85 && v.z < 1)); }
  resize(h: number, dpr: number): void { this.dropU.uSize.value = h * dpr * .11; }
  dispose(): void { this.pod.dispose(); this.own.forEach(o => o.dispose()); this.group.removeFromParent(); }
}
