import { STRIP } from '../world/circuit';
import { clockText, Recorder, replay } from './race';
import type { Playback, VehicleState } from './vehicle';
import { store } from '../systems/Storage';
import type { HudController } from '../ui/HudController';
import type { SoundManager } from '../systems/SoundManager';
import { icon } from '../ui/icons';

/** The best run in one vehicle: seconds, kilometres an hour at the line, and the drive itself. */
interface Record { t: number; v: number; data: number[] }
/** Seconds between two red lights. Everything here is a model at half scale, and the speedometer and the metres count at that scale. */
const KEY = 'drag-km-', LIGHT = .6, MODEL = 2, kmh = (v: number): number => Math.round(Math.abs(v) * 3.6 * MODEL);

/** One run down the speed strip: the lights go out, and the clock stops at the line a kilometre further on. */
export class DragRun {
  phase: 'free' | 'lights' | 'run' | 'done' = 'free'; private kind: string | null = null; private clock = 0; private wait = 0; private time = 0; private top = 0; private last = 0; private best: Record | null = null; private film: Playback | null = null; private readonly tape = new Recorder(); private red = -1; private shownGreen = false; private said = false; /** the lane he started in: -1 or 1 */ private lane = -1;
  private readonly ghost: VehicleState = { kind: 'bike', x: 0, z: 0, yaw: 0, v: 0, steer: 0, roll: 0 };
  constructor(private readonly hud: HudController, private readonly sound: SoundManager, private readonly tree: (red: number, green: boolean) => void, private readonly done: () => void) {}

  get here(): boolean { return this.kind !== null; }
  get held(): boolean { return this.phase === 'lights'; }
  get on(): boolean { return this.phase === 'lights' || this.phase === 'run'; }
  /** In one of the two lanes, looking down the road. */
  spot(left = false, x = STRIP.from + 3.1): { x: number; z: number; yaw: number } { return { x, z: STRIP.z + (left ? STRIP.lane : -STRIP.lane), yaw: STRIP.yaw }; }
  start(): void { if (!this.kind) return; this.phase = 'lights'; this.clock = 0; this.wait = LIGHT * 5 + .4 + Math.random() * .8; this.time = this.top = 0; this.tape.reset(); }
  stop(): void { if (this.on) this.phase = 'free'; this.show(0, false); }
  leave(): void { this.phase = 'free'; this.kind = null; this.show(0, false); this.hud.race(null); }
  private show(red: number, green: boolean): void { if (red === this.red && green === this.shownGreen) return; if (red > this.red && red > 0) this.sound.blip(440, .16, .09); this.red = red; this.shownGreen = green; this.tree(red, green); this.hud.lights(this.phase === 'lights' ? red : -1); }

  /** One frame on the strip. Gives back where the best run was at this moment, or null. */
  update(dt: number, s: VehicleState, cog: number): VehicleState | null {
    const { hud } = this; if (this.kind !== s.kind) { this.kind = s.kind; this.phase = 'free'; this.time = this.last = 0; const r = store.get<Record | null>(KEY + s.kind, null); this.best = r && r.t > 0 && Array.isArray(r.data) ? r : null; this.film = this.best && replay(s.kind, this.best.data); if (!this.said) { this.said = true; hud.call('Press Race for a timed run', 3); } }
    this.clock += dt; if (this.phase === 'lights') { this.show(Math.min(5, 1 + Math.floor(this.clock / LIGHT)), false); if (this.clock >= this.wait) { this.phase = 'run'; this.clock = 0; this.show(0, true); this.sound.blip(880, .5, .10); hud.call('Go!', 1); } }
    else if (this.phase === 'run') {
      this.time = this.clock; this.top = Math.max(this.top, Math.abs(s.v)); this.tape.add(this.time, s); if (this.clock > 2.5) this.show(0, false);
      if (s.x <= STRIP.to) this.finish(s); else if (this.clock > 90) this.stop();
    }
    if (this.phase === 'lights') this.lane = s.z > STRIP.z ? 1 : -1; const left = Math.max(0, s.x - STRIP.to), running = this.phase === 'run'; hud.race({ time: clockText(this.time), lap: this.phase === 'done' ? 'Finished' : running ? `${Math.ceil(left * MODEL)} m left` : '1000 m', last: clockText(this.last || Infinity), best: clockText(this.best?.t ?? Infinity), speed: kmh(s.v), gear: s.v < -.3 ? 'R' : String(cog), cut: false });
    const g = running && this.film ? this.film.at(this.time, this.ghost) : null; if (g && (g.z - STRIP.z) * this.lane > 0) { g.z = 2 * STRIP.z - g.z; g.yaw = 2 * STRIP.yaw - g.yaw; g.steer *= -1; g.roll *= -1; } return g;   // in the other lane, beside him and not inside him
  }
  private finish(s: VehicleState): void {
    const over = Math.abs(s.v) > 1 ? (STRIP.to - s.x) / Math.abs(s.v) : 0, t = this.time = Math.max(.01, this.clock - over), old = this.best, v = kmh(this.top); this.last = t; this.phase = 'done'; this.done(); this.show(0, false);
    if (!old || t < old.t) { const r: Record = this.best = { t, v, data: this.tape.take() }; store.set(KEY + s.kind, r); this.film = replay(s.kind, r.data); this.hud.call(old ? `New best ${clockText(t)}` : clockText(t), 2.4); this.sound.chime(); } else this.hud.call(`${clockText(t)}  (+${(t - old.t).toFixed(2)})`, 2.4);
    this.hud.toast(`${t.toFixed(2)} s at ${v} km/h. Brake!`, icon.strip, 'Finished');
  }
}
