/* Interview prep tracker: app logic. Plan data comes from plan.js, loaded first. */
(function(){
'use strict';

/* ---------- dates ---------- */
function pad(n){return String(n).padStart(2,'0');}
function dkey(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function addDays(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);}
function dayIndex(d){return Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-START)/MS);}
function fmt(d){return d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});}
function fmtShort(d){return d.toLocaleDateString('en-GB',{day:'numeric',month:'short'});}
function fmtLong(d){return d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});}
function now(){return new Date();}
function curIdx(){return Math.max(0,Math.min(totalDays()-1,dayIndex(now())));}
function curWeek(){return Math.floor((pd(curIdx())+SKIP)/7)+1;}
function weeksText(n){var w=Math.floor(n/7),d=n%7;return w+(w===1?' week':' weeks')+(d?' and '+d+(d===1?' day':' days'):'');}
/* The calendar. A plan day is an index into the DAYS-day plan, written for six hours a day. A calendar day is days since
   START. Hours a day set the pace: at three hours a plan day takes two calendar days, at twelve two plan days fit in one.
   A rest day is a calendar day with nothing planned; everything after it moves one calendar day later. */
function pauses(){return state.log.pauses||[];}
function factor(){return DEFAULT_HOURS/(HOURS_DAY||DEFAULT_HOURS);}
function totalDays(){return Math.ceil(DAYS*factor())+pauses().length;}
function isRest(c){return pauses().indexOf(c)>=0;}
function restBefore(c){var n=0;pauses().forEach(function(x){if(x<c)n++;});return n;}
function span(c){var cc=c-restBefore(c),f=factor();return [cc/f,(cc+1)/f];}
function pd(c){return Math.max(0,Math.min(DAYS-1,Math.floor(span(c)[0]+1e-9)));}
function onDay(it,c){var sp=span(c);return it.d0<sp[1]-1e-9&&it.d+1>sp[0]+1e-9;}
function isLate(it,c){return it.d+1<=span(c)[0]+1e-9;}
function withRest(c){var P=pauses().slice().sort(function(a,b){return a-b;});for(var i=0;i<P.length;i++){if(P[i]<=c)c++;}return c;}
function p2c(d){return withRest(Math.floor(d*factor()+1e-9));}
function p2cEnd(d){var f=factor();return withRest(Math.max(Math.floor(d*f+1e-9),Math.ceil((d+1)*f-1e-9)-1));}
function toggleRest(c){
  var P=pauses().slice(),i=P.indexOf(c);
  if(i>=0)P.splice(i,1);else P.push(c);
  P.sort(function(a,b){return a-b;});state.log.pauses=P;jr('rest',(i>=0?'Rest day removed: ':'Rest day: ')+fmtShort(addDays(START,c)));save('log');render();
  var end=fmtShort(addDays(START,totalDays()-1));
  toast(i>=0?'Rest day removed. The plan now ends '+end+'.':'Rest day on '+fmtShort(addDays(START,c))+'. Everything after it moves a day later, so the plan ends '+end+'.','moon');
}
function weekStart(w){return addDays(START,(w-1)*7-SKIP);}
/* Phases: interview prep, a short break, then the full stack roadmap, all on one calendar. A plan day belongs to one
   phase or to the break; a week belongs to one phase; a phase's last week can be short, so its test sits on its last day. */
function phaseAt(d){for(var i=0;i<PHASES.length;i++)if(d>=PHASES[i].from&&d<=PHASES[i].to)return PHASES[i];return null;}
function phaseOfWeek(w){return PHW(w)||(w<PHASES[0].w0?PHASES[0]:PHASES[PHASES.length-1]);}
function phaseEnd(w){var p=PHW(w);return p?p.to:DAYS-1;}
function testDay(w){return Math.min(w*7-1-SKIP,phaseEnd(w));}
function testWeekOn(d){for(var w=1;w<=WEEKS;w++)if(testDay(w)===d)return w;return 0;}
function nextPhase(d){return PHASES.filter(function(x){return x.from>d;})[0]||null;}
function phaseLabel(d){var p=phaseAt(d);if(p)return p.short+' day '+(d-p.from+1)+' of '+(p.to-p.from+1);var nx=nextPhase(d);return nx?'Break until '+fmtShort(addDays(START,p2c(nx.from))):'Plan complete';}
function weekLabel(w){var p=phaseOfWeek(w);return p.short+' week '+(w-p.w0+1)+' of '+(p.w1-p.w0+1);}
function curPhase(){var d=pd(curIdx());return phaseAt(d)||nextPhase(d)||PHASES[PHASES.length-1];}
function phasesText(){return PHASES.map(function(p,i){return (i?'then the ':'')+p.name.charAt(0).toLowerCase()+p.name.slice(1)+' from '+fmtShort(addDays(START,p2c(p.from)))+' to '+fmtShort(addDays(START,p2cEnd(p.to)));}).join(', ');}

/* ---------- state ---------- */
var LS='prep-tracker-v1';
var DEFAULT_START=dkey(START),DEFAULT_HOURS=HOURS_DAY;
// Earlier default start dates. A saved profile that still holds one of these never had a custom start, so it follows the current default.
var OLD_STARTS=['2026-12-05','2026-12-07','2026-12-14'];
var state={checks:{done:{},revise:{},notes:{},links:{},time:{},shaky:{}},log:{days:{},total:474,badges:{},pauses:[],drills:{sessions:0,asked:0,ok:0},reviews:{ok:0,shaky:0}},apps:{list:[]},custom:{items:[]},tests:{weeks:{}},profile:{start:DEFAULT_START,hours:DEFAULT_HOURS,name:'',email:''},mail:{email:'',tz:'',morning:false,evening:false,sent:{}}};
var DOCS=['checks','log','apps','custom','tests','profile','mail'];
function clone(x){return JSON.parse(JSON.stringify(x));}
function normNums(o){var out={},k;if(o&&typeof o==='object')for(k in o){var v=Math.round(Number(o[k]));if(v>0)out[k]=v;}return out;}
function normCounts(o,keys){var out={};o=o&&typeof o==='object'?o:{};keys.forEach(function(k){out[k]=Math.max(0,Math.round(Number(o[k]))||0);});return out;}
// A revise entry is {due:'YYYY-MM-DD',n:passes}. Older copies stored true: those become due today.
function normRevise(o){var out={},k,t=dkey(now());if(o&&typeof o==='object')for(k in o){var v=o[k];if(!v)continue;if(typeof v!=='object')v={};out[k]={due:/^\d{4}-\d{2}-\d{2}$/.test(v.due||'')?v.due:t,n:Math.max(0,Math.round(Number(v.n))||0)};}return out;}
function norm(name,d){
  d=d&&typeof d==='object'?d:{};
  if(name==='checks')return {done:d.done||{},revise:normRevise(d.revise),notes:d.notes||{},links:d.links||{},time:normNums(d.time),shaky:normNums(d.shaky)};
  if(name==='log')return {days:d.days||{},total:Number(d.total)>0?Number(d.total):474,badges:d.badges||{},pauses:Array.isArray(d.pauses)?d.pauses.filter(function(x){return Number.isInteger(x)&&x>=0;}):[],drills:normCounts(d.drills,['sessions','asked','ok']),reviews:normCounts(d.reviews,['ok','shaky'])};
  if(name==='apps')return {list:Array.isArray(d.list)?d.list:[]};
  if(name==='tests')return {weeks:d.weeks||{}};
  if(name==='profile')return {start:/^\d{4}-\d{2}-\d{2}$/.test(d.start||'')&&OLD_STARTS.indexOf(d.start)<0?d.start:DEFAULT_START,hours:Number(d.hours)>=1&&Number(d.hours)<=16?Number(d.hours):DEFAULT_HOURS,name:typeof d.name==='string'?d.name.slice(0,80):'',email:typeof d.email==='string'?d.email.slice(0,120):''};
  if(name==='mail')return {email:typeof d.email==='string'?d.email.slice(0,120):'',tz:typeof d.tz==='string'?d.tz.slice(0,64):'',morning:!!d.morning,evening:!!d.evening,sent:d.sent&&typeof d.sent==='object'?d.sent:{}};
  return {items:Array.isArray(d.items)?d.items:[]};
}
function applyProfile(){
  var p=state.profile,m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(p.start);
  START=m?new Date(Number(m[1]),Number(m[2])-1,Number(m[3])):new Date(2026,11,16);
  HOURS_DAY=p.hours||DEFAULT_HOURS;
  DAY_DSA=Math.max(1,Math.round(4*HOURS_DAY/DEFAULT_HOURS));
  DAY_ITEMS=Math.max(1,Math.round(3*HOURS_DAY/DEFAULT_HOURS));
}
function hasContent(name){
  var s=state[name];
  if(name==='checks')return Object.keys(s.done).length+Object.keys(s.revise).length+Object.keys(s.notes).length+Object.keys(s.links).length+Object.keys(s.time).length+Object.keys(s.shaky).length>0;
  if(name==='log')return Object.keys(s.days).length>0||s.total!==474||s.pauses.length>0||s.drills.asked>0||s.reviews.ok+s.reviews.shaky>0;
  if(name==='apps')return s.list.length>0;
  if(name==='tests')return Object.keys(s.weeks).length>0;
  if(name==='profile')return s.start!==DEFAULT_START||s.hours!==DEFAULT_HOURS||!!s.name||!!s.email;
  if(name==='mail')return s.morning||s.evening;
  return s.items.length>0;
}
function fromLocal(){try{var r=localStorage.getItem(LS);return r?JSON.parse(r):null;}catch(e){return null;}}
function setDocs(o){DOCS.forEach(function(n){state[n]=norm(n,o&&o[n]);});}
var dbOn=false,lastSaved=0,recent=[];
/* The database is the copy that counts. localStorage is written as well on every save, so a browser without IndexedDB
   still keeps progress, and a copy from before the database existed is moved in once. */
function loadState(){
  var p=DB.ok?DB.loadDocs():Promise.reject(new Error('off'));
  return p.then(function(docs){
    dbOn=true;var ls=fromLocal();
    if(!Object.keys(docs).length&&ls){setDocs(ls);return DB.putDocs(clone(state)).then(function(){jr('import','Moved your progress into the local database');});}
    setDocs(docs);
  },function(){dbOn=false;setDocs(fromLocal());});
}
function saveLocal(name){
  try{localStorage.setItem(LS,JSON.stringify(state));}catch(e){}
  lastSaved=Date.now();
  if(!dbOn)return;
  (name?DB.putDoc(name,clone(state[name])):DB.putDocs(clone(state))).catch(function(){dbOn=false;setSync('Database write failed. Kept in browser storage.',true);});
}
// The journal: one line per thing you did, kept in the database and shown in the data panel.
function jr(kind,text){var e={ts:Date.now(),kind:kind,text:text};recent.unshift(e);if(recent.length>60)recent.length=60;if(dbOn)DB.log(e).catch(function(){});}
function summary(){var hrs=0,k;for(k in state.log.days)hrs+=Number(state.log.days[k].hours)||0;return {ticks:Object.keys(state.checks.done).length,hours:Math.round(hrs*2)/2,apps:state.apps.list.length,tests:testsDone()};}
function takeSnapshot(reason){if(!dbOn)return Promise.resolve(false);return DB.snapshot(reason,clone(state),summary()).then(function(){return true;},function(){return false;});}
// One restore point a day, taken on the first open of the day, once there is something to keep.
function dailySnapshot(){
  if(!dbOn||!DOCS.some(hasContent))return;
  DB.snapshots().then(function(list){var t=dkey(now());if(list.some(function(x){return dkey(new Date(x.ts))===t;}))return;takeSnapshot('Start of the day');}).catch(function(){});
}

var store=null,loaded=false,dirty={},busy={},timers={},failed=false,cloudState='off',account=null,watchers=[];
var SYNCED_KEY='prep-synced-uid',DIRTY_KEY='prep-dirty';
function setSync(text,warn,isBusy){
  document.querySelectorAll('[data-sync]').forEach(function(el){el.textContent=text;el.className='status'+(warn?' warn':'')+(isBusy?' busy':'');});
}
function refreshSync(){
  if(!store)return;
  if(failed)return setSync('Not saved to your account. Kept on this device.',true);
  var pending=DOCS.some(function(n){return dirty[n]||busy[n];});
  setSync(pending?'Saving':'Saved to your account',false,pending);
}
function pendingDocs(){try{var r=JSON.parse(localStorage.getItem(DIRTY_KEY)||'[]');return Array.isArray(r)?r:[];}catch(e){return [];}}
function markPending(name,on){try{var l=pendingDocs(),i=l.indexOf(name);if(on&&i<0)l.push(name);if(!on&&i>=0)l.splice(i,1);localStorage.setItem(DIRTY_KEY,JSON.stringify(l));}catch(e){}}
function save(name){
  ui.acted=true;
  saveLocal(name);
  if(cloudState==='in')markPending(name,true);
  if(!store)return;
  dirty[name]=true;refreshSync();
  clearTimeout(timers[name]);
  timers[name]=setTimeout(function(){flush(name,false);},700);
}
function flush(name,retried){
  if(!store||busy[name]||!dirty[name])return;
  busy[name]=true;dirty[name]=false;
  store.doc(name).set(clone(state[name])).then(function(){
    busy[name]=false;failed=false;
    if(dirty[name])flush(name,false);else{markPending(name,false);refreshSync();}
  },function(e){
    busy[name]=false;
    if(e&&e.code==='unavailable'&&!retried){dirty[name]=true;setTimeout(function(){flush(name,true);},800+Math.random()*1200);}
    else{dirty[name]=true;failed=true;refreshSync();}
  });
}
/* Merging a device copy into an account copy: nothing is lost. Ticks and logs are combined, the earliest completion
   date wins, hours and problems take the higher value, notes and links from the device win. */
function mergeDoc(name,r,l){
  var o,k;
  if(name==='checks'){
    o={done:{},revise:Object.assign({},r.revise,l.revise),notes:Object.assign({},r.notes,l.notes),links:Object.assign({},r.links,l.links),time:{},shaky:{}};
    for(k in r.done)o.done[k]=r.done[k];
    for(k in l.done)o.done[k]=o.done[k]&&o.done[k]<l.done[k]?o.done[k]:l.done[k];
    ['time','shaky'].forEach(function(f){for(k in r[f])o[f][k]=r[f][k];for(k in l[f])o[f][k]=Math.max(o[f][k]||0,l[f][k]);});
    return o;
  }
  if(name==='log'){
    o={days:{},total:l.total,badges:Object.assign({},l.badges,r.badges),pauses:[],drills:{},reviews:{}};
    ['sessions','asked','ok'].forEach(function(f){o.drills[f]=Math.max(r.drills[f]||0,l.drills[f]||0);});
    ['ok','shaky'].forEach(function(f){o.reviews[f]=Math.max(r.reviews[f]||0,l.reviews[f]||0);});
    for(k in r.days)o.days[k]=Object.assign({},r.days[k]);
    for(k in l.days){var a=o.days[k]||{},b=l.days[k];o.days[k]={dsa:Math.max(Number(a.dsa)||0,Number(b.dsa)||0),hours:Math.max(Number(a.hours)||0,Number(b.hours)||0)};}
    var ps={};(r.pauses||[]).concat(l.pauses||[]).forEach(function(x){ps[x]=1;});
    o.pauses=Object.keys(ps).map(Number).sort(function(x,y){return x-y;});
    return o;
  }
  if(name==='apps'||name==='custom'){
    var key=name==='apps'?'list':'items',seen={},out=[];
    l[key].concat(r[key]).forEach(function(x){if(x&&x.id&&!seen[x.id]){seen[x.id]=1;out.push(x);}});
    o={};o[key]=out;return o;
  }
  if(name==='tests'){
    o={weeks:{}};
    for(k in r.weeks)o.weeks[k]=clone(r.weeks[k]);
    for(k in l.weeks){var ra=o.weeks[k]||{scores:{},note:''},lb=l.weeks[k];o.weeks[k]={scores:Object.assign({},ra.scores,lb.scores),note:lb.note||ra.note||'',q:Object.assign({},ra.q||{},lb.q||{})};if(ra.done||lb.done)o.weeks[k].done=ra.done||lb.done;if(lb.seed!=null||ra.seed!=null)o.weeks[k].seed=lb.seed!=null?lb.seed:ra.seed;if(lb.paper||ra.paper)o.weeks[k].paper=lb.paper||ra.paper;}
    return o;
  }
  if(name==='profile'){
    var custom=l.start!==DEFAULT_START||l.hours!==DEFAULT_HOURS;
    return {start:custom?l.start:r.start,hours:custom?l.hours:r.hours,name:r.name||l.name||'',email:r.email||l.email||''};
  }
  if(name==='mail')return Object.assign({},l,r);
  return l;
}
function stopWatching(){watchers.forEach(function(u){try{u();}catch(e){}});watchers=[];}
function watchRemote(col){
  stopWatching();
  DOCS.forEach(function(n){watchers.push(col.doc(n).watch(function(data){
    if(data==null||dirty[n]||busy[n])return;
    var inc=norm(n,clone(data));
    if(JSON.stringify(inc)===JSON.stringify(state[n]))return;
    state[n]=inc;if(n==='profile'){applyProfile();ui.selDay=null;}saveLocal();render();
  }));});
}
function onUserChange(user){
  if(!user){stopWatching();store=null;account=null;cloudState='out';loaded=true;failed=false;setSync('Saved on this device');render();return;}
  account=user;cloudState='in';setSync('Connecting',false,true);
  var col={doc:function(n){return window.cloud.doc(n);}},uid=user.id,seenBefore=false;
  try{seenBefore=localStorage.getItem(SYNCED_KEY)===uid;}catch(e){}
  var pending=pendingDocs();
  Promise.all(DOCS.map(function(n){return col.doc(n).get();})).then(function(snaps){
    store=col;var toWrite={};
    snaps.forEach(function(sn,i){
      var n=DOCS[i];
      if(!sn.exists){if(hasContent(n))toWrite[n]=1;return;}
      var remote=norm(n,clone(sn.data()));
      if(seenBefore&&pending.indexOf(n)<0){state[n]=remote;return;}
      var merged=mergeDoc(n,remote,state[n]);
      state[n]=merged;
      if(JSON.stringify(merged)!==JSON.stringify(remote))toWrite[n]=1;
    });
    if(!state.profile.email||!state.profile.name){state.profile.email=state.profile.email||user.email||'';state.profile.name=state.profile.name||user.name||'';toWrite.profile=1;}
    try{localStorage.setItem(SYNCED_KEY,uid);localStorage.removeItem(DIRTY_KEY);}catch(e){}
    loaded=true;failed=false;applyProfile();ui.selDay=null;migrate();saveLocal();render();
    Object.keys(toWrite).forEach(function(n){dirty[n]=true;flush(n,false);});
    refreshSync();watchRemote(col);
  }).catch(function(){loaded=true;failed=true;setSync('Could not reach your account. Kept on this device.',true);render();});
}
function connect(){
  var done=false;
  function offline(){if(done)return;done=true;loaded=true;cloudState='off';setSync('Saved on this device');render();}
  if(location.protocol==='file:'||!document.querySelector('script[src="cloud.js"]'))return offline();
  var slow=setTimeout(offline,8000);
  function onReady(){
    if(done)return;done=true;clearTimeout(slow);
    if(!window.cloud){loaded=true;cloudState='off';setSync('Saved on this device');render();return;}
    cloudState='out';loaded=true;setSync('Saved on this device');render();
    window.cloud.completeLink().catch(function(e){toast('Sign-in failed: '+(e&&e.code?e.code.replace('auth/','').replace(/-/g,' '):'try again'),'x');});
    window.cloud.ready.then(function(u){onUserChange(u);window.cloud.onUser(function(nu){if((nu&&nu.id)!==(account&&account.id))onUserChange(nu);});});
  }
  if('cloud' in window)onReady();else window.addEventListener('cloud-ready',onReady);
}
function signOutCloud(){if(window.cloud)window.cloud.signOut().then(function(){toast('Signed out. This device keeps its copy.','check');});}

/* ---------- helpers ---------- */
var NS='http://www.w3.org/2000/svg';
function h(tag,props){
  var e=document.createElement(tag),k,v,i,c;
  if(props)for(k in props){v=props[k];if(v==null||v===false)continue;
    if(k==='class')e.className=v;
    else if(k==='text')e.textContent=v;
    else if(k.slice(0,2)==='on')e.addEventListener(k.slice(2),v);
    else if(k==='checked'||k==='value'||k==='disabled'||k==='open'||k==='selected')e[k]=v;
    else e.setAttribute(k,v===true?'':v);}
  for(i=2;i<arguments.length;i++){c=arguments[i];if(Array.isArray(c)){c.forEach(function(x){app(e,x);});}else app(e,c);}
  return e;
}
function app(e,c){if(c==null||c===false)return;e.appendChild(c.nodeType?c:document.createTextNode(String(c)));}
var ICONS={
  calendar:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  code:'<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  server:'<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
  cloud:'<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  cube:'<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
  chat:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  briefcase:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
  sparkles:'<path d="m12 3 1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3Z"/>',
  clipboard:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 14l2 2 4-4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  monitor:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  sliders:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  flame:'<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  zap:'<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  trophy:'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  chevron:'<path d="m6 9 6 6 6-6"/>',
  left:'<path d="m15 18-6-6 6-6"/>',
  right:'<path d="m9 18 6-6-6-6"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  minus:'<path d="M5 12h14"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  ext:'<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  play:'<path d="M6 4v16l14-8z"/>',
  square:'<rect x="5" y="5" width="14" height="14" rx="2"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  timer:'<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
  trash:'<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  bookmark:'<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  pencil:'<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  grip:'<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  rotate:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5"/>',
  lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.8 1.1z"/>',
  star:'<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  command:'<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
  sparkle:'<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  database:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
  history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  stopwatch:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3M12 2v2"/>',
  chart:'<path d="M3 3v16a2 2 0 0 0 2 2h16M18 17V9M13 17V5M8 17v-3"/>',
  terminal:'<path d="m4 17 6-6-6-6M12 19h8"/>',
  braces:'<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>',
  calgrid:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  layers:'<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 12.5-9.17 4.18a2 2 0 0 1-1.66 0L2 12.5M22 17.5l-9.17 4.18a2 2 0 0 1-1.66 0L2 17.5"/>'
};
function icon(n,cls){var s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','ic'+(cls?' '+cls:''));s.setAttribute('aria-hidden','true');s.innerHTML=ICONS[n]||'';return s;}
var META={today:{icon:'calendar'},plan:{icon:'calgrid'},tracks:{icon:'layers'},progress:{icon:'chart'},settings:{icon:'sliders'},dsa:{icon:'code',col:'var(--c-dsa)'},'system-design':{icon:'server',col:'var(--c-sd)'},lld:{icon:'cube',col:'var(--c-lld)'},behavioural:{icon:'chat',col:'var(--c-beh)'},applications:{icon:'briefcase',col:'var(--c-apps)'},ai:{icon:'sparkles',col:'var(--c-ai)'},cloud:{icon:'cloud',col:'var(--c-cloud)'},'weekly-test':{icon:'clipboard',col:'var(--c-test)'},review:{icon:'rotate'},py:{icon:'terminal',col:'var(--c-dsa)'},js:{icon:'braces',col:'var(--c-beh)'},node:{icon:'layers',col:'var(--c-lld)'},ml:{icon:'chart',col:'var(--c-ml)'}};
function tcol(id){return (META[id]&&META[id].col)||'var(--primary)';}
/* The navigation: seven pages, each with one job. Phones show the first four in the bottom bar and the rest under More.
   A track page keeps its own route (#dsa, #ai, ...) and lights up Tracks. */
var NAV=[['today','Today'],['plan','Plan'],['tracks','Tracks'],['review','Review'],['weekly-test','Tests'],['applications','Applications'],['progress','Progress']],MORE_FROM=4;
var SHORT={dsa:'DSA','system-design':'System design',lld:'LLD',behavioural:'Behavioural',ai:'AI rounds',cloud:'Cloud',ml:'ML and data',py:'Python',js:'JS and TS',node:'Node and MERN'};
function isTrack(r){return TRACKS.some(function(t){return t.id===r;});}
function allItems(track){
  var out=[];track.groups.forEach(function(g){g.items.forEach(function(it){out.push(it);});});
  state.custom.items.forEach(function(it){if(it.track===track.id)out.push({id:it.id,t:it.title,w:0,custom:true});});
  return out;
}
function counts(track){var a=allItems(track),d=0;a.forEach(function(it){if(state.checks.done[it.id])d++;});return {done:d,total:a.length};}
var PROBLEMS=[],PROB_IDS={},SEC_BY_ID={},BY_ID={};
TRACKS.forEach(function(t){t.groups.forEach(function(g){g.items.forEach(function(it){BY_ID[it.id]={it:it,t:t,g:g};if(it.p){PROBLEMS.push(it);PROB_IDS[it.id]=true;}});});});
function find(id){
  if(BY_ID[id])return BY_ID[id];
  var c=state.custom.items.filter(function(x){return x.id===id;})[0];
  if(!c)return null;
  var t=TRACKS.filter(function(x){return x.id===c.track;})[0];
  return t?{it:{id:c.id,t:c.title,w:0,custom:true},t:t,g:{name:'Your additions',items:[]}}:null;
}
SECTIONS.forEach(function(sc){SEC_BY_ID[sc.id]=sc;});
var PROB_TOTAL=PROBLEMS.length;
// Pace from the schedule: problems due before today, and by the end of today, on the plan day the calendar is on.
function paceAt(c){var p=pd(c),s=0,e=0;PROBLEMS.forEach(function(x){if(x.d<p)s++;if(x.d<=p)e++;});return [s,e];}
function problemsDone(){var n=0,id;for(id in state.checks.done)if(PROB_IDS[id])n++;return n;}
function problemsDoneOn(k){var n=0,id;for(id in state.checks.done)if(PROB_IDS[id]&&state.checks.done[id]===k)n++;return n;}
function manualOn(k){var d=state.log.days[k];return d?Number(d.dsa)||0:0;}
function solved(){var s=problemsDone(),k;for(k in state.log.days)s+=Number(state.log.days[k].dsa)||0;return s;}
function migrate(){
  var changed=false;
  SECTIONS.forEach(function(sc){var dv=state.checks.done[sc.id];if(!dv)return;
    for(var i=1;i<=sc.n;i++){var pid='p'+sc.id.slice(1)+'_'+i;if(!state.checks.done[pid])state.checks.done[pid]=dv;}
    delete state.checks.done[sc.id];delete state.checks.revise[sc.id];changed=true;});
  if(changed){saveLocal();if(store){dirty.checks=true;flush('checks',false);}}
}
function activity(){
  var m={},k,id;
  for(k in state.log.days){m[k]=(Number(state.log.days[k].dsa)||0)+((Number(state.log.days[k].hours)||0)>0?1:0);}
  for(id in state.checks.done){k=state.checks.done[id];m[k]=(m[k]||0)+1;}
  return m;
}
function streak(act){
  var d=now(),n=0;
  if(!act[dkey(d)])d=addDays(d,-1);
  while(act[dkey(d)]){n++;d=addDays(d,-1);}
  return n;
}
function appsThisWeek(cw){return state.apps.list.filter(function(a){var n=dayIndex(new Date(a.date+'T00:00:00'));return n>=(cw-1)*7-SKIP&&n<cw*7-SKIP;}).length;}
function tickedOn(k){var n=0,id;for(id in state.checks.done)if(state.checks.done[id]===k&&!PROB_IDS[id])n++;return n;}
function setDone(id,on,el){
  var r=el&&el.getBoundingClientRect?el.getBoundingClientRect():null,f=find(id),name=f?f.it.t:id;
  if(on){state.checks.done[id]=dkey(now());ui.pop=id;}else{delete state.checks.done[id];delete state.checks.time[id];}
  if(on&&ui.watch&&ui.watch.id===id){
    var mins=Math.max(1,Math.round((Date.now()-ui.watch.start)/60000)),tg=f?target(f.it):0;
    state.checks.time[id]=mins;stopWatch(true);
    toast('Solved in '+mins+' min'+(tg&&mins>tg?', over the '+tg+'-minute target':''),'stopwatch');jr('time',name+': '+mins+' min');
  }
  jr(on?'tick':'untick',(on?'Ticked: ':'Unticked: ')+name);
  save('checks');render();
  if(!on)return;
  var x=r?r.left+r.width/2:window.innerWidth/2,y=r?r.top+r.height/2:window.innerHeight/2,grp=null;
  TRACKS.forEach(function(t){t.groups.forEach(function(g){if(g.items.some(function(it){return it.id===id;}))grp=g;});});
  if(grp&&grp.items.every(function(it){return state.checks.done[it.id];})){confetti(x,y,60);toast('Section complete: '+grp.name,'trophy');}
  else if(PROB_IDS[id]&&problemsDoneOn(dkey(now()))+manualOn(dkey(now()))===DAY_DSA){confetti(x,y,50);toast('Daily DSA goal hit: '+DAY_DSA+' problems','zap');}
  else confetti(x,y,14);
}
function logDay(sk,field,v,quiet){
  var o=state.log.days[sk]||{},was=Number(o[field])||0,goal=field==='dsa'?DAY_DSA:HOURS_DAY,base=field==='dsa'?problemsDoneOn(sk):0;
  v=Math.max(0,v);was+=base;
  o[field]=v;if(!(Number(o.dsa)>0)&&!(Number(o.hours)>0))delete state.log.days[sk];else state.log.days[sk]=o;
  jr('log','Logged '+(field==='dsa'?v+(v===1?' problem':' problems'):v+' h')+' for '+fmtShort(new Date(sk+'T00:00:00')));
  save('log');render();
  if(!quiet&&was<goal&&v+base>=goal){toast(field==='dsa'?'Daily DSA goal hit: '+goal+' problems':'Full '+goal+'-hour day logged','zap');confetti(window.innerWidth/2,window.innerHeight/3,50);}
}

/* ---------- theme ---------- */
var THEME_KEY='prep-theme';
function getTheme(){try{var t=localStorage.getItem(THEME_KEY);return t==='light'||t==='dark'||t==='system'?t:'dark';}catch(e){return 'dark';}}
function applyTheme(t){
  document.documentElement.setAttribute('data-theme',t);
  try{localStorage.setItem(THEME_KEY,t);}catch(e){}
  var dark=t==='dark'||(t==='system'&&!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches)),tc=document.querySelector('meta[name="theme-color"]');if(tc)tc.setAttribute('content',dark?'#101012':'#F4F4F6');
  updateThemeBtns();
}
function cycleTheme(){var t=getTheme(),n=t==='system'?'dark':t==='dark'?'light':'system';applyTheme(n);toast('Theme: '+(n==='system'?'follows your system':n),n==='dark'?'moon':n==='light'?'sun':'monitor');}
function updateThemeBtns(){var t=getTheme();document.querySelectorAll('[data-theme-btn]').forEach(function(b){b.textContent='';b.appendChild(icon(t==='dark'?'moon':t==='light'?'sun':'monitor'));b.setAttribute('aria-label','Theme is '+(t==='system'?'following your system':t)+'. Switch theme');});}

/* ---------- rewards and motion ---------- */
var REDUCED=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
var DAY_DSA=4,DAY_ITEMS=3,XP_PER=750,ringPrev={},barPrev={},numPrev={};
var LEVELS=['Warming up','Finding rhythm','Consistent','Sharp','Dangerous','Interview ready','Closing offers','Unstoppable'];
var toastBox=document.getElementById('toasts');
function toast(text,ic,action){
  var t=h('div',{class:'toast'},icon(ic||'check'),h('span',{text:text}));
  function out(){t.className='toast out';setTimeout(function(){if(t.parentNode)t.parentNode.removeChild(t);},350);}
  if(action)t.appendChild(h('button',{type:'button',class:'tact',text:action.label,onclick:function(){out();action.run();}}));
  toastBox.appendChild(t);
  setTimeout(out,action?9000:3400);
}
function confetti(x,y,n){
  if(REDUCED||!document.body.animate)return;
  var cols=['var(--primary)','var(--good)','var(--warn-fill)','var(--heat2)','var(--c-ai)'];
  for(var i=0;i<n;i++){(function(i){
    var p=h('div',{class:'confetti'});p.style.left=x+'px';p.style.top=y+'px';p.style.background=cols[i%cols.length];
    document.body.appendChild(p);
    var a=Math.random()*Math.PI*2,d=40+Math.random()*(n>30?170:80),dx=Math.cos(a)*d,dy=Math.sin(a)*d-50;
    var an=p.animate([{transform:'translate(0,0) rotate(0deg)',opacity:1},{transform:'translate('+dx+'px,'+(dy+130)+'px) rotate('+(Math.random()*720-360)+'deg)',opacity:0}],{duration:700+Math.random()*600,easing:'cubic-bezier(.2,.7,.3,1)'});
    an.onfinish=function(){if(p.parentNode)p.parentNode.removeChild(p);};
  })(i);}
}
function xp(){var pd=problemsDone(),od=Object.keys(state.checks.done).length-pd,x=pd*5+od*10+state.apps.list.length*8+testsDone()*40+state.log.drills.asked*3+state.log.reviews.ok*4,k;for(k in state.log.days)x+=(Number(state.log.days[k].dsa)||0)*5+Math.round((Number(state.log.days[k].hours)||0)*2);return x;}
function level(){var x=xp(),n=Math.floor(x/XP_PER);return {n:n+1,name:LEVELS[Math.min(n,LEVELS.length-1)],into:x%XP_PER,xp:x};}
function badges(){
  var act=activity(),st=streak(act),sv=solved(),dn=Object.keys(state.checks.done),apps=state.apps.list,k,six=false;
  for(k in state.log.days)if((Number(state.log.days[k].hours)||0)>=HOURS_DAY)six=true;
  function has(list){return dn.some(function(id){return list.indexOf(id)>=0;});}
  var MOCKS=['s30','s31','s32','s33','s34','b31','b32','dr_3'],ROUNDS=['m01','m02','m03','m04','m05','m06','m07','m08','m09','m10','m11','m12','m13','m14'];
  var intv=apps.filter(function(a){return a.status==='Interviewing'||a.status==='Offer';}).length,off=apps.filter(function(a){return a.status==='Offer';}).length;
  var dr=state.log.drills,timed=Object.keys(state.checks.time).length,rvOk=state.log.reviews.ok;
  return [
    ['first','🌱','First tick','Complete any item',dn.length>=1,[Math.min(1,dn.length),1]],
    ['streak3','🔥','3-day streak','Log three days in a row',st>=3,[st,3]],
    ['streak7','⚡','7-day streak','Log seven days in a row',st>=7,[st,7]],
    ['streak30','🏔️','30-day streak','Log thirty days in a row',st>=30,[st,30]],
    ['six','⏱️','Full day','Log six hours in one day',six,null],
    ['p50','🧩','50 problems','Solve 50 DSA problems',sv>=50,[sv,50]],
    ['p150','🧠','150 problems','Solve 150 DSA problems',sv>=150,[sv,150]],
    ['p300','🚀','300 problems','Solve 300 DSA problems',sv>=300,[sv,300]],
    ['pall','🏆','Sheet complete','Tick every problem in the sheet',problemsDone()>=PROB_TOTAL,[problemsDone(),PROB_TOTAL]],
    ['round','⌨️','First timed round','Finish a machine coding round',has(ROUNDS),null],
    ['mock','🎤','First mock','Finish any mock interview',has(MOCKS),null],
    ['test1','📝','First weekly test','Score every part of a weekly test',testsDone()>=1,null],
    ['drill1','🎯','First drill','Finish a question drill',dr.sessions>=1,null],
    ['drill100','🧪','100 questions','Drill a hundred questions',dr.asked>=100,[dr.asked,100]],
    ['timed10','⏲️','Ten timed solves','Time ten problems from start to tick',timed>=10,[timed,10]],
    ['rev25','🔁','25 reviews','Pass 25 spaced reviews',rvOk>=25,[rvOk,25]],
    ['app1','📨','First application','Add an application',apps.length>=1,[Math.min(1,apps.length),1]],
    ['app10','📬','10 applications','Add ten applications',apps.length>=10,[apps.length,10]],
    ['intv','🤝','Interview stage','Move an application to Interviewing',intv>0,null],
    ['offer','🎉','Offer','Mark an application as an offer',off>0,null]
  ];
}
function awardBadges(){
  if(!loaded)return;
  var fresh=[],quiet=!ui.acted,lv=level();
  badges().forEach(function(b){if(b[4]&&!state.log.badges[b[0]]){state.log.badges[b[0]]=dkey(now());fresh.push(b);}});
  if(fresh.length){
    save('log');
    if(!quiet){fresh.forEach(function(b){toast('Badge earned: '+b[2]+' '+b[1],'trophy');});confetti(window.innerWidth/2,window.innerHeight/2,70);}
  }
  if(!quiet&&ui.lastLevel&&lv.n>ui.lastLevel)toast('Level '+lv.n+': '+lv.name,'zap');
  ui.lastLevel=lv.n;
}
function raf2(fn){requestAnimationFrame(function(){requestAnimationFrame(fn);});}
function ring(key,val,target,o){
  o=o||{};
  var R=42,C=2*Math.PI*R,p=Math.min(1,target?val/target:0),had=key in ringPrev,prev=ringPrev[key]||0;ringPrev[key]=p;var just=had&&prev<1&&p>=1&&!o.noFull;
  var svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');
  function circ(cls){var c=document.createElementNS(NS,'circle');c.setAttribute('cx','50');c.setAttribute('cy','50');c.setAttribute('r',String(R));c.setAttribute('class',cls);return c;}
  var pr=circ('pr');pr.style.strokeDasharray=String(C);pr.style.strokeDashoffset=String(C*(1-prev));
  svg.appendChild(circ('tr'));svg.appendChild(pr);
  raf2(function(){pr.style.strokeDashoffset=String(C*(1-p));});
  return h('div',{class:'ring'+(p>=1&&!o.noFull?' full':'')+(just?' just':''),role:'img','aria-label':(o.label||'Progress')+': '+val+' of '+target,style:o.col?'--col:'+o.col:null},svg,
    h('div',{class:'num'},o.main!=null?o.main:String(val),h('small',{text:o.small!=null?o.small:'of '+target})));
}
function cnt(key,val,dec){var el=h('span',{class:'num','data-count':String(val),'data-key':key,'data-dec':String(dec||0),text:fmtNum(val,dec||0)});return el;}
function fmtNum(v,dec){return dec?(Math.round(v*Math.pow(10,dec))/Math.pow(10,dec)).toFixed(dec).replace(/\.0+$/,''):String(Math.round(v));}
function animateCounts(root){
  root.querySelectorAll('[data-count]').forEach(function(el){
    var key=el.getAttribute('data-key'),to=Number(el.getAttribute('data-count')),dec=Number(el.getAttribute('data-dec')),from=key in numPrev?numPrev[key]:0;
    numPrev[key]=to;
    if(REDUCED||from===to){el.textContent=fmtNum(to,dec);return;}
    var t0=performance.now(),dur=650;
    (function step(t){var k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);el.textContent=fmtNum(from+(to-from)*e,dec);if(k<1)requestAnimationFrame(step);})(t0);
  });
}

/* ---------- tooltip ---------- */
var tip=document.getElementById('tip');
function showTip(el,lines){
  tip.textContent='';
  app(tip,lines[0]);if(lines[1])app(tip,h('small',{text:lines[1]}));
  var r=el.getBoundingClientRect();tip.style.left=(r.left+r.width/2)+'px';tip.style.top=r.top+'px';
  tip.classList.add('on');
  var w=tip.offsetWidth,cx=r.left+r.width/2,min=w/2+8,max=window.innerWidth-w/2-8;
  tip.style.left=Math.max(min,Math.min(max,cx))+'px';
}
function hideTip(){tip.classList.remove('on');}
function tipOn(el,lines){el.addEventListener('mouseenter',function(){showTip(el,lines);});el.addEventListener('mouseleave',hideTip);el.addEventListener('focus',function(){showTip(el,lines);});el.addEventListener('blur',hideTip);}

/* ---------- timer: weekly tests and focus sessions ---------- */
var ft=document.getElementById('ftimer'),ftRefs=null,tick=null;
function clockText(ms){var s=Math.max(0,Math.round(ms/1000));return Math.floor(s/60)+':'+pad(s%60);}
function startTimer(key,mins,label,o){
  o=o||{};
  if(ui.watch)stopWatch(true);
  ui.timer={key:key,end:Date.now()+mins*60000,total:mins*60000,label:label,focus:!!o.focus,hours:o.hours||0};
  if(!tick)tick=setInterval(tickTimer,1000);
  ftRefs=null;renderTimer();render();
}
function stopTimer(){ui.timer=null;if(!ui.watch){clearInterval(tick);tick=null;}ftRefs=null;renderTimer();render();}
function startFocus(mins){startTimer('focus',mins,'Focus session, '+mins+' minutes',{focus:true,hours:mins/60});toast('Focus session started. Phone away.','timer');}
/* The stopwatch: Time it on a problem, tick the problem when it is solved and the minutes are kept with it.
   It survives a reload, and only one problem is timed at a time. */
var WATCH_KEY='prep-watch';
function target(it){return it&&it.p?({E:20,M:35,H:50})[it.diff]||0:0;}
function startWatch(it){
  if(ui.timer)stopTimer();
  ui.watch={id:it.id,label:it.t,start:Date.now()};
  try{localStorage.setItem(WATCH_KEY,JSON.stringify(ui.watch));}catch(e){}
  if(!tick)tick=setInterval(tickTimer,1000);
  ftRefs=null;renderTimer();render();toast('Timing '+it.t+'. Tick it when it is solved.','stopwatch');
}
function stopWatch(quiet){ui.watch=null;try{localStorage.removeItem(WATCH_KEY);}catch(e){}if(!ui.timer){clearInterval(tick);tick=null;}ftRefs=null;renderTimer();if(!quiet)render();}
function loadWatch(){try{var w=JSON.parse(localStorage.getItem(WATCH_KEY)||'null');if(w&&w.id&&w.start&&find(w.id)&&!state.checks.done[w.id]){ui.watch=w;if(!tick)tick=setInterval(tickTimer,1000);renderTimer();}else localStorage.removeItem(WATCH_KEY);}catch(e){}}
function tickTimer(){
  if(ui.timer){
    var left=ui.timer.end-Date.now();renderTimer();
    if(left<=0){
      var t=ui.timer;ui.timer=null;if(!ui.watch){clearInterval(tick);tick=null;}ftRefs=null;renderTimer();
      if(t.focus){var k=dkey(now()),d=state.log.days[k]||{},add=Math.round(t.hours*2)/2;logDay(k,'hours',(Number(d.hours)||0)+add,true);toast('Focus session done. Logged '+add+' h for today.','zap');confetti(window.innerWidth/2,window.innerHeight/3,40);}
      else toast('Time is up: '+t.label,'timer');
      render();
    }
    return;
  }
  if(ui.watch){renderTimer();return;}
  clearInterval(tick);tick=null;renderTimer();
}
function renderTimer(){
  if(!ui.timer&&!ui.watch){ft.classList.remove('on');ft.classList.remove('watch');ft.textContent='';ftRefs=null;return;}
  var t,left,p;
  if(ui.timer){t=ui.timer;left=Math.max(0,t.end-Date.now());p=Math.min(1,1-left/t.total);ft.classList.remove('watch');}
  else{t={label:'Timing: '+ui.watch.label,stop:function(){stopWatch();toast('Stopped without a time','stopwatch');}};left=Date.now()-ui.watch.start;p=1;ft.classList.add('watch');}
  if(!ftRefs){
    ft.textContent='';
    var R=42,C=2*Math.PI*R,svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('aria-hidden','true');
    var tr=document.createElementNS(NS,'circle'),pr=document.createElementNS(NS,'circle');
    [tr,pr].forEach(function(c){c.setAttribute('cx','50');c.setAttribute('cy','50');c.setAttribute('r',String(R));});
    tr.setAttribute('class','tr');pr.setAttribute('class','pr');pr.style.strokeDasharray=String(C);pr.style.strokeDashoffset=String(C*(1-p));
    svg.appendChild(tr);svg.appendChild(pr);
    var b=h('b',{class:'num'}),s=h('span',{text:t.label});
    ft.appendChild(h('div',{class:'ring'},svg));ft.appendChild(h('div',{class:'txt'},b,s));
    ft.appendChild(h('button',{type:'button',class:'ibtn','aria-label':'Stop timer',onclick:t.stop||stopTimer},icon('x')));
    ftRefs={pr:pr,b:b,C:C};ft.classList.add('on');
  }
  ftRefs.pr.style.strokeDashoffset=String(ftRefs.C*(1-p));ftRefs.b.textContent=clockText(left);
}

/* ---------- views ---------- */
var view=document.getElementById('view'),tabsEl=document.getElementById('tabs'),navEl=document.getElementById('nav');
var ui={intro:{},lastSel:null,selWeek:null,more:{},qOpen:{},pop:null,acted:false,lastRoute:null,lastLevel:0,calShown:false,filter:{},q:{},open:{},selDay:null,showLate:false,noteOpen:{},linkOpen:{},linkErr:null,confirm:null,appErr:'',appView:null,timer:null,watch:null,exam:null,overlay:null,pal:null,hl:null,refocus:null,scrolled:false,drill:null,drillScope:'all',resetScope:'all',install:null,installed:false};
function route(){var r=location.hash.replace('#','').split('?')[0];return NAV.some(function(t){return t[0]===r;})||r==='settings'||isTrack(r)?r:'today';}
function navCount(id){
  var t=TRACKS.filter(function(x){return x.id===id;})[0];
  if(t){var c=counts(t);return c.done+'/'+c.total;}
  if(id==='applications')return state.apps.list.length?String(state.apps.list.length):'';
  if(id==='weekly-test'){var n=testsDone();return n?n+'/'+WEEKS:'';}
  if(id==='review'){var d=dueItems().length;return d?String(d):'';}
  return '';
}
function topLink(t,r){
  var active=t[0]===r||(t[0]==='tracks'&&isTrack(r)),a=h('a',{href:'#'+t[0],'aria-current':active?'page':null},h('span',{text:t[1]}));
  var c=t[0]==='review'?navCount('review'):'';if(c)a.appendChild(h('span',{class:'ct',text:c}));
  return a;
}
function tabLink(t,r,active){var m=META[t[0]]||{};return h('a',{href:'#'+t[0],'aria-current':active?'page':null},icon(m.icon||'calendar'),h('span',{text:t[1]}));}
function navGroups(){
  var prep=TRACKS.filter(function(t){return t.phase==='prep';}).map(function(t){return [t.id,SHORT[t.id]||t.name];}),stack=TRACKS.filter(function(t){return t.phase==='stack';}).map(function(t){return [t.id,SHORT[t.id]||t.name];});
  return [['Prep',[['today','Today'],['plan','Plan'],['progress','Progress']]],['Practice',[['tracks','All tracks']].concat(prep)],['From '+fmtShort(addDays(START,p2c(PHASES[1].from))),stack],['Review',[['review','Review'],['weekly-test','Tests']]],['Career',[['applications','Applications']]],[null,[['settings','Settings']]]];
}
function sideLink(t,r){
  var m=META[t[0]]||{},a=h('a',{href:'#'+t[0],'aria-current':t[0]===r?'page':null,style:m.col?'--track:'+m.col:null,title:t[1]},icon(m.icon||'calendar'),h('span',{text:t[1]}));
  var c=navCount(t[0]);if(c)a.appendChild(h('span',{class:'ct',text:c}));
  return a;
}
function renderNav(r){
  navEl.textContent='';tabsEl.textContent='';
  navGroups().forEach(function(g){if(g[0])navEl.appendChild(h('div',{class:'navsec',text:g[0]}));g[1].forEach(function(t){navEl.appendChild(sideLink(t,r));});});
  NAV.slice(0,MORE_FROM).forEach(function(t){tabsEl.appendChild(tabLink(t,r,t[0]===r||(t[0]==='tracks'&&isTrack(r))));});
  var rest=NAV.slice(MORE_FROM).concat([['settings','Settings']]),cur=rest.filter(function(t){return t[0]===r;})[0],cm=cur?META[cur[0]]||{}:{};
  tabsEl.appendChild(h('button',{type:'button','aria-current':cur?'page':null,'aria-label':'More sections',onclick:openMore},icon(cur?cm.icon||'list':'list'),h('span',{text:cur?cur[1]:'More'})));
  var T=totalDays(),endS=fmtShort(addDays(START,T-1));
  document.querySelectorAll('.brand small').forEach(function(el){el.textContent=fmtShort(START)+' to '+endS;});
  document.querySelectorAll('[data-account]').forEach(function(el){
    el.textContent='';
    if(cloudState==='off'){el.hidden=true;return;}
    el.hidden=false;
    if(cloudState==='in'&&account){
      var init=(account.name||account.email||'?').trim().charAt(0).toUpperCase();
      el.appendChild(h('button',{type:'button',class:'acct','aria-label':'Account '+(account.email||account.name)+', open settings',title:account.email||account.name,onclick:openSettings},account.photo?h('img',{src:account.photo,alt:'',referrerpolicy:'no-referrer'}):h('span',{text:init})));
    }else el.appendChild(h('button',{type:'button',class:'btn soft sm',onclick:openSignIn},icon('user'),'Sign in'));
  });
}
function render(){
  var r=route(),y=window.scrollY,nodes;
  awardBadges();
  renderNav(r);
  if(r==='today')nodes=viewToday();
  else if(r==='plan')nodes=viewPlan();
  else if(r==='tracks')nodes=viewTracks();
  else if(r==='progress')nodes=viewProgress();
  else if(r==='settings')nodes=viewSettings();
  else if(r==='applications')nodes=viewApps();
  else if(r==='weekly-test')nodes=viewTests();
  else if(r==='review')nodes=viewReview();
  else nodes=viewTrack(TRACKS.filter(function(t){return t.id===r;})[0]);
  view.textContent='';nodes.forEach(function(n,i){if(n&&n.style)n.style.setProperty('--i',i);app(view,n);});
  Array.prototype.forEach.call(view.querySelectorAll('.bar i,.track i,.mini i,.chart .col i'),function(el,i){
    var k=r+':'+i,target=el.style.width||el.style.height,prop=el.style.width?'width':'height',prev=barPrev[k]||'0%';barPrev[k]=target;
    if(prev===target||REDUCED)return;
    el.style.transition='none';el.style[prop]=prev;
    raf2(function(){el.style.transition='';el.style[prop]=target;});
  });
  view.classList.toggle('stagger',r!==ui.lastRoute);
  ui.lastRoute=r;ui.pop=null;if(r==='progress')ui.calShown=true;
  animateCounts(view);
  fitIntros();
  ui.scrolled=false;
  if(ui.hl){var el=view.querySelector('[data-id="'+ui.hl+'"]');ui.hl=null;if(el){el.classList.add('hl');el.scrollIntoView({block:'center'});ui.scrolled=true;return;}}
  if(ui.refocus){var f=document.getElementById(ui.refocus);ui.refocus=null;if(f){f.focus();try{var L=f.value.length;f.setSelectionRange(L,L);}catch(e){}}}
  window.scrollTo(0,y);
}
// The More link under a page intro shows only when the clamped text is cut off; fonts load late, so it is checked again then.
function fitIntros(){Array.prototype.forEach.call(view.querySelectorAll('.intro'),function(el){var p=el.querySelector('.sub'),m=el.querySelector('.more');if(p&&m&&p.classList.contains('clamp'))m.hidden=p.scrollHeight<=p.clientHeight+2;});}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){fitIntros();});
var fitT=null;window.addEventListener('resize',function(){clearTimeout(fitT);fitT=setTimeout(fitIntros,150);});
function stepper(label,value,step,onChange){
  function set(v){v=Math.max(0,Math.round(v/step)*step);onChange(v);}
  return h('div',{class:'stepper'},
    h('button',{type:'button','aria-label':'Decrease '+label,onclick:function(){set(value-step);}},icon('minus')),
    h('input',{type:'number',min:'0',step:String(step),inputmode:'decimal','aria-label':label,value:String(value),onchange:function(e){set(Number(e.target.value)||0);}}),
    h('button',{type:'button','aria-label':'Increase '+label,onclick:function(){set(value+step);}},icon('plus')));
}
function seg(opts,val,onPick,label){
  var s=h('div',{class:'seg',role:'group','aria-label':label||'Options'});
  opts.forEach(function(o){s.appendChild(h('button',{type:'button','aria-pressed':val===o[0]?'true':'false',text:o[1],onclick:function(){onPick(o[0]);}}));});
  return s;
}
function kpi(key,val,label,tone,dec){return h('div',{class:'kpi'+(tone?' '+tone:'')},h('strong',null,typeof val==='number'?cnt(key,val,dec):h('span',{class:'sm',text:String(val)})),h('span',{text:label}));}
function introP(key,text){return h('div',{class:'intro'},h('p',{class:'sub'+(ui.intro[key]?'':' clamp'),text:text}),h('button',{type:'button',class:'link more','aria-expanded':ui.intro[key]?'true':'false',text:ui.intro[key]?'Less':'More',onclick:function(){ui.intro[key]=!ui.intro[key];render();}}));}
function emptyState(ic,title,text,action){return h('div',{class:'empty'},icon(ic),h('b',{text:title}),h('p',{text:text}),action||null);}
function groupDetails(key,name,done,total,children,o){
  o=o||{};
  var det=h('details',{class:'grp'+(total&&done===total?' complete':''),open:!!o.open},
    h('summary',null,o.lead||null,h('span',{class:'gname',text:name}),
      total?h('span',{class:'mini',style:o.col?'--col:'+o.col:null},h('i',{style:'width:'+(done/total*100)+'%'})):null,
      h('span',{class:'gct',text:total?done+' of '+total:(o.emptyLabel||'Nothing here')}),icon('check','done-ic'),icon('chevron','chev')));
  det.addEventListener('toggle',function(){ui.open[key]=det.open;var b=det.querySelector('.body');if(b)b.classList.toggle('opening',det.open);});
  var body=h('div',{class:'body'});children.forEach(function(c){body.appendChild(c);});det.appendChild(body);
  return det;
}
function itemRow(it,track,cw,showTrack,sfx){
  var done=!!state.checks.done[it.id],rv=revOf(it.id),rev=!!rv,note=state.checks.notes[it.id]||'',cid='c_'+it.id+(sfx||''),mins=state.checks.time[it.id]||0,tg=target(it),shaky=state.checks.shaky[it.id]||0,timing=!!(ui.watch&&ui.watch.id===it.id);
  var meta=h('div',{class:'meta'});
  if(showTrack)meta.appendChild(h('span',{class:'pill tr',style:'--col:'+tcol(track.id)},h('i',{class:'dot',style:'--col:'+tcol(track.id)+';width:.5rem;height:.5rem'}),track.name));
  if(it.p)meta.appendChild(h('span',{class:'pill d'+it.diff,text:it.diff==='E'?'Easy':it.diff==='M'?'Medium':it.diff==='H'?'Hard':'Problem'}));
  if(mins)meta.appendChild(h('span',{class:'pill '+(tg&&mins>tg?'late':'good'),title:tg?'Target '+tg+' minutes':null},icon('stopwatch'),mins+' min'));
  if(shaky)meta.appendChild(h('span',{class:'pill late'},'Shaky in drills ×'+shaky));
  if(it.w){
    var c0=p2c(it.d0),c1=p2cEnd(it.d);
    if(!done&&isLate(it,curIdx())&&dayIndex(now())>=0)meta.appendChild(h('span',{class:'pill late'},icon('flame'),'Was due '+fmt(addDays(START,c1))));
    else meta.appendChild(h('span',{class:'pill'},icon('calendar'),(c0<c1?fmtShort(addDays(START,c0))+' to '+fmtShort(addDays(START,c1)):fmt(addDays(START,c1)))+(it.p?'':', week '+it.w)));
  }
  function ext(label,url){return h('a',{class:'ilink',href:url,target:'_blank',rel:'noopener noreferrer'},label,icon('ext'));}
  var saved=state.checks.links[it.id]||'',bank=!it.p&&QBANK[it.id]&&QBANK[it.id].length?QBANK[it.id]:null;
  if(it.p){
    if(it.u)meta.appendChild(ext(it.u.indexOf('leetcode.com')>=0?'LeetCode':it.u.indexOf('takeuforward')>=0?'TUF+':'Solve',it.u));
    if(it.v)meta.appendChild(ext('Video',it.v));else if(it.q)meta.appendChild(ext('Videos','https://www.youtube.com/results?search_query='+encodeURIComponent(it.q)));
    if(it.q)meta.appendChild(ext('Articles','https://www.google.com/search?q='+encodeURIComponent(it.q)));
  }else{
    if(LINKS[it.id])meta.appendChild(ext(LINKS[it.id][0],LINKS[it.id][1]));
    if(it.q){meta.appendChild(ext('Videos','https://www.youtube.com/results?search_query='+encodeURIComponent(it.q)));meta.appendChild(ext('Articles','https://www.google.com/search?q='+encodeURIComponent(it.q)));}
  }
  if(saved.indexOf('https://')===0)meta.appendChild(ext('Your link',saved));
  if(bank)meta.appendChild(h('button',{type:'button',class:'iact','aria-pressed':ui.qOpen[it.id]?'true':'false','aria-expanded':ui.qOpen[it.id]?'true':'false',onclick:function(){ui.qOpen[it.id]=!ui.qOpen[it.id];render();}},icon('list'),bank.length+(bank.length===1?' question':' questions')));
  if(it.p&&!done)meta.appendChild(h('button',{type:'button',class:'iact'+(timing?' danger':''),'aria-pressed':timing?'true':'false',onclick:function(){if(timing)stopWatch();else startWatch(it);}},icon('stopwatch'),timing?'Stop timing':'Time it'));
  if(rev)meta.appendChild(h('button',{type:'button',class:'pill rev',title:'Marked to revise. Tap to unmark.',onclick:function(){setRevise(it.id,false,it);}},icon('bookmark'),'Review '+dueText(rv.due)));
  var more=!!ui.more[it.id],acts=h('div',{class:'meta acts'});
  meta.appendChild(h('button',{type:'button',class:'iact more','aria-expanded':more?'true':'false','aria-label':'More actions for '+it.t,onclick:function(){ui.more[it.id]=!more;render();}},more?'Less':'More',icon('chevron')));
  if(!rev)acts.appendChild(h('button',{type:'button',class:'iact',title:'Come back to this on a schedule: two days, then five, twelve and thirty.',onclick:function(){setRevise(it.id,true,it);}},icon('bookmark'),'Revise'));
  acts.appendChild(h('button',{type:'button',class:'iact',onclick:function(){ui.noteOpen[it.id]=!ui.noteOpen[it.id];render();}},icon('pencil'),note?'Edit note':'Add note'));
  acts.appendChild(h('button',{type:'button',class:'iact',onclick:function(){ui.linkOpen[it.id]=!ui.linkOpen[it.id];render();}},icon('link'),saved?'Change link':'Save link'));
  if(it.custom)acts.appendChild(h('button',{type:'button',class:'iact danger',onclick:function(){
    state.custom.items=state.custom.items.filter(function(x){return x.id!==it.id;});
    delete state.checks.done[it.id];delete state.checks.revise[it.id];delete state.checks.notes[it.id];delete state.checks.links[it.id];
    save('custom');save('checks');render();}},icon('trash'),'Remove'));
  var row=h('div',{class:'item'+(done?' done':'')+(ui.pop===it.id?' pop':'')+(it.p?' prob':''),'data-id':it.id},
    h('span',{class:'cb'},h('input',{type:'checkbox',id:cid,checked:done,onchange:function(e){setDone(it.id,e.target.checked,e.target);}}),h('span',null,icon('check'))),
    h('label',{for:cid,text:it.t}),meta);
  if(more)row.appendChild(acts);
  if(bank&&ui.qOpen[it.id]){
    var ol=h('ol',{class:'qlist'});
    bank.forEach(function(x){var li=h('li',{text:Array.isArray(x)?x[0]:x});if(Array.isArray(x)&&x[1])li.appendChild(h('a',{href:x[1],target:'_blank',rel:'noopener noreferrer',text:'Answer'}));ol.appendChild(li);});
    if(it.id.charAt(0)==='q')ol.appendChild(h('li',{class:'src',text:'From Outcome School’s AI engineering question bank, Apache 2.0, with their answer links.'}));
    row.appendChild(ol);
  }
  if(ui.noteOpen[it.id]||note)row.appendChild(h('input',{class:'note',type:'text','aria-label':'Note for '+it.t,placeholder:'What went wrong, or what to remember',value:note,onchange:function(e){
    var v=e.target.value.trim();if(v)state.checks.notes[it.id]=v;else delete state.checks.notes[it.id];save('checks');}}));
  if(ui.linkOpen[it.id]){
    row.appendChild(h('input',{class:'note',type:'url','aria-label':'Link for '+it.t,placeholder:'Paste the video, article or notes link you want to keep',value:saved,onchange:function(e){
      var v=e.target.value.trim();
      if(!v){delete state.checks.links[it.id];ui.linkErr=null;ui.linkOpen[it.id]=false;}
      else if(v.indexOf('https://')===0&&v.indexOf(' ')<0){state.checks.links[it.id]=v;ui.linkErr=null;ui.linkOpen[it.id]=false;}
      else{ui.linkErr=it.id;render();return;}
      save('checks');render();}}));
    if(ui.linkErr===it.id)row.appendChild(h('p',{class:'err',style:'margin:.25rem 0 0',role:'alert',text:'Paste a full link that starts with https://'}));
  }
  return row;
}

/* ---------- today: the day header, the day's plan, the log ---------- */
function todayHero(){
  var idx=dayIndex(now()),ci=curIdx(),cw=curWeek(),st=streak(activity()),T=totalDays(),tp=pd(ci),restToday=isRest(ci)&&idx>=0&&idx<T,nRest=pauses().length,endS=fmtShort(addDays(START,T-1)),left=T-1-ci,phNow=phaseAt(tp),cph=curPhase();
  var head=idx<0?'Starts '+fmtLong(START):fmtLong(now());
  var sub=idx<0?'Six hours a day: '+phasesText()+'.':idx>=T?'The plan ended on '+endS+'. Everything you logged is still here.':!phNow?'A short break. The '+cph.name.toLowerCase()+' starts '+fmtShort(addDays(START,p2c(cph.from)))+', '+left+(left===1?' day':' days')+' to go in all.':restToday?'Rest day in '+weekLabel(cw).toLowerCase()+'. Everything after today moves a day later, so the plan ends '+endS+'.':weekLabel(cw)+'. '+left+(left===1?' day':' days')+' to go'+(nRest?', ending '+endS+' after '+nRest+(nRest===1?' rest day':' rest days'):'')+'.';
  var openToday=0,openP=0;if(!restToday)TRACKS.forEach(function(t){allItems(t).forEach(function(it){if(it.w&&onDay(it,ci)&&!state.checks.done[it.id]){if(it.p)openP++;else openToday++;}});});
  return h('section',{class:'card hero'},
    h('div',null,h('div',{class:'eyebrow',text:idx<0?'Interview prep, then the full stack roadmap':restToday?phaseLabel(tp)+' moves to tomorrow':phaseLabel(tp)}),h('h1',{text:head}),h('p',{text:sub})),
    h('div',{class:'row'},
      h('span',{class:'chip'},icon('flame'),st>0?st+'-day streak':'Start a streak today'),
      h('span',{class:'chip'},icon('target'),(openP?openP+(openP===1?' problem':' problems')+' and ':'')+openToday+(openToday===1?' item':' items')+(idx<0?' on the first day':' open today')),
      h('span',{class:'spacer'}),
      h('button',{type:'button',class:'btn',onclick:function(){startFocus(25);}},icon('timer'),'Focus for 25 minutes'),
      h('a',{class:'btn ghost',href:'#log',onclick:function(e){e.preventDefault();var el=document.getElementById('log');if(el)el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'center'});}},icon('check'),'Log today'),
      idx>=0&&idx<T?h('button',{type:'button',class:'btn ghost',onclick:function(){toggleRest(ci);}},icon('moon'),restToday?'Undo rest day':'Can’t practise today'):null));
}
function reviewStrip(){
  var dueN=dueItems().length,queue=Object.keys(state.checks.revise).length;
  return h('div',{class:'card strip'},h('span',{class:'tic'},icon('rotate')),
    h('span',{class:'txt'},dueN?dueN+(dueN===1?' item is':' items are')+' due for review today'+(queue>dueN?', '+queue+' in the queue.':'.'):queue?'Nothing due for review today. '+queue+(queue===1?' item is':' items are')+' in the queue.':'Mark anything with Revise and it comes back here on a schedule. Drills pull random questions from what you have covered.'),
    h('a',{class:'btn soft sm',href:'#review'},icon('rotate'),dueN?'Review now':'Open review'),
    h('button',{type:'button',class:'btn ghost sm',onclick:function(){startDrill(null);}},icon('zap'),'Drill 10 questions'));
}
function logCard(sk,sd){
  var ci=curIdx(),idx=dayIndex(now()),todayK=dkey(now()),day=state.log.days[sk]||{},ticked=tickedOn(sk);
  function stepCol(label,field,val,step,goal){return h('div',null,ring('r_'+field,val,goal,{label:label}),h('div',{class:'rlab',text:label}),stepper(label,val,step,function(v){logDay(sk,field,v);}));}
  return h('section',{class:'card',id:'log'},
    h('div',{class:'card-h'},h('h2',{text:'Log for '+(sk===todayK?'today':fmtShort(sd))}),ui.selDay!==ci?h('button',{type:'button',class:'link',text:idx<0?'Back to the first day':'Back to today',onclick:function(){ui.selDay=ci;render();}}):h('span',{class:'aside',text:idx<0?'The first day':fmtShort(sd)})),
    h('div',{class:'rings'},
      h('div',null,ring('r_dsa',problemsDoneOn(sk)+(Number(day.dsa)||0),DAY_DSA,{label:'DSA problems'}),h('div',{class:'rlab',text:'DSA problems'}),stepper('Problems solved outside the sheet',Number(day.dsa)||0,1,function(v){logDay(sk,'dsa',v);})),
      stepCol('Hours','hours',Number(day.hours)||0,0.5,HOURS_DAY),
      h('div',null,ring('r_items',ticked,DAY_ITEMS,{label:'Items ticked'}),h('div',{class:'rlab',text:'Items ticked'}))),
    h('p',{class:'hint',text:'Sheet problems you tick are counted for you. The counters are for extra problems and your hours.'}),
    h('div',{class:'focus-row'},h('button',{type:'button',class:'btn soft sm',onclick:function(){startFocus(25);}},icon('timer'),'Focus 25 min'),h('button',{type:'button',class:'btn soft sm',onclick:function(){startFocus(50);}},icon('timer'),'Focus 50 min')));
}
function dayPlan(){
  var out=[],idx=dayIndex(now()),ci=curIdx(),cw=curWeek(),T=totalDays(),endS=fmtShort(addDays(START,T-1)),sd=addDays(START,ui.selDay),sk=dkey(sd);
  out.push(h('div',{class:'sec first'},h('h2',{text:'Plan for '+fmt(sd)}),h('div',{class:'dayswitch'},
    h('button',{type:'button',class:'ibtn','aria-label':'Previous day',disabled:ui.selDay<=0,onclick:function(){ui.selDay--;render();}},icon('left')),
    ui.selDay!==ci?h('button',{type:'button',class:'btn ghost sm',text:idx<0?'First day':'Today',onclick:function(){ui.selDay=ci;render();}}):null,
    h('button',{type:'button',class:'ibtn','aria-label':'Next day',disabled:ui.selDay>=T-1,onclick:function(){ui.selDay++;render();}},icon('right')),
    h('button',{type:'button',class:'btn ghost sm',title:'A rest day has nothing planned. Everything from it onwards moves one day later.',onclick:function(){toggleRest(ui.selDay);}},icon('moon'),isRest(ui.selDay)?'Undo rest day':'Rest day'))));
  var sp=pd(ui.selDay),selRest=isRest(ui.selDay),spq=span(ui.selDay),spk=Math.ceil(spq[0]-1e-9),tw=testWeekOn(spk);
  if(!selRest&&tw&&spk<spq[1]-1e-9)out.push(h('div',{class:'card strip test'},h('span',{class:'tic',style:'--col:'+tcol('weekly-test')},icon('clipboard')),h('span',{class:'txt'},'Weekly test day: test yourself on everything from week '+tw+'.'),h('a',{class:'btn soft sm',href:'#weekly-test',text:'Open the week '+tw+' test'})));
  var dir=ui.lastSel!=null&&ui.lastSel!==ui.selDay?(ui.selDay>ui.lastSel?' swap-f':' swap-b'):'';ui.lastSel=ui.selDay;
  var planCard=h('div',{class:'card plan'+dir}),any=false,late=0;
  function gkey(it){return it.p?'s|'+it.sec:'g|'+(BY_ID[it.id]?BY_ID[it.id].g.name:'');}
  function gname(it){return it.p?(SEC_BY_ID[it.sec]?SEC_BY_ID[it.sec].t:it.secName||''):BY_ID[it.id]?BY_ID[it.id].g.name:'';}
  if(selRest)TRACKS.forEach(function(t){var list=allItems(t).filter(function(it){return it.w&&state.checks.done[it.id]===sk;});if(!list.length)return;any=true;planCard.appendChild(h('div',{class:'grpname'},h('i',{class:'dot',style:'--col:'+tcol(t.id)}),t.name));list.forEach(function(it){planCard.appendChild(itemRow(it,t,cw,false));});});
  else TRACKS.forEach(function(t){
    var list=allItems(t).filter(function(it){
      var dv=state.checks.done[it.id];if(!it.w||(dv&&dv!==sk))return false;if(dv)return true;
      if(isLate(it,ui.selDay)){late++;return ui.showLate;}
      return onDay(it,ui.selDay);});
    if(!list.length)return;any=true;
    planCard.appendChild(h('div',{class:'grpname'},h('i',{class:'dot',style:'--col:'+tcol(t.id)}),t.name));
    var keys={};list.forEach(function(it){keys[gkey(it)]=1;});var subs=t.id==='dsa'||Object.keys(keys).length>1,lastKey=null;
    list.forEach(function(it){var k=gkey(it);if(subs&&k!==lastKey){lastKey=k;var nm=gname(it);if(nm)planCard.appendChild(h('div',{class:'subh',text:nm}));}planCard.appendChild(itemRow(it,t,cw,false));});
  });
  if(selRest)planCard.insertBefore(emptyState('moon','Rest day','Nothing is planned for '+fmt(sd)+'. Everything from here moved one day later, and the plan now ends '+endS+'.'),planCard.firstChild);
  else if(!any){var planned=0;TRACKS.forEach(function(t){allItems(t).forEach(function(it){if(it.w&&onDay(it,ui.selDay))planned++;});});var testToday=tw&&spk<spq[1]-1e-9,laterNote=late?' Earlier days still have open items.':'';
    planCard.appendChild(!planned&&testToday?emptyState('clipboard','Test day, then rest','The weekly test is the only thing planned for this day.'+laterNote):!planned?emptyState('sparkle','Nothing planned','A free day. Use it to catch up, or rest.'+laterNote):emptyState(late?'check':'sparkle',late?'All done for this day':'Nothing planned',late?'Everything planned for this day is ticked. Earlier days still have open items.':'A free day. Use it to catch up, or rest.'));}
  if(late)planCard.appendChild(h('p',{style:'margin:.75rem 0 0'},h('button',{type:'button',class:'link',text:ui.showLate?'Hide items from earlier days':'Show '+late+' open '+(late===1?'item':'items')+' from earlier days',onclick:function(){ui.showLate=!ui.showLate;render();}})));
  out.push(planCard);
  return out;
}
function viewToday(){
  var out=[],ci=curIdx();
  if(ui.selDay==null)ui.selDay=ci;
  out.push(todayHero());
  var sd=addDays(START,ui.selDay),sk=dkey(sd),bento=h('div',{class:'bento'}),main=h('div',{class:'col b-4'}),side=h('div',{class:'col b-2'});
  dayPlan().forEach(function(n){main.appendChild(n);});
  side.appendChild(logCard(sk,sd));side.appendChild(reviewStrip());
  bento.appendChild(main);bento.appendChild(side);out.push(bento);
  return out;
}

/* ---------- plan: the phases, any week day by day, the day split ---------- */
function splitCard(ph){
  var card=h('div',{class:'card split'});
  (SPLITS[ph.id]||SPLIT).forEach(function(s){card.appendChild(h('a',{href:'#'+s[2]},h('i',{class:'dot',style:'--col:'+tcol(s[2])}),h('span',{class:'nm',text:s[0]}),h('span',{class:'ct',text:s[1]}),icon('right')));});
  return card;
}
function viewPlan(){
  var out=[],idx=dayIndex(now()),ci=curIdx(),cw=curWeek(),T=totalDays(),tp=pd(ci),endS=fmtShort(addDays(START,T-1)),nRest=pauses().length,rest=isRest(ci)&&idx>=0&&idx<T;
  if(ui.selWeek==null||ui.selWeek<1||ui.selWeek>WEEKS)ui.selWeek=cw;
  out.push(h('div',{class:'page-head'},h('div',null,h('h1',{style:'display:flex;align-items:center;gap:.6rem'},h('span',{class:'tic'},icon('calgrid')),'Plan'),
    introP('plan','Six hours a day: '+phasesText()+'. '+weeksText(T)+' in all'+(nRest?', with '+nRest+(nRest===1?' rest day':' rest days'):'')+'. Pick a week to see what each day holds, and open a day to tick things off.'))));
  var pct=Math.round((idx<0?0:tp+(rest?0:1))/DAYS*100),phases=h('div',{class:'prog phases'});
  PHASES.forEach(function(p){var len=p.to-p.from+1,done=idx<0?0:idx>=T?len:Math.max(0,Math.min(len,tp-p.from+(rest?0:1))),col=p.id==='prep'?'var(--primary)':'var(--c-apps)';
    phases.appendChild(h('a',{href:'#tracks'},h('span',{class:'nm'},h('i',{class:'dot',style:'--col:'+col}),p.name),h('span',{class:'ct',text:fmtShort(addDays(START,p2c(p.from)))+' to '+fmtShort(addDays(START,p2cEnd(p.to)))+', '+(p.w1-p.w0+1)+' weeks'}),
      h('div',{class:'bar',style:'--col:'+col},h('i',{style:'width:'+(done/len*100)+'%'}))));});
  out.push(h('section',{class:'card'},h('div',{class:'card-h'},h('h2',{text:idx<0?'Starts '+fmt(START):idx>=T?'Plan complete':rest?'Rest day, '+phaseLabel(tp)+' moves to tomorrow':phaseLabel(tp)}),h('span',{class:'aside',text:idx<0?weeksText(T)+', to '+endS:idx>=T?'Ended '+endS:(T-1-ci)+' days to go, '+weekLabel(cw).toLowerCase()})),
    h('div',{class:'track'},h('i',{style:'width:'+pct+'%'})),h('div',{class:'trackl'},h('span',{text:fmtShort(START)}),h('span',{text:pct+'% of the plan'}),h('span',{text:endS})),phases));
  var w=ui.selWeek,w0=(w-1)*7-SKIP,w6=Math.min(DAYS-1,w0+6);
  out.push(h('div',{class:'sec'},h('h2',{text:'Week '+w+', day by day'}),h('div',{class:'dayswitch'},
    h('button',{type:'button',class:'ibtn','aria-label':'Previous week',disabled:w<=1,onclick:function(){ui.selWeek--;render();}},icon('left')),
    w!==cw?h('button',{type:'button',class:'btn ghost sm',text:'This week',onclick:function(){ui.selWeek=cw;render();}}):null,
    h('button',{type:'button',class:'ibtn','aria-label':'Next week',disabled:w>=WEEKS,onclick:function(){ui.selWeek++;render();}},icon('right')),
    h('span',{class:'aside',text:weekLabel(w)+', '+fmtShort(addDays(START,p2c(Math.max(0,w0))))+' to '+fmtShort(addDays(START,p2cEnd(w6)))}))));
  for(var wd=0;wd<7;wd++){(function(di){
    if(di<0||di>DAYS-1)return;
    var rows=[],dn=0;
    TRACKS.forEach(function(t){allItems(t).forEach(function(it){if(it.w&&it.d===di){rows.push([it,t]);if(state.checks.done[it.id])dn++;}});});
    var key='day|'+di;
    out.push(groupDetails(key,fmt(addDays(START,p2c(di)))+(p2c(di)===ci&&idx>=0&&idx<T?', today':''),dn,rows.length,rows.map(function(x){return itemRow(x[0],x[1],cw,true,'_w');}),{open:!!ui.open[key],emptyLabel:testDay(w)===di?'Weekly test day':!phaseAt(di)?'Break':'Catch-up day'}));
  })(w0+wd);}
  var sp0=phaseAt(w0)||nextPhase(w0)||PHASES[PHASES.length-1];
  out.push(h('div',{class:'sec'},h('h2',{text:'A '+HOURS_DAY+'-hour day'}),h('span',{class:'aside',text:'How the hours split in the '+sp0.name.toLowerCase()})));
  out.push(splitCard(sp0));
  return out;
}

/* ---------- tracks: one card per subject, then the track page with its own sub-navigation ---------- */
function viewTracks(){
  var out=[],cw=curWeek(),ci=curIdx(),idx=dayIndex(now());
  out.push(h('div',{class:'page-head'},h('div',null,h('h1',{style:'display:flex;align-items:center;gap:.6rem'},h('span',{class:'tic'},icon('layers')),'Tracks'),
    introP('tracks','Every subject in the plan with its items, dates, links and question lists. Open one to tick items off, search it, filter it by week, or add your own items.'))));
  PHASES.forEach(function(p){
    var list=TRACKS.filter(function(t){return t.phase===p.id;});if(!list.length)return;
    out.push(h('div',{class:'sec'},h('h2',{text:p.name}),h('span',{class:'aside',text:fmtShort(addDays(START,p2c(p.from)))+' to '+fmtShort(addDays(START,p2cEnd(p.to)))})));
    var grid=h('div',{class:'tgrid'});
    list.forEach(function(t){
      var c=counts(t),due=0,over=0,pct=c.total?Math.round(c.done/c.total*100):0;
      allItems(t).forEach(function(it){if(state.checks.done[it.id])return;if(it.w===cw)due++;if(it.w&&isLate(it,ci)&&idx>=0)over++;});
      var starts=p.from>pd(ci)?'Starts '+fmtShort(addDays(START,p2c(p.from))):'';
      grid.appendChild(h('a',{class:'card tcard lift',href:'#'+t.id,style:'--col:'+tcol(t.id)},
        h('div',{class:'tcard-h'},h('span',{class:'tic',style:'--col:'+tcol(t.id)},icon(META[t.id].icon)),h('span',{class:'tname'},h('b',{text:t.name}),h('small',{text:c.done+' of '+c.total+' done, '+pct+'%'}))),
        h('div',{class:'bar',style:'--col:'+tcol(t.id)},h('i',{style:'width:'+pct+'%'})),
        h('div',{class:'tmeta'},due?h('span',{class:'pill'},icon('calendar'),due+' due this week'):null,over?h('span',{class:'pill late'},icon('flame'),over+' overdue'):null,!due&&!over?h('span',{class:'pill',text:starts||(c.done===c.total&&c.total?'Complete':'Nothing due this week')}):null)));
    });
    out.push(grid);
  });
  return out;
}
function trackNav(cur){
  var nav=h('nav',{class:'subnav','aria-label':'Tracks'});
  TRACKS.forEach(function(t){var c=counts(t);nav.appendChild(h('a',{href:'#'+t.id,'aria-current':t.id===cur?'page':null,style:'--col:'+tcol(t.id),title:t.name},h('i',{class:'dot'}),h('span',{text:SHORT[t.id]||t.name}),h('span',{class:'ct',text:c.done+'/'+c.total})));});
  return nav;
}

/* ---------- progress: the numbers, the activity calendar, pace, badges ---------- */
function viewProgress(){
  var out=[],idx=dayIndex(now()),ci=curIdx(),cw=curWeek(),act=activity(),st=streak(act),lv=level(),T=totalDays(),cph=curPhase(),nRest=pauses().length,sm=summary(),active=0,k;
  for(k in act)if(act[k]>0)active++;
  out.push(h('div',{class:'page-head'},h('div',null,h('h1',{style:'display:flex;align-items:center;gap:.6rem'},h('span',{class:'tic'},icon('chart')),'Progress'),
    introP('progress','Where you stand: the streak and the hours, problems against the sheet’s pace, every track, the activity calendar and the badges. It all comes from what you tick and log.'))));
  out.push(h('div',{class:'card'},h('div',{class:'kpis'},kpi('p_streak',st,'Day streak',st?'good':null),kpi('p_active',active,'Active days'),kpi('p_hours',sm.hours,'Hours logged',null,1),kpi('p_solved',solved(),'Problems solved'),kpi('p_ticks',sm.ticks,'Items ticked'),kpi('p_tests',testsDone(),'Tests completed'))));
  var bento=h('div',{class:'bento'});
  function withIndex(el,i){el.style.setProperty('--i',i);bento.appendChild(el);}

  var heat=h('div',{class:'heat'+(ui.calShown?'':' intro')}),months=h('div',{class:'months','aria-hidden':'true'}),lastM=-1;
  var COLS=Math.ceil((T+SKIP)/7);months.style.gridTemplateColumns='repeat('+COLS+',minmax(0,1fr))';
  for(var c=0;c<COLS;c++){var md=addDays(START,c*7-SKIP);if(md.getMonth()!==lastM){lastM=md.getMonth();months.appendChild(h('span',{style:'grid-column:'+(c+1),text:md.toLocaleDateString('en-GB',{month:'short'})}));}}
  var days=h('div',{class:'days','aria-hidden':'true'});for(var r=0;r<7;r++)days.appendChild(h('span',{text:addDays(START,r-SKIP).toLocaleDateString('en-GB',{weekday:'short'}).slice(0,3)}));
  var grid=h('div',{class:'grid',role:'group','aria-label':'The whole plan, one square per day'});
  for(var s=0;s<SKIP;s++)grid.appendChild(h('span',{class:'cell pad','aria-hidden':'true'}));
  for(var i=0;i<T;i++){(function(i){
    var d=addDays(START,i),kk=dkey(d),a=act[kk]||0,l=a===0?0:a<3?1:a<6?2:3,dl=state.log.days[kk]||{},tk=tickedOn(kk),rs=isRest(i);
    var np=problemsDoneOn(kk)+(Number(dl.dsa)||0);
    var desc=(rs?'Rest day'+(a?' · ':''):'')+(a?[np+(np===1?' problem':' problems'),(Number(dl.hours)||0)+' h',tk+(tk===1?' item':' items')].join(' · '):rs?'':i>idx?'Not yet':'Nothing logged');
    var b=h('button',{type:'button',class:'cell'+(rs?' rest':'')+(i===ci&&idx>=0&&idx<T?' today':''),style:'--c:'+Math.floor((i+SKIP)/7),'data-l':String(l),'aria-label':fmt(d)+', '+desc+'. Open its plan.',onclick:function(){ui.selDay=i;location.hash='today';}});
    tipOn(b,[fmt(d),desc]);grid.appendChild(b);
  })(i);}
  heat.appendChild(h('div'));heat.appendChild(months);heat.appendChild(days);heat.appendChild(grid);
  withIndex(h('section',{class:'card b-4'},
    h('div',{class:'card-h'},h('h2',{text:weeksText(T)+' at a glance'}),h('span',{class:'aside',text:'Tap a day to open its plan'})),heat,
    h('div',{class:'heat-foot'},h('span',null,cnt('active',active),active===1?' active day so far':' active days so far',nRest?', '+nRest+(nRest===1?' rest day':' rest days'):''),h('span',{class:'legend'},'Less',h('i'),h('i',{'data-l':'1'}),h('i',{'data-l':'2'}),h('i',{'data-l':'3'}),'More',h('i',{class:'rest'}),'Rest'))),0);

  withIndex(h('section',{class:'card level b-2'},
    ring('level',lv.into,XP_PER,{label:'Progress to the next level',main:'Lv '+lv.n,small:lv.into+' / '+XP_PER+' XP',noFull:true}),
    h('strong',{text:lv.name}),
    h('p',{class:'hint',text:(XP_PER-lv.into)+' XP to level '+(lv.n+1)+'. Ticks, hours, drills, reviews, tests and applications all count.'})),1);

  var total=PROB_TOTAL,sv=problemsDone(),pc=paceAt(ci),exp=pc[1],diff=sv-pc[0];
  var paceEl=idx<0?h('span',{class:'aside',text:'Pace starts '+fmtShort(START)}):cph.id!=='prep'?h('span',{class:'aside',text:cph.name}):h('span',{class:'pace '+(diff>=0?'ahead':'behind')},icon(diff>=0?'zap':'flame'),Math.abs(diff)<=2?'On pace':(diff>0?diff+' ahead of pace':Math.abs(diff)+' behind pace'));
  var prog=h('div',{class:'prog'});
  if(cph.id==='prep')prog.appendChild(h('a',{href:'#dsa'},h('span',{class:'nm'},h('i',{class:'dot',style:'--col:'+tcol('dsa')}),'Sheet problems'),h('span',{class:'ct',text:sv+' of '+total+', pace '+exp}),
    h('div',{class:'bar',style:'--col:'+tcol('dsa')},h('i',{style:'width:'+Math.min(100,sv/total*100)+'%'}),h('b',{style:'left:'+Math.min(100,exp/total*100)+'%'}))));
  TRACKS.forEach(function(t){var c=counts(t);
    if(t.id==='dsa'||t.phase!==cph.id)return;
    prog.appendChild(h('a',{href:'#'+t.id},h('span',{class:'nm'},h('i',{class:'dot',style:'--col:'+tcol(t.id)}),t.name),h('span',{class:'ct',text:c.done+' of '+c.total}),
      h('div',{class:'bar',style:'--col:'+tcol(t.id)},h('i',{style:'width:'+(c.total?c.done/c.total*100:0)+'%'}))));});
  var hw=0,wc0=p2c(Math.max(0,(cw-1)*7-SKIP)),wc1=p2cEnd(cw*7-1-SKIP),wgoal=0;for(var j=wc0;j<=wc1;j++){if(isRest(j))continue;wgoal+=HOURS_DAY;var dd=state.log.days[dkey(addDays(START,j))];if(dd)hw+=Number(dd.hours)||0;}
  prog.appendChild(h('a',{href:'#today'},h('span',{class:'nm'},h('i',{class:'dot',style:'--col:var(--warn-fill)'}),'Hours this week'),h('span',{class:'ct',text:hw+' of '+wgoal}),
    h('div',{class:'bar',style:'--col:var(--warn-fill)'},h('i',{style:'width:'+Math.min(100,wgoal?hw/wgoal*100:0)+'%'}))));
  var wk=appsThisWeek(cw);
  prog.appendChild(h('a',{href:'#applications'},h('span',{class:'nm'},h('i',{class:'dot',style:'--col:'+tcol('applications')}),'Applications'),h('span',{class:'ct',text:state.apps.list.length+' sent, '+wk+' of '+APP_WEEKLY+' this week'}),
    h('div',{class:'bar',style:'--col:'+tcol('applications')},h('i',{style:'width:'+Math.min(100,wk/APP_WEEKLY*100)+'%'}))));
  withIndex(h('section',{class:'card b-3'},h('div',{class:'card-h'},h('h2',{text:'Against the plan'}),paceEl),prog),2);

  var N=14,from=Math.max(0,ci-N+1),cols=h('div',{class:'cols'}),sumH=0,sumP=0,maxH=HOURS_DAY,rows=[];
  for(var q=from;q<=ci;q++){var kq=dkey(addDays(START,q)),dq=state.log.days[kq]||{},hh=Number(dq.hours)||0,pp=Number(dq.dsa)||0;sumH+=hh;sumP+=pp;if(hh>maxH)maxH=hh;rows.push([q,hh,pp]);}
  var scale=maxH*1.15;
  cols.appendChild(h('div',{class:'goal',style:'bottom:'+(HOURS_DAY/scale*100)+'%'},h('span',{text:HOURS_DAY+' h goal'})));
  rows.forEach(function(x){var d=addDays(START,x[0]),col=h('div',{class:'col'+(x[1]?'':' zero')+(x[0]===ci?' today':''),tabindex:'0',role:'img','aria-label':fmt(d)+': '+x[1]+' hours, '+x[2]+' problems'},h('i',{style:'height:'+(x[1]?Math.max(4,x[1]/scale*100):0)+'%'}));
    tipOn(col,[fmt(d),x[1]+' h · '+x[2]+(x[2]===1?' problem':' problems')]);cols.appendChild(col);});
  var chart=h('div',{class:'chart'},cols,h('div',{class:'ax'},h('span',{text:fmtShort(addDays(START,from))}),h('span',{text:'Hours per day'}),h('span',{text:fmtShort(addDays(START,ci))})));
  withIndex(idx<0?h('section',{class:'card b-3'},h('div',{class:'card-h'},h('h2',{text:'Hours per day'})),emptyState('timer','Your first two weeks will show here','Log hours on any day and this chart fills in, with the '+HOURS_DAY+'-hour goal marked.'))
    :h('section',{class:'card b-3'},h('div',{class:'card-h'},h('h2',{text:'Last '+rows.length+(rows.length===1?' day':' days')}),h('span',{class:'aside'},cnt('sumH',sumH,1),' h · ',cnt('sumP',sumP),sumP===1?' problem':' problems')),chart),3);
  out.push(bento);

  var bl=badges(),earned=bl.filter(function(b){return b[4]||state.log.badges[b[0]];}).length;
  var bg=h('div',{class:'badges'});
  bl.forEach(function(b){var got=b[4]||state.log.badges[b[0]],pr=b[5],when=state.log.badges[b[0]];
    bg.appendChild(h('div',{class:'badge '+(got?'earned':'locked')},h('span',{class:'ic-e','aria-hidden':'true',text:b[1]}),
      h('span',{style:'min-width:0;flex:1'},h('b',{text:b[2]}),got?'Earned'+(when?' '+fmtShort(new Date(when+'T00:00:00')):''):b[3],
        !got&&pr?h('span',{class:'mini',style:'--col:var(--warn-fill)'},h('i',{style:'width:'+Math.min(100,pr[0]/pr[1]*100)+'%'})):null)));});
  out.push(h('div',{class:'sec'},h('h2',{text:'Badges'}),h('span',{class:'aside',text:earned+' of '+bl.length+' earned'})));
  out.push(bg);
  return out;
}

/* ---------- review: spaced repetition, drills, timed solving, weak spots ---------- */
var INTERVALS=[2,5,12,30];
function revOf(id){return state.checks.revise[id]||null;}
function dueText(due){var t=dkey(now());if(due<t)return 'overdue';if(due===t)return 'today';if(due===dkey(addDays(now(),1)))return 'tomorrow';return fmtShort(new Date(due+'T00:00:00'));}
function setRevise(id,on,it){
  if(on)state.checks.revise[id]={due:dkey(addDays(now(),INTERVALS[0])),n:0};else delete state.checks.revise[id];
  jr('revise',(on?'Marked to revise: ':'Unmarked: ')+(it?it.t:id));save('checks');render();
  if(on)toast('Back for review '+dueText(state.checks.revise[id].due),'bookmark');
}
function reviewed(id,ok,it){
  var r=revOf(id)||{due:dkey(now()),n:0},name=it?it.t:id;
  if(ok){
    r.n++;state.log.reviews.ok++;
    if(r.n>=INTERVALS.length){delete state.checks.revise[id];toast('Graduated: '+name,'trophy');confetti(window.innerWidth/2,window.innerHeight/3,30);}
    else{r.due=dkey(addDays(now(),INTERVALS[r.n]));state.checks.revise[id]=r;toast('Back on '+fmtShort(addDays(now(),INTERVALS[r.n])),'rotate');}
  }else{
    r.n=0;r.due=dkey(addDays(now(),1));state.checks.revise[id]=r;state.checks.shaky[id]=(state.checks.shaky[id]||0)+1;state.log.reviews.shaky++;
    toast('Tomorrow again: '+name,'bookmark');
  }
  jr('review',(ok?'Got it: ':'Still shaky: ')+name);save('checks');save('log');render();
}
function reviseList(){var out=[],id;for(id in state.checks.revise){var f=find(id);if(f)out.push({it:f.it,t:f.t,g:f.g,due:state.checks.revise[id].due,n:state.checks.revise[id].n});}out.sort(function(a,b){return a.due<b.due?-1:a.due>b.due?1:0;});return out;}
function dueItems(){var t=dkey(now());return reviseList().filter(function(x){return x.due<=t;});}
function reviewRow(x,withDue){
  var it=x.it,t=x.t;
  return h('div',{class:'rrow','data-id':it.id},
    h('i',{class:'dot',style:'--col:'+tcol(t.id)}),
    h('button',{type:'button',class:'rtitle',title:'Open in '+t.name,onclick:function(){jumpTo(t,x.g,it);}},it.full||it.t),
    withDue?h('span',{class:'pill'+(x.due<dkey(now())?' late':''),text:x.due<dkey(now())?'Overdue':'Due '+dueText(x.due)}):null,
    h('span',{class:'pill',text:x.n?x.n+(x.n===1?' pass':' passes'):'First review'}),
    h('span',{class:'racts'},
      h('button',{type:'button',class:'btn sm',onclick:function(){reviewed(it.id,true,it);}},icon('check'),'Got it'),
      h('button',{type:'button',class:'btn ghost sm',onclick:function(){reviewed(it.id,false,it);}},icon('bookmark'),'Still shaky')));
}
/* Drills: ten random questions from what you have covered, weighted towards anything shaky or marked to revise.
   Done problems come as approach questions, capped at three a drill unless the drill is DSA only. */
var DRILL_N=10,DRILL_SECS=180,drillTick=null;
function drillPool(scope){
  var cw=curWeek(),pool=[];
  function add(it,t,q,link){pool.push({it:it,t:t,q:q,link:link||'',w:1+(state.checks.shaky[it.id]||0)*2+(revOf(it.id)?1:0)});}
  TRACKS.forEach(function(t){if(scope&&scope.track&&scope.track!==t.id)return;t.groups.forEach(function(g){g.items.forEach(function(it){
    if(scope&&scope.ids&&!scope.ids[it.id])return;
    var done=!!state.checks.done[it.id];
    if(it.p){if(done)add(it,t,'Explain your approach to “'+it.t+'” and give its time and space complexity.');return;}
    if(!done&&!(it.w&&it.w<=cw))return;
    var bank=QBANK[it.id];if(!bank||!bank.length)return;
    bank.forEach(function(x){add(it,t,Array.isArray(x)?x[0]:x,Array.isArray(x)?x[1]:'');});
  });});});
  return pool;
}
function weightedPick(pool,n){
  var out=[],list=pool.slice();
  while(out.length<n&&list.length){
    var sum=0,i=0;list.forEach(function(e){sum+=e.w;});
    var r=Math.random()*sum;
    for(;i<list.length-1;i++){r-=list[i].w;if(r<=0)break;}
    out.push(list[i]);list.splice(i,1);
  }
  return out;
}
function startDrill(scope){
  var pool=drillPool(scope),dsa=pool.filter(function(e){return e.it.p;}),rest=pool.filter(function(e){return !e.it.p;}),list;
  if(!pool.length){toast('Nothing to drill yet. Tick a few items first, or wait for week one.','info');return;}
  function notIn(l){return function(e){return l.indexOf(e)<0;};}
  if(scope&&scope.track==='dsa')list=weightedPick(dsa,DRILL_N);
  else{
    list=weightedPick(dsa,Math.min(3,dsa.length));
    list=list.concat(weightedPick(rest,DRILL_N-list.length));
    if(list.length<DRILL_N)list=list.concat(weightedPick(dsa.filter(notIn(list)),DRILL_N-list.length));
  }
  for(var i=list.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),tmp=list[i];list[i]=list[j];list[j]=tmp;}
  if(ui.overlay)closeOverlay();
  ui.drill={list:list,i:0,ok:0,shaky:0,skipped:0,scope:scope,label:scope&&scope.label||'Everything you have covered',shakyItems:[],qStart:Date.now(),finished:false};
  ui.overlay='drill';drawDrill();
  if(drillTick)clearInterval(drillTick);
  drillTick=setInterval(function(){var el=document.getElementById('drillClock');if(el&&ui.drill){var left=DRILL_SECS*1000-(Date.now()-ui.drill.qStart);el.textContent=left>0?clockText(left):'Time';el.classList.toggle('over',left<=0);}},500);
}
function drawDrill(){
  var d=ui.drill,n=d.list.length;overlay.textContent='';
  var close=h('button',{type:'button',class:'ibtn close','aria-label':'Close',onclick:closeOverlay},icon('x'));
  if(d.i>=n){
    var answered=d.ok+d.shaky,dlg0=h('div',{class:'dialog sheet drill',role:'dialog','aria-label':'Drill finished'},close,
      h('div',{class:'dres'},ring('drill_res',d.ok,answered||1,{label:'Nailed',col:'var(--good)',main:String(d.ok),small:'of '+answered}),h('h2',{text:answered?d.ok+' of '+answered+' nailed':'Drill ended'})),
      h('p',{class:'hint',style:'text-align:left;margin:0 0 .75rem',text:d.label+'. '+(d.shaky?d.shaky+(d.shaky===1?' question was':' questions were')+' shaky, so '+(d.shakyItems.length===1?'that item is':'those items are')+' back for review tomorrow.':answered?'Nothing shaky. Well drilled.':'Nothing answered this time.')+(d.skipped?' '+d.skipped+' skipped.':'')}),
      d.shakyItems.length?h('div',{class:'dlist'},d.shakyItems.map(function(it){var f=find(it.id);return h('div',{class:'drow'},h('i',{class:'dot',style:'--col:'+tcol(f?f.t.id:'')}),h('span',{text:it.full||it.t}),h('span',{class:'pill late',text:'Tomorrow'}));})):null,
      h('div',{class:'row',style:'border:0;padding:1rem 0 0;justify-content:flex-start'},
        h('button',{type:'button',class:'btn',onclick:function(){startDrill(d.scope);}},icon('zap'),'Drill again'),
        h('button',{type:'button',class:'btn ghost',text:'Done',onclick:closeOverlay})));
    overlay.appendChild(dlg0);overlay.classList.add('on');return;
  }
  var e=d.list[d.i];
  var dlg=h('div',{class:'dialog sheet drill'+(d.last?' ans-'+d.last:''),role:'dialog','aria-label':'Drill, question '+(d.i+1)+' of '+n},close,
    h('div',{class:'dhead'},h('span',{class:'eyebrow2',text:'Question '+(d.i+1)+' of '+n}),d.ok+d.shaky?h('span',{class:'dtally','aria-label':d.ok+' nailed, '+d.shaky+' shaky'},h('b',{text:d.ok+' nailed'}),h('i',{text:d.shaky+' shaky'})):null,h('span',{class:'dclock',id:'drillClock',text:clockText(DRILL_SECS*1000)})),
    h('div',{class:'mini',style:'max-width:none;margin:.4rem 0 1rem'},h('i',{style:'width:'+(d.i/n*100)+'%'})),
    h('div',{class:'meta',style:'margin:0 0 .6rem'},h('span',{class:'pill tr',style:'--col:'+tcol(e.t.id)},h('i',{class:'dot',style:'--col:'+tcol(e.t.id)+';width:.5rem;height:.5rem'}),e.t.name),h('span',{class:'pill',text:e.it.full||e.it.t})),
    h('p',{class:'dq',text:e.q}),
    h('p',{class:'hint',style:'text-align:left;margin:.5rem 0 0'},'Answer aloud in about three minutes, then rate yourself honestly. ',e.link?h('a',{class:'ilink',href:e.link,target:'_blank',rel:'noopener noreferrer'},'Check the answer',icon('ext')):null),
    h('div',{class:'row',style:'border:0;padding:1rem 0 0;justify-content:flex-start'},
      h('button',{type:'button',class:'btn',onclick:function(){drillAnswer('ok');}},icon('check'),'Nailed it'),
      h('button',{type:'button',class:'btn ghost',onclick:function(){drillAnswer('shaky');}},icon('bookmark'),'Shaky'),
      h('button',{type:'button',class:'link',text:'Skip',onclick:function(){drillAnswer('skip');}})),
    h('div',{class:'pal-foot',style:'margin:1rem -1.25rem -1.25rem'},h('span',null,h('span',{class:'kbd',text:'1'}),' nailed it'),h('span',null,h('span',{class:'kbd',text:'2'}),' shaky'),h('span',null,h('span',{class:'kbd',text:'3'}),' skip'),h('span',null,h('span',{class:'kbd',text:'Esc'}),' end')));
  overlay.appendChild(dlg);overlay.classList.add('on');
}
function drillAnswer(v){
  var d=ui.drill;if(!d||d.i>=d.list.length)return;
  var e=d.list[d.i];
  if(v==='ok')d.ok++;
  else if(v==='skip')d.skipped++;
  else{
    d.shaky++;if(d.shakyItems.indexOf(e.it)<0)d.shakyItems.push(e.it);
    var r=revOf(e.it.id)||{n:0};r.n=0;r.due=dkey(addDays(now(),1));state.checks.revise[e.it.id]=r;state.checks.shaky[e.it.id]=(state.checks.shaky[e.it.id]||0)+1;
  }
  d.last=v==='skip'?'':v;d.i++;d.qStart=Date.now();
  if(d.i>=d.list.length)finishDrill();
  drawDrill();
}
function finishDrill(){
  var d=ui.drill;if(!d||d.finished)return;d.finished=true;
  var answered=d.ok+d.shaky;
  if(answered){state.log.drills.sessions++;state.log.drills.asked+=answered;state.log.drills.ok+=d.ok;jr('drill','Drill: '+d.ok+' of '+answered+' nailed'+(d.label!=='Everything you have covered'?', '+d.label:''));save('log');}
  if(d.shaky)save('checks');
  clearInterval(drillTick);drillTick=null;render();
}
/* Weak spots: every shaky drill answer, slow timed solve and fresh revise mark counts against its section. */
function weakSpots(){
  var groups={},order=[];
  TRACKS.forEach(function(t){t.groups.forEach(function(g){g.items.forEach(function(it){
    var sh=state.checks.shaky[it.id]||0,tm=state.checks.time[it.id]||0,tg=target(it),slow=!!(tm&&tg&&tm>tg),rv=revOf(it.id),sc=sh*3+(slow?2:0)+(rv&&rv.n===0?1:0);
    if(!sc)return;
    var key=it.p?'dsa|'+it.sec:t.id+'|'+g.name,name=it.p?(SEC_BY_ID[it.sec]?SEC_BY_ID[it.sec].t:it.secName||g.name):g.name;
    if(!groups[key]){groups[key]={key:key,t:t,g:g,name:name,score:0,shaky:0,slow:0,rev:0,ids:{}};order.push(groups[key]);}
    var o=groups[key];o.score+=sc;o.ids[it.id]=1;if(sh)o.shaky++;if(slow)o.slow++;if(rv)o.rev++;
  });});});
  order.sort(function(a,b){return b.score-a.score;});
  return order;
}
function viewReview(){
  var out=[],due=dueItems(),all=reviseList(),later=all.filter(function(x){return x.due>dkey(now());}),dr=state.log.drills,timed=[],k;
  for(k in state.checks.time){var f=find(k);if(f)timed.push({it:f.it,t:f.t,g:f.g,mins:state.checks.time[k],tg:target(f.it)});}
  out.push(h('div',{class:'page-head'},
    h('div',null,h('h1',{style:'display:flex;align-items:center;gap:.6rem'},h('span',{class:'tic'},icon('rotate')),'Review'),
      introP('review','What you mark with Revise comes back on a schedule: two days, then five, twelve and thirty, and graduates after four passes. Drills pull random questions from everything you have covered. Time your problem solving and your weak spots show up here.')),
    h('div',{class:'tools'},h('button',{type:'button',class:'btn sm',onclick:function(){startDrill(ui.drillScope==='all'?null:{track:ui.drillScope,label:TRACKS.filter(function(t){return t.id===ui.drillScope;})[0].name});}},icon('zap'),'Drill 10 questions'))));
  out.push(h('div',{class:'card'},h('div',{class:'kpis'},
    kpi('rv_due',due.length,'Due for review',due.length?'warn':null),kpi('rv_queue',all.length,'In the queue'),
    kpi('rv_asked',dr.asked,'Questions drilled',dr.asked?'good':null),kpi('rv_ok',dr.asked?Math.round(dr.ok/dr.asked*100)+'%':'–','Nailed in drills'),kpi('rv_timed',timed.length,'Timed solves')),
    h('div',{class:'toolbar',style:'margin-bottom:0'},h('span',{class:'scorelab',text:'Drill from'}),seg([['all','Everything']].concat(TRACKS.map(function(t){return [t.id,SHORT[t.id]||t.name];})),ui.drillScope,function(v){ui.drillScope=v;render();},'Drill scope'))));

  out.push(h('div',{class:'sec'},h('h2',{text:'Due for review'}),h('span',{class:'aside',text:due.length?'Got it moves it further out, Still shaky brings it back tomorrow':'Items come here when their date arrives'})));
  var dueCard=h('div',{class:'card'});
  if(due.length)due.forEach(function(x){dueCard.appendChild(reviewRow(x,true));});
  else dueCard.appendChild(emptyState('rotate','Nothing due today',all.length?'The next one is due '+dueText(later[0].due)+'. Drill a few questions in the meantime.':'Tap Revise on any item or problem you want to come back to, and it lands here when its date arrives.'));
  out.push(dueCard);

  if(later.length){
    out.push(h('div',{class:'sec'},h('h2',{text:'Coming up'}),h('span',{class:'aside',text:later.length+(later.length===1?' item':' items')+' scheduled'})));
    var up=h('div',{class:'card'});
    later.slice(0,12).forEach(function(x){up.appendChild(h('div',{class:'rrow'},h('i',{class:'dot',style:'--col:'+tcol(x.t.id)}),h('button',{type:'button',class:'rtitle',onclick:function(){jumpTo(x.t,x.g,x.it);}},x.it.full||x.it.t),h('span',{class:'pill',text:'Due '+dueText(x.due)}),h('span',{class:'pill',text:x.n?x.n+(x.n===1?' pass':' passes'):'First review'}),
      h('span',{class:'racts'},h('button',{type:'button',class:'iact',onclick:function(){reviewed(x.it.id,true,x.it);}},icon('check'),'Review now'))));});
    if(later.length>12)up.appendChild(h('p',{class:'hint',style:'text-align:left;margin:.75rem 0 0',text:'and '+(later.length-12)+' more.'}));
    out.push(up);
  }

  var weak=weakSpots(),per={},w,wk=[];
  for(w=1;w<=WEEKS;w++){var rec=state.tests.weeks['w'+w];if(rec&&rec.scores)for(k in rec.scores){per[k]=per[k]||[0,0];per[k][0]+=rec.scores[k];per[k][1]++;}}
  for(k in per){var av=per[k][0]/per[k][1];if(PART_NAMES[k]&&av<3.5)wk.push([PART_NAMES[k],av]);}
  out.push(h('div',{class:'sec'},h('h2',{text:'Weak spots'}),h('span',{class:'aside',text:'Shaky drill answers, slow solves and fresh revise marks, by section'})));
  var wc=h('div',{class:'card'});
  if(!weak.length&&!wk.length)wc.appendChild(emptyState('target','Nothing stands out yet','Drill some questions, time a few problems and score your weekly tests. The sections that need work will show up here.'));
  weak.slice(0,6).forEach(function(o){
    var bits=[];if(o.shaky)bits.push(o.shaky+' shaky in drills');if(o.slow)bits.push(o.slow+(o.slow===1?' slow solve':' slow solves'));if(o.rev)bits.push(o.rev+' to revise');
    wc.appendChild(h('div',{class:'rrow'},h('i',{class:'dot',style:'--col:'+tcol(o.t.id)}),h('span',{class:'rtitle',style:'cursor:default'},h('b',{text:o.name}),h('small',{text:o.t.name+' · '+bits.join(' · ')})),
      h('span',{class:'racts'},h('button',{type:'button',class:'btn sm',onclick:function(){startDrill({label:o.name,ids:o.ids});}},icon('zap'),'Drill these'),
        h('button',{type:'button',class:'btn ghost sm',onclick:function(){ui.filter[o.t.id]='all';ui.q[o.t.id]='';ui.open[o.t.id+'|'+o.g.name]=true;location.hash=o.t.id;}},'Open'))));
  });
  wk.forEach(function(x){wc.appendChild(h('div',{class:'rrow'},h('i',{class:'dot',style:'--col:'+tcol('weekly-test')}),h('span',{class:'rtitle',style:'cursor:default'},h('b',{text:x[0]}),h('small',{text:'Weekly tests average '+x[1].toFixed(1)+' of 5'})),h('span',{class:'racts'},h('a',{class:'btn ghost sm',href:'#weekly-test',text:'Open tests'}))));});
  out.push(wc);

  out.push(h('div',{class:'sec'},h('h2',{text:'Timed solving'}),h('span',{class:'aside',text:'Targets: easy 20, medium 35, hard 50 minutes'})));
  var tc=h('div',{class:'card'});
  if(!timed.length)tc.appendChild(emptyState('stopwatch','No timed solves yet','Tap Time it on a problem before you start and tick it when it is solved. The minutes are kept with the problem, and slow ones count as weak spots.'));
  else{
    var byD={E:[0,0],M:[0,0],H:[0,0]};timed.forEach(function(x){var d=byD[x.it.diff];if(d){d[0]+=x.mins;d[1]++;}});
    tc.appendChild(h('div',{class:'kpis'},[['E','Easy',20],['M','Medium',35],['H','Hard',50]].map(function(x){var d=byD[x[0]],av=d[1]?Math.round(d[0]/d[1]):0;return kpi('tm_'+x[0],d[1]?av+' min':'–',x[1]+(d[1]?', average of '+d[1]:', no solves yet'),d[1]?(av<=x[2]?'good':'warn'):null);})));
    timed.sort(function(a,b){return (b.mins-(b.tg||0))-(a.mins-(a.tg||0));});
    var slow=timed.filter(function(x){return x.tg&&x.mins>x.tg;});
    tc.appendChild(h('div',{class:'grpname',style:'margin-top:1rem',text:slow.length?'Over the target':'Slowest solves'}));
    (slow.length?slow:timed).slice(0,8).forEach(function(x){tc.appendChild(h('div',{class:'rrow'},h('i',{class:'dot',style:'--col:'+tcol('dsa')}),h('button',{type:'button',class:'rtitle',onclick:function(){jumpTo(x.t,x.g,x.it);}},x.it.t),h('span',{class:'pill d'+x.it.diff,text:x.it.diff==='E'?'Easy':x.it.diff==='M'?'Medium':'Hard'}),h('span',{class:'pill '+(x.tg&&x.mins>x.tg?'late':'good')},icon('stopwatch'),x.mins+' min'),
      h('span',{class:'racts'},revOf(x.it.id)?h('span',{class:'pill',text:'Review '+dueText(revOf(x.it.id).due)}):h('button',{type:'button',class:'iact',onclick:function(){setRevise(x.it.id,true,x.it);}},icon('bookmark'),'Revise'))));});
  }
  out.push(tc);
  return out;
}

function viewTrack(t){
  var out=[],cw=curWeek(),ci=curIdx(),tp=pd(ci),c=counts(t),f=ui.filter[t.id]||'all',q=(ui.q[t.id]||'').trim().toLowerCase(),items=allItems(t);
  var dueWeek=0,over=0,rev=0;
  items.forEach(function(it){if(state.checks.done[it.id])return;if(it.w===cw)dueWeek++;if(it.w&&isLate(it,ci)&&dayIndex(now())>=0)over++;if(state.checks.revise[it.id])rev++;});
  out.push(trackNav(t.id));
  out.push(h('div',{class:'page-head'},
    h('div',null,h('h1',{style:'display:flex;align-items:center;gap:.6rem'},h('span',{class:'tic',style:'--col:'+tcol(t.id)},icon(META[t.id].icon)),t.name),introP(t.id,t.intro))));
  var layout=h('div',{class:'tlayout'}),tmain=h('div',{class:'tmain'}),rail=h('aside',{class:'trail','aria-label':t.name+' overview'});
  out.push(layout);layout.appendChild(tmain);layout.appendChild(rail);
  var mainOut=out;out=[];
  var ov=h('div',{class:'card ov'},
    ring('trk_'+t.id,c.done,c.total,{label:'Done',col:tcol(t.id),main:Math.round(c.total?c.done/c.total*100:0)+'%',small:c.done+' of '+c.total}),
    h('div',{class:'kpis'},kpi(t.id+'_due',dueWeek,'Due this week'),kpi(t.id+'_over',over,'Overdue',over?'warn':null),kpi(t.id+'_rev',rev,'Marked to revise'),t.id==='dsa'?kpi('dsa_solved',solved(),'Problems solved','good'):kpi(t.id+'_open',c.total-c.done,'Still open')));
  if(t.id==='dsa'){
    var sv=problemsDone(),total=PROB_TOTAL,exp=paceAt(ci)[1];
    ov.appendChild(h('div',{class:'prog'},h('a',{href:'#dsa',onclick:function(e){e.preventDefault();}},h('span',{class:'nm'},h('i',{class:'dot',style:'--col:'+tcol('dsa')}),'Sheet problems ticked'),h('span',{class:'ct',text:sv+' of '+total+', pace '+exp}),
      h('div',{class:'bar',style:'--col:'+tcol('dsa')},h('i',{style:'width:'+Math.min(100,sv/total*100)+'%'}),h('b',{style:'left:'+Math.min(100,exp/total*100)+'%'})))));
    var diffs=h('div',{class:'diffs'});
    [['E','easy','var(--good)'],['M','medium','var(--warn-fill)'],['H','hard','var(--bad)']].forEach(function(x){var tot=0,dn=0;PROBLEMS.forEach(function(p){if(p.diff===x[0]){tot++;if(state.checks.done[p.id])dn++;}});
      diffs.appendChild(h('div',null,h('span',null,h('b',{text:dn+' of '+tot}),' '+x[1]),h('span',{class:'mini',style:'--col:'+x[2]},h('i',{style:'width:'+(tot?dn/tot*100:0)+'%'}))));});
    ov.appendChild(diffs);
  }
  rail.appendChild(ov);
  if(TRACK_LINKS[t.id])rail.appendChild(h('div',{class:'card res'},h('div',{class:'card-h'},h('h2',{text:'Resources'})),h('div',{class:'split'},TRACK_LINKS[t.id].map(function(l){return h('a',{href:l[1],target:'_blank',rel:'noopener noreferrer'},icon('ext'),h('span',{class:'nm',text:l[0]}));}))));
  var sid='search_'+t.id;
  var tb=h('div',{class:'toolbar'},
    h('div',{class:'search'},icon('search'),h('input',{class:'input',id:sid,type:'text',placeholder:'Search '+t.name,'aria-label':'Search items in '+t.name,value:ui.q[t.id]||'',autocomplete:'off',oninput:function(e){ui.q[t.id]=e.target.value;ui.refocus=sid;render();}})),
    seg([['all','All'],['today','Today'],['week','This week'],['todo','Not done'],['revise','To revise']],f,function(v){ui.filter[t.id]=v;render();},'Filter items'),
    h('div',{class:'spacer'}),
    h('button',{type:'button',class:'btn ghost sm',onclick:function(){var anyOpen=false;t.groups.forEach(function(g){if(ui.open[t.id+'|'+g.name]!==false&&(ui.open[t.id+'|'+g.name]||g.items.some(function(it){return it.w===cw;})))anyOpen=true;});
      t.groups.concat([{name:'Your additions'}]).forEach(function(g){ui.open[t.id+'|'+g.name]=!anyOpen;});render();}},icon('chevron'),'Expand or collapse all'));
  out.push(tb);
  function keep(it){
    if(f==='today')return !isRest(ci)&&onDay(it,ci);
    if(f==='week')return it.w===cw;
    if(f==='todo')return !state.checks.done[it.id];
    if(f==='revise')return !!state.checks.revise[it.id];
    return true;}
  var groups=t.groups.slice(),mine=state.custom.items.filter(function(x){return x.track===t.id;}).map(function(x){return {id:x.id,t:x.title,w:0,custom:true};});
  if(mine.length)groups.push({name:'Your additions',items:mine});
  var shown=0;
  groups.forEach(function(g){
    var list=g.items.filter(keep).filter(function(it){return !q||(it.t+' '+(it.full||'')+' '+g.name).toLowerCase().indexOf(q)>=0;});
    if(!list.length)return;shown++;
    var d=0;g.items.forEach(function(it){if(state.checks.done[it.id])d++;});
    var gk=t.id+'|'+g.name,open=q?true:(gk in ui.open?ui.open[gk]:(f!=='all'||g.items.some(function(it){return it.w===cw;})||g.name==='Your additions'));
    var kids=[],lastSec=null;
    list.forEach(function(it){
      if(it.p&&it.sec!==lastSec){lastSec=it.sec;var sc=SEC_BY_ID[it.sec],sd=0;g.items.forEach(function(x){if(x.sec===it.sec&&state.checks.done[x.id])sd++;});
        kids.push(h('div',{class:'sech'},h('span',{text:sc?sc.t:it.secName}),h('span',{class:'wk',text:'week '+it.w}),h('span',{class:'mini',style:'--col:'+tcol(t.id)},h('i',{style:'width:'+(sc&&sc.n?sd/sc.n*100:0)+'%'})),h('span',{class:'gct',text:sd+' of '+(sc?sc.n:g.items.length)})));}
      kids.push(itemRow(it,t,cw,false));});
    out.push(groupDetails(gk,g.name,d,g.items.length,kids,{open:open,col:tcol(t.id)}));
  });
  if(!shown)out.push(h('div',{class:'card'},emptyState(q?'search':f==='revise'?'bookmark':'check',
    q?'No matches':f==='revise'?'Nothing marked to revise':f==='today'?'Nothing planned today':f==='week'?'Nothing planned this week':f==='todo'?'Everything is ticked':'No items yet',
    q?'Try a shorter search, or clear the filter.':f==='revise'?'Use Revise on any item you want to come back to.':f==='today'?'Nothing in this track is planned for today.':f==='week'?'Nothing in this track is planned for this week.':f==='todo'?'Every item in this track is done.':'Add your own item below.')));
  var inp=h('input',{class:'input',type:'text',placeholder:'Add your own item to '+t.name,'aria-label':'New item for '+t.name,maxlength:'140'});
  function add(){var v=inp.value.trim();if(!v)return inp.focus();state.custom.items.push({id:'x'+Date.now().toString(36),track:t.id,title:v});jr('custom','Added: '+v);save('custom');toast('Added to '+t.name,'plus');render();}
  inp.addEventListener('keydown',function(e){if(e.key==='Enter')add();});
  out.push(h('div',{class:'card',style:'margin-top:1rem'},h('div',{class:'addrow'},inp,h('button',{type:'button',class:'btn',onclick:add},icon('plus'),'Add item'))));
  out.forEach(function(n){tmain.appendChild(n);});
  return mainOut;
}

var STAGE_COL={'Applied':'var(--primary)','Recruiter call':'var(--c-sd)','Online test':'var(--c-beh)','Interviewing':'var(--c-lld)','Offer':'var(--good)','Rejected':'var(--bad)','No reply':'var(--faint)'};
function viewApps(){
  var out=[],cw=curWeek(),list=state.apps.list,wk=appsThisWeek(cw),mode=ui.appView||(window.innerWidth>=768?'board':'list');
  function cntf(fn){return list.filter(fn).length;}
  out.push(h('div',{class:'page-head'},
    h('div',null,h('h1',{style:'display:flex;align-items:center;gap:.6rem'},h('span',{class:'tic',style:'--col:'+tcol('applications')},icon('briefcase')),'Applications'),introP('apps','Aim for '+APP_WEEKLY+' targeted applications a week, referrals first. Drag a card between columns, or change its status, as each one moves.')),
    h('div',{class:'tools'},seg([['board','Board'],['list','List']],mode,function(v){ui.appView=v;render();},'View'))));
  out.push(h('div',{class:'card'},h('div',{class:'kpis'},
    kpi('a_total',list.length,'Sent in total'),kpi('a_week',wk+' of '+APP_WEEKLY,'Sent this week',wk>=APP_WEEKLY?'good':null),
    kpi('a_open',cntf(function(a){return !CLOSED[a.status];}),'Still open'),kpi('a_int',cntf(function(a){return a.status==='Interviewing';}),'Interviewing','good'),kpi('a_off',cntf(function(a){return a.status==='Offer';}),'Offers','good'))));
  function sel(opts,val){var s=h('select',{class:'sel'});opts.forEach(function(o){s.appendChild(h('option',{value:o,text:o,selected:o===val}));});return s;}
  var fc=h('input',{type:'text',maxlength:'80',autocomplete:'organization'}),fr=h('input',{type:'text',maxlength:'80',placeholder:'AI engineer'}),
      fk=sel(['AI engineer','SDE','Backend','Other'],'AI engineer'),fs=sel(['Referral','Recruiter','Direct','Other'],'Referral'),fd=h('input',{type:'date',value:dkey(now())});
  function addApp(){
    var company=fc.value.trim();
    if(!company){ui.appErr='Add a company name to save this application.';render();return;}
    ui.appErr='';
    state.apps.list.push({id:'a'+Date.now().toString(36),company:company,role:fr.value.trim(),kind:fk.value,source:fs.value,date:fd.value||dkey(now()),status:'Applied',note:''});
    toast('Application added: '+company,'briefcase');confetti(window.innerWidth/2,window.innerHeight/3,24);jr('app','Application: '+company);
    save('apps');render();
  }
  fc.addEventListener('keydown',function(e){if(e.key==='Enter')addApp();});
  out.push(h('div',{class:'sec'},h('h2',{text:'Add an application'})));
  out.push(h('div',{class:'card'},h('div',{class:'addrow'},
    h('label',{class:'field'},'Company',fc),h('label',{class:'field'},'Role',fr),h('label',{class:'field'},'Type',fk),
    h('label',{class:'field'},'Source',fs),h('label',{class:'field'},'Date sent',fd),
    h('button',{type:'button',class:'btn',onclick:addApp},icon('plus'),'Add application')),
    ui.appErr?h('p',{class:'err',role:'alert',text:ui.appErr}):null));
  out.push(h('div',{class:'sec'},h('h2',{text:'Pipeline'}),h('span',{class:'aside',text:mode==='board'?'Drag cards between columns':'Newest first'})));
  if(!list.length){out.push(h('div',{class:'card'},emptyState('inbox','No applications yet','Add the first one above, and start with people who can refer you.')));return out;}
  function statusSel(a){var st=sel(STATUSES,a.status);st.setAttribute('aria-label','Status for '+a.company);st.addEventListener('change',function(){a.status=st.value;jr('app',a.company+': '+a.status);save('apps');render();});return st;}
  function removeBtn(a){return h('button',{type:'button',class:'iact danger',onclick:function(){
    if(ui.confirm!==a.id){ui.confirm=a.id;render();setTimeout(function(){if(ui.confirm===a.id){ui.confirm=null;render();}},4000);return;}
    ui.confirm=null;state.apps.list=state.apps.list.filter(function(x){return x.id!==a.id;});save('apps');render();}},icon('trash'),ui.confirm===a.id?'Tap again to remove':'Remove');}
  function subline(a){var d=new Date(a.date+'T00:00:00');return [a.role||a.kind,a.source,isNaN(d)?'':'sent '+fmtShort(d)].filter(Boolean).join(' · ');}
  function noteIn(a){return h('input',{class:'note',type:'text','aria-label':'Next step for '+a.company,placeholder:'Next step, contact or interview date',value:a.note||'',onchange:function(e){a.note=e.target.value.trim();save('apps');}});}
  var sorted=list.slice().sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:0;});
  if(mode==='board'){
    var board=h('div',{class:'board'});
    STATUSES.forEach(function(s){
      var col=h('section',{class:'col-k','aria-label':s},h('h3',null,h('i',{class:'dot',style:'--col:'+(STAGE_COL[s]||'var(--faint)')}),s,h('span',{class:'ct',text:String(list.filter(function(a){return a.status===s;}).length)})));
      col.addEventListener('dragover',function(e){e.preventDefault();e.dataTransfer.dropEffect='move';col.classList.add('over');});
      col.addEventListener('dragleave',function(e){if(!col.contains(e.relatedTarget))col.classList.remove('over');});
      col.addEventListener('drop',function(e){e.preventDefault();col.classList.remove('over');var id=e.dataTransfer.getData('text/plain'),a=list.filter(function(x){return x.id===id;})[0];
        if(a&&a.status!==s){a.status=s;jr('app',a.company+': '+s);save('apps');ui.hl=a.id;render();toast(a.company+' moved to '+s,'briefcase');if(s==='Offer')confetti(window.innerWidth/2,window.innerHeight/3,70);}});
      sorted.filter(function(a){return a.status===s;}).forEach(function(a){
        var note=noteIn(a),card=h('article',{class:'kcard',draggable:'true','data-id':a.id},
          h('strong',null,icon('grip','grip'),h('span',{text:a.company})),h('div',{class:'sub',text:subline(a)}),note,h('div',{class:'foot'},statusSel(a),removeBtn(a)));
        note.addEventListener('pointerdown',function(){card.draggable=false;});note.addEventListener('blur',function(){card.draggable=true;});
        card.addEventListener('pointerup',function(){if(document.activeElement!==note)card.draggable=true;});
        card.addEventListener('dragstart',function(e){e.dataTransfer.setData('text/plain',a.id);e.dataTransfer.effectAllowed='move';card.classList.add('drag');});
        card.addEventListener('dragend',function(){card.classList.remove('drag');});
        col.appendChild(card);});
      board.appendChild(col);
    });
    out.push(board);
  }else{
    sorted.forEach(function(a){out.push(h('div',{class:'appcard'},h('div',{class:'who'},h('strong',{text:a.company}),h('div',{text:subline(a)})),statusSel(a),noteIn(a),h('div',{class:'acts'},removeBtn(a))));});
  }
  return out;
}

/* ---------- weekly tests ---------- */
var LIVE_FROM=9,PART_NAMES={live:'Live mocks',dsa:'DSA',debug:'AI debugging',sd:'System design',lld:'LLD and machine coding',ai:'AI rounds',cloud:'Cloud',beh:'Behavioural',ml:'ML and data stack',py:'Python full stack',js:'JavaScript and TypeScript',node:'Node and MERN',build:'Build exercise'};
/* A weekly test is a random paper drawn from the week just finished: how many questions each part takes and the minutes
   each one gets. The paper is fixed once the week is due (its ids are kept with the record) so it reads the same on every
   open and every device; New paper draws another one. A revision week draws from every week before it, weighted towards
   whatever is shaky, slow or marked to revise. */
var PART_TASK={
  live:'Book and sit one live mock this week, rotating between DSA, system design and AI rounds. Score how it went here and note the feedback you got.',
  dsa:'Thirty minutes a problem, no hints and no editorial until the clock runs out. Easy first, then medium, then hard.',
  debug:'Answer aloud in about four minutes: the defect classes you would look for, the input that exposes each, and the test that pins the fix.',
  sd:'Design it in full from a blank page, speaking aloud as you would to an interviewer: requirements, estimates, the high-level design, then the deep dives.',
  lld:'Write working code from scratch, without opening your earlier solution. Classes first, then the core flow, then the edge cases.',
  ai:'Answer aloud in about three minutes, then check yourself against your notes. For a coding question, write the code.',
  cloud:'Answer aloud in about three minutes, naming the service, the limit and the trade-off. For Docker or Kubernetes, say the command or the manifest field you would use.',
  beh:'Answer aloud in two minutes or less, in STAR form, and record yourself.',
  ml:'Answer aloud in about four minutes: the concept, the NumPy, pandas, scikit-learn, SQL or PySpark code you would write, and the trap people fall into.',
  py:'Answer aloud in about four minutes: the concept, the code you would write, and the trap people fall into.',
  js:'Answer aloud in about four minutes, with the code or the type you would write.',
  node:'Answer aloud in about four minutes: the API, the data model or the React code you would write, and why.',
  build:'Sixty minutes from an empty folder: working code, one test, and a two-minute walkthrough of the trade-offs.'};
var PART_LABEL={live:'Live mock interview',dsa:'DSA',debug:'AI debugging round',sd:'System design',lld:'LLD and machine coding',ai:'AI rounds',cloud:'Cloud and infrastructure',beh:'Behavioural',ml:'ML and data stack',py:'Python full stack',js:'JavaScript and TypeScript',node:'Node and MERN',build:'Build exercise'};
var PART_TRACK={debug:'dsa',sd:'system-design',lld:'lld',ai:'ai',cloud:'cloud',beh:'behavioural',ml:'ml',py:'py',js:'js',node:'node'};
var TEST_SKIP={'Mock interviews':1,'Practice':1,'Revision':1,'Company question bank':1,'Build exercises':1,'Interview practice':1,'Capstone: Python full stack':1,'MERN capstone':1,'Code comprehension':1,'Live assignment, 90 minutes':1};
function testConfig(w){return TESTS[phaseOfWeek(w).id]||TESTS.prep;}
function rng(seed){var a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;var t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
function testRec(w){return state.tests.weeks['w'+w]||{scores:{},note:''};}
function testDue(){var idx=dayIndex(now()),tp=idx<0?-1:pd(curIdx()),due=0;for(var w=1;w<=WEEKS;w++)if(testDay(w)<=tp)due=w;return due;}
function qEntry(it,i){var bank=QBANK[it.id]&&QBANK[it.id].length?QBANK[it.id]:[it.full||it.t],x=bank[i];if(x==null)return null;return {id:it.id+'#'+i,text:Array.isArray(x)?x[0]:x,link:Array.isArray(x)&&x[1]?x[1]:'',it:it};}
function pEntry(x){return {id:x.id,text:x.t,diff:x.diff,solve:x.u||'',it:x};}
function generatePaper(w,seed){
  var rnd=rng((seed%1000003)*7919+w*104729+17),paper={},cfg=testConfig(w);
  function wt(it){return 1+(state.checks.shaky[it.id]||0)*2+(revOf(it.id)?2:0)+(state.checks.time[it.id]&&state.checks.time[it.id]>target(it)?2:0);}
  function take(pool,n,weight){var out=[],list=pool.slice();while(out.length<n&&list.length){var sum=0,i=0;list.forEach(function(e){sum+=weight(e);});var r=rnd()*sum;for(;i<list.length-1;i++){r-=weight(list[i]);if(r<=0)break;}out.push(list[i]);list.splice(i,1);}return out;}
  function qs(tid,ok){var out=[];TRACKS.forEach(function(t){if(t.id!==tid)return;t.groups.forEach(function(g){if(TEST_SKIP[g.name])return;g.items.forEach(function(it){if(it.p||!ok(it))return;var bank=QBANK[it.id]&&QBANK[it.id].length?QBANK[it.id]:[it.full||it.t];bank.forEach(function(x,i){out.push(qEntry(it,i));});});});});return out;}
  function pool(tid){var p=qs(tid,function(it){return it.w===w;});if(!p.length&&w>1)p=qs(tid,function(it){return it.w&&it.w<w&&phaseOfWeek(it.w)===phaseOfWeek(w);});return p;}
  function builds(){var out=[];TRACKS.forEach(function(t){if(t.phase!==phaseOfWeek(w).id)return;t.groups.forEach(function(g){if(g.name==='Build exercises')g.items.forEach(function(it){out.push(qEntry(it,0));});});});return out;}
  function dsa(n){
    var left=PROBLEMS.filter(function(x){return x.w===w;}),ds=[],order={E:0,M:1,H:2};
    if(!left.length&&w>1)left=PROBLEMS.filter(function(x){return x.w&&x.w<w;});
    ['E','M','H'].forEach(function(d){if(ds.length>=n)return;var c=left.filter(function(x){return x.diff===d;});if(c.length){var x=take(c,1,wt)[0];ds.push(x);left.splice(left.indexOf(x),1);}});
    ds=ds.concat(take(left,n-ds.length,wt));
    ds.sort(function(a,b){return (order[a.diff]||0)-(order[b.diff]||0);});
    return ds.map(pEntry);
  }
  cfg.forEach(function(x){var k=x[0],n=x[1];
    if(k==='dsa')paper[k]=dsa(n);
    else if(k==='build')paper[k]=take(builds(),n,function(e){return wt(e.it);});
    else paper[k]=take(pool(PART_TRACK[k]),n,function(e){return wt(e.it);});
  });
  return paper;
}
// A kept paper is a map of part to question ids; it is used only when every id still resolves to a question.
function resolvePaper(ids){
  var paper={},k,ok=true;
  for(k in ids){paper[k]=ids[k].map(function(id){if(k==='dsa'){var f=BY_ID[id];return f&&f.it.p?pEntry(f.it):null;}var at=id.lastIndexOf('#'),f2=BY_ID[id.slice(0,at)];return f2?qEntry(f2.it,Number(id.slice(at+1))):null;});if(paper[k].some(function(e){return !e;}))ok=false;}
  return ok?paper:null;
}
function testPaper(w){var rec=testRec(w);return (rec.paper&&resolvePaper(rec.paper))||generatePaper(w,rec.seed||0);}
function freezePaper(w){
  var rec=testRec(w);if(rec.paper&&resolvePaper(rec.paper))return;
  var p=generatePaper(w,rec.seed||0),ids={};Object.keys(p).forEach(function(k){ids[k]=p[k].map(function(e){return e.id;});});
  rec.paper=ids;state.tests.weeks['w'+w]=rec;save('tests');
}
function testParts(w){
  var paper=testPaper(w),parts=[],cfg=testConfig(w);
  function add(k,per){var list=paper[k]||[];if(list.length||k==='live')parts.push({k:k,name:PART_LABEL[k],per:per,mins:k==='live'?60:list.length*per,task:PART_TASK[k],list:list});}
  if(w>=LIVE_FROM&&phaseOfWeek(w).id==='prep')add('live',60);
  cfg.forEach(function(x){add(x[0],x[2]);});
  return parts;
}
function testMins(parts){var m=0;parts.forEach(function(p){m+=p.mins;});return m;}
function hoursText(m){var hh=Math.floor(m/60),mm=m%60;return (hh?hh+' h':'')+(mm?(hh?' ':'')+mm+' min':'')||'0 min';}
function testsDone(){var n=0,k;for(k in state.tests.weeks)if(state.tests.weeks[k].done)n++;return n;}
function testScore(w){
  var rec=state.tests.weeks['w'+w],parts=testParts(w),got=0,n=0;
  if(rec&&rec.scores)parts.forEach(function(p){if(rec.scores[p.k]!=null){got+=rec.scores[p.k];n++;}});
  return {got:got,max:parts.length*5,scored:n};
}
function completeTest(w,parts,rec,was){
  if(!was&&parts.every(function(p){return rec.scores[p.k]!=null;}))rec.done=dkey(now());
  state.tests.weeks['w'+w]=rec;save('tests');render();
  if(!was&&rec.done){var sc=testScore(w);jr('test','Week '+w+' test: '+sc.got+' of '+sc.max);toast('Week '+w+' test complete: '+sc.got+' of '+sc.max,'trophy');confetti(window.innerWidth/2,window.innerHeight/3,60);}
}
function setScore(w,parts,k,v){var rec=testRec(w),was=!!rec.done;rec.scores[k]=v;completeTest(w,parts,rec,was);}
function newPaper(w){
  var rec=testRec(w),sc=testScore(w);
  if(sc.scored)jr('test','Week '+w+': new paper, the old score of '+sc.got+' of '+sc.max+' dropped');
  rec.seed=Date.now()%1000003;delete rec.paper;rec.scores={};rec.q={};delete rec.done;state.tests.weeks['w'+w]=rec;
  if(ui.exam&&ui.exam.w===w)dropExam();
  freezePaper(w);save('tests');render();toast('New paper for week '+w,'rotate');
}
function scoreCtl(val,onPick,label){
  var s=h('div',{class:'score',role:'group','aria-label':label});
  [0,1,2,3,4,5].forEach(function(v){s.appendChild(h('button',{type:'button','data-v':String(v),'aria-pressed':val===v?'true':'false','aria-label':label+': '+v,text:String(v),onclick:function(){onPick(v);}}));});
  return s;
}
/* Taking the test: one question at a time, each on its own clock, scored as you go. Pausing keeps the place (and survives
   a reload); saving at the end writes a score per part, the average of its questions, so the trend and badges follow. */
var EXAM_KEY='prep-exam',examTick=null;
function examList(parts){var list=[];parts.forEach(function(p){if(p.k==='live')return;p.list.forEach(function(q,i){list.push({part:p,q:q,n:i+1});});});return list;}
function saveExam(){try{if(ui.exam&&!ui.exam.finished)localStorage.setItem(EXAM_KEY,JSON.stringify(ui.exam));else localStorage.removeItem(EXAM_KEY);}catch(e){}}
function dropExam(){ui.exam=null;clearInterval(examTick);examTick=null;try{localStorage.removeItem(EXAM_KEY);}catch(e){}}
function loadExam(){try{var e=JSON.parse(localStorage.getItem(EXAM_KEY)||'null');if(e&&e.w&&Date.now()-(e.started||0)<12*3600000&&(testRec(e.w).seed||0)===e.seed&&!e.finished)ui.exam=e;else localStorage.removeItem(EXAM_KEY);}catch(e){}}
function startExam(w){
  if(ui.exam&&ui.exam.w===w){openExam();return;}
  if(ui.exam)dropExam();
  freezePaper(w);
  ui.exam={w:w,seed:testRec(w).seed||0,i:0,scores:{},started:Date.now(),qStart:Date.now(),elapsed:0,finished:false};
  saveExam();jr('test','Week '+w+' test started');openExam();
}
function pauseExam(){if(!ui.exam||ui.exam.finished)return;ui.exam.elapsed=Date.now()-ui.exam.qStart;clearInterval(examTick);examTick=null;saveExam();}
function examScore(v){
  var e=ui.exam;if(!e||e.finished)return;
  var list=examList(testParts(e.w)),cur=list[e.i];if(!cur)return;
  e.scores[cur.q.id]=v;e.i++;e.qStart=Date.now();e.elapsed=0;
  if(e.i>=list.length)e.finished=true;
  saveExam();openExam();
}
function finishExam(){
  var e=ui.exam;if(!e)return;
  var w=e.w,parts=testParts(w),rec=testRec(w),was=!!rec.done;
  rec.q=Object.assign({},rec.q||{},e.scores);
  parts.forEach(function(p){if(p.k==='live'||!p.list.length)return;var sum=0;p.list.forEach(function(q){sum+=e.scores[q.id]||0;});rec.scores[p.k]=Math.round(sum/p.list.length);});
  dropExam();ui.overlay=null;overlay.classList.remove('on');overlay.textContent='';
  completeTest(w,parts,rec,was);
  if(!rec.done&&parts.some(function(p){return p.k==='live';}))toast('Saved. Score the live mock on the page to complete week '+w+'.','clipboard');
  ui.open['test|'+w]=true;if(route()!=='weekly-test')location.hash='weekly-test';
}
function openExam(){
  var e=ui.exam;if(!e)return;
  var parts=testParts(e.w),list=examList(parts);
  if(e.i>=list.length)e.finished=true;
  if(!e.finished){e.qStart=Date.now()-(e.elapsed||0);e.elapsed=0;}
  ui.overlay='exam';overlay.textContent='';
  var close=h('button',{type:'button',class:'ibtn close','aria-label':e.finished?'Close':'Pause the test',onclick:closeOverlay},icon('x'));
  if(e.finished){
    var rows=[],got=0,max=0;
    parts.forEach(function(p){if(p.k==='live'||!p.list.length)return;var sum=0;p.list.forEach(function(q){sum+=e.scores[q.id]||0;});var sc=Math.round(sum/p.list.length);got+=sc;max+=5;
      rows.push(h('div',{class:'drow'},h('span',null,h('b',{text:p.name}),h('small',{text:p.list.map(function(q){return (e.scores[q.id]||0)+' of 5';}).join(' · ')})),h('span',{class:'pill '+(sc>=4?'good':sc>=3?'':'late'),text:sc+' of 5'})));});
    var dlg0=h('div',{class:'dialog sheet drill',role:'dialog','aria-label':'Test finished'},close,
      h('h2',{text:'Week '+e.w+' test: '+got+' of '+max}),
      h('p',{class:'hint',style:'text-align:left;margin:0 0 .75rem',text:'Each part scores the average of its questions. Save it and the week’s trend, badges and weak spots follow.'+(parts.some(function(p){return p.k==='live';})?' The live mock is scored on the page once you have sat it.':'')}),
      h('div',{class:'dlist'},rows),
      h('div',{class:'row',style:'border:0;padding:1rem 0 0;justify-content:flex-start'},
        h('button',{type:'button',class:'btn',onclick:finishExam},icon('check'),'Save the score'),
        armed('btn ghost','Discard','Tap again to discard',function(){dropExam();closeOverlay();render();toast('Test discarded','x');})));
    overlay.appendChild(dlg0);overlay.classList.add('on');clearInterval(examTick);examTick=null;return;
  }
  var cur=list[e.i],p=cur.part,q=cur.q,nIn=p.list.length;
  var dlg=h('div',{class:'dialog sheet drill',role:'dialog','aria-label':'Week '+e.w+' test, question '+(e.i+1)+' of '+list.length},close,
    h('div',{class:'dhead'},h('span',{class:'eyebrow2',text:'Week '+e.w+' test · '+p.name+(nIn>1?' '+cur.n+' of '+nIn:'')+' · '+(e.i+1)+' of '+list.length}),h('span',{class:'dclock',id:'examClock',text:clockText(p.per*60000)})),
    h('div',{class:'mini',style:'max-width:none;margin:.4rem 0 1rem'},h('i',{style:'width:'+(e.i/list.length*100)+'%'})),
    h('div',{class:'meta',style:'margin:0 0 .6rem'},h('span',{class:'pill'},icon('timer'),p.per+' min'),q.diff?h('span',{class:'pill d'+q.diff,text:q.diff==='E'?'Easy':q.diff==='M'?'Medium':'Hard'}):h('span',{class:'pill',text:q.it.full||q.it.t})),
    h('p',{class:'dq',text:q.text}),
    h('p',{class:'hint',style:'text-align:left;margin:.5rem 0 0'},p.task+' ',q.solve?h('a',{class:'ilink',href:q.solve,target:'_blank',rel:'noopener noreferrer'},q.solve.indexOf('leetcode.com')>=0?'Solve on LeetCode':'Solve on TUF+',icon('ext')):null,q.link?h('a',{class:'ilink',href:q.link,target:'_blank',rel:'noopener noreferrer'},'Check the answer',icon('ext')):null),
    h('div',{class:'row',style:'border:0;padding:1rem 0 0;justify-content:flex-start'},h('span',{class:'scorelab',text:'Score it'}),scoreCtl(e.scores[q.id],examScore,'Score for this question'),h('button',{type:'button',class:'link',text:'Pause',onclick:closeOverlay})),
    h('div',{class:'pal-foot',style:'margin:1rem -1.25rem -1.25rem'},h('span',null,h('span',{class:'kbd',text:'0 to 5'}),' score and move on'),h('span',null,h('span',{class:'kbd',text:'Esc'}),' pause')));
  overlay.appendChild(dlg);overlay.classList.add('on');
  if(examTick)clearInterval(examTick);
  examTick=setInterval(function(){var el=document.getElementById('examClock');if(!el||!ui.exam||ui.exam.finished)return;var left=p.per*60000-(Date.now()-ui.exam.qStart);el.textContent=left>=0?clockText(left):'Over by '+clockText(-left);el.classList.toggle('over',left<0);},500);
}
function viewTests(){
  var out=[],due=testDue(),w,k;
  out.push(h('div',{class:'page-head'},h('div',null,h('h1',{style:'display:flex;align-items:center;gap:.6rem'},h('span',{class:'tic',style:'--col:'+tcol('weekly-test')},icon('clipboard')),'Weekly tests'),
    introP('tests','Every Sunday, a fresh paper from the week you just finished: three problems, one design question, one build, and a few AI, cloud and behavioural questions, each on its own clock. Closed book, scored honestly. Take it question by question, or run the part timers yourself. From February, each week adds one live mock on a platform. From 26 April the paper follows the roadmap: Python, JavaScript and Node questions and one sixty-minute build.')),
    h('div',{class:'tools'},[['Exponent peer practice','https://www.tryexponent.com/practice'],['DSA mocks','https://www.tryexponent.com/practice/data-structures-and-algorithms-mock-interviews'],['System design mocks','https://www.tryexponent.com/practice/system-design-mock-interviews']].map(function(l){return h('a',{class:'btn ghost sm',href:l[1],target:'_blank',rel:'noopener noreferrer'},l[0],icon('ext'));}))));
  var sum=0,cnt_=0,per={};
  for(w=1;w<=WEEKS;w++){var rec=state.tests.weeks['w'+w];if(rec&&rec.done){var sc=testScore(w);sum+=sc.got/sc.max;cnt_++;}
    if(rec&&rec.scores)for(k in rec.scores){per[k]=per[k]||[0,0];per[k][0]+=rec.scores[k];per[k][1]++;}}
  var weak=null;for(k in per){var av=per[k][0]/per[k][1];if(PART_NAMES[k]&&(!weak||av<weak[1]))weak=[k,av];}
  var cols=h('div',{class:'cols'});
  cols.appendChild(h('div',{class:'goal',style:'bottom:80%'},h('span',{text:'80%'})));
  for(w=1;w<=WEEKS;w++){(function(w){var s2=testScore(w),pct=s2.scored?s2.got/s2.max*100:0,key='test|'+w;
    var col=h('div',{class:'col'+(s2.scored?'':' zero')+(w===Math.max(1,due)?' today':''),style:'--col:'+tcol('weekly-test'),tabindex:'0',role:'button','aria-label':'Week '+w+': '+(s2.scored?s2.got+' of '+s2.max:'not taken'),onclick:function(){ui.open[key]=true;render();var el=document.getElementById('test_'+w);if(el)el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});}},h('i',{style:'height:'+(s2.scored?Math.max(4,pct):0)+'%'}));
    tipOn(col,['Week '+w,s2.scored?s2.got+' of '+s2.max+' ('+Math.round(pct)+'%)':w<=due?'Not taken yet':'Upcoming']);cols.appendChild(col);})(w);}
  out.push(h('div',{class:'card'},h('div',{class:'kpis'},
    kpi('t_done',cnt_+' of '+WEEKS,'Tests completed'),kpi('t_avg',cnt_?Math.round(sum/cnt_*100)+'%':'–','Average score',cnt_&&sum/cnt_>=.8?'good':null),
    kpi('t_weak',weak?PART_NAMES[weak[0]]:'–',weak?'Weakest area, averaging '+weak[1].toFixed(1)+' of 5':'Weakest area, once you have scores',weak?'warn':null)),
    h('div',{class:'chart tall'},cols,h('div',{class:'ax'},h('span',{text:'Week 1'}),h('span',{text:'Score by week, tap a bar to open that test'}),h('span',{text:'Week '+WEEKS})))));
  out.push(h('div',{class:'sec'},h('h2',{text:'How to score'})));
  out.push(h('div',{class:'card'},h('div',{class:'grade'},
    h('div',null,h('b',{style:'background:var(--good)',text:'5'}),'Clean and inside the time'),h('div',null,h('b',{style:'background:var(--good)',text:'4'}),'Right, with small slips'),
    h('div',null,h('b',{style:'background:var(--warn-fill);color:#1a1200',text:'3'}),'Partly right, or over time'),h('div',null,h('b',{style:'background:var(--bad)',text:'2'}),'Mostly stuck'),
    h('div',null,h('b',{style:'background:var(--bad)',text:'1'}),'Could not start'),h('div',null,h('b',{style:'background:var(--bad)',text:'0'}),'Skipped'))));
  if(ui.exam)out.push(h('div',{class:'card strip'},h('span',{class:'tic',style:'--col:'+tcol('weekly-test')},icon('clipboard')),h('span',{class:'txt',text:'Week '+ui.exam.w+' test is paused at question '+(ui.exam.i+1)+'.'}),h('button',{type:'button',class:'btn sm',onclick:function(){startExam(ui.exam.w);}},icon('play'),'Resume')));
  out.push(h('div',{class:'sec'},h('h2',{text:'Tests'}),h('span',{class:'aside',text:'Week '+Math.max(1,due)+' is the one due now'})));
  for(w=1;w<=WEEKS;w++){(function(w){
    if(w<=due)freezePaper(w);
    var parts=testParts(w),rec=state.tests.weeks['w'+w]||{scores:{},note:''},sc=testScore(w),day=addDays(START,p2c(testDay(w))),key='test|'+w,inProg=ui.exam&&ui.exam.w===w;
    var open=key in ui.open?ui.open[key]:w===Math.max(1,due);
    var statusPill=sc.scored?h('span',{class:'pill '+(rec.done?'good':'primary')},icon(rec.done?'check':'pencil'),sc.got+' of '+sc.max):h('span',{class:'pill'},w<=due?'Not taken yet':'Upcoming');
    var det=h('details',{class:'grp'+(rec.done?' complete':''),open:open,id:'test_'+w},h('summary',null,
      h('span',{class:'tsum'},h('span',{text:'Week '+w+' test'+(phaseOfWeek(w).id==='stack'?', full stack':w>=LIVE_FROM?', with a live mock':'')}),h('small',{text:fmt(day)})),statusPill,icon('chevron','chev')));
    det.addEventListener('toggle',function(){ui.open[key]=det.open;});
    var body=h('div',{class:'body'});
    var paperBtn=sc.scored?armed('btn ghost sm','New paper','Tap again: new questions, scores dropped',function(){newPaper(w);}):h('button',{type:'button',class:'btn ghost sm',onclick:function(){newPaper(w);}},icon('rotate'),'New paper');
    body.appendChild(h('div',{class:'row',style:'border:0;padding:.5rem 0 .75rem;justify-content:flex-start'},
      h('button',{type:'button',class:'btn sm',onclick:function(){startExam(w);}},icon('play'),inProg?'Resume, question '+(ui.exam.i+1):rec.done?'Retake the test':'Take the test'),paperBtn,
      h('span',{class:'scorelab',text:'About '+hoursText(testMins(parts))+' in all'+(rec.paper?'':w<=due?'':', draft until the week is due')})));
    parts.forEach(function(p){
      var tk=w+'|'+p.k,running=ui.timer&&ui.timer.key===tk;
      var box=h('div',{class:'part'},h('h3',null,p.name,h('span',{class:'pill'},icon('timer'),p.list.length>1?p.list.length+' × '+p.per+' min':p.mins+' min')),h('p',{text:p.task}));
      if(p.list.length){var ol=h('ol',{class:'paper'});p.list.forEach(function(x){
        var li=h('li',null,h('span',{text:x.text}));
        if(x.diff)li.appendChild(h('span',{class:'pill d'+x.diff,text:x.diff==='E'?'Easy':x.diff==='M'?'Medium':'Hard'}));
        if(x.solve)li.appendChild(h('a',{class:'ilink',href:x.solve,target:'_blank',rel:'noopener noreferrer'},x.solve.indexOf('leetcode.com')>=0?'Solve on LeetCode':'Solve on TUF+',icon('ext')));
        if(x.link)li.appendChild(h('a',{class:'ilink',href:x.link,target:'_blank',rel:'noopener noreferrer'},'Answer',icon('ext')));
        if(rec.q&&rec.q[x.id]!=null)li.appendChild(h('span',{class:'pill '+(rec.q[x.id]>=4?'good':rec.q[x.id]>=3?'':'late'),text:rec.q[x.id]+' of 5'}));
        ol.appendChild(li);});box.appendChild(ol);}
      box.appendChild(h('div',{class:'row'},
        h('button',{type:'button',class:'btn '+(running?'danger':'ghost')+' sm',onclick:function(){if(running)stopTimer();else startTimer(tk,p.mins,'Week '+w+': '+p.name);}},icon(running?'square':'play'),running?'Stop the timer':'Start '+p.mins+'-minute timer'),
        h('span',{class:'scorelab',text:'Score'}),scoreCtl(rec.scores[p.k],function(v){setScore(w,parts,p.k,v);},'Score for '+p.name)));
      body.appendChild(box);
    });
    body.appendChild(h('input',{class:'note',type:'text',style:'margin:.25rem 0 .75rem','aria-label':'Notes for week '+w+' test',placeholder:'What went wrong, and what to fix next week',value:rec.note||'',onchange:function(e){
      var r2=state.tests.weeks['w'+w]||{scores:{},note:''};r2.note=e.target.value.trim();state.tests.weeks['w'+w]=r2;save('tests');}}));
    det.appendChild(body);out.push(det);
  })(w);}
  return out;
}

/* ---------- overlays: command palette and settings ---------- */
var overlay=document.getElementById('overlay');
function closeOverlay(){var was=ui.overlay;if(was==='drill'&&ui.drill){finishDrill();ui.drill=null;}if(was==='exam')pauseExam();overlay.classList.remove('on');overlay.textContent='';ui.overlay=null;ui.pal=null;if(was==='exam')render();}
overlay.addEventListener('click',function(e){if(e.target===overlay)closeOverlay();});
function openPalette(){
  ui.overlay='palette';ui.pal={q:'',sel:0};overlay.textContent='';
  var input=h('input',{type:'text',placeholder:'Jump to a section, search items, or run an action','aria-label':'Search and commands',autocomplete:'off',oninput:function(e){ui.pal.q=e.target.value;ui.pal.sel=0;drawPal();}});
  var list=h('div',{class:'pal-list',role:'listbox',id:'pal-list'});
  var dlg=h('div',{class:'dialog',role:'dialog','aria-label':'Search and commands'},h('div',{class:'pal-in'},icon('search'),input,h('span',{class:'kbd',text:'Esc'})),list,
    h('div',{class:'pal-foot'},h('span',null,h('span',{class:'kbd',text:'↑↓'}),' move'),h('span',null,h('span',{class:'kbd',text:'Enter'}),' open'),h('span',null,h('span',{class:'kbd',text:'⌘K'}),' toggle')));
  overlay.appendChild(dlg);overlay.classList.add('on');
  ui.pal.list=list;drawPal();input.focus();
}
function palItems(q){
  q=q.trim().toLowerCase();
  var pages=NAV.concat(TRACKS.map(function(t){return [t.id,t.name];}),[['settings','Settings']]);
  var secs=pages.filter(function(t){return !q||t[1].toLowerCase().indexOf(q)>=0;}).map(function(t){var m=META[t[0]]||{};return {sec:'Go to',icon:m.icon||'calendar',col:m.col,label:t[1],sub:navCount(t[0]),run:function(){location.hash=t[0];}};});
  var todayK=dkey(now()),dd=state.log.days[todayK]||{};
  var acts=[
    {icon:'plus',label:'Log one DSA problem for today',run:function(){logDay(todayK,'dsa',(Number(dd.dsa)||0)+1);toast('Logged one problem','check');}},
    {icon:'timer',label:'Log 30 minutes of study for today',run:function(){logDay(todayK,'hours',(Number(dd.hours)||0)+0.5);toast('Logged 30 minutes','check');}},
    {icon:'timer',label:'Start a 25-minute focus session',run:function(){startFocus(25);}},
    {icon:'timer',label:'Start a 50-minute focus session',run:function(){startFocus(50);}},
    {icon:'moon',label:isRest(curIdx())?'Undo today’s rest day':'Mark today as a rest day',run:function(){toggleRest(curIdx());}},
    {icon:'moon',label:'Switch theme',run:cycleTheme},
    cloudState==='out'?{icon:'user',label:'Sign in to sync across devices',run:openSignIn}:cloudState==='in'?{icon:'logout',label:'Sign out',run:signOutCloud}:null,
    {icon:'zap',label:'Drill 10 questions',run:function(){startDrill(null);}},
    {icon:'clipboard',label:ui.exam?'Resume the week '+ui.exam.w+' test':'Take the week '+Math.max(1,testDue())+' test',run:function(){startExam(ui.exam?ui.exam.w:Math.max(1,testDue()));}},
    {icon:'rotate',label:'Open the review queue',run:function(){location.hash='review';}},
    {icon:'database',label:'Local database: restore points and reset',run:openData},
    {icon:'history',label:'Save a restore point now',run:function(){takeSnapshot('Saved by you').then(function(ok){toast(ok?'Restore point saved':'No database here, so nothing saved','history');});}},
    {icon:'download',label:'Export a backup',run:exportBackup},
    {icon:'sliders',label:'Open settings',run:openSettings}
  ].filter(function(a){return a&&(!q||a.label.toLowerCase().indexOf(q)>=0);}).map(function(a){a.sec='Actions';a.sub='';return a;});
  var found=[];
  if(q.length>=2)TRACKS.forEach(function(t){t.groups.forEach(function(g){g.items.forEach(function(it){
    if(found.length<8&&(it.t+' '+(it.full||'')+' '+g.name).toLowerCase().indexOf(q)>=0)found.push({sec:'Items',icon:META[t.id].icon,col:META[t.id].col,label:it.full||it.t,sub:t.name+(state.checks.done[it.id]?', done':''),run:function(){jumpTo(t,g,it);}});
  });});});
  return q?found.concat(secs,acts):secs.concat(acts);
}
function jumpTo(t,g,it){ui.filter[t.id]='all';ui.q[t.id]='';ui.open[t.id+'|'+g.name]=true;ui.hl=it.id;if(route()===t.id)render();else location.hash=t.id;}
function drawPal(){
  var list=ui.pal.list,items=palItems(ui.pal.q),last=null;list.textContent='';ui.pal.items=items;
  if(!items.length){list.appendChild(h('div',{class:'empty',style:'border:0;padding:1.5rem'},h('b',{text:'Nothing matches'}),h('p',{text:'Try a different word.'})));return;}
  items.forEach(function(it,i){
    if(it.sec!==last){last=it.sec;list.appendChild(h('div',{class:'pal-sec',text:it.sec}));}
    var b=h('button',{type:'button',class:'pal-item',role:'option','aria-selected':i===ui.pal.sel?'true':'false',style:it.col?'--track:'+it.col:null,onclick:function(){closeOverlay();it.run();}},icon(it.icon),h('span',{text:it.label}),it.sub?h('span',{class:'sub',text:it.sub}):null);
    b.addEventListener('mousemove',function(){if(ui.pal.sel!==i){ui.pal.sel=i;markPal();}});
    list.appendChild(b);
  });
}
function markPal(){var els=ui.pal.list.querySelectorAll('.pal-item');els.forEach(function(el,i){el.setAttribute('aria-selected',i===ui.pal.sel?'true':'false');});var cur=els[ui.pal.sel];if(cur)cur.scrollIntoView({block:'nearest'});}
function palKey(e){
  if(!ui.pal||!ui.pal.items)return;
  var n=ui.pal.items.length;
  if(e.key==='ArrowDown'){e.preventDefault();ui.pal.sel=(ui.pal.sel+1)%Math.max(1,n);markPal();}
  else if(e.key==='ArrowUp'){e.preventDefault();ui.pal.sel=(ui.pal.sel-1+n)%Math.max(1,n);markPal();}
  else if(e.key==='Enter'){e.preventDefault();var it=ui.pal.items[ui.pal.sel];if(it){closeOverlay();it.run();}}
}
function exportBackup(){
  var blob=new Blob([JSON.stringify({app:'interview-prep-tracker',version:1,exported:new Date().toISOString(),data:state},null,2)],{type:'application/json'});
  var a=h('a',{href:URL.createObjectURL(blob),download:'interview-prep-backup-'+dkey(now())+'.json'});document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);toast('Backup downloaded','download');
}
function importBackup(file){
  var r=new FileReader();
  r.onload=function(){try{var o=JSON.parse(r.result),d=o&&o.data&&typeof o.data==='object'?o.data:o;if(!d||!DOCS.some(function(n){return d[n];}))throw 0;
    takeSnapshot('Before restoring a backup').then(function(){DOCS.forEach(function(n){state[n]=norm(n,d[n]);save(n);});applyProfile();ui.selDay=null;jr('import','Restored a backup file');closeOverlay();render();toast('Backup restored','upload');});}catch(e){toast('That file is not a tracker backup','x');}};
  r.readAsText(file);
}
/* ---------- the data panel: what is stored, restore points, a scoped reset ---------- */
var SCOPES=[['all','Everything'],['ticks','Ticks and reviews'],['log','Hours and problems'],['tests','Tests'],['apps','Applications']];
function scopeName(s){return (SCOPES.filter(function(x){return x[0]===s;})[0]||SCOPES[0])[1];}
function armed(cls,label,again,run){
  var b=h('button',{type:'button',class:cls,text:label,onclick:function(){
    if(b.getAttribute('data-arm')){b.removeAttribute('data-arm');b.textContent=label;run();return;}
    b.setAttribute('data-arm','1');b.textContent=again;setTimeout(function(){if(b.getAttribute('data-arm')){b.removeAttribute('data-arm');b.textContent=label;}},4000);}});
  return b;
}
function restoreDocs(docs,done){DOCS.forEach(function(n){state[n]=norm(n,docs[n]);save(n);});applyProfile();ui.selDay=null;numPrev={};ringPrev={};render();if(done)done();}
function resetScope(scope){
  var before=clone(state);
  function go(){
    if(scope==='all')DOCS.forEach(function(n){state[n]=norm(n,null);});
    else if(scope==='ticks'){state.checks.done={};state.checks.revise={};state.checks.time={};state.checks.shaky={};}
    else if(scope==='log'){var fresh=norm('log',null);state.log.days={};state.log.badges={};state.log.drills=fresh.drills;state.log.reviews=fresh.reviews;}
    else if(scope==='tests')state.tests.weeks={};
    else if(scope==='apps')state.apps.list=[];
    if(ui.watch)stopWatch(true);
    DOCS.forEach(function(n){save(n);});applyProfile();ui.selDay=null;numPrev={};ringPrev={};closeOverlay();render();
    jr('reset','Reset: '+scopeName(scope).toLowerCase());
    toast(scopeName(scope)+' cleared','rotate',{label:'Undo',run:function(){restoreDocs(before,function(){jr('restore','Undid the reset');toast('Back to how it was','history');});}});
  }
  takeSnapshot('Before reset').then(go,go);
}
function restorePoint(snap){
  var before=clone(state);
  takeSnapshot('Before going back').then(function(){
    restoreDocs(snap.data||{},function(){jr('restore','Went back to: '+snap.reason+', '+when(snap.ts));closeOverlay();
      toast('Back to '+when(snap.ts),'history',{label:'Undo',run:function(){restoreDocs(before,function(){jr('restore','Undid going back');toast('Back to how it was','history');});}});});
  });
}
function when(ts){return new Date(ts).toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});}
function openData(){
  ui.overlay='data';overlay.textContent='';
  var size=Math.round(JSON.stringify(state).length/102.4)/10;
  var stat=h('span',{text:dbOn?'IndexedDB, loading…':'IndexedDB is not available in this browser, so progress is kept in localStorage. Restore points and the journal need the database.'});
  var snaps=h('div',{class:'dlist'}),acts=h('div',{class:'dlist'});
  var scopeSeg=seg(SCOPES,ui.resetScope,function(v){ui.resetScope=v;openData();},'What to reset');
  var resetBtn=armed('btn danger sm','Reset','Tap again to reset',function(){resetScope(ui.resetScope);});
  var eraseBtn=armed('btn danger sm','Erase','Tap again to erase everything',function(){
    var fin=function(){try{localStorage.removeItem(LS);localStorage.removeItem(DIRTY_KEY);localStorage.removeItem(WATCH_KEY);}catch(e){}recent=[];setDocs(null);applyProfile();ui.selDay=null;ui.watch=null;numPrev={};ringPrev={};closeOverlay();renderTimer();render();toast('The local database is empty','trash');};
    (dbOn?DB.wipe():Promise.resolve()).then(fin,fin);
  });
  var dlg=h('div',{class:'dialog sheet',role:'dialog','aria-label':'Local database'},
    h('button',{type:'button',class:'ibtn close','aria-label':'Close',onclick:closeOverlay},icon('x')),
    h('h2',{text:'Local database'}),
    h('p',{class:'sub',style:'color:var(--muted);margin:0 0 .5rem;font-size:.9375rem',text:'Everything you tick, log and score is stored in this browser, with a journal of what you did and a restore point at the start of every day. Nothing leaves this device unless you sign in.'}),
    h('div',{class:'row'},h('div',null,h('b',{text:'Storage'}),stat,h('span',{style:'display:block',text:'Your progress is '+size+' KB'+(lastSaved?', last saved '+new Date(lastSaved).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'')+'.'})),
      h('button',{type:'button',class:'btn ghost sm',onclick:exportBackup},icon('download'),'Export')),
    h('div',{class:'row',style:'display:block'},h('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap'},h('div',null,h('b',{text:'Restore points'}),h('span',{text:'Go back to how things were. Going back makes a restore point too, so it can be undone.'})),
      h('button',{type:'button',class:'btn ghost sm',disabled:!dbOn,onclick:function(){takeSnapshot('Saved by you').then(function(ok){if(ok){jr('snapshot','Saved a restore point');toast('Restore point saved','history');openData();}});}},icon('history'),'Save one now')),snaps),
    h('div',{class:'row',style:'display:block'},h('div',null,h('b',{text:'Reset'}),h('span',{text:ui.resetScope==='all'?'Clears every tick, log, application, score and setting. A restore point is taken first, and the toast has an undo.':ui.resetScope==='ticks'?'Clears ticks, timed solves, review marks and drill history on items. Notes, links and the log stay.':ui.resetScope==='log'?'Clears hours, problems logged by hand, badges and drill counts. Ticks stay.':ui.resetScope==='tests'?'Clears every weekly test score and note.':'Clears the application pipeline.'})),
      h('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:.75rem;flex-wrap:wrap;margin-top:.6rem'},scopeSeg,resetBtn)),
    h('div',{class:'row'},h('div',null,h('b',{text:'Erase the database'}),h('span',{text:'Deletes your progress, the journal and every restore point from this browser. This one has no undo, so export a backup first.'})),eraseBtn),
    h('div',{class:'row',style:'display:block'},h('b',{text:'Recent activity'}),acts));
  overlay.appendChild(dlg);overlay.classList.add('on');
  function drawActs(list){acts.textContent='';if(!list.length){acts.appendChild(h('span',{text:'Nothing yet. Ticks, logs, reviews and drills show up here.'}));return;}
    list.slice(0,15).forEach(function(e){acts.appendChild(h('div',{class:'drow'},h('span',{class:'dwhen',text:when(e.ts)}),h('span',{text:e.text})));});}
  drawActs(recent);
  if(!dbOn)return;
  DB.counts().then(function(c){stat.textContent='IndexedDB: '+c.docs+' documents, '+c.journal+' journal '+(c.journal===1?'entry':'entries')+', '+c.snapshots+' restore '+(c.snapshots===1?'point':'points')+'.';},function(){stat.textContent='IndexedDB, but it could not be read just now.';});
  DB.snapshots().then(function(list){
    snaps.textContent='';
    if(!list.length){snaps.appendChild(h('span',{text:'None yet. The first one is taken at the start of the next day you open the app with progress to keep.'}));return;}
    list.slice(0,10).forEach(function(sn){var sm=sn.summary||{};
      snaps.appendChild(h('div',{class:'drow'},h('span',{class:'dwhen',text:when(sn.ts)}),h('span',null,h('b',{text:sn.reason}),h('small',{text:[sm.ticks!=null?sm.ticks+' ticks':'',sm.hours!=null?sm.hours+' h':'',sm.apps?sm.apps+' applications':'',sm.tests?sm.tests+' tests':''].filter(Boolean).join(' · ')})),
        armed('btn ghost sm','Restore','Tap again to restore',function(){DB.getSnapshot(sn.id).then(function(full){if(full)restorePoint(full);else toast('That restore point is gone','x');},function(){toast('Could not read that restore point','x');});})));});
    if(list.length>10)snaps.appendChild(h('span',{text:'and '+(list.length-10)+' older, kept for forty in all.'}));
  },function(){snaps.appendChild(h('span',{text:'Could not read the restore points.'}));});
}
/* ---------- install as an app ---------- */
var swReg=null;
function registerSw(){
  if(!('serviceWorker' in navigator)||location.protocol!=='https:'||!document.querySelector('link[rel="manifest"]'))return;
  navigator.serviceWorker.register('sw.js').then(function(r){swReg=r;}).catch(function(){});
}
function standalone(){try{return (window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;}catch(e){return false;}}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();ui.install=e;if(route()==='settings')render();});
window.addEventListener('appinstalled',function(){ui.install=null;ui.installed=true;toast('Installed. Open it from your home screen or dock.','check');if(route()==='settings')render();});
function openSignIn(){
  if(!window.cloud)return;
  ui.overlay='signin';overlay.textContent='';
  var email=h('input',{class:'input',type:'email',placeholder:'you@example.com','aria-label':'Email address',autocomplete:'email'}),msg=h('p',{class:'hint',style:'text-align:left;margin:.5rem 0 0',role:'status'});
  function errText(e){return e&&e.code?e.code.replace('auth/','').replace(/-/g,' '):'try again';}
  function sendLink(){var v=email.value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)){msg.textContent='Enter a full email address.';return;}msg.textContent='Sending the link.';
    window.cloud.sendLink(v).then(function(){msg.textContent='Sent. Open the link from that email on this device to finish signing in.';},function(e){msg.textContent='Could not send the link: '+errText(e)+'.';});}
  email.addEventListener('keydown',function(e){if(e.key==='Enter')sendLink();});
  var dlg=h('div',{class:'dialog sheet',role:'dialog','aria-label':'Sign in'},
    h('button',{type:'button',class:'ibtn close','aria-label':'Close',onclick:closeOverlay},icon('x')),
    h('h2',{text:'Sign in to sync'}),
    h('p',{class:'hint',style:'text-align:left;margin:0 0 1rem',text:'Your progress is stored under your account and follows you to any device. What is already on this device is merged in, so nothing is lost.'}),
    h('button',{type:'button',class:'btn',style:'width:100%',onclick:function(){closeOverlay();window.cloud.signInGoogle().catch(function(e){if(e&&e.code!=='auth/popup-closed-by-user')toast('Sign-in failed: '+errText(e),'x');});}},icon('user'),'Continue with Google'),
    h('div',{class:'or',text:'or'}),
    h('label',{class:'field'},'Email me a sign-in link',email),
    h('button',{type:'button',class:'btn ghost',style:'width:100%;margin-top:.5rem',onclick:sendLink},icon('mail'),'Send the link'),msg);
  overlay.appendChild(dlg);overlay.classList.add('on');email.focus();
}
function mailTz(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Kolkata';}catch(e){return 'Asia/Kolkata';}}
function mailToggle(key,label){
  var on=!!state.mail[key];
  return h('label',{class:'tog'},h('input',{type:'checkbox',checked:on,onchange:function(e){
    state.mail[key]=e.target.checked;state.mail.email=account&&account.email?account.email:state.mail.email;state.mail.tz=mailTz();
    save('mail');toast(e.target.checked?label+' email on':label+' email off','mail');render();}}),h('span',{text:label}));
}
function openSettings(){if(route()==='settings')render();else location.hash='settings';}
function openMore(){
  ui.overlay='more';overlay.textContent='';
  var r=route(),list=h('div',{class:'pal-list'});
  list.appendChild(h('div',{class:'pal-sec',text:'Sections'}));
  NAV.slice(MORE_FROM).concat([['settings','Settings']]).forEach(function(t){var m=META[t[0]]||{},c=navCount(t[0]);
    list.appendChild(h('a',{class:'pal-item',href:'#'+t[0],'aria-current':t[0]===r?'page':null,onclick:closeOverlay},icon(m.icon||'calendar'),h('span',{text:t[1]}),c?h('span',{class:'sub',text:c}):null));});
  list.appendChild(h('div',{class:'pal-sec',text:'Actions'}));
  list.appendChild(h('button',{type:'button',class:'pal-item',onclick:function(){closeOverlay();openPalette();}},icon('search'),h('span',{text:'Search and commands'})));
  list.appendChild(h('button',{type:'button',class:'pal-item',onclick:function(){closeOverlay();cycleTheme();}},icon('moon'),h('span',{text:'Switch theme'})));
  list.appendChild(h('button',{type:'button',class:'pal-item',onclick:function(){closeOverlay();openData();}},icon('database'),h('span',{text:'Local database and restore points'})));
  var dlg=h('div',{class:'dialog sheet',role:'dialog','aria-label':'More'},h('button',{type:'button',class:'ibtn close','aria-label':'Close',onclick:closeOverlay},icon('x')),h('h2',{text:'More'}),list);
  overlay.appendChild(dlg);overlay.classList.add('on');
}
function settingRow(title,text,ctl){return h('div',{class:'row'},h('div',null,h('b',{text:title}),typeof text==='string'?h('span',{text:text}):text),ctl||null);}
function viewSettings(){
  var out=[];
  out.push(h('div',{class:'page-head'},h('div',null,h('h1',{style:'display:flex;align-items:center;gap:.6rem'},h('span',{class:'tic'},icon('sliders')),'Settings'),
    introP('settings','Your plan, the theme, backups, the local database and the app install. Progress lives in this browser'+(store?' and in your account':'')+', with a restore point at the start of every day.'))));
  if(cloudState!=='off')out.push(h('section',{class:'card rows'},h('h2',{class:'card-t',text:'Account'}),
    settingRow(account?'Signed in as '+(account.email||account.name):'Not signed in',account?'Progress is saved to your account and synced to your other devices.':'Sign in to keep your progress across devices.',
      account?h('button',{type:'button',class:'btn ghost sm',onclick:signOutCloud},icon('logout'),'Sign out'):h('button',{type:'button',class:'btn sm',onclick:openSignIn},icon('user'),'Sign in'))));
  out.push(h('section',{class:'card rows'},h('h2',{class:'card-t',text:'Plan'}),
    settingRow('Plan start date','The plan counts from this day. Changing it moves every date.',
      h('input',{class:'input',type:'date','aria-label':'Plan start date',style:'width:auto',value:state.profile.start,onchange:function(e){var v=e.target.value;if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return;state.profile.start=v;applyProfile();ui.selDay=null;ui.selWeek=null;save('profile');render();toast('The plan now starts '+fmtShort(START),'calendar');}})),
    settingRow('Hours a day','The plan is written for '+DEFAULT_HOURS+' hours a day. Fewer hours stretch it over more days, more hours shorten it. At '+HOURS_DAY+' hours it takes '+weeksText(totalDays())+' and ends '+fmtShort(addDays(START,totalDays()-1))+', with '+DAY_DSA+' problems a day as the goal.',
      h('input',{class:'input',type:'number','aria-label':'Hours a day',min:'1',max:'16',step:'0.5',style:'width:6rem',value:String(state.profile.hours),onchange:function(e){var v=Number(e.target.value);if(!(v>=1&&v<=16))return;state.profile.hours=v;applyProfile();ui.selDay=null;ui.selWeek=null;save('profile');render();toast('At '+v+' hours a day the plan ends '+fmtShort(addDays(START,totalDays()-1)),'calendar');}})),
    cloudState==='in'?settingRow('Daily emails','A morning plan at 7 and an evening reminder at 21, in your timezone ('+mailTz()+'), to '+(account.email||'your account email')+'.',h('div',{style:'display:grid;gap:.4rem'},mailToggle('morning','Morning plan'),mailToggle('evening','Evening reminder')))
      :cloudState==='out'?settingRow('Daily emails','Sign in to get a morning plan and an evening reminder by email.'):null));
  out.push(h('section',{class:'card rows'},h('h2',{class:'card-t',text:'Appearance'}),
    settingRow('Theme','Dark is the default. Pick light, or follow your system.',seg([['system','System'],['light','Light'],['dark','Dark']],getTheme(),function(v){applyTheme(v);render();},'Theme'))));
  var file=h('input',{type:'file',accept:'application/json,.json',class:'vh',id:'importFile',onchange:function(e){if(e.target.files[0])importBackup(e.target.files[0]);}});
  out.push(h('section',{class:'card rows'},h('h2',{class:'card-t',text:'Your data'}),
    settingRow('Back up your progress','Download a JSON file with every tick, log, application and test score.',h('button',{type:'button',class:'btn ghost sm',onclick:exportBackup},icon('download'),'Export')),
    settingRow('Restore a backup','Replaces what is on this device with the file you pick.',h('label',{class:'btn ghost sm',for:'importFile',style:'cursor:pointer'},icon('upload'),'Import',file)),
    settingRow('Local database','What is stored here, restore points to go back to, recent activity, and a reset of everything or just one part.',h('button',{type:'button',class:'btn ghost sm',onclick:openData},icon('database'),'Open the database'))));
  var installText=standalone()||ui.installed?'Installed. It opens full screen and works offline.':ui.install?'Put it on your home screen or dock. It opens full screen and works offline.':/iPhone|iPad/.test(navigator.userAgent)?'In Safari, tap Share, then Add to Home Screen. It then opens full screen and works offline.':'Use your browser’s install option, in the address bar or its menu, to put it on your home screen or dock. It then works offline.';
  out.push(h('section',{class:'card rows'},h('h2',{class:'card-t',text:'App'}),
    location.protocol==='https:'?settingRow('Install as an app',installText,ui.install&&!ui.installed&&!standalone()?h('button',{type:'button',class:'btn sm',onclick:function(){var p=ui.install;ui.install=null;p.prompt();}},icon('download'),'Install'):null):null,
    settingRow('Keyboard',h('span',null,h('span',{class:'kbd',text:'⌘K'}),' or ',h('span',{class:'kbd',text:'Ctrl K'}),' opens search and commands. ',h('span',{class:'kbd',text:'Esc'}),' closes it. In a drill, ',h('span',{class:'kbd',text:'1'}),' ',h('span',{class:'kbd',text:'2'}),' ',h('span',{class:'kbd',text:'3'}),' rate the answer; in a test, ',h('span',{class:'kbd',text:'0'}),' to ',h('span',{class:'kbd',text:'5'}),' score it.'))));
  return out;
}

/* ---------- start ---------- */
document.querySelectorAll('[data-search]').forEach(function(b){b.appendChild(icon('search'));b.addEventListener('click',openPalette);});
document.querySelectorAll('[data-settings]').forEach(function(b){b.appendChild(icon('sliders'));b.addEventListener('click',openSettings);});
var MINI_KEY='prep-navmini';
function setMini(on){document.documentElement.classList.toggle('navmini',on);try{if(on)localStorage.setItem(MINI_KEY,'1');else localStorage.removeItem(MINI_KEY);}catch(e){}document.querySelectorAll('[data-collapse]').forEach(function(b){b.textContent='';b.appendChild(icon(on?'right':'left'));b.appendChild(h('span',{text:on?'Expand':'Collapse'}));b.title=on?'Expand the sidebar':'Collapse the sidebar';b.setAttribute('aria-expanded',on?'false':'true');});}
document.querySelectorAll('[data-collapse]').forEach(function(b){b.addEventListener('click',function(){setMini(!document.documentElement.classList.contains('navmini'));});});
try{setMini(localStorage.getItem(MINI_KEY)==='1');}catch(e){setMini(false);}
document.querySelectorAll('[data-theme-btn]').forEach(function(b){b.addEventListener('click',cycleTheme);});
applyTheme(getTheme());
document.addEventListener('keydown',function(e){
  if((e.metaKey||e.ctrlKey)&&(e.key==='k'||e.key==='K')){e.preventDefault();if(ui.overlay==='palette')closeOverlay();else openPalette();return;}
  if(e.key==='Escape'&&ui.overlay){closeOverlay();return;}
  if(ui.overlay==='palette')palKey(e);
  if(ui.overlay==='drill'&&ui.drill&&ui.drill.i<ui.drill.list.length&&!e.metaKey&&!e.ctrlKey&&!e.altKey){if(e.key==='1')drillAnswer('ok');else if(e.key==='2')drillAnswer('shaky');else if(e.key==='3')drillAnswer('skip');}
  if(ui.overlay==='exam'&&ui.exam&&!ui.exam.finished&&/^[0-5]$/.test(e.key)&&!e.metaKey&&!e.ctrlKey&&!e.altKey)examScore(Number(e.key));
});
window.addEventListener('hashchange',function(){render();if(!ui.scrolled)window.scrollTo(0,0);});
window.addEventListener('resize',function(){if(route()==='applications'&&!ui.appView)render();});
loadState().then(function(){
  applyProfile();migrate();loadWatch();loadExam();render();connect();
  if(ui.exam)toast('Week '+ui.exam.w+' test is paused at question '+(ui.exam.i+1)+'.','clipboard',{label:'Resume',run:function(){startExam(ui.exam.w);}});
  dailySnapshot();
  if(dbOn)DB.recent(40).then(function(l){recent=l;},function(){});
  registerSw();
});
})();
