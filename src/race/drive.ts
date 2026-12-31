/** How a car moves: no pictures, no sound, so the same steps can run on a server. */
export interface Handling { top: number; push: number; grip: number; /** wings: more grip the faster it goes, times speed squared */ down: number; /** how quickly it answers the wheel */ sharp: number; brake: number; slide: number; gears: number }
export interface Body { x: number; z: number; yaw: number; /** speed forwards and to the left, in metres a second */ v: number; u: number; /** turning speed */ w: number; steer: number }
export interface Controls { gas: number; turn: number; hand: boolean; /** Shift: all it has */ fast: boolean }
/** What the ground gives: share of the grip, and how hard it holds the wheels back. */
export interface Ground { grip: number; drag: number }
export const GROUND: Record<string, Ground> = { stone: { grip: 1, drag: 0 }, grass: { grip: .55, drag: .30 }, sand: { grip: .46, drag: .55 }, wet: { grip: .5, drag: .50 }, water: { grip: .4, drag: 1.6 } };
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const REVERSE = 8;

/** One step. `base` is the distance between the axles. */
export function drive(s: Body, h: Handling, c: Controls, g: Ground, base: number, dt: number): void {
  const pace = Math.abs(s.v), top = h.top * (c.fast ? 1 : .72) * (1 - .55 * Math.min(1, g.drag));
  // pedals
  let a: number; if (c.gas > 0) a = s.v < -.3 ? h.brake : s.v > top * c.gas ? -Math.min(4 + g.drag * 10, (s.v - top * c.gas) * 3) : h.push * (c.fast ? 1 : .85) * (g.drag ? .7 : 1) * (1 - Math.pow(Math.max(0, s.v) / top, 2.2)) * (.35 + .65 * c.gas); else if (c.gas < 0) a = s.v > .3 ? -h.brake * (g.drag ? .55 : 1) : s.v > -REVERSE ? -h.push * .55 : 0; else a = -Math.sign(s.v) * Math.min(pace / Math.max(dt, .001), 1.6 + pace * .07 + g.drag * 9);
  if (c.hand) a = -Math.sign(s.v) * Math.min(pace / Math.max(dt, .001), h.brake * .55); s.v += a * dt; s.v -= Math.sign(s.v) * Math.min(pace, g.drag * pace * .35 * dt);
  // the front wheels turn less the faster it goes, just enough to use all the grip there is
  const hold = (h.grip + h.down * pace * pace) * g.grip, lock = Math.min(.60, Math.atan(base * hold * 1.12 / Math.max(4, pace * pace))); s.steer += (c.turn * lock - s.steer) * (1 - Math.exp(-(c.turn ? h.sharp : h.sharp + 3) * dt));
  const loose = c.hand && pace > 3 ? .42 : 1 - h.slide * .30 * Math.max(0, c.gas) * (c.fast ? 1 : .4) * Math.min(1, Math.abs(s.steer) * 6), want = s.v * Math.tan(s.steer) / base * (c.hand && pace > 5 ? 1.45 : 1);
  s.w += (want - s.w) * (1 - Math.exp(-(6 + h.sharp * .7) * dt)); const d = s.w * dt, cos = Math.cos(d), sin = Math.sin(d), v = s.v, u = s.u; s.yaw += d; s.v = v * cos + u * sin; s.u = u * cos - v * sin;   // it keeps its way while the body turns: that is what a slide is
  const push = clamp(s.u * 14, -hold * loose, hold * loose) * dt; s.u -= Math.abs(push) > Math.abs(s.u) ? s.u : push; s.x += (Math.sin(s.yaw) * s.v + Math.cos(s.yaw) * s.u) * dt; s.z += (Math.cos(s.yaw) * s.v - Math.sin(s.yaw) * s.u) * dt;
}
/** Hits something: `nx, nz` points away from it. Returns how hard, in metres a second. */
export function bounce(s: Body, nx: number, nz: number, /** where along the car, in front of its middle */ arm: number): number {
  const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), vx = sy * s.v + cy * s.u, vz = cy * s.v - sy * s.u, into = -(vx * nx + vz * nz); if (into <= 0) return 0; const k = into * 1.22, tx = (vx + nx * k) * .985, tz = (vz + nz * k) * .985; s.v = tx * sy + tz * cy; s.u = tx * cy - tz * sy; s.w += clamp((nx * cy - nz * sy) * arm * into * .10, -1.2, 1.2); return into;
}
