/* eslint-disable */
/**
 * The ocean: one continuous WebGL scene, from the beach to 100 m and back up to a sunset beach.
 * It knows nothing about React. The app gives it a canvas and a target position, and it
 * reports back what the interface needs (depth, caption, logo state) on every frame.
 */
import * as T from 'three';
import { LIB } from './shaders';
import { captionAt } from './journey';

async function loadModels(base, onProgress) {
  const res = await fetch(base + 'ocean/models.json');
  if (!res.ok) throw new Error('Ocean models failed to load');
  if (!res.body || !res.body.getReader) return res.json();
  const total = 11209409,
    rd = res.body.getReader(),
    parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onProgress(Math.min(1, got / total));
  }
  return JSON.parse(await new Blob(parts).text());
}

export async function createOcean({
  canvas,
  base,
  playIntro = true,
  manual = false,
  onProgress = () => {},
  onFrame = () => {},
  cancelled = () => false,
}) {
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches,
    small = innerWidth < 700;
  const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.outputColorSpace = T.LinearSRGBColorSpace;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(50, 1, 0.3, 900);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    rr = (a, b) => a + (b - a) * rnd();
  /* smooth path through keyframes [t, ...values], without overshoot */
  const slopePath = (K) => {
    const n = K.length,
      m = (j, c) => {
        if (j === 0 || j === n - 1) return 0;
        const p = (K[j][c] - K[j - 1][c]) / (K[j][0] - K[j - 1][0]),
          q = (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]);
        return p * q <= 0 ? 0 : (2 * p * q) / (p + q);
      };
    return (t) => {
      let k = 0;
      while (k < n - 2 && t > K[k + 1][0]) k++;
      const a = K[k],
        b = K[k + 1],
        h = b[0] - a[0],
        s = Math.min(1, Math.max(0, (t - a[0]) / h)),
        s2 = s * s,
        s3 = s2 * s,
        o = [];
      for (let c = 1; c < a.length; c++)
        o.push(
          (2 * s3 - 3 * s2 + 1) * a[c] + (s3 - 2 * s2 + s) * h * m(k, c) + (3 * s2 - 2 * s3) * b[c] + (s3 - s2) * h * m(k + 1, c),
        );
      return o;
    };
  };

  /* ---------- textures and meshes ---------- */
  const A = await loadModels(base, (p) => onProgress(p * 0.8));
  const img = (src) =>
    new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error('Texture failed: ' + src));
      i.src = src;
    });
  const names = Object.keys(A.tex),
    pics = {};
  let done = 0;
  await Promise.all(
    names.map(async (n) => {
      pics[n] = await img(base + 'ocean/tex/' + A.tex[n]);
      onProgress(0.8 + (0.2 * ++done) / names.length);
    }),
  );
  if (cancelled()) return null;
  const tx = {};
  for (const n of names)
    if (!n.startsWith('sky')) {
      const t = new T.Texture(pics[n]);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.flipY = n === 'palm';
      t.anisotropy = 8;
      t.needsUpdate = true;
      if (!/N$|^wn$|brain/.test(n)) t.colorSpace = T.SRGBColorSpace;
      tx[n] = t;
    }
  const sky = new T.CubeTexture(['px', 'nx', 'py', 'ny', 'pz', 'nz'].map((f) => pics['sky_' + f]));
  sky.colorSpace = T.SRGBColorSpace;
  sky.needsUpdate = true;
  const bytes = (s) => {
    const b = atob(s),
      u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u.buffer;
  };
  const geo = (n) => {
    const m = A.mesh[n],
      g = new T.BufferGeometry(),
      p = new Int16Array(bytes(m.p)),
      f = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++) f[i] = (p[i] / 32767) * m.s;
    g.setAttribute('position', new T.BufferAttribute(f, 3));
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bytes(m.n)), 3, true));
    if (m.u) {
      const u = new Uint16Array(bytes(m.u)),
        w = new Float32Array(u.length);
      for (let i = 0; i < u.length; i++) w[i] = m.ur[i % 2] + (u[i] / 65535) * m.ur[2 + (i % 2)];
      g.setAttribute('uv', new T.BufferAttribute(w, 2));
    }
    if (m.c) g.setAttribute('col', new T.BufferAttribute(new Uint8Array(bytes(m.c)), 3, true));
    if (m.b) g.setAttribute('bone', new T.BufferAttribute(new Uint8Array(bytes(m.b)), 4));
    g.setIndex(new T.BufferAttribute(new Uint32Array(bytes(m.i)), 1));
    return g;
  };

  /* ---------- shared water optics ---------- */
  const DV = { value: V(0, 0, 24) };
  const U = {
    uDv: DV,
    uHm: { value: null },
    uT: { value: 0 },
    uSUN: { value: V(0.3046, 0.3225, -0.8961) },
    uDusk: { value: 0 },
    uBlue: { value: 0 },
    uSky: { value: sky },
    uWn: { value: tx.wn },
    uSand: { value: tx.sand },
  };

  const S = (o) =>
    new T.ShaderMaterial({
      ...o,
      uniforms: { ...U, ...(o.uniforms || {}) },
      vertexShader: LIB + o.vertexShader,
      fragmentShader: LIB + o.fragmentShader,
    });

  /* solid things under water */
  const solid = (o = {}) =>
    S({
      side: o.side ?? T.FrontSide,
      transparent: false,
      uniforms: {
        map: { value: o.map || tx.sand },
        nmap: { value: o.nmap || tx.wn },
        uCol: { value: new T.Color(...(o.col || [1, 1, 1])) },
        uSpec: { value: o.spec ?? 0.15 },
        uGlow: { value: o.glow || 0 },
        uBeat: { value: o.beat || 0 },
        uLamp: { value: o.lamp || 0 },
        uSp: { value: o.sp || 1 },
        ...(o.u || {}),
      },
      defines: {
        [o.kind || 'PLAIN']: 1,
        ...(o.map ? { MAP: 1 } : {}),
        ...(o.nmap ? { NMAP: 1 } : {}),
        ...(o.vcol ? { VCOL: 1 } : {}),
        ...(o.cut ? { CUT: 1 } : {}),
      },
      vertexShader: `
uniform sampler2D uHm;
#ifdef DIVER
attribute vec4 bone;uniform mat4 uB[12];uniform float uFin;uniform float uFlex[2];uniform mat4 uG[3];uniform float uW[3];uniform float uSuit,uReg;varying vec3 vR;varying float vK;
float sord(vec3 q){return abs(q.x)>.205&&q.y<1.40&&q.y>.7?.70+.26*clamp((1.40-q.y)/.50,0.,1.):clamp(q.y/1.52,0.,1.)*.70+.30*smoothstep(1.50,1.62,q.y);}
#endif
uniform float uSp;attribute vec3 col;attribute float aP;varying vec3 vP,vN,vC;varying vec2 vU;uniform float uBeat;
void main(){vec3 p=position,n=normal;vU=uv;vC=vec3(1.);float ph=0.;
#ifdef USE_INSTANCING
 ph=aP;
#endif
#ifdef VCOL
 vC=col;
#endif
#ifdef FISH
 float k=smoothstep(.28,-.5,p.z);float w=uT*uBeat*(1.+.3*sin(ph*9.))+ph*20.;float a=sin(w+p.z*5.);p.x+=a*k*k*.13+sin(w+2.)*.008;n.x+=0.;n.z+=cos(w+p.z*5.)*k*.4*sign(n.x+.001);
#endif
#ifdef OLD
 float s=sign(p.x+1e-4),k=smoothstep(.1,1.6,p.z);float w=uT*2.1+(s>0.?3.1416:0.);float kk=smoothstep(.1,.5,p.z);p.y+=kk*(sin(w)*.17*k+sin(w-1.3)*.10*k*k);p.z-=kk*.07*k*abs(sin(w));n.z-=kk*cos(w)*.12;p.y+=.012*sin(uT*1.3);
#endif
#ifdef DIVER
 {float kd=bone.w;vR=p;vK=kd;int gi=kd>1.5&&kd<2.5?2:(kd>3.5&&kd<4.5?1:0);float so=sord(p);if(kd<.5&&uSuit>.001&&uSuit<.999){float e=(so-uSuit)/.022;p+=n*.026*exp(-e*e)*(1.+.35*sin(p.x*70.+p.y*50.));}if(kd<.5&&uSuit<.999)p-=n*(.013+.010*smoothstep(.56,.62,vR.y)*smoothstep(1.06,1.0,vR.y))*smoothstep(-.01,.01,so-uSuit)*step(vR.y,1.50)*step(.10,vR.y)*(abs(vR.x)>.29&&vR.y<.93?0.:1.);if(kd>4.5&&kd<5.5)p-=n*.03*smoothstep(-.03,.0,uSuit-vR.y*.4605);if(kd>5.5)p+=vec3(.05,-.27,-.045)*(bone.x>.5?bone.z/255.:1.-bone.z/255.)*(1.-uReg);vec3 ft=vec3(sign(p.x)*.12,.045,-.10);if(kd>.5&&kd<1.5){float l=max(-p.z-.15,0.);p.y+=uFlex[p.x>0.?1:0]*l*l*1.5;p=mix(ft,p,uFin);}else if(kd>1.5&&kd<2.5)p=mix(vec3(.352,.84,-.05),p,1.-uFin);
 float w=bone.z/255.;mat4 B=uB[int(bone.x+.5)]*w+uB[int(bone.y+.5)]*(1.-w);p=(B*vec4(p,1.)).xyz;n=mat3(B)*n;if(kd>1.5&&kd<4.5||kd>5.5)if(uW[gi]<.9995){p=(uG[gi]*vec4(mix(vR,vR+vec3(.05,-.27,-.045)*(bone.x>.5?bone.z/255.:1.-bone.z/255.)*(1.-uReg),step(5.5,kd)),1.)).xyz;n=mat3(uG[gi])*normal;}}
#endif
#ifdef MANTA
 {float a=abs(p.x)/uSp;float w=uT*uBeat+ph*20.-a*1.5;p.y+=sin(w)*a*a*.42*uSp;n.x-=cos(w)*a*.5*sign(p.x)*0.+sin(w)*a*.7*sign(p.x);p.y+=.03*sin(uT*uBeat+1.)*uSp*.3;}
#endif
#ifdef TURTLE
 {float fr=step(p.z,.12)*smoothstep(.27,.8,abs(p.x));float w=uT*1.25+ph*20.;p.y+=sin(w)*fr*.40;p.z+=cos(w)*fr*.13;n.x-=sin(w)*fr*.6*sign(p.x);float bk=step(.3,p.z)*smoothstep(.12,.35,abs(p.x));p.y+=sin(w*1.+2.)*bk*.05;}
#endif
#ifdef WHALE
 {float k=smoothstep(-3.,6.5,p.z);float w=uT*.62-p.z*.28;p.y+=sin(w)*k*k*1.05;p.y+=sin(uT*.5)*smoothstep(1.4,3.7,abs(p.x))*step(p.z,1.5)*.5;}
#endif
#ifdef ANEM
 {float k=p.y*p.y*3.;p.x+=sin(uT*1.1+position.x*7.+ph*9.)*.16*k;p.z+=cos(uT*.9+position.z*6.+ph*7.)*.16*k;}
#endif
#ifdef KELP
 {float k=p.y*p.y*.018;p.x+=(sin(uT*.42+p.y*.45+ph*20.)+.6)*k;p.z+=cos(uT*.33+p.y*.4+ph*13.)*k*.7;p.x+=sin(uT*1.1+p.y*2.1+position.z*6.)*.05*smoothstep(.0,.3,abs(position.x)+abs(position.z));}
#endif
#ifdef SWAY
 float k=clamp(p.y,0.,2.);p.x+=sin(uT*.9+position.y*1.2+ph*20.)*.07*k*k;p.z+=cos(uT*.7+ph*9.)*.04*k*k;
#endif
#ifdef USE_INSTANCING
 mat4 M=modelMatrix*instanceMatrix;
#else
 mat4 M=modelMatrix;
#endif
 vec4 q=M*vec4(p,1.);
#ifdef ROCK
 q.y+=texture2D(uHm,(q.xz-vec2(-45.,-75.))/vec2(90.,120.)).r-texture2D(uHm,(M[3].xz-vec2(-45.,-75.))/vec2(90.,120.)).r;
#endif
 vP=q.xyz;vN=mat3(M)*n;gl_Position=projectionMatrix*viewMatrix*q;}`,
      fragmentShader: `
varying vec3 vP,vN,vC;varying vec2 vU;uniform sampler2D map,nmap;uniform vec3 uCol;uniform float uSpec,uGlow,uLamp;
#ifdef DIVER
varying vec3 vR;varying float vK;uniform float uSuit;
float sord(vec3 q){return abs(q.x)>.205&&q.y<1.40&&q.y>.7?.70+.26*clamp((1.40-q.y)/.50,0.,1.):clamp(q.y/1.52,0.,1.)*.70+.30*smoothstep(1.50,1.62,q.y);}
#endif
void main(){vec3 N=normalize(vN),W=normalize(cameraPosition-vP);if(!gl_FrontFacing)N=-N;vec3 c=uCol*vC;float sk0=0.;
#ifdef DIVER
 if(vK<.5){vec3 q=vR;float hand=step(q.y,.918)*step(.29,abs(q.x));float face=step(q.z,-.060)*step(1.555,q.y)*step(q.y,1.737)*step(abs(q.x),.068);float bare=max(max(hand,face),smoothstep(-.004,.004,sord(q)-uSuit)*step(uSuit,.999));float hair=step(1.60,q.y)*step(vC.r,.026);
  vec3 skn=vec3(.235,.142,.098)*(1.+.12*texture2D(uWn,q.xy*3.+q.z).r-.06);skn=mix(skn,vec3(.33,.13,.10),smoothstep(.013,.006,abs(q.y-1.607))*step(abs(q.x),.024)*face);skn*=1.-.75*smoothstep(.010,.005,abs(q.y-1.703))*step(.014,abs(q.x))*step(abs(q.x),.052)*face;skn=mix(skn,vec3(.03),smoothstep(.009,.005,length((q.xy-vec2(sign(q.x)*.032,1.674))*vec2(.6,1.)))*face);
  if(hair<.5&&bare>0.){c=mix(c,skn,bare);sk0=bare;}}
 if(vK>4.5&&vK<5.5){if(vR.y*.4605<uSuit+.01)discard;c*=.8+.5*texture2D(uWn,vR.xy*4.).r;c=mix(c,vec3(.55,.57,.55),smoothstep(.006,.004,abs(vR.y-.62)));}
#endif
#ifdef MAP
 vec4 t=texture2D(map,vU);
 #ifdef CUT
  if(t.a<.5)discard;
 #endif
 c*=t.rgb;
#endif
#ifdef BRAIN
 c=uCol*(.55+.55*t.r)*(.75+.5*texture2D(uWn,vP.xz*.8).r);
#endif
#ifdef NMAP
 vec3 m=texture2D(nmap,vU).xyz*2.-1.;vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 t1=normalize(dx*uy.y-dy*ux.y+1e-6),b1=normalize(cross(N,t1));N=normalize(N*max(m.z,.3)+t1*m.x*.9+b1*m.y*.9);
#endif
#ifdef DIVER
 N=normalize(N+(texture2D(uWn,vP.xy*1.7+vP.z).xyz-.5)*.35);
#endif
#ifdef ANEM
 c=mix(c*.45,mix(c,vec3(.62,.30,.52),smoothstep(.85,1.,vU.y)),smoothstep(0.,.9,vU.y));
#endif
#ifdef KELP
 c*=.55+.9*texture2D(uWn,vec2(vU.x*.2,vU.y*.7)+vP.xz*.05).r;c+=uCol*vec3(1.1,1.,.5)*.35*pow(max(dot(W,-SUNW),0.),1.5);
#endif
#ifdef CORAL
 float g=texture2D(uWn,vP.xy*2.3+vP.zz*1.7).r;c*=.62+.7*g;N=normalize(N+(texture2D(uWn,vP.xz*3.1+vP.y*2.).xyz-.5)*.9);c+=uCol*.35*pow(clamp(vU.y,0.,1.),6.);
#endif
 if(vP.y>waveH(vP.xz)){float a=max(dot(N,SUN),0.),k=N.y*.5+.5;vec3 o=c*(vec3(2.5,2.2,1.75)*a+mix(vec3(.62,.54,.42),vec3(.62,.78,.98),k)*1.05);vec3 rf=reflect(-W,N);o+=skyc(vec3(rf.x,abs(rf.y),rf.z))*(uSpec*.12+uSpec*.9*pow(1.-max(dot(N,W),0.),4.))*step(-.2,rf.y);o+=vec3(1.,.93,.8)*uSpec*2.2*pow(max(dot(rf,SUN),0.),22.);gl_FragColor=vec4(duskT(o),1.);return;}
 float h=max(dot(N,SUNW),0.),sk=N.y*.5+.5;vec3 L=sunAt(vP.y);
 float ca=caus(vP)*smoothstep(-.1,.5,N.y);
 vec3 amb=mix(scat(vec3(0.,-.6,0.),vP.y)*.55,scat(vec3(0.,1.,0.),vP.y)*1.05,sk);
 vec3 o=c*(L*(h*.85+ca*2.1)+amb);
 vec3 H=normalize(W+SUNW);o+=L*uSpec*(pow(max(dot(N,H),0.),38.)*(1.+2.*ca)+pow(1.-max(dot(N,W),0.),4.)*.35*scat(reflect(-W,N),vP.y));
 float ld=length(cameraPosition-vP);o+=c*vec3(.9,.95,1.)*uLamp*max(dot(N,W),0.)/(1.+ld*ld*.05);
 o+=c*uGlow;gl_FragColor=vec4(fogw(o,vP),1.);}`,
    });

  /* ---------- sky / water backdrop ---------- */
  const NEARP = `uniform mat4 uIP;varying vec2 vS;`;
  const bg = new T.Mesh(
    new T.SphereGeometry(700, 32, 20),
    S({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {},
      vertexShader: `varying vec3 vP;void main(){vP=position;vec4 q=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*q;}`,
      fragmentShader: `varying vec3 vP;void main(){vec3 d=normalize(vP);vec3 f=normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]))*-1.;vec3 np=cameraPosition+d*(.3/max(dot(d,f),.2));
 gl_FragColor=vec4(np.y<waveH(np.xz)?scat(d,cameraPosition.y):skyc(d),1.);}`,
    }),
  );
  bg.renderOrder = -10;
  bg.frustumCulled = false;
  scene.add(bg);

  /* ---------- surface ---------- */
  {
    const rings = 200,
      seg = 170,
      p = [],
      ix = [];
    p.push(0, 0, 0);
    for (let i = 0; i < rings; i++) {
      const r = 0.12 * Math.pow(6500, i / (rings - 1));
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        p.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      }
    }
    for (let k = 0; k < seg; k++) ix.push(0, 1 + ((k + 1) % seg), 1 + k);
    for (let i = 0; i < rings - 1; i++)
      for (let k = 0; k < seg; k++) {
        const a = 1 + i * seg + k,
          b = 1 + i * seg + ((k + 1) % seg),
          c = a + seg,
          d = b + seg;
        ix.push(a, b, c, b, d, c);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    var surf = new T.Mesh(
      g,
      S({
        side: T.DoubleSide,
        vertexShader: `varying vec3 vP;void main(){vec4 q=modelMatrix*vec4(position,1.);q.y=waveH(q.xz);vP=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
        fragmentShader: `varying vec3 vP;uniform sampler2D uSand,uHm;
float isl(vec2 p){vec2 q=(p-vec2(17.,-96.))/vec2(46.,15.);float a=atan(q.y,q.x);return length(q)*(1.+.06*sin(a*3.+1.)+.035*sin(a*7.));}
void main(){vec3 v=vP-cameraPosition;float l=length(v);vec3 d=v/l;vec2 p=vP.xz;
 vec2 n=(texture2D(uWn,p*.021+uT*vec2(.006,.004)).xy-.5)*1.2+(texture2D(uWn,p*.083-uT*vec2(.010,.013)).xy-.5)*.9+(texture2D(uWn,p*.31+uT*vec2(.03,.022)).xy-.5)*.65/(1.+l*.06);
 float e=.08;vec2 gw=vec2(waveH(p+vec2(e,0.))-waveH(p-vec2(e,0.)),waveH(p+vec2(0.,e))-waveH(p-vec2(0.,e)))/(2.*e);
 vec3 N=normalize(vec3(-n.x*.30-gw.x,1.,-n.y*.30-gw.y));vec3 c;
 if(gl_FrontFacing){
  float ix=isl(p);float dep=mix(.25,3.4,smoothstep(1.,1.9,ix));float pt=texture2D(uWn,p*.0045+.3).r;dep+=smoothstep(.52,.62,pt)*1.6*smoothstep(1.3,1.9,ix)+smoothstep(50.,110.,-p.x*.5+length(p)*.5)*3.;
  float gd=texture2D(uHm,(p-vec2(-45.,-75.))/vec2(90.,120.)).r;float col=max(vP.y-gd,0.);float sh=smoothstep(-6.,2.,p.y);dep=mix(dep,min(col*1.05,3.6),sh);
  float ddv=length(p-uDv.xz),wet=smoothstep(.95,-.1,uDv.y)*smoothstep(-1.6,-.4,uDv.y);vec2 dn=(p-uDv.xz)/max(ddv,.05);float rg=sin(ddv*9.-uT*6.)*exp(-ddv*.75)*wet;N=normalize(N+vec3(dn.x,0.,dn.y)*rg*.38);
  vec3 r=refract(d,N,.75);vec3 b=vP+r*(dep/max(-r.y,.3));float ln=dep/max(-r.y,.3);
  vec3 s=texture2D(uSand,b.xz*.16).ggg*vec3(1.75,1.62,1.35);s=mix(s,vec3(.10,.13,.09),smoothstep(.53,.6,pt)*.75*smoothstep(1.4,2.,ix));
  s*=(.62+.55*sh*smoothstep(.8,.0,dep))+.95*caus(vec3(b.x,-dep,b.z))/(1.+l*.02);vec3 body=s*exp(-ln*vec3(.52,.075,.072))+vec3(.012,.30,.35)*(1.-exp(-ln*.22));body*=mix(vec3(1.),vec3(.42,.27,.33),uDusk);
  vec3 Nr=normalize(mix(N,vec3(0.,1.,0.),smoothstep(10.,240.,l)*.72));vec3 rf=reflect(d,Nr);rf.y=abs(rf.y);float F=.02+.98*pow(1.-max(dot(-d,Nr),0.),5.);F=min(F,.78);
  c=mix(body,skyc(rf)*.88,F);float sp=pow(max(dot(reflect(d,N),SUN),0.),420.);c+=mix(vec3(1.,.93,.8),vec3(1.,.5,.2),uDusk)*sp*7.;
  float fo=smoothstep(.55,.8,texture2D(uWn,p*.12+uT*.01).r+.25*sin(ix*38.+uT*.9));c=mix(c,mix(vec3(.93,.97,.97),vec3(.6,.35,.3),uDusk),fo*smoothstep(1.13,1.045,ix)*.85);
  float nz=texture2D(uWn,p*.17+uT*vec2(.004,.012)).r*.55+texture2D(uWn,p*.53-uT*vec2(.01,.006)).g*.45,ce=texture2D(uWn,p*.9+uT*.01).r;
  float cr=pow(max(sin(p.y*.72-uT*.95+.5*sin(p.x*.13)+.25*sin(p.x*.41)),0.),7.)*exp(-pow(p.y-12.,2.)*.045);
  float edge=smoothstep(.16,.0,col)*step(4.,p.y),lace=smoothstep(.75,.05,col)*smoothstep(.50,.60,nz)*step(4.,p.y);float fm=max(max(edge*smoothstep(.30,.52,nz+.12),lace*.8),smoothstep(.45,.95,cr+nz*.5-.12)*smoothstep(1.7,.2,col));
  fm=max(fm,wet*exp(-ddv*1.7)*smoothstep(.44,.6,nz+.22*exp(-ddv*2.)+.06*sin(ddv*9.-uT*6.)));fm=clamp(fm,0.,1.)*(.72+.5*ce);c=mix(c,mix(vec3(.95,.97,.96),vec3(.72,.42,.36),uDusk),min(fm,1.)*.92);
  c=mix(c,skyc(vec3(d.x,.015,d.z))*mix(vec3(.8,.95,1.),vec3(.8,.7,.7),uDusk),smoothstep(90.,650.,l)*.55);
 }else{
  vec3 M=-N;vec3 r=refract(d,M,1.333);float co=max(dot(-d,M),0.);
  vec3 tir=scat(vec3(d.x,-abs(d.y)*.6,d.z),cameraPosition.y)*1.15+vec3(.02,.09,.09)*(n.x+.4);
  if(dot(r,r)<.01)c=tir;else{float F=.02+.98*pow(1.-dot(r,-M)*1.,5.);c=mix(skyc(r)*1.25+vec3(1.,.95,.82)*pow(max(dot(r,SUN),0.),14.)*1.4,tir,clamp(F,0.,1.));}
  c=fogw(c,vP);
 }
 gl_FragColor=vec4(min(c,vec3(9.)),1.);}`,
      }),
    );
    surf.frustumCulled = false;
    scene.add(surf);
  }

  /* ---------- palm island ---------- */
  {
    const g = new T.PlaneGeometry(130, 46, 150, 60);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position,
      H = (x, z) => {
        const qx = x / 46,
          qz = z / 15,
          a = Math.atan2(qz, qx),
          q = Math.hypot(qx, qz) * (1 + 0.06 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7));
        return q > 1.05 ? -0.8 : 1.5 * Math.pow(Math.max(0, 1.05 - q), 0.75) - 0.06;
      };
    for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const lit = `uniform sampler2D uSand;`;
    const m = new T.Mesh(
      g,
      S({
        uniforms: {},
        vertexShader: `varying vec3 vP,vN;void main(){vec4 q=modelMatrix*vec4(position,1.);vP=q.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*q;}`,
        fragmentShader:
          lit +
          `varying vec3 vP,vN;void main(){if(vP.y<-.03)discard;vec3 c=texture2D(uSand,vP.xz*.11).ggg*vec3(2.1,1.92,1.62)*(.8+.4*texture2D(uWn,vP.xz*.03).r);c=mix(c*.62,c,smoothstep(.02,.28,vP.y));
 float sh=smoothstep(.42,.62,texture2D(uWn,vP.xz*vec2(.035,.06)).g)*smoothstep(.75,1.15,vP.y);c*=mix(1.,.4,sh);c*=.75+.35*max(dot(normalize(vN),SUN),0.);gl_FragColor=vec4(mix(mix(c,vec3(.72,.85,.92),.10),c*vec3(.22,.12,.13),uDusk),1.);}`,
      }),
    );
    m.position.set(17, 0, -96);
    scene.add(m);
    var isleA = m;
    const n = 78,
      pg = new T.PlaneGeometry(1, 1, 6, 14);
    pg.translate(0, 0.5, 0);
    const im = new T.InstancedMesh(
      pg,
      S({
        side: T.DoubleSide,
        uniforms: { map: { value: tx.palm } },
        vertexShader: `attribute float aP;varying vec2 vU;varying float vL;void main(){vU=vec2(fract(aP*7.)>.5?1.-uv.x:uv.x,uv.y);vec3 p=position;float b=p.y*p.y;p.x+=(fract(aP*13.)-.5)*.75*b+b*.018*sin(uT*1.1+aP*30.);p.x+=smoothstep(.55,1.,p.y)*.012*sin(uT*2.6+aP*50.+uv.x*7.);vL=aP;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.);}`,
        fragmentShader: `uniform sampler2D map;varying vec2 vU;varying float vL;void main(){vec4 t=texture2D(map,vU);if(t.a<.42)discard;vec3 c=t.rgb*mix(vec3(2.0,2.5,1.6),vec3(4.2,4.4,2.6),fract(vL*3.))*(.55+.75*vU.y);gl_FragColor=vec4(mix(mix(c,vec3(.66,.82,.9),.09),c*vec3(.16,.09,.10),uDusk),1.);}`,
      }),
      n,
    );
    const ph = new Float32Array(n),
      o = new T.Object3D();
    const L = [];
    for (let i = 0; i < n; i++) {
      const a = rr(0, 6.28),
        q = Math.sqrt(rnd()) * 0.76,
        x = Math.cos(a) * 46 * q,
        z = Math.sin(a) * 15 * q;
      L.push([x, z, i < 30 ? 0 : 1]);
    }
    L.sort((a, b) => a[1] - b[1]);
    L.forEach(([x, z, k], i) => {
      const h = k ? rr(6.5, 15) : rr(2.6, 5);
      o.position.set(17 + x, H(x, z) - (k ? 0.15 : h * 0.52), -96 + z);
      o.scale.set(h * (k ? 0.48 : 1.35), h, 1);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      ph[i] = rnd();
    });
    pg.setAttribute('aP', new T.InstancedBufferAttribute(ph, 1));
    im.frustumCulled = false;
    scene.add(im);
    var isleB = im;
    var palmG = pg,
      palmM = im.material;
  }

  /* ---------- sea floor ---------- */
  const ns = (x, z) =>
    Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27) + 0.5 * Math.sin(x * 0.73 + z * 0.51) + 0.25 * Math.sin(x * 1.7 - z * 1.3);
  const sst = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
  const edge = (x) => -61 + 3 * Math.sin(x * 0.16) + 1.2 * Math.sin(x * 0.5);
  const floorY = (x, z) => {
    const e = edge(x) - z;
    const bc = sst(-5, 16, z),
      z1 = z + 0.5 * Math.sin(x * 0.16 + 1) + 0.25 * Math.sin(x * 0.37);
    return (
      -3.7 * (1 - sst(-5, 16, z1)) +
      0.11 * Math.max(0, z1 - 12) -
      5.6 * (z > -16 ? 0 : sst(-16, -50, z)) +
      ns(x, z) * (0.3 - 0.24 * bc) +
      sst(5, 14, Math.abs(x)) * 0.9 * (1 + 0.4 * ns(x * 0.6, z * 0.6)) * (1 - sst(-8, 4, z)) +
      0.5 * sst(7, 16, Math.abs(x)) * sst(16, 26, z) -
      (e > -2 ? (Math.sqrt((e + 2) * (e + 2) + 16) - 4) * 4.2 : 0) -
      sst(0, 7, e) * (1.2 * ns(x * 1.3, z * 1.3))
    );
  };
  {
    const g = new T.PlaneGeometry(110, 152, 220, 340);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -20);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, floorY(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const SH = { value: Array.from({ length: 24 }, () => new T.Vector4(0, -99, 0, 0.1)) };
    var shad = SH;
    var floorM = S({
      uniforms: { rk: { value: tx.rocks2 }, sn: { value: tx.sandN }, uC: SH, uSt: { value: 0 } },
      vertexShader: `varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vP,vN;uniform sampler2D uSand,sn,rk;uniform vec4 uC[24];
float capS(vec3 p,vec4 a,vec4 b){vec3 u=SUN,v=b.xyz-a.xyz,w=p-a.xyz;float B=dot(u,v),C=max(dot(v,v),1e-5),D=dot(u,w),E=dot(v,w),k=C-B*B;float t=clamp((E-B*D)/max(k,1e-5),0.,1.);float s=max(t*B-D,0.);t=clamp((s*B+E)/C,0.,1.);float d=length(w+u*s-v*t)-a.w;return smoothstep(-.02,.035+.05*s,d);}
void main(){vec3 N=normalize(vN);
 if(vP.y>waveH(vP.xz)-.02){vec2 p=vP.xz;float l=length(vP-cameraPosition);vec3 tn=texture2D(sn,p*.33).xyz*2.-1.,t2=texture2D(uWn,p*1.7).xyz-.5;float du=texture2D(uWn,p*.045).r;
  float g=texture2D(uSand,p*.33).g*.55+texture2D(uSand,p*1.37+.3).g*.45;vec3 c=vec3(1.95,1.70,1.30)*g*(.86+.28*du);float gr=fract(sin(dot(floor(p*260.),vec2(12.9,78.2)))*43758.5);c*=1.+(gr-.5)*.34*smoothstep(9.,1.,l);
  vec3 n=normalize(N+vec3(tn.x*.55+t2.x*.35,0.,-tn.y*.55+t2.y*.35)*smoothstep(30.,3.,l)*.8+vec3(texture2D(uWn,p*.11).x-.5,0.,texture2D(uWn,p*.11).y-.5)*.5);
  float sf=0.;for(int side=0;side<2;side++){float o=side==0?0.:.34,sx=side==0?.115:-.115;float k=floor((24.05-o-p.y)/.68+.5);float zc=24.05-o-k*.68;if(k>=0.&&zc>uDv.z-.12&&zc>12.6){vec2 q=(p-vec2(sx+.012*sin(k*7.),zc))/vec2(.058+.012*smoothstep(.0,-.12,p.y-zc),.150);float e=length(q);sf+=smoothstep(1.,.72,e);n=normalize(n+vec3(q.x,0.,q.y)*smoothstep(1.35,1.,e)*smoothstep(.55,.95,e)*-.75);}}
  float we=smoothstep(.34,.03,vP.y+.12*(du-.5));c=mix(c,c*vec3(.50,.46,.42),we);c*=1.-.30*sf;
  float shd=1.;if(length(p-uDv.xz)<9.)for(int i=0;i<24;i+=2)shd=min(shd,capS(vP,uC[i],uC[i+1]));
  float pv=smoothstep(.40,.62,texture2D(uWn,p*vec2(.055,.035)+uT*.0015).g)*smoothstep(4.5,8.5,abs(p.x));shd*=1.-.55*pv;
  vec3 W=normalize(cameraPosition-vP);vec3 o=c*(vec3(2.15,1.9,1.5)*max(dot(n,SUN)*1.35+.16,0.)*shd+vec3(.36,.47,.62));
  vec3 rf=reflect(-W,normalize(mix(n,vec3(0.,1.,0.),.8)));o=mix(o,skyc(vec3(rf.x,abs(rf.y),rf.z)),we*(.05+.6*pow(1.-max(dot(vec3(0.,1.,0.),W),0.),4.)));gl_FragColor=vec4(mix(o,o*vec3(.50,.30,.27),uDusk),1.);return;}
float st=smoothstep(.86,.62,N.y+.12*(texture2D(uWn,vP.xz*.2).r-.5));
 vec3 tn=texture2D(sn,vP.xz*.22).xyz*2.-1.;float rp=sin(vP.z*7.+2.2*sin(vP.x*.9)+5.*texture2D(uWn,vP.xz*.03).r);N=normalize(N+vec3(tn.x*.5,0.,-tn.y*.5+rp*.10*(1.-st)));
 float g=texture2D(uSand,vP.xz*.22).g;vec3 c=vec3(1.62,1.48,1.2)*g*(.9+.1*rp);float pa=texture2D(uWn,vP.xz*.021).r;c=mix(c,c*vec3(.42,.5,.38),smoothstep(.5,.66,pa)*.7);
 vec2 q=abs(N.x)>abs(N.z)?vP.zy:vP.xy;float rg=dot(texture2D(uWn,q*.11).rgb,vec3(.33))*texture2D(uWn,q*.37).g*2.;c=mix(c,vec3(.23,.21,.17)*(.25+1.6*rg),st);N=normalize(N+(texture2D(uWn,q*.3).xyz-.5)*st*1.3);
 vec3 L=sunAt(vP.y);vec3 o=c*(L*(max(dot(N,SUNW),0.)*.62+caus(vP)*2.9*(1.-st*.6))+scat(vec3(0.,1.,0.),vP.y)*.62*(N.y*.4+.6));gl_FragColor=vec4(fogw(o,vP),1.);}`,
    });
    scene.add(new T.Mesh(g, floorM));
  }

  const hm = (() => {
    const n = 384,
      d = new Float32Array(n * n * 4);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) d[(j * n + i) * 4] = floorY(-45 + (90 * (i + 0.5)) / n, -75 + (120 * (j + 0.5)) / n);
    const h = new Uint16Array(d.length);
    for (let i = 0; i < d.length; i++) h[i] = T.DataUtils.toHalfFloat(d[i]);
    const t = new T.DataTexture(h, n, n, T.RGBAFormat, T.HalfFloatType);
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  })();
  U.uHm.value = hm;
  /* ---------- reef ---------- */
  const place = (g, m, l) => {
    const im = new T.InstancedMesh(g, m, l.length),
      o = new T.Object3D(),
      ph = new Float32Array(l.length);
    l.forEach((q, i) => {
      o.position.set(q[0], q[1], q[2]);
      o.rotation.set(q[5] || 0, q[3], q[6] || 0);
      o.scale.setScalar(q[4]);
      if (q[7]) o.scale.y *= q[7];
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      ph[i] = rnd();
    });
    g.setAttribute('aP', new T.InstancedBufferAttribute(ph, 1));
    im.frustumCulled = false;
    scene.add(im);
    return im;
  };
  {
    const at = (x, z, r, s, d = 0) => [x, floorY(x, z) + d, z, r, s];
    place(geo('rocks'), solid({ kind: 'ROCK', map: tx.rocks, nmap: tx.rocksN, spec: 0.12, col: [1.5, 1.4, 1.25] }), [
      at(-7, -30, 0.4, 0.95, -0.45),
      at(6.5, -43, 2.2, 0.9, -0.45),
      at(-5, -40, 1.2, 1.05, -0.5),
      at(-6, -52, 3.8, 1.1, -0.5),
      at(9, -26, 5, 0.7, -0.3),
      at(3, -57, 1.1, 0.8, -0.4),
      at(-13, -41, 1.9, 1.4, -0.6),
      at(14, -51, 0.2, 1.3, -0.6),
    ]);
    const spots = (n, x0, x1, z0, z1, avoid, s0, s1, dy = 0) => {
      const l = [];
      while (l.length < n) {
        const x = rr(x0, x1),
          z = rr(z0, z1);
        if (Math.abs(x) < avoid) continue;
        if (Math.sin(x * 0.55 + z * 0.35) + 0.8 * Math.sin(z * 0.6 - x * 0.2) + rr(-0.5, 0.5) < 0.15) continue;
        l.push([x, floorY(x, z) + dy, z, rr(0, 6.28), rr(s0, s1), rr(-0.12, 0.12), rr(-0.12, 0.12)]);
      }
      return l;
    };
    /* branching coral grown from tapering tubes */
    const tubes = (maxd, spread, len, rad, flat) => {
      const P = [],
        N = [],
        U = [],
        I = [];
      const grow = (p, d, l, r, k) => {
        const q = p.clone().addScaledVector(d, l),
          a = V(0, 1, 0).cross(d);
        if (a.lengthSq() < 1e-4) a.set(1, 0, 0);
        a.normalize();
        const b = d.clone().cross(a),
          s = P.length / 3,
          n = 7;
        const r2 = k ? r * 0.8 : r * 0.42;
        for (let e = 0; e < 3; e++)
          for (let i = 0; i < n; i++) {
            const t = (i / n) * 6.283,
              c = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)),
              f = [0, 0.6, 1][e],
              w = (r + (r2 - r) * f) * (1 + 0.12 * Math.sin(i * 5 + e * 3 + l * 90)),
              x = p.clone().lerp(q, f).addScaledVector(c, w);
            P.push(x.x, x.y, x.z);
            N.push(c.x, c.y, c.z);
            U.push(i / n, k ? 0 : f);
          }
        for (let e = 0; e < 2; e++)
          for (let i = 0; i < n; i++) {
            const A1 = s + e * n + i,
              B1 = s + e * n + ((i + 1) % n);
            I.push(A1, B1, A1 + n, B1, B1 + n, A1 + n);
          }
        if (!k) {
          const t = P.length / 3;
          const x = q.clone().addScaledVector(d, r2 * 0.7);
          P.push(x.x, x.y, x.z);
          N.push(d.x, d.y, d.z);
          U.push(0, 1);
          for (let i = 0; i < n; i++) I.push(s + 2 * n + i, s + 2 * n + ((i + 1) % n), t);
          return;
        }
        const m = rnd() < 0.55 ? 2 : 3;
        for (let i = 0; i < m; i++)
          grow(
            q,
            d
              .clone()
              .add(V(rr(-1, 1), rr(-0.25, 0.75), rr(-1, 1) * (flat || 1)).multiplyScalar(spread))
              .normalize(),
            l * rr(0.72, 0.98),
            r2,
            k - 1,
          );
      };
      for (let i = 0; i < (flat ? 1 : 6); i++)
        grow(
          V(rr(-0.08, 0.08), -0.05, rr(-0.08, 0.08)),
          V(rr(-0.8, 0.8), 1, rr(-0.8, 0.8) * (flat || 1)).normalize(),
          len * rr(0.8, 1.1),
          rad,
          maxd,
        );
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
      g.setIndex(I);
      return g;
    };
    const C = (col) => solid({ kind: 'CORAL', col, spec: 0.06 });
    place(tubes(4, 0.55, 0.17, 0.034), C([0.5, 0.36, 0.2]), spots(26, -14, 14, -54, -24, 1.6, 0.8, 1.9));
    place(tubes(4, 0.7, 0.13, 0.03), C([0.46, 0.33, 0.36]), spots(20, -13, 13, -58, -28, 1.8, 0.8, 1.7));
    place(tubes(3, 0.35, 0.2, 0.05), C([0.52, 0.47, 0.3]), spots(18, -13, 13, -50, -20, 1.8, 0.7, 1.4));
    /* sea fans */
    place(
      tubes(small ? 6 : 7, 0.62, 0.17, 0.021, 0.07),
      solid({ kind: 'SWAY', col: [0.52, 0.12, 0.16], spec: 0.03 }),
      spots(15, -10, 10, -62, -36, 2.2, 0.9, 1.8),
    );
    place(
      tubes(small ? 6 : 7, 0.5, 0.18, 0.02, 0.07),
      solid({ kind: 'SWAY', col: [0.55, 0.3, 0.09], spec: 0.03 }),
      spots(11, -10, 10, -63, -40, 2.2, 0.9, 1.8),
    );
    /* brain coral */
    {
      const g = new T.SphereGeometry(0.5, 72, 44);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          k = 1 + 0.07 * Math.sin(x * 7 + z * 5) + 0.05 * Math.sin(z * 11 - y * 6);
        p.setXYZ(i, x * k, y * k * 0.78, z * k);
      }
      g.computeVertexNormals();
      const u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 7, u.getY(i) * 3.5);
      place(
        g,
        solid({ kind: 'BRAIN', map: tx.brain, col: [0.5, 0.46, 0.27], spec: 0.05, glow: 0.02 }),
        spots(13, -11, 11, -54, -22, 2, 0.7, 2, 0.1),
      );
    }
    /* sea grass */
    {
      const g = new T.BufferGeometry(),
        P = [],
        N = [],
        U = [],
        I = [];
      for (let b = 0; b < 16; b++) {
        const x = rr(-0.35, 0.35),
          z = rr(-0.35, 0.35),
          h = rr(0.35, 0.85),
          a = rr(0, 3.14),
          lx = rr(-0.25, 0.25),
          lz = rr(-0.2, 0.2);
        for (let i = 0; i < 6; i++) {
          const t = i / 5,
            w = 0.013 * (1 - t * t * 0.8),
            s = P.length / 3;
          for (const e of [-1, 1]) {
            P.push(x + Math.cos(a) * w * e + lx * t * t, h * t, z + Math.sin(a) * w * e + lz * t * t);
            N.push(-Math.sin(a), 0.6, Math.cos(a));
            U.push(0, t);
          }
          if (i < 5) I.push(s, s + 1, s + 2, s + 1, s + 3, s + 2);
        }
      }
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
      g.setIndex(I);
      place(
        g,
        solid({ kind: 'SWAY', side: T.DoubleSide, col: [0.17, 0.3, 0.09], spec: 0.05 }),
        spots(small ? 260 : 620, -13, 13, -27, -3, 0.9, 0.6, 1.25),
      );
    }
  }

  /* ---------- home beach: palms, shrubs, shells ---------- */
  {
    const L = [
        [-8.4, 20.2, 9.5],
        [-10.2, 17.6, 11],
        [-12.6, 19, 12],
        [-14.5, 16.6, 10],
        [-17, 18.5, 12],
        [10.8, 17.2, 10],
        [13.4, 18.8, 11.5],
        [15.4, 16.4, 9.5],
        [-20, 17, 11],
        [19, 18, 11.5],
        [-7.6, 19.4, 2.1, 1],
        [-9.6, 18.4, 2.6, 1],
        [-12.2, 17.2, 2.7, 1],
        [10.0, 17.6, 2.2, 1],
        [12.6, 17.2, 2.7, 1],
        [-15.6, 17.4, 2.6, 1],
        [16.4, 17.4, 2.6, 1],
        [-6.3, 21.4, 1.5, 1],
      ],
      g = palmG.clone(),
      im = new T.InstancedMesh(g, palmM, L.length),
      o = new T.Object3D(),
      ph = new Float32Array(L.length);
    L.sort((a, b) => a[1] - b[1]).forEach(([x, z, h, k], i) => {
      o.position.set(x, floorY(x, z) - (k ? h * 0.55 : 0.12), z);
      o.scale.set(h * (k ? 1.3 : 0.48), h, 1);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      ph[i] = rnd();
    });
    g.setAttribute('aP', new T.InstancedBufferAttribute(ph, 1));
    im.frustumCulled = false;
    scene.add(im);
    var homeP = im;
    {
      const keep = seed;
      const g = new T.SphereGeometry(1, 40, 26),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          k = 1 + 0.16 * Math.sin(x * 3.1 + z * 2.3) + 0.1 * Math.sin(y * 5.3 - x * 4.1) + 0.045 * Math.sin(z * 11 + y * 9);
        p.setXYZ(i, x * k, y * k * 0.62, z * k * 0.85);
      }
      g.computeVertexNormals();
      const at = [
        [-5.6, 17.4, 0.42],
        [-6.3, 17.9, 0.62],
        [-5.1, 17.9, 0.2],
        [7.4, 16.6, 0.55],
        [8.2, 17.1, 0.36],
        [6.8, 16.2, 0.17],
        [-7.4, 16.6, 0.34],
        [9.3, 16.2, 0.7],
      ];
      place(
        g,
        solid({ map: tx.rocks2, col: [1.25, 1.15, 1.0], spec: 0.12 }),
        at.map(([x, z, k]) => [x, floorY(x, z) + k * 0.12, z, rr(0, 6), k]),
      );
      seed = keep;
    }
    const sg = new T.SphereGeometry(1, 14, 10, 0, 6.283, 0, 1.7);
    sg.scale(1, 0.55, 0.8);
    const l = [];
    for (let i = 0; i < 70; i++) {
      const x = rr(-6, 6),
        z = rr(14, 29);
      if (Math.abs(x) < 0.5) continue;
      l.push([x, floorY(x, z) - 0.004, z, rr(0, 6), rr(0.01, 0.034), rr(-0.3, 0.3), rr(-0.3, 0.3)]);
    }
    place(sg, solid({ col: [0.72, 0.64, 0.55], spec: 0.2 }), l);
  }

  let JT = 0;
  /* ---------- turtle, rays, whale, reef dwellers ---------- */
  const big3 = [];
  const animal = (n, o, s, path) => {
    const m = new T.Mesh(geo(n), solid({ vcol: true, side: T.DoubleSide, ...o }));
    m.scale.setScalar(s);
    m.frustumCulled = false;
    scene.add(m);
    big3.push({ m, path });
    return m;
  };
  const orb =
    (cx, cy, cz, rx, rz, sp, ph, vy = 0.4, bk = 0.25) =>
    (t) => {
      const a = t * sp + ph;
      return [cx + Math.cos(a) * rx, cy + Math.sin(a * 1.7) * vy, cz + Math.sin(a) * rz, -Math.sign(sp) * bk];
    };
  animal('turtle', { kind: 'TURTLE', spec: 0.22, lamp: 0.18 }, 0.95, orb(-2.6, -2.35, -23, 4.6, 6.5, 0.075, 2.2, 0.35, 0.3));
  animal('turtle', { kind: 'TURTLE', spec: 0.22, lamp: 0.18 }, 0.8, orb(-5.2, -6.0, -53, 2.6, 5, -0.07, 0.6, 0.4, 0.3));
  animal(
    'manta',
    { kind: 'MANTA', beat: 1.15, sp: 2.1, spec: 0.18, lamp: 0.16 },
    1.05,
    orb(1, -15.5, -80, 6, 4.5, 0.085, 1.0, 0.8, 0.5),
  );
  animal('manta', { kind: 'MANTA', beat: 1.0, sp: 2.1, spec: 0.18 }, 0.85, orb(1, -34, -89, 6, 3.5, -0.08, 2.4, 1, 0.5));
  animal('stingray', { kind: 'MANTA', beat: 3.1, sp: 0.66, spec: 0.15, lamp: 0.15 }, 1.15, (t) => {
    const a = t * 0.09 + 1;
    const x = -1.9 + Math.cos(a) * 2.3,
      z = -33 + Math.sin(a) * 5;
    return [x, floorY(x, z) + 0.55 + 0.12 * Math.sin(t * 0.6), z, 0];
  });
  animal('stingray', { kind: 'MANTA', beat: 2.7, sp: 0.66, spec: 0.15, lamp: 0.15 }, 0.95, (t) => {
    const a = -t * 0.08 + 4;
    const x = -1 + Math.cos(a) * 2.6,
      z = -13 + Math.sin(a) * 4;
    return [x, floorY(x, z) + 0.5 + 0.1 * Math.sin(t * 0.7), z, 0];
  });
  animal('whale', { kind: 'WHALE', spec: 0.12, lamp: 2.2 }, 0.95, (t) => [
    15 - (JT - 0.775) * 215 + Math.sin(t * 0.05) * 2,
    -25.5 - Math.sin(t * 0.2) * 0.6 - (JT - 0.8) * 45,
    -97,
    0.05,
    1.57,
  ]);
  animal('whale', { kind: 'WHALE', spec: 0.12, lamp: 1.6 }, 0.45, (t) => [
    19 - (JT - 0.775) * 215 + Math.sin(t * 0.05) * 2,
    -28.5 - Math.sin(t * 0.23 + 1) * 0.5 - (JT - 0.8) * 45,
    -92.5,
    0.05,
    1.57,
  ]);
  {
    const f = (n, x0, x1, z0, z1, s0, s1, d) => {
      const l = [];
      while (l.length < n) {
        const x = rr(x0, x1),
          z = rr(z0, z1);
        if (Math.abs(x) < 0.9) continue;
        const e = 0.2;
        l.push([
          x,
          floorY(x, z) + d,
          z,
          rr(0, 6.28),
          rr(s0, s1),
          Math.atan2(floorY(x, z + e) - floorY(x, z - e), -2 * e) + Math.PI > 3 ? 0 : 0,
          0,
        ]);
      }
      return l;
    };
    place(geo('star'), solid({ vcol: true, spec: 0.08 }), f(24, -6, 5, -54, -16, 0.22, 0.42, 0.0));
    place(geo('crab'), solid({ vcol: true, spec: 0.35 }), f(11, -4.5, 4, -52, -22, 0.17, 0.3, 0.012));
    /* giant kelp: stipes with paired blades, rising from the edge of the reef wall */
    {
      const P = [],
        N = [],
        U2 = [],
        I = [];
      const quad = (o, dir, len, w, nx, nz) => {
        for (let j = 0; j < 5; j++) {
          const t = j / 4,
            s = P.length / 3,
            ww = w * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) * (1 + 0.18 * Math.sin(j * 3.1 + o.y * 5)),
            x = o.x + dir.x * len * t,
            y = o.y + dir.y * len * t - t * t * len * 0.18,
            z = o.z + dir.z * len * t;
          for (const e of [-1, 1]) {
            P.push(x + nx * ww * e * 0.25, y + ww * e, z + nz * ww * e * 0.25);
            N.push(dir.z, 0.25, -dir.x);
            U2.push(e * 0.5 + 0.5, t + o.y);
          }
          if (j < 4) I.push(s, s + 1, s + 2, s + 1, s + 3, s + 2);
        }
      };
      for (let q = 0; q < 3; q++) {
        const bx = rr(-0.3, 0.3),
          bz = rr(-0.3, 0.3),
          H = rr(6.2, 9),
          n = 26,
          ph = rr(0, 6);
        let prev = null;
        for (let i = 0; i <= n; i++) {
          const y = (H * i) / n,
            x = bx + 0.22 * Math.sin(y * 0.7 + ph),
            z = bz + 0.2 * Math.cos(y * 0.6 + ph),
            r = 0.022 * (1 - (0.5 * i) / n),
            s = P.length / 3;
          for (let k = 0; k < 5; k++) {
            const a = k * 1.2566;
            P.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
            N.push(Math.cos(a), 0, Math.sin(a));
            U2.push(k / 5, y);
          }
          if (prev !== null)
            for (let k = 0; k < 5; k++)
              I.push(prev + k, s + k, prev + ((k + 1) % 5), prev + ((k + 1) % 5), s + k, s + ((k + 1) % 5));
          prev = s;
          if (i > 1) {
            for (const e of [0, Math.PI]) {
              const a = i * 2.1 + ph + e + rr(-0.4, 0.4),
                d = V(Math.cos(a) * 0.86, rr(0.25, 0.6), Math.sin(a) * 0.86).normalize();
              quad(V(x, y, z), d, rr(0.5, 0.85) * (1 - (0.25 * i) / n), rr(0.05, 0.085), d.z, -d.x);
            }
          }
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(U2, 2));
      g.setIndex(I);
      const l = [];
      const n = small ? 16 : 32;
      for (let i = 0; i < n; i++) {
        const sd = i % 2 ? 1 : -1,
          x = sd * rr(sd > 0 ? 5.5 : 6.5, 15),
          z = rr(-67, -50);
        const f0 = floorY(x, z);
        l.push([x, f0 - 0.15, z, rr(0, 6.28), Math.min(rr(0.75, 1.15), (-1.1 - f0) / 9.4)]);
      }
      place(g, solid({ kind: 'KELP', side: T.DoubleSide, col: [0.3, 0.225, 0.055], spec: 0.12, lamp: 0.1 }), l);
    }
    /* sea urchins */
    {
      const P = [],
        N = [],
        I = [],
        U2 = [];
      for (let i = 0; i < 170; i++) {
        const y = 1 - (2 * (i + 0.5)) / 170;
        if (y < -0.35) continue;
        const a = i * 2.39996,
          q = Math.sqrt(1 - y * y),
          d = V(Math.cos(a) * q, y, Math.sin(a) * q),
          u = V(-d.z, 0.01, d.x).normalize(),
          w = d.clone().cross(u),
          L = rr(0.75, 1.15),
          s = P.length / 3;
        for (let k = 0; k < 3; k++) {
          const c = u
            .clone()
            .multiplyScalar(Math.cos(k * 2.094))
            .addScaledVector(w, Math.sin(k * 2.094));
          P.push(...d.clone().multiplyScalar(0.3).addScaledVector(c, 0.02).toArray());
          N.push(c.x, c.y, c.z);
          U2.push(0, 0);
        }
        P.push(d.x * L, d.y * L, d.z * L);
        N.push(d.x, d.y, d.z);
        U2.push(0, 1);
        for (let k = 0; k < 3; k++) I.push(s + k, s + ((k + 1) % 3), s + 3);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(U2, 2));
      g.setIndex(I);
      const l = f(26, -8, 7, -56, -24, 0.16, 0.3, 0.05);
      place(g, solid({ col: [0.045, 0.03, 0.055], spec: 0.5, side: T.DoubleSide }), l);
      place(new T.SphereGeometry(0.42, 20, 14), solid({ col: [0.03, 0.02, 0.035], spec: 0.2 }), l);
    }
    /* anemones, home of the clownfish */
    {
      const P = [],
        N = [],
        I = [],
        U2 = [];
      for (let i = 0; i < 150; i++) {
        const a = i * 2.39996,
          q = Math.sqrt(i / 150) * 0.42,
          x = Math.cos(a) * q,
          z = Math.sin(a) * q,
          L = rr(0.26, 0.4) * (1.15 - q * 0.8),
          lx = Math.cos(a) * q * 1.0,
          lz = Math.sin(a) * q * 1.0,
          s = P.length / 3;
        for (let j = 0; j < 5; j++) {
          const t = j / 4,
            w = 0.017 * (j == 4 ? 0.55 : j == 3 ? 1.25 : 1);
          for (let k = 0; k < 5; k++) {
            const c = Math.cos(k * 1.2566),
              e = Math.sin(k * 1.2566);
            P.push(x + lx * t * t * 0.8 + c * w, 0.06 + L * t * (1 - 0.25 * t * q * 2), z + lz * t * t * 0.8 + e * w);
            N.push(c, 0.25, e);
            U2.push(k / 5, t);
            if (j < 4) {
              const A1 = s + j * 5 + k,
                B1 = s + j * 5 + ((k + 1) % 5);
              I.push(A1, A1 + 5, B1, B1, A1 + 5, B1 + 5);
            }
          }
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(U2, 2));
      g.setIndex(I);
      const at = [
        [0.6, -38.2],
        [1.5, -39.6],
        [-1.7, -36.4],
        [-3.4, -42],
        [-2.3, -47],
        [2.4, -44.5],
      ].map(([x, z]) => [x, floorY(x, z) - 0.02, z, rr(0, 6), rr(0.9, 1.35)]);
      place(g, solid({ kind: 'ANEM', col: [0.66, 0.46, 0.36], spec: 0.12 }), at);
    }
  }

  /* ---------- animals ---------- */
  const schools = [],
    o3 = new T.Object3D(),
    tmp = V(0, 0, 0),
    tm2 = V(0, 0, 0);
  const school = (n, cnt, size, c, ext, spd, o = {}) => {
    const g = geo(n),
      m = solid({
        kind: 'FISH',
        map: tx[n],
        spec: o.spec ?? 0.35,
        beat: o.beat ?? 9,
        col: o.col || [1.15, 1.15, 1.15],
        side: T.DoubleSide,
        lamp: o.lamp || 0,
      });
    const im = new T.InstancedMesh(g, m, cnt),
      ph = new Float32Array(cnt),
      f = [];
    for (let i = 0; i < cnt; i++) {
      ph[i] = rnd();
      f.push({ a: rr(0, 6.28), b: rr(0, 6.28), r: rr(0.35, 1), y: rr(-1, 1), s: size * rr(0.75, 1.2), v: spd * rr(0.8, 1.2) });
    }
    g.setAttribute('aP', new T.InstancedBufferAttribute(ph, 1));
    im.frustumCulled = false;
    scene.add(im);
    schools.push({ im, f, c, ext, flow: o.flow, flip: o.flip ? -1 : 1 });
  };
  const fpos = (s, f, t, v) => {
    if (s.flow) {
      const a = t * f.v + f.b * 0.05 + s.flow;
      v.set(
        Math.cos(a) * s.ext[0] + Math.cos(f.a) * f.r * 2.3,
        f.y * 1.1 + Math.sin(a * 2 + f.a) * 0.35,
        Math.sin(a) * s.ext[2] + Math.sin(f.a) * f.r * 2.3,
      );
    } else {
      const a = t * f.v + f.a;
      v.set(
        Math.cos(a) * s.ext[0] * f.r + Math.sin(a * 2.3 + f.b) * 0.5,
        f.y * s.ext[1] + Math.sin(a * 1.7 + f.b) * 0.16,
        Math.sin(a * 0.8 + f.b) * s.ext[2] * f.r,
      );
    }
    return v.add(s.c);
  };
  const swim = (t) => {
    for (const s of schools) {
      s.f.forEach((f, i) => {
        fpos(s, f, t, tmp);
        fpos(s, f, t + 0.05, tm2);
        const fy = floorY(tmp.x, tmp.z) + 0.35;
        if (tmp.y < fy) {
          tm2.y += fy - tmp.y;
          tmp.y = fy;
        }
        o3.position.copy(tmp);
        tm2.y = tmp.y + (tm2.y - tmp.y) * 0.4;
        if (s.flip < 0) tm2.lerp(tmp, 2);
        o3.lookAt(tm2);
        o3.scale.setScalar(f.s);
        o3.updateMatrix();
        s.im.setMatrixAt(i, o3.matrix);
      });
      s.im.instanceMatrix.needsUpdate = true;
    }
  };
  school('yellow', 12, 0.22, V(-3.6, -5.2, -33), [3.5, 0.9, 4], 0.16);
  school('tang', 10, 0.26, V(-2.4, -6.2, -41), [4, 0.9, 4], 0.15);
  school('moorish', 7, 0.26, V(-3, -6.6, -46), [4, 0.8, 4], 0.13);
  school('clown', 12, 0.13, V(0.9, floorY(0.9, -38.8) + 0.6, -38.8), [1.1, 0.18, 1.2], 0.26);
  school('clown', 6, 0.12, V(-1.8, floorY(-1.8, -36.4) + 0.55, -36.4), [0.6, 0.15, 0.6], 0.28);
  school('yellow', 9, 0.24, V(-1.5, -7.6, -55), [4, 0.8, 4], 0.13);
  school('tang', 9, 0.26, V(-3.5, -3.2, -27), [4, 0.7, 4], 0.14);
  school('yellow', 7, 0.2, V(-2.6, -2.8, -20), [3, 0.6, 3], 0.14);
  school('snapper', small ? 50 : 110, 0.36, V(-1, -9.5, -71), [8, 1, 5.5], 0.11, { flow: 1.2, spec: 0.6 });
  school('snapper', 26, 0.3, V(-2, -1.9, -14), [6, 1, 5], 0.1, { flow: 0.4, spec: 0.6 });
  school('barra', 3, 0.8, V(6.8, -7.2, -47), [1.8, 0.4, 3], 0.1, { spec: 0.5 });
  school('shark', 1, 3.1, V(-5, -19.5, -83), [7, 0.8, 3.5], 0.12, { beat: 2.6, spec: 0.25, col: [1, 1.05, 1.1] });
  school('shark', 1, 2.7, V(9, -13, -74), [8, 1, 6], -0.1, { beat: 2.4, spec: 0.25 });
  school('shark', 2, 3.3, V(1, -52, -94), [9, 2.5, 5], 0.11, { beat: 2.3, spec: 0.25, lamp: 0.3 });
  school('snapper', small ? 40 : 80, 0.4, V(1, -45, -88), [8, 1.6, 5], 0.1, { flow: 3.4, spec: 0.6, lamp: 0.35 });

  /* jellyfish */
  const jel = [];
  {
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const a = (i / 22) * 1.75;
      pts.push(new T.Vector2(Math.sin(a) * 0.5 * (1 + 0.05 * (i > 18 ? 1 : 0)), Math.cos(a) * 0.42));
    }
    const g = new T.LatheGeometry(pts, 48);
    const jm = S({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { uPh: { value: 0 } },
      vertexShader: `uniform float uPh;varying vec3 vP,vN;varying vec2 vU;varying float vT;void main(){vec3 p=position;vT=step(p.y,-.12);float s=sin(uT*1.5+uPh);if(p.y<.5){float r=smoothstep(.42,-.1,p.y);p.xz*=1.+s*.16*r;p.y+=s*.03*r;}if(uv.x>1.5){float k=-p.y;p.x+=sin(uT*1.1+k*2.6+uPh)*.10*k;p.z+=cos(uT*.8+k*2.1+uPh)*.10*k;}vU=uv;vec4 q=modelMatrix*vec4(p,1.);vP=q.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*q;}`,
      fragmentShader: `uniform float uPh;varying vec3 vP,vN;varying vec2 vU;void main(){vec3 W=normalize(cameraPosition-vP);float f=1.-abs(dot(normalize(vN),W));float a=vU.x>1.5?.20*(1.-vU.y*.85):.10+.62*pow(f,2.2)+.10*pow(abs(sin(vU.x*50.27)),18.)*(1.-vU.y*.3);vec3 c=vec3(.72,.62,.78)*(.35+sunAt(vP.y)*.9+scat(vec3(0.,1.,0.),vP.y)*2.4);float dg=smoothstep(45.,85.,-vP.y);c=mix(c,vec3(.10,.62,.95)*(.5+1.4*pow(abs(sin(vU.x*25.13+uT*.6)),6.))*(.75+.35*sin(uT*1.5+uPh)),dg*.85);float l=length(vP-cameraPosition);a*=exp(-l*.06);gl_FragColor=vec4(c*a,a);}`,
    });
    const tg = () => {
      const P = [],
        N = [],
        U = [],
        I = [];
      for (let k = 0; k < 26; k++) {
        const th = (k / 26) * 6.283,
          arm = k % 5 == 0,
          r = arm ? rr(0.02, 0.12) : 0.46,
          L = arm ? rr(1.1, 1.5) : rr(0.9, 2.3),
          w = arm ? 0.035 : 0.0045;
        for (let i = 0; i < 22; i++) {
          const t = i / 21,
            s = P.length / 3,
            x = Math.cos(th) * r * (1 - t * 0.35),
            z = Math.sin(th) * r * (1 - t * 0.35),
            ww = w * (arm ? (1 + 0.7 * Math.sin(i * 2.3 + k)) * (1 - t * 0.8) : 1 - t * 0.6);
          for (const e of [-1, 1]) {
            P.push(x - Math.sin(th) * ww * e, -0.02 - t * L, z + Math.cos(th) * ww * e);
            N.push(Math.cos(th), 0, Math.sin(th));
            U.push(2, t);
          }
          if (i < 21) I.push(s, s + 1, s + 2, s + 1, s + 3, s + 2);
        }
      }
      const q = new T.BufferGeometry();
      q.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      q.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      q.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
      q.setIndex(I);
      return q;
    };
    for (const [x, y, z, s] of [
      [3.2, -19.5, -74, 0.62],
      [-4.6, -23.5, -79, 0.8],
      [4.4, -26, -82, 0.7],
      [-1.8, -29, -86, 0.5],
      [5.5, -32, -92, 0.95],
      [-4.8, -43, -86, 0.8],
      [4.2, -47, -88, 0.7],
      [-3.6, -58, -93, 0.9],
      [3.6, -63, -94, 0.65],
      [-4, -73, -98, 0.8],
      [4.8, -80, -99, 0.7],
      [-3.2, -88, -101, 0.9],
      [2.6, -95, -104, 0.6],
      [-4.6, -97, -105, 1.0],
      [5.2, -101, -107, 0.9],
      ...Array.from({ length: small ? 8 : 16 }, (_, i) => {
        const k = i / 16;
        return [(i % 2 ? 1 : -1) * rr(1.6, 5.5), -50 - 52 * k + rr(-2, 2), -88 - 16 * k - rr(0, 4), rr(0.35, 0.95)];
      }),
    ]) {
      const m = jm.clone();
      m.uniforms = { ...U, uPh: { value: rr(0, 6) } };
      const q = new T.Group();
      q.add(new T.Mesh(g, m), new T.Mesh(tg(), m));
      q.position.set(x, y, z);
      q.scale.setScalar(s);
      q.rotation.set(rr(-0.3, 0.3), 0, rr(-0.3, 0.3));
      scene.add(q);
      jel.push({ q, y, p: rr(0, 6) });
    }
  }

  /* ---------- diver ---------- */
  const GM = [0, 1, 2].map(() => new T.Matrix4()),
    GW = [1, 1, 1],
    suitU = { value: 1 },
    regU = { value: 1 },
    suitM = new T.Mesh(geo('suit'), solid({ vcol: true, spec: 0.03, side: T.DoubleSide }));
  suitM.frustumCulled = false;
  suitM.matrixAutoUpdate = false;
  scene.add(suitM);
  const diver = new T.Group(),
    BM = Array.from({ length: 12 }, () => new T.Matrix4()),
    fin = { value: 0 },
    flex = { value: [0, 0] };
  const dm = new T.Mesh(
    geo('diver'),
    solid({
      kind: 'DIVER',
      vcol: true,
      spec: 0.22,
      lamp: 0.3,
      u: { uB: { value: BM }, uFin: fin, uFlex: flex, uG: { value: GM }, uW: { value: GW }, uSuit: suitU, uReg: regU },
    }),
  );
  dm.frustumCulled = false;
  diver.add(dm);
  scene.add(diver);
  /* rig: bone, parent, joint. Standing, walking and swimming are poses of the same body. */
  const RIG = [
    [-1, [0, 1.1, 0]],
    [0, [0, 1.52, 0]],
    [0, [-0.2, 1.4, 0.01]],
    [0, [0.2, 1.4, 0.01]],
    [2, [-0.275, 1.17, 0.02]],
    [3, [0.275, 1.17, 0.02]],
    [0, [-0.1, 0.92, 0]],
    [0, [0.1, 0.92, 0]],
    [6, [-0.108, 0.51, -0.01]],
    [7, [0.108, 0.51, -0.01]],
    [8, [-0.114, 0.085, 0.02]],
    [9, [0.114, 0.085, 0.02]],
  ];
  const mt = new T.Matrix4(),
    mr = new T.Matrix4(),
    eu = new T.Euler(),
    mix = (a, b, k) => a + (b - a) * k;
  const pose = (ph, ww, sw, time, O = {}) => {
    const bd = O.bend || 0,
      sq = O.sq || 0;
    const S1 = Math.sin(ph),
      k = time * 2.3,
      q = (a, b) => a * (1 - sw) + b * sw,
      leg = (s) => {
        const f = ph + (s > 0 ? Math.PI : 0),
          th = 0.4 * Math.sin(f) * ww + 0.02,
          kn = -(0.05 + ww * (0.12 + 0.8 * Math.pow(Math.max(0, Math.cos(f)), 1.4)));
        const w = k + (s > 0 ? Math.PI : 0);
        return [
          q(th, 0.1 + 0.24 * Math.sin(w)),
          q(kn, -0.24 - 0.2 * Math.sin(w - 1.1)),
          q(-(th + kn) * 0.85 + 0.22 * ww * Math.max(0, -Math.sin(f + 0.5)), -1.3 - 0.16 * Math.sin(w - 1.9)),
          -0.55 * Math.cos(w - 0.7) * sw,
        ];
      };
    const L = leg(-1),
      Q = leg(1),
      br = 0.012 * Math.sin(time * 1.4);
    flex.value[0] = L[3];
    flex.value[1] = Q[3];
    const A = [
      [q(-0.05 - 0.05 * ww, -1.5 + 0.03 * Math.sin(k)), q(0.05 * Math.sin(ph) * ww, 0.05 * Math.sin(k)), 0],
      [q(-0.02, 1.02), 0, 0],
      [q(-0.42 * S1 * ww + 0.04 + br, 0.62), 0, q(-0.02, 0.3)],
      [q(0.2 * S1 * ww + 0.04 + br, 0.62), 0, q(0.04, -0.3)],
      [q(0.16 + 0.22 * ww, 1.62), 0, q(0, 0.5)],
      [q(0.1 + 0.06 * ww, 1.62), 0, q(0, -0.5)],
      [L[0], 0, q(0, -0.04)],
      [Q[0], 0, q(0, 0.04)],
      [L[1], 0, 0],
      [Q[1], 0, 0],
      [L[2], 0, 0],
      [Q[2], 0, 0],
    ];
    if (bd || sq || O.yaw || O.nod) {
      A[0][0] -= bd;
      A[1][0] += (O.nod || 0) + bd * 0.25;
      A[1][1] += O.yaw || 0;
      for (const i of [6, 7]) {
        A[i][0] += bd + sq * 1.05;
        A[i + 2][0] -= sq * 1.75;
        A[i + 4][0] = -(A[0][0] + A[i][0] + A[i + 2][0]);
        A[i][2] += (i === 6 ? -1 : 1) * sq * 0.12;
      }
    }
    RIG.forEach(([p, j], i) => {
      const b = BM[i];
      if (p < 0) b.identity();
      else b.copy(BM[p]).multiply(mt.makeTranslation(j[0], j[1], j[2]));
      b.multiply(mr.makeRotationFromEuler(eu.set(A[i][0], A[i][1], A[i][2])));
      b.multiply(mt.makeTranslation(-j[0], -j[1], -j[2]));
    });
    let lo = 9;
    for (const [b, s] of [
      [10, -1],
      [11, 1],
    ])
      for (const z of [0.06, -0.15]) {
        tmp.set(s * 0.12, 0.0, z).applyMatrix4(BM[b]);
        lo = Math.min(lo, tmp.y);
      }
    return lo;
  };
  /* two-bone reach: hands really go to the thing they pick up */
  const qa = new T.Quaternion(),
    qb = new T.Quaternion(),
    va = V(0, 0, 0),
    vb = V(0, 0, 0),
    vc = V(0, 0, 0),
    vd = V(0, 0, 0),
    ve = V(0, 0, 0),
    im4 = new T.Matrix4();
  const reach = (side, target, w) => {
    if (w <= 0) return;
    const u = side > 0 ? 3 : 2,
      f = u + 2,
      S = RIG[u][1],
      E = RIG[f][1],
      H = [side * 0.35, 0.85, -0.055];
    im4.copy(diver.matrixWorld).multiply(BM[0]).invert();
    vb.set(...H)
      .applyMatrix4(BM[f])
      .applyMatrix4(diver.matrixWorld)
      .lerp(va.set(...target), w)
      .applyMatrix4(im4);
    const s0 = va.set(...S),
      d = vb.sub(s0),
      a = Math.hypot(E[0] - S[0], E[1] - S[1], E[2] - S[2]),
      b = Math.hypot(H[0] - E[0], H[1] - E[1], H[2] - E[2]);
    let L = Math.min(d.length(), (a + b) * 0.995);
    L = Math.max(L, 0.16);
    d.normalize();
    const ca = (a * a + L * L - b * b) / (2 * a * L),
      pole = vc.set(side * 0.75, -0.35, 0.65);
    pole.addScaledVector(d, -pole.dot(d)).normalize();
    const el = vd
      .copy(d)
      .multiplyScalar(ca * a)
      .addScaledVector(pole, Math.sqrt(Math.max(0, 1 - ca * ca)) * a);
    qa.setFromUnitVectors(ve.set(E[0] - S[0], E[1] - S[1], E[2] - S[2]).normalize(), tm2.copy(el).normalize());
    BM[u]
      .copy(BM[0])
      .multiply(mt.makeTranslation(...S))
      .multiply(mr.makeRotationFromQuaternion(qa))
      .multiply(mt.makeTranslation(-S[0], -S[1], -S[2]));
    qb.setFromUnitVectors(
      ve.set(H[0] - E[0], H[1] - E[1], H[2] - E[2]).normalize(),
      tm2.copy(d).multiplyScalar(L).sub(el).normalize(),
    );
    BM[f]
      .copy(BM[0])
      .multiply(mt.makeTranslation(S[0] + el.x, S[1] + el.y, S[2] + el.z))
      .multiply(mr.makeRotationFromQuaternion(qb))
      .multiply(mt.makeTranslation(-E[0], -E[1], -E[2]));
  };
  /* ---------- gearing up on the sand ---------- */
  const gy0 = (z) => floorY(0, z);
  const YAW = -1.02,
    FW = [Math.sin(-YAW), -Math.cos(YAW)],
    RT = [Math.cos(YAW), -Math.sin(YAW)],
    S0 = [0.62, 23.75],
    at = (f, k) => {
      const x = S0[0] + FW[0] * f + RT[0] * k,
        z = S0[1] + FW[1] * f + RT[1] * k;
      return [x, floorY(x, z), z];
    };
  const TR = (x, y, z, rx, ry, rz) =>
      new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))),
    off = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
  const Psuit = at(0.95, 0.02),
    Ptank = at(0.66, -0.72),
    Pmask = at(0.46, 0.52),
    Pfin = at(0.5, 0.92);
  const Gtank = TR(Ptank[0], Ptank[1] - 0.838, Ptank[2], 0, YAW + 2.5, 0),
    Gmask = TR(Pmask[0], Pmask[1] + 0.052, Pmask[2], -1.25, YAW + 0.5, 0.15).multiply(off(0, -1.675, 0.06)),
    Gfin = TR(Pfin[0], Pfin[1] + 0.035, Pfin[2], -1.52, YAW + 0.4, 0).multiply(off(-0.372, -0.62, 0.0)),
    Gsuit = TR(Psuit[0], Psuit[1] + 0.045, Psuit[2], -1.49, YAW - 0.3 + Math.PI, 0);
  const dp = [V(0, 0, 0), V(0, 0, 0)],
    dqq = [new T.Quaternion(), new T.Quaternion()],
    ds = V(1, 1, 1);
  const mixM = (o, a, b, k, arc = 0) => {
    a.decompose(dp[0], dqq[0], ds);
    b.decompose(dp[1], dqq[1], ds);
    dp[0].lerp(dp[1], k);
    dp[0].y += Math.sin(k * Math.PI) * arc;
    return o.compose(dp[0], dqq[0].slerp(dqq[1], k), ds.set(1, 1, 1));
  };
  const key = (K, g) => {
    let i = 0;
    while (i < K.length - 2 && g > K[i + 1][0]) i++;
    const a = K[i],
      b = K[i + 1],
      k = sst(a[0], b[0], g);
    return a.slice(1).map((x, j) => mix(x, b[j + 1], k));
  };
  /* g, x, z, yaw, bend, squat, look down */
  const st = (k) => [S0[0] + RT[0] * k, S0[1] + RT[1] * k];
  const GP = [
    [0, 0, 24, 0, 0, 0, 0],
    [0.05, 0, 24, 0, 0, 0, 0],
    [0.09, 0, 24, 0, 0, 0, -0.1],
    [0.17, ...st(0.02), YAW, 0, 0, -0.35],
    [0.185, ...st(0.02), YAW, 0, 0, -0.4],
    [0.235, ...st(0.02), YAW, 1.0, 0.8, -0.2],
    [0.26, ...st(0.02), YAW, 1.02, 0.84, -0.2],
    [0.3, ...st(0.02), YAW, 0.7, 0.4, -0.3],
    [0.355, ...st(0.02), YAW, 0.36, 0.06, -0.45],
    [0.42, ...st(0.02), YAW, 0.02, 0, -0.2],
    [0.455, ...st(0.02), YAW, 0, 0, -0.2],
    [0.49, ...st(-0.7), YAW, 0.05, 0.05, -0.35],
    [0.53, ...st(-0.7), YAW, 0.5, 0.58, -0.2],
    [0.55, ...st(-0.7), YAW, 0.5, 0.58, -0.2],
    [0.6, ...st(-0.7), YAW, 0.02, 0.04, -0.1],
    [0.665, ...st(-0.66), YAW, 0.12, 0.03, -0.1],
    [0.7, ...st(-0.45), YAW, 0.04, 0, -0.2],
    [0.735, ...st(0.48), YAW, 1.0, 0.92, -0.2],
    [0.75, ...st(0.48), YAW, 1.0, 0.92, -0.2],
    [0.8, ...st(0.48), YAW, 0, 0, 0],
    [0.85, ...st(0.48), YAW, 0, 0, -0.1],
    [0.885, ...st(0.62), YAW, 1.0, 0.92, -0.2],
    [0.9, ...st(0.62), YAW, 1.0, 0.92, -0.2],
    [0.935, ...st(0.6), YAW, 0, 0, 0],
    [0.965, 0.55, 24.15, 0.75, 0, 0, 0],
    [1, 0, 24, 0, 0, 0, 0],
  ];
  const GC = [
    /* g, camera, look */ [0, 1.35, gy0(30) + 1.35, 30, -0.15, 2.05, 14],
    [0.05, 1.35, gy0(30) + 1.35, 29.95, -0.15, 2.05, 14],
    [0.18, 1.15, gy0(28) + 1.35, 28.1, 0.7, gy0(24) + 0.82, 23.4],
    [0.42, 0.75, gy0(28) + 1.25, 27.7, 0.8, gy0(24) + 0.88, 23.4],
    [0.62, 0.55, gy0(28) + 1.25, 27.4, 0.6, gy0(24) + 0.92, 23.2],
    [0.82, 1.0, gy0(27) + 1.35, 27.0, 0.95, gy0(24) + 1.0, 23.8],
    [0.9, 1.0, gy0(27) + 1.35, 27.4, 0.9, gy0(24) + 0.8, 23.8],
    [1, 1.35, gy0(30) + 1.35, 30, -0.15, 2.05, 14],
  ];
  let walkLUT = null;
  const walkAt = (g) => {
    if (!walkLUT) {
      walkLUT = [0];
      for (let i = 1; i <= 400; i++) {
        const a = key(GP, (i - 1) / 400),
          b = key(GP, i / 400);
        walkLUT.push(walkLUT[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.abs(b[2] - a[2]) * 0.22);
      }
    }
    const f = g * 400,
      i = Math.min(399, f | 0),
      k = f - i;
    return [mix(walkLUT[i], walkLUT[i + 1], k), (walkLUT[i + 1] - walkLUT[i]) * 400];
  };
  const wM = new T.Matrix4(),
    hM = new T.Matrix4(),
    iM = new T.Matrix4(),
    CC = V(0, 0, 0);
  const gear = (g, time) => {
    const [x, z, yaw, bend, sq, nod] = key(GP, g),
      [dist, sp] = walkAt(g),
      ww = Math.min(0.8, sp * 0.05) * (1 - Math.min(1, bend * 3)),
      br = time * 1.4,
      O = { bend, sq, nod, yaw: -0.75 * sst(0.05, 0.09, g) * (1 - sst(0.11, 0.17, g)) },
      lo = pose(dist * 5.2, ww, 0, time, O);
    let fx = 0,
      fz = 0;
    for (const [b, s] of [
      [10, -1],
      [11, 1],
    ]) {
      tmp.set(s * 0.12, 0.03, -0.04).applyMatrix4(BM[b]);
      fx += tmp.x / 2;
      fz += tmp.z / 2;
    }
    fz = (fz + 0.04) * (1 - Math.min(1, ww * 2));
    diver.position.set(x, floorY(x, z) - lo - 0.012, z);
    diver.rotation.set(0, yaw, 0, 'YXZ');
    tmp.set(0, 0, -fz).applyQuaternion(diver.quaternion);
    diver.position.add(tmp);
    diver.updateMatrixWorld();
    iM.copy(diver.matrixWorld).invert();
    const B0 = wM.copy(diver.matrixWorld).multiply(BM[0]).clone(),
      pt = (m, a) => {
        CC.set(...a).applyMatrix4(m);
        return [CC.x, CC.y, CC.z];
      };
    /* wetsuit: lifted, then pulled up from the feet, sleeves last */
    const lift = sst(0.255, 0.31, g),
      su = g < 0.3 ? 0 : g < 0.42 ? mix(0, 0.7, sst(0.3, 0.42, g)) : mix(0.7, 1, sst(0.42, 0.475, g));
    suitU.value = su;
    hM.copy(diver.matrixWorld).multiply(TR(0, -0.72, -0.42, -0.35, 0, 0));
    mixM(suitM.matrix, Gsuit, hM, lift, 0.06);
    const sc = 1 - sst(0.295, 0.345, g);
    suitM.matrix.scale(ds.set(mix(0.7, 1, sc), Math.max(0.02, sc), mix(3, 1, sc)));
    suitM.visible = g < 0.345;
    suitM.matrixWorldNeedsUpdate = true;
    let hL = null,
      hR = null,
      wL = 0,
      wR = 0;
    if (g > 0.2 && g < 0.31) {
      const m = suitM.matrix;
      hL = pt(m, [-0.17, 0.6, 0.03]);
      hR = pt(m, [0.17, 0.6, 0.03]);
      wL = wR = sst(0.2, 0.245, g);
    } else if (g >= 0.31 && g < 0.42) {
      const y = (su / 0.7) * 1.52,
        l = [-0.15, Math.min(y, 1.34), -0.13],
        q = [0.15, Math.min(y, 1.34), -0.13],
        b = y < 0.92 ? (y < 0.5 ? [8, 9] : [6, 7]) : [0, 0];
      const m1 = wM.copy(diver.matrixWorld).multiply(BM[b[0]]);
      hL = pt(m1, l);
      const m2 = hM.copy(diver.matrixWorld).multiply(BM[b[1]]);
      hR = pt(m2, q);
      wL = wR = 1 - sst(0.4, 0.42, g);
      if (g < 0.335) {
        const k = sst(0.31, 0.335, g),
          m = suitM.matrix;
        const a = pt(m, [-0.17, 0.6, 0.03]),
          c = pt(m, [0.17, 0.6, 0.03]);
        hL = hL.map((v, i) => mix(a[i], v, k));
        hR = hR.map((v, i) => mix(c[i], v, k));
      }
    } else if (g >= 0.42 && g < 0.485) {
      const k = sst(0.42, 0.475, g),
        e = 1 - sst(0.465, 0.485, g);
      hL = pt(B0, [0.27, mix(1.35, 1.0, k), -0.16]);
      wL = e * sst(0.42, 0.432, g);
      hR = pt(B0, [0.33, 1.02, -0.24]);
      wR = e * sst(0.42, 0.432, g);
    }
    /* cylinder and harness: up in front, round the right side, onto the back */
    {
      const a = sst(0.55, 0.605, g),
        b = sst(0.605, 0.665, g),
        th = (1 - b) * Math.PI * 0.97,
        W = hM
          .copy(B0)
          .multiply(mr.makeRotationY(th))
          .multiply(
            mt.makeTranslation(0, -0.02 * Math.sin(b * Math.PI), 0.24 * Math.sin((Math.min(1, (1 - b) * 1.6) * Math.PI) / 2)),
          );
      mixM(wM, Gtank, W, a, 0.02);
      GW[0] = g >= 0.665 ? 1 : 0;
      if (g > 0.495 && g < 0.7) {
        const l = pt(wM, [0.15, 1.34, 0.13]),
          q = pt(wM, [-0.15, 1.34, 0.13]);
        if (g < 0.605) {
          hR = q;
          hL = l;
          wL = wR = sst(0.495, 0.53, g);
        } else {
          hR = pt(wM, [-0.12, 1.3, 0.02]);
          wR = 1 - sst(0.625, 0.655, g);
          hL = pt(wM, [0.12, 1.3, 0.02]);
          wL = 1 - sst(0.615, 0.64, g);
          if (g > 0.655) {
            hL = pt(B0, [-0.05, 1.12, -0.25]);
            hR = pt(B0, [0.05, 1.12, -0.25]);
            wL = wR = sst(0.655, 0.672, g) * (1 - sst(0.688, 0.7, g));
          }
        }
      }
      GM[0].copy(iM).multiply(wM);
    }
    /* mask, then regulator */
    {
      const a = sst(0.75, 0.808, g),
        W = hM.copy(diver.matrixWorld).multiply(BM[1]);
      W.multiply(mt.makeTranslation(0, 0, -0.16 * (1 - sst(0.79, 0.815, g))));
      mixM(wM, Gmask, W, a, 0.05);
      GW[1] = g >= 0.816 ? 1 : 0;
      GM[1].copy(iM).multiply(wM);
      if (g > 0.705 && g < 0.832) {
        const o = sst(0.75, 0.8, g) * 0.02;
        hL = pt(wM, [-0.085 - o, 1.675, -0.1]);
        hR = pt(wM, [0.085 + o, 1.675, -0.1]);
        wL = wR = sst(0.705, 0.738, g) * (1 - sst(0.817, 0.832, g));
      }
      regU.value = sst(0.835, 0.858, g);
      if (g >= 0.825 && g < 0.875) {
        const h = wM.copy(diver.matrixWorld).multiply(BM[1]);
        const q = 1 - regU.value;
        hR = pt(h, [0.05 + 0.05 * q, 1.585 - 0.27 * q, -0.19 - 0.045 * q]);
        wR = sst(0.822, 0.836, g) * (1 - sst(0.86, 0.872, g));
        wL = 0;
        hL = hR;
      }
    }
    /* fins */
    {
      const W = hM.copy(diver.matrixWorld);
      if (g > 0.86 && g < 0.955) {
        hR = pt(Gfin, [0.372, 0.92, 0]);
        if (g > 0.9) {
          const k = sst(0.9, 0.935, g),
            n = pt(wM.copy(diver.matrixWorld).multiply(BM[5]), [0.35, 0.85, -0.055]);
          hR = hR.map((v, i) => mix(v, n[i], k));
        }
        wR = sst(0.86, 0.888, g) * (1 - sst(0.93, 0.955, g));
        wL = 0;
        hL = hR;
      }
    }
    if (hL) reach(-1, hL, wL);
    if (hR) reach(1, hR, wR);
    {
      const W = wM.copy(diver.matrixWorld).multiply(BM[5]);
      const k = sst(0.9, 0.915, g);
      mixM(hM, Gfin, W, k);
      GW[2] = g >= 0.915 ? 1 : 0;
      GM[2].copy(iM).multiply(hM);
    }
    return x;
  };
  const CAPS = [
    [0, [0, 0.97, 0.02], 0.16],
    [0, [0, 1.4, 0.02], 0.17],
    [0, [0, 0.95, 0.25], 0.09],
    [0, [0, 1.46, 0.25], 0.09],
    [1, [0, 1.6, 0], 0.1],
    [1, [0, 1.7, 0.01], 0.1],
    [2, [-0.21, 1.38, 0.01], 0.05],
    [4, [-0.35, 0.82, -0.05], 0.045],
    [3, [0.21, 1.38, 0.01], 0.05],
    [5, [0.36, 0.42, -0.03], 0.055],
    [6, [-0.1, 0.9, 0], 0.09],
    [8, [-0.108, 0.51, -0.01], 0.06],
    [7, [0.1, 0.9, 0], 0.09],
    [9, [0.108, 0.51, -0.01], 0.06],
    [8, [-0.108, 0.5, -0.01], 0.055],
    [10, [-0.115, 0.06, -0.03], 0.045],
    [9, [0.108, 0.5, -0.01], 0.055],
    [11, [0.115, 0.06, -0.03], 0.045],
    [0, [-0.14, 1.42, 0.01], 0.07],
    [0, [0.14, 1.42, 0.01], 0.07],
  ];

  /* ---------- submersibles ---------- */
  const beamM = () =>
    S({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: {},
      vertexShader: `varying vec2 vU;varying vec3 vP,vN;void main(){vU=uv;vec4 q=modelMatrix*vec4(position,1.);vP=q.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*q;}`,
      fragmentShader: `varying vec2 vU;varying vec3 vP,vN;void main(){float f=abs(dot(normalize(vN),normalize(cameraPosition-vP)));float n=texture2D(uWn,vP.xy*.18+uT*.012).r;float a=pow(clamp(vU.y,0.,1.),2.4)*pow(clamp(f,0.,1.),1.6)*(.45+n)*.22*exp(-length(vP-cameraPosition)*.035)*smoothstep(1.5,7.,length(vP-cameraPosition));gl_FragColor=vec4(vec3(.62,.88,1.)*a,1.);}`,
    });
  const glowT = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.18, 'rgba(210,240,255,.75)');
    g.addColorStop(0.5, 'rgba(120,200,255,.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  const glow = (p, s, c = 0xbfe6ff) => {
    const q = new T.Sprite(
      new T.SpriteMaterial({ map: glowT, blending: T.AdditiveBlending, depthWrite: false, transparent: true, color: c }),
    );
    q.position.copy(p);
    q.scale.setScalar(s);
    return q;
  };
  const beam = (g, p, len, r, rx, ry) => {
    const c = new T.ConeGeometry(r, len, 40, 1, true);
    c.translate(0, -len / 2, 0);
    c.rotateX(Math.PI / 2);
    const m = new T.Mesh(c, beamM());
    m.rotation.set(-rx, ry, 0, 'YXZ');
    m.position.copy(p);
    g.add(m);
    g.add(glow(p, 0.85));
  };
  const M = (col, spec = 0.5, glow = 0) => solid({ col, spec, glow, lamp: 0.5, side: T.DoubleSide }),
    add = (g, ge, m, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => {
      const q = new T.Mesh(ge, m);
      q.position.set(...p);
      q.rotation.set(...r);
      q.scale.set(...s);
      g.add(q);
      return q;
    };
  const box = (a, b, c) => new T.BoxGeometry(a, b, c),
    cyl = (a, b, h) => new T.CylinderGeometry(a, b, h, 32),
    P2 = Math.PI / 2;
  const sub = new T.Group();
  {
    const w = M([0.72, 0.74, 0.74]),
      y = M([0.8, 0.47, 0.05]),
      k = M([0.05, 0.055, 0.06], 0.3),
      me = M([0.32, 0.34, 0.36], 0.9);
    add(sub, new T.SphereGeometry(0.92, 48, 32), M([0.1, 0.16, 0.19], 1.6, 0.05), [0, 0.12, -1.05]);
    add(sub, new T.TorusGeometry(0.93, 0.055, 14, 60), me, [0, 0.12, -0.92]);
    add(sub, new T.TorusGeometry(0.3, 0.05, 12, 40), me, [0, 1.0, -1.0], [P2, 0, 0]);
    add(sub, cyl(0.28, 0.28, 0.12), w, [0, 1.05, -1]);
    add(sub, new T.CapsuleGeometry(0.62, 1.7, 14, 32), w, [0, 0.28, 0.55], [P2, 0, 0], [1.15, 1, 0.95]);
    add(sub, new T.CapsuleGeometry(0.34, 2.7, 12, 28), y, [-0.98, -0.5, 0.05], [P2, 0, 0]);
    add(sub, new T.CapsuleGeometry(0.34, 2.7, 12, 28), y, [0.98, -0.5, 0.05], [P2, 0, 0]);
    for (const z of [-0.8, 0.3, 1.2])
      for (const s of [-1, 1]) add(sub, box(0.09, 0.85, 0.12), me, [s * 0.72, -0.2, z], [0, 0, s * 0.55]);
    add(sub, box(0.12, 0.62, 0.75), y, [0, 1.0, 1.35], [-0.25, 0, 0]);
    for (const s of [-1, 1]) {
      add(sub, new T.TorusGeometry(0.27, 0.05, 12, 36), k, [s * 0.62, 0.35, 1.75]);
      add(sub, cyl(0.09, 0.05, 0.4), k, [s * 0.62, 0.35, 1.7], [P2, 0, 0]);
      for (let i = 0; i < 3; i++) add(sub, box(0.05, 0.46, 0.02), k, [s * 0.62, 0.35, 1.75], [0, 0.4, i * 2.09]);
    }
    add(sub, box(1.5, 0.05, 0.05), me, [0, 0.98, -1.35]);
    for (const s of [-0.7, -0.25, 0.25, 0.7]) {
      add(sub, cyl(0.085, 0.11, 0.16), k, [s, 0.98, -1.42], [P2, 0, 0]);
    }
    for (const s of [-1, 1]) {
      add(sub, cyl(0.045, 0.045, 0.8), me, [s * 0.55, -0.72, -1.35], [1.2, 0, s * 0.2]);
      add(sub, cyl(0.035, 0.035, 0.5), me, [s * 0.5, -0.72, -1.85], [1.9, 0, -s * 0.5]);
    }
    add(sub, new T.CapsuleGeometry(0.16, 0.3, 8, 16), k, [0, -0.12, -0.72]);
    add(sub, new T.SphereGeometry(0.13, 20, 16), M([0.35, 0.22, 0.16], 0.1, 0.25), [0, 0.25, -0.75]);
    for (const z of [-0.25, 0.35, 0.95, 1.35])
      add(sub, new T.TorusGeometry(0.655 - (z > 1 ? 0.05 : 0), 0.012, 8, 48), me, [0, 0.28, z], [0, 0, 0], [1.13, 0.97, 1]);
    for (const s of [-1, 1]) {
      for (const z of [0.0, 0.6]) {
        add(sub, new T.TorusGeometry(0.15, 0.032, 10, 28), me, [s * 0.7, 0.36, z], [0, P2, 0]);
        add(sub, new T.CircleGeometry(0.14, 24), M([0.75, 0.62, 0.38], 0, 1.1), [s * 0.715, 0.36, z], [0, s * P2, 0]);
      }
      sub.add(glow(V(s * 0.98, -0.12, -1.3), 0.42, s > 0 ? 0x22ff66 : 0xff2a22));
      add(sub, cyl(0.02, 0.02, 2.6), me, [s * 0.62, 0.93, 0.2], [P2, 0, 0]);
      for (const z of [-0.9, 0.2, 1.3]) add(sub, cyl(0.014, 0.014, 0.3), me, [s * 0.62, 0.8, z]);
      for (const z of [-1.1, 0, 1.1]) add(sub, new T.TorusGeometry(0.345, 0.014, 8, 32), k, [s * 0.98, -0.5, z]);
      add(sub, box(0.05, 0.05, 3.0), k, [s * 0.75, -0.92, 0.05]);
      add(sub, new T.TorusGeometry(0.2, 0.035, 10, 30), k, [s * 1.02, 0.55, 0.2], [P2, 0, 0]);
      for (let i = 0; i < 3; i++) add(sub, box(0.34, 0.015, 0.045), k, [s * 1.02, 0.55, 0.2], [0, i * 1.047, 0]);
    }
    add(sub, box(0.95, 0.03, 0.42), me, [0, -0.74, -1.45]);
    add(sub, box(0.95, 0.16, 0.02), me, [0, -0.67, -1.66]);
    add(sub, cyl(0.012, 0.012, 0.75), me, [0.12, 1.45, 1.25]);
    add(sub, cyl(0.2, 0.24, 0.16), k, [0, 1.0, 0.35]);
    add(sub, new T.TorusGeometry(0.13, 0.02, 8, 24), me, [0, 1.12, 0.35], [P2, 0, 0]);
    for (const s of [-0.7, 0.7]) beam(sub, V(s, 0.98, -1.52), 9, 1.5, 0.2, s * 0.12);
    sub.add(glow(V(0, 0.2, -1.1), 1.5, 0x3d6a72));
    sub.add(glow(V(0, 1.42, 1.5), 0.5, 0xff4433));
    scene.add(sub);
  }
  const far = sub.clone();
  far.scale.setScalar(0.85);
  scene.add(far);
  const torch = new T.Group();
  beam(torch, V(0, 0, 0), 6, 0.8, -0.1, 0);
  torch.children[1].scale.setScalar(0.34);
  diver.add(torch);
  const land = sub.clone();
  scene.add(land);
  const big = new T.Group();
  {
    const w = M([0.6, 0.63, 0.65]),
      d = M([0.09, 0.1, 0.12], 0.4),
      lit = M([0.9, 0.75, 0.45], 0, 1.6),
      pr = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      pr.push(
        new T.Vector2(
          1.75 *
            Math.pow(Math.sin(Math.PI * Math.min(1, 0.02 + t * 0.98)), 0.42) *
            (t > 0.7 ? 1 - Math.pow((t - 0.7) / 0.3, 2) * 0.55 : 1),
          (t - 0.5) * 15,
        ),
      );
    }
    add(big, new T.LatheGeometry(pr, 56), w, [0, 0, 0], [P2, 0, 0]);
    add(big, new T.CapsuleGeometry(0.62, 2.1, 12, 28), w, [0, 1.95, -1.2], [P2, 0, 0], [1, 1, 1.5]);
    add(big, box(0.1, 2.6, 1.5), d, [0, 0.9, 6.6], [-0.2, 0, 0]);
    add(big, box(4.6, 0.1, 1.3), d, [0, 0, 6.5]);
    add(big, cyl(1.0, 1.0, 0.5), d, [0, 0, 7.6], [P2, 0, 0]);
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        add(big, new T.TorusGeometry(0.27, 0.055, 10, 28), d, [s * 1.66, 0.35, -4.4 + i * 1.25], [0, P2, 0]);
        add(big, new T.CircleGeometry(0.24, 24), lit, [s * 1.72, 0.35, -4.4 + i * 1.25], [0, s * P2, 0]);
        big.add(glow(V(s * 1.8, 0.35, -4.4 + i * 1.25), 0.9, 0x8a6a35));
      }
    for (const s of [-1, 1]) {
      add(big, new T.CapsuleGeometry(0.3, 8, 8, 20), d, [s * 1.2, -1.6, 0], [P2, 0, 0]);
      beam(big, V(s * 0.8, -0.6, -7.1), 20, 3.6, 0.12, s * 0.08);
    }
    scene.add(big);
  }

  /* ---------- particles and bubbles ---------- */
  const pts = (n, sz, vs, fs, blend) => {
    const g = new T.BufferGeometry(),
      p = new Float32Array(n * 3),
      s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p[i * 3] = rnd();
      p[i * 3 + 1] = rnd();
      p[i * 3 + 2] = rnd();
      s[i] = rnd();
    }
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('aS', new T.BufferAttribute(s, 1));
    const m = new T.Points(
      g,
      S({
        transparent: true,
        depthWrite: false,
        blending: blend,
        uniforms: { uH: { value: 800 }, uO: { value: V(0, 0, 0) } },
        vertexShader: 'attribute float aS;varying float vA,vS;uniform float uH;uniform vec3 uO;' + vs,
        fragmentShader: 'varying float vA,vS;' + fs,
      }),
    );
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const snow = pts(
    small ? 500 : 1100,
    1,
    `void main(){vec3 b=vec3(16.,9.,16.);vec3 p=mod(position*b+vec3(sin(uT*.13+aS*9.)*.6,-uT*.035*(aS+.3),uT*.05)-cameraPosition,b)-b*.5+cameraPosition;vec4 q=viewMatrix*vec4(p,1.);float z=-q.z;vA=p.y<-.12?smoothstep(.35,1.2,z)*smoothstep(8.,3.,z)*(.12+.5*aS*aS):0.;vS=aS;gl_PointSize=uH*(.0035+.009*pow(aS,6.)+.010*smoothstep(1.8,.4,z))/z;gl_Position=projectionMatrix*q;}`,
    `void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,r)*vA*.55;gl_FragColor=vec4((sunAt(cameraPosition.y)*.55+scat(vec3(0.,1.,0.),cameraPosition.y)*1.5+vec3(.025,.05,.06)*smoothstep(-10.,-40.,cameraPosition.y)+vec3(.12,.75,.95)*step(.80,vS)*(.6+.6*sin(uT*2.+vS*90.))*smoothstep(-45.,-80.,cameraPosition.y))*a,1.);}`,
    T.AdditiveBlending,
  );
  const bub = pts(
    150,
    1,
    `void main(){float c=floor(position.x*3.)/3.;float t=fract(uT*.16+c+position.z*.07);vec3 p=uO+vec3((position.y-.5)*(.12+t*1.1)+sin(uT*5.+aS*40.)*.04*t,t*4.6+aS*.35*t,(position.z-.5)*(.12+t*1.1)+t*.5);vec4 q=viewMatrix*vec4(p,1.);vA=p.y<-.03?smoothstep(0.,.03,t)*smoothstep(1.,.8,t):0.;vS=aS;gl_PointSize=uH*(.02+.085*pow(aS,3.))*(.55+t*.8)/max(-q.z,.4);gl_Position=projectionMatrix*q;}`,
    `void main(){vec2 u=gl_PointCoord*2.-1.;u.y*=-1.15;float r=length(u);if(r>1.)discard;float rim=pow(r,5.)*(1.-smoothstep(.93,1.,r)),h=smoothstep(.38,.0,length(u-vec2(.32,.42)))+.45*smoothstep(.3,0.,length(u+vec2(.3,.5)));vec3 c=scat(vec3(0.,1.,0.),cameraPosition.y)*(1.3+u.y*.8)+h*1.3*sunAt(cameraPosition.y);float a=(rim*.75+h*.75+.06)*vA;gl_FragColor=vec4(c*a,a);}`,
    T.CustomBlending,
  );
  bub.material.blendSrc = T.OneFactor;
  bub.material.blendDst = T.OneMinusSrcAlphaFactor;
  const glass = pts(
    16,
    1,
    `void main(){vec3 b=vec3(9.,7.,8.);vec3 p=mod(position*b+vec3(sin(uT*.3+aS*20.)*.4,uT*.13*(.5+aS),0.)-cameraPosition,b)-b*.5+cameraPosition;vec4 q=viewMatrix*vec4(p,1.);vA=p.y<-.2?smoothstep(1.,2.2,-q.z)*smoothstep(4.4,3.,-q.z)*.8:0.;vS=aS;gl_PointSize=uH*(.05+.10*aS)/max(-q.z,.5);gl_Position=projectionMatrix*q;}`,
    bub.material.fragmentShader.slice(LIB.length + 'varying float vA,vS;'.length),
    T.CustomBlending,
  );
  glass.material.blendSrc = T.OneFactor;
  glass.material.blendDst = T.OneMinusSrcAlphaFactor;

  /* ---------- lens: waterline, light shafts, glass logo, grade ---------- */
  await Promise.race([document.fonts.load('600 200px Jost'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const logo = (() => {
    const mk = (b) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#000';
      x.fillRect(0, 0, 1024, 512);
      x.fillStyle = '#fff';
      x.font = '600 380px Jost,Futura,"Century Gothic",sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'alphabetic';
      if ('letterSpacing' in x) x.letterSpacing = '18px';
      x.fillText('GSR', 521, 392);
      return x.getImageData(0, 0, 1024, 512);
    };
    const a = mk(),
      n = 1024 * 512,
      f = new Float32Array(n);
    for (let i = 0; i < n; i++) f[i] = a.data[i * 4] / 255;
    const bl = (s, r) => {
      let q = Float32Array.from(s),
        t = new Float32Array(n);
      for (let k = 0; k < 3; k++) {
        for (let y = 0; y < 512; y++) {
          let m = 0;
          for (let x = -r; x < 1024 + r; x++) {
            if (x + r < 1024) m += q[y * 1024 + x + r];
            if (x - r - 1 >= 0) m -= q[y * 1024 + x - r - 1];
            if (x >= 0 && x < 1024) t[y * 1024 + x] = m / (2 * r + 1);
          }
        }
        for (let x = 0; x < 1024; x++) {
          let m = 0;
          for (let y = -r; y < 512 + r; y++) {
            if (y + r < 512) m += t[(y + r) * 1024 + x];
            if (y - r - 1 >= 0) m -= t[(y - r - 1) * 1024 + x];
            if (y >= 0 && y < 512) q[y * 1024 + x] = m / (2 * r + 1);
          }
        }
      }
      return q;
    };
    const s1 = bl(f, 1),
      s2 = bl(f, 8),
      s3 = bl(f, 30),
      d = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      d[i * 4] = s1[i] * 255;
      d[i * 4 + 1] = s2[i] * 255;
      d[i * 4 + 2] = s3[i] * 255;
      d[i * 4 + 3] = 255;
    }
    const t = new T.DataTexture(d, 1024, 512);
    t.flipY = true;
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  })();
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: small ? 2 : 4 });
  const PU = {
    ...U,
    tex: { value: rt.texture },
    uLogo: { value: logo },
    uA: { value: 1 },
    uLg: { value: 1 },
    uZ: { value: 1 },
    uLoad: { value: 0 },
    uInv: { value: new T.Matrix4() },
    uCp: { value: V(0, 0, 0) },
    uSun: { value: new T.Vector3() },
    uM: { value: new T.Vector3(0, 0, 0) },
    uMob: { value: 1 },
  };
  const post = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: PU,
      depthTest: false,
      vertexShader: `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:
        LIB.replace(/cameraPosition/g, 'uCp').replace('uniform float uT;', 'uniform float uT;uniform vec3 uCp;') +
        `
varying vec2 u;uniform sampler2D tex,uLogo;uniform float uA,uLg,uZ,uLoad,uMob;uniform mat4 uInv;uniform vec3 uSun,uM;
float line(vec2 q){vec4 a=uInv*vec4(q*2.-1.,-1.,1.);vec3 p=a.xyz/a.w;return p.y-waveH(p.xz);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 c=u-.5,s=vec2(uA,1.);float w=line(u),und=smoothstep(.002,-.002,w);
 vec2 q=u+und*vec2(sin(u.y*13.+uT*.9),cos(u.x*11.+uT*.8))*.0011;
 float wl=exp(-abs(w)*160.);q.y+=wl*.02*sign(w);
 vec2 m=(u-uM.xy)*s;float md=length(m);q-=normalize(m+1e-5)/s*sin(md*70.-uT*7.)*exp(-md*16.)*.0035*uM.z;
 vec2 lc=c*s/uMob;float ld=length(lc),ring=0.;
 for(int i=0;i<4;i++){float ph=fract(uT*.075+float(i)*.25),r=.30+ph*.75,k=exp(-pow((ld-r)*(38.-ph*18.),2.))*(1.-ph)*smoothstep(0.,.12,ph);ring+=k*sin((ld-r)*130.);}
 q-=lc/max(ld,.01)*ring*.009*uLg;
 vec2 lu=lc/uZ*vec2(1.,2.)/1.02+.5;vec3 L=vec3(0.);vec2 g=vec2(0.);if(lu.x>.002&&lu.x<.998&&lu.y>.002&&lu.y<.998){L=texture2D(uLogo,lu).rgb;vec2 e=vec2(1./1024.,1./512.)*2.;g=vec2(texture2D(uLogo,lu+vec2(e.x,0.)).g-texture2D(uLogo,lu-vec2(e.x,0.)).g,texture2D(uLogo,lu+vec2(0.,e.y)).g-texture2D(uLogo,lu-vec2(0.,e.y)).g);}
 float gm=L.r*uLg;vec2 wob=(texture2D(uWn,lc*.9+uT*.012).xy-.5);q+=gm*(-g*.95+wob*.012-lc*.10)/s;
 vec3 o;float ca=.0009+.004*dot(c,c)+gm*.0016;o.r=texture2D(tex,q+c*ca).r;o.g=texture2D(tex,q).g;o.b=texture2D(tex,q-c*ca).b;
 if(uSun.z>0.){vec2 d=(u-uSun.xy)*s;float an=atan(d.x,-d.y),r=length(d);float f=texture2D(uWn,vec2(an*.55+uT*.004,.13+uT*.006)).r*texture2D(uWn,vec2(an*1.4-uT*.007,.61)).g;f=smoothstep(.20,.55,f);
  o+=und*f*vec3(.35,.75,.78)*uSun.z*exp(-r*1.15)*smoothstep(0.,.25,r)*.62;}
 o=mix(o,o*.55+vec3(.02,.10,.11),smoothstep(.010,.0,abs(w+.006))*.55);o+=vec3(.75,.95,.95)*exp(-abs(w-.0015)*900.)*.35;
 o*=1.-uLg*.34*L.b*(1.-L.r);
 vec3 N=normalize(vec3(-g*7.,1.));float hi=pow(max(dot(N,normalize(vec3(-.45,.75,.55))),0.),9.),lo=pow(max(dot(N,normalize(vec3(.6,-.6,.55))),0.),12.),ed=smoothstep(.0,.16,length(g));
 float lev=smoothstep(.012,-.012,(lu.y-.23)-uLoad*.56-.008*sin(lu.x*26.+uT*2.));vec3 gl=o*(1.12)+vec3(.13,.17,.17)+lev*vec3(.12,.19,.18);gl*=1.-.38*ed*(1.-hi);gl+=hi*vec3(1.15,1.12,1.05)*ed*1.25+lo*vec3(.5,.85,.9)*ed*.75;o=mix(o,gl,gm);
 o+=ring*.045*uLg*vec3(.9,1.,1.);
 o*=1.02;o=aces(o);o=pow(o,vec3(1./2.2));o=mix(vec3(dot(o,vec3(.3,.59,.11))),o,1.04);
 o*=1.-dot(c,c)*.42;o+=(hash(gl_FragCoord.xy+fract(uT)*91.)-.5)*.032;gl_FragColor=vec4(o,1.);}`,
    }),
  );
  post.frustumCulled = false;
  const ps = new T.Scene();
  ps.add(post);
  const pc = new T.Camera();

  /* ---------- journey ---------- */
  const gy = (z) => floorY(0, z),
    K = [
      /* t, camera, look, diver */ [0, [1.35, gy(30) + 1.35, 30], [-0.15, 2.05, 14], [0, 0, 24]],
      [0.022, [1.35, gy(30) + 1.35, 29.9], [-0.15, 2.05, 14], [0, 0, 24]],
      [0.1, [1.7, 2.55, 25], [-0.1, 1.75, 10], [0, 0, 18.6]],
      [0.17, [1.8, 1.85, 19], [-0.1, 0.95, 5], [0, 0, 13]],
      [0.225, [1.6, 1.05, 14.2], [-0.1, 0.35, 3], [0, 0, 8.9]],
      [0.258, [1.25, 0.03, 10.6], [-0.1, -0.35, 2], [0, -0.72, 6.0]],
      [0.3, [1.1, -0.62, 7.0], [-0.1, -1.05, 0], [-0.05, -1.15, 2.4]],
      [0.36, [1.2, -1.35, 0.3], [-0.2, -1.7, -6], [-0.1, -1.75, -4.4]],
      [0.44, [1.6, -1.7, -11], [-0.3, -1.95, -16.5], [-0.2, -1.95, -15.4]],
      [0.52, [2.6, -2.9, -21.5], [-0.4, -3.0, -25.5], [-0.2, -2.75, -24.6]],
      [0.6, [2.7, -5.0, -34], [-1.4, -5.1, -37.6], [-0.3, -4.75, -36.2]],
      [0.68, [1.6, -7.0, -45.5], [-0.9, -7.0, -52], [-0.1, -6.7, -49.5]],
      [0.75, [-1.6, -7.4, -58], [0.5, -9.4, -66], [0.2, -9.0, -63.2]],
      [0.82, [-2.2, -19.7, -68.8], [0.5, -20.6, -77], [-1.2, -20.6, -73.6]],
      [0.885, [-1.8, -42.4, -78.3], [0.3, -43.2, -87], [-1.4, -43.2, -82.4]],
      [0.945, [-1.3, -70.5, -87.7], [0.4, -71.2, -96], [-1.2, -71.3, -91.8]],
      [1, [-1.7, -99, -96.3], [0.6, -99.7, -105], [-1.4, -99.8, -100.4]],
    ];
  const curve = (i) => {
    const n = K.length;
    return (t) => {
      let k = 0;
      while (k < n - 2 && t > K[k + 1][0]) k++;
      const a = K[k],
        b = K[k + 1],
        h = b[0] - a[0],
        s = Math.min(1, Math.max(0, (t - a[0]) / h)),
        o = [0, 0, 0],
        m = (j, c) => {
          if (j === 0 || j === n - 1) return 0;
          const p = (K[j][i][c] - K[j - 1][i][c]) / (K[j][0] - K[j - 1][0]),
            q = (K[j + 1][i][c] - K[j][i][c]) / (K[j + 1][0] - K[j][0]);
          return p * q <= 0 ? 0 : (2 * p * q) / (p + q);
        };
      for (let c = 0; c < 3; c++) {
        const s2 = s * s,
          s3 = s2 * s;
        o[c] =
          (2 * s3 - 3 * s2 + 1) * a[i][c] +
          (s3 - 2 * s2 + s) * h * m(k, c) +
          (3 * s2 - 2 * s3) * b[i][c] +
          (s3 - s2) * h * m(k + 1, c);
      }
      return o;
    };
  };
  const cP = curve(1),
    cL = curve(2),
    cD = curve(3);
  let mx = 0,
    my = 0,
    sx = 0,
    sy = 0,
    mp = 0;
  const onMove = (e) => {
    mx = e.clientX / innerWidth - 0.5;
    my = e.clientY / innerHeight - 0.5;
    PU.uM.value.x = mx + 0.5;
    PU.uM.value.y = 0.5 - my;
    mp = 1;
  };
  addEventListener('pointermove', onMove, { passive: true });
  const lk = V(0, 0, 0),
    e3 = new T.Euler();
  const KA = [
    [0, -1.7, -99, -96.3, 0.6, -99.7, -105],
    [0.16, -1.2, -72, -88, 0.5, -66, -97],
    [0.32, -0.3, -38, -76.5, 0.5, -28, -86],
    [0.44, 0, -12.5, -67.5, 0.4, -6, -78],
    [0.53, 0.2, -3.2, -56, 0.5, -1.2, -67],
    [0.6, 0.6, 0.55, -45, 1.5, 0.9, -60],
    [0.74, 1.4, 3.0, -14, 3, 2.4, -40],
    [0.88, 1.7, 3.3, 16, 2, 2.3, -10],
    [1, 1.75, gy0(29.5) + 1.55, 29.5, 1.1, 2.35, 12],
  ];
  const pathA = slopePath(KA);
  const DAY = V(0.3046, 0.3225, -0.8961),
    DUSK = V(0.2, 0.085, -0.976).normalize();
  let scale = 1;
  const size = () => {
    const w = innerWidth,
      h = innerHeight,
      p = Math.min(devicePixelRatio || 1, small ? 1.3 : 1.5) * scale;
    R.setPixelRatio(p);
    R.setSize(w, h, false);
    rt.setSize(Math.round(w * p), Math.round(h * p));
    cam.aspect = w / h;
    cam.fov = w < h ? 70 : 50;
    cam.updateProjectionMatrix();
    PU.uA.value = w / h;
    PU.uMob.value = Math.min(1, w / h / 1.12);
    for (const m of [snow, bub, glass]) m.material.uniforms.uH.value = h * p;
  };
  addEventListener('resize', size);
  size();
  const GG = 0.27;
  const inC = V(0, 0.012, 0),
    inL = V(0, 0.012, -10);
  const at19 = V(-0.35, 0, 19.2);
  function frame(S, time, v = 1) {
    const P = Math.min(1, S),
      u = Math.max(0, S - 1),
      t = Math.max(0, (P - GG) / (1 - GG)),
      gp = Math.min(1, P / GG);
    U.uT.value = time;
    let c = cP(t),
      l = cL(t);
    if (gp < 1) {
      const q = key(GC, gp);
      c = q.slice(0, 3);
      l = q.slice(3);
    }
    if (u > 0) {
      const q = pathA(u);
      c = q.slice(0, 3);
      l = q.slice(3);
    }
    const dusk = sst(0.36, 0.6, u);
    U.uBlue.value = sst(0.285, 0.4, t);
    U.uDusk.value = dusk;
    U.uSUN.value.lerpVectors(DAY, DUSK, dusk).normalize();
    const d = cD(t),
      d2 = cD(Math.min(1, t + 0.012)),
      d0 = cD(Math.max(0, t - 0.012));
    const k = still ? 0 : 1,
      par = sst(0.9, 1, v);
    cam.position.set(
      c[0] + sx * 0.35 * par,
      c[1] - sy * 0.18 * par * (c[1] < -0.6 || c[1] > 1.2 ? 1 : 0) + k * Math.sin(time * 0.5) * 0.03 * sst(0.32, 0.38, t),
      c[2],
    );
    lk.set(l[0] + sx * 0.9 * par, l[1] - sy * 0.5 * par, l[2]);
    if (v < 1) {
      const e = sst(0.05, 1, v),
        ey = 1 - Math.pow(1 - e, 1.7);
      tmp.copy(cam.position);
      cam.position.set(tmp.x * e + 1.5 * Math.sin(e * Math.PI), mix(inC.y, tmp.y, ey), mix(inC.z, tmp.z, e));
      lk.lerpVectors(inL, lk, e);
    }
    cam.lookAt(lk);
    cam.rotateZ(k * Math.sin(time * 0.37) * 0.006);
    cam.updateMatrixWorld();
    surf.position.set(cam.position.x, 0, cam.position.z);
    bg.position.copy(cam.position);
    isleA.visible = isleB.visible = homeP.visible = cam.position.y > -0.35;
    const sw = sst(0.228, 0.275, t),
      dist = 24 - d[2],
      ww = sst(0, 0.9, dist) * (1 - sw),
      low = pose(dist * 4.62 + 0.0, ww, sw, still ? 0 : time),
      yg = floorY(0, Math.max(d[2], 5)) - low - 0.012;
    fin.value = sst(0.222, 0.236, t);
    const vx = d2[0] - d0[0],
      vy = d2[1] - d0[1],
      vz = d2[2] - d0[2],
      hz = Math.hypot(vx, vz),
      mv = hz > 1e-3 ? 1 : 0;
    diver.position.set(d[0], mix(yg, d[1], sst(0.232, 0.268, t)) + k * sw * Math.sin(time * 0.8) * 0.03, d[2]);
    e3.set(
      sw * (Math.max(-0.42, Math.atan2(vy, hz || 1) * 0.62) + k * Math.sin(time * 0.6) * 0.03),
      mv ? Math.atan2(-vx, -vz) : 0,
      k * sw * Math.sin(time * 0.45) * 0.07,
      'YXZ',
    );
    diver.quaternion.setFromEuler(e3);
    dm.position.set(0, 0, 0);
    diver.updateMatrixWorld();
    GW[0] = GW[1] = GW[2] = 1;
    suitU.value = regU.value = 1;
    suitM.visible = false;
    if (gp < 1) gear(gp, still ? 0 : time);
    const home = u > 0.5;
    if (home) {
      const lo2 = pose(0, 0, 0, still ? 0 : time, { yaw: 0.12 * Math.sin(time * 0.25) });
      fin.value = 0;
      diver.position.set(at19.x, floorY(at19.x, at19.z) - lo2 - 0.012, at19.z);
      diver.rotation.set(0, -0.12, 0, 'YXZ');
      diver.updateMatrixWorld();
    }
    dm.material.uniforms.uLamp.value = 0.3 + 1.6 * sst(18, 60, -d[1]);
    torch.visible = t > 0.79 && !home;
    torch.position.set(0.35, 0.78, -0.09).applyMatrix4(BM[5]);
    DV.value.set(diver.position.x, diver.position.y - 1.1, diver.position.z);
    CAPS.forEach(([b, p, r], i) => {
      tmp
        .set(...p)
        .applyMatrix4((i === 2 || i === 3) && GW[0] < 1 ? GM[0] : BM[b])
        .applyMatrix4(diver.matrixWorld);
      shad.value[i].set(tmp.x, tmp.y, tmp.z, r);
    });
    if (gp < 1) {
      const f = GW[0] < 1 ? GM[0] : BM[0],
        q = GW[2] < 1 ? GM[2] : BM[5];
      [
        [f, [0, 1.0, 0], 0.13],
        [f, [0, 1.36, 0.02], 0.14],
        [q, [0.372, 0.88, -0.03], 0.035],
        [q, [0.372, 0.38, -0.03], 0.05],
      ].forEach(([m, p, R0], i) => {
        tmp
          .set(...p)
          .applyMatrix4(m)
          .applyMatrix4(diver.matrixWorld);
        shad.value[20 + i].set(tmp.x, tmp.y, tmp.z, R0);
      });
    } else for (let i = 20; i < 24; i++) shad.value[i].set(0, -99, 0, 0.1);
    JT = u > 0 ? 0.86 - u * 0.5 : t;
    for (const q of big3) {
      const a = q.path(time + 40),
        b = q.path(time + 40.4);
      q.m.position.set(a[0], a[1], a[2]);
      const X = b[0] - a[0],
        Z = b[2] - a[2];
      q.m.rotation.set(
        a[4] != null ? 0.03 : Math.atan2(b[1] - a[1], Math.hypot(X, Z)) * 0.7,
        a[4] ?? Math.atan2(-X, -Z),
        a[3],
        'YXZ',
      );
    }
    bub.visible = t > 0.262 && !home;
    tmp.set(0, 1.59, -0.17).applyMatrix4(BM[1]).applyMatrix4(diver.matrixWorld);
    bub.material.uniforms.uO.value.copy(tmp);
    swim(time + 40);
    for (const j of jel) j.q.position.y = j.y + Math.sin(time * 0.4 + j.p) * 0.35;
    const g = time * 0.12;
    far.position.set(13 - t * 8 + Math.sin(g) * 0.6, -10.5 + Math.sin(g * 1.7) * 0.2, -82);
    far.rotation.set(0, 1.25, 0);
    far.visible = t > 0.6 && t < 0.87;
    sub.position.set(
      6.4 - sst(0.8, 0.93, t) * 2.2 + Math.sin(g) * 0.4,
      -23.5 - sst(0.8, 0.92, t) * 29 + Math.sin(g * 1.9) * 0.15,
      -82 - sst(0.8, 0.92, t) * 9,
    );
    sub.rotation.set(0.04 * Math.sin(g * 2), 2.15 + 0.08 * Math.sin(g), 0.03 * Math.sin(g * 1.4));
    sub.visible = (t > 0.7 && t < 0.97) || (u > 0.1 && u < 0.5);
    if (u > 0.1) sub.position.set(5.5, -52, -91);
    land.position.set(3.0 + Math.sin(g * 0.8) * 0.3, -98.6 + Math.sin(g * 1.6) * 0.12, -106.5);
    land.rotation.set(0.03 * Math.sin(g * 2), 2.35 + 0.06 * Math.sin(g), 0);
    land.visible = t > 0.93 && u < 0.4;
    big.position.set(-15 + (t - 0.85) * 34 + Math.sin(g * 0.5), -73.5, -112);
    big.rotation.y = -1.15;
    big.visible = t > 0.86 && u < 0.5;
    PU.uInv.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
    PU.uCp.value.copy(cam.position);
    tmp.set(0.24, 0.9, -0.36).multiplyScalar(60).add(cam.position).project(cam);
    PU.uSun.value.set(tmp.x * 0.5 + 0.5, Math.max(1.12, Math.min(2, tmp.y * 0.5 + 0.5)), Math.exp(Math.min(0, c[1]) * 0.07));
    const lz = sst(0, 0.42, v);
    PU.uZ.value = 1 + Math.pow(lz, 2.2) * 7;
    PU.uLg.value = 1 - sst(0.12, 0.36, v);
    const diverProj = new T.Vector3(d[0], d[1] + 0.95, d[2]).project(cam);
    onFrame({
      S,
      v,
      g: gp,
      t,
      u,
      diverScreen: {
        x: (diverProj.x * 0.5 + 0.5) * window.innerWidth,
        y: (-diverProj.y * 0.5 + 0.5) * window.innerHeight,
        inFront: diverProj.z < 1,
      },
      depth: t > 0.27 ? Math.max(0, Math.round(u > 0 ? -c[1] : -d[1])) : 0,
      title: 1 - sst(0.02, 0.18, v),
      hint: sst(0.93, 1, v) * (1 - sst(0.02, 0.1, gp)),
      caption: captionAt(gp, t, u),
    });
    R.setRenderTarget(rt);
    R.render(scene, cam);
    R.setRenderTarget(null);
    R.render(ps, pc);
  }
  /* ---------- loop and public controls ---------- */
  let target = 0,
    intro = playIntro ? 0 : 1,
    hold = 0,
    t = 0,
    last = 0,
    acc = 0,
    cnt = 0,
    lo = 0,
    running = true;
  let resize = false;
  const tick = (ms) => {
    if (!running) return;
    if (resize) {
      resize = false;
      size();
    }
    const dt = Math.min(0.1, (ms - last) / 1000);
    last = ms;
    const e = 1 - Math.exp(-dt * 5.5),
      moving = target > 0.002;
    t += ((intro < 0.97 ? 0 : target) - t) * e;
    if (lo >= 1 && intro < 1) {
      hold += dt * (moving ? 3 : 1);
      if (hold > 1.5) intro = still ? 1 : Math.min(1, intro + dt * (moving ? 0.5 : 0.21));
    }
    sx += (mx - sx) * e * 0.5;
    sy += (my - sy) * e * 0.5;
    mp *= Math.exp(-dt * 1.6);
    PU.uM.value.z = mp;
    lo = intro >= 1 ? 1 : Math.min(1, lo + dt * 0.55);
    PU.uLoad.value = lo;
    frame(t, still ? 12 : ms / 1000, intro);
    /* step the resolution down on slower machines */
    acc += dt;
    if (++cnt === 45) {
      const f = acc / cnt;
      if (f > 0.026 && scale > 0.5) {
        scale *= 0.82;
        resize = true;
      }
      acc = cnt = 0;
    }
  };
  if (!manual) R.setAnimationLoop(tick);
  return {
    /** 0..1 is the dive, 1..2 is the ascent to the sunset beach */
    setTarget(v) {
      target = Math.min(2, Math.max(0, v));
    },
    /** jump there without easing, used behind the page transition */
    snap(v) {
      target = t = Math.min(2, Math.max(0, v));
      intro = 1;
      frame(t, still ? 12 : last / 1000, 1);
    },
    skipIntro() {
      intro = 1;
    },
    still(S, time, v = 1) {
      PU.uLoad.value = 1;
      frame(S, time, v);
    },
    dispose() {
      running = false;
      R.setAnimationLoop(null);
      removeEventListener('resize', size);
      removeEventListener('pointermove', onMove);
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      });
      rt.dispose();
      R.dispose();
    },
  };
}
