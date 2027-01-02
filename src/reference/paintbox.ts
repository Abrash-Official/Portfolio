import * as THREE from 'three';
import { achievements } from '../data/portfolioData';
import { BONE, KEY_LIGHT } from '../world/layout';
import { LIGHT_SLOTS } from '../world/lights';
import { MaterialBake } from '../world/materials';
import { DEPTH_FRAG, DEPTH_VERT, EDGE_FRAG, EDGE_VERT, HOUSE_FRAG, HOUSE_VERT, HULL_VERT, INK_FRAG, noiseTable } from '../world/shaders';

/** The textures of all materials, drawn once for each renderer. */
const baked = new WeakMap<THREE.WebGLRenderer, MaterialBake>();
function surfaces(r: THREE.WebGLRenderer): THREE.Texture { let b = baked.get(r); if (!b) { baked.set(r, b = new MaterialBake(r, 512, 4)); b.paint(); } return b.target.texture; }

/** The portfolio's own paint and ink, without the house: for models that stand on their own. */
export class Paintbox {
  readonly bones = Array.from({ length: BONE.COUNT }, () => new THREE.Matrix4()); readonly uniforms: Record<string, THREE.IUniform>; readonly mats: Record<'fill' | 'hull' | 'edge' | 'decal' | 'depth' | 'first', THREE.ShaderMaterial>; private readonly size = new THREE.Vector2();
  constructor(ink = 1.35, /** is there a shadow map to look at */ shadows = false) {
    const v = (x: number, y: number, z: number) => ({ value: new THREE.Vector3(x, y, z) }), none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true; this.none = none;
    const U = this.uniforms = { uPbr: { value: null }, uLattice: noiseTable(), uFine: { value: 1 }, uBones: { value: this.bones }, uTime: { value: 0 }, uKey: { value: new THREE.Vector3(...KEY_LIGHT).normalize() }, uKeyCol: v(1.08, 1.02, .90), uShadeCol: v(.70, .63, .72), uRoomCol: v(.93, .84, .76), uRoof: { value: 0 }, uLamp: { value: new Float32Array(LIGHT_SLOTS * 4) }, uShadow: { value: null }, uShMat: { value: new THREE.Matrix4() }, uShCfg: v(1 / 2048, .0011, 0), uAO: { value: none }, uAORect: { value: new THREE.Vector4(0, 0, 1, 1) }, uCast: { value: none }, uCastRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uHaze: v(.97, .78, .52), uGlow: { value: 1 }, uAch: { value: new Float32Array(achievements.length + 1) }, uAtlas: { value: none }, uPx: { value: 1 }, uUnitPx: { value: .001 }, uInkPx: { value: ink }, uRes: { value: new THREE.Vector2(1, 1) }, uInk: v(.165, .10, .08), uNight: { value: 0 } } as Record<string, THREE.IUniform>;
    const mat = (vertexShader: string, fragmentShader: string, side: THREE.Side, defines = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side, defines: shadows ? defines : { ...defines, NO_SHADOW: '' } }); this.ink = ink;
    this.mats = { fill: mat(HOUSE_VERT, HOUSE_FRAG, THREE.DoubleSide), hull: mat(HULL_VERT, INK_FRAG, THREE.BackSide), edge: mat(EDGE_VERT, EDGE_FRAG, THREE.DoubleSide), decal: mat(HOUSE_VERT, HOUSE_FRAG, THREE.DoubleSide, { DECAL: '' }), depth: mat(DEPTH_VERT, DEPTH_FRAG, THREE.DoubleSide), first: mat(DEPTH_VERT, DEPTH_FRAG, THREE.DoubleSide) }; Object.assign(this.mats.first, { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  }
  private readonly none: THREE.Texture; private readonly ink: number;
  /** Lines keep their width in pixels, so they have to know the size of the picture. Called for you before every drawing. */
  fit(r: THREE.WebGLRenderer, cam: THREE.Camera): void { const s = r.getDrawingBufferSize(this.size), U = this.uniforms, d = r.getPixelRatio(); (U.uRes.value as THREE.Vector2).copy(s); U.uPx.value = Math.max(1, d); U.uInkPx.value = this.ink * d; U.uPbr.value = surfaces(r); U.uUnitPx.value = 2 / (cam.projectionMatrix.elements[5] * s.y); }
  dispose(): void { this.none.dispose(); for (const m of Object.values(this.mats)) m.dispose(); }
}
