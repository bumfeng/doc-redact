'use strict';
const PREFIX='ruihai-redact-'+self.registration.scope+'-', VERSION=PREFIX+'ad5e3e449b55e7dc';
const path=f=>new URL(f,self.registration.scope).href;
const urls=['index.html','manifest.webmanifest','icon-192.png','icon-512.png'].map(path);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(VERSION);
 await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==VERSION)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);url.search='';url.hash='';
 const key=url.href===self.registration.scope?urls[0]:url.href;
 if(!urls.includes(key))return;
 e.respondWith((async()=>{const cached=await (await caches.open(VERSION)).match(key);return cached||fetch(e.request)})());
});
