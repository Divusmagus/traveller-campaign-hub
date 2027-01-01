/* Full character sheet (phase 2, parts 1–2).
   The hub copy is the master: c.sh on the character's row, made from the finished builder character.
   Players edit their own sheet; the GM edits every sheet. Every change goes in c.shLog and can be undone.
   Base characteristics and skills are copied to the player's crew stats (p.st), which every hub roll uses;
   characteristic damage stays in the crew stats (Quick stats on the Crew page). */
/* psionic powers: [name, PSI cost (null = you choose: the note says what it buys), difficulty target, reach, short description].
   Core Rulebook powers in our own words (page refs in the Psionics chapter); homebrew powers from the campaign rules. */
const SH_POWERS={
 Telepathy:[['Life Detection',1,4,'Distant','Sense living minds nearby and recognise ones you know. Shielded minds are hidden.'],['Send Thoughts',2,10,'Distant','Put a thought into another mind; the receiver need not be a telepath.'],['Read Surface Thoughts',2,8,'Long','Read what an unshielded target is thinking right now. Effect sets the clarity.'],['Suggestion',3,12,'Short','Plant an idea or command the target takes as their own. Effect 6+ overrides even harmful ones.'],['Probe',4,12,'Close','Dig into an unshielded mind for deep memories and spot lies. Effect sets the clarity.'],['Assault',8,14,'Short','Knock out an unshielded mind (Effect × 3 damage). Against Warding it is an opposed check.'],['Distract',1,8,'Short','Mental noise: the target has a Bane on its next check. Opposed by Warding against a shielded mind.'],['Mind Link',2,8,'Close','Link yourself and up to Telepathy + 1 willing allies for 10 minutes: silent speech to Long range, Leadership Boons pass through.']],
 Clairvoyance:[['Sense',1,6,'Very Distant','A rough impression of what is at a place you name.'],['Tactical Awareness',2,8,'Long','Ignore darkness, smoke and fog and spot hidden foes for Effect rounds.'],['Clairvoyance',1,8,'Very Distant','See a distant place in detail.'],['Clairaudience',1,8,'Very Distant','Hear a distant place.'],['Clairsentience',1,10,'Very Distant','See and hear a distant place.']],
 Telekinesis:[['Telekinesis',null,8,'Short','Move an object as if handling it. Cost: 1 PSI per 100 kg.'],['Flight',5,10,'Personal','Lift and fly yourself.'],['Telekinetic Punch',1,8,'Short','A blow struck at a distance.'],['Repulse',2,8,'Short','Push a person or object 1 square per point of Effect (min 1); Effect 4+ knocks Prone; slammed into something, 1D damage.'],['Deflect',1,8,'Personal','Reaction against a slug, thrown or melee attack: DM equal to −(Effect + 1), max DM−4. A thrown grenade scatters instead. No effect on energy weapons.']],
 Awareness:[['Suspended Animation',3,8,'Personal','Sleep for 7 days without food or water, like cold sleep without its risks.'],['Enhanced Strength',null,8,'Personal','Turn PSI into temporary STR for Effect × 10 minutes. Cost: the STR gained.'],['Enhanced Endurance',null,8,'Personal','Turn PSI into temporary END for Effect × 10 minutes. Cost: the END gained.'],['Fortitude',null,10,'Personal','Armour for Effect rounds, stacking with worn armour. Cost: the Armour gained.'],['Inspiration',1,8,'Personal','A Boon on one check within the next minute.'],['Regeneration',null,10,'Personal','Heal your own lost characteristic points or regrow limbs. Cost: the points healed.']],
 Teleportation:[['Teleportation',2,8,'Distant','Move yourself instantly to a place you can picture. With clothes and up to 10 kg: Difficult (10+), +2 PSI. Up to 500 kg: Very Difficult (12+), +4 PSI.']],
 Empathy:[['Sense Emotion',1,6,'Short','Read a target\u2019s emotional state; Effect 4+ also reveals its cause.'],['Soothe',2,8,'Close','Calm a willing target: end panic or fear, and they gain DM+1 on their next check.'],['Empathic Link',3,8,'Short','Link with a willing ally for 1 hour: each knows the other\u2019s state, and task chains between you gain DM+1.'],['Project Emotion',1,6,'Long','Send an emotion to a target; Effect sets its strength. Other psions notice.']],
 Warding:[['Mind Shield',0,0,'Personal','Always on once learned (lower it at will). Your mind cannot be read or probed; Assault becomes an opposed check.'],['Mental Ward',1,6,'Personal','For 1 hour, powers used on you suffer DM−2 and you sense each attempt.'],['Shield Other',2,8,'Close','Give Mental Ward to an ally for 1 hour.'],['Detect Psionics',1,8,'Medium','Sense any psionic power used nearby in the last hour.'],['Dampen',4,10,'Short','Opposed by the target\u2019s PSI check: on a success they cannot use psionics for 1D rounds.']],
 Biokinesis:[['Mend',2,8,'Touch','Restore lost characteristic points equal to the Effect, even after first aid\u2019s window has passed.'],['Accelerate Healing',3,8,'Touch','The target heals 1D + Effect damage. Once per target per day.'],['Purge',3,10,'Touch','End the effects of one poison, drug or disease.']],
 Pyrokinesis:[['Ignite or Snuff',2,8,'Medium','Ignite: set something flammable alight (1D damage per round to anyone caught). Snuff: put out every fire in a room-sized area.'],['Searing Grip',2,8,'Short','Superheat a held object: the target makes an END check at DM −Effect; on a failure they drop it and take 1D.'],['Flash Burst',3,10,'Short','A 3 × 3 square burst of flame: 2D + Effect damage to everyone in it; flammables ignite.']],
 Technokinesis:[['Sense Machine',1,6,'Short','Sense active electronics and power sources, even through walls.'],['Interface',2,8,'Touch','For 10 minutes, DM+2 to Electronics on one device, or open a simple electronic lock.'],['Disrupt',3,10,'Medium','One personal-scale device shuts down for 1D rounds. Not ship systems.']],
 Precognition:[['Danger Sense',1,8,'Personal','For 1 hour you cannot be surprised, and gain DM+2 to initiative.'],['Glimpse',3,10,'Personal','Hold one Glimpse until used or the day ends: after any roll by or against you, have it rerolled and choose either result.'],['Foresight',4,12,'Personal','Ask the GM one yes-or-no question about the next 24 hours.']]};
const SHV={tab:null,edit:false};
const SH_MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const SH_ASSOC=['Contact','Ally','Rival','Enemy'];
const shClone=o=>JSON.parse(JSON.stringify(o));
const shDone=c=>!!c&&cbRun(c).S.step==='done';
const shPlayer=c=>c?DB.players.find(p=>p.id===c.player):null;
const shHas=pid=>{const c=cbGet(pid);return !!(c&&c.sh)};

/* ---------- making the sheet from the builder ---------- */
function shFrom(c){const S=cbRun(c).S,W=c.who||{};
 const car=Object.entries(S.careers).map(([id,r])=>({id,r,title:CB.rankTitle(S,id)})).concat((S.stints||[]).map(r=>({id:r.id,r,title:(r.officer?'Officer rank ':'Rank ')+(r.officer?r.oRank:r.rank)})))
  .map(({id,r,title})=>{const C=CB.CAR[id]||{name:id,assignments:[]};return {name:C.name,asg:(C.assignments.find(a=>a.id===r.asg)||{}).name||'',terms:r.terms,rank:title}});
 const chars={};for(const k of CB.CHS)chars[k]=+S.chars[k]||0;
 return {v:1,made:new Date().toISOString(),name:S.name||'',species:S.species||'',birth:S.birth?{d:S.birth.d,m:S.birth.m,y:cbBirthYear(S)}:null,
  careers:car,goal:S.goal||'',sig:(S.items.find(x=>x.sig)||{}).name||'',
  chars,psi:{awake:!!S.psi.awake,psi:+S.psi.psi||0,type:S.psi.type||''},
  skills:{...S.skills},perks:S.perks.slice(),perkPts:+S.perkPts||0,talents:{...S.talents},
  assoc:S.assoc.map(a=>({type:a.type,who:W[cbAsKey(a)]||'',note:a.note||'',term:a.term})),
  conns:S.conns.map(x=>({with:cbName(cbGet(x.with))||x.withName||x.with,skill:x.skill})),
  pension:+S.pension||0,debt:+S.debt||0,income:[],debts:+S.debt>0?[{id:uid(),name:'Debt from before the Call',owed:+S.debt,weekly:0}]:[],incLast:DB.calendar.day,chits:+S.chits||0,holdings:(S.holdings||[]).map(h=>({name:h.name,weekly:+h.weekly||0})),wayfarer:!!S.wayfarer,
  gear:S.equip.map(e=>({id:uid(),name:e.name,qty:+e.qty||1,kg:0,cost:+e.cost||0,type:'item',note:''})).concat(S.items.map(x=>({id:uid(),name:x.name,qty:1,kg:0,cost:0,type:'item',note:x.note||'',sig:!!x.sig}))),
  cash0:+S.cash||0,pic:((shPlayer(c)||{}).pic)||'',pics:[]}}

/* copy the sheet's characteristics and skills to the crew stats every hub roll reads, keeping damage */
function shToSt(c){const p=shPlayer(c),h=c&&c.sh;if(!p||!h)return;const old=p.st&&p.st.c?p.st:null,cc={};
 for(const k of CHS){const b=k==='PSI'?(h.psi.awake?+h.psi.psi||0:0):+h.chars[k]||0;if(k==='PSI'&&!h.psi.awake)continue;const o=old&&old.c[k];cc[k]={b,i:o?Math.max(0,+o.i||0):0,a:o?+o.a||0:0}}
 const sk=Object.entries(h.skills).map(([k,l])=>{const m=/^(.+?)\s*\((.+)\)$/.exec(k);return {s:m?m[1]:k,sp:m?m[2]:'',l:+l||0}});
 const last=h.careers[h.careers.length-1]||{};
 p.st={c:cc,sk,sp:h.species,car:last.name||'',rank:last.rank||'',at:new Date().toISOString(),src:'hub'};
 if(h.name&&p.name!==h.name)p.name=h.name;if(h.pic&&okPic(h.pic)&&p.pic!==h.pic)p.pic=h.pic}

/* the owner (or the GM) makes the sheet once the builder is finished */
function shEnsure(){let made=0;for(const c of cbList()){if(c.sh||!cbCan(c)||!shDone(c))continue;
  c.sh=shFrom(c);c.shLog=[{id:uid(),at:Date.now(),by:cbMyId(),label:'Sheet made from the builder',path:null}];
  const p=shPlayer(c);if(p&&!(+p.credits)&&c.sh.cash0)p.credits=c.sh.cash0;shToSt(c);made++}
 if(made){cbSave();render()}}

/* ---------- changes and the change log ---------- */
function shGet(o,path){let x=o;for(const k of path){if(x==null)return undefined;x=x[k]}return x}
function shPut(o,path,v){let x=o;for(const k of path.slice(0,-1)){if(x[k]==null)x[k]={};x=x[k]}const last=path[path.length-1];if(v===undefined){if(Array.isArray(x))x.splice(last,1);else delete x[last]}else x[last]=v}
function shSet(c,path,v,label,undoOf){if(!c||!c.sh||!cbCan(c))return;const old=shGet(c.sh,path);if(JSON.stringify(old)===JSON.stringify(v))return;
 if(!path.length){if(!v)return;c.sh=shClone(v)}else shPut(c.sh,path,v===undefined?undefined:shClone(v));c.shLog=c.shLog||[];
 c.shLog.push({id:uid(),at:Date.now(),by:cbMyId(),label,path,old:old===undefined?null:shClone(old),had:old!==undefined,nw:v===undefined?null:shClone(v),has:v!==undefined,undoOf:undoOf||null});
 if(c.shLog.length>300)c.shLog=c.shLog.slice(-300);shToSt(c);cbSave();render();shQueuePush(c)}
/* ---------- two-way link with the Roll20 sheet ----------
   Hub to Roll20: every change made on the hub sheet sends the whole sheet (the mod's fill) a moment later.
   Roll20 to hub: the Roll20 sheet posts its state after a player edits it; shApplySnap writes it here. */
const SH_PUSH={};
function shQueuePush(c){if(typeof r20Mute!=='undefined'&&r20Mute)return;if(typeof r20On!=='function'||!r20On()||!c||!c.sh)return;const p=shPlayer(c),i=DB.players.indexOf(p);if(i<0)return;
 clearTimeout(SH_PUSH[c.id]);SH_PUSH[c.id]=setTimeout(()=>shPushNow(c.id),2500)}
function shPushNow(id){const c=cbGet(id);if(!c||!c.sh)return;const p=shPlayer(c),i=DB.players.indexOf(p);if(i<0||!r20On())return;
 r20Cmd(i,shR20Payload(c));c.r20sent=(c.sh.gear||[]).map(g=>g.id).filter(Boolean);cbSave()}
const shNormK=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function shHubSkill(k){const all=Object.keys((typeof CB_T!=='undefined'&&CB_T.skills)||{});return all.find(x=>shNormK(x)===shNormK(k))||k}
function shApplySnap(c,d){if(!c||!c.sh||!d)return 'No hub sheet';const h=c.sh,done=[];const set=(path,v,label)=>{const o=shGet(h,path);if(JSON.stringify(o)!==JSON.stringify(v)){shSet(c,path,v,'From Roll20: '+label);done.push(label)}};
 r20Mute++;try{
  CB.CHS.forEach(k=>{const v=Math.round(+(d.chars||{})[k]||0);if(v>0)set(['chars',k],v,k+' '+v)});
  if(d.psi&&h.psi&&h.psi.awake){if(+d.psi.base>0)set(['psi','psi'],+d.psi.base,'PSI '+d.psi.base);if(d.psi.cur!=null)set(['psi','cur'],Math.max(0,+d.psi.cur||0),'PSI points '+d.psi.cur)}
  if(d.skills){const sk={};Object.keys(d.skills).forEach(k=>{const x=d.skills[k]||{},n=shHubSkill(k),sp=Object.keys(x.specs||{});if(sp.length)sp.forEach(s=>sk[n+' ('+s+')']=Math.round(+x.specs[s]||0));else sk[n]=Math.round(+x.lvl||0)});set(['skills'],sk,'skills')}
  if(d.talents||d.ctal){const t={...(d.talents||{})};(d.ctal||[]).forEach(x=>{if(x.n&&!/:/.test(x.n))t[x.n]=Math.round(+x.l||0)});if(Object.keys(t).length||Object.keys(h.talents||{}).length)set(['talents'],t,'talents')}
  if(Array.isArray(d.perks))set(['perks'],d.perks.filter(Boolean),'perks');if(d.perkPts!=null)set(['perkPts'],Math.round(+d.perkPts||0),'perk points '+d.perkPts);
  if(d.w||d.a||d.it){const old=(h.gear||[]).map(shG),sent=new Set(c.r20sent||[]),used=new Set(),out=[];
   const strip=(g,n)=>{n=String(n||'');return g.traits&&n.startsWith(g.traits+'; ')?n.slice(g.traits.length+2):n===g.traits?'':n};
   [['weapon',d.w||[]],['armour',d.a||[]],['item',d.it||[]]].forEach(([type,L])=>L.forEach(r=>{if(!r.n)return;let g=(r.h&&old.find(x=>x.id===r.h&&!used.has(x.id)))||old.find(x=>!used.has(x.id)&&x.type===type&&shNormK(x.name)===shNormK(r.n));
    g=g?{...g}:shG({type,name:r.n});used.add(g.id);g.name=r.n;g.on=!!r.on;g.note=strip(g,r.no);
    if(type==='weapon'){g.dmg=r.d||'';g.range=r.r||'';g.mag=r.m||''}else if(type==='armour'){g.prot=+r.p||0;g.kg=+r.kg||0}else{g.qty=Math.max(1,+r.q||1);g.kg=+r.kg||0}out.push(g)}));
   old.forEach(g=>{if(!used.has(g.id)&&!sent.has(g.id))out.push(g)});
   if(JSON.stringify(out)!==JSON.stringify(old))set(['gear'],out,'gear');c.r20sent=out.filter(g=>used.has(g.id)).map(g=>g.id);cbSave()}
 }finally{r20Mute--}return done.length?'Updated '+done.join(', '):'Already up to date'}
const shWho=id=>id==='gm'?'GM':cbPlayerName(id);
const shUndone=(c,e)=>(c.shLog||[]).some(x=>x.undoOf===e.id);
const shCanUndo=(c,e)=>!!e.path&&!e.undoOf&&!shUndone(c,e)&&(gm()||(cbCan(c)&&e.by===cbMyId()));

/* ---------- display helpers ---------- */
function shAge(h){if(!h.birth||!h.birth.y)return null;const t=dateOf(DB.calendar.day),y=+t.slice(0,4),m=+t.slice(5,7),d=+t.slice(8,10);if(!y)return null;return y-h.birth.y-((m<h.birth.m||(m===h.birth.m&&d<h.birth.d))?1:0)}
const shSkillRows=h=>Object.entries(h.skills).filter(([k])=>!(CB_T.skills[k]&&Object.keys(h.skills).some(x=>x.startsWith(k+' (')))).sort((a,b)=>a[0].localeCompare(b[0]));
const shSkillOpts=()=>Object.entries(CB_T.skills).flatMap(([k,v])=>Array.isArray(v)&&v.length?v.map(s=>`${k} (${s})`):[k]).concat((CB_T.languages||[]).map(l=>`Language (${l})`));
const shPerk=n=>(CB_T.perks||[]).find(p=>p.name===n);
const shDM=v=>CB.sgn(CB.dm(v));
const shIn=(path,val,o={})=>`<input class="shin ${o.cls||''}" data-on="shField" data-p="${esc(JSON.stringify(path))}" data-t="${o.t||'text'}" ${o.t==='num'?`type="number" step="1" ${o.min!=null?`min="${o.min}"`:''} ${o.max!=null?`max="${o.max}"`:''}`:`maxlength="${o.max||120}"`} value="${esc(val??'')}" ${o.ph?`placeholder="${esc(o.ph)}"`:''} aria-label="${esc(o.label||'')}">`;
const shSec=(title,inner,extra='')=>`<section class="shsec"><h4>${title}${extra}</h4>${inner}</section>`;

/* ---------- the page ---------- */
function shTabs(){const t=DB.players.map(p=>{const c=cbGet(p.id);return {id:p.id,label:(c&&c.sh?c.sh.name:p.name)+' \u00b7 '+(p.player||p.name),mine:p.id===cbMyId(),has:!!(c&&c.sh)}});
 if(gm()&&!DB.set.hideTest)for(const c of cbList())if(c.test&&(c.sh||shDone(c)))t.push({id:c.id,label:'Test: '+(c.sh?c.sh.name:cbName(c)),test:true,has:!!c.sh});return t}

function renderSheets(){setTimeout(shEnsure,0);const tabs=shTabs();if(!SHV.tab||!tabs.some(t=>t.id===SHV.tab))SHV.tab=(tabs.find(t=>t.mine)||tabs.find(t=>t.has)||tabs[0]||{}).id;
 const c=cbGet(SHV.tab),can=cbCan(c),tabH=`<div class="cbtabs">${tabs.map(t=>`<button class="chip" aria-pressed="${t.id===SHV.tab}" data-act="shTab" data-v="${esc(t.id)}">${esc(t.label)}${t.mine?' (you)':''}${t.has?'':' \u00b7 not built'}</button>`).join('')}</div>`;
 let body;
 if(!c||!c.sh)body=`<p class="empty">${c&&!shDone(c)?'This character is still in the Builder. The sheet appears once they answer the Call.':'No character yet. Build one on the Builder tab.'}</p>`;
 else body=shHTML(c,can);
 view('sheets',head('Character sheets','Each character\u2019s full sheet. The hub copy is the master copy: rolls on the hub use these characteristics and skills. Players edit their own sheet; the GM can edit and undo anything.')+tabH+body)}

function shHTML(c,can){const h=c.sh,p=shPlayer(c),E=can&&SHV.edit,age=shAge(h),dmg=k=>{const s=p&&pSt(p);return s&&s.c[k]?Math.max(0,+s.c[k].i||0):0};
 const tools=(p&&typeof dmgPrefHTML==='function'?`<div class="shopts">${dmgPrefHTML(p)}</div>`:'')+(can?`<div class="acts shtools"><button class="btn small ${E?'':'alt'}" data-act="shEdit">${E?'Done editing':'Edit sheet'}</button>${gm()?`<button class="btn small alt" data-act="shRebuild">Rebuild from the Builder</button>`:''}</div>`:'');
 const pu=okPic(h.pic)?h.pic:p&&okPic(p.pic)?p.pic:'',pic=`<div class="shpicbox">${pu?`<img class="shpic" src="${esc(pu)}" alt="Portrait of ${esc(h.name)}" data-act="shPic" data-u="${esc(pu)}" data-c="${esc(h.name)}">`:can?'<div class="shpic shnopic">No portrait</div>':''}${can?`<button class="btn small alt" data-act="shPortrait">${pu?'Change portrait':'Upload portrait'}</button>`:''}</div>`;
 const born=h.birth?`born ${h.birth.d} ${SH_MON[h.birth.m-1]} ${h.birth.y}`:'';
 const spArt=((DB.lorePages||[]).find(x=>x.cat==='races'&&h.species&&String(x.title||'').toLowerCase().startsWith(h.species.toLowerCase()))||{}).img;
 const last=h.careers[h.careers.length-1];
 const banner=!E?`<div class="shbanner" ${spArt&&okPic(spArt)?`style="--art:url('${esc(spArt).replace(/'/g,'%27')}')"`:''}>
  <div class="shbpic">${pu?`<img src="${esc(pu)}" alt="Portrait of ${esc(h.name)}" data-act="shPic" data-u="${esc(pu)}" data-c="${esc(h.name)}">`:`<span>${esc((h.name||'?').charAt(0))}</span>`}</div>
  <div class="shbtxt"><small>${esc(h.species||'')}${last?' · '+esc(last.name)+(last.rank?' · '+esc(last.rank):''):''}</small><h3>${esc(h.name)}</h3>
   <p>${age!=null?'Age '+age:''}${born?' · '+born:''} · played by ${esc(cbPlayerName(c.player))}</p>
   ${h.sig?`<span class="shbchip">${icon('star')} ${esc(h.sig)}</span>`:''}</div></div>
  ${h.goal?`<blockquote class="shgoal"><small>Why they answered the Call</small>${esc(h.goal)}</blockquote>`:''}${can?`<div class="acts shpicacts"><button class="btn small alt" data-act="shPortrait">${pu?'Change portrait':'Upload portrait'}</button>${r20On()?`<button class="btn small alt" data-act="shSendR20" title="Fill this character's Roll20 sheet (sheet v13 and HubBridge 1.8 or later)">Send to Roll20</button>`:''}</div>`:''}`:'';
 const header=E?`<div class="shhead">${pic}<div class="grow">
  ${E?`<div class="row"><label class="f grow">Name${shIn(['name'],h.name,{label:'Name',max:60})}</label><label class="f">Species${shIn(['species'],h.species,{label:'Species',max:30})}</label></div>`
   :`<h3>${esc(h.name)}</h3>`}
  <p class="muted">${E?'':esc(h.species)+' \u00b7 '}${age!=null?'age '+age:''}${born?' \u00b7 '+born:''} \u00b7 played by ${esc(cbPlayerName(c.player))}</p>
  ${E?`<div class="row"><label class="f grow">Goal: why they answered the Call${shIn(['goal'],h.goal,{label:'Goal',max:300})}</label></div><div class="row"><label class="f grow">Signature item${shIn(['sig'],h.sig,{label:'Signature item',max:80})}</label></div>`
   :''}
 </div></div>`:banner;
 const chars=`<div class="cbchars big shchars">${CB.CHS.map(k=>{const b=+h.chars[k]||0,d=dmg(k),cur=Math.max(0,b-d);
  return E?`<div class="${d?'dmg':''}">${shIn(['chars',k],b,{t:'num',min:0,max:20,label:k,cls:'shnum'})}<span>${k} ${shDM(cur)}${d?` \u00b7 \u2212${d}`:''}</span></div>`
   :`<button class="shchar ${d?'dmg':''} ${PHYS3.includes(k)?'phys':''}" ${can?`data-act="shRoll" data-ch="${k}" title="Roll ${CH_NAME[k]}"`:'disabled'}><small>${k}</small><b>${cur}</b><em>DM ${shDM(cur)}</em>${PHYS3.includes(k)?`<i class="shcbar"><i style="width:${b?Math.round(100*cur/b):0}%"></i></i><span>${d?`\u2212${d} of ${b}`:'unhurt'}</span>`:`<span>${CH_NAME[k]}</span>`}</button>`}).join('')}
  ${h.psi.awake?(E?`<div>${shIn(['psi','psi'],h.psi.psi,{t:'num',min:0,max:20,label:'PSI',cls:'shnum'})}<span>PSI ${shDM(h.psi.psi)}</span></div>`:`<button class="shchar psi" ${can?'data-act="shRoll" data-ch="PSI" title="Roll PSI"':'disabled'}><small>PSI</small><b>${shPsiCur(h)}</b><em>DM ${CB.sgn(CB.dm(shPsiCur(h)))}</em><i class="shcbar"><i style="width:${h.psi.psi?Math.round(100*shPsiCur(h)/h.psi.psi):0}%"></i></i><span>${shPsiCur(h)} of ${h.psi.psi} points</span></button>`):''}</div>
  ${CB.CHS.some(k=>dmg(k))?`<p class="muted small">Damage is tracked on the Crew page (Quick stats), where it is healed.</p>`:''}`;
 const sk=shSkillRows(h);
 const skills=`<table class="cbtable shskills">${sk.map(([k,v])=>`<tr><td>${!E&&can?`<button class="shsk" data-act="shRoll" data-sk="${esc(k)}" title="Roll ${esc(k)}">${icon('roll')} ${esc(k)}</button>`:esc(k)}</td><td class="n">${E?shIn(['skills',k],v,{t:'num',min:0,max:6,label:k,cls:'shnum'})+` <button class="btn small alt" data-act="shDelSkill" data-k="${esc(k)}" aria-label="Remove ${esc(k)}">\u00d7</button>`:shPips(v)}</td></tr>`).join('')||'<tr><td class="muted">No skills</td></tr>'}</table>
  ${E?`<div class="row"><input id="shNewSk" list="shSkList" placeholder="Add a skill, e.g. Pilot (Spacecraft)" maxlength="60"><datalist id="shSkList">${shSkillOpts().map(o=>`<option value="${esc(o)}">`).join('')}</datalist><input id="shNewLv" type="number" min="0" max="6" value="0" style="width:64px" aria-label="Level"><button class="btn small" data-act="shAddSkill">Add skill</button></div>
   <p class="muted small">Skills with specialities: the base skill stays at 0 and only the specialities rise.</p>`:''}`;
 const careers=`<ul class="small shcar">${h.careers.map((r,i)=>E?`<li class="row">${shIn(['careers',i,'name'],r.name,{label:'Career',max:40})}${shIn(['careers',i,'asg'],r.asg,{label:'Assignment',max:40,ph:'Assignment'})}${shIn(['careers',i,'rank'],r.rank,{label:'Rank',max:40,ph:'Rank'})}<label class="f">Terms${shIn(['careers',i,'terms'],r.terms,{t:'num',min:0,max:20,label:'Terms',cls:'shnum'})}</label><button class="btn small alt" data-act="shDelRow" data-l="careers" data-i="${i}" aria-label="Remove career">\u00d7</button></li>`
   :`<li><b>${esc(r.name)}</b>${r.asg?' ('+esc(r.asg)+')':''}: ${r.terms} term${r.terms===1?'':'s'}, ${esc(r.rank)}</li>`).join('')||'<li class="muted">No careers</li>'}</ul>${E?`<button class="btn small alt" data-act="shAddRow" data-l="careers">Add a career</button>`:''}`;
 const perks=`<ul class="small shperks">${h.perks.map((n,i)=>{const P=shPerk(n);return `<li><details><summary><b>${esc(n)}</b>${P?` <span class="muted">${esc(P.skill)} ${P.lvl} \u00b7 ${P.cost} pt${P.cost===1?'':'s'}</span>`:''}${E?` <button class="btn small alt" data-act="shDelPerk" data-i="${i}" aria-label="Remove ${esc(n)}">\u00d7</button>`:''}</summary>${P?`<p>${esc(P.text)}</p>`:'<p class="muted">Not in the perk list.</p>'}</details></li>`}).join('')||'<li class="muted">No perks yet</li>'}</ul>
  <p class="small"><b>${h.perkPts}</b> unspent perk point${h.perkPts===1?'':'s'} banked${E&&gm()?` \u00b7 set to ${shIn(['perkPts'],h.perkPts,{t:'num',min:0,max:99,label:'Perk points',cls:'shnum'})}`:''}</p>
  ${!E?`<div class="row">${can?`<button class="btn small" data-act="shBuyPerk" ${h.perkPts>0?'':'disabled'}>Buy a perk</button>`:''}${gm()?`<button class="btn small alt" data-act="shAward">Award perk points</button>`:''}</div>`:''}
  ${E&&gm()?`<div class="row"><input id="shNewPerk" list="shPerkList" placeholder="Add a perk (GM)" maxlength="60"><datalist id="shPerkList">${(CB_T.perks||[]).map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist><button class="btn small" data-act="shAddPerk">Add perk</button></div>`:''}`;
 const tal=Object.entries(h.talents);/* talents roll with PSI */
 const pc=shPsiCur(h),pm=+h.psi.psi||0;
 const psi=h.psi.awake||tal.length?shSec('Psionics',`<p class="small">${h.psi.awake?`Awakened${h.psi.type?' ('+esc(h.psi.type)+')':''}`:'Not awakened'}${h.species==='Hocek'?` \u00b7 Psionic Mastery: ${h.psi.mday===DB.calendar.day?'used today':'first success today costs 0 PSI'}`:''}</p>
  ${h.psi.awake?`<div class="shpsi"><div class="shpsibar"><i style="width:${pm?Math.round(100*Math.min(pc,pm)/pm):0}%"></i></div><b>${pc} / ${pm}</b> PSI points <span class="muted small">(DM ${CB.sgn(CB.dm(pc))})</span>
   ${can&&!E?`<button class="btn small alt" data-act="shPsi" data-n="-1" ${pc>0?'':'disabled'}>\u22121</button><button class="btn small alt" data-act="shPsi" data-n="1" ${pc<pm?'':'disabled'}>+1</button><button class="btn small alt" data-act="shPsi" data-n="full" ${pc<pm?'':'disabled'}>Fully recovered</button>`:''}</div>
   <p class="muted small">A failed check still costs 1 PSI. Spent points come back at 1 an hour, starting 3 hours after the last use.</p>`:''}
  ${tal.map(([k,v])=>`<details class="shtal"><summary>${!E&&can?`<button class="shsk" data-act="shRoll" data-sk="${esc(k)}" data-tal="1" title="Roll ${esc(k)}">${icon('roll')} ${esc(k)}</button>`:`<b>${esc(k)}</b>`} ${E?shIn(['talents',k],v,{t:'num',min:0,max:6,label:k,cls:'shnum'})+` <button class="btn small alt" data-act="shDelTal" data-k="${esc(k)}" aria-label="Remove ${esc(k)}">\u00d7</button>`:`<span class="shlv">${v}</span>`} <span class="muted small">${(SH_POWERS[k]||[]).length} power${(SH_POWERS[k]||[]).length===1?'':'s'}</span></summary>
   <ul class="shpows">${(SH_POWERS[k]||[]).map((w,pi)=>`<li><div><b>${esc(w[0])}</b> <span class="muted small">${w[2]?`${esc((SH_DIFF.find(x=>x[1]===w[2])||[''])[0])} ${w[2]}+`:'no check'} \u00b7 ${w[1]==null?'PSI varies':w[1]+' PSI'} \u00b7 ${esc(w[3])}</span><p class="small">${esc(w[4])}</p></div>${can&&!E&&w[2]&&h.psi.awake?`<button class="btn small" data-act="shPow" data-t="${esc(k)}" data-i="${pi}" ${pc>0?'':'disabled'}>Use</button>`:''}</li>`).join('')||'<li class="muted">No powers listed.</li>'}</ul></details>`).join('')||'<p class="muted small">No talents</p>'}
  ${E&&h.psi.awake?`<div class="row"><select id="shNewTal">${Object.keys(CB.TALENTS).filter(k=>!(k in h.talents)).map(k=>`<option>${esc(k)}</option>`).join('')}</select><button class="btn small" data-act="shAddTal">Add talent</button></div>`:''}${E&&h.psi.awake?`<div class="row"><label class="f">PSI points now${shIn(['psi','cur'],pc,{t:'num',min:0,max:30,label:'PSI points now',cls:'shnum'})}</label></div>`:''}`):'';
 const cos=(DB.contacts||[]).filter(x=>gm()||!x.hidden);
 const assoc=`<ul class="small shassoc">${h.assoc.map((a,i)=>{const co=a.co&&cos.find(x=>x.id===a.co);return E?`<li class="row"><select data-on="shField" data-p="${esc(JSON.stringify(['assoc',i,'type']))}" data-t="text" aria-label="Type">${SH_ASSOC.map(t=>`<option ${t===a.type?'selected':''}>${t}</option>`).join('')}</select>${shIn(['assoc',i,'who'],a.who,{label:'Who',max:200,ph:'Who are they?',cls:'grow'})}<button class="btn small alt" data-act="shDelRow" data-l="assoc" data-i="${i}" aria-label="Remove">\u00d7</button>
    <label class="f shcolink">On the Contacts page<select data-on="shField" data-p="${esc(JSON.stringify(['assoc',i,'co']))}" data-t="text"><option value="">Not linked</option>${cos.map(x=>`<option value="${esc(x.id)}" ${x.id===a.co?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>${gm()&&!co?`<button class="btn small alt" data-act="shToContact" data-i="${i}">Add to Contacts page</button>`:''}</li>`
   :`<li><b>${esc(a.type)}</b>${a.who?': '+esc(a.who):' <span class="muted">(not described yet)</span>'}${a.note?` <span class="muted">(${esc(a.note)})</span>`:''}${co?` <span class="shco" style="--ac:${attOf(co.att)[2]}">${icon('contact')} ${esc(co.name)} \u00b7 ${attOf(co.att)[1]}</span>${co.hex!==''&&co.hex!=null?` <button class="btn small alt" data-act="shCoChart" data-h="${+co.hex}">Show on chart</button>`:''}`:''}</li>`}).join('')||'<li class="muted">None</li>'}</ul>${E?`<button class="btn small alt" data-act="shAddRow" data-l="assoc">Add a Contact, Ally, Rival or Enemy</button>`:''}
  ${h.conns.length?`<p class="small"><b>Connections:</b> ${h.conns.map(x=>`${esc(x.with)} (${esc(x.skill)})`).join(', ')}</p>`:''}`;
 const pw=h.pension?Math.round(h.pension/52):0;
 const li=shLockerIdx(c),cashOK=li>=0&&can&&lockerCanEdit(String(li));
 const mon=`<p class="small"><b>Cash:</b> <span class="shcash">${p?moneyStr(p.credits):'\u2014'}</span> <span class="muted">(personal credits, the same as on the Crew page)</span></p>${cashOK&&!E?`<div class="row"><input id="shpcAmt" type="number" min="1" step="1" value="100" style="width:120px" aria-label="Amount"><button class="btn small alt" data-act="shCash" data-s="-1">Spend</button><button class="btn small" data-act="shCash" data-s="1">Receive</button></div>`:''}
  ${E?`<div class="row"><label class="f">Pension Cr/yr${shIn(['pension'],h.pension,{t:'num',min:0,label:'Pension',cls:'shnum'})}</label><label class="f">Requisition Chits${shIn(['chits'],h.chits,{t:'num',min:0,label:'Chits',cls:'shnum'})}</label></div>`
   :`<p class="small">${h.pension?`Pension ${moneyStr(h.pension)}/yr (${moneyStr(pw)} a week)`:'No pension'} \u00b7 ${(()=>{const d=Array.isArray(h.debts)?h.debts.reduce((a,x)=>a+(+x.owed||0),0):+h.debt||0;return d?'<span class="bad">debts '+moneyStr(d)+'</span>':'no debts'})()} \u00b7 Requisition Chits ${h.chits}${h.wayfarer?' \u00b7 Wayfarers\u2019 Circle Full Member':''}</p>`}
  ${h.holdings.length||E?`<ul class="small">${h.holdings.map((x,i)=>E?`<li class="row">${shIn(['holdings',i,'name'],x.name,{label:'Holding',max:60})}<label class="f">Cr/week${shIn(['holdings',i,'weekly'],x.weekly,{t:'num',min:0,label:'Weekly',cls:'shnum'})}</label><button class="btn small alt" data-act="shDelRow" data-l="holdings" data-i="${i}" aria-label="Remove">\u00d7</button></li>`:`<li>Holding: ${esc(x.name)}, ${moneyStr(x.weekly)} a week</li>`).join('')}</ul>${E?`<button class="btn small alt" data-act="shAddRow" data-l="holdings">Add a Holding</button>`:''}`:''}`;
 const gear=shGearHTML(c,can,E);
 const S=cbRun(c).S;
 const log=(c.shLog||[]).slice().reverse();
 const logH=`<details class="frame shlog"><summary class="ptitle">Change log <span class="muted small">${log.length} change${log.length===1?'':'s'}</span><i class="chev"></i></summary>
  <ul class="small">${log.slice(0,120).map(e=>`<li><span class="muted">${esc(new Date(e.at).toLocaleString())} \u00b7 ${esc(shWho(e.by))}</span> ${esc(e.label)}${e.path&&e.path.length&&!e.undoOf?` <span class="muted">(${esc(shVal(e.had,e.old))} \u2192 ${esc(shVal(e.has,e.nw))})</span>`:''}${shUndone(c,e)?' <span class="muted">\u00b7 undone</span>':''}${shCanUndo(c,e)?` <button class="btn small alt" data-act="shUndo" data-id="${e.id}">Undo</button>`:''}</li>`).join('')||'<li class="muted">No changes yet</li>'}</ul></details>`;
 return `<div class="frame shsheet">${tools}${header}
  ${shSec('Characteristics',chars)}
  ${shSec('Conditions',shCondHTML(c,can))}
  <div class="grid2">${shSec('Skills',skills,shSkillTotal(h)+(can&&!E?` <button class="btn small alt shrollany" data-act="shRoll">${icon('roll')} Roll a check</button>`:''))}<div>${shSec('Careers',careers)}${shSec('Perks',perks)}</div></div>
  ${psi}
  <div class="grid2">${shSec('Contacts, Allies, Rivals and Enemies',assoc)}${shSec('Money',mon+(!E?`<p class="small"><button class="btn small alt" data-act="shGoPay">Income and debts on the Pay page</button></p>`:''))}</div>
  ${shSec('Inventory (on person)',gear,shEncHTML(c))}
  ${shSec('Pictures',shPicsHTML(c,can,E))}
  ${shSec('Recent rolls',shRollsHTML(c))}
 </div>${cbStoryEditHTML(c,S)}${logH}`}
function shPicsHTML(c,can,E){const L=(c.sh.pics||[]).filter(m=>okPic(m.u));
 return `${L.length?`<div class="shpics">${L.map((m,i)=>`<figure><img src="${esc(m.u)}" alt="${esc(m.c||'')}" loading="lazy" data-act="shPic" data-u="${esc(m.u)}" data-c="${esc(m.c||'')}">${E?`${shIn(['pics',i,'c'],m.c,{label:'Caption',max:120,ph:'Caption'})}<div class="row"><button class="btn small alt" data-act="shPicPortrait" data-i="${i}">Use as portrait</button><button class="btn small alt" data-act="shDelRow" data-l="pics" data-i="${i}" aria-label="Remove picture">\u00d7</button></div>`:m.c?`<figcaption>${esc(m.c)}</figcaption>`:''}</figure>`).join('')}</div>`:'<p class="muted small">No pictures yet.</p>'}
 ${can?`<button class="btn small" data-act="shAddPic">Upload a picture</button> <span class="muted small">Art, gear, places, people: anything for this character.</span>`:''}`}
/* Core Rulebook: total skill levels never above 3 × (INT + EDU) */
function shSkillTotal(h){const t=Object.values(h.skills).reduce((a,v)=>a+Math.max(0,+v||0),0),cap=3*((+h.chars.INT||0)+(+h.chars.EDU||0));
 return ` <span class="small ${t>cap?'bad':'muted'}" title="Core Rulebook: a Traveller's total skill levels can never be more than 3 \u00d7 (INT + EDU). New skills past the limit can only be learned at level 0.">${t} of ${cap} levels${t>cap?' (over the limit)':''}</span>`}
/* ---------- rolls from the sheet ---------- */
const SH_DIFF=[['Simple',2],['Easy',4],['Routine',6],['Average',8],['Difficult',10],['Very Difficult',12],['Formidable',14]];
const shBase=k=>String(k).replace(/\s*\(.*$/,'');
const shDefChar=k=>CB.SKCHAR[shBase(k)]||'INT';
/* level for a check: the skill (or speciality) on the sheet; a base skill with specialities rolls at 0; untrained is −3 less Jack-of-all-Trades */
function shLevel(h,k,tal){if(tal)return {lv:+h.talents[k]||0,txt:k};if(k in h.skills)return {lv:+h.skills[k]||0,txt:k};
 const b=shBase(k);if(b in h.skills||Object.keys(h.skills).some(x=>x.startsWith(b+' (')))return {lv:0,txt:k+' (trained)'};
 const j=Math.max(0,+h.skills['Jack-of-all-Trades']||0);return {lv:Math.min(0,-3+j),txt:k+' (untrained'+(j?', Jack-of-all-Trades '+j:'')+')',un:true}}
/* the whole sheet, in the form the HubBridge mod's fill command reads */
function shR20Payload(c){const h=c.sh,sk={},spm=/^(.*?)\s*\((.*)\)$/;
 Object.keys(h.skills).forEach(k=>{const m=spm.exec(k),b=m?m[1]:k;sk[b]=sk[b]||{lvl:0,specs:{}};if(m)sk[b].specs[m[2]]=+h.skills[k]||0;else sk[b].lvl=+h.skills[k]||0});
 const STRSK=/^(melee|athletics)/i,gear={weapons:[],armour:[],items:[]},notes=g=>[g.traits,g.note].filter(Boolean).join('; ');
 (h.gear||[]).map(shG).forEach(g=>{if(g.type==='weapon')gear.weapons.push({hid:g.id,on:!!g.on,name:g.name,damage:g.dmg,range:g.range,magazine:g.mag,skill:g.skill?shLevel(h,g.skill).lv:0,dm:STRSK.test(g.skill)?'STR':'DEX',mass:g.kg||'',notes:notes(g),auto:+((/\bAuto\s+(\d+)/i.exec(g.traits||'')||[])[1])||0,wclass:g.wclass||'long',sight:g.att.sight,muzzle:g.att.muzzle,under:g.att.under,magx:g.att.mag});
  else if(g.type==='armour')gear.armour.push({hid:g.id,on:!!g.on,name:g.name,protection:g.prot,mass:g.kg||'',notes:notes(g)});else gear.items.push({hid:g.id,on:!!g.on,name:g.name,qty:g.qty,mass:g.kg||'',notes:g.note})});
 const ch={};CB.CHS.forEach(k=>{if(h.chars[k]!=null)ch[k]=+h.chars[k]||0});
 return {a:'fill',species:h.species||'',goal:h.goal||'',sig:h.sig||'',chars:ch,psi:h.psi&&h.psi.awake?{base:+h.psi.psi||0,cur:shPsiCur(h)}:null,skills:sk,talents:h.psi&&h.psi.awake?{...h.talents}:{},
  perks:h.perks.map(n=>{const P=shPerk(n)||{};return {name:n,skill:P.skill||'',level:P.lvl||1,cost:P.cost||0,text:P.text||''}}),perkPts:+h.perkPts||0,gear,conds:h.conds||[],cash:(shPlayer(c)||{}).credits,
  powers:h.psi&&h.psi.awake?Object.fromEntries(Object.keys(h.talents).filter(t=>SH_POWERS[t]).map(t=>[t,SH_POWERS[t].map(x=>[x[0],x[1]==null?0:x[1],x[2],x[3],x[4]||''])])):{}}}
/* homebrew conditions (Marked, Suppressed and the rest): tracked on the sheet and on the Roll20 sheet */
const shConds=()=>((typeof CB_T!=='undefined'&&CB_T.conditions)||[]).map(x=>({n:x.name||x[0],t:x.text||x.effect||x[1]||''})).filter(x=>x.n);
function shCondHTML(c,can){const on=(c.sh.conds||[]),all=shConds(),txt=n=>(all.find(x=>x.n===n)||{}).t||'';
 return `<div class="shconds">${on.length?on.map(n=>`<details class="shcond"><summary><b>${esc(n)}</b></summary><p class="small">${esc(txt(n))}</p>${can?`<button class="btn small alt" data-act="shCondDel" data-n="${esc(n)}">Remove ${esc(n)}</button>`:''}</details>`).join(''):'<p class="muted small">No conditions.</p>'}
 ${can?`<details class="shcondadd"><summary class="small">Add a condition</summary><div class="row">${all.filter(x=>!on.includes(x.n)).map(x=>`<button class="btn small alt" data-act="shCondAdd" data-n="${esc(x.n)}" title="${esc(x.t)}">${esc(x.n)}</button>`).join('')||'<span class="muted small">All conditions are on.</span>'}</div></details>`:''}
 <p class="muted small">Unless a perk says otherwise, a condition lasts until the end of the character's next turn.</p></div>`}
function shCondSet(c,n,on){const L=(c.sh.conds||[]).filter(x=>x!==n);if(on)L.push(n);shSet(c,['conds'],L,(on?'Condition: ':'Condition removed: ')+n);
 const p=shPlayer(c),i=DB.players.indexOf(p);if(i>=0&&typeof r20Cmd==='function'&&!r20Mute)r20Cmd(i,{a:'cond',name:n,on:!!on})}
const shPsiCur=h=>h.psi.cur==null?(+h.psi.psi||0):Math.max(0,+h.psi.cur||0);
function shCharDM(c,k){const p=shPlayer(c),h=c.sh;if(k==='PSI')return CB.dm(shPsiCur(h));const C=p&&pChar(p,k);return C?C.dm:CB.dm(+h.chars[k]||0)}
async function shRollDlg(c,o){const h=c.sh,list=[...new Set(Object.keys(h.skills).concat(shSkillOpts()))].sort(),chars=CB.CHS.concat(h.psi.awake?['PSI']:[]);
 const sk=o.sk||'',ch=o.ch||(o.tal?'PSI':sk?shDefChar(sk):'');
 const body=`${o.tal?`<p><b>${esc(sk)}</b> (psionic talent, PSI ${h.psi.psi})</p><input type="hidden" id="shrSk" value="${esc(sk)}">`:`<label class="f">Skill<input id="shrSk" list="shrSkL" value="${esc(sk)}" placeholder="None: a plain characteristic check"><datalist id="shrSkL">${list.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></label>`}
  <div class="row"><label class="f">Characteristic<select id="shrCh"><option value="">None</option>${chars.map(x=>`<option ${x===ch?'selected':''}>${x}</option>`).join('')}</select></label>
  <label class="f">Difficulty<select id="shrDf">${SH_DIFF.map(([n,t])=>`<option value="${t}" ${t===8?'selected':''}>${n} (${t}+)</option>`).join('')}</select></label></div>
  <div class="row"><label class="f">Boon or Bane<select id="shrBb"><option value="">Neither</option><option value="boon">Boon (roll 3, keep best 2)</option><option value="bane">Bane (roll 3, keep worst 2)</option></select></label>
  <label class="f">Other DM<input id="shrDm" type="number" min="-12" max="12" step="1" value="${+o.dm||0}"></label></div>${o.note?`<p class="muted small">${esc(o.note)}</p>`:''}
  <label class="f">What for (optional)<input id="shrFor" maxlength="80" placeholder="e.g. Pick the lock"></label>`;
 return dialog(o.tal?'Psionic check':'Roll a check',body,[{label:'Cancel',cls:'alt',value:null},{label:'Roll',value:()=>({sk:$('shrSk').value.trim(),ch:$('shrCh').value,t:+$('shrDf').value,bb:$('shrBb').value,dm:Math.max(-12,Math.min(12,Math.round(+$('shrDm').value||0))),why:$('shrFor').value.trim(),tal:!!o.tal})}])}
function shDoRoll(c,v){const h=c.sh,parts=[];let label='';
 if(v.sk){const L=shLevel(h,v.sk,v.tal);parts.push([L.lv,L.txt]);label=v.sk}
 if(v.ch){parts.push([shCharDM(c,v.ch),v.ch]);label=label?label+' + '+v.ch:v.ch}
 if(v.dm)parts.push([v.dm,'other DM']);if(!label)label='2D';
 return shRollCore(c,{...v,label,parts})}
function shRollCore(c,v){const h=c.sh,parts=v.parts,label=v.label;
 const n=v.bb?3:2,d=Array.from({length:n},()=>1+Math.floor(Math.random()*6)),srt=d.slice().sort((a,b)=>b-a),kept=v.bb==='boon'?srt.slice(0,2):v.bb==='bane'?srt.slice(-2):d;
 const raw=kept[0]+kept[1],total=raw+parts.reduce((a,x)=>a+x[0],0),eff=total-v.t,diff=(SH_DIFF.find(x=>x[1]===v.t)||['',v.t])[0];
 const r={id:uid(),at:Date.now(),by:cbMyId(),label,why:v.why||'',extra:v.extra||'',dice:d,kept,bb:v.bb||'',parts,total,t:v.t,diff,eff,ok:eff>=0};
 c.shRolls=(c.shRolls||[]).concat([r]).slice(-30);cbSave();
 if(typeof r20Say==='function'){const who=h.name;r20Say('rolls',`${who}: ${label}${r.why?' ('+r.why+')':''}`,`${d.join('+')}${v.bb?' ('+v.bb+')':''}${parts.map(x=>` ${CB.sgn(x[0])} ${x[1]}`).join('')} = ${total} vs ${diff} ${v.t}+${r.extra?' · '+r.extra:''}`,{gm:!!c.test,roll:{dice:raw,parts:parts.length?parts.map(x=>[x[0],x[1]]):[[0,'no DMs']],total,who,effect:`Effect ${eff<0?'\u2212':'+'}${Math.abs(eff)}`,rest:eff>=0?'Success':'Failure',...(v.desc?{desc:String(v.desc).slice(0,300)}:{})}})}
 if(!v.noRender)render();return r}
function shRollLine(r){if(r.dmgRoll)return `${esc(r.label)}: ${r.dice.join('+')}${r.parts.map(x=>' '+CB.sgn(x[0])).join('')} = <b>${r.total}</b> damage`;return `${esc(r.label)}${r.why?` <span class="muted">(${esc(r.why)})</span>`:''}: ${r.dice.join('+')}${r.bb?` <span class="muted">${r.bb}, kept ${r.kept.join('+')}</span>`:''}${r.parts.map(x=>` ${CB.sgn(x[0])} <span class="muted">${esc(x[1])}</span>`).join('')} = <b>${r.total}</b> vs ${esc(r.diff)} ${r.t}+ \u2192 <b class="${r.ok?'good':'bad'}">${r.ok?'Success':'Failure'}, Effect ${CB.sgn(r.eff)}</b>${r.extra?` <span class="muted">\u00b7 ${esc(r.extra)}</span>`:''}`}
function shRollsHTML(c){const L=(c.shRolls||[]).slice().reverse().slice(0,10);return L.length?`<ul class="small shrolls">${L.map(r=>`<li><span class="muted">${esc(new Date(r.at).toLocaleString())}</span> ${shRollLine(r)}</li>`).join('')}</ul>`:'<p class="muted small">No rolls yet. Tap a characteristic or skill to roll it.</p>'}
/* ---------- gear, armour, weapons and encumbrance ---------- */
/* weapon attachments (Homebrew Equipment doc): the same keys as the Roll20 sheet (v29) */
const SH_ATT={sight:[['none','None'],['scope','Scope'],['reflex','Reflex Sight'],['holo','Holographic Sight'],['thermal','Thermal Sight'],['varscope','Variable Scope'],['canted','Canted Combo Sight',2],['smart','Smart-Link Sight',1],['ballistic','Ballistic Computer Scope',2]],
 muzzle:[['none','None'],['suppressor','Suppressor'],['flash','Flash Hider'],['brake','Muzzle Brake'],['comp','Compensator',2],['bayonet','Bayonet'],['choke','Shotgun Choke']],
 under:[['none','None'],['laser','Laser Sight'],['gl','Auxiliary Grenade Launcher'],['grip','Foregrip'],['bipod','Bipod'],['light','Tactical Light'],['shotgun','Underbarrel Shotgun'],['stun','Stun Projector'],['ram','Breaching Ram',1]],
 mag:[['std','Standard'],['ext','Extended (+50%)'],['drum','Drum (\u00d72)']],wclass:[['long','Slug longarm'],['pistol','Slug pistol'],['elong','Energy longarm'],['epistol','Energy pistol'],['none','No attachments']]};
function shWClass(g){if(!/weapon/.test(g.type||''))return 'none';const sk=String(g.skill||''),n=String(g.name||'');if(/Melee|Athletics|Explosives|Electronics/i.test(sk))return 'none';
 const e=/energy|laser|plasma|lance|repulsor|projector/i.test(sk+' '+n),p=/pistol|revolver|sidearm|needler|hand ?gun|derringer/i.test(n);return e?(p?'epistol':'elong'):(p?'pistol':'long')}
/* what the attachments do for this character: parts fitted, DM that always applies, and notes */
function shAttInfo(h,g){const out={parts:[],dm:0,notes:[],off:[]};const a=g.att||{},cls=g.wclass||'long';if(cls==='none'||g.type!=='weapon')return out;
 const lv=g.skill&&typeof shLevel==='function'?shLevel(h,g.skill).lv:0,energy=/^e/.test(cls),pistol=/pistol/.test(cls);
 for(const slot of ['sight','muzzle','under']){const k=a[slot];if(!k||k==='none')continue;const d=SH_ATT[slot].find(x=>x[0]===k);if(!d)continue;
  if(slot==='under'&&pistol){out.off.push(d[1]+' (pistols take no underbarrel)');continue}if(slot==='muzzle'&&energy){out.off.push(d[1]+' (energy weapons take no muzzle)');continue}
  if(k==='suppressor'&&(energy||/Auto/i.test(g.traits||''))){out.off.push('Suppressor (non-automatic slug throwers only)');continue}
  if(d[2]&&lv<d[2]){out.off.push(d[1]+' (needs Gun Combat '+d[2]+')');continue}out.parts.push(d[1]);
  if(k==='smart'){out.dm+=1;out.notes.push('Smart-Link DM+1')}
  else if(k==='holo')out.notes.push('DM+1 within 25 m');else if(k==='laser')out.notes.push('DM+1 within 50 m');else if(k==='varscope')out.notes.push('DM+1 beyond 100 m');
  else if(k==='bipod')out.notes.push('DM+1 when braced');else if(k==='grip')out.notes.push('DM+1 in Burst');else if(k==='ballistic')out.notes.push('halve the range DM at Long range and beyond')}
 if(a.mag==='ext')out.parts.push('Extended magazine');if(a.mag==='drum')out.parts.push('Drum magazine'+(pistol?' (Bulky)':''));return out}
const shG=g=>({id:g.id||uid(),name:g.name||'',qty:Math.max(1,+g.qty||1),kg:Math.max(0,+g.kg||0),cost:+g.cost||0,type:g.type||'item',note:g.note||'',on:!!g.on,sig:!!g.sig,dmg:g.dmg||'',skill:g.skill||'',range:g.range||'',mag:g.mag||'',prot:+g.prot||0,traits:g.traits||'',...(g.cp?{cp:g.cp}:{}),...(g.type==='weapon'?{wclass:g.wclass||shWClass(g),att:{sight:'none',muzzle:'none',under:'none',mag:'std',...(g.att||{})}}:{})});
const shLockerIdx=c=>DB.players.findIndex(p=>p.id===c.player);
/* Core Rulebook: carry STR + END + Athletics (strength and endurance) kg freely, up to twice that with a Bane on physical actions; worn armour counts 25% */
function shEnc(c){const h=c.sh,p=shPlayer(c),cur=k=>{const C=p&&pChar(p,k);return C?C.cur:+h.chars[k]||0};
 const lim=cur('STR')+cur('END')+Math.max(0,+h.skills['Athletics (Strength)']||0)+Math.max(0,+h.skills['Athletics (Endurance)']||0);
 const kg=(h.gear||[]).map(shG).reduce((a,g)=>a+g.qty*g.kg*(g.type==='armour'&&g.on?.25:1),0);return {lim,kg:Math.round(kg*100)/100,st:kg<=lim?'ok':kg<=2*lim?'enc':'over'}}
function shEncHTML(c){const e=shEnc(c),pc=e.lim?Math.min(100,Math.round(50*e.kg/e.lim)):100,arm=(c.sh.gear||[]).map(shG).filter(g=>g.type==='armour'&&g.on).reduce((a,g)=>a+g.prot,0);
 return ` <span class="shenc ${e.st}" title="Carry up to STR + END + Athletics (strength, endurance) = ${e.lim} kg freely, up to ${2*e.lim} kg with a Bane on physical actions. Worn armour counts a quarter of its mass."><span class="shencbar"><i style="width:${pc}%"></i><b style="left:50%"></b></span>${e.kg} / ${e.lim} kg${e.st==='enc'?' \u00b7 encumbered: Bane on physical actions, counts as heavy labour':e.st==='over'?' \u00b7 too much to carry':''}</span>${arm?` <span class="shpill">Armour ${arm}</span>`:''}`}
function shGearHTML(c,can,E){const L=(c.sh.gear||[]).map(shG),li=shLockerIdx(c),lk=li>=0?DB.lockers.filter(x=>x.owner===String(li)):[];
 const row=(g,i)=>`<tr class="${g.on?'shon':''}"><td><b>${esc(g.name)}</b>${g.sig?' <span class="shpill">Signature</span>':''}${g.cp&&typeof cpAll==='function'?(()=>{const e=cpAll().find(x=>x.id===g.cp),L=e&&cpLink(e.r20);return L?` <a class="small" href="${esc(L)}" target="_blank" rel="noopener" title="Full entry in the Roll20 compendium">compendium</a>`:''})():''}${g.type==='weapon'?` <span class="muted small">${[g.dmg&&'Damage '+g.dmg,g.range,g.mag&&'Magazine '+g.mag,g.skill,g.traits].filter(Boolean).map(esc).join(' \u00b7 ')}</span>${(()=>{const A=shAttInfo(c.sh,g);return A.parts.length||A.off.length?`<br><span class="small shatt">${A.parts.length?'Attachments: '+esc(A.parts.join(', ')):''}${A.off.length?` <span class="muted">(no effect: ${esc(A.off.join('; '))})</span>`:''}</span>`:''})()}`:g.type==='armour'?` <span class="muted small">Protection +${g.prot}${g.traits?' \u00b7 '+esc(g.traits):''}</span>`:''}${g.note?`<br><span class="muted small">${esc(g.note)}</span>`:''}</td>
  <td class="n">${g.qty}</td><td class="n">${g.kg?fmt(g.kg*g.qty):''}</td>
  <td class="n shgearacts">${g.type==='weapon'&&can?`<button class="btn small" data-act="shAtk" data-i="${i}" title="Attack roll">${icon('roll')} Attack</button>${g.dmg?`<button class="btn small alt" data-act="shDmg" data-i="${i}">Damage ${esc(g.dmg)}</button>`:''}`:''}
   ${g.type!=='item'&&can?`<button class="btn small alt" data-act="shOn" data-i="${i}">${g.type==='armour'?(g.on?'Take off':'Wear'):(g.on?'Holster':'Ready')}</button>`:''}
   ${can?`<button class="btn small alt" data-act="shGearEd" data-i="${i}">Edit</button>${li>=0?`<button class="btn small alt" data-act="shToLocker" data-i="${i}" title="Store it in the personal locker aboard ship">To locker</button>`:''}<button class="btn small alt" data-act="shGearDel" data-i="${i}" aria-label="Remove ${esc(g.name)}">\u00d7</button>`:''}</td></tr>`;
 const grp=(t,title)=>{const x=L.map((g,i)=>[g,i]).filter(([g])=>g.type===t);return x.length?`<tr class="shgh"><th colspan="4">${title}</th></tr>`+x.map(([g,i])=>row(g,i)).join(''):''};
 return `<div class="scroll"><table class="shgear"><thead><tr><th>Carried</th><th class="n">Qty</th><th class="n">kg</th><th></th></tr></thead><tbody>${grp('weapon','Weapons')+grp('armour','Armour')+grp('item','Equipment')||'<tr><td colspan="4" class="muted">Nothing carried</td></tr>'}</tbody></table></div>
  ${can?`<button class="btn small" data-act="shGearEd" data-i="-1">Add an item</button> <button class="btn small alt" data-act="shFromCp">Add from the compendium</button>`:''}
  ${li>=0?`<details class="shlocker"><summary>Personal locker aboard ship <span class="muted small">${lk.length} item${lk.length===1?'':'s'}</span></summary><ul class="small">${lk.map(x=>`<li>${x.qty>1?x.qty+' \u00d7 ':''}${esc(x.name)}${x.weight?` <span class="muted">${fmt(x.weight)} kg each</span>`:''}${can&&lockerCanEdit(String(li))?` <button class="btn small alt" data-act="shFromLocker" data-id="${esc(x.id)}">Carry it</button>`:''}</li>`).join('')||'<li class="muted">Empty</li>'}</ul><p class="muted small">The same locker as on the Crew page.</p></details>`:''}`}
async function shGearDlg(c,i){const g=i>=0?shG(c.sh.gear[i]):shG({});
 const v=await dialog(i>=0?'Edit '+g.name:'Add an item',`<div class="row"><label class="f grow">Name<input id="gN" maxlength="80" value="${esc(g.name)}"></label><label class="f">Kind<select id="gT" onchange="document.querySelectorAll('.gw').forEach(e=>e.hidden=this.value!=='weapon');document.querySelectorAll('.ga').forEach(e=>e.hidden=this.value!=='armour')">${[['item','Equipment'],['weapon','Weapon'],['armour','Armour']].map(([k,l])=>`<option value="${k}" ${g.type===k?'selected':''}>${l}</option>`).join('')}</select></label></div>
  <div class="row"><label class="f">Quantity<input id="gQ" type="number" min="1" step="1" value="${g.qty}"></label><label class="f">kg each<input id="gK" type="number" min="0" step="0.1" value="${g.kg}"></label><label class="f">Cost Cr<input id="gC" type="number" min="0" step="1" value="${g.cost}"></label></div>
  <div class="row gw" ${g.type==='weapon'?'':'hidden'}><label class="f">Damage<input id="gD" maxlength="12" value="${esc(g.dmg)}" placeholder="3D or 2D+2"></label><label class="f grow">Skill<input id="gS" maxlength="40" list="shSkList2" value="${esc(g.skill)}" placeholder="Gun Combat (Slug)"><datalist id="shSkList2">${shSkillOpts().filter(o=>/Gun Combat|Melee|Heavy Weapons|Explosives|Athletics/.test(o)).map(o=>`<option value="${esc(o)}">`).join('')}</datalist></label></div>
  <div class="row gw" ${g.type==='weapon'?'':'hidden'}><label class="f">Range<input id="gR" maxlength="20" value="${esc(g.range)}" placeholder="Medium"></label><label class="f">Magazine<input id="gM" maxlength="12" value="${esc(g.mag)}"></label></div>
  <div class="row gw" ${g.type==='weapon'?'':'hidden'}>${['wclass','sight','muzzle','under','mag'].map(k=>`<label class="f">${{wclass:'Type',sight:'Sight',muzzle:'Muzzle',under:'Underbarrel',mag:'Magazine'}[k]}<select id="gA_${k}">${SH_ATT[k].map(([v,l,p])=>`<option value="${v}" ${(k==='wclass'?g.wclass:g.att&&g.att[k])===v?'selected':''}>${esc(l)}${p?' (Gun Combat '+p+')':''}</option>`).join('')}</select></label>`).join('')}</div>
  <p class="muted small gw" ${g.type==='weapon'?'':'hidden'}>Pistols take no underbarrel, energy weapons no muzzle, and the Suppressor fits only non-automatic slug throwers. Attachments with a Gun Combat level do nothing below it.</p>
  <div class="row ga" ${g.type==='armour'?'':'hidden'}><label class="f">Protection<input id="gP" type="number" min="0" max="30" step="1" value="${g.prot}"></label></div>
  <label class="f">Traits<input id="gX" maxlength="80" value="${esc(g.traits)}" placeholder="e.g. Auto 2, Bulky, Radiation"></label><label class="f">Notes<input id="gO" maxlength="200" value="${esc(g.note)}"></label>`,
  [{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>({...g,name:$('gN').value.trim(),type:$('gT').value,qty:Math.max(1,Math.round(+$('gQ').value||1)),kg:Math.max(0,+$('gK').value||0),cost:Math.max(0,Math.round(+$('gC').value||0)),dmg:$('gD').value.trim().toUpperCase().replace(/\s/g,''),skill:$('gS').value.trim(),range:$('gR').value.trim(),mag:$('gM').value.trim(),prot:Math.max(0,Math.round(+$('gP').value||0)),traits:$('gX').value.trim(),note:$('gO').value.trim(),...($('gT').value==='weapon'?{wclass:$('gA_wclass').value,att:{sight:$('gA_sight').value,muzzle:$('gA_muzzle').value,under:$('gA_under').value,mag:$('gA_mag').value}}:{})})}]);
 if(!v||!v.name)return;const c2=cbGet(SHV.tab);if(!c2)return;const L=(c2.sh.gear||[]).slice();if(i>=0)L[i]=v;else L.push(v);shSet(c2,['gear'],L,(i>=0?'Edited ':'Added ')+v.name)}
/* damage dice like 3D, 2D+2, 1D-1, 4D6 */
function shDmgRoll(c,g){const m=/^(\d+)D6?(?:([+\-\u2212])(\d+))?$/i.exec(g.dmg||'');if(!m)return toast('Write damage like 3D or 2D+2 to roll it.');
 const n=+m[1],add=m[2]?(m[2]==='+'?1:-1)*+m[3]:0,d=Array.from({length:n},()=>1+Math.floor(Math.random()*6)),raw=d.reduce((a,b)=>a+b,0),total=Math.max(0,raw+add),who=c.sh.name;
 const r={id:uid(),at:Date.now(),by:cbMyId(),label:g.name+' damage',why:'',dice:d,kept:d,bb:'',parts:add?[[add,'damage bonus']]:[],total,t:0,diff:'',eff:0,ok:true,dmgRoll:true};
 c.shRolls=(c.shRolls||[]).concat([r]).slice(-30);cbSave();
 if(typeof r20Say==='function')r20Say('rolls',`${who}: ${g.name} damage`,`${g.dmg}: ${d.join('+')}${add?' '+CB.sgn(add):''} = ${total}`,{gm:!!c.test,roll:{dice:raw,parts:add?[[add,'bonus']]:[[0,'no DMs']],total,who,effect:'Damage',rest:g.traits||''}});
 render();dialog(g.name+' damage',`<p class="shbig">${total}</p><p class="shc">${esc(g.dmg)}: ${d.join(' + ')}${add?' '+CB.sgn(add):''}</p>${g.traits?`<p class="shc muted small">${esc(g.traits)}</p>`:''}`,[{label:'Close',value:null}])}
/* perks a sheet can buy now: the builder's prerequisite rules, cost within the banked points */
function shPerkChoices(h){const S={skills:h.skills,perks:h.perks};return (CB_T.perks||[]).filter(pk=>!h.perks.includes(pk.name)).map(pk=>({pk,ok:cbPerkOK(S,pk,[]),cost:pk.cost<=h.perkPts}))}
/* a finished study period raises the skill on the sheet (a new speciality also brings its base skill at 0) */
function shStudy(c,skill,level){if(!c||!c.sh)return false;const k=String(skill).trim().replace(/\s+/g,' ');if(!k)return false;const m=/^(.+?)\s*\((.+)\)$/.exec(k);
 const base=m?(Object.keys(CB_T.skills).find(x=>x.toLowerCase()===m[1].toLowerCase())||m[1]):(Object.keys(CB_T.skills).find(x=>x.toLowerCase()===k.toLowerCase())||k);
 const key=m?`${base} (${m[2].charAt(0).toUpperCase()+m[2].slice(1)})`:base;const hit=Object.keys(c.sh.skills).find(x=>x.toLowerCase()===key.toLowerCase())||key;
 if(!cbCan(c))return false;if(m&&!(base in c.sh.skills))shPut(c.sh,['skills',base],0);
 const old=c.sh.skills[hit];c.shLog=c.shLog||[];c.shLog.push({id:uid(),at:Date.now(),by:cbMyId(),label:`Study: ${hit} ${level}`,path:['skills',hit],old:old===undefined?null:old,had:old!==undefined,nw:level,has:true});
 c.sh.skills[hit]=Math.max(+old||0,level);shToSt(c);cbSave();return true}
/* a skill level as pips: filled for each level, hollow up to 4 (level 0 is a single ring) */
const PHYS3=['STR','DEX','END'];
function shPips(v){v=Math.max(0,+v||0);const n=Math.max(4,v);return `<span class="shpips" title="Level ${v}" aria-label="Level ${v}">${Array.from({length:n},(_,i)=>`<i class="${i<v?'on':''}"></i>`).join('')}<b>${v}</b></span>`}
const moneyStr=n=>'Cr'+Math.round(+n||0).toLocaleString('en-US');
const shVal=(has,v)=>!has?'none':v==null?'none':typeof v==='object'?(Array.isArray(v)?v.length+' items':'\u2026'):String(v);

page('sheets','Sheets',renderSheets,{acts:{
 shPic(b){showPic(b.dataset.u,b.dataset.c)},
 dmgPref(el){setDmgPref(el)},
 shGoPay(){go('pay')},
 shFromCp(){if(typeof CPV!=='undefined'){CPV.cat='weapon';CPV.q=''}go('compendium')},
 async shBuyPerk(){const c=cbGet(SHV.tab);if(!c||!cbCan(c))return;const h=c.sh,L=shPerkChoices(h),by={};for(const x of L)(by[x.pk.skill]=by[x.pk.skill]||[]).push(x);
  const v=await dialog('Buy a perk',`<p class="small">You have <b>${h.perkPts}</b> perk point${h.perkPts===1?'':'s'}. A level 1 perk needs the skill at 1; a level 3 perk needs 3 levels (specialities add up) and that skill's level 1 perk.</p><label class="check"><input type="checkbox" id="pkAll" onchange="document.querySelectorAll('.pkno').forEach(e=>e.hidden=!this.checked)"> Show perks I can't take yet</label>
   <div class="shpkl">${Object.keys(by).sort().map(sk=>by[sk].map(x=>`<label class="cbopt ${x.ok&&x.cost?'':'pkno'}" ${x.ok&&x.cost?'':'hidden'}><b><input type="radio" name="pkR" value="${esc(x.pk.name)}" ${x.ok&&x.cost?'':'disabled'}> ${esc(x.pk.name)}</b><span class="muted small">${esc(x.pk.skill)} ${x.pk.lvl} \u00b7 ${x.pk.cost} point${x.pk.cost===1?'':'s'}${!x.ok?' \u00b7 needs '+esc(x.pk.skill)+' '+x.pk.lvl+(x.pk.lvl===3?' and its level 1 perk':''):!x.cost?' \u00b7 not enough points':''}</span><span class="small">${esc(x.pk.text)}</span></label>`).join('')).join('')||'<p class="muted">No perks left to take.</p>'}</div>`,
   [{label:'Cancel',cls:'alt',value:null},{label:'Buy',value:()=>{const r=document.querySelector('input[name=pkR]:checked');if(!r){toast('Choose a perk.');return KEEP}return r.value}}]);
  if(!v)return;const c2=cbGet(SHV.tab),pk=(CB_T.perks||[]).find(x=>x.name===v);if(!c2||!pk||pk.cost>c2.sh.perkPts)return;
  shSet(c2,['perks'],[...c2.sh.perks,pk.name],`Bought perk ${pk.name} (${pk.cost} point${pk.cost===1?'':'s'})`);shSet(c2,['perkPts'],c2.sh.perkPts-pk.cost,`Perk points ${c2.sh.perkPts} \u2192 ${c2.sh.perkPts-pk.cost} (${pk.name})`)},
 shCondAdd(b){const c=cbGet(SHV.tab);if(c&&c.sh)shCondSet(c,b.dataset.n,true)},
 shCondDel(b){const c=cbGet(SHV.tab);if(c&&c.sh)shCondSet(c,b.dataset.n,false)},
 async shSendR20(){const c=cbGet(SHV.tab);if(!c||!c.sh)return;const p=shPlayer(c),i=DB.players.indexOf(p);
  if(!r20On())return toast('Turn on the Roll20 bridge in GM Settings first.');
  // test characters (and any sheet with no player) name the Roll20 character to fill
  if(i<0&&!gm())return toast('This character has no player in the hub.');
  const what='characteristics, PSI, skills, specialities, talents, perks, weapons, armour and gear';
  const body=i>=0?`<p>Fill <b>${esc(p.r20||p.name)}</b>'s Roll20 sheet from this sheet: ${what}.</p>`
   :`<p>This character has no player, so name the Roll20 character to fill with ${what}.</p><label class="f">Roll20 character name<input id="shR20N" maxlength="80" value="${esc(c.r20name||c.sh.name||'')}"></label>`;
  const ok=await dialog('Send to Roll20',body+`<p class="muted small">Damage is not changed. Rows on the Roll20 sheet that are not on this sheet are left alone and listed in the GM's summary. Needs Roll20 sheet v13 and HubBridge 1.8 or later.</p>`,[{label:'Cancel',cls:'alt',value:null},{label:'Send',value:()=>i>=0?1:($('shR20N').value.trim()||null)}]);if(!ok)return;
  if(i>=0)r20Cmd(i,shR20Payload(c));
  else{const data={id:uid(),...shR20Payload(c)};if(c.r20name!==ok){c.r20name=ok;cbSave()}r20Queue({k:'cmd',ty:'sheet',to:ok,pi:null,title:c.sh.name,text:r20Desc(data),data,gm:true})}
  toast('Sent to Roll20.')},
 async shAward(){const c=cbGet(SHV.tab);if(!c||!gm())return;const v=await dialog('Award perk points',`<div class="row"><label class="f">Points<input id="awN" type="number" min="1" max="20" step="1" value="1"></label><label class="f grow">What for<input id="awW" maxlength="120" placeholder="e.g. Held the line at Teyara"></label></div><p class="muted small">Negative amounts take points away.</p>`,[{label:'Cancel',cls:'alt',value:null},{label:'Award',value:()=>({n:Math.round(+$('awN').value||0),w:$('awW').value.trim()})}]);
  if(!v||!v.n)return;const c2=cbGet(SHV.tab),n=Math.max(0,c2.sh.perkPts+v.n);shSet(c2,['perkPts'],n,`${v.n>0?'Awarded':'Removed'} ${Math.abs(v.n)} perk point${Math.abs(v.n)===1?'':'s'}${v.w?': '+v.w:''}`);
  if(typeof r20Say==='function'&&v.n>0)r20Say('other',`${c2.sh.name}: +${v.n} perk point${v.n===1?'':'s'}`,v.w||'Awarded by the GM',{gm:!!c2.test})},
 shCash(b){const c=cbGet(SHV.tab);if(!c)return;const li=shLockerIdx(c);if(li<0)return;LOCKER_ACTS.lkCredit({dataset:{owner:String(li),pre:'sh'}},+b.dataset.s)},
 shGearEd(b){const c=cbGet(SHV.tab);if(c&&cbCan(c))shGearDlg(c,+b.dataset.i)},
 shGearDel(b){const c=cbGet(SHV.tab);if(!c)return;const L=c.sh.gear.slice(),x=L.splice(+b.dataset.i,1)[0];if(x)shSet(c,['gear'],L,'Removed '+x.name)},
 shOn(b){const c=cbGet(SHV.tab);if(!c)return;const i=+b.dataset.i,g=shG(c.sh.gear[i]);shSet(c,['gear',i,'on'],!g.on,`${g.name}: ${g.type==='armour'?(g.on?'taken off':'worn'):(g.on?'holstered':'readied')}`)},
 async shAtk(b){const c=cbGet(SHV.tab);if(!c||!cbCan(c))return;const g=shG(c.sh.gear[+b.dataset.i]);const sk=g.skill||'Gun Combat',A=shAttInfo(c.sh,g);const v=await shRollDlg(c,{sk,ch:/Melee/.test(sk)?'STR':'DEX',dm:A.dm,note:A.parts.length?'Attachments: '+A.parts.join(', ')+(A.notes.length?'. '+A.notes.join('; ')+'.':''):''});if(!v)return;v.why=v.why||g.name;const c2=cbGet(SHV.tab);const r=shDoRoll(c2,v);
  dialog(r.ok?'Hit':'Miss',`<p class="shbig ${r.ok?'good':'bad'}">${r.total}</p><p class="shc">Effect ${CB.sgn(r.eff)}${r.ok&&g.dmg?`: roll ${esc(g.dmg)} damage${r.eff>0?' + '+r.eff+' (Effect)':''}`:''}</p><p class="small">${shRollLine(r)}</p>`,r.ok&&g.dmg?[{label:'Close',cls:'alt',value:null},{label:'Roll damage',value:'dmg'}]:[{label:'Close',value:null}]).then(x=>{if(x==='dmg')shDmgRoll(cbGet(SHV.tab),r.eff>0?{...g,dmg:(()=>{const m=/^(\d+)D6?(?:([+\-\u2212])(\d+))?$/i.exec(g.dmg);if(!m)return g.dmg;const add=(m[2]?(m[2]==='+'?1:-1)*+m[3]:0)+r.eff;return m[1]+'D'+(add?(add>0?'+':'-')+Math.abs(add):'')})()}:g)})},
 shDmg(b){const c=cbGet(SHV.tab);if(c&&cbCan(c))shDmgRoll(c,shG(c.sh.gear[+b.dataset.i]))},
 shToLocker(b){const c=cbGet(SHV.tab);if(!c||!cbCan(c))return;const li=shLockerIdx(c);if(li<0)return;const L=c.sh.gear.slice(),g=shG(L.splice(+b.dataset.i,1)[0]);
  DB.lockers.push({id:uid(),owner:String(li),name:g.name,qty:g.qty,weight:g.kg,notes:g.note,gear:g});r20Mute++;try{commit(`Stored ${g.qty} \u00d7 ${g.name} in ${lockerName(String(li))}'s locker`)}finally{r20Mute--}shSet(c,['gear'],L,'Moved '+g.name+' to the locker')},
 shFromLocker(b){const c=cbGet(SHV.tab);if(!c||!cbCan(c))return;const li=shLockerIdx(c),x=DB.lockers.find(y=>y.id===b.dataset.id&&y.owner===String(li));if(!x||!lockerCanEdit(x.owner))return;
  DB.lockers=DB.lockers.filter(y=>y!==x);r20Mute++;try{commit(`Took ${x.qty} \u00d7 ${x.name} from ${lockerName(x.owner)}'s locker`)}finally{r20Mute--}const g=shG({...(x.gear||{}),id:uid(),name:x.name,qty:x.qty,kg:x.weight,note:x.notes});shSet(c,['gear'],[...(c.sh.gear||[]),g],'Took '+g.name+' from the locker')},
 shPsi(b){const c=cbGet(SHV.tab);if(!c||!cbCan(c))return;const h=c.sh,cur=shPsiCur(h),mx=+h.psi.psi||0,n=b.dataset.n==='full'?mx:Math.max(0,Math.min(mx,cur+ +b.dataset.n));shSet(c,['psi','cur'],n,`PSI points ${cur} \u2192 ${n}`)},
 async shPow(b){const c=cbGet(SHV.tab);if(!c||!cbCan(c))return;const h=c.sh,k=b.dataset.t,w=(SH_POWERS[k]||[])[+b.dataset.i];if(!w)return;const cur=shPsiCur(h);if(cur<=0)return toast('No PSI points left.');
  const far=!/Personal|Touch/.test(w[3]),tele=w[0]==='Teleportation',mast=h.species==='Hocek'&&h.psi.mday!==DB.calendar.day;
  const v=await dialog(w[0],`<p class="small">${esc(w[4])}</p><p class="small"><b>Check:</b> ${esc(k)} ${+h.talents[k]||0} + PSI DM ${CB.sgn(CB.dm(cur))} vs ${esc((SH_DIFF.find(x=>x[1]===w[2])||[''])[0])} ${w[2]}+ \u00b7 <b>Cost:</b> ${w[1]==null?'you choose':w[1]+' PSI'} \u00b7 <b>Reach:</b> ${esc(w[3])} \u00b7 You have ${cur} PSI.</p>
   <div class="row">${w[1]==null?`<label class="f">PSI to spend<input id="spC" type="number" min="1" max="30" step="1" value="1"></label>`:''}${far?`<label class="f">Reach<select id="spR"><option value="1">${esc(w[3])}</option><option value="2">One band further (cost \u00d72)</option><option value="4">Two bands further (cost \u00d74)</option></select></label>`:''}${tele?`<label class="f">Carrying<select id="spT"><option value="0">Nothing</option><option value="1">Clothes and up to 10 kg (10+, +2 PSI)</option><option value="2">Up to 500 kg (12+, +4 PSI)</option></select></label>`:''}</div>
   <div class="row"><label class="f">Boon or Bane<select id="spB"><option value="">Neither</option><option value="boon">Boon</option><option value="bane">Bane</option></select></label><label class="f">Other DM<input id="spD" type="number" min="-12" max="12" step="1" value="0"></label></div>
   ${mast?`<label class="check"><input type="checkbox" id="spM" checked> Psionic Mastery: if this succeeds it costs 0 PSI (first success today)</label>`:''}<label class="f">What for (optional)<input id="spW" maxlength="80"></label>`,
   [{label:'Cancel',cls:'alt',value:null},{label:'Use the power',value:()=>({vc:$('spC')?Math.max(1,Math.round(+$('spC').value||1)):null,mult:$('spR')?+$('spR').value:1,tp:$('spT')?+$('spT').value:0,bb:$('spB').value,dm:Math.max(-12,Math.min(12,Math.round(+$('spD').value||0))),m:!!($('spM')&&$('spM').checked),why:$('spW').value.trim()})}]);
  if(!v)return;const c2=cbGet(SHV.tab);if(!c2)return;const h2=c2.sh,cur2=shPsiCur(h2);
  const t=tele&&v.tp===1?10:tele&&v.tp===2?12:w[2],cost=((w[1]==null?v.vc:w[1])*v.mult)+(tele?[0,2,4][v.tp]:0);
  const parts=[[+h2.talents[k]||0,k],[CB.dm(cur2),'PSI']];if(v.dm)parts.push([v.dm,'other DM']);
  const r=shRollCore(c2,{label:`${w[0]} (${k})`,why:v.why,parts,t,bb:v.bb,noRender:true,desc:w[4]||''});
  const free=r.ok&&v.m,spend=r.ok?(free?0:cost):1,after=cur2-spend,over=Math.max(0,-after);
  r.extra=r.ok?(free?'Psionic Mastery: no PSI spent':`spent ${cost} PSI`):'failed: 1 PSI spent';if(over)r.extra+=`, ${over} more than you had: take ${over} damage`;
  if(free)shPut(h2,['psi','mday'],DB.calendar.day);
  shSet(c2,['psi','cur'],Math.max(0,after),`${w[0]}: PSI ${cur2} \u2192 ${Math.max(0,after)}`);if(spend===0){cbSave();render()}
  dialog(r.ok?'Success':'Failure',`<p class="shbig ${r.ok?'good':'bad'}">${r.total}</p><p class="shc">Effect ${CB.sgn(r.eff)} against ${esc(r.diff)} (${r.t}+)</p><p class="small">${shRollLine(r)}</p><p class="shc">PSI now <b>${Math.max(0,after)}</b> / ${+h2.psi.psi||0}</p>${over?`<p class="bad shc">${over} PSI more than you had becomes damage. Apply it on the Crew page.</p>`:''}`,[{label:'Close',value:null}])},
 shCoChart(b){location.hash='#chart';setTimeout(()=>{if(typeof chartFocus==='function')chartFocus(+b.dataset.h)},400)},
 shToContact(b){const c=cbGet(SHV.tab);if(!c||!gm())return;const i=+b.dataset.i,a=c.sh.assoc[i];if(!a)return;const w=(a.who||'').trim(),m=/^(.{1,60}?)(?:,|:|;|\s[\u2013\u2014-]\s)\s*(.*)$/.exec(w);
  const name=(m?m[1]:w).trim()||a.type+' of '+c.sh.name,att={Ally:2,Contact:1,Rival:-1,Enemy:-2}[a.type]??0;
  const rec={id:'co'+uid(),name:name.slice(0,80),kind:'person',role:'',affil:'',att,hex:'',notes:`${a.type} of ${c.sh.name}.${m&&m[2]?' '+m[2]:''}`.slice(0,1000),gm:'',image:'',missions:[],hidden:false};
  DB.contacts=(DB.contacts||[]).concat([rec]);r20Mute++;try{commit('Added contact '+rec.name+' ('+a.type+' of '+c.sh.name+')')}finally{r20Mute--}shSet(c,['assoc',i,'co'],rec.id,`Linked ${a.type} ${rec.name} to the Contacts page`)},
 async shRoll(b){const c=cbGet(SHV.tab);if(!c||!c.sh||!cbCan(c))return;const v=await shRollDlg(c,{sk:b.dataset.sk,ch:b.dataset.ch,tal:!!b.dataset.tal});if(!v)return;const c2=cbGet(SHV.tab);if(!c2)return;const r=shDoRoll(c2,v);
  dialog(r.ok?'Success':'Failure',`<p class="shbig ${r.ok?'good':'bad'}">${r.total}</p><p class="shc">Effect ${CB.sgn(r.eff)} against ${esc(r.diff)} (${r.t}+)</p><p class="small">${shRollLine(r)}</p>`,[{label:'Close',value:null}])},
 cbStoryEd(b){cbStoryEd(b)},
 async shAddPic(){const c=cbGet(SHV.tab);if(!c||!cbCan(c))return;const u=await uploadPicture('chars');if(!u)return;const c2=cbGet(SHV.tab);if(c2)shSet(c2,['pics'],[...(c2.sh.pics||[]),{u,c:''}],'Added a picture')},
 async shPortrait(){const c=cbGet(SHV.tab);if(!c||!cbCan(c))return;const u=await uploadPicture('chars');if(!u)return;const c2=cbGet(SHV.tab);if(c2){shSet(c2,['pics'],[...(c2.sh.pics||[]),{u,c:'Portrait'}],'Added a picture');shSet(c2,['pic'],u,'New portrait')}},
 shPicPortrait(b){const c=cbGet(SHV.tab);if(!c)return;const m=(c.sh.pics||[])[+b.dataset.i];if(m)shSet(c,['pic'],m.u,'New portrait')},
 shTab(b){SHV.tab=b.dataset.v;SHV.edit=false;render()},
 shEdit(){SHV.edit=!SHV.edit;render()},
 shField(el){const c=cbGet(SHV.tab);if(!c||!c.sh)return;const path=JSON.parse(el.dataset.p);let v=el.value;
  if(el.dataset.t==='num'){v=Math.round(+v);if(!Number.isFinite(v))return render();const mn=el.min!==''?+el.min:-Infinity,mx=el.max!==''?+el.max:Infinity;v=Math.max(mn,Math.min(mx,v))}else v=v.trim();
  shSet(c,path,v,shLabel(path,v))},
 shAddSkill(){const c=cbGet(SHV.tab),k=($('shNewSk').value||'').trim().replace(/\s+/g,' '),l=Math.max(0,Math.min(6,Math.round(+$('shNewLv').value||0)));if(!c||!k)return;
  const m=/^(.+?)\s*\((.+)\)$/.exec(k);if(m&&!(m[1] in c.sh.skills)){const base=Object.keys(CB_T.skills).find(x=>x.toLowerCase()===m[1].toLowerCase())||m[1];if(Array.isArray(CB_T.skills[base])&&!(base in c.sh.skills))shPut(c.sh,['skills',base],0)}
  if(k in c.sh.skills)return toast(k+' is already on the sheet.');shSet(c,['skills',k],l,`Added ${k} ${l}`)},
 shDelSkill(b){const c=cbGet(SHV.tab);if(c)shSet(c,['skills',b.dataset.k],undefined,'Removed '+b.dataset.k)},
 shAddPerk(){const c=cbGet(SHV.tab),n=($('shNewPerk').value||'').trim();if(!c||!n||!gm())return;if(c.sh.perks.includes(n))return toast('Already has '+n+'.');shSet(c,['perks'],[...c.sh.perks,n],'Added perk '+n)},
 shDelPerk(b){const c=cbGet(SHV.tab);if(!c)return;const L=c.sh.perks.slice(),n=L.splice(+b.dataset.i,1)[0];shSet(c,['perks'],L,'Removed perk '+n)},
 shAddTal(){const c=cbGet(SHV.tab),k=$('shNewTal')&&$('shNewTal').value;if(c&&k)shSet(c,['talents',k],0,`Added talent ${k} 0`)},
 shDelTal(b){const c=cbGet(SHV.tab);if(c)shSet(c,['talents',b.dataset.k],undefined,'Removed talent '+b.dataset.k)},
 shAddRow(b){const c=cbGet(SHV.tab);if(!c)return;const l=b.dataset.l,row=l==='careers'?{name:'New career',asg:'',terms:1,rank:''}:l==='assoc'?{type:'Contact',who:'',note:'',term:null}:{name:'New holding',weekly:0};
  shSet(c,[l],[...c.sh[l],row],l==='careers'?'Added a career':l==='assoc'?'Added a Contact':'Added a Holding')},
 async shDelRow(b){const c=cbGet(SHV.tab);if(!c)return;const l=b.dataset.l,L=c.sh[l].slice(),x=L.splice(+b.dataset.i,1)[0];
  shSet(c,[l],L,'Removed '+(l==='careers'?'career '+x.name:l==='assoc'?x.type+(x.who?' '+x.who:''):l==='pics'?'a picture':'holding '+x.name))},
 async shRebuild(){const c=cbGet(SHV.tab);if(!c||!gm()||!shDone(c))return;if(!await confirmDlg('Rebuild from the Builder','Replace this sheet with the finished Builder character? Every change made on the sheet since is replaced. You can undo this from the change log.','Rebuild',true))return;
  shSet(c,[],{...shFrom(c),pic:c.sh.pic||'',pics:c.sh.pics||[]},'Rebuilt the sheet from the Builder')},
 shUndo(b){const c=cbGet(SHV.tab);if(!c)return;const e=(c.shLog||[]).find(x=>x.id===b.dataset.id);if(!e||!shCanUndo(c,e))return;
  shSet(c,e.path,e.had?e.old:undefined,'Undo: '+e.label,e.id)}}});

/* a plain label for a field change */
function shLabel(path,v){const [a,b,f]=path;const names={name:'Name',species:'Species',goal:'Goal',sig:'Signature item',perkPts:'Perk points',pension:'Pension',debt:'Debt',chits:'Requisition Chits'};
 if(names[a])return `${names[a]} set to ${v}`;if(a==='chars')return `${b} set to ${v}`;if(a==='psi')return b==='cur'?`PSI points now ${v}`:`PSI set to ${v}`;if(a==='skills')return `${b} set to ${v}`;if(a==='talents')return `${b} set to ${v}`;
 if(a==='careers')return `Career ${f} set to ${v}`;if(a==='assoc'&&f==='co')return v?`Linked a ${(cbGet(SHV.tab).sh.assoc[b]||{}).type||'Contact'} to ${((DB.contacts||[]).find(x=>x.id===v)||{}).name||'a contact'}`:'Unlinked a contact';if(a==='assoc')return f==='who'?`Who the ${(cbGet(SHV.tab).sh.assoc[b]||{}).type||'Contact'} is: ${v}`:`Changed to ${v}`;if(a==='holdings')return `Holding ${f} set to ${v}`;if(a==='pics')return `Picture caption: ${v}`;if(a==='gear')return 'Gear changed';if(a==='pic')return 'New portrait';return 'Changed '+path.join(' ')}
