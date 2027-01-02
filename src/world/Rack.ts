import { group, trim } from './Clusters';
import * as THREE from 'three';
import { Bike } from './Bike';
import type { Beam } from './Bike';
import { BIKES } from './bikeModels';
import { STALLS } from './circuit';
import type { HouseBuilder } from './HouseBuilder';
import { BONE } from './layout';
import { LIGHT_SLOTS } from './lights';
import { MeshBatch } from './MeshBatch';
import type { Speedway } from './Speedway';
import { BEAM_FRAG, BEAM_VERT } from './shaders';

/** Each bike is five rigid parts, as in superbike.ts. */
const PARTS = 5;
/** What the paint needs to know about the place it is in: the sun's shadows, and what the walls keep out. */
const PLACE = ['uShadow', 'uShMat', 'uShCfg', 'uAO', 'uAORect', 'uCast', 'uCastRect'] as const;

/** The motorbikes of the showroom, together in three draw calls, whether they stand in the hall or one of them is out on the road. */
export class Rack {
  readonly bikes: Bike[]; readonly group = new THREE.Group(); private readonly near: THREE.Object3D[] = []; private readonly own: { dispose(): void }[] = []; private readonly beam: THREE.Mesh; private readonly lit = new Float32Array(LIGHT_SLOTS * 4); private readonly uniforms: Record<string, THREE.IUniform>; private readonly pyramid = new THREE.Frustum(); private readonly ball = new THREE.Sphere(new THREE.Vector3(), 1.4); private readonly m = new THREE.Matrix4();

  constructor(private readonly house: HouseBuilder, private readonly track: Speedway) {
    const M = house.mats, keep = <T extends { dispose(): void }>(o: T): T => { this.own.push(o); return o; }, bones = Array.from({ length: BONE.COUNT }, () => new THREE.Matrix4()), b = new MeshBatch((_x, _y, _z, _nx, ny) => [.42 + .16 * ny, 0, 0, 0]);
    const ranges = BIKES.map((d, i): [number, number] => { const from = b.fill.idx.length; d.build((part, fn) => b.withBone(i * PARTS + part, () => fn(b))); return [from, b.fill.idx.length - from]; }), U: Record<string, THREE.IUniform> = this.uniforms = { ...track.uniforms, uBones: { value: bones }, uLamp: { value: this.lit } }; for (const k of PLACE) U[k] = { value: track.uniforms[k].value };
    const skin = (s: THREE.ShaderMaterial) => keep(new THREE.ShaderMaterial({ uniforms: U, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, defines: { ...s.defines }, side: s.side })), add = (g: THREE.BufferGeometry, m: THREE.Material, order: number, close: boolean) => { const x = trim(new THREE.Mesh(keep(g), m), g === shape); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = order; this.group.add(x); if (close) this.near.push(x); return x; };
    const shape = group(MeshBatch.geometry(b.fill), ranges.map(r => r[0])); add(shape, skin(M.fill), .34, false); add(group(MeshBatch.geometry(b.hull), [], true), skin(M.hull), .34, true); add(b.edgeGeometry(), skin(M.edge), .34, true);
    const beamU: Beam = { uOn: { value: 0 }, uNight: { value: 0 }, uReach: { value: 5.6 } }; this.beam = add(new THREE.PlaneGeometry(4.4, 8).rotateX(-Math.PI / 2).translate(0, 0, 2.6), keep(new THREE.ShaderMaterial({ uniforms: beamU, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false })), 2, false); this.beam.visible = false;
    house.group.add(this.group); this.bikes = BIKES.map((design, i) => new Bike(house, { design, index: i + 1, home: { ...STALLS[i], yaw: Math.PI / 2 }, bones, base: i * PARTS, shape, range: ranges[i], beam: this.beam, beamU, lit: this.lit }));
  }

  /** Is any of them in the picture? */
  private seen(camera: THREE.PerspectiveCamera): boolean { this.pyramid.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); return this.bikes.some(b => { this.ball.center.set(b.x, b.y + .6, b.z); return this.pyramid.intersectsSphere(this.ball); }); }
  /** `visible`: the other island is in the picture. `detail`: close enough for ink. */
  render(camera: THREE.PerspectiveCamera, visible: boolean, detail: boolean, night: number): void {
    const mine = this.bikes.find(b => b.ridden), out = !!mine || this.bikes.some(b => b.x < 54), U = this.uniforms; this.group.visible = (visible && camera.position.x > 24 || out) && (!!mine || this.seen(camera));   // from the house they are only specks behind glass
    if (!this.group.visible) return; const home = camera.position.x < 40, from = home ? this.house.uniforms : this.track.uniforms; for (const k of PLACE) U[k].value = from[k].value;
    for (const o of this.near) o.visible = detail || out; this.beam.visible = !!mine && night > .02; const who = mine ?? (home ? this.bikes.find(b => b.x < 54) : null); if (who) who.light(night, true); else this.lit.fill(0);
  }
  dispose(): void { this.own.forEach(o => o.dispose()); this.group.removeFromParent(); }
}
