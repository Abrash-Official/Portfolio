import type { Look, MeshBatch } from './MeshBatch';
import { FX } from './MeshBatch';
import { WALL_T } from './layout';
import type { RoomId } from './layout';

/** An opening in one of the two tall outer walls. c: middle along the wall, y: sill, w and h: size. */
export interface WallWindow { axis: 'x' | 'z'; at: number; c: number; w: number; y: number; h: number; room: RoomId; paint: string }
const TEAL = '#3f7f86', CREAM = '#f6ead0', SILL = '#e2cfa8', BEAM = '#8a5532';
export const WINDOWS: WallWindow[] = [
  { axis: 'x', at: -11, c: -12.15, w: .95, y: .92, h: 1.10, room: 'projects', paint: TEAL }, { axis: 'x', at: -11, c: -6.5, w: 1.5, y: 1.70, h: .52, room: 'projects', paint: TEAL }, { axis: 'z', at: -13, c: -5.6, w: 1.5, y: 1.10, h: 1.02, room: 'projects', paint: TEAL },
  { axis: 'x', at: -11, c: 1.65, w: 1.15, y: .87, h: 1.20, room: 'achievements', paint: '#b8434a' }, { axis: 'x', at: -11, c: 11.40, w: 1.35, y: .87, h: 1.20, room: 'achievements', paint: '#b8434a' }, { axis: 'z', at: -13, c: 3.20, w: 1.2, y: .98, h: 1.05, room: 'gaming', paint: '#6d58b0' },
];
/** The pane in every inside door: width, height, and how far up it starts. */
export const DOOR_PANE = { w: .60, h: .58, y: 1.20 };

/** A real opening with frame, bars and glass. Local x runs along the wall, +z points outdoors. */
export function windowFrame(b: MeshBatch, w: number, y: number, h: number): void {
  const T = WALL_T, k: Look = { c: CREAM, ink: 'thin', bottom: true }, m: Look = { c: CREAM, ink: 'none', bottom: true };
  for (const s of [-1, 1]) b.box(.09, h + .18, T + .10, s * (w / 2 + .045), y - .09, 0, k); b.box(w, .09, T + .10, 0, y + h, 0, k); b.box(w + .34, .07, T + .30, 0, y - .07, 0, { ...k, c: SILL });
  const n = Math.max(2, Math.round(w / .62)); for (let i = 1; i < n; i++) b.box(.04, h, .05, i / n * w - w / 2, y, 0, m); if (h > .7) b.box(w, .04, .05, 0, y + h * .64, 0, m); b.pane(w, h, 0, y + h / 2, 0);
}
/** What hangs on the outside of it: shutters, and a box of flowers under the bigger ones. */
export function windowDress(b: MeshBatch, w: number, y: number, h: number, paint: string): void {
  const z = WALL_T / 2 + .03; for (const s of [-1, 1]) { b.box(.36, h + .10, .05, s * (w / 2 + .29), y - .05, z, { c: paint, fx: FX.GRAIN, bottom: true }); for (let i = 0; i < 4; i++) b.box(.27, .035, .02, s * (w / 2 + .29), y + (i + .7) * h / 4.6, z + .03, { c: '#2f656b', ink: 'none' }); }
  if (h < .7) return; const W = w * .92, fy = y - .07, fz = z + .01; b.box(W + .10, .17, .20, 0, fy - .17, fz + .10, { c: BEAM, fx: FX.GRAIN, bottom: true }); const n = Math.round(W / .17);
  for (let i = 0; i < n; i++) { const x = (i + .5) / n * W - W / 2; b.ball(.085, .075, .085, x, fy + .035, fz + .10, { c: '#6f9a45', top: '#8fb552', fx: FX.LEAF, ink: 'hull' }, .1, 5); if (i % 2 === 0) b.ball(.042, .038, .042, x + .03, fy + .115, fz + .13, { c: ['#ef7f6a', '#fff3d6', '#f7b2bd'][(i / 2) % 3], ink: 'none' }, 0, 5); }
}
/** Which way to turn so that +z points outdoors through the tall north and west walls. */
export const outward = (v: WallWindow): number => v.axis === 'x' ? Math.PI : -Math.PI / 2;
