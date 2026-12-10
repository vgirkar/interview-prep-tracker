/* Local database: IndexedDB with three stores, loaded before app.js.
   docs      the app state, one record per document (checks, log, apps, custom, tests, profile, mail)
   journal   what you did, one row per action, newest last, pruned past 3000 rows
   snapshots restore points: a full copy of every document, taken at the start of each day and before anything that could
             lose work, pruned past 40
   Every call returns a promise. When IndexedDB is unavailable, DB.ok is false and app.js keeps to localStorage. */
var DB=(function(){
'use strict';
var NAME='prep-tracker',VERSION=1,STORES=['docs','journal','snapshots'],JOURNAL_MAX=3000,SNAP_MAX=40,opening=null,added=0;
var ok=false;try{ok=typeof indexedDB!=='undefined'&&indexedDB!==null;}catch(e){ok=false;}
function open(){
  if(opening)return opening;
  opening=new Promise(function(res,rej){
    if(!ok)return rej(new Error('IndexedDB is not available'));
    var r;
    try{r=indexedDB.open(NAME,VERSION);}catch(e){return rej(e);}
    r.onupgradeneeded=function(){
      var db=r.result;
      if(!db.objectStoreNames.contains('docs'))db.createObjectStore('docs',{keyPath:'name'});
      if(!db.objectStoreNames.contains('journal'))db.createObjectStore('journal',{keyPath:'id',autoIncrement:true});
      if(!db.objectStoreNames.contains('snapshots'))db.createObjectStore('snapshots',{keyPath:'id',autoIncrement:true});
    };
    r.onsuccess=function(){var db=r.result;db.onversionchange=function(){db.close();opening=null;};res(db);};
    r.onerror=function(){rej(r.error||new Error('Could not open the database'));};
    r.onblocked=function(){rej(new Error('The database is open in another tab'));};
  });
  opening.catch(function(){opening=null;});
  return opening;
}
/* Runs fn(store, transaction) and resolves once the transaction has committed. A request returned by fn resolves to its
   result; anything else (an array fn filled from a cursor, say) is returned as is. */
function run(stores,mode,fn){
  return open().then(function(db){return new Promise(function(res,rej){
    var t=db.transaction(stores,mode),out;
    try{out=fn(typeof stores==='string'?t.objectStore(stores):null,t);}catch(e){rej(e);try{t.abort();}catch(e2){}return;}
    t.oncomplete=function(){res(typeof IDBRequest!=='undefined'&&out instanceof IDBRequest?out.result:out);};
    t.onerror=function(){rej(t.error||new Error('The write failed'));};
    t.onabort=function(){rej(t.error||new Error('The write was abandoned'));};
  });});
}
function newest(store,n,map){
  return run(store,'readonly',function(s){
    var out=[],cur=s.openCursor(null,'prev');
    cur.onsuccess=function(){var k=cur.result;if(k&&(n==null||out.length<n)){out.push(map?map(k.value):k.value);k.continue();}};
    return out;
  });
}
function prune(store,max){
  return run(store,'readwrite',function(s){
    var c=s.count();
    c.onsuccess=function(){
      var extra=c.result-max;if(extra<=0)return;
      var cur=s.openCursor();
      cur.onsuccess=function(){var k=cur.result;if(k&&extra>0){k.delete();extra--;k.continue();}};
    };
  });
}
return {
  ok:ok,
  open:open,
  loadDocs:function(){return run('docs','readonly',function(s){return s.getAll();}).then(function(rows){var o={};(rows||[]).forEach(function(r){if(r&&r.name)o[r.name]=r.data;});return o;});},
  putDoc:function(name,data){return run('docs','readwrite',function(s){s.put({name:name,data:data,updated:Date.now()});});},
  putDocs:function(docs){return run('docs','readwrite',function(s){Object.keys(docs).forEach(function(n){s.put({name:n,data:docs[n],updated:Date.now()});});});},
  log:function(entry){return run('journal','readwrite',function(s){s.add(entry);}).then(function(){if(++added%50===0)return prune('journal',JOURNAL_MAX);});},
  recent:function(n){return newest('journal',n);},
  snapshot:function(reason,data,summary){return run('snapshots','readwrite',function(s){s.add({ts:Date.now(),reason:reason,summary:summary||{},data:data});}).then(function(){return prune('snapshots',SNAP_MAX);});},
  snapshots:function(){return newest('snapshots',null,function(v){return {id:v.id,ts:v.ts,reason:v.reason,summary:v.summary||{}};});},
  getSnapshot:function(id){return run('snapshots','readonly',function(s){return s.get(id);});},
  deleteSnapshot:function(id){return run('snapshots','readwrite',function(s){s.delete(id);});},
  counts:function(){return run(STORES,'readonly',function(s,t){var o={};STORES.forEach(function(n){var r=t.objectStore(n).count();r.onsuccess=function(){o[n]=r.result;};});return o;});},
  wipe:function(){return run(STORES,'readwrite',function(s,t){STORES.forEach(function(n){t.objectStore(n).clear();});});}
};
})();
