/* Shared water optics: waves, sky, underwater scattering, light loss with depth and caustics.
   Every material in the scene starts with this block, so all of them agree on the light. */
export const LIB = `
uniform float uT;uniform vec3 uDv;uniform samplerCube uSky;uniform sampler2D uWn;
uniform vec3 uSUN;uniform float uDusk,uBlue;
#define SUN uSUN
vec3 duskT(vec3 o){return mix(o,o*vec3(.60,.33,.27),uDusk);}
const vec3 SUNW=vec3(.24,.90,-.36);
float waveH(vec2 p){return .022*sin(p.x*.9+uT*1.1)+.016*sin(p.y*1.3-p.x*.5+uT*1.4)+.010*sin(p.x*2.3+p.y*1.7-uT*1.9)+.006*sin(p.y*4.1-p.x*2.2+uT*2.7)+smoothstep(1.,11.,p.y)*(.055*sin(uT*.62+p.x*.11)+.17*exp(-pow(p.y-12.,2.)*.045)*pow(max(sin(p.y*.72-uT*.95+.5*sin(p.x*.13)+.25*sin(p.x*.41)),0.),7.));}
vec3 skyc(vec3 d){d.y=max(d.y,0.)*.93+.055;d=normalize(d);vec3 c=texture(uSky,vec3(-d.x,d.y,d.z)).rgb;
  float s=max(dot(d,SUN),0.);c=mix(c,c*vec3(.72,.93,1.05),exp(-d.y*7.));vec3 day=c*1.15+vec3(1.,.93,.8)*(pow(s,900.)*22.+pow(s,24.)*.28);
  if(uDusk<.001)return day;float y=clamp((d.y-.05)/.95,0.,1.),cl=smoothstep(.16,.8,dot(c,vec3(.34)))*smoothstep(.02,.10,y);
  vec3 g=mix(vec3(1.05,.40,.12),vec3(.60,.20,.25),smoothstep(.0,.20,y));g=mix(g,vec3(.115,.105,.25),smoothstep(.14,.55,y));
  vec3 k=mix(vec3(1.5,.62,.26),vec3(.62,.25,.33),smoothstep(.06,.42,y));vec3 q=mix(g,k,cl*.62)+vec3(1.,.50,.18)*(pow(s,2600.)*26.+pow(s,160.)*1.1+pow(s,9.)*.38);
  return mix(day,q,uDusk);}
vec3 scat(vec3 d,float y){float h=max(-y,0.);vec3 a=mix(vec3(.016,.27,.37),vec3(.006,.105,.235),smoothstep(0.,10.,h));a=mix(a,vec3(.002,.030,.072),smoothstep(9.,32.,h));a=mix(a,vec3(.0011,.0135,.036),smoothstep(34.,92.,h));
  a=mix(a,a*vec3(.42,.74,1.20),uBlue);
  float s=max(dot(d,SUNW),0.);return a*(mix(.30,2.1,pow(d.y*.5+.5,2.))+1.25*pow(s,5.)*exp(-h*.05));}
vec3 sunAt(float y){float h=max(-y,0.);return vec3(1.,.97,.9)*exp(-h*vec3(.135,.036,.024));}
vec3 fogw(vec3 c,vec3 p){vec3 v=p-cameraPosition;float l=length(v);vec3 d=v/l;return c*exp(-l*vec3(.105,.043,.036))+scat(d,mix(cameraPosition.y,p.y,.3*exp(-l*.05)))*(1.-exp(-l*vec3(.062,.056,.05)));}
float caus(vec3 p){vec2 q=p.xz+SUNW.xz/SUNW.y*-p.y;vec2 a=texture2D(uWn,q*.075+uT*vec2(.011,.007)).xy,b=texture2D(uWn,q*.105-uT*vec2(.009,.012)+.4).xy;
  vec2 e=a+b-1.;float r=1.-min(1.,abs(e.x+e.y*.6)*3.2),s=1.-min(1.,abs(e.y-e.x*.5)*3.6);return (pow(r,4.)+pow(s,5.)*.8)*exp(p.y*.085);}
`;
