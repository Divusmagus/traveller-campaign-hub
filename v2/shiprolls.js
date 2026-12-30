/* Ship rolls. The Rolls page (Ship group) holds the crew's combat rolls: initiative, tactics and leadership, attacks with
   every fitted weapon (range, traits, ammunition, damage with the shield multiplier), point defence and sandcasters,
   aiding the gunners, sensor locks and electronic warfare, and an "other roll" for anything else.
   Engineering rolls live on Ship Systems: Overload Plant and Boost Shields in the Power section; Overload Drive and the
   jump check in the Engineering section, beside hull repairs.
   Every roll stays in the hub, is posted to Roll20 as a card and is kept in DB.shipRolls (last 30).
   DB.srState: {aid:{dm,by}, rep:{drive,plant}, redline} shared between browsers. */
const SR_BANDS=[['close','Close',0],['short','Short',1],['medium','Medium',0],['long','Long',-2],['vlong','Very Long',-4],['distant','Distant',-6]];
const SRV={band:'medium',target:'ship',tdm:0,ammo:{},dmg:{},other:'Recon + INT',otherT:8,pdDm:0};
const srD6=()=>1+((Math.random()*6)|0);
const srState=()=>DB.srState&&typeof DB.srState==='object'?DB.srState:(DB.srState={});
const srCan=()=>!DB.locked;
const srStat=(p,k)=>{const s=(p.stats||[]).find(x=>String(x.k).toLowerCase()===k.toLowerCase());return s?String(s.v):''};
const srSensDM=()=>{const st=loStats(LO());return Math.max(0,...st.sens.map(v=>parseInt(String(v).replace('\u2212','-'))||0))};
const srThrust=()=>loStats(LO()).thrust;
const srChain=e=>e<=-6?-3:e<=-2?-2:e===-1?-1:e<=1?1:e<=5?2:3;
function srLog(o){DB.shipRolls=(Array.isArray(DB.shipRolls)?DB.shipRolls:[]).concat([{id:uid(),t:Date.now(),...o}]).slice(-30)}
/* one check: roller from the picker, extra DMs [[dm,label]], target number (null = no target, just a total) */
async function srCheck(key,target,extra){const G=await pickCheck(key);if(!G)return null;const a=srD6(),b=srD6(),ex=(extra||[]).filter(x=>x&&x[0]),xdm=ex.reduce((s,x)=>s+x[0],0),tot=a+b+G.dm+xdm,eff=target==null?null:tot-target;
 const line=`${rollLine(a,b,G)}${ex.map(x=>` ${x[0]>=0?'+':'\u2212'} ${Math.abs(x[0])} ${x[1]}`).join('')}${ex.length?` = ${tot}`:''}${target==null?'':` vs ${target}+: ${eff>=0?'success':'failure'}, Effect ${sgn(eff)}`}`;
 return {tot,eff,ok:eff==null||eff>=0,line,who:G.p?G.p.name:'No one',nat:a+b}}
/* ortillery miss: ship weapons have Large Scatter (4 squares per point, up to 20); ground support weapons normal Scatter (2 per point, up to 10) */
function srScatter(miss,normal){const per=normal?2:4,cap=normal?10:20,sq=Math.min(cap,per*Math.max(1,miss)),dir=SR_DIRS[(srD6()+srD6()+srD6()+srD6())%8];return `Miss: ${normal?'':'Large '}Scatter ${sq} squares ${dir} (${sq*1.5} m)`}
function srPost(title,line,res,opt={}){srLog({title,line,res,who:opt.who||''});if(opt.k){const S=srState();S.last=S.last||{};S.last[opt.k]={title,line,res,t:Date.now(),who:opt.who||''}}if(res)toast(`${title}: ${res}`);if(typeof r20Say==='function')r20Say('rolls',title,`${line}${res?' \u2014 '+res:''}`,{secret:!!opt.secret});commit(`${title}: ${line}${res?' \u2014 '+res:''}`)}
function srDice(t){const m=/(\d+)\s*D\s*([+\-\u2212]\s*\d+)?/i.exec(String(t||''));if(!m)return null;return {n:+m[1],add:m[2]?parseInt(m[2].replace(/\s|\u2212/g,x=>x==='\u2212'?'-':'')):0,x10:/\u00d7\s*10|x\s*10/i.test(t)}}
const srMult=t=>{const s=String(t||'');return /\u00bd|1\/2|0\.5/.test(s)?.5:/\u00d72|x2/i.test(s)?2:/\u00d71|x1/i.test(s)?1:null};

/* weapons that can make attack rolls: fitted, working weapon slots (and defence slots with a damage rating) */
function srWeapons(){return LO().slots.filter(s=>s.part&&sysWorks(s.part)&&(s.type==='weapon'))}
function srWInfo(p){const tr=srStat(p,'Traits'),rg=srStat(p,'Range'),use=srStat(p,'Use'),ground=/ground attack/i.test(use)||/ground support/i.test(p.notes||''),dm=[];
 const m=/DM\s*([+\-\u2212]\s*\d+)\s*to attack/i.exec(tr);if(m)dm.push([parseInt(m[1].replace(/\s/g,'').replace('\u2212','-')),'weapon']);if(/\bsmart\b/i.test(tr))dm.push([1,'Smart']);if(/\baccurate\b/i.test(tr))dm.push([1,'Accurate']);
 return {tr,rg,ground,dm,mult:srMult(srStat(p,'Shield damage')),cat:srStat(p,'Category'),dice:srDice(p.rating)}}
function srInRange(w,band){if(!w.rg||/any|special/i.test(w.rg))return true;const ord=SR_BANDS.map(b=>b[1].toLowerCase()),i=ord.indexOf(w.rg.toLowerCase());return i<0||ord.indexOf((SR_BANDS.find(b=>b[0]===band)||[])[1].toLowerCase())<=i}

function srLastLine(...ks){const L=(srState().last)||{},r=ks.map(k=>L[k]).filter(Boolean).sort((a,b)=>b.t-a.t)[0];return r?`<div class="srlast"><b>${esc(r.title)}:</b> ${esc(r.res||'')}<br><span class="muted small">${esc(r.who?r.who+' \u00b7 ':'')}${esc(r.line)} \u00b7 ${new Date(r.t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span></div>`:'<div class="srlast empty"><span class="muted small">No roll yet.</span></div>'}
function srCard(title,body,cls=''){return `<div class="card srcard ${cls}"><h3>${title}</h3>${body}</div>`}
function srBtn(act,label,extra=''){return `<button class="btn" data-act="${act}" ${extra} ${srCan()?'':'disabled'}>${label}</button>`}
function srGunHTML(){const W=srWeapons(),S=srState(),aid=S.aid,band=SRV.band,ground=SRV.target==='ground';
 const rows=W.map(s=>{const p=s.part,w=srWInfo(p),a=typeof ammoOf==='function'?ammoOf(p):null,loaded=a?Object.entries(p.ammo||{}).filter(([,n])=>n>0):[],sel=SRV.ammo[s.id]&&loaded.some(([id])=>id===SRV.ammo[s.id])?SRV.ammo[s.id]:(loaded[0]||[])[0];
  const range=ground?true:srInRange(w,band),fits=ground?true:!w.ground,noAmmo=a&&!loaded.length,last=SRV.dmg[s.id];
  const why=!fits?'Ground attack only':!range?`Out of range (${w.rg})`:noAmmo?'No ammunition loaded':a&&!can('ammoUse')?'Needs the ammunition permission':'';
  return `<tr><td><b>${esc(p.name)}</b><br><span class="muted small">${esc([p.rating&&'Damage '+p.rating,w.rg&&'Range '+w.rg,w.tr,w.cat&&(w.cat+(srStat(p,'Shield damage')?' ('+srStat(p,'Shield damage')+' to shields)':''))].filter(Boolean).join(' \u00b7 '))}</span>
   ${a?`<br><span class="small">${loaded.length?`Ammo: <select data-on="srAmmo" data-s="${esc(s.id)}">${loaded.map(([id,n])=>`<option value="${esc(id)}" ${id===sel?'selected':''}>${esc(ammoName(id))} (${n})</option>`).join('')}</select>`:'<span class="bad">No ammunition loaded</span>'} \u00b7 ${ammoLoaded(p)}/${a.max}</span>`:''}
   ${last?`<div class="srres ${last.hit?'ok':'bad'}">${esc(last.txt)}</div>`:''}</td>
   <td class="n">${why?`<span class="muted small">${esc(why)}</span>`:srBtn('srAttack','Attack',`data-s="${esc(s.id)}"`)}${last&&last.hit&&w.dice?`<br>${srBtn('srDamage','Roll damage',`data-s="${esc(s.id)}"`)}`:''}</td></tr>`}).join('');
 return srCard('Attacks',`<p class="muted small">Ship attacks use Gunner (Turret), ground targets Gunner (Ortillery). Range DMs: Short +1, Medium +0, Long \u22122, Very Long \u22124, Distant \u22126. Damage adds the attack\u2019s Effect; the shield multiplier is worked out for you.</p>
  <div class="row"><label class="f">Target<select data-on="srTarget"><option value="ship" ${!ground?'selected':''}>A ship</option><option value="ground" ${ground?'selected':''}>The ground (ortillery)</option></select></label>
  ${ground?'':`<label class="f">Range band<select data-on="srBand">${SR_BANDS.map(([k,l,d])=>`<option value="${k}" ${k===band?'selected':''}>${l} (${sgn(d)})</option>`).join('')}</select></label>`}
  <label class="f">Other DM <span class="muted small">(evasion, cover, Boons as +1)</span><input type="number" step="1" value="${SRV.tdm}" data-on="srTdm" style="width:90px"></label></div>
  ${aid?`<p class="note">Aid from the pilot: DM${sgn(aid.dm)} on the next attack (${esc(aid.by||'')}). <button class="btn small alt" data-act="srAidClear">Clear</button></p>`:''}
  ${pickHTML(ground?'ortillery':'gunner',!srCan())}
  ${W.length?`<div class="scroll"><table class="srtab"><tbody>${rows}</tbody></table></div>`:'<p class="empty">No working weapons fitted. Fit them in Ship Systems.</p>'}`,'wide')}
function srLastHTML(){const L=(Array.isArray(DB.shipRolls)?DB.shipRolls:[]).slice(-12).reverse();return L.length?`<ul class="srlog">${L.map(r=>`<li><b>${esc(r.title)}</b> <span class="muted small">${new Date(r.t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span><br><span class="small">${esc(r.line)}${r.res?` \u2014 <b>${esc(r.res)}</b>`:''}</span></li>`).join('')}</ul>${gm()?'<button class="btn small alt" data-act="srLogClear">Clear the list</button>':''}`:'<p class="muted small">No rolls yet.</p>'}

const SR_DIRS=['north','north-east','east','south-east','south','south-west','west','north-west'];
function srBays(){return LO().slots.filter(s=>s.part&&sysWorks(s.part)&&typeof ammoOf==='function'&&(ammoOf(s.part)||{}).kind==='droppod')}
function srDropHTML(){const B=srBays(),plan=srState().dplan,loaded=[];for(const s of B)for(const [id,n] of Object.entries(s.part.ammo||{}))if(n>0)loaded.push([s.id,id,n]);
 const sel=loaded.find(x=>x[0]+'|'+x[1]===SRV.pod)||loaded[0],isSup=sel&&sel[1]==='am-pod-supply',mode=isSup?'auto':SRV.dmode||'steer',veh=(DB.items||[]).filter(x=>x.category==='vehicle'&&(+x.tons||0)<=1);
 return srCard('Drop pods',`<p class="muted small">Pre-plan the drop with Electronics (computers) 8+: the Effect gives every pod a task-chain DM. Each pod then lands on 8+, steered by hand (Pilot (small craft) or Athletics (dexterity)) or by the autopilot (2D + the plan\u2019s DM, no skill needed). A miss scatters 4 squares per point, up to 20; Effect \u22126 or worse is a hard landing, 2D damage. Load pods into the Drop Pod Bay in Cargo \u2192 Ammunition.</p>
  <div class="srsub"><b>1. Plan the drop</b>${plan?`<p class="note">Drop plan: DM${sgn(plan.dm)} on every landing (${esc(plan.by||'')}). <button class="btn small alt" data-act="srPlanClear">Clear</button></p>`:''}${pickHTML('dplan',!srCan())}<div class="acts">${srBtn('srPlan','Plan the drop')}</div>${srLastLine('dplan')}</div>
  <div class="srsub"><b>2. Launch and land</b>${!B.length?'<p class="empty">No working Drop Pod Bay fitted. Buy one in the Dock & Garage and fit it in Ship Systems.</p>':!loaded.length?'<p class="empty">No pods loaded in the Drop Pod Bay.</p>':`
   <div class="row"><label class="f">Pod<select data-on="srPod">${loaded.map(([s,id,n])=>`<option value="${esc(s+'|'+id)}" ${sel&&sel[0]===s&&sel[1]===id?'selected':''}>${esc(ammoName(id))} (${n} loaded)</option>`).join('')}</select></label>
   <label class="f">Flown by<select data-on="srDmode" ${isSup?'disabled':''}><option value="steer" ${mode==='steer'?'selected':''}>An occupant steering</option><option value="auto" ${mode==='auto'?'selected':''}>The autopilot</option></select></label>
   ${isSup?`<label class="f">Carrying<select data-on="srCarry"><option value="">1 ton of cargo</option>${veh.map(v=>`<option value="${esc(v.id)}" ${SRV.carry===v.id?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>`:''}</div>
   ${mode==='steer'?pickHTML('dland',!srCan()):`<p class="muted small">Autopilot: 2D${plan?` ${sgn(plan.dm)} (drop plan)`:' (no drop plan)'} vs 8+.</p>`}
   <div class="acts">${srBtn('srLand','Launch and land',can('ammoUse')?'':'disabled title="Needs the ammunition permission"')}</div>`}${srLastLine('dland')}</div>`,'wide')}
page('shiprolls','Rolls',()=>{const sens=srSensDM(),thr=srThrust();
 view('shiprolls',head('Rolls','The crew\u2019s rolls in ship combat and anything else that comes up. Engineering rolls (power, drives, jump, repairs) are in Ship Systems. Every roll is posted to Roll20.')+`
 <div class="srgrid">
 ${srCard('Initiative',`<p class="muted small">2D + the pilot\u2019s DM + the ship\u2019s Thrust (${thr}). A successful Tactics check adds its Effect.</p>${pickHTML('init',!srCan())}<div class="acts">${srBtn('srInit','Roll initiative')}</div>${srLastLine('init')}`)}
 ${srCard('Tactics',`<p class="muted small">Tactics (naval), Average (8+). The Effect is added to the ship\u2019s initiative.</p>${pickHTML('tactics',!srCan())}<div class="acts">${srBtn('srTactics','Roll tactics')}</div>${srLastLine('tactics')}`)}
 ${srCard('Leadership',`<p class="muted small">Leadership, Average (8+), a Significant Action. The Effect is the number of Boons the captain can give the crew this round; a negative Effect gives the crew that many Banes.</p>${pickHTML('lead',!srCan())}<div class="acts">${srBtn('srLead','Give orders')}</div>${srLastLine('lead')}`)}
 ${srGunHTML()}
 ${srCard('Point defence and sandcasters',`<p class="muted small">Defensive fire uses Gunner (Screen). Point defence: each point of Effect removes one missile from a salvo (a torpedo takes damage instead). Sandcaster: on a success, 1D + Effect is added to armour against that laser attack.</p>${pickHTML('screen',!srCan())}<div class="row"><label class="f">Laser turret<select data-on="srPd"><option value="0" ${SRV.pdDm==0?'selected':''}>Single (+0)</option><option value="1" ${SRV.pdDm==1?'selected':''}>Double (+1)</option><option value="2" ${SRV.pdDm==2?'selected':''}>Triple (+2)</option></select></label></div><div class="acts">${srBtn('srPD','Point defence')}${srBtn('srSand','Sandcaster')}</div>${srLastLine('pd','sand')}`)}
 ${srCard('Aid gunners',`<p class="muted small">The pilot\u2019s Pilot check, Average (8+). The result gives the next attack a DM from the task chain table (Effect \u22126: \u22123 \u2026 +6: +3).</p>${pickHTML('aid',!srCan())}<div class="acts">${srBtn('srAid','Aid the gunners')}</div>${srLastLine('aid')}`)}
 ${srCard('Sensors and electronic warfare',`<p class="muted small">Electronics (sensors), Average (8+), plus the ship\u2019s sensors DM (${sgn(sens)}). A sensor lock gives attacks on that target a Boon. Electronic warfare can jam a missile salvo or break an enemy\u2019s lock.</p>${pickHTML('lock',!srCan())}<div class="acts">${srBtn('srLock','Sensor lock')}${srBtn('srEW','Electronic warfare')}</div>${srLastLine('lock','ew')}`)}
 ${srDropHTML()}
 ${srCard('Other roll',`<p class="muted small">Anything else: write the skill and characteristic, like <i>Recon + INT</i> or <i>Vacc Suit + DEX</i>, and the target.</p><div class="row"><label class="f grow">Skill + characteristic<input value="${esc(SRV.other)}" data-on="srOther" maxlength="60"></label><label class="f">Target<input type="number" min="2" max="20" step="1" value="${SRV.otherT}" data-on="srOtherT" style="width:80px"></label></div>${pickHTML('custom',!srCan())}<div class="acts">${srBtn('srCustom','Roll')}</div>${srLastLine('custom')}`)}
 ${srCard('Recent rolls',srLastHTML())}
 </div>`)},{acts:SR_ACTS_()});
function SR_ACTS_(){return {
 srPod(el){SRV.pod=el.value;render()},srDmode(el){SRV.dmode=el.value;render()},srCarry(el){SRV.carry=el.value},
 srPlanClear(){delete srState().dplan;commit('Cleared the drop plan',true)},
 async srPlan(){const r=await srCheck('dplan',8);if(!r)return;const dm=srChain(r.eff);srState().dplan={dm,eff:r.eff,by:r.who};srPost('Plan the drop',r.line,r.eff<=-6?`DM${sgn(dm)} on every landing (something in the plan is badly wrong)`:`DM${sgn(dm)} on every pod\u2019s landing`,{who:r.who,k:'dplan'})},
 async srLand(){if(!srCan()||!can('ammoUse'))return;const B=srBays(),[sid,aid]=(SRV.pod||'').split('|');let s=B.find(x=>x.id===sid&&(x.part.ammo||{})[aid]>0);let id=aid;
  if(!s){for(const b of B)for(const [k,n] of Object.entries(b.part.ammo||{}))if(n>0&&!s){s=b;id=k}}if(!s)return toast('No pods loaded in the Drop Pod Bay.');
  const sup=id==='am-pod-supply',auto=sup||SRV.dmode==='auto',plan=srState().dplan,pdm=plan?plan.dm:0,secret=!!(plan&&plan.eff<=-6);let r;
  if(auto){const a=srD6(),b=srD6(),tot=a+b+pdm,eff=tot-8;r={tot,eff,ok:eff>=0,who:'Autopilot',line:`Autopilot: 2D6 ${a+b} (${a}, ${b})${pdm?` ${pdm>0?'+':'\u2212'} ${Math.abs(pdm)} drop plan`:''} = ${tot} vs 8+: ${eff>=0?'success':'failure'}, Effect ${sgn(eff)}`}}
  else{r=await srCheck('dland',8,[[pdm,'drop plan']]);if(!r)return}
  s.part.ammo[id]--;if(!s.part.ammo[id])delete s.part.ammo[id];
  const v=sup&&SRV.carry?(DB.items||[]).find(x=>x.id===SRV.carry):null,what=ammoName(id)+(v?` carrying the ${v.name}`:sup?' (cargo)':'');let res;
  if(r.ok)res='On target';else{const sq=Math.min(20,4*-r.eff),dir=SR_DIRS[(srD6()+srD6()+srD6()+srD6())%8];res=`Scattered ${sq} squares ${dir} (${sq*1.5} m)`}
  if(r.eff<=-6){const R=[srD6(),srD6()];res+=`. Hard landing: ${R[0]+R[1]} damage (${R.join(', ')}) ${v?'to the vehicle\u2019s Hull, ignoring armour; roll 1D, on a 1 a system is damaged':'to everyone inside, ignoring unsealed armour'}`}
  res+='. Everyone within 3 squares is Staggered; the landing square takes 4D.';
  if(secret){srLog({title:'Drop pod landing',line:`${what}: rolled in secret`,res:'The GM has the result',who:''});const S=srState();S.last=S.last||{};S.last.dland={title:'Drop pod landing',line:`${what}: rolled in secret`,res:'The GM has the result',t:Date.now(),who:''};if(typeof r20Say==='function')r20Say('rolls',`Drop pod landing (secret): ${what}`,`${r.line} \u2014 ${res}`,{secret:true});commit(`Drop pod launched: ${what} (landing rolled in secret)`,true);toast('Pod launched. The GM has the landing result.');return}
  srPost(`Drop pod landing: ${what}`,r.line,res,{who:r.who,k:'dland'})},
 srBand(el){SRV.band=el.value;render()},srTarget(el){SRV.target=el.value;render()},srTdm(el){SRV.tdm=Math.round(+el.value||0)},srAmmo(el){SRV.ammo[el.dataset.s]=el.value},srPd(el){SRV.pdDm=+el.value||0},
 srOther(el){SRV.other=el.value;ROLL_DEFAULTS.custom=['Other roll',SRV.other||'INT']},srOtherT(el){SRV.otherT=Math.max(2,Math.round(+el.value||8))},
 srAidClear(){delete srState().aid;commit('Cleared the pilot\u2019s aid',true)},srLogClear(){if(!gmOK())return;DB.shipRolls=[];commit('Cleared the ship rolls list',true)},
 async srInit(){const r=await srCheck('init',null,[[srThrust(),'Thrust']]);if(r)srPost('Ship initiative',r.line,`Initiative ${r.tot}`,{who:r.who,k:'init'})},
 async srTactics(){const r=await srCheck('tactics',8);if(r)srPost('Tactics (naval)',r.line,r.ok?`Initiative ${sgn(r.eff)}`:'No bonus',{who:r.who,k:'tactics'})},
 async srLead(){const r=await srCheck('lead',8);if(r)srPost('Leadership',r.line,r.eff>0?`${r.eff} Boon${r.eff===1?'':'s'} for the crew this round`:r.eff===0?'No Boons':`${-r.eff} Bane${r.eff===-1?'':'s'} on the crew this round`,{who:r.who,k:'lead'})},
 async srAid(){const r=await srCheck('aid',8);if(!r)return;const dm=srChain(r.eff);srState().aid={dm,by:r.who};srPost('Aid gunners',r.line,`DM${sgn(dm)} on the next attack`,{who:r.who,k:'aid'})},
 async srLock(){const r=await srCheck('lock',8,[[srSensDM(),'sensors']]);if(r)srPost('Sensor lock',r.line,r.ok?'Locked on: attacks on that target gain a Boon':'No lock',{who:r.who,k:'lock'})},
 async srEW(){const r=await srCheck('lock',8,[[srSensDM(),'sensors']]);if(r)srPost('Electronic warfare',r.line,r.ok?`Success, Effect ${sgn(r.eff)}`:'Failed',{who:r.who,k:'ew'})},
 async srPD(){const r=await srCheck('screen',8,[[SRV.pdDm,'linked lasers']]);if(r)srPost('Point defence',r.line,r.ok?`${Math.max(1,r.eff)} missile${Math.max(1,r.eff)===1?'':'s'} shot down (or a torpedo hit: weapon damage + ${r.eff})`:'Missed',{who:r.who,k:'pd'})},
 async srSand(){const r=await srCheck('screen',8);if(!r)return;let res='No screen';if(r.ok){const d=srD6();res=`Armour +${d+r.eff} against this laser (1D ${d} + Effect ${r.eff})`}srPost('Sandcaster',r.line,res,{who:r.who,k:'sand'})},
 async srCustom(){ROLL_DEFAULTS.custom=['Other roll',SRV.other||'INT'];const r=await srCheck('custom',SRV.otherT);if(r)srPost(`Other roll: ${SRV.other}`,r.line,r.ok?`Success, Effect ${sgn(r.eff)}`:`Failure, Effect ${sgn(r.eff)}`,{who:r.who,k:'custom'})},
 async srAttack(b){const s=LO().slots.find(x=>x.id===b.dataset.s),p=s&&s.part;if(!p||!srCan())return;const w=srWInfo(p),ground=SRV.target==='ground',a=typeof ammoOf==='function'?ammoOf(p):null;
  let am=null;if(a){if(!can('ammoUse'))return toast('Firing it uses ammunition, which needs the ammunition permission.');const loaded=Object.entries(p.ammo||{}).filter(([,n])=>n>0);if(!loaded.length)return toast('No ammunition loaded. Reload it in Cargo \u2192 Ammunition.');am=SRV.ammo[s.id]&&loaded.some(([id])=>id===SRV.ammo[s.id])?SRV.ammo[s.id]:loaded[0][0]}
  const band=SR_BANDS.find(x=>x[0]===SRV.band),S=srState(),ex=[...(ground?[]:[[band[2],band[1]+' range']]),...w.dm,...(ground&&!w.ground?[[-2,'ground target']]:[]),[SRV.tdm,'other'],...(S.aid?[[S.aid.dm,'pilot\u2019s aid']]:[])];
  const r=await srCheck(ground?'ortillery':'gunner',8,ex);if(!r)return;if(S.aid)delete S.aid;
  if(am){p.ammo[am]--;if(!p.ammo[am])delete p.ammo[am]}
  const amTxt=am?` (${ammoName(am)}, ${ammoLoaded(p)} left)`:'',crit=r.ok&&r.eff>=6;
  SRV.dmg[s.id]={hit:r.ok,eff:r.eff,ground,am,txt:`${r.ok?'Hit':'Miss'}, Effect ${sgn(r.eff)}${crit?' (critical hit if it damages the hull)':''}`};
  srPost(`${p.name} attack${ground?' (ortillery)':''}`,r.line+amTxt,r.ok?`Hit, Effect ${sgn(r.eff)}${crit?' \u2014 possible critical hit':''}`:ground?srScatter(-r.eff,!!w.ground):'Miss',{who:r.who})},
 srDamage(b){const s=LO().slots.find(x=>x.id===b.dataset.s),p=s&&s.part,L=SRV.dmg[b.dataset.s];if(!p||!L||!L.hit)return;const w=srWInfo(p);let dice=w.dice;
  if(L.am){const t=ammoType(L.am),d2=t&&srDice(srStat(t,'Damage'));if(d2)dice=d2}if(!dice)return toast('This weapon has no damage dice to roll.');
  const R=Array.from({length:dice.n},srD6),sum=R.reduce((x,y)=>x+y,0)+dice.add+L.eff,mul=(dice.x10||L.ground)?10:1,tot=Math.max(0,sum)*mul;
  const line=`${dice.n}D [${R.join(', ')}]${dice.add?` ${dice.add>0?'+':'\u2212'} ${Math.abs(dice.add)}`:''} + Effect ${L.eff}${mul>1?' \u00d7 10':''} = ${tot}`;
  const sh=w.mult&&!L.ground?` \u00b7 shield damage \u00d7${w.mult===.5?'\u00bd':w.mult}: ${Math.ceil(tot*w.mult)}`:'';
  L.txt+=` \u2192 ${tot} damage`;L.hit=false;srPost(`${p.name} damage`,line,`${tot} damage${sh}`)},
 /* engineering, used from Ship Systems */
 async srOvDrive(){const S=srState(),rep=(S.rep||(S.rep={})),pen=(S.redline?-1:-2)*(+rep.drive||0),r=await srCheck('engm',10,[[pen,'repeat']]);if(!r)return;rep.drive=(+rep.drive||0)+1;srPost('Overload drive',r.line,r.ok?'Thrust +1 this round':'No extra thrust',{who:r.who,k:'ovd'})},
 async srOvPlant(){const S=srState(),rep=(S.rep||(S.rep={})),pen=(S.redline?-1:-2)*(+rep.plant||0),r=await srCheck('engp',10,[[pen,'repeat']]);if(!r)return;rep.plant=(+rep.plant||0)+1;srPost('Overload plant',r.line,r.ok?'Power +10% this round':'No extra power',{who:r.who,k:'ovp'})},
 async srBoost(b){const mx=shieldMax();if(!mx)return toast('This ship has no shields. Set them in GM Settings.');const key=(b&&b.dataset&&b.dataset.k)||'engp',r=await srCheck(key,8);if(!r)return;const was=Math.max(0,+DB.shield||0);let res;
  if(r.ok){const pct=r.eff>=6?60:r.eff===0?5:r.eff*10,gain=Math.ceil(was*pct/100);DB.shield=was+gain;res=`${pct}% of ${was} SP: shields +${gain} (now ${DB.shield} / ${mx}${DB.shield>mx?', above maximum':''})`}else if(r.eff<=-6){DB.shield=0;res=`The generator overloads: shields drop to 0 / ${mx}`}else res=`No extra recharge (shields ${was} / ${mx})`;srPost('Boost shields',r.line,res,{who:r.who,k:'boost'})},
 async srJump(){const c=!!srState().jc,r=await srCheck('engj',4,c?[[-2,'in combat']]:[]);if(r)srPost('Jump drive',r.line,r.ok?'The drive is ready to jump':'The jump fails; the GM rules on what happens',{who:r.who,k:'jump'})},
 srJc(el){srState().jc=el.checked;commit(`Jump check: ${el.checked?'in combat':'not in combat'}`,true)},
 srRepReset(){const S=srState();S.rep={};commit('Engineering: repeat attempts reset for a new combat',true)},
 srRedline(el){srState().redline=el.checked;commit(`Engineering: repeat penalty ${el.checked?'\u22121 (Redline)':'\u22122'}`,true)}}}
/* engineering blocks for Ship Systems */
function srTile(title,skill,body,pick,btns,last){return `<div class="srtile"><h4>${title}</h4><div class="srskill">${skill}</div><p class="muted small">${body}</p>${pick}<div class="acts">${btns}</div>${last}</div>`}
const SR_BOOST_TXT='While the shields are recharging. Regains a share of the current SP, rounded up: Effect 0: 5%, 1: 10%, 2: 20%, 3: 30%, 4: 40%, 5: 50%, 6+: 60%. It can push the shields above their maximum. Effect \u22126 or worse: the generator overloads and the shields drop to 0.';
function srEngPowerHTML(){const S=srState(),rep=S.rep||{},mx=shieldMax(),pen=S.redline?'\u22121':'\u22122';
 return `<div class="sreng"><h4 class="srhead">Engineer rolls: power plant</h4>${pickHTML('engp',!srCan())}<div class="srtiles">
  ${srTile('Overload plant','Engineer (power plant) \u00b7 Difficult (10+)',`Success: Power +10% this round. DM${pen} for each earlier try this combat (${+rep.plant||0} so far).`,'',srBtn('srOvPlant','Overload plant'),srLastLine('ovp'))}
  ${mx?srTile('Boost shields','Engineer (power plant) \u00b7 Average (8+)',SR_BOOST_TXT,'',srBtn('srBoost','Boost shields','data-k="engp"'),srLastLine('boost')):''}</div></div>`}
function srEngHTML(){const S=srState(),rep=S.rep||{},mx=shieldMax(),pen=S.redline?'\u22121':'\u22122';
 return `<div class="sreng"><h4 class="srhead">Engineer rolls: drives and shields</h4><div class="srtiles">
  ${srTile('Overload drive','Engineer (manoeuvre drive) \u00b7 Difficult (10+)',`Success: Thrust +1 this round. DM${pen} for each earlier try this combat (${+rep.drive||0} so far).`,pickHTML('engm',!srCan()),srBtn('srOvDrive','Overload drive'),srLastLine('ovd'))}
  ${srTile('Jump check','Engineer (jump drive) \u00b7 Easy (4+)','Made before every jump. DM\u22122 when jumping in combat.',`<label class="chk"><input type="checkbox" data-on="srJc" ${S.jc?'checked':''}> Jumping in combat (DM\u22122)</label>`+pickHTML('engj',!srCan()),srBtn('srJump','Jump check'),srLastLine('jump'))}
  ${mx?srTile('Boost shields','Engineer (power plant) \u00b7 Average (8+)',SR_BOOST_TXT,pickHTML('engs',!srCan()),srBtn('srBoost','Boost shields','data-k="engs"'),srLastLine('boost')):''}</div>
  <div class="row srfoot"><label class="chk"><input type="checkbox" data-on="srRedline" ${S.redline?'checked':''} ${loEdit()?'':'disabled'}> Engineer has Redline (repeat penalty \u22121 instead of \u22122)</label><button class="btn small alt" data-act="srRepReset">New combat: reset repeat tries</button></div></div>`}
for(const pg of ['loadout'])if(ACTS[pg]){const A=SR_ACTS_();for(const k of ['srOvDrive','srOvPlant','srBoost','srJump','srJc','srRepReset','srRedline'])ACTS[pg][k]=A[k]}
