import * as THREE from 'three';
import { SharkModel } from './sharkModel';

/* The page round the shark: turntable, sea and buttons. */
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T, embed = new URLSearchParams(location.search).has('embed'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, TONES = ['Blue', 'Slate', 'Sand'], AIR = 1.34;
if (embed) document.body.classList.add('embed');
try {
  const box = $('stage'), renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 300); box.append(renderer.domElement); renderer.setClearColor(0, 0);
  const time = { value: 0 }, water = new THREE.Mesh(new THREE.CircleGeometry(140, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { t: time }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; uniform float t; void main(){ float d=distance(cameraPosition.xz,p.xz), w=sin(p.x*1.3+sin(p.z*.9+t*.5)*1.4)+sin(p.z*1.7-t*.6+sin(p.x*.7)*1.6); vec3 c=mix(vec3(.27,.59,.70),vec3(.40,.73,.76),smoothstep(1.15,1.22,w)*(1.-smoothstep(12.,40.,d))); gl_FragColor=vec4(mix(c,vec3(.86,.87,.80),smoothstep(20.,120.,d)*.75),1.); }' })); water.renderOrder = -1; scene.add(water);
  const shark = new SharkModel(); scene.add(shark.group); const p = shark.pose;
  let az = 1.15, el = .20, far = 1, spin = !calm && !embed, sea = !embed, fast = false, leap = -1, y = 0, look = 0, t = 0, drag: number[] | null = null, last = performance.now();
  const show = () => { for (const [id, on] of [['b-fast', fast], ['b-spin', spin], ['b-sea', sea]] as [string, boolean][]) $(id).setAttribute('aria-pressed', String(on)); $('b-colour').textContent = 'Colour: ' + TONES[p.tone]; document.body.classList.toggle('plain', !sea); water.visible = sea; shark.uniforms.uSea.value = sea ? 0 : -1e4; };
  $('b-leap').onclick = () => { if (leap < 0) leap = 0; }; $('b-fast').onclick = () => { fast = !fast; show(); }; $('b-colour').onclick = () => { p.tone = (p.tone + 1) % 3; show(); }; $('b-spin').onclick = () => { spin = !spin; show(); }; $('b-sea').onclick = () => { sea = !sea; show(); };
  box.onpointerdown = e => { drag = [e.clientX, e.clientY]; box.setPointerCapture(e.pointerId); }; box.onpointermove = e => { if (!drag) return; az -= (e.clientX - drag[0]) * .008; el = Math.max(-.9, Math.min(1.4, el + (e.clientY - drag[1]) * .006)); drag = [e.clientX, e.clientY]; }; box.onpointerup = box.onpointercancel = () => { drag = null; };
  box.addEventListener('wheel', e => { e.preventDefault(); far = Math.max(.45, Math.min(1.8, far * Math.exp(e.deltaY * .001))); }, { passive: false });
  const frame = (now: number) => {
    const dt = Math.min(.05, (now - last) / 1000), e = (k: number) => 1 - Math.exp(-k * dt); last = now; t += dt; time.value = t; if (spin && !drag) az += dt * .22; let pitch = 0, to = sea ? -.42 : 0;
    if (leap >= 0) { leap += dt; to = y = (sea ? -.55 : 0) + 6.4 * leap - 4.8 * leap * leap; pitch = -Math.atan2(6.4 - 9.6 * leap, 4.4) * .92; if (leap > AIR) leap = -1; } else y += (to - y) * e(3);
    const sway = Math.sin(t * .6) * (calm ? .04 : .16); p.speed += ((fast ? 5 : 1.5) - p.speed) * e(3); p.turn += (sway - p.turn) * e(3); p.roll += (-sway * .8 - p.roll) * e(3); p.pitch += (pitch - p.pitch) * e(9); shark.group.position.y = y; shark.update(dt);
    const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, devicePixelRatio), s = renderer.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h || renderer.getPixelRatio() !== dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const d = far * Math.max(7.6, 8.6 / Math.max(.35, w / h)), up = sea ? Math.max(.10, el) : el; look += (Math.max(0, y) * .75 - look) * e(8); cam.position.set(Math.sin(az) * Math.cos(up) * d, .1 + Math.sin(up) * d, Math.cos(az) * Math.cos(up) * d); cam.lookAt(0, .1 + look, 0); renderer.render(scene, cam); requestAnimationFrame(frame);
  };
  show(); requestAnimationFrame(frame); $('msg').classList.add('done'); Object.assign(window, { sharkDemo: { shark, set: (a: number, b: number, f = 1) => { spin = false; az = a; el = b; far = f; show(); } } });
} catch (e) { console.error(e); $('msg').textContent = /WebGL/i.test(String(e)) ? 'This browser has WebGL turned off, so the 3D shark cannot be drawn.' : String(e); }
