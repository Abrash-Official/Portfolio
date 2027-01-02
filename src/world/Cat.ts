import * as THREE from 'three';
import type { HouseBuilder } from './HouseBuilder';
import type { Pathfinder } from './Pathfinder';
import type { Interactable } from './furniture';
import { CatRig } from './catBody';
import type { CatSlot } from './catSkin';
import type { CatId, CatLook } from './catLooks';
import type { PoseName } from './catBody';
import { BOWLS, CAT_BED, DOORS, GATE, ROOMS, ROOM_IDS, groundAt, roomAt, shoreAt } from './layout';
import type { RoomId } from './layout';

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, between = (a: number, b: number): number => a + Math.random() * (b - a), pick = <T>(l: T[]): T => l[Math.floor(Math.random() * l.length)];

/** What the cat needs to know about the visitor. */
export interface Him { x: number; z: number; yaw: number; v: number; seat: string; riding: boolean; /** in a car */ driving: boolean; bike: { x: number; z: number; yaw: number; v: number; /** the bike as it stands and leans, and the seat behind him */ at: THREE.Matrix4; seat: { y: number; z: number } }; /** where a cat lies that he carries */ arms: THREE.Matrix4 }
export type CatSound = 'meow' | 'purr' | 'eat' | 'drink' | 'flap' | 'hop';
/** What a cat knows about the others. */
export interface Pack { readonly all: Cat[]; readonly map: Pathfinder; readonly ignore: Set<string> }
/** Somewhere to jump up to, and where to jump from. */
export interface Perch { x: number; z: number; y: number; from: [number, number]; yaw?: number; poses: PoseName[] }
type Step = { go: [number, number]; pace?: number } | { leap: Perch | [number, number] } | { pose: PoseName; time: number; face?: number | 'him'; tick?: (dt: number) => void; end?: () => void };

const BED: Perch = { x: CAT_BED[0], z: CAT_BED[1], y: .138, from: [4.02, 6.12], poses: ['sleep'] };
const SOFA: Perch = { x: .72, z: 2.13, y: .525, from: [.74, 1.42], yaw: Math.PI, poses: ['loaf', 'sit', 'groom', 'sleep'] };
const CUSHION: Perch = { x: -2.35, z: -8.3, y: .175, from: [-2.95, -7.75], poses: ['loaf', 'sit', 'sleep'] }, BENCH: Perch = { x: 11.9, z: -6.6, y: .505, from: [11.2, -6.6], yaw: -Math.PI / 2, poses: ['loaf', 'sit', 'groom', 'sleep'] };
const PERCHES: Perch[] = [SOFA, { x: -4.55, z: 6.0, y: .445, from: [-4.5, 5.35], poses: ['sit', 'groom'] }, { x: -3.0, z: 6.95, y: .445, from: [-2.35, 6.9], poses: ['sit'] }, BENCH, CUSHION];
/** Where each of them starts the day, and likes to sleep: on something, or on the ground at that spot. */
const HOME: Record<CatId, Perch | [number, number]> = { tux: BED, ginger: SOFA, smokey: CUSHION, patches: BENCH, mocha: [4.3, 10.4] };
/** Where the others wait while one is at the bowls. */
const QUEUE: [number, number][] = [[3.9, 4.6], [3.7, 5.9], [3.2, 5.2], [3.1, 6.5], [4.0, 4.0]];
/** The back of the motorbike's seat, in the bike's own frame. */
const NOSE = .44, /** from its middle to a bowl it eats from */ REACH = .335;

/** One of the cats of the house. Left alone it wanders through every room and the garden, eats, drinks, washes and sleeps. Asked to, it follows the visitor, even onto the motorbike. */
export class Cat {
  x = 0; z = 0; y = 0; yaw = -2.4; v = 0; following = false; aboard = false; /** in his arms */ held = false; /** hungry, but another one is at the bowls */ queue = false; readonly size: number; readonly rig = new CatRig(); readonly item: Interactable;
  onSay: ((what: CatSound, x: number, z: number) => void) | null = null; /** it began or stopped following by itself */ onChange: (() => void) | null = null;
  private plan: Step[] = []; private t = 0; private route: number[] = []; private pace = 1; private perch: Perch | null = null; private hop: { x0: number; z0: number; y0: number; x1: number; z1: number; y1: number; T: number; t: number; h: number; bike: boolean; to: Perch | null } | null = null; private ready = 0;
  private hunger = .2; private thirst = .2; private sleepy = 0; private wary = 0; private fond = 0; private still = 0; private chasing = false; private replan = 0; private chat = 20; private tilt = 0; private duck = false; private chew = 0; private gone = 0; private glance = 0; /** being stroked in his arms */ private cosy = 0; private gaze = 0; private last: PoseName = 'sit'; private gateWas = false; private dodge = 0; /** the side of him it walks on, and where it settled when he stopped */ private hand = 1; private spotAt: [number, number] | null = null;
  private readonly map: Pathfinder; private readonly ignore: Set<string>; private readonly nap: Perch | [number, number]; /** its shadow on the ground: where, how wide and long, how dark */ readonly blob = { y: 0, w: .2, l: .36, a: .4 }; private readonly pet = { x: 0, z: 0 }; private late = 0; private lifted = 0; private readonly was = new THREE.Vector3(); private readonly wasQ = new THREE.Quaternion(); private readonly q = new THREE.Quaternion(); private readonly p2 = new THREE.Vector3(); private readonly lamp = new THREE.Vector3(); private readonly p = { x: 0, z: 0 }; private readonly s = new THREE.Vector3(); private readonly m = new THREE.Matrix4();

  constructor(private readonly house: HouseBuilder, private readonly pack: Pack, readonly look: CatLook, readonly slot: CatSlot, readonly n: number) {
    this.size = look.size; this.map = pack.map; this.ignore = pack.ignore; this.nap = HOME[look.id]; house.pets.push(this.pet);
    this.item = { id: 'cat-' + look.id, kind: 'cat', room: 'living', label: look.name, ref: String(n), spot: [0, 0], r: .85, anchor: [0, .7, 0], box: [0, 0, 0, 0, 0, 0] }; house.interactables.push(this.item);
    const at = this.nap; if (Array.isArray(at)) { [this.x, this.z] = at; this.y = groundAt(this.x, this.z); this.yaw = -.5; } else { this.perch = at; this.x = at.x; this.z = at.z; this.y = at.y; this.yaw = at.yaw ?? -2.4; }
    if (n) { const pose = (['sit', 'loaf', 'loaf', 'sleep', 'sit'] as PoseName[])[n] ?? 'sit'; this.rig.snap(pose); this.hunger = .1 + .13 * n; this.thirst = .15 * n; this.sleepy = .15 * n; this.chat = 20 + 17 * n; this.plan = [{ pose, time: 8 + 6 * n }]; if (this.perch) this.plan.push({ leap: this.perch.from }); } else { this.hunger = .95; this.thirst = .8; this.rig.snap('sit'); this.plan = [{ pose: 'sit', time: 3.6 }, { pose: 'stretch', time: 2.0 }, ...this.meal()]; }
    this.place(); this.rig.update(.016);
  }
  /** Is another cat on it, or on its way there? */
  private taken(p: Perch): boolean { return this.pack.all.some(c => c !== this && (c.perch === p || c.hop?.to === p || c.plan.some(s => 'leap' in s && s.leap === p))); }
  /** Somebody else is at the bowls. */
  private get served(): boolean { return this.pack.all.some(c => c !== this && c.dining); }
  /** Its place among those who follow him: 0 walks at his side, the others around and behind. */
  private get rank(): number { let r = 0; for (const c of this.pack.all) { if (c === this) return r; if (c.following && !c.held) r++; } return r; }

  /** Up into his arms. */
  pickUp(): void { this.place(); this.rig.root.decompose(this.was, this.wasQ, this.s); this.held = true; this.lifted = 0; this.hop = null; this.aboard = false; this.perch = null; this.spotAt = null; this.plan.length = 0; this.route.length = 0; this.v = this.t = this.fond = this.tilt = this.still = 0; this.queue = false; this.say('meow'); }
  /** Down again: it jumps to a free spot in front of him. Returns false if there is none that is dry. */
  putDown(him: { x: number; z: number; yaw: number }): boolean {
    let to: [number, number] | null = null; for (const d of [.62, .85, .45]) { for (const a of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const x = him.x + Math.sin(him.yaw + a) * d, z = him.z + Math.cos(him.yaw + a) * d; if (shoreAt(x, z) > .6 && roomAt(x, z) === roomAt(him.x, him.z) && this.house.collisions.free(x, z, .15)) { to = [x, z]; break; } } if (to) break; } if (!to) return false;
    this.held = false; const e = this.rig.root.elements; this.x = e[12]; this.y = e[13]; this.z = e[14]; this.yaw = him.yaw; this.leap(to); this.wary = 14; this.plan = this.following ? [] : [{ pose: 'sit', time: 5, face: 'him' }]; this.t = 0; return true;
  }

  /* ================= what the visitor can ask of it ================= */
  /** Come along, or go back to doing cat things. */
  setFollowing(on: boolean): void { if (on === this.following) return; this.following = on; this.plan.length = 0; this.route.length = 0; this.t = this.still = this.replan = 0; this.chasing = on; this.spotAt = null; this.wary = 14; if (on) this.say('meow'); else if (!this.aboard && !this.perch) this.plan = [{ pose: 'sit', time: 4, face: 'him' }]; this.onChange?.(); }
  /** He wants something from it: sit down and wait for him. */
  wait(): void { if (this.following || this.held || this.hop || this.aboard || this.perch) return; this.plan = [{ pose: 'sit', time: 14, face: 'him' }]; this.route.length = 0; this.t = 0; this.wary = 14; }
  stroke(): void { if (this.aboard || this.hop) return; if (this.held) { this.say('purr'); this.cosy = 3; return; } this.fond = 3.2; this.route.length = 0; this.wary = 16; this.sleepy = 0; this.say('purr'); }
  /** He is about to sit down here: off you get, and no jumping up either. */
  shoo(x: number, z: number): void { const s = this.plan.find(q => 'leap' in q && !Array.isArray(q.leap)) as { leap: Perch } | undefined, at = this.perch ?? s?.leap; if (!at || at === SOFA || this.hop || Math.hypot(at.x - x, at.z - z) > .55) return; this.plan = this.perch ? [{ leap: this.down() }] : []; this.route.length = 0; this.t = 0; }
  /** Called to the bowls: the first one eats, the others wait their turn. */
  dinner(): void { if (this.aboard || this.hop || this.held) return; this.hunger = Math.max(this.hunger, .9); this.thirst = Math.max(this.thirst, .7); if (this.served) { if (!this.following) { this.queue = true; if (this.rig.pose !== 'sleep') { this.plan = this.perch ? [{ leap: this.perch.from }] : []; this.route.length = 0; this.t = 0; } } } else { this.queue = false; this.plan = this.meal(true); this.route.length = 0; this.t = 0; } this.say('meow'); }
  get asleep(): boolean { return this.rig.pose === 'sleep'; }
  /** Set down beside him, e.g. after he has used a room button. */
  bring(x: number, z: number, yaw: number): void {
    if (this.held) return; this.hop = null; this.aboard = false; this.perch = null; this.spotAt = null; this.plan.length = 0; this.route.length = 0; this.v = this.fond = this.still = 0; this.chasing = false;
    for (const [a, d] of [[2.5, .95], [-2.5, .95], [Math.PI, 1], [1.6, .9], [-1.6, .9], [.9, 1], [-.9, 1], [2.9, 1.5], [-2.9, 1.5]]) { const qx = x + Math.sin(yaw + a) * d, qz = z + Math.cos(yaw + a) * d; if (roomAt(qx, qz) === roomAt(x, z) && this.house.collisions.free(qx, qz, .17) && !this.pack.all.some(c => c !== this && !c.held && Math.hypot(c.x - qx, c.z - qz) < .45)) { this.x = qx; this.z = qz; break; } this.x = x + Math.sin(yaw) * .7; this.z = z + Math.cos(yaw) * .7; } this.y = groundAt(this.x, this.z); this.yaw = yaw; this.rig.snap('stand'); this.place();
  }

  /* ================= every frame ================= */
  update(dt: number, him: Him): void {
    this.mount = him.bike; if (this.held) { this.cradled(dt, him); return; }
    { const far = Math.hypot(him.x - this.x, him.z - this.z); this.late += dt; if (far > 26 && !this.aboard && this.late < .1) return; dt = Math.min(this.late, .12); this.late = 0; }   // nobody sees it from there: now and then is enough
    const { rig, house } = this, d = Math.hypot(him.x - this.x, him.z - this.z), x0 = this.x, z0 = this.z, yaw0 = this.yaw; this.hunger += dt / 110; this.thirst += dt / 90; this.sleepy += dt / 230; this.wary -= dt; rig.busy = 0; rig.look.yaw = rig.look.pitch = 0; this.duck = false; this.dodge -= dt;
    if (house.gate.open !== this.gateWas) { this.gateWas = house.gate.open; if (this.route.length) this.reroute(); }
    if (this.aboard) this.ride(him); else if (this.hop) this.fly(dt, him); else if (this.fond > 0) this.enjoy(dt, him); else { this.shun(him); if (this.dodge > 0) this.run(dt, him); else { if (this.following) this.follow(dt, him, d); else this.think(him, d); this.run(dt, him); } }
    if (!this.aboard && !this.hop) { this.flaps(); this.yield(dt, him); }
    this.chat -= dt; if (this.chat < 0) { this.chat = between(40, 110); if (d < 5 && !this.asleep && !this.aboard) this.say('meow'); }
    // the legs go by how it really moves, pushed aside or not
    const moved = Math.hypot(this.x - x0, this.z - z0) / Math.max(dt, .001); rig.speed += ((this.aboard || this.hop ? 0 : Math.min(moved, 7)) / this.size - rig.speed) * (1 - Math.exp(-18 * dt)); rig.turning = this.aboard || this.hop ? 0 : wrap(this.yaw - yaw0) / Math.max(dt, .001); if (!this.aboard && !this.hop && !this.perch) this.y = groundAt(this.x, this.z); this.place(); rig.update(dt, this.hop ? 16 : this.duck ? 15 : rig.speed > .3 ? 9 : rig.pose === 'sleep' ? 2.6 : 5.5);
    this.pet.x = this.x; this.pet.z = this.z; const i = this.item, k = d > .01 ? Math.min(.55, d) / d : 0; i.room = roomAt(this.x, this.z); i.spot[0] = this.x + (him.x - this.x) * k; i.spot[1] = this.z + (him.z - this.z) * k; i.anchor[0] = this.x; i.anchor[1] = this.y + .70; i.anchor[2] = this.z; i.quiet = false; i.shy = this.following; i.r = this.aboard || this.hop || this.fond > 0 ? 0 : .85; const h = .30; i.box = this.aboard ? [0, -9, 0, 0, -9, 0] : [this.x - h, this.y, this.z - h, this.x + h, this.y + .55, this.z + h];
  }
  private place(): void {
    const { rig, blob } = this, k = this.size; if (this.aboard) rig.root.copy(this.mount!.at).multiply(this.m.makeTranslation(0, this.mount!.seat.y, this.mount!.seat.z)).multiply(this.m.makeScale(k, k, k)); else rig.root.makeRotationY(this.yaw).multiply(this.m.makeRotationX(-this.tilt)).scale(this.s.set(k, k, k)).setPosition(this.x, this.y, this.z);
    const low = rig.pose === 'sleep' ? 1 : 0, up = this.hop ? clamp((this.y - Math.min(this.hop.y0, this.hop.y1)) * 1.6, 0, .7) : 0, floor = this.hop ? Math.min(this.hop.y0, this.hop.y1) : this.perch ? this.y - (this.perch === BED ? 0 : .002) : this.y; blob.w = .21 + .09 * low; blob.l = .36 - .06 * low; blob.y = floor + .022; blob.a = this.aboard ? 0 : .40 * (1 - up);
  }
  /** In his arms: it goes where they go, looks about, and likes it. */
  private cradled(dt: number, him: Him): void {
    const { rig } = this; this.late = 0; this.cosy = Math.max(0, this.cosy - dt); this.hunger += dt / 110; this.thirst += dt / 90; this.lifted = Math.min(1, this.lifted + dt / .45); const u = smooth(0, 1, this.lifted); him.arms.decompose(this.p2, this.q, this.s); this.p2.lerpVectors(this.was, this.p2, u); this.p2.y += Math.sin(Math.PI * u) * .10; { const q = this.q.clone(); this.q.copy(this.wasQ).slerp(q, u); } rig.root.compose(this.p2, this.q, this.s.setScalar(this.size));
    this.x = him.x; this.z = him.z; this.y = this.p2.y; this.yaw = him.yaw; this.v = 0; this.blob.a = 0; rig.pose = 'held'; rig.speed = rig.turning = rig.busy = 0; if ((this.glance -= dt) < 0) { this.glance = between(1.4, 4); this.gaze = between(-1, .7); } rig.look.yaw = this.cosy ? .2 : this.gaze; rig.look.pitch = this.cosy ? .5 : .12; rig.content = this.cosy > 0; rig.update(dt, 8); this.pet.x = this.pet.z = 99; this.item.r = 0; this.item.quiet = true; this.item.room = roomAt(him.x, him.z); this.item.box = [0, -9, 0, 0, -9, 0]; if ((this.chat -= dt) < 0) { this.chat = between(14, 30); this.say('purr'); }
  }
  private say(what: CatSound): void { this.onSay?.(what, this.x, this.z); }

  /* ================= moving ================= */
  /** Turns towards a point and walks there, slower while it is still turning. */
  private steer(tx: number, tz: number, want: number, dt: number): void {
    const q = wrap(Math.atan2(tx - this.x, tz - this.z) - this.yaw), rate = 5.2 + 1.2 * this.v; this.yaw = wrap(this.yaw + clamp(q * 9, -rate, rate) * dt); const goal = want * clamp(1.25 - Math.abs(q) / 1.1, .04, 1); this.v += clamp(goal - this.v, -11 * dt, 7 * dt); this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt;
  }
  private facing(yaw: number, dt: number): void { const q = wrap(yaw - this.yaw); this.yaw = wrap(this.yaw + clamp(q * 6, -4.4, 4.4) * dt); }
  /** Finds the way, always through the middle of a doorway, because that is where the cat flap is. */
  private find(x: number, z: number): boolean {
    const path = this.map.find(this.x, this.z, x, z); if (!path) return false; const out: number[] = []; let px = this.x, pz = this.z;
    for (let i = 0; i < path.length; i += 2) {
      const x1 = path[i], z1 = path[i + 1], cross: [number, number, number][] = []; DOORS.forEach(d => { const along = d.axis === 'x', a = (along ? pz : px) - d.at, b = (along ? z1 : x1) - d.at; if (a * b > 0 || a === b) return; const t = a / (a - b), c = along ? px + (x1 - px) * t : pz + (z1 - pz) * t; const near = !i && Math.abs(a) < .62 && Math.abs((along ? px : pz) - d.c) < .30; if (Math.abs(c - d.c) < .7) for (const o of near ? [-.45] : [.55, -.45]) { const s = (Math.sign(a) || -Math.sign(b)) * o; cross.push(along ? [d.c, d.at + s, t] : [d.at + s, d.c, t]); } });
      cross.sort((a, b) => a[2] - b[2]); for (const [cx, cz] of cross) out.push(cx, cz); if (!cross.length || i === path.length - 2) out.push(x1, z1); px = x1; pz = z1;
    }
    this.route = out; return true;
  }
  /** On its way to a bowl, or eating. */
  private get dining(): boolean { return this.plan.some(s => 'pose' in s && s.pose === 'eat'); }
  private get left(): number { let l = 0, x = this.x, z = this.z; for (let i = 0; i < this.route.length; i += 2) { l += Math.hypot(this.route[i] - x, this.route[i + 1] - z); x = this.route[i]; z = this.route[i + 1]; } return l; }
  private reroute(): void { const r = this.route, x = r[r.length - 2], z = r[r.length - 1]; if (!this.find(x, z)) { r.length = 0; this.route.length = 0; this.plan.length = 0; } }
  /** One step along the route. True when it is there. */
  private walk(dt: number): boolean {
    const r = this.route; while (r.length > 2 && Math.hypot(r[0] - this.x, r[1] - this.z) < .13 + .05 * this.v) r.splice(0, 2); if (!r.length) { this.v = 0; return true; } const left = this.left; if (r.length === 2 && left < .05 + .02 * this.v) { r.length = 0; this.v *= .3; return true; }
    this.steer(r[0], r[1], Math.min(this.duck ? 1.7 : 9, this.pace, Math.sqrt(9 * left) + .12), dt); const p = this.p; p.x = this.x; p.z = this.z; this.house.collisions.resolve(p, .115, this.ignore); this.x = p.x; this.z = p.z; return false;
  }
  private leap(to: Perch | [number, number], bike = false): void { const p = Array.isArray(to) ? null : to, [x1, z1, y1] = p ? [p.x, p.z, p.y] : [...(to as [number, number]), groundAt((to as [number, number])[0], (to as [number, number])[1])], d = Math.hypot(x1 - this.x, z1 - this.z), up = y1 - this.y; this.hop = { x0: this.x, z0: this.z, y0: this.y, x1, z1, y1, T: .28 + .11 * d + .16 * Math.max(0, up), t: 0, h: .05 + .06 * d + Math.max(0, up) * .22, bike, to: p }; this.v = 0; this.route.length = 0; this.say('hop'); }
  private fly(dt: number, him: Him): void {
    const h = this.hop!; if (h.bike) { if (!him.riding) h.bike = false; else { this.saddle(this.s); h.x1 = this.s.x; h.y1 = this.s.y; h.z1 = this.s.z; } } h.t = Math.min(1, h.t + dt / h.T); const u = h.t, rise = h.y0 + (h.y1 - h.y0) * u + 4 * h.h * u * (1 - u), slope = (h.y1 - h.y0 + 4 * h.h * (1 - 2 * u)) / Math.max(.5, Math.hypot(h.x1 - h.x0, h.z1 - h.z0) + .3);
    this.x = h.x0 + (h.x1 - h.x0) * u; this.z = h.z0 + (h.z1 - h.z0) * u; this.y = rise; this.tilt += (clamp(Math.atan(slope) * .8, -.75, .75) - this.tilt) * (1 - Math.exp(-22 * dt)); this.rig.pose = 'leap'; const aim = h.bike && u > .4 ? him.bike.yaw : Math.atan2(h.x1 - h.x0, h.z1 - h.z0); this.yaw = wrap(this.yaw + wrap(aim - this.yaw) * (1 - Math.exp(-12 * dt)));
    if (u >= 1) { this.hop = null; this.y = h.y1; this.tilt = 0; this.perch = h.to; this.rig.pose = 'crouch'; this.ready = 0; if (h.bike) { this.aboard = true; this.perch = null; } }
  }
  /** Works through the plan: go there, jump up, do that for a while. */
  private run(dt: number, him: Him): void {
    const s = this.plan[0], rig = this.rig; if (!s) { if (!this.route.length) this.v = 0; return; }
    if ('go' in s) {
      if (this.perch) { this.plan.unshift({ leap: this.down() }); return; } if (!this.route.length && this.t === 0) { if (!this.find(s.go[0], s.go[1])) { this.plan.length = 0; return; } const l = this.left; this.pace = s.pace ?? (l > 9 ? 2.1 : l > 5 ? 1.25 : .95); } this.t += dt; rig.pose = this.v > 2.4 ? 'run' : this.following || this.hunger > 1.8 || (s.pace ?? 0) > 1.6 ? 'happy' : 'walk';
      if (this.walk(dt)) this.next(); return;
    }
    if ('leap' in s) { const to = s.leap, x = Array.isArray(to) ? to[0] : to.x, z = Array.isArray(to) ? to[1] : to.z, yaw = Math.atan2(x - this.x, z - this.z); this.v = 0; this.facing(yaw, dt); if (Math.abs(wrap(yaw - this.yaw)) < .3) { rig.pose = 'crouch'; if ((this.ready += dt) > .22) { this.ready = 0; this.next(); this.leap(to); } } else rig.pose = 'stand'; return; }
    this.v = 0; this.t += dt; const yaw = s.face === 'him' ? Math.atan2(him.x - this.x, him.z - this.z) : s.face; if (yaw !== undefined && Math.abs(wrap(yaw - this.yaw)) > (s.face === 'him' ? .5 : .04)) { this.facing(yaw, dt); if (Math.abs(wrap(yaw - this.yaw)) > .5) { rig.pose = 'stand'; return; } }
    rig.pose = s.pose; if (s.pose !== this.last) { if (s.pose === 'sleep' || s.pose === 'loaf') rig.flip(); this.last = s.pose; } s.tick?.(dt); if (s.pose !== 'sleep' && s.pose !== 'groom' && s.pose !== 'eat' && s.pose !== 'stretch') this.watch(him, dt); if (this.t > s.time) { s.end?.(); this.next(); }
  }
  private next(): void { this.plan.shift(); this.t = 0; }
  /** A free spot on the floor beside whatever it is sitting on. */
  private down(): [number, number] { const p = this.perch!; if (this.house.collisions.free(p.from[0], p.from[1], .12)) return p.from; for (let a = 0; a < 6.2; a += .5) { const x = p.x + Math.sin(a) * .8, z = p.z + Math.cos(a) * .8; if (this.house.collisions.free(x, z, .15)) return [x, z]; } return p.from; }
  /** Keeps an eye on him when he is about, and otherwise on nothing in particular. */
  private watch(him: Him, dt: number): void {
    const dx = him.x - this.x, dz = him.z - this.z, d = Math.hypot(dx, dz), q = wrap(Math.atan2(dx, dz) - this.yaw), L = this.rig.look; if (d < 4.2 && Math.abs(q) < 1.7 && roomAt(him.x, him.z) === roomAt(this.x, this.z)) { L.yaw = q; L.pitch = Math.atan2(1.45 - this.y - .4, Math.max(.6, d)) * .85; return; }
    if ((this.glance -= dt) < 0) { this.glance = between(1.2, 4); this.gaze = between(-1, 1); } L.yaw = this.gaze;
  }

  /* ================= getting on with people ================= */
  /** Being stroked: comes up close, tail in the air, eyes shut. */
  private enjoy(dt: number, him: Him): void {
    this.fond -= dt; if (him.v > .8 && this.fond < 2.6) this.fond = 0; const tx = him.x + Math.sin(him.yaw) * .60, tz = him.z + Math.cos(him.yaw) * .60, off = Math.hypot(tx - this.x, tz - this.z); if (!this.perch && this.fond > 1.6 && off > .10 && off < 1.6) { this.steer(tx, tz, Math.min(1.1, off * 4), dt); this.rig.pose = 'happy'; } else { this.v = 0; if (!this.perch) this.facing(Math.atan2(him.x - this.x, him.z - this.z), dt); this.rig.pose = this.perch ? 'loaf' : 'rub'; }
    if (this.fond <= 0) { this.t = 0; this.plan = this.following ? [] : [{ pose: 'sit', time: 3.5, face: 'him' }]; }
  }
  /** Steps aside when he walks into it. */
  private yield(dt: number, him: Him): void {
    if (this.perch || him.seat) return; const bike = him.riding, cx = bike ? him.bike.x : him.x, cz = bike ? him.bike.z : him.z, r = bike ? .72 : .33, dx = this.x - cx, dz = this.z - cz, d = Math.hypot(dx, dz) || .001; if (d >= r) return; const push = Math.min(r - d, (bike ? 7 : 2.6) * dt), p = this.p; p.x = this.x + dx / d * push; p.z = this.z + dz / d * push; this.house.collisions.resolve(p, .12, this.ignore); this.x = p.x; this.z = p.z; if (this.asleep || this.rig.pose === 'loaf') { this.plan.length = 0; this.t = 0; }
  }
  /** Out of the way of the motorbike! */
  private shun(him: Him): void {
    const b = him.bike; if (!him.riding || this.perch || this.dodge > 0 || Math.abs(b.v) < 1) return; const w = Math.sign(b.v), fx = Math.sin(b.yaw) * w, fz = Math.cos(b.yaw) * w, dx = this.x - b.x, dz = this.z - b.z, along = dx * fx + dz * fz, across = dx * fz - dz * fx; if (along < 0 || along > 1.4 + Math.abs(b.v) * .75 || Math.abs(across) > .95) return;
    for (const s of [Math.sign(across) || 1, -(Math.sign(across) || 1)]) for (const o of [1.7, 1.3]) { const x = this.x + fz * s * o, z = this.z - fx * s * o; if (!this.house.collisions.free(x, z, .15)) continue; this.plan = [{ go: [x, z], pace: 5 }]; this.route = [x, z]; this.pace = 5; this.t = .01; this.dodge = .55; this.replan = 0; return; }
  }
  /** Pushes open the flap of any closed door it is going through, head down. */
  private flaps(): void {
    this.house.doors.forEach((d, i) => { if (d.open || Math.abs(d.angle) > .6) return; const along = d.def.axis === 'x', s = (along ? this.z : this.x) - d.def.at, across = (along ? this.x : this.z) - d.def.c; if (Math.abs(s) > .62 || Math.abs(across) > .26) return; const dir = Math.sign(along ? Math.cos(this.yaw) : Math.sin(this.yaw)), u = s * dir; if (u > -.60 && u < .36) this.duck = true; if (u > -NOSE && u < .30) { const f = this.house.flaps[i], a = 1.28 * smooth(-NOSE, -.18, u); if (!f.a && !f.v) this.say('flap'); f.push = (along ? -dir : dir) * Math.max(.02, a); } });
    if (this.duck) this.rig.pose = 'duck';
  }
  /** the bike it sits on, or is about to jump on to */ private mount: Him['bike'] | null = null;
  private saddle(out: THREE.Vector3): THREE.Vector3 { const b = this.mount!; return out.set(0, b.seat.y, b.seat.z).applyMatrix4(b.at); }

  /** Close behind him wherever he goes: at his feet when he stops, beside him on the sofa, behind him on the motorbike. */
  private follow(dt: number, him: Him, d: number): void {
    this.sleepy = Math.min(this.sleepy, .5); if (this.plan.length && 'leap' in this.plan[0]) return; if (this.dining && d < 7) return;
    if (him.seat === 'sofa' && !this.taken(SOFA)) { if (this.perch !== SOFA && !this.plan.length) { this.route.length = 0; this.plan = [{ go: SOFA.from, pace: 2 }, { leap: SOFA }, { pose: 'sit', time: 3 }, { pose: 'loaf', time: 1e9 }]; this.t = 0; } if (this.plan.length) return; }
    if (this.perch) { this.plan = [{ leap: this.down() }]; this.t = 0; return; } this.plan.length = 0;
    if (him.driving) { this.route.length = 0; this.v = 0; this.rig.pose = 'sit'; this.watch(him, dt); return; }   // no cats in racing cars: it waits
    const other = this.pack.all.some(c => c !== this && (c.aboard || c.hop?.bike)); if (him.riding && (other || this.rank) && (Math.abs(him.bike.v) > 1.5 || d > 8)) { this.route.length = 0; this.v = 0; this.rig.pose = 'sit'; this.watch(him, dt); return; }   // there is room for one on the motorbike
    if (him.riding && !other) { const s = this.saddle(this.s), g = Math.hypot(s.x - this.x, s.z - this.z); if (g < 2.7 && Math.abs(him.bike.v) < 3.2) { this.leap([s.x, s.z], true); return; } }
    const idle = !him.riding && him.v < .25, heel = him.riding ? null : this.heel(him, idle), gx = heel ? heel[0] : him.x, gz = heel ? heel[1] : him.z, off = Math.hypot(gx - this.x, gz - this.z), there = idle ? heel ? off < .16 || (d < .62 && off < .5) : d < .95 : !heel && d < .62; this.replan -= dt;
    if (!there && (this.chasing || !idle || d > 1.7)) {
      this.chasing = true; this.still = 0; if (this.replan <= 0 || !this.route.length) { this.replan = d > 30 ? 2.5 : d > 5 ? .5 : .16; if (!this.find(heel && !idle ? gx + Math.sin(him.yaw) * him.v * .4 : gx, heel && !idle ? gz + Math.cos(him.yaw) * him.v * .4 : gz)) this.route.length = 0; }
      const behind = heel && !idle && off < 1.6 ? (gx - this.x) * Math.sin(him.yaw) + (gz - this.z) * Math.cos(him.yaw) : off - (heel ? 0 : .95); this.pace = clamp((him.riding ? Math.abs(him.bike.v) : him.v) + behind * (idle ? 2.2 : 1.7), idle ? .5 : .15, 6.6);
      if (this.route.length) { this.walk(dt); this.rig.pose = this.v > 2.6 ? 'run' : 'happy'; if (d > 14 && (this.gone += dt) > 9) { this.gone = 0; this.say('meow'); } } else this.v = 0;
    } else {
      this.chasing = false; this.route.length = 0; this.v *= Math.exp(-14 * dt); if (this.v < .05) this.v = 0; this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; this.still += dt; const s = this.still, q = Math.atan2(him.x - this.x, him.z - this.z), away = Math.abs(wrap(q - this.yaw)); if (away > 1.1 || (away > .5 && s < 1.5)) this.facing(q, dt); this.watch(him, dt);
      this.rig.pose = s < .7 || away > 1.3 ? 'stand' : s < 16 ? 'sit' : s % 40 < 24 ? 'loaf' : s % 40 < 30 ? 'groom' : 'sit'; if (this.rig.pose !== this.last) { if (this.rig.pose === 'loaf') this.rig.flip(); this.last = this.rig.pose; }
    }
  }
  /** Its place is beside him and half a step ahead, where he can see it. Null where there is no room for that, as in a doorway. Once he stops, the spot stays put while he looks around. */
  private heel(him: Him, idle: boolean): [number, number] | null {
    if (idle && this.spotAt) return this.spotAt; const s = Math.sin(him.yaw), c = Math.cos(him.yaw), rank = this.rank, lead = rank ? this.pack.all.find(q => q.following && !q.held) : null; let to: [number, number] | null = null;
    const places: [side: number, out: number, ahead: number][] = rank === 0 ? [[this.hand, .72, .42], [-this.hand, .72, .42]] : rank === 1 ? [[-(lead?.hand ?? 1), .74, .36], [1, .5, -.9]] : rank < 4 ? [[rank === 2 ? 1 : -1, .62, -.62], [rank === 2 ? -1 : 1, .3, -1.2]] : [[1, 0, -1.1], [1, .9, -1.2]];
    if (!DOORS.some(d => Math.hypot((d.axis === 'x' ? d.c : d.at) - him.x, (d.axis === 'x' ? d.at : d.c) - him.z) < 1.15)) for (const [k, out, ahead] of places) { const x = him.x - c * k * out + s * ahead, z = him.z + s * k * out + c * ahead; if (roomAt(x, z) !== roomAt(him.x, him.z) || !this.house.collisions.free(x, z, .15) || !this.map.clear(him.x, him.z, x, z)) continue; if (!rank) this.hand = k; to = [x, z]; break; }
    this.spotAt = idle ? to : null; return to;
  }
  private ride(him: Him): void {
    const s = this.saddle(this.s); this.x = s.x; this.y = s.y; this.z = s.z; this.yaw = him.bike.yaw; this.tilt = 0; this.v = 0; this.rig.pose = 'ride'; if ((this.glance -= .016) < 0) { this.glance = between(1, 3); this.gaze = between(-.8, .8); } this.rig.look.yaw = this.gaze; if (him.riding && (this.following || Math.abs(him.bike.v) > .4)) return;
    // off again, on whichever side is free and not where he is standing
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw), b = him.bike; let best: [number, number] = [b.x - S * 1.5, b.z - C * 1.5], bd = -1; for (const [a, f] of [[.85, -.55], [-.85, -.55], [0, -1.55], [.9, .3], [-.9, .3]]) { const x = b.x + C * a + S * f, z = b.z - S * a + C * f, q = Math.hypot(x - him.x, z - him.z); if (this.house.collisions.free(x, z, .15) && q > bd) { bd = q; best = [x, z]; } } this.aboard = false; this.map.stale(); this.leap(best);
  }

  /* ================= a cat's own day ================= */
  private meal(quick = false): Step[] {
    const b = this.house.bowls, [fx, fz] = BOWLS.food, [wx, wz] = BOWLS.water, pace = quick ? 3.2 : undefined, chew = (what: 'eat' | 'drink') => (dt: number) => { this.rig.busy = 1; if (what === 'eat') b.food = Math.max(0, b.food - dt * .022); else b.water = Math.max(0, b.water - dt * .03); if ((this.chew -= dt) < 0) { this.chew = what === 'eat' ? between(.26, .46) : .27; this.say(what); } };
    const out: Step[] = []; if (b.food > .06 || quick) out.push({ go: [fx, fz - REACH], pace }, { pose: 'eat', time: 6.5, face: 0, tick: chew('eat'), end: () => { this.hunger = 0; } }); if (b.water > .06 || quick) out.push({ go: [wx, wz + REACH] }, { pose: 'eat', time: 4.2, face: Math.PI, tick: chew('drink'), end: () => { this.thirst = 0; } }); if (out.length) out.push({ go: [between(3.4, 3.9), between(4.9, 5.7)] }, { pose: 'groom', time: 5 }); return out;
  }
  private spot(): [number, number] | null {
    const his = roomAt(this.item.spot[0], this.item.spot[1]), room = pick<RoomId>([...ROOM_IDS, 'outside', 'outside', 'outside', 'outside', his]), free = this.house.collisions; for (let i = 0; i < 30; i++) {
      let x: number, z: number; if (room === 'outside') { const r = Math.random(); [x, z] = r < .62 ? [between(-13, 15), between(8.9, 13)] : r < .82 ? [between(14.4, 18.5), between(-8, 11)] : [between(-18, 18), between(-15.5, 13)]; } else { const q = ROOMS[room]; x = between(q.x0 + .6, q.x1 - .6); z = between(q.z0 + .6, q.z1 - .6); }
      if (roomAt(x, z) !== room || !free.free(x, z, .32) || Math.hypot(x - this.x, z - this.z) < 1.8 || this.pack.all.some(c => c !== this && Math.hypot(c.x - x, c.z - z) < .8)) continue; if (DOORS.some(d => Math.hypot((d.axis === 'x' ? d.c : d.at) - x, (d.axis === 'x' ? d.at : d.c) - z) < 1.1) || (Math.abs(x - GATE.x) < 1 && z > GATE.z0 && z < GATE.z1)) continue; return [x, z]; }
    return null;
  }
  /** Decides what to do next when there is nothing left to do. */
  private think(him: Him, d: number): void {
    const s = this.plan[0], calm = him.v < .3 && !him.riding && !him.seat;
    // he has come over: stop, sit down and look at him, so that he can say hello
    if (!this.perch && this.wary <= 0 && d < 1.7 && !him.riding && !this.dining && roomAt(him.x, him.z) === roomAt(this.x, this.z)) { this.wary = 26; this.plan = [{ pose: 'sit', time: 8, face: 'him' }]; this.route.length = 0; this.t = 0; return; }
    if (s) { if ('pose' in s && s.face === 'him' && s.pose === 'sit' && calm && d < 1.5 && this.wary > 6 && this.t > s.time - .5) this.t = s.time - .5; return; } 
    if (this.queue) { if (!this.served) { this.queue = false; this.plan = this.meal(true); return; } const q = QUEUE[this.n]; this.plan = Math.hypot(q[0] - this.x, q[1] - this.z) > .5 ? [{ go: q, pace: 2.2 }, { pose: 'sit', time: 1.5, face: Math.PI / 2 }] : [{ pose: 'sit', time: 1.5, face: Math.PI / 2 }]; return; }
    if ((this.hunger > 1 || this.thirst > 1.2) && !this.served) { const m = this.meal(); if (m.length) { this.plan = m; this.hunger = Math.min(this.hunger, .6); this.thirst = Math.min(this.thirst, .8); return; } this.hunger = this.thirst = .55; this.plan = [{ go: [BOWLS.food[0] - .62, (BOWLS.food[1] + BOWLS.water[1]) / 2] }, { pose: 'sit', time: 4, face: Math.PI / 2, end: () => this.say('meow') }, { pose: 'sit', time: 5, face: -1.2, end: () => this.say('meow') }]; return; }
    if (this.sleepy > 1) { const at = this.nap, doze: Step[] = [{ pose: 'sit', time: 2 }, { pose: 'loaf', time: 3 }, { pose: 'sleep', time: between(18, 28) }, { pose: 'loaf', time: 1.6 }, { pose: 'stretch', time: 2.2 }]; if (Array.isArray(at)) { this.sleepy = 0; this.plan = [{ go: at }, ...doze]; return; } if (!this.taken(at) && !(at === SOFA && him.seat === 'sofa')) { this.sleepy = 0; this.plan = [{ go: at.from }, { leap: at }, ...doze, { leap: at.from }]; return; } this.sleepy = .9; }
    if (Math.random() < .22) { const p = pick(PERCHES); if ((p !== SOFA || !him.seat) && !this.taken(p) && Math.hypot(p.x - him.x, p.z - him.z) > 1) { this.plan = [{ go: p.from }, { leap: p }, { pose: pick(p.poses), time: between(5, 10), face: p.yaw }, { leap: p.from }]; return; } }
    const to = this.spot(); if (!to) { this.plan = [{ pose: 'sit', time: 2 }]; return; } const r = Math.random(); this.plan = [{ go: to }, r < .32 ? { pose: 'sit', time: between(2.5, 5) } : r < .48 ? { pose: 'groom', time: between(3.5, 5.5) } : r < .60 ? { pose: 'loaf', time: between(5, 9) } : r < .74 ? { pose: 'stretch', time: 1.9 } : { pose: 'stand', time: between(.8, 2) }];
  }

  /** Room light, and whether any part of it can be seen. */
  light(eye: THREE.Vector3, inView: (x: number, y: number, z: number) => boolean): void {
    const s = Math.sin(this.yaw) * .36, c = Math.cos(this.yaw) * .36, h = this.house, u = this.slot; u.on = inView(this.x, this.y + .25, this.z) && (this.held || h.sees(this.x, this.z) || h.sees(this.x + s, this.z + c) || h.sees(this.x - s, this.z - c)); if (!u.on) return;
    const l = h.sampleLamp(this.x, this.z, this.lamp).multiplyScalar(1.9), e = this.rig.root.elements, dark = h.night * (1 - .55 * Math.min(1, l.length())); u.far = Math.hypot(eye.x - e[12], eye.y - e[13] - .25, eye.z - e[14]); u.lit.copy(l); u.lid = this.rig.lid; u.gaze.copy(this.rig.gaze); u.pupil += (.12 + .80 * dark + .10 * +(roomAt(this.x, this.z) !== 'outside') - u.pupil) * .05;
  }
  /** Two cats in one spot: both step aside. */
  nudge(c: Cat, dt: number): void { if (this.held || c.held || this.perch || c.perch || this.hop || c.hop || this.aboard || c.aboard) return; const dx = this.x - c.x, dz = this.z - c.z, d = Math.hypot(dx, dz) || .01, r = .36; if (d > r || Math.abs(this.y - c.y) > .3) return; const k = Math.min(r - d, 1.2 * dt) / 2 / d; for (const [q, s] of [[this, k], [c, -k]] as [Cat, number][]) { if (q.dining && q.v < .05) continue; const p = this.p; p.x = q.x + dx * s; p.z = q.z + dz * s; this.house.collisions.resolve(p, .115, this.ignore); q.x = p.x; q.z = p.z; } }
}
