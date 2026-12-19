"use strict";
const Motor = (() => {
  const N=30, CUT=19.5;
  const config={relax:.2, right:.6, wrong:2.5, blank:1.4};
  function bank(data) {
    const ids=new Set(), unique=new Map();
    for(const q of data.preguntas){
      if(q.anulada || !q.eu) continue;
      const {pregunta,opciones}=q.eu, opts=Array.from('ABCD',k=>opciones?.[k]);
      if(typeof q.id!=='string'||Object.hasOwn(Object.prototype,q.id)||typeof q.correcta!=='string'||!/^[\w.-]+$/.test(q.id||'') || ids.has(q.id) || !/^[ABCD]$/.test(q.correcta) ||
        [pregunta,...opts].some(x=>typeof x!=='string'||!x.trim())) throw Error('Galdera baliogabea: '+q.id);
      ids.add(q.id);
      const key=[pregunta,...opts].join('\n').replace(/\s+/g,' ').trim();
      if(unique.has(key))continue;
      let context=q.eu.contexto||'';
      if(q.id==='cga-20230204-B1-19'&&!context)
        context=data.preguntas.find(x=>x.id==='cga-20230204-B1-18')?.eu.pregunta.split(' Administrazioak bere gain')[0]||'';
      unique.set(key,{id:q.id,text:pregunta,opts,key:q.correcta,context});
    }
    if(unique.size<N)throw Error('Gutxienez 30 galdera behar dira.');
    return [...unique.values()];
  }
  // An exponential race gives successive draws proportional to remaining weights.
  function sample(weights,uniform=false,rng=Math.random){
    return weights.map((w,i)=>({i,t:-Math.log(1-rng())/(uniform?1:w)}))
      .sort((a,b)=>a.t-b.t).slice(0,N).map(o=>o.i);
  }
  function relax(w,c=config){return (1-c.relax)*w+c.relax}
  function adjust(w,result,c=config){return Math.max(.25,Math.min(4,w*c[result]))}
  function mark(q,a){return !a?'blank':q.key===a?'right':'wrong'}
  function grade(items,answers){
    const totals={right:0,wrong:0,blank:0};
    items.forEach((q,i)=>totals[mark(q,answers[i])]++);
    const score=(3*totals.right-totals.wrong)/3;
    return {...totals,score,pass:score>=CUT};
  }
  return {N,CUT,config,bank,sample,relax,adjust,mark,grade};
})();
if(typeof module!=='undefined')module.exports=Motor;
