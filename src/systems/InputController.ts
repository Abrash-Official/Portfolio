export interface InputHandlers { tap(x: number, y: number): void; hover(x: number, y: number): void; leave(): void; action(a: 'interact' | 'jump' | 'laugh' | 'escape' | 'view' | 'second' | 'call' | 'reset' | 'seat' | 'carry'): void; /** the horn is pressed, or let go */ horn(on: boolean): void; /** third-person view: turn the camera, in radians */ look(dx: number, dy: number): void; /** a click while the mouse is captured */ press(): void; /** the mouse was captured or let go */ lock(on: boolean): void; zoom(factor: number): void; orbit(delta: number): void; gesture(): void; /** the first finger on the screen: show the touch controls */ touched(): void }

/** Keyboard, mouse, touch and the optional thumbstick, all boiled down to one movement vector and a few callbacks. */
export class InputController {
  /** Screen-space direction: x right, y up the screen. */
  x = 0; y = 0; run = false; /** Space or the big button is held down. */ hold = false; enabled = true; touch = matchMedia('(pointer: coarse)').matches;
  /** Drags turn the camera freely instead of nudging the dollhouse. */ lookMode = false;
  private readonly keys = new Set<string>(); private readonly pointers = new Map<number, { x: number; y: number; x0: number; y0: number; t: number; moved: boolean }>(); private pinch = 0; private stickX = 0; private stickY = 0; private stickId = -1; private pad = false; private rest: (() => void) | null = null; private readonly off: (() => void)[] = [];

  constructor(private readonly el: HTMLElement, private readonly on: InputHandlers) {
    const listen = <K extends keyof WindowEventMap>(t: EventTarget, type: K, fn: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(type, fn as EventListener, o); this.off.push(() => t.removeEventListener(type, fn as EventListener, o)); };
    listen(window, 'keydown', e => this.keydown(e)); listen(window, 'keyup', e => { if (e.code === 'KeyH') on.horn(false); this.keys.delete(e.code); this.vector(); }); listen(window, 'blur', () => this.release());
    listen(el, 'pointerdown', e => { on.gesture(); if (!this.enabled || e.button > 0) return; if (this.locked) { this.pushed = true; on.press(); return; } this.touch = e.pointerType !== 'mouse'; if (this.touch) on.touched(); el.setPointerCapture?.(e.pointerId); this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, moved: false }); this.pinch = this.spread(); });
    listen(el, 'pointermove', e => {
      if (this.locked) { if (this.enabled) on.look(Math.max(-160, Math.min(160, e.movementX)) * .0024, Math.max(-160, Math.min(160, e.movementY)) * .0021); return; } const p = this.pointers.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') on.hover(e.clientX, e.clientY); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (Math.hypot(p.x - p.x0, p.y - p.y0) > (e.pointerType === 'mouse' ? 7 : 13)) p.moved = true; if (!this.enabled) return;
      if (this.pointers.size > 1) { for (const q of this.pointers.values()) q.moved = true; const s = this.spread(); if (this.pinch > 0 && s > 0) on.zoom(this.pinch / s); this.pinch = s; } else if (p.moved) { if (this.lookMode) { const k = e.pointerType === 'mouse' ? .0046 : .0062; on.look(dx * k, dy * k * .8); } else on.orbit(-dx * .0032); }
    });
    const up = (e: PointerEvent, ok: boolean) => { const p = this.pointers.get(e.pointerId); if (!p) return; this.pointers.delete(e.pointerId); this.pinch = this.spread(); if (ok && this.enabled && !p.moved && e.timeStamp - p.t < 600) on.tap(e.clientX, e.clientY); };
    listen(el, 'pointerup', e => up(e, true)); listen(window, 'pointerup', () => { if (this.pushed) { this.pushed = false; on.horn(false); } }); listen(el, 'pointercancel', e => up(e, false)); listen(el, 'pointerleave', () => on.leave()); const changed = () => { this.pointers.clear(); on.lock(this.locked); }; document.addEventListener('pointerlockchange', changed); this.off.push(() => document.removeEventListener('pointerlockchange', changed));
    listen(el, 'wheel', e => { e.preventDefault(); if (this.enabled) on.zoom(Math.exp(Math.max(-90, Math.min(90, e.deltaY * (e.deltaMode ? 24 : 1))) * .0016)); }, { passive: false }); listen(el, 'contextmenu', e => e.preventDefault());
  }
  /** The thumbstick is in use, so x and y point somewhere instead of being keys. */
  get pointing(): boolean { return this.stickId >= 0; }
  /** The mouse button is down while the mouse turns the view: in a vehicle that is the horn. */
  private pushed = false;
  get locked(): boolean { return document.pointerLockElement === this.el; }
  /** Asks the browser to hand over the mouse. Resolves false where that is not allowed. */
  async capture(): Promise<boolean> { if (this.locked) return true; if (!this.el.requestPointerLock) return false; try { await this.el.requestPointerLock(); return true; } catch { return false; } }
  letGo(): void { if (this.locked) document.exitPointerLock(); }
  private spread(): number { if (this.pointers.size < 2) return 0; const [a, b] = [...this.pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }

  private keydown(e: KeyboardEvent): void {
    this.on.gesture(); const t = e.target as HTMLElement | null; if (e.ctrlKey || e.metaKey || e.altKey || t?.matches?.('input,textarea,select,[contenteditable]')) return; if (!this.enabled) return;
    const button = !!t?.closest?.('button,a,[role="tab"]');
    if (/^(Arrow(Up|Down|Left|Right)|Key[WASD]|Shift(Left|Right))$/.test(e.code)) { if (e.code.startsWith('Arrow')) e.preventDefault(); this.keys.add(e.code); this.vector(); return; }
    if (e.code === 'Space' && !button) { e.preventDefault(); this.keys.add('Space'); this.vector(); if (!e.repeat) this.on.action('jump'); return; }
    if (e.repeat) return; if (e.code === 'KeyE') { e.preventDefault(); this.on.action('interact'); } else if (e.code === 'KeyF') this.on.action('second'); else if (e.code === 'KeyG') this.on.action('carry'); else if (e.code === 'KeyQ') this.on.action('seat'); else if (e.code === 'KeyH') this.on.horn(true); else if (e.code === 'KeyC') this.on.action('call'); else if (e.code === 'KeyL') this.on.action('laugh'); else if (e.code === 'KeyR') this.on.action('reset'); else if (e.code === 'KeyV') this.on.action('view'); else if (e.code === 'Escape') this.on.action('escape'); else if (e.key === '+' || e.key === '=') this.on.zoom(.85); else if (e.key === '-') this.on.zoom(1.18);
  }
  private vector(): void {
    const k = this.keys, h = (a: string, b: string) => k.has(a) || k.has(b) ? 1 : 0; let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), y = h('KeyW', 'ArrowUp') - h('KeyS', 'ArrowDown'); this.run = k.has('ShiftLeft') || k.has('ShiftRight'); this.hold = k.has('Space') || this.pad;
    if (this.stickId >= 0) { x = this.stickX; y = this.stickY; this.run = Math.hypot(x, y) > .92; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.x = x; this.y = y;
  }
  /** Let go of everything, e.g. when a window opens over the house. */
  release(): void { this.pushed = false; this.on.horn(false); this.keys.clear(); this.pointers.clear(); this.stickId = -1; this.stickX = this.stickY = 0; this.pad = false; this.rest?.(); this.vector(); }

  /** A thumbstick that comes to the thumb: put a finger down anywhere in `zone` and `base` moves under it. Its first child is the knob. A quick tap there still counts as a tap on the house. */
  attachStick(zone: HTMLElement, base: HTMLElement): void {
    const knob = base.firstElementChild as HTMLElement; let cx = 0, cy = 0, R = 1, t0 = 0, far = 0, x0 = 0, y0 = 0;
    const set = (e: PointerEvent) => { const dx = e.clientX - cx, dy = e.clientY - cy, l = Math.hypot(dx, dy), k = l > R ? R / l : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; const m = Math.min(1, l / R), d = m < .16 ? 0 : 1; this.stickX = l ? dx / l * m * d : 0; this.stickY = l ? -dy / l * m * d : 0; far = Math.max(far, Math.hypot(e.clientX - x0, e.clientY - y0)); this.vector(); };
    const end = () => { this.stickId = -1; this.stickX = this.stickY = 0; knob.style.transform = base.style.transform = ''; base.classList.remove('held'); this.vector(); }; this.rest = end;
    zone.addEventListener('pointerdown', e => {
      e.preventDefault(); this.on.gesture(); if (!this.enabled || this.stickId >= 0) return; this.touch = e.pointerType !== 'mouse'; const r = base.getBoundingClientRect(), z = zone.getBoundingClientRect(), hx = r.left + r.width / 2, hy = r.top + r.height / 2; R = r.width * .39; x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; far = 0;
      cx = Math.max(z.left + r.width / 2 + 4, Math.min(z.right - r.width * .3, x0)); cy = Math.max(z.top + r.height * .3, Math.min(z.bottom - r.height / 2 - 4, y0)); const off = Math.hypot(x0 - hx, y0 - hy); if (off > r.width * .24 && off < r.width * .5) { cx = hx; cy = hy; } base.style.transform = `translate(${cx - hx}px,${cy - hy}px)`; base.classList.add('held'); this.stickId = e.pointerId; zone.setPointerCapture(e.pointerId); set(e);
    });
    zone.addEventListener('pointermove', e => { if (e.pointerId === this.stickId) set(e); }); zone.addEventListener('pointercancel', e => { if (e.pointerId === this.stickId) end(); });
    zone.addEventListener('pointerup', e => { if (e.pointerId !== this.stickId) return; const quick = e.timeStamp - t0 < 230 && far < 9; end(); if (quick && this.enabled) this.on.tap(e.clientX, e.clientY); }); zone.addEventListener('contextmenu', e => e.preventDefault());
  }
  /** The big round button: jumps on foot, brakes on the motorbike. */
  attachPad(b: HTMLElement): void {
    const set = (on: boolean) => { this.pad = on; b.classList.toggle('held', on); this.vector(); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); this.on.gesture(); if (!this.enabled) return; b.setPointerCapture(e.pointerId); set(true); if (e.pointerType !== 'mouse') navigator.vibrate?.(8); this.on.action('jump'); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(false));
    b.addEventListener('click', e => { if (!e.detail && this.enabled) this.on.action('jump'); }); b.addEventListener('contextmenu', e => e.preventDefault());
  }
  dispose(): void { this.letGo(); this.off.forEach(f => f()); this.off.length = 0; this.release(); }
}
