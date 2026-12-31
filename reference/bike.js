/* =====================================================================
   GHIBLI SUPERBIKE: no model, image or sound downloads. Every shape and
   the engine sound are built in code. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/world/superbike.ts) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy bike.js next to your code):
     import { createBike, SuperbikeEngine, SADDLE, GRIP, PEG } from './bike.js';
     const bike = createBike({ paint:'#343642', accent:'#74cc3e', name:'ABRASH', plate:'ABR 130' });
     scene.add(bike.group);                      a normal THREE.Group: move, turn, scale it
     bike.pose.speed = 12;                       metres a second, turns the wheels
     bike.pose.steer = .1; bike.pose.lean = -.2; radians
     bike.pose.stand = 0;                        side stand: 1 out, 0 folded
     bike.update(dt);                            once a frame
     bike.uniforms.uKey.value                    direction to the sun
     bike.dispose();
   SEAT A RIDER: SADDLE, GRIP, PEG and PILLION are places on the bike in
   metres (faces +z, stands on y = 0); gripAt(side, steer, vector) gives a grip
   with the bars turned.
   ENGINE (start it from a click):
     const engine = new SuperbikeEngine(audioContext, audioContext.destination);
     engine.update(rpm, load, wind);             once a frame, each 0 to 1
     engine.update(rpm, load, wind, near, 'sand');  how close it sounds, and the ground:
                                                 'road', 'grass', 'sand' or 'water'
     engine.shift();  engine.stop();
   AS A PICTURE ON A PAGE: <iframe src="bike.html?embed"> is transparent, with no buttons.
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
  const hull = (c, o = {}) => ({ c, ink: "hull", ...o }), bare = (c, o = {}) => ({ c, ink: "none", ...o });
  const paint = hull(colours.paint, { fx: FX.GLOSS }), silver = hull("#8d94a3", { fx: FX.GLOSS }), blk = hull(BLACK), carbon = hull(CARBON), green = hull(GREEN), steel = hull(STEEL, { top: "#878d9c" });
  const body = (b, rows, k, cap) => b.loft(rows.map(({ z, p }) => [...p.map((q) => [q[0], q[1], z + (q[2] ?? 0)]), ...p.slice(1, -1).reverse().map((q) => [-q[0], q[1], z + (q[2] ?? 0)])]), k, cap);
  const blade = (b, s, rows, k, thick = 0.022) => b.loft(rows.map(([z, top, bot, x, out]) => [[s * x, top, z], [s * (x + out), top + (bot - top) * 0.38, z], [s * (x + out * 0.7), top + (bot - top) * 0.75, z], [s * (x - 0.012), bot, z], [s * (x - thick - 0.012), bot, z], [s * (x - thick), top, z]]), k);
  const wheel = (b, { z, r }, half) => b.at(0, r, z, 0, () => {
    const ring = (rad, x, w, k, seg = 5) => b.bar(Array.from({ length: 23 }, (_, i) => {
      const a = i / 22 * Math.PI * 2;
      return [x, Math.sin(a) * rad, Math.cos(a) * rad];
    }), w, k, seg, 28), rim = r - 0.095;
    b.at(0, 0, 0, 0, () => {
      b.lathe([[rim, -half * 0.86], [rim + 0.035, -half], [r - 0.03, -half * 0.94], [r - 8e-3, -half * 0.55], [r, 0], [r - 8e-3, half * 0.55], [r - 0.03, half * 0.94], [rim + 0.035, half], [rim, half * 0.86]], 0, 0, 0, blk, 28);
      b.lathe([[rim, half * 0.86], [rim - 0.012, 0], [rim, -half * 0.86]], 0, 0, 0, bare("#3b3a45"), 28);
    }, 0, -Math.PI / 2);
    for (const s of [-1, 1]) ring(rim + 4e-3, s * half * 0.86, 85e-4, bare(GREEN));
    b.at(-half * 0.8, 0, 0, 0, () => b.cyl(0.045, 0.045, half * 1.6, 0, 0, 0, steel, 12), 0, -Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      for (const d of [-0.17, 0.17]) b.bar([[0, Math.sin(a) * 0.035, Math.cos(a) * 0.035], [0, Math.sin(a + d) * (rim + 6e-3), Math.cos(a + d) * (rim + 6e-3)]], 0.0135, hull("#4a4954"), 5);
    }
  });
  const disc = (b, z, y, x, r) => {
    b.at(x - 4e-3, y, z, 0, () => {
      b.cyl(r, r, 8e-3, 0, 0, 0, hull("#aeb3bd"), 24);
      b.cyl(r * 0.58, r * 0.58, 0.012, 0, -2e-3, 0, bare(CARBON), 16);
    }, 0, -Math.PI / 2);
    b.at(x + 4e-3, y, z, 0, () => b.cyl(r * 0.58, r * 0.58, 4e-3, 0, 0, 0, bare(CARBON), 16), 0, Math.PI / 2);
  };
  on(PART.FRONT, (b) => {
    wheel(b, WHEELS.front, 0.058);
    for (const s of [-1, 1]) disc(b, WHEELS.front.z, WHEELS.front.r, s * 0.064, 0.138);
  });
  on(PART.REAR, (b) => {
    wheel(b, WHEELS.rear, 0.094);
    b.at(0.088, WHEELS.rear.r, WHEELS.rear.z, 0, () => b.cyl(0.088, 0.088, 0.01, 0, 0, 0, hull(GOLD), 18), 0, -Math.PI / 2);
    disc(b, WHEELS.rear.z, WHEELS.rear.r, -0.06, 0.1);
  });
  on(PART.BODY, (b) => {
    b.rbox(0.29, 0.2, 0.4, 0, 0.225, 0, 0.045, steel);
    b.at(0, 0.37, 0.13, 0, () => {
      b.rbox(0.31, 0.2, 0.2, 0, 0, 0, 0.03, hull("#4b4a57"));
      for (let i = 0; i < 4; i++) b.box(0.325, 0.012, 0.205, 0, 0.03 + i * 0.042, 0, bare("#7d8392"));
      b.rbox(0.33, 0.07, 0.22, 0, 0.19, 0, 0.03, steel);
    }, 0.3);
    b.box(0.3, 0.3, 0.035, 0, 0.3, 0.395, { c: "#3a3945", ink: "thin" });
    for (let i = 0; i < 7; i++) b.box(0.27, 0.012, 0.01, 0, 0.325 + i * 0.038, 0.415, bare("#6d7280"));
    for (const s of [-1, 1]) {
      b.at(s * 0.145, 0.32, -0.06, 0, () => {
        b.cyl(0.088, 0.08, 0.03, 0, 0, 0, hull("#8b91a0"), 16);
        b.cyl(0.05, 0.046, 0.04, 0, 0, 0, hull(s > 0 ? GOLD : CARBON), 12);
      }, 0, -s * Math.PI / 2);
      b.bar([[s * 0.05, 0.31, 0.12], [s * 0.148, 0.31, 0.14]], 0.045, hull("#7a808f"), 10);
    }
    b.at(0.112, 0.545, -0.085, 0, () => {
      b.lathe([[0.03, 0], [0.082, 6e-3], [0.09, 0.03], [0.078, 0.052], [0.045, 0.06], [0.03, 0.06]], 0, 0, 0, hull("#d5d9e0"), 18);
      b.cyl(0.03, 0.03, 0.066, 0, 0, 0, bare(BLACK), 12);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283;
        b.bar([[0, 0.067, 0], [Math.sin(a) * 0.027, 0.067, Math.cos(a) * 0.027]], 4e-3, bare("#e9edf2"), 4);
      }
    }, 0, -Math.PI / 2);
    b.bar([[0.16, 0.6, -0.06], [0.17, 0.655, 0.08], [0.13, 0.68, 0.24]], 0.026, hull("#aab0bc"), 8);
    for (const s of [-1, 1]) {
      const N = { head: [s * 0.07, 0.835, 0.345], neck: [s * 0.075, 0.69, 0.4], a: [s * 0.182, 0.775, 0.15], b: [s * 0.19, 0.6, 0.165], c: [s * 0.196, 0.69, -0.03], d: [s * 0.194, 0.5, -0.03], pivot: [s * 0.165, 0.44, -0.215], seat: [s * 0.12, 0.76, -0.2] };
      for (const [p, q] of [["head", "a"], ["a", "c"], ["c", "seat"], ["neck", "b"], ["b", "d"], ["d", "pivot"], ["head", "neck"], ["a", "b"], ["b", "c"], ["c", "d"], ["c", "pivot"], ["neck", "a"]]) b.bar([N[p], N[q]], 0.0165, green, 7);
      b.rbox(0.035, 0.16, 0.11, s * 0.165, 0.365, -0.225, 0.015, carbon);
      b.bar([[s * 0.16, PEG.y - 5e-3, PEG.z + 0.02], [s * (PEG.x + 0.06), PEG.y - 0.018, PEG.z]], 0.013, blk, 6);
      b.at(s * 0.172, PEG.y - 0.02, PEG.z - 0.01, 0, () => b.box(8e-3, 0.13, 0.1, 0, 0, 0, { c: "#8b91a0", ink: "thin" }));
      b.bar([[s * 0.185, PEG.y - 0.03, PEG.z + 0.02], [s * 0.19, PEG.y - 0.035, PEG.z + 0.16], [s * 0.215, PEG.y - 0.035, PEG.z + 0.165]], 8e-3, bare("#aeb3bd"), 5);
    }
    b.bar([[0.02, 0.45, -0.2], [0.115, 0.44, -0.33], [0.142, 0.385, -0.52], [0.135, 0.335, -0.695]], 0.046, silver, 9);
    b.bar([[0.115, 0.5, -0.3], [0.14, 0.43, -0.52], [0.138, 0.36, -0.66]], 0.02, silver, 6);
    b.at(0.1, 0.32, -0.7, 0, () => b.cyl(0.058, 0.05, 0.07, 0, 0, 0, hull("#8b91a0"), 14), 0, -Math.PI / 2);
    b.bar([[0.105, 0.395, -0.24], [0.108, 0.408, -0.7]], 8e-3, bare(GOLD), 4);
    b.bar([[0.105, 0.29, -0.24], [0.108, 0.236, -0.7]], 8e-3, bare(GOLD), 4);
    b.bar([[-0.02, 0.45, -0.24], [-0.01, 0.72, -0.3]], 0.034, green, 9);
    body(b, [{ z: 0.2, p: [[0, 0.8], [0.1, 0.8], [0.135, 0.74], [0.12, 0.6], [0, 0.58]] }, { z: -0.05, p: [[0, 0.8], [0.12, 0.8], [0.145, 0.73], [0.13, 0.6], [0, 0.58]] }, { z: -0.24, p: [[0, 0.79], [0.11, 0.79], [0.142, 0.73], [0.11, 0.55], [0, 0.53]] }, { z: -0.4, p: [[0, 0.79], [0.1, 0.79], [0.13, 0.74], [0.07, 0.64], [0, 0.63]] }], carbon);
    for (const s of [-1, 1]) blade(b, s, [[-0.12, 0.77, 0.56, 0.148, 0.014], [-0.25, 0.768, 0.58, 0.146, 0.016], [-0.4, 0.776, 0.68, 0.14, 0.01]], paint);
    for (let i = 0; i < 4; i++) {
      const x = -0.108 + i * 0.072;
      b.bar([[x, 0.5, 0.235], [x * 0.95, 0.43, 0.335], [x * 0.8, 0.27, 0.325], [x * 0.55 - 0.02, 0.185, 0.16], [-0.05, 0.175, -0.04]], 0.021, hull(i % 2 ? "#c2a184" : "#b08f78"), 7);
    }
    b.bar([[-0.05, 0.175, -0.05], [-0.1, 0.185, -0.18], [-0.185, 0.27, -0.28]], 0.04, hull("#a58d86"), 9);
    const pipe = (a, z, r, k) => {
      const f = (t) => [-0.185 - 0.055 * t, 0.265 + 0.235 * t, -0.275 - 0.435 * t];
      b.bar([f(a), f(z)], r, k, 14);
    };
    pipe(0, 0.2, 0.047, hull("#8c84a8"));
    pipe(0.2, 0.32, 0.056, hull("#c39a6a"));
    pipe(0.3, 0.88, 0.064, hull(TITAN, { fx: FX.GLOSS }));
    pipe(0.86, 1, 0.055, blk);
    pipe(0.985, 1.012, 0.036, bare("#121117"));
    pipe(0.56, 0.6, 0.0665, bare(GREEN));
    const nose = (z, top, w, bot, dz = 0) => ({ z, p: [[0, top, dz], [w * 0.52, top - 0.018, dz * 0.6], [w * 0.96, top - (top - bot) * 0.38], [w, top - (top - bot) * 0.55, -dz * 0.3], [w * 0.55, bot, -dz * 0.4], [0, bot, 0]] });
    body(b, [nose(0.985, 0.79, 0.03, 0.745), nose(0.925, 0.842, 0.098, 0.708, 0.01), nose(0.8, 0.918, 0.16, 0.668, 0.01), nose(0.64, 0.978, 0.205, 0.64), nose(0.5, 1.008, 0.226, 0.64), nose(0.405, 1, 0.228, 0.665)], paint, "#1d1c24");
    body(b, [{ z: 0.8, p: [[0, 0.926], [0.045, 0.915], [0.07, 0.89], [0, 0.88]] }, { z: 0.68, p: [[0, 1.03], [0.09, 0.99], [0.122, 0.93], [0, 0.92]] }, { z: 0.54, p: [[0, 1.118], [0.115, 1.07], [0.15, 0.97], [0, 0.95]] }, { z: 0.435, p: [[0, 1.15], [0.12, 1.1], [0.156, 0.99], [0, 0.97]] }], hull("#55687f", { fx: FX.GLOSS }), "#25262f");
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
      blade(b, s, [[0.6, 0.7, 0.61, 0.185, 0.012], [0.48, 0.735, 0.44, 0.212, 0.022], [0.34, 0.665, 0.27, 0.214, 0.026], [0.18, 0.5, 0.185, 0.204, 0.026], [0.02, 0.345, 0.165, 0.188, 0.02], [-0.13, 0.235, 0.175, 0.165, 8e-3]], paint);
      b.bar([[s * 0.197, 0.702, 0.6], [s * 0.224, 0.737, 0.48], [s * 0.226, 0.667, 0.34], [s * 0.216, 0.502, 0.18], [s * 0.2, 0.347, 0.02], [s * 0.174, 0.237, -0.13]], 75e-4, bare(GREEN), 5);
      for (let i = 0; i < 3; i++) b.at(s * 0.238, 0.47 - i * 0.055, 0.315 - i * 0.035, 0, () => b.box(8e-3, 0.016, 0.1, 0, 0, 0, bare(BLACK)), 0.55);
      b.at(s * 0.2445, 0.345, 0.235, s * Math.PI / 2, () => b.decal(0.225, 0.062, 0, 0, 0, uv.name, 0.1), 0, s * 0.42);
    }
    body(b, [{ z: 0.37, p: [[0, 0.26], [0.13, 0.26], [0.17, 0.24], [0.12, 0.165], [0, 0.155]] }, { z: 0.12, p: [[0, 0.24], [0.13, 0.24], [0.178, 0.2], [0.12, 0.135], [0, 0.125]] }, { z: -0.2, p: [[0, 0.2], [0.08, 0.2], [0.125, 0.18], [0.09, 0.145], [0, 0.14]] }], silver);
    const tank = (z, top, w, bot) => ({ z, p: [[0, top], [w * 0.55, top - 0.012], [w * 0.93, top - 0.055], [w, top - 0.115], [w * 0.72, bot], [0, bot]] });
    body(b, [tank(0.375, 0.945, 0.115, 0.76), tank(0.29, 1, 0.16, 0.74), tank(0.16, 1.022, 0.19, 0.74), tank(0.02, 1, 0.188, 0.74), tank(-0.09, 0.93, 0.135, 0.74), tank(-0.175, 0.852, 0.09, 0.75)], paint);
    b.bar([[0, 1.004, 0.29], [0, 1.026, 0.16], [0, 1.004, 0.02], [0, 0.935, -0.09]], 9e-3, bare(GREEN), 5);
    b.at(0, 1.018, 0.19, 0, () => b.cyl(0.036, 0.034, 0.014, 0, 0, 0, steel, 14), 0.02);
    body(b, [{ z: -0.1, p: [[0, 0.815], [0.075, 0.812], [0.095, 0.79], [0, 0.77]] }, { z: -0.22, p: [[0, 0.815], [0.105, 0.808], [0.128, 0.782], [0, 0.755]] }, { z: -0.4, p: [[0, 0.828], [0.11, 0.82], [0.132, 0.792], [0, 0.765]] }, { z: -0.47, p: [[0, 0.87], [0.09, 0.862], [0.115, 0.8], [0, 0.79]] }], hull("#3a2c30", { top: "#4c3b40" }));
    body(b, [{ z: -0.12, p: [[0, 0.775], [0.1, 0.775], [0.128, 0.75], [0.07, 0.7], [0, 0.7]] }, { z: -0.4, p: [[0, 0.79], [0.12, 0.79], [0.146, 0.765], [0.08, 0.715], [0, 0.715]] }, { z: -0.52, p: [[0, 0.872], [0.095, 0.868], [0.145, 0.82], [0.08, 0.755], [0, 0.755]] }, { z: -0.74, p: [[0, 0.915], [0.08, 0.91], [0.112, 0.88], [0.06, 0.825], [0, 0.825]] }, { z: -0.97, p: [[0, 0.975], [0.026, 0.972], [0.042, 0.958], [0.025, 0.935], [0, 0.935]] }], paint);
    b.rbox(0.165, 0.03, 0.2, 0, 0.892, -0.61, 0.014, hull("#3a2c30", { top: "#4c3b40" }));
    for (const s of [-1, 1]) {
      b.bar([[s * 0.148, 0.77, -0.41], [s * 0.148, 0.822, -0.53], [s * 0.115, 0.882, -0.74], [s * 0.045, 0.959, -0.965]], 65e-4, bare(GREEN), 5);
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
      b.bar([[x, 0.905, 0.386], [x, 0.56, 0.57]], 0.0285, hull(GOLD), 10);
      b.bar([[x, 0.575, 0.562], [x, WHEELS.front.r - 0.01, WHEELS.front.z - 0.012]], 0.0195, hull("#c9ced6"), 9);
      b.rbox(0.042, 0.085, 0.07, x, WHEELS.front.r - 0.045, WHEELS.front.z - 0.012, 0.015, carbon);
      b.rbox(0.036, 0.1, 0.062, s * 0.092, WHEELS.front.r + 0.045, WHEELS.front.z - 0.122, 0.014, hull(GREEN));
      b.bar([[x, 0.89, 0.394], [s * 0.165, 0.897, 0.35], [s * GRIP.x, GRIP.y - 3e-3, GRIP.z]], 0.0125, steel, 7);
      const o = (t) => [s * (GRIP.x + 0.062 * t), GRIP.y - 1e-3 * t, GRIP.z - 0.037 * t];
      b.bar([o(-1), o(1)], 0.0195, blk, 9);
      b.bar([o(0.98), o(1.16)], 0.0215, hull("#8b91a0"), 9);
      b.bar([[s * 0.235, 0.895, 0.335], [s * 0.3, 0.895, 0.325], [s * 0.395, 0.885, 0.262]], 65e-4, hull("#aeb3bd"), 5);
      b.rbox(0.034, 0.03, 0.04, s * 0.238, 0.888, 0.306, 0.01, blk);
      b.ball(0.02, 0.024, 0.02, s * 0.175, 0.935, 0.372, hull(s < 0 ? "#e4b04a" : CARBON), 0, 6);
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
var createBike = (o) => new BikeModel(o);
export {
  BIKE_COLOURS,
  BikeModel,
  GRIP,
  PEG,
  PILLION,
  SADDLE,
  SuperbikeEngine,
  createBike,
  gripAt
};
