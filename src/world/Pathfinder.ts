import type { CollisionSystem } from './CollisionSystem';
import { shoreAt, WADE } from './layout';
import { BRIDGE, onStrip, STRIP } from './circuit';

interface Area { cell: number; x0: number; z0: number; nx: number; nz: number }
const HOME: Area = { cell: .25, x0: -29, z0: -25.5, nx: 260, nz: 232 }, /** the race track, on a coarser grid */ CIRCUIT: Area = { cell: .5, x0: 27, z0: -76, nx: 288, nz: 262 };
/** Where the two maps meet, on the bridge. */
const SEAM = { x: 31, z: BRIDGE.z };
/** West of here the speed strip is on no map: it is dead straight, and nothing stands on it. */
const MOUTH = { x: 40, z: STRIP.z + STRIP.lane }, outThere = (x: number, z: number): boolean => x < MOUTH.x && onStrip(x, z);
/** Metres to the water, and the room needed, at every cell. Neither ever changes, and several maps ask the same: worked out once for all of them. */
const SHORE = new Map<Area, Float32Array>(), ROOM = new WeakMap<object, Map<Area, { need: Float32Array; most: number }>>(), anywhere = (): number => .27;
const chart = (a: Area, fn: (x: number, z: number) => number): Float32Array => { const o = new Float32Array(a.nx * a.nz); for (let j = 0, k = 0; j < a.nz; j++) for (let i = 0; i < a.nx; i++, k++) o[k] = fn(a.x0 + i * a.cell, a.z0 + j * a.cell); return o; };
function shoreChart(a: Area): Float32Array { let s = SHORE.get(a); if (!s) SHORE.set(a, s = chart(a, shoreAt)); return s; }
function roomChart(a: Area, wide: (x: number, z: number) => number): { need: Float32Array; most: number } { let m = ROOM.get(wide); if (!m) ROOM.set(wide, m = new Map()); let r = m.get(a); if (!r) { const need = chart(a, wide); m.set(a, r = { need, most: need.reduce((p, q) => Math.max(p, q), 0) }); } return r; }

/** A* over a fine grid of the island, so a click anywhere finds a way round furniture and through doorways. */
export class Pathfinder {
  private readonly open: Uint8Array; private built = false; private land: Uint8Array | null = null; private need: Float32Array | null = null; private most = 0;
  private readonly g: Float32Array; private readonly from: Int32Array; private readonly stamp: Int32Array; private readonly closed: Int32Array; private readonly part: Uint16Array; private readonly todo: Int32Array; private run = 0; /** the map of the other island, made when somebody first wants to go there */ private beyond: Pathfinder | null = null;
  private readonly heapN: number[] = []; private readonly heapF: number[] = [];
  /** doors: collider ids that count as passable, because he opens them on the way. */
  constructor(private readonly world: CollisionSystem, private readonly doors: Set<string>, /** how much room he needs on each side */ private readonly wide: (x: number, z: number) => number = anywhere, /** how close to the water it goes, in metres; less than 0 is wading */ private readonly dry = -WADE + .2, private readonly area = HOME) { const n = area.nx * area.nz; this.open = new Uint8Array(n); this.g = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Int32Array(n); this.closed = new Int32Array(n); this.part = new Uint16Array(n); this.todo = new Int32Array(n); }
  private get far(): Pathfinder { return this.beyond ??= new Pathfinder(this.world, this.doors, this.wide, this.dry, CIRCUIT); }

  /** Marks the cells each piece of furniture covers. The island's outline and the room needed at each spot never change, so they are worked out once. */
  rebuild(): void {
    const { cell: CELL, x0: X0, z0: Z0, nx: NX, nz: NZ } = this.area; this.beyond?.stale(); if (!this.land) { const s = shoreChart(this.area), r = roomChart(this.area, this.wide); this.land = new Uint8Array(NX * NZ); for (let k = 0; k < s.length; k++) this.land[k] = s[k] < this.dry ? 0 : 1; this.need = r.need; this.most = r.most; }
    this.open.set(this.land); const m = this.most, cap = (v: number, n: number) => Math.max(0, Math.min(n - 1, v)); for (const c of this.world.colliders) {
      if (!c.enabled || (c.id && this.doors.has(c.id))) continue; const i0 = cap(Math.floor((c.x0 - m - X0) / CELL), NX), i1 = cap(Math.ceil((c.x1 + m - X0) / CELL), NX), j0 = cap(Math.floor((c.z0 - m - Z0) / CELL), NZ), j1 = cap(Math.ceil((c.z1 + m - Z0) / CELL), NZ);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, k = j * NX + i, dx = x - Math.max(c.x0, Math.min(c.x1, x)), dz = z - Math.max(c.z0, Math.min(c.z1, z)); if (dx * dx + dz * dz < this.need![k] ** 2) this.open[k] = 0; }
    } this.built = true; this.parts();
  }
  /** Numbers the pieces of ground that hang together, so that a place nobody can walk to is known at once, instead of after a search of the whole island. */
  private parts(): void {
    const { open, part, todo } = this, { nx: NX, nz: NZ } = this.area; part.fill(0); let id = 0; for (let s = 0; s < open.length; s++) {
      if (!open[s] || part[s]) continue; part[s] = ++id; let n = 0; todo[n++] = s; while (n) { const k = todo[--n], i = k % NX; if (i && open[k - 1] && !part[k - 1]) { part[k - 1] = id; todo[n++] = k - 1; } if (i < NX - 1 && open[k + 1] && !part[k + 1]) { part[k + 1] = id; todo[n++] = k + 1; } if (k >= NX && open[k - NX] && !part[k - NX]) { part[k - NX] = id; todo[n++] = k - NX; } if (k < NX * (NZ - 1) && open[k + NX] && !part[k + NX]) { part[k + NX] = id; todo[n++] = k + NX; } }
    }
  }
  /** Gets everything ready while nobody is waiting. */
  warm(): void { if (!this.built) this.rebuild(); }
  /** Something has moved: look again before the next route. */
  stale(): void { this.built = false; this.beyond?.stale(); }
  private cell(x: number, z: number): number { const { cell: CELL, x0: X0, z0: Z0, nx: NX, nz: NZ } = this.area; return Math.max(0, Math.min(NZ - 1, Math.round((z - Z0) / CELL))) * NX + Math.max(0, Math.min(NX - 1, Math.round((x - X0) / CELL))); }

  /** The nearest open cell to a point, searched outwards in rings. */
  private near(x: number, z: number, max = 9): number {
    const { cell: CELL, x0: X0, z0: Z0, nx: NX, nz: NZ } = this.area; const c = this.cell(x, z), ci = c % NX, cj = (c / NX) | 0; if (this.open[c]) return c; let best = -1, bd = 1e9;
    for (let r = 1; r <= max && best < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = ci + i, b = cj + j; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const k = b * NX + a; if (!this.open[k]) continue; const d = (X0 + a * CELL - x) ** 2 + (Z0 + b * CELL - z) ** 2; if (d < bd) { bd = d; best = k; } }
    return best;
  }

  /** Waypoints [x,z, x,z, ...] from a to b, or null when there is no way. */
  find(ax: number, az: number, bx: number, bz: number): number[] | null {
    if (this.area === HOME) { const a = outThere(ax, az), b = outThere(bx, bz); if (a && b) return [bx, bz]; if (a || b) { const r = a ? this.find(MOUTH.x, MOUTH.z, bx, bz) : this.find(ax, az, MOUTH.x, MOUTH.z); return r && (a ? [MOUTH.x, MOUTH.z, ...r] : [...r, bx, bz]); } }
    if (this.area === HOME && (ax > SEAM.x || bx > SEAM.x)) { if (ax > SEAM.x && bx > SEAM.x) return this.far.find(ax, az, bx, bz); const a = (ax > SEAM.x ? this.far : this).find(ax, az, SEAM.x, SEAM.z), b = a && (bx > SEAM.x ? this.far : this).find(SEAM.x, SEAM.z, bx, bz); return b ? [...a!, ...b] : null; }
    const { cell: CELL, x0: X0, z0: Z0, nx: NX, nz: NZ } = this.area; if (!this.built) this.rebuild(); const s = this.near(ax, az), t = this.near(bx, bz); if (s < 0 || t < 0 || this.part[s] !== this.part[t]) return null;
    const run = ++this.run, { g, from, stamp, closed, open, heapN: N, heapF: F } = this, ti = t % NX, tj = (t / NX) | 0; N.length = F.length = 0;
    const h = (k: number) => { const dx = Math.abs(k % NX - ti), dz = Math.abs(((k / NX) | 0) - tj); return Math.max(dx, dz) + .4142 * Math.min(dx, dz); };
    const push = (n: number, f: number) => { let i = N.length; N.push(n); F.push(f); while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; N[i] = N[p]; F[i] = F[p]; i = p; } N[i] = n; F[i] = f; };
    const pop = () => { const top = N[0], n = N.pop()!, f = F.pop()!; const len = N.length; if (len) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= len) break; if (c + 1 < len && F[c + 1] < F[c]) c++; if (F[c] >= f) break; N[i] = N[c]; F[i] = F[c]; i = c; } N[i] = n; F[i] = f; } return top; };
    g[s] = 0; stamp[s] = run; from[s] = -1; push(s, h(s)); let found = false;
    while (N.length) {
      const k = pop(); if (closed[k] === run) continue; closed[k] = run; if (k === t) { found = true; break; } const ki = k % NX, kj = (k / NX) | 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if (!i && !j) continue; const a = ki + i, b = kj + j; if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const q = b * NX + a; if (!open[q] || closed[q] === run) continue; if (i && j && (!open[kj * NX + a] || !open[b * NX + ki])) continue;
        const c = g[k] + (i && j ? 1.4142 : 1); if (stamp[q] !== run || c < g[q] - 1e-6) { g[q] = c; stamp[q] = run; from[q] = k; push(q, c + h(q)); }
      }
    }
    if (!found) return null; const cells: number[] = []; for (let k = t; k >= 0; k = from[k]) cells.push(k); cells.reverse();
    const px = (k: number) => X0 + (k % NX) * CELL, pz = (k: number) => Z0 + ((k / NX) | 0) * CELL, out: number[] = []; let i = 0, cx = ax, cz = az;   // pull the string tight
    while (i < cells.length - 1) { let j = Math.min(cells.length - 1, i + 60); while (j > i + 1 && !this.clear(cx, cz, px(cells[j]), pz(cells[j]))) j--; i = j; cx = px(cells[i]); cz = pz(cells[i]); out.push(cx, cz); }
    if (open[this.cell(bx, bz)] && this.world.free(bx, bz, this.wide(bx, bz) - .01, this.doors)) { if (out.length) { out[out.length - 2] = bx; out[out.length - 1] = bz; } else out.push(bx, bz); }
    return out.length ? out : null;
  }
  /** Is the straight line between two points open? */
  clear(ax: number, az: number, bx: number, bz: number): boolean { if (this.area === HOME && (ax > SEAM.x || bx > SEAM.x)) return ax > SEAM.x - 3 && bx > SEAM.x - 3 && this.far.clear(ax, az, bx, bz); if (!this.built) this.rebuild(); const { cell: CELL } = this.area, d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (CELL * .5)); for (let i = 1; i < n; i++) if (!this.open[this.cell(ax + (bx - ax) * i / n, az + (bz - az) * i / n)]) return false; return true; }
}
