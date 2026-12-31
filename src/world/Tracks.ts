import * as THREE from 'three';
import type { Uniforms } from './Environment';
import { groundAt } from './layout';

const N = 420, BALL = 0, /** seconds until the wind has smoothed a mark over */ LAST = 70;
const enum Kind { None, Foot, Tyre, Ball, Sand, Drop }

const VERT = /* glsl */ `attribute vec4 aAt,aLook,aWay; uniform float uTime; varying vec2 vP; varying vec3 vLook; flat varying int vKind;
  void main(){ vP=position.xz; int k=int(aLook.x+.5); vKind=k; float age=uTime-aLook.y; vLook=vec3(age,aLook.z,aLook.w); vec3 w;
    if(k==0||(k<3&&age>${LAST}.)||(k>3&&age>1.1)){ gl_Position=vec4(2.,2.,2.,1.); return; }
    if(k>3){ w=aAt.xyz+aWay.xyz*age-vec3(0.,4.6*age*age,0.); vec4 v=viewMatrix*vec4(w,1.); v.xy+=position.xz*aAt.w*(1.+(k==4?1.9:.6)*age); gl_Position=projectionMatrix*v; return; }
    float s=sin(aAt.w), c=cos(aAt.w); vec2 q=position.xz*aWay.xy; vec2 o=vec2(q.x*c+q.y*s,q.y*c-q.x*s); w=vec3(aAt.x+o.x,aAt.y+dot(o,aWay.zw)+.012,aAt.z+o.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FRAG = /* glsl */ `varying vec2 vP; varying vec3 vLook; flat varying int vKind; uniform vec3 uKeyCol; uniform vec3 uShadeCol;
  void main(){ float a=0.; vec3 c=vec3(.36,.24,.14); vec2 p=vP;
    if(vKind==1){ vec2 q=vec2(p.x-.10*vLook.y*p.y,p.y); float toe=length((q-vec2(0.,.34))/vec2(.86,.62)), heel=length((q+vec2(0.,.62))/vec2(.66,.36)), d=min(toe,heel); a=(1.-smoothstep(.86,1.,d))*(.30+.10*step(.5,fract(p.y*4.5))); }
    else if(vKind==2){ float e=1.-smoothstep(.80,1.,abs(p.x)); a=e*(.24+.16*step(.52,fract(p.y*2.+abs(p.x)*.9))); }
    else if(vKind==3) a=(1.-smoothstep(.55,1.,length(p)))*.42*vLook.y;
    else { float d=length(p), t=vLook.x/1.1; if(vKind==4){ c=vec3(.93,.80,.58)*mix(uShadeCol,uKeyCol,.75); a=(1.-smoothstep(.70,1.,d))*(1.-t)*.55*vLook.y; } else { c=vec3(.93,.98,1.)*mix(uShadeCol,uKeyCol,.8); a=(1.-smoothstep(.75,1.,d))*(1.-t)*.85*vLook.y; } }
    if(vKind<3) a*=vLook.y>0.&&vKind==2?vLook.y:1.; if(vKind<3) a*=1.-smoothstep(${LAST}.*.55,${LAST}.,vLook.x*vLook.z);
    if(a<.01) discard; gl_FragColor=vec4(c,a); }`;

/** Footprints, tyre marks, flying sand and spray, and the shadow of the ball: one draw call for all of it. The oldest marks make room for new ones. */
export class Tracks {
  readonly mesh: THREE.Mesh; private readonly at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); private readonly way = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); private next = 1; private dirty = false; private readonly time: { value: number };
  constructor(U: Uniforms) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), 3)); g.setIndex([0, 2, 1, 1, 2, 3]); for (const [n, a] of [['aAt', this.at], ['aLook', this.look], ['aWay', this.way]] as [string, THREE.InstancedBufferAttribute][]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = N;
    this.time = U.uTime as { value: number }; this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uKeyCol: U.uKeyCol, uShadeCol: U.uShadeCol }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1.5; this.mesh.visible = false;
  }
  private put(i: number, x: number, y: number, z: number, w: number, kind: Kind, a: number, b: number, way: [number, number, number, number]): void { this.at.setXYZW(i, x, y, z, w); this.look.setXYZW(i, kind, this.time.value, a, b); this.way.setXYZW(i, ...way); this.dirty = true; }
  private slot(): number { const i = this.next; this.next = i + 1 < N ? i + 1 : 1; return i; }
  /** Lies on the ground, half as wide as w and as long as l, tipped with the slope. */
  private lay(i: number, x: number, z: number, yaw: number, kind: Kind, w: number, l: number, a: number, b: number): void { const d = .12, y = groundAt(x, z); this.put(i, x, y, z, yaw, kind, a, b, [w, l, (groundAt(x + d, z) - groundAt(x - d, z)) / (2 * d), (groundAt(x, z + d) - groundAt(x, z - d)) / (2 * d)]); }
  /** side: -1 or 1. `wet` marks fill up sooner. */
  foot(x: number, z: number, yaw: number, side: number, wet: boolean): void { this.lay(this.slot(), x + Math.cos(yaw) * side * .085, z - Math.sin(yaw) * side * .085, yaw - side * .10, Kind.Foot, .062, .150, side, wet ? 3.5 : 1); }
  tyre(x: number, z: number, yaw: number, long: number, wide: number, wet: boolean): void { this.lay(this.slot(), x, z, yaw, Kind.Tyre, wide, long / 2, wet ? .7 : 1, wet ? 3.5 : 1); }
  /** A clod of sand, or a drop of water, thrown up. */
  spray(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, water: boolean): void { this.put(this.slot(), x, y, z, size, water ? Kind.Drop : Kind.Sand, 1, 0, [vx, vy, vz, 0]); }
  shadow(x: number, z: number, r: number, up: number): void { if (up > 4) { this.look.setX(BALL, 0); return; } const k = 1 / (1 + up * .8); this.lay(BALL, x + .5 * up * .7, z - .83 * up * .7, 0, Kind.Ball, r * .95, r * .95, k, 0); }
  update(shown: boolean): void { this.mesh.visible = shown; if (!this.dirty) return; this.dirty = false; this.at.needsUpdate = this.look.needsUpdate = this.way.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
