const prefix='aztergela-'+self.registration.scope+'-',cacheName=prefix+'v2';
const files=['./','./index.html','./style.css','./motor.js','./grafikoak.js','./app.js','./ikurra.svg','./azterketa.svg','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./app.webmanifest','./preguntas.json'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(cacheName);
 await store.addAll(files.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 event.respondWith((async()=>{
   const cache=await caches.open(cacheName);
   const saved=await cache.match(req,{ignoreSearch:true});
   if(req.url.split('?')[0]===self.registration.scope+'preguntas.json'){
     try{
       const r=await fetch(req,{signal:AbortSignal.timeout(4500)});
       if(!r.ok)throw Error();
       const data=await r.clone().json();
       if(!Array.isArray(data.preguntas)||data.preguntas.length<30)throw Error();
       await cache.put(req,r.clone());
       return r;
     }catch{if(saved)return saved}
   }
   return saved||fetch(req);
 })());
});
