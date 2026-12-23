import {$,hour,names,fillZones,fillHours,zoneMap,say,ask} from './ask.js';
const o=$('o'),z=$('z'),d=$('d'),m=$('m'),h=$('h'),w=$('w'),svg=$('week');let D;
const at=()=>+d.value*24+ +h.value,yes=s=>s>50; // day 0 is Sunday, as in the model
fillHours(h);
const paint=zoneMap({paint:k=>{const s=D?.scores[k];return s?yes(s[at()])?'#f2914b':'#2f4f92':''},tell:k=>D?.scores[k]?yes(D.scores[k][at()])?'Over ten minutes':'Within ten minutes':'',pick:k=>{if(D?.scores[k]){z.value=k;draw()}}});
const X=25,C=10,R=10,days=[1,2,3,4,5,6,0],short=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
svg.innerHTML=days.map((k,r)=>`<text x="0" y="${r*R+7}">${short[k]}</text>`+Array.from({length:24},(_,i)=>`<rect x="${X+i*C}" y="${r*R}" width="9" height="9" rx="1.5" data-t="${k*24+i}"><title>${short[k]} ${hour(i)}</title></rect>`).join('')).join('')+[0,6,12,18].map(i=>`<text x="${X+i*C}" y="79">${hour(i)}</text>`).join('');
const cells=[...svg.querySelectorAll('rect')];svg.onclick=e=>{const t=e.target.dataset?.t;if(t){d.value=Math.floor(t/24);h.value=t%24;draw()}};
function draw(){if(!D)return;const s=D.scores[z.value],v=s[at()];paint(z.value);
 say(yes(v)?'Yes':'No',(yes(v)?'The model expects a wait of more than ten minutes.':'The model expects a pickup within ten minutes.')+(Math.abs(v-50)<=5?' It is a close call.':''));
 cells.forEach(c=>{c.classList.toggle('y',yes(s[c.dataset.t]));c.classList.toggle('at',c.dataset.t==at())})}
async function load(){const r=await ask(`/api/wait?operator=${o.value}&month=${m.value}&accessible=${+w.checked}`);if(!r)return;D=r;if(!z.length){fillZones(z,k=>r.scores[k]);z.value=161}draw()}
{const n=new Date();d.value=5;m.value=n.getMonth()+1;h.value=18}
o.onchange=m.onchange=w.onchange=load;z.onchange=d.onchange=h.onchange=draw;load();
