import * as THREE from 'three';
import { ANIMAL_ACTIONS, ANIMAL_NAMES, AnimalModel } from './animalsModel';
import type { AnimalAction } from './animalsModel';

/* The page round the animals: turntable, one kind at a time. */
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T, params = new URLSearchParams(location.search), embed = params.has('embed'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAMES: Record<string, string> = { clownfish: 'Clownfish', bluetang: 'Blue tang', butterflyfish: 'Butterflyfish', parrotfish: 'Parrotfish', sardine: 'Sardine', turtle: 'Sea turtle', ray: 'Ray', jellyfish: 'Jellyfish', dolphin: 'Dolphin', crab: 'Crab', bluecrab: 'Blue crab', hermitcrab: 'Hermit crab', seagull: 'Seagull', sandpiper: 'Sandpiper', seaeagle: 'Sea eagle', pelican: 'Pelican' }, VERB: Record<AnimalAction, string> = { swim: 'Swimming', walk: 'Walking', fly: 'Flying', rest: 'Resting' };
if (embed) document.body.classList.add('embed');
try {
  const box = $('stage'), renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .02, 100); box.append(renderer.domElement); renderer.setClearColor(0, 0);
  let at = Math.max(0, ANIMAL_NAMES.indexOf((params.get('animal') ?? 'turtle') as never)), model!: AnimalModel, mid = 0, size = 1, az = .75, el = .28, far = 1, spin = !calm && !embed, drag: number[] | null = null, last = performance.now();
  const show = () => { $('b-name').textContent = NAMES[ANIMAL_NAMES[at]]; $('b-act').textContent = VERB[model.actions[0]]; $('b-spin').setAttribute('aria-pressed', String(spin)); };
  const pick = (i: number) => { at = (i + ANIMAL_NAMES.length) % ANIMAL_NAMES.length; model?.dispose(); model = new AnimalModel(ANIMAL_NAMES[at]); scene.add(model.group); const g = (model.group.children[1] as THREE.Mesh).geometry; g.computeBoundingBox(); const b = g.boundingBox!, s = b.getSize(new THREE.Vector3()); mid = (b.min.y + b.max.y) / 2; size = Math.max(s.x * .85, s.y * 1.3, s.z); show(); };
  $('b-prev').onclick = () => pick(at - 1); $('b-next').onclick = $('b-name').onclick = () => pick(at + 1); $('b-act').onclick = () => { const a = ANIMAL_ACTIONS[ANIMAL_NAMES[at]]; model.actions[0] = a[(a.indexOf(model.actions[0]) + 1) % a.length]; show(); }; $('b-spin').onclick = () => { spin = !spin; show(); }; addEventListener('keydown', e => { if (e.key === 'ArrowRight') pick(at + 1); else if (e.key === 'ArrowLeft') pick(at - 1); });
  box.onpointerdown = e => { drag = [e.clientX, e.clientY]; box.setPointerCapture(e.pointerId); }; box.onpointermove = e => { if (!drag) return; az -= (e.clientX - drag[0]) * .008; el = Math.max(-1.2, Math.min(1.4, el + (e.clientY - drag[1]) * .006)); drag = [e.clientX, e.clientY]; }; box.onpointerup = box.onpointercancel = () => { drag = null; };
  box.addEventListener('wheel', e => { e.preventDefault(); far = Math.max(.35, Math.min(1.8, far * Math.exp(e.deltaY * .001))); }, { passive: false });
  const frame = (now: number) => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (spin && !drag) az += dt * .3; model.update(calm ? dt * .3 : dt); const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, devicePixelRatio), s = renderer.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h || renderer.getPixelRatio() !== dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const d = far * size * Math.max(2.5, 2.6 / Math.max(.35, w / h)); cam.position.set(Math.sin(az) * Math.cos(el) * d, mid + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(0, mid, 0); renderer.render(scene, cam); requestAnimationFrame(frame);
  };
  pick(at); requestAnimationFrame(frame); $('msg').classList.add('done'); Object.assign(window, { animalsDemo: { pick: (n: string) => pick(ANIMAL_NAMES.indexOf(n as never)), names: ANIMAL_NAMES, set: (a: number, b: number, f = 1) => { spin = false; az = a; el = b; far = f; show(); } } });
} catch (e) { console.error(e); $('msg').textContent = /WebGL/i.test(String(e)) ? 'This browser has WebGL turned off, so the 3D animals cannot be drawn.' : String(e); }
