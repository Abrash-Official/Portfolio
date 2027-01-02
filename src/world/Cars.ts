import { group, trim } from './Clusters';
import * as THREE from 'three';
import { MeshBatch } from './MeshBatch';
import type { Collider } from './CollisionSystem';
import type { HouseBuilder } from './HouseBuilder';
import type { Speedway } from './Speedway';
import type { Interactable } from './furniture';
import { CarBody } from './carKit';
import { CARS } from './carModels';
import type { CarModel } from './carModels';
import { chairsOf, furnish, liningOf, needle, steeringWheel, sweep, TILT, TRIMS, wheelAt } from './cockpit';
import type { Chair, Cockpit } from './cockpit';
import { BAYS } from './circuit';
import { BONE, groundAt, surfaceAt } from './layout';
import type { Surface } from './layout';
import { CARGLASS_FRAG, CARGLASS_VERT, CARSHADE_FRAG, CARSHADE_VERT, GHOST_FRAG, GHOST_VERT } from './shaders';
import { bounce, drive, GROUND } from '../race/drive';
import type { Body, Ground } from '../race/drive';
import type { VehicleState } from '../race/vehicle';
import type { Ride } from '../avatar/GhibliAvatar';
import type { Bike, Reins } from './Bike';

/** Each car is four rigid parts: body, two front wheels, and the back axle. */
const PARTS = 4, SLOTS = BONE.COUNT, clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** What moves on a car besides the state that is shared: its springs and wheels. */
interface Car extends Body { model: CarModel; i: number; y: number; pitch: number; roll: number; dive: number; spin: number; base: number; half: number; /** the steering wheel, from his hips */ grip: { y: number; z: number }; /** its seats, the driver's first */ chairs: Chair[]; /** its interior */ pit: Cockpit; boxes: Collider[]; /** the driver's door, and the one on the other side */ item: Interactable; other: Interactable | null; home: { x: number; z: number; yaw: number } }

/** All the cars of the showroom, in four draw calls, and the one that is being driven. */
export class Cars {
  readonly all: Car[]; /** the car he is in */ mine: Car | null = null; /** which of its seats: 0 is the driver's */ seat = 0; readonly rider: Ride = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, steer: 0, k: 1, speed: 0, pitch: 0 }; private leaving = false; private out = false; onParked: (() => void) | null = null; onBump: ((hard: number) => void) | null = null; onShift: ((hard: number) => void) | null = null; /** it has come to a stop and he wants to get out */ onOut: (() => void) | null = null;
  /** engine speed and pull, 0 to 1; gear; how much the tyres are slipping */ rpm = 0; load = 0; gear = 0; private shift = 0; slip = 0; on: Surface = 'stone';
  readonly group = new THREE.Group(); private readonly near: THREE.Object3D[] = []; private readonly own: { dispose(): void }[] = []; private readonly bones = Array.from({ length: SLOTS }, () => new THREE.Matrix4()); private readonly shadeAt: THREE.InstancedBufferAttribute; private readonly shadeK: THREE.InstancedBufferAttribute; private readonly wheel: THREE.Mesh[] = []; private readonly wheelBones = Array.from({ length: SLOTS }, () => new THREE.Matrix4()); private readonly shade: THREE.Mesh; private readonly fill: THREE.BufferGeometry; private readonly hull: THREE.BufferGeometry; private readonly parts: [number, number][] = []; private readonly hulls: [number, number][] = []; private readonly wheels: [[number, number], [number, number]][] = []; private bare = -1; private readonly kept: { at: number; was: ArrayLike<number> }[] = [];
  private readonly ghost: THREE.Mesh; private readonly ghostBones = Array.from({ length: SLOTS }, () => new THREE.Matrix4()); private readonly ghostU = { uBones: { value: this.ghostBones }, uCol: { value: new THREE.Vector3(.55, .92, 1) }, uA: { value: 0 } }; private readonly m = new THREE.Matrix4(); private readonly n = new THREE.Matrix4(); private readonly e = new THREE.Euler(); private readonly p = { x: 0, z: 0 }; /** 1: his car has moved, 2: any of them may have */ private moved = 2; private readonly grip: Ground = { grip: 1, drag: 0 };

  constructor(private readonly house: HouseBuilder, track: Speedway, private readonly bikes: Bike[]) {
    const U = track.uniforms, M = house.mats, keep = <T extends { dispose(): void }>(o: T): T => { this.own.push(o); return o; }, b = new MeshBatch(() => [1, 0, 0, 0]); this.all = CARS.map((model, i) => {
      const s = model.shape, k = new CarBody(b, s, model.paint, undefined, model.open ? null : liningOf(model.id)), from = b.fill.idx.length, edge = b.hull.idx.length; let pit!: Cockpit; b.withBone(i * PARTS, () => { k.shell(); if (!model.open) k.cabin(); model.draw(k); pit = furnish(k, model); }); (['fl', 'fr', 'rear'] as const).forEach((a, j) => b.withBone(i * PARTS + j + 1, () => model.wheels(k, a))); this.parts.push([from, b.fill.idx.length - from]); this.hulls.push([edge, b.hull.idx.length - edge]);
      const bay = BAYS[i], home = { x: bay.x, z: bay.z, yaw: Math.PI / 2 }, half = Math.max(...s.w.map(w => w[1])), boxes = Array.from({ length: 4 }, () => house.collisions.add(0, 0, 1, 1, 'car-' + model.id)), door = (id: string, label: string, seat: number): Interactable => { const q: Interactable = { id, kind: 'car', room: 'outside', label, spot: [0, 0], r: 1.35, anchor: [0, 1.5, 0], box: [0, 0, 0, 0, 0, 0], ref: `${i}:${seat}`, quiet: seat > 0 }; house.interactables.push(q); return q; }, item = door('car-' + model.id, `Drive the ${model.name}`, 0), chairs = chairsOf(model), other = chairs.length > 1 ? door('car-' + model.id + '-2', `Sit beside the driver in the ${model.name}`, 1) : null;
      return { model, i, ...home, v: 0, u: 0, w: 0, steer: 0, y: 0, pitch: 0, roll: 0, dive: 0, spin: 0, grip: wheelAt(model), chairs, pit, base: s.front.z - s.rear.z, half, boxes, item, other, home };
    });
    const own = { ...U, uBones: { value: this.bones } }, skin = (s: THREE.ShaderMaterial, uniforms: Record<string, THREE.IUniform>) => keep(new THREE.ShaderMaterial({ uniforms, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader, defines: { ...s.defines }, side: s.side })), glass = keep(new THREE.ShaderMaterial({ uniforms: own, vertexShader: CARGLASS_VERT, fragmentShader: CARGLASS_FRAG, transparent: true, depthWrite: false }));
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number, close: boolean) => { const x = trim(new THREE.Mesh(g, m), g === this.fill); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = order; this.group.add(x); if (close) this.near.push(x); return x; }; this.fill = keep(group(MeshBatch.geometry(b.fill), [...this.parts.map(p => p[0]), ...this.all.flatMap(c => c.pit.behind.flatMap(l => l.flatMap(([at, n]) => [at, at + n])))])); this.hull = keep(group(MeshBatch.geometry(b.hull), this.hulls.map(p => p[0]), true));
    add(this.fill, skin(M.fill, own), .36, false); add(this.hull, skin(M.hull, own), .36, true); add(keep(b.edgeGeometry()), skin(M.edge, own), .36, true); add(keep(MeshBatch.geometry(b.glass)), glass, 3.2, true);
    // shadows on the ground, and one patch of headlight
    const g = keep(new THREE.InstancedBufferGeometry()), list = () => new THREE.InstancedBufferAttribute(new Float32Array((CARS.length + bikes.length + 1) * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1]), 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.setAttribute('iAt', this.shadeAt = list()); g.setAttribute('iK', this.shadeK = list()); g.instanceCount = CARS.length + bikes.length + 1; this.shade = add(g, keep(new THREE.ShaderMaterial({ uniforms: { uNight: U.uNight }, vertexShader: CARSHADE_VERT, fragmentShader: CARSHADE_FRAG, transparent: true, depthWrite: false })), 1.9, false); house.group.add(this.shade);
    // the steering wheels and the needles of the dials: three bones for every car
    { const w = new MeshBatch(() => [1, 0, 0, 0]); CARS.forEach((m, i) => { const f = w.fill.idx.length, h = w.hull.idx.length, d = this.all[i].pit.dials; w.withBone(i * 3, () => steeringWheel(w, TRIMS[m.id].rim)); d.forEach((q, j) => { if (q) w.withBone(i * 3 + 1 + j, () => needle(w)); }); this.wheels.push([[f, w.fill.idx.length - f], [h, w.hull.idx.length - h]]); }); const u = { ...U, uBones: { value: this.wheelBones } }; this.wheel.push(add(keep(MeshBatch.geometry(w.fill)), skin(M.fill, u), .3, false), add(keep(MeshBatch.geometry(w.hull)), skin(M.hull, u), .3, false)); }
    this.ghost = add(this.fill.clone(), keep(new THREE.ShaderMaterial({ uniforms: this.ghostU, vertexShader: GHOST_VERT, fragmentShader: GHOST_FRAG, transparent: true, depthWrite: false })), 3.4, false); this.own.push(this.ghost.geometry); this.ghostBike = add(bikes[0].shape, this.ghost.material as THREE.Material, 3.4, false); this.ghost.visible = this.ghostBike.visible = false; this.veil = add(this.ghost.geometry, keep(new THREE.ShaderMaterial({ uniforms: this.ghostU, vertexShader: GHOST_VERT, fragmentShader: GHOST_FRAG, transparent: true, colorWrite: false })), 3.41, false); this.veil.visible = false;
    house.group.add(this.group); for (const c of this.all) { this.settle(c); this.park(c); } this.pose(this.all);
  }

  /* ================= in and out ================= */
  get driven(): boolean { return this.mine !== null; }
  get rush(): number { return this.mine ? Math.min(1, Math.abs(this.mine.v) / 44) : 0; }
  get travelling(): boolean { return false; }
  /** He sits at the wheel, so it does what he says. */
  get atWheel(): boolean { return !!this.mine && this.seat === 0; }
  /** On to the next free seat, as long as the car stands still. */
  swap(): Chair | null { const c = this.mine; if (!c || this.leaving || c.chairs.length < 2 || Math.abs(c.v) > .6) return null; this.seat = (this.seat + 1) % c.chairs.length; c.v = c.u = c.w = 0; this.rpm = this.load = 0; this.gear = 0; this.fillRider(); return c.chairs[this.seat]; }
  /** The seats that belong to a door: the one in front, and the second choice from there: the one behind it, or else the other one in front. */
  doorSeats(i: Interactable): { car: Car; first: number; then: number } { const [n, seat] = i.ref!.split(':').map(Number), car = this.all[n], s = Math.sign(car.chairs[seat].x), back = car.chairs.findIndex(q => q.row === 1 && Math.sign(q.x) === s && Math.abs(q.x) > .1); return { car, first: seat, then: back > 0 ? back : car.chairs.length > 1 ? 1 - seat : -1 }; }
  enter(i: number, seat = 0): void { const c = this.all[i]; this.mine = c; this.seat = Math.min(seat, c.chairs.length - 1); this.leaving = this.out = false; this.gear = 0; this.rpm = 0; this.moved = 2; this.house.collisions.setEnabled('car-' + c.model.id, false); c.v = c.u = c.w = 0; this.fillRider(); }
  /** Brakes to a stop first; then he steps out by himself. */
  exit(): void { if (this.mine) this.leaving = true; }
  get stopping(): boolean { return this.leaving; }
  /** He is out, wherever the car happens to be. */
  drop(): [number, number, number] | null { const c = this.mine; if (!c) return null; this.mine = null; this.leaving = false; c.v = c.u = c.w = 0; c.steer *= .4; this.park(c); this.moved = 2; this.onParked?.(); const l = Math.sign(c.chairs[this.seat].x) || Math.sign(c.model.seat.x) || 1, [x, z] = this.side(c, l); return [x, z, c.yaw]; }
  /** Sends the parked cars for which `away` holds back to their places in the showroom, and says how many there were. */
  tidy(away: (x: number, z: number, c: { home: { x: number; z: number } }) => boolean = () => true): number { let n = 0; for (const c of this.all) if (c !== this.mine && away(c.x, c.z, c)) { Object.assign(c, c.home, { v: 0, u: 0, w: 0, steer: 0 }); this.settle(c); this.park(c); n++; } if (n) { this.moved = 2; this.onParked?.(); } return n; }
  /** Parks one that nobody sits in somewhere else. */
  bring(id: string, x: number, z: number, yaw: number): boolean { const c = this.all.find(q => q.model.id === id); if (!c || c === this.mine) return false; Object.assign(c, { x, z, yaw, v: 0, u: 0, w: 0, steer: 0 }); this.settle(c); this.park(c); this.moved = 2; this.onParked?.(); return true; }
  /** Puts it down somewhere else, standing still. */
  put(x: number, z: number, yaw: number): void { const c = this.mine; if (c) { Object.assign(c, { x, z, yaw, v: 0, u: 0, w: 0, steer: 0 }); this.settle(c); } }
  /** Free ground beside a car, on its left (1) or its right (-1) if possible. */
  private side(c: Car, l = Math.sign(c.model.seat.x) || 1): [number, number] { const s = Math.sin(c.yaw), q = Math.cos(c.yaw), col = this.house.collisions, d = c.half + .48; for (const [a, f] of [[l, .1], [-l, .1], [l, .9], [-l, .9], [l, -.9], [-l, -.9], [0, 1], [0, -1]]) { const x = c.x + q * a * d + s * (a ? f : f * 2.95), z = c.z - s * a * d + q * (a ? f : f * 2.95); if (col.free(x, z, .27)) return [x, z]; } return [c.x + q * d, c.z - s * d]; }
  private park(c: Car): void {
    const s = Math.sin(c.yaw), q = Math.cos(c.yaw), l = (c.model.shape.z1 - c.model.shape.z0) / 2, mid = (c.model.shape.z1 + c.model.shape.z0) / 2, id = 'car-' + c.model.id, r = Math.abs(s * q) > .2 ? c.half * .86 : c.half; c.boxes.forEach((b, i) => { const o = mid + (i - 1.5) / 1.5 * (l - r), x = c.x + s * o, z = c.z + q * o; b.x0 = x - r; b.x1 = x + r; b.z0 = z - r; b.z1 = z + r; });
    this.house.collisions.setEnabled(id, true); const hx = Math.abs(s) * l + Math.abs(q) * c.half, hz = Math.abs(q) * l + Math.abs(s) * c.half, g = groundAt(c.x, c.z), l0 = Math.sign(c.model.seat.x) || 1, k = .45; for (const [i, w] of [[c.item, l0], [c.other, -l0]] as const) { if (!i) continue; const [x, z] = this.side(c, w), here = i === c.item || ((x - c.x) * q - (z - c.z) * s) * w > .3; i.r = here ? 1.35 : 0; /* no room to open that door */ i.spot[0] = x; i.spot[1] = z; i.anchor[0] = c.x + (x - c.x) * k; i.anchor[1] = g + 1.42; i.anchor[2] = c.z + (z - c.z) * k; i.box = i === c.item ? [c.x - hx, g, c.z - hz, c.x + hx, g + 1.3, c.z + hz] : [0, -9, 0, 0, -9, 0]; }
  }

  /* ================= driving ================= */
  /** `held`: on the grid, waiting for the lights. */
  update(dt: number, r: Reins, held: boolean): void {
    const c = this.mine; if (!c) return; if (this.seat) { r.gas = r.turn = 0; r.to = null; r.brake = true; } let gas = r.gas, turn = r.turn; if (r.to) { const d = wrap(Math.atan2(r.to[0], r.to[1]) - c.yaw), m = Math.min(1, Math.hypot(r.to[0], r.to[1])); gas = Math.abs(d) > 2.4 && Math.abs(c.v) < 4 ? -m * .7 : m * (Math.abs(d) > 1 ? .55 : 1); turn = gas < 0 ? -clamp(d * 1.7, -1, 1) : clamp(d * 1.7, -1, 1); }
    this.on = surfaceAt(c.x, c.z); const G = GROUND[this.on] ?? GROUND.stone, k = 1 - Math.exp(-8 * dt); this.grip.grip += (G.grip - this.grip.grip) * k; this.grip.drag += (G.drag - this.grip.drag) * k; const was = c.v, steps = Math.max(1, Math.ceil(Math.hypot(c.v, c.u) * dt / .28)), h = dt / steps, stop = this.leaving || held; let hit = 0;
    for (let i = 0; i < steps; i++) { drive(c, c.model.drive, { gas: stop ? 0 : gas, turn: held ? 0 : turn, hand: r.brake && !held, fast: r.fast }, this.grip, c.base, h); if (stop) { c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 24 * h); c.u *= Math.exp(-6 * h); } hit = Math.max(hit, this.touch(c)); }
    c.yaw = wrap(c.yaw); if (hit > 1.6) this.onBump?.(Math.min(1, hit / 14)); const e = (q: number) => 1 - Math.exp(-q * dt), a = (c.v - was) / Math.max(dt, .001); c.dive += (clamp(-a * .0022, -.030, .035) - c.dive) * e(7); c.roll += (clamp(c.w * c.v * .0032, -.055, .055) * (c.model.open ? .3 : 1) - c.roll) * e(6); c.spin = (c.spin + c.v * dt / c.model.shape.front.r) % (Math.PI * 2);
    const slide = clamp((Math.abs(c.u) - 1.1) / 5, 0, 1), burn = gas > 0 && Math.abs(c.v) < 7 && r.fast && !stop ? .5 * (1 - Math.abs(c.v) / 7) : 0, lock = gas < 0 && c.v > 9 ? .3 : 0; this.slip += (Math.max(slide, burn, lock, r.brake && Math.abs(c.v) > 4 ? .6 : 0) - this.slip) * e(9); this.settle(c, dt); this.engine(dt, stop ? 0 : Math.max(0, gas), held && gas > 0); this.fillRider(); this.moved ||= 1; if (this.leaving && Math.hypot(c.v, c.u) < .15 && !this.out) { this.out = true; this.onOut?.(); }
  }
  /** Three circles along its length keep it out of things. */
  private touch(c: Car): number {
    const s = c.model.shape, col = this.house.collisions, p = this.p, r = Math.min(c.half, .98), l = Math.max(.1, (s.z1 - s.z0) / 2 - r), mid = (s.z1 + s.z0) / 2; let hard = 0; for (const o of [mid + l, mid - l, mid]) { const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), x = p.x = c.x + sy * o, z = p.z = c.z + cy * o; col.resolve(p, r); const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < 1e-4) continue; c.x += dx; c.z += dz; hard = Math.max(hard, bounce(c, dx / d, dz / d, o)); } return hard;
  }
  /** All four wheels on the ground. */
  private settle(c: Car, dt = 0): void { const s = c.model.shape, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), f = groundAt(c.x + sy * s.front.z, c.z + cy * s.front.z), b = groundAt(c.x + sy * s.rear.z, c.z + cy * s.rear.z), y = (f * -s.rear.z + b * s.front.z) / c.base, p = Math.atan((f - b) / c.base), k = dt ? 1 - Math.exp(-18 * dt) : 1; c.y += (y - c.y) * k; c.pitch += (p - c.pitch) * k; }
  private engine(dt: number, pull: number, rev: boolean): void {
    const c = this.mine!, h = c.model.drive, e = (k: number) => 1 - Math.exp(-k * dt), v = Math.abs(c.v), top = (g: number) => h.top * 1.03 * Math.pow((g + 1) / h.gears, .82), was = this.gear; this.shift = Math.max(0, this.shift - dt); if (this.gear < h.gears - 1 && v > top(this.gear) * (pull > .6 ? .95 : .72)) { this.gear++; this.shift = .11; } else if (this.gear && v < top(this.gear - 1) * (pull > .6 ? .78 : .55)) { this.gear--; this.shift = .06; } if (this.gear > was && pull > .5) this.onShift?.(.4 + .6 * this.rush);
    const want = rev ? .72 + .12 * Math.sin(performance.now() * .011) : .10 + .88 * Math.min(1, v / top(this.gear)) + (this.gear ? 0 : pull * .22 * Math.max(0, 1 - v / 6)); this.rpm += (Math.min(1, want) - this.rpm) * e(this.shift ? 20 : rev ? 6 : 10); this.load += ((this.shift ? .25 : rev ? .6 : pull) - this.load) * e(this.shift ? 30 : 9);
  }
  /** The seat, in the world: where his hips are, and how the car tips him. */
  private fillRider(): void { const c = this.mine!, r = this.rider, q = c.chairs[this.seat], sy = Math.sin(c.yaw), cy = Math.cos(c.yaw); r.x = c.x + cy * q.x + sy * q.z; r.z = c.z - sy * q.x + cy * q.z; r.y = c.y + Math.sin(c.pitch) * q.z; r.yaw = c.yaw; r.pitch = -c.pitch + c.dive; r.roll = c.roll; r.steer = c.steer; r.speed = c.model.open ? Math.abs(c.v) : 0; r.car = this.cab; const w = c.grip; const T = TRIMS[c.model.id].rim; this.cab.y = q.y; this.cab.back = q.back; this.cab.hy = w.y; this.cab.hz = w.z; this.cab.turn = this.seat ? 0 : this.wheelTurn; this.cab.wheel = this.seat === 0; this.cab.legs = q.legs; this.cab.r = T.r; this.cab.thick = T.yoke ? .0165 : T.t; }
  private readonly cab = { back: .4, y: 0, hy: 0, hz: 0, turn: 0, wheel: true, legs: .8, r: .165, thick: .0165 };
  /** Seen through his eyes, the seat he leans against is taken out of the picture: it would be all there is to see on either side. */
  set inside(on: boolean) {
    const want = on && this.mine ? this.mine.i * 8 + this.seat : -1; if (want === this.bare) return; const x = this.fill.index!, a = x.array as Uint32Array; for (const { at, was } of this.kept) { a.set(was, at); x.addUpdateRange(at, was.length); } this.kept.length = 0; this.bare = want;
    if (want >= 0) for (const [at, n] of this.mine!.pit.behind[this.seat]) { this.kept.push({ at, was: a.slice(at, at + n) }); a.fill(0, at, at + n); x.addUpdateRange(at, n); } x.needsUpdate = true;
  }
  /** How far the steering wheel is turned: more than the road wheels, as in a real car. */
  get wheelTurn(): number { return this.mine && !this.seat ? clamp(this.mine.steer * 3.4, -1.7, 1.7) : 0; }
  state(out: VehicleState): VehicleState { const c = this.mine!; out.kind = c.model.id; out.x = c.x; out.z = c.z; out.yaw = c.yaw; out.v = c.v; out.steer = c.steer; out.roll = c.roll; return out; }

  /* ================= looks ================= */
  private write(B: THREE.Matrix4[], i: number, s: CarModel['shape'], c: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; dive: number; steer: number; spin: number }): void {
    const o = i * PARTS, { m, n } = this, base = m.makeRotationFromEuler(this.e.set(-c.pitch, c.yaw, 0, 'YXZ')).setPosition(c.x, c.y, c.z); B[o].copy(base).multiply(n.makeRotationFromEuler(this.e.set(c.dive, 0, c.roll, 'YXZ')));
    for (const [j, w, x] of [[1, s.front, s.front.x], [2, s.front, -s.front.x], [3, s.rear, 0]] as const) B[o + j].copy(base).multiply(n.makeTranslation(x, w.r, w.z)).multiply(n.makeRotationFromEuler(this.e.set(c.spin * s.front.r / w.r, j < 3 ? c.steer : 0, 0, 'YXZ'))).multiply(n.makeTranslation(-x, -w.r, -w.z));
  }
  private pose(list: Car[]): void { for (const c of list) { this.write(this.bones, c.i, c.model.shape, c); const s = c.model.shape; this.shadeAt.setXYZW(c.i, c.x + .10, c.y + .032, c.z - .16, c.yaw); this.shadeK.setXYZW(c.i, c.half + .42, (s.z1 - s.z0) / 2 + .42, 0, Math.tan(c.pitch)); } this.shadeAt.needsUpdate = this.shadeK.needsUpdate = true; }
  private haunted: Bike | null = null; private readonly panes = new Map<string, THREE.BufferGeometry>();
  /** One bike out of the many that share a geometry: the same points, but only its own triangles. */
  private pane(b: Bike): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(b.shape.attributes)) g.setAttribute(k, v); g.setIndex(b.shape.index); g.setDrawRange(...b.range); this.panes.set(b.id, g); this.own.push(g); return g; }
  /** Shows the ghost of a vehicle in this state, or hides it with null. */
  haunt(s: VehicleState | null, dt: number): void {
    const bike = s && this.bikes.find(b => b.id === s.kind), i = s && !bike ? CARS.findIndex(c => c.id === s.kind) : -1, g = this.ghost, u = this.ghostU.uA; g.visible = i >= 0; this.ghostBike.visible = !!bike; this.veil.visible = g.visible || !!bike; if (!s || !bike && i < 0) { u.value = 0; return; } u.value += (1 - u.value) * (1 - Math.exp(-3 * dt)); const y = groundAt(s.x, s.z), r = bike ? bike.frame.front.r : CARS[i].shape.front.r; this.spun = (this.spun + s.v * dt / r) % (Math.PI * 2);
    if (bike) { if (this.haunted !== bike) { this.haunted = bike; this.ghostBike.geometry = this.panes.get(bike.id) ?? this.pane(bike); } bike.ghostly(this.ghostBones, s, y, this.spun); } else { const [from, n] = this.parts[i]; g.geometry.setDrawRange(from, n); this.write(this.ghostBones, i, CARS[i].shape, { ...s, y, pitch: 0, dive: 0, spin: this.spun }); } this.veil.geometry = bike ? this.ghostBike.geometry : g.geometry;
  }
  private readonly pyramid = new THREE.Frustum(); private readonly ball = new THREE.Sphere(new THREE.Vector3(), 4); private spun = 0; private readonly ghostBike: THREE.Mesh; /** the ghost's depth alone, so that the motion blur knows where it is */ private readonly veil: THREE.Mesh;
  /** Draws from the first to the last car that is in the picture: on the road that is mostly his own alone, out of eleven. */
  private choose(): boolean {
    let a = 99, z = -1; for (const c of this.all) { if (c !== this.mine) { this.ball.center.set(c.x, c.y + .7, c.z); if (!this.pyramid.intersectsSphere(this.ball)) continue; } a = Math.min(a, c.i); z = c.i; }
    if (z < 0) { this.fill.setDrawRange(0, 0); this.hull.setDrawRange(0, 0); return this.ghost.visible || this.ghostBike.visible; } for (const [g, p] of [[this.fill, this.parts], [this.hull, this.hulls]] as const) g.setDrawRange(p[a][0], p[z][0] + p[z][1] - p[a][0]); return true;
  }
  /** What is drawn from here. `detail`: close enough for ink, glass and shadows. */
  render(camera: THREE.PerspectiveCamera, visible: boolean, detail: boolean, night: number): void {
    this.pyramid.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const out = !!this.mine || this.all.some(c => c.x < 54); /* the one he is in is always there, wherever he looks */ detail ||= out; visible = visible && camera.position.x > 24 || out; this.group.visible = visible && this.choose(); this.shade.visible = visible && detail && (this.group.visible || this.bikes.some(b => b.x > 54)); this.bikes.forEach((b, i) => { const k = CARS.length + i, r = b.ridden || b.x < 54 ? 0 : 1; this.shadeAt.setXYZW(k, b.x + .05, b.y + .030, b.z - .08, b.yaw); this.shadeK.setXYZW(k, r * .60, r * 1.22, r ? 0 : 1, 0); }); if (this.moved) { this.pose(this.moved > 1 ? this.all : [this.mine!]); this.moved = 0; } for (const o of this.near) o.visible = detail; const c = this.mine, by = camera.position; this.wheel.forEach((w, j) => { w.visible = this.group.visible && (!!c || this.all.some(q => (q.x - by.x) ** 2 + (q.z - by.z) ** 2 < 42)); if (c) w.geometry.setDrawRange(...this.wheels[c.i][j]); else w.geometry.setDrawRange(0, Infinity); });
    if (this.wheel[0].visible) for (const q of c ? [c] : this.all) this.hang(q);
    const k = CARS.length + this.bikes.length; if (c && night > .02) { const z = c.model.shape.z1; this.shadeAt.setXYZW(k, c.x + Math.sin(c.yaw) * z, c.y + .04, c.z + Math.cos(c.yaw) * z, c.yaw); this.shadeK.setXYZW(k, 7.5, 11, 1, 0); } else this.shadeK.setXYZW(k, 0, 0, 1, 0); this.shadeK.needsUpdate = this.shadeAt.needsUpdate = true;
  }
  /** The steering wheel turns against the sign of the road wheels: seen from his seat, to the right is clockwise. The needles follow engine and speed. */
  private hang(c: Car): void {
    const B = this.wheelBones, body = this.bones[c.i * PARTS], q = c.model.seat, w = c.grip, { n } = this, on = c === this.mine && !this.seat; B[c.i * 3].copy(body).multiply(n.makeTranslation(q.x, q.y + w.y, q.z + w.z)).multiply(n.makeRotationFromEuler(this.e.set(TILT, 0, 0))).multiply(n.makeRotationZ(-clamp(c.steer * 3.4, -1.7, 1.7)));
    c.pit.dials.forEach((d, j) => { if (d) B[c.i * 3 + 1 + j].copy(body).multiply(n.makeTranslation(d.x, d.y, d.z)).multiply(n.makeRotationFromEuler(this.e.set(d.tilt, Math.PI, 0, 'YXZ'))).multiply(n.makeRotationZ(-sweep(on ? j ? Math.abs(c.v) / (c.model.drive.top * 1.08) : this.rpm : 0))).multiply(n.makeScale(d.r, d.r, d.r)); });
  }
  /** Keeps his eyes under the roof, and returns how much room there was above them. */
  duck(eye: THREE.Vector3): number { const c = this.mine, roof = c?.pit.roof; if (!c || !roof) return 9; const dx = eye.x - c.x, dz = eye.z - c.z, s = Math.sin(c.yaw), q = Math.cos(c.yaw), up = c.y + roof(dx * q - dz * s, dx * s + dz * q) - eye.y; if (up < .09) eye.y -= .09 - up; return up; }
  /** Where the body of the car he is in is, for its mirrors. */
  get body(): THREE.Matrix4 { return this.bones[this.mine!.i * PARTS]; }
  dispose(): void { this.own.forEach(o => o.dispose()); this.group.removeFromParent(); this.shade.removeFromParent(); }
}
