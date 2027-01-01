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
import * as THREE12 from "three";

// src/world/circuit.ts
var SPEEDWAY = { cx: 108, cz: 5, rx: 61, rz: 47 };
var RIM = 6.4;
var BRIDGE = { z: 3.3, half: 3.1, start: 19.1, end: 58, x0: 30, x1: 52, w0: 32.6, w1: 48.6, rise: 1.25 };
var deckAt = (x) => x <= BRIDGE.x0 || x >= BRIDGE.x1 ? 0 : BRIDGE.rise * Math.sin(Math.PI * (x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0)) ** 2;
var onDeck = (x, z) => x > BRIDGE.start && x < BRIDGE.end && Math.abs(z - BRIDGE.z) < BRIDGE.half;
var YARD = { x0: 57, z0: -26.2, x1: 71.4, z1: 30.2 };
var even_ = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
var HALL = { x0: 58.4, x1: 66.4, high: 4.3, wings: [{ z0: -25.3, z1: -0.2, posts: [...even_(-25.3, -7.8, 5), -4, -0.2] }, { z0: 6.8, z1: 29.6, posts: even_(6.8, 29.6, 6) }] };
var CARS_IN = [5, 6];
var BAYS = HALL.wings.flatMap((w, k) => Array.from({ length: CARS_IN[k] }, (_, i) => ({ x: 62.7, z: (w.posts[i] + w.posts[i + 1]) / 2 })));
var STALLS = [0, 1].flatMap((k) => [0.68, 1.9, 3.12].map((d) => ({ x: 64.2, z: -0.2 - k * 3.8 - d })));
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
      const u = GX + (i2 + 0.5) * CELL, v3 = GZ + (j + 0.5) * CELL;
      let b = 0, d2 = 1e9;
      for (let k = 0; k < N; k++) {
        const q = (TRACK.x[k] - u) ** 2 + (TRACK.z[k] - v3) ** 2;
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
  let v3 = cache.get(c);
  if (!v3) {
    const n = parseInt(c.slice(1), 16);
    v3 = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    cache.set(c, v3);
  }
  return v3;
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
        const v3 = pos[idx[j] * 3 + a];
        if (v3 < q[a]) q[a] = v3;
        if (v3 > q[a + 3]) q[a + 3] = v3;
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
  quad(o, u, v3, n, c, k) {
    const lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v3[0], v3[1], v3[2]), s = k.seg ?? 1.1, nu = Math.max(1, Math.ceil(lu / s)), nv = Math.max(1, Math.ceil(lv / s)), base = this.fill.count, I = this.fill.idx;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv;
      this.vert(this.fill, o[0] + u[0] * a + v3[0] * b, o[1] + u[1] * a + v3[1] * b, o[2] + u[2] * a + v3[2] * b, n[0], n[1], n[2], c, k);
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
  plane(o, u, v3, n, k) {
    this.fill.marks.push(this.fill.idx.length);
    this.quad(o, u, v3, n, hex(k.c), k);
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
      let v3 = seen.get(key);
      if (v3 === void 0) seen.set(key, v3 = make());
      return v3;
    };
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < P[j].length - 1; i++) {
      const c = pick(i, j);
      if (!c) continue;
      const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], [a, d, e2, f] = q.map(([u, v3]) => P[v3][u]), U = [d[0] - e2[0], d[1] - e2[1], d[2] - e2[2]], V = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], n = N2[j][i], m = N2[j + 1][i + 1], out = (U[1] * V[2] - U[2] * V[1]) * (n[0] + m[0]) + (U[2] * V[0] - U[0] * V[2]) * (n[1] + m[1]) + (U[0] * V[1] - U[1] * V[0]) * (n[2] + m[2]) > 0;
      const put = (I, w) => {
        if (out) I.push(w[0], w[1], w[2], w[1], w[3], w[2]);
        else I.push(w[0], w[2], w[1], w[1], w[2], w[3]);
      };
      if (c === "glass") {
        put(G.idx, q.map(([u, v3]) => at("g", u, v3, () => {
          const p = this.v.set(P[v3][u][0], P[v3][u][1], P[v3][u][2]).applyMatrix4(this.m), s = this.n.set(N2[v3][u][0], N2[v3][u][1], N2[v3][u][2]).transformDirection(this.m), id = G.count;
          G.pos.push(p.x, p.y, p.z);
          G.nor.push(s.x, s.y, s.z);
          G.meta.push(this.bone, 0, 0, 0);
          return id;
        })));
        continue;
      }
      const C = hex(c);
      put(this.fill.idx, q.map(([u, v3]) => at(c, u, v3, () => this.vert(this.fill, P[v3][u][0], P[v3][u][1], P[v3][u][2], N2[v3][u][0], N2[v3][u][1], N2[v3][u][2], C, k))));
      if (k.ink !== "none") put(this.hull.idx, q.map(([u, v3]) => at("h", u, v3, () => this.hullVert(P[v3][u][0], P[v3][u][1], P[v3][u][2], N2[v3][u][0], N2[v3][u][1], N2[v3][u][2]))));
    }
  }
  /** A loose shape: points, their normals, and triangles that may run either way round. */
  patch(P, N2, tri, k) {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), at = P.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N2[i][0], N2[i][1], N2[i][2], C, k));
    for (const [a, b, c] of tri) {
      const u = [0, 1, 2].map((i) => P[b][i] - P[a][i]), v3 = [0, 1, 2].map((i) => P[c][i] - P[a][i]), n = N2[a];
      if ((u[1] * v3[2] - u[2] * v3[1]) * n[0] + (u[2] * v3[0] - u[0] * v3[2]) * n[1] + (u[0] * v3[1] - u[1] * v3[0]) * n[2] > 0) this.fill.idx.push(at[a], at[b], at[c]);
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
    const g = this.glass, q = (a, b, c, e2, n) => {
      const i = g.count;
      for (const p of [a, b, c, e2]) {
        const v3 = this.v.set(p[0], p[1], p[2]).applyMatrix4(this.m);
        g.pos.push(v3.x, v3.y, v3.z);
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
      const v3 = this.v.set(x + a * w / 2, y + c * h / 2, z).applyMatrix4(this.m);
      g.pos.push(v3.x, v3.y, v3.z);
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
        const v3 = b.idx[j] * 3, d = b.pos[v3] * dir[0] + b.pos[v3 + 1] * dir[1] + b.pos[v3 + 2] * dir[2];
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

// src/world/supercars.ts
var BLACK = "#25222b";
var DARK = "#1b1a22";
var MESH = "#2f2d38";
var LAMP = "#fff4d2";
var TAIL = "#ff4a35";
var STEEL = "#c9ced6";
var H = Math.PI / 2;
var gloss = { fx: FX.GLOSS };
var lit = { glow: 0.85, line: false };
var wheels = (rim, o = {}) => (k, axle) => {
  const { front, rear } = k.s;
  if (axle === "rear") {
    k.wheel(rear, 1, rim, o);
    k.wheel(rear, -1, rim, o);
  } else k.wheel(front, axle === "fl" ? 1 : -1, rim, o);
};
var disc = (b, x, y, z, way, r, c, k = {}, deep = 0.02) => b.at(x, y, z, 0, () => b.lathe([[r, -0.03], [r, deep * 0.4], [r * 0.8, deep], [0, deep * 1.2]], 0, 0, 0, { c, ink: "hull", ...k }, 18), way * H);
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
      k.patch("s", [[-0.5, 0.9], [-0.64, 0.8], [-0.7, 0.64], [-0.66, 0.49], [-0.5, 0.36], [-0.22, 0.27], [-0.42, 0.23], [-0.68, 0.33], [-0.82, 0.47], [-0.86, 0.64], [-0.8, 0.8], [-0.66, 0.93]], DARK, { lift: 7e-3 });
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
      k.patch("n", [[0.4, 0.605], [0.47, 0.675], [0.7, 0.735], [0.87, 0.755], [0.905, 0.7], [0.8, 0.625], [0.58, 0.585]], DARK);
      for (let i = 0; i < 4; i++) {
        const x = 0.53 + i * 0.088, y = 0.628 + i * 0.021;
        k.patch("n", [[x - 0.032, y - 0.017], [x - 0.03, y + 0.028], [x + 0.034, y + 0.038], [x + 0.036, y - 8e-3]], LAMP, { ...lit, lift: 0.012 });
      }
      k.patch("n", [[0.29, 0.26], [0.31, 0.4], [0.6, 0.435], [0.88, 0.44], [0.94, 0.36], [0.9, 0.245], [0.6, 0.215]], MESH);
      for (const y of [0.3, 0.36]) k.ink("n", [[0.32, y], [0.88, y + 0.01]], { lift: 0.012 });
      k.tube("n", [[0.2, 0.175], [0.55, 0.185], [0.92, 0.215]], 0.013, { c: "#e6ebf0" });
      k.lip("n", 0.085, 0.03, 0.045, 0.94, 0.55, BLACK);
      k.patch("b", [[0, 0.8], [0.72, 0.8], [0.9, 0.74], [0.92, 0.62], [0.8, 0.44], [0.58, 0.385], [0, 0.385]], DARK, { lift: 0.01 });
      k.net("b", [0, 0.8, 0.47, 0.7], 9, 4);
      k.tube("b", [[0, 0.762], [0.68, 0.762], [0.87, 0.716]], 0.024, { c: TAIL, glow: 1, ink: "hull" }, { lift: 0.018 });
      k.write("b", "BUGATTI", 0, 0.665, 0.06, STEEL, { gap: 0.55, lift: 0.02 });
      k.tube("b", [[0.58, 0.385], [0.8, 0.44], [0.92, 0.62]], 0.012, { c: navy }, { lift: 0.014 });
      for (const s of [1, -1]) k.patch("b", [[s * 0.6, 0.36], [s * 0.84, 0.41], [s * 0.86, 0.3], [s * 0.62, 0.24]], MESH, { side: 1, lift: 0.01 });
      b.at(0, 0.3, -2.235, 0, () => {
        b.extrude([[-0.36, -0.075], [0.36, -0.075], [0.3, 0.07], [-0.3, 0.07]], 0.11, 0, 0, 0, { c: STEEL, fx: FX.GLOSS });
        b.extrude([[-0.325, -0.055], [0.325, -0.055], [0.275, 0.05], [-0.275, 0.05]], 0.01, 0, 0, -0.056, { c: DARK, ink: "none" });
        for (const x of [-0.2, -0.085, 0.085, 0.2]) b.at(x, -2e-3, -0.05, 0, () => b.lathe([[0.04, 0], [0.044, 0.016], [0.034, 0.018], [0.03, 0]], 0, 0, 0, { c: "#a9afba", ink: "thin" }, 12, false), -H);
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
    paint: { body: "#eceff2", roof: "#eceff2", post: BLACK, seat: "#35323c", dash: "#3a3640", rim: "#3b3a44" },
    wheels: wheels("#4a4954", { spokes: 5, thin: 0.072, size: 0.78, hub: BLACK, stripe: "#e9ecef" }),
    draw(k) {
      const { b } = k, GREEN2 = "#b5e02c", white = { c: "#eceff2", ink: "hull", ...gloss };
      k.patch("t", [[0.5, 2], [0.66, 1.98], [0.8, 1.74], [0.74, 1.52], [0.6, 1.64]], DARK);
      k.patch("t", [[0.585, 1.93], [0.645, 1.92], [0.735, 1.73], [0.71, 1.63]], LAMP, { ...lit, lift: 0.012 });
      k.patch("t", [[0, 1.8], [0.24, 1.74], [0.42, 1.46], [0.46, 1.24], [0, 1.34]], BLACK, { round: false });
      k.ink("t", [[0.26, 2.2], [0.36, 1.9], [0.5, 1.6]], { round: true });
      for (const s of [-1, 1]) k.patch("t", [[0.1, 2.3], [0.16, 2.3], [0.16, 1.8], [0.1, 1.8]], GREEN2, { side: s, line: false });
      k.patch("n", [[0, 0.235], [0.4, 0.225], [0.74, 0.24], [0.86, 0.32], [0.8, 0.4], [0.62, 0.355], [0.34, 0.325], [0, 0.32]], DARK);
      k.tube("n", [[0, 0.275], [0.45, 0.27]], 0.01, { c: "#55525f", ink: "none" }, { lift: 0.012 });
      b.box(0.05, 0.11, 0.05, 0, 0.1, 2.4, { c: GREEN2, ink: "thin" });
      k.lip("n", 0.075, 0.032, 0.1, 0.99, 0.62, BLACK);
      for (const s of [1, -1]) {
        b.box(0.022, 0.13, 0.34, s * 0.985, 0.08, 2.02, { c: BLACK, ink: "thin" });
        b.at(s * 0.9, 0.33, 1.96, s * 0.9, () => b.rbox(0.34, 0.022, 0.14, 0, 0, 0, 0.01, { c: BLACK, ink: "hull" }), 0.2, s * 0.18);
      }
      k.patch("s", [[-0.18, 0.7], [-0.5, 0.84], [-0.8, 0.84], [-0.86, 0.66], [-0.7, 0.42], [-0.42, 0.33], [-0.36, 0.5]], DARK);
      k.patch("s", [[-0.3, 0.72], [-0.46, 0.78], [-0.52, 0.58], [-0.42, 0.4], [-0.38, 0.52]], "#e9ecef", { lift: 0.012, ...gloss });
      k.patch("s", [[1.04, 0.6], [0.94, 0.72], [0.86, 0.52], [0.92, 0.28], [1.02, 0.28]], DARK);
      k.ink("s", [[0.88, 0.8], [0.72, 0.5], [0.62, 0.25], [-0.3, 0.22], [-0.4, 0.34]], { round: false });
      k.ink("s", [[0.8, 0.56], [0.2, 0.5], [-0.2, 0.7]], { round: true });
      k.patch("s", [[1, 0.11], [1, 0.19], [-0.8, 0.22], [-0.88, 0.13]], BLACK, { line: false });
      k.tube("s", [[0.98, 0.135], [-0.82, 0.145]], 0.012, { c: GREEN2, ink: "none" });
      k.patch("b", [[0, 0.735], [0.46, 0.72], [0.74, 0.645], [0.8, 0.5], [0.66, 0.37], [0, 0.37]], DARK, { lift: 0.01 });
      k.net("b", [0.16, 0.66, 0.41, 0.66], 7, 5);
      k.patch("b", [[0.46, 0.765], [0.7, 0.8], [0.93, 0.765], [0.92, 0.665], [0.74, 0.68], [0.54, 0.7]], "#3a1216", { lift: 0.01 });
      k.tube("b", [[0.5, 0.752], [0.7, 0.775], [0.9, 0.748], [0.895, 0.69], [0.74, 0.7]], 0.013, { c: TAIL, glow: 1, ink: "none" }, { lift: 0.022 });
      disc(b, 0, 0.545, -2.15, -1, 0.135, "#aeb4bf", gloss, 0.05);
      disc(b, 0, 0.545, -2.195, -1, 0.108, DARK, { ink: "none" }, 0.012);
      disc(b, 0, 0.545, -2.205, -1, 0.05, "#6d6a78", { ink: "thin" }, 0.02);
      k.write("b", "KOENIGSEGG", 0, 0.775, 0.038, null, { gap: 0.5 });
      k.plateOn(0, 0.385, -2.2, 0.3, 0.075);
      k.diffuser(0.82, [-0.72, -0.5, -0.28, 0.28, 0.5, 0.72]);
      for (const s of [1, -1]) b.bar([[s * 0.66, 0.36, -2.13], [s * 0.86, 0.22, -2.06]], 0.018, { c: GREEN2, ink: "hull" }, 5);
      for (const s of [1, -1]) b.at(s * 0.26, 0, 0, 0, () => k.b.bar([-0.55, -0.9, -1.3, -1.75].map((z) => {
        const p = k.on("t", 0.42, z);
        return [0.02, Math.max(p[1], k.cab(Math.max(z, -1.58), 0.72)[1]) + 0.01, z];
      }), 0.035, { c: BLACK, ink: "hull" }, 6));
      for (let i = 0; i < 4; i++) {
        const z = -0.72 - i * 0.17;
        b.at(0, k.cab(z, 1)[1] + 0.012, z, 0, () => b.box(0.36 - i * 0.05, 0.014, 0.07, 0, 0, 0, { c: BLACK, ink: "thin" }), 0.24);
      }
      b.at(0, 1.27, -1.84, 0, () => {
        for (const s of [1, -1]) {
          b.loft([[[0, 0, 0.15], [0, 0.035, 0.02], [0, 0, -0.17]], [[s * 0.5, 5e-3, 0.12], [s * 0.5, 0.04, -0.02], [s * 0.5, 0, -0.19]], [[s * 0.84, 0.06, -0.02], [s * 0.84, 0.09, -0.12], [s * 0.84, 0.06, -0.25]]], { ...white });
          b.at(s * 0.86, 0.02, -0.14, 0, () => b.box(0.02, 0.22, 0.32, 0, -0.1, 0, { c: "#eceff2", ink: "thin", bottom: true }));
          b.bar([[s * 0.36, 0.02, 0.04], [s * 0.38, 0.06, 0.16], [s * 0.42, -0.14, 0.24], [s * 0.46, -0.37, 0.18]], 0.02, { c: BLACK, ink: "hull" }, 6);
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
      k.patch("n", [[0.4, 0.485], [0.52, 0.56], [0.84, 0.7], [0.93, 0.69], [0.92, 0.6], [0.76, 0.505], [0.62, 0.475]], DARK);
      k.tube("n", [[0.52, 0.52], [0.7, 0.56], [0.84, 0.655]], 0.013, { c: LAMP, glow: 0.95, ink: "none" }, { lift: 0.014 });
      k.tube("n", [[0.7, 0.56], [0.86, 0.585]], 0.013, { c: LAMP, glow: 0.95, ink: "none" }, { lift: 0.014 });
      k.patch("n", [[0.3, 0.165], [0.24, 0.29], [0.4, 0.37], [0.8, 0.44], [0.95, 0.36], [0.93, 0.22], [0.8, 0.165]], DARK);
      k.patch("n", [[0.42, 0.19], [0.38, 0.28], [0.62, 0.345], [0.82, 0.36], [0.8, 0.2]], MESH, { lift: 0.01 });
      k.patch("n", [[0, 0.15], [0.27, 0.15], [0.21, 0.27], [0, 0.235]], DARK);
      k.lip("n", 0.08, 0.028, 0.03, 0.95, 0.5, BLACK);
      disc(b, 0, 0.4, 2.355, 1, 0.03, "#d8b04a");
      k.ink("t", [[0.3, 2.27], [0.44, 1.75], [0.56, 1.3]], { thick: true });
      k.ink("t", [[0, 2.34], [0.2, 2], [0.3, 1.4]]);
      k.ink("t", [[0.62, 2], [0.74, 1.5], [0.7, 1.1]]);
      k.patch("s", [[-0.26, 0.8], [-0.78, 0.88], [-0.9, 0.74], [-0.88, 0.56], [-0.6, 0.3], [-0.52, 0.32], [-0.4, 0.56]], DARK);
      k.patch("s", [[-0.4, 0.75], [-0.58, 0.8], [-0.7, 0.58], [-0.58, 0.38], [-0.5, 0.52]], MESH, { lift: 0.01 });
      k.ink("s", [[0.98, 0.34], [0.5, 0.42], [-0.1, 0.58], [-0.26, 0.8]], { thick: true });
      k.ink("s", [[0.96, 0.74], [0.86, 0.42], [0.7, 0.2], [-0.4, 0.2]]);
      k.ink("s", [[-0.52, 0.3], [-0.3, 0.2]]);
      k.patch("s", [[1, 0.11], [1, 0.18], [-0.84, 0.2], [-0.84, 0.12]], BLACK, { line: false });
      k.ink("s", [[-1, 0.9], [-1.6, 0.88], [-2.26, 0.8]], { thick: true });
      k.patch("b", [[0, 0.855], [0.78, 0.855], [0.9, 0.8], [0.89, 0.64], [0.66, 0.585], [0.3, 0.565], [0, 0.565]], DARK, { lift: 0.02 });
      k.net("b", [0, 0.34, 0.6, 0.82], 5, 5, "#55525f", 0.026);
      for (const o of [0, 0.135, 0.27]) {
        const x = 0.395 + o, k0 = { c: TAIL, glow: 1, ink: "none" }, at = { lift: 0.032 };
        k.tube("b", [[x, 0.715], [x + 0.06, 0.715]], 0.0135, k0, at);
        k.tube("b", [[x + 0.115, 0.795 - o * 0.08], [x + 0.06, 0.715], [x + 0.115, 0.64 + o * 0.1]], 0.0135, k0, at);
      }
      k.write("b", "LAMBORGHINI", 0, 0.895, 0.036, null, { gap: 0.42 });
      k.patch("b", [[0.5, 0.535], [0.7, 0.565], [0.9, 0.6], [0.9, 0.45], [0.72, 0.41], [0.56, 0.43]], MESH, { lift: 0.02 });
      k.net("b", [0.58, 0.84, 0.46, 0.53], 4, 3, "#55525f", 0.026);
      k.patch("b", [[0, 0.395], [0.46, 0.41], [0.9, 0.42], [0.86, 0.3], [0.5, 0.2], [0, 0.19]], BLACK, { lift: 0.01 });
      k.plateOn(0, 0.445, -2.325, 0.4, 0.105);
      b.at(0, 0.325, -2.335, 0, () => {
        b.extrude([[-0.2, -0.068], [0.2, -0.068], [0.265, 0], [0.2, 0.068], [-0.2, 0.068], [-0.265, 0]], 0.12, 0, 0, 0, { c: "#9aa0ab", fx: FX.GLOSS });
        b.extrude([[-0.17, -0.047], [0.17, -0.047], [0.22, 0], [0.17, 0.047], [-0.17, 0.047], [-0.22, 0]], 0.01, 0, 0, -0.061, { c: DARK, ink: "none" });
        for (const x of [-0.11, 0.11]) b.at(x, 0, -0.062, 0, () => b.lathe([[0.036, 0], [0.04, 0.012], [0.03, 0.014]], 0, 0, 0, { c: "#6d6a78", ink: "thin" }, 12, false), -H);
      });
      k.diffuser(0.82, [-0.74, -0.54, -0.36, 0.36, 0.54, 0.74]);
      k.patch("ct", [[0, -0.42], [0.3, -0.46], [0.24, -1.7], [0, -1.74]], DARK);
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
      k.tube("s", [[2.2, 0.465], [1.62, 0.468]], 9e-3, { c: BLACK, ink: "none" });
      k.tube("s", [[0.86, 0.478], [-0.84, 0.488]], 9e-3, { c: BLACK, ink: "none" });
      k.ink("s", [[0.84, 0.79], [0.8, 0.16], [-0.18, 0.16], [-0.24, 0.84]]);
      k.patch("s", [[-0.3, 0.82], [-0.44, 0.86], [-0.74, 0.86], [-0.74, 0.66], [-0.62, 0.66]], DARK);
      k.patch("s", [[-0.34, 0.4], [-0.4, 0.44], [-0.72, 0.44], [-0.72, 0.24], [-0.6, 0.24]], DARK);
      k.patch("s", [[0.9, 0.6], [0.86, 0.6], [0.86, 0.26], [0.9, 0.26]], DARK);
      k.patch("t", [[0.44, 2.17], [0.68, 2.12], [0.755, 1.88], [0.46, 1.88]], "#e8eef0", { ...gloss });
      k.patch("t", [[0.48, 2.13], [0.66, 2.09], [0.72, 1.92], [0.49, 1.92]], "#8a94a0", { lift: 0.01 });
      for (const x of [0.545, 0.645]) {
        const p = k.on("t", x, 2);
        for (const s of [1, -1]) b.ball(0.04, 0.018, 0.045, s * x, p[1] + 0.012, p[2], { c: LAMP, glow: 0.8, ink: "none" }, 0, 6);
      }
      k.ink("t", [[0.42, 1.84], [0.76, 1.84], [0.76, 1.52], [0.42, 1.52], [0.42, 1.84]]);
      k.patch("t", [[0.24, 1.4], [0.4, 1.18], [0.26, 1.18]], DARK);
      k.ink("t", [[0.34, 2.24], [0.34, 1.5], [0.52, 1.1]]);
      k.ink("t", [[0, 2.24], [0.34, 2.22]]);
      k.patch("n", [[0, 0.27], [0.44, 0.27], [0.48, 0.33], [0.46, 0.39], [0, 0.39]], DARK);
      k.patch("n", [[0.57, 0.28], [0.7, 0.29], [0.73, 0.36], [0.58, 0.37]], DARK);
      k.lip("n", 0.115, 0.035, 0.05, 0.82, 0.35, BLACK);
      b.at(0, 0.445, 2.325, 0, () => b.box(0.05, 0.045, 0.01, 0, -0.022, 0, { c: "#f2c53d", ink: "thin" }));
      k.patch("b", [[0, 0.845], [0.82, 0.845], [0.86, 0.8], [0.86, 0.56], [0, 0.56]], DARK, { lift: 0.01 });
      k.net("b", [0, 0.33, 0.585, 0.82], 8, 6);
      k.tube("b", [[0, 0.515], [0.955, 0.515]], 0.02, { c: BLACK });
      k.ink("b", [[0, 0.47], [0.95, 0.47]]);
      for (const s of [1, -1]) for (const [x, c, d] of [[0.455, TAIL, "#ffb8a8"], [0.685, "#ff6a35", "#ffd9a0"]]) {
        const z = k.on("b", s * x, 0.7)[2];
        disc(b, s * x, 0.7, z + 4e-3, -1, 0.108, "#3a3843", {}, 0.012);
        disc(b, s * x, 0.7, z - 0.014, -1, 0.096, c, { glow: 0.6 }, 0.03);
        disc(b, s * x, 0.7, z - 0.048, -1, 0.04, d, { glow: 0.45, ink: "none" }, 8e-3);
      }
      k.plateOn(0, 0.635, -2.045, 0.42, 0.115);
      k.write("b", "FERRARI", 0, 0.795, 0.034, STEEL, { gap: 0.4, lift: 0.018 });
      b.rbox(0.46, 0.16, 0.1, 0, 0.295, -2.03, 0.04, { c: BLACK, ink: "hull" });
      k.pipes([-0.115, 0, 0.115], 0.375, -2.07, 0.05, "#a9afba");
      k.write("b", "F40", -0.72, 0.895, 0.045, null);
      for (const s of [1, -1]) k.patch("b", [[s * 0.5, 0.27], [s * 0.5, 0.41], [s * 0.8, 0.41], [s * 0.84, 0.3]], DARK, { side: 1 });
      k.net("b", [0.54, 0.78, 0.3, 0.39], 4, 3);
      for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
        const q = k.on("s", -1.7 - i * 0.07, 0.74);
        b.box(0.012, 0.18, 0.022, s * q[0], 0.65, q[2], { c: DARK, ink: "none" });
      }
      for (let i = 0; i < 8; i++) {
        const z = -0.6 - i * 0.135, w = k.cab(z, 0.5 + 0.1)[0] * 0.96;
        b.at(0, k.cab(z, 1)[1] + 4e-3, z, 0, () => b.box(w * 2, 0.012, 0.07, 0, 0, 0, { c: R, ink: "thin", ...gloss }), 0.24);
      }
      b.at(0, 1.3, -1.86, 0, () => b.rbox(1.88, 0.038, 0.32, 0, 0, 0, 0.016, { c: R, ink: "hull", ...gloss, bottom: true }), 0.06);
      for (const s of [1, -1]) b.at(s * 0.945, 0, 0, -H, () => b.extrude([[-2.05, 0.88], [-1.46, 0.9], [-1.66, 1.1], [-1.72, 1.335], [-2.05, 1.335]].map(([z, y]) => [z, y]), 0.036, 0, 0, 0, { c: R, ...gloss }));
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
    paint: { body: "#f47b20", roof: "#f47b20", post: BLACK, seat: "#2f2c36", dash: "#34313b", rim: "#4b4954" },
    wheels: wheels("#c9ced6", { spokes: 10, thin: 0.03, size: 0.79, hub: "#f47b20" }),
    draw(k) {
      const { b } = k, O = "#f47b20", G = "#2b2933";
      k.patch("n", [[0.34, 0.44], [0.44, 0.55], [0.64, 0.68], [0.8, 0.775], [0.9, 0.76], [0.86, 0.64], [0.72, 0.5], [0.54, 0.43]], DARK, { round: true });
      k.tube("n", [[0.42, 0.5], [0.52, 0.475], [0.68, 0.54], [0.83, 0.7]], 0.016, { c: LAMP, glow: 0.95, ink: "none" }, { round: true, lift: 0.014 });
      k.patch("n", [[0, 0.19], [0.4, 0.185], [0.66, 0.22], [0.78, 0.34], [0.8, 0.47], [0.7, 0.43], [0.52, 0.355], [0.28, 0.325], [0, 0.32]], DARK);
      k.patch("n", [[0, 0.27], [0.26, 0.275], [0.46, 0.31], [0.28, 0.3], [0, 0.295]], O, { lift: 0.012, ...gloss });
      k.patch("n", [[0.8, 0.2], [0.9, 0.24], [0.95, 0.42], [0.88, 0.4]], DARK);
      k.lip("n", 0.08, 0.028, 0.05, 0.93, 0.55, BLACK);
      k.patch("t", [[0.12, 1.74], [0.34, 1.8], [0.5, 1.56], [0.52, 1.32], [0.4, 1.36], [0.28, 1.52]], DARK, { round: true });
      k.ink("t", [[0, 2.26], [0, 1.34]]);
      k.ink("t", [[0.28, 2.18], [0.3, 1.95], [0.12, 1.72]], { round: true });
      k.patch("s", [[0.98, 0.3], [0.86, 0.48], [0.5, 0.5], [0, 0.54], [-0.34, 0.72], [-0.62, 0.84], [-0.8, 0.8], [-0.86, 0.6], [-0.74, 0.36], [-0.4, 0.2], [0.98, 0.13]], G, { round: false });
      k.patch("s", [[-0.36, 0.68], [-0.6, 0.78], [-0.7, 0.62], [-0.62, 0.42], [-0.44, 0.46]], DARK, { lift: 0.011, round: true });
      k.tube("s", [[0.9, 0.6], [0.5, 0.5], [0, 0.44], [-0.38, 0.36], [-0.76, 0.28]], 0.03, { c: O }, { round: true, lift: 0.022 });
      k.ink("s", [[0.86, 0.8], [0.8, 0.54]]);
      k.ink("s", [[-0.1, 0.84], [-0.3, 0.7]]);
      k.patch("b", [[0, 0.815], [0.34, 0.82], [0.58, 0.855], [0.76, 0.8], [0.87, 0.66], [0.8, 0.48], [0.62, 0.37], [0, 0.37]], DARK, { lift: 0.02 });
      k.net("b", [0, 0.58, 0.42, 0.78], 7, 7, "#55525f", 0.026);
      k.tube("b", [[0.3, 0.828], [0.58, 0.862], [0.765, 0.805], [0.868, 0.665], [0.8, 0.485]], 0.024, { c: TAIL, glow: 1, ink: "hull" }, { round: true, lift: 0.03 });
      k.write("b", "MCLAREN", 0, 0.855, 0.036, null, { gap: 0.45 });
      b.at(0, 0.7, -2.215, 0, () => {
        b.extrude([[-0.17, -0.075], [0.17, -0.075], [0.21, 0.065], [-0.21, 0.065]], 0.12, 0, 0, 0, { c: "#c2b196", fx: FX.GLOSS });
        b.extrude([[-0.135, -0.052], [0.135, -0.052], [0.168, 0.045], [-0.168, 0.045]], 0.01, 0, 0, -0.061, { c: DARK, ink: "none" });
      });
      k.plateOn(0, 0.47, -2.225, 0.34, 0.095);
      k.diffuser(0.8, [-0.62, -0.44, -0.26, 0.26, 0.44, 0.62]);
      b.at(0, k.cab(-0.2, 1)[1] - 0.02, -0.24, 0, () => b.loft([[[-0.13, 0, 0.14], [0.13, 0, 0.14], [0.1, 0.085, 0.1], [-0.1, 0.085, 0.1]], [[-0.1, 0, -0.4], [0.1, 0, -0.4], [0.06, 0.04, -0.4], [-0.06, 0.04, -0.4]]], { c: G, ink: "hull" }, DARK), -0.1);
      k.patch("ct", [[0, -1.1], [0.17, -1.12], [0.1, -1.62], [0, -1.66]], DARK);
      b.at(0, 1.12, -2, 0, () => {
        for (const s of [1, -1]) {
          b.loft([[[0, 0, 0.15], [0, 0.032, 0.02], [0, 0, -0.17]], [[s * 0.48, 0.01, 0.13], [s * 0.48, 0.042, 0], [s * 0.48, 0.01, -0.17]], [[s * 0.78, 0.07, 0.06], [s * 0.78, 0.09, -0.02], [s * 0.78, 0.07, -0.14]]], { c: G, ink: "hull", ...gloss });
          b.bar([[s * 0.34, 0, 0], [s * 0.34, -0.22, 0.1]], 0.028, { c: BLACK, ink: "hull" }, 6);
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
        }, H - 0.86);
      }
      k.patch("n", [[0, 0.2], [0.4, 0.2], [0.72, 0.24], [0.79, 0.34], [0.7, 0.4], [0.46, 0.37], [0, 0.37]], DARK);
      k.ink("n", [[0, 0.285], [0.72, 0.3]], { lift: 0.012 });
      k.ink("n", [[0.4, 0.2], [0.46, 0.37]], { lift: 0.012 });
      k.tube("n", [[0.5, 0.425], [0.74, 0.44], [0.83, 0.47]], 0.012, { c: LAMP, glow: 0.85, ink: "none" });
      k.lip("n", 0.11, 0.035, 0.05, 0.8, 0.45, BLACK);
      k.patch("t", [[0.1, 1.82], [0.36, 1.78], [0.37, 1.71], [0.1, 1.75]], DARK);
      k.ink("t", [[0, 2.06], [0.3, 2.02], [0.46, 1.8], [0.56, 1.4], [0.6, 1.04]], { round: true });
      disc(b, 0, 0.575, 2.13, 1, 0.028, "#d8b04a");
      k.ink("s", [[0.7, 0.9], [0.66, 0.22], [-0.36, 0.22], [-0.46, 0.5], [-0.4, 0.92]]);
      k.handle(-0.26, 0.78);
      k.patch("s", [[0.78, 0.2], [0.78, 0.27], [-0.72, 0.33], [-0.78, 0.2]], BLACK, { line: false });
      k.patch("s", [[-0.6, 0.56], [-0.82, 0.74], [-0.84, 0.56], [-0.76, 0.4], [-0.66, 0.4]], DARK);
      k.patch("b", [[0, 0.735], [0.52, 0.735], [0.84, 0.7], [0.88, 0.63], [0.56, 0.6], [0, 0.6]], DARK, { lift: 0.01 });
      k.tube("b", [[0, 0.705], [0.5, 0.705], [0.72, 0.692], [0.86, 0.655]], 0.021, { c: TAIL, glow: 1, ink: "hull" }, { lift: 0.02 });
      k.write("b", "PORSCHE", 0, 0.642, 0.042, STEEL, { gap: 0.55, lift: 0.02 });
      k.plateOn(0, 0.475, -2.215, 0.4, 0.105);
      k.ink("b", [[0.27, 0.46], [0.27, 0.59]]);
      k.ink("b", [[0, 0.44], [0.8, 0.45]]);
      k.patch("b", [[0.5, 0.41], [0.76, 0.44], [0.84, 0.5], [0.82, 0.36], [0.56, 0.33]], DARK, { lift: 0.01 });
      k.net("b", [0.58, 0.78, 0.365, 0.43], 4, 3);
      k.patch("b", [[0, 0.41], [0.34, 0.41], [0.44, 0.31], [0.74, 0.28], [0.62, 0.235], [0, 0.235]], BLACK, { lift: 0.012 });
      k.pipes([-0.085, 0.085], 0.335, -2.25, 0.066, "#aab0bb");
      k.diffuser(0.72, [-0.56, -0.38, -0.22, 0.22, 0.38, 0.56]);
      for (let i = 0; i < 6; i++) {
        const z = -1.46 - i * 0.062;
        b.at(0, k.cab(z, 1)[1] + 0.01, z, 0, () => b.box(0.56 - i * 0.03, 0.012, 0.03, 0, 0, 0, { c: DARK, ink: "none" }), 0.32);
      }
      b.at(0, 1.3, -2.02, 0, () => {
        b.rbox(1.66, 0.03, 0.25, 0, 0, 0, 0.012, { c: BLACK, ink: "hull", bottom: true });
        for (const s of [1, -1]) b.box(0.022, 0.15, 0.32, s * 0.83, -0.1, 0, { c: BLACK, bottom: true });
      }, 0.13);
      for (const s of [1, -1]) b.bar([[s * 0.36, 1.33, -2], [s * 0.36, 1.38, -1.9], [s * 0.37, 1.24, -1.8], [s * 0.38, 0.93, -1.86]], 0.024, { c: BLACK, ink: "hull" }, 6);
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
      k.patch("n", [[0.42, 0.625], [0.41, 0.735], [0.6, 0.755], [0.81, 0.785], [0.845, 0.73], [0.81, 0.655], [0.62, 0.63]], DARK);
      for (const [x, r] of [[0.52, 0.046], [0.67, 0.042]]) for (const s of [1, -1]) {
        const z = k.on("n", s * x, 0.69)[2];
        disc(b, s * x, 0.69, z + 2e-3, 1, r, LAMP, { glow: 0.85, ink: "none" }, 0.014);
      }
      k.patch("n", [[0.745, 0.675], [0.775, 0.76], [0.83, 0.74], [0.8, 0.68]], "#ff9a3c", { glow: 0.3, lift: 0.01 });
      k.patch("n", [[0, 0.635], [0.35, 0.635], [0.36, 0.725], [0, 0.73]], DARK);
      k.ink("n", [[0, 0.68], [0.35, 0.68]], { lift: 0.012 });
      face(b, 0.11, 0.05, 0, 0.655, 2.275, "#d1352c");
      k.patch("n", [[0, 0.22], [0.47, 0.22], [0.52, 0.43], [0, 0.44]], DARK);
      k.patch("n", [[0, 0.25], [0.45, 0.25], [0.48, 0.4], [0, 0.41]], "#6d7280", { lift: 0.01 });
      for (const y of [0.29, 0.33, 0.37]) k.ink("n", [[0, y], [0.46, y]], { lift: 0.014 });
      k.patch("n", [[0.6, 0.25], [0.6, 0.36], [0.8, 0.37], [0.8, 0.27]], DARK);
      k.patch("n", [[0.6, 0.44], [0.6, 0.5], [0.76, 0.505], [0.76, 0.455]], "#e9ddc4", { glow: 0.3 });
      face(b, 0.4, 0.11, 0, 0.46, 2.268, "#fbf3e4");
      k.lip("n", 0.115, 0.045, 0.045, 0.87, 0.42, BLACK);
      k.ink("n", [[0, 0.535], [0.83, 0.55]]);
      k.ink("t", [[0.42, 2.2], [0.5, 1.6], [0.56, 0.98]]);
      k.ink("t", [[0, 2.2], [0.42, 2.19]]);
      for (const x of [0.36]) k.patch("t", [[x - 0.13, 1.6], [x + 0.11, 1.6], [x + 0.13, 1.47], [x - 0.1, 1.47]], DARK);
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
      k.patch("b", [[0, 0.385], [0.66, 0.385], [0.74, 0.33], [0, 0.33]], BLACK, { lift: 0.01 });
      k.diffuser(0.82, [-0.34, -0.2, -0.07, 0.07, 0.2, 0.34]);
      b.at(-0.56, 0.315, -2.34, 0, () => {
        b.lathe([[0.06, 0], [0.08, 0], [0.08, 0.22], [0.06, 0.22]], 0, 0, 0, { c: STEEL, ink: "hull", ...gloss }, 16, false);
        b.lathe([[0.066, 0.05], [0, 0.05]], 0, 0, 0, { c: DARK, ink: "none" }, 14, false);
      }, H);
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
      b.at(0, k.top(1.55) + 0.012, 1.6, 0, () => b.box(0.4, 0.035, 0.02, 0, 0, 0, { c: DARK, ink: "thin" }), -0.4);
      k.patch("n", [[0, 0.53], [0.56, 0.53], [0.62, 0.58], [0.62, 0.77], [0.56, 0.82], [0, 0.82]], DARK);
      for (const y of [0.6, 0.67, 0.74]) k.ink("n", [[0, y], [0.58, y]], { lift: 0.012 });
      k.tube("n", [[0, 0.825], [0.56, 0.825], [0.625, 0.77], [0.625, 0.58], [0.56, 0.525], [0, 0.525]], 0.01, { c: STEEL, ink: "none" });
      for (const s of [1, -1]) {
        disc(b, s * 0.725, 0.7, 2.335, 1, 0.098, STEEL, {}, 0.03);
        disc(b, s * 0.725, 0.7, 2.362, 1, 0.078, LAMP, { glow: 0.6, ink: "none" }, 0.03);
        disc(b, s * 0.12, 0.675, 2.36, 1, 0.088, STEEL, {}, 0.03);
        disc(b, s * 0.12, 0.675, 2.388, 1, 0.07, LAMP, { glow: 0.5, ink: "none" }, 0.03);
      }
      k.patch("n", [[0.18, 0.37], [0.18, 0.42], [0.5, 0.42], [0.48, 0.37]], DARK);
      b.bar([[-0.9, 0.47, 2.06], [-0.84, 0.47, 2.32], [-0.5, 0.47, 2.4], [0.5, 0.47, 2.4], [0.84, 0.47, 2.32], [0.9, 0.47, 2.06]], 0.042, { c: STEEL, ink: "hull", ...gloss }, 8);
      b.bar([[-0.88, 0.53, -2.02], [-0.82, 0.53, -2.29], [-0.5, 0.53, -2.35], [0.5, 0.53, -2.35], [0.82, 0.53, -2.29], [0.88, 0.53, -2.02]], 0.042, { c: STEEL, ink: "hull", ...gloss }, 8);
      k.ink("s", [[0.56, 0.93], [0.54, 0.28], [-0.6, 0.28], [-0.74, 0.52], [-0.7, 0.94]]);
      k.ink("s", [[2.26, 0.74], [0.5, 0.7], [-0.6, 0.62]]);
      k.ink("s", [[-0.44, 0.9], [-0.9, 0.8], [-0.96, 0.6], [-0.6, 0.62]], { round: true });
      k.patch("s", [[-0.86, 0.8], [-1.02, 0.8], [-1, 0.56], [-0.86, 0.52]], DARK);
      k.patch("s", [[1, 0.285], [1, 0.385], [-0.86, 0.385], [-0.86, 0.285]], W, { line: false });
      k.patch("s", [[1, 0.315], [1, 0.335], [-0.86, 0.335], [-0.86, 0.315]], N2, { line: false, lift: 0.01 });
      k.handle(-0.46, 0.8, STEEL);
      k.patch("cs", [[-0.68, 1.03], [-0.72, 1.2], [-1.02, 1.13], [-1.1, 1.05]], DARK);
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
        }, H - 0.16);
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
      for (let i = 0; i < 6; i++) k.patch("b", [[0.045, 0.715 + i * 0.019], [0.225, 0.712 + i * 0.018], [0.215, 0.722 + i * 0.018], [0.045, 0.725 + i * 0.019]], DARK, { line: false });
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
        b.box(0.045, 0.075, 1.72, s * 0.895, 0.8, 0.02, { c: BLACK, top: STEEL, ink: "thin", bottom: true });
        b.box(0.045, 0.075, 0.34, s * 0.885, 0.8, -1.92, { c: BLACK, top: STEEL, ink: "thin", bottom: true });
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
        for (const z of [0.62, -0.36]) for (const y of [0.72, 1.08]) b.cyl(0.018, 0.018, 0.07, s * 0.885, y, z, { c: BLACK, ink: "none" }, 6);
        b.bar([[s * 0.775, 1.9, 0.3], [s * 0.775, 1.93, -0.8], [s * 0.775, 1.9, -1.96]], 0.016, { c: BLACK, ink: "none" }, 5);
      }
      b.at(0, 0, 0, 0, () => b.loft([[0.86, 0.035, 0.6], [1.2, 0.05, 0.6], [1.98, 0.035, 0.58], [2.06, 0, 0.56]].map(([z, h, w]) => {
        const y = k.top(z);
        return [[-w, y - 0.01, z], [w, y - 0.01, z], [w * 0.94, y + h, z], [-w * 0.94, y + h, z]];
      }), S2));
      for (const s of [1, -1]) {
        b.rbox(0.13, 0.085, 0.24, s * 0.73, 1.1, 1.84, 0.03, { c: "#ff9a3c", glow: 0.35, ink: "hull" });
        k.patch("n", [[0.52, 0.76], [0.52, 1.03], [0.8, 1.03], [0.8, 0.76]], DARK, { side: s });
        disc(b, s * 0.66, 0.895, 2.105, 1, 0.118, STEEL, {}, 0.03);
        disc(b, s * 0.66, 0.895, 2.13, 1, 0.096, LAMP, { glow: 0.65, ink: "none" }, 0.03);
      }
      k.patch("n", [[0, 0.76], [0.49, 0.76], [0.49, 1.04], [0, 1.04]], DARK);
      for (const y of [0.8, 0.86, 0.92, 0.98]) b.box(0.94, 0.028, 0.03, 0, y, 2.112, { c: STEEL, ink: "thin" });
      disc(b, 0, 0.905, 2.135, 1, 0.1, STEEL, {}, 0.03);
      disc(b, 0, 0.905, 2.158, 1, 0.075, MESH, { ink: "none" }, 0.014);
      for (const a of [0, 2.094, 4.189]) b.bar([[0, 0.905, 2.182], [Math.sin(a) * 0.08, 0.905 + Math.cos(a) * 0.08, 2.176]], 9e-3, { c: STEEL, ink: "none" }, 4);
      b.rbox(1.8, 0.24, 0.3, 0, 0.44, 2.1, 0.06, S2);
      b.box(0.92, 0.12, 0.02, 0, 0.49, 2.255, { c: DARK, ink: "thin" });
      for (const s of [1, -1]) {
        b.box(0.26, 0.11, 0.02, s * 0.68, 0.49, 2.25, { c: DARK, ink: "thin" });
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
      for (const y of [0.8, 1.1]) b.rbox(0.1, 0.055, 0.035, -0.745, y, -2.13, 0.012, { c: BLACK, ink: "hull" });
      b.rbox(0.05, 0.14, 0.035, 0.62, 0.92, -2.135, 0.012, { c: BLACK, ink: "hull" });
      k.plateOn(0.47, 0.735, -2.128, 0.36, 0.105);
      k.write("b", "G 63", 0.55, 1.13, 0.054, "#f3f5f8", { gap: 0.35 });
      k.write("b", "AMG", -0.57, 1.13, 0.054, "#f3f5f8", { gap: 0.35 });
      b.box(0.86, 0.11, 0.012, 0, 0.475, -2.226, { c: BLACK, ink: "thin" });
      b.box(1, 0.05, 0.2, 0, 0.4, -2.13, { c: STEEL, bottom: true });
      b.at(0, 1.08, -2.13, 0, () => {
        b.lathe([[0.345, -0.02], [0.375, 0.02], [0.375, 0.15], [0.33, 0.185], [0, 0.185]], 0, 0, 0, { c: BLACK, ink: "hull" }, 28);
        b.lathe([[0.335, 0.165], [0.325, 0.205], [0.285, 0.215], [0, 0.218]], 0, 0, 0, { c: STEEL, ink: "hull", ...gloss }, 28);
        b.lathe([[0.275, 0.212], [0.262, 0.224], [0, 0.228]], 0, 0, 0, S2, 28);
        b.lathe([[0.088, 0.224], [0.082, 0.236], [0.066, 0.238]], 0, 0, 0, { c: STEEL, ink: "none" }, 18, false);
      }, -H);
      for (const a of [0, 2.094, 4.189]) b.bar([[0, 1.08, -2.366], [Math.sin(a) * 0.075, 1.08 + Math.cos(a) * 0.075, -2.364]], 8e-3, { c: STEEL, ink: "none" }, 4);
      b.at(0, 1.6, -2.045, Math.PI, () => {
        b.box(1.28, 0.42, 0.02, 0, -0.07, 0, { c: "#2b2933", ink: "thin" });
        b.box(1.2, 0.35, 0.02, 0, -0.035, 6e-3, { c: "#55707c", ...gloss, ink: "none" });
        for (let i = 0; i < 5; i++) b.box(1.16, 4e-3, 4e-3, 0, 0.02 + i * 0.052, 0.018, { c: "#7f97a0", ink: "none" });
        b.bar([[0.02, -0.045, 0.022], [0.3, 0.02, 0.026], [0.56, 0.03, 0.024]], 8e-3, { c: BLACK, ink: "none" }, 4);
        b.rbox(0.26, 0.03, 0.03, 0, 0.36, 0, 0.01, { c: TAIL, glow: 0.5, ink: "hull" });
      }, -0.14);
      for (const s of [1, -1]) b.bar([[s * 0.84, 0.42, -0.66], [s * 0.93, 0.4, -0.74], [s * 0.95, 0.4, -0.9]], 0.03, { c: STEEL, ink: "hull" }, 7);
      k.pipes([], 0, 0);
      k.mirror(0.6, 1.34, 0.9, BLACK);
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

// src/world/bikeFrame.ts
import * as THREE3 from "three";
var STEM = new THREE3.Vector3(0, 0.86, 0.41);
var RAKE = new THREE3.Vector3(0, 0.56, -0.3).normalize();
var WHEELS = { front: { z: 0.74, r: 0.3 }, rear: { z: -0.7, r: 0.32 } };
var STAND = new THREE3.Vector3(0.12, 0.25, -0.1);
var SADDLE = { y: 0.815, z: -0.27 };
var GRIP = { x: 0.335, y: 0.905, z: 0.235 };
var PEG = { x: 0.215, y: 0.37, z: -0.3 };
var PILLION = { y: 0.925, z: -0.61 };
var SUPER = { stem: STEM, rake: RAKE, ...WHEELS, stand: STAND, saddle: SADDLE, grip: GRIP, peg: PEG, pillion: PILLION, lean: 0.72, hang: 0.9 };
function frameOf(o) {
  const y = 0.84;
  return { ...o, stand: new THREE3.Vector3(...o.stand), rake: new THREE3.Vector3(0, 1, -o.slant).normalize(), stem: new THREE3.Vector3(0, y, o.front.z - (y - o.front.r) * o.slant - 0.03) };
}
var v = new THREE3.Vector3();

// src/world/superbike.ts
var PART = { BODY: 0, BARS: 1, FRONT: 2, REAR: 3, STAND: 4 };

// src/world/bikeKit.ts
var BLACK2 = "#23222b";
var DARK2 = "#33313c";
var CARBON = "#302f3a";
var STEEL2 = "#8b91a0";
var CHROME = "#ccd1da";
var IRON = "#5a5f6d";
var GOLD = "#d9a441";
var LAMP2 = "#fff3cf";
var TAIL2 = "#ff4a42";
var AMBER = "#ff9a3c";
var LEATHER = "#3a2c30";
var hull = (c, o = {}) => ({ c, ink: "hull", ...o });
var bare = (c, o = {}) => ({ c, ink: "none", ...o });
var shine = (c, o = {}) => ({ c, ink: "hull", fx: FX.GLOSS, ...o });
var H2 = Math.PI / 2;
var across = (b, x0, x1, y, z, r, k, r1 = r, seg = 14) => b.at(x0, y, z, 0, () => b.cyl(r, r1, Math.abs(x1 - x0), 0, 0, 0, k, seg), 0, -Math.sign(x1 - x0) * H2);
var body = (b, rows, k, cap) => b.loft(rows.map(([z, p]) => [...p.map((q) => [q[0], q[1], z + (q[2] ?? 0)]), ...p.slice(1, -1).reverse().map((q) => [-q[0], q[1], z + (q[2] ?? 0)])]), k, cap);
var pod = (b, rows, k, full = 0.55, cap) => body(b, rows.map(([z, t, w, l]) => [z, [[0, t], [w * 0.52, t - (t - l) * 0.05], [w * 0.9, t - (t - l) * 0.24], [w, t - (t - l) * full], [w * 0.8, l + (t - l) * 0.12], [0, l]]]), k, cap);
var blade = (b, s, rows, k, thick = 0.022) => b.loft(rows.map(([z, top, bot, x, out]) => [[s * x, top, z], [s * (x + out), top + (bot - top) * 0.38, z], [s * (x + out * 0.7), top + (bot - top) * 0.75, z], [s * (x - 0.012), bot, z], [s * (x - thick - 0.012), bot, z], [s * (x - thick), top, z]]), k);
function wheel(b, { z, r }, half, o) {
  const rim = r - (o.tyre ?? 0.085), ring = (rad, x, w, k, seg = 5) => b.bar(Array.from({ length: 23 }, (_, i) => {
    const a = i / 22 * Math.PI * 2;
    return [x, Math.sin(a) * rad, Math.cos(a) * rad];
  }), w, k, seg, 28);
  b.at(0, r, z, 0, () => {
    b.at(0, 0, 0, 0, () => {
      b.lathe([[rim, -half * 0.86], [rim + 0.03, -half], [r - 0.03, -half * 0.94], [r - 8e-3, -half * 0.55], [r, 0], [r - 8e-3, half * 0.55], [r - 0.03, half * 0.94], [rim + 0.03, half], [rim, half * 0.86]], 0, 0, 0, hull(BLACK2), 28);
      b.lathe([[rim, half * 0.86], [rim - 0.014, 0], [rim, -half * 0.86]], 0, 0, 0, bare(o.rim), 28);
    }, 0, -H2);
    for (const s of [-1, 1]) {
      if (o.white) b.at(0, 0, 0, 0, () => b.lathe([[r - 0.026, s * half * 0.97], [rim + 0.024, s * half * 1.03]], 0, 0, 0, bare("#f6efe0"), 28), 0, -H2);
      ring(rim + 3e-3, s * half * 0.86, 85e-4, bare(o.band ?? o.rim));
    }
    if (o.knob) for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      b.at(0, Math.sin(a) * (r - 4e-3), Math.cos(a) * (r - 4e-3), 0, () => b.box(half * (i % 2 ? 1.5 : 1), 0.018, 0.03, 0, 0, 0, bare("#1c1b22")), H2 - a);
    }
    across(b, -half * 0.8, half * 0.8, 0, 0, 0.042, hull(o.spoke ?? STEEL2), 0.042, 12);
    const n = o.n ?? 5, c = hull(o.spoke ?? "#4a4954");
    if (o.kind === "cast") for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      b.bar([[0, Math.sin(a) * 0.03, Math.cos(a) * 0.03], [0, Math.sin(a) * rim * 0.6, Math.cos(a) * rim * 0.6]], 0.02, c, 5);
      for (const d of [-0.2, 0.2]) b.bar([[0, Math.sin(a) * rim * 0.5, Math.cos(a) * rim * 0.5], [0, Math.sin(a + d) * (rim + 4e-3), Math.cos(a + d) * (rim + 4e-3)]], 0.0135, c, 5);
    }
    else if (o.kind === "wire") for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, d = i % 2 ? 0.34 : -0.34, s = i % 4 < 2 ? 1 : -1;
      b.bar([[s * half * 0.62, Math.sin(a) * 0.036, Math.cos(a) * 0.036], [0, Math.sin(a + d) * rim, Math.cos(a + d) * rim]], 42e-4, bare(o.spoke ?? CHROME), 3);
    }
    else for (const s of [-1, 1]) {
      b.at(0, 0, 0, 0, () => {
        b.lathe([[rim, s * half * 0.8], [rim * 0.72, s * half * 0.42], [rim * 0.5, s * half * 0.66], [0, s * half * 0.74]], 0, 0, 0, shine(o.rim), 20);
      }, 0, -H2);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        b.ball(0.012, 0.02, 0.02, s * half * 0.52, Math.sin(a) * rim * 0.74, Math.cos(a) * rim * 0.74, bare(BLACK2), 0, 5);
      }
    }
  });
}
function brake(b, { z, r }, x, size, bell = CARBON) {
  across(b, x - 4e-3, x + 4e-3, r, z, size, hull("#aeb3bd"), size, 24);
  for (const s of [-1, 1]) across(b, x + s * 2e-3, x + s * 9e-3, r, z, size * 0.58, bare(bell), size * 0.58, 16);
}
var forkAt = (F, y) => F.front.z + (y - F.front.r) * F.rake.z / F.rake.y;
function fork(b, F, x, top, o) {
  const r = F.front.r, m = o.at ?? 0.56, t = o.thick ?? 0.027, Z = (y, d = 0) => forkAt(F, y) - d;
  for (const s of [-1, 1]) {
    b.bar([[s * x, top, Z(top)], [s * x, m, Z(m)]], o.flip ? t * 0.72 : t, shine(o.flip ? CHROME : o.high), 9);
    b.bar([[s * x, m + 0.02, Z(m + 0.02)], [s * x, r - 0.01, Z(r - 0.01)]], o.flip ? t : t * 0.7, shine(o.flip ? o.high : o.low ?? "#c9ced6"), 9);
    if (o.boot) b.bar([[s * x, m + 0.14, Z(m + 0.14)], [s * x, m - 0.02, Z(m - 0.02)]], t * 1.15, hull(o.boot), 8);
    b.rbox(0.04, 0.085, 0.066, s * x, r - 0.045, Z(r) - 4e-3, 0.015, hull(o.flip ? o.high : CARBON));
    if (o.caliper) b.rbox(0.034, 0.095, 0.058, s * (x - 6e-3), r + 0.045, Z(r) - 0.116, 0.014, hull(o.caliper));
  }
  for (const y of [top - 0.02, Math.min(top - 0.2, 0.7)]) b.at(0, y, Z(y), 0, () => b.box(x * 2 + 0.05, 0.026, 0.07, 0, -0.013, 0, { c: "#4b4a57", top: "#6d7280", ink: "thin" }), Math.atan2(-F.rake.z, F.rake.y));
}
function bars(b, F, via, o = {}) {
  const G = F.grip, tube = shine(o.c ?? IRON);
  for (const s of [-1, 1]) {
    b.bar([...via.map(([x, y, z]) => [s * x, y, z]), [s * (G.x - 0.05), G.y, G.z + 0.028]], o.r ?? 0.0125, tube, 7);
    const p = (t) => [s * (G.x + 0.062 * t), G.y - 1e-3 * t, G.z - 0.034 * t];
    b.bar([p(-1), p(1)], 0.0195, hull(o.grip ?? BLACK2), 9);
    b.bar([p(0.98), p(1.14)], 0.0215, hull(o.c ?? STEEL2), 9);
    b.rbox(0.034, 0.03, 0.04, s * (G.x - 0.095), G.y - 0.016, G.z + 0.055, 0.01, hull(BLACK2));
    b.bar([[s * (G.x - 0.09), G.y - 0.01, G.z + 0.085], [s * (G.x - 0.03), G.y - 0.01, G.z + 0.082], [s * (G.x + 0.062), G.y - 0.018, G.z + 0.03]], 65e-4, hull("#aeb3bd"), 5);
    if (o.mirror) {
      const h = o.lift ?? 0.16;
      b.bar([[s * (G.x - 0.08), G.y + 0.01, G.z + 0.045], [s * (G.x - 0.02), G.y + h * 0.7, G.z + 0.075], [s * (G.x + 0.035), G.y + h, G.z + 0.07]], 65e-4, hull(o.mirror), 5);
      b.at(s * (G.x + 0.045), G.y + h + 0.012, G.z + 0.062, s * 0.1, () => {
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
    b.lathe([[r * 0.92, 0.016], [r * 0.6, 0.034], [0, 0.042]], 0, 0, 0, bare(LAMP2, { glow: 0.75 }), 18);
  }, H2);
}
var blinker = (b, x, y, z, from, c = BLACK2) => {
  b.bar([[from, y, z], [x, y, z]], 8e-3, hull(c), 5);
  b.ball(0.022, 0.02, 0.03, x, y, z, hull(AMBER, { glow: 0.3 }), 0, 6);
};
function barrel(b, x, y, z, tilt, w, d, h, o) {
  b.at(x, y, z, 0, () => {
    const n = o.n ?? 6;
    if (o.round) b.cyl(w * 0.42, w * 0.42, h, 0, 0, 0, hull(o.core ?? DARK2), 14);
    else b.box(w * 0.82, h, d * 0.82, 0, 0, 0, hull(o.core ?? DARK2));
    for (let i = 0; i < n; i++) {
      const q = 0.02 + (h - 0.03) * i / (n - 1);
      if (o.round) b.cyl(w * 0.52, w * 0.52, 0.01, 0, q, 0, bare(o.fin), 16);
      else b.box(w, 0.01, d, 0, q, 0, bare(o.fin));
    }
    b.rbox(w * 1.02, h * 0.42, d * 1.02, 0, h, 0, Math.min(0.03, h * 0.14), shine(o.head));
  }, tilt, o.side ?? 0);
}
function guard(b, { z, r }, a, c, w, gap, k, o = {}) {
  const n = o.n ?? 11, R = r + gap, deep = o.deep ?? 0.05;
  b.loft(Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), q = a + (c - a) * t, u = w * (1 - (o.taper ?? 0.25) * Math.abs(2 * t - 1) ** 3), C = Math.cos(q), S2 = Math.sin(q), at = (x, d) => [x, r + S2 * (R + d), z + C * (R + d)];
    return [at(-u, -deep), at(-u * 0.92, 0), at(-u * 0.5, 0.02), at(0, 0.026), at(u * 0.5, 0.02), at(u * 0.92, 0), at(u, -deep), at(u * 0.9, -deep), at(u * 0.8, -0.012), at(0, 0.01), at(-u * 0.8, -0.012), at(-u * 0.9, -deep)];
  }), k);
}
function pegs(b, F, from, c = CARBON) {
  const P = F.peg;
  for (const s of [-1, 1]) {
    b.bar([[s * from[0], from[1], from[2]], [s * (P.x - 0.06), P.y - 0.012, P.z]], 0.014, hull(c), 6);
    b.bar([[s * (P.x - 0.06), P.y - 0.012, P.z], [s * (P.x + 0.06), P.y - 0.018, P.z]], 0.013, hull(BLACK2), 6);
  }
}
function shock(b, from, to, r, coil, core = IRON) {
  b.bar([from, to], r * 0.55, hull(core), 7);
  const n = 9;
  for (let i = 1; i < n; i++) {
    const t = 0.12 + 0.76 * i / n, p = from.map((v3, j) => v3 + (to[j] - v3) * t), q = from.map((v3, j) => v3 + (to[j] - v3) * (t + 0.035));
    b.bar([p, q], r, bare(coil), 8);
  }
}
var prop = (b, F, c = BLACK2) => {
  const s = F.stand;
  b.bar([[s.x, s.y, s.z], [s.x + 0.1, 0.06, s.z + 0.01], [s.x + 0.125, 0.012, s.z + 0.07]], 0.013, hull(c), 6);
};

// src/world/bikeModels.ts
var both = (f) => {
  f(1);
  f(-1);
};
var PANIGALE = frameOf({ slant: 0.5, front: { z: 0.72, r: 0.3 }, rear: { z: -0.7, r: 0.32 }, stand: [0.12, 0.25, -0.1], saddle: { y: 0.825, z: -0.26 }, grip: { x: 0.335, y: 0.895, z: 0.24 }, peg: { x: 0.215, y: 0.39, z: -0.31 }, pillion: { y: 0.945, z: -0.56 }, lean: 0.74, hang: 1 });
var panigale = { id: "panigale", name: "Ducati Panigale V4", line: "V4 superbike  /  214 hp", frame: PANIGALE, tune: { top: 1.12, push: 1.12, lean: 0.05, quick: 1.15, dirt: 0 }, voice: VOICES.panigale, build(on) {
  const F = PANIGALE, R = "#d3222a", red = shine(R), W = "#f4ede2";
  on(PART.FRONT, (b) => {
    wheel(b, F.front, 0.058, { rim: "#2c2b34", kind: "cast", n: 6, band: R, spoke: "#3a3943" });
    both((s) => brake(b, F.front, s * 0.064, 0.14));
  });
  on(PART.REAR, (b) => {
    wheel(b, F.rear, 0.096, { rim: "#2c2b34", kind: "cast", n: 6, band: R, spoke: "#3a3943" });
    across(b, -0.085, -0.1, F.rear.r, F.rear.z, 0.075, hull(R), 0.06);
    brake(b, F.rear, 0.075, 0.1);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.29, 0.22, 0.4, 0, 0.22, 0, 0.045, hull(IRON));
    barrel(b, 0, 0.38, 0.14, 0.75, 0.27, 0.16, 0.16, { fin: "#6d7280", head: "#8b4a3a" });
    barrel(b, 0, 0.42, -0.05, -0.45, 0.24, 0.15, 0.14, { fin: "#6d7280", head: "#8b4a3a" });
    both((s) => {
      across(b, s * 0.145, s * 0.18, 0.31, -0.05, 0.085, hull("#a33b35"), 0.078, 16);
      across(b, s * 0.18, s * 0.19, 0.31, -0.05, 0.05, bare(s > 0 ? GOLD : CARBON), 0.046, 12);
    });
    b.box(0.3, 0.3, 0.035, 0, 0.3, 0.4, { c: "#3a3945", ink: "thin" });
    b.bar([[0.02, 0.44, -0.18], [0.12, 0.43, -0.33], [0.15, 0.38, -0.52], [0.14, 0.33, -0.7]], 0.05, shine("#a9afbb"), 9);
    b.bar([[0.12, 0.52, -0.3], [0.145, 0.44, -0.52], [0.14, 0.36, -0.68]], 0.022, shine("#a9afbb"), 6);
    shock(b, [0.06, 0.7, -0.3], [0.08, 0.43, -0.34], 0.034, "#e2b84a");
    both((s) => b.rbox(0.035, 0.17, 0.11, s * 0.165, 0.37, -0.235, 0.015, hull(CARBON)));
    pegs(b, F, [0.165, 0.43, -0.24]);
    pod(b, [[0.2, 0.235, 0.12, 0.125], [0.02, 0.235, 0.15, 0.115], [-0.22, 0.235, 0.14, 0.125], [-0.36, 0.25, 0.1, 0.16]], shine("#9a93a8"));
    for (const y of [0.185, 0.245]) {
      b.bar([[-0.1, y, -0.22], [-0.16, y + 0.015, -0.37], [-0.175, y + 0.025, -0.44]], 0.031, hull("#8c84a8"), 10);
      b.bar([[-0.174, y + 0.024, -0.43], [-0.177, y + 0.026, -0.452]], 0.021, bare("#121117"), 8);
    }
    const nose = (z, top, w, bot) => [z, [[0, top], [w * 0.55, top - 0.012], [w * 0.97, top - (top - bot) * 0.32], [w, top - (top - bot) * 0.52], [w * 0.6, bot], [0, bot]]];
    body(b, [nose(0.965, 0.8, 0.06, 0.745), nose(0.915, 0.846, 0.13, 0.7), nose(0.8, 0.915, 0.18, 0.66), nose(0.64, 0.972, 0.212, 0.63), nose(0.5, 1, 0.228, 0.63), nose(0.4, 0.99, 0.228, 0.66)], red, "#1d1c24");
    body(b, [[0.79, [[0, 0.926], [0.055, 0.912], [0.08, 0.885], [0, 0.88]]], [0.67, [[0, 1.03], [0.095, 0.985], [0.128, 0.925], [0, 0.92]]], [0.53, [[0, 1.115], [0.118, 1.062], [0.154, 0.965], [0, 0.95]]], [0.43, [[0, 1.142], [0.122, 1.092], [0.158, 0.985], [0, 0.97]]]], shine("#4d5a70"), "#25262f");
    both((s) => {
      b.bar([[s * 0.04, 0.772, 0.968], [s * 0.11, 0.775, 0.918], [s * 0.175, 0.795, 0.812], [s * 0.205, 0.815, 0.69]], 0.025, hull(BLACK2), 7);
      b.bar([[s * 0.044, 0.8, 0.962], [s * 0.112, 0.812, 0.906], [s * 0.172, 0.838, 0.8]], 85e-4, bare("#fffbe8", { glow: 0.95 }), 5);
      for (const [y, z] of [[0.8, 0.6], [0.7, 0.56]]) b.at(s * 0.27, y, z, s * 0.12, () => {
        b.box(0.13, 0.01, 0.11, 0, 0, 0, { c: R, ink: "thin" });
        b.box(9e-3, 0.065, 0.12, s * 0.065, -0.03, 0, { c: R, ink: "thin" });
      }, 0.1, -s * 0.1);
      blade(b, s, [[0.61, 0.73, 0.6, 0.185, 0.014], [0.5, 0.755, 0.4, 0.208, 0.024], [0.34, 0.745, 0.235, 0.214, 0.028], [0.16, 0.7, 0.165, 0.204, 0.028], [-0.02, 0.56, 0.15, 0.19, 0.02], [-0.17, 0.36, 0.16, 0.168, 8e-3]], red);
      for (const [y, z] of [[0.6, 0.315], [0.5, 0.27]]) b.bar([[s * 0.238, y + 0.03, z + 0.07], [s * 0.244, y - 0.01, z - 0.01], [s * 0.234, y - 0.05, z - 0.1]], 0.014, hull(BLACK2), 6);
      b.bar([[s * 0.218, 0.245, 0.3], [s * 0.216, 0.215, 0.12], [s * 0.196, 0.2, -0.05]], 0.012, bare(W), 5);
    });
    pod(b, [[0.4, 0.26, 0.14, 0.16], [0.14, 0.24, 0.178, 0.125], [-0.18, 0.21, 0.135, 0.14]], red);
    const tank = (z, top, w, bot) => [z, [[0, top], [w * 0.55, top - 0.01], [w * 0.95, top - 0.055], [w, top - 0.115], [w * 0.72, bot], [0, bot]]];
    body(b, [tank(0.37, 0.945, 0.12, 0.74), tank(0.29, 1, 0.168, 0.72), tank(0.15, 1.022, 0.198, 0.72), tank(0.02, 1, 0.192, 0.72), tank(-0.09, 0.925, 0.132, 0.72), tank(-0.17, 0.858, 0.088, 0.74)], red);
    b.at(0, 1.018, 0.19, 0, () => b.cyl(0.036, 0.034, 0.014, 0, 0, 0, hull(STEEL2), 14), 0.02);
    body(b, [[0.16, [[0, 0.78], [0.12, 0.78], [0.14, 0.7], [0.1, 0.58], [0, 0.56]]], [-0.1, [[0, 0.78], [0.12, 0.78], [0.14, 0.7], [0.1, 0.56], [0, 0.54]]], [-0.36, [[0, 0.79], [0.1, 0.79], [0.12, 0.74], [0.07, 0.64], [0, 0.63]]]], hull(CARBON));
    body(b, [[-0.1, [[0, 0.825], [0.075, 0.822], [0.095, 0.8], [0, 0.78]]], [-0.24, [[0, 0.825], [0.11, 0.818], [0.132, 0.792], [0, 0.765]]], [-0.4, [[0, 0.84], [0.112, 0.832], [0.13, 0.8], [0, 0.775]]], [-0.46, [[0, 0.885], [0.09, 0.875], [0.112, 0.81], [0, 0.8]]]], hull(LEATHER, { top: "#4c3b40" }));
    both((s) => {
      b.loft([[-0.14, 0.78, 0.735, 0.1, 0.03], [-0.38, 0.8, 0.74, 0.125, 0.03], [-0.54, 0.895, 0.81, 0.125, 0.045], [-0.7, 0.945, 0.88, 0.105, 0.04], [-0.83, 0.965, 0.925, 0.07, 0.03]].map(([z, t, l, x, w]) => [[s * x, t, z], [s * (x + 0.012), (t + l) / 2, z], [s * x, l, z], [s * (x - w), l, z], [s * (x - w), t, z]]), red);
      b.bar([[s * 0.07, 0.962, -0.835], [s * 0.08, 0.945, -0.838], [s * 0.045, 0.925, -0.836]], 9e-3, bare(TAIL2, { glow: 0.85 }), 5);
    });
    b.loft([[-0.5, 0.895, 0.05], [-0.62, 0.93, 0.08], [-0.76, 0.955, 0.075]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - 0.025, z], [-w, y - 0.025, z]]), hull(LEATHER));
    b.bar([[0, 0.86, -0.72], [0, 0.74, -0.88]], 0.013, hull(BLACK2), 6);
    b.at(0, 0.68, -0.9, Math.PI, () => b.box(0.2, 0.075, 0.01, 0, -0.038, 0, { c: "#f6e7bf", ink: "thin" }), -0.2);
    guard(b, F.rear, 1.2, 2.2, 0.075, 0.018, hull(CARBON), { n: 6, deep: 0.01 });
  });
  on(PART.BARS, (b) => {
    fork(b, F, 0.098, 0.905, { high: GOLD, caliper: R });
    bars(b, F, [[0.098, 0.89, 0.4], [0.165, 0.89, 0.345]], { mirror: void 0 });
    guard(b, F.front, 0.35, 2.15, 0.07, 0.016, red, { taper: 0.4, deep: 0.045, n: 8 });
  });
  on(PART.STAND, (b) => prop(b, F));
} };
var CRUISER = frameOf({ slant: 0.62, front: { z: 0.93, r: 0.33 }, rear: { z: -0.7, r: 0.32 }, stand: [0.14, 0.24, 0.02], saddle: { y: 0.675, z: -0.3 }, grip: { x: 0.375, y: 1.015, z: 0.15 }, peg: { x: 0.27, y: 0.27, z: 0.22 }, pillion: { y: 0.775, z: -0.6 }, lean: 0.08, hang: 0.08 });
var cruiser = { id: "cruiser", name: "Harley-Davidson Softail", line: "V-twin cruiser  /  1,868 cc", frame: CRUISER, tune: { top: 0.84, push: 0.85, lean: -0.2, quick: 0.72, dirt: 0.1 }, voice: VOICES.cruiser, build(on) {
  const F = CRUISER, C = "#7c1f2a", paint = shine(C), chrome = shine(CHROME), O = "#e8933a";
  on(PART.FRONT, (b) => {
    wheel(b, F.front, 0.068, { rim: CHROME, kind: "wire", n: 32, white: true, tyre: 0.1 });
    brake(b, F.front, 0.062, 0.13);
  });
  on(PART.REAR, (b) => {
    wheel(b, F.rear, 0.105, { rim: CHROME, kind: "wire", n: 32, white: true, tyre: 0.105 });
    across(b, 0.1, 0.112, F.rear.r, F.rear.z, 0.115, hull(DARK2), 0.115, 20);
    brake(b, F.rear, -0.085, 0.11);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.27, 0.2, 0.44, 0, 0.215, 0.02, 0.06, hull(IRON));
    across(b, 0.135, 0.165, 0.315, 0.06, 0.105, chrome, 0.09, 20);
    across(b, -0.135, -0.16, 0.31, 0.1, 0.08, chrome, 0.065, 18);
    pod(b, [[-0.05, 0.41, 0.12, 0.22], [-0.24, 0.42, 0.13, 0.22], [-0.36, 0.38, 0.1, 0.24]], hull("#6a6f7d"));
    across(b, 0.125, 0.155, 0.32, -0.24, 0.08, chrome, 0.07, 18);
    b.loft([[0.12, 0.385, 0.25], [-0.02, 0.385, 0.245], [-0.22, 0.375, 0.25]].map(([z, t, l]) => [[0.155, t, z], [0.172, (t + l) / 2, z], [0.155, l, z], [0.12, l, z], [0.12, t, z]]), chrome);
    for (const t of [0.39, -0.39]) barrel(b, 0, 0.385, 0.07 + t * 0.1, t, 0.175, 0.175, 0.2, { fin: "#aab0bc", core: "#3a3943", head: "#c4c9d3", n: 9, round: true });
    across(b, -0.07, -0.165, 0.545, 0.075, 0.085, chrome, 0.08, 20);
    across(b, -0.165, -0.172, 0.545, 0.075, 0.045, bare(O), 0.045, 14);
    both((s) => b.bar([[s * 0.055, 0.38, 0.07], [s * 0.06, 0.56, 0.15]], 9e-3, chrome, 5));
    b.bar([[-0.1, 0.6, 0.2], [-0.175, 0.55, 0.25], [-0.2, 0.4, 0.2], [-0.2, 0.3, 0.02], [-0.2, 0.285, -0.25], [-0.2, 0.285, -0.86]], 0.034, chrome, 10);
    b.bar([[-0.1, 0.6, -0.08], [-0.185, 0.52, -0.09], [-0.2, 0.4, -0.16], [-0.2, 0.375, -0.32], [-0.2, 0.375, -0.74]], 0.034, chrome, 10);
    for (const [y, z] of [[0.285, -0.865], [0.375, -0.745]]) b.bar([[-0.2, y, z + 0.02], [-0.2, y, z - 4e-3]], 0.025, bare("#121117"), 9);
    both((s) => {
      b.bar([[s * 0.045, 0.8, 0.55], [s * 0.11, 0.5, 0.52], [s * 0.13, 0.22, 0.36], [s * 0.13, 0.19, 0], [s * 0.12, 0.26, -0.32], [s * 0.11, 0.34, -0.45]], 0.019, hull(BLACK2), 7);
      b.bar([[s * 0.11, 0.34, -0.4], [s * 0.135, 0.33, -0.7]], 0.028, hull(BLACK2), 8);
      b.bar([[s * 0.06, 0.72, 0.1], [s * 0.09, 0.62, -0.42], [s * 0.125, 0.4, -0.62]], 0.018, hull(BLACK2), 7);
      b.rbox(0.12, 0.026, 0.28, s * F.peg.x, F.peg.y - 0.034, F.peg.z + 0.03, 0.012, hull(DARK2));
      b.bar([[s * 0.13, 0.23, 0.16], [s * 0.22, 0.235, 0.2]], 0.016, hull(BLACK2), 6);
    });
    b.bar([[0, 0.84, 0.55], [0, 0.76, 0.2], [0, 0.66, -0.25]], 0.024, hull(BLACK2), 7);
    pod(b, [[0.42, 0.8, 0.055, 0.735], [0.34, 0.855, 0.12, 0.69], [0.2, 0.885, 0.168, 0.665], [0.04, 0.865, 0.17, 0.65], [-0.1, 0.8, 0.115, 0.65], [-0.2, 0.735, 0.055, 0.665]], paint, 0.6);
    b.at(0, 0.872, 0.16, 0, () => {
      b.lathe([[0.062, 0], [0.062, 0.018], [0.05, 0.024]], 0, 0, 0, chrome, 18);
      b.lathe([[0.05, 0.02], [0, 0.022]], 0, 0, 0, bare("#f6efe0"), 16);
      b.bar([[0, 0.026, 0], [0.03, 0.026, 0.02]], 4e-3, bare(TAIL2), 4);
    }, 0.1);
    both((s) => {
      b.bar([[s * 0.128, 0.8, 0.33], [s * 0.172, 0.795, 0.18], [s * 0.16, 0.755, 0]], 7e-3, bare(O), 5);
      b.bar([[s * 0.124, 0.735, 0.32], [s * 0.166, 0.715, 0.18], [s * 0.15, 0.695, 0]], 7e-3, bare(O), 5);
    });
    pod(b, [[-0.12, 0.705, 0.085, 0.62], [-0.24, 0.69, 0.165, 0.59], [-0.36, 0.7, 0.175, 0.59], [-0.45, 0.775, 0.15, 0.61], [-0.5, 0.795, 0.11, 0.66]], hull(LEATHER, { top: "#4c3b40" }));
    pod(b, [[-0.47, 0.765, 0.095, 0.69], [-0.6, 0.785, 0.115, 0.71], [-0.74, 0.755, 0.085, 0.7]], hull(LEATHER, { top: "#4c3b40" }));
    guard(b, F.rear, 0.75, 3, 0.13, 0.035, paint, { deep: 0.1, taper: 0.15 });
    both((s) => b.bar([[s * 0.135, 0.6, -0.45], [s * 0.14, 0.585, -0.72], [s * 0.138, 0.5, -0.9]], 0.015, chrome, 6));
    b.bar([[0, 0.52, -1.045], [0, 0.5, -1.075]], 0.042, hull(TAIL2, { glow: 0.5 }), 9);
    b.at(0, 0.4, -1.085, Math.PI, () => b.box(0.2, 0.1, 0.01, 0, -0.05, 0, { c: "#f6e7bf", ink: "thin" }), -0.15);
    both((s) => blinker(b, s * 0.17, 0.53, -1, s * 0.05, CHROME));
    both((s) => b.rbox(0.06, 0.13, 0.16, s * 0.125, 0.46, -0.3, 0.02, paint));
  });
  on(PART.BARS, (b) => {
    const Z = (y) => forkAt(F, y);
    fork(b, F, 0.105, 0.86, { high: CHROME, low: CHROME, at: 0.6, thick: 0.036 });
    both((s) => b.bar([[s * 0.105, 0.62, Z(0.62)], [s * 0.105, 0.34, Z(0.34)]], 0.034, chrome, 9));
    b.rbox(0.034, 0.095, 0.058, 0.095, F.front.r + 0.03, Z(F.front.r) - 0.115, 0.014, chrome);
    lamp(b, 0, 0.815, Z(0.815) + 0.115, 0.098, CHROME, 0.13);
    both((s) => {
      lamp(b, s * 0.165, 0.765, Z(0.765) + 0.085, 0.048, CHROME, 0.05);
      b.bar([[s * 0.06, 0.76, Z(0.76) + 0.04], [s * 0.165, 0.765, Z(0.765) + 0.05]], 0.011, chrome, 6);
    });
    guard(b, F.front, 0.25, 2.75, 0.098, 0.03, paint, { deep: 0.085, taper: 0.18 });
    bars(b, F, [[0.045, 0.865, Z(0.86) + 0.01], [0.055, 0.965, Z(0.9) - 0.01], [0.17, 1.02, 0.28], [0.29, 1.025, 0.215]], { c: CHROME, mirror: CHROME, r: 0.015, lift: 0.13 });
  });
  on(PART.STAND, (b) => prop(b, F, CHROME));
} };
var GS = frameOf({ slant: 0.48, front: { z: 0.8, r: 0.335 }, rear: { z: -0.72, r: 0.325 }, stand: [0.15, 0.3, -0.06], saddle: { y: 0.835, z: -0.23 }, grip: { x: 0.385, y: 1.15, z: 0.235 }, peg: { x: 0.225, y: 0.39, z: -0.17 }, pillion: { y: 0.905, z: -0.56 }, lean: 0.16, hang: 0.12 });
var gs = { id: "gs", name: "BMW R 1250 GS", line: "Boxer twin  /  goes anywhere", frame: GS, tune: { top: 0.9, push: 0.92, lean: -0.06, quick: 0.92, dirt: 0.65 }, voice: VOICES.gs, build(on) {
  const F = GS, W = "#efece4", B = "#2c62c0", R = "#d3352c", white = shine(W), alu = shine("#b9bec8");
  on(PART.FRONT, (b) => {
    wheel(b, F.front, 0.06, { rim: "#3a3943", kind: "wire", n: 28, spoke: "#aeb3bd", knob: true, tyre: 0.08 });
    both((s) => brake(b, F.front, s * 0.066, 0.135));
  });
  on(PART.REAR, (b) => {
    wheel(b, F.rear, 0.085, { rim: "#3a3943", kind: "wire", n: 28, spoke: "#aeb3bd", knob: true, tyre: 0.095 });
    brake(b, F.rear, 0.07, 0.1);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.27, 0.27, 0.42, 0, 0.285, 0.06, 0.05, hull("#5c5f69"));
    both((s) => {
      b.at(s * 0.13, 0.445, 0.15, 0, () => {
        b.cyl(0.078, 0.078, 0.16, 0, 0, 0, hull("#6d7280"), 14);
        for (let i = 0; i < 6; i++) b.cyl(0.094, 0.094, 9e-3, 0, 0.015 + i * 0.024, 0, bare("#9aa0ad"), 14);
      }, 0, -s * Math.PI / 2 + s * 0.05);
      b.rbox(0.095, 0.165, 0.175, s * 0.325, 0.365, 0.15, 0.035, shine("#c3c8d1"));
      b.rbox(0.018, 0.11, 0.12, s * 0.375, 0.392, 0.15, 8e-3, hull(IRON));
      b.bar([[s * 0.1, 0.66, 0.36], [s * 0.36, 0.6, 0.3], [s * 0.415, 0.44, 0.18], [s * 0.36, 0.285, 0.16], [s * 0.12, 0.25, 0.2]], 0.015, hull(STEEL2), 7);
      b.bar([[s * 0.31, 0.4, 0.23], [s * 0.25, 0.3, 0.3], [s * 0.12, 0.22, 0.2], [s * 0.06, 0.21, -0.1]], 0.022, hull("#a98f80"), 8);
    });
    b.loft([[0.4, 0.33, 0.11], [0.28, 0.22, 0.15], [0.05, 0.195, 0.15], [-0.12, 0.2, 0.13]].map(([z, y, w]) => [[-w, y + 0.03, z], [-w * 0.7, y, z], [w * 0.7, y, z], [w, y + 0.03, z], [w * 0.7, y + 0.035, z], [-w * 0.7, y + 0.035, z]]), alu);
    b.box(0.28, 0.24, 0.04, 0, 0.52, 0.42, { c: "#3a3945", ink: "thin" });
    both((s) => {
      b.bar([[s * 0.06, 0.92, 0.46], [s * 0.15, 0.72, 0.2], [s * 0.16, 0.5, -0.16]], 0.02, hull(R), 7);
      b.bar([[s * 0.15, 0.72, 0.2], [s * 0.15, 0.74, -0.2], [s * 0.12, 0.8, -0.62]], 0.017, hull(R), 7);
      b.bar([[s * 0.16, 0.5, -0.16], [s * 0.12, 0.78, -0.55]], 0.015, hull(R), 6);
      b.rbox(0.03, 0.13, 0.09, s * 0.165, 0.37, -0.18, 0.014, hull(CARBON));
    });
    pegs(b, F, [0.165, 0.42, -0.18]);
    b.bar([[-0.08, 0.44, -0.2], [-0.125, 0.4, -0.45], [-0.125, F.rear.r, F.rear.z]], 0.05, hull("#4b4d57"), 10);
    across(b, -0.075, -0.165, F.rear.r, F.rear.z, 0.088, hull("#5c5f69"), 0.075, 16);
    shock(b, [0, 0.74, -0.24], [-0.03, 0.44, -0.36], 0.036, "#e8e2d4");
    b.bar([[-0.06, 0.22, -0.1], [0.12, 0.25, -0.24], [0.185, 0.33, -0.36]], 0.03, hull("#a58d86"), 8);
    b.bar([[0.185, 0.33, -0.36], [0.205, 0.47, -0.8]], 0.056, shine("#a7abb6"), 12);
    b.bar([[0.205, 0.468, -0.79], [0.206, 0.474, -0.812]], 0.034, bare("#121117"), 9);
    pod(b, [[0.44, 0.97, 0.075, 0.8], [0.32, 1.055, 0.165, 0.74], [0.16, 1.08, 0.205, 0.72], [0.02, 1.035, 0.19, 0.7], [-0.1, 0.93, 0.115, 0.72], [-0.16, 0.86, 0.085, 0.75]], white, 0.5);
    b.loft([[0.4, 1.018, 0.05], [0.3, 1.07, 0.075], [0.16, 1.09, 0.08], [0.03, 1.046, 0.07], [-0.08, 0.948, 0.05]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - 0.02, z], [-w, y - 0.02, z]]), hull(DARK2));
    both((s) => {
      blade(b, s, [[0.54, 0.93, 0.8, 0.095, 0.02], [0.42, 0.975, 0.7, 0.165, 0.03], [0.28, 0.955, 0.62, 0.205, 0.03], [0.14, 0.9, 0.66, 0.208, 0.015]], shine(B));
      b.bar([[s * 0.135, 0.955, 0.5], [s * 0.212, 0.905, 0.36], [s * 0.238, 0.8, 0.2]], 0.01, bare(R), 5);
      b.rbox(0.03, 0.12, 0.3, s * 0.135, 0.665, -0.16, 0.014, hull(CARBON));
    });
    body(b, [[1.02, [[0, 0.795], [0.022, 0.792], [0.03, 0.78], [0, 0.772]]], [0.9, [[0, 0.86], [0.06, 0.85], [0.075, 0.825], [0, 0.812]]], [0.74, [[0, 0.905], [0.085, 0.892], [0.105, 0.86], [0, 0.845]]], [0.58, [[0, 0.925], [0.095, 0.912], [0.115, 0.88], [0, 0.865]]]], white);
    pod(b, [[0.7, 1.045, 0.11, 0.895], [0.62, 1.06, 0.15, 0.88], [0.5, 1.05, 0.15, 0.88]], hull(BLACK2));
    b.at(0.052, 0.965, 0.695, 0, () => {
      b.cyl(0.052, 0.05, 0.02, 0, 0, 0, shine(CHROME), 16);
      b.cyl(0.043, 0.043, 0.024, 0, 0, 0, bare(LAMP2, { glow: 0.75 }), 16);
    }, Math.PI / 2);
    b.at(-0.058, 0.965, 0.695, 0, () => {
      b.cyl(0.038, 0.037, 0.02, 0, 0, 0, shine(CHROME), 14);
      b.cyl(0.03, 0.03, 0.024, 0, 0, 0, bare(LAMP2, { glow: 0.6 }), 14);
    }, Math.PI / 2);
    b.loft([[1.05, 0.655, 0.12], [1.18, 0.6, 0.15], [1.32, 0.535, 0.135], [1.385, 0.505, 0.085]].map(([y, z, w]) => [[-w, y, z - 0.035], [-w * 0.6, y, z], [w * 0.6, y, z], [w, y, z - 0.035], [w * 0.6, y, z - 0.01], [-w * 0.6, y, z - 0.01]]), shine("#9fb4c2"));
    both((s) => blinker(b, s * 0.2, 0.99, 0.56, s * 0.12));
    pod(b, [[-0.04, 0.865, 0.08, 0.79], [-0.18, 0.86, 0.14, 0.77], [-0.34, 0.87, 0.15, 0.78], [-0.42, 0.905, 0.13, 0.8]], hull(LEATHER, { top: "#4c3b40" }));
    pod(b, [[-0.4, 0.91, 0.11, 0.83], [-0.56, 0.92, 0.13, 0.84], [-0.7, 0.915, 0.11, 0.85]], hull(LEATHER, { top: "#4c3b40" }));
    both((s) => {
      b.bar([[s * 0.1, 0.92, -0.62], [s * 0.11, 0.925, -0.92]], 0.012, hull(STEEL2), 6);
      b.rbox(0.19, 0.3, 0.4, s * 0.315, 0.47, -0.68, 0.025, alu);
      b.box(0.2, 0.035, 0.41, s * 0.315, 0.745, -0.68, { c: "#8d929c", top: "#c9ced6", ink: "thin" });
      for (const z of [-0.55, -0.81]) b.box(0.012, 0.08, 0.035, s * 0.413, 0.7, z, hull(BLACK2));
      b.bar([[s * 0.12, 0.8, -0.55], [s * 0.22, 0.7, -0.6]], 0.012, hull(BLACK2), 5);
    });
    for (const z of [-0.74, -0.82, -0.9]) b.bar([[-0.11, 0.925, z], [0.11, 0.925, z]], 9e-3, hull(STEEL2), 5);
    b.rbox(0.15, 0.05, 0.04, 0, 0.835, -0.93, 0.012, hull(TAIL2, { glow: 0.5 }));
    b.bar([[0, 0.82, -0.8], [0, 0.66, -1.02]], 0.015, hull(BLACK2), 6);
    b.at(0, 0.61, -1.045, Math.PI, () => b.box(0.21, 0.08, 0.01, 0, -0.04, 0, { c: "#f6e7bf", ink: "thin" }), -0.2);
    guard(b, F.rear, 1.1, 2.6, 0.085, 0.035, hull(CARBON), { deep: 0.02 });
  });
  on(PART.BARS, (b) => {
    fork(b, F, 0.108, 0.97, { high: GOLD, caliper: DARK2, at: 0.62 });
    guard(b, F.front, 0.45, 2.45, 0.08, 0.055, white, { deep: 0.035, taper: 0.4 });
    bars(b, F, [[0.05, 1, forkAt(F, 1)], [0.1, 1.1, 0.42], [0.24, 1.15, 0.3]], { c: DARK2, mirror: BLACK2, guard: BLACK2, lift: 0.15 });
  });
  on(PART.STAND, (b) => prop(b, F));
} };
var KTM = frameOf({ slant: 0.48, front: { z: 0.8, r: 0.355 }, rear: { z: -0.7, r: 0.335 }, stand: [0.12, 0.36, -0.1], saddle: { y: 0.895, z: -0.18 }, grip: { x: 0.375, y: 1.185, z: 0.285 }, peg: { x: 0.205, y: 0.42, z: -0.16 }, pillion: { y: 0.935, z: -0.52 }, lean: 0.22, hang: -0.55 });
var ktm = { id: "ktm", name: "KTM 450 SX-F", line: "Motocross  /  one cylinder, 63 hp", frame: KTM, tune: { top: 0.78, push: 1.05, lean: -0.02, quick: 1.35, dirt: 0.92 }, voice: VOICES.ktm, build(on) {
  const F = KTM, O = "#f3701d", orange = shine(O), W = "#f4f1ea", white = shine(W);
  on(PART.FRONT, (b) => {
    wheel(b, F.front, 0.046, { rim: "#2c2b34", kind: "wire", n: 32, spoke: "#c9ced6", knob: true, tyre: 0.075 });
    brake(b, F.front, 0.055, 0.12, O);
  });
  on(PART.REAR, (b) => {
    wheel(b, F.rear, 0.062, { rim: "#2c2b34", kind: "wire", n: 32, spoke: "#c9ced6", knob: true, tyre: 0.095 });
    across(b, 0.07, 0.08, F.rear.r, F.rear.z, 0.12, hull(O), 0.12, 20);
    across(b, 0.08, 0.083, F.rear.r, F.rear.z, 0.085, bare(DARK2), 0.085, 16);
    brake(b, F.rear, -0.058, 0.095, O);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.2, 0.22, 0.34, 0, 0.29, -0.01, 0.05, hull("#5c5f69"));
    both((s) => {
      across(b, s * 0.1, s * 0.125, 0.39, -0.02, 0.078, hull(s < 0 ? "#a07a45" : "#7a808f"), 0.066, 16);
    });
    barrel(b, 0, 0.47, 0.07, 0.08, 0.15, 0.16, 0.15, { fin: "#7d8392", head: "#3c3a45", n: 5 });
    b.loft([[0.34, 0.33, 0.06], [0.22, 0.25, 0.1], [0, 0.225, 0.11], [-0.16, 0.24, 0.1]].map(([z, y, w]) => [[-w, y + 0.05, z], [-w * 0.7, y, z], [w * 0.7, y, z], [w, y + 0.05, z], [w * 0.6, y + 0.03, z], [-w * 0.6, y + 0.03, z]]), hull(BLACK2));
    both((s) => {
      b.bar([[s * 0.04, 0.93, 0.43], [s * 0.095, 0.8, 0.14], [s * 0.11, 0.56, -0.18], [s * 0.095, 0.36, -0.21], [s * 0.08, 0.27, -0.1], [s * 0.07, 0.27, 0.16], [s * 0.04, 0.46, 0.33], [s * 0.03, 0.82, 0.44]], 0.017, orange, 7);
      b.bar([[s * 0.1, 0.74, -0.05], [s * 0.075, 0.86, -0.55]], 0.013, hull("#8d929c"), 6);
      b.bar([[s * 0.1, 0.54, -0.19], [s * 0.07, 0.82, -0.5]], 0.011, hull("#8d929c"), 6);
      b.bar([[s * 0.085, 0.43, -0.17], [s * 0.095, 0.4, -0.42], [s * 0.085, F.rear.r, F.rear.z]], 0.026, hull("#aab0bc"), 8);
    });
    pegs(b, F, [0.1, 0.4, -0.16]);
    shock(b, [0, 0.76, -0.18], [0, 0.42, -0.26], 0.036, W);
    b.bar([[0.075, 0.47, -0.2], [0.075, F.rear.r + 0.115, F.rear.z]], 7e-3, bare(GOLD), 4);
    b.bar([[0.075, 0.36, -0.2], [0.075, F.rear.r - 0.115, F.rear.z]], 7e-3, bare(GOLD), 4);
    b.bar([[0, 0.6, 0.15], [-0.05, 0.54, 0.27], [-0.12, 0.48, 0.2], [-0.135, 0.55, -0.02], [-0.13, 0.66, -0.2], [-0.125, 0.7, -0.34]], 0.022, hull("#b9a08f"), 8);
    b.bar([[-0.125, 0.69, -0.33], [-0.13, 0.8, -0.74]], 0.05, shine("#b4b9c4"), 12);
    b.bar([[-0.13, 0.795, -0.73], [-0.1305, 0.803, -0.762]], 0.043, hull(BLACK2), 10);
    both((s) => {
      b.loft([[0.5, 0.96, 0.8, 0.115], [0.4, 0.985, 0.69, 0.165], [0.26, 0.985, 0.64, 0.185], [0.1, 0.955, 0.69, 0.15], [-0.06, 0.915, 0.76, 0.11]].map(([z, t, l, x]) => [[s * x * 0.88, t, z], [s * x, (t * 2 + l) / 3, z], [s * x * 0.95, l, z], [s * (x * 0.95 - 0.02), l, z], [s * (x - 0.03), (t * 2 + l) / 3, z], [s * (x * 0.88 - 0.02), t, z]]), orange);
      b.bar([[s * 0.176, 0.9, 0.4], [s * 0.196, 0.86, 0.26], [s * 0.16, 0.855, 0.1]], 0.011, bare(W), 5);
      b.bar([[s * 0.175, 0.74, 0.38], [s * 0.19, 0.7, 0.27]], 0.012, bare(DARK2), 5);
      b.rbox(0.05, 0.22, 0.1, s * 0.125, 0.66, 0.345, 0.012, hull("#7d8392"));
    });
    pod(b, [[0.42, 0.985, 0.055, 0.9], [0.3, 1.02, 0.1, 0.86], [0.14, 0.995, 0.11, 0.84], [0, 0.93, 0.09, 0.84]], white);
    b.at(0, 1.012, 0.26, 0, () => b.cyl(0.034, 0.03, 0.03, 0, 0, 0, hull(BLACK2), 12));
    pod(b, [[0.2, 1.005, 0.045, 0.93], [0.06, 0.955, 0.08, 0.87], [-0.14, 0.925, 0.098, 0.85], [-0.4, 0.94, 0.1, 0.87], [-0.62, 0.965, 0.075, 0.915]], hull("#33303a", { top: O }), 0.5);
    both((s) => b.loft([[-0.14, 0.84, 0.65, 0.11], [-0.3, 0.855, 0.62, 0.135], [-0.46, 0.885, 0.68, 0.13], [-0.6, 0.91, 0.8, 0.1]].map(([z, t, l, x]) => [[s * x * 0.85, t, z], [s * x, (t + l) / 2, z], [s * x * 0.92, l, z], [s * (x * 0.92 - 0.015), l, z], [s * (x - 0.02), (t + l) / 2, z], [s * (x * 0.85 - 0.015), t, z]]), white));
    b.loft([[-0.42, 0.885, 0.095], [-0.62, 0.925, 0.105], [-0.84, 0.965, 0.095], [-1.02, 0.985, 0.06]].map(([z, y, w]) => [[-w, y - 0.035, z], [-w * 0.6, y, z], [w * 0.6, y, z], [w, y - 0.035, z], [w * 0.6, y - 0.014, z], [-w * 0.6, y - 0.014, z]]), orange);
  });
  on(PART.BARS, (b) => {
    const Z = (y) => forkAt(F, y);
    fork(b, F, 0.098, 1.05, { high: "#4a4954", low: "#c9ced6", at: 0.66, thick: 0.03 });
    both((s) => b.loft([[0.68, 0.032], [0.5, 0.036], [0.34, 0.028]].map(([y, w]) => [[s * 0.098 - w, y, Z(y) + 0.03], [s * 0.098, y, Z(y) + 0.046], [s * 0.098 + w, y, Z(y) + 0.03], [s * 0.098, y, Z(y) + 0.034]]), white));
    b.rbox(0.03, 0.085, 0.055, 0.088, F.front.r + 0.03, Z(F.front.r) - 0.105, 0.012, hull(BLACK2));
    b.loft([[0.34, 0.8, 0.045], [0.52, 0.835, 0.085], [0.76, 0.86, 0.098], [1, 0.845, 0.088], [1.2, 0.8, 0.05]].map(([z, y, w]) => [[-w, y - 0.035, z], [-w * 0.55, y, z], [w * 0.55, y, z], [w, y - 0.035, z], [w * 0.55, y - 0.014, z], [-w * 0.55, y - 0.014, z]]), orange);
    b.at(0, 1.02, Z(1.02) + 0.085, 0, () => {
      b.extrude([[-0.085, -0.12], [0.085, -0.12], [0.125, 0.03], [0.1, 0.13], [-0.1, 0.13], [-0.125, 0.03]], 0.022, 0, 0, 0, white);
      b.extrude([[-0.052, -0.07], [-0.01, -0.07], [-0.01, 0.08], [-0.03, 0.08], [-0.052, 0.055]], 6e-3, 0, 0, 0.016, bare(DARK2));
      b.extrude([[0.012, -0.07], [0.055, -0.07], [0.055, 0.08], [0.012, 0.08]], 6e-3, 0, 0, 0.016, bare(DARK2));
      b.box(0.018, 0.08, 4e-3, 0.034, -0.035, 0.021, bare(W));
    }, -0.32);
    bars(b, F, [[0.035, 1.075, Z(1.05)], [0.1, 1.13, 0.42], [0.22, 1.18, 0.345]], { c: "#4a4954", guard: O, r: 0.0145 });
    b.bar([[-0.13, 1.15, 0.4], [0.13, 1.15, 0.4]], 0.024, hull(O), 9);
  });
  on(PART.STAND, (b) => prop(b, F, "#8d929c"));
} };
var THRUXTON = frameOf({ slant: 0.46, front: { z: 0.75, r: 0.325 }, rear: { z: -0.7, r: 0.325 }, stand: [0.13, 0.28, -0.06], saddle: { y: 0.785, z: -0.28 }, grip: { x: 0.325, y: 0.925, z: 0.235 }, peg: { x: 0.215, y: 0.37, z: -0.26 }, pillion: { y: 0.875, z: -0.55 }, lean: 0.6, hang: 0.5 });
var thruxton = { id: "thruxton", name: "Triumph Thruxton R", line: "Cafe racer  /  parallel twin", frame: THRUXTON, tune: { top: 0.9, push: 0.9, lean: -0.03, quick: 1.05, dirt: 0.05 }, voice: VOICES.thruxton, build(on) {
  const F = THRUXTON, G = "#2f6048", green = shine(G), W = "#f1e6cc", chrome = shine(CHROME);
  on(PART.FRONT, (b) => {
    wheel(b, F.front, 0.056, { rim: CHROME, kind: "wire", n: 32, tyre: 0.075 });
    both((s) => brake(b, F.front, s * 0.062, 0.135));
  });
  on(PART.REAR, (b) => {
    wheel(b, F.rear, 0.076, { rim: CHROME, kind: "wire", n: 32, tyre: 0.085 });
    across(b, 0.085, 0.095, F.rear.r, F.rear.z, 0.098, hull(DARK2), 0.098, 20);
    brake(b, F.rear, -0.068, 0.1);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.26, 0.2, 0.44, 0, 0.235, -0.01, 0.05, hull(IRON));
    both((s) => {
      across(b, s * 0.13, s * 0.158, 0.335, 0.1, 0.082, chrome, 0.07, 18);
      across(b, s * 0.13, s * 0.155, 0.325, -0.12, 0.07, chrome, 0.058, 18);
      b.loft([[0.12, 0.4, 0.27], [-0.02, 0.405, 0.255], [-0.15, 0.39, 0.262]].map(([z, t, l]) => [[s * 0.148, t, z], [s * 0.162, (t + l) / 2, z], [s * 0.148, l, z], [s * 0.11, l, z], [s * 0.11, t, z]]), chrome);
    });
    barrel(b, 0, 0.425, 0.06, 0.06, 0.25, 0.175, 0.165, { fin: "#9aa0ad", core: "#33313c", head: "#a9aebb", n: 8 });
    both((s) => {
      across(b, s * 0.125, s * 0.15, 0.625, 0.06, 0.03, chrome, 0.026, 12);
      across(b, s * 0.06, s * 0.115, 0.6, -0.08, 0.036, hull("#8b91a0"), 0.036, 14);
    });
    both((s) => {
      b.bar([[s * 0.06, 0.555, 0.15], [s * 0.1, 0.53, 0.29], [s * 0.135, 0.36, 0.3], [s * 0.145, 0.235, 0.16], [s * 0.15, 0.215, -0.12], [s * 0.165, 0.235, -0.3]], 0.025, chrome, 9);
      b.bar([[s * 0.165, 0.235, -0.29], [s * 0.195, 0.335, -0.86]], 0.046, chrome, 12);
      b.bar([[s * 0.195, 0.334, -0.85], [s * 0.1955, 0.339, -0.875]], 0.03, bare("#121117"), 9);
    });
    both((s) => {
      b.bar([[s * 0.035, 0.84, 0.47], [s * 0.085, 0.52, 0.38], [s * 0.1, 0.24, 0.28], [s * 0.105, 0.2, 0], [s * 0.11, 0.3, -0.26], [s * 0.11, 0.56, -0.27], [s * 0.1, 0.72, -0.3]], 0.0165, hull(BLACK2), 7);
      b.bar([[s * 0.035, 0.82, 0.46], [s * 0.085, 0.72, 0.1], [s * 0.1, 0.715, -0.3], [s * 0.085, 0.755, -0.7]], 0.0165, hull(BLACK2), 7);
      b.bar([[s * 0.11, 0.38, -0.24], [s * 0.12, 0.335, -0.7]], 0.026, shine("#a9afbb"), 8);
      shock(b, [s * 0.125, 0.715, -0.48], [s * 0.14, 0.365, -0.65], 0.026, "#e2b84a", "#c9ced6");
      b.rbox(0.028, 0.17, 0.2, s * 0.118, 0.5, -0.2, 0.02, green);
    });
    pegs(b, F, [0.11, 0.38, -0.25]);
    b.bar([[0.095, 0.4, -0.12], [0.095, F.rear.r + 0.095, F.rear.z]], 7e-3, bare("#8d929c"), 4);
    b.bar([[0.095, 0.27, -0.12], [0.095, F.rear.r - 0.095, F.rear.z]], 7e-3, bare("#8d929c"), 4);
    pod(b, [[0.42, 0.845, 0.07, 0.75], [0.34, 0.92, 0.13, 0.715], [0.2, 0.962, 0.158, 0.705], [0.05, 0.945, 0.135, 0.7], [-0.07, 0.88, 0.098, 0.705], [-0.14, 0.815, 0.07, 0.72]], green, 0.5);
    b.loft([[0.41, 0.855, 0.035], [0.34, 0.924, 0.055], [0.2, 0.967, 0.062], [0.05, 0.95, 0.055], [-0.07, 0.885, 0.042], [-0.135, 0.825, 0.03]].map(([z, y, w]) => [[-w, y, z], [0, y + 4e-3, z], [w, y, z], [w, y - 0.02, z], [-w, y - 0.02, z]]), bare(W));
    b.at(0, 0.965, 0.19, 0, () => b.cyl(0.036, 0.032, 0.024, 0, 0, 0, chrome, 16));
    both((s) => b.bar([[s * 0.125, 0.8, 0.33], [s * 0.156, 0.805, 0.2], [s * 0.132, 0.79, 0.05]], 8e-3, bare(W), 5));
    pod(b, [[-0.1, 0.8, 0.07, 0.73], [-0.22, 0.795, 0.118, 0.725], [-0.4, 0.8, 0.125, 0.735], [-0.46, 0.835, 0.115, 0.75]], hull(LEATHER, { top: "#4c3b40" }));
    pod(b, [[-0.43, 0.86, 0.105, 0.745], [-0.52, 0.895, 0.122, 0.745], [-0.68, 0.875, 0.108, 0.765], [-0.8, 0.82, 0.07, 0.785]], green);
    b.loft([[-0.44, 0.866, 0.035], [-0.52, 0.901, 0.045], [-0.68, 0.881, 0.04], [-0.79, 0.828, 0.028]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - 0.02, z], [-w, y - 0.02, z]]), bare(W));
    b.bar([[0, 0.8, -0.79], [0, 0.795, -0.845]], 0.036, hull(TAIL2, { glow: 0.5 }), 9);
    guard(b, F.rear, 1.05, 2.75, 0.085, 0.03, hull(BLACK2), { deep: 0.03 });
    b.at(0, 0.66, -0.965, Math.PI, () => b.box(0.19, 0.085, 0.01, 0, -0.042, 0, { c: "#f6e7bf", ink: "thin" }), -0.25);
    both((s) => blinker(b, s * 0.13, 0.745, -0.83, s * 0.04));
  });
  on(PART.BARS, (b) => {
    const Z = (y) => forkAt(F, y);
    fork(b, F, 0.1, 0.9, { high: GOLD, caliper: DARK2, at: 0.56, flip: false });
    lamp(b, 0, 0.805, Z(0.805) + 0.11, 0.092, CHROME, 0.115);
    both((s) => {
      b.bar([[s * 0.1, 0.8, Z(0.8)], [s * 0.088, 0.805, Z(0.805) + 0.07]], 0.012, hull(BLACK2), 6);
      blinker(b, s * 0.17, 0.79, Z(0.79) + 0.05, s * 0.1);
      b.at(s * 0.048, 0.935, Z(0.9) + 0.045, 0, () => {
        b.lathe([[0.03, -0.03], [0.04, 0], [0.04, 0.018]], 0, 0, 0, chrome, 14);
        b.lathe([[0.035, 0.018], [0, 0.02]], 0, 0, 0, bare("#f6efe0"), 12);
      }, -0.75);
    });
    bars(b, F, [[0.1, 0.905, Z(0.9)], [0.165, 0.918, 0.34]], { c: IRON, r: 0.0135 });
    both((s) => {
      b.bar([[s * 0.388, 0.92, 0.2], [s * 0.42, 0.905, 0.215]], 8e-3, chrome, 5);
      b.at(s * 0.445, 0.9, 0.215, 0, () => {
        b.ball(0.046, 0.046, 0.014, 0, 0, 0, chrome, 0, 8);
        b.ball(0.038, 0.038, 6e-3, 0, 0, -0.012, bare("#9fb6c4"), 0, 6);
      });
    });
    guard(b, F.front, 0.75, 2.35, 0.066, 0.022, green, { deep: 0.035, taper: 0.2, n: 8 });
  });
  on(PART.STAND, (b) => prop(b, F, STEEL2));
} };
var VESPA = frameOf({ slant: 0.44, front: { z: 0.64, r: 0.235 }, rear: { z: -0.52, r: 0.235 }, stand: [0.09, 0.2, -0.12], saddle: { y: 0.765, z: -0.24 }, grip: { x: 0.32, y: 1.055, z: 0.205 }, peg: { x: 0.115, y: 0.305, z: 0.13 }, pillion: { y: 0.795, z: -0.52 }, lean: 0.04, hang: -0.1 });
var vespa = { id: "vespa", name: "Vespa Primavera", line: "Italian scooter  /  11 hp", frame: VESPA, tune: { top: 0.52, push: 0.55, lean: -0.2, quick: 1.1, dirt: 0.1 }, voice: VOICES.vespa, build(on) {
  const F = VESPA, C = "#f0cf7a", cream = shine(C), chrome = shine(CHROME), Z = (y) => forkAt(F, y);
  on(PART.FRONT, (b) => wheel(b, F.front, 0.05, { rim: "#d5d9e0", kind: "disc", n: 5, white: true, tyre: 0.085 }));
  on(PART.REAR, (b) => wheel(b, F.rear, 0.052, { rim: "#d5d9e0", kind: "disc", n: 5, white: true, tyre: 0.085 }));
  on(PART.BODY, (b) => {
    const S2 = [[0.985, Z(0.985) + 0.01, 0.06, 0.02], [0.935, Z(0.935) + 0.018, 0.14, 0.03], [0.8, Z(0.8) + 0.03, 0.205, 0.05], [0.62, Z(0.62) + 0.02, 0.232, 0.06], [0.45, Z(0.45) - 0.035, 0.222, 0.055], [0.33, 0.425, 0.2, 0.03]];
    b.loft(S2.map(([y, z, w, d]) => [[-w, y, z - d], [-w * 0.6, y, z - d * 0.25], [0, y, z], [w * 0.6, y, z - d * 0.25], [w, y, z - d], [w * 0.6, y, z - d * 0.25 - 0.022], [0, y, z - 0.022], [-w * 0.6, y, z - d * 0.25 - 0.022]]), cream);
    both((s) => b.bar(S2.map(([y, z, w, d]) => [s * w, y, z - d]), 9e-3, chrome, 6));
    b.loft([[0.44, 0.335, 0.195], [0.34, 0.285, 0.205], [0.1, 0.268, 0.205], [-0.06, 0.285, 0.19]].map(([z, y, w]) => [[-w, y, z], [-w * 0.5, y + 0.01, z], [w * 0.5, y + 0.01, z], [w, y, z], [w * 0.9, y - 0.05, z], [-w * 0.9, y - 0.05, z]]), cream);
    for (const x of [-0.13, -0.075, 0.075, 0.13]) b.bar([[x, 0.325, 0.38], [x, 0.3, 0.28], [x, 0.288, 0.1], [x, 0.3, -0.02]], 9e-3, bare(DARK2), 5);
    b.bar([[0, 0.345, 0.4], [0, 0.31, 0.1], [0, 0.33, -0.05]], 0.024, cream, 7);
    b.loft([[0.93, 0.015, 0.025], [0.8, 0.034, 0.04], [0.62, 0.034, 0.044], [0.48, 0.022, 0.025]].map(([y, d, w]) => [[-w, y, Z(y) + 0.02], [-w * 0.5, y, Z(y) + 0.025 + d], [w * 0.5, y, Z(y) + 0.025 + d], [w, y, Z(y) + 0.02]]), cream);
    for (const y of [0.62, 0.645, 0.67]) b.box(0.05, 8e-3, 0.012, 0, y, Z(y) + 0.062, bare(DARK2));
    b.box(0.1, 0.022, 0.01, 0, 0.72, Z(0.72) + 0.066, { c: CHROME, ink: "thin" });
    b.rbox(0.24, 0.15, 0.09, 0, 0.66, Z(0.66) - 0.075, 0.03, cream);
    pod(b, [[-0.01, 0.5, 0.06, 0.28], [-0.06, 0.665, 0.125, 0.27], [-0.2, 0.715, 0.155, 0.3], [-0.44, 0.72, 0.16, 0.36], [-0.66, 0.69, 0.135, 0.42], [-0.8, 0.62, 0.085, 0.47], [-0.855, 0.56, 0.045, 0.5]], cream, 0.5);
    both((s) => {
      b.ball(0.09, 0.15, 0.285, s * 0.15, 0.455, -0.45, shine(C), 0, 13);
      b.bar([[s * 0.205, 0.555, -0.26], [s * 0.232, 0.505, -0.45], [s * 0.205, 0.475, -0.66]], 8e-3, chrome, 5);
      if (s < 0) for (let i = 0; i < 4; i++) b.bar([[-0.236, 0.455 - i * 0.026, -0.4 - i * 0.01], [-0.236, 0.45 - i * 0.026, -0.51 + i * 0.01]], 6e-3, bare(DARK2), 4);
    });
    pod(b, [[0.02, 0.745, 0.07, 0.685], [-0.12, 0.775, 0.13, 0.69], [-0.28, 0.775, 0.145, 0.7], [-0.4, 0.795, 0.14, 0.71], [-0.56, 0.8, 0.13, 0.715], [-0.72, 0.765, 0.085, 0.7]], hull("#8a4b34", { top: "#a55d42" }), 0.5);
    both((s) => b.bar([[s * 0.07, 0.7, 0.01], [s * 0.142, 0.715, -0.14], [s * 0.148, 0.722, -0.4], [s * 0.1, 0.715, -0.7]], 6e-3, bare(W2), 5));
    both((s) => b.bar([[s * 0.1, 0.735, -0.7], [s * 0.1, 0.8, -0.8], [s * 0.1, 0.805, -0.98]], 0.01, chrome, 6));
    for (const z of [-0.82, -0.9, -0.98]) b.bar([[-0.1, 0.803, z], [0.1, 0.803, z]], 8e-3, chrome, 5);
    b.rbox(0.085, 0.07, 0.035, 0, 0.585, -0.855, 0.015, hull(TAIL2, { glow: 0.5 }));
    b.at(0, 0.46, -0.875, Math.PI, () => b.box(0.17, 0.1, 0.01, 0, -0.05, 0, { c: "#f6e7bf", ink: "thin" }), -0.12);
    both((s) => b.ball(0.022, 0.022, 0.018, s * 0.105, 0.575, -0.8, hull(AMBER, { glow: 0.3 }), 0, 6));
    b.bar([[0, 0.3, -0.1], [0, 0.25, -0.3], [0.075, F.rear.r, F.rear.z]], 0.034, hull(IRON), 8);
    b.rbox(0.1, 0.13, 0.22, 0.1, 0.18, -0.42, 0.035, hull(IRON));
    b.bar([[-0.02, 0.2, -0.2], [-0.11, 0.165, -0.36], [-0.125, 0.175, -0.72]], 0.036, hull("#8d929c"), 9);
    b.bar([[-0.125, 0.174, -0.71], [-0.126, 0.177, -0.735]], 0.018, bare("#121117"), 7);
  });
  on(PART.BARS, (b) => {
    b.bar([[0, 1.02, Z(1.02)], [0, 0.5, Z(0.5)]], 0.03, cream, 9);
    b.bar([[0, 0.5, Z(0.5)], [0.062, 0.44, Z(0.44)], [0.075, F.front.r, F.front.z]], 0.019, hull(STEEL2), 7);
    shock(b, [0.075, 0.44, Z(0.42) + 0.01], [0.075, 0.25, F.front.z - 0.03], 0.02, CHROME);
    guard(b, F.front, 0.1, 3, 0.088, 0.03, cream, { deep: 0.085, taper: 0.3, n: 13 });
    b.bar([[0, F.front.r + 0.305, F.front.z + 0.06], [0, F.front.r + 0.27, F.front.z + 0.15]], 9e-3, chrome, 5);
    pod(b, [[Z(1.05) + 0.1, 1.11, 0.062, 1.01], [Z(1.05) + 0.04, 1.14, 0.098, 0.985], [Z(1.05) - 0.04, 1.135, 0.092, 0.985], [Z(1.05) - 0.105, 1.09, 0.05, 1.01]], cream, 0.5);
    lamp(b, 0, 1.062, Z(1.05) + 0.1, 0.064, CHROME, 0.05);
    b.at(0, 1.13, Z(1.05) - 0.035, 0, () => {
      b.lathe([[0.042, 0], [0.042, 0.012]], 0, 0, 0, chrome, 14);
      b.lathe([[0.038, 0.012], [0, 0.013]], 0, 0, 0, bare("#f6efe0"), 12);
    }, -0.35);
    both((s) => b.loft([[0.07, 1.065, 0.315, 0.042], [0.16, 1.062, 0.285, 0.032], [0.245, 1.057, 0.25, 0.024]].map(([x, y, z, r]) => [[s * x, y + r, z], [s * x, y, z + r], [s * x, y - r, z], [s * x, y, z - r]]), cream));
    bars(b, F, [[0.23, 1.057, 0.255]], { c: CHROME, mirror: CHROME, grip: "#8a4b34", r: 0.017, lift: 0.15 });
  });
  on(PART.STAND, (b) => {
    for (const s of [-1, 1]) b.bar([[s * F.stand.x, F.stand.y, F.stand.z], [s * 0.12, 0.012, F.stand.z - 0.05]], 0.012, hull(BLACK2), 6);
  });
} };
var W2 = "#f6efe0";
var BIKES = [panigale, cruiser, gs, ktm, thruxton, vespa];

// src/world/Speedway.ts
import * as THREE10 from "three";

// src/world/Environment.ts
import * as THREE9 from "three";

// src/world/Sharks.ts
import * as THREE6 from "three";

// src/world/sharkBody.ts
import * as THREE4 from "three";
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
import * as THREE5 from "three";
var e = new THREE5.Euler();
var v2 = new THREE5.Vector3();
var JAWS = new THREE5.Vector3(0, -0.13, 1.16);
var ACROSS = new THREE5.Quaternion().setFromRotationMatrix(new THREE5.Matrix4().makeBasis(new THREE5.Vector3(0, 0, 1), new THREE5.Vector3(1, 0, 0), new THREE5.Vector3(0, 1, 0)));

// src/world/ShoreLife.ts
import "three";

// src/world/creatures.ts
import * as THREE7 from "three";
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
var hull2 = (c, o = {}) => ({ c, ink: "hull", ...o });
var TAU3 = Math.PI * 2;
function palm(b, h = 4.4, lean = 0.9, seed = 0) {
  const at = (t) => [Math.sin(seed * 3 + t * 2.2) * 0.1 * t, h * t, lean * t * t], pts = Array.from({ length: 6 }, (_, i) => at(i / 5));
  pts[0][1] = -0.12;
  b.bar(pts, 0.115, hull2("#a07a50", { fx: FX.GRAIN }), 7, 12);
  b.lathe([[0.24, -0.08], [0.19, 0.1], [0.12, 0.34]], 0, 0, 0, hull2("#8f6a44", { fx: FX.GRAIN }), 8);
  for (let i = 2; i < 11; i++) {
    const p = at(i / 11.5), q = [];
    for (let k = 0; k < 7; k++) {
      const a = k / 6 * TAU3;
      q.push([p[0] + Math.sin(a) * 0.119, p[1] + 0.02, p[2] + Math.cos(a) * 0.119]);
    }
    b.polyline(q, false, true);
  }
  const [cx, cy, cz] = at(1);
  b.ball(0.17, 0.15, 0.17, cx, cy, cz, hull2("#7c8a3c", { fx: FX.LEAF }), 0, 6);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + seed;
    b.ball(0.105, 0.115, 0.105, cx + Math.sin(a) * 0.19, cy - 0.13, cz + Math.cos(a) * 0.19, hull2(i % 2 ? "#8a5a34" : "#7a8f3c"), 0, 6);
  }
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU3 + seed * 0.7, up = i % 3 === 0 ? 0.62 : i % 3 === 1 ? 0.34 : 0.1, len = (1.75 + 0.3 * Math.sin(i * 2.3 + seed)) * h / 4.4, s = Math.sin(a), c = Math.cos(a), rib = (t) => [len * t * (1 - 0.12 * t), len * (up * t * 1.5 - (0.62 + up * 0.55) * t * t)], rows = 12;
    const wide = (v3) => 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v3 * 0.94)), 0.7) * (Math.round(v3 * rows) % 2 ? 1 : 0.66), put = (u, v3) => {
      const [r, y] = rib(v3), w = (u * 2 - 1) * wide(v3), out = Math.abs(w);
      return [cx + s * (r - out * 0.25) + c * w, cy + 0.06 + y - out * 0.62, cz + c * (r - out * 0.25) - s * w];
    };
    b.surface(2, rows, (u, v3) => ({ p: put(u, v3), n: [s * 0.25 + c * (u - 0.5) * 0.9, 0.85, c * 0.25 - s * (u - 0.5) * 0.9], c: i % 2 ? LEAF : LEAF2 }), { fx: FX.LEAF });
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
var DARK3 = "#5a3620";
var CREAM = "#f3e3c3";
var WALL = "#f4e6ca";
var RED = "#d1503a";
var WHITE = "#fbf3e4";
var TEAL = "#3f8f8c";
var ASPHALT = "#6b6670";
var STONE = "#cdbf9f";
var BLACK3 = "#2a2730";
var GOLD2 = "#f2b93f";
var LEAF3 = "#6f9a45";
var LEAF22 = "#9dbf58";
var grain = (c, o = {}) => ({ c, fx: FX.GRAIN, ...o });
var hull3 = (c, o = {}) => ({ c, ink: "hull", ...o });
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
    for (const [id, a, b] of [["ad1", RED, "BUILD"], ["ad2", TEAL, "TRAIN"], ["ad3", "#3d4a86", "DEPLOY"], ["ad4", GOLD2, "RACE"]]) this.add(id, 230, 62, (x, y, w, h) => {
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
    this.texture = new THREE10.CanvasTexture(canvas);
    this.texture.colorSpace = THREE10.NoColorSpace;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE10.LinearMipmapLinearFilter;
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
    }, signs = new Signs(cars), dark = keep(new THREE10.DataTexture(new Uint8Array(4), 1, 1));
    dark.needsUpdate = true;
    keep(signs.texture);
    const size = high ? 2048 : 1024, rt = keep(shadowTarget(size)), cam = new THREE10.OrthographicCamera(-66, 66, 60, -60, 1, 200), key = U.uKey.value;
    cam.position.copy(key).multiplyScalar(90).add(new THREE10.Vector3(SPEEDWAY.cx - 2, 0, SPEEDWAY.cz));
    cam.lookAt(SPEEDWAY.cx - 2, 0, SPEEDWAY.cz);
    cam.updateMatrixWorld();
    const my = this.uniforms = { ...U, uShadow: { value: rt.depthTexture }, uShMat: { value: new THREE10.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) }, uShCfg: { value: new THREE10.Vector3(1 / size, 14e-4, 1) }, uAO: { value: dark }, uAORect: { value: new THREE10.Vector4(0, 0, 1, 1) }, uCast: { value: dark }, uCastRect: { value: new THREE10.Vector4(0, 0, 1, 1) }, uAtlas: { value: signs.texture }, uLamp: { value: this.lights } };
    const paint = (s) => keep(new THREE10.ShaderMaterial({ uniforms: my, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, defines: { ...s.defines }, side: s.side }));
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
      const x = new THREE10.Mesh(keep(g), m);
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
    this.grass = add(this.meadow(), keep(new THREE10.ShaderMaterial({ uniforms: my, vertexShader: GRASS_VERT, fragmentShader: GRASS_FRAG, side: THREE10.DoubleSide })), 1, true);
    this.tufts = this.grass.geometry.instanceCount;
    {
      const x = new THREE10.Mesh(fill, M.depth);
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
  group = new THREE10.Group();
  uniforms;
  mats;
  near = [];
  own = [];
  scene = new THREE10.Scene();
  lights = new Float32Array(LIGHT_SLOTS * 4);
  ball = new THREE10.Sphere(new THREE10.Vector3(SPEEDWAY.cx - 3, 1, SPEEDWAY.cz), 74);
  pyramid = new THREE10.Frustum();
  m = new THREE10.Matrix4();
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
    b.surface(n, rows.length - 1, (u, v3) => {
      const [k, y, c] = rows[Math.round(v3 * (rows.length - 1))], [x, z] = rim[Math.round(u * n)];
      return { p: [SPEEDWAY.cx + (x - SPEEDWAY.cx) * k, y, SPEEDWAY.cz + (z - SPEEDWAY.cz) * k], n: [0, 1, 0], c };
    }, { fx: FX.GRASS });
    const tilt = (x, z) => {
      const d = 0.2, gx = (sandAt(x + d, z) - sandAt(x - d, z)) / (2 * d), gz = (sandAt(x, z + d) - sandAt(x, z - d)) / (2 * d), l = Math.hypot(gx, 1, gz);
      return [-gx / l, 1 / l, -gz / l];
    };
    b.surface(n, 14, (u, v3) => {
      const a = u * Math.PI * 2, [x0, z0] = rim[Math.round(u * n)], [x1, z1] = ringAt(SPEEDWAY, a, 1.12), t = 1 - v3, x = x1 + (x0 - x1) * t, z = z1 + (z0 - z1) * t;
      return { p: [x, t > 0.999 ? -0.1 : sandAt(x, z), z], n: tilt(x, z), c: "#ecd09a" };
    }, { fx: FX.SAND });
  }
  /** The road out of the garage: level over the sand, a stone arch over the sea. */
  bridge(b) {
    const { z, half, w0, w1, x0, x1 } = BRIDGE, a = 20.2, e2 = YARD.x0 + 0.02, n = 70, at = (u) => a + (e2 - a) * u, ease = (x, p, q) => {
      const k = Math.min(1, Math.max(0, (x - p) / (q - p)));
      return k * k * (3 - 2 * k);
    }, wide = (x) => 1.95 + (half - 1.95) * ease(x, 20.4, 25.5), slope = (x) => (deckAt(x + 0.1) - deckAt(x - 0.1)) / 0.2, C = { fx: FX.ROAD };
    const strip = (p, q, c, y2 = 0.014) => b.surface(n, 1, (u, v3) => {
      const x = at(u), s = slope(x), l = Math.hypot(1, s), w = wide(x), k = v3 ? q : p;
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
    for (const s of [-1, 1]) for (const [p, q] of [[22, w0 + 1.4], [w1 - 1.4, 55]]) b.surface(16, 3, (u, v3) => {
      const x = p + (q - p) * u;
      return { p: [x, deckAt(x) - v3 * 3 * 0.55, z + s * (half + v3 * 3)], n: [0, 0.876, s * 0.48], c: "#ecd09a" };
    }, { fx: FX.SAND });
    const wall = STONE, y = (x) => deckAt(x);
    for (const s of [-1, 1]) {
      const zi = z + s * half, zo = z + s * (half + 0.34), m = 36, X = (u) => w0 + (w1 - w0) * u;
      b.surface(m, 1, (u, v3) => ({ p: [X(u), y(X(u)) + v3 * 0.62, zi], n: [0, 0, -s], c: "#dccfae" }), { fx: FX.PAVING });
      b.surface(m, 1, (u, v3) => ({ p: [X(u), y(X(u)) + 0.62, v3 ? zo : zi], n: [0, 1, 0], c: "#e6dabb" }), {});
      const under = (x) => {
        const k = (x - x0) / (x1 - x0), p = k * 3 % 1;
        return k < 0.07 || k > 0.93 ? -2.4 : Math.min(y(x) - 0.28, -1.5 + 2.35 * Math.sqrt(Math.max(0, 1 - ((p - 0.5) / 0.42) ** 2)));
      };
      b.surface(110, 2, (u, v3) => {
        const x = X(u), t = y(x) + 0.62;
        return { p: [x, v3 === 0 ? under(x) : v3 < 1 ? y(x) - 0.1 : t, zo], n: [0, 0, s], c: v3 ? wall : "#b3a585" };
      }, { fx: FX.PAVING });
      b.polyline(Array.from({ length: 23 }, (_, i) => [X(i / 22), y(X(i / 22)) + 0.62, zo]));
      b.polyline(Array.from({ length: 23 }, (_, i) => [X(i / 22), y(X(i / 22)) + 0.62, zi]), false, true);
      b.polyline(Array.from({ length: 111 }, (_, i) => [X(i / 110), under(X(i / 110)), zo + s * 0.01]), false, true);
      for (const x of [w0, (w0 + w1) / 2, w1]) {
        b.box(0.56, 1, 0.56, x, y(x) - 0.1, z + s * (half + 0.17), { c: "#d8caa6", top: "#e9dfc4" });
        b.cyl(0.05, 0.05, 0.5, x, y(x) + 0.9, z + s * (half + 0.17), hull3(BLACK3), 6);
        b.box(0.24, 0.28, 0.24, x, y(x) + 1.38, z + s * (half + 0.17), { c: "#ffe2a0", glow: 0.85, lamp: NIGHT + 2 });
        b.box(0.32, 0.06, 0.32, x, y(x) + 1.66, z + s * (half + 0.17), { c: BLACK3 });
      }
      for (let k = 0; k < 3; k++) b.surface(8, 1, (u, v3) => {
        const q = (u - 0.5) * 0.84, x = x0 + (x1 - x0) * (k + 0.5 + q) / 3;
        return { p: [x, Math.min(y(x) - 0.28, -1.5 + 2.35 * Math.sqrt(Math.max(0, 1 - (q / 0.42) ** 2))), z + (v3 ? 1 : -1) * (half + 0.3)], n: [0, -1, 0], c: "#a89b7e" };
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
    b.surface(n, cross.length - 1, (u, v3) => {
      const i = Math.round(u * n), s = cross[Math.round(v3 * (cross.length - 1))], edge = Math.abs(s) > HALF - 0.2201 && Math.abs(s) >= HALF - 0.22;
      return { p: P(i, s, 0.016), n: up, c: edge ? WHITE : mix(1 - Math.abs(s - line[i * 2 % SAMPLES]) / 1.7) };
    }, { fx: FX.ROAD });
    const curb = (from, to, side) => {
      for (let i = from; i < to; i++) {
        const c = i % 2 ? RED : WHITE, s0 = side * HALF, s1 = side * (HALF + 0.8), a = P(i, s0, 0.018), d = P(i + 1, s0, 0.018), e2 = P(i, s1, 0.075), f = P(i + 1, s1, 0.075), g = P(i, s1 + side * 0.1, -0.04), h = P(i + 1, s1 + side * 0.1, -0.04);
        b.surface(1, 2, (u, v3) => ({ p: v3 === 0 ? u ? d : a : v3 < 1 ? u ? f : e2 : u ? h : g, n: up, c }), {});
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
      b.at(p.x, 0.026, p.z, p.yaw, () => b.box((2 * HALF - 0.5) / 14, 4e-3, 0.62, 0, 0, (j - 0.5) * 0.62, { c: (i + j) % 2 ? BLACK3 : WHITE, ink: "none" }));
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
      const { z0, z1, posts } = w, bays = posts.length - 1, zc = (z0 + z1) / 2, l = z1 - z0;
      b.slab(x0, z0, x1, z1, 0.05, { c: "#e9d9b6", fx: FX.TILES, seg: 2 });
      b.box(x1 - x0 + 0.16, 0.05, l + 0.16, xm, -0.03, zc, { c: "#b98a5c", ink: "thin" });
      const y0 = 0.75, y1 = 2.55;
      b.box(0.16, y0, l, x0, 0, zc, { c: WALL, ink: "none" });
      b.box(0.16, eave - y1, l, x0, y1, zc, { c: WALL, ink: "none", bottom: true });
      for (let i = 0; i <= bays; i++) {
        const z = posts[i], step = (posts[i + 1] ?? z) - z;
        b.box(0.34, eave, 0.34, x0, 0, z, grain(WOOD));
        b.box(0.3, eave, 0.3, x1, 0, z, grain(WOOD));
        b.box(0.46, 0.22, 0.46, x1, 0, z, { c: STONE });
        col.add(x1, z, 0.34, 0.34);
        if (i < bays) {
          const c = z + step / 2;
          b.box(0.1, 0.08, step, x0, y0, c, grain(DARK3, { ink: "thin" }));
          b.box(0.08, y1 - y0, 0.06, x0, y0, c, grain(DARK3, { ink: "thin" }));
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
      const z = p.z - 1.42, x = x1 - 0.35;
      b.at(x, 0, z, Math.PI / 2, () => {
        b.cyl(0.16, 0.15, 0.04, 0, 0.03, 0, hull3(BLACK3), 10);
        b.bar([[0, 0.05, 0], [0, 0.92, 0]], 0.025, hull3(BLACK3), 5);
        b.at(0, 0.98, 0.02, 0, () => {
          b.box(0.9, 0.3, 0.04, 0, -0.03, 0, grain(DARK3, { bottom: true }));
          b.decal(0.84, 0.245, 0, 0.12, 0.024, uv["car" + i], 0.12);
        }, -0.5);
      });
      Object.assign(col.add(x, z, 0.3, 0.5), { top: 1.1 });
    });
    STALLS.forEach((p, i) => b.at(x1 - 0.62, 0.035, p.z, Math.PI / 2, () => {
      b.box(1, 0.3, 0.03, 0, 0, 0, grain(DARK3, { bottom: true }));
      b.decal(0.94, 0.262, 0, 0.15, 0.018, uv["car" + (BAYS.length + i)], 0.12);
    }, -1.18));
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
    for (const { z0, z1, posts } of wings) {
      const zc = (z0 + z1) / 2, l = z1 - z0, bays = posts.length - 1;
      b.box(0.34, 0.34, l + 0.5, x1, eave - 0.06, zc, grain(DARK3, { bottom: true }));
      b.box(0.34, 0.3, l + 0.5, x0, eave - 0.06, zc, grain(DARK3, { bottom: true }));
      for (const s of [-1, 1]) {
        const xe = s > 0 ? x1 + over : x0 - over, ye = eave - 0.1, h = ridge - ye, r = Math.hypot(xe - xm, h), nx = s * h / r, ny = Math.abs(xe - xm) / r;
        b.surface(Math.round(l / 1.6), 4, (u, v3) => ({ p: [xe + (xm - xe) * v3, ye + h * v3 + 0.1, z0 - 0.7 + (l + 1.4) * u], n: [nx, ny, 0], c: "#c9593c" }), { fx: FX.SHINGLE });
        b.surface(Math.round(l / 1.6), 2, (u, v3) => ({ p: [xe + (xm - xe) * v3, ye + h * v3, z0 - 0.7 + (l + 1.4) * u], n: [-nx, -ny, 0], c: "#c99a63" }), { fx: FX.PLANKS });
        b.at(xe, ye - 0.02, zc, 0, () => b.box(0.1, 0.2, l + 1.4, 0, 0, 0, { c: "#a9442c", bottom: true }));
      }
      b.bar([[xm, ridge + 0.14, z0 - 0.8], [xm, ridge + 0.14, z1 + 0.8]], 0.16, hull3("#a9442c"), 8);
      for (const z of [z0 - 0.7, z1 + 0.7]) b.polyline([[x0 - over, eave, z], [xm, ridge + 0.1, z], [x1 + over, eave, z]]);
      for (const [z, s] of [[z0, -1], [z1, 1]]) b.extrude([[x0, eave], [x1, eave], [xm, ridge - 0.05]], 0.14, 0, 0, z, { c: CREAM, ink: s ? "thin" : "none" });
      for (let i = 1; i < bays; i++) {
        const z = posts[i];
        b.box(x1 - x0, 0.2, 0.16, xm, eave - 0.02, z, grain(WOOD, { ink: "thin", bottom: true }));
      }
      for (let i = 0; i < bays; i++) {
        const z = (posts[i] + posts[i + 1]) / 2;
        for (const x of [xm - 1.6, xm + 1.6]) {
          b.bar([[x, eave + 0.9, z], [x, eave - 0.15, z]], 0.015, { c: BLACK3, ink: "none" }, 4);
          b.lathe([[0.34, 0], [0.3, 0.05], [0.08, 0.22], [0, 0.24]], x, eave - 0.4, z, hull3(TEAL), 12);
          b.ball(0.12, 0.1, 0.12, x, eave - 0.38, z, { c: "#ffe2a0", glow: 0.9, ink: "none", lamp: NIGHT + 1 }, 0, 6);
        }
      }
      b.at(x1 + over + 0.06, eave + 0.02, zc, Math.PI / 2, () => {
        b.box(6.7, 0.86, 0.1, 0, 0, 0, grain(DARK3));
        b.decal(6.5, 0.7, 0, 0.43, 0.056, uv.showroom, 0.15);
      });
    }
    b.box(0.55, 1.1, 7.5, xg, 4.55, zg, grain(DARK3, { bottom: true }));
    for (const s of [-1, 1]) b.at(xg + s * 0.29, 5.1, zg, s * Math.PI / 2, () => b.decal(7.2, 0.8, 0, 0, 0, uv.speedway, 0.2));
    for (const s of [-1, 1]) b.surface(6, 1, (u, v3) => ({ p: [xg + s * (v3 ? 0 : 0.8), v3 ? 6.1 : 5.62, zg - 4.1 + 8.2 * u], n: [s * 0.5, 0.86, 0], c: "#c9593c" }), { fx: FX.SHINGLE });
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
      b.box(2 * w + 0.5, 1.05, 0.5, 0, 5, 0, { c: BLACK3, bottom: true });
      b.decal(2 * w, 0.9, 0, 5.52, 0.256, uv.finish, 0.25);
      b.at(0, 0, 0, Math.PI, () => {
        b.decal(2 * w, 0.9, 0, 5.52, 0.256, uv.finish, 0.25);
        b.box(3.7, 0.72, 0.16, 0, 4.22, 0.1, { c: BLACK3, bottom: true });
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
        for (const s of [-1, 0, 1]) b.bar([[s * l * 0.46, 1.8, -3.2], [s * l * 0.46, 4.4, -3.2]], 0.07, hull3(BLACK3), 6);
        for (let k = 0; k < 11; k++) {
          const w = l / 11, q = -l / 2 + w * (k + 0.5);
          b.surface(1, 4, (u, v3) => ({ p: [q + (u - 0.5) * w, 4.4 + 0.25 * Math.sin(v3 * 2.6) - v3 * 0.25, -3.8 + v3 * 4.4], n: [0, 0.97, 0.22], c: k % 2 ? WHITE : RED }), {});
        }
        b.polyline([[-l / 2, 4.4, -3.8], [l / 2, 4.4, -3.8], [l / 2, 4.28, 0.6], [-l / 2, 4.28, 0.6]], true);
        const r2 = seeded(11), look = ["#d1503a", "#3f8f8c", "#f2b93f", "#6d58b0", "#5b86b8", "#e8896a", "#7f9a4a"];
        for (let i = 0; i < 4; i++) for (let k = 0; k < 13; k++) {
          if (r2() < 0.42) continue;
          const u = -l / 2 + 1 + k * (l - 2) / 12 + (r2() - 0.5) * 0.5, y = 0.45 + i * 0.45, z = -i * 0.95 - 0.1, c = look[Math.floor(r2() * 7)];
          b.lathe([[0.21, 0], [0.23, 0.2], [0.15, 0.52], [0.07, 0.6]], u, y, z, hull3(c), 8);
          b.ball(0.155, 0.16, 0.155, u, y + 0.74, z, hull3("#f3c49a"), 0, 6);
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
          for (const z of [-1.05, -0.35, 0.35, 1.05]) for (let y = 0; y < 3; y++) b.lathe([[0.18, 0], [0.33, 0.02], [0.36, 0.13], [0.33, 0.24], [0.18, 0.26]], 0, y * 0.26, z, { c: (y + Math.round(z + 2)) % 3 ? BLACK3 : WHITE, ink: "hull" }, 10);
        });
        col.add(p.x, p.z, 0.9 + 2 * Math.abs(Math.sin(p.yaw)), 0.9 + 2 * Math.abs(Math.cos(p.yaw)));
        if (i / 2 % 3 === 0) {
          const q = placeAt(i / SAMPLES, s * (HALF + 4.2));
          if (farShore(q.x, q.z) > 2) b.at(q.x, 0, q.z, q.yaw + Math.PI, () => {
            for (const x of [-0.6, 0.6]) b.bar([[x, 0, 0], [x, 1.5, 0]], 0.04, { c: BLACK3, ink: "none" }, 5);
            b.box(1.7, 1, 0.06, 0, 0.9, 0, { c: DARK3, bottom: true });
            const u = uv.arrow;
            for (const x of [-0.4, 0.4]) b.decal(0.74, 0.92, x, 1.4, 0.034, s > 0 ? u : [u[2], u[1], u[0], u[3]], 0.1);
          });
        }
      }
    }
    [[0.055, 1], [0.085, 1], [0.115, 1], [0.7, -1], [0.735, -1], [0.77, -1], [0.805, -1], [0.33, 1], [0.36, 1]].forEach(([at, s], i) => {
      const p = on(at, s * (HALF + 2.2), () => {
        b.box(3.4, 0.95, 0.1, 0, 0, 0, { c: DARK3 });
        for (const r2 of [0, Math.PI]) b.at(0, 0.49, 0, r2, () => b.decal(3.3, 0.88, 0, 0, 0.056, uv["ad" + (i % 4 + 1)], 0.08));
      }, Math.PI / 2);
      Object.assign(col.add(p.x, p.z, 0.3 + 3.1 * Math.abs(Math.sin(p.yaw)), 0.3 + 3.1 * Math.abs(Math.cos(p.yaw))), { top: 0.95 });
    });
    for (const [x, z] of this.lamps) {
      b.cyl(0.14, 0.1, 0.3, x, 0, z, hull3(BLACK3), 8);
      const t = trackAt(x, z), p = placeAt(t.at), dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      b.bar([[x, 0.2, z], [x, 4.6, z], [x + ux * 0.5, 5.2, z + uz * 0.5], [x + ux * 1.3, 5.3, z + uz * 1.3]], 0.06, hull3("#4a4650"), 6);
      b.ball(0.34, 0.12, 0.34, x + ux * 1.4, 5.25, z + uz * 1.4, { c: "#fff0c0", glow: 0.95, ink: "hull", lamp: NIGHT + 2 }, 0, 7);
      col.add(x, z, 0.3, 0.3);
    }
    for (let i = 0; i < 7; i++) {
      const z = 23 - i * 6.2, x = YARD.x1 + 0.5;
      if (Math.abs(z - BRIDGE.z) < 5.4) continue;
      b.bar([[x, 0, z], [x, 4.6, z]], 0.035, hull3(WHITE), 5);
      b.surface(6, 2, (u, v3) => ({ p: [x, 4.5 - v3 * 0.85 - 0.1 * Math.sin(u * 5), z - u * 1.4 + 0], n: [1, 0, 0], c: [RED, GOLD2, TEAL, "#6d58b0"][i % 4] }), {});
      b.polyline([[x, 4.5, z], [x, 4.42, z - 0.7], [x, 4.6, z - 1.4], [x, 3.75, z - 1.4], [x, 3.57, z - 0.7], [x, 3.65, z]], true, true);
      col.add(x, z, 0.12, 0.12);
    }
    const clear = (x, z, r2) => farShore(x, z) > RIM + r2 && Math.abs(trackAt(x, z).side) > HALF + 1.4 + r2 && !(x > YARD.x0 - r2 && x < YARD.x1 + r2 && z > YARD.z0 - r2 && z < YARD.z1 + r2) && !(x > 84 - r2 && x < 91 + r2 && z > -5 - r2 && z < 19 + r2) && col.free(x, z, r2 + 0.4);
    const tree = (x, z, s, c, t) => {
      const h = 2.2 * s;
      b.bar([[x, 0, z], [x + 0.12 * s, h * 0.6, z], [x - 0.05, h * 1.2, z + 0.08]], 0.17 * s, hull3("#7d5334"), 7);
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
    const g = new THREE10.InstancedBufferGeometry(), P = [], I = [];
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
    g.setAttribute("position", new THREE10.BufferAttribute(new Float32Array(P), 3));
    g.setIndex(I);
    g.setAttribute("aAt", new THREE10.InstancedBufferAttribute(new Float32Array(at), 4));
    g.setAttribute("aTint", new THREE10.InstancedBufferAttribute(new Float32Array(tint), 4));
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
import * as THREE11 from "three";
var Paintbox = class {
  bones = Array.from({ length: BONE.COUNT }, () => new THREE11.Matrix4());
  uniforms;
  mats;
  size = new THREE11.Vector2();
  constructor(ink = 1.35, shadows = false) {
    const v3 = (x, y, z) => ({ value: new THREE11.Vector3(x, y, z) }), none = new THREE11.DataTexture(new Uint8Array(4), 1, 1);
    none.needsUpdate = true;
    this.none = none;
    const U = this.uniforms = { uBones: { value: this.bones }, uTime: { value: 0 }, uKey: { value: new THREE11.Vector3(...KEY_LIGHT).normalize() }, uKeyCol: v3(1.08, 1.02, 0.9), uShadeCol: v3(0.7, 0.63, 0.72), uRoomCol: v3(0.93, 0.84, 0.76), uRoof: { value: 0 }, uLamp: { value: new Float32Array(LIGHT_SLOTS * 4) }, uShadow: { value: null }, uShMat: { value: new THREE11.Matrix4() }, uShCfg: v3(1 / 2048, 11e-4, 0), uAO: { value: none }, uAORect: { value: new THREE11.Vector4(0, 0, 1, 1) }, uCast: { value: none }, uCastRect: { value: new THREE11.Vector4(0, 0, 1, 1) }, uHaze: v3(0.97, 0.78, 0.52), uGlow: { value: 1 }, uAch: { value: new Float32Array(achievements.length + 1) }, uAtlas: { value: none }, uPx: { value: 1 }, uUnitPx: { value: 1e-3 }, uInkPx: { value: ink }, uRes: { value: new THREE11.Vector2(1, 1) }, uInk: v3(0.165, 0.1, 0.08), uNight: { value: 0 } };
    const mat = (vertexShader, fragmentShader, side, defines = {}) => new THREE11.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines: shadows ? defines : { ...defines, NO_SHADOW: "" } });
    this.ink = ink;
    this.mats = { fill: mat(HOUSE_VERT, HOUSE_FRAG, THREE11.DoubleSide), hull: mat(HULL_VERT, INK_FRAG, THREE11.BackSide), edge: mat(EDGE_VERT, EDGE_FRAG, THREE11.DoubleSide), decal: mat(HOUSE_VERT, HOUSE_FRAG, THREE11.DoubleSide, { DECAL: "" }), depth: mat(DEPTH_VERT, DEPTH_FRAG, THREE11.DoubleSide) };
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
  const hold = (h.grip + h.down * pace * pace) * g.grip, lock = Math.min(0.6, Math.atan(base * hold * 1.12 / Math.max(4, pace * pace)));
  s.steer += (c.turn * lock - s.steer) * (1 - Math.exp(-(c.turn ? h.sharp : h.sharp + 3) * dt));
  const loose = c.hand && pace > 3 ? 0.42 : 1 - h.slide * 0.3 * Math.max(0, c.gas) * (c.fast ? 1 : 0.4) * Math.min(1, Math.abs(s.steer) * 6), want = s.v * Math.tan(s.steer) / base * (c.hand && pace > 5 ? 1.45 : 1);
  s.w += (want - s.w) * (1 - Math.exp(-(6 + h.sharp * 0.7) * dt));
  const d = s.w * dt, cos = Math.cos(d), sin = Math.sin(d), v3 = s.v, u = s.u;
  s.yaw += d;
  s.v = v3 * cos + u * sin;
  s.u = u * cos - v3 * sin;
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
  group = new THREE12.Group();
  paint;
  /** what stands in the way: `collisions.free(x, z, radius)` */
  collisions = new CollisionSystem();
  way;
  /** `labels`: what the boards in front of the eleven bays say. */
  constructor(renderer, o = {}) {
    const box = this.paint = new Paintbox(o.ink, true);
    this.way = new Speedway({ uniforms: box.uniforms, mats: box.mats, renderer, group: this.group, collisions: this.collisions, farBlocks: [] }, o.labels ?? [...CARS, ...BIKES], o.high ?? true);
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
