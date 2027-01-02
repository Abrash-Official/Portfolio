import * as THREE from 'three';
import { CollisionSystem } from '../world/CollisionSystem';
import { CARS } from '../world/carModels';
import { BIKES } from '../world/bikeModels';
import type { HouseBuilder } from '../world/HouseBuilder';
import { Speedway } from '../world/Speedway';
import type { Label } from '../world/Speedway';
import { Paintbox } from './paintbox';

export { BAYS, BRIDGE, deckAt, gridSpot, HALF, placeAt, SPEEDWAY, STRIP, TRACK, trackAt } from '../world/circuit';
export { Race } from '../race/race';
export { bounce, drive, GROUND } from '../race/drive';

/** The island with the race track, the showroom halls (empty), the stand and the bridge, and the straight speed strip in the sea beside it, as a THREE.Group. Its shadows are painted once, so leave the group where it is and bring the camera to it. */
export class TrackModel {
  readonly group = new THREE.Group(); readonly paint: Paintbox; /** what stands in the way: `collisions.free(x, z, radius)` */ readonly collisions = new CollisionSystem(); private readonly way: Speedway;
  /** `labels`: what the boards in front of the eleven bays say. */
  constructor(renderer: THREE.WebGLRenderer, o: { labels?: Label[]; ink?: number; high?: boolean } = {}) {
    const box = this.paint = new Paintbox(o.ink, true); this.way = new Speedway({ uniforms: box.uniforms, mats: box.mats, renderer, group: this.group, collisions: this.collisions, farBlocks: [] } as unknown as HouseBuilder, o.labels ?? [...CARS, ...BIKES], o.high ?? true);
    for (const x of [...this.way.group.children, ...this.way.strip.group.children]) x.onBeforeRender = (r, _s, c) => box.fit(r, c);
  }
  /** Once a frame. `night`: 0 day, 1 night with the lamps on. */
  update(dt: number, camera: THREE.PerspectiveCamera, night = 0): void { const U = this.paint.uniforms, mix = (u: string, a: number[], b: number[]) => (U[u].value as THREE.Vector3).set(a[0] + (b[0] - a[0]) * night, a[1] + (b[1] - a[1]) * night, a[2] + (b[2] - a[2]) * night); U.uTime.value += dt; U.uNight.value = night; mix('uKeyCol', [1.08, 1.02, .90], [.40, .46, .76]); mix('uShadeCol', [.70, .63, .72], [.24, .26, .50]); camera.updateMatrixWorld(); this.way.update(camera, true, night); }
  /** The start lights: 0 to 5 red ones, and the green bar. */
  signal(red: number, green = false): void { this.way.signal(red, green); }
  /** The same for the start tree of the speed strip. */
  tree(red: number, green = false): void { this.way.strip.signal(red, green); }
  /** Takes the roofs off the showroom, or puts them back. */
  roofs(on: boolean): void { this.way.lift(!on); }
  dispose(): void { this.way.dispose(); this.paint.dispose(); this.group.removeFromParent(); }
}
/** `const track = createTrack(renderer); scene.add(track.group);` */
export const createTrack = (renderer: THREE.WebGLRenderer, o?: { labels?: Label[]; ink?: number; high?: boolean }): TrackModel => new TrackModel(renderer, o);
