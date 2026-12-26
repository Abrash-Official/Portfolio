import { store } from './Storage';

/** A twin-cylinder engine at one speed, as a loop of `n` exhaust beats, `hz` a second. Every beat is a deep thump that rings on in the pipe with a puff of air on top, and no two are quite alike. */
function exhaust(c: BaseAudioContext, hz: number, n: number): AudioBuffer {
  const sr = 22050, len = Math.round(sr * n / hz), buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0), tail = Math.round(sr * .15);
  const ring = (k: number) => { const a = new Float32Array(tail); for (const [f, v, q] of [[62, .80, 24], [112, .86, 31], [186, .72, 44], [292, .55, 62], [440, .44, 88], [690, .26, 125], [1080, .12, 190]]) for (let i = 0; i < tail; i++) { const t = i / sr; a[i] += v * Math.exp(-q * t) * Math.sin(2 * Math.PI * f * k * t) * (1 - Math.exp(-t * 700)); } return a; }, pipes = [ring(1), ring(.955)];
  for (let i = 0; i < n; i++) { const p = pipes[i & 1], at = Math.round((i + (Math.random() - .5) * .035) / hz * sr) + len, v = (i & 1 ? .88 : 1) * (.86 + .28 * Math.random()), puff = .30 + .14 * Math.random(); let lp = 0, slow = 0; for (let k = 0; k < tail; k++) { const t = k / sr; let q = p[k] * v; if (t < .06) { lp += ((Math.random() * 2 - 1) - lp) * .30; slow += (lp - slow) * .05; q += (lp - slow) * puff * Math.exp(-t * 75) * (1 - Math.exp(-t * 500)); } d[(at + k) % len] += q; } }
  let top = 0, mean = 0; for (let i = 0; i < len; i++) mean += d[i] / len; for (let i = 0; i < len; i++) { d[i] = Math.tanh((d[i] - mean) * .8); top = Math.max(top, Math.abs(d[i])); } for (let i = 0; i < len; i++) d[i] *= .9 / top; return buf;
}

/** Every sound is synthesised on the spot, so there is nothing to download. Silent until the visitor's first click, tap or key. */
export class SoundManager {
  muted = store.get('muted', false);
  private ctx: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private beats: { hz: number; b: AudioBuffer }[] | null = null; private bike: { loops: { s: AudioBufferSourceNode; v: GainNode; hz: number }[]; f: BiquadFilterNode; g: GainNode; w: GainNode; wf: BiquadFilterNode; wind: AudioBufferSourceNode; t0: number } | null = null; private lastStep = 0; private foot = 0;

  /** Call from a user gesture; browsers refuse to make sound before one. */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .55; this.out.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  setMuted(m: boolean): void { this.muted = m; store.set('muted', m); if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : .55, this.ctx.currentTime, .03); }
  suspend(on: boolean): void { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }
  dispose(): void { void this.ctx?.close(); this.ctx = null; }

  private get ready(): boolean { return !!this.ctx && !this.muted && this.ctx.state === 'running'; }
  private tone(type: OscillatorType, f0: number, f1: number, at: number, len: number, vol: number, attack = .005): void {
    const c = this.ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len + .03);
  }
  private hiss(kind: BiquadFilterType, f0: number, f1: number, q: number, at: number, len: number, vol: number, attack = .004): void {
    const c = this.ctx!, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * .6); s.stop(t + len + .03);
  }

  step(running: boolean, outside: boolean): void {
    if (!this.ready) return; const now = this.ctx!.currentTime; if (now - this.lastStep < .11) return; this.lastStep = now; this.foot ^= 1; const v = running ? 1.35 : 1, k = 1 + this.foot * .12 + Math.random() * .08;
    if (outside) this.hiss('bandpass', 1500 * k, 700, .8, 0, .11, .085 * v, .012); else { this.hiss('lowpass', 520 * k, 160, .7, 0, .09, .22 * v); this.tone('sine', 128 * k, 62, 0, .08, .13 * v); }
  }
  click(): void { if (!this.ready) return; this.tone('triangle', 720, 980, 0, .06, .10); this.hiss('highpass', 3200, 5200, .5, 0, .025, .035); }
  close(): void { if (this.ready) this.tone('triangle', 720, 420, 0, .08, .09); }
  hover(): void { if (this.ready) this.tone('sine', 880, 940, 0, .035, .022); }
  door(open: boolean): void {
    if (!this.ready) return; const n = open ? 5 : 3; this.hiss('lowpass', 900, 300, 1, 0, .05, .20);                      // latch, a few dry creaks, then the stop
    for (let i = 0; i < n; i++) { const f = 210 + i * 34 + Math.random() * 40; this.tone('sawtooth', f, f * 1.22, .05 + i * .075, .07, .020 + .006 * i, .012); this.hiss('bandpass', f * 4.2, f * 5.4, 14, .05 + i * .075, .07, .09, .012); }
    this.tone('sine', open ? 118 : 92, 54, open ? .44 : .30, .14, open ? .12 : .30); if (!open) this.hiss('lowpass', 700, 140, .7, .30, .10, .30);
  }
  /** The roof settling onto the house, or lifting off it. */
  roof(on: boolean): void { if (!this.ready) return; this.hiss('bandpass', on ? 1400 : 420, on ? 300 : 1500, .9, 0, on ? .62 : .5, .10, .2); if (on) { this.tone('sine', 104, 44, .72, .26, .36); this.hiss('lowpass', 620, 120, .7, .72, .14, .34); } }
  gate(): void { if (!this.ready) return; for (let i = 0; i < 12; i++) { this.hiss('bandpass', 900 + (i % 3) * 180, 500, 3, i * .105, .07, .12); this.tone('square', 74 + (i % 2) * 9, 60, i * .105, .05, .025); } this.tone('sine', 96, 48, 1.3, .20, .26); this.hiss('lowpass', 420, 120, .7, 1.3, .14, .26); }
  sit(): void { if (!this.ready) return; this.hiss('lowpass', 380, 90, .8, 0, .24, .42, .02); this.tone('sine', 94, 46, 0, .20, .28, .01); this.hiss('bandpass', 1300, 500, .6, .07, .36, .05, .05); }
  lamp(): void { if (!this.ready) return; this.hiss('highpass', 2600, 1800, 1, 0, .02, .16); this.hiss('highpass', 2000, 1500, 1, .055, .02, .10); }
  whoosh(): void { if (this.ready) this.hiss('bandpass', 420, 1900, .9, 0, .32, .13, .12); }
  chime(): void { if (!this.ready) return; [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => { this.tone('sine', f, f, i * .085, .75, .13); this.tone('triangle', f * 2, f * 2, i * .085, .35, .028); }); }
  /** Everything the cat has to say, `v` loud. */
  cat(what: 'meow' | 'purr' | 'eat' | 'drink' | 'flap' | 'hop', v = 1): void {
    if (!this.ready) return; if (what === 'meow') { this.meow(v); return; }
    if (what === 'purr') { for (let i = 0; i < 58; i++) { const l = v * Math.min(1, (i + 1) / 8, (58 - i) / 10), out = i % 24 < 13; this.hiss('bandpass', out ? 330 : 260, 190, 1.1, i * .046, .042, (out ? .62 : .46) * l, .008); this.hiss('bandpass', out ? 720 : 560, 420, 1.6, i * .046, .030, .16 * l, .006); } return; }
    if (what === 'eat') { for (let i = 0; i < 3; i++) this.hiss('bandpass', 1500 + Math.random() * 1500, 700, 1.4, i * .045 + Math.random() * .02, .035, .13 * v, .002); return; } if (what === 'drink') { this.hiss('bandpass', 900, 2100, 2.2, 0, .05, .11 * v, .012); this.tone('sine', 380, 620, .01, .045, .035 * v, .01); return; }
    if (what === 'flap') { this.hiss('lowpass', 1100, 420, .8, 0, .05, .13 * v); for (let i = 0; i < 3; i++) this.tone('triangle', 330 - i * 40, 210, .34 + i * .13, .05, .055 * v * (1 - i * .28)); return; } this.hiss('lowpass', 520, 200, .7, 0, .09, .08 * v, .01);
  }
  /** Mee-ow: a voice sliding up and down while the mouth opens and closes. */
  private meow(v: number): void {
    const c = this.ctx!, t = c.currentTime + .02, k = .94 + Math.random() * .16, len = .52 + Math.random() * .22, o = c.createOscillator(), wob = c.createOscillator(), wg = c.createGain(), out = c.createGain(); o.type = 'sawtooth'; wob.frequency.value = 6.5; wg.gain.value = 9; wob.connect(wg).connect(o.frequency);
    o.frequency.setValueAtTime(430 * k, t); o.frequency.linearRampToValueAtTime(690 * k, t + len * .30); o.frequency.linearRampToValueAtTime(610 * k, t + len * .62); o.frequency.linearRampToValueAtTime(400 * k, t + len); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.30 * v, t + .07); out.gain.setValueAtTime(.30 * v, t + len * .55); out.gain.exponentialRampToValueAtTime(.001, t + len);
    for (const [f0, f1, f2, q, g] of [[520, 980, 620, 5, 1], [2300, 1650, 1050, 8, .55], [3300, 3000, 2700, 9, .16]]) { const f = c.createBiquadFilter(), a = c.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0 * k, t); f.frequency.linearRampToValueAtTime(f1 * k, t + len * .42); f.frequency.linearRampToValueAtTime(f2 * k, t + len); a.gain.value = g; o.connect(f).connect(a).connect(out); }
    out.connect(this.out); for (const q of [o, wob]) { q.start(t); q.stop(t + len + .05); }
  }
  /** Calling the cat: two soft notes. */
  whistle(): void { if (!this.ready) return; this.tone('sine', 1180, 1560, 0, .16, .07, .03); this.tone('sine', 1560, 2080, .20, .24, .07, .03); }
  /** Dry food rattling into a bowl, then water. */
  pour(): void { if (!this.ready) return; for (let i = 0; i < 22; i++) this.hiss('bandpass', 1900 + Math.random() * 2300, 1200, 2.5, i * .030 + Math.random() * .02, .035, .10, .002); for (let i = 0; i < 9; i++) this.tone('sine', 420 + i * 45 + Math.random() * 90, 640 + i * 50, .82 + i * .075, .08, .035, .012); this.hiss('bandpass', 1300, 2300, .9, .80, .70, .055, .06); }
  jump(): void { if (!this.ready) return; this.hiss('bandpass', 700, 1500, .8, 0, .13, .07, .03); this.tone('sine', 150, 240, 0, .10, .06, .01); }
  land(hard: number, outside: boolean): void { if (!this.ready) return; this.hiss('lowpass', outside ? 900 : 620, 130, .7, 0, .13, .16 + .22 * hard); if (!outside) this.tone('sine', 120, 48, 0, .13, .12 + .14 * hard); }
  /** The motorbike engine: runs until motorOff. Engine speed, pull and road speed are 0 to 1; `near` is how close it sounds. */
  motor(rpm: number, load: number, rush: number, near = 1): void {
    if (!this.ctx || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime; if (!this.bike) {
      this.beats ??= [[26, 52], [47, 84], [86, 138]].map(([hz, n]) => ({ hz, b: exhaust(c, hz, n) })); const f = c.createBiquadFilter(), g = c.createGain(), body = c.createBiquadFilter(), w = c.createGain(), wf = c.createBiquadFilter(), wind = c.createBufferSource(); f.type = 'lowpass'; f.Q.value = .4; f.frequency.value = 500; body.type = 'peaking'; body.frequency.value = 150; body.Q.value = .8; body.gain.value = 3; g.gain.value = 0; f.connect(body).connect(g).connect(this.out);
      const loops = this.beats.map(q => { const s = c.createBufferSource(), v = c.createGain(); s.buffer = q.b; s.loop = true; v.gain.value = 0; s.connect(v).connect(f); s.start(t, Math.random() * q.b.duration); return { s, v, hz: q.hz }; }); wind.buffer = this.noise; wind.loop = true; wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = .45; w.gain.value = 0; wind.connect(wf).connect(w).connect(this.out); wind.start(t, Math.random() * .9);
      this.bike = { loops, f, g, w, wf, wind, t0: t }; for (let i = 0; i < 3; i++) this.hiss('lowpass', 460, 150, .8, i * .11, .09, .15, .02);   // the starter turns it over
    }
    const b = this.bike, age = t - b.t0, on = age < .30 ? 0 : 1, rev = age < 1.5 ? .26 * Math.exp(-Math.max(0, age - .30) * 3.4) : 0, hz = 13 + Math.min(1, rpm + rev) * 92, at = Math.log2(hz);
    for (const q of b.loops) { const k = Math.max(0, 1 - Math.abs(at - Math.log2(q.hz)) / .885), edge = (q.hz < 30 && hz < 26) || (q.hz > 80 && hz > 86) ? 1 : k; q.s.playbackRate.setTargetAtTime(hz / q.hz, t, .035); q.v.gain.setTargetAtTime(Math.sqrt(edge), t, .04); }
    b.f.frequency.setTargetAtTime(620 + 900 * rpm + 900 * load, t, .06); b.g.gain.setTargetAtTime(on * near * (.085 + .035 * rpm + .055 * load), t, on ? .07 : .02); b.w.gain.setTargetAtTime(near * .11 * rush * rush, t, .15); b.wf.frequency.setTargetAtTime(320 + 520 * rush, t, .2);
  }
  motorOff(): void { const b = this.bike, c = this.ctx; if (!b || !c) return; this.bike = null; const t = c.currentTime; for (const g of [b.g.gain, b.w.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .10); } for (const q of b.loops) { q.s.playbackRate.cancelScheduledValues(t); q.s.playbackRate.setTargetAtTime(.35, t, .16); q.s.stop(t + .8); } b.wind.stop(t + .8); }
  /** The bike runs into something. */
  bump(hard: number): void { if (!this.ready) return; this.hiss('lowpass', 520, 110, .7, 0, .18, .16 + .28 * hard); this.tone('sine', 104, 44, 0, .20, .14 + .20 * hard); }
  /** Little arcade noises. */
  blip(f: number, len = .07, vol = .06): void { if (this.ready) this.tone('square', f, f * 1.18, 0, len, vol); }
  buzz(): void { if (!this.ready) return; this.tone('sawtooth', 220, 58, 0, .45, .12); this.hiss('lowpass', 900, 120, .6, 0, .35, .15); }
}
