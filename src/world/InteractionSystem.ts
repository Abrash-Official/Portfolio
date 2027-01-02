import * as THREE from 'three';
import type { Interactable } from './furniture';
import type { HouseBuilder } from './HouseBuilder';
import { groundAt, roomAt, shoreAt, SWIM, WATER_Y } from './layout';
import { sight } from '../systems/FollowCamera';
import type { RoomId } from './layout';
import { icon } from '../ui/icons';
import type { Offer } from '../ui/labels';

export interface Pick { item: Interactable | null; x: number; z: number; floor: boolean }

/** Knows what is near the visitor, what is under the pointer, and which room he is in. Draws the floating prompt and the little markers. */
export class InteractionSystem {
  private half = 74;
  /** Third-person view: things behind walls or far away cannot be clicked, and markers fade with distance. */ close = false;
  near: Interactable | null = null; hover: Interactable | null = null; room: RoomId = 'living';
  private readonly ray = new THREE.Raycaster(); private readonly v = new THREE.Vector3(); private readonly box = new THREE.Box3(); private readonly ndc = new THREE.Vector2(); private readonly hit = new THREE.Vector3();
  /** how long he has been standing still */ private rested = 0; /** what can be done here, one small button for each: E, F and G */ private readonly prompt: HTMLElement; private readonly keys: HTMLButtonElement[]; private readonly tag: HTMLElement; private readonly pins = new Map<string, HTMLElement>(); private shown = '';

  constructor(private readonly house: HouseBuilder, layer: HTMLElement, private readonly offers: (i: Interactable) => Offer[], onOffer: (n: number) => void) {
    this.prompt = document.createElement('div'); this.prompt.className = 'prompt'; this.prompt.innerHTML = ['E', 'F', 'G'].map(k => `<button type="button" tabindex="-1" hidden><kbd>${k}</kbd><span></span></button>`).join(''); this.keys = [...this.prompt.children] as HTMLButtonElement[]; this.keys.forEach((b, n) => b.addEventListener('click', () => onOffer(n)));
    this.tag = document.createElement('div'); this.tag.className = 'hover-tag'; layer.append(this.prompt, this.tag);
    for (const i of house.interactables) { const d = document.createElement('i'); d.className = 'pin'; layer.append(d); this.pins.set(i.id, d); }
  }

  /** What a click at (x,y) in the canvas means: an object, or a place on the floor. */
  pick(x: number, y: number, w: number, h: number, camera: THREE.Camera): Pick {
    this.ndc.set(x / w * 2 - 1, 1 - y / h * 2); this.ray.setFromCamera(this.ndc, camera); const r = this.ray.ray, wall = this.close ? sight(this.house.blocks, r.origin, r.direction, 40, 0, true) : Infinity; let best: Interactable | null = null, bd = this.close ? Math.min(9, wall + .4) : Infinity;
    for (const i of this.house.interactables) { if (i.lid && !this.close) continue; const b = i.box; this.box.min.set(b[0], b[1], b[2]); this.box.max.set(b[3], b[4], b[5]); if (r.intersectBox(this.box, this.hit)) { const d = this.hit.distanceTo(r.origin) + (i.kind === 'door' && i.room !== this.room ? .3 : 0) - (i.kind === 'light' || i.kind === 'switch' ? .9 : 0); if (d < bd) { bd = d; best = i; } } }
    let t = -r.origin.y / r.direction.y, fx = 0, fz = 0; for (let i = 0; i < 4; i++) { fx = r.origin.x + r.direction.x * t; fz = r.origin.z + r.direction.z * t; if (t > 0) t = (Math.max(groundAt(fx, fz), WATER_Y) - r.origin.y) / r.direction.y; } return { item: best, x: fx, z: fz, floor: t > 0 && t < wall + .05 && shoreAt(fx, fz) > -SWIM };
  }

  update(p: THREE.Vector3, facing: number, camera: THREE.PerspectiveCamera, w: number, h: number, active: boolean, still = 0): void {
    this.rested = still; this.room = roomAt(p.x, p.z); let best: Interactable | null = null, bs = 1; const fx = Math.sin(facing), fz = Math.cos(facing);
    if (active) for (const i of this.house.interactables) {
      const dx = i.spot[0] - p.x, dz = i.spot[1] - p.z, d = Math.hypot(dx, dz); if (d > i.r) continue; if (i.kind !== 'door' && i.kind !== 'gate' && i.room !== this.room) continue;
      const ax = i.anchor[0] - p.x, az = i.anchor[2] - p.z, al = Math.hypot(ax, az) || 1, look = (ax * fx + az * fz) / al, s = d / i.r * .62 + (1 - look) * .19 - (i === this.near ? .08 : 0) + (i.shy ? .42 : 0); if (i.shy && (this.rested < .5 || look < .35)) continue; if (s < bs) { bs = s; best = i; }
    }
    this.near = best; const list = best ? this.offers(best) : [], sig = list.map(o => o.text).join('|');
    if (sig !== this.shown) { this.shown = sig; if (sig) { this.keys.forEach((b, n) => { const o = list[n]; b.hidden = !o; if (o) { b.lastElementChild!.textContent = o.text; b.title = o.full; b.setAttribute('aria-label', o.full); } }); this.half = this.prompt.offsetWidth / 2; } this.prompt.classList.toggle('on', !!sig); }
    if (best) this.put(this.prompt, best.anchor, camera, w, h, this.half + 12, this.close ? this.beside(p, camera, w, h) : null);
    const hv = active && this.hover !== best ? this.hover : null; this.tag.classList.toggle('on', !!hv); if (hv) { const o = this.offers(hv)[0], t = o.text; if (this.tag.dataset.t !== t) { this.tag.dataset.t = t; this.tag.innerHTML = `${icon[o.icon]}<span>${t}</span>`; } this.put(this.tag, hv.anchor, camera, w, h, 60); }
    for (const i of this.house.interactables) { const on = active && (!this.close || this.ahead(i.anchor, camera)) && i !== best && i !== hv && i.kind !== 'door' && !i.shy && !i.quiet && i.room === this.room, el = this.pins.get(i.id)!; if (el.classList.contains('on') !== on) el.classList.toggle('on', on); if (on) this.put(el, i.anchor, camera, w, h, 0); }
  }
  private ahead(a: [number, number, number], camera: THREE.Camera): boolean { const v = this.v.set(a[0], a[1], a[2]).applyMatrix4(camera.matrixWorldInverse); return v.z < -.4 && v.z > -8.5; }
  /** The stretch of the screen he covers, seen from behind: left edge, right edge and the top of his head. */
  private beside(p: THREE.Vector3, camera: THREE.PerspectiveCamera, w: number, h: number): [number, number, number] | null { const v = this.v.set(p.x, p.y + 1.75, p.z).applyMatrix4(camera.matrixWorldInverse), d = -v.z; if (d < .4) return null; const k = h * .5 / Math.tan(camera.fov * Math.PI / 360) / d, x = w / 2 + v.x * k, r = .30 * k; return [x - r, x + r, h / 2 - v.y * k]; }
  private put(el: HTMLElement, a: [number, number, number], camera: THREE.Camera, w: number, h: number, margin: number, body: [number, number, number] | null = null): void { const v = this.v.set(a[0], a[1], a[2]).applyMatrix4(camera.matrixWorldInverse), back = v.z > -.1; v.applyMatrix4(camera.projectionMatrix); let x = (v.x * .5 + .5) * w, y = (.5 - v.y * .5) * h; if (back) { x = w - x; y = h; } if (body && y > body[2] && x + this.half > body[0] && x - this.half < body[1]) x = body[1] + this.half + 6; if (margin) { x = Math.max(margin, Math.min(w - margin, x)); y = Math.max(96, Math.min(h - (this.close ? 150 : 120), y)); } el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
  /** Little hearts rising from a spot in the house. */
  hearts(at: [number, number, number], camera: THREE.Camera, w: number, h: number, svg: string): void { for (let i = 0; i < 4; i++) { const e = document.createElement('i'); e.className = 'heart'; e.innerHTML = svg; e.style.setProperty('--dx', `${(i - 1.5) * 15}px`); e.style.animationDelay = `${i * .26}s`; const box = document.createElement('div'); box.className = 'heart-at'; box.append(e); this.prompt.parentElement!.append(box); this.put(box, at, camera, w, h, 0); setTimeout(() => box.remove(), 2600); } }
  dispose(): void { this.prompt.remove(); this.tag.remove(); this.pins.forEach(p => p.remove()); }
}
