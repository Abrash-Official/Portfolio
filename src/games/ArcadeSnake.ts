import { ArcadeGame, C } from './ArcadeGame';
import type { GameHost } from './ArcadeGame';

const N = 24, M = 16, S = 30; type Cell = { x: number; y: number };
const PACKETS = [{ t: 'token', c: C.coral, v: 10 }, { t: 'vector', c: C.gold, v: 15 }, { t: 'tensor', c: C.sky, v: 20 }];
const DIR: Record<string, [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

/** Data Snake: a stream of packets that grows with every token it reads. Edges wrap; only your own tail can stop you. */
class ArcadeSnake extends ArcadeGame {
  private body: Cell[] = []; private prev: Cell[] = []; private dir: [number, number] = [1, 0]; private queue: [number, number][] = []; private food: Cell & { k: number } = { x: 0, y: 0, k: 0 }; private bonus: (Cell & { t: number }) | null = null; private acc = 0; private eaten = 0; private grow = 0; private record = 0; private combo = 0; private since = 9; private swipe: Cell | null = null;
  constructor(host: GameHost) { super(host, N * S, M * S); this.reset(); }

  protected reset(): void { this.body = Array.from({ length: 5 }, (_, i) => ({ x: 9 - i, y: 8 })); this.prev = this.body.map(b => ({ ...b })); this.dir = [1, 0]; this.queue = []; this.acc = 0; this.eaten = 0; this.grow = 0; this.combo = 0; this.since = 9; this.bonus = null; this.record = this.host.best; this.place(); }
  private spot(): Cell { for (;;) { const c = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * M) }; if (!this.body.some(b => b.x === c.x && b.y === c.y) && !(this.food.x === c.x && this.food.y === c.y)) return c; } }
  private place(): void { this.food = { ...this.spot(), k: this.eaten % 6 === 5 ? 2 : this.eaten % 3 === 2 ? 1 : 0 }; }
  private get pace(): number { return Math.max(.062, .135 - this.eaten * .0022); }

  protected step(dt: number): void {
    this.acc += dt; this.since += dt; if (this.bonus && (this.bonus.t -= dt) <= 0) this.bonus = null; if (this.acc < this.pace) return; this.acc -= this.pace;
    const q = this.queue.shift(); if (q && (q[0] !== -this.dir[0] || q[1] !== -this.dir[1])) this.dir = q; const h = this.body[0], n = { x: (h.x + this.dir[0] + N) % N, y: (h.y + this.dir[1] + M) % M }; this.prev = this.body.map(b => ({ ...b }));
    const tail = this.grow ? this.body.length : this.body.length - 1; if (this.body.some((b, i) => i < tail && b.x === n.x && b.y === n.y)) { this.burst((h.x + .5) * S, (h.y + .5) * S, C.teal, 34, 260); this.end(this.record); return; }
    this.body.unshift(n); if (this.grow) { this.grow--; this.prev.push({ ...this.prev[this.prev.length - 1] }); } else this.body.pop();
    if (n.x === this.food.x && n.y === this.food.y) { const p = PACKETS[this.food.k]; this.combo = this.since < 2.6 ? Math.min(5, this.combo + 1) : 1; this.since = 0; this.eaten++; this.grow += 1; this.add(p.v * this.combo); this.burst((n.x + .5) * S, (n.y + .5) * S, p.c); this.host.blip(420 + this.combo * 90); this.place(); if (this.eaten % 7 === 0) this.bonus = { ...this.spot(), t: 6 }; }
    if (this.bonus && n.x === this.bonus.x && n.y === this.bonus.y) { this.add(60); this.burst((n.x + .5) * S, (n.y + .5) * S, C.violet, 28, 240); this.host.blip(980, .16); this.bonus = null; this.body.length = Math.max(5, this.body.length - 3); this.prev.length = this.body.length; }
  }

  protected draw(c: CanvasRenderingContext2D): void {
    c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath(); for (let x = 1; x < N; x++) { c.moveTo(x * S, 0); c.lineTo(x * S, this.H); } for (let y = 1; y < M; y++) { c.moveTo(0, y * S); c.lineTo(this.W, y * S); } c.stroke();
    const f = PACKETS[this.food.k], bob = 1 + .10 * Math.sin(this.time * 6), fx = (this.food.x + .5) * S, fy = (this.food.y + .5) * S; c.fillStyle = f.c; c.globalAlpha = .20; c.beginPath(); c.arc(fx, fy, S * .78 * bob, 0, 7); c.fill(); c.globalAlpha = 1; c.beginPath(); c.roundRect(fx - S * .32 * bob, fy - S * .32 * bob, S * .64 * bob, S * .64 * bob, 7); c.fill(); this.label(f.t[0].toUpperCase(), fx, fy + 1, 14, C.bg, 900);
    if (this.bonus) { const x = (this.bonus.x + .5) * S, y = (this.bonus.y + .5) * S; c.save(); c.translate(x, y); c.rotate(this.time * 2); c.fillStyle = C.violet; c.globalAlpha = this.bonus.t < 2 && Math.sin(this.time * 18) > 0 ? .35 : 1; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 6 : 14; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.fill(); c.restore(); }
    const k = this.state === 'play' ? Math.min(1, this.acc / this.pace) : 1, at = (i: number): Cell => { const a = this.prev[i] ?? this.body[i], b = this.body[i]; let dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > 1) dx = -Math.sign(dx); if (Math.abs(dy) > 1) dy = -Math.sign(dy); return { x: (a.x + dx * k + .5) * S, y: (a.y + dy * k + .5) * S }; };
    c.lineCap = 'round'; const n = this.body.length, mid = (i: number): Cell => i === 0 ? at(0) : i === n ? at(n - 1) : { x: (this.body[i].x + .5) * S, y: (this.body[i].y + .5) * S };   // only the head and tail glide; the bends stay square
    for (let i = n; i > 0; i--) { const p = mid(i), q = mid(i - 1), t = 1 - i / this.body.length; if (Math.hypot(p.x - q.x, p.y - q.y) > S * 1.6) continue; c.strokeStyle = `hsl(${168 + 34 * (1 - t)} ${62 + t * 14}% ${42 + t * 20}%)`; c.lineWidth = S * (.44 + .30 * t); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); if (i % 3 === 0) { c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(p.x - 2, p.y - 2, 4, 4); } }
    const h = at(0), [dx, dy] = this.dir; c.fillStyle = '#c9fff2'; c.beginPath(); c.arc(h.x, h.y, S * .47, 0, 7); c.fill(); for (const s of [-1, 1]) { const ex = h.x + dx * 5 - dy * s * 6, ey = h.y + dy * 5 + dx * s * 6; c.fillStyle = C.bg; c.beginPath(); c.arc(ex, ey, 3.4, 0, 7); c.fill(); }
    if (this.combo > 1 && this.since < 1.1) this.label('x' + this.combo, h.x, h.y - 26 - this.since * 16, 20, C.gold, 900);
  }
  private turn(d: [number, number]): void { const l = this.queue[this.queue.length - 1] ?? this.dir; if (this.queue.length < 3 && (d[0] !== l[0] || d[1] !== l[1])) this.queue.push(d); }
  key(code: string, down: boolean): boolean { const d = DIR[code]; if (!d) return false; if (down) this.turn(d); return true; }
  pointer(kind: 'down' | 'move' | 'up', x: number, y: number): void { if (kind === 'down') this.swipe = { x, y }; else if (kind === 'move' && this.swipe) { const dx = x - this.swipe.x, dy = y - this.swipe.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) { this.turn(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]); this.swipe = { x, y }; } } else if (kind === 'up') this.swipe = null; }
}
export const create = (host: GameHost): ArcadeGame => new ArcadeSnake(host);
