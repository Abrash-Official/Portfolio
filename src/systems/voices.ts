/** What makes an engine sound like itself. The rhythm comes from when its cylinders fire and which exhaust each of them blows into, the rest from its pipes. */
export interface Voice {
  /** revolutions a minute */ idle: number; red: number;
  /** when each cylinder fires within the two turns of a cycle, in degrees, and through which exhaust (0 or 1) */ fire: [number, number][];
  /** the lowest note of its exhaust pipe in hertz: long pipes are low */ pipe: number; /** how different its two exhausts sound to whoever listens: that is what lets the rhythm of one side through */ apart?: number; /** how long the pipe rings, 0 to .9 */ ring: number;
  /** what the silencers let through, in hertz */ open: number; /** the two notes it is best known for: hertz, and how much louder */ tone: [number, number][];
  /** how unlike each other its strokes are, 0 to 1: a lumpy idle */ rough: number; /** rasp: how hard it is driven */ bite: number;
  /** turbo whistle, supercharger, crackle when the gas is let go, and whine of straight-cut gears, 0 to 1 */ turbo?: number; blower?: number; pop?: number; gears?: number;
}
const even = (n: number, bank: (i: number) => number = i => i % 2): [number, number][] => Array.from({ length: n }, (_, i) => [i * 720 / n, bank(i)]);
/** A V8 with a cross-plane crank fires twice running into the same pipe: that is the burble. */
const CROSS = even(8, i => [0, 1, 0, 0, 1, 0, 1, 1][i]);
/** With a flat-plane crank the two sides take turns, and it screams. */
const FLAT = even(8);

export const VOICES = {
  // cars
  chiron: { idle: 850, red: 6900, fire: even(16), pipe: 42, ring: .50, open: 2100, tone: [[120, 6], [420, 4]], rough: .25, bite: 1.5, turbo: .85, pop: .25 },
  jesko: { idle: 900, red: 8500, fire: FLAT, pipe: 68, ring: .58, open: 4600, tone: [[240, 5], [1250, 6]], rough: .30, bite: 2.2, turbo: .8, pop: .9 },
  aventador: { idle: 1000, red: 8500, fire: even(12), apart: .03, pipe: 88, ring: .56, open: 6200, tone: [[850, 7], [1750, 8]], rough: .16, bite: 2.3, pop: 1 },
  f40: { idle: 1000, red: 7750, fire: FLAT, pipe: 74, ring: .55, open: 3500, tone: [[300, 6], [900, 5]], rough: .35, bite: 2.0, turbo: 1, pop: .6 },
  p1: { idle: 950, red: 8500, fire: FLAT, pipe: 62, ring: .52, open: 3300, tone: [[210, 6], [760, 5]], rough: .25, bite: 1.9, turbo: 1, pop: .6 },
  '911': { idle: 900, red: 9000, fire: even(6), pipe: 96, ring: .68, open: 5600, tone: [[430, 6], [1350, 7]], rough: .28, bite: 2.1, pop: .45 },
  gtr: { idle: 950, red: 8000, fire: even(6, () => 0), pipe: 58, ring: .58, open: 3700, tone: [[290, 5], [900, 7]], rough: .22, bite: 1.8, turbo: .95, pop: .5 },
  mustang: { idle: 760, red: 6500, fire: CROSS, apart: .30, pipe: 46, ring: .60, open: 2700, tone: [[105, 6], [330, 5]], rough: .85, bite: 2.1, pop: .45 },
  formula: { idle: 3800, red: 12500, fire: [[0, 0], [90, 0], [240, 0], [330, 0], [480, 0], [570, 0]], pipe: 125, ring: .52, open: 5200, tone: [[620, 5], [1900, 5]], rough: .20, bite: 2.5, turbo: .7, pop: .7, gears: .8 },
  fiat: { idle: 850, red: 5200, fire: even(2, () => 0), pipe: 92, ring: .40, open: 1700, tone: [[190, 5], [640, 6]], rough: .60, bite: 1.2, gears: .25 },
  gwagon: { idle: 650, red: 6800, fire: CROSS, apart: .30, pipe: 40, ring: .55, open: 2000, tone: [[88, 7], [250, 5]], rough: .45, bite: 1.9, turbo: .35, pop: .7 },
  // motorbikes
  superbike: { idle: 1350, red: 14000, fire: even(4, () => 0), pipe: 110, ring: .62, open: 5400, tone: [[460, 5], [1500, 6]], rough: .30, bite: 2.2, blower: 1, pop: .5 },
  panigale: { idle: 1450, red: 14000, fire: [[0, 0], [90, 1], [290, 0], [380, 1]], apart: .2, pipe: 82, ring: .60, open: 4600, tone: [[230, 6], [980, 6]], rough: .50, bite: 2.3, pop: .8 },
  cruiser: { idle: 820, red: 5600, fire: [[0, 0], [315, 0]], pipe: 44, ring: .50, open: 1900, tone: [[82, 7], [260, 5]], rough: .80, bite: 2.0, pop: .45 },
  gs: { idle: 1150, red: 9000, fire: even(2), pipe: 66, ring: .48, open: 2300, tone: [[140, 6], [480, 4]], rough: .45, bite: 1.7, pop: .3 },
  ktm: { idle: 1900, red: 11500, fire: [[0, 0]], pipe: 88, ring: .46, open: 4200, tone: [[210, 6], [1050, 6]], rough: .60, bite: 2.5, pop: .5 },
  thruxton: { idle: 1050, red: 7600, fire: [[0, 0], [270, 1]], apart: .15, pipe: 58, ring: .55, open: 2500, tone: [[125, 6], [420, 5]], rough: .60, bite: 1.9, pop: .45 },
  vespa: { idle: 1650, red: 8600, fire: [[0, 0]], pipe: 128, ring: .34, open: 1500, tone: [[240, 5], [720, 5]], rough: .40, bite: 1.0 },
} satisfies Record<string, Voice>;
