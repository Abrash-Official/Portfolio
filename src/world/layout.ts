import { atStrip, BRIDGE, deckAt, onDeck, onStrip, paved, RIM, SPEEDWAY } from './circuit';

/** The floor plan. x runs east, z runs south (towards the camera), 1 unit is about a metre. */
export type RoomId = 'living' | 'projects' | 'achievements' | 'gaming' | 'garage' | 'outside';
export interface Rect { x0: number; z0: number; x1: number; z1: number }

export const ROOMS: Record<Exclude<RoomId, 'outside'>, Rect & { name: string; spawn: [number, number]; yaw: number }> = {
  living: { x0: -5.5, z0: -3, x1: 5.5, z1: 8, name: 'Living Room', spawn: [-.6, 5.1], yaw: .5 },
  projects: { x0: -13, z0: -11, x1: -.5, z1: -3, name: 'Projects Studio', spawn: [-4.6, -5.2], yaw: .3 },
  achievements: { x0: -.5, z0: -11, x1: 13, z1: -3, name: 'Achievement Gallery', spawn: [4.6, -4.7], yaw: .3 },
  gaming: { x0: -13, z0: -3, x1: -5.5, z1: 5.5, name: 'Arcade Lounge', spawn: [-7.4, 3.6], yaw: .2 },
  garage: { x0: 5.5, z0: -3, x1: 13, z1: 6.5, name: 'Garage Workshop', spawn: [7.4, 3.5], yaw: .4 },
};
/** Where he appears in the third-person view: x, z and the way he faces, with room behind him for the camera. */
export const ARRIVE: Record<Exclude<RoomId, 'outside'>, [number, number, number]> = { living: [-.7, 4.7, 3.05], projects: [-5.2, -5.7, 3.5], achievements: [1.9, -5.5, 2.35], gaming: [-8.0, 3.0, 3.85], garage: [7.5, 1.7, 2.8] };
export const ROOM_IDS = Object.keys(ROOMS) as Exclude<RoomId, 'outside'>[];
export const OUTSIDE_NAME = 'Garden', BEACH_NAME = 'Beach', TRACK_NAME = 'Race Track', STRIP_NAME = 'Speed Strip';

export function roomAt(x: number, z: number): RoomId {
  for (const id of ROOM_IDS) { const r = ROOMS[id]; if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return id; }
  return 'outside';
}

export const WALL_T = .16, WALL_H = 2.35, WALL_LOW = .46, DOOR_W = 1.24, DOOR_H = 2.06;
/** Ceiling height when the roof is on (third-person view). */
export const CEIL = 2.95;
export const WALL_COL: Record<RoomId, string> = { living: '#f2ddb6', projects: '#a3c2b0', achievements: '#dfb974', gaming: '#6a5aa6', garage: '#c9bda8', outside: '#f4e6ca' };

/** Interior walls stand up behind the visitor and sink away in front of them, like a pop-up book. Bone index = position + 1. */
export interface WallDef { axis: 'x' | 'z'; at: number; from: number; to: number; sides: [RoomId, RoomId] }
export const WALLS: WallDef[] = [
  { axis: 'x', at: -3, from: -12.92, to: -5.5, sides: ['projects', 'gaming'] },
  { axis: 'x', at: -3, from: -5.5, to: -.5, sides: ['projects', 'living'] },
  { axis: 'x', at: -3, from: -.5, to: 5.5, sides: ['achievements', 'living'] },
  { axis: 'x', at: -3, from: 5.5, to: 12.92, sides: ['achievements', 'garage'] },
  { axis: 'z', at: -.5, from: -10.92, to: -3.08, sides: ['projects', 'achievements'] },
  { axis: 'z', at: -5.5, from: -2.92, to: 7.92, sides: ['gaming', 'living'] },
  { axis: 'z', at: 5.5, from: -2.92, to: 7.92, sides: ['living', 'garage'] },
];
/** Which interior walls (by index) step down while the visitor is in a room. */
export const LOWERED: Record<RoomId, number[]> = {
  living: [6], projects: [0, 1, 2, 4, 5], achievements: [2, 3, 6], gaming: [5], garage: [], outside: [0, 1, 2, 3, 4, 5, 6],
};

export interface DoorDef { id: string; axis: 'x' | 'z'; at: number; c: number; rooms: [RoomId, RoomId]; label: string; sign: [string, string] }
export const DOORS: DoorDef[] = [
  { id: 'projects', axis: 'x', at: -3, c: -3.9, rooms: ['projects', 'living'], label: 'Projects Studio', sign: ['LIVING ROOM', 'PROJECTS'] },
  { id: 'achievements', axis: 'x', at: -3, c: 3.9, rooms: ['achievements', 'living'], label: 'Achievement Gallery', sign: ['LIVING ROOM', 'ACHIEVEMENTS'] },
  { id: 'gaming', axis: 'z', at: -5.5, c: 3.6, rooms: ['gaming', 'living'], label: 'Arcade Lounge', sign: ['ARCADE', 'LIVING ROOM'] },
  { id: 'garage', axis: 'z', at: 5.5, c: 3.5, rooms: ['living', 'garage'], label: 'Garage', sign: ['LIVING ROOM', 'GARAGE'] },
  { id: 'front', axis: 'x', at: 8, c: 2.6, rooms: ['living', 'outside'], label: 'Front Door', sign: ['GARDEN', 'WELCOME'] },
];
/** The roll-up garage door, in the east wall. */
export const GATE = { x: 13, z0: 1.6, z1: 5.0, h: 2.1, panels: 5 };

/** Where a house achievement's trophy stands: four steps of eight, each higher, further back and half a step along. */
export const STEPS = { per: 8, gap: .70, y: [.30, .68, 1.06, 1.44], z: [-6.02, -6.52, -7.02, -7.54] };
export const trophyAt = (i: number): [number, number, number] => { const row = Math.floor(i / STEPS.per); return [6.35 + (i % STEPS.per - (STEPS.per - 1) / 2 + (row % 2 ? .25 : -.25)) * STEPS.gap, STEPS.y[row], STEPS.z[row]]; };

/** The cat's corner of the living room: its bed and its bowls. */
export const CAT_BED: [number, number] = [4.55, 6.6], BOWLS = { food: [4.98, 5.10], water: [4.98, 5.56] } as { food: [number, number]; water: [number, number] };
/** Every door has a small flap at the bottom: width, height and how far off the floor. */
export const FLAP = { w: .30, h: .35, y: .04 };

/** The island: a rounded rectangle the visitor may walk on. */
export const ISLAND = { cx: .6, cz: -.6, rx: 20.5, rz: 16.2, pow: 3.4 };
/** < 1 inside the island. */
export const islandAt = (x: number, z: number, shrink = 0): number => {
  const a = Math.abs(x - ISLAND.cx) / (ISLAND.rx - shrink), b = Math.abs(z - ISLAND.cz) / (ISLAND.rz - shrink);
  return Math.pow(Math.pow(a, ISLAND.pow) + Math.pow(b, ISLAND.pow), 1 / ISLAND.pow);
};

/** Sea level: the beach slopes down into it. */
export const WATER_Y = -.8;
/** The waterline: a wider ring round the grass, with most of the room in front of the house. */
export const COAST = { cx: 3.75, cz: 4, rx: 30.25, rz: 27 };
/** Both outlines wander in and out a little. `a` is the direction seen from the middle. */
export const wander = (a: number): number => 1 + .022 * Math.sin(a * 5 + 1) + .014 * Math.sin(a * 11);
type Ring = { cx: number; cz: number; rx: number; rz: number };
/** A point on a ring in direction a, k times as far out. */
export const ringAt = (r: Ring, a: number, k = 1): [number, number] => { const s = Math.sin(a), c = Math.cos(a), l = Math.pow(Math.pow(Math.abs(s), ISLAND.pow) + Math.pow(Math.abs(c), ISLAND.pow), -1 / ISLAND.pow) * wander(a) * k; return [r.cx + s * l * r.rx, r.cz + c * l * r.rz]; };
/** < 1 inside a ring. */
const within = (r: Ring, x: number, z: number): number => { const a = (x - r.cx) / r.rx, b = (z - r.cz) / r.rz; return Math.pow(Math.pow(Math.abs(a), ISLAND.pow) + Math.pow(Math.abs(b), ISLAND.pow), 1 / ISLAND.pow) / wander(Math.atan2(a, b)); };
export const coastAt = (x: number, z: number): number => within(COAST, x, z);
/** Metres to the waterline of one island. */
function shore(r: Ring, x: number, z: number, out?: { x: number; z: number }): number {
  const u = within(r, x, z), p = ISLAND.pow, a = (x - r.cx) / r.rx, b = (z - r.cz) / r.rz, q = Math.pow(Math.max(u, .05), 1 - p), gx = Math.sign(a) * q * Math.pow(Math.abs(a), p - 1) / r.rx, gz = Math.sign(b) * q * Math.pow(Math.abs(b), p - 1) / r.rz, l = Math.max(.004, Math.hypot(gx, gz)); if (out) { out.x = gx / l; out.z = gz / l; } return (1 - u) / l;
}
/** The same for the island of the race track. */
export const farShore = (x: number, z: number, out?: { x: number; z: number }): number => shore(SPEEDWAY, x, z, out);
/** Over there rather than at home? */
export const atTrack = (x: number, z: number): boolean => x > 41 && !atStrip(x, z) && (x > 60 || farShore(x, z) > -8);
/** Metres to the waterline: more than 0 on land, less than 0 in the sea. `out` receives the way to the water. */
export function shoreAt(x: number, z: number, out?: { x: number; z: number }): number {
  if (z < -26 && onStrip(x, z)) { if (out) out.x = out.z = 0; return Math.max(4, farShore(x, z)); } if (onDeck(x, z) && x > 30) { if (out) out.x = out.z = 0; return Math.max(4, shore(COAST, x, z)); } if (x < 24) return shore(COAST, x, z, out); const far = farShore(x, z), near = shore(COAST, x, z, out); if (far <= near) return near; if (out) farShore(x, z, out); return far;
}
/** He can wade this far in, in metres past the waterline. */
export const WADE = 1.2;
/** He can swim this far out. The sharks keep to the water beyond DANGER; whoever comes back nearer than SAFE is left alone. */
export const SWIM = 30, DANGER = 13, SAFE = 9;
/** The spot in the sea or on the beach in the same direction from the middle of the island as (x, z), `d` metres past the waterline. */
export const seaSpot = (x: number, z: number, d: number): [number, number] => { const a = Math.atan2((x - COAST.cx) / COAST.rx, (z - COAST.cz) / COAST.rz); let k = 1 + d / 29; for (let i = 0; i < 3; i++) { const [u, v] = ringAt(COAST, a, k); k += (d + shoreAt(u, v)) / 29; } return ringAt(COAST, a, k); };
/** How high the sand lies this far from the water: level, then a gentle slope, on into the sea. */
const dune = (d: number): number => d < 0 ? WATER_Y + .163 * d - .07 * Math.max(0, -d - 1.4) ** 2 : -.04 - .76 * Math.pow(Math.max(0, 1 - d / 7), 1.5);
export const sandAt = (x: number, z: number): number => dune(x < 24 ? shore(COAST, x, z) : Math.max(shore(COAST, x, z), farShore(x, z)));
/** Height of the ground out of doors and in: 0 in the house and on the grass, which ends in a small step down to the sand. */
export function groundAt(x: number, z: number): number {
  if (z < -26 && onStrip(x, z)) return 0;
  if (x > BRIDGE.start && x < BRIDGE.end) { const off = Math.abs(z - BRIDGE.z) - BRIDGE.half; if (off <= 0) return deckAt(x); if (off < 3 && (x < BRIDGE.w0 + 1 || x > BRIDGE.w1 - 1)) return Math.max(land(x, z), deckAt(x) - off * .55); }   // sand banked up against the road
  return land(x, z);
}
function land(x: number, z: number): number {
  if (x > 38) { const d = farShore(x, z); if (d >= RIM + .6) return 0; const k = Math.min(1, Math.max(0, (RIM + .6 - d) / .6)); return dune(d) * k * k * (3 - 2 * k); } const e = islandAt(x, z); if (e < .95) return 0; const g = e / wander(Math.atan2((x - ISLAND.cx) / ISLAND.rx, (z - ISLAND.cz) / ISLAND.rz)); if (g < 1) return 0; const s = sandAt(x, z), k = Math.min(1, (g - 1) / .022); return s * k * k * (3 - 2 * k); }
/** Out on the beach rather than on the grass? */
export const onSand = (x: number, z: number): boolean => { if (z < -26 && onStrip(x, z)) return false; if (x > 38) return !onDeck(x, z) && farShore(x, z) < RIM + .2; if (onDeck(x, z)) return false; const e = islandAt(x, z); return e > .95 && e / wander(Math.atan2((x - ISLAND.cx) / ISLAND.rx, (z - ISLAND.cz) / ISLAND.rz)) > 1.008; };

/** What is underfoot: it decides how steps and tyres sound, and how fast one gets along. */
export type Surface = 'wood' | 'rug' | 'tile' | 'stone' | 'grass' | 'sand' | 'wet' | 'water';
const RUGS: [number, number, number, number][] = [[-2.55, -1.25, 2.55, 2.95]];
export function surfaceAt(x: number, z: number): Surface {
  const room = roomAt(x, z); if (room !== 'outside') { if (RUGS.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3])) return 'rug'; return room === 'achievements' ? 'tile' : room === 'garage' ? 'stone' : 'wood'; }
  if (onDeck(x, z) || onStrip(x, z)) return 'stone'; if (onSand(x, z)) { const d = shoreAt(x, z); return d < -.15 ? 'water' : d < 1.5 ? 'wet' : 'sand'; }
  if (x > 38) return paved(x, z) ? 'stone' : 'grass'; if (x > 13 && x < 19.1 && z > GATE.z0 - .25 && z < GATE.z1 + .25) return 'stone'; if (z > 8 && z < 14.2 && Math.abs(x - 2.6 - Math.sin((z - 9.15) * .98) * .35) < .44) return 'stone'; return 'grass';
}

/** Towards the key light. Shared by the house, its shadow map and the avatar. */
export const KEY_LIGHT: [number, number, number] = [-.36, .72, .60];
export const CAMERA_AZIMUTH = .50, CAMERA_PITCH = .74;

/* Bones: rigid parts animated inside the one house mesh. */
export const BONE = { STATIC: 0, WALL: 1, DOOR: 8, GATE: 13, /** what is left in the cat's bowls */ FOOD: 30, LAMP: 31, ROOF: 32, /** motorbike: frame, bars, front wheel, back wheel, stand */ BIKE: 33, WATER: 38, /** the cat flap in each door */ FLAP: 39, COUNT: 44 } as const;
