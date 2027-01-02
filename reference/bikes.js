/* =====================================================================
   GHIBLI MOTORBIKES: six bikes built in code, with no downloads. Ducati
   Panigale V4, Harley-Davidson Softail, BMW R 1250 GS, KTM 450 SX-F,
   Triumph Thruxton R and Vespa Primavera. The only outside file is
   three.js. (The supercharged one from the garage is in bike.js.)

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/bikeModels.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy bikes.js next to your code):
     import { createBike, BIKE_LIST, SuperbikeEngine, gripAt } from './bikes.js';
     const bike = createBike('vespa');           BIKE_LIST: id, name, line, tune, voice, frame
     scene.add(bike.group);                      a normal THREE.Group: move and turn it
     bike.pose.speed = 12;                       metres a second, turns the wheels
     bike.pose.steer = .1; bike.pose.lean = -.2; radians
     bike.pose.stand = 0;                        side stand: 1 out, 0 folded
     bike.update(dt);                            once a frame
     bike.uniforms.uKey.value                    direction to the sun
     bike.dispose();
   SEAT A RIDER: frame.saddle, frame.grip, frame.peg and frame.pillion are
   places on that bike in metres, frame.lean is how far he bends forward,
   and gripAt(side, steer, vector, frame) gives a grip with the bars turned.
   ITS ENGINE:
     const engine = new SuperbikeEngine(audioContext, audioContext.destination, BIKE_LIST[0].voice);   (VOICES has every engine by name)
     engine.update(rpm, load, rush);             0 to 1, every frame; engine.stop()
   ITS HORN:
     const horn = new Horn(audioContext, audioContext.destination, HORNS.vespa);   horn.stop() when let go

   A bike faces +z, stands on y = 0, +x is the rider's left, in metres.
   Four draw calls each.
   AS A PICTURE ON A PAGE: <iframe src="bikes.html?embed&bike=vespa"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/bikeModel.ts
import * as THREE5 from "three";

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
function madeOf(fx, r, g, b, glow, soft2) {
  const known = BY_FX[fx];
  if (known !== void 0) return known;
  if (glow > 0.25) return MAT.PLAIN;
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), pale = hi - lo < 0.13 * hi + 0.012 && b >= r - 4e-3;
  if (pale && hi > 0.74 && hi < 0.96) return MAT.CHROME;
  if (pale && hi > 0.3) return hi < 0.96 ? MAT.METAL : soft2 ? MAT.FABRIC : MAT.PLASTER;
  if (hi < 0.3) return MAT.PLASTIC;
  return soft2 ? MAT.FABRIC : MAT.PLASTER;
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
  let v2 = cache.get(c);
  if (!v2) {
    const n = parseInt(c.slice(1), 16);
    v2 = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    cache.set(c, v2);
  }
  return v2;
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
        const v2 = pos[idx[j] * 3 + a];
        if (v2 < q[a]) q[a] = v2;
        if (v2 > q[a + 3]) q[a + 3] = v2;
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
  quad(o, u, v2, n, c, k) {
    const lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v2[0], v2[1], v2[2]), s = k.seg ?? 1.1, nu = Math.max(1, Math.ceil(lu / s)), nv = Math.max(1, Math.ceil(lv / s)), base = this.fill.count, I = this.fill.idx;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv;
      this.vert(this.fill, o[0] + u[0] * a + v2[0] * b, o[1] + u[1] * a + v2[1] * b, o[2] + u[2] * a + v2[2] * b, n[0], n[1], n[2], c, k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
      I.push(a, b, d, b, e, d);
    }
  }
  /** A sharp box standing on y (bottom centre at x,y,z). */
  box(w, h, d, x, y, z, k) {
    this.fill.marks.push(this.fill.idx.length);
    const x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2, C3 = hex(k.c), side = (s) => s ? hex(s) : C3;
    this.quad([x0, y1, z1], [w, 0, 0], [0, 0, -d], [0, 1, 0], side(k.top), k);
    this.quad([x0, y, z1], [w, 0, 0], [0, h, 0], [0, 0, 1], side(k.pz), k);
    this.quad([x1, y, z0], [-w, 0, 0], [0, h, 0], [0, 0, -1], side(k.nz), k);
    this.quad([x1, y, z1], [0, 0, -d], [0, h, 0], [1, 0, 0], side(k.px), k);
    this.quad([x0, y, z0], [0, 0, d], [0, h, 0], [-1, 0, 0], side(k.nx), k);
    if (k.bottom) this.quad([x0, y, z0], [w, 0, 0], [0, 0, d], [0, -1, 0], C3, k);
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
  plane(o, u, v2, n, k) {
    this.fill.marks.push(this.fill.idx.length);
    this.quad(o, u, v2, n, hex(k.c), k);
  }
  /** A soft box with rounded edges of radius r. */
  rbox(w, h, d, x, y, z, r, k, puff = 0) {
    this.fill.marks.push(this.fill.idx.length);
    this.soft = puff > 0;
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const s = 2, cy = y + h / 2, C3 = hex(k.c), T = k.top ? hex(k.top) : C3;
    const ax = (half) => {
      const p = [];
      for (let i = 0; i <= s; i++) p.push(-half + r * (1 - Math.cos(i / s * Math.PI / 2)) * 1);
      const q = p.slice().reverse().map((a) => -a);
      return p.concat(q);
    };
    const face = (a, b, c, sg) => {
      const H2 = [w / 2, h / 2, d / 2], pa = ax(H2[a]), pb = ax(H2[b]), n = pa.length, fb = this.fill.count, hb = this.hull.count, flip = ((b - a + 3) % 3 === 1 ? 1 : -1) * sg < 0;
      for (const vb of pb) for (const va of pa) {
        const p = [0, 0, 0];
        p[a] = va;
        p[b] = vb;
        p[c] = sg * H2[c];
        const q = p.map((e, i) => Math.max(-(H2[i] - r), Math.min(H2[i] - r, e))), dn = p.map((e, i) => e - q[i]), l = Math.hypot(dn[0], dn[1], dn[2]) || 1, nn = dn.map((e) => e / l);
        const bulge = puff * (1 - (p[a] / H2[a]) ** 2) * (1 - (p[b] / H2[b]) ** 2), o = q.map((e, i) => e + nn[i] * r);
        o[c] += sg * bulge;
        this.vert(this.fill, x + o[0], cy + o[1], z + o[2], nn[0], nn[1], nn[2], nn[1] > 0.7 ? T : C3, k);
        if (k.ink !== "none") this.hullVert(x + o[0], cy + o[1], z + o[2], nn[0], nn[1], nn[2]);
      }
      const put = (I, base) => {
        for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
          const A = base + j * n + i, B2 = A + 1, D = A + n, E = D + 1;
          if (flip) I.push(A, D, B2, B2, D, E);
          else I.push(A, B2, D, B2, E, D);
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
    const C3 = hex(k.c), T = k.top ? hex(k.top) : C3, ring = (b, r, h, nr, ny, c) => {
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
        const f = ring(this.fill, r, h, N[i][0], N[i][1], N[i][1] > 0.8 ? T : C3);
        if (prev >= 0) link(this.fill.idx, prev, f);
        prev = f;
      } else if (i) {
        const [r0, h0] = profile[i - 1], dr = r - r0, dh = h - h0, l = Math.hypot(dr, dh) || 1, nr = dh / l, ny = -dr / l, c = ny > 0.7 ? T : C3;
        link(this.fill.idx, ring(this.fill, r0, h0, nr, ny, c), ring(this.fill, r, h, nr, ny, c));
      }
      if (k.ink !== "none") {
        const g = ring("hull", r, h, N[i][0], N[i][1], C3);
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
    const nu = detail + 3, nv = detail, C3 = hex(k.c), T = k.top ? hex(k.top) : C3, fb = this.fill.count, hb = this.hull.count, seed = x * 3.1 + z * 1.7 + y;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const th = j / nv * Math.PI, ph = i % nu / nu * Math.PI * 2, sx = Math.sin(th) * Math.sin(ph), sy = -Math.cos(th), sz = Math.sin(th) * Math.cos(ph), q = 1 + lump * (Math.sin(sx * 4.3 + seed) * Math.sin(sy * 5.1 + seed * 1.3) + Math.sin(sz * 4.7 + seed * 0.7) * 0.8);
      const nx = sx / rx, ny = sy / ry, nz = sz / rz, l = Math.hypot(nx, ny, nz);
      this.vert(this.fill, x + sx * rx * q, y + sy * ry * q, z + sz * rz * q, nx / l, ny / l, nz / l, sy > 0.35 ? T : C3, k);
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
    const nv = steps || (pts.length === 2 ? 1 : (pts.length - 1) * 4), C3 = hex(k.c), n = new THREE2.Vector3(0.31, 0.83, 0.46), fb = this.fill.count, hb = this.hull.count;
    for (let j = 0; j <= nv; j++) {
      const p = c.getPointAt(j / nv), t = c.getTangentAt(j / nv);
      n.addScaledVector(t, -n.dot(t)).normalize();
      const q = new THREE2.Vector3().crossVectors(t, n);
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, x = n.x * Math.cos(a) + q.x * Math.sin(a), y = n.y * Math.cos(a) + q.y * Math.sin(a), z = n.z * Math.cos(a) + q.z * Math.sin(a);
        this.vert(this.fill, p.x + x * r, p.y + y * r, p.z + z * r, x, y, z, C3, k);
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
    const n = rings[0].length, C3 = hex(k.c), T = k.top ? hex(k.top) : C3, mid = rings.map((r) => [0, 1, 2].map((a) => r.reduce((s, p) => s + p[a], 0) / n)), sum = rings.map((r) => r.map(() => [0, 0, 0]));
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
      faces.push({ ids, f, c: tint ?? (f[1] > 0.62 ? T : C3) });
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
    const C3 = hex(k.c), S = k.px ? hex(k.px) : C3, shape = THREE2.ShapeUtils.triangulateShape(pts.map((p) => new THREE2.Vector2(p[0], p[1])), []), z1 = z + depth / 2, z0 = z - depth / 2, n = pts.length, I = this.fill.idx;
    for (const s of [1, -1]) {
      const b = this.fill.count;
      for (const p of pts) this.vert(this.fill, x + p[0], y + p[1], s > 0 ? z1 : z0, 0, 0, s, C3, k);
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
    const G2 = this.glass, seen = /* @__PURE__ */ new Map(), at = (kind, i, j, make) => {
      const key = kind + i + "," + j;
      let v2 = seen.get(key);
      if (v2 === void 0) seen.set(key, v2 = make());
      return v2;
    };
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < P[j].length - 1; i++) {
      const c = pick(i, j);
      if (!c) continue;
      const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], [a, d, e, f] = q.map(([u, v2]) => P[v2][u]), U = [d[0] - e[0], d[1] - e[1], d[2] - e[2]], V = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], n = N[j][i], m = N[j + 1][i + 1], out = (U[1] * V[2] - U[2] * V[1]) * (n[0] + m[0]) + (U[2] * V[0] - U[0] * V[2]) * (n[1] + m[1]) + (U[0] * V[1] - U[1] * V[0]) * (n[2] + m[2]) > 0;
      const put = (I, w) => {
        if (out) I.push(w[0], w[1], w[2], w[1], w[3], w[2]);
        else I.push(w[0], w[2], w[1], w[1], w[2], w[3]);
      };
      if (c === "glass") {
        put(G2.idx, q.map(([u, v2]) => at("g", u, v2, () => {
          const p = this.v.set(P[v2][u][0], P[v2][u][1], P[v2][u][2]).applyMatrix4(this.m), s = this.n.set(N[v2][u][0], N[v2][u][1], N[v2][u][2]).transformDirection(this.m), id = G2.count;
          G2.pos.push(p.x, p.y, p.z);
          G2.nor.push(s.x, s.y, s.z);
          G2.meta.push(this.bone, 0, 0, 0);
          return id;
        })));
        continue;
      }
      const C3 = hex(c);
      put(this.fill.idx, q.map(([u, v2]) => at(c, u, v2, () => this.vert(this.fill, P[v2][u][0], P[v2][u][1], P[v2][u][2], N[v2][u][0], N[v2][u][1], N[v2][u][2], C3, k))));
      if (k.ink !== "none") put(this.hull.idx, q.map(([u, v2]) => at("h", u, v2, () => this.hullVert(P[v2][u][0], P[v2][u][1], P[v2][u][2], N[v2][u][0], N[v2][u][1], N[v2][u][2]))));
    }
  }
  /** A loose shape: points, their normals, and triangles that may run either way round. */
  patch(P, N, tri, k) {
    this.fill.marks.push(this.fill.idx.length);
    const C3 = hex(k.c), at = P.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N[i][0], N[i][1], N[i][2], C3, k));
    for (const [a, b, c] of tri) {
      const u = [0, 1, 2].map((i) => P[b][i] - P[a][i]), v2 = [0, 1, 2].map((i) => P[c][i] - P[a][i]), n = N[a];
      if ((u[1] * v2[2] - u[2] * v2[1]) * n[0] + (u[2] * v2[0] - u[0] * v2[2]) * n[1] + (u[0] * v2[1] - u[1] * v2[0]) * n[2] > 0) this.fill.idx.push(at[a], at[b], at[c]);
      else this.fill.idx.push(at[a], at[c], at[b]);
    }
  }
  /** A grown shape: corners with a normal and a colour each, and its triangles. */
  mesh(P, N, C3, I, k) {
    this.fill.marks.push(this.fill.idx.length);
    const at = P.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N[i][0], N[i][1], N[i][2], C3[i], k));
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
        const [u, v2] = see(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]);
        return { w: [+(j === 0), +(j === 1), +(j === 2)], u, v: v2 };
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
        const v2 = q.map(vertex);
        for (let j = 1; j < v2.length - 1; j++) if (v2[0] !== v2[j] && v2[j] !== v2[j + 1] && v2[0] !== v2[j + 1]) I.push(v2[0], v2[j], v2[j + 1]);
      }
    }
  }
  /** A picture: centre at (x,y,z), facing +z before the current transform. uv: [u0,v0,u1,v1]. */
  decal(w, h, x, y, z, uv, glow = 0, tint = "#ffffff", lamp2 = 0) {
    const b = this.decals, k = { c: tint, glow, lamp: lamp2 }, C3 = hex(tint), i = this.vert(b, x - w / 2, y - h / 2, z, 0, 0, 1, C3, k, uv[0], uv[1]);
    this.vert(b, x + w / 2, y - h / 2, z, 0, 0, 1, C3, k, uv[2], uv[1]);
    this.vert(b, x - w / 2, y + h / 2, z, 0, 0, 1, C3, k, uv[0], uv[3]);
    this.vert(b, x + w / 2, y + h / 2, z, 0, 0, 1, C3, k, uv[2], uv[3]);
    b.idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  /** A glass box (sides and top). */
  glassBox(w, h, d, x, y, z) {
    const g = this.glass, q = (a, b, c, e, n) => {
      const i = g.count;
      for (const p of [a, b, c, e]) {
        const v2 = this.v.set(p[0], p[1], p[2]).applyMatrix4(this.m);
        g.pos.push(v2.x, v2.y, v2.z);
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
      const v2 = this.v.set(x + a * w / 2, y + c * h / 2, z).applyMatrix4(this.m);
      g.pos.push(v2.x, v2.y, v2.z);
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
        const v2 = b.idx[j] * 3, d = b.pos[v2] * dir[0] + b.pos[v2 + 1] * dir[1] + b.pos[v2 + 2] * dir[2];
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

// src/world/bikeFrame.ts
import * as THREE3 from "three";
var STEM = new THREE3.Vector3(0, 0.86, 0.41);
var RAKE = new THREE3.Vector3(0, 0.56, -0.3).normalize();
var WHEELS = { front: { z: 0.74, r: 0.3 }, rear: { z: -0.7, r: 0.32 } };
var STAND = new THREE3.Vector3(0.12, 0.25, -0.1);
var SADDLE = { y: 0.815, z: -0.27 };
var GRIP = { x: 0.335, y: 0.905, z: 0.235 };
var PEG = { x: 0.215, y: 0.37, z: -0.3 };
var PILLION = { y: 0.95, z: -0.6 };
var SUPER = { stem: STEM, rake: RAKE, ...WHEELS, stand: STAND, saddle: SADDLE, grip: GRIP, peg: PEG, pillion: PILLION, lean: 0.72, hang: 0.9 };
function frameOf(o) {
  const y = 0.84;
  return { ...o, stand: new THREE3.Vector3(...o.stand), rake: new THREE3.Vector3(0, 1, -o.slant).normalize(), stem: new THREE3.Vector3(0, y, o.front.z - (y - o.front.r) * o.slant - 0.03) };
}
var v = new THREE3.Vector3();
function gripAt(side, steer, out, F7 = SUPER) {
  return out.copy(v.set(side * F7.grip.x, F7.grip.y, F7.grip.z).sub(F7.stem).applyAxisAngle(F7.rake, steer).add(F7.stem));
}

// src/world/letters.ts
var LETTERS = { A: ["00 03 14 23 20", "02 22"], B: ["00 04 14 23 12 02", "12 21 20 00"], C: ["24 04 00 20"], D: ["00 04 14 23 21 10 00"], E: ["24 04 00 20", "02 12"], F: ["00 04 24", "02 12"], G: ["24 04 00 20 22 12"], H: ["00 04", "20 24", "02 22"], I: ["10 14"], K: ["00 04", "24 02 20"], L: ["04 00 20"], M: ["00 04 12 24 20"], N: ["00 04 20 24"], O: ["00 04 24 20 00"], P: ["00 04 24 22 02"], R: ["00 04 24 22 02", "12 20"], S: ["24 04 02 22 20 00"], T: ["10 14", "04 24"], U: ["04 00 20 24"], V: ["04 10 24"], X: ["00 24", "04 20"], "0": ["00 04 24 20 00"], "1": ["10 14"], "2": ["04 24 22 02 00 20"], "7": ["04 24 10"], "8": ["00 04 24 20 00", "02 22"], "9": ["22 02 04 24 20 00"], J: ["24 20 00 01"], Q: ["00 04 24 20 00", "11 20"], W: ["04 00 12 20 24"], Z: ["04 24 00 20"], "3": ["04 24 20 00", "02 22"], "4": ["20 24 01 21"], "6": ["24 04 00 20 22 02"], Y: ["04 12 24", "12 10"], "5": ["24 04 02 22 20 00"], "-": ["02 22"] };

// src/world/mesh2d.ts
import * as THREE4 from "three";
function mesh2d(shape, L = 0.075) {
  const q = [];
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / L));
    for (let j = 0; j < n; j++) q.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
  });
  let tri = THREE4.ShapeUtils.triangulateShape(q.map((v2) => new THREE4.Vector2(v2[0], v2[1])), []);
  const V = q.slice(), cut = /* @__PURE__ */ new Map(), half = (a, b) => {
    const key = a < b ? a + "," + b : b + "," + a;
    let m = cut.get(key);
    if (m === void 0) {
      cut.set(key, m = V.length);
      V.push([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2]);
    }
    return m;
  }, long = (a, b) => Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1]) > L * 1.7;
  for (let r = 0; r < 4; r++) {
    const out = [];
    for (const t of tri) {
      const e = [long(t[0], t[1]), long(t[1], t[2]), long(t[2], t[0])], n = +e[0] + +e[1] + +e[2];
      if (!n) {
        out.push(t);
        continue;
      }
      if (n === 3) {
        const a = half(t[0], t[1]), b = half(t[1], t[2]), d = half(t[2], t[0]);
        out.push([t[0], a, d], [a, t[1], b], [d, b, t[2]], [a, b, d]);
        continue;
      }
      const o = n === 1 ? e.indexOf(true) : (e.indexOf(false) + 1) % 3, A = t[o], B2 = t[(o + 1) % 3], C3 = t[(o + 2) % 3], m = half(A, B2);
      if (n === 1) out.push([A, m, C3], [m, B2, C3]);
      else {
        const h = half(B2, C3);
        out.push([m, B2, h], [A, m, h], [A, h, C3]);
      }
    }
    tri = out;
  }
  return { V, rim: q.length, tri };
}
var soft = (p) => p.flatMap((b, i) => {
  const n = p.length, a = p[(i + n - 1) % n], c = p[(i + 1) % n], d = p[(i + 2) % n];
  return [0, 0.25, 0.5, 0.75].map((t) => [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
});

// src/world/bikeKit.ts
var BLACK = "#23222b";
var DARK = "#33313c";
var CARBON = "#302f3a";
var STEEL = "#8b91a0";
var CHROME = "#ccd1da";
var IRON = "#5a5f6d";
var GOLD = "#d9a441";
var LAMP = "#fff3cf";
var TAIL = "#ff4a42";
var AMBER = "#ff9a3c";
var LEATHER = "#3a2c30";
var hull = (c, o = {}) => ({ c, ink: "hull", ...o });
var bare = (c, o = {}) => ({ c, ink: "none", ...o });
var shine = (c, o = {}) => ({ c, ink: "hull", fx: FX.GLOSS, ...o });
var H = Math.PI / 2;
var across = (b, x0, x1, y, z, r, k, r1 = r, seg = 14) => b.at(x0, y, z, 0, () => b.cyl(r, r1, Math.abs(x1 - x0), 0, 0, 0, k, seg), 0, -Math.sign(x1 - x0) * H);
var AXES = { s: [2, 1, 0, 1], n: [0, 1, 2, 1], b: [0, 1, 2, -1], t: [0, 2, 1, 1] };
var unit = (v2) => {
  const l = Math.hypot(v2[0], v2[1], v2[2]) || 1;
  return v2.map((q) => q / l);
};
var Form = class {
  P;
  N;
  constructor(rows, along = 3, round = 2, axis = 2) {
    const half = rows.map(([z, p]) => p.map((q) => axis === 2 ? [q[0], q[1], z + (q[2] ?? 0)] : [q[0], z + (q[2] ?? 0), q[1]])), m = half.length, n = half[0].length, out = [];
    const slope = (j, i, k) => {
      if (!j || j === m - 1) {
        const a2 = j ? j - 1 : 0;
        return half[a2 + 1][i][k] - half[a2][i][k];
      }
      const a = half[j][i][k] - half[j - 1][i][k], b = half[j + 1][i][k] - half[j][i][k];
      return a * b <= 0 ? 0 : 2 * a * b / (a + b);
    };
    for (let j = 0; j < m; j++) for (let s = 0; s < (j < m - 1 ? along : 1); s++) {
      const t = s / along, u = t * t * (3 - 2 * t);
      out.push(half[j].map((p, i) => p.map((v2, k) => {
        if (!s) return v2;
        if (k === axis) return v2 + (half[j + 1][i][k] - v2) * t;
        const w = half[j + 1][i][k];
        return v2 * (1 - u) + w * u + slope(j, i, k) * (t * t * t - 2 * t * t + t) + slope(j + 1, i, k) * (t * t * t - t * t);
      })));
    }
    this.P = out.map((p) => {
      const all = [...p, ...p.slice(1, -1).reverse().map((q) => [-q[0], q[1], q[2]])], c = all.length;
      return all.flatMap((b, i) => {
        if (round === 1) return [b];
        const a = all[(i + c - 1) % c], d = all[(i + 1) % c], e = all[(i + 2) % c];
        return Array.from({ length: round }, (_, s) => {
          const t = s / round;
          return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t));
        });
      });
    });
    void n;
    const J = this.P.length, I = this.P[0].length;
    this.N = this.P.map((r, j) => r.map((p, i) => {
      const a = this.P[Math.max(0, j - 1)][i], b = this.P[Math.min(J - 1, j + 1)][i], c = r[(i + 1) % I], d = r[(i + I - 1) % I], u = [0, 1, 2].map((k) => b[k] - a[k]), v2 = [0, 1, 2].map((k) => c[k] - d[k]);
      let q = unit([u[1] * v2[2] - u[2] * v2[1], u[2] * v2[0] - u[0] * v2[2], u[0] * v2[1] - u[1] * v2[0]]);
      const mid = [0, 1, 2].map((k) => r.reduce((s, e) => s + e[k], 0) / I);
      if ((p[0] - mid[0]) * q[0] + (p[1] - mid[1]) * q[1] + (p[2] - mid[2]) * q[2] < 0) q = q.map((e) => -e);
      return q;
    }));
  }
  draw(b, k, cap) {
    b.loft(this.P, k, cap);
    return this;
  }
  hit(view, u, v2) {
    const { P, N } = this, [A, B2, D, way] = AXES[view];
    let best = -1e9, p = null, n = [], near = 1e9, np = P[0][0], nn = N[0][0];
    for (let j = 0; j < P.length - 1; j++) for (let i = 0, I = P[0].length; i < I; i++) {
      const e = (i + 1) % I, q = [P[j][i], P[j][e], P[j + 1][e], P[j + 1][i]], m = [N[j][i], N[j][e], N[j + 1][e], N[j + 1][i]];
      {
        const d = (q[0][A] - u) ** 2 + (q[0][B2] - v2) ** 2;
        if (d < near - 1e-7 || d < near + 1e-7 && q[0][D] * way > np[D] * way) {
          near = d;
          np = q[0];
          nn = m[0];
        }
      }
      for (const [x, y, z] of [[0, 1, 2], [0, 2, 3]]) {
        const a = q[x], b = q[y], c = q[z], d = (b[B2] - c[B2]) * (a[A] - c[A]) + (c[A] - b[A]) * (a[B2] - c[B2]);
        if (Math.abs(d) < 1e-12) continue;
        const s = ((b[B2] - c[B2]) * (u - c[A]) + (c[A] - b[A]) * (v2 - c[B2])) / d, t = ((c[B2] - a[B2]) * (u - c[A]) + (a[A] - c[A]) * (v2 - c[B2])) / d, w = 1 - s - t;
        if (s < -1e-4 || t < -1e-4 || w < -1e-4) continue;
        const h = (a[D] * s + b[D] * t + c[D] * w) * way;
        if (h > best) {
          best = h;
          p = [0, 1, 2].map((k) => a[k] * s + b[k] * t + c[k] * w);
          n = unit([0, 1, 2].map((k) => m[x][k] * s + m[y][k] * t + m[z][k] * w));
        }
      }
    }
    if (D === 2) for (const j of [0, P.length - 1]) {
      const r = P[j], c = [0, 1, 2].map((k) => r.reduce((s, e) => s + e[k], 0) / r.length), dir = j ? Math.sign(P[j][0][2] - P[j - 1][0][2]) : Math.sign(P[0][0][2] - P[1][0][2]);
      if (dir !== way) continue;
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length], d = (b[B2] - c[B2]) * (a[A] - c[A]) + (c[A] - b[A]) * (a[B2] - c[B2]);
        if (Math.abs(d) < 1e-12) continue;
        const s = ((b[B2] - c[B2]) * (u - c[A]) + (c[A] - b[A]) * (v2 - c[B2])) / d, t = ((c[B2] - a[B2]) * (u - c[A]) + (a[A] - c[A]) * (v2 - c[B2])) / d, w = 1 - s - t;
        if (s < -1e-4 || t < -1e-4 || w < -1e-4) continue;
        const h = (a[D] * s + b[D] * t + c[D] * w) * way;
        if (h > best) {
          best = h;
          p = [0, 1, 2].map((k) => a[k] * s + b[k] * t + c[k] * w);
          n = [0, 0, way];
        }
      }
    }
    return p ? { p, n } : { p: np, n: nn };
  }
};
var Sheet = class {
  constructor(out) {
    this.out = out;
  }
  out;
  hit(_view, z, y) {
    const f = this.out, e = 4e-3;
    return { p: [f(z, y), y, z], n: unit([1, -(f(z, y + e) - f(z, y - e)) / (2 * e), -(f(z + e, y) - f(z - e, y)) / (2 * e)]) };
  }
  /** Cuts the panel out, on both sides, with an edge `thick` deep. */
  draw(b, pts, k, o = {}) {
    mark(b, this, "s", pts, k.c, { ...k, ...o, line: k.ink !== "none", thick: o.thick ?? 0.016, lift: o.lift ?? 0 });
    return this;
  }
};
function spread(rows) {
  const ease = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t), R3 = rows.slice().sort((a, b) => a[0] - b[0]), at = (r, y) => {
    if (y >= r[0][0]) return r[0][1];
    for (let i = 1; i < r.length; i++) if (y >= r[i][0]) return ease(r[i][1], r[i - 1][1], (y - r[i][0]) / (r[i - 1][0] - r[i][0]));
    return r[r.length - 1][1];
  };
  return (z, y) => {
    if (z <= R3[0][0]) return at(R3[0][1], y);
    for (let i = 1; i < R3.length; i++) if (z <= R3[i][0]) return ease(at(R3[i - 1][1], y), at(R3[i][1], y), (z - R3[i - 1][0]) / (R3[i][0] - R3[i - 1][0]));
    return at(R3[R3.length - 1][1], y);
  };
}
function mark(b, on, view, pts, c, o = {}) {
  let P = pts, flips = [false, true];
  if (view !== "s" && Math.abs(pts[0][0]) < 1e-6 && Math.abs(pts[pts.length - 1][0]) < 1e-6) {
    P = [...pts, ...pts.slice(1, -1).reverse().map((q) => [-q[0], q[1]])];
    flips = [false];
  }
  if (o.only) flips = [o.only < 0];
  const { V, rim, tri } = mesh2d(o.round ? soft(P) : P, o.thick ? 0.05 : 0.026), S = V.map(([u, v2]) => {
    const m = view !== "s" && u < 0, h = on.hit(view, m ? -u : u, v2), s = m ? -1 : 1, n = [h.n[0] * s, h.n[1], h.n[2]], d = o.lift ?? 5e-3;
    return { p: [h.p[0] * s + n[0] * d, h.p[1] + n[1] * d, h.p[2] + n[2] * d], n };
  }), k = { ...o, c, ink: "none" };
  for (const f of flips) {
    const W4 = f ? S.map(({ p, n }) => ({ p: [-p[0], p[1], p[2]], n: [-n[0], n[1], n[2]] })) : S;
    b.patch(W4.map((r) => r.p), W4.map((r) => r.n), tri, k);
    const edge = W4.slice(0, rim);
    if (o.thick) {
      const low = edge.map(({ p, n }) => p.map((v2, i) => v2 - n[i] * o.thick)), N = edge.map((e, i) => {
        const a = edge[(i + rim - 1) % rim].p, c2 = edge[(i + 1) % rim].p, t = [0, 1, 2].map((j) => c2[j] - a[j]), m = e.n;
        return unit([t[1] * m[2] - t[2] * m[1], t[2] * m[0] - t[0] * m[2], t[0] * m[1] - t[1] * m[0]]);
      }), T = [];
      for (let i = 0; i < rim; i++) {
        const j = (i + 1) % rim;
        T.push([i, j, i + rim], [j, j + rim, i + rim]);
      }
      b.patch([...edge.map((e) => e.p), ...low], [...N, ...N], T, k);
      b.polyline(low, true, true);
    }
    if (o.line !== false) b.polyline(edge.map(({ p, n }) => p.map((v2, i) => v2 + n[i] * 1e-3)), true, !o.thick);
  }
}
var trace = (on, view, pts, lift, round) => {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / (round ? 0.03 : 0.05)));
    for (let j = i ? 1 : 0; j <= n; j++) {
      const t = j / n, z = pts[Math.max(0, i - 1)], y = pts[Math.min(pts.length - 1, i + 2)], g = (k) => round ? 0.5 * (2 * a[k] + (c[k] - z[k]) * t + (2 * z[k] - 5 * a[k] + 4 * c[k] - y[k]) * t * t + (3 * a[k] - z[k] - 3 * c[k] + y[k]) * t * t * t) : a[k] + (c[k] - a[k]) * t, u = g(0), m = view !== "s" && u < 0, h = on.hit(view, m ? -u : u, g(1)), s = m ? -1 : 1;
      out.push([(h.p[0] + h.n[0] * lift) * s, h.p[1] + h.n[1] * lift, h.p[2] + h.n[2] * lift]);
    }
  }
  return out;
};
function line(b, on, view, pts, c, r = 4e-3, o = {}) {
  const p = trace(on, view, pts, o.lift ?? (c ? r * 0.3 : 3e-3), o.round);
  for (const s of o.only ? [o.only] : view !== "s" && pts.every((q) => Math.abs(q[0]) < 1e-6) ? [1] : [1, -1]) {
    const q = p.map((e) => [e[0] * s, e[1], e[2]]);
    if (c) b.bar(q, r, { c, ink: o.ink ?? "none", glow: o.glow }, 5, q.length);
    else b.polyline(q, false, true);
  }
}
function word(b, on, text, z, y, size, c, o = {}) {
  const step = size * 0.92, w = step * (text.length - 1);
  for (const s of o.only ? [o.only] : [1, -1]) [...text].forEach((l, i) => {
    for (const stroke of LETTERS[l] ?? []) {
      const p = stroke.split(" ").map((q) => {
        const v2 = (+q[1] / 4 - 0.5) * size, u = i * step - w / 2 + (+q[0] / 2 - 0.5) * size * 0.62 + v2 * (o.slant ?? 0.2);
        return [z - s * u, y + v2 + (o.tilt ?? 0) * u * s];
      });
      for (let j = 0; j < p.length - 1; j++) {
        const t = trace(on, "s", [p[j], p[j + 1]], o.lift ?? 3e-3).map((e) => [e[0] * s, e[1], e[2]]);
        b.bar(t, size * (o.weight ?? 0.1), { c, ink: "none" }, 4, t.length - 1);
      }
    }
  });
}
var body = (b, rows, k, cap) => new Form(rows).draw(b, k, cap);
function wheel(b, { z, r }, half, o) {
  const rim = r - (o.tyre ?? 0.085), ring = (rad, x, w, k, seg = 5) => b.bar(Array.from({ length: 23 }, (_, i) => {
    const a = i / 22 * Math.PI * 2;
    return [x, Math.sin(a) * rad, Math.cos(a) * rad];
  }), w, k, seg, 28);
  b.at(0, r, z, 0, () => {
    b.at(0, 0, 0, 0, () => {
      b.lathe([[rim, -half * 0.86], [rim + 0.03, -half], [r - 0.03, -half * 0.94], [r - 8e-3, -half * 0.55], [r, 0], [r - 8e-3, half * 0.55], [r - 0.03, half * 0.94], [rim + 0.03, half], [rim, half * 0.86]], 0, 0, 0, hull(BLACK), 28);
      b.lathe([[rim, half * 0.86], [rim - 0.014, 0], [rim, -half * 0.86]], 0, 0, 0, bare(o.rim), 28);
    }, 0, -H);
    for (const s of [-1, 1]) {
      if (o.white) b.at(0, 0, 0, 0, () => b.lathe([[r - 0.026, s * half * 0.97], [rim + 0.024, s * half * 1.03]], 0, 0, 0, bare("#f6efe0"), 28), 0, -H);
      ring(rim + 3e-3, s * half * 0.86, 85e-4, bare(o.band ?? o.rim));
    }
    if (o.knob) for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      b.at(0, Math.sin(a) * (r - 4e-3), Math.cos(a) * (r - 4e-3), 0, () => b.box(half * (i % 2 ? 1.5 : 1), 0.018, 0.03, 0, 0, 0, bare("#1c1b22")), H - a);
    }
    across(b, -half * 0.8, half * 0.8, 0, 0, 0.042, hull(o.spoke ?? STEEL), 0.042, 12);
    const n = o.n ?? 5, c = hull(o.spoke ?? "#4a4954");
    if (o.kind === "cast") for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      b.bar([[0, Math.sin(a) * 0.03, Math.cos(a) * 0.03], [0, Math.sin(a) * rim * 0.6, Math.cos(a) * rim * 0.6]], 0.02, c, 5);
      for (const d of [-0.2, 0.2]) b.bar([[0, Math.sin(a) * rim * 0.5, Math.cos(a) * rim * 0.5], [0, Math.sin(a + d) * (rim + 4e-3), Math.cos(a + d) * (rim + 4e-3)]], 0.0135, c, 5);
    }
    else if (o.kind === "star") for (let i = 0; i < n; i++) b.at(0, 0, 0, 0, () => {
      b.loft([[0.03, 0.034, 0.026], [rim * 0.55, 0.026, 0.02], [rim + 4e-3, 0.012, 0.016]].map(([y, w, d]) => [[d, y, -w], [d, y, -w * 0.4], [d * 0.55, y, 0], [d, y, w * 0.4], [d, y, w], [-d, y, w], [-d, y, w * 0.4], [-d * 0.55, y, 0], [-d, y, -w * 0.4], [-d, y, -w]]), c);
      for (const s of [-1, 1]) for (const e of [-1, 1]) b.bar([[s * 0.027, 0.045, e * 0.024], [s * 0.022, rim * 0.55, e * 0.0185], [s * 0.017, rim - 4e-3, e * 9e-3]], 28e-4, bare("#c9ced6"), 4, 4);
    }, i / n * Math.PI * 2);
    else if (o.kind === "wire") for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, d = i % 2 ? 0.34 : -0.34, s = i % 4 < 2 ? 1 : -1;
      b.bar([[s * half * 0.62, Math.sin(a) * 0.036, Math.cos(a) * 0.036], [0, Math.sin(a + d) * rim, Math.cos(a + d) * rim]], 42e-4, bare(o.spoke ?? CHROME), 3);
    }
    else for (const s of [-1, 1]) {
      b.at(0, 0, 0, 0, () => {
        b.lathe([[rim, s * half * 0.8], [rim * 0.72, s * half * 0.42], [rim * 0.5, s * half * 0.66], [0, s * half * 0.74]], 0, 0, 0, shine(o.rim), 20);
      }, 0, -H);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        b.ball(0.012, 0.02, 0.02, s * half * 0.52, Math.sin(a) * rim * 0.74, Math.cos(a) * rim * 0.74, bare(BLACK), 0, 5);
      }
    }
  });
}
function brake(b, { z, r }, x, size, bell = CARBON) {
  const s = Math.sign(x) || 1;
  b.at(x, r, z, 0, () => {
    b.lathe([[size * 0.66, -3e-3], [size, -3e-3], [size, 3e-3], [size * 0.66, 3e-3], [size * 0.66, -3e-3]], 0, 0, 0, hull("#aeb3bd"), 26, false);
    b.lathe([[size * 0.7, 35e-4], [size * 0.4, 0.01], [0.03, 0.01]], 0, 0, 0, bare(bell), 16);
  }, 0, -s * H);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, q = size * (i % 2 ? 0.76 : 0.9);
    b.ball(2e-3, 65e-4, 65e-4, x + s * 35e-4, r + Math.sin(a) * q, z + Math.cos(a) * q, bare(BLACK), 0, 4);
  }
}
var forkAt = (F7, y) => F7.front.z + (y - F7.front.r) * F7.rake.z / F7.rake.y;
function fork(b, F7, x, top, o) {
  const r = F7.front.r, m = o.at ?? 0.56, t = o.thick ?? 0.027, Z = (y, d = 0) => forkAt(F7, y) - d;
  for (const s of [-1, 1]) {
    b.bar([[s * x, top, Z(top)], [s * x, m, Z(m)]], o.flip ? t * 0.72 : t, shine(o.flip ? CHROME : o.high), 9);
    b.bar([[s * x, m + 0.02, Z(m + 0.02)], [s * x, r - 0.01, Z(r - 0.01)]], o.flip ? t : t * 0.7, shine(o.flip ? o.high : o.low ?? "#c9ced6"), 9);
    if (o.boot) b.bar([[s * x, m + 0.14, Z(m + 0.14)], [s * x, m - 0.02, Z(m - 0.02)]], t * 1.15, hull(o.boot), 8);
    b.rbox(0.04, 0.085, 0.066, s * x, r - 0.045, Z(r) - 4e-3, 0.015, hull(o.flip ? o.high : CARBON));
    if (o.caliper) b.rbox(0.034, 0.095, 0.058, s * (x - 6e-3), r + 0.045, Z(r) - 0.116, 0.014, hull(o.caliper));
  }
  for (const y of [top - 0.02, Math.min(top - 0.2, 0.7)]) b.at(0, y, Z(y), 0, () => b.box(x * 2 + 0.05, 0.026, 0.07, 0, -0.013, 0, { c: "#4b4a57", top: "#6d7280", ink: "thin" }), Math.atan2(-F7.rake.z, F7.rake.y));
}
function bars(b, F7, via, o = {}) {
  const G2 = F7.grip, tube = shine(o.c ?? IRON);
  for (const s of [-1, 1]) {
    b.bar([...via.map(([x, y, z]) => [s * x, y, z]), [s * (G2.x - 0.05), G2.y, G2.z + 0.028]], o.r ?? 0.0125, tube, 7);
    const p = (t) => [s * (G2.x + 0.062 * t), G2.y - 1e-3 * t, G2.z - 0.034 * t];
    b.bar([p(-1), p(1)], 0.0195, hull(o.grip ?? BLACK), 9);
    b.bar([p(0.98), p(1.14)], 0.0215, hull(o.c ?? STEEL), 9);
    b.rbox(0.034, 0.03, 0.04, s * (G2.x - 0.095), G2.y - 0.016, G2.z + 0.055, 0.01, hull(BLACK));
    b.bar([[s * (G2.x - 0.09), G2.y - 0.01, G2.z + 0.085], [s * (G2.x - 0.03), G2.y - 0.01, G2.z + 0.082], [s * (G2.x + 0.062), G2.y - 0.018, G2.z + 0.03]], 65e-4, hull("#aeb3bd"), 5);
    if (o.mirror) {
      const h = o.lift ?? 0.16;
      b.bar([[s * (G2.x - 0.08), G2.y + 0.01, G2.z + 0.045], [s * (G2.x - 0.02), G2.y + h * 0.7, G2.z + 0.075], [s * (G2.x + 0.035), G2.y + h, G2.z + 0.07]], 65e-4, hull(o.mirror), 5);
      b.at(s * (G2.x + 0.045), G2.y + h + 0.012, G2.z + 0.062, s * 0.1, () => {
        b.ball(0.058, 0.042, 0.02, 0, 0, 4e-3, shine(o.mirror), 0, 7);
        b.ball(0.048, 0.033, 8e-3, 0, 0, -0.014, bare("#9fb6c4"), 0, 6);
      });
    }
    if (o.guard) b.loft([-1.25, -0.4, 0.5, 1.2].map((t, i) => {
      const [x, y, z] = p(t), out = [0.075, 0.095, 0.085, 0.03][i], h = [0.03, 0.058, 0.055, 0.026][i];
      return [[x, y + h, z + out], [x + s * 6e-3, y, z + out + 0.014], [x, y - h, z + out], [x, y - h, z + out - 0.012], [x, y + h, z + out - 0.012]];
    }), shine(o.guard));
  }
}
function lamp(b, x, y, z, r, shell, deep = r) {
  b.at(x, y, z, 0, () => {
    b.lathe([[0, -deep], [r * 0.62, -deep * 0.82], [r * 0.96, -deep * 0.28], [r * 1.04, 0], [r * 1.02, 0.02], [r * 0.9, 0.026]], 0, 0, 0, shine(shell), 20);
    b.lathe([[r * 0.92, 0.016], [r * 0.6, 0.034], [0, 0.042]], 0, 0, 0, bare(LAMP, { glow: 0.75 }), 18);
  }, H);
}
function plate(b, y, z, tilt, w = 0.2, h = 0.11, text = "ABRASH") {
  b.at(0, y, z, Math.PI, () => {
    b.rbox(w, h, 0.01, 0, -h / 2, 0, 4e-3, { c: "#f6e7bf", ink: "hull" });
    const s = w * 0.17, d = w * 0.15;
    [...text].forEach((l, i) => {
      for (const k of LETTERS[l] ?? []) b.polyline(k.split(" ").map((q) => [(i - (text.length - 1) / 2) * d + (+q[0] / 2 - 0.5) * s * 0.55, (+q[1] / 4 - 0.5) * s * 1.35, 62e-4]), false, false);
    });
  }, tilt);
}
function barrel(b, x, y, z, tilt, w, d, h, o) {
  b.at(x, y, z, 0, () => {
    const n = o.n ?? 6;
    if (o.round) b.cyl(w * 0.42, w * 0.42, h, 0, 0, 0, hull(o.core ?? DARK), 14);
    else b.box(w * 0.82, h, d * 0.82, 0, 0, 0, hull(o.core ?? DARK));
    for (let i = 0; i < n; i++) {
      const q = 0.02 + (h - 0.03) * i / (n - 1);
      if (o.round) b.cyl(w * 0.52, w * 0.52, 0.01, 0, q, 0, bare(o.fin), 16);
      else b.box(w, 0.01, d, 0, q, 0, bare(o.fin));
    }
    b.rbox(w * 1.02, h * 0.42, d * 1.02, 0, h, 0, Math.min(0.03, h * 0.14), shine(o.head));
  }, tilt, o.side ?? 0);
}
function guard(b, { z, r }, a, c, w, gap, k, o = {}) {
  const n = o.n ?? 11, R3 = r + gap, deep = o.deep ?? 0.05;
  b.loft(Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), q = a + (c - a) * t, u = w * (1 - (o.taper ?? 0.25) * Math.abs(2 * t - 1) ** 3), C3 = Math.cos(q), S = Math.sin(q), at = (x, d) => [x, r + S * (R3 + d), z + C3 * (R3 + d)];
    return [at(-u, -deep), at(-u * 0.92, 0), at(-u * 0.5, 0.02), at(0, 0.026), at(u * 0.5, 0.02), at(u * 0.92, 0), at(u, -deep), at(u * 0.9, -deep), at(u * 0.8, -0.012), at(0, 0.01), at(-u * 0.8, -0.012), at(-u * 0.9, -deep)];
  }), k);
}
function pegs(b, F7, from, c = CARBON) {
  const P = F7.peg;
  for (const s of [-1, 1]) {
    b.bar([[s * from[0], from[1], from[2]], [s * (P.x - 0.06), P.y - 0.012, P.z]], 0.014, hull(c), 6);
    b.bar([[s * (P.x - 0.06), P.y - 0.012, P.z], [s * (P.x + 0.06), P.y - 0.018, P.z]], 0.013, hull(BLACK), 6);
  }
}
function shock(b, from, to, r, coil, core = IRON) {
  b.bar([from, to], r * 0.55, hull(core), 7);
  const n = 9;
  for (let i = 1; i < n; i++) {
    const t = 0.12 + 0.76 * i / n, p = from.map((v2, j) => v2 + (to[j] - v2) * t), q = from.map((v2, j) => v2 + (to[j] - v2) * (t + 0.035));
    b.bar([p, q], r, bare(coil), 8);
  }
}
var prop = (b, F7, c = BLACK) => {
  const s = F7.stand;
  b.bar([[s.x, s.y, s.z], [s.x + 0.1, 0.06, s.z + 0.01], [s.x + 0.125, 0.012, s.z + 0.07]], 0.013, hull(c), 6);
};

// src/world/superbike.ts
var PART = { BODY: 0, BARS: 1, FRONT: 2, REAR: 3, STAND: 4 };
var BIKE_COLOURS = { paint: "#343642", accent: "#74cc3e" };
var TITAN = "#b9b0aa";
var PIT = "#17161d";
var SILVER = "#a9aeb9";
function buildSuperbike(on, uv, colours = BIKE_COLOURS) {
  const F7 = SUPER, GREEN = colours.accent, paint = shine(colours.paint), black = hull(BLACK), carbon = shine(CARBON), green = shine(GREEN), rims = { rim: "#2c2b34", kind: "star", n: 5, spoke: "#2c2b34", band: GREEN }, both2 = (f) => {
    f(1);
    f(-1);
  };
  on(PART.FRONT, (b) => {
    wheel(b, F7.front, 0.06, rims);
    both2((s) => brake(b, F7.front, s * 0.066, 0.165));
  });
  on(PART.REAR, (b) => {
    wheel(b, F7.rear, 0.1, rims);
    across(b, -0.088, -0.1, F7.rear.r, F7.rear.z, 0.05, hull(DARK), 0.046, 12);
    across(b, 0.098, 0.104, F7.rear.r, F7.rear.z, 0.1, hull("#8d929c"), 0.1, 22);
    across(b, 0.104, 0.112, F7.rear.r, F7.rear.z, 0.06, hull(DARK), 0.055, 12);
    brake(b, F7.rear, -0.082, 0.11);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.27, 0.22, 0.42, 0, 0.215, 0, 0.045, hull("#6a6e7b"));
    b.at(0, 0.4, 0.12, 0, () => {
      b.rbox(0.3, 0.17, 0.2, 0, 0, 0, 0.03, hull("#5b5f6b"));
      for (let i = 0; i < 4; i++) b.box(0.308, 8e-3, 0.205, 0, 0.035 + i * 0.032, 0, bare("#8b91a0"));
      b.rbox(0.32, 0.115, 0.215, 0, 0.155, 0, 0.03, shine("#c3c7cf"));
      for (const s of [1, -1]) for (const z of [-0.055, 0.055]) b.at(s * 0.16, 0.215, z, 0, () => b.cyl(0.03, 0.03, 0.012, 0, 0, 0, hull(SILVER), 12), 0, -s * Math.PI / 2);
    }, 0.3);
    both2((s) => {
      across(b, s * 0.135, s * 0.19, 0.405, 5e-3, 0.112, hull("#34333d"), 0.096, 22);
      across(b, s * 0.19, s * 0.196, 0.405, 5e-3, 0.066, bare("#454450"), 0.062, 20);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698;
        b.ball(5e-3, 8e-3, 8e-3, s * 0.186, 0.405 + Math.sin(a) * 0.096, 5e-3 + Math.cos(a) * 0.096, bare(SILVER), 0, 4);
      }
      across(b, s * 0.135, s * 0.176, 0.345, 0.14, 0.058, hull("#3b3a45"), 0.05, 16);
      b.rbox(0.05, 0.1, 0.17, s * 0.125, 0.225, 0.09, 0.02, hull("#8b8f9b"));
    });
    b.at(0.12, 0.625, -0.085, 0, () => {
      b.lathe([[0.03, 0], [0.08, 6e-3], [0.088, 0.03], [0.076, 0.052], [0.045, 0.06], [0.03, 0.06]], 0, 0, 0, shine("#d5d9e0"), 20);
      b.cyl(0.03, 0.03, 0.066, 0, 0, 0, bare(BLACK), 12);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283;
        b.bar([[0, 0.067, 0], [Math.sin(a) * 0.027, 0.067, Math.cos(a) * 0.027]], 4e-3, bare("#e9edf2"), 4);
      }
    }, 0, -Math.PI / 2);
    b.rbox(0.24, 0.15, 0.26, 0, 0.58, -0.1, 0.04, hull("#3b3a45"));
    b.bar([[0.17, 0.7, -0.06], [0.18, 0.715, 0.08], [0.15, 0.73, 0.28]], 0.028, hull(CARBON), 9);
    b.box(0.28, 0.42, 0.03, 0, 0.3, 0.335, { c: "#33323c", ink: "thin" });
    for (let i = 0; i < 10; i++) b.box(0.26, 7e-3, 4e-3, 0, 0.33 + i * 0.038, 0.353, bare("#6d7280"));
    both2((s) => {
      const N = { head: [s * 0.07, 0.88, 0.355], neck: [s * 0.09, 0.715, 0.395], a: [s * 0.172, 0.845, 0.165], b: [s * 0.186, 0.695, 0.195], c: [s * 0.188, 0.77, 0.04], d: [s * 0.186, 0.705, -0.11], e: [s * 0.184, 0.56, -0.14], f: [s * 0.176, 0.4, -0.165] };
      for (const [p, q] of [["head", "a"], ["a", "c"], ["c", "d"], ["neck", "b"], ["b", "d"], ["head", "b"], ["a", "b"], ["b", "c"], ["d", "e"], ["e", "f"], ["head", "neck"]]) b.bar([N[p], N[q]], 0.0165, green, 8);
      for (const q of ["d", "e", "f"]) {
        const [x, y, z] = N[q];
        across(b, x + s * 6e-3, x + s * 0.022, y, z, 0.02, black, 0.018, 10);
      }
      b.loft([[-0.16, 0.47, 0.37], [-0.24, 0.45, 0.345], [-0.34, 0.435, 0.385]].map(([z, a, c]) => [[s * 0.172, a, z], [s * 0.186, (a + c) / 2, z], [s * 0.172, c, z], [s * 0.156, c, z], [s * 0.156, a, z]]), shine("#c3c7cf"));
      b.bar([[s * 0.18, 0.385, -0.28], [s * 0.176, 0.335, -0.14]], 8e-3, hull(SILVER), 5);
    });
    pegs(b, F7, [0.165, 0.42, -0.24], SILVER);
    b.bar([[0.03, 0.44, -0.2], [0.12, 0.43, -0.34], [0.148, 0.375, -0.54], [0.14, F7.rear.r, F7.rear.z]], 0.05, shine("#34333d"), 9);
    b.bar([[0.1, 0.52, -0.28], [0.148, 0.46, -0.5], [0.142, 0.36, -0.67]], 0.022, shine("#34333d"), 6);
    for (const d of [0.1, -0.1]) b.bar([[0.112, 0.38 + d * 0.5, -0.18], [0.116, F7.rear.r + d, F7.rear.z]], 75e-4, bare("#a8894a"), 4);
    shock(b, [-0.02, 0.7, -0.27], [0.02, 0.44, -0.32], 0.036, GREEN, "#c9ced6");
    for (let i = 0; i < 4; i++) {
      const x = -0.114 + i * 0.076;
      b.bar([[x, 0.555, 0.235], [x, 0.505, 0.32], [x * 0.95, 0.36, 0.34], [x * 0.75 - 0.01, 0.19, 0.25], [x * 0.45 - 0.05, 0.14, 0.06]], 0.0225, shine(i % 2 ? "#c9b39a" : "#b79f8e"), 9);
    }
    b.bar([[-0.05, 0.14, 0.08], [-0.08, 0.145, -0.06], [-0.15, 0.185, -0.185], [-0.19, 0.24, -0.265]], 0.036, shine("#b3a39c"), 10);
    {
      const f = (t2) => [-0.19 - 0.042 * t2, 0.235 + 0.215 * t2, -0.258 - 0.3 * t2], way = Math.atan2(0.3, 0.215);
      const ring = (t2, r) => {
        const [x, y, z] = f(t2);
        return Array.from({ length: 16 }, (_, i) => {
          const a = i / 16 * Math.PI * 2;
          return [x + Math.cos(a) * r, y + Math.sin(a) * r * Math.sin(way), z + Math.sin(a) * r * Math.cos(way)];
        });
      };
      b.loft([ring(0, 0.038), ring(0.25, 0.046), ring(0.6, 0.06), ring(0.95, 0.074), ring(1, 0.07)], shine(TITAN));
      b.loft([ring(0.1, 0.0435), ring(0.17, 0.0455)], hull("#8c84a8"));
      b.loft([ring(1, 0.058), ring(1.012, 0.056)], bare(PIT));
    }
    const side = new Sheet(spread([[0.8, [[0.86, 0.125], [0.74, 0.11]]], [0.66, [[0.94, 0.18], [0.8, 0.205], [0.66, 0.165]]], [0.44, [[0.92, 0.205], [0.74, 0.238], [0.52, 0.222], [0.32, 0.17]]], [0.22, [[0.78, 0.196], [0.68, 0.206], [0.52, 0.19]]]]));
    side.draw(b, [[0.79, 0.79], [0.74, 0.73], [0.6, 0.625], [0.545, 0.52], [0.475, 0.36], [0.42, 0.32], [0.395, 0.365], [0.385, 0.51], [0.32, 0.6], [0.215, 0.69], [0.24, 0.745], [0.38, 0.8], [0.52, 0.905], [0.68, 0.9]], paint, { thick: 0.03 });
    mark(b, side, "s", [[0.48, 0.64], [0.33, 0.64], [0.395, 0.56], [0.47, 0.545]], PIT, {});
    line(b, side, "s", [[0.74, 0.745], [0.56, 0.735], [0.4, 0.765], [0.26, 0.72]], null, 0, { round: true });
    line(b, side, "s", [[0.6, 0.64], [0.548, 0.53], [0.48, 0.375], [0.425, 0.335]], GREEN, 5e-3);
    both2((s) => b.at(s * 0.243, 0.7, 0.42, s * Math.PI / 2, () => b.decal(0.19, 0.052, 0, 0, 0, uv.name, 0.1), 0, s * 0.06));
    both2((s) => {
      for (const [y, w] of [[0.625, 0.315], [0.58, 0.3]]) b.loft([[0.222, 0.01], [w, 0]].map(([x, d]) => [[s * x, y + d, 0.4], [s * x, y + d + 8e-3, 0.47], [s * x, y + d, 0.545], [s * x, y + d - 6e-3, 0.47]]), carbon);
      b.loft([[0.398, 0.575, 0.632], [0.47, 0.562, 0.645], [0.548, 0.57, 0.63]].map(([z, a, c]) => [[s * 0.3, a, z], [s * 0.318, a, z], [s * 0.322, c, z], [s * 0.304, c, z]]), carbon);
    });
    const nose = new Form([[0.905, [[0, 0.846], [0.018, 0.842], [0.034, 0.826], [0.04, 0.802], [0.03, 0.776], [0, 0.768]]], [0.84, [[0, 0.888], [0.06, 0.876], [0.108, 0.846], [0.122, 0.8], [0.085, 0.744], [0, 0.73]]], [0.74, [[0, 0.942], [0.085, 0.936], [0.156, 0.906], [0.186, 0.836], [0.145, 0.74], [0, 0.7]]], [0.62, [[0, 0.985], [0.096, 0.996], [0.172, 0.976], [0.21, 0.88], [0.18, 0.75], [0, 0.7]]], [0.5, [[0, 0.98], [0.11, 1.04], [0.166, 1.03], [0.214, 0.92], [0.2, 0.77], [0, 0.71]]], [0.42, [[0, 0.94], [0.115, 1.056], [0.154, 1.046], [0.198, 0.93], [0.19, 0.8], [0, 0.74]]]]).draw(b, paint, "#1d1c24");
    mark(b, nose, "n", [[0, 0.79], [0.036, 0.796], [0.052, 0.778], [0.034, 0.754], [0, 0.75]], PIT, {});
    mark(b, nose, "n", [[0.046, 0.812], [0.11, 0.846], [0.166, 0.842], [0.15, 0.8], [0.08, 0.784]], CARBON, {});
    line(b, nose, "n", [[0.05, 0.816], [0.11, 0.852], [0.164, 0.85]], "#e9ffd0", 55e-4, { glow: 0.9 });
    mark(b, nose, "n", [[0, 0.778], [0.018, 0.778], [0.018, 0.764], [0, 0.764]], "#fff0c0", { glow: 0.9, lift: 0.012 });
    line(b, nose, "n", [[0.05, 0.745], [0.11, 0.762], [0.168, 0.79]], GREEN, 55e-4);
    mark(b, nose, "n", [[0, 0.846], [0.012, 0.834], [0, 0.822]], "#e3e7ec", { lift: 8e-3 });
    for (const d of [0, 0.026]) line(b, nose, "n", [[0.022 + d, 0.852 + d * 0.2], [0.045 + d * 1.5, 0.925], [0.072 + d * 1.6, 0.985]], d ? GREEN : null, 4e-3);
    const glass = new Form([[0.752, [[0, 0.942], [0.045, 0.938], [0.072, 0.926], [0.05, 0.918], [0, 0.916]]], [0.68, [[0, 1.03], [0.066, 1.014], [0.11, 0.96], [0.07, 0.94], [0, 0.935]]], [0.58, [[0, 1.122], [0.078, 1.098], [0.124, 1.01], [0.08, 0.98], [0, 0.97]]], [0.47, [[0, 1.188], [0.082, 1.16], [0.13, 1.052], [0.08, 1.01], [0, 1]]]]).draw(b, shine("#66788c"), "#25262f");
    line(b, glass, "s", [[0.47, 1.18], [0.47, 1.055]], BLACK, 6e-3);
    b.at(0, 0.99, 0.398, Math.PI, () => b.decal(0.17, 0.085, 0, 0.02, 4e-3, uv.dash, 0.75), 0.3);
    both2((s) => {
      b.loft([[0.15, 0.945, 0.62, 0.8], [0.26, 0.985, 0.6, 0.76], [0.35, 1.035, 0.58, 0.705]].map(([x, y, z0, z1]) => [[s * x, y + 4e-3, z0], [s * x, y + 0.016, (z0 + z1) / 2], [s * x, y, z1], [s * x, y - 7e-3, z1], [s * x, y + 4e-3, (z0 + z1) / 2], [s * x, y - 7e-3, z0]]), carbon);
      b.bar([[s * 0.155, 0.943, 0.802], [s * 0.262, 0.984, 0.762], [s * 0.35, 1.032, 0.707]], 5e-3, bare(GREEN), 4);
      b.loft([[0.52, 1.03, 1.11], [0.6, 1.005, 1.065], [0.69, 0.955, 0.985]].map(([z, a, c]) => [[s * 0.135, a, z], [s * 0.15, a, z], [s * 0.142, c, z], [s * 0.13, c, z]]), carbon);
    });
    const t = (z, top, w, bot) => [z, [[0, top], [w * 0.5, top - 6e-3], [w * 0.9, top - 0.045], [w, top - 0.1], [w * 0.88, bot + 0.012], [w * 0.5, bot], [0, bot]]];
    const tank = new Form([t(0.37, 0.955, 0.105, 0.855), t(0.29, 1.012, 0.165, 0.83), t(0.16, 1.042, 0.194, 0.815), t(0.02, 1.022, 0.192, 0.785), t(-0.09, 0.945, 0.142, 0.745), t(-0.18, 0.852, 0.092, 0.735)]).draw(b, paint);
    word(b, tank, "KAWASAKI", 0.125, 0.945, 0.03, "#e3e7ec", { slant: 0.15 });
    b.at(0, 1.044, 0.19, 0, () => b.cyl(0.036, 0.034, 0.012, 0, 0, 0, hull(SILVER), 14), 0.02);
    line(b, tank, "s", [[0.33, 0.9], [0.16, 0.9], [0, 0.87], [-0.12, 0.8]], null, 0, { round: true });
    mark(b, tank, "t", [[0, 0.06], [0.04, 0.05], [0.055, -0.04], [0.04, -0.13], [0, -0.15]], BLACK, { round: false });
    const rail = new Sheet(spread([[0.1, [[0.8, 0.15], [0.66, 0.15]]], [-0.44, [[0.86, 0.12], [0.64, 0.1]]]]));
    rail.draw(b, [[0.06, 0.8], [-0.09, 0.72], [-0.15, 0.61], [-0.24, 0.59], [-0.34, 0.66], [-0.46, 0.77], [-0.45, 0.85], [-0.3, 0.79], [-0.14, 0.78]], carbon, { thick: 0.03 });
    body(b, [[-0.11, [[0, 0.824], [0.06, 0.82], [0.088, 0.798], [0.06, 0.765], [0, 0.76]]], [-0.24, [[0, 0.815], [0.106, 0.811], [0.136, 0.784], [0.095, 0.75], [0, 0.745]]], [-0.38, [[0, 0.828], [0.108, 0.824], [0.138, 0.794], [0.095, 0.755], [0, 0.75]]], [-0.48, [[0, 0.905], [0.084, 0.898], [0.108, 0.85], [0.08, 0.8], [0, 0.79]]]], hull("#2b2a33", { top: "#3b3a45" }));
    const u = (z, top, w, bot, cut = 0) => [z, [[0, top], [w * 0.55, top - 3e-3], [w * 0.96, top - 0.012], [w, top - (top - bot) * 0.4], [w * 0.7, bot + 0.01, cut], [w * 0.45, bot, cut], [0, bot, cut]]];
    const tail = new Form([u(-0.3, 0.785, 0.12, 0.705), u(-0.44, 0.85, 0.146, 0.745), u(-0.56, 0.942, 0.15, 0.815), u(-0.7, 1, 0.132, 0.895), u(-0.83, 1.048, 0.096, 0.98, 0.05)]).draw(b, paint, PIT);
    mark(b, tail, "t", [[0, -0.48], [0.086, -0.49], [0.092, -0.62], [0.06, -0.69], [0, -0.7]], "#2b2a33", { lift: 7e-3 });
    mark(b, tail, "s", [[-0.46, 0.8], [-0.56, 0.905], [-0.7, 0.965], [-0.8, 1.01], [-0.68, 0.915], [-0.56, 0.85]], "#777c8a", { ...shine("#777c8a"), ink: "none" });
    word(b, tail, "H2R", -0.63, 0.925, 0.03, GREEN, { slant: 0.5, weight: 0.13, tilt: 0.42 });
    line(b, tail, "s", [[-0.36, 0.735], [-0.56, 0.838], [-0.7, 0.912], [-0.79, 0.975]], GREEN, 5e-3, { round: true });
    b.bar([[-0.08, 1.03, -0.836], [-0.05, 0.992, -0.795], [0, 0.985, -0.79], [0.05, 0.992, -0.795], [0.08, 1.03, -0.836]], 85e-4, bare(TAIL, { glow: 0.9 }), 5, 16);
    b.bar([[0, 0.95, -0.76], [0, 0.84, -0.86], [0, 0.78, -0.94]], 0.014, black, 6);
    b.at(0, 0.775, -0.95, Math.PI, () => {
      b.rbox(0.215, 0.08, 0.01, 0, -0.08, -6e-3, 4e-3, hull(BLACK));
      b.decal(0.2, 0.066, 0, -0.04, 2e-3, uv.plate, 0.1);
    }, -0.25);
    guard(b, F7.rear, 1.05, 2.05, 0.08, 0.024, carbon, { n: 8, deep: 0.035 });
    b.bar([[0.13, 0.48, -0.58], [0.07, 0.65, -0.56]], 0.012, black, 5);
  });
  on(PART.BARS, (b) => {
    fork(b, F7, 0.104, 0.905, { high: "#3b3a45", low: "#c9ced6", at: 0.5, thick: 0.03 });
    both2((s) => {
      const r = F7.front.r, z = F7.front.z;
      b.rbox(0.04, 0.13, 0.05, s * 0.104, r - 0.02, z - 0.03, 0.016, hull("#3b3a45"));
      b.rbox(0.038, 0.06, 0.115, s * 0.1, r + 0.05, z - 0.155, 0.018, shine("#c3c7cf"));
      b.rbox(4e-3, 0.022, 0.07, s * 0.12, r + 0.072, z - 0.155, 4e-3, bare("#c9281c"));
      b.cyl(0.019, 0.019, 0.034, s * 0.135, 0.925, 0.395, hull("#e4b04a"), 9);
      b.bar([[s * 0.135, 0.925, 0.395], [s * 0.19, 0.902, 0.33]], 8e-3, black, 5);
    });
    bars(b, F7, [[0.104, 0.89, 0.4], [0.17, 0.895, 0.345]], { c: "#3a3943" });
    b.rbox(0.15, 0.02, 0.1, 0, 0.905, 0.405, 0.01, hull(SILVER));
    guard(b, F7.front, 0.7, 2.35, 0.078, 0.018, paint, { taper: 0.45, deep: 0.075, n: 11 });
  });
  on(PART.STAND, (b) => prop(b, F7));
}

// src/systems/voices.ts
var even = (n, bank = (i) => i % 2) => Array.from({ length: n }, (_, i) => [i * 720 / n, bank(i)]);
var CROSS = even(8, (i) => [0, 1, 0, 0, 1, 0, 1, 1][i]);
var FLAT = even(8);
var VOICES = {
  // cars
  chiron: { idle: 850, red: 6900, fire: even(16), pipe: 42, ring: 0.5, open: 2100, tone: [[120, 6], [420, 4]], rough: 0.25, bite: 1.5, turbo: 0.85, pop: 0.25 },
  jesko: { idle: 900, red: 8500, fire: FLAT, pipe: 68, ring: 0.58, open: 4600, tone: [[240, 5], [1250, 6]], rough: 0.3, bite: 2.2, turbo: 0.8, pop: 0.9 },
  aventador: { idle: 1e3, red: 8500, fire: even(12), apart: 0.03, pipe: 88, ring: 0.56, open: 6200, tone: [[850, 7], [1750, 8]], rough: 0.16, bite: 2.3, pop: 1 },
  f40: { idle: 1e3, red: 7750, fire: FLAT, pipe: 74, ring: 0.55, open: 3500, tone: [[300, 6], [900, 5]], rough: 0.35, bite: 2, turbo: 1, pop: 0.6 },
  p1: { idle: 950, red: 8500, fire: FLAT, pipe: 62, ring: 0.52, open: 3300, tone: [[210, 6], [760, 5]], rough: 0.25, bite: 1.9, turbo: 1, pop: 0.6 },
  "911": { idle: 900, red: 9e3, fire: even(6), pipe: 96, ring: 0.68, open: 5600, tone: [[430, 6], [1350, 7]], rough: 0.28, bite: 2.1, pop: 0.45 },
  gtr: { idle: 950, red: 8e3, fire: even(6, () => 0), pipe: 58, ring: 0.58, open: 3700, tone: [[290, 5], [900, 7]], rough: 0.22, bite: 1.8, turbo: 0.95, pop: 0.5 },
  mustang: { idle: 760, red: 6500, fire: CROSS, apart: 0.3, pipe: 46, ring: 0.6, open: 2700, tone: [[105, 6], [330, 5]], rough: 0.85, bite: 2.1, pop: 0.45 },
  formula: { idle: 3800, red: 12500, fire: [[0, 0], [90, 0], [240, 0], [330, 0], [480, 0], [570, 0]], pipe: 125, ring: 0.52, open: 5200, tone: [[620, 5], [1900, 5]], rough: 0.2, bite: 2.5, turbo: 0.7, pop: 0.7, gears: 0.8 },
  fiat: { idle: 850, red: 5200, fire: even(2, () => 0), pipe: 92, ring: 0.4, open: 1700, tone: [[190, 5], [640, 6]], rough: 0.6, bite: 1.2, gears: 0.25 },
  gwagon: { idle: 650, red: 6800, fire: CROSS, apart: 0.3, pipe: 40, ring: 0.55, open: 2e3, tone: [[88, 7], [250, 5]], rough: 0.45, bite: 1.9, turbo: 0.35, pop: 0.7 },
  // motorbikes
  superbike: { idle: 1350, red: 14e3, fire: even(4, () => 0), pipe: 110, ring: 0.62, open: 5400, tone: [[460, 5], [1500, 6]], rough: 0.3, bite: 2.2, blower: 1, pop: 0.5 },
  panigale: { idle: 1450, red: 14e3, fire: [[0, 0], [90, 1], [290, 0], [380, 1]], apart: 0.2, pipe: 82, ring: 0.6, open: 4600, tone: [[230, 6], [980, 6]], rough: 0.5, bite: 2.3, pop: 0.8 },
  cruiser: { idle: 820, red: 5600, fire: [[0, 0], [315, 0]], pipe: 44, ring: 0.5, open: 1900, tone: [[82, 7], [260, 5]], rough: 0.8, bite: 2, pop: 0.45 },
  gs: { idle: 1150, red: 9e3, fire: even(2), pipe: 66, ring: 0.48, open: 2300, tone: [[140, 6], [480, 4]], rough: 0.45, bite: 1.7, pop: 0.3 },
  ktm: { idle: 1900, red: 11500, fire: [[0, 0]], pipe: 88, ring: 0.46, open: 4200, tone: [[210, 6], [1050, 6]], rough: 0.6, bite: 2.5, pop: 0.5 },
  thruxton: { idle: 1050, red: 7600, fire: [[0, 0], [270, 1]], apart: 0.15, pipe: 58, ring: 0.55, open: 2500, tone: [[125, 6], [420, 5]], rough: 0.6, bite: 1.9, pop: 0.45 },
  vespa: { idle: 1650, red: 8600, fire: [[0, 0]], pipe: 128, ring: 0.34, open: 1500, tone: [[240, 5], [720, 5]], rough: 0.4, bite: 1 }
};

// src/systems/SuperbikeEngine.ts
var TYRES = { road: { f: 210, q: 0.5, rush: 0.07, grit: 0, open: 1 }, grass: { f: 1500, q: 0.5, rush: 0.075, grit: 0.05, open: 0.92 }, sand: { f: 620, q: 0.4, rush: 0.2, grit: 0.34, open: 0.58 }, water: { f: 1150, q: 0.35, rush: 0.34, grit: 0.08, open: 0.5 } };
var clamp = (x) => Math.max(0, Math.min(1, x));
function* howl(c, rev, V) {
  const sr = 32e3, T = 120 / rev, n = Math.max(4, Math.round(0.65 / T)), len = Math.round(sr * n * T), sum = new Float32Array(len), two = V.fire.some((f) => f[1]), apart = V.apart ?? 0.07;
  const loud = V.fire.map((_, i) => 1 - V.rough * 0.38 * ((i * 7 + 3) % 5) / 4), width = Math.max(35e-5, Math.min(34e-4, 60 / rev * 0.085));
  for (const side of two ? [0, 1] : [0]) {
    const x = new Float32Array(len), y = new Float32Array(len), span = Math.min(len, Math.ceil(width * 9 * sr));
    for (let k2 = 0; k2 < n; k2++) V.fire.forEach(([deg, bank], i) => {
      if (bank !== side) return;
      const at = Math.round((k2 + deg / 720 + (Math.random() - 0.5) * 6e-3 * V.rough) / n * len) + len, v2 = loud[i] * (1 + (Math.random() - 0.5) * 0.34 * V.rough);
      let hiss = 0;
      for (let j = 0; j < span; j++) {
        const t = j / sr / width, p = t * Math.exp(1 - t) - 0.16 * Math.min(1, t / 3) * Math.exp(-t / 3);
        hiss += (Math.random() * 2 - 1 - hiss) * 0.5;
        x[(at + j) % len] += v2 * p * (1 + hiss * 0.55);
      }
    });
    yield;
    const d = sr / (2 * V.pipe * (side ? 1 + 0.15 * apart : 1)), d0 = Math.floor(d), f = d - d0;
    let lp = 0;
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < len; i++) {
        const a = y[(i - d0 + len * 9) % len], b = y[(i - d0 - 1 + len * 9) % len];
        lp += (a + (b - a) * f - lp) * 0.55;
        y[i] = x[i] - V.ring * lp;
      }
      yield;
    }
    const g = side ? 1 - apart : 1, lag = side ? Math.round(sr * 35e-4 * apart) : 0;
    for (let i = 0; i < len; i++) sum[(i + lag) % len] += y[i] * g;
  }
  const w = new Float32Array(len);
  for (let i = 0; i < len; i++) w[i] = 0.22 * sum[i] + 2.8 * (sum[i] - sum[(i - 1 + len) % len]);
  const eq = (b0, b1, b2, a0, a1, a2) => {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let r = 0; r < 2; r++) for (let i = 0; i < len; i++) {
      const x = w[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      if (r) out[i] = y;
    }
    w.set(out);
  }, out = new Float32Array(len);
  for (const [hz, db] of V.tone) {
    const q = 2 * Math.PI * hz / sr, al = Math.sin(q) / 2.2, A = 10 ** (db / 40), k2 = -2 * Math.cos(q);
    eq(1 + al * A, k2, 1 - al * A, 1 + al / A, k2, 1 - al / A);
    yield;
  }
  {
    const q = 2 * Math.PI * V.open / sr, al = Math.sin(q) / 1.3, k2 = Math.cos(q);
    eq((1 - k2) / 2, 1 - k2, (1 - k2) / 2, 1 + al, -2 * k2, 1 - al);
  }
  {
    const q = 2 * Math.PI * 38 / sr, al = Math.sin(q) / 1.4, k2 = Math.cos(q);
    eq((1 + k2) / 2, -1 - k2, (1 + k2) / 2, 1 + al, -2 * k2, 1 - al);
  }
  yield;
  const level = () => {
    let e = 0, lp = 0;
    for (let i = 0; i < len * 2; i++) {
      const v2 = w[i % len];
      lp += (v2 - lp) * 0.045;
      if (i >= len) e += (v2 - lp) ** 2 * 0.8 + v2 * v2 * 0.2;
    }
    return Math.sqrt(e / len) || 1;
  };
  let k = V.bite * 0.55 / level();
  for (let i = 0; i < len; i++) w[i] = Math.tanh(w[i] * k + 0.12) - 0.1194;
  k = 0.25 / level();
  const buf = c.createBuffer(1, len, sr), o = buf.getChannelData(0);
  for (let i = 0; i < len; i++) o[i] = Math.max(-1, Math.min(1, w[i] * k));
  return { b: buf, rev: n * 120 * sr / len };
}
var LOOPS = 6;
function* build(c, V) {
  const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  yield;
  const g = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), e = g.getChannelData(0);
  for (let k = 0; k < 520; k++) {
    const i0 = Math.floor(Math.random() * e.length), len = 60 + Math.random() * 420, v2 = Math.random() ** 2;
    for (let i = 0; i < len; i++) e[(i0 + i) % e.length] += (Math.random() * 2 - 1) * v2 * (1 - i / len) ** 2;
  }
  yield;
  const span = V.red / V.idle, b = [];
  for (let i = 0; i < LOOPS; i++) {
    b.push(yield* howl(c, V.idle * span ** (i / (LOOPS - 1)), V));
    yield;
  }
  return { b, n, g };
}
var SuperbikeEngine = class _SuperbikeEngine {
  constructor(c, out, V = VOICES.superbike) {
    this.c = c;
    this.out = out;
    this.V = V;
    const K = _SuperbikeEngine;
    K.fresh(c);
    let kit = K.kits.get(V);
    if (!kit) {
      const g = build(c, V);
      let r = g.next();
      while (!r.done) r = g.next();
      kit = r.value;
    }
    K.keep(V, kit);
    const t = this.t0 = this.then = c.currentTime, { b, n, g: grains } = kit, gain = (v2 = 0) => {
      const g = c.createGain();
      g.gain.value = v2;
      return g;
    }, filter = (type, f, q) => {
      const x = c.createBiquadFilter();
      x.type = type;
      x.frequency.value = f;
      x.Q.value = q;
      return x;
    }, hiss = (b2 = n) => {
      const s = c.createBufferSource();
      s.buffer = b2;
      s.loop = true;
      s.start(t, Math.random() * 0.9);
      return s;
    };
    this.noise = n;
    this.low = filter("lowpass", 700, 0.5);
    this.vol = gain();
    this.low.connect(this.vol).connect(out);
    this.loops = b.map((q) => {
      const s = c.createBufferSource(), v2 = gain();
      s.buffer = q.b;
      s.loop = true;
      s.connect(v2).connect(this.low);
      s.start(t);
      return { s, v: v2, rev: q.rev };
    });
    this.whineVol = gain();
    this.whineVol.connect(out);
    this.whine = [["sine", 1], ["triangle", 0.28], ["sine", 0.16]].map(([type, v2]) => {
      const o = c.createOscillator(), g = gain(v2);
      o.type = type;
      o.frequency.value = 900;
      o.connect(g).connect(this.whineVol);
      o.start(t);
      return o;
    });
    this.rushTone = filter("bandpass", 1500, 1.6);
    this.rushVol = gain();
    this.rush = hiss();
    this.rush.connect(this.rushTone).connect(this.rushVol).connect(out);
    this.windTone = filter("bandpass", 420, 0.45);
    this.windVol = gain();
    this.wind = hiss();
    this.wind.connect(this.windTone).connect(this.windVol).connect(out);
    this.tyreTone = filter("bandpass", 210, 0.5);
    this.tyreVol = gain();
    this.tyre = hiss();
    this.tyre.connect(this.tyreTone).connect(this.tyreVol).connect(out);
    this.gritTone = filter("lowpass", 2600, 0.4);
    this.gritVol = gain();
    this.grit = hiss(grains);
    this.grit.connect(this.gritTone).connect(this.gritVol).connect(out);
    this.skidTone = filter("bandpass", 980, 7);
    this.skidVol = gain();
    this.skid = hiss();
    this.skid.connect(this.skidTone).connect(this.skidVol).connect(out);
    for (let i = 0; i < 4; i++) this.burst("bandpass", 900, 420, 1.2, 0.02 + i * 0.075, 0.055, 0.1);
  }
  c;
  out;
  V;
  loops;
  low;
  vol;
  noise;
  whine;
  whineVol;
  rush;
  rushTone;
  rushVol;
  wind;
  windTone;
  windVol;
  tyre;
  tyreTone;
  tyreVol;
  grit;
  gritTone;
  gritVol;
  t0;
  held = 0;
  then = 0;
  spool = 0;
  quiet = 0;
  near = 1;
  /** The engines heard last, ready to start again. */
  static kits = /* @__PURE__ */ new Map();
  static from = null;
  static job = null;
  static keep(V, k) {
    const { kits } = this;
    kits.delete(V);
    kits.set(V, k);
    if (kits.size > 6) kits.delete(kits.keys().next().value);
    return k;
  }
  static fresh(c) {
    if (this.from !== c) {
      this.from = c;
      this.kits.clear();
      this.job = null;
    }
  }
  /** Works out the sound of an engine a few milliseconds at a time, so that the picture never stops for it. True once it can be started. */
  static prepare(c, V = VOICES.superbike) {
    this.fresh(c);
    if (this.kits.has(V)) return true;
    if (this.job?.v === V) return false;
    const job = this.job = { v: V, g: build(c, V) };
    const go = () => {
      if (this.job !== job) return;
      const t = performance.now();
      let r = job.g.next();
      while (!r.done && performance.now() - t < 2.5) r = job.g.next();
      if (r.done) {
        this.keep(V, r.value);
        this.job = null;
      } else setTimeout(go, 6);
    };
    setTimeout(go, 0);
    return false;
  }
  skid;
  skidTone;
  skidVol;
  /** Engine speed, throttle and road speed, 0 to 1; `near` is how close it sounds, `ground` what the tyres are on. */
  update(rpm, load, rush, near = 1, ground = "road", slip = 0) {
    const c = this.c, t = c.currentTime, age = t - this.t0, on = age < 0.3 ? 0 : 1, rev = age < 1.6 ? 0.34 * Math.exp(-Math.max(0, age - 0.3) * 3.6) : 0, r = clamp(rpm + rev), V = this.V, up = clamp((r - 0.12) / 0.83) ** 1.08, turns = (V.idle + (V.red - V.idle) * up) * (1 + V.rough * 0.022 * (1 - up) ** 3 * (Math.sin(t * 7.3) + Math.sin(t * 11.9))), at = Math.log2(turns), gap = Math.log2(V.red / V.idle) / (LOOPS - 1), last = this.loops.length - 1, dt = Math.min(0.1, Math.max(0, t - this.then));
    this.then = t;
    this.near = near;
    this.loops.forEach((q, i) => {
      let k = Math.max(0, 1 - Math.abs(at - Math.log2(q.rev)) / gap);
      if (!i && turns < q.rev || i === last && turns > q.rev) k = 1;
      q.s.playbackRate.setTargetAtTime(turns / q.rev, t, 0.025);
      q.v.gain.setTargetAtTime(k, t, 0.03);
    });
    const G2 = TYRES[ground], roll = near * clamp(rush * 2.6) ** 0.8, dig = ground === "sand" ? 0.35 * load * r : 0;
    this.tyreTone.frequency.setTargetAtTime(G2.f * (0.75 + 0.9 * rush), t, 0.1);
    this.tyreTone.Q.setTargetAtTime(G2.q, t, 0.1);
    this.tyreVol.gain.setTargetAtTime(G2.rush * roll, t, 0.1);
    this.gritVol.gain.setTargetAtTime(G2.grit * near * Math.min(1, roll / Math.max(near, 0.01) + dig), t, 0.08);
    this.grit.playbackRate.setTargetAtTime(0.75 + 1.1 * rush, t, 0.1);
    this.low.frequency.setTargetAtTime(Math.min(7e3, V.open * (0.22 + 0.38 * r + 1 * load * (0.35 + 0.65 * r)) + 260) * G2.open, t, 0.05);
    this.vol.gain.setTargetAtTime(on * near * (0.15 + 0.055 * r + 0.125 * load), t, on ? 0.05 : 0.02);
    const blow = V.blower ?? 0, turbo = V.turbo ?? 0, box = V.gears ?? 0;
    this.spool += ((load > 0.2 ? clamp(load * (0.15 + 1.1 * r)) : 0.08) - this.spool) * (1 - Math.exp(-(load > 0.2 ? 2.6 : 1.5) * dt));
    const f = blow ? 850 + 3300 * r : turbo ? 1500 + 5200 * this.spool : 300 + 2300 * rush, sing = on * near * (blow ? blow * r * (0.18 + 0.82 * load) : turbo ? turbo * 0.42 * this.spool ** 1.6 : box * 0.8 * rush * (0.4 + 0.6 * load));
    this.whine[0].frequency.setTargetAtTime(f, t, 0.05);
    this.whine[1].frequency.setTargetAtTime(box && !blow ? 300 + 2300 * rush : f * 0.5, t, 0.05);
    this.whine[2].frequency.setTargetAtTime(f * 1.503, t, 0.05);
    this.whineVol.gain.setTargetAtTime(0.03 * sing + 0.01 * on * near * box * rush, t, 0.06);
    this.rushTone.frequency.setTargetAtTime(f * 0.8, t, 0.06);
    this.rushVol.gain.setTargetAtTime(0.055 * sing, t, 0.06);
    const cry = ground === "road" ? Math.max(0, slip - 0.12) : 0;
    this.skidVol.gain.setTargetAtTime(near * 0.55 * cry, t, 0.05);
    this.skidTone.frequency.setTargetAtTime(860 + 420 * slip + 60 * Math.sin(t * 23), t, 0.04);
    this.windVol.gain.setTargetAtTime(near * 0.1 * rush * rush, t, 0.15);
    this.windTone.frequency.setTargetAtTime(320 + 620 * rush, t, 0.2);
    if (load > 0.5 && r > 0.35) this.held = Math.min(1, this.held + 1.8 * dt);
    else if (load < 0.26 && this.held > 0.25 && t > this.quiet) {
      const h = this.held * r;
      if (blow) this.chirp(h);
      else if (turbo) {
        this.burst("bandpass", 2600, 1e3, 0.9, 0, 0.3, 0.16 * turbo * h * near);
        if (turbo > 0.9) this.chirp(h * 0.5);
      }
      if (V.pop) this.crackle(V.pop * h);
      this.held = 0;
      this.quiet = t + 1.1;
    } else if (load < 0.1) this.held = 0;
  }
  /** A quick gear change: a clipped pop from the pipe. */
  shift(hard = 1) {
    this.burst("lowpass", 1500, 240, 0.9, 0.012, 0.075, 0.26 * hard * this.near);
    this.burst("bandpass", 2600, 900, 1.4, 0, 0.035, 0.1 * hard * this.near);
  }
  crackle(k) {
    let at = 0.1;
    for (let i = 0, n = 2 + Math.round(6 * k * Math.random() + 2 * k); i < n; i++) {
      const v2 = (0.1 + 0.22 * Math.random()) * k * this.near;
      this.burst("lowpass", 1700 + 900 * Math.random(), 260, 0.8, at, 0.05, v2);
      this.burst("bandpass", 3e3, 1300, 1, at, 0.018, v2 * 0.5);
      at += 0.035 + Math.random() * 0.11;
    }
  }
  chirp(k) {
    let at = 0;
    for (let i = 0; i < 7; i++) {
      const v2 = 0.15 * k * this.near * (1 - i * 0.115);
      this.burst("bandpass", 3100 - i * 210, 1700 - i * 130, 3.2, at, 0.042, v2);
      at += 0.046 + i * 55e-4;
    }
  }
  burst(type, f0, f1, q, at, len, vol) {
    const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 6e-3);
    g.gain.exponentialRampToValueAtTime(6e-4, t + len);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.8);
    s.stop(t + len + 0.02);
  }
  /** The engine is switched off and runs down. */
  stop() {
    const t = this.c.currentTime;
    for (const g of [this.vol, this.whineVol, this.rushVol, this.windVol, this.tyreVol, this.gritVol, this.skidVol]) {
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0, t, 0.1);
    }
    for (const q of this.loops) {
      q.s.playbackRate.cancelScheduledValues(t);
      q.s.playbackRate.setTargetAtTime(0.35, t, 0.16);
      q.s.stop(t + 0.9);
    }
    for (const o of this.whine) {
      o.frequency.cancelScheduledValues(t);
      o.frequency.setTargetAtTime(300, t, 0.2);
      o.stop(t + 0.9);
    }
    this.rush.stop(t + 0.9);
    this.wind.stop(t + 0.9);
    this.tyre.stop(t + 0.9);
    this.grit.stop(t + 0.9);
    this.skid.stop(t + 0.9);
  }
};

// src/reference/bikeModel.ts
var NOISE = `float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;
var VERT = `attribute vec4 aCol,aMeta; uniform mat4 uBones[5]; varying vec3 vN,vW; varying vec4 vCol; flat varying float vFx; varying vec2 vUv;
  void main(){ mat4 B=uBones[int(aMeta.x+.5)]; vec4 w=B*vec4(position,1.); vN=mat3(B)*normal; vW=w.xyz; vCol=aCol; vFx=aMeta.y; vUv=vec2(0.);
    #ifdef DECAL
      vUv=uv;
    #endif
    gl_Position=projectionMatrix*viewMatrix*w; }`;
var FRAG = `varying vec3 vN,vW; varying vec4 vCol; flat varying float vFx; varying vec2 vUv; uniform vec3 uKey,uKeyCol,uShadeCol; uniform float uGlow; uniform sampler2D uAtlas; ${NOISE}
  void main(){ vec3 N=normalize(vN), c=vCol.rgb; float glow=vCol.a;
    #ifdef DECAL
      vec4 t=texture2D(uAtlas,vUv); if(t.a<.35) discard; c*=t.rgb;
    #endif
    if(vFx>14.5){ vec3 r=reflect(normalize(vW-cameraPosition),N); float h=r.y+.10*sin(r.x*3.+r.z*2.);   // lacquer: hard bands of sky
      c=mix(c,c*1.55+vec3(.10,.12,.16),smoothstep(.16,.19,h)*(1.-smoothstep(.50,.53,h))); c=mix(c,vec3(.93,.95,.98),smoothstep(.60,.62,h)*(1.-smoothstep(.68,.70,h))*.50); c*=mix(.80,1.,smoothstep(-.30,-.26,h)); }
    vec3 L=mix(uShadeCol,uKeyCol,smoothstep(.01,.05,dot(N,uKey)))*(.92+.10*N.y); c*=.955+.09*vn(vW.xz*.9+vW.y*1.3); c=mix(c*min(L,vec3(1.16)),c*uGlow,glow);
    gl_FragColor=vec4(c*(1.+(hash(floor(gl_FragCoord.xy))-.5)*.045),1.); }`;
var HULL = `attribute vec4 aMeta; uniform mat4 uBones[5]; uniform vec2 uRes; uniform float uInkPx;
  void main(){ mat4 B=uBones[int(aMeta.x+.5)]; vec3 w=(B*vec4(position,1.)).xyz, n=normalize(mat3(B)*normal); float s=length(B[0].xyz), px=2./(projectionMatrix[1][1]*uRes.y)*(projectionMatrix[3][3]>.5?1.:distance(cameraPosition,w));
    w+=n*clamp(px*uInkPx,.002*s,.030*s); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
var EDGE = `attribute vec3 aA,aB; attribute vec4 aMeta; uniform mat4 uBones[5]; uniform vec2 uRes; uniform float uInkPx;
  void main(){ mat4 M=uBones[int(aMeta.x+.5)]; float s=length(M[0].xyz); vec3 a=(M*vec4(aA,1.)).xyz, b=(M*vec4(aB,1.)).xyz; a+=normalize(cameraPosition-a)*.006*s; b+=normalize(cameraPosition-b)*.006*s;
    vec4 va=viewMatrix*vec4(a,1.), vb=viewMatrix*vec4(b,1.); if(va.z>-.05||vb.z>-.05){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec4 ca=projectionMatrix*va, cb=projectionMatrix*vb, c=mix(ca,cb,position.x); vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.);
    c.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.5)*uInkPx*(aMeta.z>.5?.62:1.)*2./uRes*c.w; gl_Position=c; }`;
var INK = "uniform vec3 uInk; void main(){ gl_FragColor=vec4(uInk,1.); }";
function stickers(name, plate2, accent, dark) {
  const e = document.createElement("canvas");
  e.width = 512;
  e.height = 256;
  const c = e.getContext("2d"), font = '"Nunito Variable","Nunito","Segoe UI",system-ui,sans-serif', uv = (x, y, w, h) => [x / 512, 1 - (y + h) / 256, (x + w) / 512, 1 - y / 256];
  const word2 = (s, x, y, size, col, max) => {
    c.font = `900 ${size}px ${font}`;
    c.fillStyle = col;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(s, x, y, max);
  }, card = (x, y, w, h, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(x, y, w, h, 8);
    c.fill();
  };
  card(4, 4, 240, 80, "#f6e7bf");
  word2(plate2, 124, 46, 50, "#2a1a14", 220);
  c.save();
  c.transform(1, 0, -0.22, 1, 30, 0);
  word2(name, 376, 46, 66, dark ? "#e9edf2" : "#2a1a14", 220);
  c.restore();
  card(4, 100, 256, 128, "#14161f");
  c.strokeStyle = accent;
  c.lineWidth = 14;
  c.beginPath();
  c.arc(76, 180, 48, Math.PI, Math.PI * 1.75);
  c.stroke();
  word2("N", 76, 184, 48, "#e9ffd0", 60);
  word2("000", 184, 160, 52, "#fff", 110);
  word2("BOOST", 184, 204, 24, accent, 110);
  const map = new THREE5.CanvasTexture(e);
  map.anisotropy = 8;
  return { map, uv: { plate: uv(4, 4, 240, 80), name: uv(262, 8, 240, 76), dash: uv(4, 100, 256, 128) } };
}
var BikeModel = class {
  group = new THREE5.Group();
  pose = { speed: 0, steer: 0, lean: 0, stand: 1 };
  uniforms;
  bones = Array.from({ length: 5 }, () => new THREE5.Matrix4());
  local = Array.from({ length: 5 }, () => new THREE5.Matrix4());
  spin = 0;
  frame;
  own = [];
  constructor(o = {}, design) {
    this.frame = design?.frame ?? SUPER;
    const colours = { paint: o.paint ?? BIKE_COLOURS.paint, accent: o.accent ?? BIKE_COLOURS.accent }, art = stickers(o.name ?? "ABRASH", o.plate ?? "ABR 130", colours.accent, parseInt(colours.paint.slice(3, 5), 16) < 150), b = new MeshBatch(() => [0, 0, 0, 0]);
    {
      const on = (part, fn) => b.withBone(part, () => fn(b));
      if (design) design.build(on);
      else buildSuperbike(on, art.uv, colours);
    }
    const v3 = (h) => new THREE5.Vector3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
    const U = this.uniforms = {
      uBones: { value: this.bones },
      uRes: { value: new THREE5.Vector2(1, 1) },
      uInkPx: { value: o.ink ?? 1.5 },
      uInk: { value: v3("#2a1a14") },
      uAtlas: { value: art.map },
      uGlow: { value: 1 },
      /** towards the sun */
      uKey: { value: new THREE5.Vector3(0.55, 0.72, 0.42).normalize() },
      uKeyCol: { value: new THREE5.Vector3(1.1, 1.02, 0.88) },
      uShadeCol: { value: new THREE5.Vector3(0.62, 0.6, 0.78) }
    };
    const size = new THREE5.Vector2(), add = (g, vertexShader, fragmentShader, side, defines = {}) => {
      const m = new THREE5.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines }), x = new THREE5.Mesh(g, m);
      x.frustumCulled = false;
      this.own.push(g, m);
      this.group.add(x);
      return x;
    };
    const all = [add(MeshBatch.geometry(b.fill), VERT, FRAG, THREE5.DoubleSide), add(MeshBatch.geometry(b.hull), HULL, INK, THREE5.BackSide), add(b.edgeGeometry(), EDGE, INK, THREE5.DoubleSide), add(MeshBatch.geometry(b.decals), VERT, FRAG, THREE5.DoubleSide, { DECAL: "" })];
    this.own.push(art.map);
    for (const m of all) m.onBeforeRender = (r) => {
      const t = r.getRenderTarget();
      if (t) U.uRes.value.set(t.width, t.height);
      else U.uRes.value.copy(r.getDrawingBufferSize(size));
      this.local.forEach((l, i) => this.bones[i].multiplyMatrices(this.group.matrixWorld, l));
    };
    this.update(0);
  }
  /** Call once a frame, after changing `pose`. */
  update(dt) {
    const { pose: p, local: L } = this, { front: F7, rear: R3, stem: STEM2, rake: RAKE2, stand: STAND2 } = this.frame, T = (x, y, z) => new THREE5.Matrix4().makeTranslation(x, y, z), about = (v2, m) => T(v2.x, v2.y, v2.z).multiply(m).multiply(T(-v2.x, -v2.y, -v2.z));
    this.spin = (this.spin + p.speed * dt / F7.r) % (Math.PI * 200);
    L[PART.BODY].makeRotationZ(p.lean);
    L[PART.BARS].copy(L[0]).multiply(about(STEM2, new THREE5.Matrix4().makeRotationAxis(RAKE2, p.steer)));
    L[PART.FRONT].copy(L[1]).multiply(about(new THREE5.Vector3(0, F7.r, F7.z), new THREE5.Matrix4().makeRotationX(this.spin)));
    L[PART.REAR].copy(L[0]).multiply(about(new THREE5.Vector3(0, R3.r, R3.z), new THREE5.Matrix4().makeRotationX(this.spin * F7.r / R3.r)));
    L[PART.STAND].copy(L[0]).multiply(about(STAND2, new THREE5.Matrix4().makeRotationX((1 - p.stand) * 1.45)));
  }
  dispose() {
    for (const d of this.own) d.dispose();
    this.group.removeFromParent();
  }
};

// src/world/bikes/design.ts
var both = (f) => {
  f(1);
  f(-1);
};

// src/world/bikes/gs.ts
var F = frameOf({ slant: 0.48, front: { z: 0.8, r: 0.335 }, rear: { z: -0.72, r: 0.325 }, stand: [0.15, 0.3, -0.06], saddle: { y: 0.835, z: -0.23 }, grip: { x: 0.385, y: 1.15, z: 0.235 }, peg: { x: 0.225, y: 0.39, z: -0.17 }, pillion: { y: 0.915, z: -0.56 }, lean: 0.16, hang: 0.12 });
var W = "#f1eee7";
var B = "#2456b8";
var R = "#d3352c";
var RIM = "#d9a032";
var SMOKE = "#34333d";
var SILVER2 = "#bfc3cb";
var PIT2 = "#17161d";
var gs = { id: "gs", name: "BMW R 1250 GS", line: "Boxer twin  /  goes anywhere", frame: F, tune: { top: 0.9, push: 0.92, lean: -0.06, quick: 0.92, dirt: 0.65 }, voice: VOICES.gs, build(on) {
  const white = shine(W), smoke = hull(SMOKE), silver = shine(SILVER2), black = hull(BLACK), rims = { rim: RIM, kind: "wire", n: 32, spoke: "#c3c7cf" };
  on(PART.FRONT, (b) => {
    wheel(b, F.front, 0.06, { ...rims, tyre: 0.078 });
    both((s) => brake(b, F.front, s * 0.066, 0.155));
    across(b, -0.05, 0.05, F.front.r, F.front.z, 0.036, hull(DARK), 0.036, 12);
  });
  on(PART.REAR, (b) => {
    wheel(b, F.rear, 0.085, { ...rims, tyre: 0.092 });
    brake(b, F.rear, -0.08, 0.125);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.27, 0.28, 0.42, 0, 0.265, 0.06, 0.06, hull("#4b4a55"));
    across(b, -0.06, 0.06, 0.36, 0.285, 0.105, hull("#3b3a45"), 0.105, 20);
    both((s) => {
      b.at(s * 0.13, 0.445, 0.14, 0, () => {
        b.cyl(0.082, 0.082, 0.12, 0, 0, 0, hull("#3b3a45"), 16);
        for (let i = 0; i < 5; i++) b.cyl(0.098, 0.098, 8e-3, 0, 0.012 + i * 0.022, 0, bare("#8b91a0"), 16);
      }, 0, -s * Math.PI / 2 + s * 0.05);
      b.loft([[0.245, 0.545, 0.345, 0.235, 0.05], [0.29, 0.56, 0.335, 0.25, 0.038], [0.34, 0.54, 0.35, 0.225, 0.05], [0.375, 0.5, 0.385, 0.19, 0.085]].map(([x, t2, l, z1, z0]) => [[s * x, t2, z0 + 0.01], [s * x, t2 - 0.012, (z0 + z1) / 2 + 0.02], [s * x, (t2 + l) / 2 + 0.01, z1], [s * x, l + 0.015, z1 - 0.03], [s * x, l, (z0 + z1) / 2], [s * x, l + 0.025, z0]]), smoke);
      b.loft([[0.352, 0.505, 0.375], [0.384, 0.478, 0.4]].map(([x, t2, l]) => [[s * x, t2, 0.11], [s * x, t2 - 0.02, 0.18], [s * x, l + 0.03, 0.2], [s * x, l, 0.15], [s * x, l + 0.025, 0.1]]), silver);
      b.bar([[s * 0.387, 0.47, 0.125], [s * 0.388, 0.425, 0.175]], 45e-4, bare(B), 4);
      b.bar([[s * 0.1, 0.64, 0.3], [s * 0.3, 0.585, 0.31], [s * 0.41, 0.5, 0.25], [s * 0.42, 0.39, 0.17], [s * 0.395, 0.33, 0.04], [s * 0.22, 0.3, -0.05], [s * 0.13, 0.28, -0.07]], 0.0155, hull("#aeb3bd"), 8, 30);
      b.bar([[s * 0.405, 0.41, 0.215], [s * 0.3, 0.27, 0.29], [s * 0.12, 0.21, 0.25]], 0.0145, hull("#aeb3bd"), 8);
      b.bar([[s * 0.32, 0.38, 0.225], [s * 0.24, 0.27, 0.29], [s * 0.12, 0.2, 0.18], [s * 0.05, 0.195, -0.02]], 0.022, shine("#b9a79a"), 9);
      b.bar([[s * 0.22, 0.56, 0.1], [s * 0.16, 0.64, 0.04], [s * 0.09, 0.66, -0.06]], 0.03, hull("#3b3a45"), 9);
    });
    b.loft([[0.38, 0.335, 0.11], [0.27, 0.205, 0.15], [0.05, 0.175, 0.15], [-0.12, 0.185, 0.13]].map(([z, y, w]) => [[-w, y + 0.03, z], [-w * 0.7, y, z], [w * 0.7, y, z], [w, y + 0.03, z], [w * 0.7, y + 0.035, z], [-w * 0.7, y + 0.035, z]]), silver);
    b.box(0.24, 0.16, 0.04, 0, 0.58, 0.37, { c: "#3a3945", ink: "thin" });
    both((s) => {
      b.bar([[s * 0.06, 0.92, 0.44], [s * 0.135, 0.76, 0.22], [s * 0.155, 0.64, 0.08], [s * 0.165, 0.44, -0.16]], 0.021, silver, 8);
      b.bar([[s * 0.155, 0.66, 0.08], [s * 0.16, 0.665, -0.14], [s * 0.165, 0.46, -0.18]], 0.018, silver, 8);
      b.bar([[s * 0.165, 0.47, -0.19], [s * 0.15, 0.68, -0.4], [s * 0.115, 0.86, -0.76]], 0.016, black, 7);
      b.bar([[s * 0.14, 0.74, -0.1], [s * 0.12, 0.835, -0.62], [s * 0.11, 0.88, -0.9]], 0.015, black, 7);
      b.bar([[s * 0.175, 0.38, -0.24], [s * 0.185, 0.56, -0.44], [s * 0.178, 0.6, -0.52], [s * 0.175, 0.4, -0.36]], 0.012, silver, 7);
      b.rbox(0.03, 0.15, 0.1, s * 0.168, 0.36, -0.18, 0.014, black);
    });
    pegs(b, F, [0.165, 0.42, -0.18], "#8d929c");
    b.bar([[0.08, 0.43, -0.2], [0.125, 0.395, -0.42], [0.125, F.rear.r, F.rear.z]], 0.05, silver, 12);
    across(b, 0.075, 0.17, F.rear.r, F.rear.z, 0.092, silver, 0.072, 20);
    across(b, 0.17, 0.176, F.rear.r, F.rear.z, 0.046, hull(DARK), 0.042, 14);
    b.bar([[0.14, 0.48, -0.26], [0.155, 0.42, -0.66]], 0.014, black, 6);
    shock(b, [0, 0.76, -0.24], [0.03, 0.44, -0.36], 0.038, "#e8e2d4");
    b.bar([[-0.05, 0.195, -0.02], [-0.1, 0.22, -0.16], [-0.165, 0.32, -0.32], [-0.185, 0.4, -0.46]], 0.033, shine("#b9a79a"), 11);
    {
      const f = (t2) => [-0.19 - 0.03 * t2, 0.405 + 0.235 * t2, -0.455 - 0.43 * t2], box = (t2, w, h) => {
        const [x, y, z] = f(t2), c = 0.878, d = 0.479;
        return [[-1, 0.45], [-0.55, 1], [0.55, 1], [1, 0.45], [1, -0.55], [0.45, -1], [-0.45, -1], [-1, -0.55]].map(([a, e]) => [x + a * w, y + e * h * c, z + e * h * d]);
      };
      b.loft([box(0, 0.036, 0.036), box(0.1, 0.058, 0.066), box(0.72, 0.066, 0.078)], silver);
      b.loft([box(0.72, 0.067, 0.079), box(0.96, 0.064, 0.072), box(1.02, 0.05, 0.054)], hull("#4b4a55"));
      b.loft([box(1.02, 0.032, 0.036), box(1.03, 0.032, 0.036)], bare(PIT2));
      b.loft([box(0.3, 0.06, 0), box(0.66, 0.068, 0)].map((r, i) => r.slice(0, 4).map((p, j) => [p[0] - 0.012, p[1] + (j < 2 ? 0.03 : -0.03) + i * 2e-3, p[2]])), smoke);
    }
    const t = (z, top, w, bot) => [z, [[0, top], [w * 0.5, top - 6e-3], [w * 0.9, top - 0.045], [w, top - 0.12], [w * 0.86, bot + 0.02], [w * 0.55, bot], [0, bot]]];
    const tank = new Form([t(0.48, 0.99, 0.11, 0.83), t(0.36, 1.062, 0.188, 0.76), t(0.2, 1.094, 0.218, 0.71), t(0.04, 1.052, 0.2, 0.69), t(-0.07, 0.95, 0.136, 0.7), t(-0.15, 0.865, 0.092, 0.74)], 3, 3).draw(b, white);
    mark(b, tank, "t", [[0, 0.4], [0.07, 0.38], [0.1, 0.25], [0.135, 0.13], [0.15, 0.03], [0.11, -0.04], [0.07, -0.11], [0, -0.13]], B, { ...shine(B), ink: "none", line: false, lift: 4e-3 });
    line(b, tank, "s", [[0.42, 1], [0.28, 1.048], [0.16, 1.035], [0.06, 0.99]], R, 8e-3, { round: true });
    word(b, tank, "R1250", 0.215, 1, 0.03, R, { slant: 0.35, weight: 0.14 });
    word(b, tank, "GS", 0.06, 0.895, 0.105, "#aeb3bd", { slant: 0.3, weight: 0.12 });
    b.at(0, 1.092, 0.2, 0, () => b.cyl(0.036, 0.034, 0.012, 0, 0, 0, hull(DARK), 14));
    const beak = new Form([[1.06, [[0, 0.792], [0.016, 0.79], [0.024, 0.783], [0.018, 0.776], [0, 0.775]]], [0.98, [[0, 0.846], [0.06, 0.84], [0.082, 0.822], [0.06, 0.808], [0, 0.806]]], [0.84, [[0, 0.912], [0.085, 0.904], [0.116, 0.876], [0.085, 0.852], [0, 0.848]]], [0.68, [[0, 0.965], [0.105, 0.956], [0.148, 0.915], [0.11, 0.88], [0, 0.872]]], [0.54, [[0, 0.995], [0.125, 0.99], [0.186, 0.94], [0.15, 0.88], [0, 0.868]]], [0.42, [[0, 1], [0.13, 1.01], [0.2, 0.955], [0.17, 0.88], [0, 0.86]]]]).draw(b, white);
    line(b, beak, "s", [[0.98, 0.828], [0.84, 0.884], [0.68, 0.925], [0.54, 0.95]], B, 9e-3, { round: true });
    line(b, beak, "s", [[0.9, 0.872], [0.74, 0.925], [0.6, 0.958]], R, 6e-3, { round: true });
    b.loft([[1.105, 0.752, 0.01], [1, 0.795, 0.07], [0.85, 0.842, 0.1], [0.7, 0.868, 0.125]].map(([z, y, w]) => [[-w, y, z], [0, y + 6e-3, z], [w, y, z], [w * 0.9, y - 0.014, z], [-w * 0.9, y - 0.014, z]]), black);
    const sh = new Sheet(spread([[0.64, [[0.92, 0.15], [0.76, 0.165]]], [0.44, [[0.97, 0.196], [0.84, 0.236], [0.66, 0.212], [0.44, 0.17]]], [0.18, [[0.92, 0.214], [0.78, 0.222], [0.62, 0.185]]]]));
    sh.draw(b, [[0.6, 0.88], [0.48, 0.95], [0.38, 0.945], [0.25, 0.86], [0.16, 0.74], [0.2, 0.64], [0.3, 0.64], [0.42, 0.74], [0.56, 0.79]], smoke, { thick: 0.03 });
    sh.draw(b, [[0.62, 0.8], [0.56, 0.785], [0.42, 0.735], [0.345, 0.66], [0.325, 0.47], [0.37, 0.425], [0.5, 0.6], [0.63, 0.72]], silver, { thick: 0.025 });
    mark(b, sh, "s", [[0.56, 0.865], [0.47, 0.88], [0.44, 0.83], [0.53, 0.8]], PIT2, {});
    for (const [z, y] of [[0.56, 0.75], [0.4, 0.69], [0.38, 0.5]]) mark(b, sh, "s", [[z - 6e-3, y - 6e-3], [z + 6e-3, y - 6e-3], [z + 6e-3, y + 6e-3], [z - 6e-3, y + 6e-3]], DARK, { line: false });
    {
      const c = [0.335, 0.835], disc = (r, a0 = 0, a1 = 6.2832, n = 20) => Array.from({ length: n }, (_, i) => {
        const a = a0 + (a1 - a0) * i / (a1 - a0 > 6 ? n : n - 1);
        return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
      });
      mark(b, sh, "s", disc(0.036), "#1d1c24", { lift: 6e-3 });
      mark(b, sh, "s", disc(0.026), W, { line: false, lift: 8e-3 });
      for (const a of [0, Math.PI]) mark(b, sh, "s", [c, ...disc(0.025, a, a + Math.PI / 2, 7)], "#3a86d8", { line: false, lift: 0.01 });
    }
    body(b, [[0.74, [[0, 1.05], [0.07, 1.04], [0.112, 0.985], [0.1, 0.92], [0, 0.91]]], [0.66, [[0, 1.1], [0.09, 1.085], [0.14, 1], [0.12, 0.9], [0, 0.89]]], [0.52, [[0, 1.11], [0.095, 1.095], [0.15, 1.01], [0.13, 0.9], [0, 0.89]]]], black);
    lamp(b, 0.046, 0.985, 0.738, 0.05, SMOKE, 0.04);
    lamp(b, -0.056, 0.988, 0.738, 0.038, SMOKE, 0.03);
    for (const [x, y, r] of [[0.046, 0.985, 0.057], [-0.056, 0.988, 0.045]]) b.bar(Array.from({ length: 13 }, (_, i) => {
      const a = i / 12 * 6.2832;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r, 0.764];
    }), 45e-4, bare("#fff8e8", { glow: 0.9 }), 5, 24);
    b.loft([[1.05, 0.7, 0.105], [1.15, 0.665, 0.135], [1.27, 0.6, 0.13], [1.345, 0.55, 0.08]].map(([y, z, w]) => [[-w, y, z - 0.05], [-w * 0.6, y, z - 8e-3], [0, y, z], [w * 0.6, y, z - 8e-3], [w, y, z - 0.05], [w * 0.6, y, z - 0.02], [0, y, z - 0.012], [-w * 0.6, y, z - 0.02]]), shine("#a9bcc6"));
    both((s) => {
      b.bar([[s * 0.09, 1, 0.6], [s * 0.125, 1.14, 0.585]], 8e-3, black, 5);
      across(b, s * 0.165, s * 0.185, 0.8, 0.64, 0.03, hull(SMOKE), 0.026, 12);
      b.at(s * 0.175, 0.79, 0.7, 0, () => {
        b.lathe([[0.034, -0.04], [0.036, 0], [0.03, 0.012], [0, 0.016]], 0, 0, 0, hull(DARK), 14);
        b.lathe([[0.028, 0.014], [0, 0.02]], 0, 0, 0, bare("#fff6e0", { glow: 0.35 }), 12);
      }, Math.PI / 2);
      b.ball(0.03, 0.018, 0.03, s * 0.24, 1, 0.5, hull(AMBER, { glow: 0.3 }), 0, 7);
      b.bar([[s * 0.13, 0.99, 0.5], [s * 0.23, 1, 0.5]], 8e-3, black, 5);
    });
    const seat = body(b, [[-0.06, [[0, 0.885], [0.05, 0.88], [0.082, 0.85], [0.07, 0.79], [0, 0.78]]], [-0.18, [[0, 0.845], [0.12, 0.843], [0.152, 0.815], [0.13, 0.765], [0, 0.755]]], [-0.33, [[0, 0.85], [0.13, 0.852], [0.16, 0.82], [0.136, 0.775], [0, 0.765]]], [-0.42, [[0, 0.905], [0.112, 0.9], [0.14, 0.855], [0.12, 0.8], [0, 0.79]]], [-0.56, [[0, 0.918], [0.12, 0.912], [0.142, 0.882], [0.12, 0.84], [0, 0.83]]], [-0.72, [[0, 0.918], [0.085, 0.912], [0.105, 0.888], [0.09, 0.86], [0, 0.855]]]], hull("#2b2a33", { top: "#3b3a45" }));
    line(b, seat, "s", [[-0.15, 0.8], [-0.33, 0.805], [-0.43, 0.845], [-0.7, 0.88]], "#55535f", 3e-3, { round: true });
    new Sheet(() => 0.14).draw(b, [[0.06, 0.74], [-0.04, 0.64], [-0.16, 0.64], [-0.26, 0.74], [-0.12, 0.78]], smoke, { thick: 0.03 });
    new Sheet(spread([[-0.4, [[0.88, 0.135], [0.76, 0.145]]], [-0.9, [[0.92, 0.085], [0.84, 0.095]]]])).draw(b, [[-0.4, 0.815], [-0.47, 0.76], [-0.56, 0.78], [-0.88, 0.89], [-0.89, 0.925], [-0.64, 0.87]], silver, { thick: 0.022 });
    both((s) => b.bar([[s * 0.115, 0.905, -0.48], [s * 0.125, 0.95, -0.62], [s * 0.115, 0.955, -0.9], [0, 0.955, -0.955]], 0.0125, black, 7));
    for (const z of [-0.72, -0.8, -0.88]) b.bar([[-0.115, 0.95, z], [0.115, 0.95, z]], 8e-3, black, 5);
    b.rbox(0.13, 0.045, 0.05, 0, 0.87, -0.93, 0.012, hull(TAIL, { glow: 0.55 }));
    b.bar([[0, 0.87, -0.88], [0, 0.74, -1.02], [0, 0.68, -1.09]], 0.016, black, 7);
    both((s) => {
      b.bar([[0, 0.76, -1], [s * 0.12, 0.76, -1.01]], 8e-3, black, 5);
      b.ball(0.024, 0.016, 0.026, s * 0.135, 0.76, -1.01, hull(AMBER, { glow: 0.3 }), 0, 7);
    });
    plate(b, 0.69, -1.095, -0.28, 0.2, 0.13);
    guard(b, F.rear, 1.15, 2.75, 0.088, 0.032, black, { deep: 0.03, n: 12 });
  });
  on(PART.BARS, (b) => {
    const r = F.front.r, z = F.front.z;
    fork(b, F, 0.108, 0.99, { high: SMOKE, low: "#d9a441", at: 0.6, thick: 0.031 });
    both((s) => {
      b.rbox(0.04, 0.135, 0.048, s * 0.108, r - 0.02, z - 0.026, 0.016, silver);
      b.rbox(0.038, 0.06, 0.11, s * 0.104, r + 0.045, z - 0.15, 0.018, shine("#d9a441"));
      b.rbox(6e-3, 0.05, 0.02, s * 0.136, 0.54, forkAt(F, 0.55) + 5e-3, 3e-3, bare(AMBER, { glow: 0.25 }));
    });
    guard(b, F.front, 0.62, 2.62, 0.082, 0.03, black, { deep: 0.06, taper: 0.35, n: 13 });
    bars(b, F, [[0.05, 1, forkAt(F, 1)], [0.1, 1.1, 0.42], [0.24, 1.15, 0.3]], { c: "#8d929c", mirror: BLACK, guard: W, lift: 0.19 });
    b.rbox(0.16, 0.1, 0.02, 0, 1.06, 0.455, 0.01, black);
  });
  on(PART.STAND, (b) => prop(b, F));
} };

// src/world/bikes/ktm.ts
var F2 = frameOf({ slant: 0.48, front: { z: 0.8, r: 0.35 }, rear: { z: -0.69, r: 0.34 }, stand: [0.12, 0.36, -0.1], saddle: { y: 0.915, z: -0.18 }, grip: { x: 0.375, y: 1.205, z: 0.285 }, peg: { x: 0.205, y: 0.42, z: -0.16 }, pillion: { y: 0.955, z: -0.5 }, lean: 0.22, hang: -0.55 });
var O = "#f26a1b";
var W2 = "#f7f4ee";
var ALU = "#b9bec8";
var PIT3 = "#17161d";
var ktm = { id: "ktm", name: "KTM 450 SX-F", line: "Motocross  /  one cylinder, 63 hp", frame: F2, tune: { top: 0.78, push: 1.05, lean: -0.02, quick: 1.35, dirt: 0.92 }, voice: VOICES.ktm, build(on) {
  const orange = shine(O), white = shine(W2), black = hull(BLACK), alu = shine(ALU), rims = { rim: "#23222b", kind: "wire", n: 36, spoke: "#3a3943", knob: true };
  on(PART.FRONT, (b) => {
    wheel(b, F2.front, 0.044, { ...rims, tyre: 0.072 });
    brake(b, F2.front, 0.052, 0.125, ALU);
    across(b, -0.045, 0.045, F2.front.r, F2.front.z, 0.03, alu, 0.03, 12);
  });
  on(PART.REAR, (b) => {
    wheel(b, F2.rear, 0.06, { ...rims, tyre: 0.092 });
    across(b, 0.066, 0.074, F2.rear.r, F2.rear.z, 0.11, hull("#8d929c"), 0.11, 24);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      across(b, 0.074, 0.0745, F2.rear.r + Math.sin(a) * 0.072, F2.rear.z + Math.cos(a) * 0.072, 0.02, bare(PIT3), 0.02, 8);
    }
    brake(b, F2.rear, -0.058, 0.105, ALU);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.2, 0.22, 0.36, 0, 0.29, 5e-3, 0.05, hull("#8b8f9b"));
    b.rbox(0.15, 0.17, 0.16, 0, 0.47, -0.1, 0.04, hull("#7d818d"));
    across(b, -0.095, -0.13, 0.455, 0.025, 0.085, hull("#9ba0ab"), 0.078, 22);
    across(b, -0.13, -0.134, 0.455, 0.025, 0.06, bare("#c3c7cf"), 0.058, 20);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.898;
      b.ball(5e-3, 8e-3, 8e-3, -0.128, 0.455 + Math.sin(a) * 0.072, 0.025 + Math.cos(a) * 0.072, bare(DARK), 0, 4);
    }
    across(b, 0.095, 0.118, 0.4, 0.03, 0.07, hull("#9ba0ab"), 0.06, 18);
    barrel(b, 0, 0.46, 0.075, 0.1, 0.175, 0.195, 0.18, { fin: "#aab0bc", core: "#6d7280", head: "#8b8f9b", n: 6 });
    b.rbox(0.15, 0.05, 0.165, 0, 0.69, 0.1, 0.018, black);
    for (const s of [1, -1]) b.ball(0.014, 0.01, 0.01, s * 0.07, 0.7, 0.105, bare(O), 0, 5);
    b.loft([[0.33, 0.32, 0.055], [0.22, 0.235, 0.09], [0, 0.205, 0.1], [-0.16, 0.225, 0.095]].map(([z, y, w]) => [[-w, y + 0.05, z], [-w * 0.7, y, z], [w * 0.7, y, z], [w, y + 0.05, z], [w * 0.6, y + 0.03, z], [-w * 0.6, y + 0.03, z]]), black);
    both((s) => {
      b.bar([[s * 0.04, 0.96, 0.42], [s * 0.085, 0.84, 0.16], [s * 0.105, 0.62, -0.15], [s * 0.095, 0.36, -0.21], [s * 0.08, 0.245, -0.12], [s * 0.07, 0.245, 0.15], [s * 0.06, 0.33, 0.235], [s * 0.045, 0.56, 0.3], [s * 0.035, 0.84, 0.4]], 0.018, hull("#34333d"), 8);
      b.bar([[s * 0.1, 0.74, -0.05], [s * 0.075, 0.875, -0.55]], 0.013, hull("#8d929c"), 6);
      b.bar([[s * 0.1, 0.58, -0.17], [s * 0.07, 0.84, -0.5]], 0.011, hull("#8d929c"), 6);
      b.loft([[-0.15, 0.475, 0.375], [-0.32, 0.44, 0.365], [-0.55, 0.385, 0.33], [-0.7, 0.368, 0.315]].map(([z, a, c]) => [[s * 0.08, a, z], [s * 0.112, a - 8e-3, z], [s * 0.112, c + 6e-3, z], [s * 0.08, c, z]]), alu);
      b.rbox(0.014, 0.065, 0.1, s * 0.1, F2.rear.r - 0.032, F2.rear.z + 0.01, 6e-3, orange);
      b.ball(8e-3, 0.02, 0.02, s * 0.11, F2.rear.r, F2.rear.z, bare("#e3e7ec"), 0, 8);
    });
    pegs(b, F2, [0.1, 0.4, -0.16], "#8d929c");
    shock(b, [0, 0.8, -0.16], [0, 0.42, -0.26], 0.038, W2, "#d9a441");
    for (const y of [0.105, -0.105]) b.bar([[0.072, 0.41 + y * 0.5, -0.18], [0.072, F2.rear.r + y, F2.rear.z]], 65e-4, bare("#a8894a"), 4);
    b.bar([[0, 0.64, 0.17], [-0.03, 0.625, 0.245], [-0.075, 0.56, 0.285], [-0.12, 0.52, 0.23], [-0.13, 0.56, 0.12], [-0.125, 0.6, 0], [-0.125, 0.62, -0.16], [-0.13, 0.6, -0.3]], 0.0215, shine("#b3a89f"), 10, 40);
    {
      const f = (t) => [-0.132 - 8e-3 * t, 0.59 + 0.27 * t, -0.3 - 0.41 * t], ring = (t, r) => {
        const [x, y, z] = f(t);
        return Array.from({ length: 12 }, (_, i) => {
          const a = i / 12 * 6.2832;
          return [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.84, z + Math.sin(a) * r * 0.55];
        });
      };
      b.loft([ring(0, 0.034), ring(0.14, 0.056), ring(0.84, 0.062), ring(1, 0.04)], shine("#c3c7cf"));
      b.loft([ring(1, 0.026), ring(1.012, 0.026)], bare(PIT3));
    }
    both((s) => {
      b.rbox(0.05, 0.24, 0.11, s * 0.115, 0.58, 0.345, 0.012, hull("#5a5f6d"));
      const L = new Sheet(() => 0.165);
      L.draw(b, [[0.445, 0.79], [0.42, 0.58], [0.37, 0.57], [0.33, 0.68], [0.235, 0.76], [0.3, 0.79]], black, { thick: 0.04, only: s });
      for (let i = 0; i < 4; i++) line(b, L, "s", [[0.425 - i * 8e-3, 0.74 - i * 0.042], [0.345 - i * 0.012, 0.725 - i * 0.036]], "#4b4a57", 4e-3, { only: s });
      word(b, L, "KTM", 0.345, 0.752, 0.034, W2, { only: s, weight: 0.15 });
    });
    body(b, [[0.4, [[0, 0.985], [0.04, 0.98], [0.058, 0.945], [0.05, 0.87], [0, 0.86]]], [0.29, [[0, 1.005], [0.065, 1], [0.095, 0.95], [0.09, 0.83], [0, 0.82]]], [0.14, [[0, 0.98], [0.075, 0.975], [0.108, 0.93], [0.1, 0.81], [0, 0.8]]], [0, [[0, 0.93], [0.07, 0.925], [0.095, 0.89], [0.085, 0.81], [0, 0.8]]]], hull("#3a3943"));
    b.cyl(0.034, 0.03, 0.045, 0, 1, 0.225, black, 14);
    const sh = new Sheet(spread([[0.5, [[0.98, 0.105], [0.8, 0.135]]], [0.34, [[0.98, 0.12], [0.86, 0.188], [0.74, 0.18]]], [0.1, [[0.95, 0.105], [0.84, 0.142], [0.72, 0.128]]], [-0.2, [[0.92, 0.1], [0.82, 0.112]]]]));
    sh.draw(b, [[0.29, 0.975], [0.4, 0.9], [0.5, 0.795], [0.4, 0.785], [0.2, 0.757], [0.09, 0.742], [-0.06, 0.8], [-0.19, 0.84], [-0.06, 0.905], [0.12, 0.94]], white, { thick: 0.018 });
    for (const q of [[[0.3, 0.962], [0.4, 0.89], [0.36, 0.868], [0.23, 0.94]], [[0.49, 0.8], [0.43, 0.858], [0.33, 0.815], [0.37, 0.792]], [[0.18, 0.93], [0.29, 0.86], [0.235, 0.842], [0.1, 0.915]], [[0.06, 0.895], [0.19, 0.824], [0.12, 0.808], [-0.03, 0.88]], [[0.1, 0.795], [0.2, 0.79], [0.17, 0.764], [0.08, 0.77]]]) mark(b, sh, "s", q, O, { line: false });
    word(b, sh, "450", 0.25, 0.905, 0.034, DARK, { tilt: -0.3, weight: 0.15 });
    const seat = body(b, [[0.17, [[0, 1], [0.032, 0.995], [0.048, 0.97], [0.04, 0.94], [0, 0.935]]], [0.04, [[0, 0.945], [0.066, 0.94], [0.084, 0.91], [0.07, 0.875], [0, 0.87]]], [-0.14, [[0, 0.925], [0.09, 0.92], [0.106, 0.888], [0.08, 0.855], [0, 0.85]]], [-0.38, [[0, 0.94], [0.092, 0.935], [0.106, 0.905], [0.08, 0.872], [0, 0.87]]], [-0.62, [[0, 0.962], [0.066, 0.957], [0.078, 0.942], [0.06, 0.925], [0, 0.92]]]], hull("#2b2a33", { top: "#3b3a45" }));
    line(b, seat, "s", [[0.04, 0.905], [-0.14, 0.88], [-0.38, 0.896], [-0.6, 0.935]], O, 4e-3, { round: true });
    const sp = new Sheet(spread([[-0.1, [[0.9, 0.112], [0.6, 0.112]]], [-0.35, [[0.93, 0.108], [0.78, 0.15], [0.6, 0.142]]], [-0.6, [[0.96, 0.08], [0.84, 0.112], [0.74, 0.112]]]]));
    sp.draw(b, [[-0.09, 0.845], [-0.15, 0.8], [-0.12, 0.72], [-0.165, 0.595], [-0.21, 0.59], [-0.37, 0.7], [-0.54, 0.82], [-0.56, 0.905], [-0.38, 0.88]], white, { thick: 0.018 });
    mark(b, sp, "s", [[-0.11, 0.838], [-0.3, 0.852], [-0.47, 0.892], [-0.55, 0.9], [-0.44, 0.868], [-0.3, 0.83], [-0.16, 0.812]], O, { line: false });
    word(b, sp, "45", -0.34, 0.77, 0.075, DARK, { weight: 0.15, slant: 0.1 });
    b.ball(4e-3, 9e-3, 9e-3, 0.15, 0.72, -0.2, bare(DARK), 0, 5);
    b.ball(4e-3, 9e-3, 9e-3, -0.15, 0.72, -0.2, bare(DARK), 0, 5);
    b.loft([[-0.42, 0.925, 0.098, 0.03], [-0.58, 0.962, 0.098, 0.028], [-0.76, 0.985, 0.086, 0.022], [-0.95, 0.992, 0.058, 0.012]].map(([z, y, w, d]) => [[-w, y - d, z], [-w * 0.85, y - 4e-3, z], [0, y + 4e-3, z], [w * 0.85, y - 4e-3, z], [w, y - d, z], [w * 0.8, y - 0.016, z], [0, y - 0.01, z], [-w * 0.8, y - 0.016, z]]), orange);
  });
  on(PART.BARS, (b) => {
    const Z = (y) => forkAt(F2, y);
    fork(b, F2, 0.098, 1.085, { high: "#aeb3bd", low: "#d9dde4", at: 0.66, thick: 0.03 });
    both((s) => {
      b.loft([[0.7, 0.028, 0.04], [0.56, 0.04, 0.046], [0.4, 0.038, 0.044], [0.32, 0.026, 0.036]].map(([y, w, d]) => [[s * 0.098 - w, y, Z(y) - 8e-3], [s * 0.098 - w * 0.7, y, Z(y) + d * 0.7], [s * 0.098, y, Z(y) + d], [s * 0.098 + w * 0.7, y, Z(y) + d * 0.7], [s * 0.098 + w, y, Z(y) - 8e-3]]), orange);
      b.at(s * 0.13, 0.84, Z(0.84) + 2e-3, 0, () => b.rbox(6e-3, 0.17, 0.034, 0, -0.085, 0, 2e-3, hull("#2b2a33")), -0.45);
    });
    for (const y of [1.07, 0.86]) b.at(0, y, Z(y), 0, () => b.rbox(0.25, 0.03, 0.085, 0, -0.015, 0, 0.012, orange), 0.44);
    b.rbox(0.03, 0.085, 0.055, 0.088, F2.front.r + 0.03, Z(F2.front.r) - 0.115, 0.012, black);
    b.loft([[0.44, 0.93, 0.06, 0.05], [0.56, 0.962, 0.086, 0.042], [0.72, 0.962, 0.096, 0.036], [0.88, 0.915, 0.086, 0.03], [1, 0.85, 0.05, 0.014]].map(([z, y, w, d]) => [[-w, y - d, z], [-w * 0.8, y - 6e-3, z], [0, y + 8e-3, z], [w * 0.8, y - 6e-3, z], [w, y - d, z], [w * 0.74, y - 0.02, z], [0, y - 8e-3, z], [-w * 0.74, y - 0.02, z]]), orange);
    b.at(0, 1.065, Z(1.065) + 0.078, 0, () => {
      b.extrude([[-0.06, -0.125], [0.06, -0.125], [0.098, -0.06], [0.12, 0.04], [0.096, 0.125], [-0.096, 0.125], [-0.12, 0.04], [-0.098, -0.06]], 0.02, 0, 0, 0, white);
      b.extrude([[-0.09, 0.09], [0.09, 0.09], [0.096, 0.125], [-0.096, 0.125]], 4e-3, 0, 0, 0.013, bare(O));
      const d = { ...bare(DARK) };
      for (const q of [[[-0.018, -0.075], [-0.018, 0.06], [-0.066, -0.03], [0, -0.03]], [[0.07, 0.06], [0.022, 0.06], [0.022, 0], [0.055, 2e-3], [0.068, -0.03], [0.055, -0.07], [0.02, -0.072]]]) for (let i = 0; i < q.length - 1; i++) b.bar([[q[i][0], q[i][1], 0.013], [q[i + 1][0], q[i + 1][1], 0.013]], 0.01, d, 5);
    }, -0.38);
    bars(b, F2, [[0.035, 1.11, Z(1.08)], [0.1, 1.16, 0.42], [0.22, 1.205, 0.345]], { c: "#4a4954", guard: O, r: 0.0145 });
    b.rbox(0.2, 0.05, 0.05, 0, 1.14, 0.4, 0.02, orange);
    b.bar([[-0.14, 1.168, 0.4], [0.14, 1.168, 0.4]], 0.01, black, 6);
  });
  on(PART.STAND, (b) => prop(b, F2, "#8d929c"));
} };

// src/world/bikes/panigale.ts
var F3 = frameOf({ slant: 0.45, front: { z: 0.72, r: 0.3 }, rear: { z: -0.73, r: 0.33 }, stand: [0.12, 0.25, -0.1], saddle: { y: 0.825, z: -0.26 }, grip: { x: 0.335, y: 0.895, z: 0.24 }, peg: { x: 0.215, y: 0.39, z: -0.31 }, pillion: { y: 0.955, z: -0.56 }, lean: 0.74, hang: 1 });
var R2 = "#d81f26";
var W3 = "#f6f0e6";
var SILVER3 = "#c3c7cf";
var PIT4 = "#17161d";
var BRONZE = "#8d7a55";
var GLASS = "#a9bcc6";
var panigale = { id: "panigale", name: "Ducati Panigale V4", line: "V4 superbike  /  214 hp", frame: F3, tune: { top: 1.12, push: 1.12, lean: 0.05, quick: 1.15, dirt: 0 }, voice: VOICES.panigale, build(on) {
  const red = shine(R2), black = hull(BLACK), rims = { rim: "#26252e", kind: "cast", n: 5, spoke: "#2f2e38" };
  on(PART.FRONT, (b) => {
    wheel(b, F3.front, 0.06, rims);
    both((s) => brake(b, F3.front, s * 0.066, 0.165));
  });
  on(PART.REAR, (b) => {
    wheel(b, F3.rear, 0.1, rims);
    across(b, -0.088, -0.104, F3.rear.r, F3.rear.z, 0.034, hull(SILVER3), 0.03, 8);
    across(b, 0.098, 0.104, F3.rear.r, F3.rear.z, 0.105, hull("#8d929c"), 0.105, 22);
    brake(b, F3.rear, 0.082, 0.11);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.26, 0.24, 0.4, 0, 0.2, 0, 0.045, hull(IRON));
    barrel(b, 0, 0.36, 0.12, 0.75, 0.25, 0.16, 0.16, { fin: "#6d7280", head: "#a5a9b3" });
    barrel(b, 0, 0.42, -0.05, -0.45, 0.25, 0.17, 0.17, { fin: "#6d7280", head: "#b9bdc6" });
    b.box(0.3, 0.36, 0.03, 0, 0.24, 0.375, { c: "#33323c", ink: "thin" });
    for (let i = 0; i < 9; i++) b.box(0.28, 6e-3, 4e-3, 0, 0.27 + i * 0.036, 0.393, bare("#575562"));
    both((s) => {
      across(b, s * 0.165, s * 0.208, 0.385, -0.045, 0.094, hull(BRONZE), 0.084, 20);
      across(b, s * 0.208, s * 0.212, 0.385, -0.045, 0.058, bare("#a59167"), 0.056, 18);
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785;
        b.ball(6e-3, 8e-3, 8e-3, s * 0.207, 0.385 + Math.sin(a) * 0.077, -0.045 + Math.cos(a) * 0.077, bare(PIT4), 0, 4);
      }
    });
    b.bar([[0.05, 0.42, -0.18], [0.125, 0.43, -0.34], [0.15, 0.385, -0.56], [0.14, F3.rear.r, F3.rear.z]], 0.052, shine("#2e2d37"), 9);
    b.bar([[0.1, 0.53, -0.28], [0.148, 0.48, -0.5], [0.142, 0.36, -0.7]], 0.024, shine("#2e2d37"), 6);
    for (const d of [0.11, -0.105]) b.bar([[0.112, 0.4 + d * 0.5, -0.16], [0.114, F3.rear.r + d, F3.rear.z]], 75e-4, bare("#a8894a"), 4);
    shock(b, [0.05, 0.72, -0.28], [0.06, 0.44, -0.33], 0.036, "#e9b92e", "#e9b92e");
    {
      const pot = body(b, [[-0.18, [[-0.06, 0.62], [-0.1, 0.61], [-0.13, 0.58], [-0.1, 0.54], [-0.06, 0.53]]], [-0.26, [[-0.05, 0.7], [-0.13, 0.68], [-0.18, 0.6], [-0.14, 0.51], [-0.05, 0.49]]], [-0.38, [[-0.05, 0.7], [-0.13, 0.68], [-0.19, 0.61], [-0.15, 0.52], [-0.05, 0.5]]], [-0.46, [[-0.07, 0.64], [-0.11, 0.63], [-0.14, 0.59], [-0.11, 0.55], [-0.07, 0.54]]]].map(([z, p]) => [z, p.map((q, i) => i && i < 4 ? [-q[0], q[1]] : [0, q[1]])]), hull("#2a2932"));
      void pot;
    }
    const pan = new Sheet(spread([[-0.44, [[0.36, 0.135], [0.2, 0.12]]], [-0.2, [[0.36, 0.175], [0.16, 0.13]]], [0.14, [[0.3, 0.17], [0.14, 0.1]]]]));
    pan.draw(b, [[-0.3, 0.345], [-0.15, 0.325], [-0.07, 0.225], [0.1, 0.145], [-0.1, 0.14], [-0.3, 0.18], [-0.445, 0.255], [-0.42, 0.315]], shine(SILVER3), { thick: 0.05 });
    line(b, pan, "s", [[-0.14, 0.31], [-0.4, 0.25]], null);
    both((s) => b.at(s * 0.105, 0.262, -0.438, 0, () => {
      b.rbox(0.06, 0.07, 0.03, 0, -0.035, 0, 0.018, hull("#8f8b9c"));
      b.rbox(0.044, 0.05, 0.01, 0, -0.025, -0.014, 0.014, bare(PIT4));
    }, 0.25));
    b.loft([[0.13, 0.225, 0.1], [-0.16, 0.2, 0.12], [-0.42, 0.285, 0.09]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - 0.05, z], [-w, y - 0.05, z]]), hull("#77737f"));
    const side = new Sheet(spread([[0.7, [[0.8, 0.196], [0.7, 0.17], [0.6, 0.125]]], [0.42, [[0.82, 0.205], [0.66, 0.236], [0.5, 0.232], [0.3, 0.208], [0.14, 0.11]]], [0.1, [[0.76, 0.18], [0.6, 0.216], [0.4, 0.206], [0.25, 0.172], [0.14, 0.085]]], [-0.1, [[0.72, 0.15], [0.55, 0.188], [0.3, 0.172], [0.16, 0.095]]]]));
    side.draw(b, [[0.7, 0.74], [0.69, 0.64], [0.56, 0.59], [0.47, 0.545], [0.425, 0.47], [0.415, 0.3], [0.345, 0.14], [0.15, 0.145], [-0.045, 0.16], [-0.1, 0.23], [-0.02, 0.28], [0.055, 0.33], [0.075, 0.42], [0.045, 0.5], [-0.03, 0.54], [-0.06, 0.64], [0.04, 0.705], [0.2, 0.735], [0.4, 0.8], [0.58, 0.81]], red, { thick: 0.03 });
    for (const d of [0, 0.105]) mark(b, side, "s", [[0.4 - d, 0.712 - d * 0.15], [0.345 - d, 0.7 - d * 0.15], [0.335 - d, 0.64 - d * 0.15], [0.38 - d, 0.56 - d * 0.15], [0.415 - d, 0.525 - d * 0.15], [0.395 - d, 0.62 - d * 0.15]], PIT4, { round: true });
    mark(b, side, "s", [[0.16, 0.712], [0.02, 0.682], [-0.035, 0.64], [0.02, 0.64], [0.14, 0.67]], PIT4, {});
    line(b, side, "s", [[0.69, 0.65], [0.52, 0.66], [0.3, 0.5], [0.06, 0.47]], null, 0, { round: true });
    mark(b, side, "s", [[0.4, 0.222], [0.345, 0.145], [0.15, 0.15], [-0.04, 0.165], [-0.07, 0.185], [0.18, 0.19]], W3, { line: false });
    word(b, side, "DUCATI", 0.215, 0.268, 0.056, W3, { weight: 0.13 });
    word(b, side, "V4R", 0.555, 0.7, 0.026, W3);
    b.loft([[0.36, 0.17, 0.1, 0.135], [0.15, 0.145, 0.1, 0.125], [-0.05, 0.165, 0.1, 0.135]].map(([z, y, w, l]) => [[-w, y + 0.04, z], [w, y + 0.04, z], [w * 0.8, l, z], [-w * 0.8, l, z]]), red);
    const nose = new Form([[0.865, [[0, 0.748], [0.02, 0.745], [0.036, 0.733], [0.042, 0.716], [0.034, 0.7], [0.018, 0.691], [0, 0.689]]], [0.825, [[0, 0.8], [0.06, 0.795], [0.1, 0.78], [0.116, 0.752], [0.096, 0.712], [0.05, 0.684], [0, 0.675]]], [0.74, [[0, 0.868], [0.09, 0.862], [0.155, 0.846], [0.182, 0.8], [0.164, 0.735], [0.09, 0.676], [0, 0.656]]], [0.64, [[0, 0.915], [0.1, 0.922], [0.178, 0.906], [0.208, 0.845], [0.19, 0.758], [0.1, 0.672], [0, 0.65]]], [0.52, [[0, 0.92], [0.11, 0.972], [0.182, 0.962], [0.214, 0.884], [0.2, 0.785], [0.11, 0.69], [0, 0.67]]], [0.41, [[0, 0.9], [0.118, 1.02], [0.168, 1.005], [0.2, 0.905], [0.194, 0.805], [0.11, 0.7], [0, 0.68]]]]).draw(b, red, "#1d1c24");
    mark(b, nose, "n", [[0.026, 0.722], [0.062, 0.752], [0.15, 0.822], [0.176, 0.8], [0.16, 0.752], [0.096, 0.708], [0.04, 0.7]], PIT4, {});
    line(b, nose, "n", [[0.03, 0.73], [0.066, 0.76], [0.15, 0.827]], "#fffbe8", 6e-3, { glow: 0.95, lift: 4e-3 });
    for (const d of [0, 0.02]) line(b, nose, "n", [[0.072 + d, 0.79], [0.1 + d, 0.85], [0.108 + d, 0.9]], W3, 32e-4);
    mark(b, nose, "n", [[0, 0.795], [0.014, 0.795], [0.014, 0.742], [0, 0.742]], PIT4, {});
    const glass = new Form([[0.752, [[0, 0.868], [0.05, 0.864], [0.078, 0.854], [0.05, 0.848], [0, 0.846]]], [0.68, [[0, 0.982], [0.072, 0.966], [0.122, 0.905], [0.08, 0.885], [0, 0.88]]], [0.6, [[0, 1.066], [0.084, 1.044], [0.142, 0.95], [0.09, 0.915], [0, 0.905]]], [0.505, [[0, 1.128], [0.086, 1.1], [0.146, 0.985], [0.09, 0.945], [0, 0.935]]]]).draw(b, shine(GLASS), "#2c2b36");
    line(b, glass, "s", [[0.505, 1.12], [0.505, 0.99]], BLACK, 6e-3);
    mark(b, glass, "n", [[0, 0.945], [0.06, 0.935], [0.07, 0.9], [0.04, 0.88], [0, 0.876]], "#4c5563", { line: false });
    both((s) => b.loft([[0.19, 0.77, 0.8, 0.6], [0.262, 0.752, 0.782, 0.615], [0.292, 0.722, 0.762, 0.63], [0.3, 0.655, 0.738, 0.645]].map(([x, y, z0, z1]) => [[s * x, y + 6e-3, z0], [s * x, y + 0.013, (z0 + z1) / 2], [s * x, y + 4e-3, z1], [s * x, y - 7e-3, z1], [s * x, y - 6e-3, z0]]), shine(CARBON)));
    const t = (z, top, w, bot) => [z, [[0, top], [w * 0.55, top - 8e-3], [w * 0.92, top - 0.05], [w, top - 0.125], [w * 0.82, bot + 0.03], [w * 0.6, bot], [0, bot]]];
    const tank = new Form([t(0.39, 0.915, 0.11, 0.73), t(0.3, 0.99, 0.176, 0.71), t(0.16, 1.018, 0.204, 0.7), t(0.02, 1, 0.196, 0.69), t(-0.08, 0.93, 0.142, 0.7), t(-0.17, 0.84, 0.088, 0.73)]).draw(b, red);
    mark(b, tank, "t", [[0, 0.25], [0.09, 0.235], [0.13, 0.14], [0.172, 0.06], [0.15, -0.03], [0.105, -0.09], [0.06, -0.16], [0, -0.165]], SILVER3, { ...shine(SILVER3), ink: "none", lift: 4e-3 });
    word(b, tank, "DUCATI", 0.115, 0.942, 0.03, DARK);
    b.at(0, 1.022, 0.2, 0, () => b.cyl(0.036, 0.034, 0.012, 0, 0, 0, hull(STEEL), 14), 0.02);
    mark(b, tank, "s", [[0.34, 0.8], [0.2, 0.79], [0.05, 0.775], [-0.06, 0.785], [0.02, 0.745], [0.2, 0.745], [0.34, 0.76]], PIT4, {});
    new Sheet(spread([[0.05, [[0.76, 0.135], [0.6, 0.15]]], [-0.4, [[0.84, 0.095], [0.66, 0.105]]]])).draw(b, [[0.02, 0.76], [-0.02, 0.66], [-0.18, 0.6], [-0.25, 0.64], [-0.42, 0.79], [-0.44, 0.845], [-0.28, 0.795], [-0.12, 0.79]], black, { thick: 0.03 });
    both((s) => {
      b.bar([[s * 0.125, 0.59, -0.14], [s * 0.118, 0.7, -0.02]], 0.017, hull("#b9bdc6"), 6);
      b.loft([[-0.16, 0.46, 0.4], [-0.25, 0.44, 0.36], [-0.36, 0.455, 0.41]].map(([z, a, c]) => [[s * 0.175, a, z], [s * 0.19, (a + c) / 2, z], [s * 0.175, c, z], [s * 0.158, c, z], [s * 0.158, a, z]]), shine(SILVER3));
      b.bar([[s * 0.165, 0.54, -0.16], [s * 0.175, 0.44, -0.24]], 0.013, hull(SILVER3), 6);
      b.bar([[s * 0.178, 0.4, -0.33], [s * 0.17, 0.385, -0.16]], 8e-3, hull(SILVER3), 5);
    });
    pegs(b, F3, [0.165, 0.43, -0.26], "#b9bdc6");
    body(b, [[-0.1, [[0, 0.838], [0.06, 0.834], [0.085, 0.81], [0.06, 0.775], [0, 0.77]]], [-0.24, [[0, 0.825], [0.105, 0.82], [0.134, 0.79], [0.095, 0.755], [0, 0.75]]], [-0.38, [[0, 0.838], [0.108, 0.834], [0.136, 0.8], [0.095, 0.76], [0, 0.755]]], [-0.47, [[0, 0.905], [0.082, 0.898], [0.105, 0.85], [0.08, 0.8], [0, 0.79]]]], hull("#2b2a33", { top: "#3b3a45" }));
    const u = (z, top, w, bot, cut = 0) => [z, [[0, top], [w * 0.55, top - 3e-3], [w * 0.93, top - 0.018], [w, top - (top - bot) * 0.45], [w * 0.74, bot + 0.012, cut], [w * 0.5, bot, cut], [0, bot, cut]]];
    const tail = new Form([u(-0.3, 0.79, 0.12, 0.71), u(-0.44, 0.872, 0.14, 0.77), u(-0.6, 0.962, 0.146, 0.846), u(-0.74, 1.028, 0.138, 0.912), u(-0.85, 1.066, 0.122, 0.965, 0.055)]).draw(b, red, "#1b1a22");
    mark(b, tail, "t", [[0, -0.47], [0.082, -0.48], [0.088, -0.62], [0.05, -0.72], [0, -0.73]], "#2b2a33", { lift: 7e-3 });
    for (const d of [0, 0.014]) line(b, tail, "s", [[-0.5, 0.89 + d], [-0.66, 0.97 + d], [-0.835, 1.03 + d]], W3, 3e-3);
    b.bar([[0, 0.975, -0.802], [0.06, 0.977, -0.805], [0.098, 0.992, -0.822], [0.108, 1.02, -0.842], [0.088, 1.048, -0.857], [0, 1.054, -0.86], [-0.088, 1.048, -0.857], [-0.108, 1.02, -0.842], [-0.098, 0.992, -0.822], [-0.06, 0.977, -0.805], [0, 0.975, -0.802]], 85e-4, bare(TAIL, { glow: 0.9 }), 5, 30);
    b.rbox(0.07, 0.1, 0.05, 0, 0.945, -0.815, 0.014, black);
    b.bar([[0, 0.93, -0.78], [0, 0.84, -0.9], [0, 0.76, -1]], 0.016, black, 6);
    both((s) => b.bar([[0, 0.8, -0.95], [s * 0.11, 0.8, -0.96]], 0.01, hull("#ff9a3c", { glow: 0.2 }), 5));
    plate(b, 0.705, -1.02, -0.3);
    guard(b, F3.rear, 1.15, 2.05, 0.078, 0.022, hull(CARBON), { n: 7, deep: 0.03 });
    for (const z of [-0.6]) b.bar([[0.12, 0.5, z], [0.05, 0.665, z + 0.02]], 0.012, black, 5);
  });
  on(PART.BARS, (b) => {
    fork(b, F3, 0.104, 0.905, { high: GOLD, at: 0.5, flip: false, thick: 0.03 });
    both((s) => {
      const r = F3.front.r, z = F3.front.z;
      b.rbox(0.04, 0.13, 0.05, s * 0.104, r - 0.02, z - 0.03, 0.016, shine(SILVER3));
      b.rbox(0.038, 0.06, 0.115, s * 0.1, r + 0.05, z - 0.155, 0.018, shine("#c9a24a"));
      b.ball(6e-3, 0.022, 0.022, s * 0.128, r + 0.17, z - 0.075, bare("#ff9a3c", { glow: 0.25 }), 0, 8);
    });
    bars(b, F3, [[0.104, 0.89, 0.41], [0.17, 0.893, 0.345]], { c: "#3a3943" });
    both((s) => {
      b.cyl(0.02, 0.02, 0.035, s * 0.13, 0.925, 0.4, hull("#8fd0c8"), 9);
      b.bar([[s * 0.13, 0.925, 0.4], [s * 0.19, 0.902, 0.33]], 8e-3, black, 5);
    });
    b.rbox(0.15, 0.02, 0.1, 0, 0.905, 0.415, 0.01, hull(SILVER3));
    guard(b, F3.front, 0.8, 2.35, 0.078, 0.018, hull(CARBON), { taper: 0.35, deep: 0.075, n: 10 });
  });
  on(PART.STAND, (b) => prop(b, F3));
} };

// src/world/bikes/softail.ts
var F4 = frameOf({ slant: 0.62, front: { z: 0.93, r: 0.33 }, rear: { z: -0.7, r: 0.32 }, stand: [0.14, 0.24, 0.02], saddle: { y: 0.675, z: -0.3 }, grip: { x: 0.375, y: 1.015, z: 0.15 }, peg: { x: 0.27, y: 0.27, z: 0.22 }, pillion: { y: 0.8, z: -0.6 }, lean: 0.08, hang: 0.08 });
var C = "#b01c30";
var O2 = "#e9a23c";
var PIT5 = "#17161d";
var softail = { id: "cruiser", name: "Harley-Davidson Softail", line: "V-twin cruiser  /  1,868 cc", frame: F4, tune: { top: 0.84, push: 0.85, lean: -0.2, quick: 0.72, dirt: 0.1 }, voice: VOICES.cruiser, build(on) {
  const paint = shine(C), chrome = shine(CHROME), black = hull(BLACK), fins = { fin: "#aab0bc", core: "#2c2b34", head: "#d5d9e0", n: 12, round: true };
  on(PART.FRONT, (b) => {
    wheel(b, F4.front, 0.068, { rim: CHROME, kind: "wire", n: 40, white: true, tyre: 0.105 });
    brake(b, F4.front, 0.062, 0.145);
    across(b, -0.055, 0.055, F4.front.r, F4.front.z, 0.05, chrome, 0.05, 14);
  });
  on(PART.REAR, (b) => {
    wheel(b, F4.rear, 0.08, { rim: CHROME, kind: "wire", n: 40, white: true, tyre: 0.11 });
    across(b, 0.084, 0.096, F4.rear.r, F4.rear.z, 0.135, hull("#d8dbe2"), 0.135, 24);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      across(b, 0.096, 0.0965, F4.rear.r + Math.sin(a) * 0.09, F4.rear.z + Math.cos(a) * 0.09, 0.022, bare(PIT5), 0.022, 8);
    }
    brake(b, F4.rear, -0.075, 0.125);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.25, 0.2, 0.42, 0, 0.215, 0.06, 0.06, hull("#8b8f9b"));
    for (const t2 of [0.39, -0.39]) {
      barrel(b, 0, 0.385, 0.07 + t2 * 0.1, t2, 0.185, 0.185, 0.2, fins);
      b.at(0, 0.385, 0.07 + t2 * 0.1, 0, () => {
        b.rbox(0.215, 0.07, 0.225, 0, 0.27, 0, 0.03, chrome);
        b.rbox(0.15, 0.03, 0.16, 0, 0.335, 0, 0.014, chrome);
        for (const s of [1, -1]) for (const z of [-0.05, 0.05]) b.ball(0.01, 0.01, 0.01, s * 0.108, 0.305, z, bare("#8b91a0"), 0, 5);
      }, t2);
    }
    for (const t2 of [0.2, -0.2, 0.48, -0.48]) b.bar([[-0.085, 0.33, 0.08 + t2 * 0.25], [-0.1, 0.6, 0.08 + t2 * 0.72]], 0.0105, chrome, 7);
    across(b, -0.125, -0.155, 0.325, 0.075, 0.078, chrome, 0.066, 20);
    across(b, -0.155, -0.158, 0.325, 0.075, 0.048, bare("#2c2b34"), 0.048, 16);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      b.ball(4e-3, 7e-3, 7e-3, -0.157, 0.325 + Math.sin(a) * 0.058, 0.075 + Math.cos(a) * 0.058, bare(DARK), 0, 4);
    }
    pod(b, [[-0.1, 0.41, 0.12, 0.24], [-0.24, 0.41, 0.13, 0.24], [-0.36, 0.38, 0.1, 0.25]], chrome);
    for (let i = 0; i < 6; i++) b.box(6e-3, 0.01, 0.15, -0.131, 0.275 + i * 0.018, -0.24, bare("#6d7280"));
    {
      const f = new Form([[0.24, [[0.1, 0.345], [0.135, 0.34], [0.155, 0.295], [0.135, 0.245], [0.1, 0.24]]], [0.13, [[0.1, 0.385], [0.145, 0.378], [0.172, 0.305], [0.145, 0.222], [0.1, 0.215]]], [-0.04, [[0.1, 0.375], [0.145, 0.368], [0.17, 0.305], [0.145, 0.232], [0.1, 0.225]]], [-0.2, [[0.1, 0.41], [0.145, 0.402], [0.174, 0.305], [0.145, 0.202], [0.1, 0.195]]], [-0.32, [[0.1, 0.365], [0.135, 0.36], [0.155, 0.3], [0.135, 0.245], [0.1, 0.24]]]], 3, 1);
      b.loft(f.P.map((r) => r.slice(0, 5)), chrome);
      across(b, 0.16, 0.182, 0.305, -0.19, 0.074, chrome, 0.068, 22);
      across(b, 0.182, 0.185, 0.305, -0.19, 0.05, bare("#aeb3bd"), 0.05, 18);
      across(b, 0.16, 0.176, 0.3, 0.135, 0.04, chrome, 0.034, 14);
    }
    across(b, -0.07, -0.15, 0.545, 0.085, 0.07, black, 0.07, 16);
    across(b, -0.145, -0.178, 0.545, 0.085, 0.104, chrome, 0.092, 26);
    across(b, -0.178, -0.184, 0.545, 0.085, 0.066, bare(O2), 0.062, 20);
    across(b, -0.184, -0.187, 0.545, 0.085, 0.044, bare(C), 0.044, 16);
    b.bar([[-0.1, 0.585, 0.235], [-0.165, 0.56, 0.315], [-0.195, 0.44, 0.29], [-0.195, 0.32, 0.18], [-0.195, 0.245, 0.06], [-0.195, 0.225, -0.1]], 0.027, chrome, 11);
    b.bar([[-0.1, 0.58, -0.145], [-0.18, 0.53, -0.165], [-0.2, 0.43, -0.2], [-0.2, 0.345, -0.29], [-0.2, 0.318, -0.42]], 0.027, chrome, 11);
    for (const [y, z0, z1, h] of [[0.222, -0.08, -0.56, 0.01], [0.312, -0.4, -0.98, 0.016]]) {
      b.bar([[-0.197, y, z0], [-0.197, y + 2e-3, z0 - 0.09]], 0.036, chrome, 12);
      b.bar([[-0.197, y + 2e-3, z0 - 0.08], [-0.197, y + h, z1]], 0.044, chrome, 14);
      b.bar([[-0.197, y + h - 1e-3, z1 + 0.02], [-0.197, y + h, z1 - 4e-3]], 0.031, bare(PIT5), 12);
    }
    both((s) => {
      b.bar([[s * 0.045, 0.8, 0.56], [s * 0.11, 0.5, 0.5], [s * 0.13, 0.22, 0.38], [s * 0.13, 0.17, 0], [s * 0.12, 0.26, -0.32], [s * 0.11, 0.34, -0.45]], 0.02, black, 8);
      b.bar([[s * 0.11, 0.33, -0.36], [s * 0.13, 0.32, -0.7]], 0.024, black, 8);
      b.bar([[s * 0.06, 0.7, 0.1], [s * 0.09, 0.62, -0.38], [s * 0.125, 0.4, -0.62]], 0.019, black, 8);
      b.rbox(0.125, 0.024, 0.3, s * F4.peg.x, F4.peg.y - 0.034, F4.peg.z + 0.02, 0.011, chrome);
      for (const x of [-0.035, 0, 0.035]) b.box(0.012, 6e-3, 0.25, s * F4.peg.x + x, F4.peg.y - 0.01, F4.peg.z + 0.02, bare(DARK));
      b.bar([[s * 0.13, 0.23, 0.16], [s * 0.22, 0.235, 0.2]], 0.016, black, 6);
      b.bar([[s * 0.13, 0.2, 0.36], [s * 0.25, 0.25, 0.4], [s * 0.3, 0.285, 0.36]], 0.01, chrome, 6);
      b.rbox(0.03, 0.17, 0.16, s * 0.118, 0.415, -0.335, 0.025, chrome);
    });
    b.bar([[0, 0.84, 0.56], [0, 0.75, 0.2], [0, 0.64, -0.25]], 0.025, black, 8);
    b.rbox(0.17, 0.045, 0.2, 0, 0.145, 0.28, 0.02, black);
    both((s) => b.bar([[s * 0.12, 0.3, 0.385], [s * 0.09, 0.44, 0.435]], 0.018, chrome, 7));
    const t = (z, top, w, bot) => [z, [[0, top], [w * 0.5, top - 6e-3], [w * 0.9, top - 0.045], [w, top - (top - bot) * 0.52], [w * 0.82, bot + 0.02], [w * 0.45, bot], [0, bot + 0.01]]];
    const tank = new Form([t(0.445, 0.775, 0.07, 0.69), t(0.4, 0.838, 0.128, 0.655), t(0.3, 0.872, 0.165, 0.635), t(0.17, 0.872, 0.172, 0.63), t(0.04, 0.835, 0.15, 0.628), t(-0.08, 0.772, 0.102, 0.625), t(-0.17, 0.722, 0.052, 0.64)], 3, 3).draw(b, paint);
    for (const d of [0, 0.011]) line(b, tank, "s", [[0.395, 0.715 + d], [0.3, 0.685 + d], [0.13, 0.68 + d], [-0.09, 0.69 + d]], O2, 22e-4, { round: true });
    mark(b, tank, "s", [[0.29, 0.775], [0.25, 0.8], [0.21, 0.775], [0.12, 0.768], [0.21, 0.752], [0.25, 0.728], [0.29, 0.752], [0.36, 0.76]], O2, { round: false });
    word(b, tank, "HARLEY", 0.245, 0.764, 0.024, "#fff3dc", { slant: 0, weight: 0.13 });
    b.loft([[0.34, 0.872, 0.03], [0.24, 0.892, 0.052], [0.12, 0.886, 0.052], [-0.02, 0.828, 0.034], [-0.11, 0.768, 0.018]].map(([z, y, w]) => [[-w, y - 0.02, z], [-w * 0.8, y, z], [w * 0.8, y, z], [w, y - 0.02, z]]), chrome);
    b.at(0, 0.89, 0.19, 0, () => {
      b.lathe([[0.06, 0], [0.06, 0.016], [0.05, 0.022]], 0, 0, 0, chrome, 22);
      b.lathe([[0.05, 0.018], [0, 0.02]], 0, 0, 0, bare("#f6efe0"), 20);
      b.bar([[0, 0.023, 0], [0.03, 0.023, 0.018]], 3e-3, bare(TAIL), 4);
      for (let i = 0; i < 9; i++) {
        const a = -2.2 + i * 0.55;
        b.ball(3e-3, 2e-3, 3e-3, Math.sin(a) * 0.041, 0.021, Math.cos(a) * 0.041, bare(PIT5), 0, 4);
      }
    }, 0.06);
    both((s) => b.cyl(0.026, 0.024, 0.014, s * 0.095, 0.858, 0.22, chrome, 14));
    const seat = body(b, [[-0.085, [[0, 0.735], [0.05, 0.73], [0.072, 0.705], [0.06, 0.655], [0, 0.65]]], [-0.19, [[0, 0.695], [0.12, 0.695], [0.168, 0.668], [0.145, 0.61], [0, 0.6]]], [-0.32, [[0, 0.68], [0.13, 0.69], [0.185, 0.665], [0.165, 0.6], [0, 0.59]]], [-0.42, [[0, 0.715], [0.125, 0.735], [0.17, 0.7], [0.15, 0.625], [0, 0.61]]], [-0.475, [[0, 0.775], [0.1, 0.775], [0.14, 0.73], [0.12, 0.67], [0, 0.66]]]], hull(LEATHER, { top: "#4a3b41" }));
    body(b, [[-0.465, [[0, 0.775], [0.085, 0.772], [0.105, 0.745], [0.09, 0.72], [0, 0.72]]], [-0.6, [[0, 0.8], [0.112, 0.795], [0.135, 0.765], [0.11, 0.735], [0, 0.73]]], [-0.74, [[0, 0.785], [0.08, 0.78], [0.1, 0.75], [0.08, 0.725], [0, 0.72]]]], hull(LEATHER, { top: "#4a3b41" }));
    both((s) => {
      for (let i = 0; i < 9; i++) {
        const q = seat.hit("s", -0.15 - i * 0.036, 0.64 + Math.abs(i - 4) * 4e-3);
        b.ball(6e-3, 6e-3, 6e-3, s * (q.p[0] + 3e-3), q.p[1], q.p[2], bare("#e3e7ec"), 0, 5);
      }
    });
    guard(b, F4.rear, 0.62, 3.22, 0.124, 0.045, paint, { deep: 0.135, taper: 0.1, n: 20 });
    const R3 = F4.rear.r, Z = F4.rear.z;
    both((s) => {
      b.loft([[-0.34, 0.635, 0.585], [-0.52, 0.645, 0.6], [-0.75, 0.625, 0.585], [-0.93, 0.565, 0.525]].map(([z, a, c]) => [[s * 0.124, a, z], [s * 0.14, (a + c) / 2, z], [s * 0.124, c, z], [s * 0.112, c, z], [s * 0.112, a, z]]), chrome);
      for (const [z, y] of [[-0.42, 0.612], [-0.62, 0.613], [-0.85, 0.565]]) b.ball(6e-3, 0.01, 0.01, s * 0.14, y, z, bare("#8b91a0"), 0, 6);
      b.bar([[s * 0.1, 0.44, -1.045], [s * 0.215, 0.44, -1.04]], 0.011, chrome, 6);
      across(b, s * 0.215, s * 0.215 + 1e-3, 0.44, -1.04, 0.03, chrome, 0.03, 10);
      b.ball(0.036, 0.036, 0.036, s * 0.215, 0.44, -1.045, chrome, 0, 10);
      b.ball(0.028, 0.028, 0.016, s * 0.215, 0.44, -1.078, bare(AMBER, { glow: 0.35 }), 0, 8);
    });
    b.loft([[0.1, -0.395, -0.055], [0, -0.402, -0.055]].flatMap(([x]) => x ? [-0.126, -0.07, 0, 0.07, 0.126].map((q) => {
      const r = R3 + 0.045 + 0.022 * (1 - (q / 0.126) ** 2);
      return [[q, R3 - 0.04, Z - r - 2e-3], [q, R3 - 0.04, Z - r - 0.01], [q, R3 - 0.1, Z - r - 0.02], [q, R3 - 0.1, Z - r - 2e-3]];
    }) : []), chrome);
    b.at(0, 0.52, -1.055, 0, () => {
      b.rbox(0.085, 0.075, 0.09, 0, -0.035, 0, 0.025, chrome);
      b.rbox(0.07, 0.06, 0.02, 0, -0.028, -0.045, 0.012, hull(TAIL, { glow: 0.6 }));
    });
    plate(b, 0.47, -1.11, -0.12, 0.19, 0.1);
    both((s) => b.bar([[s * 0.085, 0.735, -0.56], [s * 0.095, 0.785, -0.62], [s * 0.095, 0.79, -0.8], [s * 0.05, 0.785, -0.9], [0, 0.782, -0.92]], 9e-3, chrome, 6));
    for (const x of [-0.045, 0, 0.045]) b.bar([[x, 0.785, -0.62], [x, 0.792, -0.8], [x, 0.784, -0.91]], 6e-3, chrome, 5);
  });
  on(PART.BARS, (b) => {
    const Z = (y) => forkAt(F4, y), r = F4.front.r;
    fork(b, F4, 0.105, 0.88, { high: CHROME, low: CHROME, at: 0.6, thick: 0.038 });
    both((s) => {
      b.bar([[s * 0.105, 0.63, Z(0.63)], [s * 0.105, 0.33, Z(0.33)]], 0.035, chrome, 12);
      b.bar([[s * 0.105, 0.64, Z(0.64)], [s * 0.105, 0.61, Z(0.61)]], 0.042, chrome, 12);
      across(b, s * 0.09, s * 0.145, r, F4.front.z, 0.026, chrome, 0.02, 10);
    });
    b.rbox(0.034, 0.095, 0.062, 0.095, r + 0.03, Z(r) - 0.13, 0.014, chrome);
    b.at(0, 0.74, Z(0.74) + 0.035, 0, () => b.rbox(0.185, 0.17, 0.02, 0, -0.085, 0, 0.03, chrome), -0.55);
    lamp(b, 0, 0.815, Z(0.815) + 0.135, 0.104, CHROME, 0.145);
    both((s) => {
      lamp(b, s * 0.17, 0.76, Z(0.76) + 0.1, 0.054, CHROME, 0.06);
      b.bar([[s * 0.05, 0.745, Z(0.745) + 0.05], [s * 0.17, 0.735, Z(0.735) + 0.055]], 0.012, chrome, 6);
      b.ball(0.03, 0.03, 0.034, s * 0.225, 0.7, Z(0.7) + 0.07, hull(AMBER, { glow: 0.3 }), 0, 8);
      b.bar([[s * 0.16, 0.735, Z(0.735) + 0.05], [s * 0.225, 0.7, Z(0.7) + 0.06]], 9e-3, chrome, 5);
    });
    guard(b, F4.front, 0.52, 3.5, 0.094, 0.038, paint, { deep: 0.125, taper: 0.12, n: 22 });
    {
      const q = F4.front, e = (a, d, x) => [x, q.r + Math.sin(a) * (q.r + d), q.z + Math.cos(a) * (q.r + d)];
      both((s) => {
        b.bar([0.56, 0.85, 1.15].map((a) => e(a, -0.018, s * 0.096)), 7e-3, chrome, 6);
        b.bar([0.6, 1.2, 1.8, 2.4, 3, 3.4].map((a) => e(a, -0.066, s * 0.095)), 28e-4, bare(O2), 4, 24);
      });
      b.bar([e(0.515, 0.05, -0.055), e(0.505, 0.062, 0), e(0.515, 0.05, 0.055)], 0.017, hull(AMBER, { glow: 0.35 }), 7);
      b.loft([3.36, 3.52].map((a) => [[-0.096, -0.115], [-0.096, 6e-3], [-0.05, 0.03], [0.05, 0.03], [0.096, 6e-3], [0.096, -0.115], [0.088, -0.115], [0.088, 0], [-0.088, 0], [-0.088, -0.115]].map(([x, d]) => e(a, 0.04 + d, x))), chrome);
    }
    bars(b, F4, [[0.045, 0.885, Z(0.88) + 0.01], [0.055, 0.985, Z(0.9) - 0.01], [0.17, 1.045, 0.285], [0.29, 1.035, 0.215]], { c: CHROME, mirror: CHROME, r: 0.016, lift: 0.14 });
    both((s) => b.rbox(0.06, 0.04, 0.055, s * 0.285, 1.025, 0.215, 0.012, chrome));
  });
  on(PART.STAND, (b) => prop(b, F4, CHROME));
} };
var pod = (b, rows, k) => {
  body(b, rows.map(([z, t, w, l]) => [z, [[0, t], [w * 0.7, t - 8e-3], [w, t - (t - l) * 0.35], [w, l + (t - l) * 0.3], [w * 0.7, l], [0, l]]]), k);
};

// src/world/bikes/thruxton.ts
var F5 = frameOf({ slant: 0.46, front: { z: 0.73, r: 0.31 }, rear: { z: -0.69, r: 0.315 }, stand: [0.13, 0.28, -0.06], saddle: { y: 0.785, z: -0.28 }, grip: { x: 0.325, y: 0.925, z: 0.235 }, peg: { x: 0.215, y: 0.37, z: -0.26 }, pillion: { y: 0.885, z: -0.57 }, lean: 0.6, hang: 0.5 });
var G = "#1f5a45";
var BRUSHED = "#b9b4ae";
var SILVER4 = "#c3c7cf";
var PIT6 = "#17161d";
var INK2 = "#26252e";
var thruxton = { id: "thruxton", name: "Triumph Thruxton R", line: "Cafe racer  /  parallel twin", frame: F5, tune: { top: 0.9, push: 0.9, lean: -0.03, quick: 1.05, dirt: 0.05 }, voice: VOICES.thruxton, build(on) {
  const green = shine(G), chrome = shine(CHROME), silver = shine(SILVER4), black = shine(INK2), rims = { rim: "#d5d9e0", kind: "wire", n: 36, spoke: "#8b91a0" };
  on(PART.FRONT, (b) => {
    wheel(b, F5.front, 0.06, { ...rims, tyre: 0.075 });
    both((s) => brake(b, F5.front, s * 0.066, 0.155, SILVER4));
    across(b, -0.05, 0.05, F5.front.r, F5.front.z, 0.036, hull(DARK), 0.036, 12);
  });
  on(PART.REAR, (b) => {
    wheel(b, F5.rear, 0.08, { ...rims, tyre: 0.088 });
    across(b, 0.086, 0.094, F5.rear.r, F5.rear.z, 0.105, hull("#8d929c"), 0.105, 24);
    across(b, 0.094, 0.0945, F5.rear.r, F5.rear.z, 0.06, bare(DARK), 0.06, 18);
    brake(b, F5.rear, -0.074, 0.11, SILVER4);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.24, 0.22, 0.42, 0, 0.215, 0, 0.05, hull(INK2));
    b.rbox(0.2, 0.18, 0.17, 0, 0.43, 0.085, 0.02, hull(INK2));
    for (let i = 0; i < 8; i++) {
      const w = 0.25 + (i > 5 ? 0.01 : 0);
      b.box(w, 7e-3, 0.2, 0, 0.455 + i * 0.0165, 0.085, bare("#4a4954"));
      b.box(w + 2e-3, 25e-4, 0.202, 0, 0.46 + i * 0.0165, 0.085, bare("#aab0bc"));
    }
    b.rbox(0.255, 0.07, 0.195, 0, 0.59, 0.085, 0.022, black);
    both((s) => {
      b.rbox(0.09, 0.05, 0.15, s * 0.07, 0.645, 0.085, 0.02, black);
      b.ball(0.01, 0.01, 0.01, s * 0.13, 0.625, 0.15, bare(SILVER4), 0, 5);
      b.ball(0.01, 0.01, 0.01, s * 0.13, 0.625, 0.02, bare(SILVER4), 0, 5);
    });
    const shield = new Sheet(spread([[0.24, [[0.44, 0.145], [0.34, 0.165], [0.22, 0.13]]], [0.1, [[0.44, 0.155], [0.34, 0.182], [0.22, 0.15]]], [-0.05, [[0.44, 0.145], [0.34, 0.165], [0.22, 0.13]]]]));
    shield.draw(b, [[0.215, 0.43], [0.235, 0.385], [0.2, 0.3], [0.12, 0.215], [0.06, 0.225], [0, 0.31], [-0.03, 0.39], [-0.01, 0.43], [0.1, 0.442]], silver, { thick: 0.05, round: true });
    mark(b, shield, "s", [[0.118, 0.35], [0.065, 0.35], [0.092, 0.3]], PIT6, {});
    both((s) => {
      across(b, s * 0.172, s * 0.19, 0.375, 0.165, 0.034, hull("#a8a39a"), 0.03, 18);
      across(b, s * 0.19, s * 0.191, 0.375, 0.165, 0.022, bare(SILVER4), 0.022, 14);
      for (const [z, y] of [[0.2, 0.422], [0.09, 0.43], [-5e-3, 0.415], [0.045, 0.248], [0.185, 0.3]]) {
        const q = shield.hit("s", z, y);
        b.ball(5e-3, 8e-3, 8e-3, s * (q.p[0] + 3e-3), y, z, bare("#7d8392"), 0, 5);
      }
    });
    const cover = new Sheet(spread([[-0.02, [[0.45, 0.135], [0.38, 0.16], [0.28, 0.135]]], [-0.16, [[0.45, 0.135], [0.38, 0.172], [0.28, 0.145]]], [-0.28, [[0.43, 0.125], [0.38, 0.145], [0.3, 0.125]]]]));
    cover.draw(b, [[-0.05, 0.425], [-0.13, 0.448], [-0.22, 0.43], [-0.275, 0.385], [-0.235, 0.32], [-0.13, 0.3], [-0.065, 0.33]], silver, { thick: 0.05, round: true });
    for (const [z, y] of [[-0.135, 0.395], [-0.165, 0.395], [-0.15, 0.368]]) mark(b, cover, "s", [[z - 0.01, y - 0.01], [z + 0.01, y - 0.01], [z + 0.01, y + 0.01], [z - 0.01, y + 0.01]], PIT6, { round: true });
    both((s) => {
      across(b, s * 0.085, s * 0.145, 0.6, -0.06, 0.042, silver, 0.038, 16);
      across(b, s * 0.145, s * 0.15, 0.6, -0.06, 0.028, bare("#8d929c"), 0.026, 14);
      b.rbox(0.04, 0.085, 0.05, s * 0.13, 0.555, -0.13, 0.014, silver);
      for (const y of [0.59, 0.61, 0.63]) b.box(2e-3, 8e-3, 0.03, s * 0.151, y - 0.015, -0.13, bare(PIT6));
      b.cyl(0.016, 0.016, 0.02, s * 0.115, 0.64, -0.06, hull("#c9a24a"), 10);
    });
    b.rbox(0.19, 0.13, 0.16, 0, 0.535, -0.1, 0.03, hull(INK2));
    b.box(0.24, 0.36, 0.03, 0, 0.3, 0.305, { c: "#33323c", ink: "thin" });
    for (let i = 0; i < 10; i++) b.box(0.22, 6e-3, 4e-3, 0, 0.325 + i * 0.033, 0.323, bare("#575562"));
    both((s) => {
      b.bar([[s * 0.06, 0.585, 0.165], [s * 0.075, 0.588, 0.235], [s * 0.11, 0.56, 0.305], [s * 0.14, 0.47, 0.33], [s * 0.15, 0.34, 0.285], [s * 0.152, 0.24, 0.19], [s * 0.155, 0.2, 0.05], [s * 0.16, 0.2, -0.18]], 0.0255, shine(BRUSHED), 11, 34);
      across(b, s * 0.057, s * 0.063, 0.586, 0.175, 0.038, silver, 0.038, 12);
      const f = (t2) => [s * (0.16 + 0.03 * t2), 0.2 + 0.215 * t2, -0.17 - 0.68 * t2], ring = (t2, r) => {
        const [x, y, z] = f(t2);
        return Array.from({ length: 14 }, (_, i) => {
          const a = i / 14 * 6.2832;
          return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.953, z + Math.sin(a) * r * 0.302];
        });
      };
      b.loft([ring(0, 0.0265), ring(0.14, 0.032), ring(0.34, 0.044), ring(0.88, 0.057), ring(0.93, 0.057), ring(1, 0.046)], shine("#c9c6c1"));
      b.loft([ring(0.3, 0.0435), ring(0.325, 0.0455)], hull("#8d8a86"));
      b.loft([ring(1, 0.032), ring(1.008, 0.032)], bare(PIT6));
    });
    both((s) => {
      b.bar([[s * 0.035, 0.84, 0.46], [s * 0.085, 0.52, 0.355], [s * 0.1, 0.22, 0.26], [s * 0.105, 0.17, 0], [s * 0.11, 0.28, -0.26], [s * 0.11, 0.56, -0.27], [s * 0.1, 0.72, -0.3]], 0.0165, hull(BLACK), 8);
      b.bar([[s * 0.035, 0.82, 0.45], [s * 0.085, 0.72, 0.1], [s * 0.1, 0.715, -0.3], [s * 0.085, 0.755, -0.66]], 0.0165, hull(BLACK), 8);
      b.loft([[-0.24, 0.405, 0.345], [-0.45, 0.375, 0.32], [-0.69, 0.345, 0.29]].map(([z, a, c]) => [[s * 0.1, a, z], [s * 0.128, a - 6e-3, z], [s * 0.128, c + 6e-3, z], [s * 0.1, c, z]]), silver);
      shock(b, [s * 0.128, 0.715, -0.475], [s * 0.144, 0.375, -0.64], 0.028, "#eebb3a", GOLD);
      b.rbox(0.05, 0.06, 0.06, s * 0.128, 0.69, -0.475, 0.014, shine(GOLD));
      b.bar([[s * 0.16, 0.69, -0.45], [s * 0.164, 0.59, -0.5]], 0.017, shine(GOLD), 9);
      b.rbox(0.01, 0.075, 0.105, s * 0.172, 0.355, -0.265, 4e-3, silver);
      for (const [y, z] of [[0.4, -0.235], [0.4, -0.275], [0.37, -0.255]]) b.ball(2e-3, 7e-3, 7e-3, s * 0.178, y, z, bare(PIT6), 0, 5);
    });
    pegs(b, F5, [0.11, 0.38, -0.25]);
    for (const d of [0.095, -0.095]) b.bar([[0.09, 0.335 + d * 0.5, -0.1], [0.09, F5.rear.r + d, F5.rear.z]], 7e-3, bare("#8d929c"), 4);
    const panel = new Sheet(spread([[-0.08, [[0.72, 0.118], [0.6, 0.135], [0.5, 0.115]]], [-0.38, [[0.72, 0.118], [0.6, 0.135], [0.5, 0.115]]]]));
    panel.draw(b, [[-0.09, 0.7], [-0.085, 0.6], [-0.13, 0.51], [-0.33, 0.505], [-0.365, 0.6], [-0.385, 0.7]], black, { thick: 0.03 });
    word(b, panel, "THRUXTON", -0.235, 0.655, 0.024, "#f1e6cc", { slant: 0.15, weight: 0.13 });
    for (const [z, y] of [[-0.285, 0.59], [-0.32, 0.59], [-0.302, 0.56]]) mark(b, panel, "s", [0, 1, 2, 3, 4, 5].map((i) => [z + Math.cos(i * 1.047) * 0.016, y + Math.sin(i * 1.047) * 0.016]), SILVER4, {});
    const t = (z, top, w, bot, knee = 0) => [z, [[0, top], [w * 0.5, top - 6e-3], [w * 0.92, top - 0.048], [w - knee, top - (top - bot) * 0.55], [w * 0.88 - knee, bot + 0.02], [w * 0.55, bot], [0, bot]]];
    const tank = new Form([t(0.44, 0.86, 0.078, 0.755), t(0.395, 0.922, 0.13, 0.73), t(0.3, 0.962, 0.16, 0.72), t(0.18, 0.97, 0.164, 0.72, 8e-3), t(0.06, 0.95, 0.15, 0.718, 0.024), t(-0.06, 0.89, 0.122, 0.715, 0.018), t(-0.13, 0.825, 0.09, 0.72)], 3, 3).draw(b, green);
    word(b, tank, "TRIUMPH", 0.25, 0.85, 0.038, "#f1e6cc", { slant: 0.05, weight: 0.14, lift: 9e-3 });
    line(b, tank, "s", [[0.17, 0.915], [0.165, 0.84], [0.13, 0.755]], null, 0, { round: true });
    line(b, tank, "t", [[0, 0.43], [0, 0.25]], "#f1e6cc", 55e-4);
    line(b, tank, "t", [[0, 0.13], [0, -0.12]], "#f1e6cc", 55e-4);
    b.at(0, 0.966, 0.19, 0, () => {
      b.lathe([[0.04, 0], [0.04, 0.014], [0.03, 0.02], [0, 0.022]], 0, 0, 0, chrome, 18);
    }, 0.02);
    b.loft([[0.43, 0.745], [-0.12, 0.735]].map(([z, y]) => [[-0.08, y, z], [0.08, y, z], [0.08, y - 0.05, z], [-0.08, y - 0.05, z]]), hull(BLACK));
    const seat = body(b, [[-0.095, [[0, 0.805], [0.06, 0.8], [0.086, 0.775], [0.07, 0.735], [0, 0.73]]], [-0.24, [[0, 0.785], [0.11, 0.785], [0.136, 0.755], [0.11, 0.722], [0, 0.715]]], [-0.38, [[0, 0.795], [0.116, 0.797], [0.14, 0.764], [0.112, 0.727], [0, 0.72]]], [-0.475, [[0, 0.862], [0.095, 0.856], [0.125, 0.808], [0.1, 0.745], [0, 0.74]]]], hull("#2f2a30", { top: "#433b42" }));
    line(b, seat, "s", [[-0.11, 0.77], [-0.24, 0.752], [-0.38, 0.76], [-0.46, 0.795]], "#8a5b3a", 3e-3, { round: true });
    const hump = new Form([[-0.44, [[0, 0.85], [0.08, 0.845], [0.118, 0.8], [0.11, 0.735], [0, 0.725]]], [-0.5, [[0, 0.895], [0.088, 0.886], [0.128, 0.825], [0.116, 0.742], [0, 0.73]]], [-0.62, [[0, 0.89], [0.086, 0.88], [0.126, 0.822], [0.11, 0.752], [0, 0.742]]], [-0.74, [[0, 0.85], [0.07, 0.842], [0.102, 0.8], [0.088, 0.758], [0, 0.75]]], [-0.82, [[0, 0.8], [0.035, 0.797], [0.05, 0.784], [0.04, 0.77], [0, 0.766]]]]).draw(b, green);
    line(b, hump, "t", [[0, -0.47], [0, -0.8]], "#f1e6cc", 55e-4);
    line(b, hump, "s", [[-0.46, 0.76], [-0.62, 0.775], [-0.78, 0.778]], "#f1e6cc", 35e-4, { round: true });
    guard(b, F5.rear, 1.1, 2.72, 0.088, 0.055, black, { deep: 0.045, taper: 0.15, n: 13 });
    b.bar([[0, 0.745, -0.76], [0, 0.72, -0.905]], 0.02, hull(BLACK), 7);
    across(b, -0.032, 0.032, 0.742, -0.905, 0.03, hull(TAIL, { glow: 0.55 }), 0.03, 14);
    plate(b, 0.64, -0.975, -0.2, 0.18, 0.1);
    both((s) => {
      b.bar([[s * 0.03, 0.715, -0.87], [s * 0.13, 0.715, -0.88]], 8e-3, hull(BLACK), 5);
      b.ball(0.024, 0.022, 0.03, s * 0.145, 0.715, -0.88, hull(AMBER, { glow: 0.3 }), 0, 8);
    });
  });
  on(PART.BARS, (b) => {
    const Z = (y) => forkAt(F5, y), r = F5.front.r, z = F5.front.z;
    fork(b, F5, 0.102, 0.915, { high: GOLD, low: "#c9ced6", at: 0.52, thick: 0.031 });
    both((s) => {
      b.loft([[0.47, 0.016, 0.03], [0.38, 0.026, 0.045], [0.26, 0.026, 0.046]].map(([y, w, d]) => [[s * 0.102 - w, y, Z(y) + d * 0.7], [s * 0.102 + w, y, Z(y) + d * 0.7], [s * 0.102 + w, y, Z(y) - d * 0.7], [s * 0.102 - w, y, Z(y) - d * 0.7]]), silver);
      b.bar([[s * 0.102, 0.44, Z(0.44)], [s * 0.085, 0.6, Z(0.44) - 0.1]], 0.01, silver, 6);
      b.rbox(0.036, 0.06, 0.115, s * 0.098, r + 0.035, z - 0.15, 0.018, silver);
      b.rbox(3e-3, 0.02, 0.07, s * 0.117, r + 0.057, z - 0.15, 2e-3, bare("#c9281c"));
    });
    lamp(b, 0, 0.805, Z(0.805) + 0.155, 0.092, INK2, 0.12);
    b.at(0, 0.805, Z(0.805) + 0.172, 0, () => b.lathe([[0.088, -6e-3], [0.1, -4e-3], [0.1, 0.01], [0.088, 0.016]], 0, 0, 0, chrome, 26), Math.PI / 2);
    both((s) => {
      b.loft([[0.845, 0], [0.765, 0]].map(([y]) => [[s * 0.118, y, Z(y) + 0.01], [s * 0.128, y, Z(y) + 0.01], [s * 0.104, 0.805 + (y - 0.805) * 0.35, Z(0.805) + 0.14], [s * 0.094, 0.805 + (y - 0.805) * 0.35, Z(0.805) + 0.14]]), silver);
      b.ball(0.024, 0.024, 0.03, s * 0.168, 0.745, Z(0.745) + 0.05, hull(AMBER, { glow: 0.3 }), 0, 8);
      b.bar([[s * 0.11, 0.75, Z(0.75) + 0.01], [s * 0.165, 0.745, Z(0.745) + 0.04]], 8e-3, hull(BLACK), 5);
      b.at(s * 0.052, 0.945, Z(0.9) + 0.06, 0, () => {
        b.lathe([[0, -0.055], [0.036, -0.05], [0.046, -0.01], [0.047, 0.02], [0.042, 0.026]], 0, 0, 0, hull(INK2), 18);
        b.lathe([[0.041, 0.02], [0, 0.022]], 0, 0, 0, bare("#f6efe0"), 16);
        b.bar([[0, 0.025, 0], [0.02, 0.025, -0.02]], 25e-4, bare(TAIL), 4);
      }, -0.75);
    });
    bars(b, F5, [[0.102, 0.905, Z(0.9)], [0.165, 0.918, 0.34]], { c: IRON, r: 0.0135 });
    b.rbox(0.25, 0.024, 0.085, 0, 0.895, Z(0.9) + 0.01, 0.01, silver);
    both((s) => {
      b.bar([[s * 0.388, 0.92, 0.2], [s * 0.415, 0.945, 0.205], [s * 0.435, 0.985, 0.215]], 75e-4, hull(BLACK), 6);
      b.at(s * 0.445, 1.015, 0.215, s * 0.1, () => {
        b.ball(0.052, 0.052, 0.016, 0, 0, 2e-3, hull(INK2), 0, 10);
        b.ball(0.044, 0.044, 6e-3, 0, 0, -0.014, bare("#9fb6c4"), 0, 8);
      });
    });
    guard(b, F5.front, 0.7, 2.4, 0.07, 0.024, black, { deep: 0.045, taper: 0.25, n: 11 });
  });
  on(PART.STAND, (b) => prop(b, F5, STEEL));
} };

// src/world/bikes/vespa.ts
var F6 = frameOf({ slant: 0.44, front: { z: 0.68, r: 0.225 }, rear: { z: -0.6, r: 0.225 }, stand: [0.09, 0.2, -0.16], saddle: { y: 0.77, z: -0.24 }, grip: { x: 0.32, y: 1.045, z: 0.205 }, peg: { x: 0.115, y: 0.35, z: 0.16 }, pillion: { y: 0.825, z: -0.54 }, lean: 0.04, hang: -0.1 });
var C2 = "#a7d6bf";
var TAN = "#c2925f";
var BRONZE2 = "#a8946c";
var SILVER5 = "#b9bdc6";
var PIT7 = "#1b1a22";
var MAT2 = "#7d6654";
var vespa = { id: "vespa", name: "Vespa Primavera", line: "Italian scooter  /  11 hp", frame: F6, tune: { top: 0.52, push: 0.55, lean: -0.2, quick: 1.1, dirt: 0.1 }, voice: VOICES.vespa, build(on) {
  const paint = shine(C2), chrome = shine(CHROME), black = hull(BLACK), Z = (y) => forkAt(F6, y), rims = { rim: "#d5d9e0", kind: "cast", n: 5, spoke: BRONZE2, tyre: 0.07 };
  on(PART.FRONT, (b) => {
    wheel(b, F6.front, 0.054, rims);
    across(b, -0.03, 0.03, F6.front.r, F6.front.z, 0.034, hull(BRONZE2), 0.034, 12);
    brake(b, F6.front, -0.052, 0.09);
  });
  on(PART.REAR, (b) => wheel(b, F6.rear, 0.058, rims));
  on(PART.BODY, (b) => {
    const S = new Form([[0.345, [[0, 0.405], [0.06, 0.402], [0.105, 0.398], [0.168, 0.375], [0.166, 0.355], [0.1, 0.345], [0, 0.345]]], [0.41, [[0, 0.44], [0.06, 0.436], [0.108, 0.43], [0.186, 0.395], [0.184, 0.374], [0.1, 0.34], [0, 0.335]]], [0.5, [[0, 0.47], [0.06, 0.464], [0.105, 0.45], [0.197, 0.392], [0.194, 0.37], [0.11, 0.32], [0, 0.312]]], [0.56, [[0, 0.52], [0.058, 0.508], [0.098, 0.47], [0.199, 0.382], [0.196, 0.36], [0.11, 0.3], [0, 0.292]]], [0.6, [[0, 0.538], [0.06, 0.524], [0.094, 0.468], [0.198, 0.374], [0.195, 0.352], [0.11, 0.285], [0, 0.278]]], [0.72, [[0, 0.492], [0.056, 0.478], [0.088, 0.425], [0.186, 0.338], [0.183, 0.316], [0.11, 0.238], [0, 0.232]]], [0.84, [[0, 0.432], [0.05, 0.418], [0.078, 0.372], [0.162, 0.296], [0.158, 0.276], [0.095, 0.208], [0, 0.204]]], [0.93, [[0, 0.375], [0.044, 0.363], [0.066, 0.325], [0.128, 0.262], [0.124, 0.245], [0.07, 0.215], [0, 0.212]]], [0.985, [[0, 0.322], [0.032, 0.314], [0.048, 0.29], [0.072, 0.25], [0.068, 0.236], [0.04, 0.225], [0, 0.222]]]], 3, 2, 1).draw(b, paint);
    both((s) => b.bar([[0.345, 0.168, 0.365], [0.41, 0.186, 0.385], [0.5, 0.197, 0.381], [0.56, 0.199, 0.371], [0.6, 0.198, 0.363], [0.72, 0.186, 0.327], [0.84, 0.162, 0.286], [0.93, 0.128, 0.253], [0.985, 0.07, 0.243]].map(([y, x, z]) => [s * (x + 2e-3), y, z]), 8e-3, chrome, 7, 30));
    line(b, S, "n", [[0.05, 0.985], [0.052, 0.9], [0.064, 0.8], [0.07, 0.7], [0.074, 0.6]], null);
    for (const y of [0.625, 0.65, 0.675, 0.7]) line(b, S, "n", [[-0.034, y], [0.034, y + 2e-3]], PIT7, 55e-4, { only: 1 });
    mark(b, S, "n", [[0, 0.905], [0.018, 0.902], [0.02, 0.88], [0.012, 0.86], [0, 0.855]], "#2c4f9e", {});
    mark(b, S, "n", [[0.098, 0.7], [0.112, 0.76], [0.124, 0.765], [0.126, 0.66], [0.112, 0.61], [0.102, 0.615]], "#f5f2ea", { round: true, glow: 0.15 });
    line(b, S, "b", [[0.1, 0.86], [0.115, 0.74], [0.105, 0.58], [-0.105, 0.58], [-0.115, 0.74], [-0.1, 0.86], [0.1, 0.86]], null, 0, { only: 1 });
    mark(b, S, "b", [[0, 0.9], [0.01, 0.895], [0.01, 0.88], [0, 0.875]], PIT7, {});
    b.loft([[0.4, 0.375, 0.172], [0.33, 0.335, 0.19], [0.12, 0.32, 0.19], [-0.02, 0.325, 0.175], [-0.1, 0.34, 0.15]].map(([z, y, w]) => [[-w, y - 6e-3, z], [-w * 0.55, y, z], [0, y + 0.01, z], [w * 0.55, y, z], [w, y - 6e-3, z], [w * 0.92, y - 0.055, z], [w * 0.5, y - 0.085, z], [-w * 0.5, y - 0.085, z], [-w * 0.92, y - 0.055, z]]), paint);
    for (const x of [-0.155, -0.125, -0.095, 0.095, 0.125, 0.155]) b.bar([[x, 0.388, 0.395], [x, 0.342, 0.33], [x, 0.328, 0.2], [x, 0.326, 0.1], [x, 0.332, 0.01]], 8e-3, bare(MAT2), 5, 14);
    b.loft([[0.33, 0.356], [0.16, 0.342], [0.02, 0.35]].map(([z, y]) => [[-0.06, y - 0.02, z], [-0.055, y, z], [0.055, y, z], [0.06, y - 0.02, z]]), hull(MAT2));
    both((s) => b.bar([[s * 0.168, 0.366, 0.395], [s * 0.192, 0.326, 0.32], [s * 0.194, 0.31, 0.12], [s * 0.178, 0.316, -0.02], [s * 0.155, 0.328, -0.09]], 85e-4, chrome, 6, 18));
    const B2 = new Form([[0.01, [[0, 0.52], [0.055, 0.51], [0.085, 0.45], [0.08, 0.38], [0.05, 0.3], [0, 0.29]]], [-0.045, [[0, 0.665], [0.075, 0.655], [0.118, 0.58], [0.116, 0.44], [0.085, 0.3], [0, 0.28]]], [-0.14, [[0, 0.705], [0.1, 0.698], [0.158, 0.62], [0.182, 0.49], [0.14, 0.345], [0, 0.325]]], [-0.3, [[0, 0.715], [0.115, 0.71], [0.182, 0.645], [0.22, 0.515], [0.182, 0.385], [0, 0.365]]], [-0.5, [[0, 0.73], [0.115, 0.724], [0.182, 0.662], [0.218, 0.545], [0.178, 0.425], [0, 0.41]]], [-0.68, [[0, 0.73], [0.1, 0.722], [0.158, 0.665], [0.184, 0.568], [0.148, 0.47], [0, 0.458]]], [-0.8, [[0, 0.68], [0.075, 0.672], [0.118, 0.625], [0.134, 0.56], [0.105, 0.505], [0, 0.498]]], [-0.865, [[0, 0.605], [0.05, 0.6], [0.076, 0.578], [0.08, 0.55], [0.06, 0.528], [0, 0.522]]]], 3, 3).draw(b, paint);
    line(b, B2, "s", [[-0.1, 0.34], [-0.085, 0.45], [-0.11, 0.56], [-0.19, 0.65], [-0.33, 0.672], [-0.52, 0.66], [-0.68, 0.6], [-0.8, 0.54]], null, 0, { round: true });
    line(b, B2, "s", [[-0.3, 0.5], [-0.46, 0.512], [-0.62, 0.532]], CHROME, 5e-3, { round: true, only: -1 });
    for (let i = 0; i < 5; i++) line(b, B2, "s", [[-0.24 - i * 0.012, 0.58 - i * 0.026], [-0.44 - i * 0.01, 0.594 - i * 0.026]], PIT7, 55e-4, { only: 1 });
    word(b, B2, "VESPA", -0.66, 0.525, 0.032, "#e9edf2", { slant: 0.35 });
    mark(b, B2, "b", [[0, 0.655], [0.05, 0.65], [0.062, 0.6], [0.045, 0.565], [0, 0.56]], "#d8342c", { round: false, glow: 0.55, lift: 0.012, thick: 0.012 });
    mark(b, B2, "s", [[-0.735, 0.64], [-0.795, 0.6], [-0.815, 0.575], [-0.77, 0.59]], "#ffc27a", { glow: 0.2 });
    both((s) => {
      b.bar([[s * 0.07, 0.48, -0.8], [s * 0.105, 0.42, -0.85]], 8e-3, black, 5);
      b.ball(0.02, 0.024, 0.018, s * 0.108, 0.415, -0.855, hull(AMBER, { glow: 0.3 }), 0, 7);
    });
    b.loft([[0.5, -0.845, 0.07], [0.4, -0.89, 0.085], [0.29, -0.945, 0.08]].map(([y, z, w]) => [[-w, y, z], [-w * 0.5, y, z - 0.016], [w * 0.5, y, z - 0.016], [w, y, z], [w, y, z + 0.012], [-w, y, z + 0.012]]), hull("#2b2a33"));
    plate(b, 0.44, -0.905, -0.45, 0.17, 0.14, "ABR");
    const Q = body(b, [[0.07, [[0, 0.735], [0.045, 0.73], [0.062, 0.7], [0.048, 0.665], [0, 0.66]]], [0, [[0, 0.78], [0.085, 0.772], [0.118, 0.728], [0.09, 0.668], [0, 0.655]]], [-0.14, [[0, 0.785], [0.118, 0.778], [0.152, 0.74], [0.128, 0.7], [0, 0.69]]], [-0.33, [[0, 0.79], [0.122, 0.784], [0.156, 0.75], [0.132, 0.712], [0, 0.705]]], [-0.44, [[0, 0.826], [0.12, 0.82], [0.15, 0.78], [0.126, 0.73], [0, 0.722]]], [-0.62, [[0, 0.842], [0.105, 0.836], [0.132, 0.796], [0.108, 0.742], [0, 0.735]]], [-0.735, [[0, 0.815], [0.065, 0.808], [0.085, 0.78], [0.065, 0.745], [0, 0.74]]]], hull(TAN, { top: "#d9ab78" }));
    line(b, Q, "s", [[0.04, 0.69], [-0.14, 0.722], [-0.33, 0.735], [-0.46, 0.765], [-0.7, 0.79]], "#f3e6cf", 35e-4, { round: true });
    b.bar([[0.105, 0.735, -0.46], [0.135, 0.775, -0.62], [0.1, 0.8, -0.77], [0, 0.805, -0.815], [-0.1, 0.8, -0.77], [-0.135, 0.775, -0.62], [-0.105, 0.735, -0.46]], 0.0105, chrome, 7, 30);
    b.rbox(0.15, 0.14, 0.24, 0, 0.2, -0.34, 0.04, hull(IRON));
    {
      const e = [[-0.16, 0.315, 0.255, 0.105, 0.12], [-0.28, 0.345, 0.215, 0.105, 0.15], [-0.42, 0.325, 0.18, 0.105, 0.155], [-0.56, 0.315, 0.15, 0.105, 0.16], [-0.66, 0.29, 0.165, 0.105, 0.15], [-0.72, 0.25, 0.2, 0.105, 0.13]];
      b.loft(e.map(([z, t, l, x0, x1]) => [[x0 - 0.03, t, z], [x1 - 0.012, t - 0.012, z], [x1, (t + l) / 2, z], [x1 - 0.012, l + 0.012, z], [x0 - 0.03, l, z]]), shine(SILVER5));
      b.rbox(6e-3, 0.035, 0.1, 0.158, 0.225, -0.5, 3e-3, hull("#dfe3e8"));
      for (const [y, z] of [[0.3, -0.24], [0.215, -0.24], [0.19, -0.64], [0.275, -0.66]]) b.ball(6e-3, 0.01, 0.01, 0.148, y, z, bare(DARK), 0, 5);
    }
    b.bar([[-0.03, 0.22, -0.22], [-0.09, 0.17, -0.3], [-0.125, 0.175, -0.4]], 0.022, hull("#8d929c"), 8);
    b.bar([[-0.125, 0.18, -0.39], [-0.128, 0.215, -0.48], [-0.128, 0.215, -0.72], [-0.126, 0.19, -0.77]], 0.062, hull("#2f2e38"), 12);
    b.loft([[-0.46, 0.245, 0.185], [-0.58, 0.262, 0.168], [-0.72, 0.25, 0.18]].map(([z, t, l]) => [[-0.184, t, z], [-0.198, (t + l) / 2, z], [-0.184, l, z], [-0.176, l, z], [-0.176, t, z]]), shine(SILVER5));
    for (const y of [0.197, 0.217, 0.237]) b.bar([[-0.197, y, -0.52], [-0.198, y, -0.67]], 55e-4, bare(PIT7), 5);
    b.bar([[-0.125, 0.165, -0.76], [-0.125, 0.155, -0.805]], 0.014, hull(DARK), 7);
    shock(b, [0.1, 0.44, -0.66], [0.1, F6.rear.r + 0.04, F6.rear.z - 0.03], 0.024, CHROME);
    guard(b, F6.rear, 0.9, 2.5, 0.06, 0.045, hull("#2b2a33"), { deep: 0.02, n: 8 });
  });
  on(PART.BARS, (b) => {
    b.bar([[0, 1, Z(1)], [0, 0.5, Z(0.5)]], 0.03, paint, 9);
    b.bar([[0, 0.5, Z(0.5)], [0.062, 0.44, Z(0.44)], [0.078, 0.3, F6.front.z - 0.075], [0.078, F6.front.r, F6.front.z]], 0.021, hull(STEEL), 8);
    shock(b, [0.078, 0.44, Z(0.42) + 0.02], [0.078, 0.25, F6.front.z - 0.01], 0.021, CHROME);
    across(b, 0.06, 0.098, F6.front.r, F6.front.z, 0.03, hull(BRONZE2), 0.026, 12);
    const M = body(b, [[0.93, [[0, 0.405], [0.025, 0.4], [0.034, 0.385], [0.026, 0.375], [0, 0.378]]], [0.88, [[0, 0.462], [0.055, 0.45], [0.072, 0.405], [0.066, 0.372], [0, 0.385]]], [0.8, [[0, 0.512], [0.075, 0.496], [0.098, 0.425], [0.092, 0.35], [0, 0.4]]], [0.68, [[0, 0.545], [0.085, 0.526], [0.112, 0.43], [0.104, 0.3], [0, 0.465]]], [0.56, [[0, 0.535], [0.08, 0.516], [0.104, 0.42], [0.098, 0.29], [0, 0.47]]], [0.475, [[0, 0.49], [0.06, 0.474], [0.08, 0.4], [0.076, 0.31], [0, 0.42]]], [0.43, [[0, 0.42], [0.035, 0.412], [0.05, 0.38], [0.046, 0.34], [0, 0.36]]]], paint);
    line(b, M, "t", [[0, 0.9], [0, 0.79], [0, 0.7]], CHROME, 6e-3);
    b.bar([[-0.02, 0.5, 0.838], [0, 0.508, 0.842], [0.02, 0.5, 0.838]], 7e-3, chrome, 5);
    const HD = body(b, [[0.44, [[0, 1.142], [0.058, 1.12], [0.082, 1.062], [0.058, 1.004], [0, 0.982]]], [0.37, [[0, 1.16], [0.076, 1.135], [0.102, 1.064], [0.074, 0.985], [0, 0.962]]], [0.28, [[0, 1.158], [0.086, 1.13], [0.116, 1.06], [0.072, 0.985], [0, 0.962]]], [0.205, [[0, 1.105], [0.076, 1.092], [0.104, 1.05], [0.06, 1], [0, 0.985]]]], paint);
    lamp(b, 0, 1.062, 0.44, 0.078, CHROME, 0.03);
    mark(b, HD, "t", [[0, 0.305], [0.05, 0.3], [0.062, 0.262], [0.045, 0.225], [0, 0.218]], "#d5d9e0", { lift: 6e-3 });
    mark(b, HD, "t", [[0, 0.292], [0.04, 0.288], [0.048, 0.262], [0.034, 0.238], [0, 0.232]], "#2b3a45", { lift: 0.01 });
    both((s) => {
      b.loft([[0.085, 1.058, 0.262, 0.04], [0.16, 1.054, 0.25, 0.033], [0.235, 1.048, 0.236, 0.026]].map(([x, y, z, r]) => Array.from({ length: 8 }, (_, i) => [s * x, y + Math.sin(i * 0.785) * r, z + Math.cos(i * 0.785) * r])), paint);
      b.rbox(0.05, 0.046, 0.05, s * 0.245, 1.022, 0.23, 0.014, chrome);
    });
    bars(b, F6, [[0.235, 1.048, 0.236]], { c: CHROME, mirror: CHROME, grip: MAT2, r: 0.017, lift: 0.2 });
  });
  on(PART.STAND, (b) => {
    for (const s of [-1, 1]) b.bar([[s * F6.stand.x, F6.stand.y, F6.stand.z], [s * 0.12, 0.012, F6.stand.z - 0.05]], 0.012, hull(BLACK), 6);
  });
} };

// src/world/bikeModels.ts
var BIKES = [panigale, softail, gs, ktm, thruxton, vespa];

// src/systems/horns.ts
var HORNS = {
  chiron: { notes: [392, 494], buzz: 0.55, body: 1500, q: 0.8, open: 4200, loud: 1 },
  jesko: { notes: [435, 545], buzz: 0.6, body: 1900, q: 0.9, open: 5e3, loud: 0.95 },
  aventador: { notes: [466, 587], buzz: 0.65, body: 2100, q: 1, open: 5400, loud: 1 },
  f40: { notes: [523, 659], buzz: 0.35, body: 1300, q: 0.7, open: 4600, loud: 1, air: true },
  p1: { notes: [415, 523], buzz: 0.6, body: 1750, q: 0.9, open: 4600, loud: 0.95 },
  "911": { notes: [420, 500], buzz: 0.5, body: 1600, q: 0.9, open: 4400, loud: 0.95 },
  gtr: { notes: [370, 466], buzz: 0.7, body: 2300, q: 1.2, open: 5200, loud: 0.9 },
  mustang: { notes: [311, 392, 466], buzz: 0.5, body: 950, q: 0.7, open: 3e3, loud: 1.05 },
  formula: { notes: [1480], buzz: 0.15, body: 1480, q: 1.5, open: 6e3, loud: 0.5, beat: 7 },
  fiat: { notes: [452], buzz: 0.95, body: 1500, q: 2.6, open: 3200, loud: 0.8 },
  gwagon: { notes: [330, 415], buzz: 0.55, body: 1050, q: 0.7, open: 3400, loud: 1.1 },
  superbike: { notes: [428], buzz: 0.85, body: 2500, q: 2, open: 5200, loud: 0.8 },
  panigale: { notes: [466], buzz: 0.85, body: 2700, q: 2.2, open: 5600, loud: 0.75 },
  cruiser: { notes: [322], buzz: 0.7, body: 1150, q: 1.2, open: 3e3, loud: 1 },
  gs: { notes: [405, 480], buzz: 0.65, body: 1900, q: 1.2, open: 4600, loud: 0.9 },
  ktm: { notes: [545], buzz: 1, body: 3e3, q: 3, open: 5200, loud: 0.6 },
  thruxton: { notes: [385], buzz: 0.75, body: 1600, q: 1.5, open: 3800, loud: 0.85 },
  vespa: { notes: [350], buzz: 1, body: 1250, q: 3.6, open: 2300, loud: 0.75 }
};
var Horn = class {
  constructor(c, to, S, near = 1) {
    this.c = c;
    const t = this.t0 = c.currentTime, body2 = c.createBiquadFilter(), open = c.createBiquadFilter(), out = this.out = c.createGain(), edge = c.createWaveShaper(), curve = new Float32Array(257), drive = 1.5 + 5 * S.buzz;
    for (let i = 0; i < 257; i++) {
      const x = i / 128 - 1;
      curve[i] = Math.tanh(drive * x + 0.25 * S.buzz) / Math.tanh(drive);
    }
    edge.curve = curve;
    body2.type = "peaking";
    body2.frequency.value = S.body;
    body2.Q.value = S.q;
    body2.gain.value = 13;
    open.type = "lowpass";
    open.frequency.value = S.open;
    open.Q.value = 0.5;
    const thin = c.createBiquadFilter();
    thin.type = "highpass";
    thin.frequency.value = Math.min(...S.notes) * 0.9;
    edge.connect(body2).connect(open).connect(thin).connect(out);
    out.connect(to);
    const peak = 0.21 * S.loud * near, rise = S.air ? 0.07 : 0.012;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(peak, t + rise);
    const wave = c.createPeriodicWave(new Float32Array(17), Float32Array.from({ length: 17 }, (_, n) => n ? (n % 2 ? 1 : 0.35 + 0.6 * S.buzz) / n ** (1.45 - 0.6 * S.buzz) : 0));
    S.notes.forEach((f, i) => {
      for (const d of S.buzz < 0.3 ? [1] : [1, 1.0035]) {
        const o = c.createOscillator(), g = c.createGain();
        o.setPeriodicWave(wave);
        o.frequency.setValueAtTime(f * d * (S.air ? 0.9 : 0.985), t);
        o.frequency.exponentialRampToValueAtTime(f * d, t + (S.air ? 0.11 : 0.03) + i * 8e-3);
        g.gain.value = 0.55 / S.notes.length;
        o.connect(g).connect(edge);
        o.start(t);
        this.src.push(o);
      }
    });
    if (S.beat) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "square";
      o.frequency.value = S.beat;
      g.gain.value = peak * 0.5;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(peak * 0.5, t);
      o.connect(g).connect(out.gain);
      o.start(t);
      this.src.push(o);
    }
  }
  c;
  out;
  src = [];
  t0;
  done = false;
  stop() {
    if (this.done) return;
    this.done = true;
    const t = Math.max(this.c.currentTime, this.t0 + 0.16);
    this.out.gain.setTargetAtTime(0, t, 0.018);
    for (const o of this.src) o.stop(t + 0.15);
    this.src[0].onended = () => this.out.disconnect();
  }
};

// src/reference/bikesModel.ts
var BIKE_LIST = BIKES.map(({ id, name, line: line2, tune, voice, frame }) => ({ id, name, line: line2, tune, voice, frame }));
var BikeModel2 = class extends BikeModel {
  constructor(id, o = {}) {
    super(o, BIKES.find((b) => b.id === id) ?? BIKES[0]);
  }
};
var createBike = (id, o) => new BikeModel2(id, o);
export {
  BIKE_LIST,
  BikeModel2 as BikeModel,
  HORNS,
  Horn,
  SuperbikeEngine,
  VOICES,
  createBike,
  gripAt
};
