// Eight facade materials drawn once at load: 16 x 16 bays each, colour in rgb, window glass in alpha.
import * as T from 'three';
export function facades(P=1024){
  const n=16,k=P/(64*n);let seed=5;const R=()=>(seed=seed*16807%2147483647)/2147483647;
  const mk=()=>{const a=document.createElement('canvas');a.width=a.height=P;return a.getContext('2d',{willReadFrequently:true})};
  // [wall colour, window x,y,w,h in 64ths of a bay, options]
  const K=[
   {w:[142,110,96],x:19,y:14,W:26,H:38,brick:1,sill:[186,176,160],lintel:[176,164,148],sash:1,ac:.12},
   {w:[180,168,150],x:19,y:13,W:26,H:39,stone:1,sill:[166,150,128],pier:1,sash:1,ac:.05},
   {w:[186,184,178],x:9,y:17,W:46,H:29,brick:.5,sill:[150,146,138],thirds:1,ac:.22},
   // Curtain walls use the glass mask for both panes and partly reflective spandrels.
   // Layer 3: neutral, 1.6 m. The spandrel used to span almost a quarter floor.
   {w:[70,78,84],curtain:true,pane:[45,55,64],glass:250,band:8,reflect:162,rail:3.5,metal:[124,133,140]},
   {w:[160,157,152],x:8,y:12,W:48,H:40,stone:.6,thirds:1,deep:1},
   {w:[150,130,114],x:20,y:12,W:24,H:41,brick:.6,sill:[190,184,170],lintel:[188,180,166],sash:1,ac:.15},
   // Layers 6 and 7: smoked blue, 1.5 m, and bronze-grey, 2.1 m. All floors 3.9 m.
   {w:[38,55,68],curtain:true,pane:[23,44,62],glass:204,band:6,reflect:162,rail:3,metal:[168,181,188]},
   {w:[99,89,79],curtain:true,pane:[95,79,65],glass:216,band:12,reflect:133,rail:2.5,metal:[137,125,109]}];
  const out=new Uint8Array(P*P*4*K.length);
  K.forEach((t,l)=>{const g=mk(),m=mk(),[r0,g0,b0]=t.w;m.fillStyle='#000';m.fillRect(0,0,P,P);g.fillStyle=`rgb(${t.w})`;g.fillRect(0,0,P,P);
    const rect=(x,col,a,b,w,h)=>{x.fillStyle=col;x.fillRect(a*k,b*k,w*k,h*k)},rgb=(q,f=1)=>`rgb(${q.map(v=>v*f|0)})`;
    if(t.brick)for(let y=0;y<P/k;y+=2)for(let x=0;x<P/k;x+=5){const f=1+(R()-.5)*.34*t.brick;rect(g,`rgb(${r0*f|0},${g0*f|0},${b0*f|0})`,x+(y%4?2.5:0),y,4.7,1.7)}
    if(t.stone)for(let y=0;y<P/k;y+=8)for(let x=0;x<P/k;x+=16){const f=1+(R()-.5)*.12*t.stone;rect(g,`rgb(${r0*f|0},${g0*f|0},${b0*f|0})`,x+(y%16?8:0),y,15.6,7.6)}
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const X=i*64,Y=j*64;
      if(t.pier){rect(g,rgb(t.w,1.10),X-5,Y,10,64);rect(g,rgb(t.w,.74),X+5,Y,1.5,64);rect(g,rgb(t.w,.86),X+t.x-2,Y+t.y+t.H+3,t.W+4,9)}
      if(t.curtain){
        // One random draw per bay preserves the seed for the masonry layers.
        const f=.95+R()*.10, w=t.rail, h=64-t.band;
        const mask=v=>`rgb(${v},${v},${v})`;
        rect(g,rgb(t.pane,f),X,Y,64,h);
        rect(g,rgb(t.w,f),X,Y+h,64,t.band);
        rect(m,mask(t.glass),X+w,Y+1,64-w,h-1);
        rect(m,mask(t.reflect),X+w,Y+h,64-w,t.band);
        rect(g,rgb(t.metal,.51),X,Y,64,1);
        rect(g,rgb(t.metal,.58),X,Y,w,64);
        rect(g,rgb(t.metal,1),X,Y,w*.68,64);
        continue;
      }
      if(t.deep){rect(g,rgb(t.w,.62),X+t.x-2,Y+t.y-2,t.W+4,4);rect(g,rgb(t.w,.72),X+t.x-2,Y+t.y,3,t.H)}
      rect(g,'rgb(26,29,33)',X+t.x,Y+t.y,t.W,t.H);rect(m,'#fff',X+t.x+1.4,Y+t.y+1.4,t.W-2.8,t.H-2.8);
      const bar=(a,b,w,h,col='rgb(74,72,68)')=>{rect(g,col,X+a,Y+b,w,h);rect(m,'#000',X+a,Y+b,w,h)};
      if(t.sash){bar(t.x,t.y+t.H/2-1,t.W,2.2);if(l!=1||R()<.3)bar(t.x+t.W/2-.8,t.y,1.6,t.H/2)}
      if(t.thirds){bar(t.x+t.W/3-1,t.y,2,t.H);bar(t.x+t.W*2/3-1,t.y,2,t.H)}
      if(t.ac&&R()<t.ac){bar(t.x+t.W/2-7,t.y+t.H-9,14,9,'rgb(150,148,142)');rect(g,'rgb(60,58,55)',X+t.x+t.W/2-7,Y+t.y+t.H,14,2)}
      if(t.sill){rect(g,rgb(t.sill),X+t.x-2,Y+t.y+t.H,t.W+4,3);rect(g,rgb(t.w,.55),X+t.x-2,Y+t.y+t.H+3,t.W+4,1.6)}
      if(t.lintel)rect(g,rgb(t.lintel),X+t.x-2,Y+t.y-5,t.W+4,5)}
    // canvas rows run down, building floors run up
    const a=g.getImageData(0,0,P,P).data,b=m.getImageData(0,0,P,P).data,o=l*P*P*4;for(let y=0;y<P;y++){const s=(P-1-y)*P*4,d=o+y*P*4;for(let x=0;x<P*4;x+=4){out[d+x]=a[s+x];out[d+x+1]=a[s+x+1];out[d+x+2]=a[s+x+2];out[d+x+3]=b[s+x]}}});
  const t=new T.DataArrayTexture(out,P,P,K.length);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
