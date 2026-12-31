import {$,ramp,fillZones,zoneMap,say,ask} from './ask.js';
const o=$('o'),z=$('z'),t=$('t'),svg=$('week'),pct=v=>Math.round(v*100)+'%',num=n=>n.toLocaleString('en-US'),few=100;let D;
const rate=k=>{const c=D?.zones[k];return c&&c[0]>=few?c[1]/c[0]:null},heat=v=>Math.min(1,Math.max(0,(v-.05)/.25));
const paint=zoneMap({paint:k=>rate(k)==null?'':ramp(heat(rate(k))),tell:k=>rate(k)==null?'':pct(rate(k))+' of rides with a tip',pick:k=>{if(rate(k)!=null){z.value=k;draw()}}});
svg.innerHTML=Array.from({length:100},(_,i)=>`<rect x="${i%20*10+.75}" y="${Math.floor(i/20)*10+.75}" width="7.5" height="7.5" rx="1.5"/>`).join('');const cells=[...svg.children];
// 100 squares that always add up: the largest remainders get the last ones
function share(parts){const n=parts.reduce((a,b)=>a+b),x=parts.map(p=>p/n*100),r=x.map(Math.floor);x.map((v,i)=>[v-r[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,100-r.reduce((a,b)=>a+b)).forEach(([,i])=>r[i]++);return r}
function draw(){
 const[n,tips,found,yes]=D.zones[z.value],s=share([found,tips-found,yes-found,n-tips-yes+found]),op=o.selectedOptions[0].text;paint(z.value);
 say(pct(tips/n),`of the ${num(n)} ${op} rides sampled here ended with a tip, from January to June 2025.`);
 let i=0;['y','miss','wrong','rest'].forEach((c,k)=>{for(let j=0;j<s[k];j++)cells[i++].setAttribute('class',c)});
 $('per').textContent=`In 100 rides from here, the model finds ${s[0]} of the ${s[0]+s[1]} tips, and expects ${s[2]} that never come.`}
// moving the threshold counts the same rides again; at the model's own threshold the counts are exact
function grade(){
 const k=+t.value,own=k==Math.floor(D.threshold*100),sum=a=>a.slice(k).reduce((x,y)=>x+y,0),[n,tips]=D.all,found=own?D.all[2]:sum(D.tip),yes=own?D.all[3]:found+sum(D.none);
 $('rec').textContent=pct(found/tips);$('pre').textContent=yes?pct(found/yes):'–';$('pre_').textContent=`of its yes answers are right. Saying yes to every ride gets ${pct(tips/n)}.`;
 $('set').textContent=own?'This is the setting chosen for the model.':k<D.threshold*100?'Says yes more easily than the model does.':'Says yes less easily than the model does.';
 t.setAttribute('aria-valuetext',`${pct(found/tips)} of tips found, ${yes?pct(found/yes):'none'} of yes answers right`)}
async function load(){
 const r=await ask(`/api/tips?operator=${o.value}`);if(!r)return;D=r;const was=z.value||161;z.replaceChildren();fillZones(z,k=>rate(k)!=null);z.value=was;if(!z.value)z.value=161;
 const m=r.factors[0][1];$('eff').innerHTML=r.factors.map(([name,v])=>`<li><span>${name}</span><i aria-hidden="true"><b style="width:${v/m*100}%"></b></i></li>`).join('');
 $('rule').textContent=`A simple rule, yes to airport rides only, is right ${pct(r.rule[1])} of the time but finds just ${pct(r.rule[0])} of tips. Tipping depends mostly on the rider, so a yes is a lead, not a certainty.`;
 draw();grade()}
o.onchange=load;z.onchange=draw;t.oninput=grade;load();
