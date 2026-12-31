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
     car.plan.seat                               where the driver's hips go
     car.dispose();
   ENGINE (start it from a click):
     const engine = new CarEngine(audioContext, audioContext.destination, car.plan.voice);
     engine.update(rpm, load, wind);             once a frame, each 0 to 1
     engine.stop();
   A car faces +z, stands on y = 0 and is in metres. Four draw calls each.
   AS A PICTURE ON A PAGE: <iframe src="cars.html?embed&car=aventador"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/carsModel.ts
import * as THREE4 from "three";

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
var HALL = { x0: 58.4, x1: 66.4, high: 4.3, wings: [{ z0: -19.4, z1: -0.2, bays: 5 }, { z0: 6.8, z1: 29.6, bays: 6 }] };
var BAYS = HALL.wings.flatMap((w) => Array.from({ length: w.bays }, (_, i) => ({ x: 62.7, z: w.z0 + (w.z1 - w.z0) * (i + 0.5) / w.bays })));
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
  email: "abrash.official100@gmail.com",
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
      const H3 = [w / 2, h / 2, d / 2], pa = ax(H3[a]), pb = ax(H3[b]), n = pa.length, fb = this.fill.count, hb = this.hull.count, flip = ((b - a + 3) % 3 === 1 ? 1 : -1) * sg < 0;
      for (const vb of pb) for (const va of pa) {
        const p = [0, 0, 0];
        p[a] = va;
        p[b] = vb;
        p[c] = sg * H3[c];
        const q = p.map((e, i) => Math.max(-(H3[i] - r), Math.min(H3[i] - r, e))), dn = p.map((e, i) => e - q[i]), l = Math.hypot(dn[0], dn[1], dn[2]) || 1, nn = dn.map((e) => e / l);
        const bulge = puff * (1 - (p[a] / H3[a]) ** 2) * (1 - (p[b] / H3[b]) ** 2), o = q.map((e, i) => e + nn[i] * r);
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
var CarBody = class {
  constructor(b, s, paint, gloss = { fx: FX.GLOSS, ink: "hull" }) {
    this.b = b;
    this.s = s;
    this.paint = paint;
    this.gloss = gloss;
    this.w = curve(s.w);
    this.mid = curve(s.mid);
    this.low = curve(s.low);
    this.top = curve(s.top);
    this.n = curve(s.square);
    this.hc = curve(s.cabin?.w ?? [[0, 0]]);
    this.hh = curve(s.cabin?.h ?? [[0, 0]]);
    for (const w of [s.front, s.rear]) if (w.gap !== -1) this.humps.push([w.z, Math.max(0, w.r * 2 + (w.gap ?? 0.055) + 0.045 - this.at(w.z, 0.7)[1])]);
  }
  b;
  s;
  paint;
  gloss;
  w;
  mid;
  low;
  top;
  n;
  hc;
  hh;
  /** low bonnets rise over the wheels: where, and how much */
  humps = [];
  /** A point of the body skin. `side`: 1 left, -1 right. */
  at(z, q, side = 1) {
    const W = this.w(z), m = this.mid(z), l = this.low(z);
    if (q < 0.4) {
      const t = q / 0.4;
      return [side * W * (1 - (1 - (this.s.tuck ?? 0.94)) * (1 - t) ** 2), l + (m - l) * t, z];
    }
    const f = (q - 0.4) / 0.6 * H, e = 2 / this.n(z);
    let up = 0;
    for (const [c, h] of this.humps) if (h) up += h * Math.exp(-(((z - c) / 0.36) ** 2));
    return [side * W * Math.pow(Math.max(0, Math.cos(f)), e), m + (this.top(z) - m) * Math.pow(Math.sin(f), e) + up * Math.sin(2 * f), z];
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
    const x = this.hc(z);
    let a = 0.4, b = 1;
    for (let i = 0; i < 18; i++) {
      const m = (a + b) / 2;
      if (this.at(z, m)[0] > x) a = m;
      else b = m;
    }
    return a;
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
    for (const z of this.paint.cuts ?? []) if (z > z0 + 0.01 && z < z1 - 0.01) out.add(z);
    const l = [...out].sort((a, b) => a - b);
    return l.filter((z, i) => !i || z - l[i - 1] > 4e-3);
  }
  /** The painted body, with an opening for the cabin and round wheel arches. */
  shell(step = 0.11, rows = 9) {
    const { s, b, paint: p } = this, c = s.cabin, parts = c ? [[s.z0, c.c, false], [c.c, c.a, true], [c.a, s.z1, false]] : [[s.z0, s.z1, false]], zc = (s.z0 + s.z1) / 2;
    for (const [from, to, open] of parts) {
      if (to - from < 0.02) continue;
      const Z = this.stations(from, to, step);
      for (const side of [1, -1]) {
        const Q = (z) => {
          const a = this.above(z, this.arch(z)), e = open ? this.rimQ(z) : 1;
          return Array.from({ length: rows + 1 }, (_, i) => a + (Math.max(a, e) - a) * i / rows);
        }, f = (z, q) => this.at(z, q, side), P = Z.map((z) => Q(z).map((q) => f(z, q))), N2 = Z.map((z) => Q(z).map((q) => this.normal(f, z, q, zc)));
        b.skin(P, N2, this.gloss, (i, j) => {
          const z = (Z[j] + Z[j + 1]) / 2, l = Q(z);
          return p.tone?.(z, (l[i] + l[i + 1]) / 2) ?? p.body;
        });
      }
    }
    for (const [z, d] of [[s.z0, -1], [s.z1, 1]]) {
      const Q = Array.from({ length: 13 }, (_, i) => i / 12), y = (this.low(z) + this.top(z)) / 2;
      for (const side of [1, -1]) b.skin([Q.map((q) => this.at(z, q, side)), Q.map(() => [0, y, z])], [Q.map(() => [0, 0, d]), Q.map(() => [0, 0, d])], this.gloss, (i) => p.tone?.(z, Q[i]) ?? p.body);
    }
    b.box(this.w(0) * 1.7, 0.03, s.z1 - s.z0 - 0.5, 0, Math.max(0.1, this.low(0)), zc, { c: DARK, ink: "none", bottom: true });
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
      }, G = [0, 0.34, 0.67, 1].map((t) => x - 0.03 - d * t), T = Array.from({ length: 17 }, (_, i) => -0.35 + (Math.PI + 0.7) * i / 16), pt = (u, a) => {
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
  /** A point of the cabin: `f` runs from its foot (0) to the middle of the roof (1). */
  cab(z, f, side = 1) {
    const c = this.s.cabin, base = this.at(z, this.rimQ(z)), e = 2 / c.square, a = clamp(f, 0, 1) * H;
    return [side * base[0] * Math.pow(Math.max(0, Math.cos(a)), e), base[1] + Math.max(4e-3, this.hh(z) - base[1]) * Math.pow(Math.sin(a), e), z];
  }
  cabin(step = 0.11) {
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
  /** Floor, seats, dashboard and door linings: what shows through the windows, and all round him in first person. */
  inside(seat, back, single = false) {
    const { s, b, paint: p } = this, c = s.cabin, Z = Array.from({ length: 9 }, (_, i) => c.c + 0.03 + (c.a - c.c - 0.06) * i / 8), fy = Math.max(0.13, this.low(0) + 0.03);
    for (const side of [1, -1]) {
      const top = Z.map((z) => this.at(z, this.rimQ(z), side));
      b.skin([top.map((v) => [v[0], v[1] - 4e-3, v[2]]), top.map((v) => [v[0] * 0.97, v[1] - 0.2, v[2]]), top.map((v) => [v[0] * 0.95, fy, v[2]])], [0, 1, 2].map(() => top.map(() => [-side, 0.25, 0])), { ink: "none" }, (_i, j) => j ? p.dash : BLACK);
    }
    const fw = this.at(c.a, this.rimQ(c.a)), hw = this.at((c.a + c.c) / 2, this.rimQ((c.a + c.c) / 2))[0] * 0.95;
    b.box(hw * 2, 0.02, c.a - c.c, 0, fy, (c.a + c.c) / 2, { c: BLACK, ink: "none" });
    const dz = Math.min(c.a - 0.16, seat.z + 0.86), dy = Math.min(this.at(dz, this.rimQ(dz))[1] + 0.02, seat.y + 0.6), depth = c.a - dz + 0.1;
    b.rbox(hw * 1.94, 0.2, depth, 0, dy - 0.2, dz + depth / 2 - 0.03, 0.06, { c: p.dash, top: BLACK, ink: "none", bottom: true });
    b.rbox(0.34, 0.085, 0.17, seat.x, dy - 0.015, dz + 0.04, 0.04, { c: BLACK, ink: "none" });
    for (const o of [-0.085, 0.085]) b.at(seat.x + o, dy + 0.022, dz - 0.052, Math.PI, () => b.lathe([[0.036, 0], [0, 4e-3]], 0, 0, 0, { c: "#fff1cf", glow: 0.55, ink: "none" }, 12), -H);
    b.at(0, dy - 0.09, dz - 0.035, Math.PI, () => b.box(0.24, 0.13, 0.012, 0, -0.02, 0, { c: "#7fd6d0", glow: 0.5, ink: "none" }), 0.25);
    void fw;
    if (!single) {
      b.rbox(0.2, 0.22, 0.92, 0, fy, seat.z + 0.28, 0.05, { c: BLACK, ink: "none" });
      b.cyl(0.012, 0.01, 0.11, 0, fy + 0.22, seat.z + 0.36, { c: "#b9bfc9", ink: "none" }, 6);
      b.ball(0.026, 0.026, 0.026, 0, fy + 0.34, seat.z + 0.36, { c: p.seat, ink: "none" }, 0, 6);
    }
    for (const x of single ? [0] : [seat.x, -seat.x]) {
      const y = seat.y;
      b.rbox(0.46, 0.14, 0.5, x, y - 0.15, seat.z + 0.1, 0.05, { c: p.seat, ink: "none" }, 0.01);
      b.at(x, y - 0.05, seat.z - 0.16, 0, () => {
        b.rbox(0.46, 0.58, 0.13, 0, 0, 0, 0.05, { c: p.seat, ink: "none" }, 0.01);
        b.rbox(0.26, 0.17, 0.1, 0, 0.6, 0.01, 0.04, { c: p.seat, ink: "none" });
        for (const k of [-1, 1]) b.rbox(0.07, 0.42, 0.17, k * 0.21, 0.04, 0.05, 0.03, { c: BLACK, ink: "none" });
      }, -0.1 - back * 0.62);
    }
    b.box(hw * 1.9, Math.max(0.1, this.at(c.c + 0.05, this.rimQ(c.c + 0.05))[1] - fy - 0.03), 0.04, 0, fy, Math.min(seat.z - 0.36, c.c + 0.3 > seat.z - 0.36 ? seat.z - 0.4 : seat.z - 0.42), { c: DARK, ink: "none" });
  }
  /** One wheel round its own axle. The rim faces outwards. */
  wheel(w, side, rim, o = {}) {
    const { b } = this, r = w.r, k = r * 0.7, n = o.spokes ?? 5, W = w.w, dish = o.dish ?? 0.045;
    b.at(side * w.x, r, w.z, 0, () => {
      b.lathe([[k, -W * 0.5], [r * 0.95, -W * 0.5], [r, -W * 0.38], [r, W * 0.38], [r * 0.95, W * 0.5], [k, W * 0.5]], 0, 0, 0, { c: o.tyre ?? "#2a2831", ink: "hull" }, 20);
      b.lathe([[k, -W * 0.5], [k * 0.96, W * 0.2], [k * 0.96, W * 0.5 - 6e-3]], 0, 0, 0, { c: DARK, ink: "none" }, 18, false);
      b.lathe([[k * 0.91, W * 0.5 + 4e-3], [k * 1.02, W * 0.5 + 0.01], [k * 1.03, W * 0.5 - 4e-3]], 0, 0, 0, { c: rim, ink: "none" }, 20, false);
      b.lathe([[k * 0.6, W * 0.5 - 0.1], [0, W * 0.5 - 0.1]], 0, 0, 0, { c: "#8d929c", ink: "none" }, 14, false);
      for (let i = 0; i < n; i++) b.at(0, 0, 0, i / n * Math.PI * 2, () => {
        const t = o.thin ?? 0.055;
        b.box(t, 0.026, k * 0.92, 0, W * 0.5 - dish, k * 0.48, { c: rim, ink: "thin" });
      });
      b.lathe([[0.052, W * 0.5 - dish], [0.05, W * 0.5 - 8e-3], [0, W * 0.5]], 0, 0, 0, { c: o.hub ?? rim, ink: "none" }, 10, false);
    }, 0, -side * H);
  }
  /** A door mirror. */
  mirror(z, y, x, c = this.paint.body) {
    for (const s of [1, -1]) {
      this.b.bar([[s * (x - 0.1), y - 0.05, z], [s * (x + 0.08), y, z - 0.02]], 0.016, { c: BLACK, ink: "none" }, 5);
      this.b.rbox(0.17, 0.11, 0.1, s * (x + 0.13), y - 0.04, z - 0.02, 0.04, { c, ink: "hull", fx: FX.GLOSS });
      this.b.box(0.13, 0.075, 6e-3, s * (x + 0.13), y - 0.022, z - 0.073, { c: "#cfe6ea", ink: "none" });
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

// src/world/carModels.ts
var BLACK2 = "#25222b";
var DARK2 = "#1b1a22";
var LAMP = "#fff4d2";
var TAIL = "#ff4a35";
var STEEL = "#c9ced6";
var H2 = Math.PI / 2;
var lit = { glow: 0.55 };
var wheels = (rim, o = {}) => (k, axle) => {
  const { front, rear } = k.s;
  if (axle === "rear") {
    k.wheel(rear, 1, rim, o);
    k.wheel(rear, -1, rim, o);
  } else k.wheel(front, axle === "fl" ? 1 : -1, rim, o);
};
var V8 = { idle: 48, red: 520, deep: 0.72, rough: 1.5, whine: 0.2 };
var V12 = { idle: 80, red: 800, deep: 0.92, rough: 0.8, whine: 0 };
var face = (b, w, h, x, y, z, c, k = {}) => b.box(w, h, 0.03, x, y, z, { c, ink: "thin", bottom: true, ...k });
var CARS = [
  {
    id: "chiron",
    name: "Bugatti Chiron",
    line: "W16  /  1500 hp",
    seat: { x: 0.37, y: 0.33, z: -0.22 },
    back: 0.78,
    drive: { top: 44, push: 13, grip: 15.5, brake: 22, slide: 0.2, gears: 7 },
    voice: { idle: 90, red: 760, deep: 0.62, rough: 1.1, whine: 0.5 },
    shape: {
      z0: -2.2,
      z1: 2.26,
      tuck: 0.95,
      w: [[-2.2, 0.84], [-1.95, 0.97], [-1.35, 1.03], [-0.5, 0.98], [0.5, 0.97], [1.35, 1.02], [1.9, 0.92], [2.16, 0.74], [2.26, 0.56]],
      mid: [[-2.2, 0.66], [-1.35, 0.7], [0, 0.56], [1.35, 0.62], [2.26, 0.42]],
      low: [[-2.2, 0.36], [-1.8, 0.17], [0, 0.13], [1.8, 0.13], [2.26, 0.17]],
      top: [[-2.2, 0.88], [-1.6, 1.02], [-0.8, 1], [0.9, 0.86], [1.4, 0.8], [2, 0.66], [2.26, 0.54]],
      square: [[-2.2, 3.2], [0, 2.9], [1.4, 2.9], [2.26, 3.2]],
      front: { z: 1.36, r: 0.345, w: 0.27, x: 0.84 },
      rear: { z: -1.34, r: 0.365, w: 0.34, x: 0.82 },
      cabin: { a: 1.05, f: 0.16, r: -0.42, c: -1.45, h: [[-1.45, 1.01], [-0.42, 1.23], [-0.1, 1.27], [0.16, 1.245], [1.05, 0.85]], w: [[-1.45, 0.3], [-0.8, 0.62], [0, 0.74], [0.6, 0.68], [1.05, 0.46]], square: 2.7, side: 0.62, post: 0.045, back: "#1d2a4e" }
    },
    paint: { body: "#5aa7d8", roof: "#1d2a4e", post: "#1d2a4e", seat: "#b5673a", dash: "#33405f", rim: STEEL, cuts: [-0.9], tone: (z) => z < -0.9 ? "#1d2a4e" : void 0 },
    wheels: wheels(STEEL, { spokes: 10, thin: 0.035, hub: "#5aa7d8" }),
    draw(k) {
      const { b } = k, navy = "#1d2a4e", g = { fx: FX.GLOSS, line: false, lift: 4e-3 };
      k.area([[-0.9, 0.4, k.rimQ(-0.9)], [-0.7, 0.6, Math.max(0.6, k.rimQ(-0.7))], [-0.42, 0.7, Math.max(0.7, k.rimQ(-0.42))]], navy, g);
      k.area([[-0.9, 0, 0.4], [-0.86, 0, 0.25], [-0.62, 0, 0.11], [0.95, 0, 0.1]], navy, g);
      k.trim([[1, 0.1], [0.1, 0.08], [-0.62, 0.11], [-0.86, 0.25], [-0.9, 0.4], [-0.7, 0.6], [-0.42, 0.7]], 0.02, "#e6ebf0");
      k.trim([[2.24, 0.97], [1.7, 1], [1.12, 1]], 0.013, "#1d2a4e", [1]);
      k.line([[0.95, 0.6], [0.92, 0.12], [-0.45, 0.12], [-0.62, 0.4], [-0.4, 0.66]]);
      b.at(0, 0.37, 2.275, 0, () => {
        b.extrude([[-0.13, -0.17], [0.13, -0.17], [0.155, 0], [0.12, 0.14], [0.05, 0.185], [-0.05, 0.185], [-0.12, 0.14], [-0.155, 0]], 0.05, 0, 0, 0, { c: "#e6ebf0" });
        b.extrude([[-0.105, -0.15], [0.105, -0.15], [0.125, 0], [0.095, 0.12], [0.04, 0.155], [-0.04, 0.155], [-0.095, 0.12], [-0.125, 0]], 0.02, 0, 0, 0.026, { c: DARK2, ink: "none" });
        b.box(0.12, 0.035, 0.012, 0, 0.1, 0.034, { c: "#c93a33", ink: "none" });
      });
      for (const s of [1, -1]) {
        b.at(s * 0.47, 0.3, 2.12, s * 0.42, () => b.box(0.38, 0.16, 0.05, 0, -0.08, 0, { c: DARK2, ink: "thin" }));
        for (let i = 0; i < 4; i++) {
          const z = 2.05 - i * 0.075, p = k.at(z, 0.6, s);
          b.at(p[0], p[1] - 0.02, p[2] + 0.03, s * (0.45 + i * 0.07), () => b.rbox(0.085, 0.055, 0.06, 0, 0, 0, 0.015, { c: LAMP, ink: "none", glow: 0.7 }));
        }
      }
      face(b, 1.52, 0.035, 0, 0.74, -2.215, TAIL, { glow: 0.75, ink: "none" });
      face(b, 1.3, 0.28, 0, 0.4, -2.21, DARK2);
      k.pipes([-0.13, 0, 0.13], 0.48, -2.22, 0.055);
      k.mirror(0.78, 0.92, 0.84, "#1d2a4e");
      for (const x of [-0.16, 0.16]) b.rbox(0.12, 0.09, 0.55, x, 1.02, -1.02, 0.04, { c: "#1d2a4e", ink: "hull", fx: FX.GLOSS });
      k.wing(-2.02, 1.03, 0.78, 0.24, 0.86, "#1d2a4e", 0, 0.5, 0.05);
      k.inside(this.seat, this.back);
    }
  },
  {
    id: "jesko",
    name: "Koenigsegg Jesko",
    line: "Twin-turbo V8  /  1600 hp",
    seat: { x: 0.36, y: 0.31, z: 0.02 },
    back: 0.7,
    drive: { top: 45, push: 13.5, grip: 16.5, brake: 23, slide: 0.25, gears: 9 },
    voice: { ...V8, red: 566, whine: 0.7 },
    shape: {
      z0: -2.12,
      z1: 2.42,
      tuck: 0.93,
      w: [[-2.12, 0.82], [-1.8, 0.98], [-1.3, 1.03], [-0.4, 0.95], [0.6, 0.95], [1.42, 1.01], [2, 0.92], [2.3, 0.72], [2.42, 0.5]],
      mid: [[-2.12, 0.62], [-1.3, 0.68], [0, 0.52], [1.42, 0.58], [2.42, 0.32]],
      low: [[-2.12, 0.34], [-1.7, 0.15], [0, 0.12], [2, 0.1], [2.42, 0.12]],
      top: [[-2.12, 0.84], [-1.5, 0.95], [-0.8, 0.97], [1, 0.82], [1.45, 0.75], [2, 0.56], [2.42, 0.36]],
      square: [[-2.12, 3.2], [0, 2.8], [1.4, 2.6], [2.42, 2.8]],
      front: { z: 1.42, r: 0.345, w: 0.26, x: 0.85 },
      rear: { z: -1.28, r: 0.365, w: 0.34, x: 0.83 },
      cabin: { a: 1.24, f: 0.3, r: -0.32, c: -1.5, h: [[-1.5, 0.97], [-0.32, 1.22], [0.05, 1.26], [0.3, 1.235], [1.24, 0.81]], w: [[-1.5, 0.28], [-0.7, 0.62], [0.1, 0.75], [0.8, 0.72], [1.24, 0.5]], square: 2.6, side: 0.6, post: 0.03, back: "#3a3d47" }
    },
    paint: { body: "#e9ecef", roof: "#e9ecef", post: BLACK2, seat: "#e8742c", dash: "#3a3640", rim: "#3b3a44", tone: (z, q) => q < 0.13 ? BLACK2 : z < -1.98 ? BLACK2 : void 0 },
    wheels: wheels("#e8742c", { spokes: 7, thin: 0.04, hub: BLACK2 }),
    draw(k) {
      const { b } = k;
      k.area([[-0.9, 0.3, 0.52], [-0.55, 0.22, 0.56], [-0.32, 0.3, 0.42]], DARK2);
      k.line([[1.02, 0.56], [0.98, 0.14], [-0.18, 0.14], [-0.3, 0.56]]);
      k.area([[2.2, 0.54, 0.64], [1.95, 0.47, 0.62], [1.72, 0.5, 0.56]], LAMP, lit);
      k.area([[1.62, 0.72, 0.96], [1.4, 0.7, 0.96], [1.2, 0.72, 0.96]], DARK2, {}, [1, -1]);
      for (const s of [1, -1]) k.area([[2.38, 0.985, 0.999], [1.3, 0.985, 0.999]], "#e8742c", { line: false }, [s]);
      b.box(1.72, 0.025, 0.3, 0, 0.085, 2.3, { c: BLACK2, bottom: true });
      for (const s of [1, -1]) {
        b.box(0.022, 0.15, 0.3, s * 0.85, 0.085, 2.3, { c: BLACK2 });
        b.at(s * 0.56, 0.19, 2.31, s * 0.42, () => b.box(0.32, 0.12, 0.05, 0, -0.03, 0, { c: DARK2, ink: "thin" }));
        b.at(s * 0.55, 0.7, -2.13, 0, () => {
          b.lathe([[0.06, 0], [0.055, 0.02], [0, 0.02]], 0, 0, 0, { c: TAIL, ink: "hull", glow: 0.55 }, 12);
        }, -H2);
        b.at(s * 0.73, 0.7, -2.1, 0, () => b.lathe([[0.06, 0], [0.055, 0.02], [0, 0.02]], 0, 0, 0, { c: TAIL, ink: "hull", glow: 0.55 }, 12), -H2);
      }
      face(b, 1.4, 0.24, 0, 0.4, -2.13, DARK2);
      for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) b.box(0.02, 0.22, 0.34, x, 0.14, -2.12, { c: BLACK2, ink: "thin" });
      k.pipes([-0.2, 0.2], 0.56, -2.13, 0.075);
      k.mirror(0.95, 0.9, 0.82, BLACK2);
      b.surface(6, 6, (u, v) => {
        const z = -1.42 + u * 0.9, x = (v - 0.5) * 0.72;
        return { p: [x, k.cab(z, 1)[1] + 0.012 - x * x * 0.22, z], n: [0, 0.95, -0.3], c: i6(u) };
      }, {});
      b.at(0, 1.33, -1.86, 0, () => {
        const w = (s) => [[0, 0, 0.1], [s * 0.45, 0.02, 0.04], [s * 0.86, -0.02, -0.12]];
        for (const s of [1, -1]) {
          b.loft([[[0, 0, 0.2], [0, 0.035, 0.05], [0, 0, -0.16]], ...w(s).slice(1).map((q) => [[q[0], q[1], q[2] + 0.15], [q[0], q[1] + 0.035, q[2]], [q[0], q[1], q[2] - 0.16]])], { c: BLACK2, ink: "hull" });
          b.box(0.022, 0.24, 0.36, s * 0.87, -0.17, -0.12, { c: "#e8742c", bottom: true });
          b.bar([[s * 0.3, 0.02, 0.04], [s * 0.34, 0.1, 0.14], [s * 0.36, -0.36, 0.3]], 0.018, { c: BLACK2, ink: "hull" }, 5);
        }
      }, 0.1);
      k.inside(this.seat, this.back);
    }
  },
  {
    id: "aventador",
    name: "Lamborghini Aventador",
    line: "V12  /  770 hp",
    seat: { x: 0.37, y: 0.3, z: 0.1 },
    back: 0.74,
    drive: { top: 41, push: 12.5, grip: 16, brake: 22, slide: 0.3, gears: 7 },
    voice: V12,
    shape: {
      z0: -2.3,
      z1: 2.38,
      tuck: 0.9,
      w: [[-2.3, 0.9], [-1.7, 1.02], [-1.25, 1.05], [-0.4, 0.97], [0.6, 0.96], [1.4, 1.02], [1.95, 0.97], [2.38, 0.74]],
      mid: [[-2.3, 0.62], [-1.25, 0.68], [0, 0.48], [1.4, 0.56], [2.38, 0.28]],
      low: [[-2.3, 0.36], [-1.7, 0.17], [0, 0.12], [2, 0.1], [2.38, 0.12]],
      top: [[-2.3, 0.88], [-1.5, 0.99], [-0.9, 0.99], [0.9, 0.8], [1.5, 0.7], [2.38, 0.34]],
      square: [[-2.3, 5.5], [0, 4.2], [1.4, 4.4], [2.38, 5.5]],
      front: { z: 1.42, r: 0.345, w: 0.27, x: 0.86 },
      rear: { z: -1.26, r: 0.37, w: 0.36, x: 0.84 },
      cabin: { a: 1.36, f: 0.28, r: -0.24, c: -1.42, h: [[-1.42, 0.99], [-0.24, 1.17], [0.05, 1.195], [0.28, 1.175], [1.36, 0.72]], w: [[-1.42, 0.4], [-0.6, 0.68], [0.1, 0.75], [0.8, 0.72], [1.36, 0.6]], square: 3.4, side: 0.58, post: 0.045, back: "#2c2a33" }
    },
    paint: { body: "#f0b429", post: "#f0b429", seat: "#35323c", dash: "#2f2c36", rim: "#4b4954", tone: (_z, q) => q < 0.1 ? BLACK2 : void 0 },
    wheels: wheels("#5b5964", { spokes: 5, thin: 0.1 }),
    draw(k) {
      const { b } = k;
      k.line([[2.3, 0.72], [1.4, 0.7], [0.4, 0.6], [-0.5, 0.58], [-2.25, 0.7]]);
      k.line([[1.6, 0.26], [0.8, 0.17], [-0.2, 0.24], [-0.75, 0.4]]);
      k.area([[-1, 0.38, 0.52], [-0.72, 0.2, 0.54], [-0.34, 0.3, 0.34]], DARK2);
      k.line([[1.1, 0.56], [1.02, 0.14], [-0.05, 0.14], [-0.32, 0.34], [-0.22, 0.58]]);
      k.line([[2.3, 0.97], [1.36, 0.9]]);
      k.area([[2.25, 0.58, 0.66], [2, 0.5, 0.66], [1.72, 0.56, 0.6]], DARK2);
      for (const s of [1, -1]) {
        const p = (z, q) => {
          const o = k.at(z, q, s);
          return [o[0], o[1] + 0.012, o[2] + 6e-3];
        };
        for (const [u, v] of [[p(2.2, 0.61), p(2.02, 0.59)], [p(2.02, 0.59), p(1.84, 0.64)], [p(2.02, 0.59), p(1.88, 0.54)]]) b.bar([u, v], 0.015, { c: LAMP, glow: 0.9, ink: "none" }, 5);
        b.at(s * 0.55, 0.14, 2.31, s * 0.28, () => b.extrude([[-0.26, 0], [0.22, -0.02], [0.3, 0.14], [-0.16, 0.17]], 0.06, 0, 0, 0, { c: DARK2, ink: "thin" }));
        for (const o of [0, 0.16, 0.32]) b.at(s * (0.42 + o), 0.72, -2.315, 0, () => {
          b.box(0.13, 0.03, 0.02, 0, 0, 0, { c: TAIL, glow: 0.8, ink: "none" });
          b.at(-0.05, 0.015, 0, 0, () => b.box(0.03, 0.09, 0.02, 0, -0.045, 0, { c: TAIL, glow: 0.8, ink: "none" }), 0, 0.6);
        });
      }
      b.box(1.86, 0.025, 0.2, 0, 0.085, 2.32, { c: BLACK2, bottom: true });
      face(b, 1.62, 0.16, 0, 0.66, -2.305, DARK2);
      face(b, 1.5, 0.22, 0, 0.38, -2.305, DARK2);
      for (const x of [-0.45, -0.15, 0.15, 0.45]) b.box(0.022, 0.24, 0.3, x, 0.16, -2.28, { c: BLACK2, ink: "thin" });
      b.at(0, 0.52, -2.32, 0, () => b.extrude([[-0.2, -0.07], [0.2, -0.07], [0.25, 0], [0.2, 0.07], [-0.2, 0.07], [-0.25, 0]], 0.05, 0, 0, 0, { c: STEEL }));
      face(b, 0.34, 0.06, 0, 0.49, -2.35, DARK2, { ink: "none" });
      for (let i = 0; i < 4; i++) {
        const z = -1.36 + i * 0.27, y = k.cab(z, 1)[1];
        b.at(0, y + 0.012, z, 0, () => b.extrude([[-0.34, 0], [0.34, 0], [0.22, 0.1], [-0.22, 0.1]].map(([x, e]) => [x, e * 1]), 0.03, 0, 0, 0, { c: BLACK2 }), -1);
      }
      k.mirror(1, 0.84, 0.84);
      k.wing(-2.16, 1.06, 0.86, 0.22, 0.9, BLACK2, 0, 0.46, 0.1);
      k.inside(this.seat, this.back);
    }
  },
  {
    id: "f40",
    name: "Ferrari F40",
    line: "Twin-turbo V8  /  478 hp",
    seat: { x: 0.36, y: 0.3, z: 0.04 },
    back: 0.72,
    drive: { top: 39, push: 11.5, grip: 14.5, brake: 19, slide: 0.55, gears: 5 },
    voice: { idle: 60, red: 517, deep: 0.82, rough: 1, whine: 0.55 },
    shape: {
      z0: -2.02,
      z1: 2.32,
      tuck: 0.96,
      w: [[-2.02, 0.97], [-1.3, 0.99], [-0.3, 0.93], [0.6, 0.92], [1.3, 0.95], [1.95, 0.9], [2.2, 0.78], [2.32, 0.62]],
      mid: [[-2.02, 0.6], [-1.3, 0.62], [0, 0.52], [1.3, 0.55], [2.32, 0.3]],
      low: [[-2.02, 0.28], [-1.6, 0.16], [0, 0.13], [2, 0.12], [2.32, 0.15]],
      top: [[-2.02, 0.92], [-1.4, 0.95], [-0.6, 0.93], [0.95, 0.8], [1.4, 0.72], [2, 0.53], [2.32, 0.38]],
      square: [[-2.02, 6], [-1, 4.6], [1.4, 4], [2.32, 4.5]],
      front: { z: 1.24, r: 0.325, w: 0.25, x: 0.81 },
      rear: { z: -1.22, r: 0.345, w: 0.34, x: 0.8 },
      cabin: { a: 1.12, f: 0.3, r: -0.3, c: -1.52, h: [[-1.52, 0.95], [-0.3, 1.18], [0.05, 1.2], [0.3, 1.18], [1.12, 0.77]], w: [[-1.52, 0.6], [-0.5, 0.68], [0.1, 0.72], [0.7, 0.7], [1.12, 0.6]], square: 3.6, side: 0.58, post: 0.055, back: "#d23a2e" }
    },
    paint: { body: "#d23a2e", seat: "#c2352b", dash: "#4a4650", rim: "#d8d4c8" },
    wheels: wheels("#dcd8cc", { spokes: 5, thin: 0.085, hub: "#d8b04a" }),
    draw(k) {
      const { b } = k;
      k.area([[2.2, 0.275, 0.315], [0, 0.275, 0.315], [-1.95, 0.275, 0.315]], BLACK2, { line: false });
      k.line([[1, 0.58], [0.95, 0.12], [-0.2, 0.12], [-0.26, 0.58]]);
      k.area([[-0.86, 0.42, 0.55], [-0.66, 0.39, 0.56], [-0.42, 0.47, 0.49]], DARK2);
      k.area([[0.98, 0.2, 0.28], [0.72, 0.17, 0.24], [0.5, 0.2, 0.22]], DARK2);
      k.area([[1.72, 0.73, 0.8], [1.55, 0.72, 0.84], [1.36, 0.77, 0.79]], DARK2);
      for (const s of [1, -1]) {
        k.area([[1.98, 0.53, 0.7], [1.62, 0.53, 0.7]], "#c5342a", {}, [s]);
        k.area([[2.14, 0.48, 0.66], [2.02, 0.47, 0.66]], LAMP, { glow: 0.55 }, [s]);
        b.at(s * 0.6, 0.2, 2.26, s * 0.34, () => b.box(0.22, 0.09, 0.04, 0, -0.02, 0, { c: DARK2, ink: "thin" }));
        for (const o of [0.42, 0.66]) b.at(s * o, 0.66, -2.03, 0, () => {
          b.lathe([[0.088, 0], [0.08, 0.02], [0, 0.02]], 0, 0, 0, { c: TAIL, glow: 0.45, ink: "hull" }, 14);
          b.lathe([[0.045, 0.022], [0, 0.022]], 0, 0, 0, { c: "#ff8a70", glow: 0.4, ink: "none" }, 10);
        }, -H2);
      }
      face(b, 0.6, 0.1, 0, 0.19, 2.325, DARK2);
      face(b, 1.76, 0.2, 0, 0.32, -2.03, DARK2);
      k.pipes([-0.14, 0, 0.14], 0.4, -2.04, 0.05);
      b.box(1.9, 0.1, 0.06, 0, 0.74, -2.02, { c: "#c5342a", ink: "thin" });
      for (let i = 0; i < 7; i++) {
        const z = -1.34 + i * 0.14, y = k.cab(z, 1)[1];
        b.at(0, y + 0.01, z, 0, () => b.box(0.92, 0.012, 0.045, 0, 0, 0, { c: DARK2, ink: "none" }), 0.16);
      }
      b.at(0, 1.27, -1.88, 0, () => {
        b.rbox(1.86, 0.04, 0.4, 0, 0, 0, 0.018, { c: "#d23a2e", ink: "hull", fx: FX.GLOSS, bottom: true });
        for (const s of [1, -1]) b.extrude([[-0.24, 0], [0.2, 0], [0.34, -0.42], [-0.18, -0.42]].map(([z, y]) => [z, y]), 0, 0, 0, 0, { c: "#d23a2e", ink: "none" }), b.at(s * 0.93, 0, 0, -H2, () => b.extrude([[-0.2, 0.04], [-0.2, -0.44], [0.46, -0.38], [0.2, 0.04]], 0.035, 0, 0, 0, { c: "#d23a2e", fx: FX.GLOSS }));
      });
      k.mirror(0.8, 0.9, 0.78);
      k.inside(this.seat, this.back);
    }
  },
  {
    id: "p1",
    name: "McLaren P1",
    line: "Hybrid V8  /  916 hp",
    seat: { x: 0.35, y: 0.31, z: 0.06 },
    back: 0.7,
    drive: { top: 42, push: 13, grip: 17, brake: 24, slide: 0.2, gears: 7 },
    voice: { ...V8, red: 560, deep: 0.8, whine: 0.8 },
    shape: {
      z0: -2.18,
      z1: 2.3,
      tuck: 0.9,
      w: [[-2.18, 0.8], [-1.8, 0.96], [-1.3, 1.02], [-0.4, 0.92], [0.5, 0.93], [1.38, 1], [1.95, 0.92], [2.2, 0.72], [2.3, 0.52]],
      mid: [[-2.18, 0.68], [-1.3, 0.7], [0, 0.5], [1.38, 0.6], [2.3, 0.34]],
      low: [[-2.18, 0.4], [-1.7, 0.16], [0, 0.12], [1.9, 0.11], [2.3, 0.14]],
      top: [[-2.18, 0.86], [-1.5, 0.93], [-0.8, 0.97], [1, 0.82], [1.45, 0.75], [2, 0.58], [2.3, 0.42]],
      square: [[-2.18, 2.7], [0, 2.5], [1.4, 2.3], [2.3, 2.5]],
      front: { z: 1.38, r: 0.34, w: 0.26, x: 0.84 },
      rear: { z: -1.27, r: 0.36, w: 0.34, x: 0.82 },
      cabin: { a: 1.26, f: 0.28, r: -0.2, c: -1.66, h: [[-1.66, 0.94], [-0.9, 1.1], [-0.2, 1.23], [0.05, 1.25], [0.28, 1.23], [1.26, 0.8]], w: [[-1.66, 0.16], [-0.9, 0.46], [-0.1, 0.72], [0.7, 0.72], [1.26, 0.5]], square: 2.4, side: 0.6, post: 0.035, back: "#2b2933" }
    },
    paint: { body: "#f47b20", roof: "#2b2933", post: "#2b2933", seat: "#2f2c36", dash: "#34313b", rim: "#4b4954", tone: (z, q) => q < 0.17 - 0.04 * z || z < -2 && q < 0.75 ? "#2b2933" : void 0 },
    wheels: wheels("#3f3d47", { spokes: 10, thin: 0.03, hub: "#f47b20" }),
    draw(k) {
      const { b } = k;
      k.area([[0.55, 0.22, 0.3], [0.05, 0.24, 0.44], [-0.45, 0.26, 0.54], [-0.78, 0.36, 0.48]], "#2b2933");
      k.line([[1.08, 0.54], [0.98, 0.22], [0.02, 0.2], [-0.28, 0.42], [-0.12, 0.6]]);
      k.area([[2.14, 0.52, 0.6], [1.9, 0.46, 0.62], [1.62, 0.5, 0.66], [1.46, 0.6, 0.64]], DARK2);
      for (const s of [1, -1]) {
        b.bar([k.at(2.1, 0.56, s), k.at(1.9, 0.52, s), k.at(1.66, 0.55, s), k.at(1.5, 0.62, s)].map((p) => [p[0], p[1] + 0.014, p[2] + 8e-3]), 0.016, { c: LAMP, glow: 0.9, ink: "none" }, 5);
        b.bar([[s * 0.8, 0.55, -2.06], [s * 0.84, 0.74, -2.1], [s * 0.56, 0.84, -2.17], [0, 0.85, -2.2]], 0.018, { c: TAIL, glow: 0.85, ink: "none" }, 5);
        b.at(s * 0.52, 0.24, 2.17, s * 0.52, () => b.rbox(0.36, 0.19, 0.06, 0, -0.09, 0, 0.05, { c: DARK2, ink: "hull" }));
      }
      k.area([[1.62, 0.74, 0.92], [1.42, 0.7, 0.9], [1.26, 0.74, 0.82]], DARK2);
      face(b, 1.3, 0.26, 0, 0.46, -2.16, DARK2);
      k.pipes([0], 0.62, -2.19, 0.1);
      for (const x of [-0.42, -0.14, 0.14, 0.42]) b.box(0.02, 0.24, 0.36, x, 0.16, -2.08, { c: DARK2, ink: "thin" });
      b.at(0, k.cab(-0.5, 1)[1] - 0.01, -0.52, 0, () => b.loft([[[-0.13, 0, 0.16], [0.13, 0, 0.16], [0.1, 0.1, 0.16], [-0.1, 0.1, 0.16]], [[-0.09, 0, -0.5], [0.09, 0, -0.5], [0.05, 0.03, -0.5], [-0.05, 0.03, -0.5]]], { c: "#2b2933", ink: "hull" }), 0.16);
      k.mirror(0.98, 0.88, 0.8, "#2b2933");
      k.wing(-2, 1.14, 0.82, 0.26, 0.88, "#f47b20", 0.08, 0.4, 0.1);
      k.inside(this.seat, this.back);
    }
  },
  {
    id: "911",
    name: "Porsche 911 GT3",
    line: "Flat six  /  510 hp",
    seat: { x: 0.35, y: 0.36, z: -0.08 },
    back: 0.6,
    drive: { top: 38, push: 11, grip: 17, brake: 23, slide: 0.35, gears: 7 },
    voice: { idle: 50, red: 450, deep: 0.95, rough: 1, whine: 0 },
    shape: {
      z0: -2.2,
      z1: 2.2,
      tuck: 0.95,
      w: [[-2.2, 0.72], [-2, 0.87], [-1.3, 0.96], [-0.4, 0.88], [0.5, 0.87], [1.3, 0.92], [1.9, 0.82], [2.12, 0.66], [2.2, 0.5]],
      mid: [[-2.2, 0.62], [-1.3, 0.64], [0, 0.56], [1.3, 0.6], [2.2, 0.44]],
      low: [[-2.2, 0.34], [-1.8, 0.2], [0, 0.16], [1.8, 0.15], [2.2, 0.2]],
      top: [[-2.2, 0.78], [-1.8, 0.92], [-1.2, 1], [-0.4, 0.98], [0.85, 0.93], [1.4, 0.86], [1.9, 0.72], [2.2, 0.55]],
      square: [[-2.2, 2.5], [0, 3], [1.3, 2.5], [2.2, 2.5]],
      front: { z: 1.24, r: 0.335, w: 0.24, x: 0.79 },
      rear: { z: -1.22, r: 0.35, w: 0.31, x: 0.79 },
      cabin: { a: 0.9, f: 0.2, r: -0.46, c: -1.62, h: [[-1.62, 0.97], [-1.1, 1.14], [-0.46, 1.29], [-0.1, 1.325], [0.2, 1.3], [0.9, 0.93]], w: [[-1.62, 0.5], [-0.9, 0.66], [0, 0.72], [0.5, 0.7], [0.9, 0.56]], square: 2.7, side: 0.66, post: 0.055, b: -0.42, back: "glass" }
    },
    paint: { body: "#2fb3bd", seat: "#3a3742", dash: "#34313b", rim: "#e9ecef" },
    wheels: wheels("#e9ecef", { spokes: 10, thin: 0.035, hub: BLACK2 }),
    draw(k) {
      const { b } = k;
      k.line([[0.78, 0.62], [0.74, 0.14], [-0.42, 0.14], [-0.56, 0.62]]);
      k.line([[2.12, 0.78], [1.6, 0.72], [0.92, 0.72]]);
      k.area([[0.7, 0.1, 0.15], [-0.62, 0.1, 0.15]], BLACK2, { line: false });
      for (const s of [1, -1]) {
        const p = k.at(1.8, 0.6, s);
        b.at(p[0] - s * 0.02, p[1] - 0.01, p[2] + 0.02, s * 0.16, () => {
          b.lathe([[0.135, -0.06], [0.135, 0.02], [0.115, 0.045]], 0, 0, 0, { c: "#2fb3bd", fx: FX.GLOSS, ink: "hull" }, 18);
          b.lathe([[0.118, 0.035], [0.09, 0.06], [0, 0.075]], 0, 0, 0, { c: LAMP, glow: 0.5, ink: "none" }, 16);
          b.lathe([[0.045, 0.075], [0, 0.082]], 0, 0, 0, { c: "#ffffff", glow: 0.9, ink: "none" }, 10);
        }, H2 - 0.42);
        b.at(s * 0.52, 0.3, 2.13, s * 0.4, () => b.rbox(0.32, 0.13, 0.05, 0, -0.06, 0, 0.03, { c: DARK2, ink: "hull" }));
      }
      face(b, 0.56, 0.12, 0, 0.22, 2.205, DARK2);
      face(b, 1.36, 0.045, 0, 0.7, -2.21, TAIL, { glow: 0.75, ink: "none" });
      face(b, 1.2, 0.16, 0, 0.3, -2.19, DARK2);
      k.pipes([-0.09, 0.09], 0.36, -2.2, 0.06);
      for (const x of [-0.16, 0.16]) k.area([[1.9, 0.93, 0.97], [1.62, 0.93, 0.97]], DARK2, {}, [Math.sign(x)]);
      for (let i = 0; i < 5; i++) {
        const z = -1.72 - i * 0.055;
        b.at(0, k.top(z) + 0.01, z, 0, () => b.box(0.62, 0.012, 0.026, 0, 0, 0, { c: DARK2, ink: "none" }), 0.3);
      }
      k.mirror(0.62, 1, 0.8);
      k.wing(-2, 1.27, 0.8, 0.27, 0.9, "#2fb3bd", 0.14, 0.5, 0.12);
      k.inside(this.seat, this.back);
    }
  },
  {
    id: "gtr",
    name: "Nissan Skyline GT-R",
    line: "Twin-turbo six  /  R34",
    seat: { x: -0.36, y: 0.43, z: -0.12 },
    back: 0.6,
    drive: { top: 36, push: 10.5, grip: 16, brake: 20, slide: 0.5, gears: 6 },
    voice: { idle: 48, red: 400, deep: 0.88, rough: 0.9, whine: 0.65 },
    shape: {
      z0: -2.28,
      z1: 2.26,
      tuck: 0.97,
      w: [[-2.28, 0.84], [-1.3, 0.92], [-0.4, 0.88], [0.5, 0.88], [1.35, 0.92], [2, 0.87], [2.26, 0.76]],
      mid: [[-2.28, 0.66], [-1.3, 0.66], [0, 0.6], [1.35, 0.62], [2.26, 0.48]],
      low: [[-2.28, 0.32], [-1.8, 0.22], [0, 0.18], [1.9, 0.16], [2.26, 0.17]],
      top: [[-2.28, 0.97], [-1.4, 1], [-0.4, 0.98], [0.8, 0.94], [1.5, 0.9], [2.1, 0.82], [2.26, 0.74]],
      square: [[-2.28, 6.5], [0, 5.5], [1.4, 5.5], [2.26, 6.5]],
      front: { z: 1.36, r: 0.335, w: 0.25, x: 0.78 },
      rear: { z: -1.32, r: 0.335, w: 0.26, x: 0.78 },
      cabin: { a: 0.8, f: 0.1, r: -0.72, c: -1.42, h: [[-1.42, 0.99], [-0.72, 1.34], [-0.3, 1.385], [0.1, 1.365], [0.8, 0.95]], w: [[-1.42, 0.66], [-0.6, 0.72], [0, 0.73], [0.8, 0.7]], square: 4.2, side: 0.6, post: 0.055, b: -0.46, back: "glass" }
    },
    paint: { body: "#2f62c4", seat: "#3d3a46", dash: "#34313b", rim: "#d5d9df" },
    wheels: wheels("#d5d9df", { spokes: 6, thin: 0.075 }),
    draw(k) {
      const { b } = k;
      k.line([[2.2, 0.5], [1.4, 0.46], [0, 0.45], [-2.2, 0.47]]);
      k.line([[0.72, 0.58], [0.7, 0.13], [-0.5, 0.13], [-0.58, 0.58]]);
      k.line([[2.2, 0.82], [1.5, 0.76], [0.84, 0.76]]);
      k.area([[2, 0.1, 0.16], [-2.1, 0.1, 0.16]], "#27529f", { line: false });
      for (const s of [1, -1]) {
        b.at(s * 0.62, 0.62, 2.24, s * 0.22, () => {
          b.extrude([[-0.18, -0.05], [0.2, -0.07], [0.2, 0.08], [-0.18, 0.07]].map(([x, y]) => [x * s, y]).sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0])), 0.05, 0, 0, 0, { c: DARK2 });
          for (const x of [-0.08, 0.1]) b.at(s * x, 0, 0.02, 0, () => b.lathe([[0.055, 0], [0.03, 0.02], [0, 0.022]], 0, 0, 0, { c: LAMP, glow: 0.7, ink: "none" }, 12), H2);
        });
        for (const [x, r] of [[0.64, 0.095], [0.41, 0.075]]) b.at(s * x, 0.72, -2.285, 0, () => {
          b.lathe([[r, 0], [r * 0.92, 0.02], [0, 0.02]], 0, 0, 0, { c: TAIL, glow: 0.5, ink: "hull" }, 16);
          b.lathe([[r * 0.5, 0.024], [0, 0.024]], 0, 0, 0, { c: "#ff9a7c", glow: 0.5, ink: "none" }, 10);
        }, -H2);
      }
      face(b, 0.62, 0.1, 0, 0.6, 2.262, DARK2);
      face(b, 1.16, 0.2, 0, 0.24, 2.265, DARK2);
      for (let i = 0; i < 3; i++) b.box(1.1, 0.012, 0.02, 0, 0.28 + i * 0.05, 2.285, { c: "#8d929c", ink: "none" });
      b.box(1.62, 0.03, 0.16, 0, 0.14, 2.22, { c: BLACK2, bottom: true });
      face(b, 0.4, 0.12, 0, 0.5, -2.29, "#f6e7bf");
      face(b, 1.4, 0.1, 0, 0.26, -2.29, DARK2);
      k.pipes([-0.52], 0.3, -2.28, 0.075);
      for (const x of [-0.36, 0.36]) {
        const z = 1.55;
        b.at(x, k.top(z) + 8e-3, z, 0, () => b.box(0.26, 0.012, 0.12, 0, 0, 0, { c: DARK2, ink: "thin" }), 0.1);
      }
      k.mirror(0.58, 1.02, 0.84);
      k.wing(-2.08, 1.34, 0.82, 0.26, 0.98, "#2f62c4", 0.12, 0.72, 0.08);
      k.inside(this.seat, this.back);
    }
  },
  {
    id: "mustang",
    name: "Ford Mustang 1967",
    line: "V8 fastback  /  320 hp",
    seat: { x: 0.34, y: 0.44, z: -0.26 },
    back: 0.74,
    drive: { top: 33, push: 9, grip: 12.5, brake: 15, slide: 0.8, gears: 4 },
    voice: { idle: 40, red: 390, deep: 0.62, rough: 2, whine: 0 },
    shape: {
      z0: -2.3,
      z1: 2.32,
      tuck: 0.95,
      w: [[-2.3, 0.8], [-1.4, 0.89], [-0.4, 0.88], [0.6, 0.87], [1.5, 0.89], [2.1, 0.84], [2.32, 0.78]],
      mid: [[-2.3, 0.7], [-1.3, 0.66], [0, 0.58], [1.4, 0.64], [2.32, 0.62]],
      low: [[-2.3, 0.4], [-1.7, 0.27], [0, 0.22], [1.8, 0.24], [2.32, 0.3]],
      top: [[-2.3, 0.97], [-1.5, 1], [-0.4, 0.97], [0.7, 0.96], [1.6, 0.94], [2.32, 0.86]],
      square: [[-2.3, 5], [0, 4.4], [1.5, 4.4], [2.32, 5]],
      front: { z: 1.42, r: 0.335, w: 0.22, x: 0.77 },
      rear: { z: -1.3, r: 0.34, w: 0.25, x: 0.77 },
      cabin: { a: 0.62, f: 0.02, r: -0.6, c: -2, h: [[-2, 0.985], [-1.4, 1.12], [-0.6, 1.33], [-0.25, 1.35], [0.02, 1.33], [0.62, 0.97]], w: [[-2, 0.56], [-1.2, 0.66], [0, 0.71], [0.62, 0.66]], square: 3.6, side: 0.62, post: 0.06, b: -0.62, back: "glass" }
    },
    paint: { body: "#f2ede0", seat: "#3a3742", dash: "#7a2f2a", rim: "#c9ced6" },
    wheels: wheels("#c9ced6", { spokes: 5, thin: 0.1, hub: STEEL }),
    draw(k) {
      const { b } = k;
      for (const s of [1, -1]) {
        k.area([[2.28, 0.865, 0.955], [0.66, 0.865, 0.955]], "#2f5fa8", { line: false }, [s]);
        k.area([[-2.02, 0.865, 0.955], [-2.28, 0.865, 0.955]], "#2f5fa8", { line: false }, [s]);
        const R = Array.from({ length: 18 }, (_, i) => -1.98 + i * 1.98 / 17);
        b.surface(17, 1, (u, v) => {
          const z = R[Math.round(u * 17)], p = k.cab(z, v ? 0.9 : 0.77, s);
          return { p: [p[0], p[1] + 8e-3, z], n: [0, 1, 0], c: "#2f5fa8" };
        }, { fx: FX.GLOSS });
      }
      k.area([[1.05, 0.11, 0.19], [-0.92, 0.11, 0.19]], "#2f5fa8", { line: false });
      k.line([[0.52, 0.58], [0.5, 0.13], [-0.62, 0.13], [-0.7, 0.58]]);
      k.line([[2.2, 0.5], [0.3, 0.46], [-0.75, 0.4]]);
      k.area([[-0.88, 0.28, 0.36], [-0.76, 0.26, 0.42], [-0.64, 0.32, 0.36]], DARK2);
      face(b, 1.3, 0.28, 0, 0.54, 2.33, DARK2);
      for (const s of [1, -1]) {
        b.at(s * 0.68, 0.69, 2.33, 0, () => {
          b.lathe([[0.115, 0], [0.11, 0.03], [0.09, 0.03]], 0, 0, 0, { c: STEEL, ink: "hull" }, 16);
          b.lathe([[0.092, 0.024], [0.05, 0.045], [0, 0.05]], 0, 0, 0, { c: LAMP, glow: 0.55, ink: "none" }, 14);
        }, H2);
        b.at(s * 0.3, 0.68, 2.345, 0, () => b.lathe([[0.075, 0], [0.04, 0.03], [0, 0.034]], 0, 0, 0, { c: LAMP, glow: 0.45, ink: "hull" }, 14), H2);
        for (const o of [0, 0.085, 0.17]) face(b, 0.06, 0.2, s * (0.5 + o), 0.66, -2.31, TAIL, { glow: 0.5 });
      }
      b.at(0, 0.68, 2.355, 0, () => b.extrude([[-0.09, -0.01], [-0.03, -0.03], [0.06, -0.03], [0.1, 0.02], [0.05, 0.035], [-0.05, 0.03]], 0.015, 0, 0, 0, { c: STEEL, ink: "none" }));
      b.rbox(1.74, 0.085, 0.12, 0, 0.42, 2.34, 0.03, { c: STEEL, ink: "hull" });
      b.rbox(1.72, 0.085, 0.12, 0, 0.46, -2.33, 0.03, { c: STEEL, ink: "hull" });
      face(b, 0.4, 0.11, 0, 0.54, -2.31, "#f6e7bf");
      k.pipes([-0.45, 0.45], 0.3, -2.3, 0.045);
      b.at(0, 0.945, 1.3, 0, () => b.loft([[[-0.24, 0, 0.34], [0.24, 0, 0.34], [0.21, 0.05, 0.34], [-0.21, 0.05, 0.34]], [[-0.24, 0, -0.3], [0.24, 0, -0.3], [0.2, 0.02, -0.3], [-0.2, 0.02, -0.3]]], { c: "#2f5fa8", ink: "hull", fx: FX.GLOSS }, DARK2), -0.02);
      k.mirror(0.4, 1.02, 0.82, STEEL);
      b.at(0, 0.99, -2.22, 0, () => b.rbox(1.56, 0.06, 0.16, 0, 0, 0, 0.025, { c: "#f2ede0", ink: "hull", fx: FX.GLOSS }), 0.25);
      k.inside(this.seat, this.back);
    }
  },
  {
    id: "formula",
    name: "Formula Racer",
    line: "Hybrid V6  /  1000 hp",
    open: true,
    seat: { x: 0, y: 0.2, z: -0.1 },
    back: 0.72,
    hands: { y: 0.39, z: 0.36 },
    drive: { top: 47, push: 16.5, grip: 23, brake: 32, slide: 0.1, gears: 8 },
    voice: { idle: 110, red: 640, deep: 1, rough: 0.7, whine: 0.9 },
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
      b.rbox(0.18, 0.15, 0.06, 0, 0.82, -0.45, 0.05, { c: DARK2, ink: "none" });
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
        b.rbox(0.18, 0.08, 0.06, q * 0.6, 0.7, 0.48, 0.025, { c: "#ef6a2c", ink: "hull" });
      }
      for (const [y, d, z, t] of [[0.98, 0.3, -2.02, 0.2], [1.05, 0.18, -2.18, 0.5]]) b.at(0, y, z, 0, () => b.rbox(1.04, 0.03, d, 0, 0, 0, 0.012, { c: "#ef6a2c", ink: "hull", bottom: true }), t);
      k.pipes([0], 0.5, -2, 0.06);
      b.box(0.1, 0.16, 0.03, 0, 0.24, -2.02, { c: TAIL, glow: 0.8, ink: "thin" });
      for (const q of [1, -1]) k.area([[2.4, 0.93, 0.999], [0.8, 0.93, 0.999]], "#fbf3e4", { line: false }, [q]);
      k.inside(this.seat, this.back, true);
    }
  },
  {
    id: "fiat",
    name: "Fiat 500",
    line: "Two cylinders  /  18 hp",
    seat: { x: 0.29, y: 0.5, z: -0.16 },
    back: 0.68,
    drive: { top: 21, push: 5.5, grip: 11, brake: 12, slide: 0.15, gears: 4 },
    voice: { idle: 17, red: 95, deep: 1.25, rough: 2.2, whine: 0 },
    shape: {
      z0: -1.5,
      z1: 1.52,
      tuck: 0.93,
      w: [[-1.5, 0.46], [-1.3, 0.6], [-0.8, 0.7], [0, 0.7], [0.8, 0.69], [1.25, 0.6], [1.45, 0.46], [1.52, 0.34]],
      mid: [[-1.5, 0.62], [0, 0.62], [1.52, 0.6]],
      low: [[-1.5, 0.32], [-1.1, 0.25], [0, 0.23], [1.1, 0.24], [1.52, 0.32]],
      top: [[-1.5, 0.8], [-1.25, 0.98], [-0.7, 1.02], [0.5, 0.98], [1, 0.93], [1.35, 0.82], [1.52, 0.68]],
      square: [[-1.5, 2.5], [0, 3.2], [0.8, 2.7], [1.52, 2.4]],
      front: { z: 0.93, r: 0.275, w: 0.15, x: 0.6 },
      rear: { z: -0.93, r: 0.275, w: 0.15, x: 0.61 },
      cabin: { a: 0.62, f: 0.28, r: -0.78, c: -1.22, h: [[-1.22, 1], [-0.78, 1.37], [-0.3, 1.47], [0.1, 1.46], [0.28, 1.42], [0.62, 0.98]], w: [[-1.22, 0.52], [-0.7, 0.6], [0, 0.61], [0.62, 0.55]], square: 3.4, side: 0.6, post: 0.06, b: -0.44, back: "glass" }
    },
    paint: { body: "#f3d36b", roof: "#e9ddc4", post: "#f3d36b", seat: "#c4523f", dash: "#f3d36b", rim: "#f3ead4" },
    wheels: wheels("#f3ead4", { spokes: 3, thin: 0.12, hub: STEEL }),
    draw(k) {
      const { b } = k;
      k.trim([[1.3, 0.42], [0.6, 0.43], [-0.6, 0.43], [-1.36, 0.42]], 0.012, STEEL);
      k.line([[0.54, 0.6], [0.52, 0.12], [-0.44, 0.12], [-0.48, 0.6]]);
      k.line([[1.42, 0.74], [1.1, 0.66], [0.62, 0.66]]);
      for (const s of [1, -1]) {
        b.at(s * 0.44, 0.72, 1.36, s * 0.12, () => {
          b.lathe([[0.115, -0.1], [0.115, 0.02], [0.095, 0.03]], 0, 0, 0, { c: STEEL, ink: "hull" }, 16);
          b.lathe([[0.096, 0.025], [0.06, 0.05], [0, 0.06]], 0, 0, 0, { c: LAMP, glow: 0.5, ink: "none" }, 14);
        }, H2 - 0.1);
        b.ball(0.035, 0.03, 0.02, s * 0.44, 0.53, 1.46, { c: "#ff9a3c", glow: 0.4, ink: "hull" }, 0, 6);
        b.rbox(0.06, 0.13, 0.04, s * 0.46, 0.58, -1.42, 0.02, { c: TAIL, glow: 0.45, ink: "hull" });
      }
      b.bar([[-0.6, 0.36, 1.42], [-0.35, 0.36, 1.56], [0.35, 0.36, 1.56], [0.6, 0.36, 1.42]], 0.035, { c: STEEL, ink: "hull" }, 7);
      b.bar([[-0.6, 0.38, -1.38], [-0.35, 0.38, -1.55], [0.35, 0.38, -1.55], [0.6, 0.38, -1.38]], 0.035, { c: STEEL, ink: "hull" }, 7);
      b.box(0.34, 0.025, 0.02, 0, 0.66, 1.535, { c: STEEL, ink: "thin" });
      b.box(0.1, 0.06, 0.02, 0, 0.64, 1.54, { c: "#c93a33", ink: "thin" });
      face(b, 0.32, 0.1, 0, 0.48, -1.51, "#f6e7bf");
      for (let i = 0; i < 4; i++) face(b, 0.42, 0.012, 0, 0.66 + i * 0.028, -1.505, DARK2, { ink: "none" });
      k.pipes([-0.3], 0.26, -1.46, 0.022);
      k.mirror(0.42, 1.02, 0.62, STEEL);
      for (const s of [1, -1]) b.bar([[s * 0.42, 1.5, -0.72], [s * 0.42, 1.535, 0.02]], 0.014, { c: STEEL, ink: "hull" }, 5);
      for (let i = 0; i < 4; i++) b.bar([[-0.42, 1.52, -0.7 + i * 0.23], [0.42, 1.52, -0.7 + i * 0.23]], 0.012, { c: STEEL, ink: "none" }, 5);
      b.rbox(0.46, 0.17, 0.34, -0.1, 1.53, -0.4, 0.03, { c: "#a35a34", ink: "hull" });
      for (const x of [-0.24, 0.04]) b.box(0.04, 0.175, 0.345, x, 1.53, -0.4, { c: "#6b3a20", ink: "none" });
      b.rbox(0.26, 0.12, 0.26, 0.26, 1.53, -0.44, 0.03, { c: "#3f8f8c", ink: "hull" });
      k.inside(this.seat, this.back);
    }
  },
  {
    id: "gwagon",
    name: "Mercedes G-Class",
    line: "V8 biturbo  /  585 hp",
    seat: { x: 0.37, y: 0.86, z: -0.06 },
    back: 0.35,
    drive: { top: 29, push: 8, grip: 10.5, brake: 15, slide: 0.3, gears: 6 },
    voice: { ...V8, red: 430, deep: 0.6, rough: 1.7 },
    shape: {
      z0: -2.12,
      z1: 2.1,
      tuck: 0.985,
      w: [[-2.12, 0.86], [-1.9, 0.89], [0, 0.89], [1.9, 0.88], [2.1, 0.85]],
      mid: [[-2.12, 0.84], [0, 0.84], [2.1, 0.84]],
      low: [[-2.12, 0.5], [-1.8, 0.44], [0, 0.4], [1.8, 0.44], [2.1, 0.5]],
      top: [[-2.12, 1.2], [0, 1.2], [0.9, 1.19], [2.1, 1.13]],
      square: [[-2.12, 11], [2.1, 11]],
      front: { z: 1.36, r: 0.405, w: 0.27, x: 0.8, gap: 0.075 },
      rear: { z: -1.34, r: 0.405, w: 0.27, x: 0.8, gap: 0.075 },
      cabin: { a: 0.84, f: 0.5, r: -1.98, c: -2.08, h: [[-2.08, 1.22], [-1.98, 1.95], [-1, 1.99], [0.3, 1.98], [0.5, 1.95], [0.84, 1.21]], w: [[-2.08, 0.84], [0.84, 0.82]], square: 9, side: 0.5, post: 0.05, b: -0.42, back: "#4f5c46" }
    },
    paint: { body: "#4f5c46", seat: "#8a5532", dash: "#34313b", rim: "#3a3843" },
    wheels: wheels("#4b4954", { spokes: 5, thin: 0.11, hub: STEEL }),
    draw(k) {
      const { b } = k;
      for (const s of [1, -1]) {
        b.box(0.05, 0.09, 2, s * 0.905, 0.74, 0, { c: BLACK2, ink: "thin", bottom: true });
        for (const w of [k.s.front, k.s.rear]) {
          const R = w.r + 0.1;
          b.bar(Array.from({ length: 9 }, (_, i) => {
            const a = Math.PI * i / 8;
            return [s * 0.92, w.r + Math.sin(a) * R, w.z - Math.cos(a) * R];
          }), 0.055, { c: BLACK2, ink: "hull" }, 6);
        }
        b.bar([[s * 0.97, 0.4, 0.78], [s * 0.97, 0.4, -0.72]], 0.045, { c: STEEL, ink: "hull" }, 7);
        b.box(0.02, 0.05, 0.16, s * 0.905, 1.02, -0.24, { c: BLACK2, ink: "thin" });
        b.box(0.02, 0.05, 0.16, s * 0.905, 1.02, -1.1, { c: BLACK2, ink: "thin" });
        for (const z of [0.72, -0.4, -1.25]) b.polyline([[s * 0.895, 0.52, z], [s * 0.895, 1.18, z]], false, true);
        b.bar([[s * 0.7, 1.985, -1.7], [s * 0.7, 2.03, -1.6], [s * 0.7, 2.03, 0.1], [s * 0.7, 1.985, 0.2]], 0.02, { c: BLACK2, ink: "hull" }, 5);
        b.at(s * 0.66, 0.92, 2.1, 0, () => {
          b.lathe([[0.135, -0.02], [0.135, 0.03], [0.115, 0.03]], 0, 0, 0, { c: BLACK2, ink: "hull" }, 18);
          b.lathe([[0.116, 0.02], [0.07, 0.05], [0, 0.055]], 0, 0, 0, { c: LAMP, glow: 0.6, ink: "none" }, 16);
        }, H2);
        b.rbox(0.12, 0.07, 0.2, s * 0.74, 1.17, 1.86, 0.025, { c: "#ff9a3c", glow: 0.35, ink: "hull" });
        face(b, 0.13, 0.26, s * 0.76, 0.66, -2.13, TAIL, { glow: 0.5 });
      }
      face(b, 0.82, 0.3, 0, 0.76, 2.11, DARK2);
      for (let i = 0; i < 9; i++) b.box(0.022, 0.27, 0.02, -0.36 + i * 0.09, 0.775, 2.135, { c: STEEL, ink: "none" });
      b.at(0, 0.91, 2.15, 0, () => b.lathe([[0.1, 0], [0.1, 0.02], [0.075, 0.02]], 0, 0, 0, { c: STEEL, ink: "hull" }, 16), H2);
      b.rbox(1.8, 0.24, 0.22, 0, 0.42, 2.16, 0.04, { c: BLACK2, ink: "hull" });
      b.rbox(1.8, 0.2, 0.16, 0, 0.44, -2.16, 0.04, { c: BLACK2, ink: "hull" });
      b.box(1.62, 0.02, 1.02, 0, 1.165, 1.44, { c: "#4f5c46", fx: FX.GLOSS, ink: "thin" });
      b.at(0.05, 1.12, -2.24, 0, () => {
        b.lathe([[0.37, -0.02], [0.39, 0.02], [0.39, 0.14], [0.34, 0.17], [0, 0.17]], 0, 0, 0, { c: "#4f5c46", ink: "hull", fx: FX.GLOSS }, 22);
      }, -H2);
      b.at(0, 1.5, -2.075, Math.PI, () => b.box(1.2, 0.36, 0.02, 0, -0.02, 0, { c: "#3a4650", fx: FX.GLOSS, ink: "thin" }), -0.13);
      k.mirror(0.66, 1.32, 0.9, BLACK2);
      k.inside(this.seat, this.back);
    }
  }
];
function i6(u) {
  return u < 0.5 ? "#3a3d47" : "#4a4d58";
}

// src/systems/SuperbikeEngine.ts
var TYRES = { road: { f: 210, q: 0.5, rush: 0.07, grit: 0, open: 1 }, grass: { f: 1500, q: 0.5, rush: 0.075, grit: 0.05, open: 0.92 }, sand: { f: 620, q: 0.4, rush: 0.2, grit: 0.34, open: 0.58 }, water: { f: 1150, q: 0.35, rush: 0.34, grit: 0.08, open: 0.5 } };
var clamp2 = (x) => Math.max(0, Math.min(1, x));
var BIKE = { idle: 45, red: 450, deep: 1, rough: 1, whine: 1 };
function howl(c, hz, n, V) {
  const sr = 32e3, len = Math.round(sr * n / hz), buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0), tail = Math.round(sr * 0.06), up = Math.log2(hz / V.idle) / 3.3, uneven = (v) => 1 + (v - 1) * V.rough;
  const pipe = (k2) => {
    const a = new Float32Array(tail);
    for (const [f, v, q] of [[96, 0.75 - 0.45 * up, 48], [178, 0.85 - 0.3 * up, 62], [310, 0.8, 85], [520, 0.62, 120], [860, 0.4, 170], [1420, 0.2, 260], [2300, 0.09, 380]]) for (let i = 0; i < tail; i++) {
      const t = i / sr;
      a[i] += v * Math.exp(-q * t) * Math.sin(2 * Math.PI * f * k2 * V.deep * t) * (1 - Math.exp(-t * 1400));
    }
    return a;
  }, pipes = [1, 0.972, 1.021, 0.988].map(uneven).map(pipe), loud = [1, 0.86, 0.94, 0.8].map((v) => Math.max(0.25, uneven(v)));
  for (let i = 0; i < n; i++) {
    const p = pipes[i % 4], at = Math.round((i + (Math.random() - 0.5) * 0.018 * V.rough) / hz * sr) + len, v = loud[i % 4] * (0.94 + 0.12 * Math.random()), puff = 0.16 + 0.1 * Math.random();
    let lp = 0;
    for (let k2 = 0; k2 < tail; k2++) {
      const t = k2 / sr;
      let q = p[k2] * v;
      if (t < 0.012) {
        lp += (Math.random() * 2 - 1 - lp) * 0.35;
        q += lp * puff * Math.exp(-t * 320);
      }
      d[(at + k2) % len] += q;
    }
  }
  let mean = 0, e = 0;
  for (let i = 0; i < len; i++) mean += d[i] / len;
  for (let i = 0; i < len; i++) {
    d[i] -= mean;
    e += d[i] * d[i] / len;
  }
  const k = 1.1 / Math.sqrt(e);
  for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * k) * 0.62;
  return buf;
}
var SuperbikeEngine = class _SuperbikeEngine {
  constructor(c, out, V = BIKE) {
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
      K.cache = { c, v: V, n: n2, g, b: [0.063, 0.38, 0.68, 0.949].map((k) => V.idle * span ** k).map((hz) => ({ hz, b: howl(c, hz, Math.max(32, Math.round(hz * 1.2 / 4) * 4), V) })) };
    }
    const t = this.t0 = c.currentTime, { b, n, g: grains } = K.cache, gain = (v = 0) => {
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
      s.start(t, Math.random() * q.b.duration);
      return { s, v, hz: q.hz };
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
  quiet = 0;
  near = 1;
  static cache = null;
  skid;
  skidTone;
  skidVol;
  /** Engine speed, throttle and road speed, 0 to 1; `near` is how close it sounds, `ground` what the tyres are on. */
  update(rpm, load, rush, near = 1, ground = "road", slip = 0) {
    const c = this.c, t = c.currentTime, age = t - this.t0, on = age < 0.3 ? 0 : 1, rev = age < 1.6 ? 0.34 * Math.exp(-Math.max(0, age - 0.3) * 3.6) : 0, r = clamp2(rpm + rev), hz = this.V.idle + (this.V.red - this.V.idle) * clamp2((r - 0.13) / 0.82) ** 1.12, at = Math.log2(hz), last = this.loops.length - 1;
    this.near = near;
    this.loops.forEach((q, i) => {
      let k = Math.max(0, 1 - Math.abs(at - Math.log2(q.hz)) / 1);
      if (!i && hz < q.hz || i === last && hz > q.hz) k = 1;
      q.s.playbackRate.setTargetAtTime(hz / q.hz, t, 0.025);
      q.v.gain.setTargetAtTime(Math.sqrt(k), t, 0.03);
    });
    const G = TYRES[ground], roll = near * clamp2(rush * 2.6) ** 0.8, dig = ground === "sand" ? 0.35 * load * r : 0;
    this.tyreTone.frequency.setTargetAtTime(G.f * (0.75 + 0.9 * rush), t, 0.1);
    this.tyreTone.Q.setTargetAtTime(G.q, t, 0.1);
    this.tyreVol.gain.setTargetAtTime(G.rush * roll, t, 0.1);
    this.gritVol.gain.setTargetAtTime(G.grit * near * Math.min(1, roll / Math.max(near, 0.01) + dig), t, 0.08);
    this.grit.playbackRate.setTargetAtTime(0.75 + 1.1 * rush, t, 0.1);
    this.low.frequency.setTargetAtTime((560 + 1500 * r + 1900 * load * (0.35 + 0.65 * r)) * G.open, t, 0.05);
    this.vol.gain.setTargetAtTime(on * near * (0.105 + 0.03 * r + 0.075 * load), t, on ? 0.05 : 0.02);
    const f = 850 + 3300 * r, sing = this.V.whine * on * near * r * (0.18 + 0.82 * load);
    this.whine[0].frequency.setTargetAtTime(f, t, 0.05);
    this.whine[1].frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.whine[2].frequency.setTargetAtTime(f * 1.503, t, 0.05);
    this.whineVol.gain.setTargetAtTime(0.03 * sing, t, 0.06);
    this.rushTone.frequency.setTargetAtTime(f * 0.8, t, 0.06);
    this.rushVol.gain.setTargetAtTime(0.045 * sing, t, 0.06);
    const cry = ground === "road" ? Math.max(0, slip - 0.12) : 0;
    this.skidVol.gain.setTargetAtTime(near * 0.55 * cry, t, 0.05);
    this.skidTone.frequency.setTargetAtTime(860 + 420 * slip + 60 * Math.sin(t * 23), t, 0.04);
    this.windVol.gain.setTargetAtTime(near * 0.1 * rush * rush, t, 0.15);
    this.windTone.frequency.setTargetAtTime(320 + 620 * rush, t, 0.2);
    if (load > 0.55 && r > 0.35 && this.V.whine > 0.3) this.held = Math.min(1, this.held + 0.03);
    else if (load < 0.28 && this.held > 0.25 && t > this.quiet) {
      this.chirp(this.held * r);
      this.held = 0;
      this.quiet = t + 1.1;
    } else if (load < 0.1) this.held = 0;
  }
  /** A quick gear change: a clipped pop from the pipe. */
  shift(hard = 1) {
    this.burst("lowpass", 1500, 240, 0.9, 0.012, 0.075, 0.26 * hard * this.near);
    this.burst("bandpass", 2600, 900, 1.4, 0, 0.035, 0.1 * hard * this.near);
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
  const hold = h.grip * g.grip, lock = Math.min(0.56, Math.atan(base * hold * 1.12 / Math.max(4, pace * pace)));
  s.steer += (c.turn * lock - s.steer) * (1 - Math.exp(-(c.turn ? 5.5 : 9) * dt));
  const loose = c.hand && pace > 3 ? 0.42 : 1 - h.slide * 0.3 * Math.max(0, c.gas) * (c.fast ? 1 : 0.4) * Math.min(1, Math.abs(s.steer) * 6), want = s.v * Math.tan(s.steer) / base * (c.hand && pace > 5 ? 1.45 : 1);
  s.w += (want - s.w) * (1 - Math.exp(-9 * dt));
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
import * as THREE3 from "three";
var Paintbox = class {
  bones = Array.from({ length: BONE.COUNT }, () => new THREE3.Matrix4());
  uniforms;
  mats;
  size = new THREE3.Vector2();
  constructor(ink = 1.35, shadows = false) {
    const v = (x, y, z) => ({ value: new THREE3.Vector3(x, y, z) }), none = new THREE3.DataTexture(new Uint8Array(4), 1, 1);
    none.needsUpdate = true;
    this.none = none;
    const U = this.uniforms = { uBones: { value: this.bones }, uTime: { value: 0 }, uKey: { value: new THREE3.Vector3(...KEY_LIGHT).normalize() }, uKeyCol: v(1.08, 1.02, 0.9), uShadeCol: v(0.7, 0.63, 0.72), uRoomCol: v(0.93, 0.84, 0.76), uRoof: { value: 0 }, uLamp: { value: new Float32Array(LIGHT_SLOTS * 4) }, uShadow: { value: null }, uShMat: { value: new THREE3.Matrix4() }, uShCfg: v(1 / 2048, 11e-4, 0), uAO: { value: none }, uAORect: { value: new THREE3.Vector4(0, 0, 1, 1) }, uCast: { value: none }, uCastRect: { value: new THREE3.Vector4(0, 0, 1, 1) }, uHaze: v(0.97, 0.78, 0.52), uGlow: { value: 1 }, uAch: { value: new Float32Array(achievements.length + 1) }, uAtlas: { value: none }, uPx: { value: 1 }, uUnitPx: { value: 1e-3 }, uInkPx: { value: ink }, uRes: { value: new THREE3.Vector2(1, 1) }, uInk: v(0.165, 0.1, 0.08), uNight: { value: 0 } };
    const mat = (vertexShader, fragmentShader, side, defines = {}) => new THREE3.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines: shadows ? defines : { ...defines, NO_SHADOW: "" } });
    this.ink = ink;
    this.mats = { fill: mat(HOUSE_VERT, HOUSE_FRAG, THREE3.DoubleSide), hull: mat(HULL_VERT, INK_FRAG, THREE3.BackSide), edge: mat(EDGE_VERT, EDGE_FRAG, THREE3.DoubleSide), decal: mat(HOUSE_VERT, HOUSE_FRAG, THREE3.DoubleSide, { DECAL: "" }), depth: mat(DEPTH_VERT, DEPTH_FRAG, THREE3.DoubleSide) };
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

// src/reference/carsModel.ts
var CAR_LIST = CARS.map(({ id, name, line }) => ({ id, name, line }));
var CarModel = class {
  group = new THREE4.Group();
  plan;
  paint;
  /** radians, + is left */
  steer = 0;
  /** metres a second: turns the wheels */
  speed = 0;
  /** lean of the body in corners and under braking, radians */
  roll = 0;
  dive = 0;
  spin = 0;
  own = [];
  m = new THREE4.Matrix4();
  n = new THREE4.Matrix4();
  e = new THREE4.Euler();
  constructor(id = "chiron", o = {}) {
    const plan = this.plan = CARS.find((c) => c.id === id) ?? CARS[0], b = new MeshBatch(() => [1, 0, 0, 0]), k = new CarBody(b, plan.shape, plan.paint), box = this.paint = new Paintbox(o.ink), M = box.mats;
    b.withBone(0, () => {
      k.shell();
      if (!plan.open) k.cabin();
      plan.draw(k);
    });
    ["fl", "fr", "rear"].forEach((a, j) => b.withBone(j + 1, () => plan.wheels(k, a)));
    const R = 0.165, dark = { c: "#2f2c36", ink: "hull" };
    b.withBone(4, () => {
      b.bar(Array.from({ length: 17 }, (_, i) => {
        const a = i / 16 * Math.PI * 2;
        return [Math.sin(a) * R, Math.cos(a) * R * 0.94, 0];
      }), 0.016, dark, 7, 26);
      for (const a of [-1.5, 1.5, Math.PI]) b.bar([[0, 0, 0.02], [Math.sin(a) * R, Math.cos(a) * R * 0.94, 0]], 0.013, { c: "#8d929c", ink: "hull" }, 5);
      b.at(0, 0, 0, 0, () => b.lathe([[0.05, 0], [0.045, 0.03], [0, 0.035]], 0, 0, 0, dark, 12), -Math.PI / 2);
    });
    const glass = new THREE4.ShaderMaterial({ uniforms: box.uniforms, vertexShader: CARGLASS_VERT, fragmentShader: CARGLASS_FRAG, transparent: true, depthWrite: false });
    this.own.push(glass);
    const add = (g, m, order) => {
      const x = new THREE4.Mesh(g, m);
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
    const { m, n, e } = this, s = this.plan.shape, B = this.paint.bones, q = this.plan.seat, w = this.plan.hands ?? { y: 0.43 - this.plan.back * 0.06, z: 0.51 - this.plan.back * 0.25 };
    this.spin = (this.spin + this.speed * dt) % (Math.PI * 200);
    this.group.updateWorldMatrix(true, false);
    m.copy(this.group.matrixWorld);
    B[0].copy(m).multiply(n.makeRotationFromEuler(e.set(this.dive, 0, this.roll, "YXZ")));
    for (const [j, a, x] of [[1, s.front, s.front.x], [2, s.front, -s.front.x], [3, s.rear, 0]]) B[j].copy(m).multiply(n.makeTranslation(x, a.r, a.z)).multiply(n.makeRotationFromEuler(e.set(this.spin / a.r, j < 3 ? this.steer : 0, 0, "YXZ"))).multiply(n.makeTranslation(-x, -a.r, -a.z));
    B[4].copy(B[0]).multiply(n.makeTranslation(q.x, q.y + w.y, q.z + w.z)).multiply(n.makeRotationFromEuler(e.set(0.38, 0, 0))).multiply(n.makeRotationZ(-this.steer * 3));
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
  createCar,
  drive
};
