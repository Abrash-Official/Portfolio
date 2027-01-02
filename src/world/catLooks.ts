import { hex } from './MeshBatch';
import type { RGB } from './MeshBatch';
import { fbm } from './procedural';

/** What the cats look like: who wears which colours, and where on the body they go. The body itself is the same for all of them (catSkin.ts). */
export type CatId = 'tux' | 'ginger' | 'smokey' | 'patches' | 'mocha';
export interface CatLook {
  id: CatId; name: string; /** against the measures of catBody.ts */ size: number; /** how long its fur is, 1 is short */ long: number;
  /** round its eyes and on the lids, the back of its ears, its nose, its collar */ rim: string; ear: string; nose: string; collar: string;
  /** the colour of its eyes, in the middle and at the edge */ eyes: [string, string];
  /** the colour of its fur at a spot of the skin */ paint(s: Spot): RGB;
}
/** A spot of the skin. Measures in metres in the rest pose: it faces +z and stands on y = 0. */
export interface Spot {
  x: number; y: number; z: number; /** to either side */ X: number; /** which way it faces */ n: [number, number, number]; /** along the neck: 0 shoulders, .076 collar, .12 head */ q: number;
  /** part of the head, a leg below the body, the tail */ head: boolean; leg: boolean; tail: boolean; /** is this nearer to a foreleg than to the chest */ fore: boolean; hind: boolean;
  /** uneven edges, about -.25 to .25 */ rag: number; /** white socks, bib, belly, muzzle and blaze, as a tuxedo cat wears them */ white: number; /** only the small parts of that: toes, chin and bib */ tips: number;
}
const clamp = (x: number): number => Math.min(1, Math.max(0, x)), smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], C = (h: string): RGB => hex(h) as RGB;

/** Stripes as a mackerel tabby has them: bars down the flanks, a line along the spine, rings on legs and tail, an M on the forehead. 0 to 1. */
function tabby(s: Spot): number {
  const { x, y, z, X, rag } = s, band = (v: number, sharp = .18): number => smooth(-sharp, sharp, Math.sin(v) - .25);
  if (s.tail) return Math.max(band(z * 92 + rag * 1.6), smooth(-.545, -.575, z)); if (s.leg) return band(y * 128 + rag * 2.2) * smooth(.030, .055, y) * .85;
  if (s.head) {
    const top = smooth(.410, .428, y) * smooth(.255, .275, z), m = Math.max(1 - smooth(.0016, .0034, Math.abs(X - .0055 - (y - .41) * .10 + rag * .003)), 1 - smooth(.0016, .0036, Math.abs(X - .0165 - (y - .41) * .22 + rag * .003)), 1 - smooth(.0016, .0036, Math.abs(X - .0290 - (y - .41) * .20 + rag * .003))) * top;
    const cheek = smooth(.030, .036, X) * (1 - smooth(.315, .332, z)) * Math.max(1 - smooth(.0016, .0036, Math.abs(y - .402 - (z - .30) * .35 + rag * .004)), 1 - smooth(.0016, .0034, Math.abs(y - .386 - (z - .30) * .25 + rag * .004))), crown = smooth(.300, .270, z) * smooth(.395, .415, y) * band(X * 330 + rag * 2 + .6);
    return Math.max(m, cheek * .9, crown * .9);
  }
  const spine = 1 - smooth(.008, .017, X + rag * .012), up = smooth(.190, .235, y + rag * .03), flank = band(z * 118 + Math.sin(y * 46) * 1.0 + rag * 3.4 + 1) * up, neck = s.q > .01 ? band(s.q * 190 + rag * 2) * .7 * smooth(.255, .30, y - z * .15) : 0; void x;
  return Math.max(spine * smooth(.28, .30, y) * .95, s.q > .03 ? neck : flank * .92);
}
const striped = (base: string, dark: string, pale: string, white: string) => { const B = C(base), D = C(dark), P = C(pale), W = C(white); return (s: Spot): RGB => {
  const light = s.tail ? 0 : Math.max(smooth(-.25, -.75, s.n[1]) * (s.leg ? 0 : 1) * .9, s.head ? Math.max(smooth(.330, .350, s.z) * (1 - smooth(.392, .402, s.y)), (1 - smooth(.0195, .0250, Math.hypot(s.X - .0285, s.y - .407, s.z - .329))) * .8) : 0);
  const fleck = .92 + .32 * (fbm(s.x * 260, s.y * 260, s.z * 130, 2) - .25), c = mix(mix(B, D, tabby(s) * (1 - light * .8)), P, light); return mix([c[0] * fleck, c[1] * fleck, c[2] * fleck], W, s.tips); }; };

export const CAT_LOOKS: CatLook[] = [
  { id: 'tux', name: 'Tux', size: .94, long: 1, rim: '#322c38', ear: '#322c38', nose: '#cc7879', collar: '#c93a34', eyes: ['#edcc47', '#85ad3d'], paint: (() => { const K = C('#322c38'), W = C('#fbf3e6'); return (s: Spot): RGB => mix(K, W, s.white); })() },
  { id: 'ginger', name: 'Ginger', size: 1.0, long: 1.05, rim: '#c9793c', ear: '#d98a45', nose: '#d98a7c', collar: '#3f8f8c', eyes: ['#f0c04a', '#c98a2c'], paint: striped('#e9a55c', '#c2652a', '#f8dfb4', '#fdf4e4') },
  { id: 'smokey', name: 'Smokey', size: .97, long: 1.35, rim: '#6f737f', ear: '#7c818d', nose: '#a7686a', collar: '#f2b93f', eyes: ['#d8d860', '#6f9f4a'], paint: striped('#9b9fa9', '#4f525d', '#d6d5d6', '#f6f3ee') },
  { id: 'patches', name: 'Patches', size: .88, long: 1, rim: '#efe6da', ear: '#e0934a', nose: '#dd8f8c', collar: '#6d58b0', eyes: ['#e6cf58', '#9aa83e'], paint: (() => { const W = C('#fdf5e8'), O = C('#dd8b42'), K = C('#3a323c'); return (s: Spot): RGB => {
    // big soft islands of orange and black on white, mostly on top; one of each round the eyes
    if (s.head) { const eye = s.x > 0 ? 1 - smooth(.005, .010, .012 - s.x + s.rag * .01) : 0, other = s.x < 0 ? 1 - smooth(.005, .010, .012 + s.x + s.rag * .01) : 0, up = smooth(.386, .396, s.y + s.rag * .01) * (1 - smooth(.348, .356, s.z)); return mix(mix(W, O, eye * up), K, other * up); }
    if (s.tail) return s.z < -.50 ? W : Math.sin(s.z * 26 + 1.2) > 0 ? K : O; if (s.leg && s.y < .12) return W;
    const a = fbm(s.x * 8 + 3.1, s.y * 7, s.z * 8 + 1.7, 2), b = fbm(s.x * 9 + 11.3, s.y * 7 + 4, s.z * 9 + 7.9, 2), top = smooth(.205, .235, s.y + s.rag * .02) * (1 - smooth(-.2, -.6, s.n[1])), e = s.rag * .05; return mix(mix(W, O, smooth(.47, .50, a + e) * top), K, smooth(.50, .53, b + e) * top); }; })() },
  { id: 'mocha', name: 'Mocha', size: .91, long: .9, rim: '#4a3430', ear: '#4a3430', nose: '#5c4242', collar: '#4f7fc4', eyes: ['#8fc4ee', '#3f7fc8'], paint: (() => { const B = C('#f1e0c4'), D = C('#4f3831'), S = C('#d9bd97'); return (s: Spot): RGB => {
    // cream, and dark wherever a Siamese is cool: face, ears, feet and tail
    const back = smooth(.255, .30, s.y) * (s.head ? 0 : .55), c = mix(B, S, back); if (s.tail) return mix(c, D, smooth(-.235, -.275, s.z + s.rag * .02) * .96); if (s.leg) return mix(c, D, 1 - smooth(.055, .125, s.y + s.rag * .03)); if (s.head) return mix(c, D, (1 - smooth(.026, .060, Math.hypot(s.x * 1.0, (s.y - .396) * .95, s.z - .352) + s.rag * .008)) * .95); return c; }; })() },
];
