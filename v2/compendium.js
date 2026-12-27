/* Compendium: items with their stats (from the Core Rulebook tables, described in our own words), core rules
   chapters, and the campaign's homebrew (perks, talents and powers, conditions, plus anything the GM adds).
   Core entries link to Jon's Roll20 compendium; Send to Roll20 posts the stats and that link in chat.
   GM changes live in DB.cpx: {ed:{id:changes}, add:[entries], hide:[ids]}. */
const CPV={q:'',cat:'all',open:null};
const CP_CATS=[['all','Everything'],['weapon','Weapons'],['armour','Armour'],['equipment','Equipment'],['vehicle','Vehicles'],['perk','Perks'],['psionics','Psionics'],['homebrew','Homebrew'],['rule','Core rules']];
const CP_R20='https://app.roll20.net/compendium/traveller/';
const cpX=()=>{const x=DB.cpx&&typeof DB.cpx==='object'?DB.cpx:(DB.cpx={});x.ed=x.ed||{};x.add=Array.isArray(x.add)?x.add:[];x.hide=Array.isArray(x.hide)?x.hide:[];return x};
const cpLink=r=>r&&r[0]&&r[1]?CP_R20+encodeURIComponent(r[0])+':'+encodeURIComponent(r[1]):'';
/* a pasted Roll20 compendium link back into [category, name] */
function cpParse(u){const m=/compendium\/traveller\/([^:\/?#]+):([^?#]+)/.exec(String(u||''));if(!m)return null;try{return [decodeURIComponent(m[1]),decodeURIComponent(m[2])]}catch(e){return null}}
/* homebrew entries built from the campaign data the builder and sheets already use */
function cpHomebrew(){const out=[];
 for(const p of (typeof CB_T!=='undefined'&&CB_T.perks)||[])out.push({id:'pk-'+p.name,cat:'perk',group:'Perks: '+p.skill,name:p.name,desc:p.text,tags:[p.skill,'level '+p.lvl,'perk'],perk:{skill:p.skill,lvl:p.lvl,cost:p.cost},hb:true});
 if(typeof SH_POWERS!=='undefined')for(const [t,L] of Object.entries(SH_POWERS))for(const w of L)out.push({id:'pw-'+t+'-'+w[0],cat:'psionics',group:'Psionics: '+t,name:w[0],desc:w[4],tags:[t,'psionic','power','psi'],power:{talent:t,cost:w[1],diff:w[2],reach:w[3]},hb:true});
 if(typeof CB_T!=='undefined')for(const [t,dm] of CB_T.talents||[])out.push({id:'tl-'+t,cat:'psionics',group:'Psionic talents',name:t,desc:`Psionic talent. Learning DM ${dm>=0?'+':'\u2212'}${Math.abs(dm)}. Powers: ${((typeof SH_POWERS!=='undefined'&&SH_POWERS[t])||[]).map(w=>w[0]).join(', ')||'see the rules'}.`,tags:['talent','psionic'],hb:true});
 for(const c of (typeof CB_T!=='undefined'&&CB_T.conditions)||[]){const n=c.name||c[0],d=c.text||c.effect||c[1];if(n)out.push({id:'cd-'+n,cat:'homebrew',group:'Conditions',name:n,desc:d||'',tags:['condition','status'],hb:true})}
 return out}
/* every entry, with GM changes applied */
function cpAll(){const x=cpX();return [...CP_ITEMS,...(typeof HB_ITEMS!=='undefined'?HB_ITEMS:[]),...cpHomebrew(),...x.add].map(e=>x.ed[e.id]?{...e,...x.ed[e.id],id:e.id}:e).map(e=>({...e,hidden:x.hide.includes(e.id)}))}
const cpCatOf=e=>e.cat==='perk'?'perk':e.cat==='psionics'?'psionics':e.cat;
function cpMatch(e,q){if(!q)return true;const hay=[e.name,e.group,e.desc,e.traits,e.skill,(e.tags||[]).join(' '),e.r20&&e.r20[1]].join(' ').toLowerCase();return q.toLowerCase().split(/\s+/).filter(Boolean).every(w=>hay.includes(w))}
const cpCr=n=>n==null||n===''?'':+n?(+n>=1000000?'MCr'+(+n/1000000).toLocaleString('en-US'):'Cr'+(+n).toLocaleString('en-US')):'\u2014';
/* the stat line for an entry */
function cpStats(e){const s=[];
 if(e.tl!=null)s.push('TL'+e.tl);
 if(e.cat==='weapon'){s.push(e.range,e.dmg&&'Damage '+e.dmg);if(e.mag)s.push('Magazine '+e.mag+(e.magCost?' ('+e.magCost+')':''));if(e.traits)s.push(e.traits);if(e.skill)s.push(e.skill)}
 if(e.cat==='armour'){s.push('Protection '+e.prot);if(e.rad)s.push('Rad '+e.rad);if(e.skill)s.push('Needs '+e.skill)}
 if(e.cat==='vehicle'){s.push(e.skill,'Agility '+e.agility,'Speed '+e.speed,'Range '+e.vrange,`Crew ${e.crew}, passengers ${e.passengers}`,'Cargo '+e.cargo+' t','Hull '+e.hull,'Armour '+e.armour,e.shipping)}
 if(e.perk)s.push(`${e.perk.skill} ${e.perk.lvl}`,`${e.perk.cost} perk point${e.perk.cost===1?'':'s'}`);
 if(e.power)s.push(e.power.diff?`${(SH_DIFF.find(x=>x[1]===e.power.diff)||[''])[0]} ${e.power.diff}+`:'no check',e.power.cost==null?'PSI varies':e.power.cost+' PSI',e.power.reach);
 if(e.kg)s.push(e.kg+' kg');if(e.cost!=null&&e.cat!=='rule'&&!e.perk&&!e.power)s.push(cpCr(e.cost));
 return s.filter(Boolean)}
const cpCanAdd=e=>['weapon','armour','equipment'].includes(e.cat)||(e.cat==='homebrew'&&e.item);
function cpCard(e){const L=cpLink(e.r20),o=CPV.open===e.id;
 return `<article class="cpcard ${e.hidden?'cphid':''}" data-id="${esc(e.id)}"><button class="cphead" data-act="cpOpen" data-id="${esc(e.id)}" aria-expanded="${o}"><b>${esc(e.name)}</b><span class="muted small">${esc(e.group||'')}${e.hidden?' \u00b7 hidden from players':''}${e.hb?' \u00b7 homebrew':''}</span></button>
  <p class="small cpstat">${cpStats(e).map(esc).join(' \u00b7 ')}</p>
  ${o?`<div class="cpbody">${e.img&&okPic(e.img)?`<img class="cpimg" src="${esc(e.img)}" alt="">`:''}<p>${esc(e.desc||'')}</p>${e.cat==='vehicle'&&e.equip?`<p class="small">${esc(e.equip)}</p>`:''}
   <div class="acts">${L?`<a class="btn small alt" href="${esc(L)}" target="_blank" rel="noopener">Open in Roll20</a>`:''}<button class="btn small alt" data-act="cpSend" data-id="${esc(e.id)}">Send to Roll20</button>${cpCanAdd(e)?`<button class="btn small" data-act="cpAdd" data-id="${esc(e.id)}">Add to a sheet</button>`:''}
   ${gm()?`<button class="btn small alt" data-act="cpEdit" data-id="${esc(e.id)}">Edit</button><button class="btn small alt" data-act="cpHide" data-id="${esc(e.id)}">${e.hidden?'Show to players':'Hide from players'}</button>${e.custom?`<button class="btn small danger" data-act="cpDel" data-id="${esc(e.id)}">Delete</button>`:''}`:''}</div></div>`:''}</article>`}
page('compendium','Compendium',()=>{const all=cpAll().filter(e=>gm()||!e.hidden),q=CPV.q.trim();
 const list=all.filter(e=>CPV.cat==='all'||cpCatOf(e)===CPV.cat||(CPV.cat==='homebrew'&&e.hb&&e.cat==='homebrew')).filter(e=>cpMatch(e,q));
 const shown=list.slice(0,150),byG=new Map();for(const e of shown){const g=e.group||'Other';(byG.get(g)||byG.set(g,[]).get(g)).push(e)}
 view('compendium',head('Compendium','Weapons, armour, equipment and vehicles with their stats, the core rules chapters, and the campaign\u2019s homebrew. Search finds related words too. Open in Roll20 shows the full entry in the compendium; Send to Roll20 posts the stats and link in chat.',gm()?`<button class="btn" data-act="cpNew">Add an entry</button>`:'')+`
 ${typeof ioHTML==='function'?ioHTML():''}
 <div class="row cpbar"><label class="f grow">Search<input id="cpQ" value="${esc(CPV.q)}" data-live="cpQ" placeholder="e.g. laser, grapple, vacuum, medic"></label></div>
 <div class="cbtabs">${CP_CATS.map(([k,l])=>`<button class="chip" aria-pressed="${CPV.cat===k}" data-act="cpCat" data-v="${k}">${l}</button>`).join('')}</div>
 <p class="muted small">${list.length} entr${list.length===1?'y':'ies'}${list.length>shown.length?`, showing the first ${shown.length}: search to narrow it down`:''}.</p>
 ${[...byG].map(([g,L])=>`<h3 class="cpgroup">${esc(g)}</h3><div class="cpgrid">${L.map(cpCard).join('')}</div>`).join('')||'<p class="empty">Nothing matches.</p>'}`)},{acts:{
 cpQ(el){CPV.q=el.value;const pos=el.selectionStart;render();const n=$('cpQ');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}},
 cpCat(b){CPV.cat=b.dataset.v;render()},
 cpOpen(b){CPV.open=CPV.open===b.dataset.id?null:b.dataset.id;render()},
 cpSend(b){const e=cpAll().find(x=>x.id===b.dataset.id);if(!e)return;if(typeof r20Say!=='function'||!r20On())return toast('Turn on the Roll20 link in GM Settings first.');
  const L=cpLink(e.r20);r20Say('lore',e.name,`${cpStats(e).join(' \u00b7 ')}${e.desc?'\n'+e.desc:''}${L?`\n[Full entry in the compendium](${L})`:''}`,{force:true,pub:true});toast('Sent to Roll20 chat.')},
 cpAdd(b){const e=cpAll().find(x=>x.id===b.dataset.id);if(e)cpAddToSheet(e)},
 cpHide(b){if(!gm())return;const x=cpX(),id=b.dataset.id;x.hide=x.hide.includes(id)?x.hide.filter(y=>y!==id):[...x.hide,id];persist();render()},
 async cpDel(b){if(!gm())return;const x=cpX(),e=x.add.find(y=>y.id===b.dataset.id);if(!e||!await confirmDlg('Delete entry',`Delete ${e.name}?`,'Delete',true))return;x.add=x.add.filter(y=>y!==e);delete x.ed[e.id];persist();render()},
 cpEdit(b){cpEditDlg(b.dataset.id)},cpNew(){cpEditDlg(null)}}});

/* add a compendium item to a character sheet as gear with its stats */
async function cpAddToSheet(e){const mine=cbList().filter(c=>c.sh&&cbCan(c)&&(!c.test||gm()));if(!mine.length)return toast('No character sheet you can edit yet.');
 let c=mine[0];if(mine.length>1){const v=await dialog('Add '+e.name,`<label class="f">To whose sheet?<select id="cpTo">${mine.map(x=>`<option value="${esc(x.id)}" ${x.id===(typeof SHV!=='undefined'&&SHV.tab)?'selected':''}>${esc(x.sh.name)}</option>`).join('')}</select></label><label class="f">Quantity<input id="cpQn" type="number" min="1" step="1" value="1"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Add',value:()=>({id:$('cpTo').value,q:Math.max(1,Math.round(+$('cpQn').value||1))})}]);if(!v)return;c=cbGet(v.id);e={...e,qty:v.q}}
 const g=cpGearAdd(c,e,e.qty||1);toast(`${g.name} added to ${c.sh.name}'s sheet.`)}
/* a compendium item as gear on a sheet, with its stats */
function cpGearAdd(c,e,qty,why){ const g=shG({name:e.name,qty:qty||1,kg:+e.kg||0,cost:+e.cost||0,type:e.cat==='weapon'?'weapon':e.cat==='armour'?'armour':'item',note:e.cat==='equipment'?e.desc:e.cat==='armour'?[e.rad&&'Rad '+e.rad,e.skill&&'Needs '+e.skill].filter(Boolean).join(', '):'',
  dmg:e.dmg&&/^\d+D/.test(e.dmg)?e.dmg.replace(/\s/g,''):(e.dmg||''),skill:e.cat==='weapon'?e.skill:'',range:e.range||'',mag:e.mag||'',prot:parseInt(String(e.prot||'').replace('+',''))||0,traits:e.cat==='weapon'?e.traits||'':e.cat==='armour'&&/laser/i.test(e.prot||'')?e.prot:''});
 g.cp=e.id;shSet(c,['gear'],[...(c.sh.gear||[]),g],why||`Added ${g.qty>1?g.qty+' \u00d7 ':''}${g.name} from the compendium`);return g}

/* GM: edit any entry (changes stored apart from the built-in data) or add a homebrew one */
async function cpEditDlg(id){if(!gm())return;const x=cpX(),base=id?cpAll().find(e=>e.id===id):{cat:'homebrew',group:'Homebrew',name:'',desc:'',tags:[],custom:true};if(!base)return;
 const cats=[['weapon','Weapon'],['armour','Armour'],['equipment','Equipment'],['vehicle','Vehicle'],['homebrew','Homebrew (other)'],['rule','Rule']];
 const v=await dialog(id?'Edit '+base.name:'Add an entry',`<div class="row"><label class="f grow">Name<input id="ceN" maxlength="100" value="${esc(base.name)}"></label>${id?'':`<label class="f">Kind<select id="ceC">${cats.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label>`}</div>
  <label class="f">Group<input id="ceG" maxlength="60" value="${esc(base.group||'')}"></label>
  <label class="f">Description<textarea id="ceD" rows="4" maxlength="4000">${esc(base.desc||'')}</textarea></label>
  <div class="row"><label class="f">TL<input id="ceT" type="number" min="0" max="25" step="1" value="${base.tl??''}"></label><label class="f">kg<input id="ceK" type="number" min="0" step="0.1" value="${base.kg??''}"></label><label class="f">Cost Cr<input id="ceCo" type="number" min="0" step="1" value="${base.cost??''}"></label></div>
  <div class="row"><label class="f">Damage<input id="ceDm" maxlength="12" value="${esc(base.dmg||'')}"></label><label class="f">Range<input id="ceR" maxlength="20" value="${esc(base.range||'')}"></label><label class="f">Magazine<input id="ceM" maxlength="12" value="${esc(base.mag||'')}"></label><label class="f">Protection<input id="ceP" maxlength="30" value="${esc(base.prot||'')}"></label></div>
  <div class="row"><label class="f grow">Traits<input id="ceTr" maxlength="80" value="${esc(base.traits||'')}"></label><label class="f grow">Skill<input id="ceS" maxlength="40" value="${esc(base.skill||'')}"></label></div>
  <label class="f">Hidden search words <span class="muted small">(found by search, never shown)</span><input id="ceTg" maxlength="300" value="${esc((base.tags||[]).join(' '))}"></label>
  <label class="f">Roll20 compendium link <span class="muted small">(paste the address of the Roll20 page)</span><input id="ceL" maxlength="400" value="${esc(cpLink(base.r20))}"></label>
  <label class="f">Picture link <span class="muted small">(optional)</span><input id="ceI" maxlength="400" value="${esc(base.img||'')}"></label>${id&&!base.custom?'<p class="muted small">Your changes are kept separately; built-in stats stay underneath.</p>':''}`,
  [{label:'Cancel',cls:'alt',value:null},...(id&&!base.custom&&x.ed[id]?[{label:'Undo my changes',cls:'alt',value:'reset'}]:[]),{label:'Save',value:()=>{const n=$('ceN').value.trim();if(!n){toast('Give it a name.');return KEEP}const num=(i,f)=>{const s=$(i).value;return s===''?undefined:f?+s:Math.round(+s)};
   const L=$('ceL').value.trim(),r20=L?cpParse(L):null;if(L&&!r20){toast('That does not look like a Roll20 compendium link.');return KEEP}
   return {name:n,group:$('ceG').value.trim(),desc:$('ceD').value.trim(),tl:num('ceT'),kg:num('ceK',1),cost:num('ceCo'),dmg:$('ceDm').value.trim(),range:$('ceR').value.trim(),mag:$('ceM').value.trim(),prot:$('ceP').value.trim(),traits:$('ceTr').value.trim(),skill:$('ceS').value.trim(),tags:$('ceTg').value.split(/[\s,]+/).filter(Boolean),r20:r20||null,img:$('ceI').value.trim(),cat:id?base.cat:$('ceC').value}}}]);
 if(!v)return;if(v==='reset'){delete x.ed[id];persist();render();return}
 for(const k of Object.keys(v))if(v[k]===undefined)delete v[k];
 if(!id){const e={...v,id:'cx'+uid(),custom:true,hb:true};x.add.push(e);CPV.open=e.id;CPV.cat='all'}
 else if(base.custom){const i=x.add.findIndex(e=>e.id===id);x.add[i]={...x.add[i],...v}}
 else x.ed[id]={...v};
 persist();render()}
