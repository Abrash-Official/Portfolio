import * as THREE from 'three';
import { SHADOW_GLSL } from '../avatar/shaders';
import { BONE, CEIL, ISLAND } from './layout';
import { LIGHT_SLOTS } from './lights';
import { HOUSE_LIGHT } from './houseLight';
import { MAT, PBR_GLSL } from './materials';
import { achievements } from '../data/portfolioData';

export { FX } from './fx';

const RIG = /* glsl */ `
  uniform mat4 uBones[${BONE.COUNT}]; uniform float uTime,uHopY; uniform vec4 uHop;   // a trophy that has just been won: which one, where it stands, how far it has turned
  vec3 rig(vec3 p,vec4 meta,out mat4 B){ B=uBones[int(meta.x+.5)];
    if(meta.z>.5&&abs(meta.z-uHop.x)<.5&&abs(meta.y-17.)>.5){ float c=cos(uHop.w),s=sin(uHop.w); B=mat4(c,0.,-s,0., 0.,1.,0.,0., s,0.,c,0., uHop.y-c*uHop.y-s*uHop.z,uHopY,uHop.z+s*uHop.y-c*uHop.z,1.)*B; }
    vec3 w=(B*vec4(p,1.)).xyz;
    if(abs(meta.y-1.)<.5){ float s=uTime*1.3+w.x*.7+w.z*.5; w+=vec3(sin(s),.35*sin(s*1.7+1.),cos(s*.8))*.022*clamp(w.y,0.,3.); } return w; }`;

/** Things in the garden dissolve in a fine dot pattern when they hide him. Built with VEIL (how many there are) only while something is dissolving: `discard` slows a phone down. */
const VEIL_IN = /* glsl */ `
  #ifdef VEIL
    uniform vec4 uVeil[(VEIL+3)/4]; flat varying float vVeil;
  #endif
`, VEIL_SET = /* glsl */ `
    #ifdef VEIL
      int v=int(aMeta.w+.5); vVeil=uVeil[v>>2][v&3];
    #endif
`, /** what is gone is not drawn at all */ veilEnd = (gone: string) => /* glsl */ `
    #ifdef VEIL
      if(vVeil<=${gone}) gl_Position=vec4(2.,2.,2.,1.);
    #endif
`, VEIL_OUT = /* glsl */ `
  #ifdef VEIL
    flat varying float vVeil;
    void veil(float k){ if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=k) discard; }
    #define PAINT_VEIL veil(vVeil)
    #define INK_VEIL veil((vVeil-.35)/.65)   // the outline goes first and comes back last
  #else
    #define PAINT_VEIL
    #define INK_VEIL
  #endif
`;

/** The four numbers at the corners of every cell of the noise below, worked out once. Reading them costs the card far less than working them out again at every spot of every wall. */
const SIDE = 512, lattice = (): THREE.DataTexture => {
  const f = Math.fround, fr = (x: number): number => f(x - Math.floor(x)), h = (x: number, y: number): number => { let a = fr(f(f(x) * f(.1031))), b = fr(f(f(y) * f(.1031))), c = a; const d = f(f(f(a * f(b + f(33.33))) + f(b * f(c + f(33.33)))) + f(c * f(a + f(33.33)))); a = f(a + d); b = f(b + d); c = f(c + d); return fr(f(f(a + b) * c)); };
  const one = new Float32Array(SIDE * SIDE), at = (i: number): number => i < SIDE / 2 ? i : i - SIDE, all = new Uint8Array(SIDE * SIDE * 4); for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) one[y * SIDE + x] = h(at(x), at(y));
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) { const u = (x + 1) % SIDE, v = (y + 1) % SIDE * SIDE; all.set([one[y * SIDE + x], one[y * SIDE + u], one[v + x], one[v + u]].map(q => Math.round(q * 255)), (y * SIDE + x) * 4); }
  const t = new THREE.DataTexture(all, SIDE, SIDE); t.needsUpdate = true; return t;
};
let made: THREE.IUniform<THREE.DataTexture> | null = null;
/** Goes with every shader that uses the noise. */
export const noiseTable = (): THREE.IUniform<THREE.DataTexture> => made ??= { value: lattice() };
const NOISE = /* glsl */ `
  uniform sampler2D uLattice;
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 h=texelFetch(uLattice,ivec2(i)&511,0);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}`;

export const HOUSE_VERT = /* glsl */ `
  attribute vec4 aCol,aLamp,aLamp2,aSwitch,aMeta; ${RIG} ${VEIL_IN} uniform vec4 uLamp[${LIGHT_SLOTS}];   // every light: colour times brightness, and how far it is on
  varying vec3 vN,vW,vO,vLamp; varying vec4 vCol; flat varying vec4 vMeta; flat varying vec3 vRx,vRy;   // vRx, vRy: how the thing is turned
  #ifdef DECAL
    varying vec2 vUv;
  #endif
  void main(){ mat4 B; vec3 w=rig(position,aMeta,B); vN=mat3(B)*normal; vW=w; vO=position; vCol=aCol; vMeta=vec4(aMeta.xyz,aSwitch.z); vRx=B[0].xyz; vRy=B[1].xyz; int b=int(aSwitch.x+.5); 
    float fire=1.; if(abs(aMeta.y-17.)<.5){ fire=uLamp[int(aSwitch.y-.5)].w; { float id=aMeta.z, h=clamp((position.y-.05)*1.,0.,1.2); if(id>29.5){ float q=fract(uTime*(.34+.05*fract(id*.37))+id*.377); w+=vec3(sin(uTime*2.1+id*3.)*.16*q,q*1.35,cos(uTime*1.7+id*5.)*.16*q); }
      else { float t=uTime*(5.2+fract(id*.618)*2.4)+id*2.3, s=h*h; w.xz+=vec2(sin(t-position.y*5.),cos(t*.83-position.y*4.))*.085*s; w.y+=h*(.13*sin(t*1.35)+.07*sin(t*2.7+1.)); } } w.y-=(1.-fire)*max(0.,position.y-.05); vW=w; }   // every tongue licks in its own time, sparks rise and start again
    vLamp=uLamp[b].rgb*aLamp.x+uLamp[b+1].rgb*aLamp.y+uLamp[b+2].rgb*aLamp.z+uLamp[b+3].rgb*aLamp.w+uLamp[b+4].rgb*aLamp2.x+uLamp[b+5].rgb*aLamp2.y+uLamp[b+6].rgb*aLamp2.z+uLamp[b+7].rgb*aLamp2.w;
    if(aSwitch.y>.5){ float on=uLamp[int(aSwitch.y-.5)].w; vCol.a*=on; vCol.rgb*=mix(vec3(.50,.48,.52),vec3(1.),on); }   // a shade or bulb that is switched off
    ${VEIL_SET}
    #ifdef DECAL
      vUv=uv;
    #endif
    gl_Position=fire<.05?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.); ${veilEnd('.001')} }`;

export { HOUSE_LIGHT };

export const HOUSE_FRAG = /* glsl */ `
  uniform float uTime,uPx,uGlow,uAch[${achievements.length + 1}]; uniform sampler2D uAO,uCast; uniform vec4 uAORect,uCastRect; uniform vec3 uHaze;
  varying vec3 vN,vW,vO,vLamp; varying vec4 vCol; flat varying vec4 vMeta; flat varying vec3 vRx,vRy;
  #ifdef DECAL
    varying vec2 vUv; uniform sampler2D uAtlas;
  #endif
  ${SHADOW_GLSL} ${NOISE} ${HOUSE_LIGHT} ${VEIL_OUT} ${PBR_GLSL}
  float line(float x,float w,float f){ float d=abs(fract(x-.5)-.5);   // f: how much x changes from pixel to pixel. Asked for inside an if, the card would run every branch for every pixel
    return (1.-smoothstep(w,w+f*1.2,d))*clamp(1.4-f*5.,0.,1.); }
  void main(){ PAINT_VEIL;
    vec3 N=normalize(vN), c=vCol.rgb; int fx=int(vMeta.y+.5); float glow=vCol.a, big=vn(vW.xz*.9+vW.y*1.3);
    #ifdef DECAL
      vec4 tx=texture2D(uAtlas,vUv); if(tx.a<.35)discard; c=tx.rgb*c;
      c*=lightAt(N,vW,vLamp)*(1.-glow)+glow*uGlow;
    #else
      vec2 g=vW.xz; float rough=1.; int mt=int(vMeta.w+.5); vec3 sp=vO;
      mat3 R=mat3(normalize(vRx),normalize(vRy),normalize(cross(vRx,vRy))); vec3 No=N*R, pdx=dFdx(vO), pdy=dFdy(vO), dn=fwidth(N); vec2 dg=fwidth(vW.xz); float dh=fwidth(vO.y);   // the normal as the thing itself sees it
      if(fx==2){ float row=floor(g.y/.30), off=hash(vec2(row,3.))*7., k=floor((g.x+off)/1.9), t=hash(vec2(row,k)); sp+=vec3(t*7.3,0.,row*.37+t*3.1); c*=.90+.17*t; c*=.97+.06*vn(vec2(g.x*1.6,g.y*16.)); rough=1.-.34*max(line(g.y/.30,.022,dg.y/.30),line((g.x+off)/1.9,.005,dg.x/1.9)); if(N.y<0.)rough=mix(1.,rough,.42); }
      else if(fx==3){ vec2 q=g/.72; float ck=mod(floor(q.x)+floor(q.y),2.); c*=mix(.93,1.05,ck); rough=1.-.20*max(line(q.x,.016,dg.x/.72),line(q.y,.016,dg.y/.72)); }
      else if(fx==4){ c*=.93+.12*vn(g*2.3); rough=1.-.20*max(line(g.x/2.4,.006,dg.x/2.4),line(g.y/2.4,.006,dg.y/2.4)); }
      else if(fx==5){ c*=.93+.12*hash(floor(g*22.)); vec2 q=abs(fract(g*2.2)-.5); c*=1.+.10*step(abs(q.x+q.y-.36),.045)*clamp(1.5-dg.x*30.,0.,1.); }
      else if(fx==6){ float n=vn(g*.55)+.5*vn(g*1.7+7.); c=mix(c,c*vec3(1.16,1.12,.80),smoothstep(.62,.66,n)); c=mix(c,c*vec3(.78,.86,.80),smoothstep(.98,1.02,n)); c*=.96+.08*vn(g*9.); }
      else if(fx==7){ vec3 o=vO; c*=.95+.09*vn(vec2((o.x+o.z)*1.8,o.y*1.8)*vec2(1.,7.)); }
      else if(fx==8){ float ph=hash(floor(vO.xy*31.)+floor(vO.zy*17.)), on=step(.38,fract(uTime*(.35+ph*1.4)+ph*7.)); c*=.25+on; glow*=on; }
      else if(fx==9){ c*=.84+.30*step(.5,vn(vec2(vW.x+vW.z,vW.y*2.2)*1.2)); }
      else if(fx==10){ vec2 q=g/vec2(1.15,.8); q.x+=.5*mod(floor(q.y),2.); c*=.90+.18*hash(floor(q)); rough=1.-.26*max(line(q.x,.03,dg.x/1.15),line(q.y,.03,dg.y/.8)); }
      else if(fx==13){ vec2 q=abs(N.z)>abs(N.x)?vec2(vW.x,vO.y):vec2(vW.z,vO.y); vec2 dq=vec2(abs(N.z)>abs(N.x)?dg.x:dg.y,dh)/vec2(.36,.155); q/=vec2(.36,.155); float row=floor(q.y); q.x+=.5*mod(row,2.); vec2 f=fract(q); float t=hash(vec2(floor(q.x),row)), k=clamp(1.5-dq.y*2.4,0.,1.); sp+=vec3(t*5.1,t*3.7,t*2.3);   // scalloped tiles
        float lip=.22*(1.-sqrt(max(0.,1.-pow(abs(f.x*2.-1.),2.2)))); c*=mix(1.,.86+.26*t,.35+.65*k); rough=1.-k*(.42*(1.-smoothstep(lip+.02,lip+.10+dq.y,f.y))+.16*smoothstep(.55,1.,f.y)+.26*(1.-smoothstep(.02,.05+dq.x,min(f.x,1.-f.x)))*step(lip,f.y)); }
      else if(fx==14){ vec2 q=vec2(abs(N.x)>.5?vW.z:vW.x,vO.y)/vec2(.30,.115); q.x+=.5*mod(floor(q.y),2.); float t=hash(floor(q)); c*=.84+.30*t; sp+=vec3(t*5.1,t*3.7,t*2.3); rough=1.-.30*max(line(q.x,.03,(abs(N.x)>.5?dg.y:dg.x)/.30),line(q.y,.05,dh/.115)); }
      else if(fx==12){ float a=uAch[int(vMeta.z+.5)]; c=mix(vec3(.36,.34,.40),c,a); glow=max(glow,a*.22); }
      else if(fx==16){ float wet=smoothstep(-.60,-.70,vW.y+(vn(g*.8)-.5)*.10), far=clamp(1.3-dg.x*7.,0.,1.), wind=vn(g*.35)*3.;   // sand: wind ripples, warm patches, specks, dark where the sea has been
        float rip=sin((g.y*.8+g.x*.35)*7.5+wind*2.6+vn(g*1.3)*1.6); c*=1.+.045*far*(1.-wet)*smoothstep(.2,.9,rip)-.055*far*(1.-wet)*smoothstep(.3,.95,-rip); c=mix(c,c*vec3(1.05,1.01,.93),smoothstep(.55,.60,vn(g*.42+3.)));
        float sp=hash(floor(g*26.)); c*=1.-.16*far*step(.972,sp)+.12*far*step(sp,.018); c=mix(c,c*vec3(.70,.66,.66),wet*.85); c=mix(c,vec3(.95,.93,.86),.35*wet*smoothstep(.80,.88,vn(g*vec2(1.1,1.4)+uTime*.05))); }
      else if(fx==17){ float h=vW.y+.10*vn(vec2(vO.x*7.+vMeta.z*3.,vO.y*5.-uTime*3.6)); c=mix(mix(vec3(1.,.90,.52),vec3(1.,.72,.26),smoothstep(.15,.18,h)),c,smoothstep(.33,.37,h)); c=mix(c,vec3(.90,.27,.12),smoothstep(.72,.78,h)*step(vMeta.z,29.)*.8); }   // yellow at the foot, orange, red tips; no discard in here, it would slow down every wall and floor
      else if(fx==18){ float far=clamp(1.3-dg.x*6.,0.,1.), sp=hash(floor(g*30.)); c*=.95+.07*vn(g*.7)+.05*vn(g*vec2(3.1,2.7)); c*=1.+far*(.16*step(.95,sp)-.12*step(sp,.06)); }   // asphalt: old patches and bright chippings
      if(fx==16||fx==6) cover=textureLod(uCast,(vW.xz-uCastRect.xy)/uCastRect.zw,max(0.,log2(max(dg.x,dg.y)*float(textureSize(uCast,0).x)/uCastRect.z+1e-6))).r;
      c*=rough*(.955+.09*big);
      vec3 L=lightAt(N,vW,vLamp), V=normalize(cameraPosition-vW), spec=vec3(0.);
      float away=length(cameraPosition-vW), metal=M_METAL[mt], coat=M_COAT[mt];
      if(mt!=${MAT.PLAIN}&&(away<(uFine>.5?34.:18.)||metal+coat>.5)){   // what it is made of: relief, tone, and light thrown back as that material does
        Surf q=surf(mt,sp,No,pdx,pdy,uFine>.5&&away<8.); vec3 Np=normalize(R*q.n); if(dot(Np,V)<0.) Np=normalize(Np-V*dot(Np,V)*1.02); float room=under(vW+N*.12);
        if(fx==12) metal*=uAch[int(vMeta.z+.5)];
        c*=q.tone; L*=1.+1.15*(dot(Np,uKey)-dot(N,uKey))*(.35+.65*sunlit)+.45*(Np.y-N.y);
        float rg=clamp(sqrt(q.rough*q.rough+min(dot(dn,dn)*.35,.30)),.05,1.);   // relief too fine to see turns into roughness instead of glitter
        rg=mix(rg,min(1.,rg+.25),1.-rough);
        if(rg<.74||metal+coat>.04){ vec3 f0=mix(vec3(.04),c,metal); bool lacquer=coat>.5;   // under lacquer only the sun finds the paint itself; the world is mirrored in the lacquer
          vec3 env=envAt(reflect(-V,lacquer?normalize(mix(N,Np,.12)):Np),lacquer?.05:rg,room,uKeyCol,uShadeCol,mix(uRoomCol,min(uRoomCol+vLamp,vec3(1.1)),.6),uHaze)*mix(.62,1.,sunlit);
          spec=shine(Np,V,uKey,f0,rg,sunlit,uKeyCol,vLamp,lacquer?uShadeCol*.35:env*mix(1.,clamp(q.tone,0.,1.15),.6)); if(lacquer) spec+=shine(N,V,uKey,vec3(.045),.07,sunlit,uKeyCol,vLamp,env);
          c*=1.-.62*metal; }
      }
      if(N.y>.5&&vW.y<.09&&vW.y>(fx==16?-1.2:-.3)){ vec2 a=(vW.xz-uAORect.xy)/uAORect.zw; L*=1.-textureLod(uAO,a,0.).r*.62; }
      else if(abs(N.y)<.5&&vW.y<.6&&vW.y>-.1) L*=mix(.84,1.,smoothstep(0.,.55,vW.y));
      else if(uRoof>0.&&abs(N.y)<.5&&vW.y>2.2) L*=1.-.16*under(vW+N*.12)*smoothstep(2.35,${CEIL.toFixed(2)},vW.y);
      if(fx==1){ float up=dot(N,normalize(vec3(-.3,.9,.35)))+(vn(vO.xz*7.+vO.y*5.)-.5)*.75; c=mix(c*vec3(.72,.80,.84),c,smoothstep(-.25,-.18,up)); c=mix(c,c*vec3(1.24,1.18,.86),smoothstep(.52,.58,up)); }
      c=mix(c*L+spec,c*uGlow,glow);
      c=mix(c,uHaze,smoothstep(-1.4,-8.,vW.y)*.92);
    #endif
    c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.045;
    gl_FragColor=vec4(c,1.); }`;

/** Depth pass for the house's own shadow map. */
export const DEPTH_VERT = /* glsl */ `attribute vec4 aMeta; ${RIG} void main(){ mat4 B; vec3 w=rig(position,aMeta,B); gl_Position=abs(aMeta.y-17.)<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const DEPTH_FRAG = 'void main(){ gl_FragColor=vec4(1.); }';

/** Ink round soft shapes: the back faces of a slightly larger copy. */
export const HULL_VERT = /* glsl */ `attribute vec4 aMeta; ${RIG} ${VEIL_IN} uniform float uUnitPx; uniform float uInkPx;
  void main(){ ${VEIL_SET} mat4 B; vec3 w=rig(position,aMeta,B), n=normalize(mat3(B)*normal); float d=distance(cameraPosition,w); w+=n*clamp(uUnitPx*d*uInkPx,.004,.036); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); ${veilEnd('.35')} }`;

/** Ink along hard edges: one screen-facing quad per edge, a constant width in pixels. */
export const EDGE_VERT = /* glsl */ `
  attribute vec3 aA,aB; attribute vec4 aMeta; ${RIG} ${VEIL_IN} uniform vec2 uRes; uniform float uInkPx; varying float vY;
  void main(){ ${VEIL_SET} mat4 M; vec4 meta=vec4(aMeta.xy,floor(aMeta.z*.5),aMeta.w); vec3 a=rig(aA,meta,M), b=rig(aB,meta,M), w=mix(a,b,position.x); vY=w.y;
    a+=normalize(cameraPosition-a)*.018; b+=normalize(cameraPosition-b)*.018;
    vec4 va=viewMatrix*vec4(a,1.), vb=viewMatrix*vec4(b,1.); const float n0=-.09;   // clipped here: a line that runs behind the camera would smear across the screen
    if(va.z>n0&&vb.z>n0){ gl_Position=vec4(2.,2.,2.,1.); return; } if(va.z>n0) va=mix(vb,va,(vb.z-n0)/(vb.z-va.z)); else if(vb.z>n0) vb=mix(va,vb,(va.z-n0)/(va.z-vb.z));
    vec4 ca=projectionMatrix*va, cb=projectionMatrix*vb; vec4 c=mix(ca,cb,position.x);
    vec2 d=(cb.xy/max(cb.w,.01)-ca.xy/max(ca.w,.01))*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
    float px=uInkPx*(mod(aMeta.z,2.)>.5?.62:1.)*clamp(26./c.w,.55,1.5); c.xy+=(n*position.y+d*(position.x*2.-1.)*.5)*px*2./uRes*c.w; gl_Position=c; ${veilEnd('.35')} }`;
export const INK_FRAG = /* glsl */ `uniform vec3 uInk; ${VEIL_OUT} void main(){ INK_VEIL; gl_FragColor=vec4(uInk,1.); }`;
export const EDGE_FRAG = /* glsl */ `uniform vec3 uInk,uHaze; varying float vY; ${VEIL_OUT} void main(){ INK_VEIL; gl_FragColor=vec4(mix(uInk,uHaze,smoothstep(-1.4,-8.,vY)),1.); }`;

/** Glass cases and panes: a faint tint with a bright diagonal reflection. */
export const GLASS_VERT = /* glsl */ `attribute vec4 aMeta; uniform mat4 uBones[${BONE.COUNT}]; varying vec3 vW,vN; void main(){ vW=(uBones[int(aMeta.x+.5)]*vec4(position,1.)).xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const GLASS_FRAG = /* glsl */ `varying vec3 vW,vN; uniform vec3 uKeyCol; void main(){ float s=fract((vW.x+vW.y*1.1-vW.z)*1.1); float r=smoothstep(.40,.43,s)*(1.-smoothstep(.56,.59,s))+.5*smoothstep(.64,.66,s)*(1.-smoothstep(.70,.72,s)); gl_FragColor=vec4(mix(vec3(.72,.88,.92),vec3(1.),r)*mix(uKeyCol,vec3(1.),.4),.13+.20*r); }`;

/** Halos round lamps and screens. */
export const HALO_VERT = /* glsl */ `attribute vec3 aAt; attribute vec4 aHalo; uniform vec4 uLamp[${LIGHT_SLOTS}]; uniform float uHalo,uRoof; varying vec2 vP; varying float vK; varying vec3 vC;
  void main(){ vP=position.xy; vK=aHalo.z*uHalo; vC=uLamp[int(aHalo.y+.5)].rgb; vec4 v=viewMatrix*vec4(aAt,1.); v.xyz+=normalize(-v.xyz)*.35; v.xy+=position.xy*aHalo.x*(1.-.45*uRoof); gl_Position=projectionMatrix*v; }`;
export const HALO_FRAG = /* glsl */ `varying vec2 vP; varying float vK; varying vec3 vC; void main(){ float d=length(vP); float a=pow(max(0.,1.-d),2.2)*vK; if(a<.004)discard; gl_FragColor=vec4(vC*a,1.); }`;

/** Grass tufts and wild flowers. */
export const GRASS_VERT = /* glsl */ `attribute vec4 aAt; attribute vec4 aTint; uniform float uTime; varying vec3 vC; varying float vH; varying vec3 vW;
  void main(){ vec3 p=position; bool head=p.y>1.5, flower=aTint.a>.5; if(head){ p.y-=2.; if(!flower)p=vec3(0.); } float a=aAt.w*6.283, s=sin(a), c=cos(a), h=p.y; p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); p*=aAt.z;
    float w=sin(uTime*1.6+aAt.x*.6+aAt.y*.35)+.5*sin(uTime*2.9+aAt.x*1.3); p.x+=w*h*h*.09*aAt.z; vec3 q=vec3(aAt.x+p.x,p.y,aAt.y+p.z); vH=h; vec3 g=flower?vec3(.44,.58,.25):aTint.rgb; vC=head?aTint.rgb:mix(g*.80,g*1.12,h); vW=q; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
export const GRASS_FRAG = /* glsl */ `varying vec3 vC,vW; varying float vH; ${SHADOW_GLSL} ${HOUSE_LIGHT} void main(){ gl_FragColor=vec4(vC*lightAt(vec3(0.,1.,0.),vec3(vW.x,.02,vW.z),vec3(0.)),1.); }`;

/** The sky: a painted gradient with drifting cumulus by day, stars and a moon by night. Drawn behind everything. */
export const SKY_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }`;
export const SKY_FRAG = /* glsl */ `
  varying vec2 vUv; uniform sampler2D uClouds; uniform float uTime,uNight,uAspect,uPx; uniform vec2 uShift; ${NOISE}
  vec3 grad(float y,vec3 a,vec3 b,vec3 c,vec3 d){ return y<.35?mix(a,b,y/.35):y<.7?mix(b,c,(y-.35)/.35):mix(c,d,(y-.7)/.3); }
  void main(){ vec2 p=vec2((vUv.x-.5)*uAspect,vUv.y-.5)+uShift; float y=clamp(vUv.y+uShift.y*.6+(texture2D(uClouds,p*.25).r-.5)*.06,0.,1.);
    vec3 day=grad(y,vec3(.94,.56,.27),vec3(.98,.74,.40),vec3(.93,.84,.62),vec3(.52,.74,.76)), nite=grad(y,vec3(.16,.13,.36),vec3(.11,.11,.32),vec3(.07,.08,.24),vec3(.04,.05,.17));
    vec2 orb=vec2(.42*min(uAspect,1.9)*.92,.34); float r=length(p-uShift*.6-orb);
    day=mix(day,vec3(1.,.93,.62),exp(-r*r*14.)*.75); day=mix(day,vec3(1.,.95,.70),1.-smoothstep(.062,.066,r));
    float cr=length(p-uShift*.6-orb-vec2(-.030,.018)); nite+=vec3(.26,.28,.42)*exp(-r*r*22.); nite=mix(nite,vec3(.98,.95,.82),(1.-smoothstep(.054,.057,r))*smoothstep(.050,.053,cr));
    vec4 s0=texture2D(uClouds,p*.62), s1=texture2D(uClouds,p*.37+.31); float tw=.55+.45*sin(uTime*1.7+p.x*37.+p.y*51.); nite+=vec3(.95,.93,1.)*(s0.b*tw+s1.b*.8);
    vec2 q=p+vec2(uTime*.0035,0.); vec4 a=texture2D(uClouds,q*vec2(.62,1.25)), b=texture2D(uClouds,q*vec2(.40,.95)+vec2(uTime*.0012,.4));
    float low=smoothstep(.75,-.05,vUv.y), da=a.r+low*.12, db=b.r+low*.10, ca=smoothstep(.575,.592,da), cb=smoothstep(.565,.585,db);
    vec3 cd=mix(vec3(.97,.74,.53),vec3(1.,.88,.68),smoothstep(.40,.54,b.g)), cn=mix(vec3(.13,.13,.34),vec3(.23,.22,.47),smoothstep(.44,.50,b.g));
    day=mix(day,cd,cb*.75); nite=mix(nite,cn,cb*.80);
    cd=mix(vec3(.98,.79,.60),vec3(1.,.96,.84),smoothstep(.42,.53,a.g)); cn=mix(vec3(.16,.15,.38),vec3(.31,.29,.58),smoothstep(.46,.52,a.g));
    day=mix(day,cd,ca*.92); nite=mix(nite,cn,ca*.90);
    vec3 c=mix(day,nite,uNight); c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.035; gl_FragColor=vec4(c,1.); }`;

/** The same sky wrapped all the way round, for the third-person camera: cloud banks on the horizon and a sea of cloud below the island. */
export const DOME_FRAG = /* glsl */ `
  varying vec2 vUv; uniform sampler2D uClouds; uniform float uTime,uNight,uPx; uniform mat3 uRay; uniform vec3 uKey; ${NOISE}
  vec3 grad(float y,vec3 a,vec3 b,vec3 c,vec3 d){ return y<.35?mix(a,b,y/.35):y<.7?mix(b,c,(y-.35)/.35):mix(c,d,(y-.7)/.3); }
  void main(){ vec3 d=normalize(uRay*vec3(vUv*2.-1.,1.)); float az=atan(d.x,d.z)/6.2831853, el=asin(clamp(d.y,-1.,1.));
    #define CL(p) textureLod(uClouds,p,0.)
    float y=clamp(.10+el*1.55+(CL(vec2(az*2.,el*.4)).r-.5)*.07,0.,1.);
    vec3 day=grad(y,vec3(.99,.83,.56),vec3(.86,.90,.77),vec3(.55,.79,.83),vec3(.33,.62,.76)), nite=grad(y,vec3(.20,.17,.42),vec3(.13,.13,.36),vec3(.07,.08,.24),vec3(.04,.05,.17));
    float r=acos(clamp(dot(d,uKey),-1.,1.)); day=mix(day,vec3(1.,.95,.72),exp(-r*r*6.)*.75); day=mix(day,vec3(1.,.97,.80),1.-smoothstep(.066,.071,r));
    vec3 k2=normalize(uKey+vec3(.030,.022,.012)); float cr=acos(clamp(dot(d,k2),-1.,1.)); nite+=vec3(.26,.28,.42)*exp(-r*r*10.); nite=mix(nite,vec3(.98,.95,.82),(1.-smoothstep(.056,.060,r))*smoothstep(.050,.054,cr));
    vec4 s0=CL(vec2(az*5.,el*.9)), s1=CL(vec2(az*3.+.31,el*.55)); float tw=.55+.45*sin(uTime*1.7+az*470.+el*51.); nite+=vec3(.95,.93,1.)*(s0.b*tw+s1.b*.8)*smoothstep(-.02,.2,el);
    // tall cumulus standing on the horizon, thinning out to a few small clouds overhead
    vec4 a=CL(vec2(az*2.+uTime*.0011,el*.74+.12)), b=CL(vec2(az*3.+uTime*.0004+.37,el*1.15+.55)); float bank=smoothstep(.62,.02,el), high=smoothstep(.25,.9,el);
    float da=a.r+(bank-.62)*.17-high*.05, db=b.r+(bank-.78)*.20-high*.09, ca=smoothstep(.585,.600,da), cb=smoothstep(.565,.585,db);
    vec3 cd=mix(vec3(.93,.87,.80),vec3(1.,.97,.89),smoothstep(.40,.54,b.g)), cn=mix(vec3(.13,.13,.34),vec3(.23,.22,.47),smoothstep(.44,.50,b.g)); day=mix(day,cd,cb*.72); nite=mix(nite,cn,cb*.80);
    float tone=smoothstep(.40,.55,a.g)*.65+.35*smoothstep(.60,.74,da); cd=mix(vec3(.94,.84,.77),vec3(1.,.99,.95),tone); cn=mix(vec3(.16,.15,.38),vec3(.33,.31,.60),tone); day=mix(day,cd,ca*.96); nite=mix(nite,cn,ca*.90);
    if(el<.03){ float h=max(.012,-d.y+.012); vec2 q=d.xz/h*.055+vec2(uTime*.0012,0.); float lod=clamp(log2(.030/h)+1.,0.,6.); vec4 s=textureLod(uClouds,q,lod), t=textureLod(uClouds,q*2.7+.3,lod+1.);   // the cloud sea
      float m=s.r+(t.r-.5)*.35, f=smoothstep(.03,-.05,el); vec3 sd=mix(vec3(.86,.83,.81),vec3(1.,.975,.92),smoothstep(.44,.60,m)), sn=mix(vec3(.12,.12,.33),vec3(.27,.26,.54),smoothstep(.44,.60,m)); float haze=exp(-h*9.); sd=mix(sd,vec3(.99,.86,.62),haze); sn=mix(sn,vec3(.22,.20,.46),haze); day=mix(day,sd,f); nite=mix(nite,sn,f); }
    vec3 c=mix(day,nite,uNight); c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.035; gl_FragColor=vec4(c,1.); }`;

/** The painted sea round the island: shallow turquoise at the rocks, a ring of lapping foam, drifting ripple streaks and a glint of sun or moon, melting into the haze far out. */
export const WATER_VERT = /* glsl */ `varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const WATER_FRAG = /* glsl */ `
  varying vec3 vW; uniform float uTime,uNight,uPx; uniform vec3 uKey,uKeyCol,uHaze; uniform vec4 uIsland,uFar; uniform float uEdge; ${NOISE}
  float ring(vec2 q,float a){ return pow(pow(abs(q.x),${ISLAND.pow.toFixed(2)})+pow(abs(q.y),${ISLAND.pow.toFixed(2)}),${(1 / ISLAND.pow).toFixed(4)})/(1.+.022*sin(a*5.+1.)+.014*sin(a*11.)); }
  void main(){ vec2 q=(vW.xz-uIsland.xy)/uIsland.zw; float a=atan(q.x,q.y), e=ring(q,a); q=(vW.xz-uFar.xy)/uFar.zw; { float a2=atan(q.x,q.y), e2=1.+(ring(q,a2)-1.)*uFar.z*.033; if(e2<e){ e=e2; a=a2; } }   // two islands: the nearer shore counts
    if(e<.93)discard;
    vec2 g=vW.xz; float d=distance(cameraPosition,vW), shore=1.-smoothstep(1.,1.35,e);
    vec3 sd=mix(vec3(.24,.55,.68),vec3(.44,.78,.76),shore), sn=mix(vec3(.07,.10,.27),vec3(.15,.22,.44),shore), c=mix(sd,sn,uNight);
    float n1=vn(g*vec2(.55,1.6)+vec2(uTime*.18,uTime*.05)), n2=vn(g*vec2(1.3,.42)-vec2(uTime*.07,uTime*.21)+9.), rip=smoothstep(.70,.74,n1*.55+n2*.55);
    c=mix(c,c*vec3(1.16,1.12,1.04)+.04,rip*(1.-smoothstep(25.,70.,d)));
    float w=e-1.-.011+.010*sin(uTime*.75+a*3.)+(vn(g*1.4+uTime*.3)-.5)*.014, lap=.5+.5*sin(w*90.-uTime*1.8), foam=(1.-smoothstep(.005,.012,w+.006*vn(g*4.)))+smoothstep(.80,.92,lap)*(1.-smoothstep(.03,.09,w));
    if(w<0.)discard; foam=clamp(foam,0.,1.); c=mix(c,mix(vec3(1.,.97,.90),vec3(.55,.58,.80),uNight),foam*.92);   // each wave runs up, stops and draws back over the wet sand
    vec3 v=normalize(cameraPosition-vW), n=normalize(vec3((n1-.5)*.16,1.,(n2-.5)*.16)), r=reflect(-v,n); float sp=smoothstep(.975,.99,dot(r,uKey))*(1.-smoothstep(40.,110.,d));
    c*=mix(vec3(1.),uKeyCol,.35); c+=mix(vec3(1.,.93,.70),vec3(.80,.85,1.),uNight)*sp*.55;
    c=mix(c,uHaze,smoothstep(20.,120.,d-max(0.,cameraPosition.y-14.)*1.4)*.75);
    c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.035;
    gl_FragColor=vec4(c,mix(max(foam*.92,mix(.34,.80,smoothstep(1.,1.10,e))),1.,smoothstep(1.08,1.24,e))*(1.-smoothstep(uEdge*.68,uEdge,d))); }`;

/** Pollen by day, fireflies by night. */
export const MOTE_VERT = /* glsl */ `attribute vec4 aSeed; uniform float uTime,uNight,uSize; varying float vA; void main(){ vec3 p=position; float t=uTime*(.25+aSeed.x*.35); p+=vec3(sin(t+aSeed.y*9.),sin(t*1.3+aSeed.z*7.)*.45,cos(t*.9+aSeed.w*8.))*(.5+aSeed.x); vA=mix(.35,.5+.5*sin(uTime*(1.1+aSeed.z*2.)+aSeed.y*20.),uNight); vec4 v=viewMatrix*vec4(p,1.); gl_PointSize=min(uSize*(.6+aSeed.w)*mix(.7,1.5,uNight)/max(.2,-v.z),uSize*.20); gl_Position=projectionMatrix*v; }`;
export const MOTE_FRAG = /* glsl */ `varying float vA; uniform float uNight; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=mix(1.-smoothstep(.5,.8,d),pow(max(0.,1.-d),1.8),uNight)*vA; if(a<.01)discard; gl_FragColor=vec4(mix(vec3(1.,.95,.78)*.55,vec3(.80,1.,.42),uNight)*a,1.); }`;

/** The glowing ring that marks where he is walking to. */
export const RING_FRAG = /* glsl */ `varying vec2 vUv; uniform float uLife; uniform vec3 uCol; void main(){ float d=length(vUv-.5)*2., k=1.-uLife, r=mix(.92,.55,k); float a=smoothstep(.10,.04,abs(d-r))+.55*smoothstep(.16,.10,d)+.16*(1.-smoothstep(r-.05,r,d)); a*=smoothstep(0.,.25,uLife); if(a<.01)discard; gl_FragColor=vec4(uCol,a); }`;
export const RING_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

/** The cat's soft shadow on the floor. */
export const BLOB_FRAG = /* glsl */ `varying vec2 vP; uniform float uA; void main(){ float a=(1.-smoothstep(.40,1.,length(vP)))*uA; if(a<.004)discard; gl_FragColor=vec4(.10,.06,.10,a); }`;

/** Under the motorbike: soft contact shade, and at night the pool of light from its headlight. */
export const BEAM_VERT = /* glsl */ `varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
export const BEAM_FRAG = /* glsl */ `varying vec2 vP; uniform float uOn,uNight,uReach; void main(){
  float shade=(1.-smoothstep(.35,1.,length((vP-vec2(0.,.02))/vec2(.40,1.12))))*.34; float z=vP.y-.75, w=.34+z*.30, edge=1.-smoothstep(.55,1.,abs(vP.x)/max(w,.01)), beam=z>0.?edge*smoothstep(0.,.5,z)*(1.-smoothstep(1.6,5.6,z)):0.; beam*=uOn*uNight*.46*(1.-smoothstep(uReach-.9,uReach-.1,vP.y));
  float a=max(shade,beam); if(a<.004)discard; gl_FragColor=vec4(mix(vec3(.10,.06,.10),vec3(1.,.90,.62),beam/(shade+beam+.0001)),a); }`;

/** The foam a shark's fin draws behind it, and the ring that spreads where it breaks the surface. */
export const WAKE_VERT = /* glsl */ `attribute vec4 iAt,iK; varying vec2 vP; varying vec3 vK; void main(){ vP=position.xz*vec2(2.6,3.4)*iK.z; vK=iK.xyz; float s=sin(iAt.w),c=cos(iAt.w); vec3 w=vec3(iAt.x+vP.x*c+vP.y*s,iAt.y,iAt.z+vP.y*c-vP.x*s); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const WAKE_FRAG = /* glsl */ `varying vec2 vP; varying vec3 vK; uniform float uTime,uNight; ${NOISE}
  void main(){ vec2 p=vP/vK.z; float back=.12-p.y, n=vn(p*vec2(5.,2.6)+vec2(0.,uTime*2.6)), w=.045+back*.26, v=back>0.?1.-smoothstep(.030+.02*back,.055+.045*back,abs(abs(p.x)-w)+(n-.5)*.09):0.; v*=1.-smoothstep(.6,3.1,back+n*.7);
    float churn=back>0.?(1.-smoothstep(.02,.10,abs(p.x)+(n-.5)*.08))*(1.-smoothstep(.2,1.3,back)):0.; float R=length(p-vec2(0.,.5)), g=vK.y*1.9, ring=(1.-smoothstep(.05,.13,abs(R-g)+(n-.5)*.14))*(1.-smoothstep(.45,1.2,vK.y))+(1.-smoothstep(g*.5,g,R+n*.3))*(1.-smoothstep(.2,.8,vK.y))*.8;
    float a=clamp(max(v,churn)*vK.x+ring,0.,1.)*.88; if(a<.01)discard; gl_FragColor=vec4(mix(vec3(1.,.98,.93),vec3(.58,.62,.84),uNight),a); }`;
/** Water thrown up by a leap. */
export const DROP_VERT = /* glsl */ `attribute vec4 aSeed; uniform vec3 uAt; uniform float uAge,uSize; varying float vA; void main(){ float a=aSeed.x*6.283, t=uAge*(1.+.25*aSeed.w); vec2 o=vec2(sin(a),cos(a))*(.35+1.5*aSeed.y)*(.25+t); vec3 p=uAt+vec3(o.x,(1.6+3.6*aSeed.z)*t-4.9*t*t,o.y); vA=step(uAt.y-.02,p.y); vec4 v=viewMatrix*vec4(p,1.); gl_PointSize=vA*uSize*(.5+aSeed.w)*.55/max(.5,-v.z); gl_Position=projectionMatrix*v; }`;
export const DROP_FRAG = /* glsl */ `varying float vA; uniform float uNight; void main(){ if(vA<.5||length(gl_PointCoord-.5)>.5) discard; gl_FragColor=vec4(mix(vec3(.96,1.,1.),vec3(.55,.62,.86),uNight),.95); }`;

/** Car windows: smoked, with a band of sky across them. */
export const CARGLASS_VERT = /* glsl */ `attribute vec4 aMeta; uniform mat4 uBones[${BONE.COUNT}]; varying vec3 vW,vN; void main(){ mat4 B=uBones[int(aMeta.x+.5)]; vW=(B*vec4(position,1.)).xyz; vN=mat3(B)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const CARGLASS_FRAG = /* glsl */ `varying vec3 vW,vN; uniform vec3 uKeyCol; void main(){ vec3 r=reflect(normalize(vW-cameraPosition),normalize(vN)); float h=r.y+.12*sin(r.x*3.+r.z*2.), s=smoothstep(.34,.37,h)*(1.-smoothstep(.62,.65,h))+.55*smoothstep(.72,.74,h)*(1.-smoothstep(.79,.81,h)); gl_FragColor=vec4(mix(vec3(.07,.09,.14),vec3(.80,.92,.95)*mix(uKeyCol,vec3(1.),.3),s),.40+.30*s); }`;
/** The soft shadow under every car, and the light its headlamps throw ahead at night. */
export const CARSHADE_VERT = /* glsl */ `attribute vec4 iAt,iK; varying vec2 vP; flat varying vec4 vK; void main(){ vK=iK; vP=position.xz*vec2(iK.x,iK.y); float s=sin(iAt.w),c=cos(iAt.w); vec2 q=vP+vec2(0.,iK.z*iK.y); vec3 w=vec3(iAt.x+q.x*c+q.y*s,iAt.y+q.y*iK.w,iAt.z+q.y*c-q.x*s); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const CARSHADE_FRAG = /* glsl */ `varying vec2 vP; flat varying vec4 vK; uniform float uNight; void main(){
  if(vK.z<.5){ vec2 q=abs(vP)-(vK.xy-vec2(.62)); float d=length(max(q,0.))+min(max(q.x,q.y),0.), a=(1.-smoothstep(-.28,.56,d))*.52; if(a<.005)discard; gl_FragColor=vec4(.10,.06,.12,a); return; }
  float z=vP.y+vK.y, u=vP.x, w=.80+z*.26, a=0.; for(int i=0;i<2;i++){ float x=u+(i==0?.62:-.62); a+=(1.-smoothstep(.10,1.,abs(x)/w)); } a=min(a,1.)*smoothstep(0.,.8,z)*(1.-smoothstep(vK.y*.7,vK.y*2.,z))*uNight*.50; if(a<.005)discard; gl_FragColor=vec4(1.,.90,.64,a); }`;
/** A ghost: the car of an earlier lap, or somebody else's, as a pane of pale light. */
export const GHOST_VERT = /* glsl */ `attribute vec4 aMeta; uniform mat4 uBones[${BONE.COUNT}]; varying vec3 vW,vN; void main(){ mat4 B=uBones[int(aMeta.x+.5)]; vW=(B*vec4(position,1.)).xyz; vN=mat3(B)*normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const GHOST_FRAG = /* glsl */ `varying vec3 vW,vN; uniform vec3 uCol; uniform float uA; void main(){ vec3 v=normalize(cameraPosition-vW); float f=1.-abs(dot(normalize(vN),v)), a=(.10+.62*pow(f,1.6))*uA*smoothstep(3.,7.,distance(cameraPosition,vW)); if(a<.01)discard; gl_FragColor=vec4(mix(uCol,vec3(1.),f*.6),a); }`;
