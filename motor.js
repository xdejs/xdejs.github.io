"use strict";
const Motor = (() => {
  const CUT=65;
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
      const part=q.parte??'general';
      if(!['general','especifica'].includes(part))throw Error('Atal baliogabea: '+q.id);
      unique.set(key,{id:q.id,text:pregunta,opts,key:q.correcta,context,part,why:q.eu.explicacion||'',ref:q.eu.referencia||q.referencia||'',url:q.url||''});
    }
    if(unique.size<5)throw Error('Gutxienez 5 galdera behar dira.');
    return [...unique.values()];
  }
  // An exponential race gives successive draws proportional to remaining weights.
  function sample(weights,uniform=false,rng=Math.random,count=30){
    return weights.map((w,i)=>({i,t:-Math.log(1-rng())/(uniform?1:w)}))
      .sort((a,b)=>a.t-b.t).slice(0,count).map(o=>o.i);
  }
  function relax(w,c=config){return (1-c.relax)*w+c.relax}
  function adjust(w,result,c=config){return Math.max(.25,Math.min(4,w*c[result]))}
  function mark(q,a){return !a?'blank':q.key===a?'right':'wrong'}
  function plan(pool,mode,n,ratio){
    const sim=mode==='sim';
    if(!Number.isInteger(n)||n<5||n>100||(sim&&n%10)||!Number.isInteger(ratio)||ratio<0||ratio>100)
      throw Error('Egiaztatu galdera kopurua eta ehunekoa.');
    const g=pool.filter(q=>q.part==='general').length, e=pool.length-g;
    const target=Math.round(n*(sim?30:ratio)/100);
    const general=sim?target:Math.max(n-e,Math.min(g,target));
    const specific=n-general;
    const needG=Math.max(0,general-g),needE=Math.max(0,specific-e);
    return {n,general,specific,needG,needE,adjusted:general!==target,ready:!(needG||needE)};
  }
  function draw(pool,weights,mode,plan,rng=Math.random){
    if(!plan.ready)throw Error('Ez dago nahikoa galdera.');
    const result=[];
    for(const [part,count] of [['general',plan.general],['especifica',plan.specific]]){
      const group=pool.filter(q=>q.part===part);
      const indices=sample(group.map(q=>weights[q.id]??1),mode==='sim',rng,count);
      result.push(...indices.map(i=>group[i]));
    }
    for(let i=result.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [result[i],result[j]]=[result[j],result[i]];
    }
    return result;
  }
  function grade(items,answers){
    const totals={right:0,wrong:0,blank:0},n=items.length;
    items.forEach((q,i)=>totals[mark(q,answers[i])]++);
    const units=3*totals.right-totals.wrong;
    return {...totals,n,points:units/3,score:100*units/(3*n),pass:100*units>=CUT*3*n};
  }
  function forPart(row,part){
    if(part==='all')return row;
    const ids=[],answers=[],parts=[];
    let keys='';
    row.parts.forEach((p,i)=>{
      if(p!==part)return;
      ids.push(row.ids[i]);answers.push(row.answers[i]);keys+=row.keys[i];parts.push(p);
    });
    if(!ids.length)return null;
    return {...row,ids,keys,parts,answers,...grade([...keys].map(key=>({key})),answers)};
  }
  return {CUT,config,bank,sample,relax,adjust,mark,grade,plan,draw,forPart};
})();
if(typeof module!=='undefined')module.exports=Motor;
