import {$,ramp,fillZones,zoneMap,say,ask} from './ask.js';
const z=$('z'),d=$('d'),h=$('h'),t=$('t'),svg=$('day'),views=[...document.querySelectorAll('.seg button')],pct=v=>Math.round(v)+'%';let D,kinds=0;
// the five kinds of zone found by K-means, numbered as in the model file
const KIND={2:['#ff994d','Manhattan taxi zones'],0:['#d56aa3','Going-out neighborhoods'],1:['#3d68bd','Residential, Uber and Lyft'],4:['#8796c4','Suburbs with car services'],3:['#ffe0b0','Airports and long trips']};
const now=k=>D?.zones[k]?.[0][h.value]??null;
const paint=zoneMap({paint:k=>kinds?KIND[D?.types[k]]?.[0]||'':now(k)==null?'':ramp(now(k)/100),tell:k=>kinds?KIND[D?.types[k]]?.[1]||'':now(k)==null?'':pct(now(k))+' taxis',pick:k=>{if([...z.options].some(o=>o.value==k)){z.value=k;draw()}}});
const line=a=>{let on=0;return a.map((v,x)=>v==null?(on=0,''):(on++?'L':'M')+x+' '+(100-v)).join('')};
function draw(){
 if(!D)return;const i=+h.value,[p,real]=D.zones[z.value]||[Array(5).fill(null),Array(5).fill(null)],v=p[i],kind=KIND[D.types[z.value]];t.value=i;t.setAttribute('aria-valuetext',h.selectedOptions[0].text+(v==null?'':': '+pct(v)));paint(z.value);
 if(v==null)say('–','Too few rides were seen here at that time to give an answer.');
 else say(pct(v),`of the sampled rides, so ${v>50?'taxis lead':'Uber, Lyft and car services lead'}. It turned out to be ${pct(real[i])}.`);
 svg.setAttribute('viewBox','0 0 4 100');svg.innerHTML=[1,2,3].map(x=>`<line x1="${x}" x2="${x}" y1="0" y2="100"/>`).join('')+`<path class="u_" d="${line(real)}"/><path d="${line(p)}"/><line class="c" x1="${i}" x2="${i}" y1="0" y2="100"/>`;
 document.querySelectorAll('.kinds li').forEach(l=>l.classList.toggle('on',kind&&l.dataset.k==D.types[z.value]))}
async function load(){
 if(!d.checkValidity())return say('–','Choose a day in March 2025.');
 const r=await ask(`/api/taxi-share?day=${d.value}`);if(!r)return;D=r;const was=z.value||161;z.replaceChildren();fillZones(z,k=>r.zones[k]);z.value=was;if(!z.value)z.value=161;
 $('err').textContent=r.score.error+' points';$('err_').textContent=`between the prediction and what happened. Repeating last week's share misses by ${r.score.naive.toFixed(1)}.`;$('led').textContent=(r.score.leader*100).toFixed(1)+'%';draw()}
views.forEach((b,i)=>b.onclick=()=>{kinds=i;views.forEach(x=>x.setAttribute('aria-pressed',x==b));$('k0').hidden=!!i;$('k1').hidden=!i;draw()});
$('kinds').innerHTML=[[2,'Yellow taxis, short trips, a late-afternoon peak.'],[0,'Evenings, nights and weekends, with some green taxis.'],[1,'Morning departures and more shared rides.'],[4,'Cars booked from a base, on weekdays.'],[3,'Long, expensive rides and longer waits.']].map(([k,s])=>`<li data-k="${k}"><i style="background:${KIND[k][0]}"></i><div><b>${KIND[k][1]}</b><span>${s}</span></div></li>`).join('');
d.onchange=load;z.onchange=h.onchange=draw;t.oninput=()=>{h.value=t.value;draw()};load();
