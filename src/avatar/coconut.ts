import * as THREE from 'three';
import { MeshBatch } from '../world/MeshBatch';

/** Paint and outline in one mesh, so that it is a single draw call: `aInk` 1 is the outline, turned inside out and pushed outwards. */
const VERT = `attribute vec3 aTint; attribute float aInk; uniform float uUnit,uScale; varying vec3 vN,vC; varying float vInk; void main(){ vN=normalize(mat3(modelMatrix)*normal); vC=aTint; vInk=aInk; vec4 w=modelMatrix*vec4(position,1.); w.xyz+=vN*aInk*max(.024,uUnit*.8)*uScale; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FRAG = `varying vec3 vN,vC; varying float vInk; uniform vec3 uKey,uKeyTint,uInk; void main(){ float l=smoothstep(.0,.06,dot(normalize(vN),uKey)); gl_FragColor=vec4(vInk>.5?uInk:vC*mix(vec3(.66,.60,.72),vec3(1.),l)*min(uKeyTint*.86,vec3(1.1)),1.); }`;
/** A coconut with a straw, in metres, standing on y = 0. The top of the straw is at STRAW. */
export const STRAW = new THREE.Vector3(.055, .285, -.03);
export function buildCoconut(light: Record<'uKey' | 'uKeyTint' | 'uUnit' | 'uScale' | 'uInk', THREE.IUniform>): { group: THREE.Group; dispose(): void } {
  const b = new MeshBatch(() => [0, 0, 0, 0]), hull = 'hull' as const, group = new THREE.Group(); b.lathe([[0, 0], [.055, 0], [.092, .05], [.098, .10], [.080, .150], [.072, .152], [.060, .138], [0, .132]], 0, 0, 0, { c: '#8a5a34', top: '#fbf1dc', ink: hull }, 14); b.bar([[.012, .06, .012], [.030, .20, -.004], [STRAW.x, STRAW.y, STRAW.z]], .0085, { c: '#e0523f', ink: hull }, 6, 6);
  const pos: number[] = [], nor: number[] = [], tint: number[] = [], ink: number[] = [], idx: number[] = [];
  for (const [part, line] of [[b.fill, 0], [b.hull, 1]] as const) { const at = ink.length; for (const v of part.pos) pos.push(v); for (const v of part.nor) nor.push(v); for (let i = 0; i < part.count; i++) { tint.push(...(line ? [0, 0, 0] : [part.col[i * 4], part.col[i * 4 + 1], part.col[i * 4 + 2]])); ink.push(line); } for (let i = 0; i < part.idx.length; i += 3) { const [p, q, r] = [part.idx[i], part.idx[i + 1], part.idx[i + 2]]; idx.push(at + p, at + (line ? r : q), at + (line ? q : r)); } }
  const g = new THREE.BufferGeometry(); for (const [name, list, n] of [['position', pos, 3], ['normal', nor, 3], ['aTint', tint, 3], ['aInk', ink, 1]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); g.setIndex(idx); const m = new THREE.ShaderMaterial({ uniforms: light, vertexShader: VERT, fragmentShader: FRAG }), q = new THREE.Mesh(g, m), own = [g, m]; q.frustumCulled = false; group.add(q);
  group.visible = false; return { group, dispose: () => own.forEach(o => o.dispose()) };
}
