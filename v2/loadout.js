/* Ship Systems: a blueprint of the ship with a slot for each system, and the stats that follow from what is fitted.
   Homebrew: every part has a few common fields plus any extra stats the GM wants. */
let loSel=null,loAddType='weapon';
const SYS_TYPES={
 weapon:{label:'Weapon',plural:'Weapons',rating:'Damage',w:120,h:40,pos:[[185,90],[185,330],[345,84],[345,336],[505,80],[505,340],[660,88],[660,332]]},
 mdrive:{label:'Manoeuvre drive',short:'M-drive',plural:'Manoeuvre drives',rating:'Thrust',pos:[[10,170],[10,238]]},
 jdrive:{label:'Jump drive',short:'J-drive',plural:'Jump drives',rating:'Jump',pos:[[145,170],[145,238]]},
 power:{label:'Power plant',plural:'Power plants',rating:'Output',pos:[[280,204],[280,142],[280,266]]},
 armour:{label:'Armour',plural:'Armour',rating:'Armour',pos:[[415,204]]},
 defence:{label:'Defence',plural:'Defences',rating:'Rating',pos:[[415,142],[415,266]]},
 computer:{label:'Computer',plural:'Computers',rating:'Rating',pos:[[550,204]]},
 bridge:{label:'Bridge',plural:'Bridge',rating:'Rating',pos:[[685,204]]},
 sensors:{label:'Sensors',plural:'Sensors',rating:'DM',pos:[[820,204]]},
 utility:{label:'Utility',plural:'Utility',rating:'Rating',pos:[[550,142],[550,266],[685,142],[685,266]]}};
const SYS_ORDER=['weapon','mdrive','jdrive','power','armour','defence','computer','bridge','sensors','utility'];
const SYS_STATUS=[['ok','Working'],['damaged','Damaged'],['offline','Offline'],['destroyed','Destroyed']];
const sysWorks=p=>p&&(p.status||'ok')!=='offline'&&p.status!=='destroyed';
function defaultLoadout(){const P=(name,rating,power,tons,extra={})=>({name,rating,power,tons,tl:12,cost:0,status:'ok',notes:'',stats:[],...extra}),S=(type,part)=>({id:uid(),type,part});
 return {name:'',cls:'',tons:0,tl:12,crew:0,notes:'',slots:[
  S('bridge',P('Bridge','',0,20)),S('computer',P('Computer/10',10,0,0)),S('sensors',P('Military sensors',0,2,2)),
  S('power',P('Fusion plant',120,0,8)),S('mdrive',P('Manoeuvre drive',2,40,8)),S('jdrive',P('Jump drive',4,40,20)),
  S('armour',P('Crystaliron armour',4,0,10)),S('defence',P('Sandcaster turret',0,0,1)),S('defence',null),
  S('weapon',P('Triple turret, beam lasers','1D',4,1,{range:'Medium',stats:[{k:'Turret',v:'Triple'}]})),S('weapon',P('Missile rack','4D',0,1,{range:'Long'})),S('weapon',null),S('weapon',null),
  S('utility',P('Fuel processor','',1,1)),S('utility',null)]}}
const LO=()=>DB.loadout||(DB.loadout=defaultLoadout());
const loEdit=()=>can('systemsEdit');
function slotXY(L){const seen={},extra=[];const out=new Map();
 for(const s of L.slots){const t=SYS_TYPES[s.type]||SYS_TYPES.utility,k=seen[s.type]=(seen[s.type]||0)+1;const p=t.pos[k-1];if(p)out.set(s.id,{x:p[0],y:p[1],w:t.w||125,h:t.h||54});else extra.push(s)}
 extra.forEach((s,i)=>out.set(s.id,{x:10+(i%7)*140,y:420+Math.floor(i/7)*52,w:130,h:44}));return {out,rows:Math.ceil(extra.length/8)}}
const clip=(t,n)=>t.length>n?t.slice(0,n-1)+'…':t;
function blueprintSVG(L){const {out,rows}=slotXY(L),Y0=66,H=(rows?420+rows*52:394)-Y0;
 const slots=L.slots.map(s=>{const r=out.get(s.id),t=SYS_TYPES[s.type]||SYS_TYPES.utility,p=s.part,st=p?(p.status||'ok'):'empty',sel=s.id===loSel;
  return `<g class="bslot ${st}${sel?' sel':''}" data-act="loSel" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="${esc(t.label)}: ${p?esc(p.name):'empty'}"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>
   <text x="${r.x+8}" y="${r.y+(r.h<46?15:19)}" class="bt">${esc((t.short||t.label).toUpperCase())}</text><text x="${r.x+8}" y="${r.y+(r.h<46?33:41)}" class="bn">${p?esc(clip(p.name,Math.floor((r.w-14)/8.4))):'+ empty'}</text>${p&&st!=='ok'?`<circle cx="${r.x+r.w-9}" cy="${r.y+9}" r="4" class="bdot"/>`:''}</g>`}).join('');
 return `<div class="bpscroll"><svg class="blueprint" viewBox="0 ${Y0} 1000 ${H}" role="group" aria-label="Ship blueprint">
 <defs><pattern id="bpgrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(124,240,255,.07)"/></pattern></defs>
 <rect y="${Y0}" width="1000" height="${H}" fill="url(#bpgrid)"/>
 <g class="bhull"><path d="M70 230L125 118L640 98L872 158L962 230L872 302L640 362L125 342Z"/><path class="bin" d="M140 230H900M640 98V362M405 106V354M265 112V348"/>
 <path d="M40 160H100V300H40Z"/><path class="bin" d="M18 175H40M18 285H40"/></g>
 <text x="990" y="${Y0+18}" class="bbow" text-anchor="end">BOW ▸</text><text x="10" y="${Y0+18}" class="bbow">◂ STERN</text>
 ${slots}${rows?`<text x="10" y="410" class="bt">OTHER SYSTEMS</text>`:''}</svg></div>`}
function loStats(L){const work=t=>L.slots.filter(s=>s.type===t&&sysWorks(s.part)).map(s=>s.part),num=v=>Number.isFinite(+v)&&v!==''&&v!=null?+v:0;
 const thrust=work('mdrive').reduce((a,p)=>a+num(p.rating),0),jump=Math.max(0,...work('jdrive').map(p=>num(p.rating))),out=work('power').reduce((a,p)=>a+num(p.rating),0),
  draw=L.slots.filter(s=>s.type!=='power'&&sysWorks(s.part)).reduce((a,s)=>a+num(s.part.power),0),armour=work('armour').reduce((a,p)=>a+num(p.rating),0),
  sens=work('sensors').map(p=>p.rating),comp=work('computer').map(p=>p.name),parts=L.slots.filter(s=>s.part),tons=parts.reduce((a,s)=>a+num(s.part.tons),0),cost=parts.reduce((a,s)=>a+num(s.part.cost),0);
 return {thrust,jump,out,draw,armour,sens,comp,tons,cost}}
function partRow(s){const t=SYS_TYPES[s.type],p=s.part;if(!p)return '';const st=p.status||'ok';
 return `<tr class="${st}"><td><b>${esc(p.name)}</b>${p.notes?`<small>${esc(p.notes)}</small>`:''}</td><td>${p.rating!==''&&p.rating!=null?`${esc(t.rating)} ${esc(String(p.rating))}`:'—'}${p.range?` · ${esc(p.range)}`:''}</td><td class="n">${p.power?fmt(p.power):'—'}</td><td class="n">${p.tons?fmt(p.tons):'—'}</td><td>${(p.stats||[]).map(x=>`${esc(x.k)}: ${esc(x.v)}`).join(' · ')||''}</td><td><span class="pst ${st}">${SYS_STATUS.find(x=>x[0]===st)[1]}</span></td></tr>`}
function partEditor(s){const t=SYS_TYPES[s.type]||SYS_TYPES.utility,p=s.part,E=loEdit(),dis=E?'':'disabled',fld=(f,l,v,ex='')=>`<label class="f">${l}<input value="${esc(v??'')}" data-on="loSet" data-f="${f}" ${dis} ${ex}></label>`;
 if(!p)return `<div class="frame bpdet"><div class="ptitle">${esc(t.label)} slot<i class="chev"></i></div><p class="muted">Nothing fitted.</p>${E?`<div class="row" style="align-items:flex-end"><label class="f grow">Fit a part<input id="loNew" maxlength="80" placeholder="${s.type==='weapon'?'e.g. Pulse laser turret':'Name'}"></label><button class="btn" data-act="loFit">Fit</button></div><div class="acts"><button class="alt danger" data-act="loRmSlot">Remove this slot</button></div>`:''}</div>`;
 return `<div class="frame bpdet"><div class="ptitle">${esc(t.label)}<i class="chev"></i></div>
 <label class="f">Name<input class="pname" value="${esc(p.name)}" data-on="loSet" data-f="name" maxlength="80" ${dis}></label>
 <div class="row">${fld('rating',esc(t.rating),p.rating,'style="width:90px" maxlength="20"')}${s.type==='weapon'?fld('range','Range',p.range,'style="width:110px" maxlength="20"'):''}${fld('power',s.type==='power'?'Power used':'Power',p.power,'type="number" step="1" style="width:80px"')}${fld('tons','Tons',p.tons,'type="number" min="0" step="0.5" style="width:80px"')}${fld('tl','TL',p.tl,'type="number" min="0" max="30" style="width:64px"')}${fld('cost','Cost (MCr)',p.cost,'type="number" min="0" step="0.1" style="width:100px"')}</div>
 <div class="seg pstat" role="group" aria-label="Status">${SYS_STATUS.map(([k,l])=>`<button data-act="loStatus" data-s="${k}" aria-pressed="${(p.status||'ok')===k}" ${dis}>${l}</button>`).join('')}</div>
 <h4>Other stats</h4>${(p.stats||[]).map((x,k)=>`<div class="row kv"><input value="${esc(x.k)}" data-on="loKV" data-k="${k}" data-f="k" maxlength="40" placeholder="Stat" ${dis}><input value="${esc(x.v)}" data-on="loKV" data-k="${k}" data-f="v" maxlength="80" placeholder="Value" ${dis}>${E?`<button class="btn small alt" data-act="loRmKV" data-k="${k}" aria-label="Remove stat">✕</button>`:''}</div>`).join('')||'<p class="empty small">None.</p>'}${E?'<button class="btn small alt" data-act="loAddKV">Add a stat</button>':''}
 <label class="f">Notes<textarea data-on="loSet" data-f="notes" maxlength="1000" ${dis} placeholder="Quirks, history, upgrade ideas…">${esc(p.notes||'')}</textarea></label>
 ${E?`<div class="acts"><button class="alt" data-act="loUnfit">Remove the part</button><button class="alt danger" data-act="loRmSlot">Remove the slot</button></div>`:''}</div>`}
page('loadout','Ship Systems',()=>{const L=LO(),E=loEdit(),st=loStats(L),S=DB.set,sel=L.slots.find(s=>s.id===loSel);
 const powPct=st.out?100*st.draw/st.out:100,inp=(f,l,v,ex='')=>`<label class="f">${l}<input value="${esc(v??'')}" data-on="loHull" data-f="${f}" ${E?'':'disabled'} ${ex}></label>`;
 view('loadout',head('Ship Systems','The ship\'s fitted systems. Select a slot on the blueprint to see the part'+(E?', change it, or fit something new.':'.'))+`
 <div class="bpwrap"><div class="frame bpframe"><div class="ptitle">${esc(L.name||'Your ship')}${L.cls?` · ${esc(L.cls)}`:''}<i class="chev"></i></div>${blueprintSVG(L)}
  <div class="bplegend"><span class="ok">Working</span><span class="damaged">Damaged</span><span class="offline">Offline</span><span class="destroyed">Destroyed</span><span class="empty">Empty slot</span></div>
  ${E?`<div class="row" style="align-items:flex-end"><label class="f">Add a slot<select id="loAddType">${SYS_ORDER.map(k=>`<option value="${k}" ${k===loAddType?'selected':''}>${SYS_TYPES[k].label}</option>`).join('')}</select></label><button class="btn alt" data-act="loAddSlot">Add slot</button></div>`:''}</div>
  ${sel?partEditor(sel):`<div class="frame bpdet"><div class="ptitle">Select a slot<i class="chev"></i></div><p class="muted">Pick any slot on the blueprint to see what is fitted there.</p></div>`}</div>
 <div class="grid lostats">
  <div class="card stat"><small>Thrust</small><strong>${fmt(st.thrust)}G</strong><span>Working manoeuvre drives</span></div>
  <div class="card stat"><small>Jump</small><strong>J-${fmt(st.jump)}</strong><span>${st.jump!==S.jump?`Travel is set to J-${fmt(S.jump)} in GM Settings`:'Matches travel range'}</span></div>
  <div class="card stat"><small>Power</small><strong>${fmt(st.draw)} / ${fmt(st.out)}</strong>${segBar(powPct,st.draw>st.out?'red':'')}<span>${st.draw>st.out?`Short by ${fmt(st.draw-st.out)}`:`${fmt(st.out-st.draw)} spare`}</span></div>
  <div class="card stat"><small>Armour</small><strong>${fmt(st.armour)}</strong><span>Hull ${fmt(DB.hull)} / ${fmt(S.hullMax)}</span></div>
  <div class="card stat"><small>Sensors</small><strong>${st.sens.length?st.sens.map(v=>v===''||v==null?'—':(+v>=0?'DM+':'DM')+v).join(', '):'None'}</strong><span>${st.comp.length?esc(st.comp.join(', ')):'No computer'}</span></div>
  <div class="card stat"><small>Systems</small><strong>${fmt(st.tons)} t</strong><span>${st.cost?`About MCr${fmt(Math.round(st.cost*10)/10)}`:'Cost not set'}</span></div></div>
 <div class="frame"><div class="ptitle">Ship details<i class="chev"></i></div><div class="row">${inp('name','Ship name',L.name,'maxlength="60"')}${inp('cls','Class',L.cls,'maxlength="60"')}${inp('tons','Hull size (t)',L.tons||'','type="number" min="0" style="width:110px"')}${inp('tl','TL',L.tl,'type="number" min="0" max="30" style="width:70px"')}${inp('crew','Crew',L.crew||'','type="number" min="0" style="width:80px"')}</div>
  <p class="small muted">Cargo ${fmt(S.capacity)} t · fuel tanks ${fmt(S.fuelCap)} t (set in GM Settings).</p>
  <label class="f">Notes<textarea data-on="loHull" data-f="notes" maxlength="2000" ${E?'':'disabled'} placeholder="History, quirks, the crew's name for her…">${esc(L.notes||'')}</textarea></label></div>
 ${SYS_ORDER.filter(k=>L.slots.some(s=>s.type===k)).map(k=>{const list=L.slots.filter(s=>s.type===k),fit=list.filter(s=>s.part);return `<div class="frame lolist"><div class="ptitle">${esc(SYS_TYPES[k].plural)} <span class="muted small">${fit.length} of ${list.length} slot${list.length>1?'s':''} fitted</span><i class="chev"></i></div>${fit.length?`<div class="scroll"><table><thead><tr><th>Part</th><th>${esc(SYS_TYPES[k].rating)}</th><th class="n">Power</th><th class="n">Tons</th><th>Other</th><th>Status</th></tr></thead><tbody>${fit.map(partRow).join('')}</tbody></table></div>`:'<p class="empty">Nothing fitted.</p>'}</div>`}).join('')}`)},{acts:{
 loSel(b){loSel=loSel===b.dataset.id?null:b.dataset.id;render()},
 loSet(el){const s=LO().slots.find(x=>x.id===loSel);if(!s||!s.part||!loEdit())return;const f=el.dataset.f,p=s.part;
  if(['power','tons','tl','cost'].includes(f))p[f]=el.value===''?0:Number(el.value)||0;else if(f==='rating'){const v=el.value.trim();p.rating=v!==''&&!isNaN(+v)?+v:v.slice(0,20)}else if(f==='name'){const v=el.value.trim();if(!v)return render();p.name=v.slice(0,80)}else p[f]=el.value.slice(0,f==='notes'?1000:20);
  if(f==='notes')persist();else commit(`Ship systems: updated ${p.name}`)},
 loStatus(b){const s=LO().slots.find(x=>x.id===loSel);if(!s||!s.part||!loEdit())return;s.part.status=b.dataset.s;commit(`Ship systems: ${s.part.name} is ${SYS_STATUS.find(x=>x[0]===b.dataset.s)[1].toLowerCase()}`)},
 loKV(el){const s=LO().slots.find(x=>x.id===loSel),r=s&&s.part&&(s.part.stats||[])[+el.dataset.k];if(!r||!loEdit())return;r[el.dataset.f]=el.value.slice(0,el.dataset.f==='k'?40:80);persist()},
 loAddKV(){const s=LO().slots.find(x=>x.id===loSel);if(!s||!s.part||!loEdit())return;(s.part.stats=s.part.stats||[]).push({k:'',v:''});persist();render()},
 loRmKV(b){const s=LO().slots.find(x=>x.id===loSel);if(!s||!s.part||!loEdit())return;s.part.stats.splice(+b.dataset.k,1);persist();render()},
 loFit(){const s=LO().slots.find(x=>x.id===loSel),n=$('loNew').value.trim();if(!s||!loEdit())return;if(!n)return toast('Name the part.');s.part={name:n.slice(0,80),rating:'',power:0,tons:0,tl:LO().tl||12,cost:0,status:'ok',notes:'',stats:[],...(s.type==='weapon'?{range:''}:{})};commit(`Ship systems: fitted ${n} (${SYS_TYPES[s.type].label.toLowerCase()})`)},
 async loUnfit(){const s=LO().slots.find(x=>x.id===loSel);if(!s||!s.part||!loEdit())return;if(!await confirmDlg('Remove part',`Take out ${s.part.name}? The slot stays, empty.`,'Remove',true))return;const n=s.part.name;s.part=null;commit(`Ship systems: removed ${n}`)},
 async loRmSlot(){const L=LO(),s=L.slots.find(x=>x.id===loSel);if(!s||!loEdit())return;if(!await confirmDlg('Remove slot',`Remove this ${SYS_TYPES[s.type].label.toLowerCase()} slot${s.part?` and ${s.part.name}`:''} from the blueprint?`,'Remove',true))return;L.slots=L.slots.filter(x=>x!==s);loSel=null;commit('Ship systems: removed a '+SYS_TYPES[s.type].label.toLowerCase()+' slot')},
 loAddSlot(){if(!loEdit())return;loAddType=$('loAddType').value;const s={id:uid(),type:loAddType,part:null};LO().slots.push(s);loSel=s.id;commit('Ship systems: added a '+SYS_TYPES[loAddType].label.toLowerCase()+' slot')},
 loHull(el){const L=LO();if(!loEdit())return;const f=el.dataset.f;if(['tons','tl','crew'].includes(f))L[f]=Math.max(0,Number(el.value)||0);else L[f]=el.value.slice(0,f==='notes'?2000:60);if(f==='notes')persist();else commit('Ship systems: updated ship details')}}});
