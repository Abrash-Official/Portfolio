import { atStrip, HALF, placeAt, STRIP, TRACK, trackAt } from '../world/circuit';
import { clockText, LAPS, Race, Recorder, replay } from './race';
import type { Racer } from './race';
import type { Playback, VehicleState } from './vehicle';
import { store } from '../systems/Storage';
import type { HudController } from '../ui/HudController';
import type { SoundManager } from '../systems/SoundManager';
import { icon } from '../ui/icons';
import { DragRun } from './DragRun';

/** The best lap in one vehicle, and the drive itself. */
interface Record { t: number; data: number[] }
/** The circuit is a model at half scale, and so the speedometer counts at that scale too. */
const MODEL = 2;
const ME = 'me', WEST = 60;

/** A day at the races: joins the rules of a race to the clock on the screen, the lights over the line, the sounds, and the ghost of the best lap. */
export class RaceDay {
  readonly race: Race; /** the straight one */ readonly drag: DragRun; private me: Racer | null = null; private readonly tape = new Recorder(); private since = -1; private best: Playback | null = null; private readonly where = { at: 0, side: 0, i: 0 }; private readonly ghostState: VehicleState = { kind: 'bike', x: 0, z: 0, yaw: 0, v: 0, steer: 0, roll: 0 }; private shown = ''; private wrong = 0; private said = false;
  /** The ghost where it is now, or null. */ ghost: VehicleState | null = null;

  constructor(private readonly hud: HudController, sound: SoundManager, private readonly signal: (red: number, green: boolean) => void, tree: (red: number, green: boolean) => void, done: (what: 'lap' | 'finish' | 'drag') => void) {
    this.drag = new DragRun(hud, sound, tree, () => done('drag')); this.race = new Race({
      light: () => sound.blip(440, .22, .09), go: () => { sound.blip(880, .6, .10); hud.call('Go!', 1.1); }, cut: () => hud.call('Off the track, this lap does not count', 2),
      lap: (r, t, record) => { done('lap'); const old = this.load(r.kind); if (record && this.tape.length > 10) { if (old) hud.call(`New best lap ${clockText(t)}`, 2.4); else hud.call(`First lap ${clockText(t)}`, 2.4); this.save(r.kind, { t, data: this.tape.take() }); sound.chime(); } else hud.call(`${clockText(t)}  (+${(t - r.best).toFixed(2)})`, 2); },
      finish: (_r, _place, t) => { done('finish'); hud.toast(`${LAPS} laps in ${clockText(t)}`, icon.flag, 'Finished'); },
    }, TRACK.length);
  }
  private load(kind: string): Record | null { const r = store.get<Record | null>('lap-' + kind, null); return r && r.t > 0 && Array.isArray(r.data) ? r : null; }
  private save(kind: string, r: Record): void { store.set('lap-' + kind, r); this.best = replay(kind, r.data); }

  /** Holds everybody on the grid until the lights go out. */
  get held(): boolean { return this.race.held || this.drag.held; }
  /** A race is on: the lights are lit, or the laps are being counted. */
  get on(): boolean { return this.race.phase === 'lights' || this.race.phase === 'race' || this.drag.on; }
  get here(): boolean { return this.me !== null || this.drag.here; }
  start(): void { if (this.drag.here) this.drag.start(); else if (this.me) this.race.start(); }
  stop(): void { this.race.stop(); this.drag.stop(); this.since = -1; }

  /** `s`: the vehicle he sits in, or null while he is on foot. */
  update(dt: number, s: VehicleState | null, cog: number): void {
    const { race, hud, drag } = this, strip = s && atStrip(s.x, s.z) ? s : null; if (strip) s = null; else if (drag.here) { drag.leave(); this.ghost = null; }
    if (!s || s.x < WEST) { if (this.me) { race.leave(ME); this.me = null; this.since = -1; this.ghost = null; hud.race(null); this.signal(0, false); this.shown = ''; this.wrong = 0; } if (strip) this.ghost = drag.update(dt, strip, cog); return; }
    if (!this.me) { const r = this.load(s.kind); this.me = race.join(ME, s.kind, r?.t ?? Infinity); this.best = r && replay(s.kind, r.data); if (!this.said) { this.said = true; hud.call('Cross the line to start your lap', 3); } }
    const w = trackAt(s.x, s.z, this.where), i = w.i, along = s.v * (Math.sin(s.yaw) * TRACK.dx[i] + Math.cos(s.yaw) * TRACK.dz[i]), me = this.me; race.tick(dt); race.move(ME, w.at, Math.abs(w.side) - HALF, along, dt);
    if (me.since !== this.since) { this.since = me.since; this.tape.reset(); } const t = me.since < 0 ? -1 : race.clock - me.since; if (t >= 0 && !me.done) this.tape.add(t, s); this.ghost = t >= 0 && this.best && !me.done ? this.best.at(t, this.ghostState) : null;
    this.wrong = along < -3 && Math.abs(w.side) < HALF ? this.wrong + dt : 0; if (this.wrong > 1.4) { hud.call('Wrong way', 1.2); this.wrong = .2; }
    const lights = race.red * 2 + (race.green ? 1 : 0), key = lights + race.phase; if (key !== this.shown) { this.shown = key; this.signal(race.red, race.green); hud.lights(race.phase === 'lights' ? race.red : -1); }
    hud.race({ time: clockText(me.done || Math.max(0, t)), lap: race.phase === 'race' || race.phase === 'done' ? `Lap ${Math.min(LAPS, me.lap + 1)}/${LAPS}` : me.since < 0 ? 'Out lap' : `Lap ${me.lap + 1}`, last: clockText(me.last || Infinity), best: clockText(me.best), speed: Math.round(Math.abs(s.v) * 3.6 * MODEL), gear: s.v < -.3 ? 'R' : String(cog), cut: me.cut });
  }
  /** The nearest place on the track that `free` says yes to, facing the right way: he is put down a little further back if something stands there. */
  rescue(x: number, z: number, free: (x: number, z: number) => boolean = () => true): { x: number; z: number; yaw: number } {
    if (this.drag.here) return this.drag.spot(z > STRIP.z, Math.min(STRIP.from + 3, Math.max(STRIP.to - 60, x)));
    const w = trackAt(x, z), at = w.at, side = Math.max(-2.5, Math.min(2.5, w.side)); for (let back = 0; back < 60; back += 2) for (const s of [side, side > 0 ? -2.2 : 2.2, 0]) { const p = placeAt(at - back / TRACK.length, s); if (free(p.x, p.z)) return p; } return placeAt(at, side);
  }
}
