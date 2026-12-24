"use strict";
const Charts=(()=>{
 const ink='#2756d7',green='#13846b',red='#d84954',blue='#6da8ee',amber='#ad620c';
 const label=(x,y,t,anchor='end')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${t}</text>`;
 const line=(x,y,b,c,color='#e1e6f0',dash='')=>`<path d="M${x},${y} L${b},${c}" stroke="${color}" stroke-width="1.2" stroke-dasharray="${dash}"/>`;
 const series=(pts,color,width=2.3)=>`<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
 const svg=(s,title)=>`<svg class="plot" viewBox="0 0 342 168" role="img" aria-label="${title}">${s}</svg>`;
 const y=v=>12+0.96*(100-v);
 const round=v=>Math.round(v*10)/10;
 function timeline(rows,stack=false,mini=false){
   const n=rows.length, cols=Math.max(n,mini?10:1), step=298/cols;
   const x=i=>round(34+(i+.5)*step);
   // Aggregate long series by chronological windows at phone resolution.
   const group=Math.max(1,Math.ceil(n/90)),points=[];
   for(let i=0;i<n;i+=group){
     const chunk=rows.slice(i,i+group);
     const mean=k=>chunk.reduce((a,r)=>a+(k==='score'?r.score:r[k]/r.n),0)/chunk.length;
     points.push({x:x(i+(chunk.length-1)/2),score:mean('score'),right:mean('right'),wrong:mean('wrong'),blank:mean('blank'),end:i+chunk.length});
   }
   let s='';
   for(const v of stack?[0,50,100]:[-33.33,0,33,100]){
     const h=stack?140-1.28*v:y(v);
     s+=line(34,h,332,h)+label(28,h+4,Math.round(v)+'%');
   }
   if(stack){
     const width=Math.min(34,step*group*.74);
     for(const p of points){
       let h=140;
       for(const [k,col] of [['right',green],['wrong',red],['blank',blue]]){
         let height=p[k]*128; h-=height;
         s+=`<rect x="${p.x-width/2}" y="${h}" width="${width}" height="${height}" fill="${col}"/>`;
       }
     }
   }else{
     const path=points.map(p=>p.x+','+round(y(p.score)));
     if(n>1)s+=`<polygon points="${points[0].x},140 ${path.join(' ')} ${points.at(-1).x},140" fill="#3264e7" opacity=".065"/>`;
     s+=line(34,y(65),332,y(65),'#7686a2','5 4')+label(28,y(65)+4,'65%')+series(path,ink);
     if(!mini){
       const avg=points.filter(p=>p.end>=10).map(p=>p.x+','+round(y(rows.slice(p.end-10,p.end).reduce((a,r)=>a+r.score,0)/10)));
       s+=series(avg,amber);
       if(avg.length===1)s+=`<circle cx="${avg[0].split(',')[0]}" cy="${avg[0].split(',')[1]}" r="3" fill="${amber}"/>`;
     }
     if(n<=50)for(const p of points)s+=`<circle cx="${p.x}" cy="${y(p.score)}" r="${n<=15?4.7:2.6}" fill="${ink}" stroke="white" stroke-width="1.4"/>`;
   }
   const ticks=cols<=10?Array.from({length:cols},(_,i)=>i):[0,Math.floor(cols/2),cols-1];
   for(const i of ticks)s+=label(x(i),160,rows[i]?.order??i+1,cols<=10?'middle':i===0?'start':i===cols-1?'end':'middle');
   if(!n)s+=label(183,94,'Oraindik ez dago emaitzarik','middle');
   return svg(s,stack?'Erantzunen ehunekoak':'Azterketa bakoitzeko puntuazioa')+(group>1?`<small>${group} azterketako multzoen batezbestekoak</small>`:'');
 }
 function density(rows){
   const v=rows.map(r=>r.score),n=v.length,avg=v.reduce((a,b)=>a+b)/n;
   const x=z=>round(18+2.31*(z+100/3));
   let s=line(18,140,326,140);
   for(const z of [-100/3,0,33,65,100])s+=label(x(z),158,Math.round(z)+'%','middle');
   if(n<10){
     const seen={};
     for(const z of v){
       const col=Math.round(z/4);seen[col]=(seen[col]||0)+1;
       s+=`<circle cx="${x(z)}" cy="${146-13*seen[col]}" r="5" fill="${z>=65?green:red}"/>`;
     }
   }else{
     const sd=Math.sqrt(v.reduce((a,z)=>a+(z-avg)**2,0)/(n-1));
     const h=Math.max(2,1.06*sd*n**(-.2));
     const kernel=z=>Math.exp(-.5*(z/h)**2);
     // Reflected Gaussian kernels at the two attainable score boundaries.
     const d=Array.from({length:161},(_,i)=>{
       const z=(i-40)*5/6;
       return v.reduce((sum,t)=>sum+kernel(z-t)+kernel(z+t+200/3)+kernel(z+t-200),0)/(n*h*Math.sqrt(2*Math.PI));
     });
     const max=Math.max(...d);
     for(const [a,b,col] of [[0,118,red],[118,160,green]]){
       const pts=d.slice(a,b+1).map((val,i)=>x((a+i-40)*5/6)+','+round(140-val/max*121));
       s+=`<polygon points="${x((a-40)*5/6)},140 ${pts.join(' ')} ${x((b-40)*5/6)},140" fill="${col}" opacity=".17"/>`+series(pts,col);
     }
   }
   s+=line(x(65),8,x(65),140,'#627593','4 3')+line(x(avg),8,x(avg),140,ink);
   return svg(s,'Puntuazioen banaketa');
 }
 return {timeline,density};
})();
