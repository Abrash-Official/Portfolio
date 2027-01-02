/* =====================================================================
   GHIBLI CHARACTER, MOVES: the character of character.html with everything
   he can do in the portfolio: walk, run, jump, swim, get wet and dry off,
   sit, lie in a hammock, drink a coconut, get on a motorbike, and be
   dragged under by a shark. The only outside file is three.js.

   Made by scripts/reference.mjs from the portfolio's own source, so
   change it there (src/avatar) and run: npm run reference

   USE IT IN A THREE.JS PROJECT (copy moves.js next to your code):
     import { createCharacter } from './moves.js';
     const him = await createCharacter(); scene.add(him.group);
     renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   his colours are final
     each frame:  him.update(dt, camera, renderer);
                  him.shadow(renderer, scene); renderer.setRenderTarget(null);
                  renderer.render(scene, camera);
     him.move(0, 1);  him.move(0, 1, true);      walk, run; move(0, 0) stops
     him.jump();
     him.water(0, (x, z) => -4);                 sea level, and the ground below it: he swims
     him.wet(1);                                 soaked clothes; they dry by themselves
     him.sit(x, z, height, yaw);  him.stand();
     him.lie(x, z, height, yaw, feet, dx, dz);   sits down sideways, then lies back
     him.drink(counterHeight, reach);
     him.mount(bike.group);  him.stand();        with the bike of bike.js
     him.drown(true);                            something has his leg
     him.avatar                                  the whole class, for everything else
   AS A PICTURE ON A PAGE: <iframe src="moves.html?embed&move=swim"> is transparent, with no buttons.
   ===================================================================== */
// src/reference/movesModel.ts
import * as THREE10 from "three";

// src/avatar/GhibliAvatar.ts
import * as THREE9 from "three";

// src/avatar/geo.ts
import * as THREE from "three";

// src/world/order.ts
var KEPT = 20;
var ids = new Int32Array(0);
function order(list2) {
  const total = list2.length, corner = new Int32Array(total), name = [];
  let high = 0;
  for (let i = 0; i < total; i++) if (list2[i] > high) high = list2[i];
  if (ids.length <= high) ids = new Int32Array(high * 2 + 1);
  for (let i = 0; i < total; i++) {
    const v3 = list2[i];
    if (!ids[v3]) ids[v3] = name.push(v3);
    corner[i] = ids[v3] - 1;
  }
  for (const v3 of name) ids[v3] = 0;
  const n = name.length, left = new Int32Array(n), from = new Int32Array(n + 1), seen = new Int32Array(n), done = new Uint8Array(total / 3), out = new Uint32Array(total), stack = [];
  let to = 0;
  for (const v3 of corner) left[v3]++;
  for (let v3 = 0; v3 < n; v3++) from[v3 + 1] = from[v3] + left[v3];
  const fill = from.slice(), at = new Int32Array(total);
  for (let i = 0; i < total; i++) at[fill[corner[i]]++] = i / 3 | 0;
  let now = KEPT + 1, v2 = 0, next = 0;
  while (v2 >= 0) {
    const ring2 = [];
    for (let j = from[v2]; j < from[v2 + 1]; j++) {
      const t = at[j];
      if (done[t]) continue;
      done[t] = 1;
      for (let k = 0; k < 3; k++) {
        const c = corner[t * 3 + k];
        out[to++] = name[c];
        stack.push(c);
        ring2.push(c);
        left[c]--;
        if (now - seen[c] > KEPT) seen[c] = now++;
      }
    }
    let best = -1, most = -1;
    for (const c of ring2) if (left[c] > 0) {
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
    v2 = best;
  }
  return out;
}

// src/avatar/geo.ts
var V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
var rgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return V((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255);
};
var TAU = Math.PI * 2;
var rad = (d) => d * Math.PI / 180;
var clamp = (x, a, b) => Math.min(b, Math.max(a, x));
var mix = (a, b, t) => a + (b - a) * t;
var smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
var spow = (v2, p) => Math.sign(v2) * Math.pow(Math.abs(v2), p);
var wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
var run = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
function curve(pts) {
  const n = pts.length, x = pts.map((p) => p[0]), y = pts.map((p) => p[1]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return (v2) => {
    if (v2 <= x[0]) return y[0];
    if (v2 >= x[n - 1]) return y[n - 1];
    let i = 0;
    while (v2 > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (v2 - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
function profile(rows, power2) {
  const c = [1, 2, 3, 4].map((k) => curve(rows.map((r) => [r[0], r[k]])));
  return { w: c[0], f: c[1], b: c[2], c: c[3], n: power2, lo: rows[0][0], hi: rows[rows.length - 1][0] };
}
var power = (p, y) => typeof p.n === "function" ? p.n(y) : p.n;
function ring(p, y, a) {
  const s = Math.sin(a), c = Math.cos(a), e = 2 / power(p, y), zc = p.c(y);
  return V(p.w(y) * spow(s, e), y, zc + (c > 0 ? p.f(y) - zc : zc - p.b(y)) * spow(c, e));
}
function frontZ(p, x, y) {
  const t = Math.min(1, Math.abs(x) / p.w(y)), n = power(p, y);
  return p.c(y) + (p.f(y) - p.c(y)) * Math.pow(1 - Math.pow(t, n), 1 / n);
}
function inside(p, q) {
  if (q.y < p.lo || q.y > p.hi) return false;
  const zc = p.c(q.y), d = q.z > zc ? p.f(q.y) - zc : zc - p.b(q.y), n = power(p, q.y);
  return Math.pow(Math.abs(q.x) / p.w(q.y), n) + Math.pow(Math.abs(q.z - zc) / d, n) < 1;
}
function grid(nu, nv, fn, o = {}) {
  const W = nu + 1, count = W * (nv + 1), P2 = new Float32Array(count * 3), T = new Float32Array(count * 2), N2 = new Float32Array(count * 3), I2 = new Uint32Array(nu * nv * 6);
  let C = null;
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    const r = fn(i / nu, j / nv, i, j);
    P2[k * 3] = r.p.x;
    P2[k * 3 + 1] = r.p.y;
    P2[k * 3 + 2] = r.p.z;
    T[k * 2] = r.u ?? i / nu;
    T[k * 2 + 1] = r.v ?? j / nv;
    if (r.crease !== void 0) (C ??= new Float32Array(count))[k] = r.crease;
  }
  let w = 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * W + i;
    I2[w++] = a;
    I2[w++] = a + 1;
    I2[w++] = a + W;
    I2[w++] = a + 1;
    I2[w++] = a + W + 1;
    I2[w++] = a + W;
  }
  for (let k = 0; k < I2.length; k += 3) {
    const a = I2[k] * 3, b = I2[k + 1] * 3, c = I2[k + 2] * 3, ux = P2[c] - P2[b], uy = P2[c + 1] - P2[b + 1], uz = P2[c + 2] - P2[b + 2], vx = P2[a] - P2[b], vy = P2[a + 1] - P2[b + 1], vz = P2[a + 2] - P2[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N2[a] += x;
    N2[a + 1] += y;
    N2[a + 2] += z;
    N2[b] += x;
    N2[b + 1] += y;
    N2[b + 2] += z;
    N2[c] += x;
    N2[c + 1] += y;
    N2[c + 2] += z;
  }
  if (o.closed) for (let j = 0; j <= nv; j++) {
    const a = j * W * 3, b = a + nu * 3;
    for (let k = 0; k < 3; k++) N2[a + k] = N2[b + k] = N2[a + k] + N2[b + k];
  }
  for (let k = 0; k < N2.length; k += 3) {
    const l = Math.sqrt(N2[k] * N2[k] + N2[k + 1] * N2[k + 1] + N2[k + 2] * N2[k + 2]) || 1;
    N2[k] /= l;
    N2[k + 1] /= l;
    N2[k + 2] /= l;
  }
  let out = 0;
  if (o.out === void 0) for (let j = 0; j <= nv; j++) {
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i <= nu; i++) {
      const k = (j * W + i) * 3;
      cx += P2[k];
      cy += P2[k + 1];
      cz += P2[k + 2];
    }
    cx /= W;
    cy /= W;
    cz /= W;
    for (let i = 0; i <= nu; i++) {
      const k = (j * W + i) * 3;
      out += (P2[k] - cx) * N2[k] + (P2[k + 1] - cy) * N2[k + 1] + (P2[k + 2] - cz) * N2[k + 2];
    }
  }
  else for (let k = 0; k < N2.length; k += 3) out += N2[k] * o.out.x + N2[k + 1] * o.out.y + N2[k + 2] * o.out.z;
  if (out < 0) {
    for (let k = 0; k < I2.length; k += 3) {
      const t = I2[k];
      I2[k] = I2[k + 1];
      I2[k + 1] = t;
    }
    for (let k = 0; k < N2.length; k++) N2[k] = -N2[k];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(P2, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(T, 2));
  g.setAttribute("normal", new THREE.BufferAttribute(N2, 3));
  if (C) g.setAttribute("aCrease", new THREE.BufferAttribute(C, 1));
  g.setIndex(new THREE.BufferAttribute(I2, 1));
  return g;
}
function tube(pts, radius, o = {}) {
  const nu = o.nu ?? 14, nv = o.nv ?? 36;
  const c = Array.isArray(pts) ? new THREE.CatmullRomCurve3(pts, false, "centripetal") : pts;
  c.arcLengthDivisions = Math.min(200, Math.max(48, nv * 5));
  const L = c.getLength(), P2 = [], N2 = [], B = [];
  let n = (o.n0 ?? V(0, 0, 1)).clone();
  for (let j = 0; j <= nv; j++) {
    const t = c.getTangentAt(j / nv);
    P2.push(c.getPointAt(j / nv));
    n = n.clone().addScaledVector(t, -n.dot(t)).normalize();
    N2.push(n);
    B.push(V().crossVectors(t, n));
  }
  const ang = Array.from({ length: nu + 1 }, (_, i) => i % nu / nu * TAU), cos = ang.map(Math.cos), sin = ang.map(Math.sin);
  return grid(nu, nv, (u, v2, i, j) => {
    const a = ang[i], r = radius(v2, a), rs = typeof r === "number" ? r : r[0], rt = typeof r === "number" ? r : r[1];
    return {
      p: P2[j].clone().addScaledVector(N2[j], cos[i] * rt).addScaledVector(B[j], sin[i] * rs),
      u: u * (o.girth ?? 1),
      v: o.unit ? v2 : v2 * L,
      crease: o.crease ? o.crease(v2, a) : void 0
    };
  }, { closed: true });
}
function pen(pts, w = 0.016, o = {}) {
  const taper = o.taper ?? 0.75, bold = o.bold;
  return tube(pts, (t) => {
    let r = w * (1 - taper * Math.pow(Math.abs(2 * t - 1), 2.2));
    if (bold !== void 0) r *= 1 + 1.5 * Math.exp(-Math.pow((t - bold) / 0.11, 2));
    return Math.max(r, 2e-3);
  }, { nu: 4, nv: Math.max(4, Math.round((o.nv ?? 28) * 0.36)), unit: true });
}
var spline = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2])), false, "centripetal");
function fillAttr(g, name, value) {
  const n = g.attributes.position.count, s = value.length, a = new Float32Array(n * s);
  for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) a[i * s + k] = value[k];
  g.setAttribute(name, new THREE.BufferAttribute(a, s));
  return g;
}
var offsets = (list2) => {
  let n = 0;
  return list2.map((g) => {
    const at = n;
    n += g.attributes.position.count;
    return at;
  });
};
function joinIndex(list2, at) {
  let n = 0;
  for (const g of list2) n += g.index.count;
  const I2 = new Uint32Array(n);
  let w = 0;
  list2.forEach((g, k) => {
    const x = g.index.array, b = at[k];
    for (let i = 0; i < x.length; i++) I2[w++] = x[i] + b;
  });
  return new THREE.BufferAttribute(I2, 1);
}
function merge(list2, defaults) {
  const sizes = {};
  if (defaults) for (const k in defaults) sizes[k] = defaults[k].length;
  else for (const k in list2[0].attributes) sizes[k] = list2[0].attributes[k].itemSize;
  const out = new THREE.BufferGeometry();
  let total = 0;
  for (const g of list2) total += g.attributes.position.count;
  for (const k in sizes) {
    const size = sizes[k], a = new Float32Array(total * size);
    let o = 0;
    for (const g of list2) {
      const n = g.attributes.position.count, src = g.attributes[k];
      if (src) a.set(src.array, o);
      else {
        const d = defaults[k];
        for (let i = 0; i < n; i++) for (let s = 0; s < size; s++) a[o + i * size + s] = d[s];
      }
      o += n * size;
    }
    out.setAttribute(k, new THREE.BufferAttribute(a, size));
  }
  out.setIndex(joinIndex(list2, offsets(list2)));
  return out;
}
var quick = (g) => {
  const a = g.index?.array;
  if (a) a.set(order(a));
  return g;
};
function bucket(pieces, defaults) {
  const geos = pieces.map((p) => p.geo), fill = merge(geos, defaults), at = offsets(geos);
  const sub = (want) => {
    const pick = pieces.map((_, i) => i).filter((i) => want(pieces[i])), g = new THREE.BufferGeometry();
    for (const k in fill.attributes) g.setAttribute(k, fill.attributes[k]);
    g.setIndex(joinIndex(pick.map((i) => geos[i]), pick.map((i) => at[i])));
    return quick(g);
  };
  return { fill: quick(fill), line: sub((p) => p.line !== false), shadow: sub((p) => p.cast !== false) };
}

// src/avatar/body.ts
import * as THREE3 from "three";

// src/avatar/grasp.ts
import * as THREE2 from "three";

// src/avatar/handShape.ts
var KNUCKLES = [V(0.335, 0.96, 0.03), V(0.115, 1.04, 0.065), V(-0.105, 1.01, 0.045), V(-0.315, 0.9, -0.01)];
function fingerBones() {
  const fingers = [[0.48, 0.31, 0.22, 0.117, 10, 20, 10, 0.07], [0.53, 0.35, 0.23, 0.119, 17, 25, 12, 0.015], [0.49, 0.33, 0.22, 0.114, 25, 29, 14, -0.045], [0.38, 0.24, 0.19, 0.1, 33, 30, 14, -0.12]].map(([l1, l2, l3, w, b1, b2, b3, side], i) => {
    const pts = [KNUCKLES[i]], ups = [];
    let ang = 0;
    [[l1, b1], [l2, b2], [l3, b3]].forEach(([l, b]) => {
      ang += rad(b);
      const d = V(side, Math.cos(ang), -Math.sin(ang)).normalize();
      pts.push(pts[pts.length - 1].clone().addScaledVector(d, l));
      ups.push(V(0, Math.sin(ang), Math.cos(ang)));
    });
    return { pts, ups, up: ups[2], w: [w, w * 0.94, w * 0.86, w * 0.74] };
  });
  fingers.push({ pts: [V(0.37, 0.58, -0.12), V(0.535, 0.86, -0.17), V(0.62, 1.13, -0.21), V(0.645, 1.35, -0.26)], ups: [], up: V(0.8, 0.05, 0.6).normalize(), w: [0.132, 0.122, 0.112, 0.088] });
  return fingers;
}

// src/avatar/grasp.ts
var HAND_MARK = { thumb: 1.0001, skin: 1.0002 };
var barIn = (r) => V(0.1, 0.7, -0.185 - r);
var Grasp = class {
  constructor(geos, palms) {
    this.palms = palms;
    const F = fingerBones();
    F[4].pts.unshift(V(0.16, 0.18, -0.06));
    this.width = F.map((f) => f.w);
    for (const f of F) for (let i = 0; i + 1 < f.pts.length; i++) this.rest.push({ from: f.pts[i], to: f.pts[i + 1], q: new THREE2.Quaternion(), at: V() });
    this.hands = palms.map((P2, n) => geos.map((geo) => this.patch(geo, n, P2)));
  }
  palms;
  rest = [];
  hands;
  now = [{ r: 0, k: 0 }, { r: 0, k: 0 }];
  want = [{ r: 0, k: 0 }, { r: 0, k: 0 }];
  width;
  patch(geo, n, P2) {
    const L = geo.attributes.aLimb, X = geo.attributes.position, N2 = geo.attributes.normal, out = { geo, idx: [], p: [], n: [], a: [], b: [], w: [] }, v2 = V();
    for (let i = 0; i < L.count; i++) {
      const z = L.getZ(i);
      if (L.getW(i) !== n || z < 1.00005) continue;
      v2.fromBufferAttribute(X, i).sub(P2.at);
      const p = V(v2.dot(P2.f), v2.dot(P2.d), v2.dot(P2.o));
      v2.fromBufferAttribute(N2, i);
      const [a, b, w] = this.weigh(p, z < 1.00015);
      out.idx.push(i);
      out.p.push(p);
      out.n.push(V(v2.dot(P2.f), v2.dot(P2.d), v2.dot(P2.o)));
      out.a.push(a);
      out.b.push(b);
      out.w.push(w);
    }
    return out;
  }
  /** Which bones a point hangs on: bone a, and with weight w bone b. -1 is the palm. */
  weigh(p, thumb) {
    const first = thumb ? [12] : [0, 3, 6, 9];
    let best = 9, at = -1, t = 0;
    for (const f2 of first) for (let i = f2; i < f2 + (thumb ? 4 : 3); i++) {
      const B2 = this.rest[i], d = B2.to.clone().sub(B2.from), u = clamp(p.clone().sub(B2.from).dot(d) / d.lengthSq(), 0, 1), q = B2.from.clone().addScaledVector(d, u).distanceTo(p);
      if (q < best - 1e-6) {
        best = q;
        at = i;
        t = u;
      }
    }
    const f = thumb ? 12 : at - at % 3, last = f + (thumb ? 3 : 2), B = this.rest[at], l = B.to.distanceTo(B.from), e = 0.11;
    if (!thumb) {
      if (at === f && t * l < 0.16) {
        const k = this.rest[f], s = p.clone().sub(k.from).dot(k.to.clone().sub(k.from).normalize()), ball = this.rest[12], d = ball.to.clone().sub(ball.from), u = clamp(p.clone().sub(ball.from).dot(d) / d.lengthSq(), 0, 1), w = smooth(-0.13, 0.16, s);
        if (w > 0.01) return [-1, f, w];
        return [-1, 12, smooth(0.36, 0.16, ball.from.clone().addScaledVector(d, u).distanceTo(p)) * smooth(0.05, 0.5, u)];
      }
    } else if (at === f && t * l < 0.2) return [-1, 12, mix(0.5, 1, t * l / 0.2)];
    const into = t * l, left = l - into;
    if (into < e && at > f) return [at - 1, at, 0.5 + 0.5 * into / e];
    if (left < e && at < last) return [at, at + 1, 0.5 - 0.5 * left / e];
    return [at, at, 0];
  }
  /** Asks for a grip on a bar of radius `r` (in the figure's units), closed by `k`. It lasts until the next `settle`. */
  take(n, r, k) {
    this.want[n].r = r;
    this.want[n].k = k;
  }
  /** Closes or opens the hands, if anything about them has changed. */
  settle() {
    for (let n = 0; n < 2; n++) {
      const W = this.want[n], O = this.now[n], r = W.k ? W.r : O.r;
      if (Math.abs(W.k - O.k) > 4e-3 || W.k === 0 !== (O.k === 0) || W.k > 0 && Math.abs(r - O.r) > 2e-3) {
        this.lay(r, W.k);
        for (const h of this.hands[n]) this.write(h, this.palms[n]);
        O.k = W.k;
        O.r = r;
      }
      W.k = 0;
    }
  }
  /** Lays the bones round the bar: every joint sits as far from its middle as lets the bone in front of it rest on the surface. */
  lay(r, k) {
    const C = barIn(r), x = V(1, 0, 0);
    for (let f = 0; f < 5; f++) {
      const thumb = f > 3, first = thumb ? 12 : f * 3, count = thumb ? 4 : 3, W = this.width[f], way = thumb ? -1 : 1, aside = [0.4, 0.52, 0.6, 0.62], goal = this.rest[first].from.clone(), walk = goal.clone();
      for (let i = 0; i < count; i++) {
        const B = this.rest[first + i], d = B.to.clone().sub(B.from), l = d.length(), dx = thumb ? aside[i] - goal.x : d.x, flat = Math.sqrt(Math.max(0.01, l * l - dx * dx)), skin = r + W[Math.min(3, thumb ? Math.max(0, i - 1) : i)] * (thumb ? 1.02 : 0.96), R = Math.sqrt(skin * skin + flat * flat * 0.25);
        const y = goal.y - C.y, z = goal.z - C.z, D = Math.hypot(y, z) || 1e-3, cos = clamp((D * D + R * R - flat * flat) / (2 * D * R), -1, 1), a = Math.atan2(y, z) + way * Math.acos(cos), to = V(0, C.y + Math.sin(a) * R, C.z + Math.cos(a) * R), T = to.clone().sub(goal).setX(0).setLength(flat).setX(dx).normalize(), D0 = d.clone().normalize();
        const q = new THREE2.Quaternion();
        if (thumb) {
          q.setFromUnitVectors(D0, T);
          if (i) {
            const nail = V(0.8, 0.05, 0.6).applyQuaternion(q), mid = goal.clone().addScaledVector(T, l * 0.5), away = V(0, mid.y - C.y, mid.z - C.z).normalize();
            nail.addScaledVector(T, -nail.dot(T)).normalize();
            away.addScaledVector(T, -away.dot(T)).normalize();
            const turn = Math.atan2(nail.clone().cross(away).dot(T), nail.dot(away));
            q.premultiply(new THREE2.Quaternion().setFromAxisAngle(T, turn * [0, 0.5, 0.85, 1][i]));
          }
        } else {
          const a0 = Math.atan2(-D0.z, D0.y), a1 = Math.atan2(-T.z, T.y);
          const turn = ((a1 - a0) % 6.28319 + 7.5) % 6.28319 - 1.2169;
          q.setFromAxisAngle(x, -turn);
          B.q.setFromAxisAngle(x, -turn * k);
        }
        goal.addScaledVector(thumb ? T : D0.clone().applyQuaternion(q), l);
        if (thumb) B.q.identity().slerp(q, k);
        B.at.copy(walk);
        walk.add(d.applyQuaternion(B.q));
      }
    }
  }
  write(h, P2) {
    if (!h.idx.length) return;
    const X = h.geo.attributes.position, N2 = h.geo.attributes.normal, p = V(), n = V(), u = V(), m = V();
    let lo = Infinity, hi = 0;
    h.idx.forEach((i, j) => {
      p.set(0, 0, 0);
      n.set(0, 0, 0);
      for (const [b, w] of [[h.a[j], 1 - h.w[j]], [h.b[j], h.w[j]]]) {
        if (w <= 0) continue;
        if (b < 0) {
          p.addScaledVector(h.p[j], w);
          n.addScaledVector(h.n[j], w);
          continue;
        }
        const B = this.rest[b];
        p.addScaledVector(u.copy(h.p[j]).sub(B.from).applyQuaternion(B.q).add(B.at), w);
        n.addScaledVector(m.copy(h.n[j]).applyQuaternion(B.q), w);
      }
      n.normalize();
      u.copy(P2.at).addScaledVector(P2.f, p.x).addScaledVector(P2.d, p.y).addScaledVector(P2.o, p.z);
      X.setXYZ(i, u.x, u.y, u.z);
      u.set(0, 0, 0).addScaledVector(P2.f, n.x).addScaledVector(P2.d, n.y).addScaledVector(P2.o, n.z);
      N2.setXYZ(i, u.x, u.y, u.z);
      lo = Math.min(lo, i);
      hi = Math.max(hi, i);
    });
    for (const A of [X, N2]) {
      A.addUpdateRange(lo * 3, (hi - lo + 1) * 3);
      A.needsUpdate = true;
    }
  }
};

// src/avatar/handData.ts
var P = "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";
var N = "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";
var I = "AwACAAAAAwAAAAEABQAEAAIABQACAAMACgAJAAYACgAGAAcACwAKAAcACwAHAAgADQAMAAkADQAJAAoADgANAAoADgAKAAsAEAAPAAAAEAAAAAEAEgAPAAAAEgAAAAIAEwAQAAEAEwABAAMAFAATABAAFAAQABEAFQASAAIAFQACAAQAFgATAAMAFgADAAUAFgAVAAQAFgAEAAUAFwAWABMAFwATABQAHQAcAAYAHQAGAAcAHQAcABgAHQAYABkAHgAdAAcAHgAHAAgAHgAdABkAHgAZABoAIAAcAAYAIAAGAAkAIAAfABsAIAAbABwAIQAeAAgAIQAIAAsAIgAgAAkAIgAJAAwAIwAiAAwAIwAMAA0AJAAhAAsAJAALAA4AJAAjAA0AJAANAA4AJgAlAA8AJgAPABAAJwAmABAAJwAQABEAKAAlAA8AKAAPABIAKQAnABEAKQARABQAKgAoABIAKgASABUAKwAqABUAKwAVABYALAApABQALAAUABcALAArABYALAAWABcALgAtABgALgAYABkALwAuABkALwAZABoAMQAtABgAMQAYABwAMQAwABsAMQAbABwAMgAvABoAMgAaAB4AMwAwABsAMwAbAB8ANAAzAB8ANAAfACAANAAzADAANAAwADEANgAyAB4ANgAeACEANwA0ACAANwAgACIAOAA3ACIAOAAiACMAOQA2ACEAOQAhACQAOQA4ACMAOQAjACQAOQA4ADUAOQA1ADYAPgA9ADoAPgA6ADsAPwA+ADsAPwA7ADwAQQBAAD0AQQA9AD4AQgBBAD4AQgA+AD8ARwBGACUARwAlACYARwBGAEMARwBDAEQASABHACYASAAmACcASABHAEQASABEAEUASQBGACUASQAlACgASgBIACcASgAnACkASwBJACgASwAoACoATABLACoATAAqACsATQBKACkATQApACwATQBMACsATQArACwAUwBSAC0AUwAtAC4AUwBSAE4AUwBOAE8AVABTAC4AVAAuAC8AVABTAE8AVABPAFAAVgBSAC0AVgAtADEAVgBVAFEAVgBRAFIAVwBUAC8AVwAvADIAWABWADEAWAAxADQAWgBXADIAWgAyADYAWgBZADUAWgA1ADYAWwBYADQAWwA0ADcAXABZADUAXAA1ADgAXABbADcAXAA3ADgAXABbAFgAXABYAFkAYQBgADoAYQA6ADsAYQBgAF0AYQBdAF4AYgBhADsAYgA7ADwAYgBhAF4AYgBeAF8AZABgADoAZAA6AD0AZQBiADwAZQA8AD8AZgBlAGIAZgBiAGMAZwBkAD0AZwA9AEAAaABnAEAAaABAAEEAaQBlAD8AaQA/AEIAaQBoAEEAaQBBAEIAawBqAEMAawBDAEQAbABrAEQAbABEAEUAbQBqAEMAbQBDAEYAbgBsAEUAbgBFAEgAcABtAEYAcABGAEkAcQBuAEgAcQBIAEoAcgBxAG4AcgBuAG8AcwBwAEkAcwBJAEsAdABzAEsAdABLAEwAdQBxAEoAdQBKAE0AdQB0AEwAdQBMAE0AegB5AE4AegBOAE8AegB5AHYAegB2AHcAewB6AE8AewBPAFAAewB6AHcAewB3AHgAfQB5AE4AfQBOAFIAfQB8AFEAfQBRAFIAfgB7AFAAfgBQAFQAgAB8AFEAgABRAFUAgQCAAFUAgQBVAFYAggB+AFQAggBUAFcAgwCCAH4AgwB+AH8AhACBAFYAhABWAFgAhQCEAFgAhQBYAFkAhgCCAFcAhgBXAFoAhgCFAFkAhgBZAFoAiwCKAF0AiwBdAF4AiwCKAIcAiwCHAIgAjACLAF4AjABeAF8AjACLAIgAjACIAIkAkQCKAF0AkQBdAGAAkgCMAF8AkgBfAGIAkwCSAGIAkwBiAGMAkwCSAIwAkwCMAI0AlQCUAI4AlQCOAI8AlgCVAI8AlgCPAJAAlwCRAGAAlwBgAGQAmgCTAGMAmgBjAGYAmgCZAGUAmgBlAGYAmgCZAJIAmgCSAJMAnACbAJUAnACVAJYAnQCXAGQAnQBkAGcAngCdAGcAngBnAGgAngCdAJcAngCXAJgAnwCZAGUAnwBlAGkAnwCeAGgAnwBoAGkAowCiAGoAowBqAGsApACjAGsApABrAGwApACjAKAApACgAKEApgCiAGoApgBqAG0ApwCkAGwApwBsAG4AqACnAG4AqABuAG8AqACnAKQAqACkAKUAqQCmAG0AqQBtAHAArACoAG8ArABvAHIArACrAHEArABxAHIArQCpAHAArQBwAHMArgCtAHMArgBzAHQArgCtAKkArgCpAKoArwCrAHEArwBxAHUArwCuAHQArwB0AHUArwCuAKoArwCqAKsAsQCwAHYAsQB2AHcAsgCxAHcAsgB3AHgAtACwAHYAtAB2AHkAtQCyAHgAtQB4AHsAuAC0AHkAuAB5AH0AuAC3AHwAuAB8AH0AuAC3ALMAuACzALQAuQC1AHsAuQB7AH4AugC5AH4AugB+AH8AugC5ALUAugC1ALYAuwC3AHwAuwB8AIAAvAC7AIAAvACAAIEAvAC7ALcAvAC3ALgAvwC6AH8AvwB/AIMAvwC+AIIAvwCCAIMAvwC+ALkAvwC5ALoAxQC8AIEAxQCBAIQAxgDFAIQAxgCEAIUAxgDFALwAxgC8AL0AxwC+AIIAxwCCAIYAxwDGAIUAxwCFAIYAxwDGAL0AxwC9AL4AygDJAIcAygCHAIgAygDJAMAAygDAAMEAywDKAIgAywCIAIkAywDKAMEAywDBAMIAzwDOAMMAzwDDAMQA0QDJAIcA0QCHAIoA0QDQAMgA0QDIAMkA0gDLAIkA0gCJAIwA0wDSAIwA0wCMAI0A0wDSAMsA0wDLAMwA1QDUAI4A1QCOAI8A1QDUAM0A1QDNAM4A1gDVAI8A1gCPAJAA1gDVAM4A1gDOAM8A2QDRAIoA2QCKAJEA2QDYANAA2QDQANEA2wDTAI0A2wCNAJMA2wDaAJIA2wCSAJMA3ADUAI4A3ACOAJQA3QDcAJQA3QCUAJUA3gDWAJAA3gCQAJYA3wDeANYA3wDWANcA4ADZAJEA4ACRAJcA4QDgAJcA4QCXAJgA4gDaAJIA4gCSAJkA5ADdAJUA5ACVAJsA5ADjANwA5ADcAN0A5QDeAJYA5QCWAJwA5QDkAJsA5QCbAJwA5gDlAN4A5gDeAN8A5wDhAJgA5wCYAJ4A6ADiAJkA6ACZAJ8A6ADnAJ4A6ACeAJ8A6ADnAOEA6ADhAOIA7QDsAOkA7QDpAOoA7gDtAOoA7gDqAOsA8ADvAOwA8ADsAO0A8QDwAO0A8QDtAO4A8wDyAPAA8wDwAPEA9gD1APIA9gDyAPMA9wD2APMA9wDzAPQA/AD7APgA/AD4APkA/wD+APoA/wD6APsAAAH/APsAAAH7APwAAQEAAfwAAQH8AP0AAwECAf4AAwH+AP8ABAEDAf8ABAH/AAABBQEEAQABBQEAAQEBCAEHAQMBCAEDAQQBCQEIAQQBCQEEAQUBCgEJAQUBCgEFAQYBDAELAQgBDAEIAQkBDQEMAQkBDQEJAQoBEAEPAQwBEAEMAQ0BEQEQAQ0BEQENAQ4BFAETAQ8BFAEPARABFQEUARABFQEQAREBFgEVAREBFgERARIBGAEXARQBGAEUARUBGQEYARUBGQEVARYBGwEaARcBGwEXARgBHAEbARgBHAEYARkBIQEgARoBIQEaARsBIgEhARsBIgEbARwBIwEiARwBIwEcAR0BJgElAaAAJgGgAKEAJgElAR4BJgEeAR8BKQEoASABKQEgASEBKgEpASEBKgEhASIBKwEqASIBKwEiASMBLQElAaAALQGgAKMALQEsAaIALQGiAKMALQEsASQBLQEkASUBLgEmAaEALgGhAKQALwEuAaQALwGkAKUALwEuASYBLwEmAScBMQEwASgBMQEoASkBMgExASkBMgEpASoBMwEyASoBMwEqASsBNAEsAaIANAGiAKYANgEvAaUANgGlAKgAOAE3ATABOAEwATEBOQE4ATEBOQExATIBOgE5ATIBOgEyATMBOwE0AaYAOwGmAKkAPAE7AakAPAGpAKoAPQE8AaoAPQGqAKsAPgE2AagAPgGoAKwAPgE9AasAPgGrAKwAPgE9ATUBPgE1ATYBQAE/ATgBQAE4ATkBQQFAATkBQQE5AToBRgFFAT8BRgE/AUABRwFGAUABRwFAAUEBSgFJAbAASgGwALEASgFJAUIBSgFCAUMBSwFKAbEASwGxALIASwFKAUMBSwFDAUQBTgFJAbAATgGwALQATgFNAbMATgGzALQATgFNAUgBTgFIAUkBTwFLAbIATwGyALUAUAFPAbUAUAG1ALYAUAFPAUsBUAFLAUwBUQFNAbMAUQGzALcAUgFRAbcAUgG3ALgAUgFRAU0BUgFNAU4BVAFQAbYAVAG2ALoAVAFTAbkAVAG5ALoAWwFSAbgAWwG4ALwAXAFbAbwAXAG8AL0AXQFTAbkAXQG5AL4AXQFcAb0AXQG9AL4AYAFfAcAAYAHAAMEAYAFfAVUBYAFVAVYBYQFgAcEAYQHBAMIAYQFgAVYBYQFWAVcBZAFjAVgBZAFYAVkBZQFkAcMAZQHDAMQAZQFkAVkBZQFZAVoBaAFfAcAAaAHAAMkAaAFnAcgAaAHIAMkAaAFnAV4BaAFeAV8BaQFhAcIAaQHCAMsAagFpAcsAagHLAMwAagFpAWEBagFhAWIBbAFkAcMAbAHDAM4AbAFrAc0AbAHNAM4AbAFrAWMBbAFjAWQBbQFlAcQAbQHEAM8AbgFtAWUBbgFlAWYBbwFnAcgAbwHIANAAcgFqAcwAcgHMANMAcwFrAc0AcwHNANQAdAFtAc8AdAHPANYAdQF0AdYAdQHWANcAdQF0AW0BdQFtAW4BdgFvAdAAdgHQANgAdwF2AdgAdwHYANkAdwF2AW8BdwFvAXABegFyAdMAegHTANsAegF5AdoAegHaANsAegF5AXEBegFxAXIBewFzAdQAewHUANwAfgF1AdcAfgHXAN8AfwF3AdkAfwHZAOAAgAF/AeAAgAHgAOEAgAF/AXcBgAF3AXgBgQF5AdoAgQHaAOIAgQGAAeEAgQHhAOIAgQGAAXgBgQF4AXkBggF7AdwAggHcAOMAgwGCAeMAgwHjAOQAgwGCAXsBgwF7AXwBhAGDAeQAhAHkAOUAhQF+Ad8AhQHfAOYAhQGEAeUAhQHlAOYAhQGEAX0BhQF9AX4BjAGLAYYBjAGGAYcBjQGMAYcBjQGHAYgBjgGNAYgBjgGIAYkBjwGOAYkBjwGJAYoBkgGRAYsBkgGLAYwBkwGSAYwBkwGMAY0BlAGTAY0BlAGNAY4BlQGUAY4BlQGOAY8BmAGXAZABmAGQAZEBmQGYAZEBmQGRAZIBmgGZAekAmgHpAOoAmgGZAZIBmgGSAZMBmwGaAeoAmwHqAOsAmwGaAZMBmwGTAZQBnAGbAZQBnAGUAZUBnQGcAZUBnQGVAZYBnwGeAZcBnwGXAZgBoAGZAekAoAHpAOwAoAGfAZgBoAGYAZkBoQGbAesAoQHrAO4AogGhAZsBogGbAZwBowGiAZwBowGcAZ0BpgGlAZ4BpgGeAZ8BpwGgAewApwHsAO8ApwGmAZ8BpwGfAaABqAGnAe8AqAHvAPAAqQGhAe4AqQHuAPEAqgGpAaEBqgGhAaIBqwGqAaIBqwGiAaMBrAGrAaMBrAGjAaQBrgGtAaUBrgGlAaYBrwGuAaYBrwGmAacBsAGoAfAAsAHwAPIAsAGvAacBsAGnAagBsQGpAfEAsQHxAPMAsgGxAfMAsgHzAPQAsgGxAakBsgGpAaoBswGyAaoBswGqAasBtAGzAasBtAGrAawBtgG1Aa0BtgGtAa4BtwG2Aa4BtwGuAa8BuAGwAfIAuAHyAPUAuAG3Aa8BuAGvAbABuQG4AfUAuQH1APYAugGyAfQAugH0APcAugG5AfYAugH2APcAuwG6AbIBuwGyAbMBvAG7AbMBvAGzAbQBvwG+AbUBvwG1AbYBwAG/AbYBwAG2AbcBwQHAAbcBwQG3AbgBwgHBAbgBwgG4AbkBwwHCAbkBwwG5AboBxAHDAboBxAG6AbsBxQHEAbsBxQG7AbwBxgHFAbwBxgG8Ab0ByAHHAb4ByAG+Ab8ByQHIAb8ByQG/AcABygHJAcABygHAAcEBywHKAcEBywHBAcIBzAHLAcIBzAHCAcMBzQHMAcMBzQHDAcQBzgHNAcQBzgHEAcUBzwHOAcUBzwHFAcYB0gHRAckB0gHJAcoB0wHSAcoB0wHKAcsB1AHTAcsB1AHLAcwB1QHUAcwB1QHMAc0B1gHVAc0B1gHNAc4B1wHWAc4B1wHOAc8B2AHXAc8B2AHPAdAB2wHaAdMB2wHTAdQB3AHbAdQB3AHUAdUB3QHcAdUB3QHVAdYB3gHdAdYB3gHWAdcB3wHeAfgA3wH4APkA3wHeAdcB3wHXAdgB4AHfAdgB4AHYAdkB4gHhAdsB4gHbAdwB4wHiAdwB4wHcAd0B5AHeAfgA5AH4APsA5AHjAfoA5AH6APsA5AHjAd0B5AHdAd4B5QHfAfkA5QH5APwA5gHlAfwA5gH8AP0A5gHlAd8B5gHfAeAB6QHoAeEB6QHhAeIB6gHjAfoA6gH6AP4A6gHpAeIB6gHiAeMB6wHmAf0A6wH9AAEB7AHrAeYB7AHmAecB7gHqAf4A7gH+AAIB7gHtAekB7gHpAeoB7wHuAQIB7wECAQMB8AHrAQEB8AEBAQUB8QHwAQUB8QEFAQYB8QHwAesB8QHrAewB9AHzAe0B9AHtAe4B9QHvAQMB9QEDAQcB9QH0Ae4B9QHuAe8B9gH1AQcB9gEHAQgB9wHxAQYB9wEGAQoB+AH3AfEB+AHxAfIB+gH5AfQB+gH0AfUB+wH2AQgB+wEIAQsB+wH6AfUB+wH1AfYB/AH7AQsB/AELAQwB/QH3AQoB/QEKAQ0B/gH9AQ0B/gENAQ4B/gH9AfcB/gH3AfgBAQIAAvoBAQL6AfsBAgL8AQwBAgIMAQ8BAgIBAvsBAgL7AfwBAwL+AQ4BAwIOAREBBAIDAhEBBAIRARIBBAIDAv4BBAL+Af8BBgICAg8BBgIPARMBBgIFAgECBgIBAgICBwIGAhMBBwITARQBCAIEAhIBCAISARYBCwIHAhQBCwIUARcBCwIKAgYCCwIGAgcCDAIIAhYBDAIWARkBDQIMAggCDQIIAgkCEgILAhcBEgIXARoBEgIRAgoCEgIKAgsCEwIMAhkBEwIZARwBFAITAhwBFAIcAR0BFAITAgwCFAIMAg0CFwIWAh4BFwIeAR8BFwIWAg4CFwIOAg8CGAIXAg8CGAIPAhACGgISAhoBGgIaASABGgIZAhECGgIRAhICGwIUAh0BGwIdASMBHQIWAh4BHQIeASUBHQIcAiQBHQIkASUBHQIcAhUCHQIVAhYCHgIXAh8BHgIfASYBHwIeAiYBHwImAScBHwIeAhcCHwIXAhgCIAIaAiABIAIgASgBIQIbAiMBIQIjASsBIgIcAiQBIgIkASwBIwIfAicBIwInAS8BJAIgAigBJAIoATABJQIhAisBJQIrATMBJgIiAiwBJgIsATQBKQIjAi8BKQIvATYBKQIoAjUBKQI1ATYBLAIkAjABLAIwATcBLQIsAjcBLQI3ATgBLgIlAjMBLgIzAToBLwImAjQBLwI0ATsBMAIvAjsBMAI7ATwBMAIvAiYCMAImAicCMQIoAjUBMQI1AT0BMQIwAjwBMQI8AT0BMQIwAicCMQInAigCNAIzAioCNAIqAisCNgItAjgBNgI4AT8BNwIuAjoBNwI6AUEBOgI5AkIBOgJCAUMBOgI5AjICOgIyAjMCOwI6AkMBOwJDAUQBOwI6AjMCOwIzAjQCPAI7AjQCPAI0AjUCPQI2Aj8BPQI/AUUBPgI9AkUBPgJFAUYBPwI3AkEBPwJBAUcBPwI+AkYBPwJGAUcBQQI5AkIBQQJCAUkBQQJAAkgBQQJIAUkBQQJAAjgCQQI4AjkCQgI7AkQBQgJEAUsBQwJCAksBQwJLAUwBQwJCAjsCQwI7AjwCSgJAAkgBSgJIAU0BSwJKAk0BSwJNAU4BSwJKAkACSwJAAkECTQJDAkwBTQJMAVABTwJOAkQCTwJEAkUCUAJPAkUCUAJFAkYCUgJRAkcCUgJHAkgCUwJSAkgCUwJIAkkCVAJLAk4BVAJOAVIBVwJNAlABVwJQAVQBVwJWAlMBVwJTAVQBVwJWAkwCVwJMAk0CWQJYAlUBWQJVAVYBWQJYAk4CWQJOAk8CWgJZAlYBWgJWAVcBWgJZAk8CWgJPAlACXQJcAlgBXQJYAVkBXQJcAlECXQJRAlICXgJdAlkBXgJZAVoBXgJdAlICXgJSAlMCYAJUAlIBYAJSAVsBYQJgAlsBYQJbAVwBYQJgAlQCYQJUAlUCYgJWAlMBYgJTAV0BYgJhAlwBYgJcAV0BYgJhAlUCYgJVAlYCZAJYAlUBZAJVAV8BZAJjAl4BZAJeAV8BZAJjAlcCZAJXAlgCZQJaAlcBZQJXAWEBZgJlAmEBZgJhAWIBZgJlAloCZgJaAlsCZwJcAlgBZwJYAWMBaAJeAloBaAJaAWUBaQJoAmUBaQJlAWYBaQJoAl4CaQJeAl8CagJjAl4BagJeAWcBbQJmAmIBbQJiAWoBbgJnAmMBbgJjAWsBbgJtAmYCbgJmAmcCcAJpAmYBcAJmAW4BcQJqAmcBcQJnAW8BcgJxAm8BcgJvAXABcgJxAmoCcgJqAmsCdQJtAmoBdQJqAXIBdQJ0AnEBdQJxAXIBdQJ0AmwCdQJsAm0CdgJuAmsBdgJrAXMBeQJwAm4BeQJuAXUBeQJ4Am8CeQJvAnACegJyAnABegJwAXcBewJ6AncBewJ3AXgBewJ6AnICewJyAnMCfAJ0AnEBfAJxAXkBfAJ7AngBfAJ4AXkBfAJ7AnMCfAJzAnQCfQJ2AnMBfQJzAXsBfgJ9AnsBfgJ7AXwBfgJ9AnYCfgJ2AncCgAJ5AnUBgAJ1AX4BgAJ/An0BgAJ9AX4BgAJ/AngCgAJ4AnkCgQJ+AnwBgQJ8AYMBggJ/An0BggJ9AYQBggKBAoMBggKDAYQBggKBAn4CggJ+An8CiQKEAoYBiQKGAYsBiQKIAoMCiQKDAoQCigKGAooBigKKAY8BiwKKAoYCiwKGAocCjwKJAosBjwKLAZEBjwKOApABjwKQAZEBjwKOAogCjwKIAokCkAKKAo8BkAKPAZUBkQKQApUBkQKVAZYBkQKQAooCkQKKAosCkgKRAosCkgKLAowClAKOApABlAKQAZcBlAKTAo0ClAKNAo4ClQKRApYBlQKWAZ0BlgKVApEClgKRApICmAKUApcBmAKXAZ4BmAKXApMCmAKTApQCmQKVAp0BmQKdAaMBmgKZAqMBmgKjAaQBmgKZApUCmgKVApYCnQKYAp4BnQKeAaUBnQKcApcCnQKXApgCngKaAqQBngKkAawBnwKeApoCnwKaApsCoQKdAqUBoQKlAa0BoQKgApwCoQKcAp0CogKeAqwBogKsAbQBowKiAp4CowKeAp8CpQKhAq0BpQKtAbUBpQKkAqACpQKgAqECpgKiArQBpgK0AbwBpwKmArwBpwK8Ab0BpwKmAqICpwKiAqMCqgKlArUBqgK1Ab4BqgKpAqQCqgKkAqUCqwKnAr0BqwK9AcYBrAKrAqcCrAKnAqgCrgKqAr4BrgK+AccBrgKtAqkCrgKpAqoCrwKuAscBrwLHAcgBsAKvAsgBsALIAckBsQKrAsYBsQLGAc8BsgKxAs8BsgLPAdABsgKxAqsCsgKrAqwCtQK0Aq0CtQKtAq4CtgK1Aq4CtgKuAq8CtwKwAskBtwLJAdEBtwK2Aq8CtwKvArACuAK3AtEBuALRAdIBuQK4AtIBuQLSAdMBugKyAtABugLQAdgBuwK6AtgBuwLYAdkBvQK8ArMCvQKzArQCvgK9ArQCvgK0ArUCvwK+ArUCvwK1ArYCwAK/ArYCwAK2ArcCwQLAArcCwQK3ArgCwgK5AtMBwgLTAdoBwgLBArgCwgK4ArkCwwLCAtoBwwLaAdsBxAK7AtkBxALZAeABxwLGArwCxwK8Ar0CyALHAr0CyAK9Ar4CyQLIAr4CyQK+Ar8CygLJAr8CygK/AsACywLKAsACywLAAsECzALLAsECzALBAsICzQLDAtsBzQLbAeEBzQLMAsICzQLCAsMCzgLEAuABzgLgAeYBzwLOAuYBzwLmAecBzwLOAsQCzwLEAsUC0QLQAsYC0QLGAscC0gLRAscC0gLHAsgC0wLSAsgC0wLIAskC1ALTAskC1ALJAsoC1QLUAsoC1QLKAssC1gLVAssC1gLLAswC1wLNAuEB1wLhAegB1wLWAswC1wLMAs0C2ALXAugB2ALoAekB2QLPAucB2QLnAewB3ALbAtAC3ALQAtEC3QLcAtEC3QLRAtIC3gLdAtIC3gLSAtMC3wLeAtMC3wLTAtQC4ALfAtQC4ALUAtUC4QLgAtUC4QLVAtYC4gLhAtYC4gLWAtcC4wLYAukB4wLpAe0B4wLiAtcC4wLXAtgC5ALZAuwB5ALsAfEB5QLkAvEB5QLxAfIB5QLkAtkC5QLZAtoC5wLmAtsC5wLbAtwC6ALnAtwC6ALcAt0C6QLoAt0C6QLdAt4C6gLpAt4C6gLeAt8C6wLqAt8C6wLfAuAC7ALrAuAC7ALgAuEC7QLsAuEC7QLhAuIC7gLjAu0B7gLtAfMB7gLtAuIC7gLiAuMC7wLuAvMB7wLzAfQB8ALlAvIB8ALyAfgB8gLxAuYC8gLmAucC8wLyAucC8wLnAugC9ALzAugC9ALoAukC9gL1Au0C9gLtAu4C9wLvAvQB9wL0AfkB9wL2Au4C9wLuAu8C+AL3AvkB+AL5AfoB+QLwAvgB+QL4Af4B+gL5Av4B+gL+Af8B/AL7AvEC/ALxAvIC/QL8AvIC/QLyAvMC/wL+AvYC/wL2AvcCAAP4AvoBAAP6AQACAAP/AvcCAAP3AvgCAQMAAwACAQMAAgECAgP6Av8BAgP/AQQCBwMBAwECBwMBAgUCBwMGAwADBwMAAwEDCAMHAwUCCAMFAgYCCQMCAwQCCQMEAggCCgMJAwgCCgMIAgkCDAMLAwMDDAMDAwQDDQMMAwQDDQMEAwUDDwMIAwYCDwMGAgoCDwMOAwcDDwMHAwgDEAMKAwkCEAMJAg0CEwMSAw4CEwMOAg8CEwMSAwsDEwMLAwwDFAMTAw8CFAMPAhACFAMTAwwDFAMMAw0DFQMPAwoCFQMKAhECFwMQAw0CFwMNAhQCGQMSAw4CGQMOAhYCGQMYAxUCGQMVAhYCGQMYAxEDGQMRAxIDGgMUAxACGgMQAhgCGwMVAxECGwMRAhkCHAMbAxkCHAMZAhoCHAMbAxUDHAMVAxYDHQMXAxQCHQMUAhsCHgMYAxUCHgMVAhwCHwMaAxgCHwMYAh8CIwMcAxoCIwMaAiACJAMdAxsCJAMbAiECJQMeAxwCJQMcAiICKAMfAx8CKAMfAiMCKgMpAyADKgMgAyEDKwMqAyEDKwMhAyIDLQMjAyACLQMgAiQCMAMkAyECMAMhAiUCMQMlAyICMQMiAiYCMgMxAyYCMgMmAicCMgMxAyUDMgMlAyYDMwMyAycCMwMnAigCNAMoAyMCNAMjAikCNAMzAygCNAMoAikCNAMzAycDNAMnAygDNgM1AykDNgMpAyoDNwM2AyoCNwMqAisCNwM2AyoDNwMqAysDOAM3AysDOAMrAywDOwMtAyQCOwMkAiwCPAM7AywCPAMsAi0CPAM7Ay0DPAMtAy4DPgMwAyUCPgMlAi4CPgM9Ay8DPgMvAzADQAM2AyoCQAMqAjMCQAM/AzICQAMyAjMCQAM/AzUDQAM1AzYDQQM3AysCQQMrAjQCQgNBAzQCQgM0AjUCQgNBAzcDQgM3AzgDRwNGAzkDRwM5AzoDSQM8Ay0CSQMtAjYCSgNJAzwDSgM8Az0DSwM+Ay4CSwMuAjcCSwNKAz0DSwM9Az4DTQM/AzICTQMyAjkCTQNMAzgCTQM4AjkCTgNCAzUCTgM1AjwCUANPA0MDUANDA0QDUQNQA0QDUQNEA0UDUwNSA0YDUwNGA0cDVANTA0cDVANHA0gDVQNJAzYCVQM2Aj0CVgNVAz0CVgM9Aj4CVgNVA0kDVgNJA0oDVwNLAzcCVwM3Aj8CVwNWAz4CVwM+Aj8CVwNWA0oDVwNKA0sDWANMAzgCWAM4AkACWQNYA0ACWQNAAkECWgNOAzwCWgM8AkMCXANbA0QCXANEAkUCXANbA08DXANPA1ADXQNcA0UCXQNFAkYCXQNcA1ADXQNQA1EDYANfA0cCYANHAkgCYANfA1IDYANSA1MDYQNgA0gCYQNIAkkCYQNgA1MDYQNTA1QDYgNZA0ECYgNBAksCZQNaA0MCZQNDAk0CZQNkA0wCZQNMAk0CZgNbA0QCZgNEAk4CZgNlA1oDZgNaA1sDZwNdA0YCZwNGAlACaANnA10DaANdA14DaQNfA0cCaQNHAlECaQNoA14DaQNeA18DagNhA0kCagNJAlMCbANiA0sCbANLAlQCbQNsA1QCbQNUAlUCbQNsA2IDbQNiA2MDbgNkA0wCbgNMAlYCbgNtA1UCbgNVAlYCbgNtA2MDbgNjA2QDcANmA04CcANOAlgCcANvA1cCcANXAlgCcANvA2UDcANlA2YDcQNnA1ACcQNQAloCcgNxA1oCcgNaAlsCcgNxA2cDcgNnA2gDcwNpA1ECcwNRAlwCcwNyA2gDcwNoA2kDdANqA1MCdANTAl4CdQN0A14CdQNeAl8CdQN0A2oDdQNqA2sDdgNvA1cCdgNXAmMCeQNyA1sCeQNbAmYCegNzA1wCegNcAmcCegN5A2YCegNmAmcCfAN1A18CfANfAmkCfQN2A2MCfQNjAmoCfgN9A2oCfgNqAmsCfgN9A3YDfgN2A3cDgQOAA2wCgQNsAm0CgQOAA3gDgQN4A3kDggOBA20CggNtAm4CggOBA3kDggN5A3oDhQN8A2kChQNpAnAChQOEA28ChQNvAnAChQOEA3sDhQN7A3wDhgN+A2sChgNrAnIChwOGA3IChwNyAnMChwOGA34DhwN+A38DiAOAA2wCiANsAnQCiAOHA3MCiANzAnQCiAOHA38DiAN/A4ADiQOCA24CiQNuAnYCigOJA3YCigN2AncCigOJA4IDigOCA4MDiwOEA28CiwNvAngCjAOKA3cCjAN3An4CjQOLA3gCjQN4An8CjQOMA34CjQN+An8CjQOMA4oDjQOKA4sDkwOPA4MCkwODAogCkwOSA44DkwOOA48DlAOQA4cClAOHAosClQOUA4sClQOLAowClQOUA5ADlQOQA5EDlwOTA4gClwOIAo4ClwOWA40ClwONAo4ClwOWA5IDlwOSA5MDmAOVA4wCmAOMApICmwOWA40CmwONApMCnAOYA5ICnAOSApYCnQOcA5gDnQOYA5kDnwObA5MCnwOTApcCnwOeA5oDnwOaA5sDoAOcA5YCoAOWApoCoQOgA5oCoQOaApsCoQOgA5wDoQOcA50DowOfA5cCowOXApwCowOiA54DowOeA58DpAOhA5sCpAObAp8CpgOjA5wCpgOcAqACpgOlA6IDpgOiA6MDpwOkA58CpwOfAqMCqgOmA6ACqgOgAqQCqgOpA6UDqgOlA6YDqwOnA6MCqwOjAqcCrAOrA6cCrAOnAqgCrAOrA6cDrAOnA6gDrgOqA6QCrgOkAqkCrgOtA6kDrgOpA6oDrwOsA6gCrwOoAqwCsQOuA6kCsQOpAq0CsQOwA60DsQOtA64DsgOvA6wCsgOsArICtQOxA60CtQOtArQCtQO0A7MCtQOzArQCtQO0A7ADtQOwA7EDtgOyA7ICtgOyAroCtwO2A7oCtwO6ArsCtwO2A7IDtwOyA7MDuQO0A7MCuQOzArwCugO3A7sCugO7AsQCuwO6A8QCuwPEAsUCvQO5A7wCvQO8AsYCvQO8A7gDvQO4A7kDvgO7A8UCvgPFAs8CwAO9A8YCwAPGAtACwAO/A7wDwAO8A70DwQO+A88CwQPPAtkCwgPBA9kCwgPZAtoCxAPAA9ACxAPQAtsCxAPDA78DxAO/A8ADxQPCA9oCxQPaAuUCxwPEA9sCxwPbAuYCxwPGA8MDxwPDA8QDyQPIA+kCyQPpAuoCygPJA+oCygPqAusCywPKA+sCywPrAuwCzAPLA+wCzAPsAu0CzQPFA+UCzQPlAvACzwPHA+YCzwPmAvECzwPOA8YDzwPGA8cD0QPIA+kC0QPpAvQC0QPQA/MC0QPzAvQC0gPRA8gD0gPIA8kD0wPSA8kD0wPJA8oD1APTA8oD1APKA8sD1QPMA+0C1QPtAvUC1QPUA8sD1QPLA8wD1gPVA/UC1gP1AvYC1wPNA/AC1wPwAvkC2APXA/kC2AP5AvoC2gPPA/EC2gPxAvsC2gPZA84D2gPOA88D2wPaA/sC2wP7AvwC3APQA/MC3APzAv0C3APbA/wC3AP8Av0C3QPcA9AD3QPQA9ED3gPdA9ED3gPRA9ID3wPeA9ID3wPSA9MD4APfA9MD4APTA9QD4QPgA9QD4QPUA9UD4gPWA/YC4gP2Av4C4gPhA9UD4gPVA9YD4wPiA/4C4wP+Av8C5APjA/8C5AP/AgAD5QPYA/oC5QP6AgID5wPmAwMD5wMDAwQD5wPmA9kD5wPZA9oD6APnAwQD6AMEAwUD6APnA9oD6APaA9sD6QPoA9sD6QPbA9wD6gPpA9wD6gPcA90D6wPqA90D6wPdA94D7APrA94D7APeA98D7QPsA98D7QPfA+AD7gPtA+AD7gPgA+ED7wPuA+ED7wPhA+ID8APvA+ID8APiA+MD8QPkAwAD8QMAAwYD8QPwA+MD8QPjA+QD8gPxAwYD8gMGAwcD8wPlAwID8wMCAwkD9APzAwkD9AMJAwoD9QPmAwMD9QMDAwsD9gPoAwUD9gMFAw0D9wP2A+gD9wPoA+kD+AP3A+kD+APpA+oD+QP4A+oD+QPqA+sD+gP5A+sD+gPrA+wD+wP6A+wD+wPsA+0D/AP7A+0D/APtA+4D/QP8A+4D/QPuA+8D/gP9A+8D/gPvA/AD/wP+A/AD/wPwA/EDAATyAwcDAAQHAw4DAAT/A/EDAATxA/IDAQQABA4DAQQOAw8DAwT0AwoDAwQKAxADAwQCBPMDAwTzA/QDBQT1AwsDBQQLAxIDBQQEBBEDBQQRAxIDBgT2Aw0DBgQNAxQDBwQGBPYDBwT2A/cDCAQHBPcDCAT3A/gDCQQIBPgDCQT4A/kDCgQJBPkDCgT5A/oDCwQKBPoDCwT6A/sDDAQLBPsDDAT7A/wDDQQMBPwDDQT8A/0DDgQNBP0DDgT9A/4DDwQOBP4DDwT+A/8DEAQPBP8DEAT/AwAEEQQBBA8DEQQPAxUDEQQQBAAEEQQABAEEEgQRBBUDEgQVAxYDFQQDBBADFQQQAxcDFQQUBAIEFQQCBAMEFgQEBBEDFgQRAxgDFwQWBAQEFwQEBAUEGAQGBBQDGAQUAxoDGQQYBAYEGQQGBAcEGgQZBAcEGgQHBAgEGwQaBAgEGwQIBAkEHAQbBAkEHAQJBAoEHQQcBAoEHQQKBAsEHgQdBAsEHgQLBAwEHwQeBAwEHwQMBA0EIAQfBA0EIAQNBA4EIQQgBA4EIQQOBA8EIgQhBA8EIgQPBBAEIwQiBBAEIwQQBBEEJAQSBBYDJAQWAxwDJQQkBBIEJQQSBBMEJgQlBBMEJgQTBBQEJwQVBBcDJwQXAx0DJwQmBBQEJwQUBBUEKAQWBBgDKAQYAx4DKQQoBBYEKQQWBBcEKwQYBBoDKwQaAx8DLQQsBCADLQQgAyEDLQQsBBkELQQZBBoELgQtBCEDLgQhAyIDLgQtBBoELgQaBBsELwQuBBsELwQbBBwEMQQwBB0EMQQdBB4EMgQxBB4EMgQeBB8ENAQzBCAENAQgBCEENQQ0BCEENQQhBCIENgQ1BCIENgQiBCMENwQkBBwDNwQcAyMDOAQ3BCQEOAQkBCUEOQQ4BCUEOQQlBCYEOgQnBB0DOgQdAyQDOgQ5BCYEOgQmBCcEOwQoBB4DOwQeAyUDPAQ7BCUDPAQlAyYDPAQ7BCgEPAQoBCkEPQQ8BCkEPQQpBCoEPgQrBB8DPgQfAygDPgQ9BCcDPgQnAygDPgQ9BCoEPgQqBCsEPwQsBCADPwQgAykDQAQuBCIDQAQiAysDQQRABCsDQQQrAywDQQRABC4EQQQuBC8EQwRCBDAEQwQwBDEERARDBDEERAQxBDIERgRFBDMERgQzBDQERwRGBDQERwQ0BDUESARHBDUESAQ1BDYESQQ3BCMDSQQjAy0DSgRJBC0DSgQtAy4DSgRJBDcESgQ3BDgESwRKBDgESwQ4BDkETAQ6BCQDTAQkAzADTARLBC8DTAQvAzADTARLBDkETAQ5BDoETQQ8BCYDTQQmAzIDTgQ9BCcDTgQnAzMDTgRNBDIDTgQyAzMDTgRNBDwETgQ8BD0ETwQ/BCkDTwQpAzUDUARBBCwDUAQsAzgDUgRRBEIEUgRCBEMEUwRSBEMEUwRDBEQEVQRUBEUEVQRFBEYEVgRVBDkDVgQ5AzoDVgRVBEYEVgRGBEcEVwRWBEcEVwRHBEgEWARKBC4DWAQuAzwDWQRLBC8DWQQvAz0DWQRYBDwDWQQ8Az0DWQRYBEoEWQRKBEsEWgRPBDUDWgQ1Az8DWwRQBDgDWwQ4A0IDXARbBFAEXARQBFEEXQRcBEMDXQRDA0QDXQRcBFEEXQRRBFIEXgRdBEQDXgREA0UDXgRdBFIEXgRSBFMEXwReBFMEXwRTBFQEYARVBDkDYAQ5A0YDYARfBFQEYARUBFUEYQRWBDoDYQQ6A0cDYgRhBEcDYgRHA0gDYgRhBFYEYgRWBFcEZARaBD8DZAQ/A00DZARjBEwDZARMA00DZgRbBEIDZgRCA04DZwRcBEMDZwRDA08DZwRmBFsEZwRbBFwEaAReBEUDaARFA1EDaQRoBF4EaQReBF8EagRgBEYDagRGA1IDagRpBF8EagRfBGAEawRiBEgDawRIA1QDbQRjBEwDbQRMA1gDbgRtBFgDbgRYA1kDbgRtBGMEbgRjBGQEcARmBE4DcAROA1oDcARvBGUEcARlBGYEcQRnBE8DcQRPA1sDcQRwBFoDcQRaA1sDcQRwBGYEcQRmBGcEcgRoBFEDcgRRA10DcwRyBF0DcwRdA14DcwRyBGgEcwRoBGkEdARqBFIDdARSA18DdARzBF4DdAReA18DdARzBGkEdARpBGoEdQRrBFQDdQRUA2EDdgR1BGsEdgRrBGwEdwRuBFkDdwRZA2IDeAR3BGIDeARiA2MDeQR4BGMDeQRjA2QDegR5BGQDegRkA2UDegR5BG8EegRvBHAEfQR1BGEDfQRhA2oDfgR9BGoDfgRqA2sDfgR9BHUEfgR1BHYEfwR6BGUDfwRlA28DgwSCBHIDgwRyA3MDgwSCBHsEgwR7BHwEhQR+BGsDhQRrA3UDhQSEBH0EhQR9BH4EhgR/BG8DhgRvA3YDhwSGBHYDhwR2A3cDhwSGBH8EhwR/BIAEigSCBHIDigRyA3kDigSJBHgDigR4A3kDigSJBIEEigSBBIIEiwSDBHMDiwRzA3oDjgSFBHUDjgR1A3wDjgSNBHsDjgR7A3wDjgSNBIQEjgSEBIUEjwSHBHcDjwR3A34DkASPBH4DkAR+A38DkASPBIcEkASHBIgEkQSJBHgDkQR4A4ADkQSQBH8DkQR/A4ADkQSQBIgEkQSIBIkEkgSLBHoDkgR6A4IDkwSSBIIDkwSCA4MDkwSSBIsEkwSLBIwElASNBHsDlAR7A4QDlASTBIwElASMBI0ElQSTBIMDlQSDA4oDlgSUBIQDlgSEA4sDlgSVBIoDlgSKA4sDlgSVBJMElgSTBJQEmwSXBI4DmwSOA5IDnASaBJEDnASRA5UDngSbBJIDngSSA5YDnwScBJUDnwSVA5gDoASfBJgDoASYA5kDogSeBJYDogSWA5sDogShBJoDogSaA5sDogShBJ0EogSdBJ4EowSgBJkDowSZA50DpAShBJoDpASaA54DpQSjBJ0DpQSdA6EDpgSkBJ4DpgSeA6IDpwSlBKEDpwShA6QDqQSmBKIDqQSiA6UDqgSnBKQDqgSkA6cDqwSqBKcDqwSnA6gDqwSqBKcEqwSnBKgErASpBKUDrASlA6kDrQSrBKgDrQSoA6wDrgSsBKkDrgSpA60DrwStBKwDrwSsA68DsQSuBK0DsQStA7ADsgSvBK8DsgSvA7IDswSyBLIDswSyA7MDtQSxBLADtQSwA7QDtQS0BLAEtQSwBLEEtgSzBLMDtgSzA7cDuAS1BLQDuAS0A7kDuAS3BLgDuAS4A7kDuAS3BLQEuAS0BLUEuQS2BLcDuQS3A7oDugS5BLoDugS6A7sDuwS3BLgDuwS4A7wDvAS6BLsDvAS7A74DvQS7BLwDvQS8A78DvgS8BL4DvgS+A8EDvwS+BMEDvwTBA8IDwAS9BL8DwAS/A8MDwgS/BMIDwgTCA8UDwgTBBL4EwgS+BL8EwwTABMMDwwTDA8YDxQTCBMUDxQTFA80DxQTEBMEExQTBBMIExwTDBMYDxwTGA84DyQTFBM0DyQTNA9cDyQTIBMQEyQTEBMUEygTJBNcDygTXA9gDzATHBM4DzATOA9kDzATLBMYEzATGBMcEzgTNBMgEzgTIBMkEzwTKBNgDzwTYA+UDzwTOBMkEzwTJBMoE0QTMBNkD0QTZA+YD0QTQBMsE0QTLBMwE0wTSBM0E0wTNBM4E1ATPBOUD1ATlA/MD1ATTBM4E1ATOBM8E1gTRBOYD1gTmA/UD1gTVBNAE1gTQBNEE2ATXBNIE2ATSBNME2QTUBPMD2QTzAwIE2QTYBNME2QTTBNQE2gTWBPUD2gT1AwUE3ATbBBEE3AQRBBIE3QTcBBIE3QQSBBME3QTcBNcE3QTXBNgE3gTZBAIE3gQCBBQE3gTdBBME3gQTBBQE3gTdBNgE3gTYBNkE3wTaBAUE3wQFBBcE4gThBBgE4gQYBBkE5ATjBBwE5AQcBB0E5gTlBB8E5gQfBCAE5wTbBBEE5wQRBCME6ATfBBcE6AQXBCkE6QToBCkE6QQpBCoE6QToBN8E6QTfBOAE6gThBBgE6gQYBCsE6gTpBCoE6gQqBCsE6gTpBOAE6gTgBOEE6wTiBBkE6wQZBCwE7ATjBBwE7AQcBC8E7QTkBB0E7QQdBDAE7QTsBOME7QTjBOQE7gTlBB8E7gQfBDIE7wTmBCAE7wQgBDME7wTuBOUE7wTlBOYE8ATnBCME8AQjBDYE8QTrBCwE8QQsBD8E8gTsBC8E8gQvBEEE8wTtBDAE8wQwBEIE8wTyBOwE8wTsBO0E9ATuBDIE9AQyBEQE9QTvBDME9QQzBEUE9QT0BO4E9QTuBO8E9gTwBDYE9gQ2BEgE9wTxBD8E9wQ/BE8E+QTyBEEE+QRBBFAE+gTzBEIE+gRCBFEE+gT5BFAE+gRQBFEE+gT5BPIE+gTyBPME+wT0BEQE+wREBFME/AT1BEUE/ARFBFQE/AT7BFME/ARTBFQE/AT7BPQE/AT0BPUE/QT2BEgE/QRIBFcE/gT3BE8E/gRPBFoEAQUABfgEAQX4BPkEAgX9BFcEAgVXBGIEAwX+BFoEAwVaBGQEBAUDBf4EBAX+BP8EBgUFBWUEBgVlBGYEBgUFBQAFBgUABQEFBwUCBWIEBwViBGsECAUHBWsECAVrBGwECQUDBWQECQVkBG4ECgUJBQMFCgUDBQQFCwUFBWUECwVlBG8ECwUKBQQFCwUEBQUFDAUGBWYEDAVmBHAEEgUIBWwEEgVsBHYEEgURBQcFEgUHBQgFEwUJBW4EEwVuBHcEFAUTBXcEFAV3BHgEFAUTBQkFFAUJBQoFFQULBW8EFQVvBHkEFQUUBXgEFQV4BHkEFQUUBQoFFQUKBQsFFgUMBXAEFgVwBHoEFwUWBQwFFwUMBQ0FGQUYBQ4FGQUOBQ8FGgUZBXsEGgV7BHwEGgUZBQ8FGgUPBRAFHQUSBXYEHQV2BH4EHQUcBX0EHQV9BH4EHQUcBREFHQURBRIFHgUWBXoEHgV6BH8EHwUeBX8EHwV/BIAEHwUeBRYFHwUWBRcFIgUZBXsEIgV7BIIEIgUhBYEEIgWBBIIEIgUhBRgFIgUYBRkFIwUaBXwEIwV8BIMEJAUjBRoFJAUaBRsFJQUcBX0EJQV9BIQEJQUkBRsFJQUbBRwFJgUfBYAEJgWABIcEJwUmBYcEJwWHBIgEJwUmBR8FJwUfBSAFKAUhBYEEKAWBBIkEKAUnBYgEKAWIBIkEKAUnBSAFKAUgBSEFKQUjBYMEKQWDBIsEKgUpBYsEKgWLBIwEKgUpBSMFKgUjBSQFKwUlBYQEKwWEBI0EKwUqBYwEKwWMBI0EKwUqBSQFKwUkBSUFLwUsBZcELwWXBJsEMAUuBZoEMAWaBJwEMgUvBZsEMgWbBJ4EMgUxBZ0EMgWdBJ4EMwUwBZwEMwWcBJ8ENAUzBZ8ENAWfBKAENQUxBZ0ENQWdBKEENgU0BaAENgWgBKMENwU1BaEENwWhBKQEOAU2BaMEOAWjBKUEOQU3BaQEOQWkBKYEOgU4BaUEOgWlBKcEOwU6BacEOwWnBKgEPAU5BaYEPAWmBKkEPgU7BagEPgWoBKsEPgU9BToFPgU6BTsFPwU8BakEPwWpBKwEQAU+BasEQAWrBK0EQQU/BawEQQWsBK4EQgVABa0EQgWtBK8ERAVBBa4ERAWuBLEERAVDBbAERAWwBLEERQVCBa8ERQWvBLIERgVFBbIERgWyBLMERwVDBbAERwWwBLQESAVHBUMFSAVDBUQFSgVGBbMESgWzBLYESgVJBUUFSgVFBUYFSwVHBbQESwW0BLcETAVKBbYETAW2BLkETQVMBbkETQW5BLoETgVLBbcETgW3BLsEUAVNBboEUAW6BLwEUAVPBUwFUAVMBU0FUQVOBbsEUQW7BL0EUwVQBbwEUwW8BL4EUwVSBU8FUwVPBVAFVAVRBb0EVAW9BMAEVgVTBb4EVgW+BMEEVgVVBVIFVgVSBVMFVwVUBcAEVwXABMMEWQVWBcEEWQXBBMQEWQVYBVUFWQVVBVYFWwVXBcMEWwXDBMcEWwVaBcYEWwXGBMcEXQVZBcQEXQXEBMgEXQVcBVgFXQVYBVkFXgVaBcYEXgXGBMsEXwVeBVoFXwVaBVsFYQVdBcgEYQXIBM0EYQVgBVwFYQVcBV0FYgVeBcsEYgXLBNAEYwViBV4FYwVeBV8FZQVhBc0EZQXNBNIEZQVkBWAFZQVgBWEFZgViBdAEZgXQBNUEZwVmBdUEZwXVBNYEZwVmBWIFZwViBWMFaAVlBdIEaAXSBNcEaQVnBdYEaQXWBNoEbQVoBdcEbQXXBNwEbQVsBdsEbQXbBNwEbgVpBdoEbgXaBN8EbwVuBd8EbwXfBOAEbwVuBWkFbwVpBWoFcAVvBeAEcAXgBOEEcAVvBWoFcAVqBWsFcQVwBeEEcQXhBOIEcgVsBdsEcgXbBOcEcwVxBeIEcwXiBOsEdAVyBecEdAXnBPAEdQVzBesEdQXrBPEEeQV0BfAEeQXwBPYEegV1BfEEegXxBPcEewV6BXUFewV1BXYFfQV8BfgEfQX4BPkEfQV8BXcFfQV3BXgFgQV5BfYEgQX2BP0EggV6BfcEggX3BP4EgwWCBf4EgwX+BP8EgwWCBXoFgwV6BXsFhAV8BfgEhAX4BAAFhAWDBXsFhAV7BXwFhQV9BfkEhQX5BAEFhgWFBX0FhgV9BX4FiAWHBX8FiAV/BYAFigWBBf0EigX9BAIFiwWDBf8EiwX/BAQFjAWEBQAFjAUABQUFjAWLBQQFjAUEBQUFjAWLBYMFjAWDBYQFjQWFBQEFjQUBBQYFjgWNBYUFjgWFBYYFkAWPBYcFkAWHBYgFkQWQBYgFkQWIBYkFkgWKBQIFkgUCBQcFkwWNBQYFkwUGBQwFlAWTBQwFlAUMBQ0FlAWTBY0FlAWNBY4FlwWWBQ4FlwUOBQ8FlwWWBY8FlwWPBZAFmAWXBQ8FmAUPBRAFmAWXBZAFmAWQBZEFmgWSBQcFmgUHBREFmwWUBQ0FmwUNBRcFnAWbBZQFnAWUBZUFnQWWBQ4FnQUOBRgFnQWcBZUFnQWVBZYFngWYBRAFngUQBRoFnwWeBRoFnwUaBRsFnwWeBZgFnwWYBZkFoAWaBREFoAURBRwFoAWfBRsFoAUbBRwFoAWfBZkFoAWZBZoFoQWbBRcFoQUXBR8FogWhBR8FogUfBSAFogWhBZsFogWbBZwFowWdBRgFowUYBSEFowWiBSAFowUgBSEFowWiBZwFowWcBZ0FqAWkBSwFqAUsBS8FqQWoBaQFqQWkBaUFqwWnBS4FqwUuBTAFqwWqBaYFqwWmBacFrQWoBS8FrQUvBTIFrQWsBTEFrQUxBTIFrgWrBTAFrgUwBTMFrwWuBTMFrwUzBTQFsAWsBTEFsAUxBTUFsQWwBawFsQWsBa0FswWvBTQFswU0BTYFswWyBa4FswWuBa8FtAWwBTUFtAU1BTcFtQWzBTYFtQU2BTgFtgW0BTcFtgU3BTkFtwW1BTgFtwU4BToFuAW2BTkFuAU5BTwFuQW3BToFuQU6BT0FugW5BT0FugU9BT4FuwW4BTwFuwU8BT8FvQW6BT4FvQU+BUAFvQW8BbkFvQW5BboFvgW7BT8FvgU/BUEFwAW9BUAFwAVABUIFwAW/BbwFwAW8Bb0FwQW+BUEFwQVBBUQFwgXABUIFwgVCBUUFxAXBBUQFxAVEBUgFxAXDBUcFxAVHBUgFxQXCBUUFxQVFBUkFxgXFBUkFxgVJBUoFxwXDBUcFxwVHBUsFyAXHBcMFyAXDBcQFygXGBUoFygVKBUwFygXJBcUFygXFBcYFywXHBUsFywVLBU4FzAXLBccFzAXHBcgFzgXKBUwFzgVMBU8FzgXNBckFzgXJBcoFzwXLBU4FzwVOBVEF0AXPBcsF0AXLBcwF0gXOBU8F0gVPBVIF0gXRBc0F0gXNBc4F0wXPBVEF0wVRBVQF1AXTBc8F1AXPBdAF1gXSBVIF1gVSBVUF1gXVBdEF1gXRBdIF1wXTBVQF1wVUBVcF2AXXBdMF2AXTBdQF2QXWBVUF2QVVBVgF2gXXBVcF2gVXBVsF2wXaBdcF2wXXBdgF3AXZBVgF3AVYBVwF3QXaBVsF3QVbBV8F3gXdBdoF3gXaBdsF3wXcBVwF3wVcBWAF4AXdBV8F4AVfBWMF4QXgBd0F4QXdBd4F4gXfBWAF4gVgBWQF4wXiBWQF4wVkBWUF5AXgBWMF5AVjBWcF5QXkBeAF5QXgBeEF6AXjBWUF6AVlBWgF6AXnBeIF6AXiBeMF6QXkBWcF6QVnBWkF6gXpBWkF6gVpBWoF6gXpBeQF6gXkBeUF6wXqBWoF6wVqBWsF6wXqBeUF6wXlBeYF7gXoBWgF7gVoBW0F7gXtBWwF7gVsBW0F7gXtBecF7gXnBegF7wXrBWsF7wVrBXAF8AXvBXAF8AVwBXEF8AXvBesF8AXrBewF8wXtBWwF8wVsBXIF9AXwBXEF9AVxBXMF9QX0BfAF9QXwBfEF/QXzBXIF/QVyBXQF/QX8BfIF/QXyBfMF/gX0BXMF/gVzBXUF/wX+BXUF/wV1BXYF/wX+BfQF/wX0BfUFAAb/BfUFAAb1BfYFAQYABncFAQZ3BXgFAQYABvYFAQb2BfcFAgYBBvcFAgb3BfgFBQYEBvkFBQb5BfoFBgYFBvoFBgb6BfsFBwYGBvsFBwb7BfwFCAb9BXQFCAZ0BXkFCAYHBvwFCAb8Bf0FCQb/BXYFCQZ2BXsFCgYABncFCgZ3BXwFCgYJBnsFCgZ7BXwFCgYJBv8FCgb/BQAGCwYBBngFCwZ4BX0FDAYLBn0FDAZ9BX4FDAYLBgEGDAYBBgIGDgYNBgMGDgYDBgQGDwYOBn8FDwZ/BYAFDwYOBgQGDwYEBgUGEAYPBgUGEAYFBgYGEQYQBgYGEQYGBgcGEgYIBnkFEgZ5BYEFEgYRBgcGEgYHBggGEwYMBn4FEwZ+BYYFFAYTBgwGFAYMBg0GFQYOBn8FFQZ/BYcFFQYUBg0GFQYNBg4GFgYPBoAFFgaABYgFFwYWBogFFwaIBYkFFwYWBg8GFwYPBhAGGAYXBhAGGAYQBhEGGQYSBoEFGQaBBYoFGQYYBhEGGQYRBhIGGgYTBoYFGgaGBY4FGwYaBhMGGwYTBhQGHAYVBocFHAaHBY8FHAYbBhQGHAYUBhUGHQYXBokFHQaJBZEFHgYdBhcGHgYXBhgGHwYZBooFHwaKBZIFHwYeBhgGHwYYBhkGIAYaBo4FIAaOBZQFIQYgBpQFIQaUBZUFIQYgBhoGIQYaBhsGIgYcBo8FIgaPBZYFIgYhBpUFIgaVBZYFIgYhBhsGIgYbBhwGIwYdBpEFIwaRBZgFJAYjBpgFJAaYBZkFJAYjBh0GJAYdBh4GJQYfBpIFJQaSBZoFJQYkBpkFJQaZBZoFJQYkBh4GJQYeBh8GKwYmBqUFKwalBakFKwYqBqgFKwaoBakFLAYrBiYGLAYmBicGLQYpBqYFLQamBaoFLgYtBqoFLgaqBasFLwYqBqgFLwaoBa0FMAYvBioGMAYqBisGMgYuBqsFMgarBa4FMgYxBi0GMgYtBi4GNAYvBq0FNAatBbEFNAYzBrAFNAawBbEFNQY0Bi8GNQYvBjAGNgYyBq4FNgauBbIFNwY2BrIFNwayBbMFOAYzBrAFOAawBbQFOQY4BjMGOQYzBjQGOwY3BrMFOwazBbUFOwY6BjYGOwY2BjcGPAY4BrQFPAa0BbYFPQY8BjgGPQY4BjkGPwY7BrUFPwa1BbcFPwY+BjoGPwY6BjsGQAY8BrYFQAa2BbgFQQZABjwGQQY8Bj0GQwY/BrcFQwa3BbkFQwZCBj4GQwY+Bj8GRAZABrgFRAa4BbsFRQZEBkAGRQZABkEGRwZDBrkFRwa5BbwFRwZGBkIGRwZCBkMGSAZEBrsFSAa7Bb4FSQZIBkQGSQZEBkUGSwZHBrwFSwa8Bb8FSwZKBkYGSwZGBkcGTAZLBr8FTAa/BcAFTQZIBr4FTQa+BcEFTgZNBkgGTgZIBkkGUAZMBsAFUAbABcIFUAZPBksGUAZLBkwGUQZNBsEFUQbBBcQFUgZRBk0GUgZNBk4GVAZQBsIFVAbCBcUFVAZTBk8GVAZPBlAGVQZRBsQFVQbEBcgFVgZVBlEGVgZRBlIGWQZUBsUFWQbFBckFWQZYBlMGWQZTBlQGWgZVBsgFWgbIBcwFWwZaBlUGWwZVBlYGXAZbBlYGXAZWBlcGXgZZBskFXgbJBc0FXgZdBlgGXgZYBlkGXwZaBswFXwbMBdAFYAZfBloGYAZaBlsGYQZgBlsGYQZbBlwGYwZeBs0FYwbNBdEFYwZiBl0GYwZdBl4GZAZfBtAFZAbQBdQFZQZkBl8GZQZfBmAGZgZlBmAGZgZgBmEGaAZjBtEFaAbRBdUFaAZnBmIGaAZiBmMGaQZoBtUFaQbVBdYFagZkBtQFagbUBdgFawZqBmQGawZkBmUGbAZrBmUGbAZlBmYGbgZtBmcGbgZnBmgGbwZpBtYFbwbWBdkFbwZuBmgGbwZoBmkGcAZqBtgFcAbYBdsFcQZwBmoGcQZqBmsGcgZxBmsGcgZrBmwGdAZzBm0GdAZtBm4GdQZvBtkFdQbZBdwFdQZ0Bm4GdQZuBm8GdgZwBtsFdgbbBd4FdwZ2BnAGdwZwBnEGeAZ3BnEGeAZxBnIGewZ6BnMGewZzBnQGfAZ1BtwFfAbcBd8FfAZ7BnQGfAZ0BnUGfQZ2Bt4FfQbeBeEFfgZ9BnYGfgZ2BncGfwZ+BncGfwZ3BngGgAZ/BngGgAZ4BnkGggZ8Bt8FggbfBeIFggaBBnsGggZ7BnwGgwZ9BuEFgwbhBeUFhAaDBuUFhAblBeYFhAaDBn0GhAZ9Bn4GhQaEBn4GhQZ+Bn8GhgaFBn8GhgZ/BoAGiQaCBuIFiQbiBecFiQaIBoEGiQaBBoIGigaEBuYFigbmBesFiwaKBusFiwbrBewFiwaKBoQGiwaEBoUGjAaLBoUGjAaFBoYGjwaOBocGjwaHBogGkAaJBucFkAbnBe0FkAaPBogGkAaIBokGkQaLBuwFkQbsBfAFkgaRBvAFkgbwBfEFkgaRBosGkgaLBowGmAaXBo0GmAaNBo4GmQaYBo4GmQaOBo8GmgaQBu0FmgbtBfMFmgaZBvIFmgbyBfMFmgaZBo8GmgaPBpAGmwaSBvEFmwbxBfUFnAabBvUFnAb1BfYFnAabBpIGnAaSBpMGnQacBvYFnQb2BfcFnQacBpMGnQaTBpQGngadBvcFngb3BfgFngadBpQGngaUBpUGoQagBvkFoQb5BfoFoQagBpYGoQaWBpcGogahBvoFogb6BfsFogahBpcGogaXBpgGowaZBvIFowbyBfwFowaiBvsFowb7BfwFowaiBpgGowaYBpkGpAaeBvgFpAb4BQIGpQakBp4GpQaeBp8GpgagBvkFpgb5BQQGpgalBgMGpgYDBgQGpgalBp8GpgafBqAGpwakBgIGpwYCBgwGqAalBgMGqAYDBg0GqAanBgwGqAYMBg0GqAanBqQGqAakBqUGsAapBicGsAYnBiwGsAavBisGsAYrBiwGsQawBqkGsQapBqoGsgaxBqoGsgaqBqsGswayBqsGswarBqwGtAazBqwGtAasBq0GtQauBikGtQYpBi0GtQa0Bq0GtQatBq4GtgavBisGtgYrBjAGtwa2Bq8GtwavBrAGuAa3BrAGuAawBrEGuga5BrMGugazBrQGuwa1Bi0GuwYtBjEGuwa6BrQGuwa0BrUGvAa7BjEGvAYxBjIGvga2BjAGvgYwBjUGvga9BjQGvgY0BjUGvwa+BrYGvwa2BrcGwQbABroGwQa6BrsGwga8BjIGwgYyBjYGwgbBBrsGwga7BrwGwwa9BjQGwwY0BjkGxAbDBr0GxAa9Br4GxQbEBr4GxQa+Br8GxwbGBsAGxwbABsEGyAbCBjYGyAY2BjoGyAbHBsEGyAbBBsIGyQbDBjkGyQY5Bj0GygbJBsMGygbDBsQGywbKBsQGywbEBsUGzQbIBjoGzQY6Bj4GzQbMBscGzQbHBsgGzgbJBj0GzgY9BkEGzwbOBskGzwbJBsoG0AbPBsoG0AbKBssG0gbNBj4G0gY+BkIG0gbRBswG0gbMBs0G0wbOBkEG0wZBBkUG1AbTBs4G1AbOBs8G1QbUBs8G1QbPBtAG2AbSBkIG2AZCBkYG2AbXBtEG2AbRBtIG2QbTBkUG2QZFBkkG2gbZBtMG2gbTBtQG2wbaBtQG2wbUBtUG3wbeBtYG3wbWBtcG4AbYBkYG4AZGBkoG4AbfBtcG4AbXBtgG4QbgBkoG4QZKBksG4gbZBkkG4gZJBk4G4wbiBtkG4wbZBtoG5AbjBtoG5AbaBtsG5QbkBtsG5QbbBtwG6AbnBt0G6AbdBt4G6QboBt4G6QbeBt8G6gbpBt8G6gbfBuAG6wbhBksG6wZLBk8G6wbqBuAG6wbgBuEG7AbiBk4G7AZOBlIG7QbsBuIG7QbiBuMG7gbtBuMG7gbjBuQG7wbuBuQG7wbkBuUG8AbvBuUG8AblBuYG8QbwBuYG8QbmBucG8gbxBucG8gbnBugG8wbyBugG8wboBukG9AbzBukG9AbpBuoG9QbrBk8G9QZPBlMG9Qb0BuoG9QbqBusG9gbsBlIG9gZSBlYG9wb2BlYG9wZWBlcG9wb2BuwG9wbsBu0G+Ab3Bu0G+AbtBu4G+Qb4Bu4G+QbuBu8G+gb5Bu8G+gbvBvAG+wb6BvAG+wbwBvEG/Ab7BvEG/AbxBvIG/Qb8BvIG/QbyBvMG/gb9BvMG/gbzBvQG/wb1BlMG/wZTBlgG/wb+BvQG/wb0BvUGAAf3BlcGAAdXBlwGAQcAB/cGAQf3BvgGAgcBB/gGAgf4BvkGAwcCB/kGAwf5BvoGBAcDB/oGBAf6BvsGBQcEB/sGBQf7BvwGBgcFB/wGBgf8Bv0GBwcGB/0GBwf9Bv4GCAf/BlgGCAdYBl0GCAcHB/4GCAf+Bv8GCQcAB1wGCQdcBmEGCgcJBwAHCgcABwEHCwcKBwEHCwcBBwIHDAcLBwIHDAcCBwMHDQcMBwMHDQcDBwQHDgcNBwQHDgcEBwUHDwcOBwUHDwcFBwYHEAcPBwYHEAcGBwcHEQcIB10GEQddBmIGEQcQBwcHEQcHBwgHEgcJB2EGEgdhBmYGEwcSBwkHEwcJBwoHFAcTBwoHFAcKBwsHFQcUBwsHFQcLBwwHFgcVBwwHFgcMBw0HFwcWBw0HFwcNBw4HGAcXBw4HGAcOBw8HGQcYBw8HGQcPBxAHGgcRB2IGGgdiBmcGGgcZBxAHGgcQBxEHGwcSB2YGGwdmBmwGHAcbBxIHHAcSBxMHHQccBxMHHQcTBxQHHgcdBxQHHgcUBxUHHwceBxUHHwcVBxYHIAcfBxYHIAcWBxcHIQcgBxcHIQcXBxgHIgchBxgHIgcYBxkHIwcaB2cGIwdnBm0GIwciBxkHIwcZBxoHJAcbB2wGJAdsBnIGJQckBxsHJQcbBxwHJgclBxwHJgccBx0HJwcmBx0HJwcdBx4HKAcnBx4HKAceBx8HKQcoBx8HKQcfByAHKgcpByAHKgcgByEHKwcqByEHKwchByIHLAcjB20GLAdtBnMGLAcrByIHLAciByMHLQckB3IGLQdyBngGLgctB3gGLgd4BnkGLgctByQHLgckByUHLwcuByUHLwclByYHMAcvByYHMAcmBycHMQcwBycHMQcnBygHMgcxBygHMgcoBykHMwcyBykHMwcpByoHNAczByoHNAcqBysHNQcsB3MGNQdzBnoGNQc0BysHNQcrBywHNgc1B3oGNgd6BnsGNwcuB3kGNwd5BoAGOAc3By4HOAcuBy8HOQc4By8HOQcvBzAHOgc5BzAHOgcwBzEHOwc6BzEHOwcxBzIHPAc7BzIHPAcyBzMHPQc8BzMHPQczBzQHPgc9BzQHPgc0BzUHPwc2B3sGPwd7BoEGPwc+BzUHPwc1BzYHQAc3B4AGQAeABoYGQQdABzcHQQc3BzgHQgdBBzgHQgc4BzkHQwdCBzkHQwc5BzoHRAdDBzoHRAc6BzsHRQdEBzsHRQc7BzwHRgdFBzwHRgc8Bz0HRwdGBz0HRwc9Bz4HSAc/B4EGSAeBBogGSAdHB4cGSAeHBogGSAdHBz4HSAc+Bz8HSQdAB4YGSQeGBowGSgdJB0AHSgdAB0EHSwdKB0EHSwdBB0IHTAdLB0IHTAdCB0MHTQdMB0MHTQdDB0QHTgdNB0QHTgdEB0UHTwdOB0UHTwdFB0YHUAdHB4cGUAeHBo4GUAdPB40GUAeNBo4GUAdPB0YHUAdGB0cHUQdJB4wGUQeMBpIGUgdRB5IGUgeSBpMGUgdRB0kHUgdJB0oHUwdSB5MGUweTBpQGUwdSB0oHUwdKB0sHVAdTB5QGVAeUBpUGVAdTB0sHVAdLB0wHVQdUB0wHVQdMB00HVgdVB00HVgdNB04HVwdPB40GVweNBpcGVwdWB5YGVweWBpcGVwdWB04HVwdOB08HWAdUB5UGWAeVBp4GWQdYB54GWQeeBp8GWQdYB1QHWQdUB1UHWgdWB5YGWgeWBqAGWgdZB58GWgefBqAGWgdZB1UHWgdVB1YHXAdbB7EGXAexBrIGXQdcB7IGXQeyBrMGXwdbB7EGXwexBrgGXwdeB7cGXwe3BrgGYAdfB1sHYAdbB1wHYQddB7MGYQezBrkGYQdgB1wHYQdcB10HYgdhB7kGYge5BroGYwdeB7cGYwe3Br8GZAdjB14HZAdeB18HZQdkB18HZQdfB2AHZgdlB2AHZgdgB2EHZwdiB7oGZwe6BsAGZwdmB2EHZwdhB2IHaAdjB78GaAe/BsUGaQdoB2MHaQdjB2QHagdpB2QHagdkB2UHawdqB2UHawdlB2YHbAdnB8AGbAfABsYGbAdrB2YHbAdmB2cHbQdsB8YGbQfGBscGbgdoB8UGbgfFBssGbwduB2gHbwdoB2kHcAdvB2kHcAdpB2oHcQdwB2oHcQdqB2sHcgdxB2sHcgdrB2wHcwdtB8cGcwfHBswGcwdyB2wHcwdsB20HdAduB8sGdAfLBtAGdQd0B24HdQduB28Hdgd1B28HdgdvB3AHdwd2B3AHdwdwB3EHeAd3B3EHeAdxB3IHeQdzB8wGeQfMBtEGeQd4B3IHeQdyB3MHegd0B9AGegfQBtUGewd6B3QHewd0B3UHfAd7B3UHfAd1B3YHfQd8B3YHfQd2B3cHfgd9B3cHfgd3B3gHfwd5B9EGfwfRBtcGfwd+B9YGfwfWBtcGfwd+B3gHfwd4B3kHgAd6B9UGgAfVBtsGgQeAB9sGgQfbBtwGgQeAB3oHgQd6B3sHggeBB3sHggd7B3wHgweCB3wHgwd8B30HhAd+B9YGhAfWBt4GhAeDB90GhAfdBt4GhAeDB30HhAd9B34HhQeBB9wGhQfcBuUGhgeFB+UGhgflBuYGhgeFB4EHhgeBB4IHhweDB90GhwfdBucGhweGB+YGhwfmBucGhweGB4IHhweCB4MH";
var THUMB = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAQEBAQAAAAABAQEBAAAAAAEBAQEAAAABAQEBAAAAAAEBAQAAAAEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQAAAAEBAQEAAAAAAQEBAAAAAAEBAAABAQAAAAAAAAEBAQAAAAAAAAABAQAAAAAAAQEBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQABAQEBAQAAAAEBAQEBAQAAAAEBAQEBAQEAAAAAAQEBAQEBAAAAAAEBAQEBAQEAAAAAAAEBAQEBAQAAAAAAAQEBAQEBAAAAAAEBAQEBAQAAAAEBAQEBAAAAAQEBAQEAAAABAQEAAAAAAQEBAAAAAQEBAAAAAAABAQAAAAAAAAAAAQEBAQAAAAAAAAAAAAABAQEBAAAAAAAAAAAAAAEBAQAAAAAAAAAAAAEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQAAAQEAAAEAAAEBAAABAQAAAQEAAAEAAAEBAAABAAAAAAABAQEAAAAAAAAAAQEBAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAQEAAAAAAAAAAAAAAAABAQEAAAAAAAAAAAAAAAAAAQEBAQEAAAAAAAAAAAAAAAAAAAEBAQEAAAAAAAAAAAAAAAAAAAABAQEBAAAAAAAAAAAAAAAAAAABAQEBAAAAAAAAAAAAAAABAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEAAQEAAQEAAQABAAABAQAAAQAAAQEAAQABAQABAQABAQAAAQEBAAABAQEAAAEBAQAAAQEBAAABAQEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEBAQEBAQEBAQEBAQEAAQEAAQEAAQABAAABAQAAAQEAAQEAAQEAAQEAAQEAAQEAAAEBAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQABAAEBAAEBAAEBAAEAAAEBAAABAQAAAQEAAAEBAAABAQAAAQAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAAEBAQAAAQEAAAEBAAABAQEAAAEBAAABAQAAAAEBAAAAAQEAAAABAQAAAAEBAQAAAAABAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQABAQEBAQAAAQEBAQEBAQAAAQEBAQEBAQEAAAABAQEBAQEBAAAAAQEBAQEBAQAAAAEBAQEBAQAAAAABAQEBAQAAAAAAAQEBAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=";
var NAILS = "yhiZcgz0yhiZcgz0yhiZcgz0yhiZcgz0RxXbcxfxvRd5dBfyNBpXdDTyqhx1c2zxKRWGdf7u0hdZdkPwfBo0dmLwJh0ZdVrvpBWSd2ntGxg+eHrukRoceJbuCB0td77thRnleYfshRnleYfshRnleYfshRnleYfsGgiPeY7qGgiPeY7qGgiPeY7qGgiPeY7qYQT/eW3n4wbveifoZgnpei/o6QvueYTnHQQre+Xk1AZhfNPliwlbfNvlQgwZe/7kdgTbfMDi+AbcfYfjewnXfY/j/gvKfNfiRAgTfw7hRAgTfw7hRAgTfw7hRAgTfw7h4Pa3biDi4Pa3biDi4Pa3biDi4Pa3biDiJ/NJbk/fjvV1b6vf9fdxb4vfXPptbgTfvvLTbrrcV/U0cCjd8Pc/cA3difrxbmXc6/Lab1DaUvUMca7aufcXcZTaIPr+bwXaZ/adcQnYZ/adcQnYZ/adcQnYZ/adcQnYGucYWaPhGucYWaPhGucYWaPhGucYWaPhseNHWInfyeVQWYTf4edkWUff+ulyWM3eKuNjWEvdbuWnWU7dsue5WQvd9umRWH/cJ+PuWBbbP+UJWhbbWOcYWtfacOkYWVraB+YyWrHYB+YyWrHYB+YyWrHYB+YyWrHYuyy8TI71uyy8TI71uyy8TI71uyy8TI71kSkuUO/29CuhT631cC0FT7/zBi5bTiXxJinVUiz27ytAUvj0ii2YUeLy9y3dUOrvlSleVU/1EyzTVCP0jy03VDXyCS6MU4XvuCwcV0jyuCwcV0jyuCwcV0jyuCwcV0jy";
var MARKS = "yBLVW1kC/hRBXcwCKBe0XdYCPxn+XOUCSRtPW4oCWgPLY8X/iQVhZfH/tgftZdr/3wlUZfj/BQywY9T/6vOKXp367/UxYGj6/ffPYCr6FfpOYEn6NvzJXmX63uW9T2P2iedLUcH1SengUUr1J+uKUXf1Ge0/UNL1";
var bytes = (s) => {
  const t = atob(s), a = new Uint8Array(t.length);
  for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i);
  return a.buffer;
};
var vectors = (a, k) => Array.from({ length: a.length / 3 }, (_, i) => V(a[i * 3] * k, a[i * 3 + 1] * k, a[i * 3 + 2] * k));
var chunk = (a, n) => Array.from({ length: a.length / n }, (_, i) => a.slice(i * n, i * n + n));
function unpackHand() {
  const points = (s) => vectors(new Int16Array(bytes(s)), 1 / 16e3);
  return { P: points(P), N: vectors(new Int8Array(bytes(N)), 1 / 127), I: chunk([...new Uint16Array(bytes(I))], 3), thumb: [...new Uint8Array(bytes(THUMB))].map(Boolean), nails: chunk(points(NAILS), 20).map((pts, i) => ({ thumb: i > 3, pts })), marks: chunk(points(MARKS), 5) };
}

// src/avatar/body.ts
var PAL = {
  ink: "#1a110a",
  skin: "#bd7638",
  skinLit: "#ee9936",
  skinTint: "#d5bca6",
  ear: "#c07c42",
  earLit: "#e8973f",
  earIn: "#b06a36",
  earBowl: "#bd7d47",
  hair: "#271c12",
  hairLit: "#6b4020",
  brow: "#22180e",
  sclera: "#c2a87f",
  scleraShade: "#a58b63",
  iris: "#1d160d",
  glint: "#d9c9a3",
  mouth: "#2c130b",
  tongue: "#b05c39",
  blush: "#954d1d",
  blue: "#285f88",
  blueV: "#204862",
  blueH: "#1d3c50",
  blueX: "#192c35",
  shirtLit: "#c39a80",
  jacket: "#2a211a",
  jacketLit: "#6a4024",
  jacketIn: "#3a251a",
  orange: "#b2431b",
  tee: "#3a3a3f",
  teeLit: "#6b584c",
  pants: "#2d2a27",
  pantsLit: "#5a4632",
  pantsShade: "#a39a9c",
  shoe: "#e8dfcf",
  shoeLit: "#fff1d2",
  shoeShade: "#aaa0a8",
  sole: "#d8cdbb"
};
var HIP = V(0, -8.5, -0.3);
var PIVOT = V(0, 0.45, -0.62);
var LIFT = -0.05;
var FLOOR = -20.4;
var FEET = { x: 1.8, z: -0.14, turn: rad(17) };
var DRAG = { x: 0.22, z: 0.16 };
var sliceStart = 0;
var yieldFrame = async () => {
  if (performance.now() - sliceStart < 24) return;
  await new Promise((r) => setTimeout(r, 0));
  sliceStart = performance.now();
};
async function buildBody(onProgress) {
  sliceStart = performance.now();
  let seed = 7;
  const rnd = () => {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  };
  const rr = (a, b) => a + (b - a) * rnd();
  const toHead = (g) => {
    g.translate(-PIVOT.x, -PIVOT.y, -PIVOT.z);
    return g;
  };
  const HAND = unpackHand();
  let skinM = -1;
  const hang = (a, b, y, k = 1) => Math.pow(smooth(0, 1, (a - y) / (a - b)), k);
  const armBones = (s) => (p) => [smooth(-1.35, -3.1, p.y), smooth(-3.95, -5.75, p.y), 0, s > 0 ? 1 : 0];
  const fixed = () => [0, 0, 0, 1];
  let jkEdgeX = () => 0;
  const FLEX = {
    still: () => [0, 0, 0],
    shirt: (p) => [0, 0.6 * hang(-2.5, -9, p.y, 1.4), 0.22 * hang(-7.2, -9, p.y)],
    collar: (p) => [0, 0, Math.exp(-(Math.pow(p.x - 1.56, 2) + Math.pow(p.y + 1.62, 2) + Math.pow(p.z - 1.05, 2)) / 0.42)],
    sleeve: (p) => [0, 0.45 * hang(-1.6, -4.6, p.y) * (1 - 0.6 * hang(-6.4, -8.4, p.y)), 0],
    jacket: (p) => [hang(-0.8, -9, p.y, 1.2) + 0.28 * hang(-2, -6, p.y) * Math.exp(-Math.pow((p.z > 0 ? p.x - jkEdgeX(p.y) : p.x + 0.1) / 0.5, 2)), 0, 0],
    jacketArm: (p) => [0.75 * hang(-1.1, -6, p.y), 0, 0],
    loose: (p) => [1.7 * hang(-1.7, -7.8, p.y, 1.1), 0, 0],
    hood: (p) => [0, 0.08 + 0.4 * hang(0.1, -1.6, p.y), 0],
    pouch: (p) => [0, 0.08 + 1.05 * hang(-0.3, -2.2, p.y), 0]
  };
  FLEX.sleeve.limb = armBones(1);
  FLEX.jacketArm.limb = armBones(-1);
  let fabric = FLEX.still;
  const bones = (g, fn) => {
    const q = g.attributes.position, A = new Float32Array(q.count * 4), p = V();
    for (let i = 0; i < q.count; i++) A.set(fn(p.fromBufferAttribute(q, i), i), i * 4);
    g.setAttribute("aLimb", new THREE3.BufferAttribute(A, 4));
    return g;
  };
  const flex = (g, kind, limb2 = kind.limb ?? fixed) => {
    const q = g.attributes.position, A = new Float32Array(q.count * 3), p = V();
    for (let i = 0; i < q.count; i++) A.set(kind(p.fromBufferAttribute(q, i)), i * 3);
    g.setAttribute("aFlex", new THREE3.BufferAttribute(A, 3));
    return g.attributes.aLimb ? g : bones(g, limb2);
  };
  const JOINT = [
    [-2.35, -1.5, -0.42],
    [-3.29, -4.85, -0.3],
    [-2.98, -8.1, 0.4],
    [0, 0, 0],
    [2.3, -1.55, -0.42],
    [2.8, -4.85, -0.35],
    [2.67, -8.48, 0.5],
    [0, 0, 0],
    ...[-1, 1].flatMap((s) => [[1.18 * s, -9.55, -0.15], [1.47 * s, -14.1, -0.14], [1.77 * s, -19.2, -0.42], [0, 0, 0]])
  ].map((q) => V(q[0], q[1], q[2]));
  const TIP = [];
  const PALM = [];
  const bodyMats = [], mat = (m) => bodyMats.push(m) - 1;
  const bodyParts = [], inkParts = [], headPaint = [];
  const cloth_ = (geo, m, o = {}) => {
    if (!geo.attributes.aFlex) flex(geo, fabric);
    fillAttr(geo, "aMat", [m]);
    bodyParts.push({ geo, ...o });
  };
  const colour = (hex2) => rgb(hex2).toArray();
  const paintOn = (geo, hex2, isPen = 0) => {
    if (!geo.attributes.aFlex) flex(geo, fabric);
    fillAttr(geo, "aCol", colour(hex2));
    fillAttr(geo, "aPen", [isPen]);
    inkParts.push(geo);
  };
  const chestPen = (pts, w, o) => paintOn(pen(pts, w, o), PAL.ink, 1);
  const onHead = (geo, hex2, lift, set = 0, grow = 0, brow = 0, isPen = 1) => {
    fillAttr(geo, "aCol", colour(hex2));
    fillAttr(geo, "aPen", [isPen]);
    fillAttr(geo, "aPaint", [lift, set, grow, brow]);
    headPaint.push(toHead(geo));
  };
  const views = [() => 1];
  const viewPen = (list2, weight, grow = false) => {
    const id = views.push(weight) - 1;
    for (const g of list2) onHead(g, PAL.ink, 0.045, id, grow ? 1 : 0);
  };
  const roundness = curve([[0, 1.7], [0.15, 1.85], [0.3, 2.02], [0.6, 2.55], [0.8, 2.75], [1, 2.72], [1.4, 2.42], [1.8, 2.42], [2.3, 2.5], [3.2, 2.35], [4.1, 2]]);
  const face = profile([
    [-0.02, 0.03, 0.42, 0.28, 0.36],
    [0, 0.115, 0.52, 0.27, 0.37],
    [0.05, 0.23, 0.69, 0.2, 0.27],
    [0.1, 0.325, 0.76, 0.09, 0.15],
    [0.2, 0.46, 0.82, -0.08, -0.06],
    [0.3, 0.58, 0.85, -0.24, -0.22],
    [0.4, 0.695, 0.855, -0.37, -0.35],
    [0.5, 0.805, 0.845, -0.47, -0.45],
    [0.6, 0.9, 0.84, -0.545, -0.52],
    [0.7, 0.97, 0.845, -0.74, -0.56],
    [0.8, 1.015, 0.86, -0.92, -0.58],
    [1, 1.065, 0.93, -1.2, -0.59],
    [1.2, 1.105, 0.985, -1.32, -0.58],
    [1.5, 1.16, 0.995, -1.55, -0.56],
    [1.9, 1.205, 1, -1.86, -0.53],
    [2.35, 1.245, 1.055, -2.1, -0.54],
    [2.8, 1.25, 1.02, -2.1, -0.54],
    [3.3, 1.19, 0.82, -1.95, -0.54],
    [3.7, 1, 0.46, -1.6, -0.54],
    [4, 0.68, 0.03, -1.12, -0.53],
    [4.14, 0.34, -0.24, -0.82, -0.53],
    [4.18, 0.03, -0.5, -0.56, -0.53]
  ], roundness);
  const mUp = curve([[-0.41, 0.8], [-0.32, 0.77], [-0.07, 0.745], [0.18, 0.76], [0.38, 0.805], [0.5, 0.87]]);
  const mLo = curve([[-0.41, 0.8], [-0.37, 0.725], [-0.28, 0.66], [-0.08, 0.612], [0.17, 0.605], [0.36, 0.655], [0.46, 0.74], [0.5, 0.87]]);
  const mouthX = (u) => mix(-0.41, 0.5, u), mouthY = (u, v2, o) => {
    const a = mouthX(u), up = mUp(a) + 0.03 * (o - 1) * Math.pow(Math.abs(u - 0.5) * 2, 2);
    return up - (mUp(a) - mLo(a)) * o * v2;
  };
  let mouthNow = 1;
  const noseH = curve([[0.92, 0], [0.98, 0.035], [1.04, 0.105], [1.1, 0.2], [1.15, 0.272], [1.2, 0.308], [1.25, 0.312], [1.32, 0.283], [1.44, 0.2], [1.58, 0.115], [1.75, 0.04], [1.92, 8e-3], [2.05, 0]]);
  const noseW = curve([[0.96, 0.2], [1.13, 0.185], [1.35, 0.14], [1.7, 0.12], [2.25, 0.16]]);
  const relief = (x, y, o = mouthNow) => {
    const g = (cx, cy, sx, sy) => Math.exp(-Math.pow((x - cx) / sx, 2) - Math.pow((y - cy) / sy, 2)), low = 0.745 - 0.137 * o;
    return noseH(y) * Math.exp(-Math.pow(Math.abs(x) / noseW(y), 2.2)) + 0.03 * (g(0.17, 1.08, 0.09, 0.07) + g(-0.17, 1.08, 0.09, 0.07)) - 0.06 * (g(0.6, 1.82, 0.42, 0.34) + g(-0.6, 1.82, 0.42, 0.34)) + 0.03 * (g(0.82, 1.25, 0.34, 0.24) + g(-0.82, 1.25, 0.34, 0.24)) - 0.07 * (g(0.49, 0.82, 0.14, 0.12) + g(-0.44, 0.8, 0.14, 0.12)) + 0.16 * g(0, 0.8, 0.32, 0.27) + 0.036 * g(0, 0.84, 0.32, 0.06) + 0.034 * g(0, low - 0.055, 0.28, 0.065) - 0.05 * Math.exp(-Math.pow(x / 0.36, 2)) * smooth(low - 0.01, low + 0.05, y) * (1 - smooth(0.7, 0.77, y)) - 0.022 * g(0, low - 0.19, 0.34, 0.09) + 0.02 * g(0, 0.2, 0.26, 0.13);
  };
  const eyePlane = (x) => 0.645 - 0.5 * (Math.abs(x) - 0.64), eyeHole = (x, y) => {
    const dx = Math.abs(x) - 0.64, d = Math.hypot(dx / 0.5, (y - 1.84) / 0.38);
    return 1 - smooth(0.6, mix(1.25, 1.1, smooth(0, 0.3, dx)), d);
  };
  const settle = (x, y, z) => mix(z, eyePlane(x), eyeHole(x, y));
  const faceZ = (x, y) => settle(x, y, frontZ(face, x, y) + relief(x, y));
  const onFace = (x, y, d = 0) => V(x, y, faceZ(x, y) + d);
  const NU = 64, NVS = 64, skullAt = (u, v2) => {
    const y = v2 < 0.62 ? mix(face.lo, 1.35, Math.pow(v2 / 0.62, 1.15)) : mix(1.35, face.hi, Math.sin(Math.PI / 2 * (v2 - 0.62) / 0.38)), a = u * TAU - 0.62 * Math.sin(u * TAU);
    const S = Math.sin(a), C = Math.cos(a), n = power(face, y), c = face.c(y), X = Math.pow(Math.abs(S), 0.92);
    return V(face.w(y) * Math.sign(S) * X, y, C > 0 ? c + (face.f(y) - c) * Math.pow(Math.max(0, 1 - Math.pow(X, n)), 1 / n) : c - (c - face.b(y)) * Math.pow(-C, 0.98));
  };
  const skull = grid(NU, NVS, (u, v2) => ({ p: skullAt(u, v2) }), { closed: true });
  const lipRows = /* @__PURE__ */ new Map(), G2 = (v2, c, w) => Math.exp(-Math.pow((v2 - c) / w, 2));
  {
    const p = skull.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = face.c(y);
      if (z <= c) {
        p.setZ(i, z - PIVOT.z);
        continue;
      }
      const k = smooth(0, 0.35, (z - c) / (face.f(y) - c)), q = mix(z + relief(x, y) * k, eyePlane(x), eyeHole(x, y) * k) - PIVOT.z;
      p.setZ(i, q);
      if (y < 0.85 && Math.abs(x) < 0.75) {
        const row = Math.floor(i / (NU + 1));
        if (!lipRows.has(row)) lipRows.set(row, { y, list: [] });
        lipRows.get(row).list.push([i, q, k * 0.034 * G2(x, 0, 0.28), k * 0.05 * G2(x, 0, 0.36), k * 0.022 * G2(x, 0, 0.34)]);
      }
    }
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - PIVOT.y);
  }
  const lipA = (y, o) => G2(y, 0.745 - 0.137 * o - 0.055, 0.065), lipB = (y, o) => {
    const low = 0.745 - 0.137 * o;
    return smooth(low - 0.01, low + 0.05, y) * (1 - smooth(0.7, 0.77, y));
  }, lipC = (y, o) => G2(y, 0.745 - 0.137 * o - 0.19, 0.09);
  const lipList = [...lipRows.values()], lipCount = (NU + 1) * 3 * (Math.max(...lipRows.keys()) + 1);
  const sculpt = (o) => {
    const p = skull.attributes.position;
    for (const { y, list: list2 } of lipList) {
      const a = lipA(y, o) - lipA(y, 1), b = lipB(y, o) - lipB(y, 1), c = lipC(y, o) - lipC(y, 1);
      for (const q of list2) p.setZ(q[0], q[1] + a * q[2] - b * q[3] - c * q[4]);
    }
    p.clearUpdateRanges();
    p.addUpdateRange(0, lipCount);
    p.needsUpdate = true;
  };
  const neckR = curve([[-1.9, 0.8], [-1.45, 0.98], [-1.15, 1.07], [-0.9, 1.01], [-0.6, 0.9], [-0.3, 0.82], [0, 0.79], [0.3, 0.785], [1.1, 0.785]]);
  const neck = tube(
    [V(0.1, -1.9, -0.72), V(0.1, -1, -0.68), V(0.1, -0.2, -0.66), V(0.1, 0.55, -0.65), V(0.1, 1.1, -0.65)],
    (t) => {
      const r = neckR(mix(-1.9, 1.1, t));
      return [r, r * 0.86];
    },
    { nu: 20, nv: 14, n0: V(0, 0, -1) }
  );
  const earOut = [[1.1, 1.09], [1.13, 0.985], [1.21, 0.965], [1.31, 1.02], [1.42, 1.14], [1.52, 1.3], [1.61, 1.5], [1.645, 1.66], [1.635, 1.82], [1.585, 1.935], [1.5, 1.985], [1.4, 1.965], [1.3, 1.86], [1.2, 1.68], [1.12, 1.45], [1.09, 1.25]];
  const foldA = [[1.525, 1.74], [1.51, 1.81], [1.465, 1.85], [1.41, 1.835], [1.34, 1.74], [1.29, 1.645], [1.255, 1.56], [1.245, 1.45], [1.205, 1.355], [1.16, 1.29]];
  const foldB = [[1.3, 1.665], [1.35, 1.695], [1.385, 1.66], [1.395, 1.56], [1.385, 1.43], [1.32, 1.32], [1.245, 1.245]];
  const bowlA = [[1.3, 1.655], [1.275, 1.6], [1.25, 1.54], [1.245, 1.45], [1.215, 1.375], [1.18, 1.3], [1.2, 1.225]];
  const dipOut = [[1.33, 1.72], [1.4, 1.825], [1.475, 1.84], [1.53, 1.73], [1.52, 1.58], [1.455, 1.43], [1.33, 1.29]];
  const EC = [1.37, 1.48], earLoop = new THREE3.CatmullRomCurve3(earOut.map((p) => V(p[0], p[1], 0)), true, "centripetal").getPoints(96).map((p) => [Math.atan2(p.y - EC[1], p.x - EC[0]), Math.hypot(p.x - EC[0], p.y - EC[1])]).sort((a, b) => a[0] - b[0]);
  const earR = (ph) => {
    const phi = Math.atan2(Math.sin(ph), Math.cos(ph));
    let i = 0;
    while (i < earLoop.length && earLoop[i][0] < phi) i++;
    const a = earLoop[(i - 1 + earLoop.length) % earLoop.length], b = earLoop[i % earLoop.length], d = b[0] - a[0];
    return d > 0 && d < 1 ? mix(a[1], b[1], (phi - a[0]) / d) : a[1];
  };
  const earMats = [
    { base: PAL.ear, lit: PAL.skinLit, shade: PAL.skinTint, rim: 0.5, cast: 0.35 },
    { base: PAL.earLit, lit: PAL.skinLit, shade: PAL.skinTint, rim: 0.46, cast: 0.35 }
  ];
  const earGeo = [];
  for (const s of [-1, 1]) {
    const place = (x, y, h) => {
      const u = x - 1.1 - (y - 1.2) * 0.3;
      return V(s * (1.085 + (x - 1.06) * 1.14 + 0.62 * h), y + (x - 1.06) * 0.03, -0.61 - 1.1 * u - 0.08 * (y - 1.5) + 0.78 * h);
    };
    const lift = (rho) => 0.075 * smooth(0.5, 0.84, rho) * Math.sqrt(Math.max(0, 1 - Math.pow(rho, 7))) - 0.045 * (1 - smooth(0.15, 0.7, rho));
    const onEar = (x, y, d = 0) => {
      const dx = x - EC[0], dy = y - EC[1];
      return place(x, y, lift(Math.min(1, Math.hypot(dx, dy) / earR(Math.atan2(dy, dx)))) + d);
    };
    earGeo.push(fillAttr(toHead(grid(24, 12, (u, v2) => {
      const phi = u * TAU, back = v2 > 0.5, rho = back ? 2 - 2 * v2 : 2 * v2, r = earR(phi) * rho;
      return { p: place(EC[0] + Math.cos(phi) * r, EC[1] + Math.sin(phi) * r, back ? -0.17 * Math.sqrt(Math.max(0, 1 - rho * rho)) : lift(rho)) };
    }, { closed: true })), "aMat", [s > 0 ? 1 : 0]));
    const line2 = (pts) => new THREE3.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], 0)), false, "centripetal");
    const fill = (a, b, hex2, d) => {
      const A = line2(a), B = line2(b);
      onHead(grid(12, 3, (u, v2) => {
        const p = A.getPoint(u).lerp(B.getPoint(u), v2);
        return { p: onEar(p.x, p.y, d) };
      }, { out: V(0.62 * s, 0, 0.78) }), hex2, 0.016, 0, 0, 0, 0);
    };
    fill(foldB, dipOut, PAL.earIn, 8e-3);
    fill(bowlA, foldB, PAL.earBowl, 0.01);
    for (const f of [foldA, foldB]) onHead(pen(line2(f).getPoints(14).map((p) => onEar(p.x, p.y, 0.012)), 0.0145, { taper: 0.5 }), PAL.ink, 0.024);
  }
  const eyes = merge([-1, 1].map((s) => {
    const cx = 0.64 * s, cy = 1.82 + 0.012 * s, hw = 0.46, hh = 0.4;
    return fillAttr(toHead(grid(12, 10, (u, v2) => {
      const x = cx + (u * 2 - 1) * hw, y = cy + (v2 * 2 - 1) * hh;
      return { p: onFace(x, y, 0.012), u: (u * 2 - 1) * hw, v: (v2 * 2 - 1) * hh };
    }, { out: V(0, 0, 1) })), "aSide", [s]);
  }));
  const bTop = curve([[0, 2.24], [0.05, 2.33], [0.12, 2.385], [0.35, 2.425], [0.62, 2.4], [0.82, 2.32], [0.95, 2.2], [1, 2.11]]);
  const bLow = curve([[0, 2.19], [0.12, 2.205], [0.35, 2.235], [0.62, 2.215], [0.82, 2.16], [1, 2.085]]);
  for (const s of [-1, 1]) {
    const g = grid(16, 4, (u, v2) => {
      const x = s * mix(0.215, 1.1, u), y = mix(bLow(u), bTop(u) - 0.012, v2) + (s > 0 ? 0.075 * smooth(0.45, 1, u) : 0);
      return { p: onFace(x, y, 0.012 + 0.04 * Math.sin(Math.PI * v2) * Math.sin(Math.PI * clamp(u, 0.04, 0.96))) };
    }, { out: V(0, 0, 1) });
    g.translate(0, s > 0 ? 0.045 : -0.01, 0);
    onHead(g, PAL.brow, 0.06, 0, 0, 1, 0);
  }
  const fp = (pts, w, o) => pen(pts.map((p) => onFace(p[0], p[1], 4e-3)), w, o);
  const between = (a, b, c, d) => (A) => smooth(a, b, A) * (1 - smooth(c, d, A));
  const bridge = (s) => fp([[s * 0.085, 1.045], [s * 0.15, 1.1], [s * 0.195, 1.165], [s * 0.165, 1.25], [s * 0.115, 1.38], [s * 0.085, 1.5]], 0.0135, { bold: 0.14, taper: 0.5 });
  viewPen([bridge(-1)], between(-62, -44, 2, 22), true);
  viewPen([bridge(1)], between(6, 28, 46, 64), true);
  viewPen([fp([[-0.215, 2.06], [-0.155, 1.93], [-0.125, 1.74]], 0.012)], between(-62, -44, 2, 18));
  viewPen([fp([[0.215, 2.06], [0.155, 1.93], [0.125, 1.74]], 0.011)], between(12, 30, 46, 64));
  viewPen([fp([[0.055, 1.045], [0.07, 1.1], [0.115, 1.135], [0.165, 1.135]], 0.012)], between(-45, -15, 4, 22));
  viewPen([fp([[0.115, 2.24], [0.125, 2.33], [0.165, 2.4]], 9e-3)], between(-40, -10, 40, 70));
  viewPen([fp([[-0.06, 0.455], [0.03, 0.437], [0.12, 0.437], [0.2, 0.46]], 0.012)], between(-75, -50, 50, 75));
  for (const s of [-1, 1]) viewPen([fp([[s * 0.1, 1.05], [s * 0.14, 1.075], [s * 0.175, 1.12], [s * 0.185, 1.16]], 0.0115, { taper: 0.7 })], (A) => smooth(8, 26, -s * A));
  {
    const side = (s) => run(6, (t) => {
      const y = mix(0.13, 0.03, t);
      return V(s * face.w(y) * 0.995, y - 0.012, face.c(y) - 0.01);
    });
    viewPen([pen([...side(-1), V(0, -0.028, 0.46), ...side(1).reverse()], 0.0145, { taper: 0.8, nv: 40 })], between(-60, -30, 30, 60));
  }
  const jaw = toHead(merge([-1, 1].map((s) => pen(run(16, (t) => {
    const y = mix(0.98, 0.02, t);
    return V(s * face.w(y) * 0.995, y - 0.012, face.c(y) - 0.01);
  }), 1e-3, { taper: 0, nv: 44 }))));
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) {
    const k = i % 8 / 7 * 2 - 1, x = s * 0.785 + k * 0.19 + rr(-0.012, 0.012), y = (s > 0 ? 1.425 : 1.365) + k * 0.03 + (i > 7 ? -0.055 : 0.03) + rr(-0.02, 0.02), l = rr(0.07, 0.13) * (1 - 0.35 * k * k);
    onHead(pen([onFace(x - 0.03, y - l / 2, 2e-3), onFace(x + 2e-3, y, 3e-3), onFace(x + 0.04, y + l / 2, 2e-3)], rr(55e-4, 82e-4), { nv: 9, taper: 0.6 }), PAL.blush, 0.03, 0, 0, 0, 0.4);
  }
  const mouthFrames = /* @__PURE__ */ new Map();
  const mouthAt = (o) => {
    const key = Math.round(o * 20), have = mouthFrames.get(key);
    if (have) return have;
    const q0 = key / 20;
    mouthNow = q0;
    const strip2 = (a, b, t, bt, d) => grid(16, 4, (u, v2) => {
      const q = mix(a, b, u), k = Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.35);
      return { p: onFace(mouthX(q), mouthY(q, mix(mix(0.5, t, k), mix(0.5, bt, k), v2), q0), d) };
    }, { out: V(0, 0, 1) });
    const edge = (v2) => run(12, (u) => onFace(mouthX(u), mouthY(u, v2, q0), 0.012));
    const tint = (g2, hex2, lift, p = 0) => fillAttr(fillAttr(fillAttr(g2, "aCol", colour(hex2)), "aPen", [p]), "aPaint", [lift, 0, 0, 0]);
    const list2 = [tint(strip2(0, 1, 0, 1, 6e-3), PAL.mouth, 0.045), tint(strip2(0.085, 0.86, 0.14, 1, 0.01), PAL.tongue, 0.05)];
    if (q0 > 1.35) list2.push(tint(strip2(0.11, 0.88, 0, 0.3, 0.011), "#e8d3ac", 0.055));
    list2.push(tint(pen(edge(0), 0.0155, { taper: 0.35 }), PAL.ink, 0.06, 1), tint(pen(edge(1), 0.0135, { taper: 0.35 }), PAL.ink, 0.06, 1));
    const g = toHead(merge(list2));
    mouthFrames.set(key, g);
    mouthNow = 1;
    return g;
  };
  onProgress(0.2);
  await yieldFrame();
  const HC = V(0, 2.74, -0.5), HR = V(1.74, 1.6, 2.14), locks = [];
  const onHair = (az, el, k = 1) => V(HC.x + HR.x * k * Math.sin(az) * Math.cos(el), HC.y + HR.y * k * Math.sin(el), HC.z + HR.z * k * Math.cos(az) * Math.cos(el));
  const lock = (a, b, c, d, width, o = {}) => {
    const cv = new THREE3.CubicBezierCurve3(a, b, c, d), nu = 6, nv = o.nv ?? 10, sd = o.seed ?? rnd(), th = o.thick ?? 0.36, P2 = [], S = [], O = [];
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, p = cv.getPoint(t), tan = cv.getTangent(t), n = p.clone().sub(HC).divide(HR).divide(HR);
      n.addScaledVector(tan, -n.dot(tan)).normalize();
      if (j) n.lerp(O[j - 1], 0.5).normalize();
      P2.push(p);
      O.push(n);
      S.push(V().crossVectors(tan, n).normalize());
    }
    const w = (t) => width * 0.5 * Math.pow(Math.max(0, 1 - Math.pow(t, o.point ?? 1.8)), 1.2) * mix(0.72, 1, smooth(0, 0.35, t));
    const g = grid(nu, nv, (_u, v2, i, j) => {
      const x = i % nu / nu * TAU, r = w(v2) + 15e-4;
      return { p: P2[j].clone().addScaledVector(S[j], Math.cos(x) * r).addScaledVector(O[j], Math.sin(x) * r * th) };
    }, { closed: true });
    const A = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) A.push(Math.cos(i % nu / nu * TAU), j / nv, sd, o.ink ?? 0.55);
    g.setAttribute("aLock", new THREE3.Float32BufferAttribute(A, 4));
    fillAttr(g, "aGive", [o.give ?? 1]);
    locks.push(g);
  };
  locks.push(fillAttr(fillAttr(grid(36, 24, (u, v2) => {
    const az = u * TAU, el = mix(-1.1, Math.PI / 2, v2), front = 0.5 + 0.5 * Math.cos(az), side = Math.abs(Math.sin(az)), limit = mix(-0.96, 0.42, Math.pow(front, 1.4)) + 0.1 * side;
    return { p: onHair(az, el, mix(0.62, 0.985, smooth(limit - 0.08, limit + 0.12, el))) };
  }, { closed: true }), "aLock", [0.5, 0, 0.5, 0]), "aGive", [0]));
  const vv = (p) => V(p[0], p[1], p[2]);
  const L = (l, thick, point, ink, give) => lock(vv(l[0]), vv(l[1]), vv(l[2]), vv(l[3]), l[4], { thick, point, ink, give });
  [
    [[-0.55, 4.02, 0.2], [-1.55, 4.05, 0.4], [-2.02, 2.95, 0.25], [-2.3, 3.38, 0.1], 1.05],
    [[-0.35, 4.16, 0], [-1.25, 4.42, 0.15], [-1.72, 3.45, 0.05], [-1.98, 3.98, -0.1], 1],
    [[-0.1, 4.2, -0.2], [-0.95, 4.56, 0], [-1.45, 3.8, -0.1], [-1.8, 4.28, -0.2], 0.9],
    [[0.2, 4.1, -0.2], [-0.55, 4.72, -0.1], [-1.02, 4.05, -0.1], [-1.14, 4.66, -0.2], 0.9],
    [[0.62, 4, 0.25], [0.3, 4.72, 0.4], [-0.22, 4.72, 0.4], [-0.7, 4.42, 0.4], 0.74],
    [[0.6, 4, 0], [0.82, 4.42, 0.1], [0.7, 4.72, 0.1], [0.16, 4.94, 0.05], 0.66],
    [[0.45, 4.05, -0.2], [0.72, 4.32, -0.1], [0.9, 4.36, -0.1], [0.82, 4.68, -0.15], 0.46],
    [[0.6, 4, -0.1], [0.9, 4.22, 0], [1.08, 4.22, 0], [1.06, 4.46, -0.05], 0.42],
    [[0.3, 4.1, 0.1], [1.1, 4.42, 0.2], [1.62, 3.72, 0.1], [1.46, 4.3, 0], 0.86],
    [[0.55, 3.98, 0.3], [1.35, 4.12, 0.35], [1.9, 3.8, 0.15], [2.02, 3.22, 0.05], 0.9],
    [[0.8, 3.7, 0.2], [1.65, 3.6, 0.35], [1.9, 2.72, 0.2], [2.24, 2.96, 0], 0.95],
    [[1, 3.3, 0.1], [1.8, 3.15, 0.25], [1.95, 2.7, 0.1], [1.96, 2.14, -0.05], 0.85],
    [[1.1, 3.05, 0.3], [1.72, 2.85, 0.42], [1.74, 2.4, 0.3], [1.6, 1.92, 0.18], 0.74],
    [[-0.95, 3.4, 0.15], [-1.82, 3.25, 0.3], [-2.02, 2.72, 0.15], [-2.06, 2.28, 0], 0.9],
    [[-1.05, 3.1, 0.3], [-1.76, 2.9, 0.42], [-1.8, 2.45, 0.3], [-1.7, 1.92, 0.18], 0.8],
    [[1.1, 1.9, -0.9], [1.28, 1.45, -0.9], [1.04, 1, -0.8], [1.22, 0.6, -0.75], 0.5],
    [[0.95, 1.8, -1.05], [1.08, 1.35, -1.05], [0.82, 0.95, -0.95], [0.94, 0.48, -0.9], 0.5],
    [[-1.1, 1.9, -0.9], [-1.26, 1.45, -0.9], [-1.04, 1.05, -0.85], [-1.1, 0.72, -0.8], 0.5],
    [[-0.95, 1.8, -1.05], [-1.08, 1.35, -1.05], [-0.84, 0.95, -0.98], [-0.92, 0.52, -0.95], 0.5]
  ].forEach((l, i) => L(l, 0.34, void 0, void 0, i > 14 ? 0.3 : 1));
  [
    [[-0.05, 4.1, 0.45], [-1.15, 4.05, 1.05], [-1.52, 3.1, 1], [-1.22, 2.3, 0.72], 0.86],
    [[0, 4.15, 0.5], [-0.95, 4.05, 1.35], [-1.24, 3.05, 1.3], [-0.98, 2.3, 1.02], 0.8],
    [[0.05, 4.15, 0.55], [-0.6, 4.05, 1.6], [-0.98, 3.05, 1.6], [-0.66, 2.5, 1.3], 0.86],
    [[0.15, 4.15, 0.55], [0.18, 4.05, 1.75], [-0.22, 3.12, 1.8], [-0.27, 2.41, 1.42], 1.06],
    [[0.36, 4.1, 0.5], [0.66, 3.95, 1.7], [0.6, 2.92, 1.76], [0.03, 2.52, 1.52], 0.82],
    [[0.4, 4.1, 0.5], [0.8, 4, 1.55], [0.7, 3.05, 1.6], [0.96, 2.48, 1.22], 0.84],
    [[0.5, 4.05, 0.45], [1.18, 4, 1.2], [1.3, 3.05, 1.18], [1.22, 2.3, 0.78], 0.8],
    [[-0.25, 4, 0.45], [-1.45, 3.9, 0.8], [-1.76, 2.9, 0.62], [-1.5, 1.98, 0.3], 0.92],
    [[0.55, 4, 0.4], [1.5, 3.85, 0.8], [1.7, 2.9, 0.62], [1.46, 2.02, 0.3], 0.86],
    [[-1.1, 3.1, 0.3], [-1.54, 2.7, 0.22], [-1.42, 2.05, -0.12], [-1.2, 1.44, -0.27], 0.62],
    [[1.1, 3.1, 0.3], [1.54, 2.7, 0.22], [1.42, 2.05, -0.12], [1.21, 1.4, -0.27], 0.62]
  ].forEach((l) => L(l, 0.3, 2.3, 1));
  for (const s of [-1, 1]) [
    [[0.6, 3.95, 0.05], [1.62, 3.75, 0.8], [1.6, 2.95, 1.02], [1.22, 2.26, 0.66], 1],
    [[0.65, 3.95, -0.15], [1.8, 3.65, 0.1], [1.76, 2.8, 0.22], [1.34, 1.92, 0.02], 1.05],
    [[0.62, 4, -0.45], [1.86, 3.7, -0.45], [1.8, 2.8, -0.45], [1.36, 1.9, -0.6], 1.1],
    [[0.55, 4, -0.8], [1.8, 3.65, -1.2], [1.8, 2.55, -1.35], [1.46, 1.42, -1.36], 1.25],
    [[1.05, 2.6, -1.1], [1.46, 2.05, -1.4], [1.22, 1.35, -1.36], [1.16, 0.74, -1.14], 0.85]
  ].forEach((l, i) => {
    const f = (q2) => [q2[0] * s, q2[1], q2[2]], q = [f(l[0]), f(l[1]), f(l[2]), f(l[3]), l[4]];
    L(q, 0.26, 2.1, 1, [1, 1, 0.75, 0.5, 0.3][i]);
    if (i < 3) {
      const k = [q[0], q[1], q[2], q[3]].map((c, n) => V(c[0] * 0.985, c[1] + (n > 1 && i > 1 ? 0.16 : 0.03), c[2]));
      lock(k[0], k[1], k[2], k[3], q[4] * 0.97, { thick: 0.18, point: 2.1, ink: 0, give: 0.1 });
    }
  });
  [
    [[0.1, 3.9, -0.2], [-0.2, 4.62, 0.7], [-0.3, 3.9, 1.75], [-0.3, 3.24, 2.06], 1.05],
    [[0.1, 3.9, -0.1], [0.42, 4.4, 0.9], [0.5, 3.6, 1.8], [0.42, 2.92, 1.86], 1],
    [[-0.1, 3.9, -0.1], [-0.62, 4.35, 0.8], [-0.8, 3.55, 1.6], [-0.62, 2.8, 1.66], 1],
    [[0.05, 3.9, -0.3], [0.15, 4.78, 0.2], [0.05, 4.62, 1.1], [-0.05, 4.02, 1.62], 0.95],
    [[0.15, 3.9, -0.35], [0.2, 4.9, -0.1], [0.1, 4.78, 0.5], [-0.02, 4.62, 1.02], 0.8],
    [[0.1, 3.9, -0.35], [0.1, 4.84, -0.85], [0, 4.4, -1.35], [0.05, 4.62, -1.86], 0.95]
  ].forEach((l) => L(l, 0.36, 1.9, 0.4));
  const spin = (az, l, w, ink) => {
    const a = rad(az), k = rr(-0.07, 0.07), p = l.map(([d, y], i) => V(HC.x + HR.x * d * Math.sin(a + k * i), y + (i > 1 ? k : 0), HC.z + HR.z * d * Math.cos(a + k * i)));
    lock(p[0], p[1], p[2], p[3], w, { thick: 0.32, point: 1.9, ink });
  };
  for (const [az, up] of [[180, 0], [148, 0.08], [212, 0.08], [118, 0.02], [242, 0.02]]) {
    const side = Math.abs(az - 180) > 50, w = side ? 0.95 : 1.1;
    if (!side) spin(az, [[0.15, 3.95 + up], [0.62, 4.42 + up], [0.88, 3.7 + up], [1.13, 3.86 + up]], w, 0.5);
    spin(az + 9, [[0.3, 3.8 + up], [0.9, 3.95 + up], [1, 3.05 + up], [1.17, 3.06 + up]], w, 0.6);
    spin(az - 9, [[0.4, 3.4 + up], [1.04, 3.2 + up], [1, 2.4 + up], [1.13, 2.28 + up]], w, 0.7);
    spin(az + 6, [[0.5, 2.9 + up], [1.03, 2.55 + up], [0.92, 1.85 + up], [1, 1.62 + up]], w, 0.8);
    spin(az - 5, [[0.6, 2.4], [0.94, 1.95], [0.74, 1.4], [0.8, 1.1]], w * 0.95, 0.9);
  }
  for (let i = 0; i < 7; i++) {
    const k = i / 3 - 1, x = k * 0.86, z = -1.52 + 0.34 * k * k;
    lock(V(x * 1.15, 2, z - 0.12), V(x * 1.18, 1.5, z - 0.34), V(x * 1.02, 1, z - 0.06), V(x * 0.98 + rr(-0.06, 0.06), 0.6 + 0.14 * Math.abs(k) + rr(-0.13, 0.13), z - 0.02), rr(0.54, 0.8), { ink: 1, thick: 0.3, point: 2.1, give: 0.45 });
  }
  const hair = toHead(merge(locks));
  onProgress(0.35);
  await yieldFrame();
  const torso = profile([
    [-9, 2.24, 1.23, -1.62, -0.25],
    [-8, 2.22, 1.22, -1.59, -0.25],
    [-6.7, 2.18, 1.23, -1.47, -0.25],
    [-5.6, 2.22, 1.29, -1.46, -0.26],
    [-4.6, 2.36, 1.39, -1.56, -0.28],
    [-3.7, 2.56, 1.5, -1.7, -0.3],
    [-3, 2.68, 1.53, -1.8, -0.32],
    [-2.4, 2.73, 1.47, -1.84, -0.34],
    [-1.9, 2.72, 1.3, -1.83, -0.35],
    [-1.5, 2.67, 1.06, -1.8, -0.37],
    [-1.1, 2.54, 0.78, -1.74, -0.4],
    [-0.75, 2.16, 0.54, -1.66, -0.44],
    [-0.45, 1.62, 0.36, -1.54, -0.5],
    [-0.22, 1.02, 0.17, -1.4, -0.54],
    [-0.12, 0.8, 0.06, -1.3, -0.56]
  ], 2.5);
  const TN = 2.5;
  const BOLD = 1.75;
  const folds = (list2, across) => {
    const F = list2.map(([pts, w0, d = 0.05]) => {
      const w = w0 * BOLD, q = new THREE3.CatmullRomCurve3(pts.map((p) => V(p[0] * across, p[1], 0)), false, "centripetal").getPoints(10), ys = q.map((p) => p.y);
      return { q, w, d, lo: Math.min(...ys) - w * 4, hi: Math.max(...ys) + w * 4 };
    });
    return (a, y) => {
      let shade = -4, h = 0;
      const x = a * across;
      for (const f of F) {
        if (y < f.lo || y > f.hi) continue;
        let best = 1e9, bt = 0, side = 1;
        for (let i = 0; i < 10; i++) {
          const p = f.q[i], q = f.q[i + 1], ex = q.x - p.x, ey = q.y - p.y, k = clamp(((x - p.x) * ex + (y - p.y) * ey) / (ex * ex + ey * ey), 0, 1), dx = x - p.x - ex * k, dy = y - p.y - ey * k, d2 = dx * dx + dy * dy;
          if (d2 < best) {
            best = d2;
            bt = (i + k) / 10;
            side = ex * dy - ey * dx > 0 ? 1 : -1;
          }
        }
        const d = Math.sqrt(best), body = Math.pow(Math.sin(Math.PI * Math.pow(clamp(bt, 1e-3, 0.999), 0.62)), 0.8), w = f.w * body;
        shade = Math.max(shade, (w - d) / f.w);
        h += f.d * body * (Math.exp(-Math.pow((side * d - f.w * 1.7) / (f.w * 1.2), 2)) - Math.exp(-Math.pow(d / (f.w * 1.1), 2)));
      }
      return [shade, h];
    };
  };
  const wrinkle = (x, y, z, k) => k * (Math.sin(y * 2.1 + x * 1.3 + Math.sin(y * 0.9) * 1.5) * 0.5 + Math.sin(y * 3.7 - x * 2.2 + z) * 0.3 + Math.sin(x * 3.1 + y * 0.8) * 0.3);
  const shirtDef = { base: PAL.blue, lit: PAL.shirtLit, rim: 0.87, fold: 0.16, plaid: true };
  const plaid = mat(shirtDef), plaidBody = mat({ ...shirtDef, body: true }), plaidUnder = mat({ base: PAL.blue, rim: 9, plaid: true });
  fabric = FLEX.shirt;
  const HI = -0.42, BTN = -1.62, NA = 36, NB = 48, arc = [0];
  for (let j = 1; j <= NB; j++) {
    const a = mix(HI, torso.lo, (j - 1) / NB), b = mix(HI, torso.lo, j / NB);
    arc.push(arc[j - 1] + Math.hypot(b - a, (torso.w(b) - torso.w(a)) * 0.75));
  }
  const openX = curve([[BTN, 0], [-1.32, 0.27], [-1, 0.57], [-0.72, 0.84], [-0.42, 1.12], [0.05, 1.15]]);
  const openAng = (y) => y < BTN ? 0 : Math.asin(Math.min(1, Math.pow(openX(y) / torso.w(y), TN / 2)));
  const bodyFold = folds([
    [[[74, -2.75], [58, -2.55], [42, -2.62]], 0.055, 0.045],
    [[[78, -3.35], [60, -3.55], [44, -4.05]], 0.075, 0.06],
    [[[82, -4.05], [66, -4.6], [54, -5.5]], 0.08, 0.06],
    [[[96, -5.55], [76, -6], [52, -6.1]], 0.085, 0.07],
    [[[98, -6.5], [78, -6.55], [60, -6.95]], 0.07, 0.06],
    [[[34, -6.7], [31, -7.7], [35, -8.8]], 0.06, 0.045],
    [[[70, -7.3], [74, -8.1], [72, -8.95]], 0.075, 0.06],
    [[[104, -2.9], [118, -3.5], [124, -4.5]], 0.075, 0.06],
    [[[102, -3.9], [112, -4.7], [114, -5.6]], 0.07, 0.055],
    [[[100, -5.9], [124, -6.05], [148, -5.75]], 0.085, 0.07],
    [[[104, -6.9], [126, -6.75], [142, -6.5]], 0.065, 0.05],
    [[[118, -7.4], [122, -8.2], [119, -8.95]], 0.07, 0.055],
    [[[164, -2.4], [161, -3.8], [165, -5.2]], 0.05, 0.04]
  ], 2.2 / 57.3);
  const cloth = (p, a) => {
    const [shade, h] = bodyFold(a / rad(1), p.y), d = wrinkle(p.x, p.y, p.z, 0.035 * smooth(-0.6, -2.5, p.y)) + h;
    p.x += d * Math.sin(a);
    p.z += d * Math.cos(a);
    return shade;
  };
  const half = (side) => {
    const len = [], at = (u, v2) => {
      const y = mix(HI, torso.lo, v2), a0 = openAng(y), a = side * mix(a0, Math.PI, u);
      return { y, a0, a, p: ring(torso, y, a) };
    };
    for (let j = 0; j <= NB; j++) {
      const s0 = at(0, j / NB);
      let l = s0.a0 * torso.w(s0.y) * 0.55, q = s0.p;
      const row = [l];
      for (let i = 1; i <= NA; i++) {
        const n = at(i / NA, j / NB).p;
        l += n.distanceTo(q);
        q = n;
        row.push(l);
      }
      len.push(row);
    }
    return grid(NA, NB, (u, v2, i, j) => {
      const { a, p } = at(u, v2), s = len[j][i], crease = cloth(p, a);
      return { p, crease, u: Math.abs(a) < Math.PI / 2 ? side * s : side * (len[j][NA] - s) + 0.14, v: arc[j] };
    });
  };
  cloth_(half(1), plaidBody);
  cloth_(half(-1), plaidBody);
  const vAt = (y) => {
    const t = (HI - y) / (HI - torso.lo) * NB, j = clamp(Math.floor(t), 0, NB - 1);
    return mix(arc[j], arc[j + 1], t - j);
  };
  const onShirt = (x, y, d = 0) => {
    const z = frontZ(torso, x, y);
    return V(x, y, z + wrinkle(x, y, z, 0.035 * smooth(-0.6, -2.5, y)) + d);
  };
  cloth_(grid(3, 26, (u, v2) => {
    const x = mix(-0.2, 0.2, u), y = mix(-1.6, -8.98, v2);
    return { p: onShirt(x, y, 0.035), u: x, v: vAt(y) };
  }, { out: V(0, 0, 1) }), plaid, { line: false });
  chestPen(run(24, (t) => onShirt(-0.2, mix(-1.5, -8.98, t), 0.038)), 0.017, { taper: 0.2, nv: 60 });
  for (const s of [-1, 1]) chestPen(run(12, (t) => {
    const y = mix(BTN, -0.6, t);
    return ring(torso, y, s * openAng(y)).add(V(0, 0, 0.01));
  }), 0.017, { taper: 0 });
  const btn = mat({ base: "#1f4866", lit: PAL.shirtLit, rim: 0.9, cast: 0, thick: 0.02 });
  for (const y of [-1.78, -2.98, -4.25, -5.56, -6.9, -8.2]) {
    const c = onShirt(0, y, 0.05), lie = (torso.f(y + 0.1) - torso.f(y - 0.1)) / 0.2;
    cloth_(grid(8, 2, (u, v2) => {
      const r = 0.105 * Math.sin(v2 * Math.PI / 2), h = 0.035 * Math.cos(v2 * Math.PI / 2), dy = Math.cos(u * TAU) * r * 1.1;
      return { p: V(c.x + Math.sin(u * TAU) * r, c.y + dy, c.z + h + dy * lie) };
    }, { closed: true, out: V(0, 0, 1) }), btn, { cast: false });
    chestPen(run(12, (t) => V(c.x + Math.sin(t * TAU) * 0.112, c.y + Math.cos(t * TAU) * 0.125, c.z + 4e-3 + Math.cos(t * TAU) * 0.125 * lie)), 0.013, { taper: 0 });
  }
  chestPen(run(40, (t) => ring(torso, -8.98, t * TAU)), 0.02, { taper: 0, nv: 80 });
  fabric = FLEX.still;
  const tee = profile([[-2.6, 2.5, 1.34, -1.6, -0.36], [-1.75, 2.3, 1.08, -1.6, -0.38], [-1.4, 1.86, 0.83, -1.56, -0.45], [-1.18, 1.42, 0.56, -1.54, -0.55], [-1.02, 1.15, 0.32, -1.52, -0.62]], 2.2);
  const teeTop = (y, a) => y + 0.42 * smooth(-2, -1.02, y) * (0.5 - 0.5 * Math.cos(a));
  cloth_(grid(28, 8, (u, v2) => {
    const y = mix(-1.02, -2.6, v2), a = u * TAU, p = ring(tee, y, a);
    p.y = teeTop(y, a);
    return { p };
  }, { closed: true }), mat({ base: PAL.tee, lit: PAL.teeLit, rim: 0.85, fold: 0.3 }));
  const band = (r) => run(28, (t) => {
    const a = t * TAU, y = -1.02 - r * 0.17, p = ring(tee, y, a);
    p.y = teeTop(y, a);
    return p.multiply(V(1.012, 1, 1.012));
  });
  chestPen(band(0), 0.02, { taper: 0, nv: 70 });
  chestPen(band(1), 9e-3, { taper: 0, nv: 70 });
  fabric = FLEX.collar;
  const mirror = (a, k = 1) => [...a.slice(1).reverse().map((p) => [-p[0] * k, p[1], p[2]]), ...a];
  const foldL = spline(mirror([[0, 0.24, -1.42], [0.62, 0.2, -1.27], [0.97, 0.08, -0.8], [1.02, -0.12, -0.3], [0.96, -0.42, 0.06], [0.79, -0.78, 0.44], [0.58, -1.1, 0.74]], 0.82));
  const edgeL = spline(mirror([[0, -0.62, -1.72], [0.95, -0.62, -1.62], [1.55, -0.52, -1.05], [1.7, -0.55, -0.25], [1.68, -0.98, 0.5], [1.56, -1.62, 1.03]]));
  const footL = spline(mirror([[0, -0.55, -1.3], [0.62, -0.55, -1.16], [0.9, -0.62, -0.66], [0.92, -0.75, -0.2], [0.86, -0.92, 0.1], [0.7, -1.14, 0.46], [0.5, -1.38, 0.76]], 0.84));
  const over2 = (p) => {
    if (p.y > torso.hi) return 1;
    const w = torso.w(p.y), c = torso.c(p.y), d = p.z > c ? torso.f(p.y) - c : c - torso.b(p.y), k = Math.pow(Math.pow(Math.abs(p.x) / w, TN) + Math.pow(Math.abs(p.z - c) / d, TN), 1 / TN);
    return Math.hypot(p.x, p.z - c) * (1 - 1 / Math.max(k, 0.01));
  };
  const collarPt = (s, v2) => {
    const a = foldL.getPoint(s), b = edgeL.getPoint(s), p = a.clone().lerp(b, v2), h = 0.15 * Math.sin(Math.PI * Math.pow(v2, 0.62)), o = V(p.x * 0.6, 0.75, p.z + 0.45).normalize();
    p.addScaledVector(o, h);
    for (let k = 0; k < 60 && over2(p) < 0.055 + 0.05 * v2; k++) p.addScaledVector(o, 0.012);
    return p;
  };
  const cLen = foldL.getLength();
  cloth_(grid(44, 6, (u, v2) => ({ p: collarPt(u, v2), u: (u - 0.5) * cLen * 1.12, v: v2 * 1.05 + 0.1 })), plaid);
  cloth_(grid(44, 3, (u, v2) => ({ p: collarPt(u, 0).lerp(footL.getPoint(u), v2), u: (u - 0.5) * cLen, v: -v2 * 0.6 })), plaidUnder, { line: false });
  chestPen(run(48, (s) => collarPt(s, 1)), 0.02, { taper: 0, nv: 130 });
  for (const s of [0, 1]) chestPen(run(8, (v2) => collarPt(s, v2)), 0.02, { taper: 0 });
  chestPen(run(44, (s) => collarPt(s, 0)), 0.012, { taper: 0, nv: 110 });
  fabric = FLEX.sleeve;
  const armR = curve([[0, 0.7], [0.12, 0.74], [0.22, 0.73], [0.34, 0.67], [0.48, 0.6], [0.58, 0.6], [0.68, 0.58], [0.85, 0.51], [1, 0.46]]);
  const armCurve = spline([[1.5, -1.18, -0.42], [2.34, -1.42, -0.42], [2.68, -2.2, -0.4], [2.78, -3.5, -0.42], [2.8, -4.95, -0.34], [2.76, -6.45, 0.02], [2.68, -8.2, 0.44]]);
  const armLen = armCurve.getLength(), armFold = folds([
    [[[285, -1.9], [250, -2.35], [215, -3]], 0.06, 0.05],
    [[[60, -2.2], [95, -2.7], [130, -3.5]], 0.065, 0.055],
    [[[290, -2.9], [262, -3.5], [240, -4.3]], 0.06, 0.05],
    [[[300, -4.35], [262, -4.55], [218, -4.38]], 0.07, 0.05],
    [[[285, -5.35], [252, -5.3], [222, -5.05]], 0.055, 0.04],
    [[[62, -4.5], [100, -4.75], [142, -4.6]], 0.06, 0.045],
    [[[120, -5.7], [150, -6.2], [176, -7]], 0.06, 0.05],
    [[[290, -6.6], [255, -7], [212, -6.95]], 0.06, 0.055],
    [[[80, -7.2], [125, -7.45], [172, -7.35]], 0.065, 0.06]
  ], 0.62 / 57.3);
  const armAt = (t, a) => armFold((a / rad(1) % 360 + 360) % 360, -t * armLen);
  cloth_(tube(armCurve, (t, a) => armR(t) * (1 + 0.02 * Math.sin(a * 2 + t * 26) * smooth(0.2, 0.5, t)) + armAt(t, a)[1], { nu: 28, nv: 64, n0: V(-1, 0, 0), girth: 4.48, crease: (t, a) => armAt(t, a)[0] }), plaid);
  {
    const e = armCurve.getPoint(1), d = armCurve.getTangent(1), at = (k) => e.clone().addScaledVector(d, k);
    cloth_(tube([at(-0.12), at(0.1), at(0.35), at(0.62)], (t) => 0.52 + 0.02 * Math.sin(t * Math.PI), { nu: 18, nv: 4, n0: V(-1, 0, 0), girth: 3.92 }), plaid);
    for (const k of [-0.12, 0.62]) chestPen(run(18, (t) => {
      const a = t * TAU, b = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), c = V().crossVectors(d, b);
      return at(k).addScaledVector(b, Math.cos(a) * 0.525).addScaledVector(c, Math.sin(a) * 0.525);
    }), 0.018, { taper: 0, nv: 44 });
    hand(1, at(0.45), d);
  }
  {
    const P2 = [];
    for (let k = 0; k <= 14; k++) {
      const a = mix(-0.1, 1.12, k / 14) * Math.PI;
      for (let t = 0.62; t > 0; t -= 0.01) {
        const c = armCurve.getPointAt(t), T = armCurve.getTangentAt(t), b = V(-1, 0, 0).addScaledVector(T, T.x).normalize(), n = V().crossVectors(T, b), q = c.addScaledVector(b, Math.cos(a + Math.PI) * armR(t)).addScaledVector(n, Math.sin(a + Math.PI) * armR(t) * -1);
        if (q.z > -0.45 && inside(torso, q)) {
          P2.push(q);
          break;
        }
      }
    }
    if (P2.length > 5) chestPen(P2, 0.022, { taper: 0.3, nv: 50 });
  }
  const armPen = (list2, w) => chestPen(list2.map(([t, a]) => {
    const c = armCurve.getPointAt(t), T = armCurve.getTangentAt(t), x = V(1, 0, 0).addScaledVector(T, -T.x).normalize(), z = V().crossVectors(T, x);
    return c.addScaledVector(x, Math.sin(a) * armR(t) * 1.02).addScaledVector(z, Math.cos(a) * armR(t) * 1.02);
  }), w);
  armPen([[0.555, -1.1], [0.575, -0.6], [0.58, 0], [0.565, 0.5]], 0.017);
  armPen([[0.6, -1.2], [0.63, -0.7], [0.635, -0.2]], 0.014);
  armPen([[0.72, -1.2], [0.75, -0.7], [0.755, -0.3]], 0.012);
  fabric = FLEX.shirt;
  chestPen([[1.45, -6.6], [1.7, -6.1], [1.98, -5.7]].map((p) => onShirt(p[0], p[1], 0)), 0.013);
  chestPen([[0.5, -7.7], [0.9, -7.35], [1.4, -7.2]].map((p) => onShirt(p[0], p[1], 0)), 0.012);
  onProgress(0.6);
  await yieldFrame();
  fabric = FLEX.jacket;
  const jk = { n: 2.5, lo: -9.1, hi: 0.05, w: (y) => torso.w(y) + 0.3 + 0.14 * smooth(-3, -8, y), f: (y) => torso.f(y) + 0.17, b: (y) => {
    const b = torso.b(y) - 0.2 - 0.24 * smooth(-1.35, -0.65, y);
    return y < -2.7 ? mix(b, torso.b(-2.7) - 0.2, 0.85 * smooth(-2.7, -4.4, y)) : b;
  }, c: (y) => torso.c(y) };
  const jacket = mat({ base: PAL.jacket, lit: PAL.jacketLit, rim: 0.52, fold: 0.7 }), ribM = mat({ base: PAL.jacket, lit: PAL.jacketLit, shade: "#120d09", rim: 0.62, fold: 0.1, rib: true });
  jkEdgeX = curve([[-9.1, -2.02], [-8.2, -1.92], [-6.4, -1.52], [-5.4, -1.28], [-3.45, -0.94], [-1.9, -0.8], [-1.4, -0.86], [-0.9, -1.1], [-0.4, -1.45], [0.05, -1.6]]);
  const jkAng = (y) => -Math.asin(Math.pow(Math.min(1, Math.abs(jkEdgeX(y)) / jk.w(y)), TN / 2));
  const jkBack = curve([[-9.1, 0.34], [-7, 0.25], [-5, 0.18], [-3, 0.1], [-1.2, 0.05], [0.05, 0.05]]);
  const jkPt = (u, y, d = 0) => {
    const a = mix(jkAng(y), -Math.PI + jkBack(y) + 0.03 * Math.sin(y * 1.7), u), p = ring(jk, y, a), k = wrinkle(p.x * 1.2, p.y * 0.55, p.z, 0.075) * (1 - 0.7 * smooth(0.9, 1, u)) - 0.13 * smooth(0.95, 1, u) + d;
    p.x += Math.sin(a) * k;
    p.z += Math.cos(a) * k;
    return p;
  };
  cloth_(grid(36, 32, (u, v2) => ({ p: jkPt(u, mix(-0.26 * smooth(0.45, 0.7, u) - 0.95 * smooth(0.86, 0.97, u), -8.45, v2)), u: u * 9, v: v2 })), jacket);
  cloth_(grid(36, 3, (u, v2) => ({ p: jkPt(u, mix(-8.4, -9.05, v2), -0.04 + 0.07 * Math.sin(v2 * Math.PI)), u: u * 9, v: v2 })), ribM);
  cloth_(tube(run(24, (t) => jkPt(0, mix(-0.4, -9, t))), () => 0.055, { nu: 5, nv: 28 }), jacket);
  cloth_(tube(run(24, (t) => jkPt(1, mix(-0.95, -9, t), 0.05)), () => 0.06, { nu: 5, nv: 28 }), jacket);
  fabric = FLEX.jacketArm;
  const jkArm = spline([[-1.45, -1.02, -0.42], [-2.25, -1.26, -0.42], [-2.92, -2.2, -0.38], [-3.2, -3.6, -0.36], [-3.3, -5.1, -0.28], [-3.16, -6.6, 0.02], [-3, -7.85, 0.34]]);
  const jkR = curve([[0, 0.86], [0.14, 0.9], [0.3, 0.8], [0.5, 0.72], [0.75, 0.66], [0.92, 0.62], [1, 0.52]]);
  cloth_(tube(jkArm, (t, a) => jkR(t) * (1 + 0.045 * Math.sin(a * 2 + t * 21) + 0.03 * Math.sin(a * 3 - t * 33)), { nu: 20, nv: 36, n0: V(1, 0, 0) }), jacket);
  {
    const e = jkArm.getPoint(1), d = jkArm.getTangent(1), at = (k) => e.clone().addScaledVector(d, k);
    cloth_(tube([at(-0.05), at(0.2), at(0.5)], (t) => 0.5 - 0.03 * t + 0.03 * Math.sin(t * Math.PI), { nu: 18, nv: 4, n0: V(1, 0, 0), girth: 3 }), ribM);
    hand(-1, at(0.35), d);
  }
  fabric = FLEX.hood;
  const hood = (pts, rs) => cloth_(tube(spline(pts), (t, a) => {
    const r = rs(t) * (1 + 0.07 * Math.sin(a * 2 + t * 13) + 0.05 * Math.sin(a * 3 - t * 21));
    return [r, r * 0.86];
  }, { nu: 14, nv: 28, n0: V(-1, 0, 0) }), jacket);
  hood([[-0.62, -1.72, 1.04], [-0.86, -1.06, 0.9], [-1.18, -0.58, 0.62], [-1.32, -0.27, -0.02], [-1.31, -0.17, -0.8], [-1.04, -0.17, -1.46], [-0.62, -0.21, -1.88], [-0.26, -0.4, -2.03], [-0.16, -0.92, -2.1], [-0.21, -1.6, -2.09], [-0.34, -2.15, -2.02]], curve([[0, 0.03], [0.09, 0.2], [0.24, 0.36], [0.41, 0.42], [0.57, 0.34], [0.68, 0.27], [0.8, 0.19], [1, 0.09]]));
  hood([[-0.8, -1.35, 1.06], [-1.38, -0.86, 0.74], [-1.88, -0.62, 0.16], [-2.02, -0.56, -0.6], [-1.78, -0.62, -1.26], [-1.42, -0.9, -1.66], [-1.1, -1.25, -1.86]], curve([[0, 0.03], [0.17, 0.2], [0.4, 0.36], [0.63, 0.43], [0.86, 0.38], [1, 0.2]]));
  fabric = FLEX.pouch;
  const soft = mat({ base: PAL.jacket, lit: PAL.jacketLit, rim: 0.6, fold: 0.12 });
  const pouch = (x, y, h) => {
    const al = Math.asin(Math.min(1, Math.pow(Math.min(1, Math.abs(x) / jk.w(y)), TN / 2))), a = -Math.PI + al, p = ring(jk, y, a);
    return p.add(V(Math.sin(a) * h, 0, Math.cos(a) * h));
  };
  const pouchAt = (th, q, d = 0) => {
    const c = Math.cos(th), s = Math.sin(th), x = -1.04 + 0.94 * q * c, y = -1.24 + 1.04 * q * s - 0.1 * q * q * Math.max(0, -s) * (1 - c * c);
    return pouch(Math.min(x, -0.03), y, -0.07 - 0.3 * smooth(0.88, 1, q) + d + 0.44 * Math.pow(1 - Math.pow(q, 2.6), 0.62) * (1 - 0.3 * s * q) * (1 + 0.1 * Math.sin(x * 4.2 + y * 2.6)));
  };
  cloth_(grid(16, 16, (u, v2) => {
    const a = 2 * u - 1, b = 1 - 2 * v2, x = a * Math.sqrt(1 - b * b / 2), y = b * Math.sqrt(1 - a * a / 2);
    return { p: pouchAt(Math.atan2(y, x), Math.min(1, Math.hypot(x, y))) };
  }, { out: V(0, 0, -1) }), soft);
  fabric = FLEX.loose;
  const onBackOf = (x, y, h) => {
    const al = Math.asin(Math.pow(Math.min(1, Math.abs(x) / jk.w(y)), TN / 2)) * Math.sign(x), a = -Math.PI - al;
    return ring(jk, y, a).add(V(Math.sin(a) * h, 0, Math.cos(a) * h));
  };
  const drop = onBackOf(-0.44, -2.75, 0.13), loose = new THREE3.CatmullRomCurve3([onBackOf(-0.86, -1.3, 0.02), onBackOf(-0.62, -2, 0.1), drop, ...[-3.9, -5.1, -6.3, -7.5].map((y, i) => V(drop.x + 0.015 * (i + 1), y, drop.z + 0.012 * (i + 1)))], false, "centripetal");
  const looseW = curve([[0, 0.56], [0.14, 0.62], [0.34, 0.58], [0.6, 0.55], [0.85, 0.52], [1, 0.47]]), looseD = curve([[0, 0.2], [0.2, 0.2], [0.4, 0.135], [1, 0.125]]);
  const looseR = (t, a) => {
    const k = Math.sin(a), pleat = 1 + (0.16 * Math.cos(Math.cos(a) * 7.2 + t * 1.1) + 0.07 * Math.cos(Math.cos(a) * 13 + 2)) * smooth(0.12, 0.4, t);
    return [looseD(t) * pleat * (1 + 0.12 * Math.abs(k)), looseW(t)];
  };
  cloth_(tube(loose, looseR, { nu: 20, nv: 34, n0: V(1, 0, 0) }), soft);
  {
    const e = loose.getPoint(1), d = loose.getTangent(1), at = (k) => e.clone().addScaledVector(d, k);
    cloth_(tube([at(-0.05), at(0.2), at(0.52)], (t) => [0.145 - 0.01 * t, 0.47 - 0.02 * t], { nu: 18, nv: 4, n0: V(1, 0, 0), girth: 2.6 }), ribM);
    paintOn(tube([at(0.44), at(0.45)], (t) => [0.115 * (1 - t), 0.425 * (1 - t)], { nu: 14, nv: 2, n0: V(1, 0, 0) }), "#120d09");
  }
  const lining = mat({ base: PAL.jacketIn, lit: PAL.jacketLit, rim: 0.9, fold: 0.1 });
  const toShirt = (p, v2) => {
    const al = Math.asin(Math.pow(Math.min(1, Math.abs(p.x) / torso.w(p.y)), TN / 2)) * Math.sign(p.x), q = ring(torso, p.y, -Math.PI - al);
    return p.clone().lerp(V(p.x, p.y, q.z + 0.14), v2);
  };
  cloth_(grid(3, 24, (u, v2) => ({ p: toShirt(loose.getPointAt(mix(0.12, 1, v2)), u) }), { out: V(1, 0, 0) }), lining, { line: false });
  fabric = FLEX.jacket;
  cloth_(grid(3, 24, (u, v2) => ({ p: toShirt(jkPt(1, mix(-1.1, -8.95, v2), 0.03), u) }), { out: V(1, 0, 0) }), lining, { line: false });
  const onJacket = (x, y, d = 0) => {
    const t = Math.min(1, Math.abs(x) / jk.w(y)), a = -Math.asin(Math.pow(t, TN / 2)), p = ring(jk, y, a);
    return V(x, y, p.z + wrinkle(p.x * 1.2, p.y * 0.55, p.z, 0.075) * Math.cos(a) + d);
  };
  const orange = mat({ base: PAL.orange, lit: "#d9682c", rim: 0.86, cast: 1, fold: 0.1 });
  const strip = (x0, y0, x1, y1, w0, w1) => cloth_(grid(2, 14, (u, v2) => {
    const x = mix(x0, x1, v2) + mix(-0.5, 0.5, u) * mix(w0, w1, smooth(0, 0.35, v2)), y = mix(y0, y1, v2) + (u - 0.5) * 0.05;
    return { p: onJacket(x, y, 0.06) };
  }, { out: V(0, 0, 1) }), orange, { line: false, cast: false });
  strip(-1, -1.55, -1.3, -3.98, 0.13, 0.16);
  strip(-0.86, -2.35, -1.09, -4.18, 0.05, 0.13);
  const leaf = (x, y, ang, len, w) => cloth_(grid(2, 6, (u, v2) => {
    const k = Math.sin(Math.PI * Math.pow(v2, 0.8)) * w * (u - 0.5), dx = Math.cos(ang), dy = Math.sin(ang);
    return { p: onJacket(x + dx * len * v2 - dy * k, y + dy * len * v2 + dx * k, 0.055) };
  }, { out: V(0, 0, 1) }), orange, { line: false, cast: false });
  const sprig = (x, y, k, list2) => list2.forEach(([a, l]) => leaf(x + Math.cos(rad(a)) * 0.07, y + Math.sin(rad(a)) * 0.07, rad(a), l * k, 0.095 * k));
  sprig(-2.1, -4.18, 1, [[75, 0.62], [108, 0.55], [140, 0.42], [172, 0.38], [42, 0.42], [15, 0.26], [235, 0.24]]);
  sprig(-1.62, -5.35, 0.9, [[35, 0.42], [60, 0.36], [10, 0.3], [205, 0.26]]);
  sprig(-2.42, -5.95, 0.9, [[112, 0.52], [140, 0.36], [75, 0.34], [330, 0.24]]);
  sprig(-2.28, -7.3, 0.9, [[115, 0.5], [88, 0.42], [150, 0.36], [215, 0.26], [330, 0.2]]);
  const GLOW = "#5b3820", leafShape = (v2) => Math.pow(Math.sin(Math.PI * Math.pow(v2, 0.75)), 0.8);
  const onArm = (tt, a, lift = 0) => {
    const t = clamp(tt, 0, 1), c = jkArm.getPointAt(t), T = jkArm.getTangentAt(t), x = V(1, 0, 0).addScaledVector(T, -T.x).normalize(), z = V().crossVectors(T, x), R = jkR(t) * 1.05 + lift;
    return c.addScaledVector(x, Math.sin(a) * R).addScaledVector(z, Math.cos(a) * R);
  };
  const glow = (x, y, ang, len, w) => paintOn(grid(2, 8, (u, v2) => {
    const k = leafShape(v2) * w * (u - 0.5), dx = Math.cos(ang), dy = Math.sin(ang);
    return { p: onJacket(x + dx * len * v2 - dy * k, y + dy * len * v2 + dx * k, 0.03) };
  }, { out: V(0, 0, 1) }), GLOW);
  const armGlow = (t0, t1, a0, a1, w) => paintOn(flex(grid(4, 10, (u, v2) => ({ p: onArm(mix(t0, t1, v2), mix(a0, a1, v2) + leafShape(v2) * w * (u - 0.5), 0.02) }), { out: V(-0.5, 0, 1) }), FLEX.jacketArm), GLOW);
  armGlow(0.17, 0.36, -0.62, -0.78, 0.5);
  armGlow(0.3, 0.47, -0.12, -0.42, 0.2);
  armGlow(0.42, 0.62, -0.98, -1.05, 0.34);
  armGlow(0.62, 0.8, -0.55, -0.75, 0.22);
  glow(-1.62, -6.2, rad(-107), 1.2, 0.08);
  glow(-1.3, -4.7, rad(-101), 0.9, 0.05);
  const jkPen = (pts, w) => chestPen(pts.map((p) => onJacket(p[0], p[1], 0)), w);
  jkPen([[-1.32, -1.75], [-1.42, -2.6], [-1.4, -3.5]], 0.014);
  jkPen([[-2.02, -4.9], [-2.05, -5.7], [-2.3, -6.6], [-2.42, -7.6]], 0.014);
  jkPen([[-1.52, -5.9], [-1.75, -6.9], [-2.06, -8.3]], 0.012);
  fabric = FLEX.jacketArm;
  const jkArmPen = (list2, w) => chestPen(list2.map(([t, a]) => onArm(t, a)), w);
  jkArmPen([[0.54, 1], [0.57, 0.5], [0.575, -0.1], [0.55, -0.6]], 0.017);
  jkArmPen([[0.6, 1.1], [0.64, 0.6], [0.645, 0.1]], 0.014);
  jkArmPen([[0.8, 1], [0.83, 0.5], [0.84, -0.1]], 0.014);
  fabric = FLEX.jacket;
  for (const [pts, w] of [[[[0.93, -2.7], [0.9, -3.8], [0.92, -5], [0.88, -6.2]], 0.014], [[[0.84, -3.1], [0.8, -4.2], [0.81, -5.3]], 0.013], [[[0.76, -5.6], [0.8, -6.6], [0.78, -7.8]], 0.013], [[[0.71, -2.9], [0.735, -3.6], [0.73, -4.5]], 0.014]])
    chestPen(new THREE3.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], 0))).getPoints(10).map((p) => jkPt(p.x, p.y, 0)), w);
  const backGlow = (u0, y0, u1, y1, w) => paintOn(grid(2, 9, (u, v2) => ({ p: jkPt(mix(u0, u1, v2) + leafShape(v2) * w * (u - 0.5), mix(y0, y1, v2), 0.03) }), { out: V(0, 0, -1) }), GLOW);
  backGlow(0.875, -3, 0.85, -4.6, 0.03);
  backGlow(0.8, -4.6, 0.785, -6.6, 0.026);
  backGlow(0.915, -5.2, 0.905, -7.4, 0.018);
  fabric = FLEX.shirt;
  const onShirtBack = (a, y) => {
    const p = ring(torso, y, a), k = wrinkle(p.x, p.y, p.z, 0.035 * smooth(-0.6, -2.5, y));
    p.x += k * Math.sin(a);
    p.z += k * Math.cos(a);
    return p;
  };
  chestPen(run(20, (t) => onShirtBack(mix(0.62, 1.03, t) * Math.PI, -1.95 - 0.1 * Math.sin(Math.PI * t))), 0.015, { taper: 0.2, nv: 50 });
  for (const k of [0.955, 0.985]) chestPen(run(12, (t) => onShirtBack(k * Math.PI, mix(-1.98, -4.6, t))), 0.01, { taper: 0.6 });
  onProgress(0.75);
  await yieldFrame();
  function hand(s, at, dir) {
    const d = dir.clone().add(V(0, -1.1, 0)).normalize(), o0 = V(s, 0, 0).addScaledVector(d, -s * d.x).normalize(), f0 = V(0, 0, 1).addScaledVector(d, -d.z).normalize(), tw = rad(26);
    const f = f0.clone().multiplyScalar(Math.cos(tw)).addScaledVector(o0, -Math.sin(tw)), o = o0.clone().multiplyScalar(Math.cos(tw)).addScaledVector(f0, Math.sin(tw));
    const go = (p) => V().addScaledVector(f, p.x).addScaledVector(d, p.y).addScaledVector(o, p.z), put = (p) => go(p).add(at);
    const kind = fabric, limb2 = s > 0 ? 1 : 0, grip = (g2, rigid) => flex(g2, kind, (p, i) => [1, 1, rigid?.(i) ? HAND_MARK.thumb : Math.max(HAND_MARK.skin, 1 + smooth(1, 1.95, p.clone().sub(at).dot(d))), limb2]);
    JOINT[limb2 * 4 + 3] = put(V(0, 1, 0.03));
    TIP[limb2] = V().crossVectors(o, d).normalize();
    PALM[limb2] = { at: at.clone().sub(HIP), f: f.clone(), d: d.clone(), o: o.clone() };
    const g = new THREE3.BufferGeometry(), P2 = HAND.P.map(put), N2 = HAND.N.map(go);
    const flat3 = (l) => {
      const a = new Float32Array(l.length * 3);
      l.forEach((p, i) => p.toArray(a, i * 3));
      return new THREE3.BufferAttribute(a, 3);
    };
    g.setAttribute("position", flat3(P2));
    g.setAttribute("normal", flat3(N2));
    g.setAttribute("uv", new THREE3.Float32BufferAttribute(new Float32Array(P2.length * 2), 2));
    const e1 = V(), e2 = V();
    g.setIndex(HAND.I.flatMap(([a, b, c]) => e1.subVectors(P2[b], P2[a]).cross(e2.subVectors(P2[c], P2[a])).dot(N2[a]) < 0 ? [a, c, b] : [a, b, c]));
    cloth_(grip(g, (i) => HAND.thumb[i]), skinM < 0 ? skinM = mat({ base: PAL.skin, lit: PAL.skinLit, shade: PAL.skinTint, rim: 0.74, thick: 0.022 }) : skinM);
    for (const nail of HAND.nails) paintOn(grip(grid(3, 4, (_u, _v, i, j) => ({ p: put(nail.pts[j * 4 + i]) }), { out: o }), () => nail.thumb), "#d8955a");
    for (const m of HAND.marks) paintOn(grip(pen(m.map(put), 9e-3, { nv: 12 })), PAL.ink, 0.5);
  }
  const legBones = (s) => (p) => {
    const k = clamp(Math.abs(p.x) / 1.7, 0, 1), f = smooth(-1, 0.75, p.z), top = mix(mix(-10.55, -9.25, k), mix(-10.7, -8.6, k), f);
    return [smooth(top, top - mix(2.5, 1.3, f), p.y), smooth(mix(-13.25, -13.45, f), mix(-14.95, -14.75, f), p.y), 0, s > 0 ? 3 : 2];
  };
  const HEM = FLOOR + 1.4, seat = profile([[-11.8, 2.26, 1.1, -1.52, -0.22], [-10.5, 2.28, 1.1, -1.62, -0.22], [-9.6, 2.2, 1.09, -1.56, -0.24], [-9, 2.1, 1.05, -1.46, -0.25], [-8, 1.98, 1, -1.34, -0.25]], 2.5);
  const lx = curve([[HEM, 1.74], [-17.2, 1.68], [-15, 1.55], [-13.5, 1.44], [-11.8, 1.28], [-10.2, 1.18]]), lw = curve([[HEM, 1], [-17.6, 0.96], [-15.2, 0.93], [-13.6, 0.95], [-12.2, 1.06], [-10.2, 1.16]]);
  const lz = curve([[HEM, -0.24], [-17.4, -0.34], [-15.2, -0.3], [-13.5, -0.12], [-11.8, -0.18], [-10.2, -0.24]]), ld = curve([[HEM, 1.06], [-17.6, 1], [-15.2, 0.98], [-13.6, 1], [-12.2, 1.16], [-10.2, 1.33]]);
  const legFold = folds([
    [[[-84, -10.45], [-48, -10.75], [-8, -10.75]], 0.075, 0.05],
    [[[-80, -10.85], [-52, -11.45], [-26, -12.1]], 0.07, 0.05],
    [[[264, -10.6], [232, -10.95], [200, -10.95]], 0.07, 0.05],
    [[[-72, -13.35], [-40, -13.75], [2, -13.72]], 0.07, 0.05],
    [[[84, -13.1], [56, -13.55], [24, -13.75]], 0.06, 0.045],
    [[[118, -13], [158, -13.4], [198, -13.42]], 0.085, 0.06],
    [[[240, -13.25], [212, -13.72], [176, -13.86]], 0.075, 0.055],
    [[[70, -14.7], [58, -15.6], [50, -16.5]], 0.05, 0.04],
    [[[-76, -17.25], [-40, -17.7], [8, -17.75]], 0.08, 0.06],
    [[[92, -17], [58, -17.5], [16, -17.72]], 0.075, 0.06],
    [[[-62, -18.05], [-18, -18.3], [34, -18.18]], 0.075, 0.055],
    [[[116, -17.1], [146, -17.58], [186, -17.7]], 0.08, 0.06],
    [[[246, -17.55], [214, -18.02], [170, -18.2]], 0.075, 0.055]
  ], 1 / 57.3);
  const legAt = (s, a, y, lift = 0) => {
    const cx = lx(y), rx = lw(y), cz = lz(y), rz = ld(y), k = smooth(-10.9, -9.7, y), out = V(cx + rx * spow(Math.sin(a), 0.92), y, cz + rz * spow(Math.cos(a), 0.92));
    if (k > 0) {
      const ov = 0.026;
      let q;
      if (a >= 0 && a <= Math.PI) q = ring(seat, y, mix(-ov, Math.PI + ov, a / Math.PI));
      else {
        const f = ring(seat, y, -ov), b = ring(seat, y, Math.PI + ov), t = a < 0 ? 0.5 + (a + Math.PI / 2) / Math.PI : (a - Math.PI) / Math.PI;
        q = V(f.x, y, mix(b.z, f.z, clamp(t, 0, 1)));
      }
      out.lerp(q, k);
    }
    out.x += Math.sin(a) * lift;
    out.z += Math.cos(a) * lift;
    out.x *= s;
    return out;
  };
  const LU = 28, LV = 56, foldAt = (s, a, y) => legFold(s > 0 ? a : a - 9, s > 0 ? y : y * 0.985 - 0.1);
  const pantsParts = [];
  for (const s of [-1, 1]) pantsParts.push({ geo: bones(grid(LU, LV + 3, (u, _v, _i, j) => {
    const a = -Math.PI / 2 + u * TAU, lip = Math.max(0, j - LV), y0 = mix(-8.1, HEM, Math.min(1, j / LV)), f = lip ? [-4, 0] : foldAt(s, a / rad(1), y0), end = smooth(HEM + 0.9, HEM, y0), hem = (0.06 * Math.cos(a) - 0.05) * end;
    const p = legAt(s, a, y0, f[1] * smooth(-9.3, -10.3, y0) + wrinkle(a * 1.3 + s, y0 * 0.8, s * 2, 0.03) * smooth(-9.6, -11, y0) + [0, -0.07, -0.12, -0.16][lip]);
    p.y += hem + [0, 0, 0.1, 0.45][lip];
    return { p, crease: f[0] };
  }, { closed: true }), legBones(s)) });
  pantsParts.push({ line: false, geo: bones(grid(12, 6, (u, v2) => {
    const a = u * TAU, b = Math.PI * v2;
    return { p: V(0.24 * Math.sin(b) * Math.cos(a), -10.62 + 0.42 * Math.cos(b), -0.22 + 0.86 * Math.sin(b) * Math.sin(a)), crease: -4 };
  }, { closed: true }), () => [0, 0, 0, 2]) });
  pantsParts.push({ geo: bones(grid(30, 16, (u, v2) => {
    const a = u * TAU, b = Math.PI * (v2 - 0.5), w = spow(Math.cos(b), 0.62);
    return { p: V(2.33 * w * spow(Math.sin(a), 0.8), -9.86 + 1.3 * spow(Math.sin(b), 0.72), -0.34 + (Math.cos(a) < 0 ? 1.5 : 1.36) * w * spow(Math.cos(a), 0.8)), crease: -9 };
  }, { closed: true, out: V(0, 0, 1) }), () => [0, 0, 0, 2]) });
  const legLines = [], legPen = (s, pts, w, o) => legLines.push(bones(pen(pts.map(([a, y]) => {
    const e = smooth(HEM + 0.9, HEM, y), p = legAt(s, a, y, foldAt(s, (a / rad(1) + 90) % 360 - 90, y)[1] * smooth(-9.3, -10.3, y) + wrinkle(a * 1.3 + s, y * 0.8, s * 2, 0.03) * smooth(-9.6, -11, y) + 4e-3);
    p.y += (0.06 * Math.cos(a) - 0.05) * e;
    return p;
  }), w, o), legBones(s)));
  const turnFor = (x, y) => {
    let a = Math.PI / 2, b = Math.PI;
    for (let i = 0; i < 18; i++) {
      const m = (a + b) / 2;
      if (legAt(1, m, y).x > x) a = m;
      else b = m;
    }
    return a;
  };
  for (const s of [-1, 1]) {
    legPen(s, run(36, (t) => [Math.PI / 2 + 0.06, mix(-9, HEM + 0.02, t)]), 0.01, { taper: 0.1, nv: 90 });
    legPen(s, run(20, (t) => [-Math.PI / 2 + t * TAU, HEM + 0.24]), 9e-3, { taper: 0, nv: 56 });
    legPen(s, run(10, (t) => [rad(mix(34, 74, Math.pow(t, 0.7))), mix(-8.9, -10.05, Math.pow(t, 1.5))]), 0.014);
    legPen(s, [[0.62, -9], [0.62, -10.35], [1.1, -10.72], [1.58, -10.35], [1.58, -9]].flatMap((q, i, A) => i ? run(4, (t) => [mix(A[i - 1][0], q[0], t), mix(A[i - 1][1], q[1], t)]) : []).map(([x, y]) => [turnFor(x, y), y]), 0.013, { taper: 0.1, nv: 50 });
  }
  legLines.push(pen(run(10, (t) => {
    const y = mix(-8.9, -10.45, t);
    return ring(seat, y, 0).add(V(0, 0, 6e-3));
  }), 0.013), pen(run(10, (t) => {
    const y = mix(-8.9, -10.5, t);
    return ring(seat, y, Math.PI).add(V(0, 0, -6e-3));
  }), 0.012));
  for (const g of legLines) if (!g.attributes.aLimb) bones(g, legBones(1));
  const shoeMats = [{ base: PAL.shoe, lit: PAL.shoeLit, shade: PAL.shoeShade, rim: 0.7, fold: 0.08, thick: 0.024 }, { base: PAL.sole, lit: PAL.shoeLit, shade: PAL.shoeShade, rim: 0.72, fold: 0.05, thick: 0.024 }, { base: "#cfc5b6", lit: PAL.shoe, shade: PAL.shoeShade, rim: 0.95 }];
  const ZC = 0.57, ZL = 1.86, out_ = curve([[-1.3, 0.58], [-0.4, 0.57], [0.5, 0.64], [1.3, 0.78], [2, 0.74], [2.45, 0.7]]), in_ = curve([[-1.3, 0.56], [-0.4, 0.5], [0.5, 0.5], [1.3, 0.7], [2, 0.72], [2.45, 0.7]]), bend = (z) => -0.13 * smooth(0.3, 2.3, z);
  const topOf = curve([[-1.3, 1.3], [-1, 1.52], [-0.4, 1.62], [0.2, 1.6], [0.62, 1.47], [0.95, 1.24], [1.3, 1.03], [1.7, 0.87], [2.1, 0.8], [2.45, 0.78]]), spring = (z) => 0.15 * Math.pow(smooth(1.2, 2.7, z), 1.5);
  const plan = (th, grow) => {
    const z = ZC + ZL * Math.cos(th), sn = Math.sin(th), w = sn > 0 ? out_(z) : in_(z);
    return V(bend(z) + spow(sn, 0.58) * w * (1 + grow / w), spring(z), z + grow * spow(Math.cos(th), 1.6));
  };
  const upper = (t, ph, lift = 0) => {
    const z = ZC - ZL * Math.cos(Math.PI * t), cap = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.58), c = Math.cos(ph), w = c > 0 ? out_(z) : in_(z), front = t > 0.5 ? Math.pow(cap, 0.72) : Math.pow(cap, 0.22), H = (topOf(z) - 0.28) * front, narrow = mix(1, 0.8, smooth(0.35, -0.2, Math.abs(z - 0.1) / 1.4) * Math.sin(ph));
    return V(bend(z) + spow(c, mix(0.74, 0.62, smooth(1, 2, z))) * (w * cap * narrow + lift), 0.28 + spring(z) + spow(Math.sin(ph), mix(0.86, 0.72, smooth(0.9, 1.9, z))) * (H + lift), z + (t > 0.9 ? lift : 0));
  };
  const tz = (z) => Math.acos(clamp((ZC - z) / ZL, -1, 1)) / Math.PI;
  const shoe = [], sole = [], shoeInk = [], laces = [], tongue = [];
  const SV = 24;
  shoe.push(grid(16, SV, (u, _v, _i, j) => {
    const e = j < 1 || j > SV - 1, p = upper(j < 1 ? 3e-3 : j > SV - 1 ? 0.997 : mix(3e-3, 0.997, Math.pow((j - 1) / (SV - 2), 1.15)), Math.PI * u);
    if (e) p.x = bend(p.z);
    return { p };
  }, { out: V(0, 1, 0) }));
  {
    const rows = [[0.02, -0.16], [0, -0.04], [0.05, 0.025], [0.18, 0.045], [0.31, 0.04], [0.355, 0], [0.36, -0.1]];
    sole.push(grid(32, rows.length - 1, (u, _v, _i, j) => {
      const p = plan(u * TAU, rows[j][1]);
      p.y += rows[j][0];
      return { p };
    }, { closed: true }));
    sole.push(grid(32, 2, (u, v2) => {
      const p = plan(u * TAU, -0.16), m = bend(p.z);
      p.x = m + (p.x - m) * (1 - v2);
      p.y += 0.02;
      return { p };
    }, { out: V(0, -1, 0) }));
  }
  const shoePen = (pts, w, o) => shoeInk.push(pen(pts, w, o));
  shoePen(run(36, (t) => {
    const p = plan(t * TAU, 0.046);
    p.y += 0.262;
    return p;
  }), 0.01, { taper: 0, nv: 80 });
  shoePen(run(14, (t) => {
    const ph = Math.PI * mix(0.05, 0.95, t), c = Math.cos(ph);
    return upper(tz(1.62 - 0.42 * c * c), ph, 4e-3);
  }), 0.013, { taper: 0.2, nv: 30 });
  for (const k of [-1, 1]) {
    const side = (z, off) => upper(tz(z), Math.PI * (0.5 - k * off), 4e-3), sew = (l, w, taper) => shoePen(new THREE3.CatmullRomCurve3(l.map((q) => side(q[0], q[1]))).getPoints(10), w, { taper });
    sew([[1.44, 0], [1.42, 0.07], [1.3, 0.135], [1, 0.165], [0.7, 0.19], [0.42, 0.21]], 0.012, 0.1);
    sew([[1.2, 0.15], [1.02, 0.27], [0.72, 0.38], [0.46, 0.455]], 0.012, 0.3);
    sew([[-0.62, 0.12], [-0.7, 0.26], [-0.86, 0.4], [-0.92, 0.47]], 0.012, 0.3);
  }
  tongue.push(grid(5, 7, (u, v2) => ({ p: upper(tz(mix(0.42, 1.38, v2)), Math.PI * (0.5 + (u - 0.5) * 2 * mix(0.19, 0.1, Math.pow(v2, 3))), 0.01) }), { out: V(0, 1, 0) }));
  [1.3, 1.13, 0.96, 0.8].forEach((z, i) => {
    const sl = (i % 2 ? 1 : -1) * 0.055;
    laces.push(tube(run(6, (t) => {
      const o = mix(-0.205, 0.205, t) * (1 - 0.18 * smooth(1, 1.35, z));
      return upper(tz(z + sl * (t - 0.5) * 2), Math.PI * (0.5 + o), 0.035 + 0.035 * Math.sin(t * Math.PI));
    }), () => 0.038, { nu: 5, nv: 7 }));
  });
  {
    const on = (z, o, l) => upper(tz(z), Math.PI * (0.5 + o), l), K = on(1.15, 0, 0.08);
    const still3 = (g) => {
      for (const k of ["aSide1", "aSide2", "aLong1", "aLong2"]) fillAttr(g, k, [0, 0, 0]);
      fillAttr(g, "aFree", [0, 0]);
    };
    laces.push(tube([on(1.15, -0.032, 0.055), on(1.15, 0, 0.085), on(1.15, 0.032, 0.055)], (t) => 0.07 * Math.sqrt(Math.max(0.05, 1 - Math.pow(2 * t - 1, 2))), { nu: 6, nv: 5 }));
    for (const g of laces) still3(g);
    const free = (p) => smooth(0.05, 0.5, p.distanceTo(K));
    const strand = (path, radius, nu, nv) => {
      const fine = new THREE3.CatmullRomCurve3(path.map((q) => V(q[0], q[1], q[2]))).getPoints(20), lay = (dx, dz) => tube(fine.map((q) => {
        const w = free(on(q.x, q.y, q.z)), wide = on(q.x, q.y + 0.02, q.z).distanceTo(on(q.x, q.y - 0.02, q.z)) / 0.04;
        return on(q.x + dz * w, q.y - dx * w / wide, q.z);
      }), () => radius, { nu, nv });
      const g = lay(0, 0), n = g.attributes.position.count, at = (h, i) => V().fromBufferAttribute(h.attributes.position, i);
      still3(g);
      for (const [a, b, d, one, two] of [[lay(DRAG.x, 0), lay(-DRAG.x, 0), DRAG.x, "aSide1", "aSide2"], [lay(0, DRAG.z), lay(0, -DRAG.z), DRAG.z, "aLong1", "aLong2"]]) for (let i = 0; i < n; i++) {
        const o = at(g, i), p = at(a, i), m = at(b, i);
        p.clone().sub(m).divideScalar(2 * d).toArray(g.attributes[one].array, i * 3);
        p.add(m).addScaledVector(o, -2).divideScalar(2 * d * d).toArray(g.attributes[two].array, i * 3);
      }
      for (let i = 0; i < n; i++) {
        const o = at(g, i);
        g.attributes.aFree.setXY(i, free(o), o.z);
      }
      laces.push(g);
    };
    for (const k of [-1, 1]) {
      strand([[1.15, 0, 0.075], [1.08, k * 0.085, 0.115], [1.07, k * 0.175, 0.115], [1.17, k * 0.245, 0.075], [1.3, k * 0.225, 0.055], [1.27, k * 0.115, 0.06], [1.16, 0, 0.07]], 0.028, 5, 16);
      strand([[1.16, 0, 0.07], [1.33, k * 0.06, 0.08], [1.48, k * 0.125, 0.05], [1.6, k * 0.17, 0.036]], 0.026, 5, 8);
    }
  }
  const flip = (g) => {
    const q = g.clone(), p = q.attributes.position, n = q.attributes.normal, x = q.index.array;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, -p.getX(i));
      n.setX(i, -n.getX(i));
    }
    for (let i = 0; i < x.length; i += 3) {
      const t = x[i];
      x[i] = x[i + 1];
      x[i + 1] = t;
    }
    return q;
  };
  const YUP = V(0, 1, 0), both = (list2) => {
    const g = merge(list2.map((q) => bones(q, (p) => [1, 1, 1 + smooth(0.95, 1.75, p.z), 0]))), a = FEET.turn;
    const R = (s) => {
      const q = (s > 0 ? g.clone() : flip(g)).rotateY(a * s).translate(FEET.x * s, FLOOR, FEET.z), l = q.attributes.aLimb;
      for (const k of ["aSide1", "aSide2", "aLong1", "aLong2"]) {
        const h = q.attributes[k], w = V();
        if (h) for (let i = 0; i < h.count; i++) {
          w.fromBufferAttribute(h, i);
          if (s < 0) {
            w.x *= -1;
            if (k === "aSide1") w.negate();
          }
          w.applyAxisAngle(YUP, a * s);
          h.setXYZ(i, w.x, w.y, w.z);
        }
      }
      for (let i = 0; i < l.count; i++) l.setW(i, s > 0 ? 3 : 2);
      return q;
    };
    return merge([R(-1), R(1)]);
  };
  const shoesParts = [{ geo: fillAttr(both(shoe), "aMat", [0]) }, { geo: fillAttr(both(sole), "aMat", [1]) }, { geo: fillAttr(both(tongue), "aMat", [2]), line: false }];
  for (const s of [-1, 1]) {
    const i = s > 0 ? 3 : 2;
    JOINT[i * 4 + 3] = V(0, 0.1, 1.25).applyAxisAngle(YUP, FEET.turn * s).add(V(FEET.x * s, FLOOR, FEET.z));
    TIP[i] = V(1, 0, 0).applyAxisAngle(YUP, FEET.turn * s);
  }
  onProgress(0.92);
  await yieldFrame();
  const base3 = { position: [0, 0, 0], normal: [0, 0, 1], uv: [0, 0] }, limb = { aLimb: [0, 0, 0, 1] };
  const chest = bucket(bodyParts, { ...base3, ...limb, aFlex: [0, 0, 0], aCrease: [-4], aMat: [0] });
  chest.fill.translate(-HIP.x, -HIP.y, -HIP.z);
  const chestInk = merge(inkParts, { ...base3, ...limb, aFlex: [0, 0, 0], aCol: [0, 0, 0], aPen: [0] }).translate(-HIP.x, -HIP.y, -HIP.z);
  const inkCol = colour(PAL.ink), asInk = (g) => fillAttr(fillAttr(g, "aCol", inkCol), "aPen", [1]);
  onProgress(1);
  return {
    skull: quick(skull),
    neck,
    ears: merge(earGeo),
    eyes,
    hair,
    jaw,
    headPaint: merge(headPaint),
    chest,
    chestInk,
    pants: bucket(pantsParts, { ...base3, ...limb, aCrease: [-4] }),
    pantsInk: asInk(merge(legLines, { ...base3, ...limb })),
    shoes: bucket(shoesParts, { ...base3, ...limb, aMat: [0] }),
    laces: both(laces),
    shoeInk: asInk(both(shoeInk)),
    bodyMats,
    earMats,
    shoeMats,
    views,
    sculpt,
    mouthAt,
    mouthFrames,
    JOINT,
    TIP,
    PALM,
    hairC: HC.clone().sub(PIVOT),
    hairR: HR
  };
}

// src/avatar/coconut.ts
import * as THREE6 from "three";

// src/world/MeshBatch.ts
import * as THREE5 from "three";

// src/world/fx.ts
var FX = { NONE: 0, LEAF: 1, PLANKS: 2, TILES: 3, CONCRETE: 4, CARPET: 5, GRASS: 6, GRAIN: 7, LED: 8, ROCK: 9, PAVING: 10, NEON: 11, GOLD: 12, SHINGLE: 13, BRICK: 14, GLOSS: 15, SAND: 16, FLAME: 17, ROAD: 18 };

// src/world/materials.ts
import * as THREE4 from "three";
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
function madeOf(fx, r, g, b, glow, soft) {
  const known = BY_FX[fx];
  if (known !== void 0) return known;
  if (glow > 0.25) return MAT.PLAIN;
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), pale = hi - lo < 0.13 * hi + 0.012 && b >= r - 4e-3;
  if (pale && hi > 0.74 && hi < 0.96) return MAT.CHROME;
  if (pale && hi > 0.3) return hi < 0.96 ? MAT.METAL : soft ? MAT.FABRIC : MAT.PLASTER;
  if (hi < 0.3) return MAT.PLASTIC;
  return soft ? MAT.FABRIC : MAT.PLASTER;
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
  m = new THREE5.Matrix4();
  stack = [];
  v = new THREE5.Vector3();
  n = new THREE5.Vector3();
  t = new THREE5.Matrix4();
  e = new THREE5.Euler();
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
    return new THREE5.Vector3(x, y, z).applyMatrix4(this.m);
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
    const lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v2[0], v2[1], v2[2]), s = k.seg ?? 1.1, nu = Math.max(1, Math.ceil(lu / s)), nv = Math.max(1, Math.ceil(lv / s)), base = this.fill.count, I2 = this.fill.idx;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv;
      this.vert(this.fill, o[0] + u[0] * a + v2[0] * b, o[1] + u[1] * a + v2[1] * b, o[2] + u[2] * a + v2[2] * b, n[0], n[1], n[2], c, k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
      I2.push(a, b, d, b, e, d);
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
    this.soft = puff > 0;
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
      const put = (I2, base) => {
        for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
          const A = base + j * n + i, B = A + 1, D = A + n, E = D + 1;
          if (flip) I2.push(A, D, B, B, D, E);
          else I2.push(A, B, D, B, E, D);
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
  lathe(profile2, x, y, z, k, seg = 14, smoothShade = true) {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), T = k.top ? hex(k.top) : C, ring2 = (b, r, h, nr, ny, c) => {
      const first = b === "hull" ? this.hull.count : b.count;
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, s = Math.sin(a), q = Math.cos(a);
        if (b === "hull") this.hullVert(x + s * r, y + h, z + q * r, s * nr, ny, q * nr);
        else this.vert(b, x + s * r, y + h, z + q * r, s * nr, ny, q * nr, c, k);
      }
      return first;
    };
    const link = (I2, a, b) => {
      for (let i = 0; i < seg; i++) I2.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i);
    };
    const N2 = profile2.map((_, i) => {
      const a = profile2[Math.max(0, i - 1)], b = profile2[Math.min(profile2.length - 1, i + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1;
      return [dh / l, -dr / l];
    });
    let prev = -1, ph = -1;
    profile2.forEach(([r, h], i) => {
      if (smoothShade) {
        const f = ring2(this.fill, r, h, N2[i][0], N2[i][1], N2[i][1] > 0.8 ? T : C);
        if (prev >= 0) link(this.fill.idx, prev, f);
        prev = f;
      } else if (i) {
        const [r0, h0] = profile2[i - 1], dr = r - r0, dh = h - h0, l = Math.hypot(dr, dh) || 1, nr = dh / l, ny = -dr / l, c = ny > 0.7 ? T : C;
        link(this.fill.idx, ring2(this.fill, r0, h0, nr, ny, c), ring2(this.fill, r, h, nr, ny, c));
      }
      if (k.ink !== "none") {
        const g = ring2("hull", r, h, N2[i][0], N2[i][1], C);
        if (ph >= 0) link(this.hull.idx, ph, g);
        ph = g;
      }
    });
  }
  /** A cylinder or cone with a flat top. */
  cyl(r0, r1, h, x, y, z, k, seg = 14) {
    this.lathe(r1 > 0 ? [[r0, 0], [r1, h], [0, h]] : [[r0, 0], [0, h]], x, y, z, { ...k, ink: "none" }, seg, false);
    if (k.ink !== "none") {
      const I2 = this.hull.idx, b = this.hull.count;
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
        this.hullVert(x + s * r0, y, z + c * r0, s * 0.8, -0.6, c * 0.8);
        this.hullVert(x + s * r1, y + h, z + c * r1, s * 0.8, 0.6, c * 0.8);
      }
      for (let i = 0; i < seg; i++) {
        const a = b + i * 2;
        I2.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
      }
      const t = this.hullVert(x, y + h, z, 0, 1, 0);
      for (let i = 0; i < seg; i++) I2.push(b + i * 2 + 1, b + i * 2 + 3, t);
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
    const put = (I2, b) => {
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = b + j * (nu + 1) + i, c = a + nu + 1;
        if (j) I2.push(a, a + 1, c + 1);
        if (j < nv - 1) I2.push(a, c + 1, c);
      }
    };
    put(this.fill.idx, fb);
    if (k.ink !== "none") put(this.hull.idx, hb);
  }
  /** A round bar bent along points. */
  bar(pts, r, k, seg = 7, steps = 0) {
    this.fill.marks.push(this.fill.idx.length);
    const c = pts.length === 2 ? new THREE5.LineCurve3(new THREE5.Vector3(...pts[0]), new THREE5.Vector3(...pts[1])) : new THREE5.CatmullRomCurve3(pts.map((p) => new THREE5.Vector3(p[0], p[1], p[2])), false, "centripetal");
    const nv = steps || (pts.length === 2 ? 1 : (pts.length - 1) * 4), C = hex(k.c), n = new THREE5.Vector3(0.31, 0.83, 0.46), fb = this.fill.count, hb = this.hull.count;
    for (let j = 0; j <= nv; j++) {
      const p = c.getPointAt(j / nv), t = c.getTangentAt(j / nv);
      n.addScaledVector(t, -n.dot(t)).normalize();
      const q = new THREE5.Vector3().crossVectors(t, n);
      for (let i = 0; i <= seg; i++) {
        const a = i / seg * Math.PI * 2, x = n.x * Math.cos(a) + q.x * Math.sin(a), y = n.y * Math.cos(a) + q.y * Math.sin(a), z = n.z * Math.cos(a) + q.z * Math.sin(a);
        this.vert(this.fill, p.x + x * r, p.y + y * r, p.z + z * r, x, y, z, C, k);
        if (k.ink !== "none") this.hullVert(p.x + x * r, p.y + y * r, p.z + z * r, x, y, z);
      }
    }
    const put = (I2, b) => {
      for (let j = 0; j < nv; j++) for (let i = 0; i < seg; i++) {
        const a = b + j * (seg + 1) + i, d = a + seg + 1;
        I2.push(a, a + 1, d, a + 1, d + 1, d);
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
    const face = (ids2, out, tint) => {
      let q = ids2.map(([j, i]) => rings[j][i]), f = cross(sub(q[2], q[0]), sub(q[3] ?? q[1], q[1] === q[3] ? q[0] : q[1]));
      if (ids2.length === 3) f = cross(sub(q[1], q[0]), sub(q[2], q[0]));
      const l = Math.hypot(f[0], f[1], f[2]);
      if (l < 1e-9) return;
      f = f.map((e) => e / l);
      const m = [0, 1, 2].map((a) => q.reduce((s, p) => s + p[a], 0) / q.length);
      if (out(m, f) < 0) {
        f = f.map((e) => -e);
        ids2 = ids2.slice().reverse();
        q = q.slice().reverse();
      }
      faces.push({ ids: ids2, f, c: tint ?? (f[1] > 0.62 ? T : C) });
      for (let i = 1; i < q.length - 1; i++) {
        hullTri.push([...ids2[0], ...ids2[i], ...ids2[i + 1]]);
      }
      for (const [j, i] of ids2) for (let a = 0; a < 3; a++) sum[j][i][a] += f[a];
    };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
      const e = (i + 1) % n, c = [0, 1, 2].map((a) => (mid[j][a] + mid[j + 1][a]) / 2);
      face([[j, i], [j, e], [j + 1, e], [j + 1, i]], (m, f) => dot(sub(m, c), f));
    }
    for (const [j, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
      const w = sub(mid[j], mid[o]), tris = THREE5.ShapeUtils.triangulateShape(rings[j].map((p) => new THREE5.Vector2(p[0], p[1])), []);
      for (const t of tris) face(t.map((i) => [j, i]), (_m, f) => dot(w, f), j && cap ? hex(cap) : void 0);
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
        for (const g of round.get(j * n + i)) if (dot(g, f) > 0.76) for (let a = 0; a < 3; a++) s[a] += g[a];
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
    const C = hex(k.c), S = k.px ? hex(k.px) : C, shape = THREE5.ShapeUtils.triangulateShape(pts.map((p) => new THREE5.Vector2(p[0], p[1])), []), z1 = z + depth / 2, z0 = z - depth / 2, n = pts.length, I2 = this.fill.idx;
    for (const s of [1, -1]) {
      const b = this.fill.count;
      for (const p of pts) this.vert(this.fill, x + p[0], y + p[1], s > 0 ? z1 : z0, 0, 0, s, C, k);
      for (const t of shape) I2.push(b + t[0], b + t[s > 0 ? 1 : 2], b + t[s > 0 ? 2 : 1]);
    }
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, b = this.fill.count;
      for (const [e, zz] of [[p, z1], [q, z1], [p, z0], [q, z0]]) this.vert(this.fill, x + e[0], y + e[1], zz, nx, ny, 0, S, k);
      I2.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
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
  skin(P2, N2, k, pick) {
    this.fill.marks.push(this.fill.idx.length);
    const G = this.glass, seen = /* @__PURE__ */ new Map(), at = (kind, i, j, make) => {
      const key = kind + i + "," + j;
      let v2 = seen.get(key);
      if (v2 === void 0) seen.set(key, v2 = make());
      return v2;
    };
    for (let j = 0; j < P2.length - 1; j++) for (let i = 0; i < P2[j].length - 1; i++) {
      const c = pick(i, j);
      if (!c) continue;
      const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], [a, d, e, f] = q.map(([u, v2]) => P2[v2][u]), U = [d[0] - e[0], d[1] - e[1], d[2] - e[2]], V2 = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], n = N2[j][i], m = N2[j + 1][i + 1], out = (U[1] * V2[2] - U[2] * V2[1]) * (n[0] + m[0]) + (U[2] * V2[0] - U[0] * V2[2]) * (n[1] + m[1]) + (U[0] * V2[1] - U[1] * V2[0]) * (n[2] + m[2]) > 0;
      const put = (I2, w) => {
        if (out) I2.push(w[0], w[1], w[2], w[1], w[3], w[2]);
        else I2.push(w[0], w[2], w[1], w[1], w[2], w[3]);
      };
      if (c === "glass") {
        put(G.idx, q.map(([u, v2]) => at("g", u, v2, () => {
          const p = this.v.set(P2[v2][u][0], P2[v2][u][1], P2[v2][u][2]).applyMatrix4(this.m), s = this.n.set(N2[v2][u][0], N2[v2][u][1], N2[v2][u][2]).transformDirection(this.m), id = G.count;
          G.pos.push(p.x, p.y, p.z);
          G.nor.push(s.x, s.y, s.z);
          G.meta.push(this.bone, 0, 0, 0);
          return id;
        })));
        continue;
      }
      const C = hex(c);
      put(this.fill.idx, q.map(([u, v2]) => at(c, u, v2, () => this.vert(this.fill, P2[v2][u][0], P2[v2][u][1], P2[v2][u][2], N2[v2][u][0], N2[v2][u][1], N2[v2][u][2], C, k))));
      if (k.ink !== "none") put(this.hull.idx, q.map(([u, v2]) => at("h", u, v2, () => this.hullVert(P2[v2][u][0], P2[v2][u][1], P2[v2][u][2], N2[v2][u][0], N2[v2][u][1], N2[v2][u][2]))));
    }
  }
  /** A loose shape: points, their normals, and triangles that may run either way round. */
  patch(P2, N2, tri, k) {
    this.fill.marks.push(this.fill.idx.length);
    const C = hex(k.c), at = P2.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N2[i][0], N2[i][1], N2[i][2], C, k));
    for (const [a, b, c] of tri) {
      const u = [0, 1, 2].map((i) => P2[b][i] - P2[a][i]), v2 = [0, 1, 2].map((i) => P2[c][i] - P2[a][i]), n = N2[a];
      if ((u[1] * v2[2] - u[2] * v2[1]) * n[0] + (u[2] * v2[0] - u[0] * v2[2]) * n[1] + (u[0] * v2[1] - u[1] * v2[0]) * n[2] > 0) this.fill.idx.push(at[a], at[b], at[c]);
      else this.fill.idx.push(at[a], at[c], at[b]);
    }
  }
  /** A grown shape: corners with a normal and a colour each, and its triangles. */
  mesh(P2, N2, C, I2, k) {
    this.fill.marks.push(this.fill.idx.length);
    const at = P2.map((p, i) => this.vert(this.fill, p[0], p[1], p[2], N2[i][0], N2[i][1], N2[i][2], C[i], k));
    for (const i of I2) this.fill.idx.push(at[i]);
  }
  /** The ink line round a grown shape. */
  shell(P2, N2, I2) {
    const b = this.hull.count;
    P2.forEach((p, i) => this.hullVert(p[0], p[1], p[2], N2[i][0], N2[i][1], N2[i][2]));
    for (const i of I2) this.hull.idx.push(b + i);
  }
  /** Cuts holes into what was drawn since `from`. `see` lays a corner flat ([u, v]), `hit` says whether a triangle round this point with this normal belongs to the skin that is being cut, `T` are the triangles of the hole. */
  cut(from, T, see, hit) {
    const b = this.fill, I2 = b.idx, to = I2.length, all = T.flat(), u0 = Math.min(...all.map((p) => p[0])), u1 = Math.max(...all.map((p) => p[0])), v0 = Math.min(...all.map((p) => p[1])), v1 = Math.max(...all.map((p) => p[1])), turn = T.map((t) => (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) < 0 ? [t[0], t[2], t[1]] : t);
    const P2 = b.pos, N2 = b.nor;
    for (let i = from; i < to; i += 3) {
      const k = [I2[i], I2[i + 1], I2[i + 2]];
      if (k[0] === k[1] || b.meta[k[0] * 4] !== this.bone) continue;
      const f = k.map((a, j) => {
        const [u, v2] = see(P2[a * 3], P2[a * 3 + 1], P2[a * 3 + 2]);
        return { w: [+(j === 0), +(j === 1), +(j === 2)], u, v: v2 };
      });
      if (f.every((c) => c.u <= u0) || f.every((c) => c.u >= u1) || f.every((c) => c.v <= v0) || f.every((c) => c.v >= v1)) continue;
      const mid = (A) => [0, 1, 2].map((c) => (A[k[0] * 3 + c] + A[k[1] * 3 + c] + A[k[2] * 3 + c]) / 3);
      if (!hit(mid(P2), mid(N2))) continue;
      let left = [f], touched = false;
      for (const t of turn) {
        const next = [];
        for (const q of left) {
          let inside2 = q;
          const out = [];
          for (let e = 0; e < 3 && inside2.length; e++) {
            const a = t[e], c = t[(e + 1) % 3], d = (r) => (c[0] - a[0]) * (r.v - a[1]) - (c[1] - a[1]) * (r.u - a[0]), keep = [], off = [];
            inside2.forEach((r, j) => {
              const s = inside2[(j + 1) % inside2.length], x = d(r), y = d(s);
              (x >= 0 ? keep : off).push(r);
              if (x >= 0 !== y >= 0) {
                const g = x / (x - y), h = { w: r.w.map((o, l) => o + (s.w[l] - o) * g), u: r.u + (s.u - r.u) * g, v: r.v + (s.v - r.v) * g };
                keep.push(h);
                off.push(h);
              }
            });
            if (off.length > 2) out.push(off);
            inside2 = keep;
          }
          if (inside2.length > 2) {
            touched = true;
            next.push(...out);
          } else next.push(q);
        }
        left = next;
      }
      if (!touched) continue;
      I2[i + 1] = I2[i + 2] = k[0];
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
        for (let j = 1; j < v2.length - 1; j++) if (v2[0] !== v2[j] && v2[j] !== v2[j + 1] && v2[0] !== v2[j + 1]) I2.push(v2[0], v2[j], v2[j + 1]);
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
    const g = new THREE5.BufferGeometry(), n = b.count, u8 = (a, s) => {
      const o = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i++) o[i] = Math.max(0, Math.min(255, Math.round(a[i] * s)));
      return o;
    };
    g.setAttribute("position", new THREE5.BufferAttribute(new Float32Array(b.pos), 3));
    const N2 = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N2[i * 4 + k] = Math.round(b.nor[i * 3 + k] * 127);
    g.setAttribute("normal", new THREE5.BufferAttribute(N2, 4, true));
    if (b.col.length) g.setAttribute("aCol", new THREE5.BufferAttribute(u8(b.col, 255), 4, true));
    if (b.lamp.length) {
      g.setAttribute("aLamp", new THREE5.BufferAttribute(u8(b.lamp, 255), 4, true));
      g.setAttribute("aLamp2", new THREE5.BufferAttribute(u8(b.lamp2, 255), 4, true));
      g.setAttribute("aSwitch", new THREE5.BufferAttribute(u8(b.sw, 1), 4, false));
    }
    if (b.meta.length) g.setAttribute("aMeta", new THREE5.BufferAttribute(u8(b.meta, 1), 4, false));
    if (b.uv.length) g.setAttribute("uv", new THREE5.BufferAttribute(new Float32Array(b.uv), 2));
    g.setIndex(n > 65535 ? new THREE5.BufferAttribute(new Uint32Array(b.idx), 1) : new THREE5.BufferAttribute(new Uint16Array(b.idx), 1));
    return g;
  }
  edgeGeometry(from = 0, to = this.edgeMeta.length / 4) {
    const g = new THREE5.InstancedBufferGeometry();
    g.setAttribute("position", new THREE5.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute("aA", new THREE5.InstancedBufferAttribute(new Float32Array(this.edgeA.slice(from * 3, to * 3)), 3));
    g.setAttribute("aB", new THREE5.InstancedBufferAttribute(new Float32Array(this.edgeB.slice(from * 3, to * 3)), 3));
    g.setAttribute("aMeta", new THREE5.InstancedBufferAttribute(new Uint8Array(this.edgeMeta.slice(from * 4, to * 4)), 4));
    g.instanceCount = to - from;
    return g;
  }
};

// src/avatar/coconut.ts
var VERT = `attribute vec3 aTint; attribute float aInk; uniform float uUnit,uScale; varying vec3 vN,vC; varying float vInk; void main(){ vN=normalize(mat3(modelMatrix)*normal); vC=aTint; vInk=aInk; vec4 w=modelMatrix*vec4(position,1.); w.xyz+=vN*aInk*max(.024,uUnit*.8)*uScale; gl_Position=projectionMatrix*viewMatrix*w; }`;
var FRAG = `varying vec3 vN,vC; varying float vInk; uniform vec3 uKey,uKeyTint,uInk; void main(){ float l=smoothstep(.0,.06,dot(normalize(vN),uKey)); gl_FragColor=vec4(vInk>.5?uInk:vC*mix(vec3(.66,.60,.72),vec3(1.),l)*min(uKeyTint*.86,vec3(1.1)),1.); }`;
var STRAW = new THREE6.Vector3(0.055, 0.285, -0.03);
function buildCoconut(light) {
  const b = new MeshBatch(() => [0, 0, 0, 0]), hull = "hull", group = new THREE6.Group();
  b.lathe([[0, 0], [0.055, 0], [0.092, 0.05], [0.098, 0.1], [0.08, 0.15], [0.072, 0.152], [0.06, 0.138], [0, 0.132]], 0, 0, 0, { c: "#8a5a34", top: "#fbf1dc", ink: hull }, 14);
  b.bar([[0.012, 0.06, 0.012], [0.03, 0.2, -4e-3], [STRAW.x, STRAW.y, STRAW.z]], 85e-4, { c: "#e0523f", ink: hull }, 6, 6);
  const pos = [], nor = [], tint = [], ink = [], idx = [];
  for (const [part, line] of [[b.fill, 0], [b.hull, 1]]) {
    const at = ink.length;
    for (const v2 of part.pos) pos.push(v2);
    for (const v2 of part.nor) nor.push(v2);
    for (let i = 0; i < part.count; i++) {
      tint.push(...line ? [0, 0, 0] : [part.col[i * 4], part.col[i * 4 + 1], part.col[i * 4 + 2]]);
      ink.push(line);
    }
    for (let i = 0; i < part.idx.length; i += 3) {
      const [p, q2, r] = [part.idx[i], part.idx[i + 1], part.idx[i + 2]];
      idx.push(at + p, at + (line ? r : q2), at + (line ? q2 : r));
    }
  }
  const g = new THREE6.BufferGeometry();
  for (const [name, list2, n] of [["position", pos, 3], ["normal", nor, 3], ["aTint", tint, 3], ["aInk", ink, 1]]) g.setAttribute(name, new THREE6.Float32BufferAttribute(list2, n));
  g.setIndex(idx);
  const m = new THREE6.ShaderMaterial({ uniforms: light, vertexShader: VERT, fragmentShader: FRAG }), q = new THREE6.Mesh(g, m), own = [g, m];
  q.frustumCulled = false;
  group.add(q);
  group.visible = false;
  return { group, dispose: () => own.forEach((o) => o.dispose()) };
}

// src/world/bikeFrame.ts
import * as THREE7 from "three";
var STEM = new THREE7.Vector3(0, 0.86, 0.41);
var RAKE = new THREE7.Vector3(0, 0.56, -0.3).normalize();
var WHEELS = { front: { z: 0.74, r: 0.3 }, rear: { z: -0.7, r: 0.32 } };
var STAND = new THREE7.Vector3(0.12, 0.25, -0.1);
var SADDLE = { y: 0.815, z: -0.27 };
var GRIP = { x: 0.335, y: 0.905, z: 0.235 };
var PEG = { x: 0.215, y: 0.37, z: -0.3 };
var PILLION = { y: 0.95, z: -0.6 };
var GRIP_R = 0.0195;
var SUPER = { stem: STEM, rake: RAKE, ...WHEELS, stand: STAND, saddle: SADDLE, grip: GRIP, peg: PEG, pillion: PILLION, lean: 0.72, hang: 0.9 };
var v = new THREE7.Vector3();
function gripAt(side, steer, out, F = SUPER) {
  return out.copy(v.set(side * F.grip.x, F.grip.y, F.grip.z).sub(F.stem).applyAxisAngle(F.rake, steer).add(F.stem));
}
function gripAxis(side, steer, out, F = SUPER) {
  return out.set(side * 0.062, -1e-3, -0.034).normalize().applyAxisAngle(F.rake, steer);
}

// src/world/mount.ts
var clamp2 = (v2) => Math.max(0, Math.min(1, v2));
var smooth2 = (a, b, v2) => {
  const t = clamp2((v2 - a) / (b - a));
  return t * t * (3 - 2 * t);
};
var mix2 = (a, b, t) => a + (b - a) * t;
var HALF = 0.125;
var over = (STEP) => [[0.3, 0.2, 0, STEP, 0], [0.38, 0.3, 0.4, -0.66, 0.7], [0.46, 0.14, 0.96, -0.84, 0.9], [0.53, -0.16, 0.98, -0.74, 0.8], [0.61, -0.38, 0.5, -0.4, 0.4], [0.7, -0.33, 0, -0.2, 0]];
function mountPose(m, from, F = SUPER) {
  const { saddle: SADDLE2, peg: PEG2 } = F, STEP = SADDLE2.z + 0.09, OVER = over(STEP);
  const side = from.x < 0 ? -1 : 1, a = smooth2(0, 0.26, m), c = smooth2(0.44, 0.66, m), x = mix2(mix2(from.x, side * 0.36, a), 0, c), z = mix2(mix2(from.z, STEP, a), SADDLE2.z, c), yaw = from.yaw * (1 - smooth2(0, 0.24, m)), up = Math.sin(Math.PI * clamp2((m - 0.3) / 0.4));
  const start = (s) => [from.x + Math.cos(from.yaw) * HALF * s, from.z - Math.sin(from.yaw) * HALF * s];
  const feet = [-1, 1].map((s) => {
    const stays = s === side, [x0, z0] = start(s), near = stays ? 0.47 : 0.2, t0 = stays ? 0.12 : 0, t = clamp2((m - t0) / 0.15), k = t * t * (3 - 2 * t);
    let p = [mix2(x0, side * near, k), Math.sin(Math.PI * t) * 0.07, mix2(z0, STEP, k), Math.sin(Math.PI * t) * 0.35];
    if (!stays && m > OVER[0][0]) {
      let i = 0;
      while (i < OVER.length - 2 && m > OVER[i + 1][0]) i++;
      const P2 = (j) => OVER[Math.max(0, Math.min(OVER.length - 1, j))], u = clamp2((m - P2(i)[0]) / (P2(i + 1)[0] - P2(i)[0])), q = (n) => {
        const A = P2(i - 1)[n], B = P2(i)[n], C = P2(i + 1)[n], D = P2(i + 2)[n];
        return 0.5 * (2 * B + (C - A) * u + (2 * A - 5 * B + 4 * C - D) * u * u + (3 * B - A - 3 * C + D) * u * u * u);
      };
      p = [side * q(1), Math.max(0, q(2)), q(3), q(4)];
    }
    const g = stays ? smooth2(0.72, 0.88, m) : smooth2(0.82, 0.98, m), arc = Math.sin(Math.PI * g) * 0.05;
    if (stays) {
      p[0] = mix2(p[0], side * 0.34, c * (1 - g));
      p[3] += 0.3 * up;
      p[1] += 0.035 * up;
    }
    return [mix2(p[0], s * PEG2.x, g) + s * arc, mix2(p[1], PEG2.y, g) + arc, mix2(p[2], PEG2.z - 0.0625, g), p[3] * (1 - g)];
  });
  return { x, z, yaw, hip: smooth2(0.4, 0.6, m), lean: 0.34 * smooth2(0.12, 0.34, m) * (1 - smooth2(0.7, 0.98, m)) + 0.16 * up + F.lean * smooth2(0.7, 0.98, m), roll: -side * 0.2 * up, hands: smooth2(0.1, 0.28, m), feet };
}

// src/avatar/shaders.ts
import * as THREE8 from "three";
var AVATAR_VERT = (
  /* glsl */
  `
  uniform float uTime,uWind,uThick,uUnit,uScale,uSeat; uniform mat4 uHead,uChest; uniform vec3 uHairA,uHairB,uHairP,uCloth,uProxyC,uProxyR; uniform float uSpin,uFlare,uBlow,uWaistLow; uniform vec3 uPants;
  varying vec3 vWN,vWP,vPN,vON; varying vec2 vUv; varying vec3 vLock; varying vec3 vOP;
  #ifdef MULTI
    attribute float aMat; flat varying float vMat; uniform vec4 uParA[MULTI];
  #endif
  #ifdef INKCOL
    attribute vec3 aCol; attribute float aPen; varying vec3 vCol;
  #endif
  #ifdef PAINT
    attribute vec4 aPaint; varying vec2 vPaint; uniform float uBrow;   // onskin lift, view set (0 = always), grow flag, brow flag
  #endif
  #ifdef HAIR
    attribute vec4 aLock; attribute float aGive;
  #endif
  #ifdef CLOTH
    attribute vec3 aFlex;
  #endif
  vec2 turn(vec2 v,float a){float s=sin(a),c=cos(a);return vec2(v.x*c+v.y*s,v.y*c-v.x*s);}
  #ifdef LIMB
    attribute vec4 aLimb; uniform vec3 uJ[16]; uniform vec4 uQ[16]; uniform float uHem[2]; uniform vec3 uLace[2];
    void hinge(inout vec3 p,inout vec3 n,int i,float w){ vec4 q=normalize(mix(vec4(0.,0.,0.,1.),uQ[i],w)); vec3 a=p-uJ[i]; p+=2.*cross(q.xyz,cross(q.xyz,a)+q.w*a); n+=2.*cross(q.xyz,cross(q.xyz,n)+q.w*n); }
  #endif
  #ifdef LACE
    attribute vec2 aFree; attribute vec3 aSide1,aSide2,aLong1,aLong2;
  #endif
  #ifdef CREASE
    attribute float aCrease; varying float vCrease;
  #endif
  #ifdef PANTS
    /* cloth that bunches up at a bent hip is tucked away inside the smooth seat */
    vec3 tuck(vec3 p,float k){ vec3 c=vec3(0.,-9.86,-.30),r=vec3(2.0,1.05,1.12),q=(p-c)/r; float l=length(q); return mix(p,c+q*min(1.,.86/max(l,.001))*r,k); }
  #endif
  void main(){
    vec3 p=position,n=normal; vUv=uv; vOP=position; vON=normal; vLock=vec3(0.); vPN=vec3(0.);
    #ifdef MULTI
      vMat=aMat;
    #endif
    #ifdef INKCOL
      vCol=aCol;
    #endif
    #ifdef PAINT
      vPaint=aPaint.yz; p.y+=aPaint.w*uBrow;
    #endif
    #ifdef CREASE
      vCrease=aCrease;
    #endif
    #ifdef HAIR
      vLock=aLock.xyz; float t2=aLock.y*aLock.y;
      vPN=normalize(mat3(modelMatrix)*((p-uProxyC)/(uProxyR*uProxyR)));
      float g=sin(uTime*1.7+p.x*1.1+aLock.z*5.)+.5*sin(uTime*3.1+aLock.z*11.);
      p+=t2*uWind*vec3(.028,.014,.018)*g;
      vec3 pick=max(vec3(0.),1.-abs(vec3(0.,.5,1.)-aLock.z)*2.); float t=aLock.y, give=aGive*(.8+.4*fract(aLock.z*7.3));
      p.xz*=1.+uSpin*t2*give; p.y+=uSpin*t2*.5;
      p.x+=t2*dot(pick,uHairB)*give*1.1*smoothstep(2.4,4.,p.y);
      p.xz=turn(p.xz, t*mix(dot(pick,uHairA),dot(pick,uHairB),t)*give);
      p.zy=turn(p.zy, -t2*dot(pick,uHairP)*give);
    #endif
    #ifdef PANTS
      float slack=smoothstep(-10.6,-18.4,p.y), low=smoothstep(-14.2,-19.,p.y); vec2 axis=vec2(aLimb.w<2.5?-1.62:1.62,-.28), out2=normalize(p.xz-axis+vec2(1e-4));
      p.xz=turn(p.xz,uPants.x*slack); p.xz+=out2*uPants.z*slack*(.55+.45*sin(p.y*1.9+atan(out2.x,out2.y)*2.)); p.z+=uHem[int(aLimb.w+.5)-2]*low;
    #endif
    #ifdef LACE
      vec3 drag=uLace[int(aLimb.w+.5)-2]; p+=drag.x*(aSide1+drag.x*aSide2)+drag.z*(aLong1+drag.z*aLong2); p.y+=drag.y*aFree.x;
    #endif
    vec3 rest=p;
    #ifdef LIMB
      int limb=int(aLimb.w+.5)*4; float curl=aLimb.z-1.;
      #ifdef LACE
        curl=smoothstep(.95,1.75,aFree.y+drag.z*aFree.x);
      #endif
      if(curl>0.)hinge(p,n,limb+3,curl);
      hinge(p,n,limb+2,min(aLimb.z,1.)); hinge(p,n,limb+1,aLimb.y); hinge(p,n,limb,aLimb.x);
    #endif
    #ifdef PANTS
      if(position.y>-13.2)p.y=max(p.y,-11.12-1.3*max(0.,-11.2-position.y)-7.*(1.-uSeat));   // sat on: pressed flat underneath
      #ifdef CREASE
        if(aCrease<-8.){ p=mix(vec3(0.,-9.8,-.2),position,uSeat); n=normal; } else
      #endif
      { float mid=max(1.-smoothstep(.45,1.0,abs(position.x)),smoothstep(-.1,-.7,position.z)), k=uSeat*smoothstep(-11.2-1.3*mid,-10.5-1.3*mid,position.y); p=tuck(p,k); rest=tuck(rest,k); p.y=mix(p.y,min(p.y,-9.75+1.5*smoothstep(.2,1.1,abs(p.x))),uSeat); }
    #endif
    #ifdef CLOTH
      float give=aFlex.x+aFlex.y+aFlex.z;
      #ifdef LIMB
        p.z-=uBlow*(aFlex.x+aFlex.y*.35)*(1.-aLimb.x)*smoothstep(.3,-1.,p.z);
      #endif
      p.xz+=normalize(p.xz+vec2(1e-4))*uFlare*give*(.8+.2*sin(atan(p.x,p.z)*3.+p.y*1.3));
      p.xz+=normalize(p.xz+vec2(1e-4))*abs(uCloth.z)*aFlex.z*1.1;
      p.xz=turn(p.xz, dot(aFlex,uCloth));
    #endif
    #ifdef LEG
      p=mix(p,(uChest*vec4(mix(p,rest,uSeat),1.)).xyz,smoothstep(uWaistLow,-9.2,position.y));
    #endif
    #ifdef NECK
      float k=smoothstep(-.85,.20,p.y); vec4 q=uHead*vec4(p,1.);
      p=mix(p,q.xyz,k); n=normalize(mix(n,mat3(uHead)*n,k)); p-=vec3(NECK);
    #endif
    vec4 w=modelMatrix*vec4(p,1.); vWN=normalize(mat3(modelMatrix)*n);
    #ifdef OUTLINE
      float inked=1.;
      #ifdef JAW
        inked=1.-.75*smoothstep(.10,.30,uv.y)*(1.-smoothstep(.50,.75,uv.y))-.75*smoothstep(.85,1.,uv.y);
      #endif
      #ifdef HAIR
        inked=mix(aLock.w>=1.?1.:aLock.w*smoothstep(.35,.8,aLock.y),1.,smoothstep(.42,.72,1.-abs(dot(vPN,normalize(cameraPosition-w.xyz)))));
      #endif
      float thick=uThick;
      #ifdef MULTI
        thick=uParA[int(aMat+.5)].z;
      #endif
      #ifdef INKCOL
        w.xyz+=vWN*aPen*clamp(uUnit*.36-.010,0.,.05)*uScale;        // far away a pen line keeps about a pixel of ink
      #else
        #ifdef JAW
          w.xyz+=vWN*uThick*inked*uScale;
        #else
          w.xyz+=vWN*max(thick,uUnit*.8)*(1.-.8*smoothstep(.72,1.,vLock.y))*inked*uScale;
        #endif
      #endif
      #ifdef FACE
        w.xyz-=normalize(cameraPosition-w.xyz)*.15*uScale*smoothstep(.72,.95,p.y)*(1.-smoothstep(1.95,2.2,p.y));
      #endif
      #ifdef ONSKIN
        w.xyz+=normalize(cameraPosition-w.xyz)*ONSKIN*uScale;
      #endif
      #ifdef PAINT
        w.xyz+=normalize(cameraPosition-w.xyz)*aPaint.x*uScale;
      #endif
    #endif
    vWP=w.xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
    #if defined(NECK) && !defined(DEPTH)
      vec4 far=projectionMatrix*viewMatrix*vec4(w.xyz+normalize(w.xyz-cameraPosition)*.24*uScale,1.);
      gl_Position.z=far.z/far.w*gl_Position.w;
    #endif
  }`
);
function shadowTarget(size) {
  const n = size || 1, d = new THREE8.DepthTexture(n, n, THREE8.UnsignedShortType);
  d.compareFunction = THREE8.LessEqualCompare;
  d.minFilter = d.magFilter = THREE8.LinearFilter;
  return new THREE8.WebGLRenderTarget(n, n, { depthTexture: d, minFilter: THREE8.NearestFilter, magFilter: THREE8.NearestFilter });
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
var EYE_VERT = (
  /* glsl */
  `
  attribute float aSide; uniform float uScale; varying vec2 e; varying float vf,vs,vSide;
  void main(){ e=uv; vSide=aSide; vec4 w=modelMatrix*vec4(position,1.); vec3 E=normalize(cameraPosition-w.xyz); vf=dot(normalize(mat3(modelMatrix)*normal),E); vs=normalize(transpose(mat3(modelMatrix))*E).x; w.xyz+=E*.04*uScale; gl_Position=projectionMatrix*viewMatrix*w; }`
);
var EYE_FRAG = (
  /* glsl */
  `
  varying vec2 e; varying float vf,vs,vSide; uniform float uBlink,uHappy,uWide,uPx; uniform vec2 uGaze; uniform vec3 cInk,cW,cWs,cI,cG,cT,uKeyTint;
  float aa(float d){ float w=fwidth(d)*.75+1e-5; return smoothstep(-w,w,d); }
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void over(inout vec4 o,vec3 c,float a){ o.rgb=mix(o.rgb,c,a); o.a=o.a+a*(1.-o.a); if(o.a>0.&&a>0.&&o.a==a)o.rgb=c; }
  void main(){
    float uSide=vSide;
    float x=e.x*uSide, y=e.y, v=min(abs(x)/.285,1.), vo=min(abs(x-.004)/.318,1.);
    float base=mix(.030,-.008,clamp(x/.57+.5,0.,1.)), h=.132+.008*uWide;
    float up=base+h*pow(1.-pow(v,2.4),.60), top=base+(h+.062)*pow(1.-pow(vo,2.4),.60), low=base-.212*pow(1.-pow(v,2.6),.60);
    float arc=1.-vo*vo, shut=mix(base-.115-.045*arc, base-.10+.17*arc, uHappy);
    float inEye=step(abs(x),.285);
    up=mix(up,shut,uBlink); top=mix(top,shut+.058*sqrt(max(arc,0.)),uBlink); low=mix(low,min(low,shut),uBlink);
    vec4 o=vec4(cInk,0.);
    float hole=aa(up+.004-y)*aa(y-low)*inEye*(1.-smoothstep(.75,.95,uBlink));
    vec3 w=mix(cW,cWs,.45*aa(y-(up-.022)));
    vec2 q=e-uGaze-vec2(-.105*vs,-.006), qi=abs(q)/vec2(.130,.172);
    w=mix(w,cI,aa(1.-pow(pow(qi.x,2.5)+pow(qi.y,2.5),.4)));
    w=mix(w,cG,aa(1.-length((q-vec2(.036,.012))/vec2(.038,.047))));
    o.rgb=w; o.a=hole;
    float floor_=abs(x)<.285?up:mix(base+(x<0.?.040:-.020),shut-.02,uBlink);
    float lash=aa(top-y)*aa(y-floor_)*aa(.318-abs(x-.004));
    over(o,cInk,lash);
    float lx=(x-(uGaze.x-.105*vs)*uSide*.6)/.092, ll=aa(.0095*(1.-.5*lx*lx)-abs(y-(base-.214+.006*lx)))*aa(1.-abs(lx))*(1.-smoothstep(.3,.8,uBlink));
    float fine=smoothstep(.18,.42,vf);
    over(o,cInk,ll*fine);
    float a1=max(0.,-(x+.05))/.23, a2=max(0.,x)/.25, cu=base+.258+.01*uWide-.13*pow(a1,2.2)-.035*a2*a2-.045*uBlink, sl=length(vec2(1.,1.25*pow(a1,1.2)));
    float sh=.42*fine*exp(-pow((x+.02)/.15,2.)-pow((y-cu-.030)/.026,2.))*step(cu,y);
    fine*=mix(1.,smoothstep(.50,.85,vf),uBlink); over(o,cT,sh);
    over(o,cInk,aa(.0085-abs(y-cu)/sl)*aa(x+.285)*aa(.215-x)*fine);
    o.a*=smoothstep(.06,.20,vf); if(o.a<.01)discard;
    o.rgb*=uKeyTint*(1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.07); gl_FragColor=o;
  }`
);
var GROUND_VERT = (
  /* glsl */
  `varying vec3 vP,vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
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

// src/avatar/GhibliAvatar.ts
var SCALE = 1.75 / 25.2;
var WALK_SPEED = 1.95;
var RUN_SPEED = 4.1;
var SEAT_REACH = 4.54 * SCALE;
var SHADOW_LAYER = 2;
var HOP = 3.95;
var GRAVITY = 11;
var quat = () => new THREE9.Quaternion();
var XAX = V(1, 0, 0);
var YAX = V(0, 1, 0);
var ZAX = V(0, 0, 1);
var vPool = Array.from({ length: 96 }, () => V());
var qPool = Array.from({ length: 48 }, quat);
var mPool = Array.from({ length: 12 }, () => new THREE9.Matrix4());
var vi = 0;
var qi = 0;
var mi = 0;
var tv = (x = 0, y = 0, z = 0) => vPool[vi++ % vPool.length].set(x, y, z);
var tc = (v2) => vPool[vi++ % vPool.length].copy(v2);
var tq = () => qPool[qi++ % qPool.length].identity();
var tcq = (q) => tq().copy(q);
var tm = () => mPool[mi++ % mPool.length];
var tmpE = new THREE9.Euler();
function basis(hinge, bone, out) {
  const y = tc(bone).normalize().negate(), x = tc(hinge);
  x.addScaledVector(y, -x.dot(y)).normalize();
  return out.setFromRotationMatrix(tm().makeBasis(x, y, tv().crossVectors(x, y)));
}
var TC = curve([[0, 1.4], [4, 1.28], [12, 1.12], [20, 0.8], [28, 0.65], [45, 0.54], [62, 0.47]]);
var DUTY = curve([[0, 0.64], [12, 0.6], [20, 0.52], [28, 0.48], [45, 0.36], [62, 0.3]]);
var GAIT = {
  walk: { on: curve([[0, -19], [0.14, -2], [0.22, 0], [0.55, 1], [0.8, 14], [1, 42]]), th: curve([[0, -7], [0.16, 3], [0.36, 18], [0.62, 28], [0.84, 28], [1, 23]]), kn: curve([[0, 36], [0.16, 55], [0.32, 62], [0.56, 42], [0.8, 12], [1, 6]]), toe: curve([[0, -1], [1, -2]]) },
  run: { on: curve([[0, -7], [0.15, 0], [0.42, 3], [0.7, 22], [1, 50]]), th: curve([[0, -18], [0.16, -14], [0.38, 10], [0.6, 37], [0.78, 48], [0.9, 43], [1, 28]]), kn: curve([[0, 22], [0.17, 60], [0.4, 99], [0.54, 101], [0.76, 70], [0.9, 33], [1, 19]]), toe: curve([[0, 10], [0.4, 16], [1, 4]]) }
};
var HUB = V(0, -9.3, -0.25);
var HIGH = new THREE9.Vector3(0, 0.3, 0.9);
var LAP = new THREE9.Matrix4().makeTranslation(-0.3, 2.6, 2.95).multiply(new THREE9.Matrix4().makeRotationFromEuler(new THREE9.Euler(-0.16, Math.PI / 2 - 0.12, 0, "YXZ")));
var handOf = (d, o) => {
  const y = tc(d).normalize(), z = tc(o).addScaledVector(y, -o.dot(y)).normalize();
  return tq().setFromRotationMatrix(tm().makeBasis(tv().crossVectors(y, z), y, z));
};
var INWARD = rad(20);
var AFLOAT = 1.3;
var CRAWL = { x: curve([[0, -0.06], [0.16, -0.02], [0.32, 0.1], [0.46, -0.04], [0.6, 0.12], [0.68, 0.34], [0.78, 0.58], [0.88, 0.42], [1, -0.06]]), y: curve([[0, 0.93], [0.16, 0.97], [0.32, 0.6], [0.46, 0.02], [0.6, -0.72], [0.68, -0.78], [0.78, -0.32], [0.88, 0.36], [1, 0.93]]), z: curve([[0, 0.16], [0.16, 0.2], [0.32, 0.62], [0.46, 0.74], [0.6, 0.38], [0.68, 0.04], [0.78, -0.2], [0.88, -0.2], [1, 0.16]]) };
var TAU2 = Math.PI * 2;
var RIDING = /* @__PURE__ */ new Map();
var riding = (F) => {
  let m = RIDING.get(F);
  if (!m) RIDING.set(F, m = mountPose(1, { x: 0.7, z: 0, yaw: 0 }, F));
  return m;
};
var GhibliAvatar = class _GhibliAvatar {
  constructor(body) {
    this.body = body;
    const u4 = (n) => Array.from({ length: n }, () => new THREE9.Vector4());
    this.setW = new Array(16).fill(1);
    this.G = {
      uTime: { value: 0 },
      uSun: { value: V(0.42, 0.22, -0.88).normalize() },
      uKey: { value: V(0, 1, 0) },
      uShadow: { value: null },
      uShMat: { value: new THREE9.Matrix4() },
      uShCfg: { value: V(1 / 1024, 9e-4, 0) },
      uHead: { value: new THREE9.Matrix4() },
      uChest: { value: new THREE9.Matrix4() },
      uHairA: { value: V() },
      uHairB: { value: V() },
      uHairP: { value: V() },
      uSpin: { value: 0 },
      uCloth: { value: V() },
      uFlare: { value: 0 },
      uBlow: { value: 0 },
      uSeat: { value: 0 },
      uSea: { value: -1e4 },
      uDusk: { value: 0 },
      uWet: { value: new THREE9.Vector2(-99, 0) },
      uJ: { value: new Float32Array(48) },
      uQ: { value: new Float32Array(64) },
      uPants: { value: V() },
      uHem: { value: new Float32Array(2) },
      uLace: { value: new Float32Array(6) },
      uWaistLow: { value: -14 },
      uWind: { value: this.calm ? 0 : 1 },
      uPx: { value: 1 },
      uInk: { value: rgb(PAL.ink) },
      uUnit: { value: 0.1 },
      uScale: { value: SCALE },
      uKeyTint: { value: V(1, 1, 1) },
      uSunTint: { value: V(1, 1, 1) },
      uC1: { value: rgb(PAL.blueV) },
      uC2: { value: rgb(PAL.blueH) },
      uC3: { value: rgb(PAL.blueX) },
      uSkinCol: { value: rgb(PAL.skin) },
      uSet: { value: this.setW },
      uBrow: { value: 0 }
    };
    const G = this.G, { man, chest, head, legs } = this;
    chest.position.copy(HIP);
    head.rotation.order = "YXZ";
    head.position.copy(PIVOT).sub(HIP);
    head.position.y += LIFT;
    legs.matrixAutoUpdate = false;
    man.add(chest, legs);
    chest.add(head);
    this.root.add(man);
    man.rotation.order = "YXZ";
    man.position.y = -FLOOR;
    this.root.scale.setScalar(SCALE);
    const mk = (uniforms, defines, side, vert = AVATAR_VERT, frag = AVATAR_FRAG) => {
      const m = new THREE9.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, defines, side, transparent: !defines.DEPTH && !("DEPTH" in defines) });
      this.materials.push(m);
      return m;
    };
    const toon = (def, defines, extra = {}) => {
      const list2 = Array.isArray(def) ? def : [def], d = list2[0], shade = (m) => m.shade ? rgb(m.shade) : V(0.62, 0.58, 0.62), multi = {}, defs = { FOLD: (d.fold ?? 0).toFixed(2), ...defines };
      if (Array.isArray(def)) {
        defs.MULTI = String(list2.length);
        const par = u4(list2.length), fx = u4(list2.length);
        list2.forEach((m, i) => {
          par[i].set(m.rim ?? 0.62, m.cast ?? 1, m.thick ?? 0.026, m.fold ?? 0);
          fx[i].set(m.plaid ? 1 : 0, m.rib ? 1 : 0, m.body ? 1 : 0, 0);
        });
        Object.assign(multi, { uBaseA: { value: list2.map((m) => rgb(m.base)) }, uLitA: { value: list2.map((m) => rgb(m.lit ?? m.base)) }, uShadeA: { value: list2.map(shade) }, uParA: { value: par }, uFxA: { value: fx } });
      }
      const u = { ...G, uBase: { value: rgb(d.base) }, uLit: { value: rgb(d.lit ?? d.base) }, uShade: { value: shade(d) }, uRim: { value: d.rim ?? 0.62 }, uCast: { value: d.cast ?? 1 }, uThick: { value: d.thick ?? 0.026 }, uProxyC: { value: V() }, uProxyR: { value: V(1, 1, 1) }, ...multi, ...extra };
      return { fill: mk(u, defs, THREE9.DoubleSide), line: mk(u, { ...defs, OUTLINE: "" }, THREE9.BackSide), shadow: mk(u, { ...defs, DEPTH: "" }, THREE9.DoubleSide, AVATAR_VERT, "void main(){ gl_FragColor=vec4(1.); }") };
    };
    const ink = (defines) => mk({ ...G, uThick: { value: 0 }, uProxyC: { value: V() }, uProxyR: { value: V(1, 1, 1) } }, { OUTLINE: "", FOLD: "0.", INKCOL: "", ...defines }, THREE9.DoubleSide);
    const mesh = (parent, geo, m, layer = 0) => {
      const o = new THREE9.Mesh(geo, m);
      o.frustumCulled = false;
      o.renderOrder = -0.6;
      o.layers.set(layer);
      parent.add(o);
      this.geometries.add(geo);
      if (layer === SHADOW_LAYER) this.shadowTwins.push(o);
      return o;
    };
    const whole = (parent, geo, m, cast = true) => {
      const b = "fill" in geo ? geo : { fill: geo, line: geo, shadow: geo };
      mesh(parent, b.fill, m.fill);
      mesh(parent, b.line, m.line);
      if (cast) mesh(parent, b.shadow, m.shadow, SHADOW_LAYER);
    };
    whole(head, body.skull, toon({ base: PAL.skin, lit: PAL.skinLit, shade: PAL.skinTint, rim: 0.6 }, { FACE: "" }));
    whole(head, body.ears, toon(body.earMats, { EAR: "" }), false);
    whole(head, body.hair, toon({ base: PAL.hair, lit: PAL.hairLit, shade: "#120c07", rim: 0.66, thick: 0.024 }, { HAIR: "" }, { uProxyC: { value: body.hairC }, uProxyR: { value: body.hairR } }));
    whole(chest, body.neck, toon({ base: PAL.skin, lit: PAL.skinLit, shade: PAL.skinTint, rim: 0.62 }, { NECK: `${HIP.x.toFixed(2)},${HIP.y.toFixed(2)},${HIP.z.toFixed(2)}` }), false);
    this.neck = chest.children.filter((o) => o.geometry === body.neck && !this.shadowTwins.includes(o));
    whole(chest, body.chest, toon(body.bodyMats, { CLOTH: "", LIMB: "", CREASE: "" }));
    mesh(chest, body.chestInk, ink({ CLOTH: "", LIMB: "", ONSKIN: ".03" }));
    whole(legs, body.pants, toon({ base: PAL.pants, lit: PAL.pantsLit, shade: PAL.pantsShade, rim: 0.74, fold: 0.1 }, { LEG: "", PANTS: "", LIMB: "", CREASE: "" }));
    mesh(legs, body.pantsInk, ink({ LEG: "", PANTS: "", LIMB: "", ONSKIN: ".03" }));
    whole(legs, body.shoes, toon(body.shoeMats, { LIMB: "" }));
    whole(legs, body.laces, toon({ base: "#f3ebdd", lit: PAL.shoeLit, shade: PAL.shoeShade, rim: 0.8, thick: 0.013 }, { LACE: "", LIMB: "" }), false);
    mesh(legs, body.shoeInk, ink({ LIMB: "", ONSKIN: ".02" }));
    const paint = ink({ PAINT: "" });
    mesh(head, body.headPaint, paint);
    this.mouthMesh = mesh(head, body.mouthAt(1), paint);
    this.jawU = { ...G, uThick: { value: 0 }, uProxyC: { value: V() }, uProxyR: { value: V(1, 1, 1) } };
    mesh(head, body.jaw, mk(this.jawU, { OUTLINE: "", FOLD: "0.", JAW: "", ONSKIN: ".045" }, THREE9.DoubleSide));
    const eyeU = this.eyeU = { uGaze: { value: new THREE9.Vector2() }, uBlink: { value: 0 }, uHappy: { value: 0 }, uWide: { value: 0 }, uPx: G.uPx, uScale: G.uScale, uKeyTint: G.uKeyTint, cInk: { value: rgb(PAL.ink) }, cW: { value: rgb(PAL.sclera) }, cWs: { value: rgb(PAL.scleraShade) }, cI: { value: rgb(PAL.iris) }, cG: { value: rgb(PAL.glint) }, cT: { value: rgb("#8f4f22") } };
    const eyeM = new THREE9.ShaderMaterial({ uniforms: eyeU, vertexShader: EYE_VERT, fragmentShader: EYE_FRAG, transparent: true, depthWrite: false });
    this.materials.push(eyeM);
    mesh(head, body.eyes, eyeM).renderOrder = 4;
    this.groundU = { uFoot: { value: u4(2) }, uBody: { value: new THREE9.Vector4(0, 0, 5.2, 0) }, uDark: { value: 1 }, uShadow: G.uShadow, uShMat: G.uShMat, uShCfg: G.uShCfg };
    const gm = new THREE9.ShaderMaterial({ uniforms: this.groundU, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, transparent: true, depthWrite: false });
    this.materials.push(gm);
    const ground = mesh(this.root, new THREE9.PlaneGeometry(80, 80).rotateX(-Math.PI / 2).translate(0, 0.32, 0), gm);
    ground.renderOrder = 2;
    this.shade = ground;
    this.cup = buildCoconut({ uKey: G.uKey, uKeyTint: G.uKeyTint, uUnit: G.uUnit, uScale: G.uScale, uInk: G.uInk });
    this.cup.group.scale.setScalar(1 / SCALE);
    man.add(this.cup.group);
    this.grasp = new Grasp([body.chest.fill, body.chestInk], body.PALM);
    const J = body.JOINT, plane = (d, u, v2) => {
      const pole = u.clone().addScaledVector(d, -u.dot(d) / d.lengthSq()).normalize(), hinge = pole.clone().cross(d).normalize().negate();
      return { pole, q1: basis(hinge, u, quat()).invert(), q2: basis(hinge, v2, quat()).invert() };
    };
    this.legRest = [2, 3].map((i) => {
      const [H, K, A, B] = [0, 1, 2, 3].map((k) => J[i * 4 + k]), u = K.clone().sub(H), v2 = A.clone().sub(K);
      return { H, A, B, a: u.length(), b: v2.length(), reach: (u.length() + v2.length()) * 0.9995, l1: u.lengthSq(), l2: v2.lengthSq(), ...plane(u.clone().add(v2), u, v2) };
    });
    this.armRest = [0, 1].map((i) => {
      const [S, E, W] = [0, 1, 2].map((k) => J[i * 4 + k]), u = E.clone().sub(S), v2 = W.clone().sub(E);
      return { S: S.clone().sub(HIP), W: W.clone().sub(HIP), a: u.length(), b: v2.length(), reach: (u.length() + v2.length()) * 0.998, l1: u.lengthSq(), l2: v2.lengthSq(), q1: basis(XAX, u, quat()).invert(), q2: basis(XAX, v2, quat()).invert() };
    });
    J.forEach((j, i) => (i < 8 ? j.clone().sub(HIP) : j).toArray(G.uJ.value, i * 3));
    for (let i = 0; i < 16; i++) G.uQ.value[i * 4 + 3] = 1;
    this.shadowCam.layers.set(SHADOW_LAYER);
    this.setKeyLight(V(-0.3, 0.7, 0.65), 0);
  }
  body;
  root = new THREE9.Group();
  state = {
    v: 0,
    go: 0,
    run: 0,
    ph: 0.25,
    step: 0,
    turn: 0,
    turnT: 0,
    tv: 0,
    yaw: 0,
    pitch: 0,
    look: 0,
    gx: 0,
    gy: 0,
    body: 0,
    t: 0,
    idle: 0,
    nextBlink: 2,
    blinkT: -1,
    laugh: 0,
    pulse: 0,
    wide: 0,
    mouth: 1,
    angle: 0,
    sit: 0,
    sitT: 0,
    /** jumping: height, speed, how much of the pose is airborne, the bend before take-off and after landing */
    y: 0,
    vy: 0,
    ground: 0,
    air: 0,
    bend: 0,
    bendT: 0,
    crouch: 0,
    again: 0,
    /** stooping to stroke the cat: seconds left, and how far down */
    patT: 0,
    pat: 0,
    /** how far his arms are round what he carries */
    hug: 0,
    /** in the sea: how deep it is here, afloat (0 to 1), stretched out, front crawl instead of breaststroke, and where in the stroke he is */
    deep: 0,
    swim: 0,
    flat: 0,
    crawl: 0,
    sw: 0,
    /** how wet he is, and up to where */
    wet: 0,
    wetTop: -99,
    /** caught: thrashing and going under */
    lost: 0,
    /** lying down */
    lieT: 0,
    lie: 0,
    /** seconds into a drink, or -1 */
    sip: -1
  };
  /** Keeps him out of walls and furniture; set by the scene. */
  resolve = null;
  onStep = null;
  /** The height of whatever he would stand on at a spot, and how high he may rise there before his head meets a door frame. */
  ground = null;
  headroom = null;
  /** The lie of the land without anything on it; flat at 0 if there is none. */
  terrain = null;
  /** how fast he gets along here, 1 on firm ground */
  pace = 1;
  /** The height of the sea, or null where there is none. Set it and he swims when he is out of his depth. */
  sea = null;
  /** a stroke, 0 to 1 hard */
  onStroke = null;
  onHop = null;
  /** World units per avatar unit. */
  scale = SCALE;
  /** Distance walked so far, in world units. */
  walked = 0;
  man = new THREE9.Group();
  chest = new THREE9.Group();
  head = new THREE9.Group();
  legs = new THREE9.Group();
  G;
  eyeU;
  groundU;
  materials = [];
  geometries = /* @__PURE__ */ new Set();
  mouthMesh;
  shade;
  jawU;
  setW;
  legRest;
  shadowRT = null;
  shadowSize = 0;
  shadowTick = 0;
  shadowCam = new THREE9.OrthographicCamera(-13.5 * SCALE, 13.5 * SCALE, 13.5 * SCALE, -13.5 * SCALE, 0.1 * SCALE, 90 * SCALE);
  key = V();
  cup;
  bar = { y: 0.98, z: 0.46 };
  shadowTwins = [];
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  path = [];
  pathRun = false;
  onArrive = null;
  stuck = 0;
  inX = 0;
  inZ = 0;
  inRun = false;
  seat = null;
  seatState = "none";
  seatWait = 0;
  onSeated = null;
  grasp;
  /** how far each hand is from what it reaches for */
  short = [0, 0];
  ride = null;
  armRest;
  pointer = null;
  night = 0;
  nightT = 0;
  lamp = new THREE9.Vector3();
  hairY = [17, 14, 11.5].map((k) => ({ k, a: 0, v: 0, b: 0, w: 0 }));
  hairX = [18, 15, 13].map((k) => ({ k, a: 0, v: 0, b: 0, w: 0 }));
  legs3 = [9.5, 14].map((k) => ({ k, a: 0, v: 0, b: 0, w: 0 }));
  cloth3 = [11, 13, 18].map((k) => ({ k, a: 0, v: 0, b: 0, w: 0 }));
  hemF = [0, 0];
  laceF = [0, 0];
  was = { shin: [0, 0], y: [0, 0], hy: NaN, hx: NaN, by: NaN, bob: 0, tw: 0 };
  pose = {
    lean: 0,
    twist: 0,
    roll: 0,
    nod: 0,
    bob: 0,
    level: 0,
    gaze: 0,
    /** the torso settles into the hips when he sits */
    sink: 0,
    shift: V()
  };
  pelvis = new THREE9.Matrix4();
  pelvisInv = new THREE9.Matrix4();
  hipQ = quat();
  f3a = [0, 0, 0];
  f3b = [0, 0, 0];
  f3c = [0, 0, 0];
  f3d = [0, 0, 0];
  f3e = [0, 0, 0];
  f3f = [0, 0, 0];
  f3g = [0, 0, 0];
  f3h = [0, 0, 0];
  f3i = [0, 0, 0];
  static async create(onProgress = () => {
  }) {
    return new _GhibliAvatar(await buildBody(onProgress));
  }
  /* ================= public API ================= */
  /** Direction towards the key light (shared with the house), and the camera's azimuth, which places the rim light behind him. */
  setKeyLight(dir, azimuth) {
    this.key.copy(dir).normalize();
    this.G.uKey.value.copy(this.key);
    this.G.uSun.value.set(0.42, 0.22, -0.88).normalize().applyAxisAngle(YAX, azimuth);
  }
  /** 0 switches the self-shadow pass off (contact shade only); otherwise the map's edge in pixels. */
  setShadowSize(size) {
    if (this.shadowRT && this.shadowSize === size) return;
    this.shadowRT?.depthTexture?.dispose();
    this.shadowRT?.dispose();
    this.shadowSize = size;
    this.shadowRT = shadowTarget(size);
    this.shadowTick = 0;
    this.G.uShadow.value = this.shadowRT.depthTexture;
    this.G.uShCfg.value.set(1 / (size || 1), 12e-4, size ? 1 : 0);
  }
  get position() {
    return this.root.position;
  }
  get facing() {
    return this.state.turn;
  }
  get seated() {
    return this.seatState === "seated";
  }
  get busySitting() {
    return this.seatState !== "none";
  }
  get airborne() {
    return this.state.y > this.state.ground + 0.02 || this.state.vy > 0 || this.state.crouch > 0;
  }
  get riding() {
    return this.ride !== null;
  }
  get swimming() {
    return this.state.swim > 0.5;
  }
  get drinking() {
    return this.state.sip >= 0;
  }
  get walking() {
    return this.path.length > 0;
  }
  /** The rest of the path he is following: [x0,z0, x1,z1, ...]. */
  get route() {
    return this.path;
  }
  place(x, z, yaw = this.state.turn) {
    this.cancelPath();
    this.seat = null;
    this.seatState = "none";
    this.state.sit = this.state.sitT = this.state.lie = this.state.lieT = this.state.swim = this.state.flat = this.state.crawl = this.state.lost = 0;
    this.state.sip = -1;
    if (this.ride) this.setRide(null);
    this.root.position.set(x, 0, z);
    this.grounded();
    this.root.position.y = this.state.y;
    this.state.turn = this.state.turnT = yaw;
    this.state.v = 0;
    this.was.hy = this.was.hx = this.was.by = NaN;
  }
  /** Walk (or run) straight to a spot. */
  moveTo(x, z, running = false, onArrive) {
    this.followPath([x, z], running, onArrive);
  }
  /** Walk along [x0,z0, x1,z1, ...]. */
  followPath(points, running = false, onArrive) {
    if (this.busySitting && this.seatState !== "rise") this.standUp();
    this.path = points.slice();
    this.pathRun = running;
    this.onArrive = onArrive ?? null;
    this.stuck = 0;
  }
  cancelPath() {
    this.path.length = 0;
    this.onArrive = null;
  }
  /** Direct control: a direction in world space (length up to 1). Any input cancels a path and gets him out of a seat. */
  setMoveInput(vx, vz, running) {
    this.inX = vx;
    this.inZ = vz;
    this.inRun = running;
    if (vx || vz) {
      if (this.path.length) this.cancelPath();
      if (this.busySitting && this.seatState !== "rise") this.standUp();
    }
  }
  sit(seat, onSeated) {
    this.cancelPath();
    this.seat = seat;
    this.onSeated = onSeated ?? null;
    this.seatState = "approach";
    this.seatWait = 0;
    this.path = [seat.x + Math.sin(seat.yaw) * SEAT_REACH, seat.z + Math.cos(seat.yaw) * SEAT_REACH];
    this.pathRun = false;
  }
  standUp() {
    this.state.sip = -1;
    if (this.seatState === "seated" || this.seatState === "lower") this.seatState = "rise";
    else if (this.seatState === "approach" || this.seatState === "turn") {
      this.seatState = "none";
      this.seat = null;
      this.path.length = 0;
    }
    this.onSeated = null;
  }
  /** Up he goes. Pressed a moment too early, it is remembered until he lands. */
  /** Tells whether this starts a new jump. */
  jump() {
    const S = this.state;
    if (this.busySitting || this.ride || S.deep > 0.85 || S.sip >= 0) return false;
    if (this.airborne) {
      S.again = 0.14;
      return false;
    }
    const fresh = !S.crouch;
    S.crouch = 0.055;
    return fresh;
  }
  grounded() {
    const S = this.state, p = this.root.position;
    S.vy = S.air = S.bend = S.bendT = S.crouch = S.again = 0;
    S.y = S.ground = this.terrain?.(p.x, p.z) ?? 0;
  }
  /** His shadow lies on the floor, `y` above his feet, tipped with the slope. */
  lay(y) {
    const p = this.root.position, f = this.terrain, d = 0.3, r = this.shade.rotation;
    this.shade.position.y = y / SCALE;
    if (!f) return;
    r.set(Math.atan((f(p.x, p.z + d) - f(p.x, p.z - d)) / (2 * d)) * -1, 0, Math.atan((f(p.x + d, p.z) - f(p.x - d, p.z)) / (2 * d)));
  }
  /** Put him on the motorbike, or take him off with null. While he rides, the bike decides where he is. */
  setRide(r) {
    if (r && !this.ride) {
      this.cancelPath();
      this.grounded();
      this.resizeShadow(19.5);
    } else if (!r && this.ride) {
      this.grounded();
      this.root.position.y = this.state.y;
      this.resizeShadow(13.5);
    }
    this.ride = r;
  }
  /** Seen through his own eyes: his head is left out of the picture, but keeps its shadow. */
  set faceless(on) {
    if (this.blind === on) return;
    this.blind = on;
    this.head.traverse((o) => {
      if (o !== this.head && !this.shadowTwins.includes(o)) o.visible = !on;
    });
    for (const o of this.neck) o.visible = !on;
  }
  blind = false;
  neck = [];
  /** Where his eyes are, in the world. */
  eyes(out) {
    return out.set(0, 1.75, 0.9).applyMatrix4(this.head.matrixWorld);
  }
  resizeShadow(half) {
    const c = this.shadowCam;
    c.left = c.bottom = -half * SCALE;
    c.right = c.top = half * SCALE;
    c.updateProjectionMatrix();
  }
  /** Takes a coconut from a counter in front of him, drinks and puts it back. `y`: the counter above his feet, `z`: how far away it is, in metres. */
  drink(y = 0.98, z = 0.46) {
    const S = this.state;
    if (this.ride || S.swim > 0.1 || S.sip >= 0) return 0;
    this.cancelPath();
    this.bar.y = y;
    this.bar.z = z;
    S.sip = 0;
    return 4.6;
  }
  /** A shark is after him: he panics. Then `held` says where he hangs in its jaws, his hips at that point. False: he is his old self again, and dry. */
  held = null;
  drown(on) {
    const S = this.state;
    this.held = null;
    if (on) {
      if (!S.lost) S.lost = 1e-3;
    } else {
      S.lost = S.wet = 0;
      S.wetTop = -99;
    }
  }
  /** Something soft lies in his arms. `arms` says where, in the world. */
  carrying = false;
  arms = new THREE9.Matrix4();
  laugh() {
    if (!this.state.laugh) this.state.laugh = 1e-3;
  }
  interactPulse() {
    this.state.pulse = 1e-3;
  }
  /** Turn towards a point. */
  face(x, z) {
    const S = this.state;
    S.turnT = S.turn + wrapAngle(Math.atan2(x - this.position.x, z - this.position.z) - S.turn);
  }
  /** Bend down and stroke something in front of him. */
  stroke(seconds = 2.6) {
    if (!this.busySitting && !this.ride) this.state.patT = seconds;
  }
  setLightingMode(mode, instant = false) {
    this.nightT = mode === "night" ? 1 : 0;
    if (instant) this.night = this.nightT;
  }
  /** Warm or coloured lamplight falling on him right now (linear add to the night tint). */
  setLamp(r, g, b) {
    this.lamp.set(r, g, b);
  }
  /** Where the visitor's pointer is, in canvas pixels; null when unknown. */
  setPointer(p) {
    this.pointer = p;
  }
  /* ================= per-frame ================= */
  update(dt, view) {
    vi = qi = mi = 0;
    const S = this.state, G = this.G, { man, chest, head, legs, calm, pose, was } = this, ease = (k) => 1 - Math.exp(-k * dt);
    S.t += dt;
    const t = S.t;
    const R = this.ride, rk = R ? R.k : 0;
    if (R) this.carried(dt, R);
    else {
      this.travel(dt);
      this.seating(dt);
      this.rise(dt);
    }
    this.soak(dt);
    if (S.sip >= 0 && ((S.sip += dt) > 4.6 || S.v > 4)) S.sip = -1;
    let yaw = 0, pitch = 0, dist = 9;
    const reach = Math.max(300, Math.min(view.width, view.height) * 0.75);
    const eye = head.getWorldPosition(tv());
    eye.y += 1.5 * SCALE;
    const camDist = Math.max(0.5, eye.distanceTo(view.camera.position));
    eye.project(view.camera);
    if (this.pointer) {
      const hx = (eye.x * 0.5 + 0.5) * view.width, hy = (0.5 - eye.y * 0.5) * view.height, dx2 = this.pointer.x - hx, dy2 = this.pointer.y - hy;
      yaw = Math.atan2(dx2, reach);
      pitch = Math.atan2(dy2, reach);
      dist = Math.hypot(dx2, dy2) / view.height * 2 * camDist * Math.tan(rad(view.camera.fov / 2)) / SCALE;
    } else if (!calm) {
      yaw = Math.sin(t * 0.37) * 0.3 + Math.sin(t * 0.83) * 0.1;
      pitch = Math.sin(t * 0.51) * 0.08;
    }
    if (R) {
      yaw = yaw * (1 - 0.7 * rk) + R.steer * 0.9 * rk;
      pitch *= 1 - rk * 0.8;
    }
    pitch -= view.elevation * 0.42 * (1 - rk * 0.7);
    {
      const n2 = Math.max(1, Math.ceil(dt / 4e-3)), h = dt / n2, w = S.v > 1 || this.path.length ? 13 : 8, f = 1 / ((1 + w * h) * (1 + w * h));
      for (let i = 0; i < n2; i++) {
        S.tv = (S.tv + w * w * h * (S.turnT - S.turn)) * f;
        S.turn += S.tv * h;
      }
    }
    const wrap = wrapAngle(S.turn - view.azimuth), away = (1 - smooth(1.3, 2.7, Math.abs(wrap))) * (1 - S.go * 0.75);
    const want = clamp(wrapAngle(yaw - wrap), -1.25, 1.25) * away, rest = 1 - 0.65 * S.lie, hyT = clamp(want * 0.78, -0.72, 0.72) * rest, hpT = clamp(pitch * 0.62, -0.34, 0.45) * away * rest;
    S.body += (clamp(want * 0.16, -0.17, 0.17) - S.body) * ease(3.2);
    S.yaw += (hyT - S.body - S.yaw) * ease(6.5);
    S.pitch += (hpT - S.pitch) * ease(6.5);
    const lead = want - (S.yaw + S.body), leadP = pitch * away - S.pitch;
    S.gx += (clamp(lead * 0.24, -0.135, 0.135) - S.gx) * ease(20);
    S.gy += (clamp(-leadP * 0.2, -0.07, 0.075) - S.gy) * ease(20);
    if (t > S.nextBlink) {
      S.blinkT = 0;
      S.nextBlink = t + (Math.random() < 0.18 ? 0.28 : 2 + Math.random() * 3.6);
    }
    let bl = 0;
    if (S.blinkT >= 0) {
      S.blinkT += dt;
      bl = S.blinkT < 0.07 ? S.blinkT / 0.07 : S.blinkT < 0.1 ? 1 : 1 - (S.blinkT - 0.1) / 0.13;
      if (S.blinkT > 0.23) S.blinkT = -1;
    }
    const la = S.laugh > 0 ? smooth(0, 0.18, S.laugh) * smooth(0, 0.25, 1.9 - S.laugh) : 0;
    if (S.laugh > 0) {
      S.laugh += dt;
      if (S.laugh > 1.9) S.laugh = 0;
    }
    if (S.pulse > 0) {
      S.pulse += dt / 0.62;
      if (S.pulse >= 1) S.pulse = 0;
    }
    const pulse = S.pulse > 0 ? Math.sin(Math.PI * S.pulse) : 0;
    const E = this.eyeU;
    E.uBlink.value = Math.max(clamp(bl, 0, 1), la);
    E.uHappy.value = la > 0.02 ? 1 : 0;
    S.wide += ((dist < 1.8 ? 1 : 0) - S.wide) * ease(8);
    E.uWide.value = S.wide;
    E.uGaze.value.set(S.gx, S.gy);
    const br = calm ? 0 : Math.sin(t * 1.5);
    G.uBrow.value = clamp(-S.pitch * 0.16, -0.03, 0.07) + S.wide * 0.05 + la * 0.05;
    man.rotation.y = -0.06 * (1 - S.go) * (1 - Math.max(S.sit, rk)) + S.turn;
    man.rotation.z = R ? R.roll : 0;
    man.rotation.x = R?.pitch ?? 0;
    man.position.set(0, -FLOOR, 0);
    pose.sink = 0;
    if (R) {
      man.position.applyEuler(man.rotation);
    }
    this.stride(dt, pulse);
    const lean = pose.lean;
    if (S.swim > 0) {
      const f = S.flat;
      if (this.held) {
        man.quaternion.copy(this.held.q);
        man.position.copy(HUB).applyQuaternion(man.quaternion).negate();
      } else {
        man.rotation.x = mix(1.45, 1.5, S.crawl) * f;
        man.position.copy(HUB).applyEuler(man.rotation).negate();
        man.position.y += HUB.y - FLOOR + S.swim * (6.2 * f + (calm ? 0 : 0.35 * Math.sin(S.t * 1.7) * (1 - f) + 0.22 * f * Math.sin(S.sw * TAU2 * 2)));
        man.position.z += HUB.z;
      }
    }
    chest.rotation.set(S.pitch * 0.03 + lean, S.body + pose.twist, -0.026 + pose.roll + (calm ? 0 : Math.sin(t * 0.6) * 4e-3));
    chest.position.copy(HIP).add(pose.shift);
    chest.position.y -= pose.sink;
    chest.scale.set(1 + br * 15e-4, 1 + br * 22e-4, 1 + br * 6e-3);
    head.rotation.set(S.pitch - lean * 0.82 + pose.nod - la * 0.1 + (la ? Math.sin(t * 22) * 0.012 * la : 0) + br * 6e-3 + pulse * 0.13, S.yaw + 0.06 * away - pose.twist * 0.9 + pose.gaze, 0.08 - S.yaw * 0.1 - pose.roll * 0.8 + pose.level + Math.sin(t * 0.45) * 0.012 * (calm ? 0 : 1));
    const A = S.angle = wrapAngle(man.rotation.y + S.body + head.rotation.y - view.azimuth) / rad(1);
    G.uUnit.value = 2 * camDist * Math.tan(rad(view.camera.fov / 2)) / (view.height * view.dpr) / SCALE;
    G.uPx.value = Math.max(1, view.dpr);
    const far = smooth(0.05, 0.13, G.uUnit.value);
    this.jawU.uThick.value = 0.013 * Math.max(smooth(0.13, 0.27, -S.pitch), smooth(14, 46, Math.abs(A))) * (1 + far);
    for (let i = 1; i < this.body.views.length; i++) this.setW[i] = this.body.views[i](A);
    this.setMouth(1 + S.wide * 0.12 + la * (0.75 + 0.12 * Math.sin(t * 22)));
    chest.updateMatrix();
    head.updateMatrix();
    if (R) this.reachOut(R);
    else if (S.sip >= 0) this.holdCup();
    else if (S.sit > 0) this.loll();
    else if (S.swim > 0.02 && S.flat > 0 && !S.lost) this.crawlArms();
    S.hug += ((this.carrying ? 1 : 0) - S.hug) * ease(this.carrying ? 9 : 7);
    if (S.hug < 4e-3 && !this.carrying) S.hug = 0;
    if (S.hug > 0 && !R) this.cradle(S.hug);
    this.grasp.settle();
    if (S.sip < 0) this.cup.group.visible = false;
    G.uSeat.value = R ? R.mount ? smooth(0.44, 0.62, R.k) : 1 : S.sit * (1 - S.lie);
    G.uChest.value.copy(legs.matrix).invert().multiply(chest.matrix).multiply(tm().makeTranslation(-HIP.x, -HIP.y, -HIP.z));
    G.uWaistLow.value = mix(-14, -10.6, Math.max(S.go, S.sit, S.air, rk));
    G.uHead.value.makeTranslation(PIVOT.x, PIVOT.y + LIFT, PIVOT.z).multiply(tm().makeRotationFromEuler(head.rotation)).multiply(tm().makeTranslation(-PIVOT.x, -PIVOT.y, -PIVOT.z));
    G.uTime.value = t;
    const hy1 = man.rotation.y + chest.rotation.y + head.rotation.y, hx1 = chest.rotation.x + head.rotation.x, by1 = man.rotation.y, look1 = S.look;
    S.look += (clamp(yaw, -1.25, 1.25) - S.look) * ease(5.5);
    const moved = (now, before) => Number.isNaN(before) ? 0 : clamp(wrapAngle(now - before), -14 * dt, 14 * dt);
    const lift = pose.bob + (S.y - S.ground) / SCALE * 0.3, fall = dt > 0 ? clamp((lift - was.bob) * 0.16, -5 * dt, 5 * dt) : 0, tw = pose.twist - was.tw;
    was.bob = lift;
    was.tw = pose.twist;
    const dy = moved(hy1, was.hy), dx = moved(hx1, was.hx) + fall, db = moved(by1, was.by) + (S.look - look1) * 0.72 * away + tw * 0.8;
    was.hy = hy1;
    was.hx = hx1;
    was.by = by1;
    if (dt > 0) {
      for (const q of this.hairY) trail(q, dy, dt);
      for (const q of this.hairX) trail(q, dx, dt);
      for (const q of this.cloth3) trail(q, db, dt);
      for (const q of this.legs3) trail(q, db, dt);
    }
    const lim = (x, m) => m * Math.tanh(x / m) * (calm ? 0.6 : 1), { hairY: hY, hairX: hX, cloth3: C3, legs3: L3 } = this;
    G.uHairA.value.set(lim(hY[0].a * 0.9, 0.34), lim(hY[1].a * 0.9, 0.34), lim(hY[2].a * 0.9, 0.34));
    G.uHairB.value.set(lim(hY[0].b * 0.8, 0.46), lim(hY[1].b * 0.8, 0.46), lim(hY[2].b * 0.8, 0.46));
    G.uHairP.value.set(lim(hX[0].b * 0.8, 0.24), lim(hX[1].b * 0.8, 0.24), lim(hX[2].b * 0.8, 0.24));
    G.uCloth.value.set(lim(C3[0].a * 0.55, 0.15), lim(C3[1].a * 0.6, 0.14), lim(C3[2].b * 0.42, 0.1));
    const air = R ? Math.min(1, R.speed / 7.5) * rk : S.v / 60 * S.go;
    G.uBlow.value += (air * air * 1.05 + 0.1 * air - G.uBlow.value) * ease(5);
    G.uHairP.value.addScalar(0.16 * air * air + 0.03 * air * Math.sin(t * 17));
    const pants = G.uPants.value;
    pants.set(lim(L3[0].b * 0.75, 0.17), lim(L3[1].b * 0.95, 0.24), pants.z + (Math.min(0.12, Math.abs(db) / Math.max(dt, 1e-3) * 0.03) * (calm ? 0.6 : 1) - pants.z) * ease(8));
    const hem = G.uHem.value, lace = G.uLace.value;
    for (let i = 0; i < 2; i++) {
      hem[i] = this.hemF[i];
      const s = i ? 1 : -1, a = FEET.turn * s, w = pants.y * 1.25, ddx = w, ddz = -FEET.x * s * w, lx = ddx * Math.cos(a) - ddz * Math.sin(a), lz = ddx * Math.sin(a) + ddz * Math.cos(a) + this.hemF[i] * 0.7;
      lace[i * 3] = DRAG.x * Math.tanh(lx / DRAG.x);
      lace[i * 3 + 1] = Math.max(0, this.laceF[i]) * 0.55;
      lace[i * 3 + 2] = lz > 0 ? DRAG.z * Math.tanh(lz / DRAG.z) : 0.07 * Math.tanh(lz / 0.07);
    }
    G.uSpin.value += (Math.min(0.1, Math.abs(dy) / Math.max(dt, 1e-3) * 0.013) * (calm ? 0.6 : 1) - G.uSpin.value) * ease(9);
    G.uFlare.value += (Math.min(0.15, Math.abs(db) / Math.max(dt, 1e-3) * 0.02) * (calm ? 0.6 : 1) - G.uFlare.value) * ease(7);
    this.night += (this.nightT - this.night) * ease(3.2);
    const n = this.night, L = this.lamp;
    G.uKeyTint.value.set(mix(1.24, 0.62 + L.x * 0.66, n), mix(1.18, 0.64 + L.y * 0.62, n), mix(1.1, 0.88 + L.z * 0.42, n));
    G.uSunTint.value.set(mix(1.12, 0.54 + L.x * 0.66, n), mix(1.08, 0.6 + L.y * 0.54, n), mix(1.02, 1.02 + L.z * 0.1, n));
    this.groundU.uDark.value = mix(1, 0.82, n);
    G.uDusk.value = n;
    G.uSea.value = this.sea ?? -1e4;
    G.uWet.value.set(S.wetTop, S.wet);
    this.shade.visible = S.swim < 0.4 && !R?.car;
    this.root.updateMatrixWorld();
    if (this.carrying) {
      this.arms.multiplyMatrices(chest.matrixWorld, this.blind ? tm().makeTranslation(HIGH.x, HIGH.y, HIGH.z).multiply(LAP) : LAP);
    }
  }
  /** Draws him into his own shadow map, every other frame: the map travels with him, so only the pose is ever a frame old. Call before the main pass. */
  renderShadow(renderer, scene) {
    if (!this.shadowRT) this.setShadowSize(0);
    const first = !this.shadowTick;
    if (!this.shadowSize && !first) return;
    const c = this.shadowCam, at = tv(this.root.position.x, 12.4 * SCALE + this.root.position.y, this.root.position.z);
    c.position.copy(at).addScaledVector(this.key, 32 * SCALE);
    c.lookAt(at);
    c.updateMatrixWorld();
    this.G.uShMat.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    if (this.shadowTick++ & 1) return;
    renderer.setRenderTarget(this.shadowRT);
    renderer.clear();
    if (this.shadowSize) renderer.render(scene, c);
    renderer.setRenderTarget(null);
  }
  dispose() {
    this.geometries.forEach((g) => g.dispose());
    this.body.mouthFrames.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.cup.dispose();
    this.shadowRT?.depthTexture?.dispose();
    this.shadowRT?.dispose();
    this.root.removeFromParent();
  }
  /* ================= internals ================= */
  setMouth(o) {
    const key = Math.round(o * 20) / 20;
    if (key === this.state.mouth) return;
    this.state.mouth = key;
    this.body.sculpt(key);
    this.mouthMesh.geometry = this.body.mouthAt(key);
  }
  /** Gravity, landing and the springiness in his knees. */
  rise(dt) {
    if (this.held) {
      const h = this.held, q = this.state;
      this.root.position.set(h.x, h.y, h.z);
      q.y = h.y;
      q.vy = 0;
      q.swim = 1;
      q.flat *= Math.exp(-8 * dt);
      q.lost += dt;
      return;
    }
    const S = this.state, p = this.root.position, e = (k) => 1 - Math.exp(-k * dt);
    S.ground = this.busySitting ? this.terrain?.(p.x, p.z) ?? 0 : this.ground?.(p.x, p.z, S.y) ?? 0;
    S.deep = this.sea === null || this.busySitting ? 0 : this.sea - S.ground;
    if (S.deep > AFLOAT) S.ground = this.sea - AFLOAT;
    const afloat = S.deep > (S.swim > 0.5 ? 1.02 : 1.16) && S.y < S.ground + 0.4;
    S.swim += ((afloat ? 1 : 0) - S.swim) * e(afloat ? 4.5 : 6);
    if (S.swim < 4e-3 && !afloat) S.swim = 0;
    const going = afloat && !S.lost ? smooth(0.35, 1, S.v * SCALE) : 0;
    S.flat += (going - S.flat) * e(going > S.flat ? 2.6 : 2);
    if (S.flat < 4e-3 && !going) S.flat = 0;
    S.crawl += ((afloat && S.v * SCALE > 1.75 ? 1 : 0) - S.crawl) * e(3);
    if (S.lost) S.lost += dt;
    if (S.swim > 0.01) {
      const was = S.sw;
      S.sw = (S.sw + dt * mix(0.5, mix(0.52, 0.84, S.crawl), S.flat) * (S.lost ? 1.8 : 1)) % 1;
      if (S.swim > 0.5) {
        const cross = (q) => (was - q + 1) % 1 > (S.sw - q + 1) % 1;
        if (S.flat > 0.5 ? cross(0.02) || cross(0.52) : cross(0.44)) this.onStroke?.(S.lost ? 1 : 0.25 + 0.45 * S.flat + 0.3 * S.crawl);
      }
    }
    if (S.crouch > 0 && (S.crouch -= dt) <= 0) {
      S.crouch = 0;
      S.vy = HOP;
      this.onHop?.(0);
    }
    if (S.vy || S.y > S.ground + 0.1) {
      const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n, top = this.headroom?.(p.x, p.z) ?? 9;
      for (let i = 0; i < n; i++) {
        S.y += S.vy * h - GRAVITY * h * h / 2;
        S.vy -= GRAVITY * h;
        if (S.y > top && S.vy > 0) {
          S.y = top;
          S.vy = 0;
        }
      }
      if (S.y <= S.ground && S.vy <= 0) {
        const hit = Math.min(1, -S.vy / HOP);
        S.y = S.ground;
        S.vy = 0;
        S.bendT = hit;
        if (hit > 0.25) this.onHop?.(hit);
        if (S.again > 0) S.crouch = 0.03;
      }
    } else S.y = S.ground;
    S.again = Math.max(0, S.again - dt);
    const up = S.y > S.ground + 0.03 || S.vy > 0;
    S.air += ((up ? 1 : 0) - S.air) * e(up ? 17 : 20);
    if (S.air < 4e-3 && !up) S.air = 0;
    if (this.carrying && S.pat) S.bendT = 0;
    S.patT = S.v > 2 && !this.carrying || S.y > S.ground + 0.05 ? 0 : Math.max(0, S.patT - dt);
    S.pat += ((S.patT > 0 ? 1 : 0) - S.pat) * e(S.patT > 0 ? 6 : 8);
    if (S.pat < 4e-3 && !S.patT) S.pat = 0;
    S.bendT = S.crouch > 0 ? 0.55 : S.bendT * Math.exp(-9 * dt);
    if (S.bendT < 4e-3) S.bendT = 0;
    S.bend += (S.bendT - S.bend) * e(26);
    if (S.bend < 3e-3 && !S.bendT) S.bend = 0;
    p.y = S.y;
    this.lay(S.ground - S.y);
  }
  /** Water climbs up his clothes as far as he goes in, and dries off again slowly. */
  soak(dt) {
    const S = this.state, up = this.sea === null ? -99 : S.swim > 0.5 ? S.flat > 0.4 || S.lost ? 9 : 0.2 : (this.sea - this.root.position.y) / SCALE + FLOOR + 0.5;
    if (up > FLOOR + 0.7) {
      S.wetTop = S.wet < 0.02 ? up : Math.max(S.wetTop, up);
      S.wet = Math.min(1, S.wet + dt * 3);
    } else if (S.wet > 0 && (S.wet -= dt / 55) <= 0) {
      S.wet = 0;
      S.wetTop = -99;
    }
  }
  /** On the bike: it says where he is and which way he faces. */
  carried(dt, r) {
    const S = this.state;
    this.root.position.set(r.x, r.y, r.z);
    this.lay((this.terrain?.(r.x, r.z) ?? 0) - r.y);
    S.turn = S.turnT = r.yaw;
    S.tv = 0;
    S.v = 0;
    S.idle = 0;
    S.go *= Math.exp(-14 * dt);
    if (S.go < 2e-3) {
      S.go = 0;
      S.ph = 0.25;
    }
    S.run = 0;
    S.step = 0;
  }
  travel(dt) {
    const S = this.state, p = this.root.position, scripted = this.seatState === "approach", free = (this.seatState === "none" || scripted) && S.sip < 0 && !S.lost;
    let want = 0, dx = 0, dz = 0, running = false;
    if (free && (this.inX || this.inZ)) {
      dx = this.inX;
      dz = this.inZ;
      running = this.inRun;
      want = (running ? RUN_SPEED : WALK_SPEED) * Math.min(1, Math.hypot(dx, dz));
    } else if (free && this.path.length) {
      dx = this.path[0] - p.x;
      dz = this.path[1] - p.z;
      let d = Math.hypot(dx, dz);
      const last = this.path.length === 2, tol = last ? scripted ? 0.035 : 0.07 : 0.22;
      if (d < tol) {
        this.path.splice(0, 2);
        if (!this.path.length) {
          const cb = this.onArrive;
          this.onArrive = null;
          cb?.();
        } else {
          dx = this.path[0] - p.x;
          dz = this.path[1] - p.z;
          d = Math.hypot(dx, dz);
        }
      }
      if (this.path.length) {
        let left = d;
        for (let i = 2; i < this.path.length && left < 3; i += 2) left += Math.hypot(this.path[i] - this.path[i - 2], this.path[i + 1] - this.path[i - 1]);
        running = this.pathRun && left > 1.4;
        want = Math.min(running ? RUN_SPEED : WALK_SPEED, Math.sqrt(2 * (running ? 3.4 : 2.2) * left) + 0.1);
      }
    }
    want *= this.pace;
    if (want > 0) {
      const q = wrapAngle(Math.atan2(dx, dz) - S.turn);
      S.turnT = S.turn + q;
      want *= Math.max(0, Math.cos(q)) ** (this.path.length ? 2 : 1);
      S.idle = 0;
    } else S.idle += dt;
    const wantN = want / SCALE, rate = wantN > S.v ? running ? 90 : 60 : 120;
    S.v += clamp(wantN - S.v, -rate * dt, rate * dt);
    if (S.v > 0.01) {
      const step = S.v * SCALE * dt, x0 = p.x, z0 = p.z, sx = Math.sin(S.turn), cz = Math.cos(S.turn);
      p.x += sx * step;
      p.z += cz * step;
      if (!scripted) this.resolve?.(p);
      const got = Math.hypot(p.x - x0, p.z - z0);
      this.walked += got;
      if (step > 1e-5 && got < step * 0.55) {
        S.v = Math.min(S.v, got / dt / SCALE + 5);
        if (this.path.length && (this.stuck += dt) > 0.7) {
          if (scripted) p.set(this.path[0], p.y, this.path[1]);
          else this.cancelPath();
        }
      } else this.stuck = 0;
    }
    const e = (k) => 1 - Math.exp(-k * dt);
    S.step += ((S.sit < 0.01 ? Math.min(6.5, Math.abs(S.tv) * 2.2) : 0) - S.step) * e(8);
    const busy = Math.max(S.v, S.step) > 0.8 && S.sit < 0.01 && S.swim < 0.5;
    S.go += ((busy ? 1 : 0) - S.go) * e(busy ? 11 : 8);
    if (S.go < 2e-3 && !busy) {
      S.go = 0;
      S.ph = 0.25;
    }
    S.run += (smooth(33, 50, S.v) - S.run) * e(10);
  }
  seating(dt) {
    const S = this.state, seat = this.seat;
    if (!seat) return;
    const p = this.root.position, fx = Math.sin(seat.yaw), fz = Math.cos(seat.yaw), ax = seat.x + fx * SEAT_REACH, az = seat.z + fz * SEAT_REACH;
    if (this.seatState === "approach") {
      this.seatWait += dt;
      if (!this.path.length || this.seatWait > 3) {
        this.path.length = 0;
        this.seatState = "turn";
        this.seatWait = 0;
      }
    }
    if (this.seatState === "turn") {
      this.seatWait += dt;
      const q = wrapAngle(seat.yaw - S.turn);
      S.turnT = S.turn + q;
      const k = 1 - Math.exp(-9 * dt);
      p.x += (ax - p.x) * k;
      p.z += (az - p.z) * k;
      if (Math.abs(q) < 0.06 && Math.abs(S.tv) < 0.4 && S.go < 0.12 || this.seatWait > 1.6) {
        this.seatState = "lower";
        S.sitT = 0;
      }
    }
    if (this.seatState === "lower") {
      S.go *= Math.exp(-12 * dt);
      S.sitT = Math.min(1, S.sitT + dt / 0.8);
      if (S.sitT >= 1) {
        this.seatState = "seated";
        const cb = this.onSeated;
        this.onSeated = null;
        cb?.();
      }
    }
    S.lieT = clamp(S.lieT + (this.seatState === "seated" && seat.lie ? dt / 1.25 : -dt / 0.9), 0, 1);
    S.lie = smooth(0, 1, S.lieT);
    if (this.seatState === "rise" && S.lieT < 0.12) {
      S.sitT = Math.max(0, S.sitT - dt / 0.55);
      if (S.sitT <= 0) {
        this.seatState = "none";
        this.seat = null;
      }
    }
    if (this.seatState === "lower" || this.seatState === "seated" || this.seatState === "rise") {
      S.sit = smooth(0, 1, S.sitT);
      const L = seat.lie;
      S.turnT = S.turn + wrapAngle(seat.yaw + (L ? wrapAngle(L.yaw - seat.yaw) * S.lie : 0) - S.turn);
      p.x = ax - fx * SEAT_REACH * S.sit + (L ? L.dx * S.lie : 0);
      p.z = az - fz * SEAT_REACH * S.sit + (L ? L.dz * S.lie : 0);
    } else S.sit = 0;
  }
  setQ(i, q) {
    q.toArray(this.G.uQ.value, i * 4);
  }
  /** Arm angles in degrees: shoulder forward, elbow, out to the side, turned in, wrist, fingers. n: 0 = jacket arm, 1 = shirt arm. */
  arm(n, sh, el, out, inn, wr, fi) {
    const s = n ? 1 : -1, i = n * 4, a = tq().setFromAxisAngle(ZAX, rad(out) * s).multiply(tq().setFromAxisAngle(XAX, -rad(sh))).multiply(tq().setFromAxisAngle(YAX, -rad(inn) * s));
    this.setQ(i, a);
    this.setQ(i + 1, tq().setFromAxisAngle(XAX, -rad(el)));
    this.setQ(i + 2, tq().setFromAxisAngle(XAX, rad(wr)));
    this.setQ(i + 3, tq().setFromAxisAngle(this.body.TIP[n], rad(fi)));
  }
  /** Two bones reach for the ankle at A (in the figure's space); the knee lies in front of the line between hip and ankle. */
  leg(n, A, aim, go, curl, up, dt) {
    const R = this.legRest[n], s = n ? 1 : -1, i = (n + 2) * 4, D = tc(A).applyMatrix4(this.pelvisInv).sub(R.H);
    if (D.length() > R.reach) D.setLength(R.reach);
    const dist = D.length(), dir = tc(D).normalize(), pole = tv(0.05 * s, 0, 1).applyQuaternion(tq().copy(this.hipQ).invert()).multiplyScalar(go).addScaledVector(R.pole, 1 - go);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const f = (R.l1 - R.l2 + dist * dist) / (2 * dist), T1 = tc(dir).multiplyScalar(f).addScaledVector(pole, Math.sqrt(Math.max(0, R.l1 - f * f))), T2 = tc(D).sub(T1), hinge = tc(pole).cross(dir).negate();
    const hip = basis(hinge, T1, tq()).multiply(R.q1), knee = tq().copy(hip).invert().multiply(basis(hinge, T2, tq())).multiply(R.q2), ankle = tq().copy(this.hipQ).multiply(hip).multiply(knee).invert().multiply(aim);
    this.setQ(i, hip);
    this.setQ(i + 1, knee);
    this.setQ(i + 2, ankle);
    this.setQ(i + 3, tq().setFromAxisAngle(this.body.TIP[n + 2], curl));
    const was = this.was, shin = Math.atan2(T2.z, -T2.y), sw = dt > 0 ? (shin - was.shin[n]) / dt : 0, vy = dt > 0 ? (up - was.y[n]) / dt : 0;
    was.shin[n] = shin;
    was.y[n] = up;
    this.hemF[n] += (clamp(-sw * 0.035, -0.2, 0.2) * go - this.hemF[n]) * (1 - Math.exp(-11 * dt));
    this.laceF[n] += (clamp(-vy * 0.03, -0.16, 0.2) * go - this.laceF[n]) * (1 - Math.exp(-13 * dt));
  }
  foot(n, x, z, yaw, up) {
    const c = Math.cos(this.man.rotation.y), k = Math.sin(this.man.rotation.y);
    this.groundU.uFoot.value[n].set(x * c + z * k, z * c - x * k, this.man.rotation.y + yaw, Math.max(0, up));
  }
  /** Two steps make a cycle. While a foot carries him it is nailed to the ground, so he never skates; hip and knee are solved from the foot. */
  stride(dt, pulse) {
    const S = this.state, { pose, legs, pelvis, pelvisInv, hipQ } = this, go = S.go, sit = S.sit, body = this.groundU.uBody.value;
    pose.lean = pose.twist = pose.roll = pose.nod = pose.bob = pose.level = pose.gaze = 0;
    pose.shift.set(0, 0, 0);
    body.set(0, 0, 5.2, 0);
    if (sit > 0) {
      this.sitPose(dt, sit, pulse);
      return;
    }
    if (this.ride) {
      this.ridePose(dt, this.ride);
      return;
    }
    if (S.swim > 0.02) {
      this.swimPose(dt);
      return;
    }
    const cup = this.sipping(), air = S.air, pat = this.carrying ? 0 : S.pat, bend = S.bend + pat * 1.9, held = Math.max(go, air, Math.min(1, bend * 8), cup.hands);
    const r = S.run, beat = Math.max(S.v, S.step), T = TC(beat), d = DUTY(beat), a = S.v * T * d / 2, turn = this.man.rotation.y;
    const before = S.ph * 2 % 1;
    S.ph = (S.ph + dt / T * (beat > 0.05 ? 1 - air * 0.85 : 0)) % 1;
    if (go > 0.5 && air < 0.3 && S.v > 4 && S.ph * 2 % 1 < before) this.onStep?.(r > 0.5);
    if (held < 1e-3) {
      const Q = this.G.uQ.value;
      Q.fill(0);
      for (let i = 3; i < 64; i += 4) Q[i] = 1;
      legs.matrix.identity();
      for (let n = 0; n < 2; n++) {
        const s = n ? 1 : -1;
        this.foot(n, FEET.x * s, FEET.z, FEET.turn * s, 0);
      }
      if (pulse > 0) this.arm(1, 58 * pulse, 34 * pulse, 6 * pulse, 10 * pulse, 8 * pulse, 0);
      return;
    }
    const wave = (p, o = 0) => Math.cos((p - o) * TAU2), p1 = S.ph, st = p1 * 2 % 1, size = clamp(beat * T * d / 8.2, 0.25, 1.1);
    pose.bob = go * mix(-0.21 - 0.18 * size * wave(st, 0.1), -0.42 - 0.42 * wave(st, 0.32), r) * (1 - air) - bend * 2.7;
    pose.shift.set(go * mix(0.26, 0.12, r) * Math.sin(p1 * TAU2), pose.bob, go * mix(0.05, 0.25, r));
    const hipYaw = -go * rad(mix(6, 10, r)) * size * wave(p1), hipRoll = go * rad(mix(3, 4.5, r)) * size * Math.sin(p1 * TAU2), hipLean = go * rad(mix(1, 7, r));
    pose.lean = go * (rad(mix(2.5, 12, r)) + rad(mix(0.8, 1.8, r)) * wave(st, 0.3)) + bend * 0.34 + cup.reach * 0.42 + cup.lift * 0.04 + air * 0.1 * clamp(S.vy / HOP, -1, 1);
    pose.twist = go * rad(mix(5.5, 12, r)) * size * wave(p1, 0.02);
    pose.roll = -hipRoll * 0.7;
    pose.nod = go * rad(mix(1.1, 2.2, r)) * wave(st, 0.42) + 0.14 * cup.suck;
    pelvis.makeTranslation(HUB.x + pose.shift.x, HUB.y + pose.shift.y, HUB.z + pose.shift.z).multiply(tm().makeRotationFromEuler(tmpE.set(hipLean, hipYaw, hipRoll))).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z));
    legs.matrix.copy(pelvis);
    pelvisInv.copy(pelvis).invert();
    hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, R = this.legRest[n], p = s > 0 ? p1 : (p1 + 0.5) % 1, yaw = -FEET.turn * s * 0.72 * go, x = mix(FEET.x, mix(1.06, 1, r), go) * s, at = this.f3a;
      if (p < d) this.plant(n, p / d, yaw, a, r, size, at);
      else {
        const q = (p - d) / (1 - d), e = 0.01, w = 0.42, k = (1 - d) / d / e, g0 = this.f3b, g1 = this.f3c, h0 = this.f3d, h1 = this.f3e, f0 = this.f3f, f1 = this.f3g, j0 = this.f3h, j1 = this.f3i;
        this.plant(n, 1, yaw, a, r, size, g0);
        this.plant(n, 1 - e, yaw, a, r, size, g1);
        this.plant(n, 0, yaw, a, r, size, h0);
        this.plant(n, e, yaw, a, r, size, h1);
        this.swing(n, 0, r, size, f0);
        this.swing(n, e, r, size, f1);
        this.swing(n, 1, r, size, j0);
        this.swing(n, 1 - e, r, size, j1);
        this.swing(n, q, r, size, at);
        const x0 = Math.min(1, q / w), x1 = Math.min(1, (1 - q) / w), o0 = 1 - x0 * x0 * (3 - 2 * x0), o1 = 1 - x1 * x1 * (3 - 2 * x1), t0 = x0 * (1 - x0) * (1 - x0) * w, t1 = x1 * (1 - x1) * (1 - x1) * w;
        for (let i = 0; i < 3; i++) at[i] += o0 * (g0[i] - f0[i]) + t0 * ((g0[i] - g1[i]) * k - (f1[i] - f0[i]) / e) + o1 * (h0[i] - j0[i]) - t1 * ((h1[i] - h0[i]) * k - (j0[i] - j1[i]) / e);
        at[0] += 0.16 * Math.pow(Math.sin(q * Math.PI), 2) * (1 - r);
      }
      const pitch = at[2] * go, aim = tq().setFromAxisAngle(YAX, yaw).multiply(tq().setFromAxisAngle(this.body.TIP[n + 2], pitch)), offX = R.A.x - FEET.x * s;
      const A = tv(x + offX * Math.cos(yaw), mix(R.A.y, at[0], go), mix(R.A.z, at[1], go));
      if (air > 0) {
        const w = S.vy / HOP, tuck = clamp(1 - w * w * 0.9, 0, 1), far = Math.min(1, S.v / 26), lead = n ? 1 : -1;
        A.lerp(tv(R.A.x + 0.12 * s, R.A.y + (n ? 3.3 : 2.5) * tuck + 0.35, R.A.z + (lead * 2.1 * far - 0.5 * (1 - far)) * tuck), air);
        aim.slerp(tq().setFromAxisAngle(this.body.TIP[n + 2], rad(mix(10, 30, clamp(w + 0.55, 0, 1)) + (n ? 0 : 16) * tuck * far)), air);
      }
      const sole = tc(A).sub(tc(R.A).sub(tv(FEET.x * s, FLOOR, FEET.z)).applyQuaternion(aim)), mid = tv(0, 0, 0.6).applyAxisAngle(YAX, FEET.turn * s).applyQuaternion(aim), up = sole.y - FLOOR;
      this.foot(n, x, sole.z + mid.z - 0.6, FEET.turn * s + yaw, up + mid.y + (S.y - S.ground) / SCALE);
      this.leg(n, A, aim, held, -clamp(pitch, 0, rad(38)) * mix(1, 0.3, smooth(d, d + 0.12, p) * (1 - smooth(0.96, 1, p))), up, dt);
    }
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, p = s > 0 ? p1 : (p1 + 0.5) % 1, fwd = -wave(p, 0.03), late = -wave(p, 0.1), jac = s < 0 ? 0.88 : 1, reachUp = n ? pulse : 0;
      const fly = air * (n ? 1 : 0.55), w = clamp(S.vy / HOP, -1, 1);
      this.arm(n, mix(mix(-1 + 20 * fwd * size, -11 + 37 * fwd, r) * go * jac, 26 + 30 * w, fly) - bend * 26 + 50 * reachUp + (n ? pat * (112 + 8 * Math.sin(S.t * 6.5)) : 0), mix(mix(8 + 10 * size * Math.max(-0.4, late), 90 + 8 * late, r) * go, 46, fly) + bend * 20 + 24 * reachUp - (n ? pat * 34 : 0), mix(mix(1.5, 7, r) * go, 30 - 10 * w, fly), mix(5, 16, r) * (0.5 + 0.5 * fwd) * go, mix(7 * (late - fwd) * 2, -9 + 4 * late, r) * go, mix(10, 100, r) * go);
    }
    void turn;
  }
  /** Astride the motorbike: hips over the saddle, feet on the pegs. On the way there the feet, hips and hands follow mountPose. */
  ridePose(dt, r) {
    if (r.car) {
      this.drivePose(dt, r.car);
      return;
    }
    const { pose, pelvis, pelvisInv, hipQ, legs } = this, S = this.state, F = r.bike ?? SUPER, M = r.mount ?? riding(F), k = r.mount ? r.k : 1, buzz = this.calm ? 0 : Math.sin(S.t * 41) * 0.018 * k, drop = F.saddle.y / SCALE + FLOOR + 1.35 + 9.55, c = Math.cos(M.yaw), q = Math.sin(M.yaw);
    pose.shift.set(0, drop * M.hip + buzz, 0);
    pose.bob = 0;
    pose.lean = M.lean + (0.03 + 0.15 * F.lean) * Math.min(1, r.speed / 9) * k;
    pose.nod = -0.04 * k;
    pose.twist = -r.steer * 0.18 * k;
    pose.roll = M.roll * 0.55;
    const over2 = -r.roll * Math.min(1, r.speed / 9) * k, off = F.hang ?? 0;
    pose.shift.x = Math.sin(over2) * off * 0.16 / SCALE;
    pose.roll -= over2 * off * 0.3;
    pose.level = over2 * 0.42;
    pose.gaze = over2 * 0.38;
    pelvis.makeTranslation(HUB.x + pose.shift.x * 0.8, HUB.y + pose.shift.y, HUB.z).multiply(tm().makeRotationFromEuler(tmpE.set(0.16 * k + M.lean * 0.22 * (1 - k), 0, M.roll))).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z));
    legs.matrix.copy(pelvis);
    pelvisInv.copy(pelvis).invert();
    hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, R = this.legRest[n], [fx, fy, fz, tip] = M.feet[n], dx = (fx - M.x) / SCALE, dz = (fz - M.z) / SCALE, x = dx * c - dz * q, z = dx * q + dz * c, aim = tq().setFromAxisAngle(YAX, -FEET.turn * s * 0.7 * M.hip).multiply(tq().setFromAxisAngle(this.body.TIP[n + 2], tip));
      this.leg(n, tv(x + (R.A.x - FEET.x * s) * (1 - k), R.A.y + fy / SCALE + Math.sin(tip) * 0.9, z + (R.A.z - FEET.z) * (1 - k)), aim, 1, -tip * 0.4, 0, dt);
      this.foot(n, x, z, FEET.turn * s, fy / SCALE);
    }
    const free = 1 - M.hands;
    this.arm(0, 6 * free, 14 * free, 3 * free, 0, 0, 10 * free);
    this.arm(1, 6 * free, 14 * free, 3 * free, 0, 0, 10 * free);
    this.groundU.uBody.value.set(0, 0, mix(5.2, 8.5, k), 0);
  }
  /** At the wheel of a car: leaning back in the seat, legs towards the pedals. The right foot works them. */
  drivePose(dt, C) {
    const { pose, pelvis, pelvisInv, hipQ, legs } = this, back = C.back, drop = C.y / SCALE + FLOOR + 1.35 + 9.55, buzz = this.calm ? 0 : Math.sin(this.state.t * 37) * 0.01;
    pose.shift.set(0, drop + buzz, 0);
    pose.bob = 0;
    pose.lean = -back;
    pose.nod = back * 0.55;
    pose.twist = -C.turn * 0.05;
    pose.roll = 0;
    pose.sink = 0.75;
    pelvis.makeTranslation(HUB.x, HUB.y + pose.shift.y, HUB.z).multiply(tm().makeRotationX(-back * 0.8)).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z));
    legs.matrix.copy(pelvis);
    pelvisInv.copy(pelvis).invert();
    hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, R = this.legRest[n], far = C.legs ?? 0.8, y = Math.max(0.12, C.y - 0.2 - (0.8 - far) * 0.55) / SCALE + FLOOR + (R.A.y - FLOOR), z = (far + (n || C.wheel === false ? 0 : -0.05)) / SCALE;
      this.leg(n, tv(s * 1.75, y, z), tq().setFromAxisAngle(this.body.TIP[n + 2], -rad(38) * clamp((far - 0.35) / 0.45, 0, 1)), 1, 0, 0, dt);
      this.foot(n, s * 1.75, z, FEET.turn * s, 40);
    }
    this.arm(0, 0, 0, 0, 0, 0, 0);
    this.arm(1, 0, 0, 0, 0, 0, 0);
    this.groundU.uBody.value.set(0, 0, 5.2, 0);
  }
  /** Both hands round the rim of the steering wheel, at a quarter to three: backs outwards, thumbs up, fingers closed on the far side. In a tight turn they stop at the top and let it slide through. */
  holdWheel(C) {
    if (C.wheel === false) {
      this.onLap(C.y + 0.135, 0.33, 1);
      return;
    }
    const a = clamp(C.turn, -0.62, 0.62), R = C.r ?? 0.165, c = Math.cos(0.38), q = Math.sin(0.38), b = INWARD;
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, x = Math.cos(a) * s, up = -Math.sin(a) * s, out = tv(x, up * c, up * q), on = tv(0, -q, c), d = tc(on).multiplyScalar(Math.cos(b)).addScaledVector(out, -Math.sin(b)), o = tc(out).multiplyScalar(Math.cos(b)).addScaledVector(on, Math.sin(b));
      this.hold(n, tv(x * R / SCALE, (C.y + C.hy + up * c * R) / SCALE + FLOOR, (C.hz + up * q * R) / SCALE), d, o, (C.thick ?? 0.0165) / SCALE, 1, tv(s * 0.62, -0.76, -0.2));
    }
  }
  /** Hands on his thighs, this high and this far in front of his hips. */
  onLap(y, z, k) {
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1;
      this.grab(n, tv(s * 1.72, y / SCALE + FLOOR, z / SCALE), k, tv(s * 0.8, -0.35, -0.48), -6, 26, { d: tv(-s * 0.22, -0.18, 0.95).normalize(), o: tv(s * 0.3, 0.93, 0.2) });
    }
  }
  /** Bends an arm until its wrist is at `D` (in the figure's space), `k` of the way from where it was; the elbow points along `pole`. Runs once the chest has settled, because the arms hang from it. */
  grab(n, D, k, pole, wrist, fist, palm) {
    const Q = this.G.uQ.value, R = this.armRest[n];
    D.applyMatrix4(tm().copy(this.chest.matrix).invert()).sub(R.S);
    this.short[n] = Math.max(0, D.length() - R.reach * 0.985) * k;
    if (D.length() > R.reach) D.setLength(R.reach);
    const dist = Math.max(1.4, D.length()), dir = tc(D).normalize();
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const f = (R.l1 - R.l2 + dist * dist) / (2 * dist), T1 = tc(dir).multiplyScalar(f).addScaledVector(pole, Math.sqrt(Math.max(0, R.l1 - f * f))), T2 = tc(dir).multiplyScalar(dist).sub(T1), hinge = tv().crossVectors(T2, T1).normalize();
    const up = basis(hinge, T1, tq()).multiply(R.q1), fore = tq().copy(up).invert().multiply(basis(hinge, T2, tq())).multiply(R.q2), i = n * 4, put = (j, q) => this.setQ(i + j, tq().fromArray(Q, (i + j) * 4).slerp(q, k));
    put(0, up);
    put(1, fore);
    if (palm) {
      const P2 = this.body.PALM[n];
      put(2, tcq(up).multiply(fore).invert().multiply(tq().setFromRotationMatrix(this.chest.matrix).invert()).multiply(handOf(palm.d, palm.o)).multiply(handOf(P2.d, P2.o).invert()));
    } else put(2, tq().setFromAxisAngle(XAX, rad(wrist)));
    put(3, tq().setFromAxisAngle(this.body.TIP[n], rad(fist)));
  }
  /** A hand closed round a bar of radius `r` whose middle is at `C`: fingers along `d`, back towards `o`. The wrist goes where the bar lies in the palm. */
  hold(n, C, d, o, r, k, pole) {
    const P2 = this.body.PALM[n], m = barIn(r), W = this.armRest[n].W, away = tc(P2.at).addScaledVector(P2.f, m.x).addScaledVector(P2.d, m.y).addScaledVector(P2.o, m.z).sub(W).applyQuaternion(handOf(d, o).multiply(handOf(P2.d, P2.o).invert()));
    this.grab(n, C.sub(away), k, pole, 0, 0, { d, o });
    this.grasp.take(n, r, k);
  }
  /** Holds on to the bars or the wheel. Where an arm is too short, he leans and turns his shoulders until both hands are there. */
  reachOut(r) {
    const { chest, head, short } = this;
    short[0] = short[1] = 0;
    this.holdBars(r);
    for (let i = 0, lean = 0, twist = 0; i < 6 && short[0] + short[1] > 0.01; i++) {
      const a = Math.min(0.5 - lean, (short[0] + short[1]) / 11), b = clamp(twist + (short[0] - short[1]) / 4.2, -0.7, 0.7) - twist;
      lean += a;
      twist += b;
      chest.rotation.x += a;
      chest.rotation.y += b;
      head.rotation.x -= a * 0.82;
      head.rotation.y -= b * 0.9;
      chest.updateMatrix();
      head.updateMatrix();
      this.holdBars(r);
    }
  }
  /** Both hands reach for the grips, wherever the bars are turned and wherever he stands. */
  holdBars(r) {
    if (r.car) {
      this.holdWheel(r.car);
      return;
    }
    const F = r.bike ?? SUPER, M = r.mount ?? riding(F), rear = r.pillion ?? 0;
    if (rear > 0) this.onLap(F.saddle.y + 0.17, 0.28, rear * M.hip);
    if (M.hands * (1 - rear) <= 0) return;
    const c = Math.cos(M.yaw), q = Math.sin(M.yaw);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, g = gripAt(s, r.steer, tv(), F), dx = g.x - M.x, dz = g.z - M.z, C = tv((dx * c - dz * q) / SCALE, g.y / SCALE + FLOOR, (dx * q + dz * c) / SCALE), w = gripAxis(s, r.steer, tv(), F), f = tv(-(w.x * c - w.z * q), -w.y, -(w.x * q + w.z * c));
      const d = tc(C).sub(tc(this.armRest[n].S).applyMatrix4(this.chest.matrix)).normalize();
      d.y *= 0.55;
      d.addScaledVector(f, -d.dot(f)).normalize();
      const o = n ? tv().crossVectors(f, d) : tv().crossVectors(d, f);
      this.hold(n, C, d, o, GRIP_R / SCALE, M.hands * (1 - rear), tv(s * 0.75, -0.62, -0.42));
    }
  }
  /** How far he bends towards the counter, lifts the coconut and tips his head to the straw. */
  sipping() {
    const t = this.state.sip;
    return t < 0 ? { reach: 0, lift: 0, suck: 0, hands: 0 } : { hands: smooth(0.05, 0.5, t) * (1 - smooth(4.15, 4.6, t)), reach: smooth(0.05, 0.5, t) * (1 - smooth(0.62, 1.15, t)) + smooth(3.35, 3.85, t) * (1 - smooth(4.1, 4.5, t)), lift: smooth(0.58, 1.35, t) * (1 - smooth(3.05, 3.85, t)), suck: smooth(1.25, 1.6, t) * (1 - smooth(2.8, 3.1, t)) };
  }
  /** Both forearms under the cat: one below its chest, the other round its back legs. The hand nearer to its head strokes now and then. */
  cradle(k) {
    const S = this.state, C = this.chest.matrix, pet = S.pat, up = this.blind ? HIGH.y : 0, out = this.blind ? HIGH.z : 0, turn = (v2) => v2.transformDirection(C);
    this.grab(0, tv(-1.25, 3.05 + up, 4.15 + out).applyMatrix4(C), k, tv(-0.85, -0.62, -0.25), 0, 26, { d: turn(tv(0.96, 0.1, -0.1)), o: turn(tv(-0.1, -0.62, 0.78)) });
    this.grab(1, tv(mix(1.55, 2, pet), mix(3.3, 6.5 + 0.25 * Math.sin(S.t * 5), pet) + up, mix(4.25, 3.9 + 0.5 * Math.sin(S.t * 5), pet) + out).applyMatrix4(C), k, tv(0.85, -0.55, -0.25), 0, mix(26, 10, pet), { d: turn(tv(-0.93, mix(0.16, -0.25, pet), mix(-0.12, -0.3, pet))), o: turn(tv(0.1, mix(-0.55, 0.95, pet), mix(0.82, 0.25, pet))) });
  }
  /** Two hands round a coconut: off the counter, up to his mouth, and back. */
  holdCup() {
    const S = this.state, { lift, suck, hands } = this.sipping(), g = this.cup.group, head = tv(0.02, 0.1, 2.05).applyMatrix4(tm().copy(this.chest.matrix).multiply(this.head.matrix)), low = tv(0, this.bar.y / SCALE + FLOOR, this.bar.z / SCALE), tilt = -0.16 * suck, gulp = suck * 0.05 * Math.sin(S.t * 9);
    const at = tv(head.x - STRAW.x / SCALE, head.y - STRAW.y / SCALE + gulp, head.z - STRAW.z / SCALE + 0.1), mid = tc(low).lerp(at, lift);
    mid.z += Math.sin(Math.PI * lift) * 0.9;
    g.position.copy(mid);
    g.rotation.set(tilt, 0, 0);
    g.visible = S.sip > 0.42 && S.sip < 4.2;
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1;
      this.grab(n, tv(mid.x + s * 1.72, mid.y + mix(1.05, 0.28, lift), mid.z + mix(-1.35, -0.55, lift)), hands, tv(s * 0.55, -0.8, -0.3), mix(-6, 14, lift), 34);
    }
  }
  /** In the sea: treading water upright, or front crawl as soon as he goes anywhere, harder when he hurries. Caught by a shark he kicks and waves, and then hangs still. */
  swimPose(dt) {
    const S = this.state, { pose, pelvis, pelvisInv, hipQ, legs } = this, w = S.swim, f = S.flat, cr = S.crawl, u = S.sw, held = Math.max(w, 1e-3), wild = S.lost ? this.held ? 1 - smooth(2, 2.7, S.lost) : 0.45 * smooth(0.1, 0.5, S.lost) : 0, limp = this.held ? 1 - wild : 0, roll = f * mix(0.4, 0.52, cr) * Math.cos((u + 0.5 - 0.8) * TAU2);
    pose.lean = w * (-0.16 * f + 0.1 * (1 - f)) - 0.3 * limp;
    pose.nod = -w * f * mix(0.72, 0.56, cr) - 0.35 * limp + (S.lost && !this.held ? 0.35 * smooth(0.2, 0.6, S.lost) : 0);
    pose.twist = w * roll;
    pelvis.makeTranslation(HUB.x, HUB.y, HUB.z).multiply(tm().makeRotationY(w * roll * 0.55)).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z));
    legs.matrix.copy(pelvis);
    pelvisInv.copy(pelvis).invert();
    hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, R = this.legRest[n], a = (u + n * 0.5) % 1 * TAU2, beat = Math.sin(u * TAU2 * 3 + n * Math.PI), late = Math.sin(u * TAU2 * 3 + n * Math.PI - 0.9);
      const A = tc(R.A).lerp(tv(s * (1.9 + 0.75 * Math.cos(a)), -17.2 + 1 * Math.sin(a), 0.9 + 1.5 * Math.cos(a)).lerp(tv(s * 0.82, -19.05 + 0.25 * beat, -0.45 + mix(1.15, 1.5, cr) * beat), f), w);
      if (this.held) A.lerp(tv(s * 1.5, -18.1, 1 - 1.6 * limp), 1);
      A.x += wild * 0.9 * Math.sin(S.t * 13 + n * 2);
      A.z += wild * 2.6 * Math.sin(S.t * 14 + n * 3);
      this.leg(n, A, tq().setFromAxisAngle(this.body.TIP[n + 2], rad(w * mix(24, 58 + 12 * late, f))), held, 0, 0, dt);
      this.foot(n, FEET.x * s, FEET.z, FEET.turn * s, 40);
      const scull = Math.sin(u * TAU2 * 2), sh = 40 + 9 * Math.cos(u * TAU2 * 2), up = 105 + 45 * Math.sin(S.t * 15 + n * 2.4), aside = 50 + 25 * Math.sin(S.t * 12 + n);
      this.arm(n, w * mix(mix(sh, up, wild), 150, limp), w * mix(mix(42 - 12 * scull, 35, wild), 16, limp), w * mix(mix(44 + 17 * scull, aside, wild), 34, limp), w * 8 * (1 - f), w * -6, w * mix(16, 4, f));
    }
  }
  /** The crawl's two hands follow their path round the shoulder, half a stroke apart; the elbow stays high. Runs once the chest has settled. */
  crawlArms() {
    const S = this.state, k = S.swim * S.flat;
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, p = (S.sw + n * 0.5) % 1, R = this.armRest[n], over2 = smooth(0.62, 0.74, p) * (1 - smooth(0.9, 1, p)), D = tv(R.S.x + s * CRAWL.x(p) * R.reach, R.S.y + CRAWL.y(p) * R.reach, R.S.z + CRAWL.z(p) * R.reach).applyMatrix4(this.chest.matrix);
      this.grab(n, D, k, tv(s * mix(0.9, 0.25, over2), mix(0.25, 0.1, over2), mix(-0.25, -1, over2)), mix(-4, 14, over2), 6);
    }
  }
  /** On a seat: his hands on his thighs. By the fire: both forearms on his knees, hands loosely together. In the hammock: one hand behind his head. */
  loll() {
    const S = this.state, H = this.seat?.hunch ?? 0, k = smooth(0.45, 1, S.sit) * (1 - smooth(0, 0.3, S.lieT)), up = Math.max(0, -14.1 - (HUB.y - 0.25 + this.pose.shift.y)) * 0.62;
    if (k > 0) for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1;
      this.grab(n, tv(s * mix(1.45, 0.92, H), HUB.y + this.pose.shift.y + mix((n ? 1.08 : 1.35) + up, 1.55, H) + (n ? 0.22 * H + 5 * Math.sin(Math.PI * S.pulse) * (S.pulse > 0 ? 1 : 0) : 0), mix(2.35, 4.55, H) + (n ? 0.25 * H : 0)), k, tv(s * mix(0.55, 0.85, H), mix(-0.45, -0.55, H), mix(-0.8, -0.35, H)), mix(8, 14, H), mix(14, 30, H));
    }
    const L = smooth(0.55, 1, S.lieT) * (this.seat?.lie ? 1 : 0);
    if (L > 0) this.grab(1, tv(1.45, 1.75, -0.75).applyEuler(tmpE.set(0.3, 0, 0.08)).add(this.head.position).applyMatrix4(this.chest.matrix), L, tv(1, 0.3, 0.25), 10, 12);
  }
  /** Where the ankle is and how the shoe is tipped while the foot carries him: it rolls from the heel over the ball. */
  plant(n, u, yaw, a, r, size, out) {
    const s = n ? 1 : -1, R = this.legRest[n], big = Math.min(1, size * 1.1), tip = rad(mix(GAIT.walk.on(u) * big, GAIT.run.on(u), r));
    const base = tv(FEET.x * s, FLOOR, FEET.z), about = tip > 0 ? tc(R.B) : tv(0, 0, -1.15).applyAxisAngle(YAX, FEET.turn * s).add(base), q = tc(R.A).sub(about).applyAxisAngle(this.body.TIP[n + 2], tip).add(about).sub(base).applyAxisAngle(YAX, yaw);
    out[0] = q.y + FLOOR;
    out[1] = q.z + (1 - 2 * u) * a + mix(-0.5, -1.05, r);
    out[2] = tip;
  }
  /** In the air thigh and knee swing through their own angles. */
  swing(n, q, r, size, out) {
    const R = this.legRest[n], W = GAIT.walk, N2 = GAIT.run, th = rad(mix(W.th(q) * size, N2.th(q), r)), kn = rad(mix(W.kn(q) * size, N2.kn(q), r));
    out[0] = R.H.y + mix(-0.21, -0.42, r) - R.a * Math.cos(th) - R.b * Math.cos(th - kn);
    out[1] = R.H.z + mix(0.05, 0.25, r) + R.a * Math.sin(th) + R.b * Math.sin(th - kn);
    out[2] = kn - th + rad(mix(W.toe(q), N2.toe(q), r));
  }
  /** k runs from standing (0) to seated (1). The feet stay planted; the hips go back and down on to the seat. Then, if it is something to lie on, his legs come up and he leans right back. */
  sitPose(dt, k, pulse) {
    const S = this.state, seat = this.seat, { pose, pelvis, pelvisInv, hipQ, legs } = this, L = S.lie, H = seat.hunch ?? 0, back = mix((seat.recline ?? 0.1) - 0.34 * H, 1.22, L), dip = Math.sin(Math.PI * k), cup = this.sipping();
    const drop = seat.height / SCALE + FLOOR + 1.35 + 9.55 + ((seat.lie?.dy ?? 0) / SCALE - 0.45) * L, breathe = this.calm ? 0 : Math.sin(S.t * 1.5) * 0.012 * k;
    pose.shift.set(0, drop * k + breathe, -0.35 * k);
    pose.bob = 0;
    pose.lean = dip * 0.5 - back * k + 0.5 * cup.reach + 0.05 * cup.lift;
    pose.nod = mix(back * 0.5 * (1 - H) + 0.05 * H, -0.82 * back + 0.3, L) * k;
    pose.sink = 0.85 * k * (1 - L) + 0.16 * cup.suck;
    pelvis.makeTranslation(HUB.x, HUB.y + pose.shift.y, HUB.z + pose.shift.z).multiply(tm().makeRotationX(dip * 0.3 - back * mix(mix(0.9, 0.55, H), 1.1, L) * k)).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z));
    legs.matrix.copy(pelvis);
    pelvisInv.copy(pelvis).invert();
    hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, R = this.legRest[n], z2 = SEAT_REACH / SCALE * k, up = smooth(n ? 0 : 0.12, n ? 0.8 : 1, S.lieT), A = tv(R.A.x + s * 0.3 * H * k, R.A.y, R.A.z + z2 + (n ? 0.7 : -0.5) * H * k);
      if (up > 0) {
        A.lerp(tv(s * 0.95 + (n ? -0.9 : 0), HUB.y + pose.shift.y + 3.5 + (n ? 0.95 : 0), 8.6), up);
        A.y += Math.sin(Math.PI * up) * 1.6;
      }
      this.leg(n, A, tq().setFromAxisAngle(this.body.TIP[n + 2], -rad(74) * up), k, 0, 0, dt);
      this.foot(n, FEET.x * s + s * 0.3 * H * k, FEET.z + z2 + (n ? 0.7 : -0.5) * H * k, FEET.turn * s, 14 * up);
    }
    const e = smooth(0.15, 1, k), sway = this.calm ? 0 : Math.sin(S.t * 0.7) * 0.8, ease = Math.min(16, back * 34) * (1 - L);
    this.arm(0, mix(8 - ease, -6, L) * e + dip * 16, mix(33, 66, L) * e, mix(3, 12, L) * e, mix(14, 52, L) * e, 16 * e, 22 * e);
    this.arm(1, mix(7 - ease, -9, L) * e + dip * 16 + sway + 40 * pulse, mix(34, 60, L) * e, mix(3, 12, L) * e, mix(16, 50, L) * e, 16 * e, 22 * e);
    const c = Math.cos(this.man.rotation.y), q = Math.sin(this.man.rotation.y), z = 2.2 * k;
    this.groundU.uBody.value.set(z * q, z * c, 5.6, 0);
  }
};
function trail(s, move, dt) {
  const n = Math.ceil(dt / 4e-3), h = dt / n, rate = move / dt, k = s.k, q = k * 1.35, f = 1 / (1 + k * h), g = 1 / (1 + q * h);
  for (let i = 0; i < n; i++) {
    s.v = (s.v - k * k * h * (s.a - rate * h)) * f * f;
    s.a += (s.v - rate) * h;
    const lag = s.b - s.a;
    s.w = (s.w - q * q * h * (lag - s.v * h)) * g * g;
    s.b += (s.w - rate) * h;
  }
}

// src/reference/movesModel.ts
var Character = class _Character {
  constructor(avatar) {
    this.avatar = avatar;
    this.group = avatar.root;
  }
  avatar;
  group;
  view = { camera: null, azimuth: 0, elevation: 0, width: 1, height: 1, dpr: 1 };
  bike = null;
  at = new THREE10.Vector3();
  size = new THREE10.Vector2();
  static async create(onProgress) {
    return new _Character(await GhibliAvatar.create(onProgress));
  }
  /** Which way and how fast, from -1 to 1. Zero stops him. In deep water the same call swims front crawl, harder when `run` is on. */
  move(x, z, run2 = false) {
    this.avatar.setMoveInput(x, z, run2);
  }
  jump() {
    this.avatar.jump();
  }
  /** The height of the sea, and the height of the ground under a point. Out of his depth he swims by himself, and comes out dripping. */
  water(level, ground = () => 0) {
    this.avatar.sea = level;
    this.avatar.terrain = ground;
    this.avatar.ground = ground;
  }
  /** Soaks him without a swim: 0 dry, 1 dripping. It dries by itself in about a minute. */
  wet(k) {
    this.avatar.state.wet = k;
    this.avatar.state.wetTop = k ? 9 : -99;
  }
  /** Sits down on something `height` metres high whose front edge faces `yaw`. `hunch` 1: no back to it, so he leans his arms on his knees. */
  sit(x, z, height, yaw = 0, recline = 0.06, hunch = 0) {
    this.avatar.sit({ x, z, height, yaw, recline, hunch });
  }
  /** Sits down sideways on a hammock or a bed, then lies back with his feet towards `feet`. `dx, dz`: how far he shuffles over to the middle of it. */
  lie(x, z, height, yaw, feet, dx = 0, dz = 0) {
    this.avatar.sit({ x, z, height, yaw, recline: 0.04, lie: { yaw: feet, dx, dz } });
  }
  stand() {
    if (this.bike) this.bike.way = -1;
    else this.avatar.standUp();
  }
  /** Takes a coconut off a counter this high and this far in front of him, drinks it and puts it back. */
  drink(height = 0.98, reach = 0.5) {
    this.avatar.drink(height, reach);
  }
  /** Gets on a motorbike that faces +z in its own frame: hands on the bars, a leg over the saddle, feet on the pegs. */
  mount(bike) {
    const p = this.group.position, l = bike.worldToLocal(this.at.copy(p));
    this.bike = { at: bike, from: { x: l.x, z: l.z, yaw: this.avatar.facing - bike.rotation.y }, k: 0, way: 1 };
  }
  /** A shark is after him: he panics in the water. `false` brings him back. */
  drown(on) {
    this.avatar.drown(on);
  }
  /** Hangs him in its jaws: hand over what `SharkModel.attack` returns, every frame. */
  hold(h) {
    this.avatar.held = h;
  }
  /** Once a frame. `steer`, `lean` and `speed` matter on the bike. */
  update(dt, camera, renderer, ride = {}) {
    const a = this.avatar, b = this.bike, v2 = this.view;
    if (b) {
      b.k = Math.max(0, Math.min(1, b.k + dt * (b.way > 0 ? 1 / 1.75 : -1 / 1.35)));
      const yaw = b.at.rotation.y, s = Math.sin(yaw), c = Math.cos(yaw), M = mountPose(b.k, b.from), P2 = b.at.position, r = { x: P2.x + c * M.x + s * M.z, z: P2.z - s * M.x + c * M.z, y: P2.y, yaw: yaw + M.yaw, roll: ride.lean ?? 0, steer: ride.steer ?? 0, speed: ride.speed ?? 0, k: Math.max(0, Math.min(1, (b.k - 0.45) / 0.55)), mount: M };
      if (b.k >= 1) {
        r.mount = void 0;
        r.x = P2.x + s * SADDLE.z;
        r.z = P2.z + c * SADDLE.z;
        r.yaw = yaw;
      }
      a.setRide(r);
      if (b.k <= 0 && b.way < 0) {
        this.bike = null;
        a.place(r.x, r.z, r.yaw);
      }
    }
    const p = camera.position, q = this.group.position;
    v2.camera = camera;
    v2.azimuth = Math.atan2(p.x - q.x, p.z - q.z);
    v2.elevation = Math.atan2(p.y - q.y - 1, Math.hypot(p.x - q.x, p.z - q.z));
    renderer.getSize(this.size);
    v2.width = this.size.x;
    v2.height = this.size.y;
    v2.dpr = renderer.getPixelRatio();
    a.update(dt, v2);
  }
  /** Before drawing the scene: the shadow he casts on himself and the ground. */
  shadow(renderer, scene) {
    this.avatar.renderShadow(renderer, scene);
  }
  dispose() {
    this.avatar.dispose();
  }
};
var createCharacter = (onProgress) => Character.create(onProgress);
export {
  Character,
  GhibliAvatar,
  createCharacter,
  mountPose
};
