/* Campaign data, saving, permissions, change history, dialogs and page routing. */
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>String(Math.round((+n||0)*100)/100);
const money=n=>'Cr'+Math.round(+n||0).toLocaleString('en-US');
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4);
const RM=matchMedia('(prefers-reduced-motion: reduce)');
const KEY='traveller-hub-prototype-v1';
const PLAYER_NAMES=['Jay','Joe','Dan','Matt','Paul'];
const DIPLO_DEFAULT=[['Human',false,0,'allow'],['Hocek',false,0,'allow'],['Avari',false,0,'allow'],['Dorrak',true,0,'inherit'],['Selyri',true,0,'inherit'],['Veyrin',true,0,'inherit'],['Ilyr',true,0,'inherit'],['Talarin',true,0,'inherit'],['Nimiri',true,0,'inherit'],['Serathi',true,0,'inherit'],['Qesh',true,0,'inherit'],['Othari',true,0,'inherit'],['Velkari',true,0,'inherit'],['Kharak',false,0,'ban']].map(([name,accord,disp,policy])=>({name,accord,disp,policy}));
const PERMS={vehicleUse:'Damage, repair and deploy vehicles',ammoUse:'Fire, load and unload ship ammunition',cargoEdit:'Add, edit or remove ordinary cargo',upgradesEdit:'Install or remove ship components',arrangeDeck:'Move and turn ship components on the cargo deck',suppliesEdit:'Set fuel tank contents',refuelShip:'Purchase ship fuel',creditAdjust:'Deposit or withdraw ship credits',creditPayout:'Distribute ship credits to crew',sellTrade:'Sell trade goods',scoopFuel:'Scoop fuel',repairShip:'Confirm repairs and use spare parts',applyJourney:'Apply journeys and deduct supplies',advanceTime:'Advance personal studies',studyEdit:'Edit own personal studies',systemsEdit:'Edit the ship systems blueprint',gatherRes:'Sweep, survey and gather resources in a system',loreAdd:'Add lore pages and edit their own',powerSwitch:'Turn ship systems on and off in the Power section',crewDamage:'Apply and heal characteristic damage on the Crew page',shipDamage:'Apply hull and shield damage and record critical hits',salvageTake:'Choose and take salvage after a fight',moveShip:'Move the ship on the star chart and record visits',shipRestore:'Repair hull and shields by hand and clear critical hits',payCrew:'Pay the crew their military wages',mapPins:'Place, move and remove mission pins on the star chart',systemsAdd:'Add and edit star systems (not hide or reveal them)',enemyDamage:'Damage enemy ships and record their critical hits during a fight',missionsEdit:'Add, edit, pin and delete missions',intelEdit:'Add and edit intel and contacts (not GM notes or drafts)',timelineEdit:'Add and edit campaign timeline events'};
/* how the Permissions page groups them */
const PERM_GROUPS=[['Ship',['cargoEdit','upgradesEdit','arrangeDeck','systemsEdit','powerSwitch','ammoUse','vehicleUse']],['Damage and repairs',['shipDamage','shipRestore','repairShip','crewDamage']],['Money and supplies',['creditAdjust','creditPayout','payCrew','sellTrade','suppliesEdit','refuelShip','scoopFuel']],['Travel and exploration',['applyJourney','moveShip','gatherRes','mapPins','systemsAdd']],['Crew and time',['advanceTime','studyEdit']],['Combat',['salvageTake','enemyDamage']],['Missions, intel and lore',['missionsEdit','intelEdit','timelineEdit','loreAdd']]];
const STATUSES=['hidden','available','active','completed','failed'];
const STATUS_LABEL={hidden:'Hidden (GM only)',available:'Available',active:'Active',completed:'Completed',failed:'Failed'};

function sampleMissions(systems,start){const T=systems.find(s=>s.name==='Teyara'),pi=systems.find(s=>s.name==='Pi³ Orionis'),k=systems.find(s=>s.kc);let d=hexAt(560,760);if(systems.some(s=>s.i===d))d=NB[d*6+1];
 const m=(id,title,status,priority,briefing,hex)=>({id,title,status,priority,deadline:'',briefing,outcome:'',bonusEnabled:false,bonusCredits:0,hex,timeline:[{id:uid(),status,date:start,real:new Date().toISOString(),corrected:false}]});
 return [m('m1','Search the Teyara wreckage','active','High','Sweep the battlefield for survivors in escape pods and recoverable Kharak technology before the salvage fleets arrive.',T?T.i:null),
  m('m2','Kharak supply cache','active','Normal','Long-range sensors report a Kharak resupply point in deep space behind their lines. Scout it, then decide whether to raid it.',d),
  m('m3','Courier run to Pi³ Orionis','available','Low','Carry sealed battle reports to the joint Human-Hocek command.',pi?pi.i:null),
  m('m4','Reconnaissance of the Kharak homeworld','hidden','High','GM-only. Players cannot see this until you change its status.',k?k.i:null)]}
/* Territory types. Worlds follow their territory's rules unless a world sets its own value. */
const GROUP_OF_REALM=['','Accord','Human-Hocek Pact','Kharak Empire'];
function defaultTerr(){return REG.map(R=>({id:R.id,name:R.name,desc:R.who||'',group:GROUP_OF_REALM[R.realm],fill:R.fill||'',species:R.sp,relation:R.realm===3?'hostile':(R.realm===2||R.id==='avari')?'friendly':'neutral',market:'legal',strategic:'',zone:'',
 label:R.label?{x:R.label[0],y:R.label[1],text:R.label[2],size:R.label[3],rot:R.label[4]||0}:null,showLabel:!!R.label||['serathi','othari','qesh','velkari'].includes(R.id)}))}
const T=i=>DB.terr[reg[i]]||DB.terr[0];
const hostileK=k=>!!(DB.terr[k]&&DB.terr[k].relation==='hostile');
const wRel=y=>y.relation||T(y.i).relation||'neutral';
const wCtl=y=>y.control||T(y.i).species||'Independent';
const wPri=y=>y.primary||wCtl(y);
const wMkt=y=>y.market||T(y.i).market||'legal';
const autoStr=y=>y.cap?'Core':!T(y.i).group?'Frontier':fd[y.i]<=3?'Frontline':'Interior';
const wStr=y=>y.strategic||T(y.i).strategic||autoStr(y);
/* world tags: DB.set.worldTags [{id,name,color,desc,gm}]; a territory type can give tags to every world in it (t.tags),
   a world adds its own (y.tags) or switches a territory's tag off for itself (y.tagsOff) */
const WTAG_DEFAULTS=[{id:'kocc',name:'Kharak-occupied',color:'#e4232d',desc:'A world with its own people that the Kharak conquered and now hold by force.'},{id:'kcol',name:'Kharak colony',color:'#9b2a2f',desc:'A world the Kharak settled when it was empty.'}];
const wTagDefs=()=>Array.isArray(DB.set&&DB.set.worldTags)?DB.set.worldTags:WTAG_DEFAULTS;
const wTagDef=id=>wTagDefs().find(x=>x.id===id);
function wTags(y){const t=T(y.i),off=y.tagsOff||[],ids=[...new Set([...(t.tags||[]).filter(x=>!off.includes(x)),...(y.tags||[])])];return ids.map(wTagDef).filter(d=>d&&(gm()||!d.gm))}
const wTagPill=d=>`<span class="pill wtag" style="border-color:${esc(d.color||'#8aa')};color:${esc(d.color||'#cde')}" title="${esc(d.desc||'')}">${esc(d.name)}</span>`;
/* once, for the GM: the world tags and a Kharak-occupied territory type */
function seedOccupied(){if(!gm()||!DB.set||DB.set.seedOcc)return;if(!Array.isArray(DB.set.worldTags))DB.set.worldTags=WTAG_DEFAULTS.map(x=>({...x}));
 const kh=DB.terr.find(t=>t.id==='kharak');if(kh&&!kh.tags)kh.tags=['kcol'];
 if(!DB.terr.some(t=>t.occupied))DB.terr.push({id:'kocc',name:'Kharak-occupied space',desc:'Conquered worlds under Kharak rule',group:kh?kh.group:'',fill:'rgba(150,18,26,.34)',species:'Kharak',relation:'hostile',market:'restricted',strategic:'Occupied',zone:'',label:null,showLabel:false,occupied:true,tags:['kocc']});
 DB.set.seedOcc=true;if(typeof terrChanged==='function')terrChanged();commit('Added the Kharak-occupied territory type and world tags',true)}
function upgradeAll(db,regArr){const notes=[];if((db.mapV||0)<2){const n=upgradeMap(db,regArr);notes.push(`added Serathi, Othari, Qesh and Velkari space with ${n} worlds`)}if((db.mapV||0)<3)inheritClean(db);for(let i=0;i<N;i++)if(regArr[i]>=db.terr.length)regArr[i]=0;if((db.mapV||0)<4){const n=accordLayout(db,regArr);notes.push(`redrew Accord space as compact cores with shared space and a frontier, ${n} frontier worlds added`)}return notes}
function inheritClean(db){for(const y of db.systems){const t=db.terr[reg[y.i]]||db.terr[0];if(y.relation===t.relation)y.relation='';if(y.control===t.species)y.control='';if(y.primary===(y.control||t.species))y.primary='';if(y.market===(t.market||'legal'))y.market='';if(['Core','Frontier','Frontline','Interior'].includes(y.strategic))y.strategic=''}db.mapV=3}
const DEFAULT_PERMS={vehicleUse:true,ammoUse:true,cargoEdit:true,upgradesEdit:false,arrangeDeck:true,suppliesEdit:false,refuelShip:false,creditAdjust:false,creditPayout:false,sellTrade:false,scoopFuel:false,repairShip:false,applyJourney:false,advanceTime:false,studyEdit:true,systemsEdit:false,gatherRes:true,loreAdd:false,powerSwitch:true,crewDamage:false,shipDamage:false,salvageTake:false,moveShip:false,shipRestore:false,payCrew:false,mapPins:false,systemsAdd:false,enemyDamage:false,missionsEdit:false,intelEdit:false,timelineEdit:false};
function freshDB(){const w=generateWorlds(),start='2264-06-17';return {v:1,lorePages:[],crits:[],mapV:2,terr:defaultTerr(),role:'player',me:0,
 calendar:{start,day:0},locked:false,
 players:PLAYER_NAMES.map((n,i)=>({id:'p'+(i+1),player:n,name:'Traveller '+(i+1),skill:i===0?'Engineering':'',level:0,periods:0,weeks:i===0?6:0,credits:0})),
 set:{encSweep:5,encGather:15,encScoop:10,capacity:50,fuelCap:100,jump:4,hullMax:100,foodRate:.1,minAwake:1,npcCrew:0,jumpFuel:4,jumpBase:2,cryoFuel:1,minFactor:.5,maxFactor:2,travelBonus:10,fuelPrice:500,salary:0,accordLegal:'allow'},
 fuel:100,hull:100,credits:0,
 items:[{id:'i1',name:'Fighter dock',category:'upgrade',tons:9,description:'A dedicated docking facility for a fighter.'},{id:'i5',name:'Fuel refiner',category:'upgrade',tons:2,description:'Refines collected fuel for shipboard use.'},{id:'i6',name:'Drone fabricator',category:'upgrade',tons:3,description:'Fabricates and services deployable drones.'},{id:'i2',name:'Recovered salvage',category:'loot',tons:8,description:''},{id:'i7',name:'Advanced Weapons',category:'loot',tons:3,description:'Kharak weapon crates recovered at Teyara.'},{id:'i3',name:'Food',category:'food',tons:5,description:''},{id:'i4',name:'Repair parts',category:'repair',tons:7,description:''}],
 cats:{loot:'Loot / trade goods',food:'Food',repair:'Repair parts',upgrade:'Ship component (installed)',spare:'Spare ship part',vehicle:'Vehicle',other:'Other'},
 perms:{...DEFAULT_PERMS},
 lockers:[{id:uid(),owner:'communal',name:'Vacc suit',qty:4,weight:8,notes:'Standard issue'},{id:uid(),owner:'0',name:'Medkit',qty:1,weight:1.5,notes:''}],
 missions:sampleMissions(w.systems,start),notes:[],
 systems:w.systems,folders:[],territory:'',ship:w.ship,unplaced:[],species:DIPLO_DEFAULT.map(x=>({...x})),
 encounters:[{id:'patrol',name:'Kharak patrol',weight:30,enabled:true,kharak:true,description:''},{id:'merchant',name:'Merchant vessel',weight:25,enabled:true,kharak:false,description:''},{id:'distress',name:'Distress signal',weight:20,enabled:true,kharak:false,description:''},{id:'derelict',name:'Derelict ship',weight:15,enabled:true,kharak:false,description:''},{id:'contact',name:'Unusual sensor contact',weight:10,enabled:true,kharak:false,description:''}],
 ships:[{id:'fighter',name:'Fighter',strength:1,weight:40,enabled:true,salvage:{min:.5,max:2.5,dice:2,goods:[],custom:[]}},{id:'corvette',name:'Corvette',strength:2,weight:30,enabled:true,salvage:{min:1,max:5,dice:2,goods:[{name:'Advanced Weapons',chance:30,min:1,max:3}],custom:[]}},{id:'cruiser',name:'Cruiser',strength:3,weight:20,enabled:true,salvage:{min:3,max:12,dice:3,goods:[{name:'Advanced Machine Parts',chance:40,min:1,max:4}],custom:[{name:'Kharak data core',chance:10,min:1,max:1,weight:2}]}}],
 fleet:{median:7,width:2,bonus:10,soft:5,decay:.65,hard:10},
 salvage:{draft:[],pending:[],groups:[{id:'g1',ship:'fighter',count:1}]},
 pay:{last:0,accrued:0,paid:[],invoices:[]},
 scoop:{world:'',attempts:0,fuel:0,hours:0,events:[],ended:false},
 quote:null,icons:[],chars:[],cb:{},cpx:{},parts:[],shop:{},ammoStore:{},shipRolls:[],srState:{},shipCosts:null,lore:clone(LORE_DEFAULT),front:[],travelLog:[],encLog:[],combat:null,gmEvents:[],intel:[],contacts:[],
 travel:{dest:-1,parsecs:7,eff:0,crew:5,sleepers:[],advance:true},
 audit:[]}}

let DB;
function loadDB(){let s=null;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 const d=freshDB();if(!s||s.v!==1||!Array.isArray(s.systems))return d;
 return {...d,...s,mapV:s.mapV,terr:Array.isArray(s.terr)&&s.terr.length?s.terr:d.terr,set:{...d.set,...(s.set||{})},perms:{...d.perms,...(s.perms||{})},cats:{...d.cats,...(s.cats||{})},calendar:{...d.calendar,...(s.calendar||{})},pay:{...d.pay,...(s.pay||{})},scoop:{...d.scoop,...(s.scoop||{})},travel:{...d.travel,...(s.travel||{})},salvage:{...d.salvage,...(s.salvage||{})},fleet:{...d.fleet,...(s.fleet||{})}}}
function encodeTerr(a){let s='';for(let i=0;i<N;i++)s+=String.fromCharCode(48+a[i]);return 'ACT2:'+COLS+'x'+ROWS+':'+s}
function decodeTerr(t){const m=/^ACT([12]):(\d+)x(\d+):(.+)$/.exec(String(t||'').trim());if(!m||+m[2]!==COLS||+m[3]!==ROWS||m[4].length!==N)return null;const base=m[1]==='1'?65:48,a=new Uint8Array(N);for(let i=0;i<N;i++){const v=m[4].charCodeAt(i)-base;if(v<0||v>74)return null;a[i]=v}return a}
let storageWarned=false;
function persist(){DB.territory=encodeTerr(typeof frontLive!=='undefined'&&frontLive?frontLive:reg);if(typeof online==='function'&&online()){saveCacheSoon();schedulePush();return}try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){if(!storageWarned){storageWarned=true;toast('This browser would not save the campaign. Use GM Settings to copy a backup.')}}}

/* roles and permissions */
const gm=()=>DB.role==='gm';
const gmOK=()=>gm()&&!DB.locked;
const can=p=>!DB.locked&&(gm()||!!(DB.perms[p]??DEFAULT_PERMS[p]));
/* class for a control players only see with permission p (elements with class gm are hidden from players) */
const gmc=p=>can(p)&&!gm()?'':' gm';
const me=()=>DB.players[DB.me]||DB.players[0];
const plabel=p=>(p.player||'Player')+' — '+p.name;
/* fuel burned every time the drive powers up, on top of the fuel per parsec */
const jumpBase=()=>{const v=+DB.set.jumpBase;return Number.isFinite(v)&&DB.set.jumpBase!==''&&DB.set.jumpBase!=null?v:2};
const crewAboard=()=>DB.players.length+DB.set.npcCrew;

/* calendar */
function dateOf(day,start){const d=new Date((start||DB.calendar.start)+'T12:00:00Z');if(!isFinite(d))return 'Day '+day;d.setUTCDate(d.getUTCDate()+(+day||0));return d.toISOString().slice(0,10)}
const today=()=>dateOf(DB.calendar.day);
function longDate(day,start){const d=new Date(dateOf(day,start)+'T12:00:00Z');return isFinite(d)?d.toLocaleDateString('en-US',{timeZone:'UTC',year:'numeric',month:'long',day:'numeric'}):'Day '+day}

/* change history */
function log(text,secret){const e={t:new Date().toISOString(),day:DB.calendar.day,role:DB.role,who:gm()?'GM':plabel(me()),text,c:uid()};if(secret&&gm())e.secret=true;DB.audit.unshift(e);if(DB.audit.length>1500)DB.audit.length=1500;if(typeof queueLog==='function')queueLog(e)}
function commit(text,secret){if(text)log(text,secret);persist();render()}

/* toast and dialogs (the page frame blocks the browser's own confirm and prompt) */
let toastTimer=0,toastCancel=null;
function toast(msg,sticky,onCancel){$('toastMsg').textContent=msg;toastCancel=onCancel||null;$('toastX').hidden=!onCancel;$('toast').hidden=false;clearTimeout(toastTimer);if(!sticky)toastTimer=setTimeout(()=>{$('toast').hidden=true},3600)}
function hideToast(){$('toast').hidden=true;toastCancel=null}
$('toastX').onclick=()=>{const f=toastCancel;hideToast();if(f)f()};
let dlgResolve=null,dlgReturn=null;const KEEP=Symbol('keep');
function dialog(title,body,buttons){return new Promise(res=>{if(dlgResolve)dlgResolve(null);dlgResolve=res;dlgReturn=document.activeElement;$('dlgTitle').textContent=title;$('dlgBody').innerHTML=body;
 $('dlgActs').innerHTML=buttons.map((b,k)=>`<button data-k="${k}" class="${b.cls||''}">${esc(b.label)}</button>`).join('');
 $('dlgActs').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;const def=buttons[+b.dataset.k],v=typeof def.value==='function'?def.value():def.value;if(v!==KEEP)closeDlg(v)};
 $('dlg').hidden=false;const f=$('dlgBody').querySelector('input,textarea,select')||$('dlgActs').querySelector('button:last-child');if(f)f.focus()})}
function closeDlg(v){$('dlg').hidden=true;const r=dlgResolve;dlgResolve=null;if(r)r(v);if(dlgReturn&&dlgReturn.focus)try{dlgReturn.focus()}catch(e){}}
$('dlg').addEventListener('click',e=>{if(e.target===$('dlg'))closeDlg(null)});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dlg').hidden)closeDlg(null)});
const confirmDlg=(title,text,ok='Confirm',danger)=>dialog(title,`<p>${esc(text).replace(/\n/g,'<br>')}</p>`,[{label:'Cancel',cls:'alt',value:false},{label:ok,cls:danger?'danger':'',value:true}]);
const textDlg=(title,label,value='',type='text')=>dialog(title,`<label class="f">${esc(label)}<input id="dlgIn" type="${type}" value="${esc(value)}"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>$('dlgIn').value}]);
function copyDlg(title,text,note){return dialog(title,`${note?`<p class="muted">${esc(note)}</p>`:''}<textarea id="dlgTxt" readonly>${esc(text)}</textarea><p id="dlgStat" class="good small"></p>`,[{label:'Close',cls:'alt',value:null},{label:'Copy',value:()=>{copyText($('dlgTxt'));return KEEP}}]).then(()=>{})}
function copyText(ta){navigator.clipboard.writeText(ta.value).then(()=>toast('Copied.'),()=>{ta.select();toast('Copy was blocked here. The text is selected, so copy it by hand.')})}

/* pages and routing */
const GROUPS=[{id:'ship',label:'Ship',pages:['overview','loadout','shiprolls','cargo','vehicles','stores']},{id:'galaxy',label:'Galaxy',pages:['chart','sysview','systems','travel','trade','shops']},{id:'ops',label:'Operations',pages:['missions','intelligence','salvage','encounters','shipyard']},{id:'crew',label:'Characters',pages:['crewstats','sheets','studies','pay','notes','builder']},{id:'chron',label:'Lore',pages:['timeline','lore-races','lore-events','lore-tech','lore-handouts','compendium']},{id:'records',label:'Records',pages:['history','permissions','roll20','gm-settings']}];
const PAGES={},ACTS={};let current='overview';
function page(id,label,renderFn,opts={}){PAGES[id]={id,label,render:renderFn,gm:!!opts.gm};ACTS[id]=opts.acts||{}}
/* a page drawn into another one: its own header shrinks to its intro line */
function embedPage(id){let out='';const v=view;EMBED=true;view=(pid,html)=>{if(pid===id)out=html};try{PAGES[id].render()}finally{view=v;EMBED=false}return out}
/* pages that hold several smaller pages as collapsible sections */
const COMBO_OF={},COMBO_JUMP={v:null};let COMBO_OPEN={};try{COMBO_OPEN=JSON.parse(localStorage.getItem('hub-combo-open')||'{}')}catch(e){}
function comboPage(id,label,blurb,parts){parts.forEach(p=>COMBO_OF[p.id]=id);let merged=false;
 page(id,label,()=>{if(!merged){merged=true;for(const p of parts)for(const [n,f] of Object.entries(ACTS[p.id]||{}))if(!ACTS[id][n])ACTS[id][n]=f}
  view(id,head(label,blurb)+parts.map(p=>{const k=id+':'+p.id,open=COMBO_OPEN[k]!==false;return `<details class="frame losec combosec" data-combo="${k}" id="cs-${p.id}" ${open?'open':''}><summary class="ptitle">${esc(p.title)} <span class="muted small">${p.sub?p.sub():''}</span><i class="chev"></i></summary><div class="losecbody">${open?embedPage(p.id):''}</div></details>`}).join(''))},{acts:{}})}
document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.dataset.combo)return;const k=d.dataset.combo,was=COMBO_OPEN[k]!==false;COMBO_OPEN[k]=d.open;try{localStorage.setItem('hub-combo-open',JSON.stringify(COMBO_OPEN))}catch(x){}if(d.open&&!was)render()},true);
setInterval(()=>{if(!COMBO_JUMP.v)return;const el=document.getElementById('cs-'+COMBO_JUMP.v);if(!el||el.closest('.view').hidden)return;COMBO_JUMP.v=null;el.open=true;el.scrollIntoView({block:'start'})},250);
const groupOf=id=>GROUPS.find(g=>g.pages.includes(id));
function go(id){if(location.hash.slice(1)===id)show(id);else location.hash=id}
/* #chart/3504 opens the star chart on that hex; links use the hex number so they survive renaming */
let linkHex=null;
const hexLink=i=>location.origin+location.pathname+'#chart/'+hexCode(i);
function show(id){const ml=/^lore\/([\w-]+)$/.exec(id||'');if(ml&&typeof openLore==='function'){linkLore=ml[1];history.replaceState(null,'','#'+(current||'overview'));id=current||'overview'}
 if(COMBO_OF[id]){const c=COMBO_OF[id];COMBO_OPEN[c+':'+id]=true;COMBO_JUMP.v=id;id=c;history.replaceState(null,'','#'+id)}
 if((id==='fuel'||id==='hull')&&PAGES.loadout&&typeof LO_OPEN!=='undefined'){LO_OPEN[id]=true;loJump=id;id='loadout';history.replaceState(null,'','#loadout')}
 const m=/^chart\/(\d{4})$/.exec(id||'');if(m){const h=hexFromCode(m[1]);linkHex=h>=0?h:null;id='chart';history.replaceState(null,'','#chart')}
 if(!PAGES[id]||(PAGES[id].gm&&!gm()))id='overview';current=id;
 document.querySelectorAll('#views>.view').forEach(v=>v.hidden=v.id!=='v-'+id);render();const v=$('v-'+id);if(v&&id!=='chart')v.scrollTop=0}
addEventListener('hashchange',()=>show(location.hash.slice(1)));
/* wait until the campaign has loaded before flying to a linked hex */
setInterval(()=>{if(linkHex==null||current!=='chart'||typeof chartFocus!=='function')return;if(typeof online==='function'&&online()&&!(NET.lastSync>0))return;const i=linkHex;linkHex=null;chartFocus(i)},300);
/* shortcuts under the sections in the side bar: each person keeps their own (in this browser), right-click to rename,
   move or remove. Stored as [{p: page id, n: custom name}] */
const scKey=()=>'hub-shortcuts-'+(gm()?'gm':String((DB.players[DB.me]||{}).id||DB.me));
function scList(){try{const L=JSON.parse(localStorage.getItem(scKey())||'[]');return Array.isArray(L)?L.filter(x=>x&&PAGES[x.p]&&(!PAGES[x.p].gm||gm())):[]}catch(e){return []}}
function scSave(L){try{localStorage.setItem(scKey(),JSON.stringify(L.slice(0,30)))}catch(e){}renderNav()}
function scHTML(){const L=scList();return `<div class="scuts"><div class="schead">Shortcuts</div>${L.map((x,i)=>`<button class="scut" data-go="${x.p}" data-sc="${i}" aria-current="${x.p===current}" title="${esc(PAGES[x.p].label)} (right-click to rename, move or remove)">${icon(PAGE_ICON[x.p])}<span>${esc(x.n||PAGES[x.p].label)}</span></button>`).join('')}<button class="scadd" data-scadd="1" title="Add a shortcut to a page">+ Add shortcut</button></div>`}
async function scAdd(){const gs=GROUPS.filter(x=>x.pages.some(p=>PAGES[p]&&(!PAGES[p].gm||gm())));
 const gid=await dialog('Add a shortcut','<p class="muted small">Pick the section, then the page.</p>',[...gs.map(x=>({label:x.label,cls:'alt',value:x.id})),{label:'Cancel',cls:'alt',value:null}]);if(!gid)return;
 const G=GROUPS.find(x=>x.id===gid),have=scList().map(x=>x.p),ps=G.pages.filter(p=>PAGES[p]&&(!PAGES[p].gm||gm()));
 const pid=await dialog('Add a shortcut: '+G.label,'<p class="muted small">Pick the page.'+(ps.some(p=>have.includes(p))?' Pages you already have a shortcut for are marked \u2713.':'')+'</p>',[...ps.map(p=>({label:(have.includes(p)?'\u2713 ':'')+PAGES[p].label,cls:'alt',value:p})),{label:'Back',cls:'alt',value:'__back'},{label:'Cancel',cls:'alt',value:null}]);
 if(pid==='__back')return scAdd();if(!pid)return;const L=scList();L.push({p:pid});scSave(L)}
async function scEdit(i){const L=scList(),x=L[i];if(!x)return;
 const v=await dialog('Shortcut: '+(x.n||PAGES[x.p].label),`<label class="f">Name<input id="scN" maxlength="40" value="${esc(x.n||PAGES[x.p].label)}"></label><p class="muted small">Opens ${esc(PAGES[x.p].label)}. Leave the name as it is, or clear it, to use the page's own name.</p>`,
  [{label:'Remove',cls:'danger',value:'del'},...(i>0?[{label:'Move up',cls:'alt',value:'up'}]:[]),...(i<L.length-1?[{label:'Move down',cls:'alt',value:'down'}]:[]),{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>'save:'+$('scN').value.trim()}]);
 if(!v)return;if(v==='del')L.splice(i,1);else if(v==='up')[L[i-1],L[i]]=[L[i],L[i-1]];else if(v==='down')[L[i+1],L[i]]=[L[i],L[i+1]];else if(v.startsWith('save:')){const n=v.slice(5).slice(0,40);x.n=n&&n!==PAGES[x.p].label?n:undefined}scSave(L)}
document.addEventListener('click',e=>{if(e.target.closest('[data-scadd]')){e.preventDefault();scAdd()}});
document.addEventListener('contextmenu',e=>{const b=e.target.closest('.scut');if(!b)return;e.preventDefault();scEdit(+b.dataset.sc)});
function renderNav(){const g=groupOf(current);
 const gh=GROUPS.map(x=>`<button data-go="${x.pages.find(p=>!PAGES[p].gm||gm())}" aria-current="${x===g}">${icon(GROUP_ICON[x.id])}<span>${x.label}</span></button>`).join('')+scHTML();if($('groups').innerHTML!==gh)$('groups').innerHTML=gh;
 $('subs').innerHTML=g.pages.filter(p=>!PAGES[p].gm||gm()).map(p=>`<button data-go="${p}" aria-current="${p===current}">${icon(PAGE_ICON[p])}<span>${PAGES[p].label}${PAGES[p].gm?' <em>GM</em>':''}</span></button>`).join('')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){e.preventDefault();go(b.dataset.go)}});
function renderHeader(){document.body.classList.toggle('is-gm',gm());$('campDate').textContent=longDate(DB.calendar.day);$('lockPill').hidden=!DB.locked;
 const sel=$('charSel'),h=DB.players.map((p,i)=>`<option value="${i}">${esc(plabel(p))}</option>`).join('')+'<option value="gm">GM</option>';if(sel.innerHTML!==h)sel.innerHTML=h;sel.value=gm()?'gm':String(DB.me)}
function render(){renderHeader();renderNav();renderLock();const P=PAGES[current];if(P)P.render()}
/* the GM's lock, in the sidebar corner by the version; players never see it */
function renderLock(){const b=$('lockBtn');if(!b)return;b.hidden=!gm();b.textContent=DB.locked?'Unlock hub':'Lock hub';b.classList.toggle('locked',!!DB.locked);b.title=DB.locked?'The hub is locked. Click to unlock it.':'Stop editing and journeys for everyone'}
async function toggleLock(){if(!gm())return;if(!DB.locked&&!await confirmDlg('Lock the hub','Editing and journeys stop for everyone until you unlock it.','Lock hub',true))return;DB.locked=!DB.locked;commit(DB.locked?'Locked the hub':'Unlocked the hub')}
document.addEventListener('click',e=>{if(e.target.closest('#lockBtn'))toggleLock()});
function view(id,html){const lock=DB.locked?'<div class="locked-banner">The hub is locked. Editing and journeys are paused until the GM unlocks it.</div>':'';$('v-'+id).innerHTML=lock+'<div class="in">'+html+'</div>'}
let EMBED=false;
const head=(title,text,extra='')=>EMBED?((text||extra)?`<div class="embhead">${text?`<p class="muted small">${text}</p>`:'<span></span>'}${extra}</div>`:''):`<div class="vh"><div><h2>${title}</h2>${text?`<p>${text}</p>`:''}</div>${extra}</div>`;
/* one delegated handler for every page's buttons and fields */
function dispatch(e,kind){const v=e.target.closest('#views>.view');if(!v)return;const id=v.id.slice(2),el=e.target.closest(kind==='click'?'[data-act]':'[data-on]');if(!el||!v.contains(el))return;
 const name=kind==='click'?el.dataset.act:el.dataset.on,sec=el.closest('[data-combo]'),pid=sec?sec.dataset.combo.split(':')[1]:id;const f=(ACTS[pid]&&ACTS[pid][name])||(ACTS[id]&&ACTS[id][name]);if(f){if(kind==='click'&&el.disabled)return;f(el,e)}}
document.addEventListener('click',e=>dispatch(e,'click'));
document.addEventListener('change',e=>dispatch(e,'change'));
document.addEventListener('input',e=>{const el=e.target.closest('[data-live]');if(!el)return;const v=e.target.closest('#views>.view');if(!v)return;const sec=el.closest('[data-combo]'),pid=sec?sec.dataset.combo.split(':')[1]:v.id.slice(2);const f=(ACTS[pid]&&ACTS[pid][el.dataset.live])||ACTS[v.id.slice(2)][el.dataset.live];if(f)f(el,e)});
const num=(el,def=0)=>{const v=Number(typeof el==='string'?$(el).value:el.value);return Number.isFinite(v)?v:def};
const posInt=v=>Number.isSafeInteger(v)&&v>0;
