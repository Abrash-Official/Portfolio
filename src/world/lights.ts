import type { LampSampler } from './MeshBatch';
import { BONE, CEIL, GATE, roomAt } from './layout';
import type { RoomId } from './layout';

/** warm: ordinary bulbs. floor: the shaded floor lamp. neon and screen: coloured light that also counts by day. */
type Kind = 'warm' | 'floor' | 'neon' | 'screen' | 'fire';
/** One light he can switch. `use`: where he stands to reach it, where the prompt floats, and the box a click has to hit. */
export interface Light { id: string; room: RoomId; kind: Kind; name: string; /** screens have no switch */ fixed?: boolean; use?: { spot: [number, number]; anchor: [number, number, number]; size: [number, number, number]; r?: number; /** hangs from the ceiling: only there when the roof is on */ lid?: boolean } }
/** A point light belonging to a light above; several may belong to one. `halo` is the size of its glow. */
interface Lamp { of: string; x: number; y: number; z: number; r: number; k: number; halo?: number }

const HAND: [number, number, number] = [.40, .50, .40];
const sconce = (id: string, room: RoomId, x: number, z: number, dx: number, dz: number, y = 1.72): Light => ({ id, room, kind: 'warm', name: 'wall lamp', use: { spot: [x + dx * .75, z + dz * .75], anchor: [x, y + .34, z], size: HAND, r: .8 } });
const post = (id: string, x: number, z: number, y: number, dx: number, dz: number): Light => ({ id, room: 'outside', kind: 'warm', name: 'garden lamp', use: { spot: [x + dx * .7, z + dz * .7], anchor: [x, y + .55, z], size: [.45, .7, .45], r: 1.0 } });
const hanging = (id: string, room: RoomId, x: number, z: number, kind: Kind = 'warm'): Light => ({ id, room, kind, name: 'ceiling lamps', use: { spot: [x, z], anchor: [x, 2.48, z], size: [.60, .42, .60], r: 0, lid: true } });

/** At most eight to a room: that is how many each point of the house can remember. Rooms stay together. */
export const LIGHTS: Light[] = [
  sconce('liv-w1', 'living', -1.62, -2.78, 0, 1), sconce('liv-w2', 'living', 1.56, -2.78, 0, 1), sconce('liv-w3', 'living', -5.28, 5.35, 1, 0), sconce('liv-w4', 'living', 5.28, 5.6, -1, 0),
  { id: 'liv-table', room: 'living', kind: 'warm', name: 'table lamp', use: { spot: [4.55, .95], anchor: [5.12, 1.42, .75], size: [.42, .55, .42], r: .75 } },
  { id: 'liv-floor', room: 'living', kind: 'floor', name: 'floor lamp', use: { spot: [2.35, 2.0], anchor: [1.98, 1.95, 2.55], size: [.56, 1.8, .56], r: 1.0 } },
  hanging('liv-ceil', 'living', -2.9, 2.6), { id: 'liv-tv', room: 'living', kind: 'screen', name: 'television', fixed: true },
  sconce('pro-w1', 'projects', -8.42, -10.78, 0, 1), sconce('pro-w2', 'projects', -4.50, -10.78, 0, 1), sconce('pro-w3', 'projects', -12.78, -9.6, 1, 0, 1.85),
  { id: 'pro-desk', room: 'projects', kind: 'warm', name: 'desk lamp', use: { spot: [-4.85, -10.0], anchor: [-5.48, 1.45, -10.5], size: [.42, .55, .42], r: .75 } }, hanging('pro-ceil', 'projects', -8.6, -6.6), { id: 'pro-screens', room: 'projects', kind: 'screen', name: 'screens', fixed: true },
  { id: 'ach-pictures', room: 'achievements', kind: 'warm', name: 'picture lights', use: { spot: [9.65, -10.1], anchor: [9.1, 2.42, -10.8], size: [.6, .3, .4], r: .8 } }, hanging('ach-ceil', 'achievements', 3.4, -6.0),
  { id: 'gam-neon', room: 'gaming', kind: 'neon', name: 'neon sign', use: { spot: [-12.3, 2.35], anchor: [-12.85, 2.32, 1.2], size: [.3, .7, 1.9], r: .7 } }, { id: 'gam-strips', room: 'gaming', kind: 'neon', name: 'light strips', use: { spot: [-12.25, -.75], anchor: [-12.85, .62, -.75], size: [.25, .35, 1.0], r: .7 } },
  sconce('gam-w1', 'gaming', -5.72, 1.6, -1, 0), hanging('gam-ceil', 'gaming', -9.3, 1.2, 'neon'), { id: 'gam-snake', room: 'gaming', kind: 'screen', name: 'screens', fixed: true }, { id: 'gam-breaker', room: 'gaming', kind: 'neon', name: 'screens', fixed: true },
  { id: 'gar-tubes', room: 'garage', kind: 'warm', name: 'workbench lights', use: { spot: [9.0, -1.75], anchor: [9.0, 2.42, -2.8], size: [4.6, .22, .3], r: .55 } }, sconce('gar-w1', 'garage', 5.72, 1.7, 1, 0), hanging('gar-ceil', 'garage', 9.2, 2.0),
  post('out-gate1', 13.75, GATE.z0 - .75, 1.83, 1, 0), post('out-gate2', 13.75, GATE.z1 + .75, 1.83, 1, 0), post('out-path', 1.35, 9.3, 1.63, 0, 1), post('out-west', -12.4, 7.4, 1.63, 0, 1),
  { id: 'out-beach', room: 'outside', kind: 'warm', name: 'torch', use: { spot: [.35, 17.2], anchor: [.35, 2.05, 16.6], size: [.4, .7, .4], r: .9 } }, { id: 'out-hut', room: 'outside', kind: 'warm', name: 'party lights', use: { spot: [24.5, 6.3], anchor: [25.1, 1.95, 6.7], size: [.4, .5, .6], r: .7 } },
  { id: 'out-fire', room: 'outside', kind: 'fire', name: 'campfire', use: { spot: [-13.6, 19.95], anchor: [-13.6, 1.05, 18.9], size: [1.2, 1.05, 1.2], r: 1.05 } },
];
/** Wall switches: one press for every light in the room. y is the middle of the plate; `yaw` is the way it faces. */
export const SWITCHES: { room: Exclude<RoomId, 'outside'>; x: number; z: number; yaw: number; bone: number }[] = [
  { room: 'living', x: 2.98, z: -2.92, yaw: 0, bone: BONE.WALL + 2 }, { room: 'projects', x: -1.72, z: -10.92, yaw: 0, bone: 0 }, { room: 'achievements', x: -.42, z: -4.2, yaw: Math.PI / 2, bone: BONE.WALL + 4 },
  { room: 'gaming', x: -8.42, z: -2.92, yaw: 0, bone: BONE.WALL }, { room: 'garage', x: 5.58, z: 2.52, yaw: Math.PI / 2, bone: BONE.WALL + 6 },
];

const LAMPS: Lamp[] = [
  { of: 'liv-w1', x: -1.62, y: 1.72, z: -2.78, r: 4.6, k: .62, halo: .85 }, { of: 'liv-w2', x: 1.56, y: 1.72, z: -2.78, r: 4.6, k: .62, halo: .85 }, { of: 'liv-w3', x: -5.28, y: 1.72, z: 5.35, r: 5.2, k: .80, halo: .85 }, { of: 'liv-table', x: 5.12, y: 1.45, z: .75, r: 4.2, k: .55, halo: .75 }, { of: 'liv-w4', x: 5.28, y: 1.72, z: 5.6, r: 4.8, k: .60, halo: .80 },
  { of: 'liv-floor', x: 1.98, y: 1.58, z: 2.55, r: 5.6, k: 1.05, halo: 1.8 }, { of: 'liv-tv', x: -.05, y: 1.3, z: -2.2, r: 4.2, k: .60, halo: 2.6 }, { of: 'liv-ceil', x: -2.9, y: 2.4, z: 2.6, r: 4.6, k: .30 }, { of: 'liv-ceil', x: 2.9, y: 2.4, z: 4.4, r: 4.6, k: .30 },
  { of: 'pro-w1', x: -8.42, y: 1.72, z: -10.78, r: 7.0, k: .78, halo: .85 }, { of: 'pro-w2', x: -4.50, y: 1.72, z: -10.78, r: 7.0, k: .78, halo: .85 }, { of: 'pro-w3', x: -12.8, y: 1.85, z: -9.6, r: 6.0, k: .62, halo: .8 }, { of: 'pro-desk', x: -5.56, y: 1.12, z: -10.42, r: 2.2, k: .50, halo: .55 }, { of: 'pro-ceil', x: -4.6, y: 2.2, z: -4.6, r: 5.6, k: .50 }, { of: 'pro-ceil', x: -8.6, y: 2.4, z: -6.6, r: 4.6, k: .25 },
  { of: 'pro-screens', x: -6.5, y: 1.25, z: -10.2, r: 3.0, k: .62, halo: 1.7 }, { of: 'pro-screens', x: -11.1, y: 1.2, z: -5.4, r: 2.6, k: .42, halo: 1.3 }, { of: 'pro-screens', x: -8.95, y: 1.2, z: -5.4, r: 2.6, k: .42, halo: 1.3 }, { of: 'pro-screens', x: -1.95, y: 1.2, z: -5.4, r: 2.6, k: .42, halo: 1.3 },
  ...[3.6, 5.8, 8.0, 9.9].map(x => ({ of: 'ach-pictures', x, y: 2.15, z: -10.6, r: 5.8, k: .52, halo: .9 })), { of: 'ach-ceil', x: 6.35, y: 1.9, z: -5.6, r: 5.2, k: .62 }, { of: 'ach-ceil', x: .45, y: 1.7, z: -7.85, r: 4.2, k: .50 }, { of: 'ach-ceil', x: 11.6, y: 1.6, z: -6, r: 4.8, k: .50 },
  { of: 'gam-neon', x: -12.7, y: 1.7, z: .95, r: 5.4, k: 1.0, halo: 2.9 }, { of: 'gam-strips', x: -12.7, y: 1.0, z: 3.6, r: 4.0, k: .55 }, { of: 'gam-snake', x: -11.35, y: 1.35, z: -1.8, r: 3.4, k: .70, halo: 1.7 }, { of: 'gam-breaker', x: -9.35, y: 1.35, z: -1.8, r: 3.4, k: .70, halo: 1.7 }, { of: 'gam-w1', x: -5.72, y: 1.72, z: 1.6, r: 4.0, k: .50, halo: .8 }, { of: 'gam-ceil', x: -9.3, y: 2.4, z: 1.2, r: 4.4, k: .30 },
  ...[6.9, 9.0, 11.0].map(x => ({ of: 'gar-tubes', x, y: 2.2, z: -2.6, r: 6.4, k: .55, halo: 1.1 })), { of: 'gar-ceil', x: 12.6, y: 1.9, z: 3.3, r: 6.4, k: .70 }, { of: 'gar-w1', x: 5.72, y: 1.72, z: 1.7, r: 5.4, k: .62, halo: .8 },
  { of: 'out-gate1', x: 13.75, y: 1.83, z: GATE.z0 - .75, r: 4.4, k: .85, halo: 1.7 }, { of: 'out-gate2', x: 13.75, y: 1.83, z: GATE.z1 + .75, r: 4.4, k: .85, halo: 1.7 }, { of: 'out-path', x: 1.35, y: 1.63, z: 9.3, r: 4.4, k: .85, halo: 1.7 }, { of: 'out-west', x: -12.4, y: 1.63, z: 7.4, r: 4.4, k: .85, halo: 1.7 },
  { of: 'out-beach', x: .35, y: 1.70, z: 16.6, r: 5.0, k: .85, halo: 1.7 }, { of: 'out-hut', x: 25.1, y: 1.6, z: 6.7, r: 4.6, k: .60, halo: 1.1 }, { of: 'out-hut', x: 25.1, y: 1.6, z: 9.7, r: 4.6, k: .60, halo: 1.1 }, { of: 'out-fire', x: -13.6, y: .62, z: 18.9, r: 6.0, k: 1.1, halo: 2.4 },
];

const INDEX = new Map(LIGHTS.map((l, i) => [l.id, i])), START = new Map<RoomId, number>(); LIGHTS.forEach((l, i) => { if (!START.has(l.room)) START.set(l.room, i); });
/** Room for eight lights counted from the start of any room, so that no shader ever reads past the end. */
export const LIGHT_SLOTS = Math.max(...START.values()) + 8;
/** The mark that makes a shade or bulb go dark together with its light. */
export const bulb = (id: string): number => { const i = INDEX.get(id); if (i === undefined) throw new Error(`No light called "${id}"`); return i + 1; };
/** Glows to draw: place, size, which light, how strong. */
export const HALOS = LAMPS.filter(l => l.halo).map(l => { const i = INDEX.get(l.of)!; return { at: [l.x, l.y, l.z], look: [l.halo!, i, LIGHTS[i].kind === 'screen' ? .16 : .34, 0] }; });

const placed = LAMPS.map(l => { const i = INDEX.get(l.of)!; return { ...l, i, room: LIGHTS[i].room }; });
const spill = (l: Lamp, x: number, y: number, z: number): number => { const d2 = (x - l.x) ** 2 + (y - l.y) ** 2 + (z - l.z) ** 2, q = Math.max(0, 1 - Math.sqrt(d2) / l.r); return l.k * q * (.30 + .85 * q) * 1.25; };
/** What each of a room's lights gives at a point: eight strengths, then the number of the room's first light. */
export const lampSampler: LampSampler = (x, y, z, nx, ny, nz) => {
  const out = [0, 0, 0, 0, 0, 0, 0, 0, 0]; if (y < -.6 || y > CEIL + .08) return out; const room = roomAt(x + nx * .14, z + nz * .14), first = START.get(room)!; out[8] = first;
  for (const l of placed) { if (l.room !== room) continue; const s = spill(l, x, y, z); if (!s) continue; const d = Math.hypot(l.x - x, l.y - y, l.z - z) || 1, f = ((l.x - x) * nx + (l.y - y) * ny + (l.z - z) * nz) / d; out[l.i - first] += s * Math.max(.18, .45 + .55 * f); }
  for (let i = 0; i < 8; i++) out[i] = Math.min(1, out[i]); return out;
};

const COLOUR: Record<Kind, [number, number, number]> = { warm: [1.22, .78, .38], floor: [1.05, .70, .36], neon: [.86, .32, .92], screen: [.30, .62, .82], fire: [1.30, .66, .24] };
/** Which lights are on, fading softly between the two. `values` is what the shaders read: colour times brightness, and in w how far on. */
export class LightBoard {
  readonly on = LIGHTS.map(() => true); readonly values = new Float32Array(LIGHT_SLOTS * 4); private readonly k = LIGHTS.map(() => 1);
  index(id: string): number { return INDEX.get(id)!; }
  isOn(id: string): boolean { return this.on[INDEX.get(id)!]; }
  /** Returns whether it is on now. */
  toggle(id: string): boolean { const i = INDEX.get(id)!; return this.on[i] = !this.on[i]; }
  private of(room: RoomId): number[] { return LIGHTS.flatMap((l, i) => l.room === room && !l.fixed ? [i] : []); }
  anyOn(room: RoomId): boolean { return this.of(room).some(i => this.on[i]); }
  /** The wall switch: off if anything is on, otherwise everything on. */
  toggleRoom(room: RoomId): boolean { const to = !this.anyOn(room); for (const i of this.of(room)) this.on[i] = to; return to; }
  /** Every lamp indoors is off. */
  get allOff(): boolean { return LIGHTS.every((l, i) => l.fixed || l.room === 'outside' || !this.on[i]); }
  update(dt: number, night: number, roof: number): void {
    const day = .16 + .30 * roof, power: Record<Kind, number> = { warm: day + (1 - day) * night, floor: .30 + .70 * night, neon: .42 + .58 * night, screen: .14 + .86 * night, fire: .30 + .70 * night }, e = 1 - Math.exp(-11 * dt), V = this.values;
    LIGHTS.forEach((l, i) => { const to = this.on[i] ? 1 : 0; let k = this.k[i] += (to - this.k[i]) * e; if (Math.abs(k - to) < .004) k = this.k[i] = to; const c = COLOUR[l.kind], p = power[l.kind] * k; V[i * 4] = c[0] * p; V[i * 4 + 1] = c[1] * p; V[i * 4 + 2] = c[2] * p; V[i * 4 + 3] = k; });
  }
  /** Lamplight at a point on the floor, for tinting people, the cat and the motorbike. */
  sample(x: number, z: number, out: { x: number; y: number; z: number }): void {
    out.x = out.y = out.z = 0; const room = roomAt(x, z), V = this.values; for (const l of placed) { if (l.room !== room) continue; const s = spill(l, x, 1.0, z); if (s > 0) { out.x += V[l.i * 4] * s; out.y += V[l.i * 4 + 1] * s; out.z += V[l.i * 4 + 2] * s; } }
  }
}
