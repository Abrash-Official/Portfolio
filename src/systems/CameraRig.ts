import * as THREE from 'three';
import { CAMERA_AZIMUTH, CAMERA_PITCH, ROOMS } from '../world/layout';
import type { RoomId } from '../world/layout';
import { FollowCamera } from './FollowCamera';

/** Close-ups: where the camera stands and what it looks at. */
const SHOTS: Record<string, { eye: [number, number, number]; look: [number, number, number] }> = {
  tv: { eye: [1.15, 2.35, 5.4], look: [-.05, 1.12, -1.6] },
  tvnear: { eye: [.55, 1.75, 1.9], look: [-.05, 1.22, -2.6] },
  desk: { eye: [-4.7, 2.55, -5.9], look: [-6.45, .98, -10.1] },
  gamer: { eye: [-7.6, 2.55, 2.9], look: [-12.1, .95, .95] },
};

/** The dollhouse camera: follows on soft springs, leans gently with the pointer, zooms, and moves in for close-ups. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(30, 1, .5, 640);
  azimuth = CAMERA_AZIMUTH; elevation = CAMERA_PITCH;
  /** The third-person camera, and whether it is in charge. */ readonly follow = new FollowCamera(); third = false;
  /** 0 to 1: the dollhouse camera draws back, to see where the motorbike is heading. */ wide = 0; private wideK = 0; private readonly ahead = { x: 0, z: 0, tx: 0, tz: 0 };
  private readonly eye = new THREE.Vector3(); private readonly look = new THREE.Vector3(); private readonly eyeV = new THREE.Vector3(); private readonly lookV = new THREE.Vector3(); private readonly eyeT = new THREE.Vector3(); private readonly lookT = new THREE.Vector3(); /** both targets a frame ago */ private readonly eyeP = new THREE.Vector3(); private readonly lookP = new THREE.Vector3();
  private zoom = 1; private zoomT = 1; private base = 16.5; private px = 0; private py = 0; private pxT = 0; private pyT = 0; private orbit = 0; private orbitT = 0; private shot: string | null = null; private intro = 0; private introLen = 0; private readonly from = new THREE.Vector3(); private readonly fromLook = new THREE.Vector3();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  resize(w: number, h: number): void { const a = w / h; this.camera.aspect = a; this.camera.fov = this.third ? this.follow.fov(a) : 30; this.camera.near = this.third ? this.follow.first ? .035 : .07 : .5; this.base = 16.5 * Math.min(1.75, Math.max(1, Math.pow(1.45 / a, .62))); this.camera.updateProjectionMatrix(); }
  zoomBy(f: number): void { if (this.third) { this.follow.zoomBy(f); return; } this.zoomT = Math.max(.52, Math.min(4.4, this.zoomT * f)); }
  /** Drag: turns the view a little, never enough to look behind the walls. */
  orbitBy(d: number): void { this.orbitT = Math.max(-.42, Math.min(.30, this.orbitT + d)); }
  setPointer(x: number, y: number): void { if (!this.calm) { this.pxT = x; this.pyT = y; } }
  /** Someone moving this fast, in metres per second: the dollhouse camera looks ahead of them instead of trailing behind. */
  lead(vx: number, vz: number): void { this.ahead.tx = vx; this.ahead.tz = vz; }
  focus(name: string | null): void { this.shot = name && SHOTS[name] ? name : null; }
  get focused(): string | null { return this.shot; }

  private aim(at: THREE.Vector3, room: RoomId): void {
    const s = this.shot ? SHOTS[this.shot] : null;
    if (s) { const far = Math.min(1.7, Math.max(1, 1.25 / this.camera.aspect)); this.lookT.fromArray(s.look); this.eyeT.fromArray(s.eye).sub(this.lookT).multiplyScalar(far).add(this.lookT); this.eyeT.x += this.px * .22; this.eyeT.y -= this.py * .12; return; }
    const r = room === 'outside' ? null : ROOMS[room], k = r ? Math.min(.42, .30 * this.zoom) : 0, g = 2 / 5.2 + (r ? 0 : .22), x = (r ? at.x + ((r.x0 + r.x1) / 2 - at.x) * k : at.x) + this.ahead.x * g, z = (r ? at.z + ((r.z0 + r.z1) / 2 - at.z) * k : at.z) + this.ahead.z * g;   // the first part cancels the lag of the springs
    const whole = Math.max(0, Math.min(1, (this.zoom - 1.9) / 1.0)), wider = Math.max(0, Math.min(1, (this.zoom - 2.7) / 1.2)), d = this.base * this.zoom * (1 + .30 * this.wideK), az = CAMERA_AZIMUTH + this.orbit + this.px * .055, el = CAMERA_PITCH + this.py * .030 + (this.zoom < 1 ? (this.zoom - 1) * .32 : 0);   // zoomed right out: the whole garden, then the whole island
    this.lookT.set(x + (.3 + 2.5 * wider - x) * whole, .95, z + (-1.0 + 6.0 * wider - z) * whole); this.eyeT.set(this.lookT.x + Math.sin(az) * Math.cos(el) * d, this.lookT.y + Math.sin(el) * d, this.lookT.z + Math.cos(az) * Math.cos(el) * d);
  }
  /** A soft spring to a target that moved from `p` to `t` during this frame. It counts that as a steady movement, so that uneven frames do not make a fast car jump to and fro. */
  private static spring(x: THREE.Vector3, v: THREE.Vector3, p: THREE.Vector3, t: THREE.Vector3, w: number, dt: number): void { if (dt <= 0) return; const e = Math.exp(-w * dt); for (const k of ['x', 'y', 'z'] as const) { const u = (t[k] - p[k]) / dt, lag = 2 * u / w, d = x[k] - p[k] + lag, s = v[k] - u, q = (s + w * d) * dt; x[k] = t[k] - lag + (d + q) * e; v[k] = u + (s - w * q) * e; } p.copy(t); }

  /** Jump straight to the follow position (after a teleport). */
  snap(at: THREE.Vector3, room: RoomId): void { this.shot = null; this.zoom = this.zoomT; this.aim(at, room); this.eye.copy(this.eyeT); this.look.copy(this.lookT); this.eyeV.set(0, 0, 0); this.lookV.set(0, 0, 0); this.eyeP.copy(this.eyeT); this.lookP.copy(this.lookT); this.apply(); }
  /** The opening move: from a view of the whole island down to the visitor. */
  playIntro(at: THREE.Vector3, room: RoomId): void { this.snap(at, room); if (this.calm) return; this.intro = this.introLen = 3.1; const far = 56 * Math.min(1.9, Math.max(1, 1.5 / this.camera.aspect)); this.fromLook.set(.3, .4, -1.4); this.from.set(.3 + Math.sin(.95) * .72 * far, Math.sin(.66) * far, -1.4 + Math.cos(.95) * .72 * far); this.eye.copy(this.from); this.look.copy(this.fromLook); this.apply(); }
  get introPlaying(): boolean { return this.intro > 0; }
  skipIntro(): void { if (this.intro > .7) this.intro = .7; }

  update(dt: number, at: THREE.Vector3, room: RoomId): void {
    const e = (k: number) => 1 - Math.exp(-k * dt); this.zoom += (this.zoomT - this.zoom) * e(6); this.wideK += (this.wide - this.wideK) * e(1.8); this.ahead.x += (this.ahead.tx - this.ahead.x) * e(3.2); this.ahead.z += (this.ahead.tz - this.ahead.z) * e(3.2); this.orbit += (this.orbitT - this.orbit) * e(7); this.px += (this.pxT - this.px) * e(2.6); this.py += (this.pyT - this.py) * e(2.6); this.aim(at, room);
    if (this.intro > 0) { this.intro = Math.max(0, this.intro - dt); const u = 1 - this.intro / this.introLen, k = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; this.eye.lerpVectors(this.from, this.eyeT, k); this.look.lerpVectors(this.fromLook, this.lookT, k); this.eyeV.set(0, 0, 0); this.lookV.set(0, 0, 0); this.eyeP.copy(this.eyeT); this.lookP.copy(this.lookT); }
    else { const w = this.shot ? 3.4 : 5.2; CameraRig.spring(this.eye, this.eyeV, this.eyeP, this.eyeT, w, dt); CameraRig.spring(this.look, this.lookV, this.lookP, this.lookT, w, dt); }
    this.apply();
  }
  /** One step of the third-person camera. */
  chase(dt: number, at: THREE.Vector3, facing: number, speed: number, running: boolean, seated: number, locked: boolean): void { const f = this.follow; f.update(dt, at, facing, speed, running, seated, locked, this.camera); this.azimuth = f.yaw; this.elevation = f.pitch; }
  private apply(): void { const c = this.camera; c.position.copy(this.eye); c.lookAt(this.look); c.updateMatrixWorld(); const dx = this.eye.x - this.look.x, dy = this.eye.y - this.look.y, dz = this.eye.z - this.look.z; this.azimuth = Math.atan2(dx, dz); this.elevation = Math.atan2(dy, Math.hypot(dx, dz)); }
}
