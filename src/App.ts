import { CATCH, CRASH, DARK, OVER } from './world/attack';
import * as THREE from 'three';
import { GhibliAvatar, SEAT_REACH } from './avatar/GhibliAvatar';
import { HouseBuilder } from './world/HouseBuilder';
import { Bike } from './world/Bike';
import { Cats } from './world/Cats';
import type { Cat, Him } from './world/Cat';
import { Environment } from './world/Environment';
import { Speedway } from './world/Speedway';
import { Cars } from './world/Cars';
import { MotionBlur } from './world/MotionBlur';
import type { Motion } from './world/MotionBlur';
import { Mirrors } from './world/Mirrors';
import { CARS } from './world/carModels';
import { atStrip, gridSpot, HALF, onStrip, STRIP, trackAt, YARD } from './world/circuit';
import { Rack } from './world/Rack';
import { BIKES } from './world/bikeModels';
import { RaceDay } from './race/RaceDay';
import type { VehicleState } from './race/vehicle';
import { InteractionSystem } from './world/InteractionSystem';
import type { Interactable } from './world/furniture';
import { Pathfinder } from './world/Pathfinder';
import { ARRIVE, CAMERA_AZIMUTH, GATE, KEY_LIGHT, BEACH_NAME, groundAt, onSand, OUTSIDE_NAME, ROOMS, roomAt, shoreAt, surfaceAt, SWIM, WADE, WATER_Y, seaSpot, atTrack, STRIP_NAME, TRACK_NAME } from './world/layout';
import type { RoomId, Surface } from './world/layout';
import { BeachBall } from './world/BeachBall';
import type { Foot } from './world/BeachBall';
import { Tracks } from './world/Tracks';
import { RING_FRAG, RING_VERT } from './world/shaders';
import { CameraRig } from './systems/CameraRig';
import { InputController } from './systems/InputController';
import type { SoundManager } from './systems/SoundManager';
import type { Achievements } from './systems/Achievements';
import { store } from './systems/Storage';
import { achievements, links } from './data/portfolioData';
import type { AchievementId } from './data/portfolioData';
import type { LinkId } from './data/portfolioData';
import { offer, plain, SEATED } from './ui/labels';
import type { Offer } from './ui/labels';
import type { Act, GameId, HudController, ModalName, Place } from './ui/HudController';
import { icon } from './ui/icons';

export type Mode = 'day' | 'night';
/** The ways to see the portfolio: the open dollhouse, over his shoulder with the roof on, through his own eyes, and the plain page. */
export type ViewName = 'house' | 'tpp' | 'fpp' | 'classic';
type View3D = Exclude<ViewName, 'classic'>;
type Pause = 'hidden' | 'modal' | 'classic' | 'lost';
interface Shared { hud: HudController; sound: SoundManager; feats: Achievements; mode: Mode; mobile: boolean; /** the visitor pressed V */ toggleView(): void }

/** Low on phones, small windows, weak machines and software renderers. */
export function autoQuality(mobile: boolean, gl?: WebGL2RenderingContext | WebGLRenderingContext): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number }; if (mobile || innerWidth < 800 || (nav.deviceMemory ?? 8) < 4 || (nav.hardwareConcurrency ?? 8) < 4) return false;
  const info = gl?.getExtension('WEBGL_debug_renderer_info'), name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''; return !/swiftshader|llvmpipe|software|basic render/i.test(name);
}

/** The 3D house: owns the renderer, the loop and the rules for what happens when he walks, sits, opens and plays. */
export class App {
  readonly rig = new CameraRig(); avatar!: GhibliAvatar; house!: HouseBuilder; /** every motorbike: first the one in the garage, then those of the showroom */ readonly bikes: Bike[] = []; /** the one he rides, or rode last */ bike!: Bike; private rack!: Rack; cats!: Cats; high = true; frames = 0;
  private readonly renderer: THREE.WebGLRenderer; private readonly scene = new THREE.Scene(); private env!: Environment; speedway!: Speedway; cars!: Cars; day!: RaceDay; private readonly ride: VehicleState = { kind: 'bike', x: 0, z: 0, yaw: 0, v: 0, steer: 0, roll: 0 }; /** getting in or out: the picture is dark for a moment */ private boarding = false; /** how long he has been standing beside the track in a vehicle */ private stranded = 0; private skidded = 0; private talk!: InteractionSystem; private path!: Pathfinder; /** routes for the motorbike: round the house if possible, else through its doors */ private lanes!: Pathfinder[]; /** what those routes may go through: doors, and the bike itself */ private passes!: Set<string>[]; private input!: InputController; private readonly ring: THREE.Mesh; private readonly ringU: { uLife: { value: number }; uCol: { value: THREE.Vector3 } };
  readonly ball!: BeachBall; readonly tracks!: Tracks; private readonly feet: Foot[] = [{ x: 0, z: 0, y: 0, vx: 0, vz: 0, r: .24, power: 1.25 }, { x: 0, z: 0, y: 0, vx: 0, vz: 0, r: .34, power: 1.0 }, { x: 0, z: 0, y: 0, vx: 0, vz: 0, r: .34, power: 1.0 }]; private side = 1; private rolled = 0; private dust = 0; private near = 0;
  /** the sharks have him: seconds since the bite, or -1 */ private doomed = -1; private beat = 0; private get doom(): boolean { return this.doomed >= 0; }
  private raf = 0; private last = 0; private time = 0; private readonly paused = new Set<Pause>(); private stopTimer = 0; private w = 1; private h = 1; private dpr = 1; private room: RoomId = 'living'; private readonly lamp = new THREE.Vector3(); private seatId = ''; private leaving = ''; private pendingShot = false; private autoDoors: boolean; private readonly autoOpened = new Set<string>(); private slow = 0; private fpsT = 0; private fpsN = 0; private grace = 4; /** Drawing size on phones, lowered a step at a time when they cannot keep up. */ private res = 1; private readonly reins = { gas: 0, turn: 0, to: null as [number, number] | null, fast: false, brake: false }; private readonly aim: [number, number] = [0, 0]; private readonly him: Him = { x: 0, z: 0, yaw: 0, v: 0, seat: '', riding: false, driving: false, bike: { x: 0, z: 0, yaw: 0, v: 0, at: new THREE.Matrix4(), seat: { y: 0, z: 0 } }, arms: new THREE.Matrix4() }; /** the last dry spot he stood on */ private readonly dry: [number, number] = [0, 0]; private rested = 0; private met = false; private readonly doorsSeen: Set<string>; private readonly off: (() => void)[] = []; private ringOn = false; /** the record is turning */ private playing = false; /** places he has sat, metres ridden outdoors, and how long he has watched a shark */ private readonly satOn = new Set(store.get<string[]>('seats', [])); private ridden = 0; private watched = 0; private readonly v = new THREE.Vector3();
  /** Third-person view, and the change of view in progress. */ third = false; private swap: { to: View3D; t: number; dark: boolean } | null = null; private readonly keyDir = new THREE.Vector3(...KEY_LIGHT); private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private readonly root: HTMLElement, private readonly S: Shared) {
    const saved = store.get<boolean | null>('high', null), canvas = document.createElement('canvas'); canvas.className = 'stage'; canvas.setAttribute('aria-label', 'A 3D dollhouse you can walk around'); canvas.setAttribute('role', 'img'); root.prepend(canvas);
    this.high = saved ?? autoQuality(S.mobile); this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); if (saved === null) this.high = autoQuality(S.mobile, this.renderer.getContext());
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // the shaders already write finished screen colours; this also lets shadow and main passes share programs
    this.renderer.autoClear = false; this.renderer.setClearColor(0x000000); this.renderer.info.autoReset = false; this.autoDoors = store.get('autoDoors', true); this.doorsSeen = new Set(store.get<string[]>('doors', []));
    this.ringU = { uLife: { value: 0 }, uCol: { value: new THREE.Vector3(1, .86, .45) } }; this.ring = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.ringU, vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false })); this.ring.renderOrder = 3; this.ring.visible = false; this.scene.add(this.ring);
  }

  /** Builds everything in slices, reporting progress, so the loading bar keeps moving. */
  async load(progress: (f: number) => void): Promise<void> {
    const breathe = () => new Promise<void>(r => setTimeout(r, 0)); performance.mark('start'); progress(.14); await breathe();
    this.house = new HouseBuilder(this.renderer, this.high); await breathe();
    this.avatar = await GhibliAvatar.create(f => progress(.14 + f * .30)); this.renderer.compile(this.avatar.root, this.rig.camera); performance.mark('avatar'); await breathe();   // shaders compile in the background from here on
    this.house.build(); this.bikes.push(this.bike = new Bike(this.house)); this.cats = new Cats(this.house); performance.mark('house'); progress(.62); await breathe(); this.env = new Environment(this.house.uniforms, this.house.collisions); this.speedway = new Speedway(this.house, [...CARS, ...BIKES], this.high); this.rack = new Rack(this.house, this.speedway); this.bikes.push(...this.rack.bikes); this.cars = new Cars(this.house, this.speedway, this.bikes); this.day = new RaceDay(this.S.hud, this.S.sound, (r, g) => this.speedway.signal(r, g), (r, g) => this.speedway.strip.signal(r, g), what => this.S.feats.unlock(what)); { const w = this as { ball: BeachBall; tracks: Tracks }; w.ball = new BeachBall(this.house.uniforms, this.house.collisions); w.tracks = new Tracks(this.house.uniforms); this.scene.add(this.ball.mesh, this.tracks.mesh); this.ball.onHit = (hard, x, z) => { const p = this.avatar.position; this.S.sound.ball(hard, Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / 16)); }; } performance.mark('garden'); progress(.70); await breathe();
    const { house, avatar: a } = this; this.scene.add(house.group, this.env.group, a.root); let n = 0; await Promise.race([house.load(() => progress(.70 + ++n * .09)), new Promise(r => setTimeout(r, 6000))]);   // slow pictures must not hold up the house
    performance.mark('pictures'); { const doors = house.doors.map(d => 'door-' + d.def.id), room = (x: number, z: number) => roomAt(x, z) !== 'outside' || house.doors.some(d => Math.hypot(house.doorX(d) - x, house.doorZ(d) - z) < 1.4) ? .42 : .62; this.path = new Pathfinder(house.collisions, new Set([...doors, 'gate'])); this.passes = [new Set(['gate', 'bike']), new Set([...doors, 'gate', 'bike'])]; this.lanes = this.passes.map(p => new Pathfinder(house.collisions, p, room)); } a.sea = WATER_Y; a.resolve = p => house.collisions.resolve(p, undefined, undefined, SWIM); a.onStroke = hard => { const p = a.position; this.S.sound.stroke(hard); this.env.sharks.ripple(p.x, p.z, hard); this.kickUp(p.x + Math.sin(a.facing) * .4, p.z + Math.cos(a.facing) * .4, null, 2 + Math.round(hard * 5), true, .45 + .5 * hard); }; a.terrain = groundAt; a.onStep = run => { const on = this.under(), p = a.position; this.S.sound.step(run, on); this.side = -this.side; if ((on === 'sand' || on === 'wet') && a.state.ground - groundAt(p.x, p.z) < .03) this.tracks.foot(p.x, p.z, a.state.turn, this.side, on === 'wet'); else if (on === 'water') this.kickUp(p.x, p.z, a.state.turn, run ? 5 : 3, true, .8); }; a.ground = (x, z, y) => house.collisions.ground(x, z, y); a.headroom = (x, z) => house.headroom(x, z); a.onHop = hit => { if (hit) { const on = this.under(), p = a.position; this.S.sound.land(hit, on); if (on === 'water' || on === 'sand') this.kickUp(p.x, p.z, null, on === 'water' ? 10 : 6, on === 'water', 1); } else this.S.sound.jump(); }; for (const b of this.bikes) b.onParked = () => this.moved(); this.cars.onParked = () => this.moved(); this.cars.onShift = hard => this.S.sound.gear(hard * .8); this.cars.onBump = k => { this.S.sound.bump(k); if (this.S.mobile) navigator.vibrate?.(20 + 60 * k); }; this.cars.onOut = () => this.alight(); for (const b of this.bikes) b.onShift = hard => this.S.sound.gear(hard); for (const b of this.bikes) b.onBump = k => { this.S.sound.bump(k); if (this.S.mobile) navigator.vibrate?.(20 + 40 * k); }; a.setKeyLight(new THREE.Vector3(...KEY_LIGHT), this.rig.azimuth);
    this.cats.onSay = (what, x, z) => { const p = a.position, d = Math.hypot(x - p.x, z - p.z), v = Math.max(0, 1 - d / 9) * (roomAt(x, z) === this.room ? 1 : .45); if (v > .03) this.S.sound.cat(what, v); }; this.cats.onChange = () => this.S.hud.setCat(this.cats.following);
    this.talk = new InteractionSystem(house, this.S.hud.world, i => this.offers(i), n => [() => this.interact(), () => this.second(), () => this.carry()][n]()); this.setMode(this.S.mode, true); achievements.forEach((q, i) => house.setAchievement(i, this.S.feats.has(q.id))); this.env.sharks.onSplash = (x, z, hard) => { const p = a.position; if (this.env.outdoors) this.S.sound.splash(hard, Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / 26) * (this.room === 'outside' ? 1 : .25)); };
    { const { sharks, life } = this.env, S = this.S; sharks.onAlarm = on => { this.beat = 0; S.hud.toast(on ? 'Sharks! Swim back!' : 'Safe again', on ? icon.close : icon.check); }; sharks.onBite = () => { this.doomed = 0; a.drown(true); }; life.onSplash = (x, z, hard) => { const p = a.position, v = Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / 24); if (this.env.outdoors && v > 0) { this.kickUp(x, z, null, 5, true, 1 + hard); S.sound.splash(hard * .6, v * .6 * (this.room === 'outside' ? 1 : .2)); } }; life.onCry = (kind, x, y, z) => { const p = a.position; S.sound.bird(kind, Math.max(0, 1 - Math.hypot(x - p.x, y - p.y, z - p.z) / (kind === 'piper' ? 12 : 34)) * (this.room === 'outside' ? 1 : .2)); }; }
    const s = ROOMS.living; a.place(s.spawn[0], s.spawn[1], s.yaw); this.resize(); this.applyQuality(); this.rig.snap(a.position, 'living'); a.update(.016, this.view()); house.update(.016, 0, 'living');
    performance.mark('bake'); this.house.bake.paint(); performance.mark('baked'); await breathe(); this.house.prepareRoof(); performance.mark('roof'); await breathe(); for (const m of [this.path, ...this.lanes, this.cats.map]) { m.warm(); await breathe(); } performance.mark('maps');
    try { await this.renderer.compileAsync(this.scene, this.rig.camera); } catch { /* compiled on first draw instead */ } performance.mark('shaders'); progress(.95); await breathe(); this.warm(); performance.mark('warm'); progress(.98); await breathe(); this.probe(); if (this.smear) { (this.blur ??= new MotionBlur(this.renderer)).warm(this.scene, this.rig.camera); this.finish(); } this.loaded = true; this.render(); this.wire(); performance.mark('ready'); progress(1);
  }
  /** Draws every material once, with its real shapes, into a single pixel. A graphics card finishes its programs at the first use; doing that here means it never has to while he walks about. */
  private warm(): void {
    this.mirrors ??= new Mirrors(this.scene); const r = this.renderer, hidden: THREE.Object3D[] = [], empty: THREE.InstancedBufferGeometry[] = []; this.scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined; if (g?.isInstancedBufferGeometry && !g.instanceCount) { empty.push(g); g.instanceCount = 1; } });
    this.house.renderShadow(r); this.avatar.renderShadow(r, this.scene); r.setRenderTarget(null); r.setScissor(0, 0, 1, 1); r.setScissorTest(true); r.clear(); r.render(this.scene, this.rig.camera); this.house.dissolve(true); r.render(this.scene, this.rig.camera); this.house.dissolve(false); r.setScissorTest(false); this.finish(); for (const o of hidden) o.visible = false; for (const g of empty) g.instanceCount = 0;
  }
  private finish(): void { const gl = this.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  /** Tries out how fast this machine draws, and settles on a size and quality before he sees anything, instead of stepping down while he walks. */
  private probe(): void {
    const time = (): number => { let best = 1e9; for (let i = 0; i < 5; i++) { const t = performance.now(); this.render(); this.finish(); if (i) best = Math.min(best, performance.now() - t); } return best; }, least = this.S.mobile ? .62 : .72, settle = (): number => { this.res = 1; this.resize(); let t = time(); while (t > 20 && this.res > least && this.dpr > .8) { this.res = Math.max(least - .02, this.res * .86); this.resize(); t = time(); } return t; };
    if (settle() > 24 && this.high && store.get('high', null) === null) { this.high = false; this.applyQuality(); settle(); }
  }
  start(): void { if (!this.third) this.rig.playIntro(this.avatar.position, 'living'); this.setPaused('hidden', document.hidden); this.run(); if (this.meter) this.S.hud.setFps(0); }

  private wire(): void {
    const S = this.S, el = this.renderer.domElement, listen = (t: EventTarget, type: string, fn: (e: Event) => void) => { t.addEventListener(type, fn); this.off.push(() => t.removeEventListener(type, fn)); };
    this.input = new InputController(el, {
      gesture: () => S.sound.unlock(), tap: (x, y) => this.tap(x, y), leave: () => { this.talk.hover = null; this.avatar.setPointer(null); this.rig.setPointer(0, 0); },
      hover: (x, y) => { this.avatar.setPointer(this.third ? null : { x, y }); if (!this.third) this.rig.setPointer(x / this.w * 2 - 1, y / this.h * 2 - 1); const p = this.rig.introPlaying ? null : this.talk.pick(x, y, this.w, this.h, this.rig.camera).item; if (p !== this.talk.hover) { this.talk.hover = p; el.style.cursor = p ? 'pointer' : ''; if (p) S.sound.hover(); } },
      action: a => { if (a === 'interact') this.interact(); else if (a === 'jump') this.jump(); else if (a === 'second') this.second(); else if (a === 'call') this.callCat(); else if (a === 'laugh') this.avatar.laugh(); else if (a === 'view') S.toggleView(); else if (a === 'carry') this.carry(); else if (a === 'reset') this.recover(); else if (a === 'seat') this.changeSeat(); else if (this.avatar.busySitting || this.mounted) this.stand(); }, horn: on => this.honk(on), zoom: f => this.rig.zoomBy(f), orbit: d => this.rig.orbitBy(d),
      look: (dx, dy) => { if (!this.swap) this.rig.follow.look(dx, dy); }, touched: () => S.hud.setTouch(), press: () => { if (this.mounted) { this.honk(true); return; } if (this.talk.near || this.avatar.seated) this.interact(); else { const p = this.talk.pick(this.w / 2, this.h / 2, this.w, this.h, this.rig.camera); if (p.item) this.goUse(p.item); } }, lock: on => { this.talk.hover = null; S.hud.setLocked(on); },
    });
    this.input.attachStick(S.hud.zone, S.hud.stick); this.input.attachPad(S.hud.pad); const ro = new ResizeObserver(() => this.resize()); ro.observe(this.root); this.off.push(() => ro.disconnect());
    listen(document, 'visibilitychange', () => { this.setPaused('hidden', document.hidden); S.sound.suspend(document.hidden); }); listen(el, 'webglcontextlost', e => { e.preventDefault(); this.setPaused('lost', true); }); listen(el, 'webglcontextrestored', () => location.reload());
  }

  /* ================= looks ================= */
  setMode(mode: Mode, instant = false): void { this.S.mode = mode; this.house.setLightingMode(mode, instant); this.avatar.setLightingMode(mode, instant); this.kick(); }
  toggleQuality(): void { this.high = !this.high; store.set('high', this.high); this.applyQuality(); this.S.hud.toast(this.high ? 'High quality' : 'Low quality', icon.gauge); }
  setAutoDoors(on: boolean): void { this.autoDoors = on; store.set('autoDoors', on); }
  private applyQuality(): void { this.house.setShadowSize(this.high ? 2048 : 1024); this.avatar.setShadowSize(this.high ? 1024 : 0); this.house.uniforms.uFine.value = this.high ? 1 : 0; this.env.setQuality(this.high); this.speedway.setQuality(this.high); this.cats?.setQuality(this.high); this.S.hud.setQuality(this.high); this.S.hud.setBlur(this.smear); this.resize(); this.grace = 3; this.kick(); }
  private resize(): void {
    const w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight, mobile = this.S.mobile; this.w = w; this.h = h; this.dpr = Math.min(devicePixelRatio || 1, this.high ? 2 : mobile ? 1.5 : 1) * this.res;
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false); this.rig.resize(w, h); this.house.resize(w, h, this.dpr, this.rig.camera.fov); this.env.resize(w, h, this.dpr); this.kick();
  }
  private readonly viewState = { camera: this.rig.camera, azimuth: 0, elevation: 0, width: 1, height: 1, dpr: 1 };
  private view(): typeof this.viewState { const v = this.viewState; v.azimuth = this.rig.azimuth; v.elevation = this.rig.elevation; v.width = this.w; v.height = this.h; v.dpr = this.dpr; return v; }

  /* ================= the two 3D views ================= */
  /** Lowers the roof onto the house and steps in behind him, or steps out and lifts it off again. */
  setView(v: View3D, instant = false): void {
    const on = v !== 'house', first = v === 'fpp', { house, S } = this, f = this.rig.follow; if (this.swap ? this.swap.to === v : this.third === on && f.first === (on && first)) return; S.hud.setView(v);
    if (on && this.swap && this.swap.to !== 'house') { this.swap.to = v; return; } if (on && this.third && !this.swap) { this.look(first); this.kick(); return; }   // between his eyes and his shoulder it is only a step
    this.endRing(); this.avatar.cancelPath(); this.input?.letGo(); this.rig.skipIntro(); this.grace = Math.max(this.grace, 4);
    if (!on && !this.third) { this.swap = null; this.dim(false); house.setRoof(false); S.sound.roof(false); return; }   // changed his mind while the roof was still coming down
    if (instant || this.calm || !this.running) { this.swap = null; this.dim(false); house.setRoof(on, true); this.cut(v); return; }
    if (on) { house.setRoof(true); if (!this.third) S.sound.roof(true); } else this.dim(true); this.swap = { to: v, t: 0, dark: !on };
  }
  private dim(on: boolean): void { this.root.querySelector('.fade')!.classList.toggle('on', on); }
  private changeView(dt: number): void {
    const s = this.swap; if (!s) return; s.t += dt; if (!s.dark) { if (this.house.roofClosed < 1) { s.t = 0; return; } if (s.t < .16) return; s.dark = true; s.t = 0; this.dim(true); return; } if (s.t < .2) return;
    this.swap = null; this.cut(s.to); this.dim(false); if (s.to === 'house') { this.house.setRoof(false); this.S.sound.roof(false); }
  }
  /** Into his head, or out of it. */
  private look(first: boolean): void { const f = this.rig.follow, a = this.avatar; f.first = first; a.faceless = first; f.snap(a.position); f.behind(this.cars.mine?.yaw ?? (this.bike.ridden ? this.bike.yaw : f.yaw + Math.PI), true); this.resize(); this.chase(0); }
  private cut(v: View3D): void {
    const on = v !== 'house', { rig, avatar: a, talk } = this, f = rig.follow; this.third = rig.third = on; talk.close = on; talk.hover = null; if (this.input) this.input.lookMode = on; this.env.setDome(on); this.house.setZones(on); this.speedway.lift(!on); if (!on) this.env.setOutdoors(true); this.rig.setPointer(0, 0); a.setPointer(null); a.root.visible = true; f.first = a.faceless = v === 'fpp';
    if (on) { f.blocks = this.house.blocks; f.snap(a.position); if (this.seatId) f.behind(this.house.seats[this.seatId].yaw, true); else if (this.mounted) f.behind(this.cars.mine?.yaw ?? this.bike.yaw, true); else { f.yaw = CAMERA_AZIMUTH; f.pitch = .10; } } else a.setKeyLight(this.keyDir, CAMERA_AZIMUTH);
    this.resize(); if (on) this.chase(0); else { const shot = this.seatId ? this.house.seats[this.seatId].zoom ?? null : null; rig.snap(a.position, this.room); rig.focus(shot); } this.kick();
  }
  /** 0 to 1: how far he has turned to look sideways. He leans forward for that, so that his own shoulder is not in the way. */
  private turned(aside: number): number { const t = Math.min(1, Math.max(0, (Math.abs(aside) - .25) / .75)); return t * t * (3 - 2 * t); }
  private chase(dt: number): void { const a = this.avatar, f = this.rig.follow, b = this.bike, c = this.cars.mine, on = b.ridden || !!c; this.cars.inside = f.first; f.car = c ? 1 : 0; f.ride = c ? 1 : b.ridden ? b.rider.k : 0; f.rush = c ? this.cars.rush : b.rush; if (f.first) { a.eyes(f.eye); if (b.ridden) { const e = f.eye, s = Math.sin(b.yaw), q = Math.cos(b.yaw), turned = this.turned(f.aside), k = (1 - (b.rider.pillion ?? 0)) * b.rider.k ** 3 * Math.min(1, b.frame.lean / .55) ** 2 * (1 - .75 * turned), tuck = Math.min(1, b.rush * 2.2), ahead = ((e.x - b.x) * s + (e.z - b.z) * q - .14 - .13 * tuck) * k; e.x -= s * ahead; e.z -= q * ahead; e.y += (b.y + .1 + .05 * tuck + 1.33 * Math.cos(b.rider.roll) - e.y) * k; const on = turned * b.rider.k, l = .10 * Math.sign(f.aside) * on; e.x += s * .24 * on + q * l; e.z += q * .24 * on - s * l; e.y += .07 * on; } else if (c) { const s = Math.sin(c.yaw), q = Math.cos(c.yaw), on = this.turned(f.aside), l = .05 * Math.sign(f.aside) * on; f.eye.x += s * .13 * on + q * l; f.eye.z += q * .13 * on - s * l; this.cars.duck(f.eye); } f.reach = c?.model.open ? 1.05 : 1.6;   /* a little lower than his head, so that the screen and the bars are in the picture */ const r = c ? this.cars.rider : b.rider; f.tip.pitch = on ? (r.pitch ?? 0) * r.k : 0; f.tip.roll = on ? r.roll * r.k * (c ? 1 : .55) : 0; } this.rig.chase(dt, a.position, a.facing, on ? Math.max(0, c ? c.v : b.v) : a.state.v * a.scale, a.state.run > .5, a.state.sit, this.input?.locked ?? false); a.root.visible = !f.tooClose; this.house.unveil(this.rig.camera.position, a.position, dt); this.env.setOutdoors(this.house.cull(this.rig.camera)); a.setKeyLight(this.keyDir, f.yaw); }

  /* ================= the loop ================= */
  /** Any reason in the set stops the loop. Windows let the camera settle for a moment first. */
  setPaused(why: Pause, on: boolean): void { if (on) this.paused.add(why); else this.paused.delete(why); clearTimeout(this.stopTimer); if (this.input) { this.input.enabled = !this.paused.size; if (on) { this.input.release(); this.input.letGo(); this.S.sound.motorOff(); } } if (!this.paused.size) this.run(); else if (why === 'modal' && on) this.stopTimer = window.setTimeout(() => this.stop(), 750); else if (!this.paused.has('modal') || why !== 'modal') this.stop(); }
  get running(): boolean { return this.raf !== 0; }
  get stats(): { calls: number; triangles: number; textures: number; geometries: number; programs: number } { const i = this.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, textures: i.memory.textures, geometries: i.memory.geometries, programs: i.programs?.length ?? 0 }; }
  /** Counts the frames that really reach the screen, and shows a new number twice a second. */
  private meter = store.get('fps', false); private metered = { t: 0, n: 0 };
  private count(raw: number): void { const m = this.metered; m.t += raw; m.n++; if (m.t < .5) return; this.S.hud.setFps(Math.round(m.n / m.t)); m.t = m.n = 0; }
  toggleFps(): void { this.meter = !this.meter; store.set('fps', this.meter); this.metered = { t: 0, n: 0 }; this.S.hud.setFps(this.meter ? 0 : null); }
  private run(): void { if (this.raf) return; this.metered = { t: 0, n: 0 }; this.last = performance.now(); this.grace = Math.max(this.grace, 1.5); const tick = (now: number) => { this.raf = requestAnimationFrame(tick); const raw = (now - this.last) / 1000; this.last = now; if (this.meter) this.count(raw); this.watch(raw); this.frame(Math.min(.05, Math.max(0, raw))); }; this.raf = requestAnimationFrame(tick); }
  private stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; }
  private loaded = false; private jolt = false;
  /** Redraw once if the loop is asleep behind a window. */
  private kick(): void { if (!this.raf && this.loaded && !this.paused.has('hidden') && !this.paused.has('lost')) { this.renderer.info.reset(); this.render(); } }
  /** Steps down to Low when the frame rate stays poor and the visitor has not chosen a quality themselves. */
  private watch(raw: number): void { if (this.grace > 0) { this.grace -= raw; return; } const jolt = raw > .08, lone = jolt && !this.jolt; this.jolt = jolt; if (lone) return; /* a single hitch says nothing about the machine */ this.fpsT += raw; this.fpsN++; if (this.fpsT < 2) return; const fps = this.fpsN / this.fpsT; this.fpsT = this.fpsN = 0; const least = this.S.mobile ? .62 : .72; if (fps < (this.S.mobile ? 44 : 50) && this.res > least && this.dpr > .8) { this.res = Math.max(least - .02, this.res * .86); this.resize(); this.grace = 1.2; return; } this.slow = fps < 42 ? this.slow + 1 : 0; if (this.slow >= 2 && this.high && store.get('high', null) === null) { this.high = false; this.slow = 0; this.applyQuality(); this.S.hud.toast('Low quality, for smoother motion', icon.gauge); } }

  private frame(dt: number): void {
    this.renderer.info.reset();
    const { avatar: a, house, rig, input, S } = this; this.time += dt; this.frames++;
    for (const b of this.bikes) if (b !== this.bike) b.update(dt, this.reins);   // a stand still folding out
    if (this.cars.driven) this.driving(dt); else if (this.bike.ridden) this.riding(dt); else { this.bike.update(dt, this.reins); const l = Math.hypot(input.x, input.y); if (l > 0 && !this.swap) { rig.skipIntro(); const s = Math.sin(rig.azimuth), c = Math.cos(rig.azimuth); a.setMoveInput(input.x * c - input.y * s, -input.x * s - input.y * c, input.run); this.endRing(); } else { a.setMoveInput(0, 0, false); if (rig.follow.first && this.third && !a.walking && !a.busySitting && a.state.pat < .1 && !a.drinking) { const y = rig.follow.yaw + Math.PI, q = Math.atan2(Math.sin(y - a.facing), Math.cos(y - a.facing)); if (Math.abs(q) > .45) a.face(a.position.x + Math.sin(y), a.position.z + Math.cos(y)); } } }
    { const c = this.cars, b = this.bike, s = c.driven ? c.atWheel ? c.state(this.ride) : null : b.steady && b.front ? b.state(this.ride) : null; this.day.update(dt, s, c.driven ? c.gear + 1 : b.cog); c.haunt(this.day.ghost, dt); this.stranded = s && this.day.here && !this.day.held && Math.abs(s.v) < 1.5 && !onStrip(s.x, s.z) && Math.abs(trackAt(s.x, s.z).side) > HALF - 1 ? this.stranded + dt : 0; }
    this.doorKeeper(); a.pace = a.swimming ? .72 : { sand: .84, wet: .94, water: .66 }[this.under() as 'sand'] ?? 1; house.sampleLamp(a.position.x, a.position.z, this.lamp); a.setLamp(this.lamp.x, this.lamp.y, this.lamp.z); a.update(dt, this.view()); this.seats(); this.company(dt);
    const active = !this.paused.size && !rig.introPlaying && !a.busySitting && !this.swap && !this.mounted && !this.boarding; this.talk.update(a.position, a.facing, rig.camera, this.w, this.h, active, this.rested); if (this.talk.room !== this.room) { this.room = this.talk.room; } { const { x, z } = a.position, line = atStrip(x, z), far = line || atTrack(x, z); S.hud.setRoom(line ? 'strip' : far ? 'track' : this.room, line ? STRIP_NAME : far ? TRACK_NAME : this.room === 'outside' ? onSand(a.position.x, a.position.z) ? BEACH_NAME : OUTSIDE_NAME : ROOMS[this.room].name); } this.actions();
    house.update(dt, this.time, this.room); this.changeView(dt); if (this.third) this.chase(dt); else rig.update(dt, a.position, this.room); { const b = this.bikes[0]; b.light(house.night, house.sees(b.x, b.z)); } this.cats.light(rig.camera, this.house.uniforms.uUnitPx.value as number); this.env.update(rig.camera, a.drinking); this.speedway.update(rig.camera, this.env.outdoors, house.night); this.cars.render(rig.camera, this.speedway.group.visible, this.speedway.detail, house.night); this.rack.render(rig.camera, this.speedway.group.visible, this.speedway.detail, house.night); this.outdoors(dt); this.getting(dt); if (a.walked > 12) S.feats.unlock('welcome'); if (a.walked > 4) S.hud.fadeHint();
    { const u = this.ringU.uLife; if (this.ringOn && !a.walking && !a.busySitting && !this.bike.travelling) this.ringOn = false; u.value += ((this.ringOn ? .82 + .18 * Math.sin(this.time * 7) : 0) - u.value) * (1 - Math.exp(-(this.ringOn ? 14 : 9) * dt)); this.ring.visible = u.value > .02; }
    this.mirror(); const calls = this.renderer.info.render.calls; this.render(dt); this.drawn = this.renderer.info.render.calls - calls;
  }
  /** What the mirrors of the car show, a part of the picture in each frame, and only for eyes that can see them: the same world, culled for a camera that looks back. */
  private mirror(): void {
    const { cars, house, env, speedway, rack, mirrors: M } = this, c = cars.mine, on = !!c && this.rig.follow.first && this.third && !this.swap; if (!on || !c) { if (M) M.mesh.visible = false; return; } const m = this.mirrors ??= new Mirrors(this.scene); if (this.mirrorOf !== c.i) { this.mirrorOf = c.i; m.fit(c.pit.panes); } m.mesh.matrix.copy(cars.body); m.mesh.matrixWorld.copy(cars.body); m.mesh.visible = true; m.pace = this.S.mobile || !this.high || this.drawn > 60 ? 1 : 2;
    const sight = (q: THREE.PerspectiveCamera): void => { env.setOutdoors(house.cull(q)); env.update(q, true); speedway.update(q, env.outdoors, house.night); cars.render(q, speedway.group.visible, speedway.detail, house.night); rack.render(q, speedway.group.visible, speedway.detail, house.night); }; if (m.fresh) m.aim(cars.body, c.model.shape.z0); sight(m.camera); m.paint(this.renderer); sight(this.rig.camera);
  }
  /** Draw calls of the last frame without the mirrors. */
  private drawn = 0;
  private mirrors: Mirrors | null = null; private mirrorOf = -1;
  /** The sea and its sharks, the music, and the achievements that count something. */
  private outdoors(dt: number): void {
    const { avatar: a, S, bike } = this, p = a.position, out = this.room === 'outside', sharks = this.env.sharks; sharks.view = this.rig.follow.yaw; sharks.update(dt, p.x, p.z, out, a.swimming); a.held = sharks.hold; if (!this.third || this.env.outdoors) this.env.life.update(dt, p.x, p.z, this.cars.mine ? Math.abs(this.cars.mine.v) : bike.ridden ? Math.abs(bike.v) : a.state.v * a.scale, this.rig.camera.position); this.peril(dt);
    if (!S.feats.has('sharks')) { this.watched = out && !this.rig.introPlaying && !bike.ridden && sharks.spotted(this.rig.camera, p.x, p.z, this.v) ? this.watched + dt : 0; if (this.watched > .9) S.feats.unlock('sharks'); }
    const car = this.cars.mine, v = Math.abs(car?.v ?? (bike.steady ? bike.v : 0)), kind = car?.model.id ?? (bike.steady ? bike.id : ''); if (kind !== this.kind) { this.kind = kind; this.ridden = 0; }
    if (out && kind && (car ? this.cars.atWheel : bike.front)) { this.ridden += v * dt; if (this.ridden > 25) { S.feats.unlock(car ? 'driver' : 'rider'); this.tried(car ? 'cars' : 'bikes', kind, car ? this.cars.all.length : this.bikes.length, car ? 'collector' : 'bikes'); } if (this.day.here && v * 7.2 >= 250) S.feats.unlock('speed'); }
    if (kind && !(car ? this.cars.atWheel : bike.front)) S.feats.unlock('passenger'); this.swum = a.swimming ? this.swum + dt : 0; if (this.swum > 1.5 && !this.doom) S.feats.unlock('swim');
    this.seaside(dt, out);
    if (this.playing) { const d = Math.hypot(p.x - 5.1, p.z + .26); S.sound.recordNear((this.room === 'living' ? .95 : out ? .14 : .32) * Math.max(.25, 1 - d / 22)); }
  }
  /** What he sits in, and how long he has been swimming. */
  private kind = ''; private swum = 0; private readonly tries: Record<string, Set<string>> = Object.fromEntries(['cars', 'bikes', 'horns', 'cats', 'places'].map(k => [k, new Set(store.get<string[]>('tried-' + k, []))]));
  /** Ticks something off one of his lists, and unlocks `feat` once `all` of them are on it. */
  private tried(list: string, id: string, all: number, feat: AchievementId): void { const s = this.tries[list]; if (!s.has(id)) { s.add(id); store.set('tried-' + list, [...s]); } if (s.size >= all) this.S.feats.unlock(feat); }
  private hops = 0; private marched = 0; private looked = 0;
  /** The achievements for getting about: where he has been, how he drives, and who walks with him. */
  private getting(dt: number): void {
    const { avatar: a, S } = this, { x, z } = a.position; if (this.swap || this.boarding || this.doom || this.rig.introPlaying) return;
    const place = atStrip(x, z) ? 'strip' : atTrack(x, z) ? 'track' : this.room !== 'outside' ? this.room : onSand(x, z) ? 'beach' : ''; if (place) this.tried('places', place, 8, 'tour');
    if (!this.mounted && !a.busySitting && !a.swimming && this.cats.all.every(c => c.following)) { this.marched += a.state.v * a.scale * dt; if (this.marched > 40) S.feats.unlock('parade'); }
    if (this.inCharge && this.third && this.rig.follow.first) { this.looked += Math.abs(this.cars.mine?.v ?? this.bike.v) * dt; if (this.looked > 300) S.feats.unlock('eyes'); }
    if (this.inCharge && atStrip(x, z) && Math.abs(this.cars.mine?.v ?? this.bike.v) * 7.2 >= 300) S.feats.unlock('fast');
  }
  /** Two low notes, quicker the nearer they are; and once they have him, the dark, and a fresh start where the visit began. */
  private peril(dt: number): void {
    const { avatar: a, S } = this, sharks = this.env.sharks, near = sharks.threat; if (near > 0 && !this.doom && (this.beat -= dt) < 0) { this.beat = 1.7 - 1.0 * near; S.sound.dread(near); } if (!this.doom) return;
    const was = this.doomed, t = this.doomed += dt, fade = this.root.querySelector<HTMLElement>('.fade')!, p = a.position; a.cancelPath(); this.rig.follow.wide = 1; const at = (q: number) => was < q && t >= q; if (at(CATCH - .1)) { S.sound.bite(); if (S.mobile) navigator.vibrate?.([60, 40, 160]); } if ((t > CATCH - .15 && t < CATCH + .35 || t > CRASH && t < CRASH + .4) && Math.floor(t * 12) !== Math.floor(was * 12)) this.kickUp(p.x, p.z, null, 10, true, 2); if (at(DARK)) fade.classList.add('on', 'bite'); if (t < OVER) return;
    this.doomed = -1; this.wake(); fade.classList.remove('on'); setTimeout(() => fade.classList.remove('bite'), 700); S.hud.toast('The sharks got you!', icon.close); S.feats.unlock('bait');
  }
  /** Back to where the visit began, dry and in one piece. */
  private wake(): void { this.rig.follow.wide = 0; const a = this.avatar, s = ROOMS.living, p = a.position; a.drown(false); this.env.sharks.calmDown(); a.place(s.spawn[0], s.spawn[1], s.yaw); this.cats.bring(p.x, p.z, a.facing); this.room = 'living'; this.rig.focus(null); if (this.third) { this.rig.follow.snap(p); this.rig.follow.behind(s.yaw, true); this.chase(0); } else this.rig.snap(p, 'living'); }
  /** What is under his feet, or under the thing he is standing on. */
  private under(): Surface { const p = this.avatar.position; if (this.avatar.state.deep > .3) return 'water'; return this.avatar.state.ground - groundAt(p.x, p.z) > .04 ? this.room === 'outside' ? 'stone' : 'wood' : surfaceAt(p.x, p.z); }
  /** Sand or water thrown up at a spot, away from `yaw`, or all round if there is none. */
  private kickUp(x: number, z: number, yaw: number | null, n: number, water: boolean, hard: number): void {
    if (this.calm) return; const y = Math.max(groundAt(x, z), water ? -.79 : -9) + .03; for (let i = 0; i < n; i++) { const a = yaw === null ? Math.random() * 6.283 : yaw + Math.PI + (Math.random() - .5) * (water ? 2.6 : 1.1), v = (.5 + Math.random() * 1.3) * hard; this.tracks.spray(x + Math.sin(a) * .08, y, z + Math.cos(a) * .08, Math.sin(a) * v, (.9 + Math.random() * 1.4) * hard, Math.cos(a) * v, water ? .022 + Math.random() * .022 : .035 + Math.random() * .045, water); }
  }
  /** The sound of the waves, the marks he leaves, and the ball. */
  private seaside(dt: number, out: boolean): void {
    const { bike: b, avatar: a, tracks: t, ball, feet: F, S } = this, p = a.position, d = shoreAt(p.x, p.z), near = (out ? .10 + .55 * Math.max(0, 1 - Math.max(0, d) / 12) ** 1.6 : .035); this.near += (near - this.near) * (1 - Math.exp(-2 * dt)); S.sound.sea(this.near);
    if (b.steady && b.front) { const v = Math.abs(b.v), soft = b.on === 'sand' || b.on === 'wet'; this.rolled += v * dt; if (soft && this.rolled > .30) { const [hx, hz] = b.heel, [fx, fz] = b.toe, l = Math.min(.62, this.rolled + .05); t.tyre(hx, hz, b.yaw, l, .105, b.on === 'wet'); if (Math.abs(b.turning) > .25) t.tyre(fx, fz, b.yaw + b.steering, l, .062, b.on === 'wet'); this.rolled = 0; } else if (!soft) this.rolled = Math.min(this.rolled, .30);
      if (b.digging > .12 && v > .4 && (this.dust += b.digging * dt * 34) > 1) { const [hx, hz] = b.heel, n = Math.min(3, Math.floor(this.dust)); this.dust -= n; this.kickUp(hx, hz, b.yaw + (b.v < 0 ? Math.PI : 0), n, b.on === 'water', .55 + .75 * Math.min(1, v / 6)); } }
    const [m, f, r] = F, c = this.cars.mine; if (c) this.wheels(dt, c); if (c) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), q = c.model.shape; m.r = 0; m.x = m.z = 99; for (const [o, w] of [[f, q.front.z + .5], [r, q.rear.z]] as [Foot, number][]) { o.x = c.x + s * w; o.z = c.z + k * w; o.y = groundAt(o.x, o.z); o.vx = s * c.v; o.vz = k * c.v; } } else if (b.ridden) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), [hx, hz] = b.heel, [fx, fz] = b.toe; m.r = 0; m.x = m.z = 99; for (const [q, x, z] of [[f, fx, fz], [r, hx, hz]] as [Foot, number, number][]) { q.x = x; q.z = z; q.y = groundAt(x, z); q.vx = s * b.v; q.vz = c * b.v; } } else { const v = a.state.v * a.scale; m.r = .24; m.x = p.x; m.z = p.z; m.y = p.y; m.vx = Math.sin(a.state.turn) * v; m.vz = Math.cos(a.state.turn) * v; for (const [q, [x, z]] of [[f, b.toe], [r, b.heel]] as [Foot, [number, number]][]) { q.x = x; q.z = z; q.y = groundAt(x, z); q.vx = q.vz = 0; } }
    ball.update(dt, F); const seen = !this.third || this.house.sees(p.x, p.z) && this.env.outdoors || roomAt(ball.x, ball.z) === this.room; ball.mesh.visible = seen && ball.near(this.rig.camera); t.shadow(ball.x, ball.z, ball.mesh.visible ? .19 : 0, ball.up); t.update(!this.third || this.env.outdoors);
  }
  /** What is fast enough to smear: a ride, or a run a little. Null while nothing is. */
  private motion(): Motion | null {
    if (!this.third || this.swap || !this.smear || this.boarding) return null; const c = this.cars.mine, b = this.bike, M = this.moving, up = (a: number, e: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (e - a))); return t * t * (3 - 2 * t); }; M.other = null; if (this.day.ghost) { const g = this.day.ghost; M.other = this.rival; M.other.at.makeRotationY(g.yaw).setPosition(g.x, 0, g.z); }
    if (c) { const s = c.model.shape; M.speed = c.v; M.k = up(4, 20, Math.abs(c.v)); M.body.at.copy(this.cars.body); M.body.mid = [0, .96, (s.z0 + s.z1) / 2]; M.body.half = [c.half + .16, .93, (s.z1 - s.z0) / 2 + .14]; M.wheels = [[s.front, 1], [s.front, -1], [s.rear, 1], [s.rear, -1]].map(([w, q]) => { const o = w as typeof s.front; return { x: o.x * (q as number), y: o.r, z: o.z, r: o.r }; }); M.wide = s.rear.w * .5 + .05; M.steer = c.steer; return M; }
    if (b.ridden) { const f = b.frame; M.speed = b.v; M.k = up(3, 14, Math.abs(b.v)); M.body.at.copy(b.body); M.body.mid = [0, 1.0, 0]; M.body.half = [.58, .97, 1.22]; M.wheels = [{ x: 0, y: f.front.r, z: f.front.z, r: f.front.r }, { x: 0, y: -9, z: 0, r: .01 }, { x: 0, y: f.rear.r, z: f.rear.z, r: f.rear.r }]; M.wide = .11; M.steer = b.steered; return M; }
    const a = this.avatar, v = a.state.v * a.scale; if (v < 3) return null; M.speed = v; M.k = .55 * up(3, 5.5, v); M.body.at.makeTranslation(a.position.x, a.position.y, a.position.z); M.body.mid = [0, 1.0, 0]; M.body.half = [.75, 1.0, .75]; M.wheels = []; const q = this.cats.all.find(c => c.following && !c.held); if (q) { M.other = this.beside; M.other.at.makeTranslation(q.x, q.y, q.z); } return M;
  }
  private readonly moving: Motion = { speed: 0, k: 0, body: { at: new THREE.Matrix4(), mid: [0, 0, 0], half: [1, 1, 1] }, other: null, wheels: [], wide: .2, steer: 0 }; private readonly beside = { at: new THREE.Matrix4(), mid: [0, .32, 0] as [number, number, number], half: [.5, .31, .5] as [number, number, number] }; private readonly rival = { at: new THREE.Matrix4(), mid: [0, 1.0, 0] as [number, number, number], half: [1.25, .97, 2.7] as [number, number, number] }; private blur: MotionBlur | null = null; private smear = store.get('blur', !matchMedia('(prefers-reduced-motion: reduce)').matches);
  toggleBlur(): void { this.smear = !this.smear; store.set('blur', this.smear); if (!this.smear) this.blur?.free(); this.S.hud.setBlur(this.smear); this.S.hud.toast(this.smear ? 'Motion blur on' : 'Motion blur off', icon.wind); }
  private render(dt = 0): void { const r = this.renderer; this.house.renderShadow(r); this.avatar.renderShadow(r, this.scene); r.setRenderTarget(null); const M = this.motion(); if (M || this.blur) { this.blur ??= new MotionBlur(r); this.blur.taps = this.high ? 10 : 6; if (this.blur.draw(this.scene, this.rig.camera, dt, M)) return; } r.clear(); r.render(this.scene, this.rig.camera); }
  private endRing(): void { this.ringOn = false; }

  /* ================= the cars ================= */
  /** On the motorbike or in a car. */
  private get mounted(): boolean { return this.bike.ridden || this.cars.driven; }
  /** Something big stands somewhere else now: new routes, please. */
  private moved(): void { this.path.stale(); this.lanes.forEach(l => l.stale()); this.cats.moved(); }
  /** A blink of darkness, with something happening in it. */
  private blink(then: () => void): void { if (this.boarding) return; this.boarding = true; this.dim(true); setTimeout(() => { this.boarding = false; then(); this.dim(false); }, 210); }
  /** At the wheel or at the bars, and not just along for the ride. */
  private get inCharge(): boolean { return this.cars.driven ? this.cars.atWheel : this.bike.steady && this.bike.front; }
  /** Says how to get to where the driving is done. */
  private toSeat(): void { if (this.time < this.told) return; this.told = this.time + 4; this.S.hud.toast(this.S.mobile || this.input.touch ? 'Change seat to drive' : 'Press Q to take the wheel', icon.seat); }
  private told = 0;
  /** On to the next seat, without getting out. */
  changeSeat(): void {
    if (this.paused.size || this.boarding || this.swap || this.doom) return; const { cars, bike, S } = this; if (cars.driven) { const was = cars.atWheel, q = cars.mine!.chairs.length > 1 ? cars.swap() : null; if (!q) { if (cars.mine!.chairs.length > 1 && !cars.stopping) S.hud.toast('Stop first', icon.seat); return; } if (was) { this.honk(false); S.sound.motorOff(); if (this.day.on) this.day.stop(); } S.sound.sit(); S.hud.toast(`Now in ${q.name}`, icon.seat); if (this.third) this.rig.follow.behind(cars.mine!.yaw, true); }
    else if (bike.steady) { const was = bike.front; if (!bike.swap()) { S.hud.toast('Stop first', icon.seat); return; } if (was) { this.honk(false); S.sound.motorOff(); if (this.day.on) this.day.stop(); } S.hud.toast(bike.front ? 'In front, at the bars' : 'On the seat behind', icon.seat); }
  }
  /** Every vehicle has its own. Only whoever drives can reach it. */
  honk(on: boolean): void {
    const { S, cars, bike } = this; S.hud.press('horn', on); if (!on) { S.sound.horn(null); return; } if (this.paused.size || this.boarding) return;
    const name = (id: string): string => id === 'bike' ? 'superbike' : id.replace(/^(bike|car)-/, ''), near = this.talk.near, k = cars.driven ? cars.mine!.model.id : bike.steady ? name(bike.id) : near?.kind === 'bike' || near?.kind === 'car' ? name(near.id) : null; if (!k) return;
    S.sound.unlock(); if (S.sound.muted) { const now = performance.now(); if (now - this.hushed > 4000) { this.hushed = now; S.hud.toast('Sound is off', icon.horn); } return; } S.sound.horn(k); this.tried('horns', k, 10, 'horns');
  }
  /** When the visitor was last told that the sound is off. */
  private hushed = -9999;
  private board(i: number, seat = 0): void {
    const { S, cars, rig } = this; S.sound.door(true); this.blink(() => { if (this.doom || this.avatar.busySitting) return; const c = cars.all[i]; cars.enter(i, seat); this.avatar.setRide(cars.rider); this.moved(); S.hud.setRiding(true, true); S.hud.toast(seat ? `${c.model.name}: ${c.chairs[seat].name}` : c.model.name, icon.flag); S.sound.door(false); if (this.third) { rig.follow.snap(this.avatar.position); rig.follow.behind(c.yaw, true); } });
  }
  private alight(): void { const { S, rig, avatar: a } = this; this.honk(false); S.sound.motorOff(); S.sound.door(true); this.blink(() => this.leaveCar(() => { if (this.third) { rig.follow.snap(a.position); rig.follow.behind(a.facing, true); } S.sound.door(false); })); }
  private leaveCar(then?: () => void): void { const q = this.cars.drop(); if (!q) return; this.S.sound.motorOff(); this.avatar.place(q[0], q[1], q[2]); this.S.hud.setRiding(false); this.rig.wide = 0; this.rig.lead(0, 0); then?.(); }
  /** One frame at the wheel. */
  private driving(dt: number): void {
    const { cars, avatar: a, rig, S } = this, c = cars.mine!, r = this.hold(); if (!cars.atWheel && (r.gas || r.turn || r.to)) this.toSeat(); cars.update(dt, r, this.day.held); if (!cars.mine) return; a.setRide(cars.rider); rig.wide = 1.1 + .9 * cars.rush; rig.lead(c.v * Math.sin(c.yaw) * .7, c.v * Math.cos(c.yaw) * .7);
    if (cars.atWheel && (!cars.stopping || Math.abs(c.v) > .5)) S.sound.motor(cars.rpm, cars.load, cars.rush, this.third ? rig.follow.first ? .8 : 1 : .72, cars.on === 'sand' || cars.on === 'wet' ? 'sand' : cars.on === 'water' ? 'water' : cars.on === 'grass' ? 'grass' : 'road', c.model.voice, cars.slip);
  }
  /** Marks on the sand, rubber on the road, and what the wheels throw up. */
  private wheels(dt: number, c: NonNullable<Cars['mine']>): void {
    const v = Math.hypot(c.v, c.u), on = this.cars.on, soft = on === 'sand' || on === 'wet', slip = this.cars.slip, R = c.model.shape.rear, s = Math.sin(c.yaw), k = Math.cos(c.yaw), way = Math.atan2(s * c.v + k * c.u, k * c.v - s * c.u); this.skidded += v * dt; if (!soft && slip < .32) this.skidded = Math.min(this.skidded, .5);
    if (this.skidded > .5 && (soft || slip > .32)) { for (const w of [1, -1]) this.tracks.tyre(c.x + s * R.z + k * R.x * w, c.z + k * R.z - s * R.x * w, way, Math.min(1, this.skidded + .08), R.w, on !== 'sand'); this.skidded = 0; }
    const dig = soft || on === 'water' ? Math.min(1, v / 8) : on === 'grass' ? slip * .8 : 0; if (dig > .1 && v > 1 && (this.dust += dig * dt * 40) > 1) { const n = Math.min(4, Math.floor(this.dust)); this.dust -= n; for (const w of [1, -1]) this.kickUp(c.x + s * R.z + k * R.x * w, c.z + k * R.z - s * R.x * w, way, Math.ceil(n / 2), on === 'water', .7 + .9 * Math.min(1, v / 14)); }
  }
  /** Back on the asphalt, facing the right way. */
  recover(): void { const { cars, bike, day } = this; if (this.paused.size || !day.here || day.held || !this.inCharge) return; const at = cars.mine ?? bike; this.blink(() => { const p = day.rescue(at.x, at.z, this.vacant); if (cars.driven) cars.put(p.x, p.z, p.yaw); else if (bike.steady) bike.put(p.x, p.z, p.yaw); else return; this.settleCamera(p.yaw); }); }
  /** No parked car or motorbike near this spot? */
  private readonly vacant = (x: number, z: number): boolean => { const { cars, bikes, bike } = this; return !cars.all.some(c => c !== cars.mine && Math.hypot(c.x - x, c.z - z) < 5.2) && !bikes.some(b => !(b === bike && b.ridden) && Math.hypot(b.x - x, b.z - z) < 3.6); };
  /** Before a race the marshals clear the road: whatever was left standing on the track or beside it, or on the strip, goes back to its place. */
  private clearTrack(): number {
    const { cars, bikes } = this, g = gridSpot(0), straight = this.day.drag.here, inWay = (x: number, z: number): boolean => straight ? z < -56 && onStrip(x, z) : Math.hypot(x - g.x, z - g.z) < 7.5 || x > YARD.x1 - .6 && Math.abs(trackAt(x, z).side) < HALF + 2.6; type Spot = { x: number; z: number }; const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
    let n = cars.tidy(inWay); for (const b of bikes) if (!b.ridden && inWay(b.x, b.z)) { b.tidy(); n++; }
    // someone else may be standing in the place it came back to: then that one goes home as well
    for (let more = true, k = 0; more && k < 18; k++) { more = false; const all = [...cars.all.filter(c => c !== cars.mine).map(c => ({ at: c as Spot, home: c.home as Spot, r: 2.2 })), ...bikes.filter(b => !b.ridden).map(b => ({ at: b as Spot, home: b.home as Spot, r: .7 }))], taken = (at: Spot, home: Spot, r: number): boolean => far(at, home) > .3 && all.some(o => o.at !== at && far(o.at, o.home) < .3 && far(o.home, at) < o.r + r); const m = cars.tidy((_x, _z, c) => taken(c as unknown as Spot, c.home, 2.2)); if (m) { n += m; more = true; continue; } for (const b of bikes) if (!b.ridden && taken(b, b.home, .7)) { b.tidy(); n++; more = true; break; } }
    if (n) this.moved(); return n;
  }
  private settleCamera(yaw: number): void { const { cars, bike, avatar: a, rig } = this; a.setRide(cars.driven ? cars.rider : bike.rider); a.update(0, this.view()); if (this.third) { rig.follow.snap(a.position); rig.follow.behind(yaw, true); } else rig.snap(a.position, 'outside'); }
  /** Three laps against the clock, and against his own best lap: to the grid, and wait for the lights. */
  private toggleRace(): void {
    const { cars, bike, day, S } = this; if (!day.here || this.boarding) return; if (!this.inCharge) { this.toSeat(); return; } if (day.on) { day.stop(); S.hud.toast('Race stopped', icon.flag); return; }
    this.blink(() => { const n = this.clearTrack(), p = day.drag.here ? day.drag.spot() : gridSpot(0); if (n) S.hud.toast(n > 1 ? `${n} parked vehicles cleared` : 'Parked vehicle cleared', icon.flag); if (cars.driven) cars.put(p.x, p.z, p.yaw); else if (bike.steady) bike.put(p.x, p.z, p.yaw); else return; this.settleCamera(p.yaw); day.start(); });
  }

  /* ================= the motorbike ================= */
  /** What his hands ask for: gas, brake, left and right, or a direction to point at. */
  private hold(): App['reins'] {
    const { input, rig, reins: r } = this, l = Math.hypot(input.x, input.y); r.gas = r.turn = 0; r.to = null; r.fast = input.run; r.brake = input.hold; this.avatar.setMoveInput(0, 0, false);
    if (l > 0 && !this.swap) { rig.skipIntro(); this.endRing(); if (this.third || !input.pointing) { const k = input.pointing ? 1 : 1 / Math.max(Math.abs(input.x), Math.abs(input.y)); r.gas = input.y * k; r.turn = -input.x * k; if (input.pointing && l > .3 && input.y > -.35) r.gas = Math.max(input.y, .30); } else { const s = Math.sin(rig.azimuth), c = Math.cos(rig.azimuth); this.aim[0] = input.x * c - input.y * s; this.aim[1] = -input.x * s - input.y * c; r.to = this.aim; } } return r;
  }
  /** One frame in the saddle. The keys handle it like a bike in both views: gas, brake, left, right. The thumbstick does the same behind him, and from above it points where to go. */
  private riding(dt: number): void {
    const { bike, avatar: a, rig, S } = this, r = this.hold(); if (!bike.front && bike.steady && (r.gas || r.turn || r.to)) this.toSeat(); if (this.day.held) { r.gas = r.turn = 0; r.to = null; r.brake = true; }
    const steady = bike.steady; bike.update(dt, r); if (bike.steady && !steady) this.S.hud.setRiding(true); rig.wide = !bike.ridden ? 0 : this.room === 'outside' ? .8 + .9 * bike.rush : .25; rig.lead(bike.ridden ? bike.v * Math.sin(bike.yaw) : 0, bike.ridden ? bike.v * Math.cos(bike.yaw) : 0); if (!bike.ridden) { a.place(bike.rider.x, bike.rider.z, bike.rider.yaw); S.sound.motorOff(); S.hud.setRiding(false); this.endRing(); return; } a.setRide(bike.rider); if (bike.phase === 'dismount' || !bike.front) S.sound.motorOff(); else S.sound.motor(bike.rpm, bike.load, bike.rush, this.third ? 1 : .72, bike.on === 'sand' || bike.on === 'wet' ? 'sand' : bike.on === 'water' ? 'water' : bike.on === 'grass' ? 'grass' : 'road', bike.voice);
  }
  /** Goes round to its side first, so that he never climbs on through it. */
  private mount(near = false, i = this.bikes.indexOf(this.bike), behind = false): void {
    const a = this.avatar, next = this.bikes[i]; if (this.mounted) return; if (next !== this.bike) { for (const p of this.passes) { p.delete(this.bike.id); p.add(next.id); } this.bike = next; this.lanes.forEach(l => l.stale()); } const [x, z] = this.bike.item.spot; if (!near && Math.hypot(a.position.x - x, a.position.z - z) > .4 && this.walk(x, z, () => this.mount(true, i, behind), true)) return; a.cancelPath(); this.endRing(); this.bike.mount(a.position, a.facing, behind); this.path.stale(); this.cats.moved(); if (this.third) this.rig.follow.behind(this.bike.yaw); if (i) this.S.hud.toast(this.bike.name, icon.flag);
  }
  jump(): void { const a = this.avatar; if (this.paused.size || this.swap || this.mounted || this.boarding || this.doom) return; if (this.rig.introPlaying) { this.rig.skipIntro(); return; } if (a.busySitting) this.stand(); else if (a.jump() && ++this.hops >= 25) this.S.feats.unlock('jumps'); }

  /* ================= the cat ================= */
  private company(dt: number): void {
    const h = this.him, a = this.avatar, b = this.bike; h.x = a.position.x; h.z = a.position.z; h.yaw = a.facing; h.v = a.state.v * a.scale; h.seat = a.busySitting && !a.walking ? this.seatId : ''; h.riding = b.ridden && b.front && b.rider.k > .5; h.driving = this.cars.driven; if (this.cars.mine) h.v = Math.abs(this.cars.mine.v); h.bike.x = b.x; h.bike.z = b.z; h.bike.yaw = b.yaw; h.bike.v = b.v; h.bike.at = b.bones[b.first]; h.bike.seat = b.frame.pillion; h.arms.copy(a.arms); this.rested = h.v < .15 && !a.airborne ? this.rested + dt : 0; if (shoreAt(h.x, h.z) > .9) { this.dry[0] = h.x; this.dry[1] = h.z; } else if (this.cats.held && !a.airborne && a.position.y < WATER_Y + .05) this.letGo(); this.cats.update(dt, h); a.carrying = !!this.cats.held;
    if (!this.met && this.talk.near?.kind === 'cat' && this.rested > .4) { this.met = true; this.S.hud.toast(this.S.mobile || this.input.touch ? 'The cats like to be carried' : 'C calls all the cats', icon.paw); }
  }
  /** Comes along from now on, or stays behind. Works from anywhere in the house and the garden. */
  callCat(): void { if (this.paused.size || this.swap || this.rig.introPlaying) return; const on = !this.cats.following; if (on) this.S.sound.whistle(); this.cats.setFollowing(on); this.S.hud.toast(on ? 'The cats are coming' : 'The cats stay here', icon.paw); }
  /** Takes the cat beside him in his arms, or puts down the one he has. */
  carry(): void {
    if (this.paused.size || this.swap || this.boarding || this.doom || this.mounted || this.rig.introPlaying) return; const { cats, avatar: a, talk } = this, p = a.position; if (cats.held) { const c = cats.held; if (!cats.putDown({ x: p.x, z: p.z, yaw: a.facing })) this.S.hud.toast('No room here', icon.close); else if (!c.following) a.stroke(.5); return; } if (a.busySitting || a.swimming || a.drinking) return;
    const near = talk.near?.kind === 'cat' ? cats.of(talk.near) : cats.near(p.x, p.z, 1.3); if (near) this.lift(near);
  }
  /** He bends down to it, and comes up with it in his arms. */
  private lift(c: Cat): void { const a = this.avatar; a.cancelPath(); this.endRing(); a.face(c.x, c.z); a.stroke(.55); c.wait(); setTimeout(() => { if (!this.running || this.cats.held || c.aboard || a.busySitting || this.mounted || Math.hypot(c.x - a.position.x, c.z - a.position.z) > 2) return; this.cats.pickUp(c); this.S.feats.unlock('cat'); this.tried('cats', c.look.id, this.cats.all.length, 'armful'); }, 380); }
  /** Whatever he does next needs both hands. */
  private letGo(): void { const { cats, avatar: a } = this, c = cats.held, p = a.position; if (!c || cats.putDown({ x: p.x, z: p.z, yaw: a.facing })) return; const d = this.dry; cats.held = null; c.held = false; c.bring(d[0], d[1], a.facing); }
  /** The second thing to do with whatever is near. */
  second(): void { if (this.paused.size) return; if (this.cars.driven || this.bike.steady) { this.toggleRace(); return; } if (this.avatar.busySitting || this.bike.ridden || this.boarding) return; { const n = this.talk.near; if (n?.kind === 'bike') { this.use(n, true); return; } if (n?.kind === 'car') { if (this.cars.doorSeats(n).then >= 0) this.use(n, true); return; } } if (this.cats.held) { this.avatar.stroke(2.4); this.cats.held.stroke(); this.purring(this.cats.held); return; } const p = this.avatar.position, c = this.talk.near?.kind === 'cat' ? this.cats.of(this.talk.near) : this.cats.near(p.x, p.z, 1.7); if (c && roomAt(c.x, c.z) === this.room) this.petCat(c); }
  private petCat(c: Cat): void {
    const a = this.avatar; if (this.cats.held) return; a.cancelPath(); this.endRing(); a.face(c.x, c.z); a.stroke(2.9); c.stroke(); this.purring(c);
  }
  private purring(c: Cat): void {
    this.S.feats.unlock('cat'); const seen = () => { if (!this.running || c.aboard) return; const f = c.rig.face; this.talk.hearts([f.x, f.y + .12, f.z], this.rig.camera, this.w, this.h, icon.heart); }; setTimeout(seen, 700); setTimeout(seen, 1700);
  }
  private feedCat(): void { this.letGo(); const c = this.cats, full = !c.hungry, [x, , z] = this.house.interactables.find(i => i.kind === 'bowls')!.anchor; this.avatar.face(x, z); if (full) { this.S.sound.whistle(); c.dinner(false); this.S.hud.toast('Dinner time!', icon.bowl); } else { this.avatar.stroke(1.5); this.S.sound.pour(); c.dinner(true); this.S.hud.toast('Bowls are full', icon.bowl); } }

  /* ================= walking and doors ================= */
  private tap(x: number, y: number): void {
    if (this.swap || this.doom || this.boarding) return; if (this.rig.introPlaying) { this.rig.skipIntro(); return; } if (this.mounted && this.third && !this.input.touch) { void this.input.capture(); return; } const p = this.talk.pick(x, y, this.w, this.h, this.rig.camera); if (p.item) { this.goUse(p.item); return; }
    if (this.third && !this.input.touch) { void this.input.capture().then(ok => { if (!ok && p.floor) this.walk(p.x, p.z); }); return; } if (p.floor) this.walk(p.x, p.z);
  }
  private walk(x: number, z: number, then?: () => void, quiet = false): boolean {
    const a = this.avatar, on = this.bike.ridden; if (this.cars.driven) return false; if (on && !(this.bike.steady && this.bike.front)) return false; let map = this.path, path: number[] | null = null; if (on) for (map of [...this.lanes, this.path]) { path = map.find(this.bike.x, this.bike.z, x, z); if (path) break; } else path = this.swimTo(x, z) ?? map.find(a.position.x, a.position.z, x, z); if (!path) return false; let l = 0, px = a.position.x, pz = a.position.z; for (let i = 0; i < path.length; i += 2) { l += Math.hypot(path[i] - px, path[i + 1] - pz); px = path[i]; pz = path[i + 1]; }
    if (on) this.bike.follow(this.squareUp(path), map); else a.followPath(path, l > 6, then); this.ring.position.set(px, Math.max(groundAt(px, pz), -.79) + .045, pz); this.ringOn = true; this.ringU.uLife.value = Math.max(.3, this.ringU.uLife.value); if (!quiet) this.S.sound.click(); return true;
  }
  /** A way that leads through the sea: down to the water, round the island if it lies between, and out again. Null if his feet stay on the ground. */
  private swimTo(x: number, z: number): number[] | null {
    const p = this.avatar.position, wet = (u: number, v: number) => shoreAt(u, v) < -WADE + .25, a = wet(p.x, p.z), b = wet(x, z); if (!a && !b) return null; if (atTrack(p.x, p.z) || atTrack(x, z)) { const n = Math.ceil(Math.hypot(x - p.x, z - p.z)); for (let i = 1; i < n; i++) { const u = p.x + (x - p.x) * i / n, v = p.z + (z - p.z) * i / n; if (!wet(u, v) && !this.house.collisions.free(u, v, .3)) return null; } return [x, z]; } const from: number[] = [], to: number[] = []; let [sx, sz] = [p.x, p.z], [ex, ez] = [x, z];
    const dock = (u: number, v: number): number[] | null => { for (const d of [0, .1, -.1, .22, -.22, .4, -.4]) { const c = Math.cos(d), s = Math.sin(d), i = u - 3.75, j = v - 4, [q, r] = seaSpot(3.75 + i * c + j * s, 4 + j * c - i * s, .5); if (this.house.collisions.free(q, r, .3)) return [q, r]; } return null; };
    if (!a) { const q = dock(x, z), w = q && this.path.find(p.x, p.z, q[0], q[1]); if (!w) return null; from.push(...w); [sx, sz] = q; } if (!b) { const q = dock(p.x, p.z), w = q && this.path.find(q[0], q[1], x, z); if (!w) return null; to.push(q[0], q[1], ...w); [ex, ez] = q; }
    const ang = (u: number, v: number) => Math.atan2(u - 3.75, v - 4), a0 = ang(sx, sz), short = Math.atan2(Math.sin(ang(ex, ez) - a0), Math.cos(ang(ex, ez) - a0)), east = Math.atan2(Math.sin(Math.PI / 2 - a0), Math.cos(Math.PI / 2 - a0)), da = east * short > 0 && Math.abs(east) < Math.abs(short) ? short - Math.sign(short) * Math.PI * 2 : short /* the bridge is in the way */, n = Math.ceil(Math.hypot(ex - sx, ez - sz)), mid: number[] = []; let dry = false; for (let i = 1; i < n; i++) if (shoreAt(sx + (ex - sx) * i / n, sz + (ez - sz) * i / n) > -.4) dry = true;
    if (dry) { const k = Math.max(2, Math.ceil(Math.abs(da) / .16)), l = Math.max(3, Math.min(6, -shoreAt(sx, sz))); for (let i = 1; i < k; i++) { const q = a0 + da * i / k; mid.push(...seaSpot(3.75 + Math.sin(q) * 40, 4 + Math.cos(q) * 40, l)); } } return [...from, ...mid, ...to, ...(b ? [x, z] : [])];
  }
  /** A bike cannot go round a door post like a person: give it a point well before each doorway and one behind it, so that it goes through straight. */
  private squareUp(path: number[]): number[] {
    const out: number[] = []; let px = this.bike.x, pz = this.bike.z; for (let i = 0; i < path.length; i += 2) {
      const x = path[i], z = path[i + 1]; for (const { def: d } of this.house.doors) { const along = d.axis === 'x', p0 = (along ? pz : px) - d.at, p1 = (along ? z : x) - d.at; if (p0 * p1 > 0 || p0 === p1) continue; const t = p0 / (p0 - p1), c = along ? px + (x - px) * t : pz + (z - pz) * t; if (Math.abs(c - d.c) > .62) continue; const side = Math.sign(p0) || -Math.sign(p1), put = (o: number) => { const q = [1, .8, .6].map(k => o * k).find(k => this.house.collisions.free(along ? d.c : d.at + k, along ? d.at + k : d.c, .42)); if (q !== undefined) out.push(along ? d.c : d.at + q, along ? d.at + q : d.c); }; while (out.length && Math.hypot(out[out.length - 2] - (along ? d.c : d.at), out[out.length - 1] - (along ? d.at : d.c)) < 1.3) out.length -= 2; if (Math.abs(p0) > 1.2 || i) put(side * 2.0); put(side * -1.1); }
      const l = out.length; if (l < 2 || i === path.length - 2 || Math.hypot(x - out[l - 2], z - out[l - 1]) > 1.2) out.push(x, z); px = x; pz = z;
    } return out;
  }
  /** Clicked on something: walk over, then use it. */
  private goUse(i: Interactable): void {
    if (this.cars.driven || this.boarding) return; if (this.bike.ridden) { if (i.kind !== 'bike') this.walk(i.spot[0], i.spot[1]); return; } const a = this.avatar, p = a.position; if (a.busySitting && i.ref === this.seatId && i.kind === 'seat') { this.interact(); return; } let [x, z] = i.spot;
    if (i.kind === 'door') { const d = this.house.doors.find(q => q.def.id === i.ref)!, s = d.def.axis === 'x' ? Math.sign(p.z - z) || 1 : Math.sign(p.x - x) || 1; if (d.def.axis === 'x') z += s * .85; else x += s * .85; }
    if (i.kind === 'gate') { x += (Math.sign(p.x - GATE.x) || -1) * 1.0; z = Math.max(GATE.z0 + .5, Math.min(GATE.z1 - .5, p.z)); }
    if (i.kind === 'cat') { const c = this.cats.of(i); if (Math.hypot(p.x - c.x, p.z - c.z) < 1.25) this.petCat(c); else { c.wait(); this.walk(x, z, () => this.petCat(c)); } return; }
    const reach = i.kind === 'door' ? 1.25 : i.kind === 'gate' ? 1.6 : i.kind === 'seat' ? 0 : .45; if (Math.hypot(p.x - x, p.z - z) < reach && !a.busySitting) { this.use(i); return; }
    if (!this.walk(x, z, () => this.use(i)) && i.kind !== 'seat' && i.kind !== 'bike') this.use(i);
  }
  /** Opens doors for a click-to-walk path (and always, when auto-open is on), and closes them behind him. */
  private doorKeeper(): void {
    if (this.mounted) { this.rideThrough(); return; } const { avatar: a, house } = this, p = a.position, going = a.walking || (this.autoDoors && !a.busySitting && a.state.v > 1);
    for (const d of house.doors) { const dist = Math.hypot(house.doorX(d) - p.x, house.doorZ(d) - p.z); if (!d.open && going && dist < 1.30 && (this.autoDoors || this.crossing(d.def.axis, d.def.at, d.def.c))) { house.toggleDoor(d.def.id, p.x, p.z, true); this.autoOpened.add(d.def.id); this.opened('door-' + d.def.id); this.S.sound.door(true); } else if (d.open && dist > (this.third ? 4.4 : 2.3) && this.autoOpened.has(d.def.id) && Math.hypot(house.doorX(d) - this.bike.x, house.doorZ(d) - this.bike.z) > 1.4) { house.toggleDoor(d.def.id, p.x, p.z, false); this.autoOpened.delete(d.def.id); if (dist < 6) this.S.sound.door(false); } }
    if (!house.gate.open && going && Math.abs(p.x - GATE.x) < 1.7 && p.z > GATE.z0 - .5 && p.z < GATE.z1 + .5 && (this.autoDoors || this.crossing('z', GATE.x, (GATE.z0 + GATE.z1) / 2, 1.8))) { house.toggleGate(p.x, p.z, true); this.opened('gate'); this.S.sound.gate(); }
  }
  /** On the bike his hands are full: the garage door and any door straight ahead open by themselves, and stay open until he is well clear. */
  private rideThrough(): void {
    const { house } = this, car = this.cars.mine, b = car ?? this.bike, w = b.v < -.1 ? -1 : 1, fx = Math.sin(b.yaw) * w, fz = Math.cos(b.yaw) * w, ahead = (x: number, z: number, reach: number) => { const dx = x - b.x, dz = z - b.z, along = dx * fx + dz * fz; return along > -.2 && along < reach && Math.abs(dx * fz - dz * fx) < (reach > 3 ? 2.2 : 1.0); }; if (!car && !this.bike.steady) return;
    if (!house.gate.open && ahead(GATE.x, Math.max(GATE.z0 + .5, Math.min(GATE.z1 - .5, b.z)), 3.6 + Math.abs(b.v) * .6) && Math.abs(b.v) > .2) { house.toggleGate(b.x, b.z, true); this.opened('gate'); this.S.sound.gate(); }
    if (!car) for (const d of house.doors) { const x = house.doorX(d), z = house.doorZ(d), dist = Math.hypot(x - b.x, z - b.z); if (!d.open && Math.abs(b.v) > .2 && ahead(x, z, 2.3 + Math.abs(b.v) * .2)) { house.toggleDoor(d.def.id, b.x, b.z, true); this.autoOpened.add(d.def.id); this.opened('door-' + d.def.id); this.S.sound.door(true); } else if (d.open && dist > 4.4 && this.autoOpened.has(d.def.id)) { house.toggleDoor(d.def.id, b.x, b.z, false); this.autoOpened.delete(d.def.id); if (dist < 6) this.S.sound.door(false); } }
  }
  /** Does the current path go through this doorway? */
  private crossing(axis: 'x' | 'z', at: number, c: number, half = .75): boolean { const a = this.avatar, pts = a.route; let x = a.position.x, z = a.position.z; for (let i = 0; i < pts.length; i += 2) { const nx = pts[i], nz = pts[i + 1], u0 = axis === 'x' ? z : x, u1 = axis === 'x' ? nz : nx, v0 = axis === 'x' ? x : z, v1 = axis === 'x' ? nx : nz; if ((u0 - at) * (u1 - at) <= 0 && u0 !== u1) { const v = v0 + (v1 - v0) * (at - u0) / (u1 - u0); if (Math.abs(v - c) < half) return true; } x = nx; z = nz; } return false; }
  private opened(id: string): void { this.doorsSeen.add(id); store.set('doors', [...this.doorsSeen]); if (this.doorsSeen.has('gate') && this.doorsSeen.size >= 3) this.S.feats.unlock('sesame'); }

  teleport(room: Place): void {
    if (this.swap || this.doom || this.boarding) return;
    if (room === 'strip' && this.inCharge) { this.toStrip(); return; } const S = this.S, fade = this.root.querySelector<HTMLElement>('.fade')!; S.sound.unlock(); S.sound.whoosh(); fade.classList.add('on'); this.endRing();
    setTimeout(() => { if (this.seatId) this.freeChair(true); if (this.bike.ridden) { this.bike.drop(); S.sound.motorOff(); S.hud.setRiding(false); this.rig.wide = 0; this.rig.lead(0, 0); } this.leaveCar(); const [ax, az, face] = room === 'strip' ? [STRIP.from + 12.5, STRIP.z + 1.2, Math.PI] : room === 'track' ? [60.6, 3.3, Math.PI / 2] : ARRIVE[room], r = room === 'strip' || room === 'track' ? null : ROOMS[room]; if (room === 'strip') this.waiting(); if (this.third || !r) this.avatar.place(ax, az, face); else this.avatar.place(r.spawn[0], r.spawn[1], r.yaw); this.cats.bring(this.avatar.position.x, this.avatar.position.z, this.avatar.facing); this.room = room === 'strip' || room === 'track' ? 'outside' : room; this.rig.skipIntro(); this.rig.focus(null); if (this.third) { this.rig.follow.snap(this.avatar.position); this.rig.follow.behind(face, true); this.chase(0); } else this.rig.snap(this.avatar.position, this.room); fade.classList.remove('on'); }, 190);
  }

  /** Whoever sits at a wheel takes it along. */
  private toStrip(): void { const { cars, bike, day, S } = this; if (day.on) day.stop(); S.sound.whoosh(); this.blink(() => { this.clearTrack(); const p = day.drag.spot(); if (cars.driven) cars.put(p.x, p.z, p.yaw); else if (bike.steady) bike.put(p.x, p.z, p.yaw); else return; this.settleCamera(p.yaw); }); }
  /** Nobody walks to a drag race: if no vehicle stands near the start, the fastest car free is brought there. */
  private waiting(): void { const { cars, bikes } = this, x = STRIP.from + 12.5, z = STRIP.z - STRIP.lane; if ([...cars.all, ...bikes].some(v => Math.hypot(v.x - x, v.z - z) < 14)) return; if (cars.bring('jesko', x, z, STRIP.yaw)) this.moved(); }

  /* ================= using things ================= */
  /** What can be done with it: first what E does, then F, then G. A word or two each. */
  private offers(i: Interactable): Offer[] {
    const { house, cats, cars, talk } = this;
    switch (i.kind) {
      case 'door': { const d = house.doors.find(q => q.def.id === i.ref)!; return [d.open ? offer('Close', 'door', 'Close the door') : offer('Open', 'door', `Open the ${d.def.label}`)]; }
      case 'gate': return [house.gate.open ? offer('Close', 'garage', 'Lower the garage door') : offer('Open', 'garage', 'Raise the garage door')];
      case 'light': { const on = house.lights.isOn(i.ref!), what = i.ref === 'out-fire' ? 'campfire' : i.label; return [offer(on ? 'Off' : 'On', 'bulb', `Turn ${on ? 'off' : 'on'} the ${what}`)]; }
      case 'switch': { const on = house.lights.anyOn(i.room); return [offer(on ? 'All off' : 'All on', 'bulb', `Turn ${on ? 'off' : 'on'} all lights here`)]; }
      case 'record': return [this.playing ? offer('Stop', 'pause', 'Stop the music') : offer('Play', 'music', 'Play a record')];
      case 'cat': { const c = cats.of(i), n = c.look.name, pet = offer('Pet', 'heart', `Pet ${n}`); return talk?.near !== i ? [pet] : [c.following ? offer('Stay', 'paw', `Tell ${n} to stay`) : offer('Follow', 'paw', `Ask ${n} to follow you`), ...(cats.held ? [] : [pet, offer('Pick up', 'lift', `Pick ${n} up`)])]; }
      case 'bowls': return [cats.hungry ? offer('Feed', 'bowl', 'Fill the bowls') : offer('Call cats', 'bowl', 'Call the cats to eat')];
      case 'bike': return [offer('Ride', 'flag', i.label), offer('Back seat', 'seat', 'Sit on the back')];
      case 'car': { const { car, first, then } = cars.doorSeats(i), say = (n: number): Offer => n === 0 ? offer('Drive', 'wheel', `Drive the ${car.model.name}`) : car.chairs[n].row ? offer('Back seat', 'seat', `Sit in the back of the ${car.model.name}`) : offer('Get in', 'seat', `Sit beside the driver in the ${car.model.name}`); return then < 0 ? [say(first)] : [say(first), say(then)]; }
      default: return [plain(i)];
    }
  }
  interact(): void { const a = this.avatar; if (this.paused.size || this.doom) return; if (this.rig.introPlaying) { this.rig.skipIntro(); return; } if (this.boarding) return; if (this.mounted) { this.stand(); return; } if (a.busySitting) { if (a.seated) this.useSeat(); return; } if (this.talk.near) this.use(this.talk.near); }
  private use(i: Interactable, second = false): void {
    const { S, house, avatar: a } = this, hud = S.hud, p = a.position; a.cancelPath(); this.endRing(); if (i.kind === 'bike' || i.kind === 'car' || i.kind === 'drink') this.letGo(); if (i.kind !== 'seat') a.interactPulse();
    switch (i.kind) {
      case 'door': { const d = house.toggleDoor(i.ref!, p.x, p.z)!; this.autoOpened.delete(i.ref!); S.sound.door(d.open); if (d.open) this.opened(i.id); break; }
      case 'gate': { const was = house.gate.open; if (house.toggleGate(p.x, p.z) !== was) S.sound.gate(); if (house.gate.open) this.opened('gate'); break; }
      case 'seat': this.sit(i.ref!); break; case 'tv': this.watchTv(); break; case 'light': case 'switch': if (i.kind === 'light') house.lights.toggle(i.ref!); else house.lights.toggleRoom(i.room); if (i.ref === 'out-fire') S.sound.fire(house.lights.isOn('out-fire')); else S.sound.lamp(); if (S.mode === 'night' && i.ref === 'out-fire' && house.lights.isOn('out-fire')) S.feats.unlock('night'); if (house.lights.allOff) S.feats.unlock('lights'); break; case 'record': this.music(!this.playing); break; case 'cat': { const c = this.cats.of(i); a.face(c.x, c.z); c.setFollowing(!c.following); S.hud.toast(`${c.look.name} ${c.following ? 'follows you' : 'stays'}`, icon.paw); break; } case 'bowls': this.feedCat(); break; case 'bike': this.mount(false, Number(i.ref), second); break; case 'car': { const d = this.cars.doorSeats(i); this.board(d.car.i, second ? d.then : d.first); break; }
      case 'drink': a.face(i.anchor[0], i.anchor[2]); this.drink(); break;
      case 'project': S.feats.unlock('code'); hud.openProjects(i.ref === '1' ? 'transformer' : 'rag'); break; case 'lab': S.feats.unlock('code'); hud.openProjects('lab'); break;
      case 'about': hud.openAbout(i.ref ?? 'about'); break; case 'skills': case 'milestones': hud.openAbout(i.kind); break; case 'trophies': hud.openAchievements(); break; case 'contact': hud.openContact(); break; case 'arcade': void hud.openArcade(i.ref as GameId); break;
      case 'link': { const l = links[i.ref as LinkId], act = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation; if (act && !act.isActive) { hud.openContact(); break; } S.sound.click(); const e = document.createElement('a'); e.href = l.url; if (i.ref !== 'email') { e.target = '_blank'; e.rel = 'noopener'; } e.click(); break; }
    }
  }
  private drink(): void { const a = this.avatar; if (!a.drink(a.seated ? .98 : .99, a.seated ? .76 : .52)) return; setTimeout(() => { if (a.drinking) this.S.sound.drink(); }, 1500); setTimeout(() => { if (a.drinking) { this.S.hud.toast('Fresh coconut water', icon.bowl); this.S.feats.unlock('coconut'); } }, 3000); }
  private music(on: boolean): void {
    this.playing = on; this.S.sound.unlock(); void this.S.sound.record(on); if (!on) return; this.S.feats.unlock('music'); if (this.S.sound.muted) this.S.hud.toast('Sound is off', icon.mute);
    const notes = () => { if (this.playing && this.running && this.room === 'living') this.talk.hearts([5.0, 1.05, -.26], this.rig.camera, this.w, this.h, icon.music); }; setTimeout(notes, 300); setTimeout(notes, 1500);
  }
  private watchTv(): void { this.rig.focus('tvnear'); this.S.feats.unlock('channel'); this.pendingShot = true; this.S.hud.openTv(this.house.tv.index); }

  private sit(id: string): void {
    const s = this.house.seats[id], a = this.avatar, go = () => { this.seatId = id; this.leaving = ''; this.endRing(); if (s.chair) this.house.collisions.setEnabled(s.chair, false); this.cats.shoo(s.x, s.z); this.letGo(); a.sit(s, () => { this.S.sound.sit(); this.satOn.add(id); store.set('seats', [...this.satOn]); if (this.satOn.size >= 5) this.S.feats.unlock('seats'); if (id === 'sofa') this.S.feats.unlock('couch'); if (id === 'hammock') this.S.feats.unlock('hammock'); }); if (s.zoom) this.rig.focus(s.zoom); if (this.third) this.rig.follow.behind(s.yaw, false, .18); };
    const [x, z] = s.entry ?? [s.x + Math.sin(s.yaw) * SEAT_REACH, s.z + Math.cos(s.yaw) * SEAT_REACH];   // round the furniture to the front of the seat first: sitting down itself is not stopped by anything
    const d = Math.hypot(a.position.x - x, a.position.z - z);
    if (d < .3) go(); else if (!this.walk(x, z, go, true)) if (d < .6) go(); /* no route needed: he is standing right in front of it */ else this.S.hud.toast('No way to that seat', icon.close);
  }
  stand(): void { if (this.cars.driven) { this.cars.exit(); return; } if (this.bike.ridden) { this.bike.dismount(); return; } if (!this.avatar.busySitting) return; this.avatar.standUp(); this.rig.focus(null); }
  private useSeat(): void { if (this.seatId === 'sofa') this.watchTv(); else if (this.seatId === 'desk') { this.S.feats.unlock('code'); this.S.hud.openProjects(); } else if (this.seatId === 'gamer') void this.S.hud.openArcade('breaker'); else if (this.seatId === 'bench') this.S.hud.openAchievements(); else if (this.seatId === 'garstool') this.S.hud.openContact(); else if (this.seatId.startsWith('stool')) this.S.hud.openAbout('about'); else if (this.seatId === 'bar1' || this.seatId === 'bar2') this.drink(); else if (this.seatId.startsWith('cushion')) this.S.hud.openProjects('lab'); else this.stand(); }
  /** Keeps the chair out of his way until he has stepped clear of it. */
  private seats(): void {
    const a = this.avatar; if (this.seatId && !a.busySitting) { this.leaving = this.seatId; this.seatId = ''; this.rig.focus(null); } if (this.seatId && a.state.sitT > 0 && !a.seated && (this.input.x || this.input.y)) this.rig.focus(null);
    if (this.leaving) { const s = this.house.seats[this.leaving]; if (Math.hypot(a.position.x - s.x, a.position.z - s.z) > .66) this.freeChair(false); }
  }
  private freeChair(now: boolean): void { for (const id of [this.leaving, now ? this.seatId : '']) { const c = id && this.house.seats[id].chair; if (c) this.house.collisions.setEnabled(c, true); } this.leaving = ''; if (now) this.seatId = ''; }
  /** Standing still, with another seat to go to. Hidden while the clock runs. */
  private get seatable(): boolean { const c = this.cars.mine; return !this.day.on && (c ? c.chairs.length > 1 && Math.abs(c.v) < .5 && !this.cars.stopping : Math.abs(this.bike.v) < .4); }
  private actions(): void {
    const { hud, mobile } = this.S, { avatar: a, day, cats, talk } = this, touch = mobile || this.input.touch, list: Act[] = [], add = (id: Act['id'], o: Offer, key: string): void => { list.push({ id, label: o.text, icon: o.icon, full: o.full, key: touch ? undefined : key }); };
    { const i = talk.near, k = i?.kind === 'bike' ? this.bikes.find(b => b.item === i) : i?.kind === 'car' ? this.cars.all.find(c => c.item === i || c.other === i)?.model : null; if (k) this.S.sound.tuneUp(k.voice); }   // its engine has to be ready when he turns the key
    if (!this.paused.size) {
      if (a.seated) { const use = SEATED[this.seatId]; if (use) add('interact', use, 'E'); add('stand', offer('Stand', 'stand', 'Stand up'), 'Esc'); }
      else if (this.bike.steady || this.cars.driven) { if (this.stranded > 2) add('reset', offer('Reset', 'reset', 'Back on track'), 'R'); if (this.seatable) add('seat', offer('Seat', 'seat', 'Change seat'), 'Q'); add('horn', offer('Horn', 'horn'), 'H'); if (day.here && this.inCharge) add('second', day.on ? offer('Stop', 'close', 'Stop the race') : offer('Race', 'flag', 'Start a race'), 'F'); add('stand', offer('Exit', 'stand', this.cars.driven ? 'Get out' : 'Get off'), 'E'); }
      else if (!a.busySitting && !this.mounted && !this.boarding) {
        const near = talk.near && touch ? this.offers(talk.near) : [], ids = ['interact', 'second', 'carry'] as const; near.forEach((o, n) => add(ids[n], o, 'EFG'[n]));
        if (cats.held) { if (near.length < 2) add('second', offer('Pet', 'heart', `Pet ${cats.held.look.name}`), 'F'); add('carry', offer('Put down', 'drop', `Put ${cats.held.look.name} down`), 'G'); }
      }
    }
    hud.setActions(list);
  }

  /** A window opened over the house, or closed again. */
  onModal(name: ModalName | null): void { this.setPaused('modal', !!name); if (!name && this.pendingShot) { this.pendingShot = false; this.rig.focus(this.seatId ? this.house.seats[this.seatId].zoom ?? null : null); } }
  celebrate(index: number): void { this.house?.setAchievement(index, true, true); this.kick(); }
  resetTrophies(): void { achievements.forEach((_, i) => this.house.setAchievement(i, false)); this.doorsSeen.clear(); store.remove('doors'); this.satOn.clear(); store.remove('seats'); for (const k in this.tries) { this.tries[k].clear(); store.remove('tried-' + k); } this.ridden = this.watched = this.hops = this.marched = this.looked = 0; this.avatar.walked = 0; }

  dispose(): void { this.blur?.dispose(); this.stop(); clearTimeout(this.stopTimer); this.off.forEach(f => f()); this.input?.dispose(); this.talk?.dispose(); this.env?.dispose(); this.ball?.dispose(); this.tracks?.dispose(); this.cats?.dispose(); this.bikes.forEach(b => b.dispose()); this.rack?.dispose(); this.cars?.dispose(); this.mirrors?.dispose(); this.S.sound.horn(null); this.speedway?.dispose(); this.S.sound.motorOff(); void this.S.sound.record(false); this.house?.dispose(); this.avatar?.dispose(); this.ring.geometry.dispose(); (this.ring.material as THREE.Material).dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
