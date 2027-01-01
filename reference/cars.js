/* =====================================================================
   GHIBLI CARS: Bugatti Chiron, Koenigsegg Jesko, Lamborghini Aventador
   and eight more. No model or image downloads: every shape and engine
   sound is built in code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/carModels.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy cars.js next to your code):
     import { createCar, CAR_LIST, CarEngine } from './cars.js';
     const car = createCar('jesko');             CAR_LIST lists id, name and a line
     scene.add(car.group);                       a normal THREE.Group: move and turn it
     car.speed = 12; car.steer = .2;             metres a second, radians
     car.roll = .02; car.dive = .01;             lean of the body
     car.update(dt);                             once a frame, after moving the group
     car.paint.uniforms.uKey.value               direction to the sun
     car.rpm = .4;                               0 to 1, for the needle in the dashboard
     car.seats                                   where the hips of everybody go, the driver first
     car.pit.panes                               the glass of the mirrors: left, right, middle
     car.dispose();
   ENGINE (start it from a click):
     const engine = new CarEngine(audioContext, audioContext.destination, car.plan.voice);
     engine.update(rpm, load, wind);             once a frame, each 0 to 1
     engine.stop();
   HORN:
     const horn = new Horn(audioContext, audioContext.destination, HORNS.jesko);   horn.stop() when let go
   A car faces +z, stands on y = 0 and is in metres. Four draw calls each.
   AS A PICTURE ON A PAGE: <iframe src="cars.html?embed&car=aventador"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/carsModel.ts
import * as THREE5 from "three";

// src/world/carKit.ts
import * as THREE3 from "three";

// src/world/MeshBatch.ts
import * as THREE2 from "three";

// src/avatar/shaders.ts
import * as THREE from "three";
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

// src/world/circuit.ts
var SPEEDWAY = { cx: 108, cz: 5, rx: 61, rz: 47 };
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
function even(S2, n) {
  const acc = [0];
  S2.forEach((a, i) => {
    const b = S2[(i + 1) % S2.length];
    acc.push(acc[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  });
  const length = acc[S2.length], p = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const u = length * k / n;
    while (acc[j + 1] < u) j++;
    const t = (u - acc[j]) / (acc[j + 1] - acc[j]), a = S2[j], b = S2[(j + 1) % S2.length];
    p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return { p, length };
}
var TRACK = (() => {
  let S2 = even(spline(POINTS, 24), N).p;
  for (let q = 0; q < 120; q++) S2 = S2.map((p2, i) => {
    const a = S2[(i + N - 1) % N], b = S2[(i + 1) % N];
    return [(a[0] + b[0]) / 4 + p2[0] / 2, (a[1] + b[1]) / 4 + p2[1] / 2];
  });
  const { p, length } = even(S2, N), first = p.reduce((m, q, i) => Math.hypot(q[0] - 76, q[1] + 6) < Math.hypot(p[m][0] - 76, p[m][1] + 6) ? i : m, 0), f = () => new Float32Array(N), T = { x: f(), z: f(), dx: f(), dz: f(), bend: f(), length, step: length / N };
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
var GATE = { x: 13, z0: 1.6, z1: 5, h: 2.1, panels: 5 };
var ISLAND = { cx: 0.6, cz: -0.6, rx: 20.5, rz: 16.2, pow: 3.4 };
var KEY_LIGHT = [-0.36, 0.72, 0.6];
var BONE = {
  STATIC: 0,
  WALL: 1,
  DOOR: 8,
  GATE: 13,
  TROPHY: 18,
  /** what is left in the cat's bowls */
  FOOD: 30,
  LAMP: 31,
  ROOF: 32,
  /** motorbike: frame, bars, front wheel, back wheel, stand */
  BIKE: 33,
  WATER: 38,
  /** the cat flap in each door */
  FLAP: 39,
  COUNT: 44
};

// src/world/lights.ts
var HAND = [0.4, 0.5, 0.4];
var sconce = (id, room, x, z, dx, dz, y = 1.72) => ({ id, room, kind: "warm", name: "wall lamp", use: { spot: [x + dx * 0.75, z + dz * 0.75], anchor: [x, y + 0.34, z], size: HAND, r: 0.8 } });
var post = (id, x, z, y, dx, dz) => ({ id, room: "outside", kind: "warm", name: "garden lamp", use: { spot: [x + dx * 0.7, z + dz * 0.7], anchor: [x, y + 0.55, z], size: [0.45, 0.7, 0.45], r: 1 } });
var hanging = (id, room, x, z, kind = "warm") => ({ id, room, kind, name: "ceiling lamps", use: { spot: [x, z], anchor: [x, 2.48, z], size: [0.6, 0.42, 0.6], r: 0, lid: true } });
var LIGHTS = [
  sconce("liv-w1", "living", -1.62, -2.78, 0, 1),
  sconce("liv-w2", "living", 1.56, -2.78, 0, 1),
  sconce("liv-w3", "living", -5.28, 5.35, 1, 0),
  sconce("liv-w4", "living", 5.28, 5.6, -1, 0),
  { id: "liv-table", room: "living", kind: "warm", name: "table lamp", use: { spot: [4.55, 0.95], anchor: [5.12, 1.42, 0.75], size: [0.42, 0.55, 0.42], r: 0.75 } },
  { id: "liv-floor", room: "living", kind: "floor", name: "floor lamp", use: { spot: [2.35, 2], anchor: [1.98, 1.95, 2.55], size: [0.56, 1.8, 0.56], r: 1 } },
  hanging("liv-ceil", "living", -2.9, 2.6),
  { id: "liv-tv", room: "living", kind: "screen", name: "television", fixed: true },
  sconce("pro-w1", "projects", -8.42, -10.78, 0, 1),
  sconce("pro-w2", "projects", -4.5, -10.78, 0, 1),
  sconce("pro-w3", "projects", -12.78, -9.6, 1, 0, 1.85),
  { id: "pro-desk", room: "projects", kind: "warm", name: "desk lamp", use: { spot: [-4.85, -10], anchor: [-5.48, 1.45, -10.5], size: [0.42, 0.55, 0.42], r: 0.75 } },
  hanging("pro-ceil", "projects", -8.6, -6.6),
  { id: "pro-screens", room: "projects", kind: "screen", name: "screens", fixed: true },
  { id: "ach-pictures", room: "achievements", kind: "warm", name: "picture lights", use: { spot: [9.65, -10.1], anchor: [9.1, 2.42, -10.8], size: [0.6, 0.3, 0.4], r: 0.8 } },
  hanging("ach-ceil", "achievements", 3.4, -6),
  { id: "gam-neon", room: "gaming", kind: "neon", name: "neon sign", use: { spot: [-12.3, 2.35], anchor: [-12.85, 2.32, 1.2], size: [0.3, 0.7, 1.9], r: 0.7 } },
  { id: "gam-strips", room: "gaming", kind: "neon", name: "light strips", use: { spot: [-12.25, -0.75], anchor: [-12.85, 0.62, -0.75], size: [0.25, 0.35, 1], r: 0.7 } },
  sconce("gam-w1", "gaming", -5.72, 1.6, -1, 0),
  hanging("gam-ceil", "gaming", -9.3, 1.2, "neon"),
  { id: "gam-snake", room: "gaming", kind: "screen", name: "screens", fixed: true },
  { id: "gam-breaker", room: "gaming", kind: "neon", name: "screens", fixed: true },
  { id: "gar-tubes", room: "garage", kind: "warm", name: "workbench lights", use: { spot: [9, -1.75], anchor: [9, 2.42, -2.8], size: [4.6, 0.22, 0.3], r: 0.55 } },
  sconce("gar-w1", "garage", 5.72, 1.7, 1, 0),
  hanging("gar-ceil", "garage", 9.2, 2),
  post("out-gate1", 13.75, GATE.z0 - 0.75, 1.83, 1, 0),
  post("out-gate2", 13.75, GATE.z1 + 0.75, 1.83, 1, 0),
  post("out-path", 1.35, 9.3, 1.63, 0, 1),
  post("out-west", -12.4, 7.4, 1.63, 0, 1),
  { id: "out-beach", room: "outside", kind: "warm", name: "torch", use: { spot: [0.35, 17.2], anchor: [0.35, 2.05, 16.6], size: [0.4, 0.7, 0.4], r: 0.9 } },
  { id: "out-hut", room: "outside", kind: "warm", name: "party lights", use: { spot: [24.5, 6.3], anchor: [25.1, 1.95, 6.7], size: [0.4, 0.5, 0.6], r: 0.7 } },
  { id: "out-fire", room: "outside", kind: "fire", name: "campfire", use: { spot: [-13.6, 19.95], anchor: [-13.6, 1.05, 18.9], size: [1.2, 1.05, 1.2], r: 1.05 } }
];
var SWITCHES = [
  { room: "living", x: 2.98, z: -2.92, yaw: 0, bone: BONE.WALL + 2 },
  { room: "projects", x: -1.72, z: -10.92, yaw: 0, bone: 0 },
  { room: "achievements", x: -0.42, z: -4.2, yaw: Math.PI / 2, bone: BONE.WALL + 4 },
  { room: "gaming", x: -8.42, z: -2.92, yaw: 0, bone: BONE.WALL },
  { room: "garage", x: 5.58, z: 2.52, yaw: Math.PI / 2, bone: BONE.WALL + 6 }
];
var LAMPS = [
  { of: "liv-w1", x: -1.62, y: 1.72, z: -2.78, r: 4.6, k: 0.62, halo: 0.85 },
  { of: "liv-w2", x: 1.56, y: 1.72, z: -2.78, r: 4.6, k: 0.62, halo: 0.85 },
  { of: "liv-w3", x: -5.28, y: 1.72, z: 5.35, r: 5.2, k: 0.8, halo: 0.85 },
  { of: "liv-table", x: 5.12, y: 1.45, z: 0.75, r: 4.2, k: 0.55, halo: 0.75 },
  { of: "liv-w4", x: 5.28, y: 1.72, z: 5.6, r: 4.8, k: 0.6, halo: 0.8 },
  { of: "liv-floor", x: 1.98, y: 1.58, z: 2.55, r: 5.6, k: 1.05, halo: 1.8 },
  { of: "liv-tv", x: -0.05, y: 1.3, z: -2.2, r: 4.2, k: 0.6, halo: 2.6 },
  { of: "liv-ceil", x: -2.9, y: 2.4, z: 2.6, r: 4.6, k: 0.3 },
  { of: "liv-ceil", x: 2.9, y: 2.4, z: 4.4, r: 4.6, k: 0.3 },
  { of: "pro-w1", x: -8.42, y: 1.72, z: -10.78, r: 7, k: 0.78, halo: 0.85 },
  { of: "pro-w2", x: -4.5, y: 1.72, z: -10.78, r: 7, k: 0.78, halo: 0.85 },
  { of: "pro-w3", x: -12.8, y: 1.85, z: -9.6, r: 6, k: 0.62, halo: 0.8 },
  { of: "pro-desk", x: -5.56, y: 1.12, z: -10.42, r: 2.2, k: 0.5, halo: 0.55 },
  { of: "pro-ceil", x: -4.6, y: 2.2, z: -4.6, r: 5.6, k: 0.5 },
  { of: "pro-ceil", x: -8.6, y: 2.4, z: -6.6, r: 4.6, k: 0.25 },
  { of: "pro-screens", x: -6.5, y: 1.25, z: -10.2, r: 3, k: 0.62, halo: 1.7 },
  { of: "pro-screens", x: -11.1, y: 1.2, z: -5.4, r: 2.6, k: 0.42, halo: 1.3 },
  { of: "pro-screens", x: -8.95, y: 1.2, z: -5.4, r: 2.6, k: 0.42, halo: 1.3 },
  { of: "pro-screens", x: -1.95, y: 1.2, z: -5.4, r: 2.6, k: 0.42, halo: 1.3 },
  ...[3.6, 5.8, 8, 9.9].map((x) => ({ of: "ach-pictures", x, y: 2.15, z: -10.6, r: 5.8, k: 0.52, halo: 0.9 })),
  { of: "ach-ceil", x: 6.35, y: 1.9, z: -5.6, r: 5.2, k: 0.62 },
  { of: "ach-ceil", x: 0.45, y: 1.7, z: -7.85, r: 4.2, k: 0.5 },
  { of: "ach-ceil", x: 11.6, y: 1.6, z: -6, r: 4.8, k: 0.5 },
  { of: "gam-neon", x: -12.7, y: 1.7, z: 0.95, r: 5.4, k: 1, halo: 2.9 },
  { of: "gam-strips", x: -12.7, y: 1, z: 3.6, r: 4, k: 0.55 },
  { of: "gam-snake", x: -11.35, y: 1.35, z: -1.8, r: 3.4, k: 0.7, halo: 1.7 },
  { of: "gam-breaker", x: -9.35, y: 1.35, z: -1.8, r: 3.4, k: 0.7, halo: 1.7 },
  { of: "gam-w1", x: -5.72, y: 1.72, z: 1.6, r: 4, k: 0.5, halo: 0.8 },
  { of: "gam-ceil", x: -9.3, y: 2.4, z: 1.2, r: 4.4, k: 0.3 },
  ...[6.9, 9, 11].map((x) => ({ of: "gar-tubes", x, y: 2.2, z: -2.6, r: 6.4, k: 0.55, halo: 1.1 })),
  { of: "gar-ceil", x: 12.6, y: 1.9, z: 3.3, r: 6.4, k: 0.7 },
  { of: "gar-w1", x: 5.72, y: 1.72, z: 1.7, r: 5.4, k: 0.62, halo: 0.8 },
  { of: "out-gate1", x: 13.75, y: 1.83, z: GATE.z0 - 0.75, r: 4.4, k: 0.85, halo: 1.7 },
  { of: "out-gate2", x: 13.75, y: 1.83, z: GATE.z1 + 0.75, r: 4.4, k: 0.85, halo: 1.7 },
  { of: "out-path", x: 1.35, y: 1.63, z: 9.3, r: 4.4, k: 0.85, halo: 1.7 },
  { of: "out-west", x: -12.4, y: 1.63, z: 7.4, r: 4.4, k: 0.85, halo: 1.7 },
  { of: "out-beach", x: 0.35, y: 1.7, z: 16.6, r: 5, k: 0.85, halo: 1.7 },
  { of: "out-hut", x: 25.1, y: 1.6, z: 6.7, r: 4.6, k: 0.6, halo: 1.1 },
  { of: "out-hut", x: 25.1, y: 1.6, z: 9.7, r: 4.6, k: 0.6, halo: 1.1 },
  { of: "out-fire", x: -13.6, y: 0.62, z: 18.9, r: 6, k: 1.1, halo: 2.4 }
];
var INDEX = new Map(LIGHTS.map((l, i) => [l.id, i]));
var START = /* @__PURE__ */ new Map();
LIGHTS.forEach((l, i) => {
  if (!START.has(l.room)) START.set(l.room, i);
});
var LIGHT_SLOTS = Math.max(...START.values()) + 8;
var HALOS = LAMPS.filter((l) => l.halo).map((l) => {
  const i = INDEX.get(l.of);
  return { at: [l.x, l.y, l.z], look: [l.halo, i, LIGHTS[i].kind === "screen" ? 0.16 : 0.34, 0] };
});
var placed = LAMPS.map((l) => {
  const i = INDEX.get(l.of);
  return { ...l, i, room: LIGHTS[i].room };
});

// src/data/portfolioData.ts
var IMG = "/assets/img/";
var profile = {
  name: "Abrash Arshad",
  title: "AI Engineer / Fast Learner",
  tagline: "I love Architecture, Technology, and Story.",
  url: "https://abrash.dev/",
  email: "hello@abrash.dev",
  location: "Lahore, Pakistan",
  education: "BSCS, Institute for Arts and Culture, Lahore (CGPA 3.5/4)",
  portrait: IMG + "portrait.webp",
  about: IMG + "02.webp",
  /** Set to e.g. '/assets/Abrash_Resume.pdf' (and put the file in public/assets) to show a Resume button. */
  resume: null,
  bio: "Hi, I'm Abrash Arshad, a passionate Computer Science undergraduate pursuing my BSCS at the Institute for Arts and Culture, Lahore (CGPA 3.5/4), on a journey to become a skilled Machine Learning and Robotics Engineer. I specialize in Python, AI/ML pipelines, Computer Vision, NLP, and Full-Stack Development, with 130+ LeetCode problems solved and a drive to build intelligent systems with real-world impact."
};
var links = {
  email: { label: "Email", handle: profile.email, url: `mailto:${profile.email}` },
  github: { label: "GitHub", handle: "@Abrash-Official", url: "https://github.com/Abrash-Official" },
  linkedin: { label: "LinkedIn", handle: "in/abrasharshad", url: "https://www.linkedin.com/in/abrasharshad/" },
  leetcode: { label: "LeetCode", handle: "Abrash-Official", url: "https://leetcode.com/u/Abrash-Official/" },
  twitter: { label: "X / Twitter", handle: "@Abrash_Official", url: "https://x.com/Abrash_Official" }
};
var pillars = [
  { title: "Architecture", icon: IMG + "design-skills.svg", text: "Designing scalable, intelligent systems like Graph RAG with Neo4j & FastAPI and autonomous extraction engines grounded in foundational math." },
  { title: "Technology", icon: IMG + "tech.svg", text: "Merging advanced ML and CV pipelines (YOLO, BiRefNet, OpenCV, Gemini 2.5 Flash) with lightweight full-stack apps (FastAPI, Flask, Streamlit, Web) that run smoothly even on constrained hardware." },
  { title: "Story", icon: IMG + "book-open.svg", text: "Demystifying complex algorithms through interactive education (Transformer Learning Hub) and turning neural networks into intuitive real-world tools." }
];
var projects = [
  {
    id: "rag",
    title: "RAG Chatbot",
    year: "2025",
    role: "AI Engineering / Full-Stack Development",
    stack: ["Python", "FastAPI", "LangChain", "ChromaDB", "Groq (Llama-3)"],
    image: IMG + "Ragchat_Project.webp",
    live: "https://rag-bot-learning.netlify.app/",
    github: "https://github.com/Abrash-Official/Rag_Chatbot",
    summary: "Two-phase privacy-focused RAG pipeline for uploading PDFs/text files, chunking & storing semantic embeddings in ChromaDB, and generating fast grounded answers with Groq, complete with interactive visual learning slides.",
    points: ["Upload, chunk and embed PDFs or text files", "Semantic retrieval from ChromaDB", "Grounded answers from Llama-3 on Groq", "Interactive slides that explain each step"]
  },
  {
    id: "transformer",
    title: "Transformer Learning Hub",
    year: "2025",
    role: "Frontend Development / AI Education",
    stack: ["HTML5", "CSS3", "JavaScript", "Interactive 3D LLM Visualizations"],
    image: IMG + "Transformer_Project.webp",
    live: "https://learn-transformers.netlify.app/",
    github: "https://github.com/drwasimahmadkhan/Learn_Transformers",
    summary: 'Interactive learning destination for "Attention Is All You Need" featuring slide decks tracing RNNs/LSTMs to self-attention, math deep dives, animated explainers, 3D visualizations, and 40+ foundational research papers.',
    points: ["Slide decks from RNNs and LSTMs to self-attention", "Math deep dives and animated explainers", "3D visualizations of language models", "40+ foundational research papers"]
  }
];
var S = IMG + "skills/";
var skills = [
  { name: "Python", level: 90, time: "2 yrs", icon: S + "python.svg" },
  { name: "GitHub", level: 90, time: "2 yrs", icon: S + "github.svg" },
  { name: "LeetCode", level: 90, time: "1 yr", icon: S + "leetcode.svg" },
  { name: "OOP", level: 80, time: "2 yrs", icon: S + "oop.svg" },
  { name: "DSA", level: 80, time: "1 yr", icon: S + "dsa.svg" },
  { name: "Pandas", level: 80, time: "1 yr", icon: S + "pandas.svg" },
  { name: "NumPy", level: 80, time: "1 yr", icon: S + "numpy.svg" },
  { name: "Matplotlib", level: 70, time: "1 yr", icon: S + "matplotlib.svg" },
  { name: "Computer Vision", level: 70, time: "1 yr", icon: S + "opencv.svg" },
  { name: "Machine Learning", level: 70, time: "1 yr", icon: S + "scikitlearn.svg" },
  { name: "RAG", level: 60, time: "6 mos", icon: S + "rag.svg" }
];
var achievements = [
  { id: "welcome", title: "Welcome Home", hint: "Take a walk around the house" },
  { id: "couch", title: "Couch Potato", hint: "Sit on the living room sofa" },
  { id: "channel", title: "Channel Surfer", hint: "Watch the Smart TV showcase" },
  { id: "sesame", title: "Open Sesame", hint: "Open three doors, one of them the garage door" },
  { id: "code", title: "Code Inspector", hint: "Inspect a project in the Projects Studio" },
  { id: "arcade", title: "Arcade Regular", hint: "Play a game in the Arcade Lounge" },
  { id: "rider", title: "Full Throttle", hint: "Take the superbike for a ride outside" },
  { id: "cat", title: "Cat Person", hint: "Pet the cat" },
  { id: "lights", title: "Lights Out", hint: "Switch off every light in the house" },
  { id: "seats", title: "Musical Chairs", hint: "Sit in five different places" },
  { id: "music", title: "Vinyl Lover", hint: "Play the record in the living room" },
  { id: "sharks", title: "Shark Spotter", hint: "Walk to the edge of the island and watch the water" }
];
var channels = [
  { id: "rag", ch: "01", title: projects[0].title, line: projects[0].role, text: projects[0].summary, image: projects[0].image, live: projects[0].live, github: projects[0].github },
  { id: "transformer", ch: "02", title: projects[1].title, line: projects[1].role, text: projects[1].summary, image: projects[1].image, live: projects[1].live, github: projects[1].github },
  { id: "about", ch: "03", title: "About Me", line: profile.tagline, text: profile.bio, image: profile.about, live: void 0, github: links.github.url }
];

// src/world/shaders.ts
var FX = { NONE: 0, LEAF: 1, PLANKS: 2, TILES: 3, CONCRETE: 4, CARPET: 5, GRASS: 6, GRAIN: 7, LED: 8, ROCK: 9, PAVING: 10, NEON: 11, GOLD: 12, SHINGLE: 13, BRICK: 14, GLOSS: 15, SAND: 16, FLAME: 17, ROAD: 18 };
var RIG = (
  /* glsl */
  `
  uniform mat4 uBones[${BONE.COUNT}]; uniform float uTime;
  vec3 rig(vec3 p,vec4 meta,out mat4 B){ B=uBones[int(meta.x+.5)]; vec3 w=(B*vec4(p,1.)).xyz;
    if(abs(meta.y-1.)<.5){ float s=uTime*1.3+w.x*.7+w.z*.5; w+=vec3(sin(s),.35*sin(s*1.7+1.),cos(s*.8))*.022*clamp(w.y,0.,3.); } return w; }`
);
var VEIL_IN = (
  /* glsl */
  `
  #ifdef VEIL
    uniform vec4 uVeil[(VEIL+3)/4]; flat varying float vVeil;
  #endif
`
);
var VEIL_SET = (
  /* glsl */
  `
    #ifdef VEIL
      int v=int(aMeta.w+.5); vVeil=uVeil[v>>2][v&3];
    #endif
`
);
var veilEnd = (gone) => (
  /* glsl */
  `
    #ifdef VEIL
      if(vVeil<=${gone}) gl_Position=vec4(2.,2.,2.,1.);
    #endif
`
);
var VEIL_OUT = (
  /* glsl */
  `
  #ifdef VEIL
    flat varying float vVeil;
    void veil(float k){ if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=k) discard; }
    #define PAINT_VEIL veil(vVeil)
    #define INK_VEIL veil((vVeil-.35)/.65)   // the outline goes first and comes back last
  #else
    #define PAINT_VEIL
    #define INK_VEIL
  #endif
`
);
var NOISE = (
  /* glsl */
  `
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`
);
var HOUSE_VERT = (
  /* glsl */
  `
  attribute vec4 aCol,aLamp,aLamp2,aSwitch,aMeta; ${RIG} ${VEIL_IN} uniform vec4 uLamp[${LIGHT_SLOTS}];   // every light: colour times brightness, and how far it is on
  varying vec3 vN,vW,vO,vLamp; varying vec4 vCol; flat varying vec4 vMeta;
  #ifdef DECAL
    varying vec2 vUv;
  #endif
  void main(){ mat4 B; vec3 w=rig(position,aMeta,B); vN=mat3(B)*normal; vW=w; vO=position; vCol=aCol; vMeta=aMeta; int b=int(aSwitch.x+.5); 
    float fire=1.; if(abs(aMeta.y-17.)<.5){ fire=uLamp[int(aSwitch.y-.5)].w; { float id=aMeta.z, h=clamp((position.y-.05)*1.,0.,1.2); if(id>29.5){ float q=fract(uTime*(.34+.05*fract(id*.37))+id*.377); w+=vec3(sin(uTime*2.1+id*3.)*.16*q,q*1.35,cos(uTime*1.7+id*5.)*.16*q); }
      else { float t=uTime*(5.2+fract(id*.618)*2.4)+id*2.3, s=h*h; w.xz+=vec2(sin(t-position.y*5.),cos(t*.83-position.y*4.))*.085*s; w.y+=h*(.13*sin(t*1.35)+.07*sin(t*2.7+1.)); } } w.y-=(1.-fire)*max(0.,position.y-.05); vW=w; }   // every tongue licks in its own time, sparks rise and start again
    vLamp=uLamp[b].rgb*aLamp.x+uLamp[b+1].rgb*aLamp.y+uLamp[b+2].rgb*aLamp.z+uLamp[b+3].rgb*aLamp.w+uLamp[b+4].rgb*aLamp2.x+uLamp[b+5].rgb*aLamp2.y+uLamp[b+6].rgb*aLamp2.z+uLamp[b+7].rgb*aLamp2.w;
    if(aSwitch.y>.5){ float on=uLamp[int(aSwitch.y-.5)].w; vCol.a*=on; vCol.rgb*=mix(vec3(.50,.48,.52),vec3(1.),on); }   // a shade or bulb that is switched off
    ${VEIL_SET}
    #ifdef DECAL
      vUv=uv;
    #endif
    gl_Position=fire<.05?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.); ${veilEnd(".001")} }`
);
var HOUSE_LIGHT = (
  /* glsl */
  `
  uniform vec3 uKey,uKeyCol,uShadeCol,uRoomCol; uniform float uRoof;
  float under(vec3 p){ float s=p.x<-5.5?5.5:p.x<5.5?8.:6.5; return uRoof*step(abs(p.x),13.)*step(-11.,p.z)*step(p.z,s)*step(p.y,${(CEIL + 0.06).toFixed(2)}); }   // 1 in a room with the roof on
  float cover=0.;   // shade painted on the ground beforehand
  vec3 lightAt(vec3 N,vec3 wp,vec3 lamp){ float room=under(wp+N*.12);
    float ndl=dot(N,uKey), lit=smoothstep(.01,.05,ndl); if(lit>0.)lit*=1.-max(cover,shadowRaw(wp+N*.035));
    vec3 L=mix(mix(uShadeCol,uRoomCol,room),uKeyCol,lit)*(.92+mix(.10,.05,room)*N.y);
    return min(L+lamp,vec3(1.16)); }`
);
var HOUSE_FRAG = (
  /* glsl */
  `
  uniform float uTime,uPx,uGlow,uAch[${achievements.length + 1}]; uniform sampler2D uAO,uCast; uniform vec4 uAORect,uCastRect; uniform vec3 uHaze;
  varying vec3 vN,vW,vO,vLamp; varying vec4 vCol; flat varying vec4 vMeta;
  #ifdef DECAL
    varying vec2 vUv; uniform sampler2D uAtlas;
  #endif
  ${SHADOW_GLSL} ${NOISE} ${HOUSE_LIGHT} ${VEIL_OUT}
  float line(float x,float w){ float d=abs(fract(x-.5)-.5), f=fwidth(x); return (1.-smoothstep(w,w+f*1.2,d))*clamp(1.4-f*5.,0.,1.); }
  void main(){ PAINT_VEIL;
    vec3 N=normalize(vN), c=vCol.rgb; int fx=int(vMeta.y+.5); float glow=vCol.a, big=vn(vW.xz*.9+vW.y*1.3);
    #ifdef DECAL
      vec4 tx=texture2D(uAtlas,vUv); if(tx.a<.35)discard; c=tx.rgb*c;
      c*=lightAt(N,vW,vLamp)*(1.-glow)+glow*uGlow;
    #else
      vec2 g=vW.xz; float rough=1.;
      if(fx==2){ float row=floor(g.y/.30), off=hash(vec2(row,3.))*7., k=floor((g.x+off)/1.9), t=hash(vec2(row,k)); c*=.90+.17*t; c*=.97+.06*vn(vec2(g.x*1.6,g.y*16.)); rough=1.-.34*max(line(g.y/.30,.022),line((g.x+off)/1.9,.005)); if(N.y<0.)rough=mix(1.,rough,.42); }
      else if(fx==3){ vec2 q=g/.72; float ck=mod(floor(q.x)+floor(q.y),2.); c*=mix(.93,1.05,ck); rough=1.-.20*max(line(q.x,.016),line(q.y,.016)); }
      else if(fx==4){ c*=.93+.12*vn(g*2.3); rough=1.-.20*max(line(g.x/2.4,.006),line(g.y/2.4,.006)); }
      else if(fx==5){ c*=.93+.12*hash(floor(g*22.)); vec2 q=abs(fract(g*2.2)-.5); c*=1.+.10*step(abs(q.x+q.y-.36),.045)*clamp(1.5-fwidth(g.x)*30.,0.,1.); }
      else if(fx==6){ float n=vn(g*.55)+.5*vn(g*1.7+7.); c=mix(c,c*vec3(1.16,1.12,.80),smoothstep(.62,.66,n)); c=mix(c,c*vec3(.78,.86,.80),smoothstep(.98,1.02,n)); c*=.96+.08*vn(g*9.); }
      else if(fx==7){ vec3 o=vO; c*=.95+.09*vn(vec2((o.x+o.z)*1.8,o.y*1.8)*vec2(1.,7.)); }
      else if(fx==8){ float ph=hash(floor(vO.xy*31.)+floor(vO.zy*17.)), on=step(.38,fract(uTime*(.35+ph*1.4)+ph*7.)); c*=.25+on; glow*=on; }
      else if(fx==9){ c*=.84+.30*step(.5,vn(vec2(vW.x+vW.z,vW.y*2.2)*1.2)); }
      else if(fx==10){ vec2 q=g/vec2(1.15,.8); q.x+=.5*mod(floor(q.y),2.); c*=.90+.18*hash(floor(q)); rough=1.-.26*max(line(q.x,.03),line(q.y,.03)); }
      else if(fx==13){ vec2 q=abs(N.z)>abs(N.x)?vec2(vW.x,vO.y):vec2(vW.z,vO.y); q/=vec2(.36,.155); float row=floor(q.y); q.x+=.5*mod(row,2.); vec2 f=fract(q); float t=hash(vec2(floor(q.x),row)), k=clamp(1.5-fwidth(q.y)*2.4,0.,1.);   // scalloped tiles
        float lip=.22*(1.-sqrt(max(0.,1.-pow(abs(f.x*2.-1.),2.2)))); c*=mix(1.,.86+.26*t,.35+.65*k); rough=1.-k*(.42*(1.-smoothstep(lip+.02,lip+.10+fwidth(q.y),f.y))+.16*smoothstep(.55,1.,f.y)+.26*(1.-smoothstep(.02,.05+fwidth(q.x),min(f.x,1.-f.x)))*step(lip,f.y)); }
      else if(fx==14){ vec2 q=vec2(abs(N.x)>.5?vW.z:vW.x,vO.y)/vec2(.30,.115); q.x+=.5*mod(floor(q.y),2.); c*=.84+.30*hash(floor(q)); rough=1.-.30*max(line(q.x,.03),line(q.y,.05)); }
      else if(fx==12){ float a=uAch[int(vMeta.z+.5)]; c=mix(vec3(.36,.34,.40),c,a); float sp=smoothstep(.55,.62,dot(N,normalize(uKey+normalize(cameraPosition-vW)))); c+=vec3(.42,.34,.16)*sp*a; glow=max(glow,a*.22); }
      else if(fx==15){ vec3 r=reflect(normalize(vW-cameraPosition),N); float h=r.y+.10*sin(r.x*3.+r.z*2.); c=mix(c,c*1.55+vec3(.10,.12,.16),smoothstep(.16,.19,h)*(1.-smoothstep(.50,.53,h))); c=mix(c,vec3(.93,.95,.98),smoothstep(.60,.62,h)*(1.-smoothstep(.68,.70,h))*.50); c*=mix(.80,1.,smoothstep(-.30,-.26,h)); }   // lacquer: hard bands of sky
      else if(fx==16){ float wet=smoothstep(-.60,-.70,vW.y+(vn(g*.8)-.5)*.10), far=clamp(1.3-fwidth(g.x)*7.,0.,1.), wind=vn(g*.35)*3.;   // sand: wind ripples, warm patches, specks, dark where the sea has been
        float rip=sin((g.y*.8+g.x*.35)*7.5+wind*2.6+vn(g*1.3)*1.6); c*=1.+.045*far*(1.-wet)*smoothstep(.2,.9,rip)-.055*far*(1.-wet)*smoothstep(.3,.95,-rip); c=mix(c,c*vec3(1.05,1.01,.93),smoothstep(.55,.60,vn(g*.42+3.)));
        float sp=hash(floor(g*26.)); c*=1.-.16*far*step(.972,sp)+.12*far*step(sp,.018); c=mix(c,c*vec3(.70,.66,.66),wet*.85); c=mix(c,vec3(.95,.93,.86),.35*wet*smoothstep(.80,.88,vn(g*vec2(1.1,1.4)+uTime*.05))); }
      else if(fx==17){ float h=vW.y+.10*vn(vec2(vO.x*7.+vMeta.z*3.,vO.y*5.-uTime*3.6)); c=mix(mix(vec3(1.,.90,.52),vec3(1.,.72,.26),smoothstep(.15,.18,h)),c,smoothstep(.33,.37,h)); c=mix(c,vec3(.90,.27,.12),smoothstep(.72,.78,h)*step(vMeta.z,29.)*.8); }   // yellow at the foot, orange, red tips; no discard in here, it would slow down every wall and floor
      else if(fx==18){ float far=clamp(1.3-fwidth(g.x)*6.,0.,1.), sp=hash(floor(g*30.)); c*=.95+.07*vn(g*.7)+.05*vn(g*vec2(3.1,2.7)); c*=1.+far*(.16*step(.95,sp)-.12*step(sp,.06)); }   // asphalt: old patches and bright chippings
      if(fx==16||fx==6) cover=texture2D(uCast,(vW.xz-uCastRect.xy)/uCastRect.zw).r;
      c*=rough*(.955+.09*big);
      vec3 L=lightAt(N,vW,vLamp);
      if(N.y>.5&&vW.y<.09&&vW.y>(fx==16?-1.2:-.3)){ vec2 a=(vW.xz-uAORect.xy)/uAORect.zw; L*=1.-texture2D(uAO,a).r*.62; }
      else if(abs(N.y)<.5&&vW.y<.6&&vW.y>-.1) L*=mix(.84,1.,smoothstep(0.,.55,vW.y));
      else if(uRoof>0.&&abs(N.y)<.5&&vW.y>2.2) L*=1.-.16*under(vW+N*.12)*smoothstep(2.35,${CEIL.toFixed(2)},vW.y);
      if(fx==1){ float up=dot(N,normalize(vec3(-.3,.9,.35)))+(vn(vO.xz*7.+vO.y*5.)-.5)*.75; c=mix(c*vec3(.72,.80,.84),c,smoothstep(-.25,-.18,up)); c=mix(c,c*vec3(1.24,1.18,.86),smoothstep(.52,.58,up)); }
      c=mix(c*L,c*uGlow,glow);
      c=mix(c,uHaze,smoothstep(-1.4,-8.,vW.y)*.92);
    #endif
    c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.045;
    gl_FragColor=vec4(c,1.); }`
);
var DEPTH_VERT = (
  /* glsl */
  `attribute vec4 aMeta; ${RIG} void main(){ mat4 B; vec3 w=rig(position,aMeta,B); gl_Position=abs(aMeta.y-17.)<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.); }`
);
var DEPTH_FRAG = "void main(){ gl_FragColor=vec4(1.); }";
var HULL_VERT = (
  /* glsl */
  `attribute vec4 aMeta; ${RIG} ${VEIL_IN} uniform float uUnitPx; uniform float uInkPx;
  void main(){ ${VEIL_SET} mat4 B; vec3 w=rig(position,aMeta,B), n=normalize(mat3(B)*normal); float d=distance(cameraPosition,w); w+=n*clamp(uUnitPx*d*uInkPx,.004,.036); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); ${veilEnd(".35")} }`
);
var EDGE_VERT = (
  /* glsl */
  `
  attribute vec3 aA,aB; attribute vec4 aMeta; ${RIG} ${VEIL_IN} uniform vec2 uRes; uniform float uInkPx; varying float vY;
  void main(){ ${VEIL_SET} mat4 M; vec3 a=rig(aA,aMeta,M), b=rig(aB,aMeta,M), w=mix(a,b,position.x); vY=w.y;
    a+=normalize(cameraPosition-a)*.018; b+=normalize(cameraPosition-b)*.018;
    vec4 va=viewMatrix*vec4(a,1.), vb=viewMatrix*vec4(b,1.); const float n0=-.09;   // clipped here: a line that runs behind the camera would smear across the screen
    if(va.z>n0&&vb.z>n0){ gl_Position=vec4(2.,2.,2.,1.); return; } if(va.z>n0) va=mix(vb,va,(vb.z-n0)/(vb.z-va.z)); else if(vb.z>n0) vb=mix(va,vb,(va.z-n0)/(va.z-vb.z));
    vec4 ca=projectionMatrix*va, cb=projectionMatrix*vb; vec4 c=mix(ca,cb,position.x);
    vec2 d=(cb.xy/max(cb.w,.01)-ca.xy/max(ca.w,.01))*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
    float px=uInkPx*(aMeta.z>.5?.62:1.)*clamp(26./c.w,.55,1.5); c.xy+=(n*position.y+d*(position.x*2.-1.)*.5)*px*2./uRes*c.w; gl_Position=c; ${veilEnd(".35")} }`
);
var INK_FRAG = (
  /* glsl */
  `uniform vec3 uInk; ${VEIL_OUT} void main(){ INK_VEIL; gl_FragColor=vec4(uInk,1.); }`
);
var EDGE_FRAG = (
  /* glsl */
  `uniform vec3 uInk,uHaze; varying float vY; ${VEIL_OUT} void main(){ INK_VEIL; gl_FragColor=vec4(mix(uInk,uHaze,smoothstep(-1.4,-8.,vY)),1.); }`
);
var GLASS_VERT = (
  /* glsl */
  `attribute vec4 aMeta; uniform mat4 uBones[${BONE.COUNT}]; varying vec3 vW,vN; void main(){ vW=(uBones[int(aMeta.x+.5)]*vec4(position,1.)).xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`
);
var HALO_VERT = (
  /* glsl */
  `attribute vec3 aAt; attribute vec4 aHalo; uniform vec4 uLamp[${LIGHT_SLOTS}]; uniform float uHalo,uRoof; varying vec2 vP; varying float vK; varying vec3 vC;
  void main(){ vP=position.xy; vK=aHalo.z*uHalo; vC=uLamp[int(aHalo.y+.5)].rgb; vec4 v=viewMatrix*vec4(aAt,1.); v.xyz+=normalize(-v.xyz)*.35; v.xy+=position.xy*aHalo.x*(1.-.45*uRoof); gl_Position=projectionMatrix*v; }`
);
var GRASS_FRAG = (
  /* glsl */
  `varying vec3 vC,vW; varying float vH; ${SHADOW_GLSL} ${HOUSE_LIGHT} void main(){ gl_FragColor=vec4(vC*lightAt(vec3(0.,1.,0.),vec3(vW.x,.02,vW.z),vec3(0.)),1.); }`
);
var SKY_FRAG = (
  /* glsl */
  `
  varying vec2 vUv; uniform sampler2D uClouds; uniform float uTime,uNight,uAspect,uPx; uniform vec2 uShift; ${NOISE}
  vec3 grad(float y,vec3 a,vec3 b,vec3 c,vec3 d){ return y<.35?mix(a,b,y/.35):y<.7?mix(b,c,(y-.35)/.35):mix(c,d,(y-.7)/.3); }
  void main(){ vec2 p=vec2((vUv.x-.5)*uAspect,vUv.y-.5)+uShift; float y=clamp(vUv.y+uShift.y*.6+(texture2D(uClouds,p*.25).r-.5)*.06,0.,1.);
    vec3 day=grad(y,vec3(.94,.56,.27),vec3(.98,.74,.40),vec3(.93,.84,.62),vec3(.52,.74,.76)), nite=grad(y,vec3(.16,.13,.36),vec3(.11,.11,.32),vec3(.07,.08,.24),vec3(.04,.05,.17));
    vec2 orb=vec2(.42*min(uAspect,1.9)*.92,.34); float r=length(p-uShift*.6-orb);
    day=mix(day,vec3(1.,.93,.62),exp(-r*r*14.)*.75); day=mix(day,vec3(1.,.95,.70),1.-smoothstep(.062,.066,r));
    float cr=length(p-uShift*.6-orb-vec2(-.030,.018)); nite+=vec3(.26,.28,.42)*exp(-r*r*22.); nite=mix(nite,vec3(.98,.95,.82),(1.-smoothstep(.054,.057,r))*smoothstep(.050,.053,cr));
    vec4 s0=texture2D(uClouds,p*.62), s1=texture2D(uClouds,p*.37+.31); float tw=.55+.45*sin(uTime*1.7+p.x*37.+p.y*51.); nite+=vec3(.95,.93,1.)*(s0.b*tw+s1.b*.8);
    vec2 q=p+vec2(uTime*.0035,0.); vec4 a=texture2D(uClouds,q*vec2(.62,1.25)), b=texture2D(uClouds,q*vec2(.40,.95)+vec2(uTime*.0012,.4));
    float low=smoothstep(.75,-.05,vUv.y), da=a.r+low*.12, db=b.r+low*.10, ca=smoothstep(.575,.592,da), cb=smoothstep(.565,.585,db);
    vec3 cd=mix(vec3(.97,.74,.53),vec3(1.,.88,.68),smoothstep(.40,.54,b.g)), cn=mix(vec3(.13,.13,.34),vec3(.23,.22,.47),smoothstep(.44,.50,b.g));
    day=mix(day,cd,cb*.75); nite=mix(nite,cn,cb*.80);
    cd=mix(vec3(.98,.79,.60),vec3(1.,.96,.84),smoothstep(.42,.53,a.g)); cn=mix(vec3(.16,.15,.38),vec3(.31,.29,.58),smoothstep(.46,.52,a.g));
    day=mix(day,cd,ca*.92); nite=mix(nite,cn,ca*.90);
    vec3 c=mix(day,nite,uNight); c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.035; gl_FragColor=vec4(c,1.); }`
);
var DOME_FRAG = (
  /* glsl */
  `
  varying vec2 vUv; uniform sampler2D uClouds; uniform float uTime,uNight,uPx; uniform mat3 uRay; uniform vec3 uKey; ${NOISE}
  vec3 grad(float y,vec3 a,vec3 b,vec3 c,vec3 d){ return y<.35?mix(a,b,y/.35):y<.7?mix(b,c,(y-.35)/.35):mix(c,d,(y-.7)/.3); }
  void main(){ vec3 d=normalize(uRay*vec3(vUv*2.-1.,1.)); float az=atan(d.x,d.z)/6.2831853, el=asin(clamp(d.y,-1.,1.));
    #define CL(p) textureLod(uClouds,p,0.)
    float y=clamp(.10+el*1.55+(CL(vec2(az*2.,el*.4)).r-.5)*.07,0.,1.);
    vec3 day=grad(y,vec3(.99,.83,.56),vec3(.86,.90,.77),vec3(.55,.79,.83),vec3(.33,.62,.76)), nite=grad(y,vec3(.20,.17,.42),vec3(.13,.13,.36),vec3(.07,.08,.24),vec3(.04,.05,.17));
    float r=acos(clamp(dot(d,uKey),-1.,1.)); day=mix(day,vec3(1.,.95,.72),exp(-r*r*6.)*.75); day=mix(day,vec3(1.,.97,.80),1.-smoothstep(.066,.071,r));
    vec3 k2=normalize(uKey+vec3(.030,.022,.012)); float cr=acos(clamp(dot(d,k2),-1.,1.)); nite+=vec3(.26,.28,.42)*exp(-r*r*10.); nite=mix(nite,vec3(.98,.95,.82),(1.-smoothstep(.056,.060,r))*smoothstep(.050,.054,cr));
    vec4 s0=CL(vec2(az*5.,el*.9)), s1=CL(vec2(az*3.+.31,el*.55)); float tw=.55+.45*sin(uTime*1.7+az*470.+el*51.); nite+=vec3(.95,.93,1.)*(s0.b*tw+s1.b*.8)*smoothstep(-.02,.2,el);
    // tall cumulus standing on the horizon, thinning out to a few small clouds overhead
    vec4 a=CL(vec2(az*2.+uTime*.0011,el*.74+.12)), b=CL(vec2(az*3.+uTime*.0004+.37,el*1.15+.55)); float bank=smoothstep(.62,.02,el), high=smoothstep(.25,.9,el);
    float da=a.r+(bank-.62)*.17-high*.05, db=b.r+(bank-.78)*.20-high*.09, ca=smoothstep(.585,.600,da), cb=smoothstep(.565,.585,db);
    vec3 cd=mix(vec3(.93,.87,.80),vec3(1.,.97,.89),smoothstep(.40,.54,b.g)), cn=mix(vec3(.13,.13,.34),vec3(.23,.22,.47),smoothstep(.44,.50,b.g)); day=mix(day,cd,cb*.72); nite=mix(nite,cn,cb*.80);
    float tone=smoothstep(.40,.55,a.g)*.65+.35*smoothstep(.60,.74,da); cd=mix(vec3(.94,.84,.77),vec3(1.,.99,.95),tone); cn=mix(vec3(.16,.15,.38),vec3(.33,.31,.60),tone); day=mix(day,cd,ca*.96); nite=mix(nite,cn,ca*.90);
    if(el<.03){ float h=max(.012,-d.y+.012); vec2 q=d.xz/h*.055+vec2(uTime*.0012,0.); float lod=clamp(log2(.030/h)+1.,0.,6.); vec4 s=textureLod(uClouds,q,lod), t=textureLod(uClouds,q*2.7+.3,lod+1.);   // the cloud sea
      float m=s.r+(t.r-.5)*.35, f=smoothstep(.03,-.05,el); vec3 sd=mix(vec3(.86,.83,.81),vec3(1.,.975,.92),smoothstep(.44,.60,m)), sn=mix(vec3(.12,.12,.33),vec3(.27,.26,.54),smoothstep(.44,.60,m)); float haze=exp(-h*9.); sd=mix(sd,vec3(.99,.86,.62),haze); sn=mix(sn,vec3(.22,.20,.46),haze); day=mix(day,sd,f); nite=mix(nite,sn,f); }
    vec3 c=mix(day,nite,uNight); c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.035; gl_FragColor=vec4(c,1.); }`
);
var WATER_FRAG = (
  /* glsl */
  `
  varying vec3 vW; uniform float uTime,uNight,uPx; uniform vec3 uKey,uKeyCol,uHaze; uniform vec4 uIsland,uFar; uniform float uEdge; ${NOISE}
  float ring(vec2 q,float a){ return pow(pow(abs(q.x),${ISLAND.pow.toFixed(2)})+pow(abs(q.y),${ISLAND.pow.toFixed(2)}),${(1 / ISLAND.pow).toFixed(4)})/(1.+.022*sin(a*5.+1.)+.014*sin(a*11.)); }
  void main(){ vec2 q=(vW.xz-uIsland.xy)/uIsland.zw; float a=atan(q.x,q.y), e=ring(q,a); q=(vW.xz-uFar.xy)/uFar.zw; { float a2=atan(q.x,q.y), e2=1.+(ring(q,a2)-1.)*uFar.z*.033; if(e2<e){ e=e2; a=a2; } }   // two islands: the nearer shore counts
    if(e<.93)discard;
    vec2 g=vW.xz; float d=distance(cameraPosition,vW), shore=1.-smoothstep(1.,1.35,e);
    vec3 sd=mix(vec3(.24,.55,.68),vec3(.44,.78,.76),shore), sn=mix(vec3(.07,.10,.27),vec3(.15,.22,.44),shore), c=mix(sd,sn,uNight);
    float n1=vn(g*vec2(.55,1.6)+vec2(uTime*.18,uTime*.05)), n2=vn(g*vec2(1.3,.42)-vec2(uTime*.07,uTime*.21)+9.), rip=smoothstep(.70,.74,n1*.55+n2*.55);
    c=mix(c,c*vec3(1.16,1.12,1.04)+.04,rip*(1.-smoothstep(25.,70.,d)));
    float w=e-1.-.011+.010*sin(uTime*.75+a*3.)+(vn(g*1.4+uTime*.3)-.5)*.014, lap=.5+.5*sin(w*90.-uTime*1.8), foam=(1.-smoothstep(.005,.012,w+.006*vn(g*4.)))+smoothstep(.80,.92,lap)*(1.-smoothstep(.03,.09,w));
    if(w<0.)discard; foam=clamp(foam,0.,1.); c=mix(c,mix(vec3(1.,.97,.90),vec3(.55,.58,.80),uNight),foam*.92);   // each wave runs up, stops and draws back over the wet sand
    vec3 v=normalize(cameraPosition-vW), n=normalize(vec3((n1-.5)*.16,1.,(n2-.5)*.16)), r=reflect(-v,n); float sp=smoothstep(.975,.99,dot(r,uKey))*(1.-smoothstep(40.,110.,d));
    c*=mix(vec3(1.),uKeyCol,.35); c+=mix(vec3(1.,.93,.70),vec3(.80,.85,1.),uNight)*sp*.55;
    c=mix(c,uHaze,smoothstep(20.,120.,d-max(0.,cameraPosition.y-14.)*1.4)*.75);
    c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.035;
    gl_FragColor=vec4(c,mix(max(foam*.92,mix(.34,.80,smoothstep(1.,1.10,e))),1.,smoothstep(1.08,1.24,e))*(1.-smoothstep(uEdge*.68,uEdge,d))); }`
);
var WAKE_FRAG = (
  /* glsl */
  `varying vec2 vP; varying vec3 vK; uniform float uTime,uNight; ${NOISE}
  void main(){ vec2 p=vP/vK.z; float back=.12-p.y, n=vn(p*vec2(5.,2.6)+vec2(0.,uTime*2.6)), w=.045+back*.26, v=back>0.?1.-smoothstep(.030+.02*back,.055+.045*back,abs(abs(p.x)-w)+(n-.5)*.09):0.; v*=1.-smoothstep(.6,3.1,back+n*.7);
    float churn=back>0.?(1.-smoothstep(.02,.10,abs(p.x)+(n-.5)*.08))*(1.-smoothstep(.2,1.3,back)):0.; float R=length(p-vec2(0.,.5)), g=vK.y*1.9, ring=(1.-smoothstep(.05,.13,abs(R-g)+(n-.5)*.14))*(1.-smoothstep(.45,1.2,vK.y))+(1.-smoothstep(g*.5,g,R+n*.3))*(1.-smoothstep(.2,.8,vK.y))*.8;
    float a=clamp(max(v,churn)*vK.x+ring,0.,1.)*.88; if(a<.01)discard; gl_FragColor=vec4(mix(vec3(1.,.98,.93),vec3(.58,.62,.84),uNight),a); }`
);
var CARGLASS_VERT = (
  /* glsl */
  `attribute vec4 aMeta; uniform mat4 uBones[${BONE.COUNT}]; varying vec3 vW,vN; void main(){ mat4 B=uBones[int(aMeta.x+.5)]; vW=(B*vec4(position,1.)).xyz; vN=mat3(B)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`
);
var CARGLASS_FRAG = (
  /* glsl */
  `varying vec3 vW,vN; uniform vec3 uKeyCol; void main(){ vec3 r=reflect(normalize(vW-cameraPosition),normalize(vN)); float h=r.y+.12*sin(r.x*3.+r.z*2.), s=smoothstep(.34,.37,h)*(1.-smoothstep(.62,.65,h))+.55*smoothstep(.72,.74,h)*(1.-smoothstep(.79,.81,h)); gl_FragColor=vec4(mix(vec3(.07,.09,.14),vec3(.80,.92,.95)*mix(uKeyCol,vec3(1.),.3),s),.40+.30*s); }`
);
var GHOST_VERT = (
  /* glsl */
  `attribute vec4 aMeta; uniform mat4 uBones[${BONE.COUNT}]; varying vec3 vW,vN; void main(){ mat4 B=uBones[int(aMeta.x+.5)]; vW=(B*vec4(position,1.)).xyz; vN=mat3(B)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`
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
  veiled(fn) {
    this.veil = this.veils.length + 1;
    const { idx, marks, pos } = this.fill, from = marks.length, start = idx.length;
    fn();
    this.veil = 0;
    const cuts = [.../* @__PURE__ */ new Set([start, ...marks.slice(from), idx.length])], parts = [];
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
    const tri = new Float32Array((idx.length - start) * 3);
    for (let j = start, k = 0; j < idx.length; j++) for (let a = 0; a < 3; a++) tri[k++] = pos[idx[j] * 3 + a];
    this.solids.push(tri);
  }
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
    b.sw.push(l[8] ?? 0, k.lamp ?? 0, 0, 0);
    if (b === this.decals) b.uv.push(u, w);
    return i;
  }
  hullVert(x, y, z, nx, ny, nz) {
    const b = this.hull, p = this.v.set(x, y, z).applyMatrix4(this.m), n = this.n.set(nx, ny, nz).transformDirection(this.m), i = b.count;
    b.pos.push(p.x, p.y, p.z);
    b.nor.push(n.x, n.y, n.z);
    b.meta.push(this.bone, 0, 0, this.veil);
    return i;
  }
  edge(x0, y0, z0, x1, y1, z1, thin = false) {
    const a = this.v.set(x0, y0, z0).applyMatrix4(this.m);
    this.edgeA.push(a.x, a.y, a.z);
    const b = this.v.set(x1, y1, z1).applyMatrix4(this.m);
    this.edgeB.push(b.x, b.y, b.z);
    this.edgeMeta.push(this.bone, 0, thin ? 1 : 0, this.veil);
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
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const s = 2, cy = y + h / 2, C = hex(k.c), T = k.top ? hex(k.top) : C;
    const ax = (half) => {
      const p = [];
      for (let i = 0; i <= s; i++) p.push(-half + r * (1 - Math.cos(i / s * Math.PI / 2)) * 1);
      const q = p.slice().reverse().map((a) => -a);
      return p.concat(q);
    };
    const face2 = (a, b, c, sg) => {
      const H4 = [w / 2, h / 2, d / 2], pa = ax(H4[a]), pb = ax(H4[b]), n = pa.length, fb = this.fill.count, hb = this.hull.count, flip = ((b - a + 3) % 3 === 1 ? 1 : -1) * sg < 0;
      for (const vb of pb) for (const va of pa) {
        const p = [0, 0, 0];
        p[a] = va;
        p[b] = vb;
        p[c] = sg * H4[c];
        const q = p.map((e, i) => Math.max(-(H4[i] - r), Math.min(H4[i] - r, e))), dn = p.map((e, i) => e - q[i]), l = Math.hypot(dn[0], dn[1], dn[2]) || 1, nn = dn.map((e) => e / l);
        const bulge = puff * (1 - (p[a] / H4[a]) ** 2) * (1 - (p[b] / H4[b]) ** 2), o = q.map((e, i) => e + nn[i] * r);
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
    face2(0, 1, 2, 1);
    face2(0, 1, 2, -1);
    face2(2, 0, 1, 1);
    if (k.bottom) face2(2, 0, 1, -1);
    face2(1, 2, 0, 1);
    face2(1, 2, 0, -1);
  }
  /** A surface of revolution about y: profile is [radius, height] from bottom to top. */
  lathe(profile2, x, y, z, k, seg = 14, smoothShade = true) {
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
    const N2 = profile2.map((_, i) => {
      const a = profile2[Math.max(0, i - 1)], b = profile2[Math.min(profile2.length - 1, i + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1;
      return [dh / l, -dr / l];
    });
    let prev = -1, ph = -1;
    profile2.forEach(([r, h], i) => {
      if (smoothShade) {
        const f = ring(this.fill, r, h, N2[i][0], N2[i][1], N2[i][1] > 0.8 ? T : C);
        if (prev >= 0) link(this.fill.idx, prev, f);
        prev = f;
      } else if (i) {
        const [r0, h0] = profile2[i - 1], dr = r - r0, dh = h - h0, l = Math.hypot(dr, dh) || 1, nr = dh / l, ny = -dr / l, c = ny > 0.7 ? T : C;
        link(this.fill.idx, ring(this.fill, r0, h0, nr, ny, c), ring(this.fill, r, h, nr, ny, c));
      }
      if (k.ink !== "none") {
        const g = ring("hull", r, h, N2[i][0], N2[i][1], C);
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
    const sub = (a, b2) => [a[0] - b2[0], a[1] - b2[1], a[2] - b2[2]], cross2 = (a, b2) => [a[1] * b2[2] - a[2] * b2[1], a[2] * b2[0] - a[0] * b2[2], a[0] * b2[1] - a[1] * b2[0]], dot = (a, b2) => a[0] * b2[0] + a[1] * b2[1] + a[2] * b2[2], hullTri = [], faces = [];
    const face2 = (ids, out, tint) => {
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
      face2([[j, i], [j, e], [j + 1, e], [j + 1, i]], (m, f) => dot(sub(m, c), f));
    }
    for (const [j, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
      const w = sub(mid[j], mid[o]), tris = THREE2.ShapeUtils.triangulateShape(rings[j].map((p) => new THREE2.Vector2(p[0], p[1])), []);
      for (const t of tris) face2(t.map((i) => [j, i]), (_m, f) => dot(w, f), j && cap ? hex(cap) : void 0);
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
    const C = hex(k.c), S2 = k.px ? hex(k.px) : C, shape = THREE2.ShapeUtils.triangulateShape(pts.map((p) => new THREE2.Vector2(p[0], p[1])), []), z1 = z + depth / 2, z0 = z - depth / 2, n = pts.length, I = this.fill.idx;
    for (const s of [1, -1]) {
      const b = this.fill.count;
      for (const p of pts) this.vert(this.fill, x + p[0], y + p[1], s > 0 ? z1 : z0, 0, 0, s, C, k);
      for (const t of shape) I.push(b + t[0], b + t[s > 0 ? 1 : 2], b + t[s > 0 ? 2 : 1]);
    }
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, b = this.fill.count;
      for (const [e, zz] of [[p, z1], [q, z1], [p, z0], [q, z0]]) this.vert(this.fill, x + e[0], y + e[1], zz, nx, ny, 0, S2, k);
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
  skin(P, N2, k, pick) {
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
      const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], [a, d, e, f] = q.map(([u, v]) => P[v][u]), U = [d[0] - e[0], d[1] - e[1], d[2] - e[2]], V = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], n = N2[j][i], m = N2[j + 1][i + 1], out = (U[1] * V[2] - U[2] * V[1]) * (n[0] + m[0]) + (U[2] * V[0] - U[0] * V[2]) * (n[1] + m[1]) + (U[0] * V[1] - U[1] * V[0]) * (n[2] + m[2]) > 0;
      const put = (I, w) => {
        if (out) I.push(w[0], w[1], w[2], w[1], w[3], w[2]);
        else I.push(w[0], w[2], w[1], w[1], w[2], w[3]);
      };
      if (c === "glass") {
        put(G.idx, q.map(([u, v]) => at("g", u, v, () => {
          const p = this.v.set(P[v][u][0], P[v][u][1], P[v][u][2]).applyMatrix4(this.m), s = this.n.set(N2[v][u][0], N2[v][u][1], N2[v][u][2]).transformDirection(this.m), id = G.count;
          G.pos.push(p.x, p.y, p.z);
          G.nor.push(s.x, s.y, s.z);
          G.meta.push(this.bone, 0, 0, 0);
          return id;
        })));
        continue;
      }
      const C = hex(c);
      put(this.fill.idx, q.map(([u, v]) => at(c, u, v, () => this.vert(this.fill, P[v][u][0], P[v][u][1], P[v][u][2], N2[v][u][0], N2[v][u][1], N2[v][u][2], C, k))));
      if (k.ink !== "none") put(this.hull.idx, q.map(([u, v]) => at("h", u, v, () => this.hullVert(P[v][u][0], P[v][u][1], P[v][u][2], N2[v][u][0], N2[v][u][1], N2[v][u][2]))));
    }
  }
  /** A loose shape: points, their normals, and triangles that may run either way round. */
  patch(P, N2, tri, k) {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), at = P.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N2[i][0], N2[i][1], N2[i][2], C, k));
    for (const [a, b, c] of tri) {
      const u = [0, 1, 2].map((i) => P[b][i] - P[a][i]), v = [0, 1, 2].map((i) => P[c][i] - P[a][i]), n = N2[a];
      if ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0) this.fill.idx.push(at[a], at[b], at[c]);
      else this.fill.idx.push(at[a], at[c], at[b]);
    }
  }
  /** A picture: centre at (x,y,z), facing +z before the current transform. uv: [u0,v0,u1,v1]. */
  decal(w, h, x, y, z, uv, glow = 0, tint = "#ffffff", lamp2 = 0) {
    const b = this.decals, k = { c: tint, glow, lamp: lamp2 }, C = hex(tint), i = this.vert(b, x - w / 2, y - h / 2, z, 0, 0, 1, C, k, uv[0], uv[1]);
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
    const N2 = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N2[i * 4 + k] = Math.round(b.nor[i * 3 + k] * 127);
    g.setAttribute("normal", new THREE2.BufferAttribute(N2, 4, true));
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

// src/world/carKit.ts
var clamp = (x, a, b) => Math.max(a, Math.min(b, x));
var H = Math.PI / 2;
var BLACK = "#25222b";
var DARK = "#1b1a22";
function curve(k) {
  const K = [...k].sort((a, b) => a[0] - b[0]), n = K.length;
  if (n === 1) return () => K[0][1];
  const d = K.slice(1).map((p, i) => (p[1] - K[i][1]) / (p[0] - K[i][0])), m = K.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (z) => {
    if (z <= K[0][0]) return K[0][1];
    if (z >= K[n - 1][0]) return K[n - 1][1];
    let i = 0;
    while (z > K[i + 1][0]) i++;
    const h = K[i + 1][0] - K[i][0], t = (z - K[i][0]) / h, a = t * t * (3 - 2 * t);
    return K[i][1] * (1 - a) + K[i + 1][1] * a + h * (m[i] * t * (1 - t) ** 2 - m[i + 1] * t * t * (1 - t));
  };
}
var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
var CREST = 0.62;
var ROWS = [0, 0.7, 1.4, 2, 2.25, 2.5, 2.75, 3, 3.2, 3.45, 3.7, 4];
var ease = (u, hollow) => hollow ? u * u * (3 - 2 * u) : 1 - (1 - u) ** 2;
var soft = (p) => p.flatMap((b, i) => {
  const n = p.length, a = p[(i + n - 1) % n], c = p[(i + 1) % n], d = p[(i + 2) % n];
  return [0, 0.25, 0.5, 0.75].map((t) => [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
});
var LETTERS = { A: ["00 03 14 23 20", "02 22"], B: ["00 04 14 23 12 02", "12 21 20 00"], C: ["24 04 00 20"], D: ["00 04 14 23 21 10 00"], E: ["24 04 00 20", "02 12"], F: ["00 04 24", "02 12"], G: ["24 04 00 20 22 12"], H: ["00 04", "20 24", "02 22"], I: ["10 14"], K: ["00 04", "24 02 20"], L: ["04 00 20"], M: ["00 04 12 24 20"], N: ["00 04 20 24"], O: ["00 04 24 20 00"], P: ["00 04 24 22 02"], R: ["00 04 24 22 02", "12 20"], S: ["24 04 02 22 20 00"], T: ["10 14", "04 24"], U: ["04 00 20 24"], V: ["04 10 24"], X: ["00 24", "04 20"], "0": ["00 04 24 20 00"], "1": ["10 14"], "3": ["04 24 20 00", "02 22"], "4": ["20 24 01 21"], "6": ["24 04 00 20 22 02"], Y: ["04 12 24", "12 10"], "5": ["24 04 02 22 20 00"], "-": ["02 22"] };
var CarBody = class {
  constructor(b, s, paint, gloss2 = { fx: FX.GLOSS, ink: "hull" }, lining = null) {
    this.b = b;
    this.s = s;
    this.paint = paint;
    this.gloss = gloss2;
    this.lining = lining;
    this.w = curve(s.w);
    this.mid = curve(s.mid);
    this.low = curve(s.low);
    this.top = curve(s.top);
    this.n = curve(s.square);
    this.hc = curve(s.house?.w ?? s.cabin?.w ?? [[0, 0]]);
    this.hh = curve(s.house?.h ?? s.cabin?.h ?? [[0, 0]]);
    this.sx = s.sx ? curve(s.sx) : null;
    this.sy = curve(s.sy ?? [[0, 0]]);
    this.cave = curve(s.cave ?? [[0, 0]]);
    this.rx = curve((s.house?.rail ?? [[0, 0, 0]]).map((r) => [r[0], r[1]]));
    this.ry = curve((s.house?.rail ?? [[0, 0, 0]]).map((r) => [r[0], r[2]]));
    for (const w of [s.front, s.rear]) if (w.gap !== -1) this.humps.push([w.z, Math.max(0, w.r * 2 + (w.gap ?? 0.055) + 0.045 - (this.sx ? this.sy(w.z) : this.at(w.z, 0.7)[1]))]);
  }
  b;
  s;
  paint;
  gloss;
  lining;
  w;
  mid;
  low;
  top;
  n;
  hc;
  hh;
  sx;
  sy;
  cave;
  rx;
  ry;
  /** the panes of the door mirrors, left and right */
  glasses = [];
  /** low bonnets rise over the wheels: where, and how much */
  humps = [];
  /** All the feature lines at one place along the car. The same few places are asked for again and again, so they are kept. */
  section(z) {
    let c = this.cuts.get(z);
    if (c) return c;
    if (this.cuts.size > 4e3) this.cuts.clear();
    let up = 0;
    for (const [a, h] of this.humps) if (h) up += h * Math.exp(-(((z - a) / 0.36) ** 2));
    const W = this.w(z), m = this.mid(z);
    c = { W, m, l: this.low(z), e: 2 / this.n(z), up, T: this.top(z), cave: this.cave(z), X: this.sx ? Math.min(this.sx(z), W) : 0, Y: Math.max(this.sy(z) + up, m + 4e-3), y: Math.max(this.sy(z), m + 4e-3), rim: -1 };
    this.cuts.set(z, c);
    return c;
  }
  cuts = /* @__PURE__ */ new Map();
  /** A point of the body skin. `side`: 1 left, -1 right. */
  at(z, q, side = 1) {
    const { W, m, l, e, up, T, cave, X, Y } = this.section(z);
    if (q < 0.4) {
      const t = q / 0.4;
      return [side * (W * (1 - (1 - (this.s.tuck ?? 0.94)) * (1 - t) ** 2) - cave * Math.sin(Math.PI * t)), l + (m - l) * t, z];
    }
    if (!this.sx) {
      const f = (q - 0.4) / 0.6 * H;
      return [side * W * Math.pow(Math.max(0, Math.cos(f)), e), m + (T - m) * Math.pow(Math.sin(f), e) + up * Math.sin(2 * f), z];
    }
    if (q < CREST) {
      const f = (q - 0.4) / (CREST - 0.4) * H;
      return [side * (X + (W - X) * Math.pow(Math.max(0, Math.cos(f)), e)), m + (Y - m) * Math.pow(Math.sin(f), e), z];
    }
    const u = (q - CREST) / (1 - CREST);
    return [side * X * (1 - u), Y + (T - Y) * ease(u, Y > T), z];
  }
  /** Is this spot inside the body, in the section at `z`? */
  holds(z, x, y) {
    const { W, m, l, X, y: Y, T } = this.section(z);
    if (y < l || x > W) return false;
    if (x <= X && y > Math.min(Y, T) && y > Y + (T - Y) * ease(1 - x / X, Y > T)) return false;
    if (y <= m) return x <= this.flank(z, y);
    return y <= Y ? x <= X || x <= this.flank(z, y) : x <= X;
  }
  /** Half the width at a height. */
  flank(z, y) {
    const { W, m, l, X, y: Y, e, cave } = this.section(z);
    if (y <= m) {
      const t = clamp((y - l) / (m - l), 0, 1);
      return W * (1 - (1 - (this.s.tuck ?? 0.94)) * (1 - t) ** 2) - cave * Math.sin(Math.PI * t);
    }
    const f = Math.asin(Math.pow(clamp((y - m) / (Y - m), 0, 1), 1 / e));
    return X + (W - X) * Math.pow(Math.max(0, Math.cos(f)), e);
  }
  /** Lays a point of a drawing on to the skin. */
  on(view, u, v) {
    const { s } = this;
    if (view === "n" || view === "b") {
      const d = view === "n" ? -1 : 1, z0 = view === "n" ? s.z1 : s.z0, x2 = Math.abs(u);
      if (this.holds(z0, x2, v)) return [u, v, z0];
      let a2 = 0, b2 = 0.06;
      while (b2 < 1.5 && !this.holds(z0 + d * b2, x2, v)) {
        a2 = b2;
        b2 += 0.06;
      }
      for (let i = 0; i < 9; i++) {
        const m = (a2 + b2) / 2;
        if (this.holds(z0 + d * m, x2, v)) b2 = m;
        else a2 = m;
      }
      return [u, v, z0 + d * b2];
    }
    if (view === "s") {
      for (const w of [s.front, s.rear]) if (w.gap !== -1) {
        const R = w.r + (w.gap ?? 0.055) + 2e-3, dz = u - w.z, dy = v - w.r;
        if (dy < 0) {
          if (Math.abs(dz) < R) u = w.z + (Math.sign(dz) || 1) * R;
        } else {
          const d = Math.hypot(dz, dy);
          if (d < R) {
            const k = R / Math.max(d, 0.01);
            u = w.z + dz * k;
            v = w.r + dy * k;
          }
        }
      }
      let q = this.above(u, v);
      if (q > CREST) q = CREST;
      return this.at(u, q);
    }
    if (view === "t") {
      const x2 = Math.abs(u);
      let a2 = 0.4, b2 = 1;
      for (let i = 0; i < 15; i++) {
        const m = (a2 + b2) / 2;
        if (this.at(v, m)[0] > x2) a2 = m;
        else b2 = m;
      }
      return [u, this.at(v, a2)[1], v];
    }
    if (view === "cs") {
      let a2 = 0, b2 = 0.5;
      for (let i = 0; i < 12; i++) {
        const m = (a2 + b2) / 2;
        if (this.cab(u, m)[1] < v) a2 = m;
        else b2 = m;
      }
      return this.cab(u, a2);
    }
    const x = Math.abs(u);
    let a = 0, b = 1;
    for (let i = 0; i < 14; i++) {
      const m = (a + b) / 2;
      if (this.cab(v, m)[0] > x) a = m;
      else b = m;
    }
    return [u, this.cab(v, a)[1], v];
  }
  spots = /* @__PURE__ */ new Map();
  /** A little above the skin, with the direction it faces. Left and right are alike, so each spot is worked out once. */
  raised(view, u, v, lift) {
    const lies = view === "s" || view === "cs", m = !lies && u < 0 ? -1 : 1, key = view + (u * m).toFixed(5) + v.toFixed(5) + lift, k = this.spots.get(key) ?? this.lifted(view, u * m, v, lift);
    this.spots.set(key, k);
    return { p: [k.p[0] * m, k.p[1], k.p[2]], n: [k.n[0] * m, k.n[1], k.n[2]] };
  }
  lifted(view, u, v, lift) {
    const e = 8e-3, p = this.on(view, u, v), a = minus(this.on(view, u + e, v), this.on(view, u - e, v)), b = minus(this.on(view, u, v + e), this.on(view, u, v - e));
    let n = unit(cross(a, b));
    const face2 = view === "n" ? n[2] : view === "b" ? -n[2] : view === "s" || view === "cs" ? n[0] : n[1];
    if (face2 < 0) n = [-n[0], -n[1], -n[2]];
    if (!(Math.hypot(n[0], n[1], n[2]) > 0.5)) n = view === "n" ? [0, 0, 1] : view === "b" ? [0, 0, -1] : [0, 1, 0];
    lift = lift * 1.5 + 4e-3;
    return { p: [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], n };
  }
  /** Mirrors a drawing: one that begins and ends on the middle line becomes a single shape, any other is drawn on both sides. */
  both(view, p, o, open) {
    if (view === "s" || view === "cs") return (o.side ? [o.side] : [1, -1]).map((k) => ({ p, flip: k < 0 }));
    const l = p.length - 1;
    if (Math.abs(p[0][0]) < 1e-6 && Math.abs(p[l][0]) < 1e-6 && !open || open && Math.abs(p[0][0]) < 1e-6) return [{ p: [...p, ...p.slice(open ? 1 : 1, open ? void 0 : -1).map((q) => [-q[0], q[1]]).reverse()].slice(0), flip: false }].map((q) => open ? { p: [...p.slice(1).map((v) => [-v[0], v[1]]).reverse(), ...p], flip: false } : q);
    return (o.side ? [o.side] : [1, -1]).map((k) => ({ p: k > 0 ? p : p.map((q) => [-q[0], q[1]]), flip: false }));
  }
  /** A coloured shape on the skin, outlined in ink. */
  patch(view, pts, c, k = {}) {
    for (const { p: raw, flip } of this.both(view, pts, k, false)) {
      const shape = k.round ? soft(raw) : raw, q = [], L = 0.075;
      shape.forEach((a, i) => {
        const b = shape[(i + 1) % shape.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / L));
        for (let j = 0; j < n; j++) q.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
      });
      let tri = THREE3.ShapeUtils.triangulateShape(q.map((v) => new THREE3.Vector2(v[0], v[1])), []);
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
          const o = n === 1 ? e.indexOf(true) : (e.indexOf(false) + 1) % 3, A = t[o], B = t[(o + 1) % 3], C = t[(o + 2) % 3], m = half(A, B);
          if (n === 1) out.push([A, m, C], [m, B, C]);
          else {
            const h = half(B, C);
            out.push([m, B, h], [A, m, h], [A, h, C]);
          }
        }
        tri = out;
      }
      const S2 = V.map((v) => {
        const r = this.raised(view, v[0], v[1], k.lift ?? 6e-3);
        if (flip) {
          r.p[0] *= -1;
          r.n[0] *= -1;
        }
        return r;
      });
      this.b.patch(S2.map((r) => r.p), S2.map((r) => r.n), tri, { ...k, c });
      if (k.line !== false) this.b.polyline(q.map((_, i) => {
        const r = S2[i];
        return [r.p[0] + r.n[0] * 2e-3, r.p[1] + r.n[1] * 2e-3, r.p[2] + r.n[2] * 2e-3];
      }), true, true);
    }
  }
  along(view, pts, o, lift) {
    return this.both(view, pts, o, true).map(({ p, flip }) => {
      const out = [];
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.11));
        for (let j = i ? 1 : 0; j <= n; j++) {
          const t = j / n, z = p[Math.max(0, i - 1)], y = p[Math.min(p.length - 1, i + 2)], g = (k) => o.round ? 0.5 * (2 * a[k] + (b[k] - z[k]) * t + (2 * z[k] - 5 * a[k] + 4 * b[k] - y[k]) * t * t + (3 * a[k] - z[k] - 3 * b[k] + y[k]) * t * t * t) : a[k] + (b[k] - a[k]) * t, r = this.raised(view, g(0), g(1), lift).p;
          if (flip) r[0] *= -1;
          out.push(r);
        }
      }
      return out;
    });
  }
  /** An ink line on the skin: a gap, a crease. */
  ink(view, pts, o = {}) {
    for (const l of this.along(view, pts, o, 6e-3)) this.b.polyline(l, false, !o.thick);
  }
  /** A round moulding or a strip of light along the skin. */
  tube(view, pts, r, k, o = {}) {
    for (const l of this.along(view, pts, o, o.lift ?? r * 0.4)) this.b.bar(l, r, { ink: "hull", ...k }, 6, l.length * 2);
  }
  /** A net behind an opening: `box` is [x0, x1, y0, y1] on one side, drawn on both. */
  net(view, box, nx, ny, c = "#55525f", lift = 0.012) {
    const [x0, x1, y0, y1] = box, k = { c, ink: "none" };
    for (let i = 0; i < ny; i++) {
      const y = y0 + (y1 - y0) * (i + 0.5) / ny;
      this.tube(view, [[x0, y], [x1, y]], 35e-4, k, { lift });
    }
    for (let i = 0; i < nx; i++) {
      const x = x0 + (x1 - x0) * (i + 0.5) / nx;
      this.tube(view, [[x, y0], [x, y1]], 35e-4, k, { lift });
    }
  }
  /** Letters on the nose or the tail, `size` high, with the middle of the word at (x, y). Pale ones are little bars, without a colour they are ink. */
  write(view, word, x, y, size, c, o = {}) {
    const d = view === "b" ? -1 : 1, step = size * (0.62 + (o.gap ?? 0.3)), x0 = x - d * step * (word.length - 1) / 2;
    [...word].forEach((l, i) => {
      for (const line of LETTERS[l] ?? []) {
        const p = line.split(" ").map((q) => [x0 + d * (i * step + (+q[0] / 2 - 0.5) * size * 0.62), y + (+q[1] / 4 - 0.5) * size]);
        if (c) this.tube(view, p, size * 0.095, { c, ink: "none" }, { side: 1, lift: o.lift ?? 0.012 });
        else this.ink(view, p, { side: 1, lift: o.lift });
      }
    });
  }
  /** A number plate standing a little off the tail. */
  plateOn(x, y, z, w = 0.42, h = 0.115, word = "ABRASH", c = "#f6e7bf") {
    const { b } = this;
    b.at(x, y, z, Math.PI, () => {
      b.rbox(w, h, 0.014, 0, 0, 0, 6e-3, { c, ink: "hull" });
      const s = h * 0.56, step = s * 0.86;
      [...word].forEach((l, i) => {
        for (const line of LETTERS[l] ?? []) b.polyline(line.split(" ").map((q) => [(i - (word.length - 1) / 2) * step + (+q[0] / 2 - 0.5) * s * 0.6, h / 2 + (+q[1] / 4 - 0.5) * s, 0.01]), false, true);
      });
    });
  }
  /** The floor under the tail, sweeping up towards its lower edge, with upright fins in the tunnel below it. `w`: half its width at the back; `out`: how far it reaches past the tail. */
  diffuser(w, xs, out = 0.03, y1 = this.low(this.s.z0) + 0.02, deep = 0.17) {
    const { b, s } = this, z1 = s.z0 - out, z0 = s.z0 + 0.62, y0 = 0.12, at = (t) => [y0 + (y1 - y0) * (t * t * 0.55 + t * 0.45), z0 + (z1 - z0) * t], ring = (t) => {
      const [y, z] = at(t), q = w * (0.94 + 0.06 * t);
      return [[-q, y, z], [q, y, z], [q, y + 0.03, z], [-q, y + 0.03, z]];
    };
    b.loft([0, 0.25, 0.5, 0.75, 1].map(ring), { c: "#34323d", ink: "hull" });
    for (const x of [...xs, -w + 0.012, w - 0.012]) {
      const [ya, za] = at(0.15), [yb, zb] = at(1), yl = Math.max(0.1, yb - deep);
      b.at(x, 0, 0, -H, () => b.extrude([[za, ya - 0.03], [zb + 0.02, yl], [zb - 5e-3, yl + 0.02], [zb - 5e-3, yb + 0.012], [za, ya + 0.01]].map(([z, y]) => [z, y]).reverse(), 0.018, 0, 0, 0, { c: "#4a4855", ink: "thin" }));
    }
  }
  /** A flat plate seen from above, [x, z], from one side to the other: a splitter, a sill, a floor. */
  plate(pts, y, h, c, k = {}) {
    const l = pts.length - 1, one = Math.abs(pts[0][0]) < 1e-6 && Math.abs(pts[l][0]) < 1e-6, all = one ? [[...pts, ...pts.slice(1, -1).map((p) => [-p[0], p[1]]).reverse()]] : [pts, pts.map((p) => [-p[0], p[1]])];
    for (const p of all) {
      const q = p.map((v) => [v[0], -v[1]]), area = q.reduce((s, v, i) => {
        const w = q[(i + 1) % q.length];
        return s + v[0] * w[1] - w[0] * v[1];
      }, 0);
      this.b.at(0, y + h / 2, 0, 0, () => this.b.extrude(area > 0 ? q : q.reverse(), h, 0, 0, 0, { c, ...k }), -H);
    }
  }
  /** A splitter that follows the outline of the nose or tail. */
  lip(view, y, h, out, wide, back, c) {
    const d = view === "n" ? 1 : -1, e = Array.from({ length: 9 }, (_, i) => {
      const x = wide * Math.sin(i / 8 * H), at = this.on(view, x, Math.max(y, this.low(view === "n" ? this.s.z1 : this.s.z0) + 0.05));
      return [x, at[2] + d * out * (1 - 0.3 * (i / 8) ** 3)];
    }), end = (view === "n" ? this.s.z1 : this.s.z0) - d * back;
    this.plate([...e, [wide, end], [0, end]], y, h, c);
  }
  normal(P, z, q, zc) {
    const d = 0.012, a = unit(cross(minus(P(z + d, q), P(z - d, q)), minus(P(z, Math.min(1, q + d)), P(z, Math.max(0, q - d))))), p = P(z, q), o = a[0] * p[0] + a[1] * (p[1] - 0.3) + a[2] * (p[2] - zc) * 0.15;
    return o < 0 ? [-a[0], -a[1], -a[2]] : a;
  }
  arch(z) {
    let y = -9;
    for (const w of [this.s.front, this.s.rear]) {
      const R = w.r + (w.gap ?? 0.055), d = Math.abs(z - w.z);
      if (d < R) y = Math.max(y, w.r + Math.sqrt(R * R - d * d));
    }
    return y;
  }
  /** The first `q` that lies above `y`. */
  above(z, y) {
    if (this.at(z, 0)[1] >= y) return 0;
    let a = 0, b = 0.7;
    for (let i = 0; i < 18; i++) {
      const m = (a + b) / 2;
      if (this.at(z, m)[1] < y) a = m;
      else b = m;
    }
    return b;
  }
  /** The `q` where the opening for the cabin begins. */
  rimQ(z) {
    const c = this.section(z);
    if (c.rim >= 0) return c.rim;
    const x = this.hc(z);
    let a = 0.4, b = 1;
    for (let i = 0; i < 18; i++) {
      const m = (a + b) / 2;
      if (this.at(z, m)[0] > x) a = m;
      else b = m;
    }
    return c.rim = a;
  }
  stations(z0, z1, step) {
    const out = /* @__PURE__ */ new Set(), n = Math.max(1, Math.round((z1 - z0) / step));
    for (let i = 0; i <= n; i++) out.add(z0 + (z1 - z0) * i / n);
    for (const w of [this.s.front, this.s.rear]) {
      const R = w.r + (w.gap ?? 0.055);
      for (const t of [-1, -0.985, -0.94, -0.86, 0.86, 0.94, 0.985, 1]) {
        const z = w.z + R * t;
        if (z > z0 + 0.01 && z < z1 - 0.01) out.add(z);
      }
    }
    if (this.sx) {
      for (const o of [8e-3, 0.025, 0.055, 0.095, 0.15, 0.22]) for (const z of [this.s.z0 + o, this.s.z1 - o]) if (z > z0 + 4e-3 && z < z1 - 4e-3) out.add(z);
    }
    for (const z of this.paint.cuts ?? []) if (z > z0 + 0.01 && z < z1 - 0.01) out.add(z);
    const l = [...out].sort((a, b) => a - b);
    return l.filter((z, i) => !i || z - l[i - 1] > 4e-3);
  }
  /** The painted body, with an opening for the cabin and round wheel arches. */
  shell(step = 0.11, rows = 9) {
    const { s, b, paint: p } = this, c = s.house ?? s.cabin, parts = c ? [[s.z0, c.c, false], [c.c, c.a, true], [c.a, s.z1, false]] : [[s.z0, s.z1, false]], zc = (s.z0 + s.z1) / 2;
    for (const [from, to, open] of parts) {
      if (to - from < 0.02) continue;
      const Z = this.stations(from, to, step);
      for (const side of [1, -1]) {
        const Q = (z) => {
          const a = this.above(z, this.arch(z)), e = open ? this.rimQ(z) : 1;
          return this.sx ? ROWS.map((r) => clamp(r < 2 ? r * 0.2 : r < 3 ? 0.4 + (r - 2) * (CREST - 0.4) : CREST + (r - 3) * (Math.max(e, CREST) - CREST), a, Math.max(a, e))) : Array.from({ length: rows + 1 }, (_, i) => a + (Math.max(a, e) - a) * i / rows);
        }, f = (z, q) => this.at(z, q, side), P = Z.map((z) => Q(z).map((q) => f(z, q))), N2 = Z.map((z) => Q(z).map((q) => this.normal(f, z, q, zc)));
        b.skin(P, N2, this.gloss, (i, j) => {
          const z = (Z[j] + Z[j + 1]) / 2, l = Q(z);
          return p.tone?.(z, (l[i] + l[i + 1]) / 2) ?? p.body;
        });
      }
    }
    for (const [z, d] of [[s.z0, -1], [s.z1, 1]]) {
      const Q = Array.from({ length: 13 }, (_, i) => i / 12), y = (this.low(z) + this.top(z)) / 2;
      for (const side of [1, -1]) {
        const skin = (e, g) => this.at(e, g, side), sill = this.sx ? [[0, this.low(z), z]] : [], flat = sill.map(() => [0, 0, d]);
        b.skin([[...sill, ...Q.map((q) => this.at(z, q, side))], [...sill, ...Q].map(() => [0, y, z])], [[...flat, ...Q.map((q) => this.sx ? this.normal(skin, z - d * 4e-3, Math.min(q, 0.985), zc) : [0, 0, d])], [...sill, ...Q].map(() => [0, 0, d])], this.gloss, (i) => p.tone?.(z, Q[Math.min(i, 12)]) ?? p.body);
      }
    }
    b.box(this.w(0) * 1.7, 0.03, s.z1 - s.z0 - (this.sx ? 1 : 0.5), 0, Math.max(0.1, this.low(0) + (this.sx ? 0.03 : 0)), zc, { c: DARK, ink: "none", bottom: true });
    for (const w of [s.front, s.rear]) if (w.gap !== -1) for (const side of [1, -1]) {
      const R = w.r + (w.gap ?? 0.055) + 8e-3, x = this.w(w.z), d = w.w + 0.16;
      const roof = (u, z, y) => {
        let l = 0.4, h = 1;
        for (let i = 0; i < 12; i++) {
          const m = (l + h) / 2;
          if (this.at(z, m)[0] > u) l = m;
          else h = m;
        }
        return Math.min(y, this.at(z, l)[1] - 0.014);
      }, G = [0, 0.34, 0.67, 1].map((t) => x - 0.03 - d * t), dip = this.sx ? -Math.asin(clamp((this.low(w.z) + 0.02 - w.r) / R, -1, 0)) : 0.35, T = Array.from({ length: 17 }, (_, i) => -dip + (Math.PI + 2 * dip) * i / 16), pt = (u, a) => {
        const z = w.z - Math.cos(a) * R;
        return [side * u, roof(Math.max(0, u), z, w.r + Math.sin(a) * R), z];
      };
      b.skin(G.map((u) => T.map((a) => pt(u, a))), G.map(() => T.map((a) => [0, -Math.sin(a), Math.cos(a)])), { ink: "none" }, () => DARK);
      b.skin([T.map((a) => pt(G[3], a)), T.map(() => [side * G[3], w.r, w.z])], [0, 1].map(() => T.map(() => [side, 0, 0])), { ink: "none" }, () => DARK);
      const A = Array.from({ length: 15 }, (_, i) => {
        const a = Math.PI * i / 14, z = w.z - Math.cos(a) * (R - 8e-3), y = w.r + Math.sin(a) * (R - 8e-3);
        const q = this.above(z, y);
        return this.at(z, q, side);
      });
      b.polyline(A.map((v) => [v[0] + side * 4e-3, v[1], v[2]]), false, true);
    }
  }
  /** Height of the cabin along the middle. It comes down on to the body at both ends, so that no gap is left. */
  near(z) {
    const c = this.s.house;
    return clamp(Math.min(z - c.c, c.a - z) / 0.04, 0, 1);
  }
  lid(z) {
    const e = this.near(z);
    return this.hh(z) * e + (this.top(z) + 3e-3) * (1 - e);
  }
  /** A point of the cabin: `f` runs from its foot (0) to the middle of the roof (1). */
  cab(z, f, side = 1) {
    if (this.s.house) {
      const o = this.at(z, this.rimQ(z)), rx = Math.min(this.rx(z), o[0]), ry = o[1] + 2e-3 + Math.max(0, this.ry(z) - o[1] - 2e-3) * this.near(z);
      if (f < 0.5) {
        const t = clamp(f * 2, 0, 1);
        return [side * (o[0] + (rx - o[0]) * t + 0.022 * Math.sin(Math.PI * t) * Math.min(1, (ry - o[1]) * 5)), o[1] + (ry - o[1]) * t, z];
      }
      const a2 = clamp(f * 2 - 1, 0, 1) * H, e2 = 2 / (this.s.house.crown ?? 2.3);
      return [side * rx * Math.pow(Math.max(0, Math.cos(a2)), e2), ry + Math.max(2e-3, this.lid(z) - ry) * Math.pow(Math.sin(a2), e2), z];
    }
    const c = this.s.cabin, base = this.at(z, this.rimQ(z)), e = 2 / c.square, a = clamp(f, 0, 1) * H;
    return [side * base[0] * Math.pow(Math.max(0, Math.cos(a)), e), base[1] + Math.max(4e-3, this.hh(z) - base[1]) * Math.pow(Math.sin(a), e), z];
  }
  cabin(step = 0.11) {
    if (this.s.house) {
      this.greenhouse(step);
      return;
    }
    const { s, b, paint: p } = this, c = s.cabin;
    if (!c) return;
    const Z = [.../* @__PURE__ */ new Set([...this.stations(c.c, c.r, step), ...this.stations(c.r, c.f, step), ...this.stations(c.f, c.a, step), ...c.b !== void 0 ? [c.b - 0.05, c.b + 0.05] : []])].sort((a, d) => a - d).filter((z, i, l) => !i || z - l[i - 1] > 6e-3), zc = (c.a + c.c) / 2, post2 = p.post ?? p.body, roof = p.roof ?? p.body;
    const edge = (z) => c.side * (z > c.f ? (c.a - z) / (c.a - c.f) : z < c.r ? (z - c.c) / (c.r - c.c) : 1), lo = (z) => clamp(edge(z) - c.post, 0, 1), hi = (z) => clamp(edge(z) + c.post * 0.55, 0.012, 1);
    for (const side of [1, -1]) {
      const f = (z, v) => this.cab(z, v, side), band = (from, to, n, pick) => {
        const F = (z) => Array.from({ length: n + 1 }, (_, i) => from(z) + (to(z) - from(z)) * i / n);
        b.skin(Z.map((z) => F(z).map((v) => f(z, v))), Z.map((z) => F(z).map((v) => this.normal(f, z, clamp(v, 0.02, 0.985), zc))), this.gloss, (i, j) => pick((Z[j] + Z[j + 1]) / 2, i));
      };
      band(() => 0, lo, 4, (z) => c.b !== void 0 && Math.abs(z - c.b) < 0.05 ? post2 : "glass");
      band(lo, hi, 1, () => post2);
      band(hi, () => 1, 6, (z) => z > c.f ? "glass" : z > c.r ? roof : c.back);
      const ink = (g, l = Z) => b.polyline(l.map((z) => {
        const v = f(z, g(z));
        return [v[0] * 1.003, v[1] + 3e-3, v[2]];
      }), false, true);
      ink(() => 0);
      ink(lo);
      ink(hi);
    }
    for (const z of [c.f, c.r]) if (z === c.f || c.back === "glass") {
      const l = Array.from({ length: 9 }, (_, i) => hi(z) + (1 - hi(z)) * i / 8);
      for (const side of [1, -1]) b.polyline(l.map((v) => {
        const q = this.cab(z, v, side);
        return [q[0], q[1] + 4e-3, q[2]];
      }), false, true);
    }
  }
  greenhouse(step) {
    const { s, b, paint: p } = this, c = s.house, post2 = p.post ?? p.body, roof = p.roof ?? p.body, w = c.post ?? 0.1, zc = (c.a + c.c) / 2, W = c.win.map((l) => ({ lo: curve(l.map((k) => [k[0], k[1]])), hi: curve(l.map((k) => [k[0], k[2]])), z0: Math.min(...l.map((k) => k[0])), z1: Math.max(...l.map((k) => k[0])) })), marks = [...W.flatMap((q) => [q.z0, q.z1, q.z0 + 0.02, q.z1 - 0.02]), ...c.screen, ...c.rear ?? [], ...c.rail.map((r) => r[0])];
    const Z = [.../* @__PURE__ */ new Set([...this.stations(c.c, c.a, step), c.a - 0.012, c.a - 0.035, c.c + 0.012, c.c + 0.035, ...marks])].filter((z) => z >= c.c && z <= c.a).sort((a, d) => a - d).filter((z, i, l) => !i || z - l[i - 1] > 3e-3), near = (z) => W.reduce((m, q) => {
      const d = Math.max(0, q.z0 - z, z - q.z1), e = Math.max(0, m.z0 - z, z - m.z1);
      return d < e ? q : m;
    }), inside = (z) => W.some((q) => z > q.z0 && z < q.z1);
    const glazed = (z) => z > c.screen[0] && z < c.screen[1] || !!c.rear && z > c.rear[0] && z < c.rear[1];
    const rows = (z) => {
      const q = near(z), lo = clamp(q.lo(z), 0.02, 0.97) / 2, hi = clamp(q.hi(z), lo * 2 + 4e-3, 0.985) / 2;
      return [0, lo, lo + (hi - lo) / 2, hi, 0.5, 0.5 + w / 2, 0.5 + w, 0.64, 0.72, 0.82, 0.91, 1].map((v, i, l) => i ? Math.max(v, l[i - 1]) : v);
    };
    for (const side of [1, -1]) {
      const f = (z, v) => this.cab(z, v, side), P = Z.map((z) => rows(z).map((v) => f(z, v))), N2 = Z.map((z) => rows(z).map((v) => {
        const n = this.normal(f, z, clamp(v < 0.5 ? Math.min(v, 0.485) : Math.max(v, 0.515), 0.015, 0.985), zc);
        return n;
      }));
      b.skin(P, N2, this.gloss, (i, j) => {
        const z = (Z[j] + Z[j + 1]) / 2;
        if (i < 4) return (i === 1 || i === 2) && inside(z) ? "glass" : i === 0 && !p.post ? p.body : post2;
        if (i >= 6 && glazed(z)) return "glass";
        return i < 6 && (z > c.screen[0] || c.rear && z < c.rear[1]) ? post2 : z > c.screen[1] ? "#25222b" : c.rear && z < c.rear[0] ? p.body : z < (p.behind ?? -9) ? p.deck ?? roof : roof;
      });
      if (this.lining) {
        const inner = P.map((r, j) => r.map((v, i) => {
          const n = N2[j][i];
          return [v[0] - n[0] * 0.013, v[1] - n[1] * 0.013, v[2] - n[2] * 0.013];
        })), L = this.lining;
        b.skin(inner, N2.map((r) => r.map((n) => [-n[0], -n[1], -n[2]])), { ink: "none" }, (i, j) => {
          const z = (Z[j] + Z[j + 1]) / 2;
          if (i < 4) return (i === 1 || i === 2) && inside(z) ? null : i < 1 ? null : L;
          return i >= 6 && glazed(z) || z > c.screen[0] + 0.02 && i >= 6 ? null : L;
        });
      }
      const ink = (g, l) => {
        if (l.length > 1) b.polyline(l.map((z) => {
          const v = f(z, g(z));
          return [v[0] + side * 4e-3, v[1] + 3e-3, v[2]];
        }), false, true);
      };
      ink(() => 0, Z);
      for (const q of W) {
        const l = Z.filter((z) => z >= q.z0 - 1e-6 && z <= q.z1 + 1e-6), e = (z, k) => {
          const r = rows(clamp(z, q.z0 + 1e-5, q.z1 - 1e-5));
          return r[k ? 3 : 1];
        };
        ink((z) => e(z, 0), l);
        ink((z) => e(z, 1), l);
        for (const z of [q.z0, q.z1]) {
          const a = f(z, e(z, 0)), d = f(z, e(z, 1));
          b.polyline([[a[0] + side * 4e-3, a[1], a[2]], [d[0] + side * 4e-3, d[1], d[2]]], false, true);
        }
      }
      for (const g of [c.screen, ...c.rear ? [c.rear] : []]) {
        const l = Z.filter((z) => z >= g[0] - 1e-6 && z <= g[1] + 1e-6);
        ink(() => 0.5 + w, l);
        for (const z of g) b.polyline(Array.from({ length: 9 }, (_, i) => {
          const v = f(z, 0.5 + w + (0.5 - w) * i / 8);
          return [v[0], v[1] + 4e-3, v[2]];
        }), false, true);
      }
    }
  }
  /** Lines drawn on the skin, on both sides: door gaps, creases. */
  line(p, thin = true, sides = [1, -1]) {
    for (const s of sides) {
      const P = [];
      for (let i = 0; i < p.length - 1; i++) {
        const [a, u] = p[i], [d, v] = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(d - a, (v - u) * 1.6) / 0.13));
        for (let k = i ? 1 : 0; k <= n; k++) {
          const z = a + (d - a) * k / n, q = u + (v - u) * k / n, m = this.normal((e, g) => this.at(e, g, s), z, q, 0), o = this.at(z, q, s);
          P.push([o[0] + m[0] * 5e-3, o[1] + m[1] * 5e-3, o[2] + m[2] * 5e-3]);
        }
      }
      this.b.polyline(P, false, thin);
    }
  }
  /** A round moulding laid along the skin. */
  trim(p, r, c, sides = [1, -1], fx = FX.GLOSS) {
    for (const s of sides) this.b.bar(p.map(([z, q]) => {
      const o = this.at(z, q, s), m = this.normal((e, g) => this.at(e, g, s), z, q, 0);
      return [o[0] + m[0] * r * 0.4, o[1] + m[1] * r * 0.4, o[2] + m[2] * r * 0.4];
    }), r, { c, fx, ink: "hull" }, 6);
  }
  /** A coloured patch on the skin between two edges, each given as [z, q0, q1] along its length: lights, vents, stripes. */
  area(p, c, k = {}, sides = [1, -1]) {
    const A = p.map((v) => v[0]), g = [1, 2].map((i) => curve(p.map((v) => [v[0], v[i]]))), z0 = Math.min(...A), z1 = Math.max(...A), n = Math.max(2, Math.ceil((z1 - z0) / 0.1)), m = Math.max(1, Math.ceil(Math.max(...p.map((v) => Math.abs(v[2] - v[1]))) / 0.09)), lift = k.lift ?? 6e-3;
    for (const s of sides) {
      const Z = Array.from({ length: n + 1 }, (_, i) => z0 + (z1 - z0) * i / n), f = (e, q) => this.at(e, q, s), Q = (z) => {
        const a = Math.max(g[0](z), this.above(z, this.arch(z))), e = Math.max(a, g[1](z));
        return Array.from({ length: m + 1 }, (_, i) => a + (e - a) * i / m);
      }, N2 = Z.map((z) => Q(z).map((q) => this.normal(f, z, q, 0))), P = Z.map((z, j) => Q(z).map((q, i) => {
        const o = f(z, q), e = N2[j][i];
        return [o[0] + e[0] * lift, o[1] + e[1] * lift, o[2] + e[2] * lift];
      }));
      this.b.skin(P, N2, { ...k, ink: "none" }, () => c);
      if (k.line !== false) {
        const R = P.map((r) => r[m]).reverse();
        this.b.polyline([...P.map((r) => r[0]), ...P[n], ...R, ...P[0].slice().reverse()].filter((v, i, l) => !i || v !== l[i - 1]), false, true);
      }
    }
  }
  /** One wheel round its own axle. The rim faces outwards. */
  wheel(w, side, rim, o = {}) {
    const { b } = this, r = w.r, k = r * (o.size ?? 0.7), n = o.spokes ?? 5, W = w.w, dish = o.dish ?? 0.045;
    b.at(side * w.x, r, w.z, 0, () => {
      b.lathe([[k, -W * 0.5], [r * 0.95, -W * 0.5], [r, -W * 0.38], [r, W * 0.38], [r * 0.95, W * 0.5], [k, W * 0.5]], 0, 0, 0, { c: o.tyre ?? "#2a2831", ink: "hull" }, 20);
      b.lathe([[k, -W * 0.5], [k * 0.96, W * 0.2], [k * 0.96, W * 0.5 - 6e-3]], 0, 0, 0, { c: DARK, ink: "none" }, 18, false);
      b.lathe([[k * 0.91, W * 0.5 + 4e-3], [k * 1.02, W * 0.5 + 0.01], [k * 1.03, W * 0.5 - 4e-3]], 0, 0, 0, { c: rim, ink: "none" }, 20, false);
      b.lathe([[k * 0.6, W * 0.5 - 0.1], [0, W * 0.5 - 0.1]], 0, 0, 0, { c: "#8d929c", ink: "none" }, 14, false);
      if (o.plain) {
        b.lathe([[k * 0.98, W * 0.5 - 0.012], [k * 0.8, W * 0.5 - 0.035], [k * 0.6, W * 0.5 - 0.03], [k * 0.55, W * 0.5 + 2e-3], [k * 0.3, W * 0.5 + 0.016], [0, W * 0.5 + 0.02]], 0, 0, 0, { c: o.plain, ink: "none" }, 18);
        b.polyline(Array.from({ length: 18 }, (_, i) => {
          const a = i / 18 * Math.PI * 2;
          return [Math.sin(a) * k * 0.57, W * 0.5 + 4e-3, Math.cos(a) * k * 0.57];
        }), true, true);
      }
      if (o.stripe) b.lathe([[r * 0.97, W * 0.5 + 1e-3], [r * 0.9, W * 0.5 + 4e-3], [r * 0.885, W * 0.5 + 4e-3]], 0, 0, 0, { c: o.stripe, ink: "none" }, 20, false);
      for (let i = 0; i < (o.plain ? 0 : n); i++) b.at(0, 0, 0, i / n * Math.PI * 2, () => {
        const t = o.thin ?? 0.055;
        if (o.fork) {
          for (const d of [-1, 1]) {
            const y = W * 0.5 - dish, e = Math.sin(o.fork) * k * 0.97, g = Math.cos(o.fork) * k * 0.97;
            b.bar([[0, y, 0.03], [d * e * 0.3, y + 8e-3, k * 0.42], [d * e, y + 0.018, g]], t * 0.5, { c: rim, ink: "hull" }, 5, 3);
          }
          return;
        }
        b.box(t, 0.026, k * 0.92, 0, W * 0.5 - dish, k * 0.48, { c: rim, ink: "thin" });
      });
      b.lathe([[0.052, W * 0.5 - dish], [0.05, W * 0.5 - 8e-3], [0, W * 0.5]], 0, 0, 0, { c: o.hub ?? rim, ink: "none" }, 10, false);
    }, 0, -side * H);
  }
  /** Door handles. */
  handle(z, y, c = BLACK) {
    for (const s of [1, -1]) {
      const p = this.on("s", z, y);
      this.b.rbox(0.022, 0.024, 0.15, s * (p[0] + 4e-3), y, z, 9e-3, { c, ink: "none" });
    }
  }
  /** A door mirror, turned towards the driver. Its pane is a little smaller than its shell, and looks back. */
  mirror(z, y, x, c = this.paint.body) {
    const b = this.b;
    for (const s of [1, -1]) {
      b.bar([[s * (x - 0.1), y - 0.05, z], [s * (x + 0.06), y, z - 0.02]], 0.016, { c: BLACK, ink: "none" }, 5);
      const at = [s * (x + 0.12), y + 0.0175, z - 0.02], yaw = s * 0.34;
      b.at(at[0], at[1], at[2], yaw, () => {
        b.rbox(0.196, 0.125, 0.085, 0, -0.0625, 0, 0.04, { c, ink: "hull", fx: FX.GLOSS });
        b.rbox(0.182, 0.112, 0.012, 0, -0.056, -0.04, 5e-3, { c: BLACK, ink: "none" });
        b.box(0.166, 0.096, 4e-3, 0, -0.048, -0.0462, { c: "#cfe6ea", ink: "none" });
      });
      this.glasses.push({ x: at[0] - Math.sin(yaw) * 0.0495, y: at[1], z: at[2] - Math.cos(yaw) * 0.0495, w: 0.166, h: 0.096, yaw });
    }
  }
  /** Pipes at the back. */
  pipes(xs, y, z, r = 0.045, c = "#c9ced6") {
    for (const x of xs) this.b.at(x, y, z, 0, () => {
      this.b.lathe([[r * 0.72, 0], [r * 0.72, 0.1], [r, 0.1], [r, 0]], 0, 0, 0, { c, ink: "hull" }, 12, false);
      this.b.lathe([[r * 0.72, 0.03], [0, 0.03]], 0, 0, 0, { c: DARK, ink: "none" }, 10, false);
    }, -H);
  }
  /** A wing on two stays. `chord` is its depth, `w` half its width. */
  wing(z, y, w, chord, foot, c, ends = 0.16, stay = 0.62, tilt = 0.14) {
    const { b } = this;
    b.at(0, y, z, 0, () => {
      b.rbox(w * 2, 0.035, chord, 0, 0, 0, 0.016, { c, ink: "hull", fx: FX.GLOSS, bottom: true });
      for (const s of [1, -1]) if (ends) b.box(0.022, ends, chord * 1.12, s * w, -ends * 0.55, 0, { c, bottom: true });
    }, tilt);
    for (const s of [1, -1]) b.box(0.035, y - foot, chord * 0.45, s * w * stay, foot, z + 0.02, { c: BLACK, ink: "thin" });
  }
};

// src/systems/voices.ts
var even2 = (n, bank = (i) => i % 2) => Array.from({ length: n }, (_, i) => [i * 720 / n, bank(i)]);
var CROSS = even2(8, (i) => [0, 1, 0, 0, 1, 0, 1, 1][i]);
var FLAT = even2(8);
var VOICES = {
  // cars
  chiron: { idle: 850, red: 6900, fire: even2(16), pipe: 42, ring: 0.5, open: 2100, tone: [[120, 6], [420, 4]], rough: 0.25, bite: 1.5, turbo: 0.85, pop: 0.25 },
  jesko: { idle: 900, red: 8500, fire: FLAT, pipe: 68, ring: 0.58, open: 4600, tone: [[240, 5], [1250, 6]], rough: 0.3, bite: 2.2, turbo: 0.8, pop: 0.9 },
  aventador: { idle: 1e3, red: 8500, fire: even2(12), apart: 0.03, pipe: 88, ring: 0.56, open: 6200, tone: [[850, 7], [1750, 8]], rough: 0.16, bite: 2.3, pop: 1 },
  f40: { idle: 1e3, red: 7750, fire: FLAT, pipe: 74, ring: 0.55, open: 3500, tone: [[300, 6], [900, 5]], rough: 0.35, bite: 2, turbo: 1, pop: 0.6 },
  p1: { idle: 950, red: 8500, fire: FLAT, pipe: 62, ring: 0.52, open: 3300, tone: [[210, 6], [760, 5]], rough: 0.25, bite: 1.9, turbo: 1, pop: 0.6 },
  "911": { idle: 900, red: 9e3, fire: even2(6), pipe: 96, ring: 0.68, open: 5600, tone: [[430, 6], [1350, 7]], rough: 0.28, bite: 2.1, pop: 0.45 },
  gtr: { idle: 950, red: 8e3, fire: even2(6, () => 0), pipe: 58, ring: 0.58, open: 3700, tone: [[290, 5], [900, 7]], rough: 0.22, bite: 1.8, turbo: 0.95, pop: 0.5 },
  mustang: { idle: 760, red: 6500, fire: CROSS, apart: 0.3, pipe: 46, ring: 0.6, open: 2700, tone: [[105, 6], [330, 5]], rough: 0.85, bite: 2.1, pop: 0.45 },
  formula: { idle: 3800, red: 12500, fire: [[0, 0], [90, 0], [240, 0], [330, 0], [480, 0], [570, 0]], pipe: 125, ring: 0.52, open: 5200, tone: [[620, 5], [1900, 5]], rough: 0.2, bite: 2.5, turbo: 0.7, pop: 0.7, gears: 0.8 },
  fiat: { idle: 850, red: 5200, fire: even2(2, () => 0), pipe: 92, ring: 0.4, open: 1700, tone: [[190, 5], [640, 6]], rough: 0.6, bite: 1.2, gears: 0.25 },
  gwagon: { idle: 650, red: 6800, fire: CROSS, apart: 0.3, pipe: 40, ring: 0.55, open: 2e3, tone: [[88, 7], [250, 5]], rough: 0.45, bite: 1.9, turbo: 0.35, pop: 0.7 },
  // motorbikes
  superbike: { idle: 1350, red: 14e3, fire: even2(4, () => 0), pipe: 110, ring: 0.62, open: 5400, tone: [[460, 5], [1500, 6]], rough: 0.3, bite: 2.2, blower: 1, pop: 0.5 },
  panigale: { idle: 1450, red: 14e3, fire: [[0, 0], [90, 1], [290, 0], [380, 1]], apart: 0.2, pipe: 82, ring: 0.6, open: 4600, tone: [[230, 6], [980, 6]], rough: 0.5, bite: 2.3, pop: 0.8 },
  cruiser: { idle: 820, red: 5600, fire: [[0, 0], [315, 0]], pipe: 44, ring: 0.5, open: 1900, tone: [[82, 7], [260, 5]], rough: 0.8, bite: 2, pop: 0.45 },
  gs: { idle: 1150, red: 9e3, fire: even2(2), pipe: 66, ring: 0.48, open: 2300, tone: [[140, 6], [480, 4]], rough: 0.45, bite: 1.7, pop: 0.3 },
  ktm: { idle: 1900, red: 11500, fire: [[0, 0]], pipe: 88, ring: 0.46, open: 4200, tone: [[210, 6], [1050, 6]], rough: 0.6, bite: 2.5, pop: 0.5 },
  thruxton: { idle: 1050, red: 7600, fire: [[0, 0], [270, 1]], apart: 0.15, pipe: 58, ring: 0.55, open: 2500, tone: [[125, 6], [420, 5]], rough: 0.6, bite: 1.9, pop: 0.45 },
  vespa: { idle: 1650, red: 8600, fire: [[0, 0]], pipe: 128, ring: 0.34, open: 1500, tone: [[240, 5], [720, 5]], rough: 0.4, bite: 1 }
};

// src/world/supercars.ts
var BLACK2 = "#25222b";
var DARK2 = "#1b1a22";
var MESH = "#2f2d38";
var LAMP = "#fff4d2";
var TAIL = "#ff4a35";
var STEEL = "#c9ced6";
var H2 = Math.PI / 2;
var gloss = { fx: FX.GLOSS };
var lit = { glow: 0.85, line: false };
var wheels = (rim, o = {}) => (k, axle) => {
  const { front, rear } = k.s;
  if (axle === "rear") {
    k.wheel(rear, 1, rim, o);
    k.wheel(rear, -1, rim, o);
  } else k.wheel(front, axle === "fl" ? 1 : -1, rim, o);
};
var disc = (b, x, y, z, way, r, c, k = {}, deep = 0.02) => b.at(x, y, z, 0, () => b.lathe([[r, -0.03], [r, deep * 0.4], [r * 0.8, deep], [0, deep * 1.2]], 0, 0, 0, { c, ink: "hull", ...k }, 18), way * H2);
var SUPERCARS = [
  {
    id: "chiron",
    name: "Bugatti Chiron",
    line: "W16  /  1500 hp",
    seat: { x: 0.37, y: 0.33, z: -0.22 },
    back: 0.78,
    drive: { top: 44, push: 13, grip: 19, down: 6e-3, sharp: 9, brake: 24, slide: 0.2, gears: 7 },
    voice: VOICES.chiron,
    shape: {
      z0: -2.2,
      z1: 2.26,
      tuck: 0.93,
      w: [[-2.2, 0.82], [-2.08, 0.92], [-1.8, 1], [-1.34, 1.03], [-0.4, 0.97], [0.6, 0.95], [1.36, 1.02], [1.8, 0.96], [2.05, 0.84], [2.2, 0.62], [2.26, 0.36]],
      mid: [[-2.2, 0.64], [-1.34, 0.66], [0, 0.54], [1.36, 0.58], [2.26, 0.4]],
      low: [[-2.2, 0.36], [-1.8, 0.17], [0, 0.13], [1.8, 0.14], [2.26, 0.17]],
      sx: [[-2.2, 0.62], [-1.9, 0.74], [-1.34, 0.8], [-0.4, 0.82], [0.6, 0.78], [1.36, 0.78], [1.8, 0.72], [2.05, 0.62], [2.2, 0.46], [2.26, 0.24]],
      sy: [[-2.2, 0.86], [-1.9, 0.95], [-1.34, 0.985], [-0.7, 0.96], [0, 0.9], [0.8, 0.88], [1.36, 0.87], [1.8, 0.76], [2.05, 0.66], [2.2, 0.57], [2.26, 0.52]],
      top: [[-2.2, 0.88], [-1.9, 0.97], [-1.34, 1.01], [0, 0.95], [0.95, 0.89], [1.36, 0.83], [1.8, 0.755], [2.05, 0.69], [2.2, 0.635], [2.26, 0.6]],
      square: [[-2.2, 2.6], [2.26, 2.3]],
      cave: [[-1, 0], [-0.4, 0.05], [0.4, 0.04], [1, 0]],
      front: { z: 1.36, r: 0.345, w: 0.27, x: 0.86 },
      rear: { z: -1.34, r: 0.365, w: 0.34, x: 0.84 },
      house: { a: 1.14, c: -1.8, w: [[-1.8, 0.24], [-1.5, 0.46], [-1, 0.68], [-0.4, 0.78], [0.3, 0.77], [0.7, 0.7], [0.95, 0.56], [1.14, 0.3]], h: [[-1.8, 1], [-1.1, 1.13], [-0.42, 1.235], [-0.1, 1.25], [0.16, 1.225], [1.14, 0.88]], rail: [[-1.6, 0.34, 1.01], [-1.1, 0.48, 1.07], [-0.6, 0.56, 1.155], [-0.2, 0.59, 1.185], [0.1, 0.61, 1.155], [0.5, 0.66, 1.03], [0.88, 0.6, 0.905]], win: [[[-0.66, 0.3, 0.4], [-0.45, 0.09, 0.74], [0, 0.06, 0.85], [0.45, 0.06, 0.84], [0.8, 0.05, 0.1]]], screen: [0.12, 1.12], post: 0.07, crown: 2.5 }
    },
    paint: { body: "#4aa3e0", roof: "#1d2a4e", post: "#1d2a4e", seat: "#b5673a", dash: "#33405f", rim: STEEL, cuts: [-0.86], tone: (z) => z < -0.86 ? "#1d2a4e" : void 0 },
    wheels: wheels("#d5dae2", { spokes: 5, fork: 0.3, thin: 0.045, size: 0.78, hub: "#1d2a4e" }),
    draw(k) {
      const { b } = k, navy = "#1d2a4e", C = [[-0.66, 0.93], [-0.8, 0.8], [-0.86, 0.64], [-0.82, 0.47], [-0.68, 0.33], [-0.42, 0.23], [0.1, 0.175], [0.98, 0.155]];
      k.patch("s", [[-0.62, 0.97], ...C, [0.98, 0.125], [-0.9, 0.12], [-0.9, 0.97]], navy, { ...gloss, line: false, lift: 4e-3 });
      k.patch("s", [[-0.5, 0.9], [-0.64, 0.8], [-0.7, 0.64], [-0.66, 0.49], [-0.5, 0.36], [-0.22, 0.27], [-0.42, 0.23], [-0.68, 0.33], [-0.82, 0.47], [-0.86, 0.64], [-0.8, 0.8], [-0.66, 0.93]], DARK2, { lift: 7e-3 });
      k.tube("s", C, 0.02, { c: "#e6ebf0" }, { round: true });
      for (const s of [1, -1]) b.bar([0.86, 0.5, 0.1, -0.2, -0.5, -0.68].map((z, i) => {
        const p = k.cab(z, i === 5 ? 0.14 : 0.5, s);
        return [p[0] + s * 8e-3, p[1] + 4e-3, p[2]];
      }), 0.017, { c: "#e6ebf0", ink: "hull", ...gloss }, 6);
      k.ink("s", [[0.8, 0.9], [0.86, 0.62], [0.78, 0.24]], { round: true });
      k.ink("s", [[0.78, 0.24], [-0.3, 0.25]]);
      k.ink("s", [[0.55, 0.72], [0.4, 0.72]]);
      k.tube("t", [[0, 2.18], [0, 1.16]], 0.01, { c: navy, ink: "none" });
      k.ink("t", [[0.3, 2.1], [0.46, 1.7], [0.6, 1.2]], { round: true });
      b.bar([1.1, 0.7, 0.16, -0.2, -0.6, -1.1, -1.7].map((z) => {
        const p = k.cab(z, 1);
        return [0, p[1] + 4e-3, p[2]];
      }), 0.012, { c: "#e6ebf0", ink: "none" }, 5);
      b.at(0, 0.375, 2.262, 0, () => {
        const o = (q) => [[-0.15, -0.215], [0.15, -0.215], [0.185, -0.1], [0.19, 0.04], [0.16, 0.15], [0.095, 0.215], [0, 0.232], [-0.095, 0.215], [-0.16, 0.15], [-0.19, 0.04], [-0.185, -0.1]].map((p) => [p[0] * q, p[1] * q]);
        b.extrude(o(1), 0.07, 0, 0, 0, { c: "#e6ebf0", fx: FX.GLOSS });
        b.extrude(o(0.86), 0.02, 0, 0, 0.032, { c: MESH, ink: "thin" });
        for (let i = -2; i < 3; i++) b.box(6e-3, 0.3, 6e-3, i * 0.052, -0.16, 0.044, { c: "#4a4854", ink: "none" });
        b.at(0, 0.12, 0.046, 0, () => b.ball(0.062, 0.034, 0.012, 0, 0, 0, { c: "#d1352c", ink: "hull" }, 0, 8));
      });
      k.patch("n", [[0.4, 0.605], [0.47, 0.675], [0.7, 0.735], [0.87, 0.755], [0.905, 0.7], [0.8, 0.625], [0.58, 0.585]], DARK2);
      for (let i = 0; i < 4; i++) {
        const x = 0.53 + i * 0.088, y = 0.628 + i * 0.021;
        k.patch("n", [[x - 0.032, y - 0.017], [x - 0.03, y + 0.028], [x + 0.034, y + 0.038], [x + 0.036, y - 8e-3]], LAMP, { ...lit, lift: 0.012 });
      }
      k.patch("n", [[0.29, 0.26], [0.31, 0.4], [0.6, 0.435], [0.88, 0.44], [0.94, 0.36], [0.9, 0.245], [0.6, 0.215]], MESH);
      for (const y of [0.3, 0.36]) k.ink("n", [[0.32, y], [0.88, y + 0.01]], { lift: 0.012 });
      k.tube("n", [[0.2, 0.175], [0.55, 0.185], [0.92, 0.215]], 0.013, { c: "#e6ebf0" });
      k.lip("n", 0.085, 0.03, 0.045, 0.94, 0.55, BLACK2);
      k.patch("b", [[0, 0.8], [0.72, 0.8], [0.9, 0.74], [0.92, 0.62], [0.8, 0.44], [0.58, 0.385], [0, 0.385]], DARK2, { lift: 0.01 });
      k.net("b", [0, 0.8, 0.47, 0.7], 9, 4);
      k.tube("b", [[0, 0.762], [0.68, 0.762], [0.87, 0.716]], 0.024, { c: TAIL, glow: 1, ink: "hull" }, { lift: 0.018 });
      k.write("b", "BUGATTI", 0, 0.665, 0.06, STEEL, { gap: 0.55, lift: 0.02 });
      k.tube("b", [[0.58, 0.385], [0.8, 0.44], [0.92, 0.62]], 0.012, { c: navy }, { lift: 0.014 });
      for (const s of [1, -1]) k.patch("b", [[s * 0.6, 0.36], [s * 0.84, 0.41], [s * 0.86, 0.3], [s * 0.62, 0.24]], MESH, { side: 1, lift: 0.01 });
      b.at(0, 0.3, -2.235, 0, () => {
        b.extrude([[-0.36, -0.075], [0.36, -0.075], [0.3, 0.07], [-0.3, 0.07]], 0.11, 0, 0, 0, { c: STEEL, fx: FX.GLOSS });
        b.extrude([[-0.325, -0.055], [0.325, -0.055], [0.275, 0.05], [-0.275, 0.05]], 0.01, 0, 0, -0.056, { c: DARK2, ink: "none" });
        for (const x of [-0.2, -0.085, 0.085, 0.2]) b.at(x, -2e-3, -0.05, 0, () => b.lathe([[0.04, 0], [0.044, 0.016], [0.034, 0.018], [0.03, 0]], 0, 0, 0, { c: "#a9afba", ink: "thin" }, 12, false), -H2);
      });
      k.diffuser(0.82, [-0.7, -0.54, 0.54, 0.7]);
      for (const x of [-0.27, 0.27]) b.at(x, k.cab(-0.62, 0.8)[1] - 0.02, -0.7, 0, () => b.loft([[[-0.1, 0, 0.22], [0.1, 0, 0.22], [0.08, 0.06, 0.2], [-0.08, 0.06, 0.2]], [[-0.09, 0, -0.1], [0.09, 0, -0.1], [0.07, 0.045, -0.1], [-0.07, 0.045, -0.1]], [[-0.05, -0.02, -0.55], [0.05, -0.02, -0.55], [0.03, -0.01, -0.55], [-0.03, -0.01, -0.55]]], { c: navy, ink: "hull", ...gloss }), -0.13);
      b.at(0, 0.985, -1.93, 0, () => b.rbox(1.34, 0.028, 0.24, 0, 0, 0, 0.012, { c: navy, ink: "hull", ...gloss }), 0.1);
      k.mirror(0.74, 0.955, 0.82, navy);
    }
  },
  {
    id: "jesko",
    name: "Koenigsegg Jesko",
    line: "Twin-turbo V8  /  1600 hp",
    seat: { x: 0.36, y: 0.31, z: 0.02 },
    back: 0.72,
    drive: { top: 45, push: 13.5, grip: 20, down: 0.01, sharp: 10, brake: 25, slide: 0.25, gears: 9 },
    voice: VOICES.jesko,
    shape: {
      z0: -2.12,
      z1: 2.36,
      tuck: 0.92,
      w: [[-2.12, 0.78], [-2.02, 0.87], [-1.7, 0.98], [-1.28, 1.02], [-0.5, 0.97], [0.1, 0.92], [0.8, 0.93], [1.42, 1], [1.8, 0.95], [2.1, 0.83], [2.28, 0.64], [2.36, 0.38]],
      mid: [[-2.12, 0.66], [-1.28, 0.66], [0, 0.5], [1.42, 0.55], [2.36, 0.32]],
      low: [[-2.12, 0.4], [-1.7, 0.16], [0, 0.12], [1.9, 0.12], [2.36, 0.17]],
      sx: [[-2.12, 0.6], [-1.8, 0.74], [-1.28, 0.8], [-0.5, 0.8], [0.2, 0.76], [0.8, 0.74], [1.42, 0.74], [1.8, 0.68], [2.1, 0.56], [2.28, 0.42], [2.36, 0.24]],
      sy: [[-2.12, 0.82], [-1.8, 0.92], [-1.28, 0.985], [-0.5, 0.93], [0.2, 0.84], [0.9, 0.83], [1.42, 0.82], [1.8, 0.7], [2.1, 0.55], [2.28, 0.45], [2.36, 0.4]],
      top: [[-2.12, 0.8], [-1.8, 0.87], [-1.28, 0.93], [0, 0.9], [1.2, 0.76], [1.42, 0.69], [1.8, 0.595], [2.1, 0.53], [2.28, 0.47], [2.36, 0.43]],
      square: [[-2.12, 2.2], [2.36, 2.1]],
      cave: [[-0.9, 0.02], [-0.3, 0.07], [0.5, 0.06], [1, 0.01]],
      front: { z: 1.42, r: 0.345, w: 0.26, x: 0.86 },
      rear: { z: -1.28, r: 0.365, w: 0.34, x: 0.84 },
      house: { a: 1.3, c: -1.6, w: [[-1.6, 0.18], [-1.1, 0.42], [-0.5, 0.66], [0, 0.73], [0.5, 0.73], [0.9, 0.66], [1.12, 0.52], [1.3, 0.28]], h: [[-1.6, 0.94], [-0.9, 1.09], [-0.35, 1.23], [-0.02, 1.255], [0.28, 1.225], [0.8, 1.03], [1.3, 0.79]], rail: [[-1.4, 0.22, 0.96], [-0.9, 0.38, 1.04], [-0.4, 0.52, 1.155], [-0.1, 0.56, 1.18], [0.18, 0.585, 1.16], [0.55, 0.64, 1.03], [1.02, 0.6, 0.845]], win: [[[-0.52, 0.42, 0.5], [-0.3, 0.14, 0.84], [0.1, 0.05, 0.93], [0.5, 0.05, 0.93], [0.95, 0.05, 0.12]]], screen: [0.24, 1.285], post: 0.035, crown: 2.6 }
    },
    paint: { body: "#eceff2", roof: "#eceff2", post: BLACK2, seat: "#35323c", dash: "#3a3640", rim: "#3b3a44" },
    wheels: wheels("#4a4954", { spokes: 5, thin: 0.072, size: 0.78, hub: BLACK2, stripe: "#e9ecef" }),
    draw(k) {
      const { b } = k, GREEN = "#b5e02c", white = { c: "#eceff2", ink: "hull", ...gloss };
      k.patch("t", [[0.5, 2], [0.66, 1.98], [0.8, 1.74], [0.74, 1.52], [0.6, 1.64]], DARK2);
      k.patch("t", [[0.585, 1.93], [0.645, 1.92], [0.735, 1.73], [0.71, 1.63]], LAMP, { ...lit, lift: 0.012 });
      k.patch("t", [[0, 1.8], [0.24, 1.74], [0.42, 1.46], [0.46, 1.24], [0, 1.34]], BLACK2, { round: false });
      k.ink("t", [[0.26, 2.2], [0.36, 1.9], [0.5, 1.6]], { round: true });
      for (const s of [-1, 1]) k.patch("t", [[0.1, 2.3], [0.16, 2.3], [0.16, 1.8], [0.1, 1.8]], GREEN, { side: s, line: false });
      k.patch("n", [[0, 0.235], [0.4, 0.225], [0.74, 0.24], [0.86, 0.32], [0.8, 0.4], [0.62, 0.355], [0.34, 0.325], [0, 0.32]], DARK2);
      k.tube("n", [[0, 0.275], [0.45, 0.27]], 0.01, { c: "#55525f", ink: "none" }, { lift: 0.012 });
      b.box(0.05, 0.11, 0.05, 0, 0.1, 2.4, { c: GREEN, ink: "thin" });
      k.lip("n", 0.075, 0.032, 0.1, 0.99, 0.62, BLACK2);
      for (const s of [1, -1]) {
        b.box(0.022, 0.13, 0.34, s * 0.985, 0.08, 2.02, { c: BLACK2, ink: "thin" });
        b.at(s * 0.9, 0.33, 1.96, s * 0.9, () => b.rbox(0.34, 0.022, 0.14, 0, 0, 0, 0.01, { c: BLACK2, ink: "hull" }), 0.2, s * 0.18);
      }
      k.patch("s", [[-0.18, 0.7], [-0.5, 0.84], [-0.8, 0.84], [-0.86, 0.66], [-0.7, 0.42], [-0.42, 0.33], [-0.36, 0.5]], DARK2);
      k.patch("s", [[-0.3, 0.72], [-0.46, 0.78], [-0.52, 0.58], [-0.42, 0.4], [-0.38, 0.52]], "#e9ecef", { lift: 0.012, ...gloss });
      k.patch("s", [[1.04, 0.6], [0.94, 0.72], [0.86, 0.52], [0.92, 0.28], [1.02, 0.28]], DARK2);
      k.ink("s", [[0.88, 0.8], [0.72, 0.5], [0.62, 0.25], [-0.3, 0.22], [-0.4, 0.34]], { round: false });
      k.ink("s", [[0.8, 0.56], [0.2, 0.5], [-0.2, 0.7]], { round: true });
      k.patch("s", [[1, 0.11], [1, 0.19], [-0.8, 0.22], [-0.88, 0.13]], BLACK2, { line: false });
      k.tube("s", [[0.98, 0.135], [-0.82, 0.145]], 0.012, { c: GREEN, ink: "none" });
      k.patch("b", [[0, 0.735], [0.46, 0.72], [0.74, 0.645], [0.8, 0.5], [0.66, 0.37], [0, 0.37]], DARK2, { lift: 0.01 });
      k.net("b", [0.16, 0.66, 0.41, 0.66], 7, 5);
      k.patch("b", [[0.46, 0.765], [0.7, 0.8], [0.93, 0.765], [0.92, 0.665], [0.74, 0.68], [0.54, 0.7]], "#3a1216", { lift: 0.01 });
      k.tube("b", [[0.5, 0.752], [0.7, 0.775], [0.9, 0.748], [0.895, 0.69], [0.74, 0.7]], 0.013, { c: TAIL, glow: 1, ink: "none" }, { lift: 0.022 });
      disc(b, 0, 0.545, -2.15, -1, 0.135, "#aeb4bf", gloss, 0.05);
      disc(b, 0, 0.545, -2.195, -1, 0.108, DARK2, { ink: "none" }, 0.012);
      disc(b, 0, 0.545, -2.205, -1, 0.05, "#6d6a78", { ink: "thin" }, 0.02);
      k.write("b", "KOENIGSEGG", 0, 0.775, 0.038, null, { gap: 0.5 });
      k.plateOn(0, 0.385, -2.2, 0.3, 0.075);
      k.diffuser(0.82, [-0.72, -0.5, -0.28, 0.28, 0.5, 0.72]);
      for (const s of [1, -1]) b.bar([[s * 0.66, 0.36, -2.13], [s * 0.86, 0.22, -2.06]], 0.018, { c: GREEN, ink: "hull" }, 5);
      for (const s of [1, -1]) b.at(s * 0.26, 0, 0, 0, () => k.b.bar([-0.55, -0.9, -1.3, -1.75].map((z) => {
        const p = k.on("t", 0.42, z);
        return [0.02, Math.max(p[1], k.cab(Math.max(z, -1.58), 0.72)[1]) + 0.01, z];
      }), 0.035, { c: BLACK2, ink: "hull" }, 6));
      for (let i = 0; i < 4; i++) {
        const z = -0.72 - i * 0.17;
        b.at(0, k.cab(z, 1)[1] + 0.012, z, 0, () => b.box(0.36 - i * 0.05, 0.014, 0.07, 0, 0, 0, { c: BLACK2, ink: "thin" }), 0.24);
      }
      b.at(0, 1.27, -1.84, 0, () => {
        for (const s of [1, -1]) {
          b.loft([[[0, 0, 0.15], [0, 0.035, 0.02], [0, 0, -0.17]], [[s * 0.5, 5e-3, 0.12], [s * 0.5, 0.04, -0.02], [s * 0.5, 0, -0.19]], [[s * 0.84, 0.06, -0.02], [s * 0.84, 0.09, -0.12], [s * 0.84, 0.06, -0.25]]], { ...white });
          b.at(s * 0.86, 0.02, -0.14, 0, () => b.box(0.02, 0.22, 0.32, 0, -0.1, 0, { c: "#eceff2", ink: "thin", bottom: true }));
          b.bar([[s * 0.36, 0.02, 0.04], [s * 0.38, 0.06, 0.16], [s * 0.42, -0.14, 0.24], [s * 0.46, -0.37, 0.18]], 0.02, { c: BLACK2, ink: "hull" }, 6);
        }
      }, 0.08);
      k.mirror(0.98, 0.92, 0.8, "#eceff2");
    }
  },
  {
    id: "aventador",
    name: "Lamborghini Aventador",
    line: "V12  /  770 hp",
    seat: { x: 0.37, y: 0.3, z: 0.1 },
    back: 0.78,
    drive: { top: 41, push: 12.5, grip: 19.5, down: 6e-3, sharp: 9.5, brake: 24, slide: 0.3, gears: 7 },
    voice: VOICES.aventador,
    shape: {
      z0: -2.3,
      z1: 2.36,
      tuck: 0.9,
      w: [[-2.3, 0.88], [-2, 0.97], [-1.26, 1.03], [-0.4, 0.98], [0.6, 0.94], [1.42, 1], [1.85, 0.97], [2.1, 0.88], [2.27, 0.66], [2.36, 0.36]],
      mid: [[-2.3, 0.66], [-1.26, 0.62], [0, 0.44], [1.42, 0.5], [2.36, 0.32]],
      low: [[-2.3, 0.42], [-1.75, 0.17], [0, 0.12], [2, 0.11], [2.36, 0.14]],
      sx: [[-2.3, 0.76], [-1.26, 0.86], [-0.4, 0.82], [0.6, 0.78], [1.42, 0.84], [1.85, 0.8], [2.1, 0.72], [2.27, 0.54], [2.36, 0.28]],
      sy: [[-2.3, 0.92], [-1.26, 0.97], [-0.6, 0.93], [0.2, 0.84], [0.9, 0.8], [1.42, 0.77], [1.85, 0.64], [2.1, 0.55], [2.27, 0.48], [2.36, 0.43]],
      top: [[-2.3, 0.94], [-1.26, 0.95], [0, 0.9], [1.3, 0.7], [1.42, 0.665], [1.85, 0.575], [2.1, 0.52], [2.36, 0.455]],
      square: [[-2.3, 1.5], [0, 1.45], [2.36, 1.6]],
      front: { z: 1.42, r: 0.345, w: 0.27, x: 0.87 },
      rear: { z: -1.26, r: 0.37, w: 0.36, x: 0.85 },
      house: { a: 1.42, c: -1.9, w: [[-1.9, 0.34], [-1.2, 0.52], [-0.6, 0.7], [0, 0.77], [0.6, 0.76], [1.1, 0.68], [1.3, 0.56], [1.42, 0.34]], h: [[-1.9, 0.955], [-1, 1.06], [-0.3, 1.155], [0.02, 1.175], [0.28, 1.15], [1.42, 0.705]], rail: [[-1.8, 0.34, 0.955], [-0.9, 0.49, 1.04], [-0.3, 0.56, 1.09], [0.05, 0.58, 1.1], [0.35, 0.62, 1.045], [1.18, 0.64, 0.765]], win: [[[-0.44, 0.52, 0.6], [-0.38, 0.3, 0.72], [-0.05, 0.08, 0.88], [0.4, 0.06, 0.88], [1.02, 0.05, 0.12]]], screen: [0.24, 1.4], post: 0.06, crown: 4.5 }
    },
    paint: { body: "#f0b429", seat: "#35323c", dash: "#2f2c36", rim: "#4b4954", behind: -0.36, deck: "#f0b429" },
    wheels: wheels("#4d4b57", { spokes: 5, fork: 0.26, thin: 0.05, size: 0.79, hub: "#f0b429" }),
    draw(k) {
      const { b } = k, Y = "#f0b429";
      k.patch("n", [[0.4, 0.485], [0.52, 0.56], [0.84, 0.7], [0.93, 0.69], [0.92, 0.6], [0.76, 0.505], [0.62, 0.475]], DARK2);
      k.tube("n", [[0.52, 0.52], [0.7, 0.56], [0.84, 0.655]], 0.013, { c: LAMP, glow: 0.95, ink: "none" }, { lift: 0.014 });
      k.tube("n", [[0.7, 0.56], [0.86, 0.585]], 0.013, { c: LAMP, glow: 0.95, ink: "none" }, { lift: 0.014 });
      k.patch("n", [[0.3, 0.165], [0.24, 0.29], [0.4, 0.37], [0.8, 0.44], [0.95, 0.36], [0.93, 0.22], [0.8, 0.165]], DARK2);
      k.patch("n", [[0.42, 0.19], [0.38, 0.28], [0.62, 0.345], [0.82, 0.36], [0.8, 0.2]], MESH, { lift: 0.01 });
      k.patch("n", [[0, 0.15], [0.27, 0.15], [0.21, 0.27], [0, 0.235]], DARK2);
      k.lip("n", 0.08, 0.028, 0.03, 0.95, 0.5, BLACK2);
      disc(b, 0, 0.4, 2.355, 1, 0.03, "#d8b04a");
      k.ink("t", [[0.3, 2.27], [0.44, 1.75], [0.56, 1.3]], { thick: true });
      k.ink("t", [[0, 2.34], [0.2, 2], [0.3, 1.4]]);
      k.ink("t", [[0.62, 2], [0.74, 1.5], [0.7, 1.1]]);
      k.patch("s", [[-0.26, 0.8], [-0.78, 0.88], [-0.9, 0.74], [-0.88, 0.56], [-0.6, 0.3], [-0.52, 0.32], [-0.4, 0.56]], DARK2);
      k.patch("s", [[-0.4, 0.75], [-0.58, 0.8], [-0.7, 0.58], [-0.58, 0.38], [-0.5, 0.52]], MESH, { lift: 0.01 });
      k.ink("s", [[0.98, 0.34], [0.5, 0.42], [-0.1, 0.58], [-0.26, 0.8]], { thick: true });
      k.ink("s", [[0.96, 0.74], [0.86, 0.42], [0.7, 0.2], [-0.4, 0.2]]);
      k.ink("s", [[-0.52, 0.3], [-0.3, 0.2]]);
      k.patch("s", [[1, 0.11], [1, 0.18], [-0.84, 0.2], [-0.84, 0.12]], BLACK2, { line: false });
      k.ink("s", [[-1, 0.9], [-1.6, 0.88], [-2.26, 0.8]], { thick: true });
      k.patch("b", [[0, 0.855], [0.78, 0.855], [0.9, 0.8], [0.89, 0.64], [0.66, 0.585], [0.3, 0.565], [0, 0.565]], DARK2, { lift: 0.02 });
      k.net("b", [0, 0.34, 0.6, 0.82], 5, 5, "#55525f", 0.026);
      for (const o of [0, 0.135, 0.27]) {
        const x = 0.395 + o, k0 = { c: TAIL, glow: 1, ink: "none" }, at = { lift: 0.032 };
        k.tube("b", [[x, 0.715], [x + 0.06, 0.715]], 0.0135, k0, at);
        k.tube("b", [[x + 0.115, 0.795 - o * 0.08], [x + 0.06, 0.715], [x + 0.115, 0.64 + o * 0.1]], 0.0135, k0, at);
      }
      k.write("b", "LAMBORGHINI", 0, 0.895, 0.036, null, { gap: 0.42 });
      k.patch("b", [[0.5, 0.535], [0.7, 0.565], [0.9, 0.6], [0.9, 0.45], [0.72, 0.41], [0.56, 0.43]], MESH, { lift: 0.02 });
      k.net("b", [0.58, 0.84, 0.46, 0.53], 4, 3, "#55525f", 0.026);
      k.patch("b", [[0, 0.395], [0.46, 0.41], [0.9, 0.42], [0.86, 0.3], [0.5, 0.2], [0, 0.19]], BLACK2, { lift: 0.01 });
      k.plateOn(0, 0.445, -2.325, 0.4, 0.105);
      b.at(0, 0.325, -2.335, 0, () => {
        b.extrude([[-0.2, -0.068], [0.2, -0.068], [0.265, 0], [0.2, 0.068], [-0.2, 0.068], [-0.265, 0]], 0.12, 0, 0, 0, { c: "#9aa0ab", fx: FX.GLOSS });
        b.extrude([[-0.17, -0.047], [0.17, -0.047], [0.22, 0], [0.17, 0.047], [-0.17, 0.047], [-0.22, 0]], 0.01, 0, 0, -0.061, { c: DARK2, ink: "none" });
        for (const x of [-0.11, 0.11]) b.at(x, 0, -0.062, 0, () => b.lathe([[0.036, 0], [0.04, 0.012], [0.03, 0.014]], 0, 0, 0, { c: "#6d6a78", ink: "thin" }, 12, false), -H2);
      });
      k.diffuser(0.82, [-0.74, -0.54, -0.36, 0.36, 0.54, 0.74]);
      k.patch("ct", [[0, -0.42], [0.3, -0.46], [0.24, -1.7], [0, -1.74]], DARK2);
      for (let i = 0; i < 5; i++) {
        const z = -0.6 - i * 0.25, w = 0.31 - i * 0.02;
        b.at(0, k.cab(z, 1)[1] + 0.014, z, 0, () => b.extrude([[-w, -0.07], [w, -0.07], [w * 0.62, 0.07], [-w * 0.62, 0.07]], 0.025, 0, 0, 0, { c: i % 2 ? "#34323e" : "#3d3b48" }), -1.3);
      }
      k.mirror(1.02, 0.9, 0.84, Y);
    }
  },
  {
    id: "f40",
    name: "Ferrari F40",
    line: "Twin-turbo V8  /  478 hp",
    seat: { x: 0.36, y: 0.3, z: 0.04 },
    back: 0.74,
    drive: { top: 39, push: 11.5, grip: 17, down: 5e-3, sharp: 8.5, brake: 21, slide: 0.55, gears: 5 },
    voice: VOICES.f40,
    shape: {
      z0: -2.02,
      z1: 2.32,
      tuck: 0.97,
      w: [[-2.02, 0.97], [-1.22, 0.99], [-0.4, 0.94], [0.4, 0.91], [1.24, 0.95], [1.9, 0.92], [2.12, 0.86], [2.26, 0.74], [2.32, 0.58]],
      mid: [[-2.02, 0.56], [-1.22, 0.56], [0, 0.48], [1.24, 0.5], [2.32, 0.36]],
      low: [[-2.02, 0.28], [-1.6, 0.17], [0, 0.13], [2, 0.13], [2.32, 0.15]],
      sx: [[-2.02, 0.86], [-1.22, 0.86], [-0.4, 0.8], [0.4, 0.78], [1.24, 0.82], [1.9, 0.8], [2.12, 0.74], [2.26, 0.62], [2.32, 0.48]],
      sy: [[-2.02, 0.92], [-1.22, 0.94], [-0.6, 0.91], [0, 0.86], [0.8, 0.81], [1.24, 0.775], [1.6, 0.69], [2, 0.575], [2.26, 0.505], [2.32, 0.48]],
      top: [[-2.02, 0.92], [-1.22, 0.93], [0, 0.88], [1, 0.77], [1.24, 0.715], [1.6, 0.63], [2, 0.555], [2.32, 0.49]],
      square: [[-2.02, 3.6], [0, 2.8], [2.32, 2.6]],
      front: { z: 1.24, r: 0.325, w: 0.25, x: 0.81 },
      rear: { z: -1.22, r: 0.345, w: 0.34, x: 0.81 },
      house: { a: 1.2, c: -1.86, w: [[-1.86, 0.6], [-1.1, 0.68], [-0.3, 0.74], [0.4, 0.74], [0.85, 0.69], [1.06, 0.58], [1.2, 0.4]], h: [[-1.86, 0.935], [-1, 1.06], [-0.36, 1.175], [-0.05, 1.19], [0.22, 1.17], [1.2, 0.765]], rail: [[-1.8, 0.56, 0.94], [-0.85, 0.57, 1.05], [-0.38, 0.575, 1.125], [0, 0.585, 1.135], [0.24, 0.6, 1.1], [0.98, 0.65, 0.815]], win: [[[-0.24, 0.07, 0.85], [0.2, 0.06, 0.87], [0.45, 0.06, 0.82], [0.86, 0.05, 0.12]], [[-0.98, 0.5, 0.56], [-0.7, 0.26, 0.74], [-0.33, 0.09, 0.84]]], screen: [0.26, 1.18], rear: [-1.66, -0.48], post: 0.1, crown: 4 }
    },
    paint: { body: "#d8301f", seat: "#c2352b", dash: "#4a4650", rim: "#d8d4c8" },
    wheels: wheels("#e3dfd3", { spokes: 5, thin: 0.1, size: 0.74, hub: "#8d8a80" }),
    draw(k) {
      const { b } = k, R = "#d8301f";
      k.ink("s", [[2.24, 0.465], [1.6, 0.47], [-1.99, 0.5]], { thick: true, lift: 0.01 });
      k.tube("s", [[2.2, 0.465], [1.62, 0.468]], 9e-3, { c: BLACK2, ink: "none" });
      k.tube("s", [[0.86, 0.478], [-0.84, 0.488]], 9e-3, { c: BLACK2, ink: "none" });
      k.ink("s", [[0.84, 0.79], [0.8, 0.16], [-0.18, 0.16], [-0.24, 0.84]]);
      k.patch("s", [[-0.3, 0.82], [-0.44, 0.86], [-0.74, 0.86], [-0.74, 0.66], [-0.62, 0.66]], DARK2);
      k.patch("s", [[-0.34, 0.4], [-0.4, 0.44], [-0.72, 0.44], [-0.72, 0.24], [-0.6, 0.24]], DARK2);
      k.patch("s", [[0.9, 0.6], [0.86, 0.6], [0.86, 0.26], [0.9, 0.26]], DARK2);
      k.patch("t", [[0.44, 2.17], [0.68, 2.12], [0.755, 1.88], [0.46, 1.88]], "#e8eef0", { ...gloss });
      k.patch("t", [[0.48, 2.13], [0.66, 2.09], [0.72, 1.92], [0.49, 1.92]], "#8a94a0", { lift: 0.01 });
      for (const x of [0.545, 0.645]) {
        const p = k.on("t", x, 2);
        for (const s of [1, -1]) b.ball(0.04, 0.018, 0.045, s * x, p[1] + 0.012, p[2], { c: LAMP, glow: 0.8, ink: "none" }, 0, 6);
      }
      k.ink("t", [[0.42, 1.84], [0.76, 1.84], [0.76, 1.52], [0.42, 1.52], [0.42, 1.84]]);
      k.patch("t", [[0.24, 1.4], [0.4, 1.18], [0.26, 1.18]], DARK2);
      k.ink("t", [[0.34, 2.24], [0.34, 1.5], [0.52, 1.1]]);
      k.ink("t", [[0, 2.24], [0.34, 2.22]]);
      k.patch("n", [[0, 0.27], [0.44, 0.27], [0.48, 0.33], [0.46, 0.39], [0, 0.39]], DARK2);
      k.patch("n", [[0.57, 0.28], [0.7, 0.29], [0.73, 0.36], [0.58, 0.37]], DARK2);
      k.lip("n", 0.115, 0.035, 0.05, 0.82, 0.35, BLACK2);
      b.at(0, 0.445, 2.325, 0, () => b.box(0.05, 0.045, 0.01, 0, -0.022, 0, { c: "#f2c53d", ink: "thin" }));
      k.patch("b", [[0, 0.845], [0.82, 0.845], [0.86, 0.8], [0.86, 0.56], [0, 0.56]], DARK2, { lift: 0.01 });
      k.net("b", [0, 0.33, 0.585, 0.82], 8, 6);
      k.tube("b", [[0, 0.515], [0.955, 0.515]], 0.02, { c: BLACK2 });
      k.ink("b", [[0, 0.47], [0.95, 0.47]]);
      for (const s of [1, -1]) for (const [x, c, d] of [[0.455, TAIL, "#ffb8a8"], [0.685, "#ff6a35", "#ffd9a0"]]) {
        const z = k.on("b", s * x, 0.7)[2];
        disc(b, s * x, 0.7, z + 4e-3, -1, 0.108, "#3a3843", {}, 0.012);
        disc(b, s * x, 0.7, z - 0.014, -1, 0.096, c, { glow: 0.6 }, 0.03);
        disc(b, s * x, 0.7, z - 0.048, -1, 0.04, d, { glow: 0.45, ink: "none" }, 8e-3);
      }
      k.plateOn(0, 0.635, -2.045, 0.42, 0.115);
      k.write("b", "FERRARI", 0, 0.795, 0.034, STEEL, { gap: 0.4, lift: 0.018 });
      b.rbox(0.46, 0.16, 0.1, 0, 0.295, -2.03, 0.04, { c: BLACK2, ink: "hull" });
      k.pipes([-0.115, 0, 0.115], 0.375, -2.07, 0.05, "#a9afba");
      k.write("b", "F40", -0.72, 0.895, 0.045, null);
      for (const s of [1, -1]) k.patch("b", [[s * 0.5, 0.27], [s * 0.5, 0.41], [s * 0.8, 0.41], [s * 0.84, 0.3]], DARK2, { side: 1 });
      k.net("b", [0.54, 0.78, 0.3, 0.39], 4, 3);
      for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
        const q = k.on("s", -1.7 - i * 0.07, 0.74);
        b.box(0.012, 0.18, 0.022, s * q[0], 0.65, q[2], { c: DARK2, ink: "none" });
      }
      for (let i = 0; i < 8; i++) {
        const z = -0.6 - i * 0.135, w = k.cab(z, 0.5 + 0.1)[0] * 0.96;
        b.at(0, k.cab(z, 1)[1] + 4e-3, z, 0, () => b.box(w * 2, 0.012, 0.07, 0, 0, 0, { c: R, ink: "thin", ...gloss }), 0.24);
      }
      b.at(0, 1.3, -1.86, 0, () => b.rbox(1.88, 0.038, 0.32, 0, 0, 0, 0.016, { c: R, ink: "hull", ...gloss, bottom: true }), 0.06);
      for (const s of [1, -1]) b.at(s * 0.945, 0, 0, -H2, () => b.extrude([[-2.05, 0.88], [-1.46, 0.9], [-1.66, 1.1], [-1.72, 1.335], [-2.05, 1.335]].map(([z, y]) => [z, y]), 0.036, 0, 0, 0, { c: R, ...gloss }));
      k.mirror(0.86, 0.93, 0.8, R);
    }
  },
  {
    id: "p1",
    name: "McLaren P1",
    line: "Hybrid V8  /  916 hp",
    seat: { x: 0.35, y: 0.31, z: 0.06 },
    back: 0.72,
    drive: { top: 42, push: 13, grip: 20.5, down: 9e-3, sharp: 10, brake: 26, slide: 0.2, gears: 7 },
    voice: VOICES.p1,
    shape: {
      z0: -2.18,
      z1: 2.3,
      tuck: 0.88,
      w: [[-2.18, 0.6], [-2.05, 0.76], [-1.75, 0.91], [-1.27, 0.99], [-0.6, 0.92], [0.1, 0.86], [0.8, 0.89], [1.38, 0.98], [1.75, 0.93], [2.02, 0.8], [2.21, 0.6], [2.3, 0.34]],
      mid: [[-2.18, 0.72], [-1.27, 0.69], [0, 0.48], [1.38, 0.58], [2.3, 0.34]],
      low: [[-2.18, 0.48], [-1.75, 0.2], [0, 0.12], [1.9, 0.12], [2.3, 0.15]],
      sx: [[-2.18, 0.42], [-1.9, 0.62], [-1.27, 0.76], [-0.6, 0.74], [0.1, 0.72], [0.8, 0.71], [1.38, 0.72], [1.75, 0.65], [2.02, 0.54], [2.21, 0.38], [2.3, 0.2]],
      sy: [[-2.18, 0.86], [-1.8, 0.96], [-1.27, 1.01], [-0.5, 0.92], [0.2, 0.83], [0.9, 0.83], [1.38, 0.84], [1.75, 0.75], [2.02, 0.62], [2.21, 0.5], [2.3, 0.43]],
      top: [[-2.18, 0.84], [-1.8, 0.89], [-1.27, 0.94], [0, 0.9], [1.2, 0.75], [1.38, 0.69], [1.75, 0.625], [2.02, 0.565], [2.21, 0.505], [2.3, 0.46]],
      square: [[-2.18, 2], [2.3, 2]],
      cave: [[-1, 0.01], [-0.4, 0.1], [0.3, 0.1], [1, 0.02]],
      front: { z: 1.38, r: 0.34, w: 0.26, x: 0.85 },
      rear: { z: -1.27, r: 0.36, w: 0.34, x: 0.82 },
      house: { a: 1.32, c: -1.85, w: [[-1.85, 0.12], [-1.2, 0.38], [-0.6, 0.6], [0, 0.71], [0.5, 0.71], [0.9, 0.62], [1.14, 0.46], [1.32, 0.22]], h: [[-1.85, 0.93], [-1, 1.1], [-0.35, 1.225], [0, 1.245], [0.26, 1.215], [0.8, 1.01], [1.32, 0.775]], rail: [[-1.6, 0.16, 0.96], [-0.9, 0.35, 1.07], [-0.35, 0.5, 1.165], [-0.05, 0.55, 1.18], [0.2, 0.575, 1.145], [0.55, 0.62, 1.02], [1.02, 0.55, 0.835]], win: [[[-0.86, 0.58, 0.64], [-0.62, 0.36, 0.8], [-0.1, 0.07, 0.9], [0.45, 0.05, 0.9], [0.95, 0.05, 0.12]]], screen: [0.24, 1.3], rear: [-1, -0.62], post: 0.05, crown: 2.3 }
    },
    paint: { body: "#f47b20", roof: "#f47b20", post: BLACK2, seat: "#2f2c36", dash: "#34313b", rim: "#4b4954" },
    wheels: wheels("#c9ced6", { spokes: 10, thin: 0.03, size: 0.79, hub: "#f47b20" }),
    draw(k) {
      const { b } = k, O = "#f47b20", G = "#2b2933";
      k.patch("n", [[0.34, 0.44], [0.44, 0.55], [0.64, 0.68], [0.8, 0.775], [0.9, 0.76], [0.86, 0.64], [0.72, 0.5], [0.54, 0.43]], DARK2, { round: true });
      k.tube("n", [[0.42, 0.5], [0.52, 0.475], [0.68, 0.54], [0.83, 0.7]], 0.016, { c: LAMP, glow: 0.95, ink: "none" }, { round: true, lift: 0.014 });
      k.patch("n", [[0, 0.19], [0.4, 0.185], [0.66, 0.22], [0.78, 0.34], [0.8, 0.47], [0.7, 0.43], [0.52, 0.355], [0.28, 0.325], [0, 0.32]], DARK2);
      k.patch("n", [[0, 0.27], [0.26, 0.275], [0.46, 0.31], [0.28, 0.3], [0, 0.295]], O, { lift: 0.012, ...gloss });
      k.patch("n", [[0.8, 0.2], [0.9, 0.24], [0.95, 0.42], [0.88, 0.4]], DARK2);
      k.lip("n", 0.08, 0.028, 0.05, 0.93, 0.55, BLACK2);
      k.patch("t", [[0.12, 1.74], [0.34, 1.8], [0.5, 1.56], [0.52, 1.32], [0.4, 1.36], [0.28, 1.52]], DARK2, { round: true });
      k.ink("t", [[0, 2.26], [0, 1.34]]);
      k.ink("t", [[0.28, 2.18], [0.3, 1.95], [0.12, 1.72]], { round: true });
      k.patch("s", [[0.98, 0.3], [0.86, 0.48], [0.5, 0.5], [0, 0.54], [-0.34, 0.72], [-0.62, 0.84], [-0.8, 0.8], [-0.86, 0.6], [-0.74, 0.36], [-0.4, 0.2], [0.98, 0.13]], G, { round: false });
      k.patch("s", [[-0.36, 0.68], [-0.6, 0.78], [-0.7, 0.62], [-0.62, 0.42], [-0.44, 0.46]], DARK2, { lift: 0.011, round: true });
      k.tube("s", [[0.9, 0.6], [0.5, 0.5], [0, 0.44], [-0.38, 0.36], [-0.76, 0.28]], 0.03, { c: O }, { round: true, lift: 0.022 });
      k.ink("s", [[0.86, 0.8], [0.8, 0.54]]);
      k.ink("s", [[-0.1, 0.84], [-0.3, 0.7]]);
      k.patch("b", [[0, 0.815], [0.34, 0.82], [0.58, 0.855], [0.76, 0.8], [0.87, 0.66], [0.8, 0.48], [0.62, 0.37], [0, 0.37]], DARK2, { lift: 0.02 });
      k.net("b", [0, 0.58, 0.42, 0.78], 7, 7, "#55525f", 0.026);
      k.tube("b", [[0.3, 0.828], [0.58, 0.862], [0.765, 0.805], [0.868, 0.665], [0.8, 0.485]], 0.024, { c: TAIL, glow: 1, ink: "hull" }, { round: true, lift: 0.03 });
      k.write("b", "MCLAREN", 0, 0.855, 0.036, null, { gap: 0.45 });
      b.at(0, 0.7, -2.215, 0, () => {
        b.extrude([[-0.17, -0.075], [0.17, -0.075], [0.21, 0.065], [-0.21, 0.065]], 0.12, 0, 0, 0, { c: "#c2b196", fx: FX.GLOSS });
        b.extrude([[-0.135, -0.052], [0.135, -0.052], [0.168, 0.045], [-0.168, 0.045]], 0.01, 0, 0, -0.061, { c: DARK2, ink: "none" });
      });
      k.plateOn(0, 0.47, -2.225, 0.34, 0.095);
      k.diffuser(0.8, [-0.62, -0.44, -0.26, 0.26, 0.44, 0.62]);
      b.at(0, k.cab(-0.2, 1)[1] - 0.02, -0.24, 0, () => b.loft([[[-0.13, 0, 0.14], [0.13, 0, 0.14], [0.1, 0.085, 0.1], [-0.1, 0.085, 0.1]], [[-0.1, 0, -0.4], [0.1, 0, -0.4], [0.06, 0.04, -0.4], [-0.06, 0.04, -0.4]]], { c: G, ink: "hull" }, DARK2), -0.1);
      k.patch("ct", [[0, -1.1], [0.17, -1.12], [0.1, -1.62], [0, -1.66]], DARK2);
      b.at(0, 1.12, -2, 0, () => {
        for (const s of [1, -1]) {
          b.loft([[[0, 0, 0.15], [0, 0.032, 0.02], [0, 0, -0.17]], [[s * 0.48, 0.01, 0.13], [s * 0.48, 0.042, 0], [s * 0.48, 0.01, -0.17]], [[s * 0.78, 0.07, 0.06], [s * 0.78, 0.09, -0.02], [s * 0.78, 0.07, -0.14]]], { c: G, ink: "hull", ...gloss });
          b.bar([[s * 0.34, 0, 0], [s * 0.34, -0.22, 0.1]], 0.028, { c: BLACK2, ink: "hull" }, 6);
        }
      }, 0.06);
      k.mirror(0.98, 0.9, 0.76, G);
    }
  },
  {
    id: "911",
    name: "Porsche 911 GT3",
    line: "Flat six  /  510 hp",
    seat: { x: 0.35, y: 0.36, z: -0.08 },
    back: 0.62,
    drive: { top: 38, push: 11, grip: 20, down: 8e-3, sharp: 10, brake: 25, slide: 0.35, gears: 7 },
    voice: VOICES["911"],
    shape: {
      z0: -2.2,
      z1: 2.2,
      tuck: 0.95,
      w: [[-2.2, 0.56], [-2.1, 0.74], [-1.8, 0.89], [-1.22, 0.96], [-0.7, 0.91], [-0.2, 0.865], [0.6, 0.865], [1.24, 0.92], [1.7, 0.87], [1.98, 0.75], [2.13, 0.57], [2.2, 0.32]],
      mid: [[-2.2, 0.58], [-1.22, 0.62], [0, 0.56], [1.24, 0.6], [2.2, 0.44]],
      low: [[-2.2, 0.36], [-1.8, 0.2], [0, 0.16], [1.8, 0.15], [2.2, 0.19]],
      sx: [[-2.2, 0.38], [-1.9, 0.58], [-1.22, 0.74], [-0.4, 0.76], [0.5, 0.73], [1.24, 0.68], [1.7, 0.62], [1.98, 0.52], [2.13, 0.38], [2.2, 0.2]],
      sy: [[-2.2, 0.72], [-1.95, 0.84], [-1.6, 0.94], [-1.22, 0.985], [-0.6, 0.96], [0.2, 0.915], [0.8, 0.9], [1.24, 0.9], [1.7, 0.82], [1.98, 0.68], [2.13, 0.57], [2.2, 0.5]],
      top: [[-2.2, 0.74], [-1.95, 0.84], [-1.6, 0.92], [0, 0.92], [0.95, 0.87], [1.24, 0.81], [1.7, 0.72], [1.98, 0.635], [2.13, 0.57], [2.2, 0.53]],
      square: [[-2.2, 2.2], [2.2, 2.1]],
      front: { z: 1.24, r: 0.335, w: 0.24, x: 0.8 },
      rear: { z: -1.22, r: 0.35, w: 0.31, x: 0.8 },
      house: { a: 1.02, c: -1.95, w: [[-1.95, 0.28], [-1.5, 0.48], [-1, 0.62], [-0.4, 0.71], [0.2, 0.71], [0.6, 0.65], [0.86, 0.52], [1.02, 0.32]], h: [[-1.95, 0.87], [-1.4, 1.05], [-0.9, 1.2], [-0.45, 1.295], [-0.12, 1.315], [0.14, 1.285], [1.02, 0.885]], rail: [[-1.85, 0.32, 0.88], [-1.35, 0.46, 0.99], [-0.9, 0.51, 1.12], [-0.45, 0.54, 1.235], [-0.08, 0.56, 1.25], [0.16, 0.575, 1.2], [0.78, 0.6, 0.935]], win: [[[-0.36, 0.06, 0.87], [0.05, 0.05, 0.88], [0.35, 0.05, 0.84], [0.66, 0.05, 0.12]], [[-1.18, 0.5, 0.55], [-0.95, 0.22, 0.72], [-0.43, 0.07, 0.86]]], screen: [0.13, 1], rear: [-1.3, -0.5], post: 0.09, crown: 2.8 }
    },
    paint: { body: "#5fb338", seat: "#3a3742", dash: "#34313b", rim: "#e9ecef" },
    wheels: wheels("#3a3843", { spokes: 5, fork: 0.28, thin: 0.05, size: 0.78, hub: "#5fb338" }),
    draw(k) {
      const { b } = k, G = "#5fb338";
      for (const s of [1, -1]) {
        const p = k.on("t", s * 0.63, 1.79);
        b.at(p[0], p[1] - 0.058, p[2] + 0.012, s * 0.34, () => {
          b.lathe([[0.142, -0.07], [0.142, 0.014], [0.126, 0.034]], 0, 0, 0, { c: G, ...gloss, ink: "hull" }, 20);
          b.lathe([[0.126, 0.026], [0.095, 0.052], [0, 0.068]], 0, 0, 0, { c: "#cfe0e6", ...gloss, ink: "none" }, 18);
          for (const [x, z] of [[-0.05, -0.045], [0.05, -0.045], [-0.05, 0.045], [0.05, 0.045]]) b.ball(0.026, 0.02, 0.026, x, 0.062, z, { c: "#ffffff", glow: 0.95, ink: "none" }, 0, 6);
        }, H2 - 0.86);
      }
      k.patch("n", [[0, 0.2], [0.4, 0.2], [0.72, 0.24], [0.79, 0.34], [0.7, 0.4], [0.46, 0.37], [0, 0.37]], DARK2);
      k.ink("n", [[0, 0.285], [0.72, 0.3]], { lift: 0.012 });
      k.ink("n", [[0.4, 0.2], [0.46, 0.37]], { lift: 0.012 });
      k.tube("n", [[0.5, 0.425], [0.74, 0.44], [0.83, 0.47]], 0.012, { c: LAMP, glow: 0.85, ink: "none" });
      k.lip("n", 0.11, 0.035, 0.05, 0.8, 0.45, BLACK2);
      k.patch("t", [[0.1, 1.82], [0.36, 1.78], [0.37, 1.71], [0.1, 1.75]], DARK2);
      k.ink("t", [[0, 2.06], [0.3, 2.02], [0.46, 1.8], [0.56, 1.4], [0.6, 1.04]], { round: true });
      disc(b, 0, 0.575, 2.13, 1, 0.028, "#d8b04a");
      k.ink("s", [[0.7, 0.9], [0.66, 0.22], [-0.36, 0.22], [-0.46, 0.5], [-0.4, 0.92]]);
      k.handle(-0.26, 0.78);
      k.patch("s", [[0.78, 0.2], [0.78, 0.27], [-0.72, 0.33], [-0.78, 0.2]], BLACK2, { line: false });
      k.patch("s", [[-0.6, 0.56], [-0.82, 0.74], [-0.84, 0.56], [-0.76, 0.4], [-0.66, 0.4]], DARK2);
      k.patch("b", [[0, 0.735], [0.52, 0.735], [0.84, 0.7], [0.88, 0.63], [0.56, 0.6], [0, 0.6]], DARK2, { lift: 0.01 });
      k.tube("b", [[0, 0.705], [0.5, 0.705], [0.72, 0.692], [0.86, 0.655]], 0.021, { c: TAIL, glow: 1, ink: "hull" }, { lift: 0.02 });
      k.write("b", "PORSCHE", 0, 0.642, 0.042, STEEL, { gap: 0.55, lift: 0.02 });
      k.plateOn(0, 0.475, -2.215, 0.4, 0.105);
      k.ink("b", [[0.27, 0.46], [0.27, 0.59]]);
      k.ink("b", [[0, 0.44], [0.8, 0.45]]);
      k.patch("b", [[0.5, 0.41], [0.76, 0.44], [0.84, 0.5], [0.82, 0.36], [0.56, 0.33]], DARK2, { lift: 0.01 });
      k.net("b", [0.58, 0.78, 0.365, 0.43], 4, 3);
      k.patch("b", [[0, 0.41], [0.34, 0.41], [0.44, 0.31], [0.74, 0.28], [0.62, 0.235], [0, 0.235]], BLACK2, { lift: 0.012 });
      k.pipes([-0.085, 0.085], 0.335, -2.25, 0.066, "#aab0bb");
      k.diffuser(0.72, [-0.56, -0.38, -0.22, 0.22, 0.38, 0.56]);
      for (let i = 0; i < 6; i++) {
        const z = -1.46 - i * 0.062;
        b.at(0, k.cab(z, 1)[1] + 0.01, z, 0, () => b.box(0.56 - i * 0.03, 0.012, 0.03, 0, 0, 0, { c: DARK2, ink: "none" }), 0.32);
      }
      b.at(0, 1.3, -2.02, 0, () => {
        b.rbox(1.66, 0.03, 0.25, 0, 0, 0, 0.012, { c: BLACK2, ink: "hull", bottom: true });
        for (const s of [1, -1]) b.box(0.022, 0.15, 0.32, s * 0.83, -0.1, 0, { c: BLACK2, bottom: true });
      }, 0.13);
      for (const s of [1, -1]) b.bar([[s * 0.36, 1.33, -2], [s * 0.36, 1.38, -1.9], [s * 0.37, 1.24, -1.8], [s * 0.38, 0.93, -1.86]], 0.024, { c: BLACK2, ink: "hull" }, 6);
      k.mirror(0.62, 1.02, 0.78, G);
    }
  }
];
function face(b, w, h, x, y, z, c, k = {}) {
  b.box(w, h, 0.03, x, y, z, { c, ink: "thin", bottom: true, ...k });
}

// src/world/classics.ts
var CLASSICS = [
  {
    id: "gtr",
    name: "Nissan Skyline GT-R",
    line: "Twin-turbo six  /  R34",
    seat: { x: -0.36, y: 0.43, z: -0.12 },
    back: 0.6,
    rear: { x: [0.31, -0.31], y: 0.36, z: -0.76, back: 0.62, legs: 0.5 },
    drive: { top: 36, push: 10.5, grip: 19, down: 5e-3, sharp: 9, brake: 22, slide: 0.5, gears: 6 },
    voice: VOICES.gtr,
    shape: {
      z0: -2.28,
      z1: 2.26,
      tuck: 0.97,
      w: [[-2.28, 0.78], [-2.18, 0.85], [-1.8, 0.89], [-1.32, 0.915], [-0.6, 0.87], [0.7, 0.86], [1.36, 0.905], [1.8, 0.88], [2.08, 0.84], [2.2, 0.78], [2.26, 0.7]],
      mid: [[-2.28, 0.64], [-1.32, 0.64], [0, 0.62], [1.36, 0.62], [2.26, 0.46]],
      low: [[-2.28, 0.32], [-1.8, 0.22], [0, 0.18], [1.9, 0.15], [2.26, 0.16]],
      sx: [[-2.28, 0.7], [-1.32, 0.79], [-0.4, 0.78], [0.7, 0.76], [1.36, 0.77], [2, 0.72], [2.2, 0.66], [2.26, 0.6]],
      sy: [[-2.28, 0.95], [-1.8, 0.99], [-1.32, 1.005], [-0.4, 0.97], [0.7, 0.94], [1.36, 0.925], [1.9, 0.87], [2.2, 0.81], [2.26, 0.77]],
      top: [[-2.28, 0.96], [-1.5, 1.01], [0, 0.98], [0.85, 0.965], [1.36, 0.95], [1.9, 0.89], [2.2, 0.825], [2.26, 0.78]],
      square: [[-2.28, 4], [2.26, 3.6]],
      front: { z: 1.36, r: 0.335, w: 0.25, x: 0.79 },
      rear: { z: -1.32, r: 0.335, w: 0.26, x: 0.79 },
      house: { a: 0.94, c: -1.7, w: [[-1.7, 0.58], [-1.4, 0.66], [-0.6, 0.73], [0, 0.74], [0.5, 0.73], [0.76, 0.69], [0.94, 0.56]], h: [[-1.7, 1], [-1.2, 1.2], [-0.78, 1.355], [-0.3, 1.385], [0.16, 1.35], [0.94, 0.97]], rail: [[-1.62, 0.56, 1], [-1.2, 0.56, 1.13], [-0.76, 0.555, 1.285], [-0.3, 0.565, 1.325], [0.14, 0.58, 1.29], [0.78, 0.66, 0.99]], win: [[[-0.42, 0.08, 0.88], [0.12, 0.07, 0.87], [0.3, 0.07, 0.84], [0.66, 0.06, 0.14]], [[-1.12, 0.52, 0.58], [-0.82, 0.14, 0.8], [-0.5, 0.08, 0.87]]], screen: [0.16, 0.92], rear: [-1.6, -0.8], post: 0.09, crown: 4 }
    },
    paint: { body: "#2f62c4", seat: "#3d3a46", dash: "#34313b", rim: "#d5d9df" },
    wheels: wheels("#c4c8d0", { spokes: 6, thin: 0.06, size: 0.77, hub: "#8d929c" }),
    draw(k) {
      const { b } = k, B = "#2f62c4";
      k.patch("n", [[0.42, 0.625], [0.41, 0.735], [0.6, 0.755], [0.81, 0.785], [0.845, 0.73], [0.81, 0.655], [0.62, 0.63]], DARK2);
      for (const [x, r] of [[0.52, 0.046], [0.67, 0.042]]) for (const s of [1, -1]) {
        const z = k.on("n", s * x, 0.69)[2];
        disc(b, s * x, 0.69, z + 2e-3, 1, r, LAMP, { glow: 0.85, ink: "none" }, 0.014);
      }
      k.patch("n", [[0.745, 0.675], [0.775, 0.76], [0.83, 0.74], [0.8, 0.68]], "#ff9a3c", { glow: 0.3, lift: 0.01 });
      k.patch("n", [[0, 0.635], [0.35, 0.635], [0.36, 0.725], [0, 0.73]], DARK2);
      k.ink("n", [[0, 0.68], [0.35, 0.68]], { lift: 0.012 });
      face(b, 0.11, 0.05, 0, 0.655, 2.275, "#d1352c");
      k.patch("n", [[0, 0.22], [0.47, 0.22], [0.52, 0.43], [0, 0.44]], DARK2);
      k.patch("n", [[0, 0.25], [0.45, 0.25], [0.48, 0.4], [0, 0.41]], "#6d7280", { lift: 0.01 });
      for (const y of [0.29, 0.33, 0.37]) k.ink("n", [[0, y], [0.46, y]], { lift: 0.014 });
      k.patch("n", [[0.6, 0.25], [0.6, 0.36], [0.8, 0.37], [0.8, 0.27]], DARK2);
      k.patch("n", [[0.6, 0.44], [0.6, 0.5], [0.76, 0.505], [0.76, 0.455]], "#e9ddc4", { glow: 0.3 });
      face(b, 0.4, 0.11, 0, 0.46, 2.268, "#fbf3e4");
      k.lip("n", 0.115, 0.045, 0.045, 0.87, 0.42, BLACK2);
      k.ink("n", [[0, 0.535], [0.83, 0.55]]);
      k.ink("t", [[0.42, 2.2], [0.5, 1.6], [0.56, 0.98]]);
      k.ink("t", [[0, 2.2], [0.42, 2.19]]);
      for (const x of [0.36]) k.patch("t", [[x - 0.13, 1.6], [x + 0.11, 1.6], [x + 0.13, 1.47], [x - 0.1, 1.47]], DARK2);
      k.ink("s", [[0.72, 0.93], [0.74, 0.6], [0.7, 0.22], [-0.44, 0.22], [-0.62, 0.46], [-0.6, 0.95]]);
      k.ink("s", [[2.1, 0.66], [1.8, 0.66]]);
      k.ink("s", [[0.92, 0.73], [-0.8, 0.75], [-1, 0.78]]);
      k.handle(-0.42, 0.83);
      k.patch("s", [[0.95, 0.18], [0.95, 0.25], [-0.9, 0.27], [-0.9, 0.2]], "#27529f", { ...gloss });
      for (const w of [k.s.front, k.s.rear]) k.ink("s", Array.from({ length: 9 }, (_, i) => {
        const a = 0.15 + 2.85 * i / 8;
        return [w.z - Math.cos(a) * 0.455, w.r + Math.sin(a) * 0.455];
      }));
      k.ink("b", [[0, 0.885], [0.77, 0.875]]);
      k.ink("b", [[0.27, 0.875], [0.27, 0.55], [0, 0.55]]);
      k.patch("b", [[0.31, 0.595], [0.31, 0.815], [0.795, 0.815], [0.8, 0.595]], "#1f3f86", { lift: 8e-3 });
      for (const s of [1, -1]) for (const [x, r] of [[0.665, 0.1], [0.425, 0.082]]) {
        const z = k.on("b", s * x, 0.705)[2];
        disc(b, s * x, 0.705, z + 4e-3, -1, r * 1.1, "#2b2933", {}, 0.01);
        disc(b, s * x, 0.705, z - 0.012, -1, r, TAIL, { glow: 0.6 }, 0.022);
        disc(b, s * x, 0.705, z - 0.04, -1, r * 0.62, "#c9281c", { glow: 0.4, ink: "thin" }, 6e-3);
        disc(b, s * x, 0.705, z - 0.047, -1, r * 0.32, "#ffb09a", { glow: 0.5, ink: "none" }, 6e-3);
      }
      k.plateOn(0, 0.6, -2.295, 0.44, 0.125);
      k.write("b", "SKYLINE", 0.5, 0.848, 0.038, "#f3f5f8", { gap: 0.4 });
      k.write("b", "GT-R", -0.58, 0.848, 0.042, "#f3f5f8", { gap: 0.4 });
      k.ink("b", [[0, 0.525], [0.85, 0.525]], { thick: true });
      k.patch("b", [[0.6, 0.425], [0.6, 0.475], [0.8, 0.475], [0.8, 0.425]], "#ff8a3a", { glow: 0.3, lift: 0.01 });
      k.patch("b", [[0, 0.385], [0.66, 0.385], [0.74, 0.33], [0, 0.33]], BLACK2, { lift: 0.01 });
      k.diffuser(0.82, [-0.34, -0.2, -0.07, 0.07, 0.2, 0.34]);
      b.at(-0.56, 0.315, -2.34, 0, () => {
        b.lathe([[0.06, 0], [0.08, 0], [0.08, 0.22], [0.06, 0.22]], 0, 0, 0, { c: STEEL, ink: "hull", ...gloss }, 16, false);
        b.lathe([[0.066, 0.05], [0, 0.05]], 0, 0, 0, { c: DARK2, ink: "none" }, 14, false);
      }, H2);
      k.wing(-2.06, 1.3, 0.84, 0.26, 0.97, B, 0.16, 0.7, 0.1);
      k.mirror(0.6, 1.04, 0.84, B);
    }
  },
  {
    id: "mustang",
    name: "Shelby Mustang GT350",
    line: "1967 fastback  /  V8, 306 hp",
    seat: { x: 0.34, y: 0.44, z: -0.26 },
    back: 0.74,
    rear: { x: [0.29, -0.29], y: 0.36, z: -0.84, back: 0.66, legs: 0.5 },
    drive: { top: 33, push: 9, grip: 15, down: 0, sharp: 7, brake: 17, slide: 0.8, gears: 4 },
    voice: VOICES.mustang,
    shape: {
      z0: -2.3,
      z1: 2.34,
      tuck: 0.94,
      w: [[-2.3, 0.8], [-2.15, 0.85], [-1.3, 0.9], [-0.5, 0.87], [0.5, 0.86], [1.42, 0.875], [2.1, 0.85], [2.27, 0.82], [2.34, 0.77]],
      mid: [[-2.3, 0.7], [-1.3, 0.68], [0, 0.62], [1.42, 0.68], [2.34, 0.7]],
      low: [[-2.3, 0.4], [-1.7, 0.27], [0, 0.22], [1.8, 0.26], [2.34, 0.34]],
      sx: [[-2.3, 0.72], [-1.3, 0.81], [-0.5, 0.79], [0.5, 0.77], [1.42, 0.765], [2.1, 0.74], [2.34, 0.7]],
      sy: [[-2.3, 0.93], [-1.9, 0.97], [-1.3, 1.005], [-0.8, 0.985], [-0.3, 0.93], [0.5, 0.94], [1.42, 0.93], [2.1, 0.885], [2.34, 0.845]],
      top: [[-2.3, 0.96], [-1.8, 0.99], [0, 0.98], [0.7, 0.985], [1.42, 0.965], [2.1, 0.905], [2.34, 0.855]],
      square: [[-2.3, 3], [2.34, 3]],
      front: { z: 1.42, r: 0.335, w: 0.22, x: 0.77 },
      rear: { z: -1.3, r: 0.34, w: 0.25, x: 0.78 },
      house: { a: 0.76, c: -2.18, w: [[-2.18, 0.54], [-1.6, 0.63], [-0.9, 0.69], [-0.3, 0.71], [0.3, 0.71], [0.58, 0.67], [0.76, 0.54]], h: [[-2.18, 0.965], [-1.4, 1.18], [-0.7, 1.325], [-0.3, 1.345], [0.06, 1.315], [0.76, 0.995]], rail: [[-2.05, 0.53, 0.975], [-1.3, 0.55, 1.14], [-0.7, 0.555, 1.265], [-0.25, 0.565, 1.29], [0.06, 0.58, 1.25], [0.62, 0.635, 1.01]], win: [[[-0.56, 0.09, 0.87], [0, 0.08, 0.87], [0.2, 0.08, 0.84], [0.52, 0.07, 0.14]]], screen: [0.08, 0.74], rear: [-1.86, -0.8], post: 0.11, crown: 3.4 }
    },
    paint: { body: "#24406f", seat: "#3a3742", dash: "#34313b", rim: "#c9ced6" },
    wheels: wheels("#b8bdc7", { spokes: 10, thin: 0.032, size: 0.72, hub: STEEL, stripe: "#e9ecef" }),
    draw(k) {
      const { b } = k, N2 = "#24406f", W = "#fbf3e4";
      k.patch("t", [[0.09, 2.31], [0.31, 2.31], [0.31, 0.8], [0.09, 0.8]], W, { ...gloss });
      k.patch("ct", [[0.09, 0.04], [0.31, 0.04], [0.31, -0.76], [0.09, -0.76]], W, { ...gloss });
      k.patch("t", [[0.09, -2.2], [0.31, -2.2], [0.31, -2.28], [0.09, -2.28]], W, { ...gloss });
      b.at(0, 0, 0, 0, () => b.loft([[1.66, 0, 0.28], [1.45, 0.055, 0.27], [1, 0.045, 0.25], [0.86, 0, 0.24]].map(([z, h, w]) => {
        const y = k.top(z);
        return [[-w, y - 0.01, z], [w, y - 0.01, z], [w * 0.86, y + h, z], [-w * 0.86, y + h, z]];
      }), { c: N2, ink: "hull", ...gloss }));
      for (const s of [1, -1]) b.at(s * 0.165, k.top(1.4) + 0.056, 1.22, 0, () => b.box(0.17, 6e-3, 0.48, 0, 0, 0, { c: W, ink: "none" }), 0.03);
      b.at(0, k.top(1.55) + 0.012, 1.6, 0, () => b.box(0.4, 0.035, 0.02, 0, 0, 0, { c: DARK2, ink: "thin" }), -0.4);
      k.patch("n", [[0, 0.53], [0.56, 0.53], [0.62, 0.58], [0.62, 0.77], [0.56, 0.82], [0, 0.82]], DARK2);
      for (const y of [0.6, 0.67, 0.74]) k.ink("n", [[0, y], [0.58, y]], { lift: 0.012 });
      k.tube("n", [[0, 0.825], [0.56, 0.825], [0.625, 0.77], [0.625, 0.58], [0.56, 0.525], [0, 0.525]], 0.01, { c: STEEL, ink: "none" });
      for (const s of [1, -1]) {
        disc(b, s * 0.725, 0.7, 2.335, 1, 0.098, STEEL, {}, 0.03);
        disc(b, s * 0.725, 0.7, 2.362, 1, 0.078, LAMP, { glow: 0.6, ink: "none" }, 0.03);
        disc(b, s * 0.12, 0.675, 2.36, 1, 0.088, STEEL, {}, 0.03);
        disc(b, s * 0.12, 0.675, 2.388, 1, 0.07, LAMP, { glow: 0.5, ink: "none" }, 0.03);
      }
      k.patch("n", [[0.18, 0.37], [0.18, 0.42], [0.5, 0.42], [0.48, 0.37]], DARK2);
      b.bar([[-0.9, 0.47, 2.06], [-0.84, 0.47, 2.32], [-0.5, 0.47, 2.4], [0.5, 0.47, 2.4], [0.84, 0.47, 2.32], [0.9, 0.47, 2.06]], 0.042, { c: STEEL, ink: "hull", ...gloss }, 8);
      b.bar([[-0.88, 0.53, -2.02], [-0.82, 0.53, -2.29], [-0.5, 0.53, -2.35], [0.5, 0.53, -2.35], [0.82, 0.53, -2.29], [0.88, 0.53, -2.02]], 0.042, { c: STEEL, ink: "hull", ...gloss }, 8);
      k.ink("s", [[0.56, 0.93], [0.54, 0.28], [-0.6, 0.28], [-0.74, 0.52], [-0.7, 0.94]]);
      k.ink("s", [[2.26, 0.74], [0.5, 0.7], [-0.6, 0.62]]);
      k.ink("s", [[-0.44, 0.9], [-0.9, 0.8], [-0.96, 0.6], [-0.6, 0.62]], { round: true });
      k.patch("s", [[-0.86, 0.8], [-1.02, 0.8], [-1, 0.56], [-0.86, 0.52]], DARK2);
      k.patch("s", [[1, 0.285], [1, 0.385], [-0.86, 0.385], [-0.86, 0.285]], W, { line: false });
      k.patch("s", [[1, 0.315], [1, 0.335], [-0.86, 0.335], [-0.86, 0.315]], N2, { line: false, lift: 0.01 });
      k.handle(-0.46, 0.8, STEEL);
      k.patch("cs", [[-0.68, 1.03], [-0.72, 1.2], [-1.02, 1.13], [-1.1, 1.05]], DARK2);
      for (const z of [-0.78, -0.86, -0.94, -1.02]) k.ink("cs", [[z, 1.05], [z + 0.03, 1.17]], { lift: 0.012 });
      k.patch("b", [[0, 0.625], [0.785, 0.625], [0.785, 0.875], [0, 0.885]], "#2b2933", { lift: 8e-3 });
      k.tube("b", [[0, 0.885], [0.785, 0.875], [0.785, 0.625], [0, 0.62]], 8e-3, { c: STEEL, ink: "none" });
      for (const s of [1, -1]) {
        b.rbox(0.535, 0.15, 0.03, s * 0.475, 0.675, -2.318, 0.012, { c: "#c9281c", glow: 0.5, ink: "hull" });
        b.box(0.5, 0.05, 6e-3, s * 0.475, 0.722, -2.335, { c: "#ff6a50", glow: 0.8, ink: "none" });
        for (let i = 0; i < 8; i++) b.box(8e-3, 0.15, 0.01, s * (0.245 + i * 0.0655), 0.675, -2.336, { c: STEEL, ink: "none" });
      }
      disc(b, 0, 0.755, -2.315, -1, 0.088, STEEL, gloss, 0.045);
      disc(b, 0, 0.755, -2.365, -1, 0.058, "#24406f", { ink: "thin" }, 8e-3);
      k.write("b", "SHELBY", 0, 0.922, 0.044, "#f3f5f8", { gap: 1.1 });
      k.plateOn(0, 0.385, -2.36, 0.36, 0.115);
      for (const s of [1, -1]) {
        b.rbox(0.06, 0.15, 0.05, s * 0.4, 0.455, -2.37, 0.02, { c: STEEL, ink: "hull" });
        b.box(0.1, 0.05, 0.01, s * 0.58, 0.415, -2.335, { c: "#f6ecd8", glow: 0.3, ink: "thin" });
      }
      k.pipes([-0.5, 0.5], 0.335, -2.34, 0.052);
      b.at(0, 0.985, -2.22, 0, () => b.rbox(1.66, 0.07, 0.2, 0, 0, 0, 0.022, { c: N2, ink: "hull", ...gloss }), 0.28);
      for (const s of [1, -1]) b.at(s * 0.2, 1.013, -2.2, 0, () => b.box(0.22, 6e-3, 0.16, 0, 0.012, 0, { c: W, ink: "none" }), 0.28);
      k.mirror(0.42, 1.03, 0.8, STEEL);
    }
  },
  {
    id: "fiat",
    name: "Fiat 500",
    line: "Two cylinders  /  18 hp",
    seat: { x: 0.29, y: 0.5, z: -0.16 },
    back: 0.68,
    rear: { x: [0.24, -0.24], y: 0.36, z: -0.6, back: 0.56, legs: 0.44 },
    drive: { top: 21, push: 5.5, grip: 13, down: 0, sharp: 8, brake: 14, slide: 0.15, gears: 4 },
    voice: VOICES.fiat,
    shape: {
      z0: -1.5,
      z1: 1.5,
      tuck: 0.93,
      w: [[-1.5, 0.3], [-1.44, 0.44], [-1.25, 0.57], [-0.93, 0.655], [-0.5, 0.665], [0.4, 0.66], [0.93, 0.65], [1.22, 0.57], [1.42, 0.43], [1.5, 0.28]],
      mid: [[-1.5, 0.6], [0, 0.6], [1.5, 0.56]],
      low: [[-1.5, 0.34], [-1.1, 0.25], [0, 0.23], [1.1, 0.24], [1.5, 0.32]],
      sx: [[-1.5, 0.2], [-1.25, 0.42], [-0.8, 0.55], [0.4, 0.55], [0.93, 0.5], [1.22, 0.41], [1.42, 0.28], [1.5, 0.16]],
      sy: [[-1.5, 0.76], [-1.25, 0.87], [-0.8, 0.94], [0.4, 0.935], [0.75, 0.925], [1, 0.895], [1.22, 0.84], [1.42, 0.74], [1.5, 0.66]],
      top: [[-1.5, 0.79], [-1.25, 0.92], [-0.8, 1], [0.5, 1], [0.8, 0.965], [1.05, 0.91], [1.25, 0.85], [1.42, 0.765], [1.5, 0.69]],
      square: [[-1.5, 2.3], [0, 2.8], [1.5, 2.2]],
      front: { z: 0.93, r: 0.275, w: 0.15, x: 0.585 },
      rear: { z: -0.93, r: 0.275, w: 0.15, x: 0.595 },
      house: { a: 0.68, c: -1.28, w: [[-1.28, 0.34], [-1, 0.49], [-0.6, 0.57], [0, 0.585], [0.4, 0.57], [0.56, 0.53], [0.68, 0.4]], h: [[-1.28, 0.945], [-1, 1.22], [-0.62, 1.425], [-0.2, 1.475], [0.2, 1.42], [0.68, 0.985]], rail: [[-1.2, 0.36, 0.97], [-0.92, 0.43, 1.19], [-0.58, 0.465, 1.36], [-0.1, 0.48, 1.4], [0.18, 0.485, 1.355], [0.56, 0.5, 1]], win: [[[-0.28, 0.1, 0.89], [0.12, 0.09, 0.88], [0.24, 0.09, 0.84], [0.47, 0.08, 0.18]], [[-0.94, 0.36, 0.56], [-0.72, 0.13, 0.78], [-0.36, 0.1, 0.89]]], screen: [0.2, 0.665], rear: [-1.15, -0.62], post: 0.13, crown: 3 }
    },
    paint: { body: "#8fcbe2", seat: "#b5473a", dash: "#8fcbe2", rim: "#f3ead4" },
    wheels: wheels("#f3ead4", { plain: "#dfe3e8", size: 0.74 }),
    draw(k) {
      const { b } = k;
      k.tube("s", [[1.2, 0.6], [0.6, 0.6], [-0.6, 0.6], [-1.22, 0.6]], 0.011, { c: STEEL });
      k.ink("s", [[0.48, 0.93], [0.46, 0.3], [-0.36, 0.3], [-0.4, 0.93]]);
      k.handle(-0.26, 0.8, STEEL);
      k.ink("t", [[0, 1.36], [0.18, 1.3], [0.36, 0.95], [0.42, 0.72]], { round: true });
      k.tube("t", [[0, 1.4], [0, 0.72]], 8e-3, { c: STEEL, ink: "none" });
      for (const s of [1, -1]) {
        const p = k.on("n", s * 0.43, 0.7);
        b.at(p[0], p[1], p[2] - 0.02, s * 0.22, () => {
          b.lathe([[0.108, -0.06], [0.108, 0.035], [0.09, 0.045]], 0, 0, 0, { c: STEEL, ink: "hull", ...gloss }, 18);
          b.lathe([[0.092, 0.038], [0.06, 0.062], [0, 0.072]], 0, 0, 0, { c: LAMP, glow: 0.6, ink: "none" }, 16);
        }, H2 - 0.16);
        const q = k.on("n", s * 0.43, 0.5);
        b.ball(0.034, 0.034, 0.022, q[0], q[1], q[2], { c: "#ff9a3c", glow: 0.4, ink: "hull" }, 0, 6);
        const r = k.on("b", s * 0.45, 0.6);
        b.rbox(0.055, 0.13, 0.05, r[0], 0.54, r[2], 0.02, { c: TAIL, glow: 0.5, ink: "hull" });
        const t = k.on("t", s * 0.3, 1.1);
        b.ball(0.03, 0.03, 0.045, t[0], t[1] + 0.01, t[2], { c: STEEL, ink: "hull" }, 0, 6);
      }
      const n = k.on("n", 0, 0.66)[2];
      b.at(0, 0.62, n + 0.012, 0, () => {
        b.rbox(0.12, 0.055, 0.02, 0, 0, 0, 8e-3, { c: "#c93a33", ink: "hull" });
        for (const s of [1, -1]) b.bar([[s * 0.06, 0.03, 0], [s * 0.2, 0.035, -0.012], [s * 0.29, 0.045, -0.05]], 0.01, { c: STEEL, ink: "hull" }, 5);
      });
      b.bar([[-0.6, 0.37, 1.22], [-0.42, 0.37, 1.47], [0, 0.37, 1.58], [0.42, 0.37, 1.47], [0.6, 0.37, 1.22]], 0.034, { c: STEEL, ink: "hull", ...gloss }, 7);
      b.bar([[-0.6, 0.38, -1.22], [-0.42, 0.38, -1.47], [0, 0.38, -1.58], [0.42, 0.38, -1.47], [0.6, 0.38, -1.22]], 0.034, { c: STEEL, ink: "hull", ...gloss }, 7);
      for (const s of [1, -1]) for (const z of [1.535, -1.535]) b.rbox(0.045, 0.11, 0.045, s * 0.26, 0.32, z, 0.018, { c: STEEL, ink: "hull" });
      k.ink("b", [[0, 0.845], [0.2, 0.835], [0.3, 0.76], [0.315, 0.46], [0, 0.445]], { thick: true });
      for (let i = 0; i < 6; i++) k.patch("b", [[0.045, 0.715 + i * 0.019], [0.225, 0.712 + i * 0.018], [0.215, 0.722 + i * 0.018], [0.045, 0.725 + i * 0.019]], DARK2, { line: false });
      {
        const z = k.on("b", 0, 0.57)[2];
        k.plateOn(0, 0.505, z - 0.012, 0.31, 0.105);
        b.rbox(0.13, 0.035, 0.05, 0, 0.63, z + 5e-3, 0.012, { c: STEEL, ink: "hull" });
        b.box(0.09, 0.012, 0.02, 0, 0.622, z - 0.012, { c: LAMP, glow: 0.6, ink: "none" });
      }
      b.rbox(0.075, 0.022, 0.03, 0, 0.465, k.on("b", 0, 0.47)[2] - 0.01, 8e-3, { c: STEEL, ink: "hull" });
      k.write("b", "FIAT 500", -0.185, 0.664, 0.027, null, { gap: 0.35 });
      k.pipes([-0.3], 0.28, -1.5, 0.026);
      for (const s of [1, -1]) {
        const q = k.on("b", s * 0.45, 0.74);
        b.ball(0.024, 0.024, 0.014, q[0], q[1] - 0.02, q[2] - 4e-3, { c: "#ff9a3c", glow: 0.5, ink: "hull" }, 0, 6);
      }
      k.mirror(0.4, 1.05, 0.58, STEEL);
      k.patch("ct", [[0, 0.12], [0.36, 0.1], [0.36, -0.5], [0, -0.52]], "#5a4a42");
      for (const z of [-0.08, -0.22, -0.36]) k.ink("ct", [[0, z], [0.36, z]], { lift: 0.012 });
      b.bar([-0.32, -0.16, 0, 0.16, 0.32].map((x) => {
        const p = k.on("ct", x, -0.5);
        return [x, p[1] + 0.02, -0.51];
      }), 0.035, { c: "#5a4a42", ink: "hull" }, 6);
    }
  },
  {
    id: "gwagon",
    name: "Mercedes G-Class",
    line: "V8 biturbo  /  585 hp",
    seat: { x: 0.37, y: 0.86, z: -0.06 },
    back: 0.35,
    rear: { x: [0.43, 0, -0.43], y: 0.9, z: -0.98, back: 0.34, legs: 0.62 },
    drive: { top: 29, push: 8, grip: 13, down: 0, sharp: 7, brake: 17, slide: 0.3, gears: 6 },
    voice: VOICES.gwagon,
    shape: {
      z0: -2.12,
      z1: 2.1,
      tuck: 0.99,
      w: [[-2.12, 0.84], [-2.06, 0.87], [0, 0.875], [1, 0.865], [2.02, 0.86], [2.1, 0.82]],
      mid: [[-2.12, 0.8], [2.1, 0.78]],
      low: [[-2.12, 0.5], [-1.8, 0.44], [0, 0.42], [1.8, 0.44], [2.1, 0.5]],
      sx: [[-2.12, 0.82], [-2.06, 0.85], [0, 0.855], [0.78, 0.845], [2.02, 0.84], [2.1, 0.8]],
      sy: [[-2.12, 1.2], [0.7, 1.2], [0.8, 1.125], [1.4, 1.115], [2.02, 1.09], [2.1, 1.06]],
      top: [[-2.12, 1.2], [0.7, 1.2], [0.8, 1.14], [2.02, 1.1], [2.1, 1.065]],
      square: [[-2.12, 9], [2.1, 9]],
      front: { z: 1.36, r: 0.405, w: 0.27, x: 0.8, gap: 0.075 },
      rear: { z: -1.34, r: 0.405, w: 0.27, x: 0.8, gap: 0.075 },
      house: { a: 0.8, c: -2.09, w: [[-2.09, 0.82], [0.62, 0.83], [0.72, 0.8], [0.8, 0.72]], h: [[-2.09, 1.24], [-1.99, 1.93], [-1, 1.985], [0.2, 1.975], [0.42, 1.93], [0.8, 1.22]], rail: [[-2.08, 0.8, 1.23], [-1.99, 0.745, 1.875], [-0.8, 0.745, 1.9], [0.2, 0.745, 1.895], [0.4, 0.745, 1.85], [0.76, 0.79, 1.24]], win: [[[-0.38, 0.09, 0.87], [0.32, 0.09, 0.87], [0.4, 0.09, 0.84], [0.62, 0.09, 0.3]], [[-1.16, 0.09, 0.87], [-0.48, 0.09, 0.87]], [[-1.9, 0.09, 0.87], [-1.26, 0.09, 0.87]]], screen: [0.425, 0.79], post: 0.05, crown: 9 }
    },
    paint: { body: "#4f5c46", seat: "#8a5532", dash: "#34313b", rim: "#3a3843" },
    wheels: wheels("#b8bdc7", { spokes: 5, fork: 0.26, thin: 0.055, size: 0.72, hub: STEEL }),
    draw(k) {
      const { b } = k, G = "#4f5c46", S2 = { c: G, ink: "hull", ...gloss };
      for (const s of [1, -1]) {
        b.box(0.045, 0.075, 1.72, s * 0.895, 0.8, 0.02, { c: BLACK2, top: STEEL, ink: "thin", bottom: true });
        b.box(0.045, 0.075, 0.34, s * 0.885, 0.8, -1.92, { c: BLACK2, top: STEEL, ink: "thin", bottom: true });
        for (const w of [k.s.front, k.s.rear]) {
          const R = w.r + 0.115;
          b.loft(Array.from({ length: 11 }, (_, i) => {
            const a = -0.12 + (Math.PI + 0.24) * i / 10, y = (r) => w.r + Math.sin(a) * r, z = (r) => w.z - Math.cos(a) * r;
            return [[s * 0.84, y(R + 0.035), z(R + 0.035)], [s * 0.985, y(R + 0.015), z(R + 0.015)], [s * 0.985, y(R - 0.045), z(R - 0.045)], [s * 0.84, y(R - 0.04), z(R - 0.04)]];
          }), S2);
        }
        b.box(0.13, 0.05, 1.52, s * 0.92, 0.4, 0, { c: "#8d929c", top: STEEL, ink: "thin", bottom: true });
        for (const z of [0.66, -0.43, -1.21]) k.ink("s", [[z, 0.52], [z, 1.18]]);
        for (const z of [-0.3, -1.08]) {
          b.rbox(0.03, 0.035, 0.17, s * 0.89, 1.03, z, 0.01, { c: STEEL, ink: "hull" });
        }
        for (const z of [0.62, -0.36]) for (const y of [0.72, 1.08]) b.cyl(0.018, 0.018, 0.07, s * 0.885, y, z, { c: BLACK2, ink: "none" }, 6);
        b.bar([[s * 0.775, 1.9, 0.3], [s * 0.775, 1.93, -0.8], [s * 0.775, 1.9, -1.96]], 0.016, { c: BLACK2, ink: "none" }, 5);
      }
      b.at(0, 0, 0, 0, () => b.loft([[0.86, 0.035, 0.6], [1.2, 0.05, 0.6], [1.98, 0.035, 0.58], [2.06, 0, 0.56]].map(([z, h, w]) => {
        const y = k.top(z);
        return [[-w, y - 0.01, z], [w, y - 0.01, z], [w * 0.94, y + h, z], [-w * 0.94, y + h, z]];
      }), S2));
      for (const s of [1, -1]) {
        b.rbox(0.13, 0.085, 0.24, s * 0.73, 1.1, 1.84, 0.03, { c: "#ff9a3c", glow: 0.35, ink: "hull" });
        k.patch("n", [[0.52, 0.76], [0.52, 1.03], [0.8, 1.03], [0.8, 0.76]], DARK2, { side: s });
        disc(b, s * 0.66, 0.895, 2.105, 1, 0.118, STEEL, {}, 0.03);
        disc(b, s * 0.66, 0.895, 2.13, 1, 0.096, LAMP, { glow: 0.65, ink: "none" }, 0.03);
      }
      k.patch("n", [[0, 0.76], [0.49, 0.76], [0.49, 1.04], [0, 1.04]], DARK2);
      for (const y of [0.8, 0.86, 0.92, 0.98]) b.box(0.94, 0.028, 0.03, 0, y, 2.112, { c: STEEL, ink: "thin" });
      disc(b, 0, 0.905, 2.135, 1, 0.1, STEEL, {}, 0.03);
      disc(b, 0, 0.905, 2.158, 1, 0.075, MESH, { ink: "none" }, 0.014);
      for (const a of [0, 2.094, 4.189]) b.bar([[0, 0.905, 2.182], [Math.sin(a) * 0.08, 0.905 + Math.cos(a) * 0.08, 2.176]], 9e-3, { c: STEEL, ink: "none" }, 4);
      b.rbox(1.8, 0.24, 0.3, 0, 0.44, 2.1, 0.06, S2);
      b.box(0.92, 0.12, 0.02, 0, 0.49, 2.255, { c: DARK2, ink: "thin" });
      for (const s of [1, -1]) {
        b.box(0.26, 0.11, 0.02, s * 0.68, 0.49, 2.25, { c: DARK2, ink: "thin" });
        disc(b, s * 0.68, 0.545, 2.262, 1, 0.038, LAMP, { glow: 0.4, ink: "none" });
      }
      b.box(1.1, 0.05, 0.26, 0, 0.39, 2.1, { c: STEEL, bottom: true });
      b.rbox(1.8, 0.22, 0.2, 0, 0.45, -2.12, 0.05, S2);
      for (const s of [1, -1]) {
        b.rbox(0.19, 0.115, 0.03, s * 0.735, 0.47, -2.225, 0.012, { c: TAIL, glow: 0.6, ink: "hull" });
        b.box(0.055, 0.115, 6e-3, s * 0.765, 0.47, -2.243, { c: "#ff9a3c", glow: 0.5, ink: "none" });
        b.box(0.055, 0.05, 6e-3, s * 0.7, 0.475, -2.243, { c: "#fff1dc", glow: 0.4, ink: "none" });
        b.rbox(0.07, 0.045, 0.05, s * 0.83, 0.74, -2.115, 0.01, { c: TAIL, glow: 0.3, ink: "hull" });
      }
      b.polyline([[-0.72, 0.7, -2.128], [-0.72, 1.18, -2.128], [-0.7, 1.24, -2.1], [-0.655, 1.89, -2.018], [0.655, 1.89, -2.018], [0.7, 1.24, -2.1], [0.72, 1.18, -2.128], [0.72, 0.7, -2.128], [-0.72, 0.7, -2.128]]);
      for (const y of [0.8, 1.1]) b.rbox(0.1, 0.055, 0.035, -0.745, y, -2.13, 0.012, { c: BLACK2, ink: "hull" });
      b.rbox(0.05, 0.14, 0.035, 0.62, 0.92, -2.135, 0.012, { c: BLACK2, ink: "hull" });
      k.plateOn(0.47, 0.735, -2.128, 0.36, 0.105);
      k.write("b", "G 63", 0.55, 1.13, 0.054, "#f3f5f8", { gap: 0.35 });
      k.write("b", "AMG", -0.57, 1.13, 0.054, "#f3f5f8", { gap: 0.35 });
      b.box(0.86, 0.11, 0.012, 0, 0.475, -2.226, { c: BLACK2, ink: "thin" });
      b.box(1, 0.05, 0.2, 0, 0.4, -2.13, { c: STEEL, bottom: true });
      b.at(0, 1.08, -2.13, 0, () => {
        b.lathe([[0.345, -0.02], [0.375, 0.02], [0.375, 0.15], [0.33, 0.185], [0, 0.185]], 0, 0, 0, { c: BLACK2, ink: "hull" }, 28);
        b.lathe([[0.335, 0.165], [0.325, 0.205], [0.285, 0.215], [0, 0.218]], 0, 0, 0, { c: STEEL, ink: "hull", ...gloss }, 28);
        b.lathe([[0.275, 0.212], [0.262, 0.224], [0, 0.228]], 0, 0, 0, S2, 28);
        b.lathe([[0.088, 0.224], [0.082, 0.236], [0.066, 0.238]], 0, 0, 0, { c: STEEL, ink: "none" }, 18, false);
      }, -H2);
      for (const a of [0, 2.094, 4.189]) b.bar([[0, 1.08, -2.366], [Math.sin(a) * 0.075, 1.08 + Math.cos(a) * 0.075, -2.364]], 8e-3, { c: STEEL, ink: "none" }, 4);
      b.at(0, 1.6, -2.045, Math.PI, () => {
        b.box(1.28, 0.42, 0.02, 0, -0.07, 0, { c: "#2b2933", ink: "thin" });
        b.box(1.2, 0.35, 0.02, 0, -0.035, 6e-3, { c: "#55707c", ...gloss, ink: "none" });
        for (let i = 0; i < 5; i++) b.box(1.16, 4e-3, 4e-3, 0, 0.02 + i * 0.052, 0.018, { c: "#7f97a0", ink: "none" });
        b.bar([[0.02, -0.045, 0.022], [0.3, 0.02, 0.026], [0.56, 0.03, 0.024]], 8e-3, { c: BLACK2, ink: "none" }, 4);
        b.rbox(0.26, 0.03, 0.03, 0, 0.36, 0, 0.01, { c: TAIL, glow: 0.5, ink: "hull" });
      }, -0.14);
      for (const s of [1, -1]) b.bar([[s * 0.84, 0.42, -0.66], [s * 0.93, 0.4, -0.74], [s * 0.95, 0.4, -0.9]], 0.03, { c: STEEL, ink: "hull" }, 7);
      k.pipes([], 0, 0);
      k.mirror(0.6, 1.34, 0.9, BLACK2);
    }
  }
];

// src/world/carModels.ts
var CARS = [
  ...SUPERCARS,
  ...CLASSICS.slice(0, 2),
  {
    id: "formula",
    name: "Formula Racer",
    line: "Hybrid V6  /  1000 hp",
    open: true,
    seat: { x: 0, y: 0.2, z: -0.1 },
    back: 0.72,
    hands: { y: 0.39, z: 0.36 },
    drive: { top: 47, push: 16.5, grip: 27, down: 0.021, sharp: 14, brake: 34, slide: 0.1, gears: 8 },
    voice: VOICES.formula,
    shape: {
      z0: -2,
      z1: 2.55,
      tuck: 0.82,
      w: [[-2, 0.18], [-1.5, 0.3], [-0.9, 0.62], [-0.3, 0.72], [0.25, 0.62], [0.6, 0.36], [1.4, 0.24], [2.55, 0.12]],
      mid: [[-2, 0.34], [-0.9, 0.36], [0, 0.38], [1.2, 0.4], [2.55, 0.3]],
      low: [[-2, 0.22], [-0.5, 0.1], [0.5, 0.1], [1.4, 0.24], [2.55, 0.22]],
      top: [[-2, 0.56], [-1.2, 0.76], [-0.6, 0.84], [-0.3, 0.7], [0.6, 0.66], [1.2, 0.6], [2.55, 0.38]],
      square: [[-2, 2.6], [-0.4, 3.4], [1, 3], [2.55, 2.6]],
      front: { z: 1.62, r: 0.34, w: 0.32, x: 0.82, gap: -1 },
      rear: { z: -1.52, r: 0.355, w: 0.42, x: 0.8, gap: -1 },
      cabin: { a: 0.62, f: 0.6, r: -0.38, c: -0.4, h: [[-0.4, 0.5], [0.6, 0.5]], w: [[-0.4, 0.25], [-0.1, 0.3], [0.3, 0.29], [0.62, 0.18]], square: 3, side: 0.5, post: 0.05, back: "#1f2f5e" }
    },
    paint: { body: "#ef6a2c", seat: "#2f2c36", dash: "#2b2933", rim: "#3f3d47", tone: (z, q) => q < 0.42 && z < 0.7 || z < -1 ? "#1f2f5e" : void 0 },
    wheels: wheels("#4a4852", { spokes: 9, thin: 0.03, hub: "#ef6a2c", tyre: "#2a2831" }),
    draw(k) {
      const { b, s } = k, bk = "#1f2f5e";
      b.loft([[[-0.13, 0.68, -0.42], [0.13, 0.68, -0.42], [0.12, 1.02, -0.5], [-0.12, 1.02, -0.5]], [[-0.1, 0.66, -0.9], [0.1, 0.66, -0.9], [0.07, 0.98, -0.9], [-0.07, 0.98, -0.9]], [[-0.03, 0.5, -1.9], [0.03, 0.5, -1.9], [0.015, 0.72, -1.9], [-0.015, 0.72, -1.9]]], { c: "#ef6a2c", fx: FX.GLOSS, ink: "hull" });
      b.bar([[-0.32, 0.66, -0.32], [-0.33, 0.96, -0.1], [-0.2, 1.03, 0.3], [0, 1.01, 0.5], [0.2, 1.03, 0.3], [0.33, 0.96, -0.1], [0.32, 0.66, -0.32]], 0.028, { c: BLACK2, ink: "hull" }, 7);
      b.bar([[0, 1.01, 0.5], [0, 0.84, 0.6], [0, 0.64, 0.68]], 0.024, { c: BLACK2, ink: "hull" }, 6);
      for (const [y, d, w, c, o] of [[0.1, 0.44, 0.94, bk, 2.52], [0.19, 0.2, 0.92, "#ef6a2c", 2.4], [0.27, 0.16, 0.9, bk, 2.28]]) b.at(0, y, o, 0, () => b.rbox(w * 2, 0.028, d, 0, 0, 0, 0.012, { c, ink: "hull", bottom: true }), -0.1);
      for (const q of [1, -1]) {
        b.box(0.025, 0.28, 0.62, q * 0.95, 0.08, 2.42, { c: "#ef6a2c" });
        b.box(0.028, 0.62, 0.66, q * 0.52, 0.42, -2.02, { c: bk });
        b.box(0.03, 0.55, 0.1, q * 0.1, 0.45, -1.98, { c: BLACK2, ink: "thin" });
        for (const [w, y0, y1] of [[s.front, 0.3, 0.46], [s.rear, 0.3, 0.5]]) for (const [y, dz] of [[y0, 0.18], [y0, -0.18], [y1, 0.16], [y1, -0.16]]) b.bar([[q * 0.16, y, w.z + dz], [q * (w.x - 0.18), y - 0.02, w.z + dz * 0.2]], 0.016, { c: BLACK2, ink: "none" }, 5);
        b.box(0.42, 0.025, 1.7, q * 0.55, 0.075, -0.35, { c: BLACK2, ink: "thin" });
        b.at(q * 0.5, 0.3, 0.34, 0, () => b.rbox(0.34, 0.28, 0.05, 0, 0, 0, 0.04, { c: DARK2, ink: "hull" }));
        b.bar([[q * 0.3, 0.66, 0.45], [q * 0.52, 0.74, 0.48]], 0.012, { c: BLACK2, ink: "none" }, 4);
        b.rbox(0.2, 0.085, 0.06, q * 0.6, 0.695, 0.48, 0.025, { c: "#ef6a2c", ink: "hull" });
        b.box(0.176, 0.066, 4e-3, q * 0.6, 0.7045, 0.449, { c: "#cfe6ea", ink: "thin" });
        k.glasses.push({ x: q * 0.6, y: 0.7375, z: 0.4455, w: 0.17, h: 0.06, yaw: 0 });
        b.box(0.012, 0.34, 0.01, q * 0.52, 0.6, -2.352, { c: TAIL, glow: 1, ink: "none" });
        b.box(0.34, 0.05, 0.28, q * 0.3, 0.17, -1.98, { c: "#1f2230", ink: "thin", bottom: true });
        for (const x of [0.16, 0.28, 0.4]) b.box(0.016, 0.17, 0.3, q * x, 0.15, -2.02, { c: "#3d3b47", ink: "thin" });
      }
      for (const [y, d, z, t] of [[0.98, 0.3, -2.02, 0.2], [1.05, 0.18, -2.18, 0.5]]) b.at(0, y, z, 0, () => b.rbox(1.04, 0.03, d, 0, 0, 0, 0.012, { c: "#ef6a2c", ink: "hull", bottom: true }), t);
      b.at(0, 0.62, -2.06, 0, () => b.rbox(1.02, 0.024, 0.14, 0, 0, 0, 0.01, { c: bk, ink: "hull", bottom: true }), 0.28);
      k.pipes([0], 0.5, -2.06, 0.075, "#aab0bb");
      b.box(0.11, 0.2, 0.03, 0, 0.25, -2.2, { c: TAIL, glow: 0.8, ink: "thin" });
      for (const q of [1, -1]) k.area([[2.4, 0.93, 0.999], [0.8, 0.93, 0.999]], "#fbf3e4", { line: false }, [q]);
    }
  },
  ...CLASSICS.slice(2)
];

// src/world/cockpit.ts
var H3 = Math.PI / 2;
var BLACK3 = "#25222b";
var DARK3 = "#1b1a22";
var STEEL2 = "#c9ced6";
var CREAM = "#fff1cf";
var plain = (c, o = {}) => ({ c, ink: "none", ...o });
var hull = (c, o = {}) => ({ c, ink: "hull", ...o });
var lamp = (c, glow = 0.75) => ({ c, glow, ink: "none" });
var sport = (o = {}) => ({ r: 0.165, t: 0.0165, c: "#2f2c36", spokes: [1.66, Math.PI], sc: "#4a4854", sw: 0.034, hub: 0.05, hc: "#2f2c36", flat: true, keys: true, ...o });
var TRIMS = {
  chiron: { dash: "#3b4a72", top: "#26304f", line: "#d9dee6", door: "#b5673a", seat: "#b5673a", stripe: "#26304f", lining: "#3a3f55", dials: "wide", centre: "spine", shift: "stub", rim: sport({ c: "#2b3350", sc: "#c9ced6", hc: "#2b3350", badge: "#d1352c" }) },
  jesko: { dash: "#3a3742", top: "#282630", line: "#b5e02c", door: "#4a4754", seat: "#3a3742", stripe: "#b5e02c", lining: "#3d3a46", dials: "screen", centre: "tablet", shift: "stub", rim: sport({ sc: "#3a3842", screen: true, mark: "#b5e02c" }) },
  aventador: { dash: "#35323c", top: "#26242d", line: "#f0b429", door: "#4a4650", seat: "#35323c", stripe: "#f0b429", lining: "#3a3741", dials: "screen", centre: "hex", shift: "stub", rim: sport({ spokes: [1.8, Math.PI], sw: 0.03, badge: "#d8b04a", mark: "#f0b429" }) },
  f40: { dash: "#6a6670", top: "#55515c", line: "#3a3741", door: "#8a3a30", seat: "#c93428", stripe: "#a32a20", lining: "#5b5762", dials: "three", centre: "bare", shift: "gate", cord: true, rim: sport({ r: 0.168, c: "#2a2831", spokes: [H3, Math.PI], sc: "#2a2831", sw: 0.026, hub: 0.044, badge: "#f2c53d", flat: false, keys: false }) },
  p1: { dash: "#33303a", top: "#25232b", line: "#f47b20", door: "#45424e", seat: "#33303a", stripe: "#f47b20", lining: "#39363f", dials: "screen", centre: "tablet", shift: "none", rim: sport({ spokes: [1.62, Math.PI], sw: 0.024, sc: "#8d929c", hub: 0.046, keys: false }) },
  "911": { dash: "#3a3742", top: "#2a2831", line: "#c9ced6", door: "#4a4754", seat: "#3a3742", stripe: "#5fb338", lining: "#4a4854", dials: "five", centre: "stack", shift: "lever", rim: sport({ flat: false, spokes: [1.55, Math.PI], sc: "#7d828d", badge: "#d8b04a", mark: "#f2c53d" }) },
  gtr: { dash: "#3f3c48", top: "#2e2b35", line: "#8d929c", door: "#565360", seat: "#4a4754", stripe: "#d1352c", lining: "#8b8894", dials: "three", centre: "mfd", shift: "lever", rim: sport({ r: 0.17, flat: false, spokes: [1.3, Math.PI], sc: "#3a3842", hub: 0.056, badge: "#d1352c", keys: false }) },
  mustang: { dash: "#2c2a33", top: "#232129", line: "#c9ced6", door: "#4b4753", seat: "#484450", stripe: "#5f5b69", lining: "#4b4853", dials: "two", centre: "radio", shift: "lever", rim: sport({ r: 0.182, t: 0.0125, c: "#9a5b30", spokes: [1.15, Math.PI], sc: "#c9ced6", sw: 0.024, hub: 0.042, hc: "#25222b", badge: "#c9ced6", flat: false, keys: false }) },
  formula: { dash: "#2b2933", top: "#25222b", line: "#ef6a2c", door: "#2b2933", seat: "#2f2c36", stripe: "#ef6a2c", lining: "#2b2933", dials: "none", centre: "none", shift: "none", rim: sport({ r: 0.135, yoke: true, c: "#2f2c36" }) },
  fiat: { dash: "#8fcbe2", top: "#7bb9d2", line: "#f3ead4", door: "#b5473a", seat: "#b5473a", stripe: "#f3ead4", lining: "#f0e6d0", dials: "one", centre: "none", shift: "lever", rim: sport({ r: 0.176, t: 0.0105, c: "#f3ead4", spokes: [1.72], sc: "#f3ead4", sw: 0.018, hub: 0.04, hc: "#f3ead4", badge: "#c93a33", flat: false, keys: false }) },
  gwagon: { dash: "#3a3742", top: "#292730", line: "#b9814e", door: "#8a5532", seat: "#8a5532", stripe: "#6f4225", lining: "#d9cfc0", dials: "wide", centre: "vents", shift: "none", rim: sport({ r: 0.176, flat: false, spokes: [1.6, Math.PI], sc: "#c9ced6", hub: 0.056, badge: "#c9ced6" }) }
};
function chairsOf(m) {
  const { x, y, z } = m.seat, one = (x2, row, name, o = m.rear) => row ? { x: x2, y: o.y, z: o.z, back: o.back, row, legs: o.legs ?? 0.52, name } : { x: x2, y, z, back: m.back, row, legs: 0.8, name };
  return [one(x, 0, "the driver's seat"), ...m.open ? [] : [one(-x, 0, "the passenger seat")], ...(m.rear?.x ?? []).map((u) => one(u, 1, u > 0.05 ? "the back seat, left" : u < -0.05 ? "the back seat, right" : "the back seat, middle"))];
}
var wheelAt = (m) => m.hands ?? { y: 0.43 - m.back * 0.06, z: 0.51 - m.back * 0.25 };
var TILT = 0.38;
var sweep = (v) => -2.2 + 4.4 * Math.max(0, Math.min(1, v));
function steeringWheel(b, W) {
  const R = W.r, rim = hull(W.c);
  if (W.yoke) {
    b.at(0, 0, 0, Math.PI, () => {
      b.extrude([[-0.1, -0.065], [-0.06, -0.082], [0.06, -0.082], [0.1, -0.065], [0.112, 0], [0.105, 0.062], [0.07, 0.078], [-0.07, 0.078], [-0.105, 0.062], [-0.112, 0]], 0.034, 0, 0, 0, { c: "#3a3743" });
      b.box(0.112, 0.062, 8e-3, 0, -6e-3, 0.018, lamp("#16303a", 0.2));
      for (let i = 0; i < 9; i++) b.box(8e-3, 7e-3, 4e-3, -0.045 + i * 0.0112, 0.062, 0.02, lamp(i < 4 ? "#7fe08a" : i < 7 ? "#ff6a4a" : "#6aa8ff", 0.95));
      b.box(0.03, 0.034, 3e-3, 0, 8e-3, 0.0225, lamp("#ffe9a8", 0.9));
      for (const s of [1, -1]) {
        b.box(0.022, 0.01, 3e-3, s * 0.036, 0.03, 0.0225, lamp("#7fd6d0", 0.8));
        b.box(0.022, 0.01, 3e-3, s * 0.036, 8e-3, 0.0225, lamp("#7fe08a", 0.7));
      }
      for (const [x, y, c] of [[-0.082, 0.038, "#ff5a45"], [0.082, 0.038, "#57c06a"], [-0.086, 6e-3, "#f2c53d"], [0.086, 6e-3, "#6aa8ff"], [-0.074, -0.03, "#e9ecef"], [0.074, -0.03, "#ef6a2c"], [-0.04, -0.056, "#f2c53d"], [0, -0.056, "#ff5a45"], [0.04, -0.056, "#57c06a"]]) b.at(x, y, 0.016, 0, () => b.lathe([[95e-4, 0], [95e-4, 0.01], [0, 0.012]], 0, 0, 0, plain(c), 9), H3);
    });
    for (const s of [1, -1]) b.bar([[s * 0.1, 0.064, -4e-3], [s * 0.128, 0.05, -6e-3], [s * R, 0, -6e-3], [s * 0.128, -0.052, -4e-3], [s * 0.098, -0.068, 0]], 0.0165, hull("#3f4f86"), 7, 12);
    b.at(0, 0, 0.016, 0, () => b.cyl(0.03, 0.036, 0.14, 0, 0, 0, plain(DARK3), 8), H3);
    return;
  }
  const at = (a, k = 1) => {
    const x = Math.sin(a) * R * k, y = Math.cos(a) * R * k;
    return [x, W.flat ? Math.max(y, -R * 0.8 * k) : y, 0];
  };
  const ring = Array.from({ length: 30 }, (_, i) => at(Math.PI + (i - 0.5) / 28 * Math.PI * 2));
  b.bar(ring, W.t, rim, 8, 42);
  for (const a of W.spokes) for (const s of a > 3.1 ? [1] : [1, -1]) {
    const q = at(a * s, 0.97), l = Math.hypot(q[0], q[1]), d = Math.atan2(q[0], q[1]);
    b.at(0, 0, 0.01, 0, () => b.loft([[[-W.sw * 0.75, W.hub * 0.55, -6e-3], [W.sw * 0.75, W.hub * 0.55, -6e-3], [W.sw * 0.75, W.hub * 0.55, 6e-3], [-W.sw * 0.75, W.hub * 0.55, 6e-3]], [[-W.sw * 0.5, l, -0.016], [W.sw * 0.5, l, -0.016], [W.sw * 0.5, l, -6e-3], [-W.sw * 0.5, l, -6e-3]]].map((r) => r.map(([x, y, z]) => [x * Math.cos(d) + y * Math.sin(d), y * Math.cos(d) - x * Math.sin(d), z])), hull(W.sc)));
    if (W.keys && a < 3.1) for (const k of [0.48, 0.66]) {
      const p = at(a * s, k);
      b.ball(85e-4, 85e-4, 5e-3, p[0], p[1], -6e-3, plain("#8d929c"), 0, 5);
    }
  }
  b.at(0, 0, 0, 0, () => {
    b.lathe([[W.hub, -8e-3], [W.hub * 0.96, 0.016], [W.hub * 0.7, 0.026], [0, 0.028]], 0, 0, 0, hull(W.hc), 18);
    if (W.badge) b.lathe([[W.hub * 0.42, 0.026], [W.hub * 0.34, 0.032], [0, 0.033]], 0, 0, 0, plain(W.badge), 12);
  }, -H3);
  if (W.screen) b.box(0.066, 0.034, 6e-3, 0, 0.014, -0.032, lamp("#7fd6d0", 0.6));
  if (W.mark) {
    const a = [-0.07, 0, 0.07].map((u) => at(u));
    b.bar(a, W.t * 1.12, plain(W.mark), 8, 3);
  }
  b.at(0, 0, 0.012, 0, () => b.cyl(0.03, 0.04, 0.2, 0, 0, 0, plain(DARK3), 10), H3);
}
var needle = (b) => {
  b.box(0.085, 0.94, 0.03, 0, -0.16, 0.03, lamp("#ff5a3c", 0.9));
  b.at(0, 0, 0.03, 0, () => b.lathe([[0.15, 0], [0.13, 0.05], [0, 0.06]], 0, 0, 0, plain("#2b2933"), 10), H3);
};
function furnish(k, m) {
  const { b, s } = k, T = TRIMS[m.id] ?? TRIMS["911"], c = s.house ?? s.cabin, seat = m.seat, chairs = chairsOf(m), fy = Math.max(0.13, k.low(0) + 0.03), out = { dials: [null, null], panes: [...k.glasses.slice(0, 2), null], behind: chairs.map(() => []), roof: m.open ? null : (x, z) => {
    const q = Math.max(c.c + 0.05, Math.min(c.a - 0.05, z));
    return Math.min(k.cab(q, 1)[1], k.on("ct", x, q)[1]) - 0.02;
  } }, belt = (z) => k.at(z, k.rimQ(z)), rear = chairs.filter((q) => q.row);
  const dz = Math.min(c.a - 0.16, seat.z + 0.86), dy = Math.min(belt(dz)[1] + 0.02, seat.y + 0.6), hw = belt(dz)[0] * 0.955, sx = seat.x;
  const keep = (i, fn) => {
    const from = b.fill.idx.length;
    fn();
    out.behind[i].push([from, b.fill.idx.length - from]);
  };
  const Z = Array.from({ length: 13 }, (_, i) => c.c + 0.03 + (c.a - c.c - 0.06) * i / 12);
  const F = s.front, arch = (z) => z > F.z - F.r - 0.3 ? F.x - F.w / 2 - 0.07 : 9;
  for (const q of [1, -1]) {
    const P = Z.map((z) => {
      const [x, y] = belt(z), a = arch(z);
      return [[x, y - 4e-3], [x * 0.955, y - 0.035], [Math.min(a, x * 0.945), y - 0.16], [Math.min(a, x * 0.925), y - 0.3], [Math.min(a, x * 0.93), fy]].map(([u, v]) => [q * u, Math.max(v, fy), z]);
    });
    b.skin(P, P.map((r) => r.map((_, i) => i < 1 ? [0, 1, 0] : i < 2 ? [-q * 0.7, 0.7, 0] : [-q, 0.12, 0])), { ink: "none" }, (i) => [T.top, T.dash, m.open ? T.dash : T.door, T.dash][i]);
  }
  const mid = (c.a + c.c) / 2;
  b.box(belt(mid)[0] * 1.9, 0.02, c.a - c.c, 0, fy, mid, plain("#2f2d38"));
  if (m.open) {
    racer();
    return out;
  }
  for (const q of [1, -1]) {
    const z0 = seat.z + 0.02, z1 = dz - 0.03, wall = (z, dy0, k0 = 0.93) => {
      const [x, y] = belt(z);
      return [q * x * k0, y - dy0, z];
    }, low = m.id === "gwagon" ? 0.34 : 0.2, n = [0, 0.25, 0.5, 0.75, 1].map((t) => z0 + (z1 - z0) * t);
    if (T.cord) {
      b.bar([wall(z0 + 0.3, 0.1), ((p) => [p[0] - q * 0.03, p[1] - 0.02, p[2]])(wall(z0 + 0.42, 0.12)), wall(z0 + 0.54, 0.1)], 8e-3, plain("#f2c53d"), 5);
      continue;
    }
    b.bar(n.map((z, i) => {
      const p = wall(z, low + (i < 1 ? 0.02 : 0));
      return [p[0] - q * 0.018, p[1], p[2]];
    }), 0.034, hull(T.top), 7, 8);
    b.bar(n.slice(1, 4).map((z) => {
      const p = wall(z, low - 0.035);
      return [p[0] - q * 0.012, p[1], p[2]];
    }), 7e-3, plain(T.line), 5);
    {
      const p = wall(z1 - 0.2, 0.085);
      b.at(p[0] - q * 4e-3, p[1], p[2], -q * H3, () => {
        b.rbox(0.12, 0.034, 0.014, 0, -0.017, 0, 6e-3, plain(BLACK3));
        b.rbox(0.085, 0.014, 0.014, 6e-3, -7e-3, 0.01, 5e-3, plain(STEEL2));
      });
    }
    {
      const p = wall(z1 - 0.05, 0), y = Math.max(fy + 0.1, belt(z1)[1] - low - 0.17);
      b.at(p[0] - q * 4e-3, y, z1 - 0.05, 0, () => {
        b.lathe([[0.066, 0], [0.062, 0.01], [0, 0.012]], 0, 0, 0, plain(BLACK3), 16);
        b.lathe([[0.05, 0.011], [0.016, 0.015], [0, 0.02]], 0, 0, 0, plain("#55525f"), 14);
      }, 0, q * H3);
    }
  }
  const X = [-1, -0.9, -0.72, -0.45, -0.2, 0, 0.2, 0.45, 0.72, 0.9, 1], foot = (x) => {
    let z = c.a - 0.02;
    while (z > dz + 0.13 && belt(z)[0] * 0.965 < Math.abs(x)) z -= 0.015;
    return z;
  };
  const ring = (u) => {
    const x = u * hw, zf = foot(x), yf = Math.min(belt(zf)[1] - 6e-3, dy + 0.1), e = (z, y) => [Math.sign(u) * Math.min(Math.abs(x), belt(Math.min(z, c.a - 0.02))[0] * 0.962), y, z];
    return [e(zf, fy + 0.22), e(zf, yf), e(dz + 0.09, Math.max(dy + 4e-3, Math.min(yf, dy + 0.02))), e(dz + 0.012, dy - 0.01), e(dz, dy - 0.04), e(dz + 6e-3, dy - 0.135), e(dz + 0.075, dy - 0.205), e(dz + 0.12, fy + 0.22)];
  };
  b.loft(X.map(ring), { c: T.dash, top: T.top, ink: "none" });
  b.bar(X.slice(1, -1).map((u) => [u * hw, dy - 0.078, dz - 1e-3]), 75e-4, plain(T.line), 6, 16);
  b.box(hw * 1.7, Math.max(0.05, dy - 0.2 - fy), 0.03, 0, fy, dz + 0.16, plain(BLACK3));
  b.polyline(X.map((u) => [u * hw * 0.995, dy - 2e-3, dz + 4e-3]), false, true);
  const on = (x, y, z, fn, tilt = -0.14) => b.at(x, y, z, Math.PI, fn, tilt), round = (x, y, r, face3 = "#201e28", ringC = STEEL2) => b.at(x, y, 0, 0, () => {
    b.lathe([[r * 1.1, -6e-3], [r * 1.1, 9e-3], [r, 0.011], [r * 0.97, 4e-3]], 0, 0, 0, plain(ringC), 20);
    b.lathe([[r * 0.99, 4e-3], [0, 4e-3]], 0, 0, 0, plain(face3, { glow: 0.12 }), 20, false);
  }, H3);
  const ticks = (x, y, r, n = 9, hot = 7, pale = CREAM) => {
    for (let i = 0; i < n; i++) {
      const a = sweep(i / (n - 1));
      b.at(x + Math.sin(a) * r * 0.8, y + Math.cos(a) * r * 0.8, 6e-3, 0, () => b.box(r * 0.055, r * 0.2, 2e-3, 0, -r * 0.1, 0, lamp(i >= hot ? "#ff5a45" : pale, 0.8)), 0, -a);
    }
  };
  const vent = (x, w = 0.115, h = 0.046) => on(x, dy - 0.105, dz - 2e-3, () => {
    b.rbox(w, h, 0.02, 0, -h / 2, 0, 8e-3, plain(T.line === BLACK3 ? "#55525f" : T.line));
    b.box(w - 0.014, h - 0.014, 4e-3, 0, -h / 2 + 7e-3, 95e-4, plain(DARK3));
    for (const o of [-0.25, 0.05, 0.35]) b.box(w - 0.016, 3e-3, 5e-3, 0, h * o - 4e-3, 0.012, plain("#5a5765"));
  }, -0.04), jet = (x, y, r = 0.03, rim = STEEL2) => on(x, y, dz - 4e-3, () => {
    b.at(0, 0, 0, 0, () => {
      b.lathe([[r, -0.01], [r, 0.012], [r * 0.84, 0.014], [r * 0.8, 2e-3]], 0, 0, 0, plain(rim), 16);
      b.lathe([[r * 0.82, 4e-3], [0, 4e-3]], 0, 0, 0, plain(DARK3), 14, false);
    }, H3);
    for (const o of [-0.4, 0, 0.4]) b.box(r * 1.5 * Math.sqrt(1 - o * o), 3e-3, 4e-3, 0, r * o, 6e-3, plain("#6d6a78"));
  }, 0);
  const face2 = (w, h, up, fn, tilt = -0.3) => {
    on(sx, dy + up, dz + 0.03, () => {
      b.rbox(w, h, 0.1, 0, -h / 2, -0.055, 0.022, plain(T.top));
      b.rbox(w - 0.02, h - 0.018, 0.012, 0, -h / 2 + 9e-3, 0, 0.016, plain("#16151c"));
      b.bar([[-w / 2 + 4e-3, -h * 0.3, 2e-3], [-w / 2 + 8e-3, h * 0.3, 0.014], [-w * 0.36, h / 2 + 2e-3, 0.03], [0, h / 2 + 8e-3, 0.04], [w * 0.36, h / 2 + 2e-3, 0.03], [w / 2 - 8e-3, h * 0.3, 0.014], [w / 2 - 4e-3, -h * 0.3, 2e-3]], 0.0125, hull(T.top), 7, 18);
      b.at(0, 0, 9e-3, 0, fn);
    }, tilt);
  };
  const pin = (i, x, y, r, tilt = -0.3) => {
    const p = b.world(x, y, 7e-3);
    out.dials[i] = { x: p.x, y: p.y, z: p.z, tilt, r: r * 0.84 };
  };
  const tell = (x, y, c2) => b.box(7e-3, 5e-3, 2e-3, x, y, 2e-3, lamp(c2, 0.9)), digit = (x, y, h, c2 = CREAM) => {
    b.box(h * 0.55, h, 2e-3, x, y - h / 2, 2e-3, lamp(c2, 0.85));
    b.box(h * 0.24, h * 0.28, 26e-4, x, y + h * 0.06, 2e-3, plain("#16151c"));
    b.box(h * 0.24, h * 0.28, 26e-4, x, y - h * 0.34, 2e-3, plain("#16151c"));
  };
  if (T.dials === "screen") face2(0.25, 0.112, 0.03, () => {
    b.box(0.215, 0.082, 2e-3, 0, -0.041, 0, lamp("#1c2c38", 0.25));
    round(0, 0, 0.04, "#101820", T.line);
    ticks(0, 0, 0.04, 10, 8);
    pin(0, 0, 0, 0.04);
    for (const q of [1, -1]) {
      for (let i = 0; i < 5; i++) b.box(0.03 - i * 3e-3, 5e-3, 2e-3, q * 0.078, -0.026 + i * 0.012, 2e-3, lamp(i > 3 ? "#ff6a4a" : "#7fd6d0", 0.8));
    }
  });
  else if (T.dials === "wide") face2(m.id === "gwagon" ? 0.3 : 0.29, 0.108, 0.028, () => {
    round(0.066, 0, 0.04);
    ticks(0.066, 0, 0.04);
    pin(1, 0.066, 0, 0.04);
    round(-0.066, 0, 0.04);
    ticks(-0.066, 0, 0.04, 9, 7);
    pin(0, -0.066, 0, 0.04);
    b.box(0.04, 0.06, 2e-3, 0, -0.03, 1e-3, lamp("#1f3a44", 0.3));
    digit(-7e-3, 0.01, 0.018);
    digit(7e-3, 0.01, 0.018);
    b.box(0.026, 3e-3, 2e-3, 0, -0.014, 2e-3, lamp("#7fd6d0", 0.8));
  });
  else if (T.dials === "three") face2(0.31, 0.108, 0.028, () => {
    round(0.058, 0, 0.041);
    ticks(0.058, 0, 0.041);
    pin(1, 0.058, 0, 0.041);
    round(-0.044, 0, 0.041);
    ticks(-0.044, 0, 0.041, 9, 6);
    pin(0, -0.044, 0, 0.041);
    for (const [x, y] of [[-0.116, 0.016], [0.126, 0.016]]) {
      round(x, y, 0.02);
      ticks(x, y, 0.02, 5, 4);
      b.at(x, y, 7e-3, 0, () => b.box(3e-3, 0.019, 2e-3, 0, 0, 0, lamp("#ff5a3c", 0.9)), 0, 0.7);
    }
    for (let i = 0; i < 3; i++) tell(-0.126 + i * 0.01, -0.03, ["#57c06a", "#f2c53d", "#ff5a45"][i]);
  });
  else if (T.dials === "five") face2(0.37, 0.104, 0.026, () => {
    round(0, 2e-3, 0.044);
    ticks(0, 2e-3, 0.044, 10, 8);
    pin(0, 0, 2e-3, 0.044);
    round(0.082, 0, 0.034);
    ticks(0.082, 0, 0.034);
    pin(1, 0.082, 0, 0.034);
    for (const [x, r] of [[-0.082, 0.034], [0.146, 0.026], [-0.146, 0.026]]) {
      round(x, -2e-3, r);
      ticks(x, -2e-3, r, 6, 5);
      b.at(x, -2e-3, 7e-3, 0, () => b.box(3e-3, r * 0.8, 2e-3, 0, 0, 0, lamp("#ff5a3c", 0.9)), 0, x * 6);
    }
  });
  else if (T.dials === "two") for (const q of [1, -1]) on(sx + q * 0.078, dy + 0.018, dz + 0.03, () => {
    b.at(0, 0, 0, 0, () => {
      b.lathe([[0.066, -0.1], [0.07, 0.012], [0.062, 0.02], [0.056, 6e-3]], 0, 0, 0, hull(T.top), 20);
    }, H3);
    b.at(0, 0, 6e-3, 0, () => {
      round(0, 0, 0.05);
      ticks(0, 0, 0.05, 9, q > 0 ? 9 : 7);
      pin(q > 0 ? 1 : 0, 0, 0, 0.05);
    });
  }, -0.3);
  else if (T.dials === "one") on(sx, dy + 0.03, dz + 0.02, () => {
    b.at(0, 0, 0, 0, () => b.lathe([[0.082, -0.12], [0.084, 4e-3], [0.078, 0.016], [0.066, 4e-3]], 0, 0, 0, hull("#f3ead4"), 22), H3);
    b.at(0, 0, 4e-3, 0, () => {
      round(0, 0, 0.062, "#f6ecd8", "#c9ced6");
      ticks(0, 0, 0.062, 9, 9, "#4a3a33");
      pin(1, 0, 0, 0.062);
      for (let i = 0; i < 3; i++) tell(-0.014 + i * 0.014, -0.03, ["#57c06a", "#f2c53d", "#ff5a45"][i]);
    });
  }, -0.3);
  const screen = (w, h) => {
    b.rbox(w + 0.016, h + 0.016, 0.014, 0, -h / 2 - 8e-3, 0, 6e-3, plain(BLACK3));
    b.box(w, h, 2e-3, 0, -h / 2, 8e-3, lamp("#1d3540", 0.35));
    b.box(w, h * 0.16, 2e-3, 0, h * 0.34, 95e-4, lamp("#2f5a66", 0.4));
    b.bar([[-w * 0.42, -h * 0.36, 0.01], [-w * 0.12, -h * 0.1, 0.01], [w * 0.02, h * 0.06, 0.01], [w * 0.32, h * 0.24, 0.01]], Math.min(w, h) * 0.03, lamp("#ffe3a0", 0.8), 4, 8);
    b.box(w * 0.3, h * 0.05, 2e-3, w * 0.25, -h * 0.3, 95e-4, lamp("#7fd6d0", 0.8));
    b.box(w * 0.22, h * 0.05, 2e-3, w * 0.25, -h * 0.42, 95e-4, lamp("#9fb4ba", 0.6));
    b.ball(h * 0.045, h * 0.045, 3e-3, 0, h * 0.04, 0.011, lamp("#ff6a4a", 0.95), 0, 5);
  };
  const far = -Math.sign(sx), tunnel = Math.max(0.14, Math.min(0.24, Math.abs(sx) * 2 - 0.46)), th = fy + (m.id === "gwagon" ? 0.44 : 0.25), z2 = Math.min(seat.z - 0.3, rear.length ? rear[0].z + 0.25 : 9), knob = (x, y, z, r = 0.016, c0 = STEEL2) => b.at(x, y, z, Math.PI, () => b.lathe([[r, -0.01], [r, 0.016], [r * 0.8, 0.02], [0, 0.021]], 0, 0, 0, plain(c0), 12), H3 - 0.14);
  if (T.centre !== "none" && T.centre !== "bare") {
    b.loft([[dz + 0.06, dy - 0.15], [dz - 0.06, dy - 0.24], [dz - 0.17, th + 0.05], [seat.z + 0.3, th], [seat.z, th], [z2, th - 0.01]].map(([z, y], i) => {
      const w = tunnel / 2 * (i < 2 ? 1.15 : 1);
      return [[-w, fy, z], [w, fy, z], [w * 0.92, Math.max(y, fy + 0.05), z], [-w * 0.92, Math.max(y, fy + 0.05), z]];
    }), { c: T.dash, top: T.top, ink: "none" });
    for (const q of [1, -1]) b.bar([[q * tunnel * 0.53, dy - 0.25, dz - 0.065], [q * tunnel * 0.47, th + 0.052, dz - 0.17], [q * tunnel * 0.47, th + 4e-3, seat.z + 0.3], [q * tunnel * 0.47, th + 4e-3, seat.z + 0.02]], 6e-3, plain(T.line), 5, 10);
  } else b.rbox(0.15, 0.1, dz - seat.z, 0, fy, (dz + seat.z) / 2, 0.04, plain("#35323c"));
  const slope = (y) => {
    const t = Math.max(0, Math.min(1, (dy - 0.15 - y) / Math.max(0.01, 0.09)));
    return t < 1 ? dz + 0.06 - 0.12 * t : dz - 0.06 - 0.11 * Math.min(1, (dy - 0.24 - y) / Math.max(0.01, dy - 0.24 - th - 0.05));
  };
  switch (T.centre) {
    case "spine":
      for (let i = 0; i < 4; i++) {
        const y = dy - 0.125 - i * 0.036;
        knob(0, y, slope(y) - 0.012, 0.0155);
      }
      b.bar([[0, dy + 0.016, dz + 0.05], [0, dy - 0.03, dz - 0.03], [0, dy - 0.2, dz - 0.1], [0, th + 0.09, dz - 0.22], [0, th + 0.035, seat.z + 0.28], [0, th + 0.06, seat.z + 0.02], [0, seat.y + 0.32, seat.z - 0.24], [0, seat.y + 0.62, seat.z - 0.36]], 0.011, { c: "#eef3fb", glow: 0.55, ink: "hull" }, 7, 34);
      vent(0.2 * far, 0.1);
      vent(-hw * 0.86 * Math.sign(sx) * -1, 0.08);
      break;
    case "tablet":
      on(0, dy - 0.03, dz - 0.03, () => screen(0.135, 0.185), -0.16);
      vent(far * hw * 0.55, 0.12);
      vent(far * hw * 0.86, 0.07);
      vent(-far * hw * 0.9, 0.06);
      break;
    case "hex": {
      const hexa = (r) => Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r]);
      for (const q of [-0.1, 0, 0.1]) on(q, dy - 0.03, dz - 6e-3, () => {
        b.extrude(hexa(0.044), 0.02, 0, 0, 0, plain(T.line));
        b.extrude(hexa(0.036), 6e-3, 0, 0, 0.01, plain(DARK3));
        for (const o of [-0.35, 0, 0.35]) b.box(0.052, 3e-3, 4e-3, 0, o * 0.05, 0.013, plain("#5a5765"));
      });
      on(0, dy - 0.15, slope(dy - 0.15) - 0.01, () => screen(0.15, 0.085), -0.5);
      b.at(0, th + 0.062, dz - 0.2, Math.PI, () => {
        b.extrude(hexa(0.03), 0.022, 0, 0, 0, hull("#d1352c"));
        b.box(0.02, 4e-3, 4e-3, 0, -2e-3, 0.012, plain(CREAM));
      }, -1.1);
      vent(far * hw * 0.84, 0.09);
      break;
    }
    case "stack":
      on(0, dy + 0.034, dz + 0.03, () => {
        b.at(0, 0, 0, 0, () => b.lathe([[0.038, -0.05], [0.04, 6e-3], [0.034, 0.012]], 0, 0, 0, plain(T.top), 16), H3);
        b.at(0, 0, 4e-3, 0, () => {
          round(0, 0, 0.03);
          ticks(0, 0, 0.03, 9, 9);
          b.at(0, 0, 8e-3, 0, () => b.box(3e-3, 0.022, 2e-3, 0, 0, 0, lamp(CREAM, 0.9)), 0, 0.8);
        });
      }, -0.3);
      on(0, dy - 0.078, dz - 8e-3, () => screen(0.2, 0.088), -0.14);
      vent(0.165 * far, 0.08);
      vent(far * hw * 0.88, 0.07);
      for (const q of [-0.04, 0, 0.04]) knob(q, dy - 0.2, slope(dy - 0.2) - 0.01, 0.011, "#55525f");
      break;
    case "mfd":
      on(0, dy + 0.05, dz + 0.045, () => {
        b.rbox(0.2, 0.1, 0.1, 0, -0.05, -0.055, 0.02, plain(T.top));
        screen(0.125, 0.07);
      }, -0.24);
      on(0, dy - 0.07, dz - 6e-3, () => {
        for (const q of [-0.062, 0, 0.062]) {
          round(q, 0, 0.024);
          ticks(q, 0, 0.024, 5, 4);
          b.at(q, 0, 7e-3, 0, () => b.box(3e-3, 0.02, 2e-3, 0, 0, 0, lamp("#ff5a3c", 0.9)), 0, q * 8);
        }
      }, -0.16);
      vent(far * 0.19, 0.1);
      vent(far * hw * 0.86, 0.08);
      for (const q of [-0.045, 0, 0.045]) knob(q, dy - 0.19, slope(dy - 0.19) - 0.01, 0.014, "#8d929c");
      break;
    case "radio":
      on(0, dy - 0.078, dz - 8e-3, () => {
        b.rbox(0.24, 0.05, 0.012, 0, -0.025, 0, 6e-3, plain(STEEL2));
        b.box(0.11, 0.024, 4e-3, 0, -0.012, 6e-3, lamp("#f6ecd8", 0.25));
        for (const q of [-0.09, 0.09]) b.at(q, 0, 6e-3, 0, () => b.lathe([[0.013, 0], [0.012, 0.014], [0, 0.015]], 0, 0, 0, plain("#8d929c"), 10), H3);
        for (let i = 0; i < 5; i++) b.box(0.014, 5e-3, 6e-3, -0.04 + i * 0.02, -0.021, 6e-3, plain("#55525f"));
      });
      on(far * hw * 0.56, dy - 0.08, dz - 4e-3, () => {
        b.box(hw * 0.62, 0.07, 4e-3, 0, -0.035, 0, plain("#8d929c"));
        b.polyline([[-hw * 0.31, -0.035, 3e-3], [hw * 0.31, -0.035, 3e-3], [hw * 0.31, 0.035, 3e-3], [-hw * 0.31, 0.035, 3e-3]], true, true);
      }, -0.02);
      break;
    case "vents":
      on(0, dy + 0.034, dz + 0.03, () => {
        b.rbox(0.3, 0.108, 0.03, 0, -0.054, -0.02, 0.012, plain(BLACK3));
        b.at(0, 0, 0, 0, () => screen(0.265, 0.078));
      }, -0.3);
      for (const q of [-0.075, 0, 0.075]) jet(q, dy - 0.088, 0.03);
      jet(far * hw * 0.9, dy - 0.09);
      jet(-far * hw * 0.93, dy - 0.09);
      for (let i = 0; i < 6; i++) b.box(0.022, 0.012, 8e-3, -0.0675 + i * 0.027, dy - 0.15, dz + 0.012, plain("#8d929c"));
      b.bar([[far * hw * 0.34, dy - 0.04, dz - 0.012], [far * hw * 0.36, dy - 0.03, dz - 0.05], [far * hw * 0.74, dy - 0.03, dz - 0.05], [far * hw * 0.76, dy - 0.04, dz - 0.012]], 0.013, hull(BLACK3), 7, 12);
      break;
    case "bare":
      for (const q of [far * 0.02, far * 0.16]) jet(q, dy - 0.086, 0.026, "#8d929c");
      for (const [x, c0] of [[-0.05, "#d1352c"], [0, "#8d929c"], [0.05, "#8d929c"]]) knob(x, dy - 0.15, dz - 4e-3, 0.011, c0);
      break;
    default:
      knob(0, dy - 0.085, dz - 4e-3, 0.012, "#f3ead4");
      knob(far * 0.05, dy - 0.085, dz - 4e-3, 0.012, "#f3ead4");
      on(far * hw * 0.5, dy - 0.076, dz - 2e-3, () => b.polyline([[-0.12, -0.03, 3e-3], [0.12, -0.03, 3e-3], [0.12, 0.03, 3e-3], [-0.12, 0.03, 3e-3]], true, true), 0);
  }
  {
    const z = Math.min(seat.z + 0.36, dz - 0.24), y = T.centre === "none" || T.centre === "bare" ? fy + 0.1 : th;
    if (T.shift === "gate") {
      b.box(0.088, 6e-3, 0.11, 0, y, z, { c: STEEL2, ink: "thin" });
      for (const q of [-0.022, 0, 0.022]) b.box(7e-3, 3e-3, 0.08, q, y + 6e-3, z, plain(DARK3));
      b.box(0.05, 3e-3, 7e-3, 0, y + 6e-3, z, plain(DARK3));
      b.bar([[0, y, z], [4e-3, y + 0.145, z + 6e-3]], 65e-4, plain(STEEL2), 6);
      b.ball(0.021, 0.021, 0.021, 4e-3, y + 0.16, z + 6e-3, hull(BLACK3), 0, 8);
    } else if (T.shift === "lever") {
      const tall = y < fy + 0.15 ? 0.22 : 0.1;
      b.lathe([[0.048, 0], [0.026, 0.035], [0.014, 0.06]], 0, y, z, plain(DARK3), 10);
      b.bar([[0, y + 0.04, z], [0, y + tall, z - 0.012]], 8e-3, plain(STEEL2), 6);
      b.ball(0.023, 0.026, 0.023, 0, y + tall + 0.016, z - 0.014, hull(m.id === "fiat" ? "#f3ead4" : m.id === "mustang" ? "#9a5b30" : BLACK3), 0, 8);
    } else if (T.shift === "stub") {
      b.rbox(0.06, 0.012, 0.12, 0, y, z, 5e-3, plain(STEEL2));
      b.rbox(0.034, 0.045, 0.052, 0, y + 0.012, z, 0.012, hull(T.top));
    }
  }
  for (const [x, w] of [[-0.085, 0.05], [0, 0.05], [0.085, 0.04]]) b.at(sx - x, fy + 0.1, Math.min(dz - 0.02, seat.z + 0.84), 0, () => b.rbox(w, 0.085, 0.012, 0, 0, 0, 4e-3, plain("#8d929c")), 0.45);
  const room = (x, z) => Math.min(0.46, 2 * (belt(z)[0] * 0.93 - Math.abs(x)) + 0.05), chair = (q, i) => {
    const w = Math.max(0.34, room(q.x, q.z)), tip = -0.1 - q.back * 0.62, race = m.id === "f40" || m.id === "p1" || m.id === "jesko", soft2 = m.id === "fiat" || m.id === "mustang", P = plain(T.seat), S2 = plain(T.stripe);
    b.rbox(w, 0.14, 0.5, q.x, q.y - 0.15, q.z + 0.1, 0.05, P, 0.01);
    if (!soft2) for (const u of [-1, 1]) b.rbox(0.062, 0.135, 0.44, q.x + u * (w / 2 - 0.03), q.y - 0.115, q.z + 0.12, 0.03, P);
    b.box(w * 0.4, 4e-3, 0.42, q.x, q.y - 6e-3, q.z + 0.1, S2);
    keep(i, () => b.at(q.x, q.y - 0.05, q.z - 0.16, 0, () => {
      if (race) {
        b.loft([[[-w * 0.44, 0], [w * 0.44, 0], 0.12], [[-w * 0.5, 0.2], [w * 0.5, 0.2], 0.13], [[-w * 0.5, 0.42], [w * 0.5, 0.42], 0.11], [[-w * 0.36, 0.58], [w * 0.36, 0.58], 0.09], [[-w * 0.27, 0.74], [w * 0.27, 0.74], 0.08], [[-w * 0.2, 0.79], [w * 0.2, 0.79], 0.06]].map(([a, d, t]) => {
          const [x0, y0] = a, [x1] = d, k0 = t;
          return [[x0, y0, -0.06], [x1, y0, -0.06], [x1, y0, -0.06 + k0], [x0, y0, -0.06 + k0]];
        }), P);
        for (const u of [-1, 1]) {
          b.rbox(0.06, 0.44, 0.17, u * (w / 2 - 0.022), 0.06, 0.055, 0.028, P);
          b.rbox(0.04, 0.13, 0.11, u * w * 0.25, 0.58, 0.04, 0.018, P);
          b.box(0.05, 0.025, 0.012, u * 0.065, 0.55, 0.032, plain(DARK3));
        }
      } else if (soft2) {
        b.rbox(w, m.id === "fiat" ? 0.4 : 0.52, 0.12, 0, 0, 0, 0.05, P, 0.012);
        if (m.id === "fiat") b.rbox(w * 1.01, 0.05, 0.125, 0, 0.355, 0, 0.025, S2);
      } else {
        b.rbox(w, 0.56, 0.13, 0, 0, 0, 0.05, P, 0.01);
        b.rbox(w * 0.56, 0.17, 0.1, 0, 0.58, 0.01, 0.04, P);
        for (const u of [-1, 1]) {
          b.rbox(0.066, 0.42, 0.17, u * (w / 2 - 0.024), 0.04, 0.05, 0.03, P);
          b.bar([[u * 0.05, 0.53, 0], [u * 0.05, 0.62, 5e-3]], 7e-3, plain(STEEL2), 5);
        }
      }
      if (soft2) for (const u of [-0.3, -0.1, 0.1, 0.3]) b.box(6e-3, 0.3, 4e-3, u * w, 0.06, 0.066, S2);
      else b.box(w * 0.36, 0.44, 4e-3, 0, 0.07, race ? 0.072 : 0.078, S2);
      b.box(w * 0.74, 0.3, 6e-3, 0, 0.1, -0.072, plain(T.door));
    }, tip));
  };
  chairs.forEach((q, i) => {
    if (!q.row) chair(q, i);
  });
  if (rear.length) {
    const r = rear[0], w = Math.min(1.34, 2 * belt(r.z)[0] * 0.9), n = rear.length, one = w / n;
    for (const q of rear) {
      const i = chairs.indexOf(q), at = n === 3 ? q.x : Math.sign(q.x) * one / 2;
      b.rbox(one - 4e-3, 0.15, 0.44, at, q.y - 0.16, q.z + 0.09, 0.05, plain(T.seat), 0.012);
      b.box(one * 0.5, 4e-3, 0.34, at, q.y - 4e-3, q.z + 0.09, plain(T.stripe));
      const tall = Math.min(0.54, k.cab(Math.max(c.c + 0.1, r.z - 0.42), 1)[1] - r.y - 0.1);
      keep(i, () => b.at(at, q.y - 0.05, q.z - 0.15, 0, () => {
        b.rbox(one - 4e-3, tall, 0.12, 0, 0, 0, 0.05, plain(T.seat), 0.012);
        b.box(one * 0.5, tall * 0.7, 4e-3, 0, tall * 0.12, 0.072, plain(T.stripe));
        if (m.id === "gwagon") b.rbox(0.25, 0.15, 0.09, 0, 0.57, 0.01, 0.035, plain(T.seat));
      }, -0.1 - q.back * 0.55));
    }
  }
  const wallZ = rear.length ? Math.max(c.c + 0.12, rear[0].z - 0.3) : Math.min(seat.z - 0.38, c.c + 0.3 > seat.z - 0.36 ? seat.z - 0.4 : seat.z - 0.42), wy = belt(wallZ)[1];
  b.box(belt(wallZ)[0] * 1.9, Math.max(0.1, wy - fy - 0.03), 0.04, 0, fy, wallZ, plain(T.dash));
  if (rear.length && wallZ - c.c > 0.15) {
    const a = c.c + 0.06, e = (z) => belt(z)[0] * 0.96;
    b.skin([[[-e(a), belt(a)[1] - 0.03, a], [e(a), belt(a)[1] - 0.03, a]], [[-e(wallZ), wy - 0.03, wallZ], [e(wallZ), wy - 0.03, wallZ]]], [[[0, 1, 0], [0, 1, 0]], [[0, 1, 0], [0, 1, 0]]], { ink: "none" }, () => T.top);
  }
  if (s.house) {
    const z = s.house.screen[0] + (m.id === "gwagon" ? 0.07 : 0.09), top = k.cab(z, 1)[1], w = m.id === "fiat" || m.id === "mustang" ? 0.17 : 0.22, h = 0.056, y = top - 0.07;
    b.bar([[0, top - 0.012, z + 0.03], [0, y + 0.01, z + 0.022]], 8e-3, plain(BLACK3), 5);
    b.rbox(w + 0.018, h + 0.016, 0.03, 0, y - h / 2 - 8e-3, z + 0.012, 0.013, hull(m.id === "mustang" || m.id === "fiat" ? STEEL2 : BLACK3));
    b.box(w, h, 2e-3, 0, y - h / 2, z - 45e-4, plain("#cfe6ea"));
    out.panes[2] = { x: 0, y, z: z - 75e-4, w, h };
    for (const q of [1, -1]) {
      const z3 = s.house.screen[0] - 0.075, x = q * Math.min(0.34, Math.max(0.26, Math.abs(sx))), y3 = Math.min(k.cab(z3 + 0.06, 1)[1], k.cab(z3 - 0.06, 1)[1], k.on("ct", x, z3)[1]) - 0.03;
      b.rbox(0.27, 0.012, 0.115, x, y3, z3, 5e-3, plain(T.lining));
    }
  }
  return out;
  function racer() {
    const q = chairs[0];
    b.rbox(0.4, 0.12, 0.48, q.x, q.y - 0.14, q.z + 0.1, 0.05, plain(T.seat));
    keep(0, () => {
      b.at(q.x, q.y - 0.05, q.z - 0.16, 0, () => {
        b.rbox(0.42, 0.5, 0.11, 0, 0, 0, 0.05, plain(T.seat));
        for (const u of [-1, 1]) b.box(0.05, 0.4, 6e-3, u * 0.08, 0.08, 0.058, plain(T.stripe));
      }, -0.1 - q.back * 0.62);
      b.rbox(0.18, 0.15, 0.06, 0, 0.82, -0.45, 0.05, plain(DARK3));
    });
    b.loft([-1, -0.6, 0, 0.6, 1].map((u) => {
      const x = u * hw * 0.96, top = dy - 0.03 * u * u;
      return [[x, fy + 0.3, dz + 0.14], [x, top, dz + 0.14], [x, top - 0.012, dz + 0.02], [x, top - 0.1, dz + 0.01]];
    }), { c: T.dash, top: T.top, ink: "none" });
    for (const u of [-0.6, 0.6]) b.at(u * hw, dy - 0.065, dz + 4e-3, Math.PI, () => {
      for (let i = 0; i < 3; i++) b.at((i - 1) * 0.03, 0, 0, 0, () => b.lathe([[9e-3, 0], [8e-3, 0.012], [0, 0.013]], 0, 0, 0, plain(["#57c06a", "#f2c53d", "#ff5a45"][i]), 8), H3);
    });
  }
}
var liningOf = (id) => TRIMS[id]?.lining ?? "#4a4854";

// src/systems/SuperbikeEngine.ts
var TYRES = { road: { f: 210, q: 0.5, rush: 0.07, grit: 0, open: 1 }, grass: { f: 1500, q: 0.5, rush: 0.075, grit: 0.05, open: 0.92 }, sand: { f: 620, q: 0.4, rush: 0.2, grit: 0.34, open: 0.58 }, water: { f: 1150, q: 0.35, rush: 0.34, grit: 0.08, open: 0.5 } };
var clamp2 = (x) => Math.max(0, Math.min(1, x));
function howl(c, rev, V) {
  const sr = 32e3, T = 120 / rev, n = Math.max(4, Math.round(0.65 / T)), len = Math.round(sr * n * T), sum = new Float32Array(len), two = V.fire.some((f) => f[1]), apart = V.apart ?? 0.07;
  const loud = V.fire.map((_, i) => 1 - V.rough * 0.38 * ((i * 7 + 3) % 5) / 4), width = Math.max(35e-5, Math.min(34e-4, 60 / rev * 0.085));
  for (const side of two ? [0, 1] : [0]) {
    const x = new Float32Array(len), y = new Float32Array(len), span = Math.min(len, Math.ceil(width * 9 * sr));
    for (let k2 = 0; k2 < n; k2++) V.fire.forEach(([deg, bank], i) => {
      if (bank !== side) return;
      const at = Math.round((k2 + deg / 720 + (Math.random() - 0.5) * 6e-3 * V.rough) / n * len) + len, v = loud[i] * (1 + (Math.random() - 0.5) * 0.34 * V.rough);
      let hiss = 0;
      for (let j = 0; j < span; j++) {
        const t = j / sr / width, p = t * Math.exp(1 - t) - 0.16 * Math.min(1, t / 3) * Math.exp(-t / 3);
        hiss += (Math.random() * 2 - 1 - hiss) * 0.5;
        x[(at + j) % len] += v * p * (1 + hiss * 0.55);
      }
    });
    const d = sr / (2 * V.pipe * (side ? 1 + 0.15 * apart : 1)), d0 = Math.floor(d), f = d - d0;
    let lp = 0;
    for (let r = 0; r < 3; r++) for (let i = 0; i < len; i++) {
      const a = y[(i - d0 + len * 9) % len], b = y[(i - d0 - 1 + len * 9) % len];
      lp += (a + (b - a) * f - lp) * 0.55;
      y[i] = x[i] - V.ring * lp;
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
  }
  {
    const q = 2 * Math.PI * V.open / sr, al = Math.sin(q) / 1.3, k2 = Math.cos(q);
    eq((1 - k2) / 2, 1 - k2, (1 - k2) / 2, 1 + al, -2 * k2, 1 - al);
  }
  {
    const q = 2 * Math.PI * 38 / sr, al = Math.sin(q) / 1.4, k2 = Math.cos(q);
    eq((1 + k2) / 2, -1 - k2, (1 + k2) / 2, 1 + al, -2 * k2, 1 - al);
  }
  const level = () => {
    let e = 0, lp = 0;
    for (let i = 0; i < len * 2; i++) {
      const v = w[i % len];
      lp += (v - lp) * 0.045;
      if (i >= len) e += (v - lp) ** 2 * 0.8 + v * v * 0.2;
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
var SuperbikeEngine = class _SuperbikeEngine {
  constructor(c, out, V = VOICES.superbike) {
    this.c = c;
    this.out = out;
    this.V = V;
    const K = _SuperbikeEngine;
    if (K.cache?.c !== c || K.cache.v !== V) {
      const n2 = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n2.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const g = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), e = g.getChannelData(0);
      for (let k = 0; k < 520; k++) {
        const i0 = Math.floor(Math.random() * e.length), len = 60 + Math.random() * 420, v = Math.random() ** 2;
        for (let i = 0; i < len; i++) e[(i0 + i) % e.length] += (Math.random() * 2 - 1) * v * (1 - i / len) ** 2;
      }
      const span = V.red / V.idle;
      K.cache = { c, v: V, n: n2, g, b: Array.from({ length: LOOPS }, (_, i) => howl(c, V.idle * span ** (i / (LOOPS - 1)), V)) };
    }
    const t = this.t0 = this.then = c.currentTime, { b, n, g: grains } = K.cache, gain = (v = 0) => {
      const g = c.createGain();
      g.gain.value = v;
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
      const s = c.createBufferSource(), v = gain();
      s.buffer = q.b;
      s.loop = true;
      s.connect(v).connect(this.low);
      s.start(t);
      return { s, v, rev: q.rev };
    });
    this.whineVol = gain();
    this.whineVol.connect(out);
    this.whine = [["sine", 1], ["triangle", 0.28], ["sine", 0.16]].map(([type, v]) => {
      const o = c.createOscillator(), g = gain(v);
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
  static cache = null;
  skid;
  skidTone;
  skidVol;
  /** Engine speed, throttle and road speed, 0 to 1; `near` is how close it sounds, `ground` what the tyres are on. */
  update(rpm, load, rush, near = 1, ground = "road", slip = 0) {
    const c = this.c, t = c.currentTime, age = t - this.t0, on = age < 0.3 ? 0 : 1, rev = age < 1.6 ? 0.34 * Math.exp(-Math.max(0, age - 0.3) * 3.6) : 0, r = clamp2(rpm + rev), V = this.V, up = clamp2((r - 0.12) / 0.83) ** 1.08, turns = (V.idle + (V.red - V.idle) * up) * (1 + V.rough * 0.022 * (1 - up) ** 3 * (Math.sin(t * 7.3) + Math.sin(t * 11.9))), at = Math.log2(turns), gap = Math.log2(V.red / V.idle) / (LOOPS - 1), last = this.loops.length - 1, dt = Math.min(0.1, Math.max(0, t - this.then));
    this.then = t;
    this.near = near;
    this.loops.forEach((q, i) => {
      let k = Math.max(0, 1 - Math.abs(at - Math.log2(q.rev)) / gap);
      if (!i && turns < q.rev || i === last && turns > q.rev) k = 1;
      q.s.playbackRate.setTargetAtTime(turns / q.rev, t, 0.025);
      q.v.gain.setTargetAtTime(k, t, 0.03);
    });
    const G = TYRES[ground], roll = near * clamp2(rush * 2.6) ** 0.8, dig = ground === "sand" ? 0.35 * load * r : 0;
    this.tyreTone.frequency.setTargetAtTime(G.f * (0.75 + 0.9 * rush), t, 0.1);
    this.tyreTone.Q.setTargetAtTime(G.q, t, 0.1);
    this.tyreVol.gain.setTargetAtTime(G.rush * roll, t, 0.1);
    this.gritVol.gain.setTargetAtTime(G.grit * near * Math.min(1, roll / Math.max(near, 0.01) + dig), t, 0.08);
    this.grit.playbackRate.setTargetAtTime(0.75 + 1.1 * rush, t, 0.1);
    this.low.frequency.setTargetAtTime(Math.min(7e3, V.open * (0.22 + 0.38 * r + 1 * load * (0.35 + 0.65 * r)) + 260) * G.open, t, 0.05);
    this.vol.gain.setTargetAtTime(on * near * (0.15 + 0.055 * r + 0.125 * load), t, on ? 0.05 : 0.02);
    const blow = V.blower ?? 0, turbo = V.turbo ?? 0, box = V.gears ?? 0;
    this.spool += ((load > 0.2 ? clamp2(load * (0.15 + 1.1 * r)) : 0.08) - this.spool) * (1 - Math.exp(-(load > 0.2 ? 2.6 : 1.5) * dt));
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
      const v = (0.1 + 0.22 * Math.random()) * k * this.near;
      this.burst("lowpass", 1700 + 900 * Math.random(), 260, 0.8, at, 0.05, v);
      this.burst("bandpass", 3e3, 1300, 1, at, 0.018, v * 0.5);
      at += 0.035 + Math.random() * 0.11;
    }
  }
  chirp(k) {
    let at = 0;
    for (let i = 0; i < 7; i++) {
      const v = 0.15 * k * this.near * (1 - i * 0.115);
      this.burst("bandpass", 3100 - i * 210, 1700 - i * 130, 3.2, at, 0.042, v);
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

// src/race/drive.ts
var clamp3 = (x, a, b) => Math.max(a, Math.min(b, x));
var REVERSE = 8;
function drive(s, h, c, g, base, dt) {
  const pace = Math.abs(s.v), top = h.top * (c.fast ? 1 : 0.72) * (1 - 0.55 * Math.min(1, g.drag));
  let a;
  if (c.gas > 0) a = s.v < -0.3 ? h.brake : s.v > top * c.gas ? -Math.min(4 + g.drag * 10, (s.v - top * c.gas) * 3) : h.push * (c.fast ? 1 : 0.85) * (g.drag ? 0.7 : 1) * (1 - Math.pow(Math.max(0, s.v) / top, 2.2)) * (0.35 + 0.65 * c.gas);
  else if (c.gas < 0) a = s.v > 0.3 ? -h.brake * (g.drag ? 0.55 : 1) : s.v > -REVERSE ? -h.push * 0.55 : 0;
  else a = -Math.sign(s.v) * Math.min(pace / Math.max(dt, 1e-3), 1.6 + pace * 0.07 + g.drag * 9);
  if (c.hand) a = -Math.sign(s.v) * Math.min(pace / Math.max(dt, 1e-3), h.brake * 0.55);
  s.v += a * dt;
  s.v -= Math.sign(s.v) * Math.min(pace, g.drag * pace * 0.35 * dt);
  const hold = (h.grip + h.down * pace * pace) * g.grip, lock = Math.min(0.6, Math.atan(base * hold * 1.12 / Math.max(4, pace * pace)));
  s.steer += (c.turn * lock - s.steer) * (1 - Math.exp(-(c.turn ? h.sharp : h.sharp + 3) * dt));
  const loose = c.hand && pace > 3 ? 0.42 : 1 - h.slide * 0.3 * Math.max(0, c.gas) * (c.fast ? 1 : 0.4) * Math.min(1, Math.abs(s.steer) * 6), want = s.v * Math.tan(s.steer) / base * (c.hand && pace > 5 ? 1.45 : 1);
  s.w += (want - s.w) * (1 - Math.exp(-(6 + h.sharp * 0.7) * dt));
  const d = s.w * dt, cos = Math.cos(d), sin = Math.sin(d), v = s.v, u = s.u;
  s.yaw += d;
  s.v = v * cos + u * sin;
  s.u = u * cos - v * sin;
  const push = clamp3(s.u * 14, -hold * loose, hold * loose) * dt;
  s.u -= Math.abs(push) > Math.abs(s.u) ? s.u : push;
  s.x += (Math.sin(s.yaw) * s.v + Math.cos(s.yaw) * s.u) * dt;
  s.z += (Math.cos(s.yaw) * s.v - Math.sin(s.yaw) * s.u) * dt;
}

// src/reference/paintbox.ts
import * as THREE4 from "three";
var Paintbox = class {
  bones = Array.from({ length: BONE.COUNT }, () => new THREE4.Matrix4());
  uniforms;
  mats;
  size = new THREE4.Vector2();
  constructor(ink = 1.35, shadows = false) {
    const v = (x, y, z) => ({ value: new THREE4.Vector3(x, y, z) }), none = new THREE4.DataTexture(new Uint8Array(4), 1, 1);
    none.needsUpdate = true;
    this.none = none;
    const U = this.uniforms = { uBones: { value: this.bones }, uTime: { value: 0 }, uKey: { value: new THREE4.Vector3(...KEY_LIGHT).normalize() }, uKeyCol: v(1.08, 1.02, 0.9), uShadeCol: v(0.7, 0.63, 0.72), uRoomCol: v(0.93, 0.84, 0.76), uRoof: { value: 0 }, uLamp: { value: new Float32Array(LIGHT_SLOTS * 4) }, uShadow: { value: null }, uShMat: { value: new THREE4.Matrix4() }, uShCfg: v(1 / 2048, 11e-4, 0), uAO: { value: none }, uAORect: { value: new THREE4.Vector4(0, 0, 1, 1) }, uCast: { value: none }, uCastRect: { value: new THREE4.Vector4(0, 0, 1, 1) }, uHaze: v(0.97, 0.78, 0.52), uGlow: { value: 1 }, uAch: { value: new Float32Array(achievements.length + 1) }, uAtlas: { value: none }, uPx: { value: 1 }, uUnitPx: { value: 1e-3 }, uInkPx: { value: ink }, uRes: { value: new THREE4.Vector2(1, 1) }, uInk: v(0.165, 0.1, 0.08), uNight: { value: 0 } };
    const mat = (vertexShader, fragmentShader, side, defines = {}) => new THREE4.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines: shadows ? defines : { ...defines, NO_SHADOW: "" } });
    this.ink = ink;
    this.mats = { fill: mat(HOUSE_VERT, HOUSE_FRAG, THREE4.DoubleSide), hull: mat(HULL_VERT, INK_FRAG, THREE4.BackSide), edge: mat(EDGE_VERT, EDGE_FRAG, THREE4.DoubleSide), decal: mat(HOUSE_VERT, HOUSE_FRAG, THREE4.DoubleSide, { DECAL: "" }), depth: mat(DEPTH_VERT, DEPTH_FRAG, THREE4.DoubleSide) };
  }
  none;
  ink;
  /** Lines keep their width in pixels, so they have to know the size of the picture. Called for you before every drawing. */
  fit(r, cam) {
    const s = r.getDrawingBufferSize(this.size), U = this.uniforms, d = r.getPixelRatio();
    U.uRes.value.copy(s);
    U.uPx.value = Math.max(1, d);
    U.uInkPx.value = this.ink * d;
    U.uUnitPx.value = 2 / (cam.projectionMatrix.elements[5] * s.y);
  }
  dispose() {
    this.none.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
  }
};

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
  constructor(c, to, S2, near = 1) {
    this.c = c;
    const t = this.t0 = c.currentTime, body = c.createBiquadFilter(), open = c.createBiquadFilter(), out = this.out = c.createGain(), edge = c.createWaveShaper(), curve2 = new Float32Array(257), drive2 = 1.5 + 5 * S2.buzz;
    for (let i = 0; i < 257; i++) {
      const x = i / 128 - 1;
      curve2[i] = Math.tanh(drive2 * x + 0.25 * S2.buzz) / Math.tanh(drive2);
    }
    edge.curve = curve2;
    body.type = "peaking";
    body.frequency.value = S2.body;
    body.Q.value = S2.q;
    body.gain.value = 13;
    open.type = "lowpass";
    open.frequency.value = S2.open;
    open.Q.value = 0.5;
    const thin = c.createBiquadFilter();
    thin.type = "highpass";
    thin.frequency.value = Math.min(...S2.notes) * 0.9;
    edge.connect(body).connect(open).connect(thin).connect(out);
    out.connect(to);
    const peak = 0.15 * S2.loud * near, rise = S2.air ? 0.07 : 0.012;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(peak, t + rise);
    const wave = c.createPeriodicWave(new Float32Array(17), Float32Array.from({ length: 17 }, (_, n) => n ? (n % 2 ? 1 : 0.35 + 0.6 * S2.buzz) / n ** (1.45 - 0.6 * S2.buzz) : 0));
    S2.notes.forEach((f, i) => {
      for (const d of S2.buzz < 0.3 ? [1] : [1, 1.0035]) {
        const o = c.createOscillator(), g = c.createGain();
        o.setPeriodicWave(wave);
        o.frequency.setValueAtTime(f * d * (S2.air ? 0.9 : 0.985), t);
        o.frequency.exponentialRampToValueAtTime(f * d, t + (S2.air ? 0.11 : 0.03) + i * 8e-3);
        g.gain.value = 0.55 / S2.notes.length;
        o.connect(g).connect(edge);
        o.start(t);
        this.src.push(o);
      }
    });
    if (S2.beat) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "square";
      o.frequency.value = S2.beat;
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

// src/reference/carsModel.ts
var CAR_LIST = CARS.map(({ id, name, line }) => ({ id, name, line }));
var CarModel = class {
  group = new THREE5.Group();
  plan;
  paint;
  /** radians, + is left */
  steer = 0;
  /** metres a second: turns the wheels */
  speed = 0;
  /** lean of the body in corners and under braking, radians */
  roll = 0;
  dive = 0;
  /** 0 to 1, for the needle */
  rpm = 0;
  /** the dials, and the panes of its mirrors: left, right, middle */
  pit;
  /** where people sit, the driver first */
  seats;
  spin = 0;
  own = [];
  m = new THREE5.Matrix4();
  n = new THREE5.Matrix4();
  e = new THREE5.Euler();
  constructor(id = "chiron", o = {}) {
    const plan = this.plan = CARS.find((c) => c.id === id) ?? CARS[0], b = new MeshBatch(() => [1, 0, 0, 0]), k = new CarBody(b, plan.shape, plan.paint, void 0, plan.open ? null : liningOf(plan.id)), box = this.paint = new Paintbox(o.ink), M = box.mats;
    this.seats = chairsOf(plan);
    b.withBone(0, () => {
      k.shell();
      if (!plan.open) k.cabin();
      plan.draw(k);
      this.pit = furnish(k, plan);
    });
    ["fl", "fr", "rear"].forEach((a, j) => b.withBone(j + 1, () => plan.wheels(k, a)));
    b.withBone(4, () => steeringWheel(b, TRIMS[plan.id].rim));
    this.pit.dials.forEach((d, j) => {
      if (d) b.withBone(5 + j, () => needle(b));
    });
    const glass = new THREE5.ShaderMaterial({ uniforms: box.uniforms, vertexShader: CARGLASS_VERT, fragmentShader: CARGLASS_FRAG, transparent: true, depthWrite: false });
    this.own.push(glass);
    const add = (g, m, order) => {
      const x = new THREE5.Mesh(g, m);
      x.frustumCulled = false;
      x.renderOrder = order;
      x.onBeforeRender = (r, _s, c) => box.fit(r, c);
      this.own.push(g);
      this.group.add(x);
    };
    add(MeshBatch.geometry(b.fill), M.fill, 0);
    add(MeshBatch.geometry(b.hull), M.hull, 0);
    add(b.edgeGeometry(), M.edge, 0);
    if (b.glass.idx.length) add(MeshBatch.geometry(b.glass), glass, 1);
    this.update(0);
  }
  /** Once a frame, after moving the group. */
  update(dt) {
    const { m, n, e } = this, s = this.plan.shape, B = this.paint.bones, q = this.plan.seat, w = wheelAt(this.plan);
    this.spin = (this.spin + this.speed * dt) % (Math.PI * 200);
    this.group.updateWorldMatrix(true, false);
    m.copy(this.group.matrixWorld);
    B[0].copy(m).multiply(n.makeRotationFromEuler(e.set(this.dive, 0, this.roll, "YXZ")));
    for (const [j, a, x] of [[1, s.front, s.front.x], [2, s.front, -s.front.x], [3, s.rear, 0]]) B[j].copy(m).multiply(n.makeTranslation(x, a.r, a.z)).multiply(n.makeRotationFromEuler(e.set(this.spin / a.r, j < 3 ? this.steer : 0, 0, "YXZ"))).multiply(n.makeTranslation(-x, -a.r, -a.z));
    B[4].copy(B[0]).multiply(n.makeTranslation(q.x, q.y + w.y, q.z + w.z)).multiply(n.makeRotationFromEuler(e.set(TILT, 0, 0))).multiply(n.makeRotationZ(-Math.max(-1.7, Math.min(1.7, this.steer * 3.4))));
    this.pit.dials.forEach((d, j) => {
      if (d) B[5 + j].copy(B[0]).multiply(n.makeTranslation(d.x, d.y, d.z)).multiply(n.makeRotationFromEuler(e.set(d.tilt, Math.PI, 0, "YXZ"))).multiply(n.makeRotationZ(-sweep(j ? Math.abs(this.speed) / (this.plan.drive.top * 1.08) : this.rpm))).multiply(n.makeScale(d.r, d.r, d.r));
    });
    this.paint.uniforms.uTime.value += dt;
  }
  dispose() {
    for (const d of this.own) d.dispose();
    this.paint.dispose();
    this.group.removeFromParent();
  }
};
var createCar = (id, o) => new CarModel(id, o);
export {
  CAR_LIST,
  SuperbikeEngine as CarEngine,
  CarModel,
  HORNS,
  Horn,
  VOICES,
  createCar,
  drive
};
