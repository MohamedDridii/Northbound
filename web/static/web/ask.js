// Shared by the pages that put a question to a trained model.
export const $=i=>document.getElementById(i),hour=h=>(h%12||12)+(h%24<12?' am':' pm');
const M=await fetch(new URL('zonemap.json',import.meta.url)).then(r=>r.json());export const names=new Map(M.zones.map(z=>[z[0],z[1]])),boro=new Map(M.zones.map(z=>[z[0],z[2]]));
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),A=[43,79,146],B=[163,79,131],C=[255,153,77];export const ramp=t=>`rgb(${t<.5?mix(A,B,t*2):mix(B,C,t*2-1)})`;
export function fillZones(s,keep=()=>true){for(const b of[...new Set(boro.values())].sort()){const g=document.createElement('optgroup');g.label=b;M.zones.filter(z=>z[2]==b&&keep(z[0])).sort((a,c)=>a[1].localeCompare(c[1])).forEach(z=>g.append(new Option(z[1],z[0])));s.append(g)}}
export function fillHours(s){for(let i=0;i<24;i++)s.append(new Option(hour(i),i))}
// the map: paint(zone) gives a colour or '', tell(zone) the hover text, pick(zone) reacts to a click
export function zoneMap({paint,tell,pick}){
 const map=$('map'),tip=document.querySelector('.tip'),[x,y,w,h]=M.box;map.setAttribute('viewBox',`${x-4} ${y-4} ${w+8} ${h+8}`);map.innerHTML=M.zones.map(z=>`<path d="${z[5]}" data-z="${z[0]}"/>`).join('');const paths=[...map.children];
 map.onclick=e=>{const z=+e.target.dataset?.z;if(z)pick(z)};map.onpointerleave=()=>tip.style.opacity=0;
 map.onpointermove=e=>{const z=+e.target.dataset?.z,t=z&&tell(z);if(!t){tip.style.opacity=0;return}const b=map.getBoundingClientRect();tip.innerHTML=`<b>${names.get(z)}</b>${t}`;tip.style.opacity=1;tip.style.transform=`translate(${Math.min(b.width-tip.offsetWidth,Math.max(0,e.clientX-b.left-tip.offsetWidth/2))}px,${e.clientY-b.top-tip.offsetHeight-14}px)`};
 return(sel,from)=>{paths.forEach(p=>{const z=+p.dataset.z;p.style.fill=paint(z);p.classList.toggle('sel',z==sel);p.classList.toggle('from',z==from)});for(const c of['.from','.sel']){const s=map.querySelector(c);if(s)map.append(s)}}}
export function say(big,small){const o=document.querySelector('output');o.firstChild.textContent=big;o.lastChild.textContent=small}
// only the newest question is answered, whatever order the replies come back in
let last=0;export async function ask(path){const n=++last;try{const r=await fetch(path);if(!r.ok)throw Error(r.status);const d=await r.json();return n==last?d:null}catch(e){if(n==last)say('–','The model is not answering. Check that the server is running, then change the question.');return null}}
export function nextThursday(){const n=new Date();n.setDate(n.getDate()+((4-n.getDay()+7)%7||7));return[n.getFullYear(),n.getMonth()+1,n.getDate()].map(v=>String(v).padStart(2,'0')).join('-')}
