/** What a vehicle's horn is made of. Discs rattle (`buzz`), trumpets sing (`air`); two or three notes at once is what makes it sound like a car. */
export interface HornSpec { /** the notes, in hertz */ notes: number[]; /** how nasal it is: the edge of the wave, 0 to 1 */ buzz: number; /** where it is loudest, in hertz, and how narrow that is */ body: number; q: number; /** what gets out of the front of the car, in hertz */ open: number; loud: number; /** blown by a compressor: swells into its note */ air?: boolean; /** an electronic beeper: on and off this many times a second */ beat?: number }

/** One for every vehicle, by the same names as the engines. */
export const HORNS: Record<string, HornSpec> = {
  chiron: { notes: [392, 494], buzz: .55, body: 1500, q: .8, open: 4200, loud: 1 }, jesko: { notes: [435, 545], buzz: .6, body: 1900, q: .9, open: 5000, loud: .95 }, aventador: { notes: [466, 587], buzz: .65, body: 2100, q: 1, open: 5400, loud: 1 },
  f40: { notes: [523, 659], buzz: .35, body: 1300, q: .7, open: 4600, loud: 1, air: true }, p1: { notes: [415, 523], buzz: .6, body: 1750, q: .9, open: 4600, loud: .95 }, '911': { notes: [420, 500], buzz: .5, body: 1600, q: .9, open: 4400, loud: .95 }, gtr: { notes: [370, 466], buzz: .7, body: 2300, q: 1.2, open: 5200, loud: .9 },
  mustang: { notes: [311, 392, 466], buzz: .5, body: 950, q: .7, open: 3000, loud: 1.05 }, formula: { notes: [1480], buzz: .15, body: 1480, q: 1.5, open: 6000, loud: .5, beat: 7 }, fiat: { notes: [452], buzz: .95, body: 1500, q: 2.6, open: 3200, loud: .8 }, gwagon: { notes: [330, 415], buzz: .55, body: 1050, q: .7, open: 3400, loud: 1.1 },
  superbike: { notes: [428], buzz: .85, body: 2500, q: 2, open: 5200, loud: .8 }, panigale: { notes: [466], buzz: .85, body: 2700, q: 2.2, open: 5600, loud: .75 }, cruiser: { notes: [322], buzz: .7, body: 1150, q: 1.2, open: 3000, loud: 1 }, gs: { notes: [405, 480], buzz: .65, body: 1900, q: 1.2, open: 4600, loud: .9 }, ktm: { notes: [545], buzz: 1, body: 3000, q: 3, open: 5200, loud: .6 }, thruxton: { notes: [385], buzz: .75, body: 1600, q: 1.5, open: 3800, loud: .85 }, vespa: { notes: [350], buzz: 1, body: 1250, q: 3.6, open: 2300, loud: .75 },
};

/** A horn that is being pressed. Sounds until `stop`, and always long enough for a proper toot. */
export class Horn {
  private readonly out: GainNode; private readonly src: OscillatorNode[] = []; private readonly t0: number; private done = false;
  constructor(private readonly c: BaseAudioContext, to: AudioNode, S: HornSpec, near = 1) {
    const t = this.t0 = c.currentTime, body = c.createBiquadFilter(), open = c.createBiquadFilter(), out = this.out = c.createGain(), edge = c.createWaveShaper(), curve = new Float32Array(257), drive = 1.5 + 5 * S.buzz; for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(drive * x + .25 * S.buzz) / Math.tanh(drive); } edge.curve = curve;
    body.type = 'peaking'; body.frequency.value = S.body; body.Q.value = S.q; body.gain.value = 13; open.type = 'lowpass'; open.frequency.value = S.open; open.Q.value = .5; const thin = c.createBiquadFilter(); thin.type = 'highpass'; thin.frequency.value = Math.min(...S.notes) * .9; edge.connect(body).connect(open).connect(thin).connect(out); out.connect(to);
    const peak = .21 * S.loud * near, rise = S.air ? .07 : .012; out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(peak, t + rise);
    const wave = c.createPeriodicWave(new Float32Array(17), Float32Array.from({ length: 17 }, (_, n) => n ? (n % 2 ? 1 : .35 + .6 * S.buzz) / n ** (1.45 - .6 * S.buzz) : 0));
    S.notes.forEach((f, i) => { for (const d of S.buzz < .3 ? [1] : [1, 1.0035]) { const o = c.createOscillator(), g = c.createGain(); o.setPeriodicWave(wave); o.frequency.setValueAtTime(f * d * (S.air ? .90 : .985), t); o.frequency.exponentialRampToValueAtTime(f * d, t + (S.air ? .11 : .03) + i * .008); g.gain.value = .55 / S.notes.length; o.connect(g).connect(edge); o.start(t); this.src.push(o); } });
    if (S.beat) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = S.beat; g.gain.value = peak * .5; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(peak * .5, t); o.connect(g).connect(out.gain); o.start(t); this.src.push(o); }
  }
  stop(): void { if (this.done) return; this.done = true; const t = Math.max(this.c.currentTime, this.t0 + .16); this.out.gain.setTargetAtTime(0, t, .018); for (const o of this.src) o.stop(t + .15); this.src[0].onended = () => this.out.disconnect(); }
}
