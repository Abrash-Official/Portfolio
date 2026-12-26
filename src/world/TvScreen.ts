import * as THREE from 'three';
import { channels } from '../data/portfolioData';
import { cover, drawBox, drawText, loadImage } from './Atlas';

const W = 640, H = 368;

/** The smart TV's picture: a small canvas that idles through the channels. Redrawn a few times a second, and only while someone could see it. */
export class TvScreen {
  readonly texture: THREE.CanvasTexture; readonly mesh: THREE.Mesh;
  private readonly ctx: CanvasRenderingContext2D; private readonly images: (HTMLImageElement | null)[] = channels.map(() => null);
  private readonly material: THREE.ShaderMaterial; private clock = 0; private last = -1; index = 0;

  constructor(anisotropy: number) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; this.ctx = cv.getContext('2d')!; this.texture = new THREE.CanvasTexture(cv); this.texture.generateMipmaps = false; this.texture.minFilter = THREE.LinearFilter; this.texture.anisotropy = anisotropy;
    this.material = new THREE.ShaderMaterial({ uniforms: { uMap: { value: this.texture } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform sampler2D uMap; void main(){ vec3 c=texture2D(uMap,vUv).rgb; vec2 q=vUv-.5; c*=1.06-dot(q,q)*.45; gl_FragColor=vec4(c,1.); }' });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.20), this.material); this.draw();
  }
  async load(): Promise<void> { await Promise.all(channels.map(async (c, i) => { this.images[i] = await loadImage(c.image); })); this.last = -1; this.draw(); }

  update(dt: number, watched: boolean): void { this.clock += dt; const step = watched ? .08 : .5, k = Math.floor(this.clock / step); if (k === this.last) return; this.last = k; const n = Math.floor(this.clock / 7) % channels.length; this.index = n; this.draw(); }

  private draw(): void {
    const c = this.ctx, t = this.clock, ch = channels[this.index], img = this.images[this.index], f = (t % 7) / 7, a = Math.min(1, (t % 7) * 2.5, (7 - t % 7) * 2.5);
    c.globalAlpha = 1; c.fillStyle = '#12142f'; c.fillRect(0, 0, W, H); c.globalAlpha = Math.max(0, a);
    if (img) { cover(c, img, 0, 0, W, H, 1.05 + f * .10); } else for (let i = 0; i < 46; i++) { const h = 20 + 130 * Math.abs(Math.sin(i * .5 + t * 2)); drawBox(c, 12 + i * 13.5, H * .46 - h / 2, 8, h, 3, i % 3 ? '#ff6f61' : '#ffd27a'); }
    const g = c.createLinearGradient(0, H * .35, 0, H); g.addColorStop(0, 'rgba(12,12,32,0)'); g.addColorStop(.6, 'rgba(12,12,32,.88)'); g.addColorStop(1, 'rgba(12,12,32,.96)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    drawBox(c, 24, 22, 86, 34, 6, '#ff5d5d'); drawText(c, 'CH ' + ch.ch, 67, 40, 21, '#fff', 900, 'center'); drawText(c, ch.title, 26, H - 74, 50, '#fff', 900, 'left', W - 52); drawText(c, ch.line, 28, H - 33, 24, '#ffb3a4', 700, 'left', W - 56);
    c.globalAlpha = 1; drawBox(c, 0, H - 7, W * f, 7, 0, '#ff5d5d'); this.texture.needsUpdate = true;
  }
  dispose(): void { this.texture.dispose(); this.material.dispose(); this.mesh.geometry.dispose(); }
}
