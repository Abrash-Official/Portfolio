import * as THREE from 'three';
import { MeshBatch } from '../world/MeshBatch';
import * as P from '../world/beachProps';

type UV = [number, number, number, number];
/** Every piece, by name. Each stands on y = 0 round its own origin and faces +z, in metres. */
const PIECES = {
  palm: (b: MeshBatch) => P.palm(b), umbrella: (b: MeshBatch) => P.umbrella(b), deckchair: (b: MeshBatch) => P.deckChair(b), towel: (b: MeshBatch) => P.towel(b), hammock: (b: MeshBatch) => { P.hammock(b, 4); for (const s of [-1, 1]) b.at(2 * s, 0, 0, s, () => P.palm(b, 4.4, .7, s + 2)); },
  juicebar: (b: MeshBatch, uv: Record<string, UV>) => { P.juiceBar(b, 0, uv.juice); for (const s of [-1, 1]) b.at(1.05 * s, 0, 1.68, 0, () => P.barStool(b)); }, campfire: (b: MeshBatch) => { P.campfire(b); b.at(0, 0, -1.75, 0, () => P.logSeat(b)); for (const s of [-1, 1]) b.at(1.85 * s, 0, .1, Math.PI / 2, () => P.logSeat(b)); },
  log: (b: MeshBatch) => P.logSeat(b), lifeguard: (b: MeshBatch) => P.lifeguard(b), volleyball: (b: MeshBatch) => P.volleyNet(b), rowboat: (b: MeshBatch) => P.rowboat(b), surfboards: (b: MeshBatch) => { P.surfboard(b); b.at(-.75, 0, .05, .25, () => P.surfboard(b, '#e0523f', '#fbf1dc')); b.at(.75, 0, .05, -.25, () => P.surfboard(b, '#f4bd4a', '#3f7fb5')); },
  sandcastle: (b: MeshBatch) => { P.sandcastle(b); b.at(1.0, 0, .3, 0, () => P.bucket(b)); b.at(1.3, 0, 0, .8, () => P.spade(b), .25); }, coolbox: (b: MeshBatch) => P.coolBox(b), torch: (b: MeshBatch) => P.torch(b), sign: (b: MeshBatch, uv: Record<string, UV>) => P.beachSign(b, uv.beach, uv.home), lifebuoy: (b: MeshBatch) => b.at(0, .34, 0, 0, () => P.lifebuoy(b)), driftwood: (b: MeshBatch) => P.driftwood(b),
  crab: (b: MeshBatch) => P.crab(b), starfish: (b: MeshBatch) => P.starfish(b), shells: (b: MeshBatch) => { P.shell(b); b.at(.22, 0, .05, .6, () => P.shell(b, 1, '#fbeedd')); }, coconut: (b: MeshBatch) => P.coconut(b, 0, 0, 0),
};
export type PieceName = keyof typeof PIECES;
export const BEACH_PIECES = Object.keys(PIECES) as PieceName[];
/** One piece at a place: x, z, and which way it faces in radians. */
export interface Placed { name: PieceName; x?: number; z?: number; yaw?: number }
/** A ready-made corner of beach. */
export const BEACH_SCENE: Placed[] = [{ name: 'hammock', x: -5.2, z: -3.4, yaw: .25 }, { name: 'juicebar', x: 3.4, z: -3.2, yaw: -.35 }, { name: 'umbrella', x: -1.6, z: .8, yaw: .4 }, { name: 'deckchair', x: -2.5, z: 1.1 }, { name: 'deckchair', x: -.7, z: 1.1 }, { name: 'towel', x: .7, z: 1.5, yaw: -.2 }, { name: 'campfire', x: -5.6, z: 1.6 }, { name: 'surfboards', x: 7.0, z: -1.6, yaw: -.4 }, { name: 'rowboat', x: 5.6, z: 2.6, yaw: 1.0 }, { name: 'sandcastle', x: .4, z: 3.8, yaw: .3 }, { name: 'coolbox', x: -3.6, z: .4, yaw: .5 }, { name: 'torch', x: 1.2, z: -1.2 }, { name: 'crab', x: 2.6, z: 3.6, yaw: -.6 }, { name: 'starfish', x: -1.8, z: 4.4, yaw: .8 }, { name: 'shells', x: -3.0, z: 4.0 }, { name: 'driftwood', x: 3.2, z: 5.0, yaw: .2 }];

const NOISE = `float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;
const WIND = `uniform float uTime,uFire; vec3 wind(vec3 p,float fx,float id){ if(abs(fx-1.)<.5){ float s=uTime*1.3+p.x*.7+p.z*.5; p+=vec3(sin(s),.35*sin(s*1.7+1.),cos(s*.8))*.022*clamp(p.y,0.,3.); }
    if(abs(fx-17.)<.5){ float y=p.y, h=clamp(y-.05,0.,1.2); if(id>29.5){ float q=fract(uTime*(.34+.05*fract(id*.37))+id*.377); p+=vec3(sin(uTime*2.1+id*3.)*.16*q,q*1.35,cos(uTime*1.7+id*5.)*.16*q); }   // sparks
      else { float t=uTime*(5.2+fract(id*.618)*2.4)+id*2.3, s=h*h; p.xz+=vec2(sin(t-y*5.),cos(t*.83-y*4.))*.085*s; p.y+=h*(.13*sin(t*1.35)+.07*sin(t*2.7+1.)); } if(uFire<.5)p=vec3(0.); } return p; }`;
const VERT = `attribute vec4 aCol,aMeta; ${WIND} varying vec3 vN,vW,vO; varying vec4 vCol; flat varying float vFx,vId; varying vec2 vUv;
  void main(){ vec4 w=modelMatrix*vec4(wind(position,aMeta.y,aMeta.z),1.); vN=mat3(modelMatrix)*normal; vW=w.xyz; vO=position; vCol=aCol; vFx=aMeta.y; vId=aMeta.z; vUv=vec2(0.);
    #ifdef DECAL
      vUv=uv;
    #endif
    gl_Position=projectionMatrix*viewMatrix*w; }`;
const FRAG = `varying vec3 vN,vW,vO; varying vec4 vCol; flat varying float vFx,vId; varying vec2 vUv; uniform vec3 uKey,uKeyCol,uShadeCol; uniform float uTime; uniform sampler2D uAtlas; ${NOISE}
  void main(){ vec3 N=normalize(vN), c=vCol.rgb; float glow=vCol.a;
    #ifdef DECAL
      vec4 t=texture2D(uAtlas,vUv); if(t.a<.35) discard; c*=t.rgb;
    #endif
    if(abs(vFx-7.)<.5) c*=.95+.09*vn(vec2((vO.x+vO.z)*1.8,vO.y*1.8)*vec2(1.,7.));
    if(abs(vFx-1.)<.5){ float up=dot(N,normalize(vec3(-.3,.9,.35)))+(vn(vO.xz*7.+vO.y*5.)-.5)*.75; c=mix(c*vec3(.72,.80,.84),c,smoothstep(-.25,-.18,up)); c=mix(c,c*vec3(1.24,1.18,.86),smoothstep(.52,.58,up)); }
    if(abs(vFx-17.)<.5){ float h=vW.y+.10*vn(vec2(vO.x*7.+vId*3.,vO.y*5.-uTime*3.6)); c=mix(mix(vec3(1.,.90,.52),vec3(1.,.72,.26),smoothstep(.15,.18,h)),c,smoothstep(.33,.37,h)); c=mix(c,vec3(.90,.27,.12),smoothstep(.72,.78,h)*step(vId,29.)*.8); }
    vec3 L=mix(uShadeCol,uKeyCol,smoothstep(.01,.05,dot(N,uKey)))*(.92+.10*N.y); c*=.955+.09*vn(vW.xz*.9+vW.y*1.3); c=mix(c*min(L,vec3(1.16)),c,glow);
    gl_FragColor=vec4(c*(1.+(hash(floor(gl_FragCoord.xy))-.5)*.045),1.); }`;
const HULL = `attribute vec4 aMeta; ${WIND} uniform vec2 uRes; uniform float uInkPx;
  void main(){ vec3 w=(modelMatrix*vec4(wind(position,aMeta.y,aMeta.z),1.)).xyz, n=normalize(mat3(modelMatrix)*normal); float s=length(modelMatrix[0].xyz), px=2./(projectionMatrix[1][1]*uRes.y)*(projectionMatrix[3][3]>.5?1.:distance(cameraPosition,w)); w+=n*clamp(px*uInkPx,.002*s,.036*s); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const EDGE = `attribute vec3 aA,aB; attribute vec4 aMeta; uniform vec2 uRes; uniform float uInkPx;
  void main(){ vec3 a=(modelMatrix*vec4(aA,1.)).xyz, b=(modelMatrix*vec4(aB,1.)).xyz; a+=normalize(cameraPosition-a)*.012; b+=normalize(cameraPosition-b)*.012; vec4 va=viewMatrix*vec4(a,1.), vb=viewMatrix*vec4(b,1.); if(va.z>-.05||vb.z>-.05){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec4 ca=projectionMatrix*va, cb=projectionMatrix*vb, c=mix(ca,cb,position.x); vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); c.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.5)*uInkPx*(aMeta.z>.5?.62:1.)*2./uRes*c.w; gl_Position=c; }`;
const INK = 'uniform vec3 uInk; void main(){ gl_FragColor=vec4(uInk,1.); }';
function signs(): { map: THREE.CanvasTexture; uv: Record<string, UV> } {
  const e = document.createElement('canvas'); e.width = 512; e.height = 512; const c = e.getContext('2d')!, font = '"Nunito Variable","Nunito","Segoe UI",system-ui,sans-serif', uv: Record<string, UV> = {}; [['beach', 'BEACH', '#dcb684', '#5a3620', 78], ['juice', 'FRESH COCONUTS', '#3f9c9a', '#fff3d6', 50], ['home', 'HOME', '#3f9c9a', '#fff3d6', 78]].forEach(([id, s, back, ink, size], i) => { const y = 4 + i * 110; c.fillStyle = back as string; c.fillRect(4, y, 500, 100); c.fillStyle = ink as string; c.font = `900 ${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s as string, 254, y + 53, 470); uv[id as string] = [6 / 512, 1 - (y + 98) / 512, 502 / 512, 1 - (y + 2) / 512]; });
  const map = new THREE.CanvasTexture(e); map.anisotropy = 8; return { map, uv };
}

/** One piece, or many merged into one, as a THREE.Group: at most four draw calls however many pieces there are. */
export class BeachModel {
  readonly group = new THREE.Group(); readonly uniforms; private readonly own: { dispose(): void }[] = [];
  constructor(what: PieceName | Placed[] = 'palm', o: { /** outline width in pixels */ ink?: number } = {}) {
    const art = signs(), b = new MeshBatch(() => [0, 0, 0, 0]); for (const q of typeof what === 'string' ? [{ name: what } as Placed] : what) b.at(q.x ?? 0, 0, q.z ?? 0, q.yaw ?? 0, () => PIECES[q.name](b, art.uv));
    const U = this.uniforms = { uTime: { value: 0 }, /** 1 the campfire burns, 0 it is out */ uFire: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) }, uInkPx: { value: o.ink ?? 1.5 }, uInk: { value: new THREE.Vector3(.165, .102, .078) }, uAtlas: { value: art.map }, /** towards the sun */ uKey: { value: new THREE.Vector3(-.36, .72, .60).normalize() }, uKeyCol: { value: new THREE.Vector3(1.10, 1.02, .88) }, uShadeCol: { value: new THREE.Vector3(.68, .63, .74) } }, size = new THREE.Vector2(); this.own.push(art.map);
    const add = (g: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, side: THREE.Side, defines = {}) => { const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines }), x = new THREE.Mesh(g, m); x.frustumCulled = false; x.onBeforeRender = r => { const t = r.getRenderTarget(); if (t) U.uRes.value.set(t.width, t.height); else U.uRes.value.copy(r.getDrawingBufferSize(size)); }; this.own.push(g, m); this.group.add(x); };
    add(MeshBatch.geometry(b.fill), VERT, FRAG, THREE.DoubleSide); if (b.hull.idx.length) add(MeshBatch.geometry(b.hull), HULL, INK, THREE.BackSide); if (b.edgeMeta.length) add(b.edgeGeometry(), EDGE, INK, THREE.DoubleSide); if (b.decals.idx.length) add(MeshBatch.geometry(b.decals), VERT, FRAG, THREE.DoubleSide, { DECAL: '' });
  }
  /** Call once a frame: leaves sway and the fire burns. */
  update(dt: number): void { this.uniforms.uTime.value += dt; }
  dispose(): void { for (const d of this.own) d.dispose(); this.group.removeFromParent(); }
}
/** `const palm = createBeach('palm')`, or a whole scene: `createBeach([{ name:'umbrella', x:2 }, { name:'towel', z:1 }])`. */
export const createBeach = (what?: PieceName | Placed[], o?: { ink?: number }): BeachModel => new BeachModel(what, o);
