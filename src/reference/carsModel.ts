import * as THREE from 'three';
import { CarBody } from '../world/carKit';
import { CARS } from '../world/carModels';
import type { CarModel as Plan } from '../world/carModels';
import { MeshBatch } from '../world/MeshBatch';
import { CARGLASS_FRAG, CARGLASS_VERT } from '../world/shaders';
import { SuperbikeEngine } from '../systems/SuperbikeEngine';
import { drive } from '../race/drive';
import { Paintbox } from './paintbox';

export { VOICES } from '../systems/voices';
export { SuperbikeEngine as CarEngine, drive };
/** What there is: id, name, and a line about it. */
export const CAR_LIST = CARS.map(({ id, name, line }) => ({ id, name, line }));

/** One car as a THREE.Group. It faces +z, stands on y = 0 and is in metres. */
export class CarModel {
  readonly group = new THREE.Group(); readonly plan: Plan; readonly paint: Paintbox; /** radians, + is left */ steer = 0; /** metres a second: turns the wheels */ speed = 0; /** lean of the body in corners and under braking, radians */ roll = 0; dive = 0; private spin = 0;
  private readonly own: { dispose(): void }[] = []; private readonly m = new THREE.Matrix4(); private readonly n = new THREE.Matrix4(); private readonly e = new THREE.Euler();
  constructor(id = 'chiron', o: { /** outline width in pixels */ ink?: number } = {}) {
    const plan = this.plan = CARS.find(c => c.id === id) ?? CARS[0], b = new MeshBatch(() => [1, 0, 0, 0]), k = new CarBody(b, plan.shape, plan.paint), box = this.paint = new Paintbox(o.ink), M = box.mats;
    b.withBone(0, () => { k.shell(); if (!plan.open) k.cabin(); plan.draw(k); }); (['fl', 'fr', 'rear'] as const).forEach((a, j) => b.withBone(j + 1, () => plan.wheels(k, a)));
    const R = .165, dark = { c: '#2f2c36', ink: 'hull' as const }; b.withBone(4, () => { b.bar(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI * 2; return [Math.sin(a) * R, Math.cos(a) * R * .94, 0] as [number, number, number]; }), .016, dark, 7, 26); for (const a of [-1.5, 1.5, Math.PI]) b.bar([[0, 0, .02], [Math.sin(a) * R, Math.cos(a) * R * .94, 0]], .013, { c: '#8d929c', ink: 'hull' }, 5); b.at(0, 0, 0, 0, () => b.lathe([[.05, 0], [.045, .03], [0, .035]], 0, 0, 0, dark, 12), -Math.PI / 2); });
    const glass = new THREE.ShaderMaterial({ uniforms: box.uniforms, vertexShader: CARGLASS_VERT, fragmentShader: CARGLASS_FRAG, transparent: true, depthWrite: false }); this.own.push(glass);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; x.onBeforeRender = (r, _s, c) => box.fit(r, c); this.own.push(g); this.group.add(x); };
    add(MeshBatch.geometry(b.fill), M.fill, 0); add(MeshBatch.geometry(b.hull), M.hull, 0); add(b.edgeGeometry(), M.edge, 0); if (b.glass.idx.length) add(MeshBatch.geometry(b.glass), glass, 1); this.update(0);
  }
  /** Once a frame, after moving the group. */
  update(dt: number): void {
    const { m, n, e } = this, s = this.plan.shape, B = this.paint.bones, q = this.plan.seat, w = this.plan.hands ?? { y: .43 - this.plan.back * .06, z: .51 - this.plan.back * .25 }; this.spin = (this.spin + this.speed * dt) % (Math.PI * 200); this.group.updateWorldMatrix(true, false); m.copy(this.group.matrixWorld); B[0].copy(m).multiply(n.makeRotationFromEuler(e.set(this.dive, 0, this.roll, 'YXZ')));
    for (const [j, a, x] of [[1, s.front, s.front.x], [2, s.front, -s.front.x], [3, s.rear, 0]] as const) B[j].copy(m).multiply(n.makeTranslation(x, a.r, a.z)).multiply(n.makeRotationFromEuler(e.set(this.spin / a.r, j < 3 ? this.steer : 0, 0, 'YXZ'))).multiply(n.makeTranslation(-x, -a.r, -a.z));
    B[4].copy(B[0]).multiply(n.makeTranslation(q.x, q.y + w.y, q.z + w.z)).multiply(n.makeRotationFromEuler(e.set(.38, 0, 0))).multiply(n.makeRotationZ(-this.steer * 3)); this.paint.uniforms.uTime.value += dt;
  }
  dispose(): void { for (const d of this.own) d.dispose(); this.paint.dispose(); this.group.removeFromParent(); }
}
/** `const car = createCar('jesko'); scene.add(car.group);` */
export const createCar = (id?: string, o?: { ink?: number }): CarModel => new CarModel(id, o);
