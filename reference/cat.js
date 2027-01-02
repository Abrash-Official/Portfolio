/* =====================================================================
   GHIBLI CATS: five cats with real fur, Tux, Ginger, Smokey, Patches and
   Mocha. No model or image downloads:
   the body is grown from muscles and bones described in code, the fur
   is drawn hair by hair on the graphics card. The only outside file is
   three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/catLooks.ts for the
   coats, catSkin.ts, catBody.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy cat.js next to your code):
     import { createCat, CATS, CAT_POSES } from './cat.js';
     renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   its colours are final
     const cat = createCat({ look: 'ginger', pose: 'sit' });   CATS and CAT_POSES list them all
     scene.add(cat.group);                       a normal THREE.Group: move, turn, scale it
     cat.look = 'mocha';                         another cat in its place
     cat.pose = 'walk'; cat.speed = .6;          metres a second: .6 walks, 1.8 trots, 4 runs
     cat.lookAt(.5, .2);                         to its left and up, in radians
     cat.pupils = 1;                             0 slits in the sun, 1 round in the dark
     cat.update(dt);                             once a frame, after moving the group
     cat.uniforms.uKey.value                     direction to the sun
     cat.dispose();
   It faces +z, stands on y = 0 and is about half a metre long without its
   tail. Two draw calls. Far away it draws less fur by itself;
   createCat({ fur: .5 }) is lighter still.
   AS A PICTURE ON A PAGE: <iframe src="cat.html?embed&cat=ginger&pose=sit"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/catModel.ts
import * as THREE6 from "three";

// src/world/catBody.ts
import * as THREE5 from "three";

// src/world/catSkin.ts
import * as THREE4 from "three";

// src/world/order.ts
var KEPT = 20;
var ids = new Int32Array(0);
function order(list2) {
  const total = list2.length, corner = new Int32Array(total), name = [];
  let high = 0;
  for (let i = 0; i < total; i++) if (list2[i] > high) high = list2[i];
  if (ids.length <= high) ids = new Int32Array(high * 2 + 1);
  for (let i = 0; i < total; i++) {
    const v2 = list2[i];
    if (!ids[v2]) ids[v2] = name.push(v2);
    corner[i] = ids[v2] - 1;
  }
  for (const v2 of name) ids[v2] = 0;
  const n = name.length, left = new Int32Array(n), from = new Int32Array(n + 1), seen = new Int32Array(n), done = new Uint8Array(total / 3), out = new Uint32Array(total), stack = [];
  let to = 0;
  for (const v2 of corner) left[v2]++;
  for (let v2 = 0; v2 < n; v2++) from[v2 + 1] = from[v2] + left[v2];
  const fill = from.slice(), at = new Int32Array(total);
  for (let i = 0; i < total; i++) at[fill[corner[i]]++] = i / 3 | 0;
  let now = KEPT + 1, v = 0, next = 0;
  while (v >= 0) {
    const ring = [];
    for (let j = from[v]; j < from[v + 1]; j++) {
      const t = at[j];
      if (done[t]) continue;
      done[t] = 1;
      for (let k = 0; k < 3; k++) {
        const c = corner[t * 3 + k];
        out[to++] = name[c];
        stack.push(c);
        ring.push(c);
        left[c]--;
        if (now - seen[c] > KEPT) seen[c] = now++;
      }
    }
    let best = -1, most = -1;
    for (const c of ring) if (left[c] > 0) {
      const age = now - seen[c], p = age + 2 * left[c] <= KEPT ? age : 0;
      if (p > most) {
        most = p;
        best = c;
      }
    }
    while (best < 0 && stack.length) {
      const c = stack.pop();
      if (left[c] > 0) best = c;
    }
    while (best < 0 && next < n) {
      if (left[next] > 0) best = next;
      next++;
    }
    v = best;
  }
  return out;
}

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

// src/world/procedural.ts
var TAU = Math.PI * 2;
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

// src/world/circuit.ts
var SPEEDWAY = { cx: 108, cz: 5, rx: 61, rz: 47 };
var STRIP = { z: -64, half: 5.2, from: 56, to: 56 - 500, lane: 2.5, yaw: -Math.PI / 2 };
var STRIP_PARTS = { run: { x0: -525, x1: 57, z0: -69.2, z1: -58.8 }, end: { x0: -549, x1: -525, z0: -75, z1: -53 }, pad: { x0: 57, x1: 86, z0: -72.5, z1: -55.5 }, link: { x0: 66.9, x1: 72.1, z0: -55.5, z1: -26.1 } };
var PARTS_ = Object.values(STRIP_PARTS);
var even_ = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
var HALL = { x0: 58.4, x1: 66.4, high: 4.3, wings: [{ z0: -25.3, z1: -0.2, posts: [...even_(-25.3, -7.8, 5), -4, -0.2] }, { z0: 6.8, z1: 29.6, posts: even_(6.8, 29.6, 6) }] };
var CARS_IN = [5, 6];
var BAYS = HALL.wings.flatMap((w, k) => Array.from({ length: CARS_IN[k] }, (_, i) => ({ x: 62.7, z: (w.posts[i] + w.posts[i + 1]) / 2 })));
var STALLS = [0, 1].flatMap((k) => [0.68, 1.9, 3.12].map((d) => ({ x: 64.2, z: -0.2 - k * 3.8 - d })));
var POINTS = [[76, 32], [76, 12], [76, -10], [79, -24], [90, -32], [103, -29], [111, -18], [122, -12], [134, -19], [146, -24], [156, -15], [155, -1], [144, 7], [129, 6], [114, 3], [102, 8], [103, 21], [115, 26], [130, 22], [145, 20], [156, 27], [151, 39], [136, 42], [112, 41], [92, 43], [80, 41]];
var N = 440;
function spline(P, n) {
  const out = [], k = P.length;
  for (let i = 0; i < k; i++) {
    const q = [-1, 0, 1, 2].map((o) => P[(i + o + k) % k]), t = [0];
    for (let j = 0; j < 3; j++) t.push(t[j] + Math.sqrt(Math.hypot(q[j + 1][0] - q[j][0], q[j + 1][1] - q[j][1])));
    for (let s = 0; s < n; s++) {
      const u = t[1] + (t[2] - t[1]) * s / n, L = (a, b, ta, tb) => [((tb - u) * a[0] + (u - ta) * b[0]) / (tb - ta), ((tb - u) * a[1] + (u - ta) * b[1]) / (tb - ta)], A = [0, 1, 2].map((j) => L(q[j], q[j + 1], t[j], t[j + 1]));
      out.push(L(L(A[0], A[1], t[0], t[2]), L(A[1], A[2], t[1], t[3]), t[1], t[2]));
    }
  }
  return out;
}
function even(S, n) {
  const acc = [0];
  S.forEach((a, i) => {
    const b = S[(i + 1) % S.length];
    acc.push(acc[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  });
  const length = acc[S.length], p = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const u = length * k / n;
    while (acc[j + 1] < u) j++;
    const t = (u - acc[j]) / (acc[j + 1] - acc[j]), a = S[j], b = S[(j + 1) % S.length];
    p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return { p, length };
}
var TRACK = (() => {
  let S = even(spline(POINTS, 24), N).p;
  for (let q = 0; q < 120; q++) S = S.map((p2, i) => {
    const a = S[(i + N - 1) % N], b = S[(i + 1) % N];
    return [(a[0] + b[0]) / 4 + p2[0] / 2, (a[1] + b[1]) / 4 + p2[1] / 2];
  });
  const { p, length } = even(S, N), first = p.reduce((m, q, i) => Math.hypot(q[0] - 76, q[1] + 6) < Math.hypot(p[m][0] - 76, p[m][1] + 6) ? i : m, 0), f = () => new Float32Array(N), T = { x: f(), z: f(), dx: f(), dz: f(), bend: f(), length, step: length / N };
  for (let i = 0; i < N; i++) {
    const q = p[(i + first) % N];
    T.x[i] = q[0];
    T.z[i] = q[1];
  }
  for (let i = 0; i < N; i++) {
    const a = (i + N - 1) % N, b = (i + 1) % N, x = T.x[b] - T.x[a], z = T.z[b] - T.z[a], l = Math.hypot(x, z);
    T.dx[i] = x / l;
    T.dz[i] = z / l;
  }
  for (let i = 0; i < N; i++) {
    const a = (i + N - 3) % N, b = (i + 3) % N;
    T.bend[i] = (T.dz[a] * T.dx[b] - T.dx[a] * T.dz[b]) / (6 * T.step);
  }
  return T;
})();
var CELL = 2;
var GX = SPEEDWAY.cx - SPEEDWAY.rx - 2;
var GZ = SPEEDWAY.cz - SPEEDWAY.rz - 2;
var NX = Math.ceil((2 * SPEEDWAY.rx + 4) / CELL);
var NZ = Math.ceil((2 * SPEEDWAY.rz + 4) / CELL);

// src/world/layout.ts
var ROOMS = {
  living: { x0: -5.5, z0: -3, x1: 5.5, z1: 8, name: "Living Room", spawn: [-0.6, 5.1], yaw: 0.5 },
  projects: { x0: -13, z0: -11, x1: -0.5, z1: -3, name: "Projects Studio", spawn: [-4.6, -5.2], yaw: 0.3 },
  achievements: { x0: -0.5, z0: -11, x1: 13, z1: -3, name: "Achievement Gallery", spawn: [4.6, -4.7], yaw: 0.3 },
  gaming: { x0: -13, z0: -3, x1: -5.5, z1: 5.5, name: "Arcade Lounge", spawn: [-7.4, 3.6], yaw: 0.2 },
  garage: { x0: 5.5, z0: -3, x1: 13, z1: 6.5, name: "Garage Workshop", spawn: [7.4, 3.5], yaw: 0.4 }
};
var ROOM_IDS = Object.keys(ROOMS);
var CEIL = 2.95;
var KEY_LIGHT = [-0.36, 0.72, 0.6];

// src/world/houseLight.ts
var HOUSE_LIGHT = (
  /* glsl */
  `
  uniform vec3 uKey,uKeyCol,uShadeCol,uRoomCol; uniform float uRoof;
  float under(vec3 p){ float s=p.x<-5.5?5.5:p.x<5.5?8.:6.5; return uRoof*step(abs(p.x),13.)*step(-11.,p.z)*step(p.z,s)*step(p.y,${(CEIL + 0.06).toFixed(2)}); }   // 1 in a room with the roof on
  float cover=0.;   // shade painted on the ground beforehand
  float sunlit=0.;   // how much of the sun arrives, left here by lightAt
  vec3 lightAt(vec3 N,vec3 wp,vec3 lamp){ float room=under(wp+N*.12);
    float ndl=dot(N,uKey), lit=smoothstep(.01,.05,ndl); if(lit>0.)lit*=1.-max(cover,shadowRaw(wp+N*.035)); sunlit=lit;
    vec3 L=mix(mix(uShadeCol,uRoomCol,room),uKeyCol,lit)*(.92+mix(.10,.05,room)*N.y);
    return min(L+lamp,vec3(1.16)); }`
);

// src/avatar/shaders.ts
import * as THREE3 from "three";
var SHADOW_GLSL = (
  /* glsl */
  `
  #ifdef NO_SHADOW
  float shadowRaw(vec3 wp){ return 0.; }   // a model on its own has no shadow map
  #else
  uniform highp sampler2DShadow uShadow; uniform mat4 uShMat; uniform vec3 uShCfg;   // texel size, bias, on/off
  float shadowRaw(vec3 wp){
    if(uShCfg.z<.5)return 0.;
    vec3 s=(uShMat*vec4(wp,1.)).xyz*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.)return 0.;
    float t=uShCfg.x, z=s.z-uShCfg.y;   // each tap is already filtered between four texels by the hardware
    float r=textureLod(uShadow,vec3(s.xy+vec2(-1.3,-.5)*t,z),0.)+textureLod(uShadow,vec3(s.xy+vec2(1.3,.5)*t,z),0.);
    if(r<.001)return 1.; if(r>1.999)return 0.;   // clearly in shadow or clearly lit; only edges need the other two
    r+=textureLod(uShadow,vec3(s.xy+vec2(.5,-1.3)*t,z),0.)+textureLod(uShadow,vec3(s.xy+vec2(-.5,1.3)*t,z),0.);
    return smoothstep(.22,.78,1.-r*.25);
  }
  #endif
`
);
var AVATAR_FRAG = (
  /* glsl */
  `
  uniform vec3 uBase,uLit,uShade,uSun,uKey,uInk,uC1,uC2,uC3,uKeyTint,uSunTint; uniform float uRim,uPx,uCast,uTime,uScale,uSea,uDusk; uniform vec2 uWet;   // uWet: how high up he got wet, and how wet he still is
  #ifdef MULTI
    flat varying float vMat; uniform vec3 uBaseA[MULTI],uLitA[MULTI],uShadeA[MULTI]; uniform vec4 uParA[MULTI],uFxA[MULTI];
  #endif
  #ifdef INKCOL
    varying vec3 vCol;
  #endif
  #ifdef PAINT
    varying vec2 vPaint; uniform float uSet[16]; uniform vec3 uSkinCol;
  #endif
  #ifdef CREASE
    varying float vCrease;
  #endif
  varying vec3 vWN,vWP,vPN,vON; varying vec2 vUv; varying vec3 vLock; varying vec3 vOP;
  ${SHADOW_GLSL}
  float aa(float e,float x){float w=fwidth(x)*.75+1e-5;return smoothstep(e-w,e+w,x);}
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float stripe(float x){float f=abs(fract(x)-.5)*2.;float w=fwidth(x)*2.;return smoothstep(.5-w,.5+w,f);}
  void main(){
    vec3 c;
    #ifdef OUTLINE
      c=uInk;
      #ifdef INKCOL
        c=vCol;
      #endif
      #ifdef PAINT
        int set=int(vPaint.x+.5); float vis=set>0?uSet[set]:1.;
        if(vis<.02)discard;
        if(vPaint.y>.5){ if(vUv.y>vis*1.1)discard; } else c=mix(uSkinCol,c,vis);
      #endif
      c*=uKeyTint;
    #else
      vec3 Base=uBase,Lit=uLit,Shade=uShade; float Rim=uRim,Cast=uCast,Fold=FOLD;
      #ifdef MULTI
        int m=int(vMat+.5); Base=uBaseA[m]; Lit=uLitA[m]; Shade=uShadeA[m]; Rim=uParA[m].x; Cast=uParA[m].y; Fold=uParA[m].w; vec4 fx=uFxA[m];
      #endif
      vec3 N=normalize(vWN); if(!gl_FrontFacing)N=-N;
      vec3 E=normalize(cameraPosition-vWP);
      #ifdef HAIR
        vec3 pn=normalize(vPN);
        float r=max(1.-dot(pn,E), dot(pn,uSun)*.55+.42);
        r+=(abs(vLock.x)-.55)*.40*(1.-.5*vLock.y)+(vLock.z-.5)*.20+dot(N,vec3(.25,.55,-.3))*.13+.13*smoothstep(.55,.95,pn.y)-.13*smoothstep(.15,-.35,pn.y);
        c=mix(Base*uKeyTint,Lit*uSunTint,aa(Rim,r));
        c=mix(c,Shade*uKeyTint,aa(.93,abs(vLock.x))*(1.-aa(Rim,r))*.6);
      #else
        c=Base;
        #ifdef MULTI
          vec2 q=vUv+vec2(vUv.y*.045,0.)+(vec2(vn(vUv*.9+4.),vn(vUv*.9+11.))-.5)*.20; q/=.56; float a=stripe(q.x),b=stripe(q.y);
          vec3 pc=mix(mix(Base,uC1,a),mix(uC2,uC3,a),b);
          pc*=.96+.08*vn(vUv*vec2(9.,60.))+.03*vn(vUv*vec2(60.,9.));
          c=mix(c,pc,fx.x);
          c=mix(c,Shade,.55*stripe(vUv.x*9.)*fx.y);
        #endif
        float ndl=dot(N,uKey), fold=(vn(vOP.xy*vec2(1.5,.7)+vOP.z)-.5)*Fold;
        float cs=Cast*shadowRaw(vWP+N*.06*uScale);
        #ifdef FACE
          cs*=1.-step(abs(vOP.x),.42)*step(abs(vOP.y-.45),.42)*step(0.,vOP.z);
          cs*=1.-step(vOP.y,1.83)*step(.75,vOP.y)*step(abs(vOP.x),1.)*step(0.,vOP.z);
        #endif
        float sh=max(1.-aa(-.12+fold,ndl), cs);
        #ifdef NECK
          sh=max(sh, aa(0.,vOP.y-(-.27-1.05*min(vOP.z,0.))));
        #endif
        #ifdef CREASE
          sh=max(sh, aa(0.,vCrease));
        #endif
        c=mix(c,c*Shade,sh);
        float fres=1.-max(dot(N,E),0.);
        float rim=fres*(.80+.32*dot(N,vec3(uSun.x*2.,.25,0.)))+fold*.35;
        #ifdef EAR
          rim=fres*(.92+.35*N.y)*smoothstep(.31,.37,vUv.y);
        #endif
        #ifdef FACE
          rim=fres*(.93+.10*N.x)*(1.-.5*smoothstep(.25,.75,vON.z))*smoothstep(-.30,.05,vOP.y)*smoothstep(-.70,-.35,N.y);
        #endif
        rim=max(rim,dot(N,uSun)*.8+.12);
        #ifdef MULTI
          rim-=.35*smoothstep(6.6,5.6,vOP.y)*step(0.,vOP.z+.5)*fx.z;
        #endif
        float l=aa(Rim,rim)*(1.-sh*.75); vec3 litTo=Lit;
        #ifdef MULTI
          litTo=mix(Lit,c*.45+Lit*.5,fx.x);
        #endif
        c=mix(c*uKeyTint,litTo*uSunTint,l);
      #endif
      #if defined(HAIR) || defined(FACE) || defined(EAR)
        float tall=vOP.y+.4;
      #elif defined(CLOTH) || defined(NECK)
        float tall=vOP.y-8.5;
      #else
        float tall=vOP.y;
      #endif
      float wet=uWet.y*(1.-smoothstep(-.18,.18,tall-uWet.x+(vn(vec2(vOP.x*1.7+vOP.z,uTime*.15))-.5)*.9));
      if(wet>.01){   // soaked cloth is darker and shines, and drops run down it
        #if defined(FACE) || defined(NECK) || defined(EAR)
          c*=mix(1.,.94,wet);
        #else
          c*=mix(vec3(1.),vec3(.56,.62,.70),wet);
        #endif
        float shine=dot(N,normalize(uKey+E)), run=vn(vec2((vOP.x+vOP.z)*4.6,vOP.y*.9+uTime*1.7));
        c+=wet*uKeyTint*(.15*smoothstep(.90,.93,shine+(run-.5)*.10)+.085*step(.84,run));
      }
    #endif
    if(vWP.y<uSea+.05){   // what is under water takes on its colour, with a line of foam where he breaks the surface
      float deep=uSea-vWP.y, far=distance(cameraPosition,vWP), v=max(.16,(cameraPosition.y-vWP.y)/far); vec3 w=mix(vec3(.27,.59,.70),vec3(.09,.13,.31),uDusk);
      if(deep>0.)c=mix(c,w,clamp(.22+deep*.62/v,0.,.93));
      c=mix(c,vec3(.98,.98,.94)*mix(1.,.6,uDusk),(1.-smoothstep(.006,.030,abs(deep+.012*sin(uTime*2.+vWP.x*9.))))*.8);
    }
    c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.07;
    gl_FragColor=vec4(c,1.);
  }`
);
var GROUND_FRAG = (
  /* glsl */
  `
  varying vec3 vP,vW; uniform vec4 uFoot[2]; uniform vec4 uBody; uniform float uDark;
  ${SHADOW_GLSL}
  vec2 rot(vec2 v,float a){return vec2(v.x*cos(a)+v.y*sin(a),v.y*cos(a)-v.x*sin(a));}
  void main(){ vec2 q=vP.xz; float soft=0.;
    for(int i=0;i<2;i++){ vec4 F=uFoot[i]; vec2 f=rot(q-F.xy,-F.z)-vec2(0.,.55); float near=1./(1.+F.w*.9);
      soft=max(soft,near*(1.-smoothstep(.72*near,1.45,length(f/vec2(1.05,2.25))))); }
    float body=1.-smoothstep(.55,1.,length((q-uBody.xy)/uBody.z)), cel=uShCfg.z>.5?shadowRaw(vW):smoothstep(.34,.40,body)*.55;
    cel*=1.-smoothstep(30.,38.,length(q));
    float a=max(max(soft*.42,body*.16),cel*.34)*uDark; if(a<.004)discard;
    gl_FragColor=vec4(.10,.06,.10,a); }`
);

// src/world/catSkin.ts
var EYE = { x: 0.0285, y: 0.4065, z: 0.3285, r: 0.0152, yaw: 0.3, roll: 0.2 };
var EAR_AT = [0.036, 0.44, 0.283];
var SEG = 0.072;
var TAIL = [0, 0.288, -0.236];
var clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
var smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
var mix = (a, b, t) => a + (b - a) * t;
var smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
var part = (a, b, ra, rb, sx, j) => ({ a, b, ra, rb, sx, j });
var len3 = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
var along = 0;
function bone(q, x, y, z) {
  const ax = (x - q.a[0]) / q.sx, ay = y - q.a[1], az = z - q.a[2], bx = (q.b[0] - q.a[0]) / q.sx, by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2], l = bx * bx + by * by + bz * bz, t = l ? clamp((ax * bx + ay * by + az * bz) / l) : 0;
  along = t;
  return (len3(ax - bx * t, ay - by * t, az - bz * t) - mix(q.ra, q.rb, t)) * Math.min(1, (1 + q.sx) / 2);
}
var egg = (x, y, z, c, r) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = len3(a, b, d), k1 = len3(a / r[0], b / r[1], d / r[2]);
  return k1 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]);
};
var TRUNK = [part([0, 0.262, -0.21], [0, 0.26, -0.15], 0.064, 0.082, 1.02, [0, 0, 0]), part([0, 0.26, -0.15], [0, 0.242, -0.03], 0.082, 0.091, 1.08, [0, 0, 0]), part([0, 0.242, -0.03], [0, 0.244, 0.095], 0.091, 0.086, 1.03, [0, 0, 0]), part([0, 0.244, 0.095], [0, 0.266, 0.158], 0.086, 0.072, 0.97, [0, 0, 0]), part([0, 0.278, 0.15], [0, 0.37, 0.254], 0.069, 0.053, 1, [0, 0, 0])];
var ARM = [part([0.04, 0.262, 0.118], [0.048, 0.205, 0.116], 0.038, 0.038, 0.76, [0, 0, 0]), part([0.048, 0.205, 0.116], [0.05, 0.137, 0.084], 0.039, 0.029, 0.88, [0, 0, 1]), part([0.05, 0.137, 0.084], [0.05, 0.044, 0.125], 0.0275, 0.019, 0.96, [0, 1, 2]), part([0.05, 0.044, 0.125], [0.05, 0.02, 0.136], 0.0188, 0.018, 1.05, [1, 2, 2])];
var LEG = [part([0.04, 0.25, -0.172], [0.05, 0.212, -0.148], 0.057, 0.06, 0.74, [0, 0, 0]), part([0.05, 0.212, -0.148], [0.06, 0.15, -0.1], 0.058, 0.0365, 0.74, [0, 0, 1]), part([0.06, 0.15, -0.1], [0.056, 0.086, -0.196], 0.0325, 0.0158, 0.9, [0, 1, 2]), part([0.056, 0.086, -0.196], [0.056, 0.024, -0.172], 0.0162, 0.0162, 0.97, [1, 2, 3]), part([0.056, 0.024, -0.172], [0.056, 0.018, -0.16], 0.0165, 0.0155, 1.05, [2, 3, 3])];
var toes = (X2, y, z, cx, z0) => {
  let d = egg(X2, y, z, [cx, 0.0155, z0], [0.019, 0.015, 0.027]);
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) / 1.5, t = egg(X2, y, z, [cx + u * 0.0135, 0.0105, z0 + 0.0225 - u * u * 55e-4], [68e-4, 98e-4, 0.0125]);
    d = i ? smin(d, t, 35e-4) : smin(d, t, 35e-4);
  }
  return Math.max(d, 12e-4 - y);
};
var BRIDGE2 = part([0, 0.413, 0.327], [0, 0.3935, 0.359], 0.0165, 98e-4, 1, [0, 0, 0]);
var SPINE = part([0, 0.296, -0.105], [0, 0.3, 0.06], 0.034, 0.034, 0.9, [0, 0, 0]);
var near = new Float64Array(5);
var E0 = [0, 0.4055, 0.286];
var E0r = [0.056, 0.049, 0.059];
var E1 = [0.032, 0.389, 0.299];
var E1r = [0.0325, 0.028, 0.0345];
var E2 = [0, 0.424, 0.312];
var E2r = [0.03, 0.019, 0.025];
var E3 = [0.012, 0.3775, 0.352];
var E3r = [0.0158, 0.0125, 0.0172];
var E4 = [0, 0.3645, 0.344];
var E4r = [0.0125, 88e-4, 0.013];
var E5 = [0, 0.375, 0.318];
var E5r = [0.03, 0.02, 0.031];
var E6 = [0, 0.3885, 0.3668];
var E6r = [78e-4, 58e-4, 58e-4];
function head(x, y, z) {
  const X2 = Math.abs(x);
  let d = egg(x, y, z, E0, E0r);
  d = smin(d, egg(X2, y, z, E1, E1r), 0.02);
  d = smin(d, egg(x, y, z, E2, E2r), 0.022);
  d = smin(d, bone(BRIDGE2, x, y, z), 0.016);
  d = smin(d, egg(X2, y, z, E3, E3r), 6e-3);
  d = smin(d, egg(x, y, z, E4, E4r), 5e-3);
  d = smin(d, egg(x, y, z, E5, E5r), 0.014);
  d = smin(d, egg(x, y, z, E6, E6r), 35e-4);
  for (const s of [28e-4]) d = Math.max(d, 16e-4 - len3(X2 - 42e-4, (y - 0.3872) * 1.3, z - 0.3738) + s * 0.2);
  const e = 0.0168 - len3(X2 - EYE.x, y - EYE.y, z - EYE.z);
  return -smin(-d, -e, 3e-3);
}
function field(x, y, z) {
  const X2 = Math.abs(x);
  let t = 9;
  for (const q of TRUNK) t = smin(t, bone(q, x, y, z), 0.03);
  t = smin(t, bone(SPINE, x, y, z), 0.022);
  near[0] = t;
  let d = t;
  const fd = len3(X2 - 0.05, (y - 0.14) * 0.62, z - 0.12) - 0.085;
  near[1] = 9;
  if (fd < 0.05) {
    let f = 9;
    for (const q of ARM) f = smin(f, bone(q, X2, y, z), 0.012);
    if (y < 0.07) f = smin(f, toes(X2, y, z, 0.05, 0.148), 0.01);
    near[1] = f;
    d = smin(d, f, 0.026);
  } else d = Math.min(d, fd + 0.03);
  const hd = len3(X2 - 0.055, (y - 0.15) * 0.62, z + 0.15) - 0.095;
  near[2] = 9;
  if (hd < 0.05) {
    let h = 9;
    for (const q of LEG) h = smin(h, bone(q, X2, y, z), 0.012);
    if (y < 0.07) h = smin(h, toes(X2, y, z, 0.056, -0.15), 0.01);
    near[2] = h;
    d = smin(d, h, 0.024);
  } else d = Math.min(d, hd + 0.03);
  near[3] = 9;
  if (z < -0.18) {
    const s = clamp((-0.215 - z) / 0.385), r = mix(0.0205, 0.0145, s) * (s < 0.96 ? 1 : 1), c = clamp(z, -0.592, -0.215), w = len3(x, y - TAIL[1], z - c) - r;
    near[3] = w;
    d = smin(d, w, 0.03);
  }
  near[4] = 9;
  const nd = len3(x, y - 0.4, z - 0.3) - 0.095;
  if (nd < 0.05) {
    const h = head(x, y, z);
    near[4] = h;
    d = smin(d, h, 0.022);
  } else d = Math.min(d, nd + 0.03);
  return d;
}
var neck = (y, z) => (y - 0.27 + (z - 0.15)) * 0.7071;
function polygonise(S, h, lo, hi, keep, corner) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), B = 4, id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const m = (B - 1) / 2, v = field(lo[0] + (i + m) * h, lo[1] + (j + m) * h, lo[2] + (k + m) * h), skip = Math.abs(v) > h * 2.6 * 1.9;
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) F[id(a, b, c)] = skip ? v : field(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h);
  }
  const C2 = new Int32Array(nx * ny * nz).fill(-1), g = [0, 0, 0], grad = (p, e) => {
    const a = field(p[0] + e, p[1] - e, p[2] - e), b = field(p[0] - e, p[1] - e, p[2] + e), c = field(p[0] - e, p[1] + e, p[2] - e), d = field(p[0] + e, p[1] + e, p[2] + e);
    g[0] = a - b - c + d;
    g[1] = -a - b + c + d;
    g[2] = -a + b - c + d;
    const l = len3(g[0], g[1], g[2]) || 1;
    g[0] /= l;
    g[1] /= l;
    g[2] /= l;
    return (a + b + c + d) / 4;
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    const f = [];
    for (let c = 0; c < 8; c++) {
      const v = F[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))];
      f.push(v);
      if (v < 0) m |= 1 << c;
    }
    if (!m || m === 255) continue;
    let cx = 0, cy = 0, cz = 0, q = 0;
    for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) {
      const e = c | 1 << a;
      if (e === c || f[c] < 0 === f[e] < 0) continue;
      const t = f[c] / (f[c] - f[e]);
      cx += (c & 1) + (a === 0 ? t : 0);
      cy += (c >> 1 & 1) + (a === 1 ? t : 0);
      cz += (c >> 2) + (a === 2 ? t : 0);
      q++;
    }
    const p = [lo[0] + (i + cx / q) * h, lo[1] + (j + cy / q) * h, lo[2] + (k + cz / q) * h];
    if (!keep(p[0], p[1], p[2])) continue;
    for (let it = 0; it < 2; it++) {
      const d = it ? field(p[0], p[1], p[2]) : grad(p, h * 0.35), v = clamp(d, -h * 0.6, h * 0.6);
      p[0] -= g[0] * v;
      p[1] -= g[1] * v;
      p[2] -= g[2] * v;
    }
    grad(p, h * 0.5);
    C2[id(i, j, k)] = corner(p, [g[0], g[1], g[2]]);
  }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) S.idx.push(a, c, b, a, d, c);
    else S.idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = F[id(i, j, k)] < 0;
    if (v !== F[id(i + 1, j, k)] < 0) quad(C2[id(i, j - 1, k - 1)], C2[id(i, j, k - 1)], C2[id(i, j, k)], C2[id(i, j - 1, k)], !v);
    if (v !== F[id(i, j + 1, k)] < 0) quad(C2[id(i - 1, j, k - 1)], C2[id(i - 1, j, k)], C2[id(i, j, k)], C2[id(i, j, k - 1)], !v);
    if (v !== F[id(i, j, k + 1)] < 0) quad(C2[id(i - 1, j - 1, k)], C2[id(i, j - 1, k)], C2[id(i, j, k)], C2[id(i - 1, j, k)], !v);
  }
}
var KIND = { FUR: 0, EYE: 1, BARE: 2, LID: 3 };
var LONGEST = 0.03;
var COAT = { pink: "#d98a8c", gold: "#eeb23c" };
function buildCatSkin(J2, looks, h = 74e-4) {
  const S = { pos: [], nor: [], joint: [], weight: [], len: [], col: looks.map(() => []), comb: [], info: [], idx: [] }, P = hex(COAT.pink), share = new Float64Array(28);
  const weigh = (x, y, z) => {
    share.fill(0);
    field(x, y, z);
    const inf = (d, k = 0.01) => d > 0.06 ? 0 : Math.exp(-Math.max(0, d) / k), right = x > 0 ? 1 : 0, X2 = Math.abs(x), q = neck(y, z), t = inf(near[0]) + 1e-4;
    if (q > 0.012) {
      const a = smooth(0.012, 0.062, q), b = smooth(0.092, 0.128, q);
      share[J2.CHEST] += t * (1 - a);
      share[J2.NECK] += t * a * (1 - b);
      share[J2.HEAD] += t * b;
    } else if (z > -5e-3) {
      const a = smooth(5e-3, 0.1, z);
      share[J2.MID] += t * (1 - a);
      share[J2.CHEST] += t * a;
    } else {
      const a = smooth(-0.135, -0.02, z);
      share[J2.HIPS] += t * (1 - a);
      share[J2.MID] += t * a;
    }
    const limb = (list2, base, d, paw2) => {
      const k = inf(d) * 1.2;
      if (!k) return;
      let sum = 0;
      const tmp = [];
      list2.forEach((p) => {
        const e = Math.exp(-Math.max(0, bone(p, X2, y, z)) / 5e-3) + 1e-9, a = 0.5 * (1 - smooth(0, 0.32, along)) * +(p.j[0] !== p.j[1]), c = 0.5 * smooth(0.68, 1, along) * +(p.j[2] !== p.j[1]);
        tmp.push([p.j[0], e * a], [p.j[1], e * (1 - a - c)], [p.j[2], e * c]);
        sum += e;
      });
      if (y < 0.05) {
        const e = 2.5 * smooth(0.045, 0.022, y);
        tmp.push([paw2, e]);
        sum += e;
      }
      for (const [j, w] of tmp) share[base + j] += k * w / sum;
    };
    limb(ARM, J2.FORE + right * 3, near[1], 2);
    limb(LEG, J2.HIND + right * 4, near[2], 3);
    if (near[4] < 0.04) share[J2.HEAD] += 1.4 * inf(near[4], 6e-3);
    if (near[3] < 0.05) {
      const k = inf(near[3], 6e-3) * 1.3 * smooth(-0.205, -0.245, z), s = clamp((TAIL[2] - z) / SEG, 0, 4.999), i = Math.floor(s), f = s - i, lo = f < 0.5 ? Math.max(0, i - 1) : i, hi = f < 0.5 ? i : Math.min(4, i + 1), m = f < 0.5 ? i ? 0.5 + f : 1 : f - 0.5;
      share[J2.TAIL + lo] += k * (1 - m);
      share[J2.TAIL + hi] += k * m;
    }
  };
  const push = (p, n, c, len, comb, kind, x = 0, y = 0) => {
    S.pos.push(...p);
    S.nor.push(...n);
    S.len.push(len / LONGEST);
    looks.forEach((l, i) => S.col[i].push(...typeof c === "function" ? c(l) : c));
    S.comb.push(...comb);
    S.info.push(kind, x, y, 0);
    return S.pos.length / 3 - 1;
  };
  const bind = () => {
    const o = [0, 0, 0, 0];
    for (let k = 0, top = -1; k < 4; k++, top = -1) for (let j = 0; j < 28; j++) if (share[j] > top && (k < 1 || o[0] !== j) && (k < 2 || o[1] !== j) && (k < 3 || o[2] !== j)) {
      top = share[j];
      o[k] = j;
    }
    const s = o.reduce((a, j) => a + share[j], 0) || 1;
    let left = 255;
    const w = o.map((j, i) => {
      const v = i ? Math.min(left, Math.round(share[j] / s * 255)) : 0;
      if (i) left -= v;
      return v;
    });
    w[0] = left;
    S.joint.push(...o);
    S.weight.push(...w);
  }, only = (j) => {
    share.fill(0);
    share[j] = 1;
    bind();
  };
  const corner = (p, n) => {
    const [x, y, z] = p, X2 = Math.abs(x);
    weigh(x, y, z);
    const q = neck(y, z), isHead = share[J2.HEAD] / [...share].reduce((a, b) => a + b, 0), fore = near[1], hind = near[2], tail = near[3] < near[0] && z < -0.235 ? 1 : 0, rag = fbm(x * 90 + 9, y * 90, z * 90, 3) - 0.5, low = y < 0.17 && (fore < 0.012 || hind < 0.012);
    let white = 0, shade = 1, len = 0.0115, comb = [0, -0.28, -1];
    white = Math.max(white, low && z > 0 ? 1 - smooth(0.046, 0.056, y + rag * 0.022) : 0, low && z < 0 ? 1 - smooth(0.05, 0.06, y + rag * 0.024) : 0);
    const bib = smooth(0.108, 0.128, z + rag * 0.03) * (1 - smooth(0.03, 0.04, X2 + rag * 0.02 + Math.max(0, y - 0.27) * 0.12)) * smooth(-0.1, 0.25, n[2] * 0.8 - n[1] * 0.7) * (fore < near[0] - 6e-3 ? 0 : 1);
    if (q < 0.125) white = Math.max(white, bib);
    white = Math.max(white, z < 0.13 && z > -0.11 && n[1] < -0.55 ? (1 - smooth(0.02, 0.03, X2 + rag * 0.02)) * (near[0] < hind ? 1 : 0) : 0);
    if (near[4] < 0.012 && q > 0.09) {
      const blaze = 1 - smooth(25e-4 + 4e-3 * smooth(0.425, 0.395, y), 6e-3 + 6e-3 * smooth(0.425, 0.395, y), X2 + rag * 5e-3);
      white = Math.max(white, smooth(0.318, 0.326, z + rag * 8e-3) * (1 - smooth(0.387, 0.3935, y + X2 * 0.22 + rag * 6e-3)), z > 0.315 && y < 0.438 ? blaze : 0, (1 - smooth(0.366, 0.374, y + X2 * 0.18 + rag * 6e-3)) * smooth(0.245, 0.265, z));
    }
    const tips = Math.max(low ? 1 - smooth(0.024, 0.034, y + rag * 0.02) : 0, q < 0.125 ? bib : 0, near[4] < 0.012 && q > 0.09 ? smooth(0.325, 0.34, z) * (1 - smooth(0.3745, 0.3805, y + X2 * 0.15 + rag * 5e-3)) : 0);
    if (z > 0.14 && q < 0.1) {
      comb = [x * 2, -1, -0.15];
      len = mix(len, 0.0175, bib);
    }
    if (n[1] < -0.5 && y > 0.15) len = 0.013;
    if (tail) {
      comb = [0, 0, -1];
      len = mix(0.014, 0.0195, smooth(-0.24, -0.36, z)) * mix(1, 0.8, smooth(-0.56, -0.6, z));
    }
    if (low || y < 0.17) {
      const k = smooth(0.17, 0.05, y);
      len = mix(88e-4, 34e-4, k);
      comb = [0, -1, z > 0 ? -0.15 : -0.1];
      if (y < 0.035) {
        comb = [0, -0.35, 1];
        len = 26e-4;
      }
      if (y < 6e-3) len = 0;
    }
    if (isHead > 0.4) {
      const d2 = Math.hypot(x, y - 0.388, z - 0.372), eye = Math.hypot(X2 - EYE.x, y - EYE.y, z - EYE.z);
      comb = [x * 1.2, (y - 0.392) * 1.1, z - 0.378];
      len = mix(14e-4, 62e-4, smooth(0.012, 0.085, d2));
      len = mix(len, 0.0125, smooth(0.04, 0.056, X2) * smooth(0.425, 0.385, y) * smooth(0.34, 0.3, z));
      len *= smooth(0.0168, 0.027, eye) * 0.9 + 0.1;
      if (eye < 0.0188) shade = 0.62;
      if (q < 0.12) len = Math.max(len, 85e-4);
    }
    len *= mix(0.34, 1, smooth(4e-3, 0.016, Math.abs(q - 0.076) + (near[0] < 4e-3 ? 0 : 1)));
    const nose = Math.hypot(x * 0.86, (y - 0.389) * 1.15, z - 0.3715);
    if (nose < 84e-4 && n[2] > -0.1 && y > 0.3825 - X2 * 0.1) {
      len = 0;
      white = 1;
    }
    const d = comb[0] * n[0] + comb[1] * n[1] + comb[2] * n[2];
    comb = [comb[0] - n[0] * d, comb[1] - n[1] * d, comb[2] - n[2] * d];
    const l = Math.hypot(...comb) || 1;
    const at = { x, y, z, X: X2, n, q, head: isHead > 0.5, leg: y < 0.17 && (fore < 0.01 || hind < 0.01), tail: !!tail, fore: fore < near[0], hind: hind < near[0], rag, white, tips };
    const id = push(p, n, (look) => {
      const c = look.paint(at);
      return [c[0] * shade, c[1] * shade, c[2] * shade];
    }, len, [comb[0] / l, comb[1] / l, comb[2] / l], KIND.FUR);
    bind();
    return id;
  };
  const paw = (y) => y < 0.046, H = h * 0.6, lap = 5e-3;
  polygonise(S, h, [-0.118, -0.012, -0.64], [0.118, 0.35, 0.25], (_x, y, z) => neck(y, z) < 0.076 + lap && (y > 0.046 - lap || z < -0.3), corner);
  polygonise(S, H, [-0.075, 0.3, 0.165], [0.075, 0.47, 0.385], (_x, y, z) => neck(y, z) > 0.076 - lap, corner);
  for (const [z0, z1] of [[0.095, 0.195], [-0.215, -0.105]]) polygonise(S, H, [-0.09, -6e-3, z0], [0.09, 0.056, z1], (_x, y) => paw(y - lap), corner);
  const yaw = 0.5, cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (const s of [-1, 1]) for (const inner of [0, 1]) {
    const nu = 12, nv = 9, base = S.pos.length / 3, at = (u, v) => {
      const a = (u * 2 - 1) * 1.45, w = 0.0245 * Math.pow(1 - v, 0.78) * (0.8 + 0.36 * smooth(0, 0.35, v)) * (inner ? 0.9 : 1) + 6e-4, e = Math.sin(a) * w, back = -(Math.cos(a) - 0.25) * w * 0.8 * (1 - v * 0.35) + inner * (22e-4 + 22e-4 * (1 - v)), up = v * 0.074 - 0.024 + 4e-3 * Math.abs(Math.sin(a)) * (1 - v), lean = 0.26 * up, X2 = EAR_AT[0] + e * cy + back * sy + lean, Z2 = EAR_AT[2] - e * sy + back * cy - 0.1 * up;
      return [X2 * s, EAR_AT[1] + up, Z2];
    };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = Math.min(0.995, j / nv), p = at(u, v), a = at(Math.min(1, u + 0.02), v), b = at(Math.max(0, u - 0.02), v), c = at(u, Math.min(0.995, v + 0.02)), d = at(u, Math.max(0, v - 0.02)), A = a.map((q, k) => q - b[k]), B = c.map((q, k) => q - d[k]);
      let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
      const l = (Math.hypot(...n) || 1) * s * (inner ? 1 : -1);
      n = [n[0] / l, n[1] / l, n[2] / l];
      const edge = 0.8 * smooth(0.72, 1, Math.max(Math.abs(u * 2 - 1), v)), hue = (l2) => {
        const K = hex(l2.ear);
        return inner ? [mix(P[0] * 0.74, K[0], edge), mix(P[1] * 0.74, K[1], edge), mix(P[2] * 0.78, K[2], edge)] : K;
      };
      push(p, n, hue, inner ? 0 : 34e-4, [0, 1, 0], inner ? KIND.BARE : KIND.FUR, inner);
      share.fill(0);
      share[J2.EAR + (s > 0 ? 1 : 0)] = smooth(-0.05, 0.22, j / nv) + 1e-3;
      share[J2.HEAD] = 1 - smooth(-0.05, 0.22, j / nv);
      bind();
    }
    const list2 = inner ? late : S.idx;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + nu + 1;
      if (s > 0 === !inner) list2.push(a, b, a + 1, a + 1, b, b + 1);
      else list2.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const furry = S.idx.length;
  S.idx.push(...late);
  late.length = 0;
  const cr = Math.cos(EYE.roll), sr = Math.sin(EYE.roll), ey = Math.cos(EYE.yaw), es = Math.sin(EYE.yaw), turn = (d, s) => {
    const a = d[0] * cr - d[1] * sr, b = d[0] * sr + d[1] * cr;
    return [(a * ey + d[2] * es) * s, b, d[2] * ey - a * es];
  };
  const grid = (nu, nv, fn, flip) => {
    const base = S.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const g2 = fn(i / nu, j / nv);
      push(g2.p, g2.n, g2.c, 0, g2.e, g2.kind, g2.x, g2.y);
      only(J2.HEAD);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + nu + 1;
      if (flip) S.idx.push(a, a + 1, b, a + 1, b + 1, b);
      else S.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  for (const s of [-1, 1]) {
    const C2 = [EYE.x * s, EYE.y, EYE.z], ball = (d, r) => {
      const q = turn(d, s);
      return [C2[0] + q[0] * r, C2[1] + q[1] * r, C2[2] + q[2] * r];
    };
    grid(20, 9, (u, v) => {
      const a = u * Math.PI * 2, t = v * 1.75, d = [Math.sin(a) * Math.sin(t), Math.cos(a) * Math.sin(t), Math.cos(t)], bulge = 1 + 0.05 * smooth(0.75, 0.2, t);
      return { p: ball(d, EYE.r * bulge), n: turn(d, s), c: [1, 1, 1], e: [d[0] * s, d[1], d[2]], kind: KIND.EYE, y: s > 0 ? 1 : 0 };
    }, s > 0);
    for (const up of [1, -1]) grid(16, 9, (u, v) => {
      const t = 0.1 + u * (Math.PI - 0.2), a = up * (mix(up > 0 ? 0.99 : 0.86, up > 0 ? 3 : 2.05, v) - 0.16 * Math.sin(t)), d = [Math.cos(t), Math.sin(t) * Math.sin(a), Math.sin(t) * Math.cos(a)], r = EYE.r * 1.05 + 11e-4 - 7e-4 * smooth(0.12, 0, v);
      const e = v < 0.12 ? 0.2 : 0.95;
      return { p: ball(d, r), n: turn(d, s), c: (l) => {
        const K = hex(l.rim);
        return [K[0] * e, K[1] * e, K[2] * e];
      }, e: [0, 1, 0], kind: KIND.LID, x: up > 0 ? 1 : 0, y: s > 0 ? 1 : 0 };
    }, s > 0 === up > 0);
  }
  const hair = (pts, r, c) => {
    const base = S.pos.length / 3;
    pts.forEach((p, i) => {
      const k = r * (1 - i / (pts.length - 1)) + 8e-5;
      for (let a = 0; a < 3; a++) {
        const t = a * 2.094, n = [0, Math.cos(t), Math.sin(t)];
        push([p[0], p[1] + n[1] * k, p[2] + n[2] * k], n, c, 0, [0, 1, 0], KIND.BARE, 1);
        only(J2.HEAD);
      }
    });
    for (let i = 0; i < pts.length - 1; i++) for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, o = base + i * 3;
      S.idx.push(o + a, o + b, o + a + 3, o + b, o + b + 3, o + a + 3);
    }
  };
  const pale = [0.96, 0.94, 0.95];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const row = i % 3, x0 = 0.0185 + 3e-3 * (i % 2), y0 = 0.3805 - row * 38e-4, z0 = 0.3585 - 2e-3 * (i >> 1), l = 0.058 + 0.016 * (i * 5 % 7) / 7, up = 0.13 - row * 0.12 + (i > 3 ? 0.05 : -0.03);
      hair(Array.from({ length: 8 }, (_, k) => {
        const t = k / 7;
        return [(x0 + l * t) * s, y0 + l * (up * t - 0.34 * t * t * 0.6), z0 - l * (0.18 * t + 0.28 * t * t)];
      }), 46e-5, pale);
    }
    for (let i = 0; i < 3; i++) hair(Array.from({ length: 6 }, (_, k) => {
      const t = k / 5;
      return [(0.022 + i * 4e-3 + 0.02 * t) * s, 0.4285 + 0.03 * t - 0.012 * t * t, 0.3315 - i * 2e-3 + 0.01 * t - 0.022 * t * t];
    }), 34e-5, pale);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
    const u = (i / 12 - 0.5) * 2, r1 = fbm(i * 3.7, 2, s), l = 0.014 + 0.01 * r1, x = EAR_AT[0] - 4e-3 + u * 0.0125, z = EAR_AT[2] + 0.012 - Math.abs(u) * 4e-3;
    for (const k of [0, 1]) hair(Array.from({ length: 5 }, (_, j) => {
      const t = j / 4;
      return [(x + (3e-3 + 7e-3 * u + k * 2e-3) * t) * s, EAR_AT[1] + 2e-3 + l * (t - 0.25 * t * t) - k * 3e-3, z + 7e-3 * t - 4e-3 * t * t + k * 2e-3];
    }), 6e-4, i % 3 ? [0.93, 0.88, 0.86] : [0.62, 0.56, 0.6]);
  }
  const mid = [0, 0.324, 0.204], ax = [0, 0.7071, 0.7071], b2 = [0, 0.7071, -0.7071], ringAt = (a) => {
    const d = [Math.sin(a), b2[1] * Math.cos(a), b2[2] * Math.cos(a)];
    let r = 0.02;
    for (let i = 0; i < 24; i++) {
      const f = field(mid[0] + d[0] * r, mid[1] + d[1] * r, mid[2] + d[2] * r);
      r += Math.max(4e-4, -f * 0.8);
      if (f > -4e-4) break;
    }
    return { p: [mid[0] + d[0] * r, mid[1] + d[1] * r, mid[2] + d[2] * r], d };
  };
  {
    const red = (k) => (l) => {
      const c = hex(l.collar);
      return [c[0] * (k ? 0.78 : 1), c[1] * (k ? 0.7 : 1), c[2] * (k ? 0.7 : 1)];
    }, nu = 36, prof = [[-62e-4, -1e-3], [-58e-4, 3e-3], [-46e-4, 42e-4], [46e-4, 42e-4], [58e-4, 3e-3], [62e-4, -1e-3]], base = S.pos.length / 3;
    for (let i = 0; i <= nu; i++) {
      const { p, d } = ringAt(i / nu * Math.PI * 2);
      prof.forEach(([u, v], k) => {
        const n = k === 0 || k === 5 ? [ax[0] * Math.sign(u), ax[1] * Math.sign(u), ax[2] * Math.sign(u)] : [d[0] + ax[0] * u * 70, d[1] + ax[1] * u * 70, d[2] + ax[2] * u * 70], l = Math.hypot(...n), q = [p[0] + ax[0] * u + d[0] * v, p[1] + ax[1] * u + d[1] * v, p[2] + ax[2] * u + d[2] * v];
        weigh(mid[0] + d[0] * 0.05, p[1], p[2]);
        push(q, [n[0] / l, n[1] / l, n[2] / l], red(+(k === 1 || k === 4)), 0, [0, 1, 0], KIND.BARE, 3);
        share.fill(0);
        share[J2.NECK] = 1;
        bind();
      });
    }
    const m = prof.length;
    for (let i = 0; i < nu; i++) for (let k = 0; k < m - 1; k++) {
      const a = base + i * m + k, b = a + m;
      S.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  {
    const g2 = hex(COAT.gold), { p, d } = ringAt(Math.PI), C2 = [0, p[1] + d[1] * 0.0115 - 85e-4, p[2] + d[2] * 0.0115], base = S.pos.length / 3, nu = 14, nv = 10;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const t = j / nv * Math.PI, a = i / nu * Math.PI * 2, n = [Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)], r = 0.01 * (1 + 0.05 * Math.exp(-((t - 1.55) ** 2) * 60)), slit = t > 1.9 && Math.abs(Math.sin(a)) < 0.28 ? 0.25 : 1;
      push([C2[0] + n[0] * r, C2[1] + n[1] * r, C2[2] + n[2] * r], n, [g2[0] * slit, g2[1] * slit, g2[2] * slit], 0, [0, 1, 0], KIND.BARE, 4);
      only(J2.NECK);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + nu + 1;
      S.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE4.BufferGeometry(), i8 = (a, n, pad = false) => {
    const c = a.length / n, o = new Int8Array(c * 4);
    for (let i = 0; i < c; i++) for (let k = 0; k < n; k++) o[i * 4 + k] = Math.round(clamp(a[i * n + k], -1, 1) * 127);
    void pad;
    return new THREE4.BufferAttribute(o, 4, true);
  };
  g.setAttribute("position", new THREE4.BufferAttribute(new Float32Array(S.pos), 3));
  g.setAttribute("normal", i8(S.nor, 3));
  g.setAttribute("aComb", i8(S.comb, 3));
  g.setAttribute("aJoint", new THREE4.BufferAttribute(new Uint8Array(S.joint), 4));
  g.setAttribute("aWeight", new THREE4.BufferAttribute(new Uint8Array(S.weight), 4, true));
  g.setAttribute("aInfo", new THREE4.BufferAttribute(new Uint8Array(S.info), 4));
  g.setIndex(S.pos.length / 3 > 65535 ? new THREE4.BufferAttribute(new Uint32Array(S.idx), 1) : new THREE4.BufferAttribute(new Uint16Array(S.idx), 1));
  const byte = (v) => Math.round(clamp(v) * 255), paint = S.col.map((c, i) => {
    const o = new Uint8Array(S.len.length * 4);
    for (let k = 0; k < S.len.length; k++) {
      for (let j = 0; j < 3; j++) o[k * 4 + j] = byte(c[k * 3 + j]);
      o[k * 4 + 3] = byte(S.len[k] * looks[i].long);
    }
    return o;
  });
  return { geo: g, furry, paint, nor: S.nor, idx: S.idx, info: S.info };
}
var late = [];
var VERT = (
  /* glsl */
  `
  attribute vec4 aComb,aJoint,aWeight,aInfo; attribute vec2 aAt;   // aAt: which cat, and how far up its fur
  uniform sampler2D uRig,uFur; uniform int uRows;   // a line for each cat: three numbers by four for every joint, then how it looks right now; and the colours of all coats, point by point
  #ifdef FUR
    varying float vH;
  #endif
  varying vec3 vN,vW,vO,vT,vLamp; varying vec4 vCol; varying vec3 vE; flat varying vec3 vKind; flat varying vec4 vLook; flat varying vec3 vIris0,vIris1,vNose;
  #define ROW(j) texelFetch(uRig,ivec2(j,cat),0)
  void main(){ int cat=int(aAt.x+.5); vec3 p=position, n=normal; int kind=int(aInfo.x+.5); vKind=aInfo.xyz; vE=aComb.xyz; vec4 lit=ROW(84); vLook=ROW(85); float uLid=lit.w, uPuff=vLook.w; vec4 i0=ROW(86), i1=ROW(87), no=ROW(88); vIris0=i0.xyz; vIris1=i1.xyz; vNose=no.xyz;
    vec4 aCol=texelFetch(uFur,ivec2(gl_VertexID&255,(gl_VertexID>>8)+cat*uRows),0);
    if(kind==3){ float s=aInfo.z>.5?1.:-1.; vec3 c=vec3(${EYE.x}*s,${EYE.y},${EYE.z}), a=vec3(${(Math.cos(EYE.roll) * Math.cos(EYE.yaw)).toFixed(4)},s*${Math.sin(EYE.roll).toFixed(4)},-s*${(Math.cos(EYE.roll) * Math.sin(EYE.yaw)).toFixed(4)});
      float t=uLid*(aInfo.y>.5?1.42:-.46), k=cos(t), q=sin(t); vec3 d=p-c; p=c+d*k+cross(a,d)*q+a*dot(a,d)*(1.-k); n=n*k+cross(a,n)*q+a*dot(a,n)*(1.-k); }   // the lids roll over the eye
    ivec4 J=ivec4(aJoint+.5)*3; vec4 r0=ROW(J.x)*aWeight.x, r1=ROW(J.x+1)*aWeight.x, r2=ROW(J.x+2)*aWeight.x;
    if(aWeight.y>0.){ r0+=ROW(J.y)*aWeight.y; r1+=ROW(J.y+1)*aWeight.y; r2+=ROW(J.y+2)*aWeight.y; } if(aWeight.z>0.){ r0+=ROW(J.z)*aWeight.z; r1+=ROW(J.z+1)*aWeight.z; r2+=ROW(J.z+2)*aWeight.z; } if(aWeight.w>0.){ r0+=ROW(J.w)*aWeight.w; r1+=ROW(J.w+1)*aWeight.w; r2+=ROW(J.w+2)*aWeight.w; }
    mat3 B=mat3(r0.x,r1.x,r2.x,r0.y,r1.y,r2.y,r0.z,r1.z,r2.z); float size=length(B[1]), len=aCol.a*${LONGEST}*size;
    vec3 w=B*p+vec3(r0.w,r1.w,r2.w), N=normalize(B*n), T=normalize(B*aComb.xyz+1e-5);
    #ifdef FUR
      float h=aAt.y; vH=h; w+=len*(N*(h-.30*h*h)+T*.62*h*h); N=normalize(N+T*.25*h);
    #else
      if(kind==0) w+=N*len*uPuff;
    #endif
    vN=N; vT=T; vW=w; vO=position; vCol=aCol; vLamp=lit.rgb*(.42+.16*N.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`
);
var FRAG = (
  /* glsl */
  `
  uniform vec3 uHaze; uniform float uCell,uNight; varying vec3 vN,vW,vO,vT,vLamp; varying vec4 vCol; varying vec3 vE; flat varying vec3 vKind; flat varying vec4 vLook; flat varying vec3 vIris0,vIris1,vNose;   // vLook: where it looks, its pupils, how much its coat stands out without shells
  #ifdef FUR
    varying float vH;
  #endif
  ${SHADOW_GLSL} ${HOUSE_LIGHT}
  float h3(vec3 p){ p=fract(p*vec3(.1031,.1130,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
  vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  /* light on hair: it runs along the strand, so the shine is a band across the lie of the coat */
  vec3 coat(vec3 c,vec3 N,vec3 T,vec3 V,float h,float own){
    vec3 L=lightAt(N,vW,vLamp); float soft=smoothstep(-.35,.75,dot(N,uKey)); L=mix(L,L*mix(.84,1.08,soft),.8); c*=.86+.28*own; c=c*L*mix(.50,1.10,h); float dark=1.-dot(c,vec3(.33));
    vec3 H=normalize(uKey+V); float th=dot(T,H), s=sqrt(max(0.,1.-th*th)), band=pow(s,26.)*smoothstep(-.1,.4,dot(N,uKey)), wide=pow(s,7.); vec3 up=normalize(V+vec3(0.,1.,0.)); float tu=dot(T,up), lamp=pow(sqrt(max(0.,1.-tu*tu)),18.)*max(0.,N.y*.6+.4);
    c+=dark*h*(vec3(.30,.27,.26)*band*(.18+.82*sunlit)*uKeyCol+vec3(.060,.058,.075)*wide+vLamp*.11*lamp); float rim=pow(1.-clamp(dot(N,V),0.,1.),3.); return c+rim*h*dark*mix(uHaze,uShadeCol,.55)*.20; }
  void main(){ vec3 N=normalize(vN), T=normalize(vT), V=normalize(cameraPosition-vW), c=vCol.rgb; int kind=int(vKind.x+.5); vec2 uGaze=vLook.xy; float uPupil=vLook.z, uPuff=vLook.w;
    #ifdef FUR
      if(vCol.a<.018) discard;
      vec3 q=vO/(uCell*(vO.y>.34?.74:1.)), i=floor(q), o=.5+(h33(i)-.5)*.72; float own=h3(i+5.), d=length(q-i-o), tall=.50+.50*own; if(vH>tall) discard; float r=mix(.66,.16,vH/tall); if(d>r) discard;
      c=coat(c*(1.+.10*(vn3(vO*55.)-.5)),N,T,V,.30+.70*vH,own);
    #else
      if(kind==1){ if(!gl_FrontFacing) discard;
        vec3 e=normalize(vE); vec2 p=e.xy-uGaze+vec2(vKind.z>.5?.20:-.20,0.); float r=length(p)/.92, a=atan(p.y,p.x), f=vn3(vec3(a*9.,r*3.,2.))*.6+vn3(vec3(a*23.,r*5.,7.))*.4;
        vec3 iris=mix(vIris0,vIris1,smoothstep(.25,.90,r+.18*(f-.5))); iris*=.78+.45*f; iris*=1.-.55*smoothstep(.78,.98,r); iris*=mix(.62,1.12,smoothstep(.55,-.45,e.y));
        float w=mix(.085,.60,uPupil), t=mix(.66,.62,uPupil), pu=length(p/vec2(w*(1.-.55*(p.y*p.y)/(t*t)*(1.-uPupil)),t)); c=mix(vec3(.045,.035,.055),iris,smoothstep(.93,1.07,pu)); c=mix(c,vec3(.07,.05,.07),smoothstep(.96,1.04,r));
        vec3 L=lightAt(N,vW,vLamp); c*=L*1.06; vec3 R=reflect(-V,N); float sky=smoothstep(.05,.5,R.y); c+=sky*.14*mix(vec3(.75,.88,1.),vec3(.25,.30,.5),uNight); float k=dot(R,normalize(uKey+vec3(0.,.25,0.))); c+=smoothstep(.930,.950,k)*vec3(.95); c+=smoothstep(.975,.985,dot(R,normalize(vec3(-.5,.35,.8)+V*.3)))*.35; c+=iris*.10*uNight*smoothstep(.93,1.1,pu)*step(r,.97); }
      else if(kind==2){ int m=int(vKind.y+.5); if(!gl_FrontFacing) N=-N; vec3 L=lightAt(N,vW,vLamp); c*=L; vec3 H=normalize(uKey+V), R=reflect(-V,N); float nh=max(0.,dot(N,H));
        if(m==1) c*=.88+.20*vn3(vO*420.); else if(m==2) c=c*(.90+.20*vn3(vO*900.))+(.05+.35*pow(nh,40.)*sunlit+.10*smoothstep(.2,.8,R.y))*uKeyCol; else if(m==3) c=c*(.90+.18*vn3(vO*650.))+.16*pow(nh,22.)*uKeyCol*sunlit; else c=c*(.55+.75*smoothstep(-.2,.7,R.y))+vec3(1.,.93,.70)*(.75*pow(nh,60.)*sunlit+.30*smoothstep(.55,.60,R.y)*(1.-smoothstep(.74,.80,R.y))); }
      else { float own=vn3(vO*vec3(420.,300.,300.)); if(kind==3){ vec3 h=vO*vec3(1500.,260.,700.); c=coat(c*(.72+.60*vn3(h)),N,T,V,.50,own); }   // short fine hair, no gloss
        else { c=coat(c,N,T,V,mix(.34,.88,uPuff),mix(.5,own,.9));
          if(vO.z>.360){ float up=(vO.y-.3828)/.0125, w=mix(.0016,.0094,smoothstep(-.1,.75,up)), m=(1.-smoothstep(w-.0008,w+.0008,abs(vO.x)))*smoothstep(0.,.10,up)*(1.-smoothstep(.92,1.05,up+abs(vO.x)*18.)); if(m>0.){ vec3 pk=vNose*(.90+.18*vn3(vO*900.))*lightAt(N,vW,vLamp); pk*=1.-.55*(1.-smoothstep(.0009,.0021,length(vec2(abs(vO.x)-.0042,(vO.y-.3868)*1.5)))); pk*=1.-.35*(1.-smoothstep(.0002,.0008,abs(vO.x)))*step(vO.y,.3885); pk+=.34*pow(max(0.,dot(N,normalize(uKey+V))),30.)*uKeyCol+.10*smoothstep(.3,.8,reflect(-V,N).y); c=mix(c,pk,m); } }
          if(vO.z>.335&&vO.y<.3850&&vO.y>.352){ float x=abs(vO.x), m=x<.0005?0.:0.; float cut=vO.y>.3765?x:abs(vO.y-(.3765-.0062*smoothstep(0.,.010,x)+.0020*smoothstep(.010,.019,x)))+max(0.,x-.0185); float w=max(.00075,fwidth(vO.y)*.6); c=mix(c*vec3(.30,.20,.22),c,smoothstep(w*.5,w*1.7,cut+m)); vec2 dots=vec2(mod(x-.0095,.0040)-.0020,mod(vO.y-.3795+.0009,.0036)-.0018); if(x>.0095&&x<.0215&&vO.y<.3835&&vO.y>.3715&&vO.z>.350) c*=mix(.55,1.,smoothstep(.0003,.0007,length(dots))); } } }
    #endif
    gl_FragColor=vec4(c,1.); }`
);
var CatSlot = class {
  constructor(look, bones) {
    this.look = look;
    this.bones = bones;
  }
  look;
  bones;
  /** in the picture at all */
  on = false;
  lit = new THREE4.Vector3();
  lid = 0;
  puff = 0;
  pupil = 0.2;
  gaze = new THREE4.Vector2();
  /** how many shells of fur, and from how far away they are seen */
  layers = 0;
  far = 2;
};
var WIDE = 89;
var DEEP = 18;
var FAR = [[1.25, 0.0125], [3.4, 0.021]];
function thin(pos, nor, info, idx, cell, all) {
  const n = pos.length / 3, to = new Int32Array(n), lead = /* @__PURE__ */ new Map(), key = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const kind = info[i * 4];
    if (kind !== KIND.FUR && !all) {
      to[i] = i;
      key[i] = -1;
      continue;
    }
    const c = kind === KIND.EYE || kind === KIND.LID ? cell * 0.45 : cell;
    let k = kind * 8 + info[i * 4 + 1], off = 0;
    for (let a = 0; a < 3; a++) {
      const v = pos[i * 3 + a] / c, f = Math.floor(v);
      k = (k * 512 + f + 256) * 2 + (nor[i * 3 + a] > 0 ? 1 : 0);
      off += (v - f - 0.5) ** 2;
    }
    key[i] = k;
    const l = lead.get(k);
    if (!l) lead.set(k, { i, off });
    else if (off < l.off) {
      l.i = i;
      l.off = off;
    }
  }
  for (let i = 0; i < n; i++) if (key[i] >= 0) to[i] = lead.get(key[i]).i;
  const out = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = to[idx[t]], b = to[idx[t + 1]], c = to[idx[t + 2]];
    if (a !== b && b !== c && a !== c) out.push(a, b, c);
  }
  return out;
}
var CatCoats = class {
  constructor(J2, light, looks, defines = {}, rich = 1) {
    this.looks = looks;
    this.rich = rich;
    const { geo, furry, paint, nor, idx, info } = buildCatSkin(J2, looks, rich > 0.7 ? 74e-4 : 92e-4), n = geo.attributes.position.count, rows = Math.ceil(n / 256), pos = geo.attributes.position.array;
    this.data = new Float32Array(WIDE * looks.length * 4);
    this.rig = new THREE4.DataTexture(this.data, WIDE, looks.length, THREE4.RGBAFormat, THREE4.FloatType);
    looks.forEach((l, i) => {
      const o = i * WIDE * 4;
      [l.eyes[0], l.eyes[1], l.nose].forEach((c, k) => this.data.set(hex(c), o + (86 + k) * 4));
    });
    const all = new Uint8Array(256 * rows * looks.length * 4);
    paint.forEach((p, i) => all.set(p, 256 * rows * 4 * i));
    this.coats = new THREE4.DataTexture(all, 256, rows * looks.length);
    this.coats.needsUpdate = true;
    const lists = [Array.from(idx), ...FAR.map(([, c], i) => thin(pos, nor, info, idx, c, i > 0))], furs = [idx.slice(0, furry), ...FAR.map(([, c]) => thin(pos, nor, info, idx.slice(0, furry), c, true))];
    const body = (list2, most) => {
      const at = new THREE4.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE4.DynamicDrawUsage);
      this.bodies.push({ at, lods: list2.map(order).map((l) => {
        const g = new THREE4.InstancedBufferGeometry();
        for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
        g.setIndex(n > 65535 ? new THREE4.BufferAttribute(l, 1) : new THREE4.BufferAttribute(new Uint16Array(l), 1));
        g.setAttribute("aAt", at);
        g.instanceCount = 0;
        return g;
      }) });
    };
    body(lists, looks.length);
    body(furs, looks.length * DEEP);
    body(furs, looks.length * DEEP);
    const make = (k, d, order2, side) => {
      const m = new THREE4.Mesh(this.bodies[k].lods[0], new THREE4.ShaderMaterial({ uniforms: { ...light, uRig: { value: this.rig }, uFur: { value: this.coats }, uRows: { value: rows }, uCell: this.cells[k] }, vertexShader: VERT, fragmentShader: FRAG, defines: { ...defines, ...d }, side }));
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.renderOrder = order2;
      return m;
    };
    this.skin = make(0, {}, 0.3, THREE4.DoubleSide);
    this.fur = [make(1, { FUR: "" }, 0.31, THREE4.FrontSide), make(2, { FUR: "" }, 0.31, THREE4.FrontSide)];
  }
  looks;
  rich;
  skin;
  /** the fur of those close by, and of those further off */
  fur;
  slots = [];
  rig;
  data;
  coats;
  cells = [{ value: 16e-4 }, { value: 16e-4 }, { value: 16e-4 }];
  bodies = [];
  near = [];
  get meshes() {
    return [this.skin, ...this.fur];
  }
  add(bones) {
    const s = new CatSlot(this.looks[this.slots.length], bones);
    this.slots.push(s);
    return s;
  }
  /** How much fur is worth drawing from `far` metres away. */
  reach(s, far) {
    s.far = far;
    s.layers = far > 9 ? 0 : Math.max(1, Math.round((far < 1.3 ? DEEP : far < 2.6 ? 13 : far < 4.6 ? 9 : 6) * (this.rich > 0.7 ? 1 : 0.5)));
    s.puff = s.layers ? 0 : 0.55;
  }
  /** Once a frame, after the cats have moved. `px`: how wide a pixel is, a metre away. */
  update(px) {
    const { near: near2, data, slots } = this;
    near2.length = 0;
    for (const s of slots) if (s.on) near2.push(s);
    near2.sort((a, b) => a.far - b.far);
    this.skin.visible = near2.length > 0;
    const lod = (far) => far > FAR[1][0] ? 2 : far > FAR[0][0] ? 1 : 0;
    for (const f of this.fur) f.visible = false;
    if (!near2.length) return;
    for (const s of near2) {
      let o = slots.indexOf(s) * WIDE * 4;
      for (const { elements: e } of s.bones) for (let r = 0; r < 3; r++) {
        data[o++] = e[r];
        data[o++] = e[r + 4];
        data[o++] = e[r + 8];
        data[o++] = e[r + 12];
      }
      data[o++] = s.lit.x;
      data[o++] = s.lit.y;
      data[o++] = s.lit.z;
      data[o++] = s.lid;
      data[o++] = s.gaze.x;
      data[o++] = s.gaze.y;
      data[o++] = s.pupil;
      data[o] = s.puff;
    }
    this.rig.needsUpdate = true;
    const [body, ...fur] = this.bodies;
    near2.forEach((s, i) => body.at.setXY(i, slots.indexOf(s), 0));
    body.at.needsUpdate = true;
    this.skin.geometry = body.lods[lod(near2[0].far)];
    this.skin.geometry.instanceCount = near2.length;
    const tall = near2.filter((s) => s.layers), groups = [tall.filter((s) => s.far <= FAR[0][0]), tall.filter((s) => s.far > FAR[0][0])], much = tall.reduce((a, s) => a + s.layers, 0), thrift = much > 34 ? 34 / much : 1;
    groups.forEach((g, k) => {
      if (!g.length) return;
      const f = fur[k];
      let n = 0;
      for (const s of g) {
        const l = Math.max(Math.min(s.layers, 5), Math.round(s.layers * thrift));
        for (let i = 1; i <= l; i++) f.at.setXY(n++, slots.indexOf(s), i / l);
      }
      f.at.needsUpdate = true;
      const q = this.fur[k];
      q.visible = true;
      q.geometry = f.lods[lod(g[0].far)];
      q.geometry.instanceCount = n;
      let cell = 155e-5;
      while (cell < px * g[0].far * 1.5 && cell < 6e-3) cell *= 1.6;
      this.cells[k + 1].value = cell;
    });
  }
  dispose() {
    for (const b of this.bodies) for (const g of b.lods) g.dispose();
    this.rig.dispose();
    this.coats.dispose();
    for (const m of this.meshes) {
      m.material.dispose();
      m.removeFromParent();
    }
  }
};

// src/world/catBody.ts
var J = { HIPS: 0, MID: 1, CHEST: 2, NECK: 3, HEAD: 4, TAIL: 5, EAR: 10, EYES: 12, LIDS: 13, FORE: 14, HIND: 20 };
var CAT_BONES = 28;
var HIPS = [0, 0.262, -0.15];
var MID = [0, 0.264, -0.015];
var CHEST = [0, 0.262, 0.115];
var NECK = [0, 0.312, 0.195];
var HEAD = [0, 0.368, 0.25];
var TAIL2 = [0, 0.288, -0.236];
var SEG2 = 0.072;
var FORE = [[0.05, 0.228, 0.125], [0.05, 0.135, 0.082], [0.05, 0.022, 0.135]];
var HIND = [[0.052, 0.238, -0.16], [0.06, 0.15, -0.098], [0.056, 0.082, -0.2], [0.056, 0.015, -0.172]];
var TAU2 = Math.PI * 2;
var rad = (d) => d * Math.PI / 180;
var clamp2 = (x, a, b) => Math.max(a, Math.min(b, x));
var mix2 = (a, b, t) => a + (b - a) * t;
var smooth2 = (a, b, x) => {
  const t = clamp2((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
var STAND = { hy: 0.262, hz: -0.15, hp: 0, mp: 0, cp: 0, np: 0, ep: 0, hw: 0, mw: 0, cw: 0, nw: 0, ew: 0, roll: 0, ox: 0, fz: 0.138, fx: 1, ft: 0, lift: 0, bz: -0.172, bx: 1, bt: 0, flat: 0, tp: -14, tc: 13, tw: 0, ts: 0, wag: 1, ears: 0, eyes: 1 };
var SIT = { ...STAND, hy: 0.096, hz: -0.098, hp: 48, mp: 47, cp: 34, np: 8, ep: 2, fz: 0.118, fx: 0.86, bz: 0.02, bx: 1.35, flat: 62, tp: 6, tc: 0, tw: 34, ts: 31, wag: 0.5 };
var POSES = {
  stand: STAND,
  sit: SIT,
  walk: { ...STAND, ep: -4 },
  happy: { ...STAND, tp: 66, tc: -9, ep: 6, wag: 1.3 },
  run: { ...STAND, hy: 0.246, tp: 4, tc: 4, wag: 0.4, ears: 0.25, np: -8 },
  loaf: { ...STAND, hy: 0.094, hz: -0.12, hp: 4, mp: 6, cp: 4, np: 14, ep: 0, ft: 1, bt: 1, flat: 84, tp: -40, tc: 14, tw: 30, ts: 32, wag: 0.5 },
  sleep: { ...STAND, hy: 0.084, hz: -0.11, hp: 0, mp: 0, cp: -6, np: -34, ep: -24, hw: 0, mw: 68, cw: 142, nw: 206, ew: 240, ox: -0.106, ft: 1, bt: 1, flat: 84, tp: -30, tc: 10, tw: -52, ts: -40, wag: 0, ears: 0.3, eyes: 0 },
  eat: { ...STAND, hy: 0.2, hz: -0.15, hp: -3, mp: -13, cp: -20, np: -66, ep: -30, fz: 0.12, fx: 1.15, bz: -0.13, bx: 1.2, flat: 22, tp: -16, tc: 8, wag: 0.4, ears: 0.12 },
  groom: { ...SIT, cp: 27, np: -14, ep: -30, lift: 1, eyes: 0.25, wag: 0.2 },
  stretch: { ...STAND, hy: 0.284, hz: -0.15, hp: -24, mp: -33, cp: -22, np: 22, ep: 18, fz: 0.262, fx: 1.2, tp: 48, tc: -6, eyes: 0.1, wag: 0.2 },
  crouch: { ...STAND, hy: 0.165, hp: 6, mp: 4, cp: 2, np: -2, ep: 6, fz: 0.13, bz: -0.12, flat: 40, tp: -6, tc: 2, ears: 0.1 },
  leap: { ...STAND, hp: 4, fz: 0.235, bz: -0.285, flat: -40, tp: 12, tc: 4, ears: 0.3, wag: 0 },
  duck: { ...STAND, hy: 0.218, hp: -2, cp: -3, np: -46, ep: -4, ears: 0.75, flat: 14, tp: -8, tc: 2, wag: 0 },
  rub: { ...STAND, hy: 0.272, hp: 8, mp: 2, cp: -4, np: 20, ep: 22, tp: 72, tc: -10, eyes: 0, wag: 1.4 },
  /** lying on his arm, front paws over it */
  held: { ...STAND, hy: 0.12, hz: -0.12, hp: 10, mp: 8, cp: 10, np: 14, ep: -2, ft: 0.55, bt: 0.85, fz: 0.15, fx: 0.8, flat: 60, tp: -66, tc: -4, tw: 10, ts: 6, wag: 0.5, ears: 0.08 },
  ride: { ...SIT, hy: 0.092, hp: 40, mp: 38, cp: 26, np: 4, ep: 0, bz: -0.01, bx: 1, fx: 0.7, tw: 14, ts: 10, tp: -2, ears: 0.5, wag: 0.8 }
};
var KEYS = Object.keys(STAND);
var X = new THREE5.Vector3(1, 0, 0);
var Y = new THREE5.Vector3(0, 1, 0);
var Z = new THREE5.Vector3(0, 0, 1);
var ONE = new THREE5.Vector3(1, 1, 1);
var sub = (a, b) => new THREE5.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
var CatRig = class {
  bones = Array.from({ length: CAT_BONES }, () => new THREE5.Matrix4());
  /** where its head is, in the world */
  face = new THREE5.Vector3();
  /** Where the cat stands and which way it faces. */
  root = new THREE5.Matrix4();
  pose = "sit";
  /** how fast it is really moving, metres per second before scaling */
  speed = 0;
  /** turning on the spot */
  turning = 0;
  /** Where to look, relative to straight ahead: sideways and up, in radians. */
  look = { yaw: 0, pitch: 0 };
  /** licking, lapping or crunching */
  busy = 0;
  /** eyes half shut with pleasure */
  content = false;
  S = { ...POSES.sit };
  ph = 0;
  go = 0;
  trot = 0;
  dash = 0;
  lk = { yaw: 0, pitch: 0 };
  t = 0;
  blink = 2;
  twitch = 3;
  tw = 0;
  side = 1;
  q = Array.from({ length: 5 }, () => new THREE5.Quaternion());
  p = Array.from({ length: 5 }, () => new THREE5.Vector3());
  tailA = new Float32Array(10);
  m = new THREE5.Matrix4();
  n = new THREE5.Matrix4();
  a = new THREE5.Quaternion();
  v = Array.from({ length: 9 }, () => new THREE5.Vector3());
  link = [sub(MID, HIPS), sub(CHEST, MID), sub(NECK, CHEST), new THREE5.Vector3(0, 0.04, 0.04)];
  big = new THREE5.Vector3(1.1, 1.1, 1.1);
  /** the eyelids, 0 open to 1 shut, and where the eyes look inside their sockets */
  lid = 0;
  gaze = new THREE5.Vector2();
  /** Take the pose at once, without melting into it. */
  snap(name) {
    this.pose = name;
    Object.assign(this.S, POSES[name]);
    this.tailA.fill(NaN);
  }
  /** Where a joint is: a turn `q` about the point `at`, which was `rest` when the cat was modelled. */
  set(i, at, q, rest, scale = ONE) {
    this.bones[i].copy(this.root).multiply(this.m.compose(at, q, scale)).multiply(this.n.makeTranslation(-rest[0], -rest[1], -rest[2]));
  }
  turn(out, yaw, pitch, roll = 0) {
    return out.setFromAxisAngle(Y, yaw).multiply(this.a.setFromAxisAngle(X, -pitch)).multiply(this.a.setFromAxisAngle(Z, roll));
  }
  update(dt, rate = 7) {
    dt = Math.max(0, dt);
    const S = this.S, T = POSES[this.pose], e = (k2) => 1 - Math.exp(-k2 * dt), k = e(rate);
    for (const n of KEYS) S[n] += (T[n] - S[n]) * (n === "eyes" ? e(14) : k);
    this.t += dt;
    const t = this.t;
    const v = Math.max(this.speed, Math.min(0.45, Math.abs(this.turning) * 0.1)), moving = v > 0.04;
    this.go += ((moving ? 1 : 0) - this.go) * e(moving ? 12 : 9);
    this.trot += (smooth2(1, 1.7, v) - this.trot) * e(6);
    this.dash += (smooth2(2.6, 3.8, v) - this.dash) * e(6);
    const go = this.go, tr = this.trot * (1 - this.dash), da = this.dash, low = go * (1 - Math.max(S.ft, S.bt));
    const duty = mix2(mix2(0.64, 0.5, this.trot), 0.36, da), reach = mix2(mix2(clamp2(0.09 + v * 0.13, 0.09, 0.215), 0.235, this.trot), 0.29, da), T0 = clamp2(reach / (duty * Math.max(v, 0.12)), 0.15, 1.3);
    this.ph = (this.ph + dt / T0 * (moving || go > 0.05 ? 1 : 0)) % 1;
    const ph = this.ph, flex = Math.cos((ph - 0.16) * TAU2) * da * go;
    const off = [mix2(mix2(0.25, 0.5, this.trot), 0.5, da), mix2(mix2(0.75, 1, this.trot), 0.6, da), 0, mix2(0.5, 0.11, da)];
    const sway = Math.sin(ph * TAU2) * low * (1 - da), bob = low * (mix2(45e-4, 0.01, tr) * Math.sin(ph * TAU2 * 2 + 0.6) * (1 - da) + da * (0.03 * Math.sin((ph + 0.02) * TAU2) + 0.012));
    const breath = Math.sin(t * (S.eyes < 0.4 && S.bt > 0.5 ? 1.9 : 2.7)) * (1 - go), lk = this.lk;
    lk.yaw += (clamp2(this.look.yaw, -1.25, 1.25) - lk.yaw) * e(6);
    lk.pitch += (clamp2(this.look.pitch, -0.5, 0.8) - lk.pitch) * e(6);
    const pitch = [S.hp + flex * 15 + sway * 1.2, S.mp + flex * 2, S.cp - flex * 15, S.np - flex * 6, S.ep + (Math.sin(t * 9) * 5 + 2) * this.busy], yaw = [S.hw + sway * 5, S.mw, S.cw - sway * 4, S.nw, S.ew], P = this.p, Q = this.q, side = this.side;
    P[0].set(S.ox * side, S.hy + bob + breath * 12e-4, S.hz);
    for (let i = 0; i < 5; i++) {
      this.turn(Q[i], rad(yaw[i]) * side + (i === 3 ? lk.yaw * 0.42 : i === 4 ? lk.yaw : 0), rad(pitch[i]) + (i === 3 ? lk.pitch * 0.35 : i === 4 ? lk.pitch : 0), i < 3 ? rad(S.roll) + (i ? -1 : 1) * sway * 0.05 : i === 4 ? lk.yaw * -0.12 : 0);
      if (i < 4) P[i + 1].copy(this.link[i]).applyQuaternion(Q[i]).add(P[i]);
    }
    if (da * go > 0.01 || S.np < -40) {
      const y = P[4].y;
      if (y < 0.055) P[4].y = 0.055;
    }
    const swell = this.v[0].set(1 + breath * 0.012, 1 + breath * 0.016, 1);
    this.set(J.HIPS, P[0], Q[0], HIPS);
    this.set(J.MID, P[1], Q[1], MID, swell);
    this.set(J.CHEST, P[2], Q[2], CHEST, swell);
    this.set(J.NECK, P[3], Q[3], NECK);
    this.set(J.HEAD, P[4], Q[4], HEAD, this.big);
    this.face.copy(this.v[1].set(0, 0.405, 0.33).applyMatrix4(this.bones[J.HEAD]));
    this.legs(S, ph, duty, reach, off, low, da);
    {
      const at = this.v[2].set(TAIL2[0] - HIPS[0], TAIL2[1] - HIPS[1], TAIL2[2] - HIPS[2]).applyQuaternion(Q[0]).add(P[0]), A = this.tailA, wag = S.wag * (1 - da * 0.6);
      for (let i = 0; i < 5; i++) {
        const tp = rad(S.tp + S.tc * i) + Math.sin(t * 1.3 - i * 0.7) * 0.05 * wag, ty = (rad(S.tw + S.ts * i) + rad(S.hw)) * side + Math.sin(t * 2.1 - i * 0.85) * 0.075 * (i + 0.6) * wag + sway * 0.1 * i, r = e(11 - i * 1.5);
        if (Number.isNaN(A[i])) {
          A[i] = tp;
          A[i + 5] = ty;
        }
        A[i] += (tp - A[i]) * r;
        A[i + 5] += (ty - A[i + 5]) * r;
        const next = at.y + Math.sin(A[i]) * SEG2, floor = 0.021;
        let p = A[i];
        if (next < floor) p = Math.asin(clamp2((floor - at.y) / SEG2, -1, 1));
        const q = this.a.clone().setFromAxisAngle(Y, A[i + 5]).multiply(new THREE5.Quaternion().setFromAxisAngle(X, p));
        this.set(J.TAIL + i, at, q, [0, TAIL2[1], TAIL2[2] - SEG2 * i]);
        at.add(this.v[3].set(0, 0, -SEG2).applyQuaternion(q));
      }
    }
    this.twitch -= dt;
    if (this.twitch < 0) {
      this.twitch = 1.5 + Math.random() * 5;
      this.tw = Math.random() < 0.5 ? -1 : 1;
    }
    const flick = Math.max(0, 0.18 - Math.abs((this.twitch % 5 + 5) % 5 - 0.2)) * 5;
    for (const s of [-1, 1]) {
      const i = s < 0 ? 0 : 1, at = this.v[4].set(EAR_AT[0] * s, EAR_AT[1], EAR_AT[2]), piv = [at.x, at.y, at.z];
      this.bones[J.EAR + i].copy(this.bones[J.HEAD]).multiply(this.m.compose(at, this.a.setFromEuler(EU.set(-S.ears * 0.95, -s * S.ears * 0.5, -s * (S.ears * 0.55 + (this.tw === s ? flick * 0.35 : 0)))), ONE)).multiply(this.n.makeTranslation(-piv[0], -piv[1], -piv[2]));
    }
    this.blink -= dt;
    if (this.blink < -0.16) this.blink = 1.6 + Math.random() * 4.5;
    const shut = this.blink < 0 ? Math.sin(-this.blink / 0.16 * Math.PI) : 0, open = clamp2(S.eyes * (this.content ? 0.25 : 1), 0, 1) * (1 - shut);
    this.lid = 1 - open;
    const g = this.gaze, far = e(10);
    g.x += (clamp2((this.look.yaw - lk.yaw) * 0.55 + Math.sin(t * 0.37) * Math.sin(t * 0.83) * 0.1, -0.28, 0.28) - g.x) * far;
    g.y += (clamp2((this.look.pitch - lk.pitch) * 0.5, -0.16, 0.16) - g.y) * far;
  }
  /** Which side it curls up on and wraps its tail round. */
  flip() {
    this.side = Math.random() < 0.5 ? -1 : 1;
  }
  /** Puts each paw where the gait wants it and folds the leg to fit. */
  legs(S, ph, duty, reach, off, low, da) {
    const [, , , , , H, A, K, D] = this.v, P = this.p, Q = this.q, lick = S.lift * (1 + 0.1 * Math.sin(this.t * 9));
    for (let i = 0; i < 4; i++) {
      const fore = i < 2, s = i & 1 ? 1 : -1, R = fore ? FORE : HIND, j = fore ? J.FORE + (i & 1) * 3 : J.HIND + (i & 1) * 4, body = fore ? 2 : 0, base = fore ? CHEST : HIPS, p = (ph + off[i]) % 1;
      let gz = 0, gy = 0, tip = 0;
      if (p < duty) {
        const q = p / duty;
        gz = reach * (0.5 - q);
        tip = -26 * smooth2(0.62, 1, q);
      } else {
        const q = (p - duty) / (1 - duty);
        gz = reach * (smooth2(0, 1, q) - 0.5);
        gy = Math.sin(Math.PI * q) * mix2(0.034, 0.06, da);
        tip = mix2(-26, 0, smooth2(0, 0.6, q)) - 34 * Math.sin(Math.PI * q);
      }
      H.set((R[0][0] - 0) * s, R[0][1] - base[1], R[0][2] - base[2]).applyQuaternion(Q[body]).add(P[body]);
      const tuck = fore ? S.ft : S.bt;
      A.set(R[2][0] * s * (fore ? S.fx : S.bx), (fore ? 0.022 : 0.015) + gy * low, (fore ? S.fz : S.bz) + gz * low);
      if (tuck > 1e-3) {
        D.set((fore ? 0.032 : 0.056) * s, fore ? -0.08 : -0.062, fore ? 0.066 : 0.078).applyQuaternion(Q[body]).add(P[body]);
        if (D.y < 0.022) D.y = 0.022;
        A.lerp(D, tuck);
      }
      if (fore && s < 0 && S.lift > 0.01) {
        D.set(-0.01, -0.022, 0.14 + 0.01 * lick).applyQuaternion(Q[4]).add(P[4]);
        A.lerp(D, S.lift);
      }
      const yaw = Math.atan2(Q[body].y, Q[body].w) * 2 * tuck, foot = this.v[7];
      this.turn(this.q4, yaw, rad(tip * low * 0.9) + (fore && s < 0 ? S.lift * 1.3 : 0));
      this.set(j + (fore ? 2 : 3), A, this.q4, fore ? [R[2][0] * s, R[2][1], R[2][2]] : [HIND[3][0] * s, HIND[3][1], HIND[3][2]]);
      if (!fore) {
        this.turn(this.q2, yaw, rad(S.flat + tip * low));
        foot.set(0, HIND[2][1] - HIND[3][1], HIND[2][2] - HIND[3][2]).applyQuaternion(this.q2);
        A.add(foot);
      }
      const l1 = Math.hypot(R[1][0] - R[0][0], R[1][1] - R[0][1], R[1][2] - R[0][2]), l2 = Math.hypot(R[2][0] - R[1][0], R[2][1] - R[1][1], R[2][2] - R[1][2]), d0 = Math.max(0.03, H.distanceTo(A)), d = Math.min(d0, (l1 + l2) * 0.999), f = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - f * f)), dir = D.subVectors(A, H).normalize(), pole = this.v[0];
      pole.set(0, 0, fore ? -1 : 1).applyQuaternion(Q[body]);
      pole.y += fore ? 0 : 0.25;
      pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const knee = this.v[1].copy(H).addScaledVector(dir, f * d0 / d).addScaledVector(pole, h);
      if (tuck > 0.01 && knee.y < 0.034) for (let n = 0; n < 6 && knee.y < 0.034; n++) {
        pole.y += 0.5;
        pole.addScaledVector(dir, -pole.dot(dir)).normalize();
        knee.copy(H).addScaledVector(dir, f * d0 / d).addScaledVector(pole, h);
      }
      K.subVectors(knee, H).normalize();
      const r0 = this.rest(R, 0, s);
      this.set(j, H, this.q3.setFromUnitVectors(r0, K), [R[0][0] * s, R[0][1], R[0][2]]);
      K.subVectors(A, knee).normalize();
      const r1 = this.rest(R, 1, s);
      this.set(j + 1, knee, this.q3.setFromUnitVectors(r1, K), [R[1][0] * s, R[1][1], R[1][2]]);
      if (!fore) this.set(j + 2, A, this.q2, [R[2][0] * s, R[2][1], R[2][2]]);
    }
  }
  q2 = new THREE5.Quaternion();
  q3 = new THREE5.Quaternion();
  q4 = new THREE5.Quaternion();
  r = new THREE5.Vector3();
  rest(R, i, s) {
    return this.r.set((R[i + 1][0] - R[i][0]) * s, R[i + 1][1] - R[i][1], R[i + 1][2] - R[i][2]).normalize();
  }
};
var EU = new THREE5.Euler();

// src/world/catLooks.ts
var clamp3 = (x) => Math.min(1, Math.max(0, x));
var smooth3 = (a, b, x) => {
  const t = clamp3((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
var mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
var C = (h) => hex(h);
function tabby(s) {
  const { x, y, z, X: X2, rag } = s, band = (v, sharp = 0.18) => smooth3(-sharp, sharp, Math.sin(v) - 0.25);
  if (s.tail) return Math.max(band(z * 92 + rag * 1.6), smooth3(-0.545, -0.575, z));
  if (s.leg) return band(y * 128 + rag * 2.2) * smooth3(0.03, 0.055, y) * 0.85;
  if (s.head) {
    const top = smooth3(0.41, 0.428, y) * smooth3(0.255, 0.275, z), m = Math.max(1 - smooth3(16e-4, 34e-4, Math.abs(X2 - 55e-4 - (y - 0.41) * 0.1 + rag * 3e-3)), 1 - smooth3(16e-4, 36e-4, Math.abs(X2 - 0.0165 - (y - 0.41) * 0.22 + rag * 3e-3)), 1 - smooth3(16e-4, 36e-4, Math.abs(X2 - 0.029 - (y - 0.41) * 0.2 + rag * 3e-3))) * top;
    const cheek = smooth3(0.03, 0.036, X2) * (1 - smooth3(0.315, 0.332, z)) * Math.max(1 - smooth3(16e-4, 36e-4, Math.abs(y - 0.402 - (z - 0.3) * 0.35 + rag * 4e-3)), 1 - smooth3(16e-4, 34e-4, Math.abs(y - 0.386 - (z - 0.3) * 0.25 + rag * 4e-3))), crown = smooth3(0.3, 0.27, z) * smooth3(0.395, 0.415, y) * band(X2 * 330 + rag * 2 + 0.6);
    return Math.max(m, cheek * 0.9, crown * 0.9);
  }
  const spine = 1 - smooth3(8e-3, 0.017, X2 + rag * 0.012), up = smooth3(0.19, 0.235, y + rag * 0.03), flank = band(z * 118 + Math.sin(y * 46) * 1 + rag * 3.4 + 1) * up, neck2 = s.q > 0.01 ? band(s.q * 190 + rag * 2) * 0.7 * smooth3(0.255, 0.3, y - z * 0.15) : 0;
  void x;
  return Math.max(spine * smooth3(0.28, 0.3, y) * 0.95, s.q > 0.03 ? neck2 : flank * 0.92);
}
var striped = (base, dark, pale, white) => {
  const B = C(base), D = C(dark), P = C(pale), W = C(white);
  return (s) => {
    const light = s.tail ? 0 : Math.max(smooth3(-0.25, -0.75, s.n[1]) * (s.leg ? 0 : 1) * 0.9, s.head ? Math.max(smooth3(0.33, 0.35, s.z) * (1 - smooth3(0.392, 0.402, s.y)), (1 - smooth3(0.0195, 0.025, Math.hypot(s.X - 0.0285, s.y - 0.407, s.z - 0.329))) * 0.8) : 0);
    const fleck = 0.92 + 0.32 * (fbm(s.x * 260, s.y * 260, s.z * 130, 2) - 0.25), c = mix3(mix3(B, D, tabby(s) * (1 - light * 0.8)), P, light);
    return mix3([c[0] * fleck, c[1] * fleck, c[2] * fleck], W, s.tips);
  };
};
var CAT_LOOKS = [
  { id: "tux", name: "Tux", size: 0.94, long: 1, rim: "#322c38", ear: "#322c38", nose: "#cc7879", collar: "#c93a34", eyes: ["#edcc47", "#85ad3d"], paint: (() => {
    const K = C("#322c38"), W = C("#fbf3e6");
    return (s) => mix3(K, W, s.white);
  })() },
  { id: "ginger", name: "Ginger", size: 1, long: 1.05, rim: "#c9793c", ear: "#d98a45", nose: "#d98a7c", collar: "#3f8f8c", eyes: ["#f0c04a", "#c98a2c"], paint: striped("#e9a55c", "#c2652a", "#f8dfb4", "#fdf4e4") },
  { id: "smokey", name: "Smokey", size: 0.97, long: 1.35, rim: "#6f737f", ear: "#7c818d", nose: "#a7686a", collar: "#f2b93f", eyes: ["#d8d860", "#6f9f4a"], paint: striped("#9b9fa9", "#4f525d", "#d6d5d6", "#f6f3ee") },
  { id: "patches", name: "Patches", size: 0.88, long: 1, rim: "#efe6da", ear: "#e0934a", nose: "#dd8f8c", collar: "#6d58b0", eyes: ["#e6cf58", "#9aa83e"], paint: (() => {
    const W = C("#fdf5e8"), O = C("#dd8b42"), K = C("#3a323c");
    return (s) => {
      if (s.head) {
        const eye = s.x > 0 ? 1 - smooth3(5e-3, 0.01, 0.012 - s.x + s.rag * 0.01) : 0, other = s.x < 0 ? 1 - smooth3(5e-3, 0.01, 0.012 + s.x + s.rag * 0.01) : 0, up = smooth3(0.386, 0.396, s.y + s.rag * 0.01) * (1 - smooth3(0.348, 0.356, s.z));
        return mix3(mix3(W, O, eye * up), K, other * up);
      }
      if (s.tail) return s.z < -0.5 ? W : Math.sin(s.z * 26 + 1.2) > 0 ? K : O;
      if (s.leg && s.y < 0.12) return W;
      const a = fbm(s.x * 8 + 3.1, s.y * 7, s.z * 8 + 1.7, 2), b = fbm(s.x * 9 + 11.3, s.y * 7 + 4, s.z * 9 + 7.9, 2), top = smooth3(0.205, 0.235, s.y + s.rag * 0.02) * (1 - smooth3(-0.2, -0.6, s.n[1])), e = s.rag * 0.05;
      return mix3(mix3(W, O, smooth3(0.47, 0.5, a + e) * top), K, smooth3(0.5, 0.53, b + e) * top);
    };
  })() },
  { id: "mocha", name: "Mocha", size: 0.91, long: 0.9, rim: "#4a3430", ear: "#4a3430", nose: "#5c4242", collar: "#4f7fc4", eyes: ["#8fc4ee", "#3f7fc8"], paint: (() => {
    const B = C("#f1e0c4"), D = C("#4f3831"), S = C("#d9bd97");
    return (s) => {
      const back = smooth3(0.255, 0.3, s.y) * (s.head ? 0 : 0.55), c = mix3(B, S, back);
      if (s.tail) return mix3(c, D, smooth3(-0.235, -0.275, s.z + s.rag * 0.02) * 0.96);
      if (s.leg) return mix3(c, D, 1 - smooth3(0.055, 0.125, s.y + s.rag * 0.03));
      if (s.head) return mix3(c, D, (1 - smooth3(0.026, 0.06, Math.hypot(s.x * 1, (s.y - 0.396) * 0.95, s.z - 0.352) + s.rag * 8e-3)) * 0.95);
      return c;
    };
  })() }
];

// src/reference/catModel.ts
var CAT_POSES = ["stand", "sit", "walk", "run", "loaf", "sleep", "groom", "stretch", "eat", "happy", "crouch", "leap", "rub", "held"];
var CATS = CAT_LOOKS.map(({ id, name }) => ({ id, name }));
var CatModel = class {
  group = new THREE6.Group();
  rig = new CatRig();
  coat;
  slot;
  size = new THREE6.Vector2();
  at = new THREE6.Vector3();
  eye = new THREE6.Vector3();
  uniforms = {
    /** towards the sun */
    uKey: { value: new THREE6.Vector3(...KEY_LIGHT).normalize() },
    uKeyCol: { value: new THREE6.Vector3(1.08, 1.02, 0.9) },
    uShadeCol: { value: new THREE6.Vector3(0.7, 0.63, 0.72) },
    uRoomCol: { value: new THREE6.Vector3(0.93, 0.84, 0.76) },
    uRoof: { value: 0 },
    uHaze: { value: new THREE6.Vector3(0.97, 0.78, 0.52) },
    uNight: { value: 0 },
    uShadow: { value: null },
    uShMat: { value: new THREE6.Matrix4() },
    uShCfg: { value: new THREE6.Vector3(1 / 2048, 1e-3, 0) }
  };
  constructor(o = {}) {
    this.coat = new CatCoats(J, this.uniforms, CAT_LOOKS, { NO_SHADOW: "" }, o.fur ?? 1);
    for (const _ of CAT_LOOKS) this.coat.add(this.rig.bones);
    this.slot = this.coat.slots[0];
    this.look = o.look ?? "tux";
    this.group.add(...this.coat.meshes);
    this.rig.snap(o.pose ?? "sit");
    this.update(0);
    this.coat.skin.onBeforeRender = (r, _s, camera) => {
      const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(this.size).y, far = this.eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.at.setFromMatrixPosition(this.group.matrixWorld)) / this.group.scale.y;
      const px = 2 / (camera.projectionMatrix.elements[5] * h);
      this.coat.reach(this.slot, far);
      this.wide = px;
    };
  }
  /** Which cat it is. They can change places at any time. */
  get look() {
    return this.slot.look.id;
  }
  set look(id) {
    const s = this.coat.slots.find((q) => q.look.id === id) ?? this.coat.slots[0];
    this.slot.on = false;
    s.on = true;
    s.pupil = this.slot.pupil;
    this.slot = s;
  }
  /** What it is doing. It melts from one pose into the next by itself. */
  get pose() {
    return this.rig.pose;
  }
  set pose(p) {
    this.rig.pose = p;
  }
  /** How fast it moves, in metres a second: about .6 walks, 1.8 trots, 4 runs. */
  set speed(v) {
    this.rig.speed = v;
  }
  /** Where it looks, in radians from straight ahead: to its left, and up. */
  lookAt(yaw, pitch = 0) {
    this.rig.look.yaw = yaw;
    this.rig.look.pitch = pitch;
  }
  /** How wide its pupils are: 0 a slit in the sun, 1 round in the dark. */
  set pupils(k) {
    this.slot.pupil = 0.1 + 0.85 * k;
  }
  /** Call once a frame, after moving the group. */
  update(dt) {
    this.group.updateMatrixWorld(true);
    this.rig.root.copy(this.group.matrixWorld);
    this.rig.update(dt);
    this.slot.lid = this.rig.lid;
    this.slot.gaze.copy(this.rig.gaze);
    this.coat.update(this.wide);
  }
  /** how wide a pixel is, a metre away */
  wide = 1e-3;
  dispose() {
    this.coat.dispose();
    this.group.removeFromParent();
  }
};
var createCat = (o) => new CatModel(o);
export {
  CATS,
  CAT_POSES,
  CatModel,
  createCat
};
