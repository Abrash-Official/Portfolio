/* =====================================================================
   GHIBLI SHARK: no model or image downloads. Every shape is built in
   code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/sharkBody.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy shark.js next to your code):
     import { createShark, SharkPod } from './shark.js';
     const shark = createShark({ tone: 0 });     0 blue, 1 slate, 2 sand
     scene.add(shark.group);                     a normal THREE.Group: move, turn, scale it
     shark.pose.speed = 1.5;                     metres a second, drives the tail
     shark.pose.turn = .2; shark.pose.pitch = 0; radians
     shark.update(dt);                           once a frame
     shark.uniforms.uKey.value                   direction to the sun
     shark.uniforms.uSea.value = 0;              height of your water: tints what is below it
     shark.dispose();
   It faces +z and is about 3.3 metres long. With water, draw the water
   first (water.renderOrder = -1, water.material.depthWrite = false).
   MANY SHARKS IN TWO DRAW CALLS:
     const pod = new SharkPod(20, shark.uniforms); scene.add(pod.group);
     pod.poses[3].x = 5; pod.poses[3].stroke += dt * 4; pod.sync();
   AS A PICTURE ON A PAGE: <iframe src="shark.html?embed"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/sharkModel.ts
import * as THREE4 from "three";

// src/world/sharkBody.ts
import * as THREE2 from "three";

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
  /** Everything drawn in here, its ink too, belongs to trophy number `n`. */
  asTrophy(n, fn) {
    this.trophy = n;
    fn();
    this.trophy = 0;
  }
  trophy = 0;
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
        const q = p.map((e2, i) => Math.max(-(H[i] - r), Math.min(H[i] - r, e2))), dn = p.map((e2, i) => e2 - q[i]), l = Math.hypot(dn[0], dn[1], dn[2]) || 1, nn = dn.map((e2) => e2 / l);
        const bulge = puff * (1 - (p[a] / H[a]) ** 2) * (1 - (p[b] / H[b]) ** 2), o = q.map((e2, i) => e2 + nn[i] * r);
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
      f = f.map((e2) => e2 / l);
      const m = [0, 1, 2].map((a) => q.reduce((s, p) => s + p[a], 0) / q.length);
      if (out(m, f) < 0) {
        f = f.map((e2) => -e2);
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
      const e2 = (i + 1) % n, c = [0, 1, 2].map((a) => (mid[j][a] + mid[j + 1][a]) / 2);
      face([[j, i], [j, e2], [j + 1, e2], [j + 1, i]], (m, f) => dot(sub(m, c), f));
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
      for (const [e2, zz] of [[p, z1], [q, z1], [p, z0], [q, z0]]) this.vert(this.fill, x + e2[0], y + e2[1], zz, nx, ny, 0, S, k);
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
      const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], [a, d, e2, f] = q.map(([u, v2]) => P[v2][u]), U = [d[0] - e2[0], d[1] - e2[1], d[2] - e2[2]], V = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], n = N[j][i], m = N[j + 1][i + 1], out = (U[1] * V[2] - U[2] * V[1]) * (n[0] + m[0]) + (U[2] * V[0] - U[0] * V[2]) * (n[1] + m[1]) + (U[0] * V[1] - U[1] * V[0]) * (n[2] + m[2]) > 0;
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

// src/world/sharkBody.ts
var RIBS = [[1.52, 0.035, 0.022, 0.024], [1.46, 0.03, 0.075, 0.085], [1.33, 0.02, 0.145, 0.16], [1.1, 0.01, 0.222, 0.228], [0.8, 0, 0.295, 0.282], [0.42, 0, 0.35, 0.318], [0.02, 0, 0.358, 0.312], [-0.4, 0.012, 0.3, 0.246], [-0.78, 0.03, 0.212, 0.162], [-1.08, 0.046, 0.128, 0.092], [-1.32, 0.06, 0.078, 0.052]];
function rib(z) {
  let i = 0;
  while (i < RIBS.length - 2 && z < RIBS[i + 1][0]) i++;
  const a = RIBS[i], b = RIBS[i + 1], t = Math.max(0, Math.min(1, (a[0] - z) / (a[0] - b[0]))), m = (k) => a[k] + (b[k] - a[k]) * t;
  return [m(1), m(2), m(3)];
}
var skin = (y, z) => {
  const [c, h, w] = rib(z), q = (y - c) / (y < c ? h * 0.86 : h);
  return w * Math.sqrt(Math.max(0, 1 - q * q));
};
var DARK = "#27323f";
function buildShark() {
  const b = new MeshBatch(() => [0, 0, 0, 0]), hide = { c: "#6b8fa8", fx: FX.LEAF, ink: "hull" }, fin = { c: "#587c96", ink: "hull" }, none = "none";
  b.loft(RIBS.map(([z, y, h, w]) => Array.from({ length: 18 }, (_, i) => {
    const a = i / 18 * Math.PI * 2, s = Math.sin(a);
    return [Math.cos(a) * w, y + s * h * (s < 0 ? 0.86 : 1), z];
  })), hide);
  const blade = (rows, flat, k = fin) => b.loft(rows.map(([x, y, front, long, thick]) => Array.from({ length: 10 }, (_, i) => {
    const a = i / 10 * Math.PI * 2, u = (1 - Math.cos(a)) / 2, t = Math.sin(a) * thick * (1.25 - 0.75 * u);
    return flat ? [x, y + t, front - u * long] : [x + t, y, front - u * long];
  })), k);
  blade([[0, 0.27, 0.4, 0.74, 0.05], [0, 0.46, 0.2, 0.56, 0.038], [0, 0.63, 0, 0.38, 0.026], [0, 0.76, -0.18, 0.22, 0.015], [0, 0.82, -0.3, 0.09, 6e-3]], false);
  blade([[0, 0.19, -0.7, 0.24, 0.022], [0, 0.29, -0.8, 0.17, 0.013], [0, 0.345, -0.89, 0.07, 5e-3]], false);
  blade([[0, 0.06, -1.16, 0.3, 0.036], [0, 0.24, -1.33, 0.27, 0.028], [0, 0.44, -1.52, 0.21, 0.019], [0, 0.62, -1.71, 0.13, 0.01], [0, 0.7, -1.81, 0.05, 4e-3]], false);
  blade([[0, 0.08, -1.18, 0.28, 0.034], [0, -0.08, -1.33, 0.23, 0.024], [0, -0.25, -1.49, 0.14, 0.012], [0, -0.33, -1.58, 0.05, 4e-3]], false);
  for (const s of [-1, 1]) {
    blade([[s * 0.2, -0.13, 0.66, 0.5, 0.04], [s * 0.42, -0.2, 0.5, 0.42, 0.03], [s * 0.64, -0.28, 0.27, 0.3, 0.019], [s * 0.8, -0.35, 0.06, 0.17, 0.01], [s * 0.86, -0.375, -0.05, 0.06, 4e-3]], true);
    blade([[s * 0.11, -0.15, -0.52, 0.22, 0.02], [s * 0.24, -0.225, -0.63, 0.15, 0.011], [s * 0.3, -0.255, -0.71, 0.05, 4e-3]], true);
    const ez = 1.13, ey = 0.085, ex = s * (skin(ey, ez) - 0.012);
    b.ball(0.03, 0.062, 0.062, ex, ey, ez, { c: "#fdfaf0", ink: "hull" }, 0, 9);
    b.ball(0.022, 0.043, 0.043, ex + s * 0.017, ey - 2e-3, ez + 0.01, { c: "#1a1620", ink: none }, 0, 8);
    b.ball(0.01, 0.014, 0.014, ex + s * 0.035, ey + 0.018, ez + 0.024, { c: "#ffffff", ink: none }, 0, 5);
    b.bar([[ex - s * 6e-3, ey + 0.062, ez - 0.075], [ex + s * 0.018, ey + 0.072, ez], [ex - s * 2e-3, ey + 0.05, ez + 0.078]], 0.012, { c: DARK, ink: none }, 5, 6);
    for (let i = 0; i < 4; i++) {
      const z = 0.74 - i * 0.085;
      b.bar([0.13, 0.05, -0.04, -0.13].map((y, j) => [s * (skin(y, z) + 2e-3), y, z - Math.abs(j - 1.5) * 0.012]), 85e-4, { c: DARK, ink: none }, 5, 6);
    }
  }
  const jaw = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 7 - 1, z = 1.05 + 0.335 * (1 - Math.pow(Math.abs(u), 2.4)), y = -0.055 + 0.045 * u * u;
    jaw.push([Math.sign(u) * (i === 7 ? 0 : skin(y, z) + 3e-3), y, z + (i === 7 ? 0.025 : 0)]);
  }
  b.bar(jaw, 0.0115, { c: DARK, ink: none }, 5, 28);
  for (let i = 2; i <= 12; i++) {
    const [x, y, z] = jaw[i], l = Math.hypot(x, z - 0.95) || 1;
    b.at(x + x / l * 6e-3, y - 4e-3, z + (z - 0.95) / l * 6e-3, 0, () => b.cyl(0.017, 0, 0.042, 0, 0, 0, { c: "#fffdf4", ink: none }, 4), Math.PI);
  }
  return b;
}
var RIG = (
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
  `attribute vec4 aCol; ${RIG} varying vec3 vN,vW,vO,vC; varying float vSkin,vTone;
  void main(){ vec3 p=position,n=normal; swim(p,n); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*n; vO=position; vC=aCol.rgb; vSkin=aMeta.y; vTone=iSwim.y; gl_Position=projectionMatrix*viewMatrix*w; }`
);
var HULL = (
  /* glsl */
  `${RIG.replace("aMeta.y>.5&&", "").replace("vec4 aMeta,", "vec4 ")} uniform float uUnitPx,uInkPx; varying vec3 vW;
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
var SharkPod = class {
  group = new THREE2.Group();
  poses;
  at;
  turn;
  swim;
  own = [];
  constructor(n, light, order = 0) {
    this.poses = Array.from({ length: n }, (_, i) => ({ x: 0, y: 0, z: 0, size: 1, yaw: 0, pitch: 0, roll: 0, bend: 0, stroke: i * 2.1, tone: i % 3 }));
    const list = () => new THREE2.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE2.DynamicDrawUsage);
    this.at = list();
    this.turn = list();
    this.swim = list();
    const b = buildShark();
    for (const [part, vertexShader, fragmentShader, side] of [[b.fill, VERT, FRAG, THREE2.DoubleSide], [b.hull, HULL, INK, THREE2.BackSide]]) {
      const g = MeshBatch.geometry(part), q = new THREE2.InstancedBufferGeometry();
      q.setIndex(g.index);
      for (const k of ["position", "normal", "aCol", "aMeta"]) if (g.attributes[k]) q.setAttribute(k, g.attributes[k]);
      q.setAttribute("iAt", this.at);
      q.setAttribute("iTurn", this.turn);
      q.setAttribute("iSwim", this.swim);
      q.instanceCount = n;
      const m = new THREE2.ShaderMaterial({ uniforms: light, vertexShader, fragmentShader, side, transparent: true, depthWrite: true }), x = new THREE2.Mesh(q, m);
      x.frustumCulled = false;
      x.renderOrder = order;
      this.own.push(q, m);
      this.group.add(x);
    }
    this.sync();
  }
  sync() {
    this.poses.forEach((p, i) => {
      this.at.setXYZW(i, p.x, p.y, p.z, p.size);
      this.turn.setXYZW(i, p.yaw, p.pitch, p.roll, p.bend);
      this.swim.setXYZW(i, p.stroke, p.tone, p.gape ?? 0, 0);
    });
    this.at.needsUpdate = this.turn.needsUpdate = this.swim.needsUpdate = true;
  }
  dispose() {
    this.own.forEach((o) => o.dispose());
    this.group.removeFromParent();
  }
};

// src/world/attack.ts
import * as THREE3 from "three";
var CATCH = 1.09;
var smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
var mix = (a, b, t) => a + (b - a) * t;
var RISE = 7.7;
var PULL = 10;
var e = new THREE3.Euler();
var v = new THREE3.Vector3();
var JAWS = new THREE3.Vector3(0, -0.13, 1.16);
var ACROSS = new THREE3.Quaternion().setFromRotationMatrix(new THREE3.Matrix4().makeBasis(new THREE3.Vector3(0, 0, 1), new THREE3.Vector3(1, 0, 0), new THREE3.Vector3(0, 1, 0)));
function attack(t, x, z, yaw, sea, from, p) {
  const near = smooth(0, 0.62, t), up = smooth(0.45, 0.8, t), s = Math.sin(yaw), c = Math.cos(yaw), long = JAWS.z * p.size, hips = sea - 0.5, low = hips - long, u = t - CATCH, go = Math.max(0, u);
  p.yaw = up > 0 ? yaw : from.yaw;
  p.pitch = up > 0 ? mix(-1.5, 1.05, smooth(0.3, 1.42, u)) : 0.55 * smooth(0, 0.4, t);
  p.gape = mix(smooth(0.62, 1.02, t), 0.52, smooth(CATCH - 0.03, CATCH + 0.05, t));
  const shake = smooth(0, 0.12, u) * (1 - smooth(1, 1.5, u));
  p.roll = shake * 0.34 * Math.sin(t * 17);
  p.bend = shake * 0.22 * Math.cos(t * 17) + 0.15 * smooth(0.5, 1.2, u);
  p.stroke += 0.02;
  p.y = up > 0 ? low + (u < 0 ? RISE * u : RISE * u - PULL / 2 * u * u) : mix(from.y, sea - 3.4, smooth(0, 0.45, t));
  const cp = Math.cos(p.pitch) * long;
  p.x = mix(from.x, x, near) + s * (go * 1.5 - (up > 0 ? cp * 0.06 : 0));
  p.z = mix(from.z, z, near) + c * (go * 1.5 - (up > 0 ? cp * 0.06 : 0));
}
function held(p, out) {
  out.q.setFromEuler(e.set(p.pitch, p.yaw, p.roll, "YXZ"));
  v.copy(JAWS).multiplyScalar(p.size).applyQuaternion(out.q);
  out.x = p.x + v.x;
  out.y = p.y + v.y;
  out.z = p.z + v.z;
  out.q.multiply(ACROSS);
  return out;
}

// src/reference/sharkModel.ts
var SharkModel = class {
  group = new THREE4.Group();
  pose;
  uniforms;
  pod;
  constructor(o = {}) {
    this.pose = { speed: 1.5, turn: 0, pitch: 0, roll: 0, tone: o.tone ?? 0, gape: 0 };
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
    };
    this.pod = new SharkPod(1, U);
    this.group.add(this.pod.group);
    const size = new THREE4.Vector2();
    this.pod.group.traverse((m) => {
      m.onBeforeRender = (r, _s, camera) => {
        const t = r.getRenderTarget(), h = t ? t.height : r.getDrawingBufferSize(size).y;
        U.uUnitPx.value = 2 / (camera.projectionMatrix.elements[5] * h);
      };
    });
    this.update(0);
  }
  /** Call once a frame, after changing `pose`. */
  update(dt) {
    const p = this.pose, q = this.pod.poses[0];
    q.stroke = (q.stroke + dt * (2.1 + p.speed * 1.5)) % (Math.PI * 200);
    q.bend = -p.turn;
    q.pitch = p.pitch;
    q.roll = p.roll;
    q.tone = p.tone;
    q.gape = p.gape;
    q.x = q.y = q.z = q.yaw = 0;
    this.pod.sync();
  }
  /** Instead of `update`: `t` seconds into its attack on somebody at (x, z), 3.5 seconds long. It sinks, comes up from below with its mouth open, leaps towards `yaw` and crashes back. `group` stays at the origin. Returns where it holds its prey, or null before it has caught it. */
  attack(t, x, z, yaw = Math.PI / 2, sea = 0) {
    const q = this.pod.poses[0];
    attack(t, x, z, yaw, sea, { x: x - Math.sin(yaw) * 1.6, y: sea - 0.42, z: z - Math.cos(yaw) * 1.6, yaw }, q);
    this.pod.sync();
    return t < CATCH ? null : held(q, this.prey);
  }
  prey = { x: 0, y: 0, z: 0, q: new THREE4.Quaternion() };
  dispose() {
    this.pod.dispose();
    this.group.removeFromParent();
  }
};
var createShark = (o) => new SharkModel(o);
export {
  SharkModel,
  SharkPod,
  createShark
};
