const APP='athar-v2',DATA='athar-data';
self.addEventListener('install',e=>{
 self.skipWaiting();
 e.waitUntil(caches.open(APP).then(c=>Promise.all(['./','index.html','manifest.json','Gemini_Generated_Image.jpeg','lessons.json'].map(u=>c.add(u).catch(()=>{})))));
});
self.addEventListener('activate',e=>e.waitUntil(
 caches.keys().then(k=>Promise.all(k.filter(n=>n!==APP&&n!==DATA).map(n=>caches.delete(n)))).then(()=>clients.claim())
));
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET')return;
 const fixed=/alquran\.cloud|githubusercontent\.com|jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(u.host);
 const fresh=u.origin===location.origin||u.host==='api.aladhan.com';
 if(!fixed&&!fresh)return;
 const save=r=>{if(r.ok||r.type==='opaque'){const copy=r.clone();caches.open(fixed?DATA:APP).then(c=>c.put(req,copy))}return r};
 if(fixed)return e.respondWith(caches.match(req).then(h=>h||fetch(req).then(save)));
 e.respondWith(fetch(req).then(save).catch(async()=>{
  const hit=await caches.match(req);if(hit)return hit;
  const c=await caches.open(APP),keys=await c.keys();
  if(u.host==='api.aladhan.com'){const last=keys.filter(k=>k.url.includes(u.host)).pop();if(last)return c.match(last)}
  return caches.match('index.html');
 }));
});
