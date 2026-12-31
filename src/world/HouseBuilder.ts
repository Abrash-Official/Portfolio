import * as THREE from 'three';
import { MeshBatch, FX, hex } from './MeshBatch';
import type { LampSampler } from './MeshBatch';
import { Atlas } from './Atlas';
import { TvScreen } from './TvScreen';
import { CollisionSystem } from './CollisionSystem';
import { shadowTarget } from '../avatar/shaders';
import { buildIsland, seeded } from './Environment';
import type { Uniforms } from './Environment';
import { arcade, gallery, garage, garden, living, projectsRoom } from './furniture';
import type { Build, Interactable, SeatDef } from './furniture';
import { DEPTH_FRAG, DEPTH_VERT, EDGE_FRAG, EDGE_VERT, GLASS_FRAG, GLASS_VERT, HALO_FRAG, HALO_VERT, HOUSE_FRAG, HOUSE_VERT, HULL_VERT, INK_FRAG } from './shaders';
import { BONE, BOWLS, CAMERA_AZIMUTH, CAMERA_PITCH, CEIL, DOOR_H, DOOR_W, DOORS, FLAP, GATE, KEY_LIGHT, LOWERED, roomAt, ROOMS, WALL_COL, WALL_H, WALL_LOW, WALL_T, WALLS } from './layout';
import type { DoorDef, RoomId } from './layout';
import { buildRoof, PORTALS } from './roof';
import type { BikeDecals } from './superbike';
import type { Block } from './roof';
import { achievements, skills } from '../data/portfolioData';

export interface Door { def: DoorDef; open: boolean; angle: number; velocity: number; target: number; side: number; opened: boolean }
interface Lamp { x: number; y: number; z: number; ch: number; r: number; k: number; room: RoomId; halo?: number }

const FLOOR: Record<Exclude<RoomId, 'outside'>, [string, number]> = { living: ['#cd9459', FX.PLANKS], projects: ['#b98a5c', FX.PLANKS], achievements: ['#e3d3b4', FX.TILES], gaming: ['#544a80', FX.PLANKS], garage: ['#a9a49b', FX.CONCRETE] };
const TRIM = '#7a4a2b', CUT = '#5a3a26';
const LAMPS: Lamp[] = [
  { x: -1.62, y: 1.72, z: -2.78, ch: 0, r: 4.6, k: .62, room: 'living', halo: .85 }, { x: 1.56, y: 1.72, z: -2.78, ch: 0, r: 4.6, k: .62, room: 'living', halo: .85 }, { x: -5.28, y: 1.72, z: 5.35, ch: 0, r: 5.2, k: .80, room: 'living', halo: .85 }, { x: 5.12, y: 1.45, z: .75, ch: 0, r: 4.2, k: .55, room: 'living', halo: .75 }, { x: 5.28, y: 1.72, z: 5.6, ch: 0, r: 4.8, k: .60, room: 'living', halo: .80 },
  { x: 1.98, y: 1.58, z: 2.55, ch: 1, r: 5.6, k: 1.05, room: 'living', halo: 1.8 }, { x: -.05, y: 1.3, z: -2.2, ch: 3, r: 4.2, k: .60, room: 'living', halo: 2.6 },
  { x: -8.42, y: 1.72, z: -10.78, ch: 0, r: 7.0, k: .78, room: 'projects', halo: .85 }, { x: -4.50, y: 1.72, z: -10.78, ch: 0, r: 7.0, k: .78, room: 'projects', halo: .85 }, { x: -6.5, y: 1.25, z: -10.2, ch: 3, r: 3.0, k: .62, room: 'projects', halo: 1.7 }, { x: -11.1, y: 1.2, z: -5.4, ch: 3, r: 2.6, k: .42, room: 'projects', halo: 1.3 }, { x: -8.95, y: 1.2, z: -5.4, ch: 3, r: 2.6, k: .42, room: 'projects', halo: 1.3 }, { x: -1.95, y: 1.2, z: -5.4, ch: 3, r: 2.6, k: .42, room: 'projects', halo: 1.3 }, { x: -4.6, y: 2.2, z: -4.6, ch: 0, r: 5.6, k: .50, room: 'projects' }, { x: -12.8, y: 1.85, z: -9.6, ch: 0, r: 6.0, k: .62, room: 'projects', halo: .8 },
  ...[3.6, 5.8, 8.0, 9.9].map(x => ({ x, y: 2.15, z: -10.6, ch: 0, r: 5.8, k: .52, room: 'achievements' as RoomId, halo: .9 })), { x: 6.35, y: 1.9, z: -5.6, ch: 0, r: 5.2, k: .62, room: 'achievements' }, { x: .45, y: 1.7, z: -7.85, ch: 0, r: 4.2, k: .50, room: 'achievements' }, { x: 11.6, y: 1.6, z: -6, ch: 0, r: 4.8, k: .50, room: 'achievements' },
  { x: -12.7, y: 1.7, z: .95, ch: 2, r: 5.4, k: 1.0, room: 'gaming', halo: 2.9 }, { x: -12.7, y: 1.0, z: 3.6, ch: 2, r: 4.0, k: .55, room: 'gaming' }, { x: -11.35, y: 1.35, z: -1.8, ch: 3, r: 3.4, k: .70, room: 'gaming', halo: 1.7 }, { x: -9.35, y: 1.35, z: -1.8, ch: 2, r: 3.4, k: .70, room: 'gaming', halo: 1.7 }, { x: -5.72, y: 1.72, z: 1.6, ch: 0, r: 4.0, k: .50, room: 'gaming', halo: .8 },
  ...[6.9, 9.0, 11.0].map(x => ({ x, y: 2.2, z: -2.6, ch: 0, r: 6.4, k: .55, room: 'garage' as RoomId, halo: 1.1 })), { x: 12.6, y: 1.9, z: 3.3, ch: 0, r: 6.4, k: .70, room: 'garage' }, { x: 5.72, y: 1.72, z: 1.7, ch: 0, r: 5.4, k: .62, room: 'garage', halo: .8 },
  ...([[13.75, GATE.z0 - .75, 1.83], [13.75, GATE.z1 + .75, 1.83], [1.35, 9.3, 1.63], [-12.4, 7.4, 1.63]] as number[][]).map(([x, z, y]) => ({ x, y, z, ch: 0, r: 4.4, k: .85, room: 'outside' as RoomId, halo: 1.7 })),
];

const spill = (l: Lamp, x: number, y: number, z: number): number => { const d2 = (x - l.x) ** 2 + (y - l.y) ** 2 + (z - l.z) ** 2, q = Math.max(0, 1 - Math.sqrt(d2) / l.r); return l.k * q * (.30 + .85 * q) * 1.25; };
const lampSampler: LampSampler = (x, y, z, nx, ny, nz) => {
  const out: [number, number, number, number] = [0, 0, 0, 0]; if (y < -.6 || y > CEIL + .08) return out; const room = roomAt(x + nx * .14, z + nz * .14);
  for (const l of LAMPS) { if (l.room !== room) continue; const s = spill(l, x, y, z); if (!s) continue; const d = Math.hypot(l.x - x, l.y - y, l.z - z) || 1, f = ((l.x - x) * nx + (l.y - y) * ny + (l.z - z) * nz) / d; out[l.ch] += s * Math.max(.18, .45 + .55 * f); }
  for (let i = 0; i < 4; i++) out[i] = Math.min(1, out[i]); return out;
};

/** Well clear of the house: what stands here dissolves instead of stopping the camera. */
const inGarden = (x: number, z: number): boolean => [-.3, .3].every(a => [-.3, .3].every(b => roomAt(x + a, z + b) === 'outside'));
const inBox = (q: number[], p: THREE.Vector3, r: number): boolean => p.x > q[0] - r && p.x < q[3] + r && p.y > q[1] - r && p.y < q[4] + r && p.z > q[2] - r && p.z < q[5] + r;
/** Does the line from the camera to a point `up` above his feet pass through this box, grown by r? */
function across(q: number[], c: THREE.Vector3, him: THREE.Vector3, up: number, r: number): boolean {
  let t0 = 0, t1 = 1; const o = [c.x, c.y, c.z], e = [him.x, him.y + up, him.z]; for (let a = 0; a < 3; a++) { const d = e[a] - o[a] || 1e-9, m = (q[a] - r - o[a]) / d, n = (q[a + 3] + r - o[a]) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); if (t0 > t1) return false; } return true;
}

/** The dollhouse: five rooms, their furniture and doors, merged into a handful of draw calls and animated through rigid bones. */
export class HouseBuilder {
  readonly group = new THREE.Group(); readonly collisions = new CollisionSystem(); readonly interactables: Interactable[] = []; readonly seats: Record<string, SeatDef> = {};
  /** What is left in the cat's bowls, 0 to 1, and the cat flaps: angle, speed, and how far the cat is pushing. */ readonly bowls = { food: .85, water: .9 }; readonly flaps = DOORS.map(() => ({ a: 0, v: 0, push: 0 })); /** where the cat is, so that no door is shut on it */ readonly pet = { x: 0, z: 0 };
  readonly doors: Door[]; readonly gate = { open: false, k: 0, opened: false }; readonly tv: TvScreen; readonly uniforms: Uniforms;
  lampOn = true; night = 0; private nightT = 0; private lampK = 1;
  private readonly atlas: Atlas; private readonly own: { dispose(): void }[] = []; private readonly bones = Array.from({ length: BONE.COUNT }, () => new THREE.Matrix4());
  private readonly wallY = WALLS.map(() => 0); private readonly wallV = WALLS.map(() => 0); private readonly trophyT = achievements.map(() => 0);
  private shadowRT: THREE.WebGLRenderTarget | null = null; private shadowSize = 0; private readonly shadowCam = new THREE.OrthographicCamera(-23, 23, 20, -20, 1, 90); readonly shadowScene = new THREE.Scene(); private shadowDirty = true;
  /** Third-person view: walls up, ceilings and roof on. */ roofOn = false; blocks: Block[] = []; private readonly lid: THREE.Object3D[] = []; private roofK = 0; private fillGeo: THREE.BufferGeometry | null = null;
  /** The house cut into zones for the third-person view, where most of it is out of sight. */ private raw: { batch: MeshBatch; index: number[] } | null = null; private readonly whole: THREE.Mesh[] = []; private readonly zones: { name: string; mesh: THREE.Mesh }[] = []; private zoned = false; private readonly frustum = new THREE.Frustum(); private readonly box = new THREE.Box3(); private readonly seen = new Set<string>(); private readonly todo: string[] = []; private gates: { a: RoomId; b: RoomId; id?: string; box: THREE.Box3; door: Door | null }[] = [];
  private readonly m = new THREE.Matrix4(); private readonly hingeBox = DOOR_W - .05;

  readonly mats: Record<'fill' | 'hull' | 'edge' | 'decal' | 'glass' | 'depth' | 'halo', THREE.ShaderMaterial>;

  constructor(private readonly renderer: THREE.WebGLRenderer, high: boolean) {
    const aniso = Math.min(high ? 8 : 2, renderer.capabilities.getMaxAnisotropy()); this.atlas = new Atlas(high ? 1 : .5, aniso);
    this.doors = DOORS.map(def => ({ def, open: false, angle: 0, velocity: 0, target: 0, side: 1, opened: false })); this.tv = new TvScreen(aniso);
    const v3 = (h: string) => new THREE.Vector3(...hex(h)), key = new THREE.Vector3(...KEY_LIGHT).normalize();
    const U: Uniforms = this.uniforms = {
      uBones: { value: this.bones }, uTime: { value: 0 }, uKey: { value: key }, uKeyCol: { value: new THREE.Vector3() }, uShadeCol: { value: new THREE.Vector3() }, uRoomCol: { value: new THREE.Vector3() }, uRoof: { value: 0 }, uLampCol: { value: [new THREE.Vector3(1.22, .78, .38), new THREE.Vector3(1.05, .70, .36), new THREE.Vector3(.86, .32, .92), new THREE.Vector3(.30, .62, .82)] }, uLampOn: { value: new THREE.Vector4() },
      uShadow: { value: null }, uShMat: { value: new THREE.Matrix4() }, uShCfg: { value: new THREE.Vector3(1 / 2048, .0011, 0) }, uAO: { value: null }, uAORect: { value: new THREE.Vector4() }, uHaze: { value: new THREE.Vector3() }, uGlow: { value: 1 }, uAch: { value: new Float32Array(7) }, uAtlas: { value: this.atlas.texture },
      uPx: { value: 1 }, uUnitPx: { value: .001 }, uInkPx: { value: 1.3 }, uRes: { value: new THREE.Vector2(1, 1) }, uInk: { value: v3('#2a1a14') }, uHalo: { value: 0 }, uNight: { value: 0 },
    };
    const mat = (p: THREE.ShaderMaterialParameters) => { const m = new THREE.ShaderMaterial({ uniforms: U, ...p }); this.own.push(m); return m; };
    this.mats = {
      fill: mat({ vertexShader: HOUSE_VERT, fragmentShader: HOUSE_FRAG, side: THREE.DoubleSide }), hull: mat({ vertexShader: HULL_VERT, fragmentShader: INK_FRAG, side: THREE.BackSide }), edge: mat({ vertexShader: EDGE_VERT, fragmentShader: EDGE_FRAG, side: THREE.DoubleSide }), decal: mat({ vertexShader: HOUSE_VERT, fragmentShader: HOUSE_FRAG, defines: { DECAL: '' }, side: THREE.DoubleSide }),
      glass: mat({ vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, transparent: true, depthWrite: false }), depth: mat({ uniforms: { uBones: U.uBones, uTime: U.uTime }, vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide }), halo: mat({ vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    };
    { const g = new THREE.PlaneGeometry(.01, .01), s = new THREE.Scene(); for (const m of Object.values(this.mats)) s.add(new THREE.Mesh(g, m)); renderer.compile(s, new THREE.Camera()); g.dispose(); }   // starts compiling now, while the rooms are being built
  }

  /* ================= things in the way ================= */
  private readonly veil = { boxes: [] as number[][][], k: new Float32Array(1).fill(1), on: false, meshes: [] as { x: THREE.Mesh; plain: THREE.Material; soft: THREE.Material }[], last: new THREE.Vector3() };
  /** Trees, bushes and posts never stop the third-person camera. Whatever it dives into, or whatever comes between it and him, dissolves and comes back afterwards. */
  unveil(camera: THREE.Vector3, him: THREE.Vector3, dt: number): void {
    const V = this.veil, v = Math.min(18, camera.distanceTo(V.last) / Math.max(dt, .004)), near = .40 + v * .14, out = 1 - Math.exp(-14 * dt), back = 1 - Math.exp(-4.5 * dt); V.last.copy(camera); let on = false;
    V.boxes.forEach((parts, i) => {
      const was = V.k[i + 1], grow = was < .9 ? .16 : 0; let to = 1;
      for (const q of parts) { if (inBox(q, camera, .10)) { to = -1; break; } if (inBox(q, camera, near + grow)) to = 0; else if (to && (across(q, camera, him, 1.45, .10 + grow) || across(q, camera, him, .55, .06 + grow))) to = Math.min(to, .16); }
      let k = to < 0 || !dt ? Math.max(0, to) : was + (to - was) * (to < was ? out : back); if (Math.abs(k - to) < .01) k = Math.max(0, to); V.k[i + 1] = k; if (k < 1) on = true;
    });
    if (on !== V.on) { V.on = on; for (const m of V.meshes) m.x.material = on ? m.soft : m.plain; }
  }

  /** The slow part: every room, wall and cushion. */
  build(): void {
    const U = this.uniforms, key = U.uKey.value as THREE.Vector3, M = this.mats;
    const b = new MeshBatch(lampSampler), o: Build = { b, col: this.collisions, uv: this.atlas.uv, seats: this.seats, add: i => this.interactables.push(i) };
    b.begin('outside'); buildIsland(b); b.begin('shell'); this.shell(o); b.begin('living'); living(o); b.begin('projects'); projectsRoom(o); b.begin('achievements'); gallery(o, skills.length); b.begin('gaming'); arcade(o); b.begin('garage'); garage(o); b.begin('outside'); garden(o, seeded(5)); this.veil.boxes = b.veils; U.uVeil = { value: this.veil.k = new Float32Array(b.veils.length + 1).fill(1) }; this.raw = { batch: b, index: b.fill.idx };

    b.sortFrontToBack([Math.sin(CAMERA_AZIMUTH) * Math.cos(CAMERA_PITCH), Math.sin(CAMERA_PITCH), Math.cos(CAMERA_AZIMUTH) * Math.cos(CAMERA_PITCH)]);
    const geo = <T extends THREE.BufferGeometry>(g: T): T => { this.own.push(g); return g; };
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number, scene: THREE.Object3D = this.group) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; x.matrixAutoUpdate = false; scene.add(x); return x; };
    const fill = this.fillGeo = geo(MeshBatch.geometry(b.fill)), hull = geo(MeshBatch.geometry(b.hull));
    this.whole.push(add(fill, M.fill, 0), add(hull, M.hull, 0), add(geo(b.edgeGeometry()), M.edge, 0), add(geo(MeshBatch.geometry(b.decals)), M.decal, 0));
    add(geo(MeshBatch.geometry(b.glass)), M.glass, 19);
    add(fill, M.depth, 0, this.shadowScene);
    { const hs = LAMPS.filter(l => l.halo), g = geo(new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(hs.flatMap(l => [l.x, l.y, l.z])), 3)); g.setAttribute('aHalo', new THREE.InstancedBufferAttribute(new Float32Array(hs.flatMap(l => [l.halo!, l.ch, l.ch === 3 ? .16 : .34, 0])), 4)); g.instanceCount = hs.length; add(g, M.halo, 20); }
    this.tv.mesh.position.set(-.05, 1.29, -2.60); this.group.add(this.tv.mesh);
    this.contactShade(); for (const s of ['front', ...DOORS.map(d => d.id)]) this.collisions.setEnabled('door-' + s, true);
    this.shadowCam.up.copy(key).cross(new THREE.Vector3(1, 0, 0).addScaledVector(key, -key.x)).normalize(); this.shadowCam.position.copy(key).multiplyScalar(45).add(new THREE.Vector3(.6, 0, -.6)); this.shadowCam.lookAt(.6, 0, -.6); this.shadowCam.updateMatrixWorld(); this.poseBones(0); this.light();
  }

  /* ================= the roof ================= */
  /** Builds the lid the first time it is wanted, so nobody waits for a roof they never see. */
  prepareRoof(): void {
    if (this.lid.length) return; this.gates = PORTALS.map(p => ({ a: p.a, b: p.b, id: p.id, box: new THREE.Box3(new THREE.Vector3(p.box[0], p.box[1], p.box[2]), new THREE.Vector3(p.box[3], p.box[4], p.box[5])), door: this.doors.find(d => d.def.id === p.id) ?? null }));
    const b = new MeshBatch(lampSampler); b.bone = BONE.ROOF; this.blocks = buildRoof(b); const M = this.mats;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number, scene: THREE.Object3D = this.group) => { if (!this.own.includes(g)) this.own.push(g); const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; x.matrixAutoUpdate = false; x.visible = false; scene.add(x); this.lid.push(x); };
    const fill = MeshBatch.geometry(b.fill), hull = MeshBatch.geometry(b.hull); this.split(b, fill, hull, null, m => this.lid.push(m)); add(MeshBatch.geometry(b.glass), M.glass, 19); add(fill, M.depth, 0, this.shadowScene);
    const raw = this.raw!, [f, h, , d] = this.whole.map(m => m.geometry), plain = new THREE.BufferGeometry(); for (const k in f.attributes) plain.setAttribute(k, f.attributes[k]); plain.setIndex(new THREE.BufferAttribute(new Uint32Array(raw.index), 1)); this.own.push(plain); this.split(raw.batch, plain, h, d); this.raw = null;
    const soft = new Map<THREE.Material, THREE.ShaderMaterial>(); for (const { name, mesh } of this.zones) if (name === 'garden') { const p = mesh.material as THREE.ShaderMaterial; let s = soft.get(p); if (!s) { s = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: p.vertexShader, fragmentShader: p.fragmentShader, side: p.side, defines: { VEIL: this.veil.k.length } }); soft.set(p, s); this.own.push(s); } this.veil.meshes.push({ x: mesh, plain: p, soft: s }); }
    { const g = new THREE.PlaneGeometry(.01, .01), s = new THREE.Scene(); for (const m of soft.values()) s.add(new THREE.Mesh(g, m)); this.renderer.compile(s, new THREE.Camera()); g.dispose(); }   // ready before the first tree gets in the way
    this.furnitureBlocks(); this.syncBlocks();
  }
  /** One small mesh per zone and material. They share the big buffers and only differ in the stretch they draw. */
  private split(b: MeshBatch, fill: THREE.BufferGeometry, hull: THREE.BufferGeometry, decal: THREE.BufferGeometry | null, each?: (m: THREE.Mesh) => void): void {
    const Z = b.zones, M = this.mats, put = (name: string, g: THREE.BufferGeometry, m: THREE.Material) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.matrixAutoUpdate = false; x.visible = false; this.own.push(g); this.group.add(x); this.zones.push({ name, mesh: x }); each?.(x); };
    Z.forEach((z, i) => {
      const n = Z[i + 1], part = (g: THREE.BufferGeometry, from: number, to: number, m: THREE.Material) => { if (to <= from) return; const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setDrawRange(from, to - from); put(z.name, q, m); };
      part(fill, z.fill, n?.fill ?? fill.index!.count, M.fill); part(hull, z.hull, n?.hull ?? hull.index!.count, M.hull); if (decal) part(decal, z.decal, n?.decal ?? decal.index!.count, M.decal); const e0 = z.edge, e1 = n?.edge ?? b.edgeMeta.length / 4; if (e1 > e0) put(z.name, b.edgeGeometry(e0, e1), M.edge);
    });
  }
  /** Draw the house as zones (third-person view) or in one piece (dollhouse). */
  setZones(on: boolean): void { this.zoned = on; for (const m of this.whole) m.visible = !on; this.tv.mesh.visible = true; for (const z of this.zones) z.mesh.visible = on || (this.roofOn && (z.name === 'lid' || z.name === 'roof')); }
  /** Leaves out every room that cannot be seen from here: only rooms joined by an open door or a window in view are drawn. Returns whether the garden is in sight. */
  cull(camera: THREE.PerspectiveCamera): boolean {
    if (!this.zoned) return true; const c = camera.position, here: string = c.y < CEIL ? roomAt(c.x, c.z) : 'outside', { seen, todo, frustum } = this; frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); seen.clear(); seen.add(here); todo.length = 0; todo.push(here);
    while (todo.length) { const at = todo.pop()!; for (const g of this.gates) { const to = g.a === at ? g.b : g.b === at ? g.a : null; if (!to || seen.has(to)) continue; if (g.id === 'gate' ? this.gate.k === 0 : g.door && !g.door.open && Math.abs(g.door.angle) < .004) continue; if (!frustum.intersectsBox(this.box.copy(g.box).expandByScalar(.15))) continue; if (at === 'outside' && !this.facing(g.box, c)) continue; seen.add(to); todo.push(to); } }
    for (const z of this.zones) { const on = z.name === 'shell' || z.name === 'lid' || seen.has(z.name === 'roof' || z.name === 'garden' ? 'outside' : z.name); z.mesh.visible = on; z.mesh.renderOrder = z.name === here ? 0 : z.name === 'shell' ? .1 : z.name === 'lid' ? .15 : z.name === 'outside' ? .4 : z.name === 'garden' ? .35 : z.name === 'roof' ? .25 : .3; } this.tv.mesh.visible = seen.has('living'); return seen.has('outside');
  }
  /** Can this spot be seen from the camera? Only says no for rooms that were left out. */
  sees(x: number, z: number): boolean { return !this.zoned || this.seen.has(roomAt(x, z)); }
  /** Something that casts a shadow has moved. */
  touchShadow(): void { this.shadowDirty = true; }
  get bikeDecals(): BikeDecals { const { plate, bikename: name, bikedash: dash } = this.atlas.uv; return { plate, name, dash }; }
  /** How high he may jump before his head meets the top of a doorway. */
  headroom(x: number, z: number): number { for (const d of DOORS) if (Math.abs((d.axis === 'x' ? z : x) - d.at) < .34 && Math.abs((d.axis === 'x' ? x : z) - d.c) < .8) return DOOR_H - 1.78; if (Math.abs(x - GATE.x) < .36 && z > GATE.z0 - .2 && z < GATE.z1 + .2) return GATE.h - 1.78; return 9; }
  /** Windows and doors only show the inside of the house from their own side of the wall. */
  private facing(b: THREE.Box3, c: THREE.Vector3): boolean { return b.max.z - b.min.z < .3 ? c.z > b.min.z : c.x > b.min.x; }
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
      for (const q of [...cut.filter(c => c > a && c < e), e]) { const mid = (p + q) / 2, room = axis === 'x' ? roomAt(mid, at + (at < 0 ? .5 : -.5)) : roomAt(at + (at < 0 ? .5 : -.5), mid), s: [RoomId, RoomId] = sides[0] === 'outside' ? ['outside', room] : [room, 'outside']; wall(axis, at, p, q, base, h - base, s); p = q; }
      skirt(axis, at, a, e); solid(axis, at, a, e);
    });
    // door frames, leaves and signs
    DOORS.forEach((d, i) => {
      const ry = d.axis === 'x' ? 0 : -Math.PI / 2, x = d.axis === 'x' ? d.c : d.at, z = d.axis === 'x' ? d.at : d.c, leaf = ['#4f8a8b', '#b8434a', '#6d58b0', '#c98a3a', '#3f7d6a'][i], hi = ['#6aa6a5', '#d0605f', '#8873c9', '#dda456', '#5a9a85'][i];
      b.at(x, 0, z, ry, () => {
        for (const s of [-1, 1]) b.box(.11, DOOR_H + .02, T + .12, s * (DOOR_W / 2 + .015), 0, 0, { c: TRIM, fx: FX.GRAIN }); b.box(DOOR_W + .30, .30, T + .16, 0, DOOR_H + .02, 0, { c: TRIM, fx: FX.GRAIN }); b.box(DOOR_W - .06, .012, T + .04, 0, 0, 0, { c: TRIM, ink: 'none' });
        b.decal(1.30, .235, 0, DOOR_H + .17, T / 2 + .086, o.uv[`door-${d.id}-1`], .22); b.at(0, 0, 0, Math.PI, () => b.decal(1.30, .235, 0, DOOR_H + .17, T / 2 + .086, o.uv[`door-${d.id}-0`], .22));
        b.withBone(BONE.DOOR + i, () => {
          const w = DOOR_W - .13, k = { c: leaf, fx: FX.GRAIN, seg: .7, ink: 'none' as const, bottom: true }, fy = FLAP.y, fh = FLAP.h, side = (w - FLAP.w) / 2, D = .0275, top = DOOR_H - .015;   // four boards round the hole for the cat flap
          b.box(w, fy - .015, .055, 0, .015, 0, k); b.box(w, top - fy - fh, .055, 0, fy + fh, 0, k); for (const s of [-1, 1]) b.box(side, fh, .055, s * (FLAP.w + side) / 2, fy, 0, k); for (const s of [-1, 1]) { b.polyline([[-w / 2, .015, s * D], [w / 2, .015, s * D], [w / 2, top, s * D], [-w / 2, top, s * D]], true); b.edge(s * w / 2, .015, -D, s * w / 2, .015, D); b.edge(s * w / 2, top, -D, s * w / 2, top, D); }
          for (const s of [-1, 1]) { b.box(.032, fh + .032, .078, s * (FLAP.w / 2 + .010), fy, 0, { c: hi, ink: 'thin' }); } b.box(FLAP.w + .052, .032, .078, 0, fy + fh - .004, 0, { c: hi, ink: 'thin', bottom: true });
          b.withBone(BONE.FLAP + i, () => { b.box(FLAP.w - .018, fh - .012, .016, 0, fy + .004, 0, { c: '#f3e3c3', top: '#fff3d8', ink: 'thin', bottom: true }); for (const s of [-1, 1]) for (const [px, py, r] of [[0, .150, .034], [-.046, .200, .016], [-.017, .222, .017], [.017, .222, .017], [.046, .200, .016]]) b.at(px, fy + py - .02, s * .0075, 0, () => b.cyl(r, r, .003, 0, 0, 0, { c: '#8a5532', ink: 'none' }, 10), s * Math.PI / 2); });
          for (const s of [-1, 1]) { b.box(w - .30, .42, .014, 0, .50, s * .034, { c: hi, ink: 'thin' }); b.box(w - .30, .78, .014, 0, 1.06, s * .034, { c: hi, ink: 'thin' }); b.ball(.042, .042, .042, w / 2 - .11, .95, s * .075, { c: '#f2b93f', ink: 'hull' }, 0, 7); }
          if (d.id !== 'garage') { for (const s of [-1, 1]) b.box(.36, .36, .016, 0, 1.30, s * .038, { c: '#ffe7ae', glow: .30, ink: 'thin' }); for (const s of [-1, 1]) { b.box(.025, .36, .02, 0, 1.30, s * .042, { c: TRIM, ink: 'none' }); b.box(.36, .025, .02, 0, 1.47, s * .042, { c: TRIM, ink: 'none' }); } }
        });
      });
      const W = DOOR_W / 2; if (d.axis === 'x') { col.addRect(d.c - W, d.at - .09, d.c + W, d.at + .09, 'door-' + d.id); col.addRect(d.c - W - .1, d.at - .14, d.c - W + .03, d.at + .14); col.addRect(d.c + W - .03, d.at - .14, d.c + W + .1, d.at + .14); } else { col.addRect(d.at - .09, d.c - W, d.at + .09, d.c + W, 'door-' + d.id); col.addRect(d.at - .14, d.c - W - .1, d.at + .14, d.c - W + .03); col.addRect(d.at - .14, d.c + W - .03, d.at + .14, d.c + W + .1); }
      const spot: [number, number] = [x, z]; this.interactables.push({ id: 'door-' + d.id, kind: 'door', room: d.rooms[0], label: d.label, spot, r: 1.12, anchor: [x, 1.38, z], box: d.axis === 'x' ? [x - W, 0, z - .16, x + W, 2.36, z + .16] : [x - .16, 0, z - W, x + .16, 2.36, z + W], ref: d.id });
    });
    // roll-up gate: five panels, each on a bone, disappearing into the drum above
    const { x, z0, z1, h, panels } = GATE, w = z1 - z0, zc = (z0 + z1) / 2, ph = h / panels;
    for (const z of [z0 - .07, z1 + .07]) b.box(.30, h + .46, .16, x, 0, z, { c: TRIM, fx: FX.GRAIN }); b.box(.46, .42, w + .30, x - .04, h + .02, zc, { c: '#b98a4e', top: '#cfa266', fx: FX.GRAIN }); b.at(x, 0, zc, Math.PI / 2, () => b.decal(2.2, .36, 0, h + .23, .195, o.uv.gatesign, .25)); b.slab(x - .10, z0, x + .10, z1, .01, { c: '#8a8278' });
    for (let i = 0; i < panels; i++) b.withBone(BONE.GATE + i, () => { b.box(.07, ph - .012, w - .02, x, i * ph + .006, zc, { c: i % 2 ? '#d9683f' : '#e07a4c', seg: .8 }); b.box(.085, .03, w - .10, x, i * ph + ph * .5, zc, { c: '#b9502c', ink: 'none' }); if (i === 3) for (let k = 0; k < 4; k++) b.box(.09, ph * .52, .46, x, i * ph + ph * .24, z0 + w * (k + .5) / 4, { c: '#ffe7ae', glow: .30, ink: 'thin' }); if (i === 0) b.box(.13, .05, .40, x, .16, zc, { c: '#3a3038', ink: 'thin' }); });
    col.addRect(x - .10, z0, x + .10, z1, 'gate'); for (const z of [z0 - .07, z1 + .07]) col.add(x, z, .34, .20);
    this.interactables.push({ id: 'gate', kind: 'gate', room: 'garage', label: 'Garage door', spot: [x, zc], r: 1.75, anchor: [x, 1.55, zc], box: [x - .3, 0, z0, x + .3, h + .45, z1] });
    // wall lamps and the lights that hang with the walls
    const sconce = (lx: number, lz: number, ry: number, bone: number, y = 1.72) => b.withBone(bone, () => b.at(lx, y, lz, ry, () => { b.box(.12, .24, .04, 0, -.16, -.10, { c: '#5a3620', ink: 'thin' }); b.bar([[0, -.10, -.08], [0, -.12, .0]], .016, { c: '#8a6a3a', ink: 'none' }, 5); b.lathe([[0, -.13], [.055, -.13], [.105, -.05], [.10, .10], [.06, .15], [0, .15]], 0, 0, 0, { c: '#ffd88c', glow: .6, ink: 'hull' }, 10); b.lathe([[0, .14], [.085, .14], [.05, .19], [0, .20]], 0, 0, 0, { c: '#6b4226', ink: 'hull' }, 10); b.lathe([[0, -.165], [.045, -.16], [.07, -.115], [0, -.115]], 0, 0, 0, { c: '#6b4226', ink: 'hull' }, 10); }));
    sconce(-1.62, -2.78, 0, BONE.WALL + 1); sconce(1.56, -2.78, 0, BONE.WALL + 2); sconce(-5.28, 5.35, Math.PI / 2, BONE.WALL + 5); sconce(5.28, 5.6, -Math.PI / 2, BONE.WALL + 6); sconce(-8.42, -10.78, 0, 0); sconce(-4.50, -10.78, 0, 0); sconce(-12.78, -9.6, Math.PI / 2, 0, 1.85); sconce(-5.72, 1.6, -Math.PI / 2, BONE.WALL + 5); sconce(5.72, 1.7, Math.PI / 2, BONE.WALL + 6);
    b.withBone(BONE.WALL + 3, () => { b.box(5.7, .05, .12, 8.75, 2.22, -2.84, { c: '#3a3038', ink: 'thin' }); for (const lx of [6.9, 9.0, 11.0]) b.box(1.3, .035, .07, lx, 2.185, -2.82, { c: '#fff1c8', glow: .95, ink: 'none' }); });
    // table lamp on the sideboard, floor lamp shade
    b.cyl(.08, .05, .20, 5.12, .67, .75, { c: '#3f8f8c', ink: 'hull' }, 9); b.cyl(.17, .11, .22, 5.12, .90, .75, { c: '#ffe0a0', glow: .75, ink: 'hull' }, 12);
    b.withBone(BONE.LAMP, () => b.lathe([[.24, 0], [.25, .01], [.16, .32], [.15, .32]], 1.98, 1.40, 2.55, { c: '#ffd98c', glow: .8, ink: 'hull' }, 14));
    // windows
    const windowAt = (wx: number, wz: number, ry: number, ww: number, wh: number, y: number) => b.at(wx, 0, wz, ry, () => { b.box(ww + .16, wh + .16, .06, 0, y - wh / 2 - .08, .03, { c: '#f6ead0' }); b.decal(ww, wh, 0, y, .064, o.uv.window, .22); b.box(.045, wh, .02, 0, y - wh / 2, .07, { c: '#f6ead0', ink: 'none' }); b.box(ww, .045, .02, 0, y + .08, .07, { c: '#f6ead0', ink: 'none' }); b.box(ww + .30, .06, .16, 0, y - wh / 2 - .12, .08, { c: '#e2cfa8' }); });
    windowAt(-12.92, -5.6, Math.PI / 2, 1.3, .92, 1.62); windowAt(1.65, -10.92, 0, .95, 1.10, 1.42); windowAt(11.35, -10.92, 0, 1.15, 1.10, 1.42); windowAt(-6.5, -10.92, 0, 1.5, .52, 1.96);
  }

  /** A blurred plan of everything that stands on the floor: soft contact shade under the furniture and along the walls. */
  private contactShade(): void {
    const px = 9, x0 = -20.5, z0 = -17.5, w = 42, d = 34, W = w * px, D = d * px, a = new Float32Array(W * D), t = new Float32Array(W * D);
    for (const c of this.collisions.colliders) { if (c.id && !c.id.startsWith('seat')) continue; const i0 = Math.max(0, Math.round((c.x0 - x0) * px)), i1 = Math.min(W, Math.round((c.x1 - x0) * px)), j0 = Math.max(0, Math.round((c.z0 - z0) * px)), j1 = Math.min(D, Math.round((c.z1 - z0) * px)); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) a[j * W + i] = 1; }
    const blur = (r: number) => { for (let j = 0; j < D; j++) { let s = 0; for (let i = -r; i < W; i++) { if (i + r < W) s += a[j * W + i + r]; if (i - r - 1 >= 0) s -= a[j * W + i - r - 1]; if (i >= 0) t[j * W + i] = s / (2 * r + 1); } } for (let i = 0; i < W; i++) { let s = 0; for (let j = -r; j < D; j++) { if (j + r < D) s += t[(j + r) * W + i]; if (j - r - 1 >= 0) s -= t[(j - r - 1) * W + i]; if (j >= 0) a[j * W + i] = s / (2 * r + 1); } } };
    blur(2); blur(2); blur(3); const u8 = new Uint8Array(W * D); for (let i = 0; i < u8.length; i++) u8[i] = Math.min(255, a[i] * 255); const tex = new THREE.DataTexture(u8, W, D, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true; this.own.push(tex);
    this.uniforms.uAO.value = tex; (this.uniforms.uAORect.value as THREE.Vector4).set(x0, z0, w, d);
  }

  /* ================= doors, walls, trophies ================= */
  /** Swings a door away from whoever stands at (x,z). Returns the new state. */
  toggleDoor(id: string, x: number, z: number, open?: boolean): Door | null {
    const d = this.doors.find(q => q.def.id === id); if (!d) return null; const want = open ?? !d.open; if (want === d.open) return d;
    if (!want && Math.abs(x - this.doorX(d)) < .72 && Math.abs(z - this.doorZ(d)) < .72) return d;                                         // never shut it on him
    if (!want && Math.abs(this.pet.x - this.doorX(d)) < .55 && Math.abs(this.pet.z - this.doorZ(d)) < .55) return d;                              // nor on the cat
    d.open = want; if (want) { d.side = (d.def.axis === 'x' ? z - d.def.at : d.def.at - x) >= 0 ? 1 : -1; d.opened = true; } d.target = want ? d.side * Math.PI / 2 : 0; this.collisions.setEnabled('door-' + id, !want); this.syncBlocks(); return d;
  }
  doorX(d: Door): number { return d.def.axis === 'x' ? d.def.c : d.def.at; }
  doorZ(d: Door): number { return d.def.axis === 'x' ? d.def.at : d.def.c; }
  toggleGate(x: number, z: number, open = !this.gate.open): boolean { if (!open && Math.abs(x - GATE.x) < .7 && z > GATE.z0 - .4 && z < GATE.z1 + .4) return this.gate.open; this.gate.open = open; if (open) { this.gate.opened = true; this.collisions.setEnabled('gate', false); } else this.collisions.setEnabled('gate', true); this.syncBlocks(); return open; }
  /** How many different doors have been opened so far, and whether the garage door was one of them. */
  get doorsOpened(): number { return this.doors.filter(d => d.opened).length + (this.gate.opened ? 1 : 0); }

  setAchievement(i: number, on: boolean, celebrate = false): void { (this.uniforms.uAch.value as Float32Array)[i + 1] = on ? 1 : 0; if (on && celebrate) this.trophyT[i] = 3.2; }
  setLightingMode(mode: 'day' | 'night', instant = false): void { this.nightT = mode === 'night' ? 1 : 0; if (instant) { this.night = this.nightT; this.light(); } }
  toggleLamp(): boolean { return this.lampOn = !this.lampOn; }

  private light(): void {
    const n = this.night, U = this.uniforms, mix = (a: number[], b: number[], u: string) => (U[u].value as THREE.Vector3).set(a[0] + (b[0] - a[0]) * n, a[1] + (b[1] - a[1]) * n, a[2] + (b[2] - a[2]) * n);
    mix([1.08, 1.02, .90], [.40, .46, .76], 'uKeyCol'); mix([.70, .63, .72], [.24, .26, .50], 'uShadeCol'); mix([.97, .78, .52], [.13, .12, .33], 'uHaze'); mix([.165, .10, .08], [.05, .04, .13], 'uInk');
    mix([.93, .84, .76], [.31, .28, .50], 'uRoomCol'); const roof = this.roofK, day = .16 + .30 * roof; U.uRoof.value = roof; (U.uLampOn.value as THREE.Vector4).set(day + (1 - day) * n, (.30 + .70 * n) * this.lampK, .42 + .58 * n, .14 + .86 * n); U.uGlow.value = 1.0 + .06 * n; U.uHalo.value = .32 + .68 * n; U.uNight.value = n;
  }
  /** Lamplight at a point on the floor, for tinting the visitor. */
  sampleLamp(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    out.set(0, 0, 0); const room = roomAt(x, z), on = this.uniforms.uLampOn.value as THREE.Vector4, col = this.uniforms.uLampCol.value as THREE.Vector3[]; for (const l of LAMPS) { if (l.room !== room) continue; const s = spill(l, x, 1.0, z) * on.getComponent(l.ch); if (s > 0) out.addScaledVector(col[l.ch], s); } return out;
  }

  private poseBones(time: number): void {
    const B = this.bones, m = this.m;
    this.wallY.forEach((y, i) => B[BONE.WALL + i].makeTranslation(0, y, 0));
    this.doors.forEach((d, i) => { const h = d.def.c - this.hingeBox / 2 + .04, x = d.def.axis === 'x' ? h : d.def.at, z = d.def.axis === 'x' ? d.def.at : h; B[BONE.DOOR + i].makeTranslation(x, 0, z).multiply(m.makeRotationY(d.angle)).multiply(m.makeTranslation(-x, 0, -z)); });
    const ph = GATE.h / GATE.panels, k = this.gate.k; for (let i = 0; i < GATE.panels; i++) { const y = Math.min(i * ph + k * GATE.h, GATE.h + .04), s = Math.max(.001, Math.min(1, (GATE.h + .03 - y) / ph)); B[BONE.GATE + i].makeTranslation(0, y - i * ph * s, 0).multiply(m.makeScale(1, s, 1)); }
    achievements.forEach((_, i) => { const t = this.trophyT[i], x = 6.35 + (i - 2.5) * .94, z = -6.65, e = t > 0 ? Math.min(1, t) : 0, hop = t > 0 ? Math.abs(Math.sin((3.2 - t) * 4.2)) * .28 * e : 0, a = t > 0 ? (3.2 - t) * 6 * e : 0; B[BONE.TROPHY + i].makeTranslation(x, hop, z).multiply(m.makeRotationY(a)).multiply(m.makeTranslation(-x, 0, -z)); });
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
    for (let i = 0; i < 6; i++) if (this.trophyT[i] > 0) this.trophyT[i] = Math.max(0, this.trophyT[i] - dt);
    this.poseBones(time); if (moved) this.shadowDirty = true; this.night += (this.nightT - this.night) * (1 - Math.exp(-3.2 * dt)); if (Math.abs(this.night - this.nightT) < .002) this.night = this.nightT; const l = this.lampOn ? 1 : 0; this.lampK += (l - this.lampK) * (1 - Math.exp(-9 * dt)); this.light();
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
