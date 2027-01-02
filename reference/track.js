/* =====================================================================
   GHIBLI RACE TRACK: an island with a circuit, start lights, a stand
   with people, a showroom with eleven bays, a stone bridge and a speed
   strip: a kilometre dead straight. No model or image downloads. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/Speedway.ts, Dragstrip.ts, circuit.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy track.js next to your code):
     import { createTrack, placeAt, trackAt, gridSpot, BAYS, HALF, STRIP } from './track.js';
     const track = createTrack(renderer);        needs the renderer to paint its shadows once
     scene.add(track.group);                     leave it where it is, move the camera instead
     track.update(dt, camera, night);            once a frame; night is 0 to 1
     track.signal(3);  track.signal(0, true);    three red lights; green
     track.tree(3);    track.tree(0, true);      the same for the start of the speed strip
     track.roofs(false);                         look into the showroom from above
     track.collisions.free(x, z, radius);        is there room to stand here
     track.dispose();
   WHERE THINGS ARE:
     placeAt(at, side)                           { x, z, yaw } at 0 to 1 of a lap, side in metres
     trackAt(x, z)                               { at, side } the other way round; |side| > HALF is off
     gridSpot(n)                                 the nth starting place
     STRIP                                       { z, from, to, lane, yaw }: driven from x = from to x = to
     BAYS[i]                                     where a car stands in the showroom
   Race keeps laps and places for any number of drivers.
   Draw your water at about y = -0.55.
   AS A PICTURE ON A PAGE: <iframe src="track.html?embed&place=start"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/trackModel.ts
import * as THREE17 from "three";

// src/world/circuit.ts
var SPEEDWAY = { cx: 108, cz: 5, rx: 61, rz: 47 };
var RIM = 6.4;
var BRIDGE = { z: 3.3, half: 3.1, start: 19.1, end: 58, x0: 30, x1: 52, w0: 32.6, w1: 48.6, rise: 1.25 };
var deckAt = (x) => x <= BRIDGE.x0 || x >= BRIDGE.x1 ? 0 : BRIDGE.rise * Math.sin(Math.PI * (x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0)) ** 2;
var onDeck = (x, z) => x > BRIDGE.start && x < BRIDGE.end && Math.abs(z - BRIDGE.z) < BRIDGE.half;
var YARD = { x0: 57, z0: -26.2, x1: 71.4, z1: 30.2 };
var STRIP = { z: -64, half: 5.2, from: 56, to: 56 - 500, lane: 2.5, yaw: -Math.PI / 2 };
var STRIP_PARTS = { run: { x0: -525, x1: 57, z0: -69.2, z1: -58.8 }, end: { x0: -549, x1: -525, z0: -75, z1: -53 }, pad: { x0: 57, x1: 86, z0: -72.5, z1: -55.5 }, link: { x0: 66.9, x1: 72.1, z0: -55.5, z1: -26.1 } };
var PARTS_ = Object.values(STRIP_PARTS);
var onStrip = (x, z, more = 0) => z < -26 && z > -76 - more && PARTS_.some((p) => x >= p.x0 - more && x <= p.x1 + more && z >= p.z0 - more && z <= p.z1 + more);
var even_ = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
var HALL = { x0: 58.4, x1: 66.4, high: 4.3, wings: [{ z0: -25.3, z1: -0.2, posts: [...even_(-25.3, -7.8, 5), -4, -0.2] }, { z0: 6.8, z1: 29.6, posts: even_(6.8, 29.6, 6) }] };
var CARS_IN = [5, 6];
var BAYS = HALL.wings.flatMap((w, k) => Array.from({ length: CARS_IN[k] }, (_, i) => ({ x: 62.7, z: (w.posts[i] + w.posts[i + 1]) / 2 })));
var STALLS = [0, 1].flatMap((k) => [0.68, 1.9, 3.12].map((d) => ({ x: 64.2, z: -0.2 - k * 3.8 - d })));
var HALF = 4.7;
var POINTS = [[76, 32], [76, 12], [76, -10], [79, -24], [90, -32], [103, -29], [111, -18], [122, -12], [134, -19], [146, -24], [156, -15], [155, -1], [144, 7], [129, 6], [114, 3], [102, 8], [103, 21], [115, 26], [130, 22], [145, 20], [156, 27], [151, 39], [136, 42], [112, 41], [92, 43], [80, 41]];
var N = 440;
function spline(P2, n) {
  const out = [], k = P2.length;
  for (let i = 0; i < k; i++) {
    const q = [-1, 0, 1, 2].map((o) => P2[(i + o + k) % k]), t = [0];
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
var paved = (x, z) => onDeck(x, z) || onStrip(x, z) || x > YARD.x0 && x < YARD.x1 && z > YARD.z0 && z < YARD.z1 || x > 60 && Math.abs(trackAt(x, z, T).side) < HALF + 0.7;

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
  if (z < -26 && onStrip(x, z)) {
    if (out) out.x = out.z = 0;
    return Math.max(4, farShore(x, z));
  }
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
  if (z < -26 && onStrip(x, z)) return 0;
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
var LAYERS = 22;
var BY_FX = { [FX.LEAF]: MAT.LEAF, [FX.PLANKS]: MAT.WOOD, [FX.TILES]: MAT.TILE, [FX.CONCRETE]: MAT.CONCRETE, [FX.CARPET]: MAT.CARPET, [FX.GRASS]: MAT.GRASS, [FX.GRAIN]: MAT.WOOD, [FX.LED]: MAT.PLASTIC, [FX.ROCK]: MAT.ROCK, [FX.PAVING]: MAT.CONCRETE, [FX.NEON]: MAT.PLAIN, [FX.GOLD]: MAT.GOLD, [FX.SHINGLE]: MAT.CLAY, [FX.BRICK]: MAT.BRICK, [FX.GLOSS]: MAT.PAINT, [FX.SAND]: MAT.SAND, [FX.FLAME]: MAT.PLAIN, [FX.ROAD]: MAT.ASPHALT };
function madeOf(fx, r, g, b, glow, soft2) {
  const known2 = BY_FX[fx];
  if (known2 !== void 0) return known2;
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
var SLOPE = (
  /* glsl */
  `varying vec2 vUv; uniform sampler2D uMap; uniform float uStep; void main(){ vec4 c=texture2D(uMap,vUv); float e=uStep; vec2 g=vec2(texture2D(uMap,vUv+vec2(e,0.)).x-texture2D(uMap,vUv-vec2(e,0.)).x,texture2D(uMap,vUv+vec2(0.,e)).x-texture2D(uMap,vUv-vec2(0.,e)).x)*.9; g/=sqrt(1.+dot(g,g)); gl_FragColor=vec4(g*.5+.5,c.yz); }`
);
var MaterialBake = class {
  constructor(r, size = 512, aniso = 4) {
    this.r = r;
    this.size = size;
    const t = this.target = new THREE.WebGLArrayRenderTarget(size, size, LAYERS, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    t.texture.anisotropy = Math.min(aniso, r.capabilities.getMaxAnisotropy());
    t.texture.generateMipmaps = true;
    const vertexShader = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", o = { vertexShader, depthTest: false, depthWrite: false };
    this.mats = Array.from({ length: LAYERS }, (_, i) => new THREE.ShaderMaterial({ ...o, fragmentShader: DRAW, defines: { LAYER: i } }));
    this.slope = new THREE.ShaderMaterial({ ...o, fragmentShader: SLOPE, uniforms: { uMap: { value: null }, uStep: { value: 1 / size } } });
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const s = new THREE.Scene();
    for (const m of [...this.mats, this.slope]) s.add(new THREE.Mesh(this.quad.geometry, m));
    r.compile(s, this.cam);
  }
  r;
  target;
  mats;
  slope;
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  scene = new THREE.Scene();
  cam = new THREE.Camera();
  size;
  /** Draws them. Does nothing the second time. */
  paint() {
    if (this.done) return;
    this.done = true;
    const { r, size, target: t, quad: q } = this, x = t.texture, half = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), was = r.getRenderTarget(), face2 = r.getActiveCubeFace(), auto = r.autoClear;
    r.autoClear = false;
    this.slope.uniforms.uMap.value = half.texture;
    for (let i = 0; i < LAYERS; i++) {
      q.material = this.mats[i];
      r.setRenderTarget(half);
      r.render(this.scene, this.cam);
      q.material = this.slope;
      x.generateMipmaps = i === LAYERS - 1;
      r.setRenderTarget(t, i);
      r.render(this.scene, this.cam);
    }
    r.setRenderTarget(was, face2);
    r.autoClear = auto;
    half.dispose();
    for (const m of [...this.mats, this.slope]) m.dispose();
    q.geometry.dispose();
  }
  done = false;
  dispose() {
    this.target.dispose();
  }
};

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
        const v3 = pos[idx[j] * 3 + a];
        if (v3 < q[a]) q[a] = v3;
        if (v3 > q[a + 3]) q[a + 3] = v3;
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
    const x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2, C5 = hex(k.c), side = (s) => s ? hex(s) : C5;
    this.quad([x0, y1, z1], [w, 0, 0], [0, 0, -d], [0, 1, 0], side(k.top), k);
    this.quad([x0, y, z1], [w, 0, 0], [0, h, 0], [0, 0, 1], side(k.pz), k);
    this.quad([x1, y, z0], [-w, 0, 0], [0, h, 0], [0, 0, -1], side(k.nz), k);
    this.quad([x1, y, z1], [0, 0, -d], [0, h, 0], [1, 0, 0], side(k.px), k);
    this.quad([x0, y, z0], [0, 0, d], [0, h, 0], [-1, 0, 0], side(k.nx), k);
    if (k.bottom) this.quad([x0, y, z0], [w, 0, 0], [0, 0, d], [0, -1, 0], C5, k);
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
    this.soft = puff > 0;
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const s = 2, cy = y + h / 2, C5 = hex(k.c), T2 = k.top ? hex(k.top) : C5;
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
        this.vert(this.fill, x + o[0], cy + o[1], z + o[2], nn[0], nn[1], nn[2], nn[1] > 0.7 ? T2 : C5, k);
        if (k.ink !== "none") this.hullVert(x + o[0], cy + o[1], z + o[2], nn[0], nn[1], nn[2]);
      }
      const put = (I, base) => {
        for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
          const A = base + j * n + i, B3 = A + 1, D = A + n, E = D + 1;
          if (flip) I.push(A, D, B3, B3, D, E);
          else I.push(A, B3, D, B3, E, D);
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
    this.soft = false;
  }
  /** A surface of revolution about y: profile is [radius, height] from bottom to top. */
  lathe(profile3, x, y, z, k, seg = 14, smoothShade = true) {
    this.fill.marks.push(this.fill.idx.length);
    const C5 = hex(k.c), T2 = k.top ? hex(k.top) : C5, ring = (b, r, h, nr, ny, c) => {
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
    const N3 = profile3.map((_, i) => {
      const a = profile3[Math.max(0, i - 1)], b = profile3[Math.min(profile3.length - 1, i + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1;
      return [dh / l, -dr / l];
    });
    let prev = -1, ph = -1;
    profile3.forEach(([r, h], i) => {
      if (smoothShade) {
        const f = ring(this.fill, r, h, N3[i][0], N3[i][1], N3[i][1] > 0.8 ? T2 : C5);
        if (prev >= 0) link(this.fill.idx, prev, f);
        prev = f;
      } else if (i) {
        const [r0, h0] = profile3[i - 1], dr = r - r0, dh = h - h0, l = Math.hypot(dr, dh) || 1, nr = dh / l, ny = -dr / l, c = ny > 0.7 ? T2 : C5;
        link(this.fill.idx, ring(this.fill, r0, h0, nr, ny, c), ring(this.fill, r, h, nr, ny, c));
      }
      if (k.ink !== "none") {
        const g = ring("hull", r, h, N3[i][0], N3[i][1], C5);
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
    const nu = detail + 3, nv = detail, C5 = hex(k.c), T2 = k.top ? hex(k.top) : C5, fb = this.fill.count, hb = this.hull.count, seed = x * 3.1 + z * 1.7 + y;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const th = j / nv * Math.PI, ph = i % nu / nu * Math.PI * 2, sx = Math.sin(th) * Math.sin(ph), sy = -Math.cos(th), sz = Math.sin(th) * Math.cos(ph), q = 1 + lump * (Math.sin(sx * 4.3 + seed) * Math.sin(sy * 5.1 + seed * 1.3) + Math.sin(sz * 4.7 + seed * 0.7) * 0.8);
      const nx = sx / rx, ny = sy / ry, nz = sz / rz, l = Math.hypot(nx, ny, nz);
      this.vert(this.fill, x + sx * rx * q, y + sy * ry * q, z + sz * rz * q, nx / l, ny / l, nz / l, sy > 0.35 ? T2 : C5, k);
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
    const nv = steps || (pts.length === 2 ? 1 : (pts.length - 1) * 4), C5 = hex(k.c), n = new THREE2.Vector3(0.31, 0.83, 0.46), fb = this.fill.count, hb = this.hull.count;
    for (let j = 0; j <= nv; j++) {
      const p = c.getPointAt(j / nv), t = c.getTangentAt(j / nv);
      n.addScaledVector(t, -n.dot(t)).normalize();
      const q = new THREE2.Vector3().crossVectors(t, n);
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, x = n.x * Math.cos(a) + q.x * Math.sin(a), y = n.y * Math.cos(a) + q.y * Math.sin(a), z = n.z * Math.cos(a) + q.z * Math.sin(a);
        this.vert(this.fill, p.x + x * r, p.y + y * r, p.z + z * r, x, y, z, C5, k);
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
    const n = rings[0].length, C5 = hex(k.c), T2 = k.top ? hex(k.top) : C5, mid = rings.map((r) => [0, 1, 2].map((a) => r.reduce((s, p) => s + p[a], 0) / n)), sum = rings.map((r) => r.map(() => [0, 0, 0]));
    const sub = (a, b2) => [a[0] - b2[0], a[1] - b2[1], a[2] - b2[2]], cross2 = (a, b2) => [a[1] * b2[2] - a[2] * b2[1], a[2] * b2[0] - a[0] * b2[2], a[0] * b2[1] - a[1] * b2[0]], dot2 = (a, b2) => a[0] * b2[0] + a[1] * b2[1] + a[2] * b2[2], hullTri = [], faces = [];
    const face2 = (ids2, out, tint) => {
      let q = ids2.map(([j, i]) => rings[j][i]), f = cross2(sub(q[2], q[0]), sub(q[3] ?? q[1], q[1] === q[3] ? q[0] : q[1]));
      if (ids2.length === 3) f = cross2(sub(q[1], q[0]), sub(q[2], q[0]));
      const l = Math.hypot(f[0], f[1], f[2]);
      if (l < 1e-9) return;
      f = f.map((e2) => e2 / l);
      const m = [0, 1, 2].map((a) => q.reduce((s, p) => s + p[a], 0) / q.length);
      if (out(m, f) < 0) {
        f = f.map((e2) => -e2);
        ids2 = ids2.slice().reverse();
        q = q.slice().reverse();
      }
      faces.push({ ids: ids2, f, c: tint ?? (f[1] > 0.62 ? T2 : C5) });
      for (let i = 1; i < q.length - 1; i++) {
        hullTri.push([...ids2[0], ...ids2[i], ...ids2[i + 1]]);
      }
      for (const [j, i] of ids2) for (let a = 0; a < 3; a++) sum[j][i][a] += f[a];
    };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
      const e2 = (i + 1) % n, c = [0, 1, 2].map((a) => (mid[j][a] + mid[j + 1][a]) / 2);
      face2([[j, i], [j, e2], [j + 1, e2], [j + 1, i]], (m, f) => dot2(sub(m, c), f));
    }
    for (const [j, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
      const w = sub(mid[j], mid[o]), tris = THREE2.ShapeUtils.triangulateShape(rings[j].map((p) => new THREE2.Vector2(p[0], p[1])), []);
      for (const t of tris) face2(t.map((i) => [j, i]), (_m, f) => dot2(w, f), j && cap ? hex(cap) : void 0);
    }
    const round = /* @__PURE__ */ new Map();
    for (const { ids: ids2, f } of faces) for (const [j, i] of ids2) {
      const a = round.get(j * n + i);
      if (a) a.push(f);
      else round.set(j * n + i, [f]);
    }
    for (const { ids: ids2, f, c } of faces) {
      const b2 = this.fill.count;
      for (const [j, i] of ids2) {
        const s = [0, 0, 0], p = rings[j][i];
        for (const g of round.get(j * n + i)) if (dot2(g, f) > 0.76) for (let a = 0; a < 3; a++) s[a] += g[a];
        const l = Math.hypot(s[0], s[1], s[2]) || 1;
        this.vert(this.fill, p[0], p[1], p[2], s[0] / l, s[1] / l, s[2] / l, c, k);
      }
      for (let i = 1; i < ids2.length - 1; i++) this.fill.idx.push(b2, b2 + i, b2 + i + 1);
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
    const C5 = hex(k.c), S2 = k.px ? hex(k.px) : C5, shape = THREE2.ShapeUtils.triangulateShape(pts.map((p) => new THREE2.Vector2(p[0], p[1])), []), z1 = z + depth / 2, z0 = z - depth / 2, n = pts.length, I = this.fill.idx;
    for (const s of [1, -1]) {
      const b = this.fill.count;
      for (const p of pts) this.vert(this.fill, x + p[0], y + p[1], s > 0 ? z1 : z0, 0, 0, s, C5, k);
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
  skin(P2, N3, k, pick) {
    this.fill.marks.push(this.fill.idx.length);
    const G4 = this.glass, seen = /* @__PURE__ */ new Map(), at = (kind, i, j, make) => {
      const key = kind + i + "," + j;
      let v3 = seen.get(key);
      if (v3 === void 0) seen.set(key, v3 = make());
      return v3;
    };
    for (let j = 0; j < P2.length - 1; j++) for (let i = 0; i < P2[j].length - 1; i++) {
      const c = pick(i, j);
      if (!c) continue;
      const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], [a, d, e2, f] = q.map(([u, v3]) => P2[v3][u]), U = [d[0] - e2[0], d[1] - e2[1], d[2] - e2[2]], V = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], n = N3[j][i], m = N3[j + 1][i + 1], out = (U[1] * V[2] - U[2] * V[1]) * (n[0] + m[0]) + (U[2] * V[0] - U[0] * V[2]) * (n[1] + m[1]) + (U[0] * V[1] - U[1] * V[0]) * (n[2] + m[2]) > 0;
      const put = (I, w) => {
        if (out) I.push(w[0], w[1], w[2], w[1], w[3], w[2]);
        else I.push(w[0], w[2], w[1], w[1], w[2], w[3]);
      };
      if (c === "glass") {
        put(G4.idx, q.map(([u, v3]) => at("g", u, v3, () => {
          const p = this.v.set(P2[v3][u][0], P2[v3][u][1], P2[v3][u][2]).applyMatrix4(this.m), s = this.n.set(N3[v3][u][0], N3[v3][u][1], N3[v3][u][2]).transformDirection(this.m), id = G4.count;
          G4.pos.push(p.x, p.y, p.z);
          G4.nor.push(s.x, s.y, s.z);
          G4.meta.push(this.bone, 0, 0, 0);
          return id;
        })));
        continue;
      }
      const C5 = hex(c);
      put(this.fill.idx, q.map(([u, v3]) => at(c, u, v3, () => this.vert(this.fill, P2[v3][u][0], P2[v3][u][1], P2[v3][u][2], N3[v3][u][0], N3[v3][u][1], N3[v3][u][2], C5, k))));
      if (k.ink !== "none") put(this.hull.idx, q.map(([u, v3]) => at("h", u, v3, () => this.hullVert(P2[v3][u][0], P2[v3][u][1], P2[v3][u][2], N3[v3][u][0], N3[v3][u][1], N3[v3][u][2]))));
    }
  }
  /** A loose shape: points, their normals, and triangles that may run either way round. */
  patch(P2, N3, tri, k) {
    this.fill.marks.push(this.fill.idx.length);
    const C5 = hex(k.c), at = P2.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N3[i][0], N3[i][1], N3[i][2], C5, k));
    for (const [a, b, c] of tri) {
      const u = [0, 1, 2].map((i) => P2[b][i] - P2[a][i]), v3 = [0, 1, 2].map((i) => P2[c][i] - P2[a][i]), n = N3[a];
      if ((u[1] * v3[2] - u[2] * v3[1]) * n[0] + (u[2] * v3[0] - u[0] * v3[2]) * n[1] + (u[0] * v3[1] - u[1] * v3[0]) * n[2] > 0) this.fill.idx.push(at[a], at[b], at[c]);
      else this.fill.idx.push(at[a], at[c], at[b]);
    }
  }
  /** A grown shape: corners with a normal and a colour each, and its triangles. */
  mesh(P2, N3, C5, I, k) {
    this.fill.marks.push(this.fill.idx.length);
    const at = P2.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N3[i][0], N3[i][1], N3[i][2], C5[i], k));
    for (const i of I) this.fill.idx.push(at[i]);
  }
  /** The ink line round a grown shape. */
  shell(P2, N3, I) {
    const b = this.hull.count;
    P2.forEach((p, i) => this.hullVert(p[0], p[1], p[2], N3[i][0], N3[i][1], N3[i][2]));
    for (const i of I) this.hull.idx.push(b + i);
  }
  /** Cuts holes into what was drawn since `from`. `see` lays a corner flat ([u, v]), `hit` says whether a triangle round this point with this normal belongs to the skin that is being cut, `T` are the triangles of the hole. */
  cut(from, T2, see, hit) {
    const b = this.fill, I = b.idx, to = I.length, all = T2.flat(), u0 = Math.min(...all.map((p) => p[0])), u1 = Math.max(...all.map((p) => p[0])), v0 = Math.min(...all.map((p) => p[1])), v1 = Math.max(...all.map((p) => p[1])), turn = T2.map((t) => (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) < 0 ? [t[0], t[2], t[1]] : t);
    const P2 = b.pos, N3 = b.nor;
    for (let i = from; i < to; i += 3) {
      const k = [I[i], I[i + 1], I[i + 2]];
      if (k[0] === k[1] || b.meta[k[0] * 4] !== this.bone) continue;
      const f = k.map((a, j) => {
        const [u, v3] = see(P2[a * 3], P2[a * 3 + 1], P2[a * 3 + 2]);
        return { w: [+(j === 0), +(j === 1), +(j === 2)], u, v: v3 };
      });
      if (f.every((c) => c.u <= u0) || f.every((c) => c.u >= u1) || f.every((c) => c.v <= v0) || f.every((c) => c.v >= v1)) continue;
      const mid = (A) => [0, 1, 2].map((c) => (A[k[0] * 3 + c] + A[k[1] * 3 + c] + A[k[2] * 3 + c]) / 3);
      if (!hit(mid(P2), mid(N3))) continue;
      let left = [f], touched = false;
      for (const t of turn) {
        const next = [];
        for (const q of left) {
          let inside = q;
          const out = [];
          for (let e2 = 0; e2 < 3 && inside.length; e2++) {
            const a = t[e2], c = t[(e2 + 1) % 3], d = (r) => (c[0] - a[0]) * (r.v - a[1]) - (c[1] - a[1]) * (r.u - a[0]), keep = [], off = [];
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
      const made2 = /* @__PURE__ */ new Map(), vertex = (c) => {
        const one = c.w.findIndex((w) => w > 0.9999);
        if (one >= 0) return k[one];
        const key = c.w.map((w) => w.toFixed(4)).join();
        let id = made2.get(key);
        if (id !== void 0) return id;
        id = b.count;
        made2.set(key, id);
        for (const [A, n] of [[b.pos, 3], [b.nor, 3], [b.col, 4], [b.lamp, 4], [b.lamp2, 4], [b.sw, 4], [b.meta, 4]]) for (let j = 0; j < n; j++) A.push(A === b.meta || A === b.sw ? A[k[0] * n + j] : A[k[0] * n + j] * c.w[0] + A[k[1] * n + j] * c.w[1] + A[k[2] * n + j] * c.w[2]);
        return id;
      };
      for (const q of left) {
        const v3 = q.map(vertex);
        for (let j = 1; j < v3.length - 1; j++) if (v3[0] !== v3[j] && v3[j] !== v3[j + 1] && v3[0] !== v3[j + 1]) I.push(v3[0], v3[j], v3[j + 1]);
      }
    }
  }
  /** A picture: centre at (x,y,z), facing +z before the current transform. uv: [u0,v0,u1,v1]. */
  decal(w, h, x, y, z, uv, glow = 0, tint = "#ffffff", lamp2 = 0) {
    const b = this.decals, k = { c: tint, glow, lamp: lamp2 }, C5 = hex(tint), i = this.vert(b, x - w / 2, y - h / 2, z, 0, 0, 1, C5, k, uv[0], uv[1]);
    this.vert(b, x + w / 2, y - h / 2, z, 0, 0, 1, C5, k, uv[2], uv[1]);
    this.vert(b, x - w / 2, y + h / 2, z, 0, 0, 1, C5, k, uv[0], uv[3]);
    this.vert(b, x + w / 2, y + h / 2, z, 0, 0, 1, C5, k, uv[2], uv[3]);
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
    const N3 = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N3[i * 4 + k] = Math.round(b.nor[i * 3 + k] * 127);
    g.setAttribute("normal", new THREE2.BufferAttribute(N3, 4, true));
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

// src/world/cars/parts.ts
var BLACK = "#25222b";
var DARK = "#1b1a22";
var MESH = "#2f2d38";
var LAMP = "#fff4d2";
var TAIL = "#ff4a35";
var STEEL = "#c9ced6";
var H = Math.PI / 2;
var gloss = { fx: FX.GLOSS };
var wheels = (rim, o = {}) => (k, axle) => {
  const { front, rear } = k.s;
  if (axle === "rear") {
    k.wheel(rear, 1, rim, o);
    k.wheel(rear, -1, rim, o);
  } else k.wheel(front, axle === "fl" ? 1 : -1, rim, o);
};
var disc = (b, x, y, z, way, r, c, k = {}, deep = 0.02) => b.at(x, y, z, 0, () => b.lathe([[r, -0.03], [r, deep * 0.4], [r * 0.8, deep], [0, deep * 1.2]], 0, 0, 0, { c, ink: "hull", ...k }, 18), way * H);
function face(b, w, h, x, y, z, c, k = {}) {
  b.box(w, h, 0.03, x, y, z, { c, ink: "thin", bottom: true, ...k });
}
var frame = (k, view, pts, r, c, o = {}) => {
  const { side, lift, round, ...look } = o;
  k.tube(view, round ? [...pts, pts[0], pts[1]] : [...pts, pts[0]], r, { c, ...look }, { side, lift, round, hard: !round });
};
var rod = (b, pts, r, k) => pts.slice(1).forEach((p, i) => {
  const a = pts[i], n = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) || 1, e2 = r * 0.55 / n;
  b.bar([a.map((v3, j) => v3 - (p[j] - v3) * e2), p.map((v3, j) => v3 + (v3 - a[j]) * e2)], r, k, 6);
});
var quad = (x, y, w, h, cut = 0, lean = 0) => {
  const a = w / 2, b = h / 2, f = (u, v3) => [x + u + lean * (v3 / h), y + v3];
  return cut ? [f(-a + cut, -b), f(a - cut, -b), f(a, -b + cut), f(a, b - cut), f(a - cut, b), f(-a + cut, b), f(-a, b - cut), f(-a, -b + cut)] : [f(-a, -b), f(a, -b), f(a, b), f(-a, b)];
};
var profile = (b, x, pts, thick, k) => {
  const area = pts.reduce((a, p, i) => {
    const q = pts[(i + 1) % pts.length];
    return a + p[0] * q[1] - q[0] * p[1];
  }, 0);
  b.at(x, 0, 0, -H, () => b.extrude(area < 0 ? [...pts].reverse() : pts, thick, 0, 0, 0, k));
};
var plaque = (b, z, pts, thick, k) => {
  const area = pts.reduce((a, p, i) => {
    const q = pts[(i + 1) % pts.length];
    return a + p[0] * q[1] - q[0] * p[1];
  }, 0);
  b.extrude(area < 0 ? [...pts].reverse() : pts, thick, 0, 0, z, k);
};

// src/world/cars/chiron.ts
var SKY = "#3fa6ea";
var NAVY = "#1b2748";
var CARBON = "#2a2a36";
var PIT = "#14131a";
var CHROME = "#e6ebf0";
var C = [[-0.7, 0.905], [-0.768, 0.82], [-0.79, 0.71], [-0.752, 0.575], [-0.645, 0.445], [-0.475, 0.345], [-0.24, 0.275], [0.1, 0.236], [0.9, 0.222]];
var chiron = {
  id: "chiron",
  name: "Bugatti Chiron",
  line: "W16  /  1500 hp",
  seat: { x: 0.37, y: 0.31, z: -0.2 },
  back: 0.78,
  drive: { top: 44, push: 13, grip: 19, down: 6e-3, sharp: 9, brake: 24, slide: 0.2, gears: 7 },
  voice: VOICES.chiron,
  shape: {
    z0: -2.27,
    z1: 2.27,
    tuck: 0.93,
    w: [[-2.27, 0.88], [-2.2, 0.945], [-2.05, 0.985], [-1.8, 1.005], [-1.355, 1.02], [-0.7, 0.985], [0, 0.955], [0.8, 0.955], [1.355, 1], [1.75, 0.985], [1.98, 0.93], [2.13, 0.8], [2.23, 0.58], [2.27, 0.36]],
    mid: [[-2.27, 0.62], [-1.355, 0.66], [0, 0.55], [1.355, 0.58], [2.27, 0.42]],
    low: [[-2.27, 0.3], [-2, 0.24], [-1.75, 0.17], [0, 0.13], [1.8, 0.14], [2.27, 0.15]],
    sx: [[-2.27, 0.7], [-2.15, 0.77], [-1.9, 0.81], [-1.355, 0.83], [-0.5, 0.84], [0.4, 0.8], [1.355, 0.79], [1.75, 0.75], [1.98, 0.67], [2.13, 0.54], [2.23, 0.36], [2.27, 0.22]],
    sy: [[-2.27, 0.885], [-2.15, 0.935], [-1.9, 0.975], [-1.355, 0.995], [-0.8, 0.965], [0, 0.9], [0.8, 0.875], [1.355, 0.875], [1.7, 0.825], [1.92, 0.755], [2.08, 0.68], [2.2, 0.6], [2.27, 0.53]],
    top: [[-2.27, 0.87], [-2.1, 0.91], [-1.8, 0.95], [-1.355, 0.98], [0, 0.95], [1, 0.9], [1.355, 0.86], [1.7, 0.805], [1.95, 0.755], [2.1, 0.715], [2.2, 0.675], [2.27, 0.625]],
    square: [[-2.27, 2.7], [2.27, 2.5]],
    cave: [[-0.95, 0], [-0.45, 0.035], [0.4, 0.035], [0.95, 0]],
    front: { z: 1.355, r: 0.345, w: 0.27, x: 0.865, gap: 0.035 },
    rear: { z: -1.355, r: 0.362, w: 0.34, x: 0.85, gap: 0.035 },
    house: {
      a: 1.22,
      c: -1.86,
      w: [[-1.86, 0.36], [-1.6, 0.56], [-1.2, 0.72], [-0.6, 0.82], [0.2, 0.815], [0.7, 0.755], [1, 0.62], [1.22, 0.32]],
      h: [[-1.86, 0.965], [-1.5, 1.045], [-1, 1.135], [-0.5, 1.192], [-0.05, 1.212], [0.22, 1.195], [0.7, 1.055], [1.22, 0.885]],
      rail: [[-1.8, 0.3, 0.955], [-1.4, 0.46, 1.025], [-0.95, 0.56, 1.085], [-0.5, 0.61, 1.135], [0, 0.63, 1.15], [0.25, 0.645, 1.115], [0.6, 0.68, 1.01], [0.95, 0.64, 0.905]],
      win: [[[-0.36, 0.03, 0.86], [-0.1, 0.03, 0.9], [0.3, 0.03, 0.9], [0.6, 0.03, 0.86], [0.88, 0.03, 0.08]], [[-0.72, 0.03, 0.12], [-0.62, 0.03, 0.56], [-0.5, 0.03, 0.76], [-0.4, 0.03, 0.84]]],
      screen: [0.18, 1.2],
      post: 0.07,
      crown: 2.5
    }
  },
  paint: { body: SKY, roof: NAVY, post: NAVY, seat: "#c07a42", dash: "#33405f", rim: STEEL, cuts: [-0.8, 1.72], tone: (z, q) => z < -0.8 || z > 1.72 && q < 0.2 ? NAVY : void 0 },
  wheels: wheels("#3b93d6", { spokes: 5, size: 0.8, dish: 0.05, hub: NAVY, side: "#1f2c4c", ring: "#dfe6ee", arms: [[[0.14, 0, 0.1], [0.48, 0, 0.085], [0.66, -11, 0.07], [0.98, -20, 0.08]], [[0.46, 0, 0.08], [0.66, 11, 0.07], [0.98, 20, 0.08]], [[0.14, 36, 0.07], [0.6, 36, 0.055], [0.98, 36, 0.07]]] }),
  draw(k) {
    const { b } = k, navy = { ...gloss, line: false };
    k.patch("s", [...C, [0.9, 0.14], [0, 0.136], [-0.84, 0.156], [-0.84, 0.97]], NAVY, { ...navy, lift: 4e-3 });
    k.patch("s", [[1, 0.205], [1, 0.12], [0.88, 0.12], [0.88, 0.205]], NAVY, { line: false, lift: 4e-3 });
    k.dent("s", [[-0.735, 0.895], [-0.803, 0.82], [-0.826, 0.71], [-0.787, 0.565], [-0.72, 0.485], [-0.765, 0.48], [-0.845, 0.56], [-0.885, 0.71], [-0.855, 0.84], [-0.79, 0.915]], 0.05, PIT, null, { line: false });
    k.tube("s", C, 0.0175, { c: CHROME, ...gloss }, { round: true });
    for (const s of [1, -1]) b.bar([[0.93, 0.06], [0.8, 0.3], [0.62, 0.44], [0.4, 0.475], [0.1, 0.482], [-0.2, 0.482], [-0.42, 0.47], [-0.56, 0.4], [-0.66, 0.25], [-0.705, 0.03]].map(([z, f]) => {
      const p = k.cab(z, f, s);
      return [p[0] + s * 9e-3, p[1] + 4e-3, p[2]];
    }), 0.0155, { c: CHROME, ink: "hull", ...gloss }, 6);
    k.ink("s", [[0.9, 0.885], [0.905, 0.6], [0.895, 0.225]], { round: true });
    k.ink("s", [[-0.385, 0.9], [-0.4, 0.74], [-0.33, 0.52], [-0.16, 0.262]], { round: true });
    k.ink("s", [[1, 0.3], [1.75, 0.25]]);
    k.patch("s", [[-0.08, 0.655], [-0.24, 0.675], [-0.37, 0.655], [-0.35, 0.615], [-0.22, 0.59], [-0.1, 0.615]], "#2b7fc0", { round: true });
    k.tube("s", [[-0.1, 0.64], [-0.34, 0.64]], 0.01, { c: CHROME });
    k.ink("t", [[0.16, 2.08], [0.3, 1.86], [0.46, 1.5], [0.6, 1.1]], { round: true });
    k.ink("t", [[0.36, 1.94], [0.6, 1.8], [0.8, 1.68]], { round: true });
    k.tube("t", [[0, 2.1], [0, 1.24]], 8e-3, { c: "#2f8fd2", ink: "thin" });
    b.bar([1.18, 0.8, 0.45, 0.18, -0.15, -0.5].map((z) => [0, k.cab(z, 1)[1] + 4e-3, z]), 0.01, { c: NAVY, ink: "none" }, 5);
    b.loft([[-0.35, 0.016, 4e-3], [-0.62, 0.02, 0.022], [-0.95, 0.022, 0.052], [-1.35, 0.022, 0.07], [-1.66, 0.02, 0.06], [-1.9, 0.014, 0.012]].map(([z, w, h]) => {
      const y = k.cab(Math.max(z, -1.85), 1)[1];
      return [[-w, y - 0.06, z], [w, y - 0.06, z], [w * 0.45, y + h, z], [-w * 0.45, y + h, z]];
    }), { c: "#5c6a8f", ink: "hull", ...gloss });
    k.dent("ct", [[0.055, -0.72], [0.36, -0.74], [0.435, -0.84], [0.44, -1.02], [0.37, -1.36], [0.055, -1.44]], 0.17, PIT, null, { wall: "#232a42" });
    for (const s of [1, -1]) {
      b.at(s * 0.225, k.on("ct", 0.2, -1.1)[1] - 0.165, -1.06, 0, () => {
        b.rbox(0.25, 0.11, 0.44, 0, 0, 0, 0.035, { c: "#c6cad3", ink: "hull", ...gloss });
        b.rbox(0.12, 0.012, 0.24, 0, 0.108, 0.02, 5e-3, { c: "#3a3947", ink: "thin" });
      }, 0.22);
    }
    k.ink("ct", [[0.5, -0.2], [0.56, -0.8], [0.5, -1.5]], { round: true });
    const shoe = [[0, 0.69], [0.1, 0.683], [0.175, 0.65], [0.222, 0.575], [0.236, 0.47], [0.226, 0.355], [0.2, 0.265], [0.172, 0.19], [0.135, 0.168], [0.045, 0.168], [0, 0.186]];
    k.dent("n", shoe, 0.05, PIT, () => {
      for (let i = -5; i < 6; i++) {
        k.tube("n", [[i * 0.042 - 0.09, 0.16], [i * 0.042 + 0.09, 0.66]].map(([x, y]) => [Math.max(-0.215, Math.min(0.215, x)), y]), 26e-4, { c: "#5a5866", ink: "none" }, { side: 1 });
        k.tube("n", [[i * 0.042 + 0.09, 0.16], [i * 0.042 - 0.09, 0.66]].map(([x, y]) => [Math.max(-0.215, Math.min(0.215, x)), y]), 26e-4, { c: "#5a5866", ink: "none" }, { side: 1 });
      }
    }, { wall: "#3a3947" });
    k.tube("n", shoe, 0.0165, { c: CHROME, ...gloss });
    {
      const q = k.on("n", 0, 0.6);
      b.at(0, 0.598, q[2] + 0.012, 0, () => {
        b.ball(0.07, 0.036, 0.012, 0, 0, 0, { c: CHROME, ink: "hull" }, 0, 8);
        b.ball(0.062, 0.03, 0.016, 0, 0, 2e-3, { c: "#d1352c", ink: "none" }, 0, 8);
      }, -0.25);
    }
    k.dent("n", [[0.47, 0.665], [0.585, 0.59], [0.8, 0.585], [0.955, 0.6], [0.975, 0.665], [0.9, 0.705], [0.6, 0.7]], 0.045, "#1c2233", () => {
      for (let i = 0; i < 4; i++) {
        const q = quad(0.632 + i * 0.088, 0.641 + i * 3e-3, 0.07, 0.06, 9e-3);
        k.patch("n", q, "#3c4a66", { line: false, lift: 0.01 });
        frame(k, "n", q, 68e-4, "#fff8e6", { glow: 0.95, ink: "none", lift: 0.016 });
      }
    });
    k.dent("n", [[0.405, 0.395], [0.435, 0.27], [0.86, 0.262], [0.965, 0.3], [0.96, 0.395], [0.88, 0.415]], 0.09, PIT, () => k.net("n", [0.45, 0.93, 0.285, 0.385], 9, 3, "#4a4856"), { wall: "#1f3a5c" });
    k.tube("n", [[0.4, 0.222], [0.66, 0.226], [0.84, 0.238], [0.925, 0.262]], 0.0125, { c: CHROME, ...gloss }, { round: true, lift: 0.018 });
    k.lip("n", 0.085, 0.03, 0.035, 0.95, 0.55, "#1a2340");
    k.ink("n", [[0.27, 0.48], [0.6, 0.5], [0.96, 0.52]], { round: true });
    k.dent("b", [[0, 0.842], [0.4, 0.846], [0.7, 0.872], [0.875, 0.868], [0.945, 0.81], [0.958, 0.64], [0.93, 0.44], [0.85, 0.345], [0.62, 0.318], [0, 0.318]], 0.075, PIT, () => {
      k.net("b", [0.6, 0.9, 0.4, 0.63], 11, 9, "#41404d");
      k.net("b", [0.62, 0.88, 0.785, 0.835], 10, 2, "#41404d");
      k.patch("b", [[0, 0.838], [0.4, 0.84], [0.53, 0.835], [0.585, 0.7], [0.56, 0.655], [0, 0.65]], CARBON, { lift: 0.012 });
      k.patch("b", [[0, 0.6], [0.44, 0.6], [0.52, 0.47], [0.56, 0.415], [0, 0.405]], CARBON, { lift: 0.01 });
      k.patch("b", [[0, 0.575], [0.3, 0.575], [0.33, 0.47], [0, 0.47]], "#1b1a22", { lift: 0.018 });
      k.patch("b", [[0, 0.405], [0.6, 0.405], [0.86, 0.43], [0.8, 0.35], [0.6, 0.322], [0, 0.322]], "#23222c", { lift: 0.014 });
      for (const s of [1, -1]) {
        k.patch("b", [[s * 0.565, 0.69], [s * 0.57, 0.76], [s * 0.8, 0.775], [s * 0.915, 0.77], [s * 0.915, 0.705]], "#c41f1a", { glow: 0.55, side: 1, lift: 0.03 });
        for (let i = 0; i < 7; i++) k.tube("b", [[s * (0.6 + i * 0.048), 0.745], [s * (0.612 + i * 0.048), 0.772]], 7e-3, { c: "#ff7a5c", glow: 0.9, ink: "none" }, { side: 1, lift: 0.034 });
      }
      k.write("b", "EB", 0, 0.745, 0.06, "#eef1f5", { gap: 0.22, lift: 0.024 });
    }, { wall: "#1a1f35" });
    k.tube("b", [[0, 0.654], [0.52, 0.66], [0.78, 0.678], [0.915, 0.7]], 0.0185, { c: "#f1e9e6", ink: "hull", ...gloss }, { round: true, lift: -4e-3 });
    k.tube("b", [[0, 0.654], [0.52, 0.66], [0.78, 0.678], [0.915, 0.7]], 75e-4, { c: TAIL, glow: 1, ink: "none" }, { round: true, lift: 88e-4 });
    k.tube("b", [[0.915, 0.7], [0.934, 0.728], [0.915, 0.752], [0.8, 0.745]], 0.0105, { c: TAIL, glow: 1, ink: "none" }, { round: true, lift: 2e-3 });
    k.plateOn(0, 0.478, -2.262, 0.46, 0.1);
    k.tube("b", [[0, 0.318], [0.62, 0.318], [0.85, 0.345], [0.93, 0.44]], 0.01, { c: "#33426b", ...gloss }, { round: true });
    k.diffuser(0.86, [-0.76, -0.62, -0.46, 0.46, 0.62, 0.76], 0.01, 0.29, 0.14);
    b.at(0, 0.232, -2.245, 0, () => {
      for (const s of [1, -1]) {
        const hole = [[0.03, 0.052], [0.262, 0.052], [0.312, 6e-3], [0.235, -0.06], [0.085, -0.06]].map(([x, y]) => [s * x, y, 0]);
        b.extrude((s > 0 ? hole : [...hole].reverse()).map((p) => [p[0], p[1]]), 0.1, 0, 0, 0.06, { c: PIT, ink: "none" });
        rod(b, [...hole, hole[0]], 0.0135, { c: "#c2b7ad", ink: "hull", ...gloss });
      }
      b.extrude([[-0.075, -0.062], [0.075, -0.062], [0, 0.03]], 0.05, 0, 0, 0.02, { c: "#d5cfc8", ink: "thin" });
    });
    k.patch("t", [[0, -2.19], [0.52, -2.165], [0.585, -2.02], [0.53, -1.9], [0, -1.88]], BLACK, { lift: 4e-3 });
    k.dent("t", [[0, -2.135], [0.405, -2.12], [0.425, -2.005], [0, -1.99]], 0.02, "#a9a7ab", () => {
      for (let i = 0; i < 15; i++) k.tube("t", [[-0.39 + i * 0.0557, -2.115], [-0.39 + i * 0.0557, -2.01]], 3e-3, { c: "#6a6873", ink: "none" }, { side: 1 });
      for (const z of [-2.085, -2.045]) k.tube("t", [[0, z], [0.4, z]], 3e-3, { c: "#6a6873", ink: "none" });
    });
    b.loft(Array.from({ length: 13 }, (_, i) => {
      const u = i / 6 - 1, a = Math.abs(u), x = u * 0.95, y = 1.085 + 0.012 * a * a - 0.028 * Math.exp(-((a / 0.16) ** 2)), c = 0.15 * (1 - 0.3 * a ** 4), z = -2.1 + 0.05 * a * a;
      return [[x, y - 0.01, z - c], [x, y - 0.012, z + c * 0.6], [x, y, z + c], [x, y + 0.014, z + c * 0.5], [x, y + 0.012, z - c]];
    }), { c: NAVY, ink: "hull", ...gloss });
    for (const s of [1, -1]) {
      b.bar([[s * 0.47, 0.9, -2.03], [s * 0.47, 1, -2.05]], 0.026, { c: "#8f97a6", ink: "hull" }, 8);
      b.bar([[s * 0.47, 0.98, -2.05], [s * 0.47, 1.075, -2.07]], 0.017, { c: CHROME, ink: "hull" }, 8);
      b.rbox(0.05, 0.035, 0.11, s * 0.47, 1.045, -2.07, 0.012, { c: BLACK, ink: "hull" });
    }
    for (const s of [1, -1]) b.box(0.02, 0.14, 0.7, s * 0.66, 0.69, -1.355, { c: PIT, ink: "none" });
    k.mirror(0.64, 0.935, 0.8, SKY);
  }
};

// src/world/cars/jesko.ts
var PEARL = "#edf0f2";
var GREEN = "#a8dc2a";
var PIT2 = "#15141b";
var CARBON2 = "#2c2b35";
var GREY = "#8f939d";
var MOUTH = [[0, 0.69], [0.5, 0.684], [0.68, 0.66], [0.765, 0.6], [0.775, 0.5], [0.72, 0.39], [0.6, 0.285], [0.5, 0.235], [0, 0.235]];
var jesko = {
  id: "jesko",
  name: "Koenigsegg Jesko",
  line: "Twin-turbo V8  /  1600 hp",
  seat: { x: 0.36, y: 0.31, z: 0.02 },
  back: 0.72,
  drive: { top: 45, push: 13.5, grip: 20, down: 0.01, sharp: 10, brake: 25, slide: 0.25, gears: 9 },
  voice: VOICES.jesko,
  shape: {
    z0: -2.27,
    z1: 2.34,
    tuck: 0.9,
    w: [[-2.27, 0.86], [-2.15, 0.94], [-1.9, 0.99], [-1.3, 1.015], [-0.7, 0.965], [0, 0.915], [0.6, 0.93], [1.4, 0.995], [1.75, 0.97], [2, 0.89], [2.18, 0.75], [2.28, 0.56], [2.34, 0.34]],
    mid: [[-2.27, 0.68], [-1.3, 0.66], [0, 0.52], [1.4, 0.52], [2.34, 0.38]],
    low: [[-2.27, 0.32], [-1.8, 0.17], [0, 0.12], [1.9, 0.13], [2.34, 0.2]],
    sx: [[-2.27, 0.68], [-1.9, 0.76], [-1.3, 0.81], [-0.7, 0.81], [0, 0.77], [0.8, 0.76], [1.4, 0.75], [1.75, 0.69], [2, 0.58], [2.18, 0.44], [2.28, 0.3], [2.34, 0.18]],
    sy: [[-2.27, 0.8], [-2.15, 0.855], [-1.8, 0.955], [-1.3, 1], [-0.6, 0.945], [0.2, 0.865], [1, 0.845], [1.4, 0.825], [1.75, 0.735], [2, 0.61], [2.18, 0.51], [2.28, 0.44], [2.34, 0.395]],
    top: [[-2.27, 0.775], [-2.1, 0.82], [-1.8, 0.87], [-1.3, 0.92], [0, 0.9], [1.1, 0.79], [1.4, 0.72], [1.75, 0.625], [2, 0.555], [2.2, 0.485], [2.34, 0.42]],
    square: [[-2.27, 2.4], [2.34, 2.2]],
    cave: [[-0.95, 0.01], [-0.45, 0.055], [0.4, 0.055], [1, 0.01]],
    front: { z: 1.4, r: 0.35, w: 0.27, x: 0.86, gap: 0.035 },
    rear: { z: -1.3, r: 0.368, w: 0.35, x: 0.84, gap: 0.035 },
    house: {
      a: 1.42,
      c: -1.92,
      w: [[-1.92, 0.17], [-1.4, 0.36], [-0.8, 0.57], [-0.2, 0.72], [0.4, 0.745], [0.9, 0.67], [1.2, 0.52], [1.42, 0.28]],
      h: [[-1.92, 0.895], [-1.4, 1.005], [-0.8, 1.135], [-0.35, 1.2], [0, 1.212], [0.28, 1.185], [0.8, 1.01], [1.42, 0.765]],
      rail: [[-1.8, 0.15, 0.9], [-1.3, 0.28, 0.99], [-0.8, 0.42, 1.085], [-0.35, 0.525, 1.14], [0, 0.56, 1.145], [0.25, 0.585, 1.12], [0.6, 0.64, 1], [1.1, 0.6, 0.825]],
      win: [[[-0.4, 0.3, 0.42], [-0.22, 0.1, 0.84], [0.1, 0.04, 0.93], [0.5, 0.04, 0.93], [1.02, 0.04, 0.1]]],
      screen: [0.22, 1.4],
      post: 0.04,
      crown: 2.5
    }
  },
  paint: { body: PEARL, roof: PEARL, post: BLACK, seat: "#d9d6cf", dash: "#3a3640", rim: "#3b3a44" },
  wheels: wheels("#83838f", { spokes: 5, size: 0.79, dish: 0.06, hub: "#55525f", side: "#1d1c24", ring: "#33323c", arms: [[[0.12, 0, 0.115], [0.55, 0, 0.075], [0.99, 0, 0.105]], [[0.14, 2.5, 0.016], [0.97, 3.4, 0.016]]] }),
  draw(k) {
    const { b } = k, flat = { ...gloss, line: false };
    k.dent("s", [[0.985, 0.735], [0.855, 0.7], [0.8, 0.56], [0.8, 0.405], [0.87, 0.285], [0.985, 0.225], [1.01, 0.3], [0.945, 0.43], [0.935, 0.59]], 0.06, PIT2, () => {
      for (const y of [0.35, 0.45, 0.55, 0.64]) k.tube("s", [[0.985, y + 0.01], [0.81, y - 0.01]], 6e-3, { c: "#4a4954", ink: "none" });
    });
    k.dent("s", [[-0.245, 0.655], [-0.55, 0.735], [-0.8, 0.775], [-0.865, 0.7], [-0.8, 0.56], [-0.7, 0.42], [-0.62, 0.4], [-0.52, 0.52]], 0.09, PIT2, () => {
      k.tube("s", [[-0.5, 0.7], [-0.64, 0.42]], 0.01, { c: CARBON2, ink: "none" });
      k.tube("s", [[-0.66, 0.74], [-0.76, 0.5]], 0.01, { c: CARBON2, ink: "none" });
    });
    k.tube("s", [[-0.02, 0.628], [-0.3, 0.668], [-0.55, 0.69]], 0.013, { c: "#d6dade", ...gloss }, { round: true });
    k.patch("s", [[1, 0.1], [1, 0.175], [-0.55, 0.215], [-0.86, 0.3], [-0.86, 0.1]], CARBON2, { line: false, lift: 6e-3 });
    for (const s of [1, -1]) b.loft([[1.02, 0.965, 0.02], [0.3, 0.985, 0.016], [-0.5, 1, 0.016], [-0.86, 1.015, 0.06]].map(([z, x, h]) => [[s * (x - 0.1), 0.088, z], [s * x, 0.088, z], [s * (x + 5e-3), 0.1 + h, z], [s * (x - 0.1), 0.105, z]]), { c: CARBON2, ink: "hull" });
    k.tube("s", [[-0.62, 0.225], [-0.87, 0.322]], 0.012, { c: GREEN });
    k.ink("s", [[0.79, 0.79], [0.7, 0.46], [0.5, 0.245], [-0.34, 0.245], [-0.53, 0.42], [-0.4, 0.8]], { round: false });
    k.ink("s", [[0.79, 0.545], [0.45, 0.5], [0.05, 0.505], [-0.28, 0.6]], { round: true });
    k.ink("s", [[1.68, 0.28], [2.05, 0.36]], { round: true });
    k.handle(-0.3, 0.815, "#c9ced6");
    k.patch("t", [[0, 1.63], [0.2, 1.61], [0.345, 1.52], [0.42, 1.36], [0.45, 1.18], [0, 1.18]], GREY, { ...flat, lift: 4e-3 });
    for (const s of [1, -1]) k.patch("t", [[s * 0.05, 1.63], [s * 0.15, 1.62], [s * 0.15, 1.18], [s * 0.05, 1.18]], BLACK, { side: 1, line: false, lift: 7e-3 });
    k.tube("t", [[0, 1.63], [0.2, 1.61], [0.345, 1.52], [0.42, 1.36]], 0.01, { c: GREEN }, { round: true });
    k.ink("t", [[0, 2.13], [0.2, 2.09], [0.36, 1.92], [0.455, 1.62], [0.54, 1.2]], { round: true });
    k.dent("t", [[0.535, 1.315], [0.7, 1.36], [0.675, 1.05], [0.56, 0.985]], 0.03, PIT2, () => {
      for (let i = 0; i < 6; i++) k.tube("t", [[0.545, 1.03 + i * 0.05], [0.69, 1.065 + i * 0.052]], 75e-4, { c: "#55525f", ink: "none" });
    });
    k.dent("t", [[0.585, 2.005], [0.655, 1.99], [0.765, 1.8], [0.775, 1.65], [0.725, 1.62], [0.64, 1.76]], 0.018, "#22212a", () => {
      k.tube("t", [[0.612, 1.975], [0.685, 1.79], [0.738, 1.665]], 0.0115, { c: "#fff6df", glow: 0.95, ink: "none" }, { round: true, lift: 0.01 });
    });
    k.dent("n", [[0, 0.332], [0.22, 0.33], [0.42, 0.352], [0.62, 0.41], [0.745, 0.425], [0.85, 0.33], [0.865, 0.205], [0.72, 0.17], [0, 0.17]], 0.16, PIT2, () => {
      k.net("n", [0.1, 0.74, 0.2, 0.32], 9, 3, "#3a3944");
    }, { wall: CARBON2 });
    for (const s of [1, -1]) {
      b.loft([[0, 0], [0.02, 0]].map(([e2]) => [[s * (0.44 + e2), 0.165, 2.2], [s * (0.44 + e2), 0.165, 2.02], [s * (0.44 + e2), 0.36, 2.02], [s * (0.44 + e2), 0.33, 2.1]]), { c: CARBON2, ink: "thin" });
      b.at(s * 0.895, 0.345, 1.95, s * 0.5, () => {
        b.rbox(0.085, 0.016, 0.3, 0, 0, 0, 7e-3, { c: PEARL, ink: "hull", ...gloss });
        b.rbox(0.012, 0.1, 0.26, s * 0.04, 0, -0.01, 6e-3, { c: PEARL, ink: "hull", ...gloss });
      }, 0.06);
    }
    k.lip("n", 0.085, 0.034, 0.145, 1.02, 0.55, CARBON2);
    b.box(0.055, 0.03, 0.3, 0, 0.092, 2.36, { c: GREEN, ink: "thin" });
    b.bar([[0, 0.11, 2.44], [0, 0.22, 2.36], [0, 0.34, 2.34]], 0.016, { c: GREEN, ink: "hull" }, 6);
    for (const s of [1, -1]) b.rbox(0.016, 0.09, 0.2, s * 0.955, 0.085, 2.06, 6e-3, { c: GREEN, ink: "hull" });
    b.at(0, 0.452, 2.345, 0, () => b.extrude([[-0.026, 0.03], [-0.026, -8e-3], [0, -0.036], [0.026, -8e-3], [0.026, 0.03]].reverse(), 0.012, 0, 0, 0, { c: "#e0a63a", ink: "hull" }), -0.5);
    k.patch("ct", [[0, 0.18], [0.15, 0.17], [0.17, -0.5], [0, -0.5]], GREY, { ...flat, lift: 4e-3 });
    k.dent("ct", [[0, -0.56], [0.21, -0.6], [0.225, -1.02], [0.165, -1.6], [0.1, -1.84], [0, -1.86]], 0.055, "#1d2026", () => {
      for (let i = 0; i < 4; i++) {
        const z = -1.44 - i * 0.09;
        k.tube("ct", [[0, z], [0.13 - i * 0.012, z]], 0.012, { c: CARBON2 });
      }
    }, { wall: BLACK });
    {
      const y = k.on("ct", 0, -1.1)[1];
      b.at(0, y - 0.11, -1.1, 0, () => {
        b.rbox(0.27, 0.07, 0.46, 0, 0, 0, 0.025, { c: "#b9bec8", ink: "hull", ...gloss });
        b.box(0.1, 0.012, 0.34, 0, 0.07, 0, { c: GREEN, ink: "thin" });
      }, 0.2);
    }
    k.patch("cs", [[-0.37, 1.2], [-0.49, 0.8], [-1.9, 0.8], [-1.9, 1.2]], PEARL, flat);
    k.tube("ct", [[0.21, -0.6], [0.225, -1.02], [0.165, -1.6], [0.1, -1.84]], 0.016, { c: BLACK, ...gloss }, { round: true });
    k.patch("t", [[0, -1.95], [0.2, -1.9], [0.3, -2.255], [0, -2.26]], GREY, { ...flat, lift: 4e-3 });
    k.patch("t", [[0, -1.9], [0.13, -1.9], [0.1, -2.11], [0, -2.13]], BLACK, { ...gloss, lift: 9e-3 });
    k.ink("t", [[0.44, -1.3], [0.5, -1.85], [0.6, -2.25]], { round: true });
    k.dent("b", MOUTH, 0.11, PIT2, () => {
      for (const [y, w] of [[0.61, 0.7], [0.545, 0.72], [0.48, 0.7], [0.41, 0.64]]) k.tube("b", [[0, y - 0.02], [w * 0.6, y - 0.014], [w, y + 0.018]], 85e-4, { c: "#4d4b58", ...gloss }, { round: true, lift: 0.03 });
      k.write("b", "JESKO", -0.46, 0.585, 0.05, "#e6e9ee", { gap: 0.24, lift: 0.044 });
      for (const s of [1, -1]) k.patch("b", [[s * 0.32, 0.435], [s * 0.47, 0.44], [s * 0.47, 0.47], [s * 0.32, 0.465]], TAIL, { glow: 0.8, side: 1, lift: 0.038 });
    }, { wall: "#26252e" });
    k.tube("b", MOUTH, 0.012, { c: PEARL, ...gloss }, { round: true });
    b.at(0, 0.585, -2.315, 0, () => {
      const oval = Array.from({ length: 20 }, (_, i) => {
        const a = i / 20 * Math.PI * 2, e2 = 0.62;
        return [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e2 * 0.165, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e2 * 0.066];
      });
      b.extrude(oval, 0.2, 0, 0, 0.09, { c: PIT2, ink: "none" });
      b.bar([...oval, oval[0], oval[1]].map(([x, y]) => [x, y, -0.01]), 0.021, { c: "#aab0ba", ink: "hull", ...gloss }, 7, 40);
      b.box(0.012, 0.1, 0.02, 0, -0.05, -6e-3, { c: "#8d929c", ink: "none" });
    });
    k.plateOn(0, 0.44, -2.325, 0.34, 0.085);
    k.dent("b", [[0.4, 0.735], [0.6, 0.775], [0.8, 0.855], [0.925, 0.85], [0.925, 0.79], [0.8, 0.745], [0.6, 0.722]], 0.022, "#3a1014", () => {
      k.tube("b", [[0.45, 0.745], [0.62, 0.778], [0.8, 0.836], [0.905, 0.834], [0.895, 0.8], [0.79, 0.762], [0.62, 0.738]], 85e-4, { c: TAIL, glow: 1, ink: "none" }, { round: true, lift: 0.01 });
    });
    k.ink("b", [[0, 0.722], [0.42, 0.722], [0.66, 0.7], [0.93, 0.745]], { round: true });
    rod(b, [[-0.66, 0.12, -2.22], [-0.54, 0.345, -2.32], [-0.3, 0.375, -2.36], [0.3, 0.375, -2.36], [0.54, 0.345, -2.32], [0.66, 0.12, -2.22]], 0.02, { c: CARBON2, ink: "hull", ...gloss });
    k.diffuser(0.62, [-0.52, -0.34, -0.16, 0.16, 0.34, 0.52], 0.05, 0.34, 0.1);
    for (const s of [1, -1]) rod(b, [[s * 0.655, 0.13, -2.235], [s * 0.625, 0.195, -2.265]], 0.024, { c: GREEN, ink: "hull" });
    const bow = (u) => {
      const a = Math.abs(u);
      return [1.065 + 0.165 * a ** 1.9, -2.13 + 0.1 * a * a];
    };
    b.loft(Array.from({ length: 15 }, (_, i) => {
      const u = i / 7 - 1, [y, z] = bow(u), x = u * 0.965, c = 0.165;
      return [[x, y - 0.016, z - c], [x, y - 0.01, z + c * 0.5], [x, y, z + c], [x, y + 0.02, z + c * 0.4], [x, y + 6e-3, z - c]];
    }), { c: PEARL, ink: "hull", ...gloss });
    b.loft(Array.from({ length: 11 }, (_, i) => {
      const u = (i / 5 - 1) * 0.9, [y, z] = bow(u), x = u * 0.965;
      return [[x, y + 0.038, z - 0.235], [x, y + 0.03, z - 0.14], [x, y + 0.044, z - 0.14], [x, y + 0.054, z - 0.235]];
    }), { c: CARBON2, ink: "hull", ...gloss });
    for (const s of [1, -1]) {
      b.at(s * 0.972, 1.225, -2.06, Math.PI / 2, () => b.extrude([[0.24, 0.075], [0.2, 0.145], [0.05, 0.15], [-0.26, -0.01], [-0.22, -0.085], [0.2, -0.085]].reverse(), 0.016, 0, 0, 0, { c: CARBON2, ink: "hull", ...gloss }), 0);
      b.bar([[s * 0.3, 1.02, -1.25], [s * 0.33, 1.12, -1.55], [s * 0.36, 1.165, -1.85], [s * 0.36, bow(0.36)[0] + 0.01, -2.05]], 0.02, { c: CARBON2, ink: "hull", ...gloss }, 6, 10);
    }
    k.mirror(0.86, 0.965, 0.8, PEARL);
  }
};

// src/world/cars/aventador.ts
var Y = "#f0b429";
var PIT3 = "#15141b";
var CARBON3 = "#2a2932";
var HEX = "#45434f";
var aventador = {
  id: "aventador",
  name: "Lamborghini Aventador",
  line: "V12  /  770 hp",
  seat: { x: 0.37, y: 0.3, z: 0.1 },
  back: 0.78,
  drive: { top: 41, push: 12.5, grip: 19.5, down: 6e-3, sharp: 9.5, brake: 24, slide: 0.3, gears: 7 },
  voice: VOICES.aventador,
  shape: {
    z0: -2.28,
    z1: 2.47,
    tuck: 0.9,
    w: [[-2.28, 0.9], [-2.05, 0.97], [-1.28, 1.015], [-0.6, 0.985], [0, 0.945], [0.6, 0.935], [1.42, 0.995], [1.85, 0.97], [2.1, 0.9], [2.3, 0.7], [2.42, 0.42], [2.47, 0.22]],
    mid: [[-2.28, 0.62], [-1.28, 0.6], [0, 0.46], [1.42, 0.5], [2.1, 0.44], [2.47, 0.36]],
    low: [[-2.28, 0.36], [-1.75, 0.18], [0, 0.13], [2, 0.11], [2.47, 0.13]],
    sx: [[-2.28, 0.78], [-1.28, 0.86], [-0.4, 0.83], [0.6, 0.8], [1.42, 0.83], [1.85, 0.79], [2.1, 0.7], [2.3, 0.5], [2.42, 0.28], [2.47, 0.14]],
    sy: [[-2.28, 0.865], [-1.9, 0.915], [-1.28, 0.955], [-0.6, 0.925], [0.2, 0.845], [0.9, 0.795], [1.42, 0.765], [1.85, 0.655], [2.1, 0.575], [2.3, 0.505], [2.42, 0.465], [2.47, 0.445]],
    top: [[-2.28, 0.875], [-1.28, 0.93], [0, 0.88], [1.15, 0.735], [1.42, 0.675], [1.85, 0.585], [2.1, 0.535], [2.3, 0.49], [2.47, 0.45]],
    square: [[-2.28, 1.5], [0, 1.45], [2.47, 1.6]],
    front: { z: 1.42, r: 0.345, w: 0.27, x: 0.865, gap: 0.03 },
    rear: { z: -1.28, r: 0.365, w: 0.36, x: 0.845, gap: 0.03 },
    house: {
      a: 1.5,
      c: -2,
      w: [[-2, 0.46], [-1.2, 0.58], [-0.6, 0.71], [0, 0.77], [0.6, 0.76], [1.1, 0.68], [1.34, 0.54], [1.5, 0.3]],
      h: [[-2, 0.905], [-1.2, 1.005], [-0.5, 1.105], [-0.05, 1.138], [0.24, 1.12], [1.5, 0.675]],
      rail: [[-1.9, 0.44, 0.905], [-1.2, 0.5, 0.975], [-0.5, 0.565, 1.045], [0, 0.585, 1.075], [0.35, 0.62, 1.025], [1.22, 0.64, 0.745]],
      win: [[[-0.5, 0.5, 0.62], [-0.42, 0.3, 0.76], [-0.05, 0.08, 0.89], [0.4, 0.06, 0.89], [1.06, 0.05, 0.12]]],
      screen: [0.2, 1.47],
      rear: [-1.72, -0.62],
      post: 0.055,
      crown: 5
    }
  },
  paint: { body: Y, seat: "#35323c", dash: "#2f2c36", rim: "#4b4954" },
  wheels: wheels("#55535f", { spokes: 5, size: 0.8, dish: 0.055, hub: "#c9a227", side: "#1c1b23", ring: "#3b3a44", arms: [[[0.14, -8, 0.06], [0.5, -14, 0.046], [0.99, -21, 0.06]], [[0.14, 8, 0.06], [0.5, 14, 0.046], [0.99, 21, 0.06]], [[0.62, -17, 0.03], [0.8, 0, 0.026], [0.62, 17, 0.03]]] }),
  draw(k) {
    const { b } = k;
    k.dent("n", [[0, 0.262], [0.36, 0.28], [0.47, 0.145], [0.44, 0.125], [0, 0.125]], 0.12, PIT3, () => {
      k.net("n", [0.04, 0.36, 0.155, 0.245], 5, 2, HEX);
    }, { wall: CARBON3 });
    k.dent("n", [[0.545, 0.165], [0.455, 0.29], [0.56, 0.345], [0.87, 0.425], [0.94, 0.345], [0.905, 0.165]], 0.12, PIT3, () => {
      k.net("n", [0.56, 0.9, 0.195, 0.33], 6, 3, HEX);
      k.tube("n", [[0.52, 0.3], [0.9, 0.39]], 0.01, { c: CARBON3, ink: "thin" });
    }, { wall: CARBON3 });
    k.lip("n", 0.075, 0.022, 0.018, 0.88, 0.42, BLACK);
    k.ink("n", [[0, 0.415], [0.3, 0.44], [0.44, 0.5]], {});
    k.ink("n", [[0.455, 0.29], [0.4, 0.4], [0.44, 0.5]], {});
    b.at(0, 0.452, 2.455, 0, () => {
      b.extrude([[0, -0.04], [0.032, 2e-3], [0.026, 0.03], [0, 0.036], [-0.026, 0.03], [-0.032, 2e-3]], 0.012, 0, 0, 0, { c: "#d8b04a", ink: "hull" });
      b.extrude([[0, -0.028], [0.022, 2e-3], [0.018, 0.022], [-0.018, 0.022], [-0.022, 2e-3]], 6e-3, 0, 0, 7e-3, { c: BLACK, ink: "none" });
    }, -0.85);
    k.dent("t", [[0.465, 2.155], [0.6, 2.175], [0.74, 2.05], [0.855, 1.8], [0.8, 1.77], [0.56, 1.93]], 0.03, "#23222b", () => {
      const L = { c: "#fff6df", glow: 1, ink: "none" }, at = { lift: 8e-3 };
      k.tube("t", [[0.545, 2.12], [0.625, 2], [0.7, 1.895]], 0.0125, L, at);
      k.tube("t", [[0.625, 2], [0.7, 2.045]], 0.0125, L, at);
      k.tube("t", [[0.7, 1.895], [0.79, 1.835]], 0.0125, L, at);
      for (const [x, z] of [[0.535, 2.005], [0.765, 1.955]]) {
        const p = k.on("t", x, z);
        for (const s of [1, -1]) b.ball(0.036, 0.014, 0.036, s * x, p[1] - 0.02, p[2], { c: "#aebccb", ink: "thin", glow: 0.15 }, 0, 8);
      }
    });
    k.ink("t", [[0, 2.44], [0.16, 2.2], [0.465, 2.155]], {});
    k.ink("t", [[0.2, 2.19], [0.36, 1.7], [0.44, 1.4]], {});
    k.ink("t", [[0.855, 1.8], [0.8, 1.45], [0.74, 1.18]], {});
    k.dent("t", [[0.6, 1.245], [0.755, 1.2], [0.735, 1.135], [0.62, 1.175]], 0.02, PIT3);
    k.dent("s", [[-0.19, 0.3], [-0.345, 0.33], [-0.56, 0.56], [-0.755, 0.835], [-0.56, 0.815], [-0.4, 0.62]], 0.1, PIT3, () => {
      k.tube("s", [[-0.66, 0.8], [-0.3, 0.33]], 0.01, { c: HEX, ink: "none" });
      k.tube("s", [[-0.57, 0.78], [-0.25, 0.33]], 8e-3, { c: HEX, ink: "none" });
    }, { wall: "#3a2f22" });
    k.ink("s", [[-0.56, 0.815], [0.2, 0.745], [1.02, 0.7]], {});
    k.ink("s", [[-0.19, 0.3], [0.35, 0.285], [0.88, 0.4], [1.04, 0.52]], {});
    k.ink("s", [[0.9, 0.76], [0.9, 0.5], [0.78, 0.22], [-0.1, 0.205], [-0.345, 0.33]], {});
    k.ink("s", [[-0.16, 0.865], [-0.2, 0.78], [-0.42, 0.6]], {});
    k.patch("s", [[1, 0.09], [1, 0.15], [-0.8, 0.165], [-0.86, 0.3], [-0.9, 0.1]], BLACK, { line: false, lift: 6e-3 });
    k.dent("s", [[-0.84, 0.25], [-0.68, 0.215], [-0.52, 0.215], [-0.6, 0.3], [-0.78, 0.38]], 0.03, PIT3);
    k.ink("s", [[-0.755, 0.835], [-1.5, 0.825], [-2.26, 0.745]], {});
    k.patch("s", [[2.16, 0.44], [2, 0.47], [1.985, 0.49], [2.15, 0.462]], "#ffb347", { glow: 0.4 });
    k.dent("cs", [[-0.58, 0.955], [-0.6, 1.02], [-1.1, 0.965], [-1.3, 0.92]], 0.03, PIT3, () => {
      for (let i = 0; i < 3; i++) k.tube("cs", [[-0.66 - i * 0.16, 1 - i * 0.014], [-0.7 - i * 0.16, 0.93]], 0.01, { c: HEX, ink: "none" });
    });
    for (let i = 0; i < 5; i++) {
      const z = -0.8 - i * 0.195, w = 0.44 - i * 0.016, y = k.cab(z, 1)[1];
      b.loft([[-1, 0], [0, 0.012], [1, 0]].map(([u, h]) => [[u * w, y + 4e-3 + h, z - 0.085], [u * w, y - 6e-3 + h, z + 0.055], [u * w, y + 0.01 + h, z + 0.055], [u * w, y + 0.02 + h, z - 0.085]]), { c: CARBON3, ink: "hull", ...gloss });
    }
    k.ink("ct", [[0.5, -1.95], [0.56, -1.2], [0.6, -0.5]], {});
    k.dent("b", [[0.42, 0.765], [0.56, 0.812], [0.905, 0.815], [0.935, 0.74], [0.89, 0.675], [0.62, 0.69]], 0.03, "#2a1d22", () => {
      const L = { c: TAIL, glow: 1, ink: "none" }, at = { lift: 8e-3 };
      for (const o of [0, 0.125, 0.25]) {
        const x = 0.545 + o;
        k.tube("b", [[x, 0.745], [x + 0.055, 0.745]], 0.0125, L, at);
        k.tube("b", [[x + 0.115, 0.792], [x + 0.055, 0.745], [x + 0.115, 0.7]], 0.0125, L, at);
      }
    });
    k.dent("b", [[0.395, 0.635], [0.45, 0.655], [0.88, 0.635], [0.925, 0.59], [0.905, 0.47], [0.33, 0.47], [0.32, 0.5]], 0.1, PIT3, () => {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 11; j++) {
        const x = 0.36 + j * 0.052 + i % 2 * 0.026, y = 0.492 + i * 0.033;
        if (x < 0.89 && (x > 0.4 || y < 0.6)) k.tube("b", [[x, y], [x + 0.026, y + 0.014], [x + 0.026, y + 0.033]], 36e-4, { c: HEX, ink: "none" }, { lift: 0.01 });
      }
    }, { wall: CARBON3 });
    k.write("b", "LAMBORGHINI", 0, 0.775, 0.032, "#dfe3e8", { gap: 0.34, lift: 8e-3 });
    k.plateOn(0, 0.6, -2.298, 0.42, 0.105);
    k.ink("b", [[0, 0.838], [0.43, 0.838], [0.6, 0.86]], {});
    k.ink("b", [[0, 0.44], [0.3, 0.44], [0.95, 0.485]], {});
    k.dent("b", [[0, 0.375], [0.33, 0.375], [0.56, 0.3], [0.9, 0.285], [0.9, 0.2], [0, 0.2]], 0.1, PIT3, () => {
      k.net("b", [0.26, 0.52, 0.22, 0.33], 7, 3, HEX);
    }, { wall: CARBON3 });
    rod(b, [[-0.82, 0.28, -2.24], [-0.56, 0.3, -2.3], [-0.33, 0.378, -2.315], [0.33, 0.378, -2.315], [0.56, 0.3, -2.3], [0.82, 0.28, -2.24]], 0.016, { c: CARBON3, ink: "hull", ...gloss });
    k.diffuser(0.8, [-0.66, -0.48, 0.48, 0.66], 0.02, 0.24, 0.09);
    {
      const six = [[-0.205, 0.29], [-0.155, 0.35], [0.155, 0.35], [0.205, 0.29], [0.16, 0.228], [-0.16, 0.228]];
      plaque(b, -2.235, six, 0.14, { c: PIT3, ink: "none" });
      rod(b, [...six, six[0]].map(([x, y]) => [x, y, -2.318]), 0.0125, { c: "#dfe3e8", ink: "hull", ...gloss });
      b.box(0.014, 0.11, 0.02, 0, 0.235, -2.305, { c: "#6d6a78", ink: "none" });
    }
    k.mirror(1, 0.865, 0.78, Y);
  }
};

// src/world/cars/f40.ts
var R = "#d8301f";
var PIT4 = "#16151c";
var f40 = {
  id: "f40",
  name: "Ferrari F40",
  line: "Twin-turbo V8  /  478 hp",
  seat: { x: 0.36, y: 0.3, z: 0.04 },
  back: 0.74,
  drive: { top: 39, push: 11.5, grip: 17, down: 5e-3, sharp: 8.5, brake: 21, slide: 0.55, gears: 5 },
  voice: VOICES.f40,
  shape: {
    z0: -2.08,
    z1: 2.25,
    tuck: 0.97,
    w: [[-2.08, 0.965], [-1.22, 0.985], [-0.5, 0.955], [0.4, 0.915], [1.24, 0.95], [1.85, 0.925], [2.08, 0.87], [2.2, 0.76], [2.25, 0.62]],
    mid: [[-2.08, 0.55], [-1.22, 0.55], [0, 0.47], [1.24, 0.48], [2.25, 0.36]],
    low: [[-2.08, 0.24], [-1.6, 0.17], [0, 0.13], [1.9, 0.13], [2.25, 0.14]],
    sx: [[-2.08, 0.87], [-1.22, 0.87], [-0.5, 0.82], [0.4, 0.79], [1.24, 0.82], [1.85, 0.8], [2.08, 0.74], [2.2, 0.64], [2.25, 0.52]],
    sy: [[-2.08, 0.875], [-1.6, 0.905], [-1.22, 0.905], [-0.6, 0.875], [0, 0.825], [0.8, 0.795], [1.24, 0.775], [1.6, 0.69], [1.95, 0.585], [2.15, 0.515], [2.25, 0.475]],
    top: [[-2.08, 0.875], [-1.22, 0.9], [0, 0.85], [1.05, 0.755], [1.24, 0.715], [1.6, 0.635], [1.95, 0.56], [2.25, 0.485]],
    square: [[-2.08, 3.6], [0, 2.8], [2.25, 2.6]],
    front: { z: 1.24, r: 0.325, w: 0.25, x: 0.815, gap: 0.032 },
    rear: { z: -1.22, r: 0.345, w: 0.34, x: 0.805, gap: 0.032 },
    house: {
      a: 1.24,
      c: -1.9,
      w: [[-1.9, 0.62], [-1.1, 0.69], [-0.3, 0.745], [0.4, 0.74], [0.85, 0.69], [1.08, 0.58], [1.24, 0.38]],
      h: [[-1.9, 0.89], [-1, 1.015], [-0.36, 1.115], [-0.05, 1.13], [0.2, 1.11], [1.24, 0.745]],
      rail: [[-1.82, 0.58, 0.895], [-0.85, 0.59, 1], [-0.38, 0.595, 1.068], [0, 0.6, 1.08], [0.22, 0.615, 1.05], [1, 0.655, 0.8]],
      win: [[[-0.26, 0.07, 0.86], [0.2, 0.05, 0.88], [0.45, 0.05, 0.84], [0.9, 0.05, 0.12]], [[-0.98, 0.2, 0.28], [-0.7, 0.1, 0.66], [-0.35, 0.07, 0.85]]],
      screen: [0.22, 1.22],
      rear: [-1.74, -0.46],
      post: 0.085,
      crown: 4
    }
  },
  paint: { body: R, seat: "#c2352b", dash: "#4a4650", rim: "#d8d4c8" },
  wheels: wheels("#dcd8cd", { spokes: 5, size: 0.78, dish: 0.075, hub: "#55525f", side: "#8d8a80", ring: "#f1eee6", arms: [[[0.1, 0, 0.17], [0.34, 0, 0.155], [0.62, 0, 0.105], [0.9, 0, 0.06], [0.99, 0, 0.055]]] }),
  draw(k) {
    const { b } = k;
    k.tube("s", [[2.2, 0.415], [1.6, 0.415]], 95e-4, { c: BLACK, ink: "none" }, { lift: -2e-3 });
    k.tube("s", [[0.88, 0.415], [-0.85, 0.425]], 95e-4, { c: BLACK, ink: "none" }, { lift: -2e-3 });
    k.tube("s", [[-1.6, 0.44], [-2.06, 0.445]], 95e-4, { c: BLACK, ink: "none" }, { lift: -2e-3 });
    k.tube("n", [[0, 0.412], [0.5, 0.412], [0.88, 0.415]], 95e-4, { c: BLACK, ink: "none" }, { lift: -2e-3 });
    k.dent("s", [[0.885, 0.67], [0.815, 0.69], [0.795, 0.6], [0.8, 0.44], [0.87, 0.44]], 0.05, PIT4, () => {
      for (let i = 0; i < 5; i++) k.tube("s", [[0.87, 0.47 + i * 0.042], [0.81, 0.48 + i * 0.042]], 75e-4, { c: R, ink: "none" });
    });
    k.dent("s", [[0.87, 0.385], [0.805, 0.385], [0.805, 0.215], [0.885, 0.215]], 0.05, PIT4);
    k.dent("s", [[-0.1, 0.745], [-0.44, 0.775], [-0.545, 0.765], [-0.5, 0.69], [-0.38, 0.64]], 0.07, "#3a1512", null, { wall: "#9c2016" });
    k.dent("s", [[-0.27, 0.36], [-0.66, 0.385], [-0.735, 0.375], [-0.7, 0.26], [-0.52, 0.25]], 0.07, "#3a1512", null, { wall: "#9c2016" });
    k.ink("s", [[0.79, 0.79], [0.765, 0.5], [0.745, 0.175], [-0.3, 0.175], [-0.315, 0.4], [-0.3, 0.85]], {});
    k.ink("s", [[-0.62, 0.86], [-0.8, 0.6], [-0.84, 0.43]], {});
    k.handle(-0.16, 0.805, DARK);
    for (let i = 0; i < 4; i++) k.dent("s", [[-1.7 - i * 0.07, 0.715], [-1.735 - i * 0.07, 0.715], [-1.725 - i * 0.07, 0.505], [-1.69 - i * 0.07, 0.505]], 0.03, PIT4, null, { wall: "#7d1a12" });
    for (const s of [1, -1]) {
      const p = k.on("s", 1.02, 0.7);
      b.at(s * (p[0] + 6e-3), 0.7, 1.02, s * Math.PI / 2, () => {
        b.extrude([[0, -0.045], [0.03, -0.012], [0.03, 0.038], [-0.03, 0.038], [-0.03, -0.012]], 8e-3, 0, 0, 0, { c: "#f2c53d", ink: "hull" });
        b.box(0.018, 0.044, 6e-3, 0, -0.02, 6e-3, { c: BLACK, ink: "none" });
      });
    }
    k.dent("t", [[0.505, 2.11], [0.735, 2.055], [0.795, 1.85], [0.525, 1.87]], 0.035, "#2b2a33", () => {
      for (const [x, z, c] of [[0.58, 1.985, "#cfd8de"], [0.685, 1.955, "#e8896a"]]) {
        const p = k.on("t", x, z);
        for (const s of [1, -1]) {
          b.rbox(0.085, 0.02, 0.11, s * x, p[1] - 0.05, z, 9e-3, { c, ink: "thin", glow: 0.25 });
          b.ball(0.026, 0.012, 0.03, s * x, p[1] - 0.026, z, { c: LAMP, glow: 0.7, ink: "none" }, 0, 6);
        }
      }
    });
    k.ink("t", [[0.44, 1.8], [0.8, 1.77], [0.775, 1.4], [0.45, 1.43], [0.44, 1.8]], {});
    k.ink("t", [[0.4, 2.2], [0.385, 1.5], [0.56, 1.08]], {});
    k.dent("t", [[0.265, 1.345], [0.37, 1.19], [0.235, 1.19]], 0.035, PIT4, null, { wall: "#9c2016" });
    k.dent("n", [[0, 0.29], [0.42, 0.296], [0.52, 0.345], [0.5, 0.215], [0.44, 0.188], [0, 0.18]], 0.1, PIT4, () => k.net("n", [0.02, 0.44, 0.205, 0.275], 8, 2, "#3a3944"), { wall: "#5c150f" });
    k.dent("n", [[0.6, 0.345], [0.8, 0.35], [0.82, 0.25], [0.69, 0.225], [0.6, 0.24]], 0.09, PIT4, null, { wall: "#5c150f" });
    k.lip("n", 0.105, 0.03, 0.055, 0.8, 0.3, BLACK);
    b.box(0.045, 0.06, 0.01, 0, 0.42, 2.262, { c: "#f2c53d", ink: "thin" });
    b.box(0.014, 0.034, 6e-3, 0, 0.434, 2.268, { c: BLACK, ink: "none" });
    k.patch("ct", [[0, -0.58], [0.515, -0.58], [0.54, -1.7], [0, -1.7]], "#9fa8b5", { ...gloss, lift: 6e-3 });
    for (let i = 0; i < 6; i++) {
      const z = -0.74 - i * 0.165;
      k.dent("ct", [[0.055, z], [0.44, z - 0.012], [0.445, z - 0.07], [0.055, z - 0.058]], 0.03, PIT4, null, { wall: "#6b7380" });
    }
    k.tube("ct", [[0, -0.58], [0, -1.7]], 0.012, { c: "#c9d0d8", ink: "thin" });
    k.dent("b", [[0, 0.8], [0.84, 0.8], [0.885, 0.77], [0.89, 0.515], [0.85, 0.48], [0, 0.48]], 0.045, PIT4, () => k.net("b", [0.02, 0.44, 0.505, 0.78], 13, 9, MESH, 6e-3), { wall: "#7d1a12" });
    for (const s of [1, -1]) for (const [x, c, d] of [[0.54, TAIL, "#ff9a86"], [0.755, "#ff7a35", "#fff0d8"]]) {
      disc(b, s * x, 0.64, -2.035, -1, 0.106, "#2b2a33", {}, 0.012);
      disc(b, s * x, 0.64, -2.052, -1, 0.092, c, { glow: 0.6 }, 0.03);
      disc(b, s * x, 0.64, -2.088, -1, 0.036, d, { glow: 0.5, ink: "none" }, 8e-3);
    }
    k.plateOn(0, 0.61, -2.075, 0.46, 0.115);
    k.write("b", "FERRARI", 0, 0.838, 0.032, STEEL, { gap: 0.4, lift: 8e-3 });
    k.tube("b", [[0, 0.445], [0.93, 0.445]], 95e-4, { c: BLACK, ink: "none" }, { lift: -2e-3 });
    k.dent("b", [[0, 0.345], [0.12, 0.345], [0.165, 0.3], [0.165, 0.265], [0.12, 0.222], [0, 0.222]], 0.1, PIT4);
    k.pipes([-0.092, 0, 0.092], 0.284, -2.05, 0.043, "#a9afba");
    k.dent("b", [[0.665, 0.395], [0.8, 0.395], [0.8, 0.325], [0.665, 0.325]], 0.015, "#a81d16", () => k.tube("b", [[0.68, 0.36], [0.785, 0.36]], 0.01, { c: TAIL, glow: 0.6, ink: "none" }));
    k.patch("b", [[0.3, 0.2], [0.4, 0.29], [0.7, 0.29], [0.84, 0.2]], DARK, { line: false });
    for (const s of [1, -1]) profile(b, s * 0.905, [[-1.4, 0.88], [-1.62, 0.96], [-1.735, 1.115], [-2.1, 1.125], [-2.085, 0.86]], 0.055, { c: R, ink: "hull", ...gloss });
    b.at(0, 1.118, -1.915, 0, () => b.rbox(1.86, 0.036, 0.36, 0, -0.018, 0, 0.016, { c: R, ink: "hull", bottom: true, ...gloss }), -0.02);
    for (let i = 0; i < 3; i++) k.ink("t", [[0.3, -1.96 - i * 0.035], [0.72, -1.945 - i * 0.035]], {});
    k.mirror(0.82, 0.9, 0.8, R);
  }
};

// src/world/cars/p1.ts
var O = "#f0801f";
var COAL = "#24232c";
var PIT5 = "#141319";
var HEX2 = "#3d3b47";
var p1 = {
  id: "p1",
  name: "McLaren P1",
  line: "Hybrid V8  /  916 hp",
  seat: { x: 0.35, y: 0.31, z: 0.06 },
  back: 0.72,
  drive: { top: 42, push: 13, grip: 20.5, down: 9e-3, sharp: 10, brake: 26, slide: 0.2, gears: 7 },
  voice: VOICES.p1,
  shape: {
    z0: -2.21,
    z1: 2.33,
    tuck: 0.88,
    w: [[-2.21, 0.74], [-2.1, 0.85], [-1.8, 0.945], [-1.27, 0.985], [-0.6, 0.915], [0.1, 0.86], [0.8, 0.89], [1.38, 0.975], [1.75, 0.945], [2.02, 0.84], [2.2, 0.64], [2.29, 0.42], [2.33, 0.24]],
    mid: [[-2.21, 0.66], [-1.27, 0.66], [0, 0.48], [1.38, 0.56], [2.33, 0.34]],
    low: [[-2.21, 0.34], [-1.75, 0.19], [0, 0.12], [1.9, 0.12], [2.33, 0.16]],
    sx: [[-2.21, 0.6], [-1.9, 0.7], [-1.27, 0.78], [-0.6, 0.745], [0.1, 0.72], [0.8, 0.71], [1.38, 0.73], [1.75, 0.67], [2.02, 0.56], [2.2, 0.4], [2.29, 0.24], [2.33, 0.12]],
    sy: [[-2.21, 0.9], [-2, 0.965], [-1.7, 1.005], [-1.27, 1], [-0.5, 0.905], [0.2, 0.825], [0.9, 0.815], [1.38, 0.825], [1.75, 0.745], [2.02, 0.625], [2.2, 0.525], [2.29, 0.47], [2.33, 0.44]],
    top: [[-2.21, 0.8], [-1.9, 0.85], [-1.27, 0.905], [0, 0.87], [1.2, 0.745], [1.38, 0.695], [1.75, 0.625], [2.02, 0.565], [2.2, 0.51], [2.33, 0.455]],
    square: [[-2.21, 2.1], [2.33, 2]],
    cave: [[-1, 0.01], [-0.4, 0.09], [0.3, 0.09], [1, 0.02]],
    front: { z: 1.38, r: 0.34, w: 0.26, x: 0.85, gap: 0.032 },
    rear: { z: -1.27, r: 0.36, w: 0.34, x: 0.82, gap: 0.032 },
    house: {
      a: 1.36,
      c: -1.92,
      w: [[-1.92, 0.15], [-1.3, 0.36], [-0.6, 0.6], [0, 0.7], [0.5, 0.7], [0.9, 0.62], [1.16, 0.46], [1.36, 0.22]],
      h: [[-1.92, 0.88], [-1.3, 1], [-0.7, 1.115], [-0.25, 1.178], [0.02, 1.186], [0.26, 1.162], [0.8, 0.975], [1.36, 0.735]],
      rail: [[-1.7, 0.16, 0.9], [-1, 0.33, 1.03], [-0.4, 0.49, 1.115], [-0.05, 0.54, 1.128], [0.2, 0.565, 1.1], [0.55, 0.61, 0.985], [1.04, 0.55, 0.815]],
      win: [[[-0.9, 0.5, 0.58], [-0.66, 0.28, 0.82], [-0.1, 0.06, 0.91], [0.45, 0.04, 0.91], [0.98, 0.04, 0.12]]],
      screen: [0.22, 1.34],
      post: 0.045,
      crown: 2.3
    }
  },
  paint: { body: O, roof: COAL, post: BLACK, seat: "#2f2c36", dash: "#34313b", rim: "#4b4954" },
  wheels: wheels("#6b6975", { spokes: 5, size: 0.8, dish: 0.055, hub: "#3b3a44", side: "#1e1d25", ring: "#3b3a44", arms: [[[0.14, -6, 0.05], [0.99, -12, 0.034]], [[0.14, 6, 0.05], [0.99, 12, 0.034]], [[0.14, 30, 0.05], [0.99, 24, 0.034]], [[0.14, 42, 0.05], [0.99, 48, 0.034]]] }),
  draw(k) {
    const { b } = k;
    k.patch("s", [[-0.64, 0.8], [-0.575, 0.59], [-0.42, 0.37], [-0.16, 0.225], [0.2, 0.18], [0.7, 0.175], [0.815, 0.3], [0.9, 0.415], [1.01, 0.435], [0.8, 0.58], [0.47, 0.68], [0, 0.745]], COAL, { ...gloss, lift: 8e-3 });
    k.dent("s", [[-0.25, 0.7], [-0.6, 0.765], [-0.555, 0.6], [-0.4, 0.385], [-0.25, 0.44]], 0.08, PIT5, () => k.tube("s", [[-0.4, 0.72], [-0.34, 0.42]], 0.01, { c: HEX2, ink: "none" }));
    k.ink("s", [[0.72, 0.6], [0.2, 0.42], [-0.2, 0.3]], { round: true, lift: 0.014 });
    k.ink("s", [[0.86, 0.44], [0.5, 0.64], [-0.2, 0.715]], { round: true, lift: 0.014 });
    k.ink("s", [[-0.3, 0.88], [-0.36, 0.735]], {});
    k.ink("s", [[0.9, 0.79], [0.84, 0.56]], {});
    k.patch("s", [[1.01, 0.1], [1.01, 0.165], [-0.5, 0.165], [-0.88, 0.215], [-0.88, 0.1]], BLACK, { line: false, lift: 6e-3 });
    for (const s of [1, -1]) b.loft([[1, 0.88], [0.2, 0.9], [-0.6, 0.93], [-0.9, 0.96]].map(([z, x]) => [[s * (x - 0.12), 0.085, z], [s * x, 0.085, z], [s * x, 0.11, z], [s * (x - 0.12), 0.12, z]]), { c: BLACK, ink: "hull" });
    k.dent("s", [[1.8, 0.56], [1.865, 0.6], [1.96, 0.47], [1.96, 0.25], [1.87, 0.2], [1.8, 0.36]], 0.05, PIT5, null, { wall: COAL });
    k.dent("n", [[0, 0.4], [0.25, 0.405], [0.42, 0.425], [0.6, 0.48], [0.735, 0.535], [0.7, 0.42], [0.61, 0.29], [0.56, 0.185], [0.5, 0.16], [0, 0.16]], 0.07, PIT5, () => {
      k.net("n", [0.05, 0.62, 0.3, 0.385], 9, 2, HEX2);
      k.patch("n", [[0, 0.29], [0.46, 0.3], [0.56, 0.25], [0.5, 0.17], [0, 0.17]], COAL, { ...gloss, lift: 0.03 });
      k.tube("n", [[0, 0.295], [0.46, 0.305], [0.64, 0.41]], 9e-3, { c: "#55525f", ink: "none" }, { lift: 0.034 });
    }, { wall: COAL });
    k.dent("n", [[0.765, 0.52], [0.85, 0.58], [0.905, 0.48], [0.9, 0.25], [0.82, 0.165], [0.745, 0.165], [0.8, 0.3]], 0.06, PIT5, null, { wall: COAL });
    k.lip("n", 0.08, 0.028, 0.045, 0.92, 0.5, COAL);
    for (const s of [1, -1]) {
      b.at(s * 0.03, 0.485, 2.318, 0, () => b.extrude(s > 0 ? [[-0.052, -0.012], [2e-3, 0.018], [0.03, 0.01], [0.022, -6e-3], [-0.018, -4e-3]] : [], 6e-3, 0, 0, 0, { c: DARK, ink: "none" }), -0.9);
    }
    k.dent("t", [[0.43, 2.13], [0.56, 2.085], [0.7, 1.975], [0.835, 1.77], [0.855, 1.64], [0.8, 1.6], [0.69, 1.69], [0.56, 1.88]], 0.03, "#25242c", () => {
      k.tube("t", [[0.47, 2.09], [0.59, 2.03], [0.71, 1.92], [0.815, 1.74], [0.825, 1.66]], 0.0135, { c: "#fff6df", glow: 1, ink: "none" }, { round: true, lift: 8e-3 });
      {
        const p = k.on("t", 0.69, 1.82);
        for (const s of [1, -1]) b.ball(0.05, 0.022, 0.05, s * 0.69, p[1] - 0.018, p[2], { c: "#b9cbd6", ink: "thin", glow: 0.2 }, 0, 8);
      }
    });
    k.dent("t", [[0.085, 1.7], [0.17, 1.745], [0.235, 1.69], [0.255, 1.53], [0.18, 1.48], [0.11, 1.56]], 0.035, "#b35510", null, { wall: "#c96615", line: false });
    k.ink("t", [[0.17, 2.27], [0.26, 1.95], [0.36, 1.6], [0.46, 1.24]], { round: true });
    k.ink("t", [[0.4, 2.15], [0.34, 2.02], [0.36, 1.6]], { round: true });
    k.patch("ct", [[0.535, 0.2], [0.585, 0.2], [0.56, -0.1], [0.52, -0.42], [0.42, -0.95], [0.29, -1.5], [0.17, -1.86], [0.105, -1.88], [0.215, -1.5], [0.335, -0.95], [0.445, -0.42], [0.49, -0.1]], O, { ...gloss, lift: 6e-3 });
    k.dent("ct", [[0, -0.66], [0.24, -0.72], [0.17, -1.3], [0.08, -1.66], [0, -1.7]], 0.05, PIT5, () => {
      for (let i = 0; i < 4; i++) k.tube("ct", [[0, -0.86 - i * 0.17], [0.19 - i * 0.028, -0.86 - i * 0.17]], 0.012, { c: HEX2 });
    });
    {
      const y = k.cab(-0.16, 1)[1];
      b.loft([[0.06, 0.105, 0.012], [-0.02, 0.125, 0.062], [-0.16, 0.12, 0.07], [-0.36, 0.085, 0.04], [-0.58, 0.045, 0.01]].map(([z, w, h]) => {
        const yy = k.cab(z, 1)[1];
        return [[-w, yy - 0.03, z], [w, yy - 0.03, z], [w * 0.72, yy + h, z], [-w * 0.72, yy + h, z]];
      }), { c: COAL, ink: "hull", ...gloss });
      b.box(0.15, 0.034, 0.012, 0, y + 0.012, 0.026, { c: PIT5, ink: "none" });
    }
    k.ink("t", [[0.3, -1.3], [0.36, -1.75], [0.5, -2.15]], { round: true });
    k.dent("b", [[0, 0.77], [0.3, 0.772], [0.46, 0.8], [0.6, 0.885], [0.72, 0.93], [0.835, 0.89], [0.89, 0.76], [0.875, 0.6], [0.82, 0.46], [0, 0.46]], 0.1, PIT5, () => {
      k.net("b", [0.26, 0.8, 0.5, 0.74], 15, 8, HEX2, 6e-3);
      k.net("b", [0.6, 0.8, 0.76, 0.87], 5, 4, HEX2, 6e-3);
    }, { wall: "#7a3c0c" });
    k.tube("b", [[0.36, 0.782], [0.48, 0.808], [0.61, 0.89], [0.72, 0.93], [0.835, 0.888], [0.888, 0.76], [0.872, 0.6], [0.826, 0.48]], 0.0115, { c: TAIL, glow: 1, ink: "none" }, { round: true, lift: 4e-3 });
    {
      const frame2 = [[-0.155, 0.595], [0.155, 0.595], [0.215, 0.735], [-0.215, 0.735]];
      plaque(b, -2.225, frame2, 0.1, { c: PIT5, ink: "none" });
      rod(b, [...frame2, frame2[0]].map(([x, y]) => [x, y, -2.285]), 0.0155, { c: "#cfc6ba", ink: "hull", ...gloss });
    }
    b.loft([[-1, -2.1], [-0.82, -2.25], [-0.45, -2.3], [0.45, -2.3], [0.82, -2.25], [1, -2.1]].map(([u, z]) => {
      const x = u * 0.88;
      return [[x, 0.345, z + 0.16], [x, 0.345, z + 0.02], [x, 0.4, z - 5e-3], [x, 0.52, z], [x, 0.52, z + 0.16]];
    }), { c: COAL, ink: "hull", ...gloss });
    k.plateOn(0, 0.435, -2.318, 0.42, 0.1);
    for (const s of [1, -1]) {
      rod(b, [[s * 0.46, 0.47, -2.312], [s * 0.7, 0.48, -2.282], [s * 0.755, 0.38, -2.258]], 85e-4, { c: TAIL, glow: 0.9, ink: "none" });
      profile(b, s * 0.34, [[-1.95, 0.1], [-2.3, 0.1], [-2.36, 0.22], [-2.28, 0.36], [-1.95, 0.36]], 0.024, { c: BLACK, ink: "hull" });
      profile(b, s * 0.62, [[-1.95, 0.1], [-2.26, 0.1], [-2.32, 0.22], [-2.24, 0.36], [-1.95, 0.36]], 0.024, { c: BLACK, ink: "hull" });
      rod(b, [[s * 0.34, 0.335, -2.33], [s * 0.62, 0.335, -2.3]], 0.016, { c: COAL, ink: "hull" });
    }
    k.diffuser(0.8, [-0.76, -0.48, -0.18, 0.18, 0.48, 0.76], 0, 0.3, 0.1);
    b.loft(Array.from({ length: 15 }, (_, i) => {
      const u = i / 7 - 1, a = Math.abs(u), x = u * 0.8, y = 1.135 + 0.03 * (1 - a * a) - 0.06 * a ** 6, c = 0.175 * (1 - 0.28 * a ** 4), z = -2.04 + 0.03 * a;
      return [[x, y - 6e-3, z - c], [x, y - 0.022, z + c * 0.4], [x, y - 0.01, z + c], [x, y + 0.016, z + c * 0.5], [x, y + 0.018, z - c]];
    }), { c: O, ink: "hull", ...gloss });
    for (const s of [1, -1]) {
      b.bar([[s * 0.42, 0.84, -1.9], [s * 0.42, 1, -1.97]], 0.028, { c: "#5f5d69", ink: "hull" }, 8);
      b.bar([[s * 0.42, 0.98, -1.96], [s * 0.42, 1.13, -2.02]], 0.017, { c: "#d6dade", ink: "hull" }, 8);
    }
    k.mirror(0.9, 0.905, 0.76, COAL);
  }
};

// src/world/cars/gt3.ts
var G = "#5fb338";
var PIT6 = "#16151c";
var CARBON4 = "#2b2a34";
var gt3 = {
  id: "911",
  name: "Porsche 911 GT3",
  line: "Flat six  /  510 hp",
  seat: { x: 0.35, y: 0.36, z: -0.08 },
  back: 0.62,
  drive: { top: 38, push: 11, grip: 20, down: 8e-3, sharp: 10, brake: 25, slide: 0.35, gears: 7 },
  voice: VOICES["911"],
  shape: {
    z0: -2.3,
    z1: 2.25,
    tuck: 0.95,
    w: [[-2.3, 0.62], [-2.22, 0.77], [-2.05, 0.87], [-1.7, 0.925], [-1.22, 0.945], [-0.7, 0.905], [-0.2, 0.87], [0.6, 0.865], [1.24, 0.915], [1.7, 0.88], [1.98, 0.785], [2.14, 0.62], [2.21, 0.44], [2.25, 0.26]],
    mid: [[-2.3, 0.58], [-1.22, 0.62], [0, 0.56], [1.24, 0.58], [2.25, 0.42]],
    low: [[-2.3, 0.3], [-1.8, 0.2], [0, 0.16], [1.8, 0.15], [2.25, 0.17]],
    sx: [[-2.3, 0.44], [-2.05, 0.6], [-1.7, 0.69], [-1.22, 0.745], [-0.4, 0.76], [0.5, 0.73], [1.24, 0.68], [1.7, 0.625], [1.98, 0.535], [2.14, 0.41], [2.21, 0.28], [2.25, 0.14]],
    sy: [[-2.3, 0.735], [-2.15, 0.815], [-1.95, 0.885], [-1.6, 0.955], [-1.22, 0.98], [-0.6, 0.955], [0.2, 0.91], [0.8, 0.89], [1.24, 0.885], [1.6, 0.835], [1.85, 0.74], [2.05, 0.63], [2.18, 0.55], [2.25, 0.495]],
    top: [[-2.3, 0.745], [-2.15, 0.815], [-1.95, 0.87], [-1.6, 0.93], [0, 0.92], [0.95, 0.865], [1.24, 0.805], [1.6, 0.735], [1.98, 0.635], [2.15, 0.57], [2.25, 0.51]],
    square: [[-2.3, 2.3], [2.25, 2.2]],
    front: { z: 1.24, r: 0.335, w: 0.25, x: 0.795, gap: 0.03 },
    rear: { z: -1.22, r: 0.355, w: 0.32, x: 0.785, gap: 0.03 },
    house: {
      a: 1.04,
      c: -2.02,
      w: [[-2.02, 0.3], [-1.5, 0.49], [-1, 0.62], [-0.4, 0.705], [0.2, 0.705], [0.6, 0.65], [0.88, 0.52], [1.04, 0.3]],
      h: [[-2.02, 0.855], [-1.5, 1.01], [-1, 1.16], [-0.5, 1.258], [-0.14, 1.279], [0.12, 1.252], [1.04, 0.86]],
      rail: [[-1.9, 0.34, 0.87], [-1.35, 0.46, 0.985], [-0.95, 0.51, 1.09], [-0.5, 0.54, 1.195], [-0.1, 0.555, 1.215], [0.14, 0.575, 1.17], [0.8, 0.6, 0.915]],
      win: [[[-0.38, 0.05, 0.89], [0.05, 0.04, 0.9], [0.35, 0.04, 0.86], [0.7, 0.04, 0.1]], [[-1.28, 0.36, 0.44], [-1.05, 0.16, 0.74], [-0.8, 0.1, 0.84], [-0.44, 0.05, 0.88]]],
      screen: [0.11, 1.02],
      rear: [-1.34, -0.5],
      post: 0.075,
      crown: 2.8
    }
  },
  paint: { body: G, seat: "#3a3742", dash: "#34313b", rim: "#e9ecef" },
  wheels: wheels("#5d5b67", { spokes: 5, size: 0.8, dish: 0.05, hub: "#c9ced6", side: "#1e1d25", ring: "#45434f", arms: [[[0.14, 0, 0.085], [0.44, 0, 0.07], [0.99, -13, 0.048]], [[0.42, 0, 0.066], [0.99, 13, 0.048]], [[0.14, 36, 0.06], [0.99, 31, 0.036]], [[0.14, 36, 0.06], [0.99, 41, 0.036]]] }),
  draw(k) {
    const { b } = k;
    for (const s of [1, -1]) {
      const p = k.on("t", s * 0.63, 1.8);
      b.at(p[0], p[1] - 0.062, p[2] + 0.016, s * 0.34, () => {
        b.lathe([[0.158, -0.09], [0.158, 0.01], [0.141, 0.03]], 0, 0, 0, { c: G, ...gloss, ink: "hull" }, 22);
        b.lathe([[0.141, 0.022], [0.114, 0.046], [0, 0.062]], 0, 0, 0, { c: "#56626c", ...gloss, ink: "none" }, 20);
        b.lathe([[0.141, 0.024], [0.126, 0.038], [0.12, 0.036]], 0, 0, 0, { c: "#dfe6ea", ink: "none" }, 20, false);
        for (const [x, z] of [[-0.038, -0.036], [0.038, -0.036], [-0.038, 0.036], [0.038, 0.036]]) b.ball(0.022, 0.014, 0.022, x, 0.06, z, { c: "#ffffff", glow: 1, ink: "none" }, 0, 6);
      }, H - 0.84);
    }
    k.dent("n", [[0, 0.36], [0.42, 0.362], [0.52, 0.4], [0.735, 0.408], [0.69, 0.33], [0.64, 0.205], [0, 0.19]], 0.1, PIT6, () => {
      k.net("n", [0.02, 0.58, 0.215, 0.335], 14, 5, MESH, 6e-3);
      k.tube("n", [[0.44, 0.2], [0.5, 0.385]], 0.011, { c: CARBON4, ink: "thin" });
    }, { wall: CARBON4 });
    k.patch("n", [[0, 0.19], [0.645, 0.205], [0.715, 0.33], [0.8, 0.3], [0.84, 0.15], [0, 0.125]], CARBON4, { line: false, lift: 6e-3 });
    k.lip("n", 0.1, 0.03, 0.065, 0.84, 0.42, BLACK);
    k.dent("n", [[0.51, 0.462], [0.78, 0.47], [0.83, 0.505], [0.8, 0.44], [0.52, 0.435]], 0.02, PIT6, () => k.tube("n", [[0.53, 0.45], [0.79, 0.458]], 75e-4, { c: "#fff6df", glow: 0.9, ink: "none" }));
    k.dent("t", [[0.095, 2.03], [0.345, 1.975], [0.365, 1.915], [0.095, 1.965]], 0.025, PIT6);
    k.ink("t", [[0, 2.15], [0.34, 2.08], [0.46, 1.9], [0.53, 1.45], [0.57, 1.04]], { round: true });
    disc(b, 0, 0.588, 2.12, 1, 0.03, "#d8b04a", {}, 0.01);
    k.ink("n", [[0.7, 0.43], [0.9, 0.47]], {});
    k.ink("s", [[0.72, 0.895], [0.7, 0.55], [0.655, 0.215], [-0.34, 0.215], [-0.5, 0.46], [-0.5, 0.7], [-0.44, 0.935]], {});
    k.handle(-0.28, 0.775, "#4b9a2a");
    k.ink("s", [[1.05, 0.8], [0.93, 0.8], [0.93, 0.69], [1.05, 0.69], [1.05, 0.8]], {});
    k.patch("s", [[0.8, 0.145], [0.8, 0.215], [-0.6, 0.245], [-0.8, 0.38], [-0.84, 0.145]], CARBON4, { line: false, lift: 6e-3 });
    k.patch("s", [[0.69, 0.3], [-0.3, 0.355], [-0.42, 0.33], [-0.3, 0.29], [0.67, 0.262]], CARBON4, { lift: 5e-3, line: false });
    k.patch("s", [[1.7, 0.52], [1.93, 0.5], [1.98, 0.525], [1.72, 0.545]], BLACK, { line: false });
    k.ink("s", [[-1.68, 0.46], [-2.16, 0.44]], {});
    k.patch("ct", [[0, -1.38], [0.44, -1.375], [0.35, -1.8], [0.29, -1.97], [0, -1.98]], CARBON4, { ...gloss, lift: 5e-3 });
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) {
      const x = s * (0.165 + i * 0.04);
      b.bar([[x, k.on("ct", x, -1.46)[1] + 0.014, -1.46], [x * 0.9, k.on("ct", x * 0.9, -1.78)[1] + 0.014, -1.78]], 0.011, { c: "#4a4854", ink: "none" }, 5);
    }
    k.ink("ct", [[0, -1.46], [0.13, -1.46], [0.12, -1.8], [0, -1.8]], { lift: 0.01 });
    b.loft(Array.from({ length: 11 }, (_, i) => {
      const u = i / 5 - 1, a = Math.abs(u), x = u * 0.72, y = 0.885 - 0.055 * a ** 2.4, z = -2.315 + 0.2 * a ** 2.6;
      return [[x, y - 0.075, z + 0.06], [x, y - 0.012, z], [x, y + 6e-3, z + 0.012], [x, y - 0.012, z + 0.3], [x, y - 0.1, z + 0.3]];
    }), { c: G, ink: "hull", ...gloss });
    b.at(0, 0.852, -2.3, 0, () => b.rbox(0.62, 0.034, 0.03, 0, -0.017, 0, 0.012, { c: PIT6, ink: "thin" }), -0.35);
    k.dent("b", [[0, 0.772], [0.46, 0.772], [0.7, 0.79], [0.835, 0.775], [0.835, 0.735], [0.7, 0.69], [0.46, 0.7], [0, 0.7]], 0.022, PIT6, () => {
      k.write("b", "PORSCHE", 0, 0.735, 0.03, "#565461", { gap: 0.9, lift: 4e-3 });
    });
    k.tube("b", [[0, 0.762], [0.46, 0.762], [0.69, 0.776], [0.815, 0.762]], 0.0105, { c: TAIL, glow: 1, ink: "none" }, { lift: -8e-3 });
    k.tube("b", [[0.5, 0.735], [0.7, 0.738], [0.815, 0.75]], 0.01, { c: TAIL, glow: 0.9, ink: "none" }, { lift: -0.01 });
    k.tube("b", [[0.52, 0.712], [0.69, 0.708], [0.79, 0.728]], 8e-3, { c: "#c41f1a", glow: 0.6, ink: "none" }, { lift: -0.01 });
    k.write("b", "GT3", 0, 0.655, 0.034, DARK, { gap: 0.28 });
    k.plateOn(0, 0.52, -2.312, 0.42, 0.105);
    k.ink("b", [[0.255, 0.455], [0.285, 0.585], [0, 0.59]], {});
    k.dent("b", [[0.48, 0.425], [0.78, 0.445], [0.79, 0.41], [0.5, 0.385]], 0.015, "#a81d16", () => k.tube("b", [[0.51, 0.407], [0.77, 0.427]], 9e-3, { c: TAIL, glow: 0.6, ink: "none" }));
    k.ink("b", [[0.44, 0.44], [0.62, 0.47], [0.86, 0.52]], { round: true });
    k.dent("b", [[0, 0.372], [0.44, 0.368], [0.56, 0.32], [0.84, 0.33], [0.86, 0.215], [0, 0.215]], 0.05, PIT6, () => k.net("b", [0.17, 0.42, 0.25, 0.35], 7, 3, MESH, 6e-3), { wall: CARBON4 });
    k.pipes([-0.078, 0.078], 0.3, -2.325, 0.062, "#8d929c");
    k.diffuser(0.78, [-0.6, -0.44, -0.28, 0.28, 0.44, 0.6], 0.03, 0.27, 0.11);
    for (const s of [1, -1]) b.rbox(0.32, 0.03, 0.1, s * 0.7, 0.205, -2.165, 0.01, { c: CARBON4, ink: "hull" });
    b.at(0, 1.185, -2.14, 0, () => {
      b.rbox(1.58, 0.026, 0.27, 0, 0, 0, 0.011, { c: G, ink: "hull", bottom: true, ...gloss });
      b.rbox(1.58, 0.02, 0.05, 0, 0.016, -0.125, 8e-3, { c: CARBON4, ink: "hull" });
    }, 0.1);
    for (const s of [1, -1]) {
      profile(b, s * 0.805, [[-1.985, 1.195], [-2.285, 1.235], [-2.285, 1.13], [-2.18, 1.085], [-1.985, 1.13]], 0.03, { c: CARBON4, ink: "hull", ...gloss });
      profile(b, s * 0.41, [[-1.8, 0.86], [-1.915, 0.86], [-1.93, 1.14], [-2, 1.235], [-2.13, 1.25], [-2.16, 1.205], [-2.12, 1.29], [-1.98, 1.282], [-1.845, 1.17]], 0.028, { c: CARBON4, ink: "hull" });
    }
    k.mirror(0.66, 0.985, 0.775, G);
  }
};

// src/world/cars/gtr.ts
var B = "#2f62c4";
var PIT7 = "#15141b";
var CARBON5 = "#2b2a34";
var gtr = {
  id: "gtr",
  name: "Nissan Skyline GT-R",
  line: "Twin-turbo six  /  R34",
  seat: { x: -0.36, y: 0.43, z: -0.12 },
  back: 0.6,
  rear: { x: [0.31, -0.31], y: 0.36, z: -0.76, back: 0.62, legs: 0.5 },
  drive: { top: 36, push: 10.5, grip: 19, down: 5e-3, sharp: 9, brake: 22, slide: 0.5, gears: 6 },
  voice: VOICES.gtr,
  shape: {
    z0: -2.3,
    z1: 2.27,
    tuck: 0.965,
    w: [[-2.3, 0.8], [-2.2, 0.86], [-1.85, 0.895], [-1.32, 0.925], [-0.85, 0.875], [-0.5, 0.858], [0.7, 0.858], [1, 0.88], [1.36, 0.92], [1.8, 0.895], [2.08, 0.855], [2.21, 0.79], [2.27, 0.7]],
    mid: [[-2.3, 0.66], [-1.32, 0.64], [0, 0.62], [1.36, 0.62], [2.27, 0.5]],
    low: [[-2.3, 0.24], [-1.8, 0.2], [0, 0.18], [1.9, 0.14], [2.27, 0.14]],
    sx: [[-2.3, 0.7], [-1.32, 0.79], [-0.4, 0.78], [0.7, 0.76], [1.36, 0.775], [2, 0.72], [2.21, 0.655], [2.27, 0.58]],
    sy: [[-2.3, 0.935], [-1.8, 0.985], [-1.32, 1], [-0.4, 0.965], [0.7, 0.935], [1.36, 0.91], [1.9, 0.84], [2.15, 0.775], [2.27, 0.735]],
    top: [[-2.3, 0.955], [-1.5, 1.01], [0, 0.98], [0.85, 0.96], [1.36, 0.935], [1.9, 0.865], [2.15, 0.795], [2.27, 0.745]],
    square: [[-2.3, 3.8], [2.27, 3.5]],
    front: { z: 1.36, r: 0.335, w: 0.25, x: 0.795, gap: 0.035 },
    rear: { z: -1.32, r: 0.335, w: 0.26, x: 0.795, gap: 0.035 },
    house: {
      a: 0.96,
      c: -1.72,
      w: [[-1.72, 0.58], [-1.4, 0.66], [-0.6, 0.73], [0, 0.74], [0.5, 0.73], [0.76, 0.69], [0.96, 0.56]],
      h: [[-1.72, 1], [-1.2, 1.185], [-0.78, 1.325], [-0.3, 1.358], [0.16, 1.325], [0.96, 0.965]],
      rail: [[-1.62, 0.56, 1], [-1.2, 0.56, 1.115], [-0.76, 0.555, 1.26], [-0.3, 0.565, 1.298], [0.14, 0.58, 1.265], [0.8, 0.66, 0.985]],
      win: [[[-0.5, 0.07, 0.89], [0.12, 0.06, 0.88], [0.3, 0.06, 0.85], [0.68, 0.06, 0.14]], [[-1.14, 0.4, 0.48], [-0.86, 0.12, 0.82], [-0.56, 0.07, 0.88]]],
      screen: [0.16, 0.94],
      rear: [-1.62, -0.8],
      post: 0.07,
      crown: 4
    }
  },
  paint: { body: B, seat: "#3d3a46", dash: "#34313b", rim: "#d5d9df" },
  wheels: wheels("#a9acb6", { spokes: 6, size: 0.8, dish: 0.055, hub: "#55525f", side: "#6b6975", ring: "#c9ced6", arms: [[[0.12, 0, 0.1], [0.45, 3, 0.06], [0.99, 9, 0.082]]] }),
  draw(k) {
    const { b } = k;
    k.dent("n", [[0.405, 0.61], [0.395, 0.705], [0.5, 0.725], [0.79, 0.762], [0.85, 0.735], [0.845, 0.64], [0.78, 0.6], [0.56, 0.59]], 0.045, "#2a2932", () => {
      for (const [x, r, c] of [[0.52, 0.048, "#f4f8fb"], [0.655, 0.05, "#dfe9f0"]]) for (const s of [1, -1]) {
        const z = k.on("n", s * x, 0.66)[2];
        disc(b, s * x, 0.662, z - 0.04, 1, r, c, { glow: 0.8, ink: "thin" }, 0.016);
      }
      k.patch("n", [[0.735, 0.625], [0.74, 0.735], [0.825, 0.73], [0.82, 0.65]], "#ff9a3c", { glow: 0.3, lift: 6e-3 });
    });
    k.dent("n", [[0, 0.565], [0.345, 0.565], [0.352, 0.665], [0, 0.668]], 0.05, PIT7, () => k.net("n", [0.01, 0.33, 0.575, 0.655], 11, 3, MESH, 6e-3));
    face(b, 0.105, 0.052, 0, 0.59, 2.262, "#d1352c");
    b.box(0.034, 0.03, 0.01, 0.018, 0.601, 2.279, { c: "#f3f5f8", ink: "none" });
    b.box(0.034, 0.03, 0.01, -0.02, 0.601, 2.279, { c: "#f3f5f8", ink: "none" });
    k.ink("n", [[0, 0.7], [0.36, 0.7], [0.392, 0.56], [0.55, 0.545]], {});
    k.dent("n", [[0, 0.195], [0.37, 0.195], [0.385, 0.405], [0, 0.41]], 0.09, PIT7, () => {
      k.patch("n", [[0, 0.21], [0.34, 0.21], [0.35, 0.39], [0, 0.39]], "#6d7280", { lift: 6e-3, line: false });
      for (const y of [0.24, 0.27, 0.3, 0.33, 0.36]) k.tube("n", [[0, y], [0.35, y]], 35e-4, { c: "#4a4f5c", ink: "none" }, { lift: 0.012 });
    }, { wall: "#1f3f86" });
    k.dent("n", [[0.56, 0.405], [0.56, 0.47], [0.69, 0.473], [0.69, 0.41]], 0.02, "#e9ddc4", null, { line: true });
    k.dent("n", [[0.5, 0.255], [0.48, 0.335], [0.78, 0.345], [0.8, 0.275]], 0.06, PIT7, () => k.net("n", [0.51, 0.77, 0.27, 0.33], 6, 2, MESH, 6e-3), { wall: "#1f3f86" });
    k.dent("n", [[0.52, 0.15], [0.52, 0.185], [0.78, 0.195], [0.8, 0.165]], 0.04, PIT7, null, { wall: "#1f3f86" });
    k.ink("n", [[0.44, 0.505], [0.84, 0.515]], {});
    k.plateOn(0, 0.37, 2.285, 0.38, 0.1, "ABRASH", "#fbf3e4");
    k.lip("n", 0.105, 0.03, 0.06, 0.87, 0.42, CARBON5);
    for (const s of [1, -1]) b.rbox(0.02, 0.11, 0.22, s * 0.895, 0.11, 1.9, 6e-3, { c: CARBON5, ink: "hull" });
    k.ink("t", [[0.4, 2.23], [0.44, 1.9], [0.5, 1.4], [0.56, 0.99]], {});
    k.ink("t", [[0.13, 2.2], [0.3, 1.6], [0.4, 1.02]], {});
    k.ink("t", [[0, 2.235], [0.4, 2.225]], {});
    k.dent("t", [[0.2, 1.545], [0.335, 1.525], [0.35, 1.455], [0.225, 1.43]], 0.03, PIT7, null, { side: 1, wall: "#1f3f86" });
    k.ink("s", [[0.745, 0.93], [0.755, 0.6], [0.71, 0.235], [-0.42, 0.235], [-0.62, 0.46], [-0.64, 0.955]], {});
    k.ink("s", [[2.1, 0.535], [1.82, 0.53]], {});
    k.ink("s", [[0.9, 0.705], [-0.62, 0.72]], {});
    k.ink("s", [[-0.64, 0.76], [-0.86, 0.8], [-1.05, 0.86]], { round: true });
    k.ink("s", [[-0.62, 0.48], [-0.84, 0.6]], {});
    k.handle(-0.42, 0.815, B);
    k.patch("s", [[1.25, 0.76], [1.19, 0.76], [1.19, 0.795], [1.25, 0.795]], "#ffb347", { glow: 0.35 });
    k.ink("s", [[-1.62, 0.79], [-1.76, 0.79], [-1.76, 0.9], [-1.62, 0.9], [-1.62, 0.79]], {});
    for (const s of [1, -1]) b.loft([[0.95, 0.87, 0], [0.3, 0.885, 0], [-0.5, 0.885, 0], [-0.93, 0.895, 0.035]].map(([z, x, h]) => [[s * (x - 0.07), 0.125, z], [s * (x + 0.012), 0.13, z], [s * (x + 4e-3), 0.215 + h, z], [s * (x - 0.05), 0.245 + h, z]]), { c: B, ink: "hull", ...gloss });
    for (const w of [k.s.front, k.s.rear]) k.ink("s", Array.from({ length: 9 }, (_, i) => {
      const a = 0.35 + 2.45 * i / 8;
      return [w.z - Math.cos(a) * 0.45, w.r + Math.sin(a) * 0.45];
    }), {});
    k.ink("s", [[-1.7, 0.47], [-2.25, 0.47]], {});
    for (const s of [1, -1]) for (const [x, r, c, d] of [[0.7, 0.108, "#c9281c", TAIL], [0.478, 0.088, "#c9281c", "#ff9a3c"]]) {
      const z = k.on("b", s * x, 0.715)[2];
      disc(b, s * x, 0.715, z + 0.01, -1, r * 1.13, "#23222b", { ink: "hull" }, 0.012);
      disc(b, s * x, 0.715, z - 6e-3, -1, r, c, { glow: 0.45, ink: "none" }, 0.026);
      disc(b, s * x, 0.715, z - 0.034, -1, r * 0.6, d, { glow: 0.75, ink: "thin" }, 0.01);
      disc(b, s * x, 0.715, z - 0.046, -1, r * 0.22, "#ffd0b8", { glow: 0.6, ink: "none" }, 6e-3);
    }
    k.ink("b", [[0, 0.895], [0.66, 0.89], [0.8, 0.86]], {});
    k.ink("b", [[0.355, 0.885], [0.35, 0.64], [0.33, 0.585], [0, 0.585]], {});
    k.ink("b", [[0, 0.54], [0.86, 0.545]], { thick: true });
    disc(b, 0, 0.735, -2.312, -1, 0.042, STEEL, {}, 0.012);
    disc(b, 0, 0.735, -2.326, -1, 0.026, B, { ink: "none" }, 6e-3);
    disc(b, -0.235, 0.76, -2.308, -1, 0.016, STEEL, {}, 8e-3);
    k.write("b", "GT", -0.255, 0.7, 0.03, "#eef1f5", { gap: 0.25, lift: 6e-3 });
    k.write("b", "R", -0.262, 0.66, 0.042, "#e8402f", { gap: 0.25, lift: 6e-3 });
    k.write("b", "SKYLINE", 0.56, 0.52, 0.024, "#dfe6ee", { gap: 0.4, lift: 6e-3 });
    k.plateOn(0, 0.375, -2.312, 0.4, 0.125);
    k.dent("b", [[0.235, 0.4], [0.235, 0.465], [0.4, 0.465], [0.4, 0.4]], 0.012, "#f6ecd8", null, { side: 1 });
    k.dent("b", [[-0.235, 0.4], [-0.235, 0.465], [-0.4, 0.465], [-0.4, 0.4]], 0.012, TAIL, null, { side: 1 });
    b.box(0.16, 0.022, 0.01, 0, 0.918, -2.305, { c: "#c9281c", glow: 0.5, ink: "thin" });
    k.ink("b", [[0, 0.31], [0.56, 0.31], [0.66, 0.27], [0.86, 0.28]], {});
    k.dent("b", [[0, 0.275], [0.32, 0.275], [0.4, 0.205], [0, 0.205]], 0.06, PIT7, null, { wall: "#1f3f86" });
    k.diffuser(0.5, [-0.34, -0.2, -0.07, 0.07, 0.2, 0.34], 0, 0.24, 0.1);
    for (const s of [1, -1]) b.loft([[-1.72, 0], [-2.16, 0], [-2.34, -0.1]].map(([z, d]) => [[s * (0.72 + d * 0.2), 0.115, z], [s * (0.905 + d), 0.115, z], [s * (0.9 + d), 0.225, z], [s * (0.72 + d * 0.2), 0.225, z]]), { c: B, ink: "hull", ...gloss });
    b.at(0.5, 0.265, -2.36, 0, () => {
      b.lathe([[0.05, 0], [0.066, 0], [0.066, 0.24], [0.05, 0.24]], 0, 0, 0, { c: STEEL, ink: "hull", ...gloss }, 16, false);
      b.lathe([[0.054, 0.05], [0, 0.05]], 0, 0, 0, { c: DARK, ink: "none" }, 14, false);
    }, H);
    b.loft(Array.from({ length: 13 }, (_, i) => {
      const u = i / 6 - 1, a = Math.abs(u), x = u * 0.8, y = 1.205 + 0.012 * (1 - a * a), c = 0.135, z = -2.1 + 0.02 * a * a;
      return [[x, y - 4e-3, z - c], [x, y - 0.018, z + c * 0.4], [x, y - 0.01, z + c], [x, y + 0.012, z + c * 0.5], [x, y + 0.022, z - c]];
    }), { c: B, ink: "hull", ...gloss });
    b.rbox(1.5, 0.018, 0.1, 0, 1.165, -2.125, 7e-3, { c: CARBON5, ink: "hull" });
    for (const s of [1, -1]) {
      profile(b, s * 0.805, [[-1.93, 1.155], [-2.28, 1.175], [-2.3, 1.265], [-2, 1.235], [-1.93, 1.2]], 0.026, { c: B, ink: "hull", ...gloss });
      profile(b, s * 0.52, [[-1.86, 0.96], [-2.2, 0.95], [-2.175, 1.06], [-2.19, 1.195], [-2.02, 1.195], [-1.98, 1.06]], 0.045, { c: B, ink: "hull", ...gloss });
    }
    k.mirror(0.64, 1.02, 0.83, B);
  }
};

// src/world/cars/mustang.ts
var N2 = "#24406f";
var W = "#fbf3e4";
var PIT8 = "#16151c";
var CHROME2 = "#dfe4ea";
var mustang = {
  id: "mustang",
  name: "Shelby Mustang GT350",
  line: "1967 fastback  /  V8, 306 hp",
  seat: { x: 0.34, y: 0.44, z: -0.26 },
  back: 0.74,
  rear: { x: [0.29, -0.29], y: 0.36, z: -0.84, back: 0.66, legs: 0.5 },
  drive: { top: 33, push: 9, grip: 15, down: 0, sharp: 7, brake: 17, slide: 0.8, gears: 4 },
  voice: VOICES.mustang,
  shape: {
    z0: -2.27,
    z1: 2.28,
    tuck: 0.93,
    w: [[-2.27, 0.82], [-2.12, 0.86], [-1.32, 0.905], [-0.6, 0.875], [0.5, 0.865], [1.42, 0.885], [2, 0.875], [2.2, 0.845], [2.28, 0.81]],
    mid: [[-2.27, 0.7], [-1.32, 0.68], [0, 0.62], [1.42, 0.66], [2.28, 0.64]],
    low: [[-2.27, 0.42], [-1.7, 0.29], [0, 0.22], [1.8, 0.25], [2.28, 0.36]],
    sx: [[-2.27, 0.74], [-1.32, 0.815], [-0.5, 0.795], [0.5, 0.775], [1.42, 0.775], [2, 0.76], [2.28, 0.715]],
    sy: [[-2.27, 0.965], [-1.9, 0.975], [-1.32, 1], [-0.8, 0.965], [-0.3, 0.895], [0.5, 0.905], [1.42, 0.895], [2, 0.835], [2.28, 0.775]],
    top: [[-2.27, 0.98], [-1.8, 1], [0, 0.95], [0.7, 0.945], [1.42, 0.925], [2, 0.865], [2.28, 0.795]],
    square: [[-2.27, 3], [2.28, 3]],
    front: { z: 1.42, r: 0.335, w: 0.22, x: 0.775, gap: 0.045 },
    rear: { z: -1.32, r: 0.34, w: 0.25, x: 0.785, gap: 0.045 },
    house: {
      a: 0.72,
      c: -2.16,
      w: [[-2.16, 0.54], [-1.6, 0.64], [-0.9, 0.7], [-0.3, 0.715], [0.25, 0.71], [0.54, 0.67], [0.72, 0.54]],
      h: [[-2.16, 0.985], [-1.6, 1.085], [-1.1, 1.205], [-0.6, 1.29], [-0.25, 1.308], [0.02, 1.285], [0.72, 0.95]],
      rail: [[-2.05, 0.53, 0.995], [-1.4, 0.56, 1.085], [-0.8, 0.575, 1.215], [-0.3, 0.58, 1.255], [0.04, 0.59, 1.225], [0.58, 0.635, 0.965]],
      win: [[[-0.58, 0.07, 0.89], [0, 0.06, 0.89], [0.16, 0.06, 0.86], [0.48, 0.06, 0.14]]],
      screen: [0.04, 0.7],
      rear: [-1.72, -0.72],
      post: 0.1,
      crown: 3.4
    }
  },
  paint: { body: N2, seat: "#3a3742", dash: "#34313b", rim: "#c9ced6" },
  wheels: wheels("#cfd4db", { spokes: 10, size: 0.74, dish: 0.06, hub: STEEL, side: "#8d929c", ring: "#eef1f5", arms: [[[0.18, 0, 0.05], [0.6, 0, 0.042], [0.99, 0, 0.066]]] }),
  draw(k) {
    const { b } = k, chrome = { c: CHROME2, ink: "hull", ...gloss }, white = { ...gloss, line: false };
    k.patch("t", [[0.075, 2.275], [0.315, 2.27], [0.315, 0.7], [0.075, 0.7]], W, { ...white, lift: 4e-3 });
    k.patch("ct", [[0.075, 0.03], [0.315, 0.03], [0.315, -0.68], [0.075, -0.68]], W, { ...white, lift: 4e-3 });
    k.patch("ct", [[0.075, -1.75], [0.315, -1.75], [0.315, -2.13], [0.075, -2.14]], W, { ...white, lift: 4e-3 });
    {
      const S2 = [[1.72, 6e-3, 0.27], [1.62, 0.052, 0.3], [1.3, 0.06, 0.31], [0.98, 0.04, 0.3], [0.76, 2e-3, 0.28]], at = (z) => k.top(z);
      b.loft(S2.map(([z, h, w]) => {
        const y = at(z);
        return [[-w, y - 0.012, z], [w, y - 0.012, z], [w * 0.88, y + h, z], [-w * 0.88, y + h, z]];
      }), { c: N2, ink: "hull", ...gloss });
      for (const s of [1, -1]) b.skin(S2.map(([z, h, w]) => {
        const y = at(z) + h + 6e-3;
        return [[s * 0.075, y, z], [s * w * 0.88, y, z]];
      }), S2.map(() => [[0, 1, 0], [0, 1, 0]]), { ink: "none", fx: FX.GLOSS }, () => W);
      b.at(0, at(1.68) + 0.02, 1.7, 0, () => b.box(0.46, 0.026, 0.02, 0, 0, 0, { c: PIT8, ink: "thin" }), -0.9);
    }
    k.ink("t", [[0.53, 2.2], [0.52, 1.5], [0.56, 0.76]], {});
    for (const s of [1, -1]) {
      const p = k.on("t", s * 0.47, 1.98);
      b.ball(0.022, 0.012, 0.022, p[0], p[1] + 6e-3, p[2], chrome, 0, 6);
    }
    k.dent("n", [[0, 0.545], [0.54, 0.545], [0.59, 0.6], [0.6, 0.735], [0.56, 0.76], [0, 0.775]], 0.11, PIT8, () => {
      for (let i = 0; i < 6; i++) k.tube("n", [[0, 0.57 + i * 0.034], [0.57, 0.57 + i * 0.032]], 45e-4, { c: "#4a4854", ink: "none" });
      for (let i = 1; i < 9; i++) k.tube("n", [[i * 0.066, 0.555], [i * 0.066, 0.76]], 35e-4, { c: "#3d3b47", ink: "none" });
    }, { wall: "#1b2f54" });
    k.tube("n", [[0, 0.782], [0.565, 0.768], [0.612, 0.735], [0.602, 0.595], [0.545, 0.536], [0, 0.536]], 75e-4, { c: CHROME2, ink: "none", ...gloss });
    for (const s of [1, -1]) {
      disc(b, s * 0.72, 0.668, 2.215, 1, 0.112, N2, { ...gloss }, 0.075);
      disc(b, s * 0.72, 0.668, 2.285, 1, 0.096, CHROME2, gloss, 0.016);
      disc(b, s * 0.72, 0.668, 2.298, 1, 0.08, LAMP, { glow: 0.6, ink: "none" }, 0.03);
      disc(b, s * 0.108, 0.655, 2.245, 1, 0.092, CHROME2, gloss, 0.035);
      disc(b, s * 0.108, 0.655, 2.282, 1, 0.076, LAMP, { glow: 0.55, ink: "none" }, 0.026);
    }
    b.bar([[-0.905, 0.475, 1.96], [-0.895, 0.47, 2.2], [-0.8, 0.465, 2.34], [-0.4, 0.462, 2.385], [0, 0.462, 2.395], [0.4, 0.462, 2.385], [0.8, 0.465, 2.34], [0.895, 0.47, 2.2], [0.905, 0.475, 1.96]], 0.04, chrome, 8, 22);
    k.dent("n", [[0.14, 0.385], [0.155, 0.425], [0.52, 0.425], [0.5, 0.385]], 0.03, PIT8);
    for (const s of [1, -1]) disc(b, s * 0.665, 0.405, 2.262, 1, 0.038, "#ffb347", { glow: 0.35 }, 0.014);
    k.ink("s", [[0.52, 0.905], [0.525, 0.28], [-0.6, 0.28], [-0.69, 0.46], [-0.655, 0.9]], {});
    k.ink("s", [[2.2, 0.665], [1.3, 0.72], [0.5, 0.69], [-0.45, 0.64], [-0.64, 0.66]], { round: true });
    k.ink("s", [[-0.64, 0.82], [-0.95, 0.83], [-1.05, 0.7], [-0.9, 0.54], [-0.66, 0.52]], { round: true });
    k.dent("s", [[-0.68, 0.8], [-0.93, 0.805], [-0.96, 0.74], [-0.9, 0.555], [-0.69, 0.545]], 0.055, PIT8, () => {
      for (let i = 0; i < 4; i++) k.tube("s", [[-0.69, 0.595 + i * 0.055], [-0.93, 0.6 + i * 0.056]], 8e-3, { c: "#1b2f54" });
    }, { wall: "#1b2f54" });
    k.dent("cs", [[-0.76, 1.055], [-0.79, 1.185], [-0.905, 1.165], [-0.965, 1.045]], 0.03, PIT8, () => {
      for (let i = 0; i < 3; i++) k.tube("cs", [[-0.8 - i * 0.045, 1.06], [-0.815 - i * 0.045, 1.17]], 7e-3, { c: "#1b2f54", ink: "none" });
    }, { wall: "#1b2f54" });
    k.patch("s", [[1, 0.295], [1, 0.39], [-0.89, 0.39], [-0.89, 0.295]], W, { line: false, lift: 4e-3 });
    k.patch("s", [[1, 0.325], [1, 0.345], [-0.89, 0.345], [-0.89, 0.325]], N2, { line: false, lift: 8e-3 });
    k.tube("s", [[1, 0.25], [-0.9, 0.262]], 0.016, { c: CHROME2, ...gloss });
    k.handle(-0.48, 0.795, CHROME2);
    for (const w of [k.s.front, k.s.rear]) k.tube("s", Array.from({ length: 11 }, (_, i) => {
      const a = 0.12 + 2.9 * i / 10, R4 = w.r + 0.052;
      return [w.z - Math.cos(a) * R4, w.r + Math.sin(a) * R4];
    }), 75e-4, { c: CHROME2, ink: "none", ...gloss }, { round: true });
    b.loft(Array.from({ length: 11 }, (_, i) => {
      const u = i / 5 - 1, a = Math.abs(u), x = u * 0.815, y = 1.04 - 0.045 * a ** 3, z = -2.325 + 0.02 * a * a;
      return [[x, 0.905, z + 0.055], [x, y - 0.012, z], [x, y, z + 0.014], [x, y - 0.05, z + 0.26], [x, 0.905, z + 0.26]];
    }), { c: N2, ink: "hull", ...gloss });
    for (const s of [1, -1]) b.skin([[-2.332, 1.04], [-2.31, 1.054], [-2.06, 1.004]].map(([z, y]) => [[s * 0.075, y, z], [s * 0.315, y - 2e-3, z]]), [0, 1, 2].map(() => [[0, 1, 0], [0, 1, 0]]), { ink: "none", fx: FX.GLOSS }, () => W);
    k.dent("b", [[0, 0.6], [0.78, 0.6], [0.8, 0.64], [0.8, 0.815], [0.77, 0.85], [0, 0.855]], 0.035, "#23222b", null, { wall: "#1b2f54" });
    for (const s of [1, -1]) {
      const L = [[0.185, 0.645], [0.72, 0.645], [0.755, 0.69], [0.74, 0.815], [0.215, 0.815], [0.185, 0.775]].map(([x, y]) => [s * x, y, -2.262]);
      b.rbox(0.53, 0.15, 0.03, s * 0.47, 0.655, -2.245, 0.012, { c: "#c9281c", glow: 0.5, ink: "thin" });
      b.box(0.48, 0.046, 6e-3, s * 0.47, 0.7, -2.262, { c: "#ff6a50", glow: 0.85, ink: "none" });
      for (let i = 1; i < 3; i++) b.box(6e-3, 0.15, 0.01, s * (0.205 + i * 0.177), 0.655, -2.262, { c: "#7d1a12", ink: "none" });
      rod(b, [...L, L[0]], 0.0105, { c: CHROME2, ink: "hull", ...gloss });
    }
    disc(b, 0, 0.73, -2.262, -1, 0.078, CHROME2, gloss, 0.045);
    disc(b, 0, 0.73, -2.31, -1, 0.052, N2, { ink: "thin" }, 8e-3);
    k.write("b", "SHELBY", 0.52, 0.92, 0.028, CHROME2, { gap: 0.5, lift: 0.06 });
    b.bar([[-0.915, 0.555, -1.98], [-0.905, 0.55, -2.22], [-0.8, 0.545, -2.345], [-0.4, 0.542, -2.375], [0.4, 0.542, -2.375], [0.8, 0.545, -2.345], [0.905, 0.55, -2.22], [0.915, 0.555, -1.98]], 0.042, chrome, 8, 22);
    k.plateOn(0, 0.395, -2.345, 0.36, 0.105);
    for (const s of [1, -1]) b.rbox(0.05, 0.145, 0.05, s * 0.36, 0.47, -2.4, 0.018, chrome);
    k.pipes([-0.52, 0.52], 0.335, -2.27, 0.046, "#c9ced6");
    for (const s of [1, -1]) b.bar([[s * 0.52, 0.335, -2.2], [s * 0.5, 0.33, -1.75]], 0.036, { c: "#8d929c", ink: "hull" }, 8);
    k.mirror(0.4, 0.985, 0.81, CHROME2);
  }
};

// src/world/cars/formula.ts
var P = "#f27a22";
var C2 = "#26252e";
var SKY2 = "#3a9bdc";
var PIT9 = "#131218";
var shiny = { ink: "hull", ...gloss };
var blade = (b, from, to, n, f, c) => b.loft(Array.from({ length: n + 1 }, (_, i) => {
  const x = from + (to - from) * i / n, q = f(x), t = q.lean ?? 0.25;
  return [[x, q.y + q.c * t, q.z - q.c], [x, q.y - 0.01, q.z + q.c * 0.5], [x, q.y, q.z + q.c], [x, q.y + 0.016, q.z + q.c * 0.5], [x, q.y + q.c * t + 0.014, q.z - q.c]];
}), { c, ...shiny });
var formula = {
  id: "formula",
  name: "Formula Racer",
  line: "Hybrid V6  /  1000 hp",
  open: true,
  seat: { x: 0, y: 0.2, z: 0.05 },
  back: 0.72,
  hands: 0.36,
  drive: { top: 47, push: 16.5, grip: 27, down: 0.021, sharp: 14, brake: 34, slide: 0.1, gears: 8 },
  voice: VOICES.formula,
  shape: {
    z0: -2.02,
    z1: 2.62,
    tuck: 0.72,
    w: [[-2.02, 0.13], [-1.6, 0.2], [-1.2, 0.36], [-0.8, 0.58], [-0.35, 0.7], [0.05, 0.715], [0.34, 0.66], [0.48, 0.4], [0.7, 0.315], [1.4, 0.235], [2.2, 0.15], [2.62, 0.095]],
    mid: [[-2.02, 0.36], [-1.2, 0.34], [-0.6, 0.42], [0.1, 0.5], [0.6, 0.44], [1.4, 0.42], [2.62, 0.24]],
    low: [[-2.02, 0.24], [-1, 0.11], [0.4, 0.11], [0.9, 0.18], [1.5, 0.27], [2.2, 0.22], [2.62, 0.165]],
    top: [[-2.02, 0.48], [-1.5, 0.56], [-1, 0.62], [-0.6, 0.7], [-0.38, 0.7], [0.62, 0.665], [1.2, 0.6], [1.9, 0.47], [2.4, 0.345], [2.62, 0.275]],
    square: [[-2.02, 2.4], [-0.4, 3], [0.3, 3.4], [0.6, 3], [2.62, 2.5]],
    front: { z: 1.7, r: 0.345, w: 0.3, x: 0.815, gap: -1 },
    rear: { z: -1.56, r: 0.355, w: 0.4, x: 0.79, gap: -1 },
    cabin: { a: 0.62, f: 0.6, r: -0.38, c: -0.4, h: [[-0.4, 0.5], [0.6, 0.5]], w: [[-0.4, 0.25], [-0.1, 0.3], [0.3, 0.29], [0.62, 0.18]], square: 3, side: 0.5, post: 0.05, back: C2 }
  },
  paint: { body: P, seat: "#2f2c36", dash: "#2b2933", rim: "#3f3d47", cuts: [0.5, -0.95], tone: (z, q) => z > 0.5 ? q < 0.4 ? C2 : void 0 : z < -0.95 ? q < 0.5 ? C2 : void 0 : q < 0.58 ? C2 : void 0 },
  wheels(k, axle) {
    wheels("#2a2933", { plain: "#23222b", size: 0.7, ring: "#3f3d47" })(k, axle);
    const w = axle === "rear" ? k.s.rear : k.s.front, R4 = w.r * 0.7, W5 = w.w / 2;
    for (const s of axle === "rear" ? [1, -1] : [axle === "fl" ? 1 : -1]) k.b.at(s * w.x, w.r, w.z, 0, () => {
      for (const [r0, r1, c] of [[0.93, 0.78, "#2f6fd0"], [0.76, 0.62, "#f2c53d"], [0.6, 0.46, "#3fae5c"], [0.44, 0.3, "#e0453a"]]) k.b.lathe([[R4 * r0, W5 + 4e-3], [R4 * (r0 + r1) / 2, W5 + 0.01], [R4 * r1, W5 + 4e-3]], 0, 0, 0, { c, ink: "none" }, 22, false);
      k.b.lathe([[0.03, W5 - 0.01], [0.028, W5 + 0.022], [0, W5 + 0.026]], 0, 0, 0, { c: "#c9ced6", ink: "thin" }, 8);
      k.b.lathe([[w.r * 0.955, W5 - 2e-3], [w.r * 0.9, W5 + 4e-3], [w.r * 0.885, W5 + 3e-3]], 0, 0, 0, { c: "#f2c53d", ink: "none" }, 24, false);
    }, 0, -s * H);
  },
  draw(k) {
    const { b, s } = k, F7 = s.front, R4 = s.rear;
    const bend = (x) => Math.min(1, Math.abs(x) / 0.9), hump = (u) => Math.sin(Math.min(1, Math.max(0, (u - 0.05) / 0.75)) * Math.PI * 0.72);
    blade(b, -0.9, 0.9, 18, (x) => ({ y: 0.085 + 0.03 * hump(bend(x)), z: 2.6 - 0.24 * bend(x) ** 1.3, c: 0.085, lean: 0.12 }), C2);
    for (const q of [1, -1]) for (const [e2, c] of [P, C2, P].entries()) blade(b, q > 0 ? 0.11 : -0.9, q > 0 ? 0.9 : -0.11, 10, (x) => {
      const u = bend(x);
      return { y: 0.115 + (e2 + 1) * 0.05 * (0.55 + 0.75 * hump(u)) - 0.012, z: 2.535 - (e2 + 1) * 0.105 - 0.24 * u ** 1.3, c: 0.068, lean: 0.55 };
    }, c);
    for (const q of [1, -1]) {
      profile(b, q * 0.915, [[2.48, 0.06], [1.99, 0.06], [1.94, 0.2], [2, 0.39], [2.17, 0.34], [2.45, 0.15]], 0.018, { c: P, ...shiny });
      b.at(q * 0.945, 0.12, 2.14, 0, () => b.rbox(0.05, 0.012, 0.26, 0, 0, 0, 5e-3, { c: C2, ink: "hull" }), 0.12);
    }
    k.patch("t", [[0, 2.615], [0.08, 2.59], [0.105, 2.36], [0, 2.3]], C2, { ...gloss, lift: 4e-3 });
    k.tube("t", [[0.105, 2.36], [0, 2.3]], 7e-3, { c: SKY2, ink: "none" });
    {
      const p = k.on("t", 0, 1.5);
      b.bar([[0, p[1], 1.5], [0, p[1] + 0.11, 1.48]], 6e-3, { c: BLACK, ink: "none" }, 4);
    }
    for (const q of [1, -1]) b.bar([[q * 0.1, k.on("t", 0.1, 1.95)[1], 1.95], [q * 0.17, k.on("t", 0.16, 1.2)[1], 1.2], [q * 0.22, k.on("t", 0.21, 0.78)[1], 0.78]], 8e-3, { c: SKY2, ink: "none" }, 4, 10);
    for (const q of [1, -1]) {
      const x = q * (F7.x - F7.w / 2 - 0.022), A = Array.from({ length: 8 }, (_, i) => 0.55 + 1.35 * i / 7);
      b.loft(A.map((a) => {
        const c = Math.cos(a), d = Math.sin(a), r0 = F7.r - 0.11, r1 = F7.r + 0.03;
        return [[x - 8e-3, F7.r + d * r0, F7.z - c * r0], [x + 8e-3, F7.r + d * r0, F7.z - c * r0], [x + 8e-3, F7.r + d * r1, F7.z - c * r1], [x - 8e-3, F7.r + d * r1, F7.z - c * r1]];
      }), { c: C2, ink: "hull" });
      b.bar(A.map((a) => [x + q * 0.02, F7.r + Math.sin(a) * (F7.r + 0.03), F7.z - Math.cos(a) * (F7.r + 0.03)]), 0.011, { c: P, ink: "hull" }, 5, 12);
      for (const [w, y0, y1] of [[F7, 0.31, 0.47], [R4, 0.3, 0.48]]) {
        for (const [y, dz] of [[y0, 0.22], [y0, -0.2], [y1, 0.18], [y1, -0.18]]) b.bar([[q * 0.14, y, w.z + dz], [q * (w.x - 0.16), y - 0.02, w.z + dz * 0.15]], 0.0155, { c: BLACK, ink: "hull" }, 5);
        b.bar([[q * 0.15, y0 - 0.02, w.z - 0.05], [q * (w.x - 0.17), y1 - 0.03, w.z]], 0.012, { c: BLACK, ink: "none" }, 5);
        b.at(q * (w.x - w.w / 2 - 0.01), w.r, w.z, 0, () => b.lathe([[w.r * 0.62, -0.04], [w.r * 0.62, 0.05], [0, 0.05]], 0, 0, 0, { c: C2, ink: "hull" }, 14), 0, q * H);
      }
    }
    for (const q of [1, -1]) {
      b.at(q * 0.505, 0.575, 0.415, q * 0.22, () => {
        b.rbox(0.34, 0.125, 0.1, 0, -0.05, 0, 0.045, { c: C2, ...shiny });
        b.rbox(0.28, 0.075, 0.02, 0, -0.025, 0.046, 0.03, { c: PIT9, ink: "thin" });
      }, 0.1);
      k.patch("s", [[0.2, 0.6], [-0.1, 0.625], [-0.55, 0.575], [-0.9, 0.43], [-0.55, 0.47], [-0.05, 0.5], [0.2, 0.52]], P, { ...gloss, side: q, lift: 6e-3 });
      k.tube("s", [[0.22, 0.505], [-0.05, 0.487], [-0.55, 0.456], [-0.92, 0.415]], 7e-3, { c: SKY2, ink: "none" }, { side: q, round: true });
      b.loft([[0.98, 0.3, 0.42, 0.1], [0.6, 0.36, 0.66, 0.085], [0.1, 0.4, 0.8, 0.075], [-0.6, 0.4, 0.82, 0.075], [-1.05, 0.36, 0.72, 0.08], [-1.3, 0.3, 0.54, 0.09]].map(([z, x0, x1, y]) => [[q * x0, y, z], [q * x1, y, z], [q * x1, y + 0.02, z], [q * x0, y + 0.035, z]]), { c: C2, ink: "hull" });
      b.bar([[q * 0.44, 0.125, 0.96], [q * 0.67, 0.165, 0.58], [q * 0.81, 0.145, 0.1], [q * 0.83, 0.13, -0.55], [q * 0.73, 0.135, -1.02]], 0.012, { c: "#55525f", ink: "hull" }, 5, 16);
      for (const x of [0.44, 0.52, 0.6]) profile(b, q * x, [[0.92 - (x - 0.44) * 1.5, 0.09], [0.5, 0.09], [0.5, 0.26], [0.8 - (x - 0.44) * 1.5, 0.22]], 0.01, { c: C2, ink: "thin" });
      for (const [x, w0] of [[0.16, 1], [0.3, 0.96], [0.43, 0.9]]) profile(b, q * x, [[-1.6, 0.08], [-2.14 * w0, 0.2], [-2.16 * w0, 0.36], [-1.66, 0.3]], 0.012, { c: C2, ink: "thin" });
    }
    b.skin([[-1.5, 0.09], [-1.8, 0.16], [-2.14, 0.33]].map(([z, y]) => [-0.46, -0.2, 0.2, 0.46].map((x) => [x, y, z])), [0, 1, 2].map(() => [0, 1, 2, 3].map(() => [0, -0.9, -0.4])), { ink: "none" }, () => PIT9);
    b.rbox(0.92, 0.02, 0.03, 0, 0.33, -2.14, 8e-3, { c: C2, ink: "hull" });
    b.loft([[-0.55, 0.17, 0.66, 0.13, 1.02], [-0.68, 0.18, 0.62, 0.112, 1.01], [-0.95, 0.165, 0.58, 0.07, 0.925], [-1.35, 0.115, 0.5, 0.03, 0.8], [-1.72, 0.07, 0.44, 0.013, 0.7]].map(([z, w0, y0, w1, y1]) => [[-w0, y0, z], [w0, y0, z], [w0 * 0.96, (y0 + y1) / 2, z], [w1, y1 - 0.02, z], [w1 * 0.6, y1, z], [-w1 * 0.6, y1, z], [-w1, y1 - 0.02, z], [-w0 * 0.96, (y0 + y1) / 2, z]]), { c: P, ...shiny });
    b.at(0, 0.9, -0.542, 0, () => {
      b.rbox(0.205, 0.15, 0.05, 0, -0.045, 0, 0.06, { c: C2, ink: "hull" });
      b.rbox(0.15, 0.1, 0.02, 0, -0.022, 0.022, 0.045, { c: PIT9, ink: "none" });
    });
    for (const q of [1, -1]) b.loft([[-0.6, 0.7, 0.9], [-1, 0.66, 0.83], [-1.4, 0.59, 0.72]].map(([z, y0, y1]) => {
      const t = (-0.6 - z) / 0.8, x0 = 0.186 - 0.07 * t, x1 = 0.15 - 0.085 * t;
      return [[q * (x0 - 0.02), y0, z], [q * (x0 + 0.02), y0, z], [q * (x1 + 0.024), y1, z], [q * (x1 - 0.02), y1, z]];
    }), { c: C2, ink: "none", ...gloss });
    profile(b, 0, [[-1.05, 0.86], [-1.78, 0.64], [-1.84, 0.74], [-1.7, 0.835], [-1.2, 0.93]], 0.012, { c: C2, ink: "hull" });
    b.rbox(0.03, 0.07, 0.05, 0, 1.015, -0.64, 8e-3, { c: BLACK, ink: "hull" });
    b.rbox(0.24, 0.035, 0.055, 0, 1.075, -0.64, 0.012, { c: "#e8e24a", ink: "hull" });
    b.bar([[-0.33, 0.665, -0.34], [-0.345, 0.93, -0.12], [-0.245, 1.015, 0.24], [0, 1.02, 0.49], [0.245, 1.015, 0.24], [0.345, 0.93, -0.12], [0.33, 0.665, -0.34]], 0.034, { c: P, ...shiny }, 7, 24);
    b.bar([[0, 1.005, 0.49], [0, 0.85, 0.6], [0, 0.655, 0.74]], 0.024, { c: C2, ink: "hull" }, 6);
    for (const q of [1, -1]) b.rbox(0.05, 0.08, 0.46, q * 0.325, 0.645, -0.1, 0.024, { c: C2, ink: "hull" });
    for (const q of [1, -1]) {
      b.bar([[q * 0.3, 0.66, 0.45], [q * 0.52, 0.74, 0.48]], 0.012, { c: BLACK, ink: "none" }, 4);
      b.bar([[q * 0.62, 0.56, 0.4], [q * 0.62, 0.7, 0.47]], 0.01, { c: BLACK, ink: "none" }, 4);
      b.rbox(0.2, 0.085, 0.06, q * 0.6, 0.695, 0.48, 0.025, { c: C2, ink: "hull" });
      b.box(0.176, 0.066, 4e-3, q * 0.6, 0.7045, 0.449, { c: "#cfe6ea", ink: "thin" });
      k.glasses.push({ x: q * 0.6, y: 0.7375, z: 0.4455, w: 0.17, h: 0.06, yaw: 0 });
    }
    const roll = (x) => Math.abs(x) / 0.5;
    blade(b, -0.5, 0.5, 16, (x) => ({ y: 0.905 + 0.03 * roll(x) ** 2 - 0.2 * Math.max(0, roll(x) - 0.8) ** 1.5 * 5, z: -2, c: 0.125, lean: 0.2 }), C2);
    blade(b, -0.49, 0.49, 14, (x) => ({ y: 0.985 - 0.22 * Math.max(0, roll(x) - 0.84) ** 1.5 * 5, z: -2.175, c: 0.08, lean: 0.85 }), P);
    for (const q of [1, -1]) {
      profile(b, q * 0.505, [[-1.8, 0.87], [-1.86, 0.56], [-2.02, 0.3], [-2.16, 0.3], [-2.3, 0.56], [-2.31, 0.985], [-2.18, 1.03], [-1.92, 0.955]], 0.018, { c: P, ...shiny });
      b.box(0.014, 0.3, 0.012, q * 0.505, 0.6, -2.312, { c: TAIL, glow: 1, ink: "none" });
    }
    blade(b, -0.49, 0.49, 8, () => ({ y: 0.48, z: -2.06, c: 0.075, lean: 0.5 }), C2);
    blade(b, -0.49, 0.49, 8, () => ({ y: 0.4, z: -1.96, c: 0.075, lean: 0.35 }), C2);
    b.bar([[0, 0.58, -1.86], [0, 0.8, -1.97], [0, 0.965, -2.1]], 0.018, { c: C2, ink: "hull" }, 6);
    k.pipes([0], 0.56, -2.04, 0.062, "#aab0bb");
    b.rbox(0.16, 0.16, 0.3, 0, 0.245, -2.05, 0.03, { c: C2, ink: "hull" });
    b.box(0.085, 0.11, 0.02, 0, 0.27, -2.205, { c: TAIL, glow: 0.9, ink: "thin" });
  }
};

// src/world/cars/fiat.ts
var AZURE = "#8fcbe2";
var CHROME3 = "#e3e7ec";
var ROOF = "#3f3a42";
var PIT10 = "#1a1920";
var fiat = {
  id: "fiat",
  name: "Fiat 500",
  line: "Two cylinders  /  18 hp",
  seat: { x: 0.29, y: 0.5, z: -0.16 },
  back: 0.68,
  rear: { x: [0.24, -0.24], y: 0.36, z: -0.6, back: 0.56, legs: 0.44 },
  drive: { top: 21, push: 5.5, grip: 13, down: 0, sharp: 8, brake: 14, slide: 0.15, gears: 4 },
  voice: VOICES.fiat,
  shape: {
    z0: -1.47,
    z1: 1.43,
    tuck: 0.93,
    w: [[-1.47, 0.36], [-1.42, 0.49], [-1.25, 0.6], [-0.92, 0.67], [-0.5, 0.65], [0.4, 0.645], [0.92, 0.665], [1.18, 0.625], [1.33, 0.53], [1.4, 0.42], [1.43, 0.28]],
    mid: [[-1.47, 0.58], [0, 0.6], [1.43, 0.56]],
    low: [[-1.47, 0.33], [-1.1, 0.26], [0, 0.22], [1.1, 0.25], [1.43, 0.33]],
    sx: [[-1.47, 0.25], [-1.25, 0.45], [-0.8, 0.55], [0.4, 0.55], [0.92, 0.525], [1.18, 0.47], [1.33, 0.375], [1.4, 0.28], [1.43, 0.17]],
    sy: [[-1.47, 0.735], [-1.36, 0.825], [-1.1, 0.905], [-0.8, 0.93], [0.4, 0.925], [0.75, 0.91], [0.95, 0.88], [1.15, 0.825], [1.3, 0.745], [1.4, 0.665], [1.43, 0.62]],
    top: [[-1.47, 0.76], [-1.36, 0.855], [-1.1, 0.96], [-0.8, 1], [0.5, 1], [0.75, 0.965], [0.95, 0.925], [1.15, 0.865], [1.3, 0.79], [1.4, 0.705], [1.43, 0.655]],
    square: [[-1.47, 2.5], [0, 2.8], [1.43, 2.4]],
    front: { z: 0.92, r: 0.275, w: 0.145, x: 0.59, gap: 0.03 },
    rear: { z: -0.92, r: 0.275, w: 0.145, x: 0.6, gap: 0.03 },
    house: {
      a: 0.66,
      c: -1.34,
      w: [[-1.34, 0.34], [-1.05, 0.49], [-0.6, 0.575], [0, 0.585], [0.38, 0.57], [0.54, 0.535], [0.66, 0.42]],
      h: [[-1.34, 0.875], [-1.15, 1.085], [-0.95, 1.25], [-0.62, 1.405], [-0.25, 1.452], [0.18, 1.405], [0.66, 0.975]],
      rail: [[-1.28, 0.36, 0.9], [-1, 0.43, 1.12], [-0.64, 0.47, 1.325], [-0.2, 0.485, 1.38], [0.16, 0.49, 1.34], [0.54, 0.505, 0.995]],
      win: [[[-0.3, 0.07, 0.89], [0.12, 0.06, 0.89], [0.22, 0.06, 0.86], [0.46, 0.06, 0.18]], [[-1.02, 0.16, 0.24], [-0.92, 0.1, 0.62], [-0.72, 0.08, 0.83], [-0.4, 0.07, 0.9]]],
      screen: [0.18, 0.645],
      rear: [-1.1, -0.66],
      post: 0.12,
      crown: 2.9
    }
  },
  paint: { body: AZURE, seat: "#b5473a", dash: AZURE, rim: "#f3ead4" },
  wheels: (k, axle) => wheels("#eef0f2", { plain: "#dfe3e8", size: 0.7, ring: "#f3ead4" })(k, axle),
  draw(k) {
    const { b } = k, chrome = { c: CHROME3, ink: "hull", ...gloss };
    k.ink("s", [[1.25, 0.745], [0.64, 0.8], [-0.34, 0.815], [-1.2, 0.77]], { round: true });
    k.ink("s", [[0.6, 0.585], [0.1, 0.56], [-0.5, 0.59]], { round: true });
    k.ink("s", [[0.52, 0.925], [0.56, 0.7], [0.535, 0.33], [0.47, 0.285], [-0.3, 0.285], [-0.345, 0.34], [-0.35, 0.925]], {});
    k.handle(-0.235, 0.8, CHROME3);
    k.tube("s", [[0.62, 0.262], [-0.6, 0.262]], 0.012, { c: CHROME3, ...gloss });
    for (const w of [k.s.front, k.s.rear]) k.tube("s", Array.from({ length: 11 }, (_, i) => {
      const a = 0.05 + 2.95 * i / 10, R4 = w.r + 0.04;
      return [w.z - Math.cos(a) * R4, w.r + Math.sin(a) * R4];
    }), 0.014, { c: AZURE, ink: "thin", ...gloss }, { round: true });
    for (const s of [1, -1]) {
      const p = k.on("s", 1.12, 0.7);
      b.ball(0.013, 0.024, 0.03, s * (p[0] + 4e-3), p[1], p[2], { c: "#ff9a3c", glow: 0.4, ink: "hull" }, 0, 6);
    }
    k.ink("t", [[0, 1.37], [0.22, 1.34], [0.38, 1.23], [0.46, 1.02], [0.5, 0.68]], { round: true });
    k.tube("t", [[0, 1.36], [0, 0.67]], 85e-4, { c: AZURE, ink: "thin", ...gloss });
    k.tube("t", [[0, 1.375], [0, 1.24]], 0.01, { c: CHROME3, ...gloss });
    for (const s of [1, -1]) {
      const p = k.on("n", s * 0.435, 0.665);
      b.at(p[0], p[1], p[2] - 0.028, s * 0.16, () => {
        b.lathe([[0.122, -0.05], [0.118, 0.03], [0.104, 0.036]], 0, 0, 0, { c: AZURE, ink: "hull", ...gloss }, 20);
        b.lathe([[0.106, 0.02], [0.104, 0.052], [0.09, 0.06]], 0, 0, 0, { c: CHROME3, ink: "hull", ...gloss }, 20);
        b.lathe([[0.092, 0.05], [0.06, 0.076], [0, 0.086]], 0, 0, 0, { c: LAMP, glow: 0.6, ink: "none" }, 18);
      }, H - 0.12);
      const q = k.on("n", s * 0.475, 0.47);
      disc(b, q[0], q[1], q[2] - 4e-3, 1, 0.045, CHROME3, gloss, 0.014);
      disc(b, q[0], q[1], q[2] + 0.01, 1, 0.035, "#fff6e0", { glow: 0.5, ink: "none" }, 0.016);
    }
    {
      const n = k.on("n", 0, 0.625)[2];
      b.at(0, 0.6, n + 0.012, 0, () => {
        b.rbox(0.115, 0.062, 0.02, 0, 0, 0, 0.01, chrome);
        b.rbox(0.06, 0.046, 8e-3, 0, 8e-3, 0.01, 6e-3, { c: "#c93a33", ink: "thin" });
        for (const s of [1, -1]) b.bar([[s * 0.056, 0.034, 0], [s * 0.15, 0.036, -8e-3], [s * 0.25, 0.038, -0.03]], 85e-4, chrome, 5);
      });
    }
    for (const d of [1, -1]) {
      const y = d > 0 ? 0.36 : 0.375;
      b.loft([[-0.655, d * 1.16], [-0.6, d * 1.36], [-0.42, d * 1.485], [-0.2, d * 1.525], [0, d * 1.535], [0.2, d * 1.525], [0.42, d * 1.485], [0.6, d * 1.36], [0.655, d * 1.16]].map(([x, z]) => [[x, y, z - d * 0.022], [x, y + 6e-3, z + d * 0.012], [x, y + 0.076, z + d * 0.012], [x, y + 0.082, z - d * 0.022]]), chrome);
      for (const s of [1, -1]) b.bar([[s * 0.3, y - 0.035, d * 1.515], [s * 0.285, y + 0.03, d * 1.56], [s * 0.265, y + 0.15, d * 1.54], [s * 0.235, y + 0.175, d * 1.53], ...d > 0 ? [[0, y + 0.18, d * 1.545]] : [[s * 0.235, y + 0.176, d * 1.5]]], 0.0125, chrome, 7, 12);
      for (const s of [1, -1]) b.bar([[s * 0.665, y + 0.03, d * 1.2], [s * 0.685, y + 0.165, d * 1.16], [s * 0.665, y + 0.19, d * 1.1], [s * 0.64, y + 0.18, d * 1.02]], 0.0115, chrome, 6, 10);
    }
    k.ink("b", [[0, 0.83], [0.38, 0.825], [0.47, 0.76], [0.5, 0.4], [0, 0.39]], { round: false });
    for (const s of [1, -1]) for (let i = 0; i < 6; i++) k.dent("b", [[s * 0.135, 0.705 + i * 0.0185], [s * 0.355, 0.702 + i * 0.0175], [s * 0.353, 0.711 + i * 0.0175], [s * 0.135, 0.714 + i * 0.0185]], 0.012, PIT10, null, { side: 1, line: false });
    for (let i = 0; i < 14; i++) k.dent("ct", [[0.012 + i * 0.0235, -1.165], [0.024 + i * 0.0235, -1.165], [0.024 + i * 0.023, -1.215], [0.012 + i * 0.023, -1.215]], 0.012, PIT10, null, { line: false });
    {
      const z = k.on("b", 0, 0.56)[2];
      k.plateOn(0, 0.53, z - 0.014, 0.32, 0.125);
      b.rbox(0.18, 0.05, 0.06, 0, 0.652, z - 4e-3, 0.02, { c: "#2b2933", ink: "hull", ...gloss });
      b.box(0.12, 8e-3, 0.02, 0, 0.646, z - 0.02, { c: LAMP, glow: 0.6, ink: "none" });
      b.rbox(0.032, 0.05, 0.03, 0, 0.775, k.on("b", 0, 0.8)[2] - 4e-3, 0.01, chrome);
    }
    for (const s of [1, -1]) {
      const r = k.on("b", s * 0.44, 0.57);
      b.at(r[0] + s * 0.012, 0, r[2] - 4e-3, s * 0.55, () => {
        b.rbox(0.082, 0.19, 0.046, 0, 0.47, 0, 0.014, chrome);
        b.box(0.062, 0.098, 0.012, 0, 0.48, -0.022, { c: "#e0352a", glow: 0.6, ink: "none" });
        b.box(0.062, 0.072, 0.012, 0, 0.58, -0.022, { c: "#ff9a3c", glow: 0.55, ink: "none" });
      });
    }
    k.write("b", "FIAT 500", 0.295, 0.672, 0.028, CHROME3, { gap: 0.3, lift: 6e-3 });
    k.pipes([-0.3], 0.285, -1.46, 0.024);
    k.patch("ct", [[0, 0.13], [0.385, 0.11], [0.395, -0.46], [0, -0.49]], ROOF, { lift: 6e-3 });
    for (const z of [-0.04, -0.18, -0.32]) k.ink("ct", [[0, z], [0.385, z - 6e-3]], { lift: 0.012 });
    b.bar([-0.38, -0.19, 0, 0.19, 0.38].map((x) => {
      const p = k.on("ct", x, -0.47);
      return [x, p[1] + 0.024, -0.48];
    }), 0.034, { c: ROOF, ink: "hull" }, 7);
    for (const s of [1, -1]) rod(b, [[s * 0.385, k.on("ct", 0.385, 0.1)[1] + 0.012, 0.11], [s * 0.395, k.on("ct", 0.395, -0.44)[1] + 0.012, -0.45]], 0.01, chrome);
    for (const s of [1, -1]) rod(b, [[s * 0.1, k.cab(0.63, 1)[1] + 0.016, 0.655], [s * 0.26, k.cab(0.44, 0.9)[1] + 0.02, 0.475]], 6e-3, { c: BLACK, ink: "none" });
    k.mirror(0.42, 1.015, 0.575, CHROME3);
  }
};

// src/world/cars/gwagon.ts
var G2 = "#4f5c46";
var PIT11 = "#17161d";
var CHROME4 = "#dfe3e8";
var CARBON6 = "#2b2933";
var DEEP = "#3c4636";
var gwagon = {
  id: "gwagon",
  name: "Mercedes G-Class",
  line: "V8 biturbo  /  585 hp",
  seat: { x: 0.37, y: 0.86, z: -0.06 },
  back: 0.35,
  hands: 0.46,
  rear: { x: [0.43, 0, -0.43], y: 0.9, z: -0.98, back: 0.34, legs: 0.62 },
  drive: { top: 29, push: 8, grip: 13, down: 0, sharp: 7, brake: 17, slide: 0.3, gears: 6 },
  voice: VOICES.gwagon,
  shape: {
    z0: -2.2,
    z1: 2.2,
    tuck: 0.985,
    w: [[-2.2, 0.835], [-2.14, 0.87], [0, 0.88], [1, 0.87], [2.1, 0.86], [2.17, 0.845], [2.2, 0.81]],
    mid: [[-2.2, 0.8], [2.2, 0.78]],
    low: [[-2.2, 0.52], [-1.8, 0.46], [0, 0.43], [1.8, 0.46], [2.2, 0.52]],
    sx: [[-2.2, 0.815], [-2.14, 0.85], [0, 0.86], [0.84, 0.85], [2.1, 0.835], [2.2, 0.795]],
    sy: [[-2.2, 1.215], [0.8, 1.215], [0.9, 1.15], [1.5, 1.135], [2.1, 1.1], [2.2, 1.06]],
    top: [[-2.2, 1.22], [0.8, 1.22], [0.9, 1.165], [2.1, 1.11], [2.2, 1.065]],
    square: [[-2.2, 9], [2.2, 8]],
    front: { z: 1.46, r: 0.405, w: 0.28, x: 0.815, gap: 0.07 },
    rear: { z: -1.43, r: 0.405, w: 0.28, x: 0.815, gap: 0.07 },
    house: {
      a: 0.9,
      c: -2.17,
      w: [[-2.17, 0.825], [0.7, 0.835], [0.82, 0.8], [0.9, 0.72]],
      h: [[-2.17, 1.25], [-2.08, 1.93], [-1, 1.985], [0.22, 1.975], [0.48, 1.93], [0.9, 1.235]],
      rail: [[-2.16, 0.805, 1.245], [-2.08, 0.75, 1.875], [-0.8, 0.75, 1.905], [0.22, 0.75, 1.9], [0.45, 0.75, 1.855], [0.86, 0.79, 1.255]],
      win: [[[-0.2, 0.05, 0.86], [0.38, 0.05, 0.86], [0.46, 0.05, 0.83], [0.7, 0.05, 0.22]], [[-1.04, 0.05, 0.86], [-0.36, 0.05, 0.86]], [[-1.98, 0.05, 0.86], [-1.2, 0.05, 0.86]]],
      screen: [0.475, 0.89],
      post: 0.07,
      crown: 9
    }
  },
  paint: { body: G2, seat: "#8a5532", dash: "#34313b", rim: "#3a3843" },
  wheels: wheels("#5b5965", { spokes: 5, size: 0.745, dish: 0.055, hub: CHROME4, side: "#23222b", ring: "#b9bdc6", arms: [[[0.14, -9, 0.06], [0.55, -14, 0.046], [0.99, -9, 0.06]], [[0.14, 9, 0.06], [0.55, 14, 0.046], [0.99, 9, 0.06]], [[0.14, 36, 0.05], [0.5, 32, 0.034], [0.99, 25, 0.05]], [[0.5, 40, 0.034], [0.99, 47, 0.05]]] }),
  draw(k) {
    const { b } = k, S2 = { c: G2, ink: "hull", ...gloss }, chrome = { c: CHROME4, ink: "hull", ...gloss };
    for (const s of [1, -1]) {
      for (const [z0, z1, x] of [[0.98, 2.06, 0.882], [-0.19, 0.76, 0.897], [-1.02, -0.21, 0.897], [-2.12, -1.04, 0.893]]) {
        b.box(0.032, 0.062, z1 - z0, s * x, 0.9, (z0 + z1) / 2, { c: CARBON6, ink: "thin", bottom: true });
        b.box(0.034, 0.014, z1 - z0 - 0.02, s * (x + 3e-3), 0.924, (z0 + z1) / 2, { c: CHROME4, ink: "none" });
      }
      for (const w of [k.s.front, k.s.rear]) {
        const R4 = w.r + 0.105;
        b.loft(Array.from({ length: 13 }, (_, i) => {
          const a = -0.16 + (Math.PI + 0.32) * i / 12, e2 = 0.16 * Math.abs(Math.sin(a * 2)), y = (r) => w.r + Math.sin(a) * (r + e2 * 0.1), z = (r) => w.z - Math.cos(a) * (r + e2 * 0.35);
          return [[s * 0.84, y(R4 + 0.05), z(R4 + 0.05)], [s * 0.975, y(R4 + 0.03), z(R4 + 0.03)], [s * 0.99, y(R4 - 5e-3), z(R4 - 5e-3)], [s * 0.985, y(R4 - 0.045), z(R4 - 0.045)], [s * 0.84, y(R4 - 0.04), z(R4 - 0.04)]];
        }), S2);
      }
      b.loft([[-0.86, 0.405], [0.86, 0.405]].map(([z, y]) => [[s * 0.86, y - 0.02, z], [s * 1, y - 0.02, z], [s * 1.005, y + 0.018, z], [s * 0.86, y + 0.04, z]]), { c: "#8d929c", top: CHROME4, ink: "hull" });
      for (let i = 0; i < 3; i++) b.box(0.014, 4e-3, 1.6, s * (0.915 + i * 0.03), 0.428, 0, { c: BLACK, ink: "none" });
      for (const z of [0.77, -0.2, -1.03]) k.ink("s", [[z, 0.5], [z, 1.205]], {});
      k.ink("s", [[0.77, 0.56], [-1, 0.56]], {});
      for (const z of [-0.1, -0.94]) {
        b.rbox(0.03, 0.055, 0.06, s * 0.89, 0.955, z - 0.02, 0.012, { c: CARBON6, ink: "thin" });
        b.rbox(0.034, 0.03, 0.17, s * 0.905, 0.97, z + 0.03, 0.012, { ...S2 });
      }
      for (const z of [0.745, -0.225]) for (const y of [0.7, 1.1]) b.cyl(0.019, 0.019, 0.075, s * 0.892, y, z, { c: G2, ink: "thin" }, 7);
      b.loft([[0.44, 1.875], [0.2, 1.93], [-0.8, 1.945], [-2.07, 1.905]].map(([z, y]) => [[s * 0.735, y - 0.03, z], [s * 0.785, y - 0.03, z], [s * 0.78, y + 5e-3, z], [s * 0.735, y + 0.012, z]]), { c: CARBON6, ink: "hull" });
      for (const x of [0.915, 0.965]) b.at(s * x, 0.36, -0.8, 0, () => {
        b.lathe([[0.024, 0], [0.03, 0], [0.03, 0.12], [0.024, 0.12]], 0, 0, 0, chrome, 12, false);
        b.lathe([[0.026, 0.02], [0, 0.02]], 0, 0, 0, { c: DARK, ink: "none" }, 10, false);
      }, 0, -s * H);
      b.box(6e-3, 0.03, 0.08, s * 0.88, 1.005, 0.93, { c: CHROME4, ink: "none" });
      k.ink("s", [[-1.5, 1], [-1.8, 1], [-1.8, 1.15], [-1.5, 1.15], [-1.5, 1]], {});
    }
    b.loft([[0.95, 0.02, 0.5], [1.3, 0.048, 0.52], [1.95, 0.04, 0.5], [2.13, 4e-3, 0.46]].map(([z, h, w]) => {
      const y = k.top(z);
      return [[-w, y - 0.01, z], [w, y - 0.01, z], [w * 0.9, y + h, z], [-w * 0.9, y + h, z]];
    }), S2);
    k.ink("t", [[0.74, 2.14], [0.74, 0.95]], {});
    k.tube("t", [[0.63, 2.08], [0.63, 1]], 0.012, { c: G2, ...gloss });
    for (const s of [1, -1]) {
      b.loft([[2.13, 0, 0.05], [2.06, 0.065, 0.062], [1.94, 0.078, 0.064], [1.84, 0.02, 0.055]].map(([z, h, w]) => [[s * 0.765 - w, 1.085, z], [s * 0.765 + w, 1.085, z], [s * 0.765 + w * 0.8, 1.1 + h, z], [s * 0.765 - w * 0.8, 1.1 + h, z]]), { c: "#eef1f4", ink: "hull", ...gloss });
      b.box(0.085, 0.018, 0.1, s * 0.765, 1.118, 2.02, { c: "#ffb347", glow: 0.4, ink: "none" });
    }
    k.dent("n", [[0, 0.75], [0.47, 0.75], [0.505, 0.79], [0.505, 1.01], [0.47, 1.035], [0, 1.035]], 0.05, PIT11, () => {
      for (const y of [0.8, 0.85, 0.9, 0.95]) k.tube("n", [[0, y], [0.49, y]], 6e-3, { c: "#34323d", ink: "none" });
    }, { wall: DEEP });
    {
      const r = 0.0105;
      rod(b, [[-0.47, 0.745, 2.205], [0.47, 0.745, 2.205], [0.507, 0.785, 2.205], [0.507, 1.012, 2.205], [0.47, 1.04, 2.205], [-0.47, 1.04, 2.205], [-0.507, 1.012, 2.205], [-0.507, 0.785, 2.205], [-0.47, 0.745, 2.205]], r, chrome);
    }
    for (let i = -7; i < 8; i++) if (Math.abs(i) > 1) b.rbox(0.019, 0.265, 0.028, i * 0.0625, 0.76, 2.195, 7e-3, chrome);
    disc(b, 0, 0.893, 2.205, 1, 0.128, CHROME4, gloss, 0.02);
    disc(b, 0, 0.893, 2.222, 1, 0.106, "#23222b", { ink: "none" }, 0.01);
    for (const a of [0, 2.094, 4.189]) {
      const u = Math.sin(a), v3 = Math.cos(a);
      plaque(b, 2.24, [[u * 0.112, 0.893 + v3 * 0.112], [v3 * 0.022, 0.893 - u * 0.022], [-v3 * 0.022, 0.893 + u * 0.022]], 0.012, { c: CHROME4, ink: "none" });
    }
    for (const s of [1, -1]) {
      disc(b, s * 0.695, 0.893, 2.185, 1, 0.15, G2, gloss, 0.02);
      disc(b, s * 0.695, 0.893, 2.203, 1, 0.128, "#23222b", {}, 0.02);
      disc(b, s * 0.695, 0.893, 2.222, 1, 0.112, "#fff8e8", { glow: 1, ink: "none" }, 0.012);
      disc(b, s * 0.695, 0.893, 2.238, 1, 0.09, "#39404a", { ink: "none" }, 0.01);
      disc(b, s * 0.695, 0.893, 2.25, 1, 0.046, "#eaf1f6", { glow: 0.75, ink: "thin" }, 0.018);
      b.box(0.15, 0.012, 0.01, s * 0.695, 0.887, 2.256, { c: "#fff8e8", glow: 0.9, ink: "none" });
    }
    k.ink("n", [[0, 0.715], [0.84, 0.715]], {});
    b.loft([[-0.955, 2.02], [-0.955, 2.16], [-0.86, 2.3], [-0.45, 2.345], [0.45, 2.345], [0.86, 2.3], [0.955, 2.16], [0.955, 2.02]].map(([x, z]) => [[x, 0.345, z - 0.16], [x, 0.345, z - 0.02], [x, 0.4, z + 5e-3], [x, 0.64, z + 5e-3], [x, 0.69, z - 0.03], [x, 0.69, z - 0.16]]), S2);
    b.box(0.78, 0.15, 0.014, 0, 0.415, 2.352, { c: PIT11, ink: "hull" });
    for (let i = 0; i < 12; i++) for (const d of [1, -1]) b.bar([[-0.36 + i * 0.0655 - d * 0.03, 0.425, 2.361], [-0.36 + i * 0.0655 + d * 0.03, 0.555, 2.361]], 35e-4, { c: MESH, ink: "none" }, 4);
    b.rbox(0.46, 0.11, 0.016, 0, 0.535, 2.362, 8e-3, { c: "#fbf3e4", ink: "thin" });
    for (let i = -2; i < 3; i++) b.box(0.038, 0.056, 4e-3, i * 0.072, 0.562, 2.372, { c: DARK, ink: "none" });
    for (const s of [1, -1]) {
      b.box(0.085, 0.225, 0.02, s * 0.475, 0.42, 2.345, chrome);
      b.at(s * 0.735, 0, 2.325, s * 0.11, () => {
        b.box(0.33, 0.205, 0.014, 0, 0.385, 0, { c: PIT11, ink: "hull" });
        for (const y of [0.435, 0.505]) b.box(0.32, 0.02, 0.03, 0, y, 6e-3, { c: CARBON6, ink: "thin" });
        b.box(0.045, 0.055, 0.02, 0.135, 0.455, 0.01, { c: "#fff1dc", glow: 0.5, ink: "thin" });
      });
    }
    b.loft([[-0.64, 2.28], [-0.56, 2.335], [0.56, 2.335], [0.64, 2.28]].map(([x, z]) => [[x, 0.305, z - 0.1], [x, 0.305, z], [x, 0.352, z + 0.02], [x, 0.36, z - 0.1]]), chrome);
    b.loft([[-0.955, -1.98], [-0.955, -2.16], [-0.88, -2.265], [0.88, -2.265], [0.955, -2.16], [0.955, -1.98]].map(([x, z]) => [[x, 0.365, z + 0.16], [x, 0.365, z + 0.02], [x, 0.41, z - 5e-3], [x, 0.61, z - 5e-3], [x, 0.655, z + 0.03], [x, 0.655, z + 0.16]]), S2);
    for (const s of [1, -1]) {
      const L = [[-0.125, -0.055], [0.125, -0.055], [0.125, 0.055], [-0.125, 0.055]].map(([x, y]) => [s * 0.705 + x, 0.765 + y, -2.222]);
      b.rbox(0.27, 0.13, 0.03, s * 0.705, 0.7, -2.205, 0.02, { c: "#5a1512", ink: "hull" });
      rod(b, [...L, L[0]], 0.0125, { c: TAIL, glow: 1, ink: "none" });
      b.box(0.12, 0.02, 8e-3, s * 0.705, 0.755, -2.222, { c: "#fff1dc", glow: 0.4, ink: "none" });
      b.box(0.22, 0.03, 0.01, s * 0.73, 0.56, -2.27, { c: "#c9281c", glow: 0.5, ink: "thin" });
      b.box(0.08, 0.165, 0.016, s * 0.44, 0.445, -2.268, chrome);
    }
    k.plateOn(0, 0.53, -2.276, 0.46, 0.11);
    b.box(1.1, 0.045, 0.14, 0, 0.33, -2.2, { c: "#8d929c", ink: "thin", bottom: true });
    b.polyline([[-0.66, 0.7, -2.212], [-0.66, 1.22, -2.212], [-0.64, 1.27, -2.185], [-0.6, 1.885, -2.1], [0.66, 1.885, -2.1], [0.7, 1.27, -2.185], [0.72, 1.22, -2.212], [0.72, 0.7, -2.212], [-0.66, 0.7, -2.212]]);
    for (const y of [0.88, 1.14]) b.rbox(0.12, 0.05, 0.035, -0.7, y, -2.212, 0.012, { ...S2 });
    b.rbox(0.105, 0.085, 0.024, 0.59, 0.905, -2.212, 0.012, { c: CARBON6, ink: "hull" });
    b.box(0.07, 0.022, 0.012, 0.59, 0.955, -2.228, chrome);
    k.write("b", "AMG", 0.575, 1.11, 0.05, CHROME4, { gap: 0.32 });
    k.write("b", "G 63", -0.575, 1.11, 0.05, CHROME4, { gap: 0.32 });
    b.at(0.04, 1.2, -2.2, 0, () => {
      b.lathe([[0.355, -0.02], [0.395, 0.02], [0.4, 0.15], [0.375, 0.195], [0, 0.195]], 0, 0, 0, { c: "#25242d", ink: "hull", ...gloss }, 30);
      b.lathe([[0.385, 0.135], [0.392, 0.165], [0.372, 0.205], [0.345, 0.2]], 0, 0, 0, chrome, 30, false);
      b.lathe([[0.35, 0.196], [0.335, 0.212], [0, 0.218]], 0, 0, 0, { ...S2, ink: "thin" }, 30);
      b.lathe([[0.07, 0.214], [0.064, 0.226], [0.052, 0.228]], 0, 0, 0, { c: CHROME4, ink: "none" }, 18, false);
    }, -H);
    for (const a of [0, 2.094, 4.189]) b.bar([[0.04, 1.2, -2.425], [0.04 + Math.sin(a) * 0.06, 1.2 + Math.cos(a) * 0.06, -2.423]], 75e-4, { c: CHROME4, ink: "none" }, 4);
    b.at(0, 1.6, -2.13, Math.PI, () => {
      b.rbox(1.2, 0.44, 0.02, 0, -0.1, 0, 0.01, { c: CARBON6, ink: "thin" });
      b.rbox(1.12, 0.37, 0.02, 0, -0.065, 6e-3, 9e-3, { c: "#55707c", ...gloss, ink: "none" });
      for (let i = 0; i < 5; i++) b.box(1.08, 4e-3, 4e-3, 0, -0.01 + i * 0.055, 0.018, { c: "#7f97a0", ink: "none" });
      b.rbox(0.44, 0.028, 0.03, 0, 0.3, 0.012, 0.01, { c: TAIL, glow: 0.55, ink: "hull" });
    }, -0.125);
    k.mirror(0.66, 1.355, 0.9, BLACK);
  }
};

// src/world/carModels.ts
var CARS = [chiron, jesko, aventador, f40, p1, gt3, gtr, mustang, formula, fiat, gwagon];

// src/world/letters.ts
var LETTERS = { A: ["00 03 14 23 20", "02 22"], B: ["00 04 14 23 12 02", "12 21 20 00"], C: ["24 04 00 20"], D: ["00 04 14 23 21 10 00"], E: ["24 04 00 20", "02 12"], F: ["00 04 24", "02 12"], G: ["24 04 00 20 22 12"], H: ["00 04", "20 24", "02 22"], I: ["10 14"], K: ["00 04", "24 02 20"], L: ["04 00 20"], M: ["00 04 12 24 20"], N: ["00 04 20 24"], O: ["00 04 24 20 00"], P: ["00 04 24 22 02"], R: ["00 04 24 22 02", "12 20"], S: ["24 04 02 22 20 00"], T: ["10 14", "04 24"], U: ["04 00 20 24"], V: ["04 10 24"], X: ["00 24", "04 20"], "0": ["00 04 24 20 00"], "1": ["10 14"], "2": ["04 24 22 02 00 20"], "7": ["04 24 10"], "8": ["00 04 24 20 00", "02 22"], "9": ["22 02 04 24 20 00"], J: ["24 20 00 01"], Q: ["00 04 24 20 00", "11 20"], W: ["04 00 12 20 24"], Z: ["04 24 00 20"], "3": ["04 24 20 00", "02 22"], "4": ["20 24 01 21"], "6": ["24 04 00 20 22 02"], Y: ["04 12 24", "12 10"], "5": ["24 04 02 22 20 00"], "-": ["02 22"] };

// src/world/mesh2d.ts
import * as THREE3 from "three";
function mesh2d(shape, L = 0.075) {
  const q = [];
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / L));
    for (let j = 0; j < n; j++) q.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
  });
  let tri = THREE3.ShapeUtils.triangulateShape(q.map((v3) => new THREE3.Vector2(v3[0], v3[1])), []);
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
      const e2 = [long(t[0], t[1]), long(t[1], t[2]), long(t[2], t[0])], n = +e2[0] + +e2[1] + +e2[2];
      if (!n) {
        out.push(t);
        continue;
      }
      if (n === 3) {
        const a = half(t[0], t[1]), b = half(t[1], t[2]), d = half(t[2], t[0]);
        out.push([t[0], a, d], [a, t[1], b], [d, b, t[2]], [a, b, d]);
        continue;
      }
      const o = n === 1 ? e2.indexOf(true) : (e2.indexOf(false) + 1) % 3, A = t[o], B3 = t[(o + 1) % 3], C5 = t[(o + 2) % 3], m = half(A, B3);
      if (n === 1) out.push([A, m, C5], [m, B3, C5]);
      else {
        const h = half(B3, C5);
        out.push([m, B3, h], [A, m, h], [A, h, C5]);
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
var BLACK2 = "#23222b";
var DARK2 = "#33313c";
var CARBON7 = "#302f3a";
var STEEL2 = "#8b91a0";
var CHROME5 = "#ccd1da";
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
var AXES = { s: [2, 1, 0, 1], n: [0, 1, 2, 1], b: [0, 1, 2, -1], t: [0, 2, 1, 1] };
var unit = (v3) => {
  const l = Math.hypot(v3[0], v3[1], v3[2]) || 1;
  return v3.map((q) => q / l);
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
      out.push(half[j].map((p, i) => p.map((v3, k) => {
        if (!s) return v3;
        if (k === axis) return v3 + (half[j + 1][i][k] - v3) * t;
        const w = half[j + 1][i][k];
        return v3 * (1 - u) + w * u + slope(j, i, k) * (t * t * t - 2 * t * t + t) + slope(j + 1, i, k) * (t * t * t - t * t);
      })));
    }
    this.P = out.map((p) => {
      const all = [...p, ...p.slice(1, -1).reverse().map((q) => [-q[0], q[1], q[2]])], c = all.length;
      return all.flatMap((b, i) => {
        if (round === 1) return [b];
        const a = all[(i + c - 1) % c], d = all[(i + 1) % c], e2 = all[(i + 2) % c];
        return Array.from({ length: round }, (_, s) => {
          const t = s / round;
          return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e2[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e2[k]) * t * t * t));
        });
      });
    });
    void n;
    const J = this.P.length, I = this.P[0].length;
    this.N = this.P.map((r, j) => r.map((p, i) => {
      const a = this.P[Math.max(0, j - 1)][i], b = this.P[Math.min(J - 1, j + 1)][i], c = r[(i + 1) % I], d = r[(i + I - 1) % I], u = [0, 1, 2].map((k) => b[k] - a[k]), v3 = [0, 1, 2].map((k) => c[k] - d[k]);
      let q = unit([u[1] * v3[2] - u[2] * v3[1], u[2] * v3[0] - u[0] * v3[2], u[0] * v3[1] - u[1] * v3[0]]);
      const mid = [0, 1, 2].map((k) => r.reduce((s, e2) => s + e2[k], 0) / I);
      if ((p[0] - mid[0]) * q[0] + (p[1] - mid[1]) * q[1] + (p[2] - mid[2]) * q[2] < 0) q = q.map((e2) => -e2);
      return q;
    }));
  }
  draw(b, k, cap) {
    b.loft(this.P, k, cap);
    return this;
  }
  hit(view, u, v3) {
    const { P: P2, N: N3 } = this, [A, B3, D, way] = AXES[view];
    let best = -1e9, p = null, n = [], near = 1e9, np = P2[0][0], nn = N3[0][0];
    for (let j = 0; j < P2.length - 1; j++) for (let i = 0, I = P2[0].length; i < I; i++) {
      const e2 = (i + 1) % I, q = [P2[j][i], P2[j][e2], P2[j + 1][e2], P2[j + 1][i]], m = [N3[j][i], N3[j][e2], N3[j + 1][e2], N3[j + 1][i]];
      {
        const d = (q[0][A] - u) ** 2 + (q[0][B3] - v3) ** 2;
        if (d < near - 1e-7 || d < near + 1e-7 && q[0][D] * way > np[D] * way) {
          near = d;
          np = q[0];
          nn = m[0];
        }
      }
      for (const [x, y, z] of [[0, 1, 2], [0, 2, 3]]) {
        const a = q[x], b = q[y], c = q[z], d = (b[B3] - c[B3]) * (a[A] - c[A]) + (c[A] - b[A]) * (a[B3] - c[B3]);
        if (Math.abs(d) < 1e-12) continue;
        const s = ((b[B3] - c[B3]) * (u - c[A]) + (c[A] - b[A]) * (v3 - c[B3])) / d, t = ((c[B3] - a[B3]) * (u - c[A]) + (a[A] - c[A]) * (v3 - c[B3])) / d, w = 1 - s - t;
        if (s < -1e-4 || t < -1e-4 || w < -1e-4) continue;
        const h = (a[D] * s + b[D] * t + c[D] * w) * way;
        if (h > best) {
          best = h;
          p = [0, 1, 2].map((k) => a[k] * s + b[k] * t + c[k] * w);
          n = unit([0, 1, 2].map((k) => m[x][k] * s + m[y][k] * t + m[z][k] * w));
        }
      }
    }
    if (D === 2) for (const j of [0, P2.length - 1]) {
      const r = P2[j], c = [0, 1, 2].map((k) => r.reduce((s, e2) => s + e2[k], 0) / r.length), dir = j ? Math.sign(P2[j][0][2] - P2[j - 1][0][2]) : Math.sign(P2[0][0][2] - P2[1][0][2]);
      if (dir !== way) continue;
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length], d = (b[B3] - c[B3]) * (a[A] - c[A]) + (c[A] - b[A]) * (a[B3] - c[B3]);
        if (Math.abs(d) < 1e-12) continue;
        const s = ((b[B3] - c[B3]) * (u - c[A]) + (c[A] - b[A]) * (v3 - c[B3])) / d, t = ((c[B3] - a[B3]) * (u - c[A]) + (a[A] - c[A]) * (v3 - c[B3])) / d, w = 1 - s - t;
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
    const f = this.out, e2 = 4e-3;
    return { p: [f(z, y), y, z], n: unit([1, -(f(z, y + e2) - f(z, y - e2)) / (2 * e2), -(f(z + e2, y) - f(z - e2, y)) / (2 * e2)]) };
  }
  /** Cuts the panel out, on both sides, with an edge `thick` deep. */
  draw(b, pts, k, o = {}) {
    mark(b, this, "s", pts, k.c, { ...k, ...o, line: k.ink !== "none", thick: o.thick ?? 0.016, lift: o.lift ?? 0 });
    return this;
  }
};
function spread(rows) {
  const ease = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t), R4 = rows.slice().sort((a, b) => a[0] - b[0]), at = (r, y) => {
    if (y >= r[0][0]) return r[0][1];
    for (let i = 1; i < r.length; i++) if (y >= r[i][0]) return ease(r[i][1], r[i - 1][1], (y - r[i][0]) / (r[i - 1][0] - r[i][0]));
    return r[r.length - 1][1];
  };
  return (z, y) => {
    if (z <= R4[0][0]) return at(R4[0][1], y);
    for (let i = 1; i < R4.length; i++) if (z <= R4[i][0]) return ease(at(R4[i - 1][1], y), at(R4[i][1], y), (z - R4[i - 1][0]) / (R4[i][0] - R4[i - 1][0]));
    return at(R4[R4.length - 1][1], y);
  };
}
function mark(b, on, view, pts, c, o = {}) {
  let P2 = pts, flips = [false, true];
  if (view !== "s" && Math.abs(pts[0][0]) < 1e-6 && Math.abs(pts[pts.length - 1][0]) < 1e-6) {
    P2 = [...pts, ...pts.slice(1, -1).reverse().map((q) => [-q[0], q[1]])];
    flips = [false];
  }
  if (o.only) flips = [o.only < 0];
  const { V, rim, tri } = mesh2d(o.round ? soft(P2) : P2, o.thick ? 0.05 : 0.026), S2 = V.map(([u, v3]) => {
    const m = view !== "s" && u < 0, h = on.hit(view, m ? -u : u, v3), s = m ? -1 : 1, n = [h.n[0] * s, h.n[1], h.n[2]], d = o.lift ?? 5e-3;
    return { p: [h.p[0] * s + n[0] * d, h.p[1] + n[1] * d, h.p[2] + n[2] * d], n };
  }), k = { ...o, c, ink: "none" };
  for (const f of flips) {
    const W5 = f ? S2.map(({ p, n }) => ({ p: [-p[0], p[1], p[2]], n: [-n[0], n[1], n[2]] })) : S2;
    b.patch(W5.map((r) => r.p), W5.map((r) => r.n), tri, k);
    const edge = W5.slice(0, rim);
    if (o.thick) {
      const low = edge.map(({ p, n }) => p.map((v3, i) => v3 - n[i] * o.thick)), N3 = edge.map((e2, i) => {
        const a = edge[(i + rim - 1) % rim].p, c2 = edge[(i + 1) % rim].p, t = [0, 1, 2].map((j) => c2[j] - a[j]), m = e2.n;
        return unit([t[1] * m[2] - t[2] * m[1], t[2] * m[0] - t[0] * m[2], t[0] * m[1] - t[1] * m[0]]);
      }), T2 = [];
      for (let i = 0; i < rim; i++) {
        const j = (i + 1) % rim;
        T2.push([i, j, i + rim], [j, j + rim, i + rim]);
      }
      b.patch([...edge.map((e2) => e2.p), ...low], [...N3, ...N3], T2, k);
      b.polyline(low, true, true);
    }
    if (o.line !== false) b.polyline(edge.map(({ p, n }) => p.map((v3, i) => v3 + n[i] * 1e-3)), true, !o.thick);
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
    const q = p.map((e2) => [e2[0] * s, e2[1], e2[2]]);
    if (c) b.bar(q, r, { c, ink: o.ink ?? "none", glow: o.glow }, 5, q.length);
    else b.polyline(q, false, true);
  }
}
function word(b, on, text, z, y, size, c, o = {}) {
  const step = size * 0.92, w = step * (text.length - 1);
  for (const s of o.only ? [o.only] : [1, -1]) [...text].forEach((l, i) => {
    for (const stroke of LETTERS[l] ?? []) {
      const p = stroke.split(" ").map((q) => {
        const v3 = (+q[1] / 4 - 0.5) * size, u = i * step - w / 2 + (+q[0] / 2 - 0.5) * size * 0.62 + v3 * (o.slant ?? 0.2);
        return [z - s * u, y + v3 + (o.tilt ?? 0) * u * s];
      });
      for (let j = 0; j < p.length - 1; j++) {
        const t = trace(on, "s", [p[j], p[j + 1]], o.lift ?? 3e-3).map((e2) => [e2[0] * s, e2[1], e2[2]]);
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
    else if (o.kind === "star") for (let i = 0; i < n; i++) b.at(0, 0, 0, 0, () => {
      b.loft([[0.03, 0.034, 0.026], [rim * 0.55, 0.026, 0.02], [rim + 4e-3, 0.012, 0.016]].map(([y, w, d]) => [[d, y, -w], [d, y, -w * 0.4], [d * 0.55, y, 0], [d, y, w * 0.4], [d, y, w], [-d, y, w], [-d, y, w * 0.4], [-d * 0.55, y, 0], [-d, y, -w * 0.4], [-d, y, -w]]), c);
      for (const s of [-1, 1]) for (const e2 of [-1, 1]) b.bar([[s * 0.027, 0.045, e2 * 0.024], [s * 0.022, rim * 0.55, e2 * 0.0185], [s * 0.017, rim - 4e-3, e2 * 9e-3]], 28e-4, bare("#c9ced6"), 4, 4);
    }, i / n * Math.PI * 2);
    else if (o.kind === "wire") for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, d = i % 2 ? 0.34 : -0.34, s = i % 4 < 2 ? 1 : -1;
      b.bar([[s * half * 0.62, Math.sin(a) * 0.036, Math.cos(a) * 0.036], [0, Math.sin(a + d) * rim, Math.cos(a + d) * rim]], 42e-4, bare(o.spoke ?? CHROME5), 3);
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
function brake(b, { z, r }, x, size, bell = CARBON7) {
  const s = Math.sign(x) || 1;
  b.at(x, r, z, 0, () => {
    b.lathe([[size * 0.66, -3e-3], [size, -3e-3], [size, 3e-3], [size * 0.66, 3e-3], [size * 0.66, -3e-3]], 0, 0, 0, hull("#aeb3bd"), 26, false);
    b.lathe([[size * 0.7, 35e-4], [size * 0.4, 0.01], [0.03, 0.01]], 0, 0, 0, bare(bell), 16);
  }, 0, -s * H2);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, q = size * (i % 2 ? 0.76 : 0.9);
    b.ball(2e-3, 65e-4, 65e-4, x + s * 35e-4, r + Math.sin(a) * q, z + Math.cos(a) * q, bare(BLACK2), 0, 4);
  }
}
var forkAt = (F7, y) => F7.front.z + (y - F7.front.r) * F7.rake.z / F7.rake.y;
function fork(b, F7, x, top, o) {
  const r = F7.front.r, m = o.at ?? 0.56, t = o.thick ?? 0.027, Z = (y, d = 0) => forkAt(F7, y) - d;
  for (const s of [-1, 1]) {
    b.bar([[s * x, top, Z(top)], [s * x, m, Z(m)]], o.flip ? t * 0.72 : t, shine(o.flip ? CHROME5 : o.high), 9);
    b.bar([[s * x, m + 0.02, Z(m + 0.02)], [s * x, r - 0.01, Z(r - 0.01)]], o.flip ? t : t * 0.7, shine(o.flip ? o.high : o.low ?? "#c9ced6"), 9);
    if (o.boot) b.bar([[s * x, m + 0.14, Z(m + 0.14)], [s * x, m - 0.02, Z(m - 0.02)]], t * 1.15, hull(o.boot), 8);
    b.rbox(0.04, 0.085, 0.066, s * x, r - 0.045, Z(r) - 4e-3, 0.015, hull(o.flip ? o.high : CARBON7));
    if (o.caliper) b.rbox(0.034, 0.095, 0.058, s * (x - 6e-3), r + 0.045, Z(r) - 0.116, 0.014, hull(o.caliper));
  }
  for (const y of [top - 0.02, Math.min(top - 0.2, 0.7)]) b.at(0, y, Z(y), 0, () => b.box(x * 2 + 0.05, 0.026, 0.07, 0, -0.013, 0, { c: "#4b4a57", top: "#6d7280", ink: "thin" }), Math.atan2(-F7.rake.z, F7.rake.y));
}
function bars(b, F7, via, o = {}) {
  const G4 = F7.grip, tube = shine(o.c ?? IRON);
  for (const s of [-1, 1]) {
    b.bar([...via.map(([x, y, z]) => [s * x, y, z]), [s * (G4.x - 0.05), G4.y, G4.z + 0.028]], o.r ?? 0.0125, tube, 7);
    const p = (t) => [s * (G4.x + 0.062 * t), G4.y - 1e-3 * t, G4.z - 0.034 * t];
    b.bar([p(-1), p(1)], 0.0195, hull(o.grip ?? BLACK2), 9);
    b.bar([p(0.98), p(1.14)], 0.0215, hull(o.c ?? STEEL2), 9);
    b.rbox(0.034, 0.03, 0.04, s * (G4.x - 0.095), G4.y - 0.016, G4.z + 0.055, 0.01, hull(BLACK2));
    b.bar([[s * (G4.x - 0.09), G4.y - 0.01, G4.z + 0.085], [s * (G4.x - 0.03), G4.y - 0.01, G4.z + 0.082], [s * (G4.x + 0.062), G4.y - 0.018, G4.z + 0.03]], 65e-4, hull("#aeb3bd"), 5);
    if (o.mirror) {
      const h = o.lift ?? 0.16;
      b.bar([[s * (G4.x - 0.08), G4.y + 0.01, G4.z + 0.045], [s * (G4.x - 0.02), G4.y + h * 0.7, G4.z + 0.075], [s * (G4.x + 0.035), G4.y + h, G4.z + 0.07]], 65e-4, hull(o.mirror), 5);
      b.at(s * (G4.x + 0.045), G4.y + h + 0.012, G4.z + 0.062, s * 0.1, () => {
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
  const n = o.n ?? 11, R4 = r + gap, deep = o.deep ?? 0.05;
  b.loft(Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), q = a + (c - a) * t, u = w * (1 - (o.taper ?? 0.25) * Math.abs(2 * t - 1) ** 3), C5 = Math.cos(q), S2 = Math.sin(q), at = (x, d) => [x, r + S2 * (R4 + d), z + C5 * (R4 + d)];
    return [at(-u, -deep), at(-u * 0.92, 0), at(-u * 0.5, 0.02), at(0, 0.026), at(u * 0.5, 0.02), at(u * 0.92, 0), at(u, -deep), at(u * 0.9, -deep), at(u * 0.8, -0.012), at(0, 0.01), at(-u * 0.8, -0.012), at(-u * 0.9, -deep)];
  }), k);
}
function pegs(b, F7, from, c = CARBON7) {
  const P2 = F7.peg;
  for (const s of [-1, 1]) {
    b.bar([[s * from[0], from[1], from[2]], [s * (P2.x - 0.06), P2.y - 0.012, P2.z]], 0.014, hull(c), 6);
    b.bar([[s * (P2.x - 0.06), P2.y - 0.012, P2.z], [s * (P2.x + 0.06), P2.y - 0.018, P2.z]], 0.013, hull(BLACK2), 6);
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
var prop = (b, F7, c = BLACK2) => {
  const s = F7.stand;
  b.bar([[s.x, s.y, s.z], [s.x + 0.1, 0.06, s.z + 0.01], [s.x + 0.125, 0.012, s.z + 0.07]], 0.013, hull(c), 6);
};

// src/world/bikeFrame.ts
import * as THREE4 from "three";
var STEM = new THREE4.Vector3(0, 0.86, 0.41);
var RAKE = new THREE4.Vector3(0, 0.56, -0.3).normalize();
var WHEELS = { front: { z: 0.74, r: 0.3 }, rear: { z: -0.7, r: 0.32 } };
var STAND = new THREE4.Vector3(0.12, 0.25, -0.1);
var SADDLE = { y: 0.815, z: -0.27 };
var GRIP = { x: 0.335, y: 0.905, z: 0.235 };
var PEG = { x: 0.215, y: 0.37, z: -0.3 };
var PILLION = { y: 0.95, z: -0.6 };
var SUPER = { stem: STEM, rake: RAKE, ...WHEELS, stand: STAND, saddle: SADDLE, grip: GRIP, peg: PEG, pillion: PILLION, lean: 0.72, hang: 0.9 };
function frameOf(o) {
  const y = 0.84;
  return { ...o, stand: new THREE4.Vector3(...o.stand), rake: new THREE4.Vector3(0, 1, -o.slant).normalize(), stem: new THREE4.Vector3(0, y, o.front.z - (y - o.front.r) * o.slant - 0.03) };
}
var v = new THREE4.Vector3();

// src/world/superbike.ts
var PART = { BODY: 0, BARS: 1, FRONT: 2, REAR: 3, STAND: 4 };

// src/world/bikes/design.ts
var both = (f) => {
  f(1);
  f(-1);
};

// src/world/bikes/gs.ts
var F = frameOf({ slant: 0.48, front: { z: 0.8, r: 0.335 }, rear: { z: -0.72, r: 0.325 }, stand: [0.15, 0.3, -0.06], saddle: { y: 0.835, z: -0.23 }, grip: { x: 0.385, y: 1.15, z: 0.235 }, peg: { x: 0.225, y: 0.39, z: -0.17 }, pillion: { y: 0.915, z: -0.56 }, lean: 0.16, hang: 0.12 });
var W2 = "#f1eee7";
var B2 = "#2456b8";
var R2 = "#d3352c";
var RIM2 = "#d9a032";
var SMOKE = "#34333d";
var SILVER = "#bfc3cb";
var PIT12 = "#17161d";
var gs = { id: "gs", name: "BMW R 1250 GS", line: "Boxer twin  /  goes anywhere", frame: F, tune: { top: 0.9, push: 0.92, lean: -0.06, quick: 0.92, dirt: 0.65 }, voice: VOICES.gs, build(on) {
  const white = shine(W2), smoke = hull(SMOKE), silver = shine(SILVER), black = hull(BLACK2), rims = { rim: RIM2, kind: "wire", n: 32, spoke: "#c3c7cf" };
  on(PART.FRONT, (b) => {
    wheel(b, F.front, 0.06, { ...rims, tyre: 0.078 });
    both((s) => brake(b, F.front, s * 0.066, 0.155));
    across(b, -0.05, 0.05, F.front.r, F.front.z, 0.036, hull(DARK2), 0.036, 12);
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
      b.bar([[s * 0.387, 0.47, 0.125], [s * 0.388, 0.425, 0.175]], 45e-4, bare(B2), 4);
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
    across(b, 0.17, 0.176, F.rear.r, F.rear.z, 0.046, hull(DARK2), 0.042, 14);
    b.bar([[0.14, 0.48, -0.26], [0.155, 0.42, -0.66]], 0.014, black, 6);
    shock(b, [0, 0.76, -0.24], [0.03, 0.44, -0.36], 0.038, "#e8e2d4");
    b.bar([[-0.05, 0.195, -0.02], [-0.1, 0.22, -0.16], [-0.165, 0.32, -0.32], [-0.185, 0.4, -0.46]], 0.033, shine("#b9a79a"), 11);
    {
      const f = (t2) => [-0.19 - 0.03 * t2, 0.405 + 0.235 * t2, -0.455 - 0.43 * t2], box = (t2, w, h) => {
        const [x, y, z] = f(t2), c = 0.878, d = 0.479;
        return [[-1, 0.45], [-0.55, 1], [0.55, 1], [1, 0.45], [1, -0.55], [0.45, -1], [-0.45, -1], [-1, -0.55]].map(([a, e2]) => [x + a * w, y + e2 * h * c, z + e2 * h * d]);
      };
      b.loft([box(0, 0.036, 0.036), box(0.1, 0.058, 0.066), box(0.72, 0.066, 0.078)], silver);
      b.loft([box(0.72, 0.067, 0.079), box(0.96, 0.064, 0.072), box(1.02, 0.05, 0.054)], hull("#4b4a55"));
      b.loft([box(1.02, 0.032, 0.036), box(1.03, 0.032, 0.036)], bare(PIT12));
      b.loft([box(0.3, 0.06, 0), box(0.66, 0.068, 0)].map((r, i) => r.slice(0, 4).map((p, j) => [p[0] - 0.012, p[1] + (j < 2 ? 0.03 : -0.03) + i * 2e-3, p[2]])), smoke);
    }
    const t = (z, top, w, bot) => [z, [[0, top], [w * 0.5, top - 6e-3], [w * 0.9, top - 0.045], [w, top - 0.12], [w * 0.86, bot + 0.02], [w * 0.55, bot], [0, bot]]];
    const tank = new Form([t(0.48, 0.99, 0.11, 0.83), t(0.36, 1.062, 0.188, 0.76), t(0.2, 1.094, 0.218, 0.71), t(0.04, 1.052, 0.2, 0.69), t(-0.07, 0.95, 0.136, 0.7), t(-0.15, 0.865, 0.092, 0.74)], 3, 3).draw(b, white);
    mark(b, tank, "t", [[0, 0.4], [0.07, 0.38], [0.1, 0.25], [0.135, 0.13], [0.15, 0.03], [0.11, -0.04], [0.07, -0.11], [0, -0.13]], B2, { ...shine(B2), ink: "none", line: false, lift: 4e-3 });
    line(b, tank, "s", [[0.42, 1], [0.28, 1.048], [0.16, 1.035], [0.06, 0.99]], R2, 8e-3, { round: true });
    word(b, tank, "R1250", 0.215, 1, 0.03, R2, { slant: 0.35, weight: 0.14 });
    word(b, tank, "GS", 0.06, 0.895, 0.105, "#aeb3bd", { slant: 0.3, weight: 0.12 });
    b.at(0, 1.092, 0.2, 0, () => b.cyl(0.036, 0.034, 0.012, 0, 0, 0, hull(DARK2), 14));
    const beak = new Form([[1.06, [[0, 0.792], [0.016, 0.79], [0.024, 0.783], [0.018, 0.776], [0, 0.775]]], [0.98, [[0, 0.846], [0.06, 0.84], [0.082, 0.822], [0.06, 0.808], [0, 0.806]]], [0.84, [[0, 0.912], [0.085, 0.904], [0.116, 0.876], [0.085, 0.852], [0, 0.848]]], [0.68, [[0, 0.965], [0.105, 0.956], [0.148, 0.915], [0.11, 0.88], [0, 0.872]]], [0.54, [[0, 0.995], [0.125, 0.99], [0.186, 0.94], [0.15, 0.88], [0, 0.868]]], [0.42, [[0, 1], [0.13, 1.01], [0.2, 0.955], [0.17, 0.88], [0, 0.86]]]]).draw(b, white);
    line(b, beak, "s", [[0.98, 0.828], [0.84, 0.884], [0.68, 0.925], [0.54, 0.95]], B2, 9e-3, { round: true });
    line(b, beak, "s", [[0.9, 0.872], [0.74, 0.925], [0.6, 0.958]], R2, 6e-3, { round: true });
    b.loft([[1.105, 0.752, 0.01], [1, 0.795, 0.07], [0.85, 0.842, 0.1], [0.7, 0.868, 0.125]].map(([z, y, w]) => [[-w, y, z], [0, y + 6e-3, z], [w, y, z], [w * 0.9, y - 0.014, z], [-w * 0.9, y - 0.014, z]]), black);
    const sh = new Sheet(spread([[0.64, [[0.92, 0.15], [0.76, 0.165]]], [0.44, [[0.97, 0.196], [0.84, 0.236], [0.66, 0.212], [0.44, 0.17]]], [0.18, [[0.92, 0.214], [0.78, 0.222], [0.62, 0.185]]]]));
    sh.draw(b, [[0.6, 0.88], [0.48, 0.95], [0.38, 0.945], [0.25, 0.86], [0.16, 0.74], [0.2, 0.64], [0.3, 0.64], [0.42, 0.74], [0.56, 0.79]], smoke, { thick: 0.03 });
    sh.draw(b, [[0.62, 0.8], [0.56, 0.785], [0.42, 0.735], [0.345, 0.66], [0.325, 0.47], [0.37, 0.425], [0.5, 0.6], [0.63, 0.72]], silver, { thick: 0.025 });
    mark(b, sh, "s", [[0.56, 0.865], [0.47, 0.88], [0.44, 0.83], [0.53, 0.8]], PIT12, {});
    for (const [z, y] of [[0.56, 0.75], [0.4, 0.69], [0.38, 0.5]]) mark(b, sh, "s", [[z - 6e-3, y - 6e-3], [z + 6e-3, y - 6e-3], [z + 6e-3, y + 6e-3], [z - 6e-3, y + 6e-3]], DARK2, { line: false });
    {
      const c = [0.335, 0.835], disc2 = (r, a0 = 0, a1 = 6.2832, n = 20) => Array.from({ length: n }, (_, i) => {
        const a = a0 + (a1 - a0) * i / (a1 - a0 > 6 ? n : n - 1);
        return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
      });
      mark(b, sh, "s", disc2(0.036), "#1d1c24", { lift: 6e-3 });
      mark(b, sh, "s", disc2(0.026), W2, { line: false, lift: 8e-3 });
      for (const a of [0, Math.PI]) mark(b, sh, "s", [c, ...disc2(0.025, a, a + Math.PI / 2, 7)], "#3a86d8", { line: false, lift: 0.01 });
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
        b.lathe([[0.034, -0.04], [0.036, 0], [0.03, 0.012], [0, 0.016]], 0, 0, 0, hull(DARK2), 14);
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
    b.rbox(0.13, 0.045, 0.05, 0, 0.87, -0.93, 0.012, hull(TAIL2, { glow: 0.55 }));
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
    bars(b, F, [[0.05, 1, forkAt(F, 1)], [0.1, 1.1, 0.42], [0.24, 1.15, 0.3]], { c: "#8d929c", mirror: BLACK2, guard: W2, lift: 0.19 });
    b.rbox(0.16, 0.1, 0.02, 0, 1.06, 0.455, 0.01, black);
  });
  on(PART.STAND, (b) => prop(b, F));
} };

// src/world/bikes/ktm.ts
var F2 = frameOf({ slant: 0.48, front: { z: 0.8, r: 0.35 }, rear: { z: -0.69, r: 0.34 }, stand: [0.12, 0.36, -0.1], saddle: { y: 0.915, z: -0.18 }, grip: { x: 0.375, y: 1.205, z: 0.285 }, peg: { x: 0.205, y: 0.42, z: -0.16 }, pillion: { y: 0.955, z: -0.5 }, lean: 0.22, hang: -0.55 });
var O2 = "#f26a1b";
var W3 = "#f7f4ee";
var ALU = "#b9bec8";
var PIT13 = "#17161d";
var ktm = { id: "ktm", name: "KTM 450 SX-F", line: "Motocross  /  one cylinder, 63 hp", frame: F2, tune: { top: 0.78, push: 1.05, lean: -0.02, quick: 1.35, dirt: 0.92 }, voice: VOICES.ktm, build(on) {
  const orange = shine(O2), white = shine(W3), black = hull(BLACK2), alu = shine(ALU), rims = { rim: "#23222b", kind: "wire", n: 36, spoke: "#3a3943", knob: true };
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
      across(b, 0.074, 0.0745, F2.rear.r + Math.sin(a) * 0.072, F2.rear.z + Math.cos(a) * 0.072, 0.02, bare(PIT13), 0.02, 8);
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
      b.ball(5e-3, 8e-3, 8e-3, -0.128, 0.455 + Math.sin(a) * 0.072, 0.025 + Math.cos(a) * 0.072, bare(DARK2), 0, 4);
    }
    across(b, 0.095, 0.118, 0.4, 0.03, 0.07, hull("#9ba0ab"), 0.06, 18);
    barrel(b, 0, 0.46, 0.075, 0.1, 0.175, 0.195, 0.18, { fin: "#aab0bc", core: "#6d7280", head: "#8b8f9b", n: 6 });
    b.rbox(0.15, 0.05, 0.165, 0, 0.69, 0.1, 0.018, black);
    for (const s of [1, -1]) b.ball(0.014, 0.01, 0.01, s * 0.07, 0.7, 0.105, bare(O2), 0, 5);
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
    shock(b, [0, 0.8, -0.16], [0, 0.42, -0.26], 0.038, W3, "#d9a441");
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
      b.loft([ring(1, 0.026), ring(1.012, 0.026)], bare(PIT13));
    }
    both((s) => {
      b.rbox(0.05, 0.24, 0.11, s * 0.115, 0.58, 0.345, 0.012, hull("#5a5f6d"));
      const L = new Sheet(() => 0.165);
      L.draw(b, [[0.445, 0.79], [0.42, 0.58], [0.37, 0.57], [0.33, 0.68], [0.235, 0.76], [0.3, 0.79]], black, { thick: 0.04, only: s });
      for (let i = 0; i < 4; i++) line(b, L, "s", [[0.425 - i * 8e-3, 0.74 - i * 0.042], [0.345 - i * 0.012, 0.725 - i * 0.036]], "#4b4a57", 4e-3, { only: s });
      word(b, L, "KTM", 0.345, 0.752, 0.034, W3, { only: s, weight: 0.15 });
    });
    body(b, [[0.4, [[0, 0.985], [0.04, 0.98], [0.058, 0.945], [0.05, 0.87], [0, 0.86]]], [0.29, [[0, 1.005], [0.065, 1], [0.095, 0.95], [0.09, 0.83], [0, 0.82]]], [0.14, [[0, 0.98], [0.075, 0.975], [0.108, 0.93], [0.1, 0.81], [0, 0.8]]], [0, [[0, 0.93], [0.07, 0.925], [0.095, 0.89], [0.085, 0.81], [0, 0.8]]]], hull("#3a3943"));
    b.cyl(0.034, 0.03, 0.045, 0, 1, 0.225, black, 14);
    const sh = new Sheet(spread([[0.5, [[0.98, 0.105], [0.8, 0.135]]], [0.34, [[0.98, 0.12], [0.86, 0.188], [0.74, 0.18]]], [0.1, [[0.95, 0.105], [0.84, 0.142], [0.72, 0.128]]], [-0.2, [[0.92, 0.1], [0.82, 0.112]]]]));
    sh.draw(b, [[0.29, 0.975], [0.4, 0.9], [0.5, 0.795], [0.4, 0.785], [0.2, 0.757], [0.09, 0.742], [-0.06, 0.8], [-0.19, 0.84], [-0.06, 0.905], [0.12, 0.94]], white, { thick: 0.018 });
    for (const q of [[[0.3, 0.962], [0.4, 0.89], [0.36, 0.868], [0.23, 0.94]], [[0.49, 0.8], [0.43, 0.858], [0.33, 0.815], [0.37, 0.792]], [[0.18, 0.93], [0.29, 0.86], [0.235, 0.842], [0.1, 0.915]], [[0.06, 0.895], [0.19, 0.824], [0.12, 0.808], [-0.03, 0.88]], [[0.1, 0.795], [0.2, 0.79], [0.17, 0.764], [0.08, 0.77]]]) mark(b, sh, "s", q, O2, { line: false });
    word(b, sh, "450", 0.25, 0.905, 0.034, DARK2, { tilt: -0.3, weight: 0.15 });
    const seat = body(b, [[0.17, [[0, 1], [0.032, 0.995], [0.048, 0.97], [0.04, 0.94], [0, 0.935]]], [0.04, [[0, 0.945], [0.066, 0.94], [0.084, 0.91], [0.07, 0.875], [0, 0.87]]], [-0.14, [[0, 0.925], [0.09, 0.92], [0.106, 0.888], [0.08, 0.855], [0, 0.85]]], [-0.38, [[0, 0.94], [0.092, 0.935], [0.106, 0.905], [0.08, 0.872], [0, 0.87]]], [-0.62, [[0, 0.962], [0.066, 0.957], [0.078, 0.942], [0.06, 0.925], [0, 0.92]]]], hull("#2b2a33", { top: "#3b3a45" }));
    line(b, seat, "s", [[0.04, 0.905], [-0.14, 0.88], [-0.38, 0.896], [-0.6, 0.935]], O2, 4e-3, { round: true });
    const sp = new Sheet(spread([[-0.1, [[0.9, 0.112], [0.6, 0.112]]], [-0.35, [[0.93, 0.108], [0.78, 0.15], [0.6, 0.142]]], [-0.6, [[0.96, 0.08], [0.84, 0.112], [0.74, 0.112]]]]));
    sp.draw(b, [[-0.09, 0.845], [-0.15, 0.8], [-0.12, 0.72], [-0.165, 0.595], [-0.21, 0.59], [-0.37, 0.7], [-0.54, 0.82], [-0.56, 0.905], [-0.38, 0.88]], white, { thick: 0.018 });
    mark(b, sp, "s", [[-0.11, 0.838], [-0.3, 0.852], [-0.47, 0.892], [-0.55, 0.9], [-0.44, 0.868], [-0.3, 0.83], [-0.16, 0.812]], O2, { line: false });
    word(b, sp, "45", -0.34, 0.77, 0.075, DARK2, { weight: 0.15, slant: 0.1 });
    b.ball(4e-3, 9e-3, 9e-3, 0.15, 0.72, -0.2, bare(DARK2), 0, 5);
    b.ball(4e-3, 9e-3, 9e-3, -0.15, 0.72, -0.2, bare(DARK2), 0, 5);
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
      b.extrude([[-0.09, 0.09], [0.09, 0.09], [0.096, 0.125], [-0.096, 0.125]], 4e-3, 0, 0, 0.013, bare(O2));
      const d = { ...bare(DARK2) };
      for (const q of [[[-0.018, -0.075], [-0.018, 0.06], [-0.066, -0.03], [0, -0.03]], [[0.07, 0.06], [0.022, 0.06], [0.022, 0], [0.055, 2e-3], [0.068, -0.03], [0.055, -0.07], [0.02, -0.072]]]) for (let i = 0; i < q.length - 1; i++) b.bar([[q[i][0], q[i][1], 0.013], [q[i + 1][0], q[i + 1][1], 0.013]], 0.01, d, 5);
    }, -0.38);
    bars(b, F2, [[0.035, 1.11, Z(1.08)], [0.1, 1.16, 0.42], [0.22, 1.205, 0.345]], { c: "#4a4954", guard: O2, r: 0.0145 });
    b.rbox(0.2, 0.05, 0.05, 0, 1.14, 0.4, 0.02, orange);
    b.bar([[-0.14, 1.168, 0.4], [0.14, 1.168, 0.4]], 0.01, black, 6);
  });
  on(PART.STAND, (b) => prop(b, F2, "#8d929c"));
} };

// src/world/bikes/panigale.ts
var F3 = frameOf({ slant: 0.45, front: { z: 0.72, r: 0.3 }, rear: { z: -0.73, r: 0.33 }, stand: [0.12, 0.25, -0.1], saddle: { y: 0.825, z: -0.26 }, grip: { x: 0.335, y: 0.895, z: 0.24 }, peg: { x: 0.215, y: 0.39, z: -0.31 }, pillion: { y: 0.955, z: -0.56 }, lean: 0.74, hang: 1 });
var R3 = "#d81f26";
var W4 = "#f6f0e6";
var SILVER2 = "#c3c7cf";
var PIT14 = "#17161d";
var BRONZE = "#8d7a55";
var GLASS = "#a9bcc6";
var panigale = { id: "panigale", name: "Ducati Panigale V4", line: "V4 superbike  /  214 hp", frame: F3, tune: { top: 1.12, push: 1.12, lean: 0.05, quick: 1.15, dirt: 0 }, voice: VOICES.panigale, build(on) {
  const red = shine(R3), black = hull(BLACK2), rims = { rim: "#26252e", kind: "cast", n: 5, spoke: "#2f2e38" };
  on(PART.FRONT, (b) => {
    wheel(b, F3.front, 0.06, rims);
    both((s) => brake(b, F3.front, s * 0.066, 0.165));
  });
  on(PART.REAR, (b) => {
    wheel(b, F3.rear, 0.1, rims);
    across(b, -0.088, -0.104, F3.rear.r, F3.rear.z, 0.034, hull(SILVER2), 0.03, 8);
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
        b.ball(6e-3, 8e-3, 8e-3, s * 0.207, 0.385 + Math.sin(a) * 0.077, -0.045 + Math.cos(a) * 0.077, bare(PIT14), 0, 4);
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
    pan.draw(b, [[-0.3, 0.345], [-0.15, 0.325], [-0.07, 0.225], [0.1, 0.145], [-0.1, 0.14], [-0.3, 0.18], [-0.445, 0.255], [-0.42, 0.315]], shine(SILVER2), { thick: 0.05 });
    line(b, pan, "s", [[-0.14, 0.31], [-0.4, 0.25]], null);
    both((s) => b.at(s * 0.105, 0.262, -0.438, 0, () => {
      b.rbox(0.06, 0.07, 0.03, 0, -0.035, 0, 0.018, hull("#8f8b9c"));
      b.rbox(0.044, 0.05, 0.01, 0, -0.025, -0.014, 0.014, bare(PIT14));
    }, 0.25));
    b.loft([[0.13, 0.225, 0.1], [-0.16, 0.2, 0.12], [-0.42, 0.285, 0.09]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - 0.05, z], [-w, y - 0.05, z]]), hull("#77737f"));
    const side = new Sheet(spread([[0.7, [[0.8, 0.196], [0.7, 0.17], [0.6, 0.125]]], [0.42, [[0.82, 0.205], [0.66, 0.236], [0.5, 0.232], [0.3, 0.208], [0.14, 0.11]]], [0.1, [[0.76, 0.18], [0.6, 0.216], [0.4, 0.206], [0.25, 0.172], [0.14, 0.085]]], [-0.1, [[0.72, 0.15], [0.55, 0.188], [0.3, 0.172], [0.16, 0.095]]]]));
    side.draw(b, [[0.7, 0.74], [0.69, 0.64], [0.56, 0.59], [0.47, 0.545], [0.425, 0.47], [0.415, 0.3], [0.345, 0.14], [0.15, 0.145], [-0.045, 0.16], [-0.1, 0.23], [-0.02, 0.28], [0.055, 0.33], [0.075, 0.42], [0.045, 0.5], [-0.03, 0.54], [-0.06, 0.64], [0.04, 0.705], [0.2, 0.735], [0.4, 0.8], [0.58, 0.81]], red, { thick: 0.03 });
    for (const d of [0, 0.105]) mark(b, side, "s", [[0.4 - d, 0.712 - d * 0.15], [0.345 - d, 0.7 - d * 0.15], [0.335 - d, 0.64 - d * 0.15], [0.38 - d, 0.56 - d * 0.15], [0.415 - d, 0.525 - d * 0.15], [0.395 - d, 0.62 - d * 0.15]], PIT14, { round: true });
    mark(b, side, "s", [[0.16, 0.712], [0.02, 0.682], [-0.035, 0.64], [0.02, 0.64], [0.14, 0.67]], PIT14, {});
    line(b, side, "s", [[0.69, 0.65], [0.52, 0.66], [0.3, 0.5], [0.06, 0.47]], null, 0, { round: true });
    mark(b, side, "s", [[0.4, 0.222], [0.345, 0.145], [0.15, 0.15], [-0.04, 0.165], [-0.07, 0.185], [0.18, 0.19]], W4, { line: false });
    word(b, side, "DUCATI", 0.215, 0.268, 0.056, W4, { weight: 0.13 });
    word(b, side, "V4R", 0.555, 0.7, 0.026, W4);
    b.loft([[0.36, 0.17, 0.1, 0.135], [0.15, 0.145, 0.1, 0.125], [-0.05, 0.165, 0.1, 0.135]].map(([z, y, w, l]) => [[-w, y + 0.04, z], [w, y + 0.04, z], [w * 0.8, l, z], [-w * 0.8, l, z]]), red);
    const nose = new Form([[0.865, [[0, 0.748], [0.02, 0.745], [0.036, 0.733], [0.042, 0.716], [0.034, 0.7], [0.018, 0.691], [0, 0.689]]], [0.825, [[0, 0.8], [0.06, 0.795], [0.1, 0.78], [0.116, 0.752], [0.096, 0.712], [0.05, 0.684], [0, 0.675]]], [0.74, [[0, 0.868], [0.09, 0.862], [0.155, 0.846], [0.182, 0.8], [0.164, 0.735], [0.09, 0.676], [0, 0.656]]], [0.64, [[0, 0.915], [0.1, 0.922], [0.178, 0.906], [0.208, 0.845], [0.19, 0.758], [0.1, 0.672], [0, 0.65]]], [0.52, [[0, 0.92], [0.11, 0.972], [0.182, 0.962], [0.214, 0.884], [0.2, 0.785], [0.11, 0.69], [0, 0.67]]], [0.41, [[0, 0.9], [0.118, 1.02], [0.168, 1.005], [0.2, 0.905], [0.194, 0.805], [0.11, 0.7], [0, 0.68]]]]).draw(b, red, "#1d1c24");
    mark(b, nose, "n", [[0.026, 0.722], [0.062, 0.752], [0.15, 0.822], [0.176, 0.8], [0.16, 0.752], [0.096, 0.708], [0.04, 0.7]], PIT14, {});
    line(b, nose, "n", [[0.03, 0.73], [0.066, 0.76], [0.15, 0.827]], "#fffbe8", 6e-3, { glow: 0.95, lift: 4e-3 });
    for (const d of [0, 0.02]) line(b, nose, "n", [[0.072 + d, 0.79], [0.1 + d, 0.85], [0.108 + d, 0.9]], W4, 32e-4);
    mark(b, nose, "n", [[0, 0.795], [0.014, 0.795], [0.014, 0.742], [0, 0.742]], PIT14, {});
    const glass = new Form([[0.752, [[0, 0.868], [0.05, 0.864], [0.078, 0.854], [0.05, 0.848], [0, 0.846]]], [0.68, [[0, 0.982], [0.072, 0.966], [0.122, 0.905], [0.08, 0.885], [0, 0.88]]], [0.6, [[0, 1.066], [0.084, 1.044], [0.142, 0.95], [0.09, 0.915], [0, 0.905]]], [0.505, [[0, 1.128], [0.086, 1.1], [0.146, 0.985], [0.09, 0.945], [0, 0.935]]]]).draw(b, shine(GLASS), "#2c2b36");
    line(b, glass, "s", [[0.505, 1.12], [0.505, 0.99]], BLACK2, 6e-3);
    mark(b, glass, "n", [[0, 0.945], [0.06, 0.935], [0.07, 0.9], [0.04, 0.88], [0, 0.876]], "#4c5563", { line: false });
    both((s) => b.loft([[0.19, 0.77, 0.8, 0.6], [0.262, 0.752, 0.782, 0.615], [0.292, 0.722, 0.762, 0.63], [0.3, 0.655, 0.738, 0.645]].map(([x, y, z0, z1]) => [[s * x, y + 6e-3, z0], [s * x, y + 0.013, (z0 + z1) / 2], [s * x, y + 4e-3, z1], [s * x, y - 7e-3, z1], [s * x, y - 6e-3, z0]]), shine(CARBON7)));
    const t = (z, top, w, bot) => [z, [[0, top], [w * 0.55, top - 8e-3], [w * 0.92, top - 0.05], [w, top - 0.125], [w * 0.82, bot + 0.03], [w * 0.6, bot], [0, bot]]];
    const tank = new Form([t(0.39, 0.915, 0.11, 0.73), t(0.3, 0.99, 0.176, 0.71), t(0.16, 1.018, 0.204, 0.7), t(0.02, 1, 0.196, 0.69), t(-0.08, 0.93, 0.142, 0.7), t(-0.17, 0.84, 0.088, 0.73)]).draw(b, red);
    mark(b, tank, "t", [[0, 0.25], [0.09, 0.235], [0.13, 0.14], [0.172, 0.06], [0.15, -0.03], [0.105, -0.09], [0.06, -0.16], [0, -0.165]], SILVER2, { ...shine(SILVER2), ink: "none", lift: 4e-3 });
    word(b, tank, "DUCATI", 0.115, 0.942, 0.03, DARK2);
    b.at(0, 1.022, 0.2, 0, () => b.cyl(0.036, 0.034, 0.012, 0, 0, 0, hull(STEEL2), 14), 0.02);
    mark(b, tank, "s", [[0.34, 0.8], [0.2, 0.79], [0.05, 0.775], [-0.06, 0.785], [0.02, 0.745], [0.2, 0.745], [0.34, 0.76]], PIT14, {});
    new Sheet(spread([[0.05, [[0.76, 0.135], [0.6, 0.15]]], [-0.4, [[0.84, 0.095], [0.66, 0.105]]]])).draw(b, [[0.02, 0.76], [-0.02, 0.66], [-0.18, 0.6], [-0.25, 0.64], [-0.42, 0.79], [-0.44, 0.845], [-0.28, 0.795], [-0.12, 0.79]], black, { thick: 0.03 });
    both((s) => {
      b.bar([[s * 0.125, 0.59, -0.14], [s * 0.118, 0.7, -0.02]], 0.017, hull("#b9bdc6"), 6);
      b.loft([[-0.16, 0.46, 0.4], [-0.25, 0.44, 0.36], [-0.36, 0.455, 0.41]].map(([z, a, c]) => [[s * 0.175, a, z], [s * 0.19, (a + c) / 2, z], [s * 0.175, c, z], [s * 0.158, c, z], [s * 0.158, a, z]]), shine(SILVER2));
      b.bar([[s * 0.165, 0.54, -0.16], [s * 0.175, 0.44, -0.24]], 0.013, hull(SILVER2), 6);
      b.bar([[s * 0.178, 0.4, -0.33], [s * 0.17, 0.385, -0.16]], 8e-3, hull(SILVER2), 5);
    });
    pegs(b, F3, [0.165, 0.43, -0.26], "#b9bdc6");
    body(b, [[-0.1, [[0, 0.838], [0.06, 0.834], [0.085, 0.81], [0.06, 0.775], [0, 0.77]]], [-0.24, [[0, 0.825], [0.105, 0.82], [0.134, 0.79], [0.095, 0.755], [0, 0.75]]], [-0.38, [[0, 0.838], [0.108, 0.834], [0.136, 0.8], [0.095, 0.76], [0, 0.755]]], [-0.47, [[0, 0.905], [0.082, 0.898], [0.105, 0.85], [0.08, 0.8], [0, 0.79]]]], hull("#2b2a33", { top: "#3b3a45" }));
    const u = (z, top, w, bot, cut = 0) => [z, [[0, top], [w * 0.55, top - 3e-3], [w * 0.93, top - 0.018], [w, top - (top - bot) * 0.45], [w * 0.74, bot + 0.012, cut], [w * 0.5, bot, cut], [0, bot, cut]]];
    const tail = new Form([u(-0.3, 0.79, 0.12, 0.71), u(-0.44, 0.872, 0.14, 0.77), u(-0.6, 0.962, 0.146, 0.846), u(-0.74, 1.028, 0.138, 0.912), u(-0.85, 1.066, 0.122, 0.965, 0.055)]).draw(b, red, "#1b1a22");
    mark(b, tail, "t", [[0, -0.47], [0.082, -0.48], [0.088, -0.62], [0.05, -0.72], [0, -0.73]], "#2b2a33", { lift: 7e-3 });
    for (const d of [0, 0.014]) line(b, tail, "s", [[-0.5, 0.89 + d], [-0.66, 0.97 + d], [-0.835, 1.03 + d]], W4, 3e-3);
    b.bar([[0, 0.975, -0.802], [0.06, 0.977, -0.805], [0.098, 0.992, -0.822], [0.108, 1.02, -0.842], [0.088, 1.048, -0.857], [0, 1.054, -0.86], [-0.088, 1.048, -0.857], [-0.108, 1.02, -0.842], [-0.098, 0.992, -0.822], [-0.06, 0.977, -0.805], [0, 0.975, -0.802]], 85e-4, bare(TAIL2, { glow: 0.9 }), 5, 30);
    b.rbox(0.07, 0.1, 0.05, 0, 0.945, -0.815, 0.014, black);
    b.bar([[0, 0.93, -0.78], [0, 0.84, -0.9], [0, 0.76, -1]], 0.016, black, 6);
    both((s) => b.bar([[0, 0.8, -0.95], [s * 0.11, 0.8, -0.96]], 0.01, hull("#ff9a3c", { glow: 0.2 }), 5));
    plate(b, 0.705, -1.02, -0.3);
    guard(b, F3.rear, 1.15, 2.05, 0.078, 0.022, hull(CARBON7), { n: 7, deep: 0.03 });
    for (const z of [-0.6]) b.bar([[0.12, 0.5, z], [0.05, 0.665, z + 0.02]], 0.012, black, 5);
  });
  on(PART.BARS, (b) => {
    fork(b, F3, 0.104, 0.905, { high: GOLD, at: 0.5, flip: false, thick: 0.03 });
    both((s) => {
      const r = F3.front.r, z = F3.front.z;
      b.rbox(0.04, 0.13, 0.05, s * 0.104, r - 0.02, z - 0.03, 0.016, shine(SILVER2));
      b.rbox(0.038, 0.06, 0.115, s * 0.1, r + 0.05, z - 0.155, 0.018, shine("#c9a24a"));
      b.ball(6e-3, 0.022, 0.022, s * 0.128, r + 0.17, z - 0.075, bare("#ff9a3c", { glow: 0.25 }), 0, 8);
    });
    bars(b, F3, [[0.104, 0.89, 0.41], [0.17, 0.893, 0.345]], { c: "#3a3943" });
    both((s) => {
      b.cyl(0.02, 0.02, 0.035, s * 0.13, 0.925, 0.4, hull("#8fd0c8"), 9);
      b.bar([[s * 0.13, 0.925, 0.4], [s * 0.19, 0.902, 0.33]], 8e-3, black, 5);
    });
    b.rbox(0.15, 0.02, 0.1, 0, 0.905, 0.415, 0.01, hull(SILVER2));
    guard(b, F3.front, 0.8, 2.35, 0.078, 0.018, hull(CARBON7), { taper: 0.35, deep: 0.075, n: 10 });
  });
  on(PART.STAND, (b) => prop(b, F3));
} };

// src/world/bikes/softail.ts
var F4 = frameOf({ slant: 0.62, front: { z: 0.93, r: 0.33 }, rear: { z: -0.7, r: 0.32 }, stand: [0.14, 0.24, 0.02], saddle: { y: 0.675, z: -0.3 }, grip: { x: 0.375, y: 1.015, z: 0.15 }, peg: { x: 0.27, y: 0.27, z: 0.22 }, pillion: { y: 0.8, z: -0.6 }, lean: 0.08, hang: 0.08 });
var C3 = "#b01c30";
var O3 = "#e9a23c";
var PIT15 = "#17161d";
var softail = { id: "cruiser", name: "Harley-Davidson Softail", line: "V-twin cruiser  /  1,868 cc", frame: F4, tune: { top: 0.84, push: 0.85, lean: -0.2, quick: 0.72, dirt: 0.1 }, voice: VOICES.cruiser, build(on) {
  const paint = shine(C3), chrome = shine(CHROME5), black = hull(BLACK2), fins = { fin: "#aab0bc", core: "#2c2b34", head: "#d5d9e0", n: 12, round: true };
  on(PART.FRONT, (b) => {
    wheel(b, F4.front, 0.068, { rim: CHROME5, kind: "wire", n: 40, white: true, tyre: 0.105 });
    brake(b, F4.front, 0.062, 0.145);
    across(b, -0.055, 0.055, F4.front.r, F4.front.z, 0.05, chrome, 0.05, 14);
  });
  on(PART.REAR, (b) => {
    wheel(b, F4.rear, 0.08, { rim: CHROME5, kind: "wire", n: 40, white: true, tyre: 0.11 });
    across(b, 0.084, 0.096, F4.rear.r, F4.rear.z, 0.135, hull("#d8dbe2"), 0.135, 24);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      across(b, 0.096, 0.0965, F4.rear.r + Math.sin(a) * 0.09, F4.rear.z + Math.cos(a) * 0.09, 0.022, bare(PIT15), 0.022, 8);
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
      b.ball(4e-3, 7e-3, 7e-3, -0.157, 0.325 + Math.sin(a) * 0.058, 0.075 + Math.cos(a) * 0.058, bare(DARK2), 0, 4);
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
    across(b, -0.178, -0.184, 0.545, 0.085, 0.066, bare(O3), 0.062, 20);
    across(b, -0.184, -0.187, 0.545, 0.085, 0.044, bare(C3), 0.044, 16);
    b.bar([[-0.1, 0.585, 0.235], [-0.165, 0.56, 0.315], [-0.195, 0.44, 0.29], [-0.195, 0.32, 0.18], [-0.195, 0.245, 0.06], [-0.195, 0.225, -0.1]], 0.027, chrome, 11);
    b.bar([[-0.1, 0.58, -0.145], [-0.18, 0.53, -0.165], [-0.2, 0.43, -0.2], [-0.2, 0.345, -0.29], [-0.2, 0.318, -0.42]], 0.027, chrome, 11);
    for (const [y, z0, z1, h] of [[0.222, -0.08, -0.56, 0.01], [0.312, -0.4, -0.98, 0.016]]) {
      b.bar([[-0.197, y, z0], [-0.197, y + 2e-3, z0 - 0.09]], 0.036, chrome, 12);
      b.bar([[-0.197, y + 2e-3, z0 - 0.08], [-0.197, y + h, z1]], 0.044, chrome, 14);
      b.bar([[-0.197, y + h - 1e-3, z1 + 0.02], [-0.197, y + h, z1 - 4e-3]], 0.031, bare(PIT15), 12);
    }
    both((s) => {
      b.bar([[s * 0.045, 0.8, 0.56], [s * 0.11, 0.5, 0.5], [s * 0.13, 0.22, 0.38], [s * 0.13, 0.17, 0], [s * 0.12, 0.26, -0.32], [s * 0.11, 0.34, -0.45]], 0.02, black, 8);
      b.bar([[s * 0.11, 0.33, -0.36], [s * 0.13, 0.32, -0.7]], 0.024, black, 8);
      b.bar([[s * 0.06, 0.7, 0.1], [s * 0.09, 0.62, -0.38], [s * 0.125, 0.4, -0.62]], 0.019, black, 8);
      b.rbox(0.125, 0.024, 0.3, s * F4.peg.x, F4.peg.y - 0.034, F4.peg.z + 0.02, 0.011, chrome);
      for (const x of [-0.035, 0, 0.035]) b.box(0.012, 6e-3, 0.25, s * F4.peg.x + x, F4.peg.y - 0.01, F4.peg.z + 0.02, bare(DARK2));
      b.bar([[s * 0.13, 0.23, 0.16], [s * 0.22, 0.235, 0.2]], 0.016, black, 6);
      b.bar([[s * 0.13, 0.2, 0.36], [s * 0.25, 0.25, 0.4], [s * 0.3, 0.285, 0.36]], 0.01, chrome, 6);
      b.rbox(0.03, 0.17, 0.16, s * 0.118, 0.415, -0.335, 0.025, chrome);
    });
    b.bar([[0, 0.84, 0.56], [0, 0.75, 0.2], [0, 0.64, -0.25]], 0.025, black, 8);
    b.rbox(0.17, 0.045, 0.2, 0, 0.145, 0.28, 0.02, black);
    both((s) => b.bar([[s * 0.12, 0.3, 0.385], [s * 0.09, 0.44, 0.435]], 0.018, chrome, 7));
    const t = (z, top, w, bot) => [z, [[0, top], [w * 0.5, top - 6e-3], [w * 0.9, top - 0.045], [w, top - (top - bot) * 0.52], [w * 0.82, bot + 0.02], [w * 0.45, bot], [0, bot + 0.01]]];
    const tank = new Form([t(0.445, 0.775, 0.07, 0.69), t(0.4, 0.838, 0.128, 0.655), t(0.3, 0.872, 0.165, 0.635), t(0.17, 0.872, 0.172, 0.63), t(0.04, 0.835, 0.15, 0.628), t(-0.08, 0.772, 0.102, 0.625), t(-0.17, 0.722, 0.052, 0.64)], 3, 3).draw(b, paint);
    for (const d of [0, 0.011]) line(b, tank, "s", [[0.395, 0.715 + d], [0.3, 0.685 + d], [0.13, 0.68 + d], [-0.09, 0.69 + d]], O3, 22e-4, { round: true });
    mark(b, tank, "s", [[0.29, 0.775], [0.25, 0.8], [0.21, 0.775], [0.12, 0.768], [0.21, 0.752], [0.25, 0.728], [0.29, 0.752], [0.36, 0.76]], O3, { round: false });
    word(b, tank, "HARLEY", 0.245, 0.764, 0.024, "#fff3dc", { slant: 0, weight: 0.13 });
    b.loft([[0.34, 0.872, 0.03], [0.24, 0.892, 0.052], [0.12, 0.886, 0.052], [-0.02, 0.828, 0.034], [-0.11, 0.768, 0.018]].map(([z, y, w]) => [[-w, y - 0.02, z], [-w * 0.8, y, z], [w * 0.8, y, z], [w, y - 0.02, z]]), chrome);
    b.at(0, 0.89, 0.19, 0, () => {
      b.lathe([[0.06, 0], [0.06, 0.016], [0.05, 0.022]], 0, 0, 0, chrome, 22);
      b.lathe([[0.05, 0.018], [0, 0.02]], 0, 0, 0, bare("#f6efe0"), 20);
      b.bar([[0, 0.023, 0], [0.03, 0.023, 0.018]], 3e-3, bare(TAIL2), 4);
      for (let i = 0; i < 9; i++) {
        const a = -2.2 + i * 0.55;
        b.ball(3e-3, 2e-3, 3e-3, Math.sin(a) * 0.041, 0.021, Math.cos(a) * 0.041, bare(PIT15), 0, 4);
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
    const R4 = F4.rear.r, Z = F4.rear.z;
    both((s) => {
      b.loft([[-0.34, 0.635, 0.585], [-0.52, 0.645, 0.6], [-0.75, 0.625, 0.585], [-0.93, 0.565, 0.525]].map(([z, a, c]) => [[s * 0.124, a, z], [s * 0.14, (a + c) / 2, z], [s * 0.124, c, z], [s * 0.112, c, z], [s * 0.112, a, z]]), chrome);
      for (const [z, y] of [[-0.42, 0.612], [-0.62, 0.613], [-0.85, 0.565]]) b.ball(6e-3, 0.01, 0.01, s * 0.14, y, z, bare("#8b91a0"), 0, 6);
      b.bar([[s * 0.1, 0.44, -1.045], [s * 0.215, 0.44, -1.04]], 0.011, chrome, 6);
      across(b, s * 0.215, s * 0.215 + 1e-3, 0.44, -1.04, 0.03, chrome, 0.03, 10);
      b.ball(0.036, 0.036, 0.036, s * 0.215, 0.44, -1.045, chrome, 0, 10);
      b.ball(0.028, 0.028, 0.016, s * 0.215, 0.44, -1.078, bare(AMBER, { glow: 0.35 }), 0, 8);
    });
    b.loft([[0.1, -0.395, -0.055], [0, -0.402, -0.055]].flatMap(([x]) => x ? [-0.126, -0.07, 0, 0.07, 0.126].map((q) => {
      const r = R4 + 0.045 + 0.022 * (1 - (q / 0.126) ** 2);
      return [[q, R4 - 0.04, Z - r - 2e-3], [q, R4 - 0.04, Z - r - 0.01], [q, R4 - 0.1, Z - r - 0.02], [q, R4 - 0.1, Z - r - 2e-3]];
    }) : []), chrome);
    b.at(0, 0.52, -1.055, 0, () => {
      b.rbox(0.085, 0.075, 0.09, 0, -0.035, 0, 0.025, chrome);
      b.rbox(0.07, 0.06, 0.02, 0, -0.028, -0.045, 0.012, hull(TAIL2, { glow: 0.6 }));
    });
    plate(b, 0.47, -1.11, -0.12, 0.19, 0.1);
    both((s) => b.bar([[s * 0.085, 0.735, -0.56], [s * 0.095, 0.785, -0.62], [s * 0.095, 0.79, -0.8], [s * 0.05, 0.785, -0.9], [0, 0.782, -0.92]], 9e-3, chrome, 6));
    for (const x of [-0.045, 0, 0.045]) b.bar([[x, 0.785, -0.62], [x, 0.792, -0.8], [x, 0.784, -0.91]], 6e-3, chrome, 5);
  });
  on(PART.BARS, (b) => {
    const Z = (y) => forkAt(F4, y), r = F4.front.r;
    fork(b, F4, 0.105, 0.88, { high: CHROME5, low: CHROME5, at: 0.6, thick: 0.038 });
    both((s) => {
      b.bar([[s * 0.105, 0.63, Z(0.63)], [s * 0.105, 0.33, Z(0.33)]], 0.035, chrome, 12);
      b.bar([[s * 0.105, 0.64, Z(0.64)], [s * 0.105, 0.61, Z(0.61)]], 0.042, chrome, 12);
      across(b, s * 0.09, s * 0.145, r, F4.front.z, 0.026, chrome, 0.02, 10);
    });
    b.rbox(0.034, 0.095, 0.062, 0.095, r + 0.03, Z(r) - 0.13, 0.014, chrome);
    b.at(0, 0.74, Z(0.74) + 0.035, 0, () => b.rbox(0.185, 0.17, 0.02, 0, -0.085, 0, 0.03, chrome), -0.55);
    lamp(b, 0, 0.815, Z(0.815) + 0.135, 0.104, CHROME5, 0.145);
    both((s) => {
      lamp(b, s * 0.17, 0.76, Z(0.76) + 0.1, 0.054, CHROME5, 0.06);
      b.bar([[s * 0.05, 0.745, Z(0.745) + 0.05], [s * 0.17, 0.735, Z(0.735) + 0.055]], 0.012, chrome, 6);
      b.ball(0.03, 0.03, 0.034, s * 0.225, 0.7, Z(0.7) + 0.07, hull(AMBER, { glow: 0.3 }), 0, 8);
      b.bar([[s * 0.16, 0.735, Z(0.735) + 0.05], [s * 0.225, 0.7, Z(0.7) + 0.06]], 9e-3, chrome, 5);
    });
    guard(b, F4.front, 0.52, 3.5, 0.094, 0.038, paint, { deep: 0.125, taper: 0.12, n: 22 });
    {
      const q = F4.front, e2 = (a, d, x) => [x, q.r + Math.sin(a) * (q.r + d), q.z + Math.cos(a) * (q.r + d)];
      both((s) => {
        b.bar([0.56, 0.85, 1.15].map((a) => e2(a, -0.018, s * 0.096)), 7e-3, chrome, 6);
        b.bar([0.6, 1.2, 1.8, 2.4, 3, 3.4].map((a) => e2(a, -0.066, s * 0.095)), 28e-4, bare(O3), 4, 24);
      });
      b.bar([e2(0.515, 0.05, -0.055), e2(0.505, 0.062, 0), e2(0.515, 0.05, 0.055)], 0.017, hull(AMBER, { glow: 0.35 }), 7);
      b.loft([3.36, 3.52].map((a) => [[-0.096, -0.115], [-0.096, 6e-3], [-0.05, 0.03], [0.05, 0.03], [0.096, 6e-3], [0.096, -0.115], [0.088, -0.115], [0.088, 0], [-0.088, 0], [-0.088, -0.115]].map(([x, d]) => e2(a, 0.04 + d, x))), chrome);
    }
    bars(b, F4, [[0.045, 0.885, Z(0.88) + 0.01], [0.055, 0.985, Z(0.9) - 0.01], [0.17, 1.045, 0.285], [0.29, 1.035, 0.215]], { c: CHROME5, mirror: CHROME5, r: 0.016, lift: 0.14 });
    both((s) => b.rbox(0.06, 0.04, 0.055, s * 0.285, 1.025, 0.215, 0.012, chrome));
  });
  on(PART.STAND, (b) => prop(b, F4, CHROME5));
} };
var pod = (b, rows, k) => {
  body(b, rows.map(([z, t, w, l]) => [z, [[0, t], [w * 0.7, t - 8e-3], [w, t - (t - l) * 0.35], [w, l + (t - l) * 0.3], [w * 0.7, l], [0, l]]]), k);
};

// src/world/bikes/thruxton.ts
var F5 = frameOf({ slant: 0.46, front: { z: 0.73, r: 0.31 }, rear: { z: -0.69, r: 0.315 }, stand: [0.13, 0.28, -0.06], saddle: { y: 0.785, z: -0.28 }, grip: { x: 0.325, y: 0.925, z: 0.235 }, peg: { x: 0.215, y: 0.37, z: -0.26 }, pillion: { y: 0.885, z: -0.57 }, lean: 0.6, hang: 0.5 });
var G3 = "#1f5a45";
var BRUSHED = "#b9b4ae";
var SILVER3 = "#c3c7cf";
var PIT16 = "#17161d";
var INK = "#26252e";
var thruxton = { id: "thruxton", name: "Triumph Thruxton R", line: "Cafe racer  /  parallel twin", frame: F5, tune: { top: 0.9, push: 0.9, lean: -0.03, quick: 1.05, dirt: 0.05 }, voice: VOICES.thruxton, build(on) {
  const green = shine(G3), chrome = shine(CHROME5), silver = shine(SILVER3), black = shine(INK), rims = { rim: "#d5d9e0", kind: "wire", n: 36, spoke: "#8b91a0" };
  on(PART.FRONT, (b) => {
    wheel(b, F5.front, 0.06, { ...rims, tyre: 0.075 });
    both((s) => brake(b, F5.front, s * 0.066, 0.155, SILVER3));
    across(b, -0.05, 0.05, F5.front.r, F5.front.z, 0.036, hull(DARK2), 0.036, 12);
  });
  on(PART.REAR, (b) => {
    wheel(b, F5.rear, 0.08, { ...rims, tyre: 0.088 });
    across(b, 0.086, 0.094, F5.rear.r, F5.rear.z, 0.105, hull("#8d929c"), 0.105, 24);
    across(b, 0.094, 0.0945, F5.rear.r, F5.rear.z, 0.06, bare(DARK2), 0.06, 18);
    brake(b, F5.rear, -0.074, 0.11, SILVER3);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.24, 0.22, 0.42, 0, 0.215, 0, 0.05, hull(INK));
    b.rbox(0.2, 0.18, 0.17, 0, 0.43, 0.085, 0.02, hull(INK));
    for (let i = 0; i < 8; i++) {
      const w = 0.25 + (i > 5 ? 0.01 : 0);
      b.box(w, 7e-3, 0.2, 0, 0.455 + i * 0.0165, 0.085, bare("#4a4954"));
      b.box(w + 2e-3, 25e-4, 0.202, 0, 0.46 + i * 0.0165, 0.085, bare("#aab0bc"));
    }
    b.rbox(0.255, 0.07, 0.195, 0, 0.59, 0.085, 0.022, black);
    both((s) => {
      b.rbox(0.09, 0.05, 0.15, s * 0.07, 0.645, 0.085, 0.02, black);
      b.ball(0.01, 0.01, 0.01, s * 0.13, 0.625, 0.15, bare(SILVER3), 0, 5);
      b.ball(0.01, 0.01, 0.01, s * 0.13, 0.625, 0.02, bare(SILVER3), 0, 5);
    });
    const shield = new Sheet(spread([[0.24, [[0.44, 0.145], [0.34, 0.165], [0.22, 0.13]]], [0.1, [[0.44, 0.155], [0.34, 0.182], [0.22, 0.15]]], [-0.05, [[0.44, 0.145], [0.34, 0.165], [0.22, 0.13]]]]));
    shield.draw(b, [[0.215, 0.43], [0.235, 0.385], [0.2, 0.3], [0.12, 0.215], [0.06, 0.225], [0, 0.31], [-0.03, 0.39], [-0.01, 0.43], [0.1, 0.442]], silver, { thick: 0.05, round: true });
    mark(b, shield, "s", [[0.118, 0.35], [0.065, 0.35], [0.092, 0.3]], PIT16, {});
    both((s) => {
      across(b, s * 0.172, s * 0.19, 0.375, 0.165, 0.034, hull("#a8a39a"), 0.03, 18);
      across(b, s * 0.19, s * 0.191, 0.375, 0.165, 0.022, bare(SILVER3), 0.022, 14);
      for (const [z, y] of [[0.2, 0.422], [0.09, 0.43], [-5e-3, 0.415], [0.045, 0.248], [0.185, 0.3]]) {
        const q = shield.hit("s", z, y);
        b.ball(5e-3, 8e-3, 8e-3, s * (q.p[0] + 3e-3), y, z, bare("#7d8392"), 0, 5);
      }
    });
    const cover = new Sheet(spread([[-0.02, [[0.45, 0.135], [0.38, 0.16], [0.28, 0.135]]], [-0.16, [[0.45, 0.135], [0.38, 0.172], [0.28, 0.145]]], [-0.28, [[0.43, 0.125], [0.38, 0.145], [0.3, 0.125]]]]));
    cover.draw(b, [[-0.05, 0.425], [-0.13, 0.448], [-0.22, 0.43], [-0.275, 0.385], [-0.235, 0.32], [-0.13, 0.3], [-0.065, 0.33]], silver, { thick: 0.05, round: true });
    for (const [z, y] of [[-0.135, 0.395], [-0.165, 0.395], [-0.15, 0.368]]) mark(b, cover, "s", [[z - 0.01, y - 0.01], [z + 0.01, y - 0.01], [z + 0.01, y + 0.01], [z - 0.01, y + 0.01]], PIT16, { round: true });
    both((s) => {
      across(b, s * 0.085, s * 0.145, 0.6, -0.06, 0.042, silver, 0.038, 16);
      across(b, s * 0.145, s * 0.15, 0.6, -0.06, 0.028, bare("#8d929c"), 0.026, 14);
      b.rbox(0.04, 0.085, 0.05, s * 0.13, 0.555, -0.13, 0.014, silver);
      for (const y of [0.59, 0.61, 0.63]) b.box(2e-3, 8e-3, 0.03, s * 0.151, y - 0.015, -0.13, bare(PIT16));
      b.cyl(0.016, 0.016, 0.02, s * 0.115, 0.64, -0.06, hull("#c9a24a"), 10);
    });
    b.rbox(0.19, 0.13, 0.16, 0, 0.535, -0.1, 0.03, hull(INK));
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
      b.loft([ring(1, 0.032), ring(1.008, 0.032)], bare(PIT16));
    });
    both((s) => {
      b.bar([[s * 0.035, 0.84, 0.46], [s * 0.085, 0.52, 0.355], [s * 0.1, 0.22, 0.26], [s * 0.105, 0.17, 0], [s * 0.11, 0.28, -0.26], [s * 0.11, 0.56, -0.27], [s * 0.1, 0.72, -0.3]], 0.0165, hull(BLACK2), 8);
      b.bar([[s * 0.035, 0.82, 0.45], [s * 0.085, 0.72, 0.1], [s * 0.1, 0.715, -0.3], [s * 0.085, 0.755, -0.66]], 0.0165, hull(BLACK2), 8);
      b.loft([[-0.24, 0.405, 0.345], [-0.45, 0.375, 0.32], [-0.69, 0.345, 0.29]].map(([z, a, c]) => [[s * 0.1, a, z], [s * 0.128, a - 6e-3, z], [s * 0.128, c + 6e-3, z], [s * 0.1, c, z]]), silver);
      shock(b, [s * 0.128, 0.715, -0.475], [s * 0.144, 0.375, -0.64], 0.028, "#eebb3a", GOLD);
      b.rbox(0.05, 0.06, 0.06, s * 0.128, 0.69, -0.475, 0.014, shine(GOLD));
      b.bar([[s * 0.16, 0.69, -0.45], [s * 0.164, 0.59, -0.5]], 0.017, shine(GOLD), 9);
      b.rbox(0.01, 0.075, 0.105, s * 0.172, 0.355, -0.265, 4e-3, silver);
      for (const [y, z] of [[0.4, -0.235], [0.4, -0.275], [0.37, -0.255]]) b.ball(2e-3, 7e-3, 7e-3, s * 0.178, y, z, bare(PIT16), 0, 5);
    });
    pegs(b, F5, [0.11, 0.38, -0.25]);
    for (const d of [0.095, -0.095]) b.bar([[0.09, 0.335 + d * 0.5, -0.1], [0.09, F5.rear.r + d, F5.rear.z]], 7e-3, bare("#8d929c"), 4);
    const panel = new Sheet(spread([[-0.08, [[0.72, 0.118], [0.6, 0.135], [0.5, 0.115]]], [-0.38, [[0.72, 0.118], [0.6, 0.135], [0.5, 0.115]]]]));
    panel.draw(b, [[-0.09, 0.7], [-0.085, 0.6], [-0.13, 0.51], [-0.33, 0.505], [-0.365, 0.6], [-0.385, 0.7]], black, { thick: 0.03 });
    word(b, panel, "THRUXTON", -0.235, 0.655, 0.024, "#f1e6cc", { slant: 0.15, weight: 0.13 });
    for (const [z, y] of [[-0.285, 0.59], [-0.32, 0.59], [-0.302, 0.56]]) mark(b, panel, "s", [0, 1, 2, 3, 4, 5].map((i) => [z + Math.cos(i * 1.047) * 0.016, y + Math.sin(i * 1.047) * 0.016]), SILVER3, {});
    const t = (z, top, w, bot, knee = 0) => [z, [[0, top], [w * 0.5, top - 6e-3], [w * 0.92, top - 0.048], [w - knee, top - (top - bot) * 0.55], [w * 0.88 - knee, bot + 0.02], [w * 0.55, bot], [0, bot]]];
    const tank = new Form([t(0.44, 0.86, 0.078, 0.755), t(0.395, 0.922, 0.13, 0.73), t(0.3, 0.962, 0.16, 0.72), t(0.18, 0.97, 0.164, 0.72, 8e-3), t(0.06, 0.95, 0.15, 0.718, 0.024), t(-0.06, 0.89, 0.122, 0.715, 0.018), t(-0.13, 0.825, 0.09, 0.72)], 3, 3).draw(b, green);
    word(b, tank, "TRIUMPH", 0.25, 0.85, 0.038, "#f1e6cc", { slant: 0.05, weight: 0.14, lift: 9e-3 });
    line(b, tank, "s", [[0.17, 0.915], [0.165, 0.84], [0.13, 0.755]], null, 0, { round: true });
    line(b, tank, "t", [[0, 0.43], [0, 0.25]], "#f1e6cc", 55e-4);
    line(b, tank, "t", [[0, 0.13], [0, -0.12]], "#f1e6cc", 55e-4);
    b.at(0, 0.966, 0.19, 0, () => {
      b.lathe([[0.04, 0], [0.04, 0.014], [0.03, 0.02], [0, 0.022]], 0, 0, 0, chrome, 18);
    }, 0.02);
    b.loft([[0.43, 0.745], [-0.12, 0.735]].map(([z, y]) => [[-0.08, y, z], [0.08, y, z], [0.08, y - 0.05, z], [-0.08, y - 0.05, z]]), hull(BLACK2));
    const seat = body(b, [[-0.095, [[0, 0.805], [0.06, 0.8], [0.086, 0.775], [0.07, 0.735], [0, 0.73]]], [-0.24, [[0, 0.785], [0.11, 0.785], [0.136, 0.755], [0.11, 0.722], [0, 0.715]]], [-0.38, [[0, 0.795], [0.116, 0.797], [0.14, 0.764], [0.112, 0.727], [0, 0.72]]], [-0.475, [[0, 0.862], [0.095, 0.856], [0.125, 0.808], [0.1, 0.745], [0, 0.74]]]], hull("#2f2a30", { top: "#433b42" }));
    line(b, seat, "s", [[-0.11, 0.77], [-0.24, 0.752], [-0.38, 0.76], [-0.46, 0.795]], "#8a5b3a", 3e-3, { round: true });
    const hump = new Form([[-0.44, [[0, 0.85], [0.08, 0.845], [0.118, 0.8], [0.11, 0.735], [0, 0.725]]], [-0.5, [[0, 0.895], [0.088, 0.886], [0.128, 0.825], [0.116, 0.742], [0, 0.73]]], [-0.62, [[0, 0.89], [0.086, 0.88], [0.126, 0.822], [0.11, 0.752], [0, 0.742]]], [-0.74, [[0, 0.85], [0.07, 0.842], [0.102, 0.8], [0.088, 0.758], [0, 0.75]]], [-0.82, [[0, 0.8], [0.035, 0.797], [0.05, 0.784], [0.04, 0.77], [0, 0.766]]]]).draw(b, green);
    line(b, hump, "t", [[0, -0.47], [0, -0.8]], "#f1e6cc", 55e-4);
    line(b, hump, "s", [[-0.46, 0.76], [-0.62, 0.775], [-0.78, 0.778]], "#f1e6cc", 35e-4, { round: true });
    guard(b, F5.rear, 1.1, 2.72, 0.088, 0.055, black, { deep: 0.045, taper: 0.15, n: 13 });
    b.bar([[0, 0.745, -0.76], [0, 0.72, -0.905]], 0.02, hull(BLACK2), 7);
    across(b, -0.032, 0.032, 0.742, -0.905, 0.03, hull(TAIL2, { glow: 0.55 }), 0.03, 14);
    plate(b, 0.64, -0.975, -0.2, 0.18, 0.1);
    both((s) => {
      b.bar([[s * 0.03, 0.715, -0.87], [s * 0.13, 0.715, -0.88]], 8e-3, hull(BLACK2), 5);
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
    lamp(b, 0, 0.805, Z(0.805) + 0.155, 0.092, INK, 0.12);
    b.at(0, 0.805, Z(0.805) + 0.172, 0, () => b.lathe([[0.088, -6e-3], [0.1, -4e-3], [0.1, 0.01], [0.088, 0.016]], 0, 0, 0, chrome, 26), Math.PI / 2);
    both((s) => {
      b.loft([[0.845, 0], [0.765, 0]].map(([y]) => [[s * 0.118, y, Z(y) + 0.01], [s * 0.128, y, Z(y) + 0.01], [s * 0.104, 0.805 + (y - 0.805) * 0.35, Z(0.805) + 0.14], [s * 0.094, 0.805 + (y - 0.805) * 0.35, Z(0.805) + 0.14]]), silver);
      b.ball(0.024, 0.024, 0.03, s * 0.168, 0.745, Z(0.745) + 0.05, hull(AMBER, { glow: 0.3 }), 0, 8);
      b.bar([[s * 0.11, 0.75, Z(0.75) + 0.01], [s * 0.165, 0.745, Z(0.745) + 0.04]], 8e-3, hull(BLACK2), 5);
      b.at(s * 0.052, 0.945, Z(0.9) + 0.06, 0, () => {
        b.lathe([[0, -0.055], [0.036, -0.05], [0.046, -0.01], [0.047, 0.02], [0.042, 0.026]], 0, 0, 0, hull(INK), 18);
        b.lathe([[0.041, 0.02], [0, 0.022]], 0, 0, 0, bare("#f6efe0"), 16);
        b.bar([[0, 0.025, 0], [0.02, 0.025, -0.02]], 25e-4, bare(TAIL2), 4);
      }, -0.75);
    });
    bars(b, F5, [[0.102, 0.905, Z(0.9)], [0.165, 0.918, 0.34]], { c: IRON, r: 0.0135 });
    b.rbox(0.25, 0.024, 0.085, 0, 0.895, Z(0.9) + 0.01, 0.01, silver);
    both((s) => {
      b.bar([[s * 0.388, 0.92, 0.2], [s * 0.415, 0.945, 0.205], [s * 0.435, 0.985, 0.215]], 75e-4, hull(BLACK2), 6);
      b.at(s * 0.445, 1.015, 0.215, s * 0.1, () => {
        b.ball(0.052, 0.052, 0.016, 0, 0, 2e-3, hull(INK), 0, 10);
        b.ball(0.044, 0.044, 6e-3, 0, 0, -0.014, bare("#9fb6c4"), 0, 8);
      });
    });
    guard(b, F5.front, 0.7, 2.4, 0.07, 0.024, black, { deep: 0.045, taper: 0.25, n: 11 });
  });
  on(PART.STAND, (b) => prop(b, F5, STEEL2));
} };

// src/world/bikes/vespa.ts
var F6 = frameOf({ slant: 0.44, front: { z: 0.68, r: 0.225 }, rear: { z: -0.6, r: 0.225 }, stand: [0.09, 0.2, -0.16], saddle: { y: 0.77, z: -0.24 }, grip: { x: 0.32, y: 1.045, z: 0.205 }, peg: { x: 0.115, y: 0.35, z: 0.16 }, pillion: { y: 0.825, z: -0.54 }, lean: 0.04, hang: -0.1 });
var C4 = "#a7d6bf";
var TAN = "#c2925f";
var BRONZE2 = "#a8946c";
var SILVER4 = "#b9bdc6";
var PIT17 = "#1b1a22";
var MAT2 = "#7d6654";
var vespa = { id: "vespa", name: "Vespa Primavera", line: "Italian scooter  /  11 hp", frame: F6, tune: { top: 0.52, push: 0.55, lean: -0.2, quick: 1.1, dirt: 0.1 }, voice: VOICES.vespa, build(on) {
  const paint = shine(C4), chrome = shine(CHROME5), black = hull(BLACK2), Z = (y) => forkAt(F6, y), rims = { rim: "#d5d9e0", kind: "cast", n: 5, spoke: BRONZE2, tyre: 0.07 };
  on(PART.FRONT, (b) => {
    wheel(b, F6.front, 0.054, rims);
    across(b, -0.03, 0.03, F6.front.r, F6.front.z, 0.034, hull(BRONZE2), 0.034, 12);
    brake(b, F6.front, -0.052, 0.09);
  });
  on(PART.REAR, (b) => wheel(b, F6.rear, 0.058, rims));
  on(PART.BODY, (b) => {
    const S2 = new Form([[0.345, [[0, 0.405], [0.06, 0.402], [0.105, 0.398], [0.168, 0.375], [0.166, 0.355], [0.1, 0.345], [0, 0.345]]], [0.41, [[0, 0.44], [0.06, 0.436], [0.108, 0.43], [0.186, 0.395], [0.184, 0.374], [0.1, 0.34], [0, 0.335]]], [0.5, [[0, 0.47], [0.06, 0.464], [0.105, 0.45], [0.197, 0.392], [0.194, 0.37], [0.11, 0.32], [0, 0.312]]], [0.56, [[0, 0.52], [0.058, 0.508], [0.098, 0.47], [0.199, 0.382], [0.196, 0.36], [0.11, 0.3], [0, 0.292]]], [0.6, [[0, 0.538], [0.06, 0.524], [0.094, 0.468], [0.198, 0.374], [0.195, 0.352], [0.11, 0.285], [0, 0.278]]], [0.72, [[0, 0.492], [0.056, 0.478], [0.088, 0.425], [0.186, 0.338], [0.183, 0.316], [0.11, 0.238], [0, 0.232]]], [0.84, [[0, 0.432], [0.05, 0.418], [0.078, 0.372], [0.162, 0.296], [0.158, 0.276], [0.095, 0.208], [0, 0.204]]], [0.93, [[0, 0.375], [0.044, 0.363], [0.066, 0.325], [0.128, 0.262], [0.124, 0.245], [0.07, 0.215], [0, 0.212]]], [0.985, [[0, 0.322], [0.032, 0.314], [0.048, 0.29], [0.072, 0.25], [0.068, 0.236], [0.04, 0.225], [0, 0.222]]]], 3, 2, 1).draw(b, paint);
    both((s) => b.bar([[0.345, 0.168, 0.365], [0.41, 0.186, 0.385], [0.5, 0.197, 0.381], [0.56, 0.199, 0.371], [0.6, 0.198, 0.363], [0.72, 0.186, 0.327], [0.84, 0.162, 0.286], [0.93, 0.128, 0.253], [0.985, 0.07, 0.243]].map(([y, x, z]) => [s * (x + 2e-3), y, z]), 8e-3, chrome, 7, 30));
    line(b, S2, "n", [[0.05, 0.985], [0.052, 0.9], [0.064, 0.8], [0.07, 0.7], [0.074, 0.6]], null);
    for (const y of [0.625, 0.65, 0.675, 0.7]) line(b, S2, "n", [[-0.034, y], [0.034, y + 2e-3]], PIT17, 55e-4, { only: 1 });
    mark(b, S2, "n", [[0, 0.905], [0.018, 0.902], [0.02, 0.88], [0.012, 0.86], [0, 0.855]], "#2c4f9e", {});
    mark(b, S2, "n", [[0.098, 0.7], [0.112, 0.76], [0.124, 0.765], [0.126, 0.66], [0.112, 0.61], [0.102, 0.615]], "#f5f2ea", { round: true, glow: 0.15 });
    line(b, S2, "b", [[0.1, 0.86], [0.115, 0.74], [0.105, 0.58], [-0.105, 0.58], [-0.115, 0.74], [-0.1, 0.86], [0.1, 0.86]], null, 0, { only: 1 });
    mark(b, S2, "b", [[0, 0.9], [0.01, 0.895], [0.01, 0.88], [0, 0.875]], PIT17, {});
    b.loft([[0.4, 0.375, 0.172], [0.33, 0.335, 0.19], [0.12, 0.32, 0.19], [-0.02, 0.325, 0.175], [-0.1, 0.34, 0.15]].map(([z, y, w]) => [[-w, y - 6e-3, z], [-w * 0.55, y, z], [0, y + 0.01, z], [w * 0.55, y, z], [w, y - 6e-3, z], [w * 0.92, y - 0.055, z], [w * 0.5, y - 0.085, z], [-w * 0.5, y - 0.085, z], [-w * 0.92, y - 0.055, z]]), paint);
    for (const x of [-0.155, -0.125, -0.095, 0.095, 0.125, 0.155]) b.bar([[x, 0.388, 0.395], [x, 0.342, 0.33], [x, 0.328, 0.2], [x, 0.326, 0.1], [x, 0.332, 0.01]], 8e-3, bare(MAT2), 5, 14);
    b.loft([[0.33, 0.356], [0.16, 0.342], [0.02, 0.35]].map(([z, y]) => [[-0.06, y - 0.02, z], [-0.055, y, z], [0.055, y, z], [0.06, y - 0.02, z]]), hull(MAT2));
    both((s) => b.bar([[s * 0.168, 0.366, 0.395], [s * 0.192, 0.326, 0.32], [s * 0.194, 0.31, 0.12], [s * 0.178, 0.316, -0.02], [s * 0.155, 0.328, -0.09]], 85e-4, chrome, 6, 18));
    const B3 = new Form([[0.01, [[0, 0.52], [0.055, 0.51], [0.085, 0.45], [0.08, 0.38], [0.05, 0.3], [0, 0.29]]], [-0.045, [[0, 0.665], [0.075, 0.655], [0.118, 0.58], [0.116, 0.44], [0.085, 0.3], [0, 0.28]]], [-0.14, [[0, 0.705], [0.1, 0.698], [0.158, 0.62], [0.182, 0.49], [0.14, 0.345], [0, 0.325]]], [-0.3, [[0, 0.715], [0.115, 0.71], [0.182, 0.645], [0.22, 0.515], [0.182, 0.385], [0, 0.365]]], [-0.5, [[0, 0.73], [0.115, 0.724], [0.182, 0.662], [0.218, 0.545], [0.178, 0.425], [0, 0.41]]], [-0.68, [[0, 0.73], [0.1, 0.722], [0.158, 0.665], [0.184, 0.568], [0.148, 0.47], [0, 0.458]]], [-0.8, [[0, 0.68], [0.075, 0.672], [0.118, 0.625], [0.134, 0.56], [0.105, 0.505], [0, 0.498]]], [-0.865, [[0, 0.605], [0.05, 0.6], [0.076, 0.578], [0.08, 0.55], [0.06, 0.528], [0, 0.522]]]], 3, 3).draw(b, paint);
    line(b, B3, "s", [[-0.1, 0.34], [-0.085, 0.45], [-0.11, 0.56], [-0.19, 0.65], [-0.33, 0.672], [-0.52, 0.66], [-0.68, 0.6], [-0.8, 0.54]], null, 0, { round: true });
    line(b, B3, "s", [[-0.3, 0.5], [-0.46, 0.512], [-0.62, 0.532]], CHROME5, 5e-3, { round: true, only: -1 });
    for (let i = 0; i < 5; i++) line(b, B3, "s", [[-0.24 - i * 0.012, 0.58 - i * 0.026], [-0.44 - i * 0.01, 0.594 - i * 0.026]], PIT17, 55e-4, { only: 1 });
    word(b, B3, "VESPA", -0.66, 0.525, 0.032, "#e9edf2", { slant: 0.35 });
    mark(b, B3, "b", [[0, 0.655], [0.05, 0.65], [0.062, 0.6], [0.045, 0.565], [0, 0.56]], "#d8342c", { round: false, glow: 0.55, lift: 0.012, thick: 0.012 });
    mark(b, B3, "s", [[-0.735, 0.64], [-0.795, 0.6], [-0.815, 0.575], [-0.77, 0.59]], "#ffc27a", { glow: 0.2 });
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
      const e2 = [[-0.16, 0.315, 0.255, 0.105, 0.12], [-0.28, 0.345, 0.215, 0.105, 0.15], [-0.42, 0.325, 0.18, 0.105, 0.155], [-0.56, 0.315, 0.15, 0.105, 0.16], [-0.66, 0.29, 0.165, 0.105, 0.15], [-0.72, 0.25, 0.2, 0.105, 0.13]];
      b.loft(e2.map(([z, t, l, x0, x1]) => [[x0 - 0.03, t, z], [x1 - 0.012, t - 0.012, z], [x1, (t + l) / 2, z], [x1 - 0.012, l + 0.012, z], [x0 - 0.03, l, z]]), shine(SILVER4));
      b.rbox(6e-3, 0.035, 0.1, 0.158, 0.225, -0.5, 3e-3, hull("#dfe3e8"));
      for (const [y, z] of [[0.3, -0.24], [0.215, -0.24], [0.19, -0.64], [0.275, -0.66]]) b.ball(6e-3, 0.01, 0.01, 0.148, y, z, bare(DARK2), 0, 5);
    }
    b.bar([[-0.03, 0.22, -0.22], [-0.09, 0.17, -0.3], [-0.125, 0.175, -0.4]], 0.022, hull("#8d929c"), 8);
    b.bar([[-0.125, 0.18, -0.39], [-0.128, 0.215, -0.48], [-0.128, 0.215, -0.72], [-0.126, 0.19, -0.77]], 0.062, hull("#2f2e38"), 12);
    b.loft([[-0.46, 0.245, 0.185], [-0.58, 0.262, 0.168], [-0.72, 0.25, 0.18]].map(([z, t, l]) => [[-0.184, t, z], [-0.198, (t + l) / 2, z], [-0.184, l, z], [-0.176, l, z], [-0.176, t, z]]), shine(SILVER4));
    for (const y of [0.197, 0.217, 0.237]) b.bar([[-0.197, y, -0.52], [-0.198, y, -0.67]], 55e-4, bare(PIT17), 5);
    b.bar([[-0.125, 0.165, -0.76], [-0.125, 0.155, -0.805]], 0.014, hull(DARK2), 7);
    shock(b, [0.1, 0.44, -0.66], [0.1, F6.rear.r + 0.04, F6.rear.z - 0.03], 0.024, CHROME5);
    guard(b, F6.rear, 0.9, 2.5, 0.06, 0.045, hull("#2b2a33"), { deep: 0.02, n: 8 });
  });
  on(PART.BARS, (b) => {
    b.bar([[0, 1, Z(1)], [0, 0.5, Z(0.5)]], 0.03, paint, 9);
    b.bar([[0, 0.5, Z(0.5)], [0.062, 0.44, Z(0.44)], [0.078, 0.3, F6.front.z - 0.075], [0.078, F6.front.r, F6.front.z]], 0.021, hull(STEEL2), 8);
    shock(b, [0.078, 0.44, Z(0.42) + 0.02], [0.078, 0.25, F6.front.z - 0.01], 0.021, CHROME5);
    across(b, 0.06, 0.098, F6.front.r, F6.front.z, 0.03, hull(BRONZE2), 0.026, 12);
    const M = body(b, [[0.93, [[0, 0.405], [0.025, 0.4], [0.034, 0.385], [0.026, 0.375], [0, 0.378]]], [0.88, [[0, 0.462], [0.055, 0.45], [0.072, 0.405], [0.066, 0.372], [0, 0.385]]], [0.8, [[0, 0.512], [0.075, 0.496], [0.098, 0.425], [0.092, 0.35], [0, 0.4]]], [0.68, [[0, 0.545], [0.085, 0.526], [0.112, 0.43], [0.104, 0.3], [0, 0.465]]], [0.56, [[0, 0.535], [0.08, 0.516], [0.104, 0.42], [0.098, 0.29], [0, 0.47]]], [0.475, [[0, 0.49], [0.06, 0.474], [0.08, 0.4], [0.076, 0.31], [0, 0.42]]], [0.43, [[0, 0.42], [0.035, 0.412], [0.05, 0.38], [0.046, 0.34], [0, 0.36]]]], paint);
    line(b, M, "t", [[0, 0.9], [0, 0.79], [0, 0.7]], CHROME5, 6e-3);
    b.bar([[-0.02, 0.5, 0.838], [0, 0.508, 0.842], [0.02, 0.5, 0.838]], 7e-3, chrome, 5);
    const HD = body(b, [[0.44, [[0, 1.142], [0.058, 1.12], [0.082, 1.062], [0.058, 1.004], [0, 0.982]]], [0.37, [[0, 1.16], [0.076, 1.135], [0.102, 1.064], [0.074, 0.985], [0, 0.962]]], [0.28, [[0, 1.158], [0.086, 1.13], [0.116, 1.06], [0.072, 0.985], [0, 0.962]]], [0.205, [[0, 1.105], [0.076, 1.092], [0.104, 1.05], [0.06, 1], [0, 0.985]]]], paint);
    lamp(b, 0, 1.062, 0.44, 0.078, CHROME5, 0.03);
    mark(b, HD, "t", [[0, 0.305], [0.05, 0.3], [0.062, 0.262], [0.045, 0.225], [0, 0.218]], "#d5d9e0", { lift: 6e-3 });
    mark(b, HD, "t", [[0, 0.292], [0.04, 0.288], [0.048, 0.262], [0.034, 0.238], [0, 0.232]], "#2b3a45", { lift: 0.01 });
    both((s) => {
      b.loft([[0.085, 1.058, 0.262, 0.04], [0.16, 1.054, 0.25, 0.033], [0.235, 1.048, 0.236, 0.026]].map(([x, y, z, r]) => Array.from({ length: 8 }, (_, i) => [s * x, y + Math.sin(i * 0.785) * r, z + Math.cos(i * 0.785) * r])), paint);
      b.rbox(0.05, 0.046, 0.05, s * 0.245, 1.022, 0.23, 0.014, chrome);
    });
    bars(b, F6, [[0.235, 1.048, 0.236]], { c: CHROME5, mirror: CHROME5, grip: MAT2, r: 0.017, lift: 0.2 });
  });
  on(PART.STAND, (b) => {
    for (const s of [-1, 1]) b.bar([[s * F6.stand.x, F6.stand.y, F6.stand.z], [s * 0.12, 0.012, F6.stand.z - 0.05]], 0.012, hull(BLACK2), 6);
  });
} };

// src/world/bikeModels.ts
var BIKES = [panigale, softail, gs, ktm, thruxton, vespa];

// src/world/Clusters.ts
import * as THREE5 from "three";

// src/world/order.ts
var KEPT = 20;
var ids = new Int32Array(0);
function order(list2) {
  const total = list2.length, corner = new Int32Array(total), name = [];
  let high = 0;
  for (let i = 0; i < total; i++) if (list2[i] > high) high = list2[i];
  if (ids.length <= high) ids = new Int32Array(high * 2 + 1);
  for (let i = 0; i < total; i++) {
    const v4 = list2[i];
    if (!ids[v4]) ids[v4] = name.push(v4);
    corner[i] = ids[v4] - 1;
  }
  for (const v4 of name) ids[v4] = 0;
  const n = name.length, left = new Int32Array(n), from = new Int32Array(n + 1), seen = new Int32Array(n), done = new Uint8Array(total / 3), out = new Uint32Array(total), stack = [];
  let to = 0;
  for (const v4 of corner) left[v4]++;
  for (let v4 = 0; v4 < n; v4++) from[v4 + 1] = from[v4] + left[v4];
  const fill = from.slice(), at = new Int32Array(total);
  for (let i = 0; i < total; i++) at[fill[corner[i]]++] = i / 3 | 0;
  let now = KEPT + 1, v3 = 0, next = 0;
  while (v3 >= 0) {
    const ring = [];
    for (let j = from[v3]; j < from[v3 + 1]; j++) {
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
    v3 = best;
  }
  return out;
}

// src/world/Clusters.ts
var MOST = 900;
var MARGIN = 0.3;
var FIRE = 17;
var known = /* @__PURE__ */ new WeakMap();
function group(g, cuts = [], round = false) {
  const index = g.index, I = index.array, P2 = g.attributes.position.array, M = g.attributes.aMeta.array, total = I.length, count = total / 3, ends = [.../* @__PURE__ */ new Set([0, ...cuts, total])].filter((c) => c >= 0 && c <= total).sort((a, b) => a - b), starts = [], balls2 = [], bones = [], out = I.slice(), mid = [new Float32Array(count), new Float32Array(count), new Float32Array(count)];
  for (let t = 0; t < count; t++) for (let k = 0; k < 3; k++) mid[k][t] = P2[I[t * 3] * 3 + k] + P2[I[t * 3 + 1] * 3 + k] + P2[I[t * 3 + 2] * 3 + k];
  let to = 0;
  const close = (l, bone) => {
    let x0 = Infinity, y0 = x0, z0 = x0, x1 = -x0, y1 = x1, z1 = x1, fire = 0;
    starts.push(to, l.length * 3);
    l.sort();
    const corners = new Uint32Array(l.length * 3);
    for (let j = 0; j < l.length; j++) for (let k = 0; k < 3; k++) corners[j * 3 + k] = I[l[j] * 3 + k];
    for (const v3 of round ? order(corners) : corners) {
      const x = P2[v3 * 3], y = P2[v3 * 3 + 1], z = P2[v3 * 3 + 2];
      out[to++] = v3;
      if (M[v3 * 4 + 1] === FIRE) fire = 1.9;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    balls2.push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + MARGIN + fire);
    bones.push(bone);
  };
  const halve = (l, bone) => {
    if (l.length <= MOST) {
      close(l, bone);
      return;
    }
    let m = mid[0], most = -1;
    for (const q of mid) {
      let a2 = Infinity, b = -Infinity;
      for (const t of l) {
        const v3 = q[t];
        if (v3 < a2) a2 = v3;
        if (v3 > b) b = v3;
      }
      if (b - a2 > most) {
        most = b - a2;
        m = q;
      }
    }
    const h = l.length >> 1;
    let a = 0, z = l.length - 1;
    while (a < z) {
      const p = m[l[a + z >> 1]];
      let i = a, j = z;
      while (i <= j) {
        while (m[l[i]] < p) i++;
        while (m[l[j]] > p) j--;
        if (i <= j) {
          const t = l[i];
          l[i++] = l[j];
          l[j--] = t;
        }
      }
      if (h <= j) z = j;
      else if (h >= i) a = i;
      else break;
    }
    halve(l.subarray(0, h), bone);
    halve(l.subarray(h), bone);
  };
  for (let c = 0; c + 1 < ends.length; c++) {
    const by = /* @__PURE__ */ new Map();
    for (let i = ends[c]; i < ends[c + 1]; i += 3) {
      const b = M[I[i] * 4], l = by.get(b);
      if (l) l.push(i / 3);
      else by.set(b, [i / 3]);
    }
    for (const [b, l] of by) halve(Int32Array.from(l), b);
  }
  I.set(out);
  known.set(index, { at: new Uint32Array(starts), ball: new Float32Array(balls2), bone: new Uint8Array(bones), n: bones.length, size: I.BYTES_PER_ELEMENT });
  return g;
}
var hands = /* @__PURE__ */ new WeakMap();
function hand(r) {
  let h = hands.get(r);
  if (h) return h;
  const gl = r.getContext(), ext = gl.getExtension("WEBGL_multi_draw"), made2 = h = { ext, on: false, n: 0, counts: new Int32Array(2048), offs: new Int32Array(2048), drawn: 0, left: 0 };
  hands.set(r, h);
  if (!ext) return h;
  const plain = gl.drawElements.bind(gl);
  gl.drawElements = (mode, count, type, offset) => {
    if (!made2.on) {
      plain(mode, count, type, offset);
      return;
    }
    if (made2.n === 1) plain(mode, made2.counts[0], type, made2.offs[0]);
    else if (made2.n) ext.multiDrawElementsWEBGL(mode, made2.counts, 0, type, made2.offs, 0, made2.n);
  };
  return h;
}
var nearest = /* @__PURE__ */ new WeakSet();
var line2 = [];
var rank = [];
var planes = new THREE5.Frustum();
var both2 = new THREE5.Matrix4();
function before(r, _s, camera, geometry, material) {
  const G4 = geometry.index && known.get(geometry.index), h = hand(r);
  if (!G4 || !h.ext) return;
  const from = geometry.drawRange.start, to = Math.min(geometry.index.count, from + geometry.drawRange.count), B3 = material.uniforms?.uBones?.value;
  planes.setFromProjectionMatrix(both2.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), r.coordinateSystem);
  if (h.counts.length < G4.n) {
    h.counts = new Int32Array(G4.n);
    h.offs = new Int32Array(G4.n);
  }
  let a = 0, z = G4.n;
  while (a < z) {
    const m = a + z >> 1;
    if (G4.at[m * 2] < from) a = m + 1;
    else z = m;
  }
  let n = 0, end = -1;
  const near = nearest.has(this), e0 = camera.matrixWorld.elements;
  line2.length = 0;
  for (let i = a; i < G4.n; i++) {
    const s = G4.at[i * 2], c = G4.at[i * 2 + 1];
    if (s >= to) break;
    let x = G4.ball[i * 4], y = G4.ball[i * 4 + 1], w = G4.ball[i * 4 + 2], q = G4.ball[i * 4 + 3];
    if (B3 && G4.bone[i] && B3[G4.bone[i]] || B3 && !G4.bone[i]) {
      const e2 = B3[G4.bone[i]].elements, X = x, Y2 = y, Z = w;
      x = e2[0] * X + e2[4] * Y2 + e2[8] * Z + e2[12];
      y = e2[1] * X + e2[5] * Y2 + e2[9] * Z + e2[13];
      w = e2[2] * X + e2[6] * Y2 + e2[10] * Z + e2[14];
      q *= Math.max(Math.hypot(e2[0], e2[1], e2[2]), Math.hypot(e2[4], e2[5], e2[6]), Math.hypot(e2[8], e2[9], e2[10]));
    }
    let see = true;
    for (const p of planes.planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * w + p.constant < -q) {
      see = false;
      break;
    }
    if (!see) {
      h.left += c / 3;
      continue;
    }
    h.drawn += c / 3;
    if (near) {
      line2.push(i);
      rank[i] = Math.hypot(x - e0[12], y - e0[13], w - e0[14]) - q;
      continue;
    }
    if (end === s) h.counts[n - 1] += c;
    else {
      h.counts[n] = c;
      h.offs[n++] = s * G4.size;
    }
    end = s + c;
  }
  if (near) {
    line2.sort((i, j) => rank[i] - rank[j]);
    for (const i of line2) {
      const s = G4.at[i * 2], c = G4.at[i * 2 + 1];
      if (end === s) h.counts[n - 1] += c;
      else {
        h.counts[n] = c;
        h.offs[n++] = s * G4.size;
      }
      end = s + c;
    }
  }
  h.n = n;
  h.on = true;
}
function after(r) {
  const h = hands.get(r);
  if (h) h.on = false;
}
function trim(x, sorted = false) {
  if (sorted) nearest.add(x);
  x.onBeforeRender = before;
  x.onAfterRender = after;
  return x;
}

// src/world/Speedway.ts
import * as THREE15 from "three";

// src/world/Environment.ts
import * as THREE13 from "three";

// src/world/shaders.ts
import * as THREE7 from "three";

// src/avatar/shaders.ts
import * as THREE6 from "three";
function shadowTarget(size) {
  const n = size || 1, d = new THREE6.DepthTexture(n, n, THREE6.UnsignedShortType);
  d.compareFunction = THREE6.LessEqualCompare;
  d.minFilter = d.magFilter = THREE6.LinearFilter;
  return new THREE6.WebGLRenderTarget(n, n, { depthTexture: d, minFilter: THREE6.NearestFilter, magFilter: THREE6.NearestFilter });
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

// src/data/portfolioData.ts
var IMG = "/assets/img/";
var profile2 = {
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
  email: { label: "Email", handle: profile2.email, url: `mailto:${profile2.email}` },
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
  { id: "rider", title: "Full Throttle", hint: "Take a motorbike for a ride outside" },
  { id: "cat", title: "Cat Person", hint: "Pet the cat" },
  { id: "lights", title: "Lights Out", hint: "Switch off every light in the house" },
  { id: "seats", title: "Musical Chairs", hint: "Sit in five different places" },
  { id: "music", title: "Vinyl Lover", hint: "Play the record in the living room" },
  { id: "sharks", title: "Shark Spotter", hint: "Walk to the edge of the island and watch the water" },
  { id: "driver", title: "Behind the Wheel", hint: "Drive a car out of the showroom" },
  { id: "passenger", title: "Shotgun", hint: "Take a passenger seat in a car or on a motorbike" },
  { id: "horns", title: "Make Some Noise", hint: "Sound the horn of ten different cars and bikes" },
  { id: "speed", title: "Need for Speed", hint: "Get the speedometer on the race track to 250 km/h" },
  { id: "lap", title: "Clean Lap", hint: "Drive one lap of the race track without cutting a corner" },
  { id: "finish", title: "Chequered Flag", hint: "Finish a race of three laps" },
  { id: "bikes", title: "Two Wheels Good", hint: "Ride all seven motorbikes" },
  { id: "collector", title: "The Collector", hint: "Drive all eleven cars" },
  { id: "swim", title: "Into the Blue", hint: "Go for a swim in the sea" },
  { id: "bait", title: "Shark Bait", hint: "Swim out too far and meet the sharks" },
  { id: "coconut", title: "Island Time", hint: "Drink a coconut at the beach bar" },
  { id: "hammock", title: "Do Not Disturb", hint: "Lie down in the hammock on the beach" },
  { id: "tour", title: "Grand Tour", hint: "See all five rooms, the beach, the race track and the speed strip" },
  { id: "jumps", title: "Spring Heels", hint: "Jump 25 times" },
  { id: "armful", title: "Armful of Cat", hint: "Pick up each of the five cats once" },
  { id: "parade", title: "Cat Parade", hint: "Call the cats and walk 40 metres with them" },
  { id: "eyes", title: "Eyes on the Road", hint: "Drive or ride 300 metres in first person" },
  { id: "drag", title: "Straight Shooter", hint: "Finish a timed run down the speed strip" },
  { id: "fast", title: "The 300 Club", hint: "Reach 300 km/h on the speed strip" },
  { id: "night", title: "Night Owl", hint: "Light the campfire on the beach at night" }
];
var channels = [
  { id: "rag", ch: "01", title: projects[0].title, line: projects[0].role, text: projects[0].summary, image: projects[0].image, live: projects[0].live, github: projects[0].github },
  { id: "transformer", ch: "02", title: projects[1].title, line: projects[1].role, text: projects[1].summary, image: projects[1].image, live: projects[1].live, github: projects[1].github },
  { id: "about", ch: "03", title: "About Me", line: profile2.tagline, text: profile2.bio, image: profile2.about, live: void 0, github: links.github.url }
];

// src/world/shaders.ts
var RIG = (
  /* glsl */
  `
  uniform mat4 uBones[${BONE.COUNT}]; uniform float uTime,uHopY; uniform vec4 uHop;   // a trophy that has just been won: which one, where it stands, how far it has turned
  vec3 rig(vec3 p,vec4 meta,out mat4 B){ B=uBones[int(meta.x+.5)];
    if(meta.z>.5&&abs(meta.z-uHop.x)<.5&&abs(meta.y-17.)>.5){ float c=cos(uHop.w),s=sin(uHop.w); B=mat4(c,0.,-s,0., 0.,1.,0.,0., s,0.,c,0., uHop.y-c*uHop.y-s*uHop.z,uHopY,uHop.z+s*uHop.y-c*uHop.z,1.)*B; }
    vec3 w=(B*vec4(p,1.)).xyz;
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
var SIDE = 512;
var lattice = () => {
  const f = Math.fround, fr = (x) => f(x - Math.floor(x)), h = (x, y) => {
    let a = fr(f(f(x) * f(0.1031))), b = fr(f(f(y) * f(0.1031))), c = a;
    const d = f(f(f(a * f(b + f(33.33))) + f(b * f(c + f(33.33)))) + f(c * f(a + f(33.33))));
    a = f(a + d);
    b = f(b + d);
    c = f(c + d);
    return fr(f(f(a + b) * c));
  };
  const one = new Float32Array(SIDE * SIDE), at = (i) => i < SIDE / 2 ? i : i - SIDE, all = new Uint8Array(SIDE * SIDE * 4);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) one[y * SIDE + x] = h(at(x), at(y));
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const u = (x + 1) % SIDE, v3 = (y + 1) % SIDE * SIDE;
    all.set([one[y * SIDE + x], one[y * SIDE + u], one[v3 + x], one[v3 + u]].map((q) => Math.round(q * 255)), (y * SIDE + x) * 4);
  }
  const t = new THREE7.DataTexture(all, SIDE, SIDE);
  t.needsUpdate = true;
  return t;
};
var made = null;
var noiseTable = () => made ??= { value: lattice() };
var NOISE = (
  /* glsl */
  `
  uniform sampler2D uLattice;
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 h=texelFetch(uLattice,ivec2(i)&511,0);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}`
);
var HOUSE_VERT = (
  /* glsl */
  `
  attribute vec4 aCol,aLamp,aLamp2,aSwitch,aMeta; ${RIG} ${VEIL_IN} uniform vec4 uLamp[${LIGHT_SLOTS}];   // every light: colour times brightness, and how far it is on
  varying vec3 vN,vW,vO,vLamp; varying vec4 vCol; flat varying vec4 vMeta; flat varying vec3 vRx,vRy;   // vRx, vRy: how the thing is turned
  #ifdef DECAL
    varying vec2 vUv;
  #endif
  void main(){ mat4 B; vec3 w=rig(position,aMeta,B); vN=mat3(B)*normal; vW=w; vO=position; vCol=aCol; vMeta=vec4(aMeta.xyz,aSwitch.z); vRx=B[0].xyz; vRy=B[1].xyz; int b=int(aSwitch.x+.5); 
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
var HOUSE_FRAG = (
  /* glsl */
  `
  uniform float uTime,uPx,uGlow,uAch[${achievements.length + 1}]; uniform sampler2D uAO,uCast; uniform vec4 uAORect,uCastRect; uniform vec3 uHaze;
  varying vec3 vN,vW,vO,vLamp; varying vec4 vCol; flat varying vec4 vMeta; flat varying vec3 vRx,vRy;
  #ifdef DECAL
    varying vec2 vUv; uniform sampler2D uAtlas;
  #endif
  ${SHADOW_GLSL} ${NOISE} ${HOUSE_LIGHT} ${VEIL_OUT} ${PBR_GLSL}
  float line(float x,float w,float f){ float d=abs(fract(x-.5)-.5);   // f: how much x changes from pixel to pixel. Asked for inside an if, the card would run every branch for every pixel
    return (1.-smoothstep(w,w+f*1.2,d))*clamp(1.4-f*5.,0.,1.); }
  void main(){ PAINT_VEIL;
    vec3 N=normalize(vN), c=vCol.rgb; int fx=int(vMeta.y+.5); float glow=vCol.a, big=vn(vW.xz*.9+vW.y*1.3);
    #ifdef DECAL
      vec4 tx=texture2D(uAtlas,vUv); if(tx.a<.35)discard; c=tx.rgb*c;
      c*=lightAt(N,vW,vLamp)*(1.-glow)+glow*uGlow;
    #else
      vec2 g=vW.xz; float rough=1.; int mt=int(vMeta.w+.5); vec3 sp=vO;
      mat3 R=mat3(normalize(vRx),normalize(vRy),normalize(cross(vRx,vRy))); vec3 No=N*R, pdx=dFdx(vO), pdy=dFdy(vO), dn=fwidth(N); vec2 dg=fwidth(vW.xz); float dh=fwidth(vO.y);   // the normal as the thing itself sees it
      if(fx==2){ float row=floor(g.y/.30), off=hash(vec2(row,3.))*7., k=floor((g.x+off)/1.9), t=hash(vec2(row,k)); sp+=vec3(t*7.3,0.,row*.37+t*3.1); c*=.90+.17*t; c*=.97+.06*vn(vec2(g.x*1.6,g.y*16.)); rough=1.-.34*max(line(g.y/.30,.022,dg.y/.30),line((g.x+off)/1.9,.005,dg.x/1.9)); if(N.y<0.)rough=mix(1.,rough,.42); }
      else if(fx==3){ vec2 q=g/.72; float ck=mod(floor(q.x)+floor(q.y),2.); c*=mix(.93,1.05,ck); rough=1.-.20*max(line(q.x,.016,dg.x/.72),line(q.y,.016,dg.y/.72)); }
      else if(fx==4){ c*=.93+.12*vn(g*2.3); rough=1.-.20*max(line(g.x/2.4,.006,dg.x/2.4),line(g.y/2.4,.006,dg.y/2.4)); }
      else if(fx==5){ c*=.93+.12*hash(floor(g*22.)); vec2 q=abs(fract(g*2.2)-.5); c*=1.+.10*step(abs(q.x+q.y-.36),.045)*clamp(1.5-dg.x*30.,0.,1.); }
      else if(fx==6){ float n=vn(g*.55)+.5*vn(g*1.7+7.); c=mix(c,c*vec3(1.16,1.12,.80),smoothstep(.62,.66,n)); c=mix(c,c*vec3(.78,.86,.80),smoothstep(.98,1.02,n)); c*=.96+.08*vn(g*9.); }
      else if(fx==7){ vec3 o=vO; c*=.95+.09*vn(vec2((o.x+o.z)*1.8,o.y*1.8)*vec2(1.,7.)); }
      else if(fx==8){ float ph=hash(floor(vO.xy*31.)+floor(vO.zy*17.)), on=step(.38,fract(uTime*(.35+ph*1.4)+ph*7.)); c*=.25+on; glow*=on; }
      else if(fx==9){ c*=.84+.30*step(.5,vn(vec2(vW.x+vW.z,vW.y*2.2)*1.2)); }
      else if(fx==10){ vec2 q=g/vec2(1.15,.8); q.x+=.5*mod(floor(q.y),2.); c*=.90+.18*hash(floor(q)); rough=1.-.26*max(line(q.x,.03,dg.x/1.15),line(q.y,.03,dg.y/.8)); }
      else if(fx==13){ vec2 q=abs(N.z)>abs(N.x)?vec2(vW.x,vO.y):vec2(vW.z,vO.y); vec2 dq=vec2(abs(N.z)>abs(N.x)?dg.x:dg.y,dh)/vec2(.36,.155); q/=vec2(.36,.155); float row=floor(q.y); q.x+=.5*mod(row,2.); vec2 f=fract(q); float t=hash(vec2(floor(q.x),row)), k=clamp(1.5-dq.y*2.4,0.,1.); sp+=vec3(t*5.1,t*3.7,t*2.3);   // scalloped tiles
        float lip=.22*(1.-sqrt(max(0.,1.-pow(abs(f.x*2.-1.),2.2)))); c*=mix(1.,.86+.26*t,.35+.65*k); rough=1.-k*(.42*(1.-smoothstep(lip+.02,lip+.10+dq.y,f.y))+.16*smoothstep(.55,1.,f.y)+.26*(1.-smoothstep(.02,.05+dq.x,min(f.x,1.-f.x)))*step(lip,f.y)); }
      else if(fx==14){ vec2 q=vec2(abs(N.x)>.5?vW.z:vW.x,vO.y)/vec2(.30,.115); q.x+=.5*mod(floor(q.y),2.); float t=hash(floor(q)); c*=.84+.30*t; sp+=vec3(t*5.1,t*3.7,t*2.3); rough=1.-.30*max(line(q.x,.03,(abs(N.x)>.5?dg.y:dg.x)/.30),line(q.y,.05,dh/.115)); }
      else if(fx==12){ float a=uAch[int(vMeta.z+.5)]; c=mix(vec3(.36,.34,.40),c,a); glow=max(glow,a*.22); }
      else if(fx==16){ float wet=smoothstep(-.60,-.70,vW.y+(vn(g*.8)-.5)*.10), far=clamp(1.3-dg.x*7.,0.,1.), wind=vn(g*.35)*3.;   // sand: wind ripples, warm patches, specks, dark where the sea has been
        float rip=sin((g.y*.8+g.x*.35)*7.5+wind*2.6+vn(g*1.3)*1.6); c*=1.+.045*far*(1.-wet)*smoothstep(.2,.9,rip)-.055*far*(1.-wet)*smoothstep(.3,.95,-rip); c=mix(c,c*vec3(1.05,1.01,.93),smoothstep(.55,.60,vn(g*.42+3.)));
        float sp=hash(floor(g*26.)); c*=1.-.16*far*step(.972,sp)+.12*far*step(sp,.018); c=mix(c,c*vec3(.70,.66,.66),wet*.85); c=mix(c,vec3(.95,.93,.86),.35*wet*smoothstep(.80,.88,vn(g*vec2(1.1,1.4)+uTime*.05))); }
      else if(fx==17){ float h=vW.y+.10*vn(vec2(vO.x*7.+vMeta.z*3.,vO.y*5.-uTime*3.6)); c=mix(mix(vec3(1.,.90,.52),vec3(1.,.72,.26),smoothstep(.15,.18,h)),c,smoothstep(.33,.37,h)); c=mix(c,vec3(.90,.27,.12),smoothstep(.72,.78,h)*step(vMeta.z,29.)*.8); }   // yellow at the foot, orange, red tips; no discard in here, it would slow down every wall and floor
      else if(fx==18){ float far=clamp(1.3-dg.x*6.,0.,1.), sp=hash(floor(g*30.)); c*=.95+.07*vn(g*.7)+.05*vn(g*vec2(3.1,2.7)); c*=1.+far*(.16*step(.95,sp)-.12*step(sp,.06)); }   // asphalt: old patches and bright chippings
      if(fx==16||fx==6) cover=textureLod(uCast,(vW.xz-uCastRect.xy)/uCastRect.zw,max(0.,log2(max(dg.x,dg.y)*float(textureSize(uCast,0).x)/uCastRect.z+1e-6))).r;
      c*=rough*(.955+.09*big);
      vec3 L=lightAt(N,vW,vLamp), V=normalize(cameraPosition-vW), spec=vec3(0.);
      float away=length(cameraPosition-vW), metal=M_METAL[mt], coat=M_COAT[mt];
      if(mt!=${MAT.PLAIN}&&(away<(uFine>.5?34.:18.)||metal+coat>.5)){   // what it is made of: relief, tone, and light thrown back as that material does
        Surf q=surf(mt,sp,No,pdx,pdy,uFine>.5&&away<8.); vec3 Np=normalize(R*q.n); if(dot(Np,V)<0.) Np=normalize(Np-V*dot(Np,V)*1.02); float room=under(vW+N*.12);
        if(fx==12) metal*=uAch[int(vMeta.z+.5)];
        c*=q.tone; L*=1.+1.15*(dot(Np,uKey)-dot(N,uKey))*(.35+.65*sunlit)+.45*(Np.y-N.y);
        float rg=clamp(sqrt(q.rough*q.rough+min(dot(dn,dn)*.35,.30)),.05,1.);   // relief too fine to see turns into roughness instead of glitter
        rg=mix(rg,min(1.,rg+.25),1.-rough);
        if(rg<.74||metal+coat>.04){ vec3 f0=mix(vec3(.04),c,metal); bool lacquer=coat>.5;   // under lacquer only the sun finds the paint itself; the world is mirrored in the lacquer
          vec3 env=envAt(reflect(-V,lacquer?normalize(mix(N,Np,.12)):Np),lacquer?.05:rg,room,uKeyCol,uShadeCol,mix(uRoomCol,min(uRoomCol+vLamp,vec3(1.1)),.6),uHaze)*mix(.62,1.,sunlit);
          spec=shine(Np,V,uKey,f0,rg,sunlit,uKeyCol,vLamp,lacquer?uShadeCol*.35:env*mix(1.,clamp(q.tone,0.,1.15),.6)); if(lacquer) spec+=shine(N,V,uKey,vec3(.045),.07,sunlit,uKeyCol,vLamp,env);
          c*=1.-.62*metal; }
      }
      if(N.y>.5&&vW.y<.09&&vW.y>(fx==16?-1.2:-.3)){ vec2 a=(vW.xz-uAORect.xy)/uAORect.zw; L*=1.-textureLod(uAO,a,0.).r*.62; }
      else if(abs(N.y)<.5&&vW.y<.6&&vW.y>-.1) L*=mix(.84,1.,smoothstep(0.,.55,vW.y));
      else if(uRoof>0.&&abs(N.y)<.5&&vW.y>2.2) L*=1.-.16*under(vW+N*.12)*smoothstep(2.35,${CEIL.toFixed(2)},vW.y);
      if(fx==1){ float up=dot(N,normalize(vec3(-.3,.9,.35)))+(vn(vO.xz*7.+vO.y*5.)-.5)*.75; c=mix(c*vec3(.72,.80,.84),c,smoothstep(-.25,-.18,up)); c=mix(c,c*vec3(1.24,1.18,.86),smoothstep(.52,.58,up)); }
      c=mix(c*L+spec,c*uGlow,glow);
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
  void main(){ ${VEIL_SET} mat4 M; vec4 meta=vec4(aMeta.xy,floor(aMeta.z*.5),aMeta.w); vec3 a=rig(aA,meta,M), b=rig(aB,meta,M), w=mix(a,b,position.x); vY=w.y;
    a+=normalize(cameraPosition-a)*.018; b+=normalize(cameraPosition-b)*.018;
    vec4 va=viewMatrix*vec4(a,1.), vb=viewMatrix*vec4(b,1.); const float n0=-.09;   // clipped here: a line that runs behind the camera would smear across the screen
    if(va.z>n0&&vb.z>n0){ gl_Position=vec4(2.,2.,2.,1.); return; } if(va.z>n0) va=mix(vb,va,(vb.z-n0)/(vb.z-va.z)); else if(vb.z>n0) vb=mix(va,vb,(va.z-n0)/(va.z-vb.z));
    vec4 ca=projectionMatrix*va, cb=projectionMatrix*vb; vec4 c=mix(ca,cb,position.x);
    vec2 d=(cb.xy/max(cb.w,.01)-ca.xy/max(ca.w,.01))*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
    float px=uInkPx*(mod(aMeta.z,2.)>.5?.62:1.)*clamp(26./c.w,.55,1.5); c.xy+=(n*position.y+d*(position.x*2.-1.)*.5)*px*2./uRes*c.w; gl_Position=c; ${veilEnd(".35")} }`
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

// src/world/Sharks.ts
import * as THREE10 from "three";

// src/world/sharkBody.ts
import * as THREE8 from "three";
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
var INK2 = (
  /* glsl */
  `varying vec3 vW; uniform vec3 uInk; ${SEA} void main(){ gl_FragColor=vec4(sea(uInk),1.); }`
);

// src/world/attack.ts
import * as THREE9 from "three";
var e = new THREE9.Euler();
var v2 = new THREE9.Vector3();
var JAWS = new THREE9.Vector3(0, -0.13, 1.16);
var ACROSS = new THREE9.Quaternion().setFromRotationMatrix(new THREE9.Matrix4().makeBasis(new THREE9.Vector3(0, 0, 1), new THREE9.Vector3(1, 0, 0), new THREE9.Vector3(0, 1, 0)));

// src/world/ShoreLife.ts
import "three";

// src/world/creatures.ts
import * as THREE11 from "three";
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
var INK3 = (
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

// src/world/procedural.ts
var lush = { k: 1 };
var TAU3 = Math.PI * 2;
var add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var unit2 = (a) => {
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
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v3 = s(y - j), w = s(z - k), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(at3(i, j, k), at3(i + 1, j, k), u), l(at3(i, j + 1, k), at3(i + 1, j + 1, k), u), v3), l(l(at3(i, j, k + 1), at3(i + 1, j, k + 1), u), l(at3(i, j + 1, k + 1), at3(i + 1, j + 1, k + 1), u), v3), w);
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
    return balls[0] = { p: [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit2), i: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1] };
  }
  const q = ico(d - 1), p = q.p.slice(), i = [], seen = /* @__PURE__ */ new Map(), mid = (a, b) => {
    const k = a < b ? a * 65536 + b : b * 65536 + a;
    let m = seen.get(k);
    if (m === void 0) {
      m = p.length;
      p.push(unit2(add(p[a], p[b])));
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
  return n.map(unit2);
}
function rock(b, x, y, z, rx, ry, rz, seed, o = {}) {
  const r = dice(seed), { p: S2, i: I } = ico(o.detail ?? 2), chips = Array.from({ length: o.chips ?? 9 }, () => {
    const a = r() * TAU3, h = r() * 1.7 - 0.7;
    return { n: unit2([Math.cos(a), h, Math.sin(a)]), d: 0.7 + 0.24 * r() };
  }), C5 = hex(o.c ?? "#a59a8c"), T2 = hex(o.top ?? "#bfb5a4"), M = hex("#86a04a"), turn = r() * TAU3, s0 = Math.sin(turn), c0 = Math.cos(turn);
  const P2 = S2.map((d) => {
    let q = 1 + 0.16 * (fbm(d[0] * 1.6 + seed, d[1] * 1.6, d[2] * 1.6) - 0.5);
    for (const k of chips) {
      const m = dot(d, k.n);
      if (m > 0) q = Math.min(q, k.d / m + 0.035 * (q * m - k.d));
    }
    q += 0.07 * (fbm(d[0] * 5 + seed, d[1] * 5, d[2] * 5, 3) - 0.5);
    const u = d[0] * rx * q, v3 = d[2] * rz * q;
    return [x + u * c0 + v3 * s0, Math.max(y - ry * 0.5, y + d[1] * ry * q), z - u * s0 + v3 * c0];
  });
  const face2 = [], about = P2.map(() => []);
  for (let t = 0; t < I.length; t += 3) {
    const a = P2[I[t]], f = unit2(cross(add(P2[I[t + 1]], a, -1), add(P2[I[t + 2]], a, -1)));
    face2.push(f);
    for (let k = 0; k < 3; k++) about[I[t + k]].push(t / 3);
  }
  const Q = [], N3 = [], K = [], J = [];
  for (let t = 0; t < I.length; t++) {
    const v3 = I[t], f = face2[Math.floor(t / 3)];
    let n = [0, 0, 0];
    for (const g of about[v3]) if (dot(face2[g], f) > 0.86) n = add(n, face2[g]);
    n = unit2(n);
    const p = P2[v3], h = n[1] + (fbm(p[0] * 6, p[1] * 6, p[2] * 6, 3) - 0.5) * 0.7;
    Q.push(p);
    N3.push(n);
    K.push(o.moss && h > 1.05 - o.moss * 0.9 ? mixc(M, T2, 0.15) : mixc(C5, T2, clamp((h - 0.15) * 3)));
    J.push(t);
  }
  b.mesh(Q, N3, K, J, { c: "#fff", fx: FX.ROCK, mat: MAT.ROCK });
  if ((o.ink ?? "hull") !== "none") b.shell(P2, normals(P2, I), I);
}
var Leaves = class {
  P = [];
  N = [];
  C = [];
  I = [];
  /** at: where the stalk ends, along: where it points, face: which way its upper side looks, light: the normal it is lit with */
  add(at, along, face2, len, wide, c, light = face2, bend = 0.22) {
    const s = unit2(cross(along, face2)), n = this.P.length, m = add(at, along, len * 0.46), up = (p, k) => add(p, face2, k);
    this.P.push(at, up(add(m, s, wide / 2), len * 0.07), up(add(at, along, len), -len * bend), up(add(m, s, -wide / 2), len * 0.07));
    const dark = mixc(c, [c[0] * 0.78, c[1] * 0.82, c[2] * 0.8], 1);
    for (let k = 0; k < 4; k++) {
      this.N.push(unit2(add(light, s, k === 1 ? 0.28 : k === 3 ? -0.28 : 0)));
      this.C.push(k === 0 ? dark : c);
    }
    this.I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  get count() {
    return this.P.length / 4;
  }
  flush(b, fx = FX.LEAF) {
    if (this.P.length) b.mesh(this.P, this.N, this.C, this.I, { c: "#fff", fx, mat: MAT.PLASTIC });
  }
};
function cushion(b, L, k, all, squash, c, top, leaf, seed, detail = 2) {
  const { p: S2, i: I } = ico(detail), skin = (d) => k.r * (1 + 0.42 * (fbm(d[0] * 1.9 + seed, d[1] * 1.9 + seed * 0.7, d[2] * 1.9, 3) - 0.5)), P2 = S2.map((d) => {
    const q = skin(d);
    return [k.p[0] + d[0] * q, k.p[1] + d[1] * q * squash, k.p[2] + d[2] * q];
  }), N3 = normals(P2, I), deep = [c[0] * 0.8, c[1] * 0.86, c[2] * 0.84];
  b.mesh(P2, N3, N3.map((n2) => mixc(deep, c, clamp(n2[1] * 1.4))), I, { c: "#fff", fx: FX.LEAF, mat: MAT.LEAF });
  b.shell(P2, N3, I);
  const r = dice(seed + 3), n = Math.round(lush.k * 7 * k.r * k.r / (leaf * leaf));
  for (let i = 0; i < n; i++) {
    const h = 1 - 2 * (i + 0.5) / n;
    if (h < -0.55 && i % 3) continue;
    const a = i * 2.39996 + r() * 0.5, w = Math.sqrt(1 - h * h), d = [Math.cos(a) * w, h, Math.sin(a) * w], q = skin(d) * 1, p = [k.p[0] + d[0] * q, k.p[1] + d[1] * q * squash, k.p[2] + d[2] * q];
    if (all.some((o2) => o2 !== k && Math.hypot(p[0] - o2.p[0], (p[1] - o2.p[1]) / squash, p[2] - o2.p[2]) < o2.r * 0.86)) continue;
    const o = unit2([d[0], d[1] / squash, d[2]]), t = unit2(cross(o, [r() - 0.5, r() - 0.5, r() - 0.5])), down = unit2(add(add(t, o, 0.3 + 0.75 * r()), [0, -1, 0], 0.3)), f = unit2(add(o, t, (r() - 0.5) * 0.9)), l = leaf * (0.75 + 0.6 * r());
    L.add(p, down, unit2(cross(cross(down, f), down)), l, l * 0.58, mixc(c, top, clamp(0.5 + 0.55 * o[1] + (r() - 0.5) * 0.7)), unit2(add(o, f, 0.35)));
  }
}
function limb(b, pts, r, c, seg, flare = 0, seed = 0) {
  const P2 = [], N3 = [], C5 = [], I = [];
  let n = [0.31, 0.2, 0.93];
  pts.forEach((p, j) => {
    const t = unit2(add(pts[Math.min(j + 1, pts.length - 1)], pts[Math.max(j - 1, 0)], -1));
    n = unit2(add(n, t, -dot(n, t)));
    const q = cross(t, n);
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU3, e2 = flare * Math.exp(-j * 1.15) * (0.55 + 0.8 * Math.max(0, Math.sin(a * 2.5 + seed)) ** 2) + 0.16 * (noise(Math.cos(a) * 1.5 + seed, j * 0.8, Math.sin(a) * 1.5) - 0.5), w = r[j] * (1 + e2), d = add([n[0] * Math.cos(a), n[1] * Math.cos(a), n[2] * Math.cos(a)], q, Math.sin(a));
      P2.push(add(p, d, w));
      N3.push(unit2(add(d, t, flare && j < 2 ? 0.35 : 0)));
      C5.push(mixc(c, [c[0] * 1.22, c[1] * 1.2, c[2] * 1.12], noise(a * 2, j * 0.9, seed) * 0.6));
    }
  });
  for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, d = a + seg + 1;
    I.push(a, a + 1, d, a + 1, d + 1, d);
  }
  b.mesh(P2, N3, C5, I, { c: "#fff", mat: MAT.BARK });
  b.shell(P2, N3, I);
}
function tree(b, x, y, z, s, c, top, seed, leaf = 0.175) {
  const r = dice(seed), wood = hex("#7f5535"), ends = [], C5 = hex(c), T2 = hex(top), L = new Leaves();
  const grow = (p, d, len, rad, depth) => {
    const n = depth ? 4 : 6, pts = [p], w = [rad];
    let q = p, e2 = d;
    for (let i = 1; i <= n; i++) {
      e2 = unit2([e2[0] + (r() - 0.5) * 0.34, e2[1] + 0.1 + (r() - 0.5) * 0.12, e2[2] + (r() - 0.5) * 0.34]);
      q = add(q, e2, len / n);
      pts.push(q);
      w.push(rad * (1 - 0.42 * i / n));
    }
    limb(b, pts, w, wood, depth ? 6 : 9, depth ? 0 : 0.9, seed + depth);
    if (depth === 2 || depth === 1 && r() < 0.18) {
      ends.push({ p: q, r: s * (0.5 + 0.2 * r()) });
      return;
    }
    const kids = depth ? 2 : 4, a0 = r() * TAU3;
    for (let i = 0; i < kids; i++) {
      const a = a0 + i / kids * TAU3 + (r() - 0.5) * 0.6, out = depth ? 0.55 + 0.35 * r() : 0.62 + 0.3 * r(), side = unit2(cross(e2, [Math.sin(a), 0.1, Math.cos(a)]));
      grow(q, unit2([e2[0] + side[0] * out, e2[1] * 0.85 + 0.05, e2[2] + side[2] * out]), len * (depth ? 0.68 : 0.46) * (0.85 + 0.3 * r()), w[n] * 0.74, depth + 1);
    }
  };
  b.veiled(() => {
    grow([x, y - 0.06 * s, z], unit2([(r() - 0.5) * 0.16, 1, (r() - 0.5) * 0.16]), 1.55 * s, 0.155 * s, 0);
    const mid = ends.reduce((m, k) => add(m, k.p, 1 / ends.length), [0, 0, 0]);
    ends.push({ p: [mid[0], mid[1] + 0.42 * s, mid[2]], r: 0.8 * s });
    ends.forEach((k, i) => cushion(b, L, k, ends, 0.8, C5, T2, leaf * Math.sqrt(s), seed * 3 + i * 7.3, k.r > 0.9 && leaf < 0.2 ? 3 : 2));
  }, () => L.flush(b));
}
function bush(b, x, y, z, s, c, top, seed, bloom) {
  const r = dice(seed), L = new Leaves(), k = [[0, 0, 0.42], [0.34, 0.08, 0.32], [-0.32, 0.06, 0.34], [0.06, -0.14, 0.3]].map(([u, v3, w]) => ({ p: [x + u * s, y + w * 0.62 * s, z + v3 * s], r: w * s * (0.95 + 0.2 * r()) }));
  b.veiled(() => k.forEach((q, i) => cushion(b, L, q, k, 0.86, hex(c), hex(top), 0.105, seed * 5 + i * 3.1)), () => {
    L.flush(b);
    if (bloom) for (let i = 0; i < 16; i++) {
      const q = k[Math.floor(r() * 3)], a = r() * TAU3, h = 0.25 + 0.7 * r(), w = Math.sqrt(1 - h * h), d = [Math.sin(a) * w, h, Math.cos(a) * w];
      blossom(b, add(q.p, [d[0], d[1] * 0.86, d[2]], q.r * 1.07), d, 0.052 + 0.02 * r(), bloom, r() * TAU3);
    }
  });
}
function blossom(b, p, n, r, c, turn = 0, eye = "#f7c64a") {
  const u = unit2(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v3 = cross(n, u), P2 = [], N3 = [], C5 = [], I = [], K = hex(c), Y2 = hex(eye), put = (a, d, h, k) => {
    P2.push(add(add(add(p, u, Math.cos(a) * d), v3, Math.sin(a) * d), n, h));
    N3.push(unit2(add(add(n, u, Math.cos(a) * 0.35), v3, Math.sin(a) * 0.35)));
    C5.push(k);
    return P2.length - 1;
  }, heart = [K[0] * 0.86, K[1] * 0.74, K[2] * 0.74];
  for (let i = 0; i < 5; i++) {
    const a = turn + i / 5 * TAU3, m = put(a, 0, 0, heart), l = put(a - 0.42, r * 0.72, r * 0.22, K), t1 = put(a - 0.2, r * 1.02, r * 0.1, K), t2 = put(a + 0.2, r * 1.02, r * 0.1, K), e2 = put(a + 0.42, r * 0.72, r * 0.22, K);
    I.push(m, l, t1, m, t1, t2, m, t2, e2);
  }
  const o = put(0, 0, r * 0.3, Y2);
  for (let i = 0; i < 6; i++) put(i / 6 * TAU3, r * 0.26, r * 0.14, Y2);
  for (let i = 0; i < 6; i++) I.push(o, o + 1 + i, o + 1 + (i + 1) % 6);
  b.mesh(P2, N3, C5, I, { c: "#fff", mat: MAT.PLASTIC });
}

// src/world/beachProps.ts
var LEAF = "#6f9a45";
var LEAF2 = "#96b856";
var hull2 = (c, o = {}) => ({ c, ink: "hull", ...o });
var TAU4 = Math.PI * 2;
function palm(b, h = 4.4, lean = 0.9, seed = 0) {
  const at = (t) => [Math.sin(seed * 3 + t * 2.2) * 0.1 * t, h * t, lean * t * t], pts = Array.from({ length: 6 }, (_, i) => at(i / 5));
  pts[0][1] = -0.12;
  b.bar(pts, 0.115, hull2("#a07a50", { fx: FX.GRAIN }), 7, 12);
  b.lathe([[0.24, -0.08], [0.19, 0.1], [0.12, 0.34]], 0, 0, 0, hull2("#8f6a44", { fx: FX.GRAIN }), 8);
  for (let i = 2; i < 11; i++) {
    const p = at(i / 11.5), q = [];
    for (let k = 0; k < 7; k++) {
      const a = k / 6 * TAU4;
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
    const a = i / n * TAU4 + seed * 0.7, up = i % 3 === 0 ? 0.62 : i % 3 === 1 ? 0.34 : 0.1, len = (1.75 + 0.3 * Math.sin(i * 2.3 + seed)) * h / 4.4, s = Math.sin(a), c = Math.cos(a), rib = (t) => [len * t * (1 - 0.12 * t), len * (up * t * 1.5 - (0.62 + up * 0.55) * t * t)], rows = 12;
    const wide = (v3) => 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + v3 * 0.94)), 0.7) * (Math.round(v3 * rows) % 2 ? 1 : 0.66), put = (u, v3) => {
      const [r, y] = rib(v3), w = (u * 2 - 1) * wide(v3), out = Math.abs(w);
      return [cx + s * (r - out * 0.25) + c * w, cy + 0.06 + y - out * 0.62, cz + c * (r - out * 0.25) - s * w];
    };
    b.surface(2, rows, (u, v3) => ({ p: put(u, v3), n: [s * 0.25 + c * (u - 0.5) * 0.9, 0.85, c * 0.25 - s * (u - 0.5) * 0.9], c: i % 2 ? LEAF : LEAF2 }), { fx: FX.LEAF });
    const L = [], R4 = [];
    for (let j = 0; j <= rows; j++) {
      L.push(put(0, j / rows));
      R4.push(put(1, j / rows));
    }
    b.polyline(L, false, true);
    b.polyline(R4, false, true);
    b.polyline([put(0.5, 0), put(0.5, 0.3), put(0.5, 0.65), put(0.5, 1)], false, true);
  }
}

// src/world/Dragstrip.ts
import * as THREE14 from "three";
var WHITE = "#fbf3e4";
var RED = "#d1503a";
var BLACK3 = "#2a2730";
var ASPHALT = "#6b6670";
var RUBBER = "#58535e";
var STONE = "#cdbf9f";
var CAP = "#e9dfc4";
var DARK3 = "#5a3620";
var GOLD2 = "#f2b93f";
var TEAL = "#3f8f8c";
var hull3 = (c, o = {}) => ({ c, ink: "hull", ...o });
var TREE = 16;
var GREEN2 = TREE + 5;
var NIGHT = 8;
var WALL = 0.34;
var RAIL = 0.62;
var Dragstrip = class {
  constructor(house, way) {
    this.way = way;
    const M = house.mats, keep = (o) => {
      this.own.push(o);
      return o;
    }, { pad, link, end } = STRIP_PARTS;
    this.lamps.push([pad.x1 - 0.3, STRIP.z], [link.x0, -40], [end.x0 + 0.3, STRIP.z]);
    const b = new MeshBatch((x, y, z) => {
      let f = 0;
      for (const l of this.lamps) f = Math.max(f, 1 - Math.hypot(x - l[0], (y - 3) * 0.4, z - l[1]) / 13);
      return [0, Math.max(0, f) ** 1.5 * 0.75, 0, 0, 0, 0, 0, 0, NIGHT];
    });
    this.road(b);
    this.walls(b, house);
    this.furniture(b, house);
    const add2 = (g, m, order2, close) => {
      const x = trim(new THREE14.Mesh(keep(g), m));
      x.frustumCulled = false;
      x.matrixAutoUpdate = false;
      x.renderOrder = order2;
      this.group.add(x);
      if (close) this.near.push(x);
    };
    add2(group(MeshBatch.geometry(b.fill)), way.mats.fill, 0.42, false);
    add2(group(MeshBatch.geometry(b.hull), [], true), M.hull, 0.42, true);
    add2(b.edgeGeometry(), M.edge, 0.42, true);
    add2(MeshBatch.geometry(b.decals), way.mats.decal, 0.42, true);
    house.group.add(this.group);
  }
  way;
  group = new THREE14.Group();
  near = [];
  own = [];
  box = new THREE14.Box3(new THREE14.Vector3(STRIP_PARTS.end.x0 - 1, -3, STRIP_PARTS.end.z0 - 1), new THREE14.Vector3(STRIP_PARTS.pad.x1 + 1, 8, STRIP_PARTS.link.z1));
  pyramid = new THREE14.Frustum();
  m = new THREE14.Matrix4();
  lamps = Array.from({ length: 23 }, (_, i) => [STRIP.from - 14 - i * 26, STRIP.z + (i % 2 ? 1 : -1) * (STRIP.half + 0.1)]);
  road(b) {
    const { run, end, pad, link } = STRIP_PARTS, { z, from, to, half, lane } = STRIP, up = [0, 1, 0], R4 = { fx: FX.ROAD }, flat = (x0, x1, z0, z1, c, y = 0.012, cell = 6) => b.surface(Math.max(1, Math.round((x1 - x0) / cell)), Math.max(1, Math.round((z1 - z0) / cell)), (u, v3) => ({ p: [x0 + (x1 - x0) * u, y, z1 + (z0 - z1) * v3], n: up, c }), R4), line3 = (x0, x1, z0, z1, c = WHITE) => flat(x0, x1, z0, z1, c, 0.022);
    const cross2 = [-half, -lane - 1.5, -lane, -lane + 1.5, 0, lane - 1.5, lane, lane + 1.5, half], n = 140;
    b.surface(n, cross2.length - 1, (u, v3) => {
      const s = cross2[Math.round(v3 * (cross2.length - 1))], x = run.x1 + (run.x0 - run.x1) * u;
      return { p: [x, 0.012, z + s], n: up, c: Math.abs(Math.abs(s) - lane) < 0.1 && x > to - 30 ? x > from - 60 ? RUBBER : "#615c67" : ASPHALT };
    }, R4);
    flat(end.x0, end.x1, end.z0, end.z1, ASPHALT);
    flat(pad.x0, pad.x1, pad.z0, pad.z1, ASPHALT);
    flat(link.x0, link.x1, link.z0, link.z1, ASPHALT);
    for (const s of [-1, 1]) line3(run.x0, run.x1, z + s * (half - 0.3) - 0.09, z + s * (half - 0.3) + 0.09);
    for (let x = from - 9; x > run.x0 + 4; x -= 6) line3(x - 3, x, z - 0.07, z + 0.07, "#ffe2a0");
    for (let q = link.z1 - 3; q > link.z0; q -= 4) line3((link.x0 + link.x1) / 2 - 0.07, (link.x0 + link.x1) / 2 + 0.07, q - 2, q, "#ffe2a0");
    line3(from - 0.15, from + 0.15, z - half + 0.3, z + half - 0.3);
    for (const s of [-1, 1]) for (const d of [-1.35, 1.35]) line3(from + 0.6, from + 5.8, z + s * lane + d - 0.06, z + s * lane + d + 0.06);
    const k = 14, w = (2 * half - 0.6) / k;
    for (let j = 0; j < 3; j++) for (let i = 0; i < k; i++) line3(to - 0.9 + j * 0.6, to - 0.3 + j * 0.6, z - half + 0.3 + i * w, z - half + 0.3 + (i + 1) * w, (i + j) % 2 ? BLACK3 : WHITE);
    for (let i = 0; i < 9; i++) {
      const x = to - 12 - 52 * (1 - (1 - i / 9) ** 1.6);
      line3(x - 0.25, x + 0.25, z - half + 0.3, z + half - 0.3, RED);
    }
    for (const x of [from - 24, from - 30]) for (const s of [-1, 1]) for (const d of [-1, 1]) b.at(x, 0.02, z + s * lane + d * 0.42, -d * 0.85, () => b.box(1.25, 4e-3, 0.2, 0, 0, 0, { c: WHITE, ink: "none" }));
  }
  /** A low wall all the way round, the edge of the deck below it, and the piles it stands on. */
  walls(b, house) {
    const { run, end, pad, link } = STRIP_PARTS, col = house.collisions, land2 = (x, z) => farShore(x, z) > RIM + 0.5;
    const wall = (x0, z0, x1, z1) => {
      const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, yaw = Math.atan2(-uz, ux), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      b.at(cx, 0, cz, yaw, () => {
        b.box(l, RAIL, WALL, 0, 0, -WALL / 2, { c: STONE, top: CAP, seg: Math.max(6, Math.round(l / 45)), fx: FX.PAVING });
        b.box(l + 0.1, 0.62, WALL + 0.16, 0, -0.64, -WALL / 2, { c: "#a89b7e", seg: 6, bottom: true });
        for (let i = 0; i < l - 1; i += 4) b.box(0.5, 0.1, 0.05, -l / 2 + 0.6 + i, 0.26, 0.02, { c: i % 8 ? WHITE : RED, ink: "none" });
      });
      const ox = uz * WALL, oz = -ux * WALL;
      col.addRect(Math.min(x0, x1, x0 + ox, x1 + ox), Math.min(z0, z1, z0 + oz, z1 + oz), Math.max(x0, x1, x0 + ox, x1 + ox), Math.max(z0, z1, z0 + oz, z1 + oz));
    };
    wall(run.x0, run.z0, run.x1, run.z0);
    wall(run.x1, run.z1, run.x0, run.z1);
    wall(end.x0, end.z0, end.x1, end.z0);
    wall(end.x1, end.z0, end.x1, run.z0);
    wall(end.x1, run.z1, end.x1, end.z1);
    wall(end.x1, end.z1, end.x0, end.z1);
    wall(end.x0, end.z1, end.x0, end.z0);
    wall(pad.x0, run.z0, pad.x0, pad.z0);
    wall(pad.x0, pad.z0, pad.x1, pad.z0);
    wall(pad.x1, pad.z0, pad.x1, pad.z1);
    wall(pad.x1, pad.z1, link.x1, pad.z1);
    wall(link.x0, pad.z1, pad.x0, pad.z1);
    wall(pad.x0, pad.z1, pad.x0, run.z1);
    const ashore = (x) => {
      let z = link.z0;
      while (z < link.z1 && !land2(x, z)) z += 0.25;
      return z;
    };
    wall(link.x1, link.z0, link.x1, ashore(link.x1));
    wall(link.x0, ashore(link.x0), link.x0, link.z0);
    const pile = (x, z) => {
      b.cyl(0.34, 0.3, 2.5, x, -3.1, z, hull3("#8d8168"), 8);
    };
    for (let x = run.x0 + 6; x < run.x1; x += 12) {
      for (const s of [-1, 1]) pile(x, STRIP.z + s * 4.2);
      b.box(0.7, 0.4, 10.2, x, -1, STRIP.z, { c: "#8d8168", ink: "thin", bottom: true });
    }
    for (const q of [pad, end]) for (let x = q.x0 + 3; x < q.x1; x += 9) for (const z of [q.z0 + 1, q.z1 - 1]) pile(x, z);
    for (let z = link.z0 + 3; z < -46; z += 7) for (const x of [link.x0 + 0.6, link.x1 - 0.6]) pile(x, z);
    b.surface(80, 1, (u, v3) => ({ p: [run.x0 + (pad.x1 - run.x0) * u, WATER_Y + 0.2, run.z0 + (run.z1 - run.z0) * v3], n: [0, -1, 0], c: "#8d8168" }), {});
  }
  furniture(b, house) {
    const col = house.collisions, uv = this.way.signs, { z, from, to, half, yaw } = STRIP, { pad, end, link } = STRIP_PARTS, both3 = (fn) => {
      for (const r of [0, Math.PI]) b.at(0, 0, 0, r, fn);
    }, ads = ["ad1", "ad2", "ad3", "ad4"];
    const gantry = (x, sign, c) => b.at(x, 0, z, yaw, () => {
      const w = half + 0.9;
      for (const s of [-1, 1]) {
        b.box(0.5, 1.6, 0.9, s * w, -1.2, 0, { c: STONE });
        for (const d of [-0.28, 0.28]) b.box(0.13, 5.6, 0.13, s * w, 0.2, d, { c: "#e8e2d4" });
        for (let y = 0.6; y < 5; y += 0.9) b.bar([[s * w, y, -0.28], [s * w, y + 0.9, 0.28]], 0.03, { c: "#e8e2d4", ink: "none" }, 4);
      }
      b.box(2 * w + 0.5, 1.05, 0.5, 0, 5.2, 0, { c, bottom: true });
      both3(() => b.decal(6.6, 0.92, 0, 5.72, 0.256, uv[sign], 0.25));
    });
    gantry(from - 12, "speedway", TEAL);
    gantry(to, "finish", BLACK3);
    b.at(from - 5, 0, z, yaw + Math.PI, () => {
      b.box(0.5, 0.16, 0.5, 0, 0, 0, { c: STONE });
      b.box(0.12, 1, 0.12, 0, 0.1, 0, { c: BLACK3 });
      b.box(0.62, 2.1, 0.2, 0, 1, 0, { c: BLACK3, bottom: true });
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.ball(0.11, 0.11, 0.05, s * 0.15, 2.9 - i * 0.28, 0.11, { c: "#ff3b2a", glow: 1, ink: "none", lamp: TREE + i + 1 }, 0, 8);
      b.box(0.5, 0.2, 0.06, 0, 1.1, 0.1, { c: "#5dff7a", glow: 1, lamp: GREEN2 + 1, ink: "none", bottom: true });
    });
    col.add(from - 5, z, 0.5, 0.5);
    for (const n of [125, 250, 375]) for (const s of [-1, 1]) b.at(from - n, 0, z + s * (half + 0.17), yaw, () => {
      b.bar([[0, 0.6, 0], [0, 1.5, 0]], 0.05, hull3(BLACK3), 6);
      b.box(1.14, 1.06, 0.07, 0, 1.4, 0, { c: DARK3, bottom: true });
      both3(() => b.decal(1.04, 0.97, 0, 1.93, 0.04, uv["m" + n * 2], 0.12));
    });
    for (let i = 0; i < 20; i++) {
      const x = from - 26 - i * 23, s = i % 2 ? 1 : -1;
      b.at(x, 0.64, z + s * (half + 0.17), s > 0 ? Math.PI : 0, () => {
        b.box(3.3, 0.86, 0.08, 0, 0, 0, { c: DARK3 });
        both3(() => b.decal(3.16, 0.78, 0, 0.43, 0.045, uv[ads[(i >> 1) % 4]], 0.08));
      });
    }
    for (const [x, q] of this.lamps) {
      const t = x === link.x0 ? [1, 0] : Math.abs(q - z) < 1 ? [x < 0 ? 1 : -1, 0] : [0, q < z ? 1 : -1];
      b.bar([[x, 0.5, q], [x, 4.6, q], [x + t[0] * 0.5, 5.1, q + t[1] * 0.5], [x + t[0] * 1.5, 5.2, q + t[1] * 1.5]], 0.06, hull3("#4a4650"), 6);
      b.ball(0.34, 0.12, 0.34, x + t[0] * 1.6, 5.15, q + t[1] * 1.6, { c: "#fff0c0", glow: 0.95, ink: "hull", lamp: NIGHT + 2 }, 0, 7);
    }
    const flag = (x, q, c) => {
      b.bar([[x, 0.5, q], [x, 4.4, q]], 0.035, hull3(WHITE), 5);
      b.surface(6, 2, (u, v3) => ({ p: [x + u * 1.4, 4.3 - v3 * 0.85 - 0.1 * Math.sin(u * 5), q], n: [0, 0, 1], c }), {});
      b.polyline([[x, 4.3, q], [x + 0.7, 4.24, q], [x + 1.4, 4.4, q], [x + 1.4, 3.55, q], [x + 0.7, 3.38, q], [x, 3.45, q]], true, true);
    };
    [RED, GOLD2, TEAL, "#6d58b0"].forEach((c, i) => {
      flag(pad.x0 + 4 + i * 7.5, pad.z0 - 0.17, c);
      flag(end.x0 + 3 + i * 5.5, end.z0 - 0.17, c);
    });
    for (let q = z - 9; q <= z + 9; q += 0.76) for (let y = 0; y < 2; y++) b.lathe([[0.18, 0], [0.33, 0.02], [0.36, 0.13], [0.33, 0.24], [0.18, 0.26]], end.x0 + 0.42, y * 0.26 + 0.02, q, { c: (Math.round(q / 0.76) + y) % 3 ? BLACK3 : WHITE, ink: "hull" }, 9);
    col.addRect(end.x0, z - 9.4, end.x0 + 0.8, z + 9.4);
    {
      const x0 = link.x1 + 1.6, x1 = pad.x1 - 2, l = x1 - x0;
      b.at((x0 + x1) / 2, 0, pad.z1 - 2.6, Math.PI, () => {
        for (let i = 0; i < 3; i++) b.box(l, 0.45 + i * 0.45, 0.8, 0, 0, -i * 0.8, { c: "#d8c9a4", top: [RED, "#f3e3c3", TEAL][i], seg: 4 });
      });
      for (let i = 0; i < 3; i++) Object.assign(col.addRect(x0, pad.z1 - 2.6 + i * 0.8 - 0.4, x1, pad.z1 - 2.6 + i * 0.8 + 0.4), { top: 0.45 + i * 0.45, flat: true });
    }
    {
      const m = (link.x0 + link.x1) / 2, w = (link.x1 - link.x0) / 2 + 0.2, q = link.z1 - 1.6;
      b.at(m, 0, q, 0, () => {
        for (const k of [-1, 1]) {
          b.box(0.2, 3.7, 0.2, k * w, 0, 0, { c: "#8a5532", fx: FX.GRAIN });
          b.box(0.4, 0.3, 0.4, k * w, 0, 0, { c: STONE });
        }
        b.box(2 * w + 0.5, 0.78, 0.2, 0, 3.3, 0, { c: DARK3, bottom: true });
        both3(() => b.decal(4.7, 0.66, 0, 3.69, 0.106, uv.finish, 0.2));
      });
      for (const k of [-1, 1]) col.add(m + k * w, q, 0.4, 0.4);
    }
  }
  /** The tree: how many red lights burn, and the green one. */
  signal(red, green) {
    const L = this.way.uniforms.uLamp.value;
    for (let i = 0; i < 5; i++) L[(TREE + i) * 4 + 3] = i < red ? 1 : 0;
    L[GREEN2 * 4 + 3] = green ? 1 : 0;
  }
  /** Rests while it is out of the picture; from afar only the shapes are drawn. */
  update(camera, outdoors) {
    this.group.visible = outdoors && this.pyramid.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(this.box);
    const p = camera.position, close = p.z < -46 || p.x > 42 && p.z < 12;
    for (const o of this.near) o.visible = close;
  }
  dispose() {
    this.own.forEach((o) => o.dispose());
    this.group.removeFromParent();
  }
};

// src/world/Speedway.ts
var WOOD = "#8a5532";
var DARK4 = "#5a3620";
var CREAM = "#f3e3c3";
var WALL2 = "#f4e6ca";
var RED2 = "#d1503a";
var WHITE2 = "#fbf3e4";
var TEAL2 = "#3f8f8c";
var ASPHALT2 = "#6b6670";
var STONE2 = "#cdbf9f";
var BLACK4 = "#2a2730";
var GOLD3 = "#f2b93f";
var LEAF3 = "#6f9a45";
var LEAF22 = "#9dbf58";
var grain = (c, o = {}) => ({ c, fx: FX.GRAIN, ...o });
var hull4 = (c, o = {}) => ({ c, ink: "hull", ...o });
var START2 = 0;
var GREEN3 = 5;
var NIGHT2 = 8;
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
    const F7 = '"Nunito Variable","Segoe UI",sans-serif';
    const text = (s, x, y, size, col, max, align = "center", w = 900) => {
      const c = this.c;
      c.font = `${w} ${size}px ${F7}`;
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
      box(x, y, w, h, TEAL2);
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
    for (const [id, a, b] of [["ad1", RED2, "BUILD"], ["ad2", TEAL2, "TRAIN"], ["ad3", "#3d4a86", "DEPLOY"], ["ad4", GOLD3, "RACE"]]) this.add(id, 230, 62, (x, y, w, h) => {
      box(x, y, w, h, a);
      text(b, x + w / 2, y + h / 2 + 3, 46, id === "ad4" ? "#3a2114" : "#fff3d6", w - 20);
    });
    cars.forEach((k, i) => this.add("car" + i, 320, 92, (x, y, w, h) => {
      box(x, y, w, h, "#fff6e2");
      box(x, y + h - 9, w, 9, RED2);
      text(k.name, x + w / 2, y + 31, 38, "#2a1c12", w - 18);
      text(k.line, x + w / 2, y + 64, 21, "#7a4a2b", w - 18, "center", 800);
    }));
    this.add("finish", 600, 84, (x, y, w, h) => {
      box(x, y, w, h, "#25222b");
      check(x, y, 84, h, 4);
      check(x + w - 84, y, 84, h, 4);
      text("1000 METRES", x + w / 2, y + h / 2 + 4, 52, "#ffd66b", w - 190);
    });
    for (const n of [250, 500, 750]) this.add("m" + n, 90, 84, (x, y, w, h) => {
      box(x, y, w, h, "#fff6e2");
      box(x, y + h - 9, w, 9, RED2);
      text(String(n), x + w / 2, y + 38, 42, "#2a1c12", w - 10);
    });
    this.add("arrow", 70, 92, (x, y, w, h) => {
      box(x, y, w, h, "#fff6e2");
      const c = this.c;
      c.strokeStyle = RED2;
      c.lineWidth = 15;
      c.lineJoin = "miter";
      c.beginPath();
      c.moveTo(x + 18, y + 14);
      c.lineTo(x + 50, y + h / 2);
      c.lineTo(x + 18, y + h - 14);
      c.stroke();
    });
    this.jobs.forEach((f) => f());
    this.texture = new THREE15.CanvasTexture(canvas);
    this.texture.colorSpace = THREE15.NoColorSpace;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE15.LinearMipmapLinearFilter;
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
    }, signs = new Signs(cars), dark = keep(new THREE15.DataTexture(new Uint8Array(4), 1, 1));
    dark.needsUpdate = true;
    keep(signs.texture);
    this.signs = signs.uv;
    const size = high ? 2048 : 1024, rt = keep(shadowTarget(size)), cam = new THREE15.OrthographicCamera(-66, 66, 60, -60, 1, 200), key = U.uKey.value;
    cam.position.copy(key).multiplyScalar(90).add(new THREE15.Vector3(SPEEDWAY.cx - 2, 0, SPEEDWAY.cz));
    cam.lookAt(SPEEDWAY.cx - 2, 0, SPEEDWAY.cz);
    cam.updateMatrixWorld();
    const my = this.uniforms = { ...U, uShadow: { value: rt.depthTexture }, uShMat: { value: new THREE15.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) }, uShCfg: { value: new THREE15.Vector3(1 / size, 14e-4, 1) }, uAO: { value: dark }, uAORect: { value: new THREE15.Vector4(0, 0, 1, 1) }, uCast: { value: dark }, uCastRect: { value: new THREE15.Vector4(0, 0, 1, 1) }, uAtlas: { value: signs.texture }, uLamp: { value: this.lights } };
    const paint = (s) => keep(new THREE15.ShaderMaterial({ uniforms: my, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, defines: { ...s.defines }, side: s.side }));
    this.mats = { fill: paint(M.fill), decal: paint(M.decal) };
    const b = new MeshBatch((x, y, z, _nx, ny) => {
      const hall = HALL.wings.some((w) => x > HALL.x0 - 0.3 && x < HALL.x1 + 2.5 && z > w.z0 - 1 && z < w.z1 + 1) ? 0.62 * Math.min(1, 1 - Math.max(0, x - HALL.x1) / 2.8) * (0.7 + 0.3 * ny) : 0;
      let f = 0;
      for (const l of this.lamps) f = Math.max(f, 1 - Math.hypot(x - l[0], (y - 3) * 0.4, z - l[1]) / 15);
      return [hall, Math.max(0, f) ** 1.6 * 0.75, 0, 0, 0, 0, 0, 0, NIGHT2];
    });
    this.land(b);
    this.bridge(b);
    this.road(b);
    this.showroom(b, signs.uv);
    this.furniture(b, signs.uv);
    this.roofs(b, signs.uv);
    const add2 = (g, m, order2, close) => {
      const x = trim(new THREE15.Mesh(keep(g), m));
      x.frustumCulled = false;
      x.matrixAutoUpdate = false;
      x.renderOrder = order2;
      this.group.add(x);
      if (close) this.near.push(x);
      return x;
    }, fill = group(MeshBatch.geometry(b.fill), [b.zones[0].fill]);
    this.ahead = add2(fill, M.first, -5, false);
    const top = b.zones[0], drawn = add2(fill, this.mats.fill, 0.42, false), lines = b.edgeGeometry(), all = lines.instanceCount;
    this.hulls = add2(group(MeshBatch.geometry(b.hull), [top.hull], true), M.hull, 0.42, true);
    const ink = add2(lines, M.edge, 0.42, true);
    this.boards = add2(MeshBatch.geometry(b.decals), this.mats.decal, 0.42, true);
    this.lift = (off) => {
      for (const [q, n] of [[drawn, top.fill], [this.hulls, top.hull], [this.boards, top.decal]]) q.geometry.setDrawRange(0, off ? n : Infinity);
      ink.geometry.instanceCount = off ? top.edge : all;
    };
    this.grass = add2(this.meadow(), keep(new THREE15.ShaderMaterial({ uniforms: my, vertexShader: GRASS_VERT, fragmentShader: GRASS_FRAG, side: THREE15.DoubleSide })), 1, true);
    this.tufts = this.grass.geometry.instanceCount;
    {
      const x = new THREE15.Mesh(fill, M.depth);
      x.frustumCulled = false;
      this.scene.add(x);
      const r = house.renderer, was = r.getRenderTarget();
      r.setRenderTarget(rt);
      r.clear();
      r.render(this.scene, cam);
      r.setRenderTarget(was);
    }
    house.group.add(this.group);
    this.strip = new Dragstrip(house, this);
  }
  house;
  group = new THREE15.Group();
  uniforms;
  mats;
  near = [];
  own = [];
  scene = new THREE15.Scene();
  lights = new Float32Array(LIGHT_SLOTS * 4);
  ball = new THREE15.Sphere(new THREE15.Vector3(SPEEDWAY.cx - 3, 1, SPEEDWAY.cz), 74);
  pyramid = new THREE15.Frustum();
  m = new THREE15.Matrix4();
  grass;
  tufts;
  /** close enough for ink and small things */
  detail = true;
  hulls;
  /** how far away everything is, drawn first. From the house it is too small to be worth it. */
  ahead;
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
    }, wide = (x) => 1.95 + (half - 1.95) * ease(x, 20.4, 25.5), slope = (x) => (deckAt(x + 0.1) - deckAt(x - 0.1)) / 0.2, C5 = { fx: FX.ROAD };
    const strip = (p, q, c, y2 = 0.014) => b.surface(n, 1, (u, v3) => {
      const x = at(u), s = slope(x), l = Math.hypot(1, s), w = wide(x), k = v3 ? q : p;
      return { p: [x, deckAt(x) + y2, z + (Math.abs(k) >= 1 ? k * w : k * (w - 0.32 * ease(x, 20.6, 24)))], n: [-s / l, 1 / l, 0], c };
    }, C5);
    strip(-1, -0.9999, WHITE2);
    strip(0.9999, 1, WHITE2);
    strip(-0.9999, 0.9999, ASPHALT2);
    b.box(1.6, 0.02, 3.9, 19.9, -4e-3, z, { c: ASPHALT2, fx: FX.ROAD, ink: "none" });
    for (let x = 23; x < e2 - 1.4; x += 3) {
      const y2 = (deckAt(x) + deckAt(x + 1.4)) / 2;
      b.at(x + 0.7, y2 + 0.022, z, 0, () => b.box(1.4, 6e-3, 0.14, 0, 0, 0, { c: "#ffe2a0", ink: "none" }), 0, Math.atan(slope(x + 0.7)));
    }
    for (const s of [-1, 1]) for (const [p, q] of [[22, w0 + 1.4], [w1 - 1.4, 55]]) b.surface(16, 3, (u, v3) => {
      const x = p + (q - p) * u;
      return { p: [x, deckAt(x) - v3 * 3 * 0.55, z + s * (half + v3 * 3)], n: [0, 0.876, s * 0.48], c: "#ecd09a" };
    }, { fx: FX.SAND });
    const wall = STONE2, y = (x) => deckAt(x);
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
        b.cyl(0.05, 0.05, 0.5, x, y(x) + 0.9, z + s * (half + 0.17), hull4(BLACK4), 6);
        b.box(0.24, 0.28, 0.24, x, y(x) + 1.38, z + s * (half + 0.17), { c: "#ffe2a0", glow: 0.85, lamp: NIGHT2 + 2 });
        b.box(0.32, 0.06, 0.32, x, y(x) + 1.66, z + s * (half + 0.17), { c: BLACK4 });
      }
      for (let k = 0; k < 3; k++) b.surface(8, 1, (u, v3) => {
        const q = (u - 0.5) * 0.84, x = x0 + (x1 - x0) * (k + 0.5 + q) / 3;
        return { p: [x, Math.min(y(x) - 0.28, -1.5 + 2.35 * Math.sqrt(Math.max(0, 1 - (q / 0.42) ** 2))), z + (v3 ? 1 : -1) * (half + 0.3)], n: [0, -1, 0], c: "#a89b7e" };
      }, {});
      this.house.collisions.addRect(w0 - 0.28, Math.min(zi, zo), w1 + 0.28, Math.max(zi, zo));
    }
  }
  road(b) {
    const T2 = TRACK, n = SAMPLES / 2, P2 = (i, side, y) => {
      const k = i * 2 % SAMPLES;
      return [T2.x[k] + T2.dz[k] * side, y, T2.z[k] - T2.dx[k] * side];
    }, up = [0, 1, 0];
    const line3 = new Float32Array(SAMPLES);
    for (let i = 0; i < SAMPLES; i++) {
      let s = 0;
      for (let o = -14; o <= 14; o++) s += T2.bend[(i + o + SAMPLES) % SAMPLES];
      line3[i] = Math.max(-1, Math.min(1, s / 29 * 16)) * (HALF - 1.7);
    }
    const cross2 = [-HALF, -HALF + 0.22, -HALF + 0.2201, -3, -1.9, -0.9, 0, 0.9, 1.9, 3, HALF - 0.2201, HALF - 0.22, HALF], mix = (t) => t > 0.66 ? "#5a5560" : t > 0.33 ? "#635e68" : ASPHALT2;
    b.surface(n, cross2.length - 1, (u, v3) => {
      const i = Math.round(u * n), s = cross2[Math.round(v3 * (cross2.length - 1))], edge = Math.abs(s) > HALF - 0.2201 && Math.abs(s) >= HALF - 0.22;
      return { p: P2(i, s, 0.016), n: up, c: edge ? WHITE2 : mix(1 - Math.abs(s - line3[i * 2 % SAMPLES]) / 1.7) };
    }, { fx: FX.ROAD });
    const curb = (from, to, side) => {
      for (let i = from; i < to; i++) {
        const c = i % 2 ? RED2 : WHITE2, s0 = side * HALF, s1 = side * (HALF + 0.8), a = P2(i, s0, 0.018), d = P2(i + 1, s0, 0.018), e2 = P2(i, s1, 0.075), f = P2(i + 1, s1, 0.075), g = P2(i, s1 + side * 0.1, -0.04), h = P2(i + 1, s1 + side * 0.1, -0.04);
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
      b.at(p.x, 0.026, p.z, p.yaw, () => b.box((2 * HALF - 0.5) / 14, 4e-3, 0.62, 0, 0, (j - 0.5) * 0.62, { c: (i + j) % 2 ? BLACK4 : WHITE2, ink: "none" }));
    }
    for (let i = 0; i < 8; i++) {
      const p = gridSpot(i);
      b.at(p.x, 0.026, p.z, p.yaw, () => {
        b.box(2.7, 4e-3, 0.16, 0, 0, 2.75, { c: WHITE2, ink: "none" });
        for (const s of [-1, 1]) b.box(0.14, 4e-3, 1, s * 1.35, 0, 2.3, { c: WHITE2, ink: "none" });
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
      b.box(0.16, y0, l, x0, 0, zc, { c: WALL2, ink: "none" });
      b.box(0.16, eave - y1, l, x0, y1, zc, { c: WALL2, ink: "none", bottom: true });
      for (let i = 0; i <= bays; i++) {
        const z = posts[i], step = (posts[i + 1] ?? z) - z;
        b.box(0.34, eave, 0.34, x0, 0, z, grain(WOOD));
        b.box(0.3, eave, 0.3, x1, 0, z, grain(WOOD));
        b.box(0.46, 0.22, 0.46, x1, 0, z, { c: STONE2 });
        col.add(x1, z, 0.34, 0.34);
        if (i < bays) {
          const c = z + step / 2;
          b.box(0.1, 0.08, step, x0, y0, c, grain(DARK4, { ink: "thin" }));
          b.box(0.08, y1 - y0, 0.06, x0, y0, c, grain(DARK4, { ink: "thin" }));
          for (const s of [-1, 1]) b.bar([[x1, eave - 0.75, z + (s > 0 ? 0 : step)], [x1, eave - 0.06, z + (s > 0 ? 0.7 : step - 0.7)]], 0.06, grain(WOOD, { ink: "hull" }), 5);
        }
      }
      const end = wi ? z1 : z0;
      b.box(x1 - x0, eave, 0.16, xm, 0, end, { c: WALL2 });
      col.addRect(x0, end - 0.1, x1, end + 0.1);
      col.addRect(x0 - 0.1, z0, x0 + 0.1, z1);
      this.house.farBlocks.push({ x0: x0 - over, y0: eave - 0.1, z0: z0 - 0.6, x1: x1 + over, y1: ridge, z1: z1 + 0.6, on: true, wall: false }, { x0: x0 - 0.1, y0: 0, z0, x1: x0 + 0.1, y1: eave, z1, on: true, wall: false }, { x0, y0: 0, z0: end - 0.1, x1, y1: eave, z1: end + 0.1, on: true, wall: false });
    }
    BAYS.forEach((p, i) => {
      const z = p.z - 1.42, x = x1 - 0.35;
      b.at(x, 0, z, Math.PI / 2, () => {
        b.cyl(0.16, 0.15, 0.04, 0, 0.03, 0, hull4(BLACK4), 10);
        b.bar([[0, 0.05, 0], [0, 0.92, 0]], 0.025, hull4(BLACK4), 5);
        b.at(0, 0.98, 0.02, 0, () => {
          b.box(0.9, 0.3, 0.04, 0, -0.03, 0, grain(DARK4, { bottom: true }));
          b.decal(0.84, 0.245, 0, 0.12, 0.024, uv["car" + i], 0.12);
        }, -0.5);
      });
      Object.assign(col.add(x, z, 0.3, 0.5), { top: 1.1 });
    });
    STALLS.forEach((p, i) => b.at(x1 - 0.62, 0.035, p.z, Math.PI / 2, () => {
      b.box(1, 0.3, 0.03, 0, 0, 0, grain(DARK4, { bottom: true }));
      b.decal(0.94, 0.262, 0, 0.15, 0.018, uv["car" + (BAYS.length + i)], 0.12);
    }, -1.18));
    const zg = BRIDGE.z, xg = x0 + 0.4;
    for (const s of [-1, 1]) {
      const z = zg + s * 3.32;
      b.box(0.5, 5, 0.34, xg, 0, z, grain(WOOD));
      b.box(0.7, 0.4, 0.5, xg, 0, z, { c: STONE2 });
      col.add(xg, z, 0.5, 0.34);
    }
  }
  /** Built last, so that the dollhouse view can leave them out and look into the halls. */
  roofs(b, uv) {
    const { x0, x1, wings } = HALL, eave = 3.35, ridge = 5.5, xm = (x0 + x1) / 2, over = 0.9, zg = BRIDGE.z, xg = x0 + 0.4;
    b.begin("roofs");
    for (const { z0, z1, posts } of wings) {
      const zc = (z0 + z1) / 2, l = z1 - z0, bays = posts.length - 1;
      b.box(0.34, 0.34, l + 0.5, x1, eave - 0.06, zc, grain(DARK4, { bottom: true }));
      b.box(0.34, 0.3, l + 0.5, x0, eave - 0.06, zc, grain(DARK4, { bottom: true }));
      for (const s of [-1, 1]) {
        const xe = s > 0 ? x1 + over : x0 - over, ye = eave - 0.1, h = ridge - ye, r = Math.hypot(xe - xm, h), nx = s * h / r, ny = Math.abs(xe - xm) / r;
        b.surface(Math.round(l / 1.6), 4, (u, v3) => ({ p: [xe + (xm - xe) * v3, ye + h * v3 + 0.1, z0 - 0.7 + (l + 1.4) * u], n: [nx, ny, 0], c: "#c9593c" }), { fx: FX.SHINGLE });
        b.surface(Math.round(l / 1.6), 2, (u, v3) => ({ p: [xe + (xm - xe) * v3, ye + h * v3, z0 - 0.7 + (l + 1.4) * u], n: [-nx, -ny, 0], c: "#c99a63" }), { fx: FX.PLANKS });
        b.at(xe, ye - 0.02, zc, 0, () => b.box(0.1, 0.2, l + 1.4, 0, 0, 0, { c: "#a9442c", bottom: true }));
      }
      b.bar([[xm, ridge + 0.14, z0 - 0.8], [xm, ridge + 0.14, z1 + 0.8]], 0.16, hull4("#a9442c"), 8);
      for (const z of [z0 - 0.7, z1 + 0.7]) b.polyline([[x0 - over, eave, z], [xm, ridge + 0.1, z], [x1 + over, eave, z]]);
      for (const [z, s] of [[z0, -1], [z1, 1]]) b.extrude([[x0, eave], [x1, eave], [xm, ridge - 0.05]], 0.14, 0, 0, z, { c: CREAM, ink: s ? "thin" : "none" });
      for (let i = 1; i < bays; i++) {
        const z = posts[i];
        b.box(x1 - x0, 0.2, 0.16, xm, eave - 0.02, z, grain(WOOD, { ink: "thin", bottom: true }));
      }
      for (let i = 0; i < bays; i++) {
        const z = (posts[i] + posts[i + 1]) / 2;
        for (const x of [xm - 1.6, xm + 1.6]) {
          b.bar([[x, eave + 0.9, z], [x, eave - 0.15, z]], 0.015, { c: BLACK4, ink: "none" }, 4);
          b.lathe([[0.34, 0], [0.3, 0.05], [0.08, 0.22], [0, 0.24]], x, eave - 0.4, z, hull4(TEAL2), 12);
          b.ball(0.12, 0.1, 0.12, x, eave - 0.38, z, { c: "#ffe2a0", glow: 0.9, ink: "none", lamp: NIGHT2 + 1 }, 0, 6);
        }
      }
      b.at(x1 + over + 0.06, eave + 0.02, zc, Math.PI / 2, () => {
        b.box(6.7, 0.86, 0.1, 0, 0, 0, grain(DARK4));
        b.decal(6.5, 0.7, 0, 0.43, 0.056, uv.showroom, 0.15);
      });
    }
    b.box(0.55, 1.1, 7.5, xg, 4.55, zg, grain(DARK4, { bottom: true }));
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
        b.box(0.7, 0.3, 1.1, s * w, 0, 0, { c: STONE2 });
      }
      b.box(2 * w + 0.5, 1.05, 0.5, 0, 5, 0, { c: BLACK4, bottom: true });
      b.decal(2 * w, 0.9, 0, 5.52, 0.256, uv.finish, 0.25);
      b.at(0, 0, 0, Math.PI, () => {
        b.decal(2 * w, 0.9, 0, 5.52, 0.256, uv.finish, 0.25);
        b.box(3.7, 0.72, 0.16, 0, 4.22, 0.1, { c: BLACK4, bottom: true });
        for (let i = 0; i < 5; i++) {
          const x = (i - 2) * 0.7;
          b.ball(0.25, 0.25, 0.06, x, 4.58, 0.2, { c: "#ff3b2a", glow: 1, ink: "none", lamp: START2 + i + 1 }, 0, 9);
        }
        b.box(3.7, 0.12, 0.14, 0, 4.06, 0.1, { c: "#5dff7a", glow: 1, lamp: GREEN3 + 1, bottom: true });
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
        for (const s of [-1, 0, 1]) b.bar([[s * l * 0.46, 1.8, -3.2], [s * l * 0.46, 4.4, -3.2]], 0.07, hull4(BLACK4), 6);
        for (let k = 0; k < 11; k++) {
          const w = l / 11, q = -l / 2 + w * (k + 0.5);
          b.surface(1, 4, (u, v3) => ({ p: [q + (u - 0.5) * w, 4.4 + 0.25 * Math.sin(v3 * 2.6) - v3 * 0.25, -3.8 + v3 * 4.4], n: [0, 0.97, 0.22], c: k % 2 ? WHITE2 : RED2 }), {});
        }
        b.polyline([[-l / 2, 4.4, -3.8], [l / 2, 4.4, -3.8], [l / 2, 4.28, 0.6], [-l / 2, 4.28, 0.6]], true);
        const r2 = seeded(11), look = ["#d1503a", "#3f8f8c", "#f2b93f", "#6d58b0", "#5b86b8", "#e8896a", "#7f9a4a"];
        for (let i = 0; i < 4; i++) for (let k = 0; k < 13; k++) {
          if (r2() < 0.42) continue;
          const u = -l / 2 + 1 + k * (l - 2) / 12 + (r2() - 0.5) * 0.5, y = 0.45 + i * 0.45, z = -i * 0.95 - 0.1, c = look[Math.floor(r2() * 7)];
          b.lathe([[0.21, 0], [0.23, 0.2], [0.15, 0.52], [0.07, 0.6]], u, y, z, hull4(c), 8);
          b.ball(0.155, 0.16, 0.155, u, y + 0.74, z, hull4("#f3c49a"), 0, 6);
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
          for (const z of [-1.05, -0.35, 0.35, 1.05]) for (let y = 0; y < 3; y++) b.lathe([[0.18, 0], [0.33, 0.02], [0.36, 0.13], [0.33, 0.24], [0.18, 0.26]], 0, y * 0.26, z, { c: (y + Math.round(z + 2)) % 3 ? BLACK4 : WHITE2, ink: "hull" }, 10);
        });
        col.add(p.x, p.z, 0.9 + 2 * Math.abs(Math.sin(p.yaw)), 0.9 + 2 * Math.abs(Math.cos(p.yaw)));
        if (i / 2 % 3 === 0) {
          const q = placeAt(i / SAMPLES, s * (HALF + 4.2));
          if (farShore(q.x, q.z) > 2) b.at(q.x, 0, q.z, q.yaw + Math.PI, () => {
            for (const x of [-0.6, 0.6]) b.bar([[x, 0, 0], [x, 1.5, 0]], 0.04, { c: BLACK4, ink: "none" }, 5);
            b.box(1.7, 1, 0.06, 0, 0.9, 0, { c: DARK4, bottom: true });
            const u = uv.arrow;
            for (const x of [-0.4, 0.4]) b.decal(0.74, 0.92, x, 1.4, 0.034, s > 0 ? u : [u[2], u[1], u[0], u[3]], 0.1);
          });
        }
      }
    }
    [[0.055, 1], [0.085, 1], [0.115, 1], [0.7, -1], [0.735, -1], [0.77, -1], [0.805, -1], [0.33, 1], [0.36, 1]].forEach(([at, s], i) => {
      const p = on(at, s * (HALF + 2.2), () => {
        b.box(3.4, 0.95, 0.1, 0, 0, 0, { c: DARK4 });
        for (const r2 of [0, Math.PI]) b.at(0, 0.49, 0, r2, () => b.decal(3.3, 0.88, 0, 0, 0.056, uv["ad" + (i % 4 + 1)], 0.08));
      }, Math.PI / 2);
      Object.assign(col.add(p.x, p.z, 0.3 + 3.1 * Math.abs(Math.sin(p.yaw)), 0.3 + 3.1 * Math.abs(Math.cos(p.yaw))), { top: 0.95 });
    });
    for (const [x, z] of this.lamps) {
      b.cyl(0.14, 0.1, 0.3, x, 0, z, hull4(BLACK4), 8);
      const t = trackAt(x, z), p = placeAt(t.at), dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
      b.bar([[x, 0.2, z], [x, 4.6, z], [x + ux * 0.5, 5.2, z + uz * 0.5], [x + ux * 1.3, 5.3, z + uz * 1.3]], 0.06, hull4("#4a4650"), 6);
      b.ball(0.34, 0.12, 0.34, x + ux * 1.4, 5.25, z + uz * 1.4, { c: "#fff0c0", glow: 0.95, ink: "hull", lamp: NIGHT2 + 2 }, 0, 7);
      col.add(x, z, 0.3, 0.3);
    }
    for (let i = 0; i < 7; i++) {
      const z = 23 - i * 6.2, x = YARD.x1 + 0.5;
      if (Math.abs(z - BRIDGE.z) < 5.4) continue;
      b.bar([[x, 0, z], [x, 4.6, z]], 0.035, hull4(WHITE2), 5);
      b.surface(6, 2, (u, v3) => ({ p: [x, 4.5 - v3 * 0.85 - 0.1 * Math.sin(u * 5), z - u * 1.4 + 0], n: [1, 0, 0], c: [RED2, GOLD3, TEAL2, "#6d58b0"][i % 4] }), {});
      b.polyline([[x, 4.5, z], [x, 4.42, z - 0.7], [x, 4.6, z - 1.4], [x, 3.75, z - 1.4], [x, 3.57, z - 0.7], [x, 3.65, z]], true, true);
      col.add(x, z, 0.12, 0.12);
    }
    const clear = (x, z, r2) => farShore(x, z) > RIM + r2 && Math.abs(trackAt(x, z).side) > HALF + 1.4 + r2 && !(x > YARD.x0 - r2 && x < YARD.x1 + r2 && z > YARD.z0 - r2 && z < YARD.z1 + r2) && !(x > 84 - r2 && x < 91 + r2 && z > -5 - r2 && z < 19 + r2) && col.free(x, z, r2 + 0.4);
    const tree2 = (x, z, s, c, t) => {
      if (onStrip(x, z, 2)) return;
      tree(b, x, 0, z, s * 1.2, c, t, x * 3.1 + z, 0.25);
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
      tree2(x, z, s, ["#6f9a45", "#7f9f3e", "#5f8f4a", "#d98a3a"][k], ["#9dbf58", "#b0c564", "#8fb552", "#f0b455"][k]);
    }
    for (let q = 0, n = 0; q < 600 && n < 22; q++) {
      const x = 56 + r() * 110, z = -38 + r() * 86, s = 0.8 + r() * 0.6;
      if (!clear(x, z, 0.9) || this.stood.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3)) continue;
      this.stood.push([x, z]);
      n++;
      if (onStrip(x, z, 1.2)) continue;
      if (n % 4) bush(b, x, 0, z, s * 1.15, LEAF3, LEAF22, x + z * 2.3, n % 4 === 1 ? ["#f7b2bd", "#fff3d6", "#ef7f6a"][n % 3] : void 0);
      else for (const [dx, dz, k] of [[0, 0, 0.5], [0.52, 0.16, 0.26], [-0.4, 0.28, 0.16]]) rock(b, x + dx * s, k * 0.25 * s, z + dz * s, k * 1.2 * s, k * 0.85 * s, k * s, x + dx, { moss: 0.7 });
      Object.assign(col.add(x, z, 1 * s, 0.7 * s), { top: 0.6 * s });
    }
    [[52.2, -7.5, 1.4], [51.6, 13.5, 1.9], [54, 34, 2.4], [97, 49, 0.2], [135, -36.5, 3.4], [163, 9, 1.5], [158, 43, 0.8]].forEach(([x, z, yaw], i) => {
      b.at(x, groundAt(x, z), z, yaw, () => palm(b, 4.2 + i % 3 * 0.4, 1, i * 1.3));
      col.add(x, z, 0.34, 0.34);
    });
  }
  stood = [];
  /** where the signs are in their picture */
  signs;
  /** the straight road in the sea, for speed */
  strip;
  /** Tufts of grass and flowers beside the track. */
  meadow() {
    const rnd = seeded(41), at = [], tint = [], greens = ["#86a848", "#9dbb55", "#79a045", "#b0c564"], blooms = ["#fff3d6", "#f7b2bd", "#ffd86b", "#ef7f6a", "#cdb7f5"];
    for (let i = 0, q = 0; i < 3400 && q < 3e4; q++) {
      const x = SPEEDWAY.cx + (rnd() * 2 - 1) * SPEEDWAY.rx, z = SPEEDWAY.cz + (rnd() * 2 - 1) * SPEEDWAY.rz;
      if (farShore(x, z) < RIM + 0.2 || paved(x, z) && !onStrip(x, z) || Math.abs(trackAt(x, z).side) < HALF + 1 || !this.house.collisions.free(x, z, 0.02)) continue;
      const patch = Math.sin(x * 0.33) + Math.sin(z * 0.37 + 1.3) + Math.sin((x + z) * 0.19);
      if (patch < -0.1 + rnd() * 0.8) continue;
      const flower = rnd() < 0.14, c = hex(flower ? blooms[Math.floor((Math.sin(x * 0.2) + Math.cos(z * 0.25) + 2 + rnd() * 1.2) * 1.05) % 5] : greens[Math.floor(rnd() * 4)]);
      if (onStrip(x, z, 0.3)) {
        rnd();
        rnd();
        i++;
        continue;
      }
      at.push(x, z, 0.19 + rnd() * 0.2, rnd());
      tint.push(c[0], c[1], c[2], flower ? 1 : 0);
      i++;
    }
    const g = new THREE15.InstancedBufferGeometry(), P2 = [], I = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257, r = 0.2 + 0.06 * (i % 2), h = 0.72 + 0.28 * (i * 3 % 5) / 4, s = Math.sin(a), c = Math.cos(a), n = P2.length / 3;
      P2.push(s * 0.1 - c * 0.09, 0, c * 0.1 + s * 0.09, s * 0.1 + c * 0.09, 0, c * 0.1 - s * 0.09, s * r * 1.7, h, c * r * 1.7);
      I.push(n, n + 1, n + 2);
    }
    for (let i = 0; i < 5; i++) {
      const n = P2.length / 3, a = i * 1.257, b = a + 1;
      P2.push(0, 3.1, 0, Math.sin(a) * 0.26, 3.22, Math.cos(a) * 0.26, Math.sin(b) * 0.26, 3.22, Math.cos(b) * 0.26);
      I.push(n, n + 1, n + 2);
    }
    g.setAttribute("position", new THREE15.BufferAttribute(new Float32Array(P2), 3));
    g.setIndex(I);
    g.setAttribute("aAt", new THREE15.InstancedBufferAttribute(new Float32Array(at), 4));
    g.setAttribute("aTint", new THREE15.InstancedBufferAttribute(new Float32Array(tint), 4));
    g.instanceCount = at.length / 4;
    return g;
  }
  /* ================= every frame ================= */
  /** The start lights: how many red ones burn, and the green bar. */
  signal(red, green) {
    for (let i = 0; i < 5; i++) this.lights[(START2 + i) * 4 + 3] = i < red ? 1 : 0;
    this.lights[GREEN3 * 4 + 3] = green ? 1 : 0;
  }
  setQuality(high) {
    this.grass.geometry.instanceCount = high ? this.tufts : Math.round(this.tufts * 0.35);
  }
  /** Rests while it is out of the picture; from the house only the shapes are drawn. */
  update(camera, outdoors, night) {
    const c = camera.position;
    this.group.visible = outdoors && this.pyramid.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(this.ball);
    this.detail = c.x > 33 || c.y > 24 && c.x > 20;
    this.ahead.visible = this.detail;
    for (const o of this.near) o.visible = this.detail;
    if (c.x < 54 && camera.matrixWorldInverse.elements[2] > 0.5) this.grass.visible = this.boards.visible = false;
    this.strip.update(camera, outdoors);
    const L = this.lights, k = 0.25 + 0.75 * night;
    L[NIGHT2 * 4 + 3] = 1;
    L[(NIGHT2 + 1) * 4 + 3] = night > 0.3 ? 1 : 0;
    for (const [i, s] of [[NIGHT2, k], [NIGHT2 + 1, night]]) {
      L[i * 4] = 1 * s;
      L[i * 4 + 1] = 0.78 * s;
      L[i * 4 + 2] = 0.46 * s;
    }
  }
  dispose() {
    this.strip.dispose();
    this.own.forEach((o) => o.dispose());
    this.group.removeFromParent();
  }
};

// src/reference/paintbox.ts
import * as THREE16 from "three";
var baked = /* @__PURE__ */ new WeakMap();
function surfaces(r) {
  let b = baked.get(r);
  if (!b) {
    baked.set(r, b = new MaterialBake(r, 512, 4));
    b.paint();
  }
  return b.target.texture;
}
var Paintbox = class {
  bones = Array.from({ length: BONE.COUNT }, () => new THREE16.Matrix4());
  uniforms;
  mats;
  size = new THREE16.Vector2();
  constructor(ink = 1.35, shadows = false) {
    const v3 = (x, y, z) => ({ value: new THREE16.Vector3(x, y, z) }), none = new THREE16.DataTexture(new Uint8Array(4), 1, 1);
    none.needsUpdate = true;
    this.none = none;
    const U = this.uniforms = { uPbr: { value: null }, uLattice: noiseTable(), uFine: { value: 1 }, uBones: { value: this.bones }, uTime: { value: 0 }, uKey: { value: new THREE16.Vector3(...KEY_LIGHT).normalize() }, uKeyCol: v3(1.08, 1.02, 0.9), uShadeCol: v3(0.7, 0.63, 0.72), uRoomCol: v3(0.93, 0.84, 0.76), uRoof: { value: 0 }, uLamp: { value: new Float32Array(LIGHT_SLOTS * 4) }, uShadow: { value: null }, uShMat: { value: new THREE16.Matrix4() }, uShCfg: v3(1 / 2048, 11e-4, 0), uAO: { value: none }, uAORect: { value: new THREE16.Vector4(0, 0, 1, 1) }, uCast: { value: none }, uCastRect: { value: new THREE16.Vector4(0, 0, 1, 1) }, uHaze: v3(0.97, 0.78, 0.52), uGlow: { value: 1 }, uAch: { value: new Float32Array(achievements.length + 1) }, uAtlas: { value: none }, uPx: { value: 1 }, uUnitPx: { value: 1e-3 }, uInkPx: { value: ink }, uRes: { value: new THREE16.Vector2(1, 1) }, uInk: v3(0.165, 0.1, 0.08), uNight: { value: 0 } };
    const mat = (vertexShader, fragmentShader, side, defines = {}) => new THREE16.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines: shadows ? defines : { ...defines, NO_SHADOW: "" } });
    this.ink = ink;
    this.mats = { fill: mat(HOUSE_VERT, HOUSE_FRAG, THREE16.DoubleSide), hull: mat(HULL_VERT, INK_FRAG, THREE16.BackSide), edge: mat(EDGE_VERT, EDGE_FRAG, THREE16.DoubleSide), decal: mat(HOUSE_VERT, HOUSE_FRAG, THREE16.DoubleSide, { DECAL: "" }), depth: mat(DEPTH_VERT, DEPTH_FRAG, THREE16.DoubleSide), first: mat(DEPTH_VERT, DEPTH_FRAG, THREE16.DoubleSide) };
    Object.assign(this.mats.first, { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  }
  none;
  ink;
  /** Lines keep their width in pixels, so they have to know the size of the picture. Called for you before every drawing. */
  fit(r, cam) {
    const s = r.getDrawingBufferSize(this.size), U = this.uniforms, d = r.getPixelRatio();
    U.uRes.value.copy(s);
    U.uPx.value = Math.max(1, d);
    U.uInkPx.value = this.ink * d;
    U.uPbr.value = surfaces(r);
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
var clamp2 = (x, a, b) => Math.max(a, Math.min(b, x));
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
  const push = clamp2(s.u * 14, -hold * loose, hold * loose) * dt;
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
  s.w += clamp2((nx * cy - nz * sy) * arm * into * 0.1, -1.2, 1.2);
  return into;
}

// src/reference/trackModel.ts
var TrackModel = class {
  group = new THREE17.Group();
  paint;
  /** what stands in the way: `collisions.free(x, z, radius)` */
  collisions = new CollisionSystem();
  way;
  /** `labels`: what the boards in front of the eleven bays say. */
  constructor(renderer, o = {}) {
    const box = this.paint = new Paintbox(o.ink, true);
    this.way = new Speedway({ uniforms: box.uniforms, mats: box.mats, renderer, group: this.group, collisions: this.collisions, farBlocks: [] }, o.labels ?? [...CARS, ...BIKES], o.high ?? true);
    for (const x of [...this.way.group.children, ...this.way.strip.group.children]) x.onBeforeRender = (r, _s, c) => box.fit(r, c);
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
  /** The same for the start tree of the speed strip. */
  tree(red, green = false) {
    this.way.strip.signal(red, green);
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
  STRIP,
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
