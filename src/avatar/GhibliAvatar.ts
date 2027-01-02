import * as THREE from 'three';
import { V, rgb, rad, clamp, mix, smooth, curve, wrapAngle } from './geo';
import type { Bucket } from './geo';
import { buildBody, PAL, HIP, PIVOT, LIFT, FLOOR, FEET, DRAG } from './body';
import type { Body, ToonDef } from './body';
import { buildCoconut, STRAW } from './coconut';
import { barIn, Grasp } from './grasp';
import { GRIP_R, SUPER, gripAt, gripAxis } from '../world/bikeFrame';
import type { BikeFrame } from '../world/bikeFrame';
import { mountPose } from '../world/mount';
import type { MountPose } from '../world/mount';
import { AVATAR_VERT, AVATAR_FRAG, EYE_VERT, EYE_FRAG, GROUND_VERT, GROUND_FRAG, shadowTarget } from './shaders';

/** World units per avatar unit: 1.75 world units from the soles to the top of his hair. */
export const SCALE = 1.75 / 25.2;
export const WALK_SPEED = 1.95, RUN_SPEED = 4.1;     // world units per second
/** How far in front of a seat his feet stay planted while he sits down. */
export const SEAT_REACH = 4.54 * SCALE;
/** Things on this layer are drawn into the shadow map that travels with him. */
export const SHADOW_LAYER = 2;
/** Take-off speed and gravity, world units: he clears about 0.7. */
const HOP = 3.95, GRAVITY = 11;

export interface AvatarView { camera: THREE.PerspectiveCamera; azimuth: number; elevation: number; width: number; height: number; dpr: number }
/** Astride the motorbike. k runs from standing beside it (0) to in the saddle (1); angles in radians, speed in world units per second. */
export interface Ride { /** the motorbike's own measurements */ bike?: BikeFrame; x: number; y: number; z: number; yaw: number; roll: number; steer: number; k: number; speed: number; /** nose down on a slope */ pitch?: number; /** getting on or off; leave it out and he simply rides */ mount?: MountPose; /** in a car instead: how high its seat is, where the steering wheel is seen from his hips (up and ahead), and how far it is turned */ car?: { /** how far he leans back, in radians: more under a low roof */ back: number; y: number; hy: number; hz: number; turn: number; /** false: he is a passenger */ wheel?: boolean; /** how far in front of his hips his feet are */ legs?: number; /** the steering wheel's radius, and how thick its rim is */ r?: number; thick?: number }; /** on the seat behind the rider's, 0 to 1: nothing to hold on to but his own knees */ pillion?: number }
export interface Seat { x: number; z: number; height: number; yaw: number; recline?: number; /** something to lie down on: which way his feet point then, and how far he shuffles over */ lie?: { yaw: number; dx: number; dz: number; /** how much higher he lies than he sat, or lower on sloping ground */ dy?: number }; /** something low without a back: he leans on his knees, 0 to 1 */ hunch?: number }
type SeatState = 'none' | 'approach' | 'turn' | 'lower' | 'seated' | 'rise';
interface Follower { k: number; a: number; v: number; b: number; w: number }
interface Uniforms { [k: string]: THREE.IUniform }

const quat = () => new THREE.Quaternion();
const XAX = V(1, 0, 0), YAX = V(0, 1, 0), ZAX = V(0, 0, 1);

/* Scratch objects: the animation loop borrows from these pools instead of allocating. */
const vPool = Array.from({ length: 96 }, () => V()), qPool = Array.from({ length: 48 }, quat), mPool = Array.from({ length: 12 }, () => new THREE.Matrix4());
let vi = 0, qi = 0, mi = 0;
const tv = (x = 0, y = 0, z = 0) => vPool[vi++ % vPool.length].set(x, y, z);
const tc = (v: THREE.Vector3) => vPool[vi++ % vPool.length].copy(v);
const tq = () => qPool[qi++ % qPool.length].identity();
const tcq = (q: THREE.Quaternion) => tq().copy(q);
const tm = () => mPool[mi++ % mPool.length];
const tmpE = new THREE.Euler();

/** Rotation whose y runs back up the bone and whose x is the hinge. */
function basis(hinge: THREE.Vector3, bone: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  const y = tc(bone).normalize().negate(), x = tc(hinge); x.addScaledVector(y, -x.dot(y)).normalize();
  return out.setFromRotationMatrix(tm().makeBasis(x, y, tv().crossVectors(x, y)));
}

interface Leg { H: THREE.Vector3; A: THREE.Vector3; B: THREE.Vector3; pole: THREE.Vector3; q1: THREE.Quaternion; q2: THREE.Quaternion; a: number; b: number; l1: number; l2: number; reach: number }

// seconds per two steps, and the share of it each foot is on the ground, by speed (avatar units per second)
const TC = curve([[0, 1.40], [4, 1.28], [12, 1.12], [20, .80], [28, .65], [45, .54], [62, .47]]), DUTY = curve([[0, .64], [12, .60], [20, .52], [28, .48], [45, .36], [62, .30]]);
const GAIT = {
  walk: { on: curve([[0, -19], [.14, -2], [.22, 0], [.55, 1], [.80, 14], [1, 42]]), th: curve([[0, -7], [.16, 3], [.36, 18], [.62, 28], [.84, 28], [1, 23]]), kn: curve([[0, 36], [.16, 55], [.32, 62], [.56, 42], [.80, 12], [1, 6]]), toe: curve([[0, -1], [1, -2]]) },
  run: { on: curve([[0, -7], [.15, 0], [.42, 3], [.7, 22], [1, 50]]), th: curve([[0, -18], [.16, -14], [.38, 10], [.60, 37], [.78, 48], [.90, 43], [1, 28]]), kn: curve([[0, 22], [.17, 60], [.40, 99], [.54, 101], [.76, 70], [.90, 33], [1, 19]]), toe: curve([[0, 10], [.4, 16], [1, 4]]) },
};
const HUB = V(0, -9.3, -.25);
/** Where a cat lies in his arms, seen from his chest: across him, its head to his left and a little higher. */
const /** seen through his own eyes it is held a little higher and further out */ HIGH = new THREE.Vector3(0, .3, .9), LAP = new THREE.Matrix4().makeTranslation(-.3, 2.6, 2.95).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.16, Math.PI / 2 - .12, 0, 'YXZ')));
/** The turn that brings a hand's fingers along `d` and its back towards `o`. */
const handOf = (d: THREE.Vector3, o: THREE.Vector3): THREE.Quaternion => { const y = tc(d).normalize(), z = tc(o).addScaledVector(y, -o.dot(y)).normalize(); return tq().setFromRotationMatrix(tm().makeBasis(tv().crossVectors(y, z), y, z)); };
/** How far the fingers on a steering wheel point inwards. */
const INWARD = rad(20);
/** In water deeper than this, in metres, his feet leave the ground. */
const AFLOAT = 1.30;
/** Front crawl, one hand, from the shoulder, in arm lengths: out to the side, up past his head, and in front of him (towards the bottom of the sea). It goes in ahead of him, pulls under his body to the hip, and comes back over the water. */
const CRAWL = { x: curve([[0, -.06], [.16, -.02], [.32, .10], [.46, -.04], [.60, .12], [.68, .34], [.78, .58], [.88, .42], [1, -.06]]), y: curve([[0, .93], [.16, .97], [.32, .60], [.46, .02], [.60, -.72], [.68, -.78], [.78, -.32], [.88, .36], [1, .93]]), z: curve([[0, .16], [.16, .20], [.32, .62], [.46, .74], [.60, .38], [.68, .04], [.78, -.20], [.88, -.20], [1, .16]]) };
const TAU = Math.PI * 2;
/** In the saddle. */
const RIDING = new Map<BikeFrame, MountPose>();
/** Firmly in the saddle of that bike. */
const riding = (F: BikeFrame): MountPose => { let m = RIDING.get(F); if (!m) RIDING.set(F, m = mountPose(1, { x: .7, z: 0, yaw: 0 }, F)); return m; };

/**
 * The Ghibli figure from reference/character.html, living in real world space.
 * Procedural geometry, two-bone leg IK with planted feet, trailing hair and cloth, blinking, gaze, laugh, sitting.
 */
export class GhibliAvatar {
  readonly root = new THREE.Group();
  readonly state = {
    v: 0, go: 0, run: 0, ph: .25, step: 0, turn: 0, turnT: 0, tv: 0,
    yaw: 0, pitch: 0, look: 0, gx: 0, gy: 0, body: 0, t: 0, idle: 0,
    nextBlink: 2, blinkT: -1, laugh: 0, pulse: 0, wide: 0, mouth: 1, angle: 0,
    sit: 0, sitT: 0,
    /** jumping: height, speed, how much of the pose is airborne, the bend before take-off and after landing */ y: 0, vy: 0, ground: 0, air: 0, bend: 0, bendT: 0, crouch: 0, again: 0, /** stooping to stroke the cat: seconds left, and how far down */ patT: 0, pat: 0, /** how far his arms are round what he carries */ hug: 0,
    /** in the sea: how deep it is here, afloat (0 to 1), stretched out, front crawl instead of breaststroke, and where in the stroke he is */ deep: 0, swim: 0, flat: 0, crawl: 0, sw: 0, /** how wet he is, and up to where */ wet: 0, wetTop: -99, /** caught: thrashing and going under */ lost: 0, /** lying down */ lieT: 0, lie: 0, /** seconds into a drink, or -1 */ sip: -1,
  };
  /** Keeps him out of walls and furniture; set by the scene. */
  resolve: ((p: THREE.Vector3) => void) | null = null;
  onStep: ((running: boolean) => void) | null = null;
  /** The height of whatever he would stand on at a spot, and how high he may rise there before his head meets a door frame. */
  ground: ((x: number, z: number, y: number) => number) | null = null; headroom: ((x: number, z: number) => number) | null = null;
  /** The lie of the land without anything on it; flat at 0 if there is none. */ terrain: ((x: number, z: number) => number) | null = null; /** how fast he gets along here, 1 on firm ground */ pace = 1;
  /** The height of the sea, or null where there is none. Set it and he swims when he is out of his depth. */ sea: number | null = null; /** a stroke, 0 to 1 hard */ onStroke: ((hard: number) => void) | null = null;
  onHop: ((landed: number) => void) | null = null;
  /** World units per avatar unit. */ readonly scale = SCALE;
  /** Distance walked so far, in world units. */
  walked = 0;

  private readonly man = new THREE.Group();
  private readonly chest = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly legs = new THREE.Group();
  private readonly G: Uniforms;
  private readonly eyeU: Uniforms;
  private readonly groundU: Uniforms;
  private readonly materials: THREE.Material[] = [];
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly mouthMesh: THREE.Mesh; private readonly shade: THREE.Mesh;
  private readonly jawU: Uniforms;
  private readonly setW: number[];
  private readonly legRest: Leg[];
  private shadowRT: THREE.WebGLRenderTarget | null = null; private shadowSize = 0; private shadowTick = 0;
  private readonly shadowCam = new THREE.OrthographicCamera(-13.5 * SCALE, 13.5 * SCALE, 13.5 * SCALE, -13.5 * SCALE, .1 * SCALE, 90 * SCALE);
  private readonly key = V(); private readonly cup: ReturnType<typeof buildCoconut>; private bar = { y: .98, z: .46 };
  private readonly shadowTwins: THREE.Object3D[] = [];
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private path: number[] = [];
  private pathRun = false;
  private onArrive: (() => void) | null = null;
  private stuck = 0;
  private inX = 0; private inZ = 0; private inRun = false;
  private seat: Seat | null = null;
  private seatState: SeatState = 'none';
  private seatWait = 0;
  private onSeated: (() => void) | null = null;
  private readonly grasp: Grasp; /** how far each hand is from what it reaches for */ private readonly short = [0, 0]; private ride: Ride | null = null; private readonly armRest: { S: THREE.Vector3; W: THREE.Vector3; a: number; b: number; l1: number; l2: number; reach: number; q1: THREE.Quaternion; q2: THREE.Quaternion }[];
  private pointer: { x: number; y: number } | null = null;
  private night = 0; private nightT = 0;
  private readonly lamp = new THREE.Vector3();

  private readonly hairY: Follower[] = [17, 14, 11.5].map(k => ({ k, a: 0, v: 0, b: 0, w: 0 }));
  private readonly hairX: Follower[] = [18, 15, 13].map(k => ({ k, a: 0, v: 0, b: 0, w: 0 }));
  private readonly legs3: Follower[] = [9.5, 14].map(k => ({ k, a: 0, v: 0, b: 0, w: 0 }));
  private readonly cloth3: Follower[] = [11, 13, 18].map(k => ({ k, a: 0, v: 0, b: 0, w: 0 }));
  private readonly hemF = [0, 0]; private readonly laceF = [0, 0];
  private readonly was = { shin: [0, 0], y: [0, 0], hy: NaN, hx: NaN, by: NaN, bob: 0, tw: 0 };
  private readonly pose = { lean: 0, twist: 0, roll: 0, nod: 0, bob: 0, level: 0, gaze: 0, /** the torso settles into the hips when he sits */ sink: 0, shift: V() };
  private readonly pelvis = new THREE.Matrix4(); private readonly pelvisInv = new THREE.Matrix4(); private readonly hipQ = quat();
  private readonly f3a = [0, 0, 0]; private readonly f3b = [0, 0, 0]; private readonly f3c = [0, 0, 0]; private readonly f3d = [0, 0, 0];
  private readonly f3e = [0, 0, 0]; private readonly f3f = [0, 0, 0]; private readonly f3g = [0, 0, 0]; private readonly f3h = [0, 0, 0]; private readonly f3i = [0, 0, 0];

  static async create(onProgress: (f: number) => void = () => {}): Promise<GhibliAvatar> {
    return new GhibliAvatar(await buildBody(onProgress));
  }

  private constructor(private readonly body: Body) {
    const u4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
    this.setW = new Array<number>(16).fill(1);
    this.G = {
      uTime: { value: 0 }, uSun: { value: V(.42, .22, -.88).normalize() }, uKey: { value: V(0, 1, 0) }, uShadow: { value: null }, uShMat: { value: new THREE.Matrix4() }, uShCfg: { value: V(1 / 1024, .0009, 0) },
      uHead: { value: new THREE.Matrix4() }, uChest: { value: new THREE.Matrix4() }, uHairA: { value: V() }, uHairB: { value: V() }, uHairP: { value: V() }, uSpin: { value: 0 }, uCloth: { value: V() }, uFlare: { value: 0 }, uBlow: { value: 0 }, uSeat: { value: 0 }, uSea: { value: -1e4 }, uDusk: { value: 0 }, uWet: { value: new THREE.Vector2(-99, 0) },
      uJ: { value: new Float32Array(48) }, uQ: { value: new Float32Array(64) }, uPants: { value: V() }, uHem: { value: new Float32Array(2) }, uLace: { value: new Float32Array(6) }, uWaistLow: { value: -14 }, uWind: { value: this.calm ? 0 : 1 },
      uPx: { value: 1 }, uInk: { value: rgb(PAL.ink) }, uUnit: { value: .1 }, uScale: { value: SCALE }, uKeyTint: { value: V(1, 1, 1) }, uSunTint: { value: V(1, 1, 1) },
      uC1: { value: rgb(PAL.blueV) }, uC2: { value: rgb(PAL.blueH) }, uC3: { value: rgb(PAL.blueX) }, uSkinCol: { value: rgb(PAL.skin) }, uSet: { value: this.setW }, uBrow: { value: 0 },
    };
    const G = this.G, { man, chest, head, legs } = this;
    chest.position.copy(HIP); head.rotation.order = 'YXZ'; head.position.copy(PIVOT).sub(HIP); head.position.y += LIFT;
    legs.matrixAutoUpdate = false; man.add(chest, legs); chest.add(head); this.root.add(man);
    man.rotation.order = 'YXZ'; man.position.y = -FLOOR; this.root.scale.setScalar(SCALE);

    /* ---- materials ---- */
    const mk = (uniforms: Uniforms, defines: Record<string, string>, side: THREE.Side, vert = AVATAR_VERT, frag = AVATAR_FRAG) => { const m = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, defines, side, transparent: !defines.DEPTH && !('DEPTH' in defines) }); this.materials.push(m); return m; };   // drawn after the sea, so that he shows through it
    const toon = (def: ToonDef | ToonDef[], defines: Record<string, string>, extra: Uniforms = {}) => {
      const list = Array.isArray(def) ? def : [def], d = list[0], shade = (m: ToonDef) => m.shade ? rgb(m.shade) : V(.62, .58, .62), multi: Uniforms = {}, defs: Record<string, string> = { FOLD: (d.fold ?? 0).toFixed(2), ...defines };
      if (Array.isArray(def)) {
        defs.MULTI = String(list.length);
        const par = u4(list.length), fx = u4(list.length);
        list.forEach((m, i) => { par[i].set(m.rim ?? .62, m.cast ?? 1, m.thick ?? .026, m.fold ?? 0); fx[i].set(m.plaid ? 1 : 0, m.rib ? 1 : 0, m.body ? 1 : 0, 0); });
        Object.assign(multi, { uBaseA: { value: list.map(m => rgb(m.base)) }, uLitA: { value: list.map(m => rgb(m.lit ?? m.base)) }, uShadeA: { value: list.map(shade) }, uParA: { value: par }, uFxA: { value: fx } });
      }
      const u: Uniforms = { ...G, uBase: { value: rgb(d.base) }, uLit: { value: rgb(d.lit ?? d.base) }, uShade: { value: shade(d) }, uRim: { value: d.rim ?? .62 }, uCast: { value: d.cast ?? 1 }, uThick: { value: d.thick ?? .026 }, uProxyC: { value: V() }, uProxyR: { value: V(1, 1, 1) }, ...multi, ...extra };
      return { fill: mk(u, defs, THREE.DoubleSide), line: mk(u, { ...defs, OUTLINE: '' }, THREE.BackSide), shadow: mk(u, { ...defs, DEPTH: '' }, THREE.DoubleSide, AVATAR_VERT, 'void main(){ gl_FragColor=vec4(1.); }') };
    };
    const ink = (defines: Record<string, string>) => mk({ ...G, uThick: { value: 0 }, uProxyC: { value: V() }, uProxyR: { value: V(1, 1, 1) } }, { OUTLINE: '', FOLD: '0.', INKCOL: '', ...defines }, THREE.DoubleSide);
    const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, layer = 0) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = -.6; o.layers.set(layer); parent.add(o); this.geometries.add(geo); if (layer === SHADOW_LAYER) this.shadowTwins.push(o); return o; };
    const whole = (parent: THREE.Object3D, geo: THREE.BufferGeometry | Bucket, m: ReturnType<typeof toon>, cast = true) => {
      const b = 'fill' in geo ? geo : { fill: geo, line: geo, shadow: geo };
      mesh(parent, b.fill, m.fill); mesh(parent, b.line, m.line); if (cast) mesh(parent, b.shadow, m.shadow, SHADOW_LAYER);
    };

    whole(head, body.skull, toon({ base: PAL.skin, lit: PAL.skinLit, shade: PAL.skinTint, rim: .60 }, { FACE: '' }));
    whole(head, body.ears, toon(body.earMats, { EAR: '' }), false);
    whole(head, body.hair, toon({ base: PAL.hair, lit: PAL.hairLit, shade: '#120c07', rim: .66, thick: .024 }, { HAIR: '' }, { uProxyC: { value: body.hairC }, uProxyR: { value: body.hairR } }));
    whole(chest, body.neck, toon({ base: PAL.skin, lit: PAL.skinLit, shade: PAL.skinTint, rim: .62 }, { NECK: `${HIP.x.toFixed(2)},${HIP.y.toFixed(2)},${HIP.z.toFixed(2)}` }), false); this.neck = chest.children.filter(o => (o as THREE.Mesh).geometry === body.neck && !this.shadowTwins.includes(o));
    whole(chest, body.chest, toon(body.bodyMats, { CLOTH: '', LIMB: '', CREASE: '' }));
    mesh(chest, body.chestInk, ink({ CLOTH: '', LIMB: '', ONSKIN: '.03' }));
    whole(legs, body.pants, toon({ base: PAL.pants, lit: PAL.pantsLit, shade: PAL.pantsShade, rim: .74, fold: .10 }, { LEG: '', PANTS: '', LIMB: '', CREASE: '' }));
    mesh(legs, body.pantsInk, ink({ LEG: '', PANTS: '', LIMB: '', ONSKIN: '.03' }));
    whole(legs, body.shoes, toon(body.shoeMats, { LIMB: '' }));
    whole(legs, body.laces, toon({ base: '#f3ebdd', lit: PAL.shoeLit, shade: PAL.shoeShade, rim: .8, thick: .013 }, { LACE: '', LIMB: '' }), false);
    mesh(legs, body.shoeInk, ink({ LIMB: '', ONSKIN: '.02' }));
    const paint = ink({ PAINT: '' }); mesh(head, body.headPaint, paint);
    this.mouthMesh = mesh(head, body.mouthAt(1), paint);
    this.jawU = { ...G, uThick: { value: 0 }, uProxyC: { value: V() }, uProxyR: { value: V(1, 1, 1) } };
    mesh(head, body.jaw, mk(this.jawU, { OUTLINE: '', FOLD: '0.', JAW: '', ONSKIN: '.045' }, THREE.DoubleSide));
    const eyeU = this.eyeU = { uGaze: { value: new THREE.Vector2() }, uBlink: { value: 0 }, uHappy: { value: 0 }, uWide: { value: 0 }, uPx: G.uPx, uScale: G.uScale, uKeyTint: G.uKeyTint, cInk: { value: rgb(PAL.ink) }, cW: { value: rgb(PAL.sclera) }, cWs: { value: rgb(PAL.scleraShade) }, cI: { value: rgb(PAL.iris) }, cG: { value: rgb(PAL.glint) }, cT: { value: rgb('#8f4f22') } };
    const eyeM = new THREE.ShaderMaterial({ uniforms: eyeU, vertexShader: EYE_VERT, fragmentShader: EYE_FRAG, transparent: true, depthWrite: false }); this.materials.push(eyeM);
    mesh(head, body.eyes, eyeM).renderOrder = 4;

    this.groundU = { uFoot: { value: u4(2) }, uBody: { value: new THREE.Vector4(0, 0, 5.2, 0) }, uDark: { value: 1 }, uShadow: G.uShadow, uShMat: G.uShMat, uShCfg: G.uShCfg };
    const gm = new THREE.ShaderMaterial({ uniforms: this.groundU, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, transparent: true, depthWrite: false }); this.materials.push(gm);
    const ground = mesh(this.root, new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2).translate(0, .32, 0), gm); ground.renderOrder = 2; this.shade = ground;

    this.cup = buildCoconut({ uKey: G.uKey, uKeyTint: G.uKeyTint, uUnit: G.uUnit, uScale: G.uScale, uInk: G.uInk }); this.cup.group.scale.setScalar(1 / SCALE); man.add(this.cup.group);
    /* ---- joints ---- */
    this.grasp = new Grasp([body.chest.fill, body.chestInk], body.PALM);
    const J = body.JOINT, plane = (d: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3) => { const pole = u.clone().addScaledVector(d, -u.dot(d) / d.lengthSq()).normalize(), hinge = pole.clone().cross(d).normalize().negate(); return { pole, q1: basis(hinge, u, quat()).invert(), q2: basis(hinge, v, quat()).invert() }; };
    this.legRest = [2, 3].map(i => { const [H, K, A, B] = [0, 1, 2, 3].map(k => J[i * 4 + k]), u = K.clone().sub(H), v = A.clone().sub(K); return { H, A, B, a: u.length(), b: v.length(), reach: (u.length() + v.length()) * .9995, l1: u.lengthSq(), l2: v.lengthSq(), ...plane(u.clone().add(v), u, v) }; });
    this.armRest = [0, 1].map(i => { const [S, E, W] = [0, 1, 2].map(k => J[i * 4 + k]), u = E.clone().sub(S), v = W.clone().sub(E); return { S: S.clone().sub(HIP), W: W.clone().sub(HIP), a: u.length(), b: v.length(), reach: (u.length() + v.length()) * .998, l1: u.lengthSq(), l2: v.lengthSq(), q1: basis(XAX, u, quat()).invert(), q2: basis(XAX, v, quat()).invert() }; });
    J.forEach((j, i) => (i < 8 ? j.clone().sub(HIP) : j).toArray(G.uJ.value as Float32Array as unknown as number[], i * 3));
    for (let i = 0; i < 16; i++) (G.uQ.value as Float32Array)[i * 4 + 3] = 1;
    this.shadowCam.layers.set(SHADOW_LAYER);
    this.setKeyLight(V(-.3, .7, .65), 0);
  }

  /* ================= public API ================= */

  /** Direction towards the key light (shared with the house), and the camera's azimuth, which places the rim light behind him. */
  setKeyLight(dir: THREE.Vector3, azimuth: number): void {
    this.key.copy(dir).normalize(); (this.G.uKey.value as THREE.Vector3).copy(this.key);
    (this.G.uSun.value as THREE.Vector3).set(.42, .22, -.88).normalize().applyAxisAngle(YAX, azimuth);
  }

  /** 0 switches the self-shadow pass off (contact shade only); otherwise the map's edge in pixels. */
  setShadowSize(size: 0 | 512 | 1024): void {
    if (this.shadowRT && this.shadowSize === size) return; this.shadowRT?.depthTexture?.dispose(); this.shadowRT?.dispose();
    this.shadowSize = size; this.shadowRT = shadowTarget(size); this.shadowTick = 0;
    this.G.uShadow.value = this.shadowRT.depthTexture; (this.G.uShCfg.value as THREE.Vector3).set(1 / (size || 1), .0012, size ? 1 : 0);
  }

  get position(): THREE.Vector3 { return this.root.position; }
  get facing(): number { return this.state.turn; }
  get seated(): boolean { return this.seatState === 'seated'; }
  get busySitting(): boolean { return this.seatState !== 'none'; }
  get airborne(): boolean { return this.state.y > this.state.ground + .02 || this.state.vy > 0 || this.state.crouch > 0; }
  get riding(): boolean { return this.ride !== null; }
  get swimming(): boolean { return this.state.swim > .5; }
  get drinking(): boolean { return this.state.sip >= 0; }
  get walking(): boolean { return this.path.length > 0; }
  /** The rest of the path he is following: [x0,z0, x1,z1, ...]. */
  get route(): readonly number[] { return this.path; }

  place(x: number, z: number, yaw = this.state.turn): void {
    this.cancelPath(); this.seat = null; this.seatState = 'none'; this.state.sit = this.state.sitT = this.state.lie = this.state.lieT = this.state.swim = this.state.flat = this.state.crawl = this.state.lost = 0; this.state.sip = -1;
    if (this.ride) this.setRide(null); this.root.position.set(x, 0, z); this.grounded(); this.root.position.y = this.state.y; this.state.turn = this.state.turnT = yaw; this.state.v = 0; this.was.hy = this.was.hx = this.was.by = NaN;
  }

  /** Walk (or run) straight to a spot. */
  moveTo(x: number, z: number, running = false, onArrive?: () => void): void { this.followPath([x, z], running, onArrive); }

  /** Walk along [x0,z0, x1,z1, ...]. */
  followPath(points: number[], running = false, onArrive?: () => void): void {
    if (this.busySitting && this.seatState !== 'rise') this.standUp();
    this.path = points.slice(); this.pathRun = running; this.onArrive = onArrive ?? null; this.stuck = 0;
  }
  cancelPath(): void { this.path.length = 0; this.onArrive = null; }

  /** Direct control: a direction in world space (length up to 1). Any input cancels a path and gets him out of a seat. */
  setMoveInput(vx: number, vz: number, running: boolean): void {
    this.inX = vx; this.inZ = vz; this.inRun = running;
    if (vx || vz) { if (this.path.length) this.cancelPath(); if (this.busySitting && this.seatState !== 'rise') this.standUp(); }
  }

  sit(seat: Seat, onSeated?: () => void): void {
    this.cancelPath(); this.seat = seat; this.onSeated = onSeated ?? null; this.seatState = 'approach'; this.seatWait = 0;
    this.path = [seat.x + Math.sin(seat.yaw) * SEAT_REACH, seat.z + Math.cos(seat.yaw) * SEAT_REACH]; this.pathRun = false;
  }
  standUp(): void {
    this.state.sip = -1; if (this.seatState === 'seated' || this.seatState === 'lower') this.seatState = 'rise';
    else if (this.seatState === 'approach' || this.seatState === 'turn') { this.seatState = 'none'; this.seat = null; this.path.length = 0; }
    this.onSeated = null;
  }

  /** Up he goes. Pressed a moment too early, it is remembered until he lands. */
  /** Tells whether this starts a new jump. */
  jump(): boolean { const S = this.state; if (this.busySitting || this.ride || S.deep > .85 || S.sip >= 0) return false; if (this.airborne) { S.again = .14; return false; } const fresh = !S.crouch; S.crouch = .055; return fresh; }
  private grounded(): void { const S = this.state, p = this.root.position; S.vy = S.air = S.bend = S.bendT = S.crouch = S.again = 0; S.y = S.ground = this.terrain?.(p.x, p.z) ?? 0; }
  /** His shadow lies on the floor, `y` above his feet, tipped with the slope. */
  private lay(y: number): void { const p = this.root.position, f = this.terrain, d = .3, r = this.shade.rotation; this.shade.position.y = y / SCALE; if (!f) return; r.set(Math.atan((f(p.x, p.z + d) - f(p.x, p.z - d)) / (2 * d)) * -1, 0, Math.atan((f(p.x + d, p.z) - f(p.x - d, p.z)) / (2 * d))); }
  /** Put him on the motorbike, or take him off with null. While he rides, the bike decides where he is. */
  setRide(r: Ride | null): void { if (r && !this.ride) { this.cancelPath(); this.grounded(); this.resizeShadow(19.5); } else if (!r && this.ride) { this.grounded(); this.root.position.y = this.state.y; this.resizeShadow(13.5); } this.ride = r; }
  /** Seen through his own eyes: his head is left out of the picture, but keeps its shadow. */
  set faceless(on: boolean) { if (this.blind === on) return; this.blind = on; this.head.traverse(o => { if (o !== this.head && !this.shadowTwins.includes(o)) o.visible = !on; }); for (const o of this.neck) o.visible = !on; }
  private blind = false; private neck: THREE.Object3D[] = [];
  /** Where his eyes are, in the world. */
  eyes(out: THREE.Vector3): THREE.Vector3 { return out.set(0, 1.75, .9).applyMatrix4(this.head.matrixWorld); }
  private resizeShadow(half: number): void { const c = this.shadowCam; c.left = c.bottom = -half * SCALE; c.right = c.top = half * SCALE; c.updateProjectionMatrix(); }

  /** Takes a coconut from a counter in front of him, drinks and puts it back. `y`: the counter above his feet, `z`: how far away it is, in metres. */
  drink(y = .98, z = .46): number { const S = this.state; if (this.ride || S.swim > .1 || S.sip >= 0) return 0; this.cancelPath(); this.bar.y = y; this.bar.z = z; S.sip = 0; return 4.6; }
  /** A shark is after him: he panics. Then `held` says where he hangs in its jaws, his hips at that point. False: he is his old self again, and dry. */
  held: { x: number; y: number; z: number; q: THREE.Quaternion } | null = null;
  drown(on: boolean): void { const S = this.state; this.held = null; if (on) { if (!S.lost) S.lost = .001; } else { S.lost = S.wet = 0; S.wetTop = -99; } }
  /** Something soft lies in his arms. `arms` says where, in the world. */
  carrying = false; readonly arms = new THREE.Matrix4();
  laugh(): void { if (!this.state.laugh) this.state.laugh = .001; }
  interactPulse(): void { this.state.pulse = .001; }
  /** Turn towards a point. */
  face(x: number, z: number): void { const S = this.state; S.turnT = S.turn + wrapAngle(Math.atan2(x - this.position.x, z - this.position.z) - S.turn); }
  /** Bend down and stroke something in front of him. */
  stroke(seconds = 2.6): void { if (!this.busySitting && !this.ride) this.state.patT = seconds; }
  setLightingMode(mode: 'day' | 'night', instant = false): void { this.nightT = mode === 'night' ? 1 : 0; if (instant) this.night = this.nightT; }
  /** Warm or coloured lamplight falling on him right now (linear add to the night tint). */
  setLamp(r: number, g: number, b: number): void { this.lamp.set(r, g, b); }
  /** Where the visitor's pointer is, in canvas pixels; null when unknown. */
  setPointer(p: { x: number; y: number } | null): void { this.pointer = p; }

  /* ================= per-frame ================= */

  update(dt: number, view: AvatarView): void {
    vi = qi = mi = 0;
    const S = this.state, G = this.G, { man, chest, head, legs, calm, pose, was } = this, ease = (k: number) => 1 - Math.exp(-k * dt);
    S.t += dt; const t = S.t;
    const R = this.ride, rk = R ? R.k : 0; if (R) this.carried(dt, R); else { this.travel(dt); this.seating(dt); this.rise(dt); } this.soak(dt); if (S.sip >= 0 && ((S.sip += dt) > 4.6 || S.v > 4)) S.sip = -1;

    // where is the visitor's pointer, seen from his eyes?
    let yaw = 0, pitch = 0, dist = 9; const reach = Math.max(300, Math.min(view.width, view.height) * .75);
    const eye = head.getWorldPosition(tv()); eye.y += 1.5 * SCALE; const camDist = Math.max(.5, eye.distanceTo(view.camera.position)); eye.project(view.camera);
    if (this.pointer) { const hx = (eye.x * .5 + .5) * view.width, hy = (.5 - eye.y * .5) * view.height, dx = this.pointer.x - hx, dy = this.pointer.y - hy; yaw = Math.atan2(dx, reach); pitch = Math.atan2(dy, reach); dist = Math.hypot(dx, dy) / view.height * 2 * camDist * Math.tan(rad(view.camera.fov / 2)) / SCALE; }
    else if (!calm) { yaw = Math.sin(t * .37) * .30 + Math.sin(t * .83) * .10; pitch = Math.sin(t * .51) * .08; }
    if (R) { yaw = yaw * (1 - .7 * rk) + R.steer * .9 * rk; pitch *= 1 - rk * .8; }
    pitch -= view.elevation * .42 * (1 - rk * .7);                                                        // the dollhouse camera looks down on him, so he looks up a little

    // turning on the spot or into the direction of travel
    { const n = Math.max(1, Math.ceil(dt / .004)), h = dt / n, w = S.v > 1 || this.path.length ? 13 : 8, f = 1 / ((1 + w * h) * (1 + w * h)); for (let i = 0; i < n; i++) { S.tv = (S.tv + w * w * h * (S.turnT - S.turn)) * f; S.turn += S.tv * h; } }
    const wrap = wrapAngle(S.turn - view.azimuth), away = (1 - smooth(1.3, 2.7, Math.abs(wrap))) * (1 - S.go * .75);
    const want = clamp(wrapAngle(yaw - wrap), -1.25, 1.25) * away, rest = 1 - .65 * S.lie, hyT = clamp(want * .78, -.72, .72) * rest, hpT = clamp(pitch * .62, -.34, .45) * away * rest;
    S.body += (clamp(want * .16, -.17, .17) - S.body) * ease(3.2);
    S.yaw += (hyT - S.body - S.yaw) * ease(6.5); S.pitch += (hpT - S.pitch) * ease(6.5);
    const lead = want - (S.yaw + S.body), leadP = pitch * away - S.pitch;                // the eyes arrive first, then settle as the head catches up
    S.gx += (clamp(lead * .24, -.135, .135) - S.gx) * ease(20); S.gy += (clamp(-leadP * .20, -.07, .075) - S.gy) * ease(20);

    if (t > S.nextBlink) { S.blinkT = 0; S.nextBlink = t + (Math.random() < .18 ? .28 : 2 + Math.random() * 3.6); }
    let bl = 0; if (S.blinkT >= 0) { S.blinkT += dt; bl = S.blinkT < .07 ? S.blinkT / .07 : S.blinkT < .10 ? 1 : 1 - (S.blinkT - .10) / .13; if (S.blinkT > .23) S.blinkT = -1; }
    const la = S.laugh > 0 ? smooth(0, .18, S.laugh) * smooth(0, .25, 1.9 - S.laugh) : 0; if (S.laugh > 0) { S.laugh += dt; if (S.laugh > 1.9) S.laugh = 0; }
    if (S.pulse > 0) { S.pulse += dt / .62; if (S.pulse >= 1) S.pulse = 0; } const pulse = S.pulse > 0 ? Math.sin(Math.PI * S.pulse) : 0;
    const E = this.eyeU; E.uBlink.value = Math.max(clamp(bl, 0, 1), la); E.uHappy.value = la > .02 ? 1 : 0;
    S.wide += ((dist < 1.8 ? 1 : 0) - S.wide) * ease(8); E.uWide.value = S.wide; (E.uGaze.value as THREE.Vector2).set(S.gx, S.gy);
    const br = calm ? 0 : Math.sin(t * 1.5); G.uBrow.value = clamp(-S.pitch * .16, -.03, .07) + S.wide * .05 + la * .05;

    // pose
    man.rotation.y = -.06 * (1 - S.go) * (1 - Math.max(S.sit, rk)) + S.turn; man.rotation.z = R ? R.roll : 0; man.rotation.x = R?.pitch ?? 0; man.position.set(0, -FLOOR, 0); pose.sink = 0; if (R) { man.position.applyEuler(man.rotation); } this.stride(dt, pulse); const lean = pose.lean;
    if (S.swim > 0) { const f = S.flat; if (this.held) { man.quaternion.copy(this.held.q); man.position.copy(HUB).applyQuaternion(man.quaternion).negate(); } else { man.rotation.x = mix(1.45, 1.50, S.crawl) * f; man.position.copy(HUB).applyEuler(man.rotation).negate(); man.position.y += HUB.y - FLOOR + S.swim * (6.2 * f + (calm ? 0 : .35 * Math.sin(S.t * 1.7) * (1 - f) + .22 * f * Math.sin(S.sw * TAU * 2))); man.position.z += HUB.z; } }
    chest.rotation.set(S.pitch * .03 + lean, S.body + pose.twist, -.026 + pose.roll + (calm ? 0 : Math.sin(t * .6) * .004)); chest.position.copy(HIP).add(pose.shift); chest.position.y -= pose.sink; chest.scale.set(1 + br * .0015, 1 + br * .0022, 1 + br * .006);
    head.rotation.set(S.pitch - lean * .82 + pose.nod - la * .10 + (la ? Math.sin(t * 22) * .012 * la : 0) + br * .006 + pulse * .13, S.yaw + .06 * away - pose.twist * .9 + pose.gaze, .080 - S.yaw * .10 - pose.roll * .8 + pose.level + Math.sin(t * .45) * .012 * (calm ? 0 : 1));
    const A = S.angle = wrapAngle(man.rotation.y + S.body + head.rotation.y - view.azimuth) / rad(1);
    G.uUnit.value = 2 * camDist * Math.tan(rad(view.camera.fov / 2)) / (view.height * view.dpr) / SCALE; G.uPx.value = Math.max(1, view.dpr);
    const far = smooth(.05, .13, G.uUnit.value);
    this.jawU.uThick.value = .013 * Math.max(smooth(.13, .27, -S.pitch), smooth(14, 46, Math.abs(A))) * (1 + far);
    for (let i = 1; i < this.body.views.length; i++) this.setW[i] = this.body.views[i](A);
    this.setMouth(1 + S.wide * .12 + la * (.75 + .12 * Math.sin(t * 22)));

    chest.updateMatrix(); head.updateMatrix(); if (R) this.reachOut(R); else if (S.sip >= 0) this.holdCup(); else if (S.sit > 0) this.loll(); else if (S.swim > .02 && S.flat > 0 && !S.lost) this.crawlArms(); S.hug += ((this.carrying ? 1 : 0) - S.hug) * ease(this.carrying ? 9 : 7); if (S.hug < .004 && !this.carrying) S.hug = 0; if (S.hug > 0 && !R) this.cradle(S.hug); this.grasp.settle(); if (S.sip < 0) this.cup.group.visible = false; G.uSeat.value = R ? R.mount ? smooth(.44, .62, R.k) : 1 : S.sit * (1 - S.lie);
    (G.uChest.value as THREE.Matrix4).copy(legs.matrix).invert().multiply(chest.matrix).multiply(tm().makeTranslation(-HIP.x, -HIP.y, -HIP.z)); G.uWaistLow.value = mix(-14, -10.6, Math.max(S.go, S.sit, S.air, rk));
    (G.uHead.value as THREE.Matrix4).makeTranslation(PIVOT.x, PIVOT.y + LIFT, PIVOT.z).multiply(tm().makeRotationFromEuler(head.rotation)).multiply(tm().makeTranslation(-PIVOT.x, -PIVOT.y, -PIVOT.z));
    G.uTime.value = t;

    // hair and clothes trail behind in proportion to how fast he turns, then ease back into place
    const hy1 = man.rotation.y + chest.rotation.y + head.rotation.y, hx1 = chest.rotation.x + head.rotation.x, by1 = man.rotation.y, look1 = S.look;
    S.look += (clamp(yaw, -1.25, 1.25) - S.look) * ease(5.5);
    const moved = (now: number, before: number) => Number.isNaN(before) ? 0 : clamp(wrapAngle(now - before), -14 * dt, 14 * dt);
    const lift = pose.bob + (S.y - S.ground) / SCALE * .30, fall = dt > 0 ? clamp((lift - was.bob) * .16, -5 * dt, 5 * dt) : 0, tw = pose.twist - was.tw; was.bob = lift; was.tw = pose.twist;
    const dy = moved(hy1, was.hy), dx = moved(hx1, was.hx) + fall, db = moved(by1, was.by) + (S.look - look1) * .72 * away + tw * .8; was.hy = hy1; was.hx = hx1; was.by = by1;
    if (dt > 0) { for (const q of this.hairY) trail(q, dy, dt); for (const q of this.hairX) trail(q, dx, dt); for (const q of this.cloth3) trail(q, db, dt); for (const q of this.legs3) trail(q, db, dt); }
    const lim = (x: number, m: number) => m * Math.tanh(x / m) * (calm ? .6 : 1), { hairY: hY, hairX: hX, cloth3: C3, legs3: L3 } = this;
    (G.uHairA.value as THREE.Vector3).set(lim(hY[0].a * .9, .34), lim(hY[1].a * .9, .34), lim(hY[2].a * .9, .34));
    (G.uHairB.value as THREE.Vector3).set(lim(hY[0].b * .8, .46), lim(hY[1].b * .8, .46), lim(hY[2].b * .8, .46));
    (G.uHairP.value as THREE.Vector3).set(lim(hX[0].b * .8, .24), lim(hX[1].b * .8, .24), lim(hX[2].b * .8, .24));
    (G.uCloth.value as THREE.Vector3).set(lim(C3[0].a * .55, .15), lim(C3[1].a * .6, .14), lim(C3[2].b * .42, .10));
    const air = R ? Math.min(1, R.speed / 7.5) * rk : S.v / 60 * S.go; G.uBlow.value += (air * air * 1.05 + .10 * air - G.uBlow.value) * ease(5); (G.uHairP.value as THREE.Vector3).addScalar(.16 * air * air + .03 * air * Math.sin(t * 17));
    const pants = G.uPants.value as THREE.Vector3; pants.set(lim(L3[0].b * .75, .17), lim(L3[1].b * .95, .24), pants.z + (Math.min(.12, Math.abs(db) / Math.max(dt, .001) * .030) * (calm ? .6 : 1) - pants.z) * ease(8));
    const hem = G.uHem.value as Float32Array, lace = G.uLace.value as Float32Array;
    for (let i = 0; i < 2; i++) {
      hem[i] = this.hemF[i]; const s = i ? 1 : -1, a = FEET.turn * s, w = pants.y * 1.25, ddx = w, ddz = -FEET.x * s * w, lx = ddx * Math.cos(a) - ddz * Math.sin(a), lz = ddx * Math.sin(a) + ddz * Math.cos(a) + this.hemF[i] * .7;
      lace[i * 3] = DRAG.x * Math.tanh(lx / DRAG.x); lace[i * 3 + 1] = Math.max(0, this.laceF[i]) * .55; lace[i * 3 + 2] = lz > 0 ? DRAG.z * Math.tanh(lz / DRAG.z) : .07 * Math.tanh(lz / .07);
    }
    G.uSpin.value += (Math.min(.10, Math.abs(dy) / Math.max(dt, .001) * .013) * (calm ? .6 : 1) - G.uSpin.value) * ease(9);
    G.uFlare.value += (Math.min(.15, Math.abs(db) / Math.max(dt, .001) * .020) * (calm ? .6 : 1) - G.uFlare.value) * ease(7);

    // light: day keeps the drawing's own colours; night cools them and lets lamplight back in
    this.night += (this.nightT - this.night) * ease(3.2); const n = this.night, L = this.lamp;
    (G.uKeyTint.value as THREE.Vector3).set(mix(1.24, .62 + L.x * .66, n), mix(1.18, .64 + L.y * .62, n), mix(1.10, .88 + L.z * .42, n));
    (G.uSunTint.value as THREE.Vector3).set(mix(1.12, .54 + L.x * .66, n), mix(1.08, .60 + L.y * .54, n), mix(1.02, 1.02 + L.z * .10, n));
    this.groundU.uDark.value = mix(1, .82, n); G.uDusk.value = n; G.uSea.value = this.sea ?? -1e4; (G.uWet.value as THREE.Vector2).set(S.wetTop, S.wet); this.shade.visible = S.swim < .4 && !R?.car;
    this.root.updateMatrixWorld(); if (this.carrying) { this.arms.multiplyMatrices(chest.matrixWorld, this.blind ? tm().makeTranslation(HIGH.x, HIGH.y, HIGH.z).multiply(LAP) : LAP); }
  }

  /** Draws him into his own shadow map, every other frame: the map travels with him, so only the pose is ever a frame old. Call before the main pass. */
  renderShadow(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    if (!this.shadowRT) this.setShadowSize(0); const first = !this.shadowTick; if (!this.shadowSize && !first) return;
    const c = this.shadowCam, at = tv(this.root.position.x, 12.4 * SCALE + this.root.position.y, this.root.position.z);
    c.position.copy(at).addScaledVector(this.key, 32 * SCALE); c.lookAt(at); c.updateMatrixWorld();
    (this.G.uShMat.value as THREE.Matrix4).multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (this.shadowTick++ & 1) return;
    renderer.setRenderTarget(this.shadowRT); renderer.clear(); if (this.shadowSize) renderer.render(scene, c); renderer.setRenderTarget(null);
  }

  dispose(): void {
    this.geometries.forEach(g => g.dispose()); this.body.mouthFrames.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); this.cup.dispose();
    this.shadowRT?.depthTexture?.dispose(); this.shadowRT?.dispose(); this.root.removeFromParent();
  }

  /* ================= internals ================= */

  private setMouth(o: number): void {
    const key = Math.round(o * 20) / 20; if (key === this.state.mouth) return;
    this.state.mouth = key; this.body.sculpt(key); this.mouthMesh.geometry = this.body.mouthAt(key);
  }

  /** Gravity, landing and the springiness in his knees. */
  private rise(dt: number): void {
    if (this.held) { const h = this.held, q = this.state; this.root.position.set(h.x, h.y, h.z); q.y = h.y; q.vy = 0; q.swim = 1; q.flat *= Math.exp(-8 * dt); q.lost += dt; return; }
    const S = this.state, p = this.root.position, e = (k: number) => 1 - Math.exp(-k * dt); S.ground = this.busySitting ? this.terrain?.(p.x, p.z) ?? 0 : this.ground?.(p.x, p.z, S.y) ?? 0;
    S.deep = this.sea === null || this.busySitting ? 0 : this.sea - S.ground; if (S.deep > AFLOAT) S.ground = this.sea! - AFLOAT; const afloat = S.deep > (S.swim > .5 ? 1.02 : 1.16) && S.y < S.ground + .4;
    S.swim += ((afloat ? 1 : 0) - S.swim) * e(afloat ? 4.5 : 6); if (S.swim < .004 && !afloat) S.swim = 0; const going = afloat && !S.lost ? smooth(.35, 1.0, S.v * SCALE) : 0; S.flat += (going - S.flat) * e(going > S.flat ? 2.6 : 2.0); if (S.flat < .004 && !going) S.flat = 0; S.crawl += ((afloat && S.v * SCALE > 1.75 ? 1 : 0) - S.crawl) * e(3); if (S.lost) S.lost += dt;
    if (S.swim > .01) { const was = S.sw; S.sw = (S.sw + dt * mix(.50, mix(.52, .84, S.crawl), S.flat) * (S.lost ? 1.8 : 1)) % 1; if (S.swim > .5) { const cross = (q: number) => (was - q + 1) % 1 > (S.sw - q + 1) % 1; if (S.flat > .5 ? cross(.02) || cross(.52) : cross(.44)) this.onStroke?.(S.lost ? 1 : .25 + .45 * S.flat + .3 * S.crawl); } }
    if (S.crouch > 0 && (S.crouch -= dt) <= 0) { S.crouch = 0; S.vy = HOP; this.onHop?.(0); }
    if (S.vy || S.y > S.ground + .10) {
      const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n, top = this.headroom?.(p.x, p.z) ?? 9; for (let i = 0; i < n; i++) { S.y += S.vy * h - GRAVITY * h * h / 2; S.vy -= GRAVITY * h; if (S.y > top && S.vy > 0) { S.y = top; S.vy = 0; } }
      if (S.y <= S.ground && S.vy <= 0) { const hit = Math.min(1, -S.vy / HOP); S.y = S.ground; S.vy = 0; S.bendT = hit; if (hit > .25) this.onHop?.(hit); if (S.again > 0) S.crouch = .03; }
    } else S.y = S.ground;
    S.again = Math.max(0, S.again - dt); const up = S.y > S.ground + .03 || S.vy > 0; S.air += ((up ? 1 : 0) - S.air) * e(up ? 17 : 20); if (S.air < .004 && !up) S.air = 0;
    if (this.carrying && S.pat) S.bendT = 0; S.patT = S.v > 2 && !this.carrying || S.y > S.ground + .05 ? 0 : Math.max(0, S.patT - dt); S.pat += ((S.patT > 0 ? 1 : 0) - S.pat) * e(S.patT > 0 ? 6 : 8); if (S.pat < .004 && !S.patT) S.pat = 0;
    S.bendT = S.crouch > 0 ? .55 : S.bendT * Math.exp(-9 * dt); if (S.bendT < .004) S.bendT = 0; S.bend += (S.bendT - S.bend) * e(26); if (S.bend < .003 && !S.bendT) S.bend = 0; p.y = S.y;
    this.lay(S.ground - S.y);                                  // his shadow stays on the floor
  }
  /** Water climbs up his clothes as far as he goes in, and dries off again slowly. */
  private soak(dt: number): void {
    const S = this.state, up = this.sea === null ? -99 : S.swim > .5 ? S.flat > .4 || S.lost ? 9 : .2 : (this.sea - this.root.position.y) / SCALE + FLOOR + .5; if (up > FLOOR + .7) { S.wetTop = S.wet < .02 ? up : Math.max(S.wetTop, up); S.wet = Math.min(1, S.wet + dt * 3); } else if (S.wet > 0 && (S.wet -= dt / 55) <= 0) { S.wet = 0; S.wetTop = -99; }
  }
  /** On the bike: it says where he is and which way he faces. */
  private carried(dt: number, r: Ride): void { const S = this.state; this.root.position.set(r.x, r.y, r.z); this.lay((this.terrain?.(r.x, r.z) ?? 0) - r.y); S.turn = S.turnT = r.yaw; S.tv = 0; S.v = 0; S.idle = 0; S.go *= Math.exp(-14 * dt); if (S.go < .002) { S.go = 0; S.ph = .25; } S.run = 0; S.step = 0; }

  private travel(dt: number): void {
    const S = this.state, p = this.root.position, scripted = this.seatState === 'approach', free = (this.seatState === 'none' || scripted) && S.sip < 0 && !S.lost;
    let want = 0, dx = 0, dz = 0, running = false;
    if (free && (this.inX || this.inZ)) { dx = this.inX; dz = this.inZ; running = this.inRun; want = (running ? RUN_SPEED : WALK_SPEED) * Math.min(1, Math.hypot(dx, dz)); }
    else if (free && this.path.length) {
      dx = this.path[0] - p.x; dz = this.path[1] - p.z; let d = Math.hypot(dx, dz); const last = this.path.length === 2, tol = last ? (scripted ? .035 : .07) : .22;
      if (d < tol) {
        this.path.splice(0, 2);
        if (!this.path.length) { const cb = this.onArrive; this.onArrive = null; cb?.(); }
        else { dx = this.path[0] - p.x; dz = this.path[1] - p.z; d = Math.hypot(dx, dz); }
      }
      if (this.path.length) { let left = d; for (let i = 2; i < this.path.length && left < 3; i += 2) left += Math.hypot(this.path[i] - this.path[i - 2], this.path[i + 1] - this.path[i - 1]); running = this.pathRun && left > 1.4; want = Math.min(running ? RUN_SPEED : WALK_SPEED, Math.sqrt(2 * (running ? 3.4 : 2.2) * left) + .10); }
    }
    want *= this.pace; if (want > 0) { const q = wrapAngle(Math.atan2(dx, dz) - S.turn); S.turnT = S.turn + q; want *= Math.max(0, Math.cos(q)) ** (this.path.length ? 2 : 1); S.idle = 0; } else S.idle += dt;
    const wantN = want / SCALE, rate = wantN > S.v ? (running ? 90 : 60) : 120; S.v += clamp(wantN - S.v, -rate * dt, rate * dt);
    if (S.v > .01) {
      const step = S.v * SCALE * dt, x0 = p.x, z0 = p.z, sx = Math.sin(S.turn), cz = Math.cos(S.turn); p.x += sx * step; p.z += cz * step; if (!scripted) this.resolve?.(p);
      const got = Math.hypot(p.x - x0, p.z - z0); this.walked += got;
      if (step > 1e-5 && got < step * .55) { S.v = Math.min(S.v, got / dt / SCALE + 5); if (this.path.length && (this.stuck += dt) > .7) { if (scripted) p.set(this.path[0], p.y, this.path[1]); else this.cancelPath(); } } else this.stuck = 0;   // pushing against a wall: his legs slow down with him
    }
    const e = (k: number) => 1 - Math.exp(-k * dt); S.step += ((S.sit < .01 ? Math.min(6.5, Math.abs(S.tv) * 2.2) : 0) - S.step) * e(8);
    const busy = Math.max(S.v, S.step) > .8 && S.sit < .01 && S.swim < .5; S.go += ((busy ? 1 : 0) - S.go) * e(busy ? 11 : 8); if (S.go < .002 && !busy) { S.go = 0; S.ph = .25; } S.run += (smooth(33, 50, S.v) - S.run) * e(10);
  }

  private seating(dt: number): void {
    const S = this.state, seat = this.seat; if (!seat) return;
    const p = this.root.position, fx = Math.sin(seat.yaw), fz = Math.cos(seat.yaw), ax = seat.x + fx * SEAT_REACH, az = seat.z + fz * SEAT_REACH;
    if (this.seatState === 'approach') { this.seatWait += dt; if (!this.path.length || this.seatWait > 3) { this.path.length = 0; this.seatState = 'turn'; this.seatWait = 0; } }
    if (this.seatState === 'turn') {
      this.seatWait += dt; const q = wrapAngle(seat.yaw - S.turn); S.turnT = S.turn + q; const k = 1 - Math.exp(-9 * dt); p.x += (ax - p.x) * k; p.z += (az - p.z) * k;
      if ((Math.abs(q) < .06 && Math.abs(S.tv) < .4 && S.go < .12) || this.seatWait > 1.6) { this.seatState = 'lower'; S.sitT = 0; }
    }
    if (this.seatState === 'lower') { S.go *= Math.exp(-12 * dt); S.sitT = Math.min(1, S.sitT + dt / .8); if (S.sitT >= 1) { this.seatState = 'seated'; const cb = this.onSeated; this.onSeated = null; cb?.(); } }
    S.lieT = clamp(S.lieT + (this.seatState === 'seated' && seat.lie ? dt / 1.25 : -dt / .9), 0, 1); S.lie = smooth(0, 1, S.lieT); if (this.seatState === 'rise' && S.lieT < .12) { S.sitT = Math.max(0, S.sitT - dt / .55); if (S.sitT <= 0) { this.seatState = 'none'; this.seat = null; } }
    if (this.seatState === 'lower' || this.seatState === 'seated' || this.seatState === 'rise') { S.sit = smooth(0, 1, S.sitT); const L = seat.lie; S.turnT = S.turn + wrapAngle(seat.yaw + (L ? wrapAngle(L.yaw - seat.yaw) * S.lie : 0) - S.turn); p.x = ax - fx * SEAT_REACH * S.sit + (L ? L.dx * S.lie : 0); p.z = az - fz * SEAT_REACH * S.sit + (L ? L.dz * S.lie : 0); } else S.sit = 0;
  }

  private setQ(i: number, q: THREE.Quaternion): void { q.toArray(this.G.uQ.value as unknown as number[], i * 4); }

  /** Arm angles in degrees: shoulder forward, elbow, out to the side, turned in, wrist, fingers. n: 0 = jacket arm, 1 = shirt arm. */
  private arm(n: number, sh: number, el: number, out: number, inn: number, wr: number, fi: number): void {
    const s = n ? 1 : -1, i = n * 4, a = tq().setFromAxisAngle(ZAX, rad(out) * s).multiply(tq().setFromAxisAngle(XAX, -rad(sh))).multiply(tq().setFromAxisAngle(YAX, -rad(inn) * s));
    this.setQ(i, a); this.setQ(i + 1, tq().setFromAxisAngle(XAX, -rad(el))); this.setQ(i + 2, tq().setFromAxisAngle(XAX, rad(wr))); this.setQ(i + 3, tq().setFromAxisAngle(this.body.TIP[n], rad(fi)));
  }

  /** Two bones reach for the ankle at A (in the figure's space); the knee lies in front of the line between hip and ankle. */
  private leg(n: number, A: THREE.Vector3, aim: THREE.Quaternion, go: number, curl: number, up: number, dt: number): void {
    const R = this.legRest[n], s = n ? 1 : -1, i = (n + 2) * 4, D = tc(A).applyMatrix4(this.pelvisInv).sub(R.H); if (D.length() > R.reach) D.setLength(R.reach);
    const dist = D.length(), dir = tc(D).normalize(), pole = tv(.05 * s, 0, 1).applyQuaternion(tq().copy(this.hipQ).invert()).multiplyScalar(go).addScaledVector(R.pole, 1 - go); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const f = (R.l1 - R.l2 + dist * dist) / (2 * dist), T1 = tc(dir).multiplyScalar(f).addScaledVector(pole, Math.sqrt(Math.max(0, R.l1 - f * f))), T2 = tc(D).sub(T1), hinge = tc(pole).cross(dir).negate();
    const hip = basis(hinge, T1, tq()).multiply(R.q1), knee = tq().copy(hip).invert().multiply(basis(hinge, T2, tq())).multiply(R.q2), ankle = tq().copy(this.hipQ).multiply(hip).multiply(knee).invert().multiply(aim);
    this.setQ(i, hip); this.setQ(i + 1, knee); this.setQ(i + 2, ankle); this.setQ(i + 3, tq().setFromAxisAngle(this.body.TIP[n + 2], curl));
    // the hem is left behind by the shin and catches up
    const was = this.was, shin = Math.atan2(T2.z, -T2.y), sw = dt > 0 ? (shin - was.shin[n]) / dt : 0, vy = dt > 0 ? (up - was.y[n]) / dt : 0; was.shin[n] = shin; was.y[n] = up;
    this.hemF[n] += (clamp(-sw * .035, -.20, .20) * go - this.hemF[n]) * (1 - Math.exp(-11 * dt)); this.laceF[n] += (clamp(-vy * .030, -.16, .20) * go - this.laceF[n]) * (1 - Math.exp(-13 * dt));
  }

  private foot(n: number, x: number, z: number, yaw: number, up: number): void {
    const c = Math.cos(this.man.rotation.y), k = Math.sin(this.man.rotation.y); (this.groundU.uFoot.value as THREE.Vector4[])[n].set(x * c + z * k, z * c - x * k, this.man.rotation.y + yaw, Math.max(0, up));
  }

  /** Two steps make a cycle. While a foot carries him it is nailed to the ground, so he never skates; hip and knee are solved from the foot. */
  private stride(dt: number, pulse: number): void {
    const S = this.state, { pose, legs, pelvis, pelvisInv, hipQ } = this, go = S.go, sit = S.sit, body = this.groundU.uBody.value as THREE.Vector4;
    pose.lean = pose.twist = pose.roll = pose.nod = pose.bob = pose.level = pose.gaze = 0; pose.shift.set(0, 0, 0); body.set(0, 0, 5.2, 0);
    if (sit > 0) { this.sitPose(dt, sit, pulse); return; } if (this.ride) { this.ridePose(dt, this.ride); return; } if (S.swim > .02) { this.swimPose(dt); return; } const cup = this.sipping(), air = S.air, pat = this.carrying ? 0 : S.pat, bend = S.bend + pat * 1.9, held = Math.max(go, air, Math.min(1, bend * 8), cup.hands);
    const r = S.run, beat = Math.max(S.v, S.step), T = TC(beat), d = DUTY(beat), a = S.v * T * d / 2, turn = this.man.rotation.y;
    const before = (S.ph * 2) % 1; S.ph = (S.ph + dt / T * (beat > .05 ? 1 - air * .85 : 0)) % 1; if (go > .5 && air < .3 && S.v > 4 && (S.ph * 2) % 1 < before) this.onStep?.(r > .5);
    if (held < .001) {
      const Q = this.G.uQ.value as Float32Array; Q.fill(0); for (let i = 3; i < 64; i += 4) Q[i] = 1; legs.matrix.identity();
      for (let n = 0; n < 2; n++) { const s = n ? 1 : -1; this.foot(n, FEET.x * s, FEET.z, FEET.turn * s, 0); }
      if (pulse > 0) this.arm(1, 58 * pulse, 34 * pulse, 6 * pulse, 10 * pulse, 8 * pulse, 0); return;
    }
    const wave = (p: number, o = 0) => Math.cos((p - o) * TAU), p1 = S.ph, st = (p1 * 2) % 1, size = clamp(beat * T * d / 8.2, .25, 1.1);
    pose.bob = go * mix(-.21 - .18 * size * wave(st, .10), -.42 - .42 * wave(st, .32), r) * (1 - air) - bend * 2.7;
    pose.shift.set(go * mix(.26, .12, r) * Math.sin(p1 * TAU), pose.bob, go * mix(.05, .25, r));
    const hipYaw = -go * rad(mix(6, 10, r)) * size * wave(p1), hipRoll = go * rad(mix(3, 4.5, r)) * size * Math.sin(p1 * TAU), hipLean = go * rad(mix(1, 7, r));
    pose.lean = go * (rad(mix(2.5, 12, r)) + rad(mix(.8, 1.8, r)) * wave(st, .3)) + bend * .34 + cup.reach * .42 + cup.lift * .04 + air * .10 * clamp(S.vy / HOP, -1, 1); pose.twist = go * rad(mix(5.5, 12, r)) * size * wave(p1, .02); pose.roll = -hipRoll * .7; pose.nod = go * rad(mix(1.1, 2.2, r)) * wave(st, .42) + .14 * cup.suck;
    pelvis.makeTranslation(HUB.x + pose.shift.x, HUB.y + pose.shift.y, HUB.z + pose.shift.z).multiply(tm().makeRotationFromEuler(tmpE.set(hipLean, hipYaw, hipRoll))).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z));
    legs.matrix.copy(pelvis); pelvisInv.copy(pelvis).invert(); hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, R = this.legRest[n], p = s > 0 ? p1 : (p1 + .5) % 1, yaw = -FEET.turn * s * .72 * go, x = mix(FEET.x, mix(1.06, 1.0, r), go) * s, at = this.f3a;
      if (p < d) this.plant(n, p / d, yaw, a, r, size, at);
      else {   // it leaves and meets the ground at the ground's own speed
        const q = (p - d) / (1 - d), e = .01, w = .42, k = (1 - d) / d / e, g0 = this.f3b, g1 = this.f3c, h0 = this.f3d, h1 = this.f3e, f0 = this.f3f, f1 = this.f3g, j0 = this.f3h, j1 = this.f3i;
        this.plant(n, 1, yaw, a, r, size, g0); this.plant(n, 1 - e, yaw, a, r, size, g1); this.plant(n, 0, yaw, a, r, size, h0); this.plant(n, e, yaw, a, r, size, h1);
        this.swing(n, 0, r, size, f0); this.swing(n, e, r, size, f1); this.swing(n, 1, r, size, j0); this.swing(n, 1 - e, r, size, j1); this.swing(n, q, r, size, at);
        const x0 = Math.min(1, q / w), x1 = Math.min(1, (1 - q) / w), o0 = 1 - x0 * x0 * (3 - 2 * x0), o1 = 1 - x1 * x1 * (3 - 2 * x1), t0 = x0 * (1 - x0) * (1 - x0) * w, t1 = x1 * (1 - x1) * (1 - x1) * w;
        for (let i = 0; i < 3; i++) at[i] += o0 * (g0[i] - f0[i]) + t0 * ((g0[i] - g1[i]) * k - (f1[i] - f0[i]) / e) + o1 * (h0[i] - j0[i]) - t1 * ((h1[i] - h0[i]) * k - (j0[i] - j1[i]) / e);
        at[0] += .16 * Math.pow(Math.sin(q * Math.PI), 2) * (1 - r);
      }
      const pitch = at[2] * go, aim = tq().setFromAxisAngle(YAX, yaw).multiply(tq().setFromAxisAngle(this.body.TIP[n + 2], pitch)), offX = R.A.x - FEET.x * s;
      const A = tv(x + offX * Math.cos(yaw), mix(R.A.y, at[0], go), mix(R.A.z, at[1], go));
      if (air > 0) {   // knees up at the top, legs reaching for the floor on the way down; one leg leads when he is moving
        const w = S.vy / HOP, tuck = clamp(1 - w * w * .9, 0, 1), far = Math.min(1, S.v / 26), lead = n ? 1 : -1; A.lerp(tv(R.A.x + .12 * s, R.A.y + (n ? 3.3 : 2.5) * tuck + .35, R.A.z + (lead * 2.1 * far - .5 * (1 - far)) * tuck), air);
        aim.slerp(tq().setFromAxisAngle(this.body.TIP[n + 2], rad(mix(10, 30, clamp(w + .55, 0, 1)) + (n ? 0 : 16) * tuck * far)), air);
      }
      const sole = tc(A).sub(tc(R.A).sub(tv(FEET.x * s, FLOOR, FEET.z)).applyQuaternion(aim)), mid = tv(0, 0, .6).applyAxisAngle(YAX, FEET.turn * s).applyQuaternion(aim), up = sole.y - FLOOR;
      this.foot(n, x, sole.z + mid.z - .6, FEET.turn * s + yaw, up + mid.y + (S.y - S.ground) / SCALE);
      this.leg(n, A, aim, held, -clamp(pitch, 0, rad(38)) * mix(1, .3, smooth(d, d + .12, p) * (1 - smooth(.96, 1, p))), up, dt);
    }
    // arms swing against the legs, from the shoulder; the elbow follows a little later and a run folds it to a right angle
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, p = s > 0 ? p1 : (p1 + .5) % 1, fwd = -wave(p, .03), late = -wave(p, .10), jac = s < 0 ? .88 : 1, reachUp = n ? pulse : 0;
      const fly = air * (n ? 1 : .55), w = clamp(S.vy / HOP, -1, 1);
      this.arm(n, mix(mix(-1 + 20 * fwd * size, -11 + 37 * fwd, r) * go * jac, 26 + 30 * w, fly) - bend * 26 + 50 * reachUp + (n ? pat * (112 + 8 * Math.sin(S.t * 6.5)) : 0), mix(mix(8 + 10 * size * Math.max(-.4, late), 90 + 8 * late, r) * go, 46, fly) + bend * 20 + 24 * reachUp - (n ? pat * 34 : 0), mix(mix(1.5, 7, r) * go, 30 - 10 * w, fly), mix(5, 16, r) * (.5 + .5 * fwd) * go, mix(7 * (late - fwd) * 2, -9 + 4 * late, r) * go, mix(10, 100, r) * go);
    }
    void turn;
  }

  /** Astride the motorbike: hips over the saddle, feet on the pegs. On the way there the feet, hips and hands follow mountPose. */
  private ridePose(dt: number, r: Ride): void {
    if (r.car) { this.drivePose(dt, r.car); return; }
    const { pose, pelvis, pelvisInv, hipQ, legs } = this, S = this.state, F = r.bike ?? SUPER, M = r.mount ?? riding(F), k = r.mount ? r.k : 1, buzz = this.calm ? 0 : Math.sin(S.t * 41) * .018 * k, drop = (F.saddle.y / SCALE + FLOOR + 1.35) + 9.55, c = Math.cos(M.yaw), q = Math.sin(M.yaw);
    pose.shift.set(0, drop * M.hip + buzz, 0); pose.bob = 0; pose.lean = M.lean + (.03 + .15 * F.lean) * Math.min(1, r.speed / 9) * k; pose.nod = -.04 * k; pose.twist = -r.steer * .18 * k; pose.roll = M.roll * .55; const over = -r.roll * Math.min(1, r.speed / 9) * k, off = F.hang ?? 0; pose.shift.x = Math.sin(over) * off * .16 / SCALE; pose.roll -= over * off * .30; pose.level = over * .42; pose.gaze = over * .38;   /* in a corner he shifts his weight, and keeps his head level and his eyes on the way out */   // tucked in behind the screen, lower the faster he goes
    pelvis.makeTranslation(HUB.x + pose.shift.x * .8, HUB.y + pose.shift.y, HUB.z).multiply(tm().makeRotationFromEuler(tmpE.set(.16 * k + M.lean * .22 * (1 - k), 0, M.roll))).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z)); legs.matrix.copy(pelvis); pelvisInv.copy(pelvis).invert(); hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, R = this.legRest[n], [fx, fy, fz, tip] = M.feet[n], dx = (fx - M.x) / SCALE, dz = (fz - M.z) / SCALE, x = dx * c - dz * q, z = dx * q + dz * c, aim = tq().setFromAxisAngle(YAX, -FEET.turn * s * .7 * M.hip).multiply(tq().setFromAxisAngle(this.body.TIP[n + 2], tip));
      this.leg(n, tv(x + (R.A.x - FEET.x * s) * (1 - k), R.A.y + fy / SCALE + Math.sin(tip) * .9, z + (R.A.z - FEET.z) * (1 - k)), aim, 1, -tip * .4, 0, dt); this.foot(n, x, z, FEET.turn * s, fy / SCALE);
    }
    const free = 1 - M.hands; this.arm(0, 6 * free, 14 * free, 3 * free, 0, 0, 10 * free); this.arm(1, 6 * free, 14 * free, 3 * free, 0, 0, 10 * free); (this.groundU.uBody.value as THREE.Vector4).set(0, 0, mix(5.2, 8.5, k), 0);
  }
  /** At the wheel of a car: leaning back in the seat, legs towards the pedals. The right foot works them. */
  private drivePose(dt: number, C: NonNullable<Ride['car']>): void {
    const { pose, pelvis, pelvisInv, hipQ, legs } = this, back = C.back, drop = (C.y / SCALE + FLOOR + 1.35) + 9.55, buzz = this.calm ? 0 : Math.sin(this.state.t * 37) * .010;
    pose.shift.set(0, drop + buzz, 0); pose.bob = 0; pose.lean = -back; pose.nod = back * .55; pose.twist = -C.turn * .05; pose.roll = 0; pose.sink = .75;
    pelvis.makeTranslation(HUB.x, HUB.y + pose.shift.y, HUB.z).multiply(tm().makeRotationX(-back * .8)).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z)); legs.matrix.copy(pelvis); pelvisInv.copy(pelvis).invert(); hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) { const s = n ? 1 : -1, R = this.legRest[n], far = C.legs ?? .80, y = Math.max(.12, C.y - .20 - (.80 - far) * .55) / SCALE + FLOOR + (R.A.y - FLOOR), z = (far + (n || C.wheel === false ? 0 : -.05)) / SCALE; this.leg(n, tv(s * 1.75, y, z), tq().setFromAxisAngle(this.body.TIP[n + 2], -rad(38) * clamp((far - .35) / .45, 0, 1)), 1, 0, 0, dt); this.foot(n, s * 1.75, z, FEET.turn * s, 40); }
    this.arm(0, 0, 0, 0, 0, 0, 0); this.arm(1, 0, 0, 0, 0, 0, 0); (this.groundU.uBody.value as THREE.Vector4).set(0, 0, 5.2, 0);
  }
  /** Both hands round the rim of the steering wheel, at a quarter to three: backs outwards, thumbs up, fingers closed on the far side. In a tight turn they stop at the top and let it slide through. */
  private holdWheel(C: NonNullable<Ride['car']>): void {
    if (C.wheel === false) { this.onLap(C.y + .135, .33, 1); return; } const a = clamp(C.turn, -.62, .62), R = C.r ?? .165, c = Math.cos(.38), q = Math.sin(.38), b = INWARD;   // the wheel leans back: up along it is (0, c, q), straight through it (0, -q, c)
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, x = Math.cos(a) * s, up = -Math.sin(a) * s, out = tv(x, up * c, up * q), on = tv(0, -q, c), d = tc(on).multiplyScalar(Math.cos(b)).addScaledVector(out, -Math.sin(b)), o = tc(out).multiplyScalar(Math.cos(b)).addScaledVector(on, Math.sin(b));
      this.hold(n, tv(x * R / SCALE, (C.y + C.hy + up * c * R) / SCALE + FLOOR, (C.hz + up * q * R) / SCALE), d, o, (C.thick ?? .0165) / SCALE, 1, tv(s * .62, -.76, -.20));
    }
  }
  /** Hands on his thighs, this high and this far in front of his hips. */
  private onLap(y: number, z: number, k: number): void { for (let n = 0; n < 2; n++) { const s = n ? 1 : -1; this.grab(n, tv(s * 1.72, y / SCALE + FLOOR, z / SCALE), k, tv(s * .80, -.35, -.48), -6, 26, { d: tv(-s * .22, -.18, .95).normalize(), o: tv(s * .30, .93, .20) }); } }
  /** Bends an arm until its wrist is at `D` (in the figure's space), `k` of the way from where it was; the elbow points along `pole`. Runs once the chest has settled, because the arms hang from it. */
  private grab(n: number, D: THREE.Vector3, k: number, pole: THREE.Vector3, wrist: number, fist: number, /** which way its fingers and its back shall point, in the figure's space; the wrist bends for it */ palm?: { d: THREE.Vector3; o: THREE.Vector3 }): void {
    const Q = this.G.uQ.value as Float32Array, R = this.armRest[n]; D.applyMatrix4(tm().copy(this.chest.matrix).invert()).sub(R.S); this.short[n] = Math.max(0, D.length() - R.reach * .985) * k; if (D.length() > R.reach) D.setLength(R.reach);
    const dist = Math.max(1.4, D.length()), dir = tc(D).normalize(); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const f = (R.l1 - R.l2 + dist * dist) / (2 * dist), T1 = tc(dir).multiplyScalar(f).addScaledVector(pole, Math.sqrt(Math.max(0, R.l1 - f * f))), T2 = tc(dir).multiplyScalar(dist).sub(T1), hinge = tv().crossVectors(T2, T1).normalize();
    const up = basis(hinge, T1, tq()).multiply(R.q1), fore = tq().copy(up).invert().multiply(basis(hinge, T2, tq())).multiply(R.q2), i = n * 4, put = (j: number, q: THREE.Quaternion) => this.setQ(i + j, tq().fromArray(Q as unknown as number[], (i + j) * 4).slerp(q, k));
    put(0, up); put(1, fore); if (palm) { const P = this.body.PALM[n]; put(2, tcq(up).multiply(fore).invert().multiply(tq().setFromRotationMatrix(this.chest.matrix).invert()).multiply(handOf(palm.d, palm.o)).multiply(handOf(P.d, P.o).invert())); } else put(2, tq().setFromAxisAngle(XAX, rad(wrist))); put(3, tq().setFromAxisAngle(this.body.TIP[n], rad(fist)));
  }
  /** A hand closed round a bar of radius `r` whose middle is at `C`: fingers along `d`, back towards `o`. The wrist goes where the bar lies in the palm. */
  private hold(n: number, C: THREE.Vector3, d: THREE.Vector3, o: THREE.Vector3, r: number, k: number, pole: THREE.Vector3): void {
    const P = this.body.PALM[n], m = barIn(r), W = this.armRest[n].W, away = tc(P.at).addScaledVector(P.f, m.x).addScaledVector(P.d, m.y).addScaledVector(P.o, m.z).sub(W).applyQuaternion(handOf(d, o).multiply(handOf(P.d, P.o).invert()));
    this.grab(n, C.sub(away), k, pole, 0, 0, { d, o }); this.grasp.take(n, r, k);
  }
  /** Holds on to the bars or the wheel. Where an arm is too short, he leans and turns his shoulders until both hands are there. */
  private reachOut(r: Ride): void {
    const { chest, head, short } = this; short[0] = short[1] = 0; this.holdBars(r);
    for (let i = 0, lean = 0, twist = 0; i < 6 && short[0] + short[1] > .01; i++) { const a = Math.min(.5 - lean, (short[0] + short[1]) / 11), b = clamp(twist + (short[0] - short[1]) / 4.2, -.7, .7) - twist; lean += a; twist += b; chest.rotation.x += a; chest.rotation.y += b; head.rotation.x -= a * .82; head.rotation.y -= b * .9; chest.updateMatrix(); head.updateMatrix(); this.holdBars(r); }
  }
  /** Both hands reach for the grips, wherever the bars are turned and wherever he stands. */
  private holdBars(r: Ride): void {
    if (r.car) { this.holdWheel(r.car); return; }
    const F = r.bike ?? SUPER, M = r.mount ?? riding(F), rear = r.pillion ?? 0; if (rear > 0) this.onLap(F.saddle.y + .17, .28, rear * M.hip); if (M.hands * (1 - rear) <= 0) return; const c = Math.cos(M.yaw), q = Math.sin(M.yaw);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, g = gripAt(s, r.steer, tv(), F), dx = g.x - M.x, dz = g.z - M.z, C = tv((dx * c - dz * q) / SCALE, g.y / SCALE + FLOOR, (dx * q + dz * c) / SCALE), w = gripAxis(s, r.steer, tv(), F), f = tv(-(w.x * c - w.z * q), -w.y, -(w.x * q + w.z * c));
      const d = tc(C).sub(tc(this.armRest[n].S).applyMatrix4(this.chest.matrix)).normalize(); d.y *= .55; d.addScaledVector(f, -d.dot(f)).normalize(); const o = n ? tv().crossVectors(f, d) : tv().crossVectors(d, f);   // the hand lies across the grip, in line with his arm
      this.hold(n, C, d, o, GRIP_R / SCALE, M.hands * (1 - rear), tv(s * .75, -.62, -.42));
    }
  }
  /** How far he bends towards the counter, lifts the coconut and tips his head to the straw. */
  private sipping(): { reach: number; lift: number; suck: number; hands: number } { const t = this.state.sip; return t < 0 ? { reach: 0, lift: 0, suck: 0, hands: 0 } : { hands: smooth(.05, .50, t) * (1 - smooth(4.15, 4.6, t)), reach: smooth(.05, .50, t) * (1 - smooth(.62, 1.15, t)) + smooth(3.35, 3.85, t) * (1 - smooth(4.10, 4.5, t)), lift: smooth(.58, 1.35, t) * (1 - smooth(3.05, 3.85, t)), suck: smooth(1.25, 1.6, t) * (1 - smooth(2.8, 3.1, t)) }; }
  /** Both forearms under the cat: one below its chest, the other round its back legs. The hand nearer to its head strokes now and then. */
  private cradle(k: number): void {
    const S = this.state, C = this.chest.matrix, pet = S.pat, up = this.blind ? HIGH.y : 0, out = this.blind ? HIGH.z : 0, turn = (v: THREE.Vector3) => v.transformDirection(C);
    this.grab(0, tv(-1.25, 3.05 + up, 4.15 + out).applyMatrix4(C), k, tv(-.85, -.62, -.25), 0, 26, { d: turn(tv(.96, .10, -.10)), o: turn(tv(-.10, -.62, .78)) });
    this.grab(1, tv(mix(1.55, 2.0, pet), mix(3.30, 6.5 + .25 * Math.sin(S.t * 5), pet) + up, mix(4.25, 3.9 + .5 * Math.sin(S.t * 5), pet) + out).applyMatrix4(C), k, tv(.85, -.55, -.25), 0, mix(26, 10, pet), { d: turn(tv(-.93, mix(.16, -.25, pet), mix(-.12, -.30, pet))), o: turn(tv(.10, mix(-.55, .95, pet), mix(.82, .25, pet))) });
  }
  /** Two hands round a coconut: off the counter, up to his mouth, and back. */
  private holdCup(): void {
    const S = this.state, { lift, suck, hands } = this.sipping(), g = this.cup.group, head = tv(.02, .10, 2.05).applyMatrix4(tm().copy(this.chest.matrix).multiply(this.head.matrix)), low = tv(0, this.bar.y / SCALE + FLOOR, this.bar.z / SCALE), tilt = -.16 * suck, gulp = suck * .05 * Math.sin(S.t * 9);
    const at = tv(head.x - STRAW.x / SCALE, head.y - STRAW.y / SCALE + gulp, head.z - STRAW.z / SCALE + .10), mid = tc(low).lerp(at, lift); mid.z += Math.sin(Math.PI * lift) * .9; g.position.copy(mid); g.rotation.set(tilt, 0, 0); g.visible = S.sip > .42 && S.sip < 4.2;
    for (let n = 0; n < 2; n++) { const s = n ? 1 : -1; this.grab(n, tv(mid.x + s * 1.72, mid.y + mix(1.05, .28, lift), mid.z + mix(-1.35, -.55, lift)), hands, tv(s * .55, -.80, -.30), mix(-6, 14, lift), 34); }
  }

  /** In the sea: treading water upright, or front crawl as soon as he goes anywhere, harder when he hurries. Caught by a shark he kicks and waves, and then hangs still. */
  private swimPose(dt: number): void {
    const S = this.state, { pose, pelvis, pelvisInv, hipQ, legs } = this, w = S.swim, f = S.flat, cr = S.crawl, u = S.sw, held = Math.max(w, .001), wild = S.lost ? this.held ? 1 - smooth(2.0, 2.7, S.lost) : .45 * smooth(.1, .5, S.lost) : 0, limp = this.held ? 1 - wild : 0, roll = f * mix(.40, .52, cr) * Math.cos((u + .5 - .80) * TAU);
    pose.lean = w * (-.16 * f + .10 * (1 - f)) - .30 * limp; pose.nod = -w * f * mix(.72, .56, cr) - .35 * limp + (S.lost && !this.held ? .35 * smooth(.2, .6, S.lost) : 0); pose.twist = w * roll;
    pelvis.makeTranslation(HUB.x, HUB.y, HUB.z).multiply(tm().makeRotationY(w * roll * .55)).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z)); legs.matrix.copy(pelvis); pelvisInv.copy(pelvis).invert(); hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, R = this.legRest[n], a = ((u + n * .5) % 1) * TAU, beat = Math.sin(u * TAU * 3 + n * Math.PI), late = Math.sin(u * TAU * 3 + n * Math.PI - .9);
      const A = tc(R.A).lerp(tv(s * (1.9 + .75 * Math.cos(a)), -17.2 + 1.0 * Math.sin(a), .9 + 1.5 * Math.cos(a)).lerp(tv(s * .82, -19.05 + .25 * beat, -.45 + mix(1.15, 1.5, cr) * beat), f), w); if (this.held) A.lerp(tv(s * 1.5, -18.1, 1.0 - 1.6 * limp), 1); A.x += wild * .9 * Math.sin(S.t * 13 + n * 2); A.z += wild * 2.6 * Math.sin(S.t * 14 + n * 3);
      this.leg(n, A, tq().setFromAxisAngle(this.body.TIP[n + 2], rad(w * mix(24, 58 + 12 * late, f))), held, 0, 0, dt); this.foot(n, FEET.x * s, FEET.z, FEET.turn * s, 40);
      const scull = Math.sin(u * TAU * 2), sh = 40 + 9 * Math.cos(u * TAU * 2), up = 105 + 45 * Math.sin(S.t * 15 + n * 2.4), aside = 50 + 25 * Math.sin(S.t * 12 + n);
      this.arm(n, w * mix(mix(sh, up, wild), 150, limp), w * mix(mix(42 - 12 * scull, 35, wild), 16, limp), w * mix(mix(44 + 17 * scull, aside, wild), 34, limp), w * 8 * (1 - f), w * -6, w * mix(16, 4, f));
    }
  }
  /** The crawl's two hands follow their path round the shoulder, half a stroke apart; the elbow stays high. Runs once the chest has settled. */
  private crawlArms(): void {
    const S = this.state, k = S.swim * S.flat; for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, p = (S.sw + n * .5) % 1, R = this.armRest[n], over = smooth(.62, .74, p) * (1 - smooth(.90, 1, p)), D = tv(R.S.x + s * CRAWL.x(p) * R.reach, R.S.y + CRAWL.y(p) * R.reach, R.S.z + CRAWL.z(p) * R.reach).applyMatrix4(this.chest.matrix);
      this.grab(n, D, k, tv(s * mix(.9, .25, over), mix(.25, .10, over), mix(-.25, -1, over)), mix(-4, 14, over), 6);
    }
  }
  /** On a seat: his hands on his thighs. By the fire: both forearms on his knees, hands loosely together. In the hammock: one hand behind his head. */
  private loll(): void {
    const S = this.state, H = this.seat?.hunch ?? 0, k = smooth(.45, 1, S.sit) * (1 - smooth(0, .3, S.lieT)), up = Math.max(0, -14.1 - (HUB.y - .25 + this.pose.shift.y)) * .62; /* on a low seat his knees are higher than his hips */ if (k > 0) for (let n = 0; n < 2; n++) { const s = n ? 1 : -1; this.grab(n, tv(s * mix(1.45, .92, H), HUB.y + this.pose.shift.y + mix((n ? 1.08 : 1.35) + up, 1.55, H) + (n ? .22 * H + 5 * Math.sin(Math.PI * S.pulse) * (S.pulse > 0 ? 1 : 0) : 0), mix(2.35, 4.55, H) + (n ? .25 * H : 0)), k, tv(s * mix(.55, .85, H), mix(-.45, -.55, H), mix(-.8, -.35, H)), mix(8, 14, H), mix(14, 30, H)); }
    const L = smooth(.55, 1, S.lieT) * (this.seat?.lie ? 1 : 0); if (L > 0) this.grab(1, tv(1.45, 1.75, -.75).applyEuler(tmpE.set(.30, 0, .08)).add(this.head.position).applyMatrix4(this.chest.matrix), L, tv(1, .30, .25), 10, 12);
  }

  /** Where the ankle is and how the shoe is tipped while the foot carries him: it rolls from the heel over the ball. */
  private plant(n: number, u: number, yaw: number, a: number, r: number, size: number, out: number[]): void {
    const s = n ? 1 : -1, R = this.legRest[n], big = Math.min(1, size * 1.1), tip = rad(mix(GAIT.walk.on(u) * big, GAIT.run.on(u), r));
    const base = tv(FEET.x * s, FLOOR, FEET.z), about = tip > 0 ? tc(R.B) : tv(0, 0, -1.15).applyAxisAngle(YAX, FEET.turn * s).add(base), q = tc(R.A).sub(about).applyAxisAngle(this.body.TIP[n + 2], tip).add(about).sub(base).applyAxisAngle(YAX, yaw);
    out[0] = q.y + FLOOR; out[1] = q.z + (1 - 2 * u) * a + mix(-.50, -1.05, r); out[2] = tip;
  }
  /** In the air thigh and knee swing through their own angles. */
  private swing(n: number, q: number, r: number, size: number, out: number[]): void {
    const R = this.legRest[n], W = GAIT.walk, N = GAIT.run, th = rad(mix(W.th(q) * size, N.th(q), r)), kn = rad(mix(W.kn(q) * size, N.kn(q), r));
    out[0] = R.H.y + mix(-.21, -.42, r) - R.a * Math.cos(th) - R.b * Math.cos(th - kn); out[1] = R.H.z + mix(.05, .25, r) + R.a * Math.sin(th) + R.b * Math.sin(th - kn); out[2] = kn - th + rad(mix(W.toe(q), N.toe(q), r));
  }

  /** k runs from standing (0) to seated (1). The feet stay planted; the hips go back and down on to the seat. Then, if it is something to lie on, his legs come up and he leans right back. */
  private sitPose(dt: number, k: number, pulse: number): void {
    const S = this.state, seat = this.seat!, { pose, pelvis, pelvisInv, hipQ, legs } = this, L = S.lie, H = seat.hunch ?? 0, back = mix((seat.recline ?? .10) - .34 * H, 1.22, L), dip = Math.sin(Math.PI * k), cup = this.sipping();
    const drop = (seat.height / SCALE + FLOOR + 1.35) + 9.55 + ((seat.lie?.dy ?? 0) / SCALE - .45) * L, breathe = this.calm ? 0 : Math.sin(S.t * 1.5) * .012 * k;
    pose.shift.set(0, drop * k + breathe, -.35 * k); pose.bob = 0; pose.lean = dip * .50 - back * k + .50 * cup.reach + .05 * cup.lift; pose.nod = mix(back * .5 * (1 - H) + .05 * H, -.82 * back + .30, L) * k; pose.sink = .85 * k * (1 - L) + .16 * cup.suck;
    pelvis.makeTranslation(HUB.x, HUB.y + pose.shift.y, HUB.z + pose.shift.z).multiply(tm().makeRotationX(dip * .30 - back * mix(mix(.9, .55, H), 1.10, L) * k)).multiply(tm().makeTranslation(-HUB.x, -HUB.y, -HUB.z));
    legs.matrix.copy(pelvis); pelvisInv.copy(pelvis).invert(); hipQ.setFromRotationMatrix(pelvis);
    for (let n = 0; n < 2; n++) {
      const s = n ? 1 : -1, R = this.legRest[n], z = SEAT_REACH / SCALE * k, up = smooth(n ? 0 : .12, n ? .80 : 1, S.lieT), A = tv(R.A.x + s * .30 * H * k, R.A.y, R.A.z + z + (n ? .7 : -.5) * H * k); if (up > 0) { A.lerp(tv(s * .95 + (n ? -.9 : 0), HUB.y + pose.shift.y + 3.5 + (n ? .95 : 0), 8.6), up); A.y += Math.sin(Math.PI * up) * 1.6; }
      this.leg(n, A, tq().setFromAxisAngle(this.body.TIP[n + 2], -rad(74) * up), k, 0, 0, dt); this.foot(n, FEET.x * s + s * .30 * H * k, FEET.z + z + (n ? .7 : -.5) * H * k, FEET.turn * s, 14 * up);
    }
    const e = smooth(.15, 1, k), sway = this.calm ? 0 : Math.sin(S.t * .7) * .8, ease = Math.min(16, back * 34) * (1 - L);   // leaning back, the arms drop so that the hands still rest on his legs
    this.arm(0, mix(8 - ease, -6, L) * e + dip * 16, mix(33, 66, L) * e, mix(3, 12, L) * e, mix(14, 52, L) * e, 16 * e, 22 * e); this.arm(1, mix(7 - ease, -9, L) * e + dip * 16 + sway + 40 * pulse, mix(34, 60, L) * e, mix(3, 12, L) * e, mix(16, 50, L) * e, 16 * e, 22 * e);
    const c = Math.cos(this.man.rotation.y), q = Math.sin(this.man.rotation.y), z = 2.2 * k; (this.groundU.uBody.value as THREE.Vector4).set(z * q, z * c, 5.6, 0);
  }
}

/** Hair and cloth are left behind by a turn and then catch up. Nothing springs: each follower is damped just enough not to pass its resting place. */
function trail(s: Follower, move: number, dt: number): void {
  const n = Math.ceil(dt / .004), h = dt / n, rate = move / dt, k = s.k, q = k * 1.35, f = 1 / (1 + k * h), g = 1 / (1 + q * h);
  for (let i = 0; i < n; i++) { s.v = (s.v - k * k * h * (s.a - rate * h)) * f * f; s.a += (s.v - rate) * h; const lag = s.b - s.a; s.w = (s.w - q * q * h * (lag - s.v * h)) * g * g; s.b += (s.w - rate) * h; }
}
