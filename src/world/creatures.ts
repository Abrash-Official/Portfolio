import * as THREE from 'three';
import { MeshBatch } from './MeshBatch';
import type { Look } from './MeshBatch';

/** The parts of an animal that move by themselves. LEFT is x > 0. */
const enum Part { Body, WingL, WingR, TipL, TipR, LegA, LegB, Head, Jelly, Shade, Fin }
/** How an animal is painted, beyond its plain colours. */
const PAINT = { PLAIN: 0, CLOWN: 1, TANG: 2, BUTTERFLY: 3, PARROT: 4, SHELL: 5, BELLY: 6, JELLY: 7, SPOTS: 8 } as const;
const hull = (c: string, fx: number = 0, top?: string): Look => ({ c, fx, top, ink: 'hull' }), bare = (c: string, fx: number = 0): Look => ({ c, fx, ink: 'none' }), TAU = Math.PI * 2;
/** A closed tube along z: rows of [z, middle height, half height, half width], nose first. */
const tube = (b: MeshBatch, rows: number[][], k: Look, n = 9): void => b.loft(rows.map(([z, y, h, w]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.cos(a) * w, y + Math.sin(a) * h, z]; })), k);
/** A thin upright fin with the given outline: points are [z, y]. */
const fin = (b: MeshBatch, pts: number[][], k: Look, thick = .012): void => { const m = pts.length, half = Math.ceil(m / 2); b.loft(Array.from({ length: half }, (_, i) => { const [z0, y0] = pts[i], [z1, y1] = pts[m - 1 - i], c = (q: number) => i === 0 && q === 0 ? .5 : 1; return [[thick * c(1), y0, z0], [thick, y1, z1], [-thick, y1, z1], [-thick * c(1), y0, z0]]; }), k); };
const eyes = (b: MeshBatch, x: number, y: number, z: number, r: number, white = '#fdfaf0'): void => { for (const s of [-1, 1]) { b.ball(r * .6, r, r, s * x, y, z, bare(white), 0, 5); b.ball(r * .45, r * .62, r * .62, s * (x + r * .32), y, z + r * .22, bare('#1a1620'), 0, 4); } };
/** A flat plate, one side of a wing: rows of [distance out, front edge, back edge, height]. */
const wing = (b: MeshBatch, s: number, rows: number[][], k: Look, thick = .016): void => b.loft(rows.map(([x, f, q, y]) => [[s * x, y + thick, f], [s * x, y + thick * 1.4, (f * 2 + q) / 3], [s * x, y, q], [s * x, y - thick, (f * 2 + q) / 3]]), k);

interface FishLook { c: string; fin: string; paint: number; /** half height and half width */ h: number; w: number; tail: 'fan' | 'fork'; snout?: number; crest?: number }
/** A fish one metre long, swimming towards +z. */
function fish(b: MeshBatch, o: FishLook, n = 9): void {
  const { h, w } = o, s = o.snout ?? 0; tube(b, [[.50 + s, 0, .012, .012], [.45, .0, h * .34, w * .42], [.34, .01, h * .72, w * .82], [.16, .01, h, w], [-.04, .005, h * .92, w * .88], [-.20, 0, h * .56, w * .5], [-.31, 0, h * .26, w * .22]], hull(o.c, o.paint), n);
  if (o.tail === 'fork') for (const e of [1, -1]) fin(b, [[-.27, .03 * e], [-.36, .10 * e], [-.50, .21 * e], [-.41, 0], [-.27, -.02 * e]], hull(o.fin, 0)); else fin(b, [[-.27, .05], [-.46, .16], [-.50, .06], [-.50, -.06], [-.46, -.16], [-.27, -.05]], hull(o.fin, 0)); const q = o.crest ?? .09; fin(b, [[.20, h * .92], [.08, h + q], [-.10, h * .84 + q * .8], [-.22, h * .5], [.0, h * .8]], hull(o.fin, 0)); fin(b, [[-.02, -h * .8], [-.12, -h * .7 - q * .8], [-.22, -h * .48], [-.10, -h * .6]], hull(o.fin, 0));
  for (const e of [-1, 1]) b.withBone(e > 0 ? Part.WingL : Part.WingR, () => wing(b, e, [[w * .86, .17, .08, -h * .18], [w + .09, .10, -.03, -h * .28], [w + .13, .05, -.04, -h * .34]], hull(o.fin, 0), .008)); eyes(b, w * .72, h * .22, .345, .035);
}
/** An outline of the wings of a bird: how far out the shoulder, the wrist and the tip are, and how deep they are front to back. */
function bird(b: MeshBatch, o: { body: string; back: string; tip: string; bill: string; leg: string; len: number; fat: number; span: number; chord: number; billLen: number; hook?: boolean; pouch?: boolean; head?: string; neck?: number; legs: number }): void {
  const { len: L, fat: F, span: S, chord: C } = o, y = o.legs, up = o.neck ?? 0; tube(b, [[L * .42, y + F * 1.0, F * .50, F * .50], [L * .26, y + F * .95, F * .86, F * .84], [L * .02, y + F * .85, F, F], [-L * .24, y + F * .95, F * .72, F * .74], [-L * .42, y + F * 1.08, F * .30, F * .40]], hull(o.body, PAINT.PLAIN), 9);
  b.at(0, y + F * 1.10, 0, 0, () => b.loft([[-L * .34, F * .42, .012], [-L * .52, F * .52, .010], [-L * .66, F * .60, .008]].map(([z, w, t]) => [[w, 0, z], [0, t, z], [-w, 0, z], [0, -t, z]]), hull(o.tip === o.body ? o.body : o.body)));
  b.withBone(Part.Head, () => { const hz = L * .50 + up * .35, hy = y + F * 1.55 + up; if (up) b.bar([[0, y + F * 1.2, L * .36], [0, y + F * 1.2 + up * .45, L * .50 + up * .45], [0, hy - F * .1, hz]], F * .32, hull(o.head ?? o.body), 7, 5); else b.ball(F * .46, F * .5, F * .5, 0, y + F * 1.22, L * .42, hull(o.head ?? o.body), 0, 6); const r = F * .56; b.ball(r, r * .95, r * 1.12, 0, hy, hz, hull(o.head ?? o.body), 0, 7); eyes(b, r * .80, hy + r * .18, hz + r * .42, r * .24, o.hook ? '#f6d25a' : '#fdfaf0'); const B = o.billLen; b.bar(o.hook ? [[0, hy + r * .04, hz + r * .8], [0, hy + r * .06, hz + r * .9 + B * .7], [0, hy - B * .45, hz + r * .9 + B]] : [[0, hy - r * .06, hz + r * .8], [0, hy - r * .16 - B * .10, hz + r * .8 + B]], r * (o.hook ? .30 : .20), hull(o.bill), 6, 5); if (o.pouch) for (const [q, k] of [[.18, 1], [.42, .95], [.66, .62]]) b.ball(r * .34 * k, r * .36 * k, B * .20, 0, hy - r * .22 - B * .10 * q - r * .22 * k, hz + r * .8 + B * q, hull('#f3bf5c'), 0, 6); });
  for (const s of [-1, 1]) {
    const wy = y + F * 1.45, x0 = F * .55, x1 = S * .46, l = s > 0; b.withBone(l ? Part.WingL : Part.WingR, () => wing(b, s, [[x0, L * .22, L * .22 - C, wy], [x0 + (x1 - x0) * .55, L * .25, L * .20 - C, wy + .01], [x1, L * .27, L * .22 - C * .86, wy + .01]], hull(o.back)));
    b.withBone(l ? Part.TipL : Part.TipR, () => { wing(b, s, [[x1, L * .27, L * .22 - C * .86, wy + .01], [x1 + (S - x1) * .5, L * .20, L * .10 - C * .74, wy + .01]], hull(o.back)); wing(b, s, [[x1 + (S - x1) * .5, L * .20, L * .10 - C * .74, wy + .01], [S * .97, L * .02, -C * .60, wy + .01], [S, -L * .10, -C * .52, wy + .01]], hull(o.tip)); if (o.hook) for (let i = 0; i < 4; i++) b.bar([[s * (S * .80 + i * .02), wy, L * .06 - i * C * .20], [s * (S * 1.10 - i * .035), wy + .02, L * .02 - i * C * .24]], .020, hull(o.tip), 4); });
    b.withBone(l ? Part.LegA : Part.LegB, () => { b.bar([[s * F * .38, y + F * .3, 0], [s * F * .38, .012, .0]], Math.max(.007, F * .07), bare(o.leg), 4); b.bar([[s * F * .38, .010, -.01], [s * F * .38, .010, F * .5]], Math.max(.008, F * .10), bare(o.leg), 4); });
  }
}
function crab(b: MeshBatch, c: string, top: string): void {
  b.ball(.10, .050, .075, 0, .072, 0, hull(c, PAINT.SPOTS, top), 0, 8); for (const s of [-1, 1]) {
    b.bar([[.032 * s, .10, .05], [.038 * s, .155, .062]], .006, hull(c), 4); b.ball(.015, .015, .015, .038 * s, .160, .062, hull('#2a1a14'), 0, 4); b.withBone(s > 0 ? Part.WingL : Part.WingR, () => { b.bar([[.08 * s, .07, .04], [.135 * s, .075, .075], [.150 * s, .085, .115]], .014, hull(c), 5, 4); b.ball(.030, .024, .034, .150 * s, .090, .130, hull(c), 0, 5); b.bar([[.166 * s, .095, .14], [.168 * s, .098, .185], [.150 * s, .096, .200]], .011, hull(c), 4, 4); b.bar([[.134 * s, .090, .145], [.130 * s, .094, .178], [.142 * s, .096, .196]], .008, hull(c), 4, 4); });
    [-.052, -.018, .016, .046].forEach((z, i) => b.withBone(i % 2 === (s > 0 ? 0 : 1) ? Part.LegA : Part.LegB, () => b.bar([[.08 * s, .065, z], [.145 * s, .085, z * 1.7], [.178 * s, .004, z * 2.1]], .0085, hull(c), 4, 4)));
  }
}

/** Every kind of animal, in metres and facing +z. Fish are one metre long, so their size is their length; whatever has legs stands on y = 0. */
export const ANIMALS = {
  clownfish: (b: MeshBatch) => fish(b, { c: '#f2722b', fin: '#f58a3a', paint: PAINT.CLOWN, h: .21, w: .115, tail: 'fan' }),
  bluetang: (b: MeshBatch) => fish(b, { c: '#2f6fd6', fin: '#f6cf3a', paint: PAINT.TANG, h: .27, w: .085, tail: 'fan', crest: .06 }),
  butterflyfish: (b: MeshBatch) => fish(b, { c: '#f7d64a', fin: '#f2b52e', paint: PAINT.BUTTERFLY, h: .32, w: .075, tail: 'fan', snout: .07, crest: .08 }),
  parrotfish: (b: MeshBatch) => fish(b, { c: '#35b7a4', fin: '#f07fa0', paint: PAINT.PARROT, h: .20, w: .12, tail: 'fan', crest: .06 }),
  sardine: (b: MeshBatch) => fish(b, { c: '#8fb3c6', fin: '#a9c4cf', paint: PAINT.BELLY, h: .105, w: .065, tail: 'fork', crest: .04 }, 7),
  turtle(b: MeshBatch): void {
    b.at(0, .10, 0, 0, () => { b.ball(.36, .17, .43, 0, .02, 0, hull('#7a8f45', PAINT.SHELL, '#93a552'), 0, 10); b.ball(.33, .085, .40, 0, -.03, 0, hull('#e6d49a'), 0, 8); b.withBone(Part.Head, () => { b.bar([[0, .01, .34], [0, .05, .50]], .075, hull('#8fae62', PAINT.SPOTS), 7); b.ball(.095, .085, .125, 0, .07, .56, hull('#8fae62', PAINT.SPOTS), 0, 7); eyes(b, .078, .09, .60, .026); });
      for (const s of [-1, 1]) { b.withBone(s > 0 ? Part.WingL : Part.WingR, () => wing(b, s, [[.26, .32, .12, -.02], [.44, .34, .10, -.03], [.62, .20, -.02, -.04], [.74, .02, -.12, -.045], [.78, -.10, -.15, -.045]], hull('#8fae62', PAINT.SPOTS), .026)); b.withBone(s > 0 ? Part.LegA : Part.LegB, () => wing(b, s, [[.16, -.28, -.42, -.03], [.28, -.36, -.54, -.035], [.33, -.46, -.58, -.035]], hull('#8fae62', PAINT.SPOTS), .022)); } b.bar([[0, 0, -.40], [0, -.01, -.50]], .025, hull('#8fae62'), 5); });
  },
  ray(b: MeshBatch): void { b.withBone(Part.Fin, () => { b.loft([-1, -.72, -.44, -.18, 0, .18, .44, .72, 1].map(u => { const a = Math.abs(u), f = .46 - .40 * a ** 1.5, q = -.34 + .30 * a ** 1.4, t = .075 * (1 - a) ** .8 + .006; return [[u * .72, 0, f], [u * .72, t, f * .55 + q * .45], [u * .72, t * .55, f * .2 + q * .8], [u * .72, 0, q], [u * .72, -t * .5, (f + q) / 2]]; }), hull('#5f7f93', PAINT.SPOTS)); }); eyes(b, .10, .075, .26, .024); b.bar([[0, .02, -.30], [0, .02, -.70], [0, .01, -1.15]], .014, hull('#4d6a7d'), 5, 8); },
  jellyfish(b: MeshBatch): void { b.withBone(Part.Jelly, () => { b.lathe([[.13, -.02], [.215, -.03], [.235, .02], [.205, .12], [.12, .20], [0, .225]], 0, 0, 0, hull('#f0a6c4', PAINT.JELLY, '#f7c4d8'), 14); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.bar([[Math.sin(a) * .05, -.01, Math.cos(a) * .05], [Math.sin(a + .6) * .08, -.18, Math.cos(a + .6) * .08], [Math.sin(a) * .05, -.36, Math.cos(a) * .05]], .020, hull('#f7d0de', PAINT.JELLY), 5, 6); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2; b.bar([[Math.sin(a) * .20, -.02, Math.cos(a) * .20], [Math.sin(a + .3) * .18, -.24, Math.cos(a + .3) * .18], [Math.sin(a) * .15, -.50, Math.cos(a) * .15]], .006, bare('#e58fb2', PAINT.JELLY), 3, 5); } }); },
  dolphin(b: MeshBatch): void {
    tube(b, [[1.10, -.02, .020, .024], [1.02, -.02, .045, .050], [.86, -.01, .062, .066], [.80, .035, .125, .118], [.62, .05, .185, .175], [.30, .04, .235, .220], [-.05, .03, .235, .215], [-.40, .02, .170, .150], [-.72, .01, .090, .075], [-.94, .0, .045, .035]], hull('#6f93ad', PAINT.BELLY), 11); fin(b, [[.12, .25], [-.06, .46], [-.18, .50], [-.14, .36], [-.18, .23]], hull('#5f829c'), .018);
    for (const s of [-1, 1]) { wing(b, s, [[.14, .48, .26, -.08], [.30, .38, .18, -.17], [.42, .22, .12, -.23]], hull('#5f829c'), .020); wing(b, s, [[.02, -.82, -1.00, .0], [.16, -.94, -1.10, .0], [.30, -1.10, -1.18, .0]], hull('#5f829c'), .016); b.bar([[.060 * s, -.025, 1.00], [.098 * s, -.02, .84], [.135 * s, .02, .74]], .007, bare('#2f4354'), 4, 6); } eyes(b, .135, .065, .71, .022, '#e9f0f2');
  },
  crab: (b: MeshBatch) => crab(b, '#e2603f', '#f07f55'), bluecrab: (b: MeshBatch) => crab(b, '#3f7fa8', '#5fa3c4'),
  hermitcrab(b: MeshBatch): void { b.at(0, .02, -.05, 0, () => { for (let i = 0; i < 5; i++) { const t = i / 5; b.ball(.066 * (1 - t * .78), .060 * (1 - t * .78), .052 * (1 - t * .6), .010 * i, .070 + .022 * i, -.018 - .026 * i, hull(i % 2 ? '#e9b98a' : '#f6dfb8'), 0, 7); } }); b.ball(.05, .038, .05, 0, .055, .06, hull('#e07048', PAINT.SPOTS), 0, 6); for (const s of [-1, 1]) { b.bar([[.018 * s, .08, .09], [.024 * s, .13, .10]], .0055, hull('#e07048'), 4); b.ball(.011, .011, .011, .024 * s, .135, .10, hull('#2a1a14'), 0, 4); b.withBone(s > 0 ? Part.WingL : Part.WingR, () => { b.bar([[.035 * s, .05, .09], [.065 * s, .05, .13]], .012, hull('#e07048'), 4); b.ball(.024, .020, .032, .068 * s, .05, .155, hull('#e07048'), 0, 5); }); for (const z of [.03, .07]) b.withBone((z > .05) === (s > 0) ? Part.LegA : Part.LegB, () => b.bar([[.03 * s, .05, z], [.09 * s, .06, z * 1.3], [.115 * s, .003, z * 1.5]], .008, hull('#e07048'), 4, 4)); } },
  seagull: (b: MeshBatch) => bird(b, { body: '#fbf7ec', back: '#a9b6c4', tip: '#3a3f4a', bill: '#f2a53a', leg: '#e88a4a', len: .46, fat: .085, span: .66, chord: .17, billLen: .075, legs: .11 }),
  sandpiper: (b: MeshBatch) => bird(b, { body: '#f6efe0', back: '#a88a64', tip: '#5c4a38', bill: '#3a3230', leg: '#5a5048', len: .19, fat: .040, span: .21, chord: .075, billLen: .060, head: '#c9ab82', legs: .075 }),
  seaeagle: (b: MeshBatch) => bird(b, { body: '#5f432c', back: '#74543a', tip: '#3d2b1f', bill: '#f4bd4a', leg: '#f4bd4a', len: .80, fat: .135, span: 1.10, chord: .34, billLen: .075, hook: true, head: '#fbf7ec', legs: .10 }),
  pelican: (b: MeshBatch) => bird(b, { body: '#fbf3e2', back: '#f3e6cf', tip: '#4a4340', bill: '#f0b04a', leg: '#e58a4a', len: .74, fat: .155, span: 1.05, chord: .30, billLen: .30, pouch: true, neck: .20, legs: .10 }),
};
export type AnimalName = keyof typeof ANIMALS;
/** Where each kind bends: the shoulder (across, up), the wrist (across), the hips (up); and the size of its shadow, across and along. */
const JOINTS: Record<AnimalName, [number, number, number, number, number, number]> = {
  clownfish: [.10, -.04, 9, 0, .12, .4], bluetang: [.07, -.05, 9, 0, .1, .4], butterflyfish: [.06, -.06, 9, 0, .1, .4], parrotfish: [.10, -.04, 9, 0, .12, .4], sardine: [.06, -.02, 9, 0, .08, .4], turtle: [.26, .08, 9, .08, .50, .52], ray: [0, 0, 9, 0, .7, .4], jellyfish: [0, 0, 9, 0, .2, .2], dolphin: [0, 0, 9, 0, .3, 1],
  crab: [.08, .07, 9, .07, .17, .12], bluecrab: [.08, .07, 9, .07, .17, .12], hermitcrab: [.035, .05, 9, .05, .13, .14], seagull: [.047, .233, .304, .13, .12, .24], sandpiper: [.022, .133, .097, .085, .06, .11], seaeagle: [.074, .296, .506, .14, .22, .42], pelican: [.085, .325, .483, .14, .24, .42],
};

/** One animal. Angles in radians, places in metres. */
export interface AnimalPose { kind: AnimalName; x: number; y: number; z: number; size: number; yaw: number; pitch: number; roll: number; /** runs on as it swims, flaps or walks */ phase: number; /** how far the wings, flippers or fins beat */ beat: number; /** wings: 0 spread, 1 folded */ fold: number; /** how far the body waves from side to side (or up and down, for a dolphin) */ wave: number; /** how far the legs swing */ stride: number; /** the height of the ground under it, for its shadow */ ground: number; /** how dark that shadow is */ shade: number; shown: boolean }
export type SeaLight = Record<'uKey' | 'uKeyCol' | 'uShadeCol' | 'uHaze' | 'uNight' | 'uInk' | 'uUnitPx' | 'uInkPx' | 'uSea', THREE.IUniform>;

const ROW = 5;
const RIG = /* glsl */ `attribute vec4 aMeta; attribute float aWho; uniform highp sampler2D uPose;
  vec2 rot(vec2 v,float a){ float s=sin(a),c=cos(a); return vec2(v.x*c-v.y*s,v.x*s+v.y*c); }
  bool move(inout vec3 p,inout vec3 n){ int r=int(aWho+.5), k=int(aMeta.x+.5); vec4 A=texelFetch(uPose,ivec2(0,r),0),B=texelFetch(uPose,ivec2(1,r),0),C=texelFetch(uPose,ivec2(2,r),0),D=texelFetch(uPose,ivec2(3,r),0),E=texelFetch(uPose,ivec2(4,r),0); if(A.w<=0.)return false;
    if(k==${Part.Shade}){ if(E.y<=.01)return false; vec2 q=rot(p.xz*A.w,-B.x); p=vec3(A.x+q.x,E.x+.014,A.z+q.y); n=vec3(0.,1.,0.); return true; }
    if(k>=${Part.WingL}&&k<=${Part.TipR}){ float s=(k==${Part.WingL}||k==${Part.TipL})?1.:-1., u=abs(p.x)-D.x, a=C.y*(sin(C.x)+.12)*(1.-C.z); bool tip=k>=${Part.TipL};
      if(tip){ float b=C.y*.85*sin(C.x-1.1)*(1.-C.z); vec2 q=rot(vec2(abs(p.x)-D.z,p.y-D.y),b); p.x=s*(D.z+q.x); p.y=D.y+q.y; n.xy=rot(n.xy,s*b); u=abs(p.x)-D.x; }
      if(C.z>0.){ p.z-=max(0.,u)*.62*C.z; p.y-=max(0.,u)*.22*C.z; p.x=s*(D.x+u*mix(1.,.10,C.z)+.012*C.z); u=abs(p.x)-D.x; }
      vec2 q=rot(vec2(u,p.y-D.y),a); p.x=s*(D.x+q.x); p.y=D.y+q.y; n.xy=rot(n.xy,s*a); if(E.z!=0.){ vec2 w=rot(vec2(p.x-s*D.x,p.z),s*E.z*sin(C.x)); p.x=s*D.x+w.x; p.z=w.y; } }
    else if(k==${Part.LegA}||k==${Part.LegB}){ float a=C.w*sin(C.x+(k==${Part.LegA}?0.:3.1416)); if(E.w<=0.&&D.w>.082)a+=1.42*(1.-C.z); /* a flying bird trails its legs */ if(E.w>0.){ p.x+=a*.10*step(p.y,.05); p.y+=max(0.,cos(C.x+(k==${Part.LegA}?0.:3.1416)))*.03*step(p.y,.05)*step(.01,C.w); } else { vec2 q=rot(vec2(p.y-D.w,p.z),a); p.y=D.w+q.x; p.z=q.y; } }
    else if(k==${Part.Jelly}){ float a=sin(C.x+min(0.,p.y)*6.); p.xz*=1.+.16*a; p.y*=1.-.10*a; p.xz+=vec2(sin(C.x*.5+p.y*7.),cos(C.x*.4+p.y*6.))*.05*max(0.,-p.y*2.); }
    else if(k==${Part.Fin}) p.y+=.34*C.y*sin(C.x-abs(p.x)*2.6)*p.x*p.x*2.;
    if(B.w!=0.){ float t=clamp(.42-p.z,0.,1.6), a=C.x-t*3.6, m=abs(B.w)*(.18+t*t), w=m*sin(a); if(B.w>0.)p.x+=w; else p.y+=w; float d=m*3.6*cos(a)-abs(B.w)*2.*t*sin(a); if(B.w>0.)n.z-=n.x*d; else n.z-=n.y*d; n=normalize(n); }
    float cy=cos(B.x),sy=sin(B.x),cx=cos(B.y),sx=sin(B.y),cz=cos(B.z),sz=sin(B.z); mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx)*mat3(cz,sz,0.,-sz,cz,0.,0.,0.,1.); p=R*p*A.w+A.xyz; n=R*n; return true; }`;
const VERT = /* glsl */ `attribute vec4 aCol; ${RIG} varying vec3 vN,vW,vO,vC; varying float vPaint; varying float vShade;
  void main(){ vec3 p=position,n=normal; vO=position; vC=aCol.rgb; vPaint=aMeta.y; vShade=0.; if(!move(p,n)){ gl_Position=vec4(2.,2.,2.,1.); return; } if(int(aMeta.x+.5)==${Part.Shade})vShade=texelFetch(uPose,ivec2(4,int(aWho+.5)),0).y; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`;
const HULL = /* glsl */ `${RIG} uniform float uUnitPx,uInkPx; varying vec3 vW;
  void main(){ vec3 p=position,n=normal; if(!move(p,n)){ gl_Position=vec4(2.,2.,2.,1.); return; } vec4 w=modelMatrix*vec4(p,1.); n=normalize(mat3(modelMatrix)*n); float d=projectionMatrix[3][3]>.5?1.:distance(cameraPosition,w.xyz), z=texelFetch(uPose,ivec2(0,int(aWho+.5)),0).w; w.xyz+=n*clamp(uUnitPx*d*uInkPx*.8,.0008,.012+.012*min(z,1.)); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
/** Under the surface everything takes on the colour of the water, the more the deeper it is. */
const SEA = /* glsl */ `uniform float uSea,uNight; uniform vec3 uHaze;
  vec3 sea(vec3 c){ float deep=uSea-vW.y, far=distance(cameraPosition,vW); vec3 v=(cameraPosition-vW)/far, w=mix(vec3(.27,.59,.70),vec3(.09,.13,.31),uNight); if(deep>0.) c=mix(c,w,clamp(.10+deep*.30/max(.24,v.y),0.,.94)); return mix(c,uHaze,smoothstep(20.,120.,far)*.75); }`;
const FRAG = /* glsl */ `varying vec3 vN,vW,vO,vC; varying float vPaint; varying float vShade; uniform vec3 uKey,uKeyCol,uShadeCol; ${SEA}
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  void main(){ if(vShade>0.){ float d=length(vO.xz/max(vC.xy,vec2(.01))); gl_FragColor=vec4(.10,.06,.10,vShade*(1.-smoothstep(.55,1.,d))); return; }
    vec3 N=normalize(vN), c=vC; int k=int(vPaint+.5); float z=vO.z,y=vO.y;
    if(k==${PAINT.CLOWN}){ float w=.012*sin(y*30.), a=min(min(abs(z-.24+w),abs(z+.02-w)-.012),abs(z+.25)+.012); c=mix(vec3(.12,.09,.10),c,smoothstep(.046,.050,a)); c=mix(vec3(.99,.97,.92),c,smoothstep(.030,.034,a)); }
    else if(k==${PAINT.TANG}){ float a=length((vec2(z+.02,y-.05))/vec2(.32,.17)), h=length((vec2(z-.02,y+.005))/vec2(.17,.085)); c=mix(vec3(.09,.10,.22),c,max(smoothstep(.97,1.,a),1.-smoothstep(.97,1.02,h))); c=mix(vec3(.97,.81,.23),c,smoothstep(-.27,-.26,z)); }
    else if(k==${PAINT.BUTTERFLY}){ c=mix(vec3(.99,.96,.86),c,smoothstep(-.02,.05,y-.35*z)); c=mix(vec3(.13,.10,.12),c,smoothstep(.024,.030,abs(z-.335-.05*y))); c=mix(c,vec3(.93,.55,.16),step(.80,fract((z+y)*13.))*step(z,.25)*.8); }
    else if(k==${PAINT.PARROT}){ vec2 q=vec2(z*16.,y*20.); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-.5; c=mix(c,vec3(.95,.50,.66),smoothstep(.36,.44,length(f))*.65); c=mix(c,vec3(.97,.80,.36),smoothstep(-.09,-.13,y)); c=mix(c,vec3(.20,.55,.80),smoothstep(.06,.10,y)*.6); }
    else if(k==${PAINT.SHELL}){ vec2 q=vO.xz*vec2(5.6,5.0); q.x+=.5*mod(floor(q.y),2.); vec2 f=abs(fract(q)-.5); float e=max(f.x,f.y); c=mix(c,vec3(.34,.42,.20),smoothstep(.40,.44,e)); c=mix(c,vec3(.72,.70,.36),(1.-smoothstep(.16,.20,e))*.55); }
    else if(k==${PAINT.BELLY}) c=mix(vec3(.96,.96,.92),c,smoothstep(-.02,.0,y+.02*sin(z*7.)));
    else if(k==${PAINT.JELLY}) c=mix(c,vec3(1.,.90,.95),smoothstep(.45,.95,abs(sin(atan(vO.x,vO.z)*5.)))*.5);
    else if(k==${PAINT.SPOTS}) c*=1.-.20*smoothstep(.60,.64,vn(vO.xz*24.+y*20.));
    vec3 L=mix(uShadeCol,uKeyCol,smoothstep(.01,.05,dot(N,uKey)))*(.92+.10*N.y); c*=min(L,vec3(1.16)); if(k==${PAINT.BELLY}) c+=.18*smoothstep(.93,.95,dot(N,normalize(uKey+normalize(cameraPosition-vW))))*uKeyCol;
    if(vW.y<uSea+.05&&uSea>-50.) c=mix(c,vec3(.98,.98,.94)*mix(1.,.6,uNight),(1.-smoothstep(.0,.022,abs(vW.y-uSea-.008)))*.8);
    gl_FragColor=vec4(sea(c)*(1.+(hash(floor(gl_FragCoord.xy))-.5)*.04),1.); }`;
const INK = /* glsl */ `varying vec3 vW; uniform vec3 uInk; ${SEA} void main(){ gl_FragColor=vec4(sea(uInk),1.); }`;

const built = new Map<AnimalName, MeshBatch>();
const model = (k: AnimalName): MeshBatch => { let b = built.get(k); if (!b) { b = new MeshBatch(() => [0, 0, 0, 0]); ANIMALS[k](b); built.set(k, b); } return b; };

/** Any mix of animals in two draw calls. Change the poses, then call `sync` once a frame. */
export class Menagerie {
  readonly group = new THREE.Group(); readonly poses: AnimalPose[]; private readonly data: Float32Array; private readonly tex: THREE.DataTexture; private readonly own: { dispose(): void }[] = [];
  constructor(kinds: AnimalName[], light: SeaLight, /** drawn after the water, so that they show through it */ order = 0) {
    this.poses = kinds.map((kind, i) => ({ kind, x: 0, y: 0, z: 0, size: 1, yaw: 0, pitch: 0, roll: 0, phase: i * 1.7, beat: 0, fold: 0, wave: 0, stride: 0, ground: 0, shade: 0, shown: true })); const n = kinds.length; this.data = new Float32Array(n * ROW * 4); this.tex = new THREE.DataTexture(this.data, ROW, n, THREE.RGBAFormat, THREE.FloatType); const uniforms = { ...light, uPose: { value: this.tex } }; this.own.push(this.tex);
    for (const [part, vertexShader, fragmentShader, side] of [['fill', VERT, FRAG, THREE.DoubleSide], ['hull', HULL, INK, THREE.BackSide]] as const) {
      const pos: number[] = [], nor: number[] = [], col: number[] = [], meta: number[] = [], who: number[] = [], idx: number[] = [];
      kinds.forEach((k, i) => {
        if (part === 'fill') { const J = JOINTS[k], a = who.length, m = 14; for (let j = 0; j <= m; j++) { const q = j / m * TAU, r = j ? 1 : 0; pos.push(Math.sin(q) * r * J[4], 0, Math.cos(q) * r * J[5]); nor.push(0, 1, 0); col.push(J[4], J[5], 0, 0); meta.push(Part.Shade, 0, 0, 0); who.push(i); if (j) idx.push(a, a + j, a + (j % m) + 1); } }
        const g = model(k)[part], a = who.length; for (const v of g.pos) pos.push(v); for (const v of g.nor) nor.push(v); for (const v of g.col) col.push(v); for (const v of g.meta) meta.push(v); for (let j = 0; j < g.count; j++) who.push(i); for (const v of g.idx) idx.push(a + v);
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor.map(v => Math.round(v * 127))), 3, true)); if (part === 'fill') g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(col.map(v => Math.round(Math.min(1, v) * 255))), 4, true)); g.setAttribute('aMeta', new THREE.BufferAttribute(new Uint8Array(meta), 4)); g.setAttribute('aWho', new THREE.BufferAttribute(new Uint16Array(who), 1)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
      const m = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side, transparent: true, depthWrite: true }), x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; this.own.push(g, m); this.group.add(x);
    } this.sync();
  }
  sync(): void {
    const d = this.data; this.poses.forEach((p, i) => { const J = JOINTS[p.kind], o = i * ROW * 4, turtle = p.kind === 'turtle', crawl = turtle && p.stride > 0, side = p.kind.endsWith('crab') ? 1 : 0; d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = p.shown ? p.size : 0; d[o + 4] = p.yaw; d[o + 5] = p.pitch; d[o + 6] = p.roll; d[o + 7] = p.wave; d[o + 8] = p.phase; d[o + 9] = p.beat; d[o + 10] = p.fold; d[o + 11] = p.stride; d[o + 12] = J[0]; d[o + 13] = J[1]; d[o + 14] = J[2]; d[o + 15] = J[3]; d[o + 16] = p.ground; d[o + 17] = p.shade; d[o + 18] = crawl ? .55 : 0; d[o + 19] = side; }); this.tex.needsUpdate = true;
  }
  dispose(): void { this.own.forEach(o => o.dispose()); this.group.removeFromParent(); }
}
