import * as THREE from 'three';
import { GhibliAvatar } from '../avatar/GhibliAvatar';
import type { Ride } from '../avatar/GhibliAvatar';
import { mountPose } from '../world/mount';
import type { Stance } from '../world/mount';
import { SADDLE } from '../world/bikeFrame';

/** The character with everything he can do. `character.avatar` is the full class; the methods here cover the usual cases. He stands on y = 0, faces +z and is 1.75 metres tall. */
export class Character {
  readonly group: THREE.Object3D; private readonly view = { camera: null as unknown as THREE.PerspectiveCamera, azimuth: 0, elevation: 0, width: 1, height: 1, dpr: 1 }; private bike: { at: THREE.Object3D; from: Stance; k: number; way: number } | null = null; private readonly at = new THREE.Vector3(); private readonly size = new THREE.Vector2();
  private constructor(readonly avatar: GhibliAvatar) { this.group = avatar.root; }
  static async create(onProgress?: (f: number) => void): Promise<Character> { return new Character(await GhibliAvatar.create(onProgress)); }
  /** Which way and how fast, from -1 to 1. Zero stops him. In deep water the same call swims front crawl, harder when `run` is on. */
  move(x: number, z: number, run = false): void { this.avatar.setMoveInput(x, z, run); }
  jump(): void { this.avatar.jump(); }
  /** The height of the sea, and the height of the ground under a point. Out of his depth he swims by himself, and comes out dripping. */
  water(level: number | null, ground: (x: number, z: number) => number = () => 0): void { this.avatar.sea = level; this.avatar.terrain = ground; this.avatar.ground = ground; }
  /** Soaks him without a swim: 0 dry, 1 dripping. It dries by itself in about a minute. */
  wet(k: number): void { this.avatar.state.wet = k; this.avatar.state.wetTop = k ? 9 : -99; }
  /** Sits down on something `height` metres high whose front edge faces `yaw`. `hunch` 1: no back to it, so he leans his arms on his knees. */
  sit(x: number, z: number, height: number, yaw = 0, recline = .06, hunch = 0): void { this.avatar.sit({ x, z, height, yaw, recline, hunch }); }
  /** Sits down sideways on a hammock or a bed, then lies back with his feet towards `feet`. `dx, dz`: how far he shuffles over to the middle of it. */
  lie(x: number, z: number, height: number, yaw: number, feet: number, dx = 0, dz = 0): void { this.avatar.sit({ x, z, height, yaw, recline: .04, lie: { yaw: feet, dx, dz } }); }
  stand(): void { if (this.bike) this.bike.way = -1; else this.avatar.standUp(); }
  /** Takes a coconut off a counter this high and this far in front of him, drinks it and puts it back. */
  drink(height = .98, reach = .5): void { this.avatar.drink(height, reach); }
  /** Gets on a motorbike that faces +z in its own frame: hands on the bars, a leg over the saddle, feet on the pegs. */
  mount(bike: THREE.Object3D): void { const p = this.group.position, l = bike.worldToLocal(this.at.copy(p)); this.bike = { at: bike, from: { x: l.x, z: l.z, yaw: this.avatar.facing - bike.rotation.y }, k: 0, way: 1 }; }
  /** A shark is after him: he panics in the water. `false` brings him back. */
  drown(on: boolean): void { this.avatar.drown(on); }
  /** Hangs him in its jaws: hand over what `SharkModel.attack` returns, every frame. */
  hold(h: GhibliAvatar['held']): void { this.avatar.held = h; }
  /** Once a frame. `steer`, `lean` and `speed` matter on the bike. */
  update(dt: number, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer, ride: { steer?: number; lean?: number; speed?: number } = {}): void {
    const a = this.avatar, b = this.bike, v = this.view; if (b) { b.k = Math.max(0, Math.min(1, b.k + dt * (b.way > 0 ? 1 / 1.75 : -1 / 1.35))); const yaw = b.at.rotation.y, s = Math.sin(yaw), c = Math.cos(yaw), M = mountPose(b.k, b.from), P = b.at.position, r: Ride = { x: P.x + c * M.x + s * M.z, z: P.z - s * M.x + c * M.z, y: P.y, yaw: yaw + M.yaw, roll: ride.lean ?? 0, steer: ride.steer ?? 0, speed: ride.speed ?? 0, k: Math.max(0, Math.min(1, (b.k - .45) / .55)), mount: M }; if (b.k >= 1) { r.mount = undefined; r.x = P.x + s * SADDLE.z; r.z = P.z + c * SADDLE.z; r.yaw = yaw; } a.setRide(r); if (b.k <= 0 && b.way < 0) { this.bike = null; a.place(r.x, r.z, r.yaw); } }
    const p = camera.position, q = this.group.position; v.camera = camera; v.azimuth = Math.atan2(p.x - q.x, p.z - q.z); v.elevation = Math.atan2(p.y - q.y - 1, Math.hypot(p.x - q.x, p.z - q.z)); renderer.getSize(this.size); v.width = this.size.x; v.height = this.size.y; v.dpr = renderer.getPixelRatio(); a.update(dt, v);
  }
  /** Before drawing the scene: the shadow he casts on himself and the ground. */
  shadow(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void { this.avatar.renderShadow(renderer, scene); }
  dispose(): void { this.avatar.dispose(); }
}
export const createCharacter = (onProgress?: (f: number) => void): Promise<Character> => Character.create(onProgress);
export { GhibliAvatar, mountPose };
