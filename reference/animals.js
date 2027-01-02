/* =====================================================================
   GHIBLI BEACH ANIMALS: clownfish, blue tang, butterflyfish, parrotfish,
   sardine, sea turtle, ray, jellyfish, dolphin, crabs, hermit crab,
   seagull, sandpiper, sea eagle and pelican. No model or image downloads:
   every shape is built in code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/creatures.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy animals.js next to your code):
     import { createAnimal, ANIMAL_NAMES, ANIMAL_ACTIONS } from './animals.js';
     const turtle = createAnimal('turtle');      ANIMAL_NAMES lists the names
     scene.add(turtle.group);                    a normal THREE.Group: move, turn, scale it
     turtle.actions[0] = 'walk';                 swim, walk, fly or rest (see ANIMAL_ACTIONS)
     turtle.update(dt);                          once a frame
     turtle.dispose();
   MANY ANIMALS IN TWO DRAW CALLS:
     const flock = createAnimal(['seagull', 'seagull', 'crab'], { sea: 0 });
     flock.poses[1].x = 3; flock.poses[1].yaw = .5; flock.poses[2].size = 1.2;
     sea: the height of your water, which tints what is below it.
   They face +z. Whatever has legs stands on y = 0. Fish are a metre long,
   so set size to the length you want.
   AS A PICTURE ON A PAGE: <iframe src="animals.html?embed&animal=turtle"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/animalsModel.ts
import * as THREE4 from "three";

// src/world/creatures.ts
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
    const sub = (a, b2) => [a[0] - b2[0], a[1] - b2[1], a[2] - b2[2]], cross = (a, b2) => [a[1] * b2[2] - a[2] * b2[1], a[2] * b2[0] - a[0] * b2[2], a[0] * b2[1] - a[1] * b2[0]], dot = (a, b2) => a[0] * b2[0] + a[1] * b2[1] + a[2] * b2[2], hullTri = [], faces = [];
    const face = (ids, out, tint) => {
      let q = ids.map(([j, i]) => rings[j][i]), f = cross(sub(q[2], q[0]), sub(q[3] ?? q[1], q[1] === q[3] ? q[0] : q[1]));
      if (ids.length === 3) f = cross(sub(q[1], q[0]), sub(q[2], q[0]));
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
      face([[j, i], [j, e], [j + 1, e], [j + 1, i]], (m, f) => dot(sub(m, c), f));
    }
    for (const [j, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
      const w = sub(mid[j], mid[o]), tris = THREE2.ShapeUtils.triangulateShape(rings[j].map((p) => new THREE2.Vector2(p[0], p[1])), []);
      for (const t of tris) face(t.map((i) => [j, i]), (_m, f) => dot(w, f), j && cap ? hex(cap) : void 0);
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
        for (const g of round.get(j * n + i)) if (dot(g, f) > 0.76) for (let a = 0; a < 3; a++) s[a] += g[a];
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

// src/world/creatures.ts
var PAINT = { PLAIN: 0, CLOWN: 1, TANG: 2, BUTTERFLY: 3, PARROT: 4, SHELL: 5, BELLY: 6, JELLY: 7, SPOTS: 8 };
var hull = (c, fx = 0, top) => ({ c, fx, top, ink: "hull" });
var bare = (c, fx = 0) => ({ c, fx, ink: "none" });
var TAU = Math.PI * 2;
var tube = (b, rows, k, n = 9) => b.loft(rows.map(([z, y, h, w]) => Array.from({ length: n }, (_, i) => {
  const a = i / n * TAU;
  return [Math.cos(a) * w, y + Math.sin(a) * h, z];
})), k);
var fin = (b, pts, k, thick = 0.012) => {
  const m = pts.length, half = Math.ceil(m / 2);
  b.loft(Array.from({ length: half }, (_, i) => {
    const [z0, y0] = pts[i], [z1, y1] = pts[m - 1 - i], c = (q) => i === 0 && q === 0 ? 0.5 : 1;
    return [[thick * c(1), y0, z0], [thick, y1, z1], [-thick, y1, z1], [-thick * c(1), y0, z0]];
  }), k);
};
var eyes = (b, x, y, z, r, white = "#fdfaf0") => {
  for (const s of [-1, 1]) {
    b.ball(r * 0.6, r, r, s * x, y, z, bare(white), 0, 5);
    b.ball(r * 0.45, r * 0.62, r * 0.62, s * (x + r * 0.32), y, z + r * 0.22, bare("#1a1620"), 0, 4);
  }
};
var wing = (b, s, rows, k, thick = 0.016) => b.loft(rows.map(([x, f, q, y]) => [[s * x, y + thick, f], [s * x, y + thick * 1.4, (f * 2 + q) / 3], [s * x, y, q], [s * x, y - thick, (f * 2 + q) / 3]]), k);
function fish(b, o, n = 9) {
  const { h, w } = o, s = o.snout ?? 0;
  tube(b, [[0.5 + s, 0, 0.012, 0.012], [0.45, 0, h * 0.34, w * 0.42], [0.34, 0.01, h * 0.72, w * 0.82], [0.16, 0.01, h, w], [-0.04, 5e-3, h * 0.92, w * 0.88], [-0.2, 0, h * 0.56, w * 0.5], [-0.31, 0, h * 0.26, w * 0.22]], hull(o.c, o.paint), n);
  if (o.tail === "fork") for (const e of [1, -1]) fin(b, [[-0.27, 0.03 * e], [-0.36, 0.1 * e], [-0.5, 0.21 * e], [-0.41, 0], [-0.27, -0.02 * e]], hull(o.fin, 0));
  else fin(b, [[-0.27, 0.05], [-0.46, 0.16], [-0.5, 0.06], [-0.5, -0.06], [-0.46, -0.16], [-0.27, -0.05]], hull(o.fin, 0));
  const q = o.crest ?? 0.09;
  fin(b, [[0.2, h * 0.92], [0.08, h + q], [-0.1, h * 0.84 + q * 0.8], [-0.22, h * 0.5], [0, h * 0.8]], hull(o.fin, 0));
  fin(b, [[-0.02, -h * 0.8], [-0.12, -h * 0.7 - q * 0.8], [-0.22, -h * 0.48], [-0.1, -h * 0.6]], hull(o.fin, 0));
  for (const e of [-1, 1]) b.withBone(e > 0 ? 1 /* WingL */ : 2 /* WingR */, () => wing(b, e, [[w * 0.86, 0.17, 0.08, -h * 0.18], [w + 0.09, 0.1, -0.03, -h * 0.28], [w + 0.13, 0.05, -0.04, -h * 0.34]], hull(o.fin, 0), 8e-3));
  eyes(b, w * 0.72, h * 0.22, 0.345, 0.035);
}
function bird(b, o) {
  const { len: L, fat: F, span: S, chord: C } = o, y = o.legs, up = o.neck ?? 0;
  tube(b, [[L * 0.42, y + F * 1, F * 0.5, F * 0.5], [L * 0.26, y + F * 0.95, F * 0.86, F * 0.84], [L * 0.02, y + F * 0.85, F, F], [-L * 0.24, y + F * 0.95, F * 0.72, F * 0.74], [-L * 0.42, y + F * 1.08, F * 0.3, F * 0.4]], hull(o.body, PAINT.PLAIN), 9);
  b.at(0, y + F * 1.1, 0, 0, () => b.loft([[-L * 0.34, F * 0.42, 0.012], [-L * 0.52, F * 0.52, 0.01], [-L * 0.66, F * 0.6, 8e-3]].map(([z, w, t]) => [[w, 0, z], [0, t, z], [-w, 0, z], [0, -t, z]]), hull(o.tip === o.body ? o.body : o.body)));
  b.withBone(7 /* Head */, () => {
    const hz = L * 0.5 + up * 0.35, hy = y + F * 1.55 + up;
    if (up) b.bar([[0, y + F * 1.2, L * 0.36], [0, y + F * 1.2 + up * 0.45, L * 0.5 + up * 0.45], [0, hy - F * 0.1, hz]], F * 0.32, hull(o.head ?? o.body), 7, 5);
    else b.ball(F * 0.46, F * 0.5, F * 0.5, 0, y + F * 1.22, L * 0.42, hull(o.head ?? o.body), 0, 6);
    const r = F * 0.56;
    b.ball(r, r * 0.95, r * 1.12, 0, hy, hz, hull(o.head ?? o.body), 0, 7);
    eyes(b, r * 0.8, hy + r * 0.18, hz + r * 0.42, r * 0.24, o.hook ? "#f6d25a" : "#fdfaf0");
    const B = o.billLen;
    b.bar(o.hook ? [[0, hy + r * 0.04, hz + r * 0.8], [0, hy + r * 0.06, hz + r * 0.9 + B * 0.7], [0, hy - B * 0.45, hz + r * 0.9 + B]] : [[0, hy - r * 0.06, hz + r * 0.8], [0, hy - r * 0.16 - B * 0.1, hz + r * 0.8 + B]], r * (o.hook ? 0.3 : 0.2), hull(o.bill), 6, 5);
    if (o.pouch) for (const [q, k] of [[0.18, 1], [0.42, 0.95], [0.66, 0.62]]) b.ball(r * 0.34 * k, r * 0.36 * k, B * 0.2, 0, hy - r * 0.22 - B * 0.1 * q - r * 0.22 * k, hz + r * 0.8 + B * q, hull("#f3bf5c"), 0, 6);
  });
  for (const s of [-1, 1]) {
    const wy = y + F * 1.45, x0 = F * 0.55, x1 = S * 0.46, l = s > 0;
    b.withBone(l ? 1 /* WingL */ : 2 /* WingR */, () => wing(b, s, [[x0, L * 0.22, L * 0.22 - C, wy], [x0 + (x1 - x0) * 0.55, L * 0.25, L * 0.2 - C, wy + 0.01], [x1, L * 0.27, L * 0.22 - C * 0.86, wy + 0.01]], hull(o.back)));
    b.withBone(l ? 3 /* TipL */ : 4 /* TipR */, () => {
      wing(b, s, [[x1, L * 0.27, L * 0.22 - C * 0.86, wy + 0.01], [x1 + (S - x1) * 0.5, L * 0.2, L * 0.1 - C * 0.74, wy + 0.01]], hull(o.back));
      wing(b, s, [[x1 + (S - x1) * 0.5, L * 0.2, L * 0.1 - C * 0.74, wy + 0.01], [S * 0.97, L * 0.02, -C * 0.6, wy + 0.01], [S, -L * 0.1, -C * 0.52, wy + 0.01]], hull(o.tip));
      if (o.hook) for (let i = 0; i < 4; i++) b.bar([[s * (S * 0.8 + i * 0.02), wy, L * 0.06 - i * C * 0.2], [s * (S * 1.1 - i * 0.035), wy + 0.02, L * 0.02 - i * C * 0.24]], 0.02, hull(o.tip), 4);
    });
    b.withBone(l ? 5 /* LegA */ : 6 /* LegB */, () => {
      b.bar([[s * F * 0.38, y + F * 0.3, 0], [s * F * 0.38, 0.012, 0]], Math.max(7e-3, F * 0.07), bare(o.leg), 4);
      b.bar([[s * F * 0.38, 0.01, -0.01], [s * F * 0.38, 0.01, F * 0.5]], Math.max(8e-3, F * 0.1), bare(o.leg), 4);
    });
  }
}
function crab(b, c, top) {
  b.ball(0.1, 0.05, 0.075, 0, 0.072, 0, hull(c, PAINT.SPOTS, top), 0, 8);
  for (const s of [-1, 1]) {
    b.bar([[0.032 * s, 0.1, 0.05], [0.038 * s, 0.155, 0.062]], 6e-3, hull(c), 4);
    b.ball(0.015, 0.015, 0.015, 0.038 * s, 0.16, 0.062, hull("#2a1a14"), 0, 4);
    b.withBone(s > 0 ? 1 /* WingL */ : 2 /* WingR */, () => {
      b.bar([[0.08 * s, 0.07, 0.04], [0.135 * s, 0.075, 0.075], [0.15 * s, 0.085, 0.115]], 0.014, hull(c), 5, 4);
      b.ball(0.03, 0.024, 0.034, 0.15 * s, 0.09, 0.13, hull(c), 0, 5);
      b.bar([[0.166 * s, 0.095, 0.14], [0.168 * s, 0.098, 0.185], [0.15 * s, 0.096, 0.2]], 0.011, hull(c), 4, 4);
      b.bar([[0.134 * s, 0.09, 0.145], [0.13 * s, 0.094, 0.178], [0.142 * s, 0.096, 0.196]], 8e-3, hull(c), 4, 4);
    });
    [-0.052, -0.018, 0.016, 0.046].forEach((z, i) => b.withBone(i % 2 === (s > 0 ? 0 : 1) ? 5 /* LegA */ : 6 /* LegB */, () => b.bar([[0.08 * s, 0.065, z], [0.145 * s, 0.085, z * 1.7], [0.178 * s, 4e-3, z * 2.1]], 85e-4, hull(c), 4, 4)));
  }
}
var ANIMALS = {
  clownfish: (b) => fish(b, { c: "#f2722b", fin: "#f58a3a", paint: PAINT.CLOWN, h: 0.21, w: 0.115, tail: "fan" }),
  bluetang: (b) => fish(b, { c: "#2f6fd6", fin: "#f6cf3a", paint: PAINT.TANG, h: 0.27, w: 0.085, tail: "fan", crest: 0.06 }),
  butterflyfish: (b) => fish(b, { c: "#f7d64a", fin: "#f2b52e", paint: PAINT.BUTTERFLY, h: 0.32, w: 0.075, tail: "fan", snout: 0.07, crest: 0.08 }),
  parrotfish: (b) => fish(b, { c: "#35b7a4", fin: "#f07fa0", paint: PAINT.PARROT, h: 0.2, w: 0.12, tail: "fan", crest: 0.06 }),
  sardine: (b) => fish(b, { c: "#8fb3c6", fin: "#a9c4cf", paint: PAINT.BELLY, h: 0.105, w: 0.065, tail: "fork", crest: 0.04 }, 7),
  turtle(b) {
    b.at(0, 0.1, 0, 0, () => {
      b.ball(0.36, 0.17, 0.43, 0, 0.02, 0, hull("#7a8f45", PAINT.SHELL, "#93a552"), 0, 10);
      b.ball(0.33, 0.085, 0.4, 0, -0.03, 0, hull("#e6d49a"), 0, 8);
      b.withBone(7 /* Head */, () => {
        b.bar([[0, 0.01, 0.34], [0, 0.05, 0.5]], 0.075, hull("#8fae62", PAINT.SPOTS), 7);
        b.ball(0.095, 0.085, 0.125, 0, 0.07, 0.56, hull("#8fae62", PAINT.SPOTS), 0, 7);
        eyes(b, 0.078, 0.09, 0.6, 0.026);
      });
      for (const s of [-1, 1]) {
        b.withBone(s > 0 ? 1 /* WingL */ : 2 /* WingR */, () => wing(b, s, [[0.26, 0.32, 0.12, -0.02], [0.44, 0.34, 0.1, -0.03], [0.62, 0.2, -0.02, -0.04], [0.74, 0.02, -0.12, -0.045], [0.78, -0.1, -0.15, -0.045]], hull("#8fae62", PAINT.SPOTS), 0.026));
        b.withBone(s > 0 ? 5 /* LegA */ : 6 /* LegB */, () => wing(b, s, [[0.16, -0.28, -0.42, -0.03], [0.28, -0.36, -0.54, -0.035], [0.33, -0.46, -0.58, -0.035]], hull("#8fae62", PAINT.SPOTS), 0.022));
      }
      b.bar([[0, 0, -0.4], [0, -0.01, -0.5]], 0.025, hull("#8fae62"), 5);
    });
  },
  ray(b) {
    b.withBone(10 /* Fin */, () => {
      b.loft([-1, -0.72, -0.44, -0.18, 0, 0.18, 0.44, 0.72, 1].map((u) => {
        const a = Math.abs(u), f = 0.46 - 0.4 * a ** 1.5, q = -0.34 + 0.3 * a ** 1.4, t = 0.075 * (1 - a) ** 0.8 + 6e-3;
        return [[u * 0.72, 0, f], [u * 0.72, t, f * 0.55 + q * 0.45], [u * 0.72, t * 0.55, f * 0.2 + q * 0.8], [u * 0.72, 0, q], [u * 0.72, -t * 0.5, (f + q) / 2]];
      }), hull("#5f7f93", PAINT.SPOTS));
    });
    eyes(b, 0.1, 0.075, 0.26, 0.024);
    b.bar([[0, 0.02, -0.3], [0, 0.02, -0.7], [0, 0.01, -1.15]], 0.014, hull("#4d6a7d"), 5, 8);
  },
  jellyfish(b) {
    b.withBone(8 /* Jelly */, () => {
      b.lathe([[0.13, -0.02], [0.215, -0.03], [0.235, 0.02], [0.205, 0.12], [0.12, 0.2], [0, 0.225]], 0, 0, 0, hull("#f0a6c4", PAINT.JELLY, "#f7c4d8"), 14);
      for (let i = 0; i < 4; i++) {
        const a = i / 4 * TAU;
        b.bar([[Math.sin(a) * 0.05, -0.01, Math.cos(a) * 0.05], [Math.sin(a + 0.6) * 0.08, -0.18, Math.cos(a + 0.6) * 0.08], [Math.sin(a) * 0.05, -0.36, Math.cos(a) * 0.05]], 0.02, hull("#f7d0de", PAINT.JELLY), 5, 6);
      }
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * TAU + 0.2;
        b.bar([[Math.sin(a) * 0.2, -0.02, Math.cos(a) * 0.2], [Math.sin(a + 0.3) * 0.18, -0.24, Math.cos(a + 0.3) * 0.18], [Math.sin(a) * 0.15, -0.5, Math.cos(a) * 0.15]], 6e-3, bare("#e58fb2", PAINT.JELLY), 3, 5);
      }
    });
  },
  dolphin(b) {
    tube(b, [[1.1, -0.02, 0.02, 0.024], [1.02, -0.02, 0.045, 0.05], [0.86, -0.01, 0.062, 0.066], [0.8, 0.035, 0.125, 0.118], [0.62, 0.05, 0.185, 0.175], [0.3, 0.04, 0.235, 0.22], [-0.05, 0.03, 0.235, 0.215], [-0.4, 0.02, 0.17, 0.15], [-0.72, 0.01, 0.09, 0.075], [-0.94, 0, 0.045, 0.035]], hull("#6f93ad", PAINT.BELLY), 11);
    fin(b, [[0.12, 0.25], [-0.06, 0.46], [-0.18, 0.5], [-0.14, 0.36], [-0.18, 0.23]], hull("#5f829c"), 0.018);
    for (const s of [-1, 1]) {
      wing(b, s, [[0.14, 0.48, 0.26, -0.08], [0.3, 0.38, 0.18, -0.17], [0.42, 0.22, 0.12, -0.23]], hull("#5f829c"), 0.02);
      wing(b, s, [[0.02, -0.82, -1, 0], [0.16, -0.94, -1.1, 0], [0.3, -1.1, -1.18, 0]], hull("#5f829c"), 0.016);
      b.bar([[0.06 * s, -0.025, 1], [0.098 * s, -0.02, 0.84], [0.135 * s, 0.02, 0.74]], 7e-3, bare("#2f4354"), 4, 6);
    }
    eyes(b, 0.135, 0.065, 0.71, 0.022, "#e9f0f2");
  },
  crab: (b) => crab(b, "#e2603f", "#f07f55"),
  bluecrab: (b) => crab(b, "#3f7fa8", "#5fa3c4"),
  hermitcrab(b) {
    b.at(0, 0.02, -0.05, 0, () => {
      for (let i = 0; i < 5; i++) {
        const t = i / 5;
        b.ball(0.066 * (1 - t * 0.78), 0.06 * (1 - t * 0.78), 0.052 * (1 - t * 0.6), 0.01 * i, 0.07 + 0.022 * i, -0.018 - 0.026 * i, hull(i % 2 ? "#e9b98a" : "#f6dfb8"), 0, 7);
      }
    });
    b.ball(0.05, 0.038, 0.05, 0, 0.055, 0.06, hull("#e07048", PAINT.SPOTS), 0, 6);
    for (const s of [-1, 1]) {
      b.bar([[0.018 * s, 0.08, 0.09], [0.024 * s, 0.13, 0.1]], 55e-4, hull("#e07048"), 4);
      b.ball(0.011, 0.011, 0.011, 0.024 * s, 0.135, 0.1, hull("#2a1a14"), 0, 4);
      b.withBone(s > 0 ? 1 /* WingL */ : 2 /* WingR */, () => {
        b.bar([[0.035 * s, 0.05, 0.09], [0.065 * s, 0.05, 0.13]], 0.012, hull("#e07048"), 4);
        b.ball(0.024, 0.02, 0.032, 0.068 * s, 0.05, 0.155, hull("#e07048"), 0, 5);
      });
      for (const z of [0.03, 0.07]) b.withBone(z > 0.05 === s > 0 ? 5 /* LegA */ : 6 /* LegB */, () => b.bar([[0.03 * s, 0.05, z], [0.09 * s, 0.06, z * 1.3], [0.115 * s, 3e-3, z * 1.5]], 8e-3, hull("#e07048"), 4, 4));
    }
  },
  seagull: (b) => bird(b, { body: "#fbf7ec", back: "#a9b6c4", tip: "#3a3f4a", bill: "#f2a53a", leg: "#e88a4a", len: 0.46, fat: 0.085, span: 0.66, chord: 0.17, billLen: 0.075, legs: 0.11 }),
  sandpiper: (b) => bird(b, { body: "#f6efe0", back: "#a88a64", tip: "#5c4a38", bill: "#3a3230", leg: "#5a5048", len: 0.19, fat: 0.04, span: 0.21, chord: 0.075, billLen: 0.06, head: "#c9ab82", legs: 0.075 }),
  seaeagle: (b) => bird(b, { body: "#5f432c", back: "#74543a", tip: "#3d2b1f", bill: "#f4bd4a", leg: "#f4bd4a", len: 0.8, fat: 0.135, span: 1.1, chord: 0.34, billLen: 0.075, hook: true, head: "#fbf7ec", legs: 0.1 }),
  pelican: (b) => bird(b, { body: "#fbf3e2", back: "#f3e6cf", tip: "#4a4340", bill: "#f0b04a", leg: "#e58a4a", len: 0.74, fat: 0.155, span: 1.05, chord: 0.3, billLen: 0.3, pouch: true, neck: 0.2, legs: 0.1 })
};
var JOINTS = {
  clownfish: [0.1, -0.04, 9, 0, 0.12, 0.4],
  bluetang: [0.07, -0.05, 9, 0, 0.1, 0.4],
  butterflyfish: [0.06, -0.06, 9, 0, 0.1, 0.4],
  parrotfish: [0.1, -0.04, 9, 0, 0.12, 0.4],
  sardine: [0.06, -0.02, 9, 0, 0.08, 0.4],
  turtle: [0.26, 0.08, 9, 0.08, 0.5, 0.52],
  ray: [0, 0, 9, 0, 0.7, 0.4],
  jellyfish: [0, 0, 9, 0, 0.2, 0.2],
  dolphin: [0, 0, 9, 0, 0.3, 1],
  crab: [0.08, 0.07, 9, 0.07, 0.17, 0.12],
  bluecrab: [0.08, 0.07, 9, 0.07, 0.17, 0.12],
  hermitcrab: [0.035, 0.05, 9, 0.05, 0.13, 0.14],
  seagull: [0.047, 0.233, 0.304, 0.13, 0.12, 0.24],
  sandpiper: [0.022, 0.133, 0.097, 0.085, 0.06, 0.11],
  seaeagle: [0.074, 0.296, 0.506, 0.14, 0.22, 0.42],
  pelican: [0.085, 0.325, 0.483, 0.14, 0.24, 0.42]
};
var ROW = 5;
var RIG = (
  /* glsl */
  `attribute vec4 aMeta; attribute float aWho; uniform highp sampler2D uPose;
  vec2 rot(vec2 v,float a){ float s=sin(a),c=cos(a); return vec2(v.x*c-v.y*s,v.x*s+v.y*c); }
  bool move(inout vec3 p,inout vec3 n){ int r=int(aWho+.5), k=int(aMeta.x+.5); vec4 A=texelFetch(uPose,ivec2(0,r),0),B=texelFetch(uPose,ivec2(1,r),0),C=texelFetch(uPose,ivec2(2,r),0),D=texelFetch(uPose,ivec2(3,r),0),E=texelFetch(uPose,ivec2(4,r),0); if(A.w<=0.)return false;
    if(k==${9 /* Shade */}){ if(E.y<=.01)return false; vec2 q=rot(p.xz*A.w,-B.x); p=vec3(A.x+q.x,E.x+.014,A.z+q.y); n=vec3(0.,1.,0.); return true; }
    if(k>=${1 /* WingL */}&&k<=${4 /* TipR */}){ float s=(k==${1 /* WingL */}||k==${3 /* TipL */})?1.:-1., u=abs(p.x)-D.x, a=C.y*(sin(C.x)+.12)*(1.-C.z); bool tip=k>=${3 /* TipL */};
      if(tip){ float b=C.y*.85*sin(C.x-1.1)*(1.-C.z); vec2 q=rot(vec2(abs(p.x)-D.z,p.y-D.y),b); p.x=s*(D.z+q.x); p.y=D.y+q.y; n.xy=rot(n.xy,s*b); u=abs(p.x)-D.x; }
      if(C.z>0.){ p.z-=max(0.,u)*.62*C.z; p.y-=max(0.,u)*.22*C.z; p.x=s*(D.x+u*mix(1.,.10,C.z)+.012*C.z); u=abs(p.x)-D.x; }
      vec2 q=rot(vec2(u,p.y-D.y),a); p.x=s*(D.x+q.x); p.y=D.y+q.y; n.xy=rot(n.xy,s*a); if(E.z!=0.){ vec2 w=rot(vec2(p.x-s*D.x,p.z),s*E.z*sin(C.x)); p.x=s*D.x+w.x; p.z=w.y; } }
    else if(k==${5 /* LegA */}||k==${6 /* LegB */}){ float a=C.w*sin(C.x+(k==${5 /* LegA */}?0.:3.1416)); if(E.w<=0.&&D.w>.082)a+=1.42*(1.-C.z); /* a flying bird trails its legs */ if(E.w>0.){ p.x+=a*.10*step(p.y,.05); p.y+=max(0.,cos(C.x+(k==${5 /* LegA */}?0.:3.1416)))*.03*step(p.y,.05)*step(.01,C.w); } else { vec2 q=rot(vec2(p.y-D.w,p.z),a); p.y=D.w+q.x; p.z=q.y; } }
    else if(k==${8 /* Jelly */}){ float a=sin(C.x+min(0.,p.y)*6.); p.xz*=1.+.16*a; p.y*=1.-.10*a; p.xz+=vec2(sin(C.x*.5+p.y*7.),cos(C.x*.4+p.y*6.))*.05*max(0.,-p.y*2.); }
    else if(k==${10 /* Fin */}) p.y+=.34*C.y*sin(C.x-abs(p.x)*2.6)*p.x*p.x*2.;
    if(B.w!=0.){ float t=clamp(.42-p.z,0.,1.6), a=C.x-t*3.6, m=abs(B.w)*(.18+t*t), w=m*sin(a); if(B.w>0.)p.x+=w; else p.y+=w; float d=m*3.6*cos(a)-abs(B.w)*2.*t*sin(a); if(B.w>0.)n.z-=n.x*d; else n.z-=n.y*d; n=normalize(n); }
    float cy=cos(B.x),sy=sin(B.x),cx=cos(B.y),sx=sin(B.y),cz=cos(B.z),sz=sin(B.z); mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx)*mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.); p=R*p*A.w+A.xyz; n=R*n; return true; }`
);
var VERT = (
  /* glsl */
  `attribute vec4 aCol; ${RIG} varying vec3 vN,vW,vO,vC; varying float vPaint; varying float vShade;
  void main(){ vec3 p=position,n=normal; vO=position; vC=aCol.rgb; vPaint=aMeta.y; vShade=0.; if(!move(p,n)){ gl_Position=vec4(2.,2.,2.,1.); return; } if(int(aMeta.x+.5)==${9 /* Shade */})vShade=texelFetch(uPose,ivec2(4,int(aWho+.5)),0).y; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`
);
var HULL = (
  /* glsl */
  `${RIG} uniform float uUnitPx,uInkPx; varying vec3 vW;
  void main(){ vec3 p=position,n=normal; if(!move(p,n)){ gl_Position=vec4(2.,2.,2.,1.); return; } vec4 w=modelMatrix*vec4(p,1.); n=normalize(mat3(modelMatrix)*n); float d=projectionMatrix[3][3]>.5?1.:distance(cameraPosition,w.xyz), z=texelFetch(uPose,ivec2(0,int(aWho+.5)),0).w; w.xyz+=n*clamp(uUnitPx*d*uInkPx*.8,.0008,.012+.012*min(z,1.)); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
);
var SEA = (
  /* glsl */
  `uniform float uSea,uNight; uniform vec3 uHaze;
  vec3 sea(vec3 c){ float deep=uSea-vW.y, far=distance(cameraPosition,vW); vec3 v=(cameraPosition-vW)/far, w=mix(vec3(.27,.59,.70),vec3(.09,.13,.31),uNight); if(deep>0.) c=mix(c,w,clamp(.10+deep*.30/max(.24,v.y),0.,.94)); return mix(c,uHaze,smoothstep(20.,120.,far)*.75); }`
);
var FRAG = (
  /* glsl */
  `varying vec3 vN,vW,vO,vC; varying float vPaint; varying float vShade; uniform vec3 uKey,uKeyCol,uShadeCol; ${SEA}
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  void main(){ if(vShade>0.){ float d=length(vO.xz/max(vC.xy,vec2(.01))); gl_FragColor=vec4(.10,.06,.10,vShade*(1.-smoothstep(.55,1.,d))); return; }
    vec3 N=normalize(vN), c=vC; int k=int(vPaint+.5); float z=vO.z,y=vO.y;
    if(k==${PAINT.CLOWN}){ float w=.012*sin(y*30.), a=min(min(abs(z-.24+w),abs(z+.02-w)-.012),abs(z+.25)+.012); c=mix(vec3(.12,.09,.10),c,smoothstep(.046,.050,a)); c=mix(vec3(.99,.97,.92),c,smoothstep(.030,.034,a)); }
    else if(k==${PAINT.TANG}){ float a=length((vec2(z+.02,y-.05))/vec2(.32,.17)), h=length((vec2(z-.02,y+.005))/vec2(.17,.085)); c=mix(vec3(.09,.10,.22),c,max(smoothstep(.97,1.,a),1.-smoothstep(.97,1.02,h))); c=mix(vec3(.97,.81,.23),c,smoothstep(-.27,-.26,z)); }
    else if(k==${PAINT.BUTTERFLY}){ c=mix(vec3(.99,.96,.86),c,smoothstep(-.02,.05,y-.35*z)); c=mix(vec3(.13,.10,.12),c,smoothstep(.024,.030,abs(z-.335-.05*y))); c=mix(c,vec3(.93,.55,.16),step(.80,fract((z+y)*13.))*step(z,.25)*.8); }
    else if(k==${PAINT.PARROT}){ vec2 q=vec2(z*16.,y*20.); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-.5; c=mix(c,vec3(.95,.50,.66),smoothstep(.36,.44,length(f))*.65); c=mix(c,vec3(.97,.80,.36),smoothstep(-.09,-.13,y)); c=mix(c,vec3(.20,.55,.80),smoothstep(.06,.10,y)*.6); }
    else if(k==${PAINT.SHELL}){ vec2 q=vO.xz*vec2(5.6,5.0); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5); float e=max(f.x,f.y); c=mix(c,vec3(.34,.42,.20),smoothstep(.40,.44,e)); c=mix(c,vec3(.72,.70,.36),(1.-smoothstep(.16,.20,e))*.55); }
    else if(k==${PAINT.BELLY}) c=mix(vec3(.96,.96,.92),c,smoothstep(-.02,.0,y+.02*sin(z*7.)));
    else if(k==${PAINT.JELLY}) c=mix(c,vec3(1.,.90,.95),smoothstep(.45,.95,abs(sin(atan(vO.x,vO.z)*5.)))*.5);
    else if(k==${PAINT.SPOTS}) c*=1.-.20*smoothstep(.60,.64,vn(vO.xz*24.+y*20.));
    vec3 L=mix(uShadeCol,uKeyCol,smoothstep(.01,.05,dot(N,uKey)))*(.92+.10*N.y); c*=min(L,vec3(1.16)); if(k==${PAINT.BELLY}) c+=.18*smoothstep(.93,.95,dot(N,normalize(uKey+normalize(cameraPosition-vW))))*uKeyCol;
    if(vW.y<uSea+.05&&uSea>-50.) c=mix(c,vec3(.98,.98,.94)*mix(1.,.6,uNight),(1.-smoothstep(.0,.022,abs(vW.y-uSea-.008)))*.8);
    gl_FragColor=vec4(sea(c)*(1.+(hash(floor(gl_FragCoord.xy))-.5)*.04),1.); }`
);
var INK = (
  /* glsl */
  `varying vec3 vW; uniform vec3 uInk; ${SEA} void main(){ gl_FragColor=vec4(sea(uInk),1.); }`
);
var built = /* @__PURE__ */ new Map();
var model = (k) => {
  let b = built.get(k);
  if (!b) {
    b = new MeshBatch(() => [0, 0, 0, 0]);
    ANIMALS[k](b);
    built.set(k, b);
  }
  return b;
};
var Menagerie = class {
  group = new THREE3.Group();
  poses;
  data;
  tex;
  own = [];
  constructor(kinds, light, order = 0) {
    this.poses = kinds.map((kind, i) => ({ kind, x: 0, y: 0, z: 0, size: 1, yaw: 0, pitch: 0, roll: 0, phase: i * 1.7, beat: 0, fold: 0, wave: 0, stride: 0, ground: 0, shade: 0, shown: true }));
    const n = kinds.length;
    this.data = new Float32Array(n * ROW * 4);
    this.tex = new THREE3.DataTexture(this.data, ROW, n, THREE3.RGBAFormat, THREE3.FloatType);
    const uniforms = { ...light, uPose: { value: this.tex } };
    this.own.push(this.tex);
    for (const [part, vertexShader, fragmentShader, side] of [["fill", VERT, FRAG, THREE3.DoubleSide], ["hull", HULL, INK, THREE3.BackSide]]) {
      const pos = [], nor = [], col = [], meta = [], who = [], idx = [];
      kinds.forEach((k, i) => {
        if (part === "fill") {
          const J = JOINTS[k], a2 = who.length, m2 = 14;
          for (let j = 0; j <= m2; j++) {
            const q = j / m2 * TAU, r = j ? 1 : 0;
            pos.push(Math.sin(q) * r * J[4], 0, Math.cos(q) * r * J[5]);
            nor.push(0, 1, 0);
            col.push(J[4], J[5], 0, 0);
            meta.push(9 /* Shade */, 0, 0, 0);
            who.push(i);
            if (j) idx.push(a2, a2 + j, a2 + j % m2 + 1);
          }
        }
        const g2 = model(k)[part], a = who.length;
        for (const v of g2.pos) pos.push(v);
        for (const v of g2.nor) nor.push(v);
        for (const v of g2.col) col.push(v);
        for (const v of g2.meta) meta.push(v);
        for (let j = 0; j < g2.count; j++) who.push(i);
        for (const v of g2.idx) idx.push(a + v);
      });
      const g = new THREE3.BufferGeometry();
      g.setAttribute("position", new THREE3.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute("normal", new THREE3.BufferAttribute(new Int8Array(nor.map((v) => Math.round(v * 127))), 3, true));
      if (part === "fill") g.setAttribute("aCol", new THREE3.BufferAttribute(new Uint8Array(col.map((v) => Math.round(Math.min(1, v) * 255))), 4, true));
      g.setAttribute("aMeta", new THREE3.BufferAttribute(new Uint8Array(meta), 4));
      g.setAttribute("aWho", new THREE3.BufferAttribute(new Uint16Array(who), 1));
      g.setIndex(new THREE3.BufferAttribute(new Uint32Array(idx), 1));
      const m = new THREE3.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side, transparent: true, depthWrite: true }), x = new THREE3.Mesh(g, m);
      x.frustumCulled = false;
      x.renderOrder = order;
      this.own.push(g, m);
      this.group.add(x);
    }
    this.sync();
  }
  sync() {
    const d = this.data;
    this.poses.forEach((p, i) => {
      const J = JOINTS[p.kind], o = i * ROW * 4, turtle = p.kind === "turtle", crawl = turtle && p.stride > 0, side = p.kind.endsWith("crab") ? 1 : 0;
      d[o] = p.x;
      d[o + 1] = p.y;
      d[o + 2] = p.z;
      d[o + 3] = p.shown ? p.size : 0;
      d[o + 4] = p.yaw;
      d[o + 5] = p.pitch;
      d[o + 6] = p.roll;
      d[o + 7] = p.wave;
      d[o + 8] = p.phase;
      d[o + 9] = p.beat;
      d[o + 10] = p.fold;
      d[o + 11] = p.stride;
      d[o + 12] = J[0];
      d[o + 13] = J[1];
      d[o + 14] = J[2];
      d[o + 15] = J[3];
      d[o + 16] = p.ground;
      d[o + 17] = p.shade;
      d[o + 18] = crawl ? 0.55 : 0;
      d[o + 19] = side;
    });
    this.tex.needsUpdate = true;
  }
  dispose() {
    this.own.forEach((o) => o.dispose());
    this.group.removeFromParent();
  }
};

// src/reference/animalsModel.ts
var ANIMAL_NAMES = Object.keys(ANIMALS);
var ANIMAL_ACTIONS = {
  clownfish: ["swim"],
  bluetang: ["swim"],
  butterflyfish: ["swim"],
  parrotfish: ["swim"],
  sardine: ["swim"],
  turtle: ["swim", "walk"],
  ray: ["swim"],
  jellyfish: ["swim"],
  dolphin: ["swim"],
  crab: ["walk", "rest"],
  bluecrab: ["walk", "rest"],
  hermitcrab: ["walk", "rest"],
  seagull: ["fly", "walk", "rest"],
  sandpiper: ["walk", "rest", "fly"],
  seaeagle: ["fly", "rest"],
  pelican: ["fly", "walk", "rest"]
};
var FISH = ["clownfish", "bluetang", "butterflyfish", "parrotfish", "sardine"];
function animate(p, action, dt, speed = 1) {
  const e = 1 - Math.exp(-6 * dt), to = (k, v) => {
    p[k] += (v - p[k]) * e;
  }, fish2 = FISH.includes(p.kind), crab2 = p.kind.endsWith("crab"), sea = fish2 || p.kind === "ray" || p.kind === "dolphin" || p.kind === "jellyfish";
  const rate = fish2 ? 9 : p.kind === "dolphin" ? 5 : p.kind === "ray" ? 2.8 : p.kind === "jellyfish" ? 2.1 : p.kind === "turtle" ? action === "walk" ? 2.6 : 2.1 : crab2 ? 14 : action === "fly" ? p.kind === "seagull" ? 10 : p.kind === "sandpiper" ? 18 : 5.5 : 11;
  if (action !== "rest") p.phase = (p.phase + dt * rate * speed) % (Math.PI * 200);
  to("wave", fish2 ? 0.16 : p.kind === "dolphin" ? -0.085 : 0);
  to("fold", !sea && !crab2 && p.kind !== "turtle" && action !== "fly" ? 1 : 0);
  to("beat", action === "fly" ? 0.75 : fish2 ? 0.5 : p.kind === "ray" ? 0.8 : p.kind === "turtle" ? action === "walk" ? 0.16 : 0.55 : crab2 ? 0.16 : 0);
  to("stride", action === "walk" ? p.kind === "turtle" ? 0.3 : 0.5 : 0);
}
var AnimalModel = class {
  group;
  uniforms;
  poses;
  /** what each of them does */
  actions;
  speed = 1;
  zoo;
  constructor(what = "turtle", o = {}) {
    const U = this.uniforms = {
      uSea: { value: o.sea ?? -1e4 },
      uNight: { value: 0 },
      uHaze: { value: new THREE4.Vector3(0.86, 0.87, 0.8) },
      uInk: { value: new THREE4.Vector3(0.165, 0.102, 0.078) },
      uInkPx: { value: o.ink ?? 1.5 },
      uUnitPx: { value: 1e-3 },
      /** towards the sun */
      uKey: { value: new THREE4.Vector3(0.55, 0.72, 0.42).normalize() },
      uKeyCol: { value: new THREE4.Vector3(1.1, 1.02, 0.88) },
      uShadeCol: { value: new THREE4.Vector3(0.62, 0.6, 0.78) }
    }, size = new THREE4.Vector2();
    this.zoo = new Menagerie(typeof what === "string" ? [what] : what, U);
    this.group = this.zoo.group;
    this.poses = this.zoo.poses;
    this.actions = this.poses.map((p) => ANIMAL_ACTIONS[p.kind][0]);
    this.group.traverse((m) => {
      m.onBeforeRender = (r, _s, camera) => {
        const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(size).y;
        U.uUnitPx.value = 2 / (camera.projectionMatrix.elements[5] * h);
      };
    });
    for (let i = 0; i < 40; i++) this.poses.forEach((p, j) => animate(p, this.actions[j], 0.05));
    this.update(0);
  }
  get pose() {
    return this.poses[0];
  }
  /** Call once a frame, after changing poses or actions. */
  update(dt) {
    this.poses.forEach((p, i) => animate(p, this.actions[i], dt, this.speed));
    this.zoo.sync();
  }
  dispose() {
    this.zoo.dispose();
  }
};
var createAnimal = (what, o) => new AnimalModel(what, o);
export {
  ANIMAL_ACTIONS,
  ANIMAL_NAMES,
  AnimalModel,
  Menagerie,
  animate,
  createAnimal
};
