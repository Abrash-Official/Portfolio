import { group, trim } from './Clusters';
import * as THREE from 'three';
import { MeshBatch, FX, hex } from './MeshBatch';
import { bulb, HALOS, lampSampler, LightBoard, SWITCHES } from './lights';
import { DOOR_PANE, outward, windowFrame, WINDOWS } from './windows';
import { Atlas } from './Atlas';
import { TvScreen } from './TvScreen';
import { CollisionSystem } from './CollisionSystem';
import { shadowTarget } from '../avatar/shaders';
import { buildIsland, seeded } from './Environment';
import type { Uniforms } from './Environment';
import { arcade, gallery, garage, garden, living, projectsRoom, switches } from './furniture';
import type { WallWindow } from './windows';
import type { Look } from './MeshBatch';
import type { Build, Interactable, SeatDef } from './furniture';
import { DEPTH_FRAG, DEPTH_VERT, EDGE_FRAG, EDGE_VERT, GLASS_FRAG, GLASS_VERT, HALO_FRAG, HALO_VERT, HOUSE_FRAG, HOUSE_VERT, HULL_VERT, INK_FRAG, noiseTable } from './shaders';
import { MaterialBake } from './materials';
import { lush } from './procedural';
import { BONE, BOWLS, CAMERA_AZIMUTH, CAMERA_PITCH, CEIL, DOOR_H, DOOR_W, DOORS, FLAP, GATE, groundAt, KEY_LIGHT, LOWERED, onSand, roomAt, ROOMS, trophyAt, WALL_COL, WALL_H, WALL_LOW, WALL_T, WALLS } from './layout';
import type { DoorDef, RoomId } from './layout';
import { buildRoof, PORTALS } from './roof';
import type { BikeDecals } from './superbike';
import type { Block } from './roof';
import { achievements, skills } from '../data/portfolioData';

/** A door, gate or window as something to look through. `shut`: what still shows when it is closed. */
interface Gate { a: RoomId; b: RoomId; id?: string; box: number[]; shut?: number[]; /** its wall runs along x */ flat: boolean; at: number; /** which side of the wall room a is on */ side: number; door: Door | null }
export interface Door { def: DoorDef; open: boolean; angle: number; velocity: number; target: number; side: number; opened: boolean }

const FLOOR: Record<Exclude<RoomId, 'outside'>, [string, number]> = { living: ['#cd9459', FX.PLANKS], projects: ['#b98a5c', FX.PLANKS], achievements: ['#e3d3b4', FX.TILES], gaming: ['#544a80', FX.PLANKS], garage: ['#a9a49b', FX.CONCRETE] };
const TRIM = '#7a4a2b', CUT = '#5a3a26';
/** Well clear of the house: what stands here dissolves instead of stopping the camera. */
const inGarden = (x: number, z: number): boolean => [-.3, .3].every(a => [-.3, .3].every(b => roomAt(x + a, z + b) === 'outside'));
const inBox = (q: number[], p: THREE.Vector3, r: number): boolean => p.x > q[0] - r && p.x < q[3] + r && p.y > q[1] - r && p.y < q[4] + r && p.z > q[2] - r && p.z < q[5] + r;
/** Does the line from c, d long, pass through this box? */
function across(q: number[], c: number[], d: number[]): boolean { let t0 = 0, t1 = 1; for (let a = 0; a < 3; a++) { const e = d[a] || 1e-9, m = (q[a] - c[a]) / e, n = (q[a + 3] - c[a]) / e; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); if (t0 > t1) return false; } return true; }
/** Does it hit one of these triangles? */
function strikes(T: Float32Array, c: number[], d: number[]): boolean {
  for (let i = 0; i < T.length; i += 9) {
    const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az, px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz; if (det > -1e-9 && det < 1e-9) continue;
    const sx = c[0] - ax, sy = c[1] - ay, sz = c[2] - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue; const t = (vx * qx + vy * qy + vz * qz) / det; if (t > 0 && t < 1) return true;
  } return false;
}
/** Twelve points on him: how high, and how far to the side. */
const SPOTS = [.35, .80, 1.20, 1.58].flatMap(up => [-.17, 0, .17].map(side => [up, side]));

/** The dollhouse: five rooms, their furniture and doors, merged into a handful of draw calls and animated through rigid bones. */
export class HouseBuilder {
  readonly group = new THREE.Group(); readonly collisions = new CollisionSystem(); readonly interactables: Interactable[] = []; readonly seats: Record<string, SeatDef> = {};
  /** What is left in the cat's bowls, 0 to 1, and the cat flaps: angle, speed, and how far the cat is pushing. */ readonly bowls = { food: .85, water: .9 }; readonly flaps = DOORS.map(() => ({ a: 0, v: 0, push: 0 })); /** where the cats are, so that no door is shut on one */ readonly pets: { x: number; z: number }[] = [];
  readonly doors: Door[]; readonly gate = { open: false, k: 0, opened: false }; readonly tv: TvScreen; readonly uniforms: Uniforms;
  /** Every light in the house and garden. */ readonly lights = new LightBoard(); night = 0; private nightT = 0;
  private readonly atlas: Atlas; private readonly own: { dispose(): void }[] = []; private readonly bones = Array.from({ length: BONE.COUNT }, () => new THREE.Matrix4());
  private readonly wallY = WALLS.map(() => 0); private readonly wallV = WALLS.map(() => 0); private readonly trophyT = achievements.map(() => 0);
  private shadowRT: THREE.WebGLRenderTarget | null = null; private shadowSize = 0; private readonly shadowCam = new THREE.OrthographicCamera(-23, 23, 20, -20, 1, 90); readonly shadowScene = new THREE.Scene(); private shadowDirty = true;
  /** Third-person view: walls up, ceilings and roof on. */ roofOn = false; blocks: Block[] = []; /** solid things away from the house that stop the camera */ readonly farBlocks: Block[] = []; private readonly lid: THREE.Object3D[] = []; private roofK = 0; private fillGeo: THREE.BufferGeometry | null = null;
  /** The house cut into zones for the third-person view, where most of it is out of sight. */ private raw: { batch: MeshBatch; index: number[] } | null = null; private readonly whole: THREE.Mesh[] = []; private readonly zones: { name: string; mesh: THREE.Mesh }[] = []; /** stretches of one buffer that lie end to end, in order: neighbours in sight are drawn in one go */ private readonly runs: { name: string; mesh: THREE.Mesh; from: number; to: number }[][] = []; private zoned = false; private readonly corner = new THREE.Vector4(); /** each room in sight, and the part of the screen it can show up in */ private readonly seen = new Map<string, number[]>(); private readonly todo: string[] = []; private gates: Gate[] = [];
  private readonly m = new THREE.Matrix4(); private readonly hingeBox = DOOR_W - .05;

  /** the surfaces of everything, drawn once the programs for it are ready */ readonly bake: MaterialBake;
  readonly mats: Record<'fill' | 'hull' | 'edge' | 'decal' | 'glass' | 'depth' | 'first' | 'halo', THREE.ShaderMaterial>;
  /** Everything solid is drawn twice: first only how far away it is, which costs next to nothing, and then its paint, but only where it will be seen. One mesh for the house, one for the roof, and which stretch of their buffers each zone is. */ private readonly first: { mesh: THREE.Mesh; parts: { name: string; x: THREE.Mesh; from: number; to: number }[] }[] = [];

  constructor(readonly renderer: THREE.WebGLRenderer, private readonly high: boolean) {
    const aniso = Math.min(high ? 8 : 2, renderer.capabilities.getMaxAnisotropy()); this.atlas = new Atlas(high ? 1 : .5, aniso);
    this.doors = DOORS.map(def => ({ def, open: false, angle: 0, velocity: 0, target: 0, side: 1, opened: false })); this.tv = new TvScreen(aniso);
    const v3 = (h: string) => new THREE.Vector3(...hex(h)), key = new THREE.Vector3(...KEY_LIGHT).normalize();
    const U: Uniforms = this.uniforms = {
      uBones: { value: this.bones }, uTime: { value: 0 }, uKey: { value: key }, uKeyCol: { value: new THREE.Vector3() }, uShadeCol: { value: new THREE.Vector3() }, uRoomCol: { value: new THREE.Vector3() }, uRoof: { value: 0 }, uLamp: { value: this.lights.values },
      uShadow: { value: null }, uShMat: { value: new THREE.Matrix4() }, uShCfg: { value: new THREE.Vector3(1 / 2048, .0011, 0) }, uAO: { value: null }, uAORect: { value: new THREE.Vector4() }, uCast: { value: null }, uCastRect: { value: new THREE.Vector4() }, uHaze: { value: new THREE.Vector3() }, uGlow: { value: 1 }, uAch: { value: new Float32Array(achievements.length + 1) }, uHop: { value: new THREE.Vector4(-1, 0, 0, 0) }, uHopY: { value: 0 }, uAtlas: { value: this.atlas.texture },
      uPx: { value: 1 }, uUnitPx: { value: .001 }, uInkPx: { value: 1.3 }, uRes: { value: new THREE.Vector2(1, 1) }, uInk: { value: v3('#2a1a14') }, uHalo: { value: 0 }, uNight: { value: 0 }, uPbr: { value: null }, uLattice: noiseTable(), uFine: { value: high ? 1 : 0 },
    };
    lush.k = high ? 1 : .55; this.bake = new MaterialBake(renderer, high ? 512 : 256, high ? 2 : 1); this.own.push(this.bake); U.uPbr.value = this.bake.target.texture;
    const mat = (p: THREE.ShaderMaterialParameters) => { const m = new THREE.ShaderMaterial({ uniforms: U, ...p }); this.own.push(m); return m; };
    this.mats = {
      fill: mat({ vertexShader: HOUSE_VERT, fragmentShader: HOUSE_FRAG, side: THREE.DoubleSide }), hull: mat({ vertexShader: HULL_VERT, fragmentShader: INK_FRAG, side: THREE.BackSide }), edge: mat({ vertexShader: EDGE_VERT, fragmentShader: EDGE_FRAG, side: THREE.DoubleSide }), decal: mat({ vertexShader: HOUSE_VERT, fragmentShader: HOUSE_FRAG, defines: { DECAL: '' }, side: THREE.DoubleSide }),
      glass: mat({ vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, transparent: true, depthWrite: false }), depth: mat({ uniforms: { uBones: U.uBones, uTime: U.uTime, uHop: U.uHop, uHopY: U.uHopY }, vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide }), first: mat({ uniforms: { uBones: U.uBones, uTime: U.uTime, uHop: U.uHop, uHopY: U.uHopY }, vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), halo: mat({ vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    };
    { const g = new THREE.PlaneGeometry(.01, .01), s = new THREE.Scene(); for (const m of Object.values(this.mats)) s.add(new THREE.Mesh(g, m)); renderer.compile(s, new THREE.Camera()); g.dispose(); }   // starts compiling now, while the rooms are being built
  }

  /* ================= things in the way ================= */
  private readonly veil = { boxes: [] as number[][][], solids: [] as Float32Array[], hides: [] as boolean[], turn: 0, k: new Float32Array(1).fill(1), on: false, meshes: [] as { x: THREE.Mesh; plain: THREE.Material; soft: THREE.Material }[], last: new THREE.Vector3() }; private readonly ahead = new THREE.Vector3();
  /** Trees, bushes and posts never stop the third-person camera. What it dives into dissolves, and so does what really covers a good part of him; what stands beside or behind him stays as it is. */
  unveil(camera: THREE.Vector3, him: THREE.Vector3, dt: number): void {
    const V = this.veil, out = 1 - Math.exp(-14 * dt), back = 1 - Math.exp(-4.5 * dt), ahead = this.ahead.copy(camera).sub(V.last); if (dt > .001) ahead.multiplyScalar(.13 / dt).clampLength(0, 2.4); else ahead.set(0, 0, 0); ahead.add(camera); V.last.copy(camera); let on = false; const fresh = V.turn++ % 3 === 0 || !dt;   // `ahead` is where the camera will be in a moment
    const c = [camera.x, camera.y, camera.z], lx = him.x - camera.x, lz = him.z - camera.z, l = Math.hypot(lx, lz) || 1;
    V.boxes.forEach((parts, i) => {
      const was = V.k[i + 1], grow = was < .9 ? .16 : 0; let to = 1;
      if (fresh) { let n = 0; for (const [up, side] of SPOTS) { const d = [lx - lz / l * side, him.y + up - camera.y, lz + lx / l * side]; if (parts.some(q => across(q, c, d)) && strikes(V.solids[i], c, d)) n++; } V.hides[i] = n >= (V.hides[i] ? 2 : 4); } if (V.hides[i]) to = .16;
      for (const q of parts) { if (inBox(q, camera, .10)) { to = -1; break; } if (inBox(q, camera, .32 + grow) || inBox(q, ahead, .24 + grow)) to = 0; }
      let k = to < 0 || !dt ? Math.max(0, to) : was + (to - was) * (to < was ? out : back); if (Math.abs(k - to) < .01) k = Math.max(0, to); V.k[i + 1] = k; if (k < 1) on = true;
    });
    if (on !== V.on) { V.on = on; for (const m of V.meshes) m.x.material = on ? m.soft : m.plain; }
  }

  /** For the warm-up: the garden as it is drawn while something in it dissolves, whether anything does or not. */
  dissolve(on: boolean): void { for (const m of this.veil.meshes) m.x.material = on || this.veil.on ? m.soft : m.plain; }

  /** The slow part: every room, wall and cushion. */
  build(): void {
    const U = this.uniforms, key = U.uKey.value as THREE.Vector3, M = this.mats;
    const b = new MeshBatch(lampSampler), o: Build = { b, col: this.collisions, uv: this.atlas.uv, seats: this.seats, add: i => this.interactables.push(i) };
    b.begin('outside'); buildIsland(b); b.begin('shell'); this.shell(o); b.begin('living'); living(o); b.begin('projects'); projectsRoom(o); b.begin('achievements'); gallery(o, skills.length); b.begin('gaming'); arcade(o); b.begin('garage'); garage(o); b.begin('outside'); garden(o, seeded(5)); switches(o); this.veil.boxes = b.veils; this.veil.solids = b.solids; U.uVeil = { value: this.veil.k = new Float32Array((b.veils.length + 4) & ~3).fill(1) }; this.raw = { batch: b, index: b.fill.idx };

    b.sortFrontToBack([Math.sin(CAMERA_AZIMUTH) * Math.cos(CAMERA_PITCH), Math.sin(CAMERA_PITCH), Math.cos(CAMERA_AZIMUTH) * Math.cos(CAMERA_PITCH)]);
    const geo = <T extends THREE.BufferGeometry>(g: T): T => { this.own.push(g); return g; };
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number, scene: THREE.Object3D = this.group) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; x.matrixAutoUpdate = false; scene.add(x); return trim(x); };
    const fill = this.fillGeo = geo(group(MeshBatch.geometry(b.fill))), hull = geo(group(MeshBatch.geometry(b.hull), b.zones.map(z => z.hull), true));
    this.whole.push(add(fill, M.fill, 0), add(hull, M.hull, 0), add(geo(b.edgeGeometry()), M.edge, 0), add(geo(MeshBatch.geometry(b.decals)), M.decal, 0));
    this.whole.push(add(fill, M.first, -5)); add(geo(MeshBatch.geometry(b.glass)), M.glass, 19);
    add(fill, M.depth, 0, this.shadowScene);
    { const g = geo(new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(HALOS.flatMap(l => l.at)), 3)); g.setAttribute('aHalo', new THREE.InstancedBufferAttribute(new Float32Array(HALOS.flatMap(l => l.look)), 4)); g.instanceCount = HALOS.length; add(g, M.halo, 20); }
    this.tv.mesh.position.set(-.05, 1.29, -2.60); this.group.add(this.tv.mesh);
    this.contactShade(); this.castShade(b, fill); for (const s of ['front', ...DOORS.map(d => d.id)]) this.collisions.setEnabled('door-' + s, true);
    this.shadowCam.up.copy(key).cross(new THREE.Vector3(1, 0, 0).addScaledVector(key, -key.x)).normalize(); this.shadowCam.position.copy(key).multiplyScalar(45).add(new THREE.Vector3(.6, 0, -.6)); this.shadowCam.lookAt(.6, 0, -.6); this.shadowCam.updateMatrixWorld(); this.poseBones(0); this.light();
  }

  /* ================= the roof ================= */
  /** Builds the lid the first time it is wanted, so nobody waits for a roof they never see. */
  prepareRoof(): void {
    if (this.lid.length) return; this.gates = PORTALS.map(p => { const flat = p.box[5] - p.box[2] < .3, at = flat ? (p.box[2] + p.box[5]) / 2 : (p.box[0] + p.box[3]) / 2, r = ROOMS[p.a as keyof typeof ROOMS]; return { a: p.a, b: p.b, id: p.id, box: p.box, shut: p.shut, flat, at, side: Math.sign((flat ? r.z0 + r.z1 : r.x0 + r.x1) / 2 - at), door: this.doors.find(d => d.def.id === p.id) ?? null }; });
    const b = new MeshBatch(lampSampler); b.bone = BONE.ROOF; this.blocks = buildRoof(b); const M = this.mats;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number, scene: THREE.Object3D = this.group) => { if (!this.own.includes(g)) this.own.push(g); const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; x.matrixAutoUpdate = false; x.visible = false; scene.add(x); this.lid.push(x); };
    const fill = group(MeshBatch.geometry(b.fill), b.zones.map(z => z.fill)), hull = group(MeshBatch.geometry(b.hull), b.zones.map(z => z.hull), true); this.split(b, fill, hull, null, m => this.lid.push(m)); add(MeshBatch.geometry(b.glass), M.glass, 19); add(fill, M.depth, 0, this.shadowScene);
    const raw = this.raw!, [f, h, , d] = this.whole.map(m => m.geometry), plain = new THREE.BufferGeometry(); for (const k in f.attributes) plain.setAttribute(k, f.attributes[k]); plain.setIndex(new THREE.BufferAttribute(new Uint32Array(raw.index), 1)); this.own.push(plain); group(plain, raw.batch.zones.map(z => z.fill)); this.split(raw.batch, plain, h, d); this.raw = null;
    const soft = new Map<THREE.Material, THREE.ShaderMaterial>(); for (const { name, mesh } of this.zones) if (name === 'garden') { const p = mesh.material as THREE.ShaderMaterial; let s = soft.get(p); if (!s) { s = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: p.vertexShader, fragmentShader: p.fragmentShader, side: p.side, defines: { ...p.defines, VEIL: this.veil.k.length } }); soft.set(p, s); this.own.push(s); } this.veil.meshes.push({ x: mesh, plain: p, soft: s }); }
    { const g = new THREE.PlaneGeometry(.01, .01), s = new THREE.Scene(); for (const m of soft.values()) s.add(new THREE.Mesh(g, m)); this.renderer.compile(s, new THREE.Camera()); g.dispose(); }   // ready before the first tree gets in the way
    this.furnitureBlocks(); this.blocks.push(...this.farBlocks); this.syncBlocks();
  }
  /** One small mesh per zone and material. They share the big buffers and only differ in the stretch they draw. */
  private split(b: MeshBatch, fill: THREE.BufferGeometry, hull: THREE.BufferGeometry, decal: THREE.BufferGeometry | null, each?: (m: THREE.Mesh) => void): void {
    const ahead = new THREE.BufferGeometry(); for (const k of ['position', 'aMeta']) ahead.setAttribute(k, fill.attributes[k]); ahead.setIndex(fill.index); const first: HouseBuilder['first'][number] = { mesh: new THREE.Mesh(ahead, this.mats.first), parts: [] }; { const q = trim(first.mesh); q.frustumCulled = false; q.matrixAutoUpdate = false; q.visible = false; q.renderOrder = -5; this.own.push(ahead); this.group.add(q); this.first.push(first); }
    const runs = new Map<THREE.Material, { name: string; mesh: THREE.Mesh; from: number; to: number }[]>(), Z = b.zones, M = this.mats, put = (name: string, g: THREE.BufferGeometry, m: THREE.Material) => { const x = trim(new THREE.Mesh(g, m)); x.frustumCulled = false; x.matrixAutoUpdate = false; x.visible = false; this.own.push(g); this.group.add(x); this.zones.push({ name, mesh: x }); each?.(x); return x; };
    Z.forEach((z, i) => {
      const n = Z[i + 1], part = (g: THREE.BufferGeometry, from: number, to: number, m: THREE.Material) => { if (to <= from) return; const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setDrawRange(from, to - from); const x = put(z.name, q, m); if (m === M.fill) first.parts.push({ name: z.name, x, from, to }); if (z.name in ROOMS) { const l = runs.get(m); if (l) l.push({ name: z.name, mesh: x, from, to }); else runs.set(m, [{ name: z.name, mesh: x, from, to }]); } };
      part(fill, z.fill, n?.fill ?? fill.index!.count, M.fill); part(hull, z.hull, n?.hull ?? hull.index!.count, M.hull); if (decal) part(decal, z.decal, n?.decal ?? decal.index!.count, M.decal); const e0 = z.edge, e1 = n?.edge ?? b.edgeMeta.length / 4; if (e1 > e0) put(z.name, b.edgeGeometry(e0, e1), M.edge);
    }); this.runs.push(...runs.values());
  }
  /** Draw the house as zones (third-person view) or in one piece (dollhouse). */
  setZones(on: boolean): void { this.zoned = on; for (const m of this.whole) m.visible = !on; this.tv.mesh.visible = true; for (const z of this.zones) z.mesh.visible = on || (this.roofOn && (z.name === 'lid' || z.name === 'roof')); this.layFirst(); }
  /** Which stretch of the house is worth drawing ahead: from the first zone in sight to the last. What is dissolving has holes, so it has to wait, and so has the little that comes after it. */
  private layFirst(inside = false): void { for (const { mesh, parts } of this.first) { let a = Infinity, b = -1; if (this.zoned && !(inside && parts[0]?.name !== 'outside' /* under the roof it hides nothing */)) { const stop = this.veil.on ? parts.find(p => p.name === 'garden')?.from ?? Infinity : Infinity; for (const p of parts) if (p.x.visible && p.from < stop) { a = Math.min(a, p.from); b = Math.max(b, p.to); } } mesh.visible = b > a; if (b > a) mesh.geometry.setDrawRange(a, b - a); } }
  /** Pictures and letters are only a few triangles in each room: all of them in one go, from the first room in sight to the last. What is behind a wall stays behind it. */
  private joinSigns(): void { const l = this.signs ??= this.zones.filter(z => z.name !== 'garden' && z.mesh.material === this.mats.decal).map(z => { const r = z.mesh.geometry.drawRange; return { mesh: z.mesh, from: r.start, to: r.start + r.count }; }).sort((p, q) => p.from - q.from); let head: typeof l[number] | null = null; for (const r of l) { if (!r.mesh.visible) continue; if (!head) { head = r; r.mesh.geometry.setDrawRange(r.from, r.to - r.from); } else { r.mesh.visible = false; head.mesh.geometry.setDrawRange(head.from, r.to - head.from); } } }
  private signs: { mesh: THREE.Mesh; from: number; to: number }[] | null = null;
  /** Leaves out every room that cannot be seen from here: only what shows through a door, a pane or a window in view is drawn, and through one opening only as much as fits in it. Returns whether the garden is in sight. */
  cull(camera: THREE.PerspectiveCamera): boolean {
    if (!this.zoned) return true; const c = camera.position, here: string = c.y < CEIL ? roomAt(c.x, c.z) : 'outside', { seen, todo } = this, vp = this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); seen.clear(); seen.set(here, [-1, -1, 1, 1]); todo.length = 0; todo.push(here); let steps = 0;
    while (todo.length && steps++ < 60) { const at = todo.pop()!, view = seen.get(at)!; for (const g of this.gates) {
      const to = g.a === at ? g.b : g.b === at ? g.a : null; if (!to || to === here || ((g.flat ? c.z : c.x) - g.at) * g.side * (at === g.a ? 1 : -1) < -.2) continue;   // a wall is only ever looked through from the near side
      const shut = g.id === 'gate' ? this.gate.k === 0 : g.door && !g.door.open && Math.abs(g.door.angle) < .004, q = this.shows(shut ? g.shut! : g.box, vp, view); if (!q) continue;
      const old = seen.get(to); if (old && old[0] <= q[0] && old[1] <= q[1] && old[2] >= q[2] && old[3] >= q[3]) continue; seen.set(to, old ? [Math.min(old[0], q[0]), Math.min(old[1], q[1]), Math.max(old[2], q[2]), Math.max(old[3], q[3])] : q); todo.push(to); } }
    for (const z of this.zones) { const on = z.name === 'shell' || z.name === 'lid' || seen.has(z.name === 'roof' || z.name === 'garden' ? 'outside' : z.name); z.mesh.visible = on; z.mesh.renderOrder = z.name === here ? 0 : z.name === 'shell' ? .1 : z.name === 'lid' ? .15 : z.name === 'outside' ? .4 : z.name === 'garden' ? .35 : z.name === 'roof' ? .25 : .3; } for (const l of this.runs) { let head: typeof l[number] | null = null, end = -1; for (const r of l) { r.mesh.geometry.setDrawRange(r.from, r.to - r.from); if (!r.mesh.visible || r.name === here) { head = null; continue; } if (head && end === r.from) { r.mesh.visible = false; head.mesh.geometry.setDrawRange(head.from, r.to - head.from); } else head = r; end = r.to; } }
    this.tv.mesh.visible = seen.has('living') && c.x < 40;
    const north = c.z < -46; if (c.x > 34 || north) for (const z of this.zones) if (z.name in ROOMS && z.mesh.material !== this.mats.fill) z.mesh.visible = false;   // ink inside the rooms is too fine to see through a window from the bridge
    if (c.x > 54 || north) { const near = this.pyramid.setFromProjectionMatrix(vp).intersectsSphere(this.whereItIs); for (const z of this.zones) if (z.mesh.material !== this.mats.fill || !near || z.name in ROOMS || z.name === 'lid') z.mesh.visible = false; }   // from the race track it is a small house on the horizon: shapes are enough
    this.joinSigns(); this.layFirst(here !== 'outside'); return seen.has('outside');
  }
  private readonly pyramid = new THREE.Frustum(); private readonly whereItIs = new THREE.Sphere(new THREE.Vector3(2, 1, 1), 34);
  /** Can this spot be seen from the camera? Only says no for rooms that were left out. */
  sees(x: number, z: number): boolean { return !this.zoned || this.seen.has(roomAt(x, z)); }
  /** Something that casts a shadow has moved. */
  touchShadow(): void { this.shadowDirty = true; }
  get bikeDecals(): BikeDecals { const { plate, bikename: name, bikedash: dash } = this.atlas.uv; return { plate, name, dash }; }
  /** How high he may jump before his head meets the top of a doorway. */
  headroom(x: number, z: number): number { for (const d of DOORS) if (Math.abs((d.axis === 'x' ? z : x) - d.at) < .34 && Math.abs((d.axis === 'x' ? x : z) - d.c) < .8) return DOOR_H - 1.78; if (Math.abs(x - GATE.x) < .36 && z > GATE.z0 - .2 && z < GATE.z1 + .2) return GATE.h - 1.78; return 9; }
  /** The part of `view` (a piece of the screen, from -1 to 1) that an opening covers, or null. */
  private shows(b: number[], vp: THREE.Matrix4, view: number[]): number[] | null {
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9, front = false, back = false; const v = this.corner; for (let i = 0; i < 8; i++) { v.set(i & 1 ? b[3] + .05 : b[0] - .05, i & 2 ? b[4] + .05 : b[1] - .05, i & 4 ? b[5] + .05 : b[2] - .05, 1).applyMatrix4(vp); if (v.w < .08) { back = true; continue; } front = true; const x = v.x / v.w, y = v.y / v.w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (!front) return null; const q = back ? view.slice() : [Math.max(view[0], x0), Math.max(view[1], y0), Math.min(view[2], x1), Math.min(view[3], y1)]; return q[0] < q[2] && q[1] < q[3] ? q : null;
  }
  /** Tall furniture stops the camera too. Its height is read from the finished model. */
  private furnitureBlocks(): void {
    const P = this.fillGeo!.attributes.position.array as Float32Array, cell = .5, W = 90, D = 76, grid = new Map<number, number[]>(); for (let i = 0; i < P.length; i += 3) { const y = P[i + 1]; if (y < .9 || y > 2.3) continue; const k = Math.floor((P[i] + 22) / cell) + W * Math.floor((P[i + 2] + 19) / cell), l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); }
    for (const c of this.collisions.colliders) { if (c.id?.startsWith('door') || c.id === 'gate' || c.id === 'bike' || c.x1 - c.x0 < .2 || c.z1 - c.z0 < .2 || inGarden((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2)) continue; let h = 0; for (let j = Math.floor((c.z0 + 19) / cell); j <= Math.floor((c.z1 + 19) / cell); j++) for (let i = Math.floor((c.x0 + 22) / cell); i <= Math.floor((c.x1 + 22) / cell); i++) for (const v of grid.get(i + W * j) ?? []) if (P[v] >= c.x0 - .04 && P[v] <= c.x1 + .04 && P[v + 2] >= c.z0 - .04 && P[v + 2] <= c.z1 + .04 && P[v + 1] > h) h = P[v + 1]; void D; if (h > 1.2) this.blocks.push({ x0: c.x0, y0: 0, z0: c.z0, x1: c.x1, y1: h, z1: c.z1, on: true, wall: false }); }
  }
  /** Doors only stop the camera while they are shut. */
  private syncBlocks(): void { for (const b of this.blocks) if (b.id) b.on = b.id === 'gate' ? !this.gate.open : !this.doors.find(d => 'door-' + d.def.id === b.id)!.open; }
  setRoof(on: boolean, instant = false): void {
    if (on) this.prepareRoof(); this.roofOn = on; if (on) for (const m of this.lid) m.visible = true;
    if (instant) { this.roofK = on ? 1 : 0; for (const m of this.lid) m.visible = on; if (on) this.poseBones(0); WALLS.forEach((_, i) => { if (on) this.wallY[i] = this.wallV[i] = 0; }); } this.shadowDirty = true; this.light();
  }
  /** 0: lifted away, 1: closed. */
  get roofClosed(): number { return this.roofK; }

  /** Real pictures and fonts, painted into the atlas when they arrive. */
  async load(onProgress?: () => void): Promise<void> { await Promise.all([this.atlas.load().then(onProgress), this.tv.load().then(onProgress)]); }

  /* ================= building the shell ================= */
  private shell(o: Build): void {
    const { b, col } = o, T = WALL_T, H = WALL_H, base = -.10;
    for (const id of Object.keys(FLOOR) as (keyof typeof FLOOR)[]) { const r = ROOMS[id], [c, fx] = FLOOR[id]; b.slab(r.x0, r.z0, r.x1, r.z1, 0, { c, fx, seg: .85 }); }
    const sideCols = (axis: 'x' | 'z', s: [RoomId, RoomId]): Partial<Record<'px' | 'nx' | 'pz' | 'nz', string>> => axis === 'x' ? { nz: WALL_COL[s[0]], pz: WALL_COL[s[1]] } : { nx: WALL_COL[s[0]], px: WALL_COL[s[1]] };
    const wall = (axis: 'x' | 'z', at: number, from: number, to: number, y0: number, h: number, sides: [RoomId, RoomId]) => { const l = to - from, c = (from + to) / 2, k = { c: CUT, top: CUT, ...sideCols(axis, sides), seg: .8 }; if (axis === 'x') b.box(l, h, T, c, y0, at, k); else b.box(T, h, l, at, y0, c, k); };
    /** The same with windows in it: laid in pieces without ink, then outlined as one. */
    const pierced = (axis: 'x' | 'z', at: number, from: number, to: number, y0: number, h: number, sides: [RoomId, RoomId], holes: WallWindow[]) => {
      const k = { c: CUT, top: CUT, ...sideCols(axis, sides), seg: .8, ink: 'none' as const, bottom: true }, put = (p: number, q: number, y: number, e: number) => { const l = q - p, c = (p + q) / 2; if (axis === 'x') b.box(l, e - y, T, c, y, at, k); else b.box(T, e - y, l, at, y, c, k); }, top = y0 + h; let a = from;
      for (const v of [...holes].sort((m, n) => m.c - n.c)) { const l = v.c - v.w / 2, r = v.c + v.w / 2; put(a, l, y0, top); put(l, r, y0, v.y); put(l, r, v.y + v.h, top); a = r; } put(a, to, y0, top);
      const P = (u: number, y: number, s: number) => axis === 'x' ? [u, y, at + s * T / 2] : [at + s * T / 2, y, u]; for (const y of [y0, top]) b.polyline([P(from, y, -1), P(to, y, -1), P(to, y, 1), P(from, y, 1)], true); for (const u of [from, to]) for (const s of [-1, 1]) b.polyline([P(u, y0, s), P(u, top, s)]);
    };
    const skirt = (axis: 'x' | 'z', at: number, from: number, to: number) => { const l = to - from, c = (from + to) / 2; if (axis === 'x') b.box(l, .13, T + .05, c, 0, at, { c: TRIM, ink: 'thin' }); else b.box(T + .05, .13, l, at, 0, c, { c: TRIM, ink: 'thin' }); };
    const solid = (axis: 'x' | 'z', at: number, from: number, to: number) => axis === 'x' ? col.addRect(from, at - T / 2, to, at + T / 2) : col.addRect(at - T / 2, from, at + T / 2, to);
    const split = (axis: 'x' | 'z', at: number, from: number, to: number, fn: (a: number, b: number) => void) => { let a = from; const gaps = DOORS.filter(d => d.axis === axis && d.at === at && d.c > from && d.c < to).map(d => d.c).concat(axis === 'z' && at === GATE.x && (GATE.z0 + GATE.z1) / 2 > from && (GATE.z0 + GATE.z1) / 2 < to ? [NaN] : []); for (const g of gaps) { if (Number.isNaN(g)) { fn(a, GATE.z0); a = GATE.z1; } else { fn(a, g - DOOR_W / 2); a = g + DOOR_W / 2; } } fn(a, to); };
    // interior walls: each on its own bone, so it can sink out of the way
    WALLS.forEach((w, i) => { split(w.axis, w.at, w.from, w.to, (a, e) => { b.withBone(BONE.WALL + i, () => wall(w.axis, w.at, a, e, base, H - base, w.sides)); skirt(w.axis, w.at, a, e); solid(w.axis, w.at, a, e); }); });
    // outer walls: north and west stand full height, south and east stay low so the camera can see in
    const outer: ['x' | 'z', number, number, number, number, [RoomId, RoomId]][] = [
      ['x', -11, -13.08, 13.08, H, ['outside', 'projects']], ['z', -13, -10.92, 5.58, H, ['outside', 'gaming']], ['x', 5.5, -12.92, -5.58, WALL_LOW, ['gaming', 'outside']], ['x', 8, -5.58, 5.58, WALL_LOW, ['living', 'outside']], ['x', 6.5, 5.58, 13.08, WALL_LOW, ['garage', 'outside']], ['z', 13, -10.92, 6.42, WALL_LOW, ['achievements', 'outside']],
    ];
    for (const [axis, at, from, to, h, sides] of outer) split(axis, at, from, to, (a, e) => {
      const cut = axis === 'x' && at === -11 ? [-.5] : axis === 'z' && Math.abs(at) === 13 ? [-3] : []; let p = a;                         // paint changes where one room ends and the next begins
      for (const q of [...cut.filter(c => c > a && c < e), e]) { const mid = (p + q) / 2, room = axis === 'x' ? roomAt(mid, at + (at < 0 ? .5 : -.5)) : roomAt(at + (at < 0 ? .5 : -.5), mid), s: [RoomId, RoomId] = sides[0] === 'outside' ? ['outside', room] : [room, 'outside']; const holes = WINDOWS.filter(v => v.axis === axis && v.at === at && v.c > p && v.c < q); if (holes.length) pierced(axis, at, p, q, base, h - base, s, holes); else wall(axis, at, p, q, base, h - base, s); p = q; }
      skirt(axis, at, a, e); solid(axis, at, a, e);
    });
    // door frames, leaves and signs
    DOORS.forEach((d, i) => {
      const ry = d.axis === 'x' ? 0 : -Math.PI / 2, x = d.axis === 'x' ? d.c : d.at, z = d.axis === 'x' ? d.at : d.c, leaf = ['#4f8a8b', '#b8434a', '#6d58b0', '#c98a3a', '#3f7d6a'][i], hi = ['#6aa6a5', '#d0605f', '#8873c9', '#dda456', '#5a9a85'][i];
      b.at(x, 0, z, ry, () => {
        for (const s of [-1, 1]) b.box(.11, DOOR_H + .02, T + .12, s * (DOOR_W / 2 + .015), 0, 0, { c: TRIM, fx: FX.GRAIN }); b.box(DOOR_W + .30, .30, T + .16, 0, DOOR_H + .02, 0, { c: TRIM, fx: FX.GRAIN }); b.box(DOOR_W - .06, .012, T + .04, 0, 0, 0, { c: TRIM, ink: 'none' });
        b.decal(1.30, .235, 0, DOOR_H + .17, T / 2 + .086, o.uv[`door-${d.id}-1`], .22); b.at(0, 0, 0, Math.PI, () => b.decal(1.30, .235, 0, DOOR_H + .17, T / 2 + .086, o.uv[`door-${d.id}-0`], .22));
        b.withBone(BONE.DOOR + i, () => {
          const w = DOOR_W - .13, k = { c: leaf, fx: FX.GRAIN, seg: .7, ink: 'none' as const, bottom: true }, fy = FLAP.y, fh = FLAP.h, side = (w - FLAP.w) / 2, D = .0275, top = DOOR_H - .015;   // boards round the hole for the cat flap, and round a real pane of glass
          b.box(w, fy - .015, .055, 0, .015, 0, k); { const { w: pw, h: ph, y: py } = DOOR_PANE, rim = { c: hi, ink: 'thin' as const, bottom: true }; b.box(w, py - fy - fh, .055, 0, fy + fh, 0, k); b.box(w, top - py - ph, .055, 0, py + ph, 0, k); for (const s of [-1, 1]) { b.box((w - pw) / 2, ph, .055, s * (w + pw) / 4, py, 0, k); b.box(.05, ph + .10, .085, s * (pw / 2 + .012), py - .05, 0, rim); } for (const y of [py - .05, py + ph]) b.box(pw - .026, .05, .085, 0, y, 0, rim); b.box(.028, ph, .034, 0, py, 0, { ...rim, ink: 'none' }); b.box(pw, .028, .034, 0, py + ph * .56, 0, { ...rim, ink: 'none' }); b.pane(pw, ph, 0, py + ph / 2, 0); } for (const s of [-1, 1]) b.box(side, fh, .055, s * (FLAP.w + side) / 2, fy, 0, k); for (const s of [-1, 1]) { b.polyline([[-w / 2, .015, s * D], [w / 2, .015, s * D], [w / 2, top, s * D], [-w / 2, top, s * D]], true); b.edge(s * w / 2, .015, -D, s * w / 2, .015, D); b.edge(s * w / 2, top, -D, s * w / 2, top, D); }
          for (const s of [-1, 1]) { b.box(.032, fh + .032, .078, s * (FLAP.w / 2 + .010), fy, 0, { c: hi, ink: 'thin' }); } b.box(FLAP.w + .052, .032, .078, 0, fy + fh - .004, 0, { c: hi, ink: 'thin', bottom: true });
          b.withBone(BONE.FLAP + i, () => { b.box(FLAP.w - .018, fh - .012, .016, 0, fy + .004, 0, { c: '#f3e3c3', top: '#fff3d8', ink: 'thin', bottom: true }); for (const s of [-1, 1]) for (const [px, py, r] of [[0, .150, .034], [-.046, .200, .016], [-.017, .222, .017], [.017, .222, .017], [.046, .200, .016]]) b.at(px, fy + py - .02, s * .0075, 0, () => b.cyl(r, r, .003, 0, 0, 0, { c: '#8a5532', ink: 'none' }, 10), s * Math.PI / 2); });
          for (const s of [-1, 1]) { b.box(w - .30, .42, .014, 0, .50, s * .034, { c: hi, ink: 'thin' }); b.ball(.042, .042, .042, w / 2 - .11, .95, s * .075, { c: '#f2b93f', ink: 'hull' }, 0, 7); }
        });
      });
      const W = DOOR_W / 2; if (d.axis === 'x') { col.addRect(d.c - W, d.at - .09, d.c + W, d.at + .09, 'door-' + d.id); col.addRect(d.c - W - .1, d.at - .14, d.c - W + .03, d.at + .14); col.addRect(d.c + W - .03, d.at - .14, d.c + W + .1, d.at + .14); } else { col.addRect(d.at - .09, d.c - W, d.at + .09, d.c + W, 'door-' + d.id); col.addRect(d.at - .14, d.c - W - .1, d.at + .14, d.c - W + .03); col.addRect(d.at - .14, d.c + W - .03, d.at + .14, d.c + W + .1); }
      const spot: [number, number] = [x, z]; this.interactables.push({ id: 'door-' + d.id, kind: 'door', room: d.rooms[0], label: d.label, spot, r: 1.12, anchor: [x, 1.38, z], box: d.axis === 'x' ? [x - W, 0, z - .16, x + W, 2.36, z + .16] : [x - .16, 0, z - W, x + .16, 2.36, z + W], ref: d.id });
    });
    // roll-up gate: five panels, each on a bone, disappearing into the drum above
    const { x, z0, z1, h, panels } = GATE, w = z1 - z0, zc = (z0 + z1) / 2, ph = h / panels;
    for (const z of [z0 - .07, z1 + .07]) b.box(.30, h + .46, .16, x, 0, z, { c: TRIM, fx: FX.GRAIN }); b.box(.46, .42, w + .30, x - .04, h + .02, zc, { c: '#b98a4e', top: '#cfa266', fx: FX.GRAIN }); b.at(x, 0, zc, Math.PI / 2, () => b.decal(2.2, .36, 0, h + .23, .195, o.uv.gatesign, .25)); b.slab(x - .10, z0, x + .10, z1, .01, { c: '#8a8278' });
    for (let i = 0; i < panels; i++) b.withBone(BONE.GATE + i, () => {
      const look: Look = { c: i % 2 ? '#d9683f' : '#e07a4c', seg: .8 }, y = i * ph; if (i !== 3) { b.box(.07, ph - .012, w - .02, x, y + .006, zc, look); b.box(.085, .03, w - .10, x, y + ph * .5, zc, { c: '#b9502c', ink: 'none' }); }
      else { const lo = y + ph * .20, hh = ph * .60, ww = .58, bare: Look = { ...look, ink: 'none', bottom: true }; b.box(.07, lo - y - .006, w - .02, x, y + .006, zc, bare); b.box(.07, y + ph - .006 - lo - hh, w - .02, x, lo + hh, zc, bare); let a = z0 + .01; for (let k = 0; k <= 4; k++) { const c = z0 + w * (k + .5) / 4, e = k < 4 ? c - ww / 2 : z1 - .01; b.box(.07, hh, e - a, x, lo, (a + e) / 2, bare); a = c + ww / 2; if (k < 4) { b.at(x, 0, c, Math.PI / 2, () => b.pane(ww, hh, 0, lo + hh / 2, 0)); for (const s of [-1, 1]) b.polyline([[x + s * .036, lo, c - ww / 2], [x + s * .036, lo, c + ww / 2], [x + s * .036, lo + hh, c + ww / 2], [x + s * .036, lo + hh, c - ww / 2]], true, true); } }
        for (const s of [-1, 1]) b.polyline([[x + s * .035, y + .006, z0 + .01], [x + s * .035, y + .006, z1 - .01], [x + s * .035, y + ph - .006, z1 - .01], [x + s * .035, y + ph - .006, z0 + .01]], true); } if (i === 0) b.box(.13, .05, .40, x, .16, zc, { c: '#3a3038', ink: 'thin' }); });
    col.addRect(x - .10, z0, x + .10, z1, 'gate'); for (const z of [z0 - .07, z1 + .07]) col.add(x, z, .34, .20);
    this.interactables.push({ id: 'gate', kind: 'gate', room: 'garage', label: 'Garage door', spot: [x, zc], r: 1.75, anchor: [x, 1.55, zc], box: [x - .3, 0, z0, x + .3, h + .45, z1] });
    // wall lamps and the lights that hang with the walls
    const sconce = (id: string, lx: number, lz: number, ry: number, bone: number, y = 1.72) => b.withBone(bone, () => b.at(lx, y, lz, ry, () => { b.box(.12, .24, .04, 0, -.16, -.10, { c: '#5a3620', ink: 'thin' }); b.bar([[0, -.10, -.08], [0, -.12, .0]], .016, { c: '#8a6a3a', ink: 'none' }, 5); b.lathe([[0, -.13], [.055, -.13], [.105, -.05], [.10, .10], [.06, .15], [0, .15]], 0, 0, 0, { c: '#ffd88c', glow: .6, ink: 'hull', lamp: bulb(id) }, 10); b.lathe([[0, .14], [.085, .14], [.05, .19], [0, .20]], 0, 0, 0, { c: '#6b4226', ink: 'hull' }, 10); b.lathe([[0, -.165], [.045, -.16], [.07, -.115], [0, -.115]], 0, 0, 0, { c: '#6b4226', ink: 'hull' }, 10); }));
    sconce('liv-w1', -1.62, -2.78, 0, BONE.WALL + 1); sconce('liv-w2', 1.56, -2.78, 0, BONE.WALL + 2); sconce('liv-w3', -5.28, 5.35, Math.PI / 2, BONE.WALL + 5); sconce('liv-w4', 5.28, 5.6, -Math.PI / 2, BONE.WALL + 6); sconce('pro-w1', -8.42, -10.78, 0, 0); sconce('pro-w2', -4.50, -10.78, 0, 0); sconce('pro-w3', -12.78, -9.6, Math.PI / 2, 0, 1.85); sconce('gam-w1', -5.72, 1.6, -Math.PI / 2, BONE.WALL + 5); sconce('gar-w1', 5.72, 1.7, Math.PI / 2, BONE.WALL + 6);
    for (const s of SWITCHES) b.withBone(s.bone, () => b.at(s.x, 1.10, s.z, s.yaw, () => { b.box(.17, .24, .022, 0, 0, .010, { c: '#fbf3e1', ink: 'thin', bottom: true }); b.box(.075, .12, .026, 0, .06, .026, { c: '#f2b93f', ink: 'thin', bottom: true }); b.box(.055, .022, .008, 0, .185, .024, { c: '#ff9a3c', glow: .8, ink: 'none' }); }));
    b.withBone(BONE.WALL + 3, () => { b.box(5.7, .05, .12, 8.75, 2.22, -2.84, { c: '#3a3038', ink: 'thin' }); for (const lx of [6.9, 9.0, 11.0]) b.box(1.3, .035, .07, lx, 2.185, -2.82, { c: '#fff1c8', glow: .95, ink: 'none', lamp: bulb('gar-tubes') }); });
    // table lamp on the sideboard, floor lamp shade
    b.cyl(.08, .05, .20, 5.12, .67, .75, { c: '#3f8f8c', ink: 'hull' }, 9); b.cyl(.17, .11, .22, 5.12, .90, .75, { c: '#ffe0a0', glow: .75, ink: 'hull', lamp: bulb('liv-table') }, 12);
    b.withBone(BONE.LAMP, () => b.lathe([[.24, 0], [.25, .01], [.16, .32], [.15, .32]], 1.98, 1.40, 2.55, { c: '#ffd98c', glow: .8, ink: 'hull', lamp: bulb('liv-floor') }, 14));
    for (const v of WINDOWS) b.at(v.axis === 'x' ? v.c : v.at, 0, v.axis === 'x' ? v.at : v.c, outward(v), () => windowFrame(b, v.w, v.y, v.h));
  }

  /** A blurred plan of everything that stands on the floor: soft contact shade under the furniture and along the walls. */
  private contactShade(): void {
    const px = 9, x0 = -27, z0 = -23.5, w = 61, d = 55, W = w * px, D = d * px, a = new Float32Array(W * D), t = new Float32Array(W * D);
    for (const c of this.collisions.colliders) { if (c.id && !c.id.startsWith('seat')) continue; const i0 = Math.max(0, Math.round((c.x0 - x0) * px)), i1 = Math.min(W, Math.round((c.x1 - x0) * px)), j0 = Math.max(0, Math.round((c.z0 - z0) * px)), j1 = Math.min(D, Math.round((c.z1 - z0) * px)); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) a[j * W + i] = 1; }
    const blur = (r: number) => { for (let j = 0; j < D; j++) { let s = 0; for (let i = -r; i < W; i++) { if (i + r < W) s += a[j * W + i + r]; if (i - r - 1 >= 0) s -= a[j * W + i - r - 1]; if (i >= 0) t[j * W + i] = s / (2 * r + 1); } } for (let i = 0; i < W; i++) { let s = 0; for (let j = -r; j < D; j++) { if (j + r < D) s += t[(j + r) * W + i]; if (j - r - 1 >= 0) s -= t[(j - r - 1) * W + i]; if (j >= 0) a[j * W + i] = s / (2 * r + 1); } } };
    blur(2); blur(2); blur(3); const u8 = new Uint8Array(W * D); for (let i = 0; i < u8.length; i++) u8[i] = Math.min(255, a[i] * 255); const tex = new THREE.DataTexture(u8, W, D, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true; this.own.push(tex);
    this.uniforms.uAO.value = tex; (this.uniforms.uAORect.value as THREE.Vector4).set(x0, z0, w, d);
  }

  /** What stands on the beach lies partly outside the reach of the shadow map. It never moves, so its shadows are painted on the sand once: everything flattened along the light on to the ground. */
  private castShade(b: MeshBatch, fill: THREE.BufferGeometry): void {
    const X0 = -28, Z0 = -25, W = 64, D = 58, px = this.high ? 32 : 16, k = KEY_LIGHT[0] / KEY_LIGHT[1], q = KEY_LIGHT[2] / KEY_LIGHT[1], P = b.fill.pos, from = b.fill.idx, idx: number[] = [], out = new Float32Array(P.length);
    for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; let h = groundAt(x, z), gx = x, gz = z; for (let n = 0; n < 2; n++) { gx = x - k * (y - h); gz = z - q * (y - h); h = groundAt(gx, gz); } out[i] = (gx - X0) / W * 2 - 1; out[i + 1] = (gz - Z0) / D * 2 - 1; out[i + 2] = y - h > .03 ? 0 : 1; }
    for (let i = 0; i < from.length; i += 3) { const a = from[i] * 3, c = from[i + 1] * 3, e = from[i + 2] * 3; if (b.fill.meta[from[i] * 4] || !onSand(P[a], P[a + 2]) || out[a + 2] + out[c + 2] + out[e + 2] > 1) continue; idx.push(from[i], from[i + 1], from[i + 2]); } void fill;
    const g = new THREE.BufferGeometry(); for (let i = 2; i < out.length; i += 3) out[i] = 0; g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setIndex(idx); const m = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', side: THREE.DoubleSide, depthTest: false, depthWrite: false }), x = new THREE.Mesh(g, m), s = new THREE.Scene(); x.frustumCulled = false; s.add(x);
    const rt = new THREE.WebGLRenderTarget(W * px, D * px, { format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), r = this.renderer, was = r.getRenderTarget(); r.setRenderTarget(rt); r.setClearColor(0x000000, 1); r.clear(true, false, false); r.render(s, new THREE.Camera()); r.setRenderTarget(was); g.dispose(); m.dispose(); this.own.push(rt); this.uniforms.uCast.value = rt.texture; (this.uniforms.uCastRect.value as THREE.Vector4).set(X0, Z0, W, D);
  }

  /* ================= doors, walls, trophies ================= */
  /** Swings a door away from whoever stands at (x,z). Returns the new state. */
  toggleDoor(id: string, x: number, z: number, open?: boolean): Door | null {
    const d = this.doors.find(q => q.def.id === id); if (!d) return null; const want = open ?? !d.open; if (want === d.open) return d;
    if (!want && Math.abs(x - this.doorX(d)) < .72 && Math.abs(z - this.doorZ(d)) < .72) return d;                                         // never shut it on him
    if (!want && this.pets.some(p => Math.abs(p.x - this.doorX(d)) < .55 && Math.abs(p.z - this.doorZ(d)) < .55)) return d;                              // nor on the cat
    d.open = want; if (want) { d.side = (d.def.axis === 'x' ? z - d.def.at : d.def.at - x) >= 0 ? 1 : -1; d.opened = true; } d.target = want ? d.side * Math.PI / 2 : 0; this.collisions.setEnabled('door-' + id, !want); this.syncBlocks(); return d;
  }
  doorX(d: Door): number { return d.def.axis === 'x' ? d.def.c : d.def.at; }
  doorZ(d: Door): number { return d.def.axis === 'x' ? d.def.at : d.def.c; }
  toggleGate(x: number, z: number, open = !this.gate.open): boolean { if (!open && Math.abs(x - GATE.x) < .7 && z > GATE.z0 - .4 && z < GATE.z1 + .4) return this.gate.open; this.gate.open = open; if (open) { this.gate.opened = true; this.collisions.setEnabled('gate', false); } else this.collisions.setEnabled('gate', true); this.syncBlocks(); return open; }
  /** How many different doors have been opened so far, and whether the garage door was one of them. */
  get doorsOpened(): number { return this.doors.filter(d => d.opened).length + (this.gate.opened ? 1 : 0); }

  setAchievement(i: number, on: boolean, celebrate = false): void { (this.uniforms.uAch.value as Float32Array)[i + 1] = on ? 1 : 0; if (on && celebrate) this.trophyT[i] = 3.2; }
  setLightingMode(mode: 'day' | 'night', instant = false): void { this.nightT = mode === 'night' ? 1 : 0; if (instant) { this.night = this.nightT; this.light(); } }

  private light(dt = 0): void {
    const n = this.night, U = this.uniforms, mix = (a: number[], b: number[], u: string) => (U[u].value as THREE.Vector3).set(a[0] + (b[0] - a[0]) * n, a[1] + (b[1] - a[1]) * n, a[2] + (b[2] - a[2]) * n);
    mix([1.08, 1.02, .90], [.40, .46, .76], 'uKeyCol'); mix([.70, .63, .72], [.24, .26, .50], 'uShadeCol'); mix([.97, .78, .52], [.13, .12, .33], 'uHaze'); mix([.165, .10, .08], [.05, .04, .13], 'uInk');
    mix([.93, .84, .76], [.31, .28, .50], 'uRoomCol'); U.uRoof.value = this.roofK; this.lights.update(dt, n, this.roofK); U.uGlow.value = 1.0 + .06 * n; U.uHalo.value = .32 + .68 * n; U.uNight.value = n;
  }
  /** Lamplight at a point on the floor, for tinting the visitor. */
  sampleLamp(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    this.lights.sample(x, z, out); return out;
  }

  private poseBones(time: number): void {
    const B = this.bones, m = this.m;
    this.wallY.forEach((y, i) => B[BONE.WALL + i].makeTranslation(0, y, 0));
    this.doors.forEach((d, i) => { const h = d.def.c - this.hingeBox / 2 + .04, x = d.def.axis === 'x' ? h : d.def.at, z = d.def.axis === 'x' ? d.def.at : h; B[BONE.DOOR + i].makeTranslation(x, 0, z).multiply(m.makeRotationY(d.angle)).multiply(m.makeTranslation(-x, 0, -z)); });
    const ph = GATE.h / GATE.panels, k = this.gate.k; for (let i = 0; i < GATE.panels; i++) { const y = Math.min(i * ph + k * GATE.h, GATE.h + .04), s = Math.max(.001, Math.min(1, (GATE.h + .03 - y) / ph)); B[BONE.GATE + i].makeTranslation(0, y - i * ph * s, 0).multiply(m.makeScale(1, s, 1)); }
    { const H = this.uniforms.uHop.value as THREE.Vector4, i = this.trophyT.reduce((m, t, k) => t > (this.trophyT[m] ?? 0) ? k : m, -1), t = this.trophyT[i] ?? 0; if (i < 0) H.x = -1; else { const [x, , z] = trophyAt(i), e = Math.min(1, t); H.set(i + 1, x, z, (3.2 - t) * 6 * e); this.uniforms.uHopY.value = Math.abs(Math.sin((3.2 - t) * 4.2)) * .28 * e; } }   // the trophy he has just won dances
    B[BONE.ROOF].makeTranslation(0, this.roofOn ? 9 * (1 - this.roofK * this.roofK) : 9 * (1 - this.roofK) ** 2, 0);
    { const { bowls: q } = this, [fx, fz] = BOWLS.food, [wx, wz] = BOWLS.water, f = Math.max(.001, q.food), w = q.water > .02 ? .74 + .26 * q.water : .001, r = q.food > .02 ? .74 + .26 * q.food : .001; B[BONE.FOOD].makeTranslation(fx, .018, fz).multiply(m.makeScale(r, f, r)).multiply(m.makeTranslation(-fx, -.018, -fz)); B[BONE.WATER].makeTranslation(wx, -.034 * (1 - q.water) + (q.water > .02 ? .0008 * Math.sin(time * 2.3) : -.02), wz).multiply(m.makeScale(w, 1, w)).multiply(m.makeTranslation(-wx, 0, -wz)); }
    this.doors.forEach((d, i) => { const x = d.def.axis === 'x' ? d.def.c : d.def.at, z = d.def.axis === 'x' ? d.def.at : d.def.c, y = FLAP.y + FLAP.h - .012, a = this.flaps[i].a; B[BONE.FLAP + i].copy(B[BONE.DOOR + i]).multiply(m.makeTranslation(x, y, z)).multiply(d.def.axis === 'x' ? m.makeRotationX(a) : m.makeRotationZ(a)).multiply(m.makeTranslation(-x, -y, -z)); });
  }

  update(dt: number, time: number, room: RoomId): void {
    const U = this.uniforms; U.uTime.value = time; const low = this.roofOn ? [] : LOWERED[room]; let moved = false;
    const spring = (x: number, v: number, t: number, w: number): [number, number] => { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { v += (w * w * (t - x) - 1.75 * w * v) * h; x += v * h; } return Math.abs(t - x) < .0006 && Math.abs(v) < .004 ? [t, 0] : [x, v]; };
    for (let i = 0; i < WALLS.length; i++) { const t = low.includes(i) ? WALL_LOW - WALL_H : 0; if (this.wallY[i] !== t || this.wallV[i]) { [this.wallY[i], this.wallV[i]] = spring(this.wallY[i], this.wallV[i], t, 7.5); moved = true; } }
    for (const f of this.flaps) if (f.push) { f.a += (f.push - f.a) * (1 - Math.exp(-20 * dt)); f.v = 0; f.push = 0; } else if (f.a || f.v) { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { f.v -= (95 * f.a + 5.5 * f.v) * h; f.a += f.v * h; } if (Math.abs(f.a) < .004 && Math.abs(f.v) < .05) f.a = f.v = 0; }
    for (const d of this.doors) if (d.angle !== d.target || d.velocity) { [d.angle, d.velocity] = spring(d.angle, d.velocity, d.target, 8.5); moved = true; }
    const g = this.gate, gt = g.open ? 1 : 0; if (g.k !== gt) { g.k += Math.sign(gt - g.k) * Math.min(Math.abs(gt - g.k), dt / 1.35); moved = true; }
    { const t = this.roofOn ? 1 : 0; if (this.roofK !== t) { this.roofK += Math.sign(t - this.roofK) * Math.min(Math.abs(t - this.roofK), dt / .8); moved = true; if (!this.roofK) for (const m of this.lid) m.visible = false; } }
    for (let i = 0; i < this.trophyT.length; i++) if (this.trophyT[i] > 0) this.trophyT[i] = Math.max(0, this.trophyT[i] - dt);
    this.poseBones(time); if (moved) this.shadowDirty = true; this.night += (this.nightT - this.night) * (1 - Math.exp(-3.2 * dt)); if (Math.abs(this.night - this.nightT) < .002) this.night = this.nightT; this.light(dt);
    this.tv.update(dt, room === 'living');
  }
  resize(w: number, h: number, dpr: number, fov: number): void { const U = this.uniforms; (U.uRes.value as THREE.Vector2).set(w * dpr, h * dpr); U.uPx.value = Math.max(1, dpr); U.uInkPx.value = (h < 560 ? 1.0 : 1.35) * dpr; U.uUnitPx.value = 2 * Math.tan(fov * Math.PI / 360) / (h * dpr); }

  setShadowSize(size: number): void {
    if (this.shadowRT && this.shadowSize === size) return; this.shadowRT?.depthTexture?.dispose(); this.shadowRT?.dispose(); this.shadowSize = size; this.shadowRT = shadowTarget(size);
    this.uniforms.uShadow.value = this.shadowRT.depthTexture; (this.uniforms.uShCfg.value as THREE.Vector3).set(1 / (size || 1), 1024 / (size || 1024) * .0016 + .0005, size ? 1 : 0); this.shadowDirty = true;
  }
  /** The house's own shadow, redrawn only when a wall or door has moved. */
  renderShadow(renderer: THREE.WebGLRenderer): void {
    if (!this.shadowRT) this.setShadowSize(0); if (!this.shadowDirty) return; this.shadowDirty = false; const c = this.shadowCam; (this.uniforms.uShMat.value as THREE.Matrix4).multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    renderer.setRenderTarget(this.shadowRT); renderer.clear(); if (this.shadowSize) renderer.render(this.shadowScene, c); renderer.setRenderTarget(null);
  }
  dispose(): void { this.own.forEach(o => o.dispose()); this.atlas.dispose(); this.tv.dispose(); this.shadowRT?.depthTexture?.dispose(); this.shadowRT?.dispose(); this.group.removeFromParent(); }
}
