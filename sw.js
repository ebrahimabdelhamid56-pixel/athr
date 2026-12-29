const APP='athar-v4',DATA='athar-data';
self.addEventListener('install',e=>{self.skipWaiting();
 e.waitUntil(caches.open(APP).then(c=>Promise.all(['./','index.html','manifest.json'].map(u=>c.add(u).catch(()=>{})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==APP&&n!==DATA).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||req.headers.has('range'))return;
 const local=u.origin===location.origin,prayer=u.host==='api.aladhan.com';
 const fixed=/alquran\.cloud|githubusercontent\.com|jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(u.host);
 if(!local&&!prayer&&!fixed)return;
 e.respondWith((async()=>{
  const c=await caches.open(fixed?DATA:APP);
  const hit=await c.match(req,{ignoreVary:true,ignoreSearch:local})||(req.mode==='navigate'&&await c.match('index.html'));
  const net=()=>fetch(req,local?{cache:'no-cache'}:{}).then(r=>{if(r.ok||r.type==='opaque')c.put(req,r.clone());return r});
  if(hit&&!prayer){if(local)e.waitUntil(net().catch(()=>{}));return hit}
  try{return await net()}catch{return hit||Response.error()}
 })());
});