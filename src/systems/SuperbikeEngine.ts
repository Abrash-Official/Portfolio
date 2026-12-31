/**
 * A supercharged four-cylinder at full song, synthesised on the spot. Works on its own in any page:
 *   const e = new SuperbikeEngine(audioContext, audioContext.destination);
 *   every frame: e.update(rpm, load, rush, near, ground)   0 to 1: engine speed, throttle, road speed (wind), volume; then what the tyres roll on
 *   e.stop();
 */
export type Ground = 'road' | 'grass' | 'sand' | 'water';
/** How the tyres sound: pitch, how sharply filtered, loudness of the smooth rush and of the single grains, and how much of the engine comes through. */
const TYRES: Record<Ground, { f: number; q: number; rush: number; grit: number; open: number }> = { road: { f: 210, q: .5, rush: .07, grit: 0, open: 1 }, grass: { f: 1500, q: .5, rush: .075, grit: .05, open: .92 }, sand: { f: 620, q: .4, rush: .20, grit: .34, open: .58 }, water: { f: 1150, q: .35, rush: .34, grit: .08, open: .50 } };
const clamp = (x: number): number => Math.max(0, Math.min(1, x));
/** What makes an engine sound like itself: firing strokes a second when idling and at the red line, how deep the pipes ring (1 is the motorbike), how unlike its cylinders are, and how loud the blower sings. */
export interface Voice { idle: number; red: number; deep: number; rough: number; whine: number }
/** 1,350 and 13,500 rpm for four cylinders. */
const BIKE: Voice = { idle: 45, red: 450, deep: 1, rough: 1, whine: 1 };

/** The exhaust note at one speed as a seamless loop of `n` firing strokes, `hz` a second. No two of the four cylinders sound quite alike, which gives it the growl under the howl. */
function howl(c: BaseAudioContext, hz: number, n: number, V: Voice): AudioBuffer {
  const sr = 32000, len = Math.round(sr * n / hz), buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0), tail = Math.round(sr * .06), up = Math.log2(hz / V.idle) / 3.3, uneven = (v: number) => 1 + (v - 1) * V.rough;
  const pipe = (k: number) => { const a = new Float32Array(tail); for (const [f, v, q] of [[96, .75 - .45 * up, 48], [178, .85 - .30 * up, 62], [310, .80, 85], [520, .62, 120], [860, .40, 170], [1420, .20, 260], [2300, .09, 380]]) for (let i = 0; i < tail; i++) { const t = i / sr; a[i] += v * Math.exp(-q * t) * Math.sin(2 * Math.PI * f * k * V.deep * t) * (1 - Math.exp(-t * 1400)); } return a; }, pipes = [1, .972, 1.021, .988].map(uneven).map(pipe), loud = [1, .86, .94, .80].map(v => Math.max(.25, uneven(v)));
  for (let i = 0; i < n; i++) { const p = pipes[i % 4], at = Math.round((i + (Math.random() - .5) * .018 * V.rough) / hz * sr) + len, v = loud[i % 4] * (.94 + .12 * Math.random()), puff = .16 + .10 * Math.random(); let lp = 0; for (let k = 0; k < tail; k++) { const t = k / sr; let q = p[k] * v; if (t < .012) { lp += ((Math.random() * 2 - 1) - lp) * .35; q += lp * puff * Math.exp(-t * 320); } d[(at + k) % len] += q; } }
  let mean = 0, e = 0; for (let i = 0; i < len; i++) mean += d[i] / len; for (let i = 0; i < len; i++) { d[i] -= mean; e += d[i] * d[i] / len; } const k = 1.1 / Math.sqrt(e); for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * k) * .62; return buf;
}

export class SuperbikeEngine {
  private readonly loops: { s: AudioBufferSourceNode; v: GainNode; hz: number }[]; private readonly low: BiquadFilterNode; private readonly vol: GainNode; private readonly noise: AudioBuffer;
  private readonly whine: OscillatorNode[]; private readonly whineVol: GainNode; private readonly rush: AudioBufferSourceNode; private readonly rushTone: BiquadFilterNode; private readonly rushVol: GainNode; private readonly wind: AudioBufferSourceNode; private readonly windTone: BiquadFilterNode; private readonly windVol: GainNode;
  private readonly tyre: AudioBufferSourceNode; private readonly tyreTone: BiquadFilterNode; private readonly tyreVol: GainNode; private readonly grit: AudioBufferSourceNode; private readonly gritTone: BiquadFilterNode; private readonly gritVol: GainNode;
  private readonly t0: number; private held = 0; private quiet = 0; private near = 1; private static cache: { c: BaseAudioContext; v: Voice; b: { hz: number; b: AudioBuffer }[]; n: AudioBuffer; g: AudioBuffer } | null = null;

  private readonly skid: AudioBufferSourceNode; private readonly skidTone: BiquadFilterNode; private readonly skidVol: GainNode;
  constructor(private readonly c: BaseAudioContext, private readonly out: AudioNode, private readonly V: Voice = BIKE) {
    const K = SuperbikeEngine; if (K.cache?.c !== c || K.cache.v !== V) { const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const g = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), e = g.getChannelData(0); for (let k = 0; k < 520; k++) { const i0 = Math.floor(Math.random() * e.length), len = 60 + Math.random() * 420, v = Math.random() ** 2; for (let i = 0; i < len; i++) e[(i0 + i) % e.length] += (Math.random() * 2 - 1) * v * (1 - i / len) ** 2; } const span = V.red / V.idle; K.cache = { c, v: V, n, g, b: [.063, .38, .68, .949].map(k => V.idle * span ** k).map(hz => ({ hz, b: howl(c, hz, Math.max(32, Math.round(hz * 1.2 / 4) * 4), V) })) }; }
    const t = this.t0 = c.currentTime, { b, n, g: grains } = K.cache, gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; }, filter = (type: BiquadFilterType, f: number, q: number) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, hiss = (b = n) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start(t, Math.random() * .9); return s; }; this.noise = n;
    this.low = filter('lowpass', 700, .5); this.vol = gain(); this.low.connect(this.vol).connect(out); this.loops = b.map(q => { const s = c.createBufferSource(), v = gain(); s.buffer = q.b; s.loop = true; s.connect(v).connect(this.low); s.start(t, Math.random() * q.b.duration); return { s, v, hz: q.hz }; });
    // the supercharger sings far above the engine: a tone, a fainter one beside it, and the air it swallows
    this.whineVol = gain(); this.whineVol.connect(out); this.whine = [['sine', 1], ['triangle', .28], ['sine', .16]].map(([type, v]) => { const o = c.createOscillator(), g = gain(v as number); o.type = type as OscillatorType; o.frequency.value = 900; o.connect(g).connect(this.whineVol); o.start(t); return o; });
    this.rushTone = filter('bandpass', 1500, 1.6); this.rushVol = gain(); this.rush = hiss(); this.rush.connect(this.rushTone).connect(this.rushVol).connect(out); this.windTone = filter('bandpass', 420, .45); this.windVol = gain(); this.wind = hiss(); this.wind.connect(this.windTone).connect(this.windVol).connect(out);
    this.tyreTone = filter('bandpass', 210, .5); this.tyreVol = gain(); this.tyre = hiss(); this.tyre.connect(this.tyreTone).connect(this.tyreVol).connect(out); this.gritTone = filter('lowpass', 2600, .4); this.gritVol = gain(); this.grit = hiss(grains); this.grit.connect(this.gritTone).connect(this.gritVol).connect(out);
    this.skidTone = filter('bandpass', 980, 7); this.skidVol = gain(); this.skid = hiss(); this.skid.connect(this.skidTone).connect(this.skidVol).connect(out);
    for (let i = 0; i < 4; i++) this.burst('bandpass', 900, 420, 1.2, .02 + i * .075, .055, .10);   // the starter motor
  }
  /** Engine speed, throttle and road speed, 0 to 1; `near` is how close it sounds, `ground` what the tyres are on. */
  update(rpm: number, load: number, rush: number, near = 1, ground: Ground = 'road', /** tyres sliding, 0 to 1 */ slip = 0): void {
    const c = this.c, t = c.currentTime, age = t - this.t0, on = age < .30 ? 0 : 1, rev = age < 1.6 ? .34 * Math.exp(-Math.max(0, age - .30) * 3.6) : 0, r = clamp(rpm + rev), hz = this.V.idle + (this.V.red - this.V.idle) * clamp((r - .13) / .82) ** 1.12, at = Math.log2(hz), last = this.loops.length - 1; this.near = near;
    this.loops.forEach((q, i) => { let k = Math.max(0, 1 - Math.abs(at - Math.log2(q.hz)) / 1.0); if ((!i && hz < q.hz) || (i === last && hz > q.hz)) k = 1; q.s.playbackRate.setTargetAtTime(hz / q.hz, t, .025); q.v.gain.setTargetAtTime(Math.sqrt(k), t, .03); });
    const G = TYRES[ground], roll = near * clamp(rush * 2.6) ** .8, dig = ground === 'sand' ? .35 * load * r : 0; this.tyreTone.frequency.setTargetAtTime(G.f * (.75 + .9 * rush), t, .10); this.tyreTone.Q.setTargetAtTime(G.q, t, .10); this.tyreVol.gain.setTargetAtTime(G.rush * roll, t, .10); this.gritVol.gain.setTargetAtTime(G.grit * near * Math.min(1, roll / Math.max(near, .01) + dig), t, .08); this.grit.playbackRate.setTargetAtTime(.75 + 1.1 * rush, t, .10);
    this.low.frequency.setTargetAtTime((560 + 1500 * r + 1900 * load * (.35 + .65 * r)) * G.open, t, .05); this.vol.gain.setTargetAtTime(on * near * (.105 + .030 * r + .075 * load), t, on ? .05 : .02);
    const f = 850 + 3300 * r, sing = this.V.whine * on * near * r * (.18 + .82 * load); this.whine[0].frequency.setTargetAtTime(f, t, .05); this.whine[1].frequency.setTargetAtTime(f * .5, t, .05); this.whine[2].frequency.setTargetAtTime(f * 1.503, t, .05); this.whineVol.gain.setTargetAtTime(.030 * sing, t, .06); this.rushTone.frequency.setTargetAtTime(f * .8, t, .06); this.rushVol.gain.setTargetAtTime(.045 * sing, t, .06);
    const cry = ground === 'road' ? Math.max(0, slip - .12) : 0; this.skidVol.gain.setTargetAtTime(near * .55 * cry, t, .05); this.skidTone.frequency.setTargetAtTime(860 + 420 * slip + 60 * Math.sin(t * 23), t, .04);
    this.windVol.gain.setTargetAtTime(near * .10 * rush * rush, t, .15); this.windTone.frequency.setTargetAtTime(320 + 620 * rush, t, .2);
    // letting go of the gas on boost: the air has nowhere to go and chirps back out
    if (load > .55 && r > .35 && this.V.whine > .3) this.held = Math.min(1, this.held + .03); else if (load < .28 && this.held > .25 && t > this.quiet) { this.chirp(this.held * r); this.held = 0; this.quiet = t + 1.1; } else if (load < .1) this.held = 0;
  }
  /** A quick gear change: a clipped pop from the pipe. */
  shift(hard = 1): void { this.burst('lowpass', 1500, 240, .9, .012, .075, .26 * hard * this.near); this.burst('bandpass', 2600, 900, 1.4, 0, .035, .10 * hard * this.near); }
  private chirp(k: number): void { let at = 0; for (let i = 0; i < 7; i++) { const v = .15 * k * this.near * (1 - i * .115); this.burst('bandpass', 3100 - i * 210, 1700 - i * 130, 3.2, at, .042, v); at += .046 + i * .0055; } }
  private burst(type: BiquadFilterType, f0: number, f1: number, q: number, at: number, len: number, vol: number): void {
    const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0006, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * .8); s.stop(t + len + .02);
  }
  /** The engine is switched off and runs down. */
  stop(): void {
    const t = this.c.currentTime; for (const g of [this.vol, this.whineVol, this.rushVol, this.windVol, this.tyreVol, this.gritVol, this.skidVol]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .10); } for (const q of this.loops) { q.s.playbackRate.cancelScheduledValues(t); q.s.playbackRate.setTargetAtTime(.35, t, .16); q.s.stop(t + .9); } for (const o of this.whine) { o.frequency.cancelScheduledValues(t); o.frequency.setTargetAtTime(300, t, .2); o.stop(t + .9); } this.rush.stop(t + .9); this.wind.stop(t + .9); this.tyre.stop(t + .9); this.grit.stop(t + .9); this.skid.stop(t + .9);
  }
}
