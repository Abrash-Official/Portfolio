import * as THREE from 'three';
import { ANIMALS, Menagerie } from '../world/creatures';
import type { AnimalName, AnimalPose } from '../world/creatures';

export const ANIMAL_NAMES = Object.keys(ANIMALS) as AnimalName[];
export type AnimalAction = 'swim' | 'walk' | 'fly' | 'rest';
/** What each kind can do; the first is what it does unless told otherwise. */
export const ANIMAL_ACTIONS: Record<AnimalName, AnimalAction[]> = {
  clownfish: ['swim'], bluetang: ['swim'], butterflyfish: ['swim'], parrotfish: ['swim'], sardine: ['swim'], turtle: ['swim', 'walk'], ray: ['swim'], jellyfish: ['swim'], dolphin: ['swim'], crab: ['walk', 'rest'], bluecrab: ['walk', 'rest'], hermitcrab: ['walk', 'rest'],
  seagull: ['fly', 'walk', 'rest'], sandpiper: ['walk', 'rest', 'fly'], seaeagle: ['fly', 'rest'], pelican: ['fly', 'walk', 'rest'],
};
const FISH = ['clownfish', 'bluetang', 'butterflyfish', 'parrotfish', 'sardine'];
/** Moves one pose on by `dt` seconds the way that kind moves. `speed` 1 is its usual pace. */
export function animate(p: AnimalPose, action: AnimalAction, dt: number, speed = 1): void {
  const e = 1 - Math.exp(-6 * dt), to = (k: 'beat' | 'fold' | 'stride' | 'wave', v: number) => { p[k] += (v - p[k]) * e; }, fish = FISH.includes(p.kind), crab = p.kind.endsWith('crab'), sea = fish || p.kind === 'ray' || p.kind === 'dolphin' || p.kind === 'jellyfish';
  const rate = fish ? 9 : p.kind === 'dolphin' ? 5 : p.kind === 'ray' ? 2.8 : p.kind === 'jellyfish' ? 2.1 : p.kind === 'turtle' ? action === 'walk' ? 2.6 : 2.1 : crab ? 14 : action === 'fly' ? p.kind === 'seagull' ? 10 : p.kind === 'sandpiper' ? 18 : 5.5 : 11;
  if (action !== 'rest') p.phase = (p.phase + dt * rate * speed) % (Math.PI * 200); to('wave', fish ? .16 : p.kind === 'dolphin' ? -.085 : 0); to('fold', !sea && !crab && p.kind !== 'turtle' && action !== 'fly' ? 1 : 0); to('beat', action === 'fly' ? .75 : fish ? .5 : p.kind === 'ray' ? .8 : p.kind === 'turtle' ? action === 'walk' ? .16 : .55 : crab ? .16 : 0); to('stride', action === 'walk' ? p.kind === 'turtle' ? .3 : .5 : 0);
}
export interface AnimalOptions { /** height of the water in the world: what is below it is tinted. Leave out for none */ sea?: number; /** outline width in pixels */ ink?: number }

/** One or more animals as a THREE.Group: two draw calls however many there are. They face +z, in metres; whatever has legs stands on y = 0, fish are one metre long (use `size`). */
export class AnimalModel {
  readonly group: THREE.Group; readonly uniforms; readonly poses: AnimalPose[]; /** what each of them does */ readonly actions: AnimalAction[]; speed = 1; private readonly zoo: Menagerie;
  constructor(what: AnimalName | AnimalName[] = 'turtle', o: AnimalOptions = {}) {
    const U = this.uniforms = { uSea: { value: o.sea ?? -1e4 }, uNight: { value: 0 }, uHaze: { value: new THREE.Vector3(.86, .87, .80) }, uInk: { value: new THREE.Vector3(.165, .102, .078) }, uInkPx: { value: o.ink ?? 1.5 }, uUnitPx: { value: .001 }, /** towards the sun */ uKey: { value: new THREE.Vector3(.55, .72, .42).normalize() }, uKeyCol: { value: new THREE.Vector3(1.10, 1.02, .88) }, uShadeCol: { value: new THREE.Vector3(.62, .60, .78) } }, size = new THREE.Vector2();
    this.zoo = new Menagerie(typeof what === 'string' ? [what] : what, U); this.group = this.zoo.group; this.poses = this.zoo.poses; this.actions = this.poses.map(p => ANIMAL_ACTIONS[p.kind][0]); this.group.traverse(m => { m.onBeforeRender = (r, _s, camera) => { const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(size).y; U.uUnitPx.value = 2 / (camera.projectionMatrix.elements[5] * h); }; }); for (let i = 0; i < 40; i++) this.poses.forEach((p, j) => animate(p, this.actions[j], .05)); this.update(0);
  }
  get pose(): AnimalPose { return this.poses[0]; }
  /** Call once a frame, after changing poses or actions. */
  update(dt: number): void { this.poses.forEach((p, i) => animate(p, this.actions[i], dt, this.speed)); this.zoo.sync(); }
  dispose(): void { this.zoo.dispose(); }
}
/** `const turtle = createAnimal('turtle')`, or a flock: `createAnimal(['seagull', 'seagull', 'crab'])`. */
export const createAnimal = (what?: AnimalName | AnimalName[], o?: AnimalOptions): AnimalModel => new AnimalModel(what, o);
export { Menagerie };
