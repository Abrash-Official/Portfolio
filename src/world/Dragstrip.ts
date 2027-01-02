import { group, trim } from './Clusters';
import * as THREE from 'three';
import { FX, MeshBatch } from './MeshBatch';
import type { Look } from './MeshBatch';
import type { HouseBuilder } from './HouseBuilder';
import type { Speedway } from './Speedway';
import { farShore, WATER_Y } from './layout';
import { RIM, STRIP, STRIP_PARTS } from './circuit';

const WHITE = '#fbf3e4', RED = '#d1503a', BLACK = '#2a2730', ASPHALT = '#6b6670', RUBBER = '#58535e', STONE = '#cdbf9f', CAP = '#e9dfc4', DARK = '#5a3620', GOLD = '#f2b93f', TEAL = '#3f8f8c';
const hull = (c: string, o: Partial<Look> = {}): Look => ({ c, ink: 'hull', ...o });
/** Its lamps in the list of lights it shares with the race track: five red ones and a green one on the tree, and the street lamps. */
const TREE = 16, GREEN = TREE + 5, NIGHT = 8;
/** The road surface ends this far inside the walls. */
const WALL = .34, RAIL = .62;

/** The speed strip: a kilometre dead straight, on piles in the sea, with a start tree, a finishing gantry and room to stop behind it. Four draw calls close by, two from far away. */
export class Dragstrip {
  readonly group = new THREE.Group(); private readonly near: THREE.Object3D[] = []; private readonly own: { dispose(): void }[] = []; private readonly box = new THREE.Box3(new THREE.Vector3(STRIP_PARTS.end.x0 - 1, -3, STRIP_PARTS.end.z0 - 1), new THREE.Vector3(STRIP_PARTS.pad.x1 + 1, 8, STRIP_PARTS.link.z1)); private readonly pyramid = new THREE.Frustum(); private readonly m = new THREE.Matrix4();
  private readonly lamps: [number, number][] = Array.from({ length: 23 }, (_, i) => [STRIP.from - 14 - i * 26, STRIP.z + (i % 2 ? 1 : -1) * (STRIP.half + .1)]);

  constructor(house: HouseBuilder, private readonly way: Speedway) {
    const M = house.mats, keep = <T extends { dispose(): void }>(o: T): T => { this.own.push(o); return o; }, { pad, link, end } = STRIP_PARTS; this.lamps.push([pad.x1 - .3, STRIP.z], [link.x0, -40], [end.x0 + .3, STRIP.z]);
    const b = new MeshBatch((x, y, z) => { let f = 0; for (const l of this.lamps) f = Math.max(f, 1 - Math.hypot(x - l[0], (y - 3) * .4, z - l[1]) / 13); return [0, Math.max(0, f) ** 1.5 * .75, 0, 0, 0, 0, 0, 0, NIGHT]; });
    this.road(b); this.walls(b, house); this.furniture(b, house);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, order: number, close: boolean): void => { const x = trim(new THREE.Mesh(keep(g), m)); x.frustumCulled = false; x.matrixAutoUpdate = false; x.renderOrder = order; this.group.add(x); if (close) this.near.push(x); };
    add(group(MeshBatch.geometry(b.fill)), way.mats.fill, .42, false); add(group(MeshBatch.geometry(b.hull), [], true), M.hull, .42, true); add(b.edgeGeometry(), M.edge, .42, true); add(MeshBatch.geometry(b.decals), way.mats.decal, .42, true); house.group.add(this.group);
  }

  private road(b: MeshBatch): void {
    const { run, end, pad, link } = STRIP_PARTS, { z, from, to, half, lane } = STRIP, up = [0, 1, 0], R = { fx: FX.ROAD }, flat = (x0: number, x1: number, z0: number, z1: number, c: string, y = .012, cell = 6) => b.surface(Math.max(1, Math.round((x1 - x0) / cell)), Math.max(1, Math.round((z1 - z0) / cell)), (u, v) => ({ p: [x0 + (x1 - x0) * u, y, z1 + (z0 - z1) * v], n: up, c }), R), line = (x0: number, x1: number, z0: number, z1: number, c = WHITE) => flat(x0, x1, z0, z1, c, .022);
    // two lanes, black with rubber where the cars go: most of it behind the line, where they leave
    const cross = [-half, -lane - 1.5, -lane, -lane + 1.5, 0, lane - 1.5, lane, lane + 1.5, half], n = 140; b.surface(n, cross.length - 1, (u, v) => { const s = cross[Math.round(v * (cross.length - 1))], x = run.x1 + (run.x0 - run.x1) * u; return { p: [x, .012, z + s], n: up, c: Math.abs(Math.abs(s) - lane) < .1 && x > to - 30 ? x > from - 60 ? RUBBER : '#615c67' : ASPHALT }; }, R);
    flat(end.x0, end.x1, end.z0, end.z1, ASPHALT); flat(pad.x0, pad.x1, pad.z0, pad.z1, ASPHALT); flat(link.x0, link.x1, link.z0, link.z1, ASPHALT);
    for (const s of [-1, 1]) line(run.x0, run.x1, z + s * (half - .30) - .09, z + s * (half - .30) + .09); for (let x = from - 9; x > run.x0 + 4; x -= 6) line(x - 3, x, z - .07, z + .07, '#ffe2a0'); for (let q = link.z1 - 3; q > link.z0; q -= 4) line((link.x0 + link.x1) / 2 - .07, (link.x0 + link.x1) / 2 + .07, q - 2, q, '#ffe2a0');
    // the start line, a place for every car, and the chequered finish
    line(from - .15, from + .15, z - half + .3, z + half - .3); for (const s of [-1, 1]) for (const d of [-1.35, 1.35]) line(from + .6, from + 5.8, z + s * lane + d - .06, z + s * lane + d + .06);
    const k = 14, w = (2 * half - .6) / k; for (let j = 0; j < 3; j++) for (let i = 0; i < k; i++) line(to - .9 + j * .6, to - .3 + j * .6, z - half + .3 + i * w, z - half + .3 + (i + 1) * w, (i + j) % 2 ? BLACK : WHITE);
    // after the line: stripes that say brake, closer and closer together
    for (let i = 0; i < 9; i++) { const x = to - 12 - 52 * (1 - (1 - i / 9) ** 1.6); line(x - .25, x + .25, z - half + .3, z + half - .3, RED); }
    // arrows the way to go
    for (const x of [from - 24, from - 30]) for (const s of [-1, 1]) for (const d of [-1, 1]) b.at(x, .020, z + s * lane + d * .42, -d * .85, () => b.box(1.25, .004, .2, 0, 0, 0, { c: WHITE, ink: 'none' }));
  }

  /** A low wall all the way round, the edge of the deck below it, and the piles it stands on. */
  private walls(b: MeshBatch, house: HouseBuilder): void {
    const { run, end, pad, link } = STRIP_PARTS, col = house.collisions, land = (x: number, z: number): boolean => farShore(x, z) > RIM + .5;
    const wall = (x0: number, z0: number, x1: number, z1: number): void => {
      const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, yaw = Math.atan2(-uz, ux), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;   // the outside is on the left of the way it runs
      b.at(cx, 0, cz, yaw, () => { b.box(l, RAIL, WALL, 0, 0, -WALL / 2, { c: STONE, top: CAP, seg: Math.max(6, Math.round(l / 45)), fx: FX.PAVING }); b.box(l + .1, .62, WALL + .16, 0, -.64, -WALL / 2, { c: '#a89b7e', seg: 6, bottom: true }); for (let i = 0; i < l - 1; i += 4) b.box(.5, .1, .05, -l / 2 + .6 + i, .26, .02, { c: i % 8 ? WHITE : RED, ink: 'none' }); });
      const ox = uz * WALL, oz = -ux * WALL; col.addRect(Math.min(x0, x1, x0 + ox, x1 + ox), Math.min(z0, z1, z0 + oz, z1 + oz), Math.max(x0, x1, x0 + ox, x1 + ox), Math.max(z0, z1, z0 + oz, z1 + oz));
    };
    wall(run.x0, run.z0, run.x1, run.z0); wall(run.x1, run.z1, run.x0, run.z1); wall(end.x0, end.z0, end.x1, end.z0); wall(end.x1, end.z0, end.x1, run.z0); wall(end.x1, run.z1, end.x1, end.z1); wall(end.x1, end.z1, end.x0, end.z1); wall(end.x0, end.z1, end.x0, end.z0);
    wall(pad.x0, run.z0, pad.x0, pad.z0); wall(pad.x0, pad.z0, pad.x1, pad.z0); wall(pad.x1, pad.z0, pad.x1, pad.z1); wall(pad.x1, pad.z1, link.x1, pad.z1); wall(link.x0, pad.z1, pad.x0, pad.z1); wall(pad.x0, pad.z1, pad.x0, run.z1);
    const ashore = (x: number): number => { let z = link.z0; while (z < link.z1 && !land(x, z)) z += .25; return z; }; wall(link.x1, link.z0, link.x1, ashore(link.x1)); wall(link.x0, ashore(link.x0), link.x0, link.z0);
    const pile = (x: number, z: number): void => { b.cyl(.34, .30, 2.5, x, -3.1, z, hull('#8d8168'), 8); };
    for (let x = run.x0 + 6; x < run.x1; x += 12) { for (const s of [-1, 1]) pile(x, STRIP.z + s * 4.2); b.box(.7, .4, 10.2, x, -1.0, STRIP.z, { c: '#8d8168', ink: 'thin', bottom: true }); } for (const q of [pad, end]) for (let x = q.x0 + 3; x < q.x1; x += 9) for (const z of [q.z0 + 1, q.z1 - 1]) pile(x, z); for (let z = link.z0 + 3; z < -46; z += 7) for (const x of [link.x0 + .6, link.x1 - .6]) pile(x, z);
    b.surface(80, 1, (u, v) => ({ p: [run.x0 + (pad.x1 - run.x0) * u, WATER_Y + .2, run.z0 + (run.z1 - run.z0) * v], n: [0, -1, 0], c: '#8d8168' }), {});
  }

  private furniture(b: MeshBatch, house: HouseBuilder): void {
    const col = house.collisions, uv = this.way.signs, { z, from, to, half, yaw } = STRIP, { pad, end, link } = STRIP_PARTS, both = (fn: () => void) => { for (const r of [0, Math.PI]) b.at(0, 0, 0, r, fn); }, ads = ['ad1', 'ad2', 'ad3', 'ad4'];
    /** two posts outside the walls and a board across */
    const gantry = (x: number, sign: string, c: string) => b.at(x, 0, z, yaw, () => { const w = half + .9; for (const s of [-1, 1]) { b.box(.5, 1.6, .9, s * w, -1.2, 0, { c: STONE }); for (const d of [-.28, .28]) b.box(.13, 5.6, .13, s * w, .2, d, { c: '#e8e2d4' }); for (let y = .6; y < 5; y += .9) b.bar([[s * w, y, -.28], [s * w, y + .9, .28]], .03, { c: '#e8e2d4', ink: 'none' }, 4); } b.box(2 * w + .5, 1.05, .5, 0, 5.2, 0, { c, bottom: true }); both(() => b.decal(6.6, .92, 0, 5.72, .256, uv[sign], .25)); });
    gantry(from - 12, 'speedway', TEAL); gantry(to, 'finish', BLACK);
    // the tree between the lanes: red, red, red, red, red, green
    b.at(from - 5, 0, z, yaw + Math.PI, () => { b.box(.5, .16, .5, 0, 0, 0, { c: STONE }); b.box(.12, 1.0, .12, 0, .1, 0, { c: BLACK }); b.box(.62, 2.1, .2, 0, 1.0, 0, { c: BLACK, bottom: true }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.ball(.11, .11, .05, s * .15, 2.90 - i * .28, .11, { c: '#ff3b2a', glow: 1, ink: 'none', lamp: TREE + i + 1 }, 0, 8); b.box(.50, .2, .06, 0, 1.10, .1, { c: '#5dff7a', glow: 1, lamp: GREEN + 1, ink: 'none', bottom: true }); }); col.add(from - 5, z, .5, .5);
    // how far he has come, in metres at the scale of the cars
    for (const n of [125, 250, 375]) for (const s of [-1, 1]) b.at(from - n, 0, z + s * (half + .17), yaw, () => { b.bar([[0, .6, 0], [0, 1.5, 0]], .05, hull(BLACK), 6); b.box(1.14, 1.06, .07, 0, 1.4, 0, { c: DARK, bottom: true }); both(() => b.decal(1.04, .97, 0, 1.93, .04, uv['m' + n * 2], .12)); });
    // boards on the walls, turned to the road
    for (let i = 0; i < 20; i++) { const x = from - 26 - i * 23, s = i % 2 ? 1 : -1; b.at(x, .64, z + s * (half + .17), s > 0 ? Math.PI : 0, () => { b.box(3.3, .86, .08, 0, 0, 0, { c: DARK }); both(() => b.decal(3.16, .78, 0, .43, .045, uv[ads[(i >> 1) % 4]], .08)); }); }
    // lamps
    for (const [x, q] of this.lamps) { const t = x === link.x0 ? [1, 0] : Math.abs(q - z) < 1 ? [x < 0 ? 1 : -1, 0] : [0, q < z ? 1 : -1]; b.bar([[x, .5, q], [x, 4.6, q], [x + t[0] * .5, 5.1, q + t[1] * .5], [x + t[0] * 1.5, 5.2, q + t[1] * 1.5]], .06, hull('#4a4650'), 6); b.ball(.34, .12, .34, x + t[0] * 1.6, 5.15, q + t[1] * 1.6, { c: '#fff0c0', glow: .95, ink: 'hull', lamp: NIGHT + 2 }, 0, 7); }
    // flags round the two wide places, and tyres where somebody may arrive too fast
    const flag = (x: number, q: number, c: string) => { b.bar([[x, .5, q], [x, 4.4, q]], .035, hull(WHITE), 5); b.surface(6, 2, (u, v) => ({ p: [x + u * 1.4, 4.3 - v * .85 - .1 * Math.sin(u * 5), q], n: [0, 0, 1], c }), {}); b.polyline([[x, 4.3, q], [x + .7, 4.24, q], [x + 1.4, 4.4, q], [x + 1.4, 3.55, q], [x + .7, 3.38, q], [x, 3.45, q]], true, true); };
    [RED, GOLD, TEAL, '#6d58b0'].forEach((c, i) => { flag(pad.x0 + 4 + i * 7.5, pad.z0 - .17, c); flag(end.x0 + 3 + i * 5.5, end.z0 - .17, c); });
    for (let q = z - 9; q <= z + 9; q += .76) for (let y = 0; y < 2; y++) b.lathe([[.18, 0], [.33, .02], [.36, .13], [.33, .24], [.18, .26]], end.x0 + .42, y * .26 + .02, q, { c: (Math.round(q / .76) + y) % 3 ? BLACK : WHITE, ink: 'hull' }, 9); col.addRect(end.x0, z - 9.4, end.x0 + .8, z + 9.4);
    // who wants to see it has three rows of seats beside the start
    { const x0 = link.x1 + 1.6, x1 = pad.x1 - 2, l = x1 - x0; b.at((x0 + x1) / 2, 0, pad.z1 - 2.6, Math.PI, () => { for (let i = 0; i < 3; i++) b.box(l, .45 + i * .45, .8, 0, 0, -i * .8, { c: '#d8c9a4', top: [RED, '#f3e3c3', TEAL][i], seg: 4 }); }); for (let i = 0; i < 3; i++) Object.assign(col.addRect(x0, pad.z1 - 2.6 + i * .8 - .4, x1, pad.z1 - 2.6 + i * .8 + .4), { top: .45 + i * .45, flat: true }); }
    // an arch over the road that leads here
    { const m = (link.x0 + link.x1) / 2, w = (link.x1 - link.x0) / 2 + .2, q = link.z1 - 1.6; b.at(m, 0, q, 0, () => { for (const k of [-1, 1]) { b.box(.2, 3.7, .2, k * w, 0, 0, { c: '#8a5532', fx: FX.GRAIN }); b.box(.4, .3, .4, k * w, 0, 0, { c: STONE }); } b.box(2 * w + .5, .78, .2, 0, 3.3, 0, { c: DARK, bottom: true }); both(() => b.decal(4.7, .66, 0, 3.69, .106, uv.finish, .2)); }); for (const k of [-1, 1]) col.add(m + k * w, q, .4, .4); }
  }

  /** The tree: how many red lights burn, and the green one. */
  signal(red: number, green: boolean): void { const L = this.way.uniforms.uLamp.value as Float32Array; for (let i = 0; i < 5; i++) L[(TREE + i) * 4 + 3] = i < red ? 1 : 0; L[GREEN * 4 + 3] = green ? 1 : 0; }
  /** Rests while it is out of the picture; from afar only the shapes are drawn. */
  update(camera: THREE.PerspectiveCamera, outdoors: boolean): void {
    this.group.visible = outdoors && this.pyramid.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(this.box); const p = camera.position, close = p.z < -46 || p.x > 42 && p.z < 12; for (const o of this.near) o.visible = close;
  }
  dispose(): void { this.own.forEach(o => o.dispose()); this.group.removeFromParent(); }
}
