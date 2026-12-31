import * as THREE from 'three';
import { MeshBatch } from '../world/MeshBatch';
import { BIKE_COLOURS, buildSuperbike, PART } from '../world/superbike';
import type { BikeColours, BikeDecals } from '../world/superbike';
import { GRIP, gripAt, PEG, PILLION, SADDLE, SUPER } from '../world/bikeFrame';
import type { BikeFrame } from '../world/bikeFrame';
import type { BikeDesign } from '../world/bikeModels';

export { SuperbikeEngine } from '../systems/SuperbikeEngine';
export { BIKE_COLOURS, GRIP, gripAt, PEG, PILLION, SADDLE };

/** How the bike stands: angles in radians, `speed` in metres a second, `stand` 1 when it is out and 0 when folded away. */
export interface BikePose { speed: number; steer: number; lean: number; stand: number }
export interface BikeOptions extends Partial<BikeColours> { name?: string; plate?: string; /** outline width in pixels */ ink?: number }

const NOISE = `float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;
const VERT = `attribute vec4 aCol,aMeta; uniform mat4 uBones[5]; varying vec3 vN,vW; varying vec4 vCol; flat varying float vFx; varying vec2 vUv;
  void main(){ mat4 B=uBones[int(aMeta.x+.5)]; vec4 w=B*vec4(position,1.); vN=mat3(B)*normal; vW=w.xyz; vCol=aCol; vFx=aMeta.y; vUv=vec2(0.);
    #ifdef DECAL
      vUv=uv;
    #endif
    gl_Position=projectionMatrix*viewMatrix*w; }`;
const FRAG = `varying vec3 vN,vW; varying vec4 vCol; flat varying float vFx; varying vec2 vUv; uniform vec3 uKey,uKeyCol,uShadeCol; uniform float uGlow; uniform sampler2D uAtlas; ${NOISE}
  void main(){ vec3 N=normalize(vN), c=vCol.rgb; float glow=vCol.a;
    #ifdef DECAL
      vec4 t=texture2D(uAtlas,vUv); if(t.a<.35) discard; c*=t.rgb;
    #endif
    if(vFx>14.5){ vec3 r=reflect(normalize(vW-cameraPosition),N); float h=r.y+.10*sin(r.x*3.+r.z*2.);   // lacquer: hard bands of sky
      c=mix(c,c*1.55+vec3(.10,.12,.16),smoothstep(.16,.19,h)*(1.-smoothstep(.50,.53,h))); c=mix(c,vec3(.93,.95,.98),smoothstep(.60,.62,h)*(1.-smoothstep(.68,.70,h))*.50); c*=mix(.80,1.,smoothstep(-.30,-.26,h)); }
    vec3 L=mix(uShadeCol,uKeyCol,smoothstep(.01,.05,dot(N,uKey)))*(.92+.10*N.y); c*=.955+.09*vn(vW.xz*.9+vW.y*1.3); c=mix(c*min(L,vec3(1.16)),c*uGlow,glow);
    gl_FragColor=vec4(c*(1.+(hash(floor(gl_FragCoord.xy))-.5)*.045),1.); }`;
const HULL = `attribute vec4 aMeta; uniform mat4 uBones[5]; uniform vec2 uRes; uniform float uInkPx;
  void main(){ mat4 B=uBones[int(aMeta.x+.5)]; vec3 w=(B*vec4(position,1.)).xyz, n=normalize(mat3(B)*normal); float s=length(B[0].xyz), px=2./(projectionMatrix[1][1]*uRes.y)*(projectionMatrix[3][3]>.5?1.:distance(cameraPosition,w));
    w+=n*clamp(px*uInkPx,.002*s,.030*s); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const EDGE = `attribute vec3 aA,aB; attribute vec4 aMeta; uniform mat4 uBones[5]; uniform vec2 uRes; uniform float uInkPx;
  void main(){ mat4 M=uBones[int(aMeta.x+.5)]; float s=length(M[0].xyz); vec3 a=(M*vec4(aA,1.)).xyz, b=(M*vec4(aB,1.)).xyz; a+=normalize(cameraPosition-a)*.006*s; b+=normalize(cameraPosition-b)*.006*s;
    vec4 va=viewMatrix*vec4(a,1.), vb=viewMatrix*vec4(b,1.); if(va.z>-.05||vb.z>-.05){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec4 ca=projectionMatrix*va, cb=projectionMatrix*vb, c=mix(ca,cb,position.x); vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.);
    c.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.5)*uInkPx*(aMeta.z>.5?.62:1.)*2./uRes*c.w; gl_Position=c; }`;
const INK = 'uniform vec3 uInk; void main(){ gl_FragColor=vec4(uInk,1.); }';

/** The number plate, the name on the fairing and the dashboard, drawn on one small canvas. */
function stickers(name: string, plate: string, accent: string, dark: boolean): { map: THREE.CanvasTexture; uv: BikeDecals } {
  const e = document.createElement('canvas'); e.width = 512; e.height = 256; const c = e.getContext('2d')!, font = '"Nunito Variable","Nunito","Segoe UI",system-ui,sans-serif', uv = (x: number, y: number, w: number, h: number) => [x / 512, 1 - (y + h) / 256, (x + w) / 512, 1 - y / 256];
  const word = (s: string, x: number, y: number, size: number, col: string, max: number) => { c.font = `900 ${size}px ${font}`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, max); }, card = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill(); };
  card(4, 4, 240, 80, '#f6e7bf'); word(plate, 124, 46, 50, '#2a1a14', 220); c.save(); c.transform(1, 0, -.22, 1, 30, 0); word(name, 376, 46, 66, dark ? '#e9edf2' : '#2a1a14', 220); c.restore();
  card(4, 100, 256, 128, '#14161f'); c.strokeStyle = accent; c.lineWidth = 14; c.beginPath(); c.arc(76, 180, 48, Math.PI, Math.PI * 1.75); c.stroke(); word('N', 76, 184, 48, '#e9ffd0', 60); word('000', 184, 160, 52, '#fff', 110); word('BOOST', 184, 204, 24, accent, 110);
  const map = new THREE.CanvasTexture(e); map.anisotropy = 8; return { map, uv: { plate: uv(4, 4, 240, 80), name: uv(262, 8, 240, 76), dash: uv(4, 100, 256, 128) } };
}

/**
 * The motorbike as a THREE.Group for any three.js scene: move, turn or scale `group` like any other object.
 * It faces +z, stands on y = 0, +x is the rider's left, and is about 2 metres long.
 */
export class BikeModel {
  readonly group = new THREE.Group(); readonly pose: BikePose = { speed: 0, steer: 0, lean: 0, stand: 1 };
  readonly uniforms; private readonly bones = Array.from({ length: 5 }, () => new THREE.Matrix4()); private readonly local = Array.from({ length: 5 }, () => new THREE.Matrix4()); private spin = 0; private readonly frame: BikeFrame; private readonly own: { dispose(): void }[] = [];

  constructor(o: BikeOptions = {}, design?: BikeDesign) {
    this.frame = design?.frame ?? SUPER;
    const colours = { paint: o.paint ?? BIKE_COLOURS.paint, accent: o.accent ?? BIKE_COLOURS.accent }, art = stickers(o.name ?? 'ABRASH', o.plate ?? 'ABR 130', colours.accent, parseInt(colours.paint.slice(3, 5), 16) < 150), b = new MeshBatch(() => [0, 0, 0, 0]); { const on = (part: number, fn: (b: MeshBatch) => void) => b.withBone(part, () => fn(b)); if (design) design.build(on); else buildSuperbike(on, art.uv, colours); }
    const v3 = (h: string) => new THREE.Vector3(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
    const U = this.uniforms = { uBones: { value: this.bones }, uRes: { value: new THREE.Vector2(1, 1) }, uInkPx: { value: o.ink ?? 1.5 }, uInk: { value: v3('#2a1a14') }, uAtlas: { value: art.map }, uGlow: { value: 1 }, /** towards the sun */ uKey: { value: new THREE.Vector3(.55, .72, .42).normalize() }, uKeyCol: { value: new THREE.Vector3(1.10, 1.02, .88) }, uShadeCol: { value: new THREE.Vector3(.62, .60, .78) } };
    const size = new THREE.Vector2(), add = (g: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, side: THREE.Side, defines = {}) => { const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines }), x = new THREE.Mesh(g, m); x.frustumCulled = false; this.own.push(g, m); this.group.add(x); return x; };
    const all = [add(MeshBatch.geometry(b.fill), VERT, FRAG, THREE.DoubleSide), add(MeshBatch.geometry(b.hull), HULL, INK, THREE.BackSide), add(b.edgeGeometry(), EDGE, INK, THREE.DoubleSide), add(MeshBatch.geometry(b.decals), VERT, FRAG, THREE.DoubleSide, { DECAL: '' })]; this.own.push(art.map);
    for (const m of all) m.onBeforeRender = r => { const t = r.getRenderTarget(); if (t) U.uRes.value.set(t.width, t.height); else U.uRes.value.copy(r.getDrawingBufferSize(size)); this.local.forEach((l, i) => this.bones[i].multiplyMatrices(this.group.matrixWorld, l)); };
    this.update(0);
  }
  /** Call once a frame, after changing `pose`. */
  update(dt: number): void {
    const { pose: p, local: L } = this, { front: F, rear: R, stem: STEM, rake: RAKE, stand: STAND } = this.frame, T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z), about = (v: THREE.Vector3, m: THREE.Matrix4) => T(v.x, v.y, v.z).multiply(m).multiply(T(-v.x, -v.y, -v.z)); this.spin = (this.spin + p.speed * dt / F.r) % (Math.PI * 200);
    L[PART.BODY].makeRotationZ(p.lean); L[PART.BARS].copy(L[0]).multiply(about(STEM, new THREE.Matrix4().makeRotationAxis(RAKE, p.steer))); L[PART.FRONT].copy(L[1]).multiply(about(new THREE.Vector3(0, F.r, F.z), new THREE.Matrix4().makeRotationX(this.spin)));
    L[PART.REAR].copy(L[0]).multiply(about(new THREE.Vector3(0, R.r, R.z), new THREE.Matrix4().makeRotationX(this.spin * F.r / R.r))); L[PART.STAND].copy(L[0]).multiply(about(STAND, new THREE.Matrix4().makeRotationX((1 - p.stand) * 1.45)));
  }
  dispose(): void { for (const d of this.own) d.dispose(); this.group.removeFromParent(); }
}
/** The same thing as a function: `const bike = createBike({ accent: '#e0452f', name: 'MY BIKE' }); scene.add(bike.group);` */
export const createBike = (o?: BikeOptions): BikeModel => new BikeModel(o);
