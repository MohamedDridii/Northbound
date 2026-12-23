// Power BI figures drawn on the city. 100 rides hang over Midtown; the first `lit` use an accessible vehicle.
export const CBD=new Set([4,12,13,45,48,50,68,79,87,88,90,100,107,113,114,125,137,144,148,158,161,162,163,164,170,186,209,211,224,229,230,231,232,233,234,246,249,261]); // taxi zones south of 60th Street
export function hundred({T,S,mat},lit){
  const u={uA:{value:0},uK:{value:0}},at=[];
  for(let i=0;i<100;i++)at.push((i%10-4.5)*290,(Math.floor(i/10)-4.5)*290,i<lit?1:0);
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2));g.instanceCount=100;
  g.setAttribute('ride',new T.InstancedBufferAttribute(new Float32Array(at),3));
  const m=new T.Mesh(g,mat(`in vec3 ride;out vec2 q;flat out vec2 k;void main(){q=position.xy*1.6;k=vec2(ride.z,gl_InstanceID);gl_Position=projectionMatrix*viewMatrix*vec4(ride.x+q.x*88.,560.,ride.y+q.y*88.,1.);}`,
   `in vec2 q;flat in vec2 k;uniform float uA,uK;void main(){float r=length(q),px=fwidth(r),in_=smoothstep(k.y/110.,k.y/110.+.09,uK)*uA;
    float disc=1.-smoothstep(1.-px,1.+px,r),ring=1.-smoothstep(.03,.03+1.2*px,abs(r-.94)),glow=exp(-3.*max(r-.9,0.)*4.)*.3;
    O=k.x>.5?vec4(vec3(.95,.33,.05)*(disc+glow),disc)*in_:vec4(vec3(.42,.55,.95)*ring*.34+vec3(.012,.018,.05)*disc,max(ring*.5,disc*.38))*in_;}`,
   {u,m:{transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}}));
  m.visible=m.frustumCulled=false;m.renderOrder=9;S.add(m);
  return(a,k)=>{u.uA.value=a;u.uK.value=k;m.visible=a>.001};
}
