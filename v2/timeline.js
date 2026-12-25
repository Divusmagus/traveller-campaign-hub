/* Timeline: the setting's history (1942 to the Battle of Teyara) and the campaign so far
   (journeys, missions, front updates, intel and the GM's own events), drawn as a zoomable
   digital timeline. Hover an entry for its details; select it to read or edit it. */
let tlView='lore',tlSel=null,tlPPU={lore:null,camp:null},tlScroll={lore:null,camp:null};
const TL_TAG={H:{name:'Real history',c:'#9fb6c6'},P:{name:'Setting history',c:'#35d6ec'},C:{name:'Campaign canon',c:'#f0a62a'},X:{name:'Characters',c:'#58d39a'}};
const TL_GM='#ff4a55';/* GM-only events are red, character events green */
const tagKey=t=>/C/.test(t||'')?'C':/^H/.test(t||'')?'H':'P';
const loreData=()=>DB.lore||LORE_DEFAULT;
const MS_DAY=864e5;
function dayOfDate(str){const a=Date.parse(DB.calendar.start+'T12:00:00Z'),b=Date.parse(String(str||'').slice(0,10)+'T12:00:00Z');return isFinite(a)&&isFinite(b)?Math.round((b-a)/MS_DAY):null}
const shortDate=day=>{const d=new Date(dateOf(day)+'T12:00:00Z');return isFinite(d)?d.toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'}):'Day '+day};
const STATUS_C={active:'#f0a62a',available:'#8fb4c2',completed:'#58d39a',failed:'#ff6b75',hidden:'#ff4a55'};
const TRACKS=[{id:'events',name:'Events',c:'#e6eef3'},{id:'front',name:'War front',c:'#ff5a64'},{id:'travel',name:'Journeys',c:'#35d6ec'},{id:'missions',name:'Missions',c:'#f0a62a'},{id:'intel',name:'Intel',c:'#b892f0'},{id:'enc',name:'Encounters',c:'#ff9a4a',gm:true}];

/* everything that goes on the timeline, in the view's own unit (years or campaign days) */
function tlItems(){
 if(tlView==='lore'){const L=loreData();
  return {unit:'year',eras:L.eras.map(e=>({id:e.id,a:+e.y0,b:+e.y1+1,title:e.title,text:e.text||'',color:e.color||'#4f7a9a',n:e.n||''})),
   items:L.events.filter(e=>!e.gm||gm()).map(e=>({id:e.id,track:'lore',a:+e.y0+(e.y1?0:.5),b:e.y1?+e.y1+1:null,title:e.title,text:e.text||'',when:e.label||String(e.y0),tag:tagKey(e.tag),tagText:e.tag||'P',c:e.gm?TL_GM:TL_TAG[tagKey(e.tag)].c,src:'lore',row:+e.row||0})).concat(typeof cbTimeline==='function'?cbTimeline('lore'):[])}}
 const out=[],today=DB.calendar.day,C=loreData().camp||[];
 for(const e of C.concat(gm()?(DB.gmEvents||[]):[]))out.push({id:e.id,track:'events',a:+e.d0,b:e.d1!=null&&e.d1!==''?+e.d1+1:null,title:e.title,text:e.text||'',when:shortDate(e.d0)+(e.d1!=null&&e.d1!==''?' – '+shortDate(e.d1):''),c:e.gmOnly?TL_GM:'#e6eef3',src:e.gmOnly?'gmEvent':'camp',gmOnly:!!e.gmOnly,row:+e.row||0});
 (DB.front||[]).forEach((f,k)=>out.push({id:'front-'+f.id,track:'front',a:+f.day,title:f.note||'Front update '+(k+1),text:`Front update ${k+1} of ${DB.front.length}. Open it on the Star Chart to see the territory on that date.`,when:shortDate(f.day),c:'#ff5a64',src:'front',ref:f.id}));
 for(const j of DB.travelLog||[])out.push({id:'trip-'+j.id,track:'travel',a:+j.d0,b:+j.d1,title:`${j.fromName||'?'} → ${j.toName||'deep space'}`,text:`${j.pc} parsecs in ${j.weeks} week${j.weeks===1?'':'s'}. ${j.sleep?j.sleep+' in cryosleep. ':''}Fuel used ${fmt(j.fuel)} t, food ${fmt(j.food)} t.`,when:shortDate(j.d0)+' – '+shortDate(j.d1),c:'#35d6ec',src:'trip'});
 for(const m of DB.missions.filter(m=>gm()||m.status!=='hidden')){const tl=(m.timeline||[]).map(t=>({...t,d:dayOfDate(t.date)})).filter(t=>t.d!=null);if(!tl.length)continue;
  const a=Math.min(...tl.map(t=>t.d)),done=tl.filter(t=>t.status==='completed'||t.status==='failed').pop(),b=done?done.d+1:(m.status==='active'||m.status==='available'?Math.max(today+1,a+1):null);
  out.push({id:'mis-'+m.id,track:'missions',a,b,title:m.title,text:(m.briefing||'')+(m.outcome?'\n\nOutcome: '+m.outcome:''),when:tl.map(t=>`${shortDate(t.d)}: ${STATUS_LABEL[t.status]||t.status}`).join(' · '),c:STATUS_C[m.status]||'#8fb4c2',src:'mission',ref:m.id})}
 for(const x of (DB.intel||[]).filter(x=>gm()||!x.hidden))out.push({id:'intel-'+x.id,track:'intel',a:+x.day,title:x.title,text:x.body||'',when:shortDate(x.day),c:'#b892f0',src:'intel',ref:x.id});
 if(gm())for(const e of DB.encLog||[])out.push({id:'enc-'+e.id,track:'enc',a:+e.day,title:e.name,text:e.text||'',when:shortDate(e.day)+(e.where?' at '+e.where:''),c:'#ff9a4a',src:'enc'});
 if(typeof cbTimeline==='function')out.push(...cbTimeline('camp'));
 return {unit:'day',eras:[],items:out}}

/* lane packing: entries the GM pinned to a row go there first; every other entry takes the first row where it fits */
const labelW=t=>Math.min(230,26+String(t).length*7.1);
const TL_ROWS=10;
function pack(items,ppu,x0,dots){const lanes=[],put=(L,s,e)=>{(lanes[L]=lanes[L]||[]).push([s,e])},fits=(L,s,e)=>!(lanes[L]||[]).some(([a,b])=>s<b+6&&e+6>a);
 const geo=it=>{it.x=(it.a-x0)*ppu;it.bw=it.b!=null?Math.max(6,(it.b-it.a)*ppu):0;const s=it.b!=null?it.x:it.x-7;return [s,s+(dots?14:Math.max(it.bw,(it.b!=null?0:7)+labelW(it.title)))]};
 const L=items.sort((p,q)=>p.a-q.a||String(p.title).localeCompare(q.title));
 for(const it of L)if(it.row>0){const [s,e]=geo(it);it.lane=Math.min(TL_ROWS,it.row)-1;put(it.lane,s,e)}
 for(const it of L)if(!(it.row>0)){const [s,e]=geo(it);let n=0;while(!fits(n,s,e))n++;it.lane=n;put(n,s,e)}
 for(const it of L)TL_LANE[it.id]=it.lane;
 return Math.max(1,lanes.length)}
const TL_LANE={};
const rowSel=(id,v)=>`<label class="f">Row on the timeline<select id="${id}"><option value="0">Automatic</option>${Array.from({length:TL_ROWS},(_,i)=>`<option value="${i+1}" ${+v===i+1?'selected':''}>Row ${i+1}${i===0?' (top)':''}</option>`).join('')}</select></label>`;
function ticks(unit,a,b,ppu){const out=[];
 if(unit==='year'){const step=[1,2,5,10,20,25,50,100].find(s=>s*ppu>=64)||100;for(let y=Math.ceil(a/step)*step;y<=b;y+=step)out.push({v:y,t:String(y)});return out}
 const steps=[1,2,7,14,30,61,91,182,365],step=steps.find(s=>s*ppu>=74)||365;
 for(let d=Math.ceil(a/step)*step;d<=b;d+=step){const dt=new Date(dateOf(d)+'T12:00:00Z');out.push({v:d,t:isFinite(dt)?dt.toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',...(step>=91?{year:'numeric'}:{})}):'Day '+d})}return out}

page('timeline','Timeline',()=>{const D=tlItems(),lore=tlView==='lore',old=$('tlS'),vwid=$('views').clientWidth||1000,wrapW=Math.max(280,old&&old.clientWidth?old.clientWidth-4:Math.min(1180,vwid-2*Math.max(12,vwid*.03))-40);
 let a,b;if(lore){a=Math.min(...D.eras.map(e=>e.a),...D.items.map(i=>i.a))-2;b=Math.max(...D.eras.map(e=>e.b),...D.items.map(i=>i.b||i.a))+2}
 else{const xs=D.items.flatMap(i=>[i.a,i.b??i.a]).concat([0,DB.calendar.day]);a=Math.min(...xs)-3;b=Math.max(...xs)+10}
 const fit=wrapW/Math.max(1,b-a),ppu=clamp(tlPPU[tlView]||fit,fit*.6,lore?240:160);tlPPU[tlView]=ppu;
 const dots=lore&&ppu<16,W=Math.ceil((b-a)*ppu)+2,LH=dots?18:30,TOP=lore?62:40;let y=TOP,tracks=[],body='';
 const groups=lore?[{id:'lore',name:'',items:D.items}]:TRACKS.filter(t=>!t.gm||gm()).map(t=>({...t,items:D.items.filter(i=>i.track===t.id)})).filter(g=>g.items.length||g.id==='events');
 for(const g of groups){const n=pack(g.items,ppu,a,dots),h=n*LH+(lore?6:14);if(!lore)tracks.push({name:g.name,y,h,c:g.c});
  for(const it of g.items){const top=y+it.lane*LH+(lore?0:8),sel=tlSel===it.id?' sel':'';
   body+=it.b!=null?`<button class="tli span${sel}" data-tl="${esc(it.id)}" style="left:${it.x}px;top:${top}px;width:${it.bw}px;--c:${it.c}"><span>${dots?'':esc(it.title)}</span></button>`
    :`<button class="tli pt${dots?' dot':''}${sel}" data-tl="${esc(it.id)}" style="left:${it.x-7}px;top:${top}px;--c:${it.c}"><i></i>${dots?'':`<span>${esc(it.title)}</span>`}</button>`}
  y+=h}
 const H=Math.max(y+10,lore?260:200),tk=ticks(D.unit,a,b,ppu);
 const eras=D.eras.map((e,k)=>`<div class="tlera${tlSel===e.id?' sel':''}" data-tl="${esc(e.id)}" style="left:${(e.a-a)*ppu}px;width:${(e.b-e.a)*ppu}px;--c:${e.color}"><b>${esc((e.n?e.n+'. ':'')+e.title)}</b></div>`).join('');
 const axis=tk.map(t=>`<div class="tlt" style="left:${(t.v-a)*ppu}px"><span>${esc(t.t)}</span></div>`).join('');
 const now=lore?'':`<div class="tlnow" style="left:${(DB.calendar.day-a)*ppu}px"><span>Today</span></div>`;
 const legend=lore?Object.entries(TL_TAG).map(([k,v])=>`<span><i style="background:${v.c}"></i>${v.name}</span>`).join(''):groups.map(g=>`<span><i style="background:${g.c}"></i>${g.name}</span>`).join('');
 const s=D.items.find(i=>i.id===tlSel)||D.eras.find(e=>e.id===tlSel);
 view('timeline',head('Timeline',lore?'The history of the setting, from the first rockets to the eve of the Battle of Teyara. Hover over an entry for its details, or select it.':'The campaign so far: journeys, missions, front updates, intel and events, by campaign date.',`<div class="seg"><button aria-pressed="${lore}" data-act="view" data-v="lore">History</button><button aria-pressed="${!lore}" data-act="view" data-v="camp">Campaign</button></div>`)+`
 <div class="frame tlframe"><div class="tlbar"><div class="tlz"><button class="btn small alt" data-act="zoom" data-f="0.66" aria-label="Zoom out">−</button><button class="btn small alt" data-act="zoom" data-f="1.5" aria-label="Zoom in">+</button><button class="btn small alt" data-act="fit">Fit</button></div><div class="legend">${legend}</div>
  <div class="tlgm${lore?' gm':gmc('timelineEdit')}">${lore?'<button class="btn small" data-act="addEvent">Add event</button><button class="btn small alt" data-act="addEra">Add era</button><button class="btn small alt" data-act="loreReset">Reset history</button>':'<button class="btn small" data-act="addCamp">Add event</button>'}</div></div>
  <div class="tlbox"><div class="tlscroll" id="tlS"><div class="tlin" style="width:${W}px;height:${H}px">${eras}${axis}${now}${body}</div></div>
  ${tracks.length?`<div class="tllabels">${tracks.map(t=>`<div style="top:${t.y}px;height:${t.h}px;--c:${t.c}"><span>${esc(t.name)}</span></div>`).join('')}</div>`:''}</div>
  <p class="note">${dots?'Zoom in to read the names. ':''}Drag or scroll sideways to move along the timeline${matchMedia('(pointer:fine)').matches?'; hold Ctrl and use the mouse wheel to zoom':''}.</p></div>
 ${s?tlDetail(s,D):''}`);
 const S=$('tlS');if(S){if(tlScroll[tlView]!=null)S.scrollLeft=tlScroll[tlView];else if(!lore)S.scrollLeft=Math.max(0,(DB.calendar.day-a)*ppu-S.clientWidth*.7);S.onscroll=()=>{tlScroll[tlView]=S.scrollLeft;hideTip()}}
},{acts:{
 view(b){tlView=b.dataset.v;tlSel=null;render()},
 zoom(b){tlZoom(+b.dataset.f)},fit(){tlPPU[tlView]=null;tlScroll[tlView]=null;render()},
 pickTl(){},closeTl(){tlSel=null;render()},
 tlRow(b){const id=b.dataset.id,L=editLore(),e=L.events.find(x=>x.id===id)||L.camp.find(x=>x.id===id)||(DB.gmEvents||[]).find(x=>x.id===id);if(!e)return;
  const isLore=L.events.includes(e);if(isLore?!gmOK():!can('timelineEdit'))return;const cur=+e.row>0?+e.row:(TL_LANE[id]??0)+1,n=Math.max(1,Math.min(TL_ROWS,cur+ +b.dataset.d));if(n===+e.row)return;e.row=n;r20Mute++;try{commit(`Moved ${e.title} to row ${n} on the timeline`)}finally{r20Mute--}},
 addEvent(){loreEventDlg(null)},editEvent(b){loreEventDlg(b.dataset.id)},addEra(){eraDlg(null)},editEra(b){eraDlg(b.dataset.id)},
 async delEvent(b){if(!gmOK())return;const L=editLore(),e=L.events.find(x=>x.id===b.dataset.id);if(!e||!await confirmDlg('Delete entry',`Delete “${e.title}” from the history?`,'Delete',true))return;L.events=L.events.filter(x=>x!==e);tlSel=null;commit('Deleted history entry '+e.title)},
 async delEra(b){if(!gmOK())return;const L=editLore(),e=L.eras.find(x=>x.id===b.dataset.id);if(!e||!await confirmDlg('Delete era',`Delete the era “${e.title}”? Its events stay.`,'Delete',true))return;L.eras=L.eras.filter(x=>x!==e);tlSel=null;commit('Deleted era '+e.title)},
 async loreReset(){if(!gmOK())return;if(!await confirmDlg('Reset the history','Put the history back to the timeline document you supplied? Your edits to eras and history entries are lost. Campaign events are kept.','Reset',true))return;const camp=loreData().camp||[];DB.lore={...clone(LORE_DEFAULT),camp};tlSel=null;commit('Reset the setting history')},
 addCamp(){campEventDlg(null)},editCamp(b){campEventDlg(b.dataset.id)},
 async delCamp(b){if(!can('timelineEdit'))return;const id=b.dataset.id,L=editLore(),e=(L.camp||[]).find(x=>x.id===id)||(DB.gmEvents||[]).find(x=>x.id===id);if(!e||!await confirmDlg('Delete event',`Delete “${e.title}”?`,'Delete',true))return;L.camp=(L.camp||[]).filter(x=>x.id!==id);DB.gmEvents=(DB.gmEvents||[]).filter(x=>x.id!==id);tlSel=null;commit('Deleted campaign event '+e.title)},
 openFront(b){go('chart');setTimeout(()=>frontReplay(b.dataset.id),80)},
 openMission(){go('missions')},openIntel(){go('intel')}}});
function tlZoom(f){const S=$('tlS');if(!S)return;const ppu=tlPPU[tlView],mid=(S.scrollLeft+S.clientWidth/2)/ppu;tlPPU[tlView]=ppu*f;tlScroll[tlView]=null;render();const S2=$('tlS');if(S2){S2.scrollLeft=mid*tlPPU[tlView]-S2.clientWidth/2;tlScroll[tlView]=S2.scrollLeft}}
function tlDetail(s,D){const era=D.eras.includes(s),src=s.src;
 const acts=era?`<button class="alt gm" data-act="editEra" data-id="${esc(s.id)}">${icon('edit')} Edit era</button><button class="danger gm" data-act="delEra" data-id="${esc(s.id)}">${icon('trash')} Delete</button>`
  :src==='lore'?`<button class="alt gm" data-act="tlRow" data-id="${esc(s.id)}" data-d="-1" title="Move up a row">\u25b2 Up</button><button class="alt gm" data-act="tlRow" data-id="${esc(s.id)}" data-d="1" title="Move down a row">\u25bc Down</button><button class="alt gm" data-act="editEvent" data-id="${esc(s.id)}">${icon('edit')} Edit</button><button class="danger gm" data-act="delEvent" data-id="${esc(s.id)}">${icon('trash')} Delete</button>`
  :src==='camp'||src==='gmEvent'?`<button class="alt${gmc('timelineEdit')}" data-act="tlRow" data-id="${esc(s.id)}" data-d="-1" title="Move up a row">\u25b2 Up</button><button class="alt${gmc('timelineEdit')}" data-act="tlRow" data-id="${esc(s.id)}" data-d="1" title="Move down a row">\u25bc Down</button><button class="alt${gmc('timelineEdit')}" data-act="editCamp" data-id="${esc(s.id)}">${icon('edit')} Edit</button><button class="danger${gmc('timelineEdit')}" data-act="delCamp" data-id="${esc(s.id)}">${icon('trash')} Delete</button>`
  :src==='front'?`<button class="alt" data-act="openFront" data-id="${esc(s.ref)}">${icon('chart')} Show on the Star Chart</button>`:src==='mission'?`<button class="alt" data-act="openMission">${icon('missions')} Mission Board</button>`:src==='intel'?`<button class="alt" data-act="openIntel">${icon('notes')} Open intel</button>`:'';
 const when=era?`${s.a} – ${s.b-1}`:s.when;
 return `<div class="frame tldetail" style="--c:${s.c||s.color}"><div class="ptitle">${esc(era?'Era':s.tag?TL_TAG[s.tag].name:(TRACKS.find(t=>t.id===s.track)||{}).name||'Entry')}<i class="chev"></i></div>
 <div class="tdh"><span class="tdw">${esc(when)}</span>${s.tagText?`<span class="pill">${esc(s.tagText)}</span>`:''}${s.gmOnly?'<span class="pill">GM only</span>':''}</div><h3>${esc(s.title)}</h3>${s.text?`<p class="tdtext">${esc(s.text).replace(/\n/g,'<br>')}</p>`:''}
 <div class="acts">${acts}<button class="alt" data-act="closeTl">Close</button></div></div>`}
/* hover details, and selecting */
let tipEl=null;
function hideTip(){if(tipEl)tipEl.hidden=true}
function showTip(el){const D=tlItems(),id=el.dataset.tl,s=D.items.find(i=>i.id===id)||D.eras.find(e=>e.id===id);if(!s)return;
 if(!tipEl){tipEl=document.createElement('div');tipEl.className='tltip';document.body.appendChild(tipEl)}
 const era=D.eras.includes(s);tipEl.innerHTML=`<small>${esc(era?`${s.a} – ${s.b-1}`:s.when)}${s.tagText?' · '+esc(TL_TAG[s.tag].name):''}</small><b>${esc(s.title)}</b>${s.text?`<p>${esc(s.text.length>420?s.text.slice(0,420)+'…':s.text)}</p>`:''}`;
 tipEl.style.setProperty('--c',s.c||s.color);tipEl.hidden=false;const r=el.getBoundingClientRect(),w=tipEl.offsetWidth,h=tipEl.offsetHeight,ex=era?Math.min(Math.max(r.left,0)+40,innerWidth-w-8):r.left;
 tipEl.style.left=Math.max(8,Math.min(innerWidth-w-8,ex))+'px';tipEl.style.top=(r.bottom+8+h>innerHeight?Math.max(8,r.top-h-8):r.bottom+8)+'px'}
document.addEventListener('pointerover',e=>{const el=e.target.closest('[data-tl]');if(el&&e.pointerType==='mouse')showTip(el)});
document.addEventListener('pointerout',e=>{const el=e.target.closest('[data-tl]');if(el&&!el.contains(e.relatedTarget))hideTip()});
document.addEventListener('click',e=>{const el=e.target.closest('#v-timeline [data-tl]');if(!el||tlDrag.moved)return;tlSel=tlSel===el.dataset.tl?null:el.dataset.tl;hideTip();render();const d=document.querySelector('.tldetail');if(d)d.scrollIntoView({block:'nearest',behavior:RM.matches?'auto':'smooth'})});
/* drag to move along the timeline with a mouse; Ctrl + wheel zooms */
const tlDrag={on:false,moved:false};
document.addEventListener('pointerdown',e=>{const S=e.target.closest('#tlS');if(!S||e.pointerType!=='mouse'||e.button!==0)return;Object.assign(tlDrag,{on:true,moved:false,x:e.clientX,sl:S.scrollLeft,S})});
document.addEventListener('pointermove',e=>{if(!tlDrag.on)return;const dx=e.clientX-tlDrag.x;if(Math.abs(dx)>4)tlDrag.moved=true;if(tlDrag.moved){tlDrag.S.scrollLeft=tlDrag.sl-dx;hideTip()}});
document.addEventListener('pointerup',()=>{if(tlDrag.on){tlDrag.on=false;setTimeout(()=>tlDrag.moved=false,0)}});
document.addEventListener('wheel',e=>{const S=e.target.closest('#tlS');if(!S)return;if(e.ctrlKey){e.preventDefault();tlZoom(e.deltaY<0?1.25:.8)}else if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&S.scrollWidth>S.clientWidth){e.preventDefault();S.scrollLeft+=e.deltaY}},{passive:false});

/* editing (GM) */
function editLore(){if(!DB.lore)DB.lore=clone(LORE_DEFAULT);DB.lore.camp=DB.lore.camp||[];return DB.lore}
async function loreEventDlg(id){if(!gmOK())return;const L=editLore(),e=id?L.events.find(x=>x.id===id):{label:'',y0:2264,tag:'C',title:'',text:''};if(!e)return;
 const v=await dialog(id?'Edit history entry':'Add history entry',`<label class="f">Title<input id="leT" maxlength="80" value="${esc(e.title)}"></label>
  <div class="row"><label class="f">Year<input id="leY0" type="number" step="1" value="${e.y0}"></label><label class="f">Until (optional)<input id="leY1" type="number" step="1" value="${e.y1||''}"></label><label class="f grow">Shown as<input id="leL" maxlength="30" placeholder="e.g. 2130s, Early 2264" value="${esc(e.label||'')}"></label></div>
  <label class="f">Kind<select id="leG">${['H','P','C','P/C','C/P'].map(t=>`<option value="${t}" ${e.tag===t?'selected':''}>${t} · ${TL_TAG[tagKey(t)].name}</option>`).join('')}</select></label>
  ${rowSel('leR',e.row)}
  <label class="f">Details<textarea id="leX" maxlength="3000">${esc(e.text||'')}</textarea></label><label class="check"><input type="checkbox" id="leH" ${e.gm?'checked':''}> GM only</label><p class="bad small" id="leE"></p>`,
  [{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>{const t=$('leT').value.trim(),y0=Math.round(+$('leY0').value),y1=$('leY1').value===''?null:Math.round(+$('leY1').value);if(!t||!Number.isFinite(y0)){$('leE').textContent='Give it a title and a year.';return KEEP}if(y1!=null&&!(y1>=y0)){$('leE').textContent='The end year must be the same or later.';return KEEP}return {title:t,y0,y1,label:$('leL').value.trim()||(y1?`${y0}–${y1}`:String(y0)),tag:$('leG').value,text:$('leX').value.trim(),gm:$('leH').checked,row:+$('leR').value||0}}}]);
 if(!v)return;const rec={...e,...v,id:e.id||'le'+uid()};if(v.y1==null)delete rec.y1;if(!v.row)delete rec.row;if(!v.gm)delete rec.gm;L.events=id?L.events.map(x=>x.id===id?rec:x):L.events.concat([rec]);tlSel=rec.id;commit((id?'Edited':'Added')+' history entry '+v.title)}
async function eraDlg(id){if(!gmOK())return;const L=editLore(),e=id?L.eras.find(x=>x.id===id):{n:'',title:'',y0:2264,y1:2270,text:'',color:'#4f7a9a'};if(!e)return;
 const v=await dialog(id?'Edit era':'Add era',`<div class="row"><label class="f">Number<input id="erN" maxlength="6" value="${esc(e.n||'')}" style="width:80px"></label><label class="f grow">Title<input id="erT" maxlength="80" value="${esc(e.title)}"></label></div>
  <div class="row"><label class="f">From<input id="erA" type="number" step="1" value="${e.y0}"></label><label class="f">To<input id="erB" type="number" step="1" value="${e.y1}"></label><label class="f">Colour<input id="erC" type="color" value="${esc(e.color||'#4f7a9a')}"></label></div>
  <label class="f">Description<textarea id="erX" maxlength="3000">${esc(e.text||'')}</textarea></label><p class="bad small" id="erE"></p>`,
  [{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>{const t=$('erT').value.trim(),a=Math.round(+$('erA').value),b=Math.round(+$('erB').value);if(!t||!(b>=a)){$('erE').textContent='Give it a title, and an end year the same or later.';return KEEP}return {n:$('erN').value.trim(),title:t,y0:a,y1:b,color:$('erC').value,text:$('erX').value.trim()}}}]);
 if(!v)return;const rec={...e,...v,id:e.id||'era'+uid()};L.eras=(id?L.eras.map(x=>x.id===id?rec:x):L.eras.concat([rec])).sort((p,q)=>p.y0-q.y0);tlSel=rec.id;commit((id?'Edited':'Added')+' era '+v.title)}
async function campEventDlg(id){if(!can('timelineEdit'))return;const L=editLore(),gmE=DB.gmEvents||[],e=id?(L.camp.find(x=>x.id===id)||gmE.find(x=>x.id===id)):{title:'',d0:DB.calendar.day,d1:'',text:'',gmOnly:false};if(!e)return;
 const v=await dialog(id?'Edit campaign event':'Add campaign event',`<label class="f">Title<input id="ceT" maxlength="80" value="${esc(e.title)}"></label>
  <div class="row"><label class="f">Date<input id="ceA" type="date" value="${dateOf(e.d0)}"></label><label class="f">Until (optional)<input id="ceB" type="date" value="${e.d1!==''&&e.d1!=null?dateOf(e.d1):''}"></label></div>
  ${rowSel('ceR',e.row)}
  <label class="f">Details<textarea id="ceX" maxlength="3000">${esc(e.text||'')}</textarea></label><label class="check" ${gm()?'':'hidden'}><input type="checkbox" id="ceG" ${e.gmOnly?'checked':''}> GM only (players never receive it)</label><p class="bad small" id="ceE"></p>`,
  [{label:'Cancel',cls:'alt',value:null},{label:'Save',value:()=>{const t=$('ceT').value.trim(),a=dayOfDate($('ceA').value),b=$('ceB').value?dayOfDate($('ceB').value):'';if(!t||a==null){$('ceE').textContent='Give it a title and a date.';return KEEP}if(b!==''&&!(b>=a)){$('ceE').textContent='The end date must be the same or later.';return KEEP}return {title:t,d0:a,d1:b,text:$('ceX').value.trim(),gmOnly:$('ceG').checked,row:+$('ceR').value||0}}}]);
 if(!v)return;const rec={...e,...v,id:e.id||'ce'+uid()};if(!v.row)delete rec.row;L.camp=L.camp.filter(x=>x.id!==rec.id);DB.gmEvents=gmE.filter(x=>x.id!==rec.id);(v.gmOnly?DB.gmEvents:L.camp).push(rec);tlSel=rec.id;commit((id?'Edited':'Added')+(v.gmOnly?' a GM-only':' a')+' campaign event'+(v.gmOnly?'':': '+v.title))}

/* ---------- war front history: dated snapshots of the territory map ---------- */
function frontStates(){const out=[];let cur=null;for(const f of DB.front||[]){if(f.full)cur=decodeTerr(f.full);else if(cur){cur=cur.slice();for(const p of String(f.d||'').split(',')){if(!p)continue;const k=p.indexOf(':');cur[+p.slice(0,k)]=+p.slice(k+1)}}out.push(cur)}return out}
function storeFront(list,states){DB.front=list.map((f,k)=>{const s=states[k],prev=k?states[k-1]:null,o={id:f.id,day:f.day,note:f.note};if(!prev||!s)o.full=encodeTerr(s||reg);else{const d=[];for(let i=0;i<N;i++)if(prev[i]!==s[i])d.push(i+':'+s[i]);o.d=d.join(',')}return o})}
async function recordFront(){if(!gmOK())return;const states=frontStates(),last=states[states.length-1];
 if(last&&!reg.some((v,i)=>v!==last[i]))return toast('The territory has not changed since the last front update.');
 const v=await dialog('Record a front update',`<p class="muted">Saves the territory as it is now, so players can replay how the front moved. Paint the changes first, then record them.</p><label class="f">Date<input id="frD" type="date" value="${today()}"></label><label class="f">What happened<input id="frN" maxlength="120" placeholder="e.g. Kharak take Alpha Pavonis"></label>`,[{label:'Cancel',cls:'alt',value:null},{label:'Record',value:()=>({day:dayOfDate($('frD').value)??DB.calendar.day,note:$('frN').value.trim()})}]);
 if(!v)return;const list=(DB.front||[]).concat([{id:uid(),day:v.day,note:v.note}]),st=states.concat([Uint8Array.from(reg)]);const order=list.map((f,k)=>k).sort((p,q)=>list[p].day-list[q].day||p-q);
 storeFront(order.map(k=>list[k]),order.map(k=>st[k]));commit('Recorded a front update'+(v.note?': '+v.note:''));toast('Front update recorded.')}
async function deleteFront(id){if(!gmOK())return;const list=DB.front||[],k=list.findIndex(f=>f.id===id);if(k<0||!await confirmDlg('Delete front update',`Delete the front update of ${longDate(list[k].day)}${list[k].note?' ('+list[k].note+')':''}?`,'Delete',true))return;
 const st=frontStates();storeFront(list.filter((_,j)=>j!==k),st.filter((_,j)=>j!==k));frontExit();commit('Deleted a front update')}
/* keep snapshots right when a territory type is deleted and the others shift down */
function frontRemap(fn){const st=frontStates();if(!st.length)return;storeFront(DB.front,st.map(s=>s?Uint8Array.from(s,fn):s))}
/* replay on the star chart */
let frontLive=null,frontAt=-1;
function frontReplay(id){const list=DB.front||[];if(!list.length)return toast('No front updates recorded yet.');if(editMode&&typeof setEdit==='function')setEdit(false);if(painting)setPaint(false);
 if(!frontLive)frontLive=reg;frontAt=id?Math.max(0,list.findIndex(f=>f.id===id)):list.length-1;frontShow();}
function frontShow(){const list=DB.front||[],st=frontStates(),s=st[frontAt];if(!s){frontExit();return}reg=s.slice();rebuildTerritory();const bar=$('frontBar'),f=list[frontAt];bar.hidden=false;
 bar.innerHTML=`<b>${icon('history')} ${esc(longDate(f.day))}</b><span>${esc(f.note||'Front update '+(frontAt+1))}</span><input type="range" min="0" max="${list.length-1}" value="${frontAt}" id="frR" aria-label="Front update"><small>${frontAt+1} / ${list.length}</small><button class="btn small alt" data-fr="prev" ${frontAt?'':'disabled'}>◀</button><button class="btn small alt" data-fr="next" ${frontAt<list.length-1?'':'disabled'}>▶</button>${gm()?'<button class="btn small danger" data-fr="del">Delete</button>':''}<button class="btn small" data-fr="live">Back to now</button>`}
function frontExit(){if(frontLive){reg=frontLive;frontLive=null;if(typeof chartReady!=='undefined'&&chartReady)rebuildTerritory();else terrChanged()}frontAt=-1;const bar=$('frontBar');if(bar)bar.hidden=true}
document.addEventListener('click',e=>{const b=e.target.closest('#frontBar [data-fr]');if(!b)return;const a=b.dataset.fr;if(a==='live')frontExit();if(a==='prev'&&frontAt>0){frontAt--;frontShow()}if(a==='next'&&frontAt<(DB.front||[]).length-1){frontAt++;frontShow()}if(a==='del')deleteFront(DB.front[frontAt].id)});
document.addEventListener('input',e=>{if(e.target.id==='frR'){frontAt=+e.target.value;frontShow()}});
addEventListener('hashchange',()=>{if(frontLive&&location.hash!=='#chart')frontExit()});
