/* Character builder engine: the creation rules as a script that asks for rolls and choices.
   A character is stored as the list of actions taken (rolls with their dice, choices made);
   its state is rebuilt by replaying them, so reversing a roll simply cuts the list there. */
const CB=(()=>{
const CAR={};for(const c of CB_CAREERS)CAR[c.id]=c;
const SK=CB_T.skills,CHS=['STR','DEX','END','INT','EDU','SOC'],PHYS=['STR','DEX','END'],MENT=['INT','EDU','SOC'];
const CALL={y:2264,m:5,d:3};
const BADLUCK=37; /* array totals at or below this are the unluckiest 10% */
const dm=v=>v<=0?-3:v<=2?-2:v<=5?-1:v<=8?0:v<=11?1:v<=14?2:3;
const sgn=n=>(n>=0?'+':'\u2212')+Math.abs(n);
const TALENTS=Object.fromEntries(CB_T.talents);
/* which characteristic a skill check adds during creation */
const SKCHAR={Admin:'EDU',Advocate:'EDU',Animals:'INT',Art:'INT',Astrogation:'EDU',Athletics:'END',Broker:'INT',Carouse:'SOC',Deception:'INT',Diplomat:'SOC',Drive:'DEX',Electronics:'EDU',Engineer:'EDU',Explosives:'EDU',Flyer:'DEX',Gambler:'INT',Gunner:'DEX','Gun Combat':'DEX','Heavy Weapons':'DEX',Investigate:'INT','Jack-of-all-Trades':'INT',Language:'EDU',Leadership:'SOC',Mechanic:'EDU',Medic:'EDU',Melee:'STR',Navigation:'INT',Persuade:'SOC',Pilot:'DEX',Profession:'INT',Recon:'INT',Science:'EDU',Seafarer:'DEX',Stealth:'DEX',Steward:'SOC',Streetwise:'INT',Survival:'INT',Tactics:'INT','Vacc Suit':'DEX'};
const ATHCHAR={dexterity:'DEX',endurance:'END',strength:'STR'};

/* ---------- prompts ---------- */
const choice=(title,opts,o={})=>({k:'pick',title,opts,...o});
const rollP=(title,dice,o={})=>({k:'roll',title,dice,...o});
const formP=(f,title,o={})=>({k:'form',f,title,...o});

/* ---------- state ---------- */
function fresh(){return {name:'',species:'',chars:{},charRolls:[],skills:{},talents:{},age:18,term:0,careerTerms:0,
 rp:0,rpBracket:0,rpSpent:0,rpStart:0,cash:0,cashRolls:0,items:[],chits:0,holdings:[],assoc:[],careers:{},prev:[],cur:null,
 hist:[],rolls:[],notes:[],secrets:[],gmItems:[],sig:[],wayfarer:false,perkPts:0,perks:[],equip:[],goal:'',birth:null,
 psi:{awake:false,type:'',psi:0,never:false,natFails:0,natural:false,awakeTerm:0,lastTrain:0,bm:''},
 dms:{adv:0,qual:0,surv:0,autoPass:false},benDM:[],next:null,flags:{draftUsed:false,crisis:false,ana:0,anaTerms:0,anaCost:0},
 edu:{uni:null,acad:null,tried:0},injuries:[],debt:0,pension:0,step:'identity',done:false,termsDone:0,pkg:null,conns:[],leftoverBuy:false,psiBought:0,medical:[]}}
function H(S){if(!S.hist[S.term])S.hist[S.term]={term:S.term,title:S.term?`Term ${S.term}`:'Before the terms',lines:[]};return S.hist[S.term]}
function log(S,text,o={}){H(S).lines.push({text,...o})}
const totalSkill=S=>Object.values(S.skills).reduce((a,b)=>a+(b||0),0);
const skillCap=S=>3*((S.chars.INT||0)+(S.chars.EDU||0));
const has=(S,n)=>S.skills[n]!==undefined;
/* best level in a skill or any of its specialities; -3 when untrained */
function lvl(S,name){const base=name.replace(/\s*\(.*$/,''),m=/\((.+)\)/.exec(name);
 if(m&&!/any/.test(m[1])){const sp=normSpec(base,m[1]);const v=S.skills[base+' ('+sp+')'];if(v!==undefined)return v;return has(S,base)?0:-3}
 let best=has(S,base)?S.skills[base]:-3;for(const [k,v] of Object.entries(S.skills))if(k.startsWith(base+' ('))best=Math.max(best,v);return best}
function normSpec(base,sp){sp=String(sp).trim();const a=CB_T.specAlias[sp.toLowerCase()];if(a)sp=a;const list=SK[base]||[];const hit=list.find(x=>x.toLowerCase()===sp.toLowerCase());return hit||sp.replace(/\b\w/g,c=>c.toUpperCase())}
function setChar(S,c,v,why){
 if(c==='PSI'){if(!S.psi.awake)return;S.psi.psi=Math.max(0,v);log(S,`PSI is now ${S.psi.psi}${why?' ('+why+')':''}.`);return}
 v=Math.max(0,v);if(v>15&&S.step!=='identity'){if(c==='SOC'){const ex=v-15;S.chits+=ex;log(S,`SOC above 15: ${ex} Requisition Chit${ex>1?'s':''} instead.`)}else log(S,`${c} cannot go above 15 during creation; the extra is lost.`);v=15}
 S.chars[c]=v;if(why)log(S,`${c} is now ${v} (${why}).`);if(c==='SOC')rpBracketCheck(S)}
function rpFor(S,soc){const t=CB_T.rerollStart;let p=2;for(const [mx,v] of t){p=v;if(soc<=mx)break}return p+(S.species==='Human'?1:0)}
function rpBracketCheck(S){if(!S.rpStart)return;const p=rpFor(S,S.chars.SOC);if(p>S.rpBracket){S.rp+=p-S.rpBracket;log(S,`SOC rose into a higher bracket: +${p-S.rpBracket} Reroll Point${p-S.rpBracket>1?'s':''}.`);S.rpBracket=p}}
function addAssoc(S,type,n=1,note=''){for(let i=0;i<n;i++)S.assoc.push({id:'a'+S.assoc.length,type,note,term:S.term,roll:S.rolls.length-1});log(S,`Gained ${n>1?n+' ':'a'+(/^[AE]/.test(type)?'n ':' ')}${type}${n>1?'s':''}${note?' ('+note+')':''}.`)}

/* ---------- skills ---------- */
/* split "A or B" at the top level (not inside brackets) */
function topSplit(s,sep){const out=[];let d=0,cur='';for(let i=0;i<s.length;i++){const ch=s[i];if(ch==='('||ch==='{')d++;if(ch===')'||ch==='}')d--;if(d===0&&s.startsWith(sep,i)){out.push(cur);cur='';i+=sep.length-1;continue}cur+=ch}out.push(cur);return out.map(x=>x.trim()).filter(Boolean)}
/* gain a table entry: a skill (with or without level), a characteristic change, a talent or a choice of those */
function* gain(S,entry,o={}){entry=String(entry).trim();
 if(/whichever is higher/.test(entry)){const m=/SOC (\d+)/.exec(entry);const t=+m[1];setChar(S,'SOC',Math.max(t,(S.chars.SOC||0)+1),'rank');return}
 const ors=topSplit(entry,' or ');
 if(ors.length>1){const v=yield choice('Choose one',ors.map(x=>({v:x,label:x})),{text:entry});return yield* gain(S,v,o)}
 let m=/^(STR|DEX|END|INT|EDU|SOC|PSI) ([+\-\u2212])(\d+)$/.exec(entry);
 if(m){const c=m[1],n=(m[2]==='+'?1:-1)*+m[3];if(c==='PSI'){if(!S.psi.awake){log(S,'PSI change ignored: not awakened.');return}setChar(S,'PSI',S.psi.psi+n,'');return}setChar(S,c,(S.chars[c]||0)+n,o.why||'');return}
 if(/^Any talent/.test(entry)){const v=yield choice('Choose a talent',Object.keys(TALENTS).map(t=>({v:t,label:t,desc:S.talents[t]!==undefined?`Known at ${S.talents[t]}; rises to ${S.talents[t]+1}`:'Gain it at 0'})));return yield* gainTalent(S,v,/\+1/.test(entry)?'+1':null)}
 m=/^(.+?)(?:\s+([+]?)(\d))?$/.exec(entry);let name=m[1].trim(),plus=m[2]==='+',lv=m[3]!=null?+m[3]:null;if(plus){lv=null}
 const base=name.replace(/\s*\(.*$/,'');
 if(TALENTS[base]!==undefined)return yield* gainTalent(S,base,lv==null?'+1':lv);
 if(!(base in SK)){log(S,`Gained ${entry} (recorded as written).`);S.notes.push('Gained '+entry);return}
 yield* gainSkill(S,name,lv,o)}
function* pickSpec(S,base,given){const list=SK[base];let opts=list;
 if(given&&!/^any$/i.test(given)){const parts=given.split(/ or /).map(x=>normSpec(base,x));if(parts.length===1)return parts[0];opts=parts}
 const custom=CB_T.customSpec.includes(base);
 const v=yield choice(`Choose a ${base} speciality`,opts.map(x=>({v:x,label:x,desc:S.skills[base+' ('+x+')']!==undefined?`You have ${S.skills[base+' ('+x+')']}`:''})),{custom,text:custom?'Or type your own.':''});
 return normSpec(base,v)}
/* lv: null = +1 (or 1 if untrained); number = set to that level if higher */
function* gainSkill(S,name,lv,o={}){const base=name.replace(/\s*\(.*$/,''),m=/\((.+)\)/.exec(name),cap=o.cap||4;
 let key=base;
 if(SK[base]&&!(lv===0)){const sp=yield* pickSpec(S,base,m&&m[1]);key=base+' ('+sp+')';if(!has(S,base))S.skills[base]=0}
 if(SK[base]&&lv===0){if(!has(S,base)){S.skills[base]=0;log(S,`${base} gained at 0.`)}return key}
 const cur=S.skills[key];let next=lv==null?(cur===undefined?1:cur+1):Math.max(cur===undefined?-1:cur,lv);
 if(cur!==undefined&&next<=cur){if(lv!=null)log(S,`${key} ${lv}: no effect, you already have ${cur}.`);return key}
 if(next>cap){log(S,`${key} cannot go above ${cap}${cap===4?' during creation':' with this'}; the increase is lost.`);return key}
 const add=next-(cur===undefined?0:Math.max(cur,0));
 if(add>0&&totalSkill(S)+add>skillCap(S)){log(S,`Skill limit reached (3 \u00d7 (INT + EDU) = ${skillCap(S)} levels): ${key} stays at ${cur===undefined?'untrained':cur}${cur===undefined?' but is learned at 0':''}.`);if(cur===undefined)S.skills[key]=0;return key}
 S.skills[key]=next;S.T&&S.T.learned&&S.T.learned.push(key);log(S,`${key} ${cur===undefined?'gained at':'rises to'} ${next}.`);return key}
function* gainTalent(S,t,lv){if(!S.psi.awake){log(S,`${t}: not awakened, so no effect.`);return}
 const cur=S.talents[t];if(cur===undefined){S.talents[t]=0;log(S,`Talent gained: ${t} 0.`);return}
 const next=lv==='+1'?cur+1:Math.max(cur,lv);if(next>cur){S.talents[t]=next;log(S,`${t} rises to ${next}.`)}}

/* ---------- rolls ---------- */
const DICE={'1D':[1,6],'2D':[2,6],'D3':[1,3],'3Dk2':[3,6]};
function* roll(S,title,dice,o={}){
 const p=rollP(title,dice,{text:o.hint||'',dms:o.dms||[],target:o.target,rr:o.rr===undefined?(dice==='1D'||dice==='D3'?1:2):o.rr,kind:o.kind||'',hint:o.hint||'',boon:o.boon});
 const a=yield p;let d=a.use===1&&a.rr?a.rr:a.d;
 if(a.rr){S.rp-=p.rr;S.rpSpent+=p.rr}
 const raw=dice==='3Dk2'?d.slice().sort((x,y)=>y-x).slice(0,2).reduce((x,y)=>x+y,0):d.reduce((x,y)=>x+y,0);
 const mod=p.dms.reduce((x,y)=>x+y[1],0),total=raw+mod;
 const ok=p.target==null?null:(dice==='2D'&&raw===2&&o.nat2fail)?false:total>=p.target;
 const r={ai:S._ai,title,dice,d:a.d,rr:a.rr||null,use:a.use||0,raw,dms:p.dms,total,target:p.target,ok,term:S.term,cost:a.rr?p.rr:0,rrCost:p.rr};
 S.rolls.push(r);log(S,`${title}: ${d.join('+')}${p.dms.map(x=>` ${sgn(x[1])} ${x[0]}`).join('')} = ${total}${p.target!=null?` vs ${p.target}+ \u2192 ${ok?'success':'failure'}`:''}${a.rr?` (rerolled for ${p.rr} point${p.rr>1?'s':''}; kept the ${a.use===1?'new':'first'} roll)`:''}.`,{roll:S.rolls.length-1});
 return {...r,d}}
/* a check against a skill or characteristic, e.g. "Investigate|Streetwise" 8 */
function checkDMs(S,o){const out=[];
 if(CHS.includes(o)||o==='PSI'){const v=o==='PSI'?S.psi.psi:S.chars[o];out.push([o,dm(v)]);return out}
 const base=o.replace(/\s*\(.*$/,''),sp=(/\((.+)\)/.exec(o)||[])[1];const l=lvl(S,o);out.push([l<0?base+' (untrained)':o,l]);
 let ch=SKCHAR[base]||'INT';if(base==='Athletics'&&sp&&ATHCHAR[sp.toLowerCase()])ch=ATHCHAR[sp.toLowerCase()];
 out.push([ch,dm(S.chars[ch])]);return out}
function* check(S,opts,target,title){
 opts=opts.filter(x=>{const m=/@(.+)$/.exec(x);return !m||(S.cur&&m[1].split(',').includes(S.cur.asg))}).map(x=>x.replace(/@.+$/,''));
 let o=opts[0];
 if(opts.length>1){const v=yield choice(title||'Choose which to roll',opts.map(x=>{const d=checkDMs(S,x),t=d.reduce((a,b)=>a+b[1],0);return {v:x,label:`${x} ${target}+`,desc:`DM ${sgn(t)} (${d.map(y=>y[0]+' '+sgn(y[1])).join(', ')})`}}));o=v}
 S.lastCheck=o;
 return yield* roll(S,`${o} ${target}+`,'2D',{dms:checkDMs(S,o),target,kind:'check'})}

/* ---------- effect scripts ---------- */
function parseSteps(s){return topSplit(s,' ; ')}
function blocks(s){const out=[];let d=0,cur=null;for(const ch of s){if(ch==='{'){if(d===0){cur='';d++;continue}d++}if(ch==='}'){d--;if(d===0){out.push(cur);cur=null;continue}}if(cur!==null)cur+=ch}return out}
const head=s=>s.split(' {')[0].trim();
function* run(S,script,ctx={}){for(const st of parseSteps(script||''))yield* step(S,st,ctx)}
function* step(S,st,ctx){const c=S.cur&&CAR[S.cur.career],cr=S.cur&&S.careers[S.cur.career];
 let m;
 if(!st)return;
 if((m=/^(sk1|sk0|sk) (.+)$/.exec(st))){const lv=m[1]==='sk1'?1:m[1]==='sk0'?0:null;let opts=topSplit(m[2],'|');let v=opts[0];
  if(opts.length>1)v=yield choice('Choose one',opts.map(x=>x==='+con'?{v:x,label:'A Contact'}:{v:x,label:x+(lv!=null?' '+lv:' +1'),desc:lvl(S,x)>=0?`You have ${lvl(S,x)}${lv!=null&&lvl(S,x)>=lv?': no effect':''}`:'Untrained'}));
  if(v==='+con'){addAssoc(S,'Contact');return}S.lastSkill=yield* gainSkill(S,v,lv);return}
 if(st==='any'||st==='any1'||st==='any0'){const lv=st==='any1'?1:st==='any0'?0:null;const v=yield choice('Choose any skill',Object.keys(SK).filter(x=>x!=='Jack-of-all-Trades').map(x=>({v:x,label:x,desc:lvl(S,x)>=0?`You have ${lvl(S,x)}`:'Untrained'})),{text:'Any skill except Jack-of-all-Trades.'});yield* gainSkill(S,v,lv);return}
 if(st==='own'){const own=[...new Set(Object.keys(S.skills).map(k=>k))].filter(k=>!(SK[k]&&S.skills[k]===0&&Object.keys(S.skills).some(x=>x.startsWith(k+' ('))));if(!own.length){log(S,'No skills to improve.');return}
  const v=yield choice('Increase a skill you already have',own.map(k=>({v:k,label:k,desc:`${S.skills[k]} \u2192 ${S.skills[k]+1}`})));
  if(SK[v]&&S.skills[v]===0){yield* gainSkill(S,v,null)}else yield* gainSkill(S,v,null);return}
 if((m=/^(con|ally|riv|ene)(?:\*(D3|1D))?$/.exec(st))){const T={con:'Contact',ally:'Ally',riv:'Rival',ene:'Enemy'}[m[1]];let n=1;if(m[2]){const r=yield* roll(S,`Number of ${T==='Ally'?'Allies':T==='Enemy'?'Enemies':T+'s'}`,m[2]==='D3'?'D3':'1D',{rr:0});n=r.total}addAssoc(S,T,n);return}
 if(st==='riv|ene'){const v=yield choice('Rival or Enemy?',[{v:'Rival',label:'Rival',desc:'Opposes you, usually within the law'},{v:'Enemy',label:'Enemy',desc:'Wants you dead, imprisoned or ruined'}]);addAssoc(S,v);return}
 if(st==='ene1'){if(!S.assoc.some(a=>a.type==='Enemy'))addAssoc(S,'Enemy');else log(S,'You already have an Enemy.');return}
 if((m=/^(conto|convert) (.+)$/.exec(st))){const types=m[2].split('|').map(x=>x==='riv'?'Rival':'Enemy');const pool=S.assoc.filter(a=>a.type==='Contact'||a.type==='Ally');
  let to=types[0];if(types.length>1)to=yield choice('They become a Rival or an Enemy?',types.map(x=>({v:x,label:x})));
  if(!pool.length){if(m[1]==='conto')addAssoc(S,to,1,'betrayal');else log(S,'You have no Contacts or Allies, so nothing changes.');return}
  const v=yield choice('Which of them turns on you?',pool.map(a=>({v:a.id,label:`${a.type}${a.note?': '+a.note:''}`,desc:`From term ${a.term}`})));
  const a=S.assoc.find(x=>x.id===v);log(S,`Your ${a.type}${a.note?' ('+a.note+')':''} becomes a${to==='Enemy'?'n':''} ${to}.`);a.type=to;return}
 if((m=/^(adv|advc)([+-]\d)$/.exec(st))){S.dms.adv+=+m[2];log(S,`DM${sgn(+m[2])} to your next advancement${m[1]==='advc'?' or commission':''} roll.`);return}
 if((m=/^qual([+-]\d)$/.exec(st))){S.dms.qual+=+m[1];log(S,`DM${sgn(+m[1])} to your next qualification roll.`);return}
 if((m=/^surv([+-]\d)$/.exec(st))){S.dms.surv+=+m[1];log(S,`DM${sgn(+m[1])} to your next survival roll.`);return}
 if((m=/^survc([+-]\d)$/.exec(st))){if(cr){cr.survc=(cr.survc||0)+ +m[1];log(S,`DM${sgn(+m[1])} to all survival rolls in this career.`)}return}
 if((m=/^ben\+(\d)$/.exec(st))){S.benDM.push({n:+m[1],career:ctx.life?null:(S.cur&&S.cur.career),id:'b'+S.benDM.length});log(S,`DM+${m[1]} to any one Benefit roll${ctx.life?'':' from this career'}.`);return}
 if((m=/^brolls([+-])(\d|all)$/.exec(st))){if(!cr){log(S,'No career to adjust Benefit rolls in.');return}if(m[2]==='all'){cr.benLostAll=true;log(S,'You lose all Benefit rolls from this career.');return}const n=(m[1]==='+'?1:-1)*+m[2];cr.benAdj=(cr.benAdj||0)+n;log(S,`${n>0?'An extra':'Lose one'} Benefit roll from this career.`);return}
 if(st==='keepben'){S.T.keepBen=true;log(S,'You keep this term\u2019s Benefit roll.');return}
 if((m=/^ch (.+)$/.exec(st))){const opts=m[1].split('|');let v=opts[0];if(opts.length>1)v=yield choice('Which characteristic?',opts.map(x=>({v:x,label:x})));const mm=/^(\w+)([+-])(\d)$/.exec(v);const c2=mm[1],n=(mm[2]==='+'?1:-1)*+mm[3];
  if(c2==='PSI'){if(!S.psi.awake){log(S,'Not awakened: no PSI change.');return}setChar(S,'PSI',S.psi.psi+n,'event');return}
  setChar(S,c2,Math.max(0,(S.chars[c2]||0)+n),'event');if(n<0)yield* crisisCheck(S);return}
 if(st==='phys-1'){const v=yield choice('Reduce one physical characteristic by 1',PHYS.map(x=>({v:x,label:`${x} ${S.chars[x]} \u2192 ${S.chars[x]-1}`})));setChar(S,v,S.chars[v]-1,'injury');injPts(S,1,v);yield* crisisCheck(S);return}
 if(st==='burnout'){if(S.psi.awake){setChar(S,'PSI',S.psi.psi-1,'psychic burnout')}else setChar(S,'INT',S.chars.INT-1,'psychic burnout');yield* crisisCheck(S);return}
 if((m=/^chk (.+?) (\d+)(?: \{|$)/.exec(st))){let opts=topSplit(m[1],'|');if(opts.length===1&&opts[0]==='@')opts=[S.lastSkill||'Persuade'];const b=blocks(st);const r=yield* check(S,opts,+m[2]);
  if(b[2]!==undefined&&r.raw===2){yield* run(S,b[2],ctx);if(b[1])yield* run(S,b[1],ctx);return}
  yield* run(S,r.ok?b[0]:b[1],ctx);return}
 if(st.startsWith('opt ')){const b=blocks(st);const opts=b.map(x=>{const i=x.indexOf('|');return {label:x.slice(0,i),steps:x.slice(i+1)}});
  const noEff=st2=>{const m=/^sk1 ([^;|{]+)$/.exec(st2.trim());return m&&lvl(S,m[1].trim())>=1?` (you already have ${m[1].trim()} ${lvl(S,m[1].trim())}: no effect)`:''};
  const v=yield choice(ctx.title||'Choose',opts.map((x,i)=>({v:i,label:x.label,desc:describe(x.steps)+noEff(x.steps)})));yield* run(S,opts[v].steps,ctx);return}
 if((m=/^(roll1d|r2d) /.exec(st))){const b=blocks(st);const r=yield* roll(S,ctx.title?ctx.title+' (sub-roll)':'Roll',m[1]==='roll1d'?'1D':'2D');
  for(const x of b){const i=x.indexOf('|'),rg=x.slice(0,i).split('-').map(Number);const lo=rg[0],hi=rg[1]??rg[0];if(r.total>=lo&&r.total<=hi){yield* run(S,x.slice(i+1),ctx);break}}return}
 if(st.startsWith('r2 ')){const b=blocks(st);const r=yield* roll(S,'Roll 2D (a 2 means prison)','2D',{rr:2});if(r.total===2)yield* run(S,b[0],ctx);return}
 if((m=/^ifsp (\w+) /.exec(st))){if(S.species===m[1])yield* run(S,blocks(st)[0],ctx);return}
 if(st==='inj'||st==='sev'||st==='injhi'){yield* injury(S,st);return}
 if(st==='dis'){log(S,'Disaster: roll on the Mishap table, but you stay in the career.');yield* mishap(S,true);return}
 if(st==='mis'){yield* mishap(S,false);return}
 if(st==='life'){yield* lifeEvent(S);return}
 if(st==='unus'){yield* unusual(S);return}
 if(st==='promote'){S.T.autoPromote=true;log(S,'You will be promoted automatically this term (or commissioned, if you can be).');return}
 if(st==='autoadv'){S.dms.autoPass=true;log(S,'You automatically pass your next promotion or commission roll.');return}
 if(st==='stay'){S.T.stay=true;return}
 if(st==='leave'){S.T.leave=true;log(S,'You leave this career at the end of the term.');return}
 if(st==='noreenlist'){S.T.leave=true;log(S,'You may not re-enlist: you leave this career at the end of the term.');return}
 if(st==='pris'){S.next={career:'prisoner',forced:true};log(S,'You must take the Prisoner career next term.');return}
 if(st==='drifter'){S.next={career:'drifter',forced:true};log(S,'You go to the Drifter career next term.');return}
 if(st==='draft'){S.next={draft:true,forced:true};log(S,'You are drafted: roll on the Draft table next term.');return}
 if(st==='draftedu'){const r=yield* roll(S,'Draft (1\u20133 Army, 4\u20135 Marine, 6 Navy)','1D',{rr:1});const cid=r.total<=3?'army':r.total<=5?'marine':'navy';S.next={career:cid,forced:true,drafted:true};S.flags.draftUsed=true;log(S,`Drafted into the ${CAR[cid].name} next term.`);return}
 if((m=/^freeq (\w+)$/.exec(st))){S.freeQ=m[1];log(S,`You may enter the ${CAR[m[1]].name} career next term without a qualification roll.`);return}
 if(st==='nograd'){S.T.nograd=true;log(S,'You will not graduate this term.');return}
 if((m=/^par([+-]\d|-1D|re)$/.exec(st))){if(!cr)return;if(m[1]==='re'){const r=yield* roll(S,'New Parole Threshold (1D+4)','1D',{rr:1});cr.parole=Math.min(12,r.total+4)}else{cr.parole=Math.max(0,Math.min(12,(cr.parole||0)+ +m[1]))}log(S,`Parole Threshold is now ${cr.parole}.`);return}
 if(st==='awake'){S.flags.awakeFree=true;log(S,'You gain a free sanctioned awakening, which you can take at the start of any later term.');return}
 if(st==='awakenow'){yield* awaken(S,'free');return}
 if((m=/^(note|secret|gm) (.+)$/.exec(st))){if(m[1]==='note'){log(S,m[2])}else if(m[1]==='secret'){S.secrets.push({term:S.term,text:m[2]});log(S,'A secret the GM knows about.',{secret:m[2]})}else{S.gmItems.push({term:S.term,text:m[2],id:'g'+S.gmItems.length});log(S,'For the GM: '+m[2],{gm:true})}return}
 if(st==='skroll'){yield* skillRoll(S,'A free roll on any skill table');return}
 if((m=/^pickt (.+)$/.exec(st))){const L=[];for(const t of m[1].split('|')){if(t==='service')L.push(...c.service);if(t==='asg')L.push(...c.asgSkills[S.cur.asg])}const u=[...new Set(L)];const v=yield choice('Gain any one skill from these tables',u.map(x=>({v:x,label:x})));yield* gain(S,v);return}
 if((m=/^(xev|xasg|xmis) (.+)$/.exec(st))){const ids=m[2].split('|');let id=ids[0];if(ids.length>1)id=yield choice('Which career?',ids.map(x=>({v:x,label:CAR[x].name})));const X=CAR[id];
  if(m[1]==='xev'){const r=yield* roll(S,`${X.name} event`,'2D');log(S,X.events[r.total-2]);yield* run(S,CB_DSL.careers[id].e[r.total-2],{...ctx,title:`${X.name} event ${r.total}`});return}
  if(m[1]==='xmis'){const r=yield* roll(S,`${X.name} mishap`,'1D');log(S,X.mishaps[r.total-1]);yield* run(S,CB_DSL.careers[id].m[r.total-1],ctx);if(!S.T.stay)S.T.mishapLeave=true;S.T.mishap=true;return}
  const asg=yield choice(`Which ${X.name} specialist table?`,X.assignments.map(a=>({v:a.id,label:a.name})));const r=yield* roll(S,`${X.name} (${X.assignments.find(a=>a.id===asg).name}) skill`,'1D');yield* gain(S,X.asgSkills[asg][r.total-1]);return}
 if(st==='tutor'){const L=[...new Set(S.T.learned||[])];if(!L.length){log(S,'You learned no skills this term, so nothing happens.');return}const v=yield choice('Which skill do you roll?',L.map(x=>({v:x,label:x+' 9+'})));const r=yield* roll(S,`${v} 9+`,'2D',{dms:checkDMs(S,v),target:9});if(r.ok){yield* gainSkill(S,v,null);addAssoc(S,'Rival',1,'the tutor')}return}
 if((m=/^gamble(\+?) (.+)$/.exec(st))){const n0=benRolls(S,S.cur.career);const opts=[];for(let i=0;i<=n0;i++)opts.push({v:i,label:i?`Wager ${i}`:'Wager nothing',desc:i?`Win: +${Math.ceil(i/2)} Benefit rolls. Lose: \u2212${i}.`:''});
  const n=yield choice('How many Benefit rolls do you wager?',opts,{text:`You have ${n0} Benefit roll${n0===1?'':'s'} in this career so far.`});if(!n){log(S,'You do not gamble.');return}
  const r=yield* check(S,topSplit(m[2],'|'),8);cr.benAdj=(cr.benAdj||0)+(r.ok?Math.ceil(n/2):-n);log(S,r.ok?`You win ${Math.ceil(n/2)} extra Benefit roll${Math.ceil(n/2)>1?'s':''}.`:`You lose ${n} Benefit roll${n>1?'s':''}.`);if(m[1])yield* gainSkill(S,S.lastCheck,null);return}
 log(S,'(Unhandled effect: '+st+')');S.gmItems.push({term:S.term,text:'Unhandled effect: '+st,id:'g'+S.gmItems.length})}
/* a short plain description of a script, for option buttons */
function describe(s){if(!s)return 'No effect';return parseSteps(s).map(x=>{const h=head(x);
 if(/^sk1? /.test(h))return 'Gain '+h.replace(/^sk1? /,'').split('|').join(' or ')+(h.startsWith('sk1')?' 1':'');
 const D={con:'a Contact',ally:'an Ally',riv:'a Rival',ene:'an Enemy','riv|ene':'a Rival or Enemy',keepben:'keep this term\u2019s Benefit roll',stay:'stay in the career',leave:'leave the career',pris:'Prisoner career next term',inj:'roll on the Injury table',sev:'severe injury',any:'any skill +1',own:'+1 to a skill you have',drifter:'Drifter next term',nograd:'no graduation this term',awakenow:'awaken now'};
 if(D[h])return D[h];let m;if((m=/^(adv|advc)([+-]\d)/.exec(h)))return `DM${m[2]} to advancement`;if((m=/^qual([+-]\d)/.exec(h)))return `DM${m[1]} to next qualification`;if((m=/^ben\+(\d)/.exec(h)))return `DM+${m[1]} to a Benefit roll`;if((m=/^brolls([+-])(\w+)/.exec(h)))return m[2]==='all'?'lose all Benefit rolls':m[1]==='+'?'an extra Benefit roll':'lose a Benefit roll';
 if((m=/^ch (.+)/.exec(h)))return m[1].split('|').join(' or ');if((m=/^chk (.+?) (\d+)/.exec(h)))return `roll ${m[1].split('|').join(' or ')} ${m[2]}+`;if(h.startsWith('note'))return h.slice(5);if(h.startsWith('secret'))return 'the GM notes a secret';if((m=/^ene\*/.exec(h)))return 'Enemies';return h}).join('; ')}

/* ---------- injuries, ageing ---------- */
function injPts(S,n,c){S.injuries.push({c,term:S.term,career:S.cur&&S.cur.career,rank:S.cur?rankOf(S,S.cur.career):0,pts:n})}
function* injury(S,kind){const INJ='Injury table: '+CB_T.injury.map((x,i)=>`${i+1}: ${x}`).join(' \u00b7 ');let r=yield* roll(S,kind==='sev'?'Injury (severe: twice, take the lower)':kind==='injhi'?'Injury (twice, take the higher)':'Injury','1D',{hint:(kind==='sev'?'Severely injured: you roll twice on the Injury table and the LOWER (worse) result counts. ':kind==='injhi'?'You roll twice and the higher (better) result counts. ':'')+INJ});let res=r.total;
 if(kind!=='inj'){const r2=yield* roll(S,'Injury (second roll)','1D',{hint:INJ});res=kind==='sev'?Math.min(res,r2.total):Math.max(res,r2.total)}
 log(S,'Injury: '+CB_T.injury[res-1]+'.');
 const red=(c,n)=>{const was=S.chars[c];setChar(S,c,S.chars[c]-n,'injury');injPts(S,Math.min(n,was),c)};
 const pickPhys=function*(t,ex=[]){return yield choice(t,PHYS.filter(x=>!ex.includes(x)).map(x=>({v:x,label:`${x} (${S.chars[x]})`})))};
 if(res===1){const c=yield* pickPhys('Nearly killed: which characteristic loses 1D?');const d=yield* roll(S,`${c} loss`,'1D',{rr:1});red(c,d.total);for(const o of PHYS.filter(x=>x!==c))red(o,2)}
 else if(res===2){const c=yield* pickPhys('Severely injured: which characteristic loses 1D?');const d=yield* roll(S,`${c} loss`,'1D',{rr:1});red(c,d.total)}
 else if(res===3){const c=yield choice('Missing eye or limb: reduce STR or DEX by 2',['STR','DEX'].map(x=>({v:x,label:`${x} (${S.chars[x]})`})));red(c,2)}
 else if(res===4){const c=yield* pickPhys('Scarred: reduce any physical characteristic by 2');red(c,2)}
 else if(res===5){const c=yield* pickPhys('Injured: reduce any physical characteristic by 1');red(c,1)}
 yield* crisisCheck(S)}
function* crisisCheck(S){const z=CHS.filter(c=>S.chars[c]<=0);if(!z.length)return;
 const r=yield* roll(S,'Ageing crisis: medical care costs 1D \u00d7 Cr10,000','1D',{rr:0});const cost=r.total*10000;S.debt+=cost;
 for(const c of z)S.chars[c]=1;S.flags.crisis=true;log(S,`Crisis: ${z.join(', ')} fell to 0. Emergency care costs Cr${cost.toLocaleString('en-US')} (added to debt) and restores ${z.length>1?'them':'it'} to 1. You automatically fail all future qualification rolls.`)}
function* ageing(S){const dms=[['terms',-S.term]];if(S.flags.anaTerms)dms.push(['anagathics',S.flags.anaTerms]);
 const r=yield* roll(S,'Ageing','2D',{dms});const k=Math.max(-6,r.total);if(k>=1){log(S,'Ageing: no effect.');return}
 const [ph,me]=CB_T.ageing[String(k)];const v=yield formP('ageing','Ageing: choose which characteristics drop',{phys:ph,ment:me,chars:{...S.chars}});
 for(const x of v.phys||[])setChar(S,x.c,S.chars[x.c]-x.n,'ageing');for(const x of v.ment||[])setChar(S,x.c,S.chars[x.c]-x.n,'ageing');yield* crisisCheck(S)}

/* ---------- life events, mishaps, events ---------- */
function* lifeEvent(S){const r=yield* roll(S,'Life Event','2D',{hint:'Something in your personal life: the number picks what.'});log(S,'Life Event: '+CB_T.lifeEvents[r.total-2]);yield* run(S,CB_DSL.life[r.total-2],{life:true,title:'Life Event'})}
function* unusual(S){const r=yield* roll(S,'Unusual Event','1D');log(S,'Unusual Event: '+CB_T.unusual[r.total-1]);yield* run(S,CB_DSL.unusual[r.total-1],{life:true,title:'Unusual Event'})}
function* mishap(S,stay){const c=CAR[S.cur.career];const r=yield* roll(S,`${c.name} mishap (what went wrong)`,'1D',{hint:'The number picks what went wrong: '+c.mishaps.map((x,i)=>`${i+1}: ${x.split('.')[0]}`).join(' \u00b7 ')});log(S,'Mishap: '+c.mishaps[r.total-1]);S.T.mishap=!stay||S.T.mishap;
 const before=S.T.stay;S.T.stay=false;yield* run(S,CB_DSL.careers[c.id].m[r.total-1],{title:`Mishap ${r.total}`});
 if(!stay&&!S.T.stay)S.T.mishapLeave=true;if(stay)S.T.stay=before}

/* ---------- careers ---------- */
const rankOf=(S,cid)=>{const r=S.careers[cid];if(!r)return 0;return r.officer?r.oRank+(r.eRankAtComm||0):r.rank};
function benRolls(S,cid){const r=S.careers[cid];if(!r||r.benLostAll)return 0;const rk=Math.max(rankOf(S,cid),r.maxRank||0);const bonus=rk>=5?3:rk>=3?2:rk>=1?1:0;return Math.max(0,r.ben+bonus+(r.benAdj||0))}
function rankTable(c,cr){const R=c.ranks;if(R.all)return R.all;if(cr.officer)return R.officer;if(R.enlisted)return R.enlisted;return R[cr.asg]||R[Object.keys(R)[0]]}
function rankTitle(S,cid){const c=CAR[cid],cr=S.careers[cid];if(!cr)return '';const t=rankTable(c,cr);const i=cr.officer?cr.oRank:cr.rank;const e=t&&t[i];return (e&&e.t)||((cr.officer?'Officer rank ':'Rank ')+i)}
function* rankBonus(S,cid){const c=CAR[cid],cr=S.careers[cid];const t=rankTable(c,cr);const i=cr.officer?cr.oRank:cr.rank;const e=t&&t[i];
 if(e&&e.t)log(S,`New rank: ${e.t}.`);if(e&&e.b){log(S,`Rank bonus: ${e.b}.`);yield* gain(S,e.b,{why:'rank bonus'})}}
function skillTables(S,c,cr){const T=[{id:'pd',label:'Personal Development',rows:c.pd},{id:'service',label:'Service Skills',rows:c.service},{id:'asg',label:`Specialist (${c.assignments.find(a=>a.id===cr.asg).name})`,rows:c.asgSkills[cr.asg]}];
 if(c.advEd)T.push({id:'adv',label:`Advanced Education (EDU ${c.advEd.req.t}+)`,rows:c.advEd.rows,off:S.chars.EDU<c.advEd.req.t?`Needs EDU ${c.advEd.req.t}`:''});
 if(c.officer)T.push({id:'off',label:'Officer',rows:c.officer,off:cr.officer?'':'Commissioned officers only'});
 for(const a of c.assignments)if(a.id!==cr.asg&&false)T.push(a);return T}
function* skillRoll(S,title){const c=CAR[S.cur.career],cr=S.careers[S.cur.career];const T=skillTables(S,c,cr);
 const v=yield choice(title||'Choose a skill table to roll on',T.map(t=>({v:t.id,label:t.label,desc:t.rows.map((x,i)=>`${i+1} ${x}`).join(' \u00b7 '),disabled:!!t.off,why:t.off})),{kind:'table'});
 const t=T.find(x=>x.id===v);const r=yield* roll(S,`${t.label} skill`,'1D',{rr:1});log(S,`Rolled ${r.total}: ${t.rows[r.total-1]}.`);yield* gain(S,t.rows[r.total-1])}
function qualDMs(S,cid,asg){const c=CAR[cid],d=[];
 if(c.flags.qualDmPrev){const n=S.prev.filter(x=>x!==cid).length;if(n)d.push(['previous careers',-n])}
 if(c.flags.ageDm&&S.age>=c.flags.ageDm[0])d.push([`aged ${c.flags.ageDm[0]}+`,c.flags.ageDm[1]]);
 if(S.edu.uni&&S.edu.uni.grad&&c.flags.uniBonus&&(!c.flags.uniAsg||c.flags.uniAsg===asg))d.push([S.edu.uni.hon?'university honours':'university graduate',S.edu.uni.hon?2:1]);
 if(S.dms.qual)d.push(['event',S.dms.qual]);return d}
function canEnter(S,cid,C){const c=CAR[cid];
 if(c.flags.noEnter)return 'Only through events and mishaps';
 if(c.species&&!c.species.includes(S.species)&&!(S.unlock||[]).includes(cid))return `${c.species.join('/')} only (the GM can unlock it)`;
 if(c.flags.needAwake&&!S.psi.awake)return 'Awakened Travellers only';
 if(S.lastLeft===cid&&S.lastLeftTerm===S.term)return 'You left it last term';
 return ''}
function* enterCareer(S,cid,o={}){const c=CAR[cid];
 // assignment first (some qualification bonuses depend on it)
 let asg=o.asg;const asgs=c.assignments.filter(a=>!a.species||a.species.includes(S.species));
 if(!asg)asg=yield choice(`Choose your ${c.name} assignment`,asgs.map(a=>({v:a.id,label:a.name,desc:`Survival ${a.surv.c} ${a.surv.t}+ \u00b7 Advancement ${a.adv.c} ${a.adv.t}+${a.desc?' \u00b7 '+a.desc:''}`})));
 let auto=o.auto||c.flags.auto||c.flags.noEnter||!c.qual.length||(c.flags.eliteAuto&&S.chars.SOC>=10)||S.freeQ===cid||(S.edu.acad&&S.edu.acad.career===cid&&S.edu.acad.entry&&!S.prev.length);
 if(S.freeQ===cid)S.freeQ=null;
 if(!auto){const q=c.qual;let qc=q[0];if(q.length>1){qc=yield choice('Qualify with which characteristic?',q.map(x=>({v:x.c,label:`${x.c} ${x.t}+`,desc:`DM ${sgn(dm(S.chars[x.c]))}`})));qc=q.find(x=>x.c===qc)}
  const dms=[[qc.c,dm(qc.c==='PSI'?S.psi.psi:S.chars[qc.c])],...qualDMs(S,cid,asg)];
  const r=yield* roll(S,`Qualify for ${c.name}`,'2D',{dms,target:qc.t,hint:'Fail and you can submit to the Draft (once in a lifetime) or become a Drifter this term.'});S.dms.qual=0;
  if(S.flags.crisis){log(S,'After an ageing crisis you automatically fail qualification.');r.ok=false}
  if(!r.ok){return false}}
 else S.dms.qual=0;
 if(S.careers[cid]&&S.careers[cid].left){S.stints=S.stints||[];S.stints.push(S.careers[cid]);delete S.careers[cid]}
 S.careers[cid]=S.careers[cid]||{id:cid,terms:0,rank:0,maxRank:0,officer:false,oRank:0,ben:0,benAdj:0,asg,started:S.term};
 const cr=S.careers[cid];cr.asg=asg;cr.left=false;if(!S.prev.includes(cid))S.prev.push(cid);
 if(o.asCareerKey)cr.key=o.asCareerKey;
 S.cur={career:cid,asg,fresh:true};log(S,`Entered the ${c.name} career (${c.assignments.find(a=>a.id===asg).name}).`);
 if(c.id==='elite'&&!S.house){const h=c.houses[S.species]||c.houses.Human;const v=yield choice('Choose your house',h.map((x,i)=>({v:i,label:x.name,desc:`${x.outlook||x.ideals||''}${x.outlook||x.ideals?' \u00b7 ':''}House skill: ${x.skill}`})),{text:S.species==='Human'?'Human financial dynasties: you will name the dynasty on your sheet.':''});S.house=h[v];log(S,`House: ${S.house.name}.`);yield* gainSkill(S,S.house.skill,0)}
 if(cid==='prisoner'&&!cr.parole){const r=yield* roll(S,'Parole Threshold (1D+4)','1D',{rr:1});cr.parole=Math.min(12,r.total+4);log(S,`Parole Threshold: ${cr.parole}.`)}
 return true}
function* draft(S){S.flags.draftUsed=true;const r=yield* roll(S,'The Draft','1D');const d=CB_T.draft[r.total-1];let cid=d.career,asg=d.asg;
 if(S.species==='Avari'&&['navy','army','marine'].includes(cid)){cid='avari_defence_fleet';asg=null;log(S,'As an Avari you are drafted into the Avari Defence Fleet.')}
 if(S.species==='Hocek'&&['navy','army','marine'].includes(cid)){cid='pact_auxiliary';asg=null;log(S,'As a Hocek you are drafted into the Pact Auxiliary.')}
 log(S,`Drafted: ${CAR[cid].name}${asg?' ('+CAR[cid].assignments.find(a=>a.id===asg).name+')':''}.`);return yield* enterCareer(S,cid,{asg,auto:true,drafted:true})}
function* commissionRoll(S,c,cr,pre){const dms=[[c.commission.c,dm(S.chars[c.commission.c])]];
 const after=cr.terms-(pre?0:0);if(!pre&&cr.terms>0)dms.push(['terms after the first',-cr.terms]);if(S.dms.adv)dms.push(['event',S.dms.adv]);
 if(pre==='acad')dms.push(['academy graduate',2]);if(!pre&&S.trainPen&&!['psion','covenant_order'].includes(c.id))dms.push(['psionic training',-1]);if(pre==='uni'&&S.edu.uni.hon)dms.push(['university honours',2]);
 let ok;if(pre==='acadHon'||S.dms.autoPass){log(S,'Commission: passed automatically.');ok=true;S.dms.autoPass=false}
 else{const r=yield* roll(S,`${c.name} commission`,'2D',{dms,target:c.commission.t});ok=r.ok}
 S.dms.adv=0;if(ok){cr.eRankAtComm=cr.rank;cr.officer=true;cr.oRank=1;cr.maxRank=Math.max(cr.maxRank,rankOf(S,c.id));log(S,'Commissioned: you are now an officer.');yield* rankBonus(S,c.id)}return ok}
function* careerTerm(S,C){const cid=S.cur.career,c=CAR[cid],cr=S.careers[cid],asg=c.assignments.find(a=>a.id===cr.asg);
 S.T={learned:[],keepBen:false,mishap:false,mishapLeave:false,leave:false,stay:false,mustStay:false,autoPromote:false};
 // pre-first-term commission for graduates
 if(S.cur.fresh&&c.flags.commission&&cr.terms===0&&S.prev.length===1&&(S.edu.uni&&S.edu.uni.grad||S.edu.acad&&S.edu.acad.grad&&S.edu.acad.career===cid)&&!cr.officer){
  const pre=S.edu.acad&&S.edu.acad.grad&&S.edu.acad.career===cid?(S.edu.acad.hon?'acadHon':'acad'):'uni';
  const v=yield choice('Roll for a commission before your first term?',[{v:1,label:'Roll for a commission',desc:pre==='acadHon'?'Passes automatically (academy honours)':`${c.commission.c} ${c.commission.t}+`},{v:0,label:'No, serve as enlisted'}]);
  if(v){yield* commissionRoll(S,c,cr,pre);cr.preComm=true}}
 // training
 if(cr.terms===0){
  if(S.edu.acad&&S.edu.acad.grad&&S.edu.acad.career===cid&&!S.edu.acad.used){S.edu.acad.used=true;const v=yield formP('multi','Academy graduate: choose three Service Skills to raise to level 1',{n:3,opts:[...new Set(c.service)]});for(const x of v)yield* gain(S,x.replace(/ or .*/,'')+' 1')}
  const first=S.prev.length===1&&S.careerTerms===0;const tbl=c.flags.basicFromAsg?c.asgSkills[cr.asg]:c.service;
  if(first){log(S,`Basic training: all ${c.flags.basicFromAsg?'assignment':'Service'} skills at level 0.`);for(const x of tbl){for(const y of topSplit(x,' or ').slice(0,1))yield* gain(S,y.replace(/\s*\d$/,'')+' 0')}}
  else{const v=yield choice('Basic training: choose one skill at level 0',[...new Set(tbl)].map(x=>({v:x,label:x})));yield* gain(S,v.replace(/\s*\d$/,'').replace(/ or .*/,'')+' 0')}
 } else yield* skillRoll(S,'Choose a skill table for this term');
 // survival
 const sdms=[[asg.surv.c,dm(S.chars[asg.surv.c])]];if(S.awkPen)sdms.push(['natural awakening attempt',-1]);if(S.dms.surv)sdms.push(['event',S.dms.surv]);if(cr.survc)sdms.push(['career',cr.survc]);
 let sr=yield* roll(S,'Survival','2D',{dms:sdms,target:asg.surv.t,nat2fail:true,hint:'Fail (or roll a natural 2) and you suffer a mishap: usually you leave the career and lose this term\u2019s Benefit roll. Succeed and you roll for an event.'});S.dms.surv=0;
 if(sr.ok&&S.flags.ana){const s2=yield* roll(S,'Survival (anagathics: second roll)','2D',{dms:sdms,target:asg.surv.t,nat2fail:true});if(!s2.ok)sr=s2}
 if(!sr.ok){yield* mishap(S,false)}
 else{const er=yield* roll(S,`${c.name} event (what happens this term)`,'2D',{hint:'Not a pass or fail: the number picks what happened this term. 7 is a Life Event.'});log(S,'Event: '+c.events[er.total-2]);yield* run(S,CB_DSL.careers[cid].e[er.total-2],{title:`Event ${er.total}`,event:true})}
 const left=S.T.mishapLeave;
 // commission or advancement
 if(!left){
  let commed=false;
  const canComm=c.flags.commission&&!cr.officer&&(cr.terms===0||S.chars.SOC>=9)&&!cr.preCommTried;
  if(canComm){const v=yield choice('Try for a commission this term?',[{v:1,label:'Roll for a commission',desc:`${c.commission.c} ${c.commission.t}+${cr.terms?`, DM\u2212${cr.terms} for terms after the first`:''}${S.T.autoPromote?' (automatic this term)':''}`},{v:0,label:'No, roll for advancement'}]);
   if(v){if(S.T.autoPromote){S.dms.autoPass=true;S.T.autoPromote=false}commed=yield* commissionRoll(S,c,cr,false)}}
  if(!commed){
   if(S.T.autoPromote){log(S,'Promoted automatically.');if(cr.officer)cr.oRank=Math.min(6,cr.oRank+1);else cr.rank=Math.min(6,cr.rank+1);cr.maxRank=Math.max(cr.maxRank,rankOf(S,cid));yield* rankBonus(S,cid);yield* skillRoll(S,'Promotion: an extra roll on any skill table')}
   else{const adms=[[asg.adv.c,dm(S.chars[asg.adv.c])]];if(S.trainPen&&!['psion','covenant_order'].includes(cid))adms.push(['psionic training',-1]);if(S.dms.adv)adms.push(['event',S.dms.adv]);
    let r;if(S.dms.autoPass){log(S,'Advancement: passed automatically.');S.dms.autoPass=false;r={ok:true,raw:7,total:99}}
    else r=yield* roll(S,'Advancement','2D',{dms:adms,target:asg.adv.t,hint:`Success: promotion, the new rank\u2019s bonus and an extra skill roll. A total of ${cr.terms+1} or less means you must leave after this term; a natural 12 means you must stay.`});S.dms.adv=0;
    if(cid==='prisoner'){if(S.release){S.release=false;S.T.leave=true;log(S,'Released by the GM.')}else if(r.total>cr.parole){log(S,`Advancement ${r.total} beats your Parole Threshold of ${cr.parole}: your sentence ends.`);S.T.leave=true}else{log(S,`Parole Threshold ${cr.parole} not beaten: you must stay next term.`);S.T.mustStay=true}}
    if(r.ok){if(cr.officer)cr.oRank=Math.min(6,cr.oRank+1);else cr.rank=Math.min(6,cr.rank+1);cr.maxRank=Math.max(cr.maxRank,rankOf(S,cid));yield* rankBonus(S,cid);yield* skillRoll(S,'Advancement: an extra roll on any skill table')}
    if(r.raw===12&&cid!=='prisoner'){S.T.mustStay=true;log(S,'A natural 12: you must stay in this career next term.')}
    else if(r.total<=cr.terms+1&&cid!=='prisoner'&&r.total<99){S.T.leave=true;log(S,`Advancement roll ${r.total} is not above your ${cr.terms+1} term${cr.terms?'s':''} here: you must leave after this term.`)}}}
 }
 cr.terms++;S.careerTerms++;S.tl=S.tl||[];S.tl.push({n:S.term,career:cid,label:`${c.name} (${asg.name})`,rank:rankTitle(S,cid),mishap:!!S.T.mishap,events:H(S).lines.filter(l=>/^(Event|Mishap|Life Event|Unusual Event):/.test(l.text)).map(l=>l.text)});if(!S.T.mishap||S.T.keepBen)cr.ben++;else log(S,'This term\u2019s Benefit roll is lost.');
 if(cid==='prisoner'&&S.T.mishapLeave){S.T.mishapLeave=false}
 return {left:S.T.mishapLeave||(S.T.leave&&!S.T.mustStay),mustStay:S.T.mustStay&&!S.T.mishapLeave}}
/* ---------- education ---------- */
function* university(S){const dms=[['EDU',dm(S.chars.EDU)]];if(S.term===2)dms.push(['term 2',-1]);if(S.term===3)dms.push(['term 3',-2]);if(S.chars.SOC>=9)dms.push(['SOC 9+',1]);
 const r=yield* roll(S,'University entry','2D',{dms,target:7,hint:'Fail and you try a career this same term instead.'});if(!r.ok)return false;
 S.T={learned:[],nograd:false};const v=yield formP('uni','University: choose one skill at level 0 and one at level 1',{opts:CB_T.uniSkills});
 const k0=yield* gainSkill(S,v.l0,0),k1=yield* gainSkill(S,v.l1,1);setChar(S,'EDU',S.chars.EDU+1,'university');
 const er=yield* roll(S,'Education event (what happens this term)','2D',{hint:'Not a pass or fail: the number picks what happened to you while studying.'});log(S,'Event: '+CB_T.preEvents[er.total-2]);yield* run(S,CB_DSL.pre[er.total-2],{title:'Education event'});
 S.edu.uni={grad:false,hon:false};
 if(!S.T.nograd){const gd0=[['INT',dm(S.chars.INT)]];if(S.awkPen)gd0.push(['natural awakening attempt',-1]);if(S.trainPen)gd0.push(['psionic training',-1]);const g=yield* roll(S,'Graduation','2D',{dms:gd0,target:7,hint:'Graduate: your university skills rise to 1 and 2, EDU +2, and DM+1 to qualify for several careers. 11+ is honours (DM+2).'});if(g.ok){S.edu.uni={grad:true,hon:g.total>=11};log(S,`Graduated${S.edu.uni.hon?' with honours':''}.`);
  yield* gainSkill(S,v.l0,1);yield* gainSkill(S,k1.replace(/ \(.*/,'')===k1?v.l1:k1,2);setChar(S,'EDU',S.chars.EDU+2,'graduation')}}
 return true}
function* academy(S,a){const c=CAR[a.id];const dms=[[a.entry.c,dm(S.chars[a.entry.c])]];if(S.term===2)dms.push(['term 2',-2]);if(S.term===3)dms.push(['term 3',-4]);
 const r=yield* roll(S,`${a.name} entry`,'2D',{dms,target:a.entry.t});if(!r.ok)return false;
 S.T={learned:[],nograd:false};log(S,`All ${c.name} Service Skills at level 0.`);for(const x of c.service)yield* gain(S,topSplit(x,' or ')[0].replace(/\s*\d$/,'')+' 0');
 const er=yield* roll(S,'Education event (what happens this term)','2D',{hint:'Not a pass or fail: the number picks what happened to you while studying.'});log(S,'Event: '+CB_T.preEvents[er.total-2]);yield* run(S,CB_DSL.pre[er.total-2],{title:'Education event'});
 S.edu.acad={career:a.id,grad:false,hon:false,entry:true};
 if(!S.T.nograd){const gd=[['INT',dm(S.chars.INT)]];if(S.chars.END>=8)gd.push(['END 8+',1]);if(S.chars.SOC>=8)gd.push(['SOC 8+',1]);if(S.awkPen)gd.push(['natural awakening attempt',-1]);if(S.trainPen)gd.push(['psionic training',-1]);const g=yield* roll(S,'Graduation','2D',{dms:gd,target:8});
  if(g.ok){S.edu.acad={career:a.id,grad:true,hon:g.total>=11,entry:true};setChar(S,'EDU',S.chars.EDU+1,'graduation');if(S.edu.acad.hon)setChar(S,'SOC',S.chars.SOC+1,'honours');log(S,`Graduated${S.edu.acad.hon?' with honours':''}: automatic entry to the ${c.name}.`)}
  else if(g.raw<=2){S.edu.acad.entry=false;log(S,'Failed badly: no automatic entry.')}else log(S,`Did not graduate, but may still enter the ${c.name} (no first-term commission).`)}
 return true}

/* ---------- psionics ---------- */
function talentDMs(S,t,checks){const d=[['PSI',dm(S.psi.psi)],['learning',TALENTS[t]]];if(checks)d.push(['earlier checks this term',-checks]);if(S.psi.natural)d.push(['natural awakening',2]);
 if(S.cur&&S.cur.career==='covenant_order'&&S.cur.asg==='mentor')d.push(['Covenant Mentor',1]);
 if(S.cur&&!['psion','covenant_order'].includes(S.cur.career)){const n=(S.careers[S.cur.career]||{terms:0}).terms+(S.cur.fresh?1:1);d.push(['terms in this career',-n])}return d}
function* learnTalents(S,onAwake){let checks=0;const tried=new Set();
 while(true){const opts=Object.keys(TALENTS).filter(t=>S.talents[t]===undefined&&!tried.has(t)).map(t=>{const d=talentDMs(S,t,checks),s=d.reduce((a,b)=>a+b[1],0);return {v:t,label:t,desc:onAwake&&checks===0&&t==='Telepathy'?'Automatic if chosen first':`PSI 8+, DM ${sgn(s)}`}});
  if(!onAwake&&checks>0)break;opts.push({v:'',label:onAwake?'Stop trying for talents':'Skip'});
  const v=yield choice(onAwake?'Try to learn a talent':'Learn a new talent',opts);if(!v)break;
  if(onAwake&&checks===0&&v==='Telepathy'){S.talents.Telepathy=0;log(S,'Telepathy learned automatically.');checks++;continue}
  tried.add(v);const r=yield* roll(S,`Learn ${v}`,'2D',{dms:talentDMs(S,v,checks),target:8,rr:2});checks++;if(r.ok){S.talents[v]=0;log(S,`Talent learned: ${v} 0.`)}if(!onAwake)break}}
function* awaken(S,method){
 if(S.psi.awake||S.psi.never)return;let ok=false,type='registered';
 if(method==='free'||method==='covenant'){ok=true;log(S,method==='covenant'?'Covenant Order: awakened by a sanctioned device, no roll needed.':'Free sanctioned awakening.');if(method==='free')S.flags.awakeFree=false}
 else if(method==='natural'){const d=[['INT',dm(S.chars.INT)]];if(S.edu.uni&&S.edu.uni.grad)d.push([S.edu.uni.hon?'university honours':'university graduate',S.edu.uni.hon?2:1]);if(S.species==='Hocek')d.push(['Hocek affinity',2]);if(S.psi.natFails)d.push(['earlier attempts',S.psi.natFails]);if(S.cur&&S.cur.career==='covenant_order')d.push(['Covenant Order',2]);
  S.awkPen=true;const r=yield* roll(S,'Natural awakening','2D',{dms:d,target:10,hint:'Win or lose, the attempt gives DM\u22121 to this term\u2019s survival or graduation roll.'});ok=r.ok;type='undocumented';if(!ok)S.psi.natFails++}
 else if(method==='sanctioned'){const d=[['SOC',dm(S.chars.SOC)]];if(S.cur&&S.careers[S.cur.career]&&S.careers[S.cur.career].officer)d.push(['commissioned officer',2]);const r=yield* roll(S,'Sanctioned awakening','2D',{dms:d,target:8});ok=r.ok}
 else if(method==='unsanctioned'){const c=yield choice('Roll SOC or INT?',['SOC','INT'].map(x=>({v:x,label:`${x} 6+`,desc:`DM ${sgn(dm(S.chars[x]))}`})));const r=yield* roll(S,'Unsanctioned awakening','2D',{dms:[[c,dm(S.chars[c])]],target:6});ok=r.ok;type='undocumented'}
 if(!ok){log(S,'The awakening attempt fails. You may try again at the start of a later term.');return}
 if(method==='sanctioned'||method==='unsanctioned'){const T=CB_T.deviceCost[method];const r=yield* roll(S,`${method==='sanctioned'?'Sanctioned':'Unsanctioned'} device cost`,'1D',{rr:1,hint:T.map((x,i)=>`${i+1}: ${x.text}`).join(' \u00b7 ')});const e=T[r.total-1];
  S.psiCost=(S.psiCost||0)+e.cost;log(S,`Device cost: ${e.text}.`);if(e.assoc)addAssoc(S,e.assoc,1,e.note)}
 const pd=[['career terms before this one',-S.careerTerms]];const pr=yield* roll(S,'PSI'+(S.species==='Hocek'?' (Hocek: Boon)':''),S.species==='Hocek'?'3Dk2':'2D',{dms:pd,rr:0});
 if(pr.total<=0){S.psi.never=true;log(S,'PSI 0 or less: you have aged past the point of awakening and can never be awakened.');return}
 S.psi={...S.psi,awake:true,type,psi:pr.total,natural:method==='natural',awakeTerm:S.term,lastTrain:S.term};log(S,`Awakened (${type==='registered'?'Registered Psion':'Undocumented Psion'}) with PSI ${pr.total}.`);
 if(method==='unsanctioned'){const b=yield* roll(S,'Black-market awakening side effects','2D',{rr:2});const k=b.total>=12?'12':b.total>=10?'10':b.total>=5?'5':b.total>=3?'3':'2';log(S,CB_T.blackMarket[k]);S.psi.bm=CB_T.blackMarket[k];
  if(k==='2'){S.psi.awake=false;S.psi.never=true;setChar(S,'INT',S.chars.INT-1,'black-market device');return}if(k==='12')S.psi.psi++}
 yield* learnTalents(S,true)}
function* psiTraining(S){if(!S.psi.awake||S.psi.awakeTerm===S.term)return;
 if(S.psi.type==='undocumented'&&(S.term-S.psi.awakeTerm)%2!==0){log(S,'Undocumented psions train only every other term: no training roll this term.');return}
 const known=Object.keys(S.talents);const opts=[{v:'learn',label:'Learn a new talent',desc:'PSI 8+ with the talent\u2019s learning DM \u00b7 DM\u22121 to advancement'}];for(const t of known)opts.push({v:'imp:'+t,label:`Improve ${t} (${S.talents[t]} \u2192 ${S.talents[t]+1})`,desc:'PSI 6+ \u00b7 DM\u22121 to advancement',disabled:S.talents[t]>=2,why:'Maximum 2 during creation'});opts.push({v:'',label:'Skip training this term'});
 const v=yield choice('Psionic training this term',opts,{text:'Training gives DM\u22121 to this term\u2019s advancement (or commission, or graduation) roll, except in the Psion and Covenant Order careers.'});if(!v)return;S.trainPen=true;if(v==='learn'){yield* learnTalents(S,false);return}const t=v.slice(4);
 const r=yield* roll(S,`Train ${t} (PSI 6+)`,'2D',{dms:[['PSI',dm(S.psi.psi)]],target:6,rr:2});if(r.ok){S.talents[t]++;log(S,`${t} rises to ${S.talents[t]}.`)}else log(S,`${t} does not improve this term.`)}

/* ---------- mustering out ---------- */
function holdingFor(c,row){return Math.round(c.muster.cash[row]*0.04/100)*100}
function* benefit(S,cid,row,text){const c=CAR[cid];text=text.trim();
 const ors=topSplit(text,' or ');if(ors.length>1&&!/whichever/.test(text)){const v=yield choice('Choose a benefit',ors.map(x=>({v:x,label:x})));return yield* benefit(S,cid,row,v)}
 const ands=topSplit(text.replace(/ \+ /g,' and '),' and ');if(ands.length>1){for(const x of ands)yield* benefit(S,cid,row,x);return}
 let m;
 if((m=/^(STR|DEX|END|INT|EDU|SOC) \+(\d)$/.exec(text))){setChar(S,m[1],S.chars[m[1]]+ +m[2],'benefit');return}
 if(/^(an )?Ally$/i.test(text)){addAssoc(S,'Ally');return}if(/^Contact$/.test(text)){addAssoc(S,'Contact');return}if(/^Two Contacts$/.test(text)){addAssoc(S,'Contact',2);return}
 if((m=/^Gain (.+)$/.exec(text))){const opts=topSplit(m[1].replace(/, /g,' or '),' or ');if(/ and /.test(m[1])){for(const x of m[1].split(/, | and /))yield* gain(S,x.trim());return}const v=yield choice('Choose a skill',opts.map(x=>({v:x,label:x+' +1'})));yield* gain(S,v);return}
 const sigOK=!S.sig.includes(cid);
 const conv=function*(label,fn){if(sigOK){const v=yield choice(`${label}: take the conversion or your signature item?`,[{v:'c',label,desc:'Campaign conversion'},{v:'s',label:c.sig.name,desc:c.sig.perk}]);if(v==='s'){S.sig.push(cid);S.items.push({name:c.sig.name,note:c.sig.perk,sig:true});log(S,`Signature item: ${c.sig.name}.`);return}}yield* fn()};
 if((m=/^(1D|2D|Two|\d+)? ?Ship Shares?$/i.exec(text))){let n=1;const q=(m[1]||'').toUpperCase();if(q==='TWO')n=2;else if(q==='1D'||q==='2D'){const r=yield* roll(S,`${q} Ship Shares`,q,{rr:0});n=r.total}else if(m[1])n=+m[1]||1;
  yield* conv(`${n} Requisition Chit${n>1?'s':''} (from Ship Shares)`,function*(){S.chits+=n;log(S,`+${n} Requisition Chit${n>1?'s':''}.`)});return}
 if((m=/^(\d+|Two|2|4)? ?Requisition Chits?(?: \((.+)\))?$/i.exec(text))){const n=/^two$/i.test(m[1]||'')?2:m[1]?(+m[1]||1):1;
  const campaign=!c.core;const give=function*(){S.chits+=n;log(S,`+${n} Requisition Chit${n>1?'s':''}${m[2]?' ('+m[2]+')':''}.`)};if(campaign)yield* conv(`${n} Requisition Chit${n>1?'s':''}`,give);else yield* give();return}
 if(/TAS Membership|Wayfarers/.test(text)){if(S.wayfarer){S.chits+=2;log(S,'Wayfarers\u2019 Circle Full Membership again: 2 Requisition Chits instead.')}else{S.wayfarer=true;log(S,'Avari Wayfarers\u2019 Circle: Full Membership.')}return}
 if((m=/^Holding \((.+)\)$/.exec(text))){const w=holdingFor(c,row);S.holdings.push({name:m[1],weekly:w,career:cid});log(S,`Holding (${m[1]}) paying Cr${w.toLocaleString('en-US')} a week.`);return}
 if(/^(Free Trader|Far Trader)$/.test(text)){yield* conv('Holding (shipping line) + 2 Chits',function*(){const w=holdingFor(c,row);S.holdings.push({name:'shipping line',weekly:w,career:cid});S.chits+=2;log(S,`Holding (shipping line, Cr${w.toLocaleString('en-US')}/week) and 2 Requisition Chits.`)});return}
 if(/^(Yacht|Lab Ship)$/.test(text)){yield* conv('Holding (company or research firm) + 2 Chits',function*(){const w=holdingFor(c,row);S.holdings.push({name:text==='Yacht'?'company':'research firm',weekly:w,career:cid});S.chits+=2;log(S,`Holding (Cr${w.toLocaleString('en-US')}/week) and 2 Requisition Chits.`)});return}
 if(/^Scout Ship$/.test(text)){yield* conv('Reserve Scout status + 1 Chit',function*(){S.reserveScout=true;addAssoc(S,'Contact',1,'Scout Service');S.chits+=1;log(S,'Reserve Scout status (free nav data at friendly ports) and 1 Requisition Chit.')});return}
 if(/^Ship.s Boat/.test(text)){yield* conv('Your own small craft (or 2 Chits if no hangar room)',function*(){S.items.push({name:'Small craft (ship\u2019s boat)',note:'Kept in the frigate\u2019s hangar if there is room; otherwise 2 Requisition Chits'});log(S,'Your own small craft.')});return}
 S.items.push({name:text,note:`${c.name} benefit`});log(S,`Benefit: ${text}.`)}
/* how a core Benefit result reads in the campaign (the conversion happens when it is rolled) */
function benShow(x){if(/Ship Shares?$/i.test(x))return x+' (Requisition Chits)';if(/^(Free Trader|Far Trader|Yacht|Lab Ship)$/.test(x))return x+' \u2192 Holding + 2 Chits';
 if(/^Scout Ship$/.test(x))return x+' \u2192 Reserve Scout + 1 Chit';if(/^Ship.s Boat/.test(x))return x+' \u2192 your own small craft';if(/TAS Membership/.test(x))return 'Wayfarers\u2019 Circle membership';return x}
function* muster(S,cid){const c=CAR[cid],cr=S.careers[cid];const n=benRolls(S,cid);cr.left=true;S.lastLeft=cid;S.lastLeftTerm=S.term;
 log(S,`Mustering out of the ${c.name}: ${n} Benefit roll${n===1?'':'s'}.`);
 const rk=Math.max(rankOf(S,cid),cr.maxRank||0);
 for(let i=0;i<n;i++){
  const cashOK=S.cashRolls<3;const dms=[];if(rk>=5)dms.push(['rank 5+',1]);
  const pend=S.benDM.filter(b=>!b.used&&(!b.career||b.career===cid));
  const col=yield choice(`Benefit roll ${i+1} of ${n}`,[{v:'cash',label:'Cash',desc:c.muster.cash.map((x,j)=>`${j+1}: Cr${x.toLocaleString('en-US')}`).join(' \u00b7 '),disabled:!cashOK,why:'Cash only 3 times in a lifetime'},{v:'ben',label:'Benefits',desc:c.muster.ben.map((x,j)=>`${j+1}: ${benShow(x)}`).join(' \u00b7 ')}],{text:`Cash rolls used: ${S.cashRolls} of 3.`});
  if(col==='cash'&&lvl(S,'Gambler')>=0)dms.push(['Gambler',1]);
  if(pend.length){const v=yield choice('Use a bonus on this roll?',[{v:'',label:'No bonus'},...pend.map(b=>({v:b.id,label:`DM+${b.n}`,desc:b.career?'From this career':'From a Life Event'}))]);if(v){const b=S.benDM.find(x=>x.id===v);b.used=true;dms.push(['bonus',b.n])}}
  const r=yield* roll(S,`${c.name} ${col==='cash'?'Cash':'Benefit'} roll`,'1D',{dms,rr:1});const row=Math.min(7,Math.max(1,r.total))-1;
  if(col==='cash'){S.cashRolls++;S.cash+=c.muster.cash[row];log(S,`Cash: Cr${c.muster.cash[row].toLocaleString('en-US')}.`)}else yield* benefit(S,cid,row,c.muster.ben[row])}
 if(c.flags.pension&&cr.terms>=5){const p=CB_T.pension;const v=cr.terms>=9?p['8']+(cr.terms-8)*p.per:p[String(cr.terms)];S.pension+=v;log(S,`Pension: Cr${v.toLocaleString('en-US')} a year (paid weekly).`)}
 S.cur=null}

/* ---------- the whole creation ---------- */
function* flow(S,C){
 S.step='identity';
 let a=yield formP('identity','Name and species');S.name=a.name;S.species=a.species;S.fv=+a.fv||1;log(S,`${a.name}, ${a.species}.`);
 if(a.quick){for(const c of CHS)S.chars[c]=7;S.age=30;S.careerTerms=3;S.term=3;S.quick=true;for(const k of ['Gun Combat','Pilot','Electronics','Medic'])S.skills[k]=0;log(S,'Quick test character: all characteristics 7, straight to the group steps.');S.step='leftover';
  while(true){const g=yield {k:'wait',gate:'package',title:'Skill package'};if(g.t==='gate'){S.pkg=g.v;break}}
  if(S.pkg)for(const s of S.pkg.skills||[])yield* gainSkill(S,s,1);S.step='done';S.done=true;while(true)yield {k:'done',title:'Finished (test)'}}
 S.step='gate';
 while(true){const g=yield {k:'wait',gate:'species',title:'Waiting for everyone to choose a species'};if(g.t==='gate')break;if(g.v&&g.v.species){S.species=g.v.species;S.name=g.v.name||S.name;log(S,`Changed species to ${S.species}.`)}}
 S.step='chars';
 const charRoll=function*(title){const r=yield rollP(title,'chars',{rr:0,dms:[],text:'Six rolls: two with a Boon (3D, keep the highest two) and four at 2D.'});
  S.charRolls=r.d.map((d,i)=>i<2?d.slice().sort((x,y)=>y-x).slice(0,2).reduce((x,y)=>x+y,0):d.reduce((x,y)=>x+y,0));S.charDice=r.d;const tot=S.charRolls.reduce((a,b)=>a+b,0);S.rolls.push({ai:S._ai,title,dice:'chars',d:r.d,total:tot,term:0,vals:S.charRolls});log(S,`${title}: ${S.charRolls.join(', ')} (total ${tot}).`,{roll:S.rolls.length-1});return tot};
 let ctot=yield* charRoll('Characteristic rolls');
 if(ctot<=BADLUCK){const v=yield choice('Bad luck: ask for a reroll?',[{v:'keep',label:'Keep these rolls'},{v:'ask',label:'Ask the GM for a bad-luck reroll',desc:'You must take the new rolls, and start with 2 fewer Reroll Points'}],{text:`A total of ${ctot} is in the unluckiest 10% of arrays (${BADLUCK} or less; the average is about 45).`});
  if(v==='ask'){const g=yield {k:'wait',gate:'badluck',title:'Waiting for the GM to approve the bad-luck reroll'};
   if(g.v&&g.v.ok){S.badLuck=true;log(S,'The GM approved a bad-luck reroll: the new rolls must be taken, and you start with 2 fewer Reroll Points.');ctot=yield* charRoll('Bad-luck reroll')}else log(S,'The GM declined the bad-luck reroll.')}}
 const as=yield formP('assign','Assign your characteristics',{vals:S.charRolls,species:S.species});
 for(const c of CHS)S.chars[c]=S.charRolls[as[c]];const mods=CB_T.species[S.species].mods;for(const [c,n] of Object.entries(mods)){S.chars[c]=Math.max(1,S.chars[c]+n);log(S,`${S.species}: ${c} ${sgn(n)}.`)}
 log(S,'Characteristics: '+CHS.map(c=>c+' '+S.chars[c]).join(', ')+'.');
 S.rpBracket=rpFor(S,S.chars.SOC);S.rpStart=Math.max(1,S.rpBracket-(S.badLuck?2:0));S.rp=S.rpStart;log(S,`Reroll Points: ${S.rp}${S.badLuck?' (2 fewer after the bad-luck reroll)':''}.`);
 S.step='bg';const nb=Math.max(0,dm(S.chars.EDU)+3)+(S.species==='Human'?1:0);
 const bg=yield formP('background',`Background skills: choose ${nb} at level 0`,{n:nb,opts:CB_T.background});for(const s of bg)yield* gainSkill(S,s,0);
 S.step='terms';
 while(true){
  // what to do this term
  const forced=S.next;S.next=null;const opts=[];
  if(!forced){
   if(S.cur&&!S.mustLeave)opts.push({v:'cont',label:`Continue as ${CAR[S.cur.career].name} (${CAR[S.cur.career].assignments.find(x=>x.id===S.careers[S.cur.career].asg).name})`,desc:`${S.careers[S.cur.career].terms} term${S.careers[S.cur.career].terms===1?'':'s'} served \u00b7 ${rankTitle(S,S.cur.career)}`});
   if(!S.cur){
    if(S.term<3&&!(S.edu.uni&&S.edu.uni.done)&&!S.edu.acad&&!S.eduTriedThisTerm){opts.push({v:'uni',label:'University',desc:`EDU 7+${S.term===1?', DM\u22121':S.term===2?', DM\u22122':''}${S.chars.SOC>=9?', DM+1 for SOC 9+':''}`});for(const x of CB_T.academies){const c=CAR[x.id];const lock=c.species&&!c.species.includes(S.species)&&!(S.unlock||[]).includes(x.id);opts.push({v:'acad:'+x.id,label:x.name,desc:`${x.entry.c} ${x.entry.t}+${S.term===1?', DM\u22122':S.term===2?', DM\u22124':''}`,disabled:lock,why:lock?`${c.species.join('/')} only`:''})}}
    const acad=S.edu.acad&&S.edu.acad.entry&&!S.prev.length?S.edu.acad:null;
    for(const c of CB_CAREERS){const why=canEnter(S,c.id,C);if(c.flags.noEnter)continue;const free=acad&&acad.career===c.id;opts.push({v:'car:'+c.id,label:c.name,desc:free?'No entry roll due to graduation':c.flags.auto?'Automatic':`Qualify: ${c.qual.map(q=>q.c+' '+q.t+'+').join(' or ')}${c.flags.eliteAuto?' (automatic with SOC 10+)':''}`,disabled:!!why&&!free,why,group:free?'Your academy':c.species?'Species careers':c.core?'Core careers':'Campaign careers'})}
    if(acad){opts.sort((x,y)=>(y.group==='Your academy')-(x.group==='Your academy'));const an=CB_T.academies.find(x=>x.id===acad.career).name;S.banner=`You ${acad.grad?'graduated from':'completed'} the ${an}: you can join the ${CAR[acad.career].name} with no entry roll${acad.grad?', and roll for a commission before your first term'+(acad.hon?' (automatic with honours)':' with DM+2'):''}.`}
    {const f=freshFor(S.termsDone);opts.push({v:'finish',label:S.termsDone?'Finish: stop here and answer the Call':'Answer the Call at 18',desc:`You are ${S.age}.${f?` Fresh Start: +${f.perks} perk points, ${f.chars} characteristic point${f.chars>1?'s':''}, inheritance DM+${f.dm}${S.termsDone?'':', Raw Talent'}.`:''}`,group:'Finish'})}}}
  let path;
  if(forced){path=forced.draft?'draft':'car:'+forced.career;log(S,'This term is decided for you.')}
  /* newer characters (fv 2): staying in a career was already chosen at the end of the last term, so no one-option screen */
  else if(S.fv>=2&&S.cur&&opts.length===1&&opts[0].v==='cont')path='cont';
  else{const banner=!S.cur&&S.banner;S.banner=null;path=yield choice(S.cur?'Next term':'Start a new term',opts,{kind:'path',banner,text:S.cur?'':`Term ${S.term+1}. You are ${S.age}.`})}
  if(path==='finish')break;
  if(path==='cont'&&S.cur&&S.careers[S.cur.career].asg){const c=CAR[S.cur.career];if(c.flags.changeAsg==='same'&&c.assignments.length>1){const v=S.fv>=2?(S.wantAsg||''):yield choice('Change assignment?',[{v:'',label:'Stay in '+c.assignments.find(x=>x.id===S.careers[c.id].asg).name},...c.assignments.filter(x=>x.id!==S.careers[c.id].asg&&(!x.species||x.species.includes(S.species))).map(x=>({v:x.id,label:'Try for '+x.name,desc:'Qualification roll; keep your rank'}))]);
   S.wantAsg=null;if(v){const q=c.qual[0];const rr=yield* roll(S,`Change to ${c.assignments.find(x=>x.id===v).name}`,'2D',{dms:[[q.c,dm(S.chars[q.c])]],target:q.t});if(rr.ok){S.careers[c.id].asg=v;S.cur.asg=v;log(S,'Assignment changed.')}}}}
  S.term++;S.awkPen=false;S.trainPen=false;S.cur&&(S.cur.fresh=false);H(S).title=`Term ${S.term}`;S.eduTriedThisTerm=false;
  // anagathics
  if(S.age>=30&&path!=='car:prisoner'){const v=yield choice('Anagathics this term?',[{v:S.flags.ana?'keep':'no',label:S.flags.ana?'Keep taking them':'No'},S.flags.ana?{v:'stop',label:'Stop taking them',desc:'Immediate ageing roll'}:{v:'start',label:'Try to start (SOC 10+)',desc:'Slows ageing; two survival rolls and 1D \u00d7 Cr200,000 per term'}]);
   if(v==='start'){const rr=yield* roll(S,'Obtain anagathics','2D',{dms:[['SOC',dm(S.chars.SOC)]],target:10});if(rr.raw===2){S.next=null;path='car:prisoner';log(S,'Caught: you go straight to prison.')}else if(rr.ok){S.flags.ana=true;log(S,'You start taking anagathics.')}}
   if(v==='stop'){S.flags.ana=false;yield* ageing(S)}}
  if(S.flags.ana){S.flags.anaTerms++;const c=yield* roll(S,'Anagathics cost (1D \u00d7 Cr200,000)','1D',{rr:0});S.flags.anaCost+=c.total*200000}
  // awakening and training
  if(!S.psi.awake&&!S.psi.never){const inCov=(path==='cont'&&S.cur&&S.cur.career==='covenant_order')||path==='car:covenant_order';
   const o=[{v:'',label:'No awakening attempt'}];if(S.flags.awakeFree)o.push({v:'free',label:'Free sanctioned awakening',desc:'From an earlier event: no roll'});if(inCov&&path==='cont')o.push({v:'covenant',label:'Covenant Order: sanctioned device',desc:'No roll needed'});
   o[0].desc=(S.skipRP||0)<4?`+1 Reroll Point (${S.skipRP||0} of 4 earned)`:'No more Reroll Points for skipping (4 earned)';o.push({v:'natural',label:'Natural awakening',desc:'INT 10+ \u00b7 Undocumented \u00b7 DM+2 to all talent learning \u00b7 DM\u22121 to this term\u2019s survival or graduation'},{v:'sanctioned',label:'Sanctioned device',desc:'SOC 8+ \u00b7 Registered Psion \u00b7 costs Cr0\u201320,000'},{v:'unsanctioned',label:'Unsanctioned device',desc:'SOC 6+ or INT 6+ \u00b7 Undocumented \u00b7 costs Cr25,000\u201360,000 \u00b7 side-effect roll'});
   const v=yield choice('Awakening attempt this term?',o,{text:'One attempt per term, before qualifying. PSI is 2D minus career terms already served, so earlier is better. Not trying earns 1 Reroll Point.'});if(v)yield* awaken(S,v);else if((S.skipRP||0)<4){S.skipRP=(S.skipRP||0)+1;S.rp+=1;log(S,`No awakening attempt this term: +1 Reroll Point (${S.skipRP} of 4).`)}}
  else yield* psiTraining(S);
  // the term itself
  let res=null;
  if(path==='uni'||path.startsWith('acad:')){const ok=path==='uni'?yield* university(S):yield* academy(S,CB_T.academies.find(x=>x.id===path.slice(5)));
   S.eduTriedThisTerm=true;if(path==='uni'&&S.edu.uni)S.edu.uni.done=true;
   if(!ok){log(S,'Entry failed: try a career this term instead.');const o2=CB_CAREERS.filter(c=>!c.flags.noEnter).map(c=>{const why=canEnter(S,c.id,C);return {v:c.id,label:c.name,desc:c.flags.auto?'Automatic':`Qualify: ${c.qual.map(q=>q.c+' '+q.t+'+').join(' or ')}`,disabled:!!why,why}});const cid=yield choice('Choose a career for this term',o2,{kind:'path'});path='car:'+cid}
   else{S.tl=S.tl||[];S.tl.push({n:S.term,label:path==='uni'?'University':CB_T.academies.find(x=>x.id===path.slice(5)).name,grad:path==='uni'?!!(S.edu.uni&&S.edu.uni.grad):!!(S.edu.acad&&S.edu.acad.grad),events:H(S).lines.filter(l=>/^(Event|Life Event):/.test(l.text)).map(l=>l.text)});S.age+=4;if(S.term>=4)yield* ageing(S);S.termsDone++;if(S.next&&S.next.career&&S.next.drafted){}continue}}
  if(path==='draft'){const ok=yield* draft(S);res=yield* careerTerm(S,C)}
  else if(path==='cont'){res=yield* careerTerm(S,C)}
  else if(path.startsWith('car:')){const cid=path.slice(4);let ok=yield* enterCareer(S,cid,{auto:forced&&forced.forced});
   if(!ok){const o3=[];if(!S.flags.draftUsed)o3.push({v:'draft',label:'Submit to the Draft',desc:'Once per lifetime: a random military service'});o3.push({v:'drifter',label:'Become a Drifter',desc:'Always open'});
    const v=yield choice('You did not qualify. Draft or Drifter?',o3);if(v==='draft')ok=yield* draft(S);else ok=yield* enterCareer(S,'drifter',{auto:true})}
   res=yield* careerTerm(S,C)}
  S.age+=4;if(S.term>=4)yield* ageing(S);
  const cid=S.cur.career;S.mustLeave=false;
  if(res.left){if(S.T.mishapLeave)log(S,'The mishap ends this career.');yield* muster(S,cid)}
  else if(res.mustStay){log(S,'You must stay for another term.')}
  else if(S.fv>=2){const c=CAR[cid],an=(c.assignments.find(x=>x.id===S.careers[cid].asg)||{}).name,cr=S.careers[cid];
   const o=[{v:'stay',label:`Stay in the ${c.name}${an?' ('+an+')':''}`,desc:`${cr.terms} term${cr.terms===1?'':'s'} served \u00b7 ${rankTitle(S,cid)}`}];
   if(c.flags.changeAsg==='same'&&c.assignments.length>1)for(const x of c.assignments)if(x.id!==cr.asg&&(!x.species||x.species.includes(S.species)))o.push({v:'asg:'+x.id,label:`Stay, but try for ${x.name}`,desc:`Qualification roll at the start of next term (${c.qual[0].c} ${c.qual[0].t}+); you keep your rank`});
   o.push({v:'leave',label:'Leave and muster out'});
   const v=yield choice('Continue in this career?',o);if(v==='leave')yield* muster(S,cid);else if(v.startsWith('asg:'))S.wantAsg=v.slice(4)}
  else{const v=yield choice('Continue in this career?',[{v:'stay',label:`Stay in the ${CAR[cid].name}`},{v:'leave',label:'Leave and muster out'}]);if(v==='leave')yield* muster(S,cid)}
  S.termsDone++}
 // close out
 S.step='close';H(S);S.term=S.term;S.hist.push({term:'end',title:'Finishing',lines:[]});const T0=S.term;S.term=S.hist.length-1;
 const fr=freshFor(S.termsDone);
 if(fr){S.fresh=fr;log(S,`Fresh Start (${S.termsDone} term${S.termsDone===1?'':'s'}): +${fr.perks} perk points, ${fr.chars} characteristic point${fr.chars>1?'s':''} and an inheritance roll${S.termsDone?'':', plus Raw Talent'}.`);
  const T=CB_T.inheritance;const r=yield* roll(S,'Inheritance','2D',{dms:[['SOC',dm(S.chars.SOC)],['Fresh Start',fr.dm]],rr:2,hint:'Family money, a trust fund or a patron\u2019s gift. '+T.map(x=>`${x.min}+: Cr${x.cr.toLocaleString('en-US')}`).join(' \u00b7 ')});
  let cr=0;for(const x of T)if(r.total>=x.min)cr=x.cr;S.cash+=cr;log(S,cr?`Inheritance: Cr${cr.toLocaleString('en-US')} (does not use a cash roll).`:'Inheritance: nothing.');
  const v=yield formP('fresh',`Fresh Start: share out ${fr.chars} characteristic point${fr.chars>1?'s':''}`,{pts:fr.chars,chars:{...S.chars}});for(const [c,n] of Object.entries(v))if(n>0)setChar(S,c,S.chars[c]+n,'Fresh Start');
  if(!S.termsDone){S.rawTalent=true;addAssoc(S,'Ally',1,'a parent or mentor who worries about you');log(S,'Raw Talent: you may take one level 1 perk without having its skill.')}}
 if(S.psiCost){S.debt+=S.psiCost;log(S,`Awakening device: Cr${S.psiCost.toLocaleString('en-US')} owed.`)}
 if(S.flags.anaCost){S.debt+=S.flags.anaCost;log(S,`Anagathics: Cr${S.flags.anaCost.toLocaleString('en-US')} owed.`)}
 const inj=S.injuries.reduce((a,b)=>a+b.pts,0);
 if(inj){const v=yield choice(`Medical care: restore ${inj} lost characteristic point${inj>1?'s':''}?`,[{v:1,label:'Pay for medical care',desc:`Cr5,000 per point; your careers may pay part of it`},{v:0,label:'Leave the injuries as they are'}]);
  if(v){let owe=0;for(const j of S.injuries){const cost=j.pts*5000;let pct=0;const c=j.career&&CAR[j.career];if(c){const r=yield* roll(S,`${c.name} pays medical bills (2D + rank)`,'2D',{dms:[['rank',j.rank]],rr:2});const row=CB_T.medical[c.medical];pct=r.total>=12?row[2]:r.total>=8?row[1]:r.total>=4?row[0]:0}const pay=Math.round(cost*(100-pct)/100);owe+=pay;log(S,`${j.pts} point${j.pts>1?'s':''}: Cr${cost.toLocaleString('en-US')}, career pays ${pct}%, you pay Cr${pay.toLocaleString('en-US')}.`)}
   const lost={};for(const j of S.injuries)if(j.c)lost[j.c]=(lost[j.c]||0)+j.pts;const v2=yield formP('restore','Restore characteristics',{pts:inj,lost,chars:{...S.chars}});for(const [c,n] of Object.entries(v2))if(n>0)setChar(S,c,S.chars[c]+Math.min(n,lost[c]||0),'medical care');S.debt+=owe}}
 if(S.debt){const pay=Math.min(S.cash,S.debt);S.cash-=pay;S.debt-=pay;log(S,`Paid Cr${pay.toLocaleString('en-US')} of your bills from cash${S.debt?`; Cr${S.debt.toLocaleString('en-US')} remains as debt`:''}.`)}
 S.step='leftover';
 if(S.rp>0){const v=yield formP('leftover','Spend leftover Reroll Points',{rp:S.rp});
  for(const p of v){if(p.t==='skill'){S.rp-=p.cost;yield* gainSkill(S,p.skill,p.to,{cap:3})}else if(p.t==='psi'){S.rp-=2;setChar(S,'PSI',S.psi.psi+1,'Reroll Points');S.psiBought++}else if(p.t==='perk'){S.rp-=2;S.perkBought=(S.perkBought||0)+1;log(S,'+1 perk point.')}else if(p.t==='one'){S.rp-=1;if(p.pick==='contact')addAssoc(S,'Contact',1,'from a leftover Reroll Point');else{S.cash+=5000;log(S,'Leftover Reroll Point: +Cr5,000.')}}else if(p.t==='ben'){S.rp-=p.row+2;S.leftoverBuy=true;log(S,`Extra ${CAR[p.career].name} benefit (row ${p.row+1}).`);yield* benefit(S,p.career,p.row,CAR[p.career].muster.ben[p.row])}}
  if(S.rp>0)log(S,`${S.rp} Reroll Point${S.rp>1?'s':''} unspent and lost.`);S.rp=0}
 S.step='package';
 while(true){const g=yield {k:'wait',gate:'package',title:'Skill package'};if(g.t==='gate'){S.pkg=g.v;break}}
 if(S.pkg){log(S,`Skill package (${S.pkg.name}).`);for(const s of S.pkg.skills||[])yield* gainSkill(S,s,1);if(S.pkg.points)log(S,`+${S.pkg.points} perk point${S.pkg.points>1?'s':''} from the package.`)}
 S.step='perks';
 S.perkPts=perkPoints(S);const pk=yield formP('perks','Spend perk points',{pts:S.perkPts});S.perks=pk.perks||[];S.perkPts-=pk.spent||0;log(S,`Perks: ${S.perks.length?S.perks.join(', '):'none'}; ${S.perkPts} perk point${S.perkPts===1?'':'s'} kept.`);
 S.step='equip';const eq=yield formP('equip','Starting equipment (up to Cr2,000)',{cash:S.cash});S.equip=eq.items||[];const spent=S.equip.reduce((a,b)=>a+(+b.cost||0),0);S.cash-=spent;log(S,`Equipment bought for Cr${spent.toLocaleString('en-US')}.`);
 S.step='goal';const go=yield formP('goal','Why did you answer the Call?');S.goal=go.goal;S.birth=go.birth;{const o=go.birth?Math.max(-2,Math.min(2,Math.round(+go.birth.off||0))):0;if(o&&S.age+o>=18){S.age+=o;log(S,`Age at the Call: ${S.age} (${o>0?'+':'\u2212'}${Math.abs(o)} for the time between terms).`)}}log(S,'Why I answered the Call: '+S.goal);
 S.step='done';S.done=true;
 while(true)yield {k:'done',title:'Finished'}}
function perkPoints(S){let p=Math.max(3,5+dm(S.chars.INT));p+=S.fresh?S.fresh.perks:0;return p+(S.perkBought||0)+((S.pkg&&S.pkg.points)||0)}

/* floating actions: applied wherever they sit in the list */
function applyFloat(S,a){
 if(a.t==='conn'){const k=a.skill;S.conns.push({with:a.with,skill:k,id:a.id});const base=k.replace(/\s*\(.*$/,''),cur=S.skills[k];const nx=cur===undefined?1:Math.min(3,cur+1);if(cur===undefined||cur<3){S.skills[k]=nx;if(SK[base]&&!has(S,base))S.skills[base]=0}log(S,`Connection with ${a.withName||'another Traveller'}: ${k} ${cur===undefined?'gained at 1':'rises to '+nx}.`);return}
 if(a.t==='unlock'){S.unlock=S.unlock||[];S.unlock.push(a.career);log(S,`The GM unlocked the ${CAR[a.career].name} career for you.`);return}
 if(a.t==='gmnote'){log(S,'GM: '+a.text,{gm:true});return}
 if(a.t==='gmrp'){S.rp+=a.n;log(S,`The GM ${a.n>0?'gave':'took'} ${Math.abs(a.n)} Reroll Point${Math.abs(a.n)>1?'s':''}.`);return}
 if(a.t==='resolve'){const g=S.gmItems.find(x=>x.id===a.id);if(g)g.done=true;return}
 if(a.t==='gmset'){gmSet(S,a);return}
 if(a.t==='release'){S.release=true;log(S,'The GM ends your prison sentence at the end of this term.',{gm:true});return}}
/* Fresh Start: each term short of 5 (education included) gives more */
function freshFor(t){if(t>4)return null;return {perks:2*(5-t),chars:5-t,dm:4-t}}
const FLOAT=new Set(['conn','unlock','gmnote','gmrp','resolve','release','gmset']);
/* the GM's manual corrections */
function gmSet(S,a){const v=a.v,k=a.key;let txt='';
 if(a.what==='char'){if(k==='PSI'){S.psi.psi=+v;if(!S.psi.awake&&+v>0){S.psi.awake=true;S.psi.type=S.psi.type||'registered'}}else S.chars[k]=+v;txt=`${k} set to ${v}`}
 else if(a.what==='skill'){if(v===''||v==null){delete S.skills[k];txt=`${k} removed`}else{S.skills[k]=+v;const b=k.replace(/\s*\(.*$/,'');if(SK[b]&&b!==k&&!has(S,b))S.skills[b]=0;txt=`${k} set to ${v}`}}
 else if(a.what==='talent'){if(v===''||v==null){delete S.talents[k];txt=`${k} removed`}else{S.talents[k]=+v;txt=`${k} set to ${v}`}}
 else if(['rp','cash','chits','debt','age','perkPts','pension'].includes(a.what)){S[a.what]=+v;txt=`${{rp:'Reroll Points',cash:'Cash',chits:'Requisition Chits',debt:'Debt',age:'Age',perkPts:'Perk points',pension:'Pension'}[a.what]} set to ${v}`}
 else if(a.what==='assoc'){S.assoc.push({id:'a'+S.assoc.length,type:k,note:v||'',term:S.term});txt=`added ${k==='Ally'?'an':'a'} ${k}${v?' ('+v+')':''}`}
 else if(a.what==='item'){S.items.push({name:v,note:'Added by the GM'});txt=`added ${v}`}
 else if(a.what==='rank'&&S.cur){const cr=S.careers[S.cur.career];if(cr.officer)cr.oRank=+v;else cr.rank=+v;cr.maxRank=Math.max(cr.maxRank,+v);txt=`rank set to ${v}`}
 log(S,'GM correction: '+txt+'.',{gm:true})}

/* replay the action list; returns the state, the prompt waiting for input and the index it needs */
function replay(actions,ctx={}){const S=fresh();const g=flow(S,ctx);let i=0,res;
 try{res=g.next();
  while(!res.done){const p=res.value;
   while(i<actions.length&&FLOAT.has(actions[i].t)){applyFloat(S,actions[i]);i++}
   if(i>=actions.length)return {S,prompt:p,at:i};
   const a=actions[i];S._ai=i;let v;
   if(p.k==='roll'){if(a.t!=='roll')return {S,prompt:p,at:i,err:`Expected a roll at step ${i+1}`};v=a}
   else if(p.k==='wait'){v=a}
   else if(p.k==='done'){return {S,prompt:p,at:i}}
   else {if(a.t!=='pick'&&a.t!=='form')return {S,prompt:p,at:i,err:`Expected a choice at step ${i+1}`};v=a.v}
   i++;res=g.next(v)}
 }catch(e){return {S,prompt:null,at:i,err:e.message,stack:e.stack}}
 return {S,prompt:null,at:i}}
function diceFor(p){const R=n=>1+Math.floor(Math.random()*n);
 if(p.dice==='chars')return [0,1,2,3,4,5].map(i=>i<2?[R(6),R(6),R(6)]:[R(6),R(6)]);const [n,s]=DICE[p.dice]||[2,6];return Array.from({length:n},()=>R(s))}
return {SKCHAR,BADLUCK,replay,diceFor,CAR,dm,sgn,CHS,PHYS,MENT,TALENTS,benRolls,rankTitle,rankOf,lvl,describe,perkPoints,totalSkill,skillCap,CALL,FLOAT,topSplit}})();
