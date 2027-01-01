/* Characters > Builder: every player builds their Traveller in their own tab, the others can watch.
   Each character is a row holding the actions taken; cbengine.js replays them into the character. */
const CBV={tab:null,cache:new Map(),busy:false,seenHelp:{},view:'build'};
try{CBV.seenHelp=JSON.parse(localStorage.getItem('cb-help-seen')||'{}')}catch(e){}
const cbList=()=>DB.chars||(DB.chars=[]);
const cbGet=id=>cbList().find(c=>c.id===id);
const cbMyId=()=>gm()?'gm':(me()&&me().id);
const cbSet=()=>DB.cb||(DB.cb={});
/* who may change a character row: its player, or the GM */
function cbOwn(id){const c=cbGet(id);if(gm())return true;const m=cbMyId();return c?c.player===m:(id===m||id==='test-'+m)}
const cbCan=c=>!!c&&(gm()||c.player===cbMyId());
function cbRun(c){const key=c.id+'|'+JSON.stringify(c.A||[]);const hit=CBV.cache.get(c.id);if(hit&&hit.key===key)return hit.st;const st=CB.replay(c.A||[]);CBV.cache.set(c.id,{key,st});return st}
const cbName=c=>{if(!c)return '';const st=cbRun(c);return st.S.name||(c.test?'Test character':plabel(DB.players.find(p=>p.id===c.player)||{}))};
const cbPlayerName=pid=>{const p=DB.players.find(x=>x.id===pid);return p?p.player||p.name:pid==='gm'?'GM':pid};
/* the characters that build together: everyone's real characters, or the GM's test group */
function cbGroup(c){if(c.test){const ids=['test',...(cbSet().testGroup||[]).map(p=>'test-'+p)];return ids.map(id=>cbGet(id)).filter(Boolean)}
 return DB.players.filter(p=>!p.test).map(p=>cbGet(p.id)||{id:p.id,player:p.id,missing:true})}
function cbTabs(){const t=DB.players.filter(p=>!p.test).map(p=>({id:p.id,label:cbGet(p.id)?cbName(cbGet(p.id))+' \u00b7 '+(p.player||p.name):p.player||p.name,sub:p.player||'',mine:p.id===cbMyId()}));
 const m=cbMyId();if(gm()&&!DB.set.hideTest)t.push({id:'test',label:'Test lab',sub:'GM only',test:true});
 for(const pid of cbSet().testGroup||[])if(gm()||pid===m)t.push({id:'test-'+pid,label:'Test: '+cbPlayerName(pid),sub:'test',test:true});return t}
function cbSave(){persist();if(typeof schedulePush==='function')schedulePush(20)}
function cbNew(id){const test=id.startsWith('test');const pid=id==='test'?'gm':id.startsWith('test-')?id.slice(5):id;
 const c={id,player:pid,A:[],grp:{},conn:[],resp:{},help:null,created:new Date().toISOString()};if(test)c.test=true;if(id==='test')c.gmOnly=true;cbList().push(c);return c}

/* ---------- acting ---------- */
function cbAppend(c,a){if(!cbCan(c))return;const before=cbRun(c);c.A.push(a);const after=cbRun(c);
 if(after.err)toast('Builder problem: '+after.err);
 cbAnnounce(c,before.S,after.S,c.A.length-1);cbSave();render()}
/* post new rolls and finished terms to Roll20 */
function cbAnnounce(c,S0,S1,ai){if(typeof r20Say!=='function')return;const who=S1.name||cbName(c),opt={gm:!!c.test};
 for(const r of S1.rolls.slice(S0.rolls.length)){if(r.dice==='chars'){r20Say('builder',`${who}: characteristic rolls`,r.vals.join(', '),opt);continue}
  const d=r.use===1&&r.rr?r.rr:r.d;const parts=r.dms.map(x=>[x[1],x[0]]);
  r20Say('builder',`${who}: ${r.title}`,`${d.join('+')}${r.dms.map(x=>` ${CB.sgn(x[1])} ${x[0]}`).join('')} = ${r.total}${r.target!=null?` vs ${r.target}+`:''}`,{...opt,roll:{dice:r.raw,parts:parts.length?parts:[[0,'no DMs']],total:r.total,who,effect:r.target!=null?`Effect ${r.total-r.target<0?'\u2212':'+'}${Math.abs(r.total-r.target)}`:'',rest:r.ok==null?'':r.ok?'Success':'Failure'}})}
 if(S1.termsDone>S0.termsDone){const h=S1.hist.filter(Boolean).filter(x=>x.term===S0.term+1||x.term===S1.term).pop()||S1.hist[S1.term];
  const keep=(h?h.lines:[]).filter(l=>!l.secret&&!l.gm&&!/^(Rolled \d|.*: \d[\d+]* .*= -?\d+)/.test(l.text)).map(l=>l.text).slice(0,14);
  const t=(S1.tl||[]).find(x=>x.n===S0.term+1)||(S1.tl||[]).slice(-1)[0]||{};const gained=keep.filter(l=>/gained|rises to|is now/.test(l)).map(l=>l.replace(/\.$/,'')).slice(0,6);
  r20Say('builder',`${who}: term ${S0.term+1}`,[`${t.label||'Term '+(S0.term+1)}${t.rank?', '+t.rank:''}. Age ${S1.age}.`,(t.events||[]).join(' ').slice(0,300)||'No event.',gained.length?gained.join('; ')+'.':''].filter(Boolean).join('\n'),opt)}}
function cbRoll(c){const st=cbRun(c);if(!st.prompt||st.prompt.k!=='roll')return;cbAppend(c,{t:'roll',d:CB.diceFor(st.prompt),at:Date.now()})}
function cbPick(c,v){const st=cbRun(c);if(!st.prompt)return;const p=st.prompt;
 if(p.k==='form'||p.k==='wait')cbAppend(c,{t:'form',v,at:Date.now()});else cbAppend(c,{t:'pick',v,at:Date.now()})}
/* reroll the last roll for Reroll Points; the player then keeps either result */
function cbReroll(c){const st=cbRun(c),a=c.A[c.A.length-1];if(!a||a.t!=='roll'||a.rr)return;const r=st.S.rolls.find(x=>x.ai===c.A.length-1);if(!r||!r.rrCost||st.S.rp<r.rrCost)return;
 const p=r.dice==='3Dk2'?{dice:'3Dk2'}:{dice:r.dice};a.rr=CB.diceFor(p);a.use=null;cbSave();render()}
function cbKeep(c,use){const a=c.A[c.A.length-1];if(!a||!a.rr)return;const before=cbRun({...c,A:c.A.slice(0,-1)});a.use=use;const after=cbRun(c);cbAnnounce(c,before.S,after.S,c.A.length-1);cbSave();render()}
/* GM: cut the list at a roll; floating actions (connections, GM notes) after it are kept */
async function cbReverse(c,ai){if(!gm())return;const cut=c.A.slice(ai);const st=cbRun(c);
 const refund=st.S.rolls.filter(r=>r.ai>=ai).reduce((t,r)=>t+(r.cost||0),0);const n=cut.filter(a=>!CB.FLOAT.has(a.t)).length;
 const r0=st.S.rolls.find(r=>r.ai===ai);
 if(!await confirmDlg('Reverse roll',`Reverse "${r0?r0.title:'this step'}" and the ${n-1} step${n===2?'':'s'} after it for ${cbName(c)}?${refund?`\n\nThis gives them back ${refund} Reroll Point${refund>1?'s':''} spent on rerolls in those steps.`:''}`,'Reverse',true))return;
 c.A=c.A.slice(0,ai).concat(cut.filter(a=>CB.FLOAT.has(a.t)));cbSave();log(`Reversed a builder roll for ${cbName(c)}`);render()}
function cbFloat(c,a){if(!cbCan(c))return;c.A.push({...a,at:Date.now()});cbSave();render()}

/* ---------- group steps ---------- */
function cbGateOpen(c){const G=cbGroup(c);if(cbSet().gateOverride&&!c.test)return true;if(c.test&&cbSet().testGate)return true;
 if(G.some(x=>x.missing))return false;const S=G.map(x=>cbRun(x).S);if(S.some(s=>!s.species))return false;
 return c.test||S.filter(s=>s.species!=='Human').length<=2}
const cbHash=o=>JSON.stringify(o);
/* the skill package as a shared state worked out from everyone's votes, claims and approvals */
/* seeded shuffle, so simulated players pick the same way on every screen */
function cbRng(seed){let h=2166136261;for(const ch of seed)h=Math.imul(h^ch.charCodeAt(0),16777619);return ()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);h^=h>>>16;return (h>>>0)/4294967296}}
function cbPkg(c){const G=cbGroup(c).filter(x=>!x.missing),all=cbGroup(c);const nVote=all.length;
 const arrived=all.every(x=>!x.missing&&(['package','perks','equip','goal','done'].includes(cbRun(x).S.step)||cbRun(x).S.pkg));
 /* the test lab alone plays against four simulated players, so the split feels like a full party */
 const sim=c.test&&G.length===1;const virt=sim?[1,2,3,4].map(k=>({id:'V'+k,virtual:true,name:'Simulated player '+(k+1)})):[];
 const P2=[...G,...virt],n=P2.length;
 const st={arrived,G:P2,real:G,n:nVote,sim,stage:'wait'};if(!arrived)return st;
 if(cbSet().pkgPick&&!c.test)st.winner=cbSet().pkgPick;
 const votes=G.map(x=>x.grp&&x.grp.vote).filter(Boolean);st.votes=votes;
 if(!st.winner){if(votes.length<nVote){st.stage='vote';return st}
  const tally={};for(const v of votes)tally[v]=(tally[v]||0)+1;const max=Math.max(...Object.values(tally)),lead=Object.keys(tally).filter(k=>tally[k]===max);st.tally=tally;
  if(lead.length===1)st.winner=lead[0];
  else if(lead.length===2&&nVote===5&&max===2){const odd=G.find(x=>!lead.includes(x.grp.vote));st.tie={lead,by:odd.id};if(odd.grp.tie&&lead.includes(odd.grp.tie))st.winner=odd.grp.tie;else{st.stage='tie';return st}}
  else{st.stage='split';st.lead=lead;return st}}
 const skills=CB_T.packages[st.winner];st.skills=skills;let remaining=skills.map((s,i)=>i);const got={};G.forEach(x=>got[x.id]={skills:[],points:0});
 for(let round=1;round<20;round++){
  const pool=remaining.map(i=>'s'+i);if(remaining.length<n)for(let k=0;k<n-remaining.length;k++)pool.push('p'+k);
  const claims={};let complete=true;const used=new Set();st.round=round;st.pool=pool;st.claims=claims;
  if(sim){const rnd=cbRng(c.id+st.winner+round+(c.A.length>0?c.A[0].at||'':''));const order=P2.map(x=>x.id).sort(()=>0).map(id=>({id,r:rnd()})).sort((a,b)=>a.r-b.r).map(x=>x.id);
   const me=G[0];const mv=me.grp&&me.grp.claims&&me.grp.claims[round];
   for(const id of order){if(id===me.id){if(mv&&(pool.includes(mv)||mv==='x')&&!used.has(mv)){claims[id]=mv;if(mv!=='x')used.add(mv)}else{complete=false;break}continue}
    const free=pool.filter(v=>!used.has(v));const pick=free[Math.floor(rnd()*free.length)];claims[id]=pick;used.add(pick)}
   if(!complete){st.stage='claim';return st}}
  else{for(const x of G){const v=x.grp&&x.grp.claims&&x.grp.claims[round];if(v&&(pool.includes(v)||v==='x')&&(v==='x'||!used.has(v))){claims[x.id]=v;if(v!=='x')used.add(v)}else complete=false}
   if(!complete){st.stage='claim';return st}}
  const h=cbHash(claims);const okAll=G.length===1||G.every(x=>x.grp&&x.grp.ok&&x.grp.ok[round]===h);st.h=h;
  if(!okAll){st.stage='approve';return st}
  for(const x of G){const v=claims[x.id];if(v[0]==='s')got[x.id].skills.push(skills[+v.slice(1)]);else if(v[0]==='p')got[x.id].points++}
  remaining=remaining.filter(i=>!Object.values(claims).includes('s'+i));if(!remaining.length)break}
 st.stage='done';st.got=got;return st}
const cbWho=(P,id)=>{const x=(P.G||[]).find(y=>y.id===id);return x?(x.virtual?x.name:cbName(x)):''};
/* runs on the owner's device after every change: opens gates, finishes connections */
function cbAuto(){if(CBV.busy)return;CBV.busy=true;try{
 for(const c of cbList()){if(c.player!==cbMyId())continue;const st=cbRun(c);const p=st.prompt;
  if(p&&p.k==='wait'&&p.gate==='species'&&cbGateOpen(c)){c.A.push({t:'gate',at:Date.now()});cbSave();continue}
  if(p&&p.k==='wait'&&p.gate==='badluck'&&c.badLuck&&c.badLuck.ans){c.A.push({t:'gate',v:{ok:c.badLuck.ans==='yes'},at:Date.now()});c.badLuck.done=true;cbSave();continue}
  if(p&&p.k==='wait'&&p.gate==='package'){const P=cbPkg(c);if(P.stage==='done'&&P.got[c.id]){c.A.push({t:'gate',v:{name:P.winner,...P.got[c.id]},at:Date.now()});cbSave();continue}}
  // connections: apply our side once both agree
  for(const q of c.conn||[]){const o=cbGet(q.to);const r=o&&o.resp&&o.resp[q.id];if(!r)continue;const done=c.A.some(a=>a.t==='conn'&&a.id===q.id);
   if(!done&&(r.st==='accepted'||(r.st==='changed'&&q.status==='agreed'))){c.A.push({t:'conn',id:q.id,with:q.to,withName:cbName(o),skill:q.skill,at:Date.now()});cbSave()}}
  for(const o of cbList()){if(o.id===c.id)continue;for(const q of o.conn||[]){if(q.to!==c.id)continue;const r=c.resp&&c.resp[q.id];if(r&&r.st==='changed'&&q.status==='agreed'&&!c.A.some(a=>a.t==='conn'&&a.id===q.id)){c.A.push({t:'conn',id:q.id,with:o.id,withName:cbName(o),skill:r.skill,at:Date.now()});cbSave()}}}}
 }finally{CBV.busy=false}}
setInterval(()=>{if(typeof DB==='undefined'||!DB||!DB.chars)return;const n=cbList().reduce((t,c)=>t+c.A.length,0);cbAuto();if(cbList().reduce((t,c)=>t+c.A.length,0)!==n&&current==='builder')render()},700);
/* the GM hears about help requests wherever they are */
setInterval(()=>{if(typeof DB==='undefined'||!DB||!gm()||!DB.chars)return;for(const c of cbList()){const h=c.help;if(!h||h.done||CBV.seenHelp[c.id]===h.at||!$('dlg').hidden)continue;
 CBV.seenHelp[c.id]=h.at;try{localStorage.setItem('cb-help-seen',JSON.stringify(CBV.seenHelp))}catch(e){}
 dialog(`${cbPlayerName(c.player)} needs help`,`<p><b>${esc(cbName(c))}</b> asked for help in the character builder.</p>${h.msg?`<p class="note">${esc(h.msg)}</p>`:''}`,[{label:'Later',cls:'alt',value:false},{label:'Go to their tab',value:true}]).then(v=>{if(v){CBV.tab=c.id;go('builder');render()}});break}},1500);

/* ---------- drawing ---------- */
const CB_STEPS=[['identity','Name and species'],['gate','Everyone chooses a species'],['chars','Characteristics'],['bg','Background skills'],['terms','Careers, term by term'],['close','Close out careers'],['leftover','Leftover Reroll Points'],['package','Skill package (group)'],['perks','Perks'],['equip','Starting equipment'],['goal','Why did you answer the Call?'],['done','Finished']];
function cbRail(S){const at=CB_STEPS.findIndex(s=>s[0]===S.step);return `<ol class="cbrail">${CB_STEPS.map((s,i)=>`<li class="${i<at?'done':i===at?'now':''}">${esc(s[1])}${s[0]==='terms'&&S.term&&i<=at?` <span class="muted small">(${S.term})</span>`:''}</li>`).join('')}</ol>`}
const cbDie=n=>`<span class="cbdie">${n}</span>`;
const CB_GLOSS=[[/severely injured/i,'Severely injured: roll twice on the Injury table and keep the lower (worse) result.'],[/\binjured\b(?!.*severely)/i,'Injured: one roll on the Injury table. 1 is nearly killed (big characteristic losses), 6 is no lasting harm.'],[/disaster/i,'Disaster: roll on the Mishap table, but you stay in the career.'],[/life event/i,'Life Event: a 2D roll on the Life Events table (relationships, contacts, travel, crime\u2026).'],[/unusual event/i,'Unusual Event: a 1D roll for something strange (psionics, aliens, artefacts\u2026).'],[/prisoner career/i,'Prisoner career: you serve terms in prison until your advancement roll beats your Parole Threshold.'],[/benefit roll/i,'Benefit rolls are what you collect (cash or benefits) when you leave a career.'],[/\bmishap table\b/i,'A mishap usually ends the career and loses this term\u2019s Benefit roll.']];
function cbGloss(t){const o=[];for(const [re,x] of CB_GLOSS)if(re.test(t)&&!o.includes(x))o.push(x);return o}
/* the history lines a roll led to, until the next roll */
function cbAfter(S,ri){for(const h of S.hist){if(!h)continue;const k=h.lines.findIndex(l=>l.roll===ri);if(k<0)continue;const out=[];for(const l of h.lines.slice(k+1)){if(l.roll!=null)break;if(l.secret)continue;out.push(l.text)}return out}return []}
function cbRollHTML(r,c,isLast,S){if(!r)return '';const d=r.use===1&&r.rr?r.rr:r.d;const gmRev=gm()&&r.ai!=null?`<button class="btn small alt" data-act="cbRev" data-ai="${r.ai}" title="GM: reverse this roll and everything after it">\u21b6 Reverse</button>`:'';
 if(r.dice==='chars')return `<div class="cbroll"><div class="cbrt">${esc(r.title)}</div><div>${r.d.map((x,i)=>`<span class="cbset${i<2?' boon':''}">${x.map(cbDie).join('')}<b>${r.vals[i]}</b></span>`).join('')}</div><div class="muted small">The first two had a Boon (highest two of three dice).</div>${gmRev}</div>`;
 return `<div class="cbroll ${r.ok===true?'ok':r.ok===false?'bad':''}"><div class="cbrt">${esc(r.title)}</div><div class="cbrd">${d.map(cbDie).join('')}${r.dms.map(x=>`<span class="cbdm">${CB.sgn(x[1])} ${esc(x[0])}</span>`).join('')}<span class="cbtot">= ${r.total}</span>${r.target!=null?`<span class="cbtg">${r.target}+ ${r.ok?'success':'failure'}</span>`:''}</div>${r.rr?`<div class="muted small">Rerolled for ${r.cost} point${r.cost>1?'s':''}: first ${r.d.join('+')}, then ${r.rr.join('+')}. Kept the ${r.use===1?'second':'first'}.</div>`:''}${S?cbMeant(S,S.rolls.indexOf(r)):''}${S&&c?cbNoteBox(c,r)+cbAssocBoxes(c,S,S.rolls.indexOf(r)):''}${gmRev}</div>`}
function cbMeant(S,ri){const L=cbAfter(S,ri);if(!L.length)return '';const g=cbGloss(L.join(' '));return `<div class="cbmeant"><b>What it means</b><ul>${L.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${g.length?`<p class="muted small">${g.map(esc).join('<br>')}</p>`:''}</div>`}
function cbOpt(o,dis,sel){const d=dis||o.disabled;return `<button class="cbopt${sel?' sel':''}" data-act="cbSel" data-v="${esc(JSON.stringify(o.v))}" ${d?'disabled':''}><b>${esc(o.label)}</b>${o.desc?`<span>${esc(o.desc)}</span>`:''}${o.disabled&&o.why?`<em>${esc(o.why)}</em>`:''}</button>`}
function cbPromptHTML(c,st){const p=st.prompt,S=st.S,can=cbCan(c);if(!p)return `<div class="frame cbp"><p class="err">${esc(st.err||'Nothing to do.')}</p></div>`;
 const watch=can?'':`<p class="muted small">Watching ${esc(cbPlayerName(c.player))}'s builder. Only they (and the GM) can choose here.</p>`;
 const last=c.A[c.A.length-1];
 if(last&&last.t==='roll'&&last.rr&&last.use==null){const r=S.rolls.find(x=>x.ai===c.A.length-1);return `<div class="frame cbp"><h3>Keep which roll?</h3>${watch}<p>${esc(r?r.title:'')}: first roll ${last.d.join('+')}, reroll ${last.rr.join('+')}.</p><div class="cbopts"><button class="cbopt" data-act="cbKeep" data-u="0" ${can?'':'disabled'}><b>Keep the first: ${last.d.join('+')}</b></button><button class="cbopt" data-act="cbKeep" data-u="1" ${can?'':'disabled'}><b>Keep the reroll: ${last.rr.join('+')}</b></button></div></div>`}
 let body='';
 if(p.k==='roll'){p.dms=p.dms||[];const t=p.dms.reduce((a,b)=>a+b[1],0);body=`<h3>${esc(p.title)}</h3>${p.text?`<p class="muted">${esc(p.text)}</p>`:''}${p.dice!=='chars'?`<p>${p.dice==='3Dk2'?'3D, keep the highest two':p.dice}${p.dms.map(x=>` ${CB.sgn(x[1])} ${esc(x[0])}`).join('')}${p.target!=null?` \u2192 need ${p.target}+ (${p.target-t>12?'impossible':p.target-t<=2?'automatic':'roll '+(p.target-t)+'+'} on the dice)`:''}</p>`:''}<button class="btn" data-act="cbRoll" ${can?'':'disabled'}>Roll${p.dice==='chars'?' characteristics':' '+(p.dice==='3Dk2'?'3D':p.dice)}</button>${gm()?`<div class="row gm"><input id="cbDice" placeholder="${p.dice==='chars'?'e.g. 4,5,6 / 3,6,2 / 5,5 / 3,4 / 6,1 / 2,2':'dice, e.g. 3,5'}"><button class="btn small alt" data-act="cbDice">GM: use these dice</button></div>`:''}`}
 else if(p.k==='pick'){const groups={};for(const o of p.opts){const g=o.group||'';(groups[g]=groups[g]||[]).push(o)}
  const sig=c.id+':'+c.A.length,selV=CBV.sel&&CBV.sel.sig===sig?CBV.sel.v:undefined,so=selV!==undefined?p.opts.find(o=>JSON.stringify(o.v)===JSON.stringify(selV)):null;
  const conf=so&&can?`<div class="cbconfirm"><b>${esc(so.label)}</b>${so.desc?`<p>${esc(so.desc)}</p>`:''}${cbInfoHTML(so.v,S,p)}${cbGloss((so.label||'')+' '+(so.desc||'')).map(x=>`<p class="muted small">${esc(x)}</p>`).join('')}<button class="btn" data-act="cbConfirm">Confirm</button> <button class="btn alt" data-act="cbUnsel">Choose again</button></div>`:'';
  body=`${p.banner?`<div class="cbbanner">${esc(p.banner)}</div>`:''}<h3>${esc(p.title)}</h3>${p.text?`<p class="muted">${esc(p.text)}</p>`:''}${p.text?cbGloss(p.text).map(x=>`<p class="muted small">${esc(x)}</p>`).join(''):''}${Object.entries(groups).map(([g,os])=>`${g?`<h4 class="cbg">${esc(g)}</h4>`:''}<div class="cbopts${p.kind==='table'?' wide':''}">${os.map(o=>cbOpt(o,!can,so===o)).join('')}</div>`).join('')}${conf}${p.custom&&can?`<div class="row"><input id="cbCustom" placeholder="Type your own"><button class="btn small" data-act="cbCustom">Use it</button></div>`:''}`}
 else if(p.k==='form')body=cbFormHTML(c,p,S,can);
 else if(p.k==='wait')body=p.gate==='species'?cbGateHTML(c,S,can):p.gate==='badluck'?cbBadHTML(c,S,can):cbPkgHTML(c,S,can);
 else if(p.k==='done')body=`<h3>Finished</h3><p>${esc(S.name)} is ready for the Battle of Teyara.</p><button class="btn alt" data-act="cbView" data-v="sheet">Open the character sheet and story</button>`;
 return `<div class="frame cbp">${watch}${body}${can&&cbBackable(c)?`<p class="cbback"><button class="btn small alt" data-act="cbBack">\u2190 Back: undo my last choice</button></p>`:''}</div>`}
function cbBackable(c){for(let i=c.A.length-1;i>=0;i--){const a=c.A[i];if(CB.FLOAT.has(a.t))continue;return a.t==='pick'||a.t==='form'}return false}
function cbGateHTML(c,S,can){const G=cbGroup(c);const rows=G.map(x=>{const s=x.missing?null:cbRun(x).S;return `<tr><td>${esc(x.missing?cbPlayerName(x.player):cbName(x))}</td><td>${s&&s.species?esc(s.species):'<span class="muted">choosing\u2026</span>'}</td></tr>`}).join('');
 const nh=G.filter(x=>!x.missing&&cbRun(x).S.species&&cbRun(x).S.species!=='Human').length;
 return `<h3>Waiting for everyone to choose a species</h3><p class="muted">Nobody rolls characteristics until every player has chosen. At most two characters may be non-Human${c.test?' (not checked in the test lab)':''}.</p><table class="cbtable">${rows}</table>
 <p class="${nh>2?'bad':'good'}">${nh} non-Human of at most 2.</p>${can?`<button class="btn alt" data-act="cbChSpecies">Change my species</button>`:''}${gm()?` <button class="btn alt" data-act="cbGateOv">${(c.test?cbSet().testGate:cbSet().gateOverride)?'Stop overriding':'GM: let everyone continue'}</button>`:''}`}
function cbPkgHTML(c,S,can){const P=cbPkg(c);const mine=c.grp||{};
 if(!P.arrived){const G=cbGroup(c);return `<h3>Skill package</h3><p class="muted">The group chooses one package together once everyone gets here.</p><table class="cbtable">${G.map(x=>`<tr><td>${esc(x.missing?cbPlayerName(x.player):cbName(x))}</td><td>${x.missing?'not started':esc((CB_STEPS.find(s=>s[0]===cbRun(x).S.step)||[0,''])[1])}</td></tr>`).join('')}</table>`}
 const pk=Object.entries(CB_T.packages).map(([k,v])=>`<button class="cbopt${mine.vote===k?' sel':''}" data-act="cbVote" data-v="${esc(k)}" ${can?'':'disabled'}><b>${esc(k)}${P.tally&&P.tally[k]?` \u00b7 ${P.tally[k]} vote${P.tally[k]>1?'s':''}`:''}</b><span>${esc(CB_T.packageFor[k])}</span><span class="muted">${esc(v.join(', '))}</span></button>`).join('');
 if(P.stage==='vote'||P.stage==='split'||P.stage==='tie'){let extra='';
  if(P.stage==='split')extra=`<p class="warn">Tied between ${P.lead.join(', ')}. Talk it over and change votes${gm()?', or decide as GM below':''}.</p>`;
  if(P.stage==='tie'){const odd=cbGet(P.tie.by);extra=`<p class="warn">2\u20132 tie between ${P.tie.lead.join(' and ')}. ${esc(cbName(odd))} voted for the third package, so they break the tie.</p>${P.tie.by===c.id&&can?`<div class="cbopts">${P.tie.lead.map(k=>`<button class="cbopt" data-act="cbTie" data-v="${esc(k)}"><b>Choose ${esc(k)}</b></button>`).join('')}</div>`:''}`}
  return `<h3>Vote for a skill package</h3><p class="muted">${P.votes.length} of ${P.n} voted. You can change your vote until everyone has voted.</p>${extra}<div class="cbopts">${pk}</div>${gm()&&!c.test?`<div class="row"><select id="cbPkPick">${Object.keys(CB_T.packages).map(k=>`<option>${esc(k)}</option>`).join('')}</select><button class="btn small alt" data-act="cbPkGM">GM: decide the package</button></div>`:''}`}
 if(P.stage==='done')return `<h3>Skill package: ${esc(P.winner)}</h3><p>Everyone has their skills.</p>`;
 const label=v=>v==='x'?'Pass':v[0]==='s'?P.skills[+v.slice(1)]+' 1':'+1 perk point';
 const byItem={};for(const [id,v] of Object.entries(P.claims))byItem[v]=id;
 const G=P.G;const myClaim=P.claims[c.id];const valid=v=>v[0]!=='s'||CB.lvl(S,P.skills[+v.slice(1)])<1;const anyValid=P.pool.some(valid);
 const items=P.pool.map(v=>{const who=byItem[v];const lack=G.filter(x=>!x.virtual&&v[0]==='s'&&CB.lvl(cbRun(x).S,P.skills[+v.slice(1)])<1).map(cbName);
  return `<button class="cbopt${who===c.id?' sel':''}" data-act="cbClaim" data-v="${v}" ${!can||(who&&who!==c.id)||!valid(v)?'disabled':''}><b>${esc(label(v))}</b><span>${who?'Taken by '+esc(cbWho(P,who)):'Free'}</span>${v[0]==='s'?`<span class="muted">Lacking it: ${lack.length?esc(lack.join(', ')):'nobody'}</span>`:''}${!valid(v)?'<em>You already have it at 1 or more</em>':''}</button>`}).join('')+(anyValid?'':`<button class="cbopt${myClaim==='x'?' sel':''}" data-act="cbClaim" data-v="x" ${can?'':'disabled'}><b>Pass</b><span>Nothing left that you lack</span></button>`);
 const appr=P.stage==='approve'?`<p>Everyone has picked. Approve the split to lock it in${P.real.length>1?`: ${P.real.filter(x=>x.grp&&x.grp.ok&&x.grp.ok[P.round]===P.h).length} of ${P.real.length} approved`:''}.</p>${can?`<button class="btn" data-act="cbApprove" ${mine.ok&&mine.ok[P.round]===P.h?'disabled':''}>${mine.ok&&mine.ok[P.round]===P.h?'Approved':'Approve this split'}</button>`:''}`:`<p class="muted">Pick one item each. Changing a pick clears everyone's approval.</p>`;
 return `<h3>${esc(P.winner)} package, round ${P.round}</h3>${P.sim?'<p class="muted small">Test lab: four simulated players take random picks before or after you, like a real party.</p>':''}<table class="cbtable">${G.map(x=>`<tr><td>${esc(x.virtual?x.name:cbName(x))}</td><td>${P.claims[x.id]?esc(label(P.claims[x.id])):'<span class="muted">'+(x.virtual?'waits for you':'picking\u2026')+'</span>'}</td></tr>`).join('')}</table><div class="cbopts">${items}</div>${appr}`}

/* ---------- forms ---------- */
function cbFormHTML(c,p,S,can){const D=can?'':'disabled';const f=p.f;
 if(f==='identity'){const sp=Object.entries(CB_T.species);return `<h3>Name and species</h3><label class="f">Character name<input id="cbName" value="${esc(S.name||'')}" ${D}></label>
  <div class="cbopts">${sp.map(([k,v])=>{const lp=(DB.lorePages||[]).find(x=>x.cat==='races'&&String(x.title||'').toLowerCase().startsWith(k.toLowerCase()));return `<label class="cbopt cbsp">${lp&&lp.img?`<img src="${esc(lp.img)}" alt="" loading="lazy">`:''}<b><input type="radio" name="cbSp" value="${k}" ${D}> ${k}${Object.keys(v.mods).length?' \u00b7 '+Object.entries(v.mods).map(([a,b])=>a+' '+CB.sgn(b)).join(', '):''}</b>${v.traits.map(t=>`<span>${esc(t)}</span>`).join('')}${lp?`<a href="#lore/${esc(lp.id)}" target="_blank" class="small">Read the ${k} handout</a>`:''}</label>`}).join('')}</div>
  <label class="f">Who were you growing up? <span class="muted small">(optional: family, home world, what shaped you)</span><textarea id="cbGrow" rows="4" ${D}>${esc((c.story||{})['term:0']||'')}</textarea></label>
  <p class="muted small">Hocek and Avari careers are open only to their own species unless the GM unlocks one. At most two characters may be non-Human.</p>${c.test&&gm()?`<label class="check"><input type="checkbox" id="cbQuick"> Quick test character (skip straight to the group steps)</label>`:''}<button class="btn" data-act="cbForm" ${D}>Continue</button>`}
 if(f==='assign'){const opts=p.vals.map((v,i)=>`<option value="${i}">${v}</option>`).join('');const mods=CB_T.species[p.species].mods;
  return `<h3>Assign your characteristics</h3><p class="muted">Put each of your six rolls on one characteristic. ${p.species} modifiers are added afterwards${Object.keys(mods).length?': '+Object.entries(mods).map(([a,b])=>a+' '+CB.sgn(b)).join(', '):''}.</p><div class="cbassign">${CB.CHS.map((ch,i)=>`<label>${ch}<select id="cbA-${ch}" data-on="cbAssignPrev" ${D}><option value="">\u2014</option>${opts}</select><span id="cbAp-${ch}" class="muted small"></span></label>`).join('')}</div><p id="cbAmsg" class="small"></p><button class="btn" data-act="cbForm" ${D}>Lock in</button>`}
 if(f==='background'||f==='multi')return `<h3>${esc(p.title)}</h3><div class="cbchecks">${p.opts.map(o=>`<label class="check"><input type="checkbox" class="cbChk" value="${esc(o)}" ${D}> ${esc(o)}${CB.lvl(S,o)>=0?` <span class="muted small">(have ${CB.lvl(S,o)})</span>`:''}</label>`).join('')}</div><p class="muted">Choose exactly ${p.n}.</p><button class="btn" data-act="cbForm" ${D}>Continue</button>`;
 if(f==='uni'){const o=p.opts.map(x=>`<option>${esc(x)}</option>`).join('');return `<h3>University skills</h3><p class="muted">One skill at level 0 and one at level 1 now; graduating raises them to 1 and 2.</p><label class="f">Level 0 skill<select id="cbU0" ${D}>${o}</select></label><label class="f">Level 1 skill<select id="cbU1" ${D}>${o}</select></label><button class="btn" data-act="cbForm" ${D}>Continue</button>`}
 if(f==='ageing'){const row=(n,i,list,k)=>`<label>${k==='m'?'Mental':'Physical'} \u2212${n}<select id="cbAg-${k}${i}" ${D}>${list.map(x=>`<option>${x}</option>`).join('')}</select></label>`;
  return `<h3>Ageing</h3><p class="muted">Choose which characteristics drop. Each reduction goes on a different characteristic.</p><p>Now: ${CB.CHS.map(x=>x+' '+p.chars[x]).join(', ')}</p><div class="cbassign">${p.phys.map((n,i)=>row(n,i,CB.PHYS,'p')).join('')}${p.ment.map((n,i)=>row(n,i,CB.MENT,'m')).join('')}</div><button class="btn" data-act="cbForm" ${D}>Apply</button>`}
 if(f==='fresh')return `<h3>${esc(p.title)}</h3><p class="muted">Put the points on any characteristics (up to 15). Now: ${CB.CHS.map(x=>x+' '+p.chars[x]).join(', ')}</p><div class="cbassign">${CB.CHS.map(x=>`<label>${x} (${p.chars[x]})<input type="number" id="cbF-${x}" min="0" max="${p.pts}" value="0" ${D}></label>`).join('')}</div><button class="btn" data-act="cbForm" ${D}>Apply</button>`;
 if(f==='restore'){const L=p.lost||{};return `<h3>Restore characteristics</h3><p class="muted">Medical care can give back what your injuries took. You can restore up to the points each characteristic lost.</p><div class="cbassign">${Object.keys(L).filter(x=>L[x]>0).map(x=>`<label>${x} (now ${p.chars[x]}, lost ${L[x]})<input type="number" id="cbR-${x}" min="0" max="${L[x]}" value="${L[x]}" ${D}></label>`).join('')}</div>`+`<button class="btn" data-act="cbForm" ${D}>Apply</button>`;}
 if(f==='leftover')return cbLeftoverHTML(c,p,S,D);
 if(f==='perks')return cbPerksHTML(c,p,S,D);
 if(f==='equip')return `<h3>Starting equipment</h3><p class="muted">Spend up to Cr2,000 of your Cr${S.cash.toLocaleString('en-US')} on personal equipment (Core Rulebook equipment chapter). One item per line: name, then cost.</p><textarea id="cbEq" rows="6" placeholder="Medkit, 1000" ${D}></textarea><p id="cbEqMsg" class="small"></p><button class="btn" data-act="cbForm" ${D}>Buy</button>`;
 if(f==='goal'){const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
  return `<h3>Why did you answer the Call?</h3><p class="muted">Five weeks before the battle, the fleet was seen heading for Teyara and Humanity asked for volunteers. Why did ${esc(S.name)} go?</p><textarea id="cbGoal" rows="5" ${D}></textarea><h4>Birthday</h4><p class="muted small">After ${S.termsDone||0} term${S.termsDone===1?'':'s'} you are ${S.age} on ${CB.CALL.d} May ${CB.CALL.y}, the day of the Call. Pick the day you celebrate, and nudge your age if you like: time between terms, or how far into a new term you were, means people with the same number of terms aren’t all the same age.</p><div class="row"><select id="cbBM" ${D}>${months.map((m,i)=>`<option value="${i+1}">${m}</option>`).join('')}</select><input type="number" id="cbBD" min="1" max="31" value="1" ${D} aria-label="Day"><label class="f">Age at the Call<select id="cbBO" ${D}>${[-2,-1,0,1,2].filter(o=>S.age+o>=18).map(o=>`<option value="${o}" ${o===cbAgeOff(c,S)?'selected':''}>${S.age+o}${o?` (${o>0?'+':'−'}${Math.abs(o)} year${Math.abs(o)>1?'s':''})`:' (no change)'}</option>`).join('')}</select></label></div><button class="btn" data-act="cbForm" ${D}>Finish</button>`}
 return `<p>Unknown form ${esc(f)}</p>`}
function cbLeftoverHTML(c,p,S,D){const sk=Object.keys(CB_T.skills).filter(x=>x!=='Jack-of-all-Trades');
 return `<h3>Spend leftover Reroll Points (${p.rp})</h3><p class="muted">Anything you do not spend is lost.</p>
 <div class="cblo"><label>Raise a skill (to 0: 2 \u00b7 to 1: 3 \u00b7 to 2: 4 \u00b7 to 3: 5)<span class="row"><select id="cbLoS" ${D}>${sk.map(x=>`<option>${esc(x)}</option>`).join('')}</select><input id="cbLoSp" placeholder="speciality" ${D}><button class="btn small" data-act="cbLoAdd" data-t="skill" ${D}>Add</button></span></label>
 ${S.psi.awake?`<label>PSI +1 for 2 points (at most +2)<button class="btn small" data-act="cbLoAdd" data-t="psi" ${D}>Add</button></label>`:''}
 <label>1 perk point for 2 points<button class="btn small" data-act="cbLoAdd" data-t="perk" ${D}>Add</button></label>
 <label>One single point (once): Cr5,000 or a Contact<span class="row"><button class="btn small" data-act="cbLoAdd" data-t="one" data-p="cash" ${D}>Cr5,000</button><button class="btn small" data-act="cbLoAdd" data-t="one" data-p="contact" ${D}>A Contact</button></span></label>
 ${S.leftoverBuy?'':`<label>One extra Benefit (row 1: 2 points, +1 per row)<span class="row"><select id="cbLoC" ${D}>${[...new Set(Object.keys(S.careers).concat((S.stints||[]).map(x=>x.id)))].map(k=>`<option value="${k}">${esc(CB.CAR[k].name)}</option>`).join('')}</select><select id="cbLoR" ${D}>${[0,1,2,3,4,5,6].map(i=>`<option value="${i}">Row ${i+1}</option>`).join('')}</select><button class="btn small" data-act="cbLoAdd" data-t="ben" ${D}>Add</button></span></label>`}</div>
 <ul id="cbLoList" class="cblist"></ul><p id="cbLoMsg" class="small"></p><button class="btn" data-act="cbForm" ${D}>Done</button>`}
/* a skill's level for perks: the best speciality for level 1 perks, all specialities added up for level 3 */
function cbPerkLvl(S,sk,lv){if(lv===1||!CB_T.skills[sk])return CB.lvl(S,sk);let t=0;for(const [k,v] of Object.entries(S.skills))if(k.startsWith(sk+' ('))t+=v;return t}
function cbPerkOK(S,pk,chosen,raw){const l=cbPerkLvl(S,pk.skill,pk.lvl);if(pk.lvl===1)return l>=1||(!!raw&&S.rawTalent);return l>=3&&(chosen.some(x=>x.skill===pk.skill&&x.lvl===1)||(S.perks||[]).some(n=>CB_T.perks.some(q=>q.name===n&&q.skill===pk.skill&&q.lvl===1)))}
function cbPerksHTML(c,p,S,D){const by={};for(const pk of CB_T.perks)(by[pk.skill]=by[pk.skill]||[]).push(pk);
 return `<h3>Perks (${p.pts} point${p.pts===1?'':'s'})</h3>${S.rawTalent?'<p class="cbbanner">Raw Talent: you may take one level 1 perk without having its skill.</p>':''}<p class="muted">A level 1 perk needs the skill (or one of its specialities) at 1. A level 3 perk needs 3 levels (specialities added together) and that skill's level 1 perk; tick the level 1 perk first. Points you do not spend are kept for later.</p><p id="cbPkMsg" class="small"></p>
 <div class="cbperks">${Object.entries(by).map(([k,L])=>{const l=CB.lvl(S,k),l3=cbPerkLvl(S,k,3);return `<div class="cbperk${l>=1?'':' off'}"><b>${esc(k)} <span class="muted small">${l>=0?'level '+l+(CB_T.skills[k]&&l3!==l?` (${l3} across specialities)`:''):'untrained'}</span></b>${L.map(pk=>`<label class="check"><input type="checkbox" class="cbPk" ${cbPerkOK(S,pk,[],true)?'':'disabled'} data-skill="${esc(pk.skill)}" data-lvl="${pk.lvl}" data-cost="${pk.cost}" value="${esc(pk.name)}" data-on="cbPkCount" ${D}> <span><b>${esc(pk.name)}</b> (L${pk.lvl}, ${pk.cost} pt${pk.cost>1?'s':''}) <span class="muted small">${esc(pk.text)}</span></span></label>`).join('')}</div>`}).join('')}</div><button class="btn" data-act="cbForm" ${D}>Save perks</button>`}
let cbLo=[];
function cbFormValue(c,p,S){const f=p.f;
 if(f==='identity'){const gr=$('cbGrow')?$('cbGrow').value.trim():'';if(gr){c.story=c.story||{};c.story['term:0']=gr}const name=$('cbName').value.trim(),sp=(document.querySelector('input[name=cbSp]:checked')||{}).value;if(!name)return toast('Give your character a name.');if(!sp)return toast('Choose a species.');return {name,species:sp,quick:!!($('cbQuick')&&$('cbQuick').checked),fv:2}}
 if(f==='assign'){const v={};const used=new Set();for(const ch of CB.CHS){const x=$('cbA-'+ch).value;if(x==='')return toast('Assign every characteristic.');if(used.has(x))return toast('Each roll can only be used once.');used.add(x);v[ch]=+x}return v}
 if(f==='background'||f==='multi'){const v=[...document.querySelectorAll('.cbChk:checked')].map(x=>x.value);if(v.length!==p.n)return toast(`Choose exactly ${p.n}.`);return v}
 if(f==='uni'){const a=$('cbU0').value,b=$('cbU1').value;if(a===b)return toast('Choose two different skills.');return {l0:a,l1:b}}
 if(f==='ageing'){const ph=p.phys.map((n,i)=>({c:$('cbAg-p'+i).value,n})),me2=p.ment.map((n,i)=>({c:$('cbAg-m'+i).value,n}));if(new Set(ph.map(x=>x.c)).size!==ph.length)return toast('Each reduction must go on a different characteristic.');return {phys:ph,ment:me2}}
 if(f==='fresh'){const v={};let t=0;for(const x of CB.CHS){const n=Math.max(0,Math.floor(+$('cbF-'+x).value||0));if(p.chars[x]+n>15)return toast(`${x} cannot go above 15.`);v[x]=n;t+=n}if(t!==p.pts)return toast(`Share out exactly ${p.pts} point${p.pts>1?'s':''}.`);return v}
 if(f==='restore'){const v={},L=p.lost||{};for(const x of Object.keys(L)){if(!$('cbR-'+x))continue;const n=Math.max(0,+$('cbR-'+x).value||0);if(n>L[x])return toast(`${x} only lost ${L[x]}.`);v[x]=n}return v}
 if(f==='leftover'){return cbLo.slice()}
 if(f==='perks'){const ch=[...document.querySelectorAll('.cbPk:checked')].map(x=>({name:x.value,skill:x.dataset.skill,lvl:+x.dataset.lvl,cost:+x.dataset.cost}));const spent=ch.reduce((a,b)=>a+b.cost,0);if(spent>p.pts)return toast(`That costs ${spent}; you have ${p.pts}.`);let raws=0;for(const x of ch){if(cbPerkOK(S,x,ch))continue;if(cbPerkOK(S,x,ch,true)){raws++;continue}return toast(`${x.name}: prerequisites not met.`)}if(raws>1)return toast('Raw Talent covers only one perk you lack the skill for.');return {perks:ch.map(x=>x.name),spent}}
 if(f==='equip'){const items=$('cbEq').value.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const m=/^(.*?)[,\t]\s*(?:Cr)?([\d,]+)\s*$/.exec(l);return m?{name:m[1].trim(),cost:+m[2].replace(/,/g,'')}:{name:l,cost:0}});const t=items.reduce((a,b)=>a+b.cost,0);if(t>2000)return toast('At most Cr2,000.');if(t>S.cash)return toast('You do not have that much cash.');return {items}}
 if(f==='goal'){const g=$('cbGoal').value.trim();if(!g)return toast('Write a line or two about why you went.');return {goal:g,birth:{m:+$('cbBM').value,d:Math.max(1,Math.min(31,+$('cbBD').value||1)),off:Math.max(-2,Math.min(2,Math.round(+(($('cbBO')||{}).value)||0)))}}}}
function cbLoCost(S,x){if(x.t==='one')return 1;if(x.t==='skill')return x.cost;if(x.t==='ben')return x.row+2;return 2}

/* ---------- the character summary and sheet ---------- */
function cbSummary(c,S){const sk=Object.entries(S.skills).filter(([k,v])=>!(CB_T.skills[k]&&Object.keys(S.skills).some(x=>x.startsWith(k+' (')))).sort((a,b)=>a[0].localeCompare(b[0]));
 const own=cbCan(c);
 return `<div class="frame cbsum"><h3>${esc(S.name||'Unnamed')}</h3><p class="muted small">${esc(S.species||'')}${S.species?' \u00b7 ':''}age ${S.age} \u00b7 ${cbPlayerName(c.player)}</p>
 ${Object.keys(S.chars).length?`<div class="cbchars">${CB.CHS.map(x=>`<div><b>${S.chars[x]}</b><span>${x} ${CB.sgn(CB.dm(S.chars[x]))}</span></div>`).join('')}${S.psi.awake?`<div><b>${S.psi.psi}</b><span>PSI</span></div>`:''}</div>`:''}
 <p class="small">Reroll Points: <b>${S.rp}</b> \u00b7 Cash Cr${S.cash.toLocaleString('en-US')}${S.chits?` \u00b7 ${S.chits} Chit${S.chits>1?'s':''}`:''}${S.debt?` \u00b7 <span class="bad">debt Cr${S.debt.toLocaleString('en-US')}</span>`:''}</p>
 ${S.cur?`<p class="small">${esc(CB.CAR[S.cur.career].name)}: ${esc(CB.rankTitle(S,S.cur.career))}, ${S.careers[S.cur.career].terms} term${S.careers[S.cur.career].terms===1?'':'s'}${S.cur.career==='prisoner'?`, Parole Threshold ${S.careers.prisoner.parole}`:''}</p>`:''}
 <h4>Skills <span class="muted small">${CB.totalSkill(S)} of ${Object.keys(S.chars).length?CB.skillCap(S):'?'} levels</span></h4><p class="small">${sk.map(([k,v])=>`${esc(k)} ${v}`).join(', ')||'<span class="muted">None yet</span>'}</p>
 ${Object.keys(S.talents).length?`<h4>Talents</h4><p class="small">${Object.entries(S.talents).map(([k,v])=>`${k} ${v}`).join(', ')} <span class="muted">(${S.psi.type==='registered'?'Registered':'Undocumented'})</span></p>`:''}
 ${S.assoc.length?`<h4>Contacts and foes</h4><p class="small">${['Contact','Ally','Rival','Enemy'].map(t=>{const n=S.assoc.filter(a=>a.type===t).length;return n?`${n} ${t}${n>1?(t==='Ally'?'':'s').replace('Allys','Allies'):''}`:''}).filter(Boolean).join(', ').replace(/(\d+) Ally(?!\w)/g,(m,n)=>n>1?`${n} Allies`:m).replace(/Enemys/,'Enemies')}</p>`:''}
 ${S.items.length||S.holdings.length?`<h4>Gear and holdings</h4><p class="small">${S.items.map(i=>esc(i.name)).concat(S.holdings.map(h=>`Holding (${esc(h.name)}, Cr${h.weekly.toLocaleString('en-US')}/wk)`)).join(', ')}</p>`:''}
 ${S.conns.length?`<h4>Connections</h4><p class="small">${S.conns.map(x=>`${esc(cbName(cbGet(x.with))||x.with)}: ${esc(x.skill)}`).join(', ')}</p>`:''}
 ${(own||gm())&&S.secrets.length?`<h4>Secrets <span class="muted small">(only you and the GM see these)</span></h4><ul class="small">${S.secrets.map(x=>`<li>Term ${x.term}: ${esc(x.text)}</li>`).join('')}</ul>`:''}
 ${gm()&&S.gmItems.filter(x=>!x.done).length?`<h4>For the GM</h4><ul class="small">${S.gmItems.filter(x=>!x.done).map(x=>`<li>${esc(x.text)} <button class="btn small alt" data-act="cbResolve" data-id="${x.id}">Done</button></li>`).join('')}</ul>`:''}
 </div>`}
function cbHistHTML(c,S){const own=cbCan(c)||gm();const H=S.hist.filter(Boolean);if(!H.length)return '';
 return `<details class="frame cbhist" open><summary class="ptitle">History <i class="chev"></i></summary>${H.slice().reverse().map(h=>`<div class="cbterm"><h4>${esc(h.title)}</h4><ul>${h.lines.map(l=>{if(l.secret&&!own)return '';const r=l.roll!=null?S.rolls[l.roll]:null;const nk=r&&cbMajor(r)?cbNoteKey(r):null,nt=nk&&(c.story||{})[nk];return `<li class="${l.gm?'gmline':''}">${esc(l.secret&&own?l.text+' '+l.secret:l.text)}${r&&gm()&&r.ai!=null?` <button class="lnk" data-act="cbRev" data-ai="${r.ai}" title="Reverse this roll and everything after it">\u21b6</button>`:''}${nk&&cbCan(c)?` <button class="lnk" data-act="cbNoteEd" data-k="${esc(nk)}" title="Write or edit a story note">\u270e</button>`:''}${nt?`<div class="cbnote">\u270e ${esc(nt)}</div>`:''}</li>`}).join('')}</ul></div>`).join('')}</details>`}
function cbConnHTML(c,S){if(c.test||!['terms','close','leftover','package','perks','equip','goal','done'].includes(S.step))return '';const can=cbCan(c);
 const out=(c.conn||[]).map(q=>{const o=cbGet(q.to);const r=o&&o.resp&&o.resp[q.id];const done=c.A.some(a=>a.t==='conn'&&a.id===q.id);
  return `<li><b>${esc(o?cbName(o):q.to)}</b>: ${esc(r&&r.st==='changed'?r.desc:q.desc)} <span class="muted small">(you gain ${esc(q.skill)})</span> \u2014 ${done?'<span class="good">linked</span>':r?r.st==='declined'?'<span class="bad">declined</span>':r.st==='changed'?(q.status==='agreed'?'agreed':`they suggested changes ${can?`<button class="btn small" data-act="cbConnAgree" data-id="${q.id}">Agree</button>`:''}`):'accepted':'waiting for them'}</li>`}).join('');
 const inc=[];for(const o of cbList())for(const q of o.conn||[])if(q.to===c.id){const r=c.resp&&c.resp[q.id];const done=c.A.some(a=>a.t==='conn'&&a.id===q.id);
  inc.push(`<li><b>${esc(cbName(o))}</b> suggests: ${esc(q.desc)} \u2014 ${done?'<span class="good">linked</span>':r?r.st==='declined'?'declined':r.st==='changed'?'you suggested changes':'accepted':can?`<button class="btn small" data-act="cbConnAns" data-id="${q.id}" data-from="${o.id}" data-st="accepted">Accept</button> <button class="btn small alt" data-act="cbConnAns" data-id="${q.id}" data-from="${o.id}" data-st="changed">Change it</button> <button class="btn small alt" data-act="cbConnAns" data-id="${q.id}" data-from="${o.id}" data-st="declined">Decline</button>`:'waiting'}</li>`)}
 return `<div class="frame cbconn"><h4>Connections (${S.conns.length} of 2)</h4><p class="muted small">Link one of your events with another Traveller: you both gain one skill of your choice (not Jack-of-all-Trades, not above 3). Each connection must be with a different Traveller.</p>${out||inc.length?`<ul class="small">${out}${inc.join('')}</ul>`:''}${can&&S.conns.length+(c.conn||[]).filter(q=>!c.A.some(a=>a.t==='conn'&&a.id===q.id)).length<2?'<button class="btn small alt" data-act="cbConnNew">Suggest a connection</button>':''}</div>`}
function cbSkillList(S){return Object.entries(S.skills).filter(([k,v])=>!(CB_T.skills[k]&&Object.keys(S.skills).some(x=>x.startsWith(k+' (')))).sort((a,b)=>a[0].localeCompare(b[0]))}
function cbSheetHTML(c,S){const sk=cbSkillList(S);
 return `<div class="frame cbsheet"><h3>${esc(S.name)}</h3><p class="muted">${esc(S.species)} \u00b7 age ${S.age}${S.birth?` \u00b7 born ${S.birth.d} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][S.birth.m-1]} ${cbBirthYear(S)}`:''} \u00b7 played by ${esc(cbPlayerName(c.player))}</p>
 <div class="cbchars big">${CB.CHS.map(x=>`<div><b>${S.chars[x]}</b><span>${x} ${CB.sgn(CB.dm(S.chars[x]))}</span></div>`).join('')}${S.psi.awake?`<div><b>${S.psi.psi}</b><span>PSI</span></div>`:''}</div>
 <div class="grid2"><div><h4>Skills</h4><table class="cbtable">${sk.map(([k,v])=>`<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('')}</table></div>
 <div><h4>Careers</h4><ul class="small">${Object.values(S.careers).concat(S.stints||[]).map(r=>`<li>${esc(CB.CAR[r.id].name)} (${esc((CB.CAR[r.id].assignments.find(a=>a.id===r.asg)||{}).name||'')}): ${r.terms} term${r.terms===1?'':'s'}, ${r.officer?'officer rank '+r.oRank:'rank '+r.rank}</li>`).join('')}</ul>
 ${S.perks.length?`<h4>Perks</h4><p class="small">${S.perks.map(esc).join(', ')} \u00b7 ${S.perkPts} unspent point${S.perkPts===1?'':'s'}</p>`:''}
 ${Object.keys(S.talents).length?`<h4>Talents</h4><p class="small">${Object.entries(S.talents).map(([k,v])=>`${k} ${v}`).join(', ')}</p>`:''}
 ${cbAssocSheet(c,S)}
 ${S.conns.length?`<h4>Connections</h4><p class="small">${S.conns.map(x=>`${esc(cbName(cbGet(x.with))||x.with)}: ${esc(x.skill)}`).join(', ')}</p>`:''}
 <h4>Money</h4><p class="small">Cash Cr${S.cash.toLocaleString('en-US')} \u00b7 Requisition Chits ${S.chits}${S.pension?` \u00b7 pension Cr${S.pension.toLocaleString('en-US')}/yr`:''}${S.debt?` \u00b7 debt Cr${S.debt.toLocaleString('en-US')}`:''}${S.wayfarer?' \u00b7 Wayfarers\u2019 Circle Full Member':' \u00b7 Wayfarers\u2019 Circle Call Token'}</p>
 <h4>Gear</h4><p class="small">${S.items.map(i=>esc(i.name)+(i.sig?' (signature: '+esc(i.note)+')':'')).concat(S.equip.map(e=>esc(e.name))).join(', ')||'None'}</p>
 ${S.holdings.length?`<h4>Holdings</h4><p class="small">${S.holdings.map(h=>`${esc(h.name)}: Cr${h.weekly.toLocaleString('en-US')} a week`).join('; ')}</p>`:''}
 </div></div></div>`}
/* the suggested age nudge: a random −1, 0 or +1, chosen once per character and kept until they finish */
function cbAgeOff(c,S){CBV.ageOff=CBV.ageOff||{};if(!(c.id in CBV.ageOff)){const o=[-1,0,1].filter(x=>S.age+x>=18);CBV.ageOff[c.id]=o[Math.floor(Math.random()*o.length)]}return CBV.ageOff[c.id]}
function cbBirthYear(S){if(!S.birth)return null;const after=S.birth.m>CB.CALL.m||(S.birth.m===CB.CALL.m&&S.birth.d>CB.CALL.d);return CB.CALL.y-S.age-(after?1:0)}

function renderBuilder(){if(typeof shEnsure==='function')setTimeout(shEnsure,0);const tabs=cbTabs();if(!CBV.tab||!tabs.some(t=>t.id===CBV.tab))CBV.tab=(tabs.find(t=>t.mine)||tabs[0]||{}).id;
 const c=cbGet(CBV.tab),mineTab=cbOwn(CBV.tab);
 const tabH=`<div class="cbtabs">${tabs.map(t=>`<button class="chip" aria-pressed="${t.id===CBV.tab}" data-act="cbTab" data-v="${t.id}">${esc(t.label)}${t.mine?' (you)':''}</button>`).join('')}</div>`;
 const gmTools=gm()?`<details class="frame cbgm"><summary class="ptitle">GM tools <i class="chev"></i></summary><div class="row">
  ${c?`<select id="cbUnl">${CB_CAREERS.filter(x=>x.species).map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><button class="btn small alt" data-act="cbUnlock">Unlock career</button>
  <button class="btn small alt" data-act="cbGmRp" data-n="1">+1 Reroll Point</button><button class="btn small alt" data-act="cbGmRp" data-n="-1">\u22121 Reroll Point</button><button class="btn small alt" data-act="cbGmNote">Add a note</button><button class="btn small alt" data-act="cbRelease">End prison sentence</button><button class="btn small" data-act="cbEdit">Correct anything…</button>`:''}</div>
  <div class="row"><span class="muted small">Test with a player (they get a quick test character for the group steps):</span>${DB.players.filter(p=>!p.test).map(p=>`<label class="check"><input type="checkbox" data-on="cbTestP" value="${p.id}" ${(cbSet().testGroup||[]).includes(p.id)?'checked':''}> ${esc(p.player||p.name)}</label>`).join('')}</div>
  <div class="row"><label class="check"><input type="checkbox" data-on="cbHideTab" ${cbSet().hidden?'checked':''}> Hide the Builder from players</label><label class="check"><input type="checkbox" data-on="cbMusicT" ${cbSet().noMusic?'':'checked'}> Play species songs (in order, on repeat) while players build, from when they choose their species</label></div><p class="muted small">You can also choose for any player in their tab, enter dice by hand for a roll, override the species gate and decide the package.</p></details>`:'';
 if(cbSet().hidden&&!gm()){view('builder',head('Character builder','The GM has closed the builder.')+`<div class="frame"><p>All characters are finished. Their sheets are on the Crew page.</p></div>`);return}
 let body=gm()&&CBV.tab.startsWith('test')?`<p><button class="btn small danger" data-act="cbLabReset">Reset the test lab</button> <span class="muted small">Deletes all test characters so you can start fresh.</span></p>`:'';
 if(gm()&&CBV.tab.startsWith('test')&&c)body+=`<p><button class="btn small danger" data-act="cbReset">Reset test character</button></p>`;
 if(gm()&&!CBV.tab.startsWith('test')){const bk=(cbSet().resets||{})[CBV.tab];if(c)body+=`<p><button class="btn small danger" data-act="cbReset">Reset this builder</button> <span class="muted small">Sends ${esc(cbPlayerName(CBV.tab))} back to the Start building page.</span></p>`;else if(bk)body+=`<p><button class="btn small alt" data-act="cbResetUndo">Restore the reset character</button> <span class="muted small">${esc(bk.name||'Character')}, reset ${esc(new Date(bk.at).toLocaleString())}</span></p>`}
 if(!c){body+=mineTab?`<div class="frame cbp"><h3>${CBV.tab.startsWith('test')?'Test character':'Build your Traveller'}</h3><p class="muted">Every roll is made here and sent to Roll20. A roll cannot be repeated except with Reroll Points; the GM can reverse rolls if something goes wrong. Everything saves as you go.</p><button class="btn" data-act="cbStart">Start building</button></div>`:`<div class="frame"><p class="muted">${esc(cbPlayerName(CBV.tab))} has not started yet.</p></div>`}
 else if(CBV.peek&&CBV.peek[c.id]){body+=CBV.peek[c.id]==='rules'?cbIntroHTML(c,true):cbLoreHTML(c,true)}
 else if(!c.A.length&&(c.intro||0)<2){body+=(c.intro||0)===0?cbIntroHTML(c):cbLoreHTML(c)}
 else{body+=`<div class="row cbpeek"><button class="btn small alt" data-act="cbPeek" data-v="rules">${icon('book')} Building rules and perks</button><button class="btn small alt" data-act="cbPeek" data-v="story">${icon('book')} The galaxy in 2264</button></div>`;const pre=body;const st=cbRun(c),S=st.S;if(S.step==='done'&&c.player===cbMyId()&&typeof MUSIC!=='undefined'&&MUSIC.queue&&/ songs$/.test(MUSIC.queue.label))musicQueue(null);const lastR=S.rolls[S.rolls.length-1];const lastA=c.A.length-1;
  const rr=lastR&&lastR.ai===lastA&&c.A[lastA]&&c.A[lastA].t==='roll'&&!c.A[lastA].rr&&lastR.rrCost&&cbCan(c)&&S.step!=='done'?`<button class="btn small alt" data-act="cbReroll" ${S.rp<lastR.rrCost?'disabled':''}>Reroll for ${lastR.rrCost} Reroll Point${lastR.rrCost>1?'s':''} (${S.rp} left)</button>`:'';
  const helpB=cbCan(c)&&!gm()?`<button class="btn small alt" data-act="cbHelp">${c.help&&!c.help.done?'Help requested\u2026':'Ask the GM for help'}</button>`:gm()&&c.help&&!c.help.done?`<button class="btn small" data-act="cbHelpDone">Help request: mark done</button>`:'';
  const exp=`<button class="btn small alt" data-act="cbExport">Export as text</button>`;
  const views=S.done?`<div class="cbtabs"><button class="chip" aria-pressed="${CBV.view!=='sheet'}" data-act="cbView" data-v="build">Builder</button><button class="chip" aria-pressed="${CBV.view==='sheet'}" data-act="cbView" data-v="sheet">Character sheet</button>${exp}</div>`:`<div class="cbtabs">${exp}</div>`;
  if(S.done&&CBV.view==='sheet')body=pre+views+cbSheetHTML(c,S)+cbStoryEditHTML(c,S);
  else body=`${pre}${views}<div class="cbwrap"><aside><div class="cbrp"><b>${S.rp}</b><span>Reroll Points left</span><em>1D roll: 1 point \u00b7 2D roll: 2 points</em></div>${cbRail(S)}${helpB?`<p>${helpB}</p>`:''}</aside><main>${st.err?`<p class="err">${esc(st.err)}</p>`:''}${lastR&&S.step!=='done'?cbRollHTML(lastR,c,lastR.ai===lastA,S)+(rr?`<p>${rr}</p>`:''):''}${cbPromptHTML(c,st)}${cbConnHTML(c,S)}${cbHistHTML(c,S)}</main><aside>${cbSummary(c,S)}</aside></div>`}
 view('builder',head('Character builder','Build your Traveller term by term. Watch anyone else\u2019s build from their tab.')+tabH+gmTools+body);
 if(c){const st=cbRun(c);if(st.prompt&&st.prompt.k==='form'&&st.prompt.f==='leftover')cbLoDraw(st.S)}}
function cbLoDraw(S){const L=$('cbLoList');if(!L)return;const spent=cbLo.reduce((t,x)=>t+cbLoCost(S,x),0);L.innerHTML=cbLo.map((x,i)=>`<li>${esc(x.t==='skill'?`${x.skill} to ${x.to}`:x.t==='psi'?'PSI +1':x.t==='perk'?'1 perk point':x.t==='one'?(x.pick==='contact'?'A Contact':'Cr5,000'):`${CB.CAR[x.career].name} benefit row ${x.row+1}: ${CB.CAR[x.career].muster.ben[x.row]}`)} (${cbLoCost(S,x)}) <button class="lnk" data-act="cbLoDel" data-i="${i}">remove</button></li>`).join('');$('cbLoMsg').textContent=`${spent} of ${S.rp} points spent.`}

page('builder','Builder',renderBuilder,{acts:{
 cbPeek(b){CBV.peek=CBV.peek||{};const c=cbGet(CBV.tab);if(!c)return;CBV.peek[c.id]=b.dataset.v||'';render();const v=document.querySelector('.view:not([hidden])');if(v)v.scrollTop=0},
 cbStoryEd,
 cbTab:el=>{CBV.tab=el.dataset.v;CBV.view='build';render()},
 cbView:el=>{CBV.view=el.dataset.v;render()},
 cbEditText:async el=>{if(!gm())return;const k=el.dataset.k;const def=k==='introText'?CB_INTRO_DEFAULT:CB_LORE_DEFAULT;const cur=cbSet()[k]||def;
  const v=await dialog(k==='introText'?'Edit the welcome text':'Edit the galaxy text',`<p class="muted small">Blank line = new paragraph \u00b7 "## " = heading \u00b7 "- " or "1. " = list \u00b7 **bold** \u00b7 *italic*</p><textarea id="cbTxt" rows="18" style="width:100%">${esc(cur)}</textarea>`,[{label:'Cancel',cls:'alt',value:null},{label:'Reset to the original',cls:'alt',value:'__reset'},{label:'Save',value:()=>$('cbTxt').value}]);
  if(v===null||v===undefined)return;if(v==='__reset')delete cbSet()[k];else cbSet()[k]=v;commit('Edited the character builder '+(k==='introText'?'welcome':'galaxy')+' text')},
 cbListen:el=>cbListen(el.dataset.k),
 cbIntro:()=>{if(cbVoice){cbVoice.pause();cbVoiceK=null}const c=cbGet(CBV.tab);if(!cbCan(c))return;c.intro=(c.intro||0)+1;cbSave();render();window.scrollTo(0,0);const v=document.querySelector('.view:not([hidden])');if(v)v.scrollTop=0},
 cbIntroBack:()=>{if(cbVoice){cbVoice.pause();cbVoiceK=null}const c=cbGet(CBV.tab);if(!cbCan(c))return;c.intro=0;cbSave();render()},
 cbExport:()=>cbExport(cbGet(CBV.tab)),
 cbNoteEd:async el=>{const c=cbGet(CBV.tab);if(!cbCan(c))return;const k=el.dataset.k;const v=await textDlg('Story note','What happened, in your own words',(c.story||{})[k]||'');if(v===null)return;c.story=c.story||{};if(v.trim())c.story[k]=v.trim();else delete c.story[k];cbSave();render()},
 cbStart:()=>{if(!cbOwn(CBV.tab))return;if(DB.locked&&!gm())return toast('The hub is locked.');cbNew(CBV.tab);cbLo=[];cbSave();render()},
 cbRoll:()=>cbRoll(cbGet(CBV.tab)),
 cbBad:el=>{if(gm())cbBadAnswer(cbGet(CBV.tab),el.dataset.v)},
 cbDice:()=>{const c=cbGet(CBV.tab),st=cbRun(c),p=st.prompt;if(!gm()||!p||p.k!=='roll')return;const raw=$('cbDice').value.trim();let d;
  if(p.dice==='chars'){d=raw.split('/').map(g=>g.split(/[ ,]+/).filter(Boolean).map(Number));if(d.length!==6||d.some((g,i)=>g.length!==(i<2?3:2)))return toast('Six groups: two of three dice, then four of two, separated by /.')}
  else{d=raw.split(/[ ,]+/).filter(Boolean).map(Number);const need=p.dice==='1D'||p.dice==='D3'?1:p.dice==='3Dk2'?3:2;if(d.length!==need)return toast(`Enter ${need} dice.`)}
  if([].concat(...d.map(x=>[].concat(x))).some(x=>!(x>=1&&x<=6)))return toast('Dice are 1 to 6.');cbAppend(c,{t:'roll',d,at:Date.now(),gmDice:true})},
 cbEdit:async()=>{const c=cbGet(CBV.tab);const v=await dialog('GM: correct this character',`<p class="muted small">For rare hang-ups: the change is added to the history and stays even if earlier rolls are reversed.</p><label class="f">What<select id="geW"><option value="char">Characteristic (STR–SOC, PSI)</option><option value="skill">Skill level (blank removes)</option><option value="talent">Talent level (blank removes)</option><option value="rank">Rank in current career</option><option value="rp">Reroll Points</option><option value="cash">Cash</option><option value="chits">Requisition Chits</option><option value="debt">Debt</option><option value="age">Age</option><option value="perkPts">Perk points</option><option value="pension">Pension</option><option value="assoc">Add a Contact, Ally, Rival or Enemy</option><option value="item">Add an item</option></select></label><label class="f">Name <span class="muted small">(characteristic, skill such as "Pilot (Spacecraft)", talent, or Contact/Ally/Rival/Enemy)</span><input id="geK"></label><label class="f">Value <span class="muted small">(number, note or item name)</span><input id="geV"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Apply',value:()=>({what:$('geW').value,key:$('geK').value.trim(),v:$('geV').value.trim()})}]);
  if(!v)return;if(['char','skill','talent','assoc'].includes(v.what)&&!v.key)return toast('Give a name.');if(v.what==='char')v.key=v.key.toUpperCase();if(v.what==='assoc')v.key=v.key[0].toUpperCase()+v.key.slice(1).toLowerCase();cbFloat(c,{t:'gmset',...v})},
 cbPick:el=>cbPick(cbGet(CBV.tab),JSON.parse(el.dataset.v)),
 cbSel:el=>{const c=cbGet(CBV.tab);CBV.sel={sig:c.id+':'+c.A.length,v:JSON.parse(el.dataset.v)};render();const b=document.querySelector('.view:not([hidden]) .cbconfirm');if(b)b.scrollIntoView({block:'nearest'})},
 cbUnsel:()=>{CBV.sel=null;render()},
 cbConfirm:()=>{const c=cbGet(CBV.tab);if(!CBV.sel||CBV.sel.sig!==c.id+':'+c.A.length)return;const v=CBV.sel.v;CBV.sel=null;cbPick(c,v)},
 cbBack:()=>{const c=cbGet(CBV.tab);if(!cbCan(c)||!cbBackable(c))return;let i=c.A.length-1;while(i>=0&&CB.FLOAT.has(c.A[i].t))i--;c.A.splice(i,1);CBV.sel=null;cbSave();render()},
 cbLabReset:async()=>{if(!gm())return;if(!await confirmDlg('Reset the test lab','Delete the test character and every test player\u2019s quick character, and clear the test overrides, so you can start over?','Reset everything',true))return;
  DB.chars=cbList().filter(x=>!x.test);for(const k of [...CBV.cache.keys()])if(k.startsWith('test'))CBV.cache.delete(k);const s=cbSet();delete s.testGate;CBV.sel=null;commit('')},
 cbReset:async()=>{const c=cbGet(CBV.tab);if(!c)return;if(c.test){if(!cbCan(c)||!await confirmDlg('Reset test character',`Delete ${cbName(c)} and every roll, so the test starts over?`,'Delete and restart',true))return;DB.chars=cbList().filter(x=>x!==c);CBV.cache.delete(c.id);commit('');return}
  if(!gm())return;const nm=cbName(c),pn=cbPlayerName(c.player);
  if(!await confirmDlg('Reset this builder',`Send ${pn} back to the Start building page? This removes ${nm}: every roll, choice and term${c.sh?', and the finished character sheet on the Crew page':''}. Roll20 is not changed. You can restore it from this tab until you reset ${pn} again.`,'Reset the builder',true))return;
  const s=cbSet();(s.resets=s.resets||{})[c.player]={at:new Date().toISOString(),name:nm,row:JSON.parse(JSON.stringify(c))};
  DB.chars=cbList().filter(x=>x!==c);CBV.cache.delete(c.id);if(CBV.peek)delete CBV.peek[c.id];commit(`Reset ${pn}’s character builder`)},
 cbResetUndo:async()=>{if(!gm())return;const s=cbSet(),bk=(s.resets||{})[CBV.tab];if(!bk||cbGet(CBV.tab))return;
  if(!await confirmDlg('Restore the character',`Bring back ${bk.name} exactly as it was when it was reset?`,'Restore'))return;
  cbList().push(bk.row);delete s.resets[CBV.tab];commit(`Restored ${bk.name} in the character builder`)},
 cbCustom:()=>{const v=$('cbCustom').value.trim();if(v)cbPick(cbGet(CBV.tab),v)},
 cbKeep:el=>cbKeep(cbGet(CBV.tab),+el.dataset.u),
 cbReroll:()=>cbReroll(cbGet(CBV.tab)),
 cbRev:el=>cbReverse(cbGet(CBV.tab),+el.dataset.ai),
 cbForm:()=>{const c=cbGet(CBV.tab),st=cbRun(c);if(!cbCan(c)||!st.prompt)return;const v=cbFormValue(c,st.prompt,st.S);if(v===undefined)return;if(st.prompt.f==='identity'&&c.player===cbMyId())cbSong(v.species);if(st.prompt.f==='leftover')cbLo=[];cbPick(c,v)},
 cbAssignPrev:()=>{const c=cbGet(CBV.tab),st=cbRun(c);const p=st.prompt;const mods=CB_T.species[p.species].mods;const used={};let dup=false;for(const ch of CB.CHS){const x=$('cbA-'+ch).value;if(x!==''){if(used[x])dup=true;used[x]=1}const v=x===''?null:p.vals[+x]+(mods[ch]||0);$('cbAp-'+ch).textContent=v==null?'':`${v} (DM ${CB.sgn(CB.dm(v))})`}$('cbAmsg').textContent=dup?'Each roll can only be used once.':'';$('cbAmsg').className=dup?'small bad':'small'},
 cbPkCount:()=>{const c0=cbGet(CBV.tab),S0=cbRun(c0).S;let chosen=[...document.querySelectorAll('.cbPk:checked')].map(x=>({skill:x.dataset.skill,lvl:+x.dataset.lvl}));
  for(const x of document.querySelectorAll('.cbPk')){const ok=cbPerkOK(S0,{skill:x.dataset.skill,lvl:+x.dataset.lvl},chosen,true);x.disabled=!ok;if(!ok&&x.checked){x.checked=false;chosen=chosen.filter(y=>!(y.skill===x.dataset.skill&&y.lvl===+x.dataset.lvl))}}
  const ch=[...document.querySelectorAll('.cbPk:checked')];const t=ch.reduce((a,b)=>a+ +b.dataset.cost,0);const c=cbGet(CBV.tab),st=cbRun(c);$('cbPkMsg').textContent=`${t} of ${st.prompt.pts} points chosen.`;$('cbPkMsg').className=t>st.prompt.pts?'small bad':'small'},
 cbLoAdd:el=>{const c=cbGet(CBV.tab),S=cbRun(c).S;const t=el.dataset.t;let x;
  if(t==='skill'){let sk=$('cbLoS').value;const sp=$('cbLoSp').value.trim();if(CB_T.skills[sk]&&sp)sk=`${sk} (${sp})`;const cur=CB.lvl(S,sk);const planned=cbLo.filter(y=>y.t==='skill'&&y.skill===sk).length;const from=Math.max(cur,-1)+planned;const to=from+1;if(to>3)return toast('Not above level 3.');if(CB_T.skills[sk.replace(/ \(.*/,'')]&&to>=1&&!sp)return toast('Type the speciality for level 1 or more.');x={t,skill:sk,to,cost:CB_T.skillBuy[String(to)]}}
  else if(t==='psi'){if(S.psiBought+cbLo.filter(y=>y.t==='psi').length>=2)return toast('At most +2 PSI.');x={t}}
  else if(t==='perk')x={t};else if(t==='one'){if(cbLo.some(y=>y.t==='one'))return toast('Only one single point can be spent this way.');x={t,pick:el.dataset.p}}else{if(cbLo.some(y=>y.t==='ben'))return toast('Only one extra Benefit.');x={t,career:$('cbLoC').value,row:+$('cbLoR').value}}
  if(cbLo.reduce((s,y)=>s+cbLoCost(S,y),0)+cbLoCost(S,x)>S.rp)return toast('Not enough points.');cbLo.push(x);cbLoDraw(S)},
 cbLoDel:el=>{cbLo.splice(+el.dataset.i,1);cbLoDraw(cbRun(cbGet(CBV.tab)).S)},
 cbChSpecies:async()=>{const c=cbGet(CBV.tab);const v=await dialog('Change species',`<div class="cbopts">${Object.keys(CB_T.species).map(k=>`<label class="cbopt"><input type="radio" name="cbSp2" value="${k}"> <b>${k}</b></label>`).join('')}</div>`,[{label:'Cancel',cls:'alt',value:null},{label:'Change',value:()=>(document.querySelector('input[name=cbSp2]:checked')||{}).value}]);if(v)cbAppend(c,{t:'form',v:{species:v},at:Date.now()})},
 cbGateOv:()=>{const c=cbGet(CBV.tab);if(c.test)cbSet().testGate=!cbSet().testGate;else cbSet().gateOverride=!cbSet().gateOverride;commit(c.test?'':'Changed the species gate override')},
 cbVote:el=>{const c=cbGet(CBV.tab);if(!cbCan(c))return;c.grp=c.grp||{};c.grp.vote=el.dataset.v;cbSave();render()},
 cbTie:el=>{const c=cbGet(CBV.tab);c.grp.tie=el.dataset.v;cbSave();render()},
 cbPkGM:()=>{cbSet().pkgPick=$('cbPkPick').value;commit('Decided the skill package: '+cbSet().pkgPick)},
 cbClaim:el=>{const c=cbGet(CBV.tab);if(!cbCan(c))return;const P=cbPkg(c);c.grp=c.grp||{};c.grp.claims=c.grp.claims||{};c.grp.claims[P.round]=c.grp.claims[P.round]===el.dataset.v?null:el.dataset.v;cbSave();render()},
 cbApprove:()=>{const c=cbGet(CBV.tab);const P=cbPkg(c);c.grp.ok=c.grp.ok||{};c.grp.ok[P.round]=P.h;cbSave();render()},
 cbHelp:async()=>{const c=cbGet(CBV.tab);const v=await textDlg('Ask the GM for help','What do you need? (optional)','');if(v===null)return;c.help={at:Date.now(),msg:v};cbSave();toast('The GM has been asked.');render()},
 cbHelpDone:()=>{const c=cbGet(CBV.tab);c.help.done=true;cbSave();render()},
 cbResolve:el=>cbFloat(cbGet(CBV.tab),{t:'resolve',id:el.dataset.id}),
 cbUnlock:()=>cbFloat(cbGet(CBV.tab),{t:'unlock',career:$('cbUnl').value}),
 cbGmRp:el=>cbFloat(cbGet(CBV.tab),{t:'gmrp',n:+el.dataset.n}),
 cbRelease:()=>cbFloat(cbGet(CBV.tab),{t:'release'}),
 cbGmNote:async()=>{const v=await textDlg('GM note','Note for this character\u2019s history','');if(v)cbFloat(cbGet(CBV.tab),{t:'gmnote',text:v})},
 cbTestP:el=>{const s=cbSet();s.testGroup=(s.testGroup||[]).filter(x=>x!==el.value);if(el.checked)s.testGroup.push(el.value);commit('')},
 cbMusicT:el=>{cbSet().noMusic=!el.checked;commit('')},
 cbHideTab:el=>{cbSet().hidden=el.checked;commit(el.checked?'Hid the builder from players':'Opened the builder to players')},
 cbConnNew:async()=>{const c=cbGet(CBV.tab),S=cbRun(c).S;const others=cbList().filter(o=>!o.test&&o.id!==c.id&&!S.conns.some(x=>x.with===o.id)&&!(c.conn||[]).some(q=>q.to===o.id));if(!others.length)return toast('Nobody else to connect with yet.');
  const v=await dialog('Suggest a connection',`<label class="f">With<select id="cnTo">${others.map(o=>`<option value="${o.id}">${esc(cbName(o))}</option>`).join('')}</select></label><label class="f">What happened<textarea id="cnD" rows="3" placeholder="We served on the same ship when..."></textarea></label><label class="f">The skill you gain<select id="cnS">${Object.keys(CB_T.skills).filter(x=>x!=='Jack-of-all-Trades').map(x=>`<option>${x}</option>`).join('')}</select></label><label class="f">Speciality (if it has one)<input id="cnSp"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Send',value:()=>({to:$('cnTo').value,desc:$('cnD').value.trim(),skill:$('cnS').value,sp:$('cnSp').value.trim()})}]);
  if(!v||!v.desc)return;let sk=v.skill;if(CB_T.skills[sk]){if(!v.sp)return toast('That skill needs a speciality.');sk+=` (${v.sp})`}c.conn=c.conn||[];c.conn.push({id:uid(),to:v.to,desc:v.desc,skill:sk,status:'pending',term:S.term});cbSave();render()},
 cbConnAns:async el=>{const c=cbGet(CBV.tab);const st=el.dataset.st;const from=cbGet(el.dataset.from);const q=from.conn.find(x=>x.id===el.dataset.id);c.resp=c.resp||{};
  if(st==='declined'){c.resp[q.id]={st};cbSave();render();return}
  const v=await dialog(st==='accepted'?'Accept the connection':'Suggest changes',`${st==='changed'?`<label class="f">What happened<textarea id="cnD" rows="3">${esc(q.desc)}</textarea></label>`:`<p>${esc(q.desc)}</p>`}<label class="f">The skill you gain<select id="cnS">${Object.keys(CB_T.skills).filter(x=>x!=='Jack-of-all-Trades').map(x=>`<option>${x}</option>`).join('')}</select></label><label class="f">Speciality (if it has one)<input id="cnSp"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:st==='accepted'?'Accept':'Send back',value:()=>({desc:$('cnD')?$('cnD').value.trim():q.desc,skill:$('cnS').value,sp:$('cnSp').value.trim()})}]);
  if(!v)return;let sk=v.skill;if(CB_T.skills[sk]){if(!v.sp)return toast('That skill needs a speciality.');sk+=` (${v.sp})`}c.resp[q.id]={st,desc:v.desc,skill:sk};
  if(st==='accepted')c.A.push({t:'conn',id:q.id,with:from.id,withName:cbName(from),skill:sk,at:Date.now()});cbSave();render()},
 cbConnAgree:el=>{const c=cbGet(CBV.tab);const q=c.conn.find(x=>x.id===el.dataset.id);q.status='agreed';const o=cbGet(q.to);q.desc=o.resp[q.id].desc;cbSave();render()}
}});

/* characters on the timeline: birth and every term (years), and birthdays on the campaign calendar */
function cbTimeline(view){const out=[];for(const c of cbList()){if(c.test)continue;const S0=cbRun(c).S;if(!S0.done||!S0.birth)continue;
 /* the hub sheet is the master copy: its name, species and birthday win when it has them */
 const h=c.sh,S=h&&h.birth&&h.birth.y?{...S0,name:h.name||S0.name,species:h.species||S0.species,birth:{d:h.birth.d,m:h.birth.m}}:S0;const B=h&&h.birth&&h.birth.y?+h.birth.y:cbBirthYear(S0);const who=S.name;
 if(view==='lore'){out.push({id:'cb-born-'+c.id,track:'lore',a:B+.5,b:null,title:`${who} is born`,text:`${who} (${S.species}), played by ${cbPlayerName(c.player)}. Birthday ${S.birth.d} ${['January','February','March','April','May','June','July','August','September','October','November','December'][S.birth.m-1]}.`,when:String(B),tag:'X',tagText:'Character',c:'#58d39a',src:'char'});
  for(const t of S.tl||[]){const y0=B+18+4*(t.n-1);out.push({id:`cb-${c.id}-t${t.n}`,track:'lore',a:y0,b:y0+4,title:`${who}: ${t.label}`,text:`${t.rank?t.rank+'. ':''}${t.grad===false?'Did not graduate. ':t.grad?'Graduated. ':''}${t.mishap?'Left after a mishap. ':''}${(t.events||[]).join(' ')}`,when:`${y0}\u2013${y0+4}`,tag:'X',tagText:'Character',c:'#58d39a',src:'char'})}}
 else{const start=Date.parse(DB.calendar.start+'T12:00:00Z');const y0=+String(DB.calendar.start).slice(0,4);for(let y=y0;y<y0+6;y++){const d=Date.UTC(y,S.birth.m-1,S.birth.d,12);const day=Math.round((d-start)/864e5);if(day<0)continue;out.push({id:`cb-bd-${c.id}-${y}`,track:'events',a:day,b:null,title:`${who}'s birthday (${y-B})`,text:`${who} turns ${y-B}.`,when:shortDate(day),c:'#58d39a',src:'char'})}}}
 return out}

/* each species has a few songs sung from its own point of view; one plays when a player picks their species */
/* species songs, played in this order on repeat while the player builds; nothing that spoils how Teyara ends */
const CB_SONGS={Human:['May Our Swords Grow Rust','When the War Comes Home','Why We Fight'],Hocek:['The Severed Voices','The Quiet Thread and the Open Hand'],Avari:['Says Who?',"Va'Kora",'We Stayed']};
function cbSong(sp){if(cbSet().noMusic||typeof musicQueue!=='function')return;const norm=x=>String(x||'').toLowerCase().replace(/[^a-z]/g,'');
 const all=DB.music||[],hits=(CB_SONGS[sp]||[]).map(t=>all.find(s=>norm(s.title)===norm(t)||norm(decodeURIComponent(String(s.path||'').split('/').pop()).replace(/\.mp3$/i,''))===norm(t))).filter(s=>s&&s.path);if(!hits.length)return;
 try{musicQueue(hits,sp+' songs');toast(`Now playing ${sp} songs, starting with ${hits[0].title}`)}catch(e){}}

/* bad-luck reroll: the player asks, the GM approves or declines */
function cbBadHTML(c,S,can){const tot=S.charRolls.reduce((a,b)=>a+b,0);
 return `<h3>Bad-luck reroll requested</h3><p>${esc(S.name)}'s rolls (${S.charRolls.join(', ')}, total ${tot}) are in the unluckiest 10%. If the GM approves, the new rolls must be taken and the starting Reroll Points drop by 2.</p>${gm()?`<button class="btn" data-act="cbBad" data-v="yes">Approve the reroll</button> <button class="btn alt" data-act="cbBad" data-v="no">Decline</button>`:'<p class="muted">Waiting for the GM\u2026</p>'}`}
function cbBadAnswer(c,v){c.badLuck={...(c.badLuck||{}),ans:v,at:Date.now()};cbSave();render()}
setInterval(()=>{if(typeof DB==='undefined'||!DB||!gm()||!DB.chars||!$('dlg').hidden)return;for(const c of cbList()){const st=cbRun(c);if(!(st.prompt&&st.prompt.k==='wait'&&st.prompt.gate==='badluck')||(c.badLuck&&c.badLuck.ans))continue;const key='bad:'+c.id+':'+c.A.length;if(CBV.seenHelp[key])continue;CBV.seenHelp[key]=1;
 const S=st.S;dialog('Bad-luck reroll',`<p><b>${esc(S.name)}</b> (${esc(cbPlayerName(c.player))}) rolled ${S.charRolls.join(', ')}, a total of ${S.charRolls.reduce((a,b)=>a+b,0)}, and asks for a bad-luck reroll. They must take the new rolls and start with 2 fewer Reroll Points.</p>`,[{label:'Decide later',cls:'alt',value:null},{label:'Decline',cls:'alt',value:'no'},{label:'Approve',value:'yes'}]).then(v=>{if(v)cbBadAnswer(cbGet(c.id),v)});break}},1500);

/* ---------- details for an option, shown before confirming ---------- */
const AWK_KEYS=['','natural','sanctioned','unsanctioned','free','covenant'];
const CB_CORE_DESC={agent:'Law enforcement, intelligence and corporate security: investigators, spies and fixers who work on the inside.',army:'Ground forces: soldiers who hold worlds, from infantry and cavalry to field support.',citizen:'Ordinary working life: office careers, skilled trades or building a new colony.',drifter:'No steady job: wanderers, scavengers and hired muscle living from day to day. Always open.',entertainer:'Artists, performers and journalists who live on fame and attention.',marine:'Shipborne soldiers: boarding actions, starport defence and ground assaults from orbit.',merchant:'Trade in all its forms: merchant marine crews, free traders and brokers.',navy:'The space fleet: line crews, engineers and gunners, and flight crews of small craft.',prisoner:'Time inside. You only get here through events; you leave when an advancement roll beats your Parole Threshold.',rogue:'Crime as a living: thieves, enforcers and pirates.',scholar:'Knowledge work: field researchers, scientists and physicians.',scout:'Exploration and survey: couriers, surveyors and explorers on the frontier, often alone.'};
const cbList2=a=>[...new Set(a)].join(', ');
function cbInfoHTML(v,S,p){if(typeof v!=='string')return '';if(p&&p.title==='Continue in this career?'&&(v==='stay'||v.startsWith('asg:')))v='cont';const awk=p&&/^Awakening/.test(p.title||'');if(!awk&&AWK_KEYS.includes(v))return '';
 if(v==='uni')return `<div class="cbinfo"><p><b>University</b> (one term, 4 years).</p><ul>
  <li><b>Entry:</b> EDU 7+ (DM\u22121 in term 2, \u22122 in term 3; DM+1 with SOC 9+). If you fail, you try a career this same term instead.</li>
  <li><b>While studying:</b> one skill at level 0 and one at level 1 from: ${esc(CB_T.uniSkills.join(', '))}. EDU +1.</li>
  <li><b>An education event</b> (2D) decides what happened during your studies.</li>
  <li><b>Graduation:</b> INT 7+. Graduating raises those skills to 1 and 2 and gives EDU +2; 11+ is honours.</li>
  <li><b>Afterwards:</b> DM+1 (honours DM+2) to qualify for Agent, Army, Citizen (Corporate), Entertainer (Journalist), Marine, Navy, Scholar, Scout, Mender, Covenant Order and Accord Delegate. Military graduates may roll for a commission before their first term. DM+1 (honours +2) to natural awakening.</li></ul></div>`;
 if(v.startsWith('acad:')){const a=CB_T.academies.find(x=>x.id===v.slice(5)),c=CB.CAR[a.id];return `<div class="cbinfo"><p><b>${esc(a.name)}</b> (one term, 4 years).</p><ul>
  <li><b>Entry:</b> ${a.entry.c} ${a.entry.t}+ (DM\u22122 in term 2, \u22124 in term 3).</li>
  <li><b>While training:</b> every ${esc(c.name)} Service Skill at level 0: ${esc(cbList2(c.service))}.</li>
  <li><b>An education event</b> (2D) decides what happened during training.</li>
  <li><b>Graduation:</b> INT 8+ (DM+1 each for END 8+ and SOC 8+). EDU +1; 11+ is honours and SOC +1.</li>
  <li><b>Afterwards:</b> automatic entry to the ${esc(c.name)} (unless you rolled a 2), three Service Skills raised to 1, and a commission roll before the first term with DM+2 (automatic with honours).</li></ul></div>`}
 if(v.startsWith('car:')||v==='cont'){const id=v==='cont'?(S.cur&&S.cur.career):v.slice(4);const c=CB.CAR[id];if(!c)return '';const dms=v==='cont'?[]:cbQualPreview(S,id);
  const tbl=(t,rows)=>`<tr><td>${esc(t)}</td><td>${esc(cbList2(rows))}</td></tr>`;
  return `<div class="cbinfo"><p>${esc(c.desc||CB_CORE_DESC[id]||'')}</p>
  ${v==='cont'?'':S.edu.acad&&S.edu.acad.entry&&!S.prev.length&&S.edu.acad.career===id?`<p><b>No entry roll due to graduation</b> from the ${esc(CB_T.academies.find(x=>x.id===id).name)}.</p>`:`<p><b>Qualify:</b> ${c.flags.auto?'automatic':c.qual.map(q=>q.c+' '+q.t+'+').join(' or ')}${c.flags.eliteAuto?' (automatic with SOC 10+)':''}${dms.length?` \u00b7 your DMs: ${dms.map(d=>esc(d[0])+' '+CB.sgn(d[1])).join(', ')}`:''}</p>`}
  <p><b>Assignments</b></p><table class="cbtable small">${c.assignments.map(a=>`<tr><td><b>${esc(a.name)}</b>${a.species?' ('+a.species.join('/')+' only)':''}${a.desc?`<br><span class="muted">${esc(a.desc)}</span>`:''}</td><td>Survive ${a.surv.c} ${a.surv.t}+<br>Advance ${a.adv.c} ${a.adv.t}+</td></tr>`).join('')}</table>
  <p><b>Skills you can train</b> (one roll a term on any table)</p><table class="cbtable small">${tbl('Personal development',c.pd)}${tbl('Service skills',c.service)}${c.assignments.map(a=>tbl(a.name,c.asgSkills[a.id]||[])).join('')}${c.advEd?tbl(`Advanced education (EDU ${c.advEd.req.t}+)`,c.advEd.rows):''}${c.officer?tbl('Officers',c.officer):''}</table>
  ${c.commission?`<p><b>Commission:</b> ${c.commission.c} ${c.commission.t}+ to become an officer.</p>`:''}
  <p><b>Mustering out</b> (one roll per term served, plus rank bonuses; cash at most 3 times in a lifetime)</p><table class="cbtable small"><tr><td>Roll</td><td>Cash</td><td>Benefit</td></tr>${c.muster.cash.map((x,i)=>`<tr><td>${i+1}</td><td>Cr${x.toLocaleString('en-US')}</td><td>${esc(c.muster.ben[i])}</td></tr>`).join('')}</table>
  <p class="small"><b>Signature item:</b> ${esc(c.sig.name)}: ${esc(c.sig.perk)}${c.flags.pension?' \u00b7 Pension after 5+ terms.':''}</p>
  ${(c.notes||[]).map(n=>`<p class="small muted">${esc(n.replace(/\*\*/g,''))}</p>`).join('')}</div>`}
 const AW={'':'Stay out of psionics this term and gain 1 Reroll Point.',natural:'Natural awakening: INT 10+ (DM+1 university, +2 honours; Hocek +2; +1 per earlier natural attempt). Win or lose, DM\u22121 to this term\u2019s survival or graduation roll. You become an Undocumented Psion and get DM+2 on every talent-learning roll. Undocumented psions train only every other term.',sanctioned:'Sanctioned device: SOC 8+ (DM+2 if you are a commissioned officer). You become a Registered Psion and can train every term at licensed institutes. Cost (1D): '+CB_T.deviceCost.sanctioned.map((x,i)=>`${i+1}: ${x.text}`).join('; ')+'.',unsanctioned:'Unsanctioned device: SOC 6+ or INT 6+. Easiest, but you become an Undocumented Psion and roll for black-market side effects (from permanent damage to a stronger awakening). Cost (1D): '+CB_T.deviceCost.unsanctioned.map((x,i)=>`${i+1}: ${x.text}`).join('; ')+'. Device costs come out of mustering-out cash; the rest becomes debt.',free:'A free sanctioned awakening from an earlier event: no roll.',covenant:'Covenant Order training: a sanctioned device with no roll.'};
 if(AW[v]!==undefined)return `<div class="cbinfo"><p>${esc(AW[v])}</p><p class="small muted">On success PSI is 2D minus the career terms you have already served, so earlier is better. At 0 or less you can never be awakened.</p></div>`;
 return ''}
function cbQualPreview(S,id){const c=CB.CAR[id],d=[];if(c.flags.qualDmPrev){const n=S.prev.filter(x=>x!==id).length;if(n)d.push(['previous careers',-n])}
 if(c.flags.ageDm&&S.age>=c.flags.ageDm[0])d.push([`aged ${c.flags.ageDm[0]}+`,c.flags.ageDm[1]]);if(S.edu.uni&&S.edu.uni.grad&&c.flags.uniBonus)d.push(['university',S.edu.uni.hon?2:1]);if(S.dms.qual)d.push(['event',S.dms.qual]);return d}

/* ---------- story notes: a line or two after each big moment, gathered into a story at the end ---------- */
const cbMajor=r=>r&&r.dice!=='chars'&&/event|mishap|life event|unusual|injury|qualify|graduation|draft|entry|survival|advancement|commission/i.test(r.title||'');
const cbNoteKey=r=>`${r.ai}:${(r.d||[]).join('')}`;
function cbNoteBox(c,r){if(!cbMajor(r))return '';const k=cbNoteKey(r),t=(c.story||{})[k]||'';
 /* once the character is finished, notes are edited in the story (Edit the story), so the history only shows them */
 if(!cbCan(c)||cbRun(c).S.done)return t?`<div class="cbnote">\u270e ${esc(t)}</div>`:'';
 return `<label class="cbnotein"><span>Story note <span class="muted small">(optional: what happened, in your own words)</span></span><textarea class="cbNoteIn" data-k="${esc(k)}" rows="2" placeholder="What was this moment like for your character?">${esc(t)}</textarea></label>`}
let cbNoteT=null;
document.addEventListener('input',e=>{const el=e.target;if(!el.classList)return;const box=el.classList.contains('cbNoteIn')?'story':el.classList.contains('cbAsIn')?'who':null;if(!box)return;const c=cbGet(CBV.tab);if(!cbCan(c))return;c[box]=c[box]||{};const v=el.value;if(v.trim())c[box][el.dataset.k]=v;else delete c[box][el.dataset.k];clearTimeout(cbNoteT);cbNoteT=setTimeout(()=>{persist();if(typeof schedulePush==='function')schedulePush(300)},600)});
/* the notes in order, term by term */
function cbStory(c,S){const st=c.story||{};const out=[];
 for(const h of S.hist){if(!h)continue;const notes=[];for(const l of h.lines){if(l.roll==null)continue;const r=S.rolls[l.roll];if(!r)continue;const t=st[cbNoteKey(r)];if(t)notes.push({t,title:r.title})}
  if(!notes.length)continue;const tl=(S.tl||[]).find(x=>x.n===h.term);const B=cbBirthYear(S);const yrs=B&&typeof h.term==='number'&&h.term>0?` (${B+18+4*(h.term-1)}\u2013${B+22+4*(h.term-1)})`:'';
  out.push({head:`${h.title}${tl?': '+tl.label:''}${yrs}`,notes})}
 return out}
function cbStoryHTML(c,S){const s=cbStory(c,S);if(!s.length&&!S.goal)return '';
 return `<div class="frame cbstory"><h3>${esc(S.name)}'s story</h3>${s.map(x=>`<h4>${esc(x.head)}</h4>${x.notes.map(n=>`<p>${esc(n.t)}</p>`).join('')}`).join('')}${S.goal?`<h4>Answering the Call</h4><p>${esc(S.goal)}</p>`:''}${cbCan(c)?`<p class="muted small">Edit a note from its roll in the History.</p>`:''}</div>`}

/* who a Contact, Ally, Rival or Enemy is: a short line, written when they appear or later on the sheet */
const cbAsKey=a=>`${a.id}:${a.term}`;
function cbAssocBoxes(c,S,ri){const L=S.assoc.filter(a=>a.roll===ri);if(!L.length)return '';const can=cbCan(c)&&!S.done,W=c.who||{};
 return L.map(a=>can?`<label class="cbnotein"><span>Who is your new ${esc(a.type)}? <span class="muted small">(a name and a line about them)</span></span><input class="cbAsIn" data-k="${esc(cbAsKey(a))}" value="${esc(W[cbAsKey(a)]||'')}" placeholder="e.g. Sgt. Varo, my academy mentor"></label>`:W[cbAsKey(a)]?`<div class="cbnote">${esc(a.type)}: ${esc(W[cbAsKey(a)])}</div>`:'').join('')}
function cbAssocSheet(c,S){if(!S.assoc.length)return '';const can=cbCan(c)&&!!(CBV.storyEd&&CBV.storyEd[c.id]),W=c.who||{};
 return `<h4>Contacts, Allies, Rivals and Enemies</h4><ul class="small cbaslist">${S.assoc.map(a=>`<li><b>${esc(a.type)}</b>${a.note?' <span class="muted">('+esc(a.note)+')</span>':''} <span class="muted">term ${a.term}</span>${can?`<input class="cbAsIn" data-k="${esc(cbAsKey(a))}" value="${esc(W[cbAsKey(a)]||'')}" placeholder="Who are they?">`:W[cbAsKey(a)]?': '+esc(W[cbAsKey(a)]):''}</li>`).join('')}</ul>`}
/* the story on the sheet: every note can be edited, and every term can take extra notes */
function cbStoryEditHTML(c,S){const st=c.story||{},can=cbCan(c),B=cbBirthYear(S);CBV.storyEd=CBV.storyEd||{};const ed=can&&CBV.storyEd[c.id];
 const terms=S.hist.filter(h=>h&&h.term!=='end');
 const parts=terms.map(h=>{const tl=(S.tl||[]).find(x=>x.n===h.term);const yrs=B&&typeof h.term==='number'&&h.term>0?` (${B+18+4*(h.term-1)}\u2013${B+22+4*(h.term-1)})`:'';
  const notes=h.lines.filter(l=>l.roll!=null&&S.rolls[l.roll]&&cbMajor(S.rolls[l.roll])).map(l=>({k:cbNoteKey(S.rolls[l.roll]),title:S.rolls[l.roll].title}));
  return {h,head:`${h.title}${tl?': '+tl.label:''}${yrs}`,notes,tk:'term:'+h.term}});
 let body;
 if(ed){body=parts.map(({h,head,notes,tk})=>{const b=notes.map(n=>`<label class="cbnotein"><span class="muted small">${esc(n.title)}</span><textarea class="cbNoteIn" data-k="${esc(n.k)}" rows="2">${esc(st[n.k]||'')}</textarea></label>`);
   b.push(`<label class="cbnotein"><span class="muted small">More about this ${h.term?'term':'background'}</span><textarea class="cbNoteIn" data-k="${tk}" rows="2" placeholder="Fill in anything the rolls did not cover">${esc(st[tk]||'')}</textarea></label>`);
   return `<details class="cbsterm"${notes.some(n=>st[n.k])||st[tk]?' open':''}><summary><b>${esc(head)}</b></summary>${b.join('')}</details>`}).join('')+(S.goal?`<h4>Answering the Call</h4><p>${esc(S.goal)}</p>`:'');
  body=`<p class="muted small">Notes save as you type. Open a term to add to it.</p>${body}`}
 else{const paras=parts.map(({head,notes,tk})=>{const t=notes.map(n=>(st[n.k]||'').trim()).concat([(st[tk]||'').trim()]).filter(Boolean).map(x=>/[.!?\u2026"'\u201d)]$/.test(x)?x:x+'.').join(' ');return t?`<p class="cbsthead">${esc(head)}</p><p class="cbstp">${esc(t)}</p>`:''}).join('');
  body=(paras||S.goal)?paras+(S.goal?`<p class="cbsthead">Answering the Call</p><p class="cbstp">${esc(S.goal)}</p>`:''):'<p class="muted">No story written yet.</p>'}
 return `<div class="frame cbstory"><h3>${esc(S.name)}'s story</h3>${body}${can?`<div class="acts"><button class="btn small ${ed?'':'alt'}" data-act="cbStoryEd" data-id="${esc(c.id)}">${ed?'Done editing':'Edit the story'}</button></div>`:''}</div>`}
function cbStoryEd(b){CBV.storyEd=CBV.storyEd||{};const id=b.dataset.id;CBV.storyEd[id]=!CBV.storyEd[id];if(!CBV.storyEd[id]){persist();if(typeof schedulePush==='function')schedulePush(50)}render()}
/* the whole build as a text file */
function cbExportText(c,S){const L=[];const B=cbBirthYear(S),st=c.story||{},W=c.who||{};
 L.push(`${S.name}`,`${S.species}, age ${S.age}${S.birth?`, born ${S.birth.d} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][S.birth.m-1]} ${B}`:''}. Played by ${cbPlayerName(c.player)}.`,'');
 if(Object.keys(S.chars).length)L.push(CB.CHS.map(x=>`${x} ${S.chars[x]}`).join('  ')+(S.psi.awake?`  PSI ${S.psi.psi}`:''),'');
 L.push('SKILLS',cbSkillList(S).map(([k,v])=>`${k} ${v}`).join(', ')||'None','');
 if(Object.keys(S.talents).length)L.push('TALENTS',Object.entries(S.talents).map(([k,v])=>`${k} ${v}`).join(', '),'');
 const car=Object.values(S.careers).concat(S.stints||[]);if(car.length)L.push('CAREERS',...car.map(r=>`${CB.CAR[r.id].name} (${(CB.CAR[r.id].assignments.find(a=>a.id===r.asg)||{}).name||''}): ${r.terms} term${r.terms===1?'':'s'}, ${r.officer?'officer rank '+r.oRank:'rank '+r.rank}`),'');
 if(S.perks.length)L.push('PERKS',S.perks.join(', ')+` (${S.perkPts} unspent)`,'');
 if(S.assoc.length)L.push('CONTACTS, ALLIES, RIVALS AND ENEMIES',...S.assoc.map(a=>`${a.type}${W[cbAsKey(a)]?': '+W[cbAsKey(a)]:''} (term ${a.term})`),'');
 L.push('MONEY AND GEAR',`Cash Cr${S.cash.toLocaleString('en-US')}, Requisition Chits ${S.chits}${S.debt?`, debt Cr${S.debt.toLocaleString('en-US')}`:''}${S.pension?`, pension Cr${S.pension.toLocaleString('en-US')}/yr`:''}`,S.items.map(i=>i.name).concat(S.equip.map(e=>e.name)).concat(S.holdings.map(h=>`Holding (${h.name})`)).join(', ')||'No gear','');
 const sto=[];for(const h of S.hist){if(!h||h.term==='end')continue;const t=[];for(const l of h.lines){if(l.roll==null)continue;const r=S.rolls[l.roll];if(r&&st[cbNoteKey(r)])t.push(st[cbNoteKey(r)])}if(st['term:'+h.term])t.push(st['term:'+h.term]);if(t.length)sto.push(`${h.title}`,...t,'')}
 if(sto.length||S.goal)L.push('STORY','',...sto,S.goal?'Answering the Call':'',S.goal||'','');
 L.push('CREATION HISTORY','');for(const h of S.hist){if(!h)continue;L.push(h.title.toUpperCase());for(const l of h.lines){if(l.secret&&!(cbCan(c)||gm()))continue;L.push('- '+l.text+(l.secret&&(cbCan(c)||gm())?' '+l.secret:''));const r=l.roll!=null?S.rolls[l.roll]:null;if(r&&st[cbNoteKey(r)])L.push('    Note: '+st[cbNoteKey(r)])}L.push('')}
 return L.join('\n')}
function cbExport(c){const S=cbRun(c).S;const blob=new Blob([cbExportText(c,S)],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${(S.name||'Character').replace(/[^A-Za-z0-9 _-]/g,'')} - character.txt`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}

/* ---------- introduction: how creation works, then where the galaxy stands ---------- */
/* the welcome and lore texts: the GM can rewrite both (blank line = new paragraph, "## " heading, "- " or "1. " list, **bold**, *italic*) */
const CB_INTRO_DEFAULT=`You build your Traveller one four-year term at a time, from 18 until the day you answer the Call. Everything is rolled here and shared to Roll20, and it all saves as you go.

## How it works
1. **Name, species and upbringing.** Human, Hocek or Avari. At most two of the five Travellers can be non-Human.
2. **Characteristics.** Six rolls (two with a Boon), placed where you want them. A very unlucky set (total 37 or less) can be rerolled once with the GM's approval, for 2 fewer Reroll Points.
3. **Background skills** from your upbringing.
4. **Terms.** Each term you go to university or an academy, join or continue a career, or stop. A career term is survival, then an event, then promotion. Failing survival means a mishap, which usually ends the career. When you leave a career you roll for its benefits.
5. **Finishing:** medical bills, leftover Reroll Points, the group's skill package, perks, equipment, and why you answered the Call.

## Reroll Points
- You start with 2 to 7, depending on SOC (Humans get 1 more).
- Reroll any roll during the terms: **1 point for a 1D roll, 2 points for a 2D roll**. You then keep either result. Characteristics cannot be rerolled this way.
- Skipping a psionic awakening attempt earns 1 point a term (up to 4).
- Points left at the end buy skills, PSI, perk points, an extra benefit, or a single point for Cr5,000 or a Contact.

## Psionics
At the start of any term you may try to awaken: naturally (INT 10+, which costs DM−1 on that term's survival roll), or with a sanctioned or unsanctioned device (which costs money). The earlier you try, the stronger you can be. Training talents in a later term costs DM−1 on that term's **career advancement roll**, except in the **Psion** and **Covenant Order** careers, which are built around psionics.

## How long to serve?
More terms mean more skills and benefits, but more danger and ageing (from the end of term 4). **Fewer terms are rewarded with the Fresh Start bonus** (education terms count), shown below.

## Perks
Perks are special abilities tied to skills. You get **5 perk points** (plus or minus your INT DM, at least 3), plus the Fresh Start bonus and any you buy with Reroll Points. A level 1 perk needs the skill (or one of its specialities) at 1. A level 3 perk needs 3 levels in that skill (specialities added together) and its level 1 perk. Points you do not spend are kept, and more are earned in play. Browse them below to plan the Traveller you want.`;
const CB_LORE_DEFAULT=`**Eighty years after the ATLAS Affair.** In 2184 the ATLAS corporation tried to start a war between Humans and Hocek for profit, through layers of politicians, criminals and contractors. One branch of the scheme was trafficking children. A small group of Travellers working with VANGUARD uncovered it, freed the victims, rescued a kidnapped Hocek noble youngling and stopped an attack on a Hocek diplomatic facility. ATLAS fell, and the two peoples came out closer than ever. In gratitude the Hocek revealed what they had kept secret: **psionics**, the hidden power of the mind, and those Travellers became the first Human psions. In the eighty years since, Humanity and the Hocek have grown together: shared worlds, mixed families, joint shipyards and trade.

**The Accord.** When Human and Hocek explorers met the Accord, an old union of peaceful civilisations, the Accord judged Humanity too violent to join. The Hocek were invited and refused to join without their friends. Humanity accepted the decision and stayed at peace. Over the following decades the **Avari**, curious and outspoken, became Humanity's closest friends among the Accord species.

**The Kharak.** About a century ago the Kharak reached the stars. How they gained jump technology is a mystery: the rest of their technology seems far too primitive for them to have invented it. Since then their empire has grown by conquest. For seven years they have been at war with the Accord. The Accord fights to preserve its fleets, trading colonies for time and refusing Humanity's repeated offers of help. In the early years of that war, in case it ever reached their own space, Humanity and the Hocek signed a **mutual-defence pact**.

**Teyara.** Now the Kharak have gathered an armada of some fourteen thousand warships against **Teyara**, the gateway to the heart of Avari space, where billions live on worlds that cannot be evacuated. The Accord would not risk its fleet. It pulled back and told the Avari to save whom they could. The Avari fleet refused to abandon its home. The Avari broke with the Accord and asked Humanity and the Hocek: *don't let our worlds fall.*

**The Call.** The Human, Hocek and Avari navies together are far smaller than the armada, and there is no time to build more ships. So Humanity's leader spoke to every world: the professional fleet is going, nobody will be drafted, and no ship will be taken by force. But any ship that can help, whether merchant, courier, yacht, freighter or repair tender, is asked to come. That was five weeks ago. You answered.

*Who were you before that day, and why did you go? That is what you are about to find out.*`;
function cbMd(t){const inl=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*(.+?)\*/g,'<i>$1</i>');const out=[];let list=null;
 const close=()=>{if(list){out.push(`</${list}>`);list=null}};
 for(const blk of String(t||'').split(/\n\s*\n/)){for(const ln of blk.split('\n')){const l=ln.trim();if(!l)continue;let m;
   if((m=/^#{1,4}\s+(.*)$/.exec(l))){close();out.push(`<h4>${inl(m[1])}</h4>`)}
   else if((m=/^[-*]\s+(.*)$/.exec(l))){if(list!=='ul'){close();out.push('<ul>');list='ul'}out.push(`<li>${inl(m[1])}</li>`)}
   else if((m=/^\d+[.)]\s+(.*)$/.exec(l))){if(list!=='ol'){close();out.push('<ol>');list='ol'}out.push(`<li>${inl(m[1])}</li>`)}
   else{close();out.push(`<p>${inl(l)}</p>`)}}close()}
 return out.join('')}
const cbIntroText=()=>cbSet().introText||CB_INTRO_DEFAULT,cbLoreText=()=>cbSet().loreText||CB_LORE_DEFAULT;
function cbIntroHTML(c,peek){const can=cbCan(c);const by={};for(const pk of CB_T.perks)(by[pk.skill]=by[pk.skill]||[]).push(pk);
 return `<div class="frame cbp cbintro"><h3>Welcome to character creation</h3>${cbListenBtn('rules')}${gm()?'<p><button class="btn small alt" data-act="cbEditText" data-k="introText">Edit this text</button></p>':''}
 ${cbMd(cbIntroText())}
 <h4>Fresh Start bonus</h4><table class="cbtable small"><tr><td>Terms served</td><td>4</td><td>3</td><td>2</td><td>1</td><td>0 (age 18)</td></tr><tr><td>Perk points</td><td>+2</td><td>+4</td><td>+6</td><td>+8</td><td>+10</td></tr><tr><td>Characteristic points</td><td>1</td><td>2</td><td>3</td><td>4</td><td>5</td></tr><tr><td>Inheritance DM</td><td>+0</td><td>+1</td><td>+2</td><td>+3</td><td>+4</td></tr></table><p class="small">Inheritance: 2D + SOC DM + the DM above, from Cr5,000 up to Cr50,000. An 18-year-old also gets <b>Raw Talent</b> (one level 1 perk without its skill) and an Ally.</p>
 <h4>All perks</h4><div class="cbperks">${Object.entries(by).map(([k,L])=>`<details class="cbperk"><summary><b>${esc(k)}</b> <span class="muted small">${L.map(x=>esc(x.name)).join(' \u00b7 ')}</span></summary>${L.map(pk=>`<p class="small"><b>${esc(pk.name)}</b> (level ${pk.lvl}, ${pk.cost} point${pk.cost>1?'s':''}): ${esc(pk.text)}</p>`).join('')}</details>`).join('')}</div>
 ${peek?`<button class="btn alt" data-act="cbPeek" data-v="story">The galaxy in 2264</button> <button class="btn" data-act="cbPeek" data-v="">Back to my character</button>`:can?'<button class="btn" data-act="cbIntro">Continue</button>':''}</div>`}
function cbLoreHTML(c,peek){const can=cbCan(c);
 return `<div class="frame cbp cbintro"><h3>The galaxy in 2264</h3>${cbListenBtn('story')}${gm()?'<p><button class="btn small alt" data-act="cbEditText" data-k="loreText">Edit this text</button></p>':''}
 ${cbMd(cbLoreText())}
 ${peek?`<button class="btn alt" data-act="cbPeek" data-v="rules">Building rules and perks</button> <button class="btn" data-act="cbPeek" data-v="">Back to my character</button>`:can?'<button class="btn alt" data-act="cbIntroBack">Back</button> <button class="btn" data-act="cbIntro">Create my Traveller</button>':''}</div>`}

/* narrated versions of the two intro screens */
const CB_VOICE={rules:'audio/builder-rules.mp3',story:'audio/builder-story.mp3'};let cbVoice=null,cbVoiceK=null;
function cbListenBtn(k){const on=cbVoiceK===k&&cbVoice&&!cbVoice.paused;return `<p><button class="btn small" data-act="cbListen" data-k="${k}">${on?'\u275a\u275a Pause':'\u25b6 Listen'}</button> <span class="muted small">${k==='rules'?'about 4 minutes':'about 3 minutes'}</span></p>`}
function cbListen(k){if(cbVoice&&cbVoiceK===k){if(cbVoice.paused)cbVoice.play().catch(()=>{});else cbVoice.pause();render();return}
 if(cbVoice)cbVoice.pause();cbVoice=new Audio(CB_VOICE[k]+'?v='+(typeof APP_VERSION!=='undefined'?APP_VERSION:''));cbVoiceK=k;cbVoice.onended=()=>{cbVoiceK=null;render()};
 try{if(typeof MUSIC!=='undefined'&&MUSIC.audio&&!MUSIC.audio.paused)MUSIC.audio.pause()}catch(e){}cbVoice.play().catch(()=>toast('Tap again to play.'));render()}
