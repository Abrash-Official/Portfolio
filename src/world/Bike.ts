import * as THREE from 'three';
import { LIGHT_SLOTS } from './lights';
import { MeshBatch } from './MeshBatch';
import type { Collider } from './CollisionSystem';
import type { HouseBuilder } from './HouseBuilder';
import type { Pathfinder } from './Pathfinder';
import type { Interactable } from './furniture';
import { SUPER } from './bikeFrame';
import type { BikeFrame } from './bikeFrame';
import type { BikeDesign, Tune } from './bikeModels';
import { mountPose } from './mount';
import { buildSuperbike } from './superbike';
import { BONE, DOORS, GATE, groundAt, roomAt, shoreAt, surfaceAt, WADE } from './layout';
import type { Surface } from './layout';
import { BEAM_FRAG, BEAM_VERT } from './shaders';
import { SHADOW_LAYER } from '../avatar/GhibliAvatar';
import type { Ride } from '../avatar/GhibliAvatar';
import type { VehicleState } from '../race/vehicle';
import { onStrip } from './circuit';
import type { Voice } from '../systems/SuperbikeEngine';

/** Everything below is in the bike's own frame: it faces +z, stands on y = 0, and is measured in metres. */
/** The three circles that keep it out of walls: along its length, and how wide. */
const PROBES = [.62, 0, -.62], GIRTH = .29;
const HOME = { x: 9.75, z: 3.1, yaw: Math.PI / 2 };
/** Metres per second: in the rooms, out in the garden, and flat out. */
export const PACE = { room: 4.4, roomFast: 5.6, open: 10, fast: 15.5, back: 2.6 };
/** The top speed of each gear. */
const GEARS = [3.2, 5.4, 7.9, 10.6, 13.4, 17];
/** On the race track it is let off the leash: how many times faster it goes there, by how far east it is. */
export const FREE = 2.2;
/** What the ground does to it: its share of the top speed, how hard the engine can push, how fast it slows down by itself, how far it can lean, and how much the back steps out. */
const GRIP: Record<Surface, { top: number; push: number; drag: number; lean: number; loose: number }> = (() => {
  const road = { top: 1, push: 1, drag: 2.4, lean: .86, loose: 0 }; return { wood: road, rug: road, tile: road, stone: road, grass: { ...road, drag: 2.9, lean: .76, loose: .12 }, sand: { top: .48, push: .50, drag: 5.2, lean: .36, loose: 1 }, wet: { top: .66, push: .66, drag: 4.0, lean: .46, loose: .6 }, water: { top: .22, push: .36, drag: 9.5, lean: .22, loose: .4 } };
})();
/** Sideways pull per unit of lean. More than on Earth, because the garden is small, and the track is small for the speeds on it. */
const PULL = 9.8 * 1.42, TRACK_PULL = 9.8 * 2.15;
/** The bars turn this far, in radians: a touch further indoors, where a real rider would shuffle it round. */
const LOCK = { room: .80, open: .60 };

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** One bike of the showroom: its design, its place, and the bones and headlight it shares with the others. */
export interface Berth { design: BikeDesign; index: number; home: { x: number; z: number; yaw: number }; bones: THREE.Matrix4[]; base: number; shape: THREE.BufferGeometry; range: [number, number]; beam: THREE.Mesh; beamU: Beam; lit: Float32Array }
export type Beam = { uOn: { value: number }; uNight: { value: number }; uReach: { value: number } };
const PLAIN: Tune = { top: 1, push: 1, lean: 0, quick: 1, dirt: 0 };

/** What the visitor is asking for. `gas` and `turn` steer it like a bike; `to` points it at a direction in the world instead. */
export interface Reins { gas: number; turn: number; to: [number, number] | null; fast: boolean; brake: boolean }

const STILL: Reins = { gas: 0, turn: 0, to: null, fast: false, brake: true };

/** The motorbike in the garage: a model with turning wheels and bars, simple riding physics, and getting on and off. */
export class Bike {
  x = HOME.x; z = HOME.z; yaw = HOME.yaw; v = 0; phase: 'parked' | 'mount' | 'ride' | 'dismount' = 'parked';
  readonly item: Interactable; readonly rider: Ride = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, steer: 0, k: 0, speed: 0, pitch: 0 };
  /** Engine speed and how hard it is pulling, 0 to 1. The engine drops back at every change of gear. */ rpm = 0; load = 0; private gear = 0; private shift = 0; /** it has just run into something this hard, 0 to 1 */ onBump: ((hard: number) => void) | null = null;
  /** what the tyres are on, and the back wheel throwing up sand or water (0 to 1) */ on: Surface = 'stone'; digging = 0; private readonly grip = { ...GRIP.stone }; /** how fast it is turning, the lean it is held at, the flick of the bars that tips it over, and how far the back has stepped out */ turning = 0; private flick = 0; private slide = 0; y = 0; private pitch = 0; private clock = 0;
  onParked: (() => void) | null = null; /** a gear has gone in */ onShift: ((hard: number) => void) | null = null;
  private steer = 0; private lean = 0; private spin = 0; /** the bars turn no further than the fairing allows */ private bars = 0; private easy = 0; private gain = 0; private dive = 0; private stand = 1; private k = 0; private leaving = false; private blocked = 0; private pace = 0; private pull = 0; private readonly drift = { x: 0, z: 0 }; private reach = 5.6; private backing = 0; private backGas = -1; private rear = false; private backTurn = 0; /** which way out of the last thing it hit, and how long to keep heading that way */ private away = 0; private dodge = 0; private route: number[] = []; private map: Pathfinder | null = null; private lost = 0; private tries = 0; private best = 1e9;
  private readonly from = { x: 0, z: 0, yaw: 0 }; private readonly boxes: Collider[] = []; private readonly meshes: THREE.Mesh[] = []; private readonly caster?: THREE.Mesh; private readonly own: { dispose(): void }[] = [];
  readonly bones: THREE.Matrix4[]; private readonly m = new THREE.Matrix4(); private readonly n = new THREE.Matrix4(); private readonly p = { x: 0, z: 0 }; private readonly lamp = new THREE.Vector3(); /** the light where it is, as the one lamp its paint knows */ private readonly lit: Float32Array; private readonly beam: THREE.Mesh; private readonly beamU: Beam;

  constructor(private readonly house: HouseBuilder, berth?: Berth) {
    const U = house.uniforms, M = house.mats, D = berth?.design; this.berth = berth; this.id = D ? 'bike-' + D.id : 'bike'; this.name = D?.name ?? 'Superbike'; this.voice = D?.voice; this.tune = D?.tune ?? PLAIN; const F = this.frame = D?.frame ?? SUPER; this.place = this.rider.bike = { ...F, saddle: { ...F.saddle }, peg: { ...F.peg } }; this.base = F.front.z - F.rear.z; this.home = berth?.home ?? HOME; Object.assign(this, this.home);
    this.bones = berth?.bones ?? U.uBones.value as THREE.Matrix4[]; this.first = berth?.base ?? BONE.BIKE; this.lit = berth?.lit ?? new Float32Array(LIGHT_SLOTS * 4); this.beamU = berth?.beamU ?? { uOn: { value: 0 }, uNight: { value: 0 }, uReach: { value: 5.6 } };
    for (let i = 0; i < 4; i++) this.boxes.push(house.collisions.add(0, 0, .5, .5, this.id)); this.item = { id: this.id, kind: 'bike', room: 'garage', label: D ? `Ride the ${D.name}` : 'Ride the bike', spot: [0, 0], r: D ? .95 : 1.15, anchor: [0, 1.32, 0], box: [0, 0, 0, 0, 0, 0], ref: String(berth ? berth.index : 0) }; house.interactables.push(this.item);
    if (berth) { this.shape = berth.shape; this.range = berth.range; this.beam = berth.beam; this.park(); this.pose(); return; }
    const b = new MeshBatch((_x, _y, _z, _nx, ny) => [.42 + .16 * ny, 0, 0, 0]); this.build(b);
    // the same paint as the house, but lit by the lamps of whichever room it is in
    const lit = { ...U, uLamp: { value: this.lit } }, paint = (s: THREE.ShaderMaterial) => { const q = new THREE.ShaderMaterial({ uniforms: lit, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, defines: { ...s.defines }, side: s.side }); this.own.push(q); return q; };
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order = .3) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = order; this.own.push(g); return q; };
    const fill = this.shape = MeshBatch.geometry(b.fill), twin = add(fill, M.depth); twin.layers.set(SHADOW_LAYER);
    this.meshes.push(add(fill, paint(M.fill)), add(MeshBatch.geometry(b.hull), M.hull), add(b.edgeGeometry(), M.edge), add(MeshBatch.geometry(b.decals), paint(M.decal)));
    const bm = new THREE.ShaderMaterial({ uniforms: this.beamU, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false }); this.own.push(bm);
    this.beam = add(new THREE.PlaneGeometry(4.4, 8).rotateX(-Math.PI / 2).translate(0, 0, 2.6), bm, 2); this.meshes.push(this.beam, twin);
    house.group.add(...this.meshes); this.caster = add(fill, M.depth, 0); house.shadowScene.add(this.caster);
    this.range = [0, Infinity]; this.park(); this.pose();
  }

  /** its geometry, for the ghost of an earlier lap */ readonly shape: THREE.BufferGeometry; readonly range: [number, number];
  /** 'bike' for the one in the garage */ readonly id: string; readonly name: string; readonly voice?: Voice; readonly frame: BikeFrame; private readonly tune: Tune; private readonly base: number; /** where it belongs */ readonly home: { x: number; z: number; yaw: number }; /** its first bone */ readonly first: number; private readonly berth?: Berth;
  private build(b: MeshBatch): void { buildSuperbike((part, fn) => b.withBone(BONE.BIKE + part, () => fn(b)), this.house.bikeDecals); }

  /* ================= getting on and off ================= */
  get ridden(): boolean { return this.phase !== 'parked'; }
  get steady(): boolean { return this.phase === 'ride'; }
  /** Speed as a share of flat out. */
  /** the bike as it stands and leans */ get body(): THREE.Matrix4 { return this.bones[this.first]; } get steered(): number { return this.bars; }
  get rush(): number { return Math.min(1, Math.abs(this.v) / (PACE.fast * this.free * this.tune.top)); }
  /** 1 at home, more on the race track */ private free = 1; get cog(): number { return this.gear + 1; }
  /** Lets go of the ground and stands somewhere else, for the starting grid. */
  put(x: number, z: number, yaw: number): void { Object.assign(this, { x, z, yaw, v: 0, steer: 0, lean: 0, turning: 0, slide: 0, flick: 0 }); this.route.length = 0; this.settleOn(0); this.fillRider(); this.pose(); }
  state(out: VehicleState): VehicleState { out.kind = this.id; out.x = this.x; out.z = this.z; out.yaw = this.yaw; out.v = this.v; out.steer = this.bars; out.roll = this.lean; return out; }

  /** He sits in front, so it does what he says. */
  get front(): boolean { return !this.asPillion; }
  /** Slides on to the other seat, as long as it stands still. */
  swap(): boolean { if (this.phase !== 'ride' || this.leaving || Math.abs(this.v) > .5) return false; this.asPillion = !this.asPillion; this.route.length = 0; return true; }
  private asPillion = false; private back = 0; private readonly place: BikeFrame;
  /** Where he sits, between the saddle (0) and the seat behind it (1). */
  private seatAt(k: number): void { const F = this.frame, P = this.place, m = (a: number, b: number): number => a + (b - a) * k; this.back = k; P.saddle.y = m(F.saddle.y, F.pillion.y); P.saddle.z = m(F.saddle.z, F.pillion.z); P.peg.x = F.peg.x + .03 * k; P.peg.y = m(F.peg.y, Math.max(F.peg.y, F.pillion.y - .50)); P.peg.z = m(F.peg.z, Math.min(F.peg.z, F.pillion.z + .22)); P.lean = m(F.lean, .06); this.rider.pillion = k; }
  mount(from: { x: number; z: number }, yaw: number, behind = false): void {
    if (this.phase !== 'parked') return; this.asPillion = behind; this.seatAt(behind ? 1 : 0); Object.assign(this.from, { x: from.x, z: from.z, yaw }); this.phase = 'mount'; this.k = 0; this.leaving = false; this.route.length = 0; this.house.collisions.setEnabled(this.id, false); this.cast(false);
  }
  /** Brakes if it is still rolling, then he steps off. */
  dismount(): void { if (this.phase === 'ride') { this.leaving = true; this.route.length = 0; } }
  /** Let go of it on the spot, e.g. because he has been whisked off to another room. */
  drop(): void { if (this.phase !== 'parked') this.settle(); }
  /** Ride along [x0,z0, x1,z1, ...], found on `map`. */
  follow(path: number[], map: Pathfinder): void { this.route = path.slice(); this.map = map; this.blocked = this.backing = this.dodge = this.lost = this.tries = 0; this.rear = false; this.best = 1e9; }
  get travelling(): boolean { return this.route.length > 0; }

  /** A free place to stand beside it: the left if possible, like any rider. */
  private side(...tries: number[]): [number, number] {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), o = this.phase === 'parked' ? this.frame.saddle.z : this.place.saddle.z, bx = this.x + s * o, bz = this.z + c * o, col = this.house.collisions;
    for (const reach of tries) for (const [a, f] of [[1, 0], [-1, 0], [1, .5], [-1, .5], [1, -.6], [-1, -.6], [0, -1.5], [0, 1.6]]) { const l = a * reach, x = bx + c * l + s * f, z = bz - s * l + c * f; if (col.free(x, z, .25) && col.free((x + bx) / 2, (z + bz) / 2, .02)) return [x, z]; } return [bx + c * tries[0], bz - s * tries[0]];
  }
  private settle(): void { this.phase = 'parked'; this.v = 0; this.steer = .28; this.bars = .28; this.k = 0; this.leaving = false; this.route.length = 0; this.rider.k = 0; this.park(); this.cast(true); this.onParked?.(); }
  /** Where the back tyre meets the ground, for the marks it leaves. */
  get heel(): [number, number] { return [this.x + Math.sin(this.yaw) * this.frame.rear.z, this.z + Math.cos(this.yaw) * this.frame.rear.z]; }
  get toe(): [number, number] { return [this.x + Math.sin(this.yaw) * this.frame.front.z, this.z + Math.cos(this.yaw) * this.frame.front.z]; }
  get steering(): number { return this.bars; }
  /** How far over it is, for the camera and the tests. */
  get tilt(): number { return this.lean; }
  /** Colliders, marker and click box move to where it stands. */
  private park(): void {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), col = this.house.collisions; col.setEnabled(this.id, false); const spot = this.berth ? this.side(.70, .86) : this.side(.86); col.setEnabled(this.id, true);
    this.boxes.forEach((b, i) => { const o = -.72 + i * .48, x = this.x + s * o, z = this.z + c * o; b.x0 = x - .24; b.x1 = x + .24; b.z0 = z - .24; b.z1 = z + .24; });
    const i = this.item, hx = .34 + Math.abs(s) * .72, hz = .34 + Math.abs(c) * .72; i.room = roomAt(spot[0], spot[1]); i.spot[0] = spot[0]; i.spot[1] = spot[1]; const g = groundAt(this.x, this.z); i.anchor[0] = this.x; i.anchor[1] = g + 1.32; i.anchor[2] = this.z; i.box = [this.x - hx, g, this.z - hz, this.x + hx, g + 1.25, this.z + hz]; this.settleOn(0);
  }
  /** Both wheels on the ground: how high it stands and how far its nose is up. The springs smooth out the rest. */
  private settleOn(dt: number): void {
    const [hx, hz] = this.heel, [tx, tz] = this.toe, a = groundAt(hx, hz), b = groundAt(tx, tz), y = (b * -this.frame.rear.z + a * this.frame.front.z) / this.base, p = Math.atan((b - a) / this.base), k = dt ? 1 - Math.exp(-16 * dt) : 1; this.y += (y - this.y) * k; this.pitch += (p - this.pitch) * k;
  }
  /** Parked, it is part of the house's own shadow; ridden, its shadow travels with the rider's. */
  private cast(parked: boolean): void { if (this.caster) { this.caster.visible = parked; this.house.touchShadow(); } }

  /* ================= riding ================= */
  update(dt: number, reins: Reins): void {
    const e = (k: number) => 1 - Math.exp(-k * dt), was = this.v;
    { const to = this.asPillion ? 1 : 0; if (this.phase === 'ride' && this.back !== to) this.seatAt(Math.abs(to - this.back) < dt * 2.2 ? to : this.back + Math.sign(to - this.back) * dt * 2.2); if (this.asPillion) reins = STILL; }
    if (this.phase === 'mount') { this.k = Math.min(1, this.k + dt / 1.75); if (this.k >= 1) this.phase = 'ride'; }
    else if (this.phase === 'dismount') { this.k = Math.max(0, this.k - dt / 1.35); if (this.k <= 0) { this.fillRider(); this.settle(); } }
    else if (this.phase === 'ride') { this.go(dt, reins); if (this.leaving && Math.abs(this.v) < .12) { this.v = 0; this.phase = 'dismount'; const [x, z] = this.side(.66); Object.assign(this.from, { x, z, yaw: this.yaw }); } }
    if (this.phase === 'parked' && !this.stirring) return;
    const up = this.phase === 'ride' || (this.phase === 'mount' && this.k > .70) || (this.phase === 'dismount' && this.k > .62) ? 1 : 0; /* the side stand holds it while he swings his leg over */ this.clock += dt; if (this.phase !== 'ride') { this.turning = 0; this.digging = 0; } this.stand += ((up ? 0 : 1) - this.stand) * e(9);
    if (this.phase !== 'ride') this.lean += ((up ? 0 : .10) - this.lean) * e(7); this.dive += (clamp((was - this.v) / Math.max(dt, .001) * .006, -.06, .08) - this.dive) * e(8); this.spin = (this.spin + Math.sign(this.v) * Math.min(Math.abs(this.v), this.pace) * dt / this.frame.front.r) % (Math.PI * 2);
    this.gain += ((Math.abs(this.v) - Math.abs(was)) / Math.max(dt, .001) - this.gain) * e(10); this.bars = clamp((this.phase === 'ride' ? Math.atan(this.base * this.turning / Math.max(Math.abs(this.v), 1.2)) * smooth(2.4, 5, Math.abs(this.v)) + this.steer * (1 - smooth(2.4, 5, Math.abs(this.v))) : this.steer) - this.flick, -.44, .44); this.settleOn(dt); this.engine(dt); this.fillRider(); this.pose();
  }
  /** Works through six gears: the engine winds up, drops back and winds up again. Once it holds a steady speed it goes for a tall gear and settles down. */
  private engine(dt: number): void {
    if (this.asPillion) { this.rpm = this.load = 0; return; } const e = (k: number) => 1 - Math.exp(-k * dt), v = Math.abs(this.v) / (this.free * this.tune.top), on = this.phase === 'ride', pull = on && !this.leaving ? this.pull : 0, n = GEARS.length - 1, was = this.gear; this.shift = Math.max(0, this.shift - dt);
    const hard = pull > .3 && this.gain > 1.2; this.easy = pull > .1 && !hard && v > 2 ? this.easy + dt : 0;
    if (this.gear < n && (v > GEARS[this.gear] * .94 || (this.easy > .55 && v > GEARS[this.gear + 1] * .50))) { this.gear++; this.easy = 0; this.shift = .10; } else if (this.gear && (v < GEARS[this.gear - 1] * .56 || (hard && v < GEARS[this.gear - 1] * .80))) { this.gear--; this.shift = .07; }
    if (this.gear > was && hard) this.onShift?.(Math.min(1, .35 + v / 14));
    const soft = this.grip.loose, slip = (this.gear ? 0 : pull * .26 * (1 - smooth(1.2, 3.2, v))) + pull * soft * (.17 + .045 * Math.sin(this.clock * 9.1) + .03 * Math.sin(this.clock * 23)), want = on ? .13 + .82 * Math.min(1, v / GEARS[this.gear]) + slip : this.phase === 'parked' ? 0 : .13; this.rpm += (want - this.rpm) * e(this.shift ? 22 : 9); this.load += ((this.shift ? .30 : pull * (hard ? 1 : .42 + .40 * soft)) - this.load) * e(this.shift ? 30 : 9);
  }
  private get stirring(): boolean { return this.stand < .995 || Math.abs(this.lean - .10) > .001 || this.dive !== 0 && Math.abs(this.dive) > .0005; }

  private go(dt: number, r: Reins): void {
    let gas = r.gas, turn = r.turn, limit = Infinity; const inside = roomAt(this.x, this.z) !== 'outside'; if (r.gas || r.turn || r.to) this.route.length = 0; let to = r.to;
    let near = 9; if (this.route.length) { const q = this.navigate(dt); if (q) { to = q.to; limit = q.limit; near = q.near; } }
    if (to) [gas, turn] = this.aim(to, dt, [-1.5, 0, 1.5].some(o => roomAt(this.x + Math.sin(this.yaw) * o, this.z + Math.cos(this.yaw) * o) !== 'outside'), near); else { this.backing = this.blocked = this.dodge = 0; this.rear = false; }
    this.free = onStrip(this.x, this.z) ? FREE : 1 + (FREE - 1) * smooth(26, 54, this.x); this.on = surfaceAt(this.x, this.z); const G = this.grip, ground = GRIP[this.on], blend = 1 - Math.exp(-7 * dt); for (const k of ['top', 'push', 'drag', 'lean', 'loose'] as const) { const w = k === 'loose' ? 0 : GRIP.stone[k]; G[k] += (ground[k] + (w - ground[k]) * (this.on === 'water' ? 0 : this.tune.dirt) - G[k]) * blend; }
    const F = this.free, slow = inside || this.entering(), corner = 1 - .36 * Math.abs(turn) * smooth(3.5, 8, Math.abs(this.v)), top = Math.min(limit, slow ? r.fast ? PACE.roomFast : PACE.room : (r.fast ? PACE.fast : PACE.open) * F * G.top * (this.on === 'grass' && F > 1.5 ? .55 + .40 * this.tune.dirt : 1) * this.tune.top * corner), want = gas > 0 ? top * gas : PACE.back * gas; let rate = slow && this.v > top ? 15 : G.drag;
    if (r.brake || this.leaving) { gas = 0; rate = 19; } else if (gas > 0) rate = this.v < 0 ? 14 : this.v > want ? (slow || limit < Infinity ? 15 : Math.max(4.5, G.drag * 1.5)) : (r.fast ? 11 + 3 * (F - 1) : 8.5) * G.push * this.tune.push * (1 - .55 * this.v / PACE.fast / F / this.tune.top); else if (gas < 0) rate = this.v > .05 ? 16 : 4.5;
    const goal = r.brake || this.leaving || !gas ? 0 : want; this.pull = Math.min(1, Math.abs(gas)) * (this.v > want + .3 ? .25 : 1); this.v += clamp(goal - this.v, -rate * dt, rate * dt);
    // Walking pace: it goes where the bars point. Faster: he tips it over, and only the lean brings it round, so a turn builds up and fades instead of snapping in.
    const pace = Math.abs(this.v), wall = (roomAt(this.x, this.z) !== 'outside' || slow) ? LOCK.room : LOCK.open, P = PULL + (TRACK_PULL - PULL) * (this.free - 1) / (FREE - 1), lean = (G.lean + this.tune.lean) * (this.v < 0 ? .5 : 1) * (.70 + .30 * smooth(5, 13, pace)) /* nobody lays a bike down at walking pace */, lock = Math.min(wall, Math.atan(this.base * P * Math.tan(lean) / Math.max(.25, pace * pace))); this.steer += (turn * lock - this.steer) * (1 - Math.exp(-(turn ? 7 : 9) * dt));
    const over = clamp(Math.atan(pace * pace * Math.tan(turn * lock) / this.base / P), -lean, lean) * Math.sign(this.v || 1), quick = this.tune.quick, tip = clamp((over - this.lean) * (turn ? 8.5 : 7) * quick, -3.2 * quick, 3.2 * quick), k0 = 1 - Math.exp(-14 * dt); this.lean += tip * dt; const fast = smooth(2.4, 5, pace); this.flick += (clamp(tip * .055, -.12, .12) * fast - this.flick) * k0;
    this.turning = this.v * Math.tan(this.steer) / this.base * (1 - fast) + (pace > .5 ? P * Math.tan(this.lean) / pace : 0) * fast; const wander = G.loose * smooth(1, 4, pace) * (Math.sin(this.clock * 5.3) * .10 + Math.sin(this.clock * 8.9 + 1) * .07); this.turning += wander; this.slide += (clamp(this.turning * .13 * G.loose, -.24, .24) - this.slide) * k0; this.digging = G.loose * Math.min(1, pace / 3.5) * (this.on === 'water' ? 1.6 : 1) * (.45 + .55 * this.pull);
    const { x, z } = this, steps = Math.max(1, Math.ceil(pace * dt / .14)); for (let i = 0; i < steps; i++) this.move(dt / steps);   // short steps, so that it cannot jump through a wall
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
    const x0 = this.x, z0 = this.z, y0 = this.yaw, col = this.house.collisions, p = this.p; if (!this.v) return; { let [hx, hz] = this.heel; this.yaw = wrap(this.yaw + this.turning * dt); const way = this.yaw - this.slide; hx += Math.sin(way) * this.v * dt; hz += Math.cos(way) * this.v * dt; this.x = hx - Math.sin(this.yaw) * this.frame.rear.z; this.z = hz - Math.cos(this.yaw) * this.frame.rear.z; } /* the back wheel rolls straight on, the front one swings round it */ let nx = 0, nz = 0;
    for (let pass = 0; pass < 6; pass++) { let clear = true; for (const o of PROBES) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), px = p.x = this.x + s * o, pz = p.z = this.z + c * o; col.resolve(p, GIRTH); const dx = p.x - px, dz = p.z - pz; if (dx * dx + dz * dz < 1e-7) continue; clear = false; nx += dx; nz += dz; const k = o ? .8 : 1; this.x += dx * k; this.z += dz * k; this.yaw += (dx * c - dz * s) * o / (o * o + .3) * .5; } if (clear) break; }
    if (nx || nz) {
      if (this.overlap() > .05) { this.x = x0; this.z = z0; this.yaw = y0; this.v = clamp(this.v, -.3, .3); return; }
      const w = Math.sign(this.v), n = Math.hypot(nx, nz) || 1, s = Math.sin(this.yaw) * w, c = Math.cos(this.yaw) * w, into = -(s * nx + c * nz) / n, away = (c * nx - s * nz) / n, way = Math.abs(away) > .3 ? Math.sign(away) : Math.abs(this.steer) > .04 ? w * Math.sign(this.steer) : 0;
      if (into > .02) { this.away = Math.sign(away) || 1; const y = this.yaw; this.yaw = wrap(y + way * into * (1.4 + .35 * Math.abs(this.v)) * dt); if (this.overlap() > .08) this.yaw = y; } const got = ((this.x - x0) * s + (this.z - z0) * c) / Math.max(dt, .001); this.v = w * Math.min(Math.abs(this.v), Math.max(0, got) + .4);
    }
  }

  /* ================= looks ================= */
  private fillRider(): void {
    const r = this.rider, f = this.from, k = this.k, s = Math.sin(this.yaw), c = Math.cos(this.yaw), dx = f.x - this.x, dz = f.z - this.z; r.steer = this.bars; r.speed = Math.abs(this.v); r.k = smooth(.45, 1, k);
    if (k >= 1) { r.mount = undefined; r.x = this.x + s * this.place.saddle.z; r.z = this.z + c * this.place.saddle.z; r.y = this.y + Math.sin(this.pitch) * this.place.saddle.z; r.pitch = -this.pitch; r.yaw = this.yaw; r.roll = -this.lean; return; }
    // his feet stay on the ground until he is in the saddle
    const M = r.mount = mountPose(k, { x: dx * c - dz * s, z: dx * s + dz * c, yaw: wrap(f.yaw - this.yaw) }, this.place), on = M.hip; r.x = this.x + c * M.x + s * M.z; r.z = this.z - s * M.x + c * M.z; r.yaw = this.yaw + M.yaw; const g = groundAt(r.x, r.z); r.y = g + (this.y + Math.sin(this.pitch) * this.place.saddle.z - g) * on; r.pitch = -this.pitch * on; r.roll = -this.lean * smooth(.55, .75, k);
  }
  private pose(): void {
    const B = this.bones, i = this.first, { m, n } = this, body = B[i]; body.makeRotationY(this.yaw).multiply(m.makeRotationX(-this.pitch)).setPosition(this.x, this.y, this.z); if (!this.berth || this.phase !== 'parked') this.beam.matrix.copy(body).setPosition(this.x, this.y + .026, this.z); this.beam.matrixWorldNeedsUpdate = true;
    body.multiply(m.makeRotationZ(-this.lean)).multiply(m.makeRotationX(this.dive)); B[i + 1].copy(body).multiply(m.makeTranslation(this.frame.stem.x, this.frame.stem.y, this.frame.stem.z)).multiply(n.makeRotationAxis(this.frame.rake, this.bars)).multiply(m.makeTranslation(-this.frame.stem.x, -this.frame.stem.y, -this.frame.stem.z));
    B[i + 2].copy(B[i + 1]).multiply(m.makeTranslation(0, this.frame.front.r, this.frame.front.z)).multiply(n.makeRotationX(this.spin)).multiply(m.makeTranslation(0, -this.frame.front.r, -this.frame.front.z)); B[i + 3].copy(body).multiply(m.makeTranslation(0, this.frame.rear.r, this.frame.rear.z)).multiply(n.makeRotationX(this.spin)).multiply(m.makeTranslation(0, -this.frame.rear.r, -this.frame.rear.z));
    B[i + 4].copy(body).multiply(m.makeTranslation(this.frame.stand.x, this.frame.stand.y, this.frame.stand.z)).multiply(n.makeRotationX(1.35 * (1 - this.stand))).multiply(m.makeTranslation(-this.frame.stand.x, -this.frame.stand.y, -this.frame.stand.z));
  }
  /** The same parts for a bike in that state, somewhere else. */
  ghostly(B: THREE.Matrix4[], s: VehicleState, y: number, spin: number): void {
    const i = this.first, { m, n } = this; B[i].makeRotationY(s.yaw).setPosition(s.x, y, s.z).multiply(m.makeRotationZ(-s.roll)); B[i + 1].copy(B[i]).multiply(m.makeTranslation(this.frame.stem.x, this.frame.stem.y, this.frame.stem.z)).multiply(n.makeRotationAxis(this.frame.rake, s.steer)).multiply(m.makeTranslation(-this.frame.stem.x, -this.frame.stem.y, -this.frame.stem.z));
    B[i + 2].copy(B[i + 1]).multiply(m.makeTranslation(0, this.frame.front.r, this.frame.front.z)).multiply(n.makeRotationX(spin)).multiply(m.makeTranslation(0, -this.frame.front.r, -this.frame.front.z)); B[i + 3].copy(B[i]).multiply(m.makeTranslation(0, this.frame.rear.r, this.frame.rear.z)).multiply(n.makeRotationX(spin)).multiply(m.makeTranslation(0, -this.frame.rear.r, -this.frame.rear.z)); B[i + 4].copy(B[i]).multiply(m.makeTranslation(this.frame.stand.x, this.frame.stand.y, this.frame.stand.z)).multiply(n.makeRotationX(1.35)).multiply(m.makeTranslation(-this.frame.stand.x, -this.frame.stand.y, -this.frame.stand.z));
  }
  /** Room light, headlight and whether it can be seen at all. */
  light(night: number, seen: boolean): void { for (const q of this.meshes) q.visible = seen; this.house.sampleLamp(this.x, this.z, this.lamp).multiplyScalar(1.9).toArray(this.lit); this.beamU.uNight.value = night; const on = this.phase === 'ride' ? 1 : 0; this.beamU.uOn.value += (on - this.beamU.uOn.value) * .12; if (!this.berth) this.beam.visible = seen && night > .02 && this.beamU.uOn.value > .01;
    if (night < .02 || this.beamU.uOn.value < .01) return; const s = Math.sin(this.yaw), c = Math.cos(this.yaw); let d = .8; while (d < 6.4 && this.open(this.x + s * d, this.z + c * d)) d += .2; this.reach += (d - this.reach) * .3; this.beamU.uReach.value = this.reach; }
  /** Does the headlight get past this spot? */
  private open(x: number, z: number): boolean { if (shoreAt(x, z) < -WADE - .6) return false; for (const q of this.house.collisions.colliders) if (q.enabled && q.top === undefined && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) return false; return true; }
  /** Back to its place, unless he is on it. */
  tidy(): void { if (this.ridden) return; Object.assign(this, this.home, { v: 0 }); this.park(); this.pose(); this.cast(true); }
  dispose(): void { this.own.forEach(o => o.dispose()); for (const q of this.meshes) q.removeFromParent(); this.caster?.removeFromParent(); }
}
