import {$,hour,ramp,fillZones,fillHours,zoneMap,say,ask,nextThursday} from './ask.js';
const a=$('a'),b=$('b'),d=$('d'),h=$('h'),t=$('t'),svg=$('day'),pct=v=>(Math.round(v)==50?v.toFixed(1):Math.round(v))+'%';let D; // a decimal near 50, where the answer changes
const eff=$('eff'),lead=$('lead');let F,asked=0;
// the bars keep one scale and one order for the whole day, so moving the hour shows what changes
function weigh(){
 if(!F){eff.innerHTML='';lead.textContent='The factors are not available for this question.';return}
 const i=+h.value,m=Math.max(...F.flatMap(f=>f[1].map(Math.abs)))||1,first=F.reduce((x,y)=>Math.abs(y[1][i])>Math.abs(x[1][i])?y:x);
 lead.textContent=`“${first[0]}” counts most at ${hour(i)}. Effects are compared with the model's average, and are not proof of a cause.`;
 eff.innerHTML=F.map(([n,e])=>{const v=e[i],w=Math.abs(v)/m*50;return`<li><span>${n}</span><i aria-hidden="true"><b class="${v<0?'p':''}" style="left:${v<0?50-w:50}%;width:${w}%"></b></i><em>${v<0?'Lowers':'Raises'} the chance</em></li>`}).join('')}
async function why(){
 const n=++asked;let f=null;
 if(a.value&&b.value&&d.value&&d.checkValidity())try{const r=await fetch(`/api/shared-factors?from=${a.value}&to=${b.value}&day=${d.value}`);if(r.ok)f=(await r.json()).factors}catch{}
 if(n==asked){F=f;weigh()}}
fillHours(h);d.value=nextThursday();h.value=18;
const paint=zoneMap({paint:z=>D?.chances[z]?ramp(Math.min(1,Math.max(0,(D.chances[z][h.value]-40)/50))):'',tell:z=>D?.chances[z]?(z==a.value?'Pickup, ':'')+pct(D.chances[z][h.value]):'',pick:z=>{if(D?.chances[z]){b.value=z;draw();why()}}});
function draw(){
 if(!D)return;const i=+h.value,p=D.chances[b.value],v=p[i],top=p.indexOf(Math.max(...p));t.value=i;t.setAttribute('aria-valuetext',`${hour(i)}: ${pct(v)}`);paint(b.value,a.value);
 say(v>=50?'Yes':'No',`The model puts the chance at ${pct(v)}. `+(top==i?'This is the best hour of the day.':`The best hour is ${hour(top)}, at ${pct(p[top])}.`)+(D.rare.includes(+b.value)?' Few riders have asked to share this trip, so the estimate is less sure.':''));
 svg.setAttribute('viewBox','0 0 23 100');svg.innerHTML=[4,8,12,16,20].map(x=>`<line x1="${x}" x2="${x}" y1="0" y2="100"/>`).join('')+`<path class="u_" d="M0 50H23"/><path d="M${p.map((q,x)=>x+' '+(100-q)).join('L')}"/><line class="c" x1="${i}" x2="${i}" y1="0" y2="100"/>`}
async function load(){
 if(!d.checkValidity())return say('–','Choose a day between 2024 and 2027.'),why();
 const r=await ask(`/api/shared?from=${a.value||161}&day=${d.value}`);if(!r)return why();D=r;$('acc').textContent=(r.score.accuracy*100).toFixed(1)+'%';$('auc').textContent=r.score.auc.toFixed(3);
 if(!a.length){for(const s of[a,b])fillZones(s,z=>r.chances[z]);a.value=161;b.value=79}
 draw();why()}
a.onchange=d.onchange=load;b.onchange=()=>{draw();why()};h.onchange=()=>{draw();weigh()};t.oninput=()=>{h.value=t.value;draw();weigh()};
for(const x of document.querySelectorAll('[data-ask]'))x.onclick=()=>{if(D){[a.value,b.value,d.value,h.value]=x.dataset.ask.split(' ');load()}};
load();
