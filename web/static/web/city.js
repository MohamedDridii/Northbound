// Manhattan from the city's own 3D building model and aerial photography, lit by one sky model.
import * as T from 'three';import {facades} from './facades.js';
const v3=(x,y,z)=>new T.Vector3(x,y,z), lerp=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const EXT=8000, HX=2700, HZ0=-7000, HZ1=6800, LO=12000; // half size of the baked ground / height maps, metres

// time of day: sun azimuth, elevation, sun colour, zenith, horizon, night, exposure
const TOD=[
 [ 98, 9,[6.6,3.7,2.1],[.10,.22,.46],[.78,.62,.54],.16,1.0],   // 0 dawn
 [122,32,[7.0,6.1,5.0],[.075,.20,.50],[.50,.64,.80],0,.80],    // 1 morning
 [214,46,[7.0,6.5,5.8],[.06,.18,.48],[.44,.59,.80],0,.78],     // 2 midday
 [262,14,[7.2,4.5,2.6],[.075,.19,.46],[.72,.57,.46],.12,.98],  // 3 golden
 [270, 4,[1.7,.66,.36],[.012,.052,.19],[.30,.25,.31],.86,1.2],// 4 dusk
 [160,42,[.12,.18,.34],[.005,.012,.036],[.045,.062,.125],1,1.3]];// 5 night
export function sky(t){
  const i=Math.min(TOD.length-2,Math.max(0,Math.floor(t))),f=ss(0,1,t-i),a=TOD[i],b=TOD[i+1],m=(p,q)=>Array.isArray(p)?p.map((x,k)=>lerp(x,q[k],f)):lerp(p,q,f);
  return a.map((x,k)=>m(x,b[k]));
}
const COMMON=`
uniform vec3 uSun,uSunC,uTop,uHor;uniform float uNight,uTime,uFog,uTint;uniform highp sampler2DShadow uSh;uniform sampler2D uH,uG,uHi,uLo;uniform mat4 uShM;
#define EXT ${EXT}.
vec3 sky(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHor,uTop,pow(clamp(h*1.55,0.,1.),.52));
 float s=max(dot(normalize(vec3(d.x,max(d.y,.0),d.z)),uSun),0.);
 vec2 az=normalize(uSun.xz+1e-4);float w=max(dot(normalize(d.xz+1e-4),az),0.);c+=uSunC*vec3(1.,.62,.38)*.20*exp(-h*8.)*(.18+.82*w*w)*max(0.,1.-uSun.y*2.6)*(1.-smoothstep(.9,1.,uNight));
 float lo=smoothstep(.34,.05,uSun.y)*(1.-smoothstep(.9,1.,uNight));c*=mix(vec3(1.),mix(vec3(.62,.74,1.10),vec3(1.10,.96,.86),w),lo*.75);
 return c+uSunC*(.05*pow(s,5.)+.09*pow(s,48.)+lo*.12*pow(s,160.));}
float shadow(vec3 p,vec3 n){vec4 q=uShM*vec4(p+n*4.,1.);vec3 c=q.xyz*.5+.5;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
 float s=2.5*(texture(uSh,vec3(c.xy+.00014,c.z-.0009))+texture(uSh,vec3(c.xy-.00014,c.z-.0009)));
 vec2 e=smoothstep(.5,.44,abs(c.xy-.5));return mix(1.,s/5.,e.x*e.y);}
vec2 guv(vec2 p){return p/(2.*EXT)+.5;}
float ao(vec3 p){vec2 u=guv(p.xz);float a=clamp((textureLod(uH,u,2.5).r*600.-p.y)/45.,0.,1.),b=clamp((textureLod(uH,u,4.6).r*600.-p.y)/60.,0.,1.);return (1.-.68*a)*(1.-.55*b);}
vec3 haze(vec3 c,vec3 p){vec3 v=p-cameraPosition;float d=length(v);v/=d;float f=1.-exp(-pow(d*uFog*(1.-.22*uTint),1.45));
 f*=mix(1.,exp(-max(p.y,0.)/420.),.55);f=max(f,smoothstep(8000.,24000.,d));return mix(c,sky(normalize(vec3(v.x,mix(.015,0.,smoothstep(8000.,24000.,d)),v.z))),clamp(f,0.,1.));}
vec3 photo(vec2 p){vec2 a=vec2((p.x+2700.)/5400.,(p.y+7000.)/13800.),e=smoothstep(.5,.485,abs(a-.5));vec3 l=texture(uLo,p/24000.+.5).rgb,h=texture(uHi,a).rgb;vec3 c=mix(l,h,e.x*e.y);return c*c*1.05;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
const U={uSun:{value:v3(0,1,0)},uSunC:{value:v3(1,1,1)},uTop:{value:v3()},uHor:{value:v3()},uNight:{value:0},uTime:{value:0},uFog:{value:.000052},uSh:{value:null},uH:{value:null},uG:{value:null},uHi:{value:null},uLo:{value:null},uF:{value:null},uShM:{value:new T.Matrix4()},
 uZ:{value:null},uTint:{value:0},uReach:{value:0},uPin:{value:v3()}};
const mat=(vs,fs,o={})=>new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:{...U,...(o.u||{})},vertexShader:vs,fragmentShader:'precision highp float;out vec4 O;'+COMMON+fs,...(o.m||{})});

export async function city(canvas,{lite=false,...opt_}={}){
  const base=new URL('.',import.meta.url),tex=async(f,k,s)=>{const b=await(await fetch(new URL(f,base))).blob(),i=await createImageBitmap(b,{imageOrientation:'none'}),w=i.width*s,o=s<1?await createImageBitmap(i,{resizeWidth:w,resizeHeight:i.height*s}):i,t=new T.Texture(o);t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.colorSpace=T.NoColorSpace;if(k=='uLo')t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.needsUpdate=true;U[k].value=t};
  const [bin,map]=await Promise.all([fetch(new URL('city.bin',base)).then(r=>r.arrayBuffer()),fetch(new URL('map.json',base)).then(r=>r.json()),tex('ground-hi.jpg','uHi',lite?.5:1),tex('ground-lo.jpg','uLo',lite?.5:1)]),trees=new Int16Array(await(await fetch(new URL('trees.bin',base))).arrayBuffer());
  const R=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});R.autoClear=true;R.toneMapping=T.NoToneMapping;R.outputColorSpace=T.LinearSRGBColorSpace;
  const S=new T.Scene(),cam=new T.PerspectiveCamera(32,1,12,30000);

  U.uF.value=facades(lite?512:1024);
  // buildings: tiles of welded meshes, each with a near and a far index list
  const dv=new DataView(bin),cityMeshes=[],shadowGeo=[];let o=4;
  const tileData=[];for(let q=dv.getUint32(0,true);q--;){const[nb,nv,n0,n1,big]=[0,4,8,12,16].map(k=>dv.getUint32(o+k,true)),cx=dv.getFloat32(o+20,true),cz=dv.getFloat32(o+24,true);o+=28;
    const B=new Uint16Array(bin,o,nb*4);o+=nb*8;const V=new Int16Array(bin,o,nv*4);o+=nv*8;const A=big?Uint32Array:Uint16Array,ix=n=>{const a=new A(bin,o,n);o+=n*A.BYTES_PER_ELEMENT;o+=(4-o%4)%4;return a};const I0=ix(n0),I1=ix(n1);
    const inf=new Uint16Array(nv*4),W=new Uint16Array(V.buffer,V.byteOffset,V.length);let hy=0;for(let i=0;i<nv;i++){const b=W[i*4+3]*4;inf[i*4]=B[b];inf[i*4+1]=B[b+1];inf[i*4+2]=B[b+2];inf[i*4+3]=B[b+3];hy=Math.max(hy,V[i*4+1])}
    const ib=new T.InterleavedBuffer(V,4),P=new T.InterleavedBufferAttribute(ib,3,0),N=new T.BufferAttribute(inf,4),mk=I=>{const g=new T.BufferGeometry();g.setAttribute('position',P);g.setAttribute('inf',N);g.setIndex(new T.BufferAttribute(I,1));g.boundingSphere=new T.Sphere(v3(0,hy/2,0),1e9);return g};
    tileData.push({cx,cz,h:hy/50,g0:mk(I0),g1:mk(I1)})}
  const TINT=z=>`    float dim=1.;
    if(uTint>0.){float zv=texelFetch(uZ,ivec2(${z},0),0).r;if(zv>=0.){
      float d=length(p.xz-uPin.xz),on=smoothstep(uReach,uReach-500.,d)*uTint;
      vec3 t=zv<.5?mix(vec3(.035,.10,.36),vec3(.42,.10,.29),zv*2.):mix(vec3(.42,.10,.29),vec3(1.02,.40,.13),zv*2.-1.);
      float lum=dot(c,vec3(.3,.5,.2));lum=lum/(1.+lum*1.1)*2.25+.02+.03*roof;c=mix(c,t*lum*mix(.74,1.,uNight)+c*mix(.09,.10,uNight),on*.95);dim=1.-.5*on;c+=t*(.05+.05*roof)*uNight*on;
      c+=t*1.8*smoothstep(260.,0.,abs(d-uReach+200.))*uTint*.5;}}`;
  const cityM=mat(`in vec4 inf;out vec3 p;flat out vec4 I;void main(){p=(modelMatrix*vec4(position,1.)).xyz;I=inf;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
   in vec3 p;flat in vec4 I;uniform sampler2D uZ;uniform float uReach;uniform vec3 uPin;uniform highp sampler2DArray uF;
   float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   // what a window sees: sky above, a rough skyline of neighbours below
   vec3 seen(vec3 d,float y,float r){float az=atan(d.z,d.x)*9.+r*40.,sk=.01+.13*hash(vec2(floor(az),3.))+.05*hash(vec2(floor(az*2.7),9.))-y/420.;
     vec3 city=(uHor*.20+uTop*.16+uSunC*.05)*(.45+.6*hash(vec2(floor(az),5.)));return mix(city,sky(normalize(vec3(d.x,abs(d.y)+.04,d.z))),smoothstep(sk-.06,sk+.06,d.y));}
   void main(){vec3 dx=dFdx(p),dy=dFdy(p),N=normalize(cross(dx,dy)),V=normalize(cameraPosition-p);if(dot(N,V)<0.)N=-N;
    float r=I.z/256.,kind=I.y,gk=fract(r*23.17),lay=I.y==3.?(gk<.42?3.:gk<.74?6.:7.):I.y,top=I.w/10.,roof=smoothstep(.35,.6,N.y),r2=fract(r*7.31),dist=length(cameraPosition-p);bool gl=kind==3.;
    vec3 tn=normalize(cross(vec3(0,1,0),N)+1e-5);vec2 cell=kind==0.?vec2(2.6,3.3):kind==1.?vec2(2.7,3.6):kind==2.?vec2(3.3,3.1):gl?vec2(lay==6.?1.5:lay==7.?2.1:1.6,3.9):kind==4.?vec2(3.0,3.8):vec2(2.4,3.4);
    vec2 S=16.*cell,q=vec2(dot(p,tn),p.y)+vec2(floor(r*61.)*cell.x,0.),uv=q/S,gx=vec2(dot(dx,tn),dx.y)/S,gy=vec2(dot(dy,tn),dy.y)/S,id=floor(q/cell);
    vec4 F=textureGrad(uF,vec3(uv,lay),gx,gy);float far=smoothstep(.35,1.,max(length(gx),length(gy))*16.);
    vec3 wall=F.rgb*F.rgb;
    // every building gets its own shade of the material
    vec3 tint=kind==0.?mix(vec3(1.12,.94,.84),vec3(.90,.98,1.02),r2):kind==1.?mix(vec3(1.12,1.,.84),vec3(.92,.93,.95),r2):kind==5.?mix(vec3(1.1,.98,.86),vec3(.86,.92,1.),r2):vec3(1.)*mix(.85,1.1,r2);wall*=tint*(.74+.5*fract(r*13.7));
    wall*=.80+.28*vn(q*vec2(.06,.021)+r*50.)+.10*vn(q*vec2(.9,.05));
    float glass=F.a*(1.-roof),base=1.-smoothstep(4.2,4.6,p.y),crown=smoothstep(top-1.7,top-1.5,p.y)*(1.-roof);if(top>9.){glass*=1.-crown;wall=mix(wall,wall*1.12+.02,crown);}
    if(base>0.&&!gl){glass=mix(glass,(1.-roof)*step(.14,fract(q.x/5.3))*step(.5,p.y),base*.8);wall*=mix(1.,.62,base);}
    vec3 rc=vec3(0.);if(roof>0.){vec3 ph=photo(p.xz);rc=mix(vec3(.17,.165,.16),vec3(.36,.35,.33),r2)*(.75+.4*vn(p.xz*.35));rc=mix(ph*.70,rc,.72*smoothstep(38.,85.,p.y));}
    vec3 A=mix(wall,rc,roof);
    float sh=shadow(p,N),nl=max(dot(N,uSun),0.),oc=ao(p);
    // window recess: the lintel and one jamb throw a thin shadow on the pane
    if(far<1.&&!gl){vec2 so=vec2(dot(uSun,tn),uSun.y)/max(dot(uSun,N),.25)*.28;float m2=textureGrad(uF,vec3((q+clamp(so,-.6,.6))/S,kind),gx,gy).a;sh*=1.-.75*F.a*(1.-m2)*(1.-far)*(1.-roof);}
    vec3 amb=mix(uHor*.50+uTop*.22,uTop*.80+uHor*.22,N.y*.5+.5);amb=mix(vec3(dot(amb,vec3(.3,.5,.2))),amb,.62);
    vec3 L=uSunC*nl*sh*.62+amb*oc*.74+uSunC*vec3(1.,.9,.78)*.045*oc*max(uSun.y+.15,.1);
    vec3 c=A*L;
    // panes: each one sits at a slightly different angle, which breaks up reflections like real glass
    if(glass>.01){vec2 jit=(vec2(hash(id+r*77.),hash(id.yx+r*31.))-.5)*(gl?.007:.03)*(1.-far);jit+=gl?(vec2(vn(q*.09+r*20.),vn(q*.07+r*70.))-.5)*.035:vec2(0.);vec3 Nn=normalize(N+tn*jit.x+vec3(0,jit.y,0)),rd=reflect(-V,Nn);float fr=.045+.955*pow(1.-max(dot(Nn,V),0.),5.);
    vec3 rf=seen(rd,p.y,r)+uSunC*(gl?3.:1.6)*pow(max(dot(rd,uSun),0.),gl?420.:200.)*sh;
    float blind=mix(step(.55,hash(id*1.7+r*9.))*(gl?.16:.5),gl?.07:.22,far);vec3 inside=mix(vec3(.012,.015,.02),vec3(.30,.28,.25),blind)*(L*.5+.02);
    vec3 pane=gl?inside*.55+rf*(lay==7.?vec3(1.,.88,.74):lay==6.?vec3(.70,.80,.90):mix(vec3(.82,.92,.95),vec3(1.,.97,.93),step(.5,r2)))*(mix(.26,.48,fract(r*3.7))+fr*.6):inside+rf*(.10+fr*.85);c=mix(c,pane,glass);}
${TINT('int(I.x)')}
    // evening: rooms light up, some brighter, some with blinds down
    if(uNight>.02&&glass>.01){float share=mix(.20,.30,gl?1.:0.)*(.35+1.1*fract(r*5.77)),row=hash(vec2(id.y,r*77.));if(gl)share*=mix(.88,1.24,step(.88,row));
    // each lit room keeps its frame; both axes are filtered on their own so slanted walls stay sharp
    vec2 fw=(abs(gx)+abs(gy))*16.,fq=fract(q/cell),w=max(fw,.02),pu=clamp((min(fq+w*.5,vec2(.84,.80))-max(fq-w*.5,vec2(.16,.22)))/w,0.,1.),fz=smoothstep(vec2(.45),vec2(1.15),fw);
    float lit=mix(mix(step(1.-share,hash(id+r*917.))*pu.x,share*.62*(.85+.3*row),fz.x)*pu.y,share*.34,fz.y);
    float hw=hash(id.yx+r*31.);vec3 warm=mix(vec3(1.,.50,.19),vec3(1.,.80,.56),mix(hw,.5,far));warm=mix(warm,vec3(.72,.86,1.),step(.86,fract(r*41.3))*.75);c+=dim*warm*lit*glass*uNight*uNight*2.5*mix(.4+1.2*hash(id+3.),.8,far);
    c+=vec3(1.,.72,.42)*base*glass*uNight*uNight*(.4+.9*hash(vec2(floor(q.x/5.3),r*99.)))*(gl?.6:1.);
    }if(uNight>.02){float g=textureLod(uG,guv(p.xz),2.2).r;c+=vec3(1.,.50,.18)*A*g*uNight*2.3*exp(-p.y/16.)*(1.-roof);}
    if(!(dot(c,vec3(1.))<60.))c=vec3(.1);O=vec4(haze(min(c,vec3(7.)),p),1.);}`,{m:{side:T.DoubleSide}});
  const place=(m,t)=>{m.position.set(t.cx,0,t.cz);m.scale.set(.05,.02,.05);m.frustumCulled=false;m.updateMatrixWorld();m.matrixAutoUpdate=false;return m};
  for(const t of tileData){t.m=place(new T.Mesh(t.g1,cityM),t);t.m.renderOrder=-.5;S.add(t.m);t.s=new T.Sphere(v3(t.cx,t.h/2,t.cz),Math.hypot(640,t.h/2))}
  const caster=mt=>{const s=new T.Scene();for(const t of tileData)s.add(place(new T.Mesh(t.g1,mt),t));return s};

  // the rest of the metropolis: every borough and New Jersey as oriented boxes, largest first in each tile
  const farB=await fetch(new URL('far.bin',base)).then(r=>r.arrayBuffer()),fd=new DataView(farB),farT=[];
  {const n=fd.getUint32(0,true),A=new Uint16Array(farB.slice(4+n*16)),g=new T.BoxGeometry(1,1,1).translate(0,.5,0),keep=[];for(let i=0;i<36;i+=3)if(i<18||i>=24)keep.push(...[0,1,2].map(k=>g.index.array[i+k]));g.setIndex(keep);
   const M=mat(`in vec4 a,b;out vec3 p;out vec2 q;flat out vec3 n;flat out vec4 k;void main(){float t=b.x/65535.*3.14159265,c=cos(t),s=sin(t),h=b.y*.01;vec3 l=position*vec3(a.z*.02,h,a.w*.02);vec3 w=normal;q=vec2(abs(normal.x)>.5?l.z:l.x,l.y);p=vec3(l.x*c-l.z*s+a.x*.5-16000.,l.y,l.x*s+l.z*c+a.y*.5-16000.);n=vec3(w.x*c-w.z*s,w.y,w.x*s+w.z*c);k=vec4(b.z,b.w/65536.,h,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,`
    in vec3 p;in vec2 q;flat in vec3 n;flat in vec4 k;uniform sampler2D uZ;uniform float uReach;uniform vec3 uPin;
    void main(){vec3 N=n,V=normalize(cameraPosition-p);float r=k.y,roof=step(.5,N.y),r2=fract(r*7.31),tall=smoothstep(28.,60.,k.z),gl=tall*step(.45,r2);
     vec2 cell=vec2(2.8,3.4),id=floor(q/cell)+r*500.,fw=fwidth(q/cell),w=max(fw,.02),fq=fract(q/cell),pu=clamp((min(fq+w*.5,vec2(.80,.80))-max(fq-w*.5,vec2(.20,.24)))/w,0.,1.);vec2 fz=smoothstep(vec2(.45),vec2(1.15),fw);float win=mix(pu.x,.6,fz.x)*mix(pu.y,.56,fz.y)*(1.-roof);
     vec3 wall=mix(mix(vec3(.26,.125,.085),vec3(.36,.30,.235),step(.42,r2)),vec3(.42,.41,.39),step(.78,r2))*(.72+.5*fract(r*13.7)),top=mix(vec3(.15,.15,.15),vec3(.40,.385,.36),fract(r*3.3)*fract(r*3.3));vec3 A=mix(wall,top,roof);A=mix(A,vec3(.10,.14,.18),gl*(1.-roof)*.7);
     float s=shadow(p,N);vec3 amb=mix(uHor*.50+uTop*.22,uTop*.80+uHor*.22,N.y*.5+.5);amb=mix(vec3(dot(amb,vec3(.3,.5,.2))),amb,.62);float oc=roof>.5?1.:mix(.42,1.,smoothstep(0.,22.,p.y));
     vec3 c=A*(uSunC*max(dot(N,uSun),0.)*s*.62+amb*oc*.74);vec3 rd=reflect(-V,N);float fr=.05+.95*pow(1.-max(dot(N,V),0.),5.);c=mix(c,vec3(.015)+sky(normalize(vec3(rd.x,abs(rd.y)+.04,rd.z)))*(mix(.10,.36,gl)+fr*.5),win*mix(.55,.85,gl));
     ${TINT('int(k.x+.5)')}
     if(uNight>.02){float sh=.20*(.4+1.2*fract(r*5.77)),lit=mix(mix(step(1.-sh,hash(id))*pu.x,sh*.6,fz.x)*pu.y,sh*.34,fz.y)*(1.-roof);c+=dim*mix(vec3(1.,.52,.20),vec3(1.,.82,.58),fract(r*31.))*lit*uNight*uNight*1.7;c+=vec3(1.,.50,.18)*A*uNight*.28*exp(-p.y/9.)*(1.-roof);}
     O=vec4(haze(min(c,vec3(7.)),p),1.);}`);
   let o=0;for(let i=0;i<n;i++){const cx=fd.getFloat32(4+i*16,true),cz=fd.getFloat32(8+i*16,true),m=fd.getUint32(12+i*16,true),ib=new T.InstancedInterleavedBuffer(A.subarray(o*8,(o+m)*8),8,1);o+=m;const b=new T.InstancedBufferGeometry().copy(g);b.setIndex(keep);b.setAttribute('a',new T.InterleavedBufferAttribute(ib,4,0));b.setAttribute('b',new T.InterleavedBufferAttribute(ib,4,4));b.instanceCount=m;const h=new T.Mesh(b,M);h.frustumCulled=false;S.add(h);farT.push({m:h,n:m,s:new T.Sphere(v3(cx,60,cz),1720)})}}

  // ground maps: streets (r), parks (g)
  const cv=document.createElement('canvas'),N=4096;cv.width=cv.height=N;const x=cv.getContext('2d'),q=N/(2*EXT);x.fillStyle='#000';x.fillRect(0,0,N,N);x.setTransform(q,0,0,q,N/2,N/2);
  const poly=(a,s=0)=>{x.beginPath();for(let i=s;i<a.length;i+=2)x.lineTo(a[i],a[i+1])};
  x.fillStyle='#0f0';for(const p of map.parks){poly(p);x.fill()}
  x.lineJoin=x.lineCap='round';x.globalCompositeOperation='lighter';x.strokeStyle='#f00';
  for(const s of map.streets){x.lineWidth=s[1]>1?22:s[2]?20:11;poly(s,3);x.stroke()}
  const gt=new T.CanvasTexture(cv);gt.flipY=false;gt.anisotropy=8;gt.generateMipmaps=true;gt.minFilter=T.LinearMipmapLinearFilter;gt.colorSpace=T.NoColorSpace;U.uG.value=gt;
  // height map for soft occlusion
  const hc=new T.OrthographicCamera(-EXT,EXT,EXT,-EXT,1,2000);hc.position.set(0,1000,0);hc.up.set(0,0,1);hc.lookAt(0,0,0);
  const hrt=new T.WebGLRenderTarget(2048,2048,{type:T.HalfFloatType,format:T.RedFormat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const hs=caster(new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,vertexShader:`out float h;void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;h=p.y/600.;gl_Position=vec4(p.x/${EXT}.,p.z/${EXT}.,1.-h,1.);}`,fragmentShader:'in float h;out vec4 O;void main(){O=vec4(h);}'}));
  R.setRenderTarget(hrt);R.setClearColor(0,1);R.clear();R.render(hs,hc);U.uH.value=hrt.texture;

  // land, water, sky
  const shapes=map.land.map(a=>{const s=[];for(let i=0;i<a.length;i+=2)s.push(new T.Vector2(a[i],-a[i+1]));return new T.Shape(s)});
  const lg=new T.ShapeGeometry(shapes);lg.rotateX(-Math.PI/2);
  const PV=`out vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
  const landM=mat(PV,`in vec3 p;void main(){vec2 u=guv(p.xz);float st=texture(uG,u).r;vec3 A=photo(p.xz)*.78;
    float s=shadow(p,vec3(0,1,0)),oc=ao(p);vec3 c=A*(uSunC*max(uSun.y,0.)*s*.62+mix(vec3(dot(uTop+uHor*.35,vec3(.3,.5,.2))),uTop+uHor*.35,.6)*oc*.85);
    c+=vec3(1.,.50,.18)*uNight*uNight*(st*.12+textureLod(uG,u,3.).r*.08)*(.35+A*2.2);vec3 V=normalize(cameraPosition-p);float g=pow(max(dot(reflect(-V,vec3(0,1,0)),uSun),0.),10.);c+=uSunC*st*g*.15*mix(.35,1.,s)*(.6+.8*A.g/.3)*smoothstep(.3,.04,uSun.y)*(1.-uNight*.6);O=vec4(haze(c,p),1.);}`,{m:{side:T.DoubleSide}});
  S.add(new T.Mesh(lg,landM));
  const water=new T.Mesh(new T.PlaneGeometry(90000,90000).rotateX(-Math.PI/2),mat(PV,`in vec3 p;
    float w(vec2 q){return sin(q.x+sin(q.y*.7))*.5+sin(q.y*1.3+q.x*.6)*.5;}
    void main(){vec3 V=normalize(cameraPosition-p);float d=length(cameraPosition-p),k=1./(1.+d*.0009);vec2 a=p.xz*.045+uTime*.35,b=p.zx*.11-uTime*.6;
     vec3 N=normalize(vec3((w(a)*.05+w(b)*.035)*k,1.,(w(a.yx+4.)*.05+w(b.yx+2.)*.035)*k));vec3 r=reflect(-V,N);r.y=abs(r.y);
     float f=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 c=mix(mix(vec3(.012,.035,.05),uTop*.22+uHor*.05,.6),sky(r),f);
     c+=uSunC*pow(max(dot(r,uSun),0.),220.)*1.6*shadow(p,vec3(0,1,0));O=vec4(haze(c,p),1.);}`));water.position.y=-3;S.add(water);
  const dome=new T.Mesh(new T.SphereGeometry(20000,32,16),mat(`out vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,`in vec3 d;float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}void main(){vec3 n=normalize(d);vec3 c=sky(n);if(n.y>.008){vec2 u=n.xz/(n.y+.16)*1.25+vec2(uTime*.005,0.);u+=.55*vec2(ns(u*.9+7.),ns(u*.9+31.));vec2 k=u*vec2(1.,1.55);float f=0.,a=.5;for(int i=0;i<5;i++){f+=a*ns(k);k=k*2.13+vec2(3.1,1.7);a*=.5;}
      vec2 so=normalize(uSun.xz+1e-4)*.16;vec2 q=(u+so)*vec2(1.,1.55);float f2=.5*ns(q)+.25*ns(q*2.13+vec2(3.1,1.7))+.125*ns(q*4.54+vec2(8.3,5.3));
      float den=smoothstep(.47,.80,f),edge=clamp((f-f2*1.12)*2.6+.35,0.,1.),lo=smoothstep(.34,.05,uSun.y),g=pow(max(dot(n,uSun),0.),2.);
      vec3 body=mix(uHor*.95+uTop*.55,uHor*.62+uTop*.75,den),lit=uSunC*mix(vec3(.16),vec3(.15,.085,.075),lo)*(.45+1.1*g);
      c=mix(c,body+lit*edge*(1.-.35*den),den*smoothstep(.008,.13,n.y)*mix(.78,.60,lo)*(1.-.75*lo*pow(max(dot(n,uSun),0.),10.)));}
      c+=uSunC*9.*smoothstep(.99982,.99990,dot(n,uSun))*step(-.05,n.y)*(1.-smoothstep(.9,1.,uNight));O=vec4(c,1.);}`,{m:{side:T.BackSide,depthWrite:false}}));dome.renderOrder=-1;dome.frustumCulled=false;S.add(dome);

  // trees, placed where the summer photo is green
  const groves=[];
  {const cell=new Map(),k=trees.length/4;for(let i=0;i<k;i+=lite?3:1){const b=i*4,x=trees[b]/4,z=trees[b+1]/4,w=trees[b+2]&65535,q=trees[b+3]&65535,s=(q>>8)/127,key=Math.floor(x/600)+','+Math.floor(z/600);let g=cell.get(key);if(!g)cell.set(key,g={p:[],c:[],x:(Math.floor(x/600)+.5)*600,z:(Math.floor(z/600)+.5)*600});g.p.push(x,z,3.4+s*3.6,s);g.c.push(w&255,w>>8,q&255,255)}
   const TM=mat(`in vec4 ip,ic;out vec3 p,n,k;void main(){n=normalize(position);vec3 b=vec3(ip.x,0.,ip.y);float d=length(cameraPosition-b),s=ip.z*(1.+.32*sin(n.x*5.+ip.w*40.)*sin(n.y*6.+ip.w*17.)*sin(n.z*5.+ip.w*9.));k=ic.rgb;p=n*s*vec3(1.,1.1,1.)+b+vec3(0,ip.z*1.05,0);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `in vec3 p,n,k;void main(){vec3 N=normalize(n);float v=hash(floor(p.xz*1.3)+floor(p.y*1.3));vec3 A=mix(k*k*1.35,vec3(.055,.085,.03),.45)*(.65+.7*v);
     vec3 c=A*(uSunC*(max(dot(N,uSun),0.)*.62+.07)*shadow(p,N)+mix(uHor*.5,uTop*1.2+uHor*.2,N.y*.5+.5)*(.35+.6*max(N.y+.2,0.)));O=vec4(haze(c,p),1.);}`);
   for(const g of cell.values()){const P=new T.InstancedBufferAttribute(new Float32Array(g.p),4),C=new T.InstancedBufferAttribute(new Uint8Array(g.c),4,true),mk=d=>{const b=new T.InstancedBufferGeometry().copy(new T.IcosahedronGeometry(1,d));b.setAttribute('ip',P);b.setAttribute('ic',C);b.instanceCount=g.p.length/4;return b};g.g0=mk(1);g.g1=mk(0);g.g2=new T.InstancedBufferGeometry().copy(new T.OctahedronGeometry(1.12,0));g.g2.setAttribute('ip',P);g.g2.setAttribute('ic',C);g.g2.instanceCount=g.p.length/4;g.m=new T.Mesh(g.g1,TM);g.m.frustumCulled=false;g.s=new T.Sphere(v3(g.x,10,g.z),430);S.add(g.m);groves.push(g)}}

  // traffic on the real street network
  const ch=map.streets.map(s=>{const a=[],l=[0];for(let i=3;i<s.length;i+=2)a.push([s[i],s[i+1]]);for(let i=1;i<a.length;i++)l.push(l[i-1]+Math.hypot(a[i][0]-a[i-1][0],a[i][1]-a[i-1][1]));return{a,l,L:l.at(-1),two:s[0]>1,w:s[1]>1?3:s[2]?2.6:.7}});
  const cum=[];let tw=0;for(const c of ch)cum.push(tw+=c.L*c.w);
  const NC=lite?2200:6500,car=[],rr=(s=>()=>(s=s*48271%2147483647)/2147483647)(11);
  for(let i=0;i<NC;i++){const t=rr()*tw;let lo=0,hi=cum.length-1;while(lo<hi){const m=lo+hi>>1;cum[m]<t?lo=m+1:hi=m}const c=ch[lo];car.push({c,s:rr()*c.L,v:(c.w>2.7?22:9)+rr()*6,d:c.two&&rr()<.5?-1:1,o:(c.w>1?2+rr()*5:1.5+rr()*1.5),i:0})}
  const ca=new T.InstancedBufferAttribute(new Float32Array(NC*4),4).setUsage(T.DynamicDrawUsage),cc=new T.InstancedBufferAttribute(new Float32Array(NC),1);for(let i=0;i<NC;i++)cc.array[i]=rr();
  const cars=(g,vs,fs,m)=>{const b=new T.InstancedBufferGeometry().copy(g);b.setAttribute('ca',ca);b.setAttribute('cc',cc);b.instanceCount=NC;const h=new T.Mesh(b,mat(vs,fs,{m}));h.frustumCulled=false;S.add(h);return h};
  const XF=`vec2 D=ca.zw;vec3 P=vec3(ca.x+D.x*l.z-D.y*l.x,l.y,ca.y+D.y*l.z+D.x*l.x);`;
  cars(new T.BoxGeometry(1,1,1),`in vec4 ca;in float cc;out vec3 p,n;out float k,z;void main(){k=cc;z=position.z;vec3 l=position*vec3(2.9,2.1,6.6)+vec3(0,1.2,0);${XF}p=P;n=vec3(D.x*normal.z-D.y*normal.x,normal.y,D.y*normal.z+D.x*normal.x);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   `in vec3 p,n;in float k,z;void main(){vec3 A=k<.3?vec3(.95,.56,.03):k<.55?vec3(.75):k<.8?vec3(.05):vec3(.32,.34,.37);vec3 c=A*(uSunC*max(dot(n,uSun),0.)*shadow(p,n)*.62+(uTop+uHor*.5)*(.5+.4*n.y));c+=(z>.0?vec3(1.,.85,.6):vec3(1.,.05,.02))*step(.49,abs(z))*uNight*5.;O=vec4(haze(c,p),1.);}`);
  cars(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),`in vec4 ca;in float cc;out vec2 q;out vec3 p;out float k;void main(){k=cc;q=position.xz*2.;vec3 l=vec3(position.x*7.,1.6,position.z*44.);${XF}p=P;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   `in vec2 q;in vec3 p;in float k;void main(){float a=(1.-abs(q.x))*(1.-abs(q.y));a*=a;vec3 c=q.y>0.?vec3(1.,.74,.42):vec3(1.,.07,.03);float d=length(p-cameraPosition);O=vec4(c*a*uNight*1.7*exp(-d*uFog*1.3),1.);}`,{blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  const drive=dt=>{for(let i=0;i<NC;i++){const c=car[i],h=c.c;c.s+=c.v*dt;if(c.s>h.L){c.s-=h.L;c.i=0}let s=c.d>0?c.s:h.L-c.s;if(c.d>0)while(c.i<h.l.length-2&&h.l[c.i+1]<s)c.i++;else{if(c.i===0)c.i=h.l.length-2;while(c.i>0&&h.l[c.i]>s)c.i--}
     const a=h.a[c.i],b=h.a[c.i+1],L=h.l[c.i+1]-h.l[c.i]||1,t=(s-h.l[c.i])/L,dx=(b[0]-a[0])/L*c.d,dz=(b[1]-a[1])/L*c.d;ca.array[i*4]=a[0]+(b[0]-a[0])*t-dz*c.o;ca.array[i*4+1]=a[1]+(b[1]-a[1])*t+dx*c.o;ca.array[i*4+2]=dx;ca.array[i*4+3]=dz}ca.needsUpdate=true};

  // routes: a ribbon of light following real streets
  const routes={};
  for(const[n,a]of Object.entries({...map.routes,pay:map.routes.price})){const P=[];for(let i=0;i<a.length;i+=2)P.push(v3(a[i],0,a[i+1]));
    const C=new T.CurvePath();for(let i=1;i<P.length;i++)C.add(new T.LineCurve3(P[i-1],P[i]));const M=Math.max(80,Math.round(C.getLength()/22)),pt=C.getSpacedPoints(M),ps=[],uv=[],ix=[];
    pt.forEach((p,i)=>{const d=pt[Math.min(M,i+1)].clone().sub(pt[Math.max(0,i-1)]).normalize();for(const s of[-1,1]){ps.push(p.x,2.5,p.z);uv.push(-d.z*s,d.x*s,s,i/M)}if(i<M){const b=i*2;ix.push(b,b+1,b+2,b+2,b+1,b+3)}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('q',new T.Float32BufferAttribute(uv,4));g.setIndex(ix);
    const u={uP:{value:0},uA:{value:0},uC:{value:v3(1.5,.74,.18)},uW:{value:5},uS:{value:-1},uX:{value:1}};
    const mk=(x,dt)=>{const m=new T.Mesh(g,mat(`in vec4 q;uniform float uW;out vec4 k;out vec3 p;void main(){k=q;p=position;float d=length(cameraPosition-p);p.xz+=q.xy*max(uW,d*.0040);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `in vec4 k;in vec3 p;uniform float uP,uA,uX,uS;uniform vec3 uC;void main(){float t=k.w,e=smoothstep(uP,uP-.004,t)*step(uS,t),h=exp(-max(uP-t,0.)*26.),x=1.-abs(k.z),core=smoothstep(.25,.75,x);float a=e*uA*uX;O=vec4((uC*(core*1.5+x*x*.35)*(.8+2.*h)+vec3(1.)*core*h*1.4)*a,core*a);}`,{u:{...u,uX:{value:x}},m:{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,transparent:true,depthWrite:false,depthTest:dt,side:T.DoubleSide}}));m.frustumCulled=false;m.renderOrder=dt?5:6;S.add(m)};
    mk(1,true);mk(.42,false);routes[n]={u,pts:pt,at:t=>pt[Math.round(Math.min(1,Math.max(0,t))*M)]}}
  // pickup pulse
  const pu={uA:{value:0}},pulse=new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),mat(`out vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`in vec2 q;uniform float uA;void main(){float d=length(q),s=0.;float t=fract(uTime*.30);s+=smoothstep(.05,.0,abs(d-t))*(1.-t)*(1.-t);s+=smoothstep(.11,.05,d)*1.8+exp(-d*d*9.)*.35;O=vec4(vec3(1.,.80,.52)*s*uA*1.7,1.);}`,{u:pu,m:{blending:T.AdditiveBlending,transparent:true,depthWrite:false,depthTest:false}}));pulse.scale.setScalar(170);pulse.position.y=8;pulse.renderOrder=7;S.add(pulse);

  // zone values
  const zd=new Float32Array(300).fill(-1),zt=new T.DataTexture(zd,300,1,T.RedFormat,T.FloatType);U.uZ.value=zt;
  const zones=(o,k_)=>{zd.fill(-1);const s=Object.values(o).sort((a,b)=>a-b);for(const k in o)zd[k]=k_?Math.min(1,Math.max(0,(o[k]-k_[0])/(k_[1]-k_[0]))):s.findIndex(x=>x>=o[k])/(s.length-1);zt.needsUpdate=true}; // rank, so the palette is evenly used

  // sun shadow
  const SZ=lite?2048:4096,srt=new T.WebGLRenderTarget(SZ,SZ,{depthTexture:new T.DepthTexture(SZ,SZ,T.UnsignedIntType),minFilter:T.NearestFilter,magFilter:T.NearestFilter});Object.assign(srt.depthTexture,{compareFunction:T.LessEqualCompare,minFilter:T.LinearFilter,magFilter:T.LinearFilter});U.uSh.value=srt.depthTexture;
  const sc=new T.OrthographicCamera(-3400,3400,3400,-3400,10,16000),ss_=caster(new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false}));let shKey='',shT=0;
  const shade=(c)=>{const s=U.uSun.value,key=[s.x.toFixed(2),s.y.toFixed(2),s.z.toFixed(2),Math.round(c.x/500),Math.round(c.z/500)].join();const nw=performance.now();if(key===shKey||nw-shT<140&&shKey)return;shKey=key;shT=nw;const cx=Math.round(c.x/500)*500,cz=Math.round(c.z/500)*500;
    sc.position.set(cx,0,cz).addScaledVector(s,8000);sc.lookAt(cx,0,cz);sc.updateMatrixWorld();sc.updateProjectionMatrix();U.uShM.value.multiplyMatrices(sc.projectionMatrix,sc.matrixWorldInverse);const h=U.uSh.value;U.uSh.value=null;R.setRenderTarget(srt);R.clear();R.render(ss_,sc);U.uSh.value=h};

  // post: bloom chain, filmic curve, slight foreground softness, grain
  const opt={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false};
  const main=new T.WebGLRenderTarget(4,4,{...opt,depthBuffer:true,samples:opt_.samples??0}),mips=Array.from({length:4},()=>new T.WebGLRenderTarget(4,4,opt)),ups=mips.slice(0,3).map(()=>new T.WebGLRenderTarget(4,4,opt));
  const fc=new T.OrthographicCamera(-1,1,1,-1,0,1),fs=new T.Scene(),fq=new T.Mesh(new T.PlaneGeometry(2,2));fq.frustumCulled=false;fs.add(fq);
  const pass=(f,u)=>new T.ShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,uniforms:u,vertexShader:'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;in vec2 v;out vec4 O;'+f});
  const dn=pass(`uniform sampler2D a;uniform vec2 px;uniform float k;void main(){vec3 c=texture(a,v).rgb*4.;c+=texture(a,v+px).rgb+texture(a,v-px).rgb+texture(a,v+vec2(px.x,-px.y)).rgb+texture(a,v+vec2(-px.x,px.y)).rgb;c=min(c/8.,vec3(12.));if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,1.9,l);}O=vec4(c,1.);}`,{a:{value:null},px:{value:new T.Vector2()},k:{value:0}});
  const up=pass(`uniform sampler2D a,b;uniform vec2 px;void main(){vec3 c=vec3(0);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)c+=texture(a,v+px*vec2(i,j)).rgb*float((2-abs(i))*(2-abs(j)));O=vec4(c/16.+texture(b,v).rgb,1.);}`,{a:{value:null},b:{value:null},px:{value:new T.Vector2()}});
  const ray=pass(`uniform sampler2D a;uniform vec2 s;uniform float t;void main(){vec2 u=v,d=(s-v)*.82/16.;u+=d*fract(sin(dot(v+t,vec2(12.9898,78.233)))*43758.5453);vec3 c=vec3(0);float w=1.;for(int i=0;i<16;i++){c+=min(texture(a,u).rgb,vec3(6.))*w;w*=.93;u+=d;}float r=length((s-v)*vec2(1.6,1.));O=vec4(c/11.*exp(-r*1.5),1.);}`,{a:{value:null},s:{value:new T.Vector2()},t:{value:0}}),rayT=new T.WebGLRenderTarget(4,4,opt),SP=v3(),DV=v3();
  const fin=pass(`uniform sampler2D a,b,g;uniform float gk,sk;uniform float ex,t,fade;uniform vec3 fadeC;
   uniform vec2 px;vec3 S(vec2 u){vec3 c=min(texture(a,u).rgb,vec3(40.));return c/(1.+c);}float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
   vec3 tm(vec3 x){x*=.8;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
   void main(){vec3 c=S(v),bl=texture(b,v).rgb*.15+texture(g,v).rgb*gk;
    // edge smoothing (FXAA)
    float m=L(c),nw=L(S(v+px*vec2(-1,-1))),ne=L(S(v+px*vec2(1,-1))),sw=L(S(v+px*vec2(-1,1))),se=L(S(v+px*vec2(1,1))),lo=min(m,min(min(nw,ne),min(sw,se))),hi=max(m,max(max(nw,ne),max(sw,se)));
    if(hi-lo>max(.04,hi*.10)){vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));d=clamp(d/(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*.03,.008)),-6.,6.)*px;vec3 A=.5*(S(v-d/6.)+S(v+d/6.)),B=A*.5+.25*(S(v-d*.5)+S(v+d*.5));float l=L(B);c=l<lo||l>hi?A:B;}
    vec3 av=(S(v+px*vec2(0,-1))+S(v+px*vec2(0,1))+S(v+px*vec2(-1,0))+S(v+px*vec2(1,0)))*.25;float k0=L(c),k1=clamp(k0+(k0-L(av))*sk,lo*.96,hi*1.03);c*=k1/max(k0,1e-4);
    c=c/(1.0001-min(c,vec3(1.)));c=tm((c+bl)*ex);float l=dot(c,vec3(.25,.6,.15));c=mix(vec3(l),c,1.08);c=mix(c,c*c*(3.-2.*c),.28);c=pow(c,vec3(1./2.2));
    vec2 q=v-.5;c*=1.-dot(q,q)*.38;c+=(fract(sin(dot(v+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.010;O=vec4(mix(c,fadeC,fade),1.);}`,{px:{value:new T.Vector2()},a:{value:null},b:{value:null},g:{value:null},gk:{value:0},sk:{value:.85},ex:{value:1},t:{value:0},fade:{value:0},fadeC:{value:v3()}});
  const blit=(m,t)=>{fq.material=m;R.setRenderTarget(t);R.render(fs,fc)};
  let W=0,H=0,scale=1;const PM=new T.Matrix4(),FR=new T.Frustum(),near=lite?300:900;
  const size=(w,h,s=scale)=>{scale=s;W=Math.round(w*s);H=Math.round(h*s);R.setPixelRatio(1);R.setSize(Math.max(W,Math.round(w)),Math.max(H,Math.round(h)),false);rayT.setSize(Math.max(2,W>>2),Math.max(2,H>>2));main.setSize(W,H);mips.forEach((m,i)=>m.setSize(Math.max(2,W>>i+2),Math.max(2,H>>i+2)));ups.forEach((m,i)=>m.setSize(Math.max(2,W>>i+2),Math.max(2,H>>i+2)));fin.uniforms.px.value.set(1/W,1/H);cam.aspect=w/h;cam.updateProjectionMatrix()};
  const HE=v3(-Math.cos(.056),Math.sin(.056),0),setTod=(t,h=0,k=0)=>{const[a,e,c,tp,hr,n,ex]=sky(t),A=a*Math.PI/180,E=e*Math.PI/180,th=28.9*Math.PI/180,ee=Math.sin(A)*Math.cos(E),nn=Math.cos(A)*Math.cos(E);
    U.uSun.value.set(ee*Math.cos(th)-nn*Math.sin(th),Math.sin(E),-(ee*Math.sin(th)+nn*Math.cos(th)));U.uSunC.value.set(...c);U.uTop.value.set(...tp);U.uHor.value.set(...hr);U.uNight.value=n;fin.uniforms.ex.value=ex;if(h>0){const el=.056-.053*k;HE.set(-Math.cos(el),Math.sin(el),0);U.uSun.value.lerp(HE,h).normalize();h*=1-k;U.uSunC.value.lerp(DV.set(6.6,3.35,1.45),h);U.uTop.value.lerp(DV.set(.045,.13,.40),h);U.uHor.value.lerp(DV.set(.50,.34,.31),h);fin.uniforms.ex.value=lerp(ex,.92,h)}};
  const render=(dt,time,focus)=>{U.uTime.value=time;drive(dt);PM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);FR.setFromProjectionMatrix(PM);for(const t of tileData){const v=FR.intersectsSphere(t.s);t.m.visible=v;if(v){const d=t.s.center.distanceTo(cam.position)-t.s.radius;t.m.geometry=d<near?t.g0:t.g1;t.m.renderOrder=-.5+d*1e-6}}for(const t of farT){const d=t.s.center.distanceTo(cam.position)-1700,v=FR.intersectsSphere(t.s);t.m.visible=v;if(v)t.m.geometry.instanceCount=Math.ceil(t.n*Math.min(1,Math.max(.14,(lite?3000:6500)/Math.max(1,d))))}for(const g of groves){const d=g.s.center.distanceTo(cam.position)-430,v=d<4600&&FR.intersectsSphere(g.s);g.m.visible=v;if(v)g.m.geometry=d<450?g.g0:d<1500?g.g1:g.g2}shade(focus);R.setRenderTarget(main);R.setClearColor(0,1);R.clear();R.render(S,cam);
    let src=main.texture,w=W,h=H;mips.forEach((m,i)=>{dn.uniforms.a.value=src;dn.uniforms.px.value.set(1/w,1/h);dn.uniforms.k.value=i?0:1;blit(dn,m);src=m.texture;w=m.width;h=m.height});
    for(let i=2;i>=0;i--){up.uniforms.a.value=src;up.uniforms.b.value=mips[i].texture;up.uniforms.px.value.set(1/w,1/h);blit(up,ups[i]);src=ups[i].texture;w=ups[i].width;h=ups[i].height}
    SP.copy(U.uSun.value).multiplyScalar(1e4).add(cam.position);const behind=SP.clone().sub(cam.position).dot(cam.getWorldDirection(DV))<=0;SP.project(cam);const sx=SP.x*.5+.5,sy=SP.y*.5+.5,off=Math.max(0,-sx,sx-1,-sy,sy-1),gk=behind?0:Math.max(0,1-off*2.5)*ss(.34,.06,U.uSun.value.y)*(1-ss(.5,.9,U.uNight.value));
    if(gk>.01){ray.uniforms.a.value=mips[1].texture;ray.uniforms.s.value.set(sx,sy);ray.uniforms.t.value=time%1;blit(ray,rayT)}fin.uniforms.g.value=rayT.texture;fin.uniforms.gk.value=gk*.20;fin.uniforms.sk.value=.8-.66*U.uNight.value;
    fin.uniforms.a.value=main.texture;fin.uniforms.b.value=src;fin.uniforms.t.value=time%1;blit(fin,null)};
  const setZones=f=>{for(let i=0;i<300;i++)zd[i]=f(i);zt.needsUpdate=true};
  return{setZones,mat,T,R,S,cam,main,ch_:{dn,up,mips,ups},U,setTod,render,size,routes,pulse,pu,zones,fin,get scale(){return scale}};
}
