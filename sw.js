const C='athar-v101',A='athar-recite';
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
const pending=new Map();
function ayah(url){
 if(!pending.has(url))pending.set(url,(async()=>{
  const hit=await (await caches.open('athar-quran')).match(url)||await (await caches.open(A)).match(url);
  if(hit)return hit.blob();
  const res=await fetch(url);if(res.status!==200)throw 0;
  await (await caches.open(A)).put(url,res.clone());
  return res.blob();
 })().finally(()=>pending.delete(url)));
 return pending.get(url);
}
async function serve(r){
 try{
  const blob=await ayah(r.url),range=r.headers.get('range')?.match(/bytes=(\d+)-(\d*)/);
  const head={'Content-Type':'audio/mpeg','Accept-Ranges':'bytes'};
  if(!range)return new Response(blob,{headers:head});
  const a=+range[1],z=range[2]?Math.min(+range[2],blob.size-1):blob.size-1;
  return new Response(blob.slice(a,z+1),{status:206,headers:{...head,'Content-Range':`bytes ${a}-${z}/${blob.size}`,'Content-Length':String(z-a+1)}});
 }catch{return fetch(r)}
}
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 const m=u.hostname==='everyayah.com'&&r.destination==='audio'&&u.pathname.match(/(\d{3})(\d{3})\.mp3$/);
 if(m){
  e.respondWith(serve(r));
  const next=i=>r.url.replace(/\d{3}\.mp3$/,String(+m[2]+i).padStart(3,'0')+'.mp3');
  e.waitUntil(Promise.allSettled([ayah(next(1)),ayah(next(2))]));
  return;
 }
 if(r.method!=='GET'||r.headers.has('range'))return;
 const mine=u.origin===location.origin,font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
 if(!mine&&!font)return;
 if(r.mode!=='navigate'&&u.search&&mine)return;
 const keep=res=>{if(res.status===200){const copy=res.clone();caches.open(C).then(c=>c.put(r,copy))}return res};
 if(u.pathname.endsWith('lessons.json'))return e.respondWith(fetch(r).then(keep).catch(()=>caches.match(r)));
 e.respondWith(caches.match(r,{ignoreSearch:r.mode==='navigate'}).then(hit=>hit||fetch(r).then(keep)));
});