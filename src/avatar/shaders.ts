import * as THREE from 'three';
/**
 * Cel + ink shaders for the avatar, ported from reference/character.html.
 * Differences from the original:
 *  - the figure lives in world space, so every world-space nudge is multiplied by uScale
 *  - many small materials are folded into one draw call through a per-vertex material index (MULTI)
 *  - pen lines are inflated with distance (uUnit) so they stay crisp from the dollhouse camera
 */
export const AVATAR_VERT = /* glsl */ `
  uniform float uTime,uWind,uThick,uUnit,uScale,uSeat; uniform mat4 uHead,uChest; uniform vec3 uHairA,uHairB,uHairP,uCloth,uProxyC,uProxyR; uniform float uSpin,uFlare,uBlow,uWaistLow; uniform vec3 uPants;
  varying vec3 vWN,vWP,vPN,vON; varying vec2 vUv; varying vec3 vLock; varying vec3 vOP;
  #ifdef MULTI
    attribute float aMat; flat varying float vMat; uniform vec4 uParA[MULTI];
  #endif
  #ifdef INKCOL
    attribute vec3 aCol; attribute float aPen; varying vec3 vCol;
  #endif
  #ifdef PAINT
    attribute vec4 aPaint; varying vec2 vPaint; uniform float uBrow;   // onskin lift, view set (0 = always), grow flag, brow flag
  #endif
  #ifdef HAIR
    attribute vec4 aLock; attribute float aGive;
  #endif
  #ifdef CLOTH
    attribute vec3 aFlex;
  #endif
  vec2 turn(vec2 v,float a){float s=sin(a),c=cos(a);return vec2(v.x*c+v.y*s,v.y*c-v.x*s);}
  #ifdef LIMB
    attribute vec4 aLimb; uniform vec3 uJ[16]; uniform vec4 uQ[16]; uniform float uHem[2]; uniform vec3 uLace[2];
    void hinge(inout vec3 p,inout vec3 n,int i,float w){ vec4 q=normalize(mix(vec4(0.,0.,0.,1.),uQ[i],w)); vec3 a=p-uJ[i]; p+=2.*cross(q.xyz,cross(q.xyz,a)+q.w*a); n+=2.*cross(q.xyz,cross(q.xyz,n)+q.w*n); }
  #endif
  #ifdef LACE
    attribute vec2 aFree; attribute vec3 aSide1,aSide2,aLong1,aLong2;
  #endif
  #ifdef CREASE
    attribute float aCrease; varying float vCrease;
  #endif
  #ifdef PANTS
    /* cloth that bunches up at a bent hip is tucked away inside the smooth seat */
    vec3 tuck(vec3 p,float k){ vec3 c=vec3(0.,-9.86,-.30),r=vec3(2.0,1.05,1.12),q=(p-c)/r; float l=length(q); return mix(p,c+q*min(1.,.86/max(l,.001))*r,k); }
  #endif
  void main(){
    vec3 p=position,n=normal; vUv=uv; vOP=position; vON=normal; vLock=vec3(0.); vPN=vec3(0.);
    #ifdef MULTI
      vMat=aMat;
    #endif
    #ifdef INKCOL
      vCol=aCol;
    #endif
    #ifdef PAINT
      vPaint=aPaint.yz; p.y+=aPaint.w*uBrow;
    #endif
    #ifdef CREASE
      vCrease=aCrease;
    #endif
    #ifdef HAIR
      vLock=aLock.xyz; float t2=aLock.y*aLock.y;
      vPN=normalize(mat3(modelMatrix)*((p-uProxyC)/(uProxyR*uProxyR)));
      float g=sin(uTime*1.7+p.x*1.1+aLock.z*5.)+.5*sin(uTime*3.1+aLock.z*11.);
      p+=t2*uWind*vec3(.028,.014,.018)*g;
      vec3 pick=max(vec3(0.),1.-abs(vec3(0.,.5,1.)-aLock.z)*2.); float t=aLock.y, give=aGive*(.8+.4*fract(aLock.z*7.3));
      p.xz*=1.+uSpin*t2*give; p.y+=uSpin*t2*.5;
      p.x+=t2*dot(pick,uHairB)*give*1.1*smoothstep(2.4,4.,p.y);
      p.xz=turn(p.xz, t*mix(dot(pick,uHairA),dot(pick,uHairB),t)*give);
      p.zy=turn(p.zy, -t2*dot(pick,uHairP)*give);
    #endif
    #ifdef PANTS
      float slack=smoothstep(-10.6,-18.4,p.y), low=smoothstep(-14.2,-19.,p.y); vec2 axis=vec2(aLimb.w<2.5?-1.62:1.62,-.28), out2=normalize(p.xz-axis+vec2(1e-4));
      p.xz=turn(p.xz,uPants.x*slack); p.xz+=out2*uPants.z*slack*(.55+.45*sin(p.y*1.9+atan(out2.x,out2.y)*2.)); p.z+=uHem[int(aLimb.w+.5)-2]*low;
    #endif
    #ifdef LACE
      vec3 drag=uLace[int(aLimb.w+.5)-2]; p+=drag.x*(aSide1+drag.x*aSide2)+drag.z*(aLong1+drag.z*aLong2); p.y+=drag.y*aFree.x;
    #endif
    vec3 rest=p;
    #ifdef LIMB
      int limb=int(aLimb.w+.5)*4; float curl=aLimb.z-1.;
      #ifdef LACE
        curl=smoothstep(.95,1.75,aFree.y+drag.z*aFree.x);
      #endif
      if(curl>0.)hinge(p,n,limb+3,curl);
      hinge(p,n,limb+2,min(aLimb.z,1.)); hinge(p,n,limb+1,aLimb.y); hinge(p,n,limb,aLimb.x);
    #endif
    #ifdef PANTS
      if(position.y>-13.2)p.y=max(p.y,-11.12-1.3*max(0.,-11.2-position.y)-7.*(1.-uSeat));   // sat on: pressed flat underneath
      #ifdef CREASE
        if(aCrease<-8.){ p=mix(vec3(0.,-9.8,-.2),position,uSeat); n=normal; } else
      #endif
      { float mid=max(1.-smoothstep(.45,1.0,abs(position.x)),smoothstep(-.1,-.7,position.z)), k=uSeat*smoothstep(-11.2-1.3*mid,-10.5-1.3*mid,position.y); p=tuck(p,k); rest=tuck(rest,k); p.y=mix(p.y,min(p.y,-9.75+1.5*smoothstep(.2,1.1,abs(p.x))),uSeat); }
    #endif
    #ifdef CLOTH
      float give=aFlex.x+aFlex.y+aFlex.z;
      #ifdef LIMB
        p.z-=uBlow*(aFlex.x+aFlex.y*.35)*(1.-aLimb.x)*smoothstep(.3,-1.,p.z);
      #endif
      p.xz+=normalize(p.xz+vec2(1e-4))*uFlare*give*(.8+.2*sin(atan(p.x,p.z)*3.+p.y*1.3));
      p.xz+=normalize(p.xz+vec2(1e-4))*abs(uCloth.z)*aFlex.z*1.1;
      p.xz=turn(p.xz, dot(aFlex,uCloth));
    #endif
    #ifdef LEG
      p=mix(p,(uChest*vec4(mix(p,rest,uSeat),1.)).xyz,smoothstep(uWaistLow,-9.2,position.y));
    #endif
    #ifdef NECK
      float k=smoothstep(-.85,.20,p.y); vec4 q=uHead*vec4(p,1.);
      p=mix(p,q.xyz,k); n=normalize(mix(n,mat3(uHead)*n,k)); p-=vec3(NECK);
    #endif
    vec4 w=modelMatrix*vec4(p,1.); vWN=normalize(mat3(modelMatrix)*n);
    #ifdef OUTLINE
      float inked=1.;
      #ifdef JAW
        inked=1.-.75*smoothstep(.10,.30,uv.y)*(1.-smoothstep(.50,.75,uv.y))-.75*smoothstep(.85,1.,uv.y);
      #endif
      #ifdef HAIR
        inked=mix(aLock.w>=1.?1.:aLock.w*smoothstep(.35,.8,aLock.y),1.,smoothstep(.42,.72,1.-abs(dot(vPN,normalize(cameraPosition-w.xyz)))));
      #endif
      float thick=uThick;
      #ifdef MULTI
        thick=uParA[int(aMat+.5)].z;
      #endif
      #ifdef INKCOL
        w.xyz+=vWN*aPen*clamp(uUnit*.36-.010,0.,.05)*uScale;        // far away a pen line keeps about a pixel of ink
      #else
        #ifdef JAW
          w.xyz+=vWN*uThick*inked*uScale;
        #else
          w.xyz+=vWN*max(thick,uUnit*.8)*(1.-.8*smoothstep(.72,1.,vLock.y))*inked*uScale;
        #endif
      #endif
      #ifdef FACE
        w.xyz-=normalize(cameraPosition-w.xyz)*.15*uScale*smoothstep(.72,.95,p.y)*(1.-smoothstep(1.95,2.2,p.y));
      #endif
      #ifdef ONSKIN
        w.xyz+=normalize(cameraPosition-w.xyz)*ONSKIN*uScale;
      #endif
      #ifdef PAINT
        w.xyz+=normalize(cameraPosition-w.xyz)*aPaint.x*uScale;
      #endif
    #endif
    vWP=w.xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
    #if defined(NECK) && !defined(DEPTH)
      vec4 far=projectionMatrix*viewMatrix*vec4(w.xyz+normalize(w.xyz-cameraPosition)*.24*uScale,1.);
      gl_Position.z=far.z/far.w*gl_Position.w;
    #endif
  }`;

/** A depth target the shadow lookup can sample. Size 0 gives a 1x1 stand-in, because the shader always needs a valid map bound. */
export function shadowTarget(size: number): THREE.WebGLRenderTarget {
  const n = size || 1, d = new THREE.DepthTexture(n, n, THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
}
export const SHADOW_GLSL = /* glsl */ `
  #ifdef NO_SHADOW
  float shadowRaw(vec3 wp){ return 0.; }   // a model on its own has no shadow map
  #else
  uniform highp sampler2DShadow uShadow; uniform mat4 uShMat; uniform vec3 uShCfg;   // texel size, bias, on/off
  float shadowRaw(vec3 wp){
    if(uShCfg.z<.5)return 0.;
    vec3 s=(uShMat*vec4(wp,1.)).xyz*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.)return 0.;
    float t=uShCfg.x, z=s.z-uShCfg.y;   // each tap is already filtered between four texels by the hardware
    float r=textureLod(uShadow,vec3(s.xy+vec2(-1.3,-.5)*t,z),0.)+textureLod(uShadow,vec3(s.xy+vec2(1.3,.5)*t,z),0.);
    if(r<.001)return 1.; if(r>1.999)return 0.;   // clearly in shadow or clearly lit; only edges need the other two
    r+=textureLod(uShadow,vec3(s.xy+vec2(.5,-1.3)*t,z),0.)+textureLod(uShadow,vec3(s.xy+vec2(-.5,1.3)*t,z),0.);
    return smoothstep(.22,.78,1.-r*.25);
  }
  #endif
`;

export const AVATAR_FRAG = /* glsl */ `
  uniform vec3 uBase,uLit,uShade,uSun,uKey,uInk,uC1,uC2,uC3,uKeyTint,uSunTint; uniform float uRim,uPx,uCast,uTime,uScale,uSea,uDusk; uniform vec2 uWet;   // uWet: how high up he got wet, and how wet he still is
  #ifdef MULTI
    flat varying float vMat; uniform vec3 uBaseA[MULTI],uLitA[MULTI],uShadeA[MULTI]; uniform vec4 uParA[MULTI],uFxA[MULTI];
  #endif
  #ifdef INKCOL
    varying vec3 vCol;
  #endif
  #ifdef PAINT
    varying vec2 vPaint; uniform float uSet[16]; uniform vec3 uSkinCol;
  #endif
  #ifdef CREASE
    varying float vCrease;
  #endif
  varying vec3 vWN,vWP,vPN,vON; varying vec2 vUv; varying vec3 vLock; varying vec3 vOP;
  ${SHADOW_GLSL}
  float aa(float e,float x){float w=fwidth(x)*.75+1e-5;return smoothstep(e-w,e+w,x);}
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float stripe(float x){float f=abs(fract(x)-.5)*2.;float w=fwidth(x)*2.;return smoothstep(.5-w,.5+w,f);}
  void main(){
    vec3 c;
    #ifdef OUTLINE
      c=uInk;
      #ifdef INKCOL
        c=vCol;
      #endif
      #ifdef PAINT
        int set=int(vPaint.x+.5); float vis=set>0?uSet[set]:1.;
        if(vis<.02)discard;
        if(vPaint.y>.5){ if(vUv.y>vis*1.1)discard; } else c=mix(uSkinCol,c,vis);
      #endif
      c*=uKeyTint;
    #else
      vec3 Base=uBase,Lit=uLit,Shade=uShade; float Rim=uRim,Cast=uCast,Fold=FOLD;
      #ifdef MULTI
        int m=int(vMat+.5); Base=uBaseA[m]; Lit=uLitA[m]; Shade=uShadeA[m]; Rim=uParA[m].x; Cast=uParA[m].y; Fold=uParA[m].w; vec4 fx=uFxA[m];
      #endif
      vec3 N=normalize(vWN); if(!gl_FrontFacing)N=-N;
      vec3 E=normalize(cameraPosition-vWP);
      #ifdef HAIR
        vec3 pn=normalize(vPN);
        float r=max(1.-dot(pn,E), dot(pn,uSun)*.55+.42);
        r+=(abs(vLock.x)-.55)*.40*(1.-.5*vLock.y)+(vLock.z-.5)*.20+dot(N,vec3(.25,.55,-.3))*.13+.13*smoothstep(.55,.95,pn.y)-.13*smoothstep(.15,-.35,pn.y);
        c=mix(Base*uKeyTint,Lit*uSunTint,aa(Rim,r));
        c=mix(c,Shade*uKeyTint,aa(.93,abs(vLock.x))*(1.-aa(Rim,r))*.6);
      #else
        c=Base;
        #ifdef MULTI
          vec2 q=vUv+vec2(vUv.y*.045,0.)+(vec2(vn(vUv*.9+4.),vn(vUv*.9+11.))-.5)*.20; q/=.56; float a=stripe(q.x),b=stripe(q.y);
          vec3 pc=mix(mix(Base,uC1,a),mix(uC2,uC3,a),b);
          pc*=.96+.08*vn(vUv*vec2(9.,60.))+.03*vn(vUv*vec2(60.,9.));
          c=mix(c,pc,fx.x);
          c=mix(c,Shade,.55*stripe(vUv.x*9.)*fx.y);
        #endif
        float ndl=dot(N,uKey), fold=(vn(vOP.xy*vec2(1.5,.7)+vOP.z)-.5)*Fold;
        float cs=Cast*shadowRaw(vWP+N*.06*uScale);
        #ifdef FACE
          cs*=1.-step(abs(vOP.x),.42)*step(abs(vOP.y-.45),.42)*step(0.,vOP.z);
          cs*=1.-step(vOP.y,1.83)*step(.75,vOP.y)*step(abs(vOP.x),1.)*step(0.,vOP.z);
        #endif
        float sh=max(1.-aa(-.12+fold,ndl), cs);
        #ifdef NECK
          sh=max(sh, aa(0.,vOP.y-(-.27-1.05*min(vOP.z,0.))));
        #endif
        #ifdef CREASE
          sh=max(sh, aa(0.,vCrease));
        #endif
        c=mix(c,c*Shade,sh);
        float fres=1.-max(dot(N,E),0.);
        float rim=fres*(.80+.32*dot(N,vec3(uSun.x*2.,.25,0.)))+fold*.35;
        #ifdef EAR
          rim=fres*(.92+.35*N.y)*smoothstep(.31,.37,vUv.y);
        #endif
        #ifdef FACE
          rim=fres*(.93+.10*N.x)*(1.-.5*smoothstep(.25,.75,vON.z))*smoothstep(-.30,.05,vOP.y)*smoothstep(-.70,-.35,N.y);
        #endif
        rim=max(rim,dot(N,uSun)*.8+.12);
        #ifdef MULTI
          rim-=.35*smoothstep(6.6,5.6,vOP.y)*step(0.,vOP.z+.5)*fx.z;
        #endif
        float l=aa(Rim,rim)*(1.-sh*.75); vec3 litTo=Lit;
        #ifdef MULTI
          litTo=mix(Lit,c*.45+Lit*.5,fx.x);
        #endif
        c=mix(c*uKeyTint,litTo*uSunTint,l);
      #endif
      #if defined(HAIR) || defined(FACE) || defined(EAR)
        float tall=vOP.y+.4;
      #elif defined(CLOTH) || defined(NECK)
        float tall=vOP.y-8.5;
      #else
        float tall=vOP.y;
      #endif
      float wet=uWet.y*(1.-smoothstep(-.18,.18,tall-uWet.x+(vn(vec2(vOP.x*1.7+vOP.z,uTime*.15))-.5)*.9));
      if(wet>.01){   // soaked cloth is darker and shines, and drops run down it
        #if defined(FACE) || defined(NECK) || defined(EAR)
          c*=mix(1.,.94,wet);
        #else
          c*=mix(vec3(1.),vec3(.56,.62,.70),wet);
        #endif
        float shine=dot(N,normalize(uKey+E)), run=vn(vec2((vOP.x+vOP.z)*4.6,vOP.y*.9+uTime*1.7));
        c+=wet*uKeyTint*(.15*smoothstep(.90,.93,shine+(run-.5)*.10)+.085*step(.84,run));
      }
    #endif
    if(vWP.y<uSea+.05){   // what is under water takes on its colour, with a line of foam where he breaks the surface
      float deep=uSea-vWP.y, far=distance(cameraPosition,vWP), v=max(.16,(cameraPosition.y-vWP.y)/far); vec3 w=mix(vec3(.27,.59,.70),vec3(.09,.13,.31),uDusk);
      if(deep>0.)c=mix(c,w,clamp(.22+deep*.62/v,0.,.93));
      c=mix(c,vec3(.98,.98,.94)*mix(1.,.6,uDusk),(1.-smoothstep(.006,.030,abs(deep+.012*sin(uTime*2.+vWP.x*9.))))*.8);
    }
    c*=1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.07;
    gl_FragColor=vec4(c,1.);
  }`;

export const EYE_VERT = /* glsl */ `
  attribute float aSide; uniform float uScale; varying vec2 e; varying float vf,vs,vSide;
  void main(){ e=uv; vSide=aSide; vec4 w=modelMatrix*vec4(position,1.); vec3 E=normalize(cameraPosition-w.xyz); vf=dot(normalize(mat3(modelMatrix)*normal),E); vs=normalize(transpose(mat3(modelMatrix))*E).x; w.xyz+=E*.04*uScale; gl_Position=projectionMatrix*viewMatrix*w; }`;

export const EYE_FRAG = /* glsl */ `
  varying vec2 e; varying float vf,vs,vSide; uniform float uBlink,uHappy,uWide,uPx; uniform vec2 uGaze; uniform vec3 cInk,cW,cWs,cI,cG,cT,uKeyTint;
  float aa(float d){ float w=fwidth(d)*.75+1e-5; return smoothstep(-w,w,d); }
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void over(inout vec4 o,vec3 c,float a){ o.rgb=mix(o.rgb,c,a); o.a=o.a+a*(1.-o.a); if(o.a>0.&&a>0.&&o.a==a)o.rgb=c; }
  void main(){
    float uSide=vSide;
    float x=e.x*uSide, y=e.y, v=min(abs(x)/.285,1.), vo=min(abs(x-.004)/.318,1.);
    float base=mix(.030,-.008,clamp(x/.57+.5,0.,1.)), h=.132+.008*uWide;
    float up=base+h*pow(1.-pow(v,2.4),.60), top=base+(h+.062)*pow(1.-pow(vo,2.4),.60), low=base-.212*pow(1.-pow(v,2.6),.60);
    float arc=1.-vo*vo, shut=mix(base-.115-.045*arc, base-.10+.17*arc, uHappy);
    float inEye=step(abs(x),.285);
    up=mix(up,shut,uBlink); top=mix(top,shut+.058*sqrt(max(arc,0.)),uBlink); low=mix(low,min(low,shut),uBlink);
    vec4 o=vec4(cInk,0.);
    float hole=aa(up+.004-y)*aa(y-low)*inEye*(1.-smoothstep(.75,.95,uBlink));
    vec3 w=mix(cW,cWs,.45*aa(y-(up-.022)));
    vec2 q=e-uGaze-vec2(-.105*vs,-.006), qi=abs(q)/vec2(.130,.172);
    w=mix(w,cI,aa(1.-pow(pow(qi.x,2.5)+pow(qi.y,2.5),.4)));
    w=mix(w,cG,aa(1.-length((q-vec2(.036,.012))/vec2(.038,.047))));
    o.rgb=w; o.a=hole;
    float floor_=abs(x)<.285?up:mix(base+(x<0.?.040:-.020),shut-.02,uBlink);
    float lash=aa(top-y)*aa(y-floor_)*aa(.318-abs(x-.004));
    over(o,cInk,lash);
    float lx=(x-(uGaze.x-.105*vs)*uSide*.6)/.092, ll=aa(.0095*(1.-.5*lx*lx)-abs(y-(base-.214+.006*lx)))*aa(1.-abs(lx))*(1.-smoothstep(.3,.8,uBlink));
    float fine=smoothstep(.18,.42,vf);
    over(o,cInk,ll*fine);
    float a1=max(0.,-(x+.05))/.23, a2=max(0.,x)/.25, cu=base+.258+.01*uWide-.13*pow(a1,2.2)-.035*a2*a2-.045*uBlink, sl=length(vec2(1.,1.25*pow(a1,1.2)));
    float sh=.42*fine*exp(-pow((x+.02)/.15,2.)-pow((y-cu-.030)/.026,2.))*step(cu,y);
    fine*=mix(1.,smoothstep(.50,.85,vf),uBlink); over(o,cT,sh);
    over(o,cInk,aa(.0085-abs(y-cu)/sl)*aa(x+.285)*aa(.215-x)*fine);
    o.a*=smoothstep(.06,.20,vf); if(o.a<.01)discard;
    o.rgb*=uKeyTint*(1.+(hash(floor(gl_FragCoord.xy/uPx)+.5)-.5)*.07); gl_FragColor=o;
  }`;

/** Under his feet: a soft contact shade for each shoe and, on High quality, his real silhouette cast on the floor. */
export const GROUND_VERT = /* glsl */ `varying vec3 vP,vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const GROUND_FRAG = /* glsl */ `
  varying vec3 vP,vW; uniform vec4 uFoot[2]; uniform vec4 uBody; uniform float uDark;
  ${SHADOW_GLSL}
  vec2 rot(vec2 v,float a){return vec2(v.x*cos(a)+v.y*sin(a),v.y*cos(a)-v.x*sin(a));}
  void main(){ vec2 q=vP.xz; float soft=0.;
    for(int i=0;i<2;i++){ vec4 F=uFoot[i]; vec2 f=rot(q-F.xy,-F.z)-vec2(0.,.55); float near=1./(1.+F.w*.9);
      soft=max(soft,near*(1.-smoothstep(.72*near,1.45,length(f/vec2(1.05,2.25))))); }
    float body=1.-smoothstep(.55,1.,length((q-uBody.xy)/uBody.z)), cel=uShCfg.z>.5?shadowRaw(vW):smoothstep(.34,.40,body)*.55;
    cel*=1.-smoothstep(30.,38.,length(q));
    float a=max(max(soft*.42,body*.16),cel*.34)*uDark; if(a<.004)discard;
    gl_FragColor=vec4(.10,.06,.10,a); }`;
