/**
 * What a vehicle is doing, as plain numbers. The car he drives, the ghost of his best lap and, one day, other people's cars are all drawn from this one record,
 * so a server only ever has to pass these on.
 */
export interface VehicleState { /** 'bike', or the id of a car */ kind: string; x: number; z: number; yaw: number; /** metres a second, forwards */ v: number; /** front wheels, in radians */ steer: number; /** how far it leans */ roll: number }
export const PACKED = 6;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** The state as six short numbers, for a message or for storage. `kind` hardly ever changes, so it is sent once. */
export const pack = (s: VehicleState): number[] => [Math.round(s.x * 100), Math.round(s.z * 100), Math.round(wrap(s.yaw) * 1000), Math.round(s.v * 50), Math.round(s.steer * 500), Math.round(s.roll * 500)];
export function unpack(a: ArrayLike<number>, o: number, out: VehicleState): VehicleState { out.x = a[o] / 100; out.z = a[o + 1] / 100; out.yaw = a[o + 2] / 1000; out.v = a[o + 3] / 50; out.steer = a[o + 4] / 500; out.roll = a[o + 5] / 500; return out; }

/** The state `f` of the way from one to the next. */
export function between(a: VehicleState, b: VehicleState, f: number, out: VehicleState): VehicleState { for (const k of ['x', 'z', 'v', 'steer', 'roll'] as const) out[k] = a[k] + (b[k] - a[k]) * f; out.yaw = a.yaw + wrap(b.yaw - a.yaw) * f; return out; }

/** States that arrive a few times a second, played back smoothly in between. */
export class Playback {
  private readonly a: VehicleState; private readonly b: VehicleState;
  constructor(readonly kind: string, private readonly data: ArrayLike<number>, private readonly rate: number) { this.a = { kind, x: 0, z: 0, yaw: 0, v: 0, steer: 0, roll: 0 }; this.b = { ...this.a }; }
  get seconds(): number { return (this.data.length / PACKED - 1) / this.rate; }
  /** The state `t` seconds in, or null once it is over. */
  at(t: number, out: VehicleState): VehicleState | null {
    const u = t * this.rate, i = Math.floor(u), n = this.data.length / PACKED; if (u < 0 || i >= n - 1) return null; const f = u - i, a = unpack(this.data, i * PACKED, this.a), b = unpack(this.data, (i + 1) * PACKED, this.b); out.kind = this.kind;
    return between(a, b, f, out);
  }
}
