import {$,hour,ramp,fillZones,fillHours,zoneMap,say,ask,nextThursday} from './ask.js';
const a=$('a'),b=$('b'),d=$('d'),h=$('h'),t=$('t'),svg=$('day'),pct=v=>(Math.round(v)==50?v.toFixed(1):Math.round(v))+'%';let D; // a decimal near 50, where the answer changes
fillHours(h);d.value=nextThursday();h.value=18;
const paint=zoneMap({paint:z=>D?.chances[z]?ramp(Math.min(1,Math.max(0,(D.chances[z][h.value]-40)/50))):'',tell:z=>D?.chances[z]?(z==a.value?'Pickup, ':'')+pct(D.chances[z][h.value]):'',pick:z=>{if(D?.chances[z]){b.value=z;draw()}}});
function draw(){
 if(!D)return;const i=+h.value,p=D.chances[b.value],v=p[i],top=p.indexOf(Math.max(...p));t.value=i;t.setAttribute('aria-valuetext',`${hour(i)}: ${pct(v)}`);paint(b.value,a.value);
 say(v>=50?'Yes':'No',`The model puts the chance at ${pct(v)}. `+(top==i?'This is the best hour of the day.':`The best hour is ${hour(top)}, at ${pct(p[top])}.`)+(D.rare.includes(+b.value)?' Few riders have asked to share this trip, so the estimate is less sure.':''));
 svg.setAttribute('viewBox','0 0 23 100');svg.innerHTML=[4,8,12,16,20].map(x=>`<line x1="${x}" x2="${x}" y1="0" y2="100"/>`).join('')+`<path class="u_" d="M0 50H23"/><path d="M${p.map((q,x)=>x+' '+(100-q)).join('L')}"/><line class="c" x1="${i}" x2="${i}" y1="0" y2="100"/>`}
async function load(){
 if(!d.checkValidity())return say('–','Choose a day between 2024 and 2027.');
 const r=await ask(`/api/shared?from=${a.value||161}&day=${d.value}`);if(!r)return;D=r;
 if(!a.length){for(const s of[a,b])fillZones(s,z=>r.chances[z]);a.value=161;b.value=79}
 draw()}
a.onchange=d.onchange=load;b.onchange=h.onchange=draw;t.oninput=()=>{h.value=t.value;draw()};load();
