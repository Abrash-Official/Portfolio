import * as THREE from 'three';
import { profile, projects, lab, skills, milestones, achievements, links } from '../data/portfolioData';
import { DOORS } from './layout';
import { GITHUB_PATH } from '../ui/brand';

export type UV = [number, number, number, number];
type Ctx = CanvasRenderingContext2D;
type Img = HTMLImageElement | null;
interface Entry { id: string; x: number; y: number; w: number; h: number; paint: (c: Ctx, w: number, h: number, img: Img) => void; src?: string }

const FONT = '"Nunito Variable", Nunito, "Segoe UI", system-ui, sans-serif';
const SIZE = 2048;
const INK = '#2a1c12', CREAM = '#fbf1dc', ORANGE = '#e2703a', CORAL = '#ff5d5d', NAVY = '#14163a', TEAL = '#2f7f86', GOLD = '#f0b849';

export const loadImage = async (src: string): Promise<HTMLImageElement | null> => {
  try {
    let url = src, blob = '';
    if (src.endsWith('.svg')) {   // some of the icons have no intrinsic size, which Firefox refuses to draw on a canvas
      const r = await fetch(src); if (!r.ok) return null; let t = await r.text();
      if (!/<svg[^>]*\swidth=/.test(t)) t = t.replace('<svg', '<svg width="96" height="96"'); url = blob = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    }
    const i = new Image(); i.decoding = 'async'; i.src = url; await i.decode(); if (blob) setTimeout(() => URL.revokeObjectURL(blob), 2000); return i;
  } catch { return null; }
};

export const drawText = (c: Ctx, s: string, x: number, y: number, px: number, col: string, weight = 800, align: CanvasTextAlign = 'left', max = 0): void => { c.font = `${weight} ${px}px ${FONT}`; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; if (max) c.fillText(s, x, y, max); else c.fillText(s, x, y); };
export const drawBox = (c: Ctx, x: number, y: number, w: number, h: number, r: number, col: string): void => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
export const cover = (c: Ctx, i: HTMLImageElement, x: number, y: number, w: number, h: number, zoom = 1): void => { const k = Math.max(w / i.width, h / i.height) * zoom, sw = w / k, sh = h / k; c.drawImage(i, (i.width - sw) / 2, (i.height - sh) / 2, sw, sh, x, y, w, h); };
export const wrapText = (c: Ctx, s: string, x: number, y: number, w: number, lh: number, max = 9): void => { let l = '', n = 0; for (const t of s.split(' ')) { if (c.measureText(l + t).width > w && l) { c.fillText(l.trim(), x, y + n++ * lh); l = ''; if (n >= max) return; } l += t + ' '; } c.fillText(l.trim(), x, y + n * lh); };
const arrow = (c: Ctx, x0: number, y0: number, x1: number, y1: number, col: string): void => { c.strokeStyle = c.fillStyle = col; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); const a = Math.atan2(y1 - y0, x1 - x0); c.beginPath(); c.moveTo(x1 + Math.cos(a) * 6, y1 + Math.sin(a) * 6); c.lineTo(x1 - Math.cos(a - .5) * 13, y1 - Math.sin(a - .5) * 13); c.lineTo(x1 - Math.cos(a + .5) * 13, y1 - Math.sin(a + .5) * 13); c.fill(); };
const text = drawText, box = drawBox;
export const envelope = (c: Ctx, x: number, y: number, s: number, col: string): void => { c.strokeStyle = col; c.lineWidth = s * .09; c.lineJoin = 'round'; c.beginPath(); c.roundRect(x - s / 2, y - s * .35, s, s * .7, s * .08); c.moveTo(x - s * .46, y - s * .28); c.lineTo(x, y + s * .08); c.lineTo(x + s * .46, y - s * .28); c.stroke(); };

/** Every picture, sign and screen in the house, painted on to one texture. Real images are dropped in as they arrive. */
export class Atlas {
  readonly texture: THREE.CanvasTexture;
  private readonly ctx: Ctx; private readonly entries: Entry[] = []; private readonly images = new Map<string, Img>();
  readonly uv: Record<string, UV> = {};

  constructor(private readonly scale: number, anisotropy: number) {
    const cv = document.createElement('canvas'); cv.width = cv.height = SIZE * scale; this.ctx = cv.getContext('2d')!;
    this.define(); this.pack(); this.texture = new THREE.CanvasTexture(cv); this.texture.anisotropy = anisotropy; this.texture.generateMipmaps = true; this.texture.minFilter = THREE.LinearMipmapLinearFilter; this.paintAll();
  }

  /** Loads fonts and pictures, then repaints what needs them. Never rejects: anything missing keeps its painted placeholder. */
  async load(): Promise<void> {
    const fonts = document.fonts?.load ? document.fonts.load(`800 20px ${FONT}`).catch(() => []) : Promise.resolve([]);
    const srcs = [...new Set(this.entries.map(e => e.src).filter((s): s is string => !!s))];
    await Promise.all([fonts, ...srcs.map(async s => { this.images.set(s, await loadImage(s)); })]); this.paintAll();
  }
  image(src: string): Img { return this.images.get(src) ?? null; }
  dispose(): void { this.texture.dispose(); }

  private paintAll(): void {
    const c = this.ctx; c.setTransform(this.scale, 0, 0, this.scale, 0, 0); c.clearRect(0, 0, SIZE, SIZE);
    for (const e of this.entries) { c.save(); c.translate(e.x, e.y); c.beginPath(); c.rect(0, 0, e.w, e.h); c.clip(); e.paint(c, e.w, e.h, e.src ? this.images.get(e.src) ?? null : null); c.restore(); }
    if (this.texture) this.texture.needsUpdate = true;
  }
  private add(id: string, w: number, h: number, paint: Entry['paint'], src?: string): void { this.entries.push({ id, x: 0, y: 0, w, h, paint, src }); }
  /** Lays the pictures out in rows, tallest first, so that little of the texture is wasted. */
  private pack(): void {
    let x = 0, y = 0, row = 0; const i = 1; for (const e of [...this.entries].sort((p, q) => q.h - p.h)) {
      if (x + e.w > SIZE) { x = 0; y += row + 6; row = 0; } if (y + e.h > SIZE) throw new Error(`Atlas is full at "${e.id}"`); e.x = x; e.y = y; x += e.w + 6; row = Math.max(row, e.h);
      this.uv[e.id] = [(e.x + i) / SIZE, 1 - (y + e.h - i) / SIZE, (e.x + e.w - i) / SIZE, 1 - (y + i) / SIZE];
    }
  }

  private define(): void {
    const fallback = (c: Ctx, w: number, h: number, s: string) => { box(c, 0, 0, w, h, 0, NAVY); text(c, s, w / 2, h / 2, 26, CORAL, 800, 'center', w - 20); };
    this.add('portrait', 300, 440, (c, w, h, i) => i ? cover(c, i, 0, 0, w, h) : fallback(c, w, h, profile.name), profile.portrait);
    this.add('quote', 300, 440, (c, w, h) => {
      box(c, 0, 0, w, h, 0, '#f6dfb2'); box(c, 0, h * .58, w, h * .42, 0, '#7f9a4a'); box(c, 0, h * .70, w, h * .3, 0, '#5f7f3e'); c.fillStyle = ORANGE; c.beginPath(); c.arc(w / 2, h * .44, 74, 0, 7); c.fill(); box(c, 0, h * .58, w, 30, 0, '#97ad55');
      text(c, 'Architecture', w / 2, 44, 31, INK, 900, 'center'); text(c, 'Technology', w / 2, 80, 31, INK, 900, 'center'); text(c, '& Story', w / 2, 116, 31, INK, 900, 'center');
    });
    projects.forEach((p, k) => this.add('project' + k, 380, 380, (c, w, h, i) => { if (i) cover(c, i, 0, 0, w, h); else fallback(c, w, h, p.title); box(c, 0, h - 74, w, 74, 0, 'rgba(13,12,30,.86)'); text(c, p.title, 18, h - 46, 27, '#fff', 900, 'left', w - 36); text(c, p.stack.slice(0, 3).join('  /  '), 18, h - 19, 17, '#ff9a86', 700, 'left', w - 36); }, p.image));
    this.add('labscreen', 380, 380, (c, w, h) => {
      box(c, 0, 0, w, h, 0, '#121637'); text(c, 'AI & Vision Lab', 22, 40, 32, '#fff', 900); lab.items.forEach((t, i) => { const y = 82 + i * 57; box(c, 18, y, w - 36, 48, 7, 'rgba(255,255,255,.08)'); box(c, 18, y, 7, 48, 3, [CORAL, GOLD, '#58c4c0', '#a58bf0', '#8fd06a'][i]); text(c, t.title, 38, y + 25, 19, '#fff', 800, 'left', w - 74); });
    });
    this.add('code', 340, 210, (c, w, h) => { box(c, 0, 0, w, h, 0, '#161a38'); box(c, 0, 0, w, 22, 0, '#232850'); [CORAL, GOLD, '#79cf7a'].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.arc(14 + i * 17, 11, 5, 0, 7); c.fill(); }); const cols = ['#ff8d7a', '#7fd6d2', '#ffd27a', '#c7bdf5', '#8d93c4']; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let y = 38; y < h - 8; y += 15) { let x = 14 + Math.floor(r() * 3) * 16; const n = 2 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const l = 22 + r() * 62; box(c, x, y, l, 7, 3, cols[Math.floor(r() * 5)]); x += l + 9; } } });
    this.add('train', 340, 210, (c, w, h) => { box(c, 0, 0, w, h, 0, '#141a30'); text(c, 'training', 16, 22, 18, '#fff', 800); c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = 1; for (let y = 50; y < h; y += 34) { c.beginPath(); c.moveTo(14, y); c.lineTo(w - 14, y); c.stroke(); } const f = (a: number, col: string, up: boolean) => { c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); for (let x = 16; x < w - 14; x += 6) { const t = (x - 16) / (w - 30), y = up ? 178 - 122 * (1 - Math.exp(-t * a)) : 56 + 120 * (1 - Math.exp(-t * a)); c.lineTo(x, y + Math.sin(x * .33) * 3 * (1 - t)); } c.stroke(); }; f(4, '#7fd6d2', true); f(3, CORAL, false); });
    this.add('whiteboard', 640, 340, (c, w, h) => {
      box(c, 0, 0, w, h, 0, '#eef4ee'); text(c, 'RAG architecture', 26, 36, 30, INK, 900); text(c, 'retrieve, then generate', w - 26, 38, 21, TEAL, 700, 'right');
      const n = (x: number, y: number, s: string, col: string, bw = 124) => { c.lineWidth = 4; c.strokeStyle = col; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x, y, bw, 52, 9); c.fill(); c.stroke(); text(c, s, x + bw / 2, y + 27, 21, col, 800, 'center', bw - 12); };
      n(24, 84, 'Documents', INK); arrow(c, 150, 110, 178, 110, INK); n(188, 84, 'Chunk', TEAL, 100); arrow(c, 290, 110, 318, 110, INK); n(328, 84, 'Embed', TEAL, 104); arrow(c, 434, 110, 468, 110, INK); n(478, 84, 'Vector DB', '#7a56c2', 136);
      n(24, 212, 'Question', INK); arrow(c, 150, 238, 318, 238, INK); n(328, 212, 'Retrieve', '#7a56c2', 104); arrow(c, 546, 140, 440, 214, '#7a56c2'); arrow(c, 434, 238, 468, 238, INK); n(478, 212, 'LLM', ORANGE, 62); arrow(c, 542, 238, 560, 238, INK); c.fillStyle = ORANGE; c.beginPath(); c.arc(590, 238, 20, 0, 7); c.fill(); text(c, 'A', 590, 239, 24, '#fff', 900, 'center');
      text(c, 'attention = softmax( Q K^T / sqrt(d) ) V', 26, 306, 24, '#a24a2a', 700);
    });
    this.add('labposter', 420, 300, (c, w, h) => { box(c, 0, 0, w, h, 0, '#f4e4c4'); box(c, 0, 0, w, 56, 0, ORANGE); text(c, 'AI & VISION LAB', w / 2, 30, 29, CREAM, 900, 'center'); lab.items.forEach((t, i) => { const y = 84 + i * 43; c.fillStyle = [ORANGE, TEAL, '#7a56c2', '#c23f55', '#5f8f3e'][i]; c.beginPath(); c.arc(30, y, 11, 0, 7); c.fill(); text(c, t.title, 54, y + 1, 21, INK, 800, 'left', w - 70); }); });
    skills.forEach((s, k) => this.add('skill' + k, 190, 200, (c, w, h, i) => {
      box(c, 0, 0, w, h, 0, '#fdf4e0'); if (i) c.drawImage(i, w / 2 - 53, 7, 106, 106); else { box(c, w / 2 - 47, 14, 94, 94, 10, TEAL); text(c, s.name.slice(0, 2), w / 2, 62, 44, '#fff', 900, 'center'); }
      text(c, s.name, w / 2, 128, 23, INK, 900, 'center', w - 14); box(c, 16, 150, w - 32, 13, 6, '#e6d3ab'); box(c, 16, 150, (w - 32) * s.level / 100, 13, 6, ORANGE); text(c, `${s.level}%`, 17, 181, 17, '#8a5a34', 800); text(c, s.time, w - 17, 181, 17, '#8a5a34', 800, 'right');
    }, s.icon));
    milestones.forEach((m, k) => this.add('milestone' + k, 300, 150, (c, w, h) => { box(c, 0, 0, w, h, 0, '#3b2414'); c.strokeStyle = GOLD; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16); text(c, m.value, w / 2, 48, 46, GOLD, 900, 'center'); text(c, m.title, w / 2, 88, 22, CREAM, 800, 'center', w - 34); text(c, m.text, w / 2, 117, 16, '#e8cfa2', 700, 'center', w - 30); }));
    achievements.forEach((a, k) => this.add('trophy' + k, 200, 52, (c, w, h) => { box(c, 0, 0, w, h, 0, '#3b2414'); text(c, a.title, w / 2, h / 2 + 1, 24, GOLD, 900, 'center', w - 16); }));
    this.add('snakescreen', 260, 210, (c, w, h) => { box(c, 0, 0, w, h, 0, '#0c1430'); c.strokeStyle = 'rgba(120,220,210,.12)'; c.lineWidth = 1; for (let i = 0; i < w; i += 20) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } [[2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [6, 6], [6, 5], [7, 5], [8, 5], [9, 5]].forEach(([x, y], i) => box(c, x * 20 + 1, y * 20 + 1, 18, 18, 5, i > 8 ? '#c9fff2' : '#46d6b8')); box(c, 11 * 20, 5 * 20, 18, 18, 9, CORAL); text(c, 'DATA SNAKE', w / 2, 36, 28, '#c9fff2', 900, 'center'); text(c, 'PRESS E', w / 2, 184, 20, GOLD, 800, 'center'); });
    this.add('breakscreen', 260, 210, (c, w, h) => { box(c, 0, 0, w, h, 0, '#1a1036'); for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) if ((x * 3 + y * 5) % 7) box(c, 14 + x * 34, 58 + y * 17, 30, 13, 3, [CORAL, GOLD, '#58c4c0', '#a58bf0'][y]); box(c, 96, 178, 66, 9, 4, '#fff'); c.fillStyle = '#fff'; c.beginPath(); c.arc(140, 152, 6, 0, 7); c.fill(); text(c, 'NEURAL BREAKER', w / 2, 32, 24, '#ffd9f2', 900, 'center'); });
    this.add('snakemarquee', 260, 66, (c, w, h) => { box(c, 0, 0, w, h, 0, '#1fae98'); text(c, 'DATA SNAKE', w / 2, h / 2 + 2, 36, '#fff', 900, 'center'); });
    this.add('breakmarquee', 260, 66, (c, w, h) => { box(c, 0, 0, w, h, 0, '#d8487c'); text(c, 'NEURAL BREAKER', w / 2, h / 2 + 2, 30, '#fff', 900, 'center'); });
    this.add('neon', 460, 150, (c, w, h) => { c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = '#ff6fd0'; c.beginPath(); c.roundRect(10, 10, w - 20, h - 20, 26); c.stroke(); c.font = `900 82px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = '#7de8ff'; c.strokeText('GAME ON', w / 2, h / 2 + 6); c.fillStyle = '#d8faff'; c.fillText('GAME ON', w / 2, h / 2 + 6); });
    this.add('postersnake', 200, 280, (c, w, h) => { box(c, 0, 0, w, h, 0, '#f2b84a'); c.strokeStyle = '#2c6b5f'; c.lineWidth = 26; c.lineCap = 'round'; c.beginPath(); c.moveTo(40, 230); c.bezierCurveTo(190, 230, 20, 140, 150, 120); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(156, 114, 6, 0, 7); c.fill(); text(c, 'HISS', w / 2, 52, 52, '#2c6b5f', 900, 'center'); });
    this.add('posterspace', 200, 280, (c, w, h) => { box(c, 0, 0, w, h, 0, '#2a2460'); for (let i = 0; i < 50; i++) box(c, i * 67 % w, i * 41 % h, 3, 3, 1, '#fff'); c.fillStyle = CORAL; c.beginPath(); c.arc(100, 150, 56, 0, 7); c.fill(); c.strokeStyle = GOLD; c.lineWidth = 9; c.beginPath(); c.ellipse(100, 150, 88, 22, -.35, 0, 7); c.stroke(); text(c, 'PLAYER ONE', w / 2, 248, 27, '#fff', 900, 'center'); });
    const sign = (id: string, bg: string, label: string, handle: string, draw: (c: Ctx, i: Img) => void, src?: string) => this.add(id, 250, 220, (c, w, h, i) => { box(c, 0, 0, w, h, 0, bg); draw(c, i); text(c, label, w / 2, 152, 32, '#fff', 900, 'center'); text(c, handle, w / 2, 188, 18, 'rgba(255,255,255,.86)', 700, 'center', w - 20); }, src);
    const white = (c: Ctx, i: Img) => { if (i) { const t = document.createElement('canvas'); t.width = t.height = 96; const q = t.getContext('2d')!; q.drawImage(i, 0, 0, 96, 96); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, 96, 96); c.drawImage(t, 80, 24, 90, 90); } };
    sign('sign-email', '#d9623a', 'Email', 'Say hello', c => envelope(c, 125, 70, 92, '#fff'));
    sign('sign-github', '#2d2b3a', 'GitHub', links.github.handle, c => { c.save(); c.translate(80, 24); c.scale(90 / 24, 90 / 24); c.fillStyle = '#fff'; c.fill(new Path2D(GITHUB_PATH)); c.restore(); });
    sign('sign-linkedin', '#2867b2', 'LinkedIn', links.linkedin.handle, white, '/assets/img/icons/linkedin.svg');
    sign('sign-leetcode', '#c98217', 'LeetCode', links.leetcode.handle, white, '/assets/img/icons/leetcode.svg');
    DOORS.forEach(d => d.sign.forEach((s, k) => this.add(`door-${d.id}-${k}`, 260, 48, (c, w, h) => { box(c, 0, 0, w, h, 0, '#4a2c18'); text(c, s, w / 2, h / 2 + 2, 28, '#ffe2ad', 900, 'center', w - 16); })));
    this.add('beach', 300, 60, (c, w, h) => { box(c, 0, 0, w, h, 0, '#dcb684'); text(c, 'BEACH', w / 2, h / 2 + 3, 46, '#5a3620', 900, 'center', w - 20); });
    this.add('home', 264, 60, (c, w, h) => { box(c, 0, 0, w, h, 0, '#3f9c9a'); text(c, 'HOME', w / 2, h / 2 + 3, 44, '#fff3d6', 900, 'center', w - 20); });
    this.add('juice', 300, 60, (c, w, h) => { box(c, 0, 0, w, h, 0, '#3f9c9a'); text(c, 'FRESH COCONUTS', w / 2, h / 2 + 2, 30, '#fff3d6', 900, 'center', w - 20); });
    this.add('gatesign', 330, 60, (c, w, h) => { box(c, 0, 0, w, h, 0, '#4a2c18'); text(c, 'ROBOTICS WORKSHOP', w / 2, h / 2 + 2, 29, '#ffe2ad', 900, 'center', w - 20); });
    this.add('mat', 260, 130, (c, w, h) => { box(c, 0, 0, w, h, 0, '#8a5a34'); c.strokeStyle = '#e9c88f'; c.lineWidth = 5; c.strokeRect(10, 10, w - 20, h - 20); text(c, 'WELCOME', w / 2, h / 2 + 3, 42, '#f6dfb2', 900, 'center'); });
    this.add('plate', 150, 50, (c, w, h) => { box(c, 0, 0, w, h, 6, '#f6e7bf'); text(c, 'ABR 130', w / 2, h / 2 + 2, 31, INK, 900, 'center'); });
    this.add('bikename', 210, 58, (c, w, h) => { c.save(); c.transform(1, 0, -.22, 1, 8, 0); text(c, 'ABRASH', w / 2, h / 2 + 3, 46, '#e9edf2', 900, 'center'); c.restore(); });
    this.add('bikedash', 128, 64, (c, w, h) => { box(c, 0, 0, w, h, 6, '#14161f'); c.strokeStyle = '#74cc3e'; c.lineWidth = 7; c.beginPath(); c.arc(36, 40, 24, Math.PI, Math.PI * 1.75); c.stroke(); text(c, 'N', 36, 42, 24, '#e9ffd0', 900, 'center'); text(c, '000', 90, 30, 26, '#fff', 900, 'center'); text(c, 'BOOST', 90, 52, 12, '#74cc3e', 800, 'center'); });
  }
}
