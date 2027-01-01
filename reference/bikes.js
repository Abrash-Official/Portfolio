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
import * as THREE3 from "three";

// src/world/MeshBatch.ts
import * as THREE from "three";

// src/world/shaders.ts
var FX = { NONE: 0, LEAF: 1, PLANKS: 2, TILES: 3, CONCRETE: 4, CARPET: 5, GRASS: 6, GRAIN: 7, LED: 8, ROCK: 9, PAVING: 10, NEON: 11, GOLD: 12, SHINGLE: 13, BRICK: 14, GLOSS: 15, SAND: 16, FLAME: 17, ROAD: 18 };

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
  m = new THREE.Matrix4();
  stack = [];
  v = new THREE.Vector3();
  n = new THREE.Vector3();
  t = new THREE.Matrix4();
  e = new THREE.Euler();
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
    return new THREE.Vector3(x, y, z).applyMatrix4(this.m);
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
  plane(o, u, v2, n, k) {
    this.fill.marks.push(this.fill.idx.length);
    this.quad(o, u, v2, n, hex(k.c), k);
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
    const c = pts.length === 2 ? new THREE.LineCurve3(new THREE.Vector3(...pts[0]), new THREE.Vector3(...pts[1])) : new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal");
    const nv = steps || (pts.length === 2 ? 1 : (pts.length - 1) * 4), C = hex(k.c), n = new THREE.Vector3(0.31, 0.83, 0.46), fb = this.fill.count, hb = this.hull.count;
    for (let j = 0; j <= nv; j++) {
      const p = c.getPointAt(j / nv), t = c.getTangentAt(j / nv);
      n.addScaledVector(t, -n.dot(t)).normalize();
      const q = new THREE.Vector3().crossVectors(t, n);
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
      const w = sub(mid[j], mid[o]), tris = THREE.ShapeUtils.triangulateShape(rings[j].map((p) => new THREE.Vector2(p[0], p[1])), []);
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
    const C = hex(k.c), S = k.px ? hex(k.px) : C, shape = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []), z1 = z + depth / 2, z0 = z - depth / 2, n = pts.length, I = this.fill.idx;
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
        put(G.idx, q.map(([u, v2]) => at("g", u, v2, () => {
          const p = this.v.set(P[v2][u][0], P[v2][u][1], P[v2][u][2]).applyMatrix4(this.m), s = this.n.set(N[v2][u][0], N[v2][u][1], N[v2][u][2]).transformDirection(this.m), id = G.count;
          G.pos.push(p.x, p.y, p.z);
          G.nor.push(s.x, s.y, s.z);
          G.meta.push(this.bone, 0, 0, 0);
          return id;
        })));
        continue;
      }
      const C = hex(c);
      put(this.fill.idx, q.map(([u, v2]) => at(c, u, v2, () => this.vert(this.fill, P[v2][u][0], P[v2][u][1], P[v2][u][2], N[v2][u][0], N[v2][u][1], N[v2][u][2], C, k))));
      if (k.ink !== "none") put(this.hull.idx, q.map(([u, v2]) => at("h", u, v2, () => this.hullVert(P[v2][u][0], P[v2][u][1], P[v2][u][2], N[v2][u][0], N[v2][u][1], N[v2][u][2]))));
    }
  }
  /** A loose shape: points, their normals, and triangles that may run either way round. */
  patch(P, N, tri, k) {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), at = P.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N[i][0], N[i][1], N[i][2], C, k));
    for (const [a, b, c] of tri) {
      const u = [0, 1, 2].map((i) => P[b][i] - P[a][i]), v2 = [0, 1, 2].map((i) => P[c][i] - P[a][i]), n = N[a];
      if ((u[1] * v2[2] - u[2] * v2[1]) * n[0] + (u[2] * v2[0] - u[0] * v2[2]) * n[1] + (u[0] * v2[1] - u[1] * v2[0]) * n[2] > 0) this.fill.idx.push(at[a], at[b], at[c]);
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
    const g = new THREE.BufferGeometry(), n = b.count, u8 = (a, s) => {
      const o = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i++) o[i] = Math.max(0, Math.min(255, Math.round(a[i] * s)));
      return o;
    };
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(b.pos), 3));
    const N = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(b.nor[i * 3 + k] * 127);
    g.setAttribute("normal", new THREE.BufferAttribute(N, 4, true));
    if (b.col.length) g.setAttribute("aCol", new THREE.BufferAttribute(u8(b.col, 255), 4, true));
    if (b.lamp.length) {
      g.setAttribute("aLamp", new THREE.BufferAttribute(u8(b.lamp, 255), 4, true));
      g.setAttribute("aLamp2", new THREE.BufferAttribute(u8(b.lamp2, 255), 4, true));
      g.setAttribute("aSwitch", new THREE.BufferAttribute(u8(b.sw, 1), 4, false));
    }
    if (b.meta.length) g.setAttribute("aMeta", new THREE.BufferAttribute(u8(b.meta, 1), 4, false));
    if (b.uv.length) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(b.uv), 2));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(b.idx), 1) : new THREE.BufferAttribute(new Uint16Array(b.idx), 1));
    return g;
  }
  edgeGeometry(from = 0, to = this.edgeMeta.length / 4) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute("aA", new THREE.InstancedBufferAttribute(new Float32Array(this.edgeA.slice(from * 3, to * 3)), 3));
    g.setAttribute("aB", new THREE.InstancedBufferAttribute(new Float32Array(this.edgeB.slice(from * 3, to * 3)), 3));
    g.setAttribute("aMeta", new THREE.InstancedBufferAttribute(new Uint8Array(this.edgeMeta.slice(from * 4, to * 4)), 4));
    g.instanceCount = to - from;
    return g;
  }
};

// src/world/bikeFrame.ts
import * as THREE2 from "three";
var STEM = new THREE2.Vector3(0, 0.86, 0.41);
var RAKE = new THREE2.Vector3(0, 0.56, -0.3).normalize();
var WHEELS = { front: { z: 0.74, r: 0.3 }, rear: { z: -0.7, r: 0.32 } };
var STAND = new THREE2.Vector3(0.12, 0.25, -0.1);
var SADDLE = { y: 0.815, z: -0.27 };
var GRIP = { x: 0.335, y: 0.905, z: 0.235 };
var PEG = { x: 0.215, y: 0.37, z: -0.3 };
var PILLION = { y: 0.925, z: -0.61 };
var SUPER = { stem: STEM, rake: RAKE, ...WHEELS, stand: STAND, saddle: SADDLE, grip: GRIP, peg: PEG, pillion: PILLION, lean: 0.72, hang: 0.9 };
function frameOf(o) {
  const y = 0.84;
  return { ...o, stand: new THREE2.Vector3(...o.stand), rake: new THREE2.Vector3(0, 1, -o.slant).normalize(), stem: new THREE2.Vector3(0, y, o.front.z - (y - o.front.r) * o.slant - 0.03) };
}
var v = new THREE2.Vector3();
function gripAt(side, steer, out, F = SUPER) {
  return out.copy(v.set(side * F.grip.x, F.grip.y, F.grip.z).sub(F.stem).applyAxisAngle(F.rake, steer).add(F.stem));
}

// src/world/superbike.ts
var PART = { BODY: 0, BARS: 1, FRONT: 2, REAR: 3, STAND: 4 };
var BIKE_COLOURS = { paint: "#343642", accent: "#74cc3e" };
var BLACK = "#23222b";
var CARBON = "#302f3a";
var GOLD = "#d9a441";
var STEEL = "#6a7080";
var TITAN = "#b9b0aa";
function buildSuperbike(on, uv, colours = BIKE_COLOURS) {
  const GREEN = colours.accent;
  const hull2 = (c, o = {}) => ({ c, ink: "hull", ...o }), bare2 = (c, o = {}) => ({ c, ink: "none", ...o });
  const paint = hull2(colours.paint, { fx: FX.GLOSS }), silver = hull2("#8d94a3", { fx: FX.GLOSS }), blk = hull2(BLACK), carbon = hull2(CARBON), green = hull2(GREEN), steel = hull2(STEEL, { top: "#878d9c" });
  const body2 = (b, rows, k, cap) => b.loft(rows.map(({ z, p }) => [...p.map((q) => [q[0], q[1], z + (q[2] ?? 0)]), ...p.slice(1, -1).reverse().map((q) => [-q[0], q[1], z + (q[2] ?? 0)])]), k, cap);
  const blade2 = (b, s, rows, k, thick = 0.022) => b.loft(rows.map(([z, top, bot, x, out]) => [[s * x, top, z], [s * (x + out), top + (bot - top) * 0.38, z], [s * (x + out * 0.7), top + (bot - top) * 0.75, z], [s * (x - 0.012), bot, z], [s * (x - thick - 0.012), bot, z], [s * (x - thick), top, z]]), k);
  const wheel2 = (b, { z, r }, half) => b.at(0, r, z, 0, () => {
    const ring = (rad, x, w, k, seg = 5) => b.bar(Array.from({ length: 23 }, (_, i) => {
      const a = i / 22 * Math.PI * 2;
      return [x, Math.sin(a) * rad, Math.cos(a) * rad];
    }), w, k, seg, 28), rim = r - 0.095;
    b.at(0, 0, 0, 0, () => {
      b.lathe([[rim, -half * 0.86], [rim + 0.035, -half], [r - 0.03, -half * 0.94], [r - 8e-3, -half * 0.55], [r, 0], [r - 8e-3, half * 0.55], [r - 0.03, half * 0.94], [rim + 0.035, half], [rim, half * 0.86]], 0, 0, 0, blk, 28);
      b.lathe([[rim, half * 0.86], [rim - 0.012, 0], [rim, -half * 0.86]], 0, 0, 0, bare2("#3b3a45"), 28);
    }, 0, -Math.PI / 2);
    for (const s of [-1, 1]) ring(rim + 4e-3, s * half * 0.86, 85e-4, bare2(GREEN));
    b.at(-half * 0.8, 0, 0, 0, () => b.cyl(0.045, 0.045, half * 1.6, 0, 0, 0, steel, 12), 0, -Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      for (const d of [-0.17, 0.17]) b.bar([[0, Math.sin(a) * 0.035, Math.cos(a) * 0.035], [0, Math.sin(a + d) * (rim + 6e-3), Math.cos(a + d) * (rim + 6e-3)]], 0.0135, hull2("#4a4954"), 5);
    }
  });
  const disc = (b, z, y, x, r) => {
    b.at(x - 4e-3, y, z, 0, () => {
      b.cyl(r, r, 8e-3, 0, 0, 0, hull2("#aeb3bd"), 24);
      b.cyl(r * 0.58, r * 0.58, 0.012, 0, -2e-3, 0, bare2(CARBON), 16);
    }, 0, -Math.PI / 2);
    b.at(x + 4e-3, y, z, 0, () => b.cyl(r * 0.58, r * 0.58, 4e-3, 0, 0, 0, bare2(CARBON), 16), 0, Math.PI / 2);
  };
  on(PART.FRONT, (b) => {
    wheel2(b, WHEELS.front, 0.058);
    for (const s of [-1, 1]) disc(b, WHEELS.front.z, WHEELS.front.r, s * 0.064, 0.138);
  });
  on(PART.REAR, (b) => {
    wheel2(b, WHEELS.rear, 0.094);
    b.at(0.088, WHEELS.rear.r, WHEELS.rear.z, 0, () => b.cyl(0.088, 0.088, 0.01, 0, 0, 0, hull2(GOLD), 18), 0, -Math.PI / 2);
    disc(b, WHEELS.rear.z, WHEELS.rear.r, -0.06, 0.1);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.29, 0.2, 0.4, 0, 0.225, 0, 0.045, steel);
    b.at(0, 0.37, 0.13, 0, () => {
      b.rbox(0.31, 0.2, 0.2, 0, 0, 0, 0.03, hull2("#4b4a57"));
      for (let i = 0; i < 4; i++) b.box(0.325, 0.012, 0.205, 0, 0.03 + i * 0.042, 0, bare2("#7d8392"));
      b.rbox(0.33, 0.07, 0.22, 0, 0.19, 0, 0.03, steel);
    }, 0.3);
    b.box(0.3, 0.3, 0.035, 0, 0.3, 0.395, { c: "#3a3945", ink: "thin" });
    for (let i = 0; i < 7; i++) b.box(0.27, 0.012, 0.01, 0, 0.325 + i * 0.038, 0.415, bare2("#6d7280"));
    for (const s of [-1, 1]) {
      b.at(s * 0.145, 0.32, -0.06, 0, () => {
        b.cyl(0.088, 0.08, 0.03, 0, 0, 0, hull2("#8b91a0"), 16);
        b.cyl(0.05, 0.046, 0.04, 0, 0, 0, hull2(s > 0 ? GOLD : CARBON), 12);
      }, 0, -s * Math.PI / 2);
      b.bar([[s * 0.05, 0.31, 0.12], [s * 0.148, 0.31, 0.14]], 0.045, hull2("#7a808f"), 10);
    }
    b.at(0.112, 0.545, -0.085, 0, () => {
      b.lathe([[0.03, 0], [0.082, 6e-3], [0.09, 0.03], [0.078, 0.052], [0.045, 0.06], [0.03, 0.06]], 0, 0, 0, hull2("#d5d9e0"), 18);
      b.cyl(0.03, 0.03, 0.066, 0, 0, 0, bare2(BLACK), 12);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283;
        b.bar([[0, 0.067, 0], [Math.sin(a) * 0.027, 0.067, Math.cos(a) * 0.027]], 4e-3, bare2("#e9edf2"), 4);
      }
    }, 0, -Math.PI / 2);
    b.bar([[0.16, 0.6, -0.06], [0.17, 0.655, 0.08], [0.13, 0.68, 0.24]], 0.026, hull2("#aab0bc"), 8);
    for (const s of [-1, 1]) {
      const N = { head: [s * 0.07, 0.835, 0.345], neck: [s * 0.075, 0.69, 0.4], a: [s * 0.182, 0.775, 0.15], b: [s * 0.19, 0.6, 0.165], c: [s * 0.196, 0.69, -0.03], d: [s * 0.194, 0.5, -0.03], pivot: [s * 0.165, 0.44, -0.215], seat: [s * 0.12, 0.76, -0.2] };
      for (const [p, q] of [["head", "a"], ["a", "c"], ["c", "seat"], ["neck", "b"], ["b", "d"], ["d", "pivot"], ["head", "neck"], ["a", "b"], ["b", "c"], ["c", "d"], ["c", "pivot"], ["neck", "a"]]) b.bar([N[p], N[q]], 0.0165, green, 7);
      b.rbox(0.035, 0.16, 0.11, s * 0.165, 0.365, -0.225, 0.015, carbon);
      b.bar([[s * 0.16, PEG.y - 5e-3, PEG.z + 0.02], [s * (PEG.x + 0.06), PEG.y - 0.018, PEG.z]], 0.013, blk, 6);
      b.at(s * 0.172, PEG.y - 0.02, PEG.z - 0.01, 0, () => b.box(8e-3, 0.13, 0.1, 0, 0, 0, { c: "#8b91a0", ink: "thin" }));
      b.bar([[s * 0.185, PEG.y - 0.03, PEG.z + 0.02], [s * 0.19, PEG.y - 0.035, PEG.z + 0.16], [s * 0.215, PEG.y - 0.035, PEG.z + 0.165]], 8e-3, bare2("#aeb3bd"), 5);
    }
    b.bar([[0.02, 0.45, -0.2], [0.115, 0.44, -0.33], [0.142, 0.385, -0.52], [0.135, 0.335, -0.695]], 0.046, silver, 9);
    b.bar([[0.115, 0.5, -0.3], [0.14, 0.43, -0.52], [0.138, 0.36, -0.66]], 0.02, silver, 6);
    b.at(0.1, 0.32, -0.7, 0, () => b.cyl(0.058, 0.05, 0.07, 0, 0, 0, hull2("#8b91a0"), 14), 0, -Math.PI / 2);
    b.bar([[0.105, 0.395, -0.24], [0.108, 0.408, -0.7]], 8e-3, bare2(GOLD), 4);
    b.bar([[0.105, 0.29, -0.24], [0.108, 0.236, -0.7]], 8e-3, bare2(GOLD), 4);
    b.bar([[-0.02, 0.45, -0.24], [-0.01, 0.72, -0.3]], 0.034, green, 9);
    body2(b, [{ z: 0.2, p: [[0, 0.8], [0.1, 0.8], [0.135, 0.74], [0.12, 0.6], [0, 0.58]] }, { z: -0.05, p: [[0, 0.8], [0.12, 0.8], [0.145, 0.73], [0.13, 0.6], [0, 0.58]] }, { z: -0.24, p: [[0, 0.79], [0.11, 0.79], [0.142, 0.73], [0.11, 0.55], [0, 0.53]] }, { z: -0.4, p: [[0, 0.79], [0.1, 0.79], [0.13, 0.74], [0.07, 0.64], [0, 0.63]] }], carbon);
    for (const s of [-1, 1]) blade2(b, s, [[-0.12, 0.77, 0.56, 0.148, 0.014], [-0.25, 0.768, 0.58, 0.146, 0.016], [-0.4, 0.776, 0.68, 0.14, 0.01]], paint);
    for (let i = 0; i < 4; i++) {
      const x = -0.108 + i * 0.072;
      b.bar([[x, 0.5, 0.235], [x * 0.95, 0.43, 0.335], [x * 0.8, 0.27, 0.325], [x * 0.55 - 0.02, 0.185, 0.16], [-0.05, 0.175, -0.04]], 0.021, hull2(i % 2 ? "#c2a184" : "#b08f78"), 7);
    }
    b.bar([[-0.05, 0.175, -0.05], [-0.1, 0.185, -0.18], [-0.185, 0.27, -0.28]], 0.04, hull2("#a58d86"), 9);
    const pipe = (a, z, r, k) => {
      const f = (t) => [-0.185 - 0.055 * t, 0.265 + 0.235 * t, -0.275 - 0.435 * t];
      b.bar([f(a), f(z)], r, k, 14);
    };
    pipe(0, 0.2, 0.047, hull2("#8c84a8"));
    pipe(0.2, 0.32, 0.056, hull2("#c39a6a"));
    pipe(0.3, 0.88, 0.064, hull2(TITAN, { fx: FX.GLOSS }));
    pipe(0.86, 1, 0.055, blk);
    pipe(0.985, 1.012, 0.036, bare2("#121117"));
    pipe(0.56, 0.6, 0.0665, bare2(GREEN));
    const nose = (z, top, w, bot, dz = 0) => ({ z, p: [[0, top, dz], [w * 0.52, top - 0.018, dz * 0.6], [w * 0.96, top - (top - bot) * 0.38], [w, top - (top - bot) * 0.55, -dz * 0.3], [w * 0.55, bot, -dz * 0.4], [0, bot, 0]] });
    body2(b, [nose(0.985, 0.79, 0.03, 0.745), nose(0.925, 0.842, 0.098, 0.708, 0.01), nose(0.8, 0.918, 0.16, 0.668, 0.01), nose(0.64, 0.978, 0.205, 0.64), nose(0.5, 1.008, 0.226, 0.64), nose(0.405, 1, 0.228, 0.665)], paint, "#1d1c24");
    body2(b, [{ z: 0.8, p: [[0, 0.926], [0.045, 0.915], [0.07, 0.89], [0, 0.88]] }, { z: 0.68, p: [[0, 1.03], [0.09, 0.99], [0.122, 0.93], [0, 0.92]] }, { z: 0.54, p: [[0, 1.118], [0.115, 1.07], [0.15, 0.97], [0, 0.95]] }, { z: 0.435, p: [[0, 1.15], [0.12, 1.1], [0.156, 0.99], [0, 0.97]] }], hull2("#55687f", { fx: FX.GLOSS }), "#25262f");
    b.at(0, 0.985, 0.398, Math.PI, () => b.decal(0.17, 0.085, 0, 0.02, 4e-3, uv.dash, 0.75), 0.3);
    b.at(0, 0.735, 0.945, 0, () => {
      b.rbox(0.085, 0.046, 0.06, 0, -0.024, 0.012, 0.015, blk);
      b.rbox(0.066, 0.024, 0.012, 0, -0.013, 0.04, 5e-3, { c: "#fff0c0", glow: 0.9, ink: "none" });
    }, 0.15);
    for (const s of [-1, 1]) {
      b.bar([[s * 0.046, 0.806, 0.948], [s * 0.105, 0.822, 0.905], [s * 0.163, 0.862, 0.79]], 85e-4, { c: "#e9ffd0", glow: 0.9, ink: "none" }, 5);
      b.bar([[s * 0.055, 0.772, 0.955], [s * 0.125, 0.765, 0.885], [s * 0.185, 0.77, 0.76]], 0.016, blk, 6);
      for (const [y, z, w] of [[0.835, 0.63, 0.115], [0.735, 0.56, 0.105]]) b.at(s * (0.205 + w / 2), y, z, s * 0.16, () => {
        b.box(w, 0.01, 0.115, 0, 0, 0, { c: CARBON, top: "#4a4957", ink: "thin" });
        b.box(9e-3, 0.06, 0.128, s * w / 2, -0.026, 0, { c: GREEN, ink: "thin" });
      }, 0.1, -s * 0.13);
      blade2(b, s, [[0.6, 0.7, 0.61, 0.185, 0.012], [0.48, 0.735, 0.44, 0.212, 0.022], [0.34, 0.665, 0.27, 0.214, 0.026], [0.18, 0.5, 0.185, 0.204, 0.026], [0.02, 0.345, 0.165, 0.188, 0.02], [-0.13, 0.235, 0.175, 0.165, 8e-3]], paint);
      b.bar([[s * 0.197, 0.702, 0.6], [s * 0.224, 0.737, 0.48], [s * 0.226, 0.667, 0.34], [s * 0.216, 0.502, 0.18], [s * 0.2, 0.347, 0.02], [s * 0.174, 0.237, -0.13]], 75e-4, bare2(GREEN), 5);
      for (let i = 0; i < 3; i++) b.at(s * 0.238, 0.47 - i * 0.055, 0.315 - i * 0.035, 0, () => b.box(8e-3, 0.016, 0.1, 0, 0, 0, bare2(BLACK)), 0.55);
      b.at(s * 0.2445, 0.345, 0.235, s * Math.PI / 2, () => b.decal(0.225, 0.062, 0, 0, 0, uv.name, 0.1), 0, s * 0.42);
    }
    body2(b, [{ z: 0.37, p: [[0, 0.26], [0.13, 0.26], [0.17, 0.24], [0.12, 0.165], [0, 0.155]] }, { z: 0.12, p: [[0, 0.24], [0.13, 0.24], [0.178, 0.2], [0.12, 0.135], [0, 0.125]] }, { z: -0.2, p: [[0, 0.2], [0.08, 0.2], [0.125, 0.18], [0.09, 0.145], [0, 0.14]] }], silver);
    const tank = (z, top, w, bot) => ({ z, p: [[0, top], [w * 0.55, top - 0.012], [w * 0.93, top - 0.055], [w, top - 0.115], [w * 0.72, bot], [0, bot]] });
    body2(b, [tank(0.375, 0.945, 0.115, 0.76), tank(0.29, 1, 0.16, 0.74), tank(0.16, 1.022, 0.19, 0.74), tank(0.02, 1, 0.188, 0.74), tank(-0.09, 0.93, 0.135, 0.74), tank(-0.175, 0.852, 0.09, 0.75)], paint);
    b.bar([[0, 1.004, 0.29], [0, 1.026, 0.16], [0, 1.004, 0.02], [0, 0.935, -0.09]], 9e-3, bare2(GREEN), 5);
    b.at(0, 1.018, 0.19, 0, () => b.cyl(0.036, 0.034, 0.014, 0, 0, 0, steel, 14), 0.02);
    body2(b, [{ z: -0.1, p: [[0, 0.815], [0.075, 0.812], [0.095, 0.79], [0, 0.77]] }, { z: -0.22, p: [[0, 0.815], [0.105, 0.808], [0.128, 0.782], [0, 0.755]] }, { z: -0.4, p: [[0, 0.828], [0.11, 0.82], [0.132, 0.792], [0, 0.765]] }, { z: -0.47, p: [[0, 0.87], [0.09, 0.862], [0.115, 0.8], [0, 0.79]] }], hull2("#3a2c30", { top: "#4c3b40" }));
    body2(b, [{ z: -0.12, p: [[0, 0.775], [0.1, 0.775], [0.128, 0.75], [0.07, 0.7], [0, 0.7]] }, { z: -0.4, p: [[0, 0.79], [0.12, 0.79], [0.146, 0.765], [0.08, 0.715], [0, 0.715]] }, { z: -0.52, p: [[0, 0.872], [0.095, 0.868], [0.145, 0.82], [0.08, 0.755], [0, 0.755]] }, { z: -0.74, p: [[0, 0.915], [0.08, 0.91], [0.112, 0.88], [0.06, 0.825], [0, 0.825]] }, { z: -0.97, p: [[0, 0.975], [0.026, 0.972], [0.042, 0.958], [0.025, 0.935], [0, 0.935]] }], paint);
    b.rbox(0.165, 0.03, 0.2, 0, 0.892, -0.61, 0.014, hull2("#3a2c30", { top: "#4c3b40" }));
    for (const s of [-1, 1]) {
      b.bar([[s * 0.148, 0.77, -0.41], [s * 0.148, 0.822, -0.53], [s * 0.115, 0.882, -0.74], [s * 0.045, 0.959, -0.965]], 65e-4, bare2(GREEN), 5);
      b.bar([[s * 0.01, 0.945, -0.972], [s * 0.04, 0.95, -0.955], [s * 0.066, 0.925, -0.88]], 9e-3, { c: "#ff5050", glow: 0.85, ink: "none" }, 5);
    }
    b.bar([[0, 0.84, -0.78], [0, 0.735, -0.9]], 0.014, blk, 6);
    b.at(0, 0.675, -0.925, Math.PI, () => {
      b.box(0.215, 0.076, 0.01, 0, -0.038, -6e-3, { c: BLACK, ink: "thin" });
      b.decal(0.2, 0.066, 0, 0, 2e-3, uv.plate, 0.1);
    }, -0.2);
    b.loft(Array.from({ length: 6 }, (_, i) => {
      const a = 1.15 + i * 0.22, r = WHEELS.rear.r + 0.018, z = WHEELS.rear.z + Math.cos(a) * r, y = WHEELS.rear.r + Math.sin(a) * r, c = Math.cos(a) * 0.012, d = Math.sin(a) * 0.012;
      return [[-0.075, y, z], [0, y + d * 1.6, z + c * 1.6], [0.075, y, z], [0.075, y - d, z - c], [-0.075, y - d, z - c]];
    }), carbon);
  });
  on(PART.BARS, (b) => {
    for (const s of [-1, 1]) {
      const x = s * 0.098;
      b.bar([[x, 0.905, 0.386], [x, 0.56, 0.57]], 0.0285, hull2(GOLD), 10);
      b.bar([[x, 0.575, 0.562], [x, WHEELS.front.r - 0.01, WHEELS.front.z - 0.012]], 0.0195, hull2("#c9ced6"), 9);
      b.rbox(0.042, 0.085, 0.07, x, WHEELS.front.r - 0.045, WHEELS.front.z - 0.012, 0.015, carbon);
      b.rbox(0.036, 0.1, 0.062, s * 0.092, WHEELS.front.r + 0.045, WHEELS.front.z - 0.122, 0.014, hull2(GREEN));
      b.bar([[x, 0.89, 0.394], [s * 0.165, 0.897, 0.35], [s * GRIP.x, GRIP.y - 3e-3, GRIP.z]], 0.0125, steel, 7);
      const o = (t) => [s * (GRIP.x + 0.062 * t), GRIP.y - 1e-3 * t, GRIP.z - 0.037 * t];
      b.bar([o(-1), o(1)], 0.0195, blk, 9);
      b.bar([o(0.98), o(1.16)], 0.0215, hull2("#8b91a0"), 9);
      b.bar([[s * 0.235, 0.895, 0.335], [s * 0.3, 0.895, 0.325], [s * 0.395, 0.885, 0.262]], 65e-4, hull2("#aeb3bd"), 5);
      b.rbox(0.034, 0.03, 0.04, s * 0.238, 0.888, 0.306, 0.01, blk);
      b.ball(0.02, 0.024, 0.02, s * 0.175, 0.935, 0.372, hull2(s < 0 ? "#e4b04a" : CARBON), 0, 6);
    }
    for (const [y, z] of [[0.888, 0.392], [0.655, 0.515]]) b.at(0, y, z, 0, () => b.box(0.24, 0.026, 0.07, 0, -0.013, 0, { c: "#4b4a57", top: "#6d7280", ink: "thin" }), 0.49);
    b.loft(Array.from({ length: 8 }, (_, i) => {
      const a = 0.35 + i * 0.27, r = WHEELS.front.r + 0.016, z = WHEELS.front.z + Math.cos(a) * r, y = WHEELS.front.r + Math.sin(a) * r, w = 0.07 * (1 - 0.35 * (Math.abs(i - 3.8) / 4) ** 2), c = Math.cos(a), d = Math.sin(a);
      return [[-w, y - d * 0.04, z - c * 0.04], [-w * 0.9, y, z], [0, y + d * 0.016, z + c * 0.016], [w * 0.9, y, z], [w, y - d * 0.04, z - c * 0.04], [w * 0.8, y - d * 0.01, z - c * 0.01], [-w * 0.8, y - d * 0.01, z - c * 0.01]];
    }), paint);
  });
  on(PART.STAND, (b) => b.bar([[STAND.x, STAND.y, STAND.z], [STAND.x + 0.1, 0.06, STAND.z + 0.01], [STAND.x + 0.125, 0.012, STAND.z + 0.07]], 0.013, blk, 6));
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
function howl(c, rev, V) {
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
        const i0 = Math.floor(Math.random() * e.length), len = 60 + Math.random() * 420, v2 = Math.random() ** 2;
        for (let i = 0; i < len; i++) e[(i0 + i) % e.length] += (Math.random() * 2 - 1) * v2 * (1 - i / len) ** 2;
      }
      const span = V.red / V.idle;
      K.cache = { c, v: V, n: n2, g, b: Array.from({ length: LOOPS }, (_, i) => howl(c, V.idle * span ** (i / (LOOPS - 1)), V)) };
    }
    const t = this.t0 = this.then = c.currentTime, { b, n, g: grains } = K.cache, gain = (v2 = 0) => {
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
  static cache = null;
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
    const G = TYRES[ground], roll = near * clamp(rush * 2.6) ** 0.8, dig = ground === "sand" ? 0.35 * load * r : 0;
    this.tyreTone.frequency.setTargetAtTime(G.f * (0.75 + 0.9 * rush), t, 0.1);
    this.tyreTone.Q.setTargetAtTime(G.q, t, 0.1);
    this.tyreVol.gain.setTargetAtTime(G.rush * roll, t, 0.1);
    this.gritVol.gain.setTargetAtTime(G.grit * near * Math.min(1, roll / Math.max(near, 0.01) + dig), t, 0.08);
    this.grit.playbackRate.setTargetAtTime(0.75 + 1.1 * rush, t, 0.1);
    this.low.frequency.setTargetAtTime(Math.min(7e3, V.open * (0.22 + 0.38 * r + 1 * load * (0.35 + 0.65 * r)) + 260) * G.open, t, 0.05);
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
function stickers(name, plate, accent, dark) {
  const e = document.createElement("canvas");
  e.width = 512;
  e.height = 256;
  const c = e.getContext("2d"), font = '"Nunito Variable","Nunito","Segoe UI",system-ui,sans-serif', uv = (x, y, w, h) => [x / 512, 1 - (y + h) / 256, (x + w) / 512, 1 - y / 256];
  const word = (s, x, y, size, col, max) => {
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
  word(plate, 124, 46, 50, "#2a1a14", 220);
  c.save();
  c.transform(1, 0, -0.22, 1, 30, 0);
  word(name, 376, 46, 66, dark ? "#e9edf2" : "#2a1a14", 220);
  c.restore();
  card(4, 100, 256, 128, "#14161f");
  c.strokeStyle = accent;
  c.lineWidth = 14;
  c.beginPath();
  c.arc(76, 180, 48, Math.PI, Math.PI * 1.75);
  c.stroke();
  word("N", 76, 184, 48, "#e9ffd0", 60);
  word("000", 184, 160, 52, "#fff", 110);
  word("BOOST", 184, 204, 24, accent, 110);
  const map = new THREE3.CanvasTexture(e);
  map.anisotropy = 8;
  return { map, uv: { plate: uv(4, 4, 240, 80), name: uv(262, 8, 240, 76), dash: uv(4, 100, 256, 128) } };
}
var BikeModel = class {
  group = new THREE3.Group();
  pose = { speed: 0, steer: 0, lean: 0, stand: 1 };
  uniforms;
  bones = Array.from({ length: 5 }, () => new THREE3.Matrix4());
  local = Array.from({ length: 5 }, () => new THREE3.Matrix4());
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
    const v3 = (h) => new THREE3.Vector3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
    const U = this.uniforms = {
      uBones: { value: this.bones },
      uRes: { value: new THREE3.Vector2(1, 1) },
      uInkPx: { value: o.ink ?? 1.5 },
      uInk: { value: v3("#2a1a14") },
      uAtlas: { value: art.map },
      uGlow: { value: 1 },
      /** towards the sun */
      uKey: { value: new THREE3.Vector3(0.55, 0.72, 0.42).normalize() },
      uKeyCol: { value: new THREE3.Vector3(1.1, 1.02, 0.88) },
      uShadeCol: { value: new THREE3.Vector3(0.62, 0.6, 0.78) }
    };
    const size = new THREE3.Vector2(), add = (g, vertexShader, fragmentShader, side, defines = {}) => {
      const m = new THREE3.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines }), x = new THREE3.Mesh(g, m);
      x.frustumCulled = false;
      this.own.push(g, m);
      this.group.add(x);
      return x;
    };
    const all = [add(MeshBatch.geometry(b.fill), VERT, FRAG, THREE3.DoubleSide), add(MeshBatch.geometry(b.hull), HULL, INK, THREE3.BackSide), add(b.edgeGeometry(), EDGE, INK, THREE3.DoubleSide), add(MeshBatch.geometry(b.decals), VERT, FRAG, THREE3.DoubleSide, { DECAL: "" })];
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
    const { pose: p, local: L } = this, { front: F, rear: R, stem: STEM2, rake: RAKE2, stand: STAND2 } = this.frame, T = (x, y, z) => new THREE3.Matrix4().makeTranslation(x, y, z), about = (v2, m) => T(v2.x, v2.y, v2.z).multiply(m).multiply(T(-v2.x, -v2.y, -v2.z));
    this.spin = (this.spin + p.speed * dt / F.r) % (Math.PI * 200);
    L[PART.BODY].makeRotationZ(p.lean);
    L[PART.BARS].copy(L[0]).multiply(about(STEM2, new THREE3.Matrix4().makeRotationAxis(RAKE2, p.steer)));
    L[PART.FRONT].copy(L[1]).multiply(about(new THREE3.Vector3(0, F.r, F.z), new THREE3.Matrix4().makeRotationX(this.spin)));
    L[PART.REAR].copy(L[0]).multiply(about(new THREE3.Vector3(0, R.r, R.z), new THREE3.Matrix4().makeRotationX(this.spin * F.r / R.r)));
    L[PART.STAND].copy(L[0]).multiply(about(STAND2, new THREE3.Matrix4().makeRotationX((1 - p.stand) * 1.45)));
  }
  dispose() {
    for (const d of this.own) d.dispose();
    this.group.removeFromParent();
  }
};

// src/world/bikeKit.ts
var BLACK2 = "#23222b";
var DARK = "#33313c";
var CARBON2 = "#302f3a";
var STEEL2 = "#8b91a0";
var CHROME = "#ccd1da";
var IRON = "#5a5f6d";
var GOLD2 = "#d9a441";
var LAMP = "#fff3cf";
var TAIL = "#ff4a42";
var AMBER = "#ff9a3c";
var LEATHER = "#3a2c30";
var hull = (c, o = {}) => ({ c, ink: "hull", ...o });
var bare = (c, o = {}) => ({ c, ink: "none", ...o });
var shine = (c, o = {}) => ({ c, ink: "hull", fx: FX.GLOSS, ...o });
var H = Math.PI / 2;
var across = (b, x0, x1, y, z, r, k, r1 = r, seg = 14) => b.at(x0, y, z, 0, () => b.cyl(r, r1, Math.abs(x1 - x0), 0, 0, 0, k, seg), 0, -Math.sign(x1 - x0) * H);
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
    }, 0, -H);
    for (const s of [-1, 1]) {
      if (o.white) b.at(0, 0, 0, 0, () => b.lathe([[r - 0.026, s * half * 0.97], [rim + 0.024, s * half * 1.03]], 0, 0, 0, bare("#f6efe0"), 28), 0, -H);
      ring(rim + 3e-3, s * half * 0.86, 85e-4, bare(o.band ?? o.rim));
    }
    if (o.knob) for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      b.at(0, Math.sin(a) * (r - 4e-3), Math.cos(a) * (r - 4e-3), 0, () => b.box(half * (i % 2 ? 1.5 : 1), 0.018, 0.03, 0, 0, 0, bare("#1c1b22")), H - a);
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
      }, 0, -H);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        b.ball(0.012, 0.02, 0.02, s * half * 0.52, Math.sin(a) * rim * 0.74, Math.cos(a) * rim * 0.74, bare(BLACK2), 0, 5);
      }
    }
  });
}
function brake(b, { z, r }, x, size, bell = CARBON2) {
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
    b.rbox(0.04, 0.085, 0.066, s * x, r - 0.045, Z(r) - 4e-3, 0.015, hull(o.flip ? o.high : CARBON2));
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
    b.lathe([[r * 0.92, 0.016], [r * 0.6, 0.034], [0, 0.042]], 0, 0, 0, bare(LAMP, { glow: 0.75 }), 18);
  }, H);
}
var blinker = (b, x, y, z, from, c = BLACK2) => {
  b.bar([[from, y, z], [x, y, z]], 8e-3, hull(c), 5);
  b.ball(0.022, 0.02, 0.03, x, y, z, hull(AMBER, { glow: 0.3 }), 0, 6);
};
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
  const n = o.n ?? 11, R = r + gap, deep = o.deep ?? 0.05;
  b.loft(Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), q = a + (c - a) * t, u = w * (1 - (o.taper ?? 0.25) * Math.abs(2 * t - 1) ** 3), C = Math.cos(q), S = Math.sin(q), at = (x, d) => [x, r + S * (R + d), z + C * (R + d)];
    return [at(-u, -deep), at(-u * 0.92, 0), at(-u * 0.5, 0.02), at(0, 0.026), at(u * 0.5, 0.02), at(u * 0.92, 0), at(u, -deep), at(u * 0.9, -deep), at(u * 0.8, -0.012), at(0, 0.01), at(-u * 0.8, -0.012), at(-u * 0.9, -deep)];
  }), k);
}
function pegs(b, F, from, c = CARBON2) {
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
    const t = 0.12 + 0.76 * i / n, p = from.map((v2, j) => v2 + (to[j] - v2) * t), q = from.map((v2, j) => v2 + (to[j] - v2) * (t + 0.035));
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
      across(b, s * 0.18, s * 0.19, 0.31, -0.05, 0.05, bare(s > 0 ? GOLD2 : CARBON2), 0.046, 12);
    });
    b.box(0.3, 0.3, 0.035, 0, 0.3, 0.4, { c: "#3a3945", ink: "thin" });
    b.bar([[0.02, 0.44, -0.18], [0.12, 0.43, -0.33], [0.15, 0.38, -0.52], [0.14, 0.33, -0.7]], 0.05, shine("#a9afbb"), 9);
    b.bar([[0.12, 0.52, -0.3], [0.145, 0.44, -0.52], [0.14, 0.36, -0.68]], 0.022, shine("#a9afbb"), 6);
    shock(b, [0.06, 0.7, -0.3], [0.08, 0.43, -0.34], 0.034, "#e2b84a");
    both((s) => b.rbox(0.035, 0.17, 0.11, s * 0.165, 0.37, -0.235, 0.015, hull(CARBON2)));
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
    body(b, [[0.16, [[0, 0.78], [0.12, 0.78], [0.14, 0.7], [0.1, 0.58], [0, 0.56]]], [-0.1, [[0, 0.78], [0.12, 0.78], [0.14, 0.7], [0.1, 0.56], [0, 0.54]]], [-0.36, [[0, 0.79], [0.1, 0.79], [0.12, 0.74], [0.07, 0.64], [0, 0.63]]]], hull(CARBON2));
    body(b, [[-0.1, [[0, 0.825], [0.075, 0.822], [0.095, 0.8], [0, 0.78]]], [-0.24, [[0, 0.825], [0.11, 0.818], [0.132, 0.792], [0, 0.765]]], [-0.4, [[0, 0.84], [0.112, 0.832], [0.13, 0.8], [0, 0.775]]], [-0.46, [[0, 0.885], [0.09, 0.875], [0.112, 0.81], [0, 0.8]]]], hull(LEATHER, { top: "#4c3b40" }));
    both((s) => {
      b.loft([[-0.14, 0.78, 0.735, 0.1, 0.03], [-0.38, 0.8, 0.74, 0.125, 0.03], [-0.54, 0.895, 0.81, 0.125, 0.045], [-0.7, 0.945, 0.88, 0.105, 0.04], [-0.83, 0.965, 0.925, 0.07, 0.03]].map(([z, t, l, x, w]) => [[s * x, t, z], [s * (x + 0.012), (t + l) / 2, z], [s * x, l, z], [s * (x - w), l, z], [s * (x - w), t, z]]), red);
      b.bar([[s * 0.07, 0.962, -0.835], [s * 0.08, 0.945, -0.838], [s * 0.045, 0.925, -0.836]], 9e-3, bare(TAIL, { glow: 0.85 }), 5);
    });
    b.loft([[-0.5, 0.895, 0.05], [-0.62, 0.93, 0.08], [-0.76, 0.955, 0.075]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - 0.025, z], [-w, y - 0.025, z]]), hull(LEATHER));
    b.bar([[0, 0.86, -0.72], [0, 0.74, -0.88]], 0.013, hull(BLACK2), 6);
    b.at(0, 0.68, -0.9, Math.PI, () => b.box(0.2, 0.075, 0.01, 0, -0.038, 0, { c: "#f6e7bf", ink: "thin" }), -0.2);
    guard(b, F.rear, 1.2, 2.2, 0.075, 0.018, hull(CARBON2), { n: 6, deep: 0.01 });
  });
  on(PART.BARS, (b) => {
    fork(b, F, 0.098, 0.905, { high: GOLD2, caliper: R });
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
    across(b, 0.1, 0.112, F.rear.r, F.rear.z, 0.115, hull(DARK), 0.115, 20);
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
      b.rbox(0.12, 0.026, 0.28, s * F.peg.x, F.peg.y - 0.034, F.peg.z + 0.03, 0.012, hull(DARK));
      b.bar([[s * 0.13, 0.23, 0.16], [s * 0.22, 0.235, 0.2]], 0.016, hull(BLACK2), 6);
    });
    b.bar([[0, 0.84, 0.55], [0, 0.76, 0.2], [0, 0.66, -0.25]], 0.024, hull(BLACK2), 7);
    pod(b, [[0.42, 0.8, 0.055, 0.735], [0.34, 0.855, 0.12, 0.69], [0.2, 0.885, 0.168, 0.665], [0.04, 0.865, 0.17, 0.65], [-0.1, 0.8, 0.115, 0.65], [-0.2, 0.735, 0.055, 0.665]], paint, 0.6);
    b.at(0, 0.872, 0.16, 0, () => {
      b.lathe([[0.062, 0], [0.062, 0.018], [0.05, 0.024]], 0, 0, 0, chrome, 18);
      b.lathe([[0.05, 0.02], [0, 0.022]], 0, 0, 0, bare("#f6efe0"), 16);
      b.bar([[0, 0.026, 0], [0.03, 0.026, 0.02]], 4e-3, bare(TAIL), 4);
    }, 0.1);
    both((s) => {
      b.bar([[s * 0.128, 0.8, 0.33], [s * 0.172, 0.795, 0.18], [s * 0.16, 0.755, 0]], 7e-3, bare(O), 5);
      b.bar([[s * 0.124, 0.735, 0.32], [s * 0.166, 0.715, 0.18], [s * 0.15, 0.695, 0]], 7e-3, bare(O), 5);
    });
    pod(b, [[-0.12, 0.705, 0.085, 0.62], [-0.24, 0.69, 0.165, 0.59], [-0.36, 0.7, 0.175, 0.59], [-0.45, 0.775, 0.15, 0.61], [-0.5, 0.795, 0.11, 0.66]], hull(LEATHER, { top: "#4c3b40" }));
    pod(b, [[-0.47, 0.765, 0.095, 0.69], [-0.6, 0.785, 0.115, 0.71], [-0.74, 0.755, 0.085, 0.7]], hull(LEATHER, { top: "#4c3b40" }));
    guard(b, F.rear, 0.75, 3, 0.13, 0.035, paint, { deep: 0.1, taper: 0.15 });
    both((s) => b.bar([[s * 0.135, 0.6, -0.45], [s * 0.14, 0.585, -0.72], [s * 0.138, 0.5, -0.9]], 0.015, chrome, 6));
    b.bar([[0, 0.52, -1.045], [0, 0.5, -1.075]], 0.042, hull(TAIL, { glow: 0.5 }), 9);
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
      b.rbox(0.03, 0.13, 0.09, s * 0.165, 0.37, -0.18, 0.014, hull(CARBON2));
    });
    pegs(b, F, [0.165, 0.42, -0.18]);
    b.bar([[-0.08, 0.44, -0.2], [-0.125, 0.4, -0.45], [-0.125, F.rear.r, F.rear.z]], 0.05, hull("#4b4d57"), 10);
    across(b, -0.075, -0.165, F.rear.r, F.rear.z, 0.088, hull("#5c5f69"), 0.075, 16);
    shock(b, [0, 0.74, -0.24], [-0.03, 0.44, -0.36], 0.036, "#e8e2d4");
    b.bar([[-0.06, 0.22, -0.1], [0.12, 0.25, -0.24], [0.185, 0.33, -0.36]], 0.03, hull("#a58d86"), 8);
    b.bar([[0.185, 0.33, -0.36], [0.205, 0.47, -0.8]], 0.056, shine("#a7abb6"), 12);
    b.bar([[0.205, 0.468, -0.79], [0.206, 0.474, -0.812]], 0.034, bare("#121117"), 9);
    pod(b, [[0.44, 0.97, 0.075, 0.8], [0.32, 1.055, 0.165, 0.74], [0.16, 1.08, 0.205, 0.72], [0.02, 1.035, 0.19, 0.7], [-0.1, 0.93, 0.115, 0.72], [-0.16, 0.86, 0.085, 0.75]], white, 0.5);
    b.loft([[0.4, 1.018, 0.05], [0.3, 1.07, 0.075], [0.16, 1.09, 0.08], [0.03, 1.046, 0.07], [-0.08, 0.948, 0.05]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w, y - 0.02, z], [-w, y - 0.02, z]]), hull(DARK));
    both((s) => {
      blade(b, s, [[0.54, 0.93, 0.8, 0.095, 0.02], [0.42, 0.975, 0.7, 0.165, 0.03], [0.28, 0.955, 0.62, 0.205, 0.03], [0.14, 0.9, 0.66, 0.208, 0.015]], shine(B));
      b.bar([[s * 0.135, 0.955, 0.5], [s * 0.212, 0.905, 0.36], [s * 0.238, 0.8, 0.2]], 0.01, bare(R), 5);
      b.rbox(0.03, 0.12, 0.3, s * 0.135, 0.665, -0.16, 0.014, hull(CARBON2));
    });
    body(b, [[1.02, [[0, 0.795], [0.022, 0.792], [0.03, 0.78], [0, 0.772]]], [0.9, [[0, 0.86], [0.06, 0.85], [0.075, 0.825], [0, 0.812]]], [0.74, [[0, 0.905], [0.085, 0.892], [0.105, 0.86], [0, 0.845]]], [0.58, [[0, 0.925], [0.095, 0.912], [0.115, 0.88], [0, 0.865]]]], white);
    pod(b, [[0.7, 1.045, 0.11, 0.895], [0.62, 1.06, 0.15, 0.88], [0.5, 1.05, 0.15, 0.88]], hull(BLACK2));
    b.at(0.052, 0.965, 0.695, 0, () => {
      b.cyl(0.052, 0.05, 0.02, 0, 0, 0, shine(CHROME), 16);
      b.cyl(0.043, 0.043, 0.024, 0, 0, 0, bare(LAMP, { glow: 0.75 }), 16);
    }, Math.PI / 2);
    b.at(-0.058, 0.965, 0.695, 0, () => {
      b.cyl(0.038, 0.037, 0.02, 0, 0, 0, shine(CHROME), 14);
      b.cyl(0.03, 0.03, 0.024, 0, 0, 0, bare(LAMP, { glow: 0.6 }), 14);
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
    b.rbox(0.15, 0.05, 0.04, 0, 0.835, -0.93, 0.012, hull(TAIL, { glow: 0.5 }));
    b.bar([[0, 0.82, -0.8], [0, 0.66, -1.02]], 0.015, hull(BLACK2), 6);
    b.at(0, 0.61, -1.045, Math.PI, () => b.box(0.21, 0.08, 0.01, 0, -0.04, 0, { c: "#f6e7bf", ink: "thin" }), -0.2);
    guard(b, F.rear, 1.1, 2.6, 0.085, 0.035, hull(CARBON2), { deep: 0.02 });
  });
  on(PART.BARS, (b) => {
    fork(b, F, 0.108, 0.97, { high: GOLD2, caliper: DARK, at: 0.62 });
    guard(b, F.front, 0.45, 2.45, 0.08, 0.055, white, { deep: 0.035, taper: 0.4 });
    bars(b, F, [[0.05, 1, forkAt(F, 1)], [0.1, 1.1, 0.42], [0.24, 1.15, 0.3]], { c: DARK, mirror: BLACK2, guard: BLACK2, lift: 0.15 });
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
    across(b, 0.08, 0.083, F.rear.r, F.rear.z, 0.085, bare(DARK), 0.085, 16);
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
    b.bar([[0.075, 0.47, -0.2], [0.075, F.rear.r + 0.115, F.rear.z]], 7e-3, bare(GOLD2), 4);
    b.bar([[0.075, 0.36, -0.2], [0.075, F.rear.r - 0.115, F.rear.z]], 7e-3, bare(GOLD2), 4);
    b.bar([[0, 0.6, 0.15], [-0.05, 0.54, 0.27], [-0.12, 0.48, 0.2], [-0.135, 0.55, -0.02], [-0.13, 0.66, -0.2], [-0.125, 0.7, -0.34]], 0.022, hull("#b9a08f"), 8);
    b.bar([[-0.125, 0.69, -0.33], [-0.13, 0.8, -0.74]], 0.05, shine("#b4b9c4"), 12);
    b.bar([[-0.13, 0.795, -0.73], [-0.1305, 0.803, -0.762]], 0.043, hull(BLACK2), 10);
    both((s) => {
      b.loft([[0.5, 0.96, 0.8, 0.115], [0.4, 0.985, 0.69, 0.165], [0.26, 0.985, 0.64, 0.185], [0.1, 0.955, 0.69, 0.15], [-0.06, 0.915, 0.76, 0.11]].map(([z, t, l, x]) => [[s * x * 0.88, t, z], [s * x, (t * 2 + l) / 3, z], [s * x * 0.95, l, z], [s * (x * 0.95 - 0.02), l, z], [s * (x - 0.03), (t * 2 + l) / 3, z], [s * (x * 0.88 - 0.02), t, z]]), orange);
      b.bar([[s * 0.176, 0.9, 0.4], [s * 0.196, 0.86, 0.26], [s * 0.16, 0.855, 0.1]], 0.011, bare(W), 5);
      b.bar([[s * 0.175, 0.74, 0.38], [s * 0.19, 0.7, 0.27]], 0.012, bare(DARK), 5);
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
      b.extrude([[-0.052, -0.07], [-0.01, -0.07], [-0.01, 0.08], [-0.03, 0.08], [-0.052, 0.055]], 6e-3, 0, 0, 0.016, bare(DARK));
      b.extrude([[0.012, -0.07], [0.055, -0.07], [0.055, 0.08], [0.012, 0.08]], 6e-3, 0, 0, 0.016, bare(DARK));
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
    across(b, 0.085, 0.095, F.rear.r, F.rear.z, 0.098, hull(DARK), 0.098, 20);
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
    b.bar([[0, 0.8, -0.79], [0, 0.795, -0.845]], 0.036, hull(TAIL, { glow: 0.5 }), 9);
    guard(b, F.rear, 1.05, 2.75, 0.085, 0.03, hull(BLACK2), { deep: 0.03 });
    b.at(0, 0.66, -0.965, Math.PI, () => b.box(0.19, 0.085, 0.01, 0, -0.042, 0, { c: "#f6e7bf", ink: "thin" }), -0.25);
    both((s) => blinker(b, s * 0.13, 0.745, -0.83, s * 0.04));
  });
  on(PART.BARS, (b) => {
    const Z = (y) => forkAt(F, y);
    fork(b, F, 0.1, 0.9, { high: GOLD2, caliper: DARK, at: 0.56, flip: false });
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
    const S = [[0.985, Z(0.985) + 0.01, 0.06, 0.02], [0.935, Z(0.935) + 0.018, 0.14, 0.03], [0.8, Z(0.8) + 0.03, 0.205, 0.05], [0.62, Z(0.62) + 0.02, 0.232, 0.06], [0.45, Z(0.45) - 0.035, 0.222, 0.055], [0.33, 0.425, 0.2, 0.03]];
    b.loft(S.map(([y, z, w, d]) => [[-w, y, z - d], [-w * 0.6, y, z - d * 0.25], [0, y, z], [w * 0.6, y, z - d * 0.25], [w, y, z - d], [w * 0.6, y, z - d * 0.25 - 0.022], [0, y, z - 0.022], [-w * 0.6, y, z - d * 0.25 - 0.022]]), cream);
    both((s) => b.bar(S.map(([y, z, w, d]) => [s * w, y, z - d]), 9e-3, chrome, 6));
    b.loft([[0.44, 0.335, 0.195], [0.34, 0.285, 0.205], [0.1, 0.268, 0.205], [-0.06, 0.285, 0.19]].map(([z, y, w]) => [[-w, y, z], [-w * 0.5, y + 0.01, z], [w * 0.5, y + 0.01, z], [w, y, z], [w * 0.9, y - 0.05, z], [-w * 0.9, y - 0.05, z]]), cream);
    for (const x of [-0.13, -0.075, 0.075, 0.13]) b.bar([[x, 0.325, 0.38], [x, 0.3, 0.28], [x, 0.288, 0.1], [x, 0.3, -0.02]], 9e-3, bare(DARK), 5);
    b.bar([[0, 0.345, 0.4], [0, 0.31, 0.1], [0, 0.33, -0.05]], 0.024, cream, 7);
    b.loft([[0.93, 0.015, 0.025], [0.8, 0.034, 0.04], [0.62, 0.034, 0.044], [0.48, 0.022, 0.025]].map(([y, d, w]) => [[-w, y, Z(y) + 0.02], [-w * 0.5, y, Z(y) + 0.025 + d], [w * 0.5, y, Z(y) + 0.025 + d], [w, y, Z(y) + 0.02]]), cream);
    for (const y of [0.62, 0.645, 0.67]) b.box(0.05, 8e-3, 0.012, 0, y, Z(y) + 0.062, bare(DARK));
    b.box(0.1, 0.022, 0.01, 0, 0.72, Z(0.72) + 0.066, { c: CHROME, ink: "thin" });
    b.rbox(0.24, 0.15, 0.09, 0, 0.66, Z(0.66) - 0.075, 0.03, cream);
    pod(b, [[-0.01, 0.5, 0.06, 0.28], [-0.06, 0.665, 0.125, 0.27], [-0.2, 0.715, 0.155, 0.3], [-0.44, 0.72, 0.16, 0.36], [-0.66, 0.69, 0.135, 0.42], [-0.8, 0.62, 0.085, 0.47], [-0.855, 0.56, 0.045, 0.5]], cream, 0.5);
    both((s) => {
      b.ball(0.09, 0.15, 0.285, s * 0.15, 0.455, -0.45, shine(C), 0, 13);
      b.bar([[s * 0.205, 0.555, -0.26], [s * 0.232, 0.505, -0.45], [s * 0.205, 0.475, -0.66]], 8e-3, chrome, 5);
      if (s < 0) for (let i = 0; i < 4; i++) b.bar([[-0.236, 0.455 - i * 0.026, -0.4 - i * 0.01], [-0.236, 0.45 - i * 0.026, -0.51 + i * 0.01]], 6e-3, bare(DARK), 4);
    });
    pod(b, [[0.02, 0.745, 0.07, 0.685], [-0.12, 0.775, 0.13, 0.69], [-0.28, 0.775, 0.145, 0.7], [-0.4, 0.795, 0.14, 0.71], [-0.56, 0.8, 0.13, 0.715], [-0.72, 0.765, 0.085, 0.7]], hull("#8a4b34", { top: "#a55d42" }), 0.5);
    both((s) => b.bar([[s * 0.07, 0.7, 0.01], [s * 0.142, 0.715, -0.14], [s * 0.148, 0.722, -0.4], [s * 0.1, 0.715, -0.7]], 6e-3, bare(W2), 5));
    both((s) => b.bar([[s * 0.1, 0.735, -0.7], [s * 0.1, 0.8, -0.8], [s * 0.1, 0.805, -0.98]], 0.01, chrome, 6));
    for (const z of [-0.82, -0.9, -0.98]) b.bar([[-0.1, 0.803, z], [0.1, 0.803, z]], 8e-3, chrome, 5);
    b.rbox(0.085, 0.07, 0.035, 0, 0.585, -0.855, 0.015, hull(TAIL, { glow: 0.5 }));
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
    const peak = 0.15 * S.loud * near, rise = S.air ? 0.07 : 0.012;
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
var BIKE_LIST = BIKES.map(({ id, name, line, tune, voice, frame }) => ({ id, name, line, tune, voice, frame }));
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
