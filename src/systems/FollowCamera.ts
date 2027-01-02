import * as THREE from 'three';
import type { Block } from '../world/roof';
import { groundAt, WATER_Y } from '../world/layout';

/** Distance along a ray to the first solid block, each grown by r. Blocks the ray starts inside are ignored. */
export function sight(blocks: Block[], o: THREE.Vector3, d: THREE.Vector3, max: number, r = 0, wallsOnly = false): number {
  let best = max;
  for (const b of blocks) {
    if (!b.on || (wallsOnly && !b.wall)) continue; let t0 = 0, t1 = best, a = (b.x0 - r - o.x) / (d.x || 1e-9), c = (b.x1 + r - o.x) / (d.x || 1e-9); t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); if (t0 > t1) continue;
    a = (b.z0 - r - o.z) / (d.z || 1e-9); c = (b.z1 + r - o.z) / (d.z || 1e-9); t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); if (t0 > t1) continue;
    a = (b.y0 - r - o.y) / (d.y || 1e-9); c = (b.y1 + r - o.y) / (d.y || 1e-9); t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); if (t0 > t1 || t0 <= 0) continue; best = t0;
  }
  return best;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const EYE = 1.52, EYE_SEATED = 1.20, SHOULDER = .52, SKIN = .15;

/** The third-person camera: looks over his shoulder, is turned by the visitor, drifts back behind him as he walks, and never leaves the room through a wall. */
export class FollowCamera {
  /** 0 to 1: hangs well back, for something big to look at */ wide = 0; private open = 0;
  /** Direction from him to the camera, the same convention as the dollhouse camera. */
  yaw = 0; pitch = .15; blocks: Block[] = [];
  /** On the motorbike (0 to 1), and how fast it is going (0 to 1): the camera hangs further back and swings in behind. */ ride = 0; rush = 0;
  /** In a car (0 to 1): further back, lower, and firmly behind it. */ car = 0; private carK = 0;
  /** Seen through his eyes. The caller says where they are, and how the vehicle under him tips and leans. */ first = false; readonly eye = new THREE.Vector3(); readonly tip = { pitch: 0, roll: 0 }; private glance = 0; private readonly eyeAt = new THREE.Vector3(); private roll = 0;
  /** True when a wall has pushed the camera so close that he would fill the screen. */
  tooClose = false;
  private dist = 3.05; private far = 3.05; private side = SHOULDER; private eyeY = EYE; private turnTo: number | null = null; private rest = 9; private fast = 0; private portrait = false; private seen = false; private back = 0;
  /** where he was a frame ago */ private readonly was = new THREE.Vector3();
  private readonly at = new THREE.Vector3(); private readonly dir = new THREE.Vector3(); private readonly right = new THREE.Vector3(); private readonly pivot = new THREE.Vector3();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Mouse, finger or stick: radians. */
  look(dx: number, dy: number): void { if (this.first && this.ride > .5) this.glance = Math.max(-this.reach, Math.min(this.reach, this.glance - dx)); this.yaw = wrap(this.yaw - dx); this.pitch = Math.max(-.62, Math.min(1.12, this.pitch + dy)); this.rest = 0; this.turnTo = null; }
  /** how far to the side he is looking in the saddle or at the wheel, and how far his neck lets him: radians, + is left */ get aside(): number { return this.first && this.ride > .5 ? this.glance : 0; } reach = 1.6;
  zoomBy(f: number): void { this.far = Math.max(1.5, Math.min(6, this.far * f)); }
  /** Swing round until the camera is behind someone facing `facing`. */
  behind(facing: number, now = false, off = 0): void { const y = wrap(facing + Math.PI + off); this.glance = 0; if (now) { this.yaw = y; this.pitch = !this.first ? .15 : this.ride > .5 && !this.car ? .36 : .05; this.turnTo = null; } else this.turnTo = y; this.rest = 9; }
  snap(p: THREE.Vector3): void { this.seen = false; this.back = this.ride; this.at.copy(p); this.was.copy(p); }
  /** Trails something that moves, by the same distance at the same speed however long a frame takes. Chasing only the place it is at now, the gap would change with every uneven frame, and a fast car would jump to and fro. */
  private trail(k: 'x' | 'z', p: THREE.Vector3, rate: number, dt: number): void { const r = (Math.exp(rate / 60) - 1) * 60, q = r * dt, e = Math.exp(-q), step = p[k] - this.was[k]; this.at[k] = p[k] - (this.was[k] - this.at[k]) * e - step * (q > 1e-6 ? (1 - e) / q : 1); this.was[k] = p[k]; }

  fov(aspect: number): number { this.portrait = aspect < .8; if (this.first) return (this.portrait ? 80 : aspect < 1.2 ? 74 : 68) + (this.calm ? 0 : this.fast * 4 + this.rush * this.ride * 10); return (this.portrait ? 70 : aspect < 1.2 ? 64 : 58) + (this.calm ? 0 : this.fast * 5 + this.rush * this.ride * 13); }

  update(dt: number, p: THREE.Vector3, facing: number, speed: number, running: boolean, seated: number, locked: boolean, camera: THREE.PerspectiveCamera): void {
    if (this.first) { this.through(dt, p, facing, speed, running, camera); return; }
    const e = (k: number) => 1 - Math.exp(-k * dt); this.rest += dt; if (!this.seen) { this.seen = true; this.at.copy(p); this.was.copy(p); this.eyeY = seated > .5 ? EYE_SEATED : EYE; this.dist = this.far; }
    if (this.turnTo !== null) { const q = wrap(this.turnTo - this.yaw); this.yaw = wrap(this.yaw + q * e(4.2)); this.pitch += (.15 - this.pitch) * e(3); if (Math.abs(q) < .01) this.turnTo = null; }
    else if (this.ride > .5) { if (speed > .35 && this.rest > .75) { this.yaw = wrap(this.yaw + wrap(facing + Math.PI - this.yaw) * e(1.2 + (3 + 2.2 * this.car) * Math.min(1, speed / 3))); if (this.rest > 1.6) this.pitch += (.21 - this.pitch) * e(1.4); } }
    else if (!locked && speed > .4 && this.rest > .9) { const q = wrap(facing + Math.PI - this.yaw); this.yaw = wrap(this.yaw + q * e(1.7 * Math.abs(Math.sin(q)) * Math.min(1, speed))); if (this.rest > 2.5) this.pitch += (.15 - this.pitch) * e(.8); }   // no swing when he walks straight at the camera
    this.fast += ((running && speed > 2 ? 1 : 0) - this.fast) * e(3.5); const lag = this.calm ? 40 : 16 + 8 * this.rush * this.ride + 10 * this.car; this.carK += (this.car - this.carK) * e(4); this.trail('x', p, lag, dt); this.trail('z', p, lag, dt); this.at.y += (p.y - this.at.y) * e(this.calm ? 40 : 9); this.back += (this.ride - this.back) * e(4); this.open += (this.wide - this.open) * e(3); this.eyeY += ((EYE + (EYE_SEATED - EYE) * seated) - this.eyeY) * e(8);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch); this.dir.set(sy * cp, sp, cy * cp); this.right.set(cy, 0, -sy); this.pivot.set(this.at.x, this.eyeY + this.at.y * .8 + this.back * .06 + this.carK * .10, this.at.z);
    const wantSide = (this.portrait ? .16 : SHOULDER) * (seated > .5 ? .45 : 1) * (1 - .75 * this.back) * (1 - this.carK), room = Math.max(0, sight(this.blocks, this.pivot, this.right, wantSide + .1, SKIN) - .02); this.side += (Math.min(wantSide, room) - this.side) * (room < this.side ? 1 : e(5)); this.pivot.addScaledVector(this.right, this.side);
    let free = sight(this.blocks, this.pivot, this.dir, this.far + (this.portrait ? .95 : 0) + this.back * 1.0 + this.carK * 1.9 + this.open * 2.0, SKIN); if (sp < 0) free = Math.min(free, (this.pivot.y - this.at.y - .24) / -sp); this.dist += (free - this.dist) * (free < this.dist ? e(26) : e(4.5)); if (this.dist > free) this.dist = Math.max(free, this.dist - 9 * dt);   // in quickly, out gently
    const d = Math.min(this.dist, free + .10); this.tooClose = d < .62; camera.position.copy(this.pivot).addScaledVector(this.dir, d); camera.lookAt(this.right.copy(camera.position).sub(this.dir)); camera.position.y = Math.max(camera.position.y, Math.max(groundAt(camera.position.x, camera.position.z), WATER_Y + .12) + .22); const fov = this.fov(camera.aspect); if (Math.abs(camera.fov - fov) > .02) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
  }
  /** First person. On foot the visitor turns his head; in the saddle or at the wheel he looks ahead, and a glance to the side comes back by itself. */
  private through(dt: number, p: THREE.Vector3, facing: number, speed: number, running: boolean, camera: THREE.PerspectiveCamera): void {
    const e = (k: number) => 1 - Math.exp(-k * dt), riding = this.ride > .5; this.rest += dt; this.tooClose = false; this.fast += ((running && speed > 2 ? 1 : 0) - this.fast) * e(3.5); this.back = this.ride; this.carK = this.car; this.at.copy(p); this.was.copy(p); this.open = 0;
    if (riding) { if (this.rest > 1.1) { this.glance *= Math.exp(-3 * dt); this.pitch += ((this.car ? .06 : .36) - this.pitch) * e(1.6); } this.yaw = wrap(facing + Math.PI + this.glance); this.turnTo = null; }
    else if (this.turnTo !== null) { const q = wrap(this.turnTo - this.yaw); this.yaw = wrap(this.yaw + q * e(5)); this.pitch += (.05 - this.pitch) * e(4); if (Math.abs(q) < .01) this.turnTo = null; }
    const o = this.eyeAt, k = !this.seen || riding || this.calm && dt === 0 ? 1 : e(this.calm ? 6 : 13); this.seen = true; this.right.copy(this.eye).sub(p); o.lerp(this.right, k); this.roll += ((this.calm ? 0 : this.tip.roll) - this.roll) * e(12);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), tilt = this.pitch + (riding ? this.tip.pitch * Math.cos(this.glance) : 0), sp = Math.sin(tilt), cp = Math.cos(tilt); this.dir.set(sy * cp, sp, cy * cp); camera.position.copy(p).add(o); if (!riding) { camera.position.x -= sy * .05; camera.position.z -= cy * .05; }
    camera.position.y = Math.max(camera.position.y, WATER_Y + .16); this.pivot.copy(camera.position).sub(this.dir); camera.lookAt(this.pivot); camera.rotateZ(-this.roll); const fov = this.fov(camera.aspect); if (Math.abs(camera.fov - fov) > .02) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
  }
  get azimuth(): number { return this.yaw; }
}
