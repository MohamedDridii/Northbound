// The map answers the objective that the reader has scrolled to. Values are the team's own, per taxi zone.
const root=document.querySelector('.six3'),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const at=f=>fetch(new URL(f,import.meta.url)).then(r=>r.json()),[M,V]=await Promise.all([at('zonemap.json'),at('zones.json')]);
const svg=root.querySelector('.zones'),items=[...root.querySelectorAll('li')],cap=root.querySelector('figcaption b'),key=root.querySelector('.key'),tip=root.querySelector('.tip'),N=items.length;
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),A=[43,79,146],B=[163,79,131],C=[255,153,77],ramp=t=>`rgb(${t<.5?mix(A,B,t*2):mix(B,C,t*2-1)})`;
const hour=h=>(h%12||12)+(h<12?' am':' pm'),pct=v=>Math.round(v*100)+'%',cl=x=>Math.min(1,Math.max(0,x));
const rank=o=>{const s=Object.values(o).sort((a,b)=>a-b);return v=>s.findIndex(x=>x>=v)/(s.length-1)},waitRank=rank(V.wait);
let cur=-1,h=18,over=null,timer;
const VIEW=[
 {cap:()=>`Rides starting in each zone at ${hour(h)}`,key:['Few','Many'],t:z=>V.demand[z]?V.demand[z][h]/99:null,say:z=>V.demand[z]?`Busier than ${Math.min(99,V.demand[z][h])}% of zones at ${hour(h)}`:'No data'},
 {cap:()=>'Uber and Lyft rides that ended with a tip',key:['5%','30%'],t:z=>V.tips[z]==null?null:cl((V.tips[z]-.05)/.25),say:z=>V.tips[z]==null?'No data':`${pct(V.tips[z])} ended with a tip`},
 {cap:()=>'Estimated price of a ride, by pickup zone',key:['$18','$33'],t:z=>V.price[z]==null?null:cl((V.price[z]-17.6)/15.6),say:z=>V.price[z]==null?'No data':`$${V.price[z].toFixed(2)} estimated on average`},
 {cap:()=>'Shared-ride requests that found a second rider',key:['22%','71%'],t:z=>V.share[z]==null?null:cl((V.share[z]-.22)/.49),say:z=>V.share[z]==null?'No data':`${pct(V.share[z])} found a second rider`},
 {cap:()=>'Where the model expects longer waits',key:['Less','More'],t:z=>V.wait[z]==null?null:waitRank(V.wait[z]),say:z=>V.wait[z]==null?'No data':`Longer waits expected than in ${Math.round(waitRank(V.wait[z])*100)}% of zones`},
 {cap:()=>'Taxi share of the sampled rides, in March 2025',key:['0%','100%'],t:z=>V.taxi[z]??null,say:z=>V.taxi[z]==null?'No data':`${pct(V.taxi[z])} taxis`}];
const [bx,by,bw,bh]=M.box;svg.setAttribute('viewBox',`${bx-4} ${by-4} ${bw+8} ${bh+8}`);
svg.innerHTML=M.zones.map(([,,,x,y,d])=>`<path d="${d}" style="--w:${(Math.hypot(x-430,y-270)/900).toFixed(2)}s"/>`).join('');
const paths=[...svg.children];
function paint(){const v=VIEW[cur];paths.forEach((p,i)=>{const t=v.t?v.t(M.zones[i][0]):null;p.style.fill=t==null?'':ramp(t)});cap.textContent=v.cap();key.hidden=!v.key;if(v.key){key.children[0].textContent=v.key[0];key.children[2].textContent=v.key[1]}label()}
function label(e){const v=VIEW[cur];if(!over||!v.say){tip.style.opacity=0;return}const z=M.zones[paths.indexOf(over)];tip.innerHTML=`<b>${z[1]}</b>${v.say(z[0])}`;tip.style.opacity=1;if(e){const b=svg.getBoundingClientRect(),x=Math.min(b.width-tip.offsetWidth,Math.max(0,e.clientX-b.left-tip.offsetWidth/2));tip.style.transform=`translate(${x}px,${e.clientY-b.top-tip.offsetHeight-16}px)`}}
function show(i){if(i==cur)return;cur=i;items.forEach((e,k)=>{e.classList.toggle('on',k==i);e.querySelector('button').setAttribute('aria-expanded',k==i)});svg.classList.remove('quick');h=18;paint();clock()}
// objective 1 plays the day, one hour at a time, only while it is on screen
let seen=false;function clock(){clearInterval(timer);if(cur==0&&seen&&!still)timer=setInterval(()=>{svg.classList.add('quick');h=(h+1)%24;paint()},900)}
new IntersectionObserver(e=>{seen=e[0].isIntersecting;clock()}).observe(svg);
const room=()=>root.offsetHeight-innerHeight,follow=()=>{const b=root.getBoundingClientRect();if(b.bottom>0&&b.top<innerHeight)show(Math.min(N-1,Math.floor(cl(-b.top/room())*N)))};
root.classList.add('live');show(0);follow();addEventListener('scroll',follow,{passive:true});addEventListener('resize',follow);
items.forEach((e,i)=>e.querySelector('button').onclick=()=>scrollTo({top:root.offsetTop+room()*(i+.5)/N,behavior:still?'auto':'smooth'}));
svg.onpointermove=e=>{const p=e.target.closest('path');if(p!=over){over?.classList.remove('at');over=p;if(p){p.classList.add('at');svg.append(p)}}label(e)};
svg.onpointerleave=()=>{over?.classList.remove('at');over=null;label()};
