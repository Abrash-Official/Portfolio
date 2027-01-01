import * as THREE from 'three';
import type { Cockpit } from './cockpit';
import { HOUSE_FRAG, WATER_FRAG, DOME_FRAG } from './shaders';

/** What a mirror shows is drawn on this layer: shapes without ink, which is all there is to see in a pane that small. */
export const MIRROR_LAYER = 4;
/** A picture is painted in this many parts, each on a layer of its own from that one on, so that no frame has to carry all of it. */
const PARTS = 6;
const VERT = 'attribute vec2 aAt; attribute vec2 aIn; varying vec2 vAt, vIn; void main(){ vAt=aAt; vIn=aIn; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FRAG = 'uniform sampler2D uView; varying vec2 vAt, vIn; void main(){ vec2 q=abs(vIn); float e=max(q.x,q.y); vec3 c=texture2D(uView,vAt).rgb; c=mix(c,vec3(.80,.90,.94),.07); c*=1.-.35*smoothstep(.90,1.,e); gl_FragColor=vec4(c,1.); }';
const WIDE = 768, TALL = 256, ASPECT = WIDE / TALL;

/** The three mirrors of the car he sits in: one picture of the road behind, of which each pane shows its own part. The picture is painted over a few frames and shown when it is done. */
export class Mirrors {
  readonly camera = new THREE.PerspectiveCamera(37, ASPECT, .12, 320); readonly mesh: THREE.Mesh; private seen: THREE.WebGLRenderTarget; private next: THREE.WebGLRenderTarget; private readonly view = { value: null as THREE.Texture | null }; private readonly place = new Float32Array(36); private readonly at = new Float32Array(24); private readonly m = new THREE.Matrix4(); private marked = false; private turn = 0; /** parts painted in one frame */ pace = 2;

  constructor(private readonly scene: THREE.Scene) {
    const sheet = (): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(WIDE, TALL, { samples: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.seen = sheet(); this.next = sheet(); this.view.value = this.seen.texture;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.place, 3)); g.setAttribute('aAt', new THREE.BufferAttribute(this.at, 2)); g.setAttribute('aIn', new THREE.BufferAttribute(new Float32Array([1, 2, 3].flatMap(() => [-1, -1, 1, -1, 1, 1, -1, 1])), 2)); g.setIndex([0, 1, 2].flatMap(i => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k)));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uView: this.view }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.mesh.renderOrder = .37; scene.add(this.mesh);
  }
  /** Puts the panes where this car has its mirrors. Something on the left of the car (+x) shows on the left of the pane, as in any mirror. */
  fit(panes: Cockpit['panes']): void {
    const part = [[.70, .40, .46], [.30, .40, .46], [.50, .62, .47]]; for (let i = 0; i < 3; i++) { const p = panes[i], [mid, span, up] = part[i]; for (let j = 0; j < 4; j++) { const u = j === 1 || j === 2 ? 1 : -1, v = j > 1 ? 1 : -1, k = (i * 4 + j), tall = p ? Math.min(.9, span * ASPECT * p.h / p.w) : 0; this.place.set(p ? [p.x + u * p.w / 2 * Math.cos(p.yaw ?? 0), p.y + v * p.h / 2, p.z - u * p.w / 2 * Math.sin(p.yaw ?? 0)] : [0, 0, 0], k * 3); this.at.set([mid + u * span / 2, up + v * tall / 2], k * 2); } }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.aAt.needsUpdate = true; this.turn = 0;
  }
  /** Does a new picture begin in this frame? */
  get fresh(): boolean { return this.turn === 0; }
  /** Looks back from the tail of a car standing like `body`, whose last point is at `z`. */
  aim(body: THREE.Matrix4, z: number): void { const c = this.camera; c.matrixAutoUpdate = false; c.matrix.copy(body).multiply(this.m.makeTranslation(0, 1.12, z - .5)); c.matrix.decompose(c.position, c.quaternion, c.scale); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrixWorld).invert(); }
  /** Paints the next part or two, and shows the picture once it is whole. */
  paint(r: THREE.WebGLRenderer): void {
    if (!this.marked) { this.marked = true; let n = 1; this.scene.traverse(o => { const q = o as THREE.Mesh, m = q.material as THREE.ShaderMaterial | undefined; if (!m) return; if (m.fragmentShader === DOME_FRAG) o.layers.enable(MIRROR_LAYER); else if (m.fragmentShader === WATER_FRAG) o.layers.enable(MIRROR_LAYER + PARTS - 1); else if (m.fragmentShader === HOUSE_FRAG && !m.transparent && (q.geometry.index?.count ?? 0) > 400) o.layers.enable(MIRROR_LAYER + n++ % PARTS); }); }
    const was = this.mesh.visible, auto = r.autoClear; this.mesh.visible = false; r.setRenderTarget(this.next); if (this.fresh) r.clear(); r.autoClear = false;
    for (let i = 0; i < this.pace && this.turn < PARTS; i++) { this.camera.layers.set(MIRROR_LAYER + this.turn++); r.render(this.scene, this.camera); }
    r.autoClear = auto; r.setRenderTarget(null); this.mesh.visible = was; if (this.turn === PARTS) { this.turn = 0; [this.seen, this.next] = [this.next, this.seen]; this.view.value = this.seen.texture; }
  }
  dispose(): void { this.seen.dispose(); this.next.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
