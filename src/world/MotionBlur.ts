import * as THREE from 'three';

// Every lookup names its level (textureLod): with plain texture2D in these loops some drivers hang for seconds and the picture is lost.
const FRAG = /* glsl */ `
  varying vec2 vUv; uniform sampler2D tScene; uniform highp sampler2D tDepth; uniform mat4 uInv,uWas,uNow,uBox[2]; uniform vec2 uSize; uniform float uShutter,uMost,uSpin,uWide; uniform vec4 uWheel[4]; uniform vec3 uAxle[2]; uniform int uTaps;
  bool inside(vec3 p){ for(int i=0;i<2;i++){ vec3 q=abs((uBox[i]*vec4(p,1.)).xyz); if(max(q.x,max(q.y,q.z))<1.) return true; } return false; }
  vec3 at(vec2 uv){ vec4 p=uInv*vec4(uv*2.-1.,textureLod(tDepth,uv,0.).r*2.-1.,1.); return p.xyz/p.w; }
  void main(){
    vec4 here=textureLod(tScene,vUv,0.); gl_FragColor=vec4(here.rgb,1.); vec3 P=at(vUv); float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-.5, n=float(uTaps); vec3 sum=here.rgb*.5; float w=.5;
    if(inside(P)){   // what he rides in stays sharp, but its wheels turn
      for(int k=0;k<4;k++){ if(uWheel[k].w<=0.) continue; vec3 a=uAxle[k<2?0:1], d=P-uWheel[k].xyz; float s=dot(d,a); d-=a*s; if(abs(s)>uWide||dot(d,d)>uWheel[k].w*uWheel[k].w) continue; vec3 e=cross(a,d);
        for(int i=0;i<16;i++){ if(i>=uTaps) break; float t=((float(i)+.5+j)/n-.5)*uSpin; vec4 q=uNow*vec4(uWheel[k].xyz+a*s+d*cos(t)+e*sin(t),1.); vec2 uv=q.xy/q.w*.5+.5; vec3 S=at(uv)-uWheel[k].xyz; float b=dot(S,a); S-=a*b; if(abs(b)>uWide||dot(S,S)>uWheel[k].w*uWheel[k].w*1.04) continue; sum+=textureLod(tScene,uv,0.).rgb; w+=1.; }
        gl_FragColor=vec4(sum/w,1.); return; }
      return; }
    vec4 q=uWas*vec4(P,1.); if(q.w<.02) return; vec2 v=(vUv-(q.xy/q.w*.5+.5))*uShutter; float l=length(v*uSize)/uSize.y; if(l*uSize.y<.8) return; v*=min(1.,uMost/l);
    for(int i=0;i<16;i++){ if(i>=uTaps) break; vec2 uv=vUv+v*((float(i)+.5+j)/n-.5); if(uv!=clamp(uv,vec2(.001),vec2(.999))) continue; if(inside(at(uv))) continue; sum+=textureLod(tScene,uv,0.).rgb; w+=1.; }
    gl_FragColor=vec4(sum/w,1.); }`;

/** Something that moves along with the camera and so stays sharp: where it is, and half its size round `mid`. */
export interface Rider { at: THREE.Matrix4; mid: [number, number, number]; half: [number, number, number] }
export interface Wheel { x: number; y: number; z: number; r: number }
export interface Motion { /** metres a second */ speed: number; /** 0 to 1: how much of it to show */ k: number; body: Rider; other: Rider | null; /** front left, front right, back left, back right, in the frame of `body` */ wheels: Wheel[]; /** half the width of a tyre and a bit */ wide: number; steer: number }

/**
 * Motion blur, only while something is really fast. The picture is drawn into a texture first; then each point looks where it was a moment ago and smears along that way:
 * the road streaks past, what is far away hardly moves, the wheels blur round their axles, and the car or the bike he is on stays sharp.
 */
export class MotionBlur {
  private target: THREE.WebGLRenderTarget | null = null; private readonly mat: THREE.ShaderMaterial; private readonly quad: THREE.Mesh; private readonly scene = new THREE.Scene(); private readonly cam = new THREE.Camera(); private readonly size = new THREE.Vector2();
  private readonly was = { p: new THREE.Vector3(), q: new THREE.Quaternion(), set: false }; private readonly m = new THREE.Matrix4(); private readonly n = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3(); private k = 0;
  constructor(private readonly r: THREE.WebGLRenderer) {
    const mat4 = () => ({ value: new THREE.Matrix4() }); this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FRAG, uniforms: { tScene: { value: null }, tDepth: { value: null }, uInv: mat4(), uWas: mat4(), uNow: mat4(), uBox: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uSize: { value: new THREE.Vector2() }, uShutter: { value: 1 }, uMost: { value: .05 }, uSpin: { value: 0 }, uWide: { value: .2 }, uWheel: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uAxle: { value: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, 0, 0)] }, uTaps: { value: 10 } } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.scene.add(this.quad); r.compile(this.scene, this.cam);
  }
  /** How many looks along the way each point takes: fewer are quicker, and a little grainier. */
  set taps(n: number) { this.mat.uniforms.uTaps.value = n; }
  /** The texture the picture goes into, as large as the screen. */
  private sheet(): THREE.WebGLRenderTarget {
    const U = this.mat.uniforms, s = this.r.getDrawingBufferSize(this.size); let t = this.target;
    if (!t) { t = this.target = new THREE.WebGLRenderTarget(s.x, s.y, { samples: 4, depthTexture: new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType) }); U.tScene.value = t.texture; U.tDepth.value = t.depthTexture; } else if (t.width !== s.x || t.height !== s.y) t.setSize(s.x, s.y); return t;
  }
  /** Everything once in a single pixel, so that the first fast moment does not stutter. */
  warm(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const { r } = this, t = this.sheet(); t.scissor.set(0, 0, 1, 1); t.scissorTest = true; r.setRenderTarget(t); r.clear(); r.render(scene, camera); t.scissorTest = false; t.scissor.set(0, 0, t.width, t.height); r.setRenderTarget(null); r.setScissor(0, 0, 1, 1); r.setScissorTest(true); r.render(this.scene, this.cam); r.setScissorTest(false);
  }
  /** Draws the scene, blurred if it is worth it. Returns false if it did nothing, and the caller draws as always. */
  draw(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number, now: Motion | null): boolean {
    this.k += ((now?.k ?? 0) - this.k) * (1 - Math.exp(-7 * dt)); const W = this.was, far = W.set ? W.p.distanceTo(camera.position) : 99, ok = !!now && this.k > .04 && dt > 0 && W.set && far < 4 + Math.abs(now.speed) * dt * 3; W.set = true;
    if (!ok) { W.p.copy(camera.position); W.q.copy(camera.quaternion); return false; }
    const { r, mat: { uniforms: U } } = this, t = this.sheet(), s = this.size;
    const B = this.was, VP = U.uNow.value as THREE.Matrix4; VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); (U.uInv.value as THREE.Matrix4).copy(VP).invert();
    // turning the head blurs much less than moving: that is how eyes see it, and it keeps the picture calm
    this.q.copy(B.q).slerp(camera.quaternion, .65); this.m.compose(B.p, this.q, this.v.set(1, 1, 1)).invert(); (U.uWas.value as THREE.Matrix4).multiplyMatrices(camera.projectionMatrix, this.m); B.p.copy(camera.position); B.q.copy(camera.quaternion);
    const open = .020 * this.k; U.uShutter.value = Math.min(2.5, open / dt); (U.uSize.value as THREE.Vector2).copy(s); U.uMost.value = .075 * this.k; [now.body, now.other].forEach((b, i) => { const X = (U.uBox.value as THREE.Matrix4[])[i]; if (b) X.copy(b.at).multiply(this.m.makeTranslation(...b.mid)).multiply(this.n.makeScale(...b.half)).invert(); else X.makeScale(0, 0, 0).setPosition(9, 9, 9); });
    const A = U.uAxle.value as THREE.Vector3[], wh = U.uWheel.value as THREE.Vector4[]; A[0].set(Math.cos(now.steer), 0, -Math.sin(now.steer)).transformDirection(now.body.at); A[1].set(1, 0, 0).transformDirection(now.body.at); wh.forEach((w, i) => { const q = now.wheels[i]; if (!q) { w.set(0, 0, 0, 0); return; } const p = this.v.set(q.x, q.y, q.z).applyMatrix4(now.body.at); w.set(p.x, p.y, p.z, q.r); }); U.uWide.value = now.wide; U.uSpin.value = now.wheels.length ? Math.max(-1.1, Math.min(1.1, now.speed / now.wheels[0].r * open)) : 0;
    r.setRenderTarget(t); r.clear(); r.render(scene, camera); r.setRenderTarget(null); r.render(this.scene, this.cam); return true;
  }
  /** Gives the memory back, when it is switched off. */
  free(): void { this.target?.depthTexture?.dispose(); this.target?.dispose(); this.target = null; }
  dispose(): void { this.free(); this.mat.dispose(); this.quad.geometry.dispose(); }
}
