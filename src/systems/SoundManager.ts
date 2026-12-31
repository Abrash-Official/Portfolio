import { store } from './Storage';
import { SuperbikeEngine } from './SuperbikeEngine';

/** Every sound is synthesised on the spot, so there is nothing to download. Silent until the visitor's first click, tap or key. */
export class SoundManager {
  muted = store.get('muted', false);
  private ctx: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private bike: SuperbikeEngine | null = null; private lastStep = 0; private foot = 0;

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
  /** A shark leaving the water, or coming down again. */
  splash(hard: number, v = 1): void { if (!this.ready || v < .03) return; this.hiss('lowpass', 1500, 240, .6, 0, .55 + .5 * hard, (.18 + .26 * hard) * v, .015); this.hiss('highpass', 2400, 5200, .5, .06, .60, .07 * v, .05); this.tone('sine', 120, 42, 0, .24, .22 * hard * v); for (let i = 0; i < 6; i++) this.hiss('bandpass', 1400 + Math.random() * 1900, 900, 4, .35 + Math.random() * .7, .05, .05 * v, .004); }
  private tune: AudioBuffer | null = null; private disc: { src: AudioBufferSourceNode; vol: GainNode } | null = null; private wanted = false;
  /** The record player: a small waltz of our own, worked out once and then played round and round. */
  async record(on: boolean): Promise<void> {
    this.wanted = on; const c = this.ctx; if (!on) { const d = this.disc; this.disc = null; if (d && c) { d.vol.gain.setTargetAtTime(0, c.currentTime, .08); d.src.playbackRate.setTargetAtTime(.5, c.currentTime, .15); d.src.stop(c.currentTime + .5); } return; }
    if (!c) return; this.tune ??= await waltz(c); if (!this.wanted || this.disc || !this.ctx) return; const src = c.createBufferSource(), vol = c.createGain(); src.buffer = this.tune; src.loop = true; vol.gain.value = 0; src.connect(vol).connect(this.out); src.start(c.currentTime + .25); this.disc = { src, vol };
  }
  /** How loud the record is where he stands. */
  recordNear(v: number): void { if (this.disc && this.ctx) this.disc.vol.gain.setTargetAtTime(v, this.ctx.currentTime, .25); }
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
  motor(rpm: number, load: number, rush: number, near = 1): void { if (!this.ctx || this.ctx.state !== 'running') return; (this.bike ??= new SuperbikeEngine(this.ctx, this.out)).update(rpm, load, rush, near); }
  gear(hard: number): void { this.bike?.shift(hard); }
  motorOff(): void { this.bike?.stop(); this.bike = null; }
  /** The bike runs into something. */
  bump(hard: number): void { if (!this.ready) return; this.hiss('lowpass', 520, 110, .7, 0, .18, .16 + .28 * hard); this.tone('sine', 104, 44, 0, .20, .14 + .20 * hard); }
  /** Little arcade noises. */
  blip(f: number, len = .07, vol = .06): void { if (this.ready) this.tone('square', f, f * 1.18, 0, len, vol); }
  buzz(): void { if (!this.ready) return; this.tone('sawtooth', 220, 58, 0, .45, .12); this.hiss('lowpass', 900, 120, .6, 0, .35, .15); }
}

/** Sixteen bars in three-four time: a music-box tune over a soft bass and chords, with a little crackle. Worked out sample by sample, a few notes at a time, so that nothing stutters. */
async function waltz(c: BaseAudioContext): Promise<AudioBuffer> {
  const beat = .56, rate = 24000, size = Math.round(48 * beat * rate), buffer = c.createBuffer(1, size, rate), d = buffer.getChannelData(0), notes: [number, number, number, number, boolean, number][] = [], note = (n: number, at: number, l: number, v: number, soft: boolean, attack: number) => { notes.push([n, at, l, v, soft, attack]); };
  const chords = [[41, 57, 60, 64], [43, 59, 62, 65], [40, 55, 59, 62], [45, 57, 60, 64], [38, 57, 60, 65], [43, 55, 59, 65], [48, 55, 60, 64], [48, 58, 60, 64], [41, 57, 60, 64], [42, 57, 60, 63], [40, 55, 60, 64], [45, 55, 61, 64], [38, 57, 60, 65], [43, 55, 59, 65], [48, 55, 60, 64], [48, 55, 60, 64]];
  chords.forEach(([bass, ...up], i) => { note(bass, i * 3, 1.5, .26, true, .02); for (const b of [1, 2]) for (const n of up) note(n, i * 3 + b, .62, .050, true, .02); });
  const tune: [number, number][] = [[72, 2], [76, 1], [74, 1.5], [71, .5], [67, 1], [71, 2], [74, 1], [72, 3], [69, 1], [72, 1], [77, 1], [76, 1.5], [74, .5], [71, 1], [72, 2], [67, 1], [70, 3], [72, 2], [76, 1], [75, 1.5], [72, .5], [69, 1], [79, 2], [76, 1], [73, 2], [76, 1], [77, 1], [76, 1], [74, 1], [71, 1.5], [74, .5], [71, 1], [72, 3], [84, 1], [79, 2]];
  let at = 0; for (const [n, l] of tune) { note(n + 12, at, 1.5, .115, false, .004); note(n + 24, at, .55, .032, false, .003); note(n + 40, at, .10, .014, false, .002); at += l; }
  let rest = performance.now(); for (const [n, from, l, v, soft, attack] of notes) {   // what rings on past the end is heard at the start, so the loop has no seam
    const w = Math.PI * 2 * 440 * Math.pow(2, (n - 69) / 12) / rate, i0 = Math.round(from * beat * rate), rise = attack * rate, all = Math.round(l * rate), fall = Math.pow(.0006 / v, 1 / (all - rise)); let e = v; for (let i = 0; i < all; i++) { const s = Math.sin(w * i); if (i >= rise) e *= fall; d[(i0 + i) % size] += (soft ? s - Math.sin(w * 3 * i) / 9 : s) * (i < rise ? v * i / rise : e) * .8; }
    if (performance.now() - rest > 6) { await new Promise(r => setTimeout(r)); rest = performance.now(); }
  }
  for (let i = 0; i < size; i++) d[i] += (Math.random() - .5) * .003; for (let k = 0; k < 46; k++) { const i0 = Math.floor(Math.random() * (size - 40)), v = .02 + .035 * Math.random(); for (let i = 0; i < 28; i++) d[i0 + i] += (Math.random() * 2 - 1) * v; } return buffer;
}
