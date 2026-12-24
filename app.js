"use strict";
const $=s=>document.querySelector(s), root=$('#app'), dialog=$('#dialog');
const modes={train:'Entrenamendua',sim:'Simulakroa'};
const resultText={right:'Zuzenak',wrong:'Okerrak',blank:'Erantzun gabe'};
const letters=[...'ABCD'];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const num=n=>n.toLocaleString('eu-ES',{maximumFractionDigits:2});
const date=t=>new Date(t).toLocaleString('eu-ES',{dateStyle:'short',timeStyle:'short'});
const pct=(x,n)=>n?'% '+num(Math.round(x/n*1000)/10):'—';
const paths={
 arrow:'M4 12h16m-7-7 7 7-7 7',back:'M20 12H4m7-7-7 7 7 7',chart:'M4 20v-6m7 6V4m7 16V9',
 settings:'M4 7h3m5 0h8M4 17h8m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 refresh:'M3 11a9 9 0 1 1 2 7M3 4v7h7',check:'M4 12l5 5L20 6',x:'M6 6l12 12M6 18 18 6',
 train:'M21 12a9 9 0 1 1-9-9m4 9a4 4 0 1 1-4-4m0 4 9-9m-4 0v4h4',
 sim:'M6 3H4v18h16V3h-2M9 2h6v4H9zM8 11h8m-8 5h6',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',upload:'M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.3',chev:'M9 5l7 7-7 7',
 trend:'M3 17l6-6 4 4 8-10m-6 0h6v6',stack:'M2 7l10-5 10 5-10 5L2 7zm0 5 10 5 10-5M2 17l10 5 10-5'
};
const icon=k=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const btn=(a,t,c='',extra='')=>`<button type="button" class="${c}" data-act="${a}" ${extra}>${t}</button>`;
const tool=(a,k,title)=>btn(a,icon(k),'tool',`aria-label="${title}" title="${title}"`);
const panel=(title,body,cls='')=>`<section class="panel ${cls}"><h2>${title}</h2>${body}</section>`;
const legend=`<div class="legend"><span class="right">Zuzenak</span><span class="wrong">Okerrak</span><span class="blank">Erantzun gabe</span></div>`;
let db,bank,lookup,state,mode='train',view='home',period=0,busy=false,timer,revision;
const initial=()=>({version:2,weights:{},history:[],active:null});
const storageName='aztergela:'+location.pathname.replace(/[^/]*$/,'');
const sections={all:'Guztira',general:'Orokorra',especifica:'Espezifikoa'};
let part='all';
const controls={train:30,sim:30,ratio:20};
function configure(key,value){
 if(!Object.hasOwn(controls,key)||!Number.isInteger(value)||value>100||value<(key==='ratio'?0:5)||(key==='sim'&&value%10))return;
 controls[key]=value;
}
try{
 const prefs=JSON.parse(localStorage.getItem(storageName+':settings')||'{}');
 for(const k of Object.keys(controls))configure(k,prefs[k]);
}catch{}
function openDB(){
 return new Promise((ok,fail)=>{
   const req=indexedDB.open(storageName,1);
   req.onupgradeneeded=()=>req.result.createObjectStore('study');
   req.onerror=()=>fail(req.error);
   req.onsuccess=()=>{
     db=req.result;
     db.onversionchange=()=>db.close();
     const tx=db.transaction('study'), store=tx.objectStore('study');
     const metadata=store.get('revision'), history=store.get('history'),active=store.get('active'),weights=store.get('weights');
     tx.oncomplete=()=>{
       revision=metadata.result;
       ok({...initial(),history:history.result||[],active:active.result||null,weights:weights.result||{}});
     };
     tx.onabort=()=>fail(tx.error);
   };
 });
}
// Only write the active session on navigation. A single transaction commits the
// grade, weights and review cursor together when finishing an exam.
function commit(next){
 return new Promise((ok,fail)=>{
   const tx=db.transaction('study','readwrite'), store=tx.objectStore('study'), get=store.get('revision');
   const rev=crypto.randomUUID?.()||String(Date.now()+Math.random());
   let conflict=false;
   get.onsuccess=()=>{
     if(get.result!==revision){conflict=true;tx.abort();return}
     for(const k of ['active','weights','history'])if(next[k]!==state[k])store.put(next[k],k);
     store.put(rev,'revision');
   };
   tx.oncomplete=()=>{revision=rev;state=next;ok()};
   tx.onabort=()=>fail(Error(conflict?'Beste leiho batean aldaketak egin dira. Kargatu berriro.':'Ezin izan dira datuak gorde. Egiaztatu lekua eta saiatu berriro.'));
 });
}
function validate(d){
 const bad=()=>{throw Error('Babeskopia ez da baliozkoa.')};
 const validId=id=>typeof id==='string'&&/^[\w.-]+$/.test(id)&&!Object.hasOwn(Object.prototype,id);
 const validMode=m=>typeof m==='string'&&Object.hasOwn(modes,m);
 const validAnswers=a=>Array.isArray(a)&&a.length>=5&&a.length<=100&&a.every(k=>k===null||letters.includes(k));
 const validTime=t=>Number.isSafeInteger(t)&&t>0&&t<8640000000000000;
 const validWeights=w=>w&&typeof w==='object'&&!Array.isArray(w)&&Object.entries(w).every(([id,x])=>validId(id)&&Number.isFinite(x)&&x>=.25&&x<=4);
 if(!d||![1,2].includes(d.version)||!validWeights(d.weights)||!Array.isArray(d.history))bad();
 const history=d.history.map(r=>{
   if(!validMode(r.mode)||!validTime(r.time)||!validAnswers(r.answers)||!Array.isArray(r.ids)||r.ids.length!==r.answers.length||
   new Set(r.ids).size!==r.ids.length||!r.ids.every(validId)||typeof r.keys!=='string'||r.keys.length!==r.ids.length||!/^[ABCD]+$/.test(r.keys))bad();
   const {mode,time,answers,ids,keys}=r;
   const parts=r.parts??ids.map(id=>lookup.get(id)?.part||'general');
   if(!Array.isArray(parts)||parts.length!==ids.length||parts.some(p=>!['general','especifica'].includes(p)))bad();
   return {mode,time,answers,ids,keys,parts,...Motor.grade([...keys].map(key=>({key})),answers)};
 });
 const a=d.active;
 if(a!==null){
   if(!a||!validMode(a.mode)||!validAnswers(a.answers)||!Array.isArray(a.items)||a.items.length!==a.answers.length||
     new Set(a.items.map(i=>i.id)).size!==a.items.length||!a.items.every(i=>validId(i.id)&&letters.includes(i.key)&&
     typeof i.text==='string'&&typeof i.context==='string'&&Array.isArray(i.opts)&&i.opts.length===4&&i.opts.every(x=>typeof x==='string'))||
     !Number.isInteger(a.pos)||a.pos<0||a.pos>=a.items.length||!['exam','review'].includes(a.phase)||
     !validWeights(a.relaxed)||!a.items.every(q=>Object.hasOwn(a.relaxed,q.id)))bad();
   a.items=a.items.map(q=>{
     const current=lookup.get(q.id);
     const merged=current?.key===q.key?{...current,...q}:{...q};
     merged.part??='general';
     if(!['general','especifica'].includes(merged.part))bad();
     for(const k of ['why','ref','url'])if(typeof merged[k]!=='string')merged[k]='';
     return merged;
   });
   if(a.phase==='review'){
     const last=history.at(-1);
     if(!last||last.ids.length!==a.items.length||last.mode!==a.mode||a.items.some((q,i)=>q.id!==last.ids[i]||q.key!==last.keys[i]||a.answers[i]!==last.answers[i]))bad();
   }
 }
 return {version:2,history,weights:d.weights,active:a};
}
function toast(text){
 const t=$('#toast');t.hidden=false;t.textContent=text;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,3500);
}
function pop(title,body,actions=''){
 dialog.innerHTML=`<div class="row"><h2>${title}</h2>${tool('close','x','Itxi')}</div>${body}${actions?'<div class="actions">'+actions+'</div>':''}`;
 if(!dialog.open)dialog.showModal();
}
const confirmAction=(title,text,act,yes,no='Utzi')=>pop(title,`<p>${text}</p>`,btn('close',no,'soft')+btn(act,yes,'primary'));
function error(e){console.error(e);pop('Arazo bat gertatu da',`<p>${esc(e.message)}</p>`,btn('reload','Kargatu berriro','soft'))}
const tabs=()=>`<div class="tabs">${Object.entries(modes).map(([k,t])=>btn('mode:'+k,icon(k)+t,'',`aria-pressed="${mode===k}"`)).join('')}</div>`;
const header=title=>`<header><div class="row shell">${title?tool('home','back','Hasiera')+'<strong>'+title+'</strong>':''}<div class="row">${!title?tool('stats','chart','Estatistikak'):''}${tool('settings','settings','Ezarpenak')}</div></div></header>`;
// The last result stays hidden until its review ends.
const reviewedCount=()=>state.history.length-(state.active?.phase==='review'?1:0);
const records=(section=part)=>state.history.slice(0,reviewedCount())
 .filter(r=>r.mode===mode).map(r=>Motor.forPart(r,section)).filter(Boolean)
 .map((r,i)=>({...r,order:i+1}));
function coverage(rows,section='all'){
 const size=bank.filter(q=>section==='all'||q.part===section).length;
 const seen=new Set(rows.flatMap(r=>r.ids).filter(id=>lookup.has(id)));
 return `<div class="coverage"><div class="row"><strong>Landutako galderak</strong><b>${seen.size} / ${size}</b></div>
 <progress value="${seen.size}" max="${size||1}" aria-label="Landutako galderak"></progress></div>`;
}
function distribution(){
 return Motor.plan(bank,mode,controls[mode],controls.ratio);
}
function planText(p){
 if(!p.ready){
   const missing=[p.needG?p.needG+' galdera orokor':'',p.needE?p.needE+' galdera espezifiko':''].filter(Boolean).join(' eta ');
   return `<strong>${p.general} orokor · ${p.specific} espezifiko</strong><small>Falta direnak: ${missing}.</small>`;
 }
 return `<strong>${p.general} orokor · ${p.specific} espezifiko</strong>`+
   (p.adjusted?'<small>Ez dago nahikoa galdera aukeratutako proportzioa betetzeko. Beste atalekoekin osatu dugu testa.</small>':'');
}
function configPanel(p){
 const training=mode==='train',g=training?controls.ratio:30;
 const sizes=Array.from({length:training?96:10},(_,i)=>training?i+5:(i+1)*10);
 return `<div class="config">
 <label class="row" for="size">Galdera kopurua<select id="size">${sizes.map(n=>`<option value="${n}" ${n===p.n?'selected':''}>${n}</option>`).join('')}</select></label>
 <div class="row ratios"><span>Orokorra <b id="g">% ${g}</b></span><span>Espezifikoa <b id="e">% ${100-g}</b></span></div>
 ${training?`<input aria-label="Galdera orokorren ehunekoa" id="ratio" type="range" min="0" max="100" step="1" value="${g}">`:'<div class="fixed-ratio"></div>'}
 <div id="composition" aria-live="polite">${planText(p)}</div></div>`;
}
function changeSetup(e){
 const id=e.target.id;
 if(view!=='home'||state.active||!['size','ratio'].includes(id))return;
 configure(id==='size'?mode:'ratio',Number(e.target.value));
 try{localStorage.setItem(storageName+':settings',JSON.stringify(controls))}catch{}
 const p=distribution();
 if(mode==='train'){
   $('#g').textContent='% '+controls.ratio;
   $('#e').textContent='% '+(100-controls.ratio);
 }
 $('#composition').innerHTML=planText(p);
 $('[data-act="start"]').disabled=!p.ready;
}
document.addEventListener('input',changeSetup);
document.addEventListener('change',changeSetup);
function home(){
 const a=state.active;if(a)mode=a.mode;const rows=records('all'),p=distribution();
 const hero=`<section class="hero${a?'':' setup'}"><div class="art"></div>
 <div class="kicker">${a?'SAIOA HASITA':'GAINDITZEKO · % 65'}</div>
 <h1>${a?(a.pos+1)+' / '+a.items.length:modes[mode]}</h1>
 <p>${a?(a.phase==='review'?'Berrikuspena':modes[a.mode]):mode==='train'?'Gehiago landu huts egindako galderak.':'Atal bakoitzean galdera guztiak probabilitate berarekin hautatzen dira.'}</p>
 ${a?'':configPanel(p)}
 ${btn(a?'resume':'start',(a?'Jarraitu':'Azterketa hasi')+icon('arrow'),'start',a||p.ready?'':'disabled')}</section>`;
 return header()+`<main class="shell home"><div class="study">${a?'':tabs()}${hero}
 ${a?(a.phase==='review'?'':btn('discard','Saioa baztertu','subtle')):btn('reset',icon('refresh')+'Pisuak berrezarri','subtle')}</div>
 <section class="panel latest"><div class="row"><h2>Azken 10 emaitzak</h2>${icon('trend')}</div>
 <div class="legend"><span>Puntuazioa (%)</span><span class="cut">Gainditzeko muga</span></div>
 ${Charts.timeline(rows.slice(-10),false,true)}${coverage(rows)}
 ${btn('stats','Estatistikak ikusi'+icon('chev'),'link wide')}</section></main>`;
}
function breakdown(r){
 return `<div class="breakdown">${Object.entries(resultText).map(([k,t])=>`<div class="${k}"><b>${r[k]}</b>${t}</div>`).join('')}</div>`;
}
function summary(r,section='all'){
 const detail=section==='all'?['general','especifica'].map(k=>{
   const f=Motor.forPart(r,k);
   return f?`<div class="row subscore"><span>${sections[k]} · ${f.n} galdera</span><b>% ${num(f.score)}</b></div>`:'';
 }).join(''):'';
 return `<div class="summary"><span class="badge ${r.pass?'right':'wrong'}">${r.pass?'Gaindituta':'Gainditu gabe'}</span>
 <h1>% ${num(r.score)}</h1><p>${num(r.points)} / ${r.n} puntu · Gainditzeko muga % 65</p>${breakdown(r)}${detail}</div>`;
}
function result(){
 return header('Emaitza')+`<main class="narrow"><section class="panel">${summary(state.history.at(-1))}
 ${btn(distribution().ready?'start':'home',distribution().ready?'Beste azterketa bat egin'+icon('arrow'):'Konfiguratu azterketa','primary wide')+btn('home','Hasierara itzuli','link wide')}</section></main>`;
}
function question(){
 const a=state.active, i=a.pos,q=a.items[i], ans=a.answers[i], review=a.phase==='review';
 const buttons=q.opts.map((text,j)=>{
   const k=letters[j],is=ans===k;
   const tone=!review?(is?'selected':''):q.key===k?(ans?'right':'blank'):is?'wrong':'';
   const hint=review&&tone?(tone==='wrong'?'Zure erantzuna, okerra':tone==='blank'?'Erantzun zuzena, erantzun gabe':'Erantzun zuzena'):'';
   return btn('answer:'+k,`<b>${k}</b><span>${esc(text)}</span>${tone?icon(tone==='wrong'?'x':tone==='blank'?'info':'check'):''}`,'option '+tone,
      review?`disabled ${hint?'aria-label="'+hint+': '+esc(text)+'"':''}`:`aria-pressed="${is}"`);
 }).join('');
 const last=i===a.items.length-1;
 const explanation=review&&q.why?`<section class="explanation"><h2>Azalpena</h2><p>${esc(q.why)}</p>
 ${q.ref?`<small>Erreferentzia · ${/^https:\/\//i.test(q.url)?`<a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${esc(q.ref)}</a>`:esc(q.ref)}</small>`:''}</section>`:'';
 return `<main class="narrow exam">
 <div class="row"><strong>${review?'Berrikuspena':modes[a.mode]}</strong>
 <b>${i+1} / ${a.items.length}</b>${tool('pause','x','Gorde eta irten')}</div>
 <progress value="${i+1}" max="${a.items.length}" aria-label="Galdera"></progress>
 ${q.context?`<aside><strong>Testuingurua</strong><br>${esc(q.context)}</aside>`:''}
 <small class="part-label">${sections[q.part]}</small>\n <h1 tabindex="-1">${esc(q.text)}</h1>
 <div class="options">${buttons}</div>
 ${review?`<p class="feedback ${Motor.mark(q,ans)}">${!ans?'Erantzun gabe utzi duzu. Erantzun zuzena urdinez ageri da.':ans===q.key?'Zuzen erantzun duzu.':'Oker erantzun duzu. Erantzun zuzena berdez ageri da.'}</p>`:
 `<p class="muted">${ans?'Sakatu berriro aukera erantzuna kentzeko.':'Erantzun gabe utz dezakezu.'}</p>`}
 ${explanation}\n <nav><div class="row">
 ${btn('prev',icon('back')+'Aurrekoa','soft',i===0?'disabled':'')}
 ${btn(last?(review?'reveal':'finish'):'next',(last?(review?'Emaitza ikusi':'Amaitu'):'Hurrengoa')+icon(last?'check':'arrow'),'primary')}</div></nav></main>`;
}
function hard(rows){
 const counts=new Map();
 for(const r of rows)r.ids.forEach((id,i)=>{
   if(!lookup.has(id))return;
   if(!counts.has(id))counts.set(id,{id,n:0,right:0,wrong:0,blank:0});
   const c=counts.get(id);c.n++;c[Motor.mark({key:r.keys[i]},r.answers[i])]++;
 });
 const worst=[...counts.values()].filter(c=>c.n>=3&&c.wrong).sort((a,b)=>b.wrong/b.n-a.wrong/a.n||b.wrong-a.wrong).slice(0,10);
 return `<small>Gutxienez 3 saiakera · Errore-tasaren arabera</small>`+(worst.length?worst.map(c=>{
   const q=lookup.get(c.id);
   return `<details><summary><b>${pct(c.wrong,c.n)}</b> ${esc(q.text)}</summary>
    ${q.context?`<p>${esc(q.context)}</p>`:''}<p class="answer">Erantzun zuzena · ${q.key}) ${esc(q.opts[letters.indexOf(q.key)])}</p>
    ${c.n} saiakera${breakdown(c)}</details>`;
 }).join(''):'<p>Oraindik ez dago zerrendatzeko galderarik.</p>');
}
function stats(){
 const all=records(), rows=period?all.slice(-period):all, n=rows.length;
 const control=`<div class="row filter"><h2>${n} azterketa</h2><select aria-label="Azterketa kopurua" id="period">
 ${[0,50,20].map(o=>`<option value="${o}" ${period===o?'selected':''}>${o?'Azken '+o:'Guztiak'}</option>`).join('')}</select></div>`;
 const recent=rows.slice(-50);
 const grid=`<div class="grid50">${Array.from({length:period===20?20:50},(_,i)=>{
   const r=recent[i];if(!r)return '<span></span>';
   return btn('record:'+r.order,icon(r.pass?'check':'x'),r.pass?'ok':'fail',`aria-label="${r.order}. azterketa, ${num(r.score)} puntu"`);
 }).join('')}</div>
 <div class="legend"><span class="right">Gaindituta</span><span class="wrong">Gainditu gabe</span></div>
 <small>Zaharrenetik berrienera. Sakatu laukitxo bat xehetasunak ikusteko.</small>`;
 return header('Estatistikak')+`<main class="shell stats">${tabs()}
 <div class="part-tabs">${Object.entries(sections).map(([k,t])=>btn('section:'+k,t,'',`aria-pressed="${part===k}"`)).join('')}</div>${control}
 ${n?`<div class="columns"><div>
 ${panel('Emaitzen bilakaera',`<div class="legend"><span>Puntuazioa (%)</span><span class="cut">Muga</span>${n>=10?'<span class="avg">10eko batezbesteko mugikorra</span>':''}</div>
 ${Charts.timeline(rows)}
 <h2>Erantzunen banaketa</h2>${legend}${Charts.timeline(rows,true)}
 <small>Hautatutako ataleko galderen ehunekoak</small>`)}
 ${panel('Puntuazioen banaketa',`<div class="legend"><span>Batezbestekoa · % ${num(rows.reduce((s,r)=>s+r.score,0)/n)}</span><span class="cut">Muga · % 65</span></div>
 ${Charts.density(rows)}<small>${n<10?'10 emaitzatik aurrera dentsitate-kurba ikusiko duzu.':'Dentsitate estimatua · Puntuazioa (%)'}</small>`)}
 </div><div>
 ${panel(period===20?'Azken 20 azterketak':'Azken 50 azterketak',grid)}
 <section class="panel">${coverage(rows,part)}</section>
 ${panel('Galderarik zailenak',hard(rows))}
 ${panel('Azterketen historia',`<details><summary>Emaitza guztiak ikusi (${n})</summary>${[...rows].reverse().map(r=>btn('record:'+r.order,`<span>${r.order}. · ${date(r.time)}</span><b>% ${num(r.score)}</b>`,'record')).join('')}</details>`)}
 </div></div>`:panel('Oraindik ez dago emaitzarik','<p>Amaitu lehen azterketa hemen zure bilakaera ikusteko.</p>'+btn('home','Hasierara itzuli','primary wide'))}
 ${btn('reset-stats',icon('refresh')+'Estatistikak berrezarri','subtle reset-stats',reviewedCount()?'':'disabled')}</main>`;
}
function render(top=true){
 root.innerHTML=({home,stats,result,exam:question})[view]();
 document.title=({home:'Hasiera',stats:'Estatistikak',result:'Emaitza',exam:'Azterketa'})[view]+' · Aztergela';
 if(top){window.scrollTo(0,0);if(view==='exam')$('.exam h1').focus({preventScroll:true})}
}
function go(next){view=next;render()}
function settings(){
 pop('Ezarpenak',`<p><b>${bank.length} galdera</b> · ${bank.filter(q=>q.part==="general").length} orokor · ${bank.filter(q=>q.part==="especifica").length} espezifiko</p>
 <p>Zuzenak +1 · Okerrak −⅓ · Erantzun gabe 0. Gainditzeko gehieneko puntuazioaren % 65 behar da.</p>
 <details><summary>Nola aukeratzen dira galderak?</summary><p>Entrenamenduan, huts egindako galderak maizago agertzen dira. Simulakroan, % 30 orokorrak dira eta % 70 espezifikoak. Atal bakoitzean probabilitate bera dute guztiek. Bi moduek entrenamenduko pisuak eguneratzen dituzte.</p>
 <p>Saio bakoitzean pisuak % 20 hurbiltzen dira 1era. Ondoren, erantzun zuzenek pisua 0,6z biderkatzen dute, okerrek 2,5ez eta erantzun gabekoek 1,4z. Mugak: 0,25 eta 4.</p></details>
 <details><summary>iPhonean erabiltzeko</summary><p>Safarian, sakatu Partekatu eta gehitu webgunea hasierako pantailan. Ireki ikono berritik Internetera konektatuta, eta erabili beti ikono bera. Aurretik nabigatzailean aritu bazara, esportatu datuak eta inportatu aplikazioan.</p></details>
 <h3>Babeskopia</h3><p>Datuak gailu honetan gordetzen dira. Esportatu kopia bat tarteka eta gailua aldatu aurretik.</p>
 ${btn('export',icon('download')+'Datuak esportatu','soft wide')}
 ${btn('import',icon('upload')+'Datuak inportatu','soft wide')}
 <input id="backup" type="file" accept=".json,application/json" hidden>`);
}
let pending;
function download(){
 const blob=new Blob([JSON.stringify(state)],{type:'application/json'});
 const link=document.createElement('a');link.download='Aztergela-'+new Date().toISOString().slice(0,10)+'.json';
 link.href=URL.createObjectURL(blob);document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
document.addEventListener('change',async e=>{
 if(e.target.id==='period'){period=Number(e.target.value);render(false)}
 if(e.target.id==='backup'&&e.target.files[0]){
   try{pending=validate(JSON.parse(await e.target.files[0].text()))}
   catch{pop('Ezin izan da inportatu','<p>Fitxategia ez da Aztergelaren baliozko babeskopia. Zure datuak ez dira aldatu.</p>');return}
   confirmAction('Datuak ordeztu?',`Babeskopiak ${pending.history.length} azterketa ditu. Gailu honetako historia, pisuak eta uneko saioa ordeztuko dira.`,'restore','Inportatu');
 }
});
async function action(key){
 const [act,arg]=key.split(':'),a=state.active;
 if(act==='close')return dialog.close();
 if(act==='settings')return settings();
 if(act==='reload')return location.reload();
 if(act==='export')return download();
 if(act==='import')return $('#backup').click();
 if(act==='restore'){
   await commit(pending);pending=null;dialog.close();mode=state.active?.mode||'train';
   go(state.active?.phase==='review'?'exam':'home');return toast('Datuak inportatu dira.');
 }
 if(act==='mode'){mode=arg;return render(false)}
 if(act==='home'){if(a)mode=a.mode;return go('home')}
 if(act==='section'){part=arg;return render(false)}
 if(act==='stats'){part='all';period=0;return go('stats')}
 if(act==='record'){
   const r=records()[+arg-1];return pop(arg+'. azterketa',`<small>${date(r.time)} · ${modes[mode]} · ${sections[part]}</small>`+summary(r,part));
 }
 if(act==='reset-stats'&&reviewedCount()){
   return confirmAction('Estatistikak berrezarri?','Entrenamendu eta simulakro guztien historia ezabatuko da. Galderen pisuak eta uneko saioa mantenduko dira. Ezin da desegin.','reset-stats-ok','Ezabatu','Utzi');
 }
 if(act==='reset-stats-ok'&&reviewedCount()){
   await commit({...state,history:state.history.slice(reviewedCount())});
   dialog.close();period=0;render();return toast('Estatistikak berrezarri dira.');
 }
 if(act==='reset'&&!a)return confirmAction('Pisuak berrezarri?','Galdera guztiek aukera bera izango dute berriro. Historia ez da ezabatuko.','reset-ok','Berrezarri');
 if(act==='reset-ok'&&!a){await commit({...state,weights:{}});dialog.close();return toast('Pisuak berrezarri dira.')}
 if(act==='discard'&&a?.phase==='exam')return confirmAction('Saioa baztertu?','Erantzunak galduko dira. Emaitza ez da gordeko eta pisuak ez dira aldatuko.','discard-ok','Baztertu');
 if(act==='discard-ok'&&a?.phase==='exam'){await commit({...state,active:null});dialog.close();return go('home')}
 if(act==='resume'&&a){mode=a.mode;return go('exam')}
 if(act==='start'&&!a){
   navigator.storage?.persist?.().catch(()=>{});
   const plan=distribution();
   if(!plan.ready)return go('home');
   const weights=bank.map(q=>state.weights[q.id]??1);
   const items=Motor.draw(bank,state.weights,mode,plan);
   const relaxed=Object.fromEntries(bank.map((q,i)=>[q.id,Motor.relax(weights[i])]));
   await commit({...state,active:{items,mode,relaxed,phase:'exam',pos:0,answers:Array(items.length).fill(null)}});
   return go('exam');
 }
 if(!a)return;
 const review=a.phase==='review';
 if(act==='pause'){
   if(review)return confirmAction('Berrikuspena eten?','Hurrengoan galdera honetatik jarraituko duzu. Emaitza amaieran ikusiko duzu.','pause-ok','Eten');
   return go('home');
 }
 if(act==='pause-ok'){dialog.close();mode=a.mode;return go('home')}
 if(act==='answer'&&!review){
   const answers=a.answers.slice();answers[a.pos]=answers[a.pos]===arg?null:arg;
   await commit({...state,active:{...a,answers}});render(false);
   document.querySelector('[data-act="answer:'+arg+'"]').focus({preventScroll:true});return;
 }
 if(act==='prev'||act==='next'){
   const pos=a.pos+(act==='prev'?-1:1);if(pos<0||pos>=a.items.length)return;
   await commit({...state,active:{...a,pos}});return render();
 }
 if(act==='finish'&&!review&&a.pos===a.items.length-1){
   const blank=a.answers.filter(x=>!x).length;
   return confirmAction('Azterketa amaitu nahi duzu?',blank?`Erantzun gabeko galderak: ${blank}. Amaitu ondoren ezin izango dituzu erantzunak aldatu.`:'Amaitu ondoren ezin izango dituzu erantzunak aldatu.','finish-ok','Amaitu','Itzuli');
 }
 if(act==='finish-ok'&&!review&&a.pos===a.items.length-1){
   const weights={...state.weights,...a.relaxed};
   a.items.forEach((q,i)=>weights[q.id]=Motor.adjust(weights[q.id],Motor.mark(q,a.answers[i])));
   const r={time:Date.now(),mode:a.mode,ids:a.items.map(q=>q.id),parts:a.items.map(q=>q.part),keys:a.items.map(q=>q.key).join(''),answers:a.answers,...Motor.grade(a.items,a.answers)};
   await commit({...state,weights,history:[...state.history,r],active:{...a,phase:'review',pos:0}});
   dialog.close();return render();
 }
 if(act==='reveal'&&review&&a.pos===a.items.length-1){
   await commit({...state,active:null});mode=a.mode;return go('result');
 }
}
document.addEventListener('click',async e=>{
 const button=e.target.closest('button[data-act]');if(!button||button.disabled||busy)return;
 busy=true;
 try{await action(button.dataset.act)}catch(err){error(err)}finally{busy=false}
});
async function init(){
 if('serviceWorker' in navigator&&location.protocol!=='file:'){
   navigator.serviceWorker.register('./sw.js').catch(()=>toast('Ezin izan da konexiorik gabeko modua prestatu.'));
 }
 const data=window.AZTERGELA_BANK||await fetch('./preguntas.json',{cache:'no-cache'}).then(r=>r.json());
 bank=Motor.bank(data);lookup=new Map(bank.map(q=>[q.id,q]));
 state=validate(await openDB());mode=state.active?.mode||state.history.at(-1)?.mode||'train';
 go(state.active?'exam':'home');
}
init().catch(error);
