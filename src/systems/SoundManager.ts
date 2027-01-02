import { Horn, HORNS } from './horns';
import { store } from './Storage';
import { SuperbikeEngine } from './SuperbikeEngine';
import type { Ground, Voice } from './SuperbikeEngine';
import type { Surface } from '../world/layout';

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

  /** One footstep on whatever is underfoot. */
  step(running: boolean, on: Surface): void {
    if (!this.ready) return; const now = this.ctx!.currentTime; if (now - this.lastStep < .11) return; this.lastStep = now; this.foot ^= 1; this.tread(on, running ? 1.35 : 1, 1 + this.foot * .12 + Math.random() * .08);
  }
  /** `v` is how hard, `k` how high it sounds. */
  private tread(on: Surface, v: number, k: number): void {
    const { hiss, tone } = this.tools, r = Math.random;
    switch (on) {
      case 'wood': hiss('lowpass', 520 * k, 160, .7, 0, .09, .22 * v); tone('sine', 128 * k, 62, 0, .08, .13 * v); hiss('bandpass', 1500 * k, 900, 2.2, .004, .025, .045 * v, .002); break;                              // a knock on hollow boards
      case 'rug': hiss('lowpass', 300 * k, 110, .6, 0, .11, .19 * v, .014); tone('sine', 88 * k, 52, 0, .07, .07 * v, .012); break;                                                                                  // muffled
      case 'tile': hiss('highpass', 2900 * k, 2100, .9, 0, .018, .075 * v, .001); tone('triangle', 980 * k, 640, 0, .035, .038 * v, .001); hiss('bandpass', 760 * k, 420, 1.2, .004, .06, .10 * v, .002); hiss('bandpass', 2300 * k, 1500, 1.5, .055, .02, .028 * v, .001); break;   // heel, then toe, on polished stone
      case 'stone': hiss('bandpass', 1250 * k, 520, 1.1, 0, .05, .16 * v, .002); tone('sine', 176 * k, 88, 0, .045, .07 * v, .002); hiss('highpass', 3400, 2600, .7, .018, .05, .018 * v, .006); break;                    // a dry scuff
      case 'grass': hiss('bandpass', 2700 * k, 1500, .7, 0, .10, .055 * v, .022); hiss('bandpass', 3900 * k, 2300, .9, .055, .09, .034 * v, .02); hiss('lowpass', 240 * k, 90, .7, 0, .08, .11 * v, .010); break;           // blades brushing his shoes
      case 'sand': hiss('lowpass', 780 * k, 330, .5, 0, .15, .15 * v, .022); for (let i = 0; i < 9; i++) hiss('bandpass', (1500 + r() * 2300) * k, 1000, 1.6, .008 + i * .014 + r() * .012, .022, (.030 + r() * .045) * v * (1 - i * .06), .002); hiss('bandpass', 1150 * k, 620, .8, .09, .13, .055 * v, .035); break;   // it crunches, gives way and slides
      case 'wet': hiss('lowpass', 620 * k, 170, 1.1, 0, .10, .24 * v, .005); hiss('bandpass', 420 * k, 1350, 2.6, .055, .07, .10 * v, .018); tone('sine', 210 * k, 330, .06, .05, .022 * v, .01); break;                  // a slap, then it lets go of his foot
      case 'water': hiss('lowpass', 1700 * k, 420, .6, 0, .24, .20 * v, .012); hiss('highpass', 2600, 4200, .5, .03, .22, .040 * v, .04); for (let i = 0; i < 3; i++) tone('sine', 480 + r() * 520, 760 + r() * 500, .06 + r() * .16, .045, .022 * v, .008); break;
    }
  }
  private readonly tools = { hiss: this.hiss.bind(this), tone: this.tone.bind(this) };
  private surf: { vol: GainNode; src: AudioScheduledSourceNode[] } | null = null;
  /** The sea: slow waves rolling up and drawing back, `v` loud. */
  sea(v: number): void {
    const c = this.ctx; if (!c || c.state !== 'running') return; if (!this.surf) {
      if (v < .01) return; const len = c.sampleRate * 5, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let lp = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * .05; d[i] = w * .35 + lp * 2.2; } const fade = 4000; for (let i = 0; i < fade; i++) d[i] = d[i] * i / fade + d[len - fade + i] * (1 - i / fade);
      const vol = c.createGain(), src: AudioScheduledSourceNode[] = []; vol.gain.value = 0; vol.connect(this.out);
      for (const [f0, sweep, hz, g, at] of [[420, 300, .105, .50, 0], [1500, 900, .083, .16, 1.7]]) { const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), o = c.createOscillator(), og = c.createGain(), of = c.createGain(); s.buffer = buf; s.loop = true; s.loopEnd = (len - fade) / c.sampleRate; f.type = f0 < 1000 ? 'lowpass' : 'bandpass'; f.frequency.value = f0; f.Q.value = .5; a.gain.value = g * .55; o.frequency.value = hz; og.gain.value = g * .42; of.gain.value = sweep; o.connect(og).connect(a.gain); o.connect(of).connect(f.frequency); s.connect(f).connect(a).connect(vol); s.start(c.currentTime, at); o.start(); src.push(s, o); }
      this.surf = { vol, src }; }
    this.surf.vol.gain.setTargetAtTime(v, c.currentTime, .5);
  }
  /** An arm pulling through the water. */
  stroke(hard: number): void { if (!this.ready) return; const k = .9 + Math.random() * .25; this.hiss('lowpass', 1300 * k, 320, .6, 0, .42, .11 + .15 * hard, .07); this.hiss('bandpass', 2300 * k, 3400, .8, .10, .24, .035 + .04 * hard, .06); for (let i = 0; i < 3; i++) this.tone('sine', 420 + Math.random() * 420, 760 + Math.random() * 380, .16 + Math.random() * .22, .05, .016, .01); }
  /** Something big rushes up and bites. */
  bite(): void { if (!this.ready) return; this.tone('sine', 74, 38, 0, .55, .5, .04); this.hiss('lowpass', 900, 120, .8, 0, .5, .5, .01); for (let i = 0; i < 4; i++) { this.hiss('lowpass', 1700, 260, .6, .16 + i * .22, .30, .30, .01); this.hiss('highpass', 2600, 5000, .5, .18 + i * .22, .22, .08, .02); } this.tone('sine', 220, 52, .9, .9, .22, .05); for (let i = 0; i < 12; i++) this.tone('sine', 180 + Math.random() * 240, 360 + Math.random() * 300, 1.1 + i * .09 + Math.random() * .05, .07, .05, .01); }
  /** Two low notes that come back: something is circling. */
  dread(near: number): void { if (!this.ready) return; this.tone('triangle', 82.4, 82, 0, .34, .10 + .12 * near, .03); this.tone('triangle', 87.3, 87, .36, .30, .10 + .12 * near, .03); }
  /** Birds: gull, sandpiper or eagle, `v` loud. */
  bird(kind: 'gull' | 'piper' | 'eagle', v = 1): void {
    if (!this.ready || v < .03) return; if (kind === 'gull') { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const f = 1050 + Math.random() * 160 - i * 40, at = i * .27; this.tone('sawtooth', f, f * 1.5, at, .07, .018 * v, .02); this.tone('sawtooth', f * 1.5, f * .82, at + .07, .17, .024 * v, .01); this.tone('sine', f * 1.5, f * .84, at + .06, .18, .045 * v, .02); } return; }
    if (kind === 'piper') { for (let i = 0; i < 3; i++) this.tone('sine', 3000, 2500, i * .11, .07, .035 * v, .01); return; } for (let i = 0; i < 6; i++) this.tone('sine', 2700 - i * 130, 2050 - i * 110, i * .13, .11, .05 * v * (1 - i * .1), .012);
  }
  /** Slurping through a straw, and a contented gulp. */
  drink(): void { if (!this.ready) return; for (let i = 0; i < 2; i++) { this.hiss('bandpass', 900, 2300, 3, i * .62, .42, .11, .08); for (let j = 0; j < 6; j++) this.tone('sine', 300 + Math.random() * 260, 520 + Math.random() * 300, i * .62 + .06 + j * .055, .045, .030, .01); } this.tone('sine', 260, 110, 1.24, .12, .16, .02); }
  /** Air and thin rubber. */
  ball(hard: number, v = 1): void { if (!this.ready || v < .04) return; this.tone('sine', 210 + 60 * hard, 118, 0, .13, (.10 + .22 * hard) * v, .002); this.tone('triangle', 640, 380, 0, .05, .035 * v * (.4 + hard), .002); this.hiss('bandpass', 1100, 500, .9, 0, .06, .09 * v * (.3 + hard), .002); }
  fire(on: boolean): void { if (!this.ready) return; if (on) { this.hiss('bandpass', 500, 1900, .6, 0, .55, .16, .10); for (let i = 0; i < 9; i++) this.hiss('bandpass', 1500 + Math.random() * 2600, 1200, 3, .15 + Math.random() * .9, .025, .12, .001); } else { this.hiss('highpass', 1900, 4200, .5, 0, .9, .12, .02); this.hiss('lowpass', 700, 200, .6, 0, .3, .14); } }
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
  land(hard: number, on: Surface): void { if (!this.ready) return; this.tread(on, 1.2 + 1.1 * hard, .82); const soft = on === 'sand' || on === 'grass' || on === 'rug' || on === 'water' || on === 'wet'; this.hiss('lowpass', soft ? 420 : 620, soft ? 100 : 130, .7, 0, .13, .10 + .18 * hard); if (!soft) this.tone('sine', 120, 48, 0, .13, .10 + .14 * hard); }
  /** The motorbike engine: runs until motorOff. Engine speed, pull and road speed are 0 to 1; `near` is how close it sounds, `ground` what the tyres are on. */
  motor(rpm: number, load: number, rush: number, near = 1, ground: Ground = 'road', voice?: Voice, slip = 0): void { if (!this.ctx || this.ctx.state !== 'running' || !this.bike && !SuperbikeEngine.prepare(this.ctx, voice)) return; (this.bike ??= new SuperbikeEngine(this.ctx, this.out, voice)).update(rpm, load, rush, near, ground, slip); }
  /** He stands beside a vehicle and may start it any moment. */
  tuneUp(voice?: Voice): void { if (this.ctx?.state === 'running' && !this.bike) SuperbikeEngine.prepare(this.ctx, voice); }
  gear(hard: number): void { this.bike?.shift(hard); }
  /** Presses the horn of a vehicle, or lets go of it with null. */
  horn(kind: string | null): void {
    this.hoot?.stop(); this.hoot = null; this.pressed = kind; const c = this.ctx; if (!kind || !c || this.muted) return; const play = (): void => { this.hoot = new Horn(c, this.out, HORNS[kind] ?? HORNS.superbike); };
    if (c.state === 'running') play(); else void c.resume().then(() => { if (this.pressed === kind && !this.hoot) play(); });   // the browser may have put the sound to sleep: wake it, then sound the horn if it is still pressed
  }
  private pressed: string | null = null;
  private hoot: Horn | null = null;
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
