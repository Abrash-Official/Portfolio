import * as THREE from 'three';
import { SharkPod } from '../world/sharkBody';

/** How the shark swims: `speed` in metres a second drives the tail, angles in radians (`turn` bends the body, + to its left; `pitch` + is nose down), `tone` 0 blue, 1 slate, 2 sand. */
export interface SharkState { speed: number; turn: number; pitch: number; roll: number; tone: number }
export interface SharkOptions { tone?: number; /** height of the water in the world: what is below it is tinted. Leave out for a shark in the air */ sea?: number; /** outline width in pixels */ ink?: number }

/**
 * The shark as a THREE.Group for any three.js scene: move, turn or scale `group` like any other object.
 * It faces +z, its middle is at the origin, and it is about 3.3 metres long.
 */
export class SharkModel {
  readonly group = new THREE.Group(); readonly pose: SharkState; readonly uniforms; private readonly pod: SharkPod;
  constructor(o: SharkOptions = {}) {
    this.pose = { speed: 1.5, turn: 0, pitch: 0, roll: 0, tone: o.tone ?? 0 };
    const U = this.uniforms = { uSea: { value: o.sea ?? -1e4 }, uNight: { value: 0 }, uHaze: { value: new THREE.Vector3(.86, .87, .80) }, uInk: { value: new THREE.Vector3(.165, .102, .078) }, uInkPx: { value: o.ink ?? 1.5 }, uUnitPx: { value: .001 }, /** towards the sun */ uKey: { value: new THREE.Vector3(.55, .72, .42).normalize() }, uKeyCol: { value: new THREE.Vector3(1.10, 1.02, .88) }, uShadeCol: { value: new THREE.Vector3(.62, .60, .78) } };
    this.pod = new SharkPod(1, U); this.group.add(this.pod.group); const size = new THREE.Vector2();
    this.pod.group.traverse(m => { m.onBeforeRender = (r, _s, camera) => { const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(size).y; U.uUnitPx.value = 2 / (camera.projectionMatrix.elements[5] * h); }; }); this.update(0);
  }
  /** Call once a frame, after changing `pose`. */
  update(dt: number): void { const p = this.pose, q = this.pod.poses[0]; q.stroke = (q.stroke + dt * (2.1 + p.speed * 1.5)) % (Math.PI * 200); q.bend = -p.turn; q.pitch = p.pitch; q.roll = p.roll; q.tone = p.tone; this.pod.sync(); }
  dispose(): void { this.pod.dispose(); this.group.removeFromParent(); }
}
/** The same thing as a function: `const shark = createShark({ tone: 1 }); scene.add(shark.group);` */
export const createShark = (o?: SharkOptions): SharkModel => new SharkModel(o);
/** Many at once in two draw calls: `new SharkPod(20, shark.uniforms)`, then fill in `poses` and call `sync()`. */
export { SharkPod };
