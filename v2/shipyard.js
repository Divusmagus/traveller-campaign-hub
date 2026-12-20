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
 <div class="sbedit">${s?sbEditor(s):'<p class="empty">Add ship classes under Encounters, Ship classes.</p>'}</div></div>`)},{gm:true,acts:{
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

/* ---------- enemy ships in the fight: Hull, Shields and critical hits, in step with their Roll20 sheets ----------
   x.e on each placed ship: {hull,hm,sh,sm,arm,crits:[{loc,sev,at}],at:{hull,shield,clear}}. Changes made here go to
   the ship's Roll20 sheet (and so its token bars); changes made on the sheet or token come back here. */
let eOpen=new Set();
const eCls=x=>shipById(x.shipId);
const eName=x=>`${(eCls(x)||x).name} ${x.r20k}`;
function eSt(x){if(!x.e){const st=(eCls(x)&&eCls(x).st)||{};x.e={hull:+st.hull||0,hm:+st.hull||0,sh:+st.shields||0,sm:+st.shields||0,arm:+st.armour||0,crits:[],at:{}}}
 if(!x.e.at)x.e.at={};if(!Array.isArray(x.e.crits))x.e.crits=[];return x.e}
function enemyFresh(x){x.e=null;eSt(x)}
const eBand=(h,m)=>h<=0?-1:Math.min(9,Math.ceil(h/(m*0.1))-1);
function eCritHit(e,loc,sev){const L=critLoc(loc),ex=e.crits.find(c=>c.loc===loc);
 if(ex&&ex.sev>=6){let d=0;for(let k=0;k<6;k++)d+=critD6();const h0=e.hull;e.hull=Math.max(0,e.hull-d);return `${L.name} hit again at Severity 6: 6D = ${d}, Hull ${h0} → ${e.hull}`}
 if(ex){const was=ex.sev;ex.sev=Math.min(6,Math.max(sev,ex.sev+1));ex.at=Date.now();return `${L.name} now Severity ${ex.sev} (was ${was})`}
 e.crits.push({loc,sev,at:Date.now()});return `${L.name} Severity ${sev}`}
function eRollCrits(e,n){const out=[];if(e.hull<=0)return out;/* a wreck needs no crits */for(let k=0;k<n;k++){const{r,L}=critRollLoc();if(L)out.push(`2D ${r}: ${eCritHit(e,L.id,1)}`)}return out}
const eSnap=e=>({hull:e.hull,sh:e.sh,c:Object.fromEntries(e.crits.map(c=>[critLoc(c.loc).name,c.sev]))});
/* send what changed since "before" to the ship's sheet */
function eSend(x,before){if(!r20On()||!x.r20k)return;const e=eSt(x),now=eSnap(e),to=eName(x),q=(data,text)=>r20Queue({k:'cmd',ty:'ship',to,title:to,text,data:{id:uid(),...data},gm:true});
 if(before.hull!==now.hull)q({a:'hull',now:now.hull},`${to}: Hull ${now.hull}`);
 if(before.sh!==now.sh)q({a:'shield',now:now.sh},`${to}: Shields ${now.sh}`);
 new Set([...Object.keys(before.c||{}),...Object.keys(now.c)]).forEach(n=>{const a=(before.c||{})[n]||0,b=now.c[n]||0;if(a!==b)q({a:'crit',loc:n,sev:b},`${to}: ${n} ${b?'Severity '+b:'repaired'}`)})}
function eMark(x){if(r20On()&&x.r20k)r20Queue({k:'cmd',ty:'ship',to:'',title:'Encounter',text:`${eName(x)}: ${x.state==='escaped'?'fled':x.state}`,data:{a:'mark',cls:x.shipId,k:x.r20k,state:x.state},gm:true})}
/* Hull at 0 puts the ship out of the fight */
function eDownCheck(x){const e=eSt(x);if(e.hull<=0&&x.state==='active'){x.state='destroyed';eMark(x);return true}return false}
const eFind=id=>DB.combat&&DB.combat.ships.find(x=>x.id===id);
function eChanged(x,before,msg){eSend(x,before);const down=eDownCheck(x);persist();render();if(msg||down)toast((msg||'')+(down?(msg?' ':'')+eName(x)+' is destroyed.':''))}

/* a change that arrived from the ship's Roll20 sheet or token */
function enemyBySheet(who){const c=DB.combat;if(!c||c.ground||!who)return null;return c.ships.find(y=>y.r20k&&r20Name(eName(y))===r20Name(who))||null}
function enemyFromSheet(x,d,done){const e=eSt(x),A=e.at,t=+d.at||Date.now(),nm=eName(x);r20Mute++;try{
 if(d.t==='hull'){if(t<(A.hull||0))return done('skip','Older than a Hull change already applied');A.hull=t;if(+d.max>0)e.hm=Math.round(+d.max);e.hull=Math.max(0,Math.min(e.hm||1e9,Math.round(+d.now||0)));
  const before=eSnap(e),hits=eRollCrits(e,Math.min(10,Math.max(0,+d.crits||0)));eSend(x,before);const down=eDownCheck(x);persist();if(current==='encounters')render();
  if(hits.length)toast(`${nm}: ${hits.length} critical hit${hits.length>1?'s':''} rolled`);return done('ok',`${nm}: Hull ${e.hull}`+(hits.length?`, crits: ${hits.join('; ')}`:'')+(down?', destroyed':''))}
 if(d.t==='shield'){if(t<(A.shield||0))return done('skip','Older than a shield change already applied');A.shield=t;if(d.max!=null&&+d.max>=0)e.sm=Math.round(+d.max);e.sh=Math.max(0,Math.round(+d.now||0));persist();if(current==='encounters')render();return done('ok',`${nm}: Shields ${e.sh}`)}
 if(d.t==='critclear'){if(t<(A.clear||0))return done('skip','Older than a reset already applied');A.clear=t;e.crits=e.crits.filter(c=>(c.at||0)>t);persist();if(current==='encounters')render();return done('ok',`${nm}: critical hits cleared`)}
 const L=critTable().find(c=>normSk(c.name)===normSk(d.loc)||normSk(c.id)===normSk(d.loc));if(!L)return done('warn','Unknown location '+d.loc);
 if(d.t==='crit6')return done('ok',`${nm}: ${L.name} hit again at Severity 6 (6D rolled in Roll20)`);
 if(t<(A.clear||0))return done('skip','Rolled before a later reset');const sev=Math.max(0,Math.min(6,+d.sev||0)),c=e.crits.find(y=>y.loc===L.id);
 if(!sev)e.crits=e.crits.filter(y=>y!==c);else if(c){c.sev=sev;c.at=t}else e.crits.push({loc:L.id,sev,at:t});persist();if(current==='encounters')render();return done('ok',`${nm}: ${L.name} Severity ${sev}`)}finally{r20Mute--}}

if(ACTS.encounters)Object.assign(ACTS.encounters,{
 eDmg(b){const x=eFind(b.dataset.id);if(!x||!gmOK())return;const inp=document.getElementById('eD-'+x.id),dmg=Math.max(0,Math.round(+(inp&&inp.value)||0));if(!dmg)return toast('Type the damage first.');
  const e=eSt(x),before=eSnap(e),toSh=Math.min(e.sh,dmg),rest=Math.max(0,dmg-toSh-e.arm),h0=e.hull;e.sh-=toSh;e.hull=Math.max(0,e.hull-rest);
  const hits=e.hm?eRollCrits(e,Math.max(0,eBand(h0,e.hm)-eBand(e.hull,e.hm))):[];
  eChanged(x,before,`${eName(x)}: ${dmg} damage${toSh?`, ${toSh} on shields`:''}${rest?`, ${rest} to Hull after armour`:', stopped'}${hits.length?`. ${hits.length} critical hit${hits.length>1?'s':''}: ${hits.join('; ')}`:''}.`);if(hits.length)eOpen.add(x.id)},
 eSet(el){const x=eFind(el.dataset.id);if(!x||!gmOK())return;const e=eSt(x),before=eSnap(e),v=Math.max(0,Math.round(+el.value||0));
  if(el.dataset.f==='hull'){const h0=e.hull;e.hull=Math.min(e.hm||v,v);const hits=e.hm&&e.hull<h0?eRollCrits(e,Math.max(0,eBand(h0,e.hm)-eBand(e.hull,e.hm))):[];eChanged(x,before,hits.length?`${eName(x)}: ${hits.length} critical hit${hits.length>1?'s':''}: ${hits.join('; ')}`:'');if(hits.length)eOpen.add(x.id)}
  else{e.sh=Math.min(e.sm||v,v);eChanged(x,before)}},
 eTog(b){const id=b.dataset.id;eOpen.has(id)?eOpen.delete(id):eOpen.add(id);render()},
 eRoll(b){const x=eFind(b.dataset.id);if(!x||!gmOK())return;const e=eSt(x),before=eSnap(e),h=eRollCrits(e,1);eChanged(x,before,`${eName(x)}: ${h.join('')}`)},
 eAdd(b){const x=eFind(b.dataset.id);if(!x||!gmOK())return;const loc=(document.getElementById('eL-'+x.id)||{}).value,sev=Math.max(1,Math.min(6,+(document.getElementById('eS-'+x.id)||{}).value||1));if(!loc)return;
  const e=eSt(x),before=eSnap(e),c=e.crits.find(y=>y.loc===loc);if(c){c.sev=sev;c.at=Date.now()}else e.crits.push({loc,sev,at:Date.now()});eChanged(x,before)},
 eSev(b){const x=eFind(b.dataset.id);if(!x||!gmOK())return;const e=eSt(x),before=eSnap(e),c=e.crits.find(y=>y.loc===b.dataset.loc);if(!c)return;c.sev=Math.max(0,Math.min(6,c.sev+(+b.dataset.d)));c.at=Date.now();if(!c.sev)e.crits=e.crits.filter(y=>y!==c);eChanged(x,before)}});

function enemyBoardHTML(c){const list=c.ships.filter(x=>x.r20k);if(!list.length)return '';const E=gmOK(),d=E?'':'disabled',T=critTable();
 return `<div class="eboard"><h3>Enemy ships on the map</h3><p class="muted small">Changes here go to each ship's Roll20 sheet and token; damage on the sheet or token comes back here. Damage hits shields first, then armour, then Hull. Every 10% of Hull lost rolls a Severity 1 critical hit. A ship at Hull 0 is destroyed.</p><div class="egrid">${list.map(x=>{const e=eSt(x),s=eCls(x),img=sbImg(s),hp=e.hm?100*e.hull/e.hm:0,sp=e.sm?100*e.sh/e.sm:0,open=eOpen.has(x.id),out=x.state!=='active';
  return `<div class="ecard ${out?'out':''}"><div class="etop">${img?`<img src="${esc(img)}" alt="">`:`<span class="eico">${icon(shipIcon(s||{}))}</span>`}<div><b>${esc(x.name)} ${x.n||''}</b>${eName(x)!==`${x.name} ${x.n||''}`?`<small class="muted">Roll20 sheet: ${esc(eName(x))}</small>`:''}<small class="${x.state==='destroyed'?'bad':x.state==='escaped'?'warn':'good'}">${x.state==='destroyed'?'Destroyed':x.state==='escaped'?'Fled':'Fighting'}</small>${e.arm?`<small class="muted">Armour ${e.arm}</small>`:''}</div></div>
   <label class="ebar">Hull <input type="number" min="0" max="${e.hm}" value="${e.hull}" data-on="eSet" data-f="hull" data-id="${x.id}" ${d}> / ${e.hm}</label>${meter(hp,'hull',`--mc:${hullColor(hp)}`)}
   ${e.sm?`<label class="ebar">Shields <input type="number" min="0" max="${e.sm}" value="${e.sh}" data-on="eSet" data-f="sh" data-id="${x.id}" ${d}> / ${e.sm}</label>${meter(sp)}`:''}
   <div class="row erow"><input type="number" min="0" id="eD-${x.id}" placeholder="Damage" ${d}><button class="btn small" data-act="eDmg" data-id="${x.id}" ${d}>Hit</button><button class="btn small alt" data-act="eTog" data-id="${x.id}">Crits${e.crits.length?` (${e.crits.length})`:''} ${open?'▴':'▾'}</button></div>
   ${open?`<div class="ecrits">${e.crits.length?e.crits.map(cr=>{const L=critLoc(cr.loc);return `<div class="ecrit"><div><b>${esc(L.name)}</b> <span class="sev">Severity ${cr.sev}</span><p class="small">${esc(critEffect(cr.loc,cr.sev))}</p></div><div class="acts"><button class="btn small alt" data-act="eSev" data-id="${x.id}" data-loc="${esc(cr.loc)}" data-d="-1" ${d} title="One Severity lower (0 removes it)">−</button><button class="btn small alt" data-act="eSev" data-id="${x.id}" data-loc="${esc(cr.loc)}" data-d="1" ${d} title="One Severity higher">+</button></div></div>`}).join(''):'<p class="muted small">No critical hits.</p>'}
    <div class="row erow"><button class="btn small" data-act="eRoll" data-id="${x.id}" ${d}>Roll a critical hit</button></div>
    <div class="row erow"><select id="eL-${x.id}" ${d}>${T.map(L=>`<option value="${esc(L.id)}">${esc(L.name)}</option>`).join('')}</select><select id="eS-${x.id}" ${d}>${[1,2,3,4,5,6].map(k=>`<option value="${k}">Severity ${k}</option>`).join('')}</select><button class="btn small alt" data-act="eAdd" data-id="${x.id}" ${d}>Set</button></div></div>`:''}</div>`}).join('')}</div></div>`}
if(typeof combatHTML==='function'){const _cH2=combatHTML;combatHTML=function(c){const h=_cH2(c);if(c.ground)return h;return h.replace('<p class="cstat">',enemyBoardHTML(c)+'<p class="cstat">')}}
