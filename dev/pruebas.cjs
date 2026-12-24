// Pruebas independientes de red. La interfaz se ejercita con un DOM y almacenamiento de prueba.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
process.chdir(__dirname+'/..');
const read=f=>fs.readFileSync(f,'utf8');
const bank=JSON.parse(read('preguntas.json')),m=require('../motor.js'),pool=m.bank(bank);
assert.ok(pool.length>=30);
assert.equal(new Set(pool.map(q=>q.id)).size,pool.length);
assert.equal(new Set(pool.map(q=>q.text+JSON.stringify(q.opts))).size,pool.length);
const extra=structuredClone(bank.preguntas[0]);extra.id='extra';extra.eu.pregunta+=' (proba)';
assert.equal(m.bank({preguntas:[...bank.preguntas,extra]}).length,pool.length+1);
const seeded=()=>{let seed=123;return ()=>((seed=seed*16807%2147483647)/2147483647)};
const weights=pool.map((_,i)=>i%2?.25:4);
assert.deepEqual(m.sample(weights,true,seeded()),m.sample(weights.map(()=>1),false,seeded()));
assert.notDeepEqual(m.sample(weights,true,seeded()),m.sample(weights,false,seeded()));
for(let t=0;t<500;t++)assert.equal(new Set(m.sample(weights)).size,30);
const items=pool.slice(0,30);
for(let ok=0;ok<=30;ok++)for(let fail=0;fail<=30-ok;fail++){
 const r=m.grade(items,items.map((q,i)=>i<ok?q.key:i<ok+fail?(q.key==='A'?'B':'A'):null));
 assert.equal(r.pass,3*ok-fail>=58.5);assert.equal(r.score,100*(3*ok-fail)/90);assert.equal(r.blank,30-ok-fail);
}
console.log('OK · banco, ampliación, sorteos y 496 combinaciones de puntuación');
const expanded=[...pool,...Array.from({length:100},(_,i)=>({...pool[0],id:'test-'+i,part:'especifica'}))];
const onlyGeneral=pool.filter(q=>q.part==='general');
const limited=[...onlyGeneral,{...pool[0],id:'test-a',part:'especifica'}];
for(let n=5;n<=100;n++){
 for(const ratio of [0,20,50,80,100]){
   const p=m.plan(expanded,'train',n,ratio);
   const exam=m.draw(expanded,{},'train',p);
   assert.equal(exam.filter(q=>q.part==='general').length,Math.round(n*ratio/100));
   assert.equal(new Set(exam.map(q=>q.id)).size,n);
 }
 if(n%10===0){
   const p=m.plan(expanded,'sim',n,0);
   const exam=m.draw(expanded,{},'sim',p,seeded());
   assert.equal(exam.filter(q=>q.part==='general').length,n*3/10);
   assert.deepEqual(exam,m.draw(expanded,{[exam[0].id]:.25},'sim',p,seeded()));
 }
}
assert.equal(m.plan(limited,'train',30,20).general,29);
assert.equal(m.plan(limited,'sim',30,20).needE,20);
assert.throws(()=>m.draw(limited,{},'sim',m.plan(limited,'sim',30,20)));
const row={ids:items.map(q=>q.id),keys:'A'.repeat(30),answers:Array(24).fill('A').concat(Array(6).fill('B')),parts:Array(6).fill('general').concat(Array(24).fill('especifica'))};
assert.equal(m.forPart(row,'general').score,100);
assert.equal(m.forPart(row,'especifica').score,200/3);
assert.equal(m.forPart({...row,parts:Array(30).fill('general')},'especifica'),null);
assert.equal(m.grade(items.slice(0,20),items.slice(0,13).map(q=>q.key)).pass,true);
console.log('OK · 480 proporciones de entrenamiento, 10 simulacros, falta de banco, desglose y corte exacto');
const elements={},events={};
const doc={querySelector:s=>elements[s]??=( {innerHTML:'',focus(){},showModal(){this.open=true},close(){this.open=false}}),addEventListener(k,f){events[k]=f}};
const context=vm.createContext({console,document:doc,window:{scrollTo(){}},location:{pathname:'/aztergela/'},navigator:{},crypto,structuredClone,setTimeout:()=>0,clearTimeout(){}});
const run=code=>vm.runInContext(code,context);
let saved;
context.write=(data)=>{saved=structuredClone(data)};
run(read('motor.js'));run(read('grafikoak.js'));run(read('app.js').split('init().catch(error);')[0]);
context.pool=pool;context.expanded=expanded;context.limited=limited;
run('bank=pool; lookup=new Map(bank.map(q=>[q.id,q]));state=initial(); commit=async d=>{state=d;write(d)};render()');
const step=k=>run('action('+JSON.stringify(k)+')');
const html=()=>elements['#app'].innerHTML;
const restore=()=>{context.snapshot=structuredClone(saved);run('state=validate(snapshot);mode=state.active?.mode||mode;go(state.active?"exam":"home")')};
(async()=>{
 assert.match(html(),/Azterketa hasi/);
 assert.doesNotMatch(html(),/<img|brand|ikurra.svg|Aztergela/);
 assert.match(read('index.html'),/name="color-scheme" content="only light"/);
 assert.match(read('style.css'),/color-scheme:only light/);
 assert.match(read('style.css'),/body,#app,main,.exam h1\{background-color:#fff/);
 assert.equal(JSON.parse(read('app.webmanifest')).background_color,'#ffffff');
 await step('start');await step('answer:A');assert.equal(saved.active.pos,0);
 await step('answer:A');assert.equal(saved.active.answers[0],null);
 await step('answer:B');await step('next');restore();assert.equal(run('state.active.pos'),1);
 await step('prev');assert.match(html(),/aria-pressed="true"/);
 await step('pause');await step('discard-ok');assert.equal(saved.active,null);
 run('bank=limited;render()');
 assert.match(html(),/29 orokor · 1 espezifiko/);
 await step('mode:sim');assert.match(html(),/data-act="start" disabled/);
 await step('start');assert.equal(saved.active,null);
 await step('mode:train');
 events.input({target:{id:'size',value:'7'}});
 events.input({target:{id:'ratio',value:'100'}});
 await step('start');assert.equal(saved.active.items.length,7);
 assert.equal(saved.active.items.filter(q=>q.part==='especifica').length,0);
 for(let i=0;i<6;i++)await step('next');
 await step('finish-ok');restore();assert.equal(saved.history[0].n,7);
 for(let i=0;i<6;i++)await step('next');
 await step('reveal');await step('stats');await step('section:especifica');
 assert.equal(run('records().length'),0);
 await step('section:general');assert.equal(run('records()[0].n'),7);
 await step('reset-stats-ok');await step('home');
 run('bank=expanded;lookup=new Map(bank.map(q=>[q.id,q]));part="all";configure("train",30);configure("ratio",20);render()');
 for(const mode of ['train','sim']){
   await step('mode:'+mode);await step('start');
   const a=saved.active;
   assert.equal(a.items.filter(q=>q.part==='general').length,mode==='sim'?9:6);
   assert.doesNotMatch(html(),/Azalpena/);
   for(let i=0;i<30;i++){
     if(i<21)await step('answer:'+a.items[i].key);
     else if(i<24)await step('answer:'+(a.items[i].key==='A'?'B':'A'));
     if(i!==29)await step('next');
   }
   await step('finish');await step('finish-ok');restore();
   assert.equal(saved.history.at(-1).score,200/3);
   assert.equal(run('records().length'),0);
   for(let i=0;i<30;i++){
     assert.equal(html().includes('Azalpena'),!!a.items[i].why);
     assert.doesNotMatch(html(),/Gaindituta|Emaitzen bilakaera/);
     assert.match(html(),i<21?/option right/:i<24?/option wrong/:/option blank/);
     if(i!==29)await step('next');
   }
   await step('reveal');assert.match(html(),/Gaindituta/);
   await step('stats');assert.equal(run('records().length'),1);await step('home');
 }
 assert.equal(saved.history.length,2);
 const before=structuredClone(saved);
 const old=structuredClone(before);old.version=1;
 for(const r of old.history){delete r.parts;r.score=20;r.ids=onlyGeneral.slice(0,30).map(q=>q.id)}
 context.old=old;
 assert.equal(run('validate(old).history[0].score'),200/3);
 assert.equal(run('validate(old).history[0].parts.every(p=>p==="general")'),true);
 console.log('OK · migración, filtros, selección de tamaño, vista de justificaciones');
 await step('stats');assert.match(html(),/Estatistikak berrezarri/);
 await step('reset-stats');assert.match(elements['#dialog'].innerHTML,/reset-stats-ok/);
 await step('close');assert.deepEqual(saved,before);
 await step('reset-stats');await step('reset-stats-ok');
 assert.equal(saved.history.length,0);assert.deepEqual(saved.weights,before.weights);
 assert.match(html(),/Oraindik ez dago emaitzarik/);assert.doesNotMatch(html(),/data-act="record:/);
 await step('mode:train');assert.equal(run('records().length'),0);
 assert.match(html(),/data-act="reset-stats" disabled/);
 saved=structuredClone(before);restore();await step('start');await step('answer:C');
 const exam=structuredClone(saved.active);
 await step('pause');await step('stats');await step('reset-stats');await step('reset-stats-ok');restore();
 assert.deepEqual(saved.active,exam);assert.deepEqual(saved.weights,before.weights);
 for(let i=0;i<29;i++)await step('next');
 await step('finish');await step('finish-ok');await step('next');
 saved.history.unshift(...before.history);restore();
 const review=structuredClone(saved.active);
 await step('pause');await step('pause-ok');await step('stats');await step('reset-stats');await step('reset-stats-ok');
 assert.deepEqual(saved.active,review);assert.equal(saved.history.length,1);assert.equal(run('records().length'),0);
 restore();for(let i=1;i<29;i++)await step('next');await step('reveal');assert.match(html(),/Gainditu gabe/);
 console.log('OK · cabecera sin logo, tema claro, cancelación y borrado en ambos modos, pesos, sesión y revisión conservados');
 saved=structuredClone(before);restore();
 await step('reset-ok');assert.equal(Object.keys(saved.weights).length,0);assert.equal(saved.history.length,2);
 restore();assert.throws(()=>run('validate({...state,weights:{foo:5}})'));
 assert.throws(()=>run('validate({...state,history:[{mode:"sim"}]})'));
 run('state.history=Array.from({length:1100},(_,i)=>({...state.history[0],score:(i%41)-10}));mode="train";go("stats")');
 assert.doesNotMatch(html(),/NaN|undefined|Infinity/);assert.match(html(),/1100 azterketa/);
 assert.equal(html().match(/data-act="record:/g).length,1150);
 console.log('OK · sesiones, reanudación, revisión sin nota, modos, restauración, reinicio e historial largo');
 const handlers={},scope='https://example.org/aztergela/',cache=new Map();
 const store={addAll:async requests=>{for(const r of requests){const path=r.url.slice(scope.length)||'index.html';cache.set(r.url,fs.readFileSync(path))}},match:async r=>cache.get(r.url)};
 const worker={self:{registration:{scope},clients:{claim(){}},addEventListener:(k,fn)=>handlers[k]=fn},
   caches:{keys:async()=>[],open:async()=>store},fetch:async()=>{throw Error('offline')},URL,Request,AbortSignal};
 vm.runInNewContext(read('sw.js'),worker);
 for(const k of ['install','activate'])await new Promise(ok=>handlers[k]({waitUntil:ok}));
 for(const url of cache.keys())assert.ok((await new Promise(ok=>handlers.fetch({request:new Request(url),respondWith:ok}))).length);
 console.log('OK · se recuperan los '+cache.size+' recursos de una caché simulada sin red');
})().catch(err=>{console.error(err);process.exitCode=1});
