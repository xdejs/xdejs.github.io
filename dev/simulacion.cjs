const m=require('../motor.js'),fs=require('node:fs');
const n=m.bank(JSON.parse(fs.readFileSync(__dirname+'/../preguntas.json'))).length;
const candidates=[
 ['Uniforme',0,1,1,1],['Suave',.3,.75,1.8,1.2],['Inicial',.2,.6,2.5,1.4],
 ['Media',.3,.6,2.5,1.4],['Rápida',.4,.6,2.5,1.4],['Intensa',.1,.5,3,1.6]
];
const runs=200;
for(const size of [n,400]){
 const T=Math.ceil(size/30*4);
 console.log('Banco',size,'· cobertura tras',T,'tests ·',runs,'series de',2*T,'tests por ajuste');
 for(const [name,relax,right,wrong,blank] of candidates){
  const c={relax,right,wrong,blank};
  let seed=826135;
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  let seen=0,all={wrong:0,right:0,blank:0},again={...all};
  for(let trial=0;trial<runs;trial++){
   const w=Array(size).fill(1), encountered=new Set();
   let prev=[];
   for(let t=0;t<2*T;t++){
     const chosen=m.sample(w,false,rng);
     for(const [i,result] of prev){all[result]++;if(chosen.includes(i))again[result]++}
     for(let i=0;i<size;i++)w[i]=m.relax(w[i],c);
     prev=chosen.map(i=>{
       // Three equally frequent, fixed levels of difficulty. 10% omitted.
       const u=rng(),r=u<.1?'blank':u< [.95,.75,.45][i%3]?'right':'wrong';
       w[i]=m.adjust(w[i],r,c);
       encountered.add(i);
       return [i,r];
     });
     if(t===T-1)seen+=encountered.size;
   }
  }
  const pct=x=>(100*x).toFixed(2);
  console.log(name,'cobertura',pct(seen/(runs*size)),'repite tras fallo / blanco / acierto',...['wrong','blank','right'].map(k=>pct(again[k]/all[k])));
 }
}
