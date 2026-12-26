import * as THREE from 'three';
import { MeshBatch } from './MeshBatch';
import type { Look } from './MeshBatch';
import type { Collider } from './CollisionSystem';
import type { HouseBuilder } from './HouseBuilder';
import type { Pathfinder } from './Pathfinder';
import type { Interactable } from './furniture';
import { PEG, RAKE, SADDLE, STEM } from './bikeFrame';
import { BONE, DOORS, GATE, islandAt, roomAt } from './layout';
import { BEAM_FRAG, BEAM_VERT } from './shaders';
import { SHADOW_LAYER } from '../avatar/GhibliAvatar';
import type { Ride } from '../avatar/GhibliAvatar';

/** Everything below is in the bike's own frame: it faces +z, stands on y = 0, and is measured in metres. */
const WHEEL = .30, FRONT = .70, REAR = -.66, BASE = FRONT - REAR;
/** The three circles that keep it out of walls: along its length, and how wide. */
const PROBES = [.62, 0, -.62], GIRTH = .29;
const HOME = { x: 9.75, z: 3.1, yaw: Math.PI / 2 };
/** Metres per second: in the rooms, out in the garden, and flat out. */
export const PACE = { room: 4.4, roomFast: 5.6, open: 10, fast: 15.5, back: 2.6 };
/** The top speed of each gear. */
const GEARS = [3.6, 6.6, 10.4, 16];
/** How quickly it may swing round at a given speed, radians per second. */
const swing = (v: number): number => 2.3 - .75 * smooth(5, 15, v);

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** What the visitor is asking for. `gas` and `turn` steer it like a bike; `to` points it at a direction in the world instead. */
export interface Reins { gas: number; turn: number; to: [number, number] | null; fast: boolean; brake: boolean }

/** The motorbike in the garage: a model with turning wheels and bars, simple riding physics, and getting on and off. */
export class Bike {
  x = HOME.x; z = HOME.z; yaw = HOME.yaw; v = 0; phase: 'parked' | 'mount' | 'ride' | 'dismount' = 'parked';
  readonly item: Interactable; readonly rider: Ride = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, steer: 0, k: 0, speed: 0 };
  /** Engine speed and how hard it is pulling, 0 to 1. The engine drops back at every change of gear. */ rpm = 0; load = 0; private gear = 0; private shift = 0; /** it has just run into something this hard, 0 to 1 */ onBump: ((hard: number) => void) | null = null;
  onParked: (() => void) | null = null;
  private steer = 0; private lean = 0; private spin = 0; private dive = 0; private stand = 1; private k = 0; private leaving = false; private blocked = 0; private pace = 0; private pull = 0; private readonly drift = { x: 0, z: 0 }; private reach = 5.6; private backing = 0; private backGas = -1; private rear = false; private backTurn = 0; /** which way out of the last thing it hit, and how long to keep heading that way */ private away = 0; private dodge = 0; private route: number[] = []; private map: Pathfinder | null = null; private lost = 0; private tries = 0; private best = 1e9;
  private readonly from = { x: 0, z: 0, yaw: 0 }; private readonly boxes: Collider[] = []; private readonly meshes: THREE.Mesh[] = []; private readonly caster: THREE.Mesh; private readonly own: { dispose(): void }[] = [];
  private readonly bones: THREE.Matrix4[]; private readonly m = new THREE.Matrix4(); private readonly n = new THREE.Matrix4(); private readonly p = { x: 0, z: 0 }; private readonly lamp = new THREE.Vector3(); private readonly beam: THREE.Mesh; private readonly beamU = { uOn: { value: 0 }, uNight: { value: 0 }, uReach: { value: 5.6 } };

  constructor(private readonly house: HouseBuilder) {
    const U = house.uniforms, M = house.mats; this.bones = U.uBones.value as THREE.Matrix4[];
    const b = new MeshBatch((_x, _y, _z, _nx, ny) => [.42 + .16 * ny, 0, 0, 0]); this.build(b);
    // the same paint as the house, but lit by the lamps of whichever room it is in
    const zero = new THREE.Vector3(), lit = { ...U, uLampOn: { value: new THREE.Vector4(1, 0, 0, 0) }, uLampCol: { value: [this.lamp, zero, zero, zero] } }, paint = (s: THREE.ShaderMaterial) => { const q = new THREE.ShaderMaterial({ uniforms: lit, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, defines: { ...s.defines }, side: s.side }); this.own.push(q); return q; };
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order = .3) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = order; this.own.push(g); return q; };
    const fill = MeshBatch.geometry(b.fill), twin = add(fill, M.depth); twin.layers.set(SHADOW_LAYER);
    this.meshes.push(add(fill, paint(M.fill)), add(MeshBatch.geometry(b.hull), M.hull), add(b.edgeGeometry(), M.edge), add(MeshBatch.geometry(b.decals), paint(M.decal)));
    const bm = new THREE.ShaderMaterial({ uniforms: this.beamU, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false }); this.own.push(bm);
    this.beam = add(new THREE.PlaneGeometry(4.4, 8).rotateX(-Math.PI / 2).translate(0, 0, 2.6), bm, 2); this.meshes.push(this.beam, twin);
    house.group.add(...this.meshes); this.caster = add(fill, M.depth, 0); house.shadowScene.add(this.caster);
    for (let i = 0; i < 4; i++) this.boxes.push(house.collisions.add(0, 0, .5, .5, 'bike'));
    this.item = { id: 'bike', kind: 'bike', room: 'garage', label: 'Ride the bike', spot: [0, 0], r: 1.15, anchor: [0, 1.32, 0], box: [0, 0, 0, 0, 0, 0] }; house.interactables.push(this.item); this.park(); this.pose();
  }

  private build(b: MeshBatch): void {
    const hull = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', ...o }), red = hull('#c93f36', { top: '#d9564a' }), blk = hull('#25222b'), chrome = hull('#c9ced6'), steel = hull('#5b6270'), plain = { c: '#c9ced6', ink: 'none' } as Look;
    const wheel = (bone: number, wz: number) => b.withBone(bone, () => b.at(0, WHEEL, wz, 0, () => {
      const ring = (r: number, w: number, k: Look, s: number) => b.bar(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI * 2; return [0, Math.sin(a) * r, Math.cos(a) * r]; }), w, k, s, 22); ring(.243, .057, blk, 7); ring(.186, .014, plain, 5);
      b.at(-.05, 0, 0, 0, () => b.cyl(.06, .06, .10, 0, 0, 0, chrome, 9), 0, -Math.PI / 2); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; b.bar([[0, 0, 0], [0, Math.sin(a) * .19, Math.cos(a) * .19]], .011, plain, 4); }
    }));
    wheel(BONE.BIKE + 2, FRONT); wheel(BONE.BIKE + 3, REAR);
    b.withBone(BONE.BIKE, () => {
      b.bar([[0, .32, REAR], [0, .42, -.20], [0, .40, .18]], .038, blk); b.bar([[0, .44, .16], [0, .66, .30], [0, .84, .40]], .034, blk); for (const s of [-1, 1]) { b.bar([[s * .09, .30, REAR], [s * .10, .34, -.30], [s * .10, .30, .05]], .026, blk, 6); b.bar([[s * .095, .32, REAR + .02], [s * .10, .60, -.50]], .024, chrome, 6); b.bar([[s * .09, PEG.y - .02, PEG.z], [s * (PEG.x + .055), PEG.y - .02, PEG.z]], .019, blk, 6); }
      b.rbox(.26, .28, .36, 0, .25, .02, .05, steel); for (let i = 0; i < 4; i++) b.box(.30, .018, .28, 0, .31 + i * .055, .04, plain); b.at(.14, .36, .02, 0, () => b.cyl(.085, .085, .035, 0, 0, 0, chrome, 11), 0, -Math.PI / 2);
      b.rbox(.29, .21, .48, 0, .61, .14, .095, red, .02); b.rbox(.10, .012, .40, 0, .822, .14, .005, { c: '#f3e3c3', ink: 'none' }); b.cyl(.036, .036, .018, 0, .826, .22, chrome, 9); b.rbox(.26, .10, .60, 0, .595, -.37, .05, hull('#4a2c20', { top: '#5d3a2a' }), .012); b.rbox(.17, .09, .36, 0, .585, -.76, .045, red); b.box(.10, .05, .02, 0, .59, -.95, { c: '#ff5d5d', glow: .8, ink: 'none' });
      b.bar([[.12, .30, .05], [.17, .20, -.20], [.18, .24, -.76]], .036, chrome, 7); b.at(0, .42, -.945, Math.PI, () => b.decal(.24, .08, 0, 0, .012, this.house.plate, .1));
    });
    b.withBone(BONE.BIKE + 1, () => {
      for (const s of [-1, 1]) { b.bar([[s * .075, WHEEL, FRONT], [s * .075, .72, .50], [s * .07, .88, .42]], .022, chrome, 6); b.bar([[s * .30, 1.01, .245], [s * .435, 1.0, .155]], .027, blk, 6); b.bar([[s * .24, 1.0, .31], [s * .29, 1.17, .30]], .008, plain, 4); b.ball(.055, .042, .015, s * .30, 1.20, .30, chrome, 0, 6); b.bar([[s * .29, .985, .30], [s * .42, .965, .235]], .007, plain, 4); }
      b.bar([[-.31, 1.01, .24], [-.18, .985, .36], [0, .92, .42], [.18, .985, .36], [.31, 1.01, .24]], .017, chrome, 6); b.box(.18, .03, .09, 0, .875, .41, { c: '#25222b', ink: 'thin' }); b.at(0, .56, .765, 0, () => b.rbox(.15, .05, .42, 0, 0, 0, .024, red), -.1);
      b.at(0, .79, .50, 0, () => b.cyl(.09, .112, .12, 0, 0, 0, chrome, 12), Math.PI / 2); b.ball(.092, .092, .032, 0, .79, .622, { c: '#fff0c0', glow: .9, ink: 'none' }, 0, 8);
    });
    b.withBone(BONE.BIKE + 4, () => b.bar([[.08, .25, -.14], [.20, .05, -.12], [.23, .012, -.05]], .015, blk, 5));
  }

  /* ================= getting on and off ================= */
  get ridden(): boolean { return this.phase !== 'parked'; }
  get steady(): boolean { return this.phase === 'ride'; }
  /** Speed as a share of flat out. */
  get rush(): number { return Math.min(1, Math.abs(this.v) / PACE.fast); }

  mount(from: { x: number; z: number }, yaw: number): void {
    if (this.phase !== 'parked') return; Object.assign(this.from, { x: from.x, z: from.z, yaw }); this.phase = 'mount'; this.k = 0; this.leaving = false; this.route.length = 0; this.house.collisions.setEnabled('bike', false); this.cast(false);
  }
  /** Brakes if it is still rolling, then he steps off. */
  dismount(): void { if (this.phase === 'ride') { this.leaving = true; this.route.length = 0; } }
  /** Let go of it on the spot, e.g. because he has been whisked off to another room. */
  drop(): void { if (this.phase !== 'parked') this.settle(); }
  /** Ride along [x0,z0, x1,z1, ...], found on `map`. */
  follow(path: number[], map: Pathfinder): void { this.route = path.slice(); this.map = map; this.blocked = this.backing = this.dodge = this.lost = this.tries = 0; this.rear = false; this.best = 1e9; }
  get travelling(): boolean { return this.route.length > 0; }

  /** A free place to stand beside it: the left if possible, like any rider. */
  private side(reach: number): [number, number] {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), bx = this.x + s * SADDLE.z, bz = this.z + c * SADDLE.z, col = this.house.collisions;
    for (const [a, f] of [[1, 0], [-1, 0], [1, .5], [-1, .5], [1, -.6], [-1, -.6], [0, -1.5], [0, 1.6]]) { const l = a * reach, x = bx + c * l + s * f, z = bz - s * l + c * f; if (col.free(x, z, .25) && col.free((x + bx) / 2, (z + bz) / 2, .02)) return [x, z]; } return [bx + c * reach, bz - s * reach];
  }
  private settle(): void { this.phase = 'parked'; this.v = 0; this.steer = .28; this.k = 0; this.leaving = false; this.route.length = 0; this.rider.k = 0; this.park(); this.cast(true); this.onParked?.(); }
  /** Colliders, marker and click box move to where it stands. */
  private park(): void {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), col = this.house.collisions; col.setEnabled('bike', false); const spot = this.side(.86); col.setEnabled('bike', true);
    this.boxes.forEach((b, i) => { const o = -.72 + i * .48, x = this.x + s * o, z = this.z + c * o; b.x0 = x - .24; b.x1 = x + .24; b.z0 = z - .24; b.z1 = z + .24; });
    const i = this.item, hx = .34 + Math.abs(s) * .72, hz = .34 + Math.abs(c) * .72; i.room = roomAt(spot[0], spot[1]); i.spot[0] = spot[0]; i.spot[1] = spot[1]; i.anchor[0] = this.x; i.anchor[2] = this.z; i.box = [this.x - hx, 0, this.z - hz, this.x + hx, 1.25, this.z + hz];
  }
  /** Parked, it is part of the house's own shadow; ridden, its shadow travels with the rider's. */
  private cast(parked: boolean): void { this.caster.visible = parked; this.house.touchShadow(); }

  /* ================= riding ================= */
  update(dt: number, reins: Reins): void {
    const e = (k: number) => 1 - Math.exp(-k * dt), was = this.v;
    if (this.phase === 'mount') { this.k = Math.min(1, this.k + dt / .72); if (this.k >= 1) this.phase = 'ride'; }
    else if (this.phase === 'dismount') { this.k = Math.max(0, this.k - dt / .62); if (this.k <= 0) { this.fillRider(); this.settle(); } }
    else if (this.phase === 'ride') { this.go(dt, reins); if (this.leaving && Math.abs(this.v) < .12) { this.v = 0; this.phase = 'dismount'; const [x, z] = this.side(.66); Object.assign(this.from, { x, z, yaw: this.yaw }); } }
    if (this.phase === 'parked' && !this.stirring) return;
    const up = this.phase === 'ride' || this.phase === 'mount' ? 1 : 0, turning = this.v * Math.tan(this.steer) / BASE; this.stand += ((up ? 0 : 1) - this.stand) * e(9);
    this.lean += ((up ? clamp(Math.atan(this.v * turning / 9.8) * .86, -.70, .70) : .10) - this.lean) * e(7); this.dive += (clamp((was - this.v) / Math.max(dt, .001) * .006, -.06, .08) - this.dive) * e(8); this.spin = (this.spin + Math.sign(this.v) * Math.min(Math.abs(this.v), this.pace) * dt / WHEEL) % (Math.PI * 2);
    this.engine(dt); this.fillRider(); this.pose();
  }
  /** Works through the gears: the engine winds up, drops back, and winds up again. */
  private engine(dt: number): void {
    const e = (k: number) => 1 - Math.exp(-k * dt), v = Math.abs(this.v), on = this.phase === 'ride', pull = on && !this.leaving ? this.pull : 0; this.shift = Math.max(0, this.shift - dt);
    if (this.gear < GEARS.length - 1 && v > GEARS[this.gear] * .93) { this.gear++; this.shift = .16; } else if (this.gear && v < GEARS[this.gear - 1] * .66) { this.gear--; this.shift = .10; }
    const slip = this.gear ? 0 : pull * .22 * (1 - smooth(1.2, 3.4, v)), want = on ? .13 + .80 * Math.min(1, v / GEARS[this.gear]) + slip : this.phase === 'parked' ? 0 : .13; this.rpm += (want - this.rpm) * e(this.shift ? 16 : 7); this.load += ((this.shift ? 0 : pull) - this.load) * e(this.shift ? 30 : 9);
  }
  private get stirring(): boolean { return this.stand < .995 || Math.abs(this.lean - .10) > .001 || this.dive !== 0 && Math.abs(this.dive) > .0005; }

  private go(dt: number, r: Reins): void {
    let gas = r.gas, turn = r.turn, limit = Infinity; const inside = roomAt(this.x, this.z) !== 'outside'; if (r.gas || r.turn || r.to) this.route.length = 0; let to = r.to;
    let near = 9; if (this.route.length) { const q = this.navigate(dt); if (q) { to = q.to; limit = q.limit; near = q.near; } }
    if (to) [gas, turn] = this.aim(to, dt, [-1.5, 0, 1.5].some(o => roomAt(this.x + Math.sin(this.yaw) * o, this.z + Math.cos(this.yaw) * o) !== 'outside'), near); else { this.backing = this.blocked = this.dodge = 0; this.rear = false; }
    const slow = inside || this.entering(), top = Math.min(limit, slow ? r.fast ? PACE.roomFast : PACE.room : r.fast ? PACE.fast : PACE.open), want = gas > 0 ? top * gas : PACE.back * gas; let rate = slow && this.v > top ? 15 : 2.4;
    if (r.brake || this.leaving) { gas = 0; rate = 19; } else if (gas > 0) rate = this.v < 0 ? 14 : this.v > want ? (slow || limit < Infinity ? 15 : 4.5) : (r.fast ? 11 : 8.5) * (1 - .55 * this.v / PACE.fast); else if (gas < 0) rate = this.v > .05 ? 16 : 4.5;
    const goal = r.brake || this.leaving || !gas ? 0 : want; this.pull = Math.min(1, Math.abs(gas)) * (this.v > want + .3 ? .25 : 1); this.v += clamp(goal - this.v, -rate * dt, rate * dt);
    const pace = Math.abs(this.v), lock = Math.min(.9, Math.atan(BASE * swing(pace) / Math.max(.5, pace))); this.steer += (turn * lock - this.steer) * (1 - Math.exp(-(turn ? 7 : 10) * dt)); const { x, z } = this, steps = Math.max(1, Math.ceil(pace * dt / .14)); for (let i = 0; i < steps; i++) this.move(dt / steps);   // short steps, so that it cannot jump through a wall
    if (pace - Math.abs(this.v) > 2.2) this.onBump?.(Math.min(1, (pace - Math.abs(this.v)) / 9));
    const q = this.drift, k = 1 - Math.exp(-9 * dt), T = Math.max(dt, .001); q.x += ((this.x - x) / T - q.x) * k; q.z += ((this.z - z) / T - q.z) * k; this.pace = Math.hypot(q.x, q.z);   // smoothed, so that trembling against a wall is not mistaken for riding
    this.blocked = Math.abs(gas) > .2 && this.pace < .3 ? this.blocked + dt : 0;
  }
  /** About to ride in through the garage door or the front door? */
  private entering(): boolean {
    const s = Math.sin(this.yaw) * Math.sign(this.v || 1), c = Math.cos(this.yaw) * Math.sign(this.v || 1), far = 1 + Math.abs(this.v) * .45, f = DOORS[4]; if (this.x > GATE.x && s < -.2) { const t = (this.x - GATE.x) / -s, z = this.z + c * t; if (t < far && z > GATE.z0 && z < GATE.z1) return true; }
    if (this.z > f.at && c < -.2) { const t = (this.z - f.at) / -c, x = this.x + s * t; if (t < far && Math.abs(x - f.c) < .75) return true; } return false;
  }
  /** Towards the next point of a tapped route, slowing for corners. Cuts a corner once the way beyond it is clear, and plans again when it gets nowhere. */
  private navigate(dt: number): { to: [number, number]; limit: number; near: number } | null {
    const r = this.route, gap = (i: number) => Math.hypot(r[i] - this.x, r[i + 1] - this.z); while (r.length > 2 && (gap(0) < .55 || (gap(0) < 2.2 && Math.abs(wrap(Math.atan2(r[2] - this.x, r[3] - this.z) - this.yaw)) < .5 && this.map!.clear(this.x, this.z, r[2], r[3])))) r.splice(0, 2); const d = gap(0); if (r.length <= 2 && d < .8) { r.length = 0; return null; }
    let left = d; for (let i = 2; i < r.length; i += 2) left += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]); if (left < this.best - .25) { this.best = left; this.lost = 0; } else if ((this.lost += dt) > 2.6) {   // wriggle out: a longer run back, or forward every other time, then a new plan
      this.backing = 1.25; this.backGas = this.tries % 2 ? .6 : -1; this.backTurn = (this.tries & 2 ? 1 : -1) * (this.away || 1); this.rear = false; const again = this.tries++ < 5 ? this.map!.find(this.x, this.z, r[r.length - 2], r[r.length - 1]) : null; r.length = 0; this.lost = 0; this.best = 1e9; if (!again) return null; r.push(...again); return this.navigate(0); }
    const a = Math.atan2(r[0] - this.x, r[1] - this.z); let limit = Math.sqrt(11 * Math.max(0, left - .5)) + .25; if (r.length > 2) { const bend = Math.abs(wrap(Math.atan2(r[2] - r[0], r[3] - r[1]) - a)); limit = Math.min(limit, Math.sqrt(Math.max(1.7, PACE.open * (1 - bend / 1.15)) ** 2 + 10 * Math.max(0, d - .4))); } return { to: [Math.sin(a), Math.cos(a)], limit, near: d };
  }
  /** Steers towards a direction in the world. With no room to turn it rides backwards, and swings round once it is out in the open. */
  private aim(to: [number, number], dt: number, tight: boolean, near: number): [number, number] {
    const m = Math.min(1, Math.hypot(to[0], to[1])); let d = wrap(Math.atan2(to[0], to[1]) - this.yaw); const way = Math.sign(d) || 1, burst = (gas: number, turn: number, time: number): [number, number] => { this.backing = time; this.backGas = gas; this.backTurn = turn; return [gas, turn]; }; if (this.backing > 0) { if (this.blocked > .3) { this.blocked = 0; return burst(this.backGas < 0 ? .6 : -1, -this.backTurn, .8); } this.backing -= dt; return [this.backGas, this.backTurn]; }
    if (this.blocked > .42) { this.blocked = 0; this.dodge = 1; if (this.rear) { this.rear = false; return burst(.6, way, .8); } return burst(-1, Math.abs(d) < .3 ? -this.away : -way, .95); }
    this.rear = tight ? Math.abs(d) > (this.rear ? 1.75 : 2.3) : this.rear && Math.abs(d) > 1.5; if (this.rear) return [-m, tight ? -clamp(wrap(d - Math.PI) * 1.8, -1, 1) : -way];
    if (this.dodge > 0) { this.dodge -= dt; d += this.away * .75; } else if (Math.abs(d) > .5 && near < 2.3 * Math.abs(Math.sin(d)) + .1 && Math.abs(this.v) < 1.6) return burst(-1, -way, .7);   // too close to turn onto it
    return [m * (Math.abs(d) > 1.1 ? .5 : 1), clamp(d * 1.7, -1, 1)];
  }
  /** How far the three circles still reach into something. */
  private overlap(): number { let worst = 0; const p = this.p, s = Math.sin(this.yaw), c = Math.cos(this.yaw); for (const o of PROBES) { const x = p.x = this.x + s * o, z = p.z = this.z + c * o; this.house.collisions.resolve(p, GIRTH); worst = Math.max(worst, Math.hypot(p.x - x, p.z - z)); } return worst; }
  /** Rolls forward and slides along whatever it touches, turning with it. Straight into a wall it stops, unless he is steering out of it. */
  private move(dt: number): void {
    const x0 = this.x, z0 = this.z, y0 = this.yaw, col = this.house.collisions, p = this.p; if (!this.v) return; this.yaw = wrap(this.yaw + this.v * Math.tan(this.steer) / BASE * dt); this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; let nx = 0, nz = 0;
    for (let pass = 0; pass < 6; pass++) { let clear = true; for (const o of PROBES) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), px = p.x = this.x + s * o, pz = p.z = this.z + c * o; col.resolve(p, GIRTH); const dx = p.x - px, dz = p.z - pz; if (dx * dx + dz * dz < 1e-7) continue; clear = false; nx += dx; nz += dz; const k = o ? .8 : 1; this.x += dx * k; this.z += dz * k; this.yaw += (dx * c - dz * s) * o / (o * o + .3) * .5; } if (clear) break; }
    if (nx || nz) {
      if (this.overlap() > .05) { this.x = x0; this.z = z0; this.yaw = y0; this.v = clamp(this.v, -.3, .3); return; }
      const w = Math.sign(this.v), n = Math.hypot(nx, nz) || 1, s = Math.sin(this.yaw) * w, c = Math.cos(this.yaw) * w, into = -(s * nx + c * nz) / n, away = (c * nx - s * nz) / n, way = Math.abs(away) > .3 ? Math.sign(away) : Math.abs(this.steer) > .04 ? w * Math.sign(this.steer) : 0;
      if (into > .02) { this.away = Math.sign(away) || 1; const y = this.yaw; this.yaw = wrap(y + way * into * (1.4 + .35 * Math.abs(this.v)) * dt); if (this.overlap() > .08) this.yaw = y; } const got = ((this.x - x0) * s + (this.z - z0) * c) / Math.max(dt, .001); this.v = w * Math.min(Math.abs(this.v), Math.max(0, got) + .4);
    }
  }

  /* ================= looks ================= */
  private fillRider(): void {
    const r = this.rider, f = this.from, t = smooth(0, 1, this.k), sx = this.x + Math.sin(this.yaw) * SADDLE.z, sz = this.z + Math.cos(this.yaw) * SADDLE.z; r.x = f.x + (sx - f.x) * t; r.z = f.z + (sz - f.z) * t; r.y = .20 * Math.sin(Math.PI * this.k); r.yaw = f.yaw + wrap(this.yaw - f.yaw) * smooth(0, .7, this.k); if (this.k >= 1) r.yaw = this.yaw; r.roll = -this.lean * t; r.steer = this.steer; r.k = t; r.speed = Math.abs(this.v);
  }
  private pose(): void {
    const B = this.bones, i = BONE.BIKE, { m, n } = this, body = B[i]; body.makeRotationY(this.yaw).setPosition(this.x, 0, this.z); (this.beam.matrix as THREE.Matrix4).copy(body).setPosition(this.x, .026, this.z); this.beam.matrixWorldNeedsUpdate = true;
    body.multiply(m.makeRotationZ(-this.lean)).multiply(m.makeRotationX(this.dive)); B[i + 1].copy(body).multiply(m.makeTranslation(STEM.x, STEM.y, STEM.z)).multiply(n.makeRotationAxis(RAKE, this.steer)).multiply(m.makeTranslation(-STEM.x, -STEM.y, -STEM.z));
    B[i + 2].copy(B[i + 1]).multiply(m.makeTranslation(0, WHEEL, FRONT)).multiply(n.makeRotationX(this.spin)).multiply(m.makeTranslation(0, -WHEEL, -FRONT)); B[i + 3].copy(body).multiply(m.makeTranslation(0, WHEEL, REAR)).multiply(n.makeRotationX(this.spin)).multiply(m.makeTranslation(0, -WHEEL, -REAR));
    B[i + 4].copy(body).multiply(m.makeTranslation(.08, .25, -.14)).multiply(n.makeRotationX(1.35 * (1 - this.stand))).multiply(m.makeTranslation(-.08, -.25, .14));
  }
  /** Room light, headlight and whether it can be seen at all. */
  light(night: number, seen: boolean): void { for (const q of this.meshes) q.visible = seen; this.house.sampleLamp(this.x, this.z, this.lamp).multiplyScalar(1.9); this.beamU.uNight.value = night; const on = this.phase === 'ride' ? 1 : 0; this.beamU.uOn.value += (on - this.beamU.uOn.value) * .12;
    if (night < .02 || this.beamU.uOn.value < .01) return; const s = Math.sin(this.yaw), c = Math.cos(this.yaw); let d = .8; while (d < 6.4 && this.open(this.x + s * d, this.z + c * d)) d += .2; this.reach += (d - this.reach) * .3; this.beamU.uReach.value = this.reach; }
  /** Does the headlight get past this spot? */
  private open(x: number, z: number): boolean { if (islandAt(x, z, .7) > 1) return false; for (const q of this.house.collisions.colliders) if (q.enabled && q.top === undefined && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) return false; return true; }
  dispose(): void { this.own.forEach(o => o.dispose()); for (const q of this.meshes) q.removeFromParent(); this.caster.removeFromParent(); }
}
