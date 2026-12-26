import { ArcadeGame, C } from './ArcadeGame';
import type { GameHost } from './ArcadeGame';

interface Node { x: number; y: number; r: number; hp: number; max: number; c: string; layer: number; hit: number }
interface Ball { x: number; y: number; vx: number; vy: number; trail: number[] }
interface Drop { x: number; y: number; k: number }
const POWER = [{ t: 'WIDE', c: C.gold }, { t: 'x3', c: C.sky }, { t: 'SLOW', c: C.teal }], COLS = [C.coral, C.gold, C.teal, C.sky, C.violet];

/** Neural Breaker: the bricks are the layers of a network. Knock out every neuron to reach the next epoch. */
class NeuralBreaker extends ArcadeGame {
  private nodes: Node[] = []; private links: [Node, Node][] = []; private balls: Ball[] = []; private drops: Drop[] = []; private px = 360; private pw = 118; private wide = 0; private slow = 0; private lives = 3; private level = 1; private held = true; private left = false; private right = false; private record = 0; private banner = 0; private combo = 0;
  constructor(host: GameHost) { super(host, 720, 480); this.reset(); }

  protected reset(): void { this.lives = 3; this.level = 1; this.px = this.W / 2; this.wide = this.slow = 0; this.record = this.host.best; this.left = this.right = false; this.build(); this.serve(); }
  private build(): void {
    const shape = [[4, 6, 5, 3], [5, 7, 7, 5], [3, 6, 8, 6, 3], [6, 8, 6, 8, 5], [7, 5, 8, 5, 7]][(this.level - 1) % 5]; this.nodes = []; this.links = []; let before: Node[] = [];
    shape.forEach((n, l) => { const row: Node[] = [], y = 58 + l * (shape.length > 4 ? 44 : 52); for (let i = 0; i < n; i++) { const hp = 1 + (l === 0 && this.level > 1 ? 1 : 0) + (this.level > 3 && (i + l) % 3 === 0 ? 1 : 0); row.push({ x: this.W / 2 + (i - (n - 1) / 2) * Math.min(86, 620 / n), y, r: 17, hp, max: hp, c: COLS[l % 5], layer: l, hit: 0 }); } for (const a of before) for (const b of row) if (Math.abs(a.x - b.x) < 130) this.links.push([a, b]); this.nodes.push(...row); before = row; }); this.banner = 1.6; this.drops = [];
  }
  private serve(): void { this.balls = [{ x: this.px, y: 424, vx: 0, vy: 0, trail: [] }]; this.held = true; this.combo = 0; }
  private launch(): void { if (!this.held || this.state !== 'play') return; this.held = false; const v = this.speed, a = -Math.PI / 2 + (Math.random() - .5) * .7; this.balls[0].vx = Math.cos(a) * v; this.balls[0].vy = Math.sin(a) * v; this.host.blip(520); }
  private get speed(): number { return (318 + this.level * 22) * (this.slow > 0 ? .68 : 1); }

  protected step(dt: number): void {
    this.banner = Math.max(0, this.banner - dt); this.wide = Math.max(0, this.wide - dt); this.slow = Math.max(0, this.slow - dt); this.pw += ((this.wide > 0 ? 178 : 118) - this.pw) * Math.min(1, dt * 9); this.px += ((this.right ? 1 : 0) - (this.left ? 1 : 0)) * 560 * dt; this.px = Math.max(this.pw / 2 + 6, Math.min(this.W - this.pw / 2 - 6, this.px)); for (const n of this.nodes) n.hit = Math.max(0, n.hit - dt * 5);
    if (this.held) { this.balls[0].x = this.px; this.balls[0].y = 424; }
    else for (const b of this.balls) {
      const l = Math.hypot(b.vx, b.vy) || 1, v = this.speed; b.vx *= v / l; b.vy *= v / l; if (Math.abs(b.vy) < v * .16) b.vy = (b.vy < 0 ? -1 : 1) * v * .16; b.trail.unshift(b.x, b.y); if (b.trail.length > 18) b.trail.length = 18;
      for (let s = 0; s < 3; s++) {
        b.x += b.vx * dt / 3; b.y += b.vy * dt / 3; if (b.x < 9 || b.x > this.W - 9) { b.x = b.x < 9 ? 9 : this.W - 9; b.vx = -b.vx; this.host.blip(240, .03, .03); } if (b.y < 9) { b.y = 9; b.vy = Math.abs(b.vy); }
        if (b.vy > 0 && b.y > 428 && b.y < 448 && Math.abs(b.x - this.px) < this.pw / 2 + 7) { const a = -Math.PI / 2 + (b.x - this.px) / (this.pw / 2) * 1.05; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.y = 427; this.combo = 0; this.host.blip(330, .05, .05); }
        for (const n of this.nodes) { if (n.hp <= 0) continue; const dx = b.x - n.x, dy = b.y - n.y, d = Math.hypot(dx, dy); if (d > n.r + 8) continue; const nx = dx / (d || 1), ny = dy / (d || 1), dot = b.vx * nx + b.vy * ny; if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; } b.x = n.x + nx * (n.r + 8.5); b.y = n.y + ny * (n.r + 8.5); n.hp--; n.hit = 1; this.combo++; this.add(10 + Math.min(40, (this.combo - 1) * 5)); this.host.blip(420 + Math.min(12, this.combo) * 48); if (n.hp <= 0) { this.burst(n.x, n.y, n.c, 16, 190); if (Math.random() < .17) this.drops.push({ x: n.x, y: n.y, k: Math.floor(Math.random() * 3) }); } break; }
      }
    }
    this.balls = this.balls.filter(b => b.y < this.H + 20); if (!this.balls.length) { this.lives--; this.shake = .7; if (this.lives <= 0) { this.balls = [{ x: this.px, y: 424, vx: 0, vy: 0, trail: [] }]; this.end(this.record); return; } this.host.blip(150, .25, .09); this.serve(); }
    for (const d of this.drops) { d.y += 150 * dt; if (d.y > 424 && d.y < 452 && Math.abs(d.x - this.px) < this.pw / 2 + 18) { d.y = 999; this.host.blip(860, .12); this.add(25); if (d.k === 0) this.wide = 12; else if (d.k === 2) this.slow = 8; else if (!this.held) this.balls.push(...this.balls.slice(0, 2).flatMap(b => [-.45, .45].map(a => ({ x: b.x, y: b.y, vx: b.vx * Math.cos(a) - b.vy * Math.sin(a), vy: b.vx * Math.sin(a) + b.vy * Math.cos(a), trail: [] })))); } } this.drops = this.drops.filter(d => d.y < this.H + 20);
    if (this.nodes.every(n => n.hp <= 0)) { this.level++; this.add(100); this.host.blip(1040, .2); this.build(); this.serve(); }
  }

  protected draw(c: CanvasRenderingContext2D): void {
    for (const [a, b] of this.links) { const k = (a.hp > 0 ? .5 : 0) + (b.hp > 0 ? .5 : 0); if (!k) continue; c.strokeStyle = `rgba(140,160,255,${(.05 + .13 * k * k).toFixed(3)})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); if (k === 1) { const t = (this.time * .5 + a.x * .013 + b.x * .007) % 1; c.fillStyle = 'rgba(200,215,255,.55)'; c.fillRect(a.x + (b.x - a.x) * t - 1.5, a.y + (b.y - a.y) * t - 1.5, 3, 3); } }
    for (const n of this.nodes) { if (n.hp <= 0) continue; const r = n.r * (1 + n.hit * .22); c.globalAlpha = .18; c.fillStyle = n.c; c.beginPath(); c.arc(n.x, n.y, r + 6, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = n.hit > .4 ? '#fff' : n.c; c.beginPath(); c.arc(n.x, n.y, r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(n.x - 5, n.y - 6, 4.5, 0, 7); c.fill(); if (n.hp > 1) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(n.x, n.y, r - 1, 0, 7); c.stroke(); } }
    for (const d of this.drops) { c.fillStyle = POWER[d.k].c; c.beginPath(); c.roundRect(d.x - 24, d.y - 11, 48, 22, 8); c.fill(); this.label(POWER[d.k].t, d.x, d.y + 1, 13, C.bg, 900); }
    for (const b of this.balls) { for (let i = 0; i < b.trail.length; i += 2) { c.globalAlpha = .30 * (1 - i / b.trail.length); c.fillStyle = C.sky; c.beginPath(); c.arc(b.trail[i], b.trail[i + 1], 7 - i * .25, 0, 7); c.fill(); } c.globalAlpha = 1; c.fillStyle = C.white; c.beginPath(); c.arc(b.x, b.y, 8, 0, 7); c.fill(); }
    c.fillStyle = this.wide > 0 ? C.gold : C.coral; c.beginPath(); c.roundRect(this.px - this.pw / 2, 436, this.pw, 13, 6.5); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.roundRect(this.px - this.pw / 2 + 6, 438, this.pw - 12, 4, 2); c.fill();
    for (let i = 0; i < 3; i++) { c.fillStyle = i < this.lives ? C.coral : 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(20 + i * 20, 466, 6, 0, 7); c.fill(); } this.label('Epoch ' + this.level, this.W - 16, 466, 15, C.dim, 800, 'right');
    if (this.banner > 0 && this.state === 'play') { c.globalAlpha = Math.min(1, this.banner * 2); this.label('Epoch ' + this.level, this.W / 2, 322, 40, C.white, 900); c.globalAlpha = 1; } if (this.held && this.state === 'play') this.label('Space or tap to launch', this.W / 2, 384, 17, C.dim, 700);
  }
  key(code: string, down: boolean): boolean { if (code === 'ArrowLeft' || code === 'KeyA') this.left = down; else if (code === 'ArrowRight' || code === 'KeyD') this.right = down; else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') { if (down) this.launch(); } else return false; return true; }
  pointer(kind: 'down' | 'move' | 'up', x: number): void { if (kind === 'move' || kind === 'down') this.px = x; if (kind === 'up') this.launch(); }
}
export const create = (host: GameHost): ArcadeGame => new NeuralBreaker(host);
