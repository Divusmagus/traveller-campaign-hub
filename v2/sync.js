/* Online play: Supabase storage, GM sign-in, live updates between devices,
   who is online, and the site version. Without a connection (or inside a preview frame)
   the hub runs as a local prototype that saves in this browser only. */
const APP_VERSION='2.17.28';
const CAMPAIGN_ID='21840000-0000-4000-8000-000000000001';
const SUPABASE_URL='https://zutsfliszfgdzlbfgttt.supabase.co';
const SUPABASE_KEY='sb_publishable_1YMhQREfZlITx9ewH2z33w_QDDEu5yY';
const CACHE_KEY='traveller-hub-v2-online';
const PREF_KEY='traveller-hub-v2-me';

/* How the campaign is split into rows on the server. Players may save the first three
   documents; the rest, every world and every mission need the GM. */
const DOC_KEYS={ship:['calendar','locked','players','fuel','hull','credits','items','lockers','pay','ship','travelLog','loadout','crits','shield','shipCosts','ammoStore'],
 live:['travel','repair','trade','shop','shipRolls','srState','quote','scoop','salvage','survey','drawings','usage','r20'],
 notes:['notes'],
 rules:['mapV','set','perms','cats','cb','cpx','parts','species','terr','territory','folders','unplaced','music','icons','iconRules'],
 gm:['encounters','ships','fleet','encLog','combat','fleetMarksGm'],
 lore:['lore'],
 front:['front','fleetMarks']};
/* lists stored one row per entry; gm says which entries players must not receive */
const KINDS={lore:{arr:'lorePages',key:'id',gm:x=>!x.rev},world:{arr:'systems',key:'i',gm:y=>!y.rev},mission:{arr:'missions',key:'id',gm:m=>m.status==='hidden'},intel:{arr:'intel',key:'id',gm:x=>!!x.hidden},contact:{arr:'contacts',key:'id',gm:x=>!!x.hidden},char:{arr:'chars',key:'id',gm:x=>!!x.gmOnly}};
const PLAYER_DOCS=new Set(['ship','live','notes']);

const NET={mode:'local',client:null,gm:false,email:'',status:'local',err:'',since:0,base:new Map(),logs:[],empty:false,
 lastSync:0,chan:null,rt:false,online:[],newer:'',tab:Math.random().toString(36).slice(2,10)};
const online=()=>NET.mode==='online';
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
/* JSON with sorted keys: the database reorders keys, so plain JSON text cannot be compared */
function canon(v){if(Array.isArray(v))return '['+v.map(x=>x===undefined?'null':canon(x)).join(',')+']';if(v&&typeof v==='object'){const k=Object.keys(v).filter(x=>v[x]!==undefined).sort();return '{'+k.map(x=>JSON.stringify(x)+':'+canon(v[x])).join(',')+'}'}return v===undefined?'null':JSON.stringify(v)}
const verNum=v=>String(v||'0').split('.').map(n=>+n||0).reduce((a,n)=>a*1000+n,0);

/* ---------- preferences kept on this device only ---------- */
function loadPrefs(){try{return JSON.parse(localStorage.getItem(PREF_KEY))||{}}catch(e){return{}}}
function savePrefs(){try{localStorage.setItem(PREF_KEY,JSON.stringify({role:DB.role,me:DB.me,music:MUSIC.pref}))}catch(e){}}

/* ---------- rows ---------- */
function liveRows(){const m=new Map();
 for(const [id,keys] of Object.entries(DOC_KEYS)){const d={};for(const k of keys)if(DB[k]!==undefined)d[k]=DB[k];m.set('doc:'+id,{k:'doc',id,d,gm:id==='gm'})}
 for(const [k,K] of Object.entries(KINDS))for(const x of DB[K.arr]||[])m.set(k+':'+x[K.key],{k,id:String(x[K.key]),d:x,gm:K.gm(x)});
 return m}
const mayPush=r=>!(r.k==='lore'&&NET.noLore)&&(NET.gm||(r.k==='doc'&&PLAYER_DOCS.has(r.id))||(r.k==='world'&&!r.gm)||(r.k==='char'&&!r.gm&&typeof cbOwn==='function'&&cbOwn(r.id))||(r.k==='lore'&&!r.gm&&typeof ownLore==='function'&&ownLore(r.id)));
function getLocal(k,id){if(k==='doc'){const keys=DOC_KEYS[id];if(!keys)return undefined;const d={};for(const x of keys)if(DB[x]!==undefined)d[x]=DB[x];return d}
 const K=KINDS[k];if(!K)return undefined;return (DB[K.arr]||[]).find(y=>String(y[K.key])===id)}
function setLocal(k,id,v){if(k==='doc'){const keys=DOC_KEYS[id];if(!keys||!v)return;for(const x of keys)if(x in v)DB[x]=v[x];return}
 const K=KINDS[k];if(!K)return;const arr=DB[K.arr]||(DB[K.arr]=[]),at=arr.findIndex(y=>String(y[K.key])===id);
 if(v===undefined){if(at>=0)arr.splice(at,1);return}
 if(k==='world')v.i=+id;if(at>=0)arr[at]=v;else arr.push(v)}
function collect(){const cur=liveRows(),out=[];
 for(const [key,r] of cur){if(!mayPush(r))continue;const b=NET.base.get(key),j=canon(r.d);
  if(!b||b.del||b.j!==j||(NET.gm&&b.gm!==r.gm))out.push({key,k:r.k,id:r.id,d:r.d,j,gm:r.gm,base:b?b.rev:0})}
 for(const [key,b] of NET.base){if(b.del||cur.has(key))continue;const c=key.indexOf(':'),k=key.slice(0,c),id=key.slice(c+1);
  if(mayPush({k,id,gm:b.gm}))out.push({key,k,id,d:null,j:null,gm:b.gm,del:true,base:b.rev})}
 return out}

/* Three-way merge for when two people changed the same row at once: changes that do not
   touch the same values are both kept, and numbers such as fuel or credits add up both changes. */
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const same=(a,b)=>a===b||canon(a)===canon(b);
const idList=a=>Array.isArray(a)&&a.every(x=>isObj(x)&&x.id!=null);
function merge3(b,m,t){
 if(same(m,b))return clone(t);if(same(t,b)||same(m,t))return clone(m);
 if(typeof b==='number'&&typeof m==='number'&&typeof t==='number')return Math.round((t+(m-b))*1e6)/1e6;
 if(isObj(m)&&isObj(t)){const B=isObj(b)?b:{},o={};
  for(const k of new Set([...Object.keys(m),...Object.keys(t),...Object.keys(B)])){const inM=k in m,inT=k in t,inB=k in B;
   if(inB&&!inM&&inT&&same(t[k],B[k]))continue;if(inB&&!inT&&inM&&same(m[k],B[k]))continue;
   const v=merge3(B[k],inM?m[k]:undefined,inT?t[k]:undefined);if(v!==undefined)o[k]=v}return o}
 if(idList(m)&&idList(t)){const B=new Map((idList(b)?b:[]).map(x=>[x.id,x])),M=new Map(m.map(x=>[x.id,x])),T=new Set(t.map(x=>x.id)),out=[];
  for(const x of t){if(!M.has(x.id)){if(B.has(x.id)&&same(x,B.get(x.id)))continue;out.push(clone(x));continue}out.push(merge3(B.get(x.id),M.get(x.id),x))}
  for(const x of m)if(!B.has(x.id)&&!T.has(x.id))out.push(clone(x));return out}
 return clone(m)}

/* ---------- talking to the server ---------- */
async function rpc(fn,args){const {data,error}=await NET.client.rpc(fn,args);if(error)throw Object.assign(new Error(error.message||String(error)),{server:true});return data}
let queue=Promise.resolve();
const serial=f=>(queue=queue.then(f,f));
function setStatus(s,err){NET.status=s;NET.err=err?String(err.message||err):'';renderNet()}
let pushTimer=0,retryTimer=0,cacheTimer=0;
function schedulePush(ms=350){if(!online())return;clearTimeout(pushTimer);pushTimer=setTimeout(()=>serial(pushNow),ms)}
function retryLater(){clearTimeout(retryTimer);retryTimer=setTimeout(()=>serial(async()=>{if(await pullNow())await pushNow()}),8000)}
const whoAmI=()=>gm()?'GM':plabel(me());
function queueLog(e){if(!online())return;NET.logs.push(e.secret?{c:e.c,day:e.day,text:e.text,secret:true}:{c:e.c,day:e.day,text:e.text})}

async function pushNow(tries=0){
 if(!online()||(NET.empty&&!NET.seeding))return;
 const rows=collect(),logs=NET.logs.slice(0,40);if(!rows.length&&!logs.length)return;
 if(!NET.gm&&NET.empty)return;
 setStatus('saving');let res;
 try{res=await rpc('hub2_push',{p_campaign:CAMPAIGN_ID,p_rows:rows.map(r=>{const o={k:r.k,id:r.id,base:r.base,gm:r.gm};if(r.del)o.del=true;else o.d=r.d;return o}),p_log:logs,p_who:whoAmI(),p_force:false})}
 catch(e){if(e.server&&/hub2_rows_kind_check/.test(e.message||'')&&!NET.noLore&&rows.some(r=>r.k==='lore')){NET.noLore=true;if(DB.set.loreSeeded&&![...NET.base.keys()].some(k=>k.startsWith('lore:')))DB.set.loreSeeded=false;toast('Lore pages are not saved yet: run v2/supabase/hub2_lore.sql in Supabase once.');return pushNow(tries)}setStatus(e.server?'error':'offline',e);if(!e.server)retryLater();return}
 if(res.gm!==NET.gm)await gmLost(res.gm);
 if(!res.ok){if(tries<4&&await pullNow())return pushNow(tries+1);setStatus('error','Could not save after several tries. Reload the page.');return}
 NET.logs.splice(0,logs.length);NET.seeding=false;NET.empty=false;
 const sent=new Map(rows.map(r=>[r.k+':'+r.id,r]));
 for(const d of res.done){const key=d.k+':'+d.id,r=sent.get(key);if(!r)continue;NET.base.set(key,{rev:d.rev,del:!!r.del,gm:!!r.gm,j:r.j,d:r.del?null:JSON.parse(r.j)})}
 if(res.skipped.length){const ch=new Set();for(const s of res.skipped){const key=s.k+':'+s.id,b=NET.base.get(key);setLocal(s.k,s.id,b&&!b.del?clone(b.d):undefined);ch.add(s.k==='doc'?s.id:s.k)}
  toast(DB.locked?'The hub is locked, so that change was not saved.':'Only the GM can make that change, so it was undone.');afterRemote(ch)}
 saveCacheSoon();setStatus('online');
 if(NET.rt){if(typeof countMsg==='function')countMsg();NET.chan.send({type:'broadcast',event:'changed',payload:{v:APP_VERSION}})}
 if(NET.logs.length||collect().length)schedulePush(50)}

async function pullNow(){
 if(!online())return false;let res;
 try{res=await rpc('hub2_pull',{p_campaign:CAMPAIGN_ID,p_since:NET.since})}catch(e){setStatus(e.server?'error':'offline',e);if(!e.server)retryLater();return false}
 if(res.gm!==NET.gm){await gmLost(res.gm);return pullNow()}
 const wasEmpty=NET.empty;NET.empty=!!res.empty;
 if(wasEmpty&&!res.empty&&!NET.seeding){skeleton();res=await rpc('hub2_pull',{p_campaign:CAMPAIGN_ID,p_since:0})}
 const ch=new Set();
 for(const r of res.rows)applyRemote(r,ch);
 for(const a of res.audit)addAudit(a);pruneHistory();
 NET.since=Math.max(NET.since,res.rev);NET.lastSync=Date.now();
 if(ch.size||res.audit.length){saveCacheSoon();afterRemote(ch)}
 if(NET.empty&&!wasEmpty)render();
 setStatus('online');return true}

function applyRemote(r,ch){const key=r.k+':'+r.id,b=NET.base.get(key),local=getLocal(r.k,r.id),lj=local===undefined?undefined:canon(local);
 let next;
 if(r.del)next=undefined;
 else if(!b||b.del||lj===undefined||lj===b.j||!mayPush({k:r.k,id:r.id,gm:!!r.gm}))next=r.d;
 else next=merge3(b.d,local,r.d);
 NET.base.set(key,{rev:r.rev,del:!!r.del,gm:!!r.gm,d:r.del?null:r.d,j:r.del?null:canon(r.d)});
 if((next===undefined?undefined:canon(next))!==lj){setLocal(r.k,r.id,clone(next));ch.add(r.k==='doc'?r.id:r.k)}}

const histGone=a=>{const n=DB.set&&DB.set.histSeq;return !!n&&a.s!=null&&+a.s<=n};
function pruneHistory(){if(DB.audit.some(histGone))DB.audit=DB.audit.filter(a=>!histGone(a))}
function addAudit(a){if(histGone(a))return;const e=a.c&&DB.audit.find(x=>x.c===a.c);if(e){e.s=a.s;return}
 DB.audit.push({t:a.t,day:a.day??DB.calendar.day,role:a.gm?'gm':'player',who:a.who||'',text:a.text,c:a.c,s:a.s});
 DB.audit.sort((x,y)=>String(y.t).localeCompare(String(x.t)));if(DB.audit.length>1500)DB.audit.length=1500}

/* after someone else's change: rebuild what depends on it, without disturbing typing */
let renderWaiting=false;
function afterRemote(ch){
 if(ch.has('rules')){const r=decodeTerr(DB.territory);if(r){if(frontLive)frontLive=r;else reg=r}terrChanged()}
 if(!NET.gm&&DB.role==='gm')DB.role='player';
 if(DB.me>=DB.players.length)DB.me=0;
 indexSystems();if(DB.missions.length>1)DB.missions.sort(misOrder);
 if(typeof chartReady!=='undefined'&&chartReady){rangeKey='';rebuildRange();updUnplaced();refreshNames();if(route&&!route.fail)route=plotRoute(route.to);refreshPanel();staticDirty=true;req()}
 renderMusic();softRender()}
const misOrder=(a,b)=>String((a.timeline&&a.timeline[0]||{}).real||'').localeCompare(String((b.timeline&&b.timeline[0]||{}).real||''))||String(a.id).localeCompare(String(b.id));
function softRender(){renderHeader();const a=document.activeElement,typing=a&&a.closest&&a.closest('#views')&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&!['checkbox','radio','range','button'].includes(a.type);
 if(typing||!$('dlg').hidden||current==='chart'&&(painting||editMode)){renderWaiting=true;return}renderWaiting=false;render()}
setInterval(()=>{if(renderWaiting)softRender()},1200);
document.addEventListener('focusout',()=>{if(renderWaiting)setTimeout(softRender,60)});

/* ---------- local copy for fast start-up ---------- */
function saveCacheSoon(){clearTimeout(cacheTimer);cacheTimer=setTimeout(saveCache,900)}
function saveCache(){if(!online())return;try{const db={...DB};delete db.role;delete db.me;
 localStorage.setItem(CACHE_KEY,JSON.stringify({v:APP_VERSION,campaign:CAMPAIGN_ID,gm:NET.gm,since:NET.since,empty:NET.empty,logs:NET.logs,base:[...NET.base].map(([k,b])=>[k,b.rev,b.del?1:0,b.gm?1:0,b.j]),db}))}catch(e){}}
function loadCache(){try{const c=JSON.parse(localStorage.getItem(CACHE_KEY));if(!c||c.campaign!==CAMPAIGN_ID||c.gm!==NET.gm||!c.db||!Array.isArray(c.base))return false;
 const d=freshShell();DB={...d,...c.db,role:DB.role,me:DB.me};NET.since=c.since||0;NET.empty=!!c.empty;NET.logs=Array.isArray(c.logs)?c.logs:[];NET.base=new Map(c.base.map(([k,rev,del,g,j])=>[k,{rev,del:!!del,gm:!!g,j,d:j==null?null:JSON.parse(j)}]));
 const r=decodeTerr(DB.territory);if(r)reg=r;return true}catch(e){return false}}

/* an empty campaign of the right shape, filled in by the server */
let shellCache=null;
function freshShell(){if(!shellCache){shellCache=freshDB();shellCache.systems=[];shellCache.lorePages=[];shellCache.missions=[];shellCache.intel=[];shellCache.contacts=[];shellCache.notes=[];shellCache.audit=[];shellCache.unplaced=[];shellCache.lockers=[];shellCache.items=[]}return clone(shellCache)}
function skeleton(){const role=DB.role,meI=DB.me;DB={...freshShell(),role,me:meI};reg=TRACED.slice();NET.base=new Map();NET.since=0;terrChanged();indexSystems()}

/* ---------- GM sign-in ---------- */
async function checkGM(){try{return (await rpc('hub2_is_gm',{p_campaign:CAMPAIGN_ID}))===true}catch(e){return false}}
async function gmLost(g){NET.gm=!!g;if(!g&&DB.role==='gm')DB.role='player';skeleton();savePrefs();render()}
async function signInDlg(){
 const v=await dialog('GM sign in',`<p class="muted">Use the GM account from the live hub.</p><label class="f">Email<input id="gEmail" type="email" autocomplete="username" value="${esc(NET.email)}"></label><label class="f">Password<input id="gPass" type="password" autocomplete="current-password"></label><p id="gErr" class="bad small"></p>`,
  [{label:'Cancel',cls:'alt',value:null},{label:'Sign in',value:()=>{const e=$('gEmail').value.trim(),p=$('gPass').value;if(!e||!p){$('gErr').textContent='Enter the email and password.';return KEEP}
   $('gErr').textContent='Signing in…';NET.client.auth.signInWithPassword({email:e,password:p}).then(async({error})=>{
    if(error){$('gErr').textContent='Sign-in failed: '+error.message;return}
    if(!await checkGM()){$('gErr').textContent='That account is not this campaign’s GM.';await NET.client.auth.signOut();return}
    NET.email=e;closeDlg(true)});return KEEP}}]);
 if(v!==true){render();return}
 await serial(pushNow);NET.gm=true;DB.role='gm';savePrefs();skeleton();setStatus('connecting');render();await serial(pullNow);track();render();toast('Signed in as GM.')}
async function signOut(){await serial(pushNow);try{await NET.client.auth.signOut()}catch(e){}NET.gm=false;DB.role='player';savePrefs();skeleton();render();await serial(pullNow);track();render();toast('Signed out. You are viewing as a player.')}
async function chooseView(v){
 if(v==='gm'){if(!online()){DB.role='gm';persist();return show(current)}if(NET.gm){DB.role='gm';savePrefs();track();return show(current)}return signInDlg()}
 const wasGM=gm();DB.role='player';DB.me=+v;if(wasGM&&typeof setEdit==='function'){if(editMode)setEdit(false);if(painting)setPaint(false)}
 if(online()){savePrefs();track()}else persist();show(current)}

/* ---------- who is online, and newer versions ---------- */
function track(){if(NET.rt&&NET.chan&&typeof countMsg==='function')countMsg();if(NET.rt&&NET.chan)NET.chan.track({who:whoAmI(),gm:gm(),v:APP_VERSION,since:NET.joined,page:typeof current!=='undefined'?current:'',pres:typeof LIVE!=='undefined'&&LIVE.pres?{id:LIVE.pres.id,forced:LIVE.pres.forced}:null}).catch(()=>{})}
function updOnline(){const st=NET.chan?NET.chan.presenceState():{};NET.online=Object.values(st).flat().map(p=>({who:p.who||'Someone',gm:!!p.gm,v:p.v||'',since:p.since||0,page:p.page||''}));
 const top=NET.online.map(p=>p.v).filter(Boolean).sort((a,b)=>verNum(b)-verNum(a))[0];NET.newer=top&&verNum(top)>verNum(APP_VERSION)?top:'';renderNet();if(typeof renderPresBar==='function')renderPresBar()}
function connectRealtime(){NET.joined=Date.now();
 const ch=NET.client.channel('hub2-'+CAMPAIGN_ID,{config:{presence:{key:NET.tab},broadcast:{self:false}}});NET.chan=ch;let t=0;
 ch.on('presence',{event:'sync'},updOnline).on('presence',{event:'join'},updOnline).on('presence',{event:'leave'},updOnline)
  .on('broadcast',{event:'changed'},()=>{clearTimeout(t);t=setTimeout(()=>serial(pullNow),150)});
 if(typeof liveHooks==='function')liveHooks(ch);
 ch.subscribe(s=>{if(NET.chan!==ch)return;if(s==='SUBSCRIBED'){NET.rt=true;RT.retry=0;track();serial(pullNow);renderNet()}else if(s==='CHANNEL_ERROR'||s==='TIMED_OUT'||s==='CLOSED'){NET.rt=false;updOnline();setTimeout(()=>ensureRealtime(),1500)}})}
/* Keeps the live connection alive: if the channel drops (sleep, a background tab, a network blip) it is rebuilt,
   with growing waits between tries, and anything missed meanwhile is pulled in again. */
const RT={retry:0,last:0};
function rtHealthy(){try{return !!(NET.rt&&NET.chan&&NET.chan.state==='joined'&&(!NET.client.realtime||!NET.client.realtime.isConnected||NET.client.realtime.isConnected()))}catch(e){return false}}
function ensureRealtime(force){if(!online()||!NET.client||typeof NET.client.channel!=='function')return;if(rtHealthy())return;
 const now=Date.now(),wait=force?0:Math.min(30000,1500*2**RT.retry);if(now-RT.last<wait)return;RT.last=now;RT.retry++;
 const old=NET.chan;NET.chan=null;NET.rt=false;try{if(old)NET.client.removeChannel(old)}catch(e){}connectRealtime();renderNet()}
setInterval(()=>ensureRealtime(),8000);
window.addEventListener('online',()=>{ensureRealtime(true);serial(pullNow)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&online()){ensureRealtime(true);serial(pullNow)}});

/* ---------- header pill and connection dialog ---------- */
function renderNet(){const b=$('netBtn');if(!b)return;const n=NET.online.length,s=NET.status;
 const txt=!online()?'Local <span class="nl">prototype</span>':s==='connecting'?'Connecting…':s==='offline'?'Offline':s==='error'?'Sync problem':s==='saving'?'Saving…':NET.chan&&!NET.rt?'Reconnecting…':(n||1)+' <span class="nl">online</span>';
 b.dataset.state=!online()?'local':s;$('netTxt').innerHTML=txt;$('verPill').textContent='v'+APP_VERSION+(NET.newer?' · update':'');{const mm=$('mapMakerBtn');if(mm)mm.hidden=!(typeof gm==='function'&&gm())}$('verPill').classList.toggle('warnpill',!!NET.newer);
 const bar=$('setupBar'),broken=online()&&s==='error'&&!NET.base.size;bar.hidden=!(online()&&(NET.empty||broken));
 if(broken)bar.textContent=/hub2_|function/i.test(NET.err)?'The online database is not set up yet: the GM needs to run hub2_setup.sql in Supabase.':'Cannot load the campaign: '+NET.err;
 else if(online()&&NET.empty)bar.innerHTML=NET.gm?'The online campaign is empty. <button class="btn" data-net="setup">Set it up</button>':'The GM has not set up the online campaign yet. You are looking at sample data.'}
function netDialog(){const ago=NET.lastSync?Math.round((Date.now()-NET.lastSync)/1000):null,list=[...NET.online].sort((a,b)=>b.gm-a.gm||a.who.localeCompare(b.who));
 const body=!online()?`<p>This copy is not connected, so it saves in this browser only. ${window.self!==window.top?'Previews inside Claude cannot reach Supabase; the version on GitHub Pages can.':'Supabase could not be loaded.'}</p>`:
  `<dl class="kv"><dt>Status</dt><dd>${esc({online:'Connected',saving:'Saving',connecting:'Connecting',offline:'Offline, retrying',error:'Problem'}[NET.status]||NET.status)}${NET.err?' · '+esc(NET.err):''}</dd><dt>Last update</dt><dd>${ago==null?'—':ago<5?'just now':ago+' s ago'}</dd><dt>Live updates</dt><dd>${NET.rt?'On':'Off (checking every 20 s)'}</dd><dt>You</dt><dd>${esc(whoAmI())}${NET.gm?' · signed in as GM':''}</dd><dt>Version</dt><dd>v${APP_VERSION}${NET.newer?` · <span class="warn">v${esc(NET.newer)} is open on another device. Reload to update.</span>`:''}</dd></dl>
  <h4>Online now (${list.length||1})</h4><div class="list">${(list.length?list:[{who:whoAmI(),gm:gm(),v:APP_VERSION}]).map(p=>`<div class="item" style="--lc:${p.gm?'#a77ad1':'#2f6f80'}">${esc(p.who)}<span class="meta">${p.page&&PAGES[p.page]?' · on '+esc(PAGES[p.page].label):''} · v${esc(p.v||'?')}</span></div>`).join('')}</div>`;
 const acts=[{label:'Close',cls:'alt',value:null}];
 if(online()){acts.unshift({label:'Sync now',cls:'alt',value:'sync'});if(NET.gm)acts.unshift({label:'Sign out of GM',cls:'alt',value:'out'})}
 if(NET.newer)acts.push({label:'Reload now',value:'reload'});
 dialog('Online',body,acts).then(v=>{if(v==='sync')serial(async()=>{await pullNow();await pushNow()}).then(()=>toast('Up to date.'));if(v==='out')signOut();if(v==='reload')location.reload()})}
document.addEventListener('click',e=>{if(e.target.closest('#netBtn,#verPill'))netDialog();const s=e.target.closest('[data-net]');if(s&&s.dataset.net==='setup'){go('gm-settings');openSec.add('online');setTimeout(()=>{render();const d=document.querySelector('[data-sec="online"]');if(d)d.scrollIntoView({block:'start'})},0)}});

/* ---------- bringing in the live v16 hub ---------- */
const LIVE_READS=['traveller_read_v11','traveller_read_v13','traveller_read_v14','traveller_read_v15','traveller_economy_read_v16','traveller_rules_read_v154'];
async function readLiveHub(){const out={};for(const f of LIVE_READS){out[f]=await rpc(f,{p_campaign:CAMPAIGN_ID})}return out}
const normName=s=>String(s||'').toLowerCase().replace(/[^a-z0-9³]+/g,'');
function convertLive(B,db){
 const A=(B.traveller_read_v11||{}).state||{},C=(B.traveller_read_v13||{}).state||{},L=B.traveller_read_v14||{},S=B.traveller_read_v15||{},E=B.traveller_economy_read_v16||{},R=(B.traveller_rules_read_v154||{}).rules||{};
 if(!A.players&&!C.systems)throw new Error('This does not look like a backup of the live hub.');
 const pid=x=>{const m=/(\d+)$/.exec(String(x||''));return m?'p'+m[1]:''},n=(v,d)=>Number.isFinite(+v)&&v!==''&&v!=null?+v:d,report=[];
 if(Array.isArray(A.players)&&A.players.length){db.players=A.players.map((p,k)=>({id:pid(p.playerId)||'p'+(k+1),player:p.playerName||'Player '+(k+1),name:p.name||'Traveller '+(k+1),skill:p.skill||'',level:n(p.level,0),periods:n(p.periods,0),weeks:n(p.weeks,0),credits:n(p.credits,0)}));report.push(db.players.length+' players')}
 if(Array.isArray(A.items)){db.items=A.items.map(x=>({id:String(x.id),name:x.name||'Item',category:x.category||'other',tons:n(x.tons,0),description:x.description||'',...(x.color?{color:x.color}:{}),...(x.good?{good:x.good}:{})}));report.push(db.items.length+' cargo entries')}
 if(Array.isArray(A.notes)){db.notes=A.notes.map(x=>({id:String(x.id),title:x.title||'',body:x.body||'',owner:x.owner==='gm'?'gm':pid(x.owner)||String(x.owner||''),shared:!!x.shared,updated:x.updated||new Date().toISOString(),category:x.category||''}))}
 if(Array.isArray(A.missions)){db.missions=A.missions.map(m=>({id:String(m.id),title:m.title||'Mission',status:STATUSES.includes(m.status)?m.status:'available',priority:m.priority||'Normal',deadline:m.deadline||'',briefing:m.briefing||'',outcome:m.outcome||'',bonusEnabled:!!m.bonusEnabled,bonusCredits:n(m.bonusCredits,0),hex:null,
  timeline:(m.timeline||[]).map(t=>({id:t.id||uid(),status:t.status,date:t.campaignDate||t.date||'',real:t.realTime||t.real||'',corrected:!!t.corrected}))}));report.push(db.missions.length+' missions')}
 db.calendar={start:A.startDate||db.calendar.start,day:n(A.dayOffset,0)};db.locked=!!A.locked;
 const st=db.set;Object.assign(st,{capacity:n(A.capacity,st.capacity),fuelCap:n(A.fuelCapacity,st.fuelCap),jump:n(A.jumpRating,st.jump),foodRate:n(A.foodRate,st.foodRate),minAwake:n(A.minAwake,st.minAwake),npcCrew:n(A.npcCrew,st.npcCrew),salary:n(A.salaryBase,st.salary),
  hullMax:n(C.hull&&C.hull.max,st.hullMax),fuelPrice:n(E.fuel_price,st.fuelPrice),jumpFuel:n(R.jumpFuel,st.jumpFuel),cryoFuel:n(R.cryoFuel,st.cryoFuel),minFactor:n(R.minFactor,st.minFactor),maxFactor:n(R.maxFactor,st.maxFactor),travelBonus:n(R.travelBonus,st.travelBonus),accordLegal:C.accordLegalTrade==='ban'?'ban':'allow'});
 db.fuel=n(A.fuel,db.fuel);db.credits=n(A.shipCredits,db.credits);db.hull=n(C.hull&&C.hull.current,db.hull);
 if(A.permissions)for(const k in A.permissions)if(k in db.perms)db.perms[k]=!!A.permissions[k];
 if(A.categoryLabels)db.cats={...db.cats,...A.categoryLabels};
 db.pay={last:n(A.salaryLastDay,0),accrued:n(A.salaryAccrued,0),paid:Array.isArray(A.salaryPaidMissions)?A.salaryPaidMissions.map(String):[],invoices:Array.isArray(A.salaryInvoices)?A.salaryInvoices:[]};
 if(Array.isArray(C.diplomacy)&&C.diplomacy.length)db.species=C.diplomacy.map(x=>({name:x.name,accord:!!x.accord,disp:n(x.disposition,0),policy:x.tradePolicy||'inherit'}));
 if(Array.isArray(C.encounters))db.encounters=C.encounters.map(x=>({id:String(x.id||uid()),name:x.name||'Encounter',weight:n(x.weight,10),enabled:x.enabled!==false,kharak:!!x.kharak,description:x.description||''}));
 if(Array.isArray(C.ships))db.ships=C.ships.map(x=>({id:String(x.id||uid()),name:x.name||'Ship',strength:n(x.strength,1),weight:n(x.weight,10),enabled:x.enabled!==false,salvage:x.salvage?{min:n(x.salvage.min,.5),max:n(x.salvage.max,2.5),dice:n(x.salvage.dice,2),goods:x.salvage.goods||[],custom:x.salvage.custom||[]}:{min:.5,max:2.5,dice:2,goods:[],custom:[]}}));
 if(C.fleet)db.fleet={...db.fleet,...C.fleet};
 if(Array.isArray(C.systemFolders))db.folders=C.systemFolders.slice();
 let placed=0,waiting=0;
 for(const s of C.systems||[]){const full=normName(s.name),inner=normName((/\(([^)]*)\)/.exec(s.name)||[])[1]),outer=normName(String(s.name).replace(/\(.*?\)/g,''));
  const y=db.systems.find(w=>{const k=normName(w.name);return k===full||k===outer||(inner&&k===inner)});
  const f={uwp:UWP_RE.test(s.uwp||'')?s.uwp:undefined,star:STAR_COL[s.star]?s.star:undefined,gas:!!s.gas,scoop:s.gas?(s.scoop||'normal'):'',note:s.notes||'',rev:s.revealed!==false,relation:s.relation||'',control:s.controlSpecies||'',primary:s.primarySpecies||'',residents:Array.isArray(s.residents)?s.residents:[],disp:n(s.localDisposition,0),market:s.marketAccess||'',strategic:s.strategic||'',folder:s.folder||'',visits:Array.isArray(s.visits)?s.visits:[]};
  for(const k in f)if(f[k]===undefined)delete f[k];
  if(y){Object.assign(y,f);placed++}else{db.unplaced=db.unplaced.filter(u=>normName(u.name)!==full);db.unplaced.push({name:s.name,star:f.star||'G',uwp:f.uwp||'X000000-0',...f});waiting++}}
 const auto=waiting?autoPlace(db):[];
 if(placed+waiting)report.push(`${placed} worlds matched by name${auto.length?`, ${auto.length} new worlds placed (${auto.join(', ')})`:''}${db.unplaced.length?`, ${db.unplaced.length} left to place by hand`:''}`);
 if(Array.isArray(L.lockers))db.lockers=L.lockers.map(x=>({id:String(x.id||uid()),owner:String(x.owner??'communal'),name:x.name||'Item',qty:n(x.qty,1),weight:n(x.weight,0),notes:x.notes||''}));
 if(Array.isArray(L.playlist)){db.music=L.playlist.map(x=>({title:x.title||'Song',path:x.path||'',cover:x.cover||'',visible:x.visible!==false}));report.push(db.music.length+' songs')}
 if(Array.isArray(S.draft))db.salvage.draft=S.draft;if(Array.isArray(S.pending))db.salvage.pending=S.pending;
 const hist=((B.traveller_read_v11||{}).history||[]).map((h,k)=>({c:'v16-'+(h.timestamp||k),t:h.timestamp,day:0,who:h.actor==='Authenticated GM'?'GM':h.actor||'Player',gm:h.actor!=='Player',text:(h.changes||[]).join('; ')||'Change'})).filter(h=>h.t).reverse();
 return {report,hist}}
/* Put imported worlds on the map: in their controlling species' territory, near the ship's
   home world, on the front line for Frontline worlds and in frontier space for Frontier worlds. */
function autoPlace(db){const r=db===DB?reg:(decodeTerr(db.territory)||reg),used=new Set(db.systems.map(y=>y.i)),out=[];
 const home=(db.systems.find(y=>/^teyara/i.test(y.name))||{}).i??db.ship,hostile=k=>!!(db.terr[k]&&db.terr[k].relation==='hostile'),fdl=frontDist(r,hostile);
 for(const w of db.unplaced.slice()){const st=String(w.strategic||'').toLowerCase(),front=st.includes('front')&&!st.includes('frontier'),frontier=st.includes('frontier');
  const own=new Set(db.terr.map((t,k)=>w.control&&t.species===w.control?k:-1).filter(k=>k>=0));let best=-1,bs=1e9;
  for(let i=0;i<N;i++){if(used.has(i))continue;const k=r[i],t=db.terr[k];if(!k||!t||hostile(k))continue;
   if(frontier){if(t.id!=='frontier'&&t.group)continue}else if(own.size&&!own.has(k))continue;
   let sc=hexDist(i,home);if(front)sc=fdl[i]*4+sc*.5;let near=0;for(let d=0;d<6;d++)if(used.has(NB[i*6+d]))near++;sc+=near*1.5;
   if(sc<bs){bs=sc;best=i}}
  if(best<0)continue;const t=db.terr[r[best]]||{};
  const y={i:best,name:w.name,uwp:w.uwp,star:w.star||'G',gas:!!w.gas,scoop:w.gas?(w.scoop||'normal'):'',cap:false,kc:false,lore:true,note:w.note||'',gm:w.gm||'',rev:w.rev!==false,zone:'',base:'Green',folder:w.folder||'',
   relation:w.relation&&w.relation!==t.relation?w.relation:'',control:w.control&&w.control!==t.species?w.control:'',primary:w.primary&&w.primary!==(w.control||t.species)?w.primary:'',residents:w.residents||[],disp:w.disp||0,market:w.market&&w.market!==(t.market||'legal')?w.market:'',strategic:w.strategic||'',visits:w.visits||[]};
  db.systems.push(y);used.add(best);db.unplaced.splice(db.unplaced.indexOf(w),1);out.push(w.name+' at hex '+hexCode(best))}
 return out}
async function installCampaign(db,hist){
 db.role=DB.role;db.me=0;DB=db;if(DB.missions.length>1)DB.missions.sort(misOrder);
 const r=decodeTerr(DB.territory);if(r)reg=r;terrChanged();indexSystems();
 DB.audit=hist.map(h=>({t:h.t,day:h.day,role:h.gm?'gm':'player',who:h.who,text:h.text,c:h.c})).reverse();
 if(online()){NET.seeding=true;for(let k=0;k<hist.length;k+=40)NET.logs.push(...hist.slice(k,k+40).map(h=>({...h})))}
 log('Set up the online campaign');persist();if(online()){await serial(pushNow);await serial(pullNow)}render()}
function newMapDB(){const d=freshDB(),r=TRACED.slice();upgradeAll(d,r);nameHomeworlds(d);d.territory=encodeTerr(r);d.notes=[];d.missions=[];d.audit=[];d.unplaced=d.unplaced||[];return d}
async function importLiveFlow(fromText){
 if(!NET.gm&&online())return toast('Sign in as GM first.');
 let B;if(fromText){const t=await dialog('Import a backup file',`<p class="muted">Open the backup file you saved from the live hub, copy everything in it and paste it here.</p><textarea id="impTxt" placeholder='{"traveller_read_v11": …'></textarea>`,[{label:'Cancel',cls:'alt',value:null},{label:'Import',value:()=>$('impTxt').value}]);if(!t)return;try{B=JSON.parse(t)}catch(e){return toast('That text is not a complete backup file.')}}
 else{toast('Reading the live hub…',true);try{B=await readLiveHub()}catch(e){hideToast();return toast('Could not read the live hub: '+e.message)}hideToast()}
 const db=newMapDB();let res;try{res=convertLive(B,db)}catch(e){return toast(e.message)}
 if(!await confirmDlg('Import the live campaign',`Found ${res.report.join(', ')}${res.hist.length?`, and ${res.hist.length} history entries`:''}.\n\nThis replaces the ${online()?'online':'local'} campaign with the live hub's data on the new star map. The live hub itself is not changed.`,'Import'))return;
 await installCampaign(db,res.hist);toast('Live campaign imported.')}
async function uploadLocalFlow(){if(!await confirmDlg('Upload this campaign',`Upload the campaign shown in this browser (${DB.players.length} players, ${DB.systems.length} worlds, ${DB.missions.length} missions) as the online campaign?`,'Upload'))return;
 NET.seeding=true;log('Uploaded the campaign from a browser');persist();await serial(pushNow);await serial(pullNow);render();toast('Campaign uploaded.')}
async function refetchFlow(){await serial(pushNow);skeleton();render();await serial(pullNow);toast('Fresh copy loaded from the server.')}
function onlineSectionHTML(){
 if(!online())return `<p class="muted">This copy is a local prototype and saves only in this browser. Open the site on GitHub Pages to play online. You can still import the live hub from a pasted backup file.</p><div class="acts"><button class="alt" data-act="impFile">Import a live-hub backup file</button></div>`;
 const rows=NET.base.size,worlds=[...NET.base.keys()].filter(k=>k.startsWith('world:')).length;
 return `<dl class="kv"><dt>Connection</dt><dd>${esc(NET.status)}${NET.rt?' · live updates on':''}</dd><dt>Signed in</dt><dd>${NET.gm?'GM'+(NET.email?' ('+esc(NET.email)+')':''):'No'}</dd><dt>Stored online</dt><dd>${NET.empty?'Nothing yet':`${rows} records, ${worlds} worlds`}</dd><dt>Version</dt><dd>v${APP_VERSION}</dd></dl>
 ${NET.empty?'<p class="warn">The online campaign is empty. Import your live campaign, or upload what this browser shows.</p>':''}
 <div class="acts"><button data-act="impLive">Import from the live hub</button><button class="alt" data-act="impFile">Import a backup file</button>${NET.empty?'<button class="alt" data-act="upLocal">Upload this browser’s campaign</button>':''}<button class="alt" data-act="refetch">Reload from server</button><button class="alt" data-act="gmOut">Sign out of GM</button></div>
 <p class="note">Importing reads the live v16 hub (it is not changed) and places its worlds on the new map by name. Worlds it cannot match wait under “Worlds to place” on the star chart.</p>`}

/* ---------- start-up ---------- */
function bootLocal(){NET.mode='local';DB=loadDB();reg=decodeTerr(DB.territory)||TRACED.slice();
 {const notes=upgradeAll(DB,reg);if(nameHomeworlds(DB))notes.push('gave the homeworlds their names');if(notes.length&&DB.audit.length)log('Map updated: '+notes.join('; '));if(notes.length)persist()}}
async function bootOnline(){NET.mode='online';NET.status='connecting';
 NET.client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true},realtime:{worker:true,heartbeatIntervalMs:20000}});
 const p=loadPrefs();DB={...freshShell(),role:'player',me:+p.me||0};if(p.music)MUSIC.pref={...MUSIC.pref,...p.music};
 let session=null;try{session=(await NET.client.auth.getSession()).data.session}catch(e){}
 if(session){NET.email=session.user&&session.user.email||'';NET.uid=session.user&&session.user.id||'';NET.gm=await checkGM()}
 if(NET.gm&&p.role==='gm')DB.role='gm';
 if(!loadCache())skeleton();
 NET.client.auth.onAuthStateChange((ev,s)=>{if(ev==='SIGNED_OUT'&&NET.gm){NET.gm=false;gmLost(false).then(()=>serial(pullNow))}});
 return true}
async function afterBoot(){if(!online())return;
 await serial(pullNow);
 if(NET.empty&&NET.gm){const local=loadDB();if(local&&local.systems&&local.systems.length){local.role='gm';local.me=DB.me;DB=local;reg=decodeTerr(DB.territory)||TRACED.slice();upgradeAll(DB,reg);indexSystems();terrChanged()}}
 if(NET.empty&&!NET.gm){const s=freshDB();s.role='player';s.me=DB.me;DB=s;reg=TRACED.slice();upgradeAll(DB,reg);indexSystems();terrChanged()}
 if(NET.gm&&!NET.empty&&nameHomeworlds(DB)){indexSystems();log('Gave the homeworlds their names');persist()}
 render();connectRealtime();schedulePush(500);
 setInterval(()=>{if(document.visibilityState==='visible'&&Date.now()-NET.lastSync>(NET.rt?45000:20000))serial(pullNow)},5000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')serial(pullNow)});
 addEventListener('online',()=>serial(async()=>{await pullNow();await pushNow()}));
 addEventListener('beforeunload',e=>{if(collect().length&&!NET.empty){e.preventDefault();e.returnValue=''}})}
const canGoOnline=()=>!!(window.supabase&&window.supabase.createClient)&&window.self===window.top&&!/[?&]local\b/.test(location.search);

/* ---------- campaign soundtrack (files live in the repository's music folder) ---------- */
const MUSIC={pref:{vol:.6,open:false,song:0,shuffle:false,repeat:'off'},audio:null,played:[],queue:null};
/* a short list that plays in order on repeat (the character builder's species songs), until the
   person picks another song, skips, or the list is cleared; then the normal soundtrack carries on */
function musicQueue(songs,label){if(!songs||!songs.length){MUSIC.queue=null;renderMusic();return}MUSIC.queue={songs,label:label||'',i:0};musicQPlay()}
function musicQPlay(){const q=MUSIC.queue;if(!q)return;const s=q.songs[q.i%q.songs.length],k=musicList().indexOf(s);
 if(k>=0)return musicGo(k,true,true);const a=aud();a.src=new URL(musicSrc(s.path),location.href).href;a.play().catch(()=>{});renderMusic()}
function aud(){if(!MUSIC.audio){const a=MUSIC.audio=new Audio();a.preload='none';a.addEventListener('ended',musicEnded);a.addEventListener('play',renderMusic);a.addEventListener('pause',renderMusic)}return MUSIC.audio}
const musicList=()=>(DB.music||[]).filter(s=>s.path&&(gm()||s.visible!==false));
function musicSrc(p){if(/^(https?:)?\/\//.test(p)||p.startsWith('/'))return p;return (location.pathname.includes('/v2/')?'../':'')+p}
function renderMusic(){const box=$('music'),btn=$('musicBtn');if(!box)return;const list=musicList(),a=MUSIC.audio;btn.hidden=!list.length;
 if(!list.length){box.hidden=true;if(a)a.pause();return}
 box.hidden=!MUSIC.pref.open;btn.classList.toggle('on',!!(a&&!a.paused));
 if(MUSIC.pref.open){const r=btn.getBoundingClientRect();box.style.top=Math.round(r.bottom+6)+'px'}
 const k=Math.min(MUSIC.pref.song||0,list.length-1),s=list[k],playing=a&&!a.paused;
 const q=MUSIC.queue,qs=q&&q.songs[q.i%q.songs.length];$('mNow').textContent=playing?'♪ '+(q?qs.title+' ('+q.label+', on repeat)':s.title):'Campaign soundtrack';
 let opts='',era=null;list.forEach((x,i)=>{const e=x.era||'';if(e!==era){if(era!==null&&era)opts+='</optgroup>';if(e)opts+=`<optgroup label="${esc(e)}">`;era=e}opts+=`<option value="${i}">${esc(x.title)}</option>`});if(era)opts+='</optgroup>';if($('mSel').innerHTML!==opts)$('mSel').innerHTML=opts;$('mSel').value=String(k);
 $('mPlay').textContent=playing?'❚❚':'▶';const rp=MUSIC.pref.repeat||'off';$('mShuf').innerHTML=icon('shuffle');$('mShuf').setAttribute('aria-pressed',String(!!MUSIC.pref.shuffle));$('mShuf').title='Shuffle: '+(MUSIC.pref.shuffle?'on':'off');
 $('mRep').innerHTML=icon('repeat')+(rp==='one'?'<b>1</b>':'');$('mRep').setAttribute('aria-pressed',String(rp!=='off'));$('mRep').title='Repeat: '+{off:'off',all:'whole playlist',one:'this song'}[rp];$('mRep').setAttribute('aria-label',$('mRep').title);$('mVol').value=MUSIC.pref.vol;$('mVol').style.setProperty('--f',MUSIC.pref.vol);if(a)a.volume=MUSIC.pref.vol}
/* what plays next: the same song (repeat one), a random one not heard lately (shuffle), or the
   next in the list, stopping after the last unless the whole playlist repeats */
function musicNext(dir){const n=musicList().length,cur=MUSIC.pref.song||0;if(n<2)return cur;
 if(MUSIC.pref.shuffle&&dir>0){const recent=MUSIC.played.slice(-Math.floor(n/2)),pool=[...Array(n).keys()].filter(k=>k!==cur&&!recent.includes(k));const from=pool.length?pool:[...Array(n).keys()].filter(k=>k!==cur);return from[(Math.random()*from.length)|0]}
 if(MUSIC.pref.shuffle&&dir<0&&MUSIC.played.length>1){MUSIC.played.pop();return MUSIC.played.pop()}
 return (cur+dir+n)%n}
function musicEnded(){if(MUSIC.queue){MUSIC.queue.i=(MUSIC.queue.i+1)%MUSIC.queue.songs.length;return musicQPlay()}const n=musicList().length,cur=MUSIC.pref.song||0,rep=MUSIC.pref.repeat;
 if(rep==='one'){const a=aud();a.currentTime=0;a.play().catch(()=>{});return}
 if(!MUSIC.pref.shuffle&&cur>=n-1&&rep!=='all'){renderMusic();return}
 musicGo(musicNext(1),true)}
function musicGo(k,play,fromQ){if(!fromQ)MUSIC.queue=null;const list=musicList();if(!list.length)return;k=(k+list.length)%list.length;MUSIC.pref.song=k;const a=aud(),src=new URL(musicSrc(list[k].path),location.href).href;
 if(a.src!==src){a.src=src;MUSIC.played.push(k);if(MUSIC.played.length>50)MUSIC.played.shift()}if(play)a.play().catch(()=>toast('This song could not be played. Check its path in GM Settings.'));savePrefs();renderMusic()}
document.addEventListener('click',e=>{const t=e.target.closest('#music [data-m],#musicBtn');if(!t)return;const m=t.dataset.m,a=aud();
 if(m==='toggle'){MUSIC.pref.open=!MUSIC.pref.open;savePrefs();renderMusic()}
 if(m==='play'){if(a.paused&&MUSIC.queue&&a.src){a.play().catch(()=>{});renderMusic()}else if(a.paused)musicGo(MUSIC.pref.song||0,true);else{a.pause();renderMusic()}}
 if(m==='prev')musicGo(musicNext(-1),!a.paused);if(m==='next')musicGo(musicNext(1),!a.paused);
 if(m==='shuffle'){MUSIC.pref.shuffle=!MUSIC.pref.shuffle;savePrefs();renderMusic()}
 if(m==='repeat'){MUSIC.pref.repeat={off:'all',all:'one',one:'off'}[MUSIC.pref.repeat||'off'];savePrefs();renderMusic()}});
document.addEventListener('change',e=>{if(e.target.id==='mSel')musicGo(+e.target.value,true)});
document.addEventListener('input',e=>{if(e.target.id==='mVol'){MUSIC.pref.vol=+e.target.value;e.target.style.setProperty('--f',MUSIC.pref.vol);if(MUSIC.audio)MUSIC.audio.volume=MUSIC.pref.vol;savePrefs()}});

/* ---------- automatic backups (made by the GitHub job, locked with the GM's passphrase) ---------- */
async function decryptBackup(box,pass){const u=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:u(box.salt),iterations:box.iter,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['decrypt']);
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u(box.iv)},key,u(box.data))))}
function dbFromRows(rows){const d=freshShell();for(const r of rows){if(r.del||!r.d)continue;if(r.k==='doc'){for(const k of DOC_KEYS[r.id]||[])if(k in r.d)d[k]=clone(r.d[k])}else{const K=KINDS[r.k];if(!K)continue;const x=clone(r.d);if(r.k==='world')x.i=+r.id;(d[K.arr]=d[K.arr]||[]).push(x)}}
 if(d.missions.length>1)d.missions.sort(misOrder);return d}
/* The soundtrack follows music/playlist.json in the repository: its songs come first, in its order, and are added
   automatically; songs the GM added by hand stay after them. Runs once per visit when the GM's data has loaded. */
const songKey=p=>decodeURIComponent(String(p||'')).toLowerCase().replace(/^\.?\/+/,'').trim();
async function syncPlaylist(){if(!gm())return;let pl;try{const r=await fetch(musicSrc('music/playlist.json'),{cache:'no-cache'});if(!r.ok)return;pl=await r.json()}catch(e){return}
 const songs=(pl&&pl.songs||[]).filter(s=>s&&s.file&&s.title);if(!songs.length)return;
 const cur=DB.music||[],used=new Set(),out=[];
 for(const s of songs){const k=songKey(s.file),ex=cur.find(m=>songKey(m.path)===k);if(ex)used.add(ex);out.push({title:ex&&ex.titleSet?ex.title:s.title,path:s.file,...(s.era?{era:String(s.era).slice(0,40)}:{}),cover:ex?ex.cover||'':'',visible:ex?ex.visible!==false:true,...(ex&&ex.titleSet?{titleSet:true}:{})})}
 for(const m of cur)if(!used.has(m)&&!out.some(o=>songKey(o.path)===songKey(m.path)))out.push(m);
 if(JSON.stringify(out)===JSON.stringify(cur))return;const added=out.filter(o=>!cur.some(m=>songKey(m.path)===songKey(o.path))).length;
 DB.music=out;commit(added?`Added ${added} song${added>1?'s':''} from the playlist and put the soundtrack in order`:'Put the soundtrack in playlist order');if(typeof renderMusic==='function')renderMusic()}
let playlistDone=false;setInterval(()=>{if(playlistDone||!gm())return;if(online()&&!(NET.since>0))return;playlistDone=true;syncPlaylist();mergeFood();if(typeof seedLore==='function')seedLore();if(typeof seedOccupied==='function')seedOccupied()},2000);
/* gathered and looted food used to keep its own name (Fish, Fresh meat, Foraged food); it is all just Food now */
const OLD_FOOD=['Foraged food','Fish','Fresh meat'];
function mergeFood(){if(!gm()||DB.locked)return;const old=DB.items.filter(x=>x.category==='food'&&OLD_FOOD.includes(x.name));if(!old.length)return;
 const t=roundT(old.reduce((a,x)=>a+(+x.tons||0),0));let f=DB.items.find(x=>x.category==='food'&&x.name==='Food');
 if(f){f.tons=roundT(f.tons+t);DB.items=DB.items.filter(x=>!old.includes(x))}else{f=old[0];f.name='Food';f.tons=t;DB.items=DB.items.filter(x=>x===f||!old.includes(x))}
 commit(`Combined ${old.map(x=>x.name).join(', ')} into Food (${fmt(t)} t)`)}
