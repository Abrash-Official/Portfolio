import * as THREE from 'three';
import type { CollisionSystem } from './CollisionSystem';
import type { AnimalName, AnimalPose, SeaLight } from './creatures';
import { Menagerie } from './creatures';
import { BRIDGE } from './circuit';
import { COAST, coastAt, WATER_Y, groundAt, onSand, ringAt, sandAt, shoreAt } from './layout';

const TAU = Math.PI * 2, wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), between = (a: number, b: number): number => a + Math.random() * (b - a), ease = (k: number, dt: number): number => 1 - Math.exp(-k * dt);
const angleOf = (x: number, z: number): number => Math.atan2((x - COAST.cx) / COAST.rx, (z - COAST.cz) / COAST.rz);
/** A spot in direction `a` from the middle of the island, `d` metres past the waterline (less than 0: on the beach). */
const off = (a: number, d: number): [number, number] => { let k = 1 + d / 29; for (let i = 0; i < 3; i++) { const [x, z] = ringAt(COAST, a, k); k += (d + (x > 24 && Math.abs(z - BRIDGE.z) < 4 ? 29 * (1 - coastAt(x, z)) : shoreAt(x, z))) / 29; } const p = ringAt(COAST, a, k), side = p[1] - BRIDGE.z; p[0] = Math.min(p[0], 42); if (p[0] > 19 && Math.abs(side) < 4.6) p[1] = BRIDGE.z + (side < 0 ? -4.6 : 4.6); return p; };

/** One animal and what it is up to. */
interface Beast { p: AnimalPose; job: 'shoal' | 'cruise' | 'drift' | 'leap' | 'scuttle' | 'crawl' | 'gull' | 'piper' | 'soar' | 'skim' | 'float'; v: number; t: number; /** direction round the island, and how far out it keeps */ a: number; out: number; way: number; /** where in its group */ dx: number; dz: number; dy: number; flock: number; /** in the air */ up: boolean; tx: number; tz: number; h: number }
interface Flock { a: number; out: number; way: number; v: number; scare: number }
/** kind, job, how many, size, metres past the waterline, first direction, how far apart */
const CAST: [AnimalName, Beast['job'], number, number, number, number, number][] = [
  ['sardine', 'shoal', 12, .30, 5.2, .15, 1.1], ['clownfish', 'shoal', 4, .34, 3.7, 5.9, .7], ['bluetang', 'shoal', 5, .38, 4.6, .95, .9], ['butterflyfish', 'shoal', 4, .36, 4.0, 4.9, .7], ['parrotfish', 'shoal', 3, .52, 5.0, 2.2, .9],
  ['turtle', 'cruise', 2, .95, 5.0, 6.0, 0], ['ray', 'cruise', 2, .95, 5.6, .6, 0], ['jellyfish', 'drift', 4, .75, 6.6, 5.4, 0], ['dolphin', 'leap', 2, 1.0, 10, .35, 0],
  ['turtle', 'crawl', 1, .80, -2.2, .28, 0], ['crab', 'scuttle', 6, 1.15, -1.6, 5.9, 0], ['bluecrab', 'scuttle', 3, 1.0, -.9, 1.1, 0], ['hermitcrab', 'scuttle', 3, 1.0, -2.6, .1, 0],
  ['seagull', 'gull', 5, 1, -2.6, 5.7, 0], ['sandpiper', 'piper', 6, 1.15, -.35, .75, .9], ['pelican', 'float', 1, .95, 4.4, 5.55, 0], ['pelican', 'skim', 1, .95, 7, 2, 0], ['seagull', 'skim', 2, 1, 3, 4, 0], ['seaeagle', 'soar', 1, 1.15, 0, 1, 0],
];

/** Everything alive round the beach besides the sharks: fish, turtles, rays, jellyfish and dolphins in the water, crabs and birds on the sand, and a sea eagle overhead. All of it is two draw calls. */
export class ShoreLife {
  readonly group: THREE.Group; /** something broke the surface */ onSplash: ((x: number, z: number, hard: number) => void) | null = null; onCry: ((kind: 'gull' | 'piper' | 'eagle', x: number, y: number, z: number) => void) | null = null;
  private readonly zoo: Menagerie; private readonly all: Beast[] = []; private readonly flocks: Flock[] = []; private cry = 3; private time = 0;

  constructor(light: SeaLight, private readonly world: CollisionSystem) {
    this.zoo = new Menagerie(CAST.flatMap(([k, , n]) => Array<AnimalName>(n).fill(k)), light, -.55); this.group = this.zoo.group; let i = 0;
    for (const [, job, n, size, out, a0, apart] of CAST) { const flock = this.flocks.push({ a: a0, out, way: i % 2 ? 1 : -1, v: .5, scare: 0 }) - 1; for (let j = 0; j < n; j++) {
      const a = apart ? a0 : (a0 + j * (job === 'gull' ? .42 : job === 'scuttle' ? 1.03 : 2.4)) % TAU, q = j * 2.4, r = apart * Math.sqrt(j / Math.max(1, n)), p = this.zoo.poses[i++], [x, z] = off(a, out); p.size = size * between(.88, 1.12); p.x = x + Math.sin(q) * r; p.z = z + Math.cos(q) * r; p.yaw = between(-3, 3); p.phase = between(0, 6);
      this.all.push({ p, job, v: 0, t: between(1, 8), a, out, way: j % 2 ? 1 : -1, dx: Math.sin(q) * r, dz: Math.cos(q) * r, dy: between(-.12, .12), flock, up: false, tx: p.x, tz: p.z, h: 0 });
    } }
    this.update(.016, 0, 0, 0, null);
  }
  get poses(): AnimalPose[] { return this.zoo.poses; }

  /** `hx, hz`: where he is; `speed` in metres per second. Animals that come too close to the camera are left out. */
  update(dt: number, hx: number, hz: number, speed: number, eye: THREE.Vector3 | null): void {
    this.time += dt; for (const f of this.flocks) { f.scare = Math.max(0, f.scare - dt); f.a += f.way * f.v * (f.scare ? 3 : 1) * dt / 29; if (Math.random() < dt * .03) f.way = -f.way; }
    if ((this.cry -= dt) < 0) { this.cry = between(4, 11); const b = this.all[Math.floor(Math.random() * this.all.length)], birds = this.all.filter(q => q.job === 'gull' || q.job === 'soar' || q.job === 'skim' && q.p.kind === 'seagull'), q = birds.length ? birds[Math.floor(b.t * 97 + this.time) % birds.length] : null; if (q) this.onCry?.(q.job === 'soar' ? 'eagle' : 'gull', q.p.x, q.p.y, q.p.z); }
    for (const b of this.all) { const d = Math.hypot(b.p.x - hx, b.p.z - hz); this[b.job](b, dt, hx, hz, d, speed); b.p.shown = !eye || Math.hypot(b.p.x - eye.x, b.p.y - eye.y, b.p.z - eye.z) > (b.job === 'soar' || b.job === 'skim' || b.up ? 2.6 : .7); } this.zoo.sync();
  }

  /** Turns towards (tx, tz) and moves on. Returns how hard it is turning. */
  private steer(b: Beast, tx: number, tz: number, v: number, turn: number, dt: number): number { const p = b.p, q = wrap(Math.atan2(tx - p.x, tz - p.z) - p.yaw), w = clamp(q * 2.2, -turn, turn); p.yaw = wrap(p.yaw + w * dt); b.v += (v - b.v) * ease(2.5, dt); p.x += Math.sin(p.yaw) * b.v * dt; p.z += Math.cos(p.yaw) * b.v * dt; return w; }
  /** Keeps a swimmer between the surface and the sea floor, in water that is deep enough. */
  private wet(b: Beast, dt: number, y: number, room: number): void { const p = b.p, o = { x: 0, z: 0 }, d = -shoreAt(p.x, p.z, o), least = b.out * .62; if (d < least) { const k = (least - d) * ease(3, dt); p.x += o.x * k; p.z += o.z * k; } const floor = sandAt(p.x, p.z) + room, to = Math.max(floor, Math.min(WATER_Y - room, y)), was = p.y; p.y += (to - p.y) * ease(1.6, dt); p.pitch += (clamp((was - p.y) / Math.max(dt, .001) * .6, -.4, .4) - p.pitch) * ease(5, dt); p.ground = 0; p.shade = 0; }

  private shoal(b: Beast, dt: number, hx: number, hz: number, d: number): void {
    const f = this.flocks[b.flock], p = b.p, [cx, cz] = off(f.a + f.way * .05, f.out + Math.sin(this.time * .21 + b.flock) * .8), t = this.time * .5 + b.dx * 3; let tx = cx + b.dx + Math.sin(t) * .5, tz = cz + b.dz + Math.cos(t * .8) * .5, v = .55 + .15 * Math.sin(t) + Math.min(.9, Math.hypot(tx - p.x, tz - p.z) * .3), turn = 2.2;
    if (d < 1.7) { if (!f.scare) f.way = wrap(angleOf(p.x, p.z) - angleOf(hx, hz)) > 0 ? 1 : -1; f.scare = 2.5; tx = p.x + (p.x - hx) * 3; tz = p.z + (p.z - hz) * 3; v = 2.8; turn = 7; }
    const w = this.steer(b, tx, tz, v, turn, dt); this.wet(b, dt, WATER_Y - .42 + b.dy, .16); p.phase = (p.phase + dt * (6 + b.v * 7)) % (TAU * 50); p.wave = .16; p.beat = .5; p.roll += (-w * .10 - p.roll) * ease(4, dt);
  }
  private cruise(b: Beast, dt: number, hx: number, hz: number, d: number): void {
    const p = b.p, ray = p.kind === 'ray'; b.a = angleOf(p.x, p.z); let [tx, tz] = off(b.a + b.way * .09, b.out + Math.sin(this.time * .13 + b.dy * 20) * 1.2), v = ray ? .75 : .55; if (d < 1.3) { tx = p.x + (p.x - hx) * 2; tz = p.z + (p.z - hz) * 2; v = 1.5; }
    const w = this.steer(b, tx, tz, v, .8, dt), breath = ray ? 0 : Math.max(0, Math.sin(this.time * .22 + b.way)) ** 6; this.wet(b, dt, ray ? WATER_Y - .62 : WATER_Y - .50 + .40 * breath, ray ? .14 : .10); p.phase = (p.phase + dt * (ray ? 2.6 : 1.9) * (.6 + b.v)) % (TAU * 50); p.beat = ray ? .8 : .55; p.roll += (-w * .4 - p.roll) * ease(3, dt); p.stride = 0;
  }
  private drift(b: Beast, dt: number): void { const p = b.p; b.a += b.way * .004 * dt; const [x, z] = off(b.a, b.out + Math.sin(this.time * .1 + b.t) * 1.4); p.x += (x - p.x) * ease(.6, dt); p.z += (z - p.z) * ease(.6, dt); p.phase = (p.phase + dt * 2.1) % (TAU * 50); p.y = WATER_Y - .55 + .16 * Math.sin(this.time * .5 + b.t) + .04 * Math.sin(p.phase); p.pitch = .12 * Math.sin(this.time * .4 + b.t); p.roll = .12 * Math.cos(this.time * .33 + b.t); }
  /** Two dolphins side by side, up through the surface and down again. */
  private leap(b: Beast, dt: number): void {
    const p = b.p, f = this.flocks[b.flock], first = b.way < 0; f.v = 2.4; const [x, z] = off(f.a + f.way * (first ? .10 : .075), b.out + (first ? 0 : 1.3)); this.steer(b, x, z, 2.5 + Math.min(2, Math.hypot(x - p.x, z - p.z) * .3), 1.2, dt); b.t += dt; const T = 9.5, u = (b.t + (first ? 0 : .35)) % T, air = p.x > 26 && Math.abs(p.z - BRIDGE.z) < 9 ? 0 : 1.25 /* not into the bridge */; let y = WATER_Y - .55 - .25 * Math.sin(this.time * 1.4 + b.dy * 9), slope = 0;
    if (u < air) { const k = u / air; y = WATER_Y - .35 + 4 * 1.45 * k * (1 - k); slope = 4 * 1.45 * (1 - 2 * k) / air; } if (u < air && !b.up || u >= air && b.up) { b.up = u < air; this.onSplash?.(p.x, p.z, b.up ? .35 : .6); } p.y += (y - p.y) * (u < air ? 1 : ease(3, dt)); p.pitch += (-Math.atan2(slope, 3) - p.pitch) * ease(9, dt); p.phase = (p.phase + dt * 5) % (TAU * 50); p.wave = -.085;
  }
  /** Can something small stand here? */
  private dry(x: number, z: number, r = .16): boolean { return onSand(x, z) && shoreAt(x, z) > .15 && this.world.free(x, z, r); }
  private scuttle(b: Beast, dt: number, hx: number, hz: number, d: number): void {
    const p = b.p, hermit = p.kind === 'hermitcrab', scared = d < 1.7; b.t -= dt; if (scared && !b.up || b.t < 0) { b.up = scared; b.t = scared ? between(.9, 1.6) : between(1, 5); const away = scared ? Math.atan2(p.x - hx, p.z - hz) + between(-.6, .6) : between(-3.1, 3.1), go = scared || Math.random() < .6; b.h = away; b.dx = go ? (hermit ? .22 : scared ? 1.7 : .55) : 0; } if (!scared && b.up && b.t < .1) b.up = false;
    if (hermit && scared) b.dx = 0;   // that one pulls in its legs
    b.v += (b.dx - b.v) * ease(9, dt); const x = p.x + Math.sin(b.h) * b.v * dt, z = p.z + Math.cos(b.h) * b.v * dt; if (b.v > .01) { if (this.dry(x, z, .12) && shoreAt(x, z) < 4.6) { p.x = x; p.z = z; } else { const [cx, cz] = off(angleOf(p.x, p.z), -1.6); b.h = Math.atan2(cx - p.x, cz - p.z) + between(-1, 1); if (!this.dry(p.x, p.z, .10)) { p.x += (cx - p.x) * dt; p.z += (cz - p.z) * dt; } } }
    const face = hermit ? b.h : b.h + Math.PI / 2 * b.way; p.yaw = wrap(p.yaw + wrap(face - p.yaw) * ease(7, dt)); p.y = p.ground = groundAt(p.x, p.z); if (hermit) p.y -= .03 * (scared ? 1 : 0); p.phase = (p.phase + dt * (2 + b.v * 26)) % (TAU * 50); p.stride = clamp(b.v * 3, 0, 1.2) * .5; p.beat = scared ? .5 : .16; p.shade = .34;
  }
  /** The turtle on the sand: up the beach, a rest, and back towards the water. */
  private crawl(b: Beast, dt: number): void { const p = b.p; b.t -= dt; if (b.t < 0) { b.t = between(5, 12); b.up = !b.up; if (b.up) { for (let i = 0; i < 12; i++) { const [x, z] = off(angleOf(p.x, p.z) + between(-.05, .05), between(-4, -.8)); if (this.dry(x, z, .6)) { b.tx = x; b.tz = z; break; } } } } const go = b.up && Math.hypot(b.tx - p.x, b.tz - p.z) > .4, x0 = p.x, z0 = p.z, push = .5 + .5 * Math.sin(p.phase); this.steer(b, b.tx, b.tz, go ? .26 * push * 1.6 : 0, go ? .5 : 0, dt); if (!this.dry(p.x, p.z, .5)) { p.x = x0; p.z = z0; } p.ground = groundAt(p.x, p.z); p.y = p.ground - .005 + (go ? .015 * push : 0); p.phase = go ? (p.phase + dt * 2.6) % (TAU * 50) : p.phase; p.beat = go ? .16 : 0; p.stride = go ? .3 : .001; p.shade = .36; }
  private gull(b: Beast, dt: number, hx: number, hz: number, d: number, speed: number): void {
    const p = b.p, floor = Math.max(WATER_Y, groundAt(p.x, p.z)); p.ground = floor; b.t -= dt;
    if (!b.up) { if (d < (speed > 2.5 ? 3.6 : 2.1) || b.t < -40) { b.up = true; b.t = between(7, 13); b.h = 0; b.way = Math.random() < .5 ? 1 : -1; if (d < 5) this.onCry?.('gull', p.x, p.y, p.z); return; }
      p.y = floor; p.fold += (1 - p.fold) * ease(7, dt); p.beat *= Math.exp(-5 * dt); p.pitch += (0 - p.pitch) * ease(8, dt); p.roll *= Math.exp(-8 * dt); if (b.t < 0 && Math.random() < dt * .8) { const [x, z] = [p.x + between(-1.4, 1.4), p.z + between(-1.4, 1.4)]; if (this.dry(x, z, .25)) { b.tx = x; b.tz = z; b.t = between(2, 5); } } const go = Math.hypot(b.tx - p.x, b.tz - p.z) > .15 && b.t > 0; this.steer(b, b.tx, b.tz, go ? .38 : 0, go ? 3 : 0, dt); if (!go) b.v = 0; p.phase = (p.phase + dt * (go ? 11 : 1)) % (TAU * 50); p.stride = go ? .5 : 0; p.shade = .34; return; }
    // up, a wide circle over the water, and down to another place on the sand
    const land = b.t < 0; if (land && b.h >= 0) { b.h = -1; for (let i = 0; i < 30; i++) { const [x, z] = off(b.a + between(-.6, .6), between(-4.2, -.8)); if (this.dry(x, z, .3) && Math.hypot(x - hx, z - hz) > 5) { b.tx = x; b.tz = z; break; } } }
    const far = Math.hypot(b.tx - p.x, b.tz - p.z); let tx = b.tx, tz = b.tz, y: number; if (land) y = floor + Math.min(4.5, Math.max(0, far - .3) * .38); else { const a = angleOf(p.x, p.z) + b.way * .16; [tx, tz] = off(a, 3 + 2 * Math.sin(this.time * .3 + b.dy * 30)); y = 3.6 + Math.sin(this.time * .4 + b.dy * 30); } const w = this.steer(b, tx, tz, land ? clamp(far * 1.1, .5, 5) : 4.6, land && far < 4 ? 5 : 1.7, dt), was = p.y; p.y += clamp((y - p.y) * 1.5, -2.6, 2.9) * dt; const climb = (p.y - was) / Math.max(dt, .001); this.wings(b, dt, w, climb, land && far < 1.4 ? 1.3 : 0); p.shade = clamp(.3 - (p.y - floor) * .07, 0, .3); if (land && far < .35 && p.y - floor < .22) { b.up = false; b.t = between(4, 16); b.v = 0; b.tx = p.x; b.tz = p.z; b.a = angleOf(p.x, p.z); }
  }
  /** Beats when climbing, glides when sinking, leans into its turns. */
  private wings(b: Beast, dt: number, w: number, climb: number, brake: number): void { const p = b.p, heavy = p.kind === 'seagull' ? 1 : .55, beat = brake ? .9 : clamp(.28 + climb * .32 + .30 * Math.sin(this.time * .7 + b.a * 5), .10, .95); p.fold += (0 - p.fold) * ease(8, dt); p.beat += (beat - p.beat) * ease(4, dt); p.phase = (p.phase + dt * (5 + 9 * p.beat) * heavy) % (TAU * 50); p.roll += (clamp(-w * .55, -.7, .7) - p.roll) * ease(3, dt); p.pitch += (clamp(-climb * .14, -.4, .4) - brake * .4 - p.pitch) * ease(5, dt); p.stride = 0; }
  /** Little waders that run after each wave and back again, all together. */
  private piper(b: Beast, dt: number, hx: number, hz: number, d: number): void {
    const p = b.p, f = this.flocks[b.flock], s = this.time * .55; if (d < 2.2) { if (!f.scare && b.dx) this.onCry?.('piper', p.x, p.y, p.z); if (!f.scare) f.way = wrap(angleOf(p.x, p.z) - angleOf(hx, hz)) > 0 ? 1 : -1; f.scare = 2.2; } f.v = Math.sin(s * .7) > -.2 ? .5 : 0; const [cx, cz] = off(f.a, f.out - .55 + .45 * Math.sin(s)), tx = cx + b.dx, tz = cz + b.dz, far = Math.hypot(tx - p.x, tz - p.z), go = far > .22 || f.scare > 0, v = go ? Math.min(f.scare ? 2.6 : 1.3, far * 2.2) : 0; if (go) this.steer(b, tx, tz, v, 9, dt); else b.v = 0;
    if (!this.world.free(p.x, p.z, .1)) { p.x += (cx - p.x) * ease(3, dt); p.z += (cz - p.z) * ease(3, dt); } p.ground = p.y = Math.max(WATER_Y - .02, groundAt(p.x, p.z)); p.fold = 1; p.phase = (p.phase + dt * (go ? 10 + 16 * b.v : 2)) % (TAU * 50); p.stride = go ? .7 : 0; p.shade = .3; p.pitch = go ? 0 : .32 * Math.max(0, Math.sin(this.time * 5 + b.dx * 9)) * (Math.sin(this.time * .9 + b.dz * 5) > 0 ? 1 : 0);
  }
  /** The sea eagle: wide circles on still wings, and now and then a stoop down to the water. */
  private soar(b: Beast, dt: number): void { const p = b.p; b.t += dt; const u = b.t % 38, dive = u < 9 ? Math.sin(Math.PI * u / 9) ** 2 : 0, a = angleOf(p.x, p.z), [tx, tz] = off(a + .22, 5 + 3 * Math.sin(this.time * .11)), y = 9.5 + 1.2 * Math.sin(this.time * .23) - 9.2 * dive, was = p.y, w = this.steer(b, tx, tz, 5.6 + 2 * dive, .8, dt); p.y += (y - p.y) * ease(2.2, dt); this.wings(b, dt, w, clamp((p.y - was) / Math.max(dt, .001), -2, 3), 0); p.beat = Math.min(p.beat, u > 4.5 && u < 10 ? .9 : .16); if (u > 4.4 && !b.up) { b.up = true; this.onSplash?.(p.x, p.z, .3); this.onCry?.('eagle', p.x, p.y, p.z); } else if (u < 1) b.up = false; p.ground = Math.max(WATER_Y, groundAt(p.x, p.z)); p.shade = 0; }
  private skim(b: Beast, dt: number): void { const p = b.p, big = p.kind === 'pelican', a = angleOf(p.x, p.z), [tx, tz] = off(a + b.way * .2, b.out + 2 * Math.sin(this.time * .17 + b.dy * 40)), y = big ? .5 + .4 * Math.sin(this.time * .5) : 4.2 + 1.3 * Math.sin(this.time * .33 + b.dy * 30), was = p.y, w = this.steer(b, tx, tz, big ? 4.2 : 4.8, 1.2, dt); p.y += (y - p.y) * ease(1.5, dt); this.wings(b, dt, w, (p.y - was) / Math.max(dt, .001), 0); p.ground = Math.max(WATER_Y, groundAt(p.x, p.z)); p.shade = big ? .10 : 0; }
  private float(b: Beast, dt: number, hx: number, hz: number, d: number): void { const p = b.p; let [tx, tz] = off(angleOf(p.x, p.z) + b.way * .05, b.out), v = .16; if (d < 3) { tx = p.x + (p.x - hx) * 2; tz = p.z + (p.z - hz) * 2; v = 1.0; } this.steer(b, tx, tz, v, .7, dt); p.fold = 1; p.y = WATER_Y - .23 + .03 * Math.sin(this.time * 1.5); p.roll = .05 * Math.sin(this.time * 1.2); p.pitch = .04 * Math.sin(this.time * .9); p.phase = (p.phase + dt * 5) % (TAU * 50); p.stride = .3; p.shade = 0; }
  dispose(): void { this.zoo.dispose(); }
}
