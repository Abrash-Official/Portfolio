import * as THREE from 'three';
import type { HouseBuilder } from './HouseBuilder';
import type { Interactable } from './furniture';
import { Cat } from './Cat';
import type { CatSound, Him, Pack } from './Cat';
import { J } from './catBody';
import { CAT_LOOKS } from './catLooks';
import { CatCoats } from './catSkin';
import type { CatLight } from './catSkin';
import { DOORS } from './layout';
import { Pathfinder } from './Pathfinder';
import { lush } from './procedural';

const BLOB_VERT = /* glsl */ `attribute vec4 iAt; attribute vec3 iK; varying vec2 vP; varying float vA; void main(){ vP=position.xz; vA=iK.z; float c=cos(iAt.w), s=sin(iAt.w); vec2 q=position.xz*iK.xy; gl_Position=projectionMatrix*viewMatrix*vec4(iAt.x+q.x*c+q.y*s,iAt.y,iAt.z+q.y*c-q.x*s,1.); }`;
const BLOB_FRAG = /* glsl */ `varying vec2 vP; varying float vA; void main(){ float a=(1.-smoothstep(.40,1.,length(vP)))*vA; if(a<.004)discard; gl_FragColor=vec4(.10,.06,.10,a); }`;

/** The five cats of the house: one drawing for all of them, one map to find their way by, and whoever he has in his arms. */
export class Cats implements Pack {
  readonly all: Cat[] = []; readonly ignore = new Set([...DOORS.map(d => 'door-' + d.id), 'seat-catbed', 'seat-bowls']); readonly map: Pathfinder; readonly coats: CatCoats; /** the one he carries */ held: Cat | null = null;
  private readonly blobs: THREE.Mesh; private readonly at: THREE.InstancedBufferAttribute; private readonly k: THREE.InstancedBufferAttribute; private pour = 0; private gateWas = false; private readonly pyramid = new THREE.Frustum(); private readonly m = new THREE.Matrix4(); private readonly ball = new THREE.Sphere(new THREE.Vector3(), .55);

  constructor(private readonly house: HouseBuilder) {
    this.map = new Pathfinder(house.collisions, this.ignore, () => .17, .5); this.coats = new CatCoats(J, house.uniforms as unknown as CatLight, CAT_LOOKS, house.mats.fill.defines as Record<string, string>, lush.k); house.group.add(...this.coats.meshes);
    CAT_LOOKS.forEach((l, n) => { const c: Cat = new Cat(house, this, l, this.coats.add([]), n); this.coats.slots[n].bones.push(...c.rig.bones); this.all.push(c); });
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.setAttribute('iAt', this.at = new THREE.InstancedBufferAttribute(new Float32Array(this.all.length * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iK', this.k = new THREE.InstancedBufferAttribute(new Float32Array(this.all.length * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.blobs = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: BLOB_VERT, fragmentShader: BLOB_FRAG, transparent: true, depthWrite: false })); this.blobs.frustumCulled = false; this.blobs.matrixAutoUpdate = false; this.blobs.renderOrder = 2; house.group.add(this.blobs);
  }
  of(i: Interactable): Cat { return this.all[Number(i.ref)]; }
  /** The one nearest to a spot, not further than `reach`. */
  near(x: number, z: number, reach = Infinity): Cat | null { let best: Cat | null = null, bd = reach; for (const c of this.all) { const d = Math.hypot(c.x - x, c.z - z); if (!c.held && !c.aboard && d < bd) { bd = d; best = c; } } return best; }
  /** Does any of them come along? */
  get following(): boolean { return this.all.some(c => c.following); }
  setFollowing(on: boolean): void { for (const c of this.all) c.setFollowing(on); }
  set onSay(f: (what: CatSound, x: number, z: number) => void) { for (const c of this.all) c.onSay = f; }
  set onChange(f: () => void) { for (const c of this.all) c.onChange = f; }
  get hungry(): boolean { const b = this.house.bowls; return b.food < .62 || b.water < .62; }
  /** Food is ready. Those in the house and near it come. */
  dinner(fresh: boolean): void { if (fresh) this.pour = 1.5; const [x, z] = [4.9, 5.3]; for (const c of this.all.slice().sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))) c.dinner(); }
  shoo(x: number, z: number): void { for (const c of this.all) c.shoo(x, z); }
  /** The ones that follow him are set down beside him. */
  bring(x: number, z: number, yaw: number): void { for (const c of this.all) if (c.following) c.bring(x, z, yaw); }
  pickUp(c: Cat): void { if (this.held || c.aboard) return; c.pickUp(); this.held = c; }
  putDown(him: { x: number; z: number; yaw: number }): boolean { if (!this.held) return true; if (!this.held.putDown(him)) return false; this.held = null; return true; }
  /** The furniture or the motorbike has moved. */
  moved(): void { this.map.stale(); }

  update(dt: number, him: Him): void {
    const { house } = this; if (house.gate.open !== this.gateWas) { this.gateWas = house.gate.open; this.map.stale(); }
    if (this.pour > 0) { const b = house.bowls, was = this.pour; this.pour = Math.max(0, was - dt); if (was > .75) b.food = Math.min(1, b.food + dt * 1.5); else b.water = Math.min(1, b.water + dt * 1.5); }
    for (const c of this.all) c.update(dt, him); for (let i = 0; i < this.all.length; i++) for (let j = 0; j < i; j++) this.all[i].nudge(this.all[j], dt);
  }
  /** Who can be seen, in what light, and with how much fur. `px`: how wide a pixel is, a metre away. */
  light(camera: THREE.PerspectiveCamera, px: number): void {
    this.pyramid.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const see = (x: number, y: number, z: number): boolean => { this.ball.center.set(x, y, z); return this.pyramid.intersectsSphere(this.ball); }; let n = 0;
    for (const c of this.all) { c.light(camera.position, see); if (!c.slot.on) continue; this.coats.reach(c.slot, c.slot.far); if (c.blob.a > .01) { this.at.setXYZW(n, c.x, c.blob.y, c.z, c.yaw); this.k.setXYZ(n++, c.blob.w, c.blob.l, c.blob.a); } }
    this.coats.update(px); this.blobs.visible = n > 0; (this.blobs.geometry as THREE.InstancedBufferGeometry).instanceCount = n; this.at.needsUpdate = this.k.needsUpdate = true;
  }
  /** More or less fur, as the quality asks. */
  setQuality(high: boolean): void { this.coats.rich = high ? 1 : .5; }
  dispose(): void { this.coats.dispose(); this.blobs.geometry.dispose(); (this.blobs.material as THREE.Material).dispose(); this.blobs.removeFromParent(); }
}
