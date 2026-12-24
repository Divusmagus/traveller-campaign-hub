/* Crew pages: personal studies, military pay and contract bonuses, personal notes. */
const studyReady=p=>!!p.skill.trim()&&p.weeks>=8;
const studyCan=i=>!DB.locked&&(gm()||(DB.perms.studyEdit&&DB.me===i));
/* the campaign's skills and specialities (homebrew rules skill table) */
const STUDY_SKILLS={'Admin':[],'Advocate':[],'Animals':['Handling','Veterinary','Training'],'Art':['Performer','Holography','Instrument','Visual Media','Write'],'Astrogation':[],'Athletics':['Dexterity','Endurance','Strength'],'Broker':[],'Carouse':[],'Deception':[],'Diplomat':[],'Drive':['Hovercraft','Mole','Track','Walker','Wheel'],'Electronics':['Comms','Computers','Remote Ops','Sensors'],'Engineer':['Jump Drive','Manoeuvre Drive','Power Plant','Electronics'],'Explosives':[],'Flyer':['Airship','Grav','Ornithopter','Rotor','Wing'],'Gambler':[],'Gunner':['Turret','Ortillery','Screen','Capital'],'Gun Combat':['Archaic','Energy','Slug'],'Heavy Weapons':['Artillery','Man Portable','Vehicle'],'Investigate':[],'Jack-of-all-Trades':[],'Language':[],'Leadership':[],'Mechanic':[],'Medic':[],'Melee':['Unarmed','Blade','Bludgeon','Natural'],'Navigation':[],'Persuade':[],'Pilot':['Small Craft','Spacecraft','Capital Ships'],'Profession':[],'Recon':[],'Science':['Archaeology','Astronomy','Biology','Chemistry','Cosmology','Cybernetics','Economics','Genetics','History','Linguistics','Philosophy','Physics','Planetology','Psionicology'],'Seafarer':['Ocean Ships','Personal','Sail','Submarine'],'Stealth':[],'Steward':[],'Streetwise':[],'Survival':[],'Tactics':['Military','Naval'],'Vacc Suit':[]};
const studySplit=t=>{const m=/^(.+?)(?:\s*\((.+)\))?$/.exec(String(t||'').trim())||[];return {sk:(m[1]||'').trim(),sp:(m[2]||'').trim()}};
const studyNeed=p=>p.level<0?1:p.level+1;
/* the level the crew stats give for a skill: -1 untrained, or null when the hub has no stats for that character */
const studyKnown=(p,sk,sp)=>{const s=pSt(p);if(!s||!sk)return null;if(sp)return pSkill(p,sk,sp)??-1;const rows=(s.sk||[]).filter(x=>normSk(x.s)===normSk(sk));if(!rows.length)return -1;const base=rows.find(x=>!x.sp);return base?+base.l||0:0};
page('studies','Studies',()=>{
 view('studies',head('Personal Studies','Each study period takes 8 weeks and then a successful Education roll. A skill needs its current level + 1 successful periods; an untrained skill needs one period to become trained (level 0). Failed rolls earn nothing; spare weeks carry over. Characters in cryosleep do not study during a journey. The hub says when a skill should go up; change it on the character sheet yourself.')+`
 <div class="list">${DB.players.map((p,i)=>{const ok=studyCan(i),ready=studyReady(p),need=studyNeed(p),{sk,sp}=studySplit(p.skill),specs=STUDY_SKILLS[sk]||[],known=studyKnown(p,sk,sp),d=ok?'':'disabled';
  return `<div class="card ${ready?'hot':''}"><h3>${esc(plabel(p))}${ready?' · Education roll due':''}</h3>
  <div class="row"><label class="f grow">Skill<select data-on="stSkill" data-i="${i}" ${d}><option value="">Not studying</option>${Object.keys(STUDY_SKILLS).map(k=>`<option ${k===sk?'selected':''}>${esc(k)}</option>`).join('')}${sk&&!STUDY_SKILLS[sk]?`<option selected>${esc(sk)}</option>`:''}</select></label>
   ${specs.length?`<label class="f grow">Speciality<select data-on="stSpec" data-i="${i}" ${d}><option value="">None: the skill itself</option>${specs.map(x=>`<option ${x===sp?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`:''}
   <label class="f">Current level<select data-on="stLevel" data-i="${i}" ${d}><option value="-1" ${p.level<0?'selected':''}>Untrained</option>${[0,1,2,3,4,5].map(n=>`<option value="${n}" ${p.level===n?'selected':''}>${n}</option>`).join('')}</select></label>
   <label class="f">Periods passed<input type="number" min="0" max="${need-1}" step="1" value="${p.periods}" data-on="field" data-i="${i}" data-f="periods" ${d}></label><label class="f">Study weeks<input type="number" min="0" step="1" value="${p.weeks}" data-on="field" data-i="${i}" data-f="weeks" ${d}></label></div>
  ${sk&&p.level<0?`<p class="small"><b class="good">Training a new skill:</b> one successful period makes ${esc(p.skill)} trained, at level 0.</p>`:''}
  ${known!=null&&sk&&known!==p.level?`<p class="small warn">The crew stats (last sent from the sheet) say ${esc(p.name)} has ${esc(p.skill)} ${known<0?'untrained':'at level '+known}. After updating the sheet, press Send to hub there. <button class="btn small alt" data-act="stUseKnown" data-i="${i}" ${d}>Use that</button></p>`:''}
  ${meter(Math.min(100,p.weeks/8*100))}<p class="small muted">${p.periods} of ${need} period${need>1?'s':''} · ${p.weeks} of 8 weeks toward the next roll</p>
  ${ready?`${pickHTML('study',!ok,i)}<div class="acts"><button data-act="eduRoll" data-i="${i}" ${d}>Roll Education (8+)</button>${gm()?`<button class="alt" data-act="pass" data-i="${i}" ${d}>Mark passed</button><button class="alt" data-act="fail" data-i="${i}" ${d}>Mark failed</button>`:''}</div>`:''}</div>`}).join('')}</div>
 <div class="card"><h3>Advance active studies</h3><div class="row"><label class="f">Weeks<input id="advW" type="number" min="1" step="1" value="1" ${can('advanceTime')?'':'disabled'}></label><button class="btn" data-act="advance" ${can('advanceTime')?'':'disabled'}>Apply weeks</button></div><p class="note">This adds weeks without moving the calendar. Journeys do both. GM, or players with permission.</p></div>`)},{acts:{
 async stSet(i,skill){const p=DB.players[i];if(!studyCan(i)||skill===p.skill)return render();
  if(p.weeks||p.periods){if(!await confirmDlg('Change study subject','Changing the subject resets its periods and study weeks.','Change subject'))return render();p.periods=0;p.weeks=0}
  const {sk,sp}=studySplit(skill),known=studyKnown(p,sk,sp);p.skill=skill;if(known!=null)p.level=known;else if(!skill)p.level=0;
  commit(`${p.name}: studying ${skill||'nothing'}${skill?` (${p.level<0?'untrained':'level '+p.level})`:''}`)},
 stSkill(el){ACTS.studies.stSet(+el.dataset.i,el.value)},
 stSpec(el){const p=DB.players[+el.dataset.i],{sk}=studySplit(p.skill);ACTS.studies.stSet(+el.dataset.i,el.value?`${sk} (${el.value})`:sk)},
 stLevel(el){const i=+el.dataset.i,p=DB.players[i];if(!studyCan(i))return;p.level=Math.max(-1,Math.min(6,Math.round(+el.value)));p.periods=Math.min(p.periods,studyNeed(p)-1);commit(`${p.name}: ${p.skill||'study'} level set to ${p.level<0?'untrained':p.level}`)},
 stUseKnown(b){const i=+b.dataset.i,p=DB.players[i],{sk,sp}=studySplit(p.skill),k=studyKnown(p,sk,sp);if(k==null||!studyCan(i))return;p.level=k;p.periods=Math.min(p.periods,studyNeed(p)-1);commit(`${p.name}: ${p.skill} level set to ${k<0?'untrained':k} from the crew stats`)},
 async field(el){const i=+el.dataset.i,p=DB.players[i],f=el.dataset.f;if(!studyCan(i))return;const v=Math.max(0,Math.floor(Number(el.value)||0));
  p[f]=f==='periods'?Math.min(v,studyNeed(p)-1):v;commit(`${p.name}: ${f} set to ${p[f]}`)},
 async eduRoll(b){const i=+b.dataset.i,p=DB.players[i];if(!studyCan(i)||!studyReady(p))return;const G=await pickCheck('study',i);if(!G)return;const a=d6(),c=d6(),ok=a+c+G.dm>=8;ACTS.studies.roll(i,ok,`${rollLine(a,c,G)} against 8+`)},
 pass(b){ACTS.studies.roll(+b.dataset.i,true)},fail(b){ACTS.studies.roll(+b.dataset.i,false)},
 roll(i,ok,how){const p=DB.players[i];if(!studyCan(i)||!studyReady(p))return;p.weeks-=8;const r=how?` (${how})`:'';
  if(!ok){commit(`${p.name} failed an Education roll in ${p.skill}; the period was not earned${r}`);return}
  p.periods++;if(p.periods<studyNeed(p)){commit(`${p.name} passed an Education roll in ${p.skill}: period ${p.periods} of ${studyNeed(p)}${r}`);return}
  const wasUntrained=p.level<0;p.level=wasUntrained?0:p.level+1;p.periods=0;
  /* a hub character sheet is updated straight away */
  const hc=typeof cbGet==='function'&&cbGet(p.id);if(hc&&hc.sh&&typeof shStudy==='function'&&shStudy(hc,p.skill,p.level)){commit(`${p.name} ${wasUntrained?'is now trained in':'completed training in'} ${p.skill}: level ${p.level}, updated on the character sheet${r}`);toast(`${p.name} reached ${p.skill} ${p.level}. The sheet is updated; spare weeks carry over.`);return}
  if(wasUntrained){commit(`${p.name} is now trained in ${p.skill} (level 0): untick Untrained for it on the character sheet${r}`);toast(`${p.name} is now trained in ${p.skill}. Update the sheet.`)}
  else{commit(`${p.name} completed training in ${p.skill}: raise it to level ${p.level} on the character sheet${r}`);toast(`${p.name} reached ${p.skill} ${p.level}. Update the sheet; spare weeks carry over.`)}},
 advance(){if(!can('advanceTime'))return;const n=num('advW');if(!Number.isSafeInteger(n)||n<1||n>10000)return toast('Enter whole weeks from 1 to 10,000.');DB.players.forEach(p=>{if(p.skill.trim())p.weeks+=n});commit(`Advanced active studies by ${n} week${n>1?'s':''}`)}}});

/* military pay */
const payWeeks=()=>Math.max(0,Math.floor((DB.calendar.day-DB.pay.last)/7));
const unpaidMissions=()=>DB.missions.filter(m=>m.status==='completed'&&m.bonusEnabled&&!DB.pay.paid.includes(m.id));
const payBonus=()=>unpaidMissions().reduce((a,m)=>a+Math.max(0,+m.bonusCredits||0),0);
const payOwed=()=>DB.pay.accrued+payWeeks()*DB.set.salary+payBonus();
function setSalary(rate){const w=payWeeks();DB.pay.accrued+=w*DB.set.salary;DB.pay.last+=w*7;DB.set.salary=rate}
page('pay','Pay',()=>{const P=DB.pay,w=payWeeks(),owed=payOwed();
 view('pay',head('Pay','Military pay and contract bonuses for everyone, then each character\'s own passive income (pensions, Holdings, stocks and the like) and debts. Passive income builds up weekly and is paid out at a friendly port.')+`<h3 class="paysec">Military pay and contract bonuses</h3>
 <div class="grid2"><div class="card"><small class="muted">Unpaid, per player</small><div class="big">${money(owed)}</div>
  <dl class="kv" style="margin-top:10px"><dt>Campaign day</dt><dd>${DB.calendar.day}</dd><dt>Paid up to day</dt><dd>${P.last}</dd><dt>Weekly rate</dt><dd>${money(DB.set.salary)}</dd><dt>Unpaid weeks</dt><dd>${w}</dd><dt>Earlier accrued pay</dt><dd>${money(P.accrued)}</dd></dl>
  ${unpaidMissions().map(m=>`<p class="small">${esc(m.title)}: contract bonus <b>${money(m.bonusCredits)}</b></p>`).join('')||'<p class="small muted">No unpaid mission bonuses.</p>'}
  <div class="acts"><button data-act="pay" ${can('payCrew')&&owed>0?'':'disabled'}>Pay all crew</button></div>
  <div class="row gm"><label class="f">Weekly pay per player<input id="payRate" type="number" min="0" step="1" value="${DB.set.salary}" ${gmOK()?'':'disabled'}></label><button class="btn alt" data-act="rate" ${gmOK()?'':'disabled'}>Save rate</button></div><p class="note gm">Changing the rate keeps what was already earned at the old rate.</p></div>
 <div class="card"><h3>Payroll invoices</h3><div class="list">${P.invoices.slice().reverse().map(x=>`<div class="item"><h4>Invoice · ${esc(longDate(x.endDay,x.start))}</h4><div class="meta">Pay period ${esc(longDate(x.startDay,x.start))} to ${esc(longDate(x.endDay,x.start))} · ${x.weeks} week${x.weeks===1?'':'s'} at ${money(x.rate)}</div><p>Base ${money(x.base)} · bonuses ${money(x.bonus)} · <b>${money(x.perPlayer)} per player</b> × ${x.crew}</p>${x.missions&&x.missions.length?`<p class="small muted">Bonuses: ${x.missions.map(esc).join(', ')}</p>`:''}<p class="small muted">Recorded ${esc(new Date(x.paidAt).toLocaleString())}</p></div>`).join('')||'<p class="empty">No payouts yet.</p>'}</div></div></div>`+incomeHTML())},{acts:{
 async pay(){if(!can('payCrew'))return;const owed=payOwed(),w=payWeeks(),n=DB.players.length;if(!owed)return;if(!await confirmDlg('Pay all crew',`Pay ${money(owed)} to each of ${n} crew members (${money(owed*n)} in total)? Unpaid salary is cleared and completed bonuses are marked paid.`,'Pay'))return;
  const ms=unpaidMissions();DB.pay.invoices.push({id:uid(),start:DB.calendar.start,startDay:DB.pay.from||0,endDay:DB.calendar.day,weeks:w,rate:DB.set.salary,base:DB.pay.accrued+w*DB.set.salary,bonus:payBonus(),perPlayer:owed,crew:n,missions:ms.map(m=>m.title),paidAt:new Date().toISOString()});
  DB.players.forEach(p=>p.credits+=owed);DB.pay.paid.push(...ms.map(m=>m.id));DB.pay.accrued=0;DB.pay.last+=w*7;DB.pay.from=DB.calendar.day;const sc=typeof scSettle==='function'?scSettle():'';commit(`Paid ${money(owed)} military pay to each of ${n} crew members${sc?'; '+sc:''}`)},
 rate(){if(!gmOK())return;const r=num('payRate');if(!Number.isSafeInteger(r)||r<0)return toast('Enter a whole number of credits, zero or more.');setSalary(r);commit('Set weekly military pay to '+money(r))}}});

/* ---------- personal passive income and debts (from the hub character sheets) ----------
   Homebrew: pensions and Holdings pay weekly, building up until the Traveller reaches a friendly port.
   Each sheet keeps: holdings [{name,weekly,paused}], income [{id,name,weekly,paused}] (stocks and anything else),
   debts [{id,name,owed,weekly}] and incLast (the campaign day income was last paid out). */
const incChars=()=>(typeof cbList==='function'?cbList():[]).filter(c=>c.sh&&!c.test);
function incFix(h,c){let ch=false;if(!Array.isArray(h.income)){h.income=[];ch=true}if(!Array.isArray(h.debts)){h.debts=[];ch=true;if(+h.debt>0)h.debts.push({id:uid(),name:'Debt from before the Call',owed:+h.debt,weekly:0})}if(h.incLast==null){h.incLast=DB.calendar.day;ch=true}
 if(ch&&c&&cbCan(c))setTimeout(cbSave,0);return h}
const incPension=h=>Math.round((+h.pension||0)/52);
const incWeekly=h=>incPension(h)+(h.holdings||[]).filter(x=>!x.paused).reduce((a,x)=>a+(+x.weekly||0),0)+(h.income||[]).filter(x=>!x.paused).reduce((a,x)=>a+(+x.weekly||0),0);
const incWeeks=h=>Math.max(0,Math.floor((DB.calendar.day-(h.incLast??DB.calendar.day))/7));
/* what paying out now gives: income for the unpaid weeks, less each debt's weekly payment (never more than is owed) */
function incDue(h){const w=incWeeks(h),gross=w*incWeekly(h),pays=(h.debts||[]).map(d=>Math.min(+d.owed||0,w*(+d.weekly||0)));return {w,gross,pays,net:gross-pays.reduce((a,b)=>a+b,0)}}
const incCan=c=>gm()||can('payCrew');
function incCard(c){const h=incFix(c.sh,c),p=shPlayer(c),ok=cbCan(c),D=incDue(h),debt=h.debts.reduce((a,d)=>a+(+d.owed||0),0);
 const line=(lbl,amt,extra='',acts='')=>`<tr><td>${lbl}${extra}</td><td class="n">${money(amt)}/wk</td><td class="n">${acts}</td></tr>`;
 return `<div class="card inccard"><h3>${esc(h.name)} <span class="muted small">${esc(cbPlayerName(c.player))}</span></h3>
  <p class="small">Cash <b>${p?money(p.credits):'\u2014'}</b> \u00b7 passive income <b>${money(incWeekly(h))}</b> a week${debt?` \u00b7 debts <b class="bad">${money(debt)}</b>`:''}</p>
  <table class="inctab"><tbody>
   ${h.pension?line('Pension',incPension(h),` <span class="muted small">${money(h.pension)} a year</span>`):''}
   ${(h.holdings||[]).map((x,i)=>line(`Holding: ${esc(x.name)}`,+x.weekly||0,x.paused?' <span class="bad small">paused</span>':'',ok?`<button class="btn small alt" data-act="incPause" data-c="${esc(c.id)}" data-l="holdings" data-i="${i}">${x.paused?'Resume':'Pause'}</button>`:'')).join('')}
   ${h.income.map((x,i)=>line(esc(x.name),+x.weekly||0,x.paused?' <span class="bad small">paused</span>':'',ok?`<button class="btn small alt" data-act="incPause" data-c="${esc(c.id)}" data-l="income" data-i="${i}">${x.paused?'Resume':'Pause'}</button><button class="btn small alt" data-act="incEdit" data-c="${esc(c.id)}" data-i="${i}">Edit</button><button class="btn small alt" data-act="incDel" data-c="${esc(c.id)}" data-l="income" data-i="${i}" aria-label="Remove">\u00d7</button>`:'')).join('')}
   ${!h.pension&&!(h.holdings||[]).length&&!h.income.length?'<tr><td class="muted" colspan="3">No passive income</td></tr>':''}
  </tbody></table>
  ${ok?`<button class="btn small alt" data-act="incEdit" data-c="${esc(c.id)}" data-i="-1">Add income (stocks, rent, a stipend\u2026)</button>`:''}
  <h4>Debts</h4><table class="inctab"><tbody>${h.debts.map((d,i)=>`<tr><td>${esc(d.name)}${+d.weekly?` <span class="muted small">pays ${money(d.weekly)}/wk from income</span>`:''}</td><td class="n ${+d.owed?'bad':''}">${money(d.owed)}</td><td class="n">${ok?`<button class="btn small alt" data-act="incRepay" data-c="${esc(c.id)}" data-i="${i}" ${+d.owed?'':'disabled'}>Pay from cash</button><button class="btn small alt" data-act="incDebt" data-c="${esc(c.id)}" data-i="${i}">Edit</button><button class="btn small alt" data-act="incDel" data-c="${esc(c.id)}" data-l="debts" data-i="${i}" aria-label="Remove">\u00d7</button>`:''}</td></tr>`).join('')||'<tr><td class="muted" colspan="3">No debts</td></tr>'}</tbody></table>
  ${ok?`<button class="btn small alt" data-act="incDebt" data-c="${esc(c.id)}" data-i="-1">Add a debt</button>`:''}
  <div class="incdue"><span>Unpaid: <b>${D.w}</b> week${D.w===1?'':'s'} \u00b7 <b>${money(D.net)}</b>${D.pays.some(x=>x)?` <span class="muted small">(${money(D.gross)} less ${money(D.gross-D.net)} to debts)</span>`:''}</span>${incCan(c)?`<button class="btn small" data-act="incPay" data-c="${esc(c.id)}" ${D.w?'':'disabled'}>Pay out (friendly port)</button>`:''}</div></div>`}
function incomeHTML(){const L=incChars();return `<h3 class="paysec">Personal income and debts</h3><p class="muted small">From each character\u2019s sheet. Pensions and Holdings come from character creation; add stocks or any other income. A Holding can be paused (for example when a Kharak raid cuts off the world it depends on). Paying out adds the unpaid weeks to their cash and takes each debt\u2019s weekly payment.</p>
 ${L.length&&incCan()?`<div class="acts"><button class="btn" data-act="incPayAll" ${L.some(c=>incDue(incFix(c.sh)).w)?'':'disabled'}>Pay out everyone\u2019s income</button></div>`:''}
 <div class="grid2">${L.map(incCard).join('')||'<p class="empty">No character sheets yet.</p>'}</div>`}
/* paying out: cash up, debts down, income clock moved on; noted on the sheet's change log and in the history */
function incPayOut(c){const h=incFix(c.sh),p=shPlayer(c),D=incDue(h);if(!D.w||!p)return null;
 p.credits=(+p.credits||0)+D.net;h.debts.forEach((d,i)=>{d.owed=Math.max(0,(+d.owed||0)-D.pays[i])});h.debts=h.debts.filter(d=>+d.owed>0||!+d.weekly);h.incLast=(h.incLast??DB.calendar.day)+D.w*7;
 c.shLog=c.shLog||[];c.shLog.push({id:uid(),at:Date.now(),by:cbMyId(),label:`Passive income paid out: ${D.w} week${D.w===1?'':'s'}, ${money(D.net)}`,path:null});cbSave();
 return `${h.name} ${money(D.net)} (${D.w} wk)`}
const INCOME_ACTS={
 incPause(b){const c=cbGet(b.dataset.c);if(!c||!cbCan(c))return;const L=incFix(c.sh)[b.dataset.l],i=+b.dataset.i,x=L&&L[i];if(!x)return;shSet(c,[b.dataset.l,i,'paused'],!x.paused,`${x.name}: income ${x.paused?'resumed':'paused'}`)},
 async incDel(b){const c=cbGet(b.dataset.c);if(!c||!cbCan(c))return;const l=b.dataset.l,L=incFix(c.sh)[l].slice(),x=L.splice(+b.dataset.i,1)[0];if(!x||!await confirmDlg('Remove',`Remove ${x.name}?`,'Remove',true))return;shSet(c,[l],L,'Removed '+x.name)},
 async incEdit(b){const c=cbGet(b.dataset.c);if(!c||!cbCan(c))return;const h=incFix(c.sh),i=+b.dataset.i,x=i>=0?h.income[i]:{id:uid(),name:'',weekly:0};
  const v=await dialog(i>=0?'Edit income':'Add income',`<label class="f">What it is<input id="inN" maxlength="80" value="${esc(x.name)}" placeholder="e.g. Shares in Teyara Shipping"></label><label class="f">Credits a week<input id="inW" type="number" min="0" step="1" value="${+x.weekly||0}"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>({name:$('inN').value.trim(),weekly:Math.max(0,Math.round(+$('inW').value||0))})}]);
  if(!v||!v.name)return;const L=h.income.slice();if(i>=0)L[i]={...x,...v};else L.push({...x,...v});shSet(c,['income'],L,(i>=0?'Edited income ':'Added income ')+v.name)},
 async incDebt(b){const c=cbGet(b.dataset.c);if(!c||!cbCan(c))return;const h=incFix(c.sh),i=+b.dataset.i,x=i>=0?h.debts[i]:{id:uid(),name:'',owed:0,weekly:0};
  const v=await dialog(i>=0?'Edit debt':'Add a debt',`<label class="f">Who it is owed to<input id="dbN" maxlength="80" value="${esc(x.name)}" placeholder="e.g. Loan shark on Teyara"></label><div class="row"><label class="f">Amount owed Cr<input id="dbO" type="number" min="0" step="1" value="${+x.owed||0}"></label><label class="f">Weekly payment from income Cr<input id="dbW" type="number" min="0" step="1" value="${+x.weekly||0}"></label></div>`,[{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>({name:$('dbN').value.trim(),owed:Math.max(0,Math.round(+$('dbO').value||0)),weekly:Math.max(0,Math.round(+$('dbW').value||0))})}]);
  if(!v||!v.name)return;const L=h.debts.slice();if(i>=0)L[i]={...x,...v};else L.push({...x,...v});shSet(c,['debts'],L,(i>=0?'Edited debt ':'Added debt ')+v.name)},
 async incRepay(b){const c=cbGet(b.dataset.c);if(!c||!cbCan(c))return;const h=incFix(c.sh),i=+b.dataset.i,d=h.debts[i],p=shPlayer(c);if(!d||!p)return;
  const v=await textDlg('Pay '+d.name,`Amount from cash (${money(p.credits)} available, ${money(d.owed)} owed)`,String(Math.min(+d.owed||0,+p.credits||0)),'number');if(v==null)return;const n=Math.round(+v);
  if(!(n>0))return toast('Enter a positive amount.');if(n>(+p.credits||0))return toast('Not enough cash.');const pay=Math.min(n,+d.owed||0);p.credits-=pay;
  r20Mute++;try{commit(`${h.name} paid ${money(pay)} towards ${d.name}`)}finally{r20Mute--}shSet(c,['debts',i,'owed'],(+d.owed||0)-pay,`Paid ${money(pay)} towards ${d.name}`)},
 incPay(b){const c=cbGet(b.dataset.c);if(!c||!incCan(c))return;const r=incPayOut(c);if(r)commit('Passive income paid out: '+r)},
 async incPayAll(){if(!incCan())return;const L=incChars().filter(c=>incDue(incFix(c.sh)).w);if(!L.length)return;if(!await confirmDlg('Pay out everyone\u2019s income',L.map(c=>`${c.sh.name}: ${money(incDue(c.sh).net)}`).join('\n'),'Pay out'))return;
  const r=L.map(incPayOut).filter(Boolean);const sc=typeof scSettle==='function'?scSettle():'';if(r.length||sc)commit(['Passive income paid out: '+r.join('; '),sc].filter(Boolean).join('; '))}};

Object.assign(ACTS.pay,INCOME_ACTS);
/* personal notes */
let noteView='mine',noteQ='',noteEdit=null;
page('notes','Notes',()=>{const mine=gm()?'gm':me().id,q=noteQ.toLowerCase();if(!gm()&&noteView==='all')noteView='mine';
 const list=DB.notes.filter(n=>noteView==='all'||(noteView==='mine'?n.owner===mine:n.shared&&n.owner!==mine)).filter(n=>!q||[n.title,n.body,n.category].join(' ').toLowerCase().includes(q)).sort((a,b)=>String(b.updated).localeCompare(String(a.updated)));
 const ed=noteEdit;
 view('notes',head('Personal Notes',`Notes for ${gm()?'the GM':esc(plabel(me()))}. Shared notes are visible to the whole crew. Choosing a character at the top is not a login, so keep private information out.`,'<button class="btn" data-act="new">New note</button>')+(ed?`<div class="card" style="margin-bottom:16px;border-color:#3a7f8c"><h3>${ed.id?'Edit note':'New note'}</h3><div class="row"><label class="f grow">Title<input id="nT" maxlength="120" value="${esc(ed.title)}"></label><label class="f">Category<input id="nC" maxlength="60" value="${esc(ed.category)}"></label></div><label class="f" style="margin-top:8px">Note<textarea id="nB" style="min-height:160px" maxlength="20000">${esc(ed.body)}</textarea></label><label class="check"><input type="checkbox" id="nS" ${ed.shared?'checked':''}> Share with the crew</label><div class="acts"><button data-act="save">Save note</button><button class="alt" data-act="cancel">Cancel</button></div></div>`:'')+`
 <div class="row" style="margin-bottom:14px"><label class="f">Show<select data-on="view"><option value="mine" ${noteView==='mine'?'selected':''}>My notes</option><option value="shared" ${noteView==='shared'?'selected':''}>Shared by others</option>${gm()?`<option value="all" ${noteView==='all'?'selected':''}>All notes (GM)</option>`:''}</select></label><label class="f grow">Search<input id="nQ" value="${esc(noteQ)}" data-live="search"></label></div>
 <div class="list">${list.map(n=>{const o=DB.players.find(p=>p.id===n.owner),ok=!DB.locked&&(gm()||n.owner===mine);return `<div class="item"><h4>${esc(n.title)}</h4><div class="meta">${esc(o?plabel(o):n.owner==='gm'?'GM':n.owner)} · ${n.shared?'shared':'private'} · ${esc(n.category||'General')} · ${esc(new Date(n.updated).toLocaleString())}</div><p>${esc(n.body)}</p>${ok?`<div class="acts"><button class="alt" data-act="edit" data-id="${n.id}">Edit</button><button class="danger" data-act="del" data-id="${n.id}">Delete</button></div>`:''}</div>`}).join('')||'<p class="empty">No notes found.</p>'}</div>`)},{acts:{
 new(){if(DB.locked)return;noteEdit={id:'',title:'',category:'',body:'',shared:false};render()},
 edit(b){const n=DB.notes.find(x=>x.id===b.dataset.id);if(n)noteEdit={...n};render()},cancel(){noteEdit=null;render()},
 view(el){noteView=el.value;render()},
 search(el){noteQ=el.value;const pos=el.selectionStart;render();const n=$('nQ');n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}},
 save(){if(DB.locked)return;const t=$('nT').value.trim();if(!t)return toast('Give the note a title.');const old=DB.notes.find(x=>x.id===noteEdit.id);if(old&&!gm()&&old.owner!==me().id)return;
  const n={id:old?old.id:uid(),owner:old?old.owner:gm()?'gm':me().id,title:t,category:$('nC').value.trim(),body:$('nB').value,shared:$('nS').checked,updated:new Date().toISOString()};if(old)Object.assign(old,n);else DB.notes.push(n);noteEdit=null;commit(`${old?'Edited':'Wrote'} note "${t}"`)},
 async del(b){const n=DB.notes.find(x=>x.id===b.dataset.id);if(!n||(!gm()&&n.owner!==me().id))return;if(!await confirmDlg('Delete note',`Delete "${n.title}"?`,'Delete',true))return;DB.notes=DB.notes.filter(x=>x!==n);commit(`Deleted note "${n.title}"`)}}});
