/* Intel and handouts, contacts and factions, the travel log, encounters on arrival,
   and what those add to the star chart. */

/* pictures are shrunk in the browser before they are stored, so a phone photo stays small */
function pickImage(){return new Promise(res=>{const f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=()=>{const file=f.files&&f.files[0];if(!file)return res(null);
 const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const m=1400,k=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
  let q=.85,d=c.toDataURL('image/jpeg',q);while(d.length>420000&&q>.4){q-=.12;d=c.toDataURL('image/jpeg',q)}res(d)};img.onerror=()=>{URL.revokeObjectURL(url);toast('That file could not be read as a picture.');res(null)};img.src=url};f.click()})}
const safeImg=s=>/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s||'')||/^https:\/\/[^\s"'<>]+$/.test(s||'')?s:'';
const worldOptions=(sel,none='Not linked to a world')=>`<option value="">${none}</option>`+visSystems().slice().sort((a,b)=>a.name.localeCompare(b.name)).map(y=>`<option value="${y.i}" ${+sel===y.i&&sel!==''&&sel!=null?'selected':''}>${esc(y.name)}</option>`).join('');
const missionOptions=sel=>'<option value="">Not linked to a mission</option>'+DB.missions.filter(m=>gm()||m.status!=='hidden').map(m=>`<option value="${esc(m.id)}" ${sel===m.id?'selected':''}>${esc(m.title)}</option>`).join('');

/* ---------- intel ---------- */
const SEEN_KEY='traveller-hub-v2-seen';
let seen=(()=>{try{return new Set(JSON.parse(localStorage.getItem(SEEN_KEY))||[])}catch(e){return new Set()}})();
const unseenIntel=()=>(DB.intel||[]).filter(x=>!x.hidden&&!seen.has(x.id));
function markSeen(ids){let ch=false;for(const id of ids)if(!seen.has(id)){seen.add(id);ch=true}if(ch){try{localStorage.setItem(SEEN_KEY,JSON.stringify([...seen].slice(-2000)))}catch(e){}renderNav()}}
let intelOpen=null,intelQ='';
page('intel','Intel',()=>{const list=(DB.intel||[]).filter(x=>gm()||!x.hidden).filter(x=>!intelQ||(x.title+' '+x.body).toLowerCase().includes(intelQ.toLowerCase())).slice().sort((a,b)=>b.day-a.day||String(b.created).localeCompare(String(a.created))),fresh=new Set(unseenIntel().map(x=>x.id));
 view('intel',head('Intel and Handouts','Briefings, intercepted transmissions, scans and pictures from the GM. New items are marked until you have seen them on this device.',`<button class="btn${gmc('intelEdit')}" data-act="add">${icon('intel')} Post intel</button>`)+`
 <div class="row" style="margin-bottom:14px"><label class="f grow">Search<input id="inQ" value="${esc(intelQ)}" data-live="q" placeholder="Search intel"></label></div>
 <div class="intelgrid">${list.map(x=>{const m=x.mission&&DB.missions.find(z=>z.id===x.mission),w=x.hex!==''&&x.hex!=null?SBH.get(+x.hex):null,img=safeImg(x.image);
  return `<article class="frame intel${x.hidden?' draft':''}"><div class="ihead">${fresh.has(x.id)?'<span class="newtag">New</span>':''}${x.hidden?'<span class="pill">Draft · GM only</span>':''}<small>${esc(longDate(x.day))}${x.from?' · '+esc(x.from):''}</small></div><h3>${esc(x.title)}</h3>
  ${img?`<button class="iimg" data-act="zoomImg" data-id="${esc(x.id)}"><img src="${esc(img)}" alt="${esc(x.title)}" loading="lazy"></button>`:''}${x.body?`<p class="ibody">${esc(x.body).replace(/\n/g,'<br>')}</p>`:''}
  ${m||w?`<p class="ilinks">${m?`<span class="pill">${icon('missions')} ${esc(m.title)}</span>`:''}${w?`<button class="pill linkpill" data-act="world" data-i="${w.i}">${icon('chart')} ${esc(w.name)}</button>`:''}</p>`:''}
  <div class="acts${gmc('intelEdit')}"><button class="alt" data-act="edit" data-id="${esc(x.id)}">${icon('edit')} Edit</button>${x.hidden?`<button data-act="publish" data-id="${esc(x.id)}">Show to players</button>`:''}<button class="danger" data-act="del" data-id="${esc(x.id)}">${icon('trash')} Delete</button></div></article>`}).join('')||'<p class="empty">No intel yet.</p>'}</div>`);
 setTimeout(()=>{if(current==='intel'||(current==='intelligence'&&COMBO_OPEN['intelligence:intel']!==false))markSeen(list.filter(x=>!x.hidden).map(x=>x.id))},1500)},
 {acts:{q(el){intelQ=el.value;const pos=el.selectionStart;render();const n=$('inQ');n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}},
  add(){intelDlg(null)},edit(b){intelDlg(b.dataset.id)},
  publish(b){const x=DB.intel.find(z=>z.id===b.dataset.id);if(!x||!gmOK())return;x.hidden=false;commit('Shared intel with the players: '+x.title)},
  async del(b){const x=DB.intel.find(z=>z.id===b.dataset.id);if(!x||!can('intelEdit')||!await confirmDlg('Delete intel',`Delete “${x.title}”?`,'Delete',true))return;DB.intel=DB.intel.filter(z=>z!==x);commit('Deleted intel '+x.title)},
  world(b){chartFocus(+b.dataset.i)},
  zoomImg(b){const x=DB.intel.find(z=>z.id===b.dataset.id);if(x)dialog(x.title,`<img class="bigimg" src="${esc(safeImg(x.image))}" alt="${esc(x.title)}">`,[{label:'Close',value:null}])}}});
async function intelDlg(id){if(!can('intelEdit'))return;const x=id?DB.intel.find(z=>z.id===id):{title:'',body:'',from:'',image:'',mission:'',hex:'',day:DB.calendar.day,hidden:false};if(!x)return;let img=x.image||'';
 const upd=()=>{$('inPrev').innerHTML=safeImg(img)?`<img src="${esc(img)}" alt="">`:'<span class="muted small">No picture</span>'};
 const pr=dialog(id?'Edit intel':'Post intel',`<label class="f">Title<input id="iT" maxlength="100" value="${esc(x.title)}"></label><div class="row"><label class="f">Date<input id="iD" type="date" value="${dateOf(x.day)}"></label><label class="f grow">From (optional)<input id="iF" maxlength="80" value="${esc(x.from||'')}" placeholder="e.g. Avari Fleet Command"></label></div>
  <label class="f">Text<textarea id="iB" maxlength="8000">${esc(x.body||'')}</textarea></label>
  <div class="f">Picture<div class="row"><div class="inprev" id="inPrev"></div><button type="button" class="btn small alt" id="iPick">Choose a picture</button><button type="button" class="btn small alt" id="iNone">Remove</button></div><input id="iU" placeholder="…or paste an https:// picture link" value="${esc(/^https:/.test(img)?img:'')}"></div>
  <div class="row"><label class="f grow">Mission<select id="iM">${missionOptions(x.mission)}</select></label><label class="f grow">World<select id="iW">${worldOptions(x.hex)}</select></label></div>
  <label class="check" ${gm()?'':'hidden'}><input type="checkbox" id="iH" ${x.hidden?'checked':''}> Draft: GM only until you show it to players</label><p class="bad small" id="iE"></p>`,
  [{label:'Cancel',cls:'alt',value:null},{label:id?'Save':'Post',value:()=>{const t=$('iT').value.trim(),u=$('iU').value.trim();if(u)img=u;if(!t){$('iE').textContent='Give it a title.';return KEEP}if(img&&!safeImg(img)){$('iE').textContent='That picture link must start with https://';return KEEP}
   return {title:t,body:$('iB').value.trim(),from:$('iF').value.trim(),day:dayOfDate($('iD').value)??DB.calendar.day,image:img,mission:$('iM').value,hex:$('iW').value===''?'':+$('iW').value,hidden:$('iH').checked}}}]);
 setTimeout(()=>{upd();$('iPick').onclick=async()=>{const d=await pickImage();if(d){img=d;$('iU').value='';upd()}};$('iNone').onclick=()=>{img='';$('iU').value='';upd()};$('iU').oninput=()=>{img=$('iU').value.trim();upd()}},0);
 const v=await pr;if(!v)return;const rec={...x,...v,id:x.id||'in'+uid(),created:x.created||new Date().toISOString()};DB.intel=(DB.intel||[]).filter(z=>z.id!==rec.id).concat([rec]);
 commit(v.hidden?'Saved an intel draft':(id?'Updated intel: ':'Posted intel: ')+v.title);if(!v.hidden)markSeen([rec.id])}

/* ---------- contacts and factions ---------- */
const ATT=[['-2','Hostile','#ff5a64'],['-1','Unfriendly','#f08a4a'],['0','Neutral','#9fb6c6'],['1','Friendly','#6fd0a0'],['2','Ally','#35d6ec']];
const attOf=v=>ATT.find(a=>+a[0]===+v)||ATT[2];
let contactQ='',contactKind='all';
page('contacts','Contacts',()=>{const list=(DB.contacts||[]).filter(c=>gm()||!c.hidden).filter(c=>contactKind==='all'||c.kind===contactKind).filter(c=>!contactQ||[c.name,c.affil,c.role,c.notes].join(' ').toLowerCase().includes(contactQ.toLowerCase())).slice().sort((a,b)=>a.name.localeCompare(b.name));
 view('contacts',head('Contacts and Factions','People, factions and ships the crew has dealt with, how they feel about the crew, and where to find them. Those with a location show on the Star Chart.',`<button class="btn${gmc('intelEdit')}" data-act="add">${icon('contact')} Add contact</button>`)+`
 <div class="row" style="margin-bottom:14px"><label class="f grow">Search<input id="coQ" value="${esc(contactQ)}" data-live="q"></label><label class="f">Show<select data-on="kind">${[['all','Everyone'],['person','People'],['faction','Factions'],['ship','Ships']].map(([v,l])=>`<option value="${v}" ${contactKind===v?'selected':''}>${l}</option>`).join('')}</select></label></div>
 <div class="contactgrid">${list.map(c=>{const a=attOf(c.att),w=c.hex!==''&&c.hex!=null?SBH.get(+c.hex):null,img=safeImg(c.image),ms=(c.missions||[]).map(id=>DB.missions.find(m=>m.id===id)).filter(m=>m&&(gm()||m.status!=='hidden'));
  return `<article class="frame contact" style="--ac:${a[2]}"><div class="chead">${img?`<img src="${esc(img)}" alt="">`:`<span class="cic">${icon(c.kind==='faction'?'crew':c.kind==='ship'?'ship':'contact')}</span>`}<div><h3>${esc(c.name)}</h3><small>${esc([c.role,c.affil].filter(Boolean).join(' · ')||({person:'Person',faction:'Faction',ship:'Ship'}[c.kind]||''))}</small></div><span class="att">${a[1]}</span></div>
  ${c.notes?`<p>${esc(c.notes).replace(/\n/g,'<br>')}</p>`:''}${gm()&&c.gm?`<p class="warn small">GM notes: ${esc(c.gm).replace(/\n/g,'<br>')}</p>`:''}
  <p class="ilinks">${w?`<button class="pill linkpill" data-act="world" data-i="${w.i}">${icon('chart')} ${esc(w.name)}</button>`:''}${ms.map(m=>`<span class="pill">${icon('missions')} ${esc(m.title)}</span>`).join('')}${c.hidden?'<span class="pill">GM only</span>':''}</p>
  <div class="acts${gmc('intelEdit')}"><button class="alt" data-act="edit" data-id="${esc(c.id)}">${icon('edit')} Edit</button><button class="danger" data-act="del" data-id="${esc(c.id)}">${icon('trash')} Delete</button></div></article>`}).join('')||'<p class="empty">No contacts yet.</p>'}</div>`)},
 {acts:{q(el){contactQ=el.value;const pos=el.selectionStart;render();const n=$('coQ');n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}},kind(el){contactKind=el.value;render()},
  add(){contactDlg(null)},edit(b){contactDlg(b.dataset.id)},world(b){chartFocus(+b.dataset.i)},
  async del(b){const c=DB.contacts.find(z=>z.id===b.dataset.id);if(!c||!can('intelEdit')||!await confirmDlg('Delete contact',`Delete ${c.name}?`,'Delete',true))return;DB.contacts=DB.contacts.filter(z=>z!==c);commit('Deleted contact '+c.name)}}});
async function contactDlg(id,hex){if(!can('intelEdit'))return;const c=id?DB.contacts.find(z=>z.id===id):{name:'',kind:'person',role:'',affil:'',att:0,hex:hex??'',notes:'',gm:'',image:'',missions:[],hidden:false};if(!c)return;let img=c.image||'';
 const upd=()=>{$('coPrev').innerHTML=safeImg(img)?`<img src="${esc(img)}" alt="">`:'<span class="muted small">No picture</span>'};
 const pr=dialog(id?'Edit contact':'Add contact',`<div class="row"><label class="f grow">Name<input id="cN" maxlength="80" value="${esc(c.name)}"></label><label class="f">Kind<select id="cK">${[['person','Person'],['faction','Faction'],['ship','Ship']].map(([v,l])=>`<option value="${v}" ${c.kind===v?'selected':''}>${l}</option>`).join('')}</select></label></div>
  <div class="row"><label class="f grow">Role or title<input id="cR" maxlength="80" value="${esc(c.role||'')}" placeholder="e.g. Fleet liaison"></label><label class="f grow">Species or faction<input id="cA" maxlength="80" value="${esc(c.affil||'')}" list="spList"></label><datalist id="spList">${DB.species.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist></div>
  <div class="row"><label class="f">Attitude to the crew<select id="cT">${ATT.map(a=>`<option value="${a[0]}" ${+c.att===+a[0]?'selected':''}>${a[1]}</option>`).join('')}</select></label><label class="f grow">Where to find them<select id="cW">${worldOptions(c.hex,'Unknown or moving')}</select></label></div>
  <label class="f">Notes players can read<textarea id="cX" maxlength="4000">${esc(c.notes||'')}</textarea></label><label class="f" ${gm()?'':'hidden'}>GM notes<textarea id="cG" maxlength="4000">${esc(c.gm||'')}</textarea></label>
  <div class="f">Picture<div class="row"><div class="inprev" id="coPrev"></div><button type="button" class="btn small alt" id="cPick">Choose a picture</button><button type="button" class="btn small alt" id="cNone">Remove</button></div></div>
  <div class="f">Linked missions<div class="mchecks">${DB.missions.filter(m=>gm()||m.status!=='hidden').map(m=>`<label class="check"><input type="checkbox" data-cm="${esc(m.id)}" ${(c.missions||[]).includes(m.id)?'checked':''}> ${esc(m.title)}</label>`).join('')||'<span class="muted small">No missions yet.</span>'}</div></div>
  <label class="check" ${gm()?'':'hidden'}><input type="checkbox" id="cH" ${c.hidden?'checked':''}> GM only (players do not receive this contact)</label><p class="bad small" id="cE"></p>`,
  [{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>{const n=$('cN').value.trim();if(!n){$('cE').textContent='Give the contact a name.';return KEEP}
   return {name:n,kind:$('cK').value,role:$('cR').value.trim(),affil:$('cA').value.trim(),att:+$('cT').value,hex:$('cW').value===''?'':+$('cW').value,notes:$('cX').value.trim(),gm:$('cG').value.trim(),image:img,missions:[...document.querySelectorAll('[data-cm]')].filter(x=>x.checked).map(x=>x.dataset.cm).concat(gm()?[]:(c.missions||[]).filter(id=>{const m=DB.missions.find(y=>y.id===id);return m&&m.status==='hidden'})),hidden:$('cH').checked}}}]);
 setTimeout(()=>{upd();$('cPick').onclick=async()=>{const d=await pickImage();if(d){img=d;upd()}};$('cNone').onclick=()=>{img='';upd()}},0);
 const v=await pr;if(!v)return;const rec={...c,...v,id:c.id||'co'+uid()};DB.contacts=(DB.contacts||[]).filter(z=>z.id!==rec.id).concat([rec]);commit((id?'Updated':'Added')+' contact '+(v.hidden?'(GM only)':v.name));if(current==='chart')showContactsAt(rec.hex)}

/* ---------- on the star chart: the travel log and contact pins ---------- */
const visContacts=()=>(DB.contacts||[]).filter(c=>(gm()||!c.hidden)&&c.hex!==''&&c.hex!=null&&inArea(+c.hex));
function drawExtras(g,P,s,t){
 if(L.trail&&(DB.travelLog||[]).length){const log=DB.travelLog;g.save();g.lineWidth=1.6;g.setLineDash([3,4]);
  log.forEach((j,k)=>{if(j.from==null||j.to==null)return;const [x0,y0]=P(j.from),[x1,y1]=P(j.to),age=(log.length-1-k)/Math.max(1,log.length);g.strokeStyle=`rgba(255,214,140,${.85-age*.55})`;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
   const a=Math.atan2(y1-y0,x1-x0),mx=(x0+x1)/2,my=(y0+y1)/2;g.setLineDash([]);g.fillStyle=g.strokeStyle;g.beginPath();g.moveTo(mx+Math.cos(a)*6,my+Math.sin(a)*6);g.lineTo(mx+Math.cos(a+2.5)*6,my+Math.sin(a+2.5)*6);g.lineTo(mx+Math.cos(a-2.5)*6,my+Math.sin(a-2.5)*6);g.fill();g.setLineDash([3,4]);
   if(s>.9&&k===log.length-1||s>1.8){g.setLineDash([]);g.font='600 11px Rajdhani,Barlow Condensed,sans-serif';g.fillStyle='rgba(255,226,170,.9)';g.fillText(shortDate(j.d1),mx+8,my-6);g.setLineDash([3,4])}});g.restore()}
 if(L.contacts){const by=new Map();for(const c of visContacts()){const k=+c.hex;(by.get(k)||by.set(k,[]).get(k)).push(c)}
  for(const [i,cs] of by){const [x,y]=P(i),px=x+10,py=y-12,a=attOf(Math.max(...cs.map(c=>+c.att||0))===2?2:cs.some(c=>+c.att<0)?Math.min(...cs.map(c=>+c.att)):cs[0].att);
   g.save();g.translate(px,py);g.rotate(Math.PI/4);g.fillStyle='#0a1218';g.strokeStyle=a[2];g.lineWidth=2;g.fillRect(-5,-5,10,10);g.strokeRect(-5,-5,10,10);g.restore();
   if(cs.length>1){g.font='700 10px Rajdhani,sans-serif';g.fillStyle=a[2];g.fillText(String(cs.length),px+7,py+4)}}}}
function contactNear(p){if(!L.contacts)return null;let best=null,bd=144;for(const c of visContacts()){const i=+c.hex,x=CX[i]*V.s+V.tx+10,y=CY[i]*V.s+V.ty-12,d=(x-p.x)**2+(y-p.y)**2;if(d<bd){bd=d;best=i}}return best}
function showContactsAt(i){const cs=visContacts().filter(c=>+c.hex===+i);sel={type:'contacts',i};
 pbody.innerHTML=`<h2>Contacts</h2><p class="sub">${esc(placeName(+i))}</p>${cs.map(c=>{const a=attOf(c.att);return `<div class="item" style="--lc:${a[2]}"><b>${esc(c.name)}</b> <span class="muted small">· ${a[1]}</span>${c.role||c.affil?`<div class="meta">${esc([c.role,c.affil].filter(Boolean).join(' · '))}</div>`:''}${c.notes?`<p class="small" style="margin:6px 0 0">${esc(c.notes.slice(0,300))}</p>`:''}</div>`}).join('')}<div class="acts"><button class="alt" data-go="contacts">All contacts</button></div>`;openPanel()}

/* ---------- journeys: the travel log, and an encounter check on arrival for the GM ---------- */
function logJourney(j){DB.travelLog=(DB.travelLog||[]).concat([{id:uid(),...j}]).slice(-300)}
/* chance of an encounter on arrival: highest in Kharak space and on the front line */
function encChance(i){if(i==null||i<0)return 1/6;const t=T(i);if(t&&t.relation==='hostile')return .5;return fd[i]<=2?1/3:fd[i]<=4?1/4:1/6}
async function arrivalEncounter(dest,day){if(!gm()||dest==null)return;const ch=encChance(dest),hit=Math.random()<ch,area=areaOf(dest);
 if(!hit){toast(`No encounter on arrival at ${placeName(dest)} (${Math.round(ch*100)}% chance).`);return}
 const e=weighted(encPool(area));if(!e)return;rollContact(e,area);
 const v=await dialog('Contact on arrival',`<p class="muted">GM only. ${esc(placeName(dest))}, ${esc(longDate(day))}. Chance here: ${Math.round(ch*100)}%.</p><h3>${esc(e.name)}</h3>${e.description?`<p>${esc(e.description)}</p>`:''}${encDraft.fleet.length?rosterHTML(encDraft.fleet):''}`,[{label:'Later',cls:'alt',value:null},{label:'Run this encounter',value:'run'}]);
 if(v==='run'){encTab='run';go('encounters')}else{logEncounter(encDraft,'Not run yet',encDraft.fleet.map(r=>r.count+' × '+r.name).join(', '));encDraft=null;log('Rolled an arrival encounter (GM only)');persist()}}

/* buttons on the chart */
document.addEventListener('click',e=>{if(e.target.closest('#frontBtn')){if(frontLive)frontExit();else frontReplay()}if(e.target.closest('#tFront'))recordFront();if(e.target.closest('#paintBtn,#editBtn')&&frontLive)frontExit()},true);
const _renderNav=renderNav;
renderNav=function(){_renderNav();const n=unseenIntel().length;const tag=n?`<b class="nbadge">${n}</b>`:'';const gb=document.querySelector('#groups [data-go]:nth-child(3)'),sb=document.querySelector('#subs [data-go="intelligence"]');if(gb&&n&&!gb.querySelector('.nbadge'))gb.insertAdjacentHTML('beforeend',tag);if(sb&&n&&!sb.querySelector('.nbadge'))sb.insertAdjacentHTML('beforeend',tag);
 const fb=$('frontBtn');if(fb)fb.hidden=!(DB.front||[]).length;const tf=$('tFront');if(tf)tf.disabled=!!frontLive};

comboPage('intelligence','Intelligence','Intel reports and the people and groups the crew has met.',[
 {id:'intel',title:'Intel reports',sub:()=>{const l=(DB.intel||[]).filter(x=>gm()||!x.hidden),n=unseenIntel().length;return l.length+' report'+(l.length===1?'':'s')+(n?` · ${n} new`:'')}},
 {id:'contacts',title:'Contacts',sub:()=>{const l=(DB.contacts||[]).filter(c=>gm()||!c.hidden);return l.length+' contact'+(l.length===1?'':'s')}}]);
