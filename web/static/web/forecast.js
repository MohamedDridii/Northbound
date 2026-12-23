// Asks the trained model (/api/demand) for a week of forecasts, then answers the question on the page.
const $=i=>document.getElementById(i),M=await fetch(new URL('zonemap.json',import.meta.url)).then(r=>r.json()),names=new Map(M.zones.map(z=>[z[0],z[1]]));
const sel={s:$('s'),z:$('z'),d:$('d'),h:$('h')},T=$('t'),map=$('map'),wk=$('week'),out=document.querySelector('output'),tip=document.querySelector('.tip'),play=$('play');
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),A=[43,79,146],B=[163,79,131],C=[255,153,77],ramp=t=>`rgb(${t<.5?mix(A,B,t*2):mix(B,C,t*2-1)})`;
const hour=h=>(h%12||12)+(h%24<12?' am':' pm'),num=n=>n.toLocaleString('en-US'),cache={};
let D,top_=1,zone=161,t=18,timer;
const ask=s=>cache[s]??=fetch('/api/demand?service='+s).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).catch(e=>{delete cache[s];throw e});
async function load(s){
 if(s!='all')return ask(s);
 const all=await Promise.all(['Yellow','Green','HVFHV'].map(ask)),sum={start:all[0].start,forecast:{},before:{}};
 for(const a of all)for(const k of['forecast','before'])for(const z in a[k])sum[k][z]=sum[k][z]?sum[k][z].map((v,i)=>v+a[k][z][i]):a[k][z];return sum}
const [x,y,w,h]=M.box;map.setAttribute('viewBox',`${x-4} ${y-4} ${w+8} ${h+8}`);map.innerHTML=M.zones.map(z=>`<path d="${z[5]}" data-z="${z[0]}"/>`).join('');const paths=[...map.children];
for(const b of[...new Set(M.zones.map(z=>z[2]))].sort()){const g=document.createElement('optgroup');g.label=b;M.zones.filter(z=>z[2]==b).sort((a,c)=>a[1].localeCompare(c[1])).forEach(z=>g.append(new Option(z[1],z[0])));sel.z.append(g)}
for(let i=0;i<24;i++)sel.h.append(new Option(hour(i),i));
const line=a=>'M'+a.map((v,i)=>`${i} ${v}`).join('L');
function draw(){
 const f=D.forecast[zone],i=t%24;sel.z.value=zone;sel.d.value=t-i;sel.h.value=i;T.value=t;
 paths.forEach(p=>{const v=D.forecast[p.dataset.z];p.style.fill=v?ramp(Math.min(1,Math.sqrt(v[t]/top_))):'';p.classList.toggle('none',!v);p.classList.toggle('sel',p.dataset.z==zone)});
 const s=map.querySelector('.sel');if(s)map.append(s);
 if(!f){out.firstChild.textContent='–';out.lastChild.textContent='Too few of these rides start here to make a forecast. Try another service or zone.';wk.innerHTML='';return}
 const b=D.before[zone],m=Math.max(1,...f,...b);out.firstChild.textContent=num(f[t]);out.lastChild.textContent=`${f[t]==1?'ride':'rides'} expected between ${hour(i)} and ${hour(i+1)}. The same hour a week earlier had ${num(b[t])}.`;
 wk.setAttribute('viewBox',`0 0 167 ${m}`);wk.innerHTML=[1,2,3,4,5,6].map(d=>`<line x1="${d*24}" x2="${d*24}" y1="0" y2="${m}"/>`).join('')+`<path class="p" d="${line(b.map(v=>m-v))}"/><path d="${line(f.map(v=>m-v))}"/><line class="c" x1="${t}" x2="${t}" y1="0" y2="${m}"/>`;
 T.setAttribute('aria-valuetext',`${sel.d.selectedOptions[0]?.text}, ${hour(i)}: ${f[t]} rides`)}
async function service(){
 out.setAttribute('aria-busy','true');
 try{D=await load(sel.s.value)}catch(e){stop();out.firstChild.textContent='–';out.lastChild.textContent='The model is not answering. Check that the server is running, then choose a service again.';return}finally{out.removeAttribute('aria-busy')}
 const v=Object.values(D.forecast).flat().sort((a,b)=>a-b);top_=Math.max(1,v[Math.floor(v.length*.995)]);
 if(!sel.d.length){const s=new Date(D.start+'Z'),o={timeZone:'UTC'};for(let i=0;i<7;i++){const d=new Date(+s+i*864e5);sel.d.append(new Option(d.toLocaleDateString('en-GB',{...o,weekday:'long',day:'numeric',month:'long'}).replace(',',''),i*24));const e=document.createElement('span');e.textContent=d.toLocaleDateString('en-GB',{...o,weekday:'short',day:'numeric'});document.querySelector('.days').append(e)}const y=new Date(+s+6*864e5);document.querySelector('.lg em').textContent=`Forecast, ${s.getUTCDate()} to ${y.toLocaleDateString('en-GB',{...o,day:'numeric',month:'long',year:'numeric'})}`;t=24+18}
 draw()}
function stop(){clearInterval(timer);timer=0;play.textContent='Play the week'}
play.onclick=()=>{if(timer)return stop();if(!D)return;play.textContent='Pause';timer=setInterval(()=>{t=(t+1)%168;draw()},280)};
sel.s.onchange=service;sel.z.onchange=()=>{zone=+sel.z.value;draw()};sel.d.onchange=sel.h.onchange=()=>{stop();t=+sel.d.value+ +sel.h.value;draw()};T.oninput=()=>{stop();t=+T.value;draw()};
map.onclick=e=>{const z=e.target.dataset?.z;if(z&&D?.forecast[z]){zone=+z;draw()}};
map.onpointermove=e=>{const z=e.target.dataset?.z;if(!z||!D){tip.style.opacity=0;return}const v=D.forecast[z],b=map.getBoundingClientRect();tip.innerHTML=`<b>${names.get(+z)}</b>${v?num(v[t])+' rides':'Too few rides to forecast'}`;tip.style.opacity=1;tip.style.transform=`translate(${Math.min(b.width-tip.offsetWidth,Math.max(0,e.clientX-b.left-tip.offsetWidth/2))}px,${e.clientY-b.top-tip.offsetHeight-14}px)`};map.onpointerleave=()=>tip.style.opacity=0;
service();
