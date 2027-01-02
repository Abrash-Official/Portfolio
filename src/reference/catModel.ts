import * as THREE from 'three';
import { CatRig, J } from '../world/catBody';
import type { PoseName } from '../world/catBody';
import { CatCoats } from '../world/catSkin';
import type { CatSlot } from '../world/catSkin';
import { CAT_LOOKS } from '../world/catLooks';
import type { CatId } from '../world/catLooks';
import { KEY_LIGHT } from '../world/layout';

/** Everything it can do. `walk` and `run` also need a `speed`. */
export const CAT_POSES: PoseName[] = ['stand', 'sit', 'walk', 'run', 'loaf', 'sleep', 'groom', 'stretch', 'eat', 'happy', 'crouch', 'leap', 'rub', 'held'];
export type { CatId };
/** Every cat there is, by id and name. */
export const CATS: { id: CatId; name: string }[] = CAT_LOOKS.map(({ id, name }) => ({ id, name }));
export interface CatOptions { /** which cat: 'tux', 'ginger', 'smokey', 'patches' or 'mocha' */ look?: CatId; pose?: PoseName; /** 1 thick fur, .5 half as many layers for weak machines */ fur?: number }

/**
 * The cat as a THREE.Group for any three.js scene: move, turn or scale `group` like any other object.
 * It faces +z, stands on y = 0, and is about half a metre long without its tail.
 */
export class CatModel {
  readonly group = new THREE.Group(); readonly rig = new CatRig(); readonly coat: CatCoats; private slot: CatSlot; private readonly size = new THREE.Vector2(); private readonly at = new THREE.Vector3(); private readonly eye = new THREE.Vector3();
  readonly uniforms = { /** towards the sun */ uKey: { value: new THREE.Vector3(...KEY_LIGHT).normalize() }, uKeyCol: { value: new THREE.Vector3(1.08, 1.02, .90) }, uShadeCol: { value: new THREE.Vector3(.70, .63, .72) }, uRoomCol: { value: new THREE.Vector3(.93, .84, .76) }, uRoof: { value: 0 }, uHaze: { value: new THREE.Vector3(.97, .78, .52) }, uNight: { value: 0 }, uShadow: { value: null }, uShMat: { value: new THREE.Matrix4() }, uShCfg: { value: new THREE.Vector3(1 / 2048, .001, 0) } };
  constructor(o: CatOptions = {}) {
    this.coat = new CatCoats(J, this.uniforms, CAT_LOOKS, { NO_SHADOW: '' }, o.fur ?? 1); for (const _ of CAT_LOOKS) this.coat.add(this.rig.bones); this.slot = this.coat.slots[0]; this.look = o.look ?? 'tux'; this.group.add(...this.coat.meshes); this.rig.snap(o.pose ?? 'sit'); this.update(0);
    this.coat.skin.onBeforeRender = (r, _s, camera) => { const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(this.size).y, far = this.eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.at.setFromMatrixPosition(this.group.matrixWorld)) / this.group.scale.y; const px = 2 / (camera.projectionMatrix.elements[5] * h); this.coat.reach(this.slot, far); this.wide = px; };
  }
  /** Which cat it is. They can change places at any time. */
  get look(): CatId { return this.slot.look.id; } set look(id: CatId) { const s = this.coat.slots.find(q => q.look.id === id) ?? this.coat.slots[0]; this.slot.on = false; s.on = true; s.pupil = this.slot.pupil; this.slot = s; }
  /** What it is doing. It melts from one pose into the next by itself. */
  get pose(): PoseName { return this.rig.pose; } set pose(p: PoseName) { this.rig.pose = p; }
  /** How fast it moves, in metres a second: about .6 walks, 1.8 trots, 4 runs. */
  set speed(v: number) { this.rig.speed = v; }
  /** Where it looks, in radians from straight ahead: to its left, and up. */
  lookAt(yaw: number, pitch = 0): void { this.rig.look.yaw = yaw; this.rig.look.pitch = pitch; }
  /** How wide its pupils are: 0 a slit in the sun, 1 round in the dark. */
  set pupils(k: number) { this.slot.pupil = .10 + .85 * k; }
  /** Call once a frame, after moving the group. */
  update(dt: number): void { this.group.updateMatrixWorld(true); this.rig.root.copy(this.group.matrixWorld); this.rig.update(dt); this.slot.lid = this.rig.lid; this.slot.gaze.copy(this.rig.gaze); this.coat.update(this.wide); }
  /** how wide a pixel is, a metre away */ private wide = .001;
  dispose(): void { this.coat.dispose(); this.group.removeFromParent(); }
}
/** The same thing as a function: `const cat = createCat(); scene.add(cat.group);` */
export const createCat = (o?: CatOptions): CatModel => new CatModel(o);
