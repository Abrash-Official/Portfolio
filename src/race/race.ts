import { between, Playback, pack, PACKED } from './vehicle';
import type { VehicleState } from './vehicle';

/** The rules: laps, checkpoints, times and the start. Knows nothing of cars or pictures; it is told where on the track everybody is. */
export interface Racer { id: string; kind: string; /** where on the track, 0 to 1 */ at: number; /** the next checkpoint */ gate: number; lap: number; /** when this lap began, or -1 before the first line */ since: number; laps: number[]; last: number; best: number; /** he left the track: this lap will not count */ cut: boolean; back: number; done: number }
export type Phase = 'free' | 'lights' | 'race' | 'done';
export const LAPS = 3, GATES = 12, /** pictures a second in a ghost */ RATE = 10;
/** Seconds from the first red light to green: five lights, then a short wait nobody can guess. */
const LIGHT = .75;
export interface Events { lap(r: Racer, time: number, record: boolean): void; cut(r: Racer): void; light(n: number): void; go(): void; finish(r: Racer, place: number, time: number): void }

export class Race {
  readonly racers = new Map<string, Racer>(); phase: Phase = 'free'; clock = 0; private began = 0; private lightsAt = 0; private wait = 0; private shown = 0;
  constructor(private readonly on: Events, /** metres in one lap */ private readonly length: number) {}

  join(id: string, kind: string, best = Infinity): Racer { const r: Racer = { id, kind, at: 0, gate: 0, lap: 0, since: -1, laps: [], last: 0, best, cut: false, back: 0, done: 0 }; this.racers.set(id, r); return r; }
  leave(id: string): void { this.racers.delete(id); if (!this.racers.size) this.phase = 'free'; }
  /** Everybody stands on the grid: the lights go on. */
  start(): void { this.phase = 'lights'; this.lightsAt = this.clock; this.wait = LIGHT * 5 + .5 + Math.random() * 1.1; this.shown = 0; for (const r of this.racers.values()) Object.assign(r, { lap: 0, gate: 0, since: -1, laps: [], cut: false, done: 0, back: 0 }); }
  stop(): void { this.phase = 'free'; for (const r of this.racers.values()) Object.assign(r, { lap: 0, gate: 0, since: -1, cut: false, done: 0 }); }
  /** Nobody moves before the lights are out. */
  get held(): boolean { return this.phase === 'lights'; }
  /** Red lights that burn, 0 to 5. */
  get red(): number { return this.phase === 'lights' ? Math.min(5, 1 + Math.floor((this.clock - this.lightsAt) / LIGHT)) : 0; }
  get green(): boolean { return this.phase === 'race' && this.clock - this.began < 2.5; }
  /** Seconds since the start. */
  get time(): number { return this.phase === 'race' ? this.clock - this.began : 0; }

  tick(dt: number): void {
    this.clock += dt; if (this.phase !== 'lights') return; if (this.red !== this.shown) { this.shown = this.red; this.on.light(this.shown); }
    if (this.clock - this.lightsAt >= this.wait) { this.phase = 'race'; this.began = this.clock; for (const r of this.racers.values()) r.since = -1; this.on.go(); }
  }
  /** Where a racer is now: `at` of the way round, `off` metres beyond the edge of the road, and his speed along the track. */
  move(id: string, at: number, off: number, speed: number, dt: number): void {
    const r = this.racers.get(id); if (!r || r.done) return; let d = at - r.at; if (d > .5) d -= 1; else if (d < -.5) d += 1; const was = r.at; r.at = at; r.back = d < 0 && speed < -2 ? r.back + dt : 0;
    if (Math.abs(d) * this.length > 14 + Math.abs(speed) * dt * 2.5) { if (r.since >= 0 && !r.cut) { r.cut = true; this.on.cut(r); } }   // straight across the grass from one part of the track to another
    if (off > 9 && r.since >= 0 && !r.cut) { r.cut = true; this.on.cut(r); }
    while (r.gate < GATES && r.since >= 0 && !r.cut && at > (r.gate + .5) / GATES && at < (r.gate + 4) / GATES) r.gate++;
    if (!(d > 0 && was > .75 && at < .25) || off > 5) return; const now = this.clock - (speed > 1 ? at * this.length / speed : 0), start = this.phase === 'race' && !r.lap ? this.began : r.since;
    if (r.since >= 0 && !r.cut && r.gate >= GATES) { const t = now - start, record = t < r.best; r.laps.push(t); r.last = t; if (record) r.best = t; r.lap++; this.on.lap(r, t, record); if (this.phase === 'race' && r.lap >= LAPS) { r.done = now - this.began; this.on.finish(r, [...this.racers.values()].filter(q => q.done && q.done <= r.done).length, r.done); if ([...this.racers.values()].every(q => q.done)) this.phase = 'done'; } }
    r.since = this.phase === 'race' && !r.lap ? this.began : now; r.gate = 0; r.cut = false;
  }
  /** Who leads: whole laps first, then how far round. */
  order(): Racer[] { return [...this.racers.values()].sort((a, b) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.lap + b.at - a.lap - a.at); }
}

/** Writes down a lap, to race against it later. */
export class Recorder {
  private readonly data: number[] = []; private due = 0; private was: VehicleState | null = null; private at = 0;
  reset(): void { this.data.length = 0; this.due = 0; this.was = null; }
  /** Keeps where it was at each exact tenth of a second, which mostly falls between two frames. Taking the nearest frame instead makes a fast ghost stutter. */
  add(t: number, s: VehicleState): void {
    const a = this.was ?? { ...s, x: s.x - Math.sin(s.yaw) * s.v * t, z: s.z - Math.cos(s.yaw) * s.v * t }, from = this.was ? this.at : 0;
    while (t >= this.due && this.data.length <= PACKED * RATE * 240) { this.data.push(...pack(between(a, s, t > from ? (this.due - from) / (t - from) : 1, { ...s }))); this.due += 1 / RATE; } this.was = Object.assign(a, s); this.at = t;
  }
  get length(): number { return this.data.length / PACKED; }
  /** The lap as it can be stored, and played back. */
  take(): number[] { return this.data.slice(); }
}
export const replay = (kind: string, data: number[]): Playback => new Playback(kind, data, RATE);
export const clockText = (t: number): string => !isFinite(t) || t < 0 ? '-:--.--' : `${Math.floor(t / 60)}:${(t % 60 < 10 ? '0' : '') + (Math.floor(t % 60 * 100) / 100).toFixed(2)}`;
