import * as THREE from 'three';
import { MeshBatch, FX } from './MeshBatch';
import type { Look } from './MeshBatch';

/** Its cross-sections from nose to tail: how far along, middle height, half height, half width. It faces +z and is about 3.3 metres long. */
const RIBS = [[1.52, .035, .022, .024], [1.46, .03, .075, .085], [1.33, .02, .145, .160], [1.10, .01, .222, .228], [.80, 0, .295, .282], [.42, 0, .350, .318], [.02, 0, .358, .312], [-.40, .012, .300, .246], [-.78, .030, .212, .162], [-1.08, .046, .128, .092], [-1.32, .060, .078, .052]];
/** Middle height, half height and half width at any point along the body. */
function rib(z: number): [number, number, number] { let i = 0; while (i < RIBS.length - 2 && z < RIBS[i + 1][0]) i++; const a = RIBS[i], b = RIBS[i + 1], t = Math.max(0, Math.min(1, (a[0] - z) / (a[0] - b[0]))), m = (k: number) => a[k] + (b[k] - a[k]) * t; return [m(1), m(2), m(3)]; }
/** The skin at height y, z metres along: how far out from the middle. */
const skin = (y: number, z: number): number => { const [c, h, w] = rib(z), q = (y - c) / (y < c ? h * .86 : h); return w * Math.sqrt(Math.max(0, 1 - q * q)); };

const DARK = '#27323f';
/** The whole animal: body, eight fins, eyes, gills and a toothy grin. */
export function buildShark(): MeshBatch {
  const b = new MeshBatch(() => [0, 0, 0, 0]), hide: Look = { c: '#6b8fa8', fx: FX.LEAF, ink: 'hull' }, fin: Look = { c: '#587c96', ink: 'hull' }, none = 'none' as const;   // here FX.LEAF only marks the skin that has a pale belly
  b.loft(RIBS.map(([z, y, h, w]) => Array.from({ length: 18 }, (_, i) => { const a = i / 18 * Math.PI * 2, s = Math.sin(a); return [Math.cos(a) * w, y + s * h * (s < 0 ? .86 : 1), z]; })), hide);
  /** A thin blade: sections as [x, y, front edge, length front to back, thickness], lying flat or standing up. */
  const blade = (rows: number[][], flat: boolean, k = fin) => b.loft(rows.map(([x, y, front, long, thick]) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, u = (1 - Math.cos(a)) / 2, t = Math.sin(a) * thick * (1.25 - .75 * u); return flat ? [x, y + t, front - u * long] : [x + t, y, front - u * long]; })), k);
  blade([[0, .27, .40, .74, .050], [0, .46, .20, .56, .038], [0, .63, .00, .38, .026], [0, .76, -.18, .22, .015], [0, .82, -.30, .09, .006]], false);                       // the famous one
  blade([[0, .19, -.70, .24, .022], [0, .29, -.80, .17, .013], [0, .345, -.89, .07, .005]], false);
  blade([[0, .06, -1.16, .30, .036], [0, .24, -1.33, .27, .028], [0, .44, -1.52, .21, .019], [0, .62, -1.71, .13, .010], [0, .70, -1.81, .05, .004]], false); blade([[0, .08, -1.18, .28, .034], [0, -.08, -1.33, .23, .024], [0, -.25, -1.49, .14, .012], [0, -.33, -1.58, .05, .004]], false);
  for (const s of [-1, 1]) {
    blade([[s * .20, -.13, .66, .50, .040], [s * .42, -.20, .50, .42, .030], [s * .64, -.28, .27, .30, .019], [s * .80, -.35, .06, .17, .010], [s * .86, -.375, -.05, .06, .004]], true); blade([[s * .11, -.15, -.52, .22, .020], [s * .24, -.225, -.63, .15, .011], [s * .30, -.255, -.71, .05, .004]], true);
    const ez = 1.13, ey = .085, ex = s * (skin(ey, ez) - .012); b.ball(.030, .062, .062, ex, ey, ez, { c: '#fdfaf0', ink: 'hull' }, 0, 9); b.ball(.022, .043, .043, ex + s * .017, ey - .002, ez + .010, { c: '#1a1620', ink: none }, 0, 8); b.ball(.010, .014, .014, ex + s * .035, ey + .018, ez + .024, { c: '#ffffff', ink: none }, 0, 5);
    b.bar([[ex - s * .006, ey + .062, ez - .075], [ex + s * .018, ey + .072, ez], [ex - s * .002, ey + .050, ez + .078]], .012, { c: DARK, ink: none }, 5, 6);                      // a stern eyebrow
    for (let i = 0; i < 4; i++) { const z = .74 - i * .085; b.bar([.13, .05, -.04, -.13].map((y, j) => [s * (skin(y, z) + .002), y, z - Math.abs(j - 1.5) * .012]), .0085, { c: DARK, ink: none }, 5, 6); }
  }
  const jaw: number[][] = []; for (let i = 0; i <= 14; i++) { const u = i / 7 - 1, z = 1.05 + .335 * (1 - Math.pow(Math.abs(u), 2.4)), y = -.055 + .045 * u * u; jaw.push([Math.sign(u) * (i === 7 ? 0 : skin(y, z) + .003), y, z + (i === 7 ? .025 : 0)]); }
  b.bar(jaw, .0115, { c: DARK, ink: none }, 5, 28); for (let i = 2; i <= 12; i++) { const [x, y, z] = jaw[i], l = Math.hypot(x, z - .95) || 1; b.at(x + x / l * .006, y - .004, z + (z - .95) / l * .006, 0, () => b.cyl(.017, 0, .042, 0, 0, 0, { c: '#fffdf4', ink: none }, 4), Math.PI); }
  return b;
}

/** Bends the body from side to side as it swims, then puts it where it belongs. One shark per instance. */
const RIG = /* glsl */ `
  attribute vec4 aMeta,iAt,iTurn,iSwim;   // place and size; yaw, pitch, roll, bend; stroke, colour, how wide the mouth is open
  varying float vJaw,vGape;
  /** The lower jaw swings down on its hinge; what it leaves open is painted as the inside of the mouth. */
  void swim(inout vec3 p,inout vec3 n){ vGape=iSwim.z; vJaw=aMeta.y>.5&&p.z>.81&&p.y<.005+.0595*(p.z-1.1)?1.:0.; if(vJaw>.5){ float g=iSwim.z*.80,c=cos(g),q=sin(g); vec2 h=vec2(p.y+.02,p.z-.80); p.yz=vec2(-.02+h.x*c-h.y*q,.80+h.x*q+h.y*c); n.yz=vec2(n.y*c-n.z*q,n.y*q+n.z*c); }
    float s=clamp((1.25-p.z)/3.,0.,1.1), a=iSwim.x-s*3.6, amp=.025+.21*s*s; p.x+=amp*sin(a)+iTurn.w*s*s;
    float d=-(.42*s*sin(a)-amp*3.6*cos(a)+2.*iTurn.w*s)/3.; n.z-=n.x*d; n=normalize(n);
    vec3 c=cos(iTurn.xyz), q=sin(iTurn.xyz); mat3 R=mat3(c.x,0.,-q.x,0.,1.,0.,q.x,0.,c.x)*mat3(1.,0.,0.,0.,c.y,q.y,0.,-q.y,c.y)*mat3(c.z,q.z,0.,-q.z,c.z,0.,0.,0.,1.); p=R*p*iAt.w+iAt.xyz; n=R*n; }`;
const VERT = /* glsl */ `attribute vec4 aCol; ${RIG} varying vec3 vN,vW,vO,vC; varying float vSkin,vTone;
  void main(){ vec3 p=position,n=normal; swim(p,n); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*n; vO=position; vC=aCol.rgb; vSkin=aMeta.y; vTone=iSwim.y; gl_Position=projectionMatrix*viewMatrix*w; }`;
const HULL = /* glsl */ `${RIG.replace('aMeta.y>.5&&', '').replace('vec4 aMeta,', 'vec4 ')} uniform float uUnitPx,uInkPx; varying vec3 vW;
  void main(){ vec3 p=position,n=normal; swim(p,n); vec4 w=modelMatrix*vec4(p,1.); n=normalize(mat3(modelMatrix)*n); float d=projectionMatrix[3][3]>.5?1.:distance(cameraPosition,w.xyz); w.xyz+=n*clamp(uUnitPx*d*uInkPx,.003,.045); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
/** What is under the surface takes on the colour of the water in front of it. */
const SEA = /* glsl */ `uniform float uSea,uNight; uniform vec3 uHaze;
  vec3 sea(vec3 c){ float deep=uSea-vW.y, far=distance(cameraPosition,vW); vec3 v=(cameraPosition-vW)/far, w=mix(vec3(.27,.59,.70),vec3(.09,.13,.31),uNight);
    if(deep>0.) c=mix(c,w,clamp(.30+deep*.42/max(.16,v.y),0.,.96)); return mix(c,uHaze,smoothstep(20.,120.,far)*.75); }`;
const FRAG = /* glsl */ `varying vec3 vN,vW,vO,vC; varying float vSkin,vTone,vJaw,vGape; uniform vec3 uKey,uKeyCol,uShadeCol; ${SEA}
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec3 N=normalize(vN), c=vC; if(vSkin>.5||c.b>c.r+.12) c*=vTone<.5?vec3(1.):vTone<1.5?vec3(.86,.90,.98):vec3(1.16,1.02,.90);
    if(vSkin>.5){ c*=.94+.10*vn(vO.zy*vec2(3.,9.)); float line=-.045+.030*sin(vO.z*4.6+.6)+.055*smoothstep(.8,1.4,vO.z); c=mix(vec3(.95,.94,.89),c,smoothstep(line-.008,line+.008,vO.y)); if(vGape>.02&&vJaw>.06&&vJaw<.97){ float tooth=.80+.15*abs(fract(vO.z*15.+vO.x*9.)*2.-1.); c=vJaw>tooth?vec3(.99,.98,.92):mix(vec3(.62,.20,.22),vec3(.30,.07,.11),smoothstep(.9,.4,vJaw)); } }
    vec3 L=mix(uShadeCol,uKeyCol,smoothstep(.01,.05,dot(N,uKey)))*(.92+.10*N.y); c*=min(L,vec3(1.16));
    float gloss=smoothstep(.93,.95,dot(N,normalize(uKey+normalize(cameraPosition-vW)))); c+=gloss*.22*step(.5,vSkin)*uKeyCol;
    c=mix(c,vec3(.98,.98,.94)*mix(1.,.6,uNight),(1.-smoothstep(.0,.035,abs(vW.y-uSea-.012)))*.85*step(-50.,uSea)); gl_FragColor=vec4(sea(c)*(1.+(hash(floor(gl_FragCoord.xy))-.5)*.04),1.); }`;
const INK = /* glsl */ `varying vec3 vW; uniform vec3 uInk; ${SEA} void main(){ gl_FragColor=vec4(sea(uInk),1.); }`;

/** Where one shark is and what it is doing. Angles in radians; `stroke` runs on as it swims; `tone` 0 blue, 1 slate, 2 sand. */
export interface SharkPose { x: number; y: number; z: number; size: number; yaw: number; pitch: number; roll: number; bend: number; stroke: number; tone: number; /** how wide the mouth is open, 0 to 1 */ gape?: number }
/** The light it is painted in, shared with whatever it swims in front of. `uSea` is the height of the water; far below everything when there is none. */
export type SharkLight = Record<'uKey' | 'uKeyCol' | 'uShadeCol' | 'uHaze' | 'uNight' | 'uInk' | 'uUnitPx' | 'uInkPx' | 'uSea', THREE.IUniform>;

/** Any number of sharks in two draw calls. Set the poses, then call `sync`. */
export class SharkPod {
  readonly group = new THREE.Group(); readonly poses: SharkPose[]; private readonly at: THREE.InstancedBufferAttribute; private readonly turn: THREE.InstancedBufferAttribute; private readonly swim: THREE.InstancedBufferAttribute; private readonly own: { dispose(): void }[] = [];
  constructor(n: number, light: SharkLight, /** drawn after the water, so that it shows through */ order = 0) {
    this.poses = Array.from({ length: n }, (_, i) => ({ x: 0, y: 0, z: 0, size: 1, yaw: 0, pitch: 0, roll: 0, bend: 0, stroke: i * 2.1, tone: i % 3 })); const list = () => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.at = list(); this.turn = list(); this.swim = list(); const b = buildShark();
    for (const [part, vertexShader, fragmentShader, side] of [[b.fill, VERT, FRAG, THREE.DoubleSide], [b.hull, HULL, INK, THREE.BackSide]] as const) {
      const g = MeshBatch.geometry(part), q = new THREE.InstancedBufferGeometry(); q.setIndex(g.index); for (const k of ['position', 'normal', 'aCol', 'aMeta']) if (g.attributes[k]) q.setAttribute(k, g.attributes[k]); q.setAttribute('iAt', this.at); q.setAttribute('iTurn', this.turn); q.setAttribute('iSwim', this.swim); q.instanceCount = n;
      const m = new THREE.ShaderMaterial({ uniforms: light, vertexShader, fragmentShader, side, transparent: true, depthWrite: true }), x = new THREE.Mesh(q, m); x.frustumCulled = false; x.renderOrder = order; this.own.push(q, m); this.group.add(x);
    } this.sync();
  }
  sync(): void { this.poses.forEach((p, i) => { this.at.setXYZW(i, p.x, p.y, p.z, p.size); this.turn.setXYZW(i, p.yaw, p.pitch, p.roll, p.bend); this.swim.setXYZW(i, p.stroke, p.tone, p.gape ?? 0, 0); }); this.at.needsUpdate = this.turn.needsUpdate = this.swim.needsUpdate = true; }
  dispose(): void { this.own.forEach(o => o.dispose()); this.group.removeFromParent(); }
}
