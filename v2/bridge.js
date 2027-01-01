/* Roll20 bridge (hub side).
   - Crew stats: each character's characteristics and skills, sent from the Roll20 sheet or typed in GM Settings.
   - Roll menus: every hub roll picks a crew member and the skill and characteristic they use.
   - Outbox: messages and sheet commands for the GM's Roll20 tab. Inbox: what the sheets report back.
   The Roll20 side is a userscript in the GM's browser. It talks to this page with postMessage. */

/* ---------- characteristics and skills ---------- */
const CHS=['STR','DEX','END','INT','EDU','SOC','PSI'];
const CH_NAME={STR:'Strength',DEX:'Dexterity',END:'Endurance',INT:'Intellect',EDU:'Education',SOC:'Social Standing',PSI:'Psionic Strength'};
const chDM=v=>v<=0?-3:Math.min(3,Math.floor(v/3)-2);
const sgn=n=>(n>=0?'+':'−')+Math.abs(n);
const pSt=p=>p&&p.st&&p.st.c?p.st:null;
function pChar(p,c){const s=pSt(p),x=s&&s.c[c];if(!x)return null;const b=+x.b||0,i=Math.max(0,+x.i||0),cur=b-i;return {b,i,cur,dm:chDM(cur)+(+x.a||0)}}
const pInjuries=p=>{const s=pSt(p);return s?CHS.filter(c=>s.c[c]&&+s.c[c].i>0).map(c=>({c,i:+s.c[c].i})):[]};
const normSk=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,'');
/* level in a skill, or null if untrained. A speciality the character lacks counts as level 0 when they have the skill. */
function pSkill(p,skill,spec){const s=pSt(p);if(!s)return null;const k=normSk(skill),rows=(s.sk||[]).filter(x=>normSk(x.s)===k);if(!rows.length)return null;
 const base=rows.find(x=>!x.sp);if(!spec){const sp=rows.filter(x=>x.sp);return Math.max(base?+base.l||0:0,...sp.map(x=>+x.l||0))}
 const want=normSk(spec),hit=rows.find(x=>x.sp&&(normSk(x.sp).includes(want)||want.includes(normSk(x.sp))));return hit?+hit.l||0:0}
const pJoat=p=>Math.max(0,pSkill(p,'Jack-of-all-Trades')||0);

/* which skill and characteristic each hub roll uses. GM Settings can change these. */
const ROLL_DEFAULTS={
 astro:['Astrogation','Astrogation + EDU|INT'],
 scoop:['Fuel scooping','Pilot (spacecraft) + DEX'],
 sweep:['Sensor sweep','Electronics (sensors) + INT|EDU'],
 scan:['Survey from orbit','Electronics (sensors) + INT|EDU'],
 food:['Hunting and foraging','Survival + END|INT'],
 ore:['Mining','Profession (belter) + EDU|INT; Science (planetology) + EDU|INT'],
 water:['Collecting water','Mechanic + EDU|INT; Engineer + EDU|INT'],
 repair:['Repairs','Engineer + INT|EDU; Mechanic + INT|EDU'],
 study:['Personal study','EDU'],
 broker:['Trade (legal market)','Broker + INT; SOC'],
 street:['Trade (underground)','Streetwise + INT; SOC'],
 haggle:['Shop haggling','Broker + INT|SOC; Persuade + INT|SOC'],
 bmkt:['Finding a black market','Streetwise + INT|SOC'],
 init:['Ship initiative','Pilot (spacecraft) + DEX'],
 tactics:['Tactics (ship combat)','Tactics (naval) + INT'],
 lead:['Leadership','Leadership + SOC'],
 gunner:['Ship attack','Gunner (turret) + DEX'],
 ortillery:['Ortillery','Gunner (ortillery) + DEX'],
 screen:['Point defence and sandcasters','Gunner (screen) + DEX'],
 aid:['Aid gunners','Pilot (spacecraft) + DEX'],
 lock:['Sensor lock and electronic warfare','Electronics (sensors) + INT|EDU'],
 ew:['Electronic warfare','Electronics (sensors) + INT|EDU; Electronics (comms) + INT|EDU'],
 engm:['Overload drive','Engineer (manoeuvre drive) + INT|EDU'],
 engp:['Power plant and shields','Engineer (power plant) + INT|EDU'],
 engj:['Jump drive','Engineer (jump drive) + INT|EDU'],
 engs:['Boost shields','Engineer (power plant) + INT|EDU'],
 dplan:['Plan the drop','Electronics (computers) + INT|EDU'],
 dland:['Drop pod landing','Pilot (small craft) + DEX; Athletics (dexterity) + DEX'],
 custom:['Other roll','Recon + INT']};
function rollDef(key){const raw=(DB.set.rollDefs||{})[key]??(ROLL_DEFAULTS[key]||['',''])[1];
 return String(raw).split(';').map(t=>t.trim()).filter(Boolean).map(t=>{const m=/^(.+?)\s*\+\s*([A-Z|\/ ,]+)$/.exec(t);if(m){const sk=/^(.+?)\s*\((.+)\)\s*$/.exec(m[1]);return {s:(sk?sk[1]:m[1]).trim(),sp:sk?sk[2].trim():'',ch:m[2].split(/[|\/ ,]+/).filter(c=>CHS.includes(c))}}
  const ch=t.toUpperCase().split(/[|\/ ,]+/).filter(c=>CHS.includes(c));return ch.length?{s:'',sp:'',ch}:null}).filter(Boolean)}
/* every way character p can make roll key, best first */
function rollOpts(p,key){const out=[],seen=new Set();
 for(const o of rollDef(key))for(const c of o.ch){const C=pChar(p,c),cdm=C?C.dm:0,id=o.s+'|'+o.sp+'|'+c;if(seen.has(id))continue;seen.add(id);
  if(!o.s){out.push({id,dm:cdm,label:`${c} ${sgn(cdm)}`});continue}
  const lvl=pSkill(p,o.s,o.sp),un=Math.min(0,-3+pJoat(p)),sdm=lvl==null?un:lvl,name=o.s+(o.sp?' ('+o.sp+')':'');
  out.push({id,dm:sdm+cdm,un:lvl==null,label:`${name} ${lvl==null?`untrained ${sgn(un)}`:lvl} + ${c} ${sgn(cdm)} = ${sgn(sdm+cdm)}`})}
 return out.sort((a,b)=>b.dm-a.dm||(a.un?1:0)-(b.un?1:0))}

/* roll menus: state is kept per browser */
let RP={};try{RP=JSON.parse(localStorage.getItem('hub-rollpick'))||{}}catch(e){RP={}}
const saveRP=()=>{try{localStorage.setItem('hub-rollpick',JSON.stringify(RP))}catch(e){}};
const rpOf=key=>RP[key]||(RP[key]={who:'',opt:'',x:0});
function pickGet(key,fixed){const r=rpOf(key),who=fixed!=null?String(fixed):r.who,p=who!==''?DB.players[+who]:null,x=Math.round(+r.x||0);
 if(!p){const d=rollDef(key),cOnly=d.length&&d.every(o=>!o.s);return {dm:(cOnly?0:-3)+x,x,who:null,p:null,label:cOnly?'no characteristic DM':'untrained −3',desc:(cOnly?'no roller picked':'untrained −3')+(x?', extra '+sgn(x):'')}}
 const opts=rollOpts(p,key),o=opts.find(z=>z.id===r.opt&&fixed==null)||opts[0];const base=o?o.dm:-3;
 return {dm:base+x,x,who:+who,p,label:o?o.label:'untrained −3',desc:`${p.name}: ${o?o.label:'untrained −3'}${x?', extra '+sgn(x):''}`}}
function pickHTML(key,dis,fixed){const r=rpOf(key),G=pickGet(key,fixed),d=dis?'disabled':'',p=G.p;
 const opts=p?rollOpts(p,key):[],noSt=p&&!pSt(p);
 return `<div class="rpick" data-rk="${key}">${fixed==null?`<label class="f">Roller<select data-rp="who" ${d}><option value="">No one picked (${rollDef(key).every(o=>!o.s)?'no DM':'untrained −3'})</option>${DB.players.map((q,i)=>`<option value="${i}" ${String(i)===r.who?'selected':''}>${esc(q.name)}${pInjuries(q).length?' (injured)':''}</option>`).join('')}</select></label>`:''}
  ${p?`<label class="f grow">Using<select data-rp="opt" ${d}>${opts.map(o=>`<option value="${esc(o.id)}" ${o.id===(r.opt&&fixed==null?r.opt:'')?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`:''}
  <label class="f">Extra DM<input type="number" step="1" min="-12" max="12" value="${Math.round(+r.x||0)}" data-rp="x" style="width:70px" ${d}></label>
  <span class="rptot">DM ${sgn(G.dm)}</span>${noSt?'<span class="muted small">No stats for this character yet: send them from the sheet or type them in GM Settings.</span>':''}${p&&pInjuries(p).length?`<span class="bad small">Injured: ${pInjuries(p).map(z=>z.c+' −'+z.i).join(', ')}</span>`:''}</div>`}
document.addEventListener('change',e=>{const el=e.target.closest('[data-rp]');if(!el)return;const box=el.closest('[data-rk]');if(!box)return;const r=rpOf(box.dataset.rk),f=el.dataset.rp;
 if(f==='who'){r.who=el.value;r.opt=''}else if(f==='opt')r.opt=el.value;else r.x=Math.max(-12,Math.min(12,Math.round(+el.value||0)));saveRP();render()});
/* returns the pick, or null if the user stops to heal an injured roller first */
async function pickCheck(key,fixed){const G=pickGet(key,fixed);if(G.p){const inj=pInjuries(G.p);if(inj.length&&!await confirmDlg('Injured roller',`${G.p.name} has damaged characteristics (${inj.map(z=>CH_NAME[z.c]+' −'+z.i).join(', ')}). The DM uses the damaged values. If they have healed, heal them on the Crew page first.`,'Roll anyway'))return null}return G}
const rollLine=(a,b,G)=>`2D6 ${a+b} ${G.dm>=0?'+':'−'} ${Math.abs(G.dm)} = ${a+b+G.dm} (${G.desc})`;

/* damage to characteristics: Endurance first. Once Endurance is gone, the player chooses how the rest splits
   between Strength and Dexterity (the GM enters their choice). Anything one cannot take goes to the other. */
async function applyDamage(i,amount,why){const p=DB.players[i];if(!p||!(amount>0))return '';const s=pSt(p);if(!s)return `${p.name} takes ${amount} damage (no stats on the hub)`;
 const took={};let left=amount;const E=pChar(p,'END');if(E){const n=Math.min(left,E.cur);if(n>0){s.c.END.i=(+s.c.END.i||0)+n;took.END=n;left-=n}}
 if(left>0){const S=pChar(p,'STR'),D=pChar(p,'DEX'),sc=S?S.cur:0,dc=D?D.cur:0;let toS=0;
  const pref=p.dmgPref==='STR'||p.dmgPref==='DEX'?p.dmgPref:'';
  if(sc>0&&dc>0&&pref)toS=pref==='STR'?left:0;
  else if(sc>0&&dc>0){const v=await dialog('Endurance is gone',`<p>${esc(p.name)} has <b>${left}</b> more damage${why?' ('+esc(why)+')':''} after Endurance. The player chooses how it splits.</p>
    <div class="row"><label class="f">To Strength (now ${sc})<input id="dmgS" type="number" min="0" max="${left}" step="1" value="${left}" oninput="document.getElementById('dmgD').value=Math.max(0,${left}-(Math.round(+this.value)||0))"></label><label class="f">To Dexterity (now ${dc})<input id="dmgD" type="number" min="0" max="${left}" step="1" value="0" readonly tabindex="-1"></label></div>
    <p class="muted small">Type the Strength share; Dexterity takes the rest. More than a characteristic has spills into the other.</p>`,[{label:'All to Dexterity',cls:'alt',value:0},{label:'Apply',value:()=>Math.max(0,Math.min(left,Math.round(+$('dmgS').value||0)))}]);
   if(v==null){for(const c of Object.keys(took))r20Cmd(i,{a:'injury',char:c,amount:took[c],why});return `${p.name} takes ${amount} damage${why?' ('+why+')':''}: ${Object.keys(took).map(c=>c+' −'+took[c]).join(', ')||'none yet'}; ${left} more still to place on Strength or Dexterity (use Apply damage on the Crew page)`}
   toS=v}else toS=sc>0?left:0;
  let toD=left-toS;if(toS>sc){toD+=toS-sc;toS=sc}if(toD>dc){const spill=Math.min(toD-dc,sc-toS);toS+=spill;toD-=spill}toD=Math.min(toD,dc);
  if(toS>0){s.c.STR.i=(+s.c.STR.i||0)+toS;took.STR=toS}if(toD>0){s.c.DEX.i=(+s.c.DEX.i||0)+toD;took.DEX=toD}left-=toS+toD}
 for(const c of Object.keys(took))r20Cmd(i,{a:'injury',char:c,amount:took[c],why});
 return `${p.name} takes ${amount} damage${why?' ('+why+')':''}: ${Object.keys(took).map(c=>c+' −'+took[c]).join(', ')||'no characteristic left to lose'}${left>0&&Object.keys(took).length?', '+left+' more than they had':''}`}
function healPlayer(i){const p=DB.players[i],s=pSt(p);if(!s||!pInjuries(p).length)return false;CHS.forEach(c=>{if(s.c[c])s.c[c].i=0});r20Cmd(i,{a:'heal'});return true}

/* ---------- Crew page ---------- */
/* quick health: the physical characteristics of everyone, at a glance */
function crewHealthHTML(){const E=can('crewDamage');return `<div class="crewhealth">${DB.players.map((p,i)=>{const s=pSt(p),inj=pInjuries(p),c=typeof cbGet==='function'&&cbGet(p.id);
 return `<div class="hcard ${inj.length?'hot':''}"><button class="hname" data-act="crewSheet" data-id="${esc(p.id)}" title="Open ${esc(p.name)}'s full sheet">${okPic(p.pic)?`<img src="${esc(p.pic)}" alt="">`:''}<span><b>${esc(p.name)}</b><small>${esc(p.player||'')}${c&&c.sh?'':' \u00b7 no hub sheet yet'}</small></span></button>
  ${s?`<div class="hbars">${['STR','DEX','END'].map(k=>{const C=pChar(p,k);if(!C)return '';const pc=C.b?Math.max(0,Math.round(100*C.cur/C.b)):0;return `<div class="hbar ${pc<=33?'low':pc<100?'mid':''}" title="${CH_NAME[k]} ${C.cur} of ${C.b}"><small>${k}</small><span><i style="width:${pc}%"></i></span><b>${C.cur}${C.i?`<em>/${C.b}</em>`:''}</b></div>`}).join('')}</div>`:'<span class="muted small">No stats yet</span>'}
  ${s&&E?`<div class="hacts"><button class="btn small alt" data-act="hurt" data-i="${i}">Damage</button><button class="btn small" data-act="heal" data-i="${i}" ${inj.length?'':'disabled'}>Heal</button></div>`:''}${s?dmgPrefHTML(p):''}</div>`}).join('')}</div>`}
/* options per character: where damage goes once Endurance is gone (asked each time, or always STR or DEX) */
const dmgPrefCan=p=>!!p&&(gm()||can('crewDamage')||p.id===(typeof cbMyId==='function'?cbMyId():null));
function dmgPrefHTML(p){const ok=dmgPrefCan(p),v=p.dmgPref||'';return `<details class="hopts"><summary>Options${v?` <span class="muted small">\u00b7 after END: ${v}</span>`:''}</summary><label class="f">After Endurance, damage goes to<select data-on="dmgPref" data-id="${esc(p.id)}" ${ok?'':'disabled'}><option value="" ${v?'':'selected'}>Ask each time</option><option value="STR" ${v==='STR'?'selected':''}>Strength</option><option value="DEX" ${v==='DEX'?'selected':''}>Dexterity</option></select></label><p class="muted small">If that one runs out, the rest spills into the other.</p></details>`}
function setDmgPref(el){const p=DB.players.find(x=>x.id===el.dataset.id);if(!dmgPrefCan(p))return;p.dmgPref=el.value||'';r20Mute++;try{commit(`${p.name}: damage after Endurance goes to ${el.value==='STR'?'Strength':el.value==='DEX'?'Dexterity':'whichever they choose each time'}`)}finally{r20Mute--}}
const crewSec=(id,title,sub,inner)=>`<details class="frame losec combosec" id="${id}" ${CREW_CLOSED.has(id)?'':'open'} data-crewsec="${id}"><summary class="ptitle">${title} <span class="muted small">${sub}</span><i class="chev"></i></summary><div class="losecbody">${inner}</div></details>`;
const CREW_CLOSED=new Set();
document.addEventListener('toggle',e=>{const d=e.target;if(d instanceof HTMLDetailsElement&&d.dataset.crewsec){if(d.open)CREW_CLOSED.delete(d.dataset.crewsec);else CREW_CLOSED.add(d.dataset.crewsec)}},true);
page('crewstats','Crew',()=>{const G=gm()||can('crewDamage'),E=can('crewDamage'),own=personalOwner(),P=DB.players[+own];
 view('crewstats',head('Crew','Health at a glance: Damage lowers the current value until healed. Tap a name for the full character sheet. Personal credits and lockers are below.',G?`<button class="btn" data-act="healAll" ${E&&DB.players.some(p=>pInjuries(p).length)?'':'disabled'}>Heal everyone</button>`:'')+crewHealthHTML()+
 crewSec('crewPersonal','Personal credits and lockers',P?esc(P.name)+' · '+money(P.credits):'',personalHTML()))},{acts:{...LOCKER_ACTS,
 dmgPref(el){setDmgPref(el)},
 crewSheet(b){if(typeof SHV!=='undefined'){SHV.tab=b.dataset.id;SHV.edit=false}go('sheets')},
 crewJump(b){const el=document.querySelectorAll('.view:not([hidden]) .crewcard')[+b.dataset.i];if(!el)return;const d=$('crewSheets');if(d)d.open=true;el.scrollIntoView({block:'center'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1200)},
 heal(b){if(!can('crewDamage'))return;const i=+b.dataset.i;if(healPlayer(i))commit(`${DB.players[i].name} healed: characteristic damage cleared`)},
 healAll(){if(!can('crewDamage'))return;const n=DB.players.map((p,i)=>healPlayer(i)?p.name:null).filter(Boolean);if(n.length)commit(`Healed ${n.join(', ')}: characteristic damage cleared`)},
 async hurt(b){if(!can('crewDamage'))return;const i=+b.dataset.i,p=DB.players[i];const v=await textDlg('Apply damage to '+p.name,'Damage (Endurance first, then Strength or Dexterity)','1','number');if(v==null)return;const n=Math.round(+v);if(!(n>0))return toast('Enter a positive whole number.');commit(await applyDamage(i,n,gm()?'GM':'applied by '+((me()&&me().name)||'a player')))}}});

/* ---------- messages to Roll20 ---------- */
const R20_TYPES=[['travel','Travel and journeys','all'],['survey','Sweeps, surveys and gathering','all'],['ship','Ship status, repairs and crits','all'],['rolls','Other hub rolls','all'],['money','Credits, pay and lockers','all'],['trade','Trade','all'],['shops','Shops and purchases','all'],['salvage','Salvage','all'],['missions','Missions','all'],['study','Personal study','all'],['builder','Character builder rolls','all'],['intel','Intelligence and contacts','gm'],['encounters','Encounters','gm'],['lore','Lore and pictures you show','all'],['other','Everything else','off']];
const R20_PAGE={shiprolls:'rolls',travel:'travel',chart:'travel',sysview:'survey',loadout:'ship',hull:'ship',fuel:'ship',overview:'ship',stores:'money',lockers:'money',treasury:'money',pay:'money',cargo:'money',trade:'trade',salvage:'salvage',missions:'missions',studies:'study',intelligence:'intel',intel:'intel',contacts:'intel',encounters:'encounters',crewstats:'ship'};
const r20Aud=ty=>((DB.set.r20aud||{})[ty])||(R20_TYPES.find(t=>t[0]===ty)||[0,0,'off'])[2];
const r20On=()=>!!DB.set.r20on;
const R20LIVE=()=>{const r=DB.r20&&typeof DB.r20==='object'?DB.r20:(DB.r20={});r.out=Array.isArray(r.out)?r.out:[];r.cr=r.cr||{};r.cs=r.cs||null;return r};
let R20LOCAL=[];try{R20LOCAL=JSON.parse(localStorage.getItem('hub-r20-local'))||[]}catch(e){}
const saveLocal=()=>{try{localStorage.setItem('hub-r20-local',JSON.stringify(R20LOCAL.slice(-150)))}catch(e){}};
/* queue one outbox item. GM-only items from the GM stay in this browser, so players never receive them. */
function r20Queue(it){if(!r20On())return;it={id:uid(),at:Date.now(),day:DB.calendar.day,...it};if(it.gm&&gm()){R20LOCAL.push(it);saveLocal()}else{const r=R20LIVE();r.out.push(it);if(r.out.length>60)r.out=r.out.slice(-60)}setTimeout(r20Flush,0)}
function r20Say(ty,title,text,opt={}){const a=opt.secret?'gm':r20Aud(ty);if(a==='off'&&!opt.force)return;r20Queue({k:'chat',ty,title:String(title).slice(0,120),text:String(text).slice(0,1500),gm:opt.pub?false:(a==='gm'||!!opt.gm),img:opt.img||'',roll:opt.roll||null})}
/* a command for a character sheet's hidden From hub button */
function r20Cmd(target,data){if(!r20On())return;const ship=target==='ship',p=ship?null:DB.players[+target],name=ship?(DB.set.r20ship||''):(p&&(p.r20||p.name))||'';if(!name)return;
 r20Queue({k:'cmd',ty:ship?'ship':'sheet',to:name,pi:ship?null:+target,title:ship?'Ship sheet':p.name,text:r20Desc(data),data:{id:uid(),...data},gm:true})}
function r20Desc(d){return d.a==='credits'?`Credits ${d.change>=0?'+':'−'}${Math.abs(d.change).toLocaleString('en-US')} (was ${(+d.was||0).toLocaleString('en-US')})${d.reason?': '+d.reason:''}`:d.a==='additem'?`Add ${d.item.qty>1?d.item.qty+' × ':''}${d.item.name}`:d.a==='stored'?`Confirm ${d.name} stored`:d.a==='unstore'?`Return ${d.name}`:d.a==='study'?`Study ${d.skill||'none'}: ${d.periods} periods, ${d.weeks} weeks${d.raise?`, ${d.raise} to ${d.level}`:''}`:d.a==='injury'?`${d.char} −${d.amount}`:d.a==='heal'?'Heal characteristic damage':d.a==='hull'?`Hull ${d.now}`:d.a==='shield'?`Shields ${d.now}`:d.a==='crit'?`${d.loc} Severity ${d.sev}`:d.a==='fill'?'Fill the character sheet from the hub':d.a==='cond'?`${d.on?'Condition':'Remove condition'} ${d.name}`:d.a}
/* ...the chat command the userscript sends: the sheet decodes the data in its fromhub worker */
const kdata=o=>'KDATA'+btoa(unescape(encodeURIComponent(JSON.stringify(o))));
/* every outbox item goes to Roll20 as one "!hub KDATA…" line; the HubBridge mod does the rest and confirms it */
const r20To=it=>{const p=it.pi!=null&&DB.players[it.pi];return p?(p.r20||p.name):it.ty==='ship'?(DB.set.r20ship||it.to):it.to};
const r20CmdText=it=>'!hub '+kdata(it.k==='cmd'?{v:1,...it.data,id:it.id,to:r20To(it)}:{v:1,a:'chat',id:it.id,title:it.title,text:it.text,gm:!!it.gm,img:it.img||'',...(it.roll?{roll:it.roll}:{})});
let R20ACK={};try{R20ACK=JSON.parse(localStorage.getItem('hub-r20-ack'))||{}}catch(e){}
const saveAck=()=>{try{const k=Object.keys(R20ACK).sort((a,b)=>R20ACK[a].at-R20ACK[b].at).slice(-400),o={};k.forEach(x=>o[x]=R20ACK[x]);R20ACK=o;localStorage.setItem('hub-r20-ack',JSON.stringify(o))}catch(e){}};

/* every hub action that writes a history line also goes to Roll20 chat, by the page it came from */
let r20Mute=0;
/* only changes someone just made go to chat: the hub's own tidy-ups when it loads stay quiet */
let r20UserAt=0;['click','change','keydown','pointerdown'].forEach(ev=>addEventListener(ev,()=>{r20UserAt=Date.now()},true));
const _commitBase=commit;
commit=function(text,secret){try{if(r20On()){r20Diff();if(text&&!r20Mute&&Date.now()-r20UserAt<15000){const ty=current==='crewstats'&&/credits|locker|stored|transferred|removed|edited/i.test(text)?'money':R20_PAGE[current]||'other';{const rc=rollCard(text);r20Say(ty,rc?rc.title:(PAGES[current]||{}).label||'Hub',rc?rc.lines.join('\n'):text,{secret,roll:rc?rc.roll:null})}}}}catch(e){console.error(e)}return _commitBase(text,secret)};
/* credits, Hull and critical hits changed on the hub are sent to the sheets */
function r20Diff(){const r=R20LIVE();
 DB.players.forEach((p,i)=>{const k=p.id||String(i),was=r.cr[k];if(was===undefined){r.cr[k]=p.credits;return}if(was!==p.credits){r20Cmd(i,{a:'credits',was,change:p.credits-was,reason:'Campaign hub'});r.cr[k]=p.credits}});
 r.sd=r.sd||{};DB.players.forEach((p,i)=>{const k=p.id||String(i),cur={skill:p.skill,level:p.level,periods:p.periods,weeks:p.weeks},was=r.sd[k];r.sd[k]=cur;if(!was||JSON.stringify(was)===JSON.stringify(cur))return;
  const m=/^(.+?)(?:\s*\((.+)\))?$/.exec((p.skill||'').trim())||[];r20Cmd(i,{a:'study',skill:p.skill,weeks:p.weeks,periods:p.periods})});
 const now={hull:DB.hull,sh:+DB.shield||0,c:{}};CRITS().forEach(c=>{now.c[critLoc(c.loc).name]=c.sev});
 if(DB.combat&&DB.combat.ships&&DB.combat.ships.some(x=>x.r20k))R20.dep=DB.combat.id;
 if(R20.dep&&(!DB.combat||DB.combat.id!==R20.dep)){r20Queue({k:'cmd',ty:'ship',to:'',title:'Encounter',text:'Encounter over: clear its ships from the map',data:{a:'release'},gm:true});R20.dep=null;try{localStorage.removeItem('hub-r20-dep')}catch(e){}}
 if(!r.cs){r.cs=now;return}
 if(DB.set.r20ship){if(r.cs.hull!==now.hull)r20Cmd('ship',{a:'hull',now:now.hull});if(r.cs.sh!==undefined&&r.cs.sh!==now.sh)r20Cmd('ship',{a:'shield',now:now.sh});
  new Set([...Object.keys(r.cs.c||{}),...Object.keys(now.c)]).forEach(n=>{const a=(r.cs.c||{})[n]||0,b=now.c[n]||0;if(a!==b)r20Cmd('ship',{a:'crit',loc:n,sev:b})})}
 r.cs=now}

/* ---------- the link to the GM's Roll20 tab ---------- */
const R20_ORIGIN=/^https:\/\/app\.roll20\.net$/;
const R20={win:null,origin:'',seen:0,sent:new Set(),at:{},dep:(()=>{try{return localStorage.getItem('hub-r20-dep')}catch(e){return null}})()};
try{JSON.parse(localStorage.getItem('hub-r20-sent')||'[]').forEach(x=>R20.sent.add(x))}catch(e){}
const saveSent=()=>{try{localStorage.setItem('hub-r20-sent',JSON.stringify([...R20.sent].slice(-400)))}catch(e){}};
function r20Pending(){const r=R20LIVE();return [...r.out,...R20LOCAL].filter(x=>!R20.sent.has(x.id)).sort((a,b)=>a.at-b.at)}
function r20Flush(){if(!gm()||!R20.win||!r20On())return;const list=r20Pending();if(!list.length)return;
 try{R20.win.postMessage({hub20:'out',msgs:list.map(x=>({id:x.id,cmd:r20Split(r20CmdText(x))}))},R20.origin)}catch(e){R20.win=null}}
/* Roll20 chat messages have a length limit: a long command goes as several "!hub part" lines the mod puts back together */
function r20Split(cmd){if(cmd.length<=1800)return cmd;const body=cmd.slice(5),pid=uid(),n=Math.ceil(body.length/1500),out=[];for(let k=0;k<n;k++)out.push(`!hub part ${pid} ${k+1} ${n} ${body.slice(k*1500,(k+1)*1500)}`);return out.join('\n')}
/* the hub answers Roll20 only once the campaign has loaded, so nothing from Roll20 is applied to half-loaded data */
const r20Loaded=()=>!(typeof online==='function'&&online()&&!(NET.lastSync>0));
addEventListener('message',e=>{if(!R20_ORIGIN.test(e.origin))return;const m=e.data;if(!m||typeof m!=='object')return;
 if(!r20Loaded()){if(m.hub20==='in'&&Array.isArray(m.msgs))R20WAIT.push(...m.msgs);return}
 if(m.hub20==='hello'){if(gm()&&!DB.set.r20on&&!DB.locked){DB.set.r20on=true;r20Mute++;try{commit('Roll20 bridge turned on: Roll20 linked to the hub')}finally{r20Mute--}toast('Roll20 linked: the bridge is now on.')}R20.win=e.source;R20.origin=e.origin;R20.seen=Date.now();try{e.source.postMessage({hub20:'ready',version:typeof APP_VERSION!=='undefined'?APP_VERSION:''},e.origin)}catch(x){}r20Flush();if(current==='roll20')render()}
 else if(m.hub20==='sent'&&Array.isArray(m.ids)){m.ids.forEach(id=>{R20.sent.add(String(id));R20.at[String(id)]=Date.now()});saveSent();R20.seen=Date.now();if(current==='roll20')render()}
 else if(m.hub20==='in'&&Array.isArray(m.msgs)){R20.seen=Date.now();r20InboxMany(m.msgs)}});
const R20WAIT=[];
setInterval(()=>{if(!r20Loaded())return;if(R20WAIT.length&&gm())r20InboxMany(R20WAIT.splice(0))},500);
if(window.opener){const hh=setInterval(()=>{if(!r20Loaded())return;clearInterval(hh);try{window.opener.postMessage({hub20:'hub-hello'},'https://app.roll20.net')}catch(e){}},500)}
setInterval(r20Flush,4000);

/* ---------- inbox: what the sheets report ---------- */
let R20IN=[];try{R20IN=JSON.parse(localStorage.getItem('hub-r20-in'))||[]}catch(e){}
const saveIn=()=>{try{localStorage.setItem('hub-r20-in',JSON.stringify(R20IN.slice(-400)))}catch(e){}};
/* names compare without case, spaces or punctuation, but keep their numbers: Traveller 1 is not Traveller 2 */
const r20Name=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const findPlayer=name=>{const n=r20Name(name);return DB.players.findIndex(p=>r20Name(p.r20||p.name)===n||r20Name(p.name)===n)};
function r20Inbox(m){if(!gm()||!m||!m.d||typeof m.d!=='object')return;const d=m.d;
 if(d.t==='batch'){r20InboxMany((Array.isArray(d.items)?d.items:[]).map(x=>({id:x.id,who:x.who,d:{at:x.at,...x.d}})));return}
 if(d.t==='ack'){R20ACK[String(d.id)]={ok:!!d.ok,note:String(d.what||''),at:Date.now()};saveAck();if(d.ok)r20Prune();
  if(d.ok&&d.a==='shipclass'){const s=shipById(d.cls);if(s){s.r20copies=+d.copies||s.r20copies;s.r20art=!!d.art;if(d.color)s.r20color=d.color;persist();if(current==='shipyard')render()}}
  if(d.a==='deploy'&&Array.isArray(d.assigned)&&DB.combat){d.assigned.forEach(a=>{const x=DB.combat.ships.find(y=>y.id===a.key);if(x){x.r20k=+a.k;if(typeof enemyFresh==='function')enemyFresh(x)}});if(d.colors&&typeof d.colors==='object')Object.keys(d.colors).forEach(k=>{const s=shipById(k);if(s&&d.colors[k])s.r20color=d.colors[k]});if(d.copies&&typeof d.copies==='object')Object.keys(d.copies).forEach(k=>{const s=shipById(k);if(s)s.r20copies=+d.copies[k]});if(d.assigned.length){R20.dep=DB.combat.id;try{localStorage.setItem('hub-r20-dep',R20.dep)}catch(e){}}persist();if(current==='encounters')render()}
  if(!d.ok&&d.a==='credits'&&d.have!=null)r20Inbox({id:'ackfix-'+d.id,who:d.to,d:{t:'credits',was:+d.have,change:0,now:+d.have,reason:'the sheet did not have the amount the hub expected'}});
  if(current==='roll20')render();return}
 const key=String(m.id||d.n||'');if(key){const old=R20IN.find(x=>x.mid===key);if(old&&old.st!=='ask')return;if(old)R20IN=R20IN.filter(x=>x!==old)}
 const it={id:uid(),mid:key,at:Date.now(),who:String(m.who||'').slice(0,80),d:m.d,st:'new',note:''};R20IN.push(it);saveIn();R20RUN=R20RUN.then(()=>r20Apply(it)).catch(e=>console.error(e))}
/* messages that arrive together (after a reconnect) are applied one at a time, in the order they were posted */
let R20RUN=Promise.resolve();
function r20InboxMany(list){list.map((m,i)=>({m,i})).sort((a,b)=>{const x=a.m&&a.m.d&&+a.m.d.at,y=b.m&&b.m.d&&+b.m.d.at;return x&&y&&x!==y?x-y:a.i-b.i}).forEach(o=>r20Inbox(o.m))}
/* ship messages older than a newer one already applied are skipped, so a late "reset" cannot wipe later hits */
let R20SHIP={};try{R20SHIP=JSON.parse(localStorage.getItem('hub-r20-shipat'))||{}}catch(e){}
const saveShipAt=()=>{try{localStorage.setItem('hub-r20-shipat',JSON.stringify(R20SHIP))}catch(e){}};
async function r20Apply(it){const d=it.d,done=(st,note)=>{it.st=st;it.note=note;saveIn();if(current==='roll20'||current==='crewstats')render()};
 if(d.t==='note')return done('ok','Message only');
 if(d.t==='art'){const s=shipById(d.cls);if(s){s.r20art=true;persist();if(current==='shipyard')render()}return done('ok','Token art set for '+(s?s.name:d.cls))}
 if(d.t==='enemy'){const c=DB.combat,x=c&&c.ships.find(y=>y.shipId===d.cls&&+y.r20k===+d.k);if(!x)return done('skip','That ship is not in the current encounter');const st=d.state==='fled'?'escaped':d.state==='destroyed'?'destroyed':'active';
  if(x.state!==st){x.state=st;r20Mute++;try{commit(`Roll20: ${x.name} ${x.r20k} ${st==='escaped'?'fled':st==='destroyed'?'destroyed':'back in the fight'}`)}finally{r20Mute--}}return done('ok',`${x.name} ${x.r20k}: ${d.state}`)}
 const shipMsg=['crit','crit6','critclear','hull','shield'].includes(d.t);
 if(d.t==='enemyhull'&&typeof enemyFromSheet==='function'){const c=DB.combat,x=c&&c.ships.find(y=>y.shipId===d.cls&&+y.r20k===+d.k);if(!x)return done('skip','That ship is not in the current encounter');return enemyFromSheet(x,d,done)}
 if(shipMsg&&typeof enemyBySheet==='function'&&(!DB.set.r20ship||r20Name(it.who)!==r20Name(DB.set.r20ship))){const x=enemyBySheet(it.who);if(x)return enemyFromSheet(x,d,done)}
 if(shipMsg){if(!DB.set.r20ship||r20Name(it.who)!==r20Name(DB.set.r20ship))return done('skip','Not your ship sheet ('+(DB.set.r20ship?'set to '+DB.set.r20ship:'set the ship sheet name in GM Settings')+')');
  const r=R20LIVE();r20Mute++;try{
   if(d.t==='hull'){const t=+d.at||Date.now();if(t<(R20SHIP.hull||0))return done('skip','Older than a Hull change already applied');R20SHIP.hull=t;saveShipAt();if(+d.max>0&&+d.max!==DB.set.hullMax)DB.set.hullMax=Math.round(+d.max);const v=Math.max(0,Math.min(DB.set.hullMax,Math.round(+d.now)));DB.hull=v;
   /* crossing 10% bands of Hull: the hub rolls the Severity 1 critical hits and sends them to the ship sheet */
   const before={hull:v,sh:+DB.shield||0,c:{}};CRITS().forEach(c=>{before.c[critLoc(c.loc).name]=c.sev});
   const hits=[];for(let k=0;k<Math.min(10,Math.max(0,+d.crits||0));k++){const{r,L}=critRollLoc();if(L)hits.push(`2D ${r}: ${critHit(L.id,1)}`)}
   r.cs=hits.length?before:null;commit(`Roll20: Hull now ${v} / ${DB.set.hullMax}`+(hits.length?`. ${hits.length} critical hit${hits.length>1?'s':''} rolled: ${hits.join('; ')}`:''));return done('ok','Hull set to '+v+(hits.length?`, ${hits.length} crit${hits.length>1?'s':''} rolled`:''))}
   if(d.t==='shield'){const t=+d.at||Date.now();if(t<(R20SHIP.shield||0))return done('skip','Older than a shield change already applied');R20SHIP.shield=t;saveShipAt();if(+d.max>=0&&d.max!=null&&+d.max!==shieldMax())DB.set.shieldMax=Math.round(+d.max);const v=Math.max(0,Math.round(+d.now));DB.shield=v;r.cs=null;commit(`Roll20: shields now ${v} / ${shieldMax()}`);return done('ok','Shields set to '+v)}
   if(d.t==='critclear'){const t=+d.at||Date.now();if(t<(R20SHIP.clear||0))return done('skip','Older than a reset already applied');R20SHIP.clear=t;saveShipAt();const keep=CRITS().filter(c=>(c.r20at||0)>t);DB.crits=keep;r.cs=null;commit('Roll20: critical hits cleared'+(keep.length?` (${keep.length} rolled after the reset kept)`:''));return done('ok','Critical hits cleared')}
   const L=critTable().find(c=>normSk(c.name)===normSk(d.loc)||normSk(c.id)===normSk(d.loc));if(!L)return done('warn','Unknown location '+d.loc);
   if(d.t==='crit6'){commit(`Roll20: ${L.name} hit again at Severity 6: 6D extra damage rolled in Roll20`);return done('ok','Logged')}
   {const t=+d.at||Date.now();if(t<(R20SHIP.clear||0))return done('skip','Rolled before a later reset');setCritSev(L.id,Math.max(1,Math.min(6,+d.sev||1)));const c=CRITS().find(x=>x.loc===L.id);if(c)c.r20at=t}r.cs=null;commit(`Roll20: critical hit, ${L.name} Severity ${d.sev}: ${critEffect(L.id,+d.sev)}`);return done('ok',L.name+' Severity '+d.sev)}finally{r20Mute--}}
 if(d.t==='vcrits'||d.t==='vinv'){const x=typeof vehList==='function'&&vehList().find(v=>v.id===d.vid);if(!x)return done('warn','No hub vehicle for that sheet (it may have been removed)');
  if(d.t==='vcrits'){const L=(Array.isArray(d.crits)?d.crits:[]).filter(c=>VCRIT_LOCS.includes(c.loc)).map(c=>({loc:c.loc,sev:Math.max(1,Math.min(6,Math.round(+c.sev||1))),detail:String(c.detail||'').slice(0,300)})),was=vehHull(x);
   r20Mute++;try{x.crits=L;if(d.hull!=null)x.hull=Math.max(0,Math.min(vehMax(x)||+d.hull,Math.round(+d.hull)));commit(`${x.name}: critical hits from Roll20 (${L.length})${d.note?': '+String(d.note).slice(0,300):''}${d.hull!=null?`. Hull ${was} \u2192 ${x.hull}`:''}`)}finally{r20Mute--}return done('ok',x.name+': '+L.length+' critical hits')}
  let fresh=false;const L=(Array.isArray(d.items)?d.items:[]).filter(i=>String(i.name||'').trim()).map(i=>{const id=i.hid&&vehInv(x).some(y=>y.id===i.hid)?i.hid:(fresh=true,uid());return {id,name:String(i.name).slice(0,80),qty:Math.max(0,Math.round(+i.qty||0)),kg:Math.max(0,+i.kg||0)}});
  r20Mute++;try{x.inv=L;commit(`${x.name}: inventory from Roll20 (${L.length} items)`)}finally{r20Mute--}if(fresh)vehInvOut(x);return done('ok',x.name+': '+L.length+' inventory items')}
 if(d.t==='vhull'){const x=typeof vehList==='function'&&vehList().find(v=>v.id===d.vid);if(!x)return done('warn','No hub vehicle for that sheet (it may have been removed)');
  const h=Math.max(0,Math.round(+d.hull||0)),m=Math.max(0,Math.round(+d.max||0)),was=vehHull(x);if(h===was&&(!m||m===vehMax(x)))return done('ok','Already up to date');
  r20Mute++;try{if(m&&m!==vehMax(x))x.hullMax=m;x.hull=Math.min(h,vehMax(x)||h);commit(`${x.name}: Hull ${was} \u2192 ${x.hull} (from Roll20)${x.hull===0?' (wrecked)':''}`)}finally{r20Mute--}return done('ok',x.name+' Hull '+x.hull)}
 let i=findPlayer(it.who);
 if(i<0&&it.who){const pick=await dialog('Which character is this?',`<p>A Roll20 sheet called <b>${esc(it.who)}</b> sent ${esc(d.t==='stats'?'its stats':d.t==='store'?'an item to store':d.t==='credits'?'a credits change':'a message')}, but no hub character is linked to that name.</p><label class="f">Hub character<select id="r20Link">${DB.players.map((q,k)=>`<option value="${k}">${esc(q.name)}${q.player?' ('+esc(q.player)+')':''}${q.r20?' · now linked to '+esc(q.r20):''}</option>`).join('')}</select></label><p class="muted small">The hub remembers this, so later messages from ${esc(it.who)} go straight to that character.</p>`,[{label:'Decide later',cls:'alt',value:null},{label:'Link and apply',value:()=>+$('r20Link').value}]);
  if(pick!=null&&DB.players[pick]){DB.players[pick].r20=it.who;i=pick;r20Mute++;try{commit(`Linked Roll20 character ${it.who} to ${DB.players[pick].name}`)}finally{r20Mute--}
   setTimeout(()=>R20IN.filter(x=>x!==it&&x.st==='ask'&&r20Name(x.who)===r20Name(it.who)).forEach(r20Apply),300)}}
 const p=DB.players[i];if(p&&it.who&&r20Name(p.r20||'')!==r20Name(it.who))p.r20=it.who;   // answer the sheet by the name it really has
 if(!p)return done('ask','No hub character is linked to the Roll20 sheet '+it.who+'. Press Apply to choose one.');
 if(d.t==='stats'&&typeof shHas==='function'&&shHas(p.id))return done('skip','Not used: '+p.name+' has a hub character sheet, which is the master copy');
 if(d.t==='stats'){const c={};CHS.forEach(k=>{const x=(d.chars||{})[k];if(x)c[k]={b:+x.base||0,i:Math.max(0,-(+x.inj||0)),a:(+x.dm||0)-chDM((+x.cur||0))}});
  p.st={c,sk:(d.skills||[]).map(x=>({s:String(x.s||'').slice(0,40),sp:String(x.sp||'').slice(0,40),l:+x.lvl||0})).filter(x=>x.s),sp:String(d.species||'').slice(0,40),car:String(d.career||'').slice(0,40),rank:String(d.rank||'').slice(0,20),at:new Date().toISOString(),src:'sheet'};
  r20Mute++;try{commit(`${p.name}'s stats updated from Roll20`)}finally{r20Mute--}return done('ok','Stats saved')}
 /* damage taken or healed on the sheet or token: the sheet's injury box is negative, the hub keeps damage as a positive number */
 if(d.t==='injury'){const s=pSt(p);if(!s)return done('warn','No stats on the hub yet: press Send to hub on the sheet first');const ch=[];
  Object.keys(d.chars||{}).forEach(k=>{const x=d.chars[k];if(!s.c[k]||!x)return;const i=Math.max(0,-(+x.inj||0));if(i!==(+s.c[k].i||0)){ch.push(`${k} ${i?'−'+i:'healed'}`);s.c[k].i=i}});
  if(!ch.length)return done('ok','Already up to date');r20Mute++;try{commit(`Roll20: ${p.name}'s damage now ${ch.join(', ')}`)}finally{r20Mute--}return done('ok',ch.join(', '))}
 /* the Roll20 sheet changed (a player edited it there): the hub sheet takes its values */
 if(d.t==='sheet'){const c=typeof cbGet==='function'&&cbGet(p.id);if(!c||!c.sh)return done('skip','No hub character sheet for '+p.name);if(!d.filled){shPushNow(c.id);return done('ok','That Roll20 sheet was not filled from the hub yet, so the hub sheet was sent to it')}
  const r=shApplySnap(c,d);return done('ok',r)}
 /* a condition added or removed on the Roll20 sheet */
 if(d.t==='cond'){const c=typeof cbGet==='function'&&cbGet(p.id);if(!c||!c.sh)return done('skip','No hub character sheet for '+p.name);const n=String(d.name||'').slice(0,30);if(!n)return done('skip','No condition named');
  const has=(c.sh.conds||[]).includes(n);if(has===!!d.on)return done('ok','Already up to date');r20Mute++;try{shCondSet(c,n,!!d.on)}finally{r20Mute--}return done('ok',(d.on?'Condition: ':'Condition removed: ')+n)}
 if(d.t==='attach'){const c=typeof cbGet==='function'&&cbGet(p.id);if(!c||!c.sh)return done('skip','No hub character sheet for '+p.name);const L=(c.sh.gear||[]).slice();
  let k=d.hid?L.findIndex(g=>g.id===d.hid):-1;if(k<0)k=L.findIndex(g=>g.type==='weapon'&&String(g.name||'').toLowerCase()===String(d.name||'').toLowerCase());if(k<0)return done('warn','No weapon called '+(d.name||'?')+' on the hub sheet');
  const pick=(key,list)=>SH_ATT[list].some(x=>x[0]===d[key])?d[key]:undefined,g={...L[k]},att={...(shG(g).att)};for(const [key,list] of [['sight','sight'],['muzzle','muzzle'],['under','under'],['mag','mag']]){const v=pick(key,list);if(v)att[key]=v}
  const wc=pick('wclass','wclass');L[k]={...g,att,...(wc?{wclass:wc}:{})};if(JSON.stringify(shG(L[k]))===JSON.stringify(shG(g)))return done('ok','Already up to date');
  r20Mute++;try{shSet(c,['gear'],L,'Attachments on '+g.name+' changed on Roll20')}finally{r20Mute--}return done('ok','Attachments on '+g.name+' updated')}
 if(d.t==='credits'){const hub=p.credits,r=R20LIVE(),k=p.id||String(i);
  if(+d.was!==hub){const pick=await dialog('Credits do not match',`<p>${+d.change?`${esc(p.name)}'s sheet went from <b>Cr ${(+(d.was)||0).toLocaleString('en-US')}</b> to <b>Cr ${(+(d.now)||0).toLocaleString('en-US')}</b>${d.reason?' ('+esc(d.reason)+')':''}.`:`${esc(p.name)}'s sheet has <b>Cr ${(+(d.now)||0).toLocaleString('en-US')}</b>${d.reason?' ('+esc(d.reason)+')':''}.`}</p><p>The hub has <b>Cr ${(+(hub)||0).toLocaleString('en-US')}</b> for them. Which is right?</p>`,[{label:'Decide later',cls:'alt',value:null},{label:`Hub (Cr ${(+(hub)||0).toLocaleString('en-US')}${d.change?(d.change>0?' + ':' − ')+Math.abs(d.change):''})`,cls:'alt',value:'hub'},{label:`Sheet (Cr ${(+(d.now)||0).toLocaleString('en-US')})`,value:'sheet'}]);
   if(!pick)return done('ask',`Sheet Cr ${(+(d.was)||0).toLocaleString('en-US')} → ${d.now}, hub Cr ${(+(hub)||0).toLocaleString('en-US')}`);
   r20Mute++;try{if(pick==='sheet'){p.credits=+d.now;r.cr[k]=p.credits;commit(`${p.name}'s credits set to Cr ${(+(p.credits)||0).toLocaleString('en-US')} to match the Roll20 sheet`)}
   else{const want=Math.max(0,hub+(+d.change||0));p.credits=want;r.cr[k]=want;r20Cmd(i,{a:'credits',was:+d.now,change:want-(+d.now),reason:'Matched to the hub'});commit(+d.change?`${p.name}'s credits: Cr ${(+(hub)||0).toLocaleString('en-US')} ${d.change>=0?'+':'−'} ${Math.abs(d.change)} = Cr ${(+(want)||0).toLocaleString('en-US')}; the sheet is corrected to match`:`${p.name}'s sheet corrected to Cr ${(+(want)||0).toLocaleString('en-US')} to match the hub`)}}finally{r20Mute--}
   return done('ok','Settled: '+pick)}
  if(hub>0&&Math.abs(+d.change)>=hub*.25||hub===0&&+d.change>0){if(!await confirmDlg('Large credits change',`${p.name}: Cr ${(+(d.was)||0).toLocaleString('en-US')} ${d.change>=0?'+':'−'} ${Math.abs(d.change)} = Cr ${(+(d.now)||0).toLocaleString('en-US')}${d.reason?' ('+d.reason+')':''}. That is ${hub?Math.round(Math.abs(d.change)/hub*100)+'% of their balance':'their first credits'}. Apply it on the hub?`,'Apply'))return done('ask','Waiting for your confirmation')}
  r20Mute++;try{p.credits=+d.now;r.cr[k]=p.credits;commit(`${p.name}: Cr ${(+(d.was)||0).toLocaleString('en-US')} ${d.change>=0?'+':'−'} ${Math.abs(d.change)} = Cr ${(+(d.now)||0).toLocaleString('en-US')}${d.reason?' ('+d.reason+')':''} (from Roll20)`)}finally{r20Mute--}return done('ok','Credits now '+money(p.credits))}
 if(d.t==='store'){const x=d.item||{},name=String(x.name||'').slice(0,160);if(!name)return done('warn','No item name');
  const owner=d.where==='communal'?'communal':String(i),qty=Math.max(1,Math.round(+x.qty||1)),w=Math.max(0,+x.mass||0);
  const notes=[x.damage&&'Damage '+x.damage,x.range&&'Range '+x.range,x.magazine&&x.magazine!=='0'&&'Magazine '+x.magazine,x.ammo&&'Ammo: '+x.ammo,x.protection&&'Protection '+x.protection,x.tl&&x.tl!=='0'&&'TL '+x.tl,x.notes].filter(Boolean).join(' · ').slice(0,500);
  lockerAdd({id:uid(),owner,name,qty,weight:w,notes,sheet:{kind:d.kind,item:x},from:p.name});
  r20Cmd(i,{a:'stored',kind:d.kind,side:d.side||'',row:d.row,name,where:owner==='communal'?'communal':'personal'});
  r20Mute++;try{commit(`${p.name} stored ${qty>1?qty+' × ':''}${name} in ${owner==='communal'?'the communal locker':'their locker'} (from Roll20)`)}finally{r20Mute--}
  return done('ok','Stored in '+lockerName(owner))}
 return done('skip','Nothing to do')}

/* send a locker item to a character sheet */
async function lockerToSheet(x){if(!r20On())return toast('Turn on the Roll20 bridge in GM Settings first.');let i=x.owner==='communal'?null:+x.owner;
 if(i==null){const r=await dialog('Send to whose sheet?',`<label class="f">Character<select id="ltsP">${DB.players.map((p,k)=>`<option value="${k}" ${k===DB.me?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Send',value:()=>$('ltsP').value}]);if(r==null)return;i=+r}
 const p=DB.players[i];if(!p)return;let q=x.qty;
 if(x.qty>1){const v=await textDlg(`How many of ${x.qty}?`,'Quantity',String(x.qty),'number');if(v==null)return;q=Math.round(+v);if(!(q>=1&&q<=x.qty))return toast('Enter 1 to '+x.qty+'.')}
 const kind=x.sheet&&x.sheet.kind||'gear',item={...(x.sheet&&x.sheet.item||{}),name:x.name};if(kind==='gear'){item.qty=q;item.mass=x.weight;if(!item.notes&&x.notes)item.notes=x.notes}
 for(let k=0;k<(kind==='gear'?1:q);k++)r20Cmd(i,{a:'additem',kind,item});
 x.qty-=q;if(!x.qty)DB.lockers=DB.lockers.filter(y=>y!==x);commit(`Sent ${q>1?q+' × ':''}${x.name} from ${lockerName(x.owner)}'s locker to ${p.name}'s Roll20 sheet`)}

/* show a lore page or picture in Roll20 chat */
/* Show in Roll20: always a chat message everyone sees */
function r20Show(title,text,img){if(!r20On())return toast('Turn on the Roll20 bridge in GM Settings first.');r20Say('lore',title,text,{img,force:true,pub:true});persist();toast('Queued for Roll20 chat.')}

/* ---------- Roll20 bridge page (GM) ---------- */
page('roll20','Roll20 Bridge',()=>{const live=R20.win&&Date.now()-R20.seen<60000,pend=r20Pending(),all=[...R20LIVE().out,...R20LOCAL].sort((a,b)=>b.at-a.at).slice(0,40);
 view('roll20',head('Roll20 Bridge','Messages and sheet changes going to Roll20, and what the sheets sent back. The GM\'s Roll20 tab carries them through the bridge userscript.')+`
 ${r20On()?'':'<p class="warn">The bridge is off. Turn it on in GM Settings, Roll20 bridge.</p>'}
 <div class="grid2"><div class="card"><h3>Link</h3><p>${live?'<b class="good">Connected</b> to your Roll20 tab.':'<b class="bad">Not connected.</b> Open your Roll20 game with the bridge userscript running; it connects to this tab.'}</p>
  <p class="small muted">${pend.length} waiting to send.</p>${DB.set.r20game?`<p><a href="${esc(DB.set.r20game)}" target="_blank" rel="noopener">Open the Roll20 game</a></p>`:''}
  <div class="acts"><button class="alt" data-act="resend" ${pend.length?'':'disabled'}>Send now</button><button class="alt danger" data-act="clearOut" ${pend.length?'':'disabled'}>Drop unsent</button></div></div>
 <div class="card"><h3>From Roll20</h3>${R20IN.length?`<div class="list r20in">${R20IN.slice().reverse().slice(0,40).map(x=>`<div class="item" style="--lc:${x.st==='ok'?'#5fd6e6':x.st==='ask'?'#ffb84a':x.st==='warn'?'#ff4a55':'#33495a'}"><div class="meta">${esc(new Date(x.at).toLocaleString())} · ${esc(x.who)} · ${esc(x.d.t)}</div>${esc(x.note)}${x.st==='ask'?` <button class="btn small" data-act="inApply" data-id="${x.id}">Apply</button> <button class="btn small alt" data-act="inDrop" data-id="${x.id}">Dismiss</button>`:''}</div>`).join('')}</div>`:'<p class="empty">Nothing yet.</p>'}</div></div>
 <div class="card"><h3>To Roll20</h3>${all.length?`<div class="list">${all.map(x=>`<div class="item" style="--lc:${R20.sent.has(x.id)?'#33495a':'#ffb84a'}"><div class="meta">${esc(longDate(x.day))} · ${x.k==='cmd'?'Sheet: '+esc(x.to):esc(x.title)} · ${x.gm?'GM only':'everyone'} · ${r20Status(x)}</div>${esc(x.text)}${R20ACK[x.id]&&!R20ACK[x.id].ok?`<div class="bad small">${esc(R20ACK[x.id].note)}</div>`:''}${r20Late(x)?` <button class="btn small" data-act="resendOne" data-id="${x.id}">Resend</button>`:''}</div>`).join('')}</div>`:'<p class="empty">Nothing sent yet.</p>'}</div>`)},{gm:true,acts:{
 resend(){r20Flush();toast(R20.win?'Sent.':'Not connected to Roll20.')},
 resendOne(b){const id=b.dataset.id;R20.sent.delete(id);delete R20.at[id];delete R20ACK[id];saveSent();saveAck();r20Flush();render()},
 async clearOut(){if(!await confirmDlg('Drop unsent messages','They will not be sent to Roll20.','Drop',true))return;r20Pending().forEach(x=>R20.sent.add(x.id));saveSent();render()},
 inApply(b){const x=R20IN.find(y=>y.id===b.dataset.id);if(x)r20Apply(x)},inDrop(b){const x=R20IN.find(y=>y.id===b.dataset.id);if(x){x.st='skip';x.note='Dismissed';saveIn();render()}}}});

/* ---------- GM Settings sections ---------- */
/* GM Settings, Players and characters: each character's Roll20 link and hand-typed stats */
function playerExtraHTML(p,i){const st=pSt(p)||{c:{},sk:[]};return `<details class="more pextra"><summary>Roll20 sheet and stats${p.r20?' · '+esc(p.r20):''}${pSt(p)?'':' · no stats yet'}</summary>
 <div class="row"><label class="f grow">Roll20 character name<input data-r20n="${i}" maxlength="80" value="${esc(p.r20||'')}" placeholder="Same as ${esc(p.name)}" title="The exact name of their character sheet in Roll20. Leave blank if it is the same as the hub character's name."></label><label class="f grow">Sheet link<input data-r20u="${i}" maxlength="300" value="${esc(p.url||'')}" placeholder="https://app.roll20.net/…"></label><label class="f grow">Portrait link<input data-r20p="${i}" maxlength="400" value="${esc(p.pic||'')}" placeholder="https://… picture"></label></div>
 ${typeof shHas==='function'&&shHas(p.id)?`<p class="muted small">Stats come from ${esc(p.name)}'s hub character sheet (Characters, Sheets), the master copy. Edit them there.</p>`:`<p class="muted small">Stats: the sheet's Send to hub button fills these in. Damage is the current loss from the base value. Skills one per line, like <code>Pilot (spacecraft) 1</code>.</p>
 <div class="row">${CHS.map(c=>`<label class="f">${c}<input type="number" min="0" max="30" step="1" style="width:64px" data-stb="${i}" data-c="${c}" value="${st.c[c]?+st.c[c].b:''}"></label><label class="f">Dmg<input type="number" min="0" max="30" step="1" style="width:56px" data-sti="${i}" data-c="${c}" value="${st.c[c]?+st.c[c].i||0:0}"></label>`).join('')}</div>
 <label class="f">Skills<textarea data-stsk="${i}" rows="4">${esc((st.sk||[]).map(x=>x.s+(x.sp?' ('+x.sp+')':'')+' '+x.l).join('\n'))}</textarea></label><div class="acts"><button class="alt" data-act="stSave" data-i="${i}">Save ${esc(p.name)}'s stats</button></div>`}</details>`}
/* the Roll20 links of every character, saved with the other settings */
function savePlayerLinks(){DB.players.forEach((p,i)=>{const n=document.querySelector(`[data-r20n="${i}"]`),u=document.querySelector(`[data-r20u="${i}"]`),pc=document.querySelector(`[data-r20p="${i}"]`);if(n)p.r20=n.value.trim();if(u)p.url=/^https:\/\//.test(u.value.trim())?u.value.trim():'';if(pc)p.pic=okPic(pc.value.trim())?pc.value.trim():''})}
function r20SettingsHTML(sec){const S=DB.set,A=S.r20aud||{};
 return sec('r20','Roll20 bridge',r20On()?'On':'Off',`<label class="check"><input type="checkbox" id="r20on" ${r20On()?'checked':''}> Use the Roll20 bridge</label>
  <div class="row"><label class="f grow">Ship sheet's character name in Roll20<input id="r20ship" maxlength="80" value="${esc(S.r20ship||'')}" placeholder="The exact name of the ship's character sheet"></label><label class="f grow">Roll20 game link<input id="r20game" maxlength="300" value="${esc(S.r20game||'')}" placeholder="https://app.roll20.net/editor/…"></label></div>
  <p class="muted small">Ship messages from any other character (enemy ships) are ignored.</p>
  <h4>Who sees each kind of hub message in Roll20 chat</h4><div class="scroll"><table class="audtable"><thead><tr><th>Message</th><th class="c">Everyone</th><th class="c">GM only</th><th class="c">Not sent</th></tr></thead><tbody>${R20_TYPES.map(([k,l])=>`<tr><td>${esc(l)}</td>${['all','gm','off'].map(v=>`<td class="c"><input type="radio" name="aud-${k}" data-aud="${k}" value="${v}" ${r20Aud(k)===v?'checked':''} aria-label="${esc(l)}: ${v==='all'?'everyone':v==='gm'?'GM only':'not sent'}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="muted small">Each character's Roll20 name, sheet link and portrait are under Players and characters.</p>
  <div class="acts"><button data-act="r20Save">Save bridge settings</button></div>`)+
 sec('rolldefs','Roll skills and characteristics','What each hub roll uses',`<p class="muted small">Separate choices with a semicolon. Write a skill with its characteristics, like <code>Profession (belter) + EDU|INT</code>, or a characteristic alone, like <code>EDU</code>. The roll menus list every choice for the roller, best first. Untrained is −3 (less with Jack-of-all-Trades).</p>
  ${Object.keys(ROLL_DEFAULTS).map(k=>`<div class="row"><label class="f grow">${esc(ROLL_DEFAULTS[k][0])}<input data-rdef="${k}" maxlength="300" value="${esc((S.rollDefs||{})[k]??ROLL_DEFAULTS[k][1])}"></label></div>`).join('')}
  <div class="acts"><button data-act="rdSave">Save roll choices</button><button class="alt" data-act="rdReset">Use the defaults</button></div>`)}

Object.assign(ACTS['gm-settings'],{
 r20Save(){if(!gmOK())return;const S=DB.set;S.r20on=$('r20on').checked;S.r20ship=$('r20ship').value.trim();const g=$('r20game').value.trim();S.r20game=/^https:\/\//.test(g)?g:'';
  const A=S.r20aud={};document.querySelectorAll('[data-aud]:checked').forEach(el=>A[el.dataset.aud]=el.value);
  savePlayerLinks();
  r20Mute++;try{commit('Saved Roll20 bridge settings')}finally{r20Mute--}},
 rdSave(){if(!gmOK())return;const D=DB.set.rollDefs={};document.querySelectorAll('[data-rdef]').forEach(el=>{const v=el.value.trim();if(v!==ROLL_DEFAULTS[el.dataset.rdef][1])D[el.dataset.rdef]=v});r20Mute++;try{commit('Saved the roll skill choices')}finally{r20Mute--}},
 rdReset(){if(!gmOK())return;delete DB.set.rollDefs;r20Mute++;try{commit('Roll skill choices back to the defaults')}finally{r20Mute--}},
 stSave(b){if(!gmOK())return;const i=+b.dataset.i,p=DB.players[i];if(!p)return;const old=pSt(p),c={};
  CHS.forEach(k=>{const bv=document.querySelector(`[data-stb="${i}"][data-c="${k}"]`).value,iv=document.querySelector(`[data-sti="${i}"][data-c="${k}"]`).value;if(bv!=='')c[k]={b:Math.max(0,Math.round(+bv)),i:Math.max(0,Math.round(+iv||0)),a:old&&old.c[k]?+old.c[k].a||0:0}});
  const sk=document.querySelector(`[data-stsk="${i}"]`).value.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const m=/^(.+?)(?:\s*\((.+)\))?\s+(-?\d+)$/.exec(l);return m?{s:m[1].trim(),sp:(m[2]||'').trim(),l:+m[3]}:null}).filter(Boolean);
  p.st={...(old||{}),c,sk,at:new Date().toISOString(),src:'gm'};r20Mute++;try{commit(`Edited ${p.name}'s stats`)}finally{r20Mute--}}});

/* outbox item status: waiting to send, sent, confirmed by the mod, refused, or no confirmation after a minute */
function r20Status(x){const a=R20ACK[x.id];if(a)return a.ok?'<span class="good">done</span>':'<span class="bad">refused</span>';if(!R20.sent.has(x.id))return 'waiting to send';return r20Late(x)?'<span class="bad">no confirmation</span>':'sent, waiting for Roll20'}
const r20Late=x=>R20.sent.has(x.id)&&(R20ACK[x.id]?!R20ACK[x.id].ok:(!R20.at[x.id]||Date.now()-R20.at[x.id]>60000));

/* handouts: [[3504|text]] and [[Page title]] links become links back to the hub */
function hubLinkHTML(t){const base=location.origin+location.pathname;
 return String(t||'').split(/\n{2,}/).map(par=>'<p>'+esc(par).replace(/\[\[([^\]|]+?)(?:\|([^\]]+))?\]\]/g,(m,a,b)=>{a=a.trim();
  if(/^\d{4}$/.test(a))return `<a href="${base}#chart/${a}">${b||a}</a>`;const pg=(DB.lorePages||[]).find(p=>normSk(p.title)===normSk(a));return pg?`<a href="${base}#lore/${pg.id}">${b||a}</a>`:(b||a)}).replace(/\n/g,'<br>')+'</p>').join('')}
function r20Handout(name,html,gmHtml,players,img,key){if(!r20On())return toast('Turn on the Roll20 bridge in GM Settings first.');if(img&&/^https:\/\//.test(img)){html=`<p><img src="${esc(img)}" style="max-width:100%"></p>`+html;img=''}
 r20Queue({k:'cmd',ty:'lore',to:'',title:'Handout',text:'Handout: '+name,data:{a:'handout',key:key||'',name:String(name).slice(0,120),html,gmnotes:gmHtml||'',players:!!players,img:img||''},gm:true});persist();toast('Handout queued for Roll20.')}

/* a history line with a roll in it becomes a small card for Roll20 chat:
   "Sensors repaired: 2D6 9 + 2 = 11 (Vel: Engineer 1 + INT +1), Effect +3; used 0.8 t" →
   title "Sensors repaired", then "Vel: Engineer 1 + INT +1", "Rolled 9 + 2 = 11", "Effect +3; used 0.8 t" */
function rollCard(text){const m=/^(.*?):?\s*2D6\s+(\d+)\s*([+−-])\s*(\d+)((?:\s*[+−-]\s*[^=()+−-]+?)*)\s*=\s*(-?\d+)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*[,;.]?\s*(.*)$/.exec(String(text||''));if(!m)return null;
 const title=m[1].replace(/[:\s]+$/,'').trim()||'Roll',who=m[7].trim(),rest=m[8].trim().replace(/^[,;.]\s*/,''),extra=(m[5]||'').replace(/\s+/g,' ').trim();
 /* for Roll20's roll card: the dice, the DMs by name (shown when hovering the total), the Effect */
 const dm=(m[3]==='+'?1:-1)*(+m[4]),segs=who.split(/[,;]\s*/);
 /* "Pilot 2" (no sign) counts as +2 only if the DMs then add up; otherwise it is a name, like "Traveller 1" */
 const split=loose=>{const P=[],N=[];segs.forEach(g=>{const q=(loose?/^(.*?)\s*([+−-]?)\s*(\d+)$/:/^(.*?)\s*([+−-])\s*(\d+)$/).exec(g.trim());if(q&&q[1].trim())P.push([(q[2]==='−'||q[2]==='-'?-1:1)*(+q[3]),q[1].trim()]);else if(g.trim())N.push(g.trim())});return [P,N]};
 const sum=P=>P.reduce((t,p)=>t+p[0],0);let [parts,names]=split(true);if(sum(parts)!==dm)[parts,names]=split(false);
 const okParts=!extra&&sum(parts)===dm,ef=/^(Effect\s*[+−-]?\s*\d+)\s*[,;.]?\s*(.*)$/.exec(rest);
 const roll={dice:+m[2],parts:okParts?parts:[[(+m[6])-(+m[2]),'DMs']],total:+m[6],who:names.join(', '),effect:ef?ef[1].replace('−','-').replace(/-\s*/,'−'):'',rest:ef?ef[2]:rest};
 /* every roll shows its Effect: against the target the text names, like "Average (8+)", or 8+ */
 if(!roll.effect){const tg=/\((\d+)\+\)/.exec(text),e=(+m[6])-(tg?+tg[1]:8);roll.effect=`Effect ${e<0?'−':'+'}${Math.abs(e)}`}
 return {title:title.slice(0,90),lines:[who,`Rolled ${m[2]} ${m[3]==='-'?'−':m[3]} ${m[4]}${extra?' '+extra:''} = ${m[6]}`,rest].filter(Boolean),roll}}

/* players' outbox items are shared through Supabase until Roll20 confirms them; then the GM's hub keeps them
   locally for the Roll20 Bridge page and drops them from the shared data, so it stays small */
let r20PruneT=0;
function r20Prune(){clearTimeout(r20PruneT);r20PruneT=setTimeout(()=>{if(!gm())return;const r=R20LIVE(),done=r.out.filter(x=>R20ACK[x.id]&&R20ACK[x.id].ok);if(!done.length)return;
 done.forEach(x=>{if(!R20LOCAL.some(y=>y.id===x.id))R20LOCAL.push(x)});saveLocal();r.out=r.out.filter(x=>!done.includes(x));persist()},3000)}
