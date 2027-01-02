import { VOICES } from './voices';
import type { Voice } from './voices';
export type { Voice } from './voices';
/**
 * Any engine at full song, synthesised on the spot from its firing order, its pipes and its turbos (see voices.ts). By default the supercharged four-cylinder of the superbike. Works on its own in any page:
 *   const e = new SuperbikeEngine(audioContext, audioContext.destination);
 *   every frame: e.update(rpm, load, rush, near, ground)   0 to 1: engine speed, throttle, road speed (wind), volume; then what the tyres roll on
 *   e.stop();
 */
export type Ground = 'road' | 'grass' | 'sand' | 'water';
/** How the tyres sound: pitch, how sharply filtered, loudness of the smooth rush and of the single grains, and how much of the engine comes through. */
const TYRES: Record<Ground, { f: number; q: number; rush: number; grit: number; open: number }> = { road: { f: 210, q: .5, rush: .07, grit: 0, open: 1 }, grass: { f: 1500, q: .5, rush: .075, grit: .05, open: .92 }, sand: { f: 620, q: .4, rush: .20, grit: .34, open: .58 }, water: { f: 1150, q: .35, rush: .34, grit: .08, open: .50 } };
const clamp = (x: number): number => Math.max(0, Math.min(1, x));
/** The exhaust note at `rev` turns a minute, on the gas, as a seamless loop of whole cycles. Every cylinder blows a pulse into its pipe, the pipe answers, and what comes out goes through the silencer. */
function* howl(c: BaseAudioContext, rev: number, V: Voice): Generator<void, { b: AudioBuffer; rev: number }> {
  const sr = 32000, T = 120 / rev, n = Math.max(4, Math.round(.65 / T)), len = Math.round(sr * n * T), sum = new Float32Array(len), two = V.fire.some(f => f[1]), apart = V.apart ?? .07;
  const loud = V.fire.map((_, i) => 1 - V.rough * .38 * ((i * 7 + 3) % 5) / 4), width = Math.max(.00035, Math.min(.0034, 60 / rev * .085));
  for (const side of two ? [0, 1] : [0]) {
    const x = new Float32Array(len), y = new Float32Array(len), span = Math.min(len, Math.ceil(width * 9 * sr));
    for (let k = 0; k < n; k++) V.fire.forEach(([deg, bank], i) => { if (bank !== side) return; const at = Math.round((k + deg / 720 + (Math.random() - .5) * .006 * V.rough) / n * len) + len, v = loud[i] * (1 + (Math.random() - .5) * .34 * V.rough); let hiss = 0; for (let j = 0; j < span; j++) { const t = j / sr / width, p = t * Math.exp(1 - t) - .16 * Math.min(1, t / 3) * Math.exp(-t / 3); hiss += ((Math.random() * 2 - 1) - hiss) * .5; x[(at + j) % len] += v * p * (1 + hiss * .55); } }); yield;
    // the pipe: open at one end, so each pulse comes back upside down, a little duller every time. Three rounds, and the loop closes on itself.
    const d = sr / (2 * V.pipe * (side ? 1 + .15 * apart : 1)), d0 = Math.floor(d), f = d - d0; let lp = 0; for (let r = 0; r < 3; r++) { for (let i = 0; i < len; i++) { const a = y[(i - d0 + len * 9) % len], b = y[(i - d0 - 1 + len * 9) % len]; lp += (a + (b - a) * f - lp) * .55; y[i] = x[i] - V.ring * lp; } yield; }
    const g = side ? 1 - apart : 1, lag = side ? Math.round(sr * .0035 * apart) : 0; for (let i = 0; i < len; i++) sum[(i + lag) % len] += y[i] * g;
  }
  // out of the tailpipe: sharp fronts carry further; then the silencer and the notes it is known for
  const w = new Float32Array(len); for (let i = 0; i < len; i++) w[i] = .22 * sum[i] + 2.8 * (sum[i] - sum[(i - 1 + len) % len]);
  const eq = (b0: number, b1: number, b2: number, a0: number, a1: number, a2: number) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < len; i++) { const x = w[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; if (r) out[i] = y; } w.set(out); }, out = new Float32Array(len);
  for (const [hz, db] of V.tone) { const q = 2 * Math.PI * hz / sr, al = Math.sin(q) / 2.2, A = 10 ** (db / 40), k = -2 * Math.cos(q); eq(1 + al * A, k, 1 - al * A, 1 + al / A, k, 1 - al / A); yield; }
  { const q = 2 * Math.PI * V.open / sr, al = Math.sin(q) / 1.3, k = Math.cos(q); eq((1 - k) / 2, 1 - k, (1 - k) / 2, 1 + al, -2 * k, 1 - al); } { const q = 2 * Math.PI * 38 / sr, al = Math.sin(q) / 1.4, k = Math.cos(q); eq((1 + k) / 2, -1 - k, (1 + k) / 2, 1 + al, -2 * k, 1 - al); } yield;
  // equally loud to the ear, whatever its pitch: small speakers and ears both care little for the lowest notes
  const level = (): number => { let e = 0, lp = 0; for (let i = 0; i < len * 2; i++) { const v = w[i % len]; lp += (v - lp) * .045; if (i >= len) e += (v - lp) ** 2 * .8 + v * v * .2; } return Math.sqrt(e / len) || 1; };
  let k = V.bite * .55 / level(); for (let i = 0; i < len; i++) w[i] = Math.tanh(w[i] * k + .12) - .1194; k = .25 / level(); const buf = c.createBuffer(1, len, sr), o = buf.getChannelData(0); for (let i = 0; i < len; i++) o[i] = Math.max(-1, Math.min(1, w[i] * k)); return { b: buf, rev: n * 120 * sr / len };
}
const LOOPS = 6;
/** Everything one kind of engine needs, worked out bit by bit. */
interface Kit { b: { rev: number; b: AudioBuffer }[]; n: AudioBuffer; g: AudioBuffer }
function* build(c: BaseAudioContext, V: Voice): Generator<void, Kit> {
  const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; yield; const g = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), e = g.getChannelData(0); for (let k = 0; k < 520; k++) { const i0 = Math.floor(Math.random() * e.length), len = 60 + Math.random() * 420, v = Math.random() ** 2; for (let i = 0; i < len; i++) e[(i0 + i) % e.length] += (Math.random() * 2 - 1) * v * (1 - i / len) ** 2; } yield;
  const span = V.red / V.idle, b: Kit['b'] = []; for (let i = 0; i < LOOPS; i++) { b.push(yield* howl(c, V.idle * span ** (i / (LOOPS - 1)), V)); yield; } return { b, n, g };
}

export class SuperbikeEngine {
  private readonly loops: { s: AudioBufferSourceNode; v: GainNode; rev: number }[]; private readonly low: BiquadFilterNode; private readonly vol: GainNode; private readonly noise: AudioBuffer;
  private readonly whine: OscillatorNode[]; private readonly whineVol: GainNode; private readonly rush: AudioBufferSourceNode; private readonly rushTone: BiquadFilterNode; private readonly rushVol: GainNode; private readonly wind: AudioBufferSourceNode; private readonly windTone: BiquadFilterNode; private readonly windVol: GainNode;
  private readonly tyre: AudioBufferSourceNode; private readonly tyreTone: BiquadFilterNode; private readonly tyreVol: GainNode; private readonly grit: AudioBufferSourceNode; private readonly gritTone: BiquadFilterNode; private readonly gritVol: GainNode;
  private readonly t0: number; private held = 0; private then = 0; private spool = 0; private quiet = 0; private near = 1;
  /** The engines heard last, ready to start again. */
  private static readonly kits = new Map<Voice, Kit>(); private static from: BaseAudioContext | null = null; private static job: { v: Voice; g: Generator<void, Kit> } | null = null;
  private static keep(V: Voice, k: Kit): Kit { const { kits } = this; kits.delete(V); kits.set(V, k); if (kits.size > 6) kits.delete(kits.keys().next().value!); return k; }
  private static fresh(c: BaseAudioContext): void { if (this.from !== c) { this.from = c; this.kits.clear(); this.job = null; } }
  /** Works out the sound of an engine a few milliseconds at a time, so that the picture never stops for it. True once it can be started. */
  static prepare(c: BaseAudioContext, V: Voice = VOICES.superbike): boolean {
    this.fresh(c); if (this.kits.has(V)) return true; if (this.job?.v === V) return false; const job = this.job = { v: V, g: build(c, V) };
    const go = (): void => { if (this.job !== job) return; const t = performance.now(); let r = job.g.next(); while (!r.done && performance.now() - t < 2.5) r = job.g.next(); if (r.done) { this.keep(V, r.value); this.job = null; } else setTimeout(go, 6); }; setTimeout(go, 0); return false;
  }

  private readonly skid: AudioBufferSourceNode; private readonly skidTone: BiquadFilterNode; private readonly skidVol: GainNode;
  constructor(private readonly c: BaseAudioContext, private readonly out: AudioNode, private readonly V: Voice = VOICES.superbike) {
    const K = SuperbikeEngine; K.fresh(c); let kit = K.kits.get(V); if (!kit) { const g = build(c, V); let r = g.next(); while (!r.done) r = g.next(); kit = r.value; } K.keep(V, kit);
    const t = this.t0 = this.then = c.currentTime, { b, n, g: grains } = kit, gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; }, filter = (type: BiquadFilterType, f: number, q: number) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, hiss = (b = n) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start(t, Math.random() * .9); return s; }; this.noise = n;
    this.low = filter('lowpass', 700, .5); this.vol = gain(); this.low.connect(this.vol).connect(out); this.loops = b.map(q => { const s = c.createBufferSource(), v = gain(); s.buffer = q.b; s.loop = true; s.connect(v).connect(this.low); s.start(t); return { s, v, rev: q.rev };   /* all from the same stroke, so that they stay in step and blend */ });
    // the supercharger sings far above the engine: a tone, a fainter one beside it, and the air it swallows
    this.whineVol = gain(); this.whineVol.connect(out); this.whine = [['sine', 1], ['triangle', .28], ['sine', .16]].map(([type, v]) => { const o = c.createOscillator(), g = gain(v as number); o.type = type as OscillatorType; o.frequency.value = 900; o.connect(g).connect(this.whineVol); o.start(t); return o; });
    this.rushTone = filter('bandpass', 1500, 1.6); this.rushVol = gain(); this.rush = hiss(); this.rush.connect(this.rushTone).connect(this.rushVol).connect(out); this.windTone = filter('bandpass', 420, .45); this.windVol = gain(); this.wind = hiss(); this.wind.connect(this.windTone).connect(this.windVol).connect(out);
    this.tyreTone = filter('bandpass', 210, .5); this.tyreVol = gain(); this.tyre = hiss(); this.tyre.connect(this.tyreTone).connect(this.tyreVol).connect(out); this.gritTone = filter('lowpass', 2600, .4); this.gritVol = gain(); this.grit = hiss(grains); this.grit.connect(this.gritTone).connect(this.gritVol).connect(out);
    this.skidTone = filter('bandpass', 980, 7); this.skidVol = gain(); this.skid = hiss(); this.skid.connect(this.skidTone).connect(this.skidVol).connect(out);
    for (let i = 0; i < 4; i++) this.burst('bandpass', 900, 420, 1.2, .02 + i * .075, .055, .10);   // the starter motor
  }
  /** Engine speed, throttle and road speed, 0 to 1; `near` is how close it sounds, `ground` what the tyres are on. */
  update(rpm: number, load: number, rush: number, near = 1, ground: Ground = 'road', /** tyres sliding, 0 to 1 */ slip = 0): void {
    const c = this.c, t = c.currentTime, age = t - this.t0, on = age < .30 ? 0 : 1, rev = age < 1.6 ? .34 * Math.exp(-Math.max(0, age - .30) * 3.6) : 0, r = clamp(rpm + rev), V = this.V, up = clamp((r - .12) / .83) ** 1.08, turns = (V.idle + (V.red - V.idle) * up) * (1 + V.rough * .022 * (1 - up) ** 3 * (Math.sin(t * 7.3) + Math.sin(t * 11.9))), at = Math.log2(turns), gap = Math.log2(V.red / V.idle) / (LOOPS - 1), last = this.loops.length - 1, dt = Math.min(.1, Math.max(0, t - this.then)); this.then = t; this.near = near;
    this.loops.forEach((q, i) => { let k = Math.max(0, 1 - Math.abs(at - Math.log2(q.rev)) / gap); if ((!i && turns < q.rev) || (i === last && turns > q.rev)) k = 1; q.s.playbackRate.setTargetAtTime(turns / q.rev, t, .025); q.v.gain.setTargetAtTime(k, t, .03); });
    const G = TYRES[ground], roll = near * clamp(rush * 2.6) ** .8, dig = ground === 'sand' ? .35 * load * r : 0; this.tyreTone.frequency.setTargetAtTime(G.f * (.75 + .9 * rush), t, .10); this.tyreTone.Q.setTargetAtTime(G.q, t, .10); this.tyreVol.gain.setTargetAtTime(G.rush * roll, t, .10); this.gritVol.gain.setTargetAtTime(G.grit * near * Math.min(1, roll / Math.max(near, .01) + dig), t, .08); this.grit.playbackRate.setTargetAtTime(.75 + 1.1 * rush, t, .10);
    this.low.frequency.setTargetAtTime(Math.min(7000, V.open * (.22 + .38 * r + 1.0 * load * (.35 + .65 * r)) + 260) * G.open, t, .05); this.vol.gain.setTargetAtTime(on * near * (.150 + .055 * r + .125 * load), t, on ? .05 : .02);
    // a supercharger is geared to the engine and sings with it; a turbo takes a moment to wind up, whistles, and runs on when the gas is let go
    const blow = V.blower ?? 0, turbo = V.turbo ?? 0, box = V.gears ?? 0; this.spool += ((load > .2 ? clamp(load * (.15 + 1.1 * r)) : .08) - this.spool) * (1 - Math.exp(-(load > .2 ? 2.6 : 1.5) * dt)); const f = blow ? 850 + 3300 * r : turbo ? 1500 + 5200 * this.spool : 300 + 2300 * rush, sing = on * near * (blow ? blow * r * (.18 + .82 * load) : turbo ? turbo * .42 * this.spool ** 1.6 : box * .8 * rush * (.4 + .6 * load)); this.whine[0].frequency.setTargetAtTime(f, t, .05); this.whine[1].frequency.setTargetAtTime(box && !blow ? 300 + 2300 * rush : f * .5, t, .05); this.whine[2].frequency.setTargetAtTime(f * 1.503, t, .05); this.whineVol.gain.setTargetAtTime(.030 * sing + .010 * on * near * box * rush, t, .06); this.rushTone.frequency.setTargetAtTime(f * .8, t, .06); this.rushVol.gain.setTargetAtTime(.055 * sing, t, .06);
    const cry = ground === 'road' ? Math.max(0, slip - .12) : 0; this.skidVol.gain.setTargetAtTime(near * .55 * cry, t, .05); this.skidTone.frequency.setTargetAtTime(860 + 420 * slip + 60 * Math.sin(t * 23), t, .04);
    this.windVol.gain.setTargetAtTime(near * .10 * rush * rush, t, .15); this.windTone.frequency.setTargetAtTime(320 + 620 * rush, t, .2);
    // letting go of the gas: a supercharger chirps, a turbo dumps its air with a sigh, and a hot exhaust crackles
    if (load > .5 && r > .35) this.held = Math.min(1, this.held + 1.8 * dt); else if (load < .26 && this.held > .25 && t > this.quiet) { const h = this.held * r; if (blow) this.chirp(h); else if (turbo) { this.burst('bandpass', 2600, 1000, .9, 0, .30, .16 * turbo * h * near); if (turbo > .9) this.chirp(h * .5); } if (V.pop) this.crackle(V.pop * h); this.held = 0; this.quiet = t + 1.1; } else if (load < .1) this.held = 0;
  }
  /** A quick gear change: a clipped pop from the pipe. */
  shift(hard = 1): void { this.burst('lowpass', 1500, 240, .9, .012, .075, .26 * hard * this.near); this.burst('bandpass', 2600, 900, 1.4, 0, .035, .10 * hard * this.near); }
  private crackle(k: number): void { let at = .10; for (let i = 0, n = 2 + Math.round(6 * k * Math.random() + 2 * k); i < n; i++) { const v = (.10 + .22 * Math.random()) * k * this.near; this.burst('lowpass', 1700 + 900 * Math.random(), 260, .8, at, .05, v); this.burst('bandpass', 3000, 1300, 1, at, .018, v * .5); at += .035 + Math.random() * .11; } }
  private chirp(k: number): void { let at = 0; for (let i = 0; i < 7; i++) { const v = .15 * k * this.near * (1 - i * .115); this.burst('bandpass', 3100 - i * 210, 1700 - i * 130, 3.2, at, .042, v); at += .046 + i * .0055; } }
  private burst(type: BiquadFilterType, f0: number, f1: number, q: number, at: number, len: number, vol: number): void {
    const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0006, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * .8); s.stop(t + len + .02);
  }
  /** The engine is switched off and runs down. */
  stop(): void {
    const t = this.c.currentTime; for (const g of [this.vol, this.whineVol, this.rushVol, this.windVol, this.tyreVol, this.gritVol, this.skidVol]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .10); } for (const q of this.loops) { q.s.playbackRate.cancelScheduledValues(t); q.s.playbackRate.setTargetAtTime(.35, t, .16); q.s.stop(t + .9); } for (const o of this.whine) { o.frequency.cancelScheduledValues(t); o.frequency.setTargetAtTime(300, t, .2); o.stop(t + .9); } this.rush.stop(t + .9); this.wind.stop(t + .9); this.tyre.stop(t + .9); this.grit.stop(t + .9); this.skid.stop(t + .9);
  }
}
