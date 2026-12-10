/* Service worker: keeps a copy of the app so it opens offline and installs as an app.
   Same-origin files are fetched from the network first and the copy is refreshed on every successful fetch, so a new
   deploy shows up on the next load; the copy only answers when the network fails. Fonts are kept once fetched. */
var CACHE='prep-shell-v1';
var SHELL=['./','index.html','app.css','app.js','plan.js','questions.js','db.js','cloud.js','firebase-config.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return Promise.all(SHELL.map(function(u){return c.add(u).catch(function(){});}));}).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){return Promise.all(keys.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));
});
function isFont(url){return url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com';}
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var url=new URL(e.request.url);
  if(url.origin===location.origin){
    e.respondWith(fetch(e.request).then(function(r){
      if(r&&r.ok){var copy=r.clone();caches.open(CACHE).then(function(c){c.put(e.request,copy);});}
      return r;
    }).catch(function(){
      return caches.match(e.request,{ignoreSearch:true}).then(function(m){return m||(e.request.mode==='navigate'?caches.match('index.html'):undefined);});
    }));
    return;
  }
  if(isFont(url)){
    e.respondWith(caches.match(e.request).then(function(m){
      var net=fetch(e.request).then(function(r){if(r&&(r.ok||r.type==='opaque')){var copy=r.clone();caches.open(CACHE).then(function(c){c.put(e.request,copy);});}return r;}).catch(function(){return m;});
      return m||net;
    }));
  }
});
