/* =====================================================================
   GHIBLI RACE TRACK: an island with a circuit, start lights, a stand
   with people, a showroom with eleven bays and a stone bridge. No model
   or image downloads. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/Speedway.ts, circuit.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy track.js next to your code):
     import { createTrack, placeAt, trackAt, gridSpot, BAYS, HALF } from './track.js';
     const track = createTrack(renderer);        needs the renderer to paint its shadows once
     scene.add(track.group);                     leave it where it is, move the camera instead
     track.update(dt, camera, night);            once a frame; night is 0 to 1
     track.signal(3);  track.signal(0, true);    three red lights; green
     track.roofs(false);                         look into the showroom from above
     track.collisions.free(x, z, radius);        is there room to stand here
     track.dispose();
   WHERE THINGS ARE:
     placeAt(at, side)                           { x, z, yaw } at 0 to 1 of a lap, side in metres
     trackAt(x, z)                               { at, side } the other way round; |side| > HALF is off
     gridSpot(n)                                 the nth starting place
     BAYS[i]                                     where a car stands in the showroom
   Race keeps laps and places for any number of drivers.
   Draw your water at about y = -0.55.
   AS A PICTURE ON A PAGE: <iframe src="track.html?embed&place=start"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/trackModel.ts
import * as THREE11 from "three";

// src/world/circuit.ts
var SPEEDWAY = { cx: 108, cz: 5, rx: 61, rz: 47 };
var RIM = 6.4;
var BRIDGE = { z: 3.3, half: 3.1, start: 19.1, end: 58, x0: 30, x1: 52, w0: 32.6, w1: 48.6, rise: 1.25 };
var deckAt = (x) => x <= BRIDGE.x0 || x >= BRIDGE.x1 ? 0 : BRIDGE.rise * Math.sin(Math.PI * (x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0)) ** 2;
var onDeck = (x, z) => x > BRIDGE.start && x < BRIDGE.end && Math.abs(z - BRIDGE.z) < BRIDGE.half;
var YARD = { x0: 57, z0: -20.4, x1: 71.4, z1: 30.2 };
var HALL = { x0: 58.4, x1: 66.4, high: 4.3, wings: [{ z0: -19.4, z1: -0.2, bays: 5 }, { z0: 6.8, z1: 29.6, bays: 6 }] };
var BAYS = HALL.wings.flatMap((w) => Array.from({ length: w.bays }, (_, i) => ({ x: 62.7, z: w.z0 + (w.z1 - w.z0) * (i + 0.5) / w.bays })));
var HALF = 4.7;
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
  const { p, length } = even(S2, N), first = p.reduce((m, q, i) => Math.hypot(q[0] - 76, q[1] + 6) < Math.hypot(p[m][0] - 76, p[m][1] + 6) ? i : m, 0), f = () => new Float32Array(N), T2 = { x: f(), z: f(), dx: f(), dz: f(), bend: f(), length, step: length / N };
  for (let i = 0; i < N; i++) {
    const q = p[(i + first) % N];
    T2.x[i] = q[0];
    T2.z[i] = q[1];
  }
  for (let i = 0; i < N; i++) {
    const a = (i + N - 1) % N, b = (i + 1) % N, x = T2.x[b] - T2.x[a], z = T2.z[b] - T2.z[a], l = Math.hypot(x, z);
    T2.dx[i] = x / l;
    T2.dz[i] = z / l;
  }
  for (let i = 0; i < N; i++) {
    const a = (i + N - 3) % N, b = (i + 3) % N;
    T2.bend[i] = (T2.dz[a] * T2.dx[b] - T2.dx[a] * T2.dz[b]) / (6 * T2.step);
  }
  return T2;
})();
var SAMPLES = N;
var CELL = 2;
var GX = SPEEDWAY.cx - SPEEDWAY.rx - 2;
var GZ = SPEEDWAY.cz - SPEEDWAY.rz - 2;
var NX = Math.ceil((2 * SPEEDWAY.rx + 4) / CELL);
var NZ = Math.ceil((2 * SPEEDWAY.rz + 4) / CELL);
var grid = null;
function trackAt(x, z, out = { at: 0, side: 0, i: 0 }) {
  if (!grid) {
    grid = new Uint16Array(NX * NZ);
    for (let j = 0; j < NZ; j++) for (let i2 = 0; i2 < NX; i2++) {
      const u = GX + (i2 + 0.5) * CELL, v2 = GZ + (j + 0.5) * CELL;
      let b = 0, d2 = 1e9;
      for (let k = 0; k < N; k++) {
        const q = (TRACK.x[k] - u) ** 2 + (TRACK.z[k] - v2) ** 2;
        if (q < d2) {
          d2 = q;
          b = k;
        }
      }
      grid[j * NX + i2] = b;
    }
  }
  const cx = Math.max(0, Math.min(NX - 1, Math.floor((x - GX) / CELL))), cz = Math.max(0, Math.min(NZ - 1, Math.floor((z - GZ) / CELL))), c = grid[cz * NX + cx];
  let i = c, d = 1e9;
  for (let o = -4; o <= 4; o++) {
    const k = (c + o + N) % N, q = (TRACK.x[k] - x) ** 2 + (TRACK.z[k] - z) ** 2;
    if (q < d) {
      d = q;
      i = k;
    }
  }
  const ux = x - TRACK.x[i], uz = z - TRACK.z[i], along = ux * TRACK.dx[i] + uz * TRACK.dz[i];
  out.i = i;
  out.at = ((i + along / TRACK.step) / N + 1) % 1;
  out.side = ux * TRACK.dz[i] - uz * TRACK.dx[i];
  return out;
}
function placeAt(at, side = 0) {
  const u = (at % 1 + 1) % 1 * N, i = Math.floor(u) % N, j = (i + 1) % N, t = u - Math.floor(u), m = (a) => a[i] + (a[j] - a[i]) * t, dx = m(TRACK.dx), dz = m(TRACK.dz);
  return { x: m(TRACK.x) + dz * side, z: m(TRACK.z) - dx * side, yaw: Math.atan2(dx, dz) };
}
var gridSpot = (n) => placeAt(-(4.2 + Math.floor(n / 2) * 7 + n % 2 * 3.2) / TRACK.length, n % 2 ? -2.1 : 2.1);
var T = { at: 0, side: 0, i: 0 };
var paved = (x, z) => onDeck(x, z) || x > YARD.x0 && x < YARD.x1 && z > YARD.z0 && z < YARD.z1 || x > 60 && Math.abs(trackAt(x, z, T).side) < HALF + 0.7;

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
var islandAt = (x, z, shrink = 0) => {
  const a = Math.abs(x - ISLAND.cx) / (ISLAND.rx - shrink), b = Math.abs(z - ISLAND.cz) / (ISLAND.rz - shrink);
  return Math.pow(Math.pow(a, ISLAND.pow) + Math.pow(b, ISLAND.pow), 1 / ISLAND.pow);
};
var WATER_Y = -0.8;
var COAST = { cx: 3.75, cz: 4, rx: 30.25, rz: 27 };
var wander = (a) => 1 + 0.022 * Math.sin(a * 5 + 1) + 0.014 * Math.sin(a * 11);
var ringAt = (r, a, k = 1) => {
  const s = Math.sin(a), c = Math.cos(a), l = Math.pow(Math.pow(Math.abs(s), ISLAND.pow) + Math.pow(Math.abs(c), ISLAND.pow), -1 / ISLAND.pow) * wander(a) * k;
  return [r.cx + s * l * r.rx, r.cz + c * l * r.rz];
};
var within = (r, x, z) => {
  const a = (x - r.cx) / r.rx, b = (z - r.cz) / r.rz;
  return Math.pow(Math.pow(Math.abs(a), ISLAND.pow) + Math.pow(Math.abs(b), ISLAND.pow), 1 / ISLAND.pow) / wander(Math.atan2(a, b));
};
function shore(r, x, z, out) {
  const u = within(r, x, z), p = ISLAND.pow, a = (x - r.cx) / r.rx, b = (z - r.cz) / r.rz, q = Math.pow(Math.max(u, 0.05), 1 - p), gx = Math.sign(a) * q * Math.pow(Math.abs(a), p - 1) / r.rx, gz = Math.sign(b) * q * Math.pow(Math.abs(b), p - 1) / r.rz, l = Math.max(4e-3, Math.hypot(gx, gz));
  if (out) {
    out.x = gx / l;
    out.z = gz / l;
  }
  return (1 - u) / l;
}
var farShore = (x, z, out) => shore(SPEEDWAY, x, z, out);
function shoreAt(x, z, out) {
  if (onDeck(x, z) && x > 30) {
    if (out) out.x = out.z = 0;
    return Math.max(4, shore(COAST, x, z));
  }
  if (x < 24) return shore(COAST, x, z, out);
  const far = farShore(x, z), near = shore(COAST, x, z, out);
  if (far <= near) return near;
  if (out) farShore(x, z, out);
  return far;
}
var WADE = 1.2;
var dune = (d) => d < 0 ? WATER_Y + 0.163 * d - 0.07 * Math.max(0, -d - 1.4) ** 2 : -0.04 - 0.76 * Math.pow(Math.max(0, 1 - d / 7), 1.5);
var sandAt = (x, z) => dune(x < 24 ? shore(COAST, x, z) : Math.max(shore(COAST, x, z), farShore(x, z)));
function groundAt(x, z) {
  if (x > BRIDGE.start && x < BRIDGE.end) {
    const off = Math.abs(z - BRIDGE.z) - BRIDGE.half;
    if (off <= 0) return deckAt(x);
    if (off < 3 && (x < BRIDGE.w0 + 1 || x > BRIDGE.w1 - 1)) return Math.max(land(x, z), deckAt(x) - off * 0.55);
  }
  return land(x, z);
}
function land(x, z) {
  if (x > 38) {
    const d = farShore(x, z);
    if (d >= RIM + 0.6) return 0;
    const k2 = Math.min(1, Math.max(0, (RIM + 0.6 - d) / 0.6));
    return dune(d) * k2 * k2 * (3 - 2 * k2);
  }
  const e2 = islandAt(x, z);
  if (e2 < 0.95) return 0;
  const g = e2 / wander(Math.atan2((x - ISLAND.cx) / ISLAND.rx, (z - ISLAND.cz) / ISLAND.rz));
  if (g < 1) return 0;
  const s = sandAt(x, z), k = Math.min(1, (g - 1) / 0.022);
  return s * k * k * (3 - 2 * k);
}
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

// src/world/CollisionSystem.ts
var CollisionSystem = class {
  constructor(radius = 0.25) {
    this.radius = radius;
  }
  radius;
  colliders = [];
  out = { x: 0, z: 0 };
  byId = /* @__PURE__ */ new Map();
  /** A box given by its centre and size. */
  add(x, z, w, d, id) {
    return this.addRect(x - w / 2, z - d / 2, x + w / 2, z + d / 2, id);
  }
  addRect(x0, z0, x1, z1, id) {
    const c = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), id, enabled: true };
    this.colliders.push(c);
    if (id) {
      const l = this.byId.get(id);
      if (l) l.push(c);
      else this.byId.set(id, [c]);
    }
    return c;
  }
  setEnabled(id, on) {
    const l = this.byId.get(id);
    if (l) for (const c of l) c.enabled = on;
  }
  /** Pushes a circle out of everything it touches; it slides along walls and round corners. */
  resolve(p, r = this.radius, ignore, sea = WADE) {
    const y = p.y ?? -9;
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const c of this.colliders) {
        if (!c.enabled || ignore && c.id && ignore.has(c.id) || c.top !== void 0 && y > c.top - 0.03 || p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.z0 - r || p.z > c.z1 + r) continue;
        const qx = Math.max(c.x0, Math.min(c.x1, p.x)), qz = Math.max(c.z0, Math.min(c.z1, p.z)), dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2), k = (r - d) / d;
          p.x += dx * k;
          p.z += dz * k;
        } else {
          const l = p.x - c.x0, q = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, q, t, b);
          if (m === l) p.x = c.x0 - r;
          else if (m === q) p.x = c.x1 + r;
          else if (m === t) p.z = c.z0 - r;
          else p.z = c.z1 + r;
        }
      }
      if (!hit) break;
    }
    for (let i = 0; i < 2; i++) {
      const o = this.out, far = -sea - shoreAt(p.x, p.z, o);
      if (far <= 0) break;
      p.x -= o.x * far;
      p.z -= o.z * far;
    }
  }
  /** The height of the highest thing he can stand on here, no higher than his feet. */
  ground(x, z, y) {
    let h = groundAt(x, z);
    for (const c of this.colliders) if (c.flat && c.enabled && c.top <= y + 0.03 && c.top > h && x > c.x0 - 0.16 && x < c.x1 + 0.16 && z > c.z0 - 0.16 && z < c.z1 + 0.16) h = c.top;
    return h;
  }
  /** Is a circle free here? Colliders whose id is in `ignore` (doors on the way) do not count. */
  free(x, z, r = this.radius, ignore) {
    if (shoreAt(x, z) < -WADE) return false;
    for (const c of this.colliders) {
      if (!c.enabled || c.id && ignore?.has(c.id)) continue;
      const dx = x - Math.max(c.x0, Math.min(c.x1, x)), dz = z - Math.max(c.z0, Math.min(c.z1, z));
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  }
};

// src/world/MeshBatch.ts
import * as THREE2 from "three";

// src/avatar/shaders.ts
import * as THREE from "three";
function shadowTarget(size) {
  const n = size || 1, d = new THREE.DepthTexture(n, n, THREE.UnsignedShortType);
  d.compareFunction = THREE.LessEqualCompare;
  d.minFilter = d.magFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
}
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
var GRASS_VERT = (
  /* glsl */
  `attribute vec4 aAt; attribute vec4 aTint; uniform float uTime; varying vec3 vC; varying float vH; varying vec3 vW;
  void main(){ vec3 p=position; bool head=p.y>1.5, flower=aTint.a>.5; if(head){ p.y-=2.; if(!flower)p=vec3(0.); } float a=aAt.w*6.283, s=sin(a), c=cos(a), h=p.y; p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); p*=aAt.z;
    float w=sin(uTime*1.6+aAt.x*.6+aAt.y*.35)+.5*sin(uTime*2.9+aAt.x*1.3); p.x+=w*h*h*.09*aAt.z; vec3 q=vec3(aAt.x+p.x,p.y,aAt.y+p.z); vH=h; vec3 g=flower?vec3(.44,.58,.25):aTint.rgb; vC=head?aTint.rgb:mix(g*.80,g*1.12,h); vW=q; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`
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
var GHOST_VERT = (
  /* glsl */
  `attribute vec4 aMeta; uniform mat4 uBones[${BONE.COUNT}]; varying vec3 vW,vN; void main(){ mat4 B=uBones[int(aMeta.x+.5)]; vW=(B*vec4(position,1.)).xyz; vN=mat3(B)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`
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
  veiled(fn) {
    this.veil = this.veils.length + 1;
    const { idx, marks, pos } = this.fill, from = marks.length, start = idx.length;
    fn();
    this.veil = 0;
    const cuts = [.../* @__PURE__ */ new Set([start, ...marks.slice(from), idx.length])], parts = [];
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
  quad(o, u, v2, n, c, k) {
    const lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v2[0], v2[1], v2[2]), s = k.seg ?? 1.1, nu = Math.max(1, Math.ceil(lu / s)), nv = Math.max(1, Math.ceil(lv / s)), base = this.fill.count, I = this.fill.idx;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv;
      this.vert(this.fill, o[0] + u[0] * a + v2[0] * b, o[1] + u[1] * a + v2[1] * b, o[2] + u[2] * a + v2[2] * b, n[0], n[1], n[2], c, k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e2 = d + 1;
      I.push(a, b, d, b, e2, d);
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
  plane(o, u, v2, n, k) {
    this.fill.marks.push(this.fill.idx.length);
    this.quad(o, u, v2, n, hex(k.c), k);
  }
  /** A soft box with rounded edges of radius r. */
  rbox(w, h, d, x, y, z, r, k, puff = 0) {
    this.fill.marks.push(this.fill.idx.length);
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const s = 2, cy = y + h / 2, C = hex(k.c), T2 = k.top ? hex(k.top) : C;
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
        const q = p.map((e2, i) => Math.max(-(H3[i] - r), Math.min(H3[i] - r, e2))), dn = p.map((e2, i) => e2 - q[i]), l = Math.hypot(dn[0], dn[1], dn[2]) || 1, nn = dn.map((e2) => e2 / l);
        const bulge = puff * (1 - (p[a] / H3[a]) ** 2) * (1 - (p[b] / H3[b]) ** 2), o = q.map((e2, i) => e2 + nn[i] * r);
        o[c] += sg * bulge;
        this.vert(this.fill, x + o[0], cy + o[1], z + o[2], nn[0], nn[1], nn[2], nn[1] > 0.7 ? T2 : C, k);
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
    const C = hex(k.c), T2 = k.top ? hex(k.top) : C, ring = (b, r, h, nr, ny, c) => {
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
        const f = ring(this.fill, r, h, N2[i][0], N2[i][1], N2[i][1] > 0.8 ? T2 : C);
        if (prev >= 0) link(this.fill.idx, prev, f);
        prev = f;
      } else if (i) {
        const [r0, h0] = profile2[i - 1], dr = r - r0, dh = h - h0, l = Math.hypot(dr, dh) || 1, nr = dh / l, ny = -dr / l, c = ny > 0.7 ? T2 : C;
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
    const nu = detail + 3, nv = detail, C = hex(k.c), T2 = k.top ? hex(k.top) : C, fb = this.fill.count, hb = this.hull.count, seed = x * 3.1 + z * 1.7 + y;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const th = j / nv * Math.PI, ph = i % nu / nu * Math.PI * 2, sx = Math.sin(th) * Math.sin(ph), sy = -Math.cos(th), sz = Math.sin(th) * Math.cos(ph), q = 1 + lump * (Math.sin(sx * 4.3 + seed) * Math.sin(sy * 5.1 + seed * 1.3) + Math.sin(sz * 4.7 + seed * 0.7) * 0.8);
      const nx = sx / rx, ny = sy / ry, nz = sz / rz, l = Math.hypot(nx, ny, nz);
      this.vert(this.fill, x + sx * rx * q, y + sy * ry * q, z + sz * rz * q, nx / l, ny / l, nz / l, sy > 0.35 ? T2 : C, k);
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
    const n = rings[0].length, C = hex(k.c), T2 = k.top ? hex(k.top) : C, mid = rings.map((r) => [0, 1, 2].map((a) => r.reduce((s, p) => s + p[a], 0) / n)), sum = rings.map((r) => r.map(() => [0, 0, 0]));
    const sub = (a, b2) => [a[0] - b2[0], a[1] - b2[1], a[2] - b2[2]], cross = (a, b2) => [a[1] * b2[2] - a[2] * b2[1], a[2] * b2[0] - a[0] * b2[2], a[0] * b2[1] - a[1] * b2[0]], dot = (a, b2) => a[0] * b2[0] + a[1] * b2[1] + a[2] * b2[2], hullTri = [], faces = [];
    const face2 = (ids, out, tint) => {
      let q = ids.map(([j, i]) => rings[j][i]), f = cross(sub(q[2], q[0]), sub(q[3] ?? q[1], q[1] === q[3] ? q[0] : q[1]));
      if (ids.length === 3) f = cross(sub(q[1], q[0]), sub(q[2], q[0]));
      const l = Math.hypot(f[0], f[1], f[2]);
      if (l < 1e-9) return;
      f = f.map((e2) => e2 / l);
      const m = [0, 1, 2].map((a) => q.reduce((s, p) => s + p[a], 0) / q.length);
      if (out(m, f) < 0) {
        f = f.map((e2) => -e2);
        ids = ids.slice().reverse();
        q = q.slice().reverse();
      }
      faces.push({ ids, f, c: tint ?? (f[1] > 0.62 ? T2 : C) });
      for (let i = 1; i < q.length - 1; i++) {
        hullTri.push([...ids[0], ...ids[i], ...ids[i + 1]]);
      }
      for (const [j, i] of ids) for (let a = 0; a < 3; a++) sum[j][i][a] += f[a];
    };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
      const e2 = (i + 1) % n, c = [0, 1, 2].map((a) => (mid[j][a] + mid[j + 1][a]) / 2);
      face2([[j, i], [j, e2], [j + 1, e2], [j + 1, i]], (m, f) => dot(sub(m, c), f));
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
      for (const [e2, zz] of [[p, z1], [q, z1], [p, z0], [q, z0]]) this.vert(this.fill, x + e2[0], y + e2[1], zz, nx, ny, 0, S2, k);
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
      const a = base + j * (nu + 1) + i, c = a + 1, d = a + nu + 1, e2 = d + 1;
      if (flip) b.idx.push(a, d, c, c, d, e2);
      else b.idx.push(a, c, d, c, e2, d);
    }
  }
  /** A curved skin given as a grid of points and normals. `pick` says for each cell: a colour, 'glass', or null to leave it out. */
  skin(P, N2, k, pick) {
    this.fill.marks.push(this.fill.idx.length);
    const G = this.glass, seen = /* @__PURE__ */ new Map(), at = (kind, i, j, make) => {
      const key = kind + i + "," + j;
      let v2 = seen.get(key);
      if (v2 === void 0) seen.set(key, v2 = make());
      return v2;
    };
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < P[j].length - 1; i++) {
      const c = pick(i, j);
      if (!c) continue;
      const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], [a, d, e2, f] = q.map(([u, v2]) => P[v2][u]), U = [d[0] - e2[0], d[1] - e2[1], d[2] - e2[2]], V = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], n = N2[j][i], m = N2[j + 1][i + 1], out = (U[1] * V[2] - U[2] * V[1]) * (n[0] + m[0]) + (U[2] * V[0] - U[0] * V[2]) * (n[1] + m[1]) + (U[0] * V[1] - U[1] * V[0]) * (n[2] + m[2]) > 0;
      const put = (I, w) => {
        if (out) I.push(w[0], w[1], w[2], w[1], w[3], w[2]);
        else I.push(w[0], w[2], w[1], w[1], w[2], w[3]);
      };
      if (c === "glass") {
        put(G.idx, q.map(([u, v2]) => at("g", u, v2, () => {
          const p = this.v.set(P[v2][u][0], P[v2][u][1], P[v2][u][2]).applyMatrix4(this.m), s = this.n.set(N2[v2][u][0], N2[v2][u][1], N2[v2][u][2]).transformDirection(this.m), id = G.count;
          G.pos.push(p.x, p.y, p.z);
          G.nor.push(s.x, s.y, s.z);
          G.meta.push(this.bone, 0, 0, 0);
          return id;
        })));
        continue;
      }
      const C = hex(c);
      put(this.fill.idx, q.map(([u, v2]) => at(c, u, v2, () => this.vert(this.fill, P[v2][u][0], P[v2][u][1], P[v2][u][2], N2[v2][u][0], N2[v2][u][1], N2[v2][u][2], C, k))));
      if (k.ink !== "none") put(this.hull.idx, q.map(([u, v2]) => at("h", u, v2, () => this.hullVert(P[v2][u][0], P[v2][u][1], P[v2][u][2], N2[v2][u][0], N2[v2][u][1], N2[v2][u][2]))));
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
    const g = this.glass, q = (a, b, c, e2, n) => {
      const i = g.count;
      for (const p of [a, b, c, e2]) {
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
var H = Math.PI / 2;

// src/world/carModels.ts
var BLACK = "#25222b";
var DARK = "#1b1a22";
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
        b.extrude([[-0.105, -0.15], [0.105, -0.15], [0.125, 0], [0.095, 0.12], [0.04, 0.155], [-0.04, 0.155], [-0.095, 0.12], [-0.125, 0]], 0.02, 0, 0, 0.026, { c: DARK, ink: "none" });
        b.box(0.12, 0.035, 0.012, 0, 0.1, 0.034, { c: "#c93a33", ink: "none" });
      });
      for (const s of [1, -1]) {
        b.at(s * 0.47, 0.3, 2.12, s * 0.42, () => b.box(0.38, 0.16, 0.05, 0, -0.08, 0, { c: DARK, ink: "thin" }));
        for (let i = 0; i < 4; i++) {
          const z = 2.05 - i * 0.075, p = k.at(z, 0.6, s);
          b.at(p[0], p[1] - 0.02, p[2] + 0.03, s * (0.45 + i * 0.07), () => b.rbox(0.085, 0.055, 0.06, 0, 0, 0, 0.015, { c: LAMP, ink: "none", glow: 0.7 }));
        }
      }
      face(b, 1.52, 0.035, 0, 0.74, -2.215, TAIL, { glow: 0.75, ink: "none" });
      face(b, 1.3, 0.28, 0, 0.4, -2.21, DARK);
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
    paint: { body: "#e9ecef", roof: "#e9ecef", post: BLACK, seat: "#e8742c", dash: "#3a3640", rim: "#3b3a44", tone: (z, q) => q < 0.13 ? BLACK : z < -1.98 ? BLACK : void 0 },
    wheels: wheels("#e8742c", { spokes: 7, thin: 0.04, hub: BLACK }),
    draw(k) {
      const { b } = k;
      k.area([[-0.9, 0.3, 0.52], [-0.55, 0.22, 0.56], [-0.32, 0.3, 0.42]], DARK);
      k.line([[1.02, 0.56], [0.98, 0.14], [-0.18, 0.14], [-0.3, 0.56]]);
      k.area([[2.2, 0.54, 0.64], [1.95, 0.47, 0.62], [1.72, 0.5, 0.56]], LAMP, lit);
      k.area([[1.62, 0.72, 0.96], [1.4, 0.7, 0.96], [1.2, 0.72, 0.96]], DARK, {}, [1, -1]);
      for (const s of [1, -1]) k.area([[2.38, 0.985, 0.999], [1.3, 0.985, 0.999]], "#e8742c", { line: false }, [s]);
      b.box(1.72, 0.025, 0.3, 0, 0.085, 2.3, { c: BLACK, bottom: true });
      for (const s of [1, -1]) {
        b.box(0.022, 0.15, 0.3, s * 0.85, 0.085, 2.3, { c: BLACK });
        b.at(s * 0.56, 0.19, 2.31, s * 0.42, () => b.box(0.32, 0.12, 0.05, 0, -0.03, 0, { c: DARK, ink: "thin" }));
        b.at(s * 0.55, 0.7, -2.13, 0, () => {
          b.lathe([[0.06, 0], [0.055, 0.02], [0, 0.02]], 0, 0, 0, { c: TAIL, ink: "hull", glow: 0.55 }, 12);
        }, -H2);
        b.at(s * 0.73, 0.7, -2.1, 0, () => b.lathe([[0.06, 0], [0.055, 0.02], [0, 0.02]], 0, 0, 0, { c: TAIL, ink: "hull", glow: 0.55 }, 12), -H2);
      }
      face(b, 1.4, 0.24, 0, 0.4, -2.13, DARK);
      for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) b.box(0.02, 0.22, 0.34, x, 0.14, -2.12, { c: BLACK, ink: "thin" });
      k.pipes([-0.2, 0.2], 0.56, -2.13, 0.075);
      k.mirror(0.95, 0.9, 0.82, BLACK);
      b.surface(6, 6, (u, v2) => {
        const z = -1.42 + u * 0.9, x = (v2 - 0.5) * 0.72;
        return { p: [x, k.cab(z, 1)[1] + 0.012 - x * x * 0.22, z], n: [0, 0.95, -0.3], c: i6(u) };
      }, {});
      b.at(0, 1.33, -1.86, 0, () => {
        const w = (s) => [[0, 0, 0.1], [s * 0.45, 0.02, 0.04], [s * 0.86, -0.02, -0.12]];
        for (const s of [1, -1]) {
          b.loft([[[0, 0, 0.2], [0, 0.035, 0.05], [0, 0, -0.16]], ...w(s).slice(1).map((q) => [[q[0], q[1], q[2] + 0.15], [q[0], q[1] + 0.035, q[2]], [q[0], q[1], q[2] - 0.16]])], { c: BLACK, ink: "hull" });
          b.box(0.022, 0.24, 0.36, s * 0.87, -0.17, -0.12, { c: "#e8742c", bottom: true });
          b.bar([[s * 0.3, 0.02, 0.04], [s * 0.34, 0.1, 0.14], [s * 0.36, -0.36, 0.3]], 0.018, { c: BLACK, ink: "hull" }, 5);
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
    paint: { body: "#f0b429", post: "#f0b429", seat: "#35323c", dash: "#2f2c36", rim: "#4b4954", tone: (_z, q) => q < 0.1 ? BLACK : void 0 },
    wheels: wheels("#5b5964", { spokes: 5, thin: 0.1 }),
    draw(k) {
      const { b } = k;
      k.line([[2.3, 0.72], [1.4, 0.7], [0.4, 0.6], [-0.5, 0.58], [-2.25, 0.7]]);
      k.line([[1.6, 0.26], [0.8, 0.17], [-0.2, 0.24], [-0.75, 0.4]]);
      k.area([[-1, 0.38, 0.52], [-0.72, 0.2, 0.54], [-0.34, 0.3, 0.34]], DARK);
      k.line([[1.1, 0.56], [1.02, 0.14], [-0.05, 0.14], [-0.32, 0.34], [-0.22, 0.58]]);
      k.line([[2.3, 0.97], [1.36, 0.9]]);
      k.area([[2.25, 0.58, 0.66], [2, 0.5, 0.66], [1.72, 0.56, 0.6]], DARK);
      for (const s of [1, -1]) {
        const p = (z, q) => {
          const o = k.at(z, q, s);
          return [o[0], o[1] + 0.012, o[2] + 6e-3];
        };
        for (const [u, v2] of [[p(2.2, 0.61), p(2.02, 0.59)], [p(2.02, 0.59), p(1.84, 0.64)], [p(2.02, 0.59), p(1.88, 0.54)]]) b.bar([u, v2], 0.015, { c: LAMP, glow: 0.9, ink: "none" }, 5);
        b.at(s * 0.55, 0.14, 2.31, s * 0.28, () => b.extrude([[-0.26, 0], [0.22, -0.02], [0.3, 0.14], [-0.16, 0.17]], 0.06, 0, 0, 0, { c: DARK, ink: "thin" }));
        for (const o of [0, 0.16, 0.32]) b.at(s * (0.42 + o), 0.72, -2.315, 0, () => {
          b.box(0.13, 0.03, 0.02, 0, 0, 0, { c: TAIL, glow: 0.8, ink: "none" });
          b.at(-0.05, 0.015, 0, 0, () => b.box(0.03, 0.09, 0.02, 0, -0.045, 0, { c: TAIL, glow: 0.8, ink: "none" }), 0, 0.6);
        });
      }
      b.box(1.86, 0.025, 0.2, 0, 0.085, 2.32, { c: BLACK, bottom: true });
      face(b, 1.62, 0.16, 0, 0.66, -2.305, DARK);
      face(b, 1.5, 0.22, 0, 0.38, -2.305, DARK);
      for (const x of [-0.45, -0.15, 0.15, 0.45]) b.box(0.022, 0.24, 0.3, x, 0.16, -2.28, { c: BLACK, ink: "thin" });
      b.at(0, 0.52, -2.32, 0, () => b.extrude([[-0.2, -0.07], [0.2, -0.07], [0.25, 0], [0.2, 0.07], [-0.2, 0.07], [-0.25, 0]], 0.05, 0, 0, 0, { c: STEEL }));
      face(b, 0.34, 0.06, 0, 0.49, -2.35, DARK, { ink: "none" });
      for (let i = 0; i < 4; i++) {
        const z = -1.36 + i * 0.27, y = k.cab(z, 1)[1];
        b.at(0, y + 0.012, z, 0, () => b.extrude([[-0.34, 0], [0.34, 0], [0.22, 0.1], [-0.22, 0.1]].map(([x, e2]) => [x, e2 * 1]), 0.03, 0, 0, 0, { c: BLACK }), -1);
      }
      k.mirror(1, 0.84, 0.84);
      k.wing(-2.16, 1.06, 0.86, 0.22, 0.9, BLACK, 0, 0.46, 0.1);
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
      k.area([[2.2, 0.275, 0.315], [0, 0.275, 0.315], [-1.95, 0.275, 0.315]], BLACK, { line: false });
      k.line([[1, 0.58], [0.95, 0.12], [-0.2, 0.12], [-0.26, 0.58]]);
      k.area([[-0.86, 0.42, 0.55], [-0.66, 0.39, 0.56], [-0.42, 0.47, 0.49]], DARK);
      k.area([[0.98, 0.2, 0.28], [0.72, 0.17, 0.24], [0.5, 0.2, 0.22]], DARK);
      k.area([[1.72, 0.73, 0.8], [1.55, 0.72, 0.84], [1.36, 0.77, 0.79]], DARK);
      for (const s of [1, -1]) {
        k.area([[1.98, 0.53, 0.7], [1.62, 0.53, 0.7]], "#c5342a", {}, [s]);
        k.area([[2.14, 0.48, 0.66], [2.02, 0.47, 0.66]], LAMP, { glow: 0.55 }, [s]);
        b.at(s * 0.6, 0.2, 2.26, s * 0.34, () => b.box(0.22, 0.09, 0.04, 0, -0.02, 0, { c: DARK, ink: "thin" }));
        for (const o of [0.42, 0.66]) b.at(s * o, 0.66, -2.03, 0, () => {
          b.lathe([[0.088, 0], [0.08, 0.02], [0, 0.02]], 0, 0, 0, { c: TAIL, glow: 0.45, ink: "hull" }, 14);
          b.lathe([[0.045, 0.022], [0, 0.022]], 0, 0, 0, { c: "#ff8a70", glow: 0.4, ink: "none" }, 10);
        }, -H2);
      }
      face(b, 0.6, 0.1, 0, 0.19, 2.325, DARK);
      face(b, 1.76, 0.2, 0, 0.32, -2.03, DARK);
      k.pipes([-0.14, 0, 0.14], 0.4, -2.04, 0.05);
      b.box(1.9, 0.1, 0.06, 0, 0.74, -2.02, { c: "#c5342a", ink: "thin" });
      for (let i = 0; i < 7; i++) {
        const z = -1.34 + i * 0.14, y = k.cab(z, 1)[1];
        b.at(0, y + 0.01, z, 0, () => b.box(0.92, 0.012, 0.045, 0, 0, 0, { c: DARK, ink: "none" }), 0.16);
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
      k.area([[2.14, 0.52, 0.6], [1.9, 0.46, 0.62], [1.62, 0.5, 0.66], [1.46, 0.6, 0.64]], DARK);
      for (const s of [1, -1]) {
        b.bar([k.at(2.1, 0.56, s), k.at(1.9, 0.52, s), k.at(1.66, 0.55, s), k.at(1.5, 0.62, s)].map((p) => [p[0], p[1] + 0.014, p[2] + 8e-3]), 0.016, { c: LAMP, glow: 0.9, ink: "none" }, 5);
        b.bar([[s * 0.8, 0.55, -2.06], [s * 0.84, 0.74, -2.1], [s * 0.56, 0.84, -2.17], [0, 0.85, -2.2]], 0.018, { c: TAIL, glow: 0.85, ink: "none" }, 5);
        b.at(s * 0.52, 0.24, 2.17, s * 0.52, () => b.rbox(0.36, 0.19, 0.06, 0, -0.09, 0, 0.05, { c: DARK, ink: "hull" }));
      }
      k.area([[1.62, 0.74, 0.92], [1.42, 0.7, 0.9], [1.26, 0.74, 0.82]], DARK);
      face(b, 1.3, 0.26, 0, 0.46, -2.16, DARK);
      k.pipes([0], 0.62, -2.19, 0.1);
      for (const x of [-0.42, -0.14, 0.14, 0.42]) b.box(0.02, 0.24, 0.36, x, 0.16, -2.08, { c: DARK, ink: "thin" });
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
    wheels: wheels("#e9ecef", { spokes: 10, thin: 0.035, hub: BLACK }),
    draw(k) {
      const { b } = k;
      k.line([[0.78, 0.62], [0.74, 0.14], [-0.42, 0.14], [-0.56, 0.62]]);
      k.line([[2.12, 0.78], [1.6, 0.72], [0.92, 0.72]]);
      k.area([[0.7, 0.1, 0.15], [-0.62, 0.1, 0.15]], BLACK, { line: false });
      for (const s of [1, -1]) {
        const p = k.at(1.8, 0.6, s);
        b.at(p[0] - s * 0.02, p[1] - 0.01, p[2] + 0.02, s * 0.16, () => {
          b.lathe([[0.135, -0.06], [0.135, 0.02], [0.115, 0.045]], 0, 0, 0, { c: "#2fb3bd", fx: FX.GLOSS, ink: "hull" }, 18);
          b.lathe([[0.118, 0.035], [0.09, 0.06], [0, 0.075]], 0, 0, 0, { c: LAMP, glow: 0.5, ink: "none" }, 16);
          b.lathe([[0.045, 0.075], [0, 0.082]], 0, 0, 0, { c: "#ffffff", glow: 0.9, ink: "none" }, 10);
        }, H2 - 0.42);
        b.at(s * 0.52, 0.3, 2.13, s * 0.4, () => b.rbox(0.32, 0.13, 0.05, 0, -0.06, 0, 0.03, { c: DARK, ink: "hull" }));
      }
      face(b, 0.56, 0.12, 0, 0.22, 2.205, DARK);
      face(b, 1.36, 0.045, 0, 0.7, -2.21, TAIL, { glow: 0.75, ink: "none" });
      face(b, 1.2, 0.16, 0, 0.3, -2.19, DARK);
      k.pipes([-0.09, 0.09], 0.36, -2.2, 0.06);
      for (const x of [-0.16, 0.16]) k.area([[1.9, 0.93, 0.97], [1.62, 0.93, 0.97]], DARK, {}, [Math.sign(x)]);
      for (let i = 0; i < 5; i++) {
        const z = -1.72 - i * 0.055;
        b.at(0, k.top(z) + 0.01, z, 0, () => b.box(0.62, 0.012, 0.026, 0, 0, 0, { c: DARK, ink: "none" }), 0.3);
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
          b.extrude([[-0.18, -0.05], [0.2, -0.07], [0.2, 0.08], [-0.18, 0.07]].map(([x, y]) => [x * s, y]).sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0])), 0.05, 0, 0, 0, { c: DARK });
          for (const x of [-0.08, 0.1]) b.at(s * x, 0, 0.02, 0, () => b.lathe([[0.055, 0], [0.03, 0.02], [0, 0.022]], 0, 0, 0, { c: LAMP, glow: 0.7, ink: "none" }, 12), H2);
        });
        for (const [x, r] of [[0.64, 0.095], [0.41, 0.075]]) b.at(s * x, 0.72, -2.285, 0, () => {
          b.lathe([[r, 0], [r * 0.92, 0.02], [0, 0.02]], 0, 0, 0, { c: TAIL, glow: 0.5, ink: "hull" }, 16);
          b.lathe([[r * 0.5, 0.024], [0, 0.024]], 0, 0, 0, { c: "#ff9a7c", glow: 0.5, ink: "none" }, 10);
        }, -H2);
      }
      face(b, 0.62, 0.1, 0, 0.6, 2.262, DARK);
      face(b, 1.16, 0.2, 0, 0.24, 2.265, DARK);
      for (let i = 0; i < 3; i++) b.box(1.1, 0.012, 0.02, 0, 0.28 + i * 0.05, 2.285, { c: "#8d929c", ink: "none" });
      b.box(1.62, 0.03, 0.16, 0, 0.14, 2.22, { c: BLACK, bottom: true });
      face(b, 0.4, 0.12, 0, 0.5, -2.29, "#f6e7bf");
      face(b, 1.4, 0.1, 0, 0.26, -2.29, DARK);
      k.pipes([-0.52], 0.3, -2.28, 0.075);
      for (const x of [-0.36, 0.36]) {
        const z = 1.55;
        b.at(x, k.top(z) + 8e-3, z, 0, () => b.box(0.26, 0.012, 0.12, 0, 0, 0, { c: DARK, ink: "thin" }), 0.1);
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
        b.surface(17, 1, (u, v2) => {
          const z = R[Math.round(u * 17)], p = k.cab(z, v2 ? 0.9 : 0.77, s);
          return { p: [p[0], p[1] + 8e-3, z], n: [0, 1, 0], c: "#2f5fa8" };
        }, { fx: FX.GLOSS });
      }
      k.area([[1.05, 0.11, 0.19], [-0.92, 0.11, 0.19]], "#2f5fa8", { line: false });
      k.line([[0.52, 0.58], [0.5, 0.13], [-0.62, 0.13], [-0.7, 0.58]]);
      k.line([[2.2, 0.5], [0.3, 0.46], [-0.75, 0.4]]);
      k.area([[-0.88, 0.28, 0.36], [-0.76, 0.26, 0.42], [-0.64, 0.32, 0.36]], DARK);
      face(b, 1.3, 0.28, 0, 0.54, 2.33, DARK);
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
      b.at(0, 0.945, 1.3, 0, () => b.loft([[[-0.24, 0, 0.34], [0.24, 0, 0.34], [0.21, 0.05, 0.34], [-0.21, 0.05, 0.34]], [[-0.24, 0, -0.3], [0.24, 0, -0.3], [0.2, 0.02, -0.3], [-0.2, 0.02, -0.3]]], { c: "#2f5fa8", ink: "hull", fx: FX.GLOSS }, DARK), -0.02);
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
      b.rbox(0.18, 0.15, 0.06, 0, 0.82, -0.45, 0.05, { c: DARK, ink: "none" });
      b.bar([[-0.32, 0.66, -0.32], [-0.33, 0.96, -0.1], [-0.2, 1.03, 0.3], [0, 1.01, 0.5], [0.2, 1.03, 0.3], [0.33, 0.96, -0.1], [0.32, 0.66, -0.32]], 0.028, { c: BLACK, ink: "hull" }, 7);
      b.bar([[0, 1.01, 0.5], [0, 0.84, 0.6], [0, 0.64, 0.68]], 0.024, { c: BLACK, ink: "hull" }, 6);
      for (const [y, d, w, c, o] of [[0.1, 0.44, 0.94, bk, 2.52], [0.19, 0.2, 0.92, "#ef6a2c", 2.4], [0.27, 0.16, 0.9, bk, 2.28]]) b.at(0, y, o, 0, () => b.rbox(w * 2, 0.028, d, 0, 0, 0, 0.012, { c, ink: "hull", bottom: true }), -0.1);
      for (const q of [1, -1]) {
        b.box(0.025, 0.28, 0.62, q * 0.95, 0.08, 2.42, { c: "#ef6a2c" });
        b.box(0.028, 0.62, 0.66, q * 0.52, 0.42, -2.02, { c: bk });
        b.box(0.03, 0.55, 0.1, q * 0.1, 0.45, -1.98, { c: BLACK, ink: "thin" });
        for (const [w, y0, y1] of [[s.front, 0.3, 0.46], [s.rear, 0.3, 0.5]]) for (const [y, dz] of [[y0, 0.18], [y0, -0.18], [y1, 0.16], [y1, -0.16]]) b.bar([[q * 0.16, y, w.z + dz], [q * (w.x - 0.18), y - 0.02, w.z + dz * 0.2]], 0.016, { c: BLACK, ink: "none" }, 5);
        b.box(0.42, 0.025, 1.7, q * 0.55, 0.075, -0.35, { c: BLACK, ink: "thin" });
        b.at(q * 0.5, 0.3, 0.34, 0, () => b.rbox(0.34, 0.28, 0.05, 0, 0, 0, 0.04, { c: DARK, ink: "hull" }));
        b.bar([[q * 0.3, 0.66, 0.45], [q * 0.52, 0.74, 0.48]], 0.012, { c: BLACK, ink: "none" }, 4);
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
      for (let i = 0; i < 4; i++) face(b, 0.42, 0.012, 0, 0.66 + i * 0.028, -1.505, DARK, { ink: "none" });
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
        b.box(0.05, 0.09, 2, s * 0.905, 0.74, 0, { c: BLACK, ink: "thin", bottom: true });
        for (const w of [k.s.front, k.s.rear]) {
          const R = w.r + 0.1;
          b.bar(Array.from({ length: 9 }, (_, i) => {
            const a = Math.PI * i / 8;
            return [s * 0.92, w.r + Math.sin(a) * R, w.z - Math.cos(a) * R];
          }), 0.055, { c: BLACK, ink: "hull" }, 6);
        }
        b.bar([[s * 0.97, 0.4, 0.78], [s * 0.97, 0.4, -0.72]], 0.045, { c: STEEL, ink: "hull" }, 7);
        b.box(0.02, 0.05, 0.16, s * 0.905, 1.02, -0.24, { c: BLACK, ink: "thin" });
        b.box(0.02, 0.05, 0.16, s * 0.905, 1.02, -1.1, { c: BLACK, ink: "thin" });
        for (const z of [0.72, -0.4, -1.25]) b.polyline([[s * 0.895, 0.52, z], [s * 0.895, 1.18, z]], false, true);
        b.bar([[s * 0.7, 1.985, -1.7], [s * 0.7, 2.03, -1.6], [s * 0.7, 2.03, 0.1], [s * 0.7, 1.985, 0.2]], 0.02, { c: BLACK, ink: "hull" }, 5);
        b.at(s * 0.66, 0.92, 2.1, 0, () => {
          b.lathe([[0.135, -0.02], [0.135, 0.03], [0.115, 0.03]], 0, 0, 0, { c: BLACK, ink: "hull" }, 18);
          b.lathe([[0.116, 0.02], [0.07, 0.05], [0, 0.055]], 0, 0, 0, { c: LAMP, glow: 0.6, ink: "none" }, 16);
        }, H2);
        b.rbox(0.12, 0.07, 0.2, s * 0.74, 1.17, 1.86, 0.025, { c: "#ff9a3c", glow: 0.35, ink: "hull" });
        face(b, 0.13, 0.26, s * 0.76, 0.66, -2.13, TAIL, { glow: 0.5 });
      }
      face(b, 0.82, 0.3, 0, 0.76, 2.11, DARK);
      for (let i = 0; i < 9; i++) b.box(0.022, 0.27, 0.02, -0.36 + i * 0.09, 0.775, 2.135, { c: STEEL, ink: "none" });
      b.at(0, 0.91, 2.15, 0, () => b.lathe([[0.1, 0], [0.1, 0.02], [0.075, 0.02]], 0, 0, 0, { c: STEEL, ink: "hull" }, 16), H2);
      b.rbox(1.8, 0.24, 0.22, 0, 0.42, 2.16, 0.04, { c: BLACK, ink: "hull" });
      b.rbox(1.8, 0.2, 0.16, 0, 0.44, -2.16, 0.04, { c: BLACK, ink: "hull" });
      b.box(1.62, 0.02, 1.02, 0, 1.165, 1.44, { c: "#4f5c46", fx: FX.GLOSS, ink: "thin" });
      b.at(0.05, 1.12, -2.24, 0, () => {
        b.lathe([[0.37, -0.02], [0.39, 0.02], [0.39, 0.14], [0.34, 0.17], [0, 0.17]], 0, 0, 0, { c: "#4f5c46", ink: "hull", fx: FX.GLOSS }, 22);
      }, -H2);
      b.at(0, 1.5, -2.075, Math.PI, () => b.box(1.2, 0.36, 0.02, 0, -0.02, 0, { c: "#3a4650", fx: FX.GLOSS, ink: "thin" }), -0.13);
      k.mirror(0.66, 1.32, 0.9, BLACK);
      k.inside(this.seat, this.back);
    }
  }
];
function i6(u) {
  return u < 0.5 ? "#3a3d47" : "#4a4d58";
}

// src/world/Speedway.ts
import * as THREE9 from "three";

// src/world/Environment.ts
import * as THREE8 from "three";

// src/world/Sharks.ts
import * as THREE5 from "three";

// src/world/sharkBody.ts
import * as THREE3 from "three";
var RIG2 = (
  /* glsl */
  `
  attribute vec4 aMeta,iAt,iTurn,iSwim;   // place and size; yaw, pitch, roll, bend; stroke, colour, how wide the mouth is open
  varying float vJaw,vGape;
  /** The lower jaw swings down on its hinge; what it leaves open is painted as the inside of the mouth. */
  void swim(inout vec3 p,inout vec3 n){ vGape=iSwim.z; vJaw=aMeta.y>.5&&p.z>.81&&p.y<.005+.0595*(p.z-1.1)?1.:0.; if(vJaw>.5){ float g=iSwim.z*.80,c=cos(g),q=sin(g); vec2 h=vec2(p.y+.02,p.z-.80); p.yz=vec2(-.02+h.x*c-h.y*q,.80+h.x*q+h.y*c); n.yz=vec2(n.y*c-n.z*q,n.y*q+n.z*c); }
    float s=clamp((1.25-p.z)/3.,0.,1.1), a=iSwim.x-s*3.6, amp=.025+.21*s*s; p.x+=amp*sin(a)+iTurn.w*s*s;
    float d=-(.42*s*sin(a)-amp*3.6*cos(a)+2.*iTurn.w*s)/3.; n.z-=n.x*d; n=normalize(n);
    vec3 c=cos(iTurn.xyz), q=sin(iTurn.xyz); mat3 R=mat3(c.x,0.,-q.x,0.,1.,0.,q.x,0.,c.x)*mat3(1.,0.,0.,0.,c.y,q.y,0.,-q.y,c.y)*mat3(c.z,q.z,0.,-q.z,c.z,0.,0.,0.,1.); p=R*p*iAt.w+iAt.xyz; n=R*n; }`
);
var VERT = (
  /* glsl */
  `attribute vec4 aCol; ${RIG2} varying vec3 vN,vW,vO,vC; varying float vSkin,vTone;
  void main(){ vec3 p=position,n=normal; swim(p,n); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*n; vO=position; vC=aCol.rgb; vSkin=aMeta.y; vTone=iSwim.y; gl_Position=projectionMatrix*viewMatrix*w; }`
);
var HULL = (
  /* glsl */
  `${RIG2.replace("aMeta.y>.5&&", "").replace("vec4 aMeta,", "vec4 ")} uniform float uUnitPx,uInkPx; varying vec3 vW;
  void main(){ vec3 p=position,n=normal; swim(p,n); vec4 w=modelMatrix*vec4(p,1.); n=normalize(mat3(modelMatrix)*n); float d=projectionMatrix[3][3]>.5?1.:distance(cameraPosition,w.xyz); w.xyz+=n*clamp(uUnitPx*d*uInkPx,.003,.045); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
);
var SEA = (
  /* glsl */
  `uniform float uSea,uNight; uniform vec3 uHaze;
  vec3 sea(vec3 c){ float deep=uSea-vW.y, far=distance(cameraPosition,vW); vec3 v=(cameraPosition-vW)/far, w=mix(vec3(.27,.59,.70),vec3(.09,.13,.31),uNight);
    if(deep>0.) c=mix(c,w,clamp(.30+deep*.42/max(.16,v.y),0.,.96)); return mix(c,uHaze,smoothstep(20.,120.,far)*.75); }`
);
var FRAG = (
  /* glsl */
  `varying vec3 vN,vW,vO,vC; varying float vSkin,vTone,vJaw,vGape; uniform vec3 uKey,uKeyCol,uShadeCol; ${SEA}
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec3 N=normalize(vN), c=vC; if(vSkin>.5||c.b>c.r+.12) c*=vTone<.5?vec3(1.):vTone<1.5?vec3(.86,.90,.98):vec3(1.16,1.02,.90);
    if(vSkin>.5){ c*=.94+.10*vn(vO.zy*vec2(3.,9.)); float line=-.045+.030*sin(vO.z*4.6+.6)+.055*smoothstep(.8,1.4,vO.z); c=mix(vec3(.95,.94,.89),c,smoothstep(line-.008,line+.008,vO.y)); if(vGape>.02&&vJaw>.06&&vJaw<.97){ float tooth=.80+.15*abs(fract(vO.z*15.+vO.x*9.)*2.-1.); c=vJaw>tooth?vec3(.99,.98,.92):mix(vec3(.62,.20,.22),vec3(.30,.07,.11),smoothstep(.9,.4,vJaw)); } }
    vec3 L=mix(uShadeCol,uKeyCol,smoothstep(.01,.05,dot(N,uKey)))*(.92+.10*N.y); c*=min(L,vec3(1.16));
    float gloss=smoothstep(.93,.95,dot(N,normalize(uKey+normalize(cameraPosition-vW)))); c+=gloss*.22*step(.5,vSkin)*uKeyCol;
    c=mix(c,vec3(.98,.98,.94)*mix(1.,.6,uNight),(1.-smoothstep(.0,.035,abs(vW.y-uSea-.012)))*.85*step(-50.,uSea)); gl_FragColor=vec4(sea(c)*(1.+(hash(floor(gl_FragCoord.xy))-.5)*.04),1.); }`
);
var INK = (
  /* glsl */
  `varying vec3 vW; uniform vec3 uInk; ${SEA} void main(){ gl_FragColor=vec4(sea(uInk),1.); }`
);

// src/world/attack.ts
import * as THREE4 from "three";
var e = new THREE4.Euler();
var v = new THREE4.Vector3();
var JAWS = new THREE4.Vector3(0, -0.13, 1.16);
var ACROSS = new THREE4.Quaternion().setFromRotationMatrix(new THREE4.Matrix4().makeBasis(new THREE4.Vector3(0, 0, 1), new THREE4.Vector3(1, 0, 0), new THREE4.Vector3(0, 1, 0)));

// src/world/ShoreLife.ts
import "three";

// src/world/creatures.ts
import * as THREE6 from "three";
var PAINT = { PLAIN: 0, CLOWN: 1, TANG: 2, BUTTERFLY: 3, PARROT: 4, SHELL: 5, BELLY: 6, JELLY: 7, SPOTS: 8 };
var TAU = Math.PI * 2;
var RIG3 = (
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
var VERT2 = (
  /* glsl */
  `attribute vec4 aCol; ${RIG3} varying vec3 vN,vW,vO,vC; varying float vPaint; varying float vShade;
  void main(){ vec3 p=position,n=normal; vO=position; vC=aCol.rgb; vPaint=aMeta.y; vShade=0.; if(!move(p,n)){ gl_Position=vec4(2.,2.,2.,1.); return; } if(int(aMeta.x+.5)==${9 /* Shade */})vShade=texelFetch(uPose,ivec2(4,int(aWho+.5)),0).y; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`
);
var HULL2 = (
  /* glsl */
  `${RIG3} uniform float uUnitPx,uInkPx; varying vec3 vW;
  void main(){ vec3 p=position,n=normal; if(!move(p,n)){ gl_Position=vec4(2.,2.,2.,1.); return; } vec4 w=modelMatrix*vec4(p,1.); n=normalize(mat3(modelMatrix)*n); float d=projectionMatrix[3][3]>.5?1.:distance(cameraPosition,w.xyz), z=texelFetch(uPose,ivec2(0,int(aWho+.5)),0).w; w.xyz+=n*clamp(uUnitPx*d*uInkPx*.8,.0008,.012+.012*min(z,1.)); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
);
var SEA2 = (
  /* glsl */
  `uniform float uSea,uNight; uniform vec3 uHaze;
  vec3 sea(vec3 c){ float deep=uSea-vW.y, far=distance(cameraPosition,vW); vec3 v=(cameraPosition-vW)/far, w=mix(vec3(.27,.59,.70),vec3(.09,.13,.31),uNight); if(deep>0.) c=mix(c,w,clamp(.10+deep*.30/max(.24,v.y),0.,.94)); return mix(c,uHaze,smoothstep(20.,120.,far)*.75); }`
);
var FRAG2 = (
  /* glsl */
  `varying vec3 vN,vW,vO,vC; varying float vPaint; varying float vShade; uniform vec3 uKey,uKeyCol,uShadeCol; ${SEA2}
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
var INK2 = (
  /* glsl */
  `varying vec3 vW; uniform vec3 uInk; ${SEA2} void main(){ gl_FragColor=vec4(sea(uInk),1.); }`
);

// src/world/ShoreLife.ts
var TAU2 = Math.PI * 2;

// src/world/Environment.ts
var seeded = (s) => () => {
  s = s * 1664525 + 1013904223 >>> 0;
  return s / 4294967296;
};

// src/world/beachProps.ts
var LEAF = "#6f9a45";
var LEAF2 = "#96b856";
var hull = (c, o = {}) => ({ c, ink: "hull", ...o });
var TAU3 = Math.PI * 2;
function palm(b, h = 4.4, lean = 0.9, seed = 0) {
  const at = (t) => [Math.sin(seed * 3 + t * 2.2) * 0.1 * t, h * t, lean * t * t], pts = Array.from({ length: 6 }, (_, i) => at(i / 5));
  pts[0][1] = -0.12;
  b.bar(pts, 0.115, hull("#a07a50", { fx: FX.GRAIN }), 7, 12);
  b.lathe([[0.24, -0.08], [0.19, 0.1], [0.12, 0.34]], 0, 0, 0, hull("#8f6a44", { fx: FX.GRAIN }), 8);
  for (let i = 2; i < 11; i++) {
    const p = at(i / 11.5), q = [];
    for (let k = 0; k < 7; k++) {
      const a = k / 6 * TAU3;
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
    const a = i / n * TAU3 + seed * 0.7, up = i % 3 === 0 ? 0.62 : i % 3 === 1 ? 0.34 : 0.1, len = (1.75 + 0.3 * Math.sin(i * 2.3 + seed)) * h / 4.4, s = Math.sin(a), c = Math.cos(a), rib = (t) => [len * t * (1 - 0.12 * t), len * (up * t * 1.5 - (0.62 + up * 0.55) * t * t)], rows = 12;
    const wide = (v2) => 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v2 * 0.94)), 0.7) * (Math.round(v2 * rows) % 2 ? 1 : 0.66), put = (u, v2) => {
      const [r, y] = rib(v2), w = (u * 2 - 1) * wide(v2), out = Math.abs(w);
      return [cx + s * (r - out * 0.25) + c * w, cy + 0.06 + y - out * 0.62, cz + c * (r - out * 0.25) - s * w];
    };
    b.surface(2, rows, (u, v2) => ({ p: put(u, v2), n: [s * 0.25 + c * (u - 0.5) * 0.9, 0.85, c * 0.25 - s * (u - 0.5) * 0.9], c: i % 2 ? LEAF : LEAF2 }), { fx: FX.LEAF });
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

// src/world/Speedway.ts
var WOOD = "#8a5532";
var DARK2 = "#5a3620";
var CREAM = "#f3e3c3";
var WALL = "#f4e6ca";
var RED = "#d1503a";
var WHITE = "#fbf3e4";
var TEAL = "#3f8f8c";
var ASPHALT = "#6b6670";
var STONE = "#cdbf9f";
var BLACK2 = "#2a2730";
var GOLD = "#f2b93f";
var LEAF3 = "#6f9a45";
var LEAF22 = "#9dbf58";
var grain = (c, o = {}) => ({ c, fx: FX.GRAIN, ...o });
var hull2 = (c, o = {}) => ({ c, ink: "hull", ...o });
var START2 = 0;
var GREEN = 5;
var NIGHT = 8;
var Signs = class {
  texture;
  uv = {};
  jobs = [];
  c;
  x = 0;
  y = 0;
  row = 0;
  W = 1024;
  H = 1024;
  constructor(cars) {
    const canvas = document.createElement("canvas");
    canvas.width = this.W;
    canvas.height = this.H;
    this.c = canvas.getContext("2d");
    const F = '"Nunito Variable","Segoe UI",sans-serif';
    const text = (s, x, y, size, col, max, align = "center", w = 900) => {
      const c = this.c;
      c.font = `${w} ${size}px ${F}`;
      c.textAlign = align;
      c.textBaseline = "middle";
      c.fillStyle = col;
      c.fillText(s, x, y, max);
    }, box = (x, y, w, h, col) => {
      this.c.fillStyle = col;
      this.c.fillRect(x, y, w, h);
    };
    const check = (x, y, w, h, n) => {
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) box(x + i * w / n, y + j * h / 2, w / n + 0.5, h / 2 + 0.5, (i + j) % 2 ? "#25222b" : "#fbf3e4");
    };
    this.add("speedway", 1e3, 110, (x, y, w, h) => {
      box(x, y, w, h, TEAL);
      check(x, y, 100, h, 4);
      check(x + w - 100, y, 100, h, 4);
      text("ABRASH SPEEDWAY", x + w / 2, y + h / 2 + 5, 78, "#fff3d6", w - 230);
    });
    this.add("finish", 1e3, 90, (x, y, w, h) => {
      box(x, y, w, h, "#25222b");
      check(x, y, 170, h, 6);
      check(x + w - 170, y, 170, h, 6);
      text("START  /  FINISH", x + w / 2, y + h / 2 + 5, 62, "#fff3d6", w - 370);
    });
    this.add("showroom", 640, 80, (x, y, w, h) => {
      box(x, y, w, h, "#7a4a2b");
      text("SHOWROOM", x + w / 2, y + h / 2 + 4, 60, "#ffe2a0", w - 60);
    });
    for (const [id, a, b] of [["ad1", RED, "BUILD"], ["ad2", TEAL, "TRAIN"], ["ad3", "#3d4a86", "DEPLOY"], ["ad4", GOLD, "RACE"]]) this.add(id, 230, 62, (x, y, w, h) => {
      box(x, y, w, h, a);
      text(b, x + w / 2, y + h / 2 + 3, 46, id === "ad4" ? "#3a2114" : "#fff3d6", w - 20);
    });
    cars.forEach((k, i) => this.add("car" + i, 320, 92, (x, y, w, h) => {
      box(x, y, w, h, "#fff6e2");
      box(x, y + h - 9, w, 9, RED);
      text(k.name, x + w / 2, y + 31, 38, "#2a1c12", w - 18);
      text(k.line, x + w / 2, y + 64, 21, "#7a4a2b", w - 18, "center", 800);
    }));
    this.add("arrow", 70, 92, (x, y, w, h) => {
      box(x, y, w, h, "#fff6e2");
      const c = this.c;
      c.strokeStyle = RED;
      c.lineWidth = 15;
      c.lineJoin = "miter";
      c.beginPath();
      c.moveTo(x + 18, y + 14);
      c.lineTo(x + 50, y + h / 2);
      c.lineTo(x + 18, y + h - 14);
      c.stroke();
    });
    this.jobs.forEach((f) => f());
    this.texture = new THREE9.CanvasTexture(canvas);
    this.texture.colorSpace = THREE9.NoColorSpace;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE9.LinearMipmapLinearFilter;
    this.texture.anisotropy = 4;
    void document.fonts?.ready.then(() => {
      this.jobs.forEach((f) => f());
      this.texture.needsUpdate = true;
    });
  }
  add(id, w, h, draw) {
    if (this.x + w + 6 > this.W) {
      this.x = 0;
      this.y += this.row + 6;
      this.row = 0;
    }
    const x = this.x + 3, y = this.y + 3;
    this.x += w + 6;
    this.row = Math.max(this.row, h);
    this.uv[id] = [x / this.W, 1 - (y + h) / this.H, (x + w) / this.W, 1 - y / this.H];
    this.jobs.push(() => draw(x, y, w, h));
  }
};
var Speedway = class {
  constructor(house, cars, high) {
    this.house = house;
    const U = house.uniforms, M = house.mats, keep = (o) => {
      this.own.push(o);
      return o;
    }, signs = new Signs(cars), dark = keep(new THREE9.DataTexture(new Uint8Array(4), 1, 1));
    dark.needsUpdate = true;
    keep(signs.texture);
    const size = high ? 2048 : 1024, rt = keep(shadowTarget(size)), cam = new THREE9.OrthographicCamera(-66, 66, 60, -60, 1, 200), key = U.uKey.value;
    cam.position.copy(key).multiplyScalar(90).add(new THREE9.Vector3(SPEEDWAY.cx - 2, 0, SPEEDWAY.cz));
    cam.lookAt(SPEEDWAY.cx - 2, 0, SPEEDWAY.cz);
    cam.updateMatrixWorld();
    const my = this.uniforms = { ...U, uShadow: { value: rt.depthTexture }, uShMat: { value: new THREE9.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) }, uShCfg: { value: new THREE9.Vector3(1 / size, 14e-4, 1) }, uAO: { value: dark }, uAORect: { value: new THREE9.Vector4(0, 0, 1, 1) }, uCast: { value: dark }, uCastRect: { value: new THREE9.Vector4(0, 0, 1, 1) }, uAtlas: { value: signs.texture }, uLamp: { value: this.lights } };
    const paint = (s) => keep(new THREE9.ShaderMaterial({ uniforms: my, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, defines: { ...s.defines }, side: s.side }));
    this.mats = { fill: paint(M.fill), decal: paint(M.decal) };
    const b = new MeshBatch((x, y, z, _nx, ny) => {
      const hall = HALL.wings.some((w) => x > HALL.x0 - 0.3 && x < HALL.x1 + 2.5 && z > w.z0 - 1 && z < w.z1 + 1) ? 0.62 * Math.min(1, 1 - Math.max(0, x - HALL.x1) / 2.8) * (0.7 + 0.3 * ny) : 0;
      let f = 0;
      for (const l of this.lamps) f = Math.max(f, 1 - Math.hypot(x - l[0], (y - 3) * 0.4, z - l[1]) / 15);
      return [hall, Math.max(0, f) ** 1.6 * 0.75, 0, 0, 0, 0, 0, 0, NIGHT];
    });
    this.land(b);
    this.bridge(b);
    this.road(b);
    this.showroom(b, signs.uv);
    this.furniture(b, signs.uv);
    this.roofs(b, signs.uv);
    const add = (g, m, order, close) => {
      const x = new THREE9.Mesh(keep(g), m);
      x.frustumCulled = false;
      x.matrixAutoUpdate = false;
      x.renderOrder = order;
      this.group.add(x);
      if (close) this.near.push(x);
      return x;
    }, fill = MeshBatch.geometry(b.fill);
    const top = b.zones[0], drawn = add(fill, this.mats.fill, 0.42, false), lines = b.edgeGeometry(), all = lines.instanceCount;
    this.hulls = add(MeshBatch.geometry(b.hull), M.hull, 0.42, true);
    const ink = add(lines, M.edge, 0.42, true);
    this.boards = add(MeshBatch.geometry(b.decals), this.mats.decal, 0.42, true);
    this.lift = (off) => {
      for (const [q, n] of [[drawn, top.fill], [this.hulls, top.hull], [this.boards, top.decal]]) q.geometry.setDrawRange(0, off ? n : Infinity);
      ink.geometry.instanceCount = off ? top.edge : all;
    };
    this.grass = add(this.meadow(), keep(new THREE9.ShaderMaterial({ uniforms: my, vertexShader: GRASS_VERT, fragmentShader: GRASS_FRAG, side: THREE9.DoubleSide })), 1, true);
    this.tufts = this.grass.geometry.instanceCount;
    {
      const x = new THREE9.Mesh(fill, M.depth);
      x.frustumCulled = false;
      this.scene.add(x);
      const r = house.renderer, was = r.getRenderTarget();
      r.setRenderTarget(rt);
      r.clear();
      r.render(this.scene, cam);
      r.setRenderTarget(was);
    }
    house.group.add(this.group);
  }
  house;
  group = new THREE9.Group();
  uniforms;
  mats;
  near = [];
  own = [];
  scene = new THREE9.Scene();
  lights = new Float32Array(LIGHT_SLOTS * 4);
  ball = new THREE9.Sphere(new THREE9.Vector3(SPEEDWAY.cx - 3, 1, SPEEDWAY.cz), 74);
  pyramid = new THREE9.Frustum();
  m = new THREE9.Matrix4();
  grass;
  tufts;
  /** close enough for ink and small things */
  detail = true;
  hulls;
  boards;
  /** Takes the roofs off, or puts them back. */
  lift;
  /* ================= building ================= */
  lamps = [0.03, 0.115, 0.2, 0.29, 0.375, 0.46, 0.545, 0.63, 0.72, 0.81, 0.9, 0.965].map((at, i) => {
    const p = placeAt(at, (i % 2 ? 1 : -1) * (HALF + 2.4));
    return [p.x, p.z];
  }).filter(([x, z]) => x > YARD.x1 + 1 && Math.abs(trackAt(x, z).side) > HALF + 1.2);
  land(b) {
    const rows = [[1, -0.05, "#8fae4e"], [0.9, -0.03, "#93b252"], [0.7, -0.03, "#93b252"], [0.5, -0.03, "#93b252"], [0.25, -0.03, "#93b252"], [0, -0.03, "#93b252"]], n = 120, inner = (a) => {
      let k = 0.9;
      for (let i = 0; i < 6; i++) {
        const [x, z] = ringAt(SPEEDWAY, a, k);
        k += (farShore(x, z) - RIM) / 54;
      }
      return ringAt(SPEEDWAY, a, k);
    }, rim = Array.from({ length: n + 1 }, (_, i) => inner(i / n * Math.PI * 2));
    b.surface(n, rows.length - 1, (u, v2) => {
      const [k, y, c] = rows[Math.round(v2 * (rows.length - 1))], [x, z] = rim[Math.round(u * n)];
      return { p: [SPEEDWAY.cx + (x - SPEEDWAY.cx) * k, y, SPEEDWAY.cz + (z - SPEEDWAY.cz) * k], n: [0, 1, 0], c };
    }, { fx: FX.GRASS });
    const tilt = (x, z) => {
      const d = 0.2, gx = (sandAt(x + d, z) - sandAt(x - d, z)) / (2 * d), gz = (sandAt(x, z + d) - sandAt(x, z - d)) / (2 * d), l = Math.hypot(gx, 1, gz);
      return [-gx / l, 1 / l, -gz / l];
    };
    b.surface(n, 14, (u, v2) => {
      const a = u * Math.PI * 2, [x0, z0] = rim[Math.round(u * n)], [x1, z1] = ringAt(SPEEDWAY, a, 1.12), t = 1 - v2, x = x1 + (x0 - x1) * t, z = z1 + (z0 - z1) * t;
      return { p: [x, t > 0.999 ? -0.1 : sandAt(x, z), z], n: tilt(x, z), c: "#ecd09a" };
    }, { fx: FX.SAND });
  }
  /** The road out of the garage: level over the sand, a stone arch over the sea. */
  bridge(b) {
    const { z, half, w0, w1, x0, x1 } = BRIDGE, a = 20.2, e2 = YARD.x0 + 0.02, n = 70, at = (u) => a + (e2 - a) * u, ease = (x, p, q) => {
      const k = Math.min(1, Math.max(0, (x - p) / (q - p)));
      return k * k * (3 - 2 * k);
    }, wide = (x) => 1.95 + (half - 1.95) * ease(x, 20.4, 25.5), slope = (x) => (deckAt(x + 0.1) - deckAt(x - 0.1)) / 0.2, C = { fx: FX.ROAD };
    const strip = (p, q, c, y2 = 0.014) => b.surface(n, 1, (u, v2) => {
      const x = at(u), s = slope(x), l = Math.hypot(1, s), w = wide(x), k = v2 ? q : p;
      return { p: [x, deckAt(x) + y2, z + (Math.abs(k) >= 1 ? k * w : k * (w - 0.32 * ease(x, 20.6, 24)))], n: [-s / l, 1 / l, 0], c };
    }, C);
    strip(-1, -0.9999, WHITE);
    strip(0.9999, 1, WHITE);
    strip(-0.9999, 0.9999, ASPHALT);
    b.box(1.6, 0.02, 3.9, 19.9, -4e-3, z, { c: ASPHALT, fx: FX.ROAD, ink: "none" });
    for (let x = 23; x < e2 - 1.4; x += 3) {
      const y2 = (deckAt(x) + deckAt(x + 1.4)) / 2;
      b.at(x + 0.7, y2 + 0.022, z, 0, () => b.box(1.4, 6e-3, 0.14, 0, 0, 0, { c: "#ffe2a0", ink: "none" }), 0, Math.atan(slope(x + 0.7)));
    }
    for (const s of [-1, 1]) for (const [p, q] of [[22, w0 + 1.4], [w1 - 1.4, 55]]) b.surface(16, 3, (u, v2) => {
      const x = p + (q - p) * u;
      return { p: [x, deckAt(x) - v2 * 3 * 0.55, z + s * (half + v2 * 3)], n: [0, 0.876, s * 0.48], c: "#ecd09a" };
    }, { fx: FX.SAND });
    const wall = STONE, y = (x) => deckAt(x);
    for (const s of [-1, 1]) {
      const zi = z + s * half, zo = z + s * (half + 0.34), m = 36, X = (u) => w0 + (w1 - w0) * u;
      b.surface(m, 1, (u, v2) => ({ p: [X(u), y(X(u)) + v2 * 0.62, zi], n: [0, 0, -s], c: "#dccfae" }), { fx: FX.PAVING });
      b.surface(m, 1, (u, v2) => ({ p: [X(u), y(X(u)) + 0.62, v2 ? zo : zi], n: [0, 1, 0], c: "#e6dabb" }), {});
      const under = (x) => {
        const k = (x - x0) / (x1 - x0), p = k * 3 % 1;
        return k < 0.07 || k > 0.93 ? -2.4 : Math.min(y(x) - 0.28, -1.5 + 2.35 * Math.sqrt(Math.max(0, 1 - ((p - 0.5) / 0.42) ** 2)));
      };
      b.surface(110, 2, (u, v2) => {
        const x = X(u), t = y(x) + 0.62;
        return { p: [x, v2 === 0 ? under(x) : v2 < 1 ? y(x) - 0.1 : t, zo], n: [0, 0, s], c: v2 ? wall : "#b3a585" };
      }, { fx: FX.PAVING });
      b.polyline(Array.from({ length: 23 }, (_, i) => [X(i / 22), y(X(i / 22)) + 0.62, zo]));
      b.polyline(Array.from({ length: 23 }, (_, i) => [X(i / 22), y(X(i / 22)) + 0.62, zi]), false, true);
      b.polyline(Array.from({ length: 111 }, (_, i) => [X(i / 110), under(X(i / 110)), zo + s * 0.01]), false, true);
      for (const x of [w0, (w0 + w1) / 2, w1]) {
        b.box(0.56, 1, 0.56, x, y(x) - 0.1, z + s * (half + 0.17), { c: "#d8caa6", top: "#e9dfc4" });
        b.cyl(0.05, 0.05, 0.5, x, y(x) + 0.9, z + s * (half + 0.17), hull2(BLACK2), 6);
        b.box(0.24, 0.28, 0.24, x, y(x) + 1.38, z + s * (half + 0.17), { c: "#ffe2a0", glow: 0.85, lamp: NIGHT + 2 });
        b.box(0.32, 0.06, 0.32, x, y(x) + 1.66, z + s * (half + 0.17), { c: BLACK2 });
      }
      for (let k = 0; k < 3; k++) b.surface(8, 1, (u, v2) => {
        const q = (u - 0.5) * 0.84, x = x0 + (x1 - x0) * (k + 0.5 + q) / 3;
        return { p: [x, Math.min(y(x) - 0.28, -1.5 + 2.35 * Math.sqrt(Math.max(0, 1 - (q / 0.42) ** 2))), z + (v2 ? 1 : -1) * (half + 0.3)], n: [0, -1, 0], c: "#a89b7e" };
      }, {});
      this.house.collisions.addRect(w0 - 0.28, Math.min(zi, zo), w1 + 0.28, Math.max(zi, zo));
    }
  }
  road(b) {
    const T2 = TRACK, n = SAMPLES / 2, P = (i, side, y) => {
      const k = i * 2 % SAMPLES;
      return [T2.x[k] + T2.dz[k] * side, y, T2.z[k] - T2.dx[k] * side];
    }, up = [0, 1, 0];
    const line = new Float32Array(SAMPLES);
    for (let i = 0; i < SAMPLES; i++) {
      let s = 0;
      for (let o = -14; o <= 14; o++) s += T2.bend[(i + o + SAMPLES) % SAMPLES];
      line[i] = Math.max(-1, Math.min(1, s / 29 * 16)) * (HALF - 1.7);
    }
    const cross = [-HALF, -HALF + 0.22, -HALF + 0.2201, -3, -1.9, -0.9, 0, 0.9, 1.9, 3, HALF - 0.2201, HALF - 0.22, HALF], mix = (t) => t > 0.66 ? "#5a5560" : t > 0.33 ? "#635e68" : ASPHALT;
    b.surface(n, cross.length - 1, (u, v2) => {
      const i = Math.round(u * n), s = cross[Math.round(v2 * (cross.length - 1))], edge = Math.abs(s) > HALF - 0.2201 && Math.abs(s) >= HALF - 0.22;
      return { p: P(i, s, 0.016), n: up, c: edge ? WHITE : mix(1 - Math.abs(s - line[i * 2 % SAMPLES]) / 1.7) };
    }, { fx: FX.ROAD });
    const curb = (from, to, side) => {
      for (let i = from; i < to; i++) {
        const c = i % 2 ? RED : WHITE, s0 = side * HALF, s1 = side * (HALF + 0.8), a = P(i, s0, 0.018), d = P(i + 1, s0, 0.018), e2 = P(i, s1, 0.075), f = P(i + 1, s1, 0.075), g = P(i, s1 + side * 0.1, -0.04), h = P(i + 1, s1 + side * 0.1, -0.04);
        b.surface(1, 2, (u, v2) => ({ p: v2 === 0 ? u ? d : a : v2 < 1 ? u ? f : e2 : u ? h : g, n: up, c }), {});
        if (i === from) b.polyline([a, e2], false, true);
        b.polyline([e2, f], false, true);
      }
    };
    for (const side of [-1, 1]) {
      let from = -1;
      for (let i = 0; i <= n; i++) {
        const k = i * 2 % SAMPLES, in_ = T2.bend[k] * side > 0.035, out = T2.bend[(k + SAMPLES - 14) % SAMPLES] * side < -0.055 && T2.bend[(k + 6) % SAMPLES] * side > -0.075, on = i < n && (in_ || out);
        if (on && from < 0) from = i;
        if (!on && from >= 0) {
          if (i - from > 3) curb(from, i, side);
          from = -1;
        }
      }
    }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 14; i++) {
      const p = placeAt(0, -HALF + 0.25 + (i + 0.5) * (2 * HALF - 0.5) / 14);
      b.at(p.x, 0.026, p.z, p.yaw, () => b.box((2 * HALF - 0.5) / 14, 4e-3, 0.62, 0, 0, (j - 0.5) * 0.62, { c: (i + j) % 2 ? BLACK2 : WHITE, ink: "none" }));
    }
    for (let i = 0; i < 8; i++) {
      const p = gridSpot(i);
      b.at(p.x, 0.026, p.z, p.yaw, () => {
        b.box(2.7, 4e-3, 0.16, 0, 0, 2.75, { c: WHITE, ink: "none" });
        for (const s of [-1, 1]) b.box(0.14, 4e-3, 1, s * 1.35, 0, 2.3, { c: WHITE, ink: "none" });
      });
    }
    b.slab(YARD.x0, YARD.z0, YARD.x1, YARD.z1, 4e-3, { c: "#b9ae9c", fx: FX.CONCRETE, seg: 3 });
  }
  /** Two halls full of cars, with the road running through between them. */
  showroom(b, uv) {
    const { x0, x1, wings } = HALL, col = this.house.collisions, eave = 3.35, ridge = 5.5, xm = (x0 + x1) / 2, over = 0.9;
    for (const [wi, w] of wings.entries()) {
      const { z0, z1, bays } = w, zc = (z0 + z1) / 2, l = z1 - z0, step = l / bays;
      b.slab(x0, z0, x1, z1, 0.05, { c: "#e9d9b6", fx: FX.TILES, seg: 2 });
      b.box(x1 - x0 + 0.16, 0.05, l + 0.16, xm, -0.03, zc, { c: "#b98a5c", ink: "thin" });
      const y0 = 0.75, y1 = 2.55;
      b.box(0.16, y0, l, x0, 0, zc, { c: WALL, ink: "none" });
      b.box(0.16, eave - y1, l, x0, y1, zc, { c: WALL, ink: "none", bottom: true });
      for (let i = 0; i <= bays; i++) {
        const z = z0 + i * step;
        b.box(0.34, eave, 0.34, x0, 0, z, grain(WOOD));
        b.box(0.3, eave, 0.3, x1, 0, z, grain(WOOD));
        b.box(0.46, 0.22, 0.46, x1, 0, z, { c: STONE });
        col.add(x1, z, 0.34, 0.34);
        if (i < bays) {
          const c = z + step / 2;
          b.box(0.1, 0.08, step, x0, y0, c, grain(DARK2, { ink: "thin" }));
          b.box(0.08, y1 - y0, 0.06, x0, y0, c, grain(DARK2, { ink: "thin" }));
          for (const s of [-1, 1]) b.bar([[x1, eave - 0.75, z + (s > 0 ? 0 : step)], [x1, eave - 0.06, z + (s > 0 ? 0.7 : step - 0.7)]], 0.06, grain(WOOD, { ink: "hull" }), 5);
        }
      }
      const end = wi ? z1 : z0;
      b.box(x1 - x0, eave, 0.16, xm, 0, end, { c: WALL });
      col.addRect(x0, end - 0.1, x1, end + 0.1);
      col.addRect(x0 - 0.1, z0, x0 + 0.1, z1);
      this.house.farBlocks.push({ x0: x0 - over, y0: eave - 0.1, z0: z0 - 0.6, x1: x1 + over, y1: ridge, z1: z1 + 0.6, on: true, wall: false }, { x0: x0 - 0.1, y0: 0, z0, x1: x0 + 0.1, y1: eave, z1, on: true, wall: false }, { x0, y0: 0, z0: end - 0.1, x1, y1: eave, z1: end + 0.1, on: true, wall: false });
    }
    BAYS.forEach((p, i) => {
      const z = p.z - 1.55, x = x1 - 0.35;
      b.at(x, 0, z, Math.PI / 2, () => {
        b.cyl(0.16, 0.15, 0.04, 0, 0.03, 0, hull2(BLACK2), 10);
        b.bar([[0, 0.05, 0], [0, 0.92, 0]], 0.025, hull2(BLACK2), 5);
        b.at(0, 0.98, 0.02, 0, () => {
          b.box(0.9, 0.3, 0.04, 0, -0.03, 0, grain(DARK2, { bottom: true }));
          b.decal(0.84, 0.245, 0, 0.12, 0.024, uv["car" + i], 0.12);
        }, -0.5);
      });
      Object.assign(col.add(x, z, 0.3, 0.5), { top: 1.1 });
    });
    const zg = BRIDGE.z, xg = x0 + 0.4;
    for (const s of [-1, 1]) {
      const z = zg + s * 3.32;
      b.box(0.5, 5, 0.34, xg, 0, z, grain(WOOD));
      b.box(0.7, 0.4, 0.5, xg, 0, z, { c: STONE });
      col.add(xg, z, 0.5, 0.34);
    }
  }
  /** Built last, so that the dollhouse view can leave them out and look into the halls. */
  roofs(b, uv) {
    const { x0, x1, wings } = HALL, eave = 3.35, ridge = 5.5, xm = (x0 + x1) / 2, over = 0.9, zg = BRIDGE.z, xg = x0 + 0.4;
    b.begin("roofs");
    for (const { z0, z1, bays } of wings) {
      const zc = (z0 + z1) / 2, l = z1 - z0, step = l / bays;
      b.box(0.34, 0.34, l + 0.5, x1, eave - 0.06, zc, grain(DARK2, { bottom: true }));
      b.box(0.34, 0.3, l + 0.5, x0, eave - 0.06, zc, grain(DARK2, { bottom: true }));
      for (const s of [-1, 1]) {
        const xe = s > 0 ? x1 + over : x0 - over, ye = eave - 0.1, h = ridge - ye, r = Math.hypot(xe - xm, h), nx = s * h / r, ny = Math.abs(xe - xm) / r;
        b.surface(Math.round(l / 1.6), 4, (u, v2) => ({ p: [xe + (xm - xe) * v2, ye + h * v2 + 0.1, z0 - 0.7 + (l + 1.4) * u], n: [nx, ny, 0], c: "#c9593c" }), { fx: FX.SHINGLE });
        b.surface(Math.round(l / 1.6), 2, (u, v2) => ({ p: [xe + (xm - xe) * v2, ye + h * v2, z0 - 0.7 + (l + 1.4) * u], n: [-nx, -ny, 0], c: "#c99a63" }), { fx: FX.PLANKS });
        b.at(xe, ye - 0.02, zc, 0, () => b.box(0.1, 0.2, l + 1.4, 0, 0, 0, { c: "#a9442c", bottom: true }));
      }
      b.bar([[xm, ridge + 0.14, z0 - 0.8], [xm, ridge + 0.14, z1 + 0.8]], 0.16, hull2("#a9442c"), 8);
      for (const z of [z0 - 0.7, z1 + 0.7]) b.polyline([[x0 - over, eave, z], [xm, ridge + 0.1, z], [x1 + over, eave, z]]);
      for (const [z, s] of [[z0, -1], [z1, 1]]) b.extrude([[x0, eave], [x1, eave], [xm, ridge - 0.05]], 0.14, 0, 0, z, { c: CREAM, ink: s ? "thin" : "none" });
      for (let i = 1; i < bays; i++) {
        const z = z0 + i * step;
        b.box(x1 - x0, 0.2, 0.16, xm, eave - 0.02, z, grain(WOOD, { ink: "thin", bottom: true }));
      }
      for (let i = 0; i < bays; i++) {
        const z = z0 + (i + 0.5) * step;
        for (const x of [xm - 1.6, xm + 1.6]) {
          b.bar([[x, eave + 0.9, z], [x, eave - 0.15, z]], 0.015, { c: BLACK2, ink: "none" }, 4);
          b.lathe([[0.34, 0], [0.3, 0.05], [0.08, 0.22], [0, 0.24]], x, eave - 0.4, z, hull2(TEAL), 12);
          b.ball(0.12, 0.1, 0.12, x, eave - 0.38, z, { c: "#ffe2a0", glow: 0.9, ink: "none", lamp: NIGHT + 1 }, 0, 6);
        }
      }
      b.at(x1 + over + 0.06, eave + 0.02, zc, Math.PI / 2, () => {
        b.box(6.7, 0.86, 0.1, 0, 0, 0, grain(DARK2));
        b.decal(6.5, 0.7, 0, 0.43, 0.056, uv.showroom, 0.15);
      });
    }
    b.box(0.55, 1.1, 7.5, xg, 4.55, zg, grain(DARK2, { bottom: true }));
    for (const s of [-1, 1]) b.at(xg + s * 0.29, 5.1, zg, s * Math.PI / 2, () => b.decal(7.2, 0.8, 0, 0, 0, uv.speedway, 0.2));
    for (const s of [-1, 1]) b.surface(6, 1, (u, v2) => ({ p: [xg + s * (v2 ? 0 : 0.8), v2 ? 6.1 : 5.62, zg - 4.1 + 8.2 * u], n: [s * 0.5, 0.86, 0], c: "#c9593c" }), { fx: FX.SHINGLE });
    b.polyline([[xg - 0.8, 5.62, zg - 4.1], [xg, 6.1, zg - 4.1], [xg + 0.8, 5.62, zg - 4.1]]);
    b.polyline([[xg - 0.8, 5.62, zg + 4.1], [xg, 6.1, zg + 4.1], [xg + 0.8, 5.62, zg + 4.1]]);
    for (const s of [-1, 1]) b.edge(xg + s * 0.8, 5.62, zg - 4.1, xg + s * 0.8, 5.62, zg + 4.1);
    b.edge(xg, 6.1, zg - 4.1, xg, 6.1, zg + 4.1);
  }
  /** Everything round the track. */
  furniture(b, uv) {
    const col = this.house.collisions, on = (at, side, fn, turn = 0) => {
      const p = placeAt(at, side);
      b.at(p.x, 0, p.z, p.yaw + turn, fn);
      return p;
    };
    on(0, 0, () => {
      const w = HALF + 1.5;
      for (const s of [-1, 1]) {
        for (const d of [-0.3, 0.3]) b.box(0.12, 5.4, 0.12, s * w, 0, d, { c: "#e8e2d4" });
        for (let y = 0.5; y < 5; y += 0.9) {
          b.bar([[s * w, y, -0.3], [s * w, y + 0.9, 0.3]], 0.03, { c: "#e8e2d4", ink: "none" }, 4);
        }
        b.box(0.7, 0.3, 1.1, s * w, 0, 0, { c: STONE });
      }
      b.box(2 * w + 0.5, 1.05, 0.5, 0, 5, 0, { c: BLACK2, bottom: true });
      b.decal(2 * w, 0.9, 0, 5.52, 0.256, uv.finish, 0.25);
      b.at(0, 0, 0, Math.PI, () => {
        b.decal(2 * w, 0.9, 0, 5.52, 0.256, uv.finish, 0.25);
        b.box(3.7, 0.72, 0.16, 0, 4.22, 0.1, { c: BLACK2, bottom: true });
        for (let i = 0; i < 5; i++) {
          const x = (i - 2) * 0.7;
          b.ball(0.25, 0.25, 0.06, x, 4.58, 0.2, { c: "#ff3b2a", glow: 1, ink: "none", lamp: START2 + i + 1 }, 0, 9);
        }
        b.box(3.7, 0.12, 0.14, 0, 4.06, 0.1, { c: "#5dff7a", glow: 1, lamp: GREEN + 1, bottom: true });
      });
    });
    for (const s of [-1, 1]) {
      const p = placeAt(0, s * (HALF + 1.5));
      col.add(p.x, p.z, 0.7, 1);
    }
    {
      const z0 = -4, z1 = 18, x = 86.6, l = z1 - z0, zc = (z0 + z1) / 2;
      b.at(x, 0, zc, -Math.PI / 2, () => {
        for (let i = 0; i < 4; i++) b.box(l, 0.45 + i * 0.45, 0.95, 0, 0, -i * 0.95, { c: "#d8c9a4", top: ["#d1503a", "#f3e3c3", "#3f8f8c", "#f2b93f"][i], seg: 4 });
        for (const s of [-1, 0, 1]) b.bar([[s * l * 0.46, 1.8, -3.2], [s * l * 0.46, 4.4, -3.2]], 0.07, hull2(BLACK2), 6);
        for (let k = 0; k < 11; k++) {
          const w = l / 11, q = -l / 2 + w * (k + 0.5);
          b.surface(1, 4, (u, v2) => ({ p: [q + (u - 0.5) * w, 4.4 + 0.25 * Math.sin(v2 * 2.6) - v2 * 0.25, -3.8 + v2 * 4.4], n: [0, 0.97, 0.22], c: k % 2 ? WHITE : RED }), {});
        }
        b.polyline([[-l / 2, 4.4, -3.8], [l / 2, 4.4, -3.8], [l / 2, 4.28, 0.6], [-l / 2, 4.28, 0.6]], true);
        const r2 = seeded(11), look = ["#d1503a", "#3f8f8c", "#f2b93f", "#6d58b0", "#5b86b8", "#e8896a", "#7f9a4a"];
        for (let i = 0; i < 4; i++) for (let k = 0; k < 13; k++) {
          if (r2() < 0.42) continue;
          const u = -l / 2 + 1 + k * (l - 2) / 12 + (r2() - 0.5) * 0.5, y = 0.45 + i * 0.45, z = -i * 0.95 - 0.1, c = look[Math.floor(r2() * 7)];
          b.lathe([[0.21, 0], [0.23, 0.2], [0.15, 0.52], [0.07, 0.6]], u, y, z, hull2(c), 8);
          b.ball(0.155, 0.16, 0.155, u, y + 0.74, z, hull2("#f3c49a"), 0, 6);
          b.ball(0.17, 0.13, 0.17, u, y + 0.81, z - 0.02, { c: ["#4a2f1f", "#25222b", "#c98a3a"][Math.floor(r2() * 3)], ink: "none" }, 0, 6);
        }
      });
      for (let i = 0; i < 4; i++) Object.assign(col.addRect(x + i * 0.95 - 0.47, z0, x + i * 0.95 + 0.47, z1), { top: 0.45 + i * 0.45, flat: true });
    }
    {
      let last = -99;
      const T2 = TRACK;
      for (let i = 0; i < SAMPLES; i += 2) {
        const k = T2.bend[i];
        if (Math.abs(k) < 0.072 || i - last < 5) continue;
        const s = -Math.sign(k), p = placeAt(i / SAMPLES, s * (HALF + 3.1));
        if (farShore(p.x, p.z) < RIM - 0.5 || Math.abs(trackAt(p.x, p.z).side) < HALF + 1.6) continue;
        last = i;
        b.at(p.x, 0, p.z, p.yaw, () => {
          for (const z of [-1.05, -0.35, 0.35, 1.05]) for (let y = 0; y < 3; y++) b.lathe([[0.18, 0], [0.33, 0.02], [0.36, 0.13], [0.33, 0.24], [0.18, 0.26]], 0, y * 0.26, z, { c: (y + Math.round(z + 2)) % 3 ? BLACK2 : WHITE, ink: "hull" }, 10);
        });
        col.add(p.x, p.z, 0.9 + 2 * Math.abs(Math.sin(p.yaw)), 0.9 + 2 * Math.abs(Math.cos(p.yaw)));
        if (i / 2 % 3 === 0) {
          const q = placeAt(i / SAMPLES, s * (HALF + 4.2));
          if (farShore(q.x, q.z) > 2) b.at(q.x, 0, q.z, q.yaw + Math.PI, () => {
            for (const x of [-0.6, 0.6]) b.bar([[x, 0, 0], [x, 1.5, 0]], 0.04, { c: BLACK2, ink: "none" }, 5);
            b.box(1.7, 1, 0.06, 0, 0.9, 0, { c: DARK2, bottom: true });
            const u = uv.arrow;
            for (const x of [-0.4, 0.4]) b.decal(0.74, 0.92, x, 1.4, 0.034, s > 0 ? u : [u[2], u[1], u[0], u[3]], 0.1);
          });
        }
      }
    }
    [[0.055, 1], [0.085, 1], [0.115, 1], [0.7, -1], [0.735, -1], [0.77, -1], [0.805, -1], [0.33, 1], [0.36, 1]].forEach(([at, s], i) => {
      const p = on(at, s * (HALF + 2.2), () => {
        b.box(3.4, 0.95, 0.1, 0, 0, 0, { c: DARK2 });
        for (const r2 of [0, Math.PI]) b.at(0, 0.49, 0, r2, () => b.decal(3.3, 0.88, 0, 0, 0.056, uv["ad" + (i % 4 + 1)], 0.08));
      }, Math.PI / 2);
      Object.assign(col.add(p.x, p.z, 0.3 + 3.1 * Math.abs(Math.sin(p.yaw)), 0.3 + 3.1 * Math.abs(Math.cos(p.yaw))), { top: 0.95 });
    });
    for (const [x, z] of this.lamps) {
      b.cyl(0.14, 0.1, 0.3, x, 0, z, hull2(BLACK2), 8);
      const t = trackAt(x, z), p = placeAt(t.at), dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      b.bar([[x, 0.2, z], [x, 4.6, z], [x + ux * 0.5, 5.2, z + uz * 0.5], [x + ux * 1.3, 5.3, z + uz * 1.3]], 0.06, hull2("#4a4650"), 6);
      b.ball(0.34, 0.12, 0.34, x + ux * 1.4, 5.25, z + uz * 1.4, { c: "#fff0c0", glow: 0.95, ink: "hull", lamp: NIGHT + 2 }, 0, 7);
      col.add(x, z, 0.3, 0.3);
    }
    for (let i = 0; i < 7; i++) {
      const z = 23 - i * 6.2, x = YARD.x1 + 0.5;
      if (Math.abs(z - BRIDGE.z) < 5.4) continue;
      b.bar([[x, 0, z], [x, 4.6, z]], 0.035, hull2(WHITE), 5);
      b.surface(6, 2, (u, v2) => ({ p: [x, 4.5 - v2 * 0.85 - 0.1 * Math.sin(u * 5), z - u * 1.4 + 0], n: [1, 0, 0], c: [RED, GOLD, TEAL, "#6d58b0"][i % 4] }), {});
      b.polyline([[x, 4.5, z], [x, 4.42, z - 0.7], [x, 4.6, z - 1.4], [x, 3.75, z - 1.4], [x, 3.57, z - 0.7], [x, 3.65, z]], true, true);
      col.add(x, z, 0.12, 0.12);
    }
    const clear = (x, z, r2) => farShore(x, z) > RIM + r2 && Math.abs(trackAt(x, z).side) > HALF + 1.4 + r2 && !(x > YARD.x0 - r2 && x < YARD.x1 + r2 && z > YARD.z0 - r2 && z < YARD.z1 + r2) && !(x > 84 - r2 && x < 91 + r2 && z > -5 - r2 && z < 19 + r2) && col.free(x, z, r2 + 0.4);
    const tree = (x, z, s, c, t) => {
      const h = 2.2 * s;
      b.bar([[x, 0, z], [x + 0.12 * s, h * 0.6, z], [x - 0.05, h * 1.2, z + 0.08]], 0.17 * s, hull2("#7d5334"), 7);
      for (const [dx, dy, dz, r2] of [[0, 1.35, 0, 1.25], [0.85, 1.05, 0.25, 0.85], [-0.8, 1.1, -0.2, 0.9], [0.1, 1.05, 0.85, 0.8], [-0.1, 1.95, -0.1, 0.85]]) b.ball(r2 * s, r2 * 0.82 * s, r2 * s, x + dx * s, h * dy, z + dz * s, { c, top: t, fx: FX.LEAF, ink: "hull" }, 0.09, 8);
      col.add(x, z, 0.42 * s, 0.42 * s);
    };
    const r = seeded(23);
    let trees = 0;
    for (let q = 0; q < 900 && trees < 20; q++) {
      const x = 58 + r() * 106, z = -34 + r() * 78, s = 0.85 + r() * 0.55;
      if (!clear(x, z, 1.7) || this.stood.some((p) => Math.hypot(p[0] - x, p[1] - z) < 7)) continue;
      this.stood.push([x, z]);
      trees++;
      const k = Math.floor(r() * 4);
      tree(x, z, s, ["#6f9a45", "#7f9f3e", "#5f8f4a", "#d98a3a"][k], ["#9dbf58", "#b0c564", "#8fb552", "#f0b455"][k]);
    }
    for (let q = 0, n = 0; q < 600 && n < 22; q++) {
      const x = 56 + r() * 110, z = -38 + r() * 86, s = 0.8 + r() * 0.6;
      if (!clear(x, z, 0.9) || this.stood.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3)) continue;
      this.stood.push([x, z]);
      n++;
      for (const [dx, dz, k] of [[0, 0, 0.5], [0.4, 0.1, 0.36], [-0.38, 0.08, 0.4]]) b.ball(k * s, k * 0.8 * s, k * s, x + dx * s, k * 0.55 * s, z + dz * s, { c: LEAF3, top: LEAF22, fx: FX.LEAF, ink: "hull" }, 0.1, 7);
      Object.assign(col.add(x, z, 1 * s, 0.7 * s), { top: 0.6 * s });
    }
    [[52.2, -7.5, 1.4], [51.6, 13.5, 1.9], [54, 34, 2.4], [97, 49, 0.2], [135, -36.5, 3.4], [163, 9, 1.5], [158, 43, 0.8]].forEach(([x, z, yaw], i) => {
      b.at(x, groundAt(x, z), z, yaw, () => palm(b, 4.2 + i % 3 * 0.4, 1, i * 1.3));
      col.add(x, z, 0.34, 0.34);
    });
  }
  stood = [];
  /** Tufts of grass and flowers beside the track. */
  meadow() {
    const rnd = seeded(41), at = [], tint = [], greens = ["#86a848", "#9dbb55", "#79a045", "#b0c564"], blooms = ["#fff3d6", "#f7b2bd", "#ffd86b", "#ef7f6a", "#cdb7f5"];
    for (let i = 0, q = 0; i < 3400 && q < 3e4; q++) {
      const x = SPEEDWAY.cx + (rnd() * 2 - 1) * SPEEDWAY.rx, z = SPEEDWAY.cz + (rnd() * 2 - 1) * SPEEDWAY.rz;
      if (farShore(x, z) < RIM + 0.2 || paved(x, z) || Math.abs(trackAt(x, z).side) < HALF + 1 || !this.house.collisions.free(x, z, 0.02)) continue;
      const patch = Math.sin(x * 0.33) + Math.sin(z * 0.37 + 1.3) + Math.sin((x + z) * 0.19);
      if (patch < -0.1 + rnd() * 0.8) continue;
      const flower = rnd() < 0.14, c = hex(flower ? blooms[Math.floor((Math.sin(x * 0.2) + Math.cos(z * 0.25) + 2 + rnd() * 1.2) * 1.05) % 5] : greens[Math.floor(rnd() * 4)]);
      at.push(x, z, 0.19 + rnd() * 0.2, rnd());
      tint.push(c[0], c[1], c[2], flower ? 1 : 0);
      i++;
    }
    const g = new THREE9.InstancedBufferGeometry(), P = [], I = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257, r = 0.2 + 0.06 * (i % 2), h = 0.72 + 0.28 * (i * 3 % 5) / 4, s = Math.sin(a), c = Math.cos(a), n = P.length / 3;
      P.push(s * 0.1 - c * 0.09, 0, c * 0.1 + s * 0.09, s * 0.1 + c * 0.09, 0, c * 0.1 - s * 0.09, s * r * 1.7, h, c * r * 1.7);
      I.push(n, n + 1, n + 2);
    }
    for (let i = 0; i < 5; i++) {
      const n = P.length / 3, a = i * 1.257, b = a + 1;
      P.push(0, 3.1, 0, Math.sin(a) * 0.26, 3.22, Math.cos(a) * 0.26, Math.sin(b) * 0.26, 3.22, Math.cos(b) * 0.26);
      I.push(n, n + 1, n + 2);
    }
    g.setAttribute("position", new THREE9.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    g.setAttribute("aAt", new THREE9.InstancedBufferAttribute(new Float32Array(at), 4));
    g.setAttribute("aTint", new THREE9.InstancedBufferAttribute(new Float32Array(tint), 4));
    g.instanceCount = at.length / 4;
    return g;
  }
  /* ================= every frame ================= */
  /** The start lights: how many red ones burn, and the green bar. */
  signal(red, green) {
    for (let i = 0; i < 5; i++) this.lights[(START2 + i) * 4 + 3] = i < red ? 1 : 0;
    this.lights[GREEN * 4 + 3] = green ? 1 : 0;
  }
  setQuality(high) {
    this.grass.geometry.instanceCount = high ? this.tufts : Math.round(this.tufts * 0.35);
  }
  /** Rests while it is out of the picture; from the house only the shapes are drawn. */
  update(camera, outdoors, night) {
    const c = camera.position;
    this.group.visible = outdoors && this.pyramid.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(this.ball);
    this.detail = c.x > 33 || c.y > 24 && c.x > 20;
    for (const o of this.near) o.visible = this.detail;
    if (c.x < 54 && camera.matrixWorldInverse.elements[2] > 0.5) this.grass.visible = this.boards.visible = false;
    const L = this.lights, k = 0.25 + 0.75 * night;
    L[NIGHT * 4 + 3] = 1;
    L[(NIGHT + 1) * 4 + 3] = night > 0.3 ? 1 : 0;
    for (const [i, s] of [[NIGHT, k], [NIGHT + 1, night]]) {
      L[i * 4] = 1 * s;
      L[i * 4 + 1] = 0.78 * s;
      L[i * 4 + 2] = 0.46 * s;
    }
  }
  dispose() {
    this.own.forEach((o) => o.dispose());
    this.group.removeFromParent();
  }
};

// src/reference/paintbox.ts
import * as THREE10 from "three";
var Paintbox = class {
  bones = Array.from({ length: BONE.COUNT }, () => new THREE10.Matrix4());
  uniforms;
  mats;
  size = new THREE10.Vector2();
  constructor(ink = 1.35, shadows = false) {
    const v2 = (x, y, z) => ({ value: new THREE10.Vector3(x, y, z) }), none = new THREE10.DataTexture(new Uint8Array(4), 1, 1);
    none.needsUpdate = true;
    this.none = none;
    const U = this.uniforms = { uBones: { value: this.bones }, uTime: { value: 0 }, uKey: { value: new THREE10.Vector3(...KEY_LIGHT).normalize() }, uKeyCol: v2(1.08, 1.02, 0.9), uShadeCol: v2(0.7, 0.63, 0.72), uRoomCol: v2(0.93, 0.84, 0.76), uRoof: { value: 0 }, uLamp: { value: new Float32Array(LIGHT_SLOTS * 4) }, uShadow: { value: null }, uShMat: { value: new THREE10.Matrix4() }, uShCfg: v2(1 / 2048, 11e-4, 0), uAO: { value: none }, uAORect: { value: new THREE10.Vector4(0, 0, 1, 1) }, uCast: { value: none }, uCastRect: { value: new THREE10.Vector4(0, 0, 1, 1) }, uHaze: v2(0.97, 0.78, 0.52), uGlow: { value: 1 }, uAch: { value: new Float32Array(achievements.length + 1) }, uAtlas: { value: none }, uPx: { value: 1 }, uUnitPx: { value: 1e-3 }, uInkPx: { value: ink }, uRes: { value: new THREE10.Vector2(1, 1) }, uInk: v2(0.165, 0.1, 0.08), uNight: { value: 0 } };
    const mat = (vertexShader, fragmentShader, side, defines = {}) => new THREE10.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines: shadows ? defines : { ...defines, NO_SHADOW: "" } });
    this.ink = ink;
    this.mats = { fill: mat(HOUSE_VERT, HOUSE_FRAG, THREE10.DoubleSide), hull: mat(HULL_VERT, INK_FRAG, THREE10.BackSide), edge: mat(EDGE_VERT, EDGE_FRAG, THREE10.DoubleSide), decal: mat(HOUSE_VERT, HOUSE_FRAG, THREE10.DoubleSide, { DECAL: "" }), depth: mat(DEPTH_VERT, DEPTH_FRAG, THREE10.DoubleSide) };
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

// src/race/race.ts
var LAPS = 3;
var GATES = 12;
var LIGHT = 0.75;
var Race = class {
  constructor(on, length) {
    this.on = on;
    this.length = length;
  }
  on;
  length;
  racers = /* @__PURE__ */ new Map();
  phase = "free";
  clock = 0;
  began = 0;
  lightsAt = 0;
  wait = 0;
  shown = 0;
  join(id, kind, best = Infinity) {
    const r = { id, kind, at: 0, gate: 0, lap: 0, since: -1, laps: [], last: 0, best, cut: false, back: 0, done: 0 };
    this.racers.set(id, r);
    return r;
  }
  leave(id) {
    this.racers.delete(id);
    if (!this.racers.size) this.phase = "free";
  }
  /** Everybody stands on the grid: the lights go on. */
  start() {
    this.phase = "lights";
    this.lightsAt = this.clock;
    this.wait = LIGHT * 5 + 0.5 + Math.random() * 1.1;
    this.shown = 0;
    for (const r of this.racers.values()) Object.assign(r, { lap: 0, gate: 0, since: -1, laps: [], cut: false, done: 0, back: 0 });
  }
  stop() {
    this.phase = "free";
    for (const r of this.racers.values()) Object.assign(r, { lap: 0, gate: 0, since: -1, cut: false, done: 0 });
  }
  /** Nobody moves before the lights are out. */
  get held() {
    return this.phase === "lights";
  }
  /** Red lights that burn, 0 to 5. */
  get red() {
    return this.phase === "lights" ? Math.min(5, 1 + Math.floor((this.clock - this.lightsAt) / LIGHT)) : 0;
  }
  get green() {
    return this.phase === "race" && this.clock - this.began < 2.5;
  }
  /** Seconds since the start. */
  get time() {
    return this.phase === "race" ? this.clock - this.began : 0;
  }
  tick(dt) {
    this.clock += dt;
    if (this.phase !== "lights") return;
    if (this.red !== this.shown) {
      this.shown = this.red;
      this.on.light(this.shown);
    }
    if (this.clock - this.lightsAt >= this.wait) {
      this.phase = "race";
      this.began = this.clock;
      for (const r of this.racers.values()) r.since = -1;
      this.on.go();
    }
  }
  /** Where a racer is now: `at` of the way round, `off` metres beyond the edge of the road, and his speed along the track. */
  move(id, at, off, speed, dt) {
    const r = this.racers.get(id);
    if (!r || r.done) return;
    let d = at - r.at;
    if (d > 0.5) d -= 1;
    else if (d < -0.5) d += 1;
    const was = r.at;
    r.at = at;
    r.back = d < 0 && speed < -2 ? r.back + dt : 0;
    if (Math.abs(d) * this.length > 14 + Math.abs(speed) * dt * 2.5) {
      if (r.since >= 0 && !r.cut) {
        r.cut = true;
        this.on.cut(r);
      }
    }
    if (off > 9 && r.since >= 0 && !r.cut) {
      r.cut = true;
      this.on.cut(r);
    }
    while (r.gate < GATES && r.since >= 0 && !r.cut && at > (r.gate + 0.5) / GATES && at < (r.gate + 4) / GATES) r.gate++;
    if (!(d > 0 && was > 0.75 && at < 0.25) || off > 5) return;
    const now = this.clock - (speed > 1 ? at * this.length / speed : 0), start = this.phase === "race" && !r.lap ? this.began : r.since;
    if (r.since >= 0 && !r.cut && r.gate >= GATES) {
      const t = now - start, record = t < r.best;
      r.laps.push(t);
      r.last = t;
      if (record) r.best = t;
      r.lap++;
      this.on.lap(r, t, record);
      if (this.phase === "race" && r.lap >= LAPS) {
        r.done = now - this.began;
        this.on.finish(r, [...this.racers.values()].filter((q) => q.done && q.done <= r.done).length, r.done);
        if ([...this.racers.values()].every((q) => q.done)) this.phase = "done";
      }
    }
    r.since = this.phase === "race" && !r.lap ? this.began : now;
    r.gate = 0;
    r.cut = false;
  }
  /** Who leads: whole laps first, then how far round. */
  order() {
    return [...this.racers.values()].sort((a, b) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.lap + b.at - a.lap - a.at);
  }
};

// src/race/drive.ts
var GROUND = { stone: { grip: 1, drag: 0 }, grass: { grip: 0.55, drag: 0.3 }, sand: { grip: 0.46, drag: 0.55 }, wet: { grip: 0.5, drag: 0.5 }, water: { grip: 0.4, drag: 1.6 } };
var clamp = (x, a, b) => Math.max(a, Math.min(b, x));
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
  const d = s.w * dt, cos = Math.cos(d), sin = Math.sin(d), v2 = s.v, u = s.u;
  s.yaw += d;
  s.v = v2 * cos + u * sin;
  s.u = u * cos - v2 * sin;
  const push = clamp(s.u * 14, -hold * loose, hold * loose) * dt;
  s.u -= Math.abs(push) > Math.abs(s.u) ? s.u : push;
  s.x += (Math.sin(s.yaw) * s.v + Math.cos(s.yaw) * s.u) * dt;
  s.z += (Math.cos(s.yaw) * s.v - Math.sin(s.yaw) * s.u) * dt;
}
function bounce(s, nx, nz, arm) {
  const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), vx = sy * s.v + cy * s.u, vz = cy * s.v - sy * s.u, into = -(vx * nx + vz * nz);
  if (into <= 0) return 0;
  const k = into * 1.22, tx = (vx + nx * k) * 0.985, tz = (vz + nz * k) * 0.985;
  s.v = tx * sy + tz * cy;
  s.u = tx * cy - tz * sy;
  s.w += clamp((nx * cy - nz * sy) * arm * into * 0.1, -1.2, 1.2);
  return into;
}

// src/reference/trackModel.ts
var TrackModel = class {
  group = new THREE11.Group();
  paint;
  /** what stands in the way: `collisions.free(x, z, radius)` */
  collisions = new CollisionSystem();
  way;
  /** `labels`: what the boards in front of the eleven bays say. */
  constructor(renderer, o = {}) {
    const box = this.paint = new Paintbox(o.ink, true);
    this.way = new Speedway({ uniforms: box.uniforms, mats: box.mats, renderer, group: this.group, collisions: this.collisions, farBlocks: [] }, o.labels ?? CARS, o.high ?? true);
    for (const x of this.way.group.children) x.onBeforeRender = (r, _s, c) => box.fit(r, c);
  }
  /** Once a frame. `night`: 0 day, 1 night with the lamps on. */
  update(dt, camera, night = 0) {
    const U = this.paint.uniforms, mix = (u, a, b) => U[u].value.set(a[0] + (b[0] - a[0]) * night, a[1] + (b[1] - a[1]) * night, a[2] + (b[2] - a[2]) * night);
    U.uTime.value += dt;
    U.uNight.value = night;
    mix("uKeyCol", [1.08, 1.02, 0.9], [0.4, 0.46, 0.76]);
    mix("uShadeCol", [0.7, 0.63, 0.72], [0.24, 0.26, 0.5]);
    camera.updateMatrixWorld();
    this.way.update(camera, true, night);
  }
  /** The start lights: 0 to 5 red ones, and the green bar. */
  signal(red, green = false) {
    this.way.signal(red, green);
  }
  /** Takes the roofs off the showroom, or puts them back. */
  roofs(on) {
    this.way.lift(!on);
  }
  dispose() {
    this.way.dispose();
    this.paint.dispose();
    this.group.removeFromParent();
  }
};
var createTrack = (renderer, o) => new TrackModel(renderer, o);
export {
  BAYS,
  BRIDGE,
  GROUND,
  HALF,
  Race,
  SPEEDWAY,
  TRACK,
  TrackModel,
  bounce,
  createTrack,
  deckAt,
  drive,
  gridSpot,
  placeAt,
  trackAt
};
