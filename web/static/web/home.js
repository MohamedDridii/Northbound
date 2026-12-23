import {city} from './city.js';import {SHOTS as V,FLY,view,DASH} from './shots.js';import {hundred,CBD} from './dash.js';
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)],still=matchMedia('(prefers-reduced-motion:reduce)').matches,small=innerWidth<760;
const lerp=(a,b,t)=>a+(b-a)*t,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=t=>t*t*t*(t*(t*6-15)+10),v3=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
// the hour of day mapped to the light, for the 24-hour demand scene
const LIGHT=[[5,0],[8,1],[13,2],[18.2,3],[20,4],[22.5,5],[24,5]],lightAt=h=>{let i=0;while(i<LIGHT.length-2&&h>LIGHT[i+1][0])i++;const[a,x]=LIGHT[i],[b,y]=LIGHT[i+1];return lerp(x,y,cl((h-a)/(b-a)))};
const hero=$('.hero'),stage=$('.stage'),tabs=$$('.rail button'),says=$$('.say'),beats=$$('.beat'),lab=$('.labels'),play=$('.play');
let cur=0,from=view(0,0),since=0,moveT=1,auto=!still,left=0,held=false;
const HOLD=[13,19,8,10,11,11,7],TOUR=[0,1,2,3,4,5];
const vis=o=>({...o});let now=view(0,0);
function go(i,user){if(user){auto=false;sync()}from={...now};cur=i;moveT=0;since=0;left=0;tabs.forEach((b,k)=>b.setAttribute('aria-selected',k+1==i));says.forEach((s,k)=>{s.classList.toggle('on',k==i);s.inert=k!=i});if(i&&small){const b=tabs[i-1];b.parentNode.scrollTo({left:b.offsetLeft-20,behavior:'smooth'})}}
function sync(){play.setAttribute('aria-pressed',auto);play.querySelector('span').textContent=auto?'Pause tour':'Play tour';stage.classList.toggle('auto',auto)}
tabs.forEach((b,k)=>{b.onclick=()=>{go(k+1,true);if(scrollY>10)scrollTo({top:0,behavior:'smooth'})};b.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){const n=tabs[(k+d+6)%6];n.focus();n.click()}}});
play.onclick=()=>{auto=!auto;sync()};sync();go(0);moveT=1;
const scrollP=()=>cl(scrollY/Math.max(1,hero.offsetHeight-innerHeight));

// things below the first screen work without WebGL
$$('.six a,.six div').forEach(a=>{const on=()=>$$('.six>*').forEach(x=>x.classList.toggle('on',x==a));a.onpointerenter=a.onfocus=on});

let c;try{c=await city($('canvas'),{lite:small})}catch(e){console.error(e);stage.classList.add('flat')}
if(c){
 const zs=await fetch(new URL('zones.json',import.meta.url)).then(r=>r.json());let zk='';const zone=k=>{if(zk!=k)c.zones(zs[zk=k],null)};
 const P=c.routes,A=P.shareA.pts,B=P.shareB.pts;let mi=B.findIndex(b=>A.some(a=>Math.hypot(a.x-b.x,a.z-b.z)<14));const mf=mi/(B.length-1),ma=A.findIndex(a=>Math.hypot(a.x-B[mi].x,a.z-B[mi].z)<40)/(A.length-1);
 const el=(k,h)=>{const e=document.createElement('div');e.className='lb '+k;e.innerHTML=h;lab.append(e);return e};
 const L={a:el('','Times Square'),b:el('big','About $17<small>to East Chelsea</small>'),r1:el('','First rider'),r2:el('','Second rider'),m:el('big','Shared from here'),w:el('big','Rider waiting'),k:el('','Driver on the way'),t:el('big','About 1 ride in 5<small>ends with a tip</small>')},clock=$('.clock');
 const pin=(e,p,a,st=stage)=>{if(a<.02){e.style.opacity=0;return}const q=new c.T.Vector3(p.x,p.y||6,p.z).project(c.cam),x=(q.x*.5+.5)*innerWidth,y=(-q.y*.5+.5)*st.clientHeight,w=e.offsetWidth/2+10;e.style.opacity=q.z<1&&y>(small?110:125)&&y<st.clientHeight*(small?(st==stage?.42:.46):1)-(small?0:st==stage?125:30)?a:0;e.style.transform=`translate(${cl(x,w+(st==stage||small?0:innerWidth*.415),innerWidth-w)}px,${y}px) translate(-50%,-100%)`};
 let scale=window.__rec?1.25:Math.min(devicePixelRatio,1.25)*(small?1:.85),W=0,H=0;const fit=()=>{if(W!=innerWidth||Math.abs(H-stage.clientHeight)>90){W=innerWidth;H=stage.clientHeight;c.size(W,H,scale)}};fit();addEventListener('resize',fit);
 let last=0,time=0,ema=16,cnt=0,sp=scrollP(),fly=0;
 // dashboards: the same city moves down the page and tells a different story for each one
 const dash=$('.tour'),ds=$('.dstage'),arts=$$('.tour article'),cv=$('canvas'),dl=$('.labels',ds),rides=hundred(c,9);ds.classList.add('live');dash.classList.add('live');
 const dlab=(k,h,x,y,z)=>{const e=document.createElement('div');e.className='lb '+k;e.innerHTML=h;dl.append(e);return[e,{x,y,z}]},DL=[
  [dlab('big','Congestion zone<small>below 60th Street</small>',-300,380,900)],
  [dlab('big','75¢<small>to the driver</small>',P.pay.at(.36).x,170,P.pay.at(.36).z),dlab('big','25¢<small>everything else</small>',P.pay.at(.9).x,170,P.pay.at(.9).z)],
  [dlab('big','9 accessible rides',-145,700,-1330)]];
 let dv=-9,dT=[0,0,0];
 function dashFrame(dt,force){const b=dash.getBoundingClientRect(),vh=ds.clientHeight,step=arts[0].offsetHeight,x=window.__dp??cl(-b.top/step,0,2);dv=still||force?x:dv<-1?x:lerp(dv,x,1-Math.exp(-dt*7));const i=Math.min(1,Math.floor(dv)),k=ease(cl((dv-i-.42)/.5)),A=DASH[i],Z=DASH[i+1];
  let p=v3(A.p,Z.p,k),t=v3(A.t,Z.t,k),f=lerp(A.f,Z.f,k);p[1]+=Math.sin(Math.PI*k)*900;const a=Math.sin(time*.06)*.035,X_=p[0]-t[0],Z_=p[2]-t[2];p[0]=t[0]+X_*Math.cos(a)-Z_*Math.sin(a);p[2]=t[2]+X_*Math.sin(a)+Z_*Math.cos(a);
  const tall=W<H,s=tall?0:lerp(A.shift,Z.shift,k);if(tall)f*=lerp(1.45,1.8,cl(dv-1));c.cam.position.set(...p);c.cam.fov=f;c.cam.setViewOffset(W,H,-W*s,tall?H*.14:0,W,H);c.cam.lookAt(...t);c.cam.updateMatrixWorld();c.setTod(lerp(A.d,Z.d,k));c.U.uTint.value=0;c.U.uFog.value=.000026;
  for(const r of Object.values(P))r.u.uA.value=0;c.pu.uA.value=0;
  const on=[0,1,2].map(n=>cl(1-Math.abs(dv-n)*2.1+.35)*(b.top<vh*.6||force?1:0));on.forEach((o,n)=>{dT[n]=o>.02?(still||force?9:dT[n]+dt):0});const g=(n,d)=>ease(cl(dT[n]/d));
  if(on[0]>0){if(zk!='cbd'){zk='cbd';c.setZones(z=>CBD.has(z)?.93:-1)}c.U.uTint.value=on[0];c.U.uReach.value=g(0,3)*7500;c.U.uPin.value.set(0,0,5600)}
  P.price.u.uS.value=.7511;P.price.u.uC.value.set(.07,.2,.62);P.pay.u.uC.value.set(.72,.235,.03);P.price.u.uA.value=P.pay.u.uA.value=on[1];P.price.u.uW.value=P.pay.u.uW.value=13;P.price.u.uP.value=g(1,3.4)*1.004;P.pay.u.uP.value=Math.min(.7511,P.price.u.uP.value);
  rides(on[2],g(2,2.6));DL.forEach((l,n)=>l.forEach(([e,q],m)=>pin(e,q,on[n]*cl((dT[n]-1.1-m*.18)*3),ds)));
  c.render(still?0:dt,time,{x:t[0],z:t[2]});rides(0,0);P.price.u.uC.value.set(1.5,.74,.18);P.price.u.uW.value=5;P.price.u.uS.value=-1;P.pay.u.uA.value=0;c.U.uFog.value=.000052}
 window.__d=(x)=>{ds.prepend(cv);held=true;window.__dp=x;dv=-9;for(let i=0;i<2;i++)dashFrame(.016,true)};
 function frame(ts,force){
  if(!force)requestAnimationFrame(frame);const hr=hero.getBoundingClientRect().bottom>70,db=dash.getBoundingClientRect(),dr=!hr&&db.top<innerHeight&&db.bottom>0;if((!hr&&!dr||document.hidden||held)&&!force){last=ts;return}const home=dr?ds:stage;if(cv.parentNode!=home&&!force)home.prepend(cv);
  const raw=ts-last,dt=Math.min(.05,raw/1000)||.016;last=ts;time+=dt;since+=dt;
  // keep it smooth: lower the resolution if this machine is struggling
  if(raw<250&&!window.__rec){ema+=(raw-ema)*.05;if(++cnt>70){if(ema>26&&scale>.68){scale=Math.max(.68,scale*.88);c.size(W,H,scale);cnt=0}}}
  if(dr&&!force){dashFrame(dt);return}
  sp=still?scrollP():lerp(sp,scrollP(),1-Math.exp(-dt*6));if(window.__sp!=null)sp=window.__sp;
  if(sp<.02&&auto&&!held){left+=Math.min(1,raw/1000);if(left>HOLD[cur]&&!force)go(TOUR[(TOUR.indexOf(cur)+1)%TOUR.length]||0)}
  tabs.forEach((b,k)=>b.style.setProperty('--p',auto&&k+1==cur?cl(left/HOLD[cur]):+(k+1==cur)));
  moveT=still?1:Math.min(1,moveT+dt/(cur&&from.d>V[cur].d+1?4:3.2));
  const e=ease(moveT),b=V[cur],vw=view(cur,still?(cur?0:9):since,innerWidth/innerHeight);let p=v3(from.p,vw.p,e),t=v3(from.t,vw.t,e),f=lerp(from.f,vw.f,e),d=lerp(from.d,vw.d,e),sh_=lerp(from.shift,vw.shift,e);p[1]+=Math.sin(Math.PI*e)*Math.min(700,Math.hypot(vw.p[0]-from.p[0],vw.p[2]-from.p[2])*.12);
  if(b.o=='demand'){const H=Math.min(24,5+(still?13:Math.max(0,since-1.6)*1.12));d=lerp(from.d,lightAt(H),e)}
  now={p:v3(from.p,vw.p,e),t,f,d,shift:sh_};
  // scroll: leave the tour and fly over the city
  const u=sp*3.35;fly=u;if(u>0){const K=[{p,t,f,d,shift:sh_},...FLY],i=Math.min(K.length-2,Math.floor(u)),k=i>=K.length-1?1:ease(cl((u-i)*1.25)),a=K[i],z=K[i+1];p=v3(a.p,z.p,k);t=v3(a.t,z.t,k);f=lerp(a.f,z.f,k);d=lerp(a.d,z.d,k);sh_=lerp(a.shift,z.shift,k);p[1]+=Math.sin(Math.PI*k)*260;p[0]+=Math.sin(time*.1)*30}
  if(u>0&&innerWidth<innerHeight)f*=lerp(1,1.5,cl(u));
  c.cam.position.set(...p);c.cam.fov=f;const shift=innerWidth>innerHeight?sh_:sh_*(1-cl(u));c.cam.setViewOffset(W,H,-W*shift,innerWidth>innerHeight?0:H*.12*(1-cl(u)),W,H);c.cam.lookAt(...t);c.cam.updateMatrixWorld();c.setTod(d);
  // overlays
  const on=cl(1-u*2.4)*cl((moveT-.55)*3),s=since-1.6,o=b.o,q=still?1:0,set=(r,a,pp)=>{P[r].u.uA.value=a;P[r].u.uP.value=pp*1.004};
  const pr=o=='price'?on:0,sh=o=='share'?on:0,wa=o=='wait'?on:0,ps=q||ease(cl(s/4)),pa=q||cl(s/5.5),kw=q?.8:cl(s/9)*.92;
  set('price',pr,ps);set('shareA',sh,pa);set('shareB',sh,q||cl(pa/ma*mf,0,mf));set('wait',wa,kw);
  pin(L.a,P.price.at(0),pr);pin(L.b,P.price.at(1),pr*cl(ps*8-7));pin(L.r1,A[0],sh);pin(L.r2,B[0],sh);pin(L.m,B[mi],sh*cl((pa-ma)*14));pin(L.w,P.wait.at(1),wa);pin(L.k,P.wait.at(kw),wa*cl((.8-kw)*12));
  pin(L.t,{x:-330,y:95,z:560},o=='tip'?on*cl(s):0);const w=P.wait.at(1);c.pulse.position.x=w.x;c.pulse.position.z=w.z;c.pu.uA.value=wa;
  const zo=cl((u-2.35)*2.2);if(zo>0){if(zk!='six'){zk='six';c.setZones(z=>zs.demand[z]?zs.demand[z][18]/99:-1)}c.U.uTint.value=1;c.U.uReach.value=zo*9500;c.U.uPin.value.set(0,0,0)}else if(wa>0){zone('wait');c.U.uTint.value=1;c.U.uReach.value=q?9000:Math.max(0,s)*2300;c.U.uPin.value.copy(w)}else if(o=='demand'&&on>0){zk='';const H=Math.min(24,5+(q?13:Math.max(0,s)*1.12)),i=Math.floor(H),k=H-i,D=zs.demand;c.setZones(z=>{const r=D[z];return r?lerp(r[i%24],r[(i+1)%24],k)/99:-1});c.U.uTint.value=on;c.U.uReach.value=q?9000:Math.max(0,s+.6)*5200;c.U.uPin.value.set(0,0,0);clock.firstChild.textContent=(i%12||12)+(i%24<12?' am':' pm')}else c.U.uTint.value=0;clock.style.opacity=o=='demand'?on:0;
  stage.style.setProperty('--ui',cl(1-u*3));stage.classList.toggle('away',u>.33);beats.forEach((e,i)=>{const a=cl((u-i-.72)*5)*(i<2?cl((i+1.42-u)*5):1);e.style.opacity=a;e.style.transform=`translateY(${(1-a)*(u<i+1?40:-40)}px)`;e.style.visibility=a>.01?'visible':'hidden'});
  c.render(still?0:dt,time,{x:lerp(p[0],t[0],.6),z:lerp(p[2],t[2],.6)});
 }
 window.__f=(i,s,u=0)=>{stage.prepend(cv);auto=false;held=true;go(i);moveT=1;since=s;window.__sp=u/3.35;frame(performance.now(),true);frame(performance.now()+16,true)};window.__fps=()=>[Math.round(1000/ema),scale];
 requestAnimationFrame(frame);stage.classList.add('live');
}
window.ready=1;
