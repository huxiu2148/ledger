// 記帳 service worker: open instantly from cache, refresh in the background.
const V='ledger-16e9beb3e1';
const SHELL=['./','index.html','fb.js','config.js','manifest.webmanifest','icon-192.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('ledger-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 const same=u.origin===self.location.origin;const sdk=u.hostname==='www.gstatic.com'&&u.pathname.startsWith('/firebasejs/');
 if(!same&&!sdk)return;
 if(sdk){e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));return res})));return}
 const base=new URL('./',self.registration.scope).pathname;const app=u.pathname===base||u.pathname===base+'index.html';
 if(r.mode==='navigate'&&!app)return;
 const key=app?'index.html':r;
 e.respondWith(caches.open(V).then(async c=>{const m=await c.match(key,{ignoreSearch:true});
  const net=fetch(r).then(res=>{if(res&&res.ok)c.put(key,res.clone());return res}).catch(()=>m);
  return m||net}));
});
