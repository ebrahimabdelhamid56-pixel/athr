const C='athar-v100';
self.addEventListener('install',e=>{
 self.skipWaiting();
 e.waitUntil(caches.open(C).then(c=>Promise.allSettled(
  ['./','index.html','manifest.json','Gemini_Generated_Image.jpeg'].map(u=>c.add(new Request(u,{cache:'reload'}))))));
});
self.addEventListener('activate',e=>{
 e.waitUntil(caches.keys()
  .then(k=>Promise.all(k.filter(n=>n.startsWith('athar-v')&&n!==C).map(n=>caches.delete(n))))
  .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||r.headers.has('range'))return;
 const mine=u.origin===location.origin,font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
 if(!mine&&!font)return;
 if(r.mode!=='navigate'&&u.search&&mine)return;
 const keep=res=>{if(res.status===200){const copy=res.clone();caches.open(C).then(c=>c.put(r,copy))}return res};
 if(u.pathname.endsWith('lessons.json'))return e.respondWith(fetch(r).then(keep).catch(()=>caches.match(r)));
 e.respondWith(caches.match(r,{ignoreSearch:r.mode==='navigate'}).then(hit=>hit||fetch(r).then(keep)));
});