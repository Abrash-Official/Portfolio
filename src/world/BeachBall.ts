import * as THREE from 'three';
import type { CollisionSystem } from './CollisionSystem';
import type { Uniforms } from './Environment';
import { groundAt, shoreAt, surfaceAt, WATER_Y } from './layout';
import { BALL_START } from './beach';

/** Its radius. */
export const R = .19;
export const BALL_VERT = /* glsl */ `varying vec3 vN,vO,vW; void main(){ vO=position; vN=mat3(modelMatrix)*normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const BALL_FRAG = /* glsl */ `varying vec3 vN,vO,vW; uniform vec3 uKey,uKeyCol,uShadeCol,uInk;
  void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW), o=normalize(vO); float a=atan(o.x,o.z)/6.2832*6., s=floor(a+6.), f=fract(a); int k=int(mod(s,6.)); vec3 c=k==1?vec3(.90,.32,.26):k==3?vec3(.98,.77,.30):k==5?vec3(.25,.60,.72):vec3(.99,.96,.89);
    if(abs(o.y)>.955) c=vec3(.99,.96,.89); float w=fwidth(a), seam=min(f,1.-f)/max(w,1e-4); if(abs(o.y)<.955&&abs(o.y)<.99) c=mix(c*.55,c,smoothstep(.4,1.3,seam));
    float l=smoothstep(.02,.08,dot(N,uKey)); c*=mix(uShadeCol,uKeyCol,l)*(.95+.10*N.y); c+=.30*smoothstep(.955,.965,dot(N,normalize(uKey+V)))*uKeyCol; float e=dot(N,V); c=mix(uInk,c,smoothstep(.20,.20+fwidth(e)*1.5,e)); gl_FragColor=vec4(c,1.); }`;

/** Who may kick it: where, how fast, how wide, how hard. */
export interface Foot { x: number; z: number; y: number; vx: number; vz: number; r: number; power: number }

/** A beach ball: it bounces, rolls, floats, and flies off when he or the motorbike runs into it. */
export class BeachBall {
  x = BALL_START[0]; z = BALL_START[1]; y = groundAt(this.x, this.z) + R; vx = 0; vy = 0; vz = 0; readonly mesh: THREE.Mesh;
  /** It has been hit, or has come down, this hard. */ onHit: ((hard: number, x: number, z: number) => void) | null = null;
  private readonly spin = new THREE.Quaternion(); private readonly q = new THREE.Quaternion(); private readonly axis = new THREE.Vector3(); private readonly p = { x: 0, y: 0, z: 0 }; private readonly one = new THREE.Vector3(1, 1, 1); private readonly at = new THREE.Vector3(); private readonly out = { x: 0, z: 0 }; private quiet = 0; private wave = 0;
  constructor(U: Uniforms, private readonly col: CollisionSystem) {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 22, 16), new THREE.ShaderMaterial({ uniforms: { uKey: U.uKey, uKeyCol: U.uKeyCol, uShadeCol: U.uShadeCol, uInk: U.uInk }, vertexShader: BALL_VERT, fragmentShader: BALL_FRAG })); this.mesh.matrixAutoUpdate = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = .3; this.spin.setFromAxisAngle(new THREE.Vector3(1, 0, .4).normalize(), .8); this.pose();
  }
  private pose(): void { this.mesh.matrix.compose(this.at.set(this.x, this.y, this.z), this.spin, this.one); this.mesh.matrixWorldNeedsUpdate = true; }
  /** Height of its lowest point over the ground. */
  get up(): number { return this.y - R - groundAt(this.x, this.z); }
  get moving(): boolean { return Math.abs(this.vx) + Math.abs(this.vz) + Math.abs(this.vy) > .02 || this.up > .01; }

  /** Large enough to be worth drawing, and in front of the camera. */
  near(c: THREE.PerspectiveCamera): boolean { const d = this.at.set(this.x, this.y, this.z).applyMatrix4(c.matrixWorldInverse), t = Math.tan(c.fov * Math.PI / 360), z = -d.z; return z > -.3 && z < 60 && Math.abs(d.y) < z * t + .5 && Math.abs(d.x) < z * t * c.aspect + .5; }

  update(dt: number, feet: Foot[]): void {
    this.quiet -= dt; this.wave += dt;
    for (const f of feet) {
      const dx = this.x - f.x, dz = this.z - f.z, d = Math.hypot(dx, dz) || .001, reach = f.r + R; if (d >= reach || this.y - R > f.y + 1.7 || this.y < f.y - .3) continue; const nx = dx / d, nz = dz / d, run = Math.hypot(f.vx, f.vz), into = f.vx * nx + f.vz * nz - (this.vx * nx + this.vz * nz); this.x = f.x + nx * reach; this.z = f.z + nz * reach; if (into <= .05) continue;
      const go = into * f.power + .3, ax = run > .4 ? f.vx / run : nx, az = run > .4 ? f.vz / run : nz; this.vx += (nx * .6 + ax * .4) * go; this.vz += (nz * .6 + az * .4) * go; this.vy = Math.max(this.vy, Math.min(6.2, into * f.power * .62)); if (this.quiet < 0) { this.quiet = .18; this.onHit?.(Math.min(1, into / 6), this.x, this.z); }
    }
    if (!this.moving && shoreAt(this.x, this.z) > .1) return;
    const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) {
      const g = groundAt(this.x, this.z), sea = shoreAt(this.x, this.z, this.out) < 0, floor = (sea ? Math.max(g, WATER_Y - .05 + .02 * Math.sin(this.wave * 2.1 + this.x)) : g) + R; this.vy -= 7.4 * h; this.y += this.vy * h; const air = Math.exp(-.22 * h); this.vx *= air; this.vz *= air; this.vy *= air;
      if (this.y <= floor) { this.y = floor; const soft = surfaceAt(this.x, this.z), hit = -this.vy; if (hit > .7 && !sea) { this.vy = hit * (soft === 'sand' || soft === 'wet' ? .50 : .66); if (hit > 1.4) this.onHit?.(Math.min(.8, hit / 9), this.x, this.z); } else this.vy = 0; const k = Math.exp(-(sea ? 1.6 : soft === 'sand' ? 1.5 : .85) * h); this.vx *= k; this.vz *= k; if (sea) { this.vx -= this.out.x * .9 * h; this.vz -= this.out.z * .9 * h; } else if (Math.hypot(this.vx, this.vz) < .06) this.vx = this.vz = 0; }
      const x = this.x, z = this.z, p = this.p; p.x = x + this.vx * h; p.z = z + this.vz * h; p.y = this.y - R; const wx = p.x, wz = p.z; this.col.resolve(p, R); const ox = p.x - wx, oz = p.z - wz, l = Math.hypot(ox, oz); this.x = p.x; this.z = p.z; if (l > 1e-5) { const nx = ox / l, nz = oz / l, v = this.vx * nx + this.vz * nz; if (v < 0) { this.vx -= 1.6 * v * nx; this.vz -= 1.6 * v * nz; if (v < -1) this.onHit?.(Math.min(.8, -v / 8), this.x, this.z); } }
      const mx = this.x - x, mz = this.z - z, m = Math.hypot(mx, mz); if (m > 1e-6) this.spin.premultiply(this.q.setFromAxisAngle(this.axis.set(mz / m, 0, -mx / m), m / R)).normalize();
    }
    this.pose();
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}
