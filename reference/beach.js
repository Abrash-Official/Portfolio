/* =====================================================================
   GHIBLI BEACH: palms, sunshades, deck chairs, a juice bar, a campfire,
   a rowing boat and more. No model or image downloads: every shape is
   built in code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/beachProps.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy beach.js next to your code):
     import { createBeach, BEACH_PIECES, BEACH_SCENE } from './beach.js';
     const palm = createBeach('palm');           one piece; BEACH_PIECES lists the names
     scene.add(palm.group);                      a normal THREE.Group: move, turn, scale it
     palm.update(dt);                            once a frame: leaves sway, the fire burns
     palm.uniforms.uKey.value                    direction to the sun
     fire.uniforms.uFire.value = 0;              puts the campfire out, 1 lights it
     palm.dispose();
   MANY PIECES IN FOUR DRAW CALLS:
     createBeach([{ name:'umbrella', x:2, z:0, yaw:.4 }, { name:'towel', x:3 }]);
     createBeach(BEACH_SCENE);                   a ready-made corner of beach
   Pieces stand on y = 0, face +z and are in metres.
   AS A PICTURE ON A PAGE: <iframe src="beach.html?embed&piece=palm"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/beachModel.ts
import * as THREE3 from "three";

// src/world/MeshBatch.ts
import * as THREE2 from "three";

// src/world/fx.ts
var FX = { NONE: 0, LEAF: 1, PLANKS: 2, TILES: 3, CONCRETE: 4, CARPET: 5, GRASS: 6, GRAIN: 7, LED: 8, ROCK: 9, PAVING: 10, NEON: 11, GOLD: 12, SHINGLE: 13, BRICK: 14, GLOSS: 15, SAND: 16, FLAME: 17, ROAD: 18 };

// src/world/materials.ts
import * as THREE from "three";
var MAT = {
  PLASTER: 0,
  WOOD: 1,
  TILE: 2,
  CONCRETE: 3,
  FABRIC: 4,
  CARPET: 5,
  LEATHER: 6,
  RUBBER: 7,
  METAL: 8,
  CHROME: 9,
  PAINT: 10,
  PLASTIC: 11,
  ROCK: 12,
  BRICK: 13,
  CLAY: 14,
  GRASS: 15,
  SAND: 16,
  ASPHALT: 17,
  BARK: 18,
  LEAF: 19,
  CARBON: 20,
  PLAIN: 21,
  GOLD: 22,
  /** wood whose grain runs upwards */
  POST: 23
};
var TABLE = [
  [1.1, 0.55, 0.5, 1, 0, 0],
  [1.3, 0.65, 0.62, 1, 0, 0.1],
  [0.9, 0.35, 0.4, 1, 0, 0.3],
  [1.6, 0.7, 0.7, 1, 0, 0],
  [0.1, 0.75, 0.5, 1, 0, 0],
  [0.2, 0.85, 0.52, 1, 0, 0],
  [0.22, 0.75, 0.55, 1, 0, 0.06],
  [0.2, 0.55, 0.4, 1, 0, 0],
  [0.45, 0.35, 0.45, 1, 0.85, 0],
  [0.6, 0.1, 0.15, 1, 1, 0],
  [0.3, 0.1, 0.18, 1, 0.25, 1],
  [0.22, 0.3, 0.25, 1, 0, 0],
  [1.5, 1.1, 0.9, 1, 0, 0],
  [0.6, 0.8, 0.7, 1, 0, 0],
  [0.5, 0.55, 0.6, 1, 0, 0],
  [1.2, 0.8, 0.7, 1, 0, 0],
  [0.7, 0.6, 0.4, 1, 0, 0],
  [0.55, 0.9, 0.6, 1, 0, 0],
  [0.7, 1.2, 1, 1, 0, 0],
  [0.95, 1.1, 0.85, 1, 0, 0],
  [0.055, 0.45, 0.7, 1, 0.1, 1],
  [1, 0, 0, 1, 0, 0],
  [0.35, 0.22, 0.3, 0.8, 1, 0],
  [1.3, 0.7, 0.85, 1, 0, 0.1]
];
var LAYER = TABLE.map((_, i) => i === MAT.GOLD ? MAT.METAL : i === MAT.POST ? MAT.WOOD : i);
var BY_FX = { [FX.LEAF]: MAT.LEAF, [FX.PLANKS]: MAT.WOOD, [FX.TILES]: MAT.TILE, [FX.CONCRETE]: MAT.CONCRETE, [FX.CARPET]: MAT.CARPET, [FX.GRASS]: MAT.GRASS, [FX.GRAIN]: MAT.WOOD, [FX.LED]: MAT.PLASTIC, [FX.ROCK]: MAT.ROCK, [FX.PAVING]: MAT.CONCRETE, [FX.NEON]: MAT.PLAIN, [FX.GOLD]: MAT.GOLD, [FX.SHINGLE]: MAT.CLAY, [FX.BRICK]: MAT.BRICK, [FX.GLOSS]: MAT.PAINT, [FX.SAND]: MAT.SAND, [FX.FLAME]: MAT.PLAIN, [FX.ROAD]: MAT.ASPHALT };
function madeOf(fx, r, g, b, glow, soft) {
  const known = BY_FX[fx];
  if (known !== void 0) return known;
  if (glow > 0.25) return MAT.PLAIN;
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), pale = hi - lo < 0.13 * hi + 0.012 && b >= r - 4e-3;
  if (pale && hi > 0.74 && hi < 0.96) return MAT.CHROME;
  if (pale && hi > 0.3) return hi < 0.96 ? MAT.METAL : soft ? MAT.FABRIC : MAT.PLASTER;
  if (hi < 0.3) return MAT.PLASTIC;
  return soft ? MAT.FABRIC : MAT.PLASTER;
}
var list = (k) => TABLE.map((t) => t[k].toFixed(3)).join(",");
var PBR_GLSL = (
  /* glsl */
  `
  uniform sampler2DArray uPbr; uniform float uFine,uNight;
  const float M_SIZE[${TABLE.length}]=float[](${list(0)}), M_RELIEF[${TABLE.length}]=float[](${list(1)}), M_TONE[${TABLE.length}]=float[](${list(2)}), M_ROUGH[${TABLE.length}]=float[](${list(3)}), M_METAL[${TABLE.length}]=float[](${list(4)}), M_COAT[${TABLE.length}]=float[](${list(5)}), M_LAYER[${TABLE.length}]=float[](${LAYER.map((l) => l.toFixed(1)).join(",")});
  struct Surf { vec3 n; float rough, tone; };
  /* p: the spot on the thing itself, n: which way it faces there. Three flat projections, each only where it counts. */
  /* dx, dy: how p changes from pixel to pixel. Worked out by the caller: inside an if it would make the card run both sides of it. */
  Surf surf(int m,vec3 p,vec3 n,vec3 dx,vec3 dy,bool fine){
    float s=1./M_SIZE[m], l=M_LAYER[m]; p*=s; dx*=s; dy*=s; if(m==${MAT.POST}||m==${MAT.BARK}){ p=p.yxz; n=n.yxz; dx=dx.yxz; dy=dy.yxz; }
    vec3 w=abs(n); if(!fine) w=w.x>w.y&&w.x>w.z?vec3(1.,0.,0.):w.y>w.z?vec3(0.,1.,0.):vec3(0.,0.,1.); else { w*=w; w*=w; w*=w; } w/=w.x+w.y+w.z;
    w*=step(.12,w); w/=w.x+w.y+w.z; float lod=max(0.,.25*log2(dot(dx,dx)*dot(dy,dy)+1e-20)+(textureSize(uPbr,0).x>300?9.:8.)-.1);   // halfway between the long and the short side of a pixel
    vec3 t=vec3(0.); vec2 rt=vec2(0.);
    if(w.x>.12){ vec4 q=textureLod(uPbr,vec3(p.zy,l),lod); q.xy=q.xy*2.-1.; t+=w.x*vec3(0.,q.y,q.x); rt+=w.x*q.zw; }
    if(w.y>.12){ vec4 q=textureLod(uPbr,vec3(p.xz,l),lod); q.xy=q.xy*2.-1.; t+=w.y*vec3(q.x,0.,q.y); rt+=w.y*q.zw; }
    if(w.z>.12){ vec4 q=textureLod(uPbr,vec3(p.xy,l),lod); q.xy=q.xy*2.-1.; t+=w.z*vec3(q.x,q.y,0.); rt+=w.z*q.zw; }
    n=n-t*M_RELIEF[m]*1.6; if(m==${MAT.POST}||m==${MAT.BARK}) n=n.yxz;
    return Surf(normalize(n),clamp(rt.x*M_ROUGH[m],.05,1.),mix(1.,rt.y*2.,M_TONE[m])); }
  /* what a shiny thing sees: sky, a bright horizon, the ground; softer the rougher it is. Indoors: a pale ceiling and a row of windows. */
  vec3 envAt(vec3 r,float rough,float room,vec3 sun,vec3 shade,vec3 inside,vec3 haze){
    vec3 outside=vec3(0.), indoors=vec3(0.);
    if(room<.99){ float soft=.02+rough*.9, up=smoothstep(-soft,soft,r.y+.10*(1.-rough)*sin(r.x*3.+r.z*2.)-.02);
    vec3 zen=mix(vec3(.52,.74,.90),vec3(.10,.13,.34),uNight), land=shade*vec3(.50,.45,.42), sky=mix(haze,zen,smoothstep(-.05,.75+rough*.4,r.y));
    sky+=(1.-rough)*.30*(1.-uNight)*smoothstep(.60,.66,r.y)*(1.-smoothstep(.76,.84,r.y));   // a bank of cloud
    outside=mix(land,sky,up); }
    if(room>.01){ float a=atan(r.x,r.z)*1.9099, pane=smoothstep(.5,.5-.06-rough*.44,abs(fract(a)-.5)*1.25)*smoothstep(-.10-rough*.3,.02,r.y)*(1.-smoothstep(.42,.50+rough*.4,r.y));
    indoors=inside*(.50+.34*smoothstep(-.6,.9,r.y))+mix(vec3(1.,.93,.78),vec3(.16,.20,.42),uNight)*pane*.55*(1.-.6*rough); }
    return mix(outside,indoors,room); }
  float ggx(float nh,float a){ float d=(nh*a*a-nh)*nh+1.; return a*a/(3.1416*d*d+1e-5); }
  /* light thrown back: the sun as a highlight, everything else as a reflection. base: its colour, lit: is the sun on it, lamp: what the lamps give here */
  vec3 shine(vec3 n,vec3 v,vec3 key,vec3 f0,float rough,float lit,vec3 sun,vec3 lamp,vec3 env){
    vec3 h=normalize(v+key); float a=max(rough*rough,.004), nv=clamp(dot(n,v),.02,1.), nl=clamp(dot(n,key),0.,1.), k=a*.5, vis=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)+1e-4), f=pow(1.-clamp(dot(v,h),0.,1.),5.);
    vec3 c=min(ggx(clamp(dot(n,h),0.,1.),a)*vis*nl,6.)*(f0+(1.-f0)*f)*sun*lit;
    vec3 hl=normalize(v+vec3(0.,1.,0.)); c+=min(ggx(clamp(dot(n,hl),0.,1.),max(a,.03)),4.)*.22*f0*lamp;   // lamps hang overhead
    vec3 fe=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.); return c+env*fe*mix(1.,.55,rough); }`
);
var DRAW = (
  /* glsl */
  `
  precision highp float; varying vec2 vUv;
  float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
  /* everything repeats after n cells, so the tiles join */
  float no(vec2 p,vec2 n){ vec2 i=floor(p), f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,n), b=mod(i+1.,n); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
  float fbm(vec2 u,vec2 n,int o){ float s=0., a=.5, t=0.; for(int i=0;i<6;i++){ if(i>=o)break; s+=a*no(u*n+float(i)*0.,n); t+=a; a*=.5; n*=2.; } return s/t; }
  /* nearest and second nearest of scattered points, and a number of its own for each */
  vec3 cells(vec2 u,vec2 n,float jit){ vec2 p=u*n, i=floor(p), f=p-i; vec3 r=vec3(9.,9.,0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), c=mod(i+g,n), o=.5+(h2(c)-.5)*jit, d=g+o-f; float l=dot(d,d); if(l<r.x) r=vec3(l,r.x,h1(c+7.)); else if(l<r.y) r.y=l; } return vec3(sqrt(r.xy),r.z); }
  float ridge(vec2 u,vec2 n,int o){ float s=0., a=.5, t=0.; for(int i=0;i<6;i++){ if(i>=o)break; s+=a*(1.-abs(no(u*n,n)*2.-1.)); t+=a; a*=.5; n*=2.; } return s/t; }
  /* height, roughness, tone (.5 = as it is) */
  vec3 make(vec2 u){
    #if LAYER==${MAT.PLASTER}
       float a=fbm(u,vec2(5.),5), b=fbm(u+.3,vec2(28.),3), s=ridge(u,vec2(3.,9.),3); return vec3(a*.55+b*.25+s*.30,.80+.14*b,.46+.08*a);
    #endif
    #if LAYER==${MAT.WOOD}
       float w=fbm(u,vec2(2.,4.),4), y=u.y*9.+w*3.2, r=fract(y), ring=smoothstep(0.,.72,r)*(1.-smoothstep(.80,1.,r)), fib=no(u*vec2(6.,220.),vec2(6.,220.)), pore=smoothstep(.74,.92,no(u*vec2(14.,160.)+3.,vec2(14.,160.)));
      vec2 k=u-vec2(.31,.62); k=abs(k); k=min(k,1.-k); float kn=length(k*vec2(5.,11.)), knot=exp(-kn*kn*1.6); return vec3(ring*.35+fib*.22-pore*.5-knot*.35,.50+.16*pore+.10*(1.-ring),.47+.13*(ring-.5)+.07*(fib-.5)-.12*pore-.20*knot*(.6+.4*sin(kn*22.)));
    #endif
    #if LAYER==${MAT.TILE}
       float a=fbm(u,vec2(3.),4), v=ridge(u+.2,vec2(3.,2.),5); return vec3(a*.30,.15+.16*fbm(u,vec2(9.),3),.50+.05*(a-.5)-.14*smoothstep(.80,.95,v));
    #endif
    #if LAYER==${MAT.CONCRETE}
       float a=fbm(u,vec2(4.),6), p=smoothstep(.24,.10,cells(u,vec2(34.),1.).x)*step(.72,cells(u,vec2(34.),1.).z), g=no(u*190.,vec2(190.)); return vec3(a*.5+g*.10-p*.7,.76+.16*a,.44+.13*a+.04*(g-.5)-.16*p);
    #endif
    #if LAYER==${MAT.FABRIC}
       vec2 p=u*vec2(16.), i=floor(p), f=p-i; float over=mod(i.x+i.y,2.), a=sin(f.x*3.1416), b=sin(f.y*3.1416), th=over>.5?a*(.55+.45*b):b*(.55+.45*a), fz=no((over>.5?u.yx:u)*vec2(240.,60.),vec2(240.,60.)); return vec3(th*.8+fz*.16,.86+.10*(1.-th),.38+.16*th+.06*(fz-.5)+.05*(h1(mod(i,16.))-.5));
    #endif
    #if LAYER==${MAT.CARPET}
       vec3 c=cells(u,vec2(22.),.9); float t=1.-smoothstep(0.,.75,c.x), f=no(u*150.,vec2(150.)); return vec3(t*.9+f*.25,.95,.34+.22*t+.07*(f-.5)+.06*(c.z-.5));
    #endif
    #if LAYER==${MAT.LEATHER}
       vec3 c=cells(u+(fbm(u,vec2(6.),3)-.5)*.05,vec2(20.),1.); float e=smoothstep(0.,.30,c.y-c.x), w=ridge(u,vec2(3.),3); return vec3(e*.7+.3*(1.-c.x)-.5*smoothstep(.86,.97,w),.40+.24*(1.-e)+.08*c.z,.44+.09*e-.07*smoothstep(.86,.97,w));
    #endif
    #if LAYER==${MAT.RUBBER}
       float a=no(u*120.,vec2(120.)), b=fbm(u,vec2(6.),4); return vec3(a*.3+b*.3,.72+.16*b,.47+.06*a);
    #endif
    #if LAYER==${MAT.METAL}
       float s=no(u*vec2(3.,260.),vec2(3.,260.))*.6+no(u*vec2(7.,140.),vec2(7.,140.))*.4, d=fbm(u,vec2(5.),4), sc=smoothstep(.965,1.,ridge(u*1.,vec2(4.,3.),2)); return vec3(s*.35-sc*.5,.27+.16*s+.12*d,.46+.07*s-.04*d);
    #endif
    #if LAYER==${MAT.CHROME}
       float d=fbm(u,vec2(4.),5); return vec3(d*.12,.07+.10*smoothstep(.52,.75,d),.49+.02*d);
    #endif
    #if LAYER==${MAT.PAINT}
       vec3 c=cells(u,vec2(150.),1.); float o=fbm(u,vec2(20.),2); return vec3(c.z*.16+o*.10,.34,.47+.06*c.z);
    #endif
    #if LAYER==${MAT.PLASTIC}
       vec3 c=cells(u,vec2(64.),1.); return vec3((1.-c.x)*.45,.46+.12*c.x,.48+.03*(1.-c.x));
    #endif
    #if LAYER==${MAT.ROCK}
       vec3 c=cells(u+(fbm(u,vec2(4.),4)-.5)*.16,vec2(4.),1.), d=cells(u+(fbm(u+.5,vec2(8.),3)-.5)*.10,vec2(11.),1.); float r=ridge(u,vec2(4.),6), e=smoothstep(0.,.10,c.y-c.x)*.6+smoothstep(0.,.10,d.y-d.x)*.4; return vec3(r*.55+e*.35+c.z*.25,.74+.18*r,.34+.16*r+.07*e+.08*(c.z-.5));
    #endif
    #if LAYER==${MAT.BRICK}
       float a=fbm(u,vec2(6.),5), p=smoothstep(.34,.12,cells(u,vec2(18.),1.).x)*step(.55,cells(u,vec2(18.),1.).z); return vec3(a*.6-p*.55,.84+.10*a,.42+.16*a-.13*p);
    #endif
    #if LAYER==${MAT.CLAY}
       float a=fbm(u,vec2(5.),5), g=no(u*130.,vec2(130.)), l=fbm(u+.6,vec2(3.),4); return vec3(a*.5+g*.14,.66+.20*a,.43+.14*a+.04*(g-.5)-.10*smoothstep(.58,.70,l));
    #endif
    #if LAYER==${MAT.GRASS}
       float s=0.,q=0.; for(int i=0;i<4;i++){ float an=float(i)*.9-1.3; vec2 n=vec2(12.,12.); vec3 c=cells(vec2(u.x+floor(an*2.)*u.y*0.+float(i)*.17,u.y+float(i)*.29),n,1.); float b=max(0.,1.-abs(dot((u*n-floor(u*n)-.5),vec2(cos(an),sin(an))))*3.); s=max(s,(1.-c.x)*.7+b*.2*c.z); q+=c.z*.25; } float f=no(u*vec2(150.,40.),vec2(150.,40.)); return vec3(s+f*.35,.82,.33+.17*s+.09*(f-.5)+.07*(q-.5));
    #endif
    #if LAYER==${MAT.SAND}
       float a=no(u*210.,vec2(210.)), b=fbm(u,vec2(6.),4); vec3 c=cells(u,vec2(70.),1.); return vec3(a*.35+b*.5+.25*(1.-c.x)*step(.8,c.z),.84+.08*a,.44+.07*a+.06*b);
    #endif
    #if LAYER==${MAT.ASPHALT}
       vec3 c=cells(u,vec2(36.),1.), d=cells(u+.4,vec2(80.),1.); float s=(1.-smoothstep(.15,.62,c.x))*.7+(1.-smoothstep(.1,.6,d.x))*.3; return vec3(s,.78+.16*(1.-s)-.10*c.z,.37+.16*s+.10*(c.z-.5));
    #endif
    #if LAYER==${MAT.BARK}
       float w=fbm(u,vec2(3.,5.),4), r=ridge(u+vec2(0.,w*.14),vec2(3.,14.),4), c=smoothstep(.55,.80,r), x=no(u*vec2(22.,60.),vec2(22.,60.)); return vec3(c*.9+x*.22,.88,.28+.24*c+.08*(x-.5));
    #endif
    #if LAYER==${MAT.LEAF}
       float s=0., t=0.; for(int i=0;i<3;i++){ vec2 n=vec2(9.+float(i)*3.), p=fract(u+float(i)*.37)*n, k=floor(p); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=k+vec2(x,y), q=mod(g,n), o=h2(q+float(i)*19.); float a=6.283*h1(q+3.+float(i)*5.); vec2 d=p-g-o; d=vec2(d.x*cos(a)+d.y*sin(a),d.y*cos(a)-d.x*sin(a)); float l=1.-length(d*vec2(1.25,2.5+d.x*1.2)); if(l>0.){ float z=.25+.25*float(i)+.25*h1(q+11.)+.16*l-.10*exp(-abs(d.y)*26.); if(z>s){ s=z; t=h1(q+23.); } } } } return vec3(s,.52+.10*t,.24+.30*s+.12*(t-.5));
    #endif
    #if LAYER==${MAT.CARBON}
       vec2 p=u*8., i=floor(p), f=p-i; float over=step(mod(i.x+i.y,4.),1.5), a=over>.5?sin(f.x*3.1416):sin(f.y*3.1416); return vec3(a*.5,.34,.34+.20*over+.06*a);
    #endif
    return vec3(.5,.9,.5); }
  void main(){ gl_FragColor=vec4(make(vUv),1.); }`
);

// src/world/MeshBatch.ts
var cache = /* @__PURE__ */ new Map();
function hex(c) {
  let v = cache.get(c);
  if (!v) {
    const n = parseInt(c.slice(1), 16);
    v = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    cache.set(c, v);
  }
  return v;
}
var Buffers = class {
  pos = [];
  nor = [];
  col = [];
  lamp = [];
  lamp2 = [];
  /** first light of its room, and the light it belongs to */
  sw = [];
  meta = [];
  uv = [];
  idx = [];
  /** Where each shape starts in the index list. */
  marks = [];
  get count() {
    return this.pos.length / 3;
  }
};
var MeshBatch = class {
  constructor(lampAt) {
    this.lampAt = lampAt;
  }
  lampAt;
  fill = new Buffers();
  hull = new Buffers();
  decals = new Buffers();
  glass = new Buffers();
  edgeA = [];
  edgeB = [];
  edgeMeta = [];
  bone = 0;
  /** Things that may dissolve when they get between the camera and him: number 1 is veils[0], as boxes [x0,y0,z0,x1,y1,z1] round their parts. */
  veils = [];
  /** and their triangles, nine numbers each */
  solids = [];
  veil = 0;
  /** Parts of the house that can be drawn on their own, in the order they were built. */
  zones = [];
  m = new THREE2.Matrix4();
  stack = [];
  v = new THREE2.Vector3();
  n = new THREE2.Vector3();
  t = new THREE2.Matrix4();
  e = new THREE2.Euler();
  /** From here on, everything built belongs to the zone `name`. */
  begin(name) {
    this.zones.push({ name, fill: this.fill.idx.length, hull: this.hull.idx.length, decal: this.decals.idx.length, edge: this.edgeMeta.length / 4 });
  }
  /** Everything built inside `fn` is placed at (x,y,z) and turned by ry (then rx, rz). */
  at(x, y, z, ry, fn, rx = 0, rz = 0) {
    this.stack.push(this.m.clone());
    this.m.multiply(this.t.makeTranslation(x, y, z));
    if (ry || rx || rz) this.m.multiply(this.t.makeRotationFromEuler(this.e.set(rx, ry, rz, "YXZ")));
    fn();
    this.m.copy(this.stack.pop());
  }
  /** Everything built inside `fn` can dissolve together, as one thing. */
  veiled(fn, leaves) {
    this.veil = this.veils.length + 1;
    const { idx, marks, pos } = this.fill, from = marks.length, start = idx.length;
    fn();
    const veil = this.veil, end = idx.length, cuts = [.../* @__PURE__ */ new Set([start, ...marks.slice(from), end])];
    this.veil = 0;
    const parts = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const q = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let j = cuts[i]; j < cuts[i + 1]; j++) for (let a = 0; a < 3; a++) {
        const v = pos[idx[j] * 3 + a];
        if (v < q[a]) q[a] = v;
        if (v > q[a + 3]) q[a + 3] = v;
      }
      parts.push(q);
    }
    this.veils.push(parts);
    const tri = new Float32Array((end - start) * 3);
    for (let j = start, k = 0; j < end; j++) for (let a = 0; a < 3; a++) tri[k++] = pos[idx[j] * 3 + a];
    this.solids.push(tri);
    if (leaves) {
      this.veil = veil;
      leaves();
      this.veil = 0;
    }
  }
  /** Everything drawn in here, its ink too, belongs to trophy number `n`. */
  asTrophy(n, fn) {
    this.trophy = n;
    fn();
    this.trophy = 0;
  }
  trophy = 0;
  /** Everything built in here is made of this, unless it says otherwise itself. */
  of(mat, fn) {
    const was = this.made;
    this.made = mat;
    fn();
    this.made = was;
  }
  made = void 0;
  soft = false;
  withBone(bone, fn) {
    const b = this.bone;
    this.bone = bone;
    fn();
    this.bone = b;
  }
  world(x, y, z) {
    return new THREE2.Vector3(x, y, z).applyMatrix4(this.m);
  }
  vert(b, x, y, z, nx, ny, nz, c, k, u = 0, w = 0) {
    const p = this.v.set(x, y, z).applyMatrix4(this.m), n = this.n.set(nx, ny, nz).transformDirection(this.m), i = b.count;
    b.pos.push(p.x, p.y, p.z);
    b.nor.push(n.x, n.y, n.z);
    b.col.push(c[0], c[1], c[2], k.glow ?? 0);
    b.meta.push(this.bone, k.fx ?? 0, k.ach ?? 0, this.veil);
    const l = this.lampAt(p.x, p.y, p.z, n.x, n.y, n.z);
    b.lamp.push(l[0], l[1], l[2], l[3]);
    b.lamp2.push(l[4] ?? 0, l[5] ?? 0, l[6] ?? 0, l[7] ?? 0);
    b.sw.push(l[8] ?? 0, k.lamp ?? 0, k.mat ?? this.made ?? madeOf(k.fx ?? 0, c[0], c[1], c[2], k.glow ?? 0, this.soft), 0);
    if (b === this.decals) b.uv.push(u, w);
    return i;
  }
  hullVert(x, y, z, nx, ny, nz) {
    const b = this.hull, p = this.v.set(x, y, z).applyMatrix4(this.m), n = this.n.set(nx, ny, nz).transformDirection(this.m), i = b.count;
    b.pos.push(p.x, p.y, p.z);
    b.nor.push(n.x, n.y, n.z);
    b.meta.push(this.bone, 0, this.trophy, this.veil);
    return i;
  }
  edge(x0, y0, z0, x1, y1, z1, thin = false) {
    const a = this.v.set(x0, y0, z0).applyMatrix4(this.m);
    this.edgeA.push(a.x, a.y, a.z);
    const b = this.v.set(x1, y1, z1).applyMatrix4(this.m);
    this.edgeB.push(b.x, b.y, b.z);
    this.edgeMeta.push(this.bone, 0, (thin ? 1 : 0) + 2 * this.trophy, this.veil);
  }
  polyline(p, closed = false, thin = false) {
    for (let i = 0; i < p.length - (closed ? 0 : 1); i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      this.edge(a[0], a[1], a[2], b[0], b[1], b[2], thin);
    }
  }
  /** A flat quad split into cells no larger than `seg`. o: corner, u and v: edge vectors, n: normal. */
  quad(o, u, v, n, c, k) {
    const lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v[0], v[1], v[2]), s = k.seg ?? 1.1, nu = Math.max(1, Math.ceil(lu / s)), nv = Math.max(1, Math.ceil(lv / s)), base = this.fill.count, I = this.fill.idx;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv;
      this.vert(this.fill, o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b, n[0], n[1], n[2], c, k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
      I.push(a, b, d, b, e, d);
    }
  }
  /** A sharp box standing on y (bottom centre at x,y,z). */
  box(w, h, d, x, y, z, k) {
    this.fill.marks.push(this.fill.idx.length);
    const x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2, C = hex(k.c), side = (s) => s ? hex(s) : C;
    this.quad([x0, y1, z1], [w, 0, 0], [0, 0, -d], [0, 1, 0], side(k.top), k);
    this.quad([x0, y, z1], [w, 0, 0], [0, h, 0], [0, 0, 1], side(k.pz), k);
    this.quad([x1, y, z0], [-w, 0, 0], [0, h, 0], [0, 0, -1], side(k.nz), k);
    this.quad([x1, y, z1], [0, 0, -d], [0, h, 0], [1, 0, 0], side(k.px), k);
    this.quad([x0, y, z0], [0, 0, d], [0, h, 0], [-1, 0, 0], side(k.nx), k);
    if (k.bottom) this.quad([x0, y, z0], [w, 0, 0], [0, 0, d], [0, -1, 0], C, k);
    const ink = k.ink ?? "edge";
    if (ink === "none" || ink === "hull") return;
    const t = ink === "thin";
    this.polyline([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], true, t);
    this.polyline([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], true, t);
    for (const [a, b] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) this.edge(a, y, b, a, y1, b, t);
  }
  /** A flat floor patch. Rug layers are given at an easy-to-read spacing and pressed flat here, below the avatar's shadow plane. */
  slab(x0, z0, x1, z1, y, k, border = false) {
    y *= 0.6;
    this.fill.marks.push(this.fill.idx.length);
    this.quad([x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], [0, 1, 0], hex(k.c), k);
    if (border) this.polyline([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], true, true);
  }
  /** A single free-standing face: corner o, edge vectors u and v, normal n. */
  plane(o, u, v, n, k) {
    this.fill.marks.push(this.fill.idx.length);
    this.quad(o, u, v, n, hex(k.c), k);
  }
  /** A soft box with rounded edges of radius r. */
  rbox(w, h, d, x, y, z, r, k, puff = 0) {
    this.fill.marks.push(this.fill.idx.length);
    this.soft = puff > 0;
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const s = 2, cy = y + h / 2, C = hex(k.c), T = k.top ? hex(k.top) : C;
    const ax = (half) => {
      const p = [];
      for (let i = 0; i <= s; i++) p.push(-half + r * (1 - Math.cos(i / s * Math.PI / 2)) * 1);
      const q = p.slice().reverse().map((a) => -a);
      return p.concat(q);
    };
    const face = (a, b, c, sg) => {
      const H = [w / 2, h / 2, d / 2], pa = ax(H[a]), pb = ax(H[b]), n = pa.length, fb = this.fill.count, hb = this.hull.count, flip = ((b - a + 3) % 3 === 1 ? 1 : -1) * sg < 0;
      for (const vb of pb) for (const va of pa) {
        const p = [0, 0, 0];
        p[a] = va;
        p[b] = vb;
        p[c] = sg * H[c];
        const q = p.map((e, i) => Math.max(-(H[i] - r), Math.min(H[i] - r, e))), dn = p.map((e, i) => e - q[i]), l = Math.hypot(dn[0], dn[1], dn[2]) || 1, nn = dn.map((e) => e / l);
        const bulge = puff * (1 - (p[a] / H[a]) ** 2) * (1 - (p[b] / H[b]) ** 2), o = q.map((e, i) => e + nn[i] * r);
        o[c] += sg * bulge;
        this.vert(this.fill, x + o[0], cy + o[1], z + o[2], nn[0], nn[1], nn[2], nn[1] > 0.7 ? T : C, k);
        if (k.ink !== "none") this.hullVert(x + o[0], cy + o[1], z + o[2], nn[0], nn[1], nn[2]);
      }
      const put = (I, base) => {
        for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
          const A = base + j * n + i, B = A + 1, D = A + n, E = D + 1;
          if (flip) I.push(A, D, B, B, D, E);
          else I.push(A, B, D, B, E, D);
        }
      };
      put(this.fill.idx, fb);
      if (k.ink !== "none") put(this.hull.idx, hb);
    };
    face(0, 1, 2, 1);
    face(0, 1, 2, -1);
    face(2, 0, 1, 1);
    if (k.bottom) face(2, 0, 1, -1);
    face(1, 2, 0, 1);
    face(1, 2, 0, -1);
    this.soft = false;
  }
  /** A surface of revolution about y: profile is [radius, height] from bottom to top. */
  lathe(profile, x, y, z, k, seg = 14, smoothShade = true) {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), T = k.top ? hex(k.top) : C, ring = (b, r, h, nr, ny, c) => {
      const first = b === "hull" ? this.hull.count : b.count;
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, s = Math.sin(a), q = Math.cos(a);
        if (b === "hull") this.hullVert(x + s * r, y + h, z + q * r, s * nr, ny, q * nr);
        else this.vert(b, x + s * r, y + h, z + q * r, s * nr, ny, q * nr, c, k);
      }
      return first;
    };
    const link = (I, a, b) => {
      for (let i = 0; i < seg; i++) I.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i);
    };
    const N = profile.map((_, i) => {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1;
      return [dh / l, -dr / l];
    });
    let prev = -1, ph = -1;
    profile.forEach(([r, h], i) => {
      if (smoothShade) {
        const f = ring(this.fill, r, h, N[i][0], N[i][1], N[i][1] > 0.8 ? T : C);
        if (prev >= 0) link(this.fill.idx, prev, f);
        prev = f;
      } else if (i) {
        const [r0, h0] = profile[i - 1], dr = r - r0, dh = h - h0, l = Math.hypot(dr, dh) || 1, nr = dh / l, ny = -dr / l, c = ny > 0.7 ? T : C;
        link(this.fill.idx, ring(this.fill, r0, h0, nr, ny, c), ring(this.fill, r, h, nr, ny, c));
      }
      if (k.ink !== "none") {
        const g = ring("hull", r, h, N[i][0], N[i][1], C);
        if (ph >= 0) link(this.hull.idx, ph, g);
        ph = g;
      }
    });
  }
  /** A cylinder or cone with a flat top. */
  cyl(r0, r1, h, x, y, z, k, seg = 14) {
    this.lathe(r1 > 0 ? [[r0, 0], [r1, h], [0, h]] : [[r0, 0], [0, h]], x, y, z, { ...k, ink: "none" }, seg, false);
    if (k.ink !== "none") {
      const I = this.hull.idx, b = this.hull.count;
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
        this.hullVert(x + s * r0, y, z + c * r0, s * 0.8, -0.6, c * 0.8);
        this.hullVert(x + s * r1, y + h, z + c * r1, s * 0.8, 0.6, c * 0.8);
      }
      for (let i = 0; i < seg; i++) {
        const a = b + i * 2;
        I.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
      }
      const t = this.hullVert(x, y + h, z, 0, 1, 0);
      for (let i = 0; i < seg; i++) I.push(b + i * 2 + 1, b + i * 2 + 3, t);
      if (r1 > 0.06) this.polyline(Array.from({ length: seg }, (_, i) => {
        const a = i / seg * Math.PI * 2;
        return [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1];
      }), true, true);
    }
  }
  /** An ellipsoid; `lump` pushes its surface in and out for foliage and rocks. */
  ball(rx, ry, rz, x, y, z, k, lump = 0, detail = 9) {
    this.fill.marks.push(this.fill.idx.length);
    const nu = detail + 3, nv = detail, C = hex(k.c), T = k.top ? hex(k.top) : C, fb = this.fill.count, hb = this.hull.count, seed = x * 3.1 + z * 1.7 + y;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const th = j / nv * Math.PI, ph = i % nu / nu * Math.PI * 2, sx = Math.sin(th) * Math.sin(ph), sy = -Math.cos(th), sz = Math.sin(th) * Math.cos(ph), q = 1 + lump * (Math.sin(sx * 4.3 + seed) * Math.sin(sy * 5.1 + seed * 1.3) + Math.sin(sz * 4.7 + seed * 0.7) * 0.8);
      const nx = sx / rx, ny = sy / ry, nz = sz / rz, l = Math.hypot(nx, ny, nz);
      this.vert(this.fill, x + sx * rx * q, y + sy * ry * q, z + sz * rz * q, nx / l, ny / l, nz / l, sy > 0.35 ? T : C, k);
      if (k.ink !== "none") this.hullVert(x + sx * rx * q, y + sy * ry * q, z + sz * rz * q, nx / l, ny / l, nz / l);
    }
    const put = (I, b) => {
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = b + j * (nu + 1) + i, c = a + nu + 1;
        if (j) I.push(a, a + 1, c + 1);
        if (j < nv - 1) I.push(a, c + 1, c);
      }
    };
    put(this.fill.idx, fb);
    if (k.ink !== "none") put(this.hull.idx, hb);
  }
  /** A round bar bent along points. */
  bar(pts, r, k, seg = 7, steps = 0) {
    this.fill.marks.push(this.fill.idx.length);
    const c = pts.length === 2 ? new THREE2.LineCurve3(new THREE2.Vector3(...pts[0]), new THREE2.Vector3(...pts[1])) : new THREE2.CatmullRomCurve3(pts.map((p) => new THREE2.Vector3(p[0], p[1], p[2])), false, "centripetal");
    const nv = steps || (pts.length === 2 ? 1 : (pts.length - 1) * 4), C = hex(k.c), n = new THREE2.Vector3(0.31, 0.83, 0.46), fb = this.fill.count, hb = this.hull.count;
    for (let j = 0; j <= nv; j++) {
      const p = c.getPointAt(j / nv), t = c.getTangentAt(j / nv);
      n.addScaledVector(t, -n.dot(t)).normalize();
      const q = new THREE2.Vector3().crossVectors(t, n);
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, x = n.x * Math.cos(a) + q.x * Math.sin(a), y = n.y * Math.cos(a) + q.y * Math.sin(a), z = n.z * Math.cos(a) + q.z * Math.sin(a);
        this.vert(this.fill, p.x + x * r, p.y + y * r, p.z + z * r, x, y, z, C, k);
        if (k.ink !== "none") this.hullVert(p.x + x * r, p.y + y * r, p.z + z * r, x, y, z);
      }
    }
    const put = (I, b) => {
      for (let j = 0; j < nv; j++) for (let i = 0; i < seg; i++) {
        const a = b + j * (seg + 1) + i, d = a + seg + 1;
        I.push(a, a + 1, d, a + 1, d + 1, d);
      }
    };
    put(this.fill.idx, fb);
    if (k.ink !== "none") put(this.hull.idx, hb);
  }
  /** A closed skin over cross-sections, each the same number of points, shaded smoothly except across a sharp crease. `cap` colours the far end. Which way is out is worked out here. */
  loft(rings, k, cap) {
    this.fill.marks.push(this.fill.idx.length);
    const n = rings[0].length, C = hex(k.c), T = k.top ? hex(k.top) : C, mid = rings.map((r) => [0, 1, 2].map((a) => r.reduce((s, p) => s + p[a], 0) / n)), sum = rings.map((r) => r.map(() => [0, 0, 0]));
    const sub = (a, b2) => [a[0] - b2[0], a[1] - b2[1], a[2] - b2[2]], cross2 = (a, b2) => [a[1] * b2[2] - a[2] * b2[1], a[2] * b2[0] - a[0] * b2[2], a[0] * b2[1] - a[1] * b2[0]], dot2 = (a, b2) => a[0] * b2[0] + a[1] * b2[1] + a[2] * b2[2], hullTri = [], faces = [];
    const face = (ids, out, tint) => {
      let q = ids.map(([j, i]) => rings[j][i]), f = cross2(sub(q[2], q[0]), sub(q[3] ?? q[1], q[1] === q[3] ? q[0] : q[1]));
      if (ids.length === 3) f = cross2(sub(q[1], q[0]), sub(q[2], q[0]));
      const l = Math.hypot(f[0], f[1], f[2]);
      if (l < 1e-9) return;
      f = f.map((e) => e / l);
      const m = [0, 1, 2].map((a) => q.reduce((s, p) => s + p[a], 0) / q.length);
      if (out(m, f) < 0) {
        f = f.map((e) => -e);
        ids = ids.slice().reverse();
        q = q.slice().reverse();
      }
      faces.push({ ids, f, c: tint ?? (f[1] > 0.62 ? T : C) });
      for (let i = 1; i < q.length - 1; i++) {
        hullTri.push([...ids[0], ...ids[i], ...ids[i + 1]]);
      }
      for (const [j, i] of ids) for (let a = 0; a < 3; a++) sum[j][i][a] += f[a];
    };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
      const e = (i + 1) % n, c = [0, 1, 2].map((a) => (mid[j][a] + mid[j + 1][a]) / 2);
      face([[j, i], [j, e], [j + 1, e], [j + 1, i]], (m, f) => dot2(sub(m, c), f));
    }
    for (const [j, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
      const w = sub(mid[j], mid[o]), tris = THREE2.ShapeUtils.triangulateShape(rings[j].map((p) => new THREE2.Vector2(p[0], p[1])), []);
      for (const t of tris) face(t.map((i) => [j, i]), (_m, f) => dot2(w, f), j && cap ? hex(cap) : void 0);
    }
    const round = /* @__PURE__ */ new Map();
    for (const { ids, f } of faces) for (const [j, i] of ids) {
      const a = round.get(j * n + i);
      if (a) a.push(f);
      else round.set(j * n + i, [f]);
    }
    for (const { ids, f, c } of faces) {
      const b2 = this.fill.count;
      for (const [j, i] of ids) {
        const s = [0, 0, 0], p = rings[j][i];
        for (const g of round.get(j * n + i)) if (dot2(g, f) > 0.76) for (let a = 0; a < 3; a++) s[a] += g[a];
        const l = Math.hypot(s[0], s[1], s[2]) || 1;
        this.vert(this.fill, p[0], p[1], p[2], s[0] / l, s[1] / l, s[2] / l, c, k);
      }
      for (let i = 1; i < ids.length - 1; i++) this.fill.idx.push(b2, b2 + i, b2 + i + 1);
    }
    if (k.ink === "none") return;
    const b = this.hull.count;
    rings.forEach((r, j) => r.forEach((p, i) => {
      const s = sum[j][i], l = Math.hypot(s[0], s[1], s[2]) || 1;
      this.hullVert(p[0], p[1], p[2], s[0] / l, s[1] / l, s[2] / l);
    }));
    for (const t of hullTri) this.hull.idx.push(b + t[0] * n + t[1], b + t[2] * n + t[3], b + t[4] * n + t[5]);
  }
  /** A flat outline pushed out along z: for stars, cups' handles, signs. pts run anticlockwise seen from +z. */
  extrude(pts, depth, x, y, z, k) {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), S = k.px ? hex(k.px) : C, shape = THREE2.ShapeUtils.triangulateShape(pts.map((p) => new THREE2.Vector2(p[0], p[1])), []), z1 = z + depth / 2, z0 = z - depth / 2, n = pts.length, I = this.fill.idx;
    for (const s of [1, -1]) {
      const b = this.fill.count;
      for (const p of pts) this.vert(this.fill, x + p[0], y + p[1], s > 0 ? z1 : z0, 0, 0, s, C, k);
      for (const t of shape) I.push(b + t[0], b + t[s > 0 ? 1 : 2], b + t[s > 0 ? 2 : 1]);
    }
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, b = this.fill.count;
      for (const [e, zz] of [[p, z1], [q, z1], [p, z0], [q, z0]]) this.vert(this.fill, x + e[0], y + e[1], zz, nx, ny, 0, S, k);
      I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
    if (k.ink !== "none") {
      this.polyline(pts.map((p) => [x + p[0], y + p[1], z1]), true, k.ink === "thin");
      this.polyline(pts.map((p) => [x + p[0], y + p[1], z0]), true, true);
    }
  }
  /** Any grid surface: fn(u,v) gives position, normal and colour for u,v in 0..1. */
  surface(nu, nv, fn, k, flip = false) {
    this.fill.marks.push(this.fill.idx.length);
    const b = this.fill, base = b.count;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = fn(i / nu, j / nv);
      this.vert(b, s.p[0], s.p[1], s.p[2], s.n[0], s.n[1], s.n[2], hex(s.c), k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, c = a + 1, d = a + nu + 1, e = d + 1;
      if (flip) b.idx.push(a, d, c, c, d, e);
      else b.idx.push(a, c, d, c, e, d);
    }
  }
  /** A curved skin given as a grid of points and normals. `pick` says for each cell: a colour, 'glass', or null to leave it out. */
  skin(P, N, k, pick) {
    this.fill.marks.push(this.fill.idx.length);
    const G = this.glass, seen = /* @__PURE__ */ new Map(), at = (kind, i, j, make) => {
      const key = kind + i + "," + j;
      let v = seen.get(key);
      if (v === void 0) seen.set(key, v = make());
      return v;
    };
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < P[j].length - 1; i++) {
      const c = pick(i, j);
      if (!c) continue;
      const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], [a, d, e, f] = q.map(([u, v]) => P[v][u]), U = [d[0] - e[0], d[1] - e[1], d[2] - e[2]], V = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], n = N[j][i], m = N[j + 1][i + 1], out = (U[1] * V[2] - U[2] * V[1]) * (n[0] + m[0]) + (U[2] * V[0] - U[0] * V[2]) * (n[1] + m[1]) + (U[0] * V[1] - U[1] * V[0]) * (n[2] + m[2]) > 0;
      const put = (I, w) => {
        if (out) I.push(w[0], w[1], w[2], w[1], w[3], w[2]);
        else I.push(w[0], w[2], w[1], w[1], w[2], w[3]);
      };
      if (c === "glass") {
        put(G.idx, q.map(([u, v]) => at("g", u, v, () => {
          const p = this.v.set(P[v][u][0], P[v][u][1], P[v][u][2]).applyMatrix4(this.m), s = this.n.set(N[v][u][0], N[v][u][1], N[v][u][2]).transformDirection(this.m), id = G.count;
          G.pos.push(p.x, p.y, p.z);
          G.nor.push(s.x, s.y, s.z);
          G.meta.push(this.bone, 0, 0, 0);
          return id;
        })));
        continue;
      }
      const C = hex(c);
      put(this.fill.idx, q.map(([u, v]) => at(c, u, v, () => this.vert(this.fill, P[v][u][0], P[v][u][1], P[v][u][2], N[v][u][0], N[v][u][1], N[v][u][2], C, k))));
      if (k.ink !== "none") put(this.hull.idx, q.map(([u, v]) => at("h", u, v, () => this.hullVert(P[v][u][0], P[v][u][1], P[v][u][2], N[v][u][0], N[v][u][1], N[v][u][2]))));
    }
  }
  /** A loose shape: points, their normals, and triangles that may run either way round. */
  patch(P, N, tri, k) {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), at = P.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N[i][0], N[i][1], N[i][2], C, k));
    for (const [a, b, c] of tri) {
      const u = [0, 1, 2].map((i) => P[b][i] - P[a][i]), v = [0, 1, 2].map((i) => P[c][i] - P[a][i]), n = N[a];
      if ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0) this.fill.idx.push(at[a], at[b], at[c]);
      else this.fill.idx.push(at[a], at[c], at[b]);
    }
  }
  /** A grown shape: corners with a normal and a colour each, and its triangles. */
  mesh(P, N, C, I, k) {
    this.fill.marks.push(this.fill.idx.length);
    const at = P.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N[i][0], N[i][1], N[i][2], C[i], k));
    for (const i of I) this.fill.idx.push(at[i]);
  }
  /** The ink line round a grown shape. */
  shell(P, N, I) {
    const b = this.hull.count;
    P.forEach((p, i) => this.hullVert(p[0], p[1], p[2], N[i][0], N[i][1], N[i][2]));
    for (const i of I) this.hull.idx.push(b + i);
  }
  /** Cuts holes into what was drawn since `from`. `see` lays a corner flat ([u, v]), `hit` says whether a triangle round this point with this normal belongs to the skin that is being cut, `T` are the triangles of the hole. */
  cut(from, T, see, hit) {
    const b = this.fill, I = b.idx, to = I.length, all = T.flat(), u0 = Math.min(...all.map((p) => p[0])), u1 = Math.max(...all.map((p) => p[0])), v0 = Math.min(...all.map((p) => p[1])), v1 = Math.max(...all.map((p) => p[1])), turn = T.map((t) => (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) < 0 ? [t[0], t[2], t[1]] : t);
    const P = b.pos, N = b.nor;
    for (let i = from; i < to; i += 3) {
      const k = [I[i], I[i + 1], I[i + 2]];
      if (k[0] === k[1] || b.meta[k[0] * 4] !== this.bone) continue;
      const f = k.map((a, j) => {
        const [u, v] = see(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]);
        return { w: [+(j === 0), +(j === 1), +(j === 2)], u, v };
      });
      if (f.every((c) => c.u <= u0) || f.every((c) => c.u >= u1) || f.every((c) => c.v <= v0) || f.every((c) => c.v >= v1)) continue;
      const mid = (A) => [0, 1, 2].map((c) => (A[k[0] * 3 + c] + A[k[1] * 3 + c] + A[k[2] * 3 + c]) / 3);
      if (!hit(mid(P), mid(N))) continue;
      let left = [f], touched = false;
      for (const t of turn) {
        const next = [];
        for (const q of left) {
          let inside = q;
          const out = [];
          for (let e = 0; e < 3 && inside.length; e++) {
            const a = t[e], c = t[(e + 1) % 3], d = (r) => (c[0] - a[0]) * (r.v - a[1]) - (c[1] - a[1]) * (r.u - a[0]), keep = [], off = [];
            inside.forEach((r, j) => {
              const s = inside[(j + 1) % inside.length], x = d(r), y = d(s);
              (x >= 0 ? keep : off).push(r);
              if (x >= 0 !== y >= 0) {
                const g = x / (x - y), h = { w: r.w.map((o, l) => o + (s.w[l] - o) * g), u: r.u + (s.u - r.u) * g, v: r.v + (s.v - r.v) * g };
                keep.push(h);
                off.push(h);
              }
            });
            if (off.length > 2) out.push(off);
            inside = keep;
          }
          if (inside.length > 2) {
            touched = true;
            next.push(...out);
          } else next.push(q);
        }
        left = next;
      }
      if (!touched) continue;
      I[i + 1] = I[i + 2] = k[0];
      const made = /* @__PURE__ */ new Map(), vertex = (c) => {
        const one = c.w.findIndex((w) => w > 0.9999);
        if (one >= 0) return k[one];
        const key = c.w.map((w) => w.toFixed(4)).join();
        let id = made.get(key);
        if (id !== void 0) return id;
        id = b.count;
        made.set(key, id);
        for (const [A, n] of [[b.pos, 3], [b.nor, 3], [b.col, 4], [b.lamp, 4], [b.lamp2, 4], [b.sw, 4], [b.meta, 4]]) for (let j = 0; j < n; j++) A.push(A === b.meta || A === b.sw ? A[k[0] * n + j] : A[k[0] * n + j] * c.w[0] + A[k[1] * n + j] * c.w[1] + A[k[2] * n + j] * c.w[2]);
        return id;
      };
      for (const q of left) {
        const v = q.map(vertex);
        for (let j = 1; j < v.length - 1; j++) if (v[0] !== v[j] && v[j] !== v[j + 1] && v[0] !== v[j + 1]) I.push(v[0], v[j], v[j + 1]);
      }
    }
  }
  /** A picture: centre at (x,y,z), facing +z before the current transform. uv: [u0,v0,u1,v1]. */
  decal(w, h, x, y, z, uv, glow = 0, tint = "#ffffff", lamp = 0) {
    const b = this.decals, k = { c: tint, glow, lamp }, C = hex(tint), i = this.vert(b, x - w / 2, y - h / 2, z, 0, 0, 1, C, k, uv[0], uv[1]);
    this.vert(b, x + w / 2, y - h / 2, z, 0, 0, 1, C, k, uv[2], uv[1]);
    this.vert(b, x - w / 2, y + h / 2, z, 0, 0, 1, C, k, uv[0], uv[3]);
    this.vert(b, x + w / 2, y + h / 2, z, 0, 0, 1, C, k, uv[2], uv[3]);
    b.idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  /** A glass box (sides and top). */
  glassBox(w, h, d, x, y, z) {
    const g = this.glass, q = (a, b, c, e, n) => {
      const i = g.count;
      for (const p of [a, b, c, e]) {
        const v = this.v.set(p[0], p[1], p[2]).applyMatrix4(this.m);
        g.pos.push(v.x, v.y, v.z);
        const m = this.n.set(n[0], n[1], n[2]).transformDirection(this.m);
        g.nor.push(m.x, m.y, m.z);
        g.meta.push(this.bone, 0, 0, 0);
      }
      g.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    q([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    q([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
    this.polyline([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], true, true);
    for (const [a, b] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) this.edge(a, y, b, a, y1, b, true);
  }
  /** One upright pane of glass, centred on (x,y,z) and facing z. */
  pane(w, h, x, y, z) {
    const g = this.glass, i = g.count, m = this.n.set(0, 0, 1).transformDirection(this.m);
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const v = this.v.set(x + a * w / 2, y + c * h / 2, z).applyMatrix4(this.m);
      g.pos.push(v.x, v.y, v.z);
      g.nor.push(m.x, m.y, m.z);
      g.meta.push(this.bone, 0, 0, 0);
    }
    g.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Reorders the shapes nearest-first for a camera looking along `dir`; floors and the island come last. */
  sortFrontToBack(dir) {
    const b = this.fill, m = [...b.marks, b.idx.length], parts = [];
    for (let i = 0; i < m.length - 1; i++) {
      if (m[i + 1] <= m[i]) continue;
      let far = Infinity;
      for (let j = m[i]; j < m[i + 1]; j++) {
        const v = b.idx[j] * 3, d = b.pos[v] * dir[0] + b.pos[v + 1] * dir[1] + b.pos[v + 2] * dir[2];
        if (d < far) far = d;
      }
      parts.push({ a: m[i], e: m[i + 1], key: far });
    }
    parts.sort((p, q) => q.key - p.key);
    const out = [];
    for (const p of parts) for (let j = p.a; j < p.e; j++) out.push(b.idx[j]);
    b.idx = out;
    b.marks.length = 0;
  }
  /* ---------- output ---------- */
  static geometry(b) {
    const g = new THREE2.BufferGeometry(), n = b.count, u8 = (a, s) => {
      const o = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i++) o[i] = Math.max(0, Math.min(255, Math.round(a[i] * s)));
      return o;
    };
    g.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(b.pos), 3));
    const N = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(b.nor[i * 3 + k] * 127);
    g.setAttribute("normal", new THREE2.BufferAttribute(N, 4, true));
    if (b.col.length) g.setAttribute("aCol", new THREE2.BufferAttribute(u8(b.col, 255), 4, true));
    if (b.lamp.length) {
      g.setAttribute("aLamp", new THREE2.BufferAttribute(u8(b.lamp, 255), 4, true));
      g.setAttribute("aLamp2", new THREE2.BufferAttribute(u8(b.lamp2, 255), 4, true));
      g.setAttribute("aSwitch", new THREE2.BufferAttribute(u8(b.sw, 1), 4, false));
    }
    if (b.meta.length) g.setAttribute("aMeta", new THREE2.BufferAttribute(u8(b.meta, 1), 4, false));
    if (b.uv.length) g.setAttribute("uv", new THREE2.BufferAttribute(new Float32Array(b.uv), 2));
    g.setIndex(n > 65535 ? new THREE2.BufferAttribute(new Uint32Array(b.idx), 1) : new THREE2.BufferAttribute(new Uint16Array(b.idx), 1));
    return g;
  }
  edgeGeometry(from = 0, to = this.edgeMeta.length / 4) {
    const g = new THREE2.InstancedBufferGeometry();
    g.setAttribute("position", new THREE2.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute("aA", new THREE2.InstancedBufferAttribute(new Float32Array(this.edgeA.slice(from * 3, to * 3)), 3));
    g.setAttribute("aB", new THREE2.InstancedBufferAttribute(new Float32Array(this.edgeB.slice(from * 3, to * 3)), 3));
    g.setAttribute("aMeta", new THREE2.InstancedBufferAttribute(new Uint8Array(this.edgeMeta.slice(from * 4, to * 4)), 4));
    g.instanceCount = to - from;
    return g;
  }
};

// src/world/procedural.ts
var TAU = Math.PI * 2;
var add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
var clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
var dice = (seed) => {
  let s = (Math.floor(seed * 7919) ^ 2654435769) >>> 0;
  return () => {
    s = s + 1831565813 >>> 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
};
var at3 = (x, y, z) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(at3(i, j, k), at3(i + 1, j, k), u), l(at3(i, j + 1, k), at3(i + 1, j + 1, k), u), v), l(l(at3(i, j, k + 1), at3(i + 1, j, k + 1), u), l(at3(i, j + 1, k + 1), at3(i + 1, j + 1, k + 1), u), v), w);
}
var fbm = (x, y, z, o = 4) => {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < o; i++) {
    s += a * noise(x, y, z);
    t += a;
    a *= 0.5;
    x = x * 2 + 3.1;
    y = y * 2 + 1.7;
    z = z * 2 + 5.3;
  }
  return s / t;
};
var balls = [];
function ico(d) {
  if (balls[d]) return balls[d];
  if (!d) {
    const t = (1 + Math.sqrt(5)) / 2;
    return balls[0] = { p: [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit), i: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1] };
  }
  const q = ico(d - 1), p = q.p.slice(), i = [], seen = /* @__PURE__ */ new Map(), mid = (a, b) => {
    const k = a < b ? a * 65536 + b : b * 65536 + a;
    let m = seen.get(k);
    if (m === void 0) {
      m = p.length;
      p.push(unit(add(p[a], p[b])));
      seen.set(k, m);
    }
    return m;
  };
  for (let t = 0; t < q.i.length; t += 3) {
    const [a, b, c] = [q.i[t], q.i[t + 1], q.i[t + 2]], x = mid(a, b), y = mid(b, c), z = mid(c, a);
    i.push(a, x, z, b, y, x, c, z, y, x, y, z);
  }
  return balls[d] = { p, i };
}
function normals(p, i) {
  const n = p.map(() => [0, 0, 0]);
  for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [p[i[t]], p[i[t + 1]], p[i[t + 2]]], f = cross(add(b, a, -1), add(c, a, -1));
    for (let k = 0; k < 3; k++) {
      const q = n[i[t + k]];
      q[0] += f[0];
      q[1] += f[1];
      q[2] += f[2];
    }
  }
  return n.map(unit);
}
function rock(b, x, y, z, rx, ry, rz, seed, o = {}) {
  const r = dice(seed), { p: S, i: I } = ico(o.detail ?? 2), chips = Array.from({ length: o.chips ?? 9 }, () => {
    const a = r() * TAU, h = r() * 1.7 - 0.7;
    return { n: unit([Math.cos(a), h, Math.sin(a)]), d: 0.7 + 0.24 * r() };
  }), C = hex(o.c ?? "#a59a8c"), T = hex(o.top ?? "#bfb5a4"), M = hex("#86a04a"), turn = r() * TAU, s0 = Math.sin(turn), c0 = Math.cos(turn);
  const P = S.map((d) => {
    let q = 1 + 0.16 * (fbm(d[0] * 1.6 + seed, d[1] * 1.6, d[2] * 1.6) - 0.5);
    for (const k of chips) {
      const m = dot(d, k.n);
      if (m > 0) q = Math.min(q, k.d / m + 0.035 * (q * m - k.d));
    }
    q += 0.07 * (fbm(d[0] * 5 + seed, d[1] * 5, d[2] * 5, 3) - 0.5);
    const u = d[0] * rx * q, v = d[2] * rz * q;
    return [x + u * c0 + v * s0, Math.max(y - ry * 0.5, y + d[1] * ry * q), z - u * s0 + v * c0];
  });
  const face = [], about = P.map(() => []);
  for (let t = 0; t < I.length; t += 3) {
    const a = P[I[t]], f = unit(cross(add(P[I[t + 1]], a, -1), add(P[I[t + 2]], a, -1)));
    face.push(f);
    for (let k = 0; k < 3; k++) about[I[t + k]].push(t / 3);
  }
  const Q = [], N = [], K = [], J = [];
  for (let t = 0; t < I.length; t++) {
    const v = I[t], f = face[Math.floor(t / 3)];
    let n = [0, 0, 0];
    for (const g of about[v]) if (dot(face[g], f) > 0.86) n = add(n, face[g]);
    n = unit(n);
    const p = P[v], h = n[1] + (fbm(p[0] * 6, p[1] * 6, p[2] * 6, 3) - 0.5) * 0.7;
    Q.push(p);
    N.push(n);
    K.push(o.moss && h > 1.05 - o.moss * 0.9 ? mixc(M, T, 0.15) : mixc(C, T, clamp((h - 0.15) * 3)));
    J.push(t);
  }
  b.mesh(Q, N, K, J, { c: "#fff", fx: FX.ROCK, mat: MAT.ROCK });
  if ((o.ink ?? "hull") !== "none") b.shell(P, normals(P, I), I);
}

// src/world/beachProps.ts
var WOOD = "#a87848";
var DARK = "#6b452a";
var PALE = "#dcb684";
var CREAM = "#fbf1dc";
var RED = "#e0523f";
var TEAL = "#3f9c9a";
var GOLD = "#f4bd4a";
var BLUE = "#3f7fb5";
var LEAF = "#6f9a45";
var LEAF2 = "#96b856";
var SAND = "#e2c088";
var hull = (c, o = {}) => ({ c, ink: "hull", ...o });
var grain = (c, o = {}) => ({ c, fx: FX.GRAIN, ...o });
var TAU2 = Math.PI * 2;
var star = (r, q = 0.42) => Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * q : r;
  return [Math.cos(a) * k, Math.sin(a) * k];
});
function palm(b, h = 4.4, lean = 0.9, seed = 0) {
  const at = (t) => [Math.sin(seed * 3 + t * 2.2) * 0.1 * t, h * t, lean * t * t], pts = Array.from({ length: 6 }, (_, i) => at(i / 5));
  pts[0][1] = -0.12;
  b.bar(pts, 0.115, hull("#a07a50", { fx: FX.GRAIN }), 7, 12);
  b.lathe([[0.24, -0.08], [0.19, 0.1], [0.12, 0.34]], 0, 0, 0, hull("#8f6a44", { fx: FX.GRAIN }), 8);
  for (let i = 2; i < 11; i++) {
    const p = at(i / 11.5), q = [];
    for (let k = 0; k < 7; k++) {
      const a = k / 6 * TAU2;
      q.push([p[0] + Math.sin(a) * 0.119, p[1] + 0.02, p[2] + Math.cos(a) * 0.119]);
    }
    b.polyline(q, false, true);
  }
  const [cx, cy, cz] = at(1);
  b.ball(0.17, 0.15, 0.17, cx, cy, cz, hull("#7c8a3c", { fx: FX.LEAF }), 0, 6);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + seed;
    b.ball(0.105, 0.115, 0.105, cx + Math.sin(a) * 0.19, cy - 0.13, cz + Math.cos(a) * 0.19, hull(i % 2 ? "#8a5a34" : "#7a8f3c"), 0, 6);
  }
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU2 + seed * 0.7, up = i % 3 === 0 ? 0.62 : i % 3 === 1 ? 0.34 : 0.1, len = (1.75 + 0.3 * Math.sin(i * 2.3 + seed)) * h / 4.4, s = Math.sin(a), c = Math.cos(a), rib = (t) => [len * t * (1 - 0.12 * t), len * (up * t * 1.5 - (0.62 + up * 0.55) * t * t)], rows = 12;
    const wide = (v) => 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.94)), 0.7) * (Math.round(v * rows) % 2 ? 1 : 0.66), put = (u, v) => {
      const [r, y] = rib(v), w = (u * 2 - 1) * wide(v), out = Math.abs(w);
      return [cx + s * (r - out * 0.25) + c * w, cy + 0.06 + y - out * 0.62, cz + c * (r - out * 0.25) - s * w];
    };
    b.surface(2, rows, (u, v) => ({ p: put(u, v), n: [s * 0.25 + c * (u - 0.5) * 0.9, 0.85, c * 0.25 - s * (u - 0.5) * 0.9], c: i % 2 ? LEAF : LEAF2 }), { fx: FX.LEAF });
    const L = [], R = [];
    for (let j = 0; j <= rows; j++) {
      L.push(put(0, j / rows));
      R.push(put(1, j / rows));
    }
    b.polyline(L, false, true);
    b.polyline(R, false, true);
    b.polyline([put(0.5, 0), put(0.5, 0.3), put(0.5, 0.65), put(0.5, 1)], false, true);
  }
}
function umbrella(b, c1 = RED, c2 = CREAM, tilt = 0.14) {
  b.at(0, 0, 0, 0, () => {
    b.bar([[0, -0.1, 0], [0, 2.3, 0]], 0.026, hull(PALE), 6);
    const rim = (i, k = 1) => {
      const a = i / 16 * TAU2, r = 1.32 * k;
      return [Math.sin(a) * r, 2.34 - 0.52 * k * k - (i % 2 ? 0 : 0.035 * k), Math.cos(a) * r];
    };
    for (let g = 0; g < 8; g++) b.surface(2, 4, (u, v) => {
      const p = rim(g * 2 + u * 2, v), a = (g + u) / 8 * TAU2;
      return { p, n: [Math.sin(a) * (0.2 + 0.5 * v), 0.85, Math.cos(a) * (0.2 + 0.5 * v)], c: g % 2 ? c2 : c1 };
    }, { seg: 0.5 });
    for (let g = 0; g < 8; g++) b.polyline([0, 0.35, 0.7, 1].map((k) => rim(g * 2, k)), false, true);
    b.polyline(Array.from({ length: 16 }, (_, i) => rim(i)), true);
    b.ball(0.05, 0.06, 0.05, 0, 2.38, 0, hull(c1), 0, 5);
    for (let g = 0; g < 8; g++) {
      const p = rim(g * 2, 0.72);
      b.edge(0, 1.7, 0, p[0], p[1] - 0.02, p[2], true);
    }
  }, tilt);
}
function deckChair(b, c1 = TEAL, c2 = CREAM) {
  for (const s of [-1, 1]) {
    b.bar([[0.31 * s, 0.03, 0.44], [0.31 * s, 0.98, -0.62]], 0.022, hull(WOOD), 5);
    b.bar([[0.27 * s, 0.03, -0.52], [0.27 * s, 0.42, 0.28]], 0.022, hull(WOOD), 5);
  }
  b.bar([[-0.31, 0.96, -0.6], [0.31, 0.96, -0.6]], 0.02, hull(WOOD), 5);
  b.bar([[-0.29, 0.42, 0.27], [0.29, 0.42, 0.27]], 0.02, hull(WOOD), 5);
  b.bar([[-0.31, 0.1, 0.36], [0.31, 0.1, 0.36]], 0.016, hull(WOOD), 5);
  const cloth = (v) => {
    const t = v, sag = Math.sin(Math.PI * t);
    return [0.42 + 0.54 * t * t - 0.19 * sag * (1 - t * 0.55), 0.28 - 0.88 * t - 0.02 * sag];
  }, S = 7;
  for (let i = 0; i < S; i++) {
    const x0 = -0.25 + 0.5 * i / S, x1 = x0 + 0.5 / S;
    b.surface(1, 8, (u, v) => {
      const [y, z] = cloth(v);
      return { p: [x0 + (x1 - x0) * u, y, z], n: [0, 0.85, 0.45], c: i % 2 ? c2 : c1 };
    }, {});
  }
  for (const x of [-0.25, 0.25]) b.polyline(Array.from({ length: 9 }, (_, i) => {
    const [y, z] = cloth(i / 8);
    return [x, y, z];
  }), false, true);
}
function towel(b, c1 = BLUE, c2 = CREAM) {
  const n = 9;
  for (let i = 0; i < n; i++) b.box(0.84, 0.014, 1.74 / n, 0, 0, -0.87 + 1.74 * (i + 0.5) / n, { c: i % 2 ? c2 : c1, ink: "none" });
  b.polyline([[-0.42, 0.016, -0.87], [0.42, 0.016, -0.87], [0.42, 0.016, 0.87], [-0.42, 0.016, 0.87]], true);
  b.rbox(0.52, 0.11, 0.26, 0, 0.012, -0.68, 0.05, hull(c2), 0.01);
}
function coolBox(b) {
  b.rbox(0.56, 0.34, 0.36, 0, 0, 0, 0.04, hull(BLUE));
  b.rbox(0.6, 0.1, 0.4, 0, 0.34, 0, 0.04, hull(CREAM));
  b.bar([[-0.31, 0.3, 0], [-0.31, 0.5, 0], [0.31, 0.5, 0], [0.31, 0.3, 0]], 0.014, hull("#5b6270"), 5, 9);
}
function bucket(b, c = RED) {
  b.lathe([[0, 0], [0.09, 0], [0.125, 0.2], [0.135, 0.2], [0.135, 0.22], [0.11, 0.22], [0.1, 0.17], [0, 0.17]], 0, 0, 0, hull(c, { top: SAND }), 11, false);
  b.bar([[-0.125, 0.2, 0], [-0.08, 0.33, 0.05], [0.08, 0.33, 0.05], [0.125, 0.2, 0]], 8e-3, hull(CREAM), 4, 8);
}
function spade(b, c = GOLD) {
  b.bar([[0, 0, 0], [0.05, 0.34, 0]], 0.014, hull(c), 5);
  b.bar([[-0.01, 0.345, 0], [0.115, 0.325, 0]], 0.014, hull(c), 5);
  b.at(0, -0.06, 0, 0, () => b.rbox(0.12, 0.13, 0.025, 0, 0, 0, 0.01, hull(c)));
}
function sandcastle(b) {
  const s = hull(SAND, { top: "#edd3a0" });
  b.lathe([[0.86, -0.02], [0.7, 0.05], [0.56, 0.07], [0, 0.08]], 0, 0, 0, { c: "#dcb87e" }, 14);
  b.box(0.74, 0.24, 0.74, 0, 0.05, 0, { c: SAND, top: "#edd3a0" });
  const tower = (x, z, r, h) => {
    b.cyl(r * 1.12, r, h, x, 0.04, z, s, 10);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU2;
      b.box(0.045, 0.05, 0.045, x + Math.sin(a) * r * 0.78, 0.04 + h, z + Math.cos(a) * r * 0.78, { c: "#edd3a0", ink: "thin" });
    }
  };
  for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) tower(x, z, 0.15, 0.4);
  tower(0, 0, 0.19, 0.66);
  b.box(0.17, 0.19, 0.03, 0, 0.05, 0.38, { c: DARK, ink: "thin" });
  for (const x of [-0.18, 0.18]) b.box(0.05, 0.08, 0.03, x, 0.16, 0.38, { c: "#b98f58", ink: "none" });
  b.bar([[0, 0.68, 0], [0, 1.02, 0]], 8e-3, hull(DARK), 4);
  b.extrude([[0, 0], [0.2, 0.065], [0, 0.13]], 8e-3, 6e-3, 0.88, 0, { c: RED });
}
function surfboard(b, c1 = TEAL, c2 = GOLD, flat = false) {
  b.at(0, flat ? 0.07 : 0.92, 0, 0, () => {
    b.ball(0.265, 1.02, 0.036, 0, 0, 0, hull(c1), 0, 14);
    b.ball(0.055, 0.985, 0.0385, 0, 0, 0, { c: c2 }, 0, 10);
    for (const y of [-0.34, 0.46]) b.ball(0.262 * Math.sqrt(1 - (y / 1.02) ** 2), 0.06, 0.0385, 0, y, 0, { c: CREAM }, 0, 9);
    b.extrude([[-0.012, 0], [0.012, 0], [0.012, 0.15], [-0.012, 0.11]], 0.13, 0, -0.86, -0.08, hull(c2));
  }, flat ? -Math.PI / 2 : -0.13);
}
function rowboat(b, c1 = CREAM, c2 = TEAL) {
  const L = 1.55, half = (u) => 0.64 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.7)), 0.62) + 0.012, rim = (u) => 0.46 + 0.2 * u * u, keel = (u) => 0.02 + 0.24 * Math.pow(Math.abs(u), 3), at = (u, v, t) => {
    const w = half(u) - t, a = Math.abs(v), k = keel(u) + t;
    return [Math.sign(v) * w * Math.pow(a, 0.62), k + (rim(u) - k) * Math.pow(a, 2.1), u * (L - t)];
  };
  const norm = (u, v, o) => {
    const a = Math.abs(v), y = -(1 - a) * 1.1 + 0.1, x = Math.sign(v) * (0.3 + a), z = u * 0.7, l = Math.hypot(x, y, z);
    return [x / l * o, y / l * o, z / l * o];
  };
  b.surface(10, 16, (p, q) => {
    const u = q * 2 - 1, v = p * 2 - 1;
    return { p: at(u, v, 0), n: norm(u, v, 1), c: Math.abs(v) > 0.84 ? c2 : c1 };
  }, {});
  b.surface(10, 16, (p, q) => {
    const u = q * 2 - 1, v = p * 2 - 1;
    return { p: at(u, v, 0.03), n: norm(u, v, -1), c: "#c08a54" };
  }, { fx: FX.GRAIN });
  for (const s of [-1, 1]) {
    b.bar(Array.from({ length: 11 }, (_, i) => {
      const u = i / 5 - 1, p = at(u, s, 0.012);
      return [p[0], p[1] + 0.012, p[2]];
    }), 0.028, hull(DARK), 5, 20);
    b.polyline(Array.from({ length: 13 }, (_, i) => at(i / 6 - 1, s * 0.84, -4e-3)), false, true);
  }
  for (const z of [-0.72, 0.05, 0.78]) {
    const w = half(z / L) * 1.8;
    b.box(w, 0.035, 0.24, 0, 0.34, z, grain(PALE, { bottom: true }));
  }
  for (const s of [-1, 1]) b.at(0.18 * s, 0.47, 0.05, 0.1 * s, () => {
    b.bar([[0, 0, -1.15], [0, 0.04, 1.05]], 0.02, hull(PALE), 5);
    b.rbox(0.15, 0.025, 0.46, 0, 0.03, 1.18, 0.012, hull(RED));
  });
}
function volleyNet(b) {
  for (const s of [-1, 1]) {
    b.bar([[2.6 * s, -0.1, 0], [2.6 * s, 2.32, 0]], 0.045, hull(WOOD), 7);
    b.ball(0.06, 0.06, 0.06, 2.6 * s, 2.34, 0, hull(RED), 0, 5);
    b.bar([[2.6 * s, 2.2, 0], [3.35 * s, 0, 0]], 0.01, { c: CREAM }, 4);
  }
  b.box(5.14, 0.07, 0.02, 0, 2.14, 0, { c: CREAM, bottom: true });
  b.box(5.14, 0.045, 0.02, 0, 1.3, 0, { c: CREAM, bottom: true, ink: "thin" });
  for (let i = 1; i < 21; i++) {
    const x = -2.57 + 5.14 * i / 21;
    b.edge(x, 1.34, 0, x, 2.14, 0, true);
  }
  for (let j = 1; j < 4; j++) b.edge(-2.57, 1.34 + j * 0.2, 0, 2.57, 1.34 + j * 0.2, 0, true);
  for (const s of [-1, 1]) {
    b.box(0.05, 0.012, 7, 2.6 * s, 0, 0, { c: CREAM, ink: "none" });
    b.box(5.25, 0.012, 0.05, 0, 0, 3.5 * s, { c: CREAM, ink: "none" });
  }
}
function tongue(b, x, z, y, r, h, c, id, lamp) {
  const seg = 7, rows = 7, a0 = Math.atan2(x, z), out = Math.hypot(x, z) ? 1 : 0;
  b.surface(seg, rows, (u, v) => {
    const a = u * TAU2, w = r * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, 0.16 + v * 0.84), 0.62)), 0.9) * (1 - v * 0.15), bend = v * v, cx = x * (1 - 0.55 * bend) + Math.sin(a0 + 1.5) * 0.1 * h * out * Math.sin(v * 3.1), cz = z * (1 - 0.55 * bend) + Math.cos(a0 + 1.5) * 0.1 * h * out * Math.sin(v * 3.1);
    return { p: [cx + Math.sin(a) * w, y + h * v, cz + Math.cos(a) * w], n: [Math.sin(a), 0.2, Math.cos(a)], c };
  }, { fx: FX.FLAME, glow: 1, lamp, ach: id });
}
function campfire(b, lamp = 0) {
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU2, s = 0.13 + 0.03 * Math.sin(i * 5);
    rock(b, Math.sin(a) * 0.56, 0.05, Math.cos(a) * 0.56, s * 1.05, s * 0.76, s * 0.95, 300 + i, { c: i % 3 ? "#a59a8c" : "#8d8580", top: "#c1b7a8" });
  }
  b.lathe([[0.5, -0.02], [0.44, 0.025], [0.2, 0.07], [0, 0.085]], 0, 0, 0, { c: "#6a5f5b", top: "#9b918a", ink: "none" }, 14);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, r = 0.08 + 0.028 * i;
    b.ball(0.04, 0.026, 0.034, Math.sin(a) * r, 0.075 - r * 0.1, Math.cos(a) * r, i % 3 ? { c: "#2f2624", ink: "none" } : { c: "#ff7a30", glow: 0.9, lamp, ink: "none" }, 0.1, 4);
  }
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU2 + 0.3, s = Math.sin(a), c = Math.cos(a), foot = [s * 0.41, 0.05, c * 0.41], tip = [-s * 0.035, 0.4 + i % 2 * 0.05, -c * 0.035], cut = [0, 1, 2].map((k) => foot[k] + (tip[k] - foot[k]) * 0.58);
    b.bar([foot, cut], 0.05, hull(i % 2 ? "#8a5a34" : "#74482a", { fx: FX.GRAIN }), 7);
    b.bar([cut, tip], 0.046, hull("#2c2220", { fx: FX.GRAIN }), 7);
    b.at(foot[0], foot[1], foot[2], a, () => b.lathe([[0.049, 0], [0, 3e-3]], 0, 0, 0, { c: "#dcb684", ink: "none" }, 7), Math.atan2(0.36, 0.41) * -1 + Math.PI / 2);
  }
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU2, r = 0.17 + 0.02 * (i % 2);
    tongue(b, Math.sin(a) * r, Math.cos(a) * r, 0.07, 0.105, 0.4 + 0.17 * (i * 2 % 3), "#f0602a", 1 + i, lamp);
  }
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU2 + 0.5;
    tongue(b, Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0.08, 0.115, 0.68 + 0.12 * (i % 2), "#ff9a34", 8 + i, lamp);
  }
  tongue(b, 0, 0, 0.08, 0.15, 1, "#ff8a2e", 13, lamp);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU2 + 0.2;
    tongue(b, Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.06, 0.07, 0.26, "#ffd65a", 14 + i, lamp);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    b.ball(0.011, 0.015, 0.011, Math.sin(a) * 0.15, 0.1, Math.cos(a) * 0.15, { c: "#ffc24a", glow: 1, lamp, fx: FX.FLAME, ach: 30 + i, ink: "none" }, 0, 3);
  }
}
function logSeat(b, len = 1.5) {
  b.at(0, 0.18, 0, 0, () => {
    b.bar([[-len / 2, 0, 0], [len / 2, 0.01, 0]], 0.185, hull("#8f6238", { fx: FX.GRAIN }), 9);
    for (const s of [-1, 1]) b.at(s * (len / 2), 0, 0, 0, () => {
      b.lathe([[0.184, 0], [0.12, 3e-3], [0, 4e-3]], 0, 0, 0, { c: "#dcb684" }, 9);
    }, 0, -s * Math.PI / 2);
    for (const s of [-1, 1]) for (const r of [0.13, 0.07]) b.polyline(Array.from({ length: 9 }, (_, i) => {
      const a = i / 9 * TAU2;
      return [s * (len / 2 + 6e-3), Math.sin(a) * r, Math.cos(a) * r];
    }), true, true);
  });
}
function juiceBar(b, lamp = 0, sign) {
  const cane = hull("#d0a860", { fx: FX.GRAIN });
  for (const x of [-1.55, 1.55]) for (const z of [-1.05, 1.05]) {
    b.bar([[x, -0.1, z], [x, 2.35, z]], 0.06, cane, 7);
    for (const y of [0.55, 1.15, 1.75]) b.lathe([[0.062, 0], [0.072, 0.02], [0.062, 0.04]], x, y, z, { c: "#a87f42" }, 7);
  }
  b.box(3.1, 0.05, 2.1, 0, -0.02, 0, grain("#c79a62"));
  for (let i = 0; i < 17; i++) b.bar([[-1.44 + i * 0.18, 0.02, 0.92], [-1.44 + i * 0.18, 0.92, 0.92]], 0.085, { c: i % 2 ? "#d9b36c" : "#c99f56", fx: FX.GRAIN, ink: "none" }, 6);
  for (const y of [0.12, 0.82]) b.edge(-1.5, y, 1.01, 1.5, y, 1.01);
  b.box(3.24, 0.07, 0.62, 0, 0.94, 0.98, grain(DARK, { top: "#a86f42" }));
  b.box(2.9, 0.05, 0.3, 0, 1.25, -0.98, grain(WOOD, { bottom: true }));
  b.box(2.9, 0.05, 0.3, 0, 0.75, -0.98, grain(WOOD, { bottom: true }));
  b.box(2.9, 1.7, 0.03, 0, 0.1, -1.12, grain("#c99f56"));
  const cols = [RED, GOLD, TEAL, "#7f5aa8", "#6f9a45", "#e88a9a", BLUE];
  for (let i = 0; i < 9; i++) for (const y of [0.8, 1.3]) if ((i * 3 + (y > 1 ? 1 : 0)) % 4) b.lathe([[0, 0], [0.05, 0], [0.05, 0.17], [0.02, 0.23], [0.02, 0.3], [0, 0.3]], -1.28 + i * 0.32, y, -0.97, hull(cols[(i + (y > 1 ? 3 : 0)) % 7]), 7, false);
  coconut(b, -0.95, 1.01, 1);
  coconut(b, -0.62, 1.01, 1.08);
  b.lathe([[0.05, 0], [0.12, 0.02], [0.2, 0.1], [0.21, 0.1], [0.12, 0]], 0.75, 1.01, 0.95, hull(CREAM), 11);
  for (const [x, y, z, c] of [[0.7, 1.13, 0.92, "#f0953a"], [0.82, 1.13, 0.98, GOLD], [0.75, 1.2, 0.97, RED]]) b.ball(0.065, 0.062, 0.065, x, y, z, hull(c), 0, 6);
  for (const [r0, r1, y, h] of [[2.55, 1.55, 2.05, 0.62], [1.95, 0.95, 2.45, 0.62], [1.35, 0.06, 2.85, 0.82]]) b.at(0, y, 0, 0, () => {
    const N = 14, ring = (i, r) => {
      const a = i / N * TAU2, q = Math.pow(Math.pow(Math.abs(Math.sin(a)), 3) + Math.pow(Math.abs(Math.cos(a)), 3), -1 / 3);
      return [Math.sin(a) * r * q * 0.9, 0, Math.cos(a) * r * q * 0.72];
    };
    b.surface(N * 2, 2, (u, v) => {
      const k = u * N, p = ring(k, r0 + (r1 - r0) * v), tooth = v ? 0 : Math.round(k * 2) % 2 ? -0.1 : 0.02;
      return { p: [p[0], h * v + tooth, p[2]], n: [p[0] / r0 * 0.6, 0.8, p[2] / r0 * 0.7], c: Math.round(k) % 2 ? "#dcb562" : "#cfa552" };
    }, { fx: FX.GRAIN });
    b.polyline(Array.from({ length: N * 2 }, (_, i) => {
      const p = ring(i / 2, r0);
      return [p[0], i % 2 ? -0.1 : 0.02, p[2]];
    }), true);
  });
  if (sign) {
    b.box(1.98, 0.42, 0.05, 0, 1.44, 1.36, grain(DARK, { bottom: true }));
    b.decal(1.9, 0.36, 0, 1.65, 1.388, sign);
    for (const s of [-1, 1]) b.edge(0.8 * s, 1.86, 1.36, 0.8 * s, 2.1, 1.3);
  }
  for (let i = 0; i < 9; i++) {
    const t = i / 8, x = -1.5 + 3 * t, y = 1.8 - 0.28 * Math.sin(Math.PI * t) * 0.8;
    if (Math.abs(x) > 0.9 || !sign) b.ball(0.05, 0.06, 0.05, x, y, 1.14, { c: i % 2 ? "#ffd98c" : "#ffb0a0", glow: 0.85, lamp, ink: "hull" }, 0, 5);
  }
}
function coconut(b, x, y, z) {
  b.lathe([[0, 0], [0.055, 0], [0.1, 0.06], [0.095, 0.14], [0.075, 0.165], [0, 0.15]], x, y, z, hull("#8a5a34", { top: CREAM }), 10);
  b.bar([[x + 0.02, y + 0.1, z], [x + 0.07, y + 0.29, z + 0.02]], 8e-3, hull(RED), 4);
  b.cyl(0.085, 0, 0.045, x - 0.05, y + 0.24, z, hull(GOLD), 8);
  b.edge(x - 0.05, y + 0.24, z, x - 0.02, y + 0.12, z, true);
}
function barStool(b) {
  b.cyl(0.19, 0.18, 0.07, 0, 0.53, 0, hull(DARK, { top: "#c98f58" }), 12);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU2;
    b.bar([[Math.sin(a) * 0.11, 0.54, Math.cos(a) * 0.11], [Math.sin(a) * 0.21, 0, Math.cos(a) * 0.21]], 0.024, hull("#d0a860"), 5);
  }
}
function lifeguard(b) {
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.bar([[0.62 * x, -0.05, 0.6 * z], [0.42 * x, 1.75, 0.36 * z]], 0.045, hull(CREAM), 6);
  for (const [y, k] of [[0.55, 0.56], [1.15, 0.49]]) for (const s of [-1, 1]) {
    b.box(k * 2, 0.05, 0.035, 0, y, s * k * 0.94, { c: CREAM, bottom: true });
    b.box(0.035, 0.05, k * 1.88, s * k, y, 0, { c: CREAM, bottom: true });
  }
  b.box(1.02, 0.07, 0.9, 0, 1.72, 0, grain(PALE, { bottom: true }));
  b.box(0.86, 0.32, 0.06, 0, 1.79, -0.34, { c: RED });
  b.box(0.8, 0.08, 0.52, 0, 2.05, -0.08, { c: RED, bottom: true });
  b.box(0.8, 0.62, 0.06, 0, 2.13, -0.34, { c: RED, bottom: true });
  b.box(0.62, 0.13, 0.01, 0, 2.42, -0.3, { c: CREAM, ink: "none" });
  for (const s of [-1, 1]) {
    b.box(0.06, 0.05, 0.52, 0.4 * s, 2.34, -0.08, { c: CREAM, bottom: true });
    b.box(0.05, 0.26, 0.05, 0.4 * s, 2.08, 0.14, { c: CREAM });
  }
  for (const s of [-1, 1]) b.bar([[0.22 * s, 0, 0.98], [0.22 * s, 1.76, 0.46]], 0.024, hull(CREAM), 5);
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    b.bar([[-0.22, 1.76 * t, 0.98 - 0.52 * t], [0.22, 1.76 * t, 0.98 - 0.52 * t]], 0.02, hull(RED), 5);
  }
  b.at(0.6, 1.02, 0.38, 0.5, () => {
    lifebuoy(b);
  });
  b.bar([[-0.46, 1.75, -0.4], [-0.46, 3.25, -0.4]], 0.022, hull(PALE), 5);
  b.surface(5, 1, (u, v) => ({ p: [-0.44 + u * 0.72, 2.86 + v * 0.36, -0.4 + 0.06 * Math.sin(u * 6)], n: [0, 0, 1], c: v > 0.5 ? RED : GOLD }), { fx: FX.LEAF });
  b.polyline([0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => [-0.44 + u * 0.72, 3.22, -0.4 + 0.06 * Math.sin(u * 6)]), false, true);
  b.polyline([0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => [-0.44 + u * 0.72, 2.86, -0.4 + 0.06 * Math.sin(u * 6)]), false, true);
}
function lifebuoy(b, r = 0.27) {
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU2, e = (i + 1) / 8 * TAU2, m = (a + e) / 2;
    b.bar([a, m, e].map((q) => [Math.sin(q) * r, Math.cos(q) * r, 0]), 0.065, hull(i % 2 ? RED : CREAM), 7, 4);
  }
}
function hammock(b, d, h = 1.35) {
  const e = d / 2, w = 1.15, y = (t) => h - 0.62 * (1 - (2 * t - 1) ** 2) - 0.12, S = 9, half = (t) => 0.2 + 0.28 * Math.sin(Math.PI * t), lift = (t) => 0.16 - 0.12 * Math.sin(Math.PI * t);
  for (let i = 0; i < S; i++) b.surface(2, 4, (u, v) => {
    const t = (i + u) / S, x = -w + 2 * w * t, k = v * 2 - 1;
    return { p: [x, y(t) + lift(t) * k * k, k * half(t)], n: [0, 0.95, -k * 0.3], c: i % 2 ? CREAM : "#e8785a" };
  }, {});
  for (const s of [-1, 1]) {
    b.polyline(Array.from({ length: 19 }, (_, i) => [-w + 2 * w * i / 18, y(i / 18) + lift(i / 18), s * half(i / 18)]));
    for (const q of [-1, 0, 1]) b.bar([[s * w, y(0) + 0.16 * q * q, q * 0.2], [s * (e - 0.1), h + 0.12, 0]], 8e-3, { c: CREAM, ink: "thin" }, 4);
  }
  b.at(0.79, y(0.843) + 0.1, 0, 0, () => b.rbox(0.25, 0.09, 0.36, 0, -0.045, 0, 0.04, hull(BLUE, { top: "#5a9ac8" })), 0, 0.62);
}
function driftwood(b) {
  b.bar([[-0.95, 0.07, 0.05], [-0.3, 0.13, -0.08], [0.4, 0.09, 0.06], [1, 0.2, 0]], 0.085, hull("#b7a48c", { fx: FX.GRAIN }), 7, 10);
  b.bar([[0.25, 0.12, 0.03], [0.45, 0.34, 0.22], [0.52, 0.52, 0.24]], 0.038, hull("#b7a48c", { fx: FX.GRAIN }), 6, 6);
  b.bar([[-0.4, 0.14, -0.05], [-0.62, 0.3, -0.26]], 0.032, hull("#a8957d"), 5);
}
function starfish(b, c = "#ee7a55", r = 0.12) {
  b.at(0, 0.012, 0, 0, () => {
    b.extrude(star(r, 0.4), 0.028, 0, 0, 0, { c, ink: "none" });
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + i * TAU2 / 5;
      b.ball(8e-3, 8e-3, 6e-3, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0.015, { c: CREAM }, 0, 3);
    }
  }, -Math.PI / 2);
}
function shell(b, kind = 0, c = "#f3c7b0") {
  if (kind) {
    for (let i = 0; i < 4; i++) b.ball(0.055 - i * 0.012, 0.05 - i * 0.011, 0.055 - i * 0.012, 0, 0.035, -0.03 + i * 0.045, { c }, 0, 5);
    return;
  }
  b.at(0, 0.01, 0, 0, () => {
    const n = 7, p = [[-0.022, 0], [0.022, 0]];
    for (let i = 0; i <= n; i++) {
      const a = 0.18 + (Math.PI - 0.36) * i / n;
      p.push([Math.cos(a) * 0.085, 0.01 + Math.sin(a) * 0.085]);
    }
    b.extrude(p, 0.022, 0, 0, 0, { c, ink: "none" });
    for (let i = 1; i < n; i++) {
      const a = 0.18 + (Math.PI - 0.36) * i / n;
      b.bar([[0, 0.01, 0.01], [Math.cos(a) * 0.078, 0.01 + Math.sin(a) * 0.078, 0.01]], 4e-3, { c: "#d79f86" }, 3);
    }
  }, -Math.PI / 2 + 0.15);
}
function crab(b, c = "#e2603f") {
  b.ball(0.1, 0.055, 0.075, 0, 0.07, 0, hull(c, { top: "#f07f55" }), 0, 7);
  for (const s of [-1, 1]) {
    b.bar([[0.03 * s, 0.1, 0.05], [0.035 * s, 0.15, 0.06]], 6e-3, hull(c), 4);
    b.ball(0.014, 0.014, 0.014, 0.035 * s, 0.155, 0.06, hull("#2a1a14"), 0, 4);
    b.bar([[0.08 * s, 0.07, 0.04], [0.15 * s, 0.08, 0.1]], 0.014, hull(c), 4);
    b.ball(0.038, 0.024, 0.045, 0.155 * s, 0.085, 0.135, hull(c), 0, 5);
    for (const z of [-0.05, -0.01, 0.03]) b.bar([[0.08 * s, 0.06, z], [0.14 * s, 0.075, z * 1.6], [0.165 * s, 0, z * 2]], 9e-3, hull(c), 4, 3);
  }
}
function beachSign(b, uv, home) {
  b.bar([[0, -0.1, 0], [0, 1.55, 0]], 0.045, hull(WOOD, { fx: FX.GRAIN }), 7);
  b.at(0, 1.18, 0.06, 0, () => {
    b.extrude([[-0.55, -0.15], [0.5, -0.15], [0.68, 0], [0.5, 0.15], [-0.55, 0.15]], 0.05, 0, 0, 0, grain(PALE));
    if (uv) {
      b.decal(0.98, 0.22, -0.03, 0, 0.028, uv);
      b.at(0, 0, 0, Math.PI, () => b.decal(0.98, 0.22, 0.03, 0, 0.028, uv));
    }
  });
  b.at(0, 0.78, 0.06, 0, () => {
    b.extrude([[0.4, -0.12], [-0.36, -0.12], [-0.52, 0], [-0.36, 0.12], [0.4, 0.12]], 0.045, 0, 0, 0, grain("#3f9c9a"));
    if (home) {
      b.decal(0.7, 0.16, 0.02, 0, 0.026, home);
      b.at(0, 0, 0, Math.PI, () => b.decal(0.7, 0.16, -0.02, 0, 0.026, home));
    }
  }, 0, -0.05);
}
function torch(b, lamp = 0) {
  b.bar([[0, -0.1, 0], [0, 1.42, 0]], 0.034, hull("#d0a860", { fx: FX.GRAIN }), 6);
  b.lathe([[0.035, 0], [0.1, 0.22], [0.085, 0.24], [0, 0.22]], 0, 1.36, 0, hull(DARK, { fx: FX.GRAIN }), 9);
  b.lathe([[0.045, 0], [0.075, 0.08], [0.05, 0.19], [0, 0.32]], 0, 1.58, 0, { c: "#ffb347", glow: 0.95, lamp, ink: "hull" }, 8);
}

// src/reference/beachModel.ts
var PIECES = {
  palm: (b) => palm(b),
  umbrella: (b) => umbrella(b),
  deckchair: (b) => deckChair(b),
  towel: (b) => towel(b),
  hammock: (b) => {
    hammock(b, 4);
    for (const s of [-1, 1]) b.at(2 * s, 0, 0, s, () => palm(b, 4.4, 0.7, s + 2));
  },
  juicebar: (b, uv) => {
    juiceBar(b, 0, uv.juice);
    for (const s of [-1, 1]) b.at(1.05 * s, 0, 1.68, 0, () => barStool(b));
  },
  campfire: (b) => {
    campfire(b);
    b.at(0, 0, -1.75, 0, () => logSeat(b));
    for (const s of [-1, 1]) b.at(1.85 * s, 0, 0.1, Math.PI / 2, () => logSeat(b));
  },
  log: (b) => logSeat(b),
  lifeguard: (b) => lifeguard(b),
  volleyball: (b) => volleyNet(b),
  rowboat: (b) => rowboat(b),
  surfboards: (b) => {
    surfboard(b);
    b.at(-0.75, 0, 0.05, 0.25, () => surfboard(b, "#e0523f", "#fbf1dc"));
    b.at(0.75, 0, 0.05, -0.25, () => surfboard(b, "#f4bd4a", "#3f7fb5"));
  },
  sandcastle: (b) => {
    sandcastle(b);
    b.at(1, 0, 0.3, 0, () => bucket(b));
    b.at(1.3, 0, 0, 0.8, () => spade(b), 0.25);
  },
  coolbox: (b) => coolBox(b),
  torch: (b) => torch(b),
  sign: (b, uv) => beachSign(b, uv.beach, uv.home),
  lifebuoy: (b) => b.at(0, 0.34, 0, 0, () => lifebuoy(b)),
  driftwood: (b) => driftwood(b),
  crab: (b) => crab(b),
  starfish: (b) => starfish(b),
  shells: (b) => {
    shell(b);
    b.at(0.22, 0, 0.05, 0.6, () => shell(b, 1, "#fbeedd"));
  },
  coconut: (b) => coconut(b, 0, 0, 0)
};
var BEACH_PIECES = Object.keys(PIECES);
var BEACH_SCENE = [{ name: "hammock", x: -5.2, z: -3.4, yaw: 0.25 }, { name: "juicebar", x: 3.4, z: -3.2, yaw: -0.35 }, { name: "umbrella", x: -1.6, z: 0.8, yaw: 0.4 }, { name: "deckchair", x: -2.5, z: 1.1 }, { name: "deckchair", x: -0.7, z: 1.1 }, { name: "towel", x: 0.7, z: 1.5, yaw: -0.2 }, { name: "campfire", x: -5.6, z: 1.6 }, { name: "surfboards", x: 7, z: -1.6, yaw: -0.4 }, { name: "rowboat", x: 5.6, z: 2.6, yaw: 1 }, { name: "sandcastle", x: 0.4, z: 3.8, yaw: 0.3 }, { name: "coolbox", x: -3.6, z: 0.4, yaw: 0.5 }, { name: "torch", x: 1.2, z: -1.2 }, { name: "crab", x: 2.6, z: 3.6, yaw: -0.6 }, { name: "starfish", x: -1.8, z: 4.4, yaw: 0.8 }, { name: "shells", x: -3, z: 4 }, { name: "driftwood", x: 3.2, z: 5, yaw: 0.2 }];
var NOISE = `float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;
var WIND = `uniform float uTime,uFire; vec3 wind(vec3 p,float fx,float id){ if(abs(fx-1.)<.5){ float s=uTime*1.3+p.x*.7+p.z*.5; p+=vec3(sin(s),.35*sin(s*1.7+1.),cos(s*.8))*.022*clamp(p.y,0.,3.); }
    if(abs(fx-17.)<.5){ float y=p.y, h=clamp(y-.05,0.,1.2); if(id>29.5){ float q=fract(uTime*(.34+.05*fract(id*.37))+id*.377); p+=vec3(sin(uTime*2.1+id*3.)*.16*q,q*1.35,cos(uTime*1.7+id*5.)*.16*q); }   // sparks
      else { float t=uTime*(5.2+fract(id*.618)*2.4)+id*2.3, s=h*h; p.xz+=vec2(sin(t-y*5.),cos(t*.83-y*4.))*.085*s; p.y+=h*(.13*sin(t*1.35)+.07*sin(t*2.7+1.)); } if(uFire<.5)p=vec3(0.); } return p; }`;
var VERT = `attribute vec4 aCol,aMeta; ${WIND} varying vec3 vN,vW,vO; varying vec4 vCol; flat varying float vFx,vId; varying vec2 vUv;
  void main(){ vec4 w=modelMatrix*vec4(wind(position,aMeta.y,aMeta.z),1.); vN=mat3(modelMatrix)*normal; vW=w.xyz; vO=position; vCol=aCol; vFx=aMeta.y; vId=aMeta.z; vUv=vec2(0.);
    #ifdef DECAL
      vUv=uv;
    #endif
    gl_Position=projectionMatrix*viewMatrix*w; }`;
var FRAG = `varying vec3 vN,vW,vO; varying vec4 vCol; flat varying float vFx,vId; varying vec2 vUv; uniform vec3 uKey,uKeyCol,uShadeCol; uniform float uTime; uniform sampler2D uAtlas; ${NOISE}
  void main(){ vec3 N=normalize(vN), c=vCol.rgb; float glow=vCol.a;
    #ifdef DECAL
      vec4 t=texture2D(uAtlas,vUv); if(t.a<.35) discard; c*=t.rgb;
    #endif
    if(abs(vFx-7.)<.5) c*=.95+.09*vn(vec2((vO.x+vO.z)*1.8,vO.y*1.8)*vec2(1.,7.));
    if(abs(vFx-1.)<.5){ float up=dot(N,normalize(vec3(-.3,.9,.35)))+(vn(vO.xz*7.+vO.y*5.)-.5)*.75; c=mix(c*vec3(.72,.80,.84),c,smoothstep(-.25,-.18,up)); c=mix(c,c*vec3(1.24,1.18,.86),smoothstep(.52,.58,up)); }
    if(abs(vFx-17.)<.5){ float h=vW.y+.10*vn(vec2(vO.x*7.+vId*3.,vO.y*5.-uTime*3.6)); c=mix(mix(vec3(1.,.90,.52),vec3(1.,.72,.26),smoothstep(.15,.18,h)),c,smoothstep(.33,.37,h)); c=mix(c,vec3(.90,.27,.12),smoothstep(.72,.78,h)*step(vId,29.)*.8); }
    vec3 L=mix(uShadeCol,uKeyCol,smoothstep(.01,.05,dot(N,uKey)))*(.92+.10*N.y); c*=.955+.09*vn(vW.xz*.9+vW.y*1.3); c=mix(c*min(L,vec3(1.16)),c,glow);
    gl_FragColor=vec4(c*(1.+(hash(floor(gl_FragCoord.xy))-.5)*.045),1.); }`;
var HULL = `attribute vec4 aMeta; ${WIND} uniform vec2 uRes; uniform float uInkPx;
  void main(){ vec3 w=(modelMatrix*vec4(wind(position,aMeta.y,aMeta.z),1.)).xyz, n=normalize(mat3(modelMatrix)*normal); float s=length(modelMatrix[0].xyz), px=2./(projectionMatrix[1][1]*uRes.y)*(projectionMatrix[3][3]>.5?1.:distance(cameraPosition,w)); w+=n*clamp(px*uInkPx,.002*s,.036*s); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
var EDGE = `attribute vec3 aA,aB; attribute vec4 aMeta; uniform vec2 uRes; uniform float uInkPx;
  void main(){ vec3 a=(modelMatrix*vec4(aA,1.)).xyz, b=(modelMatrix*vec4(aB,1.)).xyz; a+=normalize(cameraPosition-a)*.012; b+=normalize(cameraPosition-b)*.012; vec4 va=viewMatrix*vec4(a,1.), vb=viewMatrix*vec4(b,1.); if(va.z>-.05||vb.z>-.05){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec4 ca=projectionMatrix*va, cb=projectionMatrix*vb, c=mix(ca,cb,position.x); vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); c.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.5)*uInkPx*(aMeta.z>.5?.62:1.)*2./uRes*c.w; gl_Position=c; }`;
var INK = "uniform vec3 uInk; void main(){ gl_FragColor=vec4(uInk,1.); }";
function signs() {
  const e = document.createElement("canvas");
  e.width = 512;
  e.height = 512;
  const c = e.getContext("2d"), font = '"Nunito Variable","Nunito","Segoe UI",system-ui,sans-serif', uv = {};
  [["beach", "BEACH", "#dcb684", "#5a3620", 78], ["juice", "FRESH COCONUTS", "#3f9c9a", "#fff3d6", 50], ["home", "HOME", "#3f9c9a", "#fff3d6", 78]].forEach(([id, s, back, ink, size], i) => {
    const y = 4 + i * 110;
    c.fillStyle = back;
    c.fillRect(4, y, 500, 100);
    c.fillStyle = ink;
    c.font = `900 ${size}px ${font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(s, 254, y + 53, 470);
    uv[id] = [6 / 512, 1 - (y + 98) / 512, 502 / 512, 1 - (y + 2) / 512];
  });
  const map = new THREE3.CanvasTexture(e);
  map.anisotropy = 8;
  return { map, uv };
}
var BeachModel = class {
  group = new THREE3.Group();
  uniforms;
  own = [];
  constructor(what = "palm", o = {}) {
    const art = signs(), b = new MeshBatch(() => [0, 0, 0, 0]);
    for (const q of typeof what === "string" ? [{ name: what }] : what) b.at(q.x ?? 0, 0, q.z ?? 0, q.yaw ?? 0, () => PIECES[q.name](b, art.uv));
    const U = this.uniforms = {
      uTime: { value: 0 },
      /** 1 the campfire burns, 0 it is out */
      uFire: { value: 1 },
      uRes: { value: new THREE3.Vector2(1, 1) },
      uInkPx: { value: o.ink ?? 1.5 },
      uInk: { value: new THREE3.Vector3(0.165, 0.102, 0.078) },
      uAtlas: { value: art.map },
      /** towards the sun */
      uKey: { value: new THREE3.Vector3(-0.36, 0.72, 0.6).normalize() },
      uKeyCol: { value: new THREE3.Vector3(1.1, 1.02, 0.88) },
      uShadeCol: { value: new THREE3.Vector3(0.68, 0.63, 0.74) }
    }, size = new THREE3.Vector2();
    this.own.push(art.map);
    const add2 = (g, vertexShader, fragmentShader, side, defines = {}) => {
      const m = new THREE3.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines }), x = new THREE3.Mesh(g, m);
      x.frustumCulled = false;
      x.onBeforeRender = (r) => {
        const t = r.getRenderTarget();
        if (t) U.uRes.value.set(t.width, t.height);
        else U.uRes.value.copy(r.getDrawingBufferSize(size));
      };
      this.own.push(g, m);
      this.group.add(x);
    };
    add2(MeshBatch.geometry(b.fill), VERT, FRAG, THREE3.DoubleSide);
    if (b.hull.idx.length) add2(MeshBatch.geometry(b.hull), HULL, INK, THREE3.BackSide);
    if (b.edgeMeta.length) add2(b.edgeGeometry(), EDGE, INK, THREE3.DoubleSide);
    if (b.decals.idx.length) add2(MeshBatch.geometry(b.decals), VERT, FRAG, THREE3.DoubleSide, { DECAL: "" });
  }
  /** Call once a frame: leaves sway and the fire burns. */
  update(dt) {
    this.uniforms.uTime.value += dt;
  }
  dispose() {
    for (const d of this.own) d.dispose();
    this.group.removeFromParent();
  }
};
var createBeach = (what, o) => new BeachModel(what, o);
export {
  BEACH_PIECES,
  BEACH_SCENE,
  BeachModel,
  createBeach
};
