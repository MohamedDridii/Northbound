import {$,hour,names,boro,ramp,fillZones,fillHours,zoneMap,say,ask,nextThursday} from './ask.js';
const o=$('o'),a=$('a'),b=$('b'),d=$('d'),h=$('h'),t=$('t'),temp=$('temp'),rain=$('rain'),svg=$('day'),usd=(v,n=0)=>'$'+v.toFixed(n);let D,top_=1,low=0;
fillZones(a);fillZones(b);fillHours(h);a.value=161;b.value=132;h.value=16;
d.value=nextThursday(); // as in the team's simulator
const paint=zoneMap({paint:z=>D?.prices[z]?ramp(Math.min(1,Math.max(0,(D.prices[z][h.value]-low)/(top_-low)))):'',tell:z=>D?.prices[z]?(z==a.value?'Pickup, ':'')+usd(D.prices[z][h.value]):'',pick:z=>{if(D?.prices[z]){b.value=z;draw()}}});
function draw(){
 if(!D)return;const i=+h.value,p=D.prices[b.value],u=D.usual[b.value],v=p[i];t.value=i;t.setAttribute('aria-valuetext',`${hour(i)}: ${usd(v)}`);paint(b.value,a.value);
 const e=D.error,op=o.selectedOptions[0].text;
 say(usd(v),(e?`Give or take ${usd(e)}, the average error for ${op} pickups in ${boro.get(+a.value)}. `:'')+(u?`This trip averaged ${usd(u[0])} in 2024${u[1]<15?`, but only ${u[1]} ${u[1]==1?'ride was':'rides were'} seen, so the estimate is less sure`:''}.`:'This trip was never seen in 2024, so the estimate is less sure.'));
 const m=Math.max(...p,u?u[0]:0)*1.12,y=q=>m-q;svg.setAttribute('viewBox',`0 0 23 ${m}`);
 svg.innerHTML=[4,8,12,16,20].map(x=>`<line x1="${x}" x2="${x}" y1="0" y2="${m}"/>`).join('')+(u?`<path class="u_" d="M0 ${y(u[0])}H23"/>`:'')+`<path d="M${p.map((q,x)=>x+' '+y(q)).join('L')}"/><line class="c" x1="${i}" x2="${i}" y1="0" y2="${m}"/>`}
// how good the model is: the same for every question, so it is drawn once
let scored=0;
function score(s){
 if(scored++)return;const pc=v=>Math.round(v*100)+'%',m=Math.max(...s.models.map(x=>x[1]))*1.04;
 $('tested').textContent=`Tested once on ${s.rides.toLocaleString('en-US')} rides from 2025 it had never seen.`;
 $('mae').textContent=usd(s.error[0],2);$('mae_').textContent=`per ride. The usual price of the trip misses by ${usd(s.error[1],2)}.`;
 $('in5').textContent=pc(s.within5[0]);$('in5_').textContent=`of rides were estimated within $5, against ${pc(s.within5[1])} with the usual price.`;
 $('algos').innerHTML=s.models.map(([n,e,r])=>`<li class="${r}"><span>${n}</span><i aria-hidden="true"><b style="width:${e/m*100}%"></b></i><var>${usd(e,2)}</var></li>`).join('')}
async function load(){
 if(!d.checkValidity()||!temp.checkValidity()||!rain.checkValidity())return say('–',!d.checkValidity()?'Choose a day between 2024 and 2027.':'Choose a temperature from -30 to 45 °C and rain from 0 to 50 mm/h.');
 const r=await ask(`/api/price?operator=${o.value}&from=${a.value}&day=${d.value}&temperature=${temp.value}&rain=${rain.value}`);if(!r)return;D=r;score(r.score);
 if(!temp.value)temp.value=r.weather[0];if(!rain.value)rain.value=r.weather[1];
 const s=Object.values(r.prices).flat().sort((x,y)=>x-y);low=s[Math.floor(s.length*.03)];top_=s[Math.floor(s.length*.95)];$('lo').textContent=usd(low)+' or less';$('hi').textContent=usd(top_)+' or more';draw()}
for(const x of[o,a,d,temp,rain])x.onchange=load;b.onchange=h.onchange=draw;t.oninput=()=>{h.value=t.value;draw()};load();
