import * as THREE from 'three';
import { BikeModel, SuperbikeEngine } from './bikeModel';
import type { BikeOptions } from './bikeModel';

/* The page round the bike: turntable, sunset, buttons and the engine. */
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T, Q = new URLSearchParams(location.search), embed = Q.has('embed'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (embed) document.body.classList.add('embed');
const COLOURS: [string, BikeOptions][] = [['Green', {}], ['Red', { paint: '#3a2d33', accent: '#e5483a' }], ['Blue', { paint: '#2b3a55', accent: '#4fb4e8' }], ['Gold', { paint: '#37332f', accent: '#e8b33c' }], ['White', { paint: '#c9ced8', accent: '#e5483a' }]];
try {
  const box = $('stage'), renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 60); box.append(renderer.domElement); renderer.setClearColor(0, 0);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c98a4a' })), ring = new THREE.Mesh(new THREE.RingGeometry(2.57, 2.62, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a1a14' })); sun.position.y = -.012; ring.position.y = -.006;
  const shade = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; void main(){ gl_FragColor=vec4(.20,.11,.16,.55*(1.-smoothstep(.62,.95,length(p)))); }' })); shade.scale.set(.46, 1, 1.18); shade.position.set(-.06, .002, -.02); scene.add(sun, ring, shade);
  let bike = new BikeModel(), colour = 0; scene.add(bike.group);
  let az = .85, el = .20, far = 1, spin = !calm && !embed, riding = false, view = true, rev = 0, rpm = 0, load = 0, v = 0, t = 0, drag: number[] | null = null, ctx: AudioContext | null = null, engine: SuperbikeEngine | null = null;
  const press = (id: string, on: boolean) => $(id).setAttribute('aria-pressed', String(on));
  const show = () => { press('b-engine', !!engine); press('b-ride', riding); press('b-spin', spin); press('b-scene', view); $('b-engine').textContent = engine ? 'Stop engine' : 'Start engine'; $('b-colour').textContent = 'Colour: ' + COLOURS[colour][0]; document.body.classList.toggle('plain', !view); sun.visible = ring.visible = view && !embed; };
  const start = () => { ctx ??= new AudioContext(); void ctx.resume(); if (!engine) { const g = ctx.createGain(); g.gain.value = .55; g.connect(ctx.destination); engine = new SuperbikeEngine(ctx, g); } show(); }, stop = () => { engine?.stop(); engine = null; riding = false; rev = 0; show(); };
  const paint = (n: number) => { colour = (n + COLOURS.length) % COLOURS.length; const old = bike; bike = new BikeModel(COLOURS[colour][1]); Object.assign(bike.pose, old.pose); old.dispose(); scene.add(bike.group); show(); };
  $('b-engine').onclick = () => { if (engine) stop(); else start(); }; $('b-ride').onclick = () => { if (riding) { riding = false; show(); } else { riding = true; start(); } }; $('b-spin').onclick = () => { spin = !spin; show(); }; $('b-scene').onclick = () => { view = !view; show(); }; $('b-colour').onclick = () => paint(colour + 1);
  const gas = $('b-rev'), let_go = () => { rev = 0; }; gas.onpointerdown = () => { start(); rev = 1; }; for (const e of ['pointerup', 'pointercancel']) addEventListener(e, let_go); addEventListener('blur', let_go); gas.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { start(); rev = 1; } }; gas.onkeyup = let_go;
  box.onpointerdown = e => { drag = [e.clientX, e.clientY]; box.setPointerCapture(e.pointerId); }; box.onpointermove = e => { if (!drag) return; az -= (e.clientX - drag[0]) * .008; el = Math.max(-.02, Math.min(1.3, el + (e.clientY - drag[1]) * .006)); drag = [e.clientX, e.clientY]; }; box.onpointerup = box.onpointercancel = () => { drag = null; };
  box.addEventListener('wheel', e => { e.preventDefault(); far = Math.max(.45, Math.min(1.8, far * Math.exp(e.deltaY * .001))); }, { passive: false });
  addEventListener('visibilitychange', () => { if (document.hidden) { rev = 0; void ctx?.suspend(); } else void ctx?.resume(); });
  const TOP = [6, 10, 15, 20, 25.5, 32]; let gear = 0, cut = 0, last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(.05, (now - last) / 1000), e = (k: number) => 1 - Math.exp(-k * dt); last = now; t += dt; cut = Math.max(0, cut - dt); if (spin && !drag) az += dt * .22;
    const goal = riding ? 20 + 9 * Math.sin(t * .35) : 0, was = v; v += Math.max(-9, Math.min(6.5, (goal - v) * 2)) * dt; if (Math.abs(v) < .02 && !riding) v = 0; const pull = riding && v >= was ? Math.min(1, .35 + (goal - v) * .3) : 0;
    if (gear < 5 && v > TOP[gear] * .92) { gear++; cut = .1; engine?.shift(.8); } else if (gear && v < TOP[gear - 1] * .55) gear--;
    const want = !engine ? 0 : v > .5 ? .13 + .82 * Math.min(1, v / TOP[gear]) : .13 + .80 * rev; rpm += (want - rpm) * e(cut ? 22 : rev ? 5 : 7); load += ((cut ? .3 : Math.max(pull, rev)) - load) * e(12); engine?.update(rpm, load, Math.min(1, v / 32));
    const p = bike.pose, sway = Math.min(1, v / 14) * (calm ? .2 : 1); p.speed = v; p.lean += (Math.sin(t * .8) * .30 * sway - (1 - Math.min(1, v)) * .10 * p.stand - p.lean) * e(4); p.steer += (Math.sin(t * .8 + .3) * -.10 * sway + (v < .3 ? .22 : 0) - p.steer) * e(5); p.stand += ((riding || v > .3 ? 0 : 1) - p.stand) * e(8); bike.group.position.y = engine && !calm ? Math.sin(t * 90) * .0011 * (.5 + rpm) : 0; bike.update(dt);
    const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, devicePixelRatio), s = renderer.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h || renderer.getPixelRatio() !== dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const d = far * Math.max(5.2, 5.9 / Math.max(.35, w / h)), y = .50; cam.position.set(Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(0, y - .06, 0); renderer.render(scene, cam); requestAnimationFrame(frame);
  };
  show(); requestAnimationFrame(frame); $('msg').classList.add('done'); Object.assign(window, { bikeDemo: { get bike() { return bike; }, set: (a: number, b: number, f = 1) => { spin = false; az = a; el = b; far = f; show(); }, paint } });
} catch (e) { console.error(e); $('msg').textContent = /WebGL/i.test(String(e)) ? 'This browser has WebGL turned off, so the 3D bike cannot be drawn.' : String(e); }
