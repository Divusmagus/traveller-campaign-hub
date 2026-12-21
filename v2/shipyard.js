/* Ship Builder (GM): Traveller stats for each ship class. "Send to Roll20" makes numbered ship sheets
   (Corvette 1, Corvette 2…) through the HubBridge mod; an encounter's "Place on Roll20" puts their tokens on the map. */
const SB_BLANK={tl:12,hull:0,armour:0,shields:0,thrust:0,power:0,jump:0,sensors:'',crew:0,pilot:0,gunner:0,size:1,notes:'',weapons:[]};
let sbSel=null;
const sbSt=s=>{if(!s.st)s.st=JSON.parse(JSON.stringify(SB_BLANK));if(!Array.isArray(s.st.weapons))s.st.weapons=[];return s.st};
const sbSize=s=>{const t=+s.tons||0;return t>=2000?3:t>=400?2:1};
const sbArtCmd=s=>'!hub art '+s.id;
/* pictures: an uploaded one wins; the starting classes have art that ships with the hub */
const SB_ART={cruiser:'img/ships/cruiser.jpg',corvette:'img/ships/corvette.jpg',fighter:'img/ships/fighter.jpg'};
const sbImg=s=>s&&(s.img||(SB_ART[s.id]?new URL(SB_ART[s.id],location.href).href:''))||'';

page('shipyard','Ship Builder',()=>{const list=unitsOf('space');if(!sbSel||!shipById(sbSel))sbSel=(list[0]||{}).id||null;const s=shipById(sbSel);
 view('shipyard',head('Ship Builder','GM only. Traveller stats for each ship class. Send a class to Roll20 to make numbered ship sheets for it, then use Place on Roll20 in an encounter to put their tokens on the map.')+`
 <div class="sbwrap"><nav class="sblist" aria-label="Ship classes">${SIDES.map(([side,sl])=>{const l=list.filter(x=>sideOf(x)===side);return l.length?`<h4>${esc(sl)}</h4>${l.map(x=>`<button class="sbitem ${x.id===sbSel?'on':''}" data-act="sbPick" data-id="${esc(x.id)}">${sbImg(x)?`<img class="sbthumb" src="${esc(sbImg(x))}" alt="" loading="lazy">`:icon(shipIcon(x))}<span>${esc(x.name)}</span>${x.st&&x.st.hull?'':'<small>no stats</small>'}</button>`).join('')}`:''}).join('')}</nav>
 <div class="sbedit">${gmOK()?`<div class="acts sbtop"><button class="btn small alt" data-act="sbKharak" title="Stats, weapons, tonnage and salvage for Fighter, Corvette, Cruiser, Light carrier, Battle cruiser and Supply Ship">Fill in the proposed Kharak stats</button></div>`:''}${s?sbEditor(s):'<p class="empty">Add ship classes under Encounters, Ship classes.</p>'}</div></div>`)},{gm:true,acts:{
 sbPick(b){sbSel=b.dataset.id;render()},
 sbSet(el){const s=shipById(sbSel);if(!s||!gmOK())return;const st=sbSt(s),f=el.dataset.f,txt=['sensors','notes','computer'].includes(f);st[f]=txt?el.value.slice(0,f==='notes'?2000:80):Math.round(+el.value||0);persist()},
 sbW(el){const s=shipById(sbSel);if(!s||!gmOK())return;const w=sbSt(s).weapons[+el.dataset.r];if(!w)return;const f=el.dataset.f;w[f]=['tl','power','num','dm'].includes(f)?Math.round(+el.value||0):el.value.slice(0,80);persist()},
 sbAddW(){const s=shipById(sbSel);if(!s||!gmOK())return;const st=sbSt(s);st.weapons.push({mount:'Turret '+(st.weapons.length+1),type:'',range:'',damage:'',traits:'',power:0,tl:st.tl||12,num:1,dm:0});persist();render()},
 sbRmW(b){const s=shipById(sbSel);if(!s||!gmOK())return;sbSt(s).weapons.splice(+b.dataset.r,1);persist();render()},
 sbPool(el){const s=shipById(sbSel);if(!s||!gmOK())return;s.pool=Math.max(1,Math.min(20,Math.round(+el.value||5)));persist()},
 sbSend(){const s=shipById(sbSel);if(!s||!gmOK())return;if(!r20On())return toast('Turn on the Roll20 bridge in GM Settings first.');const st=sbSt(s);if(!(st.hull>0))return toast('Give the class a Hull first.');
  r20Queue({k:'cmd',ty:'ship',to:'',title:'Ship Builder',text:`Ship sheets: ${s.name} ×${s.pool||5}`,data:{a:'shipclass',cls:s.id,name:s.name,copies:s.pool||5,tons:+s.tons||0,side:sideOf(s),img:sbImg(s),st:{...st,size:st.size||sbSize(s)}},gm:true});
  s.r20sent=Date.now();r20Mute++;try{commit(`Sent ${s.name} to Roll20 as ${s.pool||5} ship sheets`)}finally{r20Mute--}},
 async sbPic(){const s=shipById(sbSel);if(!s||!gmOK())return;const u=await uploadPicture();if(!u)return;const s2=shipById(sbSel);if(!s2)return;s2.img=u;commit(`New picture for ${s2.name}`);render()},
 sbPicReset(){const s=shipById(sbSel);if(!s||!gmOK()||!s.img)return;delete s.img;commit(`Picture for ${s.name} reset`);render()},
 sbCopy(){const s=shipById(sbSel);if(!s)return;navigator.clipboard&&navigator.clipboard.writeText(sbArtCmd(s)).then(()=>toast('Copied: '+sbArtCmd(s)),()=>{})}}});

function sbEditor(s){const st=sbSt(s),E=gmOK(),d=E?'':'disabled',n=(f,l,min=0,max=999)=>`<label class="f">${l}<input type="number" min="${min}" max="${max}" step="1" value="${+st[f]||0}" data-on="sbSet" data-f="${f}" ${d}></label>`;
 return `<div class="card"><h3>${icon(shipIcon(s))} ${esc(s.name)}</h3><p class="muted small">${esc(SIDES.find(x=>x[0]===sideOf(s))?.[1]||'')} · ${s.tons?fmt(s.tons)+' t':'tonnage not set'} · Strength ${fmt(+s.strength||0)} (name, side, tonnage and salvage are set under Encounters, Ship classes)</p>
  <div class="sbpic">${sbImg(s)?`<img src="${esc(sbImg(s))}" alt="${esc(s.name)}">`:'<p class="empty">No picture yet.</p>'}${E?`<div class="acts"><button class="btn small alt" data-act="sbPic">${sbImg(s)?'Change the picture':'Add a picture'}</button>${s.img&&SB_ART[s.id]?'<button class="btn small alt" data-act="sbPicReset">Use the built-in picture</button>':s.img?'<button class="btn small alt" data-act="sbPicReset">Remove the picture</button>':''}</div>`:''}</div>
  <h4>Ship</h4><div class="row">${n('tl','TL',0,20)}${n('hull','Hull',0,99999)}${n('armour','Armour',0,99)}${n('shields','Shields',0,99999)}${n('thrust','Thrust',0,20)}${n('jump','Jump',0,9)}</div>
  <div class="row">${n('fuel','Fuel (t)',0,99999)}${n('cargo','Cargo (t)',0,99999)}<label class="f grow">Computer<input value="${esc(st.computer||'')}" maxlength="80" data-on="sbSet" data-f="computer" placeholder="Computer/15" ${d}></label><label class="f">Token size<select data-on="sbSet" data-f="size" ${d}>${[1,2,3,4].map(k=>`<option value="${k}" ${(st.size||sbSize(s))===k?'selected':''}>${k}×${k} squares</option>`).join('')}</select></label></div>
  <h4>Sensors</h4><div class="row"><label class="f grow">Type<input value="${esc(st.sensors||'')}" maxlength="80" list="sbSensList" data-on="sbSet" data-f="sensors" placeholder="Military" ${d}></label><datalist id="sbSensList">${['Basic','Civilian','Military','Improved','Advanced'].map(x=>`<option value="${x}">`).join('')}</datalist>${n('sensDm','Sensor DM',-6,6)}${n('sensTl','Sensor TL',0,20)}</div>
  <h4>Power</h4><div class="row">${n('power','Power plant',0,99999)}${n('pBasic','Basic systems',0,99999)}${n('pManu','Manoeuvre',0,99999)}${n('pJump','Jump',0,99999)}${n('pSens','Sensors',0,99999)}${n('pWeap','Weapons',0,99999)}</div>
  <h4>Crew</h4><div class="row">${n('crew','Crew',0,9999)}${n('pilot','Pilot skill',-3,6)}${n('pilotChar','Pilot DEX DM',-3,3)}${n('gunner','Gunner DM',-6,12)}${n('engineer','Engineer skill',-3,6)}${n('sensOp','Sensor operator',-3,6)}${n('tactics','Tactics',-3,6)}</div>
  <p class="muted small">Skills are the NPC crew's: Pilot goes on the sheet's piloting roll, Sensor operator on its sensors roll, and the Gunner DM is added to every weapon. Engineer and Tactics go on the sheet's Bio tab for your reference.</p>
  <h4>Weapons</h4>${st.weapons.length?`<table class="sbw"><thead><tr><th>Mount</th><th>Weapon</th><th>Range</th><th>Damage</th><th>Traits</th><th>Power</th><th>TL</th><th>#</th><th>DM</th><th></th></tr></thead><tbody>${st.weapons.map((w,r)=>`<tr>${[['mount',''],['type','Pulse Laser'],['range','Long'],['damage','2D'],['traits','']].map(([f,ph])=>`<td><input value="${esc(w[f]||'')}" placeholder="${ph}" maxlength="80" data-on="sbW" data-r="${r}" data-f="${f}" ${d}></td>`).join('')}${['power','tl','num','dm'].map(f=>`<td><input type="number" step="1" value="${+w[f]||0}" data-on="sbW" data-r="${r}" data-f="${f}" style="width:58px" ${d}></td>`).join('')}<td><button class="btn small alt" data-act="sbRmW" data-r="${r}" aria-label="Remove weapon" ${d}>✕</button></td></tr>`).join('')}</tbody></table>`:'<p class="empty">No weapons yet.</p>'}
  <div class="acts"><button class="btn alt" data-act="sbAddW" ${d}>Add a weapon</button></div><p class="muted small">DM is the weapon's own DM; the Gunner DM above is added for the crew's skill.</p>
  <label class="f">Notes<textarea rows="3" maxlength="2000" data-on="sbSet" data-f="notes" ${d}>${esc(st.notes||'')}</textarea></label></div>
 <div class="card"><h3>Roll20</h3>${r20On()?'':'<p class="warn">Turn on the Roll20 bridge in GM Settings to send ships.</p>'}
  <div class="row"><label class="f">Ship sheets to keep<input type="number" min="1" max="20" step="1" value="${s.pool||5}" data-on="sbPool" ${d}></label><button class="btn" data-act="sbSend" ${E&&r20On()?'':'disabled'}>${s.r20sent?'Update the Roll20 sheets':'Send to Roll20'}</button></div>
  <p class="small">${s.r20sent?`Sent ${esc(new Date(s.r20sent).toLocaleString())}${s.r20copies?`: ${s.r20copies} sheets, named ${esc(s.name)} 1 to ${s.r20copies}`:''}.`:'Not sent yet.'} Sending again updates every sheet's stats without touching damage on ships in a fight. The picture goes on each sheet's Bio tab.</p>
  <p class="small"><b>Token marker:</b> ${s.r20color?`<span class="edot" style="background:${MARK_HEX[s.r20color]||s.r20color}">1</span> ${esc(s.r20color)}, numbered by sheet (${esc(s.name)} 1 has ${esc(s.r20color)} 1)`:'given when the class is sent or first placed'}.</p>
  <p class="small"><b>Token art:</b> ${s.r20art?'<span class="good">set</span>':'<span class="warn">not set yet</span>'}. Drop the art on the Roll20 map, select it, and type <code>${esc(sbArtCmd(s))}</code> in chat. <button class="btn small alt" data-act="sbCopy">Copy</button></p></div>`}

/* encounters: put the fight's ships on the Roll20 map; Destroyed and Fled stay in step both ways */
if(ACTS.encounters){const base={tok:ACTS.encounters.tok,allFled:ACTS.encounters.allFled,allDown:ACTS.encounters.allDown};
 const markOut=list=>{if(!r20On())return;list.filter(x=>x.r20k).forEach(x=>r20Queue({k:'cmd',ty:'ship',to:'',title:'Encounter',text:`${x.name} ${x.r20k}: ${x.state==='escaped'?'fled':x.state}`,data:{a:'mark',cls:x.shipId,k:x.r20k,state:x.state},gm:true}))};
 ACTS.encounters.tok=b=>{base.tok(b);const s=DB.combat&&DB.combat.ships.find(x=>x.id===b.dataset.id);if(s)markOut([s])};
 ACTS.encounters.allFled=()=>{const before=DB.combat?DB.combat.ships.filter(x=>x.state==='active'):[];base.allFled();markOut(before)};
 ACTS.encounters.allDown=()=>{const before=DB.combat?DB.combat.ships.filter(x=>x.state==='active'):[];base.allDown();markOut(before)};
 ACTS.encounters.r20Place=()=>{const c=DB.combat;if(!c||c.ground||!r20On())return;const ships=c.ships.filter(x=>x.state==='active'&&!x.r20k);if(!ships.length)return toast('Every ship in the fight is already on the map.');
  // ships whose class has no Roll20 sheets yet are left off the map; the rest still go
  const ready=ships.filter(x=>{const s=shipById(x.shipId);return s&&s.r20sent}),skip=[...new Set(ships.filter(x=>!ready.includes(x)).map(x=>(shipById(x.shipId)||x).name))];
  if(!ready.length)return toast('None of these ships has Roll20 sheets yet. Send their classes from the Ship Builder first: '+skip.join(', '));
  r20Queue({k:'cmd',ty:'ship',to:'',title:'Encounter',text:`Place ${ready.length} ship${ready.length>1?'s':''} on the map`,data:{a:'deploy',ships:ready.map(x=>({key:x.id,cls:x.shipId,name:x.name}))},gm:true});persist();
  toast(skip.length?`Sent ${ready.length} to Roll20. Not placed (no Roll20 sheets): ${skip.join(', ')}`:'Sent to Roll20.')}}
/* the Place on Roll20 button, under the fight's token list */
if(typeof combatHTML==='function'){const _cH=combatHTML;combatHTML=function(c){const h=_cH(c);if(c.ground||!r20On())return h;const placed=c.ships.filter(x=>x.r20k).length;
 return h.replace('<p class="cstat">',`<div class="acts"><button class="btn alt" data-act="r20Place">Place on Roll20</button><span class="muted small">${placed?`${placed} on the Roll20 map. `:''}Tokens go in the top-left corner of the players' page. Ending the encounter clears them from the map.</span></div><p class="cstat">`)}}

/* ---------- enemy ships in the fight: Hull, Shields, critical hits and weapons, in step with their Roll20 sheets ----------
   x.e on each placed ship: {hull,hm,sh,sm,arm,arm0,crits:[{loc,sev,at}],w:[{adj,st}],at:{hull,shield,clear}}.
   Critical hit effects are applied here: armour, thrust, piloting and sensor DMs, weapons, and Hull Severity increases.
   Hull damage from Hull critical hits is posted in Roll20 as a button for the players to roll. */
let eOpen=new Set();
const eCls=x=>shipById(x.shipId);
const eName=x=>`${(eCls(x)||x).name} ${x.r20k}`;
const eWeapons=x=>((eCls(x)&&eCls(x).st&&eCls(x).st.weapons)||[]);
function eSt(x){const st=(eCls(x)&&eCls(x).st)||{};if(!x.e)x.e={hull:+st.hull||0,hm:+st.hull||0,sh:+st.shields||0,sm:+st.shields||0,arm:+st.armour||0,crits:[],at:{}};const e=x.e;
 if(!e.at)e.at={};if(!Array.isArray(e.crits))e.crits=[];if(e.arm0==null)e.arm0=+st.armour||0;if(!Array.isArray(e.w))e.w=[];eWeapons(x).forEach((w,i)=>{if(!e.w[i])e.w[i]={adj:0,st:'ok'}});if(!Array.isArray(e.pend))e.pend=[];return e}
function enemyFresh(x){x.e=null;eSt(x)}
const eBand=(h,m)=>h<=0?-1:Math.min(9,Math.ceil(h/(m*0.1))-1);
const eSevOf=(e,loc)=>{const c=e.crits.find(y=>y.loc===loc);return c?c.sev:0};
const d3=()=>1+((Math.random()*3)|0),nD=n=>{let t=0;for(let k=0;k<n;k++)t+=critD6();return t};
/* what the current Severities mean for the ship; worked out again whenever they change, so repairs undo them */
function eDerived(x){const e=eSt(x),st=(eCls(x)&&eCls(x).st)||{},m=eSevOf(e,'mdrive'),p=eSevOf(e,'power'),sn=eSevOf(e,'sensors'),j=eSevOf(e,'jdrive');
 return {thrust:m>=5?0:Math.max(0,(+st.thrust||0)-Math.max(0,Math.min(m,4)-1)),thrust0:+st.thrust||0,pilotPen:m>=1&&m<5?-1:0,sensPen:sn>=1?-2:0,sensTxt:sn>=2?critEffect('sensors',sn):'',
  power:p>=4?0:p===3?40:p===2?80:p===1?90:100,jumpTxt:j?critEffect('jdrive',j).replace(/,?\s*Hull Severity.*$/,''):''}}
/* raise the Hull location by n Severities (from other locations' effects) */
function eHullUp(x,n,out){const e=eSt(x),c=e.crits.find(y=>y.loc==='hull'),from=c?c.sev:0;
 if(from>=6){e.pend.push({dice:6,why:'Hull critical hit again at Severity 6'});out.push('Hull already at Severity 6: 6D Hull damage to roll');return}
 const to=Math.min(6,from+n);if(c){c.sev=to;c.at=Date.now()}else e.crits.push({loc:'hull',sev:to,at:Date.now()});eFx(x,'hull',from,to,out)}
/* apply each Severity step reached, from+1 … to */
function eFx(x,loc,from,to,out){const e=eSt(x),W=eWeapons(x),pick=f=>{const ok=e.w.map((w,i)=>i).filter(i=>i<W.length&&f(e.w[i]));return ok.length?ok[(Math.random()*ok.length)|0]:-1},wn=i=>`${W[i].mount?W[i].mount+' ':''}${W[i].type||'weapon'}`;
 if(to<=from)return;
 if(loc==='hull'){e.pend.push({dice:to,why:`Hull critical hit, Severity ${to}`});out.push(`Hull Severity ${to}: ${to}D Hull damage to roll`);return}
 for(let s=from+1;s<=to;s++){let up=0;
  if(loc==='weapon'){
   if(s===1){const i=pick(w=>w.st==='ok');if(i>=0){e.w[i].adj-=1;out.push(`${wn(i)} DM −1`)}else out.push('Weapon hit: no working weapon left')}
   else if(s===2){const i=pick(w=>w.st==='ok');if(i>=0){e.w[i].st='off';out.push(`${wn(i)} disabled`)}else out.push('Weapon hit: no working weapon left')}
   else{const n=s===3||s===4?1:s===5?d3():critD6(),lost=[];for(let k=0;k<n;k++){const i=pick(w=>w.st!=='gone');if(i<0)break;e.w[i].st='gone';lost.push(wn(i))}
    out.push(lost.length?`${lost.join(', ')} ${s===3?'destroyed':'exploded'}`:'Weapon hit: no weapons left');if(s>=4)up=1}}
  else if(loc==='armour'){const r=s===1?1:s===2?d3():s<=4?critD6():nD(2),a0=e.arm;e.arm=Math.max(0,e.arm-r);out.push(`Armour −${r} (${a0} → ${e.arm})`);if(s>=5)up=1}
  else if(loc==='power'){if(s===5)up=1;if(s===6)up=critD6()}
  else if(loc==='fuel'){if(s===5)up=1;if(s===6)up=critD6()}
  else if(loc==='mdrive'||loc==='bridge'){if(s===6)up=1}
  else if(loc==='cargo'){if(s>=5)up=1}
  else if(loc==='jdrive'){if(s>=4)up=1}
  if(up){out.push(`Hull Severity +${up}`);eHullUp(x,up,out)}}
 const L=critLoc(loc);if(!['weapon','armour','hull'].includes(loc))out.push(`${L.name} Severity ${to}: ${critEffect(loc,to)}`)}
/* one critical hit on a location: a repeat hit raises the Severity by one */
function eCritHit(x,loc,sev,out){const e=eSt(x),ex=e.crits.find(c=>c.loc===loc);
 if(ex&&ex.sev>=6){out.push(`${critLoc(loc).name} hit again at Severity 6: 6D Hull damage to roll`);e.pend.push({dice:6,why:`${critLoc(loc).name} hit again at Severity 6`});return}
 const from=ex?ex.sev:0,to=ex?Math.min(6,Math.max(sev,ex.sev+1)):sev;if(ex){ex.sev=to;ex.at=Date.now()}else e.crits.push({loc,sev:to,at:Date.now()});eFx(x,loc,from,to,out)}
function eRollCrits(x,n){const e=eSt(x),out=[];if(e.hull<=0)return out;/* a wreck needs no crits */for(let k=0;k<n;k++){const{r,L}=critRollLoc();if(L){out.push(`2D ${r}: ${L.name}`);eCritHit(x,L.id,1,out)}}return out}
const eFxSig=x=>{const e=eSt(x),D=eDerived(x);return JSON.stringify([e.arm,D.thrust,D.sensPen,D.pilotPen,e.w.map(w=>[w.adj,w.st])])};
const eSnap=x=>{const e=eSt(x);return {hull:e.hull,sh:e.sh,c:Object.fromEntries(e.crits.map(c=>[critLoc(c.loc).name,c.sev])),fx:eFxSig(x)}};
/* send what changed since "before" to the ship's sheet; Hull damage to roll goes out as a button for the players */
function eSend(x,before){const e=eSt(x);
 if(!r20On()||!x.r20k){/* no Roll20: the hub rolls the Hull damage itself */e.pend.forEach(p=>{const d=nD(p.dice);e.hull=Math.max(0,e.hull-d);toast(`${eName(x)}: ${p.why}, ${p.dice}D = ${d}`)});e.pend=[];return}
 const now=eSnap(x),to=eName(x),q=(data,text)=>r20Queue({k:'cmd',ty:'enemy',to,title:to,text,data:{id:uid(),...data},gm:true});
 if(before.hull!==now.hull)q({a:'hull',now:now.hull},`${to}: Hull ${now.hull}`);
 if(before.sh!==now.sh)q({a:'shield',now:now.sh},`${to}: Shields ${now.sh}`);
 new Set([...Object.keys(before.c||{}),...Object.keys(now.c)]).forEach(n=>{const a=(before.c||{})[n]||0,b=now.c[n]||0;if(a!==b)q({a:'crit',loc:n,sev:b},`${to}: ${n} ${b?'Severity '+b:'repaired'}`)});
 if(before.fx!==now.fx){const D=eDerived(x),W=eWeapons(x);q({a:'enemyfx',armour:e.arm,thrust:D.thrust,sensPen:D.sensPen,pilotPen:D.pilotPen,weapons:W.map((w,i)=>({i,dm:(+w.dm||0)+(e.w[i]?e.w[i].adj:0),online:!e.w[i]||e.w[i].st==='ok'}))},`${to}: critical hit effects`)}
 e.pend.forEach(p=>q({a:'hullroll',dice:p.dice,why:p.why},`${to}: ${p.why} (${p.dice}D button)`));e.pend=[]}
function eMark(x){if(r20On()&&x.r20k)r20Queue({k:'cmd',ty:'ship',to:'',title:'Encounter',text:`${eName(x)}: ${x.state==='escaped'?'fled':x.state}`,data:{a:'mark',cls:x.shipId,k:x.r20k,state:x.state},gm:true})}
/* Hull at 0 puts the ship out of the fight */
function eDownCheck(x){const e=eSt(x);if(e.hull<=0&&x.state==='active'){x.state='destroyed';e.pend=[];eMark(x);return true}return false}
const eFind=id=>DB.combat&&DB.combat.ships.find(x=>x.id===id);
function eChanged(x,before,msg){eSend(x,before);const down=eDownCheck(x);persist();render();if(msg||down)toast((msg||'')+(down?(msg?' ':'')+eName(x)+' is destroyed.':''))}

/* a change that arrived from the ship's Roll20 sheet, token or Hull damage button */
function enemyBySheet(who){const c=DB.combat;if(!c||c.ground||!who)return null;return c.ships.find(y=>y.r20k&&r20Name(eName(y))===r20Name(who))||null}
function eHullFrom(x,prev,now,max,t,done,why){const e=eSt(x),A=e.at,nm=eName(x);if(t<(A.hull||0))return done('skip','Older than a Hull change already applied');A.hull=t;if(+max>0)e.hm=Math.round(+max);
 const before=eSnap(x);e.hull=Math.max(0,Math.min(e.hm||1e9,Math.round(+now||0)));before.hull=e.hull;
 const n=e.hm&&prev!=null?Math.max(0,eBand(+prev,e.hm)-eBand(e.hull,e.hm)):0,hits=eRollCrits(x,Math.min(10,n));eSend(x,before);const down=eDownCheck(x);persist();if(current==='encounters')render();
 if(hits.length){eOpen.add(x.id);toast(`${nm}: ${hits.join('; ')}`)}return done('ok',`${nm}: Hull ${e.hull}${why?' ('+why+')':''}`+(hits.length?`, crits: ${hits.join('; ')}`:'')+(down?', destroyed':''))}
function enemyFromSheet(x,d,done){const e=eSt(x),A=e.at,t=+d.at||Date.now(),nm=eName(x);r20Mute++;try{
 if(d.t==='enemyhull')return eHullFrom(x,d.prev,d.now,d.max,t,done,d.why);
 if(d.t==='hull'){const prev=e.hull;return eHullFrom(x,d.change!=null?(+d.now)-(+d.change):prev,d.now,d.max,t,done)}
 if(d.t==='shield'){if(t<(A.shield||0))return done('skip','Older than a shield change already applied');A.shield=t;if(d.max!=null&&+d.max>=0)e.sm=Math.round(+d.max);e.sh=Math.max(0,Math.round(+d.now||0));persist();if(current==='encounters')render();return done('ok',`${nm}: Shields ${e.sh}`)}
 if(d.t==='critclear'){if(t<(A.clear||0))return done('skip','Older than a reset already applied');A.clear=t;const before=eSnap(x);e.crits=e.crits.filter(c=>(c.at||0)>t);eSend(x,before);persist();if(current==='encounters')render();return done('ok',`${nm}: critical hits cleared`)}
 const L=critTable().find(c=>normSk(c.name)===normSk(d.loc)||normSk(c.id)===normSk(d.loc));if(!L)return done('warn','Unknown location '+d.loc);
 if(d.t==='crit6'){const before=eSnap(x);e.pend.push({dice:6,why:`${L.name} hit again at Severity 6`});eSend(x,before);return done('ok',`${nm}: ${L.name} hit again at Severity 6`)}
 if(t<(A.clear||0))return done('skip','Rolled before a later reset');const sev=Math.max(0,Math.min(6,+d.sev||0)),c=e.crits.find(y=>y.loc===L.id),from=c?c.sev:0,before=eSnap(x),out=[];
 if(!sev)e.crits=e.crits.filter(y=>y!==c);else if(c){c.sev=sev;c.at=t}else e.crits.push({loc:L.id,sev,at:t});
 before.c=eSnap(x).c;/* the sheet already shows this Severity */eFx(x,L.id,from,sev,out);eSend(x,before);const down=eDownCheck(x);persist();if(current==='encounters')render();if(out.length)toast(`${nm}: ${out.join('; ')}`);
 return done('ok',`${nm}: ${L.name} Severity ${sev}`+(out.length?`: ${out.join('; ')}`:'')+(down?', destroyed':''))}finally{r20Mute--}}

if(ACTS.encounters)Object.assign(ACTS.encounters,{
 eDmg(b){const x=eFind(b.dataset.id);if(!x||!can('enemyDamage'))return;const inp=document.getElementById('eD-'+x.id),dmg=Math.max(0,Math.round(+(inp&&inp.value)||0));if(!dmg)return toast('Type the damage first.');
  const e=eSt(x),before=eSnap(x),toSh=Math.min(e.sh,dmg),rest=Math.max(0,dmg-toSh-e.arm),h0=e.hull;e.sh-=toSh;e.hull=Math.max(0,e.hull-rest);
  const hits=e.hm?eRollCrits(x,Math.max(0,eBand(h0,e.hm)-eBand(e.hull,e.hm))):[];
  eChanged(x,before,`${eName(x)}: ${dmg} damage${toSh?`, ${toSh} on shields`:''}${rest?`, ${rest} to Hull after armour`:', stopped'}${hits.length?`. ${hits.join('; ')}`:''}.`);if(hits.length)eOpen.add(x.id)},
 eSet(el){const x=eFind(el.dataset.id);if(!x||!can('enemyDamage'))return;const e=eSt(x),before=eSnap(x),v=Math.max(0,Math.round(+el.value||0)),f=el.dataset.f;
  if(f==='hull'){const h0=e.hull;e.hull=Math.min(e.hm||v,v);const hits=e.hm&&e.hull<h0?eRollCrits(x,Math.max(0,eBand(h0,e.hm)-eBand(e.hull,e.hm))):[];eChanged(x,before,hits.length?`${eName(x)}: ${hits.join('; ')}`:'');if(hits.length)eOpen.add(x.id)}
  else if(f==='arm'){e.arm=Math.min(99,v);eChanged(x,before)}
  else{e.sh=Math.min(e.sm||v,v);eChanged(x,before)}},
 eTog(b){const id=b.dataset.id;eOpen.has(id)?eOpen.delete(id):eOpen.add(id);render()},
 eRoll(b){const x=eFind(b.dataset.id);if(!x||!can('enemyDamage'))return;const before=eSnap(x),h=eRollCrits(x,1);eChanged(x,before,`${eName(x)}: ${h.join('; ')}`)},
 eAdd(b){const x=eFind(b.dataset.id);if(!x||!can('enemyDamage'))return;const loc=(document.getElementById('eL-'+x.id)||{}).value,sev=Math.max(1,Math.min(6,+(document.getElementById('eS-'+x.id)||{}).value||1));if(!loc)return;
  const e=eSt(x),before=eSnap(x),c=e.crits.find(y=>y.loc===loc),from=c?c.sev:0,out=[];if(c){c.sev=sev;c.at=Date.now()}else e.crits.push({loc,sev,at:Date.now()});eFx(x,loc,from,sev,out);eChanged(x,before,out.length?`${eName(x)}: ${out.join('; ')}`:'')},
 eSev(b){const x=eFind(b.dataset.id);if(!x||!can('enemyDamage'))return;const e=eSt(x),before=eSnap(x),c=e.crits.find(y=>y.loc===b.dataset.loc);if(!c)return;const from=c.sev,out=[];c.sev=Math.max(0,Math.min(6,c.sev+(+b.dataset.d)));c.at=Date.now();if(!c.sev)e.crits=e.crits.filter(y=>y!==c);
  eFx(x,c.loc,from,c.sev,out);eChanged(x,before,out.length?`${eName(x)}: ${out.join('; ')}`:'')},
 eWst(b){const x=eFind(b.dataset.id);if(!x||!can('enemyDamage'))return;const e=eSt(x),before=eSnap(x),w=e.w[+b.dataset.i];if(!w)return;const order=['ok','off','gone'];w.st=order[(order.indexOf(w.st)+1)%3];if(w.st==='ok')w.adj=0;eChanged(x,before)},
 eRollsTog(b){const id=b.dataset.id;eRollsOpen.has(id)?eRollsOpen.delete(id):eRollsOpen.add(id);render()},
 eCheck(b){const x=eFind(b.dataset.id);if(!x||!gmOK())return;if(!r20On()||!x.r20k)return toast('Place the ship on Roll20 first.');const R=eRollDefs(x).find(r=>r.k===b.dataset.k);if(!R)return;
  r20Queue({k:'cmd',ty:'enemy',to:eName(x),title:eName(x),text:`${eName(x)}: ${R.label}`,data:{id:uid(),a:'roll',label:R.label,init:!!R.init,parts:R.parts,note:R.note||''},gm:true});toast(`${eName(x)}: ${R.label} sent to Roll20.`)},
 eFire(b){const x=eFind(b.dataset.id);if(!x||!gmOK())return;if(!r20On()||!x.r20k)return toast('Place the ship on Roll20 first.');const i=+b.dataset.i,w=eWeapons(x)[i],ws=eSt(x).w[i];if(!w)return;if(ws&&ws.st!=='ok')return toast('That weapon is '+(ws.st==='off'?'disabled':'destroyed')+'.');
  r20Queue({k:'cmd',ty:'enemy',to:eName(x),title:eName(x),text:`${eName(x)} fires ${w.type||'a weapon'}`,data:{id:uid(),a:'attack',i},gm:true});toast(`${eName(x)}: ${w.type||'weapon'} attack sent to Roll20.`)}});

/* the checks an enemy ship can roll: 2D + these DMs (crit penalties included) */
let eRollsOpen=new Set();
function eRollDefs(x){const st=(eCls(x)&&eCls(x).st)||{},D=eDerived(x),e=eSt(x),pilot=[[+st.pilot||0,'Pilot'],[+st.pilotChar||0,'DEX'],[D.pilotPen,'M-Drive damage']];
 return [{k:'init',label:'Initiative',init:true,parts:[...pilot,[D.thrust,'Thrust']],note:'Initiative is 2D + Pilot + Thrust, rolled each round.'},
  {k:'pilot',label:'Pilot check',parts:pilot},
  {k:'sensors',label:'Sensors check',parts:[[+st.sensOp||0,'Sensor operator'],[+st.sensDm||0,(st.sensors||'Sensors')],[D.sensPen,'Sensor damage']]},
  {k:'engineer',label:'Engineer check',parts:[[+st.engineer||0,'Engineer']]},
  {k:'tactics',label:'Tactics (naval) check',parts:[[+st.tactics||0,'Tactics']]},
  {k:'gunner',label:'Gunner check',parts:[[+st.gunner||0,'Gunner']]}]}
const MARK_HEX={green:'#2fbf4a',red:'#e0313c',blue:'#2f6fe0',yellow:'#e8c82a',purple:'#9a3fe0',pink:'#ea5fb8',brown:'#8a5a2b'};
const eDot=x=>{const s=eCls(x),c=s&&s.r20color;return c?`<span class="edot" style="background:${MARK_HEX[c]||c}" title="${esc(c)} ${x.r20k} on the token">${x.r20k<=9?x.r20k:''}</span>`:''};
function enemyBoardHTML(c){const list=c.ships.filter(x=>x.r20k);if(!list.length)return '';const E=can('enemyDamage'),F=gmOK(),d=E?'':'disabled',T=critTable();
 return `<div class="eboard"><h3>Enemy ships on the map</h3><p class="muted small">Changes here go to each ship's Roll20 sheet and token; damage on the sheet or token comes back here. Damage hits shields first, then armour, then Hull; every 10% of Hull lost rolls a Severity 1 critical hit, and a ship at Hull 0 is destroyed. Critical hit effects are applied for you. Hull damage from a Hull critical hit is posted in Roll20 as a button for the players to roll.</p><div class="egrid">${list.map(x=>{const e=eSt(x),s=eCls(x),img=sbImg(s),hp=e.hm?100*e.hull/e.hm:0,sp=e.sm?100*e.sh/e.sm:0,open=eOpen.has(x.id),out=x.state!=='active',D=eDerived(x),W=eWeapons(x);
  const fx=[D.thrust!==D.thrust0?`Thrust ${D.thrust} / ${D.thrust0}`:'',D.pilotPen?`Piloting DM ${D.pilotPen}`:'',D.sensPen?`Sensors DM ${D.sensPen}`:'',D.sensTxt,D.power<100?`Power ${D.power}%`:'',D.jumpTxt].filter(Boolean);
  return `<div class="ecard ${out?'out':''}"><div class="etop">${img?`<img src="${esc(img)}" alt="">`:`<span class="eico">${icon(shipIcon(s||{}))}</span>`}<div><b>${eDot(x)}${esc(x.name)} ${x.n||''}</b>${eName(x)!==`${x.name} ${x.n||''}`?`<small class="muted">Roll20 sheet: ${esc(eName(x))}</small>`:''}<small class="${x.state==='destroyed'?'bad':x.state==='escaped'?'warn':'good'}">${x.state==='destroyed'?'Destroyed':x.state==='escaped'?'Fled':'Fighting'}</small></div></div>
   <label class="ebar">Hull <input type="number" min="0" max="${e.hm}" value="${e.hull}" data-on="eSet" data-f="hull" data-id="${x.id}" ${d}> / ${e.hm}</label>${meter(hp,'hull',`--mc:${hullColor(hp)}`)}
   ${e.sm?`<label class="ebar">Shields <input type="number" min="0" max="${e.sm}" value="${e.sh}" data-on="eSet" data-f="sh" data-id="${x.id}" ${d}> / ${e.sm}</label>${meter(sp)}`:''}
   <div class="ebar"><label class="ebar">Armour <input type="number" min="0" max="99" value="${e.arm}" data-on="eSet" data-f="arm" data-id="${x.id}" ${d}>${e.arm!==e.arm0?` <span class="muted small">was ${e.arm0}</span>`:''}</label><span class="grow"></span><button class="btn small${F?'':' gm'}" data-act="eCheck" data-k="init" data-id="${x.id}" ${F&&!out?'':'disabled'} title="2D + Pilot + Thrust; adds the token to the Roll20 turn order, or updates it">Initiative</button></div>
   ${fx.length?`<p class="efx small">${fx.map(esc).join(' · ')}</p>`:''}
   <div class="row erow"><input type="number" min="0" id="eD-${x.id}" placeholder="Damage" ${d}><button class="btn small" data-act="eDmg" data-id="${x.id}" ${d}>Hit</button><button class="btn small alt" data-act="eTog" data-id="${x.id}">Crits${e.crits.length?` (${e.crits.length})`:''} ${open?'▴':'▾'}</button><button class="btn small alt${F?'':' gm'}" data-act="eRollsTog" data-id="${x.id}">Rolls ${eRollsOpen.has(x.id)?'▴':'▾'}</button></div>
   ${eRollsOpen.has(x.id)?`<div class="erolls">${eRollDefs(x).map(R=>{const dm=R.parts.reduce((t,p)=>t+(+p[0]||0),0);return `<button class="btn small alt" data-act="eCheck" data-k="${R.k}" data-id="${x.id}" ${F&&!out?'':'disabled'} title="2D ${R.parts.filter(p=>+p[0]).map(p=>(p[0]>0?'+':'−')+Math.abs(p[0])+' '+p[1]).join(' ')}">${esc(R.label)} <span class="muted">${dm>=0?'+':'−'}${Math.abs(dm)}</span></button>`}).join('')}</div>`:''}
   ${W.length?`<div class="eweps">${W.map((w,i)=>{const ws=e.w[i]||{adj:0,st:'ok'},dm=(+w.dm||0)+ws.adj;return `<div class="ewep ${ws.st}"><span><b>${esc(w.mount||'Weapon')}</b> ${esc(w.type||'')}${+w.num>1?' ×'+w.num:''} <span class="muted small">${esc(w.damage||'')}${dm?` · DM ${dm>0?'+':''}${dm}`:''}${ws.st==='off'?' · disabled':ws.st==='gone'?' · destroyed':''}</span></span><span class="acts"><button class="btn small alt" data-act="eWst" data-id="${x.id}" data-i="${i}" ${d} title="Working → disabled → destroyed (back to working clears its DM)">${ws.st==='ok'?'OK':ws.st==='off'?'Off':'Gone'}</button><button class="btn small${F?'':' gm'}" data-act="eFire" data-id="${x.id}" data-i="${i}" ${F&&ws.st==='ok'&&!out?'':'disabled'}>Fire</button></span></div>`}).join('')}</div>`:''}
   ${open?`<div class="ecrits">${e.crits.length?e.crits.map(cr=>{const L=critLoc(cr.loc);return `<div class="ecrit"><div><b>${esc(L.name)}</b> <span class="sev">Severity ${cr.sev}</span><p class="small">${esc(critEffect(cr.loc,cr.sev))}</p></div><div class="acts"><button class="btn small alt" data-act="eSev" data-id="${x.id}" data-loc="${esc(cr.loc)}" data-d="-1" ${d} title="One Severity lower (0 removes it)">−</button><button class="btn small alt" data-act="eSev" data-id="${x.id}" data-loc="${esc(cr.loc)}" data-d="1" ${d} title="One Severity higher: its effect is applied">+</button></div></div>`}).join(''):'<p class="muted small">No critical hits.</p>'}
    <div class="row erow"><button class="btn small" data-act="eRoll" data-id="${x.id}" ${d}>Roll a critical hit</button></div>
    <div class="row erow"><select id="eL-${x.id}" ${d}>${T.map(L=>`<option value="${esc(L.id)}">${esc(L.name)}</option>`).join('')}</select><select id="eS-${x.id}" ${d}>${[1,2,3,4,5,6].map(k=>`<option value="${k}">Severity ${k}</option>`).join('')}</select><button class="btn small alt" data-act="eAdd" data-id="${x.id}" ${d}>Set</button></div>
    <p class="muted small">Lowering a Severity undoes thrust, piloting, sensor and power effects. Armour and weapons stay as they are: fix them above.</p></div>`:''}</div>`}).join('')}</div></div>`}
if(typeof combatHTML==='function'){const _cH2=combatHTML;combatHTML=function(c){const h=_cH2(c);if(c.ground)return h;return h.replace('<p class="cstat">',enemyBoardHTML(c)+'<p class="cstat">')}}

/* ---------- the proposed Kharak line (gameplay chat, December 2026): fills the classes by name, once the GM confirms ---------- */
const W_=(mount,type,range,damage,dm,power,traits='',num=1)=>({mount,type,range,damage,traits,power,tl:12,num,dm});
const KHARAK_LINE={
 'fighter':{tons:10,notes:'The Kharak swarm. Beam laser: has to close to Medium range, hits often for little damage. Losses do not matter to the Kharak.',
  st:{tl:12,hull:30,armour:1,shields:0,thrust:8,power:20,jump:0,sensors:'Civilian',sensDm:-2,crew:1,pilot:1,pilotChar:1,gunner:1,engineer:0,sensOp:1,tactics:0,size:1,weapons:[W_('Nose','Beam Laser','Medium','1D',4,4)]},
  salvage:{min:.1,max:2,dice:2,goods:[{name:'Basic Electronics',chance:30,min:1,max:2},{name:'Polymers',chance:20,min:.5,max:1},{name:'Uncommon Raw Materials',chance:10,min:.5,max:1.5}],custom:[{name:'Nav Data',chance:15,min:1,max:1,weight:1}]}},
 'corvette':{tons:100,notes:'Patrol backbone and line escort. One real gun and a point-defence laser against missiles. Jump 2, so it turns up first.',
  st:{tl:12,hull:55,armour:4,shields:10,thrust:4,power:40,jump:2,sensors:'Military',sensDm:0,crew:4,pilot:2,pilotChar:1,gunner:2,engineer:2,sensOp:1,tactics:2,size:1,weapons:[W_('Turret 1','Pulse Laser','Long','2D',2,4),W_('Turret 2','Beam Laser','Medium','1D',4,4,'Point defence')]},
  salvage:{min:.5,max:3,dice:2,goods:[{name:'Advanced Weapons',chance:20,min:1,max:2}],custom:[]}},
 'cruiser':{tons:400,notes:'Fleet anchor. The double pulse laser strips shields, then the missiles finish the job. Takes several rounds to kill.',
  st:{tl:12,hull:120,armour:5,shields:20,thrust:3,power:60,jump:2,sensors:'Military',sensDm:0,crew:12,pilot:2,pilotChar:2,gunner:3,engineer:2,sensOp:2,tactics:3,size:2,pBasic:2,pManu:10,pJump:20,pSens:5,pWeap:12,weapons:[W_('Turret 1','Pulse Laser','Long','2D',2,4,'',2),W_('Turret 2','Missile Rack','Special','4D',0,0,'Smart; 12 missiles')]},
  salvage:{min:3,max:12,dice:3,goods:[{name:'Advanced Weapons',chance:30,min:1,max:3},{name:'Advanced Machine Parts',chance:40,min:1,max:4}],custom:[{name:'Kharak data core',chance:10,min:1,max:1,weight:2}]}},
 'light carrier':{tons:600,notes:'Weak alone. Launches up to 2 Fighters a round, 4 in all: add them under Reinforcements and use Place on Roll20. Its Strength includes the Fighters. Kill it early to stop the reinforcements.',
  st:{tl:12,hull:150,armour:3,shields:20,thrust:3,power:60,jump:2,sensors:'Military',sensDm:0,crew:20,pilot:1,pilotChar:1,gunner:2,engineer:2,sensOp:2,tactics:3,size:2,weapons:[W_('Turret 1','Beam Laser','Medium','1D',4,4,'Point defence'),W_('Turret 2','Beam Laser','Medium','1D',4,4,'Point defence')]},
  salvage:{min:3,max:10,dice:3,goods:[{name:'Advanced Machine Parts',chance:30,min:1,max:3}],custom:[{name:'Fighter parts',chance:50,min:1,max:2,weight:2},{name:'Kharak data core',chance:15,min:1,max:1,weight:2}]}},
 'battle cruiser':{tons:1000,weight:0,notes:'The boss. Particle beams reach Very Long range and irradiate crew; torpedoes hit hard even through shields. Place it by hand for big moments.',
  st:{tl:12,hull:250,armour:8,shields:40,thrust:3,power:120,jump:2,sensors:'Military',sensDm:0,crew:30,pilot:2,pilotChar:1,gunner:3,engineer:3,sensOp:3,tactics:4,size:3,weapons:[W_('Barbette 1','Particle Beam','Very Long','3D',0,5,'Radiation'),W_('Barbette 2','Particle Beam','Very Long','3D',0,5,'Radiation'),W_('Bay','Torpedo Tube','Special','6D',0,2,'Smart; 3 torpedoes'),W_('Turret','Beam Laser','Medium','1D',4,4,'Point defence')]},
  salvage:{min:10,max:30,dice:3,goods:[{name:'Advanced Weapons',chance:100,min:1,max:3},{name:'Advanced Machine Parts',chance:50,min:1,max:4}],custom:[{name:'Kharak data core',chance:40,min:1,max:1,weight:2}]}},
 'supply ship':{tons:800,notes:'Barely armed, and a mission objective. Should only appear alongside at least 2 combat ships. Its wreck is the reason to hunt it: fuel, spare parts and food.',
  st:{tl:12,hull:100,armour:2,shields:10,thrust:1,power:30,jump:2,sensors:'Civilian',sensDm:-2,crew:10,pilot:1,pilotChar:0,gunner:1,engineer:2,sensOp:1,tactics:0,size:2,weapons:[W_('Turret','Beam Laser','Medium','1D',4,4,'Point defence')]},
  salvage:{min:5,max:20,dice:3,goods:[{name:'Petrochemicals',chance:60,min:2,max:8},{name:'Rations',food:true,chance:70,min:2,max:6},{name:'Basic Machine Parts',chance:50,min:1,max:4}],custom:[]}}};
if(ACTS.shipyard)ACTS.shipyard.sbKharak=async()=>{if(!gmOK())return;const found=Object.keys(KHARAK_LINE).map(k=>[k,DB.ships.find(s=>String(s.name||'').trim().toLowerCase()===k&&sideOf(s)==='kharak')]);
 const have=found.filter(f=>f[1]),miss=found.filter(f=>!f[1]).map(f=>f[0]);if(!have.length)return toast('No Kharak classes with these names were found.');
 const ok=await dialog('Fill in the proposed Kharak stats',`<p>This replaces the stats, weapons, tonnage, notes and salvage of: <b>${have.map(f=>esc(f[1].name)).join(', ')}</b>. Strength stays as it is. The Battle cruiser's how common is set to 0, so it is only placed by hand.</p>${miss.length?`<p class="muted small">Not found: ${miss.map(esc).join(', ')}.</p>`:''}<p class="muted small">Press Update the Roll20 sheets on each class afterwards.</p>`,[{label:'Cancel',value:false,cls:'alt'},{label:'Fill them in',value:true}]);if(!ok)return;
 have.forEach(([k,s])=>{const P=KHARAK_LINE[k];s.st=JSON.parse(JSON.stringify(P.st));s.tons=P.tons;s.notes=P.notes;s.salvage=JSON.parse(JSON.stringify(P.salvage));if(P.weight!=null)s.weight=P.weight});
 commit(`Kharak ship classes filled in: ${have.map(f=>f[1].name).join(', ')}`);toast('Done. Update the Roll20 sheets for each class.')};

/* players with permission see the enemy board on the Overview during a space fight */
{const _ov=PAGES.overview.render;PAGES.overview.render=function(){_ov();const c=DB.combat;if(gm()||!can('enemyDamage')||!c||c.ground)return;const h=enemyBoardHTML(c);if(!h)return;const v=$('v-overview'),hd=v&&v.querySelector('.in');if(hd)hd.insertAdjacentHTML('afterbegin',`<div class="card ovboard">${h}</div>`)}
 ;['eDmg','eSet','eTog','eRoll','eAdd','eSev','eWst','eRollsTog'].forEach(k=>{if(ACTS.encounters&&ACTS.encounters[k])ACTS.overview[k]=ACTS.encounters[k]})}
