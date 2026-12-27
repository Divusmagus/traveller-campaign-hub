/* Item import and export (JSON). The GM uploads a file of items and ship parts; export downloads what the hub has.
   Format: {"format":"traveller-hub-items","version":1,"items":[...],"parts":[...]} — see the project doc
   "Item import and export" for every field. Items land in the compendium (homebrew additions in DB.cpx.add, changes to
   built-in entries in DB.cpx.ed); parts land in DB.parts (the Dock & Garage catalogue). Matching is by id: same id = update. */
const IO_FMT='traveller-hub-items';
const IO_CATS=['weapon','armour','equipment','vehicle','homebrew','rule'];
const IO_ITEM_KEYS=['id','cat','group','name','tl','cost','kg','desc','tags','hidden','shopCat','img','r20',
 'range','dmg','mag','magCost','traits','skill','prot','rad','agility','speed','vrange','crew','passengers','cargo','hull','armour','shipping','equip'];
const IO_PART_KEYS=['id','type','name','tl','cost','rating','power','tons','notes','stats','shopCat','ammoKind','ammoMax','per','tonsEach','noSale'];
const IO_NUM={tl:1,cost:1,kg:1,power:1,tons:1,ammoMax:1,per:1,tonsEach:1};
const ioSlug=t=>String(t||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40);

/* check one entry; returns {v:clean entry} or {err:text} */
function ioClean(raw,kind,i){if(!raw||typeof raw!=='object'||Array.isArray(raw))return {err:`${kind} ${i+1}: not an object`};
 const keys=kind==='item'?IO_ITEM_KEYS:IO_PART_KEYS,v={},unk=Object.keys(raw).filter(k=>!keys.includes(k));
 for(const k of keys){if(raw[k]===undefined||raw[k]===null||raw[k]==='')continue;let x=raw[k];
  if(IO_NUM[k]){x=+x;if(!Number.isFinite(x)||x<0&&k!=='power')return {err:`${kind} ${i+1} (${raw.name||'no name'}): ${k} must be a number`}}
  else if(k==='tags'){x=Array.isArray(x)?x.map(String):String(x).split(/[,\s]+/).filter(Boolean)}
  else if(k==='hidden'||k==='noSale'){x=!!x}
  else if(k==='stats'){if(!Array.isArray(x))return {err:`${kind} ${i+1}: stats must be a list of {"k":"name","v":"value"}`};x=x.map(s=>({k:String(s.k??s.name??''),v:String(s.v??s.value??'')})).filter(s=>s.k)}
  else if(k==='r20'){if(typeof x==='string'){x=cpParse(x);if(!x)continue}else if(!Array.isArray(x)||x.length!==2)continue}
  else x=typeof x==='number'?x:String(x);v[k]=x}
 if(!v.name)return {err:`${kind} ${i+1}: needs a name`};
 if(kind==='item'){if(!IO_CATS.includes(v.cat))return {err:`${v.name}: cat must be one of ${IO_CATS.join(', ')}`};if(!v.group)v.group=v.cat==='homebrew'?'Homebrew':v.cat[0].toUpperCase()+v.cat.slice(1)}
 else{if(!SYS_TYPES[v.type]&&v.type!=='ammo')return {err:`${v.name}: type must be one of ${Object.keys(SYS_TYPES).join(', ')} or ammo`};if(v.stats===undefined)v.stats=[];if(v.type==='ammo'){if(!v.ammoKind)return {err:`${v.name}: ammunition needs an ammoKind`};if(!v.per)v.per=1}}
 if(v.shopCat&&!SHOP_CATS.some(c=>c[0]===v.shopCat)&&!/^part:/.test(v.shopCat))return {err:`${v.name}: shopCat "${v.shopCat}" is not a shop category`};
 if(!v.id)v.id=(kind==='item'?'hb-':'sp-')+ioSlug(v.name);
 return {v,warn:unk.length?`${v.name}: ignored unknown field${unk.length>1?'s':''} ${unk.join(', ')}`:''}}

/* read a parsed file into a plan: what is new, what changes, what is wrong */
function ioPlan(data){const out={items:[],parts:[],errs:[],warns:[]};
 if(!data||typeof data!=='object'){out.errs.push('The file is not a JSON object.');return out}
 if(data.format&&data.format!==IO_FMT)out.warns.push(`The file says its format is "${data.format}"; reading it anyway.`);
 const all=cpAll(),core=new Set([...CP_ITEMS,...(typeof HB_ITEMS!=='undefined'?HB_ITEMS:[])].map(e=>e.id)),x=cpX(),parts=shopParts(),seen=new Set();
 for(const [kind,list] of [['item',data.items],['part',data.parts]]){if(list==null)continue;if(!Array.isArray(list)){out.errs.push(`"${kind}s" must be a list.`);continue}
  list.forEach((raw,i)=>{const r=ioClean(raw,kind,i);if(r.err)return out.errs.push(r.err);if(r.warn)out.warns.push(r.warn);const v=r.v,key=kind+':'+v.id;
   if(seen.has(key))return out.errs.push(`${v.name}: id "${v.id}" appears twice in the file`);seen.add(key);
   if(kind==='item'){const how=core.has(v.id)?'core':x.add.some(e=>e.id===v.id)?'update':all.some(e=>e.id===v.id)?'clash':'new';if(how==='clash')return out.errs.push(`${v.name}: id "${v.id}" belongs to a built-in homebrew entry (perk, power or condition) and can't be imported over`);out.items.push({v,how})}
   else out.parts.push({v,how:parts.some(p=>p.id===v.id)?'update':'new'})})}
 if(!out.items.length&&!out.parts.length&&!out.errs.length)out.errs.push('The file has no "items" or "parts" to import.');return out}

function ioApply(plan){const x=cpX();let n=0;
 for(const {v,how} of plan.items){const {hidden,...e}=v;
  if(how==='core'){const {id,...ch}=e;x.ed[id]={...(x.ed[id]||{}),...ch}}
  else{const i=x.add.findIndex(y=>y.id===e.id),ent={...e,custom:true,src:'import'};if(i>=0)x.add[i]=ent;else x.add.push(ent)}
  if(hidden!==undefined){x.hide=x.hide.filter(y=>y!==v.id);if(hidden)x.hide.push(v.id)}n++}
 shopParts();for(const {v} of plan.parts){const i=DB.parts.findIndex(p=>p.id===v.id);if(i>=0)DB.parts[i]={...DB.parts[i],...v};else DB.parts.push(v);n++}return n}

async function ioImportText(text,name){if(!gmOK())return;let data;try{data=JSON.parse(text)}catch(e){return dialog('Import items',`<p class="bad">${esc(name)} is not valid JSON.</p><p class="muted small">${esc(String(e.message||e))}</p>`,[{label:'Close',value:null}])}
 const P=ioPlan(data),cnt=(L,h)=>L.filter(o=>o.how===h).length,list=(t,L)=>L.length?`<h4>${t}</h4><ul class="small">${L.slice(0,40).map(s=>`<li>${esc(s)}</li>`).join('')}${L.length>40?`<li>\u2026and ${L.length-40} more</li>`:''}</ul>`:'';
 const sum=`<p>${esc(name)}:</p><ul><li>Items: ${cnt(P.items,'new')} new, ${cnt(P.items,'update')} updated, ${cnt(P.items,'core')} changes to built-in items</li><li>Ship parts: ${cnt(P.parts,'new')} new, ${cnt(P.parts,'update')} updated</li></ul>`;
 const ok=P.items.length+P.parts.length;
 const v=await dialog('Import items',sum+list('Problems (these entries are skipped)',P.errs)+list('Notes',P.warns)+(ok?'<p class="muted small">Entries with the same id as one already on the hub replace it. Nothing else is removed.</p>':''),[{label:'Cancel',cls:'alt',value:null},...(ok?[{label:`Import ${ok}`,value:'go'}]:[])]);
 if(v!=='go')return;const n=ioApply(P);commit(`Imported ${n} item${n===1?'':'s'} from ${name}`);toast(`Imported ${n} entr${n===1?'y':'ies'}.`)}

/* export: what the hub has, in the import format */
function ioExport(scope){const x=cpX(),strip=e=>{const o={};for(const k of IO_ITEM_KEYS)if(e[k]!==undefined&&e[k]!==''&&e[k]!==null&&!(Array.isArray(e[k])&&!e[k].length))o[k]=e[k];if(x.hide.includes(e.id))o.hidden=true;else delete o.hidden;return o};
 const pool=cpAll().filter(e=>['weapon','armour','equipment','vehicle'].includes(e.cat)||(e.custom&&['homebrew','rule'].includes(e.cat)));
 const items=(scope==='mine'?pool.filter(e=>e.custom||x.ed[e.id]):pool).filter(e=>gm()||!e.hidden).map(strip);
 const parts=shopParts().map(p=>{const o={};for(const k of IO_PART_KEYS)if(p[k]!==undefined&&p[k]!==''&&p[k]!==null)o[k]=p[k];return o});
 const data={format:IO_FMT,version:1,exported:new Date().toISOString().slice(0,10),scope:scope==='mine'?'homebrew and changed items':'every item',items,parts};
 const blob=new Blob([JSON.stringify(data,null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`hub-items-${scope==='mine'?'homebrew':'all'}-${data.exported}.json`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
 toast(`Exported ${items.length} item${items.length===1?'':'s'} and ${parts.length} ship part${parts.length===1?'':'s'}.`)}

function ioHTML(){return `<details class="card iobox"><summary>Import and export items (JSON)</summary>
 <p class="muted small">Export downloads the items and ship parts as a JSON file. ${gm()?'Import reads a file in the same format: new ids are added, matching ids are updated, nothing is removed. The format is described in the project doc \u201cItem import and export\u201d.':''}</p>
 <div class="acts"><button class="btn alt" data-act="ioExpAll">Export every item</button><button class="btn alt" data-act="ioExpMine">Export homebrew and changed items</button>${gm()?`<label class="btn"><input type="file" id="ioFile" accept=".json,application/json" hidden>Import a JSON file</label>`:''}</div></details>`}
const IO_ACTS={ioExpAll(){ioExport('all')},ioExpMine(){ioExport('mine')}};
for(const pg of ['compendium','gm-settings'])if(ACTS[pg])Object.assign(ACTS[pg],IO_ACTS);
document.addEventListener('change',e=>{if(e.target.id!=='ioFile')return;const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;
 if(f.size>5e6)return toast('That file is over 5 MB.');const r=new FileReader();r.onload=()=>ioImportText(String(r.result||''),f.name);r.readAsText(f)});
