/** What a cabinet needs from the page around it. */
export interface GameHost { canvas: HTMLCanvasElement; best: number; score(score: number, best: number): void; over(score: number, record: boolean): void; blip(f: number, len?: number, vol?: number): void; buzz(): void }
export type GameState = 'ready' | 'play' | 'pause' | 'over';

export const C = { bg: '#0d1130', panel: '#161b45', grid: 'rgba(140,160,255,.07)', coral: '#ff6b5e', gold: '#ffc857', teal: '#46d6b8', sky: '#7cc7ff', violet: '#a98bff', white: '#f4f1ff', dim: '#8088b8' };
export interface Spark { x: number; y: number; vx: number; vy: number; t: number; c: string; r: number }

/** Shared machinery for the arcade cabinets: a fixed-size world scaled to the canvas, a loop that stops when idle, input and particles. */
export abstract class ArcadeGame {
  state: GameState = 'ready'; points = 0; protected readonly ctx: CanvasRenderingContext2D; protected readonly sparks: Spark[] = []; protected time = 0; protected shake = 0;
  private raf = 0; private last = 0; private readonly ro: ResizeObserver; private k = 1;
  constructor(protected readonly host: GameHost, readonly W: number, readonly H: number) { this.ctx = host.canvas.getContext('2d')!; this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(host.canvas); }
  private fit(): void { const c = this.host.canvas, r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d); if (!w) return; if (c.width !== w) { c.width = w; c.height = Math.round(w * this.H / this.W); } this.k = c.width / this.W; if (!this.raf) this.paint(); }

  start(): void { this.points = 0; this.sparks.length = 0; this.reset(); this.state = 'play'; this.host.score(0, this.host.best); this.loop(); }
  pause(on = this.state === 'play'): void { if (on && this.state === 'play') { this.state = 'pause'; this.stop(); this.paint(); } else if (!on && this.state === 'pause') { this.state = 'play'; this.loop(); } }
  dispose(): void { this.stop(); this.ro.disconnect(); }
  private loop(): void { this.stop(); this.last = performance.now(); const tick = (now: number) => { this.raf = requestAnimationFrame(tick); const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.time += dt; if (this.state === 'play') this.step(dt); this.shake = Math.max(0, this.shake - dt * 3); for (let i = this.sparks.length - 1; i >= 0; i--) { const s = this.sparks[i]; s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .97; s.vy = s.vy * .97 + 90 * dt; if (s.t <= 0) this.sparks.splice(i, 1); } this.paint(); if (this.state === 'over' && !this.sparks.length && !this.shake) this.stop(); }; this.raf = requestAnimationFrame(tick); }
  private stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; }
  private paint(): void { const c = this.ctx, s = this.shake * 5; c.setTransform(this.k, 0, 0, this.k, 0, 0); c.fillStyle = C.bg; c.fillRect(0, 0, this.W, this.H); if (s) c.translate(Math.sin(this.time * 71) * s, Math.cos(this.time * 83) * s); this.draw(c); for (const p of this.sparks) { c.globalAlpha = Math.min(1, p.t * 2.4); c.fillStyle = p.c; c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); } c.globalAlpha = 1; }

  protected add(n: number): void { this.points += n; if (this.points > this.host.best) this.host.best = this.points; this.host.score(this.points, this.host.best); }
  protected end(before: number): void { this.state = 'over'; this.shake = 1; this.host.buzz(); this.host.over(this.points, this.points > before && this.points > 0); }
  protected burst(x: number, y: number, c: string, n = 14, v = 160): void { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = v * (.35 + Math.random() * .8); this.sparks.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: .35 + Math.random() * .35, c, r: 3 + Math.random() * 4 }); } }
  protected label(s: string, x: number, y: number, px: number, col: string, w = 800, align: CanvasTextAlign = 'center'): void { const c = this.ctx; c.font = `${w} ${px}px "Nunito Variable",system-ui,sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); }

  protected abstract reset(): void; protected abstract step(dt: number): void; protected abstract draw(c: CanvasRenderingContext2D): void;
  /** Returns true when the key belongs to the game. */
  abstract key(code: string, down: boolean): boolean;
  /** Finger or mouse, in game units. */
  abstract pointer(kind: 'down' | 'move' | 'up', x: number, y: number): void;
}
