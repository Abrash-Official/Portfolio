import { groundAt, shoreAt, WADE } from './layout';

export interface Collider { x0: number; z0: number; x1: number; z1: number; id?: string; enabled: boolean; /** its height, if he can jump over it */ top?: number; /** flat enough to stand on */ flat?: boolean }

/** Circle against axis-aligned boxes on the floor plane. Door colliders are switched on and off by id. */
export class CollisionSystem {
  readonly colliders: Collider[] = [];
  private readonly out = { x: 0, z: 0 };
  private readonly byId = new Map<string, Collider[]>();
  constructor(readonly radius = .25) {}

  /** A box given by its centre and size. */
  add(x: number, z: number, w: number, d: number, id?: string): Collider { return this.addRect(x - w / 2, z - d / 2, x + w / 2, z + d / 2, id); }
  addRect(x0: number, z0: number, x1: number, z1: number, id?: string): Collider {
    const c: Collider = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), id, enabled: true };
    this.colliders.push(c); if (id) { const l = this.byId.get(id); if (l) l.push(c); else this.byId.set(id, [c]); } return c;
  }
  setEnabled(id: string, on: boolean): void { const l = this.byId.get(id); if (l) for (const c of l) c.enabled = on; }

  /** Pushes a circle out of everything it touches; it slides along walls and round corners. */
  resolve(p: { x: number; y?: number; z: number }, r = this.radius, ignore?: Set<string>, /** how far into the sea, in metres */ sea = WADE): void {
    const y = p.y ?? -9;
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const c of this.colliders) {
        if (!c.enabled || (ignore && c.id && ignore.has(c.id)) || (c.top !== undefined && y > c.top - .03) || p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.z0 - r || p.z > c.z1 + r) continue;
        const qx = Math.max(c.x0, Math.min(c.x1, p.x)), qz = Math.max(c.z0, Math.min(c.z1, p.z)), dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue; hit = true;
        if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else { const l = p.x - c.x0, q = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, q, t, b); if (m === l) p.x = c.x0 - r; else if (m === q) p.x = c.x1 + r; else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r; }
      }
      if (!hit) break;
    }
    for (let i = 0; i < 2; i++) { const o = this.out, far = -sea - shoreAt(p.x, p.z, o); if (far <= 0) break; p.x -= o.x * far; p.z -= o.z * far; }   // knee-deep in the sea is far enough, except for a swimmer
  }

  /** The height of the highest thing he can stand on here, no higher than his feet. */
  ground(x: number, z: number, y: number): number { let h = groundAt(x, z); for (const c of this.colliders) if (c.flat && c.enabled && c.top! <= y + .03 && c.top! > h && x > c.x0 - .16 && x < c.x1 + .16 && z > c.z0 - .16 && z < c.z1 + .16) h = c.top!; return h; }

  /** Is a circle free here? Colliders whose id is in `ignore` (doors on the way) do not count. */
  free(x: number, z: number, r = this.radius, ignore?: Set<string>): boolean {
    if (shoreAt(x, z) < -WADE) return false;
    for (const c of this.colliders) { if (!c.enabled || (c.id && ignore?.has(c.id))) continue; const dx = x - Math.max(c.x0, Math.min(c.x1, x)), dz = z - Math.max(c.z0, Math.min(c.z1, z)); if (dx * dx + dz * dz < r * r) return false; }
    return true;
  }
}
