/* Shops at the world the ship is at: the personal shop (weapons, armour and gear, bought by each character from their
   own credits) and the Dock & Garage (vehicles and ship parts, bought from the ship treasury).
   Stock is rolled once per visit from a seed (world, visit number, GM reroll), so every browser shows the same shelves
   without the shelves being saved. TL sets rarity: an item is commonest on worlds well above its TL, scarce at its own TL
   and rarer again on lower-TL worlds, but never impossible. Law level and faction rules ban or limit categories or items;
   banned and limited items can turn up on the black market.
   DB.shop (live doc, players may save): {key, salt, sold:{id:n}, hag:{who:{pct,txt}}, bm:{found,txt}, force:{id:1|0}}
   DB.parts (rules doc): the ship parts catalogue (homebrew, to come). Settings: DB.set.shop. */
const SHOP_CATS=[
 ['explosive','Explosives and poison gas',1],['battledress','Battle dress',1],
 ['energy','Energy and laser weapons',2],['combatarm','Combat armour',2],
 ['heavy','Heavy and military weapons',3],['grenade','Smoke and stun grenades',3],['flak','Flak jackets',3],
 ['assault','Assault weapons and SMGs',4],['cloth','Cloth armour',4],
 ['pistol','Concealable pistols',5],['mesh','Mesh armour',5],
 ['firearm','Other firearms',6],['shotgun','Shotguns',7],
 ['blade','Blades',8],['stun','Stunners',8],['armour','Other visible armour',8],
 ['melee','Other melee weapons',9],
 ['vacc','Vacc suits',null],['drugi','Illegal drugs',0],['drugm','Military drugs',3],['drugr','Restricted drugs',6],['drug','Legal drugs',null],['augment','Augments',null],['weapopt','Weapon options',null],['armopt','Armour options',null],['gear','Other equipment',null],['vehicle','Vehicles',null]];
const SHOP_TLD=[-6,-5,-4,-3,-2,-1,0,1,2,3,4];
const SHOP_DEF={tl:{'-6':1,'-5':2,'-4':3,'-3':5,'-2':8,'-1':15,'0':30,'1':45,'2':60,'3':75,'4':85},law:{},rules:{},bmMul:3,limMul:.35,limPrice:1.5,lowTl:15};
const SHOP_PORT={A:1.5,B:1.2,C:1,D:.6,E:.3,X:0};
const SHOPV={tab:'personal',q:'',grp:'all',buyer:''};
function shopS(){const s=DB.set.shop&&typeof DB.set.shop==='object'?DB.set.shop:(DB.set.shop={});
 return {...SHOP_DEF,...s,tl:{...SHOP_DEF.tl,...(s.tl||{})},law:{...(s.law||{})},rules:s.rules&&typeof s.rules==='object'?s.rules:(s.rules={})}}
const shopLawOf=cat=>{const v=shopS().law[cat];if(v===''||v===null)return null;if(v!=null&&Number.isFinite(+v))return +v;const c=SHOP_CATS.find(x=>x[0]===cat);return c?c[2]:null};
const shopCatLabel=k=>k==='part:ammo'?'Ship ammunition':k.startsWith('part:')?'Ship part: '+((SYS_TYPES[k.slice(5)]||{}).plural||k.slice(5)):(SHOP_CATS.find(x=>x[0]===k)||[0,k])[1];

/* which category an item belongs to, for law levels and faction rules */
function shopCatOf(e){if(e.shopCat)return e.shopCat;if(e.part)return 'part:'+e.type;const n=String(e.name||'').toLowerCase(),g=e.group||'';
 if(e.cat==='vehicle')return 'vehicle';
 if(e.cat==='weapon'){if(g==='Explosives')return 'explosive';if(g==='Grenades')return /frag|aerosol/.test(n)?'explosive':'grenade';if(g==='Heavy weapons')return 'heavy';
  if(g==='Energy weapons')return /stunner/.test(n)?'stun':'energy';
  if(g==='Melee weapons')return /stunstick/.test(n)?'stun':/blade/i.test(e.skill||'')?'blade':'melee';
  if(/shotgun/.test(n))return 'shotgun';if(/assault|submachine|autorifle|advanced combat|gauss rifle|accelerator/.test(n))return 'assault';if(/pistol|revolver/.test(n))return 'pistol';
  if(/laser|plasma|fusion/.test(n))return 'energy';return 'firearm'}
 if(e.cat==='armour'){if(/battle dress/.test(n))return 'battledress';if(/combat armour/.test(n))return 'combatarm';if(/flak/.test(n))return 'flak';if(/cloth/.test(n))return 'cloth';if(/mesh/.test(n))return 'mesh';if(/vacc|environment/.test(n))return 'vacc';return 'armour'}
 if(g==='Augments')return 'augment';if(g==='Weapon options')return 'weapopt';if(g==='Armour options')return 'armopt';return 'gear'}

/* the world the ship is at, and the seed for this visit */
function shopWorld(){indexSystems();const y=SBH.get(DB.ship);if(!y)return null;const p=parts(y.uwp);return {y,p,fac:wCtl(y),key:`${y.i}:${(y.visits||[]).length}`}}
function shopState(W){let s=DB.shop;if(!s||typeof s!=='object')s=DB.shop={};const key=W?W.key:'';if(s.key!==key){Object.assign(s,{key,salt:0,sold:{},hag:{},bm:{},force:{}})}
 s.sold=s.sold||{};s.hag=s.hag||{};s.bm=s.bm||{};s.force=s.force||{};s.salt=+s.salt||0;return s}
function shopHash(t){let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}

/* banned, limited or allowed here, and why */
function shopLegal(e,W){const S=shopS(),cat=shopCatOf(e),R=Array.isArray(S.rules[W.fac])?S.rules[W.fac]:[],ir=R.find(r=>r.t==='item:'+e.id),cr=R.find(r=>r.t==='cat:'+cat);
 if(ir)return ir.m==='allow'?{st:'ok'}:{st:ir.m,why:`${W.fac} ${ir.m==='ban'?'bans':'limits'} this item`};
 const L=shopLawOf(cat);if(L!=null&&W.p.law>=L&&!(cr&&cr.m==='allow'))return {st:'ban',why:`Law level ${W.p.law} bans ${shopCatLabel(cat).toLowerCase()}`};
 if(cr&&cr.m!=='allow')return {st:cr.m,why:`${W.fac} ${cr.m==='ban'?'bans':'limits'} ${shopCatLabel(cat).toLowerCase()}`};return {st:'ok'}}
const shopPopF=pop=>pop<=0?0:pop<=3?.5:pop<=6?1:pop<=8?1.2:1.4;
const shopRound=n=>n<100?Math.round(n):n<10000?Math.round(n/5)*5:Math.round(n/50)*50;

/* one item's place on the shelves this visit: in stock, on the black market, quantity and price */
function shopRoll(e,W,st){const S=shopS(),r=mulberry(shopHash(`${W.key}|${st.salt}|${e.id}`)),r1=r(),r2=r(),r3=r(),r4=r();
 const d=e.tl!=null&&e.tl!==''?W.p.tech-(+e.tl):0,dd=Math.max(-6,Math.min(4,d)),base=+S.tl[String(dd)]||0,fac=e.part?(SHOP_PORT[W.p.port]??0):shopPopF(W.p.pop),L=shopLegal(e,W);
 const chance=Math.min(95,base*fac*(L.st==='limit'?+S.limMul:1)),f=st.force[e.id],cap=S.tlCap!==''&&S.tlCap!=null&&Number.isFinite(+S.tlCap)&&e.tl!=null&&e.tl!==''&&+e.tl>+S.tlCap,shut=cap||e.noSale;
 const inStock=f===1||(f!==0&&!shut&&L.st!=='ban'&&r1*100<chance),onBM=!shut&&!e.part&&e.cat!=='vehicle'&&L.st!=='ok'&&r2*100<base*fac*.5;
 const qty0=e.type==='ammo'?1+Math.floor(r3*4):e.part||e.cat==='vehicle'||d<0?1:1+Math.floor(r3*(e.cat==='equipment'?3:2)),qty=Math.max(0,qty0-(+st.sold[e.id]||0));
 const p0=(+e.cost||0)*(1+(+S.lowTl/100)*Math.max(0,-d))*(L.st==='limit'?+S.limPrice:1)*(.9+.2*r4);
 return {e,d,L,chance,cap,inStock,onBM,qty,qty0,price:shopRound(p0),bmPrice:shopRound(p0*(+S.bmMul||3)),bmSold:+st.sold['bm:'+e.id]||0}}
const shopPersonalItems=()=>cpAll().filter(e=>!e.hidden&&['weapon','armour','equipment'].includes(e.cat)&&+e.cost>0);
const shopVehicles=()=>cpAll().filter(e=>!e.hidden&&e.cat==='vehicle'&&+e.cost>0);
const shopParts=()=>{const db=Array.isArray(DB.parts)?DB.parts:(DB.parts=[]),hide=(DB.set.shop&&DB.set.shop.partHide)||[],ids=new Set(db.map(p=>p.id));
 return [...(typeof HB_PARTS!=='undefined'?HB_PARTS:[]).filter(p=>!ids.has(p.id)&&!hide.includes(p.id)).map(p=>({...p,builtin:true})),...db].map(x=>({...x,part:true,cat:'part'}))};
const shopHag=(st,who)=>st.hag[who]?+st.hag[who].pct||0:0;
const shopPriceFor=(price,pct)=>shopRound(price*(1+pct/100));

/* characters this browser can buy for */
const shopBuyers=()=>cbList().filter(c=>c.sh&&cbCan(c)&&shPlayer(c)&&(!c.test||gm()));
function shopBuyer(){const L=shopBuyers();let c=L.find(x=>x.id===SHOPV.buyer);if(!c&&L.length){c=L[0];SHOPV.buyer=c.id}return c||null}
const shopPI=c=>{const P=shPlayer(c);return P?DB.players.indexOf(P):-1};

function shopStatLine(e){if(e.type==='ammo')return [(typeof AMMO_KINDS!=='undefined'&&AMMO_KINDS[e.ammoKind])||e.ammoKind,e.tl!=null&&'TL'+e.tl,`${e.per||1} per lot`,...(e.stats||[]).map(s=>s.k+' '+s.v),e.tonsEach&&`${Math.round(1/e.tonsEach)} to a ton of cargo`].filter(Boolean).join(' · ');
 if(e.part)return [e.type&&(SYS_TYPES[e.type]||{}).label,e.tl!=null&&'TL'+e.tl,e.rating!==''&&e.rating!=null&&((SYS_TYPES[e.type]||{}).rating||'Rating')+' '+e.rating,e.power&&'Power '+e.power,e.tons&&e.tons+' t'].filter(Boolean).join(' · ');
 return cpStats(e).filter(Boolean).join(' · ')}
function shopRow(o,opt){const e=o.e,lim=o.L.st==='limit',price=opt.bm?o.bmPrice:shopPriceFor(o.price,opt.pct),left=opt.bm?Math.max(0,1-o.bmSold):o.qty;
 return `<tr><td><b>${esc(e.name)}</b>${lim&&!opt.bm?' <span class="pill" title="'+esc(o.L.why)+'">limited</span>':''}${opt.bm?` <span class="muted small">${esc(o.L.why||'')}</span>`:''}${o.d<0?` <span class="pill" title="Above this world\u2019s TL">rare</span>`:''}<br><span class="muted small">${esc(shopStatLine(e))}</span>${opt.cmp?opt.cmp(e):''}</td>
  <td class="n">${left}</td><td class="n">${money(price)}${!opt.bm&&opt.pct?`<br><span class="muted small">list ${money(o.price)}</span>`:''}</td>
  <td class="n">${left>0&&opt.can?`<button class="btn small" data-act="${opt.act}" data-id="${esc(e.id)}">Buy</button>`:''}${gm()&&!opt.bm?`<button class="btn small alt" data-act="shRemove" data-id="${esc(e.id)}" title="Take it out of this visit\u2019s stock">Remove</button>`:''}</td></tr>`}
const shopTable=(rows,opt)=>rows.length?`<div class="scroll"><table class="shoptab"><thead><tr><th>Item</th><th class="n">In stock</th><th class="n">Price</th><th></th></tr></thead><tbody>${rows.map(o=>shopRow(o,opt)).join('')}</tbody></table></div>`:'<p class="empty">Nothing in stock.</p>';
const shopGrp=e=>e.cat==='weapon'?'weapon':e.cat==='armour'?'armour':'equipment';

/* comparisons for the Dock & Garage */
function shopFitted(type){return LO().slots.filter(s=>s.type===type&&s.part).map(s=>s.part)}
function shopStored(type){return DB.items.filter(x=>x.category==='spare'&&x.part&&x.part.type===type).map(x=>x.part)}
function shopCmpAmmo(e){const st=typeof ammoStore==='function'?ammoStore():{},inMag=+st[e.id]||0,W=typeof ammoWeapons==='function'?ammoWeapons().filter(s=>ammoOf(s.part).kind===e.ammoKind):[];
 return `<div class="small">In the magazine: ${inMag}${W.length?` · fits ${W.map(s=>`${esc(s.part.name)} (${ammoLoaded(s.part)}/${ammoOf(s.part).max})`).join(', ')}`:' · no fitted weapon takes it'}</div>`}
function shopCmpPart(e){const num=v=>parseFloat(v),diff=(a,b,lab,inv)=>{const x=num(a),y=num(b);if(!Number.isFinite(x)||!Number.isFinite(y)||x===y)return '';const better=inv?x<y:x>y;return `<span class="${better?'ok':'bad'}">${lab} ${x>y?'+':'\u2212'}${fmt(Math.abs(x-y))}</span>`};
 const L=[...shopFitted(e.type).map(p=>['Fitted',p]),...shopStored(e.type).map(p=>['In storage',p])];if(!L.length)return `<div class="small muted">Nothing of this kind is fitted or stored.</div>`;
 return L.map(([w,p])=>`<div class="small">${w}: ${esc(p.name)} ${p.tl?'TL'+p.tl:''} · ${[diff(e.rating,p.rating,(SYS_TYPES[e.type]||{}).rating||'Rating'),diff(e.power,p.power,'Power',true),diff(e.tons,p.tons,'Tons',true),diff(e.tl,p.tl,'TL')].filter(Boolean).join(' ')||'same stats'}</div>`).join('')}
const shopVehTons=e=>parseFloat(String(e.shipping||'').replace(',',''))||0;
const shopAboard=()=>DB.items.filter(x=>x.category==='vehicle');
function shopCmpVeh(e){const A=shopAboard();if(!A.length)return '';const base=cpAll();
 return A.map(x=>{const v=base.find(y=>y.id===x.cp);if(!v)return `<div class="small muted">Aboard: ${esc(x.name)}</div>`;const d=(k,l)=>{const a=parseFloat(e[k]),b=parseFloat(v[k]);return Number.isFinite(a)&&Number.isFinite(b)&&a!==b?`<span class="${a>b?'ok':'bad'}">${l} ${a>b?'+':'\u2212'}${fmt(Math.abs(a-b))}</span>`:''};
  return `<div class="small">Aboard: ${esc(x.name)} · ${[d('speed','Speed'),d('agility','Agility'),d('cargo','Cargo'),d('hull','Hull'),d('armour','Armour'),d('passengers','Passengers')].filter(Boolean).join(' ')||'same stats'}</div>`}).join('')}

function shopHead(W){const t=W.p.tech;return `<div class="card shophead"><div><small class="muted">You are at</small><b>${esc(W.y.name)}</b></div><div><small class="muted">Tech level</small><b>${t}</b></div><div><small class="muted">Law level</small><b>${W.p.law}</b></div><div><small class="muted">Starport</small><b>${W.p.port}</b></div><div><small class="muted">Controlled by</small><b>${esc(W.fac)}</b></div>${shopS().tlCap!==''&&shopS().tlCap!=null?`<div><small class="muted">Shop TL cap</small><b>${esc(shopS().tlCap)}</b></div>`:''}${gm()?`<div class="acts"><button class="btn small alt" data-act="shReroll">Reroll this visit\u2019s stock</button></div>`:''}</div>`}
function shopHagHTML(st,who,label,dis){const h=st.hag[who];return `<div class="card"><h3>Haggle ${label}</h3>${h?`<p>${esc(h.txt)}</p>${gm()?`<button class="btn small alt" data-act="shHagClear" data-who="${esc(who)}">Clear the haggle</button>`:''}`:`<p class="muted small">One Broker or Persuade check per visit, 8+. Each point of Effect takes 5% off (Effect 0 takes 5%, up to 30%); a failure adds 5% per point short, up to 20%.</p>${pickHTML('haggle',dis)}<div class="acts"><button class="btn" data-act="shHaggle" data-who="${esc(who)}" ${dis?'disabled':''}>Haggle</button></div>`}</div>`}
function shopAddHTML(list){return gm()?`<details class="card"><summary>GM: add an item to this visit\u2019s stock</summary><div class="row"><label class="f grow">Item<input id="shAddQ" list="shAddL" placeholder="Start typing a name"><datalist id="shAddL">${list.map(e=>`<option value="${esc(e.name)}">`).join('')}</datalist></label><button class="btn" data-act="shAdd">Add to stock</button></div></details>`:''}

page('shops','Shops',()=>{const W=shopWorld();
 const tabs=[['personal','Personal shop'],['dock','Dock & Garage'],['black','Black market']];
 const top=head('Shops','What is for sale where the ship is. Stock is rolled once per visit: items are scarce at or above the world\u2019s TL and get easier to find on worlds with a higher TL than the item. Law level and faction rules keep some things off the shelves.');
 if(!W)return view('shops',top+'<p class="empty">The ship is not at a known world.</p>');
 const st=shopState(W),pop=W.p.pop;
 let body='';
 if(SHOPV.tab==='personal'){
  if(!pop)body='<p class="empty">No one lives here to trade with.</p>';else{
   const c=shopBuyer(),pi=c?shopPI(c):-1,pct=pi>=0?shopHag(st,String(pi)):0,P=pi>=0?DB.players[pi]:null,q=SHOPV.q.trim();
   const all=shopPersonalItems(),rows=all.map(e=>shopRoll(e,W,st)).filter(o=>o.inStock).filter(o=>SHOPV.grp==='all'||shopGrp(o.e)===SHOPV.grp).filter(o=>cpMatch(o.e,q)).sort((a,b)=>(a.e.group||'').localeCompare(b.e.group||'')||a.price-b.price);
   const byG=new Map();for(const o of rows){const g=o.e.group||'Other';(byG.get(g)||byG.set(g,[]).get(g)).push(o)}
   body=`<div class="grid2"><div class="card"><h3>Buying for</h3>${c?`<label class="f">Character<select data-on="shBuyer">${shopBuyers().map(x=>`<option value="${esc(x.id)}" ${x.id===c.id?'selected':''}>${esc(x.sh.name)}</option>`).join('')}</select></label><p>Personal credits: <b>${money(P.credits)}</b>${pct?` · prices ${pct<0?'\u2212':'+'}${Math.abs(pct)}% after haggling`:''}</p><p class="muted small">Bought items go straight onto the character\u2019s sheet.</p>`:'<p class="muted">No character sheet you can buy for yet.</p>'}</div>${c?shopHagHTML(st,String(pi),'(this character)',!cbCan(c)):''}</div>
    <div class="row cpbar"><label class="f grow">Search<input id="shQ" value="${esc(SHOPV.q)}" data-live="shQ" placeholder="e.g. pistol, medkit, vacc"></label></div>
    <div class="cbtabs">${[['all','Everything'],['weapon','Weapons'],['armour','Armour'],['equipment','Equipment']].map(([k,l])=>`<button class="chip" aria-pressed="${SHOPV.grp===k}" data-act="shGrp" data-v="${k}">${l}</button>`).join('')}</div>
    <p class="muted small">${rows.length} item${rows.length===1?'':'s'} in stock this visit.</p>
    ${[...byG].map(([g,L])=>`<h3 class="cpgroup">${esc(g)}</h3>${shopTable(L,{act:'shBuy',pct,can:!!c&&!DB.locked})}`).join('')||'<p class="empty">Nothing matches.</p>'}
    ${shopAddHTML(all)}`}}
 else if(SHOPV.tab==='dock'){
  const E=can('creditAdjust')&&!DB.locked,pct=shopHag(st,'ship'),port=W.p.port;
  const veh=pop?shopVehicles().map(e=>shopRoll(e,W,st)).filter(o=>o.inStock):[],all=shopParts(),pl=all.filter(p=>p.type!=='ammo'),am=all.filter(p=>p.type==='ammo'),prt=SHOP_PORT[port]?pl.map(e=>shopRoll(e,W,st)).filter(o=>o.inStock):[],amo=SHOP_PORT[port]?am.map(e=>shopRoll(e,W,st)).filter(o=>o.inStock):[];
  body=`<div class="grid2"><div class="card"><h3>Paid from the ship treasury</h3><div class="big">${money(DB.credits)}</div><p class="muted small">Cargo space free: ${fmt(cargoFree())} t. Vehicles go into the cargo deck; ship parts are fitted straight away or stored in the cargo deck.${E?'':' Buying needs the treasury permission.'}</p></div>${shopHagHTML(st,'ship','(ship purchases)',!E)}</div>
   <h3 class="cpgroup">Ship parts</h3>${!SHOP_PORT[port]?'<p class="empty">No starport here to buy ship parts from.</p>':!pl.length?`<p class="empty">No ship parts in the catalogue yet. They arrive with the homebrew ship parts list${gm()?'; you can add parts by hand in GM Settings \u2192 Shops':''}.</p>`:shopTable(prt,{act:'shBuyPart',pct,can:E,cmp:shopCmpPart})}
   <h3 class="cpgroup">Ship ammunition</h3>${!SHOP_PORT[port]?'<p class="empty">No starport here to buy ship ammunition from.</p>':shopTable(amo,{act:'shBuyAmmo',pct,can:E,cmp:shopCmpAmmo})}
   <h3 class="cpgroup">Vehicles</h3>${pop?shopTable(veh,{act:'shBuyVeh',pct,can:E,cmp:shopCmpVeh}):'<p class="empty">No one lives here to sell vehicles.</p>'}
   ${shopAddHTML([...all,...shopVehicles()])}`}
 else{
  const rows=pop?[...shopPersonalItems()].map(e=>shopRoll(e,W,st)).filter(o=>o.onBM):[],c=shopBuyer(),found=st.bm.found;
  body=`<p class="muted small">Banned and limited goods that someone here will sell quietly, at ${fmt(shopS().bmMul)} times the price. Finding the market takes a Streetwise check.</p>
   ${!pop?'<p class="empty">No one lives here.</p>':!found?`<div class="card"><h3>Look for a black market</h3>${st.bm.txt?`<p>${esc(st.bm.txt)}</p>`:''}<p class="muted small">Streetwise 8+. A bad failure (Effect \u22124 or worse) means someone noticed, and the GM is told.</p>${pickHTML('bmkt',DB.locked)}<div class="acts"><button class="btn" data-act="shBM" ${DB.locked?'disabled':''}>Search</button></div></div>${gm()?`<p class="muted small">GM view: what the black market holds this visit (players see it once they find it).</p>${shopTable(rows,{bm:true,act:'shBuyBM',can:false})}`:''}`
   :`<div class="card"><p>${esc(st.bm.txt)}</p>${c?`<label class="f">Buying for<select data-on="shBuyer">${shopBuyers().map(x=>`<option value="${esc(x.id)}" ${x.id===c.id?'selected':''}>${esc(x.sh.name)}</option>`).join('')}</select></label> <span>Personal credits: <b>${money(shPlayer(c).credits)}</b></span>`:''}${gm()?' <button class="btn small alt" data-act="shBMClear">Lose the contact</button>':''}</div>${shopTable(rows,{bm:true,act:'shBuyBM',can:!!c&&!DB.locked})}`}`}
 view('shops',top+shopHead(W)+`<div class="cbtabs">${tabs.map(([k,l])=>`<button class="chip" aria-pressed="${SHOPV.tab===k}" data-act="shTab" data-v="${k}">${l}</button>`).join('')}</div>`+body)},{acts:{
 shTab(b){SHOPV.tab=b.dataset.v;render()},shGrp(b){SHOPV.grp=b.dataset.v;render()},shBuyer(el){SHOPV.buyer=el.value;render()},
 shQ(el){SHOPV.q=el.value;const pos=el.selectionStart;render();const n=$('shQ');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}},
 async shReroll(){if(!gmOK())return;const W=shopWorld();if(!W)return;if(!await confirmDlg('Reroll stock','Roll new stock for every shop here? Purchases and haggles for this visit are kept on the record but the shelves change.','Reroll'))return;const st=shopState(W);st.salt++;st.sold={};st.force={};commit(`Rerolled the shops at ${W.y.name}`)},
 shRemove(b){if(!gmOK())return;const W=shopWorld(),st=shopState(W);st.force[b.dataset.id]=0;commit('Took an item out of stock at '+W.y.name,true)},
 shAdd(){if(!gmOK())return;const W=shopWorld(),st=shopState(W),n=($('shAddQ').value||'').trim().toLowerCase(),e=[...shopPersonalItems(),...shopVehicles(),...shopParts()].find(x=>x.name.toLowerCase()===n);if(!e)return toast('Pick an item from the list.');st.force[e.id]=1;commit(`Put ${e.name} in stock at ${W.y.name}`,true)},
 shHagClear(b){if(!gmOK())return;const W=shopWorld(),st=shopState(W);delete st.hag[b.dataset.who];commit('Cleared a haggle at '+W.y.name,true)},
 async shHaggle(b){const W=shopWorld();if(!W||DB.locked)return;const st=shopState(W),who=b.dataset.who;if(st.hag[who])return;
  if(who==='ship'){if(!can('creditAdjust'))return}else{const c=shopBuyer();if(!c||String(shopPI(c))!==who||!cbCan(c))return}
  const G=await pickCheck('haggle');if(!G)return;const d6=()=>1+((Math.random()*6)|0),a=d6(),c2=d6(),tot=a+c2+G.dm,eff=tot-8,pct=eff>=0?-Math.min(30,5*(eff+1)):Math.min(20,5*-eff);
  const whoName=who==='ship'?'the ship':DB.players[+who]?DB.players[+who].name:'?',txt=`${rollLine(a,c2,G)} vs 8: Effect ${sgn(eff)}. Prices ${pct<0?'\u2212':'+'}${Math.abs(pct)}% for ${whoName} this visit.`;
  st.hag[who]={pct,txt};if(typeof r20Say==='function')r20Say('shops',`Haggling at ${W.y.name}`,txt);commit(`Haggled at ${W.y.name}: ${txt}`)},
 async shBuy(b){ACTS.shops.buyPersonal(b.dataset.id,false)},async shBuyBM(b){ACTS.shops.buyPersonal(b.dataset.id,true)},
 async buyPersonal(id,bm){const W=shopWorld();if(!W||DB.locked)return;const st=shopState(W),c=shopBuyer();if(!c||!cbCan(c))return toast('Pick a character you can buy for.');
  const e=shopPersonalItems().find(x=>x.id===id);if(!e)return;const o=shopRoll(e,W,st);if(bm?!(st.bm.found&&o.onBM):!o.inStock)return;
  const left=bm?Math.max(0,1-o.bmSold):o.qty;if(left<1)return toast('Sold out.');const pi=shopPI(c),P=DB.players[pi],each=bm?o.bmPrice:shopPriceFor(o.price,shopHag(st,String(pi)));
  let q=1;if(left>1){const v=await dialog('Buy '+e.name,`<p>${money(each)} each, ${left} in stock.</p><label class="f">Quantity<input id="shQn" type="number" min="1" max="${left}" step="1" value="1"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Next',value:()=>Math.round(+$('shQn').value||0)}]);if(v==null)return;q=v;if(!(q>=1&&q<=left))return toast('Enter a quantity from 1 to '+left+'.')}
  const tot=each*q;if(tot>P.credits)return toast(`${c.sh.name} needs ${money(tot)} and has ${money(P.credits)}.`);
  if(!await confirmDlg('Buy '+e.name,`${c.sh.name} buys ${q>1?q+' \u00d7 ':''}${e.name}${bm?' on the black market':''} for ${money(tot)}? It goes onto their sheet.`,'Buy'))return;
  P.credits-=tot;const k=bm?'bm:'+e.id:e.id;st.sold[k]=(+st.sold[k]||0)+q;cpGearAdd(c,e,q,`Bought ${q>1?q+' \u00d7 ':''}${e.name} at ${W.y.name} for ${money(tot)}${bm?' (black market)':''}`);
  if(typeof r20Say==='function')r20Say('shops',`${c.sh.name} bought ${e.name}`,`${q>1?q+' \u00d7 ':''}${e.name} for ${money(tot)} at ${W.y.name}${bm?' (black market)':''}`,{secret:bm});
  commit(`${c.sh.name} bought ${q>1?q+' \u00d7 ':''}${e.name} for ${money(tot)} at ${W.y.name}${bm?' on the black market':''}`,bm)},
 async shBuyVeh(b){const W=shopWorld();if(!W||!can('creditAdjust')||DB.locked)return;const st=shopState(W),e=shopVehicles().find(x=>x.id===b.dataset.id);if(!e)return;const o=shopRoll(e,W,st);if(!o.inStock||o.qty<1)return;
  const each=shopPriceFor(o.price,shopHag(st,'ship')),t=shopVehTons(e);if(each>DB.credits)return toast(`That costs ${money(each)}; the treasury holds ${money(DB.credits)}.`);if(t>cargoFree())return toast(`It needs ${fmt(t)} t of cargo space; ${fmt(cargoFree())} t is free.`);
  if(!await confirmDlg('Buy '+e.name,`Buy ${e.name} for ${money(each)} from the ship treasury? It takes ${fmt(t)} t in the cargo deck.`,'Buy'))return;
  DB.credits-=each;st.sold[e.id]=(+st.sold[e.id]||0)+1;DB.items.push({id:uid(),name:e.name,category:'vehicle',tons:t,description:shopStatLine(e),cp:e.id});
  if(typeof r20Say==='function')r20Say('shops',`Bought ${e.name}`,`${money(each)} from the ship treasury at ${W.y.name}`);commit(`Bought ${e.name} for ${money(each)} from the ship treasury at ${W.y.name}`)},
 async shBuyPart(b){const W=shopWorld();if(!W||!can('creditAdjust')||DB.locked)return;const st=shopState(W),e=shopParts().find(x=>x.id===b.dataset.id);if(!e)return;const o=shopRoll(e,W,st);if(!o.inStock||o.qty<1)return;
  const each=shopPriceFor(o.price,shopHag(st,'ship'));if(each>DB.credits)return toast(`That costs ${money(each)}; the treasury holds ${money(DB.credits)}.`);
  const slots=LO().slots.filter(s=>s.type===e.type);
  const v=await dialog('Buy '+e.name,`<p>${money(each)} from the ship treasury.</p><label class="f">Where does it go?<select id="shTo"><option value="">Store it in the cargo deck (${fmt(+e.tons||0)} t)</option>${slots.map(s=>`<option value="${esc(s.id)}">Fit it: ${s.part?'replace '+esc(s.part.name)+' (it goes into storage)':'empty '+esc((SYS_TYPES[s.type]||{}).label||'')+' slot'}</option>`).join('')}</select></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Buy',value:()=>({to:$('shTo').value})}]);if(!v)return;
  const slot=slots.find(s=>s.id===v.to),old=slot&&slot.part,need=slot?(old?+old.tons||0:0):(+e.tons||0);if(need>cargoFree())return toast(`Storing it needs ${fmt(need)} t of cargo space; ${fmt(cargoFree())} t is free.`);
  const part={name:e.name,type:e.type,tl:e.tl,rating:e.rating??'',power:+e.power||0,tons:+e.tons||0,cost:+e.cost||0,status:'ok',notes:e.notes||'',stats:Array.isArray(e.stats)?e.stats.map(x=>({...x})):[]};
  const store=p=>DB.items.push({id:uid(),name:p.name,category:'spare',tons:+p.tons||0,description:'Spare ship part: '+((SYS_TYPES[p.type]||{}).label||p.type),part:{...p,type:p.type||e.type}});
  DB.credits-=each;st.sold[e.id]=(+st.sold[e.id]||0)+1;if(slot){if(old)store({...old,type:slot.type});slot.part=part}else store(part);
  if(typeof r20Say==='function')r20Say('shops',`Bought ${e.name}`,`${money(each)} from the ship treasury at ${W.y.name}${slot?', fitted':', stored'}`);commit(`Bought ${e.name} for ${money(each)} at ${W.y.name}${slot?`, fitted${old?` in place of ${old.name}`:''}`:', stored in the cargo deck'}`)},
 async shBuyAmmo(b){const W=shopWorld();if(!W||!can('creditAdjust')||DB.locked)return;const st=shopState(W),e=shopParts().find(x=>x.id===b.dataset.id&&x.type==='ammo');if(!e)return;const o=shopRoll(e,W,st);if(!o.inStock||o.qty<1)return;
  const each=shopPriceFor(o.price,shopHag(st,'ship')),per=+e.per||1;
  const v=await dialog('Buy '+e.name,`<p>${money(each)} for ${per} (${o.qty} lot${o.qty===1?'':'s'} in stock). It goes into the ship\u2019s magazine.${e.tonsEach?` Each takes ${fmt(Math.round(e.tonsEach*1000)/1000)} t of cargo.`:''}</p><label class="f">Lots<input id="shQn" type="number" min="1" max="${o.qty}" step="1" value="1"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Buy',value:()=>Math.round(+$('shQn').value||0)}]);
  if(v==null)return;const q=v;if(!(q>=1&&q<=o.qty))return toast('Enter a number from 1 to '+o.qty+'.');const tot=each*q,t=(+e.tonsEach||0)*per*q;
  if(tot>DB.credits)return toast(`That costs ${money(tot)}; the treasury holds ${money(DB.credits)}.`);if(t>cargoFree())return toast(`It needs ${fmt(Math.round(t*100)/100)} t of cargo space; ${fmt(cargoFree())} t is free.`);
  DB.credits-=tot;st.sold[e.id]=(+st.sold[e.id]||0)+q;const S2=ammoStore();S2[e.id]=(+S2[e.id]||0)+per*q;
  if(typeof r20Say==='function')r20Say('shops',`Bought ${e.name}`,`${per*q} for ${money(tot)} from the ship treasury at ${W.y.name}`);commit(`Bought ${per*q} ${e.name} for ${money(tot)} at ${W.y.name} (into the magazine)`)},
 async shBM(){const W=shopWorld();if(!W||DB.locked)return;const st=shopState(W);const G=await pickCheck('bmkt');if(!G)return;const d6=()=>1+((Math.random()*6)|0),a=d6(),c2=d6(),eff=a+c2+G.dm-8,line=`${rollLine(a,c2,G)} vs 8: Effect ${sgn(eff)}.`;
  if(eff>=0){st.bm={found:true,txt:`Found a contact. ${line}`};if(typeof r20Say==='function')r20Say('shops','Black market search',line,{secret:true});commit(`Found a black market at ${W.y.name}`,true);return}
  st.bm={found:false,txt:`No luck. ${line}${eff<=-4?' Someone noticed the questions.':''}`};if(typeof r20Say==='function')r20Say('shops',eff<=-4?'Black market search: someone noticed':'Black market search failed',`At ${W.y.name}: ${line}`,{secret:true});commit(`Black market search failed at ${W.y.name}${eff<=-4?' (someone noticed)':''}`,true)},
 shBMClear(){if(!gmOK())return;const W=shopWorld(),st=shopState(W);st.bm={};commit('The black market contact at '+W.y.name+' went quiet',true)}}});

/* GM Settings: Shops section */
function shopSetNote(){const S=shopS(),n=Object.values(S.rules).reduce((a,r)=>a+(Array.isArray(r)?r.length:0),0);return `TL rarity, law levels, ${n} faction rule${n===1?'':'s'}, ${shopParts().length} ship part${shopParts().length===1?'':'s'}`}
function shopSetHTML(){const S=shopS(),facs=typeof CONTROL_OPTS==='function'?CONTROL_OPTS():[],items=[...shopPersonalItems(),...shopVehicles(),...shopParts()];
 const targets=[...SHOP_CATS.map(c=>['cat:'+c[0],c[1]]),...SHOP_ORDER_PARTS().map(t=>['cat:part:'+t,'Ship part: '+SYS_TYPES[t].plural]),['cat:part:ammo','Ship ammunition']];
 return `<h4>Chance an item is in stock, by world TL minus item TL</h4><p class="muted small">Percent per visit, before the population (personal shop and vehicles) or starport (ship parts) size factor. Worse than \u22126 uses the \u22126 value; better than +4 uses +4.</p>
  <div class="row shoptl">${SHOP_TLD.map(d=>`<label class="f">${d>0?'+':''}${d}<input type="number" min="0" max="100" step="1" data-shtl="${d}" value="${esc(S.tl[String(d)])}"></label>`).join('')}</div>
  <div class="row"><label class="f">Black market price \u00d7<input id="shBMm" type="number" min="1" step=".1" value="${S.bmMul}"></label><label class="f">Limited: stock chance \u00d7<input id="shLm" type="number" min="0" max="1" step=".05" value="${S.limMul}"></label><label class="f">Limited: price \u00d7<input id="shLp" type="number" min="1" step=".05" value="${S.limPrice}"></label><label class="f">Price +% per TL above the world<input id="shLow" type="number" min="0" step="1" value="${S.lowTl}"></label><label class="f">Highest TL sold anywhere <span class="muted small">(blank: no cap)</span><input id="shCap" type="number" min="0" max="25" step="1" value="${S.tlCap??''}"></label></div>
  <p class="muted small">The TL cap keeps anything above it out of every shop and the black market (you can still put an item in stock by hand), for holding back new technology until later in the campaign.</p>
  <h4>Law level that bans each category</h4><p class="muted small">From this law level up, the category is off the normal shelves (black market only). Leave a box empty for never.</p>
  <div class="shlaw">${SHOP_CATS.map(([k,l])=>{const v=shopLawOf(k);return `<label class="f">${esc(l)}<input type="number" min="0" max="20" step="1" data-shlaw="${k}" value="${v==null?'':v}"></label>`}).join('')}</div>
  <div class="acts"><button class="btn" data-act="shSaveSet">Save shop settings</button><button class="btn alt" data-act="shResetSet">Back to the defaults</button></div>
  <h4>Faction rules</h4><p class="muted small">Per controlling faction: banned (black market only), limited (rarer and pricier) or allowed (overrides the law level). A rule on one item beats a rule on its category.</p>
  ${facs.map(f=>{const R=Array.isArray(S.rules[f])?S.rules[f]:[];return `<div class="shfac"><b>${esc(f)}</b> ${R.length?R.map((r,k)=>{const nm=r.t.startsWith('item:')?((items.find(e=>e.id===r.t.slice(5))||{}).name||r.t.slice(5)):shopCatLabel(r.t.slice(4));return `<span class="pill ${r.m==='ban'?'bad':r.m==='allow'?'ok':''}">${r.m==='ban'?'Banned':r.m==='allow'?'Allowed':'Limited'}: ${esc(nm)} <button class="linkbtn" data-act="shRuleDel" data-f="${esc(f)}" data-k="${k}" aria-label="Remove rule">\u00d7</button></span>`}).join(' '):'<span class="muted small">No rules</span>'}</div>`}).join('')}
  <div class="row"><label class="f">Faction<select id="shRF">${facs.map(f=>`<option>${esc(f)}</option>`).join('')}</select></label><label class="f">Category<select id="shRT"><option value="">Pick a category, or name an item \u2192</option>${targets.map(([k,l])=>`<option value="${esc(k)}">${esc(l)}</option>`).join('')}</select></label><label class="f grow">or one item<input id="shRI" list="shRIL" placeholder="Item name"><datalist id="shRIL">${items.map(e=>`<option value="${esc(e.name)}">`).join('')}</datalist></label><label class="f">Rule<select id="shRM"><option value="ban">Banned</option><option value="limit">Limited</option><option value="allow">Allowed</option></select></label><button class="btn" data-act="shRuleAdd">Add rule</button></div>
  <h4>Ship parts catalogue</h4><p class="muted small">Starts with the ship weapons from the Homebrew Equipment doc. Parts here can turn up in the Dock & Garage at worlds with a starport. Editing a built-in part keeps your version; deleting one hides it.</p>
  ${shopParts().length?`<div class="scroll"><table><thead><tr><th>Part</th><th>Kind</th><th class="n">TL</th><th class="n">Cost</th><th></th></tr></thead><tbody>${shopParts().map(p=>`<tr><td>${esc(p.name)}<br><span class="muted small">${esc(shopStatLine(p))}</span></td><td>${p.type==='ammo'?'Ammunition':esc((SYS_TYPES[p.type]||{}).label||p.type)}</td><td class="n">${p.tl??''}</td><td class="n">${money(p.cost)}</td><td class="n"><button class="btn small alt" data-act="shPartEd" data-id="${esc(p.id)}">Edit</button><button class="btn small danger" data-act="shPartDel" data-id="${esc(p.id)}">Delete</button></td></tr>`).join('')}</tbody></table></div>`:''}
  <div class="acts"><button class="btn alt" data-act="shPartEd">Add a ship part</button></div>${typeof ioHTML==='function'?ioHTML():''}`}
const SHOP_ORDER_PARTS=()=>typeof SYS_ORDER!=='undefined'?SYS_ORDER:Object.keys(SYS_TYPES);
const SHOP_SET_ACTS={
 shSaveSet(){if(!gmOK())return;const s=DB.set.shop||(DB.set.shop={}),tl={},law={};
  document.querySelectorAll('[data-shtl]').forEach(el=>{tl[el.dataset.shtl]=Math.max(0,Math.min(100,+el.value||0))});
  document.querySelectorAll('[data-shlaw]').forEach(el=>{law[el.dataset.shlaw]=el.value===''?'':Math.max(0,Math.round(+el.value))});
  Object.assign(s,{tl,law,bmMul:Math.max(1,+$('shBMm').value||3),limMul:Math.max(0,Math.min(1,+$('shLm').value||0)),limPrice:Math.max(1,+$('shLp').value||1),lowTl:Math.max(0,+$('shLow').value||0),tlCap:$('shCap').value===''?'':Math.max(0,Math.round(+$('shCap').value))});commit('Changed the shop settings')},
 async shResetSet(){if(!gmOK())return;if(!await confirmDlg('Shop defaults','Put the TL chances, prices and law levels back to the defaults? Faction rules and ship parts stay.','Reset'))return;const s=DB.set.shop||(DB.set.shop={});delete s.tl;delete s.law;delete s.bmMul;delete s.limMul;delete s.limPrice;delete s.lowTl;delete s.tlCap;commit('Reset the shop settings to the defaults')},
 shRuleAdd(){if(!gmOK())return;const s=DB.set.shop||(DB.set.shop={});s.rules=s.rules&&typeof s.rules==='object'?s.rules:{};const f=$('shRF').value,m=$('shRM').value,nm=($('shRI').value||'').trim().toLowerCase();
  let t=$('shRT').value;if(nm){const e=[...shopPersonalItems(),...shopVehicles(),...shopParts()].find(x=>x.name.toLowerCase()===nm);if(!e)return toast('Pick an item from the list, or clear the item box.');t='item:'+e.id}
  if(!f||!t)return toast('Pick a faction and a category or an item.');const R=Array.isArray(s.rules[f])?s.rules[f]:(s.rules[f]=[]);const ex=R.find(r=>r.t===t);if(ex)ex.m=m;else R.push({t,m});commit(`Shop rule for ${f}: ${m} ${t.startsWith('item:')?nm:shopCatLabel(t.slice(4))}`)},
 shRuleDel(b){if(!gmOK())return;const R=(shopS().rules[b.dataset.f])||[];R.splice(+b.dataset.k,1);commit('Removed a shop rule for '+b.dataset.f)},
 async shPartEd(b){if(!gmOK())return;const id=b.dataset.id,p=id?(DB.parts.find(x=>x.id===id)||shopParts().find(x=>x.id===id)):{type:'weapon',name:'',tl:12,cost:0,rating:'',power:0,tons:0,notes:''};if(!p)return;
  const K=typeof AMMO_KINDS!=='undefined'?AMMO_KINDS:{},ko=(v,none)=>`${none?`<option value="">${none}</option>`:''}${Object.entries(K).map(([k,l])=>`<option value="${k}" ${k===v?'selected':''}>${esc(l)}</option>`).join('')}`;
  const v=await dialog(id?'Edit ship part':'Add a ship part',`<div class="form"><label>Name<input id="pN" maxlength="80" value="${esc(p.name)}"></label><label>Kind<select id="pT">${SHOP_ORDER_PARTS().map(t=>`<option value="${t}" ${t===p.type?'selected':''}>${esc(SYS_TYPES[t].label)}</option>`).join('')}<option value="ammo" ${p.type==='ammo'?'selected':''}>Ammunition</option></select></label>
   <div class="two"><label>TL<input id="pL" type="number" min="0" max="20" step="1" value="${p.tl??''}"></label><label>Cost (Cr)${p.type==='ammo'?' per lot':''}<input id="pC" type="number" min="0" step="1" value="${+p.cost||0}"></label></div>
   <div class="two"><label>Rating<input id="pR" maxlength="20" value="${esc(p.rating??'')}"></label><label>Power<input id="pP" type="number" step="1" value="${+p.power||0}"></label></div><label>Tons<input id="pW" type="number" min="0" step=".1" value="${+p.tons||0}"></label>
   <fieldset class="pamm"><legend>Ammunition</legend><p class="muted small">For a weapon: what it loads and how many it holds. For ammunition: its kind, how many come in one lot, and cargo per round in the magazine.</p>
   <div class="two"><label>Uses or is<select id="pAK">${ko(p.ammoKind,'None (energy weapon, or not ammunition)')}</select></label><label>Weapon holds<input id="pAM" type="number" min="0" step="1" value="${p.ammoMax??''}"></label></div>
   <div class="two"><label>Rounds per lot<input id="pAP" type="number" min="1" step="1" value="${p.per??''}"></label><label>Cargo tons per round<input id="pAT" type="number" min="0" step=".001" value="${p.tonsEach??''}"></label></div>
   <label class="chk"><input type="checkbox" id="pNS" ${p.noSale?'checked':''}> Never for sale (tracked only)</label></fieldset>
   <label>Notes<textarea id="pX" maxlength="500">${esc(p.notes||'')}</textarea></label></div>`,
   [{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>{const o={name:$('pN').value.trim(),type:$('pT').value,tl:$('pL').value===''?null:+$('pL').value,cost:Math.max(0,+$('pC').value||0),rating:$('pR').value.trim(),power:+$('pP').value||0,tons:Math.max(0,+$('pW').value||0),notes:$('pX').value.trim(),ammoKind:$('pAK').value||undefined,noSale:$('pNS').checked||undefined};
    const n=(i,f)=>{const x=$(i).value;return x===''?undefined:f(+x)};o.ammoMax=n('pAM',x=>Math.max(0,Math.round(x)));o.per=n('pAP',x=>Math.max(1,Math.round(x)));o.tonsEach=n('pAT',x=>Math.max(0,x));
    if(o.type==='ammo'&&!o.ammoKind){toast('Pick what kind of ammunition it is.');return KEEP}for(const k of Object.keys(o))if(o[k]===undefined)delete o[k];return o}}]);
  if(!v)return;if(!v.name)return toast('Give the part a name.');const clear=x=>{for(const k of ['ammoKind','ammoMax','per','tonsEach','noSale'])if(!(k in v))delete x[k]};
  if(id){const i=DB.parts.findIndex(x=>x.id===id);if(i>=0){clear(DB.parts[i]);Object.assign(DB.parts[i],v)}else{const c={id,...v,stats:(p.stats||[]).map(x=>({...x}))};DB.parts.push(c)}}else DB.parts.push({id:'sp'+uid(),...v});commit(`${id?'Edited':'Added'} ship part ${v.name}`)},
 async shPartDel(b){if(!gmOK())return;const p=shopParts().find(x=>x.id===b.dataset.id);if(!p||!await confirmDlg('Delete part',`Delete ${p.name} from the catalogue?`,'Delete',true))return;DB.parts=DB.parts.filter(x=>x.id!==p.id);if(typeof HB_PARTS!=='undefined'&&HB_PARTS.some(x=>x.id===p.id)){const s=DB.set.shop||(DB.set.shop={});s.partHide=[...new Set([...(s.partHide||[]),p.id])]}commit('Deleted ship part '+p.name)}};
if(ACTS['gm-settings'])Object.assign(ACTS['gm-settings'],SHOP_SET_ACTS);
