/* Ship Systems: a blueprint of the ship with a slot for each system, and the stats that follow from what is fitted.
   Homebrew: every part has a few common fields plus any extra stats the GM wants. */
let loSel=null,loAddType='weapon';
/* slot positions are drawn over the frigate's top view (1600 × 435, bow to the left) */
const SYS_TYPES={
 weapon:{label:'Weapon',plural:'Weapons',rating:'Damage',pos:[[405,98],[405,282],[1010,58],[1010,322],[190,146],[190,234]]},
 mdrive:{label:'Manoeuvre drive',short:'M-drive',plural:'Manoeuvre drives',rating:'Thrust',pos:[[1350,58],[1350,322],[1430,190]]},
 jdrive:{label:'Jump drive',short:'J-drive',plural:'Jump drives',rating:'Jump',pos:[[1220,190]]},
 power:{label:'Power plant',short:'Power',plural:'Power plants',rating:'Output',pos:[[1045,190]]},
 armour:{label:'Armour',plural:'Armour',rating:'Armour',pos:[[800,58]]},
 defence:{label:'Defence',plural:'Defences',rating:'Rating',pos:[[800,322],[600,96],[600,284]]},
 computer:{label:'Computer',plural:'Computers',rating:'Rating',pos:[[560,190]]},
 bridge:{label:'Bridge',plural:'Bridge',rating:'Rating',pos:[[855,190]]},
 sensors:{label:'Sensors',plural:'Sensors',rating:'DM',pos:[[36,190]]},
 utility:{label:'Utility',plural:'Utility',rating:'Rating',pos:[[1180,322],[1180,58],[375,190]]}};
const SYS_ORDER=['weapon','mdrive','jdrive','power','armour','defence','computer','bridge','sensors','utility'];
const SYS_STATUS=[['ok','Working'],['damaged','Damaged'],['offline','Offline'],['destroyed','Destroyed']];
const sysWorks=p=>p&&(p.status||'ok')!=='offline'&&p.status!=='destroyed';
function defaultLoadout(){const P=(name,rating,power,tons,extra={})=>({name,rating,power,tons,tl:12,cost:0,status:'ok',notes:'',stats:[],...extra}),S=(type,part)=>({id:uid(),type,part});
 return {name:'',cls:'Frigate',tons:0,tl:12,crew:0,notes:'',slots:[
  S('weapon',P('Port turret','',4,1,{range:'Medium'})),S('weapon',P('Starboard turret','',4,1,{range:'Medium'})),S('weapon',null),S('weapon',null),
  S('mdrive',P('Port M-drive','',20,8)),S('mdrive',P('Starboard M-drive','',20,8)),S('jdrive',P('Jump drive','',40,20)),S('power',P('Power plant','',0,8)),
  S('armour',P('Hull armour','',0,10)),S('defence',null),S('computer',P('Computer','',0,0)),S('bridge',P('Bridge','',0,20)),S('sensors',P('Sensor array','',2,2)),
  S('utility',P('Hangar bay','',2,30,{notes:'Side hangar with one shuttle.'})),S('utility',null)]}}
const LO=()=>DB.loadout||(DB.loadout=defaultLoadout());
const loEdit=()=>can('systemsEdit');
function slotXY(L){const seen={},extra=[];const out=new Map();
 for(const s of L.slots){const t=SYS_TYPES[s.type]||SYS_TYPES.utility,k=seen[s.type]=(seen[s.type]||0)+1;const p=t.pos[k-1],w=+s.w||150,h=+s.h||56;
  if(Number.isFinite(+s.x)&&s.x!==null&&s.x!==''&&Number.isFinite(+s.y)&&s.y!==null&&s.y!=='')out.set(s.id,{x:+s.x,y:+s.y,w,h});else if(p)out.set(s.id,{x:p[0],y:p[1],w,h});else extra.push(s)}
 extra.forEach((s,i)=>out.set(s.id,{x:20+(i%9)*175,y:478+Math.floor(i/9)*66,w:160,h:56}));return {out,rows:Math.ceil(extra.length/8)}}
const clip=(t,n)=>t.length>n?t.slice(0,n-1)+'…':t;
let loPic='blueprint',loArr=false;
function blueprintSVG(L){const {out,rows}=slotXY(L),H=Math.max(435+(rows?rows*66+48:0),...[...out.values()].map(r=>r.y+r.h+12));
 const slots=L.slots.map(s=>{const r=out.get(s.id),t=SYS_TYPES[s.type]||SYS_TYPES.utility,p=s.part,st=p?(p.status||'ok'):'empty',sel=s.id===loSel;
  return `<g class="bslot ${st}${sel?' sel':''}${loArr?' drag':''}" data-act="loSel" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="${esc(t.label)}: ${p?esc(p.name):'empty'}"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>
   <text x="${r.x+10}" y="${r.y+20}" class="bt">${esc((t.short||t.label).toUpperCase())}</text><text x="${r.x+10}" y="${r.y+45}" class="bn">${p?esc(clip(p.name,Math.floor((r.w-16)/11))):'+ empty'}</text>${p&&st!=='ok'?`<circle cx="${r.x+r.w-12}" cy="${r.y+12}" r="6" class="bdot"/>`:''}</g>`}).join('');
 return `<div class="bpscroll"><svg class="blueprint ${loPic}${loArr?' arranging':''}" id="bpSvg" viewBox="0 0 1600 ${H}" role="group" aria-label="Ship blueprint">
 <defs><pattern id="bpgrid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="rgba(124,240,255,.07)"/></pattern></defs>
 <rect width="1600" height="${H}" fill="url(#bpgrid)"/>
 <image href="img/frigate-${loPic==='photo'?'top':'blueprint'}.webp" x="0" y="0" width="1600" height="435"/>
 <text x="14" y="26" class="bbow">◂ BOW</text><text x="1586" y="26" class="bbow" text-anchor="end">STERN ▸</text>
 ${slots}${rows?`<text x="20" y="466" class="bt">OTHER SYSTEMS</text>`:''}</svg></div>`}
function loStats(L){const work=t=>L.slots.filter(s=>s.type===t&&sysWorks(s.part)).map(s=>s.part),num=v=>Number.isFinite(+v)&&v!==''&&v!=null?+v:0;
 const thrust=work('mdrive').reduce((a,p)=>a+num(p.rating),0),jump=Math.max(0,...work('jdrive').map(p=>num(p.rating))),outMax=work('power').reduce((a,p)=>a+num(p.rating),0),out=Math.floor(outMax*powerFactor(L)),
  draw=L.slots.filter(s=>s.type!=='power'&&sysWorks(s.part)).reduce((a,s)=>a+num(s.part.power),0)+(L.pextra||[]).filter(x=>x.status!=='offline').reduce((a,x)=>a+num(x.power),0),armour=work('armour').reduce((a,p)=>a+num(p.rating),0),
  sens=work('sensors').map(p=>p.rating),comp=work('computer').map(p=>p.name),parts=L.slots.filter(s=>s.part),tons=parts.reduce((a,s)=>a+num(s.part.tons),0),cost=parts.reduce((a,s)=>a+num(s.part.cost),0);
 const rated=t=>work(t).some(p=>p.rating!==''&&p.rating!=null);return {thrust,jump,out,outMax,draw,armour,sens,comp,tons,cost,rT:rated('mdrive'),rJ:rated('jdrive'),rP:rated('power'),rA:rated('armour')}}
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
 <div class="frame bpframe"><div class="ptitle">${esc(L.name||'Your ship')}${L.cls?` · ${esc(L.cls)}`:''}<i class="chev"></i></div>
  <div class="seg bpview" role="group" aria-label="View">${[['blueprint','Blueprint'],['photo','Photo']].map(([k,l])=>`<button data-act="loPic" data-k="${k}" aria-pressed="${loPic===k}">${l}</button>`).join('')}</div>${blueprintSVG(L)}
  <div class="bplegend"><span class="ok">Working</span><span class="damaged">Damaged</span><span class="offline">Offline</span><span class="destroyed">Destroyed</span><span class="empty">Empty slot</span></div>
  ${E?`<div class="row" style="align-items:flex-end"><label class="f">Add a slot<select id="loAddType">${SYS_ORDER.map(k=>`<option value="${k}" ${k===loAddType?'selected':''}>${SYS_TYPES[k].label}</option>`).join('')}</select></label><button class="btn alt" data-act="loAddSlot">Add slot</button><button class="btn ${loArr?'':'alt'}" data-act="loArrange" aria-pressed="${loArr}">${loArr?'Done arranging':'Arrange slots'}</button>${loArr?'<button class="btn alt" data-act="loResetPos">Reset layout</button>':''}</div>
  ${loArr?`<p class="note">Drag slots anywhere on the blueprint; they snap to a 10-pixel grid. Select a slot to change its box size.${sel?'':''}</p>${sel?(()=>{const r=slotXY(L).out.get(sel.id)||{w:150,h:56};return `<div class="row" style="align-items:flex-end"><span class="muted small" style="align-self:center">${esc((SYS_TYPES[sel.type]||SYS_TYPES.utility).label)} box:</span><label class="f">Width<input type="number" min="60" max="600" step="10" value="${r.w}" data-on="loSize" data-f="w" style="width:90px"></label><label class="f">Height<input type="number" min="36" max="300" step="2" value="${r.h}" data-on="loSize" data-f="h" style="width:90px"></label></div>`})():''}`:''}`:''}</div>
 <div class="bpwrap">${sel?partEditor(sel):`<div class="frame bpdet"><div class="ptitle">Select a slot<i class="chev"></i></div><p class="muted">Pick any slot on the blueprint to see what is fitted there.</p></div>`}
 <div class="grid lostats">
  <div class="card stat"><small>Thrust</small><strong>${st.rT?fmt(st.thrust)+'G':'—'}</strong><span>${st.rT?'Working manoeuvre drives':'Give the M-drives a thrust rating'}</span></div>
  <div class="card stat"><small>Jump</small><strong>${st.rJ?'J-'+fmt(st.jump):'—'}</strong><span>${!st.rJ?`Travel uses J-${fmt(S.jump)} from GM Settings`:st.jump!==S.jump?`Travel is set to J-${fmt(S.jump)} in GM Settings`:'Matches travel range'}</span></div>
  <div class="card stat"><small>Power</small>${st.rP?`<strong>${fmt(st.draw)} / ${fmt(st.out)}</strong>${segBar(powPct,st.draw>st.out?'red':'')}<span>${st.draw>st.out?`Short by ${fmt(st.draw-st.out)}`:`${fmt(st.out-st.draw)} spare`}${st.out<st.outMax?` · plant at ${Math.round(100*powerFactor(L))}%`:''}</span>`:`<strong>${fmt(st.draw)} used</strong><span>Give the power plant an output to compare</span>`}</div>
  <div class="card stat"><small>Armour</small><strong>${st.rA?fmt(st.armour):'—'}</strong><span>Hull ${fmt(DB.hull)} / ${fmt(S.hullMax)}</span></div>
  <div class="card stat"><small>Sensors</small><strong>${st.sens.length?st.sens.map(v=>v===''||v==null?'—':(+v>=0?'DM+':'DM')+v).join(', '):'None'}</strong><span>${st.comp.length?esc(st.comp.join(', ')):'No computer'}</span></div>
  <div class="card stat"><small>Systems</small><strong>${fmt(st.tons)} t</strong><span>${st.cost?`About MCr${fmt(Math.round(st.cost*10)/10)}`:'Cost not set'}</span></div></div></div>
 ${loSectionsHTML(L,st)}
 <details class="frame losec" data-sec="details" id="lo-details" ${LO_OPEN.details?'open':''}><summary class="ptitle">Ship details <span class="muted small">${esc([L.name,L.cls,L.slots.filter(s=>s.part).length+' parts fitted'].filter(Boolean).join(' · '))}</span><i class="chev"></i></summary><div class="losecbody"><div class="row">${inp('name','Ship name',L.name,'maxlength="60"')}${inp('cls','Class',L.cls,'maxlength="60"')}${inp('tons','Hull size (t)',L.tons||'','type="number" min="0" style="width:110px"')}${inp('tl','TL',L.tl,'type="number" min="0" max="30" style="width:70px"')}${inp('crew','Crew',L.crew||'','type="number" min="0" style="width:80px"')}</div>
  <p class="small muted">Cargo ${fmt(S.capacity)} t · fuel tanks ${fmt(S.fuelCap)} t (set in GM Settings).</p>
  <label class="f">Notes<textarea data-on="loHull" data-f="notes" maxlength="2000" ${E?'':'disabled'} placeholder="History, quirks, the crew's name for her…">${esc(L.notes||'')}</textarea></label></div>
 ${SYS_ORDER.filter(k=>L.slots.some(s=>s.type===k)).map(k=>{const list=L.slots.filter(s=>s.type===k),fit=list.filter(s=>s.part);return `<div class="frame lolist"><div class="ptitle">${esc(SYS_TYPES[k].plural)} <span class="muted small">${fit.length} of ${list.length} slot${list.length>1?'s':''} fitted</span><i class="chev"></i></div>${fit.length?`<div class="scroll"><table><thead><tr><th>Part</th><th>${esc(SYS_TYPES[k].rating)}</th><th class="n">Power</th><th class="n">Tons</th><th>Other</th><th>Status</th></tr></thead><tbody>${fit.map(partRow).join('')}</tbody></table></div>`:'<p class="empty">Nothing fitted.</p>'}</div>`}).join('')}</details>`)},{acts:{
 loPic(b){loPic=b.dataset.k;render()},
 loSec(el,e){const d=el.closest('details');if(!d)return;setTimeout(()=>{LO_OPEN[d.dataset.sec]=d.open;try{localStorage.setItem('hub-lo-open',JSON.stringify(LO_OPEN))}catch(x){}},0)},
 pwSev(b){if(!(gm()||loEdit()))return;const L=LO(),v=+b.dataset.v;if(L.psev!=='c'&&v===critSev('power'))return;L.psev=0;setCritSev('power',v);commit(`Power plant critical hit set to ${v?'Severity '+v:'none'}`)},
 pwCustom(el){if(!(gm()||loEdit()))return;const L=LO(),n=Math.round(+el.value);if(!(n>=0&&n<=200))return toast('Enter a percentage from 0 to 200.');L.pcustom=n;L.psev='c';commit(`Power plant output set to ${n}%`)},
 pwOver(el){if(!(gm()||loEdit()||can('powerSwitch')))return;const L=LO();L.pover=el.checked;commit(L.pover?'Engineer overloads the power plant (+10%)':'Power plant overload ended')},
 pwToggle(b){if(!(gm()||loEdit()||can('powerSwitch')))return;const s=LO().slots.find(x=>x.id===b.dataset.id);if(!s||!s.part||s.part.status==='destroyed')return;const p=s.part;
  if(p.status==='offline'){p.status=p.was&&p.was!=='offline'?p.was:'ok';delete p.was;commit(`Power: ${p.name} back on`)}else{p.was=p.status||'ok';p.status='offline';commit(`Power: ${p.name} switched off`)}},
 pwSet(el){if(!(gm()||loEdit()))return;const s=LO().slots.find(x=>x.id===el.dataset.id);if(!s||!s.part)return;const v=Math.max(0,+el.value||0);if(+s.part.power===v)return;s.part.power=v;commit(`Power: ${s.part.name} draws ${fmt(v)}`)},
 pwDrop(b){if(!(gm()||loEdit()))return;const s=LO().slots.find(x=>x.id===b.dataset.id);if(!s||!s.part)return;s.part.power=0;commit(`Power: ${s.part.name} taken off the power list`)},
 pwAdd(){if(!(gm()||loEdit()))return;const L=LO(),name=$('pwNew').value.trim(),v=Math.max(0,+$('pwNewP').value||0);if(!name)return toast('Enter a name.');
  const s=L.slots.find(x=>x.part&&x.type!=='power'&&x.part.name.toLowerCase()===name.toLowerCase());
  if(s){s.part.power=v;if(s.part.status==='offline')s.part.status='ok';commit(`Power: ${s.part.name} added to the power list (${fmt(v)})`);return}
  (L.pextra=L.pextra||[]).push({id:uid(),name:name.slice(0,60),power:v,status:'ok'});commit(`Power: ${name} added to the power list (${fmt(v)})`)},
 pwSetX(el){if(!(gm()||loEdit()))return;const x=(LO().pextra||[]).find(y=>y.id===el.dataset.id);if(!x)return;const v=Math.max(0,+el.value||0);if(+x.power===v)return;x.power=v;commit(`Power: ${x.name} draws ${fmt(v)}`)},
 pwToggleX(b){if(!(gm()||loEdit()||can('powerSwitch')))return;const x=(LO().pextra||[]).find(y=>y.id===b.dataset.id);if(!x)return;x.status=x.status==='offline'?'ok':'offline';commit(`Power: ${x.name} ${x.status==='offline'?'switched off':'back on'}`)},
 pwDelX(b){if(!(gm()||loEdit()))return;const L=LO(),x=(L.pextra||[]).find(y=>y.id===b.dataset.id);if(!x)return;L.pextra=L.pextra.filter(y=>y!==x);commit(`Power: ${x.name} removed from the power list`)},
 async pwShed(){if(!(gm()||loEdit()||can('powerSwitch')))return;const L=LO(),st=loStats(L);if(st.draw<=st.out)return;
  const order=['utility','sensors','weapon','jdrive','defence','mdrive','computer','bridge','armour'],cand=L.slots.filter(s=>s.type!=='power'&&s.part&&sysWorks(s.part)&&+s.part.power>0).sort((a,b)=>order.indexOf(a.type)-order.indexOf(b.type));
  let need=st.draw-st.out;const off=[],offX=[];for(const x of (L.pextra||[]).filter(x=>x.status!=='offline'&&+x.power>0)){if(need<=0)break;offX.push(x);need-=+x.power}
  for(const s of cand){if(need<=0)break;off.push(s);need-=+s.part.power}const names=[...offX.map(x=>x.name),...off.map(s=>s.part.name)];
  if(!await confirmDlg('Shed power',`Switch off ${names.join(', ')} to bring the draw within ${fmt(st.out)}?`,'Switch off'))return;
  offX.forEach(x=>x.status='offline');for(const s of off){s.part.was=s.part.status||'ok';s.part.status='offline'}commit('Power: switched off '+names.join(', '))},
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
 loArrange(){if(!loEdit())return;loArr=!loArr;render()},
 async loResetPos(){if(!loEdit())return;if(!await confirmDlg('Reset layout','Put every slot back in its default place and size?','Reset'))return;for(const s of LO().slots){delete s.x;delete s.y;delete s.w;delete s.h}commit('Ship systems: reset the blueprint layout')},
 loSize(el){if(!loEdit())return;const s=LO().slots.find(x=>x.id===loSel);if(!s)return;const f=el.dataset.f,lo=f==='w'?60:36,hi=f==='w'?600:300,v=Math.round(+el.value);if(!(v>=lo&&v<=hi))return toast(`Enter ${f==='w'?'a width':'a height'} from ${lo} to ${hi}.`);
  const r=slotXY(LO()).out.get(s.id);if(r&&!Number.isFinite(+s.x)){s.x=r.x;s.y=r.y}s[f]=v;commit('Ship systems: resized a slot')},
 loAddSlot(){if(!loEdit())return;loAddType=$('loAddType').value;const s={id:uid(),type:loAddType,part:null};if(loArr){s.x=730;s.y=190}LO().slots.push(s);loSel=s.id;commit('Ship systems: added a '+SYS_TYPES[loAddType].label.toLowerCase()+' slot')},
 loHull(el){const L=LO();if(!loEdit())return;const f=el.dataset.f;if(['tons','tl','crew'].includes(f))L[f]=Math.max(0,Number(el.value)||0);else L[f]=el.value.slice(0,f==='notes'?2000:60);if(f==='notes')persist();else commit('Ship systems: updated ship details')}}});

/* ---- power, fuel and hull sections between the blueprint and the ship details ----
   Power plant critical hits follow the Core Rulebook table; effects add up as Severity rises. */
const PSEV=[{f:1,t:'no damage'},{f:.9,t:'Power −10%'},{f:.8,t:'Power −10% again (80%)'},{f:.3,t:'Power −50% more (30%)'},{f:0,t:'Power 0'},{f:0,t:'Power 0, Hull Severity +1'},{f:0,t:'Power 0, Hull Severity +1D'}];
function powerFactor(L){const v=L.psev==='c'?'c':critSev('power');let f=v==='c'?(Number.isFinite(+L.pcustom)?+L.pcustom/100:1):(PSEV[+v||0]||PSEV[0]).f;if(L.pover&&f>0)f+=.1;return Math.max(0,f)}
let LO_OPEN={power:true,fuel:false,hull:false,details:true},loJump=null;try{Object.assign(LO_OPEN,JSON.parse(localStorage.getItem('hub-lo-open')||'{}'))}catch(e){}
function powerHTML(L,st){const ed=gm()||loEdit(),sw=ed||can('powerSwitch'),sev=L.psev==='c'?'c':critSev('power'),pct=Math.round(100*powerFactor(L)),short=st.draw-st.out;
 const users=L.slots.filter(s=>s.type!=='power'&&s.part&&(+s.part.power>0||s.part.status==='offline'));
 const plants=L.slots.filter(s=>s.type==='power'&&s.part);
 return `<div class="pwtop"><div class="pwnum"><small>Available</small><strong class="${short>0?'bad':''}">${fmt(st.out)}</strong><span>of ${fmt(st.outMax)} from ${plants.length?plants.map(s=>esc(s.part.name)).join(', '):'no power plant'}${pct!==100?` · ${pct}%`:''}</span></div>
  <div class="pwnum"><small>In use</small><strong>${fmt(st.draw)}</strong><span>${short>0?`<b class="bad">Short by ${fmt(short)}</b>`:`${fmt(st.out-st.draw)} spare`}</span></div>
  <div class="pwbar">${segBar(st.out?Math.min(100,100*st.draw/st.out):100,short>0?'red':'')}</div></div>
  ${st.rP?'':'<p class="note">Give the power plant an Output rating on the blueprint for these numbers to mean anything.</p>'}
  <h4>Power plant critical hit</h4>
  <div class="seg pwsev" role="group" aria-label="Power plant critical hit severity">${PSEV.map((p,v)=>`<button data-act="pwSev" data-v="${v}" aria-pressed="${sev===v}" ${ed?'':'disabled'} title="${esc(p.t)}">${v?'Sev '+v:'None'}</button>`).join('')}</div>
  <p class="small">${sev==='c'?`Custom output: ${fmt(L.pcustom)}%.`:`<b>${sev?'Severity '+sev:'Undamaged'}:</b> ${esc(sev?critEffect('power',+sev):'no damage')}${sev?'. This is the power plant entry in Critical hits under Hull & Repairs.':''}`}</p>
  <div class="row pwrow"><label class="f">Or set output (%)<input type="number" min="0" max="200" step="5" value="${sev==='c'?fmt(L.pcustom):Math.round(100*(PSEV[+sev]||PSEV[0]).f)}" data-on="pwCustom" ${ed?'':'disabled'}></label>
   <label class="check"><input type="checkbox" data-on="pwOver" ${L.pover?'checked':''} ${sw?'':'disabled'}> Overload plant (+10%, Engineer (power) 10+)</label></div>
  <h4>Systems drawing power</h4>
  <table class="pwtable"><thead><tr><th>System</th><th class="n">Power</th><th>Status</th><th></th></tr></thead><tbody>${users.map(s=>{const p=s.part,dead=p.status==='destroyed',off=p.status==='offline';
   return `<tr class="${off?'off':dead?'dead':'on'}"><td><b>${esc(p.name)}</b><small>${esc((SYS_TYPES[s.type]||SYS_TYPES.utility).label)}</small></td><td class="n">${ed?`<input type="number" min="0" step="1" value="${fmt(+p.power||0)}" data-on="pwSet" data-id="${s.id}" style="width:70px" aria-label="Power draw of ${esc(p.name)}">`:fmt(+p.power||0)}</td><td>${dead?'Destroyed':off?'Off':p.status==='damaged'?'On (damaged)':'On'}</td>
    <td class="n">${dead?'':`<button class="btn small ${off?'':'alt'}" data-act="pwToggle" data-id="${s.id}" ${sw?'':'disabled'}>${off?'Turn on':'Turn off'}</button>`}${ed?` <button class="btn small alt" data-act="pwDrop" data-id="${s.id}" title="Stop it drawing power (it stays on the blueprint)" aria-label="Remove ${esc(p.name)} from the power list">✕</button>`:''}</td></tr>`}).join('')}
   ${(L.pextra||[]).map(x=>{const off=x.status==='offline';return `<tr class="${off?'off':'on'}"><td><b>${esc(x.name)}</b><small>Not on the blueprint</small></td><td class="n">${ed?`<input type="number" min="0" step="1" value="${fmt(+x.power||0)}" data-on="pwSetX" data-id="${x.id}" style="width:70px" aria-label="Power draw of ${esc(x.name)}">`:fmt(+x.power||0)}</td><td>${off?'Off':'On'}</td>
    <td class="n"><button class="btn small ${off?'':'alt'}" data-act="pwToggleX" data-id="${x.id}" ${sw?'':'disabled'}>${off?'Turn on':'Turn off'}</button>${ed?` <button class="btn small alt" data-act="pwDelX" data-id="${x.id}" aria-label="Remove ${esc(x.name)}">✕</button>`:''}</td></tr>`}).join('')}
   ${users.length||(L.pextra||[]).length?'':'<tr><td colspan="4" class="muted">No system has a power draw set.</td></tr>'}</tbody></table>
  ${ed?`<div class="row pwrow"><label class="f grow">Add to the power list<input id="pwNew" maxlength="60" list="pwParts" placeholder="A blueprint system, or a new name (Shield generator)"><datalist id="pwParts">${L.slots.filter(s=>s.type!=='power'&&s.part&&!(+s.part.power>0)).map(s=>`<option value="${esc(s.part.name)}">`).join('')}</datalist></label><label class="f">Power<input id="pwNewP" type="number" min="0" step="1" value="1" style="width:80px"></label><button class="btn" data-act="pwAdd">Add</button></div>`:''}
  ${short>0&&sw?`<div class="acts"><button class="btn" data-act="pwShed">Switch off enough to fit</button><span class="muted small">Least vital first: utilities, sensors, weapons, then the jump drive.</span></div>`:''}
  <p class="muted small">Switching systems off or back on takes an Engineer (power) check and a round in combat (Offline System).</p>`}
function loSectionsHTML(L,st){const sec=(k,title,sub,body)=>`<details class="frame losec" data-sec="${k}" id="lo-${k}" ${LO_OPEN[k]?'open':''}><summary class="ptitle">${title} <span class="muted small">${sub}</span><i class="chev"></i></summary><div class="losecbody">${body}</div></details>`;
 const S=DB.set,short=st.draw-st.out;
 return sec('power','Power',st.rP?`${fmt(st.draw)} / ${fmt(st.out)}${short>0?' · short':''}`:'',powerHTML(L,st)+(typeof srEngPowerHTML==='function'?srEngPowerHTML():''))
  +sec('fuel','Fuel',`${fmt(DB.fuel)} / ${fmt(S.fuelCap)} t`,LO_OPEN.fuel?embedPage('fuel'):'')
  +sec('hull','Engineering',`Hull ${fmt(DB.hull)} / ${fmt(S.hullMax)} · drives, jump and repairs`,(typeof srEngHTML==='function'?srEngHTML():'')+(LO_OPEN.hull?embedPage('hull'):''))}
/* the fuel and hull pages' buttons work from here too */
for(const k of ['fuel','hull'])for(const [n,f] of Object.entries(ACTS[k]||{}))if(!ACTS.loadout[n])ACTS.loadout[n]=f;
document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.classList.contains('losec')||!d.closest('#v-loadout')||!d.dataset.sec)return;const k=d.dataset.sec,was=!!LO_OPEN[k];LO_OPEN[k]=d.open;try{localStorage.setItem('hub-lo-open',JSON.stringify(LO_OPEN))}catch(x){}if(d.open&&!was&&(k==='fuel'||k==='hull'))render()},true);
setInterval(()=>{if(!loJump||current!=='loadout')return;const el=document.getElementById('lo-'+loJump);loJump=null;if(el){el.open=true;el.scrollIntoView({block:'start'})}},250);

/* dragging slots on the blueprint while arranging */
let loDrag=null;
document.addEventListener('pointerdown',e=>{if(!loArr||!loEdit())return;const g=e.target.closest('#bpSvg .bslot');if(!g)return;const svg=g.ownerSVGElement,m=svg.getScreenCTM();if(!m)return;
 const r=g.querySelector('rect'),pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());loDrag={g,id:g.dataset.id,svg,x0:+r.getAttribute('x'),y0:+r.getAttribute('y'),w:+r.getAttribute('width'),h:+r.getAttribute('height'),px:pt.x,py:pt.y,moved:false,dx:0,dy:0};
 g.setPointerCapture&&g.setPointerCapture(e.pointerId);e.preventDefault()},true);
document.addEventListener('pointermove',e=>{if(!loDrag)return;const m=loDrag.svg.getScreenCTM();if(!m)return;const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
 let dx=pt.x-loDrag.px,dy=pt.y-loDrag.py;if(!loDrag.moved&&Math.hypot(dx,dy)<4)return;loDrag.moved=true;
 const vb=loDrag.svg.viewBox.baseVal,nx=Math.round(Math.min(1600-loDrag.w,Math.max(0,loDrag.x0+dx))/10)*10,ny=Math.round(Math.min(vb.height+200,Math.max(0,loDrag.y0+dy))/10)*10;
 loDrag.dx=nx-loDrag.x0;loDrag.dy=ny-loDrag.y0;loDrag.g.setAttribute('transform',`translate(${loDrag.dx} ${loDrag.dy})`)});
document.addEventListener('pointerup',e=>{if(!loDrag)return;const d=loDrag;loDrag=null;if(!d.moved)return;
 const s=LO().slots.find(x=>x.id===d.id);if(!s)return;s.x=d.x0+d.dx;s.y=d.y0+d.dy;loSel=s.id;loDragJustEnded=Date.now();commit('Ship systems: moved '+(s.part?s.part.name:'an empty '+(SYS_TYPES[s.type]||SYS_TYPES.utility).label.toLowerCase()+' slot')+' on the blueprint')});
let loDragJustEnded=0;
document.addEventListener('click',e=>{if(Date.now()-loDragJustEnded<300&&e.target.closest('#bpSvg .bslot')){e.stopPropagation();e.preventDefault()}},true);
